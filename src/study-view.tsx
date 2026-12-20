import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, BookOpen, Search } from "lucide-react";
import { useTranslation } from "./i18n";
import { studies, type Study } from "./study-data";
import { catalogCore } from "./catalog-core";
import { catalogOptions } from "./catalog-options";
import { processTitle } from "./catalog-zh";
import type { DemoId, ProcessEntry } from "./catalog-types";
import { schemeCode, sampledOption, useSelectionsForLab } from "./lab-selection";
import type { useComparison } from "./comparison";
import EvaluationGrid, {dischargeKge} from "./evaluation-grid";
import SensitivityStudy from "./sensitivity-study";
import "./study-view.css";

const catalog=[...catalogOptions,...catalogCore];
const linked=catalog.filter(p=>studies.some(s=>s.processes.includes(p.id)));
const tags=[...new Set([...studies.flatMap(s=>s.schemes),...catalog.flatMap(({demo,options})=>
  demo&&options?options.map(o=>schemeCode(demo,sampledOption(demo,o.value))):[])])].sort();
const ref=(s:Study)=>s.cite+" ("+s.year+")";
const getStudy=(hash:string)=>studies.find(s=>"#study-"+s.id===hash);
const processStudies=(p:ProcessEntry)=>studies.filter(s=>s.processes.includes(p.id));
const getTags=(s:Study,d:DemoId)=>s.schemes.filter(code=>code.startsWith(d.toUpperCase()));
type Nav=(id:string,section:string)=>void;
function useCodes({demo}:ProcessEntry){
  const choices=useSelectionsForLab();
  return demo?choices[demo].selected.map(id=>schemeCode(demo,id)):[];
}

export function StudyLink({process,compact=false,section}:{process:ProcessEntry;compact?:boolean;section?:string}){
  const {t,language}=useTranslation();
  const codes=useCodes(process);
  const relevant=processStudies(process);
  const matches=relevant.filter(s=>s.schemes.some(code=>codes.includes(code)));
  const featured=section==="run-bridge"?"zheng-2019":section==="run-parameters"?"wang-zha-2023":null;
  const top=relevant.find(s=>s.id===featured)??matches[0]??relevant[0];
  if(compact)return <a href="#study-related"><BookOpen size={15}/>{t("Evaluations","文献评估")} · {relevant.length}</a>;
  if(!top)return <a className="study-callout" href="#study-index"><BookOpen size={18}/>{t("No study linked here yet. Browse the index.","该过程的评估证据待确认，浏览论文索引。")}</a>;
  const tags=top.schemes.filter(c=>codes.includes(c));
  const kge=top.id==="hamitouche-2025"&&dischargeKge(codes);
  return <aside className="study-callout"><BookOpen size={19}/><div>
    <a href={kge?"#study-climate":"#study-"+top.id}><strong>{tags.length?tags.join(" · "):t("Related process","相关过程")}　{ref(top)} <ArrowRight size={14}/></strong>
      <p>{kge?t("Published global KGE for routed daily discharge","论文报告的全球汇流后日流量 KGE")+"　"+kge+"　"+t("Compare climates →","查看气候区差异 →"):top.finding[language==="zh"?1:0]}</p></a>
    <a href="#study-related">{t("All studies on this process","查看该过程的全部论文")} ({relevant.length})</a>
  </div></aside>;
}

function StudyDetail({study:s,navigate}:{study:Study;navigate:Nav}){
  const {language,t}=useTranslation();
  const i=language==="zh"?1:0;
  const groups=useSelectionsForLab();
  const entries=s.processes.map(id=>linked.find(p=>p.id===id)!);
  function load(entry:ProcessEntry) {
    for(const {demo} of entries){
      if(!demo)continue;
      const ids=getTags(s,demo).map(tag=>sampledOption(demo,tag.slice(demo.length)));
      const group=groups[demo] as ReturnType<typeof useComparison<string|number>>;
      if(ids.length>1)group.setGroup(ids[0],ids.slice(1));
      if(ids.length===1)group.setBaseline(ids[0]);
    }
    navigate(entry.id,"process-lab");
  }
  return <article className="study-detail">
    <div className="study-byline"><b>{ref(s)}</b><span>{s.region[i]}</span></div>
    <h2 lang="en">{s.title}</h2>
    <a className="study-doi" href={"https://doi.org/"+s.doi} target="_blank" rel="noreferrer">DOI {s.doi} <ArrowUpRight size={14}/></a>
    <div className="study-result"><h3>{t("What the authors found","论文发现")}</h3><p>{s.finding[i]}</p>
      {s===studies[0]&&<a href="#study-climate">{t("Compare by climate","查看分区评价图")} →</a>}
      {s.id==="zheng-2019"&&<a href="#study-sensitivity">{t("Compare by variable","查看过程敏感性图")} →</a>}</div>
    <h3>{t("Experiment and reference data","试验与参照数据")}</h3><p>{s.design[i]}</p>
    <h3>{t("Limits of interpretation","适用范围")}</h3><p>{s.scope[i]}</p>
    <h3>{t("Related process guides","关联过程原理")}</h3>
    <div className="study-chips">{entries.map(p=><button key={p.id} onClick={()=>navigate(p.id,"selected-process")}>{processTitle(p,language)} ↗</button>)}</div>
    <div className="study-trial"><h3>{t("Try a related experiment","延伸小实验")}</h3>
      <p>{s.tryIt[i]}</p>
      <small>{s.schemes.length?t("Linked formulations in this lab","本站对应的方案")+" · "+s.schemes.join(" / "):t("Process match only. Scheme IDs unconfirmed.","仅关联过程，方案编号对应关系待确认。")}</small>
      <div className="study-chips">{entries.filter(p=>p.demo&&getTags(s,p.demo).length).map(p=>
        <button key={p.id} onClick={()=>load(p)}>{t("Apply & open ","带入并打开")}{processTitle(p,language)} →</button>)}
        {s.processes.includes("soil-water-stress")&&<button onClick={()=>navigate("run","run-bridge")}>{t("Explore interactions","查看过程联动")} →</button>}
        {s.processes.includes("soil-properties")&&<button onClick={()=>navigate("run","run-parameters")}>{t("Explore parameters","调节参数")} →</button>}
        {s.processes.includes("sfr")&&<button onClick={()=>navigate("sfr","process-lab")}>{t("Explore soil resistance","查看土壤蒸发阻力")} →</button>}
      </div>
      <small>{s.schemes.length?t("Apply updates all tagged labs. The first scheme per process becomes its baseline. Labs run separately, with their own inputs.","带入时同步设置上述各过程的方案，每个过程的第一项作为基准。各实验独立运行，保留本站输入。"):""}{t(" This exercise does not reproduce the paper’s simulation.","教学练习未复现论文的模拟结果。")}</small>
    </div>
  </article>;
}

function StudyIndex({process,hash,navigate}:{process:ProcessEntry;hash:string;navigate:Nav}){
  const {language,t}=useTranslation();
  const codes=useCodes(process);
  const [term,setTerm]=useState("");
  const [filter,setFilter]=useState(hash==="#study-related"?process.id:"");
  const [scheme,setScheme]=useState("");
  const [choice,setChoice]=useState(getStudy(hash));
  useEffect(()=>{
    if(hash==="#study-index"||hash==="#study-related"){
      setTerm("");setScheme("");setFilter(hash==="#study-related"?process.id:"");setChoice(undefined);
    }else if(getStudy(hash))setChoice(getStudy(hash));
  },[hash,process]);
  const matching=studies.filter(s=>{
    if(filter&&!s.processes.includes(filter))return false;
    if(scheme==="selected"?!codes.some(c=>s.schemes.includes(c)):scheme&&!s.schemes.includes(scheme))return false;
    const names=s.processes.map(id=>linked.find(p=>p.id===id)!).map(p=>[
      processTitle(p,"zh"),p.title,p.flag,p.options?.filter(o=>p.demo&&s.schemes.includes(schemeCode(p.demo,sampledOption(p.demo,o.value)))).map(o=>o.name)
    ]);
    const text=JSON.stringify([s,names]).toLowerCase();
    return term.trim().toLowerCase().split(/\s+/).every(word=>text.includes(word));
  });
  const current=matching.find(s=>s===choice)??matching[0];
  useEffect(()=>{
    if((term||filter||scheme)&&location.hash!=="#papers"&&location.hash!=="#study-related"){
      const fragment=current?"study-"+current.id:"study-index";
      history.replaceState(history.state,"","#"+fragment);
    }
  },[term,filter,scheme,current]);
  function reset(){setFilter("");setScheme("");setTerm("");setChoice(undefined);history.replaceState(history.state,"","#study-index");}
  function select(s:Study){
    setChoice(s);
    history.replaceState(history.state,"","#study-"+s.id);
    if(window.innerWidth<=780)requestAnimationFrame(()=>document.querySelector(".study-detail")?.scrollIntoView());
  }
  return <section className="study-index">
    <div className="study-filters">
      <label><Search size={17}/><input type="search" aria-label={t("Search studies","搜索论文")} placeholder={t("Author, region, metric or topic","作者、地区、指标或主题")} value={term} onChange={e=>setTerm(e.target.value)}/></label>
      <select aria-label={t("Filter by process","按过程筛选")} value={filter} onChange={e=>setFilter(e.target.value)}>
        <option value="">{t("All processes","全部物理过程")}</option>
        {linked.map(p=><option key={p.id} value={p.id}>{processTitle(p,language)} ({processStudies(p).length})</option>)}
        {!linked.includes(process)&&<option value={process.id}>{processTitle(process,language)} (0)</option>}
      </select>
      <select aria-label={t("Filter by scheme","按方案筛选")} value={scheme} onChange={e=>setScheme(e.target.value)}>
        <option value="">{t("All schemes","全部方案")}</option>
        {codes.length>0&&<option value="selected">{t("Current selection","当前所选")} · {codes.join(" / ")}</option>}
        {tags.map(tag=><option key={tag} value={tag}>{tag}</option>)}
      </select>
      <button onClick={reset}>{t("Reset","重置")}</button>
    </div>
    {current?<div className="study-columns">
      <aside><div className="study-count">{matching.length} {t("studies","篇论文")}</div>
        <div className="study-list">{matching.map(s=><button key={s.id} onClick={()=>select(s)} aria-current={s===current?"true":undefined}>
          <strong>{ref(s)}</strong><span>{s.region[language==="zh"?1:0]}</span>
          <small>{s.schemes.length?s.schemes.join(" · "):t("Process only","仅关联过程")}</small>
        </button>)}</div>
      </aside>
      <StudyDetail study={current} navigate={navigate}/>
    </div>:<p className="study-empty">{t("No linked study in this selection. Evidence remains unconfirmed. Try a broader filter.","当前条件下暂无已关联论文，证据待确认。可以放宽筛选条件。")}</p>}
  </section>;
}

export default function StudyView({process,hash,navigate}:{process:ProcessEntry;hash:string;navigate:Nav}){
  const {t}=useTranslation();
  const {run}=useSelectionsForLab();
  const focus=hash==="#papers"?(process.id==="run"?"#study-climate":"#study-related"):hash;
  const climate=focus==="#study-climate", sensitivity=focus==="#study-sensitivity";
  return <section className="study-page">
    <div className="journey-heading">
      <div><h1>{t("Published evaluations","文献评估")}</h1>
        <p>{t("Read results in the context of each study. The lab links related schemes across model versions.","按过程与方案查阅已发表研究。方案按物理机理跨版本关联，结论限于原文试验条件。")}</p></div>
      {climate||sensitivity?<a href={sensitivity?"#run-bridge":"#run-stage"} onClick={event=>{event.preventDefault();navigate("run",sensitivity?"run-bridge":"process-lab");}}>{t("Back to lab","返回交互实验")} →</a>:<a href={process.demo?"#process-lab":"#selected-process"}>{process.demo?t("Back to lab","返回交互实验"):t("Process guide","查看过程原理")} →</a>}
    </div>
    <nav className="run-tabs" aria-label={t("Study views","文献视图")}>
      <a href="#study-climate" aria-current={climate?"page":undefined}>{t("Discharge by climate","分气候区流量评估")}</a>
      <a href="#study-sensitivity" aria-current={sensitivity?"page":undefined}>{t("Process sensitivity","过程敏感性")}</a>
      <a href="#study-index" aria-current={!climate&&!sensitivity?"page":undefined}>{t("Study index","论文索引")} · {studies.length}</a>
    </nav>
    {climate?<><EvaluationGrid selected={run.selected} onPair={()=>{run.setGroup("RUN1",["RUN6"]);navigate("run","process-lab");}}/>
      <a className="study-next" href="#study-hamitouche-2025">{t("Study design and scope","查阅试验设计与适用范围")} · Hamitouche et al. (2025) →</a></>:
      sensitivity?<><SensitivityStudy onTry={()=>navigate("run","run-bridge")}/>
      <a className="study-next" href="#study-zheng-2019">{t("Study design and scope","查阅试验设计与适用范围")} · Zheng et al. (2019) →</a></>:
      <StudyIndex process={process} hash={focus} navigate={navigate}/>}
  </section>;
}
