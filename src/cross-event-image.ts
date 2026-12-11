import { downloadBlob } from "./run-exports";

type ChartLegendItem = { label: string; color: string; comparison?: number };

const titleFont = "650 21px system-ui, sans-serif";
const noteFont = "13px system-ui, sans-serif";
const legendFont = "600 13px system-ui, sans-serif";
const contextLabel = "Noah-MP Process Lab · Teaching runoff simulation";
const missingNote = "Em dashes indicate unavailable values. Zero marks identify computed zeros.";

function wrapText(context: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.trim().split(/\s+/u)) {
    const trial = line ? line + " " + word : word;
    if (line && context.measureText(trial).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function positionLegend(context: CanvasRenderingContext2D, legend: readonly ChartLegendItem[], contentWidth: number) {
  let x = 0;
  let row = 0;
  return legend.map(item => {
    const label = item.comparison === 0 ? item.label + " (baseline)" : item.label;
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
  svg: SVGSVGElement, title: string, legend: readonly ChartLegendItem[],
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
  context.font = titleFont;
  const titleLines = wrapText(context, title, contentWidth);
  const contextTop = padding + titleLines.length * 27;
  context.font = legendFont;
  const items = positionLegend(context, legend, contentWidth);
  const legendTop = contextTop + 26;
  const legendRows = items.length ? items[items.length - 1].row + 1 : 0;
  const chartTop = legendTop + (legendRows ? legendRows * 21 + 5 : 0);
  context.font = noteFont;
  const notes = wrapText(context, missingNote, contentWidth);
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
  context.fillText(contextLabel, padding, contextTop, contentWidth);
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
  svg: SVGSVGElement, title: string, legend: readonly ChartLegendItem[], filename: string,
): Promise<void> {
  const png = await buildCrossEventChartPng(svg, title, legend);
  downloadBlob(png, filename, ".png");
}
