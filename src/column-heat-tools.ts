import {events,rates,soils,wetness} from "./column-data.ts";
import type {Setting,Storm} from "./column-data";
import type {Cell,Statistic} from "./column-matrix";
import {eventNames,soilNames} from "./column-tools.ts";
import type {Metric} from "./column-tools";
import {revision,version} from "./model-baseline.ts";
import {timeStep} from "./runoff.ts";

export type Filters={storms:Storm[];wets:number[];stat:Statistic};
export type View="heat"|"inspect"|"single";
export type HeatRow={setting:Setting;cell?:Cell;status:"ok"|"waterTable"|"dynamicVic"|"unavailable"|"failed"};

function options<T extends number|string>(list:readonly T[],raw:string|null):T[]{
  const requested=new Set(raw?.split(",").map(s=>s.trim()));
  const found=list.filter(v=>requested.has(String(v)));
  return found.length?found:[...list];
}
export function readFilters(hash:string):{filters:Filters;view:View}{
  const p=new URLSearchParams(hash.split("?")[1]);
  const view=p.get("view"),stat=p.get("stat");
  return {
    filters:{
      storms:options(events,p.get("storms")),
      wets:options(wetness,p.get("wets")),
      stat:stat==="end"||stat==="accumulated"?stat:"peak"
    },
    view:view==="heat"||view==="inspect"?view:"single"
  };
}

export function withGrid(url:string,filters:Filters,view:View):string{
  if(view==="single")return url;
  const u=new URL(url);
  const [route,query]=u.hash.split("?");
  const p=new URLSearchParams(query);
  p.set("view",view);
  p.set("storms",options(events,filters.storms.join(",")).join(","));
  p.set("wets",options(wetness,filters.wets.join(",")).join(","));
  p.set("stat",filters.stat);
  u.hash=route+"?"+p.toString().replaceAll("%2C",",");
  return u.href;
}

const statusText:Record<HeatRow["status"],[string,string]>={
  ok:["Verified pair","已核验"],
  waterTable:["Unconfirmed · incompatible initial water table","待确认 · 初始水位与均匀剖面不相容"],
  dynamicVic:["Unconfirmed · Dynamic VIC branch check","待确认 · 动态 VIC 分支未通过核验"],
  unavailable:["Unconfirmed · no paired result","待确认 · 暂无配对结果"],
  failed:["Load or verification failed","加载或校验失败"]
};
const statNames:Record<Statistic,[string,string]>={
  peak:["Largest absolute step difference","单步绝对差值最大时"],
  end:["Full simulation total","全时段累计"],
  accumulated:["Largest absolute cumulative difference","累计绝对差值最大时"]
};
const metricNames:Record<Metric,string>={
  infiltration:"净入渗",surface:"地表径流",subsurface:"地下径流",total:"总径流"
};
function escapeField(value:number|string){
  const s=String(value);
  return /[",\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;
}

export function heatCsv(rows:HeatRow[],metric:Metric,stat:Statistic,zh:boolean):string{
  const lang=zh?1:0;
  const header=zh?[
    "版本","源码提交","方案","事件编号","事件","总雨量_mm","有雨时长_h","模拟时长_h","STAS","土壤类型",
    "饱和含水量","饱和导水率_mm_h","初始相对湿度_%","指标","统计口径","状态码","状态",
    "步末_min","教学_mm","源码_mm","源码减教学_mm"
  ]:[
    "version","revision","scheme","event","event_name","rain_mm","wet_hours","simulation_hours","STAS","soil",
    "saturation","Ks_mm_h","initial_wetness_pct","metric","statistic","status_code","status",
    "end_min","teaching_mm","source_mm","source_minus_teaching_mm"
  ];
  const lines=rows.map(({setting,cell,status})=>{
    const {run,storm,wet}=setting;
    const soil=soils.find(s=>s.id===setting.soil)!;
    const rain=rates(storm);
    const total=rain.reduce((sum,rate)=>sum+rate,0)*timeStep;
    const state=status==="ok"&&!cell?"unavailable":status;
    const result=state==="ok"?cell:undefined;
    return [
      version,revision,run,storm,eventNames[storm][lang],+total.toFixed(9),
      rain.filter(rate=>rate>0).length*timeStep,rain.length*timeStep,
      soil.id,soilNames[soil.id][lang],soil.sat,soil.ks,wet,zh?metricNames[metric]:metric,
      statNames[stat][lang],state,statusText[state][lang],
      result?(result.index+1)*(timeStep*60):"",result?.teaching??"",result?.source??"",result?.delta??""
    ];
  });
  return "\ufeff"+[header,...lines].map(row=>row.map(escapeField).join(",")).join("\r\n");
}

export function downloadHeat(rows:HeatRow[],metric:Metric,stat:Statistic,zh:boolean):void{
  if(!rows.length)return;
  const file=new Blob([heatCsv(rows,metric,stat,zh)],{type:"text/csv;charset=utf-8"});
  const link=document.createElement("a");
  link.href=URL.createObjectURL(file);
  link.download=["NoahMP",zh?"跨事件源码对照":"paired-heatmap","STAS"+rows[0].setting.soil,metric,stat].join("-")+".csv";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1200);
}
