import { useEffect, useState } from "react";
import { Beaker, CloudRain, CloudSnow, Layers3, Sun, Wind } from "lucide-react";
import RunLab from "./run-lab";
import OtherProcess from "./other-process";
import { manualUrl } from "./schemes";

const processTabs = [
  { id:"RUN", name:"径流与地下水", icon:CloudRain },
  { id:"PTP", name:"降水相态", icon:CloudSnow },
  { id:"RAD", name:"冠层辐射", icon:Sun },
  { id:"SFR", name:"地表蒸发阻力", icon:Wind },
] as const;
type Module = typeof processTabs[number]["id"];

export default function MechanismLab({initialRealEvent=false}:{initialRealEvent?:boolean}){
  const [process,setProcess]=useState<Module>("RUN");

  useEffect(() => {
    const section = document.getElementById(window.location.hash.slice(1));
    section?.scrollIntoView();
  }, []);

  return <main className="ml">
    <header className="ml-top">
      <div className="ml-top-inner">
        <a className="ml-brand" href="./"><span><Layers3 size={22}/></span><strong>Noah-MP</strong><small>参数化方案演示</small></a>
        <a className="ml-return" href={manualUrl} target="_blank" rel="noreferrer">技术手册</a>
      </div>
    </header>
    <div className="ml-container">
      <section className="ml-intro">
        <div><div className="ml-kicker"><Beaker size={17}/>物理过程实验室</div>
          <h1>{process==="RUN"?"同一场雨，如何变成径流？":"Noah-MP 参数化方案对照"}</h1>
          <p>{process==="RUN"?"控制输入，切换方案，沿着降雨、入渗和排泄观察水的去向。":"为两套方案设置相同输入，查看各自采用的物理关系。"}</p></div>
        <div className="ml-intro-meta"><span>Noah-MP v5 物理方案</span><strong>教学演示</strong></div>
      </section>
      <nav className="ml-tabs" aria-label="参数化过程">{processTabs.map(({id,name,icon:Icon})=>
        <button type="button" key={id} aria-pressed={process===id} onClick={()=>setProcess(id)}><Icon size={18}/><b>{id}</b><span>{name}</span></button>)}
      </nav>
      <div hidden={process!=="RUN"}><RunLab initialRealEvent={initialRealEvent}/></div>
      {process!=="RUN"&&<OtherProcess kind={process} key={process}/>}
      <footer className="ml-footer">
        <span>Noah-MP 物理过程实验室</span>
        <span>过程贡献采用教学参数计算</span>
      </footer>
    </div>
  </main>;
}
