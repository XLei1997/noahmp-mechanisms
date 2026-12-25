import {Climate,Legend} from "./climate";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";
import { Earth, Minus, Plus, LocateFixed } from "lucide-react";
import { useTranslation } from "./i18n";
import type {Study} from "./study-data";
import {Distance,GeoLabels,LayerNotes,MapLayers,useOverlay} from "./map-layers";
import { land } from "./world-land";
import "./world-map.css";

type Marker = { id:string; label:string; lon:number; lat:number; count:number; items?:Study[]; group?:boolean };
type Props = { children?:ReactNode; study?:Study; focus:number; markers:Marker[]; active:string; onSelect:(id:string)=>void };
type Point = { x:number; y:number };
type Size = { w:number; h:number };
type View = Point & { zoom:number };
type Pin = Marker & Point & { anchor:Point };
const maxZoom=136;
const home:View={x:180,y:90,zoom:1};
const clamp=(v:number,low:number,high:number)=>Math.max(low,Math.min(v,high));
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const scale=(size:Size,zoom:number)=>Math.min(size.w/360,size.h/180)*zoom;
const center=({w,h}:Size)=>({x:w/2,y:h/2});
function constrain({x,y,zoom}:View,size:Size):View{
  const k=scale(size,zoom);
  const dx=Math.max(0,180-size.w/(2*k)),dy=Math.max(0,90-size.h/(2*k));
  return {zoom,x:clamp(x,180-dx,180+dx),y:clamp(y,90-dy,90+dy)};
}
// Keep the geographic point beneath a moving pointer or two-finger midpoint fixed.
function transform(v:View,size:Size,ratio:number,a:Point,b:Point=a):View{
  const before=scale(size,v.zoom),zoom=clamp(v.zoom*ratio,1,maxZoom),after=scale(size,zoom);
  const {x,y}=center(size);
  return constrain({zoom,x:v.x+(a.x-x)/before-(b.x-x)/after,y:v.y+(a.y-y)/before-(b.y-y)/after},size);
}
function screen(m:Marker,v:View,size:Size):Point{
  const k=scale(size,v.zoom);
  return {x:size.w/2+(m.lon+180-v.x)*k,y:size.h/2+(90-m.lat-v.y)*k};
}
function inside(p:Point,{w,h}:Size){return p.x>=0&&p.x<=w&&p.y>=0&&p.y<=h;}
function toolbar(p:Point,{w,h}:Size){return p.x>w-161&&p.y>h-62;}

// Resolve collisions in screen pixels. Preserve the geographic anchor and draw
// a leader whenever a marker moves so adjacent studies stay individually accessible.
function cluster(markers:Marker[],view:View,size:Size,active:string,zh:boolean){
  const visible=markers.filter(m=>inside(screen(m,view,size),size));
  if(view.zoom>=16||visible.length<7)return visible;
  // Keep the selected marker clickable and merge nearby locations at screen scale.
  const bins:{lon:number;lat:number;items:Marker[]}[]=[];
  const limit=(size.w<480?39:46)/scale(size,view.zoom);
  for(const m of visible){
    if(m.id===active)continue;
    let best:typeof bins[number]|undefined,d=limit;
    for(const bin of bins){
      const dist=Math.hypot(m.lon-bin.lon,m.lat-bin.lat);
      if(dist<d){d=dist;best=bin;}
    }
    if(!best){bins.push({lon:m.lon,lat:m.lat,items:[m]});continue;}
    const n=best.items.push(m);
    best.lon+=(m.lon-best.lon)/n;best.lat+=(m.lat-best.lat)/n;
  }
  const groups=bins.map(({lon,lat,items})=>{
    if(items.length===1)return items[0];
    const count=new Set(items.flatMap(m=>m.items?.map(s=>s.id)??[m.id])).size;
    return {id:"group-"+items[0].id,lon,lat,group:true,count,
      label:zh?"放大查看 "+items.length+" 处研究区":"Zoom to "+items.length+" locations"};
  });
  return [...visible.filter(m=>m.id===active),...groups];
}
function distribute(markers:Marker[],view:View,size:Size){
  const placed:Pin[]=[];
  const gap=size.w<480?29:33;
  const points=markers.map(m=>({...m,anchor:screen(m,view,size)})).filter(m=>inside(m.anchor,size));
  for(const m of points){
    const fit=(a:Point)=>({x:clamp(a.x,17,size.w-17),y:clamp(a.y,17,size.h-17)});
    const valid=(p:Point)=>!toolbar(p,size)&&!(view.zoom>=2.6&&p.y>size.h-53&&p.x<108)&&placed.every(other=>distance(p,other)>=gap);
    let at=fit(m.anchor);
    if(!valid(at)){
      const nearby=points.filter(other=>other!==m&&distance(other.anchor,m.anchor)<gap*2);
      const bias=nearby.reduce((a,b)=>({x:a.x+m.anchor.x-b.anchor.x,y:a.y+m.anchor.y-b.anchor.y}),{x:0,y:0});
      const angle=Math.atan2(bias.y,bias.x);
      outer: for(let radius=gap/3;radius<=Math.hypot(size.w,size.h);radius+=gap/3){
        const n=Math.ceil(2*Math.PI*radius/(gap/3));
        for(let i=0;i<n;i++){
          const t=angle+(i%2?-1:1)*Math.ceil(i/2)*2*Math.PI/n;
          const slot=fit({x:m.anchor.x+radius*Math.cos(t),y:m.anchor.y+radius*Math.sin(t)});
          if(valid(slot)){at=slot;break outer;}
        }
      }
    }
    placed.push({...m,...at});
  }
  return placed;
}

function Callout({pin,pins,size}:{pin:Pin;pins:Pin[];size:Size}){
  const {t}=useTranslation();
  const ref=useRef<HTMLDivElement>(null);
  const [box,measure]=useState({w:140,h:45});
  useLayoutEffect(()=>{
    const el=ref.current;
    if(!el)return;
    const observer=new ResizeObserver(()=>measure({w:el.offsetWidth,h:el.offsetHeight}));
    observer.observe(el);
    return ()=>observer.disconnect();
  },[]);
  const x=pin.x-box.w/2,y=pin.y-box.h/2;
  const options=[
    [x,pin.y-box.h-21],[x,pin.y+21],[7,size.h-box.h-7],[7,7],[size.w-box.w-7,7],[pin.x+21,y],[pin.x-box.w-21,y],
    [pin.x-box.w,pin.y+21],[pin.x,pin.y-box.h-21],[pin.x,pin.y+21],[pin.x-box.w,pin.y-box.h-21],
    ...Array.from({length:8},(_,i)=>[x,pin.y-box.h-35-i*13]),
    ...Array.from({length:8},(_,i)=>[x,pin.y+35+i*13]),
  ].map(([x,y],i)=>{
    const left=clamp(x,6,size.w-box.w-6),top=clamp(y,6,size.h-box.h-6);
    const blocked=pins.filter(p=>p.x>left-15&&p.x<left+box.w+15&&p.y>top-15&&p.y<top+box.h+15);
    const a=clamp(pin.x,left+6,left+box.w-6),b=clamp(pin.y,top+6,top+box.h-6);
    const score=blocked.length*1000+Number(blocked.includes(pin))*10000+
      (toolbar({x:left+box.w,y:top+box.h},size)?4000:0)+distance(pin,{x:a,y:b})+i;
    return {left,top,a,b,score};
  });
  const {left,top,a,b}=options.sort((u,v)=>u.score-v.score)[0];
  return <>
  <svg className="wm-land" width="100%" height="100%" aria-hidden="true">
    <line x1={pin.x} y1={pin.y} x2={a} y2={b} stroke="#103f39" strokeWidth="1.4"/>
  </svg>
  <div className="wm-callout" ref={ref} style={{left,top}} aria-hidden="true">
    <b>{pin.label}</b><span>{pin.count}{t(pin.count===1?" study":" studies"," 篇论文")}</span>
  </div></>;
}

export default function WorldMap({markers,active,onSelect,study,focus,children}:Props){
  const {t}=useTranslation();
  const id=useId();
  const ref=useRef<HTMLDivElement>(null);
  const pointers=useRef(new Map<number,Point>());
  const [size,resize]=useState({w:660,h:340});
  const [camera,move]=useState(home);
  const view=useMemo(()=>constrain(camera,size),[camera,size]);
  const [hover,highlight]=useState("");
  const [drag,dragging]=useState(false);
  const zh=t("en","zh")==="zh";
  const pins=useMemo(()=>distribute(cluster(markers,view,size,active,zh),view,size),[markers,view,size,active,zh]);
  const selected=pins.find(p=>p.id===active);
  const current=pins.find(p=>p.id===hover)??selected;
  const k=scale(size,view.zoom);
  const west=view.x-180-size.w/(2*k),north=90-view.y+size.h/(2*k);
  const overlay=useOverlay(study,[west,north-size.h/k,west+size.w/k,north],view.zoom);
  const [visible,toggle]=useState({koppen:new URLSearchParams(location.hash.split("?")[1]).get("kg")==="1",area:true,water:true,borders:true,states:undefined as boolean|undefined});
  const show={...visible,states:visible.states??view.zoom>=2.6};
  const [refit,fitAgain]=useState({target:"",counter:0});
  const marker=markers.find(p=>p.id===active);
  const fitted=useRef("");
  const target=[focus,study?.id,active].join("|");
  const request=[target,refit.counter,size.w,size.h,overlay.missing].join("|");
  useLayoutEffect(()=>{
    const el=ref.current;
    if(!el)return;
    const observer=new ResizeObserver(()=>{
      if(el.clientWidth&&el.clientHeight)resize({w:el.clientWidth,h:el.clientHeight});
    });
    observer.observe(el);
    return ()=>observer.disconnect();
  },[]);
  useLayoutEffect(()=>{
    if(request===fitted.current)return;
    if(overlay.waiting&&(focus>0||refit.target===target))return;
    fitted.current=request;
    highlight("");
    if((focus<=0&&refit.target!==target)||!study||(!marker&&!overlay.bounds)){move(home);return;}
    if(overlay.bounds){
      const [w,s,e,n]=overlay.bounds;
      const z=Math.min(size.w*.80/Math.max(.1,e-w),size.h*.68/Math.max(.1,n-s))/scale(size,1);
      move(constrain({x:180+(w+e)/2,y:90-(n+s)/2,zoom:clamp(z,1,maxZoom)},size));
    }else if(marker)move(constrain({x:marker.lon+180,y:90-marker.lat,zoom:17},size));
  },[request,overlay.bounds,overlay.waiting,study,marker,size,focus,refit,target]);
  const local=(e:{clientX:number;clientY:number})=>{
    const rect=ref.current!.getBoundingClientRect();
    return {x:e.clientX-rect.left,y:e.clientY-rect.top};
  };
  useEffect(()=>{
    const el=ref.current;
    if(!el)return;
    const wheel=(e:WheelEvent)=>{
      // Wheel, trackpad and pinch gestures stay anchored under the pointer.
      if(!e.deltaY||e.defaultPrevented)return;
      e.preventDefault();
      const point=local(e);
      const unit=e.deltaMode===1?16:e.deltaMode===2?size.h:1;
      const ratio=Math.exp(clamp(-e.deltaY*unit*.0027,-.48,.48));
      move(prev=>transform(prev,size,ratio,point));
    };
    el.addEventListener("wheel",wheel,{passive:false});
    return ()=>el.removeEventListener("wheel",wheel);
  },[size]);
  function zoom(ratio:number){
    const target=view.zoom===1&&selected?selected.anchor:center(size);
    move(transform(view,size,ratio,target,center(size)));
  }
  function down(e:PointerEvent<HTMLDivElement>){
    if((e.target as Element).closest("button")||e.button!==0||pointers.current.size>=2)return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId,local(e));
    dragging(true);
    highlight("");
  }
  function pan(e:PointerEvent<HTMLDivElement>){
    const points=pointers.current,old=points.get(e.pointerId);
    if(!old)return;
    const other=[...points.values()].find(p=>p!==old);
    const mid=(p:Point)=>other?{x:(p.x+other.x)/2,y:(p.y+other.y)/2}:p;
    const next=local(e);
    points.set(e.pointerId,next);
    const ratio=other?Math.max(4,distance(next,other))/Math.max(4,distance(old,other)):1;
    const from=mid(old),to=mid(next);
    move(prev=>transform(prev,size,ratio,from,to));
  }
  function release(e:PointerEvent<HTMLDivElement>){
    pointers.current.delete(e.pointerId);
    if(!pointers.current.size)dragging(false);
  }
  function key(e:KeyboardEvent<HTMLDivElement>){
    const shifts:Record<string,number[]>={ArrowLeft:[65,0],ArrowRight:[-65,0],ArrowUp:[0,65],ArrowDown:[0,-65]};
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key in shifts){
      const [dx,dy]=shifts[e.key],a=center(size);
      move(transform(view,size,1,a,{x:a.x+dx,y:a.y+dy}));
      e.currentTarget.focus();
    }else if(e.key==="+"||e.key==="=")zoom(1.6);
    else if(e.key==="-")zoom(1/1.6);
    else if(e.key==="Home")move(home);
    else return;
    e.preventDefault();
  }
  const left=size.w/2-view.x*k,top=size.h/2-view.y*k;
  const world="translate("+left+" "+top+") scale("+(k/20)+")";
  const oceans:[number,number,string][]=[
    [-148,-12,t("PACIFIC","太平洋")],[-28,7,t("ATLANTIC","大西洋")],[74,-22,t("INDIAN","印度洋")],
  ];
  function changeLayer(key:keyof typeof show){
    if(key==="koppen"&&/^#study-(map|audit)/.test(location.hash)){
      const [route,tail]=location.hash.split("?");
      const params=new URLSearchParams(tail);
      if(show.koppen)params.delete("kg");else params.set("kg","1");
      history.replaceState(history.state,"",route+(params.size?"?"+params:""));
    }
    toggle(v=>({...v,[key]:!show[key]}));
  }
  const layerButtons=[
    ["area",t("Study area","研究区")], ["water",t("Rivers","河网")],
    ["borders",t("Countries","国界")], ["states",t("States / provinces","省州界")], ["koppen",t("Köppen","柯本气候")]
  ] as const;
  const hasOutline=!!(overlay.area?.shape||overlay.area?.keys);
  return <div className="wm-map">
    <div className="wm-bar" role="group" aria-label={t("Map layers","地图图层")}>
      {layerButtons.map(([key,label])=><button key={key} type="button" data-layer={key}
        aria-pressed={show[key]&&(key!=="area"||hasOutline)} disabled={key==="area"&&!hasOutline}
        onClick={()=>changeLayer(key)}><i aria-hidden="true"/>{label}</button>)}
    </div>
    {show.koppen&&<Legend/>}
    <div className="wm-frame" role="group" aria-label={t("Published studies by region","已发表研究的区域分布")}
      aria-describedby={id+"-tip"} ref={ref} tabIndex={0} data-drag={drag} data-zoom={view.zoom>1}
      onPointerDown={down} onPointerMove={pan} onPointerUp={release}
      onPointerCancel={release} onLostPointerCapture={release} onKeyDown={key}
      onDoubleClick={event=>{
        if(!(event.target as Element).closest("button"))move(transform(view,size,2,local(event),center(size)));
      }}>
      <svg className="wm-land" width="100%" height="100%" aria-hidden="true">
        <defs><linearGradient id={id+"-land"} x1="0" x2=".18" y1="0" y2="1">
          <stop stopColor="#c4d9ca"/><stop offset=".47" stopColor="#add2be"/><stop offset="1" stopColor="#deebe1"/>
        </linearGradient></defs>
        <g transform={world}>
          {!overlay.tiles.some(tile=>tile.land)&&<path d={land} fill={"url(#"+id+"-land)"} fillRule="evenodd" stroke="#77ab99" strokeWidth=".68" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>}
          {Array.from({length:11},(_,i)=><path className="wm-grid" key={i} d={"M"+(i+1)*600+" 0v3600"} vectorEffect="non-scaling-stroke"/>)}
          {Array.from({length:5},(_,i)=><path className="wm-grid" key={i} d={"M0 "+(i+1)*600+"h7200"} vectorEffect="non-scaling-stroke"/>)}
        </g>
        <g transform={`translate(${left+180*k} ${top+90*k}) scale(${k})`}>
          <MapLayers overlay={overlay} show={show} zoom={view.zoom} scale={k}/>
        </g>
        {view.zoom>=2.6&&<GeoLabels overlay={overlay} show={show} scale={k} pan={{x:left+180*k,y:top+90*k}} pins={pins} size={size}/>}
        {view.zoom<2.6&&size.w>540&&oceans.map(([lon,lat,name])=><text key={name} x={left+(lon+180)*k} y={top+(90-lat)*k} textAnchor="middle" className="wm-sea">{name}</text>)}
        {pins.map(p=>distance(p,p.anchor)>1&&<g key={p.id} className="wm-leader">
          <line x1={p.anchor.x} y1={p.anchor.y} x2={p.x} y2={p.y}/>
          <circle cx={p.anchor.x} cy={p.anchor.y} r={2.4}/>
        </g>)}
      </svg>
      {pins.map(p=><button type="button" key={p.id} className="wm-pin" style={{left:p.x,top:p.y}}
        aria-label={p.label+" · "+p.count+t(p.count===1?" study":" studies"," 篇论文")}
        aria-pressed={p.group?undefined:p.id===active} data-group={p.group} data-many={p.count>1||p.group}
        onMouseEnter={()=>highlight(p.id)} onMouseLeave={()=>highlight("")}
        onFocus={()=>highlight(p.id)} onBlur={()=>highlight("")}
        onClick={()=>{if(p.group){highlight("");move(constrain({x:p.lon+180,y:90-p.lat,zoom:Math.min(maxZoom,view.zoom*2.5)},size));}else onSelect(p.id);}}><span>{p.count>1||p.group?p.count:""}</span></button>)}
      {current&&!drag&&(view.zoom<2.6||hover&&hover!==active)&&<Callout pin={current} pins={pins} size={size}/>}
      {view.zoom>=2.6&&<Distance scale={k} lat={90-view.y}/>}
      <div className="wm-controls">
        <button type="button" aria-label={t("Fit selected study","定位当前研究区")} title={t("Fit selected study","定位当前研究区")} disabled={!marker&&!overlay.bounds||overlay.waiting} onClick={()=>fitAgain(n=>({target,counter:n.counter+1}))}><LocateFixed size={17}/></button>
        <button type="button" aria-label={t("Zoom in","放大地图")} title={t("Zoom in","放大地图")} disabled={view.zoom>=maxZoom} onClick={()=>zoom(1.6)}><Plus size={17}/></button>
        <button type="button" aria-label={t("Zoom out","缩小地图")} title={t("Zoom out","缩小地图")} disabled={view.zoom<=1} onClick={()=>zoom(1/1.6)}><Minus size={17}/></button>
        <button type="button" aria-label={t("Show the world","回到世界地图")} title={t("Show the world","回到世界地图")} onClick={()=>move(home)}><Earth size={17}/></button>
      </div>
    </div>
    <div className="wm-note" id={id+"-tip"}>
      <span>{!study?t("Select a study to view its coverage.","选择论文后可查看研究范围。"):pins.some(p=>p.group)?t("Numbers count papers. Select a blue group to zoom in.","数字为论文篇数。点蓝色圆点展开相邻研究区。"):view.zoom<2.6?t("Choose a pin to zoom in. Numbers count papers.","点选标记放大研究区，数字为论文篇数。"):current?.id===active?current.label:marker?.label}</span>
      <span className="wm-wheel">{t("Scroll to zoom · Drag to pan","滚轮缩放 · 拖动平移")}</span>
      <span className="wm-zoom">{view.zoom.toFixed(1)}×</span>
      <span className="wm-a11y">{t("Use the wheel or plus and minus to zoom, arrows to pan and Home to reset.","滚轮或加减键缩放，方向键平移，Home 键恢复全图。")}</span>
    </div>
    {children}
    {show.koppen&&study&&<Climate id={study.id} doi={"https://doi.org/"+study.doi}/>}
    <LayerNotes study={study} overlay={overlay} visible={show.area}/>
  </div>;
}
