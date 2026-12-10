import { useEffect, useRef } from "react";
import type { PointerEvent } from "react";
import type { RunFrame } from "./runoff";

type Vec = [number, number, number];
type XY = [number, number];
export type Camera = { yaw: number; tilt: number };
export const defaultCamera = { yaw: -0.48, tilt: 0.49 };
export const colors = { rain: "#8cd9ff", infiltration: "#70ecc5", surface: "#ffd071", subsurface: "#b6adff", lateral: "#ed96e1" };
export type Flow = keyof typeof colors;
type View = (point: Vec) => XY;
type TerrainProps = {
  frame: RunFrame;
  camera: Camera;
  focus: Flow | null;
  onRotate: (yaw: number, tilt: number) => void;
  label: string;
};

const xSize = 2.75;
const zSize = 1.76;
const base = -1.83;
const riverX = (z: number) => 0.26 + 0.53 * Math.sin(z * 1.35 + 0.6) + 0.13 * z;
const rnd = (seed: number) => {
  const x = Math.sin(seed * 58.234 + 1.51) * 12943.743;
  return x - Math.floor(x);
};
function ground(x: number, z: number) {
  const distance = x - riverX(z);
  const hills = 1 - Math.exp(-distance * distance / 1.1);
  return 0.1 + hills * (0.38 + 0.08 * Math.cos(2.1 * z)) - 0.09 * z + 0.06 * Math.sin(x * 2) * hills;
}

function polygon(ctx: CanvasRenderingContext2D, points: XY[], color: string | CanvasGradient, stroke?: string) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }
}
function line(ctx: CanvasRenderingContext2D, points: XY[], color: string, width = 1) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

const treePositions: [number, number, number][] = [
  [-1.9,-1.38,.55],[-2.21,-.93,.40],[-1.59,-.96,.43],[-2.35,-.39,.52],
  [-2.0,-.28,.32],[-1.76,.19,.42],[-2.25,.63,.34],[-1.18,-1.34,.27],
  [1.69,-1.33,.50],[2.16,-1.13,.59],[2.32,-.68,.41],[1.88,-.21,.35],[2.28,.13,.40],
  [1.93,.61,.45],[-1.71,.76,.29],
];

function drawTree(ctx: CanvasRenderingContext2D, point: XY, scale: number, variant: number) {
  const [x,y] = point;
  const w = scale * (variant % 3 === 0 ? 0.42 : 0.49);
  ctx.fillStyle = "#132b2460";
  ctx.beginPath(); ctx.ellipse(x + w * .7, y + 1, w * .78, w * .24, .14, 0, Math.PI * 2); ctx.fill();
  line(ctx, [[x,y],[x,y - scale * .42]], "#67523a", Math.max(1, w * .19));
  for (let i = 0; i < 3; i++) {
    const bottom = y - scale * (.14 + i * .17);
    const span = w * (1 - i * .19);
    const tip: XY = [x + span * .04, bottom - scale * .46];
    polygon(ctx, [tip,[x - span,bottom],[x+span*.09,bottom+span*.21]], variant % 2 ? "#537c48" : "#527f4f");
    polygon(ctx, [tip,[x+span,bottom],[x+span*.09,bottom+span*.21]], variant % 2 ? "#315c3f" : "#2d6048");
  }
}
function findPoint(path: XY[], unit: number): XY {
  const position = Math.max(0, Math.min(0.99999, unit)) * (path.length - 1);
  const index = Math.floor(position);
  const weight = position - index;
  const a = path[index], b = path[index + 1];
  return [a[0] * (1 - weight) + b[0] * weight, a[1] * (1 - weight) + b[1] * weight];
}
function arrow(ctx: CanvasRenderingContext2D, path: XY[], color: string, magnitude: number, time: number) {
  if (magnitude < .025) return;
  const width = 1.55 + 1.3 * Math.min(1.5, Math.sqrt(magnitude / 16));
  line(ctx, path, "#152c2ad9", width + 2.5);
  line(ctx, path, color, width);
  const tip = path.at(-1)!;
  const from = path.at(-2)!;
  const angle = Math.atan2(tip[1] - from[1], tip[0] - from[0]);
  const head = 6.5 + 1.2 * width;
  polygon(ctx, [
    tip,
    [tip[0] - head * Math.cos(angle - 0.53), tip[1] - head * Math.sin(angle - 0.53)],
    [tip[0] - head * Math.cos(angle + 0.53), tip[1] - head * Math.sin(angle + 0.53)],
  ], color);
  for (let i = 0; i < (magnitude > 8 ? 3 : 2); i++) {
    const point = findPoint(path, (time * (0.6 + Math.min(2, magnitude / 15)) + i / 3) % 1);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(...point, width * .54, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSoilFace(ctx: CanvasRenderingContext2D, project: View, edge: (position: number, y?: number) => Vec, frame: RunFrame, side: boolean) {
  const cuts = [0, -.25, -.56, -1.03, base];
  const soilColors = ["#987752", "#866246", "#755741", "#5c463a"];
  const soilDark = ["#846342", "#714e37", "#5f4537", "#4c382e"];
  const boundary = Array.from({ length: 25 }, (_, i) => i / 24);
  const edgeAt = (p: number, y: number) => project(edge(p, y));
  const reverseBoundary = [...boundary].reverse();

  for (let layer = 0; layer < 4; layer++) {
    const top = boundary.map(p => layer === 0 ? project(edge(p)) : edgeAt(p, cuts[layer]));
    const bottom = reverseBoundary.map(p => edgeAt(p, cuts[layer+1]));
    const gradient = ctx.createLinearGradient(0, Math.min(...top.map(p => p[1])), 0, Math.max(...bottom.map(p => p[1])));
    gradient.addColorStop(0, side ? soilDark[layer] : soilColors[layer]);
    gradient.addColorStop(1, soilDark[layer]);
    polygon(ctx, [...top, ...bottom], gradient, "#2c352ec0");
    const moisture = frame.water[layer];
    polygon(ctx, [...top,...bottom], "rgba(28,91,95," + (moisture * (layer === 3 ? .24 : .19)).toFixed(3) + ")");
    for (let j = 0; j < 76; j++) {
      const seed = layer * 83 + j + (side ? 600 : 0);
      const p = rnd(seed);
      const depth = layer === 0 ? edge(p)[1] : cuts[layer];
      const [x,y] = edgeAt(p, depth * (1 - rnd(seed + 321)) + cuts[layer+1] * rnd(seed + 321));
      ctx.fillStyle = j % 3 ? "#fbdea624" : "#2b262252";
      ctx.beginPath(); ctx.ellipse(x, y, rnd(seed + 72) * 1.5 + .25, rnd(seed + 91) + .18, .11, 0, 2*Math.PI); ctx.fill();
    }
  }
  if (frame.depth != null) {
    const level = -.24 - Math.min(3.8, frame.depth) * .36;
    const top = boundary.map(p => edgeAt(p,level));
    polygon(ctx, [...top,...reverseBoundary.map(p => edgeAt(p,base))], "#3bc6e528");
    ctx.setLineDash([4,4]);
    line(ctx, top, "#81d5dede", 1.25);
    ctx.setLineDash([]);
  }
  for (const p of [.12,.27,.69,.84]) {
    const top = edge(p)[1];
    if (top < .17) continue;
    line(ctx, [edgeAt(p,top-.03),edgeAt(p+.008,top-.15),edgeAt(p+.018,-.06),edgeAt(p+.027,-.22)], "#d2b28172", 0.9);
  }
}

export function drawTerrain(ctx: CanvasRenderingContext2D, w: number, h: number, { camera, frame, focus }: TerrainProps, animationTime: number) {
  ctx.clearRect(0, 0, w, h);
  const scale = Math.min(w / 8.2, h / 5.01);
  const cx = w * .493, cy = h * .535;
  const sinYaw = Math.sin(camera.yaw), cosYaw = Math.cos(camera.yaw);
  const sinTilt = Math.sin(camera.tilt), cosTilt = Math.cos(camera.tilt);
  const depth = (x: number, z: number) => -x * sinYaw + z * cosYaw;
  const view: View = ([x,y,z]) => [cx + scale * (x * cosYaw + z * sinYaw), cy + scale * (depth(x,z) * sinTilt - y * cosTilt)];
  const top = (x: number, z: number, offset = .01): XY => view([x,ground(x,z)+offset,z]);

  // Floor shadow separates the soil cross-section from the backdrop.
  const shadow = ctx.createRadialGradient(cx, h*.84, 0, cx, h*.84, w*.42);
  shadow.addColorStop(0,"#020b0d85"); shadow.addColorStop(1,"#020b0d00");
  ctx.save(); ctx.translate(cx, h*.84); ctx.scale(1,.32); ctx.translate(-cx,-h*.84);
  ctx.fillStyle=shadow; ctx.beginPath(); ctx.ellipse(cx,h*.84,w*.43,w*.43,0,0,Math.PI*2);ctx.fill();ctx.restore();

  const sideX = sinYaw > 0 ? -xSize : xSize;
  const side = (p: number, y?: number): Vec => {
    const z = -zSize + 2 * zSize * p;
    return [sideX,y ?? ground(sideX,z),z];
  };
  const front = (p: number, y?: number): Vec => {
    const x = -xSize + 2 * xSize * p;
    return [x,y ?? ground(x,zSize),zSize];
  };
  drawSoilFace(ctx, view, side, frame, true);
  drawSoilFace(ctx, view, front, frame, false);

  const tiles: {x:number;z:number;ix:number;iz:number}[] = [];
  const dx = 2*xSize/18, dz = 2*zSize/13;
  for (let ix = 0; ix < 18; ix++) for (let iz = 0; iz < 13; iz++)
    tiles.push({ x: -xSize+ix*dx, z: -zSize+iz*dz, ix, iz });
  tiles.sort((a,b) => depth(a.x,a.z)-depth(b.x,b.z));
  for (const { x, z, ix, iz } of tiles) {
    const s = rnd(ix * 32 + iz);
    const height = ground(x+dx/2,z+dz/2);
    const light = 32 + s*7 + height*7;
    const hue = 93 + height*23 + s*12;
    const turf = "hsl(" + hue + ", " + (24+s*9) + "%, " + light + "%)";
    polygon(ctx, [top(x,z),top(x+dx,z),top(x+dx,z+dz),top(x,z+dz)], turf, turf);
  }
  const positions = Array.from({ length: 40 }, (_, i) => -zSize + 2*zSize*i/39);
  const reversePositions = [...positions].reverse();
  const band = (width: number) => [
    ...positions.map(z => top(riverX(z) - width * (.9+rnd(z+21)*.13),z,.024)),
    ...reversePositions.map(z => top(riverX(z) + width * (.9+rnd(z+21)*.16),z,.024)),
  ];
  if (frame.area != null && frame.area > .02) polygon(ctx, band(.33 + frame.area * 1.23), "#81e3ad48");
  polygon(ctx, band(.27), "#769779");
  polygon(ctx, band(.199), "#3db2a9", "#2b7467");
  polygon(ctx, band(.119), "#54c5bd");
  for (let i = 1; i < 19; i++) {
    const z = -zSize+.15+i*(2*zSize-.25)/20;
    const length = .055 + rnd(i)*.12;
    const offset = (rnd(i+2) - .5)*.23;
    line(ctx, [top(riverX(z)+offset,z,.04), top(riverX(z+length)+offset,z+length,.04)], i%2 ? "#b0efe06b" : "#216e784d", .85);
  }
  for (let i = 0; i < 154; i++) {
    const x = (rnd(i+700)*2 - 1)*xSize, z = (rnd(i+340)*2 - 1)*zSize;
    if (Math.abs(x-riverX(z))<.35) continue;
    const [px,py] = top(x,z,.027);
    ctx.fillStyle = i % 3 ? "#d3ecaa38" : "#21392b48";
    ctx.beginPath();ctx.ellipse(px,py,.6+rnd(i+847)*1.65,.45+rnd(i+834)*.54,-.25,0,Math.PI*2);ctx.fill();
  }
  for (const [x,z,treeH] of [...treePositions].sort((a,b)=>depth(a[0],a[1])-depth(b[0],b[1]))) {
    drawTree(ctx,top(x,z,.03),scale*treeH,Math.round((x+4)*12));
  }

  if (frame.rain > 0.02) {
    ctx.globalAlpha = focus == null || focus === "rain" ? .98 : .26;
    const [cloudX,cloudY] = view([-.2,1.85,-.63]);
    const cloud = ctx.createLinearGradient(cloudX,cloudY-scale*.39,cloudX,cloudY+scale*.25);
    cloud.addColorStop(0,"#eff8f4");cloud.addColorStop(.59,"#b7cece");cloud.addColorStop(1,"#64888f");
    ctx.beginPath();
    const bumps = [[-.64,.04,.34,.17],[-.33,-.11,.38,.23],[.07,-.19,.43,.29],[.37,-.06,.44,.2],[.67,.04,.34,.14],[.06,.09,.78,.175]];
    for (const [x,y,a,b] of bumps) {
      ctx.moveTo(cloudX+scale*(x+a),cloudY+scale*y);
      ctx.ellipse(cloudX+scale*x,cloudY+scale*y,scale*a,scale*b,0,0,2*Math.PI);
    }
    ctx.fillStyle=cloud;ctx.fill();
    for (let i=0;i<Math.min(66,19+frame.rain*.67);i++) {
      const x=-1.9+rnd(i+621)*3.75;
      const z=-1.24+rnd(i+440)*2.32;
      const yy=ground(x,z)+.08+(1-(rnd(i+140)+animationTime*.95)%1)*1.15;
      line(ctx,[view([x+.05,yy+.11,z-.02]),view([x,yy,z])], i%3 ? "#9cdcffad" : "#d8f4ffdb",i%3 ? 1 : 1.35);
    }
    ctx.globalAlpha = 1;
  }

  function show(flow: Flow, path: XY[], amount: number) {
    ctx.globalAlpha = focus == null || focus === flow ? 1 : .2;
    arrow(ctx,path,colors[flow],amount,animationTime);
    ctx.globalAlpha = 1;
  }
  const trench = (x: number, y: number) => view([x,y,zSize+.032]);
  if (frame.infiltration > .025) {
    show("infiltration",[top(-.98,1.36,.34),top(-.98,1.6,.035),trench(-.96,-.19),trench(-.93,-.77)],frame.infiltration);
    show("infiltration",[top(-1.69,1.23,.23),top(-1.69,1.53,.04),trench(-1.67,-.15),trench(-1.64,-.54)],frame.infiltration*.62);
  }
  if (frame.surface > .025) {
    const z = +.82;
    show("surface",[top(2.48,z,.13),top(1.93,z+.2,.11),top(1.47,z+.34,.09),top(riverX(z+.65),z+.65,.09)],frame.surface);
    show("surface",[top(-.68,.59,.085),top(-.17,.8,.09),top(riverX(1.03),1.03,.09)],frame.surface*.5);
  }
  if (frame.subsurface > .025) {
    if (frame.depth == null) {
      show("subsurface",[trench(.31,-.90),trench(.32,-1.23),trench(.34,-1.54),trench(.38,-1.9)],frame.subsurface);
    } else {
      const y = -.61 - Math.min(3.4,frame.depth)*.26;
      show("subsurface",[trench(-.29,y-.08),trench(.22,y-.08),trench(.74,y+.005),trench(1.37,y+.08)],frame.subsurface);
      show("subsurface",[trench(-1.21,-.81),trench(-1.21,-1.08),trench(-1.12,y-.09)],frame.recharge*.72);
    }
  }
  if (Math.abs(frame.lateral) > .025) {
    const path = [trench(-3.17,-1.37),trench(-2.6,-1.45),trench(-2.14,-1.45),trench(-1.58,-1.39)];
    show("lateral",frame.lateral > 0 ? path : path.reverse(),Math.abs(frame.lateral));
  }
}

export default function Terrain(props: TerrainProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const current = useRef(props);
  const renderRef = useRef<(() => void) | null>(null);
  const pointer = useRef<{ x:number; y:number; id:number } | null>(null);
  useEffect(() => {
    current.current = props;
    renderRef.current?.();
  }, [props]);
  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let request = 0;
    let w = 1, h = 1;
    const paint = () => {
      if (request) cancelAnimationFrame(request);
      request = 0;
      const config = current.current;
      const time = config.frame.time * 2.83;
      drawTerrain(ctx,w,h,config,time);
    };
    const setup = () => {
      const bounds = canvas.getBoundingClientRect();
      w = Math.max(1,bounds.width); h = Math.max(1,bounds.height);
      const pixelRatio = Math.min(2,window.devicePixelRatio || 1);
      canvas.width = Math.round(w*pixelRatio); canvas.height = Math.round(h*pixelRatio);
      ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
      paint();
    };
    renderRef.current = () => { if (!request) request = requestAnimationFrame(paint); };
    const observer = new ResizeObserver(setup);
    observer.observe(canvas);
    setup();
    return () => { observer.disconnect();cancelAnimationFrame(request);renderRef.current=null; };
  }, []);
  function drag(event: PointerEvent<HTMLCanvasElement>) {
    if (pointer.current?.id !== event.pointerId) return;
    const dx = event.clientX - pointer.current.x, dy = event.clientY - pointer.current.y;
    pointer.current = {id:event.pointerId,x:event.clientX,y:event.clientY};
    props.onRotate(dx * .007, dy * .0035);
  }
  return <canvas ref={canvasRef} className="ml-terrain" role="img" aria-label={props.label}
    onPointerDown={event => {
      if (event.button !== 0) return;
      pointer.current = {id:event.pointerId,x:event.clientX,y:event.clientY};
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={drag} onPointerUp={() => { pointer.current = null; }} onPointerCancel={() => { pointer.current = null; }} />;
}
