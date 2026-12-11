import { comparisonDash } from "./comparison";
import type { CrossEventBatch } from "./cross-event";
import type { Language } from "./i18n";
import { localizeEvent } from "./localize-data";
import type { DataLine } from "./plot";
import type { RainEvent } from "./rainfall";
import type { RunFrame } from "./runoff";
import type { RunId } from "./schemes";

type CurveMetadata = {
  metric: string;
  mode: "rate" | "cumulative";
  unit: string;
  forcing: RainEvent | null;
  difference?: boolean;
};
type BalanceField = {
  label: string;
  key: keyof RunFrame["totals"] | "totalRunoff";
  difference?: boolean;
};
type BalanceSnapshot = { id: RunId; frame: RunFrame };
type CurveLegendItem = Pick<DataLine, "label" | "color" | "comparison">;
type CsvCell = string | number | null | undefined;

function csvCell(value: CsvCell): string {
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  if (value == null) return "";
  // Custom event names may come from file names. Keep them inert in spreadsheet software.
  const text = /^[\t\r\n]|^\s*[=+\-@]/u.test(value) ? "'" + value : value;
  return /[",\r\n]/u.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}

function serializeCsv(headers: readonly string[], rows: Iterable<readonly CsvCell[]>) {
  let csv = headers.join(",") + "\r\n";
  for (const row of rows) csv += row.map(csvCell).join(",") + "\r\n";
  return csv;
}

function utcSampleTime(forcing: RainEvent | null, elapsedHours: number) {
  if (!forcing) return "";
  const time = new Date(forcing.start + Math.round(elapsedHours * 3_600_000));
  return Number.isFinite(time.getTime()) ? time.toISOString() : "";
}

function roleText(baseline: boolean, language: Language) {
  return language === "zh" ? (baseline ? "基准" : "对比") : (baseline ? "baseline" : "comparison");
}

function* curveRows(series: readonly DataLine[], metadata: CurveMetadata, language: Language): Iterable<readonly CsvCell[]> {
  const { metric, mode, unit, forcing, difference } = metadata;
  const event = forcing && localizeEvent(forcing, language);
  const chinese = language === "zh";
  const baseline = series.find(line => line.comparison === 0)?.label;
  const valueType = chinese ? (difference ? "相对基准差值" : "方案值") : (difference ? "difference_from_baseline" : "scheme_value");
  const modeLabel = chinese ? (mode === "rate" ? "速率" : "累计量") : mode;
  for (const line of series) {
    const role = line.comparison == null ? "" : roleText(line.comparison === 0, language);
    for (let i = 0; i < line.xs.length; i++) {
      const elapsed = line.xs[i];
      yield [
        elapsed, utcSampleTime(forcing, elapsed), line.label, role, baseline, metric, modeLabel, valueType, unit,
        line.values[i], forcing?.id ?? "demo", event?.title ?? (chinese ? "均匀降雨" : "Uniform rainfall"), event?.source?.url,
      ];
    }
  }
}

export function buildCurveCsv(series: readonly DataLine[], metadata: CurveMetadata, language: Language = "en") {
  return serializeCsv(language === "zh" ? [
    "模拟时长（h）", "采样时刻（UTC）", "方案", "对比角色", "基准方案", "指标", "显示方式",
    "数值类型", "单位", "数值", "降水输入 ID", "降水输入名称", "降水来源链接",
  ] : [
    "elapsed_hours", "sample_time_utc", "scheme", "comparison_role", "baseline_scheme", "metric", "mode",
    "value_type", "unit", "value", "forcing_id", "forcing_title", "precipitation_source_url",
  ], curveRows(series, metadata, language));
}

export function balanceValue(frame: RunFrame, key: BalanceField["key"]) {
  return key === "totalRunoff" ? frame.totals.surface + frame.totals.subsurface : frame.totals[key];
}

function* balanceRows(snapshots: readonly BalanceSnapshot[], fields: readonly BalanceField[], language: Language): Iterable<readonly CsvCell[]> {
  const baseline = snapshots[0];
  for (const [index, { id, frame }] of snapshots.entries()) {
    for (const { label, key, difference } of fields) {
      const value = balanceValue(frame, key);
      const delta = index > 0 && difference && frame.time === baseline.frame.time
        ? value - balanceValue(baseline.frame, key)
        : null;
      yield [frame.time, id, roleText(index === 0, language), baseline.id, label, value, delta];
    }
  }
}

export function buildBalanceCsv(snapshots: readonly BalanceSnapshot[], fields: readonly BalanceField[], language: Language = "en") {
  return serializeCsv(language === "zh" ? [
    "模拟时长（h）", "方案", "对比角色", "基准方案", "指标", "累计量（mm）", "相对基准差值（mm）",
  ] : [
    "elapsed_hours", "scheme", "comparison_role", "baseline_scheme", "metric", "cumulative_mm", "difference_to_baseline_mm",
  ], balanceRows(snapshots, fields, language));
}

function* crossEventRows(batch: CrossEventBatch, language: Language): Iterable<readonly CsvCell[]> {
  const { baseline, conditions } = batch;
  const chinese = language === "zh";
  for (const event of batch.events) {
    const { id, label, forcing } = event.input;
    const display = forcing && localizeEvent(forcing, language);
    const source = display?.source;
    const originalCredit = forcing?.source?.credit;
    const credit = chinese && source && originalCredit && source.credit !== originalCredit
      ? `${source.credit}（原文署名：${originalCredit}）`
      : source?.credit;
    const displayTitle = display?.source ? display.shortTitle : display?.title;
    const eventLabel = chinese ? displayTitle ?? "均匀降雨" : label;
    const forcingType = source ? (chinese ? "站点观测" : "observed_station")
      : forcing ? (chinese ? "导入序列（来源待确认）" : "imported_series_unverified")
      : (chinese ? "教学用均匀降雨" : "uniform_teaching_rainfall");
    const eventColumns = [
      id, eventLabel, forcingType, source ? display?.location : null, source?.label, source?.url, credit,
      utcSampleTime(forcing, 0), utcSampleTime(forcing, event.durationHours), forcing?.timeZone,
      forcing?.intervalMinutes, event.durationHours, event.stepMinutes, event.rainfallMm,
      forcing ? null : conditions.rain, forcing ? null : conditions.duration,
    ];
    for (const row of event.rows) {
      yield [
        ...eventColumns,
        row.scheme, roleText(row.scheme === baseline, language), baseline, chinese ? "Noah-MP 物理过程实验室教学土柱" : "Noah-MP Process Lab teaching soil column",
        row.totalRunoffMm, row.peakRunoffMmh, row.peakElapsedHours,
        row.peakElapsedHours == null ? null : utcSampleTime(forcing, row.peakElapsedHours),
        row.deltaTotalRunoffMm, row.deltaPeakRunoffMmh, row.deltaPeakHours,
        conditions.wetness, conditions.conductivity, conditions.boundary,
      ];
    }
  }
}

export function buildCrossEventCsv(batch: CrossEventBatch, language: Language = "en") {
  return serializeCsv(language === "zh" ? [
    "事件 ID", "事件名称", "降水输入类型", "降水站点",
    "降水来源", "降水来源链接", "降水数据署名",
    "事件开始时间（UTC）", "模拟结束时间（UTC）", "显示时区",
    "记录间隔（min）", "模拟时长（h）", "模型时间步长（min）", "累计降水（mm）",
    "均匀降雨雨强（mm/h）", "均匀降雨持续时间（h）",
    "方案", "对比角色", "基准方案", "径流模型",
    "累计径流深（mm）", "峰值径流率（mm/h）", "峰现时间（h）", "峰现时步结束时间（UTC）",
    "累计径流深差（mm）", "峰值径流率差（mm/h）", "峰现时间差（h）",
    "初始土壤湿度（%）", "饱和导水率（mm/h）", "RUN5 邻近含水层边界代码",
  ] : [
    "event_id", "event_title", "precipitation_input_type", "precipitation_station",
    "precipitation_source", "precipitation_source_url", "precipitation_credit",
    "event_start_utc", "simulation_end_utc", "display_time_zone",
    "record_interval_minutes", "simulation_window_hours", "simulation_step_minutes", "rainfall_mm",
    "uniform_rain_rate_mm_per_hour", "uniform_rain_duration_hours",
    "scheme", "comparison_role", "baseline_scheme", "runoff_model",
    "total_runoff_mm", "peak_runoff_mm_per_hour", "peak_elapsed_hours", "peak_step_end_utc",
    "delta_total_runoff_mm", "delta_peak_runoff_mm_per_hour", "delta_peak_hours",
    "initial_soil_wetness_percent", "saturated_hydraulic_conductivity_mm_per_hour", "run5_neighbor_boundary",
  ], crossEventRows(batch, language));
}

export function downloadBlob(blob: Blob, file: string, extension: ".csv" | ".png" | ".zip" | ".pdf") {
  const base = file.replace(/[<>:"/\\|?*\u0000-\u001f]/gu, "-").trim().slice(0, 140) || "noah-mp";
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = base.toLowerCase().endsWith(extension) ? base : base + extension;
  link.hidden = true;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function downloadCsv(csv: string, name: string) {
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  downloadBlob(blob, name, ".csv");
}

export function downloadCurveCsv(series: readonly DataLine[], metadata: CurveMetadata, name: string, language: Language = "en") {
  downloadCsv(buildCurveCsv(series, metadata, language), name);
}

export function downloadBalanceCsv(snapshots: readonly BalanceSnapshot[], fields: readonly BalanceField[], name: string, language: Language = "en") {
  downloadCsv(buildBalanceCsv(snapshots, fields, language), name);
}

export function downloadCrossEventCsv(batch: CrossEventBatch, language: Language = "en") {
  downloadCsv(buildCrossEventCsv(batch, language), language === "zh" ? "Noah-MP-跨事件对比结果.csv" : "noah-mp-cross-event-summary.csv");
}

const titleFont = "600 20px system-ui, sans-serif";
const legendFont = "13px system-ui, sans-serif";

function wrapTitle(context: CanvasRenderingContext2D, title: string, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of title.trim().split(/\s+/u)) {
    const next = line ? line + " " + word : word;
    if (line && context.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  return [...lines, line];
}

export async function downloadCurvePng(canvas: HTMLCanvasElement, title: string, legend: readonly CurveLegendItem[], file: string, language: Language = "en") {
  if (!canvas.width || !canvas.height) throw new Error("The runoff chart is still loading.");
  const image = document.createElement("canvas");
  const context = image.getContext("2d");
  if (!context) throw new Error("The browser could not prepare the chart image.");

  const scale = canvas.clientWidth ? Math.max(1, canvas.width / canvas.clientWidth) : 1;
  const chartWidth = canvas.width / scale;
  const chartHeight = canvas.height / scale;
  const contentWidth = Math.max(chartWidth, 320);
  const padding = 24;
  context.font = titleFont;
  const titleLines = wrapTitle(context, title, contentWidth);
  const titleHeight = titleLines.length * 27;
  const legendStart = padding + titleHeight + 29;
  context.font = legendFont;
  let left = 0;
  let row = 0;
  const legendItems = legend.map(item => {
    const label = item.comparison === 0 ? item.label + (language === "zh" ? "（基准）" : " (baseline)") : item.label;
    const width = Math.min(contentWidth, 33 + context.measureText(label).width);
    if (left && left + width > contentWidth) {
      left = 0;
      row++;
    }
    const position = { item, label, width, x: padding + left, y: legendStart + row * 21 };
    left += width + 22;
    return position;
  });
  const chartTop = legendItems.length ? legendStart + (row + 1) * 21 + 7 : legendStart;

  image.width = Math.ceil((contentWidth + padding * 2) * scale);
  image.height = Math.ceil((chartTop + chartHeight + padding) * scale);
  context.scale(scale, scale);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, image.width / scale, image.height / scale);
  context.fillStyle = "#193b33";
  context.font = titleFont;
  context.textBaseline = "top";
  titleLines.forEach((line, index) => context.fillText(line, padding, padding + index * 27, contentWidth));
  context.fillStyle = "#536970";
  context.font = legendFont;
  context.fillText(language === "zh" ? "Noah-MP 物理过程实验室 · 教学径流模拟" : "Noah-MP Process Lab · Teaching runoff simulation",
    padding, padding + titleHeight, contentWidth);
  context.textBaseline = "middle";
  for (const { item, label, width, x, y } of legendItems) {
    context.strokeStyle = item.color;
    context.lineWidth = item.comparison === 0 ? 3.2 : 2.3;
    context.setLineDash(item.comparison == null ? [] : comparisonDash(item.comparison));
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + 26, y);
    context.stroke();
    context.fillText(label, x + 33, y, width - 33);
  }
  const chartLeft = padding + (contentWidth - chartWidth) / 2;
  context.drawImage(canvas, chartLeft, chartTop, chartWidth, chartHeight);

  const blob = await new Promise<Blob>((resolve, reject) => {
    image.toBlob(png => {
      if (png) resolve(png);
      else reject(new Error("The browser could not encode the chart as a PNG."));
    }, "image/png");
  });
  downloadBlob(blob, file, ".png");
}
