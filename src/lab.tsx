import { useEffect, useState } from "react";
import { Beaker, CloudRain, CloudSnow, Layers3, Sun, Wind } from "lucide-react";
import RunLab from "./run-lab";
import OtherProcess from "./other-process";
import References from "./references";

const processTabs = [
  { id:"RUN", name:"Runoff and groundwater", icon:CloudRain },
  { id:"PTP", name:"Rain and snow", icon:CloudSnow },
  { id:"RAD", name:"Canopy radiation", icon:Sun },
  { id:"SFR", name:"Evaporation resistance", icon:Wind },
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
        <a className="ml-brand" href="./"><span><Layers3 size={22}/></span><strong>Noah-MP</strong><small>Process Lab</small></a>
        <a className="ml-return" href="#references">Sources and licenses</a>
      </div>
    </header>
    <div className="ml-container">
      <section className="ml-intro">
        <div><div className="ml-kicker"><Beaker size={17}/>Process Lab</div>
          <h1>{process==="RUN"?"How does rainfall become runoff?":"Compare Noah-MP process options"}</h1>
          <p>{process==="RUN"?"Give two schemes the same rain and follow the water into the soil, across the surface, and out of the soil column.":"Compare two schemes under the same conditions to see how they represent the process."}</p></div>
        <div className="ml-intro-meta"><span>Noah-MP v5.0</span><strong>Teaching demo</strong></div>
      </section>
      <nav className="ml-tabs" aria-label="Parameterization groups">{processTabs.map(({id,name,icon:Icon})=>
        <button type="button" key={id} aria-pressed={process===id} onClick={()=>setProcess(id)}><Icon size={18}/><b>{id}</b><span>{name}</span></button>)}
      </nav>
      <div hidden={process!=="RUN"}><RunLab initialRealEvent={initialRealEvent}/></div>
      {process!=="RUN"&&<OtherProcess kind={process} key={process}/>}
      <References/>
      <footer className="ml-footer">
        <span>Independent teaching demo</span>
        <a href="https://github.com/XLei1997/noahmp-mechanisms" target="_blank" rel="noreferrer">Project repository</a>
      </footer>
    </div>
  </main>;
}
