import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowUp, Languages, Layers3 } from "lucide-react";
import { isCrossEventHash } from "./cross-event-link";
import { useTranslation } from "./i18n";
import RunLab from "./run-lab";
import References from "./references";
import { releaseUrl, version } from "./model-baseline";
import ProcessCatalog, { processes } from "./process-catalog";
import { processTitle } from "./catalog-zh";
import "./process-catalog.css";

const OtherProcess = lazy(()=>import("./other-process"));
const SnowLab = lazy(()=>import("./snow-lab"));

function processFromUrl() {
  const { hash, search } = window.location;
  const route = hash.startsWith("#experiment=") || isCrossEventHash(hash) ? "run" : new URLSearchParams(search).get("process")?.toLowerCase();
  return processes.find(entry => entry.id === route) ?? processes.find(entry => entry.id === "run") ?? processes[0];
}

export default function MechanismLab(){
  const { language, setLanguage, t } = useTranslation();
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
        <a className="ml-brand" href={"./?lang=" + language}><span><Layers3 size={22}/></span><strong>Noah-MP</strong><small>{t("Process Lab", "物理过程实验室")}</small></a>
        <nav className="ml-top-links" aria-label={t("Site sections", "站点导航")}>
          <a className="ml-return" href={stormHref}>{t("Storm replays", "降雨事件回放")}</a>
          <a className="ml-return" href="#references" aria-label={t("Sources and licenses", "来源与许可")}>{t("Sources", "来源")}</a>
          <label className="ml-language"><Languages size={16} aria-hidden="true"/><select value={language}
            aria-label={t("Interface language", "界面语言")} onChange={event => setLanguage(event.target.value === "zh" ? "zh" : "en")}>
            <option value="en" lang="en">English</option><option value="zh" lang="zh-CN">简体中文</option>
          </select></label>
        </nav>
      </div>
    </header>
    <div className="ml-container">
      <section className="ml-intro">
        <div>
          <h1>{t("Noah-MP Process Lab", "Noah-MP 物理过程实验室")}</h1>
          <p>{t(`Explore ${processes.length} entries across eight categories. Set a baseline and compare multiple schemes under shared inputs in the interactive labs.`,
            `浏览八类共 ${processes.length} 个物理过程条目。在交互实验中设置基准，并让多套方案使用同一组输入进行比较。`)}</p>
        </div>
        <a className="ml-version" href={releaseUrl} target="_blank" rel="noreferrer">Noah-MP {version}</a>
      </section>
      <ProcessCatalog selected={process} onSelect={changeProcess}/>
      <section id="process-lab" className="pc-existing-lab" data-process-category={process.category} data-process-demo={demo}
        aria-label={t("Interactive process lab", "物理过程交互实验")} hidden={!demo}>
        <nav className="pc-lab-nav" aria-label={t("Lab navigation", "实验导航")}>
          <a href="#selected-process"><ArrowUp size={15} aria-hidden="true"/> {t("Process guide", "过程指南")}</a>
          <span>{processTitle(process, language)}</span>
        </nav>
        <div hidden={demo !== "run"}><RunLab routeHash={routeHash}/></div>
        <Suspense fallback={<p className="ml-white-panel ml-loading" role="status">{t("Loading comparison…", "正在加载对比…")}</p>}>
          {demo === "ptp" && <OtherProcess kind="PTP" key={demo}/>}
          {demo === "rad" && <OtherProcess kind="RAD" key={demo}/>}
          {demo === "sfr" && <OtherProcess kind="SFR" key={demo}/>}
          {(demo === "cover" || demo === "compaction" || demo === "albedo") && <SnowLab kind={demo} key={demo}/>}
        </Suspense>
      </section>
      <References/>
      <footer className="ml-footer">
        <span>{t("Independent teaching demo", "独立教学演示")}</span>
        <a href="https://github.com/XLei1997/noahmp-mechanisms" target="_blank" rel="noreferrer">{t("Project repository", "项目仓库")}</a>
      </footer>
    </div>
  </main>;
}
