import { ArrowRight, BookOpen, ChevronRight, ChevronLeft, CircleCheck, CircleDashed, Clock3, Pause, Play, X, Compass, CloudRain, ChartNoAxesCombined, MapPinned, Map, Layers, SlidersHorizontal, Globe2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "./i18n";
import { activeLesson, lessons, type LessonKey } from "./lessons";
import { simulateRunoff, scenarios } from "./runoff";
import { drawTerrain, defaultCamera } from "./terrain";
import { useCanvasAnimation } from "./canvas-animation";
import { IntroVideo } from "./intro-video";
import { version, releaseUrl } from "./model-baseline";
import { Finder } from "./finder";
import { catalogCore } from "./catalog-core";
import { catalogOptions } from "./catalog-options";
import { processTitle } from "./catalog-zh";
import { observedEvents } from "./observed-events";

const keys=Object.keys(lessons) as LessonKey[];
const catalog=[...catalogOptions,...catalogCore];
const interactive=catalog.filter(entry=>entry.demo).sort((a,b)=>Number(b.demo==="run")-Number(a.demo==="run"));
const guideUrl=(language:string,id:LessonKey)=>"./?lang="+language+"&event=demo&lesson="+id+"#"+lessons[id].hash;
const research=[
  {href:"#study-climate",Icon:Globe2,label:["Regional evidence","分区评估"]},
  {href:"#study-climate?target=all&origin=geo",Icon:Layers,label:["Köppen zones","柯本气候分区"]},
  {href:"#study-sensitivity",Icon:SlidersHorizontal,label:["Process sensitivity","过程敏感性"]},
  {href:"#study-audit",Icon:Map,label:["Study map","文献地图"]},
] as const;

function ValleyPreview(){
  const {t}=useTranslation();
  const [paused,setPaused]=useState(false);
  const [watching,setWatching]=useState(false);
  const frame=useMemo(()=>simulateRunoff({...scenarios[0],boundary:"closed"},"RUN6")[15],[]);
  const ref=useCanvasAnimation((ctx,w,h,time)=>drawTerrain(ctx,w,h,{camera:defaultCamera,frame,focus:null,playing:true,arrows:false,onRotate:()=>{},clock:{phase:0,lastAdvance:0},label:""},time),!paused&&!watching);
  return <>
    <IntroVideo open={watching} setOpen={setWatching}/>
    <div className="intro-preview">
      <canvas ref={ref} aria-label={t("A cutaway of rain and runoff in the VIC teaching example","降雨与径流的土柱剖面示意，采用 VIC 教学算例")}/>
      <button type="button" onClick={()=>setPaused(!paused)} aria-label={paused?t("Play preview","播放预览"):t("Pause preview","暂停预览")}>
        {paused?<Play size={15}/>:<Pause size={15}/>}</button>
    </div>
  </>;
}

function Directory(){
  const {language,t}=useTranslation();
  const prefix="./?lang="+language;
  const lab=(id:string)=>prefix+"&process="+id+"&event=demo#process-lab";
  return <section className="directory" id="features" aria-labelledby="features-title" tabIndex={-1}>
    <div className="entry-heading"><h2 id="features-title">{t("Features & progress","功能与进度")}</h2>
      <a href="#process-catalog"><BookOpen size={16}/>{t("Process guide","浏览物理过程")} <ArrowRight size={15}/></a>
    </div>
    <div className="directory-sheet">
      <div className="directory-line">
        <strong><CircleCheck size={17}/>{t("Available","已上线")}</strong>
        <div>
          <details>
            <summary><b>{t("Interactive experiments","交互实验")}</b>
              <span>{t(interactive.length+" processes with demos and "+catalog.length+" process guides",interactive.length+" 个过程可动手实验，"+catalog.length+" 个条目可查原理")}</span><ChevronRight size={17}/></summary>
            <div className="directory-links">
              {interactive.map(entry=><a key={entry.id} href={lab(entry.id)}>{processTitle(entry,language)}</a>)}
              <a href="#process-catalog">{t("All process guides","全部原理说明")} →</a>
            </div>
          </details>
          <details>
            <summary><b>{t("Guided experiments","入门练习")}</b><span>{t("Follow a storm, compare soil settings or trace plant water use","从追踪雨水去向，到理解土壤水分如何影响植物蒸腾")}</span><ChevronRight size={17}/></summary>
            <div className="directory-links">{keys.map(key=><a key={key} data-lesson={key} href={guideUrl(language,key)}>{t(lessons[key].heading[0],lessons[key].heading[1])}</a>)}</div>
          </details>
          <details>
            <summary><b>{t("Runoff comparisons","径流对比与导出")}</b>
              <span>{t(observedEvents.length+" observed rainfall records, custom CSV, charts, reports and share links",observedEvents.length+" 组实测降雨，支持导入 CSV、分享试验和导出图表与报告")}</span><ChevronRight size={17}/></summary>
            <div className="directory-links">
              <a href="#run-source">{t("Teaching model vs Noah-MP","教学模型与源码对照")}</a>
              <a href="#run-calculation">{t("Live runoff equations","径流公式联动")}</a>
              <a href="#run-results">{t("Curves & balance","过程线与水量平衡")}</a>
              <a href="#run-principles">{t("Flow paths","产流分解")}</a>
              <a href="#run-cross-events">{t("Compare events · PDF","跨事件对比与 PDF 报告")}</a>
              <a href="#run-factors">{t("Schemes × parameters","方案与参数交叉试验")}</a>
              <a href="#run-parameters">{t("Single parameter","单参数调节")}</a>
              <a href="#run-bridge">{t("Runoff & transpiration","径流与蒸腾联动")}</a>
              <a href="#run-routines">{t("Fortran samples","源码算例")}</a>
            </div>
          </details>
          <details>
            <summary><b>{t("Published evaluations","文献评估")}</b><span>{t("Find studies by region, variable or scheme and check the evidence.","按区域、变量或方案查论文，追溯结论依据。")}</span><ChevronRight size={17}/></summary>
            <div className="directory-links">
              <a href="#study-map">{t("Map & questions","地图与问答")}</a>
              {research.map(({href,label})=><a key={href} href={href}>{t(label[0],label[1])}</a>)}
              <a href="#study-index">{t("Study index","论文索引")}</a>
              <a href="#study-radar">{t("Literature radar","文献雷达")}</a>
              <a href="#study-updates">{t("Literature updates","文献更新")}</a>
            </div>
          </details>
        </div>
      </div>
      <div className="directory-line expanding">
        <strong><Clock3 size={17}/>{t("In development","开发中")}</strong>
        <div><b>{t("Regional coverage","区域与方案匹配")}</b>
          <p>{t("We are extending the links between published studies, locations and schemes. Where a paper does not support a choice, the preferred scheme remains unconfirmed.","地图和问答已上线，正在扩充区域和方案覆盖。依据不足的结论标为「待确认」。")} <a href="#study-updates">{t("Update log","看更新记录")} →</a></p>
        </div>
      </div>
      <div className="directory-line unavailable">
        <strong><CircleDashed size={17}/>{t("Unavailable","暂未提供")}</strong>
        <div><b>{t("Full model runs","完整模式模拟")}</b>
          <p>{t("The site offers teaching models and precomputed Fortran examples. Full regional runs and automatic local calibration are unavailable.","本站使用教学模型和预先计算的 Fortran 算例，暂不支持在线运行完整区域模式或自动率定参数。")}</p>
        </div>
      </div>
    </div>
  </section>;
}

export function Start(){
  const {language,t}=useTranslation();
  const paths=[
    {key:"runoff",href:guideUrl(language,"runoff"),Icon:CloudRain,label:t("Start here","新手入门"),
      title:t("Where does rain go?","雨水落地后去了哪里？"),text:t("Follow one storm step by step to see infiltration and runoff.","跟着引导看一场雨如何入渗、产流。")},
    {key:"params",href:guideUrl(language,"params"),Icon:ChartNoAxesCombined,label:t("Compare","方案对比"),
      title:t("Change a scheme or a parameter?","换方案还是调参数？"),text:t("Test three schemes and four soil settings with the same storm.","用同一场雨比较 3 个方案和 4 组土壤参数。")},
    {key:"map",href:"#study-map",Icon:MapPinned,label:t("Regional Q&A","区域问答"),
      title:t("What works in my basin?","我的流域适合试哪些方案？"),text:t("Look up a place and a variable to check the published evidence.","选地区和变量，查已有研究和适用条件。")},
  ];
  return <div className="landing">
    <section className="intro-banner">
      <div className="intro-copy">
        <div className="intro-author">{t("Created by","独立教学网站 ·")} <a href="https://github.com/XLei1997" target="_blank" rel="noreferrer">{t("Xiangyong Lei","雷享勇 设计与维护")} ↗</a></div>
        <h1>{t("Noah-MP Process Lab","Noah-MP 物理过程实验室")}</h1>
        <p>{t("Explore how Noah-MP models water and energy on land. Try simplified experiments or look up published results for your region.","用简化实验理解 Noah-MP 如何模拟陆地水分和能量变化，按研究区查阅已发表的评估结果。")}</p>
        <Finder/>
      </div>
      <ValleyPreview/>
    </section>
    <section className="paths">
      <div className="entry-heading"><h2>{t("What would you like to do?","你想先做什么？")}</h2>
        <a href="#features">{t("All features & status","全部功能与进度")} <ArrowRight size={15}/></a></div>
      <div className="launch-grid">
        {paths.map(({Icon,key,label,href,title,text})=><a key={key} data-id={key} href={href}>
          <div><span><Icon size={21}/></span><strong>{label}</strong><ArrowRight size={18}/></div>
          <h3>{title}</h3><p>{text}</p>
        </a>)}
      </div>
      <nav className="entry-research" aria-label={t("Research tools","研究工具")}>
        {research.map(({href,Icon,label})=><a key={href} href={href}><Icon size={17}/>{t(label[0],label[1])}<ChevronRight size={15}/></a>)}
      </nav>
    </section>
    <Directory/>
    <p className="landing-meta">{t("Built by Xiangyong Lei with Codex. Model reference","本站由雷享勇借助 Codex 开发，参考模型版本为")} <a href={releaseUrl} target="_blank" rel="noreferrer">Noah-MP {version}</a> · <a href="#references">{t("Data & credits","数据来源与署名")}</a></p>
  </div>;
}

export function Coach({hash}:{hash:string}) {
  const {t,language}=useTranslation();
  const [closed,setClosed]=useState(false);
  const id=activeLesson();
  if(!id||closed)return null;
  const lesson=lessons[id];
  const current=hash==="#run-stage"?"#process-lab":hash;
  const steps=lesson.hints.slice(1) as readonly (readonly string[])[];
  const index=current==="#"+lesson.hash?0:steps.findIndex(step=>step[0]===current)+1;
  if(!index&&current!=="#"+lesson.hash)return null;
  const next=steps[index];
  return <aside className="coach">
    <div className="guide-position" aria-label={t("Step ","第 ")+(index+1)+" / "+(steps.length+1)}>
      <Compass size={19}/> {index+1} / {steps.length+1}
      <span>{Array.from({length:steps.length+1},(_,i)=><i key={i} data-reached={index>=i}/>)}</span>
    </div>
    <div className="guide-prompt">
      <strong>{t(lesson.heading[0],lesson.heading[1])}</strong>
      <p>{index===0?t(lesson.hints[0][0],lesson.hints[0][1]):current==="#run-routines"?t("Compare the values for sandy loam and clay. Several parameters change together.","切换砂壤土与黏土，看看有哪些查表参数一起变化。"):current==="#run-bridge-check"?t("Did the sign or size of the interaction change?","改变初始湿度后，交互效应的方向或大小变了吗？"):current==="#papers"||current.startsWith("#study-")?t("Check the region, variable and reference data before interpreting an evaluation.","对照论文使用的区域、变量和参照数据，再判断结论适用于什么情景。"):current==="#run-results"?t("Compare rates and accumulated amounts before and after the rain.","切换通量率和累计量，对比降雨前后的水量变化。"):current==="#run-principles"?t("Check how much came from partitioning and how much from overflow.","对比方案直接分配的产流和表层溢流各占多少。"):current==="#selected-process"?t("Read the inputs used by each scheme.","对比各方案用到的输入和控制因素。"):t("Change only initial wetness to 85%. Keep rain, conductivity and time fixed.","只将「初始土壤湿度」滑块调到 85%，保持降雨、导水率和时刻不变。")}</p>
    </div>
    <div className="guide-links">
    {index>0&&<a className="guide-prev" aria-label={t("Previous step","上一步")} href={index===1?"#"+lesson.hash:steps[index-2][0]}><ChevronLeft size={17}/></a>}
    <a className="guide-next" href={next?next[0]:"#home"}>{next?next[language==="zh"?2:1]:t("Finish","完成练习")} <ArrowRight size={16}/></a>
    </div>
    <button aria-label={t("Dismiss guide","关闭引导")} onClick={()=>{
      const url=new URL(location.href);url.searchParams.delete("lesson");history.replaceState(history.state,"",url);
      setClosed(true);
    }}><X size={16}/></button>
  </aside>;
}
