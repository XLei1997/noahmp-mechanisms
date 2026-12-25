import type {Study} from "./study-data";
import type {AuditRow} from "./audit";

export type Pair=readonly [string,string];
export const targets={
  all:["All targets","全部研究对象"],
  flow:["River discharge","河道流量"],runoff:["Runoff","径流／产流"],et:["Evapotranspiration","蒸散发 ET"],
  snow:["Snow","积雪与融雪"],soil:["Soil moisture","土壤水分"],energy:["Energy fluxes","能量与热通量"],
  flood:["Floods and peaks","洪水与洪峰"],low:["Low flows","低流量"],water:["Groundwater & storage","地下水与储水量"],
  vegetation:["Vegetation & carbon","植被与碳通量"],weather:["Weather","近地气象与降水"],other:["Other targets","其他对象"]
} as const;
export const climates={
  arid:["Arid / semi-arid","干旱与半干旱区"],humid:["Humid","湿润区"],cold:["Cold","寒冷区"],alpine:["High-elevation cold","高寒区"],
  temperate:["Temperate (incl. warm)","温带（含暖温带）"],tropical:["Tropical (incl. equatorial)","热带（含赤道区）"],monsoon:["Monsoon","季风区"]
} as const;
export const scales={national:["National coverage","全国范围"],basin:["River basin","流域"],region:["Regional","区域"],site:["Site / network","站点与站网"],global:["Global","全球与跨洲"],other:["Other scales","其他尺度"]} as const;
export const processes={
  RUN:["RUN · Runoff","RUN 径流与地下水"],RAD:["RAD · Canopy radiation","RAD 冠层辐射"],
  PTP:["PTP · Precipitation phase","PTP 雨雪划分"],SFR:["SFR · Soil resistance","SFR 土壤表面阻力"],
  STC:["Stomatal conductance","气孔导度"],BTR:["Water stress (β)","水分胁迫 β"],
  SFC:["Turbulent exchange","湍流交换"],ALB:["Snow albedo","积雪反照率"],VEG:["Vegetation","植被过程"],SOIL:["Soil physics","土壤水热与参数"]
} as const;
export const designs={compare:["Scheme comparison","方案对比"],sensitivity:["Sensitivity study","敏感性分析"],config:["Configuration or input test","配置或输入检验"]} as const;
export const origins={
  paper:["Reported in paper","原文明确描述"],geo:["Geographic inference","地理叠加推断"],new:["Inferred only","仅地理推断"],
  both:["Both sources","两类依据都有"],multi:["Multi-climate basins","跨气候区流域"],basin:["Reference watershed","流域参考范围"],
  domain:["Domain / extent","模式域或外框"],site:["Sites","站点定位"],context:["Regional context","区域背景参照"],pending:["Unconfirmed","待确认"]
} as const;
export const zones:Record<string,Pair>={
  A:["A · Tropical","A · 热带"],B:["B · Arid","B · 干旱"],C:["C · Temperate","C · 温带"],D:["D · Cold","D · 冷温带"],E:["E · Polar","E · 极地"],
  Af:["Rainforest","热带雨林"],Am:["Tropical monsoon","热带季风"],Aw:["Savanna","热带草原"],
  BWh:["Hot desert","热沙漠"],BWk:["Cold desert","冷沙漠"],BSh:["Hot steppe","热半干旱"],BSk:["Cold steppe","冷半干旱"],
  ET:["Tundra","苔原"],EF:["Ice cap","冰原"]
};
for(const [type,en,zh] of [["C","Temperate","温带"],["D","Cold","冷温带"]])
  for(const [season,dry,cn] of [["s","dry summer","夏干"],["w","dry winter","冬干"],["f","no dry season","全年湿润"]])
    for(const [letter,summer,label] of [["a","hot summer","热夏"],["b","warm summer","暖夏"],["c","cold summer","凉夏"],["d","very cold winter","严冬"]])
      if(type==="D"||letter!=="d")zones[type+season+letter]=[en+", "+dry+", "+summer,zh+cn+label];
export type Footprint={
  kind:"basin"|"site"|"context"|"domain";name:Pair;source:string;url:string;
  points?:[number,number,string|null][];exact?:boolean;areas?:Record<string,number>;total?:number;valid?:number;
};
export function zoneCodes(area?:Footprint){
  return area?.points?[...new Set(area.points.map(p=>p[2]).filter((x):x is string=>!!x))]:Object.keys(area?.areas||{});
}
export function climateTags(climate:string,area?:Footprint){
  const codes=zoneCodes(area);
  const origin=climate?["paper"]:[];
  if(area&&codes.length){
    origin.push("geo",area.kind,climate?"both":"new");
    if(area.kind==="basin"&&codes.length>1)origin.push("multi");
  }else if(!climate)origin.push("pending");
  return {origin,kg:[...new Set(codes.map(x=>x[0])),...codes]};
}
export const fields=["target","scale","country","admin","basin","climate","process","place","origin","kg"] as const;
export type Field=typeof fields[number];
export type Filters=Record<Field,string>;
export type Tags=Record<string,readonly string[]>;
export type Source={
  id:string;doi:string;title:string;author:string;year:number;region:Pair;finding:Pair;scope:Pair;note:Pair;
  evidence:"full"|"abstract"|"curated";design:keyof typeof designs;unit:string;
  country:string[];admin:string[];basin:string[];climate:string[];target:string[];process:string[];scale:string[];
  origin:string[];kg:string[];reused:boolean;map:boolean; keywords:string;
};
export const clean=(s:string)=>s.normalize("NFKD").toLowerCase().replace(/[\s\u0300-\u036f\-–—]/g,"");
const split=(s:string)=>s?s.split(","):[];
export function defaults(sensitivity:boolean):Filters{
  return {target:sensitivity?"et":"flow",country:"",basin:"",admin:"",climate:"",scale:"",process:"",place:"",origin:"",kg:""};
}
export function parseFilters(hash:string,sensitivity:boolean){
  const query=new URLSearchParams(hash.split("?")[1]);
  const filters=defaults(sensitivity);
  for(const key of fields)if(query.has(key))filters[key]=query.get(key)!.slice(0,80);
  if(!Object.hasOwn(targets,filters.target))filters.target=defaults(sensitivity).target;
  return filters;
}
export function supportHash(f:Filters,sensitivity:boolean){
  const params=new URLSearchParams();
  for(const k of fields)if(f[k])params.set(k,f[k]);
  return (sensitivity?"#study-sensitivity?":"#study-climate?")+params;
}
export function makeSources(tags:Tags,studies:Study[],audits:AuditRow[],info:Record<string,{evidence?:string;map:boolean}>,geo:Record<string,Footprint>={}){
  const seen=new Set<string>(),out:Source[]=[];
  function add(s:Omit<Source,"kg"|"origin"|"design"|"country"|"admin"|"basin"|"climate"|"target"|"process"|"scale"|"keywords"|"unit">){
    const t=tags[s.id];
    if(!t||!Object.hasOwn(designs,t[7])||seen.has(s.doi.toLowerCase()))return;
    seen.add(s.doi.toLowerCase());
    const [country,admin,basin,scale,climate,target,process,design]=t;
    // Both language editions belong to one study. Two European analyses share one ensemble.
    const unit=({"audit-235":"audit-166","audit-308":"audit-300"} as Record<string,string>)[s.id]||s.id;
    out.push({...s,...climateTags(climate,geo[s.id]),unit,design:design as Source["design"],country:split(country),admin:split(admin),basin:split(basin),
      scale:[scale],climate:split(climate),target:split(target),process:split(process),
      keywords:clean([...s.region,admin,basin].join("|"))});
  }
  for(const s of studies){
    const meta=info[s.id];
    add({id:s.id,doi:s.doi,title:s.title,author:s.cite,year:s.year,region:s.region,finding:s.finding,
      scope:s.scope,note:s.design,map:!!meta?.map,reused:false,evidence:meta?.evidence==="full"?"full":meta?.evidence==="abstract"?"abstract":"curated"});
  }
  for(const a of audits){
    // #73 explicitly reanalyses a multi-physics ensemble. Keep its origin visible.
    if((a.kind!=="run"&&a.n!==73)||a.level==="title"||!a.finding[0]||!a.finding[1])continue;
    add({id:"audit-"+a.n,doi:a.doi,title:a.title,author:a.author,year:a.year,region:a.region,finding:[a.finding[0],a.finding[1]],
      note:[a.scheme[0]||"",a.scheme[1]||""],scope:[a.metric[0]||"",a.metric[1]||""],
      evidence:a.level,map:a.lon!==null,reused:a.kind==="product"});
  }
  return out;
}
export function matches(r:Source,f:Filters){
  return fields.every(k=>{
    const value=f[k];
    if(!value||k==="target"&&value==="all")return true;
    if(k!=="place")return r[k].includes(value);
    const term=clean(value).replace(/流域$/,"").replace(/^雅江$/,"雅鲁藏布江");
    return r.keywords.includes(term);
  });
}
export const isAnalysis=(r:Source)=>r.design!=="config";
export const units=(rows:Source[])=>new Set(rows.map(r=>r.unit)).size;
export function rankSources(rows:Source[],sensitivity:boolean,priority:string[]=[]){
  const score=(r:Source)=>(priority.includes(r.id)?1000-priority.indexOf(r.id):0)+
    (r.design==="sensitivity"&&sensitivity?30:r.design==="compare"&&!sensitivity?30:isAnalysis(r)?20:0)+
    (r.evidence==="abstract"?0:6)+(r.reused?-1:0);
  return rows.slice().sort((a,b)=>score(b)-score(a)||b.year-a.year||a.id.localeCompare(b.id));
}
// The regional context is never merged with the matched set. Relax geography, never the target.
export function contextFor(all:Source[],f:Filters,matched:Source[]){
  if(f.target==="all"||units(matched)>=2)return [];
  const excluded=new Set(matched.map(r=>r.unit));
  const pool=rankSources(all.filter(r=>!excluded.has(r.unit)&&r.target.includes(f.target)&&(!f.process||r.process.includes(f.process))),false);
  function similarity(r:Source){
    return (f.country&&r.country.includes(f.country)?16:0)+(f.climate&&r.climate.includes(f.climate)?8:0)+
      (f.basin&&r.basin.includes(f.basin)?16:0)+(f.admin&&r.admin.includes(f.admin)?16:0)+
      (r.scale.includes("global")?4:0)+(f.scale&&r.scale.includes(f.scale)?2:0);
  }
  return pool.sort((a,b)=>similarity(b)-similarity(a)).filter(r=>{
    if(excluded.has(r.unit))return false;
    excluded.add(r.unit);return true;
  }).slice(0,2);
}
