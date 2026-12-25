import type {RunId} from "./schemes";
import type {Pair,Setting,Storm} from "./column-data";
import type {Metric} from "./column-tools";
import {metricAmount,metrics} from "./column-tools.ts";

export type Statistic="peak"|"end"|"accumulated";
export type Cell={run:RunId;storm:Storm;wet:number;index:number;source:number;teaching:number;delta:number};

// Preserve the sign and first occurrence of a tie, as in seriesFor.
export function greatest(cells:readonly Cell[]):Cell|undefined{
  let best:Cell|undefined;
  for(const cell of cells){
    if(!best||Math.abs(cell.delta)>Math.abs(best.delta))best=cell;
  }
  return best;
}

// Only retain three time points per metric. Indices refer to 180 s intervals
// in the corresponding paired series, including the post-rainfall period.
export function summarizeCase({run,storm,wet}:Setting,pairs:Pair[]):Record<Metric,Record<Statistic,Cell>>{
  if(!pairs.length)throw Error("No paired steps to summarize");
  const cell=(index:number,source:number,teaching:number):Cell=>
    ({run,storm,wet,index,source,teaching,delta:source-teaching});
  const result={} as Record<Metric,Record<Statistic,Cell>>;
  for(const metric of metrics){
    let source=0,teaching=0;
    let peak=cell(0,0,0),accumulated=cell(0,0,0);
    for(let i=0;i<pairs.length;i++){
      const s=metricAmount(pairs[i].source,metric),t=metricAmount(pairs[i].teaching,metric);
      if(!Number.isFinite(s)||!Number.isFinite(t))throw Error("Non-finite paired amount");
      if(i===0||Math.abs(s-t)>Math.abs(peak.delta))peak=cell(i,s,t);
      // Subtract the cumulative depths to match the plotted and exported values.
      source+=s;
      teaching+=t;
      if(i===0||Math.abs(source-teaching)>Math.abs(accumulated.delta))accumulated=cell(i,source,teaching);
    }
    result[metric]={peak,accumulated,end:cell(pairs.length-1,source,teaching)};
  }
  return result;
}
