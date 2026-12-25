import {useEffect,useId,useMemo,useState} from "react";
import type {Study} from "./study-data";
import {useTranslation} from "./i18n";
import {areasByStudy,kinds,layersFor,pendingArea,unionBounds} from "./map-areas";
import type {Bounds,Geometry,Shape,StudyArea} from "./map-areas";

type Label = ["water"|"states",number,number,number,string,string];
type Tile = {labels?:Label[]}&Partial<Record<"land"|"lakes"|"cnBoundary"|"cnOffshore"|"cnIslands"|"rivers"|"streams"|"borders"|"states",string>>;
export type Visibility={koppen:boolean;area:boolean;water:boolean;borders:boolean;states:boolean};
const requests=new Map<string,Promise<unknown>>();
function load(name:string){
  let pending=requests.get(name);
  if(!pending){
    pending=fetch("./map/"+name+".json",{signal:AbortSignal.timeout?.(15000)}).then(async response=>{
      if(!response.ok)throw Error(name);
      const value=await response.json();
      if(!value||typeof value!=="object")throw Error(name);
      return value;
    }).catch(error=>{requests.delete(name);throw error;});
    requests.set(name,pending);
  }
  return pending;
}

// Do not let a slow response for an earlier paper replace the active outline.
function useFiles<T>(key:string,retry:number){
  const [result,set]=useState<{key:string;data:T[];error:boolean}>();
  useEffect(()=>{
    if(!key)return;
    let live=true;
    Promise.all(key.split("|").map(load)).then(data=>{
      if(live)set({key,data:data as T[],error:false});
    }).catch(()=>{if(live)set({key,data:[],error:true});});
    return ()=>{live=false;};
  },[key,retry]);
  return key&&result?.key===key?result:undefined;
}

export function useOverlay(study:Study|undefined,viewport:Bounds,zoom:number){
  const [retry,reset]=useState(0);
  const area:StudyArea|undefined=study?(areasByStudy[study.id]??pendingArea):undefined;
  const outlines=useFiles<Geometry>(area?.file??"",retry);
  const data=outlines?.data[0];
  const detail=layersFor(viewport,zoom).join("|");
  const overview=useFiles<Tile>("overview",retry);
  const tiles=useFiles<Tile>(detail==="overview"?"":detail,retry);
  const ready=tiles?.data.length?tiles:overview;
  const shapes=useMemo(()=>area?.shape?[area.shape]:(area?.keys??[]).map(key=>data?.[key]).filter((s):s is Shape=>!!s?.d),[data,area]);
  const bounds=useMemo(()=>unionBounds(shapes),[shapes]);
  const interior=area?.interior??[];
  const waiting=Boolean(area?.file&&!outlines);
  const missing=!!area?.file&&!waiting&&(!data||shapes.length!==area.keys?.length||
    interior.some(k=>!data[k]?.d)||(area.rivers&&!data[area.rivers]?.d));
  const failure=!!(missing||tiles?.error||(!tiles&&overview?.error));
  return {area,shapes,bounds,maritime:area?.keys?.includes("CHN")?data?.cnOffshore?.d:undefined,lines:interior.map(key=>data?.[key]?.d).filter(Boolean),
    reaches:area?.rivers?data?.[area.rivers]?.d:undefined,tiles:ready?.data??[],
    waiting,loading:waiting||!ready||(detail!=="overview"&&!tiles),missing,failure,
    retry:()=>reset(x=>x+1)};
}
type Overlay=ReturnType<typeof useOverlay>;

export function MapLayers({overlay,show,zoom,scale}:{overlay:Overlay;show:Visibility;zoom:number;scale:number}){
  const clip=useId();
  const {tiles,shapes,area,lines,reaches}=overlay;
  const boundary=show.area&&!overlay.missing;
  const channels=show.water&&reaches&&shapes.length>0&&zoom>5;
  const regional=zoom>=2.6;
  const paths=(key:Exclude<keyof Tile,"labels">)=>tiles.map((tile,i)=>tile[key]&&<path key={key+i} className={"wm-"+(key==="land"?"landmass":key)} d={tile[key]} vectorEffect="non-scaling-stroke"/>);
  return <>
    <g transform="scale(.01)" fillRule="evenodd">
      {paths("land")}
      {show.koppen&&<image className="kg-raster" href="./map/koppen.png" preserveAspectRatio="none" x={-18000} y={-9000}
        width={36000} height={18000} opacity=".83" style={{imageRendering:"pixelated"}}/>}
      {show.water&&paths("lakes")}
    </g>
    {boundary&&shapes.map(({d},i)=><path key={i} className="wm-area-fill" data-kind={area?.kind} fillRule="evenodd" d={d}/>)}
    {channels&&<defs><clipPath id={clip}><path clipRule="evenodd" d={"M-181 -91H181V91H-181Z"+shapes[0].d}/></clipPath></defs>}
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      {show.water&&<g clipPath={channels?"url(#"+clip+")":undefined}>
        <g transform="scale(.01)">{regional&&paths("streams")}{paths("rivers")}</g>
      </g>}
      {channels&&<path d={reaches} className="wm-reaches" vectorEffect="non-scaling-stroke"/>}
      <g transform="scale(.01)">
        {show.states&&paths("states")}
        {show.borders&&<>{paths("borders")}{paths("cnBoundary")}{paths("cnOffshore")}{paths("cnIslands")}</>}
      </g>
      {boundary&&<>
        {overlay.maritime&&<path className="wm-cn-context" d={overlay.maritime} vectorEffect="non-scaling-stroke"/>}
        {lines.map((d,i)=><path key={i} d={d} className="wm-subarea" vectorEffect="non-scaling-stroke"/>)}
        {shapes.map(({d},i)=><path key={i} className="wm-outline" d={d} data-kind={area?.kind} vectorEffect="non-scaling-stroke"/>)}
      </>}
    </g>
    {boundary&&area?.keys?.[0]==="nuxia"&&lines.length===3&&zoom>6&&<Gauges scale={scale}/>}
  </>;
}

// Suppress labels that hit a marker, gauge name, map control or a higher ranked name.
type Pixel={x:number;y:number};
type Layout={overlay:Overlay;show:Visibility;scale:number;pan:Pixel;size:{w:number;h:number};pins:Pixel[]};
export function GeoLabels({overlay,show,scale,pan,size,pins}:Layout){
  const {language}=useTranslation();
  const coords=(x:number,y:number)=>({x:pan.x+x*scale,y:pan.y-y*scale});
  const used=pins.map(p=>({...p,width:39,height:38}));
  if(show.area&&overlay.area?.keys?.[0]==="nuxia"&&overlay.lines.length)
    for(const x of [87.576,89.712,91.822,94.567])used.push({...coords(x,29.3),width:66,height:85});
  const names=new Set<string>();
  const draw=[];
  const candidates=overlay.tiles.flatMap(t=>t.labels??[]).filter(([layer,,,span])=>show[layer]&&span*scale>92);
  for(const [layer,lon,lat,,en,zh] of candidates.sort((a,b)=>b[3]-a[3])){
    const name=language==="zh"?zh:en;
    const {x,y:py}=coords(lon,lat), y=py-(layer==="water"?10:0);
    const width=Array.from(name).reduce((n,char)=>n+(/[^\x00-\x7f]/.test(char)?12:7),0)+15;
    if(names.has(name)||width>160||x<width/2||x>size.w-width/2||y<13||y>size.h-16||
       (y>size.h-70&&(x+width/2>size.w-165||x-width/2<109))||
       used.some(p=>Math.abs(x-p.x)<(p.width+width)/2&&Math.abs(y-p.y)<(p.height+25)/2))continue;
    names.add(name);
    draw.push(<text key={name} x={x} y={y+4} data-layer={layer}>{name}</text>);
    used.push({x,y,width,height:26});
    if(draw.length>=Math.floor(size.w/76))break;
  }
  return <g className="wm-geo-labels" textAnchor="middle">{draw}</g>;
}

export function Distance({scale,lat}:{scale:number;lat:number}){
  const {t}=useTranslation();
  // Local east–west distance on a sphere at the viewport center.
  const pixels=scale/(111.195*Math.cos(lat*Math.PI/180));
  const target=70/pixels,unit=10**Math.floor(Math.log10(target));
  const km=unit*([5,2,1].find(x=>unit*x<=target)??1);
  return <span className="wm-distance" title={t("Approximate east–west distance at map center","按地图中心纬度估算的东西向距离")}>≈ {km} km<i style={{width:km*pixels}}/></span>;
}

function Gauges({scale}:{scale:number}){
  const {t}=useTranslation();
  const gauges:[number,number,string,number][]=[[87.576,29.121,t("Lazi","拉孜"),1],[89.712,29.325,t("Nugesha","奴各沙"),-1],[91.822,29.266,t("Yangcun","羊村"),1],[94.567,29.467,t("Nuxia","奴下"),-1]];
  return <g className="wm-gauges">{gauges.map(([x,y,label,side])=>
    <g key={label} transform={`translate(${x} ${-y}) scale(${1/scale})`}>
      <circle r={3}/><text y={side*25+4} textAnchor="middle">{label}</text>
    </g>)}</g>;
}

function Credit({url,children}:{url:string;children:string}){
  return <a target="_blank" rel="noreferrer" href={url}>{children} ↗</a>;
}
export function LayerNotes({overlay,study,visible}:{overlay:Overlay;study?:Study;visible:boolean}){
  const {t,language}=useTranslation(),i=language==="zh"?1:0;
  const {area,missing,loading,failure}=overlay;
  const cc=area?.file==="asia"||!!area?.credit;
  return <div className="wm-scope">
    {area&&<div className="wm-reading" aria-live="polite">
      <b data-kind={area.kind}>{missing?t("Outline unavailable","边界未载入"):kinds[area.kind][i]}</b>
      {(!visible&&overlay.bounds?t("Layer hidden. ","图层已关闭。"):"")+area.note[i]}
    </div>}
    {failure?<div className="wm-error" role="status">{t("Some map layers could not load.","部分地图图层未能载入。")} <button type="button" onClick={overlay.retry}>{t("Retry","重新加载")}</button></div>
      :loading&&<span className="wm-progress" role="status">{t("Loading map layers…","正在加载地图图层…")}</span>}
    <details className="wm-sources">
      <summary>{t("Map sources and limits","图层来源与适用范围")}</summary>
      {study&&<p><Credit url={"https://doi.org/"+study.doi}>{study.cite+" ("+study.year+")"}</Credit> · {study.region[i]}</p>}
      {area?.file==="asia"&&<>
        <p><Credit url="https://doi.org/10.6084/m9.figshare.9890531">HydroATLAS v1.0</Credit> · <Credit url="https://doi.org/10.1038/s41597-019-0300-6">Linke et al. (2019)</Credit> · <Credit url="https://doi.org/10.1002/hyp.9740">Lehner &amp; Grill (2013)</Credit></p>
        <p>{t("Level 8 drainage units were merged upstream. RiverATLAS reaches are filtered and clipped. A gauge can fall inside the terminal unit, so the outline can extend past the gauge.","按汇流关系合并 BasinATLAS 第 8 级单元，筛选并裁剪 RiverATLAS 河段。控制站可能在末级单元内部，参考范围可能延伸到站点下游。")}
        {area.rivers==="nuxia"&&<> <Credit url="https://hess.copernicus.org/articles/29/1033/2025/">{t("Gauge coordinates · Table 1","站点坐标 · 表 1")}</Credit></>}</p>
      </>}
      {area?.file==="us-basins"&&<p>{area.keys?.[0]==="mopex"?<Credit url="https://api.water.usgs.gov/docs/nldi/basin/">USGS NLDI · NHDPlusV2</Credit>:<Credit url="https://www.usgs.gov/national-hydrography/watershed-boundary-dataset">USGS WBD</Credit>} · Map services and data available from U.S. Geological Survey, National Geospatial Program.</p>}
      {area?.credit&&area.url&&<p><Credit url={area.url}>{area.credit}</Credit></p>}
      {cc&&<p><Credit url="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Credit> · {t("Adapted and simplified for this display.","数据经提取、转换和简化，用于地图显示。")}</p>}
      <p>{t("China · National Fundamental Geographic Information System, 1:4 million, national boundary layer (BOU1_4M). Simplified from Beijing 1954 Lambert coordinates for orientation. Offshore strokes remain separate.","中国国界采用国家基础地理信息系统 1∶400 万《国界线》（BOU1_4M）。由北京 1954 兰伯特投影反算经纬度并简化，保留独立海上线段，仅供研究定位。")}</p>
      <p><Credit url="https://www.naturalearthdata.com/about/terms-of-use/">Natural Earth</Credit> · {t("Public domain. Land 1:110m and 1:50m. Simplified 1:10m rivers, lake centerlines, other national borders and first-order boundaries. General reference only.","公共领域。陆地采用 1:1.1 亿和 1:5000 万数据，河流、湖泊中心线、其他国界及省州界由 1:1000 万数据简化。边界仅供地理定位。")}</p>
      <p>{t("Outlines show the cited extent or geographic context. They do not establish where every cell was evaluated. Use the original data for area calculations.","轮廓表示注明的空间范围，范围内未必逐格评价。统计面积或开展空间分析时请使用原始数据。")}</p>
    </details>
  </div>;
}
