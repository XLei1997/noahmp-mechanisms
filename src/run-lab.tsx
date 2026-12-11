import { memo, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, CloudRain, Compass, Download, GitCompare, Link2, Pause, Play, RotateCcw } from "lucide-react";
import { Range, Select, fixed } from "./controls";
import { ComparisonLegend, ComparisonPicker, SchemeBadge, comparisonColor, useComparison } from "./comparison";
import CrossEventLab from "./cross-event-lab";
import { isCrossEventHash, readCrossEventHash } from "./cross-event-link";
import { EventCard, EventToolbar } from "./event-controls";
import Plot from "./plot";
import type { DataLine } from "./plot";
import { dateAt, eventPeakTime, rainStats } from "./rainfall";
import type { RainEvent } from "./rainfall";
import { eventFromId, eventIdFromLocation } from "./observed-events";
import { makeExperimentLink, readExperimentHash, runMetrics } from "./run-experiment";
import type { RunMetric } from "./run-experiment";
import { balanceValue, downloadBalanceCsv, downloadCurveCsv, downloadCurvePng } from "./run-exports";
import RunPrinciples from "./run-principles";
import type { RunSnapshot } from "./run-principles";
import { drainHours, runoffStep, scenarios, simulateRunoff } from "./runoff";
import type { Boundary, Conditions, RunFrame } from "./runoff";
import { manualUrl, paperUrl, runSchemes, schemeOptions } from "./schemes";
import { upstreamFile, version } from "./model-baseline";
import type { RunId } from "./schemes";
import Terrain, { colors, defaultCamera } from "./terrain";
import type { Camera, Flow } from "./terrain";

const EventComparison = memo(CrossEventLab);

const flowLabels: Record<Flow,string> = {
  rain: "Rainfall", infiltration: "Infiltration", surface: "Surface runoff", subsurface: "Subsurface runoff", lateral: "Lateral exchange",
};
const flowDescriptions: Record<Flow,string> = {
  rain: "All selected schemes receive the same liquid water input at the surface.",
  infiltration: "Infiltrated water enters the soil and can move between layers. Where the scheme represents an aquifer, drainage from the bottom layer recharges it.",
  surface: "Surface runoff includes water allocated by the scheme and overflow when the surface layer reaches its storage limit. Arrows show flow direction. Rates are expressed as grid-average water depths per hour.",
  subsurface: "The selected scheme determines how water leaves below the surface, for example through free drainage at the base of the soil column or through groundwater discharge.",
  lateral: "The RUN5 teaching boundary allows groundwater exchange with a neighboring cell. Inflow is positive and outflow is negative.",
};
const comparePresets: {name:string;baseline:RunId;alternative:RunId}[] = [
  {name:"Infiltration / water table",baseline:"RUN3",alternative:"RUN1"},
  {name:"Prognostic / equilibrium water table",baseline:"RUN1",alternative:"RUN2"},
  {name:"VIC / Dynamic VIC",baseline:"RUN6",alternative:"RUN8"},
];
const comparisonOptions = schemeOptions.map(scheme=>({id:scheme.id,label:scheme.id+" · "+scheme.name}));

function Scene({index,id,frame,camera,rotate,focus,playing}:{
  index:number;id:RunId;frame:RunFrame;camera:Camera;rotate:(yaw:number,tilt:number)=>void;focus:Flow|null;playing:boolean;
}){
  const scheme=runSchemes[id];
  return <article className="ml-scene">
    <div className="comparison-scheme-title">
      <SchemeBadge index={index}/>
      <strong>{id} · {scheme.name}</strong>
    </div>
    <div className="ml-scene-subtitle">{scheme.family}</div>
    <Terrain frame={frame} camera={camera} onRotate={rotate} focus={focus} playing={playing}
      label={id+" soil column, surface runoff "+fixed(frame.surface)+", infiltration "+fixed(frame.infiltration)+", subsurface runoff "+fixed(frame.subsurface)+" mm/h"}/>
    <div className="ml-scene-metrics">
      {(["surface","infiltration","subsurface"] as const).map(flow=><div key={flow}>
        <span><i style={{background:colors[flow]}}/>{flowLabels[flow]}</span>
        <strong data-testid={id+"-"+flow}>{fixed(frame[flow])}</strong><small> mm/h</small>
      </div>)}
    </div>
    <div className="ml-state-line">
      {frame.depth!=null && <span>Water-table depth <b>{fixed(frame.depth,2)} m</b></span>}
      {frame.area!=null && <span>Saturated area <b>{fixed(frame.area*100,1)}%</b></span>}
      {frame.effectiveInfiltration!=null && <span>{id==="RUN3"?"Effective infiltration capacity":"Philip-type infiltration capacity"} <b>{fixed(frame.effectiveInfiltration)} mm/h</b></span>}
      {frame.depth==null&&frame.area==null&&frame.effectiveInfiltration==null&&<span>Top-layer relative wetness <b>{fixed(frame.water[0]*100,1)}%</b></span>}
      {frame.saturationExcess!=null&&frame.infiltrationExcess!=null&&<span>Saturation excess <b>{fixed(frame.saturationExcess)}</b> + infiltration excess <b>{fixed(frame.infiltrationExcess)} mm/h</b></span>}
      {frame.storageOverflow>=.05&&frame.saturationExcess==null&&<span>Scheme runoff <b>{fixed(frame.partitionRunoff)}</b> + storage overflow <b>{fixed(frame.storageOverflow)} mm/h</b></span>}
      {frame.storageOverflow>=.05&&frame.saturationExcess!=null&&<span>Additional storage overflow <b>{fixed(frame.storageOverflow)} mm/h</b></span>}
      {id==="RUN5"&&<span>Lateral exchange <b>{fixed(frame.lateral)} mm/h</b></span>}
    </div>
  </article>;
}

const budgetFields: {label:string; key:keyof RunFrame["totals"]|"totalRunoff"; difference?:boolean}[] = [
  {label:"Rainfall",key:"rain"},
  {label:"Total runoff",key:"totalRunoff",difference:true},
  {label:"Surface runoff",key:"surface",difference:true},
  {label:"Subsurface runoff",key:"subsurface",difference:true},
  {label:"Storage change",key:"storage",difference:true},
  {label:"Net lateral inflow",key:"lateral",difference:true},
  {label:"Residual",key:"residual"},
];

function signedDifference(value:number) {
  if (Math.abs(value)<.05) return "0.0";
  return (value>0?"+":"−")+fixed(Math.abs(value));
}

function Budget({snapshots,showLateral,filename}: {snapshots:readonly RunSnapshot[];showLateral:boolean;filename:string}){
  const baseline=snapshots[0];
  const fields=budgetFields.filter(field=>field.key!=="lateral" || showLateral);
  return <section className="ml-white-panel ml-budget" aria-label="Cumulative water balance">
    <div className="ml-panel-heading"><div><h3>Cumulative water balance</h3><p>0–{fixed(baseline.frame.time,2)} h · mm</p></div>
      <button className="ml-export-button" type="button" onClick={()=>downloadBalanceCsv(snapshots,fields,filename)}><Download size={15}/> Water balance CSV</button>
    </div>
    <div className="ml-budget-table-wrap" role="region" aria-label="Water balance by scheme" tabIndex={0}>
      <table><thead><tr><th scope="col">Component</th>{snapshots.map(({id},index)=><th scope="col" key={id}><SchemeBadge index={index}/> {id}</th>)}</tr></thead>
        <tbody>{fields.map(({label,key,difference})=><tr key={key}><th scope="row">{label}</th>
          {snapshots.map(({id,frame},index)=>{
            const value=balanceValue(frame,key);
            return <td key={id}>{fixed(value,key==="residual"?3:1)}
              {index>0&&difference&&<> <small className="comparison-delta">({signedDifference(value-balanceValue(baseline.frame,key))})</small></>}
            </td>;
          })}
        </tr>)}</tbody>
      </table>
    </div>
    {snapshots.length>1&&<p className="ml-budget-note">Parentheses show each scheme's difference from the {baseline.id} baseline.</p>}
    <p className="ml-budget-note">Rainfall{showLateral?" + net lateral inflow":""} = surface runoff + subsurface runoff + storage change. Infiltration transfers water within the column. Negative storage change indicates a net loss of initially stored water.</p>
  </section>;
}

function valueAt(frame:RunFrame, metric:RunMetric,cumulative:boolean) {
  const display=cumulative||metric==="Storage change" ? frame.totals : frame;
  if(metric==="Surface runoff")return display.surface;
  if(metric==="Subsurface runoff")return display.subsurface;
  if(metric==="Infiltration")return display.infiltration;
  if(metric==="Storage change")return frame.totals.storage;
  return display.surface+display.subsurface;
}

export default function RunLab({routeHash}: {routeHash: string}){
  const [initialLink] = useState(()=>readExperimentHash(window.location.hash));
  const [crossRoute,setCrossRoute] = useState(()=>({...readCrossEventHash(window.location.hash),revision:0}));
  const initial = initialLink.experiment;
  const shared = crossRoute.comparison;
  const [conditions,setConditions]=useState<Conditions>(initial?.conditions ?? shared?.conditions ?? {...scenarios[0],boundary:"closed"});
  const eventRoute = useRef(eventIdFromLocation());
  const experimentRoute = useRef(window.location.hash);
  const [forcing,setForcing]=useState<RainEvent|null>(()=>initial ? initial.forcing : eventFromId(eventRoute.current));
  const [customRain,setCustomRain]=useState<RainEvent|null>(()=>initial?.forcing?.id==="custom" ? initial.forcing : shared?.customRain ?? null);
  const comparison=useComparison<RunId>(initial?.baseline ?? shared?.baseline ?? "RUN3",initial?.comparisons ?? shared?.comparisons ?? ["RUN1"]);
  const {baseline,comparisons,selected,setGroup}=comparison;
  const [time,setTime]=useState(()=>initial?.time ?? (forcing ? eventPeakTime(forcing) : .75)),[playing,setPlaying]=useState(false),[speed,setSpeed]=useState(1);
  const [camera,setCamera]=useState<Camera>(defaultCamera),[focus,setFocus]=useState<Flow|null>(null);
  const [metric,setMetric]=useState<RunMetric>(initial?.metric ?? "Total runoff"),[cumulative,setCumulative]=useState(initial?.cumulative ?? false);
  const [difference,setDifference]=useState(initial?.difference ?? false);
  const [linkInvalid,setLinkInvalid]=useState(initialLink.invalid);
  const [shareMessage,setShareMessage]=useState(initial ? "Shared experiment loaded." : "");
  const [manualLink,setManualLink]=useState("");
  const [chartMessage,setChartMessage]=useState("");
  const curveCanvas=useRef<HTMLCanvasElement>(null);
  const showDifference=difference&&comparisons.length>0;
  const cumulativeView=cumulative||metric==="Storage change";
  const unit=cumulativeView?"mm":"mm/h";
  const exportPrefix="noah-mp-"+(forcing?.id ?? "uniform-rainfall");
  const simulations=useMemo(()=>[baseline,...comparisons].map(id=>({
    id,frames:simulateRunoff(conditions,id,forcing??undefined),
  })),[conditions,baseline,comparisons,forcing]);
  const baselineFrames=simulations[0].frames;
  const step=runoffStep(forcing??undefined);
  const end=baselineFrames.at(-1)!.time;
  const frameIndex=Math.min(baselineFrames.length-1,Math.max(0,Math.round(time/step)));
  const snapshots:RunSnapshot[]=simulations.map(({id,frames})=>({id,frame:frames[frameIndex]}));
  const currentBaseline=snapshots[0].frame;
  const hasMMF=selected.includes("RUN5");
  const includeLateral=hasMMF&&conditions.boundary!=="closed";
  const activeFocus=focus==="lateral"&&!includeLateral?null:focus;
  const inStorm=currentBaseline.rain>1e-8;
  const eventClock=forcing?dateAt(forcing,currentBaseline.time):null;
  const clock=forcing ? eventClock+" ("+forcing.clockLabel+", end of step)" : "Hour "+fixed(currentBaseline.time,2);
  const stageState=frameIndex===0 ? "Start" : forcing&&frameIndex===baselineFrames.length-1 ? "End of record" : inStorm?"Raining":forcing?"Dry interval":"After rain";
  const activePreset=scenarios.find(s=>s.rain===conditions.rain&&s.wetness===conditions.wetness&&s.duration===conditions.duration&&s.conductivity===conditions.conductivity)?.name;
  const series=useMemo<DataLine[]>(()=>{
    const baselineValues=showDifference?baselineFrames.map(frame=>valueAt(frame,metric,cumulative)):null;
    const times=baselineFrames.map(frame=>frame.time);
    return simulations.map(({id,frames},index)=>({
      label:id,
      color:comparisonColor(index),
      comparison:index,
      xs:times,
      values:frames.map((frame,stepIndex)=>valueAt(frame,metric,cumulative)-(baselineValues?.[stepIndex]??0)),
    }));
  },[simulations,baselineFrames,metric,cumulative,showDifference]);
  const rainSeries=useMemo<DataLine[]>(()=>{
    if(!forcing)return [];
    const interval=forcing.intervalMinutes/60;
    return [{
      label:"Rainfall intensity",color:"#8dc7d4",binHours:interval,
      xs:forcing.amounts.map((_,index)=>index*interval),values:forcing.amounts.map(amount=>amount/interval),
    }];
  },[forcing]);
  useEffect(()=>{
    if(!playing)return;
    let previous=performance.now();
    const timer=window.setInterval(()=>{
      const now=performance.now();
      const increment=Math.min(.12,(now-previous)/1000)*Math.max(.58,end/23)*speed;
      previous=now;
      setTime(t=>Math.min(end,t+increment));
    },50);
    return()=>window.clearInterval(timer);
  },[playing,end,speed]);
  useEffect(()=>{if(time>=end&&playing)setPlaying(false);},[time,end,playing]);
  useEffect(()=>{
    if (!routeHash.startsWith("#experiment=") && !isCrossEventHash(routeHash)) experimentRoute.current = "";
  },[routeHash]);

  function tune(key:keyof Conditions, value:number|Boundary){
    setPlaying(false);
    setConditions(old=>({...old,[key]:value}));
    if(key==="duration"&&!forcing)setTime(t=>Math.min(t,Number(value)+drainHours));
  }
  function scrub(value:number){
    setPlaying(false);
    setTime(Math.max(0,Math.min(end,Math.round(value/step)*step)));
  }
  useEffect(()=>{
    const updateFromHistory = () => {
      const id = eventIdFromLocation();
      const hash = window.location.hash;
      if (isCrossEventHash(hash)) {
        if (hash === experimentRoute.current) return;
        experimentRoute.current = hash;
        eventRoute.current = id;
        const decoded = readCrossEventHash(hash);
        const restored = decoded.comparison;
        setLinkInvalid(false);
        setManualLink("");
        setShareMessage("");
        if (!restored) {
          setCrossRoute(previous => ({...previous,invalid:true}));
          return;
        }
        setPlaying(false);
        setGroup(restored.baseline, restored.comparisons);
        setConditions(restored.conditions);
        if (restored.customRain) {
          setCustomRain(restored.customRain);
          if (forcing?.id === "custom") {
            setForcing(restored.customRain);
            setTime(eventPeakTime(restored.customRain));
          }
        }
        if (!forcing) setTime(value => Math.min(value, restored.conditions.duration + drainHours));
        setCrossRoute(previous => ({...decoded,revision:previous.revision + 1}));
        return;
      }
      setCrossRoute(previous => previous.invalid ? {...previous,invalid:false} : previous);
      if (hash.startsWith("#experiment=")) {
        if (hash === experimentRoute.current) return;
        experimentRoute.current = hash;
        eventRoute.current = id;
        const decoded = readExperimentHash(hash);
        setLinkInvalid(decoded.invalid);
        setManualLink("");
        const experiment = decoded.experiment;
        if (!experiment) {
          setShareMessage("");
          return;
        }
        setPlaying(false);
        setGroup(experiment.baseline, experiment.comparisons);
        setConditions(experiment.conditions);
        setForcing(experiment.forcing);
        if (experiment.forcing?.id === "custom") setCustomRain(experiment.forcing);
        setTime(experiment.time);
        setMetric(experiment.metric);
        setCumulative(experiment.cumulative);
        setDifference(experiment.difference);
        setShareMessage("Shared experiment loaded.");
        setChartMessage("");
        return;
      }
      experimentRoute.current = "";
      setLinkInvalid(false);
      if (id === eventRoute.current) return;
      const event = eventFromId(id);
      eventRoute.current = id;
      setPlaying(false);
      setForcing(event);
      setTime(event ? eventPeakTime(event) : Math.min(.75, conditions.duration));
    };
    window.addEventListener("popstate", updateFromHistory);
    window.addEventListener("hashchange", updateFromHistory);
    return ()=>{
      window.removeEventListener("popstate", updateFromHistory);
      window.removeEventListener("hashchange", updateFromHistory);
    };
  },[conditions.duration,forcing,setGroup]);

  function selectForcing(event: RainEvent|null){
    setPlaying(false);
    setForcing(event);
    setTime(event?eventPeakTime(event):Math.min(.75,conditions.duration));
    setManualLink("");
    setShareMessage("");
    setLinkInvalid(false);
    const url = new URL(window.location.href);
    const hadCrossEvent = isCrossEventHash(url.hash);
    const hadSharedSetup = url.hash.startsWith("#experiment=") || hadCrossEvent;
    if (hadSharedSetup) {
      url.hash = hadCrossEvent ? "run-cross-events" : "process-lab";
      experimentRoute.current = "";
    }
    if (hadCrossEvent) setCrossRoute(previous => ({...previous,invalid:false}));
    if (event?.id !== "custom") {
      const id = event?.id ?? "demo";
      url.searchParams.set("event", id);
      eventRoute.current = id;
      window.history.replaceState(window.history.state, "", url);
    } else if (hadSharedSetup) {
      window.history.replaceState(window.history.state, "", url);
    }
  }
  function importForcing(event:RainEvent){
    setCustomRain(event);
    selectForcing(event);
  }
  function togglePlayback(){
    if(playing){setPlaying(false);return;}
    if(time>=end)setTime(0);
    setPlaying(true);
  }
  function rotate(x:number,y:number){
    setCamera(old=>({yaw:Math.min(1.06,Math.max(-1.06,old.yaw+x)),tilt:Math.min(.82,Math.max(.34,old.tilt+y))}));
  }

  async function copyExperiment() {
    setPlaying(false);
    setManualLink("");
    setShareMessage("");
    try {
      const link = makeExperimentLink({
        baseline, comparisons, forcing, conditions, time:currentBaseline.time, metric, cumulative, difference:showDifference,
      },window.location.href);
      setManualLink(link);
      try {
        await navigator.clipboard.writeText(link);
        setShareMessage(link.length > 8000 ? "Experiment link copied. This link contains the imported rainfall record and may be long." : "Experiment link copied.");
      } catch {
        setShareMessage("Select and copy this experiment link.");
      }
    } catch {
      setShareMessage("The current experiment could not be saved as a link.");
    }
  }

  async function exportChart() {
    const canvas = curveCanvas.current;
    if (!canvas) return;
    const label = (forcing?.title ?? "Uniform rainfall") + " | " + metric
      + " (" + unit + ")" + (showDifference ? " · difference from " + baseline : "");
    try {
      await downloadCurvePng(canvas,label,series,exportPrefix+"-curve.png");
      setChartMessage("");
    } catch {
      setChartMessage("The chart image could not be generated. The time-series CSV is available below.");
    }
  }

  return <section className="ml-run" aria-label="Runoff and groundwater">
    <EventToolbar event={forcing} custom={customRain} onSelect={selectForcing} onImport={importForcing} onPrinciples={()=>setPlaying(false)}/>
    {forcing&&<EventCard event={forcing} onTime={scrub}/>}
    <ComparisonPicker options={comparisonOptions} comparison={comparison}/>
    <div className="ml-share-row">
      <button type="button" className="ml-export-button" onClick={()=>void copyExperiment()}><Link2 size={16}/> Copy experiment link</button>
      {!shareMessage && forcing?.id==="custom" && <p>Imported rainfall values and the event name are included in the link.</p>}
      {shareMessage && <p role="status">{shareMessage}</p>}
      {linkInvalid && <p role="alert">This experiment link could not be restored. Check that you have the complete link.</p>}
      {manualLink && <textarea rows={2} readOnly aria-label="Experiment link" value={manualLink} onFocus={event=>event.currentTarget.select()}/>}
    </div>
    <div className="ml-quick-compare"><GitCompare size={17}/><span>Preset comparisons</span>{comparePresets.map(preset=><button key={preset.name} type="button"
      aria-pressed={baseline===preset.baseline&&comparisons.length===1&&comparisons[0]===preset.alternative}
      onClick={()=>comparison.setGroup(preset.baseline,[preset.alternative])}>{preset.name}</button>)}
      <nav className="comparison-quick-links" aria-label="Runoff results">
        <a className="ml-quick-principles" href="#run-cross-events" onClick={()=>setPlaying(false)}>Compare events</a>
        <a className="ml-quick-principles" href="#run-results" onClick={()=>setPlaying(false)}>View charts</a>
        <a className="ml-quick-principles" href="#run-principles" onClick={()=>setPlaying(false)}><BookOpen size={15}/>View process contributions</a>
      </nav>
    </div>
    <div className="ml-main-grid">
      <section className="ml-white-panel ml-control" aria-label="Shared conditions">
        <div className="ml-panel-heading"><h2>Shared conditions</h2></div>
        {!forcing&&<><div className="ml-presets" aria-label="Rainfall and soil scenarios">
          {scenarios.map(s=><button type="button" key={s.name} aria-pressed={activePreset===s.name} onClick={()=>{
            setPlaying(false);
            setTime(Math.min(.75,s.duration));
            setConditions(({boundary})=>({rain:s.rain,duration:s.duration,wetness:s.wetness,conductivity:s.conductivity,boundary}));
          }}>{s.name}</button>)}
        </div>
        <Range label="Rainfall intensity" min={1} max={70} step={1} value={conditions.rain} unit="mm/h" onChange={v=>tune("rain",v)}/>
        <Range label="Rainfall duration" min={.5} max={6} step={.25} value={conditions.duration} unit="h" onChange={v=>tune("duration",v)}/></>}
        <Range label="Initial soil wetness" min={15} max={96} step={1} value={conditions.wetness} unit="%" onChange={v=>tune("wetness",v)}/>
        <Range label="Saturated hydraulic conductivity" min={4} max={36} step={1} value={conditions.conductivity} unit="mm/h" onChange={v=>tune("conductivity",v)}/>
        <div className="ml-rain-total"><CloudRain size={20}/><span>Total rainfall</span><strong>{fixed(forcing?rainStats(forcing).total:conditions.rain*conditions.duration,1)} <small>mm</small></strong></div>
        {forcing&&<p className="ml-control-note ml-event-initial">All selected schemes use the same rainfall record. Adjust the assumed soil wetness and conductivity to explore sensitivity.</p>}
        {hasMMF&&<div className="ml-boundary">
          <Select label="RUN5 neighboring aquifer">
            <select value={conditions.boundary} onChange={event=>tune("boundary",event.target.value as Boundary)}>
              <option value="closed">No lateral exchange</option><option value="higher">Higher neighboring head</option><option value="lower">Lower neighboring head</option>
            </select>
          </Select>
          <p className="ml-control-note">Lateral exchange uses an illustrative boundary. The full MMF calculation depends on the host model and its forcing.</p>
        </div>}
      </section>
      <section id="run-stage" className="ml-stage" aria-label="Synchronized soil column comparison">
        <div className="ml-stage-header">
          <div className="ml-stage-title"><Compass size={19}/><span>Teaching soil columns</span><small>Drag to rotate</small></div>
          <div className="ml-stage-tools" aria-label="View controls">
            <button type="button" aria-label="Rotate left" title="Rotate left" onClick={()=>rotate(-.2,0)}><ChevronLeft size={17}/></button>
            <button type="button" aria-label="Rotate right" title="Rotate right" onClick={()=>rotate(.2,0)}><ChevronRight size={17}/></button>
            <button type="button" aria-label="Reset view" title="Reset view" onClick={()=>setCamera(defaultCamera)}><RotateCcw size={15}/></button>
          </div>
          <div className={"ml-stage-status"+(inStorm?" ml-in-storm":"")}><span/>{stageState}</div>
        </div>
        <div className="ml-timeline comparison-timeline">
          <div className="ml-play-controls">
            <button className="ml-play" type="button" onClick={togglePlayback}>{playing?<Pause size={16} fill="currentColor"/>:<Play size={16} fill="currentColor"/>}{playing?"Pause":time>=end?"Replay":"Play"}</button>
            <button className="ml-rewind" type="button" aria-label="Back to the start" title="Back to the start" onClick={()=>scrub(0)}><RotateCcw size={17}/></button>
          </div>
          <div className="ml-scrubber">
            <input type="range" min={0} max={baselineFrames.length-1} step={1} value={frameIndex} aria-label="Simulation time"
              aria-valuetext={clock} onChange={event=>scrub(Number(event.target.value)*step)}/>
            <div className="ml-time-labels"><span>0 h</span><span>{forcing?"Rainfall record":conditions.duration+" h of rain"}</span><span>{fixed(end,2)} h</span></div>
          </div>
          <output className="ml-clock" aria-label="Elapsed time" aria-live="off">{fixed(currentBaseline.time,2)} <small>h</small></output>
          <select className="ml-speed" aria-label="Playback speed" value={speed} onChange={event=>setSpeed(Number(event.target.value))}>
            <option value={.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option>
          </select>
        </div>
        {forcing&&<div className="ml-event-clock"><time>{eventClock}</time><span>{forcing.clockLabel} · {frameIndex===0?"Start of rainfall record":<>Rainfall intensity <b>{fixed(currentBaseline.rain,2)} mm/h</b></>}</span></div>}
        <div className="ml-flow-legend" aria-label="Flux legend">
          {(Object.keys(flowLabels) as Flow[]).filter(flow=>flow!=="lateral"||includeLateral).map(flow=><button type="button" key={flow}
            aria-pressed={activeFocus===flow} onClick={()=>setFocus(old=>old===flow?null:flow)}>
            <i style={{background:colors[flow]}}/>{flowLabels[flow]}</button>)}
        </div>
        {activeFocus&&<p className="ml-stage-note">{flowDescriptions[activeFocus]}</p>}
        <div className="ml-scenes comparison-scenes" data-count={selected.length}>
          {snapshots.map(({id,frame},index)=><Scene key={id} index={index} id={id} frame={frame}
            camera={camera} rotate={rotate} focus={activeFocus} playing={playing}/>)}
        </div>
      </section>
    </div>
    <section id="run-results" className="ml-results-grid" aria-label="Time series and water balance" data-count={selected.length}>
      <div className="ml-white-panel ml-chart-panel">
        <div className="ml-panel-heading">
          <div><h3>Flux and storage over time</h3><p>{showDifference
            ? "Each line shows the scheme value minus the "+baseline+" baseline at the same time."
            : "Select a point on the chart to inspect the soil columns at that time."}</p></div>
          <select aria-label="Chart variable" value={metric} onChange={event=>setMetric(event.target.value as RunMetric)}>
            {runMetrics.map(value=><option key={value}>{value}</option>)}
          </select>
        </div>
        <div className="ml-chart-controls">
          <ComparisonLegend items={series.map((line,index)=>({index,label:line.label}))}/>
          {metric!=="Storage change"&&<div className="ml-toggle"><button type="button" aria-pressed={!cumulative} onClick={()=>setCumulative(false)}>Rate</button>
            <button type="button" aria-pressed={cumulative} onClick={()=>setCumulative(true)}>Cumulative</button></div>}
        </div>
        {comparisons.length>0&&<label className="ml-check">
          <input type="checkbox" checked={showDifference} onChange={event=>setDifference(event.target.checked)}/>
          Show differences from baseline
        </label>}
        {forcing&&<div className="ml-event-hyetograph"><h4>Shared rainfall input</h4><Plot series={rainSeries} minX={0} maxX={end} unit="mm/h" xUnit="Elapsed time (h)"
          cursor={currentBaseline.time} onScrub={scrub} label="Rainfall intensity by interval with the selected time highlighted"/></div>}
        <Plot exportCanvas={curveCanvas} series={series} minX={0} maxX={end} rainEnd={forcing?undefined:conditions.duration} unit={unit}
          xUnit="Time (h)" cursor={currentBaseline.time} onScrub={scrub}
          label={metric+(showDifference?" difference from "+baseline:" for "+selected.join(", "))}/>
        <div className="ml-curve-exports">
          <button className="ml-export-button" type="button" onClick={()=>void exportChart()}><Download size={15}/> Chart PNG</button>
          <button className="ml-export-button" type="button" onClick={()=>downloadCurveCsv(series,{metric,mode:cumulativeView?"cumulative":"rate",unit,forcing,difference:showDifference},exportPrefix+"-time-series.csv")}><Download size={15}/> Time-series CSV</button>
        </div>
        {chartMessage && <p className="ml-export-error" role="alert">{chartMessage}</p>}
      </div>
      <Budget snapshots={snapshots} showLateral={includeLateral} filename={exportPrefix+"-water-balance.csv"}/>
    </section>
    <RunPrinciples snapshots={snapshots} boundary={conditions.boundary} clock={clock}
      onFocus={flow=>{setFocus(flow);setPlaying(false);}}/>
    <EventComparison key={crossRoute.revision} baseline={baseline} comparisons={comparisons} conditions={conditions}
      customRain={customRain} restored={shared} restoreInvalid={crossRoute.invalid}/>
    <details className="ml-method ml-white-panel">
      <summary>Calculation notes and references</summary>
      <p>All selected schemes share the liquid input, initial soil wetness and saturated hydraulic conductivity. Initial wetness is expressed as a fraction of saturated water content. The time step is {fixed(step*60,2)} minutes.{" "}{forcing?"Rainfall is spread uniformly within each recorded interval. The simulation ends with the record.":"The simulation continues for "+drainHours+" hours after the rain stops."} Each scheme partitions the incoming water. Water beyond the surface layer's storage and downward transfer capacity is tracked as overflow.</p>
      <p>The demo pairs surface and subsurface schemes with the same number. Noah-MP {version} configures these through <code>OptRunoffSurface</code> and <code>OptRunoffSubsurface</code>. The diagrams represent processes within a grid cell. The calculations use a simplified four-layer soil column and aquifer. This setup omits evapotranspiration, frozen soil, canopy interception and channel routing.</p>
      <p>Simplified relationships determine water-table depth, fluxes between layers and RUN5 lateral exchange. RUN8 illustrates infiltration excess with a Philip-type infiltration capacity. The full Dynamic VIC scheme also couples subgrid storage and infiltration capacity distributions.</p>
      <div className="ml-sources">
        <a href={manualUrl+"#page=145"} target="_blank" rel="noreferrer">Noah-MP v5.0 technical note · Soil hydrology</a>
        <a href={paperUrl} target="_blank" rel="noreferrer">Model description (He et al., 2023)</a>
        <a href={upstreamFile("src/SoilWaterMainMod.F90")} target="_blank" rel="noreferrer">{version} · Runoff scheme dispatch</a>
      </div>
    </details>
  </section>;
}
