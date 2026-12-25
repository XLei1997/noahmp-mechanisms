import { useSelectionsForLab } from "./lab-selection";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, Calculator, CloudSnow, Pause, Play, Sun, Wind } from "lucide-react";
import OtherCalculation, { type OtherTrace, measurement } from "./other-calculation";
import Plot from "./plot";
import ProcessVisual from "./process-visual";
import { Range, fixed } from "./controls";
import { ComparisonLegend, ComparisonPicker, SchemeBadge, comparisonColor } from "./comparison";
import { canopyGap, details, detailsZh, frozenFraction, soilResistance } from "./process-math";
import type { Process } from "./process-math";
import { manualUrl } from "./schemes";
import { upstreamFile, version } from "./model-baseline";
import { useTranslation } from "./i18n";

const configs = {
  PTP: { label:"Rain and snow", baseline:"PTP2", alternative:"PTP5", metric:"Solid fraction", deltaUnit:"pp", digits:1, icon:CloudSnow, start:-8,end:8, step:.1, manual:"#page=26", file:"AtmosForcingMod.F90" },
  RAD: { label:"Canopy radiation", baseline:"RAD1", alternative:"RAD3", metric:"Direct gap fraction", deltaUnit:"pp", digits:1, icon:Sun, start:0,end:80, step:1, manual:"#page=53", file:"CanopyRadiationTwoStreamMod.F90" },
  SFR: { label:"Evaporation resistance", baseline:"SFR2", alternative:"SFR3", metric:"Surface resistance", deltaUnit:"s/m", digits:0, icon:Wind, start:10,end:100, step:1, manual:"#page=62", file:"ResistanceGroundEvaporationMod.F90" },
};
type Metrics = { label:string; value:string; unit:string }[];
type Output = { curve:number|null; art:number|null; secondary:number; artParameter:number; metrics:Metrics; trace:OtherTrace };

function pathwaySummary(kind:Process,id:string,out:Output,t:(en:string,zh:string)=>string) {
  const [first,second,third]=out.metrics;
  if(kind==="PTP") {
    if(out.art==null)return t("Supply the external solid fraction to calculate liquid and solid water equivalents.", "提供外部固态比例后可计算液态和固态水当量。");
    const method=id==="PTP5" ? t(" The wet-bulb scheme also uses humidity and pressure.", "湿球温度方案还使用湿度和气压。") : "";
    return t(`${first.value} mm falls as rain and ${second.value} mm as solid precipitation, in water equivalent.`,
      `以水当量计，${first.value} mm 为降雨，${second.value} mm 为固态降水。`)+method;
  }
  if(kind==="RAD")return t(`${first.value}% of direct shortwave radiation passes through gaps and ${third.value}% enters the two-stream solver. ${second.value}% of diffuse shortwave radiation passes through gaps.`,
    `${first.value}% 的直射短波辐射穿过空隙，${third.value}% 进入双流求解器。散射短波辐射的穿隙比例为 ${second.value}%。`);
  const snow=id==="SFR1" ? "" : t(`Snow covers ${third.value}% of the surface. `, `积雪覆盖地表的 ${third.value}%。`);
  const layer=second.unit ? t(`The estimated dry layer is ${second.value} cm thick. `, `估算干土层厚度为 ${second.value} cm。`) : "";
  return layer+snow+t(`Effective surface resistance is ${first.value} s/m.`, `地表有效阻力为 ${first.value} s/m。`);
}

export default function OtherProcess({kind}:{kind:Process}){
  const { t, language } = useTranslation();
  const config=configs[kind], info=(language === "zh" ? detailsZh : details)[kind];
  const label = t(config.label, { PTP:"雨雪分配", RAD:"冠层辐射", SFR:"蒸发阻力" }[kind]);
  const metric = t(config.metric, { PTP:"固态降水比例", RAD:"直射辐射穿隙比例", SFR:"地表阻力" }[kind]);
  const comparison = useSelectionsForLab()[kind==="PTP"?"ptp":kind==="RAD"?"rad":"sfr"];
  const [x,setX]=useState(kind==="PTP"?1.5:kind==="RAD"?55:43);
  const [precip,setPrecip]=useState(24),[humidity,setHumidity]=useState(70),[pressure,setPressure]=useState(90);
  const [externalReady,setExternalReady]=useState(false),[external,setExternal]=useState(45);
  const [cover,setCover]=useState(65),[index,setIndex]=useState(3.0);
  const [snow,setSnow]=useState(30),[snowResistance,setSnowResistance]=useState(150);
  const [playing,setPlaying]=useState(false);
  const [showWork,setShowWork]=useState(true);
  const options = info.schemes.map(([id, name]) => ({ id, label: id+" · "+name }));
  const hasExternal = comparison.selected.includes("PTP4");
  useEffect(()=>{
    const id = "process-principles-"+kind;
    if (window.location.hash==="#"+id) document.getElementById(id)?.scrollIntoView();
  },[kind]);

  function result(id:string,input:number):Output {
    if(kind==="PTP"){
      const f=frozenFraction(id,input,humidity,pressure,externalReady?external:null);
      const missing=f==null;
      const rain=missing?null:precip*(1-f), solid=missing?null:precip*f;
      return {
        curve:missing?null:f*100, art:f, secondary:0, artParameter:precip,
        trace:{kind:"PTP",temperature:input,humidity,pressure,precip,f,rain,solid},
        metrics:[
          {label:t("Liquid precipitation", "液态降水"),value:rain===null?t("Unconfirmed", "待确认"):measurement(rain),unit:missing?"":"mm"},
          {label:t("Solid water equivalent", "固态降水水当量"),value:solid===null?t("Unconfirmed", "待确认"):measurement(solid),unit:missing?"":"mm"},
          {label:t("Solid fraction", "固态降水比例"),value:missing?t("Unconfirmed", "待确认"):fixed(f*100),unit:missing?"":"%"},
        ],
      };
    }
    if(kind==="RAD"){
      const gap=canopyGap(id,cover,input,index);
      return {
        curve:gap.direct*100, art:gap.direct, secondary:index===0?0:cover/100, artParameter:input,
        trace:{kind:"RAD",angle:input,cover:cover/100,index,gap},
        metrics:[
          {label:t("Direct gap fraction", "直射辐射穿隙比例"),value:fixed(gap.direct*100),unit:"%"},
          {label:t("Diffuse gap fraction", "散射辐射穿隙比例"),value:fixed(gap.diffuse*100),unit:"%"},
          {label:t("Direct to two-stream", "进入双流求解的直射比例"),value:fixed((1-gap.direct)*100),unit:"%"},
        ],
      };
    }
    const result=soilResistance(id,input,snow,snowResistance);
    const modelsLayer=id==="SFR1"||id==="SFR4";
    return {
      curve:result.resistance,art:snow/100,secondary:modelsLayer?result.dryThickness*240:0,artParameter:input/100,
      trace:{kind:"SFR",result,snowResistance},
      metrics:[
        {label:t("Surface resistance", "地表阻力"),value:measurement(result.resistance,0),unit:"s/m"},
        {label:t("Dry-layer thickness", "干土层厚度"),value:modelsLayer?measurement(result.dryThickness*100):t("N/A", "不适用"),unit:modelsLayer?"cm":""},
        {label:t("Snow cover", "积雪覆盖率"),value:fixed(snow,0),unit:"%"},
      ],
    };
  }
  const xs=useMemo(()=>Array.from({length:161},(_,i)=>config.start+i*(config.end-config.start)/160),[config]);
  const selected = comparison.selected.map((id, index) => ({
    id,
    index,
    scheme: info.schemes.find(([key]) => key === id)!,
    out: result(id, x),
  }));
  const baselineValue = selected[0].out.curve;
  const series = selected.map(({ id, index }) => ({
    label: id,
    color: comparisonColor(index),
    comparison: index,
    xs,
    values: xs.map(value => result(id, value).curve),
  }));
  const changeX=(value:number)=>setX(Number((Math.round(value/config.step)*config.step).toFixed(1)));
  const Icon=config.icon;
  return <section id={"process-"+kind} className="ml-other">
    <div className="ml-section-heading">
      <div><h2>{info.title}</h2><p>{kind==="PTP"?t("Move the air temperature through 0 °C. At the same temperature, do the schemes predict the same amount of snow?","把近地面气温从零下调到零上。在同一温度下，各方案算出的降雪量一样吗？"):
        kind==="RAD"?t("Change the solar zenith angle. Watch how much direct sunlight reaches the ground through canopy gaps.","改变太阳天顶角，看看有多少直射阳光能穿过树冠的空隙。"):
        t("Reduce surface soil water. Do all schemes increase the resistance to evaporation at the same rate?","调低地表相对液态含水量，看看各方案的蒸发阻力变化是否一致。")}</p></div>
      <a className="ml-principles-entry" href={"#process-principles-"+kind}><BookOpen size={16}/>{t("Explain results", "解读结果")}</a>
    </div>
    <details className="lab-choices">
      <summary>{t("Change schemes","更换方案")} <span>{comparison.selected.join(" · ")}</span>
        <small>{kind==="PTP"?t("Fortran samples","源码算例"):t("Teaching model","简化教学模型")}</small></summary>
      <p>{info.intro}</p>
      <ComparisonPicker options={options} comparison={comparison}/>
    </details>
    <div className="ml-main-grid">
      <section className="ml-control ml-white-panel" aria-label={t(label+" controls", label+"设置")}>
        <div className="ml-panel-heading"><h3>{t("Shared inputs", "共享输入")}</h3></div>
        {kind==="PTP"&&<>
          <Range label={t("Near-surface temperature", "近地面气温")} min={-8} max={8} step={.1} value={x} unit="°C" onChange={changeX}/>
          <Range label={t("Precipitation water equivalent", "降水水当量")} min={2} max={60} step={1} value={precip} unit="mm" onChange={setPrecip}/>
          <Range label={t("Relative humidity", "相对湿度")} min={25} max={100} step={5} value={humidity} unit="%" onChange={setHumidity}/>
          <Range label={t("Near-surface air pressure", "近地面气压")} min={60} max={105} step={5} value={pressure} unit="kPa" onChange={setPressure}/>
          <div className="ml-control-note">{t("PTP5 uses humidity and pressure. PTP4 uses an externally supplied solid fraction.", "PTP5 使用湿度和气压。PTP4 使用外部提供的固态比例。")}</div>
          {hasExternal&&<div className="ml-boundary">
            <label className="ml-check"><input type="checkbox" checked={externalReady} onChange={e=>setExternalReady(e.target.checked)}/>{t("Supply a solid fraction", "提供固态比例")}</label>
            {externalReady&&<Range label={t("External solid fraction", "外部固态比例")} min={0} max={100} step={1} value={external} unit="%" onChange={setExternal}/>}
          </div>}
        </>}
        {kind==="RAD"&&<>
          <Range label={t("Solar zenith angle", "太阳天顶角")} min={0} max={80} step={1} value={x} unit="°" onChange={changeX}/>
          <Range label={t("Vegetation cover", "植被覆盖率")} min={0} max={100} step={1} value={cover} unit="%" onChange={setCover}/>
          <Range label={t("Effective vegetation area index", "有效植被面积指数")} min={0} max={7} step={.1} value={index} unit="m²/m²" onChange={setIndex}/>
          <div className="ml-control-note">{t("The example crown is 2 m in radius and 3.2 m tall. A larger zenith angle means more oblique sunlight.", "示例树冠半径 2 m、高 3.2 m。天顶角越大，太阳入射越倾斜。")}</div>
        </>}
        {kind==="SFR"&&<>
          <Range label={t("Relative surface liquid water", "地表相对液态含水量")} min={10} max={100} step={1} value={x} unit="%" onChange={changeX}/>
          <Range label={t("Snow cover", "积雪覆盖率")} min={0} max={100} step={1} value={snow} unit="%" onChange={setSnow}/>
          {comparison.selected.includes("SFR4")&&<Range label={t("Snow surface resistance (SFR4)", "雪面阻力（SFR4）")} min={50} max={350} step={5} value={snowResistance} unit="s/m" onChange={setSnowResistance}/>}
          <div className="ml-control-note">{t("The surface layer is 0.10 m thick. Liquid water is expressed as a percentage of the saturated water content of 0.45 m³/m³.", "表层厚 0.10 m。液态含水量以饱和含水量 0.45 m³/m³ 的百分比表示。")}</div>
        </>}
      </section>
      <div className="ml-stage ml-process-stage" aria-label={t(label+" comparison", label+"对比")}>
        <div className="ml-stage-header">
          <div className="ml-stage-title"><Icon size={17}/><span>{label}</span></div>
          <button type="button" className="other-work-toggle" aria-pressed={showWork} onClick={()=>setShowWork(!showWork)}>
            <Calculator size={14}/>{t("Show math","公式代入")}
          </button>
          <button type="button" className="ml-motion-toggle" onClick={()=>setPlaying(!playing)}>
            {playing?<Pause size={14}/>:<Play size={14}/>} {playing?t("Pause motion", "暂停动画"):t("Animate", "播放动画")}
          </button>
        </div>
        {showWork&&<div className="other-work-key">
          {kind==="PTP"?t("fₛ is the solid fraction. Pₛ and Pᵣ are solid and liquid water equivalents (mm).","fₛ 为固态比例。Pₛ 与 Pᵣ 分别为固态和液态降水的水当量（mm）。")
            :kind==="RAD"?<>{t("Gap fractions","穿隙比例")} · g<sub>b</sub> {t("direct","直射")} · g<sub>d</sub> {t("diffuse","散射")} · 1 − g<sub>b</sub> {t("direct to two-stream","进入双流求解的直射比例")}</>
            :<>{t("Resistance (s/m)","阻力（s/m）")} · r<sub>b</sub> {t("bare soil","裸土")} · r {t("surface","地表")} · G {t("conductance (m/s)","导度（m/s）")}</>}
        </div>}
        <div className="ml-scenes comparison-scenes" data-count={selected.length}>
          {selected.map(({id,index,scheme,out})=>{
            const delta = index > 0 && baselineValue != null && out.curve != null
              ? measurement(Math.abs(out.curve-baselineValue)<1e-10?0:out.curve-baselineValue, config.digits)
              : null;
            return <article className="ml-scene ml-process-scene" key={id}>
              <div className="ml-scheme-select"><SchemeBadge index={index}/><strong>{id} · {scheme[1]}</strong></div>
              <ProcessVisual kind={kind} value={out.art} secondary={out.secondary} parameter={out.artParameter} resistance={kind==="SFR"?out.curve:null} playing={playing} label={t(`${id} ${label} illustration`, `${id} ${label}示意图`)}/>
              <div className="ml-process-metrics">{out.metrics.map(metric=><div key={metric.label}><span>{metric.label}</span><strong>{metric.value}</strong><small> {metric.unit}</small></div>)}</div>
              {showWork&&<OtherCalculation id={id} trace={out.trace}/>}
              {delta != null && <div className="ml-state-line">
                <span>{t(`${metric} vs ${comparison.baseline}`, `${metric}相对 ${comparison.baseline} 的差值`)}</span>
                <b>{Number(delta)>0?"+":""}{delta} {config.deltaUnit === "pp" ? t("pp", "百分点") : config.deltaUnit}</b>
              </div>}
            </article>;
          })}
        </div>
        <p className="ml-stage-note ml-motion-note">{kind==="PTP" ? t(`${version} Fortran samples · PTP4 uses a supplied solid fraction`, `${version} Fortran 样本 · PTP4 使用外部固态比例`) : kind==="SFR" ? t("Vapor motion illustrates the effect of resistance under equal driving conditions.", "水汽运动示意相同驱动条件下阻力对蒸发的影响。") : t("Teaching calculation", "教学计算")}</p>
        {kind==="PTP"&&hasExternal&&!externalReady&&<p className="ml-stage-note">
          {comparison.baseline==="PTP4" && comparison.comparisons.length
            ? t("Supply the PTP4 solid fraction to calculate differences against the baseline.", "提供 PTP4 固态比例后，可计算相对基准的差值。")
            : t("PTP4 is unconfirmed until you supply a solid fraction.", "在提供固态比例前，PTP4 的结果为待确认。")}
        </p>}
      </div>
    </div>
    <section id={"process-principles-"+kind} className="ml-diagnosis" aria-labelledby={"process-title-"+kind}>
      <div className="ml-diagnosis-heading">
        <div><p className="ml-kicker"><BookOpen size={16}/>{t("Scheme principles", "方案原理")}</p><h2 id={"process-title-"+kind}>{t("How do the schemes respond to these inputs?", "各方案如何响应这些输入？")}</h2></div>
        <a className="ml-subtle-link" href={manualUrl+config.manual} target="_blank" rel="noreferrer">{t("Technical note", "技术说明")}</a>
      </div>
      <div className="ml-mechanism-grid comparison-cards" data-count={selected.length}>
        {selected.map(({id,index,scheme,out})=>{
          return <article className="ml-white-panel ml-diagnosis-card ml-process-principle" key={id}>
            <h3><SchemeBadge index={index}/>{id} · {scheme[1]}</h3>
            <p className="ml-process-contribution">{pathwaySummary(kind,id,out,t)}</p>
            <p>{scheme[2]}</p>
          </article>;
        })}
      </div>
    </section>
    <div className="ml-white-panel ml-process-chart">
      <div className="ml-panel-heading"><div><h3>{info.unit}</h3><p>{t("Select a point on the chart to change the input.", "在图上选一点可更改输入值。")}</p></div></div>
      <ComparisonLegend items={selected.map(({id,index}) => ({ index, label:id }))}/>
      <Plot series={series} minX={config.start} maxX={config.end} cursor={x} unit={info.unit} xUnit={info.xUnit} onScrub={changeX} maxY={kind==="SFR"?undefined:100} label={t(`${label} response curves, selected value ${fixed(x,1)}`, `${label}响应曲线，选中值 ${fixed(x,1)}`)}/>
    </div>
    <details className="ml-method ml-white-panel">
      <summary>{t("Calculation notes and model module", "计算说明和模型模块")}</summary>
      <p><code>{info.source}</code></p>
      <p>{kind==="PTP"
        ? t("PTP1–3 and PTP5 use samples from ProcessAtmosForcing in Noah-MP "+version+". For PTP5, relative humidity over liquid water is converted to specific humidity before the run. The chart joins samples at 0.1 °C intervals. PTP4 uses a constant solid fraction supplied for this idealized nonconvective event.",
          `PTP1–3 和 PTP5 采用 Noah-MP ${version} 的 ProcessAtmosForcing 例程样本。PTP5 在运行前先将水面相对湿度换算为比湿。图中样本按 0.1 °C 间隔连接。PTP4 为此理想化非对流事件使用固定的外部固态比例。`)
        : kind==="RAD"
          ? t("The demo calculates shortwave transmission directly through canopy gaps. The full two-stream calculation determines reflection, absorption and the remaining shortwave flux reaching the ground.", "演示计算直接穿过冠层空隙的短波透射。完整的双流计算还确定反射、吸收以及抵达地面的其余短波通量。")
          : t("SFR1 and SFR4 use the same dry-layer thickness. In the parallel formulation, effective resistance is the reciprocal of the area-weighted conductance. Evaporation also depends on available energy and the vapor gradient.", "SFR1 和 SFR4 使用同一干土层厚度。并联形式的有效阻力为面积加权导度的倒数。蒸发还取决于可用能量和水汽梯度。")}</p>
      <div className="ml-sources"><a href={upstreamFile("src/"+config.file)} target="_blank" rel="noreferrer">{version} · {config.file}</a></div>
    </details>
  </section>;
}
