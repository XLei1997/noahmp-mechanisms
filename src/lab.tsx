import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowUp, Layers3 } from "lucide-react";
import { isCrossEventHash } from "./cross-event-link";
import RunLab from "./run-lab";
import References from "./references";
import { releaseUrl, version } from "./model-baseline";
import ProcessCatalog, { processes } from "./process-catalog";
import "./process-catalog.css";

const OtherProcess = lazy(()=>import("./other-process"));
const SnowLab = lazy(()=>import("./snow-lab"));

function processFromUrl() {
  const { hash, search } = window.location;
  const route = hash.startsWith("#experiment=") || isCrossEventHash(hash) ? "run" : new URLSearchParams(search).get("process")?.toLowerCase();
  return processes.find(entry => entry.id === route) ?? processes.find(entry => entry.id === "run") ?? processes[0];
}

export default function MechanismLab(){
  const [process, setProcess] = useState(processFromUrl);
  const [routeHash, setRouteHash] = useState(() => window.location.hash);
  const demo = process.demo;
  const stormUrl = new URL(window.location.href);
  stormUrl.searchParams.delete("process");
  const stormHref = demo === "run" ? "#process-lab" : "./" + stormUrl.search + "#process-lab";

  useEffect(() => {
    const onHistory = () => {
      setProcess(processFromUrl());
      setRouteHash(window.location.hash);
    };
    window.addEventListener("popstate", onHistory);
    window.addEventListener("hashchange", onHistory);
    return () => {
      window.removeEventListener("popstate", onHistory);
      window.removeEventListener("hashchange", onHistory);
    };
  }, []);
  useEffect(() => {
    const crossEvent = isCrossEventHash(routeHash);
    const id = crossEvent ? "run-cross-events" : routeHash.startsWith("#experiment=") ? "process-lab" : routeHash.slice(1);
    const results = crossEvent ? document.querySelector("#run-cross-event-results[data-shared=true]") : null;
    (results ?? document.getElementById(id))?.scrollIntoView();
  }, [process, routeHash]);

  const changeProcess = (id: string) => {
    const next = processes.find(entry => entry.id === id);
    if (!next || next === process) return;
    const url = new URL(window.location.href);
    if (id === "run") url.searchParams.delete("process");
    else url.searchParams.set("process", id);
    url.hash = "";
    window.history.pushState(null, "", url);
    setProcess(next);
    setRouteHash("");
  };

  return <main className="ml">
    <header className="ml-top">
      <div className="ml-top-inner">
        <a className="ml-brand" href="./"><span><Layers3 size={22}/></span><strong>Noah-MP</strong><small>Process Lab</small></a>
        <nav className="ml-top-links" aria-label="Site sections">
          <a className="ml-return" href={stormHref}>Storm replays</a>
          <a className="ml-return" href="#references" aria-label="Sources and licenses">Sources</a>
        </nav>
      </div>
    </header>
    <div className="ml-container">
      <section className="ml-intro">
        <div>
          <h1>Noah-MP Process Lab</h1>
          <p>Explore {processes.length} entries across eight categories. Set a baseline and compare multiple schemes under shared inputs in the interactive labs.</p>
        </div>
        <a className="ml-version" href={releaseUrl} target="_blank" rel="noreferrer">Noah-MP {version}</a>
      </section>
      <ProcessCatalog selected={process} onSelect={changeProcess}/>
      <section id="process-lab" className="pc-existing-lab" aria-label="Interactive process lab" hidden={!demo}>
        <nav className="pc-lab-nav" aria-label="Lab navigation">
          <a href="#selected-process"><ArrowUp size={15} aria-hidden="true"/> Process guide</a>
          <span>{process.title}</span>
        </nav>
        <div hidden={demo !== "run"}><RunLab routeHash={routeHash}/></div>
        <Suspense fallback={<p className="ml-white-panel ml-loading" role="status">Loading comparison…</p>}>
          {demo === "ptp" && <OtherProcess kind="PTP" key={demo}/>}
          {demo === "rad" && <OtherProcess kind="RAD" key={demo}/>}
          {demo === "sfr" && <OtherProcess kind="SFR" key={demo}/>}
          {(demo === "cover" || demo === "compaction" || demo === "albedo") && <SnowLab kind={demo} key={demo}/>}
        </Suspense>
      </section>
      <References/>
      <footer className="ml-footer">
        <span>Independent teaching demo</span>
        <a href="https://github.com/XLei1997/noahmp-mechanisms" target="_blank" rel="noreferrer">Project repository</a>
      </footer>
    </div>
  </main>;
}
