import {useState} from "react";
import {ArrowRight,ChevronRight} from "lucide-react";
import {useTranslation} from "./i18n";
import {colors,clock,metricNames} from "./column-curves";
import {events,rates,soils,wetness} from "./column-data";
import type {Storm} from "./column-data";
import type {RunId} from "./schemes";
import {schemeName} from "./localize-data";
import {eventNames,soilNames,metrics,num,signed} from "./column-tools";
import type {Metric} from "./column-tools";
import type {Filters,HeatStat} from "./column-heat-tools";
import type {Phase} from "./column-data";
import type {GridRow,Point} from "./column-heat-data";
import {layers,layerNames,layerValue,leader,isPhase,contributing,componentNames,compactNames,
  strongest,cumulative,accents} from "./column-layers";
import {Contributions,BudgetHelp,useBudgetDescription,percentage} from "./column-contributions";
import {zhengzhouEvent} from "./rainfall";
import "./column-heat.css";

const labels:Record<HeatStat,[string,string]>={
  peak:["Largest 3-minute gap","单步 |Δ| 最大时"],
  cancel:["Largest 3-minute offset","单步抵消量最大时"],
  accumulated:["Largest cumulative gap","累计 |Δ| 最大时"],
  end:["End of event · totals","全时段累计差值"]
};
const short:Record<Storm,[string,string]>={
  demo:["30 × 3 h","均匀雨"],heavy:["60 × 2 h","强降雨"],light:["16 × 5 h","持续雨"],
  dry:["42 × 1.5 h","短历时"],pulse:["Two bursts","双峰雨"],"zhengzhou-2021":["Zhengzhou","郑州实测"]
};
type InputProps={filters:Filters;soil:number;metric:Metric;setSoil:(id:number)=>void;
  setMetric:(m:Metric)=>void;setFilters:(f:Filters)=>void};

function Checks<T extends string|number>({title,options,values,name,update}:{
  title:string;options:T[];values:T[];name:(v:T)=>string;update:(v:T[])=>void}){
  const {t}=useTranslation();
  return <div className="ch-checks" role="group" aria-label={title}>
    <div className="ch-check-head">
      <strong>{title}</strong>
      <button type="button" disabled={values.length===options.length} onClick={()=>update(options)}>{t("All","全选")}</button>
    </div>
    <div className="ch-list">{options.map(v=>{
      const checked=values.includes(v);
      return <label key={v} data-checked={checked}>
        <input type="checkbox" value={v} checked={checked} disabled={checked&&values.length===1}
          onChange={()=>update(options.filter(item=>item===v?!checked:values.includes(item)))}/>
        {name(v)}
      </label>;
    })}</div>
  </div>;
}

export function HeatInputs({filters,soil,metric,setSoil,setMetric,setFilters}:InputProps){
  const {t}=useTranslation();
  const {storms,wets,stat}=filters;
  return <>
    <div className="clb-selectors ch-selectors">
      <label>{t("Fixed soil texture","固定土壤类型")}
        <select value={soil} onChange={e=>setSoil(+e.target.value)}>
          {soils.map(s=><option key={s.id} value={s.id}>{t(...soilNames[s.id])} · STAS {s.id} · Kₛ {num(s.ks)} mm/h</option>)}
        </select>
      </label>
      <label>{t("Water flux","对比指标")}
        <select value={metric} onChange={e=>setMetric(e.target.value as Metric)}>
          {metrics.map(m=><option key={m} value={m}>{t(...metricNames[m])}</option>)}
        </select>
      </label>
      <label>{t("Time summary","取值时刻")}
        <select value={stat} onChange={e=>setFilters({...filters,stat:e.target.value as HeatStat})}>
          {Object.entries(labels).filter(([k])=>metric!=="subsurface"||k!=="cancel").map(([key,l])=><option key={key} value={key}>{t(...l)}</option>)}
        </select>
      </label>
    </div>
    <div className="ch-events"><Checks title={t("Rainfall events","降雨事件")} options={events} values={storms}
      name={v=>t(...eventNames[v])} update={v=>setFilters({...filters,storms:v})}/></div>
    <div className="ch-wets"><Checks title={t("Initial wetness · θ / θsat","初始土壤湿度 · θ / θsat")} options={wetness} values={wets}
      name={w=>w+"%"} update={v=>setFilters({...filters,wets:v})}/></div>
  </>;
}

function color(delta:number,limit:number,offset:boolean){
  const ratio=limit>0?Math.min(1,Math.abs(delta)/limit):0;
  const end=offset?[97,53,151]:delta<0?[25,91,148]:[172,61,13];
  const rgb=[246,248,246].map((start,i)=>Math.round(start+(end[i]-start)*ratio));
  return {backgroundColor:"rgb("+rgb.join(",")+")",color:ratio>.68?"white":"#142e34"};
}

function compact(v:number){
  if(Math.abs(v)<1e-12)return "≈0";
  const a=Math.abs(v);
  return (v<0?"−":"+")+(a<.001?a.toExponential(0):String(+a.toFixed(a<1?3:a<10?2:1)));
}
const total=(storm:Storm)=>num(rates(storm).reduce((a,b)=>a+.05*b,0));
const keyOf=(v:{run:RunId;storm:Storm;wet:number})=>v.run+"-"+v.storm+"-"+v.wet;

type HeatProps={filters:Filters;metric:Metric;runs:RunId[];rows:GridRow[];open:(point:Point,phase?:Phase)=>void;
  change:(f:Filters)=>void;showTotal:()=>void;retry:()=>void};
export default function Heatmap({filters,metric,runs,rows,open,retry,change,showTotal}:HeatProps){
  const {language,t}=useTranslation();
  const {storms,wets,stat}=filters;
  const [peek,setPeek]=useState<string>();
  const all=rows.flatMap(r=>r.cell?[r.cell]:[]);
  const layer=filters.layer??"net";
  const offset=layer==="cancelled"||layer==="ratio";
  const winner=strongest(all,layer);
  const limit=winner?Math.abs(layerValue(winner,layer)??0):0;
  const summary=useBudgetDescription();
  const readout=(p:Point)=>{
    const v=layerValue(p,layer);
    if(v===null)return "—";
    if(layer==="ratio")return percentage(p.budget.ratio);
    return (layer==="cancelled"?num(v):layer==="lead"&&p.budget.leaders.length>1?"±"+num(Math.abs(v)):signed(v))+" mm";
  };
  const missing=rows.filter(r=>r.status==="failed").length;
  const withheld=rows.length-all.length-missing;
  const byId=new Map(rows.map(r=>[keyOf(r.setting),r]));
  const hover=peek?byId.get(peek)?.cell:undefined;
  const explanation=(row:GridRow)=>row.status==="waterTable"?
    t("Incompatible initial water table","初始水位与均匀未饱和剖面不相容"):
    row.status==="dynamicVic"?t("Dynamic VIC branch check failed","未通过动态 VIC 分支检查"):
    row.status==="failed"?t("File loading or verification failed","文件加载或校验失败"):
    t("No verified pair","无配对结果");
  const describe=(p:Point)=>p.run+" · "+t(...eventNames[p.storm])+t(" · initial wetness "," · 初始湿度 ")+p.wet+t("% · elapsed ","% · 模拟至 ")+clock(p.index+1);
  const values=(p:Point)=>t("Source ","源码 ")+num(p.source)+" − "+t("teaching ","教学 ")+num(p.teaching)+" ≈ "+signed(p.delta)+" mm";
  const preview=hover??winner;
  const unit=layer==="ratio"?"%":!cumulative(stat)?t("mm per 3 min","mm / 3 分钟"):t("cumulative mm","累计 mm");
  return <section className="ch-results" aria-label={t("Cross-event heatmaps","跨事件差值热图")}>
    {missing>0&&<div className="clb-warning" role="alert">{missing} {t("cases could not be verified and are excluded.","组算例加载或核验失败，暂未参与比较。")}　
      <button type="button" onClick={retry}>{t("Retry","重试")}</button></div>}
    <div className="ct-layers" role="group" aria-label={t("Heatmap layer","热图图层")}>
      {layers(metric).map(k=><button type="button" data-layer={k} key={k} aria-pressed={k===layer}
        onClick={()=>{setPeek(undefined);change({...filters,layer:k})}}>
        {isPhase(k)&&<i style={{background:accents[k]}}/>}{t(...layerNames[k])}
      </button>)}
      {metric!=="total"&&<button type="button" className="ct-all" onClick={showTotal}>{t("All 3 terms of total runoff","总径流三项分解")} →</button>}
    </div>
    <div className="ch-top">
      <div>
        <h3>{t(...metricNames[metric])} · {t(...labels[stat])} <small>({unit})</small></h3>
        <span role="status">{all.length} / {rows.length} {t("verified","组已核验")}
          {withheld>0&&" · "+withheld+t(" unconfirmed"," 组待确认")}</span>
      </div>
      {layer==="lead"?<div className="ct-legend">
        {contributing(metric).map(k=><span key={k}><i style={{background:accents[k]}}/>{t(...componentNames[k])}</span>)}
        <small>{t("Color shows the largest absolute term. Number shows its signed contribution.","颜色表示绝对贡献最大的过程，数字为该项有符号贡献。")}</small>
      </div>:winner&&<div className="ch-scale">
        {offset?<div><span>{t("Less cancellation","抵消弱")}</span><b>{t(...layerNames[layer])}</b><span>{t("More cancellation","抵消强")}</span></div>:
          <div><span>{layer==="net"?t("Source lower","源码较小"):t("Negative","负贡献")}</span><b>{layer==="net"?"Δ = "+t("source − teaching","源码 − 教学"):t(...layerNames[layer])+" · mm"}</b><span>{layer==="net"?t("Source higher","源码较大"):t("Positive","正贡献")}</span></div>}
        <i data-offset={offset} data-flat={limit<1e-12}/>
        {offset?<div><span>0</span><span>{layer==="ratio"?"100%":num(limit)+" mm"}</span></div>:
          <div><span>{signed(-limit)}</span><span>0</span><span>{signed(limit)}</span></div>}
      </div>}
    </div>
    {winner?<div className="ch-winner">
      <div className="ch-best">
        <span>{layer==="net"?t("At largest |Δ|","绝对差值最大的一组"):layer==="cancelled"?t("Largest offset","抵消量最大的一组"):
          layer==="ratio"?t("Highest cancellation","抵消率最高的一组"):t("Largest |contribution|","绝对贡献最大的一组")}</span>
        <strong>{readout(winner)}</strong>
      </div>
      <div>
        <b>{describe(winner)}</b>
        <span>{values(winner)}</span>
      </div>
      <button type="button" data-action="largest" onClick={()=>open(winner)}>{t("Trace this case","查看对应过程")} <ArrowRight size={15}/></button>
    </div>:<div className="clb-warning" role="status">{all.length?
      t("All contributions are negligible. A cancellation percentage is undefined.","各项贡献都接近零，无法计算抵消率。"):
      t("No verified pairs. Change the events, wetness or schemes.","所选组合暂无可比结果。请调整事件、初始土壤湿度或方案。")}</div>}
    <BudgetHelp metric={metric}/>
    {preview&&<div className="ct-preview">
      <div className="ct-context"><b>{hover?t("Preview","当前格"):t("Breakdown","上方组合")}</b>
        <span>{hover?describe(preview):t("Process contributions · mm","按过程分解 · mm")}</span>
        <small>{t("Select a process to view its animation and equations.","点击下方过程，查看该项动画和公式。")}</small>
      </div>
      <Contributions b={preview.budget} metric={metric} net={preview.delta} select={phase=>open(preview,phase)}/>
    </div>}
    <div className="ch-hint">
      <span>{t("Rows are rainfall events, columns are initial wetness. Select a cell for the matched time step.",
        "行是降雨事件，列是初始土壤湿度。点选任意色块查看对应时刻的动画和公式。")}
        {layer==="ratio"&&t(" A dash marks a negligible denominator.","「—」表示分母接近零。")}
      </span>
    </div>
    <div className="ch-grid" data-count={runs.length} data-layer-view={layer}>
      {runs.map(run=>{
        const best=strongest(all.filter(c=>c.run===run),layer);
        return <article key={run} data-run={run} className="ch-card">
          <div className="ch-run">
            <b style={{color:colors[run]}}>{run}</b>
            <span>{schemeName(run,language)}</span>
          </div>
          <table aria-label={run+" · "+t(...metricNames[metric])+" · "+unit}>
            <thead><tr><th scope="col">{t("Event","降雨事件")}</th>
              {wets.map(w=><th scope="col" key={w}>{w}%</th>)}</tr></thead>
            <tbody>{storms.map(storm=><tr key={storm}>
              <th scope="row" title={t(...eventNames[storm])}>{t(...short[storm])}
                <small>{total(storm)} mm</small>
              </th>
              {wets.map(wet=>{
                const id=keyOf({run,storm,wet});
                const row=byId.get(id)!;
                const p=row.cell;
                const v=p?layerValue(p,layer):null;
                const main=p?leader(p.budget):"none";
                const leadColor=main==="none"?"#edf1ee":main==="tie"?"#5b607a":accents[main];
                const shade=layer==="lead"?{backgroundColor:leadColor,color:main==="none"?"#495e56":"white"}:
                  color(v??0,layer==="ratio"?100:limit,offset);
                const description=p?describe(p)+" · "+values(p)+" · "+summary(p.budget):"";
                return <td key={wet}>
                  {p?<button type="button" className="ch-cell" data-id={id} data-step={p.index+1}
                    data-preview={peek===id} data-max={v!==null&&limit>=1e-12&&Math.abs(v)===limit} data-lead={layer==="lead"?main:undefined}
                    style={shade} aria-label={description} title={description}
                    onPointerEnter={e=>{if(e.pointerType==="mouse")setPeek(id)}}
                    onFocus={()=>setPeek(id)}
                    onClick={()=>open(p)}>{layer==="lead"?<>
                      <span>{main==="tie"?t("Tie","并列"):main==="none"?t("None","近零"):t(...compactNames[main])}</span>
                      <small>{main==="tie"?t("Equal","等幅"):compact(v??0)}</small>
                    </>:v===null?"—":layer==="ratio"?percentage(p.budget.ratio):layer==="cancelled"?compact(v).replace(/^\+/,""):compact(v)}</button>:
                    <span className="ch-unavailable" data-status={row.status} title={explanation(row)}>
                      {row.status==="failed"?t("Error","失败"):t("TBC*","待确认")}
                    </span>}
                </td>;
              })}
            </tr>)}</tbody>
          </table>
          {best&&<button type="button" className="ch-run-peak" onClick={()=>open(best)}>
            {offset?t("Highest","本方案最高"):t("Largest magnitude","本方案绝对值最大")} · {t(...short[best.storm])} · {best.wet}% · {readout(best)} <ChevronRight size={14}/>
          </button>}
        </article>;
      })}
    </div>
    {withheld>0&&<p className="ch-limits">{t("* Hatched cells are unconfirmed and excluded from the scale and ranking.","斜纹格为待确认组合，不参与色标和最大差值计算。")}
      {Array.from(new Set(rows.filter(r=>!r.cell&&r.status!=="failed").map(r=>r.setting.run+" · "+explanation(r)))).join(" / ")}</p>}
    <p>{stat==="end"?t("Each cell compares totals through the last recorded step. Rain amounts and simulation windows vary between events.",
      "每格对应整段模拟结束时的累计水量差。各事件总雨量和模拟时长不同。"):
      stat==="cancel"?t("Each cell uses the first step with the most cancellation in mm. If no step has opposing contributions, the first step is shown.","各格取抵消量首次达到最大的 3 分钟。若整场均无抵消，则显示第一步。"):
      t("Each cell uses the first largest absolute gap of the selected water flux. Its time may differ from neighboring cells.",
        "各格分别取所选水量指标的绝对差值首次达到最大的时刻，保留正负号。相邻格可能对应不同时刻。")}
      {t(" All times are elapsed. Gaps quantify model differences, not accuracy."," 时间从模拟开始计起。差值用于比较两种计算方法，不能据此判断哪种更准确。")}</p>
    {storms.includes("zhengzhou-2021")&&<p>{t("Zhengzhou uses hourly station observations starting at 08:00 CST on 20 July 2021. Soil conditions are prescribed. Other rains are illustrative.",
      "郑州采用 2021 年 7 月 20 日北京时间 08:00 起的站点小时雨量，土壤条件为试验设定。其余降雨为教学情景。")} <a href={zhengzhouEvent.source.url} target="_blank" rel="noreferrer">Zhang et al. (2026) · S2 ↗</a></p>}
  </section>;
}
