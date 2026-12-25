import {useMemo,useRef,useState,useLayoutEffect} from "react";
import type {MouseEvent,KeyboardEvent} from "react";
import {useTranslation} from "./i18n";
import type {RunId} from "./schemes";
import {metrics,num,signed} from "./column-tools";
import type {ChartMode,Metric} from "./column-tools";
import type {Entry,LineKey,Series} from "./column-series";
import {axis,pickLine,seriesFor} from "./column-series";
import "./column-curves.css";

export const colors:Record<RunId,string>={
  RUN1:"#7641ae",RUN2:"#b62969",RUN3:"#007669",RUN4:"#be4e10",
  RUN5:"#6b747f",RUN6:"#2465bb",RUN7:"#716506",RUN8:"#384058"
};
export const metricNames:Record<Metric,[string,string]>={
  surface:["Surface runoff","地表径流"],infiltration:["Net infiltration","净入渗"],
  subsurface:["Subsurface runoff","地下径流"],total:["Total runoff","总径流"]
};
export const clock=(n:number)=>Math.floor(n*3/60)+":"+String(n*3%60).padStart(2,"0");
const tick=(v:number)=>v!==0&&Math.abs(v)<.001?v.toExponential(1):String(+v.toPrecision(5));
type Props={entries:Entry[];active:RunId;index:number;metric:Metric;mode:ChartMode;
  inspect:(run:RunId,i:number,metric?:Metric,mode?:ChartMode)=>void};
type GraphProps={lines:Series[];active:RunId;index:number;gap:boolean;unit:string;name:string;
  pick:(run:RunId,i:number,move?:boolean)=>void};
type Hover={index:number;run:RunId};
const keys:LineKey[]=["source","teaching"],deltaKeys:LineKey[]=["delta"];

function Graph({lines,active,index,gap,unit,name,pick}:GraphProps){
  const {t}=useTranslation();
  const box=useRef<HTMLDivElement>(null);
  const [width,setWidth]=useState(550);
  const [hover,setHover]=useState<Hover>();
  useLayoutEffect(()=>{
    const observer=new ResizeObserver(([e])=>setWidth(Math.max(210,Math.floor(e.contentRect.width))));
    observer.observe(box.current!);
    return ()=>observer.disconnect();
  },[]);
  const scale=useMemo(()=>axis(lines,gap),[lines,gap]);
  const n=lines[0].delta.length;
  const left=Math.max(34,...scale.ticks.map(v=>tick(v).length*6.8+10)),right=width-16;
  const top=24,bottom=gap?147:178,height=bottom+26;
  const range=scale.max-scale.min;
  const x=(i:number)=>left+(i+1)/n*(right-left);
  const y=(v:number)=>bottom-(v-scale.min)/range*(bottom-top);
  const kinds=gap?deltaKeys:keys;
  const paths=useMemo(()=>lines.flatMap(line=>kinds.map(kind=>({
    run:line.run,kind,
    d:line[kind].map((v,i)=>(i?"L":"M")+x(i).toFixed(2)+" "+y(v).toFixed(2)).join("")
  }))).sort((a,b)=>Number(a.run===active)-Number(b.run===active)),[lines,kinds,active,width,scale]);
  const hours=n/20;
  const step=Math.ceil(hours/(width<380?4:7));
  const ticks=Array.from({length:Math.ceil(hours/step)},(_,i)=>i*step).filter(h=>hours-h>step*.6);
  function locate(e:MouseEvent<SVGSVGElement>){
    const r=e.currentTarget.getBoundingClientRect();
    const u=(e.clientX-r.left)*width/r.width,v=(e.clientY-r.top)*height/r.height;
    const pos=pickLine(lines,active,gap,(u-left)/(right-left),scale.min+(bottom-v)/(bottom-top)*range);
    return {run:pos.distance/range*(bottom-top)>14?active:pos.run,index:pos.index};
  }
  function keydown(e:KeyboardEvent<SVGSVGElement>){
    const moves:Record<string,number>={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:n-1};
    if(!Object.hasOwn(moves,e.key))return;
    e.preventDefault();setHover(undefined);
    pick(active,Math.min(n-1,Math.max(0,moves[e.key])),false);
  }
  const line=lines.find(l=>l.run===active)!;
  const preview=hover&&hover.index<n&&lines.find(l=>l.run===hover.run);
  const title=gap?t("Difference","差值图"):t("Hydrographs","过程线");
  return <div className="cc-plot" ref={box}>
    <div className="clb-row cc-caption">
      <strong>{title} <small>· {unit}</small></strong>
      {gap?<span>Δ = {t("source − teaching","源码 − 教学")}</span>:
        <span><i/>{t("Noah-MP source","Noah-MP 源码")}<i className="cc-dash"/>{t("Teaching","教学模型")}</span>}
    </div>
    <svg className="cc-graph" data-chart={gap?"delta":"pair"} viewBox={"0 0 "+width+" "+height}
      tabIndex={0} role="slider" aria-label={name+" · "+title+" · "+active}
      aria-valuemin={1} aria-valuemax={n} aria-valuenow={index+1}
      aria-valuetext={clock(index+1)+" · "+(gap?signed(line.delta[index]):num(line.source[index])+" / "+num(line.teaching[index]))+" mm"}
      onKeyDown={keydown} onPointerLeave={()=>setHover(undefined)}
      onPointerMove={e=>{if(e.pointerType==="mouse"&&!e.buttons)setHover(locate(e))}}
      onClick={e=>{const p=locate(e);setHover(undefined);pick(p.run,p.index,true)}}>
      {scale.ticks.map(v=><g key={v}>
        <line x1={left} x2={right} y1={y(v)} y2={y(v)} stroke={v===0?"#8aa49c":"#e2ece8"} strokeWidth={v===0?1.3:1}/>
        <text x={left-6} y={y(v)+4} textAnchor="end">{tick(v)}</text>
      </g>)}
      {[...ticks,hours].map(h=><g key={h}>
        <line x1={x(h*20-1)} x2={x(h*20-1)} y1={top} y2={bottom} stroke="#dee9e4" strokeDasharray="2 4"/>
        <text x={x(h*20-1)} y={bottom+18} textAnchor="middle">{h} h</text>
      </g>)}
      {paths.map(({run,kind,d})=><path key={run+kind} data-run={run} data-kind={kind}
        fill="none" d={d} stroke={colors[run]} strokeDasharray={kind==="teaching"?"6 4":undefined}
        strokeWidth={run===active?2.5:1.8} strokeLinejoin="round" opacity={run===active?1:.75}/>)}
      <g transform={"translate("+Math.min(right-20,Math.max(left+19,x(index)))+",0)"}>
        <rect width={42} height={17} x={-21} rx={4} fill={colors[active]}/>
        <text x={0} y={12} textAnchor="middle" style={{fill:"white",fontWeight:650}}>{clock(index+1)}</text>
      </g>
      <line x1={x(index)} x2={x(index)} y1={top-5} y2={bottom+3} stroke="#294d45" strokeWidth="1.3"/>
      {kinds.map(k=><circle key={k} cx={x(index)} cy={y(line[k][index])} r={k==="teaching"?3.5:4.5}
        fill={k==="teaching"?"white":colors[active]} stroke={k==="teaching"?colors[active]:"white"} strokeWidth="2"/>)}
      {preview&&hover&&<g>
        <line x1={x(hover.index)} x2={x(hover.index)} y1={top} y2={bottom} stroke={colors[preview.run]} strokeDasharray="3 3"/>
        {kinds.map(k=><circle key={k} cx={x(hover.index)} cy={y(preview[k][hover.index])} r="3" fill={colors[preview.run]} stroke="white"/>)}
      </g>}
    </svg>
    {preview&&hover&&<div className="cc-tip" style={hover.index<n/2?{right:4}:{left:4}}>
      <strong>{preview.run} · {clock(hover.index+1)}</strong>
      {gap?<span>Δ {signed(preview.delta[hover.index])} mm</span>:<>
        <span>{t("Source","源码")} {num(preview.source[hover.index])} mm</span>
        <span>{t("Teaching","教学")} {num(preview.teaching[hover.index])} mm</span></>}
    </div>}
  </div>;
}

export default function ColumnCurves({entries,active,index,metric,mode,inspect}:Props){
  const {t}=useTranslation();
  const lines=useMemo(()=>entries.map(entry=>seriesFor(entry,metric,mode)),[entries,metric,mode]);
  const name=t(...metricNames[metric]);
  const unit=mode==="step"?t("mm per 3 min","mm / 3 分钟"):t("cumulative mm","累计 mm");
  function pick(run:RunId,i:number,move=false){
    inspect(run,i);
    const stage=document.getElementById("clb-stage");
    if(move&&stage){
      const bounds=stage.getBoundingClientRect();
      if(window.matchMedia("(max-width:860px)").matches||bounds.top<0||bounds.bottom>window.innerHeight)
        stage.scrollIntoView({block:"start"});
    }
  }
  return <section className="cc-panel" id="clb-curves" aria-label={t("Multi-scheme hydrographs","多方案过程线")}>
    <div className="clb-row">
      <h3>{t("Compare schemes","多方案过程线")}</h3>
      <div className="clb-segments">
        {(["step","cumulative"] as const).map(m=><button type="button" key={m} aria-pressed={mode===m} data-mode={m}
          onClick={()=>inspect(active,index,metric,m)}>{m==="step"?t("Per step","逐步"):t("Cumulative","累计")}</button>)}
      </div>
    </div>
    <div className="clb-segments cc-metrics">
      {metrics.map(k=><button type="button" key={k} data-metric={k} aria-pressed={k===metric}
        onClick={()=>inspect(active,index,k)}>{t(...metricNames[k])}</button>)}
    </div>
    <div className="cc-legend">
      {lines.map(({run})=><button type="button" key={run} data-run={run} aria-pressed={run===active}
        style={{color:colors[run]}} onClick={()=>pick(run,index)}><i/>{run}</button>)}
    </div>
    <p>{t("Click a curve to inspect a step. For overlapping curves, choose a scheme above first.",
      "点击曲线查看对应时刻的动画与公式。曲线重合时，先点上方方案名。")}</p>
    {[false,true].map(gap=><Graph key={String(gap)} {...{lines,active,index,gap,unit,name,pick}}/>)}
    <div className="clb-row cc-step">
      <strong>{name} · {mode==="step"?clock(index):"0:00"} – {clock(index+1)}</strong>
      <small>{t("Elapsed · h:mm","已用时间 · 时:分")}</small>
    </div>
    <table>
      <thead><tr><th>{t("Scheme","方案")}</th><th>{t("Teaching","教学")}</th><th>{t("Source","源码")}</th><th>Δ mm</th>
        <th>{t("Max |Δ|","最大 |Δ|")}</th></tr></thead>
      <tbody>{lines.map(l=><tr key={l.run} data-run={l.run} data-active={active===l.run}>
        <th scope="row"><button type="button" className="clb-pick" style={{color:colors[l.run]}} onClick={()=>pick(l.run,index,true)}>{l.run}</button></th>
        <td>{num(l.teaching[index])}</td><td>{num(l.source[index])}</td><td>{signed(l.delta[index])}</td>
        <td><button type="button" className="clb-pick" aria-label={l.run+" · "+t("Jump to peak difference","跳至最大绝对差值")+" "+clock(l.peak+1)}
          onClick={()=>pick(l.run,l.peak,true)}>{clock(l.peak+1)} ↗</button></td>
      </tr>)}</tbody>
    </table>
    {metric==="total"&&<p>{t("Total runoff = surface + subsurface runoff.","总径流 = 地表径流 + 地下径流。")}</p>}
    <p>{t("Positive Δ means more water in the source run. Use ↗ to jump to the largest absolute gap for a scheme.",
      "正值表示源码算得更多。点 ↗ 跳到该方案绝对差值最大的时刻。")}</p>
  </section>;
}
