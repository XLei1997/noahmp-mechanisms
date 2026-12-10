import { useState } from "react";
import { BookOpen, Compass } from "lucide-react";
import { SchemeMark, fixed } from "./controls";
import type { Boundary, RunFrame } from "./runoff";
import type { RunId } from "./schemes";
import { runSchemes } from "./schemes";
import { colors } from "./terrain";
import type { Flow } from "./terrain";

const surfaceNames: Record<RunId,string> = {
  RUN1: "预报水位控制的饱和产流",
  RUN2: "平衡水位控制的饱和产流",
  RUN3: "Schaake 超渗分配",
  RUN4: "BATS 饱和面积分配",
  RUN5: "MMF 水位控制的饱和产流",
  RUN6: "VIC 可变容量产流",
  RUN7: "新安江张力水与自由水分配",
  RUN8: "动态 VIC 分配",
};
function drainageName(id:RunId) {
  if(id==="RUN1")return "含水层排泄";
  if(id==="RUN2")return "平衡水位控制的地下出流";
  if(id==="RUN5")return "MMF 示意地下排泄";
  return "土柱底部自由排水";
}

type Outlet = {
  label: string;
  amount: number;
  flow: "surface" | "subsurface";
};

const epsilon = 1e-9;
const active = (value:number) => Math.abs(value) > epsilon;
const pretty = (value:number) => active(value) && Math.abs(value)<.005 ? (value>0?"<0.01":">−0.01") : fixed(value,2);
const formatDriver = (value:number|null, unit:string, scale=1) => value==null ? "待确认" : fixed(value*scale,2)+" "+unit;

function runoffOutlets(id:RunId, frame:RunFrame, cumulative:boolean):Outlet[] {
  const values = cumulative ? frame.totals : frame;
  const surface:Outlet[] = values.saturationExcess!=null && values.infiltrationExcess!=null && id==="RUN8"
    ? [
      {label:"动态 VIC 饱和超量",amount:values.saturationExcess,flow:"surface"},
      {label:"动态 VIC 入渗超量",amount:values.infiltrationExcess,flow:"surface"},
    ]
    : [{label:surfaceNames[id],amount:values.partitionRunoff,flow:"surface"}];
  return [
    ...surface,
    {label:"土层储水上限溢流",amount:values.storageOverflow,flow:"surface"},
    {label:drainageName(id),amount:values.subsurface,flow:"subsurface"},
  ];
}

function largestOutlet(outlets:Outlet[]) {
  const largest=Math.max(...outlets.map(row=>row.amount));
  return active(largest)?outlets.filter(row=>Math.abs(row.amount-largest)<=epsilon):[];
}

function DriverEvidence({id,frame}:{id:RunId;frame:RunFrame}) {
  const { wetness, shallowWetness, depth }=frame.drivers;
  if(id==="RUN3")return <span>雨强 <b>{fixed(frame.rain)} mm/h</b>，有效入渗容量 <b>{formatDriver(frame.effectiveInfiltration,"mm/h")}</b>。Schaake 关系以二者计算地表分配。</span>;
  if(id==="RUN4")return <span>土柱相对湿润度 <b>{fixed(wetness*100)}%</b> 的四次方给出饱和面积 <b>{formatDriver(frame.area,"%",100)}</b>。</span>;
  if(id==="RUN6")return <span>浅层相对湿润度 <b>{fixed(shallowWetness*100)}%</b>，诊断饱和面积 <b>{formatDriver(frame.area,"%",100)}</b>。产流由持水容量分布与本步来水共同决定。</span>;
  if(id==="RUN7")return <span>浅层相对湿润度 <b>{fixed(shallowWetness*100)}%</b>，教学田间持水阈值为饱和含水量的 <b>57%</b>。超过该阈值的部分进入自由水分配。</span>;
  if(id==="RUN8")return <span>浅层相对湿润度 <b>{fixed(shallowWetness*100)}%</b>，Philip 型入渗能力 <b>{formatDriver(frame.effectiveInfiltration,"mm/h")}</b>。分别诊断饱和超量和入渗超量。</span>;
  return <span>{id==="RUN2"?"诊断":"预报"}水位埋深 <b>{formatDriver(depth,"m")}</b>，由水位估算饱和面积 <b>{formatDriver(frame.area,"%",100)}</b>。</span>;
}

function PathwayRow({label,amount,kind,unit,onFocus,detail,used=active(amount)}:{
  label:string;amount:number;kind:Flow;unit:string;onFocus:(flow:Flow)=>void;detail?:string;used?:boolean;
}) {
  return <li className={"ml-pathway"+(used?" ml-pathway-active":"")}>
    <span className="ml-pathway-dot" style={{background:colors[kind]}}/>
    <div className="ml-pathway-name">
      {used?<a href="#run-stage" onClick={()=>onFocus(kind)} title="在剖面中突出显示">{label}</a>:<span>{label}</span>}
      {detail&&<small>{detail}</small>}
    </div>
    <span className="ml-pathway-status">{used?"有通量":"通量为零"}</span>
    <strong className="ml-pathway-number">{pretty(amount)} <small>{unit}</small></strong>
  </li>;
}

function PrincipleCard({side,id,frame,cumulative,boundary,onFocus}:{
  side:"A"|"B";id:RunId;frame:RunFrame;cumulative:boolean;boundary:Boundary;onFocus:(flow:Flow)=>void;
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
      <div><h3><SchemeMark side={side}/>{scheme.id} · {scheme.name}</h3><p>{scheme.family}</p></div>
    </div>
    <div className="ml-diagnosis-feature">
      <span>{cumulative?"截至当前":"当前时步"}的最大产流分量</span>
      <strong>{top.length ? top.map(row=>row.label).join(" / ") : "暂无产流"}</strong>
      {top.length>0&&<small>{pretty(top[0].amount)} {unit} · 占本方案总产流 {fixed(top[0].amount/runoffTotal*100,1)}%{top.length>1?"（各并列项）":""}</small>}
    </div>
    <div className="ml-driver"><span>本步判据</span><p>{frame.time===0?"当前处于输入起点。向前推进时间轴查看第一步计算。":<DriverEvidence id={id} frame={frame}/>}</p></div>
    <h4 className="ml-pathway-heading">地表与地下产流</h4>
    <ul className="ml-pathways">
      {outlets.map(row=><PathwayRow key={row.label} label={row.label} kind={row.flow} amount={row.amount} unit={unit} onFocus={onFocus}/>)}
    </ul>
    <h4 className="ml-pathway-heading">内部转移与边界交换</h4>
    <ul className="ml-pathways">
      <PathwayRow label="地表入渗" kind="infiltration" amount={values.infiltration} unit={unit} onFocus={onFocus}/>
      {recharge&&<PathwayRow label="含水层补给" kind="subsurface" amount={values.recharge} unit={unit} onFocus={onFocus}/>}
      {id==="RUN5"&&boundary!=="closed"&&<PathwayRow label="邻格地下水交换" kind="lateral" amount={lateralIn-lateralOut} unit={unit} onFocus={onFocus}
        detail={"净流入量。流入 "+pretty(lateralIn)+"、流出 "+pretty(lateralOut)+" "+unit} used={active(lateralIn)||active(lateralOut)}/>}
      {id==="RUN5"&&boundary==="closed"&&<li className="ml-pathway ml-pathway-off"><span className="ml-pathway-dot"/><span>邻格地下水交换</span><span className="ml-pathway-status">边界已关闭</span></li>}
    </ul>
    <details className="ml-why">
      <summary>展开方案原理与源码</summary>
      <dl>
        <div><dt>用到的状态</dt><dd>{scheme.input}</dd></div>
        <div><dt>地表分配</dt><dd>{scheme.partition}</dd></div>
        <div><dt>地下出口</dt><dd>{scheme.drainage}</dd></div>
      </dl>
      <p className="ml-equation">{scheme.formula}</p>
      <p>{scheme.question}</p>
      <p><code>{scheme.code}</code></p>
    </details>
  </article>;
}

export default function RunPrinciples({a,b,left,right,boundary,clock,onFocus}:{
  a:RunId;b:RunId;left:RunFrame;right:RunFrame;boundary:Boundary;clock:string;onFocus:(flow:Flow)=>void;
}) {
  const [cumulative,setCumulative]=useState(false);
  return <section id="run-principles" className="ml-diagnosis" aria-labelledby="run-principle-title">
    <div className="ml-diagnosis-heading">
      <div>
        <p className="ml-kicker"><BookOpen size={16}/>方案原理与过程诊断</p>
        <h2 id="run-principle-title">哪些过程在起作用？</h2>
        <p>{clock} · 点击通量名称可在立体剖面中查看对应路径。</p>
      </div>
      <div className="ml-diagnosis-actions">
        <a href="#run-stage" className="ml-return-stage"><Compass size={15}/>回到剖面</a>
        <div className="ml-toggle" role="group" aria-label="过程诊断时段">
          <button type="button" aria-pressed={!cumulative} onClick={()=>setCumulative(false)}>当前时步</button>
          <button type="button" aria-pressed={cumulative} onClick={()=>setCumulative(true)}>累计至当前</button>
        </div>
      </div>
    </div>
    <div className="ml-mechanism-grid">
      <PrincipleCard side="A" id={a} frame={left} cumulative={cumulative} boundary={boundary} onFocus={onFocus}/>
      <PrincipleCard side="B" id={b} frame={right} cumulative={cumulative} boundary={boundary} onFocus={onFocus}/>
    </div>
    <p className="ml-diagnosis-note">有通量表示该路径在本次演示计算中参与。产流占比以地表与地下产流之和为分母。入渗、补给与邻格交换单独列出。</p>
  </section>;
}
