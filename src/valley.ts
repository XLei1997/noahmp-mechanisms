// Orthographic relief model shared by every scheme. Units here are illustration units.
export type Camera = { yaw: number; tilt: number };
export type XY = [number, number];
export type Context = CanvasRenderingContext2D;
export const X = 2.75, Z = 1.8, base = -1.54;
export const river = (z: number) => -.06 + .57 * Math.sin(z * 1.65 + .38) + .09 * z;
export const unit = (x: number) => Math.min(1, Math.max(0, x));
export const fract = (x: number) => x - Math.floor(x);
export const rand = (seed: number) => fract(Math.sin(seed * 32.543 + 1.51) * 12943.743);
export const bed = (z: number) => .12 - .126 * z;
export function ground(x: number, z: number) {
  const d = x - river(z);
  const ridge = .52 + .085 * Math.sin(x * 2.6 + .7 * z) + .102 * Math.cos(2.5 * z - .62 * x)
    + .037 * Math.cos(5 * x - 4 * z) + .025 * Math.sin(8 * z + 2 * x);
  return bed(z) + ridge * (1 - Math.exp(-d*d / 1.5)) + .075 * (1 - Math.exp(-d*d / .045));
}

export function path(points: XY[]) {
  const shape = new Path2D();
  for (const [x,y] of points) shape.lineTo(x,y);
  return shape;
}
export function stroke(ctx: Context, line: Path2D, color: string | CanvasGradient, width: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke(line);
}
export function ellipse(ctx: Context, [x,y]: XY, rx: number, ry: number, color: string | CanvasGradient) {
  ctx.beginPath();
  ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  ctx.fillStyle = color;
  ctx.fill();
}
function sheet(w: number, h: number, ratio: number) {
  const image = document.createElement("canvas");
  image.width = Math.ceil(w*ratio);
  image.height = Math.ceil(h*ratio);
  const ctx = image.getContext("2d")!;
  ctx.scale(ratio,ratio);
  return ctx;
}

function projection(w: number, h: number, camera: Camera) {
  const sa = Math.sin(camera.yaw), ca = Math.cos(camera.yaw);
  const st = Math.sin(camera.tilt), ct = Math.cos(camera.tilt);
  const depth = (x: number,z: number) => -x * sa + z * ca;
  const halfWidth = X*ca + Z*Math.abs(sa);
  const halfDepth = X*Math.abs(sa) + Z*ca;
  const high = halfDepth*st + 1.30*ct;
  const low = halfDepth*st - base*ct;
  const scale = Math.min(.445*w/halfWidth, .87*h/(high+low));
  const cx = .5*w, cy = .526*h + (high-low)*scale/2;
  const view = (x: number, y: number, z: number): XY =>
    [cx + (x*ca + z*sa)*scale, cy + (depth(x,z)*st - y*ct)*scale];
  const top = (x: number, z: number, offset=0) => view(x,ground(x,z)+offset,z);
  const front = (x: number, y: number) => view(x,y,Z);
  return { sa, ca, st, ct, halfDepth, halfWidth, scale, cx, cy, depth, view, top, front };
}
type View = ReturnType<typeof projection>;

// Precompute elevation, slope lighting, gravel and grass at fixed world positions.
// Sampling the map along the view direction avoids a visible mesh when rotating.
const nx = 640, nz = 420;
function reliefMap() {
  const elevation = new Float32Array(nx*nz);
  const pixels = new Uint8ClampedArray(nx*nz*4);
  for (let j=0; j<nz; j++) {
    const z = (2*j/(nz-1)-1)*Z;
    for (let i=0; i<nx; i++) {
      const x = (2*i/(nx-1)-1)*X;
      const k = j*nx+i, y = elevation[k] = ground(x,z);
      const dx = (ground(x+.018,z)-y)/.018, dz = (ground(x,z+.018)-y)/.018;
      const noise = rand(k);
      const grass = .5 + .24*Math.sin(6*x-4*z) + .18*Math.cos(x*11+z*9) + .08*Math.sin(z*45+x*21);
      const grain = (noise-.5)*44 + (rand(k+1010)-.5)*19;
      const light = (1 + dx*.92 - dz*.48)/Math.sqrt(1+dx*dx+dz*dz);
      const shade = .31+.68*light;
      const shore = unit((.39 + .03*Math.sin(z*13) + noise*.08 - Math.abs(x-river(z)))*9);
      const sand = 79 + noise*69;
      pixels[k*4]   = ((87+grass*62)*(1-shore)+sand*shore)*shade + grain;
      pixels[k*4+1] = ((125+grass*47)*(1-shore)+(sand-5)*shore)*shade + grain;
      pixels[k*4+2] = ((61+grass*15)*(1-shore)+(sand-22)*shore)*shade + grain*.74 + 16;
      pixels[k*4+3] = 255;
    }
  }
  return {elevation, colors:new Uint32Array(pixels.buffer)};
}
let relief: ReturnType<typeof reliefMap> | undefined;
function meadow(ctx: Context, v: View, ratio: number) {
  const {elevation,colors} = relief ??= reliefMap();
  const {sa,ca,st,ct,cx,cy,scale,halfWidth,halfDepth} = v;
  const {width,height} = ctx.canvas;
  const image = ctx.createImageData(width,height);
  const pixels = new Uint32Array(image.data.buffer);
  const step = .75/(scale*ratio);
  for (let col = Math.ceil((cx-halfWidth*scale)*ratio); col <= (cx+halfWidth*scale)*ratio; col++) {
    const u = (col/ratio-cx)/scale;
    const low = Math.max((-Z-u*sa)/ca, sa === 0 ? -halfDepth : u*ca/sa-X/Math.abs(sa));
    const high = Math.min((Z-u*sa)/ca, sa === 0 ? halfDepth : u*ca/sa+X/Math.abs(sa));
    let prev = -1;
    for (let d=low; d<high+step; d+=step) {
      const depth = Math.min(d,high);
      const x = u*ca - depth*sa, z = u*sa + depth*ca;
      const key = Math.round((z+Z)*(nz-1)/(2*Z))*nx + Math.round((x+X)*(nx-1)/(2*X));
      const row = Math.round((cy+(depth*st-elevation[key]*ct)*scale)*ratio);
      if (prev < 0) prev = row;
      for (let y=Math.min(row,prev); y<=Math.max(row,prev); y++) pixels[y*width+col] = colors[key];
      prev = row;
    }
  }
  ctx.putImageData(image,0,0);
}

function soilFace(ctx: Context, v: View, side: boolean) {
  const edge = (p: number, y?: number): XY => {
    const x = side ? (v.sa>0?-X:X) : X*(2*p-1), z = side ? Z*(2*p-1) : Z;
    return v.view(x,y ?? ground(x,z),z);
  };
  const radius = v.scale/65;
  const u = Array.from({length:85},(_,i)=>i/84);
  const cut = (p: number, i: number) => {
    if (i===0) return edge(p);
    if (i===4) return edge(p,base);
    return edge(p,[0,-.26,-.56,-.98][i] + .016*Math.cos(i+p*22) + .012*Math.sin(i*4+p*47));
  };
  const layers: Path2D[] = [];
  const colors = side ? ["#825434","#a36943","#805337","#604637"] : ["#ae7850","#c38a59","#a36b46","#785944"];
  for (let i=0; i<4; i++) {
    const a = u.map(p=>cut(p,i)), b = u.map(p=>cut(p,i+1));
    const layer = path([...a,...b.slice().reverse()]);
    layers.push(layer);
    ctx.fillStyle = colors[i];
    ctx.fill(layer);
    stroke(ctx,layer,colors[i],.9);
    const seam = path(a);
    stroke(ctx,seam,"#321b1159",1.2*radius);
    stroke(ctx,path(b),"#f5cc9066",1.3*radius);
    const grit = side ? 350 : 650;
    for(let j=0; j<grit; j++) {
      const k = j+780*i+(side?5000:0);
      const p = rand(k), t = rand(k+42);
      const [x,y] = cut(p,i), [bx,by] = cut(p,i+1);
      const r = (.19+rand(k+65)**5*(i===3?2.5:1.3))*radius;
      ellipse(ctx,[x+(bx-x)*t, y+(by-y)*t],r*1.18,r*.7,j%3?"#2b1c1561":"#ffe5b062");
    }
  }
  // Rootlets and the dark humus rim follow the turf even on the short face.
  ctx.save();
  ctx.clip(layers[0]);
  for (let i=0;i<80;i++) {
    const p=rand(i+980), length=.17+rand(i+54)*.74;
    const start=edge(p), end=cut(p,1);
    const root = Array.from({length:8},(_,j):XY=>[
      start[0]+radius*(rand(i*8+j)-.5)*3+radius*j*(rand(i)-.5)*.9,
      start[1]+(end[1]-start[1])*length*j/7,
    ]);
    stroke(ctx,path(root),i%2?"#643619b5":"#f2c17a7f",.8*radius);
  }
  ctx.restore();
  const rim = path(u.map(p=>edge(p)));
  stroke(ctx,rim,"#493520",6*radius);
  stroke(ctx,rim,"#526834",3*radius);
  return {edge,layers};
}

const trees = Array.from({length:168},(_,i)=>{
  const x=(i%2?1:-1)*(1.09+rand(i+240)*1.54), z=-1.67+rand(2*i+600)*2.88;
  const size=.19+rand(i+610)**1.25*.49;
  return {x,z,size,i};
}).filter(({x,z,i})=>Math.abs(x-river(z))>.78 &&
  (z<-.58 || (z<.18 && Math.abs(x)>1.75) || (z<1 && Math.abs(x)>2.14 && i%3===0)));

function fir(ctx: Context,[x,y]: XY,h: number,seed: number) {
  const width = h*(.14+.085*rand(seed));
  ctx.fillStyle="#55412b";
  ctx.fillRect(x-h*.017,y-h*.52,h*.034,h*.52);
  const palette = seed%3===0?["#163e32","#305a38","#618146","#9eae5f"]:["#0e342b","#1f5039","#3a7047","#799954"];
  for (let row=0;row<9;row++) {
    const t=row/9, py=y-h*(.1+.087*row), span=width*(1-.83*t);
    for(const side of [1,-1]) {
      const points: XY[] = [[x,py-h*(.27-.12*t)]];
      for(let j=6;j>=0;j--){
        const n=rand(910*seed+row*23+j*side);
        points.push([x+side*span*j/6*(.78+n*.34),py-h*(.12*(1-j/6)+n*.065)]);
      }
      ctx.fillStyle = palette[side>0 ? (row>6?1:0) : (row>5?2:1)];
      ctx.fill(path(points));
      stroke(ctx,path([points[0],points[1],points[2]]),palette[side>0 ? 1 : row>4?3:2],Math.max(.5,h*.028));
    }
  }
}

function landscape(ctx: Context, forest: Context, v: View, ratio: number) {
  meadow(ctx,v,ratio);
  for (let i=0; i<970; i++) {
    const x=(rand(i)-.5)*2*X, z=(rand(i+1212)-.5)*2*Z;
    const [a,b]=v.top(x,z), r=v.scale*(.005+.018*rand(i+7));
    const d=Math.abs(x-river(z));
    if(d>.44) {
      stroke(ctx,path([[a-r,b-r],[a,b],[a+r*.6,b-1.7*r]]),i%3?"#d5db807c":"#22452b99",r*.55);
    } else if (d>.16) {
      ellipse(ctx,[a,b],r*1.6,r,"#544c40");
      ellipse(ctx,[a-r*.15,b-r*.5],r*1.4,r*.62,"#bdb39a");
    }
  }
  const sorted = trees.map(t=>({...t,depth:v.depth(t.x,t.z)})).sort((a,b)=>a.depth-b.depth);
  for(const {x,z,size} of sorted) {
    const r=v.scale*size;
    const [a,b]=v.top(x,z);
    ellipse(ctx,[a+r*.12,b],r*.32,r*.093,"#0f2d2391");
  }
  for(const {x,z,size,i} of sorted) fir(forest,v.top(x,z),v.scale*size,i);
}

function buildScene(w: number,h: number,ratio: number,camera: Camera) {
  const v = projection(w,h,camera);
  const earth = sheet(w,h,ratio), field = sheet(w,h,ratio), forest = sheet(w,h,ratio);
  const side = Math.abs(v.sa)>.001 ? soilFace(earth,v,true) : undefined;
  const face = soilFace(earth,v,false);
  landscape(field,forest,v,ratio);
  return {...v,earth:earth.canvas,field:field.canvas,forest:forest.canvas,faces:side?[face,side]:[face]};
}
export type Valley = ReturnType<typeof buildScene>;
const scenes = new Map<string,Valley>();
export function valley(w: number,h: number,ratio: number,camera: Camera) {
  const key = [w,h,ratio,camera.yaw,camera.tilt].join(",");
  let scene = scenes.get(key);
  if (!scene) {
    scene = buildScene(w,h,ratio,camera);
    if (scenes.size>=4) scenes.delete(scenes.keys().next().value!);
    scenes.set(key,scene);
  }
  return scene;
}
