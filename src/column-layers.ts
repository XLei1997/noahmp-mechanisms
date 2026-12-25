import type {Phase} from "./column-data";
import type {Filters,HeatStat,Layer} from "./column-heat-tools";
import type {Budget} from "./column-budget";
import type {Metric} from "./column-tools";
import type {Cell} from "./column-matrix";

export type Point=Cell&{phase:Phase;budget:Budget};
export const componentNames:Record<Phase,[string,string]>={
  partition:["Initial runoff","初次产流"],
  soil:["Redistribution & overflow","传水与溢流"],
  drain:["Subsurface discharge","地下排水"]
};
export const layerNames:Record<Layer,[string,string]>={
  net:["Net gap","净差值"],lead:["Dominant process","主导过程"],...componentNames,
  cancelled:["Offset (mm)","抵消量"],ratio:["Cancellation (%)","抵消率"]
};
export const compactNames:Record<Phase,[string,string]>={
  partition:["Split","初产"],soil:["Spill","溢流"],drain:["Drain","排水"]
};
export const accents:Record<Phase,string>={partition:"#ad4b12",soil:"#186a99",drain:"#147563"};
export const phaseKeys:Phase[]=["partition","soil","drain"];
export const contributing=(metric:Metric):Phase[]=>metric==="total"?phaseKeys:
  metric==="subsurface"?["drain"]:["partition","soil"];
export const cumulative=(stat:HeatStat)=>stat==="accumulated"||stat==="end";
export const isPhase=(layer:Layer):layer is Phase=>layer==="partition"||layer==="soil"||layer==="drain";
export function layers(metric:Metric):Layer[]{
  return metric==="subsurface"?["net","drain"]:["net","lead",...contributing(metric),"cancelled","ratio"];
}
export function compatible(filters:Filters,metric:Metric):Filters{
  const layer=filters.layer??"net";
  const invalid=!layers(metric).includes(layer);
  if(!invalid&&!(filters.stat==="cancel"&&metric==="subsurface"))return filters;
  return {...filters,layer:invalid?"net":layer,stat:metric==="subsurface"&&filters.stat==="cancel"?"peak":filters.stat};
}

export function leader(b:Budget):Phase|"tie"|"none"{
  return b.leaders.length===0?"none":b.leaders.length>1?"tie":b.leaders[0];
}
// Layer changes never reselect a time. Even for a cumulative cell the formula
// view uses the process chosen here at the actual end step of that interval.
export function focusFor(p:Point,layer:Layer):Phase{
  if(isPhase(layer))return layer;
  if(layer==="net")return p.phase;
  return p.budget.leaders[0]??p.phase;
}
export function layerValue(p:Point,layer:Layer):number|null{
  const b=p.budget;
  if(isPhase(layer))return b.parts[layer];
  if(layer==="lead")return b.leaders.length?b.parts[b.leaders[0]]:0;
  if(layer==="cancelled")return b.cancelled;
  if(layer==="ratio")return b.ratio===null?null:b.ratio*100;
  return p.delta;
}
export function strongest(cells:readonly Point[],layer:Layer){
  let best:Point|undefined;
  let high=-1;
  for(const point of cells){
    const v=layerValue(point,layer);
    if(v!==null&&Math.abs(v)>high){
      best=point;
      high=Math.abs(v);
    }
  }
  return best;
}
