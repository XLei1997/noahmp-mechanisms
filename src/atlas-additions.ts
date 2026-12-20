import type { Area } from "./atlas-data";
import type { Study } from "./study-data";

// Tags identify related formulations. A fixed or tested option need not be preferred.
// Each exercise is an original teaching prompt, separate from the reported result.
export const additions: Study[] = [
  {
    id: "yang-yarlung-2024", cite: "Yang et al.", year: 2024,
    title: "Noah-MP陆面过程模式在雅鲁藏布江流域径流模拟中的适用性评估",
    doi: "10.1360/TB-2023-0091",
    processes: ["run", "ptp", "rad", "albedo", "atmospheric-forcing"],
    schemes: ["RUN4", "PTP3", "RAD1", "ALBEDO1"],
    region: ["Yarlung Tsangpo, Lazi to Nuxia, China", "中国雅鲁藏布江，拉孜至奴下"],
    design: [
      "The authors screened 16 configurations using CMFD forcing at a 5 km model resolution for 2000–2018. Evaluation against monthly runoff at four gauges excluded 2013 and 2015 because of precipitation anomalies upstream.",
      "用 CMFD 驱动 5 千米网格模拟，筛选 16 种配置。用 2000—2018 年四站月径流评估，因上游降水异常剔除 2013 和 2015 年。",
    ],
    finding: [
      "The selected combination of PTP3, RAD1, BATS snow albedo and RUN4 yielded monthly runoff NSE of 0.89 at Nuxia, 0.87 at Yangcun and 0.81 at Nugesha. At Lazi, excess April–May runoff coincided with an NSE of −0.06.",
      "优选组合 PTP3、RAD1、BATS 积雪反照率和 RUN4 在奴下、羊村、奴各沙的月径流 NSE 分别为 0.89、0.87、0.81。在上游拉孜，4—5 月径流偏高，月径流 NSE 仅为 −0.06。",
    ],
    scope: [
      "Check subbasins individually. A different precipitation product can change which combination performs well. Monthly scores give limited information about individual flood peaks.",
      "各子流域需分别检验。更换降水产品后，方案组合的表现可能改变。月径流评分也难以说明单次洪峰的模拟精度。",
    ],
    tryIt: [
      "Inspect the PTP3 freezing threshold, then compare RUN4 and RUN1 after rainfall stops. Check which processes could delay runoff and which require a snowmelt experiment.",
      "先查看 PTP3 的冰点阈值，再比较 RUN4 和 RUN1 在停雨后的径流。哪些过程会延缓产流，哪些还需另做融雪试验？",
    ],
  },
  {
    id: "donaire-2025", cite: "Donaire-Montaño et al.", year: 2025,
    title: "Finding optimal Noah-MP parameterizations for the characterization of surface heat fluxes in the Iberian Peninsula",
    doi: "10.1016/j.atmosres.2025.108143",
    processes: ["run", "sfr", "stomata", "surface-drag", "soil-water-stress", "surface-energy-balance"],
    schemes: ["RUN4", "SFR3"],
    region: ["Iberian Peninsula", "伊比利亚半岛"],
    design: [
      "The authors ran 35 WRF v3.9.1 and Noah-MP combinations in both a dry year (2005) and a wet year (2010), checking surface heat fluxes and soil moisture against FLUXNET sites and CERRA-Land reanalysis.",
      "WRF v3.9.1 与 Noah-MP 耦合，分别在干年 2005 年和湿年 2010 年运行 35 种方案组合，用 FLUXNET 站点和 CERRA-Land 再分析资料评估地表热通量与土壤水分。",
    ],
    finding: [
      "Several configurations performed reasonably well. For surface heat fluxes, the authors favored s27I, combining Jarvis stomatal resistance, Chen97 surface exchange, CLM water stress, BATS runoff and adjusted Sellers resistance.",
      "多组配置表现较好。对地表热通量，作者倾向于 s27I，采用 Jarvis 气孔阻力、Chen97 地表交换、CLM 水分胁迫、BATS 产流和修正 Sellers 蒸发阻力。",
    ],
    scope: [
      "The two linked switches cover only part of s27I. The coupled two-year comparison provides no basin-specific streamflow ranking.",
      "本站关联的两个开关只是 s27I 的一部分。该耦合试验仅选取两个年份，未给出流域流量方案排名。",
    ],
    tryIt: [
      "Compare SFR3 with SFR2 as wetness increases. Then use the RUN4 interaction panel to compare CLM and Noah water stress for the same root-zone conditions.",
      "提高土壤湿度，对比 SFR3 和 SFR2。再选 RUN4，在联动实验中固定根区条件，比较 CLM 与 Noah 水分胁迫函数。",
    ],
  },
  {
    id: "cho-missouri-2026", cite: "Cho et al.", year: 2026,
    title: "Basin-scale evaluation of the Noah-MP land surface model for runoff and snow generation in the Missouri River Basin: insights and recommendations for parameterization scheme selection",
    doi: "10.5194/hess-30-6359-2026",
    processes: ["run", "subsurface-runoff", "surface-drag", "frozen-permeability", "snow-soil-time", "snow-accumulation"],
    schemes: ["RUN2", "RUN1"],
    region: ["Missouri River basin, United States", "美国密苏里河流域"],
    design: [
      "For 2014–2023 the study compared monthly total runoff to USGS flow at 50 subbasin gauges and tested snow water equivalent against the University of Arizona product. Four experiments each changed one physics option.",
      "在 50 个子流域用 2014—2023 年 USGS 站点流量评估月总径流，用亚利桑那大学产品评估雪水当量。四组试验各改动一个物理过程的方案。",
    ],
    finding: [
      "Replacing prognostic groundwater with an equilibrium water table increased runoff KGE in 29 of 50 subbasins. Changing the snow and soil temperature scheme reduced snow water equivalent bias most effectively, with less consistent gains for runoff.",
      "将预报地下水换成平衡水位后，50 个子流域中有 29 个径流 KGE 提高。改变雪土温度时间积分方案对减小雪水当量偏差最有效，但径流未必同步改善。",
    ],
    scope: [
      "The 58% figure counts subbasins with positive changes. The magnitude of improvement varied and benefits were weaker near the basin outlet.",
      "58% 表示 KGE 提高的子流域比例。各地改善幅度不同，流域出口附近的改善相对有限。",
    ],
    tryIt: [
      "Compare RUN2 and RUN1 during drainage after the rain. Then vary prescribed water-table depth in the single-step routine and inspect the surface partition alone.",
      "比较 RUN2 与 RUN1 停雨后的退水过程，再在单步源码算例中改变指定水位，单独查看地表产流分配。",
    ],
  },
  {
    id: "hong-han-2014", cite: "Hong et al.", year: 2014,
    title: "Assessing optimal set of implemented physical parameterization schemes in a multi-physics land surface model using genetic algorithm",
    doi: "10.5194/gmd-7-2517-2014",
    processes: ["run", "rad", "ptp", "albedo", "soil-water-stress", "surface-drag", "evapotranspiration-budget"],
    schemes: ["RUN4", "RUN3", "RAD2", "RAD1", "PTP2", "PTP3", "ALBEDO1"],
    region: ["Han River basin, South Korea", "韩国汉江流域"],
    design: [
      "The study used GLDAS forcing for 2001–2003. It compared monthly basin averages against MODIS ET and WAMIS outlet flow, screening 1,728 combinations across eight processes and testing a genetic search.",
      "采用 2001—2003 年 GLDAS 驱动，以 MODIS 蒸散发和 WAMIS 出口流量为月尺度参照，筛选八个过程的 1,728 种组合，并测试遗传算法。",
    ],
    finding: [
      "The leading runoff configuration in section 3.1 included RUN4, RAD2 and PTP2. The leading ET configuration used RUN3, RAD1 and PTP3. Both used BATS snow albedo. RUN4 was also frequently selected in the joint search.",
      "论文第 3.1 节中，径流优选组合包含 RUN4、RAD2、PTP2，蒸散发优选组合包含 RUN3、RAD1、PTP3。两组均采用 BATS 积雪反照率，联合优化时也常选中 RUN4。",
    ],
    scope: [
      "These are parts of two distinct configurations. The study treated monthly outlet flow as a proxy for catchment runoff, with a satellite product as the ET reference.",
      "这是两套配置中各自的一部分。研究用月出口流量近似流域径流变化，蒸散发参照来自卫星产品。",
    ],
    tryIt: [
      "Compare RUN4 against RUN3 and RAD2 against RAD1 in separate experiments. Look for different pathways through which soil water and incoming radiation can influence ET.",
      "分别对比 RUN4 与 RUN3、RAD2 与 RAD1，观察土壤水分和入射辐射可能通过哪些不同途径影响蒸散发。",
    ],
  },
  {
    id: "chang-dinghushan-2020", cite: "Chang et al.", year: 2020,
    title: "An optimal ensemble of the Noah-MP land surface model for simulating surface heat fluxes over a typical subtropical forest in South China",
    doi: "10.1016/j.agrformet.2019.107815",
    processes: ["run", "rad", "stomata", "soil-water-stress", "surface-drag", "dynamic-vegetation", "surface-energy-balance"],
    schemes: ["RUN1", "RAD2"],
    region: ["Dinghushan forest, Guangdong, China", "中国广东鼎湖山森林站"],
    design: [
      "A benchmark evaluation at the Dinghushan subtropical forest station compared schemes for simulating latent and sensible heat. The evaluation period remains unconfirmed in this index.",
      "在鼎湖山亚热带森林站以潜热和感热通量为评价目标，对多种方案组合进行基准评估。本索引中的具体评估时期待确认。",
    ],
    finding: [
      "The preferred set used prescribed leaf area and vegetation fraction, Jarvis stomatal resistance, Noah water stress, SIMGM groundwater, the original Noah surface exchange and a grid-cell two-stream radiation scheme.",
      "作者优选的组合采用指定的叶面积指数与植被覆盖率、Jarvis 气孔阻力、Noah 水分胁迫、SIMGM 地下水、原 Noah 地表交换和网格二流辐射传输方案。",
    ],
    scope: [
      "This result concerns energy fluxes at one forest station. RUN1 and RAD2 alone do not capture all the choices in the study.",
      "这一结论针对单个森林站的热通量。只选择 RUN1 和 RAD2 无法涵盖原文的全部设置。",
    ],
    tryIt: [
      "Vary canopy cover in RAD2 and RAD3. Then use the RUN1 interaction experiment to assess how soil moisture affects stomatal conductance under the Noah stress function.",
      "先在 RAD2 和 RAD3 中改变冠层覆盖率，再用 RUN1 联动实验查看 Noah 水分胁迫函数下土壤湿度对气孔导度的影响。",
    ],
  },
  {
    id: "hu-tp-2023", cite: "Hu et al.", year: 2023,
    title: "Sensitivity Analysis of the Noah-MP Land Surface Model for Soil Hydrothermal Simulations Over the Tibetan Plateau",
    doi: "10.1029/2022MS003136",
    processes: ["albedo", "soil-snow-heat", "surface-drag", "soil-liquid-water", "supercooled-water", "soil-properties"],
    schemes: ["ALBEDO2", "ALBEDO1"],
    region: ["Tibetan Plateau, China", "中国青藏高原"],
    design: [
      "CMFD drove hourly simulations with Noah-MP v4.1 and BNU soil properties in 2015–2018. Each season started from a common spin-up. MODIS temperature and SMAP near-surface soil moisture served as references.",
      "2015—2018 年采用 CMFD 驱动 Noah-MP v4.1，配合北京师范大学土壤属性数据逐小时模拟。各方案从相同的预热状态分季节起算，用 MODIS 地表温度与 SMAP 近地表土壤水分产品评估。",
    ],
    finding: [
      "For winter ground temperature, CLASS snow albedo produced the closest agreement with satellite data across the plateau. Its stronger aging effect reduced albedo relative to BATS.",
      "冬季地表温度对积雪反照率方案敏感。CLASS 的雪龄效应更强，计算的反照率较低，模拟地表温度在高原范围内更接近卫星产品。",
    ],
    scope: [
      "The albedo result applies to winter ground temperature. Soil moisture has distinct seasonal controls, particularly during freezing and thawing.",
      "该反照率结论针对冬季地表温度。土壤水分的季节性控制因素有所不同，冻融期尤其需要单独检验。",
    ],
    tryIt: [
      "Hold snow temperature and sunlight fixed. Compare how CLASS and BATS reflect light as snow ages, with and without fresh snowfall.",
      "固定雪温和光照，比较积雪老化时 CLASS 与 BATS 反射率的变化，再加入一次新雪进行对照。",
    ],
  },
  {
    id: "you-xinjiang-2024", cite: "You et al.", year: 2024,
    title: "Assessing the Sensitivity of Snow Depth Simulations to Land Surface Parameterizations within Noah-MP in Northern Xinjiang, China",
    doi: "10.3390/rs16030594",
    processes: ["ptp", "albedo", "snow-soil-time", "surface-drag", "lower-thermal-boundary", "snow-melt-refreeze"],
    schemes: ["PTP1", "PTP2", "PTP3", "ALBEDO1", "ALBEDO2"],
    region: ["Northern Xinjiang, China", "中国新疆北部"],
    design: [
      "With CMFD forcing from October 2012 through September 2013, the authors varied five processes across 48 simulations and estimated Sobol total sensitivity indices for snow depth.",
      "用 2012 年 10 月至 2013 年 9 月的 CMFD 驱动，设置五个过程的 48 种组合，计算模拟雪深的 Sobol 总效应指数。",
    ],
    finding: [
      "Snow depth responded more to rain–snow partitioning in the Junggar Basin, where temperatures often crossed freezing. Mountain sites showed greater spread among simulations, particularly during melt.",
      "准噶尔盆地气温常在冰点附近波动，模拟雪深对雨雪划分更敏感。山地各方案模拟结果的差距更大，融雪过程是主要差异来源。",
    ],
    scope: [
      "The sensitivity analysis quantifies spread under one forcing record. Ranking real-world accuracy needs snow observations across years.",
      "敏感性分析衡量同一段驱动资料下的模拟差异。判断精度排名仍需多年积雪观测。",
    ],
    tryIt: [
      "Vary temperature from −3 to 3 °C with precipitation fixed. Compare the three temperature-based partitions near freezing and again well below it.",
      "固定降水，让气温在 −3 到 3 °C 之间变化，比较三种气温法在冰点附近和明显低于冰点时的降雪比例。",
    ],
  },
  {
    id: "dunmire-alps-2026", cite: "Dunmire et al.", year: 2026,
    title: "Advancing snow data assimilation with a dynamic observation uncertainty",
    doi: "10.5194/tc-20-609-2026",
    processes: ["albedo", "snow-accumulation", "snow-melt-refreeze", "cover"],
    schemes: ["ALBEDO2"],
    region: ["European Alps", "欧洲阿尔卑斯山"],
    design: [
      "Across eight snow seasons from 2015 to 2023, the study assimilated Sentinel-1 snow depth retrievals into 1 km Noah-MP v4.0.1. Independent field and satellite data were used for evaluation.",
      "2015—2023 年八个积雪季，在 1 千米网格的 Noah-MP v4.0.1 中同化 Sentinel-1 雪深反演值，使用独立地面资料与卫星产品评估。",
    ],
    finding: [
      "Against over 8,000 manual snow water equivalent observations, dynamic observation uncertainty reduced mean absolute error by 25% relative to no assimilation and 13% relative to a fixed uncertainty.",
      "对照 8,000 多次人工雪水当量观测，采用动态观测不确定性后，雪水当量平均绝对误差比未同化试验低 25%，比固定观测不确定性试验低 13%。",
    ],
    scope: [
      "CLASS snow albedo was held fixed. The differences measure an assimilation effect and cannot rank snow albedo schemes.",
      "各试验均使用 CLASS 积雪反照率。上述差异衡量同化效应，无法据此判断反照率方案的优劣。",
    ],
    tryIt: [
      "Inspect CLASS under prescribed snow age. To test the albedo choice independently, a new experiment would need identical assimilation settings for both schemes.",
      "在给定雪龄下查看 CLASS 的响应。要单独检验反照率方案，后续需保持同化设置相同再更换方案。",
    ],
  },
  {
    id: "cheng-2026", cite: "Cheng et al.", year: 2026,
    title: "Assessing and enhancing Noah-MP land surface modeling over tropical forests using machine learning techniques",
    doi: "10.5194/gmd-19-2197-2026",
    processes: ["soil-properties", "stomata", "soil-water-stress", "sfr", "leaf-photosynthesis", "soil-liquid-water", "surface-energy-balance"],
    schemes: [],
    region: ["Pasoh, Malaysia and Barro Colorado Island, Panama", "马来西亚巴索与巴拿马巴罗科罗拉多岛"],
    design: [
      "The study calibrated soil and vegetation parameters to tower heat fluxes and soil moisture. Independent validation covered 2007–2009 at Pasoh and July 2016 to July 2017 on Barro Colorado Island.",
      "以通量塔热通量与土壤水分资料率定土壤和植被参数。独立验证期为巴索站 2007—2009 年、巴罗科罗拉多岛站 2016 年 7 月至 2017 年 7 月。",
    ],
    finding: [
      "Parameter calibration improved daily and seasonal performance at the same sites in unseen periods. Directly transferring calibrated values between the two tropical forests was less successful.",
      "站点率定后，在本站未参与率定的时段，日尺度和季节尺度表现有所改善。两个热带森林站直接互用率定值的效果较差。",
    ],
    scope: [
      "Preliminary physics tests showed no significant difference at either site, so calibration used the default physics set. Site-specific parameter gains provide no ranking of switches.",
      "两个站点的初步方案对比均未显示显著差异，后续率定采用默认物理方案。站点参数率定带来的改善无法用于方案排名。",
    ],
    tryIt: [
      "Vary saturated conductivity alone, then change the soil table in the stress diagnostic. Compare which other soil parameters change with texture.",
      "先只改饱和导水率，再在水分胁迫诊断中切换土壤查表类型，核对土壤质地改变时还有哪些参数一起变化。",
    ],
  },
];

// Regional coordinates locate papers on the map. The Cheng site coordinates are
// from section 2.1. Other coordinates mark approximate study areas.
export const additionRegions: Record<string, Area> = {
  "yang-yarlung-2024": {
    lon: 87.6, lat: 29.1,
    aliases: ["雅江", "雅鲁藏布江", "西藏", "拉孜", "奴各沙", "羊村", "奴下", "Yarlung Tsangpo", "Yarlung Zangbo", "Brahmaputra", "Lazi", "Lhatse", "Nugesha", "Yangcun", "Nuxia", "Tibet", "中国", "China"],
    topics: ["runoff", "flow"],
    advice: [
      "For Lazi, test pre-monsoon runoff separately. The combination that worked farther downstream produced a spurious April–May peak here.",
      "拉孜需单独检验季风前径流。在中下游表现较好的组合在这里产生了 4—5 月假峰。",
    ],
  },
  "donaire-2025": {
    lon: -4.3, lat: 39.9,
    aliases: ["伊比利亚", "西班牙", "葡萄牙", "南欧", "欧洲", "Iberia", "Iberian Peninsula", "Spain", "Portugal", "Europe"],
    topics: ["energy", "soil"],
    candidate: ["RUN4", "SFR3"],
    advice: [
      "For surface heat fluxes, test RUN4 and SFR3 alongside Jarvis, Chen97 and CLM water stress as in s27I. Validate dry and wet years separately.",
      "模拟地表热通量可按 s27I 将 RUN4、SFR3 与 Jarvis、Chen97、CLM 水分胁迫配套试验，干年和湿年分开验证。",
    ],
  },
  "cho-missouri-2026": {
    lon: -102, lat: 44,
    aliases: ["密苏里河", "美国", "北美", "Missouri River", "United States", "USA", "North America", "Battle Creek"],
    topics: ["runoff", "flow", "snow", "groundwater"],
    candidate: ["RUN2"],
    advice: [
      "For monthly runoff, test RUN2 against RUN1 by subbasin. Check snow water equivalent separately in snow-dominated areas.",
      "模拟月径流可分子流域对比 RUN2 与 RUN1。在积雪主导区需单独核验雪水当量。",
    ],
  },
  "hong-han-2014": {
    lon: 128, lat: 37.6,
    aliases: ["韩国", "韩国汉江", "汉江", "Han River", "Hangang", "Korea", "South Korea"],
    topics: ["runoff", "flow", "et"],
    candidate: ["RUN4"],
    advice: [
      "Test RUN4 for joint water balance. For a runoff-only objective compare RUN4 with RAD2 and PTP2 against the ET-oriented RUN3 with RAD1 and PTP3.",
      "兼顾水量平衡可先试 RUN4。单独关注径流时可将 RUN4、RAD2、PTP2 与偏向蒸散发的 RUN3、RAD1、PTP3 对照。",
    ],
  },
  "chang-dinghushan-2020": {
    lon: 112.55, lat: 23.16,
    aliases: ["中国", "华南", "广东", "肇庆", "鼎湖山", "南亚热带", "China", "South China", "Guangdong", "Dinghushan", "Zhaoqing"],
    topics: ["energy"],
    candidate: ["RUN1", "RAD2"],
    advice: [
      "At Dinghushan, test RUN1 and RAD2 with the published vegetation, Jarvis and Noah settings for heat fluxes. Validate any transfer to other forests.",
      "鼎湖山热通量模拟可试 RUN1、RAD2，并配合原文的植被设置、Jarvis 气孔阻力和 Noah 水分胁迫。换林区需重新验证。",
    ],
  },
  "hu-tp-2023": {
    lon: 92.5, lat: 34.4,
    aliases: ["中国", "青藏高原", "青藏", "Tibetan Plateau", "Qinghai-Tibet Plateau", "China"],
    topics: ["energy", "soil", "snow"],
    candidate: ["ALBEDO2"],
    advice: [
      "For winter ground temperature, compare CLASS with BATS. Use soil moisture data for separate checks during freeze–thaw transitions.",
      "冬季地表温度可优先试 CLASS，并与 BATS 对照。冻融期水分模拟需另用土壤湿度观测检验。",
    ],
  },
  "you-xinjiang-2024": {
    lon: 86.4, lat: 45.4,
    aliases: ["中国", "北疆", "新疆", "准噶尔盆地", "天山", "阿尔泰山", "China", "Xinjiang", "Junggar", "Tianshan", "Tian Shan", "Altay"],
    topics: ["snow"],
    advice: [
      "Prioritize PTP comparisons in the basin and snowmelt diagnostics in the mountains. The study did not establish a best scheme.",
      "盆地优先比较雨雪划分，山地优先检查融雪过程。该敏感性研究没有给出精度最优方案。",
    ],
  },
  "dunmire-alps-2026": {
    lon: 10.5, lat: 46.5,
    aliases: ["阿尔卑斯山", "欧洲", "欧洲阿尔卑斯", "European Alps", "Alps", "Europe"],
    topics: ["snow"],
    advice: [
      "Check snow-depth observation uncertainty before changing physics. CLASS remained fixed, so its relative accuracy is unconfirmed.",
      "先检查雪深观测不确定性。试验固定使用 CLASS，其相对其他反照率方案的精度待确认。",
    ],
  },
  "cheng-2026": {
    lon: 102.3, lat: 2.9667,
    aliases: ["马来西亚", "巴索", "巴拿马", "巴罗科罗拉多岛", "热带森林", "Pasoh", "Malaysia", "Panama", "Barro Colorado Island", "BCI", "PSO"],
    topics: ["energy", "soil", "vegetation"],
    advice: [
      "Calibrate soil and vegetation parameters locally and validate in a separate period. These two sites did not support a common preferred scheme.",
      "建议本地率定土壤与植被参数，再分时段验证。两站结果不足以支持统一的优选方案。",
    ],
  },
};
