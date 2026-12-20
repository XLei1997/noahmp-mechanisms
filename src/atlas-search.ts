import type {Study} from "./study-data";
import type {Area} from "./atlas-data";

export const goals:Record<string,[string,string,RegExp]>={
  flood:["Floods","洪水与洪峰",/洪水|洪峰|暴雨|洪量|峰现|flood|peak (?:flow|discharge|runoff)/],
  lowflow:["Low flows","低流量",/低流量|枯水|低流|低水|水文干旱|low[ -]?flow|q80/],
  groundwater:["Groundwater","地下水",/地下水|水位|groundwater|water table/],
  soil:["Soil moisture","土壤水分",/土壤水|土壤湿|含水量|soil (?:moisture|water)/],
  et:["Evapotranspiration","蒸散与蒸腾",/蒸散|蒸腾|蒸发|evap|transpir|\bet\b/],
  snow:["Snow","雪过程",/雪|snow|\bswe\b/],
  energy:["Energy fluxes","能量与热通量",/能量|地表温度|地温|潜热|感热|热通量|energy|latent heat|sensible heat|ground temperature|surface temperature/],
  vegetation:["Vegetation","植被",/植被|气孔|根系|vegetation|stomata|root uptake/],
  runoff:["Runoff","径流",/径流|产流|runoff/],
  flow:["Streamflow","河流流量",/流量|streamflow|river flow|discharge/]
};
export const normalize=(v:string)=>v.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f.]/g,"").replace(/[-–]+/g," ").replace(/\s+/g," ").trim();
const includes=(text:string,alias:string)=>/[\u4e00-\u9fff]/.test(alias)?text.includes(alias):
  new RegExp("(^|[^a-z0-9])"+alias.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"(?=$|[^a-z0-9])").test(text);
export function searchAtlas(studies:Study[],areas:Record<string,Area>,input:string,priority:string){
  const q=normalize(input);
  const codes=[...new Set(q.match(/(?:run|ptp|sfr|rad|albedo|compaction|cover)\s*\d+/g)?.map(c=>c.replace(" ","").toUpperCase())??[])];
  const goal=priority||Object.keys(goals).find(k=>goals[k][2].test(q))||"";
  const site=/拉孜|奴各沙|羊村|lazi|lhatse|nugesha|yangcun/.test(q);
  const scores=studies.map(s=>{
    const a=areas[s.id];
    const matches=[...a.aliases,...s.region].map(normalize).filter(v=>v&&includes(q,v));
    const score=Math.max(0,...matches.map(v=>v.length));
    return {s,score:site&&s.id==="yang-yarlung-2024"?100:score};
  });
  const longest=Math.max(0,...scores.map(x=>x.score));
  const labelOnly=!q||!!codes.length&&q.replace(/(?:run|ptp|sfr|rad|albedo|compaction|cover)\s*\d+/g,"").trim()===""||
    Object.values(goals).some(([en,zh])=>normalize(en)===q||zh===q)||/^(et|蒸散发|洪水|洪峰|径流|降雪|积雪|雪深|雪水当量|流量|蒸腾|snow|soil moisture|groundwater|swe)$/.test(q);
  const outside=/风速|风向|能见度|水质|污染|水温|水电|风电|台风|泥沙|wind speed|water quality|sediment|water temperature/.test(q);
  // A country match alone is insufficient when a different basin or city was named.
  const broad=new Set(["中国","美国","美国本土","欧洲","非洲","澳大利亚","广东","全国","南美","china","us","united states","usa","europe","africa","australia","south america"]);
  const regional=scores.filter(x=>longest?x.score===longest:labelOnly).map(x=>x.s).filter(s=>{
    const matched=[...areas[s.id].aliases,...s.region].map(normalize).filter(v=>includes(q,v));
    if(matched.some(v=>!broad.has(v)))return true;
    const remaining=matched.reduce((text,v)=>text.replace(v,""),q).replace(/河流流量|河道流量|流域尺度/g,"");
    return !/(江|河|湖|城市|省|县|市|水库|高原|盆地|平原|山脉|沿海|river|lake|mountains|basin|valley|plateau|coast|yangtze|mississippi|nile|mekong)/.test(remaining);
  });
  const hits=outside?[]:regional.filter(s=>(!goal||areas[s.id].topics.includes(goal))&&codes.every(c=>s.schemes.includes(c)));
  return {goal,codes,regional,hits,place:longest>0&&regional.length>0};
}
