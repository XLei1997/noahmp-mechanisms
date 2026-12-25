import type {RunId} from "./schemes";
import type {Pair,Phase} from "./column-data";
import {metricAmount} from "./column-tools.ts";
import type {ChartMode,Metric} from "./column-tools";

export type Entry={run:RunId;pairs:Pair[]};
export type Series={run:RunId;source:number[];teaching:number[];delta:number[];peak:number};
export type LineKey="source"|"teaching"|"delta";

export function seriesFor({run,pairs}:Entry,metric:Metric,mode:ChartMode):Series{
  const source:number[]=[],teaching:number[]=[],delta:number[]=[];
  let peak=0;
  for(const [i,p] of pairs.entries()){
    const sum=mode==="cumulative"&&i>0;
    source.push(metricAmount(p.source,metric)+(sum?source[i-1]:0));
    teaching.push(metricAmount(p.teaching,metric)+(sum?teaching[i-1]:0));
    delta.push(source[i]-teaching[i]);
    if(Math.abs(delta[i])>Math.abs(delta[peak]))peak=i;
  }
  return {run,source,teaching,delta,peak};
}

export function phaseFor(metric:Metric,p:Pair):Phase{
  if(metric==="subsurface")return "drain";
  if(metric==="total"&&Math.abs(p.source.subsurface-p.teaching.subsurface)>Math.abs(p.source.surface-p.teaching.surface))return "drain";
  if(metric==="infiltration"||Math.abs(p.source.overflow-p.teaching.overflow)>Math.abs(p.source.partition-p.teaching.partition))return "soil";
  return "partition";
}

// Each sample is a step-end depth. Interpolate only for line hit testing.
// The readout, animation and equations always use the nearest actual step.
export function pickLine(lines:Series[],active:RunId,gap:boolean,fraction:number,value:number){
  const n=lines[0].delta.length;
  const raw=Math.min(n-1,Math.max(0,fraction*n-1));
  const sample=Math.abs(raw-Math.round(raw))<1e-10?Math.round(raw):raw;
  const i=Math.floor(sample),index=Math.round(sample);
  let distance=Infinity,run=active;
  for(const line of lines){
    for(const key of gap?["delta"] as const:["source","teaching"] as const){
      const a=line[key];
      const at=a[i]+(sample-i)*((a[i+1]??a[i])-a[i]);
      const d=Math.abs(at-value);
      if(d<distance||d===distance&&line.run===active){
        distance=d;
        run=line.run;
      }
    }
  }
  return {index,run,distance};
}

export function axis(lines:Series[],gap:boolean){
  let low=0,high=0;
  for(const line of lines){
    const a=gap?line.delta:[...line.source,...line.teaching];
    low=Math.min(low,...a);
    high=Math.max(high,...a);
  }
  const range=high-low;
  if(range===0)return {min:gap?-1:0,max:1,ticks:gap?[-1,0,1]:[0,.5,1]};
  const base=10**Math.floor(Math.log10(range/4));
  const unit=[1,2,2.5,5,10].find(v=>v*base>=range/4)!*base;
  const start=Math.floor(low/unit),end=Math.ceil(high/unit);
  return {min:start*unit,max:end*unit,ticks:Array.from({length:end-start+1},(_,i)=>(start+i)*unit)};
}
