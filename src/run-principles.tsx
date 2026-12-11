import { useState } from "react";
import { BookOpen, Compass } from "lucide-react";
import { fixed } from "./controls";
import { SchemeBadge } from "./comparison";
import type { Boundary, RunFrame } from "./runoff";
import type { RunId } from "./schemes";
import { runSchemes } from "./schemes";
import { colors } from "./terrain";
import type { Flow } from "./terrain";

const surfaceNames: Record<RunId,string> = {
  RUN1: "Saturation excess (prognostic water table)",
  RUN2: "Saturation excess (equilibrium water table)",
  RUN3: "Schaake infiltration excess",
  RUN4: "BATS saturated-area runoff",
  RUN5: "MMF saturation excess",
  RUN6: "VIC runoff from variable storage capacity",
  RUN7: "Xinanjiang tension and free water",
  RUN8: "Dynamic VIC surface partition",
};
function drainageName(id:RunId) {
  if(id==="RUN1")return "Aquifer discharge";
  if(id==="RUN2")return "Equilibrium water-table discharge";
  if(id==="RUN5")return "Illustrative MMF subsurface discharge";
  return "Free drainage at the column base";
}

type Outlet = {
  label: string;
  amount: number;
  flow: "surface" | "subsurface";
};

const epsilon = 1e-9;
const active = (value:number) => Math.abs(value) > epsilon;
const pretty = (value:number) => active(value) && Math.abs(value)<.005 ? (value>0?"<0.01":">−0.01") : fixed(value,2);
const formatDriver = (value:number|null, unit:string, scale=1) => value==null ? "Unconfirmed" : fixed(value*scale,2)+(unit==="%"?"":" ")+unit;

function runoffOutlets(id:RunId, frame:RunFrame, cumulative:boolean):Outlet[] {
  const values = cumulative ? frame.totals : frame;
  const surface:Outlet[] = values.saturationExcess!=null && values.infiltrationExcess!=null && id==="RUN8"
    ? [
      {label:"Dynamic VIC saturation excess",amount:values.saturationExcess,flow:"surface"},
      {label:"Dynamic VIC infiltration excess",amount:values.infiltrationExcess,flow:"surface"},
    ]
    : [{label:surfaceNames[id],amount:values.partitionRunoff,flow:"surface"}];
  return [
    ...surface,
    {label:"Soil storage overflow",amount:values.storageOverflow,flow:"surface"},
    {label:drainageName(id),amount:values.subsurface,flow:"subsurface"},
  ];
}

function largestOutlet(outlets:Outlet[]) {
  const largest=Math.max(...outlets.map(row=>row.amount));
  return active(largest)?outlets.filter(row=>Math.abs(row.amount-largest)<=epsilon):[];
}

function DriverEvidence({id,frame}:{id:RunId;frame:RunFrame}) {
  const { wetness, shallowWetness, depth }=frame.drivers;
  if(id==="RUN3")return <span>The Schaake partition uses the rainfall intensity of <b>{fixed(frame.rain)} mm/h</b> and effective infiltration capacity of <b>{formatDriver(frame.effectiveInfiltration,"mm/h")}</b>.</span>;
  if(id==="RUN4")return <span>Raising the soil column's relative wetness of <b>{fixed(wetness*100)}%</b> to the fourth power gives a saturated area of <b>{formatDriver(frame.area,"%",100)}</b>.</span>;
  if(id==="RUN6")return <span>Shallow-soil relative wetness is <b>{fixed(shallowWetness*100)}%</b> with an estimated saturated area of <b>{formatDriver(frame.area,"%",100)}</b>. Runoff depends on incoming water and the distribution of storage capacity.</span>;
  if(id==="RUN7")return <span>Shallow-soil relative wetness is <b>{fixed(shallowWetness*100)}%</b>. Water above the demo's field capacity of <b>57%</b> of saturation enters the free-water partition.</span>;
  if(id==="RUN8")return <span>Shallow-soil relative wetness is <b>{fixed(shallowWetness*100)}%</b> and Philip-type infiltration capacity is <b>{formatDriver(frame.effectiveInfiltration,"mm/h")}</b>. The scheme calculates saturation and infiltration excess separately.</span>;
  return <span>The {id==="RUN2"?"diagnosed":"prognostic"} water table is <b>{formatDriver(depth,"m")}</b> below the surface, giving an estimated saturated area of <b>{formatDriver(frame.area,"%",100)}</b>.</span>;
}

function PathwayRow({label,amount,kind,unit,onFocus,detail,used=active(amount)}:{
  label:string;amount:number;kind:Flow;unit:string;onFocus:(flow:Flow)=>void;detail?:string;used?:boolean;
}) {
  return <li className={"ml-pathway"+(used?" ml-pathway-active":"")}>
    <span className="ml-pathway-dot" style={{background:colors[kind]}}/>
    <div className="ml-pathway-name">
      {used?<a href="#run-stage" onClick={()=>onFocus(kind)} title="Highlight in the soil column">{label}</a>:<span>{label}</span>}
      {detail&&<small>{detail}</small>}
    </div>
    <span className="ml-pathway-status">{used?"Active":"Zero"}</span>
    <strong className="ml-pathway-number">{pretty(amount)} <small>{unit}</small></strong>
  </li>;
}

function PrincipleCard({index,id,frame,cumulative,boundary,onFocus}:{
  index:number;id:RunId;frame:RunFrame;cumulative:boolean;boundary:Boundary;onFocus:(flow:Flow)=>void;
}) {
  const scheme=runSchemes[id];
  const unit=cumulative?"mm":"mm/h";
  const values=cumulative?frame.totals:frame;
  const outlets=runoffOutlets(id,frame,cumulative);
  const top=largestOutlet(outlets);
  const runoffTotal=values.surface+values.subsurface;
  const recharge=id==="RUN1"||id==="RUN5";
  const lateralIn=cumulative?frame.totals.lateralIn:Math.max(0,frame.lateral);
  const lateralOut=cumulative?frame.totals.lateralOut:Math.max(0,-frame.lateral);
  return <article className="ml-white-panel ml-diagnosis-card">
    <div className="ml-panel-heading">
      <div><h3><SchemeBadge index={index}/>{scheme.id} · {scheme.name}</h3><p>{scheme.family}</p></div>
    </div>
    <div className="ml-diagnosis-feature">
      <span>Largest runoff contribution {cumulative?"through this time":"at this step"}</span>
      <strong>{top.length ? top.map(row=>row.label).join(" / ") : "No runoff"}</strong>
      {top.length>0&&<small>{pretty(top[0].amount)} {unit} · {fixed(top[0].amount/runoffTotal*100,1)}% of this scheme's total runoff{top.length>1?" (each tied component)":""}</small>}
    </div>
    <div className="ml-driver"><span>Controls at this step</span><p>{frame.time===0?"Advance the timeline to inspect the first calculation step.":<DriverEvidence id={id} frame={frame}/>}</p></div>
    <h4 className="ml-pathway-heading">Surface and subsurface runoff</h4>
    <ul className="ml-pathways">
      {outlets.map(row=><PathwayRow key={row.label} label={row.label} kind={row.flow} amount={row.amount} unit={unit} onFocus={onFocus}/>)}
    </ul>
    <h4 className="ml-pathway-heading">Internal transfers and boundary exchange</h4>
    <ul className="ml-pathways">
      <PathwayRow label="Infiltration" kind="infiltration" amount={values.infiltration} unit={unit} onFocus={onFocus}/>
      {recharge&&<PathwayRow label="Aquifer recharge" kind="subsurface" amount={values.recharge} unit={unit} onFocus={onFocus}/>}
      {id==="RUN5"&&boundary!=="closed"&&<PathwayRow label="Lateral groundwater exchange" kind="lateral" amount={lateralIn-lateralOut} unit={unit} onFocus={onFocus}
        detail={"Net inflow. In "+pretty(lateralIn)+", out "+pretty(lateralOut)+" "+unit+"."} used={active(lateralIn)||active(lateralOut)}/>}
      {id==="RUN5"&&boundary==="closed"&&<li className="ml-pathway ml-pathway-off"><span className="ml-pathway-dot"/><span>Lateral groundwater exchange</span><span className="ml-pathway-status">Closed boundary</span></li>}
    </ul>
    <details className="ml-why">
      <summary>Scheme principle and model modules</summary>
      <dl>
        <div><dt>Inputs</dt><dd>{scheme.input}</dd></div>
        <div><dt>Surface runoff</dt><dd>{scheme.partition}</dd></div>
        <div><dt>Drainage</dt><dd>{scheme.drainage}</dd></div>
      </dl>
      <p className="ml-equation">{scheme.formula}</p>
      <p>{scheme.question}</p>
      <p><code>{scheme.code}</code></p>
    </details>
  </article>;
}

export type RunSnapshot = {id:RunId;frame:RunFrame};

export default function RunPrinciples({snapshots,boundary,clock,onFocus}:{
  snapshots:readonly RunSnapshot[];boundary:Boundary;clock:string;onFocus:(flow:Flow)=>void;
}) {
  const [cumulative,setCumulative]=useState(false);
  return <section id="run-principles" className="ml-diagnosis" aria-labelledby="run-principle-title">
    <div className="ml-diagnosis-heading">
      <div>
        <p className="ml-kicker"><BookOpen size={16}/>Process diagnostics</p>
        <h2 id="run-principle-title">Which processes produce runoff?</h2>
        <p>{clock} · Select a flux to highlight its pathway across the soil columns.</p>
      </div>
      <div className="ml-diagnosis-actions">
        <a href="#run-stage" className="ml-return-stage"><Compass size={15}/>Soil columns</a>
        <div className="ml-toggle" role="group" aria-label="Diagnostic time window">
          <button type="button" aria-pressed={!cumulative} onClick={()=>setCumulative(false)}>Current step</button>
          <button type="button" aria-pressed={cumulative} onClick={()=>setCumulative(true)}>Cumulative</button>
        </div>
      </div>
    </div>
    <div className="ml-mechanism-grid comparison-cards" data-count={snapshots.length}>
      {snapshots.map(({id,frame},index)=><PrincipleCard key={id} index={index} id={id} frame={frame}
        cumulative={cumulative} boundary={boundary} onFocus={onFocus}/>)}
    </div>
    <p className="ml-diagnosis-note">Active pathways carry a simulated flux. Runoff shares use total surface and subsurface runoff as the denominator. The table shows infiltration, recharge and lateral exchange separately.</p>
  </section>;
}
