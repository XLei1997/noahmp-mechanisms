import { lazy, Suspense, useEffect, useState, useRef, useReducer } from "react";
import { Languages, Layers3, ArrowRight, BookOpen, CircleHelp, X, ArrowUp } from "lucide-react";
import { isCrossEventHash } from "./cross-event-link";
import { useTranslation } from "./i18n";
import RunLab from "./run-lab";
import References from "./references";
import ProcessCatalog, { processes } from "./process-catalog";
import { processTitle } from "./catalog-zh";
import { GlobalFinder } from "./finder";
import { Start, Coach } from "./start";
import StudyView, { StudyLink, FromStudy } from "./study-view";
import { refreshIndex } from "./atlas-data";
import { runSection } from "./lessons";
import "./process-catalog.css";

const OtherProcess = lazy(()=>import("./other-process"));
const SnowLab = lazy(()=>import("./snow-lab"));
const demos=processes.filter(p=>p.demo).sort((a,b)=>Number(b.demo==="run")-Number(a.demo==="run"));
const run=demos[0];

function BackToTop(){
  const {t}=useTranslation();
  const [show,setShow]=useState(false);
  useEffect(()=>{
    const update=()=>setShow(window.scrollY>Math.max(450,window.innerHeight*.8));
    update();
    window.addEventListener("scroll",update,{passive:true});
    return ()=>window.removeEventListener("scroll",update);
  },[]);
  return show?<button type="button" className="back-up" aria-label={t("Back to top","返回顶部")}
    onClick={()=>{window.scrollTo(0,0);document.querySelector<HTMLAnchorElement>(".ml-brand")?.focus({preventScroll:true});}}><ArrowUp size={19}/></button>:null;
}

function readRoute() {
  const {hash,search}=window.location;
  const params=new URLSearchParams(search);
  const shared=hash.startsWith("#experiment=")||isCrossEventHash(hash);
  const id=shared||hash.startsWith("#run-")?"run":params.get("process")?.toLowerCase();
  const process=processes.find(entry=>entry.id===id)??run;
  let view="home";
  if(hash==="#papers"||hash.startsWith("#study-"))view="papers";
  else if(hash==="#references"||hash==="#event-sources")view="sources";
  else if(hash==="#process-catalog"||hash==="#selected-process")view="guide";
  else if(hash!=="#home"&&hash!=="#features"&&(id||params.has("event")||hash||shared))view=process.demo?"lab":"guide";
  return {process,view,hash};
}
export default function MechanismLab(){
  const { language, setLanguage, t }=useTranslation();
  const glossary=useRef<HTMLDialogElement>(null);
  // A subview may replace its own hash. Explicit navigation must still reset
  // local filters, even if it points at the parent's previous route.
  const [route,refreshRoute]=useReducer((previous:ReturnType<typeof readRoute>&{revision:number})=>
    ({...readRoute(),revision:previous.revision+1}),null,()=>({...readRoute(),revision:0}));
  const [,refresh]=useState(false);
  useEffect(()=>{void refreshIndex().then(()=>refresh(true));},[]);
  const {process,view,hash}=route;
  const demo=process.demo;
  const isRun=view==="lab"&&demo==="run";
  const [visited,setVisited]=useState(isRun);
  const urlFor=(id:string,section:string)=>{
    const url=new URL(location.href);
    if(id==="run")url.searchParams.delete("process");
    else url.searchParams.set("process",id);
    if(section==="features"||id!=="run"||process.id!==id||view==="papers"&&section==="process-lab")url.searchParams.delete("lesson");
    url.hash=section;
    return url;
  };
  function navigate(id:string,section:string){
    const url=urlFor(id,section);
    history.pushState(null,"",url);
    refreshRoute();
  }
  useEffect(()=>{
    const onHistory=()=>refreshRoute();
    window.addEventListener("popstate",onHistory);
    window.addEventListener("hashchange",onHistory);
    return ()=>{
      window.removeEventListener("popstate",onHistory);
      window.removeEventListener("hashchange",onHistory);
    };
  },[]);
  useEffect(()=>{
    if(isRun)setVisited(true);
    // The selected paired trace scrolls to its charts after its files are ready.
    if(hash.startsWith("#run-source?")&&new URLSearchParams(hash.split("?")[1]).get("view")==="inspect")return;
    const frame=requestAnimationFrame(()=>{
      const shared=isCrossEventHash(hash);
      const id=hash.slice(1);
      const target=shared?document.querySelector("#run-cross-event-results[data-shared=true]"):
        (["run-stage","event-sources","features"].includes(id)||id.startsWith("process-principles-")||(id==="selected-process"&&window.innerWidth<=700))?document.getElementById(id):null;
      if(target)target.scrollIntoView({block:"start"});
      else if(!hash.startsWith("#study-map")||!hash.includes("?"))window.scrollTo(0,0);
    });
    return ()=>cancelAnimationFrame(frame);
  },[route]);
  const nav=[
    ["home","home",t("Home","首页")],["lab","process-lab",t("Experiments","交互实验")],
    ["guide","process-catalog",t("Processes","过程原理")],["papers","study-map",t("Studies","文献评估")],
    ["sources","references",t("Sources","来源")]
  ];
  const section=runSection(hash);
  return <main className="ml" onClick={event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const hit=(event.target as Element).closest<HTMLAnchorElement>(".finder-list a");
    // Keep the user's lab values when a search result only changes the view.
    if(hit){
      const url=new URL(hit.href);
      if(!url.searchParams.has("lesson")&&!url.searchParams.has("event")&&!url.hash.startsWith("#experiment=")){
        event.preventDefault();
        const section=url.hash.slice(1);
        const id=url.searchParams.get("process")??(section.startsWith("run-")||section==="process-lab"?"run":process.id);
        navigate(id,section);
      }
      return;
    }
    const link=(event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if(!link||!link.hash||link.target||link.hasAttribute("download"))return;
    // Section IDs are also deep links. Route first so the browser doesn't scroll past the guide.
    if(!/^#(run-|study-|home$|features$|papers$|references$|event-sources$|selected-process$|process-(lab|catalog)$)/.test(link.hash))return;
    event.preventDefault();
    const url=new URL(location.href);
    if(link.hash.startsWith("#run-"))url.searchParams.delete("process");
    if(link.hash==="#home"||link.hash==="#features")url.searchParams.delete("lesson");
    url.hash=link.hash;
    if(location.href!==url.href)history.pushState(null,"",url);
    refreshRoute();
  }}>
    <a href="#main-start" className="ux-skip">{t("Skip navigation","跳到主要内容")}</a>
    <header className="ml-top">
      <div className="ml-top-inner">
        <a className="ml-brand" href="#home"><span><Layers3 size={22}/></span><strong>Noah-MP</strong><small>{t("Process Lab","物理过程实验室")}</small></a>
        <nav className="journey-nav" aria-label={t("Site sections","站点导航")}>
          {nav.map(([name,anchor,label])=><a key={name} href={"#"+anchor} aria-current={view===name?"page":undefined}
            onClick={e=>{if(name==="lab"&&!demo){e.preventDefault();navigate("run","process-lab");}}}>{label}</a>)}
        </nav>
        <div className="header-actions"><GlobalFinder/>
        <label className="ml-language"><Languages size={16} aria-hidden="true"/><select value={language}
          aria-label={t("Interface language","界面语言")} onChange={event=>setLanguage(event.target.value==="zh"?"zh":"en")}>
          <option value="en" lang="en">English</option><option value="zh" lang="zh-CN">简体中文</option>
        </select></label></div>
      </div>
    </header>
    <div id="main-start" className="ml-container" tabIndex={-1}>
      {view==="home"&&<Start/>}
      <div hidden={view==="sources"||view==="home"||demo!=="run"}><Coach hash={hash}/></div>
      <div hidden={view!=="guide"}>
        <div className="journey-heading"><div><h1>{t("Process guide","物理过程原理")}</h1>
          <p>{t("Choose a process to see its equation, symbols and source. Select Interactive to try a lab.","选一个过程，查看公式、符号和源码。想动手试试，可以先选「可实验」。")}</p></div>
          <small>{processes.length} {t("entries","个条目")} · {demos.length} {t("labs","个实验")}</small></div>
        <ProcessCatalog selected={process} onSelect={id=>navigate(id,"selected-process")}/>
      </div>
      {view==="papers"&&<StudyView key={route.revision} process={process} hash={hash} navigate={navigate}/>}
      <section id="process-lab" className="pc-existing-lab" data-process-category={process.category} data-process-demo={demo}
        aria-label={t("Interactive process lab","物理过程交互实验")} hidden={view!=="lab"||!demo}>
        <nav className="lab-tools" aria-label={t("Lab navigation","实验导航")}>
          <label><select aria-label={t("Experiment","选择物理过程")} value={process.id} onChange={e=>navigate(e.target.value,"process-lab")}>
            {demos.map(entry=><option key={entry.id} value={entry.id}>{processTitle(entry,language)}</option>)}</select></label>
          <a href="#selected-process"><BookOpen size={15}/>{t("Process guide","查原理")}</a>
          <StudyLink process={process} compact/>
          <button className="term-link" type="button" onClick={()=>glossary.current?.showModal()}><CircleHelp size={16}/>{t("Key terms","术语解释")}</button>
        </nav>
        <dialog ref={glossary} className="finder-dialog term-dialog" aria-labelledby="terms-title" onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close();}}>
          <div><header><h2 id="terms-title">{t("A few terms before you compare","读懂对比实验")}</h2><button aria-label={t("Close","关闭")} onClick={()=>glossary.current?.close()}><X size={18}/></button></header>
          <dl>
            <dt>{t("Scheme","参数化方案")}</dt><dd>{t("A rule the model uses to represent a process. Different rules can split the same rain between infiltration and runoff differently.","模型用来描述一个物理过程的计算方法。同一场雨，用不同方法算出的入渗量和径流量可能不同。")}</dd>
            <dt>{t("Parameter","参数值")}</dt><dd>{t("A number used by a rule, such as the rate at which saturated soil conducts water. Change one value at a time to see its effect.","计算方法里用到的数值，例如饱和导水率。固定方案、只改一个数值，就能观察它的影响。")}</dd>
            <dt>{t("Baseline and comparison","基准与对照")}</dt><dd>{t("The baseline is the reference. A positive difference means the comparison produced a larger value. This does not tell you which is more accurate.","指定一个方案作为参照，再与其他方案对比。差值为正，表示对照方案算出的数值较大。要判断准确性，还需要观测资料。")}</dd>
            <dt>{t("Infiltration and runoff","入渗与径流")}</dt><dd>{t("Water entering the soil is infiltration. Runoff can leave at the surface or underground. The storm animation omits channel routing.","水从地表进入土壤叫入渗。径流可以沿地表流走，也可以从地下排出。单场动画未计算河道汇流。")}</dd>
          </dl></div>
        </dialog>
        {view==="lab"&&section!=="run-source"&&<FromStudy navigate={navigate}/>}
        <div hidden={!isRun}>{(visited||isRun)&&<RunLab routeHash={hash} active={isRun} section={section}/>}</div>
        <Suspense fallback={<p className="ml-white-panel ml-loading" role="status">{t("Loading comparison…","正在加载对比…")}</p>}>
          {demo==="ptp"&&<OtherProcess kind="PTP" key={demo}/>}
          {demo==="rad"&&<OtherProcess kind="RAD" key={demo}/>}
          {demo==="sfr"&&<OtherProcess kind="SFR" key={demo}/>}
          {(demo==="cover"||demo==="compaction"||demo==="albedo")&&<SnowLab kind={demo} key={demo}/>}
        </Suspense>
        {demo&&section!=="run-source"&&<StudyLink process={process} section={section}/>}
      </section>
      {view==="sources"&&<References/>}
      <BackToTop/>
      <footer className="ml-footer">
        <span>{t("Independent teaching demo","独立教学演示")}</span>
        <a href="#features">{t("Feature status","功能进度")}</a>
        <a href="https://github.com/XLei1997/noahmp-mechanisms" target="_blank" rel="noreferrer">{t("Project repository","项目仓库")} <ArrowRight size={13}/></a>
      </footer>
    </div>
  </main>;
}
