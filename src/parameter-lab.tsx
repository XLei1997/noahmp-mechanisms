import { useDeferredValue, useMemo, useState } from "react";
import { ArrowUpRight, Download, RotateCcw } from "lucide-react";
import { useTranslation } from "./i18n";
import { localizeEvent, schemeName } from "./localize-data";
import { Range, Select } from "./controls";
import { SchemeBadge } from "./comparison";
import { rainStats } from "./rainfall";
import type { RainEvent } from "./rainfall";
import { drainHours, surfaceDefaults } from "./runoff";
import type { Conditions } from "./runoff";
import type { RunId } from "./schemes";
import { upstreamFile, version } from "./model-baseline";
import { downloadBlob } from "./run-exports";
import { measure, metrics, parameters, parameterByScheme, referenceValue } from "./parameter-values";
import type { ParameterKey, ParameterMetric } from "./parameter-values";
import "./parameter-lab.css";

type Props={selected:readonly RunId[]; conditions:Conditions; forcing:RainEvent|null};
type Translate=(en:string,zh:string)=>string;
const trialDefaults: Record<ParameterKey,number> = {
  conductivity:24, saturatedMax:.38, storageScale:250, wetnessPower:6,
  vicShape:.18, freeWaterPower:.18, dynamicVicShape:.18,
};

function display(value:number, signed=false){
  const magnitude=Math.abs(value);
  const sign=value<0?"−":signed&&value>0?"+":"";
  return sign+(magnitude>0&&magnitude<.005 ? magnitude.toExponential(1) : magnitude.toFixed(2));
}
function csvCell(v:string|number){
  if(typeof v==="number")return String(v);
  return '"'+(/^[\t\n\r]|^\s*[=+@-]/.test(v)?"'":"")+v.replaceAll('"','""')+'"';
}

function constants(id:RunId,t:Translate) {
  const depth=t("Water-table decay 0.85 m⁻¹","水位衰减系数 0.85 m⁻¹");
  switch(id) {
    case "RUN1":return depth+t(", aquifer discharge scale 3.5 mm/h","，含水层排泄尺度 3.5 mm/h");
    case "RUN2":return depth+t(", equilibrium depth exponent 1.25","，平衡埋深公式指数 1.25");
    case "RUN3":return t("The storage factor is 1 − exp(−Ksat × Δt / 175 mm).","可用蓄水比例为 1 − exp(−Ksat × Δt / 175 mm)。");
    case "RUN4":return t("Wetness floor 0.01 and exponent 4 follow the source equation.","相对湿度下限 0.01 和指数 4 沿用源码公式。");
    case "RUN5":return depth+t(", depth offset 2 m","，埋深偏移量 2 m");
    case "RUN6":return t("The upper two layers store up to 168 mm.","上部两层总蓄水容量 168 mm。");
    case "RUN7":return t("Relative field-capacity threshold 0.57","相对田间持水量阈值 0.57");
    case "RUN8":return t("Infiltration limit uses a 0.62 Ksat term and wetting time offset of 0.08 h.","入渗能力上限含 0.62 Ksat 项，湿润时间偏移量 0.08 h。");
  }
}

export default function ParameterLab({selected,conditions,forcing}:Props){
  const {language,t}=useTranslation();
  const choices:ParameterKey[]=["conductivity",...new Set(selected.map(id=>parameterByScheme[id]))];
  const [choice,setChoice]=useState<ParameterKey>("conductivity");
  const [override,setOverride]=useState<number|null>(null);
  const [metric,setMetric]=useState<ParameterMetric>("total");
  const key=choices.includes(choice)?choice:"conductivity";
  const spec=parameters[key];
  const [min,max,step]=spec.bounds;
  const original=referenceValue(key,conditions);
  const next=original===trialDefaults[key] ? 10 : trialDefaults[key];
  const trial=choice===key ? (override??next) : next;
  // Defer drag updates, never carry a previous control's units into another.
  const pending=useDeferredValue(useMemo(()=>({key,trial}),[key,trial]));
  const applied=pending.key===key ? pending.trial : trial;
  const updating=trial!==applied;
  const unit=metric==="peak"?"mm/h":"mm";
  const reference=useMemo(()=>selected.map(id=>({id,values:measure(id,conditions,forcing??undefined)})),[conditions,selected,forcing]);
  const trials=useMemo(()=>reference.map(({id,values})=>{
    const applies=key==="conductivity"||parameterByScheme[id]===key;
    const result=applies ? (applied===original ? values : measure(id,conditions,forcing??undefined,key,applied)) : null;
    return {id,values,result};
  }),[reference,conditions,forcing,key,applied,original]);
  const rows=trials.map(({id,values,result})=>({
    id, value:values[metric], adjusted:result?.[metric]??null, delta:result ? result[metric]-values[metric] : null,
  }));
  const extent=Math.max(0,...rows.map(row=>Math.max(row.value,row.adjusted??row.value)));
  const width=(n:number)=>extent>0 ? 100*n/extent+"%" : "0%";
  const spread=rows.length>1 ? Math.max(...rows.map(r=>r.value))-Math.min(...rows.map(r=>r.value)) : null;
  const affected=rows.filter(r=>r.delta!==null);
  if(!affected.length)return null;
  const highest=affected.reduce((a,b)=>Math.abs(b.delta!)>Math.abs(a.delta!)?b:a);
  const rainfall=forcing ? rainStats(forcing) : {total:conditions.rain*conditions.duration,end:conditions.duration+drainHours};
  const event=forcing ? localizeEvent(forcing,language).title : t("Uniform rain","均匀降雨");
  const sourceExample=spec.examples.find(e=>e.value===applied);
  const source=sourceExample ? t("Table","查表值")+" · "+t(...sourceExample.label) :
    applied===original ? t("Replay setting","原始设置") : t("Teaching scenario","教学情景");
  const na=t("Not applicable","不适用");

  function exportResults(){
    const header=language==="zh"
      ? ["事件","事件编号","降雨量_mm","计算时长_h","初始湿度_%","原饱和导水率_mm/h","侧向边界","方案","基准方案","参数","参数单位","原值","试验值","取值依据","指标","指标单位","原结果","试验结果","试验减原结果","原结果相对基准差","计算方法","参数参考"]
      : ["event","event_id","rain_mm","window_h","initial_wetness_pct","initial_ksat_mm_h","boundary","scheme","baseline","parameter","parameter_unit","reference","trial","value_source","metric","metric_unit","original_result","trial_result","parameter_delta","original_delta_vs_baseline","method","reference_url"];
    const data=rows.map(row=>[
      event,forcing?.id??"demo",rainfall.total,rainfall.end,conditions.wetness,conditions.conductivity,
      conditions.boundary,row.id,rows[0].id,t(...spec.name),spec.unit||"1",
      row.adjusted===null?na:original,row.adjusted===null?na:applied,row.adjusted===null?na:source,
      t(...metrics[metric]),unit,row.value,row.adjusted??na,row.delta??na,row.value-rows[0].value,
      t("Teaching soil column","教学土柱"),spec.link,
    ]);
    const csv=[header,...data].map(line=>line.map(csvCell).join(",")).join("\r\n");
    downloadBlob(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}),t("noah-mp-sensitivity-","Noah-MP-参数敏感性-")+key+"-"+metric,".csv");
  }

  return <section className="ps-lab ml-white-panel" aria-labelledby="ps-title">
    <header>
      <div><h2 id="ps-title">{t("What changes when you adjust one parameter?","只调整一个参数，径流会变多少？")}</h2>
        <p>{event} · {t("Rain","降雨")} {Number(rainfall.total.toFixed(3))} mm · {t("Full window","完整时段")} {Number(rainfall.end.toFixed(3))} h · {t("Initial wetness","初始湿度")} {conditions.wetness}%</p>
      </div>
      <button type="button" className="ml-export-button" disabled={updating} onClick={exportResults}><Download size={15}/>{t("Sensitivity CSV","敏感性结果 CSV")}</button>
    </header>
    <div className="ps-grid">
      <div className="ps-controls">
        <Select label={t("Parameter to vary","选择要调整的参数")}>
          <select value={key} onChange={e=>{setChoice(e.target.value as ParameterKey);setOverride(null);}}>
            {choices.map(k=><option key={k} value={k}>{t(...parameters[k].name)} · {k==="conductivity"?t("All","全部方案"):selected.filter(id=>parameterByScheme[id]===k).join("/")}</option>)}
          </select>
        </Select>
        <div className="ps-reset">
          <span>{t("Original","原值")} <b>{original} {spec.unit}</b></span>
          <button type="button" onClick={()=>{setChoice(key);setOverride(original);}}><RotateCcw size={13}/>{t("Restore original","恢复原值")}</button>
        </div>
        <Range label={t("Trial value","试验值")} unit={spec.unit} min={min} max={max} step={step} value={trial}
          onChange={v=>{setChoice(key);setOverride(v);}}/>
        {spec.examples.length>0&&<div className="ps-examples">
          {spec.examples.map(e=><button type="button" key={e.value} aria-pressed={e.value===trial} onClick={()=>{setChoice(key);setOverride(e.value);}}>
            {t(...e.label)} {e.value}
          </button>)}
        </div>}
        <p>{t(...spec.effect)}</p>
        <p className="ps-note">{t(...spec.source)} <a href={spec.link} target="_blank" rel="noreferrer">{t("Source","查看依据")} <ArrowUpRight size={13}/></a></p>
      </div>
      <div className="ps-chart" aria-busy={updating}>
        <div className="ps-heading">
          <h3>{t("Teaching column","教学土柱")} · {unit}</h3>
          <select aria-label={t("Sensitivity metric","敏感性指标")} value={metric} onChange={e=>setMetric(e.target.value as ParameterMetric)}>
            {(Object.keys(metrics) as ParameterMetric[]).map(k=><option key={k} value={k}>{t(...metrics[k])}</option>)}
          </select>
        </div>
        <div className="ps-key">
          <span><i/>{t("Original","原值")} {original} {spec.unit}</span>
          <span><i/>{t("Trial","试验值")} {applied} {spec.unit}</span>
          <span>{t("Δ = trial − original","Δ = 试验结果 − 原结果")}</span>
        </div>
        {rows.map(({id,value,adjusted,delta},i)=><div key={id} className="ps-row">
          <div className="ps-name"><SchemeBadge index={i}/><strong>{id}</strong><span>{schemeName(id,language)}</span></div>
          <div className="ps-bars">
            <div><i aria-hidden="true"><b style={{width:width(value)}}/></i><span>{display(value)}</span></div>
            {adjusted!==null&&<div><i aria-hidden="true"><b style={{width:width(adjusted)}}/></i><span>{display(adjusted)}</span></div>}
          </div>
          <div className="ps-delta">{delta===null?na:"Δ "+display(delta,true)}</div>
        </div>)}
        <div className="ps-reading" aria-live="polite">
          <p><strong>{t("Scheme spread","方案差异")}</strong> {spread!==null?
            t(`The range across original runs is ${display(spread)} ${unit}.`,`各方案原结果的最大值与最小值相差 ${display(spread)} ${unit}。`):
            t("Add a comparison scheme to measure the spread.","添加对照方案后可比较方案间差异。")}</p>
          <p><strong>{t("Parameter effect","参数影响")}</strong> {highest.delta===0?
            t("The selected output is unchanged in all applicable runs.","适用方案的当前指标均未变化。"):
            affected.length===1?t(`${highest.id} changes by ${display(highest.delta!,true)} ${unit}.`,`${highest.id} 变化了 ${display(highest.delta!,true)} ${unit}。`):
            t(`Largest absolute change in this test · ${highest.id} (${display(highest.delta!,true)} ${unit}).`,`本次绝对变化最大的是 ${highest.id}（${display(highest.delta!,true)} ${unit}）。`)}</p>
        </div>
        <p className="ps-note">{t("Each run keeps the same rain and initial wetness. The change applies only here. Sensitivity depends on the tested values and event.","各方案使用相同降雨和初始湿度。调整仅在本页生效，敏感性取决于所选取值和事件。")}</p>
      </div>
    </div>
    <details>
      <summary>{t("Parameter sources and assumptions by scheme","各方案参数取值与来源")}</summary>
      <p>{t("Teaching settings use four layer capacities of 42, 126, 252 and 420 mm. Soil examples substitute one STAS table entry at a time. Actual site properties remain unconfirmed.","教学土柱四层蓄水容量依次为 42、126、252 和 420 mm。土壤示例每次只代入 STAS 表中的一个参数，站点真实土壤属性待确认。")}</p>
      <p>{t("The baseline comparison includes differences in each scheme’s built-in constants. This test does not partition total uncertainty.","原始方案差异同时包含各方案内置参数取值的影响。本试验无法分解总不确定性。")}</p>
      {selected.map(id=>{
        const k=parameterByScheme[id], item=parameters[k];
        return <div key={id} className="ps-source">
          <strong>{id}</strong><div><b>{t(...item.name)} · {surfaceDefaults[k]} {item.unit}</b>
          <p>{t(...item.source)} {constants(id,t)}</p></div>
          <a href={item.link} target="_blank" rel="noreferrer">{version} <ArrowUpRight size={14}/></a>
        </div>;
      })}
      <div className="ps-links">
        <a href="https://github.com/XLei1997/noahmp-mechanisms/blob/main/src/runoff.ts" target="_blank" rel="noreferrer">{t("Teaching equations","教学公式")}</a>
        <a href={upstreamFile("parameters/NoahmpTable.TBL")+"#L786-L842"} target="_blank" rel="noreferrer">NoahmpTable.TBL · STAS</a>
        <a href={upstreamFile("drivers/hrldas/WaterVarInTransferMod.F90")+"#L156-L280"} target="_blank" rel="noreferrer">{t("HRLDAS parameter assignment","HRLDAS 参数赋值")}</a>
      </div>
    </details>
  </section>;
}
