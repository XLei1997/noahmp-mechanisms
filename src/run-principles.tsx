import { useState } from "react";
import { BookOpen, Compass } from "lucide-react";
import { fixed } from "./controls";
import { SchemeBadge } from "./comparison";
import type { Boundary, RunFrame } from "./runoff";
import type { RunId } from "./schemes";
import { useTranslation } from "./i18n";
import { localizeScheme } from "./localize-data";
import { colors } from "./terrain";
import type { Flow } from "./terrain";

type Translate = ReturnType<typeof useTranslation>["t"];
const surfaceNames: Record<RunId,[string,string]> = {
  RUN1: ["Saturation excess (prognostic water table)","蓄满产流（预报地下水位）"],
  RUN2: ["Saturation excess (equilibrium water table)","蓄满产流（平衡地下水位）"],
  RUN3: ["Schaake infiltration excess","Schaake 超渗产流"],
  RUN4: ["BATS saturated-area runoff","BATS 饱和区产流"],
  RUN5: ["MMF saturation excess","MMF 蓄满产流"],
  RUN6: ["VIC runoff from variable storage capacity","VIC 可变蓄水容量产流"],
  RUN7: ["Xinanjiang tension and free water","新安江模型的张力水与自由水分配"],
  RUN8: ["Dynamic VIC surface partition","动态 VIC 地表水量分配"],
};
function drainageName(id:RunId,t:Translate) {
  if(id==="RUN1")return t("Aquifer discharge","含水层排泄");
  if(id==="RUN2")return t("Equilibrium water-table discharge","平衡水位下的地下排泄");
  if(id==="RUN5")return t("Illustrative MMF subsurface discharge","MMF 地下排泄（演示）");
  return t("Free drainage at the column base","土柱底部自由排水");
}

type Outlet = {
  label: string;
  amount: number;
  flow: "surface" | "subsurface";
};

const epsilon = 1e-9;
const active = (value:number) => Math.abs(value) > epsilon;
const pretty = (value:number) => active(value) && Math.abs(value)<.005 ? (value>0?"<0.01":">−0.01") : fixed(value,2);
const formatDriver = (value:number|null,unit:string,t:Translate,scale=1) => value==null ? t("Unconfirmed","待确认") : fixed(value*scale,2)+(unit==="%"?"":" ")+unit;

function runoffOutlets(id:RunId,frame:RunFrame,cumulative:boolean,t:Translate):Outlet[] {
  const values = cumulative ? frame.totals : frame;
  const surface:Outlet[] = values.saturationExcess!=null && values.infiltrationExcess!=null && id==="RUN8"
    ? [
      {label:t("Dynamic VIC saturation excess","动态 VIC 蓄满产流"),amount:values.saturationExcess,flow:"surface"},
      {label:t("Dynamic VIC infiltration excess","动态 VIC 超渗产流"),amount:values.infiltrationExcess,flow:"surface"},
    ]
    : [{label:t(...surfaceNames[id]),amount:values.partitionRunoff,flow:"surface"}];
  return [
    ...surface,
    {label:t("Soil storage overflow","土壤蓄水溢流"),amount:values.storageOverflow,flow:"surface"},
    {label:drainageName(id,t),amount:values.subsurface,flow:"subsurface"},
  ];
}

function largestOutlet(outlets:Outlet[]) {
  const largest=Math.max(...outlets.map(row=>row.amount));
  return active(largest)?outlets.filter(row=>Math.abs(row.amount-largest)<=epsilon):[];
}

function DriverEvidence({id,frame}:{id:RunId;frame:RunFrame}) {
  const { t }=useTranslation();
  const { wetness, shallowWetness, depth }=frame.drivers;
  const shallow=fixed(shallowWetness*100)+"%";
  const area=formatDriver(frame.area,"%",t,100);
  const capacity=formatDriver(frame.effectiveInfiltration,"mm/h",t);
  const waterTable=formatDriver(depth,"m",t);
  if(id==="RUN3")return <span>{t(`The Schaake partition uses the rainfall intensity of ${fixed(frame.rain)} mm/h and effective infiltration capacity of ${capacity}.`,`Schaake 方案按 ${fixed(frame.rain)} mm/h 的降雨强度与 ${capacity} 的有效入渗能力分配水量。`)}</span>;
  if(id==="RUN4")return <span>{t(`Raising the soil column's relative wetness of ${fixed(wetness*100)}% to the fourth power gives a saturated area of ${area}.`,`将土柱相对湿度 ${fixed(wetness*100)}% 转为比例后取四次方，得到饱和面积占比 ${area}。`)}</span>;
  if(id==="RUN6")return <span>{t(`Shallow-soil relative wetness is ${shallow} with an estimated saturated area of ${area}. Runoff depends on incoming water and the distribution of storage capacity.`,`浅层土壤相对湿度为 ${shallow}，估算饱和面积占比为 ${area}。产流取决于入水量和蓄水容量的空间分布。`)}</span>;
  if(id==="RUN7")return <span>{t(`Shallow-soil relative wetness is ${shallow}. Water above the demo's field capacity of 57% of saturation enters the free-water partition.`,`浅层土壤相对湿度为 ${shallow}。含水量超过田间持水量的部分进入自由水分配。演示将田间持水量设为饱和含水量的 57%。`)}</span>;
  if(id==="RUN8")return <span>{t(`Shallow-soil relative wetness is ${shallow} and Philip-type infiltration capacity is ${capacity}. The scheme calculates saturation and infiltration excess separately.`,`浅层土壤相对湿度为 ${shallow}，Philip 型入渗能力为 ${capacity}。方案分别计算蓄满产流和超渗产流。`)}</span>;
  return <span>{t(`The ${id==="RUN2"?"diagnosed":"prognostic"} water table is ${waterTable} below the surface, giving an estimated saturated area of ${area}.`,`${id==="RUN2"?"诊断":"预报"}地下水位埋深为 ${waterTable}，相应的估算饱和面积占比为 ${area}。`)}</span>;
}

function PathwayRow({label,amount,kind,unit,onFocus,detail,used=active(amount)}:{
  label:string;amount:number;kind:Flow;unit:string;onFocus:(flow:Flow)=>void;detail?:string;used?:boolean;
}) {
  const { t }=useTranslation();
  return <li className={"ml-pathway"+(used?" ml-pathway-active":"")}>
    <span className="ml-pathway-dot" style={{background:colors[kind]}}/>
    <div className="ml-pathway-name">
      {used?<a href="#run-stage" onClick={()=>onFocus(kind)} title={t("Highlight in the soil column","在土柱中高亮")}>{label}</a>:<span>{label}</span>}
      {detail&&<small>{detail}</small>}
    </div>
    <span className="ml-pathway-status">{used?t("Active","有通量"):t("Zero","零通量")}</span>
    <strong className="ml-pathway-number">{pretty(amount)} <small>{unit}</small></strong>
  </li>;
}

function PrincipleCard({index,id,frame,cumulative,boundary,onFocus}:{
  index:number;id:RunId;frame:RunFrame;cumulative:boolean;boundary:Boundary;onFocus:(flow:Flow)=>void;
}) {
  const { language,t }=useTranslation();
  const scheme=localizeScheme(id,language);
  const unit=cumulative?"mm":"mm/h";
  const values=cumulative?frame.totals:frame;
  const outlets=runoffOutlets(id,frame,cumulative,t);
  const top=largestOutlet(outlets);
  const runoffTotal=values.surface+values.subsurface;
  const recharge=id==="RUN1"||id==="RUN5";
  const lateralIn=cumulative?frame.totals.lateralIn:Math.max(0,frame.lateral);
  const lateralOut=cumulative?frame.totals.lateralOut:Math.max(0,-frame.lateral);
  return <article className="ml-white-panel ml-diagnosis-card">
    <div className="ml-panel-heading">
      <div><h3><SchemeBadge index={index}/>{id} · {scheme.name}</h3><p>{scheme.family}</p></div>
    </div>
    <div className="ml-diagnosis-feature">
      <span>{cumulative?t("Largest runoff contribution through this time","截至此时贡献最大的径流分量"):t("Largest runoff contribution at this step","当前步贡献最大的径流分量")}</span>
      <strong>{top.length ? top.map(row=>row.label).join(" / ") : t("No runoff","未产生径流")}</strong>
      {top.length>0&&<small>{pretty(top[0].amount)} {unit} · {t(`${fixed(top[0].amount/runoffTotal*100,1)}% of this scheme's total runoff${top.length>1?" (each tied component)":""}`,`${top.length>1?"各并列分量均占":"占"}该方案径流总量的 ${fixed(top[0].amount/runoffTotal*100,1)}%`)}</small>}
    </div>
    <div className="ml-driver"><span>{t("Controls at this step","当前步的控制因素")}</span><p>{frame.time===0?t("Advance the timeline to inspect the first calculation step.","推进时间轴以查看第一个计算步。"):<DriverEvidence id={id} frame={frame}/>}</p></div>
    <h4 className="ml-pathway-heading">{t("Surface and subsurface runoff","地表径流与地下径流")}</h4>
    <ul className="ml-pathways">
      {outlets.map(row=><PathwayRow key={row.label} label={row.label} kind={row.flow} amount={row.amount} unit={unit} onFocus={onFocus}/>)}
    </ul>
    <h4 className="ml-pathway-heading">{t("Internal transfers and boundary exchange","内部水量转移与边界交换")}</h4>
    <ul className="ml-pathways">
      <PathwayRow label={t("Infiltration","入渗")} kind="infiltration" amount={values.infiltration} unit={unit} onFocus={onFocus}/>
      {recharge&&<PathwayRow label={t("Aquifer recharge","含水层补给")} kind="subsurface" amount={values.recharge} unit={unit} onFocus={onFocus}/>}
      {id==="RUN5"&&boundary!=="closed"&&<PathwayRow label={t("Lateral groundwater exchange","地下水侧向交换")} kind="lateral" amount={lateralIn-lateralOut} unit={unit} onFocus={onFocus}
        detail={t(`Net inflow. In ${pretty(lateralIn)}, out ${pretty(lateralOut)} ${unit}.`,`净流入量。流入 ${pretty(lateralIn)}，流出 ${pretty(lateralOut)} ${unit}。`)} used={active(lateralIn)||active(lateralOut)}/>}
      {id==="RUN5"&&boundary==="closed"&&<li className="ml-pathway ml-pathway-off"><span className="ml-pathway-dot"/><span>{t("Lateral groundwater exchange","地下水侧向交换")}</span><span className="ml-pathway-status">{t("Closed boundary","封闭边界")}</span></li>}
    </ul>
    <details className="ml-why">
      <summary>{t("Scheme principle and model modules","方案原理与模型模块")}</summary>
      <dl>
        <div><dt>{t("Inputs","输入")}</dt><dd>{scheme.input}</dd></div>
        <div><dt>{t("Surface runoff","地表径流")}</dt><dd>{scheme.partition}</dd></div>
        <div><dt>{t("Drainage","排水")}</dt><dd>{scheme.drainage}</dd></div>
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
  const { t }=useTranslation();
  const [cumulative,setCumulative]=useState(false);
  return <section id="run-principles" className="ml-diagnosis" aria-labelledby="run-principle-title">
    <div className="ml-diagnosis-heading">
      <div>
        <p className="ml-kicker"><BookOpen size={16}/>{t("Process diagnostics","过程诊断")}</p>
        <h2 id="run-principle-title">{t("Which processes produce runoff?","哪些过程产生径流？")}</h2>
        <p>{clock} · {t("Select a flux to highlight its pathway across the soil columns.","选择一项通量可在土柱中高亮对应路径。")}</p>
      </div>
      <div className="ml-diagnosis-actions">
        <a href="#run-stage" className="ml-return-stage"><Compass size={15}/>{t("Soil columns","土柱演示")}</a>
        <div className="ml-toggle" role="group" aria-label={t("Diagnostic time window","诊断时段")}>
          <button type="button" aria-pressed={!cumulative} onClick={()=>setCumulative(false)}>{t("Current step","当前步")}</button>
          <button type="button" aria-pressed={cumulative} onClick={()=>setCumulative(true)}>{t("Cumulative","累计")}</button>
        </div>
      </div>
    </div>
    <div className="ml-mechanism-grid comparison-cards" data-count={snapshots.length}>
      {snapshots.map(({id,frame},index)=><PrincipleCard key={id} index={index} id={id} frame={frame}
        cumulative={cumulative} boundary={boundary} onFocus={onFocus}/>)}
    </div>
    <p className="ml-diagnosis-note">{t("Active pathways carry a simulated flux. Runoff shares use total surface and subsurface runoff as the denominator. The table shows infiltration, recharge and lateral exchange separately.","标记为有通量的路径在演示中输送水量。径流分量占比以地表和地下径流之和为分母。入渗、补给和侧向交换单独列出。")}</p>
  </section>;
}
