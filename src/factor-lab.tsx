import { useEffect, useMemo, useState } from "react";
import { Download, Link2, Pause, Play, Plus, RotateCcw, X } from "lucide-react";
import { localizeShareUrl, useTranslation } from "./i18n";
import { localizeEvent, schemeName } from "./localize-data";
import { rainStats, type RainEvent } from "./rainfall";
import { drainHours, type Conditions } from "./runoff";
import { downloadBlob } from "./run-exports";
import type { RunId } from "./schemes";
import { measure, metrics, parameters, type ParameterMetric } from "./parameter-values";
import { contrast, summarize } from "./effect-math";
import { distinct, factorUrl, presetLabels, presetPairs, soilLabel, validPair } from "./factor-design";
import type { FactorSetup, Pair, Preset } from "./factor-design";
import EffectPlot from "./effect-plot";
import "./factor-lab.css";

type Props={selected:RunId[]; conditions:Conditions; forcing:RainEvent|null; active:boolean; start:FactorSetup|null};
type Draft=[string,string];
const draft=([k,theta]:Pair):Draft=>[String(k),String(theta)];
const presetIds=Object.keys(presetLabels) as Preset[];
const metricIds=Object.keys(metrics) as ParameterMetric[];
const amount=(x:number,signed=false)=>{
  const a=Math.abs(x);
  return (x<0?"−":signed&&x>0?"+":"")+(a>0&&a<.005?a.toExponential(1):a.toFixed(2));
};
const pct=(x:number)=> x>0&&x<.0005?"<0.1%":x<1&&x>.9995?">99.9%":(x*100).toFixed(1)+"%";
function cell(v:string|number) {
  if(typeof v==="number")return String(v);
  return '"'+(/^[\t\n\r]|^\s*[=+@-]/.test(v)?"'":"")+v.replaceAll('"','""')+'"';
}

function Attribution({matrix,unit}:{matrix:number[][];unit:string}) {
  const {t}=useTranslation();
  const {scheme,parameter,interaction,schemeRange,parameterRange,constant}=summarize(matrix);
  if(scheme===null||parameter===null||interaction===null)return <p className="fx-empty">
    {matrix.length===1?t("Add a comparison scheme in settings to separate the effects.","展开上方「方案与输入设置」添加对照方案，即可分解两种影响。"):
      constant?t("All results are identical. The shares are undefined.","所有组合的结果一致，无法定义差异占比。"):t("Two parameter sets are required.","至少需要两组参数。")}</p>;
  const parts=[scheme,parameter,interaction], labels=[t("Scheme","方案"),t("Parameter set","参数组"),t("Interaction","交互作用")];
  const largest=Math.max(...parts);
  const tied=parts.filter(v=>largest-v<.001).length>1;
  return <div className="fx-summary">
    <div><h3>{t("Across all combinations","全部组合的差异来源")}</h3>
      <p>{tied?t("The largest shares are similar.","占比最高的几项接近。"):t(labels[parts.indexOf(largest)]+" accounts for the most variation in this grid.", "本次试验中，"+labels[parts.indexOf(largest)]+"的差异占比最大。")}</p>
    </div>
    <div>
      <div className="fx-rail" aria-hidden="true">{parts.map((v,i)=><i key={i} style={{width:100*v+"%"}}/>)}</div>
      <div className="fx-shares">{parts.map((v,i)=><span key={i}>{labels[i]} <b>{pct(v)}</b></span>)}</div>
    </div>
    <p>{t("Range of scheme means","方案均值极差")} <b>{amount(schemeRange)}</b> {unit}<br/>
      {t("Range of set means","参数组均值极差")} <b>{amount(parameterRange)}</b> {unit}</p>
  </div>;
}

function PointChange({matrix,row,col,selected,unit}:{matrix:number[][];row:number;col:number;selected:RunId[];unit:string}) {
  const {t,language}=useTranslation();
  const base=selected[0], focus=selected[row];
  const c=contrast(matrix,row,col);
  const other=matrix[row][col]-matrix[row][0];
  const terms=[
    [t("Scheme alone","只换方案"),base+" → "+focus+" · P0",amount(c.scheme,true)],
    [t("Parameters alone","只改参数"),base+" · P0 → P"+col,amount(c.parameter,true)],
    [t("Interaction","交互作用"),t("Beyond simple addition","实际变化减去两项之和"),amount(c.interaction,true)],
  ];
  return <section className="fx-contrast">
    <div className="fx-line"><h3>{t("This comparison","当前对比")}　{base} / P0 → {focus} / P{col}</h3>
      <strong>{amount(c.reference)} → {amount(c.value)} {unit}　Δ {amount(c.total,true)} {unit}</strong>
    </div>
    <div className="fx-terms">{terms.map(([title,hint,value],i)=><div key={i}>
      <span>{title}</span><b>{value} {unit}</b><small>{hint}</small>
    </div>)}</div>
    <p>{row&&col ? t(
      `From P0 to P${col}, ${base} changes by ${amount(c.parameter,true)} ${unit} and ${focus} by ${amount(other,true)} ${unit}. The difference between these responses is the interaction.`,
      `同样从 P0 改到 P${col}，${base} 变化 ${amount(c.parameter,true)} ${unit}，${focus} 则变化 ${amount(other,true)} ${unit}。后者减去前者，就是交互作用。`
    ):t("Select a comparison scheme outside P0 to see both changes together.","选择 P0 以外的一根对照方案柱子，查看两种变化叠加后的结果。")}</p>
    <small>{base} · {schemeName(base,language)} {row>0&&<>　/　{focus} · {schemeName(focus,language)}</>}</small>
  </section>;
}

export default function FactorLab({active,selected,conditions,forcing,start}:Props) {
  const {language,t}=useTranslation();
  const k0=conditions.conductivity;
  const [restoredPreset]=useState(()=>start?presetIds.find(id=>JSON.stringify(presetPairs(id,k0))===JSON.stringify(start.extra)):undefined);
  const [preset,setPreset]=useState<Preset>(restoredPreset??"k");
  const [custom,setCustom]=useState<Draft[]|null>(()=>start&&!restoredPreset?start.extra.map(draft):null);
  const [folded,setFolded]=useState(()=>window.innerWidth<740);
  const [metric,setMetric]=useState<ParameterMetric>(start?.metric??"total");
  const [target,setTarget]=useState<RunId>(selected[start?.row??1]??selected[0]);
  const [index,setIndex]=useState(start?.col??1);
  const [playing,setPlaying]=useState(false);
  const [sharing,setSharing]=useState<{url:string;copied:boolean}|null>(null);
  const drafts=useMemo(()=>custom??presetPairs(preset,k0).map(draft),[custom,k0,preset]);
  const pairs=useMemo<Pair[]>(()=>[[k0,.42],...drafts.map(([k,v]):Pair=>[Number(k),Number(v)])],[drafts,k0]);
  const bad=pairs.findIndex(p=>!validPair(p));
  const error=bad>=0?t("Check P"+bad+". Ksat must be 2–36 (2 decimals), θsat 0.300–0.600 (3 decimals).","请检查 P"+bad+"。导水率范围为 2–36，最多两位小数。饱和含水量为 0.300–0.600，最多三位小数。"):
    !distinct(pairs)?t("Two sets are identical. Edit or remove one to avoid double counting.","有两组取值相同，请修改或移除一组，以免重复计权。"):"";
  const data=useMemo(()=>{
    if(!active||error)return null;
    const grid=selected.map(id=>pairs.map(([k,theta])=>measure(id,conditions,forcing??undefined,"conductivity",k,theta)));
    return grid.every(values=>values.every(result=>Object.values(result).every(v=>Number.isFinite(v)&&v>=0)))?grid:null;
  },[active,error,selected,pairs,conditions,forcing]);
  const row=selected.includes(target)?selected.indexOf(target):Math.min(1,selected.length-1);
  const col=Math.min(index,pairs.length-1);
  const columns=pairs.map((_,i)=>"P"+i);
  const matrix=data?.map(values=>values.map(v=>v[metric]));
  const unit=metric==="peak"?"mm/h":"mm";
  const label=t(...metrics[metric]);
  const initial=(theta:number)=>2000*theta*conditions.wetness/100;
  const mode=custom?presetIds.find(id=>JSON.stringify(presetPairs(id,k0))===JSON.stringify(pairs.slice(1))):preset;

  useEffect(()=>{setPlaying(false);},[data,metric]);
  useEffect(()=>{setSharing(null);},[data,metric,row,col,language]);
  useEffect(()=>{
    if(!playing||!data)return;
    const id=window.setInterval(()=>setIndex(i=>(i+1)%pairs.length),2300);
    return ()=>window.clearInterval(id);
  },[playing,data,pairs.length]);
  if(!active)return null;
  const event=forcing?localizeEvent(forcing,language).title:t("Uniform rain","均匀降雨");
  const rain=forcing?rainStats(forcing):{total:conditions.rain*conditions.duration,end:conditions.duration+drainHours};
  function pick(i:number,j:number){
    setPlaying(false);setTarget(selected[i]);setIndex(j);
  }
  function choose(id:Preset) {
    setPreset(id);setCustom(null);pick(row,1);
  }
  function edit(j:number,f:number,value:string) {
    setCustom(drafts.map((p,i):Draft=>i!==j-1?p:f===0?[value,p[1]]:[p[0],value]));
    pick(row,j);
  }
  function add(){
    const k=[8,12,16,24,28,32,4,36].find(v=>!pairs.some(p=>p[0]===v))!;
    setCustom([...drafts,draft([k,.42])]);pick(row,pairs.length);
  }
  function remove(j:number) {
    setCustom(drafts.filter((_,i)=>i!==j-1));
    pick(row,col>j?col-1:Math.min(col,pairs.length-2));
  }
  async function share(){
    setPlaying(false);
    try {
      const link=factorUrl({baseline:selected[0],comparisons:selected.slice(1),conditions,forcing},{extra:pairs.slice(1),row,col,metric});
      const url=localizeShareUrl(link,language);
      setSharing({url,copied:false});
      try{
        await navigator.clipboard.writeText(url);
        setSharing(old=>old?.url===url?{url,copied:true}:old);
      } catch { /* The read-only field lets users copy manually. */ }
    } catch {setSharing({url:"",copied:false});}
  }
  function exportCsv(){
    if(!matrix||!data)return;
    const stats=summarize(matrix);
    const na=t("Undefined","不适用");
    const header=language==="zh"
      ? ["事件","事件编号","降雨量_mm","计算时长_h","初始相对湿度_%","侧向边界","方案","方案名称","基准方案","参数组","导水率_mm/h","饱和含水量_m³/m³","初始土壤水量_mm","参数依据","当前指标","单位","结果","基准P0结果","只换方案","只改参数","交互作用","总变化","本方案内相对P0差值","同参数下相对基准差值","全组方案占比_0至1","全组参数占比_0至1","全组交互占比_0至1","方法","查表来源"]
      : ["event","event_id","rain_mm","window_h","initial_wetness_pct","boundary","scheme","scheme_name","baseline","set","ksat_mm_h","theta_sat_m3_m3","initial_soil_mm","parameter_source","metric","unit","result","baseline_P0","scheme_only","parameters_only","interaction","total_delta","within_scheme_vs_P0","same_set_vs_baseline","grid_scheme_fraction","grid_parameter_fraction","grid_interaction_fraction","method","table_source"];
    header.push(...metricIds.map(m=>t(...metrics[m])+" ("+(m==="peak"?"mm/h":"mm")+")"));
    const lines=selected.flatMap((id,i)=>pairs.map((p,j)=>{
      const c=contrast(matrix,i,j), soil=soilLabel(p);
      return [event,forcing?.id??"demo",rain.total,rain.end,conditions.wetness,conditions.boundary,id,schemeName(id,language),selected[0],
        columns[j],...p,initial(p[1]),soil?"STAS · "+t(...soil):j?t("Teaching scenario","教学情景"):t("Replay setting","原始设置"),
        label,unit,c.value,c.reference,c.scheme,c.parameter,c.interaction,c.total,c.value-matrix[i][0],c.value-matrix[0][j],
        stats.scheme??na,stats.parameter??na,stats.interaction??na,t("Teaching column, equal weights","教学土柱，组合等权"),soil?parameters.conductivity.link:na,
        ...metricIds.map(m=>data[i][j][m])];
    }));
    const csv=[header,...lines].map(line=>line.map(cell).join(",")).join("\r\n");
    downloadBlob(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}),t("noahmp-factors-","NoahMP-方案与参数-")+metric,".csv");
  }
  return <section className="fx-lab ml-white-panel" aria-labelledby="fx-title">
    <header className="fx-line">
      <div><h2 id="fx-title">{t("Schemes × parameter sets","方案与参数交叉试验")} <small>{selected.length} × {pairs.length}</small></h2>
        <p>{event} · {Number(rain.total.toFixed(3))} mm · {t("Window","计算时段")} {Number(rain.end.toFixed(3))} h · {t("Initial wetness","初始相对湿度")} {conditions.wetness}%</p>
      </div>
      <div className="fx-buttons">
        <select aria-label={t("Response variable","对比指标")} value={metric} onChange={e=>setMetric(e.target.value as ParameterMetric)}>
          {metricIds.map(m=><option value={m} key={m}>{t(...metrics[m])}</option>)}
        </select>
        <button disabled={!data} onClick={share}><Link2 size={15}/>{t("Copy link","复制链接")}</button>
        <button disabled={!data} onClick={exportCsv}><Download size={15}/>CSV</button>
      </div>
    </header>
    {forcing?.id==="custom"&&<p>{t("Sharing includes the uploaded rainfall series and event name.","分享链接将包含上传的降雨序列及事件名称。")}</p>}
    {sharing&&<div className="fx-sharing" role="status">{sharing.url?<>{sharing.copied?t("Link copied","已复制链接"):t("Select and copy this link","请选中并复制此链接")}
      <input readOnly aria-label={t("Experiment link","试验链接")} value={sharing.url} onFocus={e=>e.currentTarget.select()}/></>:t("Unable to create link","无法创建链接")}</div>}
    {matrix&&<Attribution matrix={matrix} unit={unit}/>}
    <div className="fx-work">
      <div className="fx-settings">
        <div className="fx-line">
          <button aria-expanded={!folded} onClick={()=>setFolded(v=>!v)}>{folded?"▸":"▾"} {t("Edit sets","编辑参数组")} · {pairs.length}</button>
          <button onClick={()=>choose("k")}><RotateCcw size={13}/>{t("Reset sets","重置参数组")}</button></div>
        <div hidden={folded}>
        <div className="fx-modes">{presetIds.map(id=><button key={id} aria-pressed={mode===id} onClick={()=>choose(id)}>{t(presetLabels[id][0],presetLabels[id][1])}</button>)}</div>
        <div className="fx-entry fx-fields"><span>{t("Set","组")}</span>
          <span>{t("Ksat","饱和导水率")}<small>mm/h</small></span><span>{t("θsat","饱和含水量")}<small>m³/m³</small></span></div>
        {pairs.map((p,j)=>{
          const soil=soilLabel(p);
          return <div className="fx-entry" data-active={col===j} key={j}>
            <button aria-pressed={col===j} onClick={()=>pick(row,j)}>{columns[j]}</button>
            {j===0?<><b>{k0}</b><b>0.420</b><span>{t("Ref","参照")}</span></>:<>
              {[0,1].map(f=><input key={f} type="number" min={f ? .3 : 2} max={f ? .6 : 36} step={f ? .001 : .01} value={drafts[j-1][f]}
                aria-label={columns[j]+" "+(f?t("θsat","饱和含水量"):t("Ksat","饱和导水率"))} aria-invalid={bad===j}
                onChange={e=>edit(j,f,e.target.value)} onFocus={()=>pick(row,j)}/>)}
              <button aria-label={t("Remove ","移除 ")+columns[j]} disabled={pairs.length<=2} onClick={()=>remove(j)}><X size={15}/></button>
            </>}
            {soil&&<small>STAS · {t(...soil)}</small>}
          </div>;
        })}
        <button className="fx-add" disabled={pairs.length>=8} onClick={add}><Plus size={14}/> {t("Add set","添加参数组")} · {pairs.length}/8</button>
        <p>{t("P0 follows the original soil settings.","P0 沿用单场演示设置。")} <a href="#process-lab">{t("Edit inputs","调整输入")} →</a></p>
        {!error&&<p>{t("Initial soil water","初始土壤水量")} · P0 → P{col}<br/><b>{amount(initial(.42))} → {amount(initial(pairs[col][1]))} mm</b></p>}
        {pairs.some(p=>p[1]!==.42)&&<p>{t("Changing θsat changes initial water storage at fixed relative wetness.","固定初始相对湿度时，改变饱和含水量也会改变初始蓄水量。")}</p>}
        </div>
      </div>
      {matrix?<div className="fx-results">
        <div className="fx-line fx-play">
          <button onClick={()=>setPlaying(v=>!v)} aria-pressed={playing}>{playing?<Pause size={15}/>:<Play size={15}/>}
            {playing?t("Pause","暂停"):t("Play sets","逐组播放")}</button>
          <span>P{col}　Ksat <b>{pairs[col][0]}</b> mm/h　θsat <b>{pairs[col][1]}</b> m³/m³</span>
        </div>
        <EffectPlot matrix={matrix} rows={selected} columns={columns}
          settings={pairs.map(([k,theta])=>k+" / "+theta)}
          context={(forcing?.id??t("Uniform rain","均匀降雨")) + " · " + Number(rain.total.toFixed(3))+" mm · "+Number(rain.end.toFixed(3))+" h · "+t("Initial wetness ","初始相对湿度 ")+conditions.wetness+"%"}
          unit={unit} metric={label} row={row} col={col} onPick={pick}/>
        <PointChange matrix={matrix} row={row} col={col} selected={selected} unit={unit}/>
      </div>:<p className="fx-empty" role="alert">{error||t("Unconfirmed result. Check the inputs.","结果待确认，请检查输入。")}</p>}
    </div>
    {matrix&&<details><summary>{t("All combinations","全部组合数值")} · {label} ({unit})</summary>
      <div className="fx-table"><table><thead><tr><th>{t("Scheme","方案")}</th>{columns.map(c=><th key={c}>{c}</th>)}</tr></thead>
        <tbody>{selected.map((id,i)=><tr key={id}><th>{id} · {schemeName(id,language)}</th>{matrix[i].map((value,j)=>
          <td key={j}><button aria-pressed={row===i&&col===j} onClick={()=>pick(i,j)}>{amount(value)}</button></td>)}</tr>)}</tbody>
      </table></div>
    </details>}
    <details><summary>{t("How to interpret the effects and soil values","如何解读差异占比、交互作用和参数来源")}</summary>
      <p>{t("Each scheme is run independently with every parameter set. The shares divide the total sum of squared deviations among scheme means, set means and the remaining interaction. Each cell has equal weight. Ranges compare the largest and smallest means. Results depend on this event, these schemes and the values chosen. They cannot rank accuracy.","每个方案独立运行每组参数。用方案均值、参数组均值相对全体均值的偏差，以及扣除两项主效应后的剩余偏差，分别计算三项平方和占比。所有组合等权。极差是各均值中最大值与最小值之差。占比随事件、方案和取值范围改变，不能据此判断模拟精度。")}</p>
      <p>{t("For one comparison, the interaction equals the change from P0 in the selected scheme minus the same change in the baseline. Together with the two changes made separately, it gives the total difference before rounding. When both soil properties vary, they form one joint factor. Use either single-property preset to isolate its effect.","单次对比的交互作用等于对照方案改参数产生的变化减去基准方案改参数产生的变化。它与两项单独变化之和等于总变化，显示值可能有舍入误差。两个参数同时改变时按一组计算。想单独考察某个参数，请选「只变导水率」或「只变饱和含水量」。")}</p>
      <p>{t("Ksat is saturated hydraulic conductivity.","Ksat 是饱和导水率。")} {t(...parameters.conductivity.effect)} {t("θsat scales the capacity of each of the four soil layers over 2 m. P0 uses 0.42. The STAS preset substitutes only SATDK and MAXSMC for classes 3, 6 and 12. SATDK is converted to mm/h and rounded to 0.01. Other presets are teaching values. Each RUN scheme keeps its own internal defaults.","饱和含水量决定 2 m 土柱各层的蓄水容量，P0 设为 0.42。查表预设只替换 STAS 第 3、6、12 类土壤的 SATDK 和 MAXSMC，导水率换算至 mm/h 后保留两位小数。其余预设为教学取值，各 RUN 方案保留自身的内部参数设定。")}</p>
      <p><a target="_blank" rel="noreferrer" href={parameters.conductivity.link}>NoahmpTable.TBL ↗</a>　<a href="#run-parameters">{t("Inspect scheme-specific parameters","查看方案内部参数")} →</a>　<a href="#run-routines">{t("Fortran samples","对照源码算例")} →</a></p>
    </details>
  </section>;
}
