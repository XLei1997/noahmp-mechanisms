import { useCanvasAnimation } from "./canvas-animation";

type Scene =
  | { kind:"cover"; fraction:number; depth:number }
  | { kind:"compaction"; top:number; bottom:number; initialDepth:number }
  | { kind:"albedo"; reflectance:number; angle:number; direct:boolean; flurries:boolean };
type Point = [number,number];
type Fill = string | CanvasGradient;
type Context = CanvasRenderingContext2D;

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


// Deterministic textures keep the same terrain and grain locations in each comparison.
function noise(i:number) {
  let v = Math.imul(i ^ 35221, 0x45d9f3b);
  v = Math.imul(v ^ (v >>> 16), 0x45d9f3b);
  return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
}
function field(x:number,y:number) {
  const i=Math.floor(x), j=Math.floor(y), ix=i+3571*j;
  const a=x-i, b=y-j;
  const s=a*a*(3-2*a), t=b*b*(3-2*b);
  return (1-t)*(noise(ix)*(1-s)+noise(ix+1)*s)+t*(noise(ix+3571)*(1-s)+noise(ix+3572)*s);
}
function surface(width:number,height:number) {
  const canvas=document.createElement("canvas");
  canvas.width=width;
  canvas.height=height;
  return canvas.getContext("2d")!;
}

function haze(ctx:Context,x:number,y:number,w:number,h:number,color:string) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(w,h);
  const g=ctx.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,color);
  g.addColorStop(1,color.slice(0,7)+"00");
  ctx.fillStyle=g;
  ctx.fillRect(-1,-1,2,2);
  ctx.restore();
}

// Cache the distant scenery independently of the model samples and animation clock.
let landscape:HTMLCanvasElement | undefined;
function winterValley() {
  if (landscape) return landscape;
  const ctx=surface(1440,900);
  ctx.scale(2,2);
  ctx.translate(150,105);
  ctx.fillStyle=gradient(ctx,[0,-70],[0,228],[
    [0,"#0f2934"],[.29,"#35545e"],[.56,"#93b2b2"],[.76,"#375358"],[1,"#142e32"],
  ]);
  ctx.fillRect(-150,-105,720,450);
  haze(ctx,308,69,230,94,"#fff1cf79");
  for (let i=0;i<68;i++) haze(ctx,-133+noise(i)*664,16+noise(i+86)*67,21+noise(i+148)*75,1+noise(i+221)*6,"#e1edf217");

  for(let band=0;band<3;band++) {
    const ridge=(x:number)=>48+band*31+Math.cos(x/45+band)*13
      +28*field(x/67,band+14)+12*field(x/13,band+22)+4*field(x/3,band+12);
    const peaks:Point[]=[];
    for(let x=-150;x<=570;x++) peaks.push([x,ridge(x)]);
    polygon(ctx,[...peaks,[570,345],[-150,345]],gradient(ctx,[0,47+band*30],[0,190],[
      [0,["#637e88","#395b64","#22434b"][band]],[1,"#152f33"],
    ]));
    for(let x=-150;x<570;x++) {
      const y=ridge(x);
      if (!band) {
        const light=ridge(x-8)<y;
        const length=Math.max(0,(78-y)*(.11+.54*field(x/8,5)+.24*noise(x)));
        const drift=(field(x/17,22)-.55)*length;
        line(ctx,[x,y],[x+drift,y+length],light?"#daebed75":"#a8c5d03c",1.45);
      } else {
        const height=band*(2+noise(x+374)*9);
        const color=band===1?"#3c5c6490":"#1c3940e5";
        line(ctx,[x,y-height],[x,y+4],color,.52);
        for(let k=0;k<5;k++) {
          const r=height*(.04+.032*k);
          const top=y-height*(1-.15*k);
          polygon(ctx,[[x,top],[x-r,top+r*2],[x+r,top+r*1.7]],color);
        }
      }
    }
    if(band<2) haze(ctx,201,98+band*32,420,22,"#bcdae139");
  }
  ctx.fillStyle=gradient(ctx,[0,128],[0,212],[[0,"#152e3100"],[1,"#152e31"]]);
  ctx.fillRect(-150,128,720,217);
  haze(ctx,208,182,191,53,"#051415ef");
  landscape=ctx.canvas;
  return landscape;
}

// A fixed set of grains follows the top and bottom of each sampled layer.
// Only these six small textures are reused, regardless of the number of frames.
type Layer = "soil" | "upper" | "lower";
const faces=new Map<string,HTMLCanvasElement>();
function makeFace(side:boolean,kind:Layer) {
  const w=side?100:240;
  const lower=kind==="lower";
  const h=kind==="soil"?22:lower?50:25;
  const ctx=surface(w*2,h*2);
  ctx.scale(2,2);
  if(kind==="soil") {
    ctx.fillStyle=gradient(ctx,[0,0],[0,h],[
      [0,"#302d26"],[.21,"#604832"],[.35,"#97684c"],[.8,"#71523e"],[1,"#453c35"],
    ]);
    ctx.fillRect(0,0,w,h);
    for(let i=0;i<w*2;i++) {
      const x=noise(i+27)*w, y=noise(i+236)*h;
      line(ctx,[x,y],[x+noise(i+88)*3,y-.5],i%2?"#e9c58557":"#221d177a",.25+noise(i)*1.2);
    }
    for(let i=0;i<w/3;i++) {
      const x=noise(i+551)*w;
      const y=3+noise(i+384)*12;
      ctx.beginPath();
      ctx.moveTo(x,0);
      ctx.bezierCurveTo(x+3,4,x-4,4,x+noise(i)*3,y);
      ctx.strokeStyle="#caa9778f";
      ctx.lineWidth=.5;
      ctx.stroke();
    }
    if(side) {ctx.fillStyle="#0b232d65";ctx.fillRect(0,0,w,h);}
  } else {
    ctx.fillStyle=gradient(ctx,[0,0],[0,h],lower?
      [[0,"#7096ae"],[.08,"#9ebed0"],[.5,"#8bafc6"],[1,"#537a90"]]:
      [[0,"#fafcff"],[.25,"#d6e6ef"],[.85,"#a5c3d7"],[1,"#95bacf"]]);
    ctx.fillRect(0,0,w,h+.3);
    for(let j=0;j<9;j++) {
      ctx.beginPath();
      for(let i=0;i<=w;i+=3) ctx.lineTo(i,h*(j+.5)/9+1.65*field(i/36,j+10));
      ctx.lineWidth=.42+noise(j);
      ctx.strokeStyle=j%3?"#e9faff4b":"#314f6a30";
      ctx.stroke();
    }
    // The same grain positions contract with the thickness of their own layer.
    for(let i=0;i<w*(lower?4:2);i++) {
      const x=noise(i+832)*w, y=noise(i+957)*h;
      line(ctx,[x,y],[x+.3+noise(i)*1.3,y+.22],i%3?"#fbffff8b":"#35587563",.33+noise(i+924)*.7);
    }
    if(side) {ctx.fillStyle="#214b695b";ctx.fillRect(0,0,w,h);}
  }
  return ctx.canvas;
}
function layer(ctx:Context,low:number,high:number,kind:Layer) {
  for(const side of [false,true]) {
    const key=kind+(side?"-side":"-front");
    const image=faces.get(key)??makeFace(side,kind);
    faces.set(key,image);
    const [x,y]=side?point(0,0,high):point(0,1,high);
    ctx.save();
    ctx.transform(side?92:236,side?50:-46,0,1,x,y);
    ctx.drawImage(image,0,0,1,high-low+.25);
    ctx.restore();
  }
}

const width=480, height=256;
function buildTextures() {
  const n=width*height;
  const relief=new Float32Array(n);
  const rank=new Uint32Array(n);
  const snow=surface(width,height), meadow=surface(width,height);
  const ice=snow.createImageData(width,height), turf=meadow.createImageData(width,height);
  for(let i=0;i<n;i++) {
    const x=(i%width)/width, y=Math.floor(i/width)/height;
    const broad=field(x*5+1,y*3+8), fine=field(x*21,y*12);
    const grain=noise(i+1913);
    relief[i]=broad+.43*field(x*10+22,y*6)+.18*fine+.09*field(x*46,y*26)+.054*field(x*100,y*50)+grain*.035;
    const glint=grain>.991?25:0;
    const light=19*(broad-.5)+14*(fine-.5)+13*(grain-.5)+glint+13*(x-y);
    const k=4*i;
    ice.data[k]=222+light*1.33;
    ice.data[k+1]=236+light;
    ice.data[k+2]=245+light*.54;
    ice.data[k+3]=255;
    const grass=46*broad+34*fine+42*(grain-.5)+28*(x-y);
    turf.data[k]=78+grass;
    turf.data[k+1]=95+grass;
    turf.data[k+2]=47+grass*.61;
    turf.data[k+3]=255;
  }
  snow.putImageData(ice,0,0);
  meadow.putImageData(turf,0,0);
  for (let i=0;i<5200;i++) {
    const x=noise(i)*width, y=noise(i+831)*height;
    line(meadow,[x,y],[x-3*noise(i+2),y+noise(i+24)*6],i%3?"#e8d69077":"#31392499",.92);
  }
  // Equal-area texels, ranked once. The shape is illustrative. Only the target
  // fraction comes from the selected Fortran run.
  const order=Uint32Array.from({length:n},(_,i)=>i);
  order.sort((a,b)=>relief[a]-relief[b]);
  order.forEach((i,k)=>{rank[i]=k;});
  return {snow:snow.canvas,meadow:meadow.canvas,rank,ice};
}
let textures:ReturnType<typeof buildTextures>|undefined;
function projectTexture(ctx:Context,image:HTMLCanvasElement,z:number) {
  const [x,y]=point(0,0,z);
  ctx.save();
  ctx.transform(236/width,-46/width,92/height,50/height,x,y);
  ctx.drawImage(image,0,0);
  ctx.restore();
}
function coverTile(ctx:Context,fraction:number,depth:number) {
  const {meadow,rank,ice}=textures??=buildTextures();
  projectTexture(ctx,meadow,0);
  if(fraction<=0) return;
  const count=Math.round(fraction*rank.length);
  const mask=surface(width,height);
  const patch=mask.createImageData(width,height);
  patch.data.set(ice.data);
  for(let i=0;i<rank.length;i++) {
    if(rank[i]>=count) patch.data[i*4+3]=0;
  }
  mask.putImageData(patch,0,0);
  const rise=Math.min(8,depth*.14);
  mask.globalCompositeOperation="source-atop";
  mask.fillStyle="#64869ddd";
  mask.fillRect(0,0,width,height);
  for(let j=0;j<rise;j+=.85) projectTexture(ctx,mask.canvas,j);
  mask.putImageData(patch,0,0);
  projectTexture(ctx,mask.canvas,rise);
}

function snowSlab(ctx:Context,bottom:number,top:number,degree:number) {
  const high=bottom+top;
  if (bottom>0) layer(ctx,0,bottom,"lower");
  layer(ctx,bottom,high,"upper");
  projectTexture(ctx,(textures??=buildTextures()).snow,high);
  polygon(ctx,[point(0,0,high),point(1,0,high),point(1,1,high),point(0,1,high)],
    "rgba(35,78,108,"+(.87*(1-degree))+")");
  line(ctx,point(0,1,high),point(1,1,high),"#ffffffcf",1);
  line(ctx,point(0,0,high),point(0,1,high),"#d7e8f5c9",.95);
}

function settlement(ctx:Context,scene:Extract<Scene,{kind:"compaction"}>,phase:number) {
  snowSlab(ctx,scene.bottom,scene.top,.91);
  const high=scene.top+scene.bottom;
  const settled=scene.initialDepth-high;
  if(settled<.25) return;
  ctx.setLineDash([4,3]);
  line(ctx,point(0,1,scene.initialDepth),point(1,1,scene.initialDepth),"#28506fb8",1.15);
  line(ctx,point(0,1,scene.initialDepth),point(0,0,scene.initialDepth),"#dcf5ffdb",1.15);
  ctx.setLineDash([]);
  if(settled<3) return;
  const head=Math.min(3.5,settled*.36);
  for(const u of [.19,.51,.83]) {
    const [x,y]=point(u,1,high);
    line(ctx,[x,y-settled],[x,y],"#125479e3",1.7);
    line(ctx,[x-head,y-head],[x,y],"#125479e3",1.7);
    line(ctx,[x+head,y-head],[x,y],"#125479e3",1.7);
    const d=(phase*.78)%1;
    line(ctx,[x,y-settled*(1-d)],[x,y-settled*Math.max(0,.8-d)],"#9af4fd",1.1);
  }
}

function ray(ctx:Context,from:Point,to:Point,t:number,outgoing:boolean,energy:number) {
  const color=outgoing?"#8bfbff":"#ffd16e";
  ctx.save();
  ctx.globalAlpha=energy;
  const g=gradient(ctx,from,to,outgoing?
    [[0,"#dbffff"],[.58,color],[1,color+"00"]]:
    [[0,color+"00"],[.45,color+"e5"],[1,"#ffec9e"]]);
  const at=(f:number):Point=>[from[0]+f*(to[0]-from[0]),from[1]+f*(to[1]-from[1])];
  line(ctx,from,to,gradient(ctx,from,to,outgoing?
    [[0,"#12384a80"],[1,"#12384a00"]]:[[0,"#784d1900"],[1,"#784d1980"]]),3.4);
  line(ctx,from,to,g,outgoing?2.2:1.68);
  if(t>=0 && t<=1.12) {
    const head=at(Math.min(1,t)),tail=at(Math.max(0,t-.12));
    line(ctx,tail,head,"#fffde4",2.3);
    haze(ctx,head[0],head[1],5,5,color+"a0");
  }
  ctx.restore();
}
function light(ctx:Context,scene:Extract<Scene,{kind:"albedo"}>,phase:number) {
  const amount=scene.reflectance;
  const zenith=scene.angle*Math.PI/180;
  if(scene.direct) {
    haze(ctx,208+Math.sin(zenith)*161,88-73*Math.cos(zenith),95,82,"#ffde8466");
  }
  for(let i=0;i<6;i++) {
    const hit=point(.09+.16*i,.23+.38*(i%2),11);
    const theta=scene.direct?zenith:(noise(i+724)-.5)*2.5;
    const horizontalLimit=theta>0?388-hit[0]:hit[0]-32;
    const length=Math.min(scene.direct?107:88,horizontalLimit/Math.abs(Math.sin(theta)),(hit[1]-8)/Math.cos(theta));
    const start:Point=[hit[0]+length*Math.sin(theta),hit[1]-length*Math.cos(theta)];
    // Snow scatters the outgoing shortwave over a range of directions.
    const phi=(i-2.5)*.3-.42;
    const reach=Math.min(92,(hit[0]-32)/Math.abs(Math.sin(phi)),(hit[1]-8)/Math.cos(phi))*amount;
    const end:Point=[hit[0]+Math.sin(phi)*reach,hit[1]-Math.cos(phi)*reach];
    const travel=((phase*.65+i*.38)%1)*2;
    ray(ctx,start,hit,travel,false,1);
    haze(ctx,hit[0],hit[1],16,5,"#fff6c8e6");
    if(amount>0) ray(ctx,hit,end,(travel-1)/amount,true,amount);
  }
  if(scene.flurries) {
    for(let i=0;i<76;i++) {
      const t=(noise(i+707)+phase*(.2+.14*noise(i+88)))%1;
      const [x,y]=point(noise(i),noise(i+272),11);
      const drift=(1-t)*(13+Math.sin(phase*2.2+i)*6);
      const r=.55+noise(i+341)*1.25;
      ctx.fillStyle="#fcffffea";
      ctx.beginPath();
      ctx.ellipse(x-drift,y-(1-t)*105,r,r*.86,phase+i,0,2*Math.PI);
      ctx.fill();
    }
  }
}

function drawScene(ctx:Context,w:number,h:number,scene:Scene,phase:number) {
  const s=Math.min(w/376,h/235);
  ctx.fillStyle="#152e31";
  ctx.fillRect(0,0,w,h);
  ctx.save();
  ctx.translate((w-420*s)/2,(h-235*s)/2);
  ctx.scale(s,s);
  ctx.drawImage(winterValley(),-150,-105,720,450);
  if(scene.kind==="cover") ctx.transform(1,0,0,1.28,0,-58);
  layer(ctx,-22,0,"soil");
  if(scene.kind==="cover") coverTile(ctx,scene.fraction,scene.depth);
  else if(scene.kind==="compaction") settlement(ctx,scene,phase);
  else {
    snowSlab(ctx,0,11,scene.reflectance);
    light(ctx,scene,phase);
  }
  ctx.restore();
}

export default function SnowVisual({scene,playing,label}:{scene:Scene;playing:boolean;label:string}) {
  const canvas=useCanvasAnimation((ctx,w,h,phase)=>drawScene(ctx,w,h,scene,phase),playing&&scene.kind!=="cover");
  return <canvas className="ml-process-art ml-snow-art" ref={canvas} role="img" aria-label={label}/>;
}
