import { downloadBlob } from "./run-exports";
import type { Language } from "./i18n";

type ChartLegendItem = { label: string; color: string; comparison?: number };

const fontFamily = 'system-ui, "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", sans-serif';
const titleFont = "650 21px " + fontFamily;
const noteFont = "13px " + fontFamily;
const legendFont = "600 13px " + fontFamily;
const exportText = {
  en: {
    context: "Noah-MP Process Lab · Teaching runoff simulation",
    missing: "Em dashes indicate unavailable values. Zero marks identify computed zeros.",
    baseline: " (baseline)",
  },
  zh: {
    context: "Noah-MP 物理过程实验室 · 径流教学模拟",
    missing: "长横线表示结果尚不可用。零值标记表示计算结果为零。",
    baseline: "（基准）",
  },
};

function wrapText(context: CanvasRenderingContext2D, text: string, width: number, language: Language) {
  const trimmed = text.trim();
  const pieces = language === "en" ? trimmed.split(/(\s+)/u)
    : typeof Intl.Segmenter === "function"
      ? Array.from(new Intl.Segmenter("zh", { granularity: "word" }).segment(trimmed), item => item.segment)
      : Array.from(trimmed);
  const lines: string[] = [];
  let line = "";
  for (const piece of pieces) {
    const trial = line + piece;
    if (line && context.measureText(trial).width > width) {
      lines.push(line.trimEnd());
      line = piece.trimStart();
    } else {
      line = line ? trial : trial.trimStart();
    }
  }
  if (line) lines.push(line.trimEnd());
  return lines;
}

function positionLegend(context: CanvasRenderingContext2D, legend: readonly ChartLegendItem[], contentWidth: number, baselineLabel: string) {
  let x = 0;
  let row = 0;
  return legend.map(item => {
    const label = item.comparison === 0 ? item.label + baselineLabel : item.label;
    const width = Math.min(contentWidth, 22 + context.measureText(label).width);
    if (x && x + width > contentWidth) {
      x = 0;
      row++;
    }
    const position = { ...item, label, x, row, width };
    x += width + 19;
    return position;
  });
}

async function drawSvg(
  context: CanvasRenderingContext2D,
  svg: SVGSVGElement,
  x: number, y: number, width: number, height: number, scale: number,
) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttributeNS("http://www.w3.org/2000/xmlns/", "xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(Math.ceil(width * scale)));
  copy.setAttribute("height", String(Math.ceil(height * scale)));
  const source = new XMLSerializer().serializeToString(copy);
  const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    context.drawImage(image, x, y, width, height);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function buildCrossEventChartPng(
  svg: SVGSVGElement, title: string, legend: readonly ChartLegendItem[], language: Language = "en",
): Promise<Blob> {
  // Use the full vector viewport even when the on-screen chart has horizontal scrolling.
  const { width: chartWidth, height: chartHeight } = svg.viewBox.baseVal;
  if (!Number.isFinite(chartWidth) || !Number.isFinite(chartHeight) || chartWidth <= 0 || chartHeight <= 0) {
    throw new Error("The comparison chart is still loading.");
  }
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The browser could not prepare the comparison chart image.");

  const padding = 24;
  const contentWidth = Math.max(320, chartWidth);
  const labels = exportText[language];
  context.font = titleFont;
  const titleLines = wrapText(context, title, contentWidth, language);
  const contextTop = padding + titleLines.length * 27;
  context.font = legendFont;
  const items = positionLegend(context, legend, contentWidth, labels.baseline);
  const legendTop = contextTop + 26;
  const legendRows = items.length ? items[items.length - 1].row + 1 : 0;
  const chartTop = legendTop + (legendRows ? legendRows * 21 + 5 : 0);
  context.font = noteFont;
  const notes = wrapText(context, labels.missing, contentWidth, language);
  const noteTop = chartTop + chartHeight + 12;
  const width = contentWidth + padding * 2;
  const height = noteTop + notes.length * 18 + padding;
  const scale = Math.min(2, 4096 / Math.max(width, height));

  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  context.scale(scale, scale);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width / scale, canvas.height / scale);
  context.fillStyle = "#193b33";
  context.textBaseline = "top";
  context.font = titleFont;
  titleLines.forEach((line, index) => context.fillText(line, padding, padding + index * 27, contentWidth));
  context.fillStyle = "#536970";
  context.font = noteFont;
  context.fillText(labels.context, padding, contextTop, contentWidth);
  notes.forEach((line, index) => context.fillText(line, padding, noteTop + index * 18, contentWidth));

  context.font = legendFont;
  context.textBaseline = "middle";
  for (const item of items) {
    const x = padding + item.x;
    const y = legendTop + 10 + item.row * 21;
    context.fillStyle = item.color;
    context.fillRect(x + 1, y - 6, 12, 12);
    if (item.comparison === 0) {
      context.strokeStyle = "#263b35";
      context.strokeRect(x + .5, y - 6.5, 13, 13);
    }
    context.fillStyle = "#263b35";
    context.fillText(item.label, x + 22, y, item.width - 22);
  }

  const chartLeft = padding + (contentWidth - chartWidth) / 2;
  await drawSvg(context, svg, chartLeft, chartTop, chartWidth, chartHeight, scale);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error("The browser could not encode the comparison chart as a PNG."));
    }, "image/png");
  });
}

export async function downloadCrossEventChartPng(
  svg: SVGSVGElement, title: string, legend: readonly ChartLegendItem[], filename: string, language: Language = "en",
): Promise<void> {
  const png = await buildCrossEventChartPng(svg, title, legend, language);
  downloadBlob(png, filename, ".png");
}
