import type {Study} from "./study-data";
import type {Area} from "./atlas-data";

export const goals:Record<string,[string,string,RegExp]>={
  flood:["Floods","洪水与洪峰",/洪水|洪峰|暴雨|洪量|峰现|(?:流量|径流|产流)峰值|峰值(?:流量|径流|产流)|floods?|peak (?:flow|discharge|runoff)|(?:runoff|discharge|flow) peaks?/],
  lowflow:["Low flows","低流量",/低流量|枯季|枯水|低流|低水|水文干旱|low ?flows?|hydrological drought|q80/],
  tws:["Terrestrial water storage","陆地水储量",/陆地水储量|水储量|terrestrial water storage|\btws(?:a)?\b|\bgrace(?: fo)?\b/],
  groundwater:["Groundwater","地下水",/地下水|水位|ground ?water|water table/],
  soil:["Soil moisture","土壤水分",/土壤水分|土壤水|土壤湿度|土壤湿|土壤含水量|含水量|soil (?:moisture|water content|water)/],
  et:["Evapotranspiration","蒸散与蒸腾",/蒸散发|蒸散|蒸腾|蒸发|evapotranspiration|evaporation|transpiration|\bet\b/],
  snow:["Snow","雪过程",/雪水当量|积雪覆盖率|积雪|雪深|降雪量?|融雪|雪盖|雨雪|雪|snow(?:fall|pack|melt| depth| water equivalent| cover)?|\bswe\b/],
  energy:["Energy fluxes","能量与热通量",/能量|地表温度|地温|潜热|感热|热通量|energy|latent heat|sensible heat|ground temperature|surface temperature/],
  vegetation:["Vegetation","植被",/植被|气孔|根系|叶面积指数|vegetation|stomata|root uptake|leaf area index|\blai\b/],
  runoff:["Runoff","径流",/径流|产流|run ?off/],
  flow:["Streamflow","河流流量",/河流流量|河道流量|流量|stream ?flow|river flow|discharge|\bflow\b/]
};
export const normalize=(v:string)=>v.normalize("NFKD").toLowerCase()
  .replace(/[\u0300-\u036f.]/g,"").replace(/[-‐‑–—_]+/g," ")
  .replace(/(?<=\p{Script=Han})\s+(?=\p{Script=Han})/gu,"").replace(/\s+/g," ").trim();

// Canonicalize both sides before scoring. A longer spelling must not
// eliminate papers at the same site, particularly across different languages.
function canonical(text:string){
  return normalize(text)
    .replace(/\b(?:qinghai )?tibet(?:an)? plateau\b|\bqtp\b|(?:中国)?青藏高原(?:地区)?/g,"青藏高原")
    .replace(/(?:中国|西藏)?(?:雅鲁藏布江?|雅江)(?:流域)?|\b(?:yarlung (?:tsang ?po|zang ?bo)|upper brahmaputra)\b/g,"雅江")
    .replace(/\b(?:western (?:united states|usa?)|us west)\b|美国西部(?:地区)?|美西/g,"美国西部")
    .replace(/\b(?:contiguous|conterminous) (?:united states|usa?)\b|\bconus\b/g,"美国本土")
    .replace(/\b(?:united states|usa?)\b/g,"美国")
    .replace(/(?:中国)?新疆北部|北疆/g,"北疆")
    .replace(/\boptrunoffsurface\b/g,"run").replace(/\boptrainsnowpartition\b/g,"ptp")
    .replace(/\boptcanopyradiationtransfer\b/g,"rad").replace(/\boptgroundresistanceevap\b/g,"sfr")
    .replace(/(?<=\d)(?=(?:run|ptp|rad|sfr|cover|compaction|albedo)\s*\d)/g," ");
}
const includes=(text:string,alias:string)=>alias==="南亚"?/(?<!东)南亚(?!马)/.test(text):alias==="印度"?/印度(?!河)/.test(text):/[\u4e00-\u9fff]/.test(alias)?text.includes(alias):
  new RegExp("(^|[^a-z0-9])"+alias.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"(?=$|[^a-z0-9])").test(text);

const codePattern=/\b(run|ptp|sfr|rad|albedo|compaction|cover)\s*[:=]?\s*(\d+)\b/g;
const processes:Record<string,RegExp>={
  run:/\brun\b/,
  rad:/\brad\b|(?:冠层)?(?:短波)?辐射|(?:canopy )?(?:shortwave )?radiation/,
  sfr:/\bsfr\b|(?:地表|土壤)?蒸发阻力|(?:soil |ground )?evaporation resistance/,
  ptp:/\bptp\b|降水相态|雨雪(?:分配|划分|分离)|rain snow (?:partitioning|partition|separation)|precipitation phase/,
  albedo:/反照率|\balbedo\b/,
  compaction:/压实|\bcompaction\b/,
  cover:/积雪覆盖率?|雪盖|\bsnow cover\b|^cover$/,
  "soil-water-stress":/水分胁迫|water stress|β因子|\bbeta factor\b/,
  stomata:/气孔导度|stomatal conductance/,
};
// A name can describe several switches. Require at least one tagged member
// per named family rather than inventing a single numeric ID.
const families:[RegExp,string[]][]=[
  [/\btopmodel\b/,["RUN1","RUN2","RUN5"]],
  [/\bvic\b/,["RUN6","RUN8"]],
  [/\b(?:schaake(?:96)?|schaake 1996)\b/,["RUN3"]],
  [/\b(?:xinanjiang|xin an jiang)\b|新安江方案/,["RUN7"]],
  [/\bbats\b/,["RUN4","PTP2","ALBEDO1"]],
  [/\bclass\b/,["ALBEDO2"]],
  [/\bjordan\b/,["PTP1"]],
];
const unsupported=/风速|风向|能见度|水质|污染|水温|气温|降水量|水电|风电|台风|泥沙|降雨量|\bwinds?\b|water quality|sediment|water temperature|air temperature|rainfall amount/;

// Do not fall back from an unknown city or basin to a country, or from
// an unknown location to all papers on a topic. Consume only recognized terms.
const broad=new Set(["中国","美国","美国本土","美国西部","欧洲","非洲","澳大利亚","广东","全国","南美","北美","china","europe","africa","australia","south america","north america","全球","global","worldwide"]);
const keywords=[...families.map(([re])=>re),...Object.values(processes),...Object.values(goals).map(v=>v[2])].map(p=>new RegExp(p.source,"g"));
function topicOnly(text:string){
  for(const re of keywords)text=text.replace(re," ");
  const rest=text.replace(/\bnoah ?mp\b/g," ")
    .replace(/\b(?:which|what|who|can|do|does|i|we|you|a|an|and|or|versus|vs|for|on|the|are|is|of|in|at|across|over|with|to|has|have|best|suitable|recommend(?:ed)?|how|use|using|should|choose|compare|find|show|cover|about|please|regional|surface|monthly|daily|annual|would|could|better|well|perform|works?|suits?|appropriate|my|you|to|mean|simulat(?:e|ing|ions?)|model(?:s|ing|ling)?|study|studies|papers?|evidence|evaluat(?:ed?|ions?)|research|physical|process(?:es)?|schemes?|options?|parameteri[sz]ations?|parameters?|combinations?|flux(?:es)?|regions?|basins?|areas?|recharge|peaks?|observations?)\b/g," ")
    .replace(/可不可以|能否|是否|可以|可能|请问|请|帮我|我想|想|应该|建议|提供|给我|一下|进行|采用|使用|哪个更好|比较好|更好|效果|表现|较好|最合适|合适|怎样|在哪|需要|查询|查找|找|看|有没有|有|关于|在|中|该|地区|区域|流域|范围|哪些地方|哪几个|研究|文献|论文|观测|补给|相关|应用|评价|评估|分析|对比|比较|物理|过程|参数化|参数|方案|开关|组合|组|做|推荐|适合|适用|选择|选|什么|哪些|哪个|哪种|最好|最佳|最优|怎么|如何|用|模拟|的|及|和|或|与|对|呢|吗|地表|河川|总|日|月|年|尺度|期|量|通量/g," ");
  return !/[\p{L}\p{N}]/u.test(rest);
}

function locationScore(q:string,s:Study,a:Area){
  const aliases=[...a.aliases,...s.region].map(canonical)
    .filter(v=>v&&v!=="汉江"&&includes(q,v)).sort((a,b)=>b.length-a.length);
  if(!aliases.length)return 0;
  // An explicit country qualifier must agree with the specific place match.
  for(const [country,countryAlias] of [["美国",/美国|united states|mississippi|us west|western us|conus/],["中国",/中国|china|雅江|西藏|青藏高原/]] as const){
    if(q.includes(country)&&![...a.aliases,...s.region].some(v=>countryAlias.test(canonical(v))))return 0;
  }
  const specific=aliases.find(v=>!broad.has(v));
  if(!specific)return topicOnly(aliases.reduce((rest,v)=>rest.replaceAll(v," "),q))?aliases[0].length:0;
  if(aliases.some(v=>/拉孜|奴各沙|羊村|玛曲|禹城|栾城|鼎湖山|\b(?:lazi|lhatse|nugesha|yangcun|maqu|yucheng|luancheng|dinghushan)\b/.test(v)))return 100;
  return 20+specific.length;
}

export function searchAtlas(studies:Study[],areas:Record<string,Area>,input:string,priority:string){
  const raw=input.trim().normalize("NFKC").replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi\s*:\s*)/i,"");
  const key=normalize(raw);
  const citation=key.replace(" et al","").replace(/[()]/g,"").trim();
  const exact=key?studies.filter(s=>s.doi.toLowerCase()===raw.toLowerCase()||normalize(s.title)===key||
    normalize(s.cite)===key||normalize(s.cite+" "+s.year).replace(" et al","")===citation):[];
  // Titles may contain several variables. A bibliographic lookup uses the
  // entry directly, bypassing inference but respecting an explicit filter.
  if(exact.length)return {goal:priority,codes:[] as string[],regional:exact,
    hits:exact.filter(s=>!priority||areas[s.id].topics.includes(priority)),place:false};

  const text=canonical(input);
  const codes=[...new Set([...text.matchAll(codePattern)].map(m=>m[1].toUpperCase()+m[2]))];
  const q=text.replace(codePattern," ").trim();
  const requested=Object.keys(processes).filter(k=>processes[k].test(q));
  const terms=requested.reduce((text,k)=>text.replace(processes[k]," "),q);
  const goal=priority||Object.keys(goals).find(k=>goals[k][2].test(terms))||"";
  const named=families.filter(([re])=>re.test(q));
  const scores=studies.map(s=>({s,score:locationScore(q,s,areas[s.id])}));
  const longest=Math.max(0,...scores.map(x=>x.score));
  const unlocated=!text||Boolean(codes.length||requested.length||named.length||goal)&&topicOnly(q);
  const regional=longest?scores.filter(x=>x.score===longest).map(x=>x.s):unlocated?studies:[];
  const outside=unsupported.test(q)||(!goal&&!requested.length&&/降雨|降水|\brainfall\b|\bprecipitation\b/.test(q));
  const peak=goal==="flood"&&/洪峰|峰现|流量峰值|peak (flow|discharge|runoff)/.test(q);
  const broaderFlood=new Set(["qiu-pearl-2026","ali-india-2019","sharma-india-reservoirs-2026","dixit-kerala-2022"]);
  const hits=outside?[]:regional.filter(s=>(!peak||!broaderFlood.has(s.id))&&(!goal||areas[s.id].topics.includes(goal))
    &&codes.every(c=>s.schemes.includes(c))&&requested.every(id=>s.processes.includes(id))
    &&named.every(([,group])=>group.some(code=>s.schemes.includes(code))));
  return {goal,codes,regional,hits,place:longest>0};
}
