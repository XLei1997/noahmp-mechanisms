// Scheme tags link related formulations in the lab across model versions.
// Each finding belongs to its cited experiment. The prompts are teaching exercises.
type Bilingual = [string, string]; // English, 简体中文

export type Study = {
  id: string;
  cite: string;
  year: number;
  title: string;
  doi: string;
  processes: string[];
  schemes: string[];
  region: Bilingual;
  design: Bilingual;
  finding: Bilingual;
  scope: Bilingual;
  tryIt: Bilingual;
};

export const studies: Study[] = [
  {
    id: "hamitouche-2025", cite: "Hamitouche et al.", year: 2025,
    title: "Impact of runoff schemes on global flow discharge: a comprehensive analysis using the Noah-MP and CaMa-Flood models",
    doi: "10.5194/hess-29-1221-2025",
    processes: ["run", "subsurface-runoff", "dynamic-vic-infiltration", "groundwater-recharge"],
    schemes: ["RUN1", "RUN6", "RUN2", "RUN3", "RUN4", "RUN7", "RUN8"],
    region: ["43 basins worldwide", "全球 43 个流域"],
    design: [
      "Seven Noah-MP schemes driven by ERA5-Land, 1985–2023. The authors routed runoff through CaMa-Flood and compared daily discharge with GRDC gauge records.",
      "1985—2023 年，用 ERA5-Land 驱动 7 种产流方案，经 CaMa-Flood 汇流后，与 GRDC 站点日流量对比。",
    ],
    finding: [
      "Tables 2–3 report global Kling–Gupta efficiency (KGE) of 0.70 for TOPMODEL with groundwater and 0.84 for VIC. The order reversed in arid basins, with KGE of 0.59 and 0.13, respectively.",
      "原文表 2、3 中，含地下水的 TOPMODEL 和 VIC 的全球日流量 KGE 分别为 0.70 和 0.84。在干旱区，两者的次序反转，KGE 分别为 0.59 和 0.13。",
    ],
    scope: [
      "These scores include river routing. A short dry spell in a single soil column cannot represent an arid climate or establish discharge skill.",
      "这些评分包括河道汇流的影响。单个土柱的短期无雨过程无法代表干旱气候，也无法检验流量模拟精度。",
    ],
    tryIt: [
      "Give RUN1 and RUN6 identical rain. Repeat with drier initial soil and compare the change in surface runoff for each scheme.",
      "让 RUN1 和 RUN6 接受同一场降雨，再调低初始土壤湿度，比较两者的地表产流量各改变了多少。",
    ],
  },
  {
    id: "lei-2025", cite: "Lei et al.", year: 2025,
    title: "Systematic analyses of the meteorological forcing and process parameterization uncertainties in modeling runoff with Noah-MP for the Upper Brahmaputra river basin",
    doi: "10.1016/j.jhydrol.2025.132686",
    processes: ["run", "ptp", "rad", "atmospheric-forcing", "evapotranspiration-budget", "snow-accumulation"],
    schemes: ["RUN4", "PTP2", "RAD3"],
    region: ["Upper Brahmaputra, China", "中国雅鲁藏布江流域"],
    design: [
      "The study varied meteorological forcing and parameterizations for ten processes in four subbasins. It evaluated monthly runoff against observations for 2000–2018.",
      "研究在 4 个子流域中更换气象驱动数据和 10 个过程的参数化方案，并用 2000—2018 年实测月径流评估模拟结果。",
    ],
    finding: [
      "The authors selected TPHiPr precipitation, PTP2, RAD3 and RUN4 at Nuxia. The abstract reports monthly Nash–Sutcliffe efficiencies of 0.94 for runoff, 0.87 for evapotranspiration and 0.92 for snowfall for the selected member.",
      "作者在奴下子流域选出了 TPHiPr 降水、PTP2、RAD3 和 RUN4 的组合。论文摘要报告，优选成员的月径流、蒸散发和降雪量纳什效率系数分别为 0.94、0.87 和 0.92。",
    ],
    scope: [
      "The scores reflect a combined configuration. They cannot isolate the contribution of RUN4 or predict event peak errors.",
      "这些指标反映整套配置的表现，无法单独归因于 RUN4，也不能据此推断单场洪峰误差。",
    ],
    tryIt: [
      "Inspect the PTP2 snowfall threshold and the RAD3 canopy gap separately. Then compare RUN4 with another scheme using the same liquid input.",
      "分别查看 PTP2 的降雪温度阈值和 RAD3 的冠层空隙比例，再固定液态水输入，对比 RUN4 与其他产流方案。",
    ],
  },
  {
    id: "li-2024", cite: "Li et al.", year: 2024,
    title: "Quantifying the Interactions of Noah-MP Land Surface Processes on the Simulated Runoff Over the Tibetan Plateau",
    doi: "10.1029/2023JD040343",
    processes: ["run", "frozen-permeability", "dynamic-vegetation", "subsurface-runoff"],
    schemes: ["RUN1", "RUN2", "RUN3", "RUN4"],
    region: ["Tibetan Plateau", "青藏高原"],
    design: [
      "The authors used CMFD forcing and CNRD reconstructed runoff for 2001–2010. They decomposed the spread in simulated runoff across six processes.",
      "采用 2001—2010 年 CMFD 气象驱动，以 CNRD 重建径流为参照，分解 6 个过程的方案选择引起的模拟径流方差。",
    ],
    finding: [
      "In parts of the permafrost zone, the interaction between runoff and frozen-soil permeability schemes explained up to 30% of the variance in annual mean surface runoff.",
      "在部分多年冻土区，产流与冻土渗透性方案的交互作用可解释年均地表径流模拟方差的 30%。",
    ],
    scope: [
      "The 30% is a local upper value for ensemble variance. It does not measure a gain in accuracy. CNRD itself is a reconstruction.",
      "30% 是局地方差贡献率的高值，不能解读为精度提高了 30%。CNRD 本身也是重建产品。",
    ],
    tryIt: [
      "Use the same four-way comparison logic for RUN and β. Does switching RUN have the same effect under both β functions? Testing frozen soil requires a separate model experiment.",
      "借用同样的四组对比思路，在两种 β 函数下分别切换 RUN，看影响是否一致。冻土渗透性的交互作用还需另做模式试验。",
    ],
  },
  {
    id: "zheng-2019", cite: "Zheng et al.", year: 2019,
    title: "On the Sensitivity of the Precipitation Partitioning Into Evapotranspiration and Runoff in Land Surface Parameterizations",
    doi: "10.1029/2017WR022236",
    processes: ["run", "soil-water-stress", "stomata", "evapotranspiration-budget", "surface-drag"],
    schemes: ["RUN1", "RUN2", "RUN3", "RUN4"],
    region: ["Contiguous United States", "美国本土"],
    design: [
      "The authors compared 48 Noah-MP v3.6 configurations for 1982–2011 and estimated the sensitivity of evapotranspiration (ET) and runoff to four process choices.",
      "对比 1982—2011 年 Noah-MP v3.6 的 48 种配置，估算蒸散发和径流对 4 个过程方案选择的敏感性。",
    ],
    finding: [
      "For 30-year mean ET, total Sobol indices were 0.508 for stomatal conductance, 0.264 for runoff and 0.036 for soil moisture stress (β). The influence of β increased in summer.",
      "对 30 年平均蒸散发，气孔导度、产流和土壤水分胁迫（β）的 Sobol 总效应指数分别为 0.508、0.264 和 0.036。β 在夏季的影响更大。",
    ],
    scope: [
      "Total indices include interactions and can sum to more than one. They describe sensitivity within this ensemble, without ranking accuracy.",
      "总效应指数包含交互作用，各项之和可以大于 1。它们反映该集合内的敏感性，不能用于判断模拟精度高低。",
    ],
    tryIt: [
      "Compare two RUN schemes as the soil dries. Track how the root-zone water difference carries through β and stomatal conductance to the relative transpiration index.",
      "在土壤逐渐干燥时比较两种 RUN 方案，跟踪根区水分差异怎样通过 β 和气孔导度影响相对蒸腾指数。",
    ],
  },
  {
    id: "wang-zha-2023", cite: "Wang & Zha", year: 2023,
    title: "Parameter Sensitivity Analysis of Noah-MP Model for Farmland Ecosystem in the North China Plain",
    doi: "10.12396/jsgg.2023272",
    processes: ["run", "soil-water-stress", "soil-properties", "soil-liquid-water", "stomata", "evapotranspiration-budget"],
    schemes: [],
    region: ["Yucheng and Luancheng, North China Plain", "华北平原禹城和栾城农田站"],
    design: [
      "A Sobol analysis tested 42 parameters under two soil water stress functions over one crop rotation, June 2020 to June 2021.",
      "针对 2020 年 6 月至 2021 年 6 月的一个轮作周期，在两种水分胁迫函数下用 Sobol 法分析 42 个参数的敏感性。",
    ],
    finding: [
      "At both sites, changing the stress function from CLM to Noah increased the sensitivity of latent heat flux to field capacity (SMCREF) and wilting point (SMCWLT).",
      "两个站点均显示，将水分胁迫函数由 CLM 换成 Noah 后，潜热通量对田间持水量（SMCREF）和凋萎点含水量（SMCWLT）的敏感性增大。",
    ],
    scope: [
      "The parameter ranges and site conditions affect sensitivity. The study does not establish universal parameter values for cropland.",
      "敏感性取决于参数取值范围和站点条件，这项研究未给出适用于所有农田的统一取值。",
    ],
    tryIt: [
      "Keep RUN fixed and compare CLM and Noah β for two soil textures. Check which soil table values change together before interpreting the difference.",
      "固定 RUN，分别在两种土壤质地下比较 CLM 和 Noah 的 β。先核对土壤查表值中哪些参数同时变化，再解释差异。",
    ],
  },
  {
    id: "li-2026", cite: "Li et al.", year: 2026,
    title: "Evaluating Noah-MP Groundwater Representation Against Water-Energy-Vegetation Observations in China",
    doi: "10.1029/2026EA005435",
    processes: ["run", "subsurface-runoff", "groundwater-recharge", "soil-liquid-water", "dynamic-vegetation", "evapotranspiration-budget"],
    schemes: ["RUN5", "RUN3"],
    region: ["China", "中国"],
    design: [
      "Noah-MP v5.0 with lateral groundwater flow and with free drainage, 2000–2023. Observations included 858 wells, 634 soil moisture sites and 24 flux towers.",
      "2000—2023 年，对比 Noah-MP v5.0 的地下水侧向流动和自由排水配置。观测包括 858 口井、634 个土壤水分站和 24 座通量塔。",
    ],
    finding: [
      "Adding groundwater accentuated the contrast between wetter lowlands and drier uplands. Across the wells, simulated mean water table depth was 37.1 m, versus 15.9 m observed.",
      "加入地下水后，低地偏湿、高地偏干的土壤水分差异更明显。井点平均地下水埋深模拟值为 37.1 米，实测为 15.9 米。",
    ],
    scope: [
      "The groundwater run used 625 model years of spin-up. A short single-column experiment cannot assess equilibrium water table depth or regional lateral flow.",
      "地下水方案经过 625 个模式年的预热。短期单柱演示无法检验平衡地下水埋深或区域地下水侧向流动。",
    ],
    tryIt: [
      "Compare the RUN5 groundwater exchange terms with free drainage in RUN3. Identify which pathways can return water to the soil.",
      "对比 RUN5 的地下水交换项与 RUN3 的自由排水，找出哪些路径能向土层回补水分。",
    ],
  },
  {
    id: "wang-2026", cite: "Wang et al.", year: 2026,
    title: "Comparative Evaluation of Low-Flow Estimation Performance in Noah-MP for Improved Hydrological Modeling Across the United States",
    doi: "10.1029/2025MS005271",
    processes: ["run", "subsurface-runoff", "groundwater-recharge"],
    schemes: ["RUN3", "RUN1", "RUN2", "RUN4"],
    region: ["543 U.S. reference basins", "美国 543 个参考流域"],
    design: [
      "The authors compared five runoff and groundwater configurations in 2015–2021. They defined low flow using both the 80% exceedance discharge (Q80) and the Tennant T30 threshold.",
      "2015—2021 年，对比 5 种产流与地下水配置，分别用超越概率为 80% 的流量（Q80）和 Tennant 法 T30 阈值识别低流量时段。",
    ],
    finding: [
      "Schaake96 gave the lowest mean absolute error and bias under both low-flow definitions. Across the full period, GrUB had the lowest median bias.",
      "按两种阈值筛选低流量时段，Schaake96 的平均绝对误差和偏差均最小。若看整个模拟期，偏差中位数最小的是 GrUB。",
    ],
    scope: [
      "The study included a GrUB groundwater module outside this lab. A rainfall deficit alone cannot identify a low-flow period without streamflow data.",
      "研究还包含本演示未提供的 GrUB 地下水模块。仅凭降雨偏少无法判定河流低流量时段，还需流量资料。",
    ],
    tryIt: [
      "Follow subsurface runoff after the rain stops in RUN3 and RUN1. Which scheme sustains drainage for longer under the same initial conditions?",
      "固定初始条件，对比 RUN3 和 RUN1 停雨后的地下径流，观察哪种方案的排水持续时间更长。",
    ],
  },
  {
    id: "gan-2019", cite: "Gan et al.", year: 2019,
    title: "Assessment and Reduction of the Physical Parameterization Uncertainty for Noah-MP Land Surface Model",
    doi: "10.1029/2019WR024814",
    processes: ["rad", "run", "surface-drag", "soil-water-stress", "surface-energy-balance", "evapotranspiration-budget"],
    schemes: ["RAD3", "RAD2", "RAD1", "RUN4", "RUN1", "RUN2", "RUN3"],
    region: ["Ten hydrological regions in China", "中国 10 个水文分区"],
    design: [
      "The authors ran 288 combinations of six processes with CMFD forcing in 2001–2010. They evaluated monthly heat fluxes against FLUXNET-MTE estimates.",
      "2001—2010 年，用 CMFD 驱动 6 个过程的 288 种组合，以 FLUXNET-MTE 估算值评估月尺度热通量。",
    ],
    finding: [
      "By Taylor skill score for latent heat flux, BATS ranked first among four runoff schemes in five regions and last in the other five. The ranking of canopy radiation schemes also varied by region.",
      "按潜热通量的 Taylor 技能评分比较 4 种产流方案，BATS 在 5 个分区排名第一，在另外 5 个分区排名末位。冠层辐射方案的排序也随区域变化。",
    ],
    scope: [
      "These scores describe regional heat flux estimates. A high score for latent heat gives no direct evidence of flood peak accuracy.",
      "这些评分衡量分区热通量的模拟表现。潜热评分高，不能直接说明洪峰模拟准确。",
    ],
    tryIt: [
      "Compare RAD3 with RAD2 at high and low vegetation cover. How much does the fraction of direct sunlight passing through gaps change?",
      "分别在高、低植被覆盖率下比较 RAD3 和 RAD2，观察直射辐射穿过冠层空隙的比例相差多少。",
    ],
  },
  {
    id: "cuntz-2016", cite: "Cuntz et al.", year: 2016,
    title: "The impact of standard and hard-coded parameters on the hydrologic fluxes in the Noah-MP land surface model",
    doi: "10.1002/2016JD025097",
    processes: ["sfr", "run", "evapotranspiration-budget", "soil-properties"],
    schemes: [],
    region: ["12 U.S. MOPEX catchments", "美国 12 个 MOPEX 流域"],
    design: [
      "With NLDAS-2 forcing for 1985–2000, the authors varied 42 standard parameters and 75 coefficients normally fixed in the code under one set of physics options.",
      "采用 1985—2000 年 NLDAS-2 驱动，固定一套物理方案，对 42 个常规参数和 75 个通常在代码中固定取值的系数进行敏感性分析。",
    ],
    finding: [
      "The most influential parameter in this analysis was KRSURF1, a coefficient in the soil surface resistance formulation that controls direct soil evaporation.",
      "在该试验中，影响最大的参数是土壤表面蒸发阻力公式中的系数 KRSURF1，它影响土壤水分直接蒸发。",
    ],
    scope: [
      "Sensitivity depends on the tested formulas and parameter ranges. The study does not prescribe a coefficient for the current model version.",
      "敏感性取决于所用公式和参数范围。该研究未为当前模式版本指定系数取值。",
    ],
    tryIt: [
      "For a related coefficient example, set snow cover to zero and compare the SFR2 and SFR3 resistance curves as the soil dries.",
      "用类似的系数对比做练习。将积雪覆盖率设为零，比较土壤变干时 SFR2 和 SFR3 的阻力曲线。",
    ],
  },
  {
    id: "wang-2019", cite: "Wang et al.", year: 2019,
    title: "A Wet-Bulb Temperature-Based Rain-Snow Partitioning Scheme Improves Snowpack Prediction Over the Drier Western United States",
    doi: "10.1029/2019GL085722",
    processes: ["ptp", "atmospheric-forcing", "snow-accumulation"],
    schemes: ["PTP1", "PTP5"],
    region: ["Western and eastern United States", "美国西部和东部"],
    design: [
      "The authors used the University of Arizona snow product for 1982–2015 to evaluate snow depth and snow water equivalent (SWE) with air and wet-bulb temperature schemes.",
      "以 1982—2015 年亚利桑那大学积雪产品为参照，评估气温和湿球温度两种雨雪划分方法下的雪深与雪水当量。",
    ],
    finding: [
      "In the drier West, switching to wet-bulb temperature reduced the relative bias in mean SWE from −20.7% to −7.6% and in snow depth from −23.3% to −12.5%. Gains were smaller in the humid East.",
      "在较干燥的西部，改用湿球温度后，平均雪水当量相对偏差由 −20.7% 缩至 −7.6%，雪深相对偏差由 −23.3% 缩至 −12.5%。湿润东部的改善较小。",
    ],
    scope: [
      "The paper evaluates snow stored on the ground over many seasons. The phase demo only partitions incoming precipitation.",
      "论文检验多年地面积雪量。相态演示只计算降水中雨和雪各占多少。",
    ],
    tryIt: [
      "Hold air temperature at 1 °C and lower the humidity. Compare how the snowfall fractions from PTP1 and PTP5 respond.",
      "把气温固定在 1 °C，逐步降低湿度，比较 PTP1 和 PTP5 的降雪比例如何变化。",
    ],
  },
  {
    id: "you-2020", cite: "You et al.", year: 2020,
    title: "Assessing Noah-MP Parameterization Sensitivity and Uncertainty Interval Across Snow Climates",
    doi: "10.1029/2019JD030417",
    processes: ["albedo", "ptp", "snow-soil-time", "lower-thermal-boundary", "snow-accumulation"],
    schemes: ["ALBEDO1", "ALBEDO2"],
    region: ["Eight sites spanning different snow climates", "不同积雪气候区的 8 个站点"],
    design: [
      "At each site, the authors drove 20,736 combinations with observed weather and compared simulated and measured snow depth.",
      "以实测气象数据驱动，每个站点运行 20,736 种方案组合，比较模拟雪深与实测雪深。",
    ],
    finding: [
      "Snow depth was sensitive to rain–snow partitioning at all eight sites. It was sensitive to snow albedo at six, with two exceptions in China.",
      "8 个站点的模拟雪深均对雨雪划分方案敏感。其中 6 个站点对雪面反照率方案敏感，另 2 个中国站点未表现出这种敏感性。",
    ],
    scope: [
      "Sensitivity identifies a process that influences snow depth under the tested conditions. It cannot identify one albedo scheme as best for all sites.",
      "敏感性说明在试验条件下某个过程会影响雪深，无法据此选出适用于全部站点的最优反照率方案。",
    ],
    tryIt: [
      "Keep the sun angle fixed and compare BATS and CLASS as snow ages. Repeat at a warmer snow surface temperature.",
      "固定太阳天顶角，比较 BATS 与 CLASS 的反照率如何随雪龄变化，再升高雪面温度重复对比。",
    ],
  },
  {
    id: "ar-2024", cite: "Abolafia-Rosenzweig et al.", year: 2024,
    title: "Evaluating and Enhancing Snow Compaction Process in the Noah-MP Land Surface Model",
    doi: "10.1029/2023MS003869",
    processes: ["compaction", "snow-accumulation", "snow-melt-refreeze"],
    schemes: ["COMPACTION1", "COMPACTION2"],
    region: ["Western U.S. SNOTEL sites", "美国西部 SNOTEL 站点"],
    design: [
      "The authors used 2009–2018 station data to compare snow depth errors in the original and revised compaction schemes during snow accumulation and ablation.",
      "利用 2009—2018 年站点数据，分积雪累积期和消融期，比较原有与改进压实方案的雪深误差。",
    ],
    finding: [
      "Mean site-level unbiased root mean square error in snow depth fell from 135 to 120 mm during ablation but rose from 112 to 114 mm during accumulation.",
      "各站雪深无偏均方根误差的平均值在消融期由 135 降至 120 毫米，在累积期由 112 略升至 114 毫米。",
    ],
    scope: [
      "These averages pool calibration and test sites. The demo isolates dry compaction at fixed snow water equivalent and does not simulate seasonal melt.",
      "这些均值汇总了率定站和测试站。演示固定雪水当量，单独考察干雪压实，未模拟季节性融雪。",
    ],
    tryIt: [
      "Hold the starting density fixed and compare the two depth trajectories at −15 °C and −2 °C. Does the gap widen as snow warms?",
      "固定初始雪密度，分别在 −15 °C 和 −2 °C 下比较两条雪深曲线，看看升温后差距是否扩大。",
    ],
  },
  {
    id: "ar-2025", cite: "Abolafia-Rosenzweig et al.", year: 2025,
    title: "Improved Cross-Scale Snow Cover Simulations by Developing a Scale-Aware Ground Snow Cover Fraction Parameterization in the Noah-MP Land Surface Model",
    doi: "10.1029/2024MS004704",
    processes: ["cover", "ground-optical-properties", "surface-shortwave-budget"],
    schemes: ["COVER1", "COVER2"],
    region: ["Western United States", "美国西部"],
    design: [
      "For water years 2014–2018, a stand-alone test used SNODAS snow depth and density and compared snow cover with STC-MODSCAG estimates at four grid spacings.",
      "2014—2018 水文年，独立测试以 SNODAS 雪深和雪密度为输入，用 STC-MODSCAG 积雪覆盖率估算值检验 4 种网格间距下的结果。",
    ],
    finding: [
      "At 1, 3, 13 and 25 km, the original formula overestimated ground snow cover by 4%, 6%, 9% and 12%, respectively. The scale-aware formula kept biases within 0–2% in this test.",
      "独立测试中，原公式在 1、3、13 和 25 千米网格上分别高估地面积雪覆盖率 4%、6%、9% 和 12%。考虑尺度的公式将偏差控制在 0–2%。",
    ],
    scope: [
      "In the full Noah-MP simulations, mean bias decreased by only 1–2%. The lab uses a different set of grid spacings.",
      "在完整 Noah-MP 模拟中，平均偏差仅减小 1–2%。演示提供的网格间距与论文不完全相同。",
    ],
    tryIt: [
      "Keep snow depth and density fixed. Change grid spacing from 1 to 30 km and check which cover formula responds.",
      "固定雪深和雪密度，将网格间距由 1 千米调至 30 千米，观察哪种覆盖率公式会响应。",
    ],
  },
];
