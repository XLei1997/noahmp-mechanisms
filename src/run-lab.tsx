import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, CloudRain, Compass, Droplets, GitCompare, Pause, Play, RotateCcw } from "lucide-react";
import { Range, SchemeMark, Select, fixed } from "./controls";
import { EventCard, EventToolbar } from "./event-controls";
import Plot from "./plot";
import type { DataLine } from "./plot";
import { dateAt, eventPeakTime, rainStats } from "./rainfall";
import type { RainEvent } from "./rainfall";
import { eventFromId, eventIdFromLocation } from "./observed-events";
import RunPrinciples from "./run-principles";
import { drainHours, runoffStep, scenarios, simulateRunoff } from "./runoff";
import type { Boundary, Conditions, RunFrame } from "./runoff";
import { manualUrl, paperUrl, runSchemes, schemeOptions } from "./schemes";
import { upstreamFile, version } from "./model-baseline";
import type { RunId } from "./schemes";
import Terrain, { colors, defaultCamera } from "./terrain";
import type { Camera, Flow } from "./terrain";

const flowLabels: Record<Flow,string> = {
  rain: "Rainfall", infiltration: "Infiltration", surface: "Surface runoff", subsurface: "Subsurface runoff", lateral: "Lateral exchange",
};
const flowDescriptions: Record<Flow,string> = {
  rain: "Both schemes receive the same liquid water input at the surface.",
  infiltration: "Infiltrated water enters the soil and can move between layers. Where the scheme represents an aquifer, drainage from the bottom layer recharges it.",
  surface: "Surface runoff includes water allocated by the scheme and overflow when the surface layer reaches its storage limit. Arrows show flow direction. Rates are expressed as grid-average water depths per hour.",
  subsurface: "The selected scheme determines how water leaves below the surface, for example through free drainage at the base of the soil column or through groundwater discharge.",
  lateral: "The RUN5 teaching boundary allows groundwater exchange with a neighboring cell. Inflow is positive and outflow is negative.",
};
const comparePresets: {name:string;a:RunId;b:RunId}[] = [
  {name:"Infiltration / water table",a:"RUN3",b:"RUN1"},
  {name:"Prognostic / equilibrium water table",a:"RUN1",b:"RUN2"},
  {name:"VIC / Dynamic VIC",a:"RUN6",b:"RUN8"},
];
const metrics = ["Total runoff","Surface runoff","Subsurface runoff","Infiltration","Storage change"] as const;
type Metric = typeof metrics[number];
const plotColors = ["#087e69","#ae621b"];

function Scene({side,id,onSelect,frame,camera,rotate,focus,playing}:{
  side:"A"|"B";id:RunId;onSelect:(id:RunId)=>void;frame:RunFrame;camera:Camera;rotate:(yaw:number,tilt:number)=>void;focus:Flow|null;playing:boolean;
}){
  const scheme=runSchemes[id];
  return <article className="ml-scene">
    <div className="ml-scheme-select"><SchemeMark side={side}/>
      <select aria-label={"Scheme "+side} value={id} onChange={event=>onSelect(event.target.value as RunId)}>
        {schemeOptions.map(s=><option key={s.id} value={s.id}>{s.id} · {s.name}</option>)}
      </select>
    </div>
    <div className="ml-scene-subtitle">{scheme.family}</div>
    <Terrain frame={frame} camera={camera} onRotate={rotate} focus={focus} playing={playing}
      label={id+" soil column, surface runoff "+fixed(frame.surface)+", infiltration "+fixed(frame.infiltration)+", subsurface runoff "+fixed(frame.subsurface)+" mm/h"}/>
    <div className="ml-scene-metrics">
      {(["surface","infiltration","subsurface"] as const).map(flow=><div key={flow}>
        <span><i style={{background:colors[flow]}}/>{flowLabels[flow]}</span>
        <strong data-testid={side+"-"+flow}>{fixed(frame[flow])}</strong><small> mm/h</small>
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

function Budget({a,b,ids,showLateral}: {a:RunFrame;b:RunFrame;ids:[RunId,RunId];showLateral:boolean}){
  const fields=[
    ["Rainfall","rain"],
    ["Surface runoff","surface"],
    ["Subsurface runoff","subsurface"],
    ["Storage change","storage"],
    ...(showLateral?[["Net lateral inflow","lateral"]]:[]),
    ["Residual","residual"],
  ] as [string,keyof RunFrame["totals"]][];
  return <section className="ml-white-panel ml-budget" aria-label="Cumulative water balance">
    <div className="ml-panel-heading"><div><h3>Cumulative water balance</h3><p>0–{fixed(a.time,2)} h · mm</p></div><Droplets size={20}/></div>
    <div className="ml-budget-table-wrap">
      <table><thead><tr><th>Component</th><th>A · {ids[0]}</th><th>B · {ids[1]}</th></tr></thead>
        <tbody>{fields.map(([label,k])=><tr key={k}><th scope="row">{label}</th><td>{fixed(a.totals[k],k==="residual"?3:1)}</td><td>{fixed(b.totals[k],k==="residual"?3:1)}</td></tr>)}</tbody>
      </table>
    </div>
    <p className="ml-budget-note">Rainfall{showLateral?" + net lateral inflow":""} = surface runoff + subsurface runoff + storage change. Infiltration transfers water within the column. Negative storage change indicates a net loss of initially stored water.</p>
  </section>;
}

function valueAt(frame:RunFrame, metric:Metric,cumulative:boolean) {
  const display=cumulative||metric==="Storage change" ? frame.totals : frame;
  if(metric==="Surface runoff")return display.surface;
  if(metric==="Subsurface runoff")return display.subsurface;
  if(metric==="Infiltration")return display.infiltration;
  if(metric==="Storage change")return frame.totals.storage;
  return display.surface+display.subsurface;
}

export default function RunLab(){
  const [conditions,setConditions]=useState<Conditions>({...scenarios[0],boundary:"closed"});
  const eventRoute = useRef(eventIdFromLocation());
  const [forcing,setForcing]=useState<RainEvent|null>(()=>eventFromId(eventRoute.current));
  const [customRain,setCustomRain]=useState<RainEvent|null>(null);
  const [a,setA]=useState<RunId>("RUN3"),[b,setB]=useState<RunId>("RUN1");
  const [time,setTime]=useState(()=>forcing?eventPeakTime(forcing):.75),[playing,setPlaying]=useState(false),[speed,setSpeed]=useState(1);
  const [camera,setCamera]=useState<Camera>(defaultCamera),[focus,setFocus]=useState<Flow|null>(null);
  const [metric,setMetric]=useState<Metric>("Total runoff"),[cumulative,setCumulative]=useState(false);
  const frames=useMemo(()=>[simulateRunoff(conditions,a,forcing??undefined),simulateRunoff(conditions,b,forcing??undefined)] as const,[conditions,a,b,forcing]);
  const step=runoffStep(forcing??undefined);
  const end=frames[0].at(-1)!.time;
  const frameIndex=Math.min(frames[0].length-1,Math.max(0,Math.round(time/step)));
  const currentA=frames[0][frameIndex],currentB=frames[1][frameIndex];
  const includeLateral=(a==="RUN5"||b==="RUN5")&&conditions.boundary!=="closed";
  const hasMMF=a==="RUN5"||b==="RUN5";
  const inStorm=currentA.rain>1e-8;
  const eventClock=forcing?dateAt(forcing,currentA.time):null;
  const clock=forcing ? eventClock+" ("+forcing.clockLabel+", end of step)" : "Hour "+fixed(currentA.time,2);
  const stageState=frameIndex===0 ? "Start" : forcing&&frameIndex===frames[0].length-1 ? "End of record" : inStorm?"Raining":forcing?"Dry interval":"After rain";
  const activePreset=scenarios.find(s=>s.rain===conditions.rain&&s.wetness===conditions.wetness&&s.duration===conditions.duration&&s.conductivity===conditions.conductivity)?.name;
  const series=useMemo<DataLine[]>(()=>frames.map((path,i)=>({label:i===0?a:b,color:plotColors[i],xs:path.map(frame=>frame.time),
    values:path.map(frame=>valueAt(frame,metric,cumulative))
  })),[frames,a,b,metric,cumulative]);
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
      if (id === eventRoute.current) return;
      const event = eventFromId(id);
      eventRoute.current = id;
      setPlaying(false);
      setForcing(event);
      setTime(event ? eventPeakTime(event) : Math.min(.75, conditions.duration));
    };
    window.addEventListener("popstate", updateFromHistory);
    return ()=>window.removeEventListener("popstate", updateFromHistory);
  },[conditions.duration]);

  function selectForcing(event: RainEvent|null){
    setPlaying(false);
    setForcing(event);
    setTime(event?eventPeakTime(event):Math.min(.75,conditions.duration));
    if (event?.id !== "custom") {
      const url = new URL(window.location.href);
      const id = event?.id ?? "demo";
      url.searchParams.set("event", id);
      eventRoute.current = id;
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
  return <section className="ml-run" aria-label="Runoff and groundwater">
    <EventToolbar event={forcing} custom={customRain} onSelect={selectForcing} onImport={importForcing} onPrinciples={()=>setPlaying(false)}/>
    {forcing&&<EventCard event={forcing} onTime={scrub}/>}
    <div className="ml-main-grid">
      <section className="ml-white-panel ml-control" aria-label="Shared conditions">
        <div className="ml-panel-heading"><h2>Shared conditions</h2><span className="ml-pill">A / B</span></div>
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
        {forcing&&<p className="ml-control-note ml-event-initial">Both schemes use the same rainfall record. Adjust the assumed soil wetness and conductivity to explore sensitivity.</p>}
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
        <div className="ml-scenes">
          <Scene side="A" id={a} onSelect={setA} frame={currentA} camera={camera} rotate={rotate} focus={focus} playing={playing}/>
          <Scene side="B" id={b} onSelect={setB} frame={currentB} camera={camera} rotate={rotate} focus={focus} playing={playing}/>
        </div>
        <div className="ml-flow-legend" aria-label="Flux legend">
          {(Object.keys(flowLabels) as Flow[]).filter(flow=>flow!=="lateral"||includeLateral).map(flow=><button type="button" key={flow}
            aria-pressed={focus===flow} onClick={()=>setFocus(old=>old===flow?null:flow)}>
            <i style={{background:colors[flow]}}/>{flowLabels[flow]}</button>)}
        </div>
        {focus&&<p className="ml-stage-note">{flowDescriptions[focus]}</p>}
        {forcing&&<div className="ml-event-clock"><time>{eventClock}</time><span>{forcing.clockLabel} · {frameIndex===0?"Start of rainfall record":<>Rainfall intensity <b>{fixed(currentA.rain,2)} mm/h</b></>}</span></div>}
        <div className="ml-timeline">
          <div className="ml-play-controls">
            <button className="ml-play" type="button" onClick={togglePlayback}>{playing?<Pause size={16} fill="currentColor"/>:<Play size={16} fill="currentColor"/>}{playing?"Pause":time>=end?"Replay":"Play"}</button>
            <button className="ml-rewind" type="button" aria-label="Back to the start" title="Back to the start" onClick={()=>scrub(0)}><RotateCcw size={17}/></button>
          </div>
          <div className="ml-scrubber">
            <input type="range" min={0} max={frames[0].length-1} step={1} value={frameIndex} aria-label="Simulation time"
              aria-valuetext={clock} onChange={event=>scrub(Number(event.target.value)*step)}/>
            <div className="ml-time-labels"><span>0 h</span><span>{forcing?"Rainfall record":conditions.duration+" h of rain"}</span><span>{fixed(end,2)} h</span></div>
          </div>
          <output className="ml-clock" aria-label="Elapsed time">{fixed(currentA.time,2)} <small>h</small></output>
          <select className="ml-speed" aria-label="Playback speed" value={speed} onChange={event=>setSpeed(Number(event.target.value))}>
            <option value={.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option>
          </select>
        </div>
      </section>
    </div>
    <div className="ml-quick-compare"><GitCompare size={17}/><span>Preset comparisons</span>{comparePresets.map(preset=><button key={preset.name} type="button"
      aria-pressed={a===preset.a&&b===preset.b} onClick={()=>{setA(preset.a);setB(preset.b);}}>{preset.name}</button>)}
      <a className="ml-quick-principles" href="#run-principles" onClick={()=>setPlaying(false)}><BookOpen size={15}/>View process contributions</a>
    </div>
    <RunPrinciples a={a} b={b} left={currentA} right={currentB} boundary={conditions.boundary} clock={clock}
      onFocus={flow=>{setFocus(flow);setPlaying(false);}}/>
    <section className="ml-results-grid" aria-label="Time series and water balance">
      <div className="ml-white-panel ml-chart-panel">
        <div className="ml-panel-heading">
          <div><h3>Flux and storage over time</h3><p>Select a point on the chart to inspect the soil columns at that time.</p></div>
          <select aria-label="Chart variable" value={metric} onChange={event=>setMetric(event.target.value as Metric)}>
            {metrics.map(value=><option key={value}>{value}</option>)}
          </select>
        </div>
        <div className="ml-chart-controls">
          <div className="ml-chart-legend">{series.map((line,i)=><span key={i}><i style={{background:line.color}}/>{i===0?"A":"B"} · {line.label}</span>)}</div>
          {metric!=="Storage change"&&<div className="ml-toggle"><button type="button" aria-pressed={!cumulative} onClick={()=>setCumulative(false)}>Rate</button>
            <button type="button" aria-pressed={cumulative} onClick={()=>setCumulative(true)}>Cumulative</button></div>}
        </div>
        {forcing&&<div className="ml-event-hyetograph"><h4>Shared rainfall input</h4><Plot series={rainSeries} minX={0} maxX={end} unit="mm/h" xUnit="Elapsed time (h)"
          cursor={currentA.time} onScrub={scrub} label="Rainfall intensity by interval with the selected time highlighted"/></div>}
        <Plot series={series} minX={0} maxX={end} rainEnd={forcing?undefined:conditions.duration} unit={cumulative||metric==="Storage change"?"mm":"mm/h"}
          xUnit="Time (h)" cursor={currentA.time} onScrub={scrub} label={metric+" for "+a+" and "+b}/>
      </div>
      <Budget a={currentA} b={currentB} ids={[a,b]} showLateral={includeLateral}/>
    </section>
    <details className="ml-method ml-white-panel">
      <summary>Calculation notes and references</summary>
      <p>Both schemes share the liquid input, initial soil wetness and saturated hydraulic conductivity. Initial wetness is expressed as a fraction of saturated water content. The time step is {fixed(step*60,2)} minutes.{" "}{forcing?"Rainfall is spread uniformly within each recorded interval. The simulation ends with the record.":"The simulation continues for "+drainHours+" hours after the rain stops."} Each scheme partitions the incoming water. Water beyond the surface layer's storage and downward transfer capacity is tracked as overflow.</p>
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
