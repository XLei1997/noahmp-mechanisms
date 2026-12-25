import {useId,useState} from "react";
import {ArrowUpRight,Calculator,ChevronDown,Sigma} from "lucide-react";
import MathBlock from "./math-block";
import {useTranslation} from "./i18n";
import {upstreamFile,version} from "./model-baseline";
import {formulas,schaakeStep} from "./formulas";
import {comparisonColor} from "./comparison";
import "./formula-panel.css";

export type FormulaChoice={value:string;name:string;reference?:boolean};
const kinds={
  model:["Model relation","模型关系式"],
  principle:["Conceptual form","原理简式"],
  switch:["Decision rule","方案判据"]
} as const;

function notation(text:string){
  return text.split(/(_[A-Za-z]+)/).map((part,j)=>part.startsWith("_")?<sub key={j}>{part.slice(1)}</sub>:part);
}

function TrySchaake(){
  const {t}=useTranslation();
  const [water,setWater]=useState(20),[storage,setStorage]=useState(30);
  const {infiltration,runoff}=schaakeStep(water,storage);
  return <details className="fm-calc">
    <summary><Calculator size={16}/>{t("Try Schaake with a single water input","代入看一看 · Schaake 单步产流")}<ChevronDown size={15}/></summary>
    <p>{t("Teaching example with no ice, no binding conductivity floor and no later overflow. D is the part of the soil water deficit available during this step. These sliders are separate from the lab.",
      "教学算例假定无冻土、导水下限不起作用，后续无饱和溢水。D 是本步能利用的储水缺口。调节算例不会改变实验设置。")}</p>
    <div className="fm-sliders">
      <label>{t("Liquid input W","土面来水 W")} <b>{water} mm</b>
        <input type="range" min="0" max="60" value={water} onChange={e=>setWater(+e.target.value)} aria-label={t("Liquid input (mm)","土面来水（mm）")}/></label>
      <label>{t("Available deficit D","可用储水缺口 D")} <b>{storage} mm</b>
        <input type="range" min="0" max="90" value={storage} onChange={e=>setStorage(+e.target.value)} aria-label={t("Available deficit (mm)","可用储水缺口（mm）")}/></label>
    </div>
    <output>
      <span>{t("Infiltration","入渗")}　{water?("I = "+water+" × "+storage+" / ("+water+" + "+storage+")"):"I"} = <b>{infiltration.toFixed(1)} mm</b></span>
      <span>{t("Runoff","产流")}　R₀ = {water} − {infiltration.toFixed(1)} = <b>{runoff.toFixed(1)} mm</b></span>
    </output>
    <div className="fm-meter" aria-hidden="true">
      <i style={{width:(water?infiltration/water*100:0)+"%"}}/><i style={{width:(water?runoff/water*100:0)+"%"}}/>
    </div>
    <p>{!water?t("With no incoming water, this partition contributes no runoff.","没有来水时，这一步不会产生新的地表径流。"):t("Hold W fixed and lower D. A wetter soil has less room to take up the same water.","固定 W，逐步调小 D。土壤越接近蓄满，同样的来水就越难全部入渗。")}</p>
  </details>;
}

export default function FormulaPanel({id,choices=[]}:{id:string;choices?:FormulaChoice[]}){
  const {t,language}=useTranslation(),i=language==="zh"?1:0;
  const base=formulas[id],title=useId();
  const [reading,read]=useState("");
  if(!base)return null;
  const views=choices.filter(item=>base.variants?.[item.value]);
  const current=views.find(o=>o.value===reading);
  const formula=current?base.variants![current.value]:base;
  const [file,range]=formula.source.split("#");
  return <section id="process-equation" data-id={id} className="fm-panel" aria-labelledby={title} tabIndex={-1}>
    <div className="fm-head">
      <h3 id={title}><Sigma size={17}/>{t("Key equation","核心公式")}</h3>
      <span>{kinds[formula.kind][i]}</span>
      <a href={upstreamFile(formula.source)} target="_blank" rel="noreferrer" title={file+" "+range}>
        {t("Source","源码")} {version} · {range.replace("-L","–")} <ArrowUpRight size={14}/>
      </a>
    </div>
    {views.length>0&&<div className="fm-choices" role="group" aria-label={t("Read an equation for the selected schemes","查看已选方案的公式")}>
      <button type="button" aria-pressed={!current} onClick={()=>read("")}>{t("Overview","共同原理")}</button>
      {views.map((view,j)=><button key={view.value} type="button" aria-pressed={current===view} data-value={view.value} onClick={()=>read(view.value)}>
        <i aria-hidden="true" style={{background:view.reference?"#777":comparisonColor(j)}}/>
        {view.reference?t("Guide","仅原理"):j===0?t("Baseline","基准"):t("Compare "+j,"对照 "+j)} · {view.name}
      </button>)}
    </div>}
    <div className="fm-content" aria-live="polite" aria-atomic="true">
      <MathBlock tex={formula.tex}/>
      <p>{notation(formula.explanation[i])}</p>
      <div className="fm-symbols"><strong>{t("Symbols and units","符号与单位")}</strong><span>{notation(formula.symbols[i])}</span></div>
    </div>
    {id==="run"&&<a className="fm-live-link" href="#run-calculation"><Calculator size={16}/>{t("Use these schemes in the animation · step through the math →","用所选方案看动画，逐步代入计算 →")}</a>}
    {id==="run"&&(!current||current.value==="3")&&<TrySchaake/>}
    {views.length>0&&<small>{t("Read a formula above. Change the comparison below.","点上方方案名切换公式。在下方调整基准和对照方案。")}</small>}
  </section>;
}
