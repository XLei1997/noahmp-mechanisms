import {useState} from "react";
import {ChevronLeft, ChevronRight, Pause, Play} from "lucide-react";
import {useTranslation} from "./i18n";
import {schemeName} from "./localize-data";
import {SchemeBadge} from "./comparison";
import type {RunSnapshot} from "./run-principles";
import {showNumber as num} from "./run-calculations";
import {calculationAt} from "./run-water-steps";
import type {Phase} from "./run-water-steps";
import MathBlock from "./math-block";
import "./run-live.css";

type Props={
  snapshots:RunSnapshot[];
  ends:RunSnapshot[];
  phase:Phase;
  selectPhase:(value:Phase)=>void;
  index:number;
  count:number;
  seek:(index:number)=>void;
  playing:boolean;
  toggle:()=>void;
};

const delta=(v:number)=>Math.abs(v)<1e-12?"0":(v>0?"+":"−")+num(Math.abs(v));

function SchemeWork({row,order,phase}:{row:RunSnapshot;order:number;phase:Phase}){
  const {language,t}=useTranslation();
  const {id,frame}=row,tr=frame.trace;
  if(!tr)return null;
  const {heading,params,concept,steps}=calculationAt(id,frame,phase,language==="zh");
  return <article className="rl-work" data-scheme={id} id={"rl-"+id} tabIndex={-1}>
    <header><SchemeBadge index={order}/><b>{id}</b> · {schemeName(id,language)}</header>
    <div className="rl-flow">
      <span>{t("Infiltration","入渗")} <b data-amount="infiltration">{num(tr.infiltrated)}</b></span>
      <small>mm</small>
      <span>{t("Surface runoff","地表径流")} <b data-amount="surface">{num(tr.runoff)}</b></span>
    </div>
    <div className="rl-bar" aria-hidden="true">
      {tr.input>0&&<><i style={{flex:tr.infiltrated}}/><i style={{flex:tr.runoff}}/></>}
    </div>
    <div className="rl-split">{t("Initial runoff","初次产流")} {num(tr.partition.runoff)} + {t("overflow","溢流")} {num(tr.overflow)} ≈ {num(tr.runoff)} mm</div>
    <h4>{heading}</h4>
    <p>{concept}</p>
    <dl>{params.map(({label,value})=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    {steps.map(({label,tex,note},index)=><div key={index} className="rl-eq">
      <strong><span>{phase}.{index+1}</span> {label}</strong>
      <MathBlock tex={tex}/>
      {note&&<p>{note}</p>}
    </div>)}
  </article>;
}

function Comparison({snapshots,ends}:{snapshots:RunSnapshot[];ends:RunSnapshot[]}){
  const {t}=useTranslation();
  const [span,setSpan]=useState(0);
  const data=span===2?ends:snapshots;
  const initial=!data[0].frame.trace&&span!==2;
  const rows=data.map(({id,frame})=>{
    const x=frame.trace;
    const a=span===0&&x?{rain:x.input,infiltration:x.infiltrated,surface:x.runoff,subsurface:x.subsurface,partitionRunoff:x.partition.runoff,storageOverflow:x.overflow}:frame.totals;
    return {id,...a,total:a.surface+a.subsurface};
  });
  const base=rows[0];
  const headings=[t("Scheme","方案"),t("Infiltration","入渗"),t("Surface","地表径流"),t("Subsurface","地下径流"),t("Total","总径流"),t("Δ Initial","Δ 初次产流"),t("Δ Overflow","Δ 溢流"),t("Δ Surface","Δ 地表径流")];
  return <section className="rl-comparison" id="rl-comparison" tabIndex={-1}>
    <div className="rl-line">
      <h3>{t("Where do the differences come from?","差异出在哪一步？")}</h3>
      <div className="rl-options">
        {[t("Step","本步"),t("To date","累计至此"),t("Full run","全时段")].map((label,i)=>
          <button key={i} type="button" aria-pressed={span===i} onClick={()=>setSpan(i)}>{label}</button>)}
      </div>
    </div>
    {initial?<p>{t("Advance one step to compare amounts.","前进一步即可比较水量。")}</p>:<>
      <p>{t("Rainfall","降雨量")} <b>{num(base.rain)} mm</b> · {span===0?t("Current step","当前步"):"0–"+num(data[0].frame.time)+" h"} · {t("Changes relative to ","差值相对基准 ")}{base.id}</p>
      <div className="rl-scroll" role="region" tabIndex={0} aria-label={t("Water amounts in millimetres","各方案水量，单位毫米")}>
        <table><thead><tr>{headings.map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r,j)=><tr key={r.id} data-row={r.id}>
            <th scope="row"><SchemeBadge index={j}/> {r.id}</th>
            {[r.infiltration,r.surface,r.subsurface,r.total].map((v,k)=><td key={k}>{num(v)}</td>)}
            {[r.partitionRunoff-base.partitionRunoff,r.storageOverflow-base.storageOverflow,r.surface-base.surface].map((d,k)=>
              <td key={k} className="rl-delta">{j?delta(d):"—"}</td>)}
          </tr>)}</tbody>
        </table>
      </div>
      <p>{t("All depths in mm. Δ surface = Δ initial + Δ overflow. The change in infiltration is equal and opposite. Total runoff includes subsurface discharge.","单位为 mm。Δ 地表径流 = Δ 初次产流 + Δ 溢流。入渗量的变化与地表径流变化大小相等、方向相反。总径流另计地下排水。")}</p>
      {rows.slice(1).map(r=>{
        const d=r.surface-base.surface, a=r.partitionRunoff-base.partitionRunoff,b=r.storageOverflow-base.storageOverflow;
        const offset=a*b<0&&Math.min(Math.abs(a),Math.abs(b))>1e-10;
        return <p className="rl-reason" key={r.id}><b>{r.id} − {base.id}</b>　{t("Surface runoff","地表径流")} {delta(d)} mm · {
          offset?t("Overflow offsets part or all of the initial difference.","初次产流差异与溢流差异方向相反，二者发生抵消。"):
          Math.abs(d)<1e-12?t("The two schemes produce the same surface runoff here.","两方案在这一时段的地表径流相同。"):
          Math.abs(Math.abs(a)-Math.abs(b))<1e-12?t("The two contributions are equal.","初次产流与溢流对差异的贡献相同。"):
          Math.abs(a)>=Math.abs(b)?t("Initial partition contributes more to the difference.","差异主要来自方案对来水的初次分配。"):
          t("The top-layer limit contributes more to the difference.","差异主要来自表层接纳量限制引起的溢流。")}</p>;
      })}
    </>}
  </section>;
}

export default function LiveWork({snapshots,ends,phase,selectPhase,index,count,seek,playing,toggle}:Props){
  const {t}=useTranslation();
  const frame=snapshots[0].frame,tr=frame.trace;
  return <section className="rl-live" id="run-calculation" aria-label={t("Live calculations","公式联动")}>
    <div className="rl-header">
      <div className="rl-line">
        <h3>{t("Same rain, different paths","同一场雨，水去了哪里？")}</h3>
        <div className="rl-stepper">
          <button type="button" onClick={()=>{
            const target=document.getElementById("rl-comparison");
            target?.focus({preventScroll:true});
            target?.scrollIntoView({block:"start"});
          }}>{t("Differences","对比差值")} ↓</button>
          <button type="button" aria-label={t("Previous step","上一步")} disabled={!index} onClick={()=>seek(index-1)}><ChevronLeft size={16}/></button>
          <button type="button" aria-label={playing?t("Pause steps","暂停逐步播放"):t("Play steps","逐步播放")} onClick={toggle}>
            {playing?<Pause size={14}/>:<Play size={14}/>} {t("Step ","第 ")}{index} / {count}{t(""," 步")}
          </button>
          <button type="button" aria-label={t("Next step","下一步")} disabled={index===count} onClick={()=>seek(index+1)}><ChevronRight size={16}/></button>
        </div>
      </div>
      {!tr?<p>{t("Initial state. Advance one step to see the calculation.","现在是初始状态，前进一步查看第一次计算。")}</p>:<>
        <div className="rl-input">{t("Water input","共同来水")}　<b>W = {num(frame.rain)} mm/h × {num(tr.step)} h ≈ {num(tr.input)} mm</b></div>
        {!tr.input&&<p>{t("No new rain. Check subsurface flow for release of stored water.","本步无降雨。切到「径流合计」可看前期蓄水如何排出。")}</p>}
      </>}
      <div className="rl-options rl-tabs" role="group" aria-label={t("Calculation stage","计算环节")}>
        {([1,2,3] as const).map(i=><button key={i} type="button" aria-pressed={phase===i} onClick={()=>selectPhase(i)}>
          {i}　{[t("Partition","方案分配"),t("Infiltration","入渗限制"),t("Total runoff","径流合计")][i-1]}</button>)}
      </div>
      <p>{t("Teaching equations use the animation’s unrounded values. Read wetness at the start of the step and the soil image at the end.","以下是动画实际使用的教学简式。代入步初状态，图中显示步末土壤。显示值经舍入，计算保留原精度。")}</p>
    </div>
    {tr&&<div className="rl-grid">{snapshots.map((row,j)=><SchemeWork key={row.id} row={row} order={j} phase={phase}/>)}</div>}
    <Comparison snapshots={snapshots} ends={ends}/>
  </section>;
}
