import type {Pair, Phase, Setting, Storm} from "./column-data";
import {events,keys,rates,soils,wetness} from "./column-data";
import {revision,version} from "./model-baseline";
import type {RunId} from "./schemes";
import {schemeOptions} from "./schemes";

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
export type Launch={hash:string;initialRun:RunId;initialWet:number;initialEvent:string};
export function setup({hash,initialRun,initialWet,initialEvent}:Launch){
  const p=new URLSearchParams(hash.split("?")[1]);
  const requested=p.get("run")??initialRun;
  const run=schemeOptions.find(o=>o.id===requested)?.id??"RUN3";
  const demo=new Map<string,Storm>([["Moderate storm","demo"],["Dry soil","dry"],["Wet soil","light"],["Heavy storm","heavy"]]);
  const storm=events.find(v=>v===(p.get("storm")??initialEvent))??demo.get(initialEvent)??"demo";
  const soil=soils.find(v=>v.id===Number(p.get("soil")))?.id??6;
  const wet=wetness.find(w=>w===Number(p.get("wet")??initialWet))??58;
  const setting:Setting={run,storm,soil,wet};
  const phase=phases.find(x=>x===p.get("phase"))??"partition";
  const step=Number(p.get("step"));
  const index=Number.isInteger(step)&&step>0&&step<=rates(storm).length?step-1:0;
  const span=Number(p.get("span"));
  return {setting,phase,index,span:span===1||span===2?span:0};
}
export function shareUrl(s:Setting,index:number,phase:Phase,span:number,lang:string){
  const u=new URL(location.pathname,location.origin);
  u.searchParams.set("lang",lang);
  u.hash="run-source?"+new URLSearchParams({run:s.run,storm:s.storm,soil:String(s.soil),wet:String(s.wet),
    step:String(index+1),phase,span:String(span)});
  return u.href;
}
export const num=(x:number)=>x<0&&x>-1e-12?"0":x!==0&&Math.abs(x)<1e-4?x.toExponential(2):String(+x.toFixed(4));
export const signed=(x:number)=>Math.abs(x)<1e-12?"≈0":(x>0?"+":"−")+num(Math.abs(x));
export function download(pairs:Pair[],s:Setting,zh:boolean){
  const soil=soils.find(v=>v.id===s.soil)!;
  const fields=zh?["净入渗","地表径流","地下径流","初次产流","溢流","来水"]:keys;
  const columns=zh?["版本","源码提交","方案","降雨","STAS","初始相对湿度_%","饱和含水量","饱和导水率_mm_h","步末_min"]:
    ["version","revision","scheme","event","STAS","initial_wetness_pct","saturation","Ks_mm_h","end_min"];
  const labels=zh?["教学","源码","源码减教学"]:["teaching","source","source_minus_teaching"];
  const header=[...columns,...labels.flatMap(l=>fields.map(k=>l+"_"+k+"_mm")),
    ...labels.slice(0,2).flatMap(l=>[1,2,3,4].map(i=>l+"_theta"+i+"_m3_m3"))];
  const rows=pairs.map(({teaching:t,source:n,frame},i)=>[version,revision,s.run,s.storm,s.soil,s.wet,soil.sat,soil.ks,(i+1)*3,
    ...keys.map(k=>t[k]),...keys.map(k=>n[k]),...keys.map(k=>n[k]-t[k]),...frame.water.map(v=>v*soil.sat),...n.after]);
  const file=new Blob(["\ufeff"+[header,...rows].map(row=>row.join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"});
  const link=document.createElement("a");
  link.href=URL.createObjectURL(file);
  link.download=["NoahMP",s.run,"STAS"+s.soil,s.storm,s.wet,zh?"源码对照":"paired"].join("-")+".csv";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1200);
}
