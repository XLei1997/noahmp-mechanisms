import type {CSSProperties} from "react";
import type {RunId} from "./schemes";
import {phaseFor,seriesFor} from "./column-series";
import type {Entry} from "./column-series";
import {useEffect,useMemo,useRef,useState} from "react";
import {Download,Link2,ChartNoAxesCombined,Grid3X3,ArrowLeft,Layers} from "lucide-react";
import {useTranslation} from "./i18n";
import {upstreamFile,version} from "./model-baseline";
import {schemeOptions} from "./schemes";
import {schemeName} from "./localize-data";
import {zhengzhouEvent} from "./rainfall";
import {events,wetness,soils,rates,info} from "./column-data";
import type {Setting,Storm,Phase} from "./column-data";
import {setup,download,shareUrl,soilNames,eventNames,num} from "./column-tools";
import type {Launch} from "./column-tools";
import ColumnView from "./column-view";
import "./column-lab.css";
import ColumnCurves,{colors} from "./column-curves";

import {loadColumn} from "./column-load";
import {useHeatRows} from "./column-heat-data";
import type {Point} from "./column-heat-data";
import {downloadHeat,readFilters,withGrid} from "./column-heat-tools";
import {budget} from "./column-budget";
import {compatible,cumulative,focusFor} from "./column-layers";
import {Contributions} from "./column-contributions";
import Heatmap,{HeatInputs} from "./column-heat";

const repo="https://github.com/XLei1997/noahmp-mechanisms/blob/main/scripts/";
type Batch={token:string;entries:Entry[];failed:RunId[]};
export default function ColumnLab(launch:Launch){
  const {language,t}=useTranslation();
  const [initial]=useState(()=>setup(launch));
  const [grid]=useState(()=>readFilters(launch.hash));
  const [choice,setFilters]=useState(grid.filters);
  const [view,setView]=useState(grid.view);
  const heat=view==="heat";
  const [x,setX]=useState(initial.setting),[index,setIndex]=useState(initial.index);
  const [selected,setSelected]=useState(initial.selected);
  const [metric,setMetric]=useState(initial.metric),[mode,setMode]=useState(initial.mode);
  const filters=compatible(choice,metric);
  const split=heat&&!!filters.layer&&filters.layer!=="net";
  const [phase,setPhase]=useState(initial.phase),[span,setSpan]=useState(initial.span);
  const [playing,setPlaying]=useState(false),[copied,setCopied]=useState(""),[manual,setManual]=useState("");
  const [batch,setBatch]=useState<Batch>(),[retry,setRetry]=useState(0);
  const soil=soils.find(v=>v.id===x.soil)!;
  const {storm,wet}=x;
  const options=useMemo(()=>schemeOptions.map(({id,short})=>{
    const setting={run:id,storm,soil:soil.id,wet};
    const {offset}=info(setting);
    return {setting,short,id,offset,valid:heat?id!=="RUN5":typeof offset==="number"};
  }),[storm,soil,wet,heat]);
  const available=options.filter(o=>o.valid).map(o=>o.id);
  const pending=options.filter(o=>!o.valid&&selected.includes(o.id));
  const token=[storm,wet,soil.id,...selected,retry].join("/");
  const results=!heat&&batch?.token===token?batch:undefined;
  const gridRows=useHeatRows(heat,soil.id,selected,filters,metric,retry);
  const entries=results?.entries??[];
  const active=entries.find(e=>e.run===x.run)??entries[0];
  const trace=useMemo(()=>view==="inspect"&&active?seriesFor(active,metric,mode):undefined,[view,active,metric,mode]);
  const range=rates(storm);
  const singleUrl=shareUrl({...x,run:active?.run??x.run},index,phase,span,language,selected,metric,mode);
  const url=withGrid(singleUrl,filters,view);
  const jump=useRef(view==="inspect");
  useEffect(()=>{
    if(!jump.current||!results)return;
    const frame=requestAnimationFrame(()=>{
      const detail=document.getElementById("ch-detail");
      if(!detail)return;
      jump.current=false;
      detail.focus({preventScroll:true});
      detail.scrollIntoView({block:"start",behavior:"instant"});
    });
    return ()=>cancelAnimationFrame(frame);
  },[results]);
  function openCase(c:Point,process?:Phase){
    const sum=cumulative(filters.stat);
    const focus=process??focusFor(c,filters.layer??"net");
    const single=shareUrl({run:c.run,wet:c.wet,storm:c.storm,soil:soil.id},c.index,focus,sum?1:0,
      language,selected,metric,sum?"cumulative":"step");
    // Store the current filters in the previous history item, including changes
    // made since opening a shared link. The browser Back button restores them.
    window.history.replaceState(window.history.state,"",new URL(url).hash);
    window.location.hash=new URL(withGrid(single,filters,"inspect")).hash;
  }
  function showTotal(){
    setPlaying(false);
    setMetric("total");
    setFilters({...filters,layer:"lead"});
    setView("heat");
  }
  function switchPanel(toHeat:boolean,net=false){
    setPlaying(false);
    const next=net?{...filters,layer:"net" as const}:filters;
    if(view==="inspect"&&toHeat){
      window.location.replace(new URL(withGrid(singleUrl,next,"heat")).hash);
      return;
    }
    if(net)setFilters(next);
    setView(toHeat?"heat":"single");
  }
  useEffect(()=>{
    if(heat)return;
    const ctrl=new AbortController();
    const requests=options.filter(o=>o.valid&&selected.includes(o.id));
    void Promise.allSettled(requests.map(o=>loadColumn(o.setting,ctrl.signal))).then(list=>{
      if(ctrl.signal.aborted)return;
      const entries:Entry[]=[],failed:RunId[]=[];
      list.forEach((out,i)=>{
        const run=requests[i].id;
        if(out.status==="fulfilled")entries.push({run,pairs:out.value});
        else failed.push(run);
      });
      setBatch({token,entries,failed});
    });
    return ()=>ctrl.abort();
  },[heat,token,options,selected]);

  useEffect(()=>{
    if(!playing||!active)return;
    const timer=window.setInterval(()=>setIndex(i=>Math.min(i+1,range.length-1)),440);
    return ()=>window.clearInterval(timer);
  },[playing,active,range]);
  useEffect(()=>{if(index>=range.length-1)setPlaying(false)},[range,index]);

  function choose(changes:Partial<Setting>){
    setPlaying(false);setX({...x,...changes});
    if(changes.storm)setIndex(0);
    setCopied("");setManual("");
  }
  function group(ids:RunId[]){
    if(!ids.length)return;
    const focus=active?.run??x.run;
    choose({run:ids.includes(focus)?focus:ids.find(id=>available.includes(id))??ids[0]});
    setSelected(ids);
  }
  function seek(i:number){setPlaying(false);setIndex(Math.max(0,Math.min(range.length-1,i)))}
  function toggle(){if(!playing&&index===range.length-1)setIndex(0);setPlaying(v=>!v)}
  function inspect(run:RunId,i:number,nextMetric=metric,nextMode=mode){
    const entry=entries.find(e=>e.run===run);
    if(!entry)return;
    seek(i);
    setX({...x,run});
    setMetric(nextMetric);setMode(nextMode);setFilters(compatible(filters,nextMetric));
    setSpan(nextMode==="step"?0:1);
    setPhase(phaseFor(nextMetric,entry.pairs[i]));
  }
  async function copy(){
    setPlaying(false);
    try{await navigator.clipboard.writeText(url);setCopied(url)}
    catch{setManual(url)}
  }
  function reason(id:RunId,offset:string|number|undefined){
    if(id==="RUN5")return t("MMF needs groundwater exchange between cells.","MMF 需要网格间地下水交换。");
    if(offset==="waterTable")return t("The initial water table conflicts with this uniform soil profile.","初始水位与均匀的未饱和剖面不相容。");
    if(offset==="dynamicVic")return t("This run did not pass the Dynamic VIC branch check.","这场降雨未通过动态 VIC 分支检查。");
    return t("No verified pair.","暂无核验结果。");
  }
  const observed=x.storm==="zhengzhou-2021";
  const rainTotal=range.reduce((total,v)=>total+.05*v,0);
  return <div className="clb" id="run-source">
    <div className="clb-intro">
      <div>
        <h2>{t("Multi-scheme comparison · Teaching vs Noah-MP","多方案对照 · 教学模型与 Noah-MP 源码")}</h2>
        <p>{split?t("Compare the signed contributions to the same water flux. Open a cell to follow the selected process through the animation and equations.",
          "比较同一时段内各过程的有符号贡献和抵消程度。点击色块，查看该过程对应的动画和公式。"):heat?t("Fix the schemes and soil, then vary rainfall and initial wetness. Select a cell to trace the difference.","固定方案和土壤类型，改变降雨事件与初始土壤湿度。点选色块可追溯差异产生的过程。"):t("All schemes share rainfall and initial soil conditions. Select a curve to inspect the same step in the teaching model and the compiled Fortran replay.",
          "所有方案共用降雨和初始土壤条件。点击曲线，同步查看教学模型与 Fortran 源码回放的土柱动画和本步公式。")}</p>
      </div>
      <div className="clb-buttons">
        <button type="button" disabled={!heat&&!active} onClick={()=>void copy()}><Link2 size={15}/>{copied===url?t("Copied","已复制"):t("Share comparison","分享当前对照")}</button>
        {heat?<button type="button" disabled={!gridRows} onClick={()=>gridRows&&downloadHeat(gridRows,metric,filters.stat,language==="zh")}>
          <Download size={15}/>{t("Heatmap CSV","热图汇总 CSV")}</button>:
          <button type="button" disabled={!active} onClick={()=>active&&download(entries,x,language==="zh")}><Download size={15}/> CSV{active&&" · "+entries.length}</button>}
      </div>
    </div>
    {manual===url&&<input aria-label={t("Link to this step","复现链接")} readOnly value={url} onFocus={e=>e.currentTarget.select()}/>}
    <div className="ch-tabs" role="group" aria-label={t("Comparison view","对照方式")}>
      <button type="button" data-view="single" aria-pressed={!heat} onClick={()=>heat&&switchPanel(false)}>
        <ChartNoAxesCombined size={16}/>{t("Single event","单场过程线")}</button>
      <button type="button" data-view="heat" aria-pressed={heat&&!split} onClick={()=>switchPanel(true,true)}>
        <Grid3X3 size={16}/>{t("Cross-event heatmap","跨事件热图")}</button>
      <button type="button" data-view="process" aria-pressed={split} onClick={()=>!split&&showTotal()}>
        <Layers size={16}/>{t("Process contributions","过程贡献热图")}</button>
    </div>
    <section className="clb-controls" aria-label={t("Matched inputs","配对输入")}>
      {heat?<HeatInputs {...{filters,setFilters,metric}} soil={soil.id}
        setMetric={m=>{setMetric(m);setFilters(compatible(filters,m))}}
        setSoil={id=>choose({soil:id})}/>:<>
      <div className="clb-selectors">
        <label>{t("Rainfall","降雨过程")}
          <select value={x.storm} onChange={e=>choose({storm:e.target.value as Storm})}>
            {events.map(id=><option key={id} value={id}>{t(...eventNames[id])}</option>)}
          </select>
        </label>
        <label>{t("Soil texture","土壤类型")}
          <select value={x.soil} onChange={e=>choose({soil:+e.target.value})}>
            {soils.map(({id})=><option key={id} value={id}>{t(...soilNames[id])} · STAS {id}</option>)}
          </select>
        </label>
        <label>{t("Initial relative wetness","初始相对湿度")}
          <select value={x.wet} onChange={e=>choose({wet:+e.target.value})}>
            {wetness.map(v=><option key={v} value={v}>{v}%</option>)}
          </select>
        </label>
      </div>
      <div className="clb-facts">
        <span>{t("Total rain","总降雨")} <b>{num(rainTotal)} mm</b></span>
        <span>{t("Initial θ","初始 θ")} <b>{num(x.wet*soil.sat/100)} m³/m³</b></span>
        <span>θ<sub>sat</sub> <b>{soil.sat} m³/m³</b></span>
        <span>K<sub>s</sub> <b>{num(soil.ks)} mm/h</b></span>
        <span>{t("Four layers · 2 m","4 层 · 2 m")}</span>
        <span>Noah-MP {version}</span>
      </div>
      {!launch.hash.includes("?")&&!events.includes(launch.initialEvent as Storm)&&
        !["Moderate storm","Wet soil","Dry soil","Heavy storm"].includes(launch.initialEvent)&&
        <p>{t("The original forcing has no paired replay. The inputs above apply only in this tab.","原实验的降雨没有配对记录。此页按上方条件独立运行，不改动原实验。")}</p>}
      {observed&&<p>{t("Elapsed time starts at 08:00 (UTC+8), 20 July 2021. Station rainfall is uniform within each hour. Soil and initial states are assumed.","从 2021 年 7 月 20 日 08:00（北京时间）开始，按郑州站实测小时雨量在小时内均分。土壤和初始状态为试验设定。")} <a href={zhengzhouEvent.source.url} target="_blank" rel="noreferrer">Zhang et al. (2026) · S2 ↗</a></p>}
      </>}
      <div className="clb-options">
        <div className="clb-row">
          <strong>{t("Runoff schemes","径流方案")} · {t("Select one or more","可多选")}</strong>
          <div className="clb-buttons">
            <button type="button" disabled={available.every(id=>selected.includes(id))} onClick={()=>group([...new Set([...selected,...available])])}>{t("All available","全选可用方案")}</button>
            {active&&selected.length>1&&<button type="button" onClick={()=>group([active.run])}>{t("Keep only","仅保留")} {active.run}</button>}
          </div>
        </div>
        <div className="clb-options-list" role="group" aria-label={t("Runoff schemes","径流方案")}>
          {options.map(({id,short,valid,offset})=>{
            const checked=selected.includes(id);
            return <label key={id} data-pending={!valid} data-checked={checked} title={valid?schemeName(id,language):reason(id,offset)}
              style={{"--run":colors[id]} as CSSProperties}>
              <input type="checkbox" checked={checked} disabled={checked?selected.length===1:!valid}
                onChange={()=>group(checked?selected.filter(v=>v!==id):[...selected,id])}/>
              <span><b>{id}</b> {id==="RUN7"?t(short,"新安江"):id==="RUN8"?t(short,"动态 VIC"):short}</span>
            </label>;
          })}
        </div>
        <div className="clb-pending">
          {options.filter(o=>!o.valid).map(({id,offset})=><span key={id}>
            <b>{id} · {t("Unconfirmed","待确认")}</b> {reason(id,offset)}
          </span>)}
        </div>
      </div>
    </section>
    {heat?gridRows?<Heatmap filters={filters} metric={metric} runs={selected} rows={gridRows} open={openCase} change={setFilters} showTotal={showTotal}
      retry={()=>setRetry(n=>n+1)}/>:<p role="status">{t("Comparing verified records…","正在核验并对比各组记录…")}</p>:<>
    {pending.length>0&&<div className="clb-warning" role="status">
      <strong>{pending.map(o=>o.id).join(" / ")} · {t("No verified results for these inputs","当前条件下暂无可比结果")}</strong>
      <p>{t("These selections are retained and excluded from charts and CSV. Choose another scheme or change the common inputs.","保留勾选，图表与 CSV 暂不纳入这些方案。可加选其他方案，或更改共同输入。")}</p>
      {!active&&results&&<button type="button" onClick={()=>group(["RUN3"])}>{t("Switch to RUN3","改用 RUN3")}</button>}
    </div>}
    {!!results?.failed.length&&<div className="clb-warning" role="alert">{results.failed.join(" / ")}　
      {t("Could not load or verify the Fortran files. Omitted from this comparison.","源码结果加载或校验失败，暂未纳入对照。")}　
      <button type="button" onClick={()=>{setPlaying(false);setRetry(n=>n+1)}}>{t("Retry","重试")}</button></div>}
    {!results&&<p role="status">{t("Checking the Fortran records…","正在核验源码计算记录…")}</p>}
    {view==="inspect"&&<div id="ch-detail" tabIndex={-1} className="ch-detail">
      <button type="button" onClick={()=>switchPanel(true)}><ArrowLeft size={15}/>{t("Back to heatmap","返回跨事件热图")}</button>
      <b>{active?.run??x.run} · {t(...eventNames[storm])} · {t(...soilNames[soil.id])} · {t("Initial wetness ","初始湿度 ")}{wet}%</b>
      <div className="clb-buttons">
        <button type="button" onClick={()=>document.getElementById("clb-stage")?.scrollIntoView({block:"start"})}>{t("Animation","定位动画")} ↓</button>
        <button type="button" onClick={()=>document.getElementById("clb-why")?.scrollIntoView({block:"start"})}>{t("Step equations","本步公式")} ↓</button>
      </div>
      {mode==="cumulative"&&<small>{t("Curves accumulate through this step. Animation and equations show its 3-minute interval.",
        "曲线为累计水量，动画与公式显示所选时刻对应的 3 分钟过程。")}</small>}
      {active&&trace&&<div className="ct-linked">
        <Contributions b={budget(active.pairs,metric,index,mode==="cumulative")} phase={phase}
          select={k=>{setPlaying(false);setPhase(k)}} metric={metric}
          net={trace.delta[index]}/>
      </div>}
    </div>}
    {active&&<ColumnView pairs={active.pairs} run={active.run} soil={soil} index={index} seek={seek} phase={phase} select={setPhase}
      span={span} setSpan={setSpan} playing={playing} toggle={toggle} metric={metric}
      charts={<ColumnCurves entries={entries} active={active.run} index={index} metric={metric} mode={mode} inspect={inspect}/>}/>}
    </>}
    <details className="clb-more">
      <summary>{t("What was matched? Source, assumptions and reproducibility","两侧对齐了什么？查看源码、假设与复现方法")}</summary>
      <p>{t("This tab uses a separate set of paired runs. Both columns use the same time series, four layer thicknesses, uniform initial relative wetness, saturation and saturated conductivity from the soil table. Coefficients internal to each approach can differ. The main step is 180 s. The source solves three 60 s substeps.",
        "本页单独选择已配对的条件，不改动原实验。两侧对齐来水序列、四层厚度、均匀初始相对湿度、查表饱和含水量及饱和导水率。各方案内部的经验参数可以不同。主步长 180 秒，源码每步含 3 个 60 秒子步。")}</p>
      <p>{t("The driver calls the unmodified SoilWaterMain at each step, pairing the same-number surface and subsurface options. It excludes canopy, ice, evapotranspiration, tile drainage, routing and atmosphere feedback. The comparison measures structural differences. Observations would be required to assess accuracy.",
        "驱动程序逐步调用未经修改的 SoilWaterMain，地表与地下径流开关按相同编号配对。试验不含冠层、冻土、蒸散发、暗管排水、河道汇流和大气反馈。这里只比较计算过程，判断准确性还需要观测资料。")}</p>
      <p>{t("The diagnostic column repeats the source substeps to separate initial runoff from saturation overflow. Only SoilWaterMain advances the trajectory. The net intake uses water input minus final surface runoff. Values are never interpolated across scenarios.",
        "独立诊断土柱重复调用源码子步，区分初次产流与饱和溢流。连续状态只由主程序更新。净入渗按来水减最终地表径流计算，不取最后一个子步的入渗率。不同情景之间不插值。")}</p>
      {selected.includes("RUN1")&&<p>{t("RUN1 · Initial depth is matched. The two storage–depth relationships and aquifer stores differ. Depth shown is the one used for the surface split.","RUN1 · 初始水位埋深相同。两侧储水与水位的换算关系不同，含水层储量也不同。源码图采用分配地表来水时的埋深。")}</p>}
      {selected.includes("RUN2")&&<p>{t("RUN2 · Depth is diagnosed separately from each profile. It is not a shared input.","RUN2 · 水位埋深分别由各自的土壤剖面诊断，不作为共同输入。")}</p>}
      <div className="clb-sources">
        <a href={upstreamFile("src/SoilWaterMainMod.F90#L140-L263")} target="_blank" rel="noreferrer">SoilWaterMain · {version} ↗</a>
        <a href={upstreamFile("parameters/NoahmpTable.TBL")} target="_blank" rel="noreferrer">NoahmpTable.TBL ↗</a>
        <a href={repo+"column.f90"} target="_blank" rel="noreferrer">column.f90 ↗</a>
        <a href={repo+"build-column.py"} target="_blank" rel="noreferrer">build-column.py ↗</a>
        <a href={repo.replace("/scripts/","/src/")+"runoff.ts"} target="_blank" rel="noreferrer">{t("Teaching solver","教学求解器")} ↗</a>
        <a href="#run-routines">{t("Isolated surface routines","独立地表例程算例")} →</a>
      </div>
    </details>
  </div>;
}
