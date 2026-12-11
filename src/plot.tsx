import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { comparisonDash } from "./comparison";
import { useTranslation } from "./i18n";

export type DataLine = { label: string; color: string; xs: readonly number[]; values: readonly (number | null)[]; binHours?: number; comparison?: number };
type PlotProps = {
  series: DataLine[];
  minX: number;
  maxX: number;
  unit: string;
  xUnit: string;
  cursor: number;
  maxY?: number;
  rainEnd?: number;
  onScrub?: (x: number) => void;
  label: string;
  exportCanvas?: RefObject<HTMLCanvasElement | null>;
};

const pad = { left: 51, right: 22, top: 23, bottom: 35 };

function ceiling(maximum: number) {
  if (maximum <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(maximum / 4));
  const factor = [1,2,2.5,5,10].find(n => n*magnitude >= maximum/4) ?? 10;
  return factor * magnitude * 4;
}

function nearestIndex(xs: readonly number[], value: number) {
  let low = 0;
  let high = xs.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >>> 1;
    if (xs[middle] < value) low = middle;
    else high = middle;
  }
  return Math.abs(xs[high] - value) < Math.abs(xs[low] - value) ? high : low;
}

function plot(ctx: CanvasRenderingContext2D, w: number, h: number, options: PlotProps, rainLabel: string) {
  if (w <= pad.left + pad.right || h <= pad.top + pad.bottom) return;
  const { series,minX,maxX,unit,xUnit,cursor,rainEnd } = options;
  const right = w-pad.right;
  const bottom = h-pad.bottom;
  const dx = right-pad.left, dy = bottom-pad.top;
  let minimum = 0;
  let maximum = 0;
  for (const line of series) {
    for (const value of line.values) {
      if (value == null || !Number.isFinite(value)) continue;
      if (value < minimum) minimum = value;
      if (value > maximum) maximum = value;
    }
  }
  const minY = minimum < 0 ? -ceiling(-minimum) : 0;
  const maxY = options.maxY ?? ceiling(maximum);
  const sx = (x: number) => pad.left + dx*(x-minX)/(maxX-minX);
  const sy = (y: number) => bottom - dy*(y-minY)/(maxY-minY);
  ctx.clearRect(0,0,w,h);
  if (rainEnd != null) {
    ctx.fillStyle = "#e9f3f6";
    ctx.fillRect(pad.left,pad.top,sx(rainEnd)-pad.left,dy);
    ctx.textAlign = "left";
    ctx.fillStyle = "#516a74";
    ctx.font = "12px Microsoft YaHei, sans-serif";
    ctx.fillText(rainLabel,pad.left+8,pad.top+16);
  }
  ctx.font = "12px system-ui, Microsoft YaHei, sans-serif";
  for (let i=0;i<=4;i++) {
    const value = minY + i/4*(maxY-minY);
    const y = sy(value);
    ctx.strokeStyle = i===0 ? "#a9babc" : "#e0e8e9";
    ctx.lineWidth = 1;
    ctx.beginPath();ctx.moveTo(pad.left,y+.5);ctx.lineTo(right,y+.5);ctx.stroke();
    ctx.fillStyle = "#586a70";
    ctx.textAlign = "right";
    ctx.fillText(value.toLocaleString("en-US",{maximumFractionDigits:2}),pad.left-8,y+4);
  }
  if (minimum < 0 && maximum > 0) {
    ctx.strokeStyle = "#9fb3b6";
    ctx.beginPath();ctx.moveTo(pad.left,sy(0));ctx.lineTo(right,sy(0));ctx.stroke();
  }
  ctx.textAlign = "center";
  for (let i=0;i<=4;i++) {
    const value=minX+i*(maxX-minX)/4;
    ctx.fillStyle="#536970";
    ctx.fillText(value.toLocaleString("en-US",{maximumFractionDigits:1}),sx(value),bottom+19);
  }
  ctx.textAlign = "left";
  ctx.fillText(unit,9,pad.top-8);
  ctx.textAlign = "right";
  ctx.fillText(xUnit,right,h-1);
  ctx.save();
  ctx.beginPath();ctx.rect(pad.left,pad.top,dx,dy);ctx.clip();
  for (const line of series) {
    if (line.binHours != null) {
      const barWidth = Math.max(0.5, (sx(minX + line.binHours) - pad.left) - 1);
      for (let i = 0; i < line.xs.length; i++) {
        const value = line.values[i];
        if (value == null || !Number.isFinite(value)) continue;
        const start = line.xs[i];
        const selected = cursor > start + 1e-8 && cursor <= start + line.binHours + 1e-8;
        ctx.fillStyle = selected ? "#187f8d" : line.color;
        ctx.fillRect(sx(start),sy(value),barWidth,Math.max(0,bottom-sy(value)));
      }
      continue;
    }
    ctx.strokeStyle = line.color;
    ctx.lineWidth = line.comparison === 0 ? 3.2 : 2.3;
    ctx.setLineDash(line.comparison == null ? [] : comparisonDash(line.comparison));
    ctx.beginPath();
    let joined = false;
    for (let i=0;i<line.xs.length;i++) {
      const value=line.values[i];
      if (value==null || !Number.isFinite(value)) { joined=false; continue; }
      const x=sx(line.xs[i]),y=sy(value);
      if (joined) ctx.lineTo(x,y);
      else ctx.moveTo(x,y);
      joined=true;
    }
    ctx.stroke();
  }
  ctx.strokeStyle="#536d77";
  ctx.lineWidth=1.15;
  ctx.setLineDash([4,4]);
  ctx.beginPath();ctx.moveTo(sx(cursor),pad.top);ctx.lineTo(sx(cursor),bottom);ctx.stroke();
  ctx.setLineDash([]);
  for (const line of series) {
    if (line.binHours != null || !line.xs.length) continue;
    const nearest = nearestIndex(line.xs, cursor);
    const value=line.values[nearest];
    if(value==null || !Number.isFinite(value))continue;
    ctx.fillStyle=line.color;ctx.strokeStyle="#ffffff";ctx.lineWidth=1.5;
    ctx.beginPath();ctx.arc(sx(cursor),sy(value),line.comparison === 0 ? 5.5 : 4,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
  ctx.restore();
}

export default function Plot(props: PlotProps) {
  const { t } = useTranslation();
  const rainLabel = t("Rainfall period", "降雨时段");
  const ownCanvas = useRef<HTMLCanvasElement>(null);
  const canvasRef = props.exportCanvas ?? ownCanvas;
  const current = useRef({ props, rainLabel });
  const refresh = useRef<(() => void) | null>(null);
  useEffect(() => { current.current={ props, rainLabel };refresh.current?.(); },[props,rainLabel]);
  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let w=1,h=1;
    refresh.current=()=>plot(ctx,w,h,current.current.props,current.current.rainLabel);
    const setup=()=>{
      const rect=canvas.getBoundingClientRect();
      w=Math.max(rect.width,1);h=Math.max(rect.height,1);
      const dpr = Math.min(window.devicePixelRatio || 1,2);
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      refresh.current?.();
    };
    const ro=new ResizeObserver(setup);ro.observe(canvas);setup();
    return()=>{ro.disconnect();refresh.current=null;};
  },[canvasRef]);
  return <canvas ref={canvasRef} className={"ml-plot"+(props.onScrub ? " ml-plot-scrub" : "")} role="img" aria-label={props.label}
    onPointerDown={event=>{
      if(!props.onScrub)return;
      const rect=event.currentTarget.getBoundingClientRect();
      const f=Math.min(1,Math.max(0,(event.clientX-rect.left-pad.left)/(rect.width-pad.left-pad.right)));
      props.onScrub(props.minX+(props.maxX-props.minX)*f);
    }}/>;
}
