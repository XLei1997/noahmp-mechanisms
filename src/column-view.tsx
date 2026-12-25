import type {ReactNode} from "react";
import {useMemo,useRef,useState} from "react";
import {Pause,Play,SkipBack,ChevronLeft,ChevronRight,Waves} from "lucide-react";
import {useTranslation} from "./i18n";
import Terrain,{defaultCamera} from "./terrain";
import type {MotionClock} from "./canvas-animation";
import {amounts} from "./column-data";
import type {Pair,Phase,ColumnSoil} from "./column-data";
import {num,signed,phases} from "./column-tools";
import {clock,metricNames} from "./column-curves";
import {schemeName} from "./localize-data";
import type {Metric} from "./column-tools";
import {mechanism} from "./column-mechanisms";
import MathBlock from "./math-block";
import {upstreamFile} from "./model-baseline";
import type {RunId} from "./schemes";

export type Display={charts:ReactNode;metric:Metric;pairs:Pair[];run:RunId;soil:ColumnSoil;index:number;seek:(n:number)=>void;
  phase:Phase;select:(v:Phase)=>void;span:number;setSpan:(n:number)=>void;playing:boolean;toggle:()=>void};
function StepGap({pair,metric,phase}:{pair:Pair;metric:Metric;phase:Phase}){
  const {t}=useTranslation();
  const d=(key:"surface"|"subsurface"|"partition"|"overflow"|"infiltration")=>pair.source[key]-pair.teaching[key];
  const surface=d("surface"),drain=d("subsurface");
  const label=t(...metricNames[metric]);
  const value=metric==="total"?surface+drain:d(metric);
  const pathKey=phase==="partition"?"partition":phase==="soil"?"overflow":"subsurface";
  const pathLabel=phase==="partition"?t("Initial runoff","初次产流"):phase==="soil"?t("Overflow","溢流"):t("Subsurface","地下排水");
  const rule=metric==="total"?t("Δinitial + Δoverflow + Δsubsurface","Δ初次产流 + Δ溢流 + Δ地下排水"):
    metric==="surface"?t("Δpartition + Δoverflow","Δ初次产流 + Δ溢流"):
    metric==="infiltration"?t("−Δsurface","−Δ地表径流"):t("source − teaching","源码 − 教学");
  const term=(v:number)=>Math.abs(v)<1e-12?"0":signed(v);
  const calc=metric==="total"?[d("partition"),d("overflow"),drain]:metric==="surface"?[d("partition"),d("overflow")]:null;
  return <div className="clb-equation">
    <div><span>{t("This step","本步")} · Δ{label} = {rule}</span>
      <strong>{calc?calc.map(v=>"("+term(v)+")").join(" + "):
        metric==="infiltration"?"−("+term(surface)+")":num(pair.source.subsurface)+" − "+num(pair.teaching.subsurface)}
        {" ≈ "+term(value)+" mm"}</strong>
      <span className="ct-equation" data-phase={phase}>Δ{pathLabel} = {num(pair.source[pathKey])} − {num(pair.teaching[pathKey])} ≈ {term(d(pathKey))} mm</span>
    </div>
    <button type="button" onClick={()=>document.getElementById("clb-why")?.scrollIntoView({block:"start"})}>
      {t("Equations","查看公式")} ↓</button>
  </div>;
}

function PairStage({charts,metric,run,pairs,index,playing,toggle,phase,select,seek,span,setSpan}:Display){
  const {t,language}=useTranslation();
  const [camera,setCamera]=useState(defaultCamera), [loop,setLoop]=useState(false);
  const motion=useRef<MotionClock>({phase:0,lastAdvance:0});
  const pair=pairs[index],count=pairs.length;
  const selectedFlux=(key:Metric)=>metric==="total"?key==="surface"||key==="subsurface":key===metric;
  const pathName=phase==="partition"?t("Rain partition","来水分配"):phase==="soil"?t("Redistribution and overflow","土壤传水与溢流"):t("Subsurface discharge","地下排水");
  const focus=phase==="partition"?"surface":phase==="soil"?"infiltration":"subsurface";
  function rotate(dx:number,dy:number){
    setCamera(c=>({yaw:Math.min(1.06,Math.max(-1.06,c.yaw+dx)),tilt:Math.min(.82,Math.max(.34,c.tilt+dy))}));
  }
  const path=useMemo(()=>{
    const max=Math.max(...pairs.map(p=>p.source.rain));
    return pairs.map(({source:s},i)=>"M"+i+" 24v-"+(s.rain/max*23)).join("");
  },[pairs]);
  const from=span===0?index:0,to=span===2?count-1:index;
  const {source,teaching}=amounts(pairs,from,to);
  const teach=t("Teaching","教学模型"),solver=t("Noah-MP source","Noah-MP 源码");
  const rows=[
    ["infiltration",t("Net infiltration","净入渗")],
    ["surface",t("Surface runoff","地表径流")],
    ["subsurface",t("Subsurface runoff","地下径流")],
  ] as const;
  return <div className="clb-hero">
    {charts}
    <section id="clb-stage" className="clb-stage" data-run={run} aria-label={t("Synchronized columns","同步土柱")}>
      <div className="clb-now">
        <h3>{run} · {schemeName(run,language)}</h3>
        <button type="button" onClick={()=>document.getElementById("clb-curves")?.scrollIntoView({block:"start"})}>↑ {t("Curves","过程线")}</button>
      </div>
      <div className="clb-timer">
        <button type="button" className="clb-play" aria-pressed={playing} onClick={()=>{setLoop(false);toggle()}}>
          {playing?<Pause size={15}/>:<Play size={15}/>}{playing?t("Pause","暂停"):index===count-1?t("Replay","重播"):t("Play","播放")}</button>
        <button type="button" aria-label={t("First step","第一步")} onClick={()=>seek(0)}><SkipBack size={15}/></button>
        <button type="button" aria-label={t("Previous step","上一步")} disabled={index===0} onClick={()=>seek(index-1)}><ChevronLeft size={17}/></button>
        <button type="button" aria-label={t("Next step","下一步")} disabled={index===count-1} onClick={()=>seek(index+1)}><ChevronRight size={17}/></button>
        <output aria-live="off">{clock(index)} – {clock(index+1)} · {index+1}/{count}</output>
        <button type="button" aria-pressed={loop} onClick={()=>{if(playing)toggle();setLoop(!loop)}}><Waves size={15}/>{t("Hold flows","定格水流")}</button>
      </div>
      <div className="clb-seek">
        <svg viewBox={"0 0 "+count+" 24"} preserveAspectRatio="none" aria-hidden="true">
          <path d={path} stroke="#71c4da" strokeWidth=".88"/>
          <rect x={index} width="1" height="24" fill="#fff"/>
        </svg>
        <input type="range" min="1" max={count} value={index+1} onChange={e=>seek(+e.target.value-1)}
          aria-label={t("Elapsed step","模拟步次")} aria-valuetext={clock(index+1)}/>
      </div>
      <div className="clb-rain"><span>0 h</span><b>{t("Rain","雨强")} {num(pair.frame.rain)} mm/h × 0.05 h = {num(pair.source.rain)} mm</b><span>{num(count*.05)} h</span></div>
      <div className="clb-scenes">
        {([pair.frame,pair.ref] as const).map((frame,i)=><article key={i}>
          <h3>{i?solver:teach}</h3>
          <Terrain frame={frame} camera={camera} onRotate={rotate} focus={focus} arrows playing={playing||loop} clock={motion.current}
            label={(i?solver:teach)+" · "+rows.map(([k,label])=>label+" "+num((i?pair.source:pair.teaching)[k])+" mm").join(", ")}/>
          <div className="clb-flux">{rows.map(([k,label])=><div key={k} data-k={k} data-active={selectedFlux(k)}>
            <span>{label}</span><b>{num((i?pair.source:pair.teaching)[k])}</b>
          </div>)}</div>
        </article>)}
      </div>
      <StepGap pair={pair} metric={metric} phase={phase}/>
      <p>{t("Chart highlight","高亮指标")} · {t(...metricNames[metric])}　{t("Mechanism","原理步骤")} · {pathName}</p>
      <p>{t("Depth per 3 min (mm). Drag either scene to rotate both. Arrows show flow paths.","数值为本步 3 分钟水量（mm）。拖动同步旋转，箭头示意水流路径。")}</p>
    </section>
    <section className="clb-summary">
      <h3>{run} · {t("Water partition","水量分配")}</h3>
      <div className="clb-segments">
        {[t("Step","本步"),t("To date","累计至此"),t("Full run","全时段")].map((l,i)=>
          <button type="button" key={i} aria-pressed={span===i} onClick={()=>setSpan(i)}>{l}</button>)}
      </div>
      <div className="clb-period">{clock(from)} – {clock(to+1)}　{t("Input","来水")} <b>{num(source.rain)} mm</b></div>
      <table>
        <thead><tr><th scope="col">mm</th><th scope="col">{t("Teaching","教学")}</th><th scope="col">{t("Source","源码")}</th><th scope="col">{t("Change","差值")}</th></tr></thead>
        <tbody>{rows.map(([k,name])=><tr key={k} data-metric={k} data-active={selectedFlux(k)}>
          <th scope="row"><button type="button" className="clb-pick" onClick={()=>{select(k==="surface"?"partition":k==="subsurface"?"drain":"soil");document.getElementById("clb-why")?.scrollIntoView({block:"start"})}}>{name} ↓</button></th><td>{num(teaching[k])}</td><td>{num(source[k])}</td><td>{signed(source[k]-teaching[k])}</td>
        </tr>)}</tbody>
      </table>
      <p>{t("Change = source − teaching. Net infiltration is water input less final surface runoff. Subsurface runoff can draw from prior storage.","差值 = 源码 − 教学。净入渗为来水减去最终地表径流。地下径流可来自前期蓄水。")}</p>
      <details className="clb-contrast">
        <summary>{t("Surface runoff difference","地表径流差值分解")}</summary>
        <div><span>{t("Partition","初次分配")}</span><b>{signed(source.partition-teaching.partition)} mm</b></div>
        <div><span>{t("Overflow","溢流")}</span><b>{signed(source.overflow-teaching.overflow)} mm</b></div>
        <p>{Math.abs(source.overflow-teaching.overflow)<1e-10?
          t("The two overflow amounts agree within numerical precision.","这一时段两侧的溢流量在数值精度内相同。"):
          (source.overflow-teaching.overflow)*(source.partition-teaching.partition)<-1e-12?
          t("The differences in partition and overflow partly cancel.","初次分配与溢流的差异方向相反，发生了抵消。"):
          t("Add the two contributions to recover the surface difference.","初次分配和溢流的差值相加，就是地表径流差值。")}</p>
      </details>
    </section>
  </div>;
}

function Explanation({pairs,run,soil,index,seek,phase,select}:Display){
  const {language,t}=useTranslation();
  const p=pairs[index],s=p.source,d=p.teaching;
  const current=mechanism(run,phase,p.frame,s,soil,language==="zh");
  const marks=useMemo(()=>{
    const peak=pairs.reduce((best,x,i)=>x.source.rain>pairs[best].source.rain?i:best,0);
    const spill=pairs.findIndex(x=>Math.max(x.source.overflow,x.teaching.overflow)>1e-9);
    const largest=pairs.reduce((best,x,i)=>Math.abs(x.source.surface-x.teaching.surface)>
      Math.abs(pairs[best].source.surface-pairs[best].teaching.surface)?i:best,0);
    return {peak,spill,largest};
  },[pairs]);
  const metric=phase==="partition"?"partition":phase==="soil"?"overflow":"subsurface";
  const name=phase==="partition"?t("Initial runoff","初次产流"):phase==="soil"?t("Overflow","溢流"):t("Subsurface runoff","地下径流");
  const key=t("Source","源码"),teach=t("Teaching","教学");
  return <section className="clb-detail" id="clb-why" data-run={run} data-step={index+1} data-phase={phase}>
    <div className="clb-row">
      <h3>{run} · {t("Trace the difference","差异出在哪一步？")} <small>{clock(index)} – {clock(index+1)}</small></h3>
      <div className="clb-buttons">
        <button type="button" onClick={()=>document.getElementById("clb-curves")?.scrollIntoView({block:"start"})}>↑ {t("Curves","回到过程线")}</button>
        <button type="button" onClick={()=>seek(0)}>{t("Same start","相同初值")}</button>
        {marks.peak>0&&<button type="button" onClick={()=>seek(marks.peak)}>{t("Peak rain","雨强峰值")}</button>}
        {marks.spill>=0&&<button type="button" onClick={()=>{seek(marks.spill);select("soil")}}>{t("First overflow","首次溢流")}</button>}
        <button type="button" onClick={()=>seek(marks.largest)}>{t("Largest surface gap","地表差值最大")}</button>
      </div>
    </div>
    <div className="clb-segments">
      {phases.map((v,i)=><button type="button" key={v} aria-pressed={phase===v} onClick={()=>select(v)}>
        {i+1}　{[t("Rain partition","来水分配"),t("Soil redistribution","土壤传水与溢流"),t("Subsurface discharge","地下排水")][i]}</button>)}
    </div>
    <div className="clb-value">{name}　{teach} <b>{num(d[metric])}</b>　{key} <b>{num(s[metric])}</b>　<span>Δ <b>{signed(s[metric]-d[metric])} mm</b></span></div>
    <p>{current.note}</p>
    {phase==="partition"&&s.rain===0&&<p>{t("No rain enters this step. Inspect subsurface discharge to see the release of stored water.","本步没有降雨，可切换到「地下排水」查看前期蓄水如何排出。")}</p>}
    <div className="clb-formulas">
      {[current.teach,current.official].map((tex,i)=><article key={i}>
        <h4>{i?t("Noah-MP · three 60 s substeps","Noah-MP · 3 个 60 秒子步"):t("Teaching · one 180 s step","教学模型 · 1 个 180 秒步长")}</h4>
        <MathBlock tex={tex}/>
        {i===1&&phase==="partition"&&<p>{t("First 60 s","前 60 秒")} {num(s.firstPartition)} + {t("remaining 120 s","后 120 秒")} {num(s.partition-s.firstPartition)} ≈ {num(s.partition)} mm</p>}
        {i===1&&phase==="drain"&&s.firstDrain!==null&&<p>{t("First 60 s of bottom drainage","底层前 60 秒排水")} {num(s.firstDrain)} mm</p>}
        {i===0&&phase==="soil"&&<p>A = {num(p.frame.trace!.topSpace)} + {num(p.frame.trace!.immediateTransfer)} ≈ {num(p.frame.trace!.acceptance)} mm</p>}
      </article>)}
    </div>
    {phase==="partition"&&p.probe!==null&&<div className="clb-proof">
      <strong>{t("Try the same soil state","换成同一份步初土壤水再算一次")}</strong>
      <p>{t("Feed the source’s four starting layers into the teaching partition alone. Its runoff is ",
        "只把源码步初的四层含水量代入教学分配公式，得到初次产流 ")}<b>{num(p.probe)} mm</b>{t(".","。")}
        {t(" This separates the prior soil-state contribution "," 以教学公式为参照，前期土壤状态差异贡献 ")}
        <b>{signed(p.probe-d.partition)} mm</b>{t(" from the combined effect of formulation, parameters and substeps ", "，公式、参数与子步处理合计贡献 ")}
        <b>{signed(s.partition-p.probe)} mm</b>{t(". Neither trajectory is reset.","。这一步诊断不改变两侧的连续模拟。")}</p>
    </div>}
    <div className="clb-sources">
      <span>{t("W is the step input. Δt = 0.05 h, δt = 1/60 h. Display rounded.","W 为本步来水。Δt = 0.05 h，δt = 1/60 h。显示值经过舍入。")}</span>
      {[current.file,current.extra].map(f=>f&&<a href={upstreamFile(f)} key={f} target="_blank" rel="noreferrer">{f.slice(4).replace("Mod.F90#"," · ")} ↗</a>)}
    </div>
  </section>;
}

export default function ColumnView(props:Display){
  const {t}=useTranslation(),p=props.pairs[props.index];
  return <>
    <PairStage {...props}/>
    <Explanation {...props}/>
    <details className="clb-more">
      <summary>{t("Inspect four soil layers · volumetric water content (m³/m³)","查看四层土壤含水量（m³/m³）")}</summary>
      <table><thead><tr><th>cm</th><th>{t("Teaching · start","教学步初")}</th><th>{t("Source · start","源码步初")}</th><th>{t("Teaching · end","教学步末")}</th><th>{t("Source · end","源码步末")}</th></tr></thead>
        <tbody>{["0–10","10–40","40–100","100–200"].map((depth,i)=><tr key={i}><th scope="row">{depth}</th>
          <td>{num(props.index?props.pairs[props.index-1].frame.water[i]*props.soil.sat:p.source.before[i])}</td>
          <td>{num(p.source.before[i])}</td><td>{num(p.frame.water[i]*props.soil.sat)}</td><td>{num(p.source.after[i])}</td>
        </tr>)}</tbody>
      </table>
    </details>
  </>;
}
