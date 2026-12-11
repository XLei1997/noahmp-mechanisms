import { jsPDF } from "jspdf";
import type { Language } from "./i18n";

type Orientation = "portrait" | "landscape";
type TextOptions = { bold?: boolean; size?: number; muted?: boolean };
type TableOptions = { widths?: readonly number[] };
type Style = { bold: boolean; size: number; color: string };
type WrappedLine = { text: string; width: number };

const margin = 39;
const bottomMargin = 44;
const bodyStyle = { bold: false, size: 10.5, color: "#20362e" };
const secondaryColor = "#536860";
const linkColor = "#176450";
const standardText = /^[\x20-\x7e\xa0-\xff]*$/u;
const graphemes = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

export function createPdfLayout(language: Language = "en") {
  const pdf = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait", compress: true, putOnlyUsedFonts: true });
  const labName = language === "zh" ? "Noah-MP 物理过程实验室" : "Noah-MP Process Lab";
  pdf.setProperties({
    title: language === "zh" ? "Noah-MP 跨事件径流分析报告" : "Noah-MP Process Lab report",
    creator: labName,
  });
  let orientation: Orientation = "portrait";
  let y = margin;
  let raster: HTMLCanvasElement | undefined;

  const pageWidth = () => pdf.internal.pageSize.getWidth();
  const contentWidth = () => pageWidth() - 2 * margin;
  const contentBottom = () => pdf.internal.pageSize.getHeight() - bottomMargin;

  function pageBreak(nextOrientation: Orientation = orientation) {
    orientation = nextOrientation;
    pdf.addPage("a4", orientation);
    y = margin;
  }

  function ensureSpace(height: number) {
    if (y > margin && y + height > contentBottom()) pageBreak();
  }

  function applyFont(style: Style) {
    pdf.setFont("helvetica", style.bold ? "bold" : "normal");
    pdf.setFontSize(style.size);
  }

  function rasterContext(style: Style) {
    raster ??= document.createElement("canvas");
    const context = raster.getContext("2d");
    if (!context) throw new Error("The browser could not draw Unicode text in the report.");
    const weight = style.bold ? "700" : "400";
    context.font = `${weight} ${style.size}px Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`;
    context.textAlign = "left";
    context.textBaseline = "alphabetic";
    return context;
  }

  function measure(text: string, style: Style) {
    if (standardText.test(text)) {
      applyFont(style);
      return pdf.getTextWidth(text);
    }
    return rasterContext(style).measureText(text).width;
  }

  function wrap(text: string, width: number, style: Style): WrappedLine[] {
    const lines: WrappedLine[] = [];
    const push = (line: string) => lines.push({ text: line, width: measure(line, style) });
    for (const paragraph of text.split(/\r\n?|\n/u)) {
      let line = "";
      for (const word of paragraph.trim().split(/\s+/u)) {
        const next = line ? line + " " + word : word;
        if (measure(next, style) <= width) {
          line = next;
          continue;
        }
        if (line) push(line);
        line = word;
        if (measure(word, style) > width) {
          line = "";
          const parts = graphemes ? Array.from(graphemes.segment(word), part => part.segment) : Array.from(word);
          for (const part of parts) {
            if (line && measure(line + part, style) > width) {
              push(line);
              line = "";
            }
            line += part;
          }
        }
      }
      push(line);
    }
    return lines;
  }

  function paintLine(line: WrappedLine, x: number, baseline: number, style: Style, width: number) {
    if (!line.text) return;
    const scale = line.width > width ? width / line.width : 1;
    if (standardText.test(line.text)) {
      applyFont({ ...style, size: style.size * scale });
      pdf.setTextColor(style.color);
      pdf.text(line.text, x, baseline);
      return;
    }

    // PDF core fonts cover standard Western text. Keep a full Unicode line shaped by the browser.
    const metrics = rasterContext(style).measureText(line.text);
    const ascent = Math.max(style.size * .75, metrics.actualBoundingBoxAscent || 0);
    const descent = Math.max(style.size * .25, metrics.actualBoundingBoxDescent || 0);
    const left = Math.max(0, metrics.actualBoundingBoxLeft || 0);
    const right = Math.max(metrics.width, metrics.actualBoundingBoxRight || 0);
    const padding = 1;
    const density = 4;
    const canvas = raster!;
    canvas.width = Math.ceil((left + right + 2 * padding) * density);
    canvas.height = Math.ceil((ascent + descent + 2 * padding) * density);
    const context = rasterContext(style);
    context.scale(density, density);
    context.fillStyle = style.color;
    context.fillText(line.text, padding + left, padding + ascent);
    pdf.addImage(canvas.toDataURL("image/png"), "PNG",
      x - scale * (left + padding), baseline - scale * (ascent + padding),
      scale * canvas.width / density, scale * canvas.height / density, undefined, "FAST");
  }

  function writeLines(lines: readonly WrappedLine[], style: Style, leading: number, url?: string) {
    for (const line of lines) {
      ensureSpace(leading);
      paintLine(line, margin, y + style.size, style, contentWidth());
      if (url && line.text) {
        const width = Math.min(contentWidth(), line.width);
        pdf.setDrawColor(linkColor);
        pdf.setLineWidth(.4);
        pdf.line(margin, y + style.size + 1.4, margin + width, y + style.size + 1.4);
        pdf.link(margin, y, width, leading, { url });
      }
      y += leading;
    }
  }

  function heading(text: string, level: 1 | 2 | 3 = 2) {
    const size = level === 1 ? 23 : level === 2 ? 15.5 : 12;
    const style = { bold: true, size, color: "#174939" };
    const lines = wrap(text, contentWidth(), style);
    const leading = size * 1.23;
    const before = y > margin ? (level === 1 ? 13 : 9) : 0;
    ensureSpace(before + leading * lines.length + 26);
    if (y > margin) y += before;
    writeLines(lines, style, leading);
    y += 5;
  }

  function paragraph(text: string, options: TextOptions = {}) {
    const style = {
      bold: options.bold ?? bodyStyle.bold,
      size: options.size ?? bodyStyle.size,
      color: options.muted ? secondaryColor : bodyStyle.color,
    };
    const leading = style.size * 1.36;
    writeLines(wrap(text, contentWidth(), style), style, leading);
    y += 4;
  }

  function link(label: string, target: string) {
    const style = { ...bodyStyle, size: 9.5, color: linkColor };
    let url: string | undefined;
    try {
      const parsed = new URL(target);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") url = parsed.href;
    } catch {
      // Keep an invalid destination as readable text.
    }
    writeLines(wrap(label, contentWidth(), style), style, 13, url);
    y += 3;
  }

  function table(headers: readonly string[], rows: readonly (readonly string[])[], options: TableOptions = {}) {
    if (!headers.length) return;
    if (rows.some(row => row.length !== headers.length)) throw new Error("A report table row has the wrong number of cells.");
    const requested = options.widths;
    const proportions = requested?.length === headers.length && requested.every(value => Number.isFinite(value) && value > 0)
      ? requested : headers.map(() => 1);
    const tableWidth = contentWidth();
    const total = proportions.reduce((sum, value) => sum + value, 0);
    const widths = proportions.map(value => tableWidth * value / total);
    const pad = 5;
    const leading = 11.6;
    const style = { ...bodyStyle, size: 8.4 };
    const headerStyle = { ...style, bold: true, color: "#164634" };
    const layoutRow = (values: readonly string[], textStyle: Style) =>
      values.map((text, index) => wrap(text, Math.max(1, widths[index] - 2 * pad), textStyle));
    const header = layoutRow(headers, headerStyle);
    const lineCount = (cells: readonly WrappedLine[][]) => Math.max(1, ...cells.map(cell => cell.length));
    const headerHeight = lineCount(header) * leading + 2 * pad;
    const freshLineCapacity = Math.floor((contentBottom() - margin - headerHeight - 2 * pad) / leading);
    if (freshLineCapacity < 1) throw new Error("The report table header is too tall for the page.");

    function paintRow(cells: readonly WrappedLine[][], textStyle: Style, fill: string) {
      const height = lineCount(cells) * leading + 2 * pad;
      pdf.setFillColor(fill);
      pdf.rect(margin, y, tableWidth, height, "F");
      let x = margin;
      cells.forEach((cell, index) => {
        cell.forEach((line, lineIndex) =>
          paintLine(line, x + pad, y + pad + textStyle.size + lineIndex * leading, textStyle, Math.max(1, widths[index] - 2 * pad)));
        x += widths[index];
      });
      pdf.setDrawColor("#d9e4df");
      pdf.setLineWidth(.4);
      pdf.line(margin, y + height, margin + tableWidth, y + height);
      y += height;
    }

    const writeHeader = () => paintRow(header, headerStyle, "#e4f0e9");
    const nextTablePage = () => { pageBreak(); writeHeader(); };
    ensureSpace(headerHeight + leading + 2 * pad);
    writeHeader();
    rows.forEach((values, index) => {
      const cells = layoutRow(values, style);
      const count = lineCount(cells);
      for (let from = 0; from < count;) {
        let available = Math.floor((contentBottom() - y - 2 * pad) / leading);
        if (available < 1 || (from === 0 && count <= freshLineCapacity && count > available)) {
          nextTablePage();
          available = freshLineCapacity;
        }
        const end = Math.min(count, from + available);
        paintRow(cells.map(cell => cell.slice(from, end)), style, index % 2 ? "#f6f8f7" : "#ffffff");
        from = end;
      }
    });
    y += 9;
  }

  async function image(blob: Blob, label: string) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const size = pdf.getImageProperties(bytes);
    if (!size.width || !size.height) throw new Error("The report chart has no image dimensions.");
    const captionStyle = { ...bodyStyle, size: 9, bold: true };
    const caption = label ? wrap(label, contentWidth(), captionStyle) : [];
    const captionHeight = caption.length * 12 + (caption.length ? 5 : 0);
    const maxHeight = contentBottom() - margin - captionHeight;
    if (maxHeight <= 0) throw new Error("The report chart label is too tall to fit a page.");
    const scale = Math.min(contentWidth() / size.width, maxHeight / size.height);
    const width = size.width * scale;
    const height = size.height * scale;
    ensureSpace(captionHeight + height);
    writeLines(caption, captionStyle, 12);
    if (caption.length) y += 5;
    pdf.addImage(bytes, "PNG", margin + (contentWidth() - width) / 2, y, width, height, undefined, "FAST");
    y += height + 10;
  }

  function finish(): Blob {
    const pages = pdf.getNumberOfPages();
    for (let index = 1; index <= pages; index++) {
      pdf.setPage(index);
      const footerY = pdf.internal.pageSize.getHeight() - 24;
      pdf.setDrawColor("#d9e4df");
      pdf.setLineWidth(.5);
      pdf.line(margin, footerY - 10, pageWidth() - margin, footerY - 10);
      const footerStyle = { ...bodyStyle, size: 8.2, color: secondaryColor };
      paintLine({ text: labName, width: measure(labName, footerStyle) }, margin, footerY, footerStyle, contentWidth());
      applyFont(footerStyle);
      pdf.setTextColor(secondaryColor);
      pdf.text(index + " / " + pages, pageWidth() - margin, footerY, { align: "right" });
    }
    return pdf.output("blob");
  }

  return { heading, paragraph, link, table, image, pageBreak, finish };
}
