export const manualUrl = "https://www2.mmm.ucar.edu/wrf/users/physics/phys_refs/LAND_SURFACE/noah_mp_tech_note.pdf";
export const paperUrl = "https://gmd.copernicus.org/articles/16/5131/2023/";
export const repositoryUrl = "https://github.com/NCAR/noahmp";
export const schemeOptions = [
  { id: "RUN1", name: "TOPMODEL + 地下水", short: "SIMGM", family: "地下水位与饱和面积", code: "RunoffSurfaceTopModelGrdMod · GroundWaterTopModelMod",
    input: "土壤补给与含水层储量", partition: "用预报水位估计饱和面积，分配地表来水", drainage: "含水层向外排泄，水位随补给与排泄更新",
    formula: "Qₛ ≈ P × fₛₐₜ(z)，含水层储量随补给 − 排泄更新",
    question: "把前期土壤调湿，观察地下水补给和停雨后的排泄如何变化。" },
  { id: "RUN2", name: "TOPMODEL 平衡水位", short: "SIMTOP", family: "土壤状态诊断水位", code: "RunoffSurfaceTopModelEquiMod · RunoffSubSurfaceEquiWaterTableMod",
    input: "各层土壤水分与饱和亏缺", partition: "由土壤状态诊断平衡水位，再估计饱和产流面积", drainage: "地下径流随诊断水位改变",
    formula: "z = f(土壤水状态)，fₛₐₜ ∝ exp(−a z)，Qₛ ≈ P × fₛₐₜ",
    question: "与 RUN1 使用同一场雨。观察诊断水位与独立含水层储量对雨后排泄的影响。" },
  { id: "RUN3", name: "Schaake96 超渗", short: "Schaake96", family: "地表供水与入渗能力", code: "RunoffSurfaceFreeDrainMod · RunoffSubSurfaceDrainageMod",
    input: "本步地表来水与土壤剩余可蓄水量", partition: "估计本步可入渗量，超过它的来水形成地表径流", drainage: "土柱底部在重力作用下自由排水",
    formula: "先估计可入渗水深 I = P × C / (P + C)，C 为本步有效可蓄水量。其余来水分配给地表产流",
    question: "保持初始湿润度，增大雨强，观察地表来水与入渗如何分配。" },
  { id: "RUN4", name: "BATS", short: "BATS", family: "湿润度的幂律闭合", code: "RunoffSurfaceBatsMod · RunoffSubSurfaceDrainageMod",
    input: "约 2 m 土层的深度加权相对湿润度", partition: "用湿润度的四次方估计产流面积，再分配来水", drainage: "土柱底部自由排水",
    formula: "fₛₐₜ ≈ w̄⁴，Qₛ ≈ P × fₛₐₜ",
    question: "保持雨量不变，把土壤从偏干调到偏湿，观察产流面积的非线性变化。" },
  { id: "RUN5", name: "TOPMODEL + MMF", short: "MMF", family: "水位、河床交换与侧向地下水", code: "RunoffSurfaceTopModelMmfMod · ShallowWaterTableMmfMod · GroundWaterMmfMod",
    input: "水位、河床边界与相邻网格水头", partition: "按水位估计地表饱和面积并分配来水", drainage: "启用驱动时，地下水可在网格间交换并向河道排泄",
    formula: "地表分配取决于水位。侧向通量方向由水头差决定",
    question: "切换相邻含水层的水头，观察同一场雨之外的侧向净交换如何进入收支。" },
  { id: "RUN6", name: "VIC 可变入渗容量", short: "VIC", family: "网格内蓄水容量异质性", code: "RunoffSurfaceVicMod · RunoffSubSurfaceDrainageMod",
    input: "浅层含水量、最大持水量与容量分布", partition: "同一网格内，容量小的区块先达到饱和，继续来水形成径流", drainage: "土柱底部自由排水",
    formula: "用容量分布积分分割本步来水。浅层越湿，达到容量上限的面积通常越大",
    question: "慢慢拖动时间，观察随浅层充水扩张的产流面积。" },
  { id: "RUN7", name: "新安江", short: "Xinanjiang", family: "张力水与自由水分配", code: "RunoffSurfaceXinAnJiangMod · RunoffSubSurfaceDrainageMod",
    input: "由浅层含水量和田间持水量诊断的张力水与自由水", partition: "用张力水容量分布确定透水区产流，再用自由水分布确定地表份额", drainage: "本配对采用土柱底部自由排水",
    formula: "地表产流 ∝ 透水区产流 × 自由水分配比例",
    question: "提高前期湿润度，比较越过田间持水量后，地表径流分配如何变化。" },
  { id: "RUN8", name: "动态 VIC", short: "Dynamic VIC", family: "饱和超量与入渗超量", code: "RunoffSurfaceDynamicVicMod · SoilWaterInfilPhilipMod",
    input: "浅层储水、容量分布与随时间变化的入渗能力", partition: "同时考虑蓄满和超渗，教学情景采用 Philip 型入渗能力", drainage: "土柱底部自由排水",
    formula: "Qₛ = Q饱和超量 + Q入渗超量。Philip 型入渗能力随湿润过程变化",
    question: "由干土出发增大雨强，对照入渗能力衰减与饱和超量的作用。" },
] as const;
export type RunId = typeof schemeOptions[number]["id"];
export const runSchemes = Object.fromEntries(schemeOptions.map(scheme => [scheme.id, scheme])) as Record<RunId, typeof schemeOptions[number]>;
