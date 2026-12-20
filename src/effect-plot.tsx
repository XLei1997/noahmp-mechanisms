import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Download } from "lucide-react";
import { comparisonColor } from "./comparison";
import { useTranslation } from "./i18n";
import "./effect-plot.css";

type Props = {
  matrix: number[][];
  rows: string[];
  columns: string[];
  settings: string[];
  context: string;
  unit: string;
  metric: string;
  row: number;
  col: number;
  onPick: (row: number, col: number) => void;
};

const top = 26, bottom = 184, height = 237;

function format(value: number) {
  if (!Number.isFinite(value)) return "?";
  if (value === 0) return "0";
  if (value < .001 || value >= 100000) return value.toExponential(2);
  return String(Number(value.toPrecision(4)));
}

function scale(maximum: number) {
  if (!maximum) return { ceiling: 1, ticks: [0] };
  const power = 10 ** Math.floor(Math.log10(maximum / 6));
  if (!power || !Number.isFinite(power * 10)) return { ceiling: maximum, ticks: [0, maximum] };
  const step = ([1, 2, 2.5, 5, 10].find(n => n * power >= maximum / 6) ?? 10) * power;
  const count = Math.ceil(maximum / step);
  return { ceiling: step * count, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
}

export default function EffectPlot({ matrix, rows, columns, settings, context, unit, metric, row, col, onPick }: Props) {
  const { t } = useTranslation();
  const scroll = useRef<HTMLDivElement>(null);
  const chart = useRef<SVGSVGElement>(null);
  const [viewport, setViewport] = useState(620);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [hover, setHover] = useState<[number, number] | null>(null);
  const confirmed = (value: number) => Number.isFinite(value) && value >= 0;
  const values = matrix.flat().filter(confirmed);
  const { ceiling, ticks } = scale(Math.max(0, ...values));
  const incomplete = values.length !== rows.length * columns.length;
  const unknown = "? = " + t("Unconfirmed", "待确认");
  const left = Math.max(36, ...ticks.map(v => 13 + 7 * format(v).length));
  const compact = viewport < 440 && rows.length <= 3;
  const minGroup = compact ? Math.max(65, ...settings.map(s=>s.length * 6 + 9)) : Math.max(92, 24 * rows.length + 18);
  const width = Math.max(viewport, left + 8 + columns.length * minGroup);
  const group = (width - left - 8) / columns.length;
  const slot = Math.min(61, (group - (compact ? 10 : 18)) / rows.length);
  const bar = Math.min(43, slot * .8);
  const dense = values.some(v => slot < format(v).length * 7 + 6);
  const center = (j: number) => left + (j + .5) * group;
  const y = (v: number) => bottom - v / ceiling * (bottom - top);
  const label = (v: number) => confirmed(v) ? format(v) : t("Unconfirmed", "待确认");
  const heading = unit ? metric + " (" + unit + ")" : metric;
  const [activeRow, activeCol] = hover && rows[hover[0]] && columns[hover[1]] ? hover : [row, col];
  const hint = t("Pick a bar or use the arrow keys to compare.", "点选柱子或用方向键切换对比。");

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setViewport(Math.floor(entry.contentRect.width)));
    observer.observe(scroll.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const box = scroll.current!;
    if (Math.abs(box.clientWidth - viewport)>1) return;
    const start = left + col * group;
    if (start < box.scrollLeft + left || start + group > box.scrollLeft + box.clientWidth) {
      box.scrollLeft = start + (group - left - box.clientWidth) / 2;
    }
    setHover(null);
  }, [col, row, left, group, viewport]);

  function navigate(event: KeyboardEvent<SVGGElement>, i: number, j: number) {
    switch (event.key) {
      case "ArrowLeft": j = Math.max(0, j - 1); break;
      case "ArrowRight": j = Math.min(columns.length - 1, j + 1); break;
      case "ArrowUp": i = Math.max(0, i - 1); break;
      case "ArrowDown": i = Math.min(rows.length - 1, i + 1); break;
      case "Enter": case " ": break;
      default: return;
    }
    event.preventDefault();
    setHover(null);
    chart.current?.querySelector<SVGGElement>(`[data-cell="${i}-${j}"]`)?.focus({ preventScroll: true });
    onPick(i, j);
  }

  function saveSvg() {
    const copy = chart.current!.cloneNode(true) as SVGSVGElement;
    const w = Math.max(540, width), perLine = Math.floor((w - 24) / 76);
    const offset = 84 + 21 * Math.ceil(rows.length / perLine);
    const x0 = (width - w) / 2;
    copy.setAttribute("viewBox", `${x0} ${-offset} ${w} ${height + offset + 8}`);
    copy.setAttribute("role", "img");
    copy.setAttribute("aria-label", heading);
    copy.setAttribute("width", String(w));
    copy.setAttribute("height", String(height + offset + 8));
    copy.querySelectorAll(".efp-target").forEach(el => el.remove());
    copy.querySelector(".efp-axis")?.removeAttribute("transform");
    const ns = "http://www.w3.org/2000/svg";
    const background = document.createElementNS(ns, "rect");
    background.setAttribute("x", String(x0));
    background.setAttribute("y", String(-offset));
    background.setAttribute("width", "100%");
    background.setAttribute("height", "100%");
    background.setAttribute("fill", "white");
    copy.prepend(background);
    function caption(x: number, dy: number, text: string, fill: string) {
      const el = document.createElementNS(ns, "text");
      el.setAttribute("x", String(x + x0));
      el.setAttribute("y", String(dy - offset));
      el.setAttribute("fill", fill);
      el.setAttribute("font-weight", "700");
      el.textContent = text;
      copy.append(el);
    }
    caption(12, 22, heading + t(" · Teaching example", " · 教学演示") + (incomplete ? " · " + unknown : ""), "#223c38");
    caption(12, 43, context, "#46645e");
    caption(12, 64, t("Below each set","组号下方")+" · Ksat (mm/h) / θsat (m³/m³)", "#46645e");
    rows.forEach((id, i) => caption(12 + i % perLine * 76, 85 + Math.floor(i / perLine) * 21, "■ " + id, comparisonColor(i)));
    const file = new Blob([new XMLSerializer().serializeToString(copy)], { type: "image/svg+xml;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "noahmp-" + metric.replace(/[^\p{L}\d-]+/gu, "-") + ".svg";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }

  return <div className="efp">
    <div className="efp-heading">
      <strong>{heading}</strong>
      <span style={{ color: comparisonColor(activeRow) }}>
        {columns[activeCol]} · {rows[activeRow]}&ensp;{label(matrix[activeRow]?.[activeCol])}
      </span>
      <button type="button" onClick={saveSvg} title={t("Download chart", "下载图表")}><Download size={14} /> SVG</button>
    </div>
    <div ref={scroll} className="efp-scroll" onPointerLeave={() => setHover(null)}
      onScroll={event => setScrollLeft(event.currentTarget.scrollLeft)}>
      <svg ref={chart} width={width} height={height} viewBox={`0 0 ${width} ${height}`}
        role="group" aria-label={heading + ". " + hint} fontFamily="system-ui, sans-serif" fontSize={12} fill="#46645e">
        <rect className="efp-band" x={left + group * col + 2} y={4} width={group - 4} height={height - 6} rx={9} fill="#e7f4ef" />
        {values.length > 0 && ticks.map(v =>
          <line key={v} x1={left} y1={y(v)} x2={width - 8} y2={y(v)} stroke={v ? "#dbe6e2" : "#8da8a2"} />)}
        {columns.map((column, j) => <g key={j}>
          <text x={center(j)} y={bottom + 21} textAnchor="middle" fontWeight={j === col ? 800 : 500}>{column}</text>
          <text x={center(j)} y={bottom + 39} textAnchor="middle" fontSize={compact?10:11} fill="#405e59">{settings[j]}</text>
          {rows.map((scheme, i) => {
            const v = matrix[i]?.[j], known = confirmed(v), color = comparisonColor(i);
            const x = center(j) + slot * (i - (rows.length - 1) / 2);
            const selected = row === i && col === j;
            const labelX = selected ? Math.min(width - 4 - format(v).length * 4, x) : x;
            const text = `${column} · ${scheme} · ${label(v)}${known ? " " + unit : ""}`;
            return <g key={i} role="button" tabIndex={selected ? 0 : -1} aria-pressed={selected} aria-label={text}
              className="efp-cell" data-cell={i + "-" + j}
              onPointerEnter={event => { if (event.pointerType === "mouse") setHover([i, j]); }}
              onPointerLeave={() => setHover(null)} onClick={() => onPick(i, j)}
              onKeyDown={event => navigate(event, i, j)}>
              <title>{text}</title>
              {known && (v > 0
                ? <rect className="efp-bar" x={x - bar / 2} y={y(v)} width={bar} height={bottom - y(v)}
                    rx={3} fill={color} opacity={i === row || j === col ? 1 : .72} />
                : <line x1={x - bar / 2} x2={x + bar / 2} y1={bottom} y2={bottom} stroke={color} strokeWidth={2} />)}
              {(!known || !v || selected || !dense) &&
                <text x={labelX} y={known ? y(v) - 7 : bottom - 7} textAnchor="middle" fill={known ? color : "#566765"}
                  fontWeight={selected ? 800 : 500} fontSize={selected ? 13 : 11} stroke="#fff" strokeWidth={3} paintOrder="stroke">
                  {known ? format(v) : "?"}
                </text>}
              {selected && <circle cx={x} cy={bottom + 6} r={3} fill={color} />}
              <rect className="efp-target" x={x - slot / 2} width={slot} y={4} height={bottom + 6} rx={4} fill="transparent" />
            </g>;
          })}
        </g>)}
        {values.length > 0 && <g className="efp-axis" transform={`translate(${scrollLeft} 0)`}>
          {scrollLeft > 0 && <rect className="efp-target" width={left} height={height} fill="#fff" />}
          {ticks.map(v => <text key={v} x={left - 8} y={y(v) + 4} textAnchor="end">{format(v)}</text>)}
        </g>}
      </svg>
    </div>
    <div className="efp-legend">
      {rows.map((name, i) => <button type="button" key={i} aria-pressed={row === i}
        style={{ color: comparisonColor(i) }} onClick={() => onPick(i, col)}>
        <i />{name}
      </button>)}
      <span>{t("Below each set","组号下方")} · Ksat (mm/h) / θsat (m³/m³)　{hint} {incomplete && unknown}</span>
    </div>
  </div>;
}
