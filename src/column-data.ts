import catalog from "./column-runs/index.json" with {type:"json"};
import {simulateRunoff, surfacePartition, timeStep} from "./runoff.ts";
import type {RunId} from "./schemes";
import type {RunFrame} from "./runoff";
import type {TerrainFrame} from "./valley-water";

export type ColumnSoil={id:number;sat:number;ks:number;b:number;fc:number;bvic:number;bdvic:number;ax:number;bx:number;xx:number};
export type ColumnStep={
  rain:number;infiltration:number;surface:number;subsurface:number;partition:number;overflow:number;
  before:number[];after:number[];depth:number|null;aquifer:number|null;firstPartition:number;firstDrain:number|null;
};
export type Phase="partition"|"soil"|"drain";
export type Storm=keyof typeof catalog.rates;
export type Setting={run:RunId;soil:number;wet:number;storm:Storm};
export const events=Object.keys(catalog.rates) as Storm[];
export const wetness=catalog.wetness;
export const soils=Object.entries(catalog.soils).map(([key,[sat,,fc,k,,b,ax,bx,xx,bvic,bdvic]])=>
  ({id:Number(key),sat,ks:k*3600000,b,fc,ax,bx,xx,bvic,bdvic}));
export const rates=(storm:Storm)=>catalog.rates[storm] as number[];
type Bundle={bytes:number;offsets:Record<string,string|number>;sha256:string};
export function info(x:Setting){
  const key=x.run+"-"+x.soil;
  const file=(catalog.runs as Record<string,Bundle>)[key];
  const offset=file?.offsets[x.wet+":"+x.storm];
  return {file,offset,key};
}

const stride=104;
export function readColumn(x:Setting,buf:ArrayBuffer):ColumnStep[]{
  const {file,offset}=info(x);
  const soil=soils.find(s=>s.id===x.soil)!;
  const rain=rates(x.storm);
  if(!file||typeof offset!=="number"||offset<0||buf.byteLength!==file.bytes||offset+rain.length*stride>file.bytes
    ||catalog.stepSeconds!==3600*timeStep)throw Error("Unknown or incomplete solver record");
  const input=new DataView(buf,offset,rain.length*stride);
  let before=Array<number>(4).fill(soil.sat*x.wet/100);
  return rain.map((rate,i)=>{
    const v=(k:number)=>input.getFloat64(i*stride+k*8,true);
    const after=[v(5),v(6),v(7),v(8)];
    const gw=x.run==="RUN1"||x.run==="RUN2";
    const out={rain:rate*timeStep,infiltration:v(0),surface:v(1),subsurface:v(2),partition:v(3),overflow:v(4),
      before,after,depth:gw?v(9):null,aquifer:x.run==="RUN1"?v(10):null,firstPartition:v(11),firstDrain:gw?null:v(12)};
    if(![...after,out.infiltration,out.surface,out.subsurface,out.partition,out.overflow,out.firstPartition,v(9),v(10),v(12)].every(Number.isFinite)
      ||Math.abs(out.rain-out.infiltration-out.surface)>1e-7||Math.abs(out.surface-out.partition-out.overflow)>1e-7)
      throw Error("Invalid solver record");
    before=after;
    return out;
  });
}

export const keys=["infiltration","surface","subsurface","partition","overflow","rain"] as const;
export type Amounts=Pick<ColumnStep,typeof keys[number]>;
export type Pair={frame:RunFrame;source:ColumnStep;teaching:Amounts;ref:TerrainFrame;probe:number|null};
export function compareColumn(x:Setting,buf:ArrayBuffer):Pair[]{
  const soil=soils.find(s=>s.id===x.soil)!;
  const rain=rates(x.storm);
  // Match the complete 180 s input vector, even past the last rainfall.
  const control=simulateRunoff({boundary:"closed",rain:rain[0],duration:rain.length*timeStep,
    conductivity:soil.ks,wetness:x.wet},x.run,{intervalMinutes:3,amounts:rain.map(r=>r*timeStep)},undefined,soil.sat);
  return readColumn(x,buf).map((s,i)=>{
    const frame=control[i+1],tr=frame.trace!;
    const teaching={rain:tr.input,surface:tr.runoff,infiltration:tr.infiltrated,subsurface:tr.subsurface,partition:tr.partition.runoff,overflow:tr.overflow};
    const ref:TerrainFrame={rain:rain[i],water:s.after.map(v=>v/soil.sat),depth:s.depth,area:null,lateral:0,recharge:null,
      infiltration:s.infiltration/timeStep,surface:s.surface/timeStep,subsurface:s.subsurface/timeStep};
    // Diagnostic only. Apply the teaching inlet to the source's start profile,
    // leaving both trajectories intact. Groundwater states are not interchangeable.
    const [u,v,w,y]=s.before;
    const column=(u+3*v+6*w+10*y)/(20*soil.sat);
    const shallow=(u+3*v)/(4*soil.sat);
    const probe=s.depth!==null?null:surfacePartition(x.run,tr.input,Math.min(1,column),Math.min(1,shallow),
      null,0,tr.wettingHours,soil.ks,tr.initialWetness,timeStep,tr.parameters).runoff;
    return {frame,source:s,teaching,ref,probe};
  });
}
export function amounts(pairs:Pair[],from:number,to:number){
  const total=(side:"teaching"|"source")=>{
    const sums:Amounts={rain:0,partition:0,overflow:0,infiltration:0,surface:0,subsurface:0};
    for(let i=from;i<=to;i++)for(const k of keys)sums[k]+=pairs[i][side][k];
    return sums;
  };
  return {teaching:total("teaching"),source:total("source")};
}
