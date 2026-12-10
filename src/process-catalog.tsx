import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowDownToLine, ArrowRight, ArrowUpRight, BookOpen, CloudRain, Droplets, Layers3, Leaf, Mountain, Pause, Play, Search, Snowflake, Sun, Trees } from "lucide-react";
import { catalogCore } from "./catalog-core";
import { catalogOptions } from "./catalog-options";
import type { CategoryId, ProcessEntry } from "./catalog-types";
import { upstreamFile } from "./model-baseline";

const categories = [
  { id: "atmosphere", name: "Atmospheric forcing", Icon: CloudRain },
  { id: "canopy", name: "Canopy and exchange", Icon: Trees },
  { id: "energy", name: "Radiation and energy", Icon: Sun },
  { id: "snow", name: "Snow and ice", Icon: Snowflake },
  { id: "soil", name: "Soil water, heat and vapor", Icon: Layers3 },
  { id: "hydrology", name: "Runoff and groundwater", Icon: Droplets },
  { id: "vegetation", name: "Vegetation and carbon", Icon: Leaf },
  { id: "special", name: "Managed and special surfaces", Icon: Mountain },
] as const;

export const processes = [...catalogOptions, ...catalogCore];
const demoCount = new Set(processes.flatMap(entry => entry.demo ? [entry.demo] : [])).size;
const searchText = (value: string) => value.toLowerCase().replace(/[‐‑–—-]/g, " ");
const lookup = processes.map(entry => ({
  entry,
  search: searchText([
    entry.id, entry.title, entry.flag, entry.summary, entry.mechanism, entry.inputs, entry.outputs, entry.scope,
    categories.find(category => category.id === entry.category)?.name,
    ...(entry.options?.flatMap(({ value, name, detail }) => [value, name, detail]) ?? []),
    ...entry.sources.map(({ path }) => path),
  ].join(" ")),
}));

function labLabel(entry: ProcessEntry) {
  if (!entry.demo) return "Process guide";
  if (["ptp", "cover", "compaction", "albedo"].includes(entry.demo)) return "Fortran samples";
  return "Animated teaching lab";
}

function Pathway({ entry }: { entry: ProcessEntry }) {
  const steps = [
    { name: "Inputs", text: entry.inputs, Icon: ArrowDownToLine },
    { name: "Process", text: entry.mechanism, Icon: Layers3 },
    { name: "Outputs", text: entry.outputs, Icon: ArrowUpRight },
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

  return <section className="pc-pathway" aria-label="Process pathway">
    <div className="pc-pathway-head">
      <h3>Process pathway</h3>
      <button type="button" onClick={() => {
        if (!playing) setActive(0);
        setPlaying(!playing);
      }}>{playing ? <Pause size={14}/> : <Play size={14}/>} {playing ? "Pause pathway" : "Play pathway"}</button>
    </div>
    <div className="pc-steps" role="group" aria-label="Pathway steps">
      {steps.map(({ name, Icon }, index) => <button type="button" key={name} aria-pressed={active === index} onClick={() => {
        setPlaying(false);
        setActive(index);
      }}><Icon size={17}/>{name}{index < 2 && <ArrowRight className="pc-step-arrow" size={13} aria-hidden="true"/>}</button>)}
    </div>
    <p>{steps[active].text}</p>
  </section>;
}

function OptionCompare({ flag, options }: { flag?: string; options: NonNullable<ProcessEntry["options"]> }) {
  const [a, setA] = useState(0);
  const [b, setB] = useState(1);
  const sides = options.length > 1 ? [{ label: "A", index: a, select: setA }, { label: "B", index: b, select: setB }] : [{ label: "A", index: a, select: setA }];
  return <section className="pc-options" aria-label="Model options">
    <h3>{options.length > 1 ? "Compare option principles" : "Model option"}</h3>
    <div className="pc-option-pair">
      {sides.map(({ label, index, select }) => {
        const option = options[index];
        return <div key={label} className="pc-option">
          <label className="pc-scheme">
            <span className={"pc-side pc-side-" + label.toLowerCase()} aria-hidden="true">{label}</span>
            <select aria-label={"Option " + label} value={index} onChange={event => select(Number(event.target.value))}>
              {options.map(({ value, name }, i) => <option key={value} value={i}>{value} · {name}</option>)}
            </select>
          </label>
          {option.detail && <p>{option.detail}</p>}
          {option.status && <p className="pc-condition">{option.status}</p>}
          {flag && <code>{flag} = {option.value}</code>}
        </div>;
      })}
    </div>
  </section>;
}

export default function ProcessCatalog({ selected, onSelect }: { selected: ProcessEntry; onSelect: (id: string) => void }) {
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [query, setQuery] = useState("");
  const [labs, setLabs] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const words = searchText(query).trim().split(/\s+/).filter(Boolean);
  const matched = lookup.filter(({ entry, search }) => (!labs || entry.demo) && words.every(word => search.includes(word)));
  const visible = matched.filter(({ entry }) => category === "all" || category === entry.category);
  const shownCategories = category === "all" ? categories : categories.filter(item => item.id === category);
  const categoryName = categories.find(item => item.id === selected.category)?.name;

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [category, query, labs]);

  function choose(id: string) {
    onSelect(id);
    if (window.matchMedia("(max-width: 700px)").matches) {
      document.getElementById("selected-process")?.scrollIntoView({ block: "start" });
    }
  }

  return <section className="pc-explorer" id="process-catalog" aria-label="Noah-MP process catalog">
    <div className="pc-toolbar">
      <label className="pc-search">
        <Search size={19} aria-hidden="true"/>
        <input type="search" placeholder="Search by process, scheme or switch" aria-label="Search processes, schemes and switches" value={query} onChange={event => setQuery(event.target.value)}/>
      </label>
      <label className="pc-labs"><input type="checkbox" checked={labs} onChange={event => setLabs(event.target.checked)}/> {demoCount} interactive labs</label>
    </div>
    <div className="pc-filters" role="group" aria-label="Filter by category">
      <button type="button" aria-pressed={category === "all"} onClick={() => setCategory("all")}>All processes <span>{matched.length}</span></button>
      {categories.map(({ id, name, Icon }) => <button type="button" key={id} aria-pressed={category === id} onClick={() => setCategory(id)}>
        <Icon size={15} aria-hidden="true"/>{name}<span>{matched.filter(({ entry }) => entry.category === id).length}</span>
      </button>)}
    </div>
    <div className="pc-grid">
      <aside className="pc-directory" aria-label="Process list">
        <header><h2>Processes</h2><p role="status">{visible.length} {visible.length === 1 ? "result" : "results"}</p></header>
        <div className="pc-directory-scroll" ref={listRef}>
          {visible.length === 0 && <div className="pc-empty">
            <p>No processes match these filters.</p>
            <button type="button" onClick={() => { setCategory("all"); setQuery(""); setLabs(false); }}>Clear filters</button>
          </div>}
          {shownCategories.map(({ id, name }) => {
            const entries = visible.filter(({ entry }) => entry.category === id);
            if (!entries.length) return null;
            return <div className="pc-directory-group" key={id}>
              <h3>{name}</h3>
              <ul>{entries.map(({ entry }) => <li key={entry.id}>
                <button type="button" aria-pressed={entry.id === selected.id} onClick={() => choose(entry.id)}>
                  <span><strong>{entry.title}</strong><small>{entry.flag ?? labLabel(entry)}</small></span>
                  {entry.demo ? <Play size={15} aria-hidden="true"/> : <ArrowRight size={15} aria-hidden="true"/>}
                </button>
              </li>)}</ul>
            </div>;
          })}
        </div>
      </aside>
      <article className="pc-detail" id="selected-process" aria-labelledby="selected-process-title">
        <div className="pc-detail-head">
          <div className="pc-detail-context"><span>{categoryName}</span><span>{labLabel(selected)}</span></div>
          <h2 id="selected-process-title">{selected.title}</h2>
          <p>{selected.summary}</p>
          {selected.demo && <a className="pc-lab-link" href="#process-lab"><Play size={15}/> Open interactive lab <ArrowDown size={15}/></a>}
        </div>
        <Pathway key={"pathway-" + selected.id} entry={selected}/>
        {selected.options?.length ? <OptionCompare key={"options-" + selected.id} flag={selected.flag} options={selected.options}/> : null}
        {selected.scope && <p className="pc-scope">{selected.scope}</p>}
        <div className="pc-model-links">
          <BookOpen size={17} aria-hidden="true"/>
          {selected.sources.map(source => <a key={source.path} href={upstreamFile(source.path)} target="_blank" rel="noreferrer">{source.label} <ArrowUpRight size={13} aria-hidden="true"/></a>)}
        </div>
      </article>
    </div>
  </section>;
}
