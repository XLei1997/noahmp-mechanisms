import {useEffect,useMemo,useState} from "react";
import {Download,Link2} from "lucide-react";
import {useTranslation} from "./i18n";
import {upstreamFile,version} from "./model-baseline";
import {schemeOptions} from "./schemes";
import {schemeName} from "./localize-data";
import {zhengzhouEvent} from "./rainfall";
import {events,wetness,soils,rates,info,compareColumn} from "./column-data";
import type {Setting,Pair,Storm} from "./column-data";
import {setup,download,shareUrl,soilNames,eventNames,num} from "./column-tools";
import type {Launch} from "./column-tools";
import ColumnView from "./column-view";
import "./column-lab.css";

const assets=import.meta.glob<string>("./column-runs/*.bin",{query:"?url",import:"default",eager:true});
const repo="https://github.com/XLei1997/noahmp-mechanisms/blob/main/scripts/";
type Load={key:string;pairs?:Pair[];failed?:boolean};

export default function ColumnLab(launch:Launch){
  const {language,t}=useTranslation();
  const [initial]=useState(()=>setup(launch));
  const [x,setX]=useState(initial.setting),[index,setIndex]=useState(initial.index);
  const [phase,setPhase]=useState(initial.phase),[span,setSpan]=useState(initial.span);
  const [playing,setPlaying]=useState(false),[copied,setCopied]=useState(""),[manual,setManual]=useState("");
  const [data,setData]=useState<Load>(),[retry,setRetry]=useState(0);
  const {file,key,offset}=info(x),soil=soils.find(v=>v.id===x.soil)!;
  const token=[key,x.wet,x.storm].join("/");
  const valid=typeof offset==="number";
  const rows=data?.key===token?data.pairs:undefined;
  const range=rates(x.storm);
  const url=shareUrl(x,index,phase,span,language);
  useEffect(()=>{
    if(!valid)return;
    const ctrl=new AbortController();
    const get=async()=>{
      const path=assets["./column-runs/"+key+".bin"];
      if(!path)throw Error("Unknown run");
      const res=await fetch(path,{signal:ctrl.signal});
      if(!res.ok)throw Error(String(res.status));
      const buf=await res.arrayBuffer();
      if(globalThis.crypto?.subtle){
        const digest=await crypto.subtle.digest("SHA-256",buf);
        const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
        if(hex!==file.sha256)throw Error("Invalid solver file");
      }
      if(!ctrl.signal.aborted)setData({key:token,pairs:compareColumn(x,buf)});
    };
    void get().catch(()=>{if(!ctrl.signal.aborted)setData({key:token,failed:true})});
    return ()=>ctrl.abort();
  },[x,valid,token,file,key,retry]);

  useEffect(()=>{
    if(!playing||!rows)return;
    const timer=window.setInterval(()=>setIndex(i=>Math.min(i+1,rows.length-1)),440);
    return ()=>window.clearInterval(timer);
  },[playing,rows]);
  useEffect(()=>{if(index>=range.length-1)setPlaying(false)},[range,index]);

  function choose(changes:Partial<Setting>){
    setPlaying(false);setX({...x,...changes});
    if(changes.storm)setIndex(0);
    setCopied("");setManual("");
  }
  function seek(i:number){setPlaying(false);setIndex(Math.max(0,Math.min(range.length-1,i)))}
  function toggle(){if(!playing&&index===range.length-1)setIndex(0);setPlaying(v=>!v)}
  async function copy(){
    setPlaying(false);
    try{await navigator.clipboard.writeText(url);setCopied(url)}
    catch{setManual(url)}
  }
  const alternative=useMemo(()=>{
    for(const storm of [x.storm,...events])for(const wet of [x.wet,...wetness]){
      const test={...x,wet,storm};
      if(typeof info(test).offset==="number")return test;
    }
  },[x]);
  const observed=x.storm==="zhengzhou-2021";
  const rainTotal=range.reduce((total,v)=>total+.05*v,0);
  return <div className="clb" id="run-source">
    <div className="clb-intro">
      <div>
        <h2>{t("Teaching model vs Noah-MP","教学模型与 Noah-MP 源码对照")}</h2>
        <p>{t("Choose a paired case below. Both columns share rain, initial water, porosity and saturated conductivity. The right side replays the compiled Fortran soil-water module.",
          "在下方单独选择配对条件。两侧降雨、初始含水量、孔隙度和饱和导水率相同。左侧实时计算，右侧回放 Fortran 土壤水模块的结果。")}</p>
      </div>
      <div className="clb-buttons">
        <button type="button" disabled={!rows} onClick={()=>void copy()}><Link2 size={15}/>{copied===url?t("Copied","已复制"):t("Share step","分享当前步")}</button>
        <button type="button" disabled={!rows} onClick={()=>rows&&download(rows,x,language==="zh")}><Download size={15}/> CSV</button>
      </div>
    </div>
    {manual===url&&<input aria-label={t("Link to this step","复现链接")} readOnly value={url} onFocus={e=>e.currentTarget.select()}/>}
    <section className="clb-controls" aria-label={t("Matched inputs","配对输入")}>
      <div className="clb-selectors">
        <label>{t("Runoff scheme","径流方案")}
          <select value={x.run} onChange={e=>choose({run:e.target.value as Setting["run"]})}>
            {schemeOptions.map(({id})=><option key={id} value={id}>{id} · {schemeName(id,language)}{id==="RUN5"?t(" (not paired)","（暂不可配对）"):""}</option>)}
          </select>
        </label>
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
    </section>
    {!valid?<section className="clb-warning" role="status">
      <h3>{t("Unconfirmed · no paired result","待确认 · 此组条件暂无可比结果")}</h3>
      <p>{x.run==="RUN5"?t("MMF needs groundwater exchange across cells. A single closed column cannot match its subsurface boundary.","MMF 需要网格间地下水交换，单根封闭土柱无法提供可比的地下边界。"):
        offset==="waterTable"?t("At this wetness the teaching water table starts inside the 2 m column. It conflicts with the uniform unsaturated profile used here.","这一湿度对应的教学初始水位在 2 m 土柱内，与本试验均匀的未饱和初始剖面不相容。"):
        t("This trajectory did not pass the conservative Dynamic VIC branch check. All steps are withheld.","该过程未通过动态 VIC 的保守分支检查，整场结果暂不展示。")}</p>
      {alternative?<button type="button" onClick={()=>choose(alternative)}>{t("Try","试用")} {alternative.wet}% · {t(...eventNames[alternative.storm])}</button>:
        <button type="button" onClick={()=>choose({run:"RUN3"})}>{t("Switch to RUN3","改用 RUN3")}</button>}
    </section>:rows?
      <ColumnView pairs={rows} run={x.run} soil={soil} index={index} seek={seek} phase={phase} select={setPhase}
        span={span} setSpan={setSpan} playing={playing} toggle={toggle}/>:
      data?.key===token&&data.failed?<p role="alert">{t("Could not load or verify the Fortran file.","源码结果加载或校验失败。")}
        <button type="button" onClick={()=>{setData(undefined);setRetry(n=>n+1)}}>{t("Retry","重试")}</button></p>:
      <p role="status">{t("Checking the Fortran run…","正在核验源码计算记录…")}</p>}
    <details className="clb-more">
      <summary>{t("What was matched? Source, assumptions and reproducibility","两侧对齐了什么？查看源码、假设与复现方法")}</summary>
      <p>{t("This tab uses a separate set of paired runs. Both columns use the same time series, four layer thicknesses, uniform initial relative wetness, saturation and saturated conductivity from the soil table. Coefficients internal to each approach can differ. The main step is 180 s. The source solves three 60 s substeps.",
        "本页单独选择已配对的条件，不改动原实验。两侧对齐来水序列、四层厚度、均匀初始相对湿度、查表饱和含水量及饱和导水率。各方案内部的经验参数可以不同。主步长 180 秒，源码每步含 3 个 60 秒子步。")}</p>
      <p>{t("The driver calls the unmodified SoilWaterMain at each step, pairing the same-number surface and subsurface options. It excludes canopy, ice, evapotranspiration, tile drainage, routing and atmosphere feedback. The comparison measures structural differences. Observations would be required to assess accuracy.",
        "驱动程序逐步调用未经修改的 SoilWaterMain，地表与地下径流开关按相同编号配对。试验不含冠层、冻土、蒸散发、暗管排水、河道汇流和大气反馈。这里只比较计算过程，判断准确性还需要观测资料。")}</p>
      <p>{t("The diagnostic column repeats the source substeps to separate initial runoff from saturation overflow. Only SoilWaterMain advances the trajectory. The net intake uses water input minus final surface runoff. Values are never interpolated across scenarios.",
        "独立诊断土柱重复调用源码子步，区分初次产流与饱和溢流。连续状态只由主程序更新。净入渗按来水减最终地表径流计算，不取最后一个子步的入渗率。不同情景之间不插值。")}</p>
      {x.run==="RUN1"&&<p>{t("Initial depth is matched. The two storage–depth relationships and aquifer stores differ. Depth shown is the one used for the surface split.","初始水位埋深相同。两侧储水与水位的换算关系不同，含水层储量也不同。源码图采用分配地表来水时的埋深。")}</p>}
      {x.run==="RUN2"&&<p>{t("Depth is diagnosed separately from each profile. It is not a shared input.","水位埋深分别由各自的土壤剖面诊断，不作为共同输入。")}</p>}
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
