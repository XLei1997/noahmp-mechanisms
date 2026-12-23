import {useEffect, useState} from "react";
import { ArrowRight, ArrowUpRight, Search, MapPin, LocateFixed } from "lucide-react";
import {useTranslation} from "./i18n";
import {areas,studies,feedStatus} from "./atlas-data";
import {goals,searchAtlas} from "./atlas-search";
import type {Study} from "./study-data";
import WorldMap from "./world-map";
import "./atlas.css";

type Props={hash:string;apply:(s:Study,codes:string[])=>void;navigate:(id:string,section:string)=>void};
type Location={id:string;lon:number;lat:number;label:string;items:Study[];count:number};
function locations(results:Study[],i:number){
  const map=new Map<string,Location>();
  function add(s:Study,lon:number,lat:number,label:string){
    const id=lon+","+lat;
    const group=map.get(id)??{id,items:[],lon,lat,label,count:0};
    group.items.push(s);group.count++;
    if(group.count>1)group.label=lon===-99?["United States","美国本土"][i]:lon===104.6?["China","中国"][i]:lon===-115.5?["Western US","美国西部"][i]:label;
    map.set(id,group);
  }
  for(const s of results){
    const {lon,lat}=areas[s.id];
    if(lon===null||lat===null)continue;
    const label=({
      "lei-2025":["Nuxia · Yarlung Tsangpo","雅鲁藏布江 · 奴下"],
      "yang-yarlung-2024":["Lazi · Yarlung Tsangpo","雅鲁藏布江 · 拉孜"],
      "cheng-2026":["Pasoh · Malaysia","马来西亚 · 巴索"]
    } as Record<string,string[]>)[s.id]?.[i]??s.region[i];
    add(s,lon,lat,label);
    if(s.id==="cheng-2026")add(s,-79.855,9.151,["Barro Colorado · Panama","巴拿马 · 巴罗科罗拉多岛"][i]);
  }
  return [...map.values()];
}

const narrow:Record<string,string[]>={
  "lei-2025":["flow","runoff"], "cho-missouri-2026":["runoff","flow"], "hu-tp-2023":["energy"],
  "su-2025":["flood","flow","runoff"],"wang-2026":["lowflow","flow"],"donaire-2025":["energy"]
};
function Result({s,goal,apply,navigate,choose,query}:{s:Study;goal:string;query:string;choose:(id:string)=>void}&Omit<Props,"hash">){
  const {language,t}=useTranslation(),i=language==="zh"?1:0;
  const a=areas[s.id], lei=s.id==="lei-2025",yang=s.id==="yang-yarlung-2024";
  const climate=s.id==="hamitouche-2025"?(/干旱|arid/i.test(query)?["RUN1","0.59",t("arid","干旱区")]:
    /寒冷|cold/i.test(query)?["RUN3","0.79",t("cold","寒冷区")]:
    /暖温|warm temperate/i.test(query)?["RUN3","0.82",t("warm temperate","暖温带")]:
    /赤道|equatorial/i.test(query)?["RUN4","0.86",t("equatorial","赤道区")]:["RUN4","0.89",t("global","全球")]):null;
  const candidate=climate?[climate[0]]:goal&&narrow[s.id]&&!narrow[s.id].includes(goal)?undefined:
    s.id==="hong-han-2014"&&goal==="et"?["RUN3","RAD1","PTP3"]:
    s.id==="hong-han-2014"&&(goal==="runoff"||goal==="flow")?["RUN4","RAD2","PTP2"]:a.candidate;
  const baseline=candidate??s.schemes;
  return <article className="atlas-answer" aria-live="polite">
    <div className="atlas-kicker"><MapPin size={15}/>{s.cite} ({s.year})</div>
    <h2>{lei?t("Yarlung Tsangpo · Nuxia","雅鲁藏布江 · 奴下"):yang?t("Yarlung Tsangpo · Lazi to Nuxia","雅鲁藏布江 · 拉孜至奴下"):s.region[i]}</h2>
    <div className="atlas-advice" data-pick={!!candidate}>
      <b>{candidate?t("Candidates for a local test","建议优先试验"):t("What to test · preferred scheme unconfirmed","试验建议 · 优选组合待确认")}</b>
      {candidate&&<div className="atlas-codes">{lei&&<span>TPHiPr</span>}{candidate.map(code=><span key={code}>{code}</span>)}</div>}
      <p>{climate?t("Highest daily discharge KGE in this study ("+climate[2]+") was "+climate[1]+". Check your basin before adopting this scheme.","论文中"+climate[2]+"汇流后日流量的最高 KGE 为 "+climate[1]+"。用于具体流域前需另行检验。"):
        s.id==="hong-han-2014"&&goal==="et"?t("For monthly ET, test RUN3, RAD1 and PTP3 with BATS snow albedo.","对月蒸散发可先检验 RUN3、RAD1 和 PTP3，配合 BATS 积雪反照率。"):!candidate&&a.candidate?t("The reported preference targets another output. Verify this variable separately.","论文优选针对其他评价目标。当前变量还需单独验证。"):a.advice[i]}</p>
    </div>
    {lei?<div className="atlas-nse"><b>{t("Selected member · monthly NSE","论文优选成员 · 月尺度 NSE")}</b>
      <div>{[[t("Runoff","径流"),"0.94"],[t("ET","蒸散发"),"0.87"],[t("Snowfall","降雪量"),"0.92"]].map(([label,val])=><div key={label}><strong>{val}</strong>{label}</div>)}</div>
      <p>{t("Monthly runoff at four subbasins, 2000–2018. TPHiPr is the precipitation input. This combination needs separate testing for flood peaks and at other gauges.","研究对比了 2000–2018 年四个子流域的月径流。TPHiPr 是降水驱动。洪峰和其他站点的适用性需另行检验。")}</p>
    </div>:<><p className="atlas-fact">{s.finding[i]}</p><p className="atlas-limit">{s.scope[i]}</p></>}
    {climate&&<a className="atlas-discharge" href="#study-climate">{t("Inspect all climate zones","查看分气候区评分")} →</a>}
    {(lei||yang)&&<button type="button" className="atlas-neighbor" onClick={()=>choose(lei?"yang-yarlung-2024":"lei-2025")}>
      {lei?t("Compare with Lazi under CMFD","对照 CMFD 驱动下的拉孜结果"):t("See the Nuxia configuration using TPHiPr","看 TPHiPr 驱动下的奴下方案")} →</button>}
    <div className="atlas-links">
      {baseline.length>0?<button type="button" onClick={()=>apply(s,baseline)}>{candidate?t("Try in the lab","带入方案试验"):t("Explore related schemes","查看关联方案")} <ArrowRight size={14}/></button>:
        s.processes.includes("run")?<button type="button" onClick={()=>navigate("run",s.processes.includes("soil-properties")?"run-parameters":"run-bridge")}>{t("Explore the process","查看过程实验")} →</button>:null}
      <a href={"#study-"+s.id}>{t("Study details","论文详情")}</a>
      <a href={"https://doi.org/"+s.doi} target="_blank" rel="noreferrer">DOI <ArrowUpRight size={13}/></a>
    </div>
    {baseline.length>0&&<small>{t("Only linked schemes load into the separate teaching labs. Forcing and scores stay with the paper.","仅带入对应方案，各教学实验独立运行。论文驱动和评分不会带入。")}</small>}
  </article>;
}
export default function Atlas({hash,apply,navigate}:Props){
  const {language,t}=useTranslation(),i=language==="zh"?1:0;
  const fromHash=hash.startsWith("#study-map-")?hash.slice(11):"lei-2025";
  // An explicit selection (including the same pin twice) requests a fresh fit.
  const [focus,setFocus]=useState(hash.startsWith("#study-map-")?1:0);
  const [choice,setChoice]=useState(fromHash), [pin,setPin]=useState("");
  const [draft,setDraft]=useState(""),[question,setQuestion]=useState(""),[target,setTarget]=useState("");
  useEffect(()=>{setFocus(hash.startsWith("#study-map-")?1:0);setChoice(fromHash);setPin("");setDraft("");setQuestion("");setTarget("");},[hash]);
  const {hits,goal,place,regional}=searchAtlas(studies,areas,question,target);
  const markers=locations(hits,i);
  const marker=markers.find(m=>m.id===pin);
  const list=marker?.items??hits;
  const waiting=choice&&!studies.some(s=>s.id===choice);
  const current=waiting?undefined:list.find(s=>s.id===choice)??list[0];
  const active=marker??(current?markers.find(m=>m.items.includes(current)):undefined);
  const examples=[t("Which schemes for Yarlung Tsangpo runoff?","雅江径流适合哪些方案？"),t("Western US floods","美国西部洪峰"),t("Amazon ET","亚马孙蒸散发")];
  function remember(id:string,fit=true){
    setFocus(n=>(Math.abs(n)+1)*(fit&&id?1:-1));
    history.replaceState(history.state,"",id?"#study-map-"+id:"#study-map");
  }
  function choose(id:string){
    if(!hits.some(s=>s.id===id)){setTarget("");setQuestion("");setDraft("");}
    setPin("");setChoice(id);remember(id);
  }
  function ask(q:string,filter=target){
    setDraft(q);setQuestion(q.trim());setTarget(filter);setPin("");
    const results=searchAtlas(studies,areas,q,filter);
    const id=(!q&&!filter?"lei-2025":results.hits[0]?.id)??"";
    setChoice(id);remember(id,!!q.trim()||!!filter);
    if(window.innerWidth<=760&&q.trim())requestAnimationFrame(()=>document.querySelector(".atlas-body")?.scrollIntoView({block:"start"}));
  }
  function locate(id:string){
    const group=markers.find(m=>m.id===id);
    if(!group)return;
    const match=group.items.find(s=>s.id===current?.id)??group.items[0];
    setPin(id);setChoice(match.id);remember(match.id);
  }
  const extra=hits.filter(s=>areas[s.id].lon===null);
  return <div className="atlas">
    <form className="atlas-search" onSubmit={e=>{e.preventDefault();ask(draft)}}>
      <label><Search size={19}/><input aria-label={t("Region or question","输入地区或问题")} type="search" value={draft} maxLength={180}
        placeholder={t("Where are you modelling, and which variable?","想在哪个区域模拟什么？例如，雅江月径流用什么方案？")}
        onChange={e=>{setDraft(e.target.value);if(!e.target.value)ask("");}}/></label>
      <select aria-label={t("Evaluation target","评价目标")} value={target} onChange={e=>ask(draft,e.target.value)}>
        <option value="">{t("Detect from question","从问题识别变量")}</option>
        {Object.entries(goals).map(([id,names])=><option key={id} value={id}>{names[i]}</option>)}
      </select>
      <button type="submit">{t("Find evidence","查找依据")} <ArrowRight size={16}/></button>
    </form>
    <div className="atlas-examples">{examples.map(q=><button key={q} onClick={()=>ask(q,"")}>{q}</button>)}
      <button className="atlas-reset" onClick={()=>ask("","")}><LocateFixed size={14}/>{t("All regions","全部区域")}</button>
    </div>
    <div className="atlas-body">
      <div className="atlas-left">
        <WorldMap study={current} focus={focus} markers={markers} active={active?.id??""} onSelect={locate}>
          {active&&active.count>1&&<label className="wm-picker">
            <span>{active.count}{t(" papers here"," 篇同位置论文")}</span>
            <select value={current?.id} onChange={event=>{const id=event.target.value;setChoice(id);remember(id);}}>
              {active.items.map(s=><option key={s.id} value={s.id}>{s.cite} ({s.year}) · {s.region[i]}</option>)}
            </select>
          </label>}
        </WorldMap>
        <div className="atlas-matches">
          <strong>{marker?marker.label:goal?goals[goal][i]:t("Published studies","已发表研究")} · {list.length} {t("papers","篇")}</strong>
          {pin&&<button onClick={()=>setPin("")}>{t("All matches","返回全部结果")}</button>}
          {!pin&&extra.map(s=><button key={s.id} onClick={()=>choose(s.id)}>{s.region[i]} →</button>)}
        </div>
        {list.length>0&&<div className="atlas-list">{list.map(s=><button key={s.id} aria-pressed={current?.id===s.id}
          onClick={()=>{setChoice(s.id);remember(s.id);}}>
          <span>{s.region[i]}</span><small>{s.cite} · {s.year}</small></button>)}</div>}
      </div>
      {waiting?<article className="atlas-answer" role="status">{feedStatus==="loading"?t("Loading study…","正在读取论文…"):t("Study unavailable. Try All regions.","论文暂不可用，请选择全部区域。")}</article>:current?<Result s={current} query={question} goal={goal} choose={choose} apply={apply} navigate={navigate}/>:
        <article className="atlas-answer atlas-none" role="status">
          <h2>{t("Preferred configuration unconfirmed","适用方案待确认")}</h2>
          <p>{place?t("The region has studies, but no matching evidence for this target or scheme.","该地区有研究，当前变量或方案还没有对应证据。")+(goal==="flood"?t(" A monthly score cannot establish flood peak skill.","月尺度评分无法验证单场洪峰。"):""):
            t("No matching region or question in this collection. Try a basin name or choose a point. Nearby results may not transfer.","当前库中未找到匹配地区或问题。可改用流域名称或点击地图，邻近地区的结果需另行验证。")}</p>
          {regional.length>0&&place&&<div>{regional.map(s=><a key={s.id} href={"#study-"+s.id}>{s.cite} ({s.year}) · {s.region[i]} →</a>)}</div>}
          <button onClick={()=>ask("","")}>{t("Show all regions","查看所有区域")}</button>
        </article>}
    </div>
    <p className="atlas-method">{t("Answers use place names, process terms and scheme IDs in this curated collection. Check the study area and validation target before transferring a configuration. Entries without a representative location appear in the list only.","问答按已收录论文中的地名、变量和方案编号匹配。请核对论文的研究区域和评价目标，再决定是否移用。没有单一代表位置的研究只列入清单。")}</p>
  </div>;
}
