import { useEffect, useMemo, useState } from "react";
import { BookOpen, CloudSnow, Pause, Play, Sun, Wind } from "lucide-react";
import Plot from "./plot";
import ProcessVisual from "./process-visual";
import { Range, SchemeMark, Select, fixed } from "./controls";
import { canopyGap, details, frozenFraction, soilResistance } from "./process-math";
import type { Process } from "./process-math";
import { manualUrl } from "./schemes";
import { upstreamFile, version } from "./model-baseline";

const configs = {
  PTP: { label:"Rain and snow", a:"PTP2", b:"PTP5", icon:CloudSnow, start:-8,end:8, step:.1, manual:"#page=26", file:"AtmosForcingMod.F90" },
  RAD: { label:"Canopy radiation", a:"RAD1", b:"RAD3", icon:Sun, start:0,end:80, step:1, manual:"#page=53", file:"CanopyRadiationTwoStreamMod.F90" },
  SFR: { label:"Evaporation resistance", a:"SFR2", b:"SFR3", icon:Wind, start:10,end:100, step:1, manual:"#page=62", file:"ResistanceGroundEvaporationMod.F90" },
};
type Metrics = { label:string; value:string; unit:string }[];
type Output = { curve:number|null; art:number|null; secondary:number; artParameter:number; metrics:Metrics };

function pathwaySummary(kind:Process,id:string,out:Output) {
  const [first,second,third]=out.metrics;
  if(kind==="PTP") {
    if(out.art==null)return "Supply the external solid fraction to calculate liquid and solid water equivalents.";
    const method=id==="PTP5" ? " The wet-bulb scheme also uses humidity and pressure." : "";
    return first.value+" mm falls as rain and "+second.value+" mm as solid precipitation, in water equivalent."+method;
  }
  if(kind==="RAD")return first.value+"% of direct shortwave radiation passes through gaps and "+third.value+"% enters the two-stream solver. "+second.value+"% of diffuse shortwave radiation passes through gaps.";
  const snow=id==="SFR1" ? "" : "Snow covers "+third.value+"% of the surface. ";
  const layer=second.unit ? "The estimated dry layer is "+second.value+" cm thick. " : "";
  return layer+snow+"Effective surface resistance is "+first.value+" s/m.";
}

export default function OtherProcess({kind}:{kind:Process}){
  const config=configs[kind], info=details[kind];
  const [left,setLeft]=useState(config.a),[right,setRight]=useState(config.b);
  const [x,setX]=useState(kind==="PTP"?1.5:kind==="RAD"?55:43);
  const [precip,setPrecip]=useState(24),[humidity,setHumidity]=useState(70),[pressure,setPressure]=useState(90);
  const [externalReady,setExternalReady]=useState(false),[external,setExternal]=useState(45);
  const [cover,setCover]=useState(65),[index,setIndex]=useState(3.0);
  const [snow,setSnow]=useState(30),[snowResistance,setSnowResistance]=useState(150);
  const [playing,setPlaying]=useState(false);
  const options=info.schemes, hasExternal=left==="PTP4"||right==="PTP4";
  useEffect(()=>{
    const id = "process-principles-"+kind;
    if (window.location.hash==="#"+id) document.getElementById(id)?.scrollIntoView();
  },[kind]);

  function result(id:string,input:number):Output {
    if(kind==="PTP"){
      const f=frozenFraction(id,input,humidity,pressure,externalReady?external:null);
      const missing=f==null;
      return {
        curve:missing?null:f*100, art:f, secondary:0, artParameter:0,
        metrics:[
          {label:"Liquid precipitation",value:missing?"Unconfirmed":fixed(precip*(1-f)),unit:missing?"":"mm"},
          {label:"Solid water equivalent",value:missing?"Unconfirmed":fixed(precip*f),unit:missing?"":"mm"},
          {label:"Solid fraction",value:missing?"Unconfirmed":fixed(f*100),unit:missing?"":"%"},
        ],
      };
    }
    if(kind==="RAD"){
      const gap=canopyGap(id,cover,input,index);
      return {
        curve:gap.direct*100, art:gap.direct, secondary:cover/100, artParameter:input,
        metrics:[
          {label:"Direct gap fraction",value:fixed(gap.direct*100),unit:"%"},
          {label:"Diffuse gap fraction",value:fixed(gap.diffuse*100),unit:"%"},
          {label:"Direct to two-stream",value:fixed((1-gap.direct)*100),unit:"%"},
        ],
      };
    }
    const result=soilResistance(id,input,snow,snowResistance);
    const modelsLayer=id==="SFR1"||id==="SFR4";
    return {
      curve:result.resistance,art:snow/100,secondary:modelsLayer?result.dryThickness*240:0,artParameter:input/100,
      metrics:[
        {label:"Surface resistance",value:fixed(result.resistance,0),unit:"s/m"},
        {label:"Dry-layer thickness",value:modelsLayer?fixed(result.dryThickness*100,1):"N/A",unit:modelsLayer?"cm":""},
        {label:"Snow cover",value:fixed(snow,0),unit:"%"},
      ],
    };
  }
  const xs=useMemo(()=>Array.from({length:161},(_,i)=>config.start+i*(config.end-config.start)/160),[config]);
  const selected=[{side:"A" as const,id:left,set:setLeft,out:result(left,x)},{side:"B" as const,id:right,set:setRight,out:result(right,x)}];
  const series=[left,right].map((id,i)=>({label:id,color:i===0?"#087c68":"#ad601d",xs,values:xs.map(value=>result(id,value).curve)}));
  const changeX=(value:number)=>setX(Math.round(value/config.step)*config.step);
  const Icon=config.icon;
  return <section id={"process-"+kind} className="ml-other">
    <div className="ml-section-heading">
      <div><h2>{info.title}</h2><p>{info.intro}</p></div>
      <a className="ml-principles-entry" href={"#process-principles-"+kind}><BookOpen size={16}/>View principles</a>
    </div>
    <div className="ml-main-grid">
      <section className="ml-control ml-white-panel" aria-label={config.label+" controls"}>
        <div className="ml-panel-heading"><h3>Shared inputs</h3><span className="ml-pill">A / B</span></div>
        {kind==="PTP"&&<>
          <Range label="Near-surface temperature" min={-8} max={8} step={.1} value={x} unit="°C" onChange={changeX}/>
          <Range label="Precipitation water equivalent" min={2} max={60} step={1} value={precip} unit="mm" onChange={setPrecip}/>
          <Range label="Relative humidity" min={25} max={100} step={5} value={humidity} unit="%" onChange={setHumidity}/>
          <Range label="Near-surface air pressure" min={60} max={105} step={5} value={pressure} unit="kPa" onChange={setPressure}/>
          <div className="ml-control-note">PTP5 uses humidity and pressure. PTP4 uses an externally supplied solid fraction.</div>
          {hasExternal&&<div className="ml-boundary">
            <label className="ml-check"><input type="checkbox" checked={externalReady} onChange={e=>setExternalReady(e.target.checked)}/>Supply a solid fraction</label>
            {externalReady&&<Range label="External solid fraction" min={0} max={100} step={1} value={external} unit="%" onChange={setExternal}/>}
          </div>}
        </>}
        {kind==="RAD"&&<>
          <Range label="Solar zenith angle" min={0} max={80} step={1} value={x} unit="°" onChange={changeX}/>
          <Range label="Vegetation cover" min={0} max={100} step={1} value={cover} unit="%" onChange={setCover}/>
          <Range label="Effective vegetation area index" min={0} max={7} step={.1} value={index} unit="m²/m²" onChange={setIndex}/>
          <div className="ml-control-note">The example crown is 2 m in radius and 3.2 m tall. A larger zenith angle means more oblique sunlight.</div>
        </>}
        {kind==="SFR"&&<>
          <Range label="Relative surface liquid water" min={10} max={100} step={1} value={x} unit="%" onChange={changeX}/>
          <Range label="Snow cover" min={0} max={100} step={1} value={snow} unit="%" onChange={setSnow}/>
          {(left==="SFR4"||right==="SFR4")&&<Range label="Snow surface resistance (SFR4)" min={50} max={350} step={5} value={snowResistance} unit="s/m" onChange={setSnowResistance}/>}
          <div className="ml-control-note">The surface layer is 0.10 m thick. Liquid water is expressed as a percentage of the saturated water content of 0.45 m³/m³.</div>
        </>}
      </section>
      <div className="ml-stage ml-process-stage" aria-label={config.label+" comparison"}>
        <div className="ml-stage-header">
          <div className="ml-stage-title"><Icon size={17}/><span>{config.label}</span></div>
          <button type="button" className="ml-motion-toggle" onClick={()=>setPlaying(!playing)}>
            {playing?<Pause size={14}/>:<Play size={14}/>} {playing?"Pause motion":"Animate"}
          </button>
        </div>
        <div className="ml-scenes">
          {selected.map(({side,id,set,out})=>{
            return <article className="ml-scene ml-process-scene" key={side}>
              <div className="ml-scheme-select"><SchemeMark side={side}/><select aria-label={"Scheme "+side} value={id} onChange={e=>set(e.target.value)}>{options.map(row=><option value={row[0]} key={row[0]}>{row[0]} · {row[1]}</option>)}</select></div>
              <ProcessVisual kind={kind} value={out.art} secondary={out.secondary} parameter={out.artParameter} playing={playing} label={id+" "+config.label+" illustration"}/>
              <div className="ml-process-metrics">{out.metrics.map(metric=><div key={metric.label}><span>{metric.label}</span><strong>{metric.value}</strong><small> {metric.unit}</small></div>)}</div>
            </article>;
          })}
        </div>
        <p className="ml-stage-note ml-motion-note">{kind==="PTP" ? version+" Fortran samples · PTP4 uses a supplied solid fraction" : "Teaching calculation"}</p>
        {kind==="PTP"&&hasExternal&&!externalReady&&<p className="ml-stage-note">PTP4 is unconfirmed until you supply a solid fraction.</p>}
      </div>
    </div>
    <section id={"process-principles-"+kind} className="ml-diagnosis" aria-labelledby={"process-title-"+kind}>
      <div className="ml-diagnosis-heading">
        <div><p className="ml-kicker"><BookOpen size={16}/>Scheme principles</p><h2 id={"process-title-"+kind}>How do the schemes respond to these inputs?</h2></div>
        <a className="ml-subtle-link" href={manualUrl+config.manual} target="_blank" rel="noreferrer">Technical note</a>
      </div>
      <div className="ml-mechanism-grid">
        {selected.map(({side,id,out})=>{
          const scheme=options.find(row=>row[0]===id)!;
          return <article className="ml-white-panel ml-diagnosis-card ml-process-principle" key={side}>
            <h3><SchemeMark side={side}/>{id} · {scheme[1]}</h3>
            <p className="ml-process-contribution">{pathwaySummary(kind,id,out)}</p>
            <p>{scheme[2]}</p>
          </article>;
        })}
      </div>
    </section>
    <div className="ml-white-panel ml-process-chart">
      <div className="ml-panel-heading"><div><h3>{info.unit}</h3><p>Select a point on the chart to change the input.</p></div></div>
      <div className="ml-chart-legend">{series.map((line,i)=><span key={i}><i style={{background:line.color}}/>{i===0?"A":"B"} · {line.label}</span>)}</div>
      <Plot series={series} minX={config.start} maxX={config.end} cursor={x} unit={info.unit} xUnit={info.xUnit} onScrub={changeX} maxY={kind==="SFR"?undefined:100} label={config.label+" response curves, selected value "+fixed(x,1)}/>
    </div>
    <details className="ml-method ml-white-panel">
      <summary>Calculation notes and model module</summary>
      <p><code>{info.source}</code></p>
      <p>{kind==="PTP"
        ? "PTP1–3 and PTP5 use samples from ProcessAtmosForcing in Noah-MP "+version+". For PTP5, relative humidity over liquid water is converted to specific humidity before the run. The chart joins samples at 0.1 °C intervals. PTP4 uses a constant solid fraction supplied for this idealized nonconvective event."
        : kind==="RAD"
          ? "The demo calculates shortwave transmission directly through canopy gaps. The full two-stream calculation determines reflection, absorption and the remaining shortwave flux reaching the ground."
          : "SFR1 and SFR4 use the same dry-layer thickness. In the parallel formulation, effective resistance is the reciprocal of the area-weighted conductance. Evaporation also depends on available energy and the vapor gradient."}</p>
      <div className="ml-sources"><a href={upstreamFile("src/"+config.file)} target="_blank" rel="noreferrer">{version} · {config.file}</a></div>
    </details>
  </section>;
}
