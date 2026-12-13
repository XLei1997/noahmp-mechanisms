import type { Process } from "./process-math";
import { drawSky } from "./valley-sky";

export type Context = CanvasRenderingContext2D;
export type Point = [number, number];
type Paint = string | CanvasGradient;
type Crown = { x: number; y: number; radius: number };
type Inputs = { kind: Process; parameter: number; secondary: number; value: number | null };

// Keep the same topography, soil grains and canopy positions when comparing schemes.
export function noise(i: number) {
  const n = Math.sin(37.119 * i + 4.717) * 43527.945;
  return n - Math.floor(n);
}

export function oval(ctx: Context, x: number, y: number, rx: number, ry: number, color: Paint) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

export function line(ctx: Context, a: Point, b: Point, color: Paint, width: number) {
  ctx.beginPath();
  ctx.moveTo(...a);
  ctx.lineTo(...b);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function shape(ctx: Context, pts: Point[], paint: Paint) {
  ctx.beginPath();
  for (const p of pts) ctx.lineTo(...p);
  ctx.closePath();
  ctx.fillStyle = paint;
  ctx.fill();
}

function wash(ctx: Context, start: number, end: number, ...colors: string[]) {
  const paint = ctx.createLinearGradient(0, start, 0, end);
  colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color));
  return paint;
}

export function haze(ctx: Context, x: number, y: number, rx: number, ry: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const fog = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  fog.addColorStop(0, color);
  fog.addColorStop(1, color.slice(0, 7) + "00");
  ctx.fillStyle = fog;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function skyline(ctx: Context, p: Inputs) {
  const { width, height } = ctx.canvas;
  ctx.save();
  ctx.resetTransform();
  // Select a common overcast backdrop for the phase comparison. Rainfall
  // amounts in this lab are water equivalents, not rates for a storm replay.
  drawSky(ctx, width, height * (p.kind === "PTP" ? 1.36 : 1), p.kind === "PTP" ? 100 : 0, 0);
  ctx.fillStyle = p.kind === "SFR" ? "#102d32a1" : "#102d323b";
  ctx.fillRect(0,0,width,height);
  ctx.restore();
  if (p.kind === "RAD") {
    const angle = p.parameter * Math.PI / 180;
    const x = 214 + 170 * Math.sin(angle), y = 109 - 83 * Math.cos(angle);
    haze(ctx, x, y, 168, 130, "#fecd79ac");
    haze(ctx, x, y, 50, 50, "#ffea96e0");
    oval(ctx, x, y, 10, 10, "#fff9ca");
  }
  haze(ctx, 212, 202, 216, 27, "#020b0fc8");
}

// Orthographic surface coordinates. The precipitation and vapor paths share this
// function so impacts and release points stay on the relief.
export function surface(u: number, v: number, close = false): Point {
  const relief = Math.sin(11 * u + 2 * v) * 2 + Math.sin(26 * u - v) * .95;
  return [78 + 315 * u - 43 * v, (close ? 84 + 33 * v : 132 + 48 * v) + 10 * u + relief];
}

function profile(ctx: Context, p: Inputs) {
  const close = p.kind === "SFR";
  const depth = close ? 87 : 28;
  const wet = close ? p.parameter : .25;
  const dry = close ? p.secondary / 24 * depth : 0;
  const left = Array.from({length: 81}, (_,i) => surface(i / 80, 1, close));
  const right = Array.from({length: 27}, (_,i) => surface(1, 1 - i / 26, close));
  const below = (points: Point[], amount: number) =>
    points.map(([x,y]): Point => [x, y + amount]).reverse();
  for (const face of [left, right]) {
    shape(ctx, [...face, ...below(face,depth)], wash(ctx, face[0][1], face[0][1] + depth, "#67412b", "#a17450", "#674635"));
    shape(ctx, [...face, ...below(face,depth)], `rgba(15,55,66,${wet * .74})`);
    if (dry > 0) shape(ctx, [...face, ...below(face,dry)], wash(ctx,115,115+dry,"#b48551","#e0b782"));
    for (let i=0; i<(face === left ? depth * 14 : depth * 2); i++) {
      const [x,y] = face === left ? surface(noise(i), 1, close) : surface(1, noise(i), close);
      const h = y + 1 + (depth - 2) * noise(i+4);
      const size = .35 + noise(i+10) ** 5 * (close ? 3.6 : 2.1);
      oval(ctx,x,h,size,size*.52, i%3 === 0 ? "#f6dfb44a" : "#21191554");
      if (size>2) line(ctx,[x-size*.55,h-size*.32],[x+.4,h-size*.5],"#f5d3aa6e",.6);
    }
    if (face === right) shape(ctx, [...face,...below(face,depth)],"#14212865");
    shape(ctx, [...face,...below(face,close ? 1.4 : 3.2)],"#28221e90");
  }
  const back = left.map((_,i) => surface(i/80,0,close));
  shape(ctx,[...left,...right,...back.reverse()],close
    ? wash(ctx,85,130, "#8b6647", dry ? "#c08e61" : "#9c734e")
    : wash(ctx,130,192, "#385541", "#709250", "#98a75e"));
  if (close && !dry) {
    ctx.fillStyle = `rgba(18,56,60,${wet*.77})`;
    ctx.fill();
  }
  for (let i=0; i<1500; i++) {
    const [x,y] = surface(noise(i+991),noise(i+144),close);
    const size = noise(i+821)**3;
    oval(ctx,x,y,.5+size*2.5,.32+size*.84, i%2 ? "#0d241652" : "#f4dea44a");
    if (!close && i%3 === 0) {
      line(ctx,[x,y],[x+size*2-1,y-1.5-size*4],i%2 ? "#285233c7" : "#c8cd7dc7",.8);
    }
  }
  const fraction = p.value;
  if (close && fraction) {
    const edge = left.map((_,i) => surface(i/80*fraction,1,true));
    const end = right.map((_,i) => surface(fraction,1-i/26,true));
    const bank = [...edge,...end,...left.map((_,i) => surface((1-i/80)*fraction,0,true))];
    shape(ctx, [...edge,...below(edge,-7)],wash(ctx,111,125,"#b3cfdb","#779aab"));
    shape(ctx, [...end,...below(end,-7)],"#6993a6");
    shape(ctx,bank.map(([x,y]):Point=>[x,y-7]),wash(ctx,80,120,"#aecbd6","#f8ffff"));
    for(let i=0;i<160;i++) {
      const [x,y]=surface(noise(i)*fraction,noise(i+44),true);
      line(ctx,[x,y-7],[x+noise(i+2)*3,y-7],i%2 ? "#ffffffaf" : "#61879d50",.7);
    }
  }
}

function forest(ground: Context, p: Inputs) {
  const crowns: Crown[] = [];
  if (p.kind !== "RAD" || p.secondary === 0 || p.value === 1) return;
  const image = document.createElement("canvas");
  image.width = ground.canvas.width;
  image.height = ground.canvas.height;
  const ctx = image.getContext("2d")!;
  ctx.setTransform(ground.getTransform());
  const count = Math.ceil(14*p.secondary);
  const trees = Array.from({length:count},(_,i) => {
    const u = .06 + .88*((i*.618+.43)%1), v = .18+.57*noise(i+10);
    const [x,y] = surface(u,v);
    const radius = (20+noise(i+71)*10)*Math.min(1,Math.sqrt(p.secondary*14));
    return {x,y,radius,v};
  }).sort((a,b)=>a.v-b.v);
  for (const {x,y,radius:r} of trees) {
    const shadow = Math.sin(p.parameter*Math.PI/180)*r;
    haze(ground,x-shadow*.55,y,1.35*r+shadow*.55,r*.35,"#071f19de");
  }
  for (const [index,{x,y,radius:r}] of trees.entries()) {
    const cy = y - 2*r;
    crowns.push({x,y:cy,radius:r});
    line(ctx,[x,y],[x,cy],"#473628",r*.18);
    line(ctx,[x+r*.06,y],[x+r*.06,cy],"#c3a776",r*.045);
    for(let i=0; i<5; i++) line(ctx,[x,y-r*.72],[x+(i-2)*r*.32,cy],"#543e2b",r*.065);
    oval(ctx,x,cy,r*.89,r*.72,"#1a4434");
    for (let i=0; i<130; i++) {
      const t=i*2.4+index*1.7, d=Math.sqrt(noise(i+47))*.89;
      const u=d*Math.cos(t), v=d*Math.sin(t);
      const a=r*(.04+.19*noise(i+18));
      const light=Math.round(31+(u-v)*14+noise(i)*9);
      oval(ctx,x+r*u,cy+r*v*.8,a,a*.81,`hsl(${117-light*.62} 36% ${light}%)`);
      line(ctx,[x+r*u,cy+r*v*.8-a*.69],[x+r*u+a*.6,cy+r*v*.8-a*.41],"#dfec894d",.85);
    }
  }
  return { image, crowns };
}

export function blit(ctx: Context, image: HTMLCanvasElement) {
  ctx.save();
  ctx.resetTransform();
  ctx.drawImage(image,0,0);
  ctx.restore();
}

// Render high-detail stationary layers only on a layout or input change.
const cache = new WeakMap<Context, { key: string; image: HTMLCanvasElement; canopy: ReturnType<typeof forest> }>();
export function landscape(ctx: Context, p: Inputs, width: number, height: number) {
  const key = [width,height,ctx.canvas.width,ctx.canvas.height,p.kind,
    ...(p.kind === "PTP" ? [] : [p.secondary,p.parameter,p.kind === "RAD" ? p.value === 1 : p.value])
  ].join("/");
  let layer = cache.get(ctx);
  if (!layer || layer.key !== key) {
    const image = layer?.image ?? document.createElement("canvas");
    image.width = ctx.canvas.width;
    image.height = ctx.canvas.height;
    const base = image.getContext("2d")!;
    base.setTransform(ctx.getTransform());
    skyline(base,p);
    profile(base,p);
    layer = { key, image, canopy:forest(base,p) };
    cache.set(ctx,layer);
  }
  blit(ctx,layer.image);
  return layer.canopy;
}
