import { useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { Download } from "lucide-react";
import { comparisonColor } from "./comparison";
import type { CrossEventBatch, CrossEventMetrics, CrossEventResult } from "./cross-event";
import { dateAt } from "./rainfall";
import { buildCrossEventChartPng, downloadCrossEventChartPng } from "./cross-event-image";
import { useTranslation } from "./i18n";
import type { Language } from "./i18n";
import { localizeEvent } from "./localize-data";
import "./cross-event-charts.css";

const metrics = {
  total: { label: "Total runoff", zh: "累计径流", unit: "mm", value: "totalRunoffMm", difference: "deltaTotalRunoffMm" },
  peak: { label: "Peak runoff rate", zh: "峰值径流率", unit: "mm/h", value: "peakRunoffMmh", difference: "deltaPeakRunoffMmh" },
  timing: { label: "Peak elapsed time", zh: "起始至峰现时间", unit: "h", value: "peakElapsedHours", difference: "deltaPeakHours" },
} as const;
export type CrossEventMetric = keyof typeof metrics;
type Metric = Omit<(typeof metrics)[CrossEventMetric], "label" | "unit"> & { label: string; unit: string };
type Chart = "bars" | "heatmap";
type Report = "report" | "pdf";
type ReportImages = { bars: Blob; heatmap: Blob | null };

const shortEvents: Record<string, readonly [string, string, string]> = {
  "zhengzhou-2021": ["Zhengzhou", "郑州", "2021"],
  "harvey-2017": ["Harvey", "哈维", "2017"],
  "germany-2021": ["W. Germany", "德国西部", "2021"],
  "hagibis-2019": ["Hagibis", "海贝思", "2019"],
  "california-drought-2014": ["Yosemite, CA", "加州优胜美地", "2014"],
  "texas-drought-2011": ["Austin area, TX", "得州奥斯汀", "2011"],
  "central-plains-drought-2012": ["Lincoln, NE", "内布拉斯加林肯", "2012"],
  demo: ["Uniform rainfall", "均匀降雨", ""],
};

const ink = "#284b40";
const subdued = "#4d695f";
const rule = "#e2ebe5";
const edge = "#a7bcaf";
const paper = "#ffffff";
const fontFamily = 'system-ui, "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';
const numberFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, useGrouping: false });
const bounds = {
  closed: ["closed aquifer boundary", "关闭含水层侧向交换"],
  higher: ["higher neighboring head", "相邻含水层水头较高"],
  lower: ["lower neighboring head", "相邻含水层水头较低"],
} as const;

function numberText(value: number) {
  const magnitude = Math.abs(value);
  return magnitude > 99999 || (magnitude > 0 && magnitude < 0.01)
    ? value.toExponential(2)
    : numberFormatter.format(value);
}

function signedText(value: number) {
  if (value === 0) return "0";
  return (value > 0 ? "+" : "−") + numberText(Math.abs(value));
}

function roundedLimit(value: number) {
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const rounded = Math.ceil(value / magnitude) * magnitude;
  return Number.isFinite(rounded) && rounded > value ? rounded : value;
}

function eventLabel(event: CrossEventResult, language: Language) {
  if (language === "en") return event.input.label;
  if (!event.input.forcing) return "均匀降雨";
  const localized = localizeEvent(event.input.forcing, language);
  return localized.source ? localized.shortTitle : localized.title;
}

function eventLines(event: CrossEventResult, language: Language): readonly [string, string] {
  const short = shortEvents[event.input.id];
  const name = short ? short[language === "zh" ? 1 : 0] : eventLabel(event, language);
  const year = short?.[2];
  const limit = /\p{Script=Han}/u.test(name) ? 8 : 19;
  const displayName = name.length > limit ? name.slice(0, limit - 1) + "…" : name;
  return [displayName, (year ? year + " · " : "") + numberText(event.durationHours) + (language === "zh" ? " 小时" : " h")];
}

function heatColor(value: number, limit: number) {
  const fraction = limit ? Math.min(1, Math.abs(value) / limit) : 0;
  const from = [242, 245, 242];
  const to = value < 0 ? [34, 82, 135] : [156, 66, 30];
  const rgb = from.map((start, i) => Math.round(start + (to[i] - start) * fraction));
  const linear = rgb.map(channel => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  return { fill: "rgb(" + rgb.join(",") + ")", text: luminance < 0.179 ? "#ffffff" : "#000000" };
}

type Datum = {
  id: string;
  event: CrossEventResult;
  row: CrossEventMetrics;
  reference: CrossEventMetrics;
  schemeIndex: number;
};

function reading(datum: Datum, metric: Metric, chart: Chart, language: Language) {
  const field = chart === "bars" ? metric.value : metric.difference;
  const value = datum.row[field];
  if (value !== null) return (chart === "bars" ? numberText(value) : signedText(value)) + " " + metric.unit;
  const noPeak = datum.row.peakRunoffMmh === 0 || (chart === "heatmap" && datum.reference.peakRunoffMmh === 0);
  if (metric.value === "peakElapsedHours" && noPeak) return language === "zh" ? "不适用 · 无正径流峰值" : "N/A · No positive peak";
  return language === "zh" ? "待确认" : "Unconfirmed";
}

function useMarks(data: readonly Datum[], columns: number) {
  const svg = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [lastFocus, setLastFocus] = useState<string | null>(null);
  const selected = hover ?? focus ?? pinned;
  const active = data.find(point => point.id === selected);
  const tabId = data.some(point => point.id === lastFocus) ? lastFocus : data[0]?.id;

  function toggle(id: string) {
    setPinned(current => current === id ? null : id);
  }

  function props(id: string, index: number, label: string) {
    function onKeyDown(event: KeyboardEvent<SVGGElement>) {
      const movement: Record<string, number> = {
        ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns,
      };
      const offset = movement[event.key];
      if (offset !== undefined || event.key === "Home" || event.key === "End") {
        event.preventDefault();
        const next = event.key === "Home" ? 0 : event.key === "End" ? data.length - 1 : index + offset;
        if (next >= 0 && next < data.length) svg.current?.querySelectorAll<SVGGElement>("[data-chart-mark]")[next]?.focus();
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        toggle(id);
      } else if (event.key === "Escape") {
        setHover(null);
        setFocus(null);
        setPinned(null);
      }
    }
    return {
      role: "button", tabIndex: id === tabId ? 0 : -1, className: "xec-mark",
      "aria-label": label, "aria-pressed": id === pinned, "data-chart-mark": "", "data-active": id === active?.id,
      onPointerEnter: (event: PointerEvent<SVGGElement>) => { if (event.pointerType !== "touch") setHover(id); },
      onPointerLeave: () => setHover(current => current === id ? null : current),
      onFocus: () => { setFocus(id); setLastFocus(id); },
      onBlur: () => setFocus(current => current === id ? null : current),
      onClick: () => toggle(id),
      onKeyDown,
    };
  }
  return { svg, active, props };
}

type MarkControls = ReturnType<typeof useMarks>;

function MarkReadout({ point, metric, chart }: { point: Datum | undefined; metric: Metric; chart: Chart }) {
  const { language, t } = useTranslation();
  const clock = point?.event.input.forcing;
  const peakHours = point?.row.peakElapsedHours;
  const showClock = metric.value === "peakElapsedHours" && clock && peakHours != null && chart === "bars";
  return <div className="xec-readout" aria-live="polite">
    {point ? <>
      <strong>{eventLabel(point.event, language)} · {point.row.scheme}{point.schemeIndex === 0 ? t(" (baseline)", "（基准）") : ""}</strong>
      <span>{reading(point, metric, chart, language)}{showClock ? " · " + dateAt(clock, peakHours) + " " + localizeEvent(clock, language).clockLabel : ""}</span>
    </> : <span>{t("Hover, tap, or focus a mark. Use arrow keys to move between values.", "悬停、轻触或聚焦图形标记查看数值。用方向键切换。")}</span>}
  </div>;
}

function GroupedBars({ batch, data, metric, controls }: {
  batch: CrossEventBatch; data: Datum[]; metric: Metric; controls: MarkControls;
}) {
  const { language, t } = useTranslation();
  const schemeCount = batch.comparisons.length + 1;
  const left = 56, right = 15, top = 28, base = 222, height = 270;
  const width = Math.max(435, left + right + batch.events.length * Math.max(110, schemeCount * 18 + 25));
  const groupWidth = (width - left - right) / batch.events.length;
  const slot = Math.min(29, (groupWidth - 18) / schemeCount);
  const barWidth = Math.min(20, slot - 4);
  const groupAt = (eventIndex: number) => left + (eventIndex + 0.5) * groupWidth;
  const highest = Math.max(0, ...data.map(({ row }) => row[metric.value]).filter(value => value !== null));
  const limit = roundedLimit(highest) || 1;
  return <svg className="xec-svg" ref={controls.svg} role="group" aria-label={t(metric.label + " grouped bars by event", "各事件" + metric.label + "分组柱状图")}
    viewBox={`0 0 ${width} ${height}`} width={width} height={height} style={{minWidth: width}}
    fontFamily={fontFamily} fontSize={12} fill={ink}>
    <rect width={width} height={height} fill={paper}/>
    <text x={left} y={15} fontSize={12} fill={subdued}>{metric.label} ({metric.unit})</text>
    {[1, 0.75, 0.5, 0.25, 0].map(tick => {
      const y = base - tick * (base - top);
      return <g key={tick} aria-hidden="true">
        <line x1={left} x2={width - right} y1={y} y2={y} stroke={tick === 0 ? edge : rule}/>
        <text x={left - 7} y={y + 4} textAnchor="end" fontSize={10} fill={subdued}>{numberText(limit * tick)}</text>
      </g>;
    })}
    {batch.events.map((event, eventIndex) => {
      const [label, detail] = eventLines(event, language);
      return <text key={event.input.id} x={groupAt(eventIndex)} y={241} textAnchor="middle" fontWeight={650}>
        <tspan x={groupAt(eventIndex)}>{label}</tspan>
        {detail && <tspan x={groupAt(eventIndex)} dy={15} fontSize={10} fontWeight={400} fill={subdued}>{detail}</tspan>}
      </text>;
    })}
    {data.map((point, index) => {
      const eventIndex = Math.floor(index / schemeCount);
      const x = groupAt(eventIndex) + (point.schemeIndex - (schemeCount - 1) / 2) * slot;
      const value = point.row[metric.value];
      const color = comparisonColor(point.schemeIndex);
      const barHeight = value === null ? 0 : value / limit * (base - top);
      const label = eventLabel(point.event, language) + " · " + point.row.scheme + (point.schemeIndex === 0 ? t(" (baseline)", "（基准）") : "") + " · " + reading(point, metric, "bars", language);
      return <g key={point.id} {...controls.props(point.id, index, label)}>
        <title>{label}</title>
        <rect x={x - slot / 2} y={top - 4} width={slot} height={base - top + 10} fill="transparent"/>
        {value === null ? <>
          <rect x={x - barWidth / 2} y={base - 19} width={barWidth} height={15} rx={2} fill="#f8faf8" stroke={edge} strokeDasharray="2 2"/>
          <text x={x} y={base - 8} textAnchor="middle" fontSize={10} fill={subdued}>—</text>
        </> : value === 0
          ? <circle cx={x} cy={base - 2} r={3} fill={color}/>
          : <rect x={x - barWidth / 2} y={base - barHeight} width={barWidth} height={barHeight} rx={1}
            fill={color} stroke={point.schemeIndex === 0 ? "#19483e" : "none"} strokeWidth={1}/>}
        <rect className="xec-mark-outline" x={x - slot / 2 + 1} y={top - 3} width={slot - 2}
          height={base - top + 8} rx={3} fill="none" stroke="transparent" strokeWidth={1.5} pointerEvents="none"/>
      </g>;
    })}
  </svg>;
}

function DifferenceHeatmap({ batch, data, metric, controls }: {
  batch: CrossEventBatch; data: Datum[]; metric: Metric; controls: MarkControls;
}) {
  const { language, t } = useTranslation();
  const left = 52, right = 14, top = 52, cellHeight = 33;
  const columns = batch.events.length;
  const rows = batch.comparisons.length;
  const width = Math.max(435, left + right + columns * 114);
  const height = top + rows * cellHeight + 60;
  const columnWidth = (width - left - right) / columns;
  const limit = Math.max(0, ...data.map(({ row }) => row[metric.difference])
    .filter(value => value !== null).map(value => Math.abs(value)));
  const known = data.some(({ row }) => row[metric.difference] !== null);
  const keyWidth = Math.min(270, width - left - right);
  const keyY = height - 42;
  return <svg className="xec-svg" ref={controls.svg} role="group" aria-label={t(metric.label + " differences from each event's " + batch.baseline + " baseline", "各事件" + metric.label + "相对基准 " + batch.baseline + " 的差值")}
    viewBox={`0 0 ${width} ${height}`} width={width} height={height} style={{minWidth: width}}
    fontFamily={fontFamily} fontSize={12} fill={ink}>
    <rect width={width} height={height} fill={paper}/>
    <text x={left} y={15} fontSize={12} fill={subdued}>{t("Scheme − " + batch.baseline + " in the same event", "同一事件内对照方案 − " + batch.baseline)} ({metric.unit})</text>
    {batch.events.map((event, col) => {
      const [label, detail] = eventLines(event, language);
      const x = left + (col + 0.5) * columnWidth;
      return <text key={event.input.id} x={x} y={33} textAnchor="middle" fontWeight={650}>
        <tspan x={x}>{label}</tspan>
        {detail && <tspan x={x} dy={13} fontSize={10} fontWeight={400} fill={subdued}>{detail}</tspan>}
      </text>;
    })}
    {batch.comparisons.map((scheme, index) =>
      <text key={scheme} x={left - 7} y={top + index * cellHeight + 20} textAnchor="end" fontWeight={650}>{scheme}</text>
    )}
    {data.map((point, index) => {
      const x = left + (index % columns) * columnWidth + 2;
      const y = top + (point.schemeIndex - 1) * cellHeight + 2;
      const value = point.row[metric.difference];
      const colors = value === null ? { fill: "#f8faf8", text: subdued } : heatColor(value, limit);
      const label = eventLabel(point.event, language) + " · " + point.row.scheme + t(" minus ", " 减去 ") + batch.baseline + " · " + reading(point, metric, "heatmap", language);
      return <g key={point.id} {...controls.props(point.id, index, label)}>
        <title>{label}</title>
        <rect x={x} y={y} width={columnWidth - 4} height={cellHeight - 4} rx={3} fill={colors.fill}
          stroke={value === null ? edge : "none"} strokeDasharray={value === null ? "3 2" : undefined}/>
        <text x={x + (columnWidth - 4) / 2} y={y + 19} textAnchor="middle" fill={colors.text} fontWeight={600}>
          {value === null ? "—" : signedText(value)}
        </text>
        <rect className="xec-mark-outline" x={x + 1} y={y + 1} width={columnWidth - 6} height={cellHeight - 6}
          rx={3} fill="none" stroke="transparent" strokeWidth={1.5} pointerEvents="none"/>
      </g>;
    })}
    {limit > 0 ? <>
      {Array.from({ length: 25 }, (_, index) => {
        const scaled = (index / 12 - 1) * limit;
        return <rect key={index} x={left + index * keyWidth / 25} y={keyY} width={keyWidth / 25 + 0.15}
          height={9} fill={heatColor(scaled, limit).fill}/>;
      })}
      <text x={left} y={keyY + 23} fill={subdued}>{signedText(-limit)}</text>
      <text x={left + keyWidth / 2} y={keyY + 23} textAnchor="middle" fill={subdued}>0</text>
      <text x={left + keyWidth} y={keyY + 23} textAnchor="end" fill={subdued}>{signedText(limit)} {metric.unit}</text>
    </> : <text x={left} y={keyY + 4} fontSize={12} fill={subdued}>
      {known ? t("All available differences are zero.", "所有可计算的差值均为零。") : t("Differences are unavailable for this metric.", "该指标的差值尚不可用。")}
    </text>}
  </svg>;
}

export default function CrossEventCharts({ batch, exportEnabled, metricKey, onMetricChange, onDownloadReport, onDownloadPdf }: {
  batch: CrossEventBatch;
  exportEnabled: boolean;
  metricKey: CrossEventMetric;
  onMetricChange: (metric: CrossEventMetric) => void;
  onDownloadReport?: (images: ReportImages) => Promise<void>;
  onDownloadPdf?: (images: ReportImages) => Promise<void>;
}) {
  const { language, t } = useTranslation();
  const [saving, setSaving] = useState<Chart | Report | null>(null);
  const [message, setMessage] = useState("");
  const activeMetric = metrics[metricKey];
  const metric: Metric = {
    ...activeMetric,
    label: t(activeMetric.label, activeMetric.zh),
    unit: activeMetric.unit === "h" ? t("h", "小时") : activeMetric.unit,
  };
  const schemes = [batch.baseline, ...batch.comparisons];
  const data = batch.events.flatMap(event => event.rows.map((row, schemeIndex) => ({
    id: event.input.id + "/" + row.scheme, event, row, reference: event.rows[0], schemeIndex,
  })));
  const differenceData = schemes.slice(1).flatMap(scheme => data.filter(point => point.row.scheme === scheme));
  const bars = useMarks(data, schemes.length);
  const heatmap = useMarks(differenceData, batch.events.length);
  const legend = schemes.map((label, comparison) => ({ label, color: comparisonColor(comparison), comparison }));
  if (!batch.events.length) return null;

  function setMetric(key: CrossEventMetric) {
    onMetricChange(key);
    setMessage("");
  }

  function chartTitle(chart: Chart) {
    const { wetness, conductivity, boundary } = batch.conditions;
    const [boundaryEnglish, boundaryChinese] = bounds[boundary];
    const setup = t(
      wetness + "% initial soil wetness · Ksat " + conductivity + " mm/h",
      "初始土壤湿润度 " + wetness + "% · 饱和导水率 " + conductivity + " mm/h",
    ) + (schemes.includes("RUN5") ? " · RUN5 " + t(boundaryEnglish, boundaryChinese) : "");
    const title = chart === "bars"
      ? t(metric.label + " by rainfall event", "各降水事件的" + metric.label)
      : t(metric.label + " difference by rainfall event", "各降水事件的" + metric.label + "差值");
    return title + " · " + setup;
  }

  async function download(chart: Chart) {
    const svg = chart === "bars" ? bars.svg.current : heatmap.svg.current;
    if (!exportEnabled || !svg || saving) return;
    setMessage("");
    setSaving(chart);
    try {
      await downloadCrossEventChartPng(svg, chartTitle(chart), chart === "bars" ? legend : [],
        "noah-mp-cross-event-" + metricKey + "-" + chart + ".png", language);
    } catch {
      setMessage(t("The chart could not be downloaded. Try exporting it again.", "图表下载失败。请重新导出。"));
    } finally {
      setSaving(null);
    }
  }

  async function downloadReport(format: Report) {
    const saveReport = format === "pdf" ? onDownloadPdf : onDownloadReport;
    const barsSvg = bars.svg.current;
    const heatmapSvg = differenceData.length ? heatmap.svg.current : null;
    if (!exportEnabled || saving || !saveReport || !barsSvg || (differenceData.length && !heatmapSvg)) return;
    setMessage("");
    setSaving(format);
    try {
      // Each rasterizer snapshots its SVG synchronously before starting image decoding.
      const [barImage, heatmapImage] = await Promise.all([
        buildCrossEventChartPng(barsSvg, chartTitle("bars"), legend, language),
        heatmapSvg ? buildCrossEventChartPng(heatmapSvg, chartTitle("heatmap"), [], language) : null,
      ]);
      await saveReport({ bars: barImage, heatmap: heatmapImage });
    } catch {
      setMessage(format === "pdf"
        ? t("The PDF report could not be downloaded. Try exporting it again.", "PDF 报告下载失败。请重新导出。")
        : t("The comparison report could not be downloaded. Try exporting it again.", "对比报告下载失败。请重新导出。"));
    } finally {
      setSaving(null);
    }
  }

  return <section className="xec-panel" aria-labelledby="xec-title">
    <div className="xec-toolbar">
      <h4 id="xec-title">{t("Cross-event charts", "跨事件对比图")}</h4>
      <label className="xec-metric">
        <span>{t("Chart metric", "图表指标")}</span>
        <select value={metricKey} disabled={saving === "report" || saving === "pdf"} onChange={event => setMetric(event.target.value as CrossEventMetric)}>
          {Object.entries(metrics).map(([key, item]) => <option key={key} value={key}>{t(item.label, item.zh)} ({item.unit === "h" ? t("h", "小时") : item.unit})</option>)}
        </select>
      </label>
      {(onDownloadReport || onDownloadPdf) && <div className="xec-report-actions" role="group" aria-label={t("Comparison report downloads", "下载对比报告")}>
        {onDownloadReport && <button className="ml-export-button" type="button" onClick={() => void downloadReport("report")}
          disabled={!exportEnabled || saving !== null} aria-label={t("Download comparison report", "下载对比报告")} aria-busy={saving === "report"}>
          <Download size={15} aria-hidden="true"/>{saving === "report" ? t("Preparing report…", "正在生成报告…") : t("Download comparison report", "下载对比报告")}
        </button>}
        {onDownloadPdf && <button className="ml-export-button" type="button" onClick={() => void downloadReport("pdf")}
          disabled={!exportEnabled || saving !== null} aria-label={t("Download PDF report", "下载 PDF 报告")} aria-busy={saving === "pdf"}>
          <Download size={15} aria-hidden="true"/>{saving === "pdf" ? t("Preparing PDF…", "正在生成 PDF…") : t("Download PDF report", "下载 PDF 报告")}
        </button>}
      </div>}
    </div>
    {message && <p className="ml-export-error" role="alert">{message}</p>}
    <div className="xec-charts" data-stack={batch.events.length > 4 || schemes.length > 5}>
      <figure className="xec-card">
        <figcaption>
          <strong>{t("Runoff by event and scheme", "各事件各方案的径流表现")}</strong>
          <button className="ml-export-button" type="button" onClick={() => void download("bars")} disabled={!exportEnabled || saving !== null} aria-label={t("Download grouped bar chart PNG", "下载分组柱状图 PNG")}>
            <Download size={14} aria-hidden="true"/>{saving === "bars" ? t("Preparing…", "正在生成…") : "PNG"}
          </button>
        </figcaption>
        <div className="xec-legend" aria-label={t("Runoff schemes", "径流方案")}>
          {legend.map(({ label, color, comparison }) => <span key={label}><i style={{ backgroundColor: color }}/>
            {label}{comparison === 0 ? t(" baseline", "（基准）") : ""}</span>)}
        </div>
        <div className="xec-scroll" role="region" aria-label={t("Grouped bars", "分组柱状图")}>
          <GroupedBars batch={batch} data={data} metric={metric} controls={bars}/>
        </div>
        <MarkReadout point={bars.active} metric={metric} chart="bars"/>
      </figure>
      <figure className="xec-card">
        <figcaption>
          <strong>{t("Differences from baseline", "相对基准方案的差值")}</strong>
          <button className="ml-export-button" type="button" onClick={() => void download("heatmap")} disabled={!exportEnabled || saving !== null || !differenceData.length} aria-label={t("Download difference heatmap PNG", "下载差值热图 PNG")}>
            <Download size={14} aria-hidden="true"/>{saving === "heatmap" ? t("Preparing…", "正在生成…") : "PNG"}
          </button>
        </figcaption>
        <p className="xec-context">{t(batch.baseline + " reference calculated within each event", "以同一事件的 " + batch.baseline + " 为参照")}</p>
        {differenceData.length ? <>
          <div className="xec-scroll" role="region" aria-label={t("Difference heatmap", "差值热图")}>
            <DifferenceHeatmap batch={batch} data={differenceData} metric={metric} controls={heatmap}/>
          </div>
          <MarkReadout point={heatmap.active} metric={metric} chart="heatmap"/>
        </> : <div className="xec-empty">{t("Add a comparison scheme and rerun the events to calculate differences.", "添加一个对照方案并重新运行各事件后即可计算差值。")}</div>}
      </figure>
    </div>
    <p className="xec-note">
      {t("Dashed cells and marks indicate unavailable values. A dot on the bars or a 0 in the heatmap represents zero.", "虚线标记表示结果尚不可用。柱状图的圆点和热图中的 0 表示计算值为零。")}
      {metricKey === "total" && t(" Totals use each event’s displayed simulation window.", " 累计径流按各事件图中所示的模拟时段统计。")}
      {metricKey === "timing" && t(" Peak elapsed time uses the end of the first peak step from each event’s start.", " 峰现时间从事件开始计至首次出现峰值的时步末。")}
    </p>
  </section>;
}
