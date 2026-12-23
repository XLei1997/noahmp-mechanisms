import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, BookOpen, CloudRain, Compass, FileText, Search, X, FlaskConical } from "lucide-react";
import { useTranslation } from "./i18n";
import { areas, studies } from "./atlas-data";
import { searchAtlas } from "./atlas-search";
import { atlasHash } from "./atlas-link";
import { searchSite, type SearchHit } from "./site-search";

const kinds=["lab","process","study","event","help"] as const;
const icons={lab:FlaskConical,process:BookOpen,study:FileText,event:CloudRain,help:Compass};
const limit=6;

// The home field and the site-wide dialog share the same index and keyboard behavior.
export function Finder({inDialog=false}:{inDialog?:boolean}){
  const {t,language}=useTranslation();
  const id=useId();
  const composing=useRef(false);
  const input=useRef<HTMLInputElement>(null);
  const root=useRef<HTMLDivElement>(null);
  const [query,setQuery]=useState("");
  const [open,setOpen]=useState(false);
  const [kind,setKind]=useState<SearchHit["kind"]|"all">("all");
  const [count,setCount]=useState(limit);
  const [active,setActive]=useState(-1);
  const [empty,setEmpty]=useState(false);
  const labels={all:t("All","全部"),lab:t("Experiments","实验"),process:t("Processes","原理"),
    study:t("Studies","文献"),event:t("Events","事件"),help:t("Help","帮助")};
  const term=query.trim();
  const hits=term?searchSite(term,language):[];
  if(term&&!hits.length&&searchAtlas(studies,areas,term,"").place){
    hits.push({kind:"study",key:"check-region",title:t("View regional evidence","查看该地区的研究"),
      description:t("No direct match. See which variables were evaluated.","尚无直接匹配，查看已有研究评估了哪些变量。"),
      href:"./?lang="+language+atlasHash("",term)});
  }
  const filtered=kind==="all"?hits:hits.filter(h=>h.kind===kind);
  const pages=filtered.slice(0,count);
  const visible=!!term&&open;
  const suggest=[t("Runoff","径流"),t("Snow","积雪"),"VIC",t("Yarlung Tsangpo","雅江")];
  function reset(next:string){
    setQuery(next);setKind("all");setActive(-1);setCount(limit);setOpen(true);setEmpty(false);
    root.current?.querySelector(".finder-list")?.scrollTo(0,0);
  }
  function close(){setActive(-1);setOpen(false);setEmpty(false);}
  function clear(){reset("");input.current?.focus({preventScroll:true});}
  useEffect(()=>{
    if(inDialog||!open&&!empty)return;
    const outside=(e:Event)=>{if(!root.current?.contains(e.target as Node))close();};
    document.addEventListener("pointerdown",outside);
    document.addEventListener("focusin",outside);
    return ()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("focusin",outside);};
  },[open,empty,inDialog]);
  useEffect(()=>{
    if(active>=0)document.getElementById(id+"-"+active)?.scrollIntoView({block:"nearest"});
  },[id,active]);
  function reveal(){
    setOpen(true);input.current?.focus({preventScroll:true});
    if(!term){setEmpty(true);return;}
    if(!inDialog&&innerWidth<=760)root.current?.scrollIntoView({block:"start"});
  }
  return <div className={"finder "+(inDialog?"finder-modal":"finder-home")} ref={root}
    onKeyDown={e=>{
      if(e.key==="Escape"&&(term||empty)){
        e.preventDefault();e.stopPropagation();clear();
      }
    }}>
    <form className="finder-box" role="search" aria-label={t("Site search","全站搜索")} onSubmit={e=>{
      e.preventDefault();
      if(composing.current)return;
      const index=active>=0&&pages[active]?active:0;
      if(!pages[index]){reveal();return;}
      const anchor=document.getElementById(id+"-"+index);
      if(anchor)anchor.click();
      else{
        reveal();
        requestAnimationFrame(()=>document.getElementById(id+"-"+index)?.click());
      }
    }}>
      <Search size={20} aria-hidden="true"/>
      <input ref={input} type="text" role="combobox" autoComplete="off" autoCorrect="off" spellCheck={false}
        aria-expanded={visible} aria-controls={visible?id:undefined} aria-autocomplete="list"
        aria-activedescendant={visible&&pages[active]?id+"-"+active:undefined}
        aria-label={t("Search experiments, processes, events and studies","搜索实验、物理过程、事件和文献")}
        placeholder={t("Process, scheme or place","搜索过程、方案、区域或论文")}
        maxLength={140} value={query} onFocus={()=>setOpen(true)} onChange={e=>{reset(e.currentTarget.value);if(!inDialog&&innerWidth<=760&&e.currentTarget.value)root.current?.scrollIntoView({block:"start"});}}
        enterKeyHint="search" onCompositionStart={()=>{composing.current=true;}} onCompositionEnd={()=>{composing.current=false;}}
        onKeyDown={e=>{
          if(composing.current||e.nativeEvent.isComposing||e.keyCode===229)return;
          if((e.key==="ArrowDown"||e.key==="ArrowUp")&&pages.length){
            e.preventDefault();setOpen(true);
            setActive(a=>e.key==="ArrowDown"?(a+1)%pages.length:a<=0?pages.length-1:a-1);
          }
        }}/>
      {query&&<button className="finder-clear" aria-label={t("Clear search","清空搜索")} type="button" onClick={clear}><X size={18}/></button>}
      <button className="finder-submit">{t("Search","搜索")}</button>
    </form>
    <div className="finder-try">
      <span>{empty?t("Enter a word or try","请输入关键词或试试"):t("Try","试试")}</span>
      {suggest.map(word=><button type="button" key={word} onClick={()=>{reset(word);input.current?.focus({preventScroll:true});
        if(!inDialog&&innerWidth<=760)root.current?.scrollIntoView({block:"start"});}}>{word}</button>)}
    </div>
    {visible&&<section className="finder-results" aria-label={t("Results","搜索结果")}>
      <div className="finder-filters">
        {hits.length>0&&(["all",...kinds] as const).map(k=>{
          const n=k==="all"?hits.length:hits.filter(h=>h.kind===k).length;
          return n>0&&<button key={k} aria-pressed={kind===k} type="button" onClick={()=>{
            setKind(k);setCount(limit);setActive(-1);
            root.current?.querySelector(".finder-list")?.scrollTo(0,0);
          }}>{labels[k]} {n}</button>;
        })}
        <span className="ux-sr" role="status">{t(filtered.length+" results",filtered.length+" 条结果")}</span>
        {!inDialog&&<button type="button" onClick={clear} className="finder-close" aria-label={t("Close results","关闭搜索结果")}><X size={17}/></button>}
      </div>
      <div id={id} role="listbox" aria-label={t("Search results","站内结果")} className="finder-list">
        {pages.map((hit,i)=>{
          const Icon=icons[hit.kind];
          const href=hit.href.replace(/#study-map-([a-z0-9-]+)$/,(_,studyId)=>atlasHash(studyId,term));
          return <a role="option" aria-selected={active===i} id={id+"-"+i} key={hit.key} href={href}
            onFocus={()=>setActive(i)} onClick={()=>{input.current?.blur();close();if(inDialog)root.current?.closest("dialog")?.close();}}>
            <span className="finder-category" data-kind={hit.kind}><Icon size={15}/>{labels[hit.kind]}</span>
            <span><b>{hit.title}</b><small>{hit.description}</small></span><ArrowUpRight size={16}/>
          </a>;
        })}
      </div>
      {!filtered.length?<div className="finder-empty"><b>{t("No matches in this collection","站内暂时没有匹配结果")}</b>
        <p>{t("Try a shorter term, a region or a switch such as RUN3.","可以换用短词、流域名或方案编号，例如 RUN3。")}</p>
        <a href={atlasHash("",term)} onClick={()=>{close();if(inDialog)root.current?.closest("dialog")?.close();}}>{t("Check the regional evidence","到区域问答查看依据")} <ArrowRight size={14}/></a>{" · "}
        <a href={"./?lang="+language+"#process-catalog"}>{t("Browse all processes","查看全部物理过程")} <ArrowRight size={14}/></a>
      </div>:count<filtered.length?<button className="finder-more" onClick={()=>{
        const next=count;
        setCount(n=>n+limit);
        requestAnimationFrame(()=>document.getElementById(id+"-"+next)?.focus());
      }}>
        {t("More results","显示更多结果")} · {count} / {filtered.length}</button>:null}
    </section>}
  </div>;
}

export function GlobalFinder(){
  const {t}=useTranslation();
  const dialog=useRef<HTMLDialogElement>(null);
  const [shown,setShown]=useState(false);
  function show(){
    const field=document.querySelector<HTMLInputElement>(".finder-home input");
    if(field){field.scrollIntoView({block:"center"});field.focus({preventScroll:true});return;}
    setShown(true);
  }
  useEffect(()=>{
    if(shown){dialog.current?.showModal();dialog.current?.querySelector("input")?.focus();}
  },[shown]);
  useEffect(()=>{
    function handle(e:KeyboardEvent) {
      if(e.key!=="/"||e.metaKey||e.altKey||e.ctrlKey||e.isComposing||e.defaultPrevented
        ||(e.target as HTMLElement)?.closest?.("input,select,textarea,[contenteditable],dialog")||document.querySelector("dialog[open]"))return;
      e.preventDefault();show();
    }
    document.addEventListener("keydown",handle);return ()=>document.removeEventListener("keydown",handle);
  },[]);
  return <>
    <button className="finder-trigger" type="button" onClick={show} aria-keyshortcuts="/" aria-label={t("Search site","全站搜索")}><Search size={18}/><span>{t("Search","搜索")}</span><kbd>/</kbd></button>
    <dialog className="finder-dialog" ref={dialog} onClose={()=>setShown(false)} aria-labelledby="finder-title"
      onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close();}}>
      {shown&&<div><header><h2 id="finder-title">{t("Search the lab","全站搜索")}</h2>
        <button aria-label={t("Close search","关闭搜索")} onClick={()=>dialog.current?.close()}><X size={20}/></button></header>
        <Finder inDialog/>
      </div>}
    </dialog>
  </>;
}
