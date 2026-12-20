import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowDownToLine, ArrowRight, ArrowUpRight, BookOpen, CloudRain, Droplets, Layers3, Leaf, Mountain, Pause, Play, Search, Snowflake, Sun, Trees } from "lucide-react";
import { catalogCore } from "./catalog-core";
import { catalogOptions } from "./catalog-options";
import type { CategoryId, DemoId, ProcessEntry } from "./catalog-types";
import { upstreamFile } from "./model-baseline";
import { sampledOption, useGuideSelection } from "./lab-selection";
import { StudyLink } from "./study-view";
import { ComparisonPicker, SchemeBadge } from "./comparison";
import { localizeProcess } from "./catalog-zh";
import { useTranslation } from "./i18n";

export { processTitle } from "./catalog-zh";

const categories = [
  { id: "atmosphere", name: "Atmospheric forcing", zh: "大气驱动", Icon: CloudRain },
  { id: "canopy", name: "Canopy and exchange", zh: "冠层与交换", Icon: Trees },
  { id: "energy", name: "Radiation and energy", zh: "辐射与能量", Icon: Sun },
  { id: "snow", name: "Snow and ice", zh: "积雪与冰", Icon: Snowflake },
  { id: "soil", name: "Soil water, heat and vapor", zh: "土壤水热与水汽", Icon: Layers3 },
  { id: "hydrology", name: "Runoff and groundwater", zh: "径流与地下水", Icon: Droplets },
  { id: "vegetation", name: "Vegetation and carbon", zh: "植被与碳循环", Icon: Leaf },
  { id: "special", name: "Managed and special surfaces", zh: "受管理地表与特殊下垫面", Icon: Mountain },
] as const;

export const processes = [...catalogOptions, ...catalogCore];
const demoCount = new Set(processes.flatMap(entry => entry.demo ? [entry.demo] : [])).size;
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
    ...entry.sources.map(({ path }) => path),
  ].join(" ")) };
});

function labLabel(entry: ProcessEntry, t: (english: string, chinese: string) => string) {
  if (!entry.demo) return t("Process guide", "过程原理");
  if (["ptp", "cover", "compaction", "albedo"].includes(entry.demo)) return t("Fortran samples", "Fortran 例程算例");
  return t("Animated teaching lab", "交互式教学演示");
}

function Pathway({ entry }: { entry: ProcessEntry }) {
  const { t } = useTranslation();
  const steps = [
    { name: t("Inputs", "输入"), text: entry.inputs, Icon: ArrowDownToLine },
    { name: t("Process", "物理过程"), text: entry.mechanism, Icon: Layers3 },
    { name: t("Outputs", "输出"), text: entry.outputs, Icon: ArrowUpRight },
  ];
  const [active, setActive] = useState(1);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (active === 2) setPlaying(false);
      else setActive(active + 1);
    }, 2100);
    return () => window.clearTimeout(timer);
  }, [playing, active]);

  return <section className="pc-pathway" aria-label={t("Process pathway", "过程路径")}>
    <div className="pc-pathway-head">
      <h3>{t("Process pathway", "过程路径")}</h3>
      <button type="button" onClick={() => {
        if (!playing) setActive(0);
        setPlaying(!playing);
      }}>{playing ? <Pause size={14}/> : <Play size={14}/>} {playing ? t("Pause pathway", "暂停演示") : t("Play pathway", "演示路径")}</button>
    </div>
    <div className="pc-steps" role="group" aria-label={t("Pathway steps", "路径步骤")}>
      {steps.map(({ name, Icon }, index) => <button type="button" key={index} aria-pressed={active === index} onClick={() => {
        setPlaying(false);
        setActive(index);
      }}><Icon size={17}/>{name}{index < 2 && <ArrowRight className="pc-step-arrow" size={13} aria-hidden="true"/>}</button>)}
    </div>
    <p>{steps[active].text}</p>
  </section>;
}

function OptionCompare({ flag, options, demo }: { demo?:DemoId; flag?: string; options: NonNullable<ProcessEntry["options"]> }) {
  const { t } = useTranslation();
  const all=options.map((option,i)=>({id:demo?sampledOption(demo,option.value):i,label:option.value+" · "+option.name,option}));
  const choices=all.filter(item=>demo!=="albedo"||item.id!==2);
  const comparison=useGuideSelection(demo,options.length);
  return <section className="pc-options" aria-label={t("Model options", "模型方案")}>
    <h3>{options.length > 1 ? t("Compare option principles", "比较方案原理") : t("Model option", "模型方案")}</h3>
    {demo&&<p className="pc-synced">{t("The lab uses this same selection. Changes in either view apply to both.","这里和交互实验共用同一组方案，修改任一处都会同步。")}</p>}
    <ComparisonPicker options={choices} comparison={comparison}/>
    <div className="pc-option-grid comparison-cards">
      {comparison.selected.map((id, index) => {
        const option = choices.find(item=>item.id===id)?.option;
        if(!option)return null;
        return <div key={id} className="pc-option">
          <div className="comparison-scheme-title">{options.length > 1 && <SchemeBadge index={index}/>}<strong>{option.name}</strong></div>
          {option.detail && <p>{option.detail}</p>}
          {option.status && <p className="pc-condition">{option.status}</p>}
          {flag && <code>{flag} = {option.value}</code>}
        </div>;
      })}
    </div>
    {demo==="albedo"&&all.slice(2).map(({option})=><details className="pc-scope" key={option.value}><summary>{option.name} · {t("Guide only","仅提供原理")}</summary><p>{option.detail} {option.status}</p><code>{flag} = {option.value}</code></details>)}
  </section>;
}

export default function ProcessCatalog({ selected, onSelect }: { selected: ProcessEntry; onSelect: (id: string) => void }) {
  const { language, t } = useTranslation();
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [query, setQuery] = useState("");
  const [labs, setLabs] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const words = searchText(query).trim().split(/\s+/).filter(Boolean);
  const matched = lookup.filter(({ entry, search }) => (!labs || entry.demo) && words.every(word => search.includes(word)));
  const visible = matched.filter(({ entry }) => category === "all" || category === entry.category);
  const shownCategories = category === "all" ? categories : categories.filter(item => item.id === category);
  const activeCategory = categories.find(item => item.id === selected.category);
  const categoryName = activeCategory ? t(activeCategory.name, activeCategory.zh) : "";
  const detail = localizeProcess(selected, language);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [category, query, labs]);

  function choose(id: string) {
    onSelect(id);
    if (window.matchMedia("(max-width: 700px)").matches) {
      document.getElementById("selected-process")?.scrollIntoView({ block: "start" });
    }
  }

  return <section className="pc-explorer" id="process-catalog" aria-label={t("Noah-MP process catalog", "Noah-MP 物理过程目录")}>
    <div className="pc-toolbar">
      <label className="pc-search">
        <Search size={19} aria-hidden="true"/>
        <input type="search" placeholder={t("Search by process, scheme or switch", "搜索过程、方案或开关")} aria-label={t("Search processes, schemes and switches", "搜索物理过程、方案及开关")} value={query} onChange={event => setQuery(event.target.value)}/>
      </label>
      <label className="pc-labs"><input type="checkbox" checked={labs} onChange={event => setLabs(event.target.checked)}/> {t(demoCount + " interactive labs", demoCount + " 个交互演示")}</label>
    </div>
    <div className="pc-filters" role="group" aria-label={t("Filter by category", "按类别筛选")}>
      <button type="button" aria-pressed={category === "all"} onClick={() => setCategory("all")}>{t("All processes", "全部过程")} <span>{matched.length}</span></button>
      {categories.map(({ id, name, zh, Icon }) => <button type="button" key={id} data-category={id} aria-pressed={category === id} onClick={() => setCategory(id)}>
        <Icon size={15} aria-hidden="true"/>{t(name, zh)}<span>{matched.filter(({ entry }) => entry.category === id).length}</span>
      </button>)}
    </div>
    <div className="pc-grid">
      <aside className="pc-directory" aria-label={t("Process list", "过程列表")}>
        <header><h2>{t("Processes", "物理过程")}</h2><p role="status">{visible.length} {t(visible.length === 1 ? "result" : "results", "条结果")}</p></header>
        <div className="pc-directory-scroll" ref={listRef}>
          {visible.length === 0 && <div className="pc-empty">
            <p>{t("No processes match these filters.", "没有符合筛选条件的过程。")}</p>
            <button type="button" onClick={() => { setCategory("all"); setQuery(""); setLabs(false); }}>{t("Clear filters", "清除筛选")}</button>
          </div>}
          {shownCategories.map(({ id, name, zh }) => {
            const entries = visible.filter(({ entry }) => entry.category === id);
            if (!entries.length) return null;
            return <div className="pc-directory-group" key={id} data-category={id}>
              <h3>{t(name, zh)}</h3>
              <ul>{entries.map(({ entry, zh: entryZh }) => <li key={entry.id}>
                <button type="button" data-demo={entry.demo} aria-pressed={entry.id === selected.id} onClick={() => choose(entry.id)}>
                  <span><strong>{language === "zh" ? entryZh.title : entry.title}</strong><small>{entry.flag ?? labLabel(entry, t)}</small></span>
                  {entry.demo ? <Play size={15} aria-hidden="true"/> : <ArrowRight size={15} aria-hidden="true"/>}
                </button>
              </li>)}</ul>
            </div>;
          })}
        </div>
      </aside>
      <article className="pc-detail" id="selected-process" data-category={selected.category} data-demo={selected.demo} aria-labelledby="selected-process-title">
        <div className="pc-detail-head">
          <div className="pc-detail-context"><span>{categoryName}</span><span>{labLabel(selected, t)}</span></div>
          <h2 id="selected-process-title">{detail.title}</h2>
          <p>{detail.summary}</p>
          {selected.demo && <a className="pc-lab-link" href="#process-lab"><Play size={15}/> {t("Open interactive lab", "打开交互演示")} <ArrowDown size={15}/></a>}
        </div>
        <Pathway key={"pathway-" + selected.id} entry={detail}/>
        {detail.options?.length ? <OptionCompare key={"options-" + selected.id} demo={selected.demo} flag={selected.flag} options={detail.options}/> : null}
        <StudyLink process={selected}/>
        {detail.scope && <p className="pc-scope">{detail.scope}</p>}
        <div className="pc-model-links">
          <BookOpen size={17} aria-hidden="true"/>
          {detail.sources.map(source => <a key={source.path} href={upstreamFile(source.path)} target="_blank" rel="noreferrer">{source.label} <ArrowUpRight size={13} aria-hidden="true"/></a>)}
        </div>
      </article>
    </div>
  </section>;
}
