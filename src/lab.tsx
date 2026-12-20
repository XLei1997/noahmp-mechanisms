import { lazy, Suspense, useEffect, useState } from "react";
import { Languages, Layers3, ArrowRight, BookOpen } from "lucide-react";
import { isCrossEventHash } from "./cross-event-link";
import { useTranslation } from "./i18n";
import RunLab from "./run-lab";
import References from "./references";
import ProcessCatalog, { processes } from "./process-catalog";
import { processTitle } from "./catalog-zh";
import { Start, Coach } from "./start";
import StudyView, { StudyLink, FromStudy } from "./study-view";
import { refreshIndex } from "./atlas-data";
import { runSection } from "./lessons";
import "./process-catalog.css";

const OtherProcess = lazy(()=>import("./other-process"));
const SnowLab = lazy(()=>import("./snow-lab"));
const demos=processes.filter(p=>p.demo).sort((a,b)=>Number(b.demo==="run")-Number(a.demo==="run"));
const run=demos[0];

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
  else if(hash!=="#home"&&(id||params.has("event")||hash||shared))view=process.demo?"lab":"guide";
  return {process,view,hash};
}
export default function MechanismLab(){
  const { language, setLanguage, t }=useTranslation();
  const [route,setRoute]=useState(readRoute);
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
    if(id!=="run"||process.id!==id||view==="papers"&&section==="process-lab")url.searchParams.delete("lesson");
    url.hash=section;
    return url;
  };
  function navigate(id:string,section:string){
    const url=urlFor(id,section);
    history.pushState(null,"",url);
    setRoute(readRoute());
  }
  useEffect(()=>{
    const onHistory=()=>setRoute(readRoute());
    window.addEventListener("popstate",onHistory);
    window.addEventListener("hashchange",onHistory);
    return ()=>{
      window.removeEventListener("popstate",onHistory);
      window.removeEventListener("hashchange",onHistory);
    };
  },[]);
  useEffect(()=>{
    if(isRun)setVisited(true);
    const frame=requestAnimationFrame(()=>{
      const shared=isCrossEventHash(hash);
      const id=hash.slice(1);
      const target=shared?document.querySelector("#run-cross-event-results[data-shared=true]"):
        (["run-stage","event-sources"].includes(id)||id.startsWith("process-principles-")||(id==="selected-process"&&window.innerWidth<=700))?document.getElementById(id):null;
      if(target)target.scrollIntoView({block:"start"});
      else window.scrollTo(0,0);
    });
    return ()=>cancelAnimationFrame(frame);
  },[route]);
  const nav=[
    ["home","home",t("Start","入门")],["lab","process-lab",t("Experiments","交互实验")],
    ["guide","process-catalog",t("Processes","过程原理")],["papers","study-map",t("Evaluations","文献评估")],
    ["sources","references",t("Sources","来源")]
  ];
  const section=runSection(hash);
  return <main className="ml" onClick={event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const link=(event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if(!link||!link.hash||link.target||link.hasAttribute("download"))return;
    // Section IDs are also deep links. Route first so the browser doesn't scroll past the guide.
    if(!/^#(run-|study-|home$|papers$|references$|event-sources$|selected-process$|process-(lab|catalog)$)/.test(link.hash))return;
    event.preventDefault();
    if(location.hash!==link.hash)history.pushState(null,"",link.hash);
    setRoute(readRoute());
  }}>
    <header className="ml-top">
      <div className="ml-top-inner">
        <a className="ml-brand" href="#home"><span><Layers3 size={22}/></span><strong>Noah-MP</strong><small>{t("Process Lab","物理过程实验室")}</small></a>
        <nav className="journey-nav" aria-label={t("Site sections","站点导航")}>
          {nav.map(([name,anchor,label])=><a key={name} href={"#"+anchor} aria-current={view===name?"page":undefined}
            onClick={e=>{if(name==="lab"&&!demo){e.preventDefault();navigate("run","process-lab");}}}>{label}</a>)}
        </nav>
        <label className="ml-language"><Languages size={16} aria-hidden="true"/><select value={language}
          aria-label={t("Interface language","界面语言")} onChange={event=>setLanguage(event.target.value==="zh"?"zh":"en")}>
          <option value="en" lang="en">English</option><option value="zh" lang="zh-CN">简体中文</option>
        </select></label>
      </div>
    </header>
    <div className="ml-container">
      {view==="home"&&<Start/>}
      <div hidden={view==="sources"||view==="home"||demo!=="run"}><Coach hash={hash}/></div>
      <div hidden={view!=="guide"}>
        <div className="journey-heading"><div><h1>{t("Process guide","物理过程原理")}</h1>
          <p>{t("Search by name or switch. A play icon marks an available experiment.","按名称或开关检索，带播放图标的过程可以打开交互实验。")}</p></div>
          <small>{processes.length} {t("entries","个条目")} · {demos.length} {t("labs","个实验")}</small></div>
        <ProcessCatalog selected={process} onSelect={id=>navigate(id,"selected-process")}/>
      </div>
      {view==="papers"&&<StudyView process={process} hash={hash} navigate={navigate}/>}
      <section id="process-lab" className="pc-existing-lab" data-process-category={process.category} data-process-demo={demo}
        aria-label={t("Interactive process lab","物理过程交互实验")} hidden={view!=="lab"||!demo}>
        <nav className="lab-tools" aria-label={t("Lab navigation","实验导航")}>
          <label><select aria-label={t("Experiment","选择物理过程")} value={process.id} onChange={e=>navigate(e.target.value,"process-lab")}>
            {demos.map(entry=><option key={entry.id} value={entry.id}>{processTitle(entry,language)}</option>)}</select></label>
          <a href="#selected-process"><BookOpen size={15}/>{t("Scheme guide","方案原理")}</a>
          <StudyLink process={process} compact/>
        </nav>
        {view==="lab"&&<FromStudy navigate={navigate}/>}
        <div hidden={!isRun}>{(visited||isRun)&&<RunLab routeHash={hash} active={isRun} section={section}/>}</div>
        <Suspense fallback={<p className="ml-white-panel ml-loading" role="status">{t("Loading comparison…","正在加载对比…")}</p>}>
          {demo==="ptp"&&<OtherProcess kind="PTP" key={demo}/>}
          {demo==="rad"&&<OtherProcess kind="RAD" key={demo}/>}
          {demo==="sfr"&&<OtherProcess kind="SFR" key={demo}/>}
          {(demo==="cover"||demo==="compaction"||demo==="albedo")&&<SnowLab kind={demo} key={demo}/>}
        </Suspense>
        {demo&&<StudyLink process={process} section={section}/>}
      </section>
      {view==="sources"&&<References/>}
      <footer className="ml-footer">
        <span>{t("Independent teaching demo","独立教学演示")}</span>
        <a href="https://github.com/XLei1997/noahmp-mechanisms" target="_blank" rel="noreferrer">{t("Project repository","项目仓库")} <ArrowRight size={13}/></a>
      </footer>
    </div>
  </main>;
}
