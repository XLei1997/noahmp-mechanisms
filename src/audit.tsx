import {Climate} from "./climate";
"use client";
import {useEffect,useMemo,useRef,useState,type ComponentType} from "react";
import {ChevronDown,Download,Globe2,MapPin,Search} from "lucide-react";
import {csvText,type Item,type Pair} from "./radar-data";
import snapshot from "./audit.json";
import "./audit.css";

const codes=["RUN","RAD","PTP","SFR"] as const;
type Code=typeof codes[number];
const names={RUN:["Runoff","径流与地下水"],RAD:["Canopy radiation","冠层辐射"],PTP:["Precipitation phase","雨雪划分"],SFR:["Soil surface resistance","土壤表面阻力"]};
const kinds={run:["Model simulations","实际模拟"],product:["Existing outputs / data","复用输出或数据"],other:["Other uses","其他用途"],unclear:["Unconfirmed","待确认"]};
const levels={full:["Methods or results checked","已查正文相关段落"],abstract:["Abstract","摘要"],title:["Bibliography only","仅题录"]};
const roles={c:["Compared","参与比较"],f:["Used","采用"],l:["Listed only","仅列举"]};
type Role=keyof typeof roles;
type Translated=[string|null,string|null];
export type AuditRow={
  n:number;doi:string;title:string;year:number;author:string;kind:keyof typeof kinds;level:keyof typeof levels;
  region:Pair;lon:number|null;lat:number|null;metric:Translated;finding:Translated;scheme:Translated;
  options:Partial<Record<Code,[Role,string|null]>>;locator:string;source:string;
};
export type CollectItem=Item & {review?:AuditRow};
export type MapProps={rows:AuditRow[];current?:AuditRow;onSelect:(n:number)=>void};
export const papers=snapshot as unknown as AuditRow[];
const norm=(s:string)=>s.normalize("NFKD").replace(/[\u0300-\u036f\s‐‑–—_\-]+/g,"").toLowerCase();
const publicSite="https://xlei1997.github.io/noahmp-mechanisms/";
const link=(n:number,zh:boolean)=>publicSite+"?lang="+(zh?"zh":"en")+"#study-audit-"+n;
const yearList=Array.from(new Set(papers.map(r=>r.year))).sort((a,b)=>b-a);
const textIndex=new Map(papers.map(r=>[r.n,norm([r.author,r.title,r.doi,r.year,...r.region,...r.metric,...r.finding,...r.scheme,
  ...codes.flatMap(k=>r.options[k]?[k,...names[k],r.options[k]?.[1],...(r.options[k]?.[1]?.split(" / ").map(v=>k+v)??[])]:[])].join("|"))]));
const termsZh:Record<string,string>={
  "Modified two-stream":"修正双流","Vegetated two-stream":"植被部分双流","Whole-grid two-stream":"全格双流","3D two-stream":"三维双流",
  "Two-stream with gaps":"含空隙双流","3D canopy":"三维冠层","Whole grid":"全格双流","Modified":"修正双流","Vegetated":"植被部分双流",
  "Microphysics":"微物理","Wet bulb":"湿球温度","No gaps":"无空隙","Free drainage":"自由排水","Original Noah":"原 Noah",
  "equilibrium water table":"平衡水位","equilibrium":"平衡水位","Snow / bare":"积雪 / 无雪","discharge":"地下水排泄","lateral flow":"侧向流","Tile":"分块","GW":"地下水"
};
function local(v:string){return Object.entries(termsZh).reduce((s,[en,zh])=>s.replaceAll(en,zh),v)}
const num=(n:number)=>String(n).padStart(3,"0");
const rowsPerPage=6;
type Props={zh:boolean;initialQuery:string;initialId?:number;openMap?:boolean;MapView?:ComponentType<MapProps>;saved?:Set<string>;onCollect?:(x:CollectItem)=>void};
export default function Audit({zh,initialQuery,initialId,openMap,MapView,saved,onCollect}:Props){
  const i=zh?1:0,t=(en:string,cn:string)=>zh?cn:en,unknown=t("Unconfirmed","待确认");
  const [kind,setKind]=useState(""),[text,setText]=useState(initialQuery),[year,setYear]=useState("");
  const [code,setCode]=useState(""),[role,setRole]=useState(""),[level,setLevel]=useState("");
  const [show,toggle]=useState(!!openMap),[active,pick]=useState(initialId),[page,turn]=useState(0);
  const map=useRef<HTMLDivElement>(null),list=useRef<HTMLDivElement>(null);
  useEffect(()=>{setText(initialQuery)},[initialQuery]);
  useEffect(()=>{pick(initialId);toggle(!!openMap);turn(0)},[openMap,initialId]);
  function resetSelection(){
    pick(undefined);turn(0);
    if(MapView&&location.hash.startsWith("#study-audit-"))history.replaceState(history.state,"",show?"#study-audit":"#study-radar");
  }
  function reset(){resetSelection();setKind("");setYear("");setText("");setCode("");setRole("");setLevel("")}
  function select(n:number,fromList=false){
    pick(n);turn(0);
    if(MapView){
      history.replaceState(history.state,"","#study-audit-"+n+(location.hash.includes("?kg=1")?"?kg=1":""));
      if(fromList){toggle(true);requestAnimationFrame(()=>map.current?.scrollIntoView({block:"start"}))}
    }
  }
  const results=useMemo(()=>{
    const terms=text.trim().replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,"").split(/\s+/).filter(Boolean);
    return papers.filter(r=>{
      if((kind&&r.kind!==kind)||(year&&String(r.year)!==year)||(level&&r.level!==level))return false;
      const matches=(k:Code)=>{const o=r.options[k];return !!o&&(!role||role==="known"&&o[0]!=="l"&&!!o[1]||o[0]===role)};
      if(code==="all"? !codes.every(k=>r.options[k]?.[0]!=="l"&&!!r.options[k]?.[1]&&(!role||role==="known"||matches(k))) :
        (code||role)&&!codes.some(k=>(!code||code===k)&&matches(k)))return false;
      return terms.every(q=>/^#\d+$/.test(q)?Number(q.slice(1))===r.n:textIndex.get(r.n)?.includes(norm(q)));
    });
  },[text,kind,year,code,level,role]);
  const selected=results.find(r=>r.n===active);
  const display=selected?[selected,...results.filter(r=>r!==selected)]:results;
  const pages=Math.ceil(display.length/rowsPerPage),now=Math.min(page,Math.max(pages-1,0));
  const go=(n:number)=>{turn(n);list.current?.scrollIntoView({block:"start"})};
  const pinCount=results.filter(r=>r.lon!==null).length;
  const option=(r:AuditRow,k:Code)=>{
    const v=r.options[k];
    return v?roles[v[0]][i]+" · "+(v[1]?(zh?local(v[1]):v[1]):unknown):unknown;
  };
  function download(){
    const head=zh?["序号","使用情况","核查依据","原文位置","年份","作者或首作者","题名","DOI","研究区","评价指标或变量","结果与适用范围",...codes,"组合与说明","原始来源","代表点状态","记录链接"]:
      ["ID","Use","Evidence","Source location (original notes)","Year","Author or first author","Title","DOI","Study area","Metrics or variables","Finding and scope",...codes,"Configuration notes","Source","Map status","Record"];
    const records=results.map(r=>[r.n,kinds[r.kind][i],levels[r.level][i],r.locator,r.year,r.author||unknown,r.title,r.doi,r.region[i]||unknown,
      r.metric[i]||unknown,r.finding[i]||unknown,...codes.map(k=>option(r,k)),r.scheme[i]||unknown,r.source,r.lon===null?unknown:t("Approximate location","研究区示意点"),link(r.n,zh)]);
    const url=URL.createObjectURL(new Blob([csvText([head,...records])],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download="Noah-MP-"+t("review","文献逐篇核查")+"-"+results.length+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
  }
  function field(label:string,value:string,setter:(value:string)=>void,options:string[][]){
    return <label><select aria-label={label} value={value} onChange={e=>{setter(e.target.value);resetSelection()}}>
      <option value="">{label}</option>{options.map(([v,s])=><option value={v} key={v}>{s}</option>)}
    </select><ChevronDown size={15}/></label>
  }
  return <div className="audit">
    <div className="au-kinds">{[["",t("All","全部")],...Object.entries(kinds).map(([k,v])=>[k,v[i]])].map(([k,s])=>
      <button key={k} aria-pressed={kind===k} onClick={()=>{setKind(k);resetSelection()}}>{s}<b>{papers.filter(r=>!k||r.kind===k).length}</b></button>)}</div>
    <div className="nr-filters">
      <label className="nr-key"><Search size={16}/><input type="search" value={text} aria-label={t("Search reviewed sources","检索核查记录")}
        placeholder={t("Basin, metric, DOI or #166","区域、指标、DOI 或 #166")} onChange={e=>{setText(e.target.value);resetSelection()}}/></label>
      {field(t("Process","物理过程"),code,v=>{setCode(v);if(v==="all")setRole("")},[...codes.map(k=>[k,k+" · "+names[k][i]]),["all",t("All four identified","四项均有取值")]])}
      {code!=="all"&&field(t("Role","方案用途"),role,setRole,[["known",t("Identified in runs","已核到取值")],...Object.entries(roles).map(([k,v])=>[k,v[i]])])}
      {field(t("Evidence","核查依据"),level,setLevel,Object.entries(levels).map(([k,v])=>[k,v[i]]))}
      {field(t("Year","出版年份"),year,setYear,yearList.map(y=>[String(y),String(y)]))}
      <button onClick={reset}>{t("Reset","清空")}</button>
    </div>
    <div className="nr-line">
      <span role="status">{t(results.length+" records · "+pinCount+" mapped",results.length+" 条记录 · "+pinCount+" 条可定位")}</span>
      <div>{MapView?<button aria-expanded={show} onClick={()=>toggle(!show)}><Globe2 size={16}/>{show?t("Hide map","收起地图"):t("Show map","展开地图")}</button>:
        <a href={publicSite+"?lang=zh#study-audit"} target="_blank" rel="noreferrer">打开文献地图 ↗</a>}
        <button onClick={download} disabled={!results.length}><Download size={15}/>{t("Export selection","导出筛选结果")} CSV</button></div>
    </div>
    {show&&selected&&MapView&&<div className="au-current"><span>#{num(selected.n)} · {selected.region[i]||unknown} · {selected.author} ({selected.year})</span><button onClick={()=>go(0)}>{t("Read finding ↓","查看结论 ↓")}</button></div>}
    <div ref={map} className="au-map">{MapView&&show&&<MapView rows={results} current={selected} onSelect={n=>select(n)}/>}</div>
    <div ref={list} className="au-list">
      {!results.length&&<div className="nr-empty">{t("No matches. Try a wider search.","没有符合这些条件的记录，可放宽筛选。")} <button onClick={reset}>{t("Show all","查看全部")}</button></div>}
      {display.slice(now*rowsPerPage,(now+1)*rowsPerPage).map(r=><article key={r.n} className="nr-paper" data-selected={selected===r}>
        <div className="nr-meta"><strong>#{num(r.n)} · {r.author||unknown} · {r.year}</strong><small>{kinds[r.kind][i]} · {levels[r.level][i]}</small></div>
        <h3>{r.region[i]||t("Study area unconfirmed","研究区待确认")}</h3>
        <Climate id={"audit-"+r.n} doi={"https://doi.org/"+r.doi}/>
        <p className="nr-target">{r.metric[i]||unknown}</p>
        <p>{r.finding[i]||unknown}</p>
        {Object.keys(r.options).length?<div className="au-codes">{codes.map(k=><div key={k} data-known={!!r.options[k]} title={names[k][i]}>
          <b>{k}</b> {option(r,k)}</div>)}</div>:<p className="nr-scope">RUN · RAD · PTP · SFR　{unknown}</p>}
        {r.scheme[i]&&<p className="nr-scope">{r.scheme[i]}</p>}
        <p className="au-title">{r.title}</p>
        <div className="nr-links">
          <a href={"https://doi.org/"+r.doi} target="_blank" rel="noreferrer">DOI · {r.doi}</a>
          <a href={r.source} target="_blank" rel="noreferrer">{zh?r.locator:t("Source","来源")} ↗</a>
          {MapView&&r.lon!==null?<button onClick={()=>select(r.n,true)}><MapPin size={15}/>{t("Locate","地图定位")}</button>:
            <a href={link(r.n,zh)} target="_blank" rel="noreferrer">{r.lon===null?t("Record link","记录链接"):"地图定位"} ↗</a>}
          {MapView&&r.lon!==null&&<a href={link(r.n,zh)} target="_blank" rel="noreferrer">{t("Record link","记录链接")}</a>}
          {onCollect&&<button disabled={saved?.has(r.doi.toLowerCase())} onClick={()=>onCollect({...r,mask:0,review:r})}>{saved?.has(r.doi.toLowerCase())?"已在我的文献库":"核对并收录"}</button>}
        </div>
      </article>)}
    </div>
    {pages>1&&<div className="nr-pages"><button disabled={!now} onClick={()=>go(now-1)}>{t("Previous","上一页")}</button><span>{now+1} / {pages}</span><button disabled={now+1>=pages} onClick={()=>go(now+1)}>{t("Next","下一页")}</button></div>}
  </div>;
}
