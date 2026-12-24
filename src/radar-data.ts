export type Pair=[string,string];
export type StudyRecord={
  id:string; title:string; doi:string; year:number; cite:string; region:Pair;
  finding:Pair; design:Pair; scope:Pair; tryIt:Pair; processes:string[]; schemes:string[]
};
export type Evaluation={study:StudyRecord;area:{topics:string[];aliases:string[];lon:number|null;lat:number|null;advice:Pair};
  source?:string;evidence?:"full"|"abstract";added?:string};
export type Work=[doi:string,year:number,author:string,title:string,mask:number];
export type Item={title:string;doi:string;year:number;author:string;mask:number;record?:Evaluation};
export type Index={checked:string;count:number;parts:string[]};
export const topics:Record<string,Pair>={
  runoff:["Runoff","径流"],flow:["Streamflow","流量"],lowflow:["Low flow","低流量"],flood:["Floods","洪水与洪峰"],
  snow:["Snow","雪过程"],tws:["Terrestrial water storage","陆地水储量"],soil:["Soil moisture","土壤水分"],groundwater:["Groundwater","地下水"],et:["Evapotranspiration","蒸散发"],
  vegetation:["Vegetation","植被"],energy:["Energy fluxes","能量通量"]
};
export const model=(m:number)=>!!(m&12);
const fold=(t:string)=>t.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g,"").replace(/[\s‐‑–—_\-]+/g,"");
const synonyms:Record<string,string>={
  中国:"china chinese",青藏高原:"TibetanPlateau tibet",华北:"NorthChina",新疆:"Xinjiang",长江:"Yangtze",黄河:"YellowRiver",雅江:"Yarlung Tsangpo",
  美国:"UnitedStates CONUS USA",印度:"India",欧洲:"Europe",非洲:"Africa",亚马孙:"Amazon",韩国:"Korea",澳大利亚:"Australia",
  径流:"runoff streamflow",流量:"streamflow discharge",洪峰:"flood peakflow",洪水:"flood",蒸散发:"evapotranspiration",积雪:"snow",雪:"snow",土壤水分:"soilmoisture",
  土壤湿度:"soilmoisture",地下水:"groundwater",陆地水储量:"terrestrialwaterstorage TWS",辐射:"radiation",冻土:"permafrost frozensoil",灌溉:"irrigation",植被:"vegetation",干旱:"drought"
};
export function splitIndex(reviews:Evaluation[],works:Work[]){
  const seen=new Set<string>();
  const groups:Item[][]=[[],[],[]];
  for(const record of reviews){
    const {title,doi,year,cite}=record.study;
    if(seen.has(doi.toLowerCase()))continue;
    seen.add(doi.toLowerCase());groups[0].push({title,doi,year,author:cite,mask:0,record});
  }
  groups[0].sort((a,b)=>(b.record?.added??"").localeCompare(a.record?.added??"")||b.year-a.year);
  for(const [doi,year,author,title,mask] of works){
    if(seen.has(doi.toLowerCase()))continue;
    seen.add(doi.toLowerCase());groups[model(mask)?1:2].push({doi,year,author,title,mask});
  }
  return groups;
}
export function matchItem(item:Item,term:string,year:string,topic:string,place:string){
  const r=item.record;
  if(year&&item.year!==Number(year))return false;
  if(topic&&!r?.area.topics.includes(topic))return false;
  if(place&&(!r||![...r.study.region,...r.area.aliases].some(a=>fold(a).includes(fold(place)))))return false;
  if(!term.trim())return true;
  const values=[item.title,item.author,item.doi,item.year];
  if(r)values.push(...r.study.region,...r.area.aliases,...r.area.topics.flatMap(k=>topics[k]||[]),...r.study.processes,...r.study.schemes,...r.study.design,...r.study.finding,...r.study.scope);
  const text=fold(values.join("|"));
  return term.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,"").split(/\s+/).every(s=>
    text.includes(fold(s))||(!r&&synonyms[s]?.split(" ").some(alias=>text.includes(fold(alias)))));
}
export async function loadWorks(root:string,signal:AbortSignal){
  async function read(path:string){
    const r=await fetch(root+path,{signal,cache:"no-cache"});
    if(!r.ok)throw Error("Unavailable index");
    return r.json();
  }
  const index:Index=await read("index.json");
  if(!index.parts?.length||index.parts.some(x=>!/^works-\d+\.json$/.test(x)))throw Error("Invalid index");
  const works:Work[]=(await Promise.all(index.parts.map(read))).flat();
  if(works.length!==index.count||works.some(w=>!Array.isArray(w)||w.length!==5||!/^10\.\d{4,9}\/\S+$/i.test(w[0])||
      !Number.isInteger(w[1])||typeof w[2]!=="string"||typeof w[3]!=="string"||!Number.isInteger(w[4])||w[4]<1||w[4]>15)
      ||new Set(works.map(x=>x[0].toLowerCase())).size!==index.count)throw Error("Incomplete index");
  return {works,checked:index.checked};
}
export function csvText(rows:(string|number)[][]){
  return "\ufeff"+rows.map(row=>row.map(value=>{
    const v=String(value);
    return '"'+(/^\s*[=+@-]/.test(v)?"'":"")+v.replace(/"/g,'""')+'"';
  }).join(",")).join("\r\n");
}
