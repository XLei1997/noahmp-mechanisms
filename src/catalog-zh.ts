import type { ProcessEntry } from "./catalog-types";

type ProcessTranslation = Pick<ProcessEntry, "title" | "summary" | "mechanism" | "inputs" | "outputs" | "scope"> & {
  sources: Record<string, string>;
  options?: Record<string, Omit<NonNullable<ProcessEntry["options"]>[number], "value">>;
};

const translations: Record<string, ProcessTranslation> = {
  "ptp": {
    "title": "雨雪相态划分",
    "summary": "将进入模式柱的降水分成雨和雪。",
    "mechanism": "冻相比例由近地面气温阈值、湿球温度或大气驱动提供的固态降水组成确定，影响到达地表的液态水量和积雪质量。",
    "inputs": "降水和气温。湿球方案还需气压和比湿，方案 4 需宿主模式的微物理通量。",
    "outputs": "冻相降水比例、雨雪通量和新雪密度。",
    "sources": {
      "src/AtmosForcingMod.F90": "大气驱动与降水相态"
    },
    "options": {
      "1": {
        "name": "Jordan（1991）",
        "detail": "按近地面气温分段计算冻相比例。"
      },
      "2": {
        "name": "BATS 温度阈值",
        "detail": "以模式冰点以上 2.2 °C 为分界。"
      },
      "3": {
        "name": "冰点阈值",
        "detail": "以模式冰点为单一分界。"
      },
      "4": {
        "name": "宿主模式微物理",
        "detail": "由输入的雪、霰和冰雹与非对流降水之比计算。",
        "status": "需宿主模式驱动"
      },
      "5": {
        "name": "湿球温度",
        "detail": "Wang 等（2019）由大气驱动变量计算湿球温度，并映射到冻相比例。"
      }
    }
  },
  "stomata": {
    "title": "冠层气孔阻力",
    "summary": "调节叶片水汽交换，将蒸腾与光合作用及环境胁迫相联系。",
    "mechanism": "模式分别计算日照叶和阴影叶的气孔阻力。气孔阻力控制水汽从叶片内部向冠层空气传输。",
    "inputs": "吸收的光合有效辐射、湿度、叶温、叶面积和土壤水分胁迫。Ball–Berry 还使用光合速率和 CO₂ 条件。",
    "outputs": "日照叶和阴影叶的气孔阻力。Ball–Berry 还提供碳循环所用的叶片光合速率。",
    "sources": {
      "src/SurfaceEnergyFluxVegetatedMod.F90": "气孔方案调用",
      "src/ResistanceCanopyStomataBallBerryMod.F90": "Ball–Berry 例程",
      "src/ResistanceCanopyStomataJarvisMod.F90": "Jarvis 例程"
    },
    "options": {
      "1": {
        "name": "Ball–Berry",
        "detail": "将气孔导度与光合同化、叶面湿度及 CO₂ 相联系。"
      },
      "2": {
        "name": "Jarvis",
        "detail": "将多个环境响应因子相乘来估算气孔阻力。"
      }
    }
  },
  "rad": {
    "title": "冠层短波辐射",
    "summary": "计算冠层和地表对太阳直射光、散射光的吸收与反射。",
    "mechanism": "双流方案描述植被中的上行和下行辐射通量。冠层空隙决定有多少入射光可穿过冠层而绕过叶片。",
    "inputs": "入射直射光和散射光、太阳角度、冠层结构、植被覆盖比例、叶面积、茎面积和光学特性。",
    "outputs": "冠层和地面短波吸收、反射及直射和散射空隙比例。",
    "sources": {
      "src/CanopyRadiationTwoStreamMod.F90": "冠层双流求解器"
    },
    "options": {
      "1": {
        "name": "冠层几何结构",
        "detail": "用太阳角度和树冠几何结构计算直射空隙，散射空隙采用规定值。"
      },
      "2": {
        "name": "网格双流",
        "detail": "设空隙比例为零，由冠层双流方程计算光传输。"
      },
      "3": {
        "name": "植被覆盖率双流",
        "detail": "直射和散射的空隙比例均取无植被部分的面积比例。"
      }
    }
  },
  "surface-drag": {
    "title": "地表阻力与空气动力交换",
    "summary": "决定动量、热量和水汽在地表与大气间的传输效率。",
    "mechanism": "地表粗糙度和大气层结影响交换。有植被时计算冠层上方交换，裸地采用独立计算。",
    "inputs": "风速、参考高度、地表粗糙度、空气与地表温度以及大气稳定度。",
    "outputs": "用于动量和能量通量计算的空气动力交换系数及阻力。",
    "sources": {
      "src/SurfaceEnergyFluxVegetatedMod.F90": "植被地表方案调用",
      "src/SurfaceEnergyFluxBareGroundMod.F90": "裸地方案调用"
    },
    "options": {
      "1": {
        "name": "Monin–Obukhov 相似理论",
        "detail": "使用近地面层相似函数与稳定度订正。"
      },
      "2": {
        "name": "Chen 等（1997）",
        "detail": "使用早期 Noah 的近地面层交换公式。"
      }
    }
  },
  "sfr": {
    "title": "地表蒸发阻力",
    "summary": "调节裸土蒸发和裸露积雪升华。",
    "mechanism": "近地表土壤干燥层阻碍水汽传输。雪覆盖比例改变裸土阻力的作用面积，所得阻力进入地表能量计算。",
    "inputs": "表层土壤液态水和水力参数、积雪比例与深度。方案 4 使用规定的雪面阻力。",
    "outputs": "对蒸发或升华的地表阻力和地面相对湿度。",
    "sources": {
      "src/ResistanceGroundEvaporationMod.F90": "地面水汽阻力"
    },
    "options": {
      "1": {
        "name": "Sakaguchi 和 Zeng（2009）",
        "detail": "依据干土表层厚度和水汽扩散系数计算阻力。"
      },
      "2": {
        "name": "Sellers（1992）",
        "detail": "将随湿度变化的裸土阻力与固定雪面阻力按面积加权。"
      },
      "3": {
        "name": "修正 Sellers",
        "detail": "调整湿度响应，使湿润土壤的阻力进一步降低。"
      },
      "4": {
        "name": "干土层与雪面导度",
        "detail": "裸土按方案 1 计算，并与规定的雪面阻力转换为导度后按面积加权。"
      }
    }
  },
  "snow-soil-time": {
    "title": "雪土温度的时间积分方案",
    "summary": "设置雪土柱热扩散的上边界及时间积分方法。",
    "mechanism": "地表能量平衡给垂向热求解器提供热通量或地表温度。各层依据垂向温度梯度交换热量。",
    "inputs": "各层温度、热学参数、厚度和上边界能量条件。",
    "outputs": "更新后的层温和表面温度，供能量与相变计算使用。",
    "sources": {
      "src/SoilSnowThermalDiffusionMod.F90": "热扩散边界",
      "src/SurfaceEnergyFluxBareGroundMod.F90": "地表表皮温度"
    },
    "options": {
      "1": {
        "name": "半隐式法，热通量边界",
        "detail": "将地表向下的地中热通量传入热扩散求解器。"
      },
      "2": {
        "name": "全隐式法，温度边界",
        "detail": "使用原版 Noah 方法，将地表温度设为上边界。"
      },
      "3": {
        "name": "半隐式法，考虑积雪的表面温度",
        "detail": "沿用热通量边界，估算表面温度时纳入雪覆盖比例。"
      }
    }
  },
  "lower-thermal-boundary": {
    "title": "热扩散下边界",
    "summary": "决定模式柱底部能否与给定温度的深层交换热量。",
    "mechanism": "深层温度边界改变热扩散方程最底层边界项，热通量随温度梯度而变。",
    "inputs": "模式最底层温度，以及选定方案所需的深层规定温度与深度。",
    "outputs": "雪土温度求解器所需的底部热通量条件。",
    "sources": {
      "src/SoilSnowThermalDiffusionMod.F90": "土壤下边界",
      "src/GlacierThermalDiffusionMod.F90": "冰川下边界"
    },
    "options": {
      "1": {
        "name": "底部热通量为零",
        "detail": "设模式柱底部为绝热边界。"
      },
      "2": {
        "name": "规定深层温度",
        "detail": "使用输入的深层温度与参考深度。"
      }
    }
  },
  "albedo": {
    "title": "雪面反照率",
    "summary": "控制地面积雪反射的太阳辐射比例。",
    "mechanism": "新雪、雪粒性质演变、杂质和入射光谱共同影响短波反射。所得反照率用于地表辐射计算。",
    "inputs": "积雪状态、近期降雪和光照。SNICAR 还使用雪粒光学性质，并可纳入气溶胶。",
    "outputs": "直射和散射条件下的反照率。SNICAR 还输出各雪层的短波吸收。",
    "scope": "交互演示比较 BATS 与 CLASS。SNICAR 的配置和输入要求见目录。",
    "sources": {
      "src/SurfaceAlbedoMod.F90": "地表反照率方案调用",
      "src/SnowRadiationSnicarMod.F90": "SNICAR 雪层辐射"
    },
    "options": {
      "1": {
        "name": "BATS",
        "detail": "由雪龄调节可见光与近红外反射。"
      },
      "2": {
        "name": "CLASS",
        "detail": "使前一时步反照率随时间衰减，并在降雪后更新。"
      },
      "3": {
        "name": "SNICAR",
        "detail": "计算短波光谱在多层积雪中的辐射传输。",
        "status": "需 SNICAR 输入数据"
      }
    }
  },
  "cover": {
    "title": "地面积雪覆盖比例",
    "summary": "由网格平均积雪特征估算地面被雪覆盖的面积比例。",
    "mechanism": "雪深、雪密度和覆盖率之间的关系决定地面裸露面积。尺度感知方案随网格间距调整该关系。",
    "inputs": "雪深、雪水当量，以及随方案而定的地表类型参数或模式网格间距。",
    "outputs": "地面积雪覆盖比例，供反照率、热量传输和水汽阻力计算使用。",
    "sources": {
      "src/EnergyMainMod.F90": "积雪覆盖方案调用",
      "src/SnowCoverGroundNiu07Mod.F90": "Niu–Yang 例程",
      "src/SnowCoverGroundAR25Mod.F90": "尺度感知例程"
    },
    "options": {
      "1": {
        "name": "Niu 和 Yang（2007）",
        "detail": "按植被类型设定雪深和雪密度关系中的参数。"
      },
      "2": {
        "name": "Abolafia-Rosenzweig 等（2025）",
        "detail": "让积雪覆盖参数随网格间距变化。"
      }
    }
  },
  "compaction": {
    "title": "雪层压实",
    "summary": "计算积雪沉降时各层厚度的变化。",
    "mechanism": "雪粒变质和上覆雪荷载使雪层变薄、密度增大。融雪时，相变也可影响压实。",
    "inputs": "层厚、固态雪和液态水质量及雪温。更新方案还需气温和气压。",
    "outputs": "各雪层压实速率和更新后的厚度。",
    "sources": {
      "src/SnowWaterMainMod.F90": "积雪水分方案调用",
      "src/SnowpackCompactionMod.F90": "Anderson 例程",
      "src/SnowpackCompactionAR24Mod.F90": "更新的压实方案"
    },
    "options": {
      "1": {
        "name": "Anderson（1976）",
        "detail": "采用经典的雪粒变质和荷载压实公式。"
      },
      "2": {
        "name": "Abolafia-Rosenzweig 等（2024）",
        "detail": "更新雪荷载压实响应，引入气温关系和随气压变化的上下限。"
      }
    }
  },
  "snow-conductivity": {
    "title": "雪层热导率",
    "summary": "控制热量在各雪层间的传导速率。",
    "mechanism": "所选关系式将雪体密度转换为热导率，或采用固定值。热导率控制气温变化经积雪向下层土壤的传播。",
    "inputs": "各层积雪厚度和质量。",
    "outputs": "雪层热导率，单位 W m⁻¹ K⁻¹。",
    "sources": {
      "src/SnowThermalPropertyMod.F90": "积雪热学性质"
    },
    "options": {
      "1": {
        "name": "Stieglitz / Yen（1965）",
        "detail": "使用雪体密度的二次关系。"
      },
      "2": {
        "name": "Anderson（1976）",
        "detail": "在密度二次关系中加入常数项。"
      },
      "3": {
        "name": "固定热导率",
        "detail": "热导率设为 0.35 W m⁻¹ K⁻¹。"
      },
      "4": {
        "name": "Verseghy（1991）",
        "detail": "采用本方案的常数项与密度二次关系。"
      },
      "5": {
        "name": "Douville / Yen（1981）",
        "detail": "采用雪体密度的幂函数。"
      }
    }
  },
  "soil-water-stress": {
    "title": "根区水分胁迫",
    "summary": "由土壤可利用水量限制气孔导度和蒸腾。",
    "mechanism": "为每个根系层计算水分可利用因子。各层合成得到根区胁迫，并据此分配蒸腾消耗的层间水量。",
    "inputs": "各层液态含水量、根系分布、土壤含水量阈值及基质势参数。",
    "outputs": "分层胁迫因子、根区胁迫和各层蒸腾取水权重。",
    "sources": {
      "src/SoilWaterTranspirationMod.F90": "蒸腾水分胁迫"
    },
    "options": {
      "1": {
        "name": "Noah",
        "detail": "由体积含水量相对于萎蔫点和田间持水量的位置计算。"
      },
      "2": {
        "name": "CLM",
        "detail": "用土壤基质势函数计算水分可利用性。"
      },
      "3": {
        "name": "SSiB",
        "detail": "使用另一种基质势函数。"
      }
    }
  },
  "supercooled-water": {
    "title": "土壤过冷液态水",
    "summary": "确定土壤在低于冰点时仍可保留多少液态水。",
    "mechanism": "土壤温度和持水特性限制冻结量。未冻水上限影响土壤相变、潜热和可移动水分。",
    "inputs": "土壤温度、水和冰含量以及持水参数。",
    "outputs": "土壤冻融计算使用的未冻液态水上限。",
    "sources": {
      "src/SoilSnowWaterPhaseChangeMod.F90": "土壤相变方案调用",
      "src/SoilWaterSupercoolNiu06Mod.F90": "Niu–Yang 例程",
      "src/SoilWaterSupercoolKoren99Mod.F90": "Koren 例程"
    },
    "options": {
      "1": {
        "name": "Niu 和 Yang（2006）",
        "detail": "直接计算过冷水含量。"
      },
      "2": {
        "name": "Koren 等（1999）",
        "detail": "迭代求解过冷液态水关系式。"
      }
    }
  },
  "frozen-permeability": {
    "title": "冻土水力性质",
    "summary": "决定土壤结冰后对水力传导与扩散的削弱程度。",
    "mechanism": "不同方案采用总含水量或液态含水量，并以不同方式表示冰量增大导致的阻水作用，影响入渗、层间水分输移和底部通量。",
    "inputs": "液态水和冰含量、不透水面积比例及饱和水力参数。",
    "outputs": "各土层更新后的水力传导系数和水分扩散系数。",
    "sources": {
      "src/SoilWaterDiffusionRichardsMod.F90": "土壤水分输移方案调用",
      "src/SoilHydraulicPropertyMod.F90": "水力性质方案"
    },
    "options": {
      "1": {
        "name": "线性冰阻",
        "detail": "按可透水面积比例降低水分输移，水分状态采用总含水量。"
      },
      "2": {
        "name": "非线性冰阻",
        "detail": "使用液态含水量和非线性土壤冰阻函数。"
      }
    }
  },
  "soil-properties": {
    "title": "土壤属性来源",
    "summary": "确定水力和热学参数的输入或估算方式。",
    "mechanism": "驱动程序可由土壤质地类别赋值，也可根据观测或制图的土壤组成估算分层属性，还可接收已准备的分层参数。",
    "inputs": "对应方案需要的质地类别、土壤成分百分比或规定参数。",
    "outputs": "模式柱逐层水力与热学参数。",
    "scope": "这些为核心配置选项。输入数据及可用性取决于宿主驱动。",
    "sources": {
      "drivers/hrldas/ConfigVarInTransferMod.F90": "HRLDAS 土壤质地输入",
      "drivers/hrldas/WaterVarInTransferMod.F90": "HRLDAS 水力参数传递",
      "drivers/hrldas/EnergyVarInTransferMod.F90": "HRLDAS 热学参数传递"
    },
    "options": {
      "1": {
        "name": "优势土壤质地",
        "detail": "使用输入的优势质地类别。"
      },
      "2": {
        "name": "分层土壤质地",
        "detail": "使用随深度变化的质地类别。"
      },
      "3": {
        "name": "土壤组成与传递函数",
        "detail": "根据土壤组成调用 OptPedotransfer 估算属性。"
      },
      "4": {
        "name": "直接输入土壤参数",
        "detail": "由驱动程序传入分层参数。"
      }
    }
  },
  "pedotransfer": {
    "title": "土壤传递函数",
    "summary": "从土壤质地及有机质输入推定持水特征。",
    "mechanism": "利用经验关系将土壤组成转化为水力参数，得到储水和植物可利用水分所用的含水量特征。",
    "inputs": "各土层砂粒、黏粒和有机质比例。",
    "outputs": "估算的土壤持水及水力参数。",
    "scope": "适用于满足条件的非城市网格，且 OptSoilProperty = 3。",
    "sources": {
      "drivers/hrldas/WaterVarInTransferMod.F90": "HRLDAS 参数传递"
    },
    "options": {
      "1": {
        "name": "Saxton 和 Rawls（2006）",
        "detail": "根据土壤组成估算液态含水量、储水量和水力传导参数。"
      }
    }
  },
  "run": {
    "title": "地表径流",
    "summary": "将到达地表的液态水分为入渗和地表径流。",
    "mechanism": "方案利用饱和面积、土壤入渗能力或储水容量分布区分产流与入渗，从而影响径流出现的时间与水量。",
    "inputs": "到达地表的降雨和融水、土壤湿度、水力参数，以及部分方案所需的水位或子网格信息。",
    "outputs": "地表径流和入渗。土壤超出蓄水容量形成的溢出也可汇入径流。",
    "scope": "v5.2.1 分别设置地表和地下径流开关。教学演示按相同编号配对。",
    "sources": {
      "src/SoilWaterMainMod.F90": "地表径流方案调用"
    },
    "options": {
      "1": {
        "name": "含地下水的 TOPMODEL",
        "detail": "由随时间演变的地下水状态估计饱和产流面积。"
      },
      "2": {
        "name": "平衡水位 TOPMODEL",
        "detail": "采用平衡水位估计。"
      },
      "3": {
        "name": "Schaake 入渗与径流",
        "detail": "由可用土壤储水量和时步水量输入计算入渗。"
      },
      "4": {
        "name": "BATS",
        "detail": "由深度平均土壤湿度及近地表冻土不透水面积限制入渗。"
      },
      "5": {
        "name": "结合 MMF 的 TOPMODEL",
        "detail": "将 Miguez-Macho–Fan 地下水状态用于地表产流计算。"
      },
      "6": {
        "name": "VIC",
        "detail": "根据子网格储水容量分布计算入渗与径流。"
      },
      "7": {
        "name": "新安江",
        "detail": "用土壤蓄水容量的空间分布曲线划分入流。"
      },
      "8": {
        "name": "动态 VIC",
        "detail": "将子网格储水容量分布与可选的入渗公式结合。"
      }
    }
  },
  "subsurface-runoff": {
    "title": "地下径流与排水",
    "summary": "控制模式土层下方的排水及地下水向径流的补给。",
    "mechanism": "所选下边界可由底层排水、诊断水位或耦合的地下水储量决定出流。出流随地下水文状态演变。",
    "inputs": "分层含水量、底层水力传导系数、土壤冰量和地下水状态，具体取决于方案。",
    "outputs": "地下径流，以及地下水方案中的补给或储量变化。",
    "scope": "NCAR 文档给出的测试组合采用相同的地表与地下方案编号。方案 3、6、7、8 共用底部排水分支。",
    "sources": {
      "src/SoilWaterMainMod.F90": "地下径流方案调用",
      "src/SoilWaterDiffusionRichardsMod.F90": "土壤水分下边界"
    },
    "options": {
      "1": {
        "name": "预报式地下水",
        "detail": "调用显式地下水产流例程。"
      },
      "2": {
        "name": "平衡水位",
        "detail": "由诊断的平衡水位计算地下径流。"
      },
      "3": {
        "name": "自由排水（搭配 Schaake）",
        "detail": "用底层水力传导系数乘以土壤排水坡度参数。"
      },
      "4": {
        "name": "BATS 自由排水",
        "detail": "依据最大冻土不透水面积比例削减底部排水。"
      },
      "5": {
        "name": "Miguez-Macho–Fan 地下水",
        "detail": "调用浅层地下水例程并在土层底部耦合水位。"
      },
      "6": {
        "name": "自由排水（搭配 VIC）",
        "detail": "采用与方案 3 相同的下边界。"
      },
      "7": {
        "name": "自由排水（搭配新安江）",
        "detail": "采用与方案 3 相同的下边界。"
      },
      "8": {
        "name": "自由排水（搭配动态 VIC）",
        "detail": "采用与方案 3 相同的下边界。"
      }
    }
  },
  "dynamic-vic-infiltration": {
    "title": "动态 VIC 入渗公式",
    "summary": "选择动态 VIC 地表产流中入渗能力的演变方式。",
    "mechanism": "不同入渗公式描述水进入未饱和土壤的过程。动态 VIC 在子网格产流和入渗计算中应用所选公式。",
    "inputs": "地表供水、水力传导系数及其他土壤水力参数、湿润状态和累积入渗。",
    "outputs": "有效入渗和超渗地表径流。",
    "scope": "OptRunoffSurface = 8 时启用。",
    "sources": {
      "src/RunoffSurfaceDynamicVicMod.F90": "动态 VIC 方案调用"
    },
    "options": {
      "1": {
        "name": "Philip",
        "detail": "以土壤吸渗率项和重力项表示入渗。"
      },
      "2": {
        "name": "Green–Ampt",
        "detail": "采用湿润锋与毛管水头项。"
      },
      "3": {
        "name": "Smith–Parlange",
        "detail": "使用累积入渗与入渗能力的非线性关系。"
      }
    }
  },
  "tile-drainage": {
    "title": "农田暗管排水",
    "summary": "表示安装农田排水暗管后增加的地下排水。",
    "mechanism": "排水由水位相对于暗管埋深的位置，以及描述土壤水向暗管汇流的关系式决定。",
    "inputs": "暗管排水面积比例、地下水位、暗管布设和土壤水力参数。",
    "outputs": "暗管排水量和土壤储量变化。",
    "scope": "源码在 OptRunoffSurface = 3 时调用暗管排水，两个方案的暗管覆盖阈值不同。",
    "sources": {
      "src/SoilWaterMainMod.F90": "暗管排水方案调用",
      "src/TileDrainageSimpleMod.F90": "简化排水",
      "src/TileDrainageHooghoudtMod.F90": "Hooghoudt 排水"
    },
    "options": {
      "0": {
        "name": "关闭",
        "detail": "关闭暗管排水。"
      },
      "1": {
        "name": "简化排水",
        "detail": "采用与水位相关的简化流量关系。源码要求暗管排水面积比例大于 0.30。"
      },
      "2": {
        "name": "Hooghoudt 排水",
        "detail": "采用等效深度公式。源码要求暗管排水面积比例大于 0.10。"
      }
    }
  },
  "dynamic-vegetation": {
    "title": "植被物候与覆盖",
    "summary": "控制植被状态是否动态演变，并设置网格植被覆盖率。",
    "mechanism": "九种方案结合不同叶面积来源与植被覆盖率的处理方法。动态叶面积响应碳分配和周转，规定型叶面积使用月值表或驱动时间序列。",
    "inputs": "土地覆盖、月值或输入叶面积、输入或最大植被覆盖率，动态方案还需碳循环和气象状态。",
    "outputs": "叶面积、茎面积、植被覆盖率和动态植被分支的启用状态。",
    "scope": "预报式碳循环采用 Ball–Berry 气孔阻力。满足作物类型要求且开启作物方案的网格使用作物分支。",
    "sources": {
      "src/PhenologyMainMod.F90": "物候与植被覆盖率",
      "src/NoahmpMainMod.F90": "动态植被方案调用"
    },
    "options": {
      "1": {
        "name": "查表叶面积，输入覆盖率"
      },
      "2": {
        "name": "动态叶面积，诊断覆盖率"
      },
      "3": {
        "name": "查表叶面积，诊断覆盖率"
      },
      "4": {
        "name": "查表叶面积，年最大覆盖率"
      },
      "5": {
        "name": "动态叶面积，年最大覆盖率"
      },
      "6": {
        "name": "动态叶面积，输入覆盖率"
      },
      "7": {
        "name": "输入叶面积，输入覆盖率"
      },
      "8": {
        "name": "输入叶面积，诊断覆盖率"
      },
      "9": {
        "name": "输入叶面积，年最大覆盖率"
      }
    }
  },
  "crop": {
    "title": "动态作物生长",
    "summary": "在支持的作物网格上计算作物物候、光合与生物量分配。",
    "mechanism": "积温控制作物发育。作物方案依据生长阶段联结光合作用与器官碳分配，并遵循播种和收获日历。",
    "inputs": "作物类型与参数、播种及收获信息、土壤水分、温度和辐射。",
    "outputs": "作物发育阶段、生物量和碳通量，以及作物叶面积和茎面积。",
    "sources": {
      "src/NoahmpMainMod.F90": "作物分支启用",
      "src/BiochemCropMainMod.F90": "作物生物地球化学"
    },
    "options": {
      "0": {
        "name": "关闭",
        "detail": "关闭动态作物模式。"
      },
      "1": {
        "name": "Liu 等的作物模式",
        "detail": "在驱动提供支持的作物类型时启用作物分支。"
      }
    }
  },
  "irrigation-trigger": {
    "title": "灌溉触发",
    "summary": "控制何时允许因根区缺水而启动灌溉。",
    "mechanism": "例程将可利用水量与相对于田间持水量的阈值比较。选定方案可将触发条件限定在生长季，或要求叶面积达到阈值。",
    "inputs": "根区水分、田间持水量和萎蔫阈值、灌溉面积比例、作物日历或叶面积。",
    "outputs": "灌溉开关状态、目标灌水量和事件次数。",
    "sources": {
      "src/IrrigationTriggerMod.F90": "灌溉触发"
    },
    "options": {
      "0": {
        "name": "关闭",
        "detail": "关闭灌溉。"
      },
      "1": {
        "name": "土壤水分亏缺",
        "detail": "允许运用灌溉的网格响应水分亏缺，触发条件独立于日历和叶面积。"
      },
      "2": {
        "name": "作物生长季限制",
        "detail": "灌溉限定在播种到收获之间，并执行配置的停灌期。"
      },
      "3": {
        "name": "叶面积限制",
        "detail": "叶面积达到配置阈值后可灌溉。"
      }
    }
  },
  "irrigation-method": {
    "title": "灌溉供水方式",
    "summary": "决定一次灌溉的水量经何途径进入模式柱。",
    "mechanism": "喷灌在冠层截留前增加近地表供水，微灌将水集中施至较小的土壤区域，漫灌在地面供水。供水途径影响储水和蒸发损失。",
    "inputs": "触发的灌水量、各方式面积比例或规定方式，以及土壤和冠层状态。",
    "outputs": "分配到冠层或土壤的灌溉水量及各方式的通量。",
    "scope": "适用于通过 OptIrrigation 启用灌溉的网格。",
    "sources": {
      "src/IrrigationPrepareMod.F90": "供水方式选择",
      "src/WaterMainMod.F90": "灌溉方案调用"
    },
    "options": {
      "0": {
        "name": "输入各方式比例",
        "detail": "使用网格灌溉方式占比。数据不可用时，初始化例程采用喷灌。"
      },
      "1": {
        "name": "喷灌"
      },
      "2": {
        "name": "微灌或滴灌"
      },
      "3": {
        "name": "地表漫灌"
      }
    }
  },
  "glacier": {
    "title": "冰川冰的处理",
    "summary": "选择冰川模式柱的冰相变处理方法。",
    "mechanism": "冰川求解器模拟表层积雪、冰温和释水。该开关改变冰体融化及其水文贡献的计算。",
    "inputs": "冰和雪的温度及质量、地表能量、降雨和降雪。",
    "outputs": "冰融量、冰川积雪状态和冰川水通量。",
    "scope": "适用于进入冰川模式柱分支的网格。",
    "sources": {
      "src/GlacierPhaseChangeMod.F90": "冰川相变",
      "src/WaterMainGlacierMod.F90": "冰川水量平衡"
    },
    "options": {
      "1": {
        "name": "显式冰相变",
        "detail": "在冰川冰处理中计算融化和再冻结。"
      },
      "2": {
        "name": "原版 Noah 风格的冰处理",
        "detail": "采用参照原版 Noah 模式的备选冰处理。"
      }
    }
  },
  "wetland": {
    "title": "湿地地表水",
    "summary": "表示湿地浅表储水、蒸发和溢出形成的径流。",
    "mechanism": "地表饱和状态调节入渗和产流。地表径流进入湿地水库，蒸发消耗储水，超过储水容量的水形成溢流。",
    "inputs": "表层土壤饱和状态、径流、蒸发需求和湿地储水及饱和参数。",
    "outputs": "湿地储水、蒸发通量及调整后的地表径流。",
    "sources": {
      "src/WetlandWaterZhang22Mod.F90": "湿地储水与蒸发",
      "src/RunoffSurfaceWetlandMod.F90": "湿地产流与入渗",
      "drivers/hrldas/WaterVarInTransferMod.F90": "区域参数"
    },
    "options": {
      "0": {
        "name": "关闭",
        "detail": "关闭湿地模式。"
      },
      "1": {
        "name": "Zhang 等（2022），均一参数",
        "detail": "使用单点或空间均一的湿地参数。"
      },
      "2": {
        "name": "Zhang 等（2022），区域参数",
        "detail": "由驱动程序读取二维湿地属性场。"
      }
    }
  },
  "snicar-grain-shape": {
    "title": "SNICAR 雪粒形状",
    "summary": "表示雪粒形状对散射特性的影响。",
    "mechanism": "颗粒形状影响太阳光的角度再分布及在雪层中的传播距离，改变反射和吸收。",
    "inputs": "雪粒形状、有效半径、雪层状态及光学数据。",
    "outputs": "SNICAR 辐射传输计算需要的分层积雪光学性质。",
    "scope": "OptSnowAlbedo = 3 时启用。耦合运行需要 SNICAR 光学和雪龄数据。",
    "sources": {
      "src/SnowRadiationSnicarMod.F90": "积雪光学计算"
    },
    "options": {
      "1": {
        "name": "球形"
      },
      "2": {
        "name": "旋转椭球"
      },
      "3": {
        "name": "六角板"
      },
      "4": {
        "name": "Koch 雪花"
      }
    }
  },
  "snicar-solver": {
    "title": "SNICAR 辐射传输求解器",
    "summary": "选择计算多层积雪太阳光反射和吸收的双流求解器。",
    "mechanism": "两种求解器均用逐波段的雪粒和气溶胶光学性质计算辐射穿过各雪层界面。两者采用不同的上下行通量组合方法。",
    "inputs": "直射与散射光、雪和杂质光谱性质以及雪层结构。",
    "outputs": "逐波段反射和逐层短波吸收。",
    "scope": "OptSnowAlbedo = 3 时启用。耦合运行需要 SNICAR 光学和雪龄数据。",
    "sources": {
      "src/SnowRadiationSnicarMod.F90": "辐射传输方案调用"
    },
    "options": {
      "1": {
        "name": "Toon 等（1989）双流法",
        "detail": "采用 Flanner 等（2007）所用的方法。"
      },
      "2": {
        "name": "叠加倍增双流法",
        "detail": "使用 Dang 等（2019）的多层叠加倍增方法。"
      }
    }
  },
  "snicar-bands": {
    "title": "SNICAR 光谱分辨率",
    "summary": "选择 SNICAR 内部计算的波长分辨率。",
    "mechanism": "驱动程序按波段数分配光谱数组。SNICAR 使用匹配的查找表，并将逐波段计算合成为 Noah-MP 辐射波段。",
    "inputs": "SNICAR 波段数选项及采用相应波长网格的光学数据。",
    "outputs": "积雪辐射计算所用的 5 或 480 个内部短波波段。",
    "scope": "OptSnowAlbedo = 3 时启用。耦合运行需要 SNICAR 光学和雪龄数据。",
    "sources": {
      "drivers/hrldas/NoahmpIOVarInitMod.F90": "HRLDAS 光谱数组大小",
      "src/SnowInputSnicarMod.F90": "SNICAR 光学输入"
    },
    "options": {
      "1": {
        "name": "5 个波段"
      },
      "2": {
        "name": "480 个波段",
        "detail": "短波光谱按 10 nm 间隔划分。"
      }
    }
  },
  "snicar-spectrum": {
    "title": "SNICAR 入射太阳光谱",
    "summary": "改变入射太阳辐射在内部波段上的能量分配。",
    "mechanism": "查找表按选定的大气廓线加载直射和散射光谱权重。积雪反射取决于入射波长与积雪光学特性的匹配。",
    "inputs": "大气光谱选项及对应的 SNICAR 权重表。",
    "outputs": "各波段的直射与散射通量权重。",
    "scope": "OptSnowAlbedo = 3 时启用。耦合运行需要 SNICAR 光学和雪龄数据。",
    "sources": {
      "src/SnowInputSnicarMod.F90": "SNICAR 输入例程中的太阳光谱"
    },
    "options": {
      "1": {
        "name": "中纬度冬季"
      },
      "2": {
        "name": "中纬度夏季"
      },
      "3": {
        "name": "亚北极冬季"
      },
      "4": {
        "name": "亚北极夏季"
      },
      "5": {
        "name": "格陵兰 Summit 夏季"
      },
      "6": {
        "name": "高山夏季"
      }
    }
  },
  "snicar-ice-optics": {
    "title": "SNICAR 冰粒光学数据",
    "summary": "选择构建积雪光学查找表所用的冰折射率数据。",
    "mechanism": "冰的光学数据改变雪粒在不同波长的散射和吸收效率。",
    "inputs": "冰光学数据选项、雪粒尺寸、入射光谱及查找表。",
    "outputs": "积雪的光谱散射、消光和不对称系数。",
    "scope": "OptSnowAlbedo = 3 时启用。耦合运行需要 SNICAR 光学和雪龄数据。",
    "sources": {
      "src/SnowInputSnicarMod.F90": "冰光学查找表"
    },
    "options": {
      "1": {
        "name": "Warren（1984）"
      },
      "2": {
        "name": "Warren 和 Brandt（2008）"
      },
      "3": {
        "name": "Picard 等（2016）"
      }
    }
  },
  "snicar-dust-optics": {
    "title": "SNICAR 矿物粉尘光学数据",
    "summary": "选择雪中矿物粉尘的参考光学数据。",
    "mechanism": "粉尘组成与粒径影响光谱吸收。光学数据决定各粒径等级的粉尘质量如何改变散射和吸收。",
    "inputs": "粉尘光学数据集、各粒径等级的粉尘质量及光学查找表。",
    "outputs": "粉尘的光谱散射、消光和不对称系数。",
    "scope": "OptSnowAlbedo = 3 时启用。耦合运行需要 SNICAR 光学和雪龄数据。",
    "sources": {
      "src/SnowInputSnicarMod.F90": "粉尘光学查找表"
    },
    "options": {
      "1": {
        "name": "撒哈拉粉尘",
        "detail": "采用 Balkanski 等（2007）的中等赤铁矿含量情形。"
      },
      "2": {
        "name": "圣胡安山脉粉尘",
        "detail": "采用 Skiles 等（2017）的科罗拉多数据。"
      },
      "3": {
        "name": "格陵兰粉尘",
        "detail": "采用 Polashenski 等（2015）的中等吸收率情形。"
      }
    }
  },
  "snicar-black-carbon-mixing": {
    "title": "SNICAR 黑碳混合状态",
    "summary": "改变积雪光学计算中黑碳与冰的组合方式。",
    "mechanism": "黑碳可以作为独立颗粒处理，也可将亲水黑碳视为包裹在冰中。相同质量的黑碳在两种混合状态下的光吸收不同。",
    "inputs": "各雪层黑碳、雪粒半径及光学系数。",
    "outputs": "积雪和黑碳的有效光学性质。",
    "scope": "OptSnowAlbedo = 3 时启用。耦合运行需要 SNICAR 光学和雪龄数据。",
    "sources": {
      "src/SnowRadiationSnicarMod.F90": "黑碳混合分支"
    },
    "options": {
      ".false.": {
        "name": "外混合",
        "detail": "所有黑碳均与雪粒外混合。"
      },
      ".true.": {
        "name": "亲水黑碳内混合",
        "detail": "对亲水黑碳采用内混合处理。"
      }
    }
  },
  "snicar-dust-mixing": {
    "title": "SNICAR 粉尘混合状态",
    "summary": "选择粉尘颗粒与雪粒在光学计算中的混合方式。",
    "mechanism": "将粉尘与冰视作独立颗粒或内混颗粒，会改变含尘积雪的光学性质估算。",
    "inputs": "逐层粉尘浓度、积雪性质及粉尘光学数据。",
    "outputs": "粉尘和积雪的有效光学性质。",
    "scope": "OptSnowAlbedo = 3 时启用。耦合运行需要 SNICAR 光学和雪龄数据。",
    "sources": {
      "src/SnowRadiationSnicarMod.F90": "粉尘混合分支"
    },
    "options": {
      ".false.": {
        "name": "粉尘外混合",
        "detail": "分别处理粉尘颗粒与雪粒。"
      },
      ".true.": {
        "name": "粉尘内混合",
        "detail": "在积雪光学计算中采用粉尘内混合。"
      }
    }
  },
  "snicar-aerosol-effect": {
    "title": "SNICAR 气溶胶光学效应",
    "summary": "控制沉降杂质是否参与积雪辐射传输。",
    "mechanism": "启用后，辐射传输使用各雪层的气溶胶浓度。杂质吸收会改变积雪反射和太阳光吸收的深度。",
    "inputs": "各雪层黑碳、矿物粉尘及启用时的有机碳浓度。",
    "outputs": "气溶胶对雪层光学性质和短波吸收的贡献。",
    "scope": "OptSnowAlbedo = 3 时启用。耦合运行需要 SNICAR 光学和雪龄数据。",
    "sources": {
      "src/SnowRadiationSnicarMod.F90": "气溶胶光学开关",
      "src/SnowAerosolSnicarMod.F90": "积雪气溶胶质量平衡"
    },
    "options": {
      ".false.": {
        "name": "关闭气溶胶光学效应"
      },
      ".true.": {
        "name": "启用气溶胶光学效应"
      }
    }
  },
  "snicar-organic-carbon": {
    "title": "SNICAR 雪中有机碳",
    "summary": "选择有机碳是否参与积雪光学计算。",
    "mechanism": "气溶胶光学和有机碳开关开启后，模式纳入亲水和疏水有机碳的光学贡献。",
    "inputs": "各雪层有机碳浓度及对应的光学系数。",
    "outputs": "有机碳对积雪短波散射和吸收的贡献。",
    "scope": "OptSnowAlbedo = 3 时启用。耦合运行需要 SNICAR 光学和雪龄数据。 有机碳光学计算还需启用气溶胶光学开关。",
    "sources": {
      "src/SnowRadiationSnicarMod.F90": "有机碳开关"
    },
    "options": {
      ".false.": {
        "name": "关闭有机碳光学效应"
      },
      ".true.": {
        "name": "启用有机碳光学效应"
      }
    }
  },
  "snicar-aerosol-forcing": {
    "title": "SNICAR 气溶胶沉降输入",
    "summary": "选择积雪气溶胶收支所需沉降通量的来源。",
    "mechanism": "驱动程序提供网格化沉降通量或参数表规定值。这些通量将颗粒输入积雪，颗粒可随雪层间输移和融雪水迁移。",
    "inputs": "选定数据源中的黑碳、有机碳和矿物粉尘沉降。",
    "outputs": "传入 SNICAR 积雪质量平衡的沉降通量。",
    "scope": "OptSnowAlbedo = 3 时启用。耦合运行需要 SNICAR 光学和雪龄数据。 沉降数据的可用性取决于所选宿主驱动。",
    "sources": {
      "drivers/hrldas/ForcingVarInTransferMod.F90": "HRLDAS 沉降驱动传递",
      "src/SnowAerosolSnicarMod.F90": "积雪气溶胶收支"
    },
    "options": {
      ".false.": {
        "name": "外部网格驱动",
        "detail": "使用驱动程序提供的沉降数据数组。"
      },
      ".true.": {
        "name": "参数表规定值",
        "detail": "采用参数表指定的沉降值。"
      }
    }
  },
  "atmospheric-forcing": {
    "title": "地表大气驱动",
    "summary": "将气象输入转化为陆面模式柱所用的变量。",
    "mechanism": "由近地面气象条件推算空气密度和水汽压，将入射短波按可见光和近红外波段及直射和散射分量划分，并由大尺度和对流降水分量估算网格中的降水面积。",
    "inputs": "气温、气压、湿度、风、太阳几何、辐射和降水。",
    "outputs": "参考高度空气性质、直射和散射辐射的光谱分量及降水面积比例。",
    "sources": {
      "src/AtmosForcingMod.F90": "大气驱动"
    }
  },
  "precipitation-heat": {
    "title": "雨雪携带的热量",
    "summary": "落到地面的雨雪可以加热或冷却所接触的表面。",
    "mechanism": "显热交换取决于降水与接收表面的温差。有植被时，对冠层截留、冠层下地面和裸地分别计算热量输送。",
    "inputs": "降雨和降雪率、冠层截留与穿透，以及空气、冠层和地面温度。",
    "outputs": "降水向冠层、冠层下地面和裸地输送的热量。",
    "sources": {
      "src/PrecipitationHeatAdvectMod.F90": "陆面降水热输送",
      "src/PrecipitationHeatAdvectGlacierMod.F90": "冰川降水热输送"
    }
  },
  "canopy-interception": {
    "title": "冠层雨雪截留",
    "summary": "植被暂时储存降水，改变雨雪到达地面的时间。",
    "mechanism": "叶面积和茎面积决定截留容量。液态水和截留雪存于不同储库。部分降水直接穿过冠层，滴落和雪卸载则将截留质量释放到地面。",
    "inputs": "冠层上方的雨和雪、叶面积与茎面积、植被覆盖率和初始冠层储水。",
    "outputs": "截留、滴落、雪卸载、穿透降水和冠层湿润程度。",
    "sources": {
      "src/CanopyWaterInterceptMod.F90": "冠层截留"
    }
  },
  "canopy-water-phase": {
    "title": "冠层储水与相变",
    "summary": "冠层截留的水可蒸发、升华、冻结或融化。",
    "mechanism": "冠层水量更新使用能量平衡给出的质量交换通量。融化和冻结由冠层温度控制，并受可用冰和液态水量限制。凝结与霜沉积可增加冠层水量。",
    "inputs": "截留液态水和冰、冠层湿润比例、冠层温度和潜热通量。",
    "outputs": "更新的冠层冰和液态水、水汽通量及湿润比例。",
    "sources": {
      "src/CanopyHydrologyMod.F90": "冠层水量平衡",
      "src/SurfaceEnergyFluxVegetatedMod.F90": "植被地表能量通量"
    }
  },
  "canopy-snow-burial": {
    "title": "积雪掩埋植被",
    "summary": "积雪覆盖茎叶会减少暴露的植被面积。",
    "mechanism": "物候例程由雪深和冠层高度估算掩埋比例，降低冠层计算中的有效叶面积和茎面积，使积雪影响截留与地表交换。",
    "inputs": "雪深、冠层高度、叶面积指数和茎面积指数。",
    "outputs": "冠层被雪掩埋的比例，以及有效暴露的叶面积和茎面积。",
    "sources": {
      "src/PhenologyMainMod.F90": "物候与积雪掩埋"
    }
  },
  "ground-optical-properties": {
    "title": "地面反射与长波发射率",
    "summary": "积雪、土壤与其他地表的太阳光反射和热辐射发射性质不同。",
    "mechanism": "地面短波计算按雪覆盖比例组合有雪和无雪地面的反射。表层水分影响裸土反射。长波发射率例程计算植被和地面的发射性质。",
    "inputs": "地面类型、光学参数、水分、雪覆盖比例、雪反照率和植被面积。",
    "outputs": "按照明方式与波段划分的地面反照率，以及植被、地面和综合地表发射率。",
    "sources": {
      "src/GroundAlbedoMod.F90": "地面反照率",
      "src/SurfaceEmissivityMod.F90": "地表发射率"
    }
  },
  "surface-shortwave-budget": {
    "title": "短波吸收与反射",
    "summary": "追踪入射太阳光在叶片、地面和积雪间的分配。",
    "mechanism": "入射直射和散射辐射与地表光学计算给出的比例相乘。日照叶与阴影叶吸收的辐射用于光合作用。启用 SNICAR 时还计算各雪层的太阳光吸收。",
    "inputs": "各波段直射和散射辐照度、反照率、冠层吸收与植被覆盖率。",
    "outputs": "反射短波、植被和地面吸收的辐射以及光合有效辐射。",
    "sources": {
      "src/SurfaceRadiationMod.F90": "地表辐射",
      "src/SurfaceAlbedoMod.F90": "地表反照率方案调用",
      "src/SnowRadiationSnicarMod.F90": "积雪辐射传输"
    }
  },
  "surface-energy-balance": {
    "title": "冠层与地面能量平衡",
    "summary": "求解各地表温度及显热、潜热和动量交换。",
    "mechanism": "联立求解有植被面积上的叶片和冠层下地面温度及通量。裸地面积另行求解。能量例程按植被覆盖率组合通量。",
    "inputs": "辐射、降水携带的热量、各交换阻力、大气及地下状态和植被覆盖率。",
    "outputs": "冠层和地面温度、净长波辐射、显热、潜热、入地热通量和风应力。",
    "sources": {
      "src/SurfaceEnergyFluxVegetatedMod.F90": "植被地表求解器",
      "src/SurfaceEnergyFluxBareGroundMod.F90": "裸地求解器",
      "src/EnergyMainMod.F90": "网格通量合成"
    }
  },
  "surface-roughness": {
    "title": "地表粗糙度与冠层交换几何",
    "summary": "冠层高度和地面粗糙度影响与空气间的湍流交换。",
    "mechanism": "模式由冠层覆盖与地表类型设定动量粗糙度和零平面位移高度。冠层内部计算叶片、冠层空气与冠层下地面的交换阻力。",
    "inputs": "冠层几何、暴露的植被面积、地面类型、积雪比例和风。",
    "outputs": "粗糙度长度、位移高度、空气动力阻力和叶片边界层阻力。",
    "sources": {
      "src/GroundRoughnessPropertyMod.F90": "地面粗糙度",
      "src/ResistanceLeafToGroundMod.F90": "冠层内交换阻力"
    }
  },
  "snow-accumulation": {
    "title": "地面积雪累积",
    "summary": "到达地面的降雪增加雪深和雪水当量。",
    "mechanism": "穿过冠层到达地面的雪增加表层质量与厚度。浅雪用整体状态描述，雪深达到阈值后新建显式雪层。",
    "inputs": "到达地面的降雪、新雪密度、原有积雪状态与气温。",
    "outputs": "雪深、雪水当量、雪层几何、冰质量与初始层温。",
    "sources": {
      "src/SnowfallBelowCanopyMod.F90": "冠层下方降雪",
      "src/SnowWaterMainMod.F90": "积雪水分更新"
    }
  },
  "snow-melt-refreeze": {
    "title": "融雪与再冻结",
    "summary": "热量使雪融化，较冷的雪层可让液态水再冻结。",
    "mechanism": "相变计算采用冰点附近可用的能量，并受冰或液态水储量限制。多层积雪中更新受影响雪层的相态和温度。极浅雪融水可直接形成地表积水。",
    "inputs": "雪层温度、热容量、冰与液态水质量及雪深。",
    "outputs": "融雪、再冻结、更新的冰与液态水储量和浅雪融水。",
    "sources": {
      "src/SoilSnowWaterPhaseChangeMod.F90": "积雪相变",
      "src/GlacierPhaseChangeMod.F90": "冰川冰上积雪"
    }
  },
  "snow-liquid-water": {
    "title": "液态水在雪层中的下渗",
    "summary": "落在雪上的雨和融水可暂存雪层或从底部排出。",
    "mechanism": "雪层可保留一定量液态水。超过持水容量的液态水受相邻雪层有效孔隙及冰含量约束向下移动。积雪底部出流进入地表水计算。",
    "inputs": "落在雪上的雨、各雪层液态水与冰、融水及层厚。",
    "outputs": "雪层液态水储量、垂向水通量和积雪底部出流。",
    "sources": {
      "src/SnowpackHydrologyMod.F90": "积雪水文学",
      "src/WaterMainMod.F90": "水量收支耦合"
    }
  },
  "snow-layer-adjustment": {
    "title": "雪层合并与拆分",
    "summary": "雪盖增厚或变薄时雪层数量与厚度随之调整。",
    "mechanism": "过薄或冰量过少的雪层可与相邻层合并，厚层可拆分。雪层重划分时重新分配质量和热量。极浅雪塌缩释放的液态水可形成地表积水。",
    "inputs": "雪层数、层厚、冰与液态水质量和层温。",
    "outputs": "调整后的雪层和浅雪形成的地表积水。",
    "sources": {
      "src/SnowLayerCombineMod.F90": "雪层合并",
      "src/SnowLayerDivideMod.F90": "雪层拆分",
      "src/SnowLayerWaterComboMod.F90": "合并层的质量与热量"
    }
  },
  "snow-grain-aging": {
    "title": "雪粒老化与更新",
    "summary": "雪粒生长、再冻结和新雪掺混会改变积雪光学性质。",
    "mechanism": "SNICAR 更新有效雪粒半径。干雪生长取决于温度、垂向温度梯度和雪密度，液态水影响湿雪生长，新雪和再冻结改变粒径组合。",
    "inputs": "层温、密度、液态水、近期降雪、再冻结和雪龄查找表。",
    "outputs": "新雪粒半径和更新后的各层有效雪粒半径。",
    "scope": "适用于雪反照率选择 SNICAR 的计算。",
    "sources": {
      "src/SnowAgingSnicarMod.F90": "雪粒老化",
      "src/SnowFreshRadiusMod.F90": "新雪粒半径"
    }
  },
  "snow-aerosol-transport": {
    "title": "雪中气溶胶沉降与输移",
    "summary": "黑碳、有机碳和粉尘会改变雪对太阳光的吸收。",
    "mechanism": "大气沉降将颗粒加入最上层积雪。部分颗粒可随融水下移，比例因颗粒种类而异。所得浓度用于 SNICAR 辐射计算。",
    "inputs": "各类颗粒沉降、层内冰和液态水质量、向下水通量及清除参数。",
    "outputs": "各雪层内气溶胶颗粒质量和浓度。",
    "scope": "启用 SNICAR 时使用，沉降项需气溶胶沉降驱动数据。",
    "sources": {
      "src/SnowAerosolSnicarMod.F90": "积雪气溶胶平衡",
      "src/SnowInputSnicarMod.F90": "辐射计算的积雪气溶胶输入"
    }
  },
  "soil-snow-heat": {
    "title": "积雪与土壤的储热和热传导",
    "summary": "各层物质组成决定温度变化向柱体内部传播的速率。",
    "mechanism": "各层组成决定体积热容量和热导率。热量沿离散的雪土柱垂向扩散，柱底热交换受选定的下边界条件控制。",
    "inputs": "各层温度和厚度、雪密度、土壤组成、土壤水和冰及热学边界条件。",
    "outputs": "各层热容量和热导率、更新的温度及底部热交换。",
    "sources": {
      "src/GroundThermalPropertyMod.F90": "热学性质",
      "src/SoilSnowTemperatureMainMod.F90": "温度更新",
      "src/SoilSnowThermalDiffusionMod.F90": "热扩散"
    }
  },
  "soil-snow-phase-change": {
    "title": "土壤冻结与融化",
    "summary": "土壤升温或降温时，水与冰的相互转化伴随潜热交换。",
    "mechanism": "各层冻结和融化受能量与水量限制。过冷水方案允许一部分液态水在冰点以下保留。计算得到的冰量分布用于土壤水力计算。",
    "inputs": "土层温度、热容量、冰和液态水含量及过冷水上限。",
    "outputs": "更新后的土壤温度、冰量和液态含水量。",
    "sources": {
      "src/SoilSnowWaterPhaseChangeMod.F90": "土壤相变"
    }
  },
  "soil-liquid-water": {
    "title": "土壤水分垂向再分配",
    "summary": "水在各土层间移动，并通过下边界排出。",
    "mechanism": "基于 Richards 方程，使用水力传导系数、水分扩散系数和各层水分梯度计算通量。入渗、蒸发、根系吸水和底部排水改变储量，超过局地储水容量的水可转入未饱和的相邻层。",
    "inputs": "各层水分和冰量、质地相关水力参数、入渗、蒸发、根系吸水和下边界。",
    "outputs": "更新后的液态和总含水量、饱和溢出及土柱底部排水。",
    "sources": {
      "src/SoilWaterDiffusionRichardsMod.F90": "Richards 方程通量",
      "src/SoilMoistureSolverMod.F90": "土壤水分求解器"
    }
  },
  "evapotranspiration-budget": {
    "title": "蒸散发分量",
    "summary": "区分与大气交换的水汽来源。",
    "mechanism": "水量更新将潜热换算为水通量，汇总冠层水汽交换、植物蒸腾与土壤或雪的净交换。升华、凝结和霜沉积计入相应的地表水或冰量收支。",
    "inputs": "潜热通量、各相态的相变潜热、冠层液态水和冰、土壤水及雪覆盖。",
    "outputs": "冠层蒸发、蒸腾、地面净蒸发或升华及总水汽通量。",
    "sources": {
      "src/WaterMainMod.F90": "水汽与水通量合成",
      "src/CanopyHydrologyMod.F90": "冠层水文学"
    }
  },
  "groundwater-recharge": {
    "title": "地下水补给、水位和含水层储量",
    "summary": "将土柱底部排水与地下储水相联系。",
    "mechanism": "启用地下水后，相对于水位计算补给与排泄。适用方案可计算向上交换或侧向地下水交换。土壤与含水层储量变化计入柱体水量平衡。",
    "inputs": "分层土壤状态、初始地下水埋深、补给量和地下水方案参数。侧向交换可能需要宿主模式提供变量。",
    "outputs": "地下水位、地下水储量或交换及进入地下径流的排泄量。",
    "scope": "可用通量取决于地下径流方案及宿主模式配置。",
    "sources": {
      "src/GroundWaterTopModelMod.F90": "地下水平衡",
      "src/ShallowWaterTableMmfMod.F90": "浅层水位动态",
      "src/WaterTableEquilibriumMod.F90": "水位平衡"
    }
  },
  "column-budget": {
    "title": "模式柱水量与能量收支",
    "summary": "追踪大气、冠层、积雪和土壤之间的水热输移。",
    "mechanism": "到达地表的降雨及积雪底部出流进入地面水量计算。土壤水分时步更新入渗、蒸发和径流。模式依据净输入和净损失核对储量变化，并检查能量通量闭合。",
    "inputs": "气象驱动、冠层、积雪、土壤和地下水之间的通量，以及初始储量。",
    "outputs": "更新的储量、地表通量和水量与能量平衡残差。",
    "sources": {
      "src/NoahmpMainMod.F90": "陆面柱体耦合",
      "src/WaterMainMod.F90": "水量更新",
      "src/BalanceErrorCheckMod.F90": "收支检查"
    }
  },
  "leaf-photosynthesis": {
    "title": "叶片光合作用与冠层碳吸收",
    "summary": "日照叶和阴影叶在不同光照条件下同化碳。",
    "mechanism": "采用 Ball–Berry 方案时，叶片同化取决于光照、CO₂、叶温和水分胁迫。最强的生化限制决定同化速率，并与气孔导度相联系。日照叶与阴影叶的速率进入碳循环计算。",
    "inputs": "吸收的光合有效辐射、大气 CO₂、冠层温度和水分胁迫。",
    "outputs": "日照叶和阴影叶的光合同化速率及相应气孔阻力。",
    "scope": "Ball–Berry 提供动态碳循环所需的叶片同化速率。",
    "sources": {
      "src/ResistanceCanopyStomataBallBerryMod.F90": "Ball–Berry 光合作用",
      "src/SurfaceEnergyFluxVegetatedMod.F90": "冠层交换与叶片光照"
    }
  },
  "natural-vegetation-carbon": {
    "title": "天然植被碳循环与呼吸",
    "summary": "通过光合吸收为植被生长和土壤碳输入提供来源。",
    "mechanism": "启用动态植被时，碳模块使用冠层交换计算的光合同化。扣除呼吸后，碳分配到各植物器官。凋落物和微生物呼吸改变土壤碳库。",
    "inputs": "冠层光合作用、植物生物量、植被类型、土壤温湿度和物候状态。",
    "outputs": "总初级生产力、净初级生产力、植物和土壤呼吸、碳库和生态系统净交换。",
    "scope": "适用于启用动态植被计算的情形。",
    "sources": {
      "src/BiochemNatureVegMainMod.F90": "天然植被生物地球化学",
      "src/CarbonFluxNatureVegMod.F90": "碳分配与呼吸"
    }
  },
  "crop-development-carbon": {
    "title": "作物生长阶段与籽粒碳",
    "summary": "将作物发育与温度及同化碳的分配联系起来。",
    "mechanism": "日历设定播种和收获时间窗，生长度日累积参与决定发育阶段。作物碳计算使用能量模块给出的光合作用，在作物接近成熟时改变碳分配。",
    "inputs": "作物类型与参数、温度历史、土壤水分胁迫和光合作用。",
    "outputs": "作物发育阶段、叶面积、茎面积或生物量、籽粒质量和碳通量。",
    "scope": "需启用作物模式并提供适用的作物输入。",
    "sources": {
      "src/CropGrowDegreeDayMod.F90": "生长度日",
      "src/BiochemCropMainMod.F90": "作物生物地球化学",
      "src/CarbonFluxCropMod.F90": "作物碳分配"
    }
  },
  "glacier-energy-water": {
    "title": "冰川表面的积雪与冰",
    "summary": "独立的冰川模式柱耦合积雪、冰体、能量交换和融水。",
    "mechanism": "冰川分支计算积雪和冰体的辐射、温度扩散及相变。冰川积雪水文过程使水穿过雪层。水量更新综合雨雪输入和所选的冰体处理。",
    "inputs": "大气驱动、积雪与冰的温度和质量、地表光学性质及冰川处理设置。",
    "outputs": "地表热通量、雪冰状态、融化、升华及冰川水通量。",
    "scope": "适用于陆面模式的冰川分支。",
    "sources": {
      "src/NoahmpMainGlacierMod.F90": "冰川模式柱",
      "src/GlacierPhaseChangeMod.F90": "冰川相变",
      "src/WaterMainGlacierMod.F90": "冰川水量更新"
    }
  },
  "lake-surface": {
    "title": "湖泊表面与储水",
    "summary": "在符合条件的网格上使用简化的湖泊处理。",
    "mechanism": "湖泊网格具有指定的热学参数和粗糙度。储水随进水和水汽损失更新，储量达到阈值后，来水形成地表径流。",
    "inputs": "湖泊地表类型、来水、蒸发及湖泊储水参数。",
    "outputs": "湖泊储水、地表径流和表面热量及水汽交换。",
    "sources": {
      "src/GroundThermalPropertyMod.F90": "湖泊热学性质",
      "src/GroundRoughnessPropertyMod.F90": "湖面粗糙度",
      "src/WaterMainMod.F90": "湖泊水量平衡"
    }
  },
  "wrf-urban-exchange": {
    "title": "城市地表与 WRF 耦合",
    "summary": "城市表面性质改变陆面交换。WRF 还可纳入城市冠层和建筑过程。",
    "mechanism": "城市标志调整核心地表处理，包括不透水比例。WRF 驱动可调用单层城市冠层模式、建筑效应参数化方案，或耦合建筑能量模式的建筑效应参数化。",
    "inputs": "城市面积比例及类别、大气驱动和 WRF 设置 sf_urban_physics。",
    "outputs": "城市地表能量通量，以及多层方案中城市冠层各变量的交换倾向。",
    "scope": "城市冠层与建筑过程需要 WRF 宿主模块。",
    "sources": {
      "drivers/wrf/NoahmpUrbanDriverMainMod.F90": "WRF 城市驱动",
      "drivers/wrf/NoahmpDriverMainMod.F90": "WRF 陆面模式柱驱动",
      "src/SoilWaterMainMod.F90": "核心城市土壤水分处理"
    }
  }
};

export function processTitle(entry: ProcessEntry, language: "en" | "zh") {
  return language === "zh" ? translations[entry.id]?.title ?? entry.title : entry.title;
}

export function localizeProcess(entry: ProcessEntry, language: "en" | "zh"): ProcessEntry {
  const translation = language === "zh" ? translations[entry.id] : undefined;
  if (!translation) return entry;
  const { sources, options, ...details } = translation;
  return {
    ...entry,
    ...details,
    sources: entry.sources.map(source => ({ ...source, label: sources[source.path] ?? source.label })),
    options: entry.options?.map(option => ({ ...option, ...options?.[option.value] })),
  };
}
