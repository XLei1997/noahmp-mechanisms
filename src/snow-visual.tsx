import { useCanvasAnimation } from "./canvas-animation";

type Scene =
  | { kind:"cover"; fraction:number; depth:number }
  | { kind:"compaction"; top:number; bottom:number; initialDepth:number }
  | { kind:"albedo"; reflectance:number; angle:number; direct:boolean; flurries:boolean };
type Point = [number,number];
type Fill = string | CanvasGradient;
type Context = CanvasRenderingContext2D;

const cols = 22;
const rows = 17;
const distance = (x:number,y:number,cx:number,cy:number) => (x-cx)**2+(y-cy)**2;
const noise = (index:number) => {
  const n = Math.sin(index*91.71+3.42)*43758.5453;
  return n-Math.floor(n);
};
const patchOrder = Array.from({length:cols*rows},(_,i)=>{
  const x=i%cols/(cols-1), y=Math.floor(i/cols)/(rows-1);
  return {i, score:Math.min(distance(x,y,.29,.28),distance(x,y,.66,.63)*.86,distance(x,y,.87,.19)*1.4)+.025*noise(i)};
}).sort((a,b)=>a.score-b.score);
const patchRank = new Array<number>(patchOrder.length);
patchOrder.forEach(({i},rank)=>{patchRank[i]=rank;});

function point(u:number,v:number,z=0):Point {
  return [44+236*u+92*v,146-46*u+50*v-z];
}

function polygon(ctx:Context,points:Point[],fill:Fill) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i=1;i<points.length;i++) ctx.lineTo(...points[i]);
  ctx.closePath();
  ctx.fillStyle=fill;
  ctx.fill();
}

function line(ctx:Context,from:Point,to:Point,color:Fill,width=1) {
  ctx.strokeStyle=color;
  ctx.lineWidth=width;
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.lineTo(...to);
  ctx.stroke();
}

function gradient(ctx:Context,a:Point,b:Point,stops:[number,string][]) {
  const fill=ctx.createLinearGradient(...a,...b);
  stops.forEach(([position,color])=>fill.addColorStop(position,color));
  return fill;
}

function background(ctx:Context) {
  const glow=ctx.createRadialGradient(273,30,6,240,102,220);
  glow.addColorStop(0,"#456b6a");
  glow.addColorStop(.58,"#244344");
  glow.addColorStop(1,"#193334");
  ctx.fillStyle=glow;
  ctx.fillRect(0,0,420,235);
  for (const [i,base] of [124,134,142].entries()) {
    const peaks:Point[]=[[-3,base]];
    for(let x=0;x<=440;x+=14) {
      peaks.push([x,base-Math.sin(x/57+i*1.6)*14-noise(i*37+x)*7]);
    }
    peaks.push([423,208],[-3,208]);
    polygon(ctx,peaks,["#395c5d","#315355","#2a4a4c"][i]);
  }
  ctx.save();
  ctx.translate(213,177);
  ctx.scale(1,.24);
  const shadow=ctx.createRadialGradient(0,0,12,0,0,185);
  shadow.addColorStop(0,"#0a2225b8");
  shadow.addColorStop(.7,"#102c2e82");
  shadow.addColorStop(1,"#102b2c00");
  ctx.fillStyle=shadow;
  ctx.fillRect(-185,-185,370,370);
  ctx.restore();
}

function sideFaces(ctx:Context,low:number,high:number,front:Fill,right:Fill) {
  polygon(ctx,[point(0,1,high),point(1,1,high),point(1,1,low),point(0,1,low)],front);
  polygon(ctx,[point(1,1,high),point(1,0,high),point(1,0,low),point(1,1,low)],right);
}

function soil(ctx:Context) {
  sideFaces(ctx,-23,0,
    gradient(ctx,[0,161],[0,215],[[0,"#906b51"],[.55,"#69523e"],[1,"#493d35"]]),
    gradient(ctx,[0,101],[0,169],[[0,"#695b4b"],[1,"#463d34"]]));
  for(let i=0;i<100;i++) {
    const u=noise(i*3+2), v=noise(i*3+3);
    const p=i%3 ? point(u,1,-(2+v*18)) : point(1,u,-(2+v*18));
    line(ctx,p,[p[0]+1+noise(i*3+4)*3,p[1]-.3],i%2?"#b48b6364":"#322c2b72",.65);
  }
  line(ctx,point(0,1,-8),point(1,1,-8),"#9b745d70",.8);
}

function coverTile(ctx:Context,fraction:number,depth:number) {
  polygon(ctx,[point(0,0),point(1,0),point(1,1),point(0,1)],"#5c7953");
  const snowHeight=Math.min(8,depth*.15);
  const snowCells=Math.round(fraction*patchRank.length);
  for(let j=0;j<rows;j++) {
    for(let i=0;i<cols;i++) {
      const index=j*cols+i;
      const snow=patchRank[index]<snowCells;
      const u=i/cols,v=j/rows, dx=1/cols,dy=1/rows;
      const brightness=noise(index)*.6+.4*(1-v);
      const corners=[point(u,v),point(u+dx+.0006,v),point(u+dx+.0006,v+dy+.0006),point(u,v+dy+.0006)];
      if (snow) {
        const raised=corners.map(([x,y]):Point=>[x,y-snowHeight]);
        polygon(ctx,[raised[3],raised[2],corners[2],corners[3]],"#9abac8");
        polygon(ctx,raised,`hsl(203 32% ${82+16*brightness}%)`);
      } else {
        polygon(ctx,corners,`hsl(${76+38*brightness} ${22+13*brightness}% ${33+17*brightness}%)`);
        if (noise(index*2+4)>.72) {
          const [x,y]=point(u+dx*.52,v+dy*.61);
          line(ctx,[x,y],[x-1.8,y-2.8],"#b0bb81be",.8);
          line(ctx,[x,y],[x+1.9,y-3.5],"#a7b48ba8",.7);
        }
      }
    }
  }
}

function snowSlab(ctx:Context,bottom:number,top:number,degree:number) {
  const high=bottom+top;
  if(bottom>0) {
    sideFaces(ctx,0,bottom,
      gradient(ctx,[0,170-bottom],[0,194],[[0,"#a1c5d6"],[.7,"#6d9caf"],[1,"#5e8a9f"]]),
      gradient(ctx,[0,103-bottom],[0,151],[[0,"#729aad"],[1,"#4e768b"]]));
  }
  sideFaces(ctx,bottom,high,
    gradient(ctx,[0,148-high],[0,195-bottom],[[0,"#eff7fc"],[1,"#a5c6d8"]]),
    gradient(ctx,[0,101-high],[0,153-bottom],[[0,"#c2dce8"],[1,"#779fb6"]]));
  const tone=Math.round(82+14*degree);
  polygon(ctx,[point(0,0,high),point(1,0,high),point(1,1,high),point(0,1,high)],
    gradient(ctx,[240,75-high],[90,180-high],[[0,"#f7fbfb"],[1,`hsl(205 37% ${tone}%)`]]));
  for(let i=0;i<134;i++){
    const u=noise(i*3+9), v=noise(i*3+10);
    const face=i%4!==0;
    const p=face ? point(u,v,high) : point(u,1,v*high);
    line(ctx,p,[p[0]+.8+noise(i*3+11)*2.4,p[1]-.15],i%3?"#54788d34":"#ffffffba",.58);
  }
  line(ctx,point(0,1,high),point(1,1,high),"#f3fbffcc",1.05);
  line(ctx,point(1,0,high),point(1,1,high),"#def2f8af",1);
}

function settlement(ctx:Context,scene:Extract<Scene,{kind:"compaction"}>,phase:number) {
  snowSlab(ctx,scene.bottom,scene.top,.7);
  const top=scene.top+scene.bottom;
  ctx.setLineDash([3,5]);
  line(ctx,point(0,1,scene.initialDepth),point(1,1,scene.initialDepth),"#e9f9f7a0");
  line(ctx,point(1,1,scene.initialDepth),point(1,0,scene.initialDepth),"#e9f9f77a");
  ctx.setLineDash([]);
  if (scene.initialDepth-top < 1) return;
  for(const u of [.19,.48,.77]) {
    const [x,y]=point(u,.94,top+2);
    const fall=(phase*.62+u)%1;
    const tip=y-(1-fall)*(scene.initialDepth-top);
    line(ctx,[x,tip-9],[x,tip],"#e4fcf5de",1.2);
    line(ctx,[x-3,tip-4],[x,tip],"#e4fcf5de",1.2);
    line(ctx,[x,tip],[x+3,tip-4],"#e4fcf5de",1.2);
  }
}

function light(ctx:Context,scene:Extract<Scene,{kind:"albedo"}>,phase:number) {
  const high=11;
  for(let i=0;i<8;i++){
    const u=.08+(i%4)*.23,v=.24+Math.floor(i/4)*.51;
    const [x,y]=point(u,v,high);
    const slant=scene.direct ? Math.min(104,Math.tan(scene.angle*Math.PI/180)*46) : (noise(i+219)-.5)*128;
    const top:Point=[x+slant,y-50];
    const end:Point=[x-(22+scene.reflectance*36)*(scene.direct?1:(i%3-1)),y-26-scene.reflectance*23];
    const incoming=gradient(ctx,top,[x,y],[[0,"#ffde9300"],[.5,"#ffe29dcb"],[1,"#fff0bee5"]]);
    const outgoing=gradient(ctx,[x,y],end,[[0,`rgba(190,244,244,${scene.reflectance*.88})`],[1,"#fffefa00"]]);
    line(ctx,top,[x,y],incoming,1.4);
    line(ctx,[x,y],end,outgoing,.6+2.2*scene.reflectance);
    const t=(phase*.85+i*.211)%1;
    const s=(t+.58)%1;
    line(ctx,[top[0]-slant*t,top[1]+50*t],[top[0]-slant*(t+.09),top[1]+50*(t+.09)],"#fff3c7bc",1.55);
    const reflect=gradient(ctx,[x,y],end,[[0,`rgba(217,255,246,${scene.reflectance})`],[1,"#fbfff500"]]);
    line(ctx,[x+(end[0]-x)*s,y+(end[1]-y)*s],[x+(end[0]-x)*(s+.13),y+(end[1]-y)*(s+.13)],reflect,1.9);
  }
  if(scene.flurries) {
    ctx.fillStyle="#fbffffd9";
    for(let i=0;i<30;i++){
      const y=23+((noise(i*7)*90+phase*(12+noise(i*7+1)*10))%95);
      const x=99+noise(i*7+2)*266+Math.sin(phase*2+i)*5;
      ctx.beginPath();ctx.arc(x,y,.55+noise(i)*.95,0,Math.PI*2);ctx.fill();
    }
  }
}

export default function SnowVisual({scene,playing,label}:{scene:Scene;playing:boolean;label:string}) {
  const canvas=useCanvasAnimation((ctx,w,h,phase)=>{
    ctx.clearRect(0,0,w,h);
    const s=Math.min(w/420,h/235);
    ctx.save();
    ctx.translate((w-420*s)/2,(h-235*s)/2);
    ctx.scale(s,s);
    background(ctx);
    soil(ctx);
    if(scene.kind==="cover") coverTile(ctx,scene.fraction,scene.depth);
    else if(scene.kind==="compaction") settlement(ctx,scene,phase);
    else {
      snowSlab(ctx,0,11,scene.reflectance);
      light(ctx,scene,phase);
    }
    ctx.restore();
  },playing && scene.kind!=="cover");
  return <canvas className="ml-process-art ml-snow-art" ref={canvas} role="img" aria-label={label}/>;
}
