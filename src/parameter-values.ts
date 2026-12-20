import { simulateRunoff, surfaceDefaults } from "./runoff";
import type { Conditions, SurfaceParameter } from "./runoff";
import type { RainInput } from "./rainfall";
import type { RunId } from "./schemes";
import { upstreamFile } from "./model-baseline";

export type ParameterKey = "conductivity" | SurfaceParameter;
type Label = [string, string];
type Spec = {
  name: Label; unit: string; bounds: [number, number, number];
  effect: Label; source: Label; link: string;
  examples: { label: Label; value: number }[];
};

export const parameterByScheme: Record<RunId,SurfaceParameter> = {
  RUN1:"saturatedMax", RUN2:"saturatedMax", RUN3:"storageScale", RUN4:"wetnessPower",
  RUN5:"saturatedMax", RUN6:"vicShape", RUN7:"freeWaterPower", RUN8:"dynamicVicShape",
};
const soilTable = (line: number) => upstreamFile("parameters/NoahmpTable.TBL")+"#L786-L"+line;
const soils: Label[] = [["Sandy loam","砂壤土"],["Loam","壤土"],["Clay","黏土"]];
// Three entries in the STAS (not STAS-RUC) table, soil classes 3, 6, 12.
// Only the indicated scalar is substituted. No other soil properties change.
const choices = (values:number[]) => soils.map((label,i)=>({label,value:values[i]}));
const dimensionlessExamples = choices([.09,.18,.30]);
export const parameters: Record<ParameterKey,Spec> = {
  conductivity:{
    name:["Saturated conductivity (Ksat)","饱和导水率 Ksat"],unit:"mm/h",bounds:[2,36,.01],
    effect:["Changes water transfer between layers and bottom drainage. In RUN3 and RUN8 it also enters infiltration capacity.",
      "改变层间水分传输和底层排水。RUN3 和 RUN8 还用它计算入渗能力。"],
    source:["The replay sets Ksat for the whole column. These SATDK examples use the STAS table, converted from m/s to mm/h and rounded to two decimals.",
      "原值取自演示设置，全柱共用。示例取自 STAS 土壤表的 SATDK，由 m/s 换算至 mm/h，保留两位小数。"],
    link:soilTable(821), examples:choices([5.23e-6,3.38e-6,9.74e-7].map(v=>Number((v*3_600_000).toFixed(2)))),
  },
  saturatedMax:{
    name:["Maximum saturated fraction","最大饱和面积占比"],unit:"",bounds:[.05,1,.01],
    effect:["At the same water-table depth, a larger maximum assigns a larger share of rainfall to direct runoff.",
      "地下水位埋深相同时，最大占比越大，直接分给地表径流的雨量越多。"],
    source:["The teaching value is 0.72. The reference table gives FSATMX = 0.38. The driver can override this value.",
      "教学设定为 0.72。参考表中 FSATMX 为 0.38，驱动程序可另行赋值。"],
    link:upstreamFile("parameters/NoahmpTable.TBL")+"#L430",
    examples:[{label:["Reference FSATMX","参考表 FSATMX"],value:.38}],
  },
  storageScale:{
    name:["Schaake storage scale","Schaake 蓄水尺度"],unit:"mm",bounds:[50,350,5],
    effect:["Increasing this scale reduces the share of unused storage made available for infiltration in one step.",
      "该尺度增大时，每个时步可用于入渗的空余蓄水容量占比下降。"],
    source:["175 mm is specific to this teaching formula. The upstream scheme derives its infiltration coefficient from conductivity and reference factors.",
      "175 mm 是教学公式中的设定。源码中的入渗系数由导水率和参考系数推算。"],
    link:upstreamFile("drivers/hrldas/WaterVarInTransferMod.F90")+"#L278-L280", examples:[],
  },
  wetnessPower:{
    name:["BATS wetness exponent","BATS 相对湿度指数"],unit:"",bounds:[1,8,.1],
    effect:["For partially saturated soil, a larger exponent gives a smaller contributing area at the same wetness.",
      "土壤未饱和时，相对湿度相同，指数越大，估算的产流面积占比越小。"],
    source:["BATS uses a fixed power of 4 in the source. Changing it here tests the equation itself.",
      "BATS 源码将指数固定为 4。此处调整指数用于检验公式形式的影响。"],
    link:upstreamFile("src/RunoffSurfaceBatsMod.F90")+"#L56", examples:[],
  },
  vicShape:{
    name:["VIC capacity shape","VIC 容量分布形状参数"],unit:"",bounds:[.01,1,.01],
    effect:["At the same shallow wetness a larger shape factor increases the fraction already saturated.",
      "浅层相对湿度相同时，形状参数越大，已饱和的面积占比越高。"],
    source:["The replay uses 0.45. Examples use the soil-dependent BVIC column in the STAS table.",
      "教学设定为 0.45，示例取自 STAS 表中随土壤类型变化的 BVIC。"],
    link:soilTable(829),examples:dimensionlessExamples,
  },
  freeWaterPower:{
    name:["Xinanjiang free-water exponent","新安江自由水分配指数"],unit:"",bounds:[.01,3,.01],
    effect:["Above the teaching field-capacity threshold, the exponent controls how free water contributes to surface runoff.",
      "超过演示设定的田间持水量阈值后，该指数调节自由水对地表产流的贡献。"],
    source:["The replay uses 1.4. Examples use XXAJ from the STAS table in the simplified partition.",
      "教学设定为 1.4，示例将 STAS 表中的 XXAJ 代入简化分配公式。"],
    link:soilTable(835),examples:dimensionlessExamples,
  },
  dynamicVicShape:{
    name:["Dynamic VIC capacity shape","动态 VIC 容量分布形状参数"],unit:"",bounds:[.01,1,.01],
    effect:["Changes the split between saturated and unsaturated areas, affecting both runoff pathways.",
      "改变饱和区和未饱和区的面积分配，进而影响蓄满和超渗两条产流路径。"],
    source:["The replay uses 0.4. Examples use BDVIC from the STAS table. Dynamic VIC in Noah-MP also solves for subgrid infiltration.",
      "教学设定为 0.4，示例取自 STAS 表的 BDVIC。Noah-MP 动态 VIC 还求解次网格入渗过程。"],
    link:soilTable(837),examples:dimensionlessExamples,
  },
};

// Full-window quantities follow the replay and cross-event metric definitions.
export function measure(id:RunId, conditions:Conditions, rain?:RainInput, parameter?:ParameterKey, value?:number, thetaSat?:number) {
  const frames = parameter === "conductivity" && value !== undefined
    ? simulateRunoff({...conditions,conductivity:value},id,rain,undefined,thetaSat)
    : simulateRunoff(conditions,id,rain,parameter && parameter !== "conductivity" && value !== undefined ? {parameter,value} : undefined,thetaSat);
  const totals = frames[frames.length-1].totals;
  let peak=0;
  for (const f of frames) peak=Math.max(peak,f.surface+f.subsurface);
  return {total:totals.surface+totals.subsurface, surface:totals.surface, subsurface:totals.subsurface,
    partition:totals.partitionRunoff, overflow:totals.storageOverflow, peak};
}

export function referenceValue(param:ParameterKey, conditions:Conditions) {
  return param==="conductivity" ? conditions.conductivity : surfaceDefaults[param];
}

export const metrics:Record<keyof ReturnType<typeof measure>,Label> = {
  total:["Total runoff","总径流深"], surface:["Surface runoff","地表径流深"], subsurface:["Subsurface runoff","地下径流深"],
  partition:["Runoff from partitioning","方案分配产流量"], overflow:["Storage overflow","蓄水溢流量"], peak:["Peak runoff rate","产流峰值"],
};
export type ParameterMetric = keyof typeof metrics;
