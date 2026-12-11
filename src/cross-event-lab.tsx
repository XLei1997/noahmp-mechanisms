import { useState } from "react";
import { Download, Link2, Play } from "lucide-react";
import { ComparisonLegend, SchemeBadge, comparisonColor } from "./comparison";
import { fixed } from "./controls";
import { runCrossEvent } from "./cross-event";
import type { CrossEventBatch, CrossEventCase } from "./cross-event";
import CrossEventCharts from "./cross-event-charts";
import type { CrossEventMetric } from "./cross-event-charts";
import { makeCrossEventLink } from "./cross-event-link";
import type { CrossEventLinkState } from "./cross-event-link";
import { mechanismEvidence } from "./cross-event-mechanisms";
import { buildCrossEventReportHtml } from "./cross-event-report";
import { localizeShareUrl, useTranslation } from "./i18n";
import type { Language } from "./i18n";
import { localizeEvent, localizeMechanismNotes, mechanismText } from "./localize-data";
import { droughtEvents, stormEvents } from "./observed-events";
import { dateAt, rainStats } from "./rainfall";
import type { ObservedRainEvent, RainEvent } from "./rainfall";
import { buildCrossEventCsv, downloadBlob, downloadCrossEventCsv } from "./run-exports";
import { drainHours } from "./runoff";
import type { Conditions } from "./runoff";
import type { RunId } from "./schemes";
import { makeZip } from "./zip";
import "./cross-event.css";

type CrossEventLabProps = {
  baseline: RunId;
  comparisons: readonly RunId[];
  conditions: Conditions;
  customRain: RainEvent | null;
  restored: CrossEventLinkState | null;
  restoreInvalid: boolean;
};

type ShareFeedback = {
  batch: CrossEventBatch;
  metric: CrossEventMetric;
  url: string;
  message: string;
};

const caseFromRecord = (forcing: ObservedRainEvent): CrossEventCase => ({
  id: forcing.id, label: forcing.shortTitle, forcing,
});
const stormCases = stormEvents.map(caseFromRecord);
const droughtCases = droughtEvents.map(caseFromRecord);
const uniformCase: CrossEventCase = { id: "demo", label: "Uniform rainfall", forcing: null };
const boundaries = {
  closed: ["no lateral exchange","无侧向交换"],
  higher: ["higher neighboring head","相邻水头较高"],
  lower: ["lower neighboring head","相邻水头较低"],
} as const;
const crossEventMessages: Record<string,string> = {
  "The comparison could not be calculated. Check the selected rainfall inputs and try again.":"无法计算对比结果。请检查选定的降雨输入，再试一次。",
  "The CSV could not be downloaded. Try exporting the comparison again.":"无法下载 CSV。请重新导出对比结果。",
  "The comparison could not be saved as a link.":"无法为此次对比生成链接。",
  "Select valid rainfall inputs and a chart metric to share.":"请选择有效的降雨输入和图表指标后分享。",
  "The selected imported rainfall record is unavailable.":"选定的导入降雨记录不可用。",
  "The current comparison is too large to share as a link.":"此次对比的数据量超出链接可分享的范围。",
  "Cross-event link copied.":"已复制跨事件对比链接。",
  "Select and copy the cross-event link below.":"请选择并复制下方的跨事件对比链接。",
};

function caseLabel(input:CrossEventCase,language:Language) {
  if (language==="en") return input.label;
  if (!input.forcing) return "均匀降雨";
  const display=localizeEvent(input.forcing,language);
  return "shortTitle" in display ? display.shortTitle : display.title;
}

function sameSetup(batch: CrossEventBatch, cases: readonly CrossEventCase[], props: CrossEventLabProps) {
  const { baseline, comparisons, conditions } = props;
  return batch.baseline === baseline
    && batch.comparisons.length === comparisons.length
    && batch.comparisons.every((scheme, i) => scheme === comparisons[i])
    && batch.events.length === cases.length
    && batch.events.every(({ input }, i) => input.id === cases[i].id && input.forcing === cases[i].forcing)
    && batch.conditions.rain === conditions.rain
    && batch.conditions.duration === conditions.duration
    && batch.conditions.wetness === conditions.wetness
    && batch.conditions.conductivity === conditions.conductivity
    && batch.conditions.boundary === conditions.boundary;
}

function comparisonLink(batch: CrossEventBatch, metric: CrossEventMetric) {
  return makeCrossEventLink({
    eventIds: batch.events.map(({ input }) => input.id),
    baseline: batch.baseline,
    comparisons: batch.comparisons,
    conditions: batch.conditions,
    customRain: batch.events.find(({ input }) => input.id === "custom")?.input.forcing ?? null,
    metric,
  }, window.location.href);
}

function CaseSummary({ input, conditions }: { input: CrossEventCase; conditions: Conditions }) {
  const { language,t }=useTranslation();
  if (!input.forcing) {
    return <>{t(`${fixed(conditions.rain)} mm/h for ${fixed(conditions.duration,2)} h · ${drainHours} h drainage`,`${fixed(conditions.rain)} mm/h，持续 ${fixed(conditions.duration,2)} h · 排水 ${drainHours} h`)}</>;
  }
  const { end, total } = rainStats(input.forcing);
  const {location,precision}=localizeEvent(input.forcing,language);
  return <>{t(`${fixed(end,2)} h · ${fixed(total,precision)} mm at ${location}`,`${fixed(end,2)} h · ${location}降雨量 ${fixed(total,precision)} mm`)}</>;
}

function SetupSummary({ baseline, comparisons, conditions }: Pick<CrossEventLabProps, "baseline" | "comparisons" | "conditions">) {
  const { t }=useTranslation();
  const schemes = [baseline, ...comparisons];
  const [boundary, boundaryZh] = boundaries[conditions.boundary];
  return <>
    <ComparisonLegend items={schemes.map((label, index) => ({ index, label }))}/>
    <p className="xe-conditions">
      {t(`${conditions.wetness}% initial soil wetness · ${conditions.conductivity} mm/h saturated hydraulic conductivity`,`初始土壤湿度 ${conditions.wetness}% · 饱和导水率 ${conditions.conductivity} mm/h`)}
      {schemes.includes("RUN5") && <> · RUN5 {t(boundary,boundaryZh)}</>}
    </p>
  </>;
}

function Difference({ value, digits = 2 }: { value: number | null; digits?: number }) {
  const { t }=useTranslation();
  if (value === null) return null;
  const precision = 0.5 * 10 ** -digits;
  const prefix = value >= precision ? "+" : "";
  return <small className="xe-delta">{t(`${prefix}${fixed(value,digits)} vs baseline`,`相对基准 ${prefix}${fixed(value,digits)}`)}</small>;
}

function Magnitude({ value, max, color, delta, baseline }: {
  value: number | null;
  max: number;
  color: string;
  delta: number | null;
  baseline: boolean;
}) {
  const { t }=useTranslation();
  if (value === null) return <span className="xe-unconfirmed">{t("Unconfirmed","待确认")}</span>;
  return <div className="xe-amount">
    <strong>{fixed(value, 2)}</strong>
    {!baseline && <Difference value={delta}/>}
    {max > 0 && <span className="xe-track" aria-hidden="true">
      <span style={{ width: 100 * value / max + "%", backgroundColor: color }}/>
    </span>}
  </div>;
}

function CrossEventTable({ batch }: { batch: CrossEventBatch }) {
  const { language,t }=useTranslation();
  const rows = batch.events.flatMap(event => event.rows);
  const maxTotal = Math.max(0, ...rows.map(row => row.totalRunoffMm).filter(value => value !== null));
  const maxPeak = Math.max(0, ...rows.map(row => row.peakRunoffMmh).filter(value => value !== null));
  return <div className="xe-scroll" role="region" aria-label={t("Runoff results by rainfall event","各降雨事件的径流结果")} tabIndex={0}>
    <table className="xe-table">
      <caption>
        {t("Bars use a common scale within each runoff column.","表中同列的条形图使用相同尺度。")}
        {batch.comparisons.length > 0 && t(" Differences use the baseline from the same event.","差值以同一事件的基准结果计算。")}
      </caption>
      <thead>
        <tr><th scope="col">{t("Scheme","方案")}</th><th scope="col">{t("Total runoff","总径流量")} <small>(mm)</small></th>
          <th scope="col">{t("Peak runoff","径流峰值")} <small>(mm/h)</small></th><th scope="col">{t("Peak elapsed time","峰值出现时间")} <small>(h)</small></th></tr>
      </thead>
      {batch.events.map(event => <tbody key={event.input.id}>
        <tr className="xe-event-heading">
          <th scope="rowgroup" colSpan={4}>
            <strong>{caseLabel(event.input,language)}</strong>
            <span>
              {t(`${fixed(event.rainfallMm,event.input.forcing?.precision??2)} mm rainfall in a ${fixed(event.durationHours,2)} h simulation · ${fixed(event.stepMinutes,2)} min model step`,`降雨量 ${fixed(event.rainfallMm,event.input.forcing?.precision??2)} mm · 模拟时长 ${fixed(event.durationHours,2)} h · 时间步长 ${fixed(event.stepMinutes,2)} min`)}
            </span>
            {event.input.forcing && <span>
              {dateAt(event.input.forcing, 0)} {t("to","至")} {dateAt(event.input.forcing, event.durationHours)} ({localizeEvent(event.input.forcing,language).clockLabel})
            </span>}
          </th>
        </tr>
        {event.rows.map((row, index) => {
          const reference = row.scheme === batch.baseline;
          const clock = event.input.forcing && row.peakElapsedHours !== null
            ? dateAt(event.input.forcing, row.peakElapsedHours)
            : null;
          return <tr key={row.scheme}>
            <th scope="row"><SchemeBadge index={index}/> {row.scheme}</th>
            <td><Magnitude value={row.totalRunoffMm} max={maxTotal} color={comparisonColor(index)}
              delta={row.deltaTotalRunoffMm} baseline={reference}/></td>
            <td><Magnitude value={row.peakRunoffMmh} max={maxPeak} color={comparisonColor(index)}
              delta={row.deltaPeakRunoffMmh} baseline={reference}/></td>
            <td>
              {row.peakElapsedHours === null
                ? <span className="xe-unconfirmed">{row.peakRunoffMmh === 0 ? t("N/A · No positive peak","不适用 · 无正径流峰值") : t("Unconfirmed","待确认")}</span>
                : <div className="xe-amount">
                  <strong>{fixed(row.peakElapsedHours, 2)}</strong>
                  {clock && <span className="xe-peak-clock">{clock}</span>}
                  {!reference && <Difference value={row.deltaPeakHours}/>}
                </div>}
            </td>
          </tr>;
        })}
      </tbody>)}
    </table>
  </div>;
}

function diagnosticValue(value:number|null,language:Language,signed=false) {
  if (value === null) return language==="zh"?"待确认":"Unconfirmed";
  const magnitude = Math.abs(value);
  const amount = magnitude > 0 && magnitude < .005 ? magnitude.toExponential(2) : fixed(magnitude, 2);
  return (value < 0 ? "−" : signed && value > 0 ? "+" : "") + amount;
}

function MechanismExplanation({ batch }: { batch: CrossEventBatch }) {
  const { language,t }=useTranslation();
  const schemes = [batch.baseline, ...batch.comparisons];
  return <details className="xe-mechanisms">
    <summary>{t("Possible sources of scheme differences","方案差异的可能来源")}</summary>
    {localizeMechanismNotes(language).map(note => <p key={note}>{note}</p>)}
    <dl className="xe-mechanism-list">
      {schemes.map(id => <div key={id}><dt>{id}{id === batch.baseline ? t(" · Baseline"," · 基准") : ""}</dt><dd>{mechanismText(id,language)}</dd></div>)}
    </dl>
    <div className="xe-scroll" role="region" aria-label={t("Mechanism evidence by rainfall event","各降雨事件的过程诊断")} tabIndex={0}>
      <table className="xe-table xe-mechanism-table">
        <caption>{t(`Runoff component differences from ${batch.baseline} in each event`,`各事件的径流分量相对基准 ${batch.baseline} 的差值`)}</caption>
        <thead><tr><th scope="col">{t("Scheme","方案")}</th><th scope="col">{t("Δ Surface partition","Δ 地表方案产流")} <small>(mm)</small></th>
          <th scope="col">{t("Δ Storage overflow","Δ 蓄水溢流")} <small>(mm)</small></th><th scope="col">{t("Δ Subsurface runoff","Δ 地下径流")} <small>(mm)</small></th>
          <th scope="col">{t("Rain at own runoff peak","各方案径流峰值时的降雨强度")} <small>(mm/h)</small></th></tr></thead>
        {batch.events.map(event => <tbody key={event.input.id}>
          <tr className="xe-event-heading"><th scope="rowgroup" colSpan={5}>{caseLabel(event.input,language)}</th></tr>
          {mechanismEvidence(event).map((row, index) => <tr key={row.scheme}>
            <th scope="row"><SchemeBadge index={index}/> {row.scheme}</th>
            {[row.surfacePartitionDeltaMm, row.storageOverflowDeltaMm, row.subsurfaceDeltaMm].map((delta, column) =>
              <td key={column}>{index === 0 ? t("Reference","基准") : diagnosticValue(delta,language,true)}</td>)}
            <td>{event.rows[index].peakRunoffMmh === 0 ? t("No positive peak","无正径流峰值") : diagnosticValue(row.peakRainMmh,language)}</td>
          </tr>)}
        </tbody>)}
      </table>
    </div>
    <p><a className="xe-source-link" href="#run-principles">{t("Explore the runoff pathways in the single-event lab","在单事件实验中查看产流路径")}</a></p>
  </details>;
}

export default function CrossEventLab(props: CrossEventLabProps) {
  const { language,t }=useTranslation();
  const { baseline, comparisons, conditions, customRain, restored, restoreInvalid } = props;
  const [selection, setSelection] = useState(() => new Set(restored?.eventIds ?? stormCases.map(input => input.id)));
  const [metric, setMetric] = useState<CrossEventMetric>(restored?.metric ?? "total");
  const otherCases = [uniformCase];
  if (customRain) otherCases.push({ id: "custom", label: customRain.title, forcing: customRain });
  const groups = [
    { title: "Storms", zh:"暴雨事件", cases: stormCases },
    { title: "Drought windows", zh:"干旱时段", cases: droughtCases },
    { title: "Other inputs", zh:"其他降雨输入", cases: otherCases },
  ];
  const selected = groups.flatMap(group => group.cases.filter(input => selection.has(input.id)));
  const [result, setResult] = useState(() => restored ? calculateComparison() : { batch: null, error: "" });
  const [usingShared, setUsingShared] = useState(Boolean(restored));
  const [share, setShare] = useState<ShareFeedback | null>(null);
  const { batch, error } = result;
  const stale = batch !== null && !sameSetup(batch, selected, props);
  const shareFeedback = !stale && share?.batch === batch && share.metric === metric ? share : null;
  const showShared = usingShared && !restoreInvalid && !stale && batch !== null;

  function clearError() {
    setResult(previous => previous.error ? { ...previous, error: "" } : previous);
  }

  function toggle(id: string) {
    setSelection(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    clearError();
  }

  function setGroup(cases: readonly CrossEventCase[], checked: boolean) {
    setSelection(previous => {
      const ids = new Set(previous);
      for (const { id } of cases) {
        if (checked) ids.add(id);
        else ids.delete(id);
      }
      return ids;
    });
    clearError();
  }

  function calculateComparison() {
    try {
      return { batch: runCrossEvent(selected, baseline, comparisons, conditions), error: "" };
    } catch {
      return { batch: null, error: "The comparison could not be calculated. Check the selected rainfall inputs and try again." };
    }
  }

  function calculate() {
    setResult(calculateComparison());
    setUsingShared(false);
    setShare(null);
  }

  function download() {
    if (!batch || stale) return;
    try {
      clearError();
      downloadCrossEventCsv(batch,language);
    } catch {
      setResult(previous => ({ ...previous, error: "The CSV could not be downloaded. Try exporting the comparison again." }));
    }
  }

  async function copyComparison() {
    if (!batch || stale) return;
    let url: string;
    try {
      url = localizeShareUrl(comparisonLink(batch,metric),language);
    } catch (error) {
      const message = error instanceof Error ? error.message : "The comparison could not be saved as a link.";
      setShare({ batch, metric, url: "", message });
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setShare({ batch, metric, url, message: "Cross-event link copied." });
    } catch {
      setShare({ batch, metric, url, message: "Select and copy the cross-event link below." });
    }
  }

  async function downloadReport(images: { bars: Blob; heatmap: Blob | null }) {
    if (!batch || stale) return;
    const url = localizeShareUrl(comparisonLink(batch,metric),language);
    const bars = "grouped-bars.png";
    const heatmap = images.heatmap ? "difference-heatmap.png" : null;
    const files: { name: string; data: string | Blob }[] = [
      { name: "report.html", data: buildCrossEventReportHtml(batch,metric,url,{ bars,heatmap },language) },
      { name: bars, data: images.bars },
      { name: "cross-event-summary.csv", data: "\uFEFF" + buildCrossEventCsv(batch,language) },
      { name: "reproduce-link.txt", data: url + "\r\n" },
    ];
    if (images.heatmap && heatmap) files.push({ name: heatmap, data: images.heatmap });
    const zip = await makeZip(files);
    downloadBlob(zip,t("noah-mp-cross-event-report","noah-mp-跨事件对比报告"),".zip");
  }

  async function downloadPdf(images: { bars: Blob; heatmap: Blob | null }) {
    if (!batch || stale) return;
    const url = localizeShareUrl(comparisonLink(batch,metric),language);
    const { buildCrossEventPdf } = await import("./cross-event-pdf");
    const pdf = await buildCrossEventPdf(batch,metric,url,images,language);
    downloadBlob(pdf,t("noah-mp-cross-event-report","noah-mp-跨事件对比报告"),".pdf");
  }

  return <section id="run-cross-events" className="ml-white-panel xe-panel" aria-labelledby="xe-title">
    <header className="xe-header">
      <h2 id="xe-title">{t("Compare rainfall events","比较降雨事件")}</h2>
      <p>{t("Apply the same soil conditions and runoff schemes to multiple rainfall inputs.","在相同土壤条件下，用同一组径流方案模拟多场降雨。")}</p>
    </header>
    <div className="xe-controls">
      <fieldset className="xe-selection">
        <legend>{t("Rainfall inputs","降雨输入")}</legend>
        {groups.map(({ title, zh, cases }) => {
          const allChecked = cases.every(input => selection.has(input.id));
          const groupAction = allChecked ? "Clear all" : "Select all";
          const groupActionZh = allChecked ? "取消全选" : "全选";
          return <div key={title} className="xe-input-group">
            <div className="xe-group-header">
              <h3>{t(title,zh)}</h3>
              {cases.length > 1 && <button type="button" aria-label={t(`${groupAction} ${title.toLowerCase()}`,`${zh}：${groupActionZh}`)}
                onClick={() => setGroup(cases, !allChecked)}>{t(groupAction,groupActionZh)}</button>}
            </div>
            <div className="xe-case-list">
              {cases.map(input => <label className="xe-case" key={input.id}>
                <input type="checkbox" checked={selection.has(input.id)} onChange={() => toggle(input.id)}/>
                <span>
                  <strong>{caseLabel(input,language)}</strong>
                  <small><CaseSummary input={input} conditions={conditions}/></small>
                </span>
              </label>)}
            </div>
          </div>;
        })}
      </fieldset>
      <div className="xe-setup">
        <h3>{t("Shared runoff setup","共同的径流试验设置")}</h3>
        <SetupSummary baseline={baseline} comparisons={comparisons} conditions={conditions}/>
        <p>{t("Change schemes and soil settings in the runoff lab above.","可在上方径流实验中调整方案和土壤条件。")}</p>
        <p className="xe-drought-note">{t("Drought windows use station rainfall during documented regional droughts. The slider controls initial soil wetness. Simulated runoff can exceed rainfall when the column releases initial water storage.","干旱时段采用有区域干旱记录的时期内的站点降雨。初始土壤湿度由滑块设置。土柱释放初始蓄水时，模拟径流量可能超过降雨量。")}</p>
        <a className="xe-source-link" href="#event-sources">{t("Rainfall and drought sources","降雨与干旱资料来源")}</a>
      </div>
    </div>
    <div className="xe-actions">
      <button className="ml-export-button xe-run" type="button" disabled={!selected.length} onClick={calculate}>
        <Play size={15} aria-hidden="true"/>{stale ? t("Rerun comparison","重新运行对比") : t("Run comparison","运行对比")}
      </button>
      <button className="ml-export-button" type="button" disabled={!batch || stale} onClick={download}>
        <Download size={15} aria-hidden="true"/>{t("Cross-event CSV","跨事件对比 CSV")}
      </button>
      <button className="ml-export-button" type="button" disabled={!batch || stale} onClick={() => void copyComparison()}>
        <Link2 size={15} aria-hidden="true"/>{t("Copy cross-event link","复制跨事件对比链接")}
      </button>
      <span className="xe-selected-count">{selected.length
        ? t(selected.length + (selected.length === 1 ? " input selected" : " inputs selected"),`已选 ${selected.length} 项降雨输入`)
        : t("Select at least one rainfall input.","请至少选择一项降雨输入。")}</span>
    </div>
    {(shareFeedback || (batch && !stale && selection.has("custom"))) && <div className="ml-share-row">
      {shareFeedback && <p role={shareFeedback.url ? "status" : "alert"}>{t(shareFeedback.message,crossEventMessages[shareFeedback.message]??"无法为此次对比生成链接。")}</p>}
      {selection.has("custom") && <p>{t("The link includes the selected imported rainfall amounts and its event name.","链接包含选中的导入降雨量和事件名称。")}</p>}
      {shareFeedback?.url && <textarea rows={2} readOnly aria-label={t("Cross-event comparison link","跨事件对比链接")} value={localizeShareUrl(shareFeedback.url,language)}
        onFocus={event => event.currentTarget.select()}/>}
    </div>}
    {restoreInvalid && <p className="ml-export-error" role="alert">{t("This cross-event link could not be restored. Check that you have the complete link.","无法恢复此跨事件对比。请检查链接是否完整。")}</p>}
    {error && <p className="ml-export-error" role="alert">{t(error,crossEventMessages[error]??error)}</p>}
    {stale && <p className="xe-stale" role="status">{t("Inputs changed. The results below show the previous run. Rerun the comparison to update them and enable sharing and export.","输入已更改。下方仍显示上一次运行的结果。重新运行后可更新、分享和导出结果。")}</p>}
    {batch && <div className="xe-results" id="run-cross-event-results" data-shared={showShared}>
      <header>
        <h3>{stale ? t("Previous comparison","上次对比") : t("Comparison results","对比结果")}</h3>
        <p role="status">{showShared && t("Shared comparison loaded · ","已加载分享的对比 · ")}{t(`${batch.events.length} rainfall ${batch.events.length === 1 ? "input" : "inputs"} · ${batch.comparisons.length + 1} ${batch.comparisons.length === 0 ? "scheme" : "schemes"}`,`${batch.events.length} 项降雨输入 · ${batch.comparisons.length+1} 个方案`)}</p>
      </header>
      <SetupSummary {...batch}/>
      <CrossEventCharts batch={batch} exportEnabled={!stale} metricKey={metric} onMetricChange={setMetric}
        onDownloadReport={downloadReport} onDownloadPdf={downloadPdf}/>
      <CrossEventTable batch={batch}/>
      <MechanismExplanation batch={batch}/>
    </div>}
    <p className="xe-method">
      {t(`Total runoff sums simulated surface and subsurface runoff over each window. Peak rate uses their sum at the model time step. Peak elapsed time runs from the start of the event to the end of the first peak step. Station and imported simulations stop at the end of the rainfall record. Uniform rainfall includes ${drainHours} hours of drainage afterward. All runoff results come from the teaching soil column.`,`总径流为模拟时段内地表径流和地下径流的累计量之和。径流峰值为两种通量率之和在各计算步的最大值。峰值出现时间从事件开始计至首次达到峰值的计算步结束。站点和导入降雨模拟在记录结束时停止。均匀降雨结束后继续模拟 ${drainHours} 小时的排水。所有径流结果均来自演示土柱。`)}
    </p>
  </section>;
}
