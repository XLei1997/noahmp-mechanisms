import type {Pair,Phase,Setting} from "./column-data";
import type {Cell} from "./column-matrix";
import type {Metric} from "./column-tools";
import {metricAmount,phases} from "./column-tools.ts";

export type Budget={
  parts:Record<Phase,number|null>;
  gross:number;
  cancelled:number;
  ratio:number|null;
  leaders:Phase[];
};

// Fluxes are depths in mm. Soil redistribution contributes through overflow.
// Net infiltration has the opposite sign because both columns receive the
// same water input. A null term is outside the selected flux identity.
function contributions(pairs:readonly Pair[],metric:Metric,from:number,to:number){
  const surface=metric!=="subsurface";
  const drainage=metric==="total"||metric==="subsurface";
  let partition=0,soil=0,drain=0;
  for(let i=from;i<=to;i++){
    const {source:s,teaching:t}=pairs[i];
    if(surface){
      partition+=s.partition-t.partition;
      soil+=s.overflow-t.overflow;
    }
    if(drainage)drain+=s.subsurface-t.subsurface;
  }
  if(!Number.isFinite(partition)||!Number.isFinite(soil)||!Number.isFinite(drain))
    throw Error("Non-finite process contribution");
  if(metric==="infiltration"){
    partition=0-partition;
    soil=0-soil;
  }
  // Cancel opposite signs only after summing each process over the interval.
  const positive=Math.max(0,partition)+Math.max(0,soil)+Math.max(0,drain);
  const negative=Math.max(0,-partition)+Math.max(0,-soil)+Math.max(0,-drain);
  const parts={partition:surface?partition:null,soil:surface?soil:null,drain:drainage?drain:null};
  return {parts,gross:positive+negative,cancelled:Math.min(positive,negative)};
}

export function budget(pairs:readonly Pair[],metric:Metric,index:number,cumulative:boolean):Budget{
  if(!Number.isInteger(index)||index<0||index>=pairs.length)throw RangeError("Invalid budget index");
  const {parts,gross,cancelled}=contributions(pairs,metric,cumulative?0:index,index);
  const negligible=gross<1e-10;
  const ratio=negligible||metric==="subsurface"?null:2*cancelled/gross;
  const largest=Math.max(...phases.map(k=>Math.abs(parts[k]??0)));
  const tolerance=Math.max(1e-12,largest*1e-12);
  const leaders=negligible?[]:phases.filter(k=>{
    const v=parts[k];
    return v!==null&&largest-Math.abs(v)<=tolerance;
  });
  return {parts,gross,cancelled,ratio,leaders};
}

// Select the first largest offset in mm. The cell itself retains the signed
// flux difference so that the linked hydrograph still shows the same sample.
export function mostCancelled({run,storm,wet}:Setting,pairs:readonly Pair[],metric:Metric):Cell{
  if(!pairs.length)throw Error("No paired steps to summarize");
  let index=0,largest=-1;
  for(let i=0;i<pairs.length;i++){
    const {cancelled}=contributions(pairs,metric,i,i);
    if(cancelled>largest){largest=cancelled;index=i}
  }
  const source=metricAmount(pairs[index].source,metric);
  const teaching=metricAmount(pairs[index].teaching,metric);
  if(!Number.isFinite(source)||!Number.isFinite(teaching))throw Error("Non-finite paired amount");
  return {run,storm,wet,index,source,teaching,delta:source-teaching};
}
