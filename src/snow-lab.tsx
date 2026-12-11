import { useEffect, useMemo, useState } from "react";
import { BookOpen, Layers3, Pause, Play, RotateCcw, Snowflake, Sun } from "lucide-react";
import { Range, Select, fixed } from "./controls";
import { ComparisonLegend, ComparisonPicker, SchemeBadge, comparisonColor, useComparison } from "./comparison";
import { releaseUrl, revision, snowReferences, upstreamFile, version } from "./model-baseline";
import Plot from "./plot";
import SnowVisual from "./snow-visual";
import samples from "./snow-samples.json";

export type SnowProcess = "cover" | "compaction" | "albedo";
const sampledOptions = [0, 1] as const;
type Option = typeof sampledOptions[number];
type Metric = [label: string, value: number, unit: string];

const configs = {
  cover: {
    icon: Snowflake, name: "Ground snow cover", flag: "OptSnowCoverGround",
    title: "How much of the ground is covered by snow?",
    intro: "Compare the snow-covered area for the same snow depth and density at three grid spacings.",
    note: "The example uses the MODIS grassland parameters. Snow cover describes the fraction of the ground beneath any canopy.",
    x: "Snow depth", unit: "cm", y: "Snow-covered ground", yUnit: "%", initial: 12, limit: 60, play: "Sweep depth",
    schemes: [
      { name: "Niu and Yang 2007", file: "SnowCoverGroundNiu07Mod.F90", description: "Uses snow depth, bulk density and a vegetation-dependent melt factor. With these inputs fixed, changing grid spacing leaves this curve unchanged." },
      { name: "Scale-aware (AR25)", file: "SnowCoverGroundAR25Mod.F90", description: "Uses the same family of snow-cover relationships with grid-spacing-dependent parameters. Compare 1 km and 30 km to see how aggregation changes the estimated snow-covered area." },
    ],
  },
  compaction: {
    icon: Layers3, name: "Snowpack compaction", flag: "OptSnowCompaction",
    title: "How quickly does a dry snowpack settle?",
    intro: "Start with the same two snow layers. Compare how their thickness and density evolve under their own weight.",
    note: "The upper layer contains 30 mm of snow water equivalent and the lower layer 60 mm. The example holds temperature and pressure fixed and excludes snowfall, melt and liquid-water effects.",
    x: "Elapsed time", unit: "h", y: "Snowpack depth", yUnit: "cm", initial: 24, limit: 48, play: "Play",
    schemes: [
      { name: "Anderson", file: "SnowpackCompactionMod.F90", description: "Settling combines rearrangement of the snow structure with compression from overburden. The routine has a liquid-water contribution, which is zero in this dry-snow example." },
      { name: "Abolafia-Rosenzweig et al. (AR24)", file: "SnowpackCompactionAR24Mod.F90", description: "The updated compaction formulation uses air pressure and air temperature in the overburden viscosity terms. Try different pressures and check how snowpack depth changes." },
    ],
  },
  albedo: {
    icon: Sun, name: "Snow albedo", flag: "OptSnowAlbedo",
    title: "How much sunlight does aging snow reflect?",
    intro: "Follow snow albedo as the snow ages. Add a small snowfall at hour 24 to see how the schemes refresh the surface.",
    note: "The example holds snow surface temperature constant. Select a shortwave band and illumination type to compare the fraction of incident light reflected by snow.",
    x: "Elapsed time", unit: "h", y: "Snow albedo", yUnit: "%", initial: 36, limit: 72, play: "Play",
    schemes: [
      { name: "BATS", file: "SnowAlbedoBatsMod.F90", description: "Tracks a temperature-dependent snow age. Visible and near-infrared albedos can differ, and the direct component can increase under low sun." },
      { name: "CLASS", file: "SnowAlbedoClassMod.F90", description: "Relaxes a single broadband albedo toward a lower value as the snow ages and increases it after snowfall. The sampled routine assigns that value to both bands and illumination types." },
    ],
  },
} as const;

const bands = ["Diffuse visible", "Diffuse near-infrared", "Direct visible", "Direct near-infrared"];
const coverCases: Record<string, number[][]> = samples.cover;
const compactionCases: Record<string, number[][][]> = samples.compaction;
const albedoCases: Record<string, number[][][]> = samples.albedo;

function Numbers({label,values,value,unit,onChange}: {
  label:string; values:readonly number[]; value:number; unit:string; onChange:(number:number)=>void;
}) {
  return <Select label={label}><select value={value} onChange={e=>onChange(Number(e.target.value))}>
    {values.map(n=><option value={n} key={n}>{n} {unit}</option>)}
  </select></Select>;
}

export default function SnowLab({kind}:{kind:SnowProcess}) {
  const config = configs[kind];
  const [cursor,setCursor] = useState<number>(config.initial);
  const [playing,setPlaying] = useState(false);
  const comparison = useComparison<Option>(0,[1]);
  const [density,setDensity] = useState(kind==="compaction"?120:250);
  const [spacing,setSpacing] = useState(10);
  const [temperature,setTemperature] = useState(-8);
  const [pressure,setPressure] = useState(825);
  const [angle,setAngle] = useState(70);
  const [fresh,setFresh] = useState(false);
  const [band,setBand] = useState(2);
  const Icon = config.icon;
  const schemeOptions = sampledOptions.map(id=>({id,label:`${id+1} · ${config.schemes[id].name}`}));

  useEffect(()=>{
    const id = "process-principles-"+kind;
    if (window.location.hash==="#"+id) document.getElementById(id)?.scrollIntoView();
  },[kind]);

  useEffect(()=>{
    if (!playing) return;
    if (cursor >= config.limit) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(()=>setCursor(cursor+1),130);
    return ()=>window.clearTimeout(timer);
  },[config.limit,cursor,playing]);

  const xs = useMemo(()=>Array.from({length:config.limit+1},(_,i)=>i),[config.limit]);
  const cover = coverCases[density+":"+spacing];
  const compaction = compactionCases[density+":"+temperature+":"+pressure];
  const albedo = albedoCases[temperature+":"+angle+":"+Number(fresh)];
  const selected = comparison.selected.map((option,index)=>{
    let values: number[], metrics: Metric[];
    let caption: string, scene: Parameters<typeof SnowVisual>[0]["scene"];
    if (kind==="cover") {
      values = cover.map(row=>row[option]*100);
      const fraction = cover[cursor][option];
      const swe = cursor*density/100;
      metrics = [["Snow-covered ground", values[cursor], "%"], ["Exposed ground", 100-values[cursor], "%"], ["Snow water equivalent", swe, "mm"]];
      caption = `At ${cursor} cm depth, snow covers ${fixed(values[cursor])}% of the ground.`;
      scene = {kind, fraction, depth:cursor};
    } else if (kind==="compaction") {
      const layers = compaction[option];
      values = layers.map(([top,bottom])=>top+bottom);
      const [top,bottom] = layers[cursor];
      const depth = values[cursor];
      metrics = [["Snowpack depth", depth, "cm"], ["Bulk density", 9000/depth, "kg/m³"], ["Settlement", values[0]-depth, "cm"]];
      caption = `The upper and lower layers are ${fixed(top)} and ${fixed(bottom)} cm thick at hour ${cursor}. The snow water equivalent is 90 mm.`;
      scene = {kind, top, bottom, initialDepth:values[0]};
    } else {
      values = albedo[option].map(row=>row[band]*100);
      const reflectance = albedo[option][cursor][band];
      metrics = [["Reflected fraction", 100*reflectance, "%"], ["Unreflected fraction", 100*(1-reflectance), "%"]];
      caption = `${fixed(100*reflectance)}% of the selected incident shortwave component is reflected at hour ${cursor}.`;
      scene = {kind, reflectance, angle, direct:band>=2, flurries:fresh && cursor>=24 && cursor<=26};
    }
    return { index, option, metrics, caption, scene, line: {xs,values,color:comparisonColor(index),label:config.schemes[option].name,comparison:index} };
  });
  const seek = (n:number) => {
    setPlaying(false);
    setCursor(Math.round(n));
  };
  const play = () => {
    if (!playing && cursor>=config.limit) setCursor(0);
    setPlaying(!playing);
  };
  const source = kind==="albedo" ? snowReferences.snicar : snowReferences[kind];
  const alternate = selected[1];
  const contrast = alternate ? alternate.line.values[cursor]-selected[0].line.values[cursor] : undefined;
  return <section className="ml-other ml-snow" id={"process-"+kind}>
    <div className="ml-section-heading">
      <div>
        <h2>{config.title}</h2>
        <p>{config.intro}</p>
      </div>
      <a className="ml-principles-entry" href={"#process-principles-"+kind}><BookOpen size={16}/>View principles</a>
    </div>
    <ComparisonPicker options={schemeOptions} comparison={comparison}/>
    <div className="ml-main-grid">
      <section className="ml-control ml-white-panel" aria-label="Shared snow inputs">
        <div className="ml-panel-heading"><h3>Shared inputs</h3><code>{config.flag}</code></div>
        <Range label={config.x} value={cursor} min={0} max={config.limit} step={1} unit={config.unit} onChange={seek}/>
        {kind==="cover"&&<>
          <Numbers label="Bulk snow density" value={density} values={[100,250,400]} unit="kg/m³" onChange={setDensity}/>
          <Numbers label="Grid spacing" value={spacing} values={[1,10,30]} unit="km" onChange={setSpacing}/>
        </>}
        {kind==="compaction"&&<>
          <Numbers label="Initial bulk density" value={density} values={[120,240,360]} unit="kg/m³" onChange={setDensity}/>
          <Numbers label="Air and snow temperature" value={temperature} values={[-15,-8,-2]} unit="°C" onChange={setTemperature}/>
          <Numbers label="Air pressure" value={pressure} values={[780,825,1000]} unit="hPa" onChange={setPressure}/>
        </>}
        {kind==="albedo"&&<>
          <Numbers label="Snow surface temperature" value={temperature} values={[-15,-8,-1]} unit="°C" onChange={setTemperature}/>
          <Numbers label="Solar zenith angle" value={angle} values={[20,45,70]} unit="°" onChange={setAngle}/>
          <Select label="Shortwave component"><select value={band} onChange={e=>setBand(Number(e.target.value))}>
            {bands.map((name,i)=><option key={name} value={i}>{name}</option>)}
          </select></Select>
          <label className="ml-check"><input type="checkbox" checked={fresh} onChange={e=>setFresh(e.target.checked)}/>Add 1 mm SWE of snowfall at hour 24</label>
        </>}
        <p className="ml-control-note">
          {config.note}
          {kind==="albedo"&&<> SNICAR results remain unconfirmed for these inputs. <a href="#selected-process">View option 3 in the catalog.</a></>}
        </p>
      </section>
      <div className="ml-stage" aria-label={config.name+" comparison"}>
        <div className="ml-stage-header">
          <div className="ml-stage-title"><Icon size={17}/>{config.name}</div>
          <a className="ml-stage-status ml-model-source" href={releaseUrl} target="_blank" rel="noreferrer">{version} Fortran output</a>
        </div>
        <div className="ml-scenes comparison-scenes" data-count={selected.length}>
          {selected.map(({index,option,metrics,scene,caption})=><article className="ml-scene ml-process-scene" key={option}>
            <div className="comparison-scheme-title">
              <SchemeBadge index={index}/>
              <strong>{option+1} · {config.schemes[option].name}</strong>
            </div>
            <SnowVisual scene={scene} playing={playing} label={config.schemes[option].name+". "+caption}/>
            <div className={"ml-process-metrics"+(kind==="albedo"?" ml-two-metrics":"")}>
              {metrics.map(([label,value,unit])=><div key={label}><span>{label}</span><strong>{fixed(value)}</strong><small> {unit}</small></div>)}
            </div>
          </article>)}
        </div>
        <div className="ml-timeline">
          <div className="ml-play-controls">
            <button type="button" className="ml-play" onClick={play}>
              {playing?<Pause size={15}/>:<Play size={15}/>} {playing?"Pause":config.play}
            </button>
            <button type="button" className="ml-rewind" aria-label="Go to start" title="Go to start" onClick={()=>seek(0)}><RotateCcw size={15}/></button>
          </div>
          <div className="ml-scrubber">
            <input type="range" min={0} max={config.limit} step={1} value={cursor} aria-label={config.x+" timeline"} aria-valuetext={cursor+" "+config.unit} onChange={e=>seek(Number(e.target.value))}/>
            <div className="ml-time-labels"><span>0 {config.unit}</span><span>{config.limit} {config.unit}</span></div>
          </div>
          <span className="ml-clock">{cursor} <small>{config.unit}</small></span>
        </div>
      </div>
    </div>
    <div className="ml-white-panel ml-process-chart">
      <div className="ml-panel-heading">
        <div><h3>{config.y}</h3><p>Select a point on the chart or use the slider to examine a sample.</p></div>
        {alternate&&contrast!==undefined&&<span className="ml-snow-delta" title={alternate.line.label+" − "+selected[0].line.label}>
          Difference from baseline <b>{contrast >= .05 ? "+" : ""}{fixed(contrast)} {config.yUnit==="%"?"pp":config.yUnit}</b>
        </span>}
      </div>
      <ComparisonLegend items={selected.map(({index,line})=>({index,label:line.label}))}/>
      <Plot series={selected.map(item=>item.line)} minX={0} maxX={config.limit} cursor={cursor} unit={config.yUnit} xUnit={config.x+" ("+config.unit+")"}
        maxY={config.yUnit==="%"?100:undefined} onScrub={seek} label={config.y+" by "+config.x.toLowerCase()+" for "+selected.map(({line})=>line.label).join(" and ")}/>
    </div>
    <section id={"process-principles-"+kind} className="ml-diagnosis" aria-labelledby={"snow-principles-"+kind}>
      <div className="ml-diagnosis-heading">
        <div><p className="ml-kicker"><BookOpen size={16}/>Scheme principles</p><h2 id={"snow-principles-"+kind}>{alternate?"What controls the difference?":"What controls the baseline response?"}</h2></div>
        <a className="ml-subtle-link" href={kind==="albedo"?upstreamFile("src/SurfaceAlbedoMod.F90"):source.url} target="_blank" rel="noreferrer">Model reference</a>
      </div>
      <div className="ml-mechanism-grid comparison-cards" data-count={selected.length}>
        {selected.map(({index,option,caption})=>{
          const scheme = config.schemes[option];
          return <article className="ml-white-panel ml-diagnosis-card ml-process-principle" key={option}>
            <h3><SchemeBadge index={index}/>{scheme.name}</h3>
            <p className="ml-process-contribution">{caption}</p>
            <p>{scheme.description}</p>
            <div className="ml-sources"><a href={upstreamFile("src/"+scheme.file)} target="_blank" rel="noreferrer">{scheme.file}</a></div>
          </article>;
        })}
      </div>
      <details className="ml-method ml-white-panel">
        <summary>Experiment setup and sources</summary>
        <p>Each point comes from running the selected Fortran routines from Noah-MP {version} (<code>{revision.slice(0,10)}</code>) with the inputs shown. The scene uses illustrative terrain and geometry. These controlled cases isolate the selected process from the coupled land-surface energy and water budgets.</p>
        {kind==="cover"&&<p>Ground parameters follow MODIS grassland (category 10), with MFSNO = 2 and SCFFAC = 0.020 m. Snow density is held fixed along each depth sweep.</p>}
        {kind==="compaction"&&<p>The experiment uses 15-minute model steps and displays hourly samples. Both layers start with the same density. The fixed initial water mass lets the depth change isolate settling.</p>}
        {kind==="albedo"&&<p>Both examples use one-hour model steps. Option 3, SNICAR, uses a separate spectral calculation and additional snow and aerosol inputs. Results for this option are unconfirmed for the cases shown here.</p>}
        <div className="ml-sources">
          <a href={source.url} target="_blank" rel="noreferrer">{source.label}{kind==="albedo"?" (SNICAR)":""}</a>
          <a href={upstreamFile("parameters/NoahmpTable.TBL")} target="_blank" rel="noreferrer">Parameter table</a>
          <a href="https://github.com/XLei1997/noahmp-mechanisms/tree/main/scripts" target="_blank" rel="noreferrer">Reproduce these samples</a>
        </div>
      </details>
    </section>
  </section>;
}
