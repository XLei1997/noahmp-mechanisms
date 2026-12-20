import { ArrowRight, BookOpen, Code2, Droplets, Leaf, SlidersHorizontal, ArrowUpRight, X, Compass } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "./i18n";
import { activeLesson, lessons, runSection, type LessonKey } from "./lessons";
import { simulateRunoff, scenarios } from "./runoff";
import { drawTerrain, defaultCamera } from "./terrain";
import { useCanvasAnimation } from "./canvas-animation";
import { version, releaseUrl } from "./model-baseline";

const icons={runoff:Droplets,code:Code2,params:SlidersHorizontal,bridge:Leaf};
const keys=Object.keys(lessons) as LessonKey[];

function ValleyPreview(){
  const {t}=useTranslation();
  const frame=useMemo(()=>simulateRunoff({...scenarios[0],boundary:"closed"},"RUN6")[15],[]);
  const ref=useCanvasAnimation((ctx,w,h,time)=>drawTerrain(ctx,w,h,{camera:defaultCamera,frame,focus:null,playing:true,arrows:false,onRotate:()=>{},clock:{phase:0,lastAdvance:0},label:""},time),true);
  return <canvas ref={ref} className="welcome-land" aria-label={t("VIC teaching soil column during uniform rainfall","均匀降雨中的 VIC 教学土柱")}/>;
}
export function Start(){
  const {language,t}=useTranslation();
  const href=(id:LessonKey)=>"./?lang="+language+"&event=demo&lesson="+id+"#"+lessons[id].hash;
  return <div className="welcome">
    <section className="welcome-hero">
      <div className="welcome-copy">
        <div className="welcome-label"><Droplets size={17}/>{t("Created by","设计与维护")} <a href="https://github.com/XLei1997" target="_blank" rel="noreferrer">{t("Xiangyong Lei","雷享勇")} · @XLei1997 ↗</a></div>
        <h1>{t("Noah-MP Process Lab","Noah-MP 物理过程实验室")}</h1>
        <p>{t("Explore how land models turn rain into runoff, snow and evaporation. Compare schemes in guided experiments, then look up field and basin evaluations to plan your own simulation.","用动画看懂产流、积雪和蒸散发，动手比较不同参数化方案。准备做区域模拟时，还可以在地图上查找已发表的评估结果，选择值得先试的方案组合。")}</p>
        <div className="welcome-actions"><a href={href("runoff")}>{t("Start with one storm","从一场雨开始")} <ArrowRight size={18}/></a>
          <a href="#study-map">{t("Find a regional study","按地区找方案")} <ArrowUpRight size={16}/></a></div>
      </div>
      <ValleyPreview/>
    </section>
    <div className="welcome-row"><h2>{t("More guided experiments","更多入门实验")}</h2>
      <a href="#process-catalog">{t("All processes","浏览全部物理过程")} <ArrowRight size={16}/></a></div>
    <section className="welcome-trials">
      {keys.slice(1).map((id,i)=>{
        const Icon=icons[id], l=lessons[id];
        return <a key={id} href={href(id)} data-id={id}>
          <div><span><Icon size={20}/></span><small>0{i+2}</small><ArrowUpRight size={18}/></div>
          <h3>{t(l.heading[0],l.heading[1])}</h3><p>{t(l.intro[0],l.intro[1])}</p>
        </a>;
      })}
    </section>
    <a className="welcome-paper" href={"./?lang="+language+"&event=demo&lesson=runoff#papers"}>
      <span><BookOpen size={22}/></span><div><small>{t("Published evaluations","已发表的模型评估")} · Hamitouche et al. (2025)</small>
      <h3>{t("Does the better-performing scheme change with climate?","换一个气候区，方案的表现排序会变吗？")}</h3></div>
      <strong>{t("Explore the study","查看论文数据")} <ArrowRight size={17}/></strong>
    </a>
    <p className="welcome-meta">{t("Independent teaching site built with Codex. Teaching simulations, routine samples and published evaluations are shown separately.","本站由雷享勇借助 Codex 开发，供教学和研究选型参考。教学试验、源码算例和论文评估分开展示。")} <a href={releaseUrl} target="_blank" rel="noreferrer">Noah-MP {version}</a></p>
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
    <Compass size={22}/><div>
      <strong>{t("Guided experiment","引导实验")} 0{keys.indexOf(id)+1}　{t(lesson.heading[0],lesson.heading[1])}</strong>
      <p>{index===0?t(lesson.hints[0][0],lesson.hints[0][1]):current==="#run-routines"?t("Compare the values for sandy loam and clay. Several parameters change together.","切换砂壤土与黏土，看看有哪些查表参数一起变化。"):current==="#run-bridge-check"?t("Did the sign or size of the interaction change?","改变初始湿度后，交互效应的方向或大小变了吗？"):current==="#papers"||current.startsWith("#study-")?t("Check the region, variable and reference data before interpreting an evaluation.","对照论文使用的区域、变量和参照数据，再判断结论适用于什么情景。"):current==="#run-results"?t("Compare rates and accumulated amounts before and after the rain.","切换通量率和累计量，对比降雨前后的水量变化。"):current==="#run-principles"?t("Check how much came from partitioning and how much from overflow.","对比方案直接分配的产流和表层溢流各占多少。"):current==="#selected-process"?t("Read the inputs used by each scheme.","对比各方案用到的输入和控制因素。"):t("Change only initial wetness to 85%. Keep rain, conductivity and time fixed.","只将「初始土壤湿度」滑块调到 85%，保持降雨、导水率和时刻不变。")}</p>
    </div>
    <a href={next?next[0]:"#home"}>{next?next[language==="zh"?2:1]:t("More experiments","其他入门实验")} <ArrowRight size={16}/></a>
    <button aria-label={t("Dismiss guide","关闭引导")} onClick={()=>{
      const url=new URL(location.href);url.searchParams.delete("lesson");history.replaceState(history.state,"",url);
      setClosed(true);
    }}><X size={16}/></button>
  </aside>;
}
