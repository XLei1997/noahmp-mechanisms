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
const unconfirmed=(en:string,zh:string):StudyArea=>({kind:"unknown",note:[en,zh]});
const midwestFields=site("The pin near Mead represents two separate sites in Nebraska and Illinois, Mead and Bondville.","标记位于米德附近。研究包括内布拉斯加州米德和伊利诺伊州邦德维尔两个独立站点。");
const tanggula=site("The pin locates Tanggula permafrost station. The observations represent this site.","标记定位唐古拉冻土站，观测仅代表该站。");
const europeGrid:StudyArea={kind:"extent",shape:box([-11.375,29.875,40.125,71.625]),
  note:["The box spans the reported 0.25° grid coordinates. Observation availability varies across grid cells.","外框表示论文报告的 0.25° 网格坐标跨度。各格点的有效观测覆盖不同。"]};
export const areasByStudy:Record<string,StudyArea>={
  "chen-aspen-2016":site("The pin marks the BERMS Old Aspen site in Saskatchewan. The evaluation concerns the forest floor at this site.","标记定位萨斯喀彻温省 BERMS 的 Old Aspen 站。评估针对当地林下土壤。"),
  "martinez-la-plata-2016":unconfirmed("The pin locates the La Plata region. The study also assessed parts of the Amazon. The two grid footprints are unconfirmed.","标记概示拉普拉塔河流域，研究另涉及部分亚马孙地区。两种分辨率的网格边界待确认。"),
  "recalde-wtsa-2022":{kind:"extent",shape:box([-82,-18,-67,.95]),note:["The outline shows the published coordinate limits of the 10 km LIS grid in §2c. Site and river coverage vary within it.","按原文第 2c 节绘制 10 km LIS 网格经纬度外框。站点与河流资料的覆盖范围各有不同。"]},
  "sahraei-atacama-2026":unconfirmed("The pin represents the Salado catchment in northern Chile. Its routing boundary is unconfirmed.","标记概示智利北部萨拉多河流域。模型汇流范围待确认。"),
  "bracalenti-chaco-2024":unconfirmed("The pin locates the Dry Chaco region. The actual and scenario land-cover changes have different footprints.","标记概示干查科地区。实际土地覆盖变化与情景试验的范围不同，具体边界待确认。"),
  "qian-soil-china-2025":context("CHN",["The national outline locates the study. The simulation covered mainland China on a 0.1° grid. The exact cells are unconfirmed.","以中国国界定位。模拟覆盖中国大陆 0.1° 网格，具体格点范围待确认。"]),
  "liang-china-2019":context("CHN",["The national outline locates six river basins, including the Huai and Songliao. Their individual masks are unconfirmed.","以中国国界定位，评估对象包括淮河、松辽在内的六个流域，各自边界待确认。"]),
  "qiu-pearl-2026":unconfirmed("The pin locates the Pearl River basin. The April 2024 inundation footprint changed during the event.","标记概示珠江流域。2024 年 4 月洪水淹没范围随时间变化，逐时边界待确认。"),
  "liu-xijiang-2023":unconfirmed("The pin locates the Xijiang basin. The contributing areas used for discharge validation are unconfirmed.","标记概示西江流域，流量验证所用的控制流域边界待确认。"),
  "zhang-dongtan-2026":site("The pin locates the Dongtan coastal wetland site on Chongming Island. Observations are local.","标记定位崇明岛东滩滨海湿地站，观测限于当地。"),
  "you-heihe-2025":{kind:"extent",shape:box([97.4,37.68333,102.16667,42.7]),note:["The box shows the reported Heihe coordinate limits. Soil moisture was evaluated at three sites, one per river reach.","外框为论文给出的黑河流域经纬度范围。土壤水分仅在上、中、下游各一站验证。"]},
  "tian-beiluo-2026":{kind:"extent",shape:box([107.51667,34.96667,110.11667,37.33333]),note:["The box shows the Beiluo basin limits in §2.1. The study used the area upstream of Zhuangtou, whose precise outline is unconfirmed.","按原文第 2.1 节绘制北洛河流域经纬度外框。实际研究对象是状头站以上汇水区，精确边界待确认。"]},
  "zhang-czil-china-2022":context("CHN",["The national outline locates the four climate regions. Their boundaries and the actual station sample are unconfirmed.","以中国国界定位，四个气候区的具体分界与站点分布待确认。"]),
  "hu-sw-drought-2014":{kind:"extent",shape:box([99,22,108,32]),note:["This box defines the area used for regional mean precipitation in Fig. 1 and the accompanying discussion. Drought extent varies over time.","外框表示原文图 1 相关分析中计算西南地区平均降水的范围，实际干旱范围随时间变化。"]},
  "hua-east-heat-2021":unconfirmed("The pin locates eastern China. Evaluations used an inner 1 km WRF grid and station data. Exact coverage is unconfirmed.","标记概示华东地区，评估采用 WRF 内层 1 km 网格与站点数据，具体覆盖范围待确认。"),
  "rummler-danube-2022":unconfirmed("The pin locates the upper Danube. The contributing areas for hourly streamflow are unconfirmed.","标记概示多瑙河上游，小时流量验证所用的控制流域边界待确认。"),
  "campoverde-rhine-2025":unconfirmed("The pin locates the Rhine basin. The western limit of the model domain needs confirmation.","标记概示莱茵河流域。模式域西界的经度待核实。"),
  "verri-ofanto-2017":unconfirmed("The pin locates the Ofanto basin in Italy. Its modeled drainage boundary is unconfirmed.","标记概示意大利奥凡托河流域，模拟采用的汇水区边界待确认。"),
  "sofokleous-cyprus-2023":unconfirmed("The pin represents 31 mountain catchments in Cyprus. The individual outlines are unconfirmed.","标记概示塞浦路斯山区的 31 个小流域，逐流域边界待确认。"),
  "busschaert-po-2026":unconfirmed("The pin locates the Po Valley. The irrigated cropland mask is unconfirmed.","标记概示波河平原，实际参与灌溉评价的农田范围待确认。"),
  "hamitouche-med-2026":unconfirmed("The pin represents multiple European and Mediterranean rivers. Watershed outlines vary by gauge.","标记概示欧洲与地中海地区多条河流。各站汇水区不同，逐站边界待确认。"),
  "ndiaye-senegal-2026":unconfirmed("The pin locates the upper Senegal. The drainage boundary used to compare rainfall inputs is unconfirmed.","标记概示塞内加尔河上游，比较降水输入时采用的流域边界待确认。"),
  "nie-morocco-2022":unconfirmed("The pin locates northern Morocco. The satellite products have different spatial coverage.","标记概示摩洛哥北部，各卫星产品的有效覆盖不同，精确范围待确认。"),
  "li-africa-tws-2026":unconfirmed("The pin represents an Africa-wide analysis. The six basin masks are unconfirmed.","标记概示非洲大陆评估，六个流域各自的格点范围待确认。"),
  "ali-india-2019":unconfirmed("The pin represents 18 river basins on the Indian subcontinent. Individual boundaries are unconfirmed.","标记概示印度次大陆 18 个流域，逐流域边界待确认。"),
  "sharma-india-reservoirs-2026":unconfirmed("The 71 validation gauges exclude the Indus and Brahmaputra basins. The reservoir network and validation areas differ.","71 个验证站未覆盖印度河及布拉马普特拉河流域。水库分布与流量验证范围不同，具体边界待确认。"),
  "dixit-kerala-2022":unconfirmed("The pin locates Kerala. Upstream areas of the 11 validation gauges are unconfirmed.","标记概示喀拉拉邦，11 个验证站的上游汇水范围待确认。"),
  "chakraborty-asia-2025":unconfirmed("The pin locates the focus area in India. The full South Asian assimilation grid is unconfirmed.","标记概示印度重点研究区。南亚同化试验的完整网格范围待确认。"),
  "bair-hma-2020":unconfirmed("The pin represents mountain terrain across Afghanistan, Pakistan and Tajikistan. The 25 km comparison grid is unconfirmed.","标记概示阿富汗、巴基斯坦与塔吉克斯坦山区，25 km 对比网格的范围待确认。"),
  "ahmad-hma-2021":unconfirmed("The pin locates northwestern High Mountain Asia. Only pixels with matching observations could be evaluated.","标记概示亚洲高山区西北部。仅有配对观测的像元参与验证，具体范围待确认。"),
  // Geographical context and study footprints are separate evidence.
  "ma-conus-2017":context("USA",["The contiguous US locates the 18 HUC2 regions. The individual divisions are unconfirmed.","以美国本土为参照，18 个二级水文分区的具体分界待确认。"]),
  "cai-nldas-2014":context("USA",["The outline locates the NLDAS comparison. Coverage varies among reference products.","以美国本土定位 NLDAS 模式比较，各参照产品的覆盖不同。"]),
  "fei-us-2021":context("USA",["The US outline locates 12 River Forecast Center regions. Their individual boundaries are unconfirmed.","美国本土轮廓仅供定位，12 个河流预报中心辖区的具体分界待确认。"]),
  "bass-west-2023":{...west,note:["Western states locate the study. The 586 basins with daily records have separate, unconfirmed outlines.","以美国西部各州为参照，拥有日流量记录的 586 个流域各自边界待确认。"]},
  "he-wus-2019":{...west,note:["The study sampled SNOTEL sites in western mountains. The state outline provides regional context only.","研究使用美国西部山区的 SNOTEL 站点，州界轮廓仅供定位。"]},
  "abolafia-turbulence-2021":{...west,note:["Western states provide context for 647 SNOTEL sites and two AmeriFlux sites. Observations are discontinuous.","美国西部各州仅供定位，观测来自 647 个 SNOTEL 站和 2 个 AmeriFlux 站，覆盖不连续。"]},
  "cai-mississippi-2014":unconfirmed("The pin locates the Mississippi basin. Its modeled drainage area is unconfirmed.","标记概示密西西比河流域位置，论文采用的汇水区边界待确认。"),
  "nie-high-plains-2018":unconfirmed("The pin locates the High Plains Aquifer. The study’s aquifer mask is unconfirmed.","标记概示高平原含水层位置，论文采用的含水层边界待确认。"),
  "zhang-irrigation-2020":unconfirmed("The pin locates the lower Mississippi comparison. Irrigation was also evaluated in Nebraska.","标记概示密西西比河下游对比区，另有内布拉斯加州的灌溉评估。具体边界待确认。"),
  "pilotto-amazon-2015":site("One forest site and one cropland site. The pin locates the broad region only.","研究涉及森林与农田各一站，标记仅示大致区域。"),
  "niu-sleepers-2011":site("The pin locates the 8.4 km² W-3 catchment in Vermont. Its boundary is unconfirmed.","标记定位佛蒙特州 8.4 km² 的 W-3 子流域，汇水区边界待确认。"),
  "abolafia-albedo-2022":site("The pin represents Senator Beck and East River in the Colorado Rockies. The sites are separate.","标记概示科罗拉多落基山的两个独立站点 Senator Beck 和 East River。"),
  "minder-new-york-2025":unconfirmed("The pin locates New York State. The station sample and the distributed simulation have different coverage.","标记概示纽约州位置。站点样本与分布式模拟覆盖不同，具体范围待确认。"),
  "liu-crop-2016":midwestFields,
  "liu-root-2020":midwestFields,
  "yu-kaidu-2023":unconfirmed("The pin locates the Kaidu River. The contributing area and routing grid are unconfirmed.","标记概示开都河流域，汇水区边界和汇流网格范围待确认。"),
  "wang-cuntan-2025":unconfirmed("The pin locates Cuntan. The upstream Yangtze watershed boundary is unconfirmed.","标记概示长江寸滩站位置，上游汇水区边界待确认。"),
  "li-sanjiangyuan-2021":{...plateau,note:["The plateau is geographic context. The study evaluated three gauges in its Three-River Source region.","高原地貌边界仅供定位。实际评估三江源区三个水文站，各站控制流域边界待确认。"]},
  "gao-irtysh-2021":site("The pin marks Kuwei station. The separate basin-wide snow experiment has an unconfirmed boundary.","标记为库威站。另有额尔齐斯河流域积雪模拟，流域边界待确认。"),
  "ai-xinjiang-2023":unconfirmed("The pin locates Xinjiang. The exact area of the December 2015 snowfall evaluation is unconfirmed.","标记概示新疆位置，2015 年 12 月强降雪评估范围待确认。"),
  "li-tanggula-2021":tanggula,
  "jiao-tanggula-2025":tanggula,
  "zhang-grassland-2020":site("The pin represents three alpine grassland sites at Amdo, Nagqu and Baingoin.","标记概示安多、那曲和班戈三个独立高寒草地站。"),
  "ju-xinjiang-2022":site("The pin represents the station sample in Xinjiang. The simulation grid extent is unconfirmed.","标记概示新疆站点样本，模式网格范围待确认。"),
  "chang-uav-2020":site("The pin locates the Dinghushan forest site. Canopy observations are local.","标记定位鼎湖山森林站，冠层观测限于当地。"),
  "wu-ncp-2018":unconfirmed("The pin locates the North China Plain. The groundwater irrigation footprint is unconfirmed.","标记概示华北平原，实际地下水灌溉范围待确认。"),
  "huang-cflc-2022":context("CHN",["The national outline provides context for 969 soil moisture stations with discontinuous coverage.","以中国国界为参照，观测来自 969 个土壤水分站，站间区域没有连续观测覆盖。"]),
  "nmh-yellow-2025":unconfirmed("The pin locates Lanzhou station. The Yellow River simulation and the gauge catchment have distinct extents.","标记概示兰州站。黄河模式域与测站控制流域范围不同，具体边界待确认。"),
  "yang-basins-2011":unconfirmed("The 50 river basins are distributed worldwide. Individual outlines are unconfirmed.","研究涉及全球 50 个大型流域，逐流域边界待确认。"),
  "li-global-2022":unconfirmed("Global results are grouped by land cover. The masks for individual classes are unconfirmed.","全球结果按土地覆盖类型分组，逐类评估格点范围待确认。"),
  "he-lis-2025":unconfirmed("The global benchmarks use product-specific observations. Coverage differs by variable.","全球检验采用多种观测产品，不同变量的有效覆盖范围各异。"),
  "pan-fluxnet-2025":site("The 105 FLUXNET sites are distributed worldwide. There is no single representative location.","105 个 FLUXNET 站点分布于全球，无法用单一位置概括。"),
  "jung-korea-2020":unconfirmed("The pin represents four Korean basins. The individual watershed masks are unconfirmed.","标记概示韩国四大流域，逐流域边界待确认。"),
  "attada-india-2018":{kind:"extent",shape:box([40,-30,130,40]),note:["Published coordinate limits of the 10 km WRF domain. The evaluation focuses on the Indian summer monsoon.","按原文绘制 10 km WRF 模式域经纬度外框。评价重点为印度夏季风。"]},
  "huggannavar-ganga-2023":unconfirmed("The pin locates the Ganges basin. The model mask is unconfirmed.","标记概示恒河流域，模式评估格点范围待确认。"),
  "ahmad-south-asia-2024":unconfirmed("The pin represents three separate basins, the Indus, Ganges and Brahmaputra. Their model masks are unconfirmed.","标记概示印度河、恒河和布拉马普特拉河三个独立流域，各流域模式范围待确认。"),
  "zhou-irrigation-2024":unconfirmed("The pin locates the study region in South Asia. The irrigated grid cells are unconfirmed.","标记概示南亚研究区，实际参与灌溉模拟的格点范围待确认。"),
  "scherrer-europe-2023":europeGrid,
  "heyvaert-europe-2024":europeGrid,
  "ingwersen-gecros-2018":site("The pin represents crop trials across two climatic regions in southwestern Germany.","标记概示德国西南部两个气候区的农田试验，单个试验地范围待确认。"),
  "constantinidou-mena-2020":unconfirmed("The pin locates the broader Middle East and North Africa region. The WRF mask is unconfirmed.","标记概示中东与北非地区，WRF 评估范围待确认。"),
  "achugbu-west-africa-2020":{kind:"extent",shape:box([-28,-10,28,30]),note:["The outline follows the 12 km WRF coordinate limits in §2.1 and Fig. 1a. Validation coverage varies by product.","按原文第 2.1 节及图 1a 绘制 12 km WRF 模式域经纬度外框，各验证产品覆盖有所不同。"]},
  "kumar-australia-2021":{kind:"extent",shape:box([140,-40,154,-25]),note:["The coordinate limits in §2 locate the 0.01° model domain. Observed flux sites are discrete.","按原文第 2 节绘制 0.01° 模式域经纬度外框。通量观测来自分散站点。"]},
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
