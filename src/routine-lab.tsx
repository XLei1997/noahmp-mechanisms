import { useState } from "react";
import { ArrowUpRight, Download, RotateCcw } from "lucide-react";
import { SchemeBadge } from "./comparison";
import { useTranslation } from "./i18n";
import { schemeName } from "./localize-data";
import { upstreamFile, version, revision } from "./model-baseline";
import { downloadBlob } from "./run-exports";
import type { RunId } from "./schemes";
import samples from "./run-samples.json";
import "./routine-lab.css";

const routines:Record<RunId,string>={
  RUN1:"TopModelGrd", RUN2:"TopModelEqui", RUN3:"FreeDrain", RUN4:"Bats",
  RUN5:"TopModelMmf", RUN6:"Vic", RUN7:"XinAnJiang", RUN8:"DynamicVic",
};
const hasTableDepth=(id:RunId)=>id==="RUN1"||id==="RUN2"||id==="RUN5";
const sourceOf=(id:RunId)=>upstreamFile("src/RunoffSurface"+routines[id]+"Mod.F90");
const run8Branch=sourceOf("RUN8")+"#L157";
const project="https://github.com/XLei1997/noahmp-mechanisms/blob/main/";
const stateGrid:Readonly<Record<string,readonly (number|null)[]>>=samples.cases;
const soilGrid:Readonly<Record<number,readonly number[]>>=samples.soil;
const presets={soil:6,rate:30,wetness:60,depth:2};
const fieldValues={soil:[3,6,12],rate:[5,15,30,60,100],wetness:[30,45,60,75,90,98],depth:[1,2,3]};
const flux=(value:number)=>value.toFixed(5);
const sign=(value:number)=>(value>0?"+":"")+flux(value);

export default function RoutineLab({selected}:{selected:readonly RunId[]}) {
  const {language,t}=useTranslation();
  const [state,setState]=useState(presets);
  const {soil,rate,wetness,depth}=state;
  const soilName:Record<number,string>={3:t("Sandy loam","砂壤土"),6:t("Loam","壤土"),12:t("Clay","黏土")};
  const fields={
    soil:t("Soil type","土壤类型"),rate:t("Water input rate at soil · mm/h","土面来水强度 · mm/h"),
    wetness:t("Relative saturation · %","土壤相对饱和度 · %"),depth:t("Water-table depth · m","地下水位埋深 · m"),
  };
  const usesDepth=selected.some(hasTableDepth);
  const usesMoisture=selected.some(id=>!hasTableDepth(id));
  const sampleKey=[soil,rate,wetness,depth].join("-");
  const rates=stateGrid[sampleKey];
  const soilData=soilGrid[soil];
  if(!rates||!soilData||!selected.length){
    return <p role="status">{t("Surface partition for this state is unconfirmed.","该状态的地表水量分配待确认。")}</p>;
  }
  const pending=t("Pending confirmation","待确认");
  const reason=t("The initial value of DepthYTmp may be uncertain in this RUN8 branch.",
    "当前 RUN8 分支中临时变量 DepthYTmp 的初值可能存在不确定性。");
  // File order is OptRunoffSurface 1…8. Five decimal places are retained in
  // mm/h. Keep nulls out of all arithmetic, including baseline differences.
  const partitions=selected.map(id=>{
    const option=Number(id.slice(3));
    const value=rates[option-1];
    if(value==null||!Number.isFinite(value)) return {id,option,result:null};
    const runoff=Math.round(value*100000);
    return {id,option,result:{runoff,share:runoff/(rate*100000),infiltration:rate*100000-runoff}};
  });
  const baseline=partitions[0].result;
  const rows=partitions.map(row=>({...row,delta:row.result&&baseline ? (row.result.runoff-baseline.runoff)/100000 : null}));
  const ksat=Number((soilData[3]*3600000).toFixed(4));
  const [fmax,kref,dkref]=samples.reference;
  const methodLinks=[
    [t("STAS soil table","STAS 土壤参数表"),upstreamFile("parameters/NoahmpTable.TBL")+"#L786-L842"],
    [t("Surface dispatch","地表产流调用"),upstreamFile("src/SoilWaterMainMod.F90")+"#L108-L187"],
    [t("RUN8 branch · line 157","RUN8 分支 · 第 157 行"),run8Branch],
    [t("Fortran driver","Fortran 算例驱动"),project+"scripts/sample-runoff.f90"],
    [t("Build and checks","算例生成与检验"),project+"scripts/sample-runoff.py"],
    [t("All samples","全部算例"),project+"src/run-samples.json"],
  ];
  function save(){
    const header=language==="zh"
      ? ["模型版本","源码提交","计算范围","基准方案","方案","地表产流开关","土壤类型_STAS","土壤类型名称","土面来水强度_mm/h","土壤相对饱和度_%","设定地下水位埋深_m","本例程使用埋深","时步_s","饱和导水率_mm/h","饱和含水量_m³/m³","地表产流_mm/h","入渗_mm/h","地表产流占比_%","地表产流相对基准差_mm/h","地表产流源码","算例驱动","说明"]
      : ["version","commit","scope","baseline","scheme","OptRunoffSurface","soil_class_STAS","soil","soil_input_mm_h","relative_saturation_percent","prescribed_depth_m","uses_depth","step_s","ksat_mm_h","saturation_m3_m3","surface_runoff_mm_h","infiltration_mm_h","runoff_percent","surface_delta_vs_baseline_mm_h","source","driver","note"];
    const table=rows.map(({id,option,result,delta})=>[
      version,revision,t("Independent surface partition","独立地表水量分配"),rows[0].id,id,option,soil,soilName[soil],rate,wetness,depth,
      hasTableDepth(id)?t("Yes","是"):t("No","否"),1800,ksat,soilData[0],
      result?flux(result.runoff/100000):pending,result?flux(result.infiltration/100000):pending,
      result?(result.share*100).toFixed(5):pending,delta===null?pending:flux(delta),
      !result&&id==="RUN8"?run8Branch:sourceOf(id),project+"scripts/sample-runoff.f90",
      !result?(id==="RUN8"?reason:pending):!baseline?t("Baseline pending confirmation","基准值待确认"):"",
    ]);
    const csv=[header,...table].map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(",")).join("\r\n");
    downloadBlob(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}),t("noah-mp-surface-","Noah-MP-地表产流例程-")+sampleKey,".csv");
  }

  return <section className="rs-panel ml-white-panel" aria-labelledby="rs-title">
    <header>
      <div>
        <div className="rs-kicker">Noah-MP {version} · {t("Fortran samples","Fortran 例程算例")}</div>
        <h2 id="rs-title">{t("How does each routine split the same water input?","相同的土面来水，各例程如何分配？")}</h2>
      </div>
      <button type="button" className="ml-export-button" onClick={save}><Download size={15}/>{t("Sample CSV","算例 CSV")}</button>
    </header>
    <p className="rs-intro">{t("Keep the selected schemes and set independent inputs for 30 minutes. These precomputed samples show the initial surface partition only. They exclude event time series, soil substeps, overflow, subsurface runoff and channel routing.",
      "沿用已选方案，单独指定 30 分钟的输入。这里展示地表产流例程首次分配的预计算结果，不接入事件时间序列，未执行土壤水分子步迭代、蓄水溢流、地下径流和河道汇流。")}</p>
    <div className="rs-grid">
      <div className="rs-inputs">
        <div className="rs-heading"><h3>{t("Prescribed state","指定土柱状态")}</h3>
          <button type="button" onClick={()=>setState(presets)}><RotateCcw size={14}/>{t("Reset","重置")}</button>
        </div>
        {(Object.keys(fields) as (keyof typeof fields)[]).map(key=><fieldset key={key}>
          <legend>{fields[key]}</legend>
          <div>{fieldValues[key].map(v=><button type="button" key={v}
            aria-pressed={state[key]===v} onClick={()=>setState(old=>({...old,[key]:v}))}>
            {key==="soil"?soilName[v]:v}
          </button>)}</div>
        </fieldset>)}
        <div className="rs-soil">
          <b>STAS {soil} · {soilName[soil]}</b>
          <span>Ksat {ksat} mm/h</span>
          <span>θsat {soilData[0]} m³/m³</span>
        </div>
        <p>{t("Switching soil changes several table values. Every layer uses the same ratio of water content to saturated water content.",
          "切换土壤会同时改变一组查表参数。相对饱和度为含水量与饱和含水量之比，四层取值相同。")}</p>
      </div>
      <div className="rs-output">
        <div className="rs-heading">
          <h3>{t("Surface partition","土面水量分配")}</h3>
          <b>{rate} mm/h · {rate/2} mm {t("in 30 min","/ 30 分钟")}</b>
        </div>
        <div className="rs-legend">
          <span><i/>{t("Surface runoff","地表产流")}</span>
          <span><i/>{t("Infiltration","入渗")}</span>
          <span>{t("Δ runoff vs ","Δ 地表产流相对 ")}{rows[0].id}{t(""," 的差值")}</span>
        </div>
        <div className="rs-rows" aria-live="polite">
          {rows.map(({id,result,delta},i)=><div className="rs-row" key={id}>
            <div className="rs-name">
              <SchemeBadge index={i}/>
              <a href={sourceOf(id)} target="_blank" rel="noreferrer"
                title={t("Open the Fortran source","查看 Fortran 源码")}>{id} · {schemeName(id,language)} <ArrowUpRight size={13}/></a>
              {i>0&&<span>Δ {delta===null?pending:sign(delta)+" mm/h"}</span>}
            </div>
            {result?<div>
              <div className="rs-track" aria-hidden="true"><b style={{width:result.share*100+"%"}}/></div>
              <div className="rs-values">
                <span>{t("Runoff","产流")} <b>{flux(result.runoff/100000)}</b> mm/h</span>
                <span>{t("Infiltration","入渗")} <b>{flux(result.infiltration/100000)}</b> mm/h</span>
              </div>
            </div>:<p className="rs-pending">
              <strong>{pending}</strong> {id==="RUN8"&&<>{reason} <a href={run8Branch} target="_blank" rel="noreferrer">{t("Source line 157","源码第 157 行")}</a></>}
            </p>}
          </div>)}
        </div>
        <p className="rs-hint">{usesDepth && usesMoisture?
          t("Try 1 m and 3 m at the same wetness. Only RUN1, RUN2 and RUN5 read water-table depth directly. The other routines respond to the prescribed soil moisture instead.",
            "保持土壤湿度不变，将埋深从 1 m 调至 3 m。仅 RUN1、RUN2 和 RUN5 直接读取埋深，其余方案响应指定的土壤含水量。"):
          usesDepth?t("Vary the water-table depth. With depth prescribed, changing wetness alone leaves these TOPMODEL partitions unchanged.",
            "试着改变地下水位埋深。在埋深已指定的条件下，单独改变湿度不会改变这些 TOPMODEL 例程的分配结果。"):
          t("Compare 30% and 75% saturation. The selected routines do not read water-table depth directly.",
            "试着比较 30% 和 75% 的相对饱和度。当前所选例程均不直接读取地下水位埋深。")}</p>
      </div>
    </div>
    <details>
      <summary>{t("How these samples were computed","算例如何生成与核对")}</summary>
      <p>{t("The driver calls eight OptRunoffSurface routines at 270 prescribed states each. Of 2,160 calls, 2,130 partitions are shown. In 30 RUN8 cases the initial value of DepthYTmp may be uncertain at line 157, so those results and dependent differences remain pending confirmation.",
        "算例驱动对 8 种 OptRunoffSurface 方案各调用 270 组指定状态，共 2,160 次，展示其中 2,130 个结果。30 个 RUN8 算例进入源码第 157 行所在分支，临时变量 DepthYTmp 的初值可能存在不确定性，对应结果及依赖它的差值均标为待确认。")}</p>
      <p>{t("These presets are experimental choices. Relative saturation and water-table depth are prescribed independently and may be out of hydraulic equilibrium. All four layers (0.1, 0.3, 0.6 and 1.0 m thick) use one STAS soil class, zero soil ice and zero frozen impermeable area.",
        "控件初值是试验设定。土壤相对饱和度和地下水位埋深独立指定，不保证水力平衡。四层厚度依次为 0.1、0.3、0.6 和 1.0 m，采用同一 STAS 土壤类型。土壤冰和冻结不透水面积均为零。")}</p>
      <p>{t("RUN5 receives a negative depth coordinate. RUN8 uses Philip infiltration. Its accumulator starts at zero here and at 10⁻⁶ m/s in SoilWaterMain. The Philip routine adds to the accumulator without using its initial value to compute the flux.",
        "RUN5 按例程约定传入负的水位深度坐标。RUN8 采用 Philip 入渗方案。算例驱动将累积项初值设为零，SoilWaterMain 设为 10⁻⁶ m/s。Philip 例程向该项累加通量，初值不参与本次通量计算。")}</p>
      <p>{t("Table values","参考表取值")} · FSATMX = {fmax}, REFKDT = {kref}, REFDK = {dkref} m/s. {t(
        "For the displayed samples, raw runoff and infiltration summed to the input within 0.0001 mm/h. Displayed infiltration is the input minus runoff rounded to five decimals.",
        "已展示算例中，原始产流与入渗之和与来水的差值小于 0.0001 mm/h。展示时，地表产流保留五位小数，入渗按来水减去该产流值计算。")}</p>
      <div className="rs-links">{methodLinks.map(([name,url])=><a key={url} href={url} target="_blank" rel="noreferrer">{name} <ArrowUpRight size={13}/></a>)}</div>
    </details>
  </section>;
}
