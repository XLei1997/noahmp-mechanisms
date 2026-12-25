import { areas, studies } from "./atlas-data";
import { goals, searchAtlas } from "./atlas-search";
import { catalogCore } from "./catalog-core";
import { catalogOptions } from "./catalog-options";
import { localizeProcess } from "./catalog-zh";
import { lessons } from "./lessons";
import { localizeEvent, schemeName } from "./localize-data";
import { version } from "./model-baseline";
import { droughtEvents, observedEvents } from "./observed-events";
import { parameters } from "./parameter-values";
import { makeExperimentLink } from "./run-experiment";
import { scenarios } from "./runoff";
import { schemeOptions } from "./schemes";

export type SearchHit = {
  key: string;
  kind: "lab" | "process" | "study" | "event" | "help";
  title: string;
  description: string;
  href: string;
};
type Pair = readonly [string,string];
type Entry = {
  key: string;
  kind: SearchHit["kind"];
  title: Pair;
  description: Pair;
  link: string;
  aliases: string[];
  content: string;
  studyId?: string;
};

const normalize = (v:string) => v.normalize("NFKD").toLowerCase()
  .replace(/[\u0300-\u036f]/g,"")
  .replace(/[^\p{L}\p{N}]+/gu," ")
  .replace(/\bet al\b/g,"")
  .replace(/(?<=[\u4e00-\u9fff])(?=[a-z0-9])|(?<=[a-z0-9])(?=[\u4e00-\u9fff])/g," ")
  .replace(/\s+/g," ")
  .replace(/\b(run|ptp|sfr|rad|albedo|compaction|cover) +(\d+)\b/g,"$1$2")
  .trim();

const lessonTerms:Record<string,string[]> = {
  runoff:["run","runoff","rainfall","rain","hydrology","get started","getting started","tutorial","infiltration","surface runoff","topmodel","vic","run1","run6","intro","beginner","animation","storm replay",
    "径流","地表径流","产流","降雨","降水","下雨","入渗","渗透","新手","入门","动画","单场演示","降雨径流","径流模拟","径流是怎么产生的","径流怎么产生","径流如何产生","雨水去哪了","如何产生径流","水文","新手入门","教程"],
  code:["Fortran","routine","soil texture","soil type","soil types","water table depth","lookup","源码","例程","算例","源码算例","地下水位","地下水埋深","土壤类型","土壤质地","查表"],
  params:["Ksat","θsat","thetasat","MAXSMC","SATDK","conductivity","parameter sets","parameters","interaction","uncertainty","schemes",
    "方案","参数","交叉试验","参数对比","参数取值","多方案","饱和含水量","饱和导水率","土壤参数","参数组","参数敏感性","交互作用","不确定性","参数化方案","方案对比","多参数","参数不确定性","组合试验","方案与参数","方案和参数","组合对比"],
  bridge:["ET","evapotranspiration","beta","β","transpiration","stomata","soil moisture","water stress","coupling","Jarvis","interaction",
    "蒸散发","蒸腾","气孔导度","水分胁迫","土壤水分","过程联动","联动","耦合","补偿效应","相互作用","β因子"],
};
const processTerms:Record<string,string[]> = {
  "evapotranspiration-budget":["ET","evapotranspiration","蒸散发","蒸散"],
  "soil-water-stress":["β","beta","β因子","beta factor","土壤水分胁迫"],
  "soil-liquid-water":["soil moisture","土壤湿度","土壤水分"],
  "column-budget":["water balance","水量平衡","能量平衡"],
  "snow-accumulation":["SWE","雪水当量","雪深","snow depth"],
  "snow-melt-refreeze":["snow melt","融雪","雪融化","融雪期"],
  "subsurface-runoff":["baseflow","基流","地下径流"],
  "dynamic-vic-infiltration":["超渗产流","入渗能力"],
  "groundwater-recharge":["groundwater","地下水"],
  ptp:["rain snow","rain or snow","precipitation phase","雨雪","雨雪划分","雨雪分配","降水相态","降雪"],
  sfr:["soil evaporation","evaporation","土壤蒸发","蒸发","蒸发阻力"],
  rad:["radiation","辐射","冠层辐射","短波辐射"],
  albedo:["snow albedo","反照率","积雪反照率"],
  cover:["snow","snow cover","积雪","雪","雪盖","积雪覆盖","积雪覆盖率"],
  compaction:["snow compaction","积雪压实"],
};

function buildIndex(){
  const index:Entry[]=[];
  function add(kind:SearchHit["kind"],link:string,title:Pair,description:Pair,tags:string[],more:string[]=[],studyId?:string){
    const aliases=[...title,...tags].map(normalize).filter(Boolean);
    const content=normalize([...description,...more].join(" "));
    index.push({kind,key:kind+link,title,description,link,aliases,content,studyId});
  }
  for(const [key,lesson] of Object.entries(lessons)){
    add("lab","&event=demo&lesson="+key+"#"+lesson.hash,lesson.heading,lesson.intro,lessonTerms[key]??[],lesson.pair.slice());
  }
  add("lab","#run-results",["Curves and water balance","过程线与水量平衡"],
    ["Compare rates and totals, then download the curves and water balance.","对比各方案的通量和累计量，导出曲线与水量平衡表。"],
    ["water balance","water budget","curves","hydrograph","PNG","CSV","plot","水量平衡","水量平衡表","曲线","时序","时间序列","绘图","下载","导出"]);
  add("lab","#run-source?view=heat&metric=total&layer=lead",["Runoff process contributions and cancellation","径流过程贡献与补偿效应热图"],
    ["Find where initial runoff, overflow and subsurface discharge reinforce or offset each other.",
     "在跨事件热图上分解初次产流、溢流和地下排水的贡献，查看主导过程、抵消量与抵消率。"],
    ["补偿","贡献分解","过程贡献热图","差异分解","抵消","过程分解","主导过程","cancellation","process contributions"]);
  add("lab","#run-source?view=heat",["Cross-event heatmap · Noah-MP source","跨事件热图 · Noah-MP 源码对照"],
    ["Compare rainfall and initial soil wetness across runoff schemes. Open a cell for curves and equations.",
     "固定径流方案，比较不同降雨与初始土壤湿度下的差异，点击热图联动曲线、动画和公式。"],
    ["跨事件源码对比","源码跨事件","热力图","跨事件热图","差值热图","土壤湿度","heatmap","source comparison"]);
  add("lab","#run-source",["Teaching model vs Noah-MP source","教学模型与 Noah-MP 源码对照"],
    ["Select runoff schemes and click a hydrograph or difference curve to inspect a step.","勾选多个径流方案，点击过程线或差值图联动动画和公式。"],
    ["source comparison","compiled Fortran","SoilWaterMain","real model","Richards","源码对比","源码计算","源码对照","真实模式","真实模型","教学模型","真正的 Noah-MP","源码联动","多方案源码对照","多方案对照","过程线","差值图","hydrograph","difference plot"]);
  add("lab","#run-calculation",["Live runoff equations","径流公式联动"],
    ["Follow one rain step from the scheme calculation through infiltration, overflow and discharge.","在动画中逐步代入参数，查看同一场雨如何形成入渗、溢流和地下径流。"],
    ["live math","worked example","runoff equations","substitution","公式","代入","算例","交互式代入算例","参数取值","中间计算","动画联动","公式联动","逐步计算"]);
  add("lab","#run-principles",["Runoff pathways","产流分解"],
    ["Trace infiltration, storage overflow and drainage at one time step.","逐时步区分方案分配产流、蓄水溢流和地下排水。"],
    ["infiltration","drainage","overflow","infiltration excess","saturation excess","径流机制","产流机制","径流原理","蓄满产流","超渗产流","入渗","地下径流"]);
  add("lab","#run-cross-events",["Compare storms and drought periods","跨事件对比"],
    ["Compare total runoff, peaks and timing. Export charts, CSV or a PDF report.","比较总径流、产流峰值与峰现时间，可导出图表、CSV 或 PDF 报告。"],
    ["PDF","CSV","ZIP","export","report","heatmap","heat map","share","cross event","peak runoff","drought","storms","事件","干旱","暴雨","峰值","峰现时间","洪峰","热图","热力图","下载","柱状图","报告","导出","导出报告","分享","分享链接","多事件"]);
  add("lab","#run-parameters",["Single-parameter sensitivity","单参数调节"],
    ["Change one parameter and inspect its source and effect on runoff.","只改一个参数，查看取值来源及其对径流的影响。"],
    ["Ksat","parameter sensitivity","single parameter","sensitivity","参数敏感性","敏感性","单参数","参数来源","查表值",...Object.values(parameters).flatMap(p=>p.name)]);
  add("lab","#process-lab",["Replay a rainfall event","单场降雨演示"],
    ["Select a storm, import a rainfall CSV or change the initial soil wetness.","选一场降雨、导入降水 CSV 或修改初始土壤湿度。"],
    ["rain","storm","rainfall input","replay","import","upload","animation","导入","上传","降雨输入","实测降雨","降雨事件","实测事件","实际事件","实际降雨","回放","初始湿度","动画","分享链接"]);
  add("help","#features",["Feature status and limits","功能进度与适用范围"],
    ["See available tools and their limits. Full Noah-MP runs are unavailable here.","查看已上线功能和使用范围。本站暂不支持运行完整 Noah-MP。"],
    ["help","features","status","development","full simulation","full model","Noah MP","384","简介","功能","功能状态","已实现","已上线","可用功能","已实现的功能","开发中","开发计划","开发进度","网站介绍","搜索","使用说明","帮助","完整模拟","完整 Noah MP 模拟","完整 Noah MP","完整模式","完整模型","完整运行","384组"]);
  add("help","#references",["Sources and licenses","来源与许可"],
    ["Find the model version, technical notes, credits and licenses.","查询模型版本、技术文档、引用与许可条款。"],
    ["sources","references","license","NCAR","UCAR","Noah MP",version,"source code","manual","来源","版本","手册","源码","版权","许可","引用","参考文献"]);
  add("help","#event-sources",["Rainfall data sources","降雨数据来源"],
    ["Find station archives and citations for the event replays.","查看各事件的台站资料、数据出处与署名。"],
    ["station data","data sources","observations","NOAA","USCRN","DWD","JMA","数据","数据来源","站点","台站","观测","降水数据"]);
  add("help","#process-catalog",["Physical process guide","物理过程原理"],
    ["Browse inputs, outputs, switches and source modules.","浏览各过程的输入、输出、方案开关及源码模块。"],
    ["physics","principles","processes","switches","options","开关","物理过程","过程原理","原理","目录","参数化"]);
  add("study","#study-map",["Find evidence by region","按地区查方案"],
    ["Look up published evaluations on the map by region and variable.","按区域与目标变量在世界地图上查看已发表的评估。"],
    ["map","regional","regional Q&A","recommendation","which scheme","地图","世界地图","地区","流域","区域","选型","方案推荐","区域推荐","区域选型","适用性","问答","区域问答","怎么选方案","适合什么方案"]);
  add("study","#study-index",["Published study index","已发表论文索引"],
    ["Filter studies by author, region, process or scheme.","按作者、区域、物理过程或方案筛选评估论文。"],
    ["studies","literature","publications","evaluation","papers","DOI","论文","文献","评估","文献评估","评价","研究进展"]);
  add("study","#study-radar",["Literature radar","文献雷达"],
      ["Check model use, schemes, study regions and sources.","查阅 346 条文献的使用情况、方案组合与区域结果。"],
      ["346","逐篇核查","方案证据","研究区检索","radar","openalex","literature radar","citation search","文献雷达","引文","引用线索","论文雷达","评估结果"]);
  add("study","#study-audit",["Study map","文献地图"],
    ["Browse the mapped study areas and open individual reviews.","浏览可定位的研究区，查看逐篇核查结果。"],
    ["literature map","map of studies","study areas","论文地图","研究区地图","文献分布","研究区分布","文献雷达地图"]);
  add("study","#study-updates",["Literature updates","文献更新"],
    ["Check the last search date and recently added studies.","查看最近核查时间和新收录的评估论文。"],
    ["weekly","updates","recent","latest","更新","最新","每周","最新论文","最新文献","更新日志","每周更新"]);
  add("study","#study-climate",["Evidence by region and climate","分区评估"],
    ["Compare evidence by country, basin, climate and target.","按国家、行政区、流域、气候区与变量查找多篇研究的建议。"],
    ["分气候区流量评估","分区评估","区域评估","气候区评估","国家尺度","行政区","流域尺度","分区建议","区域建议","regional evidence","climate","KGE","RMSE","MAE","Hamitouche","流量评估","气候区","日流量"]);
  add("study","#study-climate?target=all&origin=geo",["Köppen climate zones","柯本气候分区"],
    ["See climate zones inferred from study locations, including basins that span several zones.","查看根据研究区位置推断的气候分区，识别跨多个气候区的流域。"],
    ["Köppen","Köppen zones","Köppen-Geiger","Köppen climate classification","climate overlay","climate classification","inferred climate",
      "柯本","柯本分区","柯本气候区","柯本气候分类","柯本气候分类法","柯本气候分类图","柯本气候分区叠加","柯本格里格","柯本盖格",
      "气候分区","气候区叠加","气候区划","气候区推断","地理推断","空间叠加","多气候区","跨气候区","跨多个气候区"]);
  add("study","#study-sensitivity",["Sensitivity by variable","过程敏感性"],
    ["Review process choices by target and compare published Sobol indices.","按研究对象汇总敏感过程与原文依据，查看 Sobol 指数。"],
    ["Sobol","Zheng","process sensitivity","敏感性指数","敏感性分析"]);

  const catalog=[...catalogOptions,...catalogCore];
  for(const p of catalog){
    const zh=localizeProcess(p,"zh");
    const names:Pair=[p.title,zh.title];
    const aliases=[p.id,p.flag??"",p.category,...(processTerms[p.id]??[])];
    const options=[p,zh].flatMap(item=>item.options?.map(o=>o.name)??[]);
    const words=[p,zh].flatMap(item=>[item.mechanism,item.inputs,item.outputs,
      ...item.sources.flatMap(s=>[s.path,s.label]),...item.options?.map(o=>o.detail??"")??[]]);
    const codes=p.demo?p.options?.map(o=>p.demo!.toUpperCase()+o.value)??[]:[];
    const guide="&process="+p.id+"#selected-process";
    add("process",guide,names,[p.summary,zh.summary],[...aliases,...options,...codes,...(p.options??[]).map(o=>p.flag+" "+o.value)],["process guide 原理 过程 方案",...words]);
    if(p.demo&&p.demo!=="run"){
      const labCodes=codes.filter(c=>c!=="ALBEDO3");
      add("lab","&process="+p.id+"#process-lab",names,
        ["Compare "+labCodes.join(" · "),"可比较 "+labCodes.join(" · ")],aliases,labCodes);
    }
  }
  for(const event of observedEvents){
    const zh=localizeEvent(event,"zh");
    const dry=droughtEvents.includes(event);
    const hours=event.intervalMinutes*event.amounts.length/60;
    add("event","&event="+event.id+"#process-lab",[event.shortTitle,zh.shortTitle],
      [hours+" h · "+event.location,hours+" 小时 · "+zh.location],
      [event.id,event.title,zh.title,dry?"drought":"storm",dry?"干旱":"暴雨","降雨","rainfall",dry?"干旱事件":"暴雨事件"],
      [event.source.label,zh.source.label]);
  }
  for(const s of studies){
    const area=areas[s.id],cite=s.cite+" ("+s.year+")";
    const topics=area.topics.map(k=>goals[k]);
    const names=s.processes.flatMap(id=>{
      const p=catalog.find(p=>p.id===id)!;
      return [p.title,localizeProcess(p,"zh").title,p.flag??"",
        ...p.options?.filter(o=>p.demo&&s.schemes.includes(p.demo.toUpperCase()+o.value)).map(o=>o.name)??[]];
    });
    add("study","#study-"+s.id,[s.region[0]+" · "+cite,s.region[1]+" · "+cite],
      [topics.map(t=>t[0]).join(" · "),topics.map(t=>t[1]).join(" · ")],
      [s.title,s.cite,s.doi,String(s.year),...s.region,...area.aliases,...s.schemes],
      [...s.finding,...s.design,...names,...area.topics,"paper study evaluation 论文 文献 评估"],s.id);
  }
  return index;
}

// Keep lookup local. refreshIndex appends verified papers to the shared array.
let indexedCount=-1;
let index:Entry[]=[];
function hasWord(text:string,q:string) {
  // Avoid e.g. “rain” in “drainage” and “ET” in ordinary text.
  if(/^[a-z0-9]{1,3}$/.test(q))return (" "+text+" ").includes(" "+q+" ");
  if(/^[a-z]/.test(q))return text.startsWith(q)||text.includes(" "+q);
  return text.includes(q);
}

function score(entry:Entry,q:string):number {
  if(entry.aliases.includes(q))return 100;
  if(entry.aliases.some(text=>hasWord(text,q)))return 75;
  if(hasWord(entry.content,q))return 40;
  return 0;
}

function processLabel(entry:Entry,q:string,language:"en"|"zh"){
  const p=catalogOptions.find(item=>item.demo&&entry.link==="&process="+item.id+"#selected-process");
  if(!p)return;
  const options=localizeProcess(p,language).options??[];
  const option=options.find(o=>p.demo+o.value===q||normalize(p.flag+" "+o.value)===q);
  if(option){
    const code=p.demo!+option.value;
    const label=code.toUpperCase()+" · "+option.name;
    if(code==="albedo3")return label+(language==="zh"?"（仅提供原理）":" (guide only)");
    return label+(language==="zh"?"，可在方案设置中选择。":". Select it in scheme settings.");
  }
}

// A precise RUN request opens the existing validated replay, with the requested
// scheme as baseline. Other option codes open the guide so the user can pick one.
function runHit(q:string,language:"en"|"zh"):SearchHit|null {
  const terms=q.split(/ (?:vs|versus|and|和|与|对比) /);
  const requested=terms.map(term=>schemeOptions.find(o=>
    [o.id,o.short,o.name,schemeName(o.id,"zh")].some(s=>normalize(s)===term)
  )?.id);
  const baseline=requested[0];
  if(!baseline||requested.length>2||(requested.length===2&&(!requested[1]||requested[1]===baseline)))return null;
  const other=requested[1]??(baseline==="RUN3"?"RUN1":"RUN3");
  const url=makeExperimentLink({baseline,comparisons:[other],conditions:{...scenarios[0],boundary:"closed"},
    forcing:null,time:.75,metric:"Total runoff",cumulative:false,difference:false},"file:///");
  return {key:"run-"+baseline,kind:"lab",title:baseline+" · "+schemeName(baseline,language),
    description:language==="zh"?"以 "+baseline+" 为基准，在均匀降雨下对比 "+other+"。":"Use "+baseline+" as the baseline and compare "+other+" under uniform rain.",
    href:"./?lang="+language+new URL(url).hash};
}

export function searchSite(query:string,language:"en"|"zh"):SearchHit[]{
  const q=normalize(query.trim().replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi\s*:\s*)/i,""));
  if(!q)return [];
  if(studies.length!==indexedCount){
    index=buildIndex();
    indexedCount=studies.length;
  }
  const i=language==="zh"?1:0;
  const words=q.replace(/^([\u4e00-\u9fff]{2,})(暴雨|干旱|论文|评估|实验|数据|原理|过程|方案)$/,"$1 $2")
    .split(" ").filter(word=>!/^(the|in|of|a|for|and|or|how|to|is|can|i|vs|versus|和|与)$/.test(word));
  const regional=searchAtlas(studies,areas,query,"");
  const regionIds=new Set(regional.place?regional.hits.map(s=>s.id):[]);
  const results=index.map(entry=>{
    const match=!!entry.studyId&&regionIds.has(entry.studyId);
    const map=!!(match&&entry.studyId&&areas[entry.studyId].lon!==null);
    let points=score(entry,q);
    if(!points&&words.length&&words.length<=12){
      const partial=words.map(w=>score(entry,w));
      if(partial.every(Boolean))points=.6*partial.reduce((a,b)=>a+b,0)/words.length;
    }
    if(match)points=Math.max(points,96);
    if(points){
      if(entry.kind==="lab")points+=8;
      if(entry.kind==="process"&&/^(et|蒸散|蒸散发|evapotranspiration)$/.test(q)&&entry.aliases.includes(q))points+=10;
      if(entry.kind==="study"&&entry.studyId&&!map)points-=6;
      if(entry.kind==="event")points+=4;
    }
    return {entry,points,map};
  }).filter(({points})=>points>0).sort((a,b)=>b.points-a.points);
  const hits:SearchHit[]=results.map(({entry,map})=>{
    const {key,kind,title,description,link}=entry;
    const override=kind==="process"?processLabel(entry,q,language):undefined;
    const label=map?(language==="zh"?"地图 · ":"Map · "):"";
    return {key,kind,title:title[i],description:override??label+description[i],
      href:"./?lang="+language+(map?"#study-map-"+entry.studyId:link)};
  });
  const run=runHit(q,language);
  return run?[run,...hits]:hits;
}
