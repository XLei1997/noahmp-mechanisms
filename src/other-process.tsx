import { useMemo, useState } from "react";
import { BookOpen, CloudSnow, Sun, Wind } from "lucide-react";
import Plot from "./plot";
import ProcessVisual from "./process-visual";
import { Range, SchemeMark, Select, fixed } from "./controls";
import { canopyGap, details, frozenFraction, soilResistance, wetBulb } from "./process-math";
import type { Process } from "./process-math";
import { manualUrl } from "./schemes";

const configs = {
  PTP: { label:"雨雪相态", a:"PTP2", b:"PTP5", icon:CloudSnow, start:-8,end:8, step:.1, manual:"" },
  RAD: { label:"冠层辐射", a:"RAD1", b:"RAD3", icon:Sun, start:0,end:80, step:1, manual:"#page=53" },
  SFR: { label:"地表蒸发阻力", a:"SFR2", b:"SFR3", icon:Wind, start:10,end:100, step:1, manual:"#page=63" },
};
type Metrics = { label:string; value:string; unit:string }[];
type Output = { curve:number|null; art:number|null; secondary:number; artParameter:number; metrics:Metrics };

function pathwaySummary(kind:Process,id:string,out:Output) {
  const [first,second,third]=out.metrics;
  if(kind==="PTP") {
    if(out.art==null)return "等待外部固态比例。当前液态与固态水当量均为待确认。";
    const method=id==="PTP5" ? "本步湿球温度为 "+third.value+" °C。" : "";
    return "液态来水 "+first.value+" mm，固态来水 "+second.value+" mm（水当量）。"+method;
  }
  if(kind==="RAD")return "直射短波中 "+first.value+"% 通过间隙，"+third.value+"% 进入双流求解。散射短波中 "+second.value+"% 通过间隙。";
  const snow=id==="SFR1" ? "" : "积雪面积占 "+third.value+"%。";
  const layer=second.unit ? "估算干土层厚度为 "+second.value+" cm。" : "";
  return layer+snow+"当前有效地表阻力为 "+first.value+" s/m。";
}

export default function OtherProcess({kind}:{kind:Process}){
  const config=configs[kind], info=details[kind];
  const [left,setLeft]=useState(config.a),[right,setRight]=useState(config.b);
  const [x,setX]=useState(kind==="PTP"?1.5:kind==="RAD"?55:43);
  const [precip,setPrecip]=useState(24),[humidity,setHumidity]=useState(70),[pressure,setPressure]=useState(90);
  const [externalReady,setExternalReady]=useState(false),[external,setExternal]=useState(45);
  const [cover,setCover]=useState(65),[index,setIndex]=useState(3.0);
  const [snow,setSnow]=useState(30),[snowResistance,setSnowResistance]=useState(150);
  const options=info.schemes, hasExternal=left==="PTP4"||right==="PTP4";
  function result(id:string,input:number):Output {
    if(kind==="PTP"){
      const f=frozenFraction(id,input,humidity,pressure,externalReady?external:null);
      const missing=f==null;
      return {
        curve:missing?null:f*100, art:f, secondary:0, artParameter:0,
        metrics:[
          {label:"液态降水",value:missing?"待确认":fixed(precip*(1-f)),unit:missing?"":"mm"},
          {label:"固态降水水当量",value:missing?"待确认":fixed(precip*f),unit:missing?"":"mm"},
          {label:id==="PTP5"?"湿球温度":"固态比例",value:id==="PTP5"?fixed(wetBulb(input,humidity,pressure)):missing?"待确认":fixed(f*100,0),unit:id==="PTP5"?"°C":missing?"":"%"},
        ],
      };
    }
    if(kind==="RAD"){
      const gap=canopyGap(id,cover,input,index);
      return {
        curve:gap.direct*100, art:gap.direct, secondary:cover/100, artParameter:input,
        metrics:[
          {label:"直射间隙",value:fixed(gap.direct*100),unit:"%"},
          {label:"散射间隙",value:fixed(gap.diffuse*100),unit:"%"},
          {label:"进入双流的直射份额",value:fixed((1-gap.direct)*100),unit:"%"},
        ],
      };
    }
    const result=soilResistance(id,input,snow,snowResistance);
    const modelsLayer=id==="SFR1"||id==="SFR4";
    return {
      curve:result.resistance,art:snow/100,secondary:modelsLayer?result.dryThickness*240:0,artParameter:input/100,
      metrics:[
        {label:"地表阻力",value:fixed(result.resistance,0),unit:"s/m"},
        {label:"干土层厚度",value:modelsLayer?fixed(result.dryThickness*100,1):"不适用",unit:modelsLayer?"cm":""},
        {label:"积雪覆盖",value:fixed(snow,0),unit:"%"},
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
      <div><p className="ml-kicker"><Icon size={16}/>{config.label}</p><h2>{info.title}</h2><p>{info.intro}</p></div>
      <a className="ml-principles-entry" href={"#process-principles-"+kind}><BookOpen size={16}/>看原理</a>
    </div>
    <div className="ml-main-grid">
      <section className="ml-control ml-white-panel" aria-label={config.label+"条件"}>
        <div className="ml-panel-heading"><h3>共同输入</h3><span className="ml-pill">A / B</span></div>
        {kind==="PTP"&&<>
          <Range label="近地面气温" min={-8} max={8} step={.1} value={x} unit="°C" onChange={changeX}/>
          <Range label="总降水水当量" min={2} max={60} step={1} value={precip} unit="mm" onChange={setPrecip}/>
          <Range label="空气相对湿度" min={25} max={100} step={1} value={humidity} unit="%" onChange={setHumidity}/>
          <Range label="近地面气压" min={60} max={105} step={1} value={pressure} unit="kPa" onChange={setPressure}/>
          <div className="ml-control-note">PTP5 使用湿度和气压。PTP4 使用外部驱动的固态比例。</div>
          {hasExternal&&<div className="ml-boundary">
            <label className="ml-check"><input type="checkbox" checked={externalReady} onChange={e=>setExternalReady(e.target.checked)}/>提供外部固态比例</label>
            {externalReady&&<Range label="外部固态比例" min={0} max={100} step={1} value={external} unit="%" onChange={setExternal}/>}
          </div>}
        </>}
        {kind==="RAD"&&<>
          <Range label="太阳天顶角" min={0} max={80} step={1} value={x} unit="°" onChange={changeX}/>
          <Range label="植被覆盖率" min={0} max={100} step={1} value={cover} unit="%" onChange={setCover}/>
          <Range label="有效植被面积指数" min={0} max={7} step={.1} value={index} unit="m²/m²" onChange={setIndex}/>
          <div className="ml-control-note">示例树冠半径 2 m，高 3.2 m。天顶角越大，阳光越斜。</div>
        </>}
        {kind==="SFR"&&<>
          <Range label="表层相对液态含水量" min={10} max={100} step={1} value={x} unit="%" onChange={changeX}/>
          <Range label="积雪覆盖率" min={0} max={100} step={1} value={snow} unit="%" onChange={setSnow}/>
          {(left==="SFR4"||right==="SFR4")&&<Range label="雪面阻力（SFR4）" min={50} max={350} step={5} value={snowResistance} unit="s/m" onChange={setSnowResistance}/>}
          <div className="ml-control-note">示例表层厚 0.10 m，饱和含水量 0.45 m³/m³。含水量百分比相对于饱和含水量。</div>
        </>}
      </section>
      <div className="ml-stage ml-process-stage" aria-label={config.label+"方案对照"}>
        <div className="ml-stage-header">
          <div className="ml-stage-title"><Icon size={17}/><span>{config.label}对照</span></div>
          <span className="ml-stage-status"><span />共同输入</span>
        </div>
        <div className="ml-scenes">
          {selected.map(({side,id,set,out})=>{
            return <article className="ml-scene ml-process-scene" key={side}>
              <div className="ml-scheme-select"><SchemeMark side={side}/><select aria-label={side+" 方案"} value={id} onChange={e=>set(e.target.value)}>{options.map(row=><option value={row[0]} key={row[0]}>{row[0]} · {row[1]}</option>)}</select></div>
              <ProcessVisual kind={kind} value={out.art} secondary={out.secondary} parameter={out.artParameter} label={id+" "+config.label+"示意"}/>
              <div className="ml-process-metrics">{out.metrics.map(metric=><div key={metric.label}><span>{metric.label}</span><strong>{metric.value}</strong><small> {metric.unit}</small></div>)}</div>
            </article>;
          })}
        </div>
        {kind==="PTP"&&hasExternal&&!externalReady&&<p className="ml-stage-note">请先提供外部固态比例。PTP4 当前显示为待确认。</p>}
      </div>
    </div>
    <section id={"process-principles-"+kind} className="ml-diagnosis" aria-labelledby={"process-title-"+kind}>
      <div className="ml-diagnosis-heading">
        <div><p className="ml-kicker"><BookOpen size={16}/>方案原理与过程诊断</p><h2 id={"process-title-"+kind}>当前条件下走哪条路径？</h2></div>
        <a className="ml-subtle-link" href={manualUrl+config.manual} target="_blank" rel="noreferrer">技术说明</a>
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
      <div className="ml-panel-heading"><div><h3>{info.unit}随条件变化</h3><p>点击图中位置可改变当前条件。</p></div></div>
      <div className="ml-chart-legend">{series.map((line,i)=><span key={i}><i style={{background:line.color}}/>{i===0?"A":"B"} · {line.label}</span>)}</div>
      <Plot series={series} minX={config.start} maxX={config.end} cursor={x} unit={info.unit} xUnit={info.xUnit} onScrub={changeX} maxY={kind==="SFR"?undefined:100} label={config.label+"响应曲线，当前选择 "+fixed(x,1)}/>
    </div>
    <details className="ml-method ml-white-panel">
      <summary>计算口径与源码对应</summary>
      <p><code>{info.source}</code></p>
      <p>{kind==="PTP"
        ? "输出以液态与固态水当量表示。PTP1–3 使用源码阈值，PTP5 用等价湿球关系求解。外部固态比例在比较气温时按设定值固定。"
        : kind==="RAD"
          ? "输出为直接通过间隙的比例。其余直射和散射短波交给双流求解。示意图中的光线表示去向，冠层吸收、反射与最终到地短波需要完整双流计算。"
          : "SFR1 和 SFR4 共用干层厚度。并联关系按雪与裸土面积加权导度后取倒数。阻力曲线只展示地表闭合关系，蒸发通量还取决于能量与水汽梯度。"} </p>
    </details>
  </section>;
}
