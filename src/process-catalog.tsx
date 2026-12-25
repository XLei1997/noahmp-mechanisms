import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { List, ArrowDownToLine, ArrowRight, ArrowUpRight, BookOpen, CloudRain, Droplets, Layers3, Leaf, Mountain, Pause, Play, Search, Snowflake, Sun, Trees } from "lucide-react";
import { catalogCore } from "./catalog-core";
import { catalogOptions } from "./catalog-options";
import type { CategoryId, DemoId, ProcessEntry } from "./catalog-types";
import { upstreamFile } from "./model-baseline";
import { sampledOption, useGuideSelection } from "./lab-selection";
import { StudyLink } from "./study-view";
import { ComparisonPicker, SchemeBadge } from "./comparison";
import { localizeProcess } from "./catalog-zh";
import { useTranslation } from "./i18n";

const FormulaPanel=lazy(()=>import("./formula-panel"));

export { processTitle } from "./catalog-zh";

const categories = [
  { id: "hydrology", name: "Runoff and groundwater", zh: "径流与地下水", Icon: Droplets },
  { id: "atmosphere", name: "Atmospheric forcing", zh: "大气驱动", Icon: CloudRain },
  { id: "canopy", name: "Canopy and exchange", zh: "冠层与交换", Icon: Trees },
  { id: "energy", name: "Radiation and energy", zh: "辐射与能量", Icon: Sun },
  { id: "snow", name: "Snow and ice", zh: "积雪与冰", Icon: Snowflake },
  { id: "soil", name: "Soil water, heat and vapor", zh: "土壤水热与水汽", Icon: Layers3 },
  { id: "vegetation", name: "Vegetation and carbon", zh: "植被与碳循环", Icon: Leaf },
  { id: "special", name: "Managed and special surfaces", zh: "受管理地表与特殊下垫面", Icon: Mountain },
] as const;

export const processes = [...catalogOptions, ...catalogCore];
type Mode = "all" | "interactive" | "guide";
const modes: Mode[] = ["all", "interactive", "guide"];
const searchText = (value: string) => value.toLowerCase().replace(/[‐‑–—-]/g, " ");
const lookup = processes.map(entry => {
  const zh = localizeProcess(entry, "zh");
  const category = categories.find(item => item.id === entry.category);
  const text = (process: ProcessEntry) => [
    process.title, process.summary, process.mechanism, process.inputs, process.outputs, process.scope,
    ...(process.options?.flatMap(({ value, name, detail, status }) => [value, name, detail, status]) ?? []),
    ...process.sources.map(({ label }) => label),
  ];
  return { entry, zh, search: searchText([
    entry.id, entry.flag, category?.name, category?.zh, ...text(entry), ...text(zh),
    ...(entry.options?.map(o=>entry.demo && entry.demo.toUpperCase()+o.value) ?? []),
    ...entry.sources.map(({ path }) => path),
  ].join(" ")) };
});

function labLabel(entry: ProcessEntry, t: (english: string, chinese: string) => string) {
  if (!entry.demo) return t("Guide only", "仅查原理");
  if (["ptp", "cover", "compaction", "albedo"].includes(entry.demo)) return t("Interactive · Fortran samples", "可实验 · 源码算例");
  return t("Interactive · Teaching model", "可实验 · 教学模型");
}

function Pathway({ entry }: { entry: ProcessEntry }) {
  const { t, language } = useTranslation();
  const steps = [
    { name: t("Inputs", "输入"), text: entry.inputs, Icon: ArrowDownToLine },
    { name: t("Process", "物理过程"), text: entry.mechanism, Icon: Layers3 },
    { name: t("Outputs", "输出"), text: entry.outputs, Icon: ArrowUpRight },
  ];
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);
  const duration = Math.max(4000, steps[active].text.length * (language==="zh" ? 175 : 55));
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (active === 2) setPlaying(false);
      else setActive(active + 1);
    }, duration);
    return () => window.clearTimeout(timer);
  }, [playing, active, duration]);

  return <section className="pc-pathway" aria-label={t("Process pathway", "过程路径")}>
    <div className="pc-pathway-head">
      <h3>{t("How it works", "这个过程怎么算？")}</h3>
      <button type="button" onClick={() => {
        if (!playing && active===2) setActive(0);
        setPlaying(!playing);
      }}>{playing ? <Pause size={14}/> : <Play size={14}/>} {playing ? t("Pause pathway", "暂停演示") : t("Play steps", "逐步查看")}</button>
    </div>
    <div className="pc-steps" role="group" aria-label={t("Pathway steps", "路径步骤")}>
      {steps.map(({ name, Icon }, index) => <button type="button" key={index} aria-pressed={active === index} onClick={() => {
        setPlaying(false);
        setActive(index);
      }}><Icon size={17}/>{name}{index < 2 && <ArrowRight className="pc-step-arrow" size={13} aria-hidden="true"/>}</button>)}
    </div>
    <p aria-live="polite" aria-atomic="true">{steps[active].text}</p>
  </section>;
}

function OptionCompare({ id, flag, options, demo }: { id:string; demo?:DemoId; flag?: string; options: NonNullable<ProcessEntry["options"]> }) {
  const { t } = useTranslation();
  const all=options.map((option,i)=>({id:demo?sampledOption(demo,option.value):i,label:option.value+" · "+option.name,option}));
  const choices=all.filter(item=>demo!=="albedo"||item.id!==2);
  const comparison=useGuideSelection(demo,options.length);
  const active=comparison.selected.flatMap(key=>choices.filter(c=>c.id===key).map(c=>c.option));
  const readings=demo==="albedo"?[...active,...options.slice(2).map(o=>({...o,reference:true}))]:active;
  return <>
  <Suspense fallback={<p className="pc-scope">{t("Loading equations…","正在载入公式…")}</p>}>
    <FormulaPanel id={id} choices={readings}/>
  </Suspense>
  <section className="pc-options" aria-label={t("Model options", "模型方案")}>
    <h3>{options.length > 1 ? t("How do the schemes differ?", "各方案有什么区别？") : t("Model option", "模型方案")}</h3>
    {demo&&<p className="pc-synced">{t("Use the baseline as your reference. These choices also apply in the lab.","以基准方案为参照，添加想比较的方案。所选方案会同步到实验。")}</p>}
    {choices.length>1 && <ComparisonPicker options={choices} comparison={comparison}/>}
    <div className="pc-option-grid comparison-cards">
      {comparison.selected.map((id, index) => {
        const option = choices.find(item=>item.id===id)?.option;
        if(!option)return null;
        return <div key={id} className="pc-option">
          <div className="comparison-scheme-title">{options.length > 1 && <SchemeBadge index={index}/>}<strong>{option.name}</strong></div>
          {option.detail && <p>{option.detail}</p>}
          {option.status && <p className="pc-condition">{option.status}</p>}
        </div>;
      })}
    </div>
    {demo==="albedo"&&all.slice(2).map(({option})=><details className="pc-scope" key={option.value}><summary>{option.name} · {t("Guide only","仅提供原理")}</summary><p>{option.detail} {option.status}</p><code>{flag} = {option.value}</code></details>)}
  </section></>;
}

export default function ProcessCatalog({ selected, onSelect }: { selected: ProcessEntry; onSelect: (id: string) => void }) {
  const { language, t } = useTranslation();
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<Mode>("all");
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const words = searchText(query).trim().split(/\s+/).filter(Boolean);
  const matches = lookup.filter(({ entry, search }) => (category === "all" || category === entry.category) && words.every(word => search.includes(word)));
  const interactive = matches.filter(({entry}) => entry.demo);
  const visible = mode === "all" ? matches : mode === "interactive" ? interactive : matches.filter(({entry})=>!entry.demo);
  const counts = { all:matches.length, interactive:interactive.length, guide:matches.length-interactive.length };
  const modeLabels = { all:t("All","全部"), interactive:t("Interactive","可实验"), guide:t("Guide only","仅查原理") };
  const groups = categories.map(item=>({...item,entries:visible.filter(({entry})=>entry.category===item.id)})).filter(group=>group.entries.length);
  const first=groups[0]?.entries[0]?.entry;
  const hasSelection=visible.some(({entry})=>entry.id===selected.id);
  const detail=localizeProcess(selected, language);
  const activeCategory=categories.find(item=>item.id===selected.category)!;
  const activeFilter=category!=="all"||!!query||mode!=="all";
  const route=window.location.hash;

  function clear() {
    setCategory("all");
    setQuery("");
    setMode("all");
  }

  // Back/forward and direct links may select an item excluded by a previous filter.
  const previous=useRef({id:selected.id,route});
  useEffect(()=>{
    const prev=previous.current;
    previous.current={id:selected.id,route};
    if(!hasSelection && (prev.id!==selected.id || (route==="#selected-process"&&prev.route!==route)))clear();
  },[route,selected.id,hasSelection]);

  useEffect(() => {
    const list=listRef.current;
    if(!list)return;
    const button=list.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    if(!button){list.scrollTop=0;return;}
    const box=list.getBoundingClientRect(),rect=button.getBoundingClientRect();
    // Scroll only the list. Its selected item can be several categories down.
    if(rect.top<box.top || rect.bottom>box.bottom)
      list.scrollTop+=rect.top-box.top-list.clientHeight/3;
  }, [category, query, mode, selected.id, route, language]);

  function choose(id: string) {
    onSelect(id);
    window.requestAnimationFrame(()=>{
      const heading=document.getElementById("selected-process-title");
      heading?.focus({preventScroll:true});
      if (window.matchMedia("(max-width: 700px)").matches)
        document.getElementById("selected-process")?.scrollIntoView({ block: "start" });
    });
  }

  return <section className="pc-explorer" id="process-catalog" aria-label={t("Noah-MP process catalog", "Noah-MP 物理过程目录")}>
    <div className="pc-toolbar">
      <form className="pc-search" role="search" aria-label={t("Process guide","过程目录")} onSubmit={event=>{event.preventDefault();if(first)choose(first.id);}}>
        <Search size={18} aria-hidden="true"/>
        <input ref={inputRef} type="search" placeholder={t("Process, scheme or switch","过程、方案或开关，如入渗、VIC")} aria-label={t("Search processes, schemes and switches", "搜索物理过程、方案及开关")} value={query} onChange={event => setQuery(event.target.value)}/>
      </form>
      <select className="pc-category" aria-label={t("Filter by category","按类别筛选")} value={category} onChange={event=>setCategory(event.target.value as CategoryId|"all")}>
        <option value="all">{t("All categories","全部类别")}</option>
        {categories.map(({id,name,zh})=><option key={id} value={id}>{t(name,zh)}</option>)}
      </select>
      <div className="pc-filters" role="group" aria-label={t("Activity type","按功能筛选")}>
        {modes.map(id=><button type="button" key={id} aria-pressed={mode===id} data-mode={id} onClick={()=>setMode(id)}>
          {modeLabels[id]} <span>{counts[id]}</span></button>)}
      </div>
    </div>
    <div className="pc-grid" data-empty={!first}>
      <aside className="pc-directory" aria-label={t("Process list", "过程列表")}>
        <header><h2>{t("Choose a process", "选择物理过程")}</h2><span role="status">{visible.length} {t(visible.length===1?"result":"results","条")}</span>
          {activeFilter&&<button type="button" onClick={()=>{clear();inputRef.current?.focus();}}>{t("Reset","清除筛选")}</button>}
        </header>
        <div className="pc-directory-scroll" ref={listRef}>
          {!first&&<div className="pc-empty">
            <p>{t("No matching process. Try a different term or clear your filters.", "没有符合条件的过程。换个关键词，或清除筛选再试。")}</p>
          </div>}
          {groups.map(({ id, name, zh, Icon, entries }) => (
            <div className="pc-directory-group" key={id} data-category={id}>
              <h3><Icon size={15} aria-hidden="true"/>{t(name, zh)}</h3>
              <ul>{entries.map(({ entry, zh: entryZh }) => <li key={entry.id}>
                <button type="button" data-demo={entry.demo} aria-pressed={entry.id === selected.id} onClick={() => choose(entry.id)}>
                  <span><strong>{language === "zh" ? entryZh.title : entry.title}</strong>
                    <small>{entry.demo ? <Play size={11} aria-hidden="true"/> : <BookOpen size={11} aria-hidden="true"/>}
                    {entry.demo ? modeLabels.interactive : modeLabels.guide}{entry.flag&&" · "+entry.flag}</small>
                  </span>
                  <ArrowRight size={15} aria-hidden="true"/>
                </button>
              </li>)}</ul>
            </div>
          ))}
        </div>
      </aside>
      {!hasSelection ? first&&<div className="pc-prompt">
        <h2>{t("Choose a result to see how it works","选择一个结果，查看它的物理原理")}</h2>
        <button type="button" onClick={()=>choose(first.id)}>{t("Open first result","打开第一项")} · {localizeProcess(first,language).title} <ArrowRight size={15}/></button>
      </div> : <article className="pc-detail" id="selected-process" data-category={selected.category} data-demo={selected.demo} aria-labelledby="selected-process-title">
        <div className="pc-detail-head">
          <div className="pc-detail-context">
            <span>{t(activeCategory.name, activeCategory.zh)}</span> · <span>{labLabel(selected,t)}</span>
            <button type="button" onClick={()=>{
              document.getElementById("process-catalog")?.scrollIntoView({block:"start"});
              listRef.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus({preventScroll:true});
            }}><List size={14}/>{t("List","目录")}</button>
          </div>
          <h2 id="selected-process-title" tabIndex={-1}>{detail.title}</h2>
          <p>{detail.summary}</p>
          {selected.demo&&<a className="pc-lab-link" href="#process-lab"><Play size={15}/> {t("Open interactive lab", "打开交互实验")} <ArrowRight size={15}/></a>}
        </div>
        <Pathway key={"pathway-" + selected.id} entry={detail}/>
        {detail.options?.length ? <OptionCompare key={"options-" + selected.id} id={selected.id} demo={selected.demo} flag={selected.flag} options={detail.options}/> :
          <Suspense fallback={<p className="pc-scope">{t("Loading equation…","正在载入公式…")}</p>}>
            <FormulaPanel key={selected.id} id={selected.id}/>
          </Suspense>}
        {detail.scope && <p className="pc-scope">{detail.scope}</p>}
        <details key={"sources-"+selected.id} className="pc-source">
          <summary>{detail.flag ? t("Switch values and source code","方案开关与源码") : t("View source code","查看源码")}</summary>
          {detail.flag&&!detail.options?.length&&<code>{detail.flag}</code>}
          {detail.flag&&detail.options?.map(o=><div key={o.value}><code>{detail.flag} = {o.value}</code><span>{o.name}</span></div>)}
          <nav className="pc-model-links" aria-label={t("Model source code","模型源码")}>
            {detail.sources.map(source => <a key={source.path} href={upstreamFile(source.path)} target="_blank" rel="noreferrer">{source.label} <ArrowUpRight size={13} aria-hidden="true"/></a>)}
          </nav>
        </details>
        <StudyLink process={selected}/>
      </article>}
    </div>
  </section>;
}
