import { lazy, Suspense, useEffect, useState } from "react";
import { CloudRain, CloudSnow, Layers3, Snowflake, Sun, Wind } from "lucide-react";
import RunLab from "./run-lab";
import References from "./references";
import { releaseUrl, version } from "./model-baseline";

const OtherProcess = lazy(()=>import("./other-process"));
const SnowLab = lazy(()=>import("./snow-lab"));

const groups = [
  { name:"Water and energy", tabs:[
    { id:"RUN", code:"RUN", name:"Runoff and groundwater", icon:CloudRain },
    { id:"PTP", code:"PTP", name:"Rain and snow", icon:CloudSnow },
    { id:"RAD", code:"RAD", name:"Canopy radiation", icon:Sun },
    { id:"SFR", code:"SFR", name:"Evaporation resistance", icon:Wind },
  ]},
  { name:"Snowpack", tabs:[
    { id:"cover", code:"", name:"Ground snow cover", icon:Snowflake },
    { id:"compaction", code:"", name:"Snowpack compaction", icon:Layers3 },
    { id:"albedo", code:"", name:"Snow albedo", icon:Sun },
  ]},
] as const;
type Module = typeof groups[number]["tabs"][number]["id"];

function initialProcess():Module {
  const route = new URLSearchParams(window.location.search).get("process");
  for (const group of groups) {
    for (const {id} of group.tabs) if (id.toLowerCase()===route?.toLowerCase()) return id;
  }
  return "RUN";
}

export default function MechanismLab({initialRealEvent=false}:{initialRealEvent?:boolean}){
  const [process,setProcess]=useState<Module>(initialProcess);

  useEffect(() => {
    const section = document.getElementById(window.location.hash.slice(1));
    section?.scrollIntoView();
  }, []);

  const changeProcess = (id:Module) => {
    if (process===id) return;
    const url = new URL(window.location.href);
    if (id==="RUN") url.searchParams.delete("process");
    else url.searchParams.set("process",id.toLowerCase());
    url.hash="";
    window.history.replaceState(null,"",url);
    setProcess(id);
  };

  return <main className="ml">
    <header className="ml-top">
      <div className="ml-top-inner">
        <a className="ml-brand" href="./"><span><Layers3 size={22}/></span><strong>Noah-MP</strong><small>Process Lab</small></a>
        <a className="ml-return" href="#references">Sources and licenses</a>
      </div>
    </header>
    <div className="ml-container">
      <section className="ml-intro">
        <div>
          <h1>Noah-MP Process Lab</h1>
          <p>Give two schemes the same inputs. Follow water through soil, explore snow and radiation, and compare the processes behind each response.</p>
        </div>
        <a className="ml-version" href={releaseUrl} target="_blank" rel="noreferrer">Noah-MP {version}</a>
      </section>
      <nav className="ml-process-nav" aria-label="Parameterization groups">
        {groups.map(({name,tabs})=><div className="ml-nav-group" role="group" aria-label={name} key={name}>
          <h2>{name}</h2>
          <div className="ml-tabs">
            {tabs.map(({id,code,name,icon:Icon})=><button type="button" key={id} aria-pressed={process===id} onClick={()=>changeProcess(id)}>
              <Icon size={18}/>{code&&<b>{code}</b>}<span>{name}</span>
            </button>)}
          </div>
        </div>)}
      </nav>
      <div hidden={process!=="RUN"}><RunLab initialRealEvent={initialRealEvent}/></div>
      <Suspense fallback={<p className="ml-white-panel ml-loading" role="status">Loading comparison…</p>}>
        {(process==="PTP"||process==="RAD"||process==="SFR")&&<OtherProcess kind={process} key={process}/>}
        {(process==="cover"||process==="compaction"||process==="albedo")&&<SnowLab kind={process} key={process}/>}
      </Suspense>
      <References/>
      <footer className="ml-footer">
        <span>Independent teaching demo</span>
        <a href="https://github.com/XLei1997/noahmp-mechanisms" target="_blank" rel="noreferrer">Project repository</a>
      </footer>
    </div>
  </main>;
}
