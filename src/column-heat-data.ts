import {useEffect,useMemo,useState} from "react";
import {info} from "./column-data";
import type {Setting} from "./column-data";
import {loadColumn} from "./column-load";
import type {Filters,HeatRow,HeatStat} from "./column-heat-tools";
import {summarizeCase} from "./column-matrix";
import {budget,mostCancelled} from "./column-budget";
import {cumulative} from "./column-layers";
import type {Point} from "./column-layers";
export type {Point} from "./column-layers";
import {metrics} from "./column-tools";
import type {Metric} from "./column-tools";
import type {RunId} from "./schemes";
import {phaseFor} from "./column-series";

export type GridRow=HeatRow&{cell?:Point};
type Summary=Record<Metric,Record<HeatStat,Point>>;
type RecordRow={setting:Setting;status:HeatRow["status"];summary?:Summary};
const summaries=new Map<string,Summary>();

// Cache compact summaries only. Reopen the complete trace from the verified
// scheme/soil file when the visitor drills into an individual comparison.
async function forScheme(settings:Setting[],signal:AbortSignal){
  const out:RecordRow[]=[];
  let lastYield=performance.now(),failed=false;
  for(const setting of settings){
    if(signal.aborted)break;
    const {offset,key}=info(setting);
    if(typeof offset!=="number"){
      out.push({setting,status:offset==="waterTable"||offset==="dynamicVic"?offset:"unavailable"});
      continue;
    }
    const id=key+"/"+setting.storm+"/"+setting.wet;
    let summary=summaries.get(id);
    if(!summary&&!failed){
      try{
        const pairs=await loadColumn(setting,signal);
        if(signal.aborted)break;
        const result=summarizeCase(setting,pairs);
        summary={} as Summary;
        for(const metric of metrics){
          const values={...result[metric],cancel:mostCancelled(setting,pairs,metric)};
          const at=(stat:HeatStat):Point=>{
            const cell=values[stat];
            const b=budget(pairs,metric,cell.index,cumulative(stat));
            return {...cell,budget:b,phase:phaseFor(metric,pairs[cell.index])};
          };
          summary[metric]={peak:at("peak"),end:at("end"),accumulated:at("accumulated"),cancel:at("cancel")};
        }
        summaries.set(id,summary);
      }catch{
        summary=undefined;
        // All cases for a given scheme and soil share one download.
        failed=true;
      }
    }
    out.push({setting,status:summary?"ok":"failed",summary});
    if(performance.now()-lastYield>12){
      await new Promise(resolve=>setTimeout(resolve,0));
      lastYield=performance.now();
    }
  }
  return out;
}

export function useHeatRows(enabled:boolean,soil:number,runs:RunId[],{storms,wets,stat}:Filters,metric:Metric,retry:number){
  const [batch,setBatch]=useState<{key:string;rows:RecordRow[]}>();
  const key=JSON.stringify([soil,runs,storms,wets,retry]);
  useEffect(()=>{
    if(!enabled)return;
    const controller=new AbortController();
    const jobs=runs.map(run=>forScheme(storms.flatMap(storm=>
      wets.map(wet=>({run,soil,storm,wet}))),controller.signal));
    void Promise.all(jobs).then(groups=>{
      if(!controller.signal.aborted)setBatch({key,rows:groups.flat()});
    });
    return ()=>controller.abort();
  },[enabled,key,runs,storms,wets,soil]);
  return useMemo<GridRow[]|undefined>(()=>enabled&&batch?.key===key?
    batch.rows.map(({setting,summary,status})=>({setting,status,cell:summary?.[metric][stat]})):undefined,
    [enabled,batch,key,metric,stat]);
}
