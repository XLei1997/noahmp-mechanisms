import {useEffect,useRef,useState,useId} from "react";
import { ArrowRight, ArrowUpRight, Search, MapPin, LocateFixed } from "lucide-react";
import {useTranslation} from "./i18n";
import {areas,studies,feedStatus} from "./atlas-data";
import {goals,searchAtlas} from "./atlas-search";
import type {Study} from "./study-data";
import {atlasHash,readAtlasHash} from "./atlas-link";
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
  return <article tabIndex={-1} className="atlas-answer" aria-live="polite">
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
    {climate&&<a className="atlas-discharge" href="#study-climate?chart=1">{t("Inspect all climate zones","查看分气候区评分")} →</a>}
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
  const initial=readAtlasHash(hash);
  const initialTarget=Object.hasOwn(goals,initial.target)?initial.target:"";
  const searched=!!(initial.question||initialTarget);
  const [focus,setFocus]=useState(searched||hash.startsWith("#study-map-")?1:0);
  const [choice,setChoice]=useState(initial.id), [pin,setPin]=useState("");
  const [draft,setDraft]=useState(initial.question),[question,setQuestion]=useState(initial.question),[target,setTarget]=useState(initialTarget);
  const root=useRef<HTMLDivElement>(null),field=useRef<HTMLInputElement>(null),composing=useRef(false);
  const uid=useId();
  const [open,setOpen]=useState(false),[option,setOption]=useState(-1);
  const [jump,setJump]=useState(searched?1:0);
  const suggestions=open&&draft.trim()?searchAtlas(studies,areas,draft.trim(),target).hits.slice(0,5):[];
  const expanded=suggestions.length>0;
  const filtered=!!(question||target);
  const {hits,goal,place,regional}=searchAtlas(studies,areas,question,target);
  const markers=locations(hits,i);
  const marker=markers.find(m=>m.id===pin);
  const list=marker?.items??hits;
  const waiting=choice&&!studies.some(s=>s.id===choice);
  const current=waiting?undefined:list.find(s=>s.id===choice)??list[0];
  const active=marker??(current?markers.find(m=>m.items.includes(current)):undefined);
  const examples=[t("Which schemes for Yarlung Tsangpo runoff?","雅江径流适合哪些方案？"),t("Western US floods","美国西部洪峰"),t("Amazon ET","亚马孙蒸散发")];
  // Wait for layout before moving to the answer, never scroll while typing.
  useEffect(()=>{
    if(!jump)return;
    const frame=requestAnimationFrame(()=>{
      const result=root.current?.querySelector<HTMLElement>(".atlas-summary, .atlas-answer");
      result?.focus({preventScroll:true});
      result?.scrollIntoView({block:"start"});
    });
    return ()=>cancelAnimationFrame(frame);
  },[jump]);
  function closeMenu(){setOpen(false);setOption(-1);}
  function remember(id:string,fit=true,q=question,filter=target){
    setFocus(n=>(Math.abs(n)+1)*(fit&&id?1:-1));
    const next=atlasHash(id,q,filter);
    const climate=new URLSearchParams(location.hash.split("?")[1]).get("kg")==="1";
    history.replaceState(history.state,"",next+(climate?(next.includes("?")?"&":"?")+"kg=1":""));
  }
  function choose(id:string){
    const keep=hits.some(s=>s.id===id);
    if(!keep){setTarget("");setQuestion("");setDraft("");}
    setPin("");setChoice(id);remember(id,true,keep?question:"",keep?target:"");
    setJump(n=>n+1);
  }
  function ask(input:string,filter=target,selected="",scroll=true){
    const q=input.trim();
    closeMenu();
    setDraft(q);setQuestion(q);setTarget(filter);setPin("");
    const results=searchAtlas(studies,areas,q,filter);
    const id=!q&&!filter?"":results.hits.find(s=>s.id===selected)?.id??results.hits[0]?.id??"";
    setChoice(id||(!q&&!filter?"lei-2025":""));remember(id,!!q||!!filter,q,filter);
    if(scroll&&(q||filter)){
      field.current?.blur();
      setJump(n=>n+1);
    }
  }
  function locate(id:string){
    const group=markers.find(m=>m.id===id);
    if(!group)return;
    const match=group.items.find(s=>s.id===current?.id)??group.items[0];
    setPin(id);setChoice(match.id);remember(match.id);
  }
  const extra=hits.filter(s=>areas[s.id].lon===null);
  return <div className="atlas" ref={root} data-filtered={filtered}>
    <form className="atlas-search" onSubmit={e=>{
      e.preventDefault();
      if(!composing.current)ask(draft,target,suggestions[option]?.id);
    }}>
      <div className="atlas-field" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))closeMenu();}}>
        <label><Search size={19}/><input ref={field} aria-label={t("Region or question","输入地区或问题")} type="search" value={draft} maxLength={180}
          autoComplete="off" enterKeyHint="search" role="combobox" aria-expanded={expanded} aria-autocomplete="list"
          aria-controls={expanded?uid:undefined} aria-activedescendant={suggestions[option]?uid+"-"+option:undefined}
          placeholder={t("Ask about a place and a variable, e.g. Amazon ET","输入区域和变量，例如雅江月径流用什么方案？")}
          onCompositionStart={()=>{composing.current=true;}} onCompositionEnd={()=>{composing.current=false;}}
          onKeyDown={e=>{
            if(composing.current||e.nativeEvent.isComposing||e.keyCode===229)return;
            if(e.key==="Escape"&&open){e.preventDefault();closeMenu();}
            if((e.key==="ArrowDown"||e.key==="ArrowUp")&&draft.trim()){
              e.preventDefault();setOpen(true);
              if(expanded)setOption(k=>e.key==="ArrowDown"?(k+1)%suggestions.length:k<=0?suggestions.length-1:k-1);
            }
          }}
          onChange={e=>{const value=e.currentTarget.value;setDraft(value);setOpen(true);setOption(-1);if(!value)ask("",target,"",false);}}/></label>
        {expanded&&<div className="atlas-suggestions" id={uid} role="listbox" aria-label={t("Matching studies","匹配论文")}>
          {suggestions.map((s,k)=><button key={s.id} id={uid+"-"+k} type="button" role="option" aria-selected={k===option} tabIndex={-1}
            onMouseDown={e=>e.preventDefault()} onClick={()=>ask(draft,target,s.id)}>
            <MapPin size={15}/><span>{s.region[i]} <small>{s.cite} · {s.year}</small></span><ArrowRight size={15}/>
          </button>)}
        </div>}
      </div>
      <select aria-label={t("Evaluation target","评价目标")} value={target} onChange={e=>ask(draft,e.target.value)}>
        <option value="">{t("Detect from question","从问题识别变量")}</option>
        {Object.entries(goals).map(([id,names])=><option key={id} value={id}>{names[i]}</option>)}
      </select>
      <button type="submit">{t("Find studies","搜索并定位")} <ArrowRight size={16}/></button>
    </form>
    <p className="atlas-more"><a href="#study-audit">{t("Explore the map of 346 reviewed records →","浏览 346 条逐篇核查记录的研究区地图 →")}</a></p>
    <div className="atlas-examples">{examples.map(q=><button key={q} onClick={()=>ask(q,"")}>{q}</button>)}
      <button className="atlas-reset" onClick={()=>ask("","")}><LocateFixed size={14}/>{t("All regions","全部区域")}</button>
    </div>
    {filtered&&<div className="atlas-summary" tabIndex={-1} role="status">
      <strong>{waiting?t("Checking study","正在核对论文"):hits.length?t(hits.length+" matching "+(hits.length===1?"study":"studies"),"找到 "+hits.length+" 篇研究"):t("No matching evidence","暂无匹配证据")}</strong>
      <span>{[question,target?goals[target][i]:""].filter(Boolean).join(" · ")}</span>
      {active&&<button className="atlas-map-jump" onClick={()=>root.current?.querySelector(".wm-map")?.scrollIntoView({block:"start"})}>{t("See map","查看地图")}</button>}
      <button onClick={()=>{field.current?.focus({preventScroll:true});field.current?.select();field.current?.scrollIntoView({block:"center"});}}>{t("Edit search","修改搜索")}</button>
    </div>}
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
          onClick={()=>choose(s.id)}>
          <span>{s.region[i]}</span><small>{s.cite} · {s.year}</small></button>)}</div>}
      </div>
      {waiting?<article className="atlas-answer" role="status">{feedStatus==="loading"?t("Loading study…","正在读取论文…"):t("Study unavailable. Try All regions.","论文暂不可用，请选择全部区域。")}</article>:current?<Result s={current} query={question} goal={goal} choose={choose} apply={apply} navigate={navigate}/>:
        <article className="atlas-answer atlas-none" role="status">
          <h2>{t("Preferred configuration unconfirmed","适用方案待确认")}</h2>
          <p>{place?t("The region has studies, but no matching evidence for this target or scheme.","该地区有研究，当前变量或方案还没有对应证据。")+(goal==="flood"?t(" A monthly score cannot establish flood peak skill.","月尺度评分无法验证单场洪峰。"):""):
            t("No matching region or question in this collection. Try a basin name or choose a point. Nearby results may not transfer.","当前库中未找到匹配地区或问题。可改用流域名称或点击地图，邻近地区的结果需另行验证。")}</p>
          {place&&regional.length>0&&<div>
            <p><b>{t("Other evaluations here · Open on the map","同一地区的其他评估 · 点击查看地图")}</b></p>
            {regional.map(s=><a key={s.id} href={atlasHash(s.id)}>{s.cite} ({s.year}) · {s.region[i]} →</a>)}
          </div>}
          <button onClick={()=>ask("","")}>{t("Show all regions","查看所有区域")}</button>
        </article>}
    </div>
    <p className="atlas-method">{t("Search this collection by place, variable, scheme, paper title, author and year, or DOI. Check the study area and validation target before transferring a configuration. Entries without a representative location appear in the list only.","可用地名、变量、方案编号、论文题名、作者和年份或 DOI 检索已收录论文。请核对论文的研究区域和评价目标，再决定是否移用。没有单一代表位置的研究只列入清单。")}</p>
  </div>;
}
