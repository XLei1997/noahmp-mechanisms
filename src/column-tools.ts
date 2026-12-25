import type {Amounts, Pair, Phase, Setting, Storm} from "./column-data";
import {events,keys,rates,soils,wetness} from "./column-data.ts";
import {revision,version} from "./model-baseline.ts";
import type {RunId} from "./schemes";
import {schemeOptions} from "./schemes.ts";

export const phases:Phase[]=["partition","soil","drain"];
export const eventNames:Record<Storm,[string,string]>={
  demo:["30 mm/h · 3 h","均匀雨 30 mm/h · 3 h"],
  heavy:["60 mm/h · 2 h","强降雨 60 mm/h · 2 h"],
  light:["16 mm/h · 5 h","持续雨 16 mm/h · 5 h"],
  dry:["42 mm/h · 1.5 h","短历时 42 mm/h · 1.5 h"],
  pulse:["Two bursts · 15 and 75 mm/h","双峰雨 · 15 和 75 mm/h"],
  "zhengzhou-2021":["Zhengzhou · Jul 20, 2021","郑州实测 · 2021 年 7 月 20 日"],
};
export const soilNames:Record<number,[string,string]>={3:["Sandy loam","砂壤土"],6:["Loam","壤土"],12:["Clay","黏土"]};
export const metrics=["infiltration","surface","subsurface","total"] as const;
export type Metric=typeof metrics[number];
export type ChartMode="step"|"cumulative";
export type Launch={hash:string;initialRun:RunId;initialWet:number;initialEvent:string;initialSelection?:readonly RunId[]};
const isRun=(id:string):id is RunId=>schemeOptions.some(s=>s.id===id);
export function setup({hash,initialRun,initialWet,initialEvent,initialSelection}:Launch){
  const p=new URLSearchParams(hash.split("?")[1]);
  const requested=schemeOptions.find(o=>o.id===p.get("run"))?.id;
  // Legacy links contained only the active scheme. Never merge those with
  // the choices of the current visitor or drop an unavailable selection.
  const list=p.has("runs")?p.get("runs")!.split(","):
    p.has("run")?[requested??"RUN3"]:
    initialSelection?.length?[initialRun,...initialSelection]:
    [...new Set([initialRun,"RUN3","RUN4","RUN6"])].slice(0,3);
  const selected=[...new Set(list.filter(isRun))];
  if(!selected.length)selected.push(requested??initialRun);
  const run=requested&&selected.includes(requested)?requested:selected[0];
  const demo=new Map<string,Storm>([["Moderate storm","demo"],["Dry soil","dry"],["Wet soil","light"],["Heavy storm","heavy"]]);
  const storm=events.find(v=>v===(p.get("storm")??initialEvent))??demo.get(initialEvent)??"demo";
  const soil=soils.find(v=>v.id===Number(p.get("soil")))?.id??6;
  const wet=wetness.find(w=>w===Number(p.get("wet")??initialWet))??58;
  const setting:Setting={run,storm,soil,wet};
  const metric:Metric=metrics.find(k=>k===p.get("metric"))??
    (p.get("phase")==="soil"?"infiltration":p.get("phase")==="drain"?"subsurface":"surface");
  const mode:ChartMode=p.get("mode")==="cumulative"?"cumulative":"step";
  const phase:Phase=phases.find(x=>x===p.get("phase"))??
    (metric==="infiltration"?"soil":metric==="subsurface"?"drain":"partition");
  const step=Number(p.get("step"));
  const index=Number.isInteger(step)&&step>0&&step<=rates(storm).length?step-1:0;
  const span=Number(p.get("span"));
  return {setting,phase,index,span:span===1||span===2?span:0,selected,metric,mode};
}
export function shareUrl(s:Setting,index:number,phase:Phase,span:number,lang:string,selected:readonly RunId[],metric:Metric,mode:ChartMode){
  const u=new URL(location.pathname,location.origin);
  u.searchParams.set("lang",lang);
  u.hash="run-source?"+new URLSearchParams({run:s.run,storm:s.storm,soil:String(s.soil),wet:String(s.wet),
    step:String(index+1),phase,span:String(span),runs:selected.join(","),metric,mode}).toString().replaceAll("%2C",",");
  return u.href;
}
export const num=(x:number)=>x<0&&x>-1e-12?"0":x!==0&&Math.abs(x)<1e-4?x.toExponential(2):String(+x.toFixed(4));
export const signed=(x:number)=>Math.abs(x)<1e-12?"≈0":(x>0?"+":"−")+num(Math.abs(x));
type Entry={run:RunId;pairs:readonly Pair[]};
export function metricAmount(a:Amounts,metric:Metric){
  return metric==="total"?a.surface+a.subsurface:a[metric];
}
export function columnCsv(entries:readonly Entry[],s:Setting,zh:boolean){
  const soil=soils.find(v=>v.id===s.soil)!;
  const fields=zh?["净入渗","地表径流","地下径流","初次产流","溢流","来水"]:keys;
  const columns=zh?["版本","源码提交","方案","降雨","STAS","初始相对湿度_%","饱和含水量","饱和导水率_mm_h","步末_min"]:
    ["version","revision","scheme","event","STAS","initial_wetness_pct","saturation","Ks_mm_h","end_min"];
  const labels=zh?["教学","源码","源码减教学"]:["teaching","source","source_minus_teaching"];
  const chartFields=zh?["净入渗","地表径流","地下径流","总径流"]:metrics;
  // Keep existing step and profile columns first for older CSV readers.
  const header=[...columns,...labels.flatMap(l=>fields.map(k=>l+"_"+k+"_mm")),
    ...labels.slice(0,2).flatMap(l=>[1,2,3,4].map(i=>l+"_theta"+i+"_m3_m3")),
    ...labels.map(l=>l+(zh?"_总径流_mm":"_total_mm")),
    ...labels.flatMap(l=>chartFields.map(k=>l+(zh?"_累计":"_cumulative_")+k+"_mm"))];
  const rows=entries.flatMap(({run,pairs})=>{
    const teach=metrics.map(()=>0),source=metrics.map(()=>0);
    return pairs.map(({teaching:t,source:n,frame},i)=>{
      const tt=metricAmount(t,"total"),nt=metricAmount(n,"total");
      metrics.forEach((m,j)=>{
        teach[j]+=metricAmount(t,m);
        source[j]+=metricAmount(n,m);
      });
      return [version,revision,run,s.storm,s.soil,s.wet,soil.sat,soil.ks,(i+1)*3,
        ...keys.map(k=>t[k]),...keys.map(k=>n[k]),...keys.map(k=>n[k]-t[k]),...frame.water.map(v=>v*soil.sat),...n.after,
        tt,nt,nt-tt,...teach,...source,...source.map((v,j)=>v-teach[j])];
    });
  });
  return "\ufeff"+[header,...rows].map(row=>row.join(",")).join("\r\n");
}
export function download(entries:readonly Entry[],s:Setting,zh:boolean){
  if(!entries.length)return;
  const file=new Blob([columnCsv(entries,s,zh)],{type:"text/csv;charset=utf-8"});
  const link=document.createElement("a");
  link.href=URL.createObjectURL(file);
  link.download=["NoahMP",entries.map(e=>e.run).join("-"),"STAS"+s.soil,s.storm,s.wet,zh?"源码对照":"paired"].join("-")+".csv";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1200);
}
