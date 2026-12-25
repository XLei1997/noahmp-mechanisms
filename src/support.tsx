import {useMemo,useRef,useState,type ReactNode} from "react";
import {ArrowRight,BookOpen,ChartNoAxesCombined,ChevronDown,Download,Link2,RotateCcw} from "lucide-react";
import {areas,feedStatus,studies,weekly} from "./atlas-data";
import records from "./audit.json";
import {Climate,ClimateMethods,tags,geo,intersection,kgExport,zoneName} from "./climate";
import places from "./support-places.json";
import type {AuditRow} from "./audit";
import {useTranslation} from "./i18n";
import {csvText} from "./radar-data";
import {chooseGuide} from "./support-guides";
import {type Pair,type Source,type Filters,type Field,climates,origins,zones,targets,designs,processes,scales,defaults,makeSources,units,matches,rankSources,contextFor,isAnalysis,supportHash} from "./support-engine";
import "./support.css";

const city:Record<string,string>=places;
const vocab:Partial<Record<Field,Record<string,Pair>>>={target:targets,scale:scales,climate:climates,origin:origins,kg:zones,process:processes};
const headings:Record<Field,Pair>={
  target:["Target","研究对象"],country:["Country","国家或地区"],scale:["Study scale","研究尺度"],admin:["Province / state","省／州"],basin:["Basin","流域"],
  origin:["Climate evidence","气候依据"],kg:["Köppen overlay","柯本分区 · 推断"],climate:["Published climate","气候区 · 原文"],process:["Process","物理过程"],place:["Study area","研究区名称"]
};
const topics:Record<string,Pair>={
  all:["Pick a target to compare studies of the same variable.","选择研究对象，可比较评价同一变量的研究。"],
  flow:["Keep routing fixed. Compare daily KGE, monthly NSE and peak timing separately.","固定河道汇流，分开评价日流量 KGE、月流量 NSE 和峰现时间。"],
  runoff:["Separate surface and subsurface runoff. Check seasonal water balance under identical forcing.","固定气象驱动，区分地表与地下径流，核对季节水量平衡。"],
  et:["Check transpiration and ground evaporation as well as ET, by growing season and moisture status.","按生长季和干湿条件检验总 ET、蒸腾与土壤蒸发，排查分量补偿。"],
  soil:["Align depths and dates, then compare volumetric moisture and anomalies by layer.","先对齐观测深度和时段，再分层比较体积含水量及其距平。"],
  snow:["Score snow depth and SWE during accumulation and melt separately. Check snow disappearance dates.","分积累期和消融期评价雪深、雪水当量与消雪日期。"],
  energy:["Evaluate latent and sensible heat together and report the energy closure treatment.","联合评价潜热与感热，并说明能量闭合处理。"],
  water:["Check groundwater spin-up and compare well depths and storage anomalies at their own scales.","核对地下水预热期，将井点埋深与区域储量距平分开检验。"],
  low:["Set a low-flow threshold and check recession, bias and duration against gauges.","先约定低流量阈值，再用站点数据检验退水、偏差和持续时间。"],
  flood:["Verify peak flow, volume and arrival time for each event, accounting for regulation.","分场次核对洪峰、洪量和峰现时间，并检查水库调节影响。"],
  vegetation:["Compare seasonal LAI, carbon and water fluxes by land cover.","按地类比较叶面积指数、水碳通量及其季节变化。"],
  weather:["Keep atmospheric forcing and boundary conditions fixed across land treatments.","对比陆面方案时统一大气驱动和边界条件。"],
  other:["Match the reference product, period and validation metric before comparing studies.","先对齐参照数据、时段和评价指标，再进行比较。"]
};
const phaseScores:Record<string,Pair>={
  cold:["Cold group · RUN3 0.79 / RUN4 0.62","寒冷区 · RUN3 0.79 / RUN4 0.62"],
  arid:["Arid group · RUN1 0.59 / RUN6 0.13","干旱区 · RUN1 0.59 / RUN6 0.13"],
  temperate:["Warm temperate group · RUN3 0.82 / RUN6 0.79","暖温带 · RUN3 0.82 / RUN6 0.79"],
  tropical:["Equatorial group · RUN4 0.86 / RUN6 0.81","赤道区 · RUN4 0.86 / RUN6 0.81"]
};
const presets:[Pair,Partial<Filters>][]=[
  [["Multi-climate basins","跨气候区流域"],{target:"all",origin:"multi"}],
  [["China · national runoff","中国全国 · 径流"],{country:"CN",scale:"national",target:"runoff"}],
  [["Yarlung Tsangpo · flow","雅鲁藏布江 · 流量"],{country:"CN",basin:"雅鲁藏布江",target:"flow"}],
  [["Arid · flow","干旱区 · 流量"],{climate:"arid",target:"flow"}],
  [["Xinjiang · snow","新疆 · 积雪"],{country:"CN",admin:"新疆",target:"snow"}],
  [["United States · ET","美国 · 蒸散发"],{country:"US",target:"et"}],
  [["Alpine · soil moisture","高寒区 · 土壤水分"],{climate:"alpine",target:"soil"}]
];
type Props={sensitivity:boolean;filters:Filters;change:(f:Filters)=>void;chart:ReactNode;openChart:boolean};
const batch=6;
const doi=(s:Source)=>"https://doi.org/"+s.doi;
const link=(s:Source)=>"#study-"+s.id;
const mapLink=(s:Source)=>(s.id.startsWith("audit-")?link(s):"#study-map-"+s.id)+(geo[s.id]?"?kg=1":"");
export default function Support({filters:f,change,sensitivity,chart,openChart}:Props){
  const {language,t}=useTranslation(),zh=language==="zh",i=zh?1:0;
  const countries=useMemo(()=>new Intl.DisplayNames(zh?"zh-CN":"en",{type:"region"}),[zh]);
  function name(k:Field,v:string){
    if(k==="kg"&&Object.hasOwn(zones,v))return zoneName(v,i);
    if(k==="country")return /^[A-Z]{2}$/.test(v)?countries.of(v)||v:v;
    if(k==="admin"||k==="basin")return zh||!Object.hasOwn(city,v)?v:city[v];
    return Object.hasOwn(vocab[k]||{},v)?vocab[k]?.[v]?.[i]||v:v;
  }
  const [group,groupBy]=useState<Field>(sensitivity?"process":f.kg||f.origin==="geo"||f.origin==="multi"?"kg":f.basin?"basin":f.admin?"admin":f.country?"scale":"climate");
  const [page,turn]=useState(0),[more,expand]=useState(false);
  const [copied,notify]=useState("");
  const stack=useRef<HTMLElement>(null),box=useRef<HTMLDivElement>(null);
  const data=useMemo(()=>makeSources(tags,studies,records as unknown as AuditRow[],
    Object.fromEntries(studies.map(s=>[s.id,{map:areas[s.id]?.lon!=null,evidence:weekly?.records.find(r=>r.study.id===s.id)?.evidence}])),geo),[feedStatus]);
  const subset=data.filter(r=>matches(r,f));
  const overlayView=!!f.kg||!!f.origin&&!["pending","paper"].includes(f.origin);
  const guide=chooseGuide(subset,f,sensitivity);
  const ranked=rankSources(subset,sensitivity,guide?.ids);
  const featured=overlayView||f.basin||f.place?ranked.find(r=>geo[r.id]?.kind==="basin")||ranked.find(r=>geo[r.id]):undefined;
  const mapped=featured?.map?featured:ranked.find(r=>r.map&&geo[r.id]);
  const distribution=(["paper","new","pending"] as const).map((key,j)=>({
    key,n:ranked.filter(r=>r.origin.includes(key)).length,
    label:[overlayView?t("Reported + inferred","原文与推断都有"):t("Reported","原文明确"),t("Inference only","仅地理推断"),t("Unconfirmed","待确认")][j]
  }));
  const count=units(ranked),analysis=units(ranked.filter(isAnalysis));
  const context=contextFor(data,f,ranked);
  const direct=ranked.filter(r=>guide?.ids.includes(r.id));
  const size=Math.ceil(ranked.length/batch);
  const changing=feedStatus==="loading";
  function update(next:Partial<Filters>,clear=false){
    const value={...(clear?defaults(sensitivity):f),...next};
    change(value);turn(0);expand(false);notify("");
    if(!sensitivity&&value.origin==="paper"&&!value.kg)groupBy("climate");
    else if(!sensitivity&&("kg" in next||"origin" in next)&& (value.kg||value.origin&&value.origin!=="paper"&&value.origin!=="pending"))groupBy("kg");
    else if(clear||("origin" in next||"kg" in next)&&!value.kg&&!value.origin)groupBy(sensitivity?"process":value.basin?"basin":value.admin?"admin":value.country?"scale":"climate");
  }
  function values(k:Field){
    const res=Object.keys(vocab[k]||{});
    if(k==="kg")return res.filter(v=>data.some(r=>r.kg.includes(v))).sort((a,b)=>Number(a.length>1)-Number(b.length>1)||a.localeCompare(b));
    if(res.length)return res;
    const all=data.filter(r=>!(k==="admin"||k==="basin")||!f.country||r.country.includes(f.country));
    return [...new Set(all.flatMap(r=>k==="place"?[]:r[k]))].sort((a,b)=>name(k,a).localeCompare(name(k,b),zh?"zh-CN":"en"));
  }
  function select(k:Field){
    const options=values(k);
    if(f[k]&&!options.includes(f[k]))options.push(f[k]);
    const basis=k==="kg"||k==="origin"||k==="climate"?data.filter(r=>matches(r,{...f,[k]:""})):null;
    return <label key={k}><span>{headings[k][i]}</span><div className="ev-select">
      <select aria-label={headings[k][i]} value={f[k]} onChange={e=>update(k==="country"?{country:e.target.value,admin:"",basin:""}:{[k]:e.target.value})}>
        {k!=="target"&&<option value="">{t("All","不限")}</option>}
        {options.map(v=><option key={v} value={v}>{name(k,v)}{basis&&k!=="place"?" · "+basis.filter(r=>r[k].includes(v)).length:""}</option>)}
      </select><ChevronDown size={14}/></div></label>
  }
  const priority=(s:Source)=>s.id==="hamitouche-2025"&&f.climate?1:0;
  const examples=(rs:Source[])=>rankSources(rs,sensitivity,guide?.ids).sort((a,b)=>priority(b)-priority(a));
  const used=new Set<string>();
  const groups=values(group).filter(v=>group!=="kg"||(f.kg.length>1?v.length>1:v.length===1)).map(id=>{
    const next={...f,[group]:id};
    const rows=data.filter(r=>matches(r,next));
    const sample=examples(rows);
    const ref=group==="climate"&&f.target==="flow"?rows.find(r=>r.id==="hamitouche-2025")||sample[0]:sample.find(r=>!used.has(r.unit)&&isAnalysis(r))||sample[0];
    if(ref)used.add(ref.unit);
    return {id,rows,ref,next};
  }).filter(e=>e.rows.length).sort((a,b)=>units(b.rows)-units(a.rows));
  const selected=Object.entries(f).filter(([,v])=>v).map(([k,v])=>name(k as Field,v)).join(" · ");
  function example(s:Source,climate=f.climate){
    const score=s.id==="hamitouche-2025"&&Object.hasOwn(phaseScores,climate)?phaseScores[climate]:null;
    return score?t("Daily KGE · ","日流量 KGE · ")+score[i]:s.finding[i];
  }
  function evidence(s:Source){
    return s.evidence==="abstract"?t("Abstract","摘要"):s.evidence==="full"?t("Relevant text","正文相关段落"):t("Curated evaluation","已整理评估");
  }
  function shared(){
    const url=new URL(location.href);url.searchParams.set("lang",zh?"zh":"en");url.hash=supportHash(f,sensitivity);
    return url.href;
  }
  async function copy(){
    const url=shared();
    try{await navigator.clipboard.writeText(url);notify("ok")}catch{notify(url)}
  }
  function download(){
    const header=zh?["当前条件","研究范围","国家或地区","省州","流域","气候区（原文描述）","尺度","研究对象","涉及过程","研究设计","证据","作者","年份","题名","原文结果","设计或设置","限制或指标","同源标识","DOI","来源","站内详情","综合建议引用","筛选链接"]:
      ["Filters","Study area","Country","Province / state","Basin","Published climate","Scale","Target","Processes","Design","Evidence","Author","Year","Title","Finding","Study settings","Scope or metric","Family","DOI","Source","Record","Cited in guidance","Filter URL"];
    header.push(...(zh?["地理推断依据","地理参考范围","柯本亚型（推断）","有效面积占比（推断）","有效分类面积 km²","参考总面积 km²","经度 纬度 亚型","空间来源","柯本分区 1991–2020 · Beck v2 · CC BY 4.0"]:["Geographic basis","Reference area","Köppen types (inferred)","Classified area shares (inferred)","Classified km²","Reference km²","Longitude latitude type","Location source","Köppen 1991–2020 · Beck v2 · CC BY 4.0"]));
    const list=ranked.map(r=>[selected,r.region[i]||t("Unconfirmed","待确认"),...(["country","admin","basin","climate","scale","target","process"] as const).map(k=>r[k].map(v=>name(k,v)).join(" / ")||t("Unconfirmed","待确认")),
      designs[r.design][i],evidence(r),r.author,r.year,r.title,r.finding[i],r.note[i]||t("Unconfirmed","待确认"),r.scope[i]||t("Unconfirmed","待确认"),r.unit,r.doi,doi(r),new URL(link(r),shared()).href,direct.includes(r)?guide?.advice[i]||"":"",shared(),...kgExport(r.id,zh,doi(r))]);
    const url=URL.createObjectURL(new Blob([csvText([header,...list])],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");a.download="Noah-MP-"+f.target+"-"+ranked.length+".csv";a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
  }
  const previews=examples(ranked).filter((r,j,arr)=>arr.findIndex(v=>v.unit===r.unit)===j).slice(0,2);
  const chartLabel=sensitivity?t("Sobol indices · Zheng et al. (2019)","Sobol 敏感度 · Zheng 等（2019）"):t("Discharge scores · Hamitouche et al. (2025)","分气候区流量评分 · Hamitouche 等（2025）");
  function flip(n:number){turn(n);stack.current?.scrollIntoView({block:"start"})}
  function goTo(s:Source){
    turn(Math.floor(ranked.indexOf(s)/batch));
    requestAnimationFrame(()=>document.getElementById("ev-"+s.id)?.focus());
  }
  function refButton(r:Source){
    return <button className="ev-cite" key={r.id} onClick={()=>goTo(r)}>{r.author} ({r.year}) ↘</button>
  }
  const jump=(key:string)=>{
    const element=document.getElementById("ev-"+key);
    if(element instanceof HTMLDetailsElement)element.open=true;
    element?.scrollIntoView({block:"start"});
  };
  const extra=!!(f.scale||f.admin||f.place||(sensitivity?f.basin:f.process));
  const paperChart=<details id="ev-figure" className="ev-original" open={openChart}>
    <summary><ChartNoAxesCombined size={18}/>{t("Original interactive figure","原论文交互图")} · {chartLabel}<ChevronDown size={16}/></summary>
    <p>{t("This figure retains the original study sample. The filters apply to the synthesis only.","下图保留原论文的样本和指标，区域筛选仅作用于多篇文献的综合结果。")}</p>{chart}
  </details>;
  return <div className="ev">
    {openChart&&paperChart}
    <div className="ev-overview">
    <section className="ev-tools" ref={box}>
      <header className="ev-head"><h2>{t("Find studies","筛选文献")}</h2><button className="ev-skip" onClick={()=>jump("result")}>{t("Results","看结果")} ↓</button>
        <div className="ev-actions"><button onClick={copy}><Link2 size={15}/>{copied==="ok"?t("Copied","已复制"):t("Share","复制链接")}</button>
          <button disabled={!count||changing} onClick={download}><Download size={15}/>CSV</button></div>
      </header>
      {copied&&copied!=="ok"&&<input aria-label={t("Share link","分享链接")} readOnly onFocus={e=>e.target.select()} value={copied}/>}
      <div className="ev-quick">{[presets[0],presets[2]].map(([label,preset])=>
        <button key={label[0]} onClick={()=>update(preset,true)} aria-pressed={fieldsEqual(f,{...defaults(sensitivity),...preset})}>{label[i]}</button>)}
        <select aria-label={t("Other examples","其他示例")} value="" onChange={e=>update(presets[Number(e.target.value)][1],true)}>
          <option value="" disabled>{t("More examples","更多示例")}</option>
          {[1,3,4,5,6].map(n=><option key={n} value={n}>{presets[n][0][i]}</option>)}
        </select>
      </div>
      <div className="ev-fields ev-primary">{(["target","country",sensitivity?"process":"basin"] as Field[]).map(select)}
        {(["origin","climate","kg"] as Field[]).map(select)}</div>
      <details className="ev-extra" open={extra||undefined}>
        <summary>{sensitivity?t("More filters · basin, state, scale and place","更多筛选 · 流域、省州、尺度与地名"):t("More filters · process, state, scale and place","更多筛选 · 过程、省州、尺度与地名")}</summary>
        <div className="ev-fields">{([sensitivity?"basin":"process","admin","scale"] as Field[]).map(select)}
          <label><span>{headings.place[i]}</span><input type="search" aria-label={t("Search study areas","检索研究区名称")} value={f.place} maxLength={80}
            placeholder={t("e.g. Tibetan Plateau","例如 青藏高原")} onChange={e=>update({place:e.target.value})}/></label></div>
      </details>
      <div className="ev-bar"><span aria-live="polite">{changing?t("Loading studies…","正在读取文献…"):t(ranked.length+" records · "+analysis+" groups with comparisons or sensitivity tests",ranked.length+" 条记录 · 其中 "+analysis+" 组包含方案对比或敏感性分析")}</span>
        <button onClick={()=>update({},true)}><RotateCcw size={14}/>{t("Reset","重置")}</button></div>
      <div className="ev-jumps">
        {count>0&&<><button onClick={()=>jump("papers")}>{t("Read papers","看文献")} · {ranked.length} ↓</button>
          <button onClick={()=>jump("groups")}>{t("Compare groups","分组对照")} ↓</button></>}
        <button onClick={()=>jump("figure")}>{t("Interactive figure","原文交互图")} ↓</button>
        <a href={mapped?mapLink(mapped):"#study-map?kg=1"}>{t("Climate map","柯本地图")} ↗</a>
        <button onClick={()=>jump("method")}>{t("Climate methods","分区依据")} ↓</button>
      </div>
    </section>
    {!changing&&<section id="ev-result" className="ev-guidance" aria-live="polite">
      <div className="ev-label">{overlayView?t("Köppen overlay · 1991–2020","柯本气候分区 · 1991—2020 年"):guide?t("Suggested comparison","建议先做的对比"):count===0?t("Local evidence unconfirmed","对应证据待确认"):count===1?t("Evidence from one study","单项研究线索"):t("Study design guidance","验证思路")}<span>{selected}</span></div>
      {count>0&&<div className="ev-breakout" aria-label={t("Climate sources in this selection","当前结果的气候依据")}>
        {distribution.filter(d=>d.n>0).map(d=><span key={d.key}>{d.label} <strong>{d.n}</strong></span>)}
      </div>}
      {featured&&<div className="ev-feature"><div>{t("Study example","研究区示例")} {refButton(featured)}</div><Climate id={featured.id} picked={f.kg} doi={doi(featured)} featured/></div>}
      {guide?<><h3>{guide.advice[i]}</h3><p>{guide.reason[i]}</p><div className="ev-refline">{direct.map(refButton)}</div></>:
        count?<><h3>{overlayView?t("How should I read this?","如何解读？"):count===1?t("One study is available. Transferability remains unconfirmed.","目前只有一组研究依据，跨区适用性待确认。"):
          t("The available studies do not establish a common best configuration.","所选研究尚不足以确定共同的优选组合。")}</h3>
          {overlayView?<p>{t("The paper reports results for its original sample. The overlay alone cannot establish skill in a climate class.","地理推断补充研究区背景。判断方案在某气候区的表现，仍需查看原文是否分区验证。")}</p>:<p>{topics[f.target][i]}</p>}
          {!overlayView&&<div className="ev-preview">{previews.map(r=><div key={r.id}><p><strong>{r.region[i]||r.author}</strong> · {example(r)}</p>{refButton(r)}</div>)}</div>}</>:
        <><h3>{t("No verified match for this combination.","当前条件下暂无可核实的直接研究。")}</h3>
          <p>{t("Try removing one restriction. These controls show how many records would match.","可放宽一项条件。下方数字表示放宽后能找到的记录数。")}</p>
          <div className="ev-refline">{(Object.keys(f) as Field[]).filter(k=>k!=="target"&&f[k]).map(k=>{
            const n=data.filter(r=>matches(r,{...f,[k]:""})).length;
            return n?<button key={k} onClick={()=>update({[k]:""})}>{t("Remove ","取消")}{headings[k][i]} · {n}</button>:null})}
            <button onClick={()=>update({target:f.target},true)}>{t("Only keep target","只保留研究对象")}</button></div></>}
      {overlayView&&count>0&&!guide&&<div className="ev-refline"><button onClick={()=>jump("papers")}>{t("View all "+ranked.length+" records","查看 "+ranked.length+" 条文献记录")} ↓</button></div>}
      {count>0&&(!overlayView||guide)&&<div className="ev-boundary">{overlayView?t("The comparison applies to the cited study areas as a whole.","建议仅针对原研究范围，尚未逐气候区验证。"):f.process?t("A process label includes fixed settings. Check which choices varied before interpreting effects.","过程标签也包含固定设置，判断影响前请核对试验中实际改变了哪些选项。"):f.climate?t("A climate label indicates coverage. The reported finding may describe the full study.","气候标签表示研究涉及该环境。未提供分区数值的结论仅代表原研究范围。"):t("Recommendations are proposed checks. Published scores retain their original scale and units.","建议用于设计对照试验。各论文的评分保留原尺度和单位。")}</div>}
    </section>}
    </div>
    {!openChart&&paperChart}
    {!changing&&count>0&&<section className="ev-groups" id="ev-groups">
      <header className="ev-head"><div><h3>{sensitivity?t("Process evidence","不同过程的研究依据"):t("Compare across groups","分组对照")}</h3>
        <p>{group==="kg"?t("A study can intersect multiple climates. Each example shows its own footprint share. Click a group to filter.","跨区研究可重复出现。每行用一篇文献展示该类型在其参考范围内的占比。点击组名筛选。"):group==="process"?t("Each row shows one study involving that process. A setting may be fixed. Bars count records, not sensitivity.","每行举一项涉及该过程的研究。部分开关在试验中保持固定，色条长度仅表示记录数。"):
          t("Select a group for its evidence. Each row shows one example. Multi-region studies can appear in several groups.","每组列举一项结果，点击组名查看该组文献。跨区研究可出现在多组。")}</p></div>
        <label className="ev-select"><select aria-label={t("Group by","对照分组")} value={group} onChange={e=>{groupBy(e.target.value as Field);expand(false)}}>
          {(["climate","kg","country","admin","basin","scale","process"] as Field[]).map(k=><option key={k} value={k}>{headings[k][i]}</option>)}
        </select><ChevronDown size={14}/></label></header>
      {groups.length?<div className="ev-rows">
        {groups.slice(0,more?undefined:4).map(({id,rows,ref,next})=><div key={id} className="ev-row" data-active={f[group]===id}>
          <button aria-pressed={f[group]===id} onClick={()=>{update(f[group]===id?{[group]:""}:next);box.current?.scrollIntoView({block:"start"})}}>
            <span>{name(group,id)} <ArrowRight size={14}/></span>
            <small>{t(rows.length+" records",rows.length+" 条记录")}</small>
            <span className="ev-track"><i style={{width:Math.max(2,100*rows.length/Math.max(...groups.map(g=>g.rows.length)))+"%"}}/></span>
          </button>
          <div><p>{group==="kg"?intersection(ref.id,id,i):example(ref,group==="climate"?id:f.climate)}</p><a href={link(ref)}>{ref.author} ({ref.year}) · {ref.region[i]||t("Region unconfirmed","区域待确认")} ↗</a></div>
        </div>)}
        {groups.length>4&&<button className="ev-more" onClick={()=>expand(!more)}>{more?t("Show fewer","收起分组"):t("Show all "+groups.length+" groups","展开全部 "+groups.length+" 组")}</button>}
      </div>:<p className="ev-muted">{t("This group is unconfirmed. Try a different grouping.","当前文献的这一分组信息待确认，可切换对照分组。")}</p>}
    </section>}
    {!changing&&count>0&&<section ref={stack} id="ev-papers" className="ev-papers"><header className="ev-head">
      <h3><BookOpen size={17}/> {t("Matching records","相关文献")} · {ranked.length}</h3>
      <small>{t("Sources cited above come first.","优先显示综合建议引用的研究。")}</small></header>
      {ranked.slice(page*batch,(page+1)*batch).map(r=><article tabIndex={-1} id={"ev-"+r.id} key={r.id}>
        <div className="ev-meta"><strong>{r.region[i]||t("Study area unconfirmed","研究区待确认")}</strong>
          <span>{name("scale",r.scale[0])} · {designs[r.design][i]} · {evidence(r)}</span></div>
        <p>{example(r)}</p>
        <Climate id={r.id} doi={doi(r)} picked={f.kg}/>
        {r.reused&&<small>{t("Reanalysis of existing outputs. Shared simulations may underlie multiple records.","已有集合再分析，可能与其他文献共用模拟。")}</small>}
        {r.unit==="audit-166"&&<small>{t("The Chinese and English editions describe one study.","第 166 和 235 条为同一研究的中英文版本。")}</small>}
        <details><summary>{t("Configuration and study scope","试验设置与证据范围")}</summary>
          <p>{r.note[i]||t("Configuration unconfirmed","方案设置待确认")}</p><p>{r.scope[i]}</p>
          {r.process.length>0&&<p>{t("Processes covered · ","涉及过程 · ")}{r.process.map(k=>name("process",k)).join(" / ")}</p>}
          <p>{r.title}</p></details>
        <div className="ev-links"><a href={link(r)}>{r.author} ({r.year}) ↗</a>
          {r.map&&<a href={mapLink(r)}>{t("Map","定位研究区")} ↗</a>}
          <a href={doi(r)} target="_blank" rel="noreferrer">DOI · {r.doi}</a></div>
      </article>)}
      {size>1&&<div className="ev-page"><button onClick={()=>flip(page-1)} disabled={!page}>{t("Previous","上一页")}</button>
        <span>{page+1} / {size}</span><button onClick={()=>flip(page+1)} disabled={page+1===size}>{t("Next","下一页")}</button></div>}
    </section>}
    {!changing&&context.length>0&&<section className="ev-context"><h3>{t("Related studies outside this selection","筛选范围之外的参考研究")}</h3>
      <p>{t("The target is shared. These studies do not establish local performance.","以下研究的评价对象相同，地区或条件不同，不计入上面的证据数量。")}</p>
      {context.map(s=><div key={s.id}><a href={link(s)}>{s.region[i]||s.author} · {s.author} ({s.year}) ↗</a><p>{s.finding[i]}</p></div>)}</section>}
    <details className="ev-method" id="ev-method"><summary>{t("How the evidence was grouped","文献分组与建议依据")}</summary>
      <p>{t("This review links the regional collection and the 346-record review by DOI. A paper needs checked scope and target labels to appear. Records with unclear use, software and citation-only material are excluded. Counts are records, not independent replications.","合并区域评估与 346 条逐篇核查记录，按 DOI 去重。仅纳入已标注范围和研究对象的资料，排除软件、用途未明和单纯引用。记录数不能视作独立重复试验数。")}</p>
      <p>{t("National coverage includes extensive country-wide samples. Known translations are counted together.","全国范围包括全国性多站与多流域样本。统计比较组时合并已知双语版本。")}</p>
      <ClimateMethods/>
      <p>{t("Suggestions cite specific matched sources. Other records provide context. Check original switch definitions across model versions. Scores are not averaged across papers.","综合建议由列出的研究支撑，只有全部引用均符合筛选时才显示。不同版本的开关定义以原文为准。跨论文不平均评分，不从敏感性推断优劣。")}</p>
    </details>
  </div>;
}
function fieldsEqual(a:Filters,b:Filters){return (Object.keys(a) as Field[]).every(k=>a[k]===b[k])}
