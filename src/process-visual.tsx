import { useCanvasAnimation } from "./canvas-animation";
import type { Process } from "./process-math";

type VisualProps = {kind:Process;value:number|null;secondary:number;parameter:number;label:string;playing:boolean};

function stroke(ctx:CanvasRenderingContext2D,points:number[][],color:string,width:number){
  ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);
  for(const [x,y] of points.slice(1))ctx.lineTo(x,y);
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap="round";ctx.stroke();
}
function fillPoly(ctx:CanvasRenderingContext2D,points:number[][],color:string) {
  ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);
  for(const [x,y] of points.slice(1))ctx.lineTo(x,y);
  ctx.closePath();ctx.fillStyle=color;ctx.fill();
}
function ellipse(ctx:CanvasRenderingContext2D,x:number,y:number,a:number,b:number,color:string){
  ctx.beginPath();ctx.ellipse(x,y,a,b,0,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
}
function tree(ctx:CanvasRenderingContext2D,x:number,y:number,h:number){
  stroke(ctx,[[x,y],[x,y-h*.54]],"#ac825f",h*.07);
  for(let i=0;i<3;i++){
    const row=y-h*(.12+i*.20),width=h*(.30-i*.058);
    fillPoly(ctx,[[x,row-h*.49],[x-width,row],[x,row+4]],i===2?"#92c477":"#6f9f6a");
    fillPoly(ctx,[[x,row-h*.49],[x+width,row],[x,row+4]],i===2?"#6fa963":"#3c7d59");
  }
}
function slopingTerrain(ctx:CanvasRenderingContext2D){
  fillPoly(ctx,[[53,160],[213,130],[380,160],[226,194]],"#6b9b68");
  fillPoly(ctx,[[53,160],[226,194],[226,222],[53,188]],"#966d49");
  fillPoly(ctx,[[226,194],[380,160],[380,188],[226,222]],"#764d39");
  stroke(ctx,[[53,171],[226,205],[380,171]],"#c9976a",1);
}
function render(ctx:CanvasRenderingContext2D,p:VisualProps,phase:number) {
  if(p.kind==="PTP"){
    slopingTerrain(ctx);
    const sky=ctx.createLinearGradient(0,16,0,57);sky.addColorStop(0,"#eef7f6");sky.addColorStop(1,"#88aab4");
    ctx.fillStyle=sky;ctx.beginPath();
    for(const [x,y,a,b] of [[159,38,40,18],[202,26,43,27],[246,35,44,21],[277,44,35,14],[223,47,91,18]]){
      ctx.moveTo(x+a,y);ctx.ellipse(x,y,a,b,0,0,2*Math.PI);
    }ctx.fill();
    if(p.value==null)return;
    const snow=p.value;
    for(let i=0;i<43;i++){
      const frozen=(i*13)%43/43<snow;
      const speed=frozen?23+i%10:102+i%21*3;
      const y=56+((i*19+phase*speed)%106);
      const x=102+(i*47)%230+(frozen?Math.sin(phase*2.4+i)*7:-y*.12);
      if(frozen){
        ellipse(ctx,x,y,1.3+i%3*.54,1.3+i%3*.48,"#e1fcffdb");
      }else {
        stroke(ctx,[[x+2,y-7],[x-2,y+2]],"#82d1fba8",1.4);
        if(y>149)ellipse(ctx,x-3,155+i%6,3.4,1.1,"#9fe9ff8a");
      }
    }
  } else if(p.kind==="RAD"){
    slopingTerrain(ctx);
    const count=Math.floor(p.secondary*9);
    for(let i=0;i<count;i++)tree(ctx,96+i*33,162-((i*3)%11),53+(i*13)%18);
    const slant=Math.min(102, 18+Math.tan(p.parameter*Math.PI/180)*28);
    ellipse(ctx,326,35,13,13,"#ffd277");
    for(let i=0;i<12;i++){
      const x=65+i*24;
      const passes = (i*7)%12/12<(p.value??0);
      const end=passes?156:102+(i*9)%22;
      stroke(ctx,[[x+slant,26],[x,end]],passes?"#ffdc87":"#ffd99180",passes?1.8:1.3);
      const shift=(phase*.9+i*.13)%.90;
      stroke(ctx,[[x+slant*(1-shift),26+(end-26)*shift],[x+slant*(.92-shift),26+(end-26)*(shift+.08)]],"#ffefd1",1.65);
    }
  } else {
    fillPoly(ctx,[[59,102],[352,102],[352,202],[59,202]],"#8e6b49");
    fillPoly(ctx,[[59,150],[352,150],[352,202],[59,202]],"#654c3f");
    const soil=ctx.createLinearGradient(0,101,0,196);soil.addColorStop(0,"#6e9ea0");soil.addColorStop(1,"#274d5d");
    ctx.globalAlpha=p.parameter*.8;
    ctx.fillStyle=soil;ctx.fillRect(59,102,293,100);ctx.globalAlpha=1;
    for(let i=0;i<65;i++){
      const x=61+(i*37)%283,y=104+(i*11)%94;
      ellipse(ctx,x,y,i%3===0?2:1.4,.8,i%2?"#dfc7994c":"#392f335b");
    }
    const layer=p.secondary;
    fillPoly(ctx,[[59,102],[352,102],[352,102+layer],[59,102+layer]],"#c18f62d0");
    if((p.value??0)>0)fillPoly(ctx,[[59,93],[59+(p.value??0)*293,93],[59+(p.value??0)*293,103],[59,103]],"#d7f4f5");
    const count = 7;
    for(let i=0;i<count;i++){
      const x=79+i*40;
      const end=43+(i*9)%17;
      const color="#8fe7db"+(i%3===0?"b8":"ed");
      stroke(ctx,[[x-5,97],[x-11,85],[x,73],[x-3,end]],color,1.6);
      stroke(ctx,[[x-9,end+6],[x-3,end],[x+2,end+7]],color,1.5);
      const f=(phase*.52+i*.13)%1;
      ellipse(ctx,x-5+Math.sin(f*9+i)*5,97-f*(97-end),2.4,1.5,"#c3fff2ad");
    }
  }
}
export default function ProcessVisual(props: VisualProps){
  const canvas=useCanvasAnimation((ctx,width,height,phase)=>{
    ctx.clearRect(0,0,width,height);
    const scale=Math.min(width/428,height/228);
    ctx.save();
    ctx.translate((width-428*scale)/2,(height-228*scale)/2);
    ctx.scale(scale,scale);
    render(ctx,props,phase);
    ctx.restore();
  },props.playing);
  return <canvas className="ml-process-art" ref={canvas} role="img" aria-label={props.label}/>;
}
