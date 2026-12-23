// Each key is a paper ID, never a geographic alias or the nearest marker.
// Shape paths use longitude and negative latitude. Insets are not paper masks.
export type Bounds = [west:number, south:number, east:number, north:number];
export type Shape = {bbox:Bounds;d:string};
export type Geometry = Record<string,Shape>;
export type Pair = [string,string];
type Kind = "basin"|"domain"|"extent"|"context"|"site"|"unknown";
export type StudyArea = {
  kind:Kind; note:Pair; file?:string; keys?:string[]; shape?:Shape;
  interior?:string[]; rivers?:string; credit?:string; url?:string;
};
export const kinds:Record<Kind,Pair>={
  basin:["Reference watershed","流域参考边界"], domain:["Model domain","模式范围"],
  extent:["Published extent","论文范围外框"], context:["Geographic context","地理参照"],
  site:["Site study","站点研究"], unknown:["Boundary unconfirmed","边界待确认"]
};
const context=(key:string,note:Pair):StudyArea=>({kind:"context",file:"regions",keys:[key],note});
const us=(key:string,note:Pair):StudyArea=>({kind:"basin",file:"us-basins",keys:[key],note});
const asia=(key:string,note:Pair):StudyArea=>({kind:"basin",file:"asia",keys:[key],rivers:key+"Rivers",note});
const site=(en:string,zh:string):StudyArea=>({kind:"site",note:[en,zh]});
const box=([w,s,e,n]:Bounds):Shape=>({bbox:[w,s,e,n],d:`M${w} ${-s}H${e}V${-n}H${w}Z`});
const plateau:StudyArea={kind:"context",file:"plateau",keys:["plateau"],
  note:["The landform boundary follows Liu & Zhu. The study’s evaluation mask remains unconfirmed.","采用 Liu 与 Zhu 划分的高原地貌边界，论文实际评估格点范围待确认。"],
  credit:"Liu & Zhu (2022) · v2022.1",url:"https://doi.org/10.5281/zenodo.6432940"};
const west=context("western",["Eleven contiguous western states provide context. The study’s exact coverage remains unconfirmed.","以美国本土西部 11 州为地理参照，论文实际评估范围待确认。"]);
export const areasByStudy:Record<string,StudyArea>={
  "lei-2025":asia("nuxia",["Approximate upstream area at Nuxia, reconstructed from drainage units. The paper evaluated four subbasins.","按汇流关系重建奴下站上游汇水区。论文评估了 4 个子流域，此处显示奴下站对应范围。"]),
  "yang-yarlung-2024":{...asia("nuxia",["Nested drainage areas at Lazi, Nugesha, Yangcun and Nuxia. Dashed lines mark upstream catchments.","拉孜、奴各沙、羊村和奴下四站控制流域相互嵌套。虚线表示上游三站的参考分界。"]),interior:["lazi","nugesha","yangcun"]},
  "hong-han-2014":asia("han",["Approximate area draining to the confluence of the two Han headwaters, reconstructed from drainage units.","按汇流关系重建韩国南、北汉江汇合处上游汇水区。"]),
  "cho-missouri-2026":us("missouri",["USGS Missouri region (HUC 10). The evaluation sampled 50 subbasins within this region.","USGS 密苏里河水文区（HUC 10）。论文实际评估了区内 50 个子流域。"]),
  "gupta-california-2026":{...us("sacramento",["USGS Sacramento (1802) and San Joaquin (1804) boundaries. The pin marks the confluence area.","USGS 萨克拉门托河（1802）和圣华金河（1804）水文区。标记表示两河交汇区。"]),keys:["sacramento","sanJoaquin"]},
  "cuntz-2016":us("mopex",["USGS upstream areas for 12 MOPEX gauges. Delineations differ slightly from the reported drainage areas.","按 12 个 MOPEX 站点提取的 USGS 上游汇水范围，面积与论文所用流域存在小幅差异。"]),
  "devanand-2025":{kind:"domain",shape:{bbox:[144.570496,-38.01867,149.669471,-33.694507],d:"M149.669471 38.01867L144.570496 38.018669L144.704848 33.694507L149.53512 33.694507Z"},
    note:["The authors’ 4 km domain. Other resolutions and validation sites have separate coverage.","作者公开的 4 km 模式域。其他分辨率及验证站点的覆盖另计。"],
    credit:"Devanand (2025) · SEA_domain4_4km_WGS",url:"https://doi.org/10.5281/zenodo.13836371"},
  "bieri-2025":{kind:"domain",shape:{bbox:[-64.70163,-13.073616,-59.976562,-8.433182],d:"M-64.70010 13.073616L-59.976562 13.0366745L-60.049683 8.433182L-64.70163 8.469551Z"},
    note:["Approximate 4 km footprint connecting the four corner cell centers of the published WRF grid.","连接作者公开的 WRF 网格四角格点中心，近似表示 4 km 模式域。"],
    credit:"Bieri et al. (2024) · wrfinput_d01",url:"https://doi.org/10.5281/zenodo.13061970"},
  "dunmire-alps-2026":{kind:"domain",shape:box([3.9945,42.9945,17.0175,48.6195]),
    note:["Model extent in §2.1.1. Assimilation excludes some grid cells.","据原文第 2.1.1 节绘制模式外框，部分格点未参与同化。"]},
  "you-xinjiang-2024":{kind:"extent",shape:box([79,42,92,50]),
    note:["Coordinate limits in §2.1. The exact evaluated grid cells remain unconfirmed.","原文第 2.1 节给出的北疆经纬度外框，具体评估格点待确认。"]},
  "li-2024":plateau,"hu-tp-2023":plateau,
  "donaire-2025":context("iberia",["Natural Earth’s generalized Iberian Peninsula. The rotated model grid differs.","Natural Earth 的伊比利亚半岛地理轮廓。论文使用旋转网格，模式域边界待确认。"]),
  "li-2026":context("CHN",["Country outline for context. Observations come from selected wells, soil stations and flux towers.","以国家轮廓定位。观测来自分散的水井、土壤水分站和通量塔。"]),
  "gan-2019":context("CHN",["Country outline for context. The ten hydrologic divisions remain unconfirmed.","以国家轮廓定位。论文使用的 10 个水文分区边界待确认。"]),
  "zheng-2019":context("USA",["Contiguous US outline. The model grid mask remains unconfirmed.","美国本土地理轮廓，具体模拟格点范围待确认。"]),
  "wang-2026":context("USA",["The evaluation covers 543 reference basins in the contiguous US. Individual outlines remain unconfirmed.","以美国本土为参照，实际评估 543 个参考流域，逐流域边界待确认。"]),
  "shi-phase-2026":context("USA",["The study used 6,855 stations across the contiguous US. Coverage is discontinuous.","以美国本土为参照，证据来自 6,855 个气象站，站间区域没有连续观测覆盖。"]),
  "wang-2019":{...context("USA",["The dashed line at 100° W marks the study’s east–west division.","美国本土为地理参照。虚线为文中划分东西区的西经 100° 经线。"]),interior:["usSplit"]},
  "ar-2025":west,"su-2024":west,"zhang-recharge-2026":west,
  "ar-2024":{...west,note:["Western states provide context for a sample of SNOTEL sites. No continuous evaluation area is implied.","西部各州仅供定位，研究使用分散的 SNOTEL 站点，未绘制连续评估区。"]},
  "su-2025":context("pacific",["The study tested seven Pacific coastal basins in Washington, Oregon and California. Basin masks remain unconfirmed.","以华盛顿、俄勒冈和加州三州定位。实际评估沿海 7 个流域，逐流域边界待确认。"]),
  "zhang-2024-sa":context("southernAfrica",["Mainland Africa south of 19° S, as described in §2.1. The simulation grid extends beyond this area.","按原文第 2.1 节标示南纬 19° 以南的非洲大陆，模式网格覆盖范围另计。"]),
  "hageltom-gedaref-2026":context("SD-GD",["Gedaref State provides context. Only rainfed sorghum fields were studied.","加达里夫州行政区仅供定位。论文研究对象为州内雨养高粱地块。"]),
  "liu-maqu-2026":site("One wetland station. Observations apply to the site.","仅评价玛曲湿地站，观测结果限于该站。"),
  "chang-dinghushan-2020":site("One forest station, without a published evaluation polygon.","鼎湖山单站研究，仅显示站点位置。"),
  "cheng-2026":site("Two separate forest sites. Select either pin to locate it.","两处独立的森林站，点击各标记可分别定位。"),
  "wang-zha-2023":site("The pin represents two farm sites at Yucheng and Luancheng. No continuous footprint.","标记概括禹城与栾城两个农田站的位置，两站之间没有连续评估范围。"),
  "you-2020":site("Eight separate snow sites. Individual positions remain unconfirmed.","8 个独立积雪站点，逐站位置待确认。"),
  "hamitouche-2025":{kind:"unknown",note:["The 43 basins are distributed worldwide. Their individual outlines remain unconfirmed.","43 个流域分布在全球各地，逐流域边界待确认。"]}
};
export const pendingArea:StudyArea={kind:"unknown",note:["Only the location information supplied by this study is available.","目前仅有论文的区域定位信息，研究区边界待确认。"]};
export function layersFor([w,s,e,n]:Bounds, zoom:number){
  if(zoom<2.6)return ["overview"];
  const names:string[]=[];
  for(let i=0;i<6;i++)for(let j=0;j<3;j++){
    const x=i*60-180,y=j*60-90;
    if(x<e&&x+60>w&&y<n&&y+60>s)names.push("ne-"+i+"-"+j);
  }
  return names;
}
export function unionBounds(shapes:Shape[]):Bounds|undefined{
  if(!shapes.length)return;
  return shapes.slice(1).reduce<Bounds>(([w,s,e,n],{bbox:b})=>[Math.min(w,b[0]),Math.min(s,b[1]),Math.max(e,b[2]),Math.max(n,b[3])],shapes[0].bbox);
}
