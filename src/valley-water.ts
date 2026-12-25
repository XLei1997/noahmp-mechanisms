import type { RunFrame } from "./runoff";

// An offline soil column has no diagnosed recharge vector for the renderer.
export type TerrainFrame = Pick<RunFrame,"rain"|"infiltration"|"surface"|"subsurface"|"water"|"depth"|"area"|"lateral"> & {
  recharge:number|null;
};
import { X, Z, base, ellipse, fract, ground, path, rand, river, stroke, unit } from "./valley";
import type { Context, Valley, XY } from "./valley";

export const colors = { rain:"#8cd9ff", infiltration:"#70ecc5", surface:"#ffd071", subsurface:"#b6adff", lateral:"#ed96e1" };
export type Flow = keyof typeof colors;
type ParticlePath = (t: number) => XY;
const points = (n: number, at: ParticlePath) => Array.from({length:n+1},(_,i)=>at(i/n));
const signal = (q: number) => unit(Math.log1p(q)/Math.log1p(170));
const table = (depth: number) => -.19 - .297*depth;
const strength = (flow: Flow, focus: Flow|null) => !focus || flow===focus ? 1 : .18;
const streamWidth = (z: number, q: number) => (.062+.255*q)*(1+.108*Math.cos(7*z)+.055*Math.sin(16*z));

// The trajectory represents the direction of a flux. An absent path and a
// zero rate have no moving tracers. Visual widths and speeds are schematic.
function trace(ctx: Context, at: ParticlePath, size: number, amount: number, phase: number,
               color: string, arrows: boolean, seed: number) {
  if (amount <= 1e-8) return;
  const flow = signal(amount);
  const width = (1.46+1.34*flow)*size;
  const shape = path(points(20,at));
  stroke(ctx,shape,color+"59",width*3.2);
  if (arrows) {
    stroke(ctx,shape,"#0c242dd6",width+size*2.2);
    stroke(ctx,shape,color,width);
    const [x,y] = at(1), [a,b] = at(.89);
    const angle = Math.atan2(y-b,x-a);
    const head = (7.9+flow*2.5)*size;
    const tip = path([[x,y],...[angle-.49,angle+.49].map((theta):XY=>[x-head*Math.cos(theta),y-head*Math.sin(theta)])]);
    tip.closePath();
    stroke(ctx,tip,"#0e2c34a1",size*1.7);
    ctx.fillStyle=color;
    ctx.fill(tip);
  }
  const count = 2+Math.round(3*flow);
  for(let i=0;i<count;i++){
    const t=fract(seed+i/count+phase*(.39+flow*.59));
    const line=path([at(Math.max(0,t-.054)),at(t)]);
    stroke(ctx,line,arrows?"#f3fff8":color,width*1.18);
  }
}

export function cutaway(ctx: Context,v: Valley,f: TerrainFrame,focus: Flow|null) {
  for(const {layers,edge} of v.faces) {
    layers.forEach((layer,i)=>{
      const saturation=f.water[i];
      ctx.fillStyle="rgba(18,42,46,"+(saturation*.51)+")";
      ctx.fill(layer);
      if (saturation>.65) {
        ctx.fillStyle="rgba(24,114,139,"+((saturation-.65)*.78)+")";
        ctx.fill(layer);
      }
    });
    if(f.depth==null) continue;
    const level=table(f.depth);
    const left=edge(0,level), right=edge(1,level);
    ctx.globalAlpha=focus==="infiltration"||focus==="surface"||focus==="rain" ? .55 : 1;
    ctx.fillStyle="#14769cb3";
    ctx.fill(path([left,right,edge(1,base),edge(0,base)]));
    stroke(ctx,path([left,right]),"#88e5ef",1.4);
    for (let i=0; i<57; i++) {
      const u=rand(i)*.965,y=level+(base-level)*rand(i+102);
      stroke(ctx,path([edge(u,y),edge(u+.005+.023*rand(i+37),y)]),i%2?"#9af0ed55":"#0a42556e",.86);
    }
    ctx.globalAlpha=1;
  }
}

// A wetted strip in the valley illustrates the area diagnostic. It is not
// a geographical delineation of saturation or a routed channel hydrograph.
export function surface(ctx: Context,v: Valley,f: TerrainFrame,focus: Flow|null,time: number,arrows: boolean) {
  const q=signal(f.surface), scale=Math.max(.82,v.scale/60);
  const along=(z: number, offset: number) => v.top(river(z)+offset,z,.012);
  const bank=(side: number, width: number, extra=0) => points(72,t=>{
    const z=(t*2-1)*Z;
    return along(z,side*(streamWidth(z,q)*width+extra));
  });
  const band=(width: number, fill: string,extra=0) => {
    ctx.fillStyle=fill;
    ctx.fill(path([...bank(-1,width,extra),...bank(1,width,extra).reverse()]));
  };
  if(f.area!=null && f.area>0) band(1,"#21675765",f.area*.72);
  if(f.surface<=1e-8) return;

  ctx.globalAlpha=strength("surface",focus);
  band(1.13,"#384c40bf");
  band(1,"#155866");
  band(.88,"#2c899a");
  band(.68,"#4aabbb");
  band(.39,"#77c6cb");
  // Crests follow the thalweg. Faster water has more foam at the bends.
  for (let i=0; i<27+69*q; i++) {
    const z=-Z+2*Z*fract(rand(i+70)+time*(.14+q*.32)*(.8+rand(i)*.32));
    const drift=(rand(i+210)-.5)*1.87;
    const length=.035+rand(i+800)*(.14+q*.17);
    const crest=points(4,t=>{
      const p=Math.min(Z,z+t*length);
      return along(p,streamWidth(p,q)*drift+.01*Math.sin(t*3+i));
    });
    stroke(ctx,path(crest),i%3?"#d7ffffa9":"#1255758a",scale*(.4+rand(i)*1.1));
  }
  // Fixed descending courses on the common relief. Stop at the wetted edge.
  for (const [i,[from,start,end]] of [
    [-2.38,.22,1.29],[2.49,.43,1.56],[-1.63,-.58,.52],[1.59,-1.06,.29],[-1.76,1.17,1.63],[1.25,-1.31,-.68],
  ].entries()) {
    if (i>1+q*5) break;
    const coursePoint=(t:number):XY=>[
      from+(river(end)-from)*t + .036*Math.sin(Math.PI*t*6),
      start+(end-start)*t + .04*Math.sin(t*Math.PI*4),
    ];
    let limit=1;
    while(limit>.5) {
      const [x,z]=coursePoint(limit-.01);
      if(Math.abs(x-river(z))>streamWidth(z,q)*.72) break;
      limit-=.01;
    }
    const at:ParticlePath=t=>{
      const [x,z]=coursePoint(t*limit);
      return v.top(x,z,.022);
    };
    const course=path(points(28,at));
    stroke(ctx,course,"#173c3b6e",(.8+q*5.3)*scale);
    stroke(ctx,course,"#80ddf1d4",(.42+q*3.46)*scale);
    for(let j=0; j<4; j++) {
      const t=fract(time*(.46+.49*q)+i*.153+j*.25);
      stroke(ctx,path([at(Math.max(0,t-.045)),at(t)]),"#dcffffec",scale*1.05);
    }
    if (i<2 && arrows) trace(ctx,at,scale,f.surface,time,colors.surface,true,i*.2);
    if (q>.15) {
      const [x,z]=coursePoint(limit);
      for(let j=0;j<11;j++) {
        const age=fract(rand(j)+time*1.51);
        const offset=Math.sign(x-river(z))*age*streamWidth(z,q)*.78;
        const p=v.top(x-offset+q*(rand(j+23)-.5)*.11,Math.min(Z,z+age*.14),.035);
        ellipse(ctx,p,(1-age)*1.8*scale*q,.76*scale,"#e5ffffab");
      }
    }
  }
  ctx.globalAlpha=1;
}

export function subsurface(ctx: Context,v: Valley,f: TerrainFrame,focus: Flow|null,time: number,arrows: boolean) {
  const scale=Math.max(.82,v.scale/60);
  if(f.infiltration>1e-8) {
    ctx.globalAlpha=strength("infiltration",focus);
    const amount=signal(f.infiltration);
    // Trace entry into the topsoil only. Layer wetness is drawn independently
    // from the four model states, so the trails do not imply a wetting depth.
    for(let i=0; i<21; i++) {
      const x=(rand(i+310)-.5)*2*(X-.19);
      const a=ground(x,Z);
      const at:ParticlePath=t=>v.front(x+.032*Math.sin(t*6+i),a-(a+.225)*t);
      const t=fract(time*(.52+amount*.53)+rand(i));
      stroke(ctx,path([at(Math.max(0,t-.18)),at(t)]),"#8bfae1b8",scale*(.67+amount));
    }
    for (const x of [-1.79,-.97,1.52]) {
      const y=ground(x,Z);
      const at:ParticlePath=t=>v.front(x+.055*Math.sin(t*3.8),y+.065-(y+.31)*t);
      trace(ctx,at,scale,f.infiltration,time,colors.infiltration,arrows,x);
    }
  }
  ctx.globalAlpha=strength("subsurface",focus);
  if(f.depth==null) {
    for (const x of [-.23,.42,1.10]) {
      const at:ParticlePath=t=>v.front(x+.036*Math.sin(5*t),-.94+t*(base+.82));
      trace(ctx,at,scale,f.subsurface,time,colors.subsurface,arrows && x===.42,x);
    }
  } else {
    const level=table(f.depth), mid=(level+base)*.5;
    const discharge:ParticlePath=t=>v.front(-.37+2.37*t,mid+.04*Math.sin(3*t));
    trace(ctx,discharge,scale,f.subsurface,time,colors.subsurface,arrows,0);
    const recharge:ParticlePath=t=>v.front(-.91+.08*Math.sin(t*3),level+.26-.49*t);
    if(f.recharge!==null)trace(ctx,recharge,scale,f.recharge,time,colors.subsurface,arrows,.3);
    ctx.globalAlpha=strength("lateral",focus);
    const exchange:ParticlePath=t=>v.front(-X-.25+1.35*(f.lateral>0?t:1-t),mid-.04*Math.sin(t*3));
    trace(ctx,exchange,scale,Math.abs(f.lateral),time,colors.lateral,arrows,.15);
  }
  ctx.globalAlpha=1;
}

export function rain(ctx: Context,v: Valley,f: TerrainFrame,focus: Flow|null,time: number) {
  if (f.rain<=0) return;
  const intensity=unit(Math.sqrt(f.rain/200));
  const count=Math.ceil(9+intensity*279);
  const size=Math.max(.74,v.scale/60), opacity=strength("rain",focus);
  for(let i=0;i<count;i++) {
    const x=(rand(i+3101)-.5)*(2*X-.12),z=(rand(i+871)-.5)*(2*Z-.08);
    const [a,b]=v.top(x,z);
    const fall=b*(.87+.13*rand(i+21));
    const depth=unit(.5+v.depth(x,z)/(2*v.halfDepth));
    const drift=.085 + intensity*.095 + .03*Math.cos(time*1.7+i*.017);
    const duration=fall/((4.2+rand(i+200)*2.5)*v.scale);
    const impact=.115;
    const cycle=duration+impact;
    const age=fract(rand(i+76)+time/cycle)*cycle;
    if(age<duration) {
      const height=fall*(1-age/duration);
      const y=b-height, px=a-height*drift;
      const length=(4+7*rand(i+102)+2*depth)*size*(1+intensity*.72);
      ctx.globalAlpha=opacity*(.37+depth*.52)*unit(age*21);
      stroke(ctx,path([[px-length*drift,y-length],[px,y]]),i%4?"#8dd8fe":"#daf5ff",(.46+depth*.85)*size);
    } else {
      const t=(age-duration)/impact;
      ctx.globalAlpha=opacity*(1-t)*(.42+depth*.54);
      if (f.surface>0 && Math.abs(x-river(z))<streamWidth(z,signal(f.surface))) {
        ctx.beginPath();
        ctx.ellipse(a,b,(1+7*t)*size,(.7+2*t)*size,.08,0,Math.PI*2);
        ctx.strokeStyle="#f4ffff";
        ctx.lineWidth=.9*size;
        ctx.stroke();
      } else {
        for(const sign of [-1,1]) {
          const lift=4*t*(1-t)*(1.5+rand(i+sign)*3);
          ellipse(ctx,[a+sign*size*(.6+3.5*t),b-lift*size],size*.72,size*.86,"#e3fbff");
        }
      }
    }
  }
  ctx.globalAlpha=1;
}
