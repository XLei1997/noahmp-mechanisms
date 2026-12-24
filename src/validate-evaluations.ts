import type { Study } from "./study-data";
import type { ProcessEntry } from "./catalog-types";
import type { Area } from "./atlas-data";

export const topics=["runoff","flow","lowflow","flood","snow","et","soil","tws","energy","groundwater","vegetation"];
export type Weekly = {checked:string; records:{added:string;study:Study;area:Area;source?:string;evidence?:'abstract'|'full'}[]};
const isText=(x:unknown):x is string=>typeof x==="string"&&x.trim().length>0;
const list=(x:unknown):x is string[]=>Array.isArray(x)&&x.every(isText);
const pair=(x:unknown)=>list(x)&&x.length===2;
const unique=(x:string[])=>list(x)&&new Set(x).size===x.length;
const date=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&new Date(v).toISOString().slice(0,10)===v;

export function validateFeed(feed:Weekly,base:Study[],catalog:ProcessEntry[]){
  if(!date(feed.checked)||!Array.isArray(feed.records))throw Error("Invalid feed header");
  const ids=new Set(base.map(s=>s.id)), dois=new Set(base.map(s=>s.doi.toLowerCase()));
  for(const {study:s,area:a,added,source,evidence} of feed.records){
    if((source!==undefined||evidence!==undefined)&&(!(evidence==="abstract"||evidence==="full")||!isText(source)||!source.startsWith("https://")))throw Error("Invalid source "+s.id);
    if(!date(added)||added>feed.checked||!isText(s.id)||!/^[a-z0-9][a-z0-9-]+$/.test(s.id)||ids.has(s.id)||
       ["radar","map","sensitivity","related","index","matched","climate","updates"].includes(s.id)||s.id.startsWith("map-")||
       !isText(s.doi)||!/^10\.\d{4,9}\/[-._;()/:a-z0-9]+$/i.test(s.doi)||dois.has(s.doi.toLowerCase()))throw Error("Invalid date, ID or DOI "+s.id);
    ids.add(s.id);dois.add(s.doi.toLowerCase());
    if(!Number.isInteger(s.year)||s.year<2000||s.year>Number(feed.checked.slice(0,4))+1||!isText(s.title)||!isText(s.cite)||
      ![s.region,s.finding,s.design,s.scope,s.tryIt,a.advice].every(pair))throw Error("Incomplete evidence "+s.id);
    if(!unique(s.processes)||!s.processes.length||s.processes.some(id=>!catalog.some(p=>p.id===id)))throw Error("Unknown process "+s.id);
    const validCodes=catalog.filter(p=>p.demo&&s.processes.includes(p.id)).flatMap(p=>p.options?.filter(o=>p.demo!=="albedo"||o.value!=="3").map(o=>p.demo!.toUpperCase()+o.value)??[]);
    if(!unique(s.schemes)||s.schemes.some(code=>!validCodes.includes(code))||
      (a.candidate!==undefined&&(!unique(a.candidate)||!a.candidate.length||a.candidate.some(c=>!s.schemes.includes(c)))))throw Error("Unknown scheme "+s.id);
    if(!list(a.aliases)||!a.aliases.length||!unique(a.topics)||!a.topics.length||a.topics.some(t=>!topics.includes(t))||
      !((a.lon===null&&a.lat===null)||(a.lon!==null&&a.lat!==null&&Number.isFinite(a.lon)&&Number.isFinite(a.lat)&&Math.abs(a.lon)<=180&&Math.abs(a.lat)<=90)))throw Error("Invalid region "+s.id);
  }
  return feed;
}
