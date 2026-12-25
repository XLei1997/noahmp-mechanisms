import {useTranslation} from "./i18n";
import {climates,zoneCodes,zones,origins,type Footprint} from "./support-engine";
import overlays from "./kg-data.json";
import atlas from "./support-atlas.json";
import first from "./support-first.json";
import last from "./support-last.json";
import "./climate.css";

export const geo=overlays as unknown as Record<string,Footprint>;
export const tags:Record<string,string[]>={...atlas,...first,...last};
const colors:Record<string,string>={A:"#148169",B:"#e7a23b",C:"#94b84f",D:"#5287c5",E:"#9468b4"};
const dataset="https://doi.org/10.6084/m9.figshare.21789074.v2";
const method="https://doi.org/10.1038/s41597-023-02549-6";
function pct(n:number){
  return n<.001?"<0.1%":n>.9995&&n<1?">99.9%":(n*100).toFixed(1)+"%";
}
const amount=(a:Footprint,k:string)=>a.areas&&a.valid?a.areas[k]/a.valid:undefined;
const numbers=(n:number)=>n<.1?"<0.1":n.toLocaleString("en-US",{maximumFractionDigits:1});
export const zoneName=(k:string,i:number)=>k.length>1?k+" · "+zones[k][i]:zones[k][i];
export function intersection(id:string,code:string,i:number){
  const a=geo[id];
  const types=zoneCodes(a).filter(k=>k.startsWith(code));
  if(!a||!types.length)return "";
  const share=a.valid?pct(types.reduce((sum,k)=>sum+a.areas![k],0)/a.valid):"";
  return [a.name[i],origins[a.kind][i],types.join(" / "),share].filter(Boolean).join(" · ");
}
export function kgExport(id:string,zh:boolean,doi:string){
  const a=geo[id],i=zh?1:0;
  const pending=zh?"待确认":"Unconfirmed";
  if(!a)return [pending,pending,pending,pending,pending,pending,pending,pending,pending];
  const types=zoneCodes(a),points=a.points,na=zh?"不适用":"N/A";
  return [origins[a.kind][i],a.name[i],types.join(" / "),
    points?na:types.map(k=>k+" "+(100*amount(a,k)!).toFixed(7)+"%").join(" | "),
    a.valid??na,a.total??na,points?(a.exact?(zh?"论文坐标":"Published"):(zh?"参考位置":"Approximate"))+" · "+points.map(([x,y,k])=>x+", "+y+" "+(k||pending)).join(" | "):na,
    a.source+" "+(a.url||(a.kind==="domain"||a.kind==="site"?doi:"")),dataset];
}
export function Legend(){
  const {language,t}=useTranslation(),i=language==="zh"?1:0;
  return <div className="kg-legend">{Object.keys(colors).map(k=><span key={k}><i style={{background:colors[k]}}/>{zones[k][i]}</span>)}
    <small>{t("0.1° overview · 1991–2020","0.1° 概览 · 1991—2020 年")} · <a target="_blank" rel="noreferrer" href={dataset}>Beck et al. v2 ↗</a></small></div>
}
export function Climate({id,picked="",doi="",featured=false}:{id:string;picked?:string;doi?:string;featured?:boolean}){
  const {language,t}=useTranslation(),i=language==="zh"?1:0;
  const area=geo[id],paper=tags[id]?.[4].split(",").filter(Boolean).map(k=>climates[k as keyof typeof climates][i]).join(" / ");
  const pending=t("Unconfirmed","待确认");
  const codes=zoneCodes(area),valid=area?.valid,total=area?.total;
  const url=area?.url||(area?.kind==="domain"||area?.kind==="site"?doi:"");
  const shown=codes.filter((k,j)=>j<3||picked===k);
  const pctLabel=(k:string)=>area.points?"":pct(amount(area,k)!);
  return <div className={"kg-card"+(featured?" kg-featured":"")} data-kind={area?.kind||"unknown"}>
    <div className="kg-pair"><span>{t("Paper","原文描述")} · <b>{paper||pending}</b></span>
      <span>{t("Spatial inference","地理推断")} · <b>{area?origins[area.kind][i]:pending}</b></span></div>
    {area&&<>
      <div className="kg-name"><strong>{area.name[i]}</strong>
        <span>{area.points?(area.exact?t("Paper coordinates","原文坐标"):t("Reference location","参考位置")):t(codes.length+" Köppen types",codes.length+" 种柯本亚型")}</span></div>
      {valid&&<div className="kg-strip" aria-hidden="true">{codes.map((k,j)=><i key={k} style={{width:100*amount(area,k)!+"%",background:colors[k[0]],opacity:1-(j%3)*.14}}/>)}</div>}
      <div className="kg-readout">{shown.map(k=><span key={k} data-match={picked===k||picked===k[0]}><i style={{background:colors[k[0]]}}/>{k} {zones[k][i]} <b>{pctLabel(k)}</b></span>)}</div>
      {picked.length===1&&codes.some(k=>k[0]===picked)&&valid&&<div className="kg-pick">{zoneName(picked,i)} · {t("combined share","合计占比")} {pct(codes.filter(k=>k[0]===picked).reduce((sum,k)=>sum+area.areas![k],0)/valid)}</div>}
      <details><summary>{area.points?t("Coordinates and provenance","查看站点坐标与依据"):t("All "+codes.length+" types and area basis","查看全部 "+codes.length+" 种亚型与面积依据")}</summary>
        {valid&&total&&<>
          <div className="kg-breakdown">{codes.map(k=><div key={k} data-match={k===picked||k[0]===picked}><span>{zoneName(k,i)}</span><b>{pctLabel(k)}</b><span>{numbers(area.areas![k])} km²</span></div>)}</div>
          <p>{t("Classified area","有效分类面积")} {numbers(valid)} / {numbers(total)} km² · {t("coverage","覆盖率")} {pct(valid/total)}{t(". Shares use classified cells only. Small patches are sensitive to boundary errors.","。占比以有效分类面积为分母，微小斑块易受边界误差影响。")}</p>
        </>}
        {area.points?.map(([x,y,k],j)=><p key={j}>{x}°, {y}° · {k?zoneName(k,i):pending}</p>)}
        <p>{t("Location","空间依据")} · {url?<a href={url} rel="noreferrer" target="_blank">{area.source} ↗</a>:area.source}</p>
        <p>{t("Climate","气候数据")} · <a href={dataset} rel="noreferrer" target="_blank">Beck et al. v2 · 1991–2020 · 30″ ↗</a> · CC BY 4.0</p>
      </details>
      <small>{area.kind==="site"?t("Site pixels only. No area fractions.","只读取站点所在像元，不计算面积占比。"):area.kind==="context"?t("Regional background only. The actual sample may cover fewer types.","仅表示区域背景，实际研究样本可能只覆盖其中部分类型。"):area.kind==="basin"?t("Approximate drainage area. Scores retain the paper’s original support.","按参考汇水区估算。原文评分仍对应论文评价范围。"):t("Grid extent only. The evaluated cells may differ.","按模式域或经纬度外框计算，实际评估格点可能不同。")}</small>
    </>}
  </div>
}
export function ClimateMethods(){
  const {t}=useTranslation();
  return <>
    <p>{t("Reported labels preserve the study’s terminology. The geographic layer independently intersects the reference footprint with the 1991–2020 Köppen–Geiger map. It does not reconstruct the study period or establish skill in any class.","原文标签按论文描述归纳，地理推断独立叠加 1991—2020 年柯本–盖格分区。研究时段可能不同，叠加结果不代表分区模拟效果。")}</p>
    <p>{t("30″ grid centres inside each outline are weighted by spherical cell area. Shares exclude unclassified cells. A site uses only its own pixel. Multi-climate watersheds contain at least two subtypes. Map overview sampled at 0.1°.","以约 1 km（30″）像元中心判定归属，按球面像元面积加权，剔除未分类面积。站点只读取所在像元。跨气候区流域指参考汇水区内出现两种及以上亚型。底图简化到 0.1°。")}</p>
    <p><a href={method} target="_blank" rel="noreferrer">Beck et al. (2023)</a> · <a href={dataset} target="_blank" rel="noreferrer">Köppen–Geiger v2</a> · <a href="https://creativecommons.org/licenses/by/4.0/" rel="noreferrer" target="_blank">CC BY 4.0</a> · <a href="https://doi.org/10.6084/m9.figshare.9890531" target="_blank" rel="noreferrer">HydroATLAS v1</a> · <a href="https://doi.org/10.1002/hyp.9740" target="_blank" rel="noreferrer">HydroBASINS v1c</a></p>
    <p><a href="https://data.hydrosheds.org/file/technical-documentation/HydroSHEDS_TechDoc_v1_4.pdf#page=29" rel="noreferrer" target="_blank">HydroSHEDS v1</a> © World Wildlife Fund, Inc. (2006–2022), used under license. WWF has not evaluated these estimates and provides no warranty.</p>
  </>
}
