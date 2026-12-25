import { useSelectionsForLab } from "./lab-selection";
import { lessonPreset } from "./lessons";
import {showNumber} from "./run-calculations";
import RunNavigation from "./run-navigation";
import ProcessBridge from "./process-bridge";
import FactorLab from "./factor-lab";
import { readRunHash, factorPrefix } from "./factor-design";
import ParameterLab from "./parameter-lab";
import RoutineLab from "./routine-lab";
import { lazy, Suspense, memo, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, CloudRain, Download, Link2, Settings2, MoveDownRight, Pause, Play, RotateCcw, Waves } from "lucide-react";
import type { MotionClock } from "./canvas-animation";
import { Range, Select, fixed } from "./controls";
import { ComparisonLegend, ComparisonPicker, SchemeBadge, comparisonColor } from "./comparison";
import CrossEventLab from "./cross-event-lab";
import { isCrossEventHash, readCrossEventHash } from "./cross-event-link";
import { EventCard, EventToolbar } from "./event-controls";
import { localizeShareUrl, useTranslation } from "./i18n";
import { localizeEvent, localizeScheme, schemeName } from "./localize-data";
import Plot from "./plot";
import type { DataLine } from "./plot";
import { dateAt, eventPeakTime, rainStats } from "./rainfall";
import type { RainEvent } from "./rainfall";
import { eventFromId, eventIdFromLocation } from "./observed-events";
import { makeExperimentLink, runMetrics } from "./run-experiment";
import type { RunMetric } from "./run-experiment";
import { balanceValue, downloadBalanceCsv, downloadCurveCsv, downloadCurvePng } from "./run-exports";
import RunPrinciples from "./run-principles";
import type { RunSnapshot } from "./run-principles";
import { drainHours, runoffStep, scenarios, simulateRunoff } from "./runoff";
import type { Boundary, Conditions, RunFrame } from "./runoff";
import { manualUrl, paperUrl, schemeOptions } from "./schemes";
import { upstreamFile, version } from "./model-baseline";
import type { RunId } from "./schemes";
import Terrain, { colors, defaultCamera } from "./terrain";
import type { Camera, Flow } from "./terrain";

const ColumnLab = lazy(()=>import("./column-lab"));
const LiveWork = lazy(()=>import("./run-live"));
const EventComparison = memo(CrossEventLab);

const flowLabels: Record<Flow,[string,string]> = {
  rain: ["Rainfall","降雨"], infiltration: ["Infiltration","入渗"], surface: ["Surface runoff","地表径流"], subsurface: ["Subsurface runoff","地下径流"], lateral: ["Lateral exchange","侧向交换"],
};
const flowDescriptions: Record<Flow,[string,string]> = {
  rain: ["All selected schemes receive the same liquid water input at the surface.","所选方案使用相同的地表液态水输入。"],
  infiltration: ["Infiltrated water enters the soil and can move between layers. Where the scheme represents an aquifer, drainage from the bottom layer recharges it.","降雨入渗后可在土层之间移动。若方案考虑含水层，底层土壤排水可补给含水层。"],
  surface: ["Surface runoff includes the scheme's partition of rainfall and overflow from the top layer. The stream illustrates grid-average runoff in mm/h. Channel routing is omitted.","地表径流包括方案分配的径流和表层蓄水溢流。溪流示意网格平均产流强度（毫米每小时），未计算河道汇流。"],
  subsurface: ["The selected scheme determines how water leaves below the surface, for example through free drainage at the base of the soil column or through groundwater discharge.","各方案规定不同的地下排水路径，例如土柱底部自由排水或地下水排泄。"],
  lateral: ["The RUN5 teaching boundary allows groundwater exchange with a neighboring cell. Inflow is positive and outflow is negative.","RUN5 的演示边界允许地下水与相邻网格交换。流入为正，流出为负。"],
};
const comparePresets: {name:string;zh:string;baseline:RunId;alternative:RunId}[] = [
  {name:"Infiltration / water table",zh:"入渗控制与地下水位控制",baseline:"RUN3",alternative:"RUN1"},
  {name:"Prognostic / equilibrium water table",zh:"预报地下水位与平衡地下水位",baseline:"RUN1",alternative:"RUN2"},
  {name:"VIC / Dynamic VIC",zh:"VIC 与动态 VIC",baseline:"RUN6",alternative:"RUN8"},
];
const scenarioNames: Record<string,string> = {"Moderate storm":"中等强度降雨","Dry soil":"干土","Wet soil":"湿土","Heavy storm":"强降雨"};
const metricNames: Record<RunMetric,string> = {"Total runoff":"总径流","Surface runoff":"地表径流","Subsurface runoff":"地下径流","Infiltration":"入渗","Storage change":"蓄水量变化"};
const shareMessages: Record<string,string> = {
  "Shared experiment loaded.":"已加载分享链接中的试验。",
  "Experiment link copied. This link contains the imported rainfall record and may be long.":"已复制试验链接。链接包含导入的降雨记录，可能较长。",
  "Experiment link copied.":"已复制试验链接。",
  "Select and copy this experiment link.":"请选择并复制此试验链接。",
  "The current experiment could not be saved as a link.":"无法为当前试验生成链接。",
};

function StepPreview({frame,phase}:{frame:RunFrame;phase:1|2|3}){
  const {t}=useTranslation();
  const tr=frame.trace;
  if(!tr)return null;
  const p=tr.partition;
  const rule=p.id==="RUN3"?"W − I*":p.id==="RUN7"?"W × G × H":p.id==="RUN8"?<>R<sub>i</sub> + R<sub>s</sub><sup>*</sup></>:
    p.id==="RUN6"?<>[W − U + Cx<sup>1+b</sup>]<sub>0</sub><sup>W</sup></>:<>W × f<sub>s</sub></>;
  const expression=phase===1?<>R₀ = {rule}</>:phase===2?"I = min(I*, A)":<>R = R<sub>s</sub> + R<sub>b</sub></>;
  const amount=phase===1?p.runoff:phase===2?tr.infiltrated:tr.runoff+tr.subsurface;
  return <button className="rl-jump" type="button" onClick={()=>{
    const target=document.getElementById("rl-"+p.id);
    if(!target)return;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:"start"});
  }}>
    <span>{expression} ≈ {showNumber(amount)} mm</span>
    <small>{t("Show work","看代入")} ↓</small>
  </button>;
}

function Scene({index,id,frame,camera,rotate,focus,playing,arrows,clock,phase}:{
  index:number;id:RunId;frame:RunFrame;camera:Camera;rotate:(yaw:number,tilt:number)=>void;focus:Flow|null;playing:boolean;
  arrows:boolean;clock:MotionClock;phase?:1|2|3;
}){
  const { language,t }=useTranslation();
  const scheme=localizeScheme(id,language);
  return <article className="ml-scene">
    <div className="comparison-scheme-title">
      <SchemeBadge index={index}/>
      <strong>{id}<span> · {scheme.name}</span></strong>
    </div>
    <div className="rn-name">{scheme.name}</div>
    <Terrain frame={frame} camera={camera} onRotate={rotate} focus={focus} playing={playing} arrows={arrows} clock={clock}
      label={t(`${id} soil column, surface runoff ${fixed(frame.surface)}, infiltration ${fixed(frame.infiltration)}, subsurface runoff ${fixed(frame.subsurface)} mm/h`,`${id} 土柱，地表径流 ${fixed(frame.surface)}、入渗 ${fixed(frame.infiltration)}、地下径流 ${fixed(frame.subsurface)} mm/h`)}/>
    <div className="ml-scene-metrics">
      {(["surface","infiltration","subsurface"] as const).map(flow=><div key={flow}>
        <span><i style={{background:colors[flow]}}/>{t(...flowLabels[flow])}</span>
        <strong data-testid={id+"-"+flow}>{fixed(frame[flow])}</strong><small> mm/h</small>
      </div>)}
    </div>
    {phase&&<StepPreview frame={frame} phase={phase}/>}
    <details className="rn-soil">
    <summary aria-label={id+" · "+t("Soil details","土层详情")}>{t("Soil details","土层详情")}</summary>
    <div className="ml-scene-subtitle">{scheme.family}</div>
    <div className="ml-soil-profile">
      <span>{t("Wetness · top to base","相对湿度 · 由浅至深")}</span>
      <div>{frame.water.map((value,i)=><span key={i} aria-label={t(`Soil layer ${i+1}, ${fixed(value*100,1)}%`,`第 ${i+1} 层土壤相对湿度 ${fixed(value*100,1)}%`)}>
        <i><b style={{width:value*100+"%"}}/></i>{fixed(value*100,0)}%
      </span>)}</div>
    </div>
    <div className="ml-state-line">
      {frame.depth!=null && <span>{t("Water-table depth","地下水位埋深")} <b>{fixed(frame.depth,2)} m</b></span>}
      {frame.area!=null && <span>{t("Saturated area","饱和面积占比")} <b>{fixed(frame.area*100,1)}%</b></span>}
      {frame.effectiveInfiltration!=null && <span>{id==="RUN3"?t("Effective infiltration capacity","有效入渗能力"):t("Philip-type infiltration capacity","Philip 型入渗能力")} <b>{fixed(frame.effectiveInfiltration)} mm/h</b></span>}
      {frame.saturationExcess!=null&&frame.infiltrationExcess!=null&&<span>{t("Saturation excess","蓄满产流")} <b>{fixed(frame.saturationExcess)}</b> + {t("infiltration excess","超渗产流")} <b>{fixed(frame.infiltrationExcess)} mm/h</b></span>}
      {frame.storageOverflow>=.05&&frame.saturationExcess==null&&<span>{t("Scheme runoff","方案产流")} <b>{fixed(frame.partitionRunoff)}</b> + {t("storage overflow","蓄水溢流")} <b>{fixed(frame.storageOverflow)} mm/h</b></span>}
      {frame.storageOverflow>=.05&&frame.saturationExcess!=null&&<span>{t("Additional storage overflow","额外蓄水溢流")} <b>{fixed(frame.storageOverflow)} mm/h</b></span>}
      {id==="RUN5"&&<span>{t("Lateral exchange","侧向交换")} <b>{fixed(frame.lateral)} mm/h</b></span>}
    </div>
    </details>
  </article>;
}

const budgetFields: {label:string; zh:string; key:keyof RunFrame["totals"]|"totalRunoff"; difference?:boolean}[] = [
  {label:"Rainfall",zh:"降雨",key:"rain"},
  {label:"Total runoff",zh:"总径流",key:"totalRunoff",difference:true},
  {label:"Surface runoff",zh:"地表径流",key:"surface",difference:true},
  {label:"Subsurface runoff",zh:"地下径流",key:"subsurface",difference:true},
  {label:"Storage change",zh:"蓄水量变化",key:"storage",difference:true},
  {label:"Net lateral inflow",zh:"侧向净流入",key:"lateral",difference:true},
  {label:"Residual",zh:"水量平衡残差",key:"residual"},
];

function signedDifference(value:number) {
  if (Math.abs(value)<.05) return "0.0";
  return (value>0?"+":"−")+fixed(Math.abs(value));
}

function Budget({snapshots,showLateral,filename}: {snapshots:readonly RunSnapshot[];showLateral:boolean;filename:string}){
  const {language,t}=useTranslation();
  const baseline=snapshots[0];
  const fields=budgetFields.filter(field=>field.key!=="lateral" || showLateral).map(field=>({...field,label:t(field.label,field.zh)}));
  return <section className="ml-white-panel ml-budget" aria-label={t("Cumulative water balance","累计水量平衡")}>
    <div className="ml-panel-heading"><div><h3>{t("Cumulative water balance","累计水量平衡")}</h3><p>0–{fixed(baseline.frame.time,2)} h · mm</p></div>
      <button className="ml-export-button" type="button" onClick={()=>downloadBalanceCsv(snapshots,fields,filename,language)}><Download size={15}/> {t("Water balance CSV","水量平衡 CSV")}</button>
    </div>
    <div className="ml-budget-table-wrap" role="region" aria-label={t("Water balance by scheme","各方案水量平衡")} tabIndex={0}>
      <table><thead><tr><th scope="col">{t("Component","分量")}</th>{snapshots.map(({id},index)=><th scope="col" key={id}><SchemeBadge index={index}/> {id}</th>)}</tr></thead>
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
    {snapshots.length>1&&<p className="ml-budget-note">{t(`Parentheses show each scheme's difference from the ${baseline.id} baseline.`,`括号内为各方案与基准方案 ${baseline.id} 的差值。`)}</p>}
    <p className="ml-budget-note">{t(`Rainfall${showLateral?" + net lateral inflow":""} = surface runoff + subsurface runoff + storage change. Infiltration transfers water within the column. Negative storage change indicates a net loss of initially stored water.`,`降雨${showLateral?" + 侧向净流入":""} = 地表径流 + 地下径流 + 蓄水量变化。入渗是土柱内部的水量转移。蓄水量变化为负表示初始蓄水净减少。`)}</p>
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

export default function RunLab({routeHash,section,active}: {routeHash:string;section:string;active:boolean}){
  const stage=section==="process-lab", routine=section==="run-routines", batch=section==="run-cross-events";
  const [showConfig,setShowConfig]=useState(false);
  const [enlarged,setEnlarged]=useState(false);
  const showTimeline=section==="run-bridge"||section==="run-principles";
  useEffect(()=>{
    if(!active||!stage){setPlaying(false);setAnimateStep(false);}
  },[active,stage]);
  const { language,t }=useTranslation();
  const [initialLink] = useState(()=>readRunHash(window.location.hash));
  const savedStage=useMemo(()=>routeHash.startsWith("#experiment=")?readRunHash(routeHash).experiment?.calculation:undefined,[routeHash]);
  const linked=stage&&(routeHash==="#run-calculation"||!!savedStage);
  const [phase,setPhase]=useState<1|2|3>(savedStage??1);
  useEffect(()=>{if(savedStage)setPhase(savedStage);},[routeHash,savedStage]);
  const [factorRoute,setFactorRoute] = useState(()=>({setup:initialLink.factor,revision:0}));
  const [crossRoute,setCrossRoute] = useState(()=>({...readCrossEventHash(window.location.hash),revision:0}));
  const initial = initialLink.experiment;
  const shared = crossRoute.comparison;
  const [conditions,setConditions]=useState<Conditions>(initial?.conditions ?? shared?.conditions ?? lessonPreset()?.conditions ?? {...scenarios[0],boundary:"closed"});
  const eventRoute = useRef(eventIdFromLocation());
  const experimentRoute = useRef(window.location.hash);
  const [forcing,setForcing]=useState<RainEvent|null>(()=>initial ? initial.forcing : eventFromId(eventRoute.current));
  const [customRain,setCustomRain]=useState<RainEvent|null>(()=>initial?.forcing?.id==="custom" ? initial.forcing : shared?.customRain ?? null);
  const comparison=useSelectionsForLab().run;
  const {baseline,comparisons,selected,setGroup}=comparison;
  // The provider may already exist when a search result first mounts this lab.
  const [openingGroup]=useState(()=>initial??shared);
  useEffect(()=>{
    if(openingGroup)setGroup(openingGroup.baseline,openingGroup.comparisons);
  },[openingGroup,setGroup]);
  const [time,setTime]=useState(()=>initial?.time ?? (forcing ? eventPeakTime(forcing) : .75)),[playing,setPlaying]=useState(false),[speed,setSpeed]=useState(1);
  const [camera,setCamera]=useState<Camera>(defaultCamera),[focus,setFocus]=useState<Flow|null>(null);
  const motionClock=useRef<MotionClock>({phase:0,lastAdvance:0});
  const [animateStep,setAnimateStep]=useState(false),[arrows,setArrows]=useState(true);
  const [metric,setMetric]=useState<RunMetric>(initial?.metric ?? "Total runoff"),[cumulative,setCumulative]=useState(initial?.cumulative ?? false);
  const [difference,setDifference]=useState(initial?.difference ?? false);
  const [linkInvalid,setLinkInvalid]=useState(initialLink.invalid);
  const [shareMessage,setShareMessage]=useState(initial ? "Shared experiment loaded." : "");
  const [manualLink,setManualLink]=useState("");
  const [chartError,setChartError]=useState(false);
  const curveCanvas=useRef<HTMLCanvasElement>(null);
  const showDifference=difference&&comparisons.length>0;
  const cumulativeView=cumulative||metric==="Storage change";
  const unit=cumulativeView?"mm":"mm/h";
  const metricLabel=t(metric,metricNames[metric]);
  const comparisonOptions=schemeOptions.map(scheme=>({id:scheme.id,label:scheme.id+" · "+schemeName(scheme.id,language)}));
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
  const eventDisplay=forcing && localizeEvent(forcing,language);
  const clock=eventDisplay ? t(`${eventClock} (${eventDisplay.clockLabel}, end of step)`,`${eventClock}（${eventDisplay.clockLabel}，计算步结束）`) : t("Hour "+fixed(currentBaseline.time,2),`第 ${fixed(currentBaseline.time,2)} 小时`);
  const stageState=frameIndex===0 ? t("Start","开始") : forcing&&frameIndex===baselineFrames.length-1 ? t("End of record","记录结束") : inStorm?t("Raining","降雨中"):forcing?t("Dry interval","无雨时段"):t("After rain","降雨结束后");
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
      label:language==="zh"?"降雨强度":"Rainfall intensity",color:"#8dc7d4",binHours:interval,
      xs:forcing.amounts.map((_,index)=>index*interval),values:forcing.amounts.map(amount=>amount/interval),
    }];
  },[forcing,language]);
  useEffect(()=>{
    if(!playing)return;
    // A linked lesson advances one solver step at a time, including short bursts in a long record.
    if(linked){
      const timer=window.setInterval(()=>setTime(t=>Math.min(end,(Math.round(t/step)+1)*step)),600/speed);
      return ()=>window.clearInterval(timer);
    }
    let previous=performance.now();
    const timer=window.setInterval(()=>{
      const now=performance.now();
      const increment=Math.min(.12,(now-previous)/1000)*Math.max(.58,end/23)*speed;
      previous=now;
      setTime(t=>Math.min(end,t+increment));
    },50);
    return()=>window.clearInterval(timer);
  },[playing,end,speed,linked,step]);
  useEffect(()=>{if(time>=end&&playing)setPlaying(false);},[time,end,playing]);
  useEffect(()=>{
    if (!routeHash.startsWith("#experiment=") && !routeHash.startsWith(factorPrefix) && !isCrossEventHash(routeHash)) experimentRoute.current = "";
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
      if (hash.startsWith("#experiment=") || hash.startsWith(factorPrefix)) {
        if (hash === experimentRoute.current) return;
        experimentRoute.current = hash;
        eventRoute.current = id;
        const decoded = readRunHash(hash);
        setLinkInvalid(decoded.invalid);
        setManualLink("");
        const experiment = decoded.experiment;
        if (!experiment) {
          setShareMessage("");
          return;
        }
        setPlaying(false);
        setGroup(experiment.baseline, experiment.comparisons);
        if (decoded.factor) setFactorRoute(previous=>({setup:decoded.factor,revision:previous.revision+1}));
        setConditions(experiment.conditions);
        setForcing(experiment.forcing);
        if (experiment.forcing?.id === "custom") setCustomRain(experiment.forcing);
        setTime(experiment.time);
        setMetric(experiment.metric);
        setCumulative(experiment.cumulative);
        setDifference(experiment.difference);
        setShareMessage("Shared experiment loaded.");
        setChartError(false);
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
    const hadSharedSetup = url.hash.startsWith("#experiment=") || url.hash.startsWith(factorPrefix) || hadCrossEvent;
    if (hadSharedSetup) {
      url.hash = hadCrossEvent ? "run-cross-events" : url.hash.startsWith(factorPrefix) ? "run-factors" : linked ? "run-calculation" : "process-lab";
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
    setAnimateStep(false);
    if(playing){setPlaying(false);return;}
    if(time>=end)setTime(0);
    // Keep the play controls and the first plot together on a short phone screen.
    const panel = document.getElementById("run-stage");
    const metrics = panel?.querySelector(".ml-scene-metrics");
    if (panel && metrics && window.innerWidth <= 700 && metrics.getBoundingClientRect().bottom > window.innerHeight) {
      panel.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
    }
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
      const link = localizeShareUrl(makeExperimentLink({
        baseline, comparisons, forcing, conditions, time:currentBaseline.time, metric, cumulative, difference:showDifference, calculation:linked?phase:undefined,
      },window.location.href),language);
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
    const label = (eventDisplay?.title ?? t("Uniform rainfall","均匀降雨")) + " | " + metricLabel
      + " (" + unit + ")" + (showDifference ? t(` · difference from ${baseline}`,` · 相对 ${baseline} 的差值`) : "");
    try {
      await downloadCurvePng(canvas,label,series,exportPrefix+t("-curve.png","-过程线.png"),language);
      setChartError(false);
    } catch {
      setChartError(true);
    }
  }

  if(section==="run-source")return <section className="ml-run">
    <RunNavigation section={section} active={active}/>
    {active&&<Suspense fallback={<p role="status">{t("Loading paired runs…","正在加载配对试验…")}</p>}>
      <ColumnLab key={routeHash} hash={routeHash} initialRun={baseline} initialWet={conditions.wetness}
        initialSelection={selected.length===2&&baseline==="RUN3"&&selected[1]==="RUN1"?undefined:selected}
        initialEvent={forcing?.id??scenarios.find(s=>s.rain===conditions.rain&&s.duration===conditions.duration)?.name??"custom"}/>
    </Suspense>}
  </section>;
  return <section className={linked?"ml-run rl-mode":"ml-run"} aria-label={t("Runoff and groundwater","径流与地下水")}>
    <RunNavigation section={linked?"run-calculation":section} active={active}/>
    <details className="run-settings" open={showConfig} onToggle={e=>setShowConfig(e.currentTarget.open)}>
      <summary>
        <Settings2 size={16} aria-hidden="true"/>{batch||routine?t("Change schemes","更换方案"):linked?t("Edit schemes & rainfall","更换方案与降雨事件"):t("Schemes & inputs","方案与输入设置")}
        <span>{selected.join(" · ")}{!routine&&!batch&&"　"+(eventDisplay?.title??t("Uniform rain","均匀降雨"))}</span>
        <strong>{routine?"Fortran "+version:t("Teaching model","简化教学模型")}</strong><ChevronDown size={16} aria-hidden="true"/>
      </summary>
      <p className="rn-scope">{routine?t("Only the scheme selection is shared. Set the inputs for each Fortran sample below.","与降雨动画共用方案选择。源码算例的输入条件请在下方单独设置。")
        :t("Each scheme uses the same rain and initial relative wetness. The four-layer demo omits channel routing and the full Noah-MP integration.","同一次对比中，各方案共用降雨和初始相对湿度。演示使用四层土柱，不计算河道汇流，未运行完整 Noah-MP。")}</p>
    <div className="run-config">
      <div className="rn-choice">
        <ComparisonPicker options={comparisonOptions} comparison={comparison}/>
        <details className="run-presets"><summary>{t("Try a pair of schemes","试试预设方案组合")}</summary>
          <div className="ml-quick-compare">{comparePresets.map(preset=><button key={preset.name} type="button"
            aria-pressed={baseline===preset.baseline&&comparisons.length===1&&comparisons[0]===preset.alternative}
            onClick={()=>comparison.setGroup(preset.baseline,[preset.alternative])}>{t(preset.name,preset.zh)}</button>)}
          </div>
        </details>
      </div>
      {!routine&&!batch&&<EventToolbar event={forcing} custom={customRain} onSelect={selectForcing} onImport={importForcing} onPrinciples={()=>setPlaying(false)}/>}
      {(batch||routine)&&<a className="back-rain" href="#process-lab">{t("Back to rainfall and soil settings","返回降雨与土壤设置")} →</a>}
    </div>
    {!routine&&!batch&&forcing&&<details className="run-event-detail"><summary>{t("Station, rainfall totals and peak","查看站点、降雨总量与峰值")} · {eventDisplay?.title}</summary><EventCard event={forcing} onTime={scrub}/></details>}
    </details>
    {showTimeline&&<div className="run-point">
      <label>{t("Inspect time","查看时刻")} <input type="range" min={0} max={baselineFrames.length-1} value={frameIndex} step={1}
         aria-valuetext={clock} onChange={event=>scrub(+event.target.value*step)}/></label>
      <strong>{clock}</strong><span>{t("Rain","降雨")} {fixed(currentBaseline.rain,2)} mm/h</span>
    </div>}
    <div hidden={!stage}>
    <div className="ml-main-grid">
      <section className="ml-white-panel ml-control" aria-label={t("Shared conditions","共同条件")}>
        <div className="ml-panel-heading"><h2>{forcing?t("Soil settings","土壤设置"):t("Rain and soil","降雨与土壤")}</h2></div>
        {!forcing&&<><div className="ml-presets" aria-label={t("Rainfall and soil scenarios","降雨与土壤情景")}>
          {scenarios.map(s=><button type="button" key={s.name} aria-pressed={activePreset===s.name} onClick={()=>{
            setPlaying(false);
            setTime(Math.min(.75,s.duration));
            setConditions(({boundary})=>({rain:s.rain,duration:s.duration,wetness:s.wetness,conductivity:s.conductivity,boundary}));
          }}>{t(s.name,scenarioNames[s.name]??s.name)}</button>)}
        </div>
        <Range label={t("Rainfall intensity","降雨强度")} min={1} max={70} step={1} value={conditions.rain} unit="mm/h" onChange={v=>tune("rain",v)}/>
        <Range label={t("Rainfall duration","降雨历时")} min={.5} max={6} step={.25} value={conditions.duration} unit="h" onChange={v=>tune("duration",v)}/></>}
        <Range label={t("Initial soil wetness","初始土壤湿度")} min={15} max={96} step={1} value={conditions.wetness} unit="%" onChange={v=>tune("wetness",v)}/>
        <Range label={t("Saturated hydraulic conductivity","饱和导水率")} min={4} max={36} step={1} value={conditions.conductivity} unit="mm/h" onChange={v=>tune("conductivity",v)}/>
        {linked&&<div className="rl-quick">
          <strong>{t("Compare with ","对照基准 ")}{baseline}</strong>
          <div>{comparisonOptions.map(({id,label})=><button key={id} type="button" title={label} aria-label={label}
            disabled={id===baseline} aria-pressed={selected.includes(id)}
            onClick={()=>{setPlaying(false);comparison.toggleComparison(id);}}>{id}</button>)}</div>
          <small>{t("Select any other scheme to add or remove it. Change the baseline above.","点选其他方案即可加入或移除。基准在上方更换。")}</small>
        </div>}
        <div className="ml-rain-total"><CloudRain size={20}/><span>{t("Total rainfall","总降雨量")}</span><strong>{fixed(forcing?rainStats(forcing).total:conditions.rain*conditions.duration,1)} <small>mm</small></strong></div>
        {forcing&&<p className="ml-control-note ml-event-initial">{t("All selected schemes use the same rainfall record. Adjust the assumed soil wetness and conductivity to explore sensitivity.","所有选定方案使用同一降雨记录。调整假定的初始土壤湿度和导水率，探索结果的敏感性。")}</p>}
        {hasMMF&&<div className="ml-boundary">
          <Select label={t("RUN5 neighboring aquifer","RUN5 相邻含水层")}>
            <select value={conditions.boundary} onChange={event=>tune("boundary",event.target.value as Boundary)}>
              <option value="closed">{t("No lateral exchange","无侧向交换")}</option><option value="higher">{t("Higher neighboring head","相邻水头较高")}</option><option value="lower">{t("Lower neighboring head","相邻水头较低")}</option>
            </select>
          </Select>
          <p className="ml-control-note">{t("Lateral exchange uses an illustrative boundary. The full MMF calculation depends on the host model and its forcing.","侧向交换采用演示用的边界条件。完整 MMF 计算取决于宿主模型及其驱动。")}</p>
        </div>}
      </section>
      <section id="run-stage" className="ml-stage" aria-label={t("Synchronized soil column comparison","同步对比土柱")}>
        <div className="ml-timeline comparison-timeline">
          <div className="ml-play-controls">
            <button className="ml-play" type="button" onClick={togglePlayback}>{playing?<Pause size={16} fill="currentColor"/>:<Play size={16} fill="currentColor"/>}{playing?t("Pause","暂停"):time>=end?t("Replay","重播"):t("Play","播放")}</button>
            <button className="ml-rewind" type="button" aria-label={t("Back to the start","返回起点")} title={t("Back to the start","返回起点")} onClick={()=>scrub(0)}><RotateCcw size={17}/></button>
          </div>
          <div className="ml-scrubber">
            <input type="range" min={0} max={baselineFrames.length-1} step={1} value={frameIndex} aria-label={t("Simulation time","模拟时间")}
              aria-valuetext={clock} onChange={event=>scrub(Number(event.target.value)*step)}/>
            <div className="ml-time-labels"><span>0 h</span><span>{forcing?t("Rainfall record","降雨记录"):t(`${conditions.duration} h of rain`,`降雨 ${conditions.duration} 小时`)}</span><span>{fixed(end,2)} h</span></div>
          </div>
          <div className={"ml-stage-status"+(inStorm?" ml-in-storm":"")}><span/>{stageState}</div>
          <output className="ml-clock" aria-label={t("Elapsed time","已过时间")} aria-live="off">{fixed(currentBaseline.time,2)} <small>h</small></output>
          <select className="ml-speed" aria-label={t("Playback speed","播放速度")} value={speed} onChange={event=>setSpeed(Number(event.target.value))}>
            <option value={.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option>
          </select>
        </div>
        {eventDisplay&&<div className="ml-event-clock"><time>{eventClock}</time><span>{eventDisplay.clockLabel} · {frameIndex===0?t("Start of rainfall record","降雨记录开始"):<>{t("Rainfall intensity","降雨强度")} <b>{fixed(currentBaseline.rain,2)} mm/h</b></>}</span></div>}
        <div className="ml-view-options">
          <div className="ml-flow-legend" role="group" aria-label={t("Flux legend","通量图例")}>
          <span className="rn-trace">{t("Highlight","突出显示")}</span>
          {(Object.keys(flowLabels) as Flow[]).filter(flow=>flow!=="lateral"||includeLateral).map(flow=><button type="button" key={flow}
            aria-pressed={activeFocus===flow} onClick={()=>setFocus(old=>old===flow?null:flow)}>
            <i style={{background:colors[flow]}}/>{t(...flowLabels[flow])}</button>)}
          </div>
          <div className="ml-illustration-controls">
            {selected.length>1&&<button type="button" className="rn-enlarge" aria-pressed={enlarged} onClick={()=>setEnlarged(v=>!v)}>
              {enlarged?t("Side by side","并排"):t("Enlarge","放大")}
            </button>}
            <button type="button" aria-pressed={animateStep} className="ml-animate-step"
              title={t("Animate flows while keeping the simulation time fixed","固定当前模拟时间，循环展示此刻的水流")}
              onClick={()=>{setPlaying(false);setAnimateStep(value=>!value);}}>
              {animateStep?<Pause size={15}/>:<Waves size={15}/>}{t("Animate this step","定格演示")}
            </button>
          </div>
        </div>
        {activeFocus&&<p className="ml-stage-note">{t(...flowDescriptions[activeFocus])}</p>}
        <div className="ml-scenes comparison-scenes" data-count={selected.length} data-enlarged={enlarged}>
          {snapshots.map(({id,frame},index)=><Scene key={id} index={index} id={id} frame={frame} phase={linked?phase:undefined}
            camera={camera} rotate={rotate} focus={activeFocus} playing={playing||animateStep} arrows={arrows} clock={motionClock.current}/>)}
        </div>
        {linked&&active&&<Suspense fallback={<p className="ml-valley-note">{t("Loading equations…","正在排版公式…")}</p>}>
          <LiveWork snapshots={snapshots} ends={simulations.map(({id,frames})=>({id,frame:frames.at(-1)!}))}
            phase={phase} selectPhase={v=>{setPhase(v);setFocus(v===1?"surface":v===2?"infiltration":"subsurface");}}
            index={frameIndex} count={baselineFrames.length-1} seek={i=>scrub(i*step)}
            playing={playing} toggle={togglePlayback}/>
        </Suspense>}
        <div className="rn-view">
          <div className="ml-illustration-controls">
            <button type="button" aria-pressed={arrows} onClick={()=>setArrows(value=>!value)}>
              <MoveDownRight size={15}/>{t("Flow arrows","流向箭头")}
            </button>
          </div>
          <span>{t("Drag to rotate","拖动旋转")}</span>
          <div className="ml-stage-tools" role="group" aria-label={t("View controls","视角控制")}>
            <button type="button" aria-label={t("Rotate left","向左旋转")} title={t("Rotate left","向左旋转")} onClick={()=>rotate(-.2,0)}><ChevronLeft size={17}/></button>
            <button type="button" aria-label={t("Rotate right","向右旋转")} title={t("Rotate right","向右旋转")} onClick={()=>rotate(.2,0)}><ChevronRight size={17}/></button>
            <button type="button" aria-label={t("Reset view","重置视角")} title={t("Reset view","重置视角")} onClick={()=>setCamera(defaultCamera)}><RotateCcw size={15}/></button>
          </div>
        </div>
        <p className="ml-valley-note">{animateStep&&<strong>{t("Time held. ","时间已固定。")}</strong>}{t("Darker soil is wetter. Stream width illustrates surface runoff. Terrain and flow speeds are schematic. No channel routing is included.","土色越深表示土壤越湿，溪流宽度随地表产流强度变化。地形和流速为示意，未计算河道汇流。")}</p>
      </section>
    </div>
    </div>
    {linkInvalid&&routeHash.startsWith(factorPrefix) ? <p role="alert">{t("Incomplete experiment link.","试验链接不完整，无法还原。")} <a href={"./?lang="+language+"&event=demo&lesson=params#run-factors"}>{t("Open the example","打开默认示例")} →</a></p>
      : <FactorLab key={factorRoute.revision} start={factorRoute.setup} active={active&&section==="run-factors"} selected={selected} conditions={conditions} forcing={forcing}/>}
    <div hidden={section!=="run-parameters"}><ParameterLab selected={selected} conditions={conditions} forcing={forcing}/></div>
    <div hidden={section!=="run-bridge"}><ProcessBridge snapshots={snapshots}/></div>
    <div hidden={!routine}><RoutineLab selected={selected}/></div>
    <section id="run-results" hidden={section!=="run-results"} className="ml-results-grid" aria-label={t("Time series and water balance","时间序列与水量平衡")} data-count={selected.length}>
      <div className="ml-white-panel ml-chart-panel">
        <div className="ml-panel-heading">
          <div><h3>{t("Flux and storage over time","通量与蓄水量的时间变化")}</h3><p>{showDifference
            ? t(`Each line shows the scheme value minus the ${baseline} baseline at the same time.`,`各曲线表示各方案相对于基准方案 ${baseline} 同一时刻的差值。`)
            : t("Pick a time to update the water balance. Return to Animation to inspect that moment.","点选图中时刻，同步更新水量平衡。回到「降雨动画」可查看那一刻的土柱。")}</p></div>
          <select aria-label={t("Chart variable","图表变量")} value={metric} onChange={event=>setMetric(event.target.value as RunMetric)}>
            {runMetrics.map(value=><option key={value} value={value}>{t(value,metricNames[value])}</option>)}
          </select>
        </div>
        <div className="ml-chart-controls">
          <ComparisonLegend items={series.map((line,index)=>({index,label:line.label}))}/>
          {metric!=="Storage change"&&<div className="ml-toggle"><button type="button" aria-pressed={!cumulative} onClick={()=>setCumulative(false)}>{t("Rate","通量率")}</button>
            <button type="button" aria-pressed={cumulative} onClick={()=>setCumulative(true)}>{t("Cumulative","累计量")}</button></div>}
        </div>
        {comparisons.length>0&&<label className="ml-check">
          <input type="checkbox" checked={showDifference} onChange={event=>setDifference(event.target.checked)}/>
          {t("Show differences from baseline","显示相对基准的差值")}
        </label>}
        {forcing&&<div className="ml-event-hyetograph"><h4>{t("Shared rainfall input","共同的降雨输入")}</h4><Plot series={rainSeries} minX={0} maxX={end} unit="mm/h" xUnit={t("Elapsed time (h)","已过时间（h）")}
          cursor={currentBaseline.time} onScrub={scrub} label={t("Rainfall intensity by interval with the selected time highlighted","分时段降雨强度，所选时刻已高亮")}/></div>}
        <Plot exportCanvas={curveCanvas} series={series} minX={0} maxX={end} rainEnd={forcing?undefined:conditions.duration} unit={unit}
          xUnit={t("Time (h)","时间（h）")} cursor={currentBaseline.time} onScrub={scrub}
          label={t(metric+(showDifference?" difference from "+baseline:" for "+selected.join(", ")),showDifference?`${metricLabel}相对 ${baseline} 的差值`:`${selected.join("、")} 的${metricLabel}`)}/>
        <div className="ml-curve-exports">
          <button className="ml-export-button" type="button" onClick={()=>void exportChart()}><Download size={15}/> {t("Chart PNG","图表 PNG")}</button>
          <button className="ml-export-button" type="button" onClick={()=>downloadCurveCsv(series,{metric:metricLabel,mode:cumulativeView?"cumulative":"rate",unit,forcing,difference:showDifference},exportPrefix+t("-time-series.csv","-时间序列.csv"),language)}><Download size={15}/> {t("Time-series CSV","时间序列 CSV")}</button>
        </div>
        {chartError&&<p className="ml-export-error" role="alert">{t("The chart image could not be generated. The time-series CSV is available below.","无法生成图表图像。仍可下载时间序列 CSV。")}</p>}
      </div>
      <Budget snapshots={snapshots} showLateral={includeLateral} filename={exportPrefix+t("-water-balance.csv","-水量平衡.csv")}/>
    </section>
    {section==="run-principles"&&<RunPrinciples snapshots={snapshots} boundary={conditions.boundary} clock={clock}
      onFocus={flow=>{setFocus(flow);setPlaying(false);}}/>}
    <div hidden={!batch}>
    <EventComparison key={crossRoute.revision} baseline={baseline} comparisons={comparisons} conditions={conditions}
      customRain={customRain} restored={shared} restoreInvalid={crossRoute.invalid}/>
    </div>
    {(stage||section==="run-results"||section==="run-principles")&&<>
    <div className="ml-share-row">
      {linked&&<a className="rn-next" href="#run-source">{t("Compare with the compiled model","与 Noah-MP 源码计算对照")} →</a>}
      {stage?<a className="rn-next" href="#run-results">{t("See results and export data","查看结果与导出数据")} →</a>:
        <a className="rn-next" href="#process-lab">{t("Back to animation","返回降雨动画")} →</a>}
      <button type="button" className="ml-export-button" onClick={()=>void copyExperiment()}><Link2 size={16}/> {t("Copy experiment link","复制试验链接")}</button>
      {!shareMessage && forcing?.id==="custom" && <p>{t("Imported rainfall values and the event name are included in the link.","链接包含导入的降雨量和事件名称。")}</p>}
      {shareMessage && <p role="status">{t(shareMessage,shareMessages[shareMessage]??shareMessage)}</p>}
      {linkInvalid && <p role="alert">{t("This experiment link could not be restored. Check that you have the complete link.","无法恢复此试验。请检查链接是否完整。")}</p>}
      {manualLink && <textarea rows={2} readOnly aria-label={t("Experiment link","试验链接")} value={localizeShareUrl(manualLink,language)} onFocus={event=>event.currentTarget.select()}/>}
    </div>
    </>}
    {!routine&&<details className="ml-method ml-white-panel">
      <summary>{t("Calculation notes and references","计算说明与参考资料")}</summary>
      <p>{t(`All selected schemes share the liquid input, initial soil wetness and saturated hydraulic conductivity. Initial wetness is expressed as a fraction of saturated water content. The time step is ${fixed(step*60,2)} minutes.`,`所选方案的液态水输入、初始土壤湿度和饱和导水率相同。初始湿度以饱和含水量的百分比表示。时间步长为 ${fixed(step*60,2)} 分钟。`)}{" "}{forcing?t("Rainfall is spread uniformly within each recorded interval. The simulation ends with the record.","各记录时段内部采用均匀降雨，模拟在记录结束时停止。"):t(`The simulation continues for ${drainHours} hours after the rain stops.`,`降雨停止后继续模拟 ${drainHours} 小时。`)}{" "}{t("Each scheme partitions the incoming water. Water beyond the surface layer's storage and downward transfer capacity is tracked as overflow.","各方案分别分配输入水量。超过表层蓄水和向下传输容量的水量计为溢流。")}</p>
      <p>{t(`The demo pairs surface and subsurface schemes with the same number. Noah-MP ${version} configures these through`,`演示将编号相同的地表和地下方案配对。Noah-MP ${version} 的对应开关为`)} <code>OptRunoffSurface</code> {t("and","与")} <code>OptRunoffSubsurface</code>{t(". The diagrams represent processes within a grid cell. The calculations use a simplified four-layer soil column and aquifer. This setup omits evapotranspiration, frozen soil, canopy interception and channel routing.","。图示对应网格单元内的过程。计算采用简化的四层土柱和含水层，省略蒸散发、冻土、冠层截留和河道汇流。")}</p>
      <p>{t("Simplified relationships determine water-table depth, fluxes between layers and RUN5 lateral exchange. RUN8 illustrates infiltration excess with a Philip-type infiltration capacity. The full Dynamic VIC scheme also couples subgrid storage and infiltration capacity distributions.","地下水位埋深、层间通量和 RUN5 侧向交换通过简化关系计算。RUN8 用 Philip 型入渗能力展示超渗产流。完整的动态 VIC 方案还耦合次网格蓄水容量和入渗能力的分布。")}</p>
      <div className="ml-sources">
        <a href={manualUrl+"#page=145"} target="_blank" rel="noreferrer">{t("Noah-MP v5.0 technical note · Soil hydrology","Noah-MP v5.0 技术说明 · 土壤水文")}</a>
        <a href={paperUrl} target="_blank" rel="noreferrer">{t("Model description (He et al., 2023)","模型说明（He 等，2023）")}</a>
        <a href={upstreamFile("src/SoilWaterMainMod.F90")} target="_blank" rel="noreferrer">{version} · {t("Runoff scheme dispatch","径流方案调用源码")}</a>
      </div>
    </details>}
  </section>;
}
