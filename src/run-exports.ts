import { comparisonDash } from "./comparison";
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

function* curveRows(series: readonly DataLine[], metadata: CurveMetadata): Iterable<readonly CsvCell[]> {
  const { metric, mode, unit, forcing, difference } = metadata;
  const baseline = series.find(line => line.comparison === 0)?.label;
  const valueType = difference ? "difference_from_baseline" : "scheme_value";
  for (const line of series) {
    const role = line.comparison == null ? "" : line.comparison === 0 ? "baseline" : "comparison";
    for (let i = 0; i < line.xs.length; i++) {
      const elapsed = line.xs[i];
      yield [
        elapsed, utcSampleTime(forcing, elapsed), line.label, role, baseline, metric, mode, valueType, unit,
        line.values[i], forcing?.id ?? "demo", forcing?.title ?? "Uniform rainfall", forcing?.source?.url,
      ];
    }
  }
}

export function buildCurveCsv(series: readonly DataLine[], metadata: CurveMetadata) {
  return serializeCsv([
    "elapsed_hours", "sample_time_utc", "scheme", "comparison_role", "baseline_scheme", "metric", "mode",
    "value_type", "unit", "value", "forcing_id", "forcing_title", "precipitation_source_url",
  ], curveRows(series, metadata));
}

export function balanceValue(frame: RunFrame, key: BalanceField["key"]) {
  return key === "totalRunoff" ? frame.totals.surface + frame.totals.subsurface : frame.totals[key];
}

function* balanceRows(snapshots: readonly BalanceSnapshot[], fields: readonly BalanceField[]): Iterable<readonly CsvCell[]> {
  const baseline = snapshots[0];
  for (const [index, { id, frame }] of snapshots.entries()) {
    for (const { label, key, difference } of fields) {
      const value = balanceValue(frame, key);
      const delta = index > 0 && difference && frame.time === baseline.frame.time
        ? value - balanceValue(baseline.frame, key)
        : null;
      yield [frame.time, id, index === 0 ? "baseline" : "comparison", baseline.id, label, value, delta];
    }
  }
}

export function buildBalanceCsv(snapshots: readonly BalanceSnapshot[], fields: readonly BalanceField[]) {
  return serializeCsv([
    "elapsed_hours", "scheme", "comparison_role", "baseline_scheme", "metric", "cumulative_mm", "difference_to_baseline_mm",
  ], balanceRows(snapshots, fields));
}

function downloadBlob(blob: Blob, file: string, extension: ".csv" | ".png") {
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

export function downloadCurveCsv(series: readonly DataLine[], metadata: CurveMetadata, name: string) {
  downloadCsv(buildCurveCsv(series, metadata), name);
}

export function downloadBalanceCsv(snapshots: readonly BalanceSnapshot[], fields: readonly BalanceField[], name: string) {
  downloadCsv(buildBalanceCsv(snapshots, fields), name);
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

export async function downloadCurvePng(canvas: HTMLCanvasElement, title: string, legend: readonly CurveLegendItem[], file: string) {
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
    const label = item.comparison === 0 ? item.label + " (baseline)" : item.label;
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
  context.fillText("Noah-MP Process Lab · Teaching runoff simulation", padding, padding + titleHeight, contentWidth);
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
