"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {BookOpen,ChevronDown,Download,Globe2,Search,ScrollText} from "lucide-react";
import {type Evaluation,type Item,type Work,topics,loadWorks,matchItem,splitIndex,csvText} from "./radar-data";
import Audit,{papers,type CollectItem,type MapProps} from "./audit";
import type {ComponentType} from "react";
import "./radar.css";
const frozen=new Set(papers.map(r=>r.doi.toLowerCase()));

type Props={reviews:Evaluation[];zh:boolean;root?:string;site?:string;waiting?:boolean;failed?:boolean;
  initialId?:number;openMap?:boolean;MapView?:ComponentType<MapProps>;onCollect?:(x:CollectItem)=>void;saved?:Set<string>;initialQuery?:string};
const size=8;
export default function Radar({reviews,zh,root="./radar/",site="",waiting=false,failed=false,initialId,openMap,MapView,onCollect,saved,initialQuery=""}:Props){
  const i=zh?1:0,t=(en:string,cn:string)=>zh?cn:en;
  const [section,pick]=useState(1),[page,turn]=useState(0);
  const [term,type]=useState(initialQuery),[year,selectYear]=useState(""),[topic,selectTopic]=useState(""),[place,locate]=useState("");
  const [data,receive]=useState<{works:Work[];checked:string}>(),[retry,reload]=useState(0),[error,fail]=useState(false);
  const bar=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const ctl=new AbortController();
    fail(false);
    loadWorks(root,ctl.signal).then(d=>{if(!ctl.signal.aborted)receive(d)}).catch(()=>{if(!ctl.signal.aborted)fail(true)});
    return ()=>ctl.abort();
  },[root,retry]);
  useEffect(()=>{type(initialQuery);turn(0)},[initialQuery]);
  const buckets=useMemo(()=>{
    const [a,b,c]=splitIndex(reviews,data?.works??[]);
    return [a,[],[...b,...c].filter(w=>!frozen.has(w.doi.toLowerCase()))];
  },[reviews,data]);
  useEffect(()=>{if(openMap)pick(1)},[initialId,openMap]);
  const pending=(k:number)=>k!==1&&(waiting||!!k&&!data);
  const years=Array.from(new Set(buckets[section].map(w=>w.year))).sort((a,b)=>b-a);
  const results=useMemo(()=>buckets[section].filter(w=>matchItem(w,term,year,topic,place)),[buckets,section,term,year,topic,place]);
  const count=Math.ceil(results.length/size),now=Math.min(page,Math.max(0,count-1));
  const go=(k:number)=>{turn(k);requestAnimationFrame(()=>bar.current?.scrollIntoView({block:"start"}));};
  function clear(){type("");locate("");selectTopic("");selectYear("");turn(0);}
  const tabs=[t("Evaluations","已核对评估"),t("Usage review","逐篇核查"),t("Discovery leads","文献线索")];
  const icons=[Globe2,BookOpen,ScrollText];
  const unknown=t("Unconfirmed","待确认");
  const label=(w:Item)=>{
    if(w.record)return w.record.evidence==="full"?t("Full text checked","核对正文"):w.record.evidence==="abstract"?t("Abstract checked","核对摘要"):t("Evaluation recorded","已整理评估");
    const labels=[];
    if(w.mask&4)labels.push(t("Title","题名"));
    if(w.mask&8)labels.push(t("Abstract","摘要"));
    if(w.mask&1)labels.push(t("Cites Niu 2011","引用 Niu 2011"));
    if(w.mask&2)labels.push(t("Cites Yang 2011","引用 Yang 2011"));
    return labels.join(" · ");
  };
  const topicNames=(r:Evaluation)=>r.area.topics.map(k=>topics[k]?.[i]).join(" · ");
  function exportList(){
    const rows=results.map(w=>{
      const r=w.record,s=r?.study;
      return [tabs[section],label(w),w.year,w.author||unknown,w.title,w.doi,s?.region[i]||unknown,r?topicNames(r):unknown,
        s?.schemes.join(" / ")||unknown,s?.design[i]||unknown,s?.finding[i]||unknown,s?.scope[i]||unknown,s?.tryIt[i]||unknown,r?.source||"https://doi.org/"+w.doi];
    });
    const header=zh?["类别","证据来源","出版年","作者或首作者","题名","DOI","研究区","变量","方案","试验设计","评估结果","适用边界","试验启示","来源链接"]:
      ["Group","Evidence","Year","Author or first author","Title","DOI","Region","Target","Schemes","Design","Finding","Scope","Next test","Link"];
    const url=URL.createObjectURL(new Blob([csvText([header,...rows])],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");a.download="Noah-MP-"+tabs[section]+".csv";a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
  }
  return <section className="nrad" aria-label={t("Literature radar","文献雷达")}>
    <div className="nr-head"><div><h2>{t("Noah-MP evidence by region","Noah-MP 区域研究与方案证据")}</h2>
      <p>{t("Filter by model use and process, then check the study area and metric.","先选模型用途和物理过程，再看研究地区与评价指标。")}</p></div>
      {section!==1&&<button disabled={pending(section)||!results.length} onClick={exportList}><Download size={16}/>{t("Export selection","导出筛选结果")} CSV</button>}
    </div>
    <div className="nr-tabs">{tabs.map((s,k)=>{
      const Icon=icons[k];
      return <button key={k} aria-pressed={section===k} onClick={()=>{if(k!==section){clear();pick(k);if(MapView&&location.hash.startsWith("#study-audit"))history.replaceState(history.state,"","#study-radar")}}}>
        <Icon size={20}/><span>{s}</span><b>{k===1?papers.length:pending(k)?"…":buckets[k].length.toLocaleString(zh?"zh-CN":"en-US")}</b>
      </button>
    })}</div>
    <div className="nr-info">
      {section===0?t("Each paper below reports model results. Check the scope before using its configuration.","下列论文报告了模拟结果。方案编号只有在与本站定义一致时才列出。"):
        section===1?<>{t("The 346 records include papers and data or software records. A simulation can use standalone, coupled or modified Noah-MP.","346 条记录含论文、数据及软件。实际模拟包括独立运行、耦合运行和修改版 Noah-MP。")}
        <details className="au-notes"><summary>{t("How to read the evidence","如何理解核查依据与方案编号")}</summary>
          <p>{t("Relevant passages were checked for ","已核对正文相关段落 ")}{papers.filter(r=>r.level==="full").length}{t(" records. Abstracts only for "," 条，仅核到摘要 ")}{papers.filter(r=>r.level==="abstract").length}{t(". Bibliographic metadata only for "," 条，仅核到题录 ")}{papers.filter(r=>r.level==="title").length}{t(". These labels describe the material checked, not study quality."," 条。核查依据描述读到了什么，不能直接代表研究质量。")}</p>
          <p>{t("RUN covers runoff and groundwater, RAD canopy radiation, PTP precipitation phase (SNF or PCP) and SFR soil surface resistance (RSF). Numbers are paper-specific. Listed options do not imply a tested combination. Joint contrasts do not isolate a single effect.","RUN 为径流与地下水，RAD 为冠层辐射，PTP 为雨雪划分（也写作 SNF、PCP），SFR 为土壤表面阻力（也写作 RSF）。编号沿用各文献。仅列举的选项不能拼成实际试验，多项联调的结果也不能归因于单个开关。")}</p>
        </details></>:t("These records need further verification before use in a scheme comparison.","这些线索需进一步核对原文，才能用于方案比较。")}
    </div>
    {error&&<p role="alert">{t("Discovery index unavailable. Evaluations remain accessible.","线索库暂时无法加载，仍可查看评估。")} <button onClick={()=>reload(x=>x+1)}>{t("Retry","重试")}</button></p>}
    {failed&&<p role="alert">{t("Weekly evaluations unavailable. Counts are provisional.","更新数据暂时无法读取，分类与数量待核对。")}</p>}
    {section===1?<Audit {...{zh,initialQuery,initialId,openMap,MapView,onCollect,saved}}/>:<>
    <div ref={bar} className="nr-filters">
      <label className="nr-key"><Search size={17}/><input type="search" value={term} placeholder={section?t("Title, author or DOI","题名、首作者或 DOI"):t("Keyword, metric, switch or DOI","关键词、指标、方案或 DOI")} aria-label={t("Search radar","检索雷达")} onChange={e=>{type(e.target.value);turn(0)}}/></label>
      {!section&&<><label><input type="search" value={place} placeholder={t("Region or basin","地区 / 流域")} aria-label={t("Study area","评估区域")} onChange={e=>{locate(e.target.value);turn(0)}}/></label>
      <label><select aria-label={t("Variable","评估变量")} value={topic} onChange={e=>{selectTopic(e.target.value);turn(0)}}><option value="">{t("All targets","所有变量")}</option>
        {Object.entries(topics).map(([k,a])=><option value={k} key={k}>{a[i]}</option>)}</select><ChevronDown size={15}/></label></>}
      <label><select aria-label={t("Publication year","出版年份")} value={year} onChange={e=>{selectYear(e.target.value);turn(0)}}><option value="">{t("All years","所有年份")}</option>{years.map(y=><option key={y}>{y}</option>)}</select><ChevronDown size={15}/></label>
      <button onClick={clear}>{t("Reset","清空")}</button>
    </div>
    <div className="nr-line"><span role="status">{pending(section)?error?unknown:t("Loading…","正在读取…"):t(results.length+" results",results.length+" 篇")}</span>
      {!section&&<div>{[["Kaidu","开都河"],["Tibetan Plateau","青藏高原"],["United States","美国"],["Europe","欧洲"]].map(names=>
        <button key={names[0]} onClick={()=>{clear();locate(names[i]);}}>{names[i]}</button>)}</div>}
    </div>
    {!pending(section)&&!results.length&&<div className="nr-empty"><b>{t("No matches in this group","本组暂未找到匹配论文")}</b>
      <p>{section?t("Try an English title term or DOI.","可换用英文题名中的关键词或 DOI。"):t("A result for this specific area and target remains unconfirmed.","该区域和目标的结论待确认，可放宽条件或到线索库继续查找。")}</p><button onClick={clear}>{t("Show all","查看全部")}</button></div>}
    {!pending(section)&&results.slice(now*size,now*size+size).map(w=>{
      const r=w.record,s=r?.study;
      return <article className="nr-paper" key={w.doi}>
        <div className="nr-meta"><strong>{w.author||unknown} · {w.year}</strong><small>{label(w)}</small></div>
        {s&&r?<><h3>{s.region[i]}</h3><p className="nr-target">{topicNames(r)}{s.schemes.length?"  /  "+s.schemes.join(" · "):""}</p>
          <p>{s.finding[i]}</p><p className="nr-scope">{s.scope[i]}</p>
          <details><summary>{t("Design, next test and original title","试验设计、试验启示与原文题名")}</summary><p>{s.design[i]}</p><p>{t("Next test · ","试验启示 · ")}{s.tryIt[i]}</p><p lang="en">{s.title}</p></details>
        </>:<h3 lang="en">{w.title}</h3>}
        <div className="nr-links">{s&&r&&<>
          {r.area.lon!==null&&<a href={site+"#study-map-"+s.id} target={site?"_blank":undefined} rel="noreferrer">{t("View on map","定位研究区")}</a>}
          <a href={site+"#study-"+s.id} target={site?"_blank":undefined} rel="noreferrer">{t("Study and processes","论文与物理过程")}</a>
        </>}
        <a href={"https://doi.org/"+w.doi} target="_blank" rel="noreferrer">DOI · {w.doi}</a>
        {onCollect&&<button disabled={saved?.has(w.doi.toLowerCase())} onClick={()=>onCollect(w)}>{saved?.has(w.doi.toLowerCase())?"已在我的文献库":"核对并收录"}</button>}</div>
      </article>
    })}
    {!pending(section)&&count>1&&<div className="nr-pages"><button disabled={!now} onClick={()=>go(now-1)}>{t("Previous","上一页")}</button>
      <span>{now+1} / {count}</span><button disabled={now+1>=count} onClick={()=>go(now+1)}>{t("Next","下一页")}</button></div>}
    </>}
    <details className="nr-method"><summary>{t("Sources and inclusion criteria","来源与收录口径")} · OpenAlex {data?.checked}</summary>
      <p>{t("We searched ","检索 ")}<a href="https://openalex.org/" target="_blank" rel="noreferrer">OpenAlex</a>
      {t(" for DOI articles citing "," 中引用 ")}<a href="https://doi.org/10.1029/2010JD015139" target="_blank" rel="noreferrer">Niu et al. (2011)</a>
      {t(" or "," 或 ")}<a href="https://doi.org/10.1029/2010JD015140" target="_blank" rel="noreferrer">Yang et al. (2011)</a>
      {t(", plus articles with Noah-MP or NoahMP in titles or abstracts. Records marked retracted are excluded. Coverage is limited by metadata availability."," 且有 DOI 的期刊文章，并补查题名或摘要出现 Noah-MP、NoahMP 的文章。排除已标记撤稿的记录，摘要和引用关系可能收录不全。")}</p>
      <p>{t("The 346 reviewed DOIs form a fixed cohort. Future evaluations may overlap it. Only curated evaluations inform suggestions.","逐篇核查以本批 346 个 DOI 为固定范围。今后进入区域评估的记录可能与本批重叠，计数不可直接相加。区域建议仅使用已核对评估。")}</p>
    </details>
  </section>;
}
