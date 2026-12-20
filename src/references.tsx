import { droughtEvents, observedEvents } from "./observed-events";
import { RainSourceLinks } from "./event-controls";
import { useTranslation } from "./i18n";
import { localizeEvent } from "./localize-data";
import { manualUrl, paperUrl } from "./schemes";
import { releaseUrl, revision, snowReferences, upstreamFile, version } from "./model-baseline";

export default function References() {
  const { language, t } = useTranslation();
  return (
    <section className="ml-references" id="references" aria-labelledby="references-title">
      <div className="journey-heading"><div><h1 id="references-title">{t("Sources and licenses", "来源与许可")}</h1>
        <p>{t("Open an event for data and credits. The methods below identify which experiments use model code.","展开事件可查原始降水数据和引用信息。下方的模型方法说明了各实验的计算依据。")}</p></div>
        <a href="#study-index">{t("Study index","评估论文索引")} →</a>
      </div>
      <div className="ml-reference-grid">
        <section className="ml-reference-events" aria-labelledby="event-sources">
          <h3 id="event-sources">{t("Rainfall data and attribution", "降水数据及署名")}</h3>
          <div className="ml-reference-event-grid">
            {observedEvents.map(event => {
              const display = localizeEvent(event, language);
              return <details key={event.id}>
                <summary>{display.shortTitle}</summary>
                {droughtEvents.includes(event) && <p>{display.context}</p>}
                <p>{display.source.credit}</p>
                <div className="ml-sources"><RainSourceLinks source={display.source}/></div>
                <a className="source-play" href={"./?lang="+language+"&event="+event.id+"#process-lab"}>{t("Open with these rainfall data","用这组降雨做实验")} →</a>
              </details>;
            })}
          </div>
        </section>
        <div>
          <h3>{t("Noah-MP methods", "Noah-MP 方法")}</h3>
          <p>
            {t(`Ground snow cover, snow compaction, snow albedo and rain–snow partitioning use selected Fortran routines from Noah-MP ${version} (${revision.slice(0,10)}). Runoff animations, canopy gaps and evaporation resistance use teaching calculations. Separate single-step runoff samples come from the Fortran code.`,
              `地面积雪覆盖、雪层压实、积雪反照率和雨雪分配使用 Noah-MP ${version}（${revision.slice(0,10)}）的 Fortran 预计算结果。径流动画、冠层空隙和蒸发阻力采用教学计算。另可查看径流源码的单步预计算结果。`)}
          </p>
          <div className="ml-sources">
            <a href="#run-routines">{t("Fortran examples","径流源码算例")} →</a>
            <a href={releaseUrl} target="_blank" rel="noreferrer">{t(`NCAR release ${version}`, `NCAR ${version} 发布记录`)}</a>
            <a href={manualUrl} target="_blank" rel="noreferrer">{t("V5.0 technical note (He et al., 2023)", "V5.0 技术说明（He 等，2023）")}</a>
            <a href={paperUrl} target="_blank" rel="noreferrer">{t("V5.0 model description (He et al., 2023)", "V5.0 模型描述（He 等，2023）")}</a>
          </div>
        </div>
        <div>
          <h3>{t("Snow scheme papers", "积雪方案文献")}</h3>
          <div className="ml-sources">
            <a href="https://doi.org/10.1029/2007JD008674" target="_blank" rel="noreferrer">{t("Ground snow cover", "地面积雪覆盖")} · Niu and Yang (2007)</a>
            <a href={snowReferences.cover.url} target="_blank" rel="noreferrer">{t("Scale-aware snow cover", "考虑网格尺度的积雪覆盖")} · {snowReferences.cover.label}</a>
            <a href={snowReferences.compaction.url} target="_blank" rel="noreferrer">{t("Snow compaction", "雪层压实")} · {snowReferences.compaction.label}</a>
            <a href={snowReferences.snicar.url} target="_blank" rel="noreferrer">{t("SNICAR snow albedo", "SNICAR 积雪反照率")} · {snowReferences.snicar.label}</a>
          </div>
        </div>
        <div className="ml-software-notices">
          <h3>{t("Software and illustrations", "软件与插图")}</h3>
          <p>{t("The charts and process scenes were drawn for this demo. Interface icons come from Lucide.", "图表和过程场景专为本演示绘制，界面图标来自 Lucide。")}</p>
          <p>{t("The Noah-MP modeling system was developed at the National Center for Atmospheric Research (NCAR) with collaborations from university partners. NCAR is sponsored by the United States National Science Foundation.",
            "Noah-MP 建模系统由美国国家大气研究中心（NCAR）与合作高校共同开发。NCAR 由美国国家科学基金会资助。")}</p>
          <div className="ml-sources">
            <a href={upstreamFile("LICENSE.txt")} target="_blank" rel="noreferrer">{t("UCAR software terms", "UCAR 软件使用条款")}</a>
            <a href="./third-party-licenses.md">{t("Bundled dependency notices", "第三方依赖许可")}</a>
            <a href="./vite-license.txt">{t("Vite MIT notice", "Vite MIT 许可")}</a>
          </div>
        </div>
      </div>
    </section>
  );
}
