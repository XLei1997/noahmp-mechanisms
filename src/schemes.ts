export const manualUrl = "https://www2.mmm.ucar.edu/wrf/users/physics/phys_refs/LAND_SURFACE/noah_mp_tech_note.pdf";
export const paperUrl = "https://gmd.copernicus.org/articles/16/5131/2023/";
export const repositoryUrl = "https://github.com/NCAR/noahmp";
export const schemeOptions = [
  { id: "RUN1", name: "TOPMODEL + groundwater", short: "SIMGM", family: "Water table and saturated area", code: "RunoffSurfaceTopModelGrdMod · GroundWaterTopModelMod",
    input: "Soil recharge and aquifer storage", partition: "Estimate the saturated area from the prognostic water table and route that share of surface input to runoff.", drainage: "Aquifer recharge and discharge change storage and water-table depth.",
    formula: "Qₛ ≈ P × fₛₐₜ(z). Aquifer storage changes by recharge minus discharge.",
    question: "Increase initial soil wetness and observe how recharge and post-storm drainage respond." },
  { id: "RUN2", name: "TOPMODEL equilibrium water table", short: "SIMTOP", family: "Water table diagnosed from soil moisture", code: "RunoffSurfaceTopModelEquiMod · RunoffSubSurfaceEquiWaterTableMod",
    input: "Layer soil moisture and deficits to saturation", partition: "Diagnose the equilibrium water table from soil moisture, then estimate the saturated area that generates runoff.", drainage: "Subsurface runoff varies with the diagnosed water-table depth.",
    formula: "z = f(soil moisture), fₛₐₜ ∝ exp(−a z), and Qₛ ≈ P × fₛₐₜ.",
    question: "Compare post-storm drainage with RUN1 under the same rainfall." },
  { id: "RUN3", name: "Schaake (1996)", short: "Schaake96", family: "Surface input and infiltration capacity", code: "RunoffSurfaceFreeDrainMod · RunoffSubSurfaceDrainageMod",
    input: "Surface water supply and available soil storage during the time step", partition: "Estimate infiltration for the step. The remaining incoming water generates surface runoff.", drainage: "Gravity drives free drainage through the bottom of the soil column.",
    formula: "Infiltration depth I = P × C / (P + C), where C is the effective available storage for the step.",
    question: "Hold initial soil wetness fixed and raise the rainfall intensity to see how the partition changes." },
  { id: "RUN4", name: "BATS", short: "BATS", family: "Power-law response to soil wetness", code: "RunoffSurfaceBatsMod · RunoffSubSurfaceDrainageMod",
    input: "Depth-weighted relative wetness over approximately 2 m of soil", partition: "Use the fourth power of relative wetness to estimate the saturated area, then partition surface input.", drainage: "Free drainage through the bottom of the soil column.",
    formula: "fₛₐₜ ≈ w̄⁴ and Qₛ ≈ P × fₛₐₜ.",
    question: "Keep the rainfall fixed and move from dry to wet soil to see the nonlinear change in runoff area." },
  { id: "RUN5", name: "TOPMODEL + MMF", short: "MMF", family: "Water table, channel exchange and lateral groundwater flow", code: "RunoffSurfaceTopModelMmfMod · ShallowWaterTableMmfMod · GroundWaterMmfMod",
    input: "Water table, riverbed boundary and hydraulic head in adjacent cells", partition: "Estimate the saturated portion of the surface from the water table and partition the incoming water.", drainage: "With the full driver enabled, groundwater can move between cells and discharge to a channel.",
    formula: "Water-table depth controls surface partitioning. The hydraulic-head difference sets the direction of lateral exchange.",
    question: "Change the neighboring hydraulic head to see where lateral exchange enters the water balance." },
  { id: "RUN6", name: "Variable Infiltration Capacity", short: "VIC", family: "Variation in storage capacity within a grid cell", code: "RunoffSurfaceVicMod · RunoffSubSurfaceDrainageMod",
    input: "Shallow-layer moisture, maximum storage and the distribution of storage capacity", partition: "Low-capacity areas saturate first and generate runoff from additional supply.", drainage: "Free drainage through the bottom of the soil column.",
    formula: "Integrate over the capacity distribution to partition incoming water. Wetter shallow soil generally expands the saturated fraction.",
    question: "Scrub through the storm and follow the contributing area as the shallow soil wets up." },
  { id: "RUN7", name: "Xinanjiang", short: "Xinanjiang", family: "Tension water and free water", code: "RunoffSurfaceXinAnJiangMod · RunoffSubSurfaceDrainageMod",
    input: "Tension and free-water stores inferred from shallow soil moisture and field capacity", partition: "The tension-water storage distribution controls runoff generation in permeable areas. Free-water storage then sets the surface share.", drainage: "This pairing uses free drainage through the bottom of the soil column.",
    formula: "Surface runoff is proportional to runoff from the permeable area times the free-water partition fraction.",
    question: "Raise initial soil wetness and observe the partition once the teaching threshold for field capacity is crossed." },
  { id: "RUN8", name: "Dynamic VIC", short: "Dynamic VIC", family: "Saturation excess and infiltration excess", code: "RunoffSurfaceDynamicVicMod · SoilWaterInfilPhilipMod",
    input: "Shallow soil storage, capacity distribution and time-varying infiltration capacity", partition: "Represent both saturation excess and infiltration excess using a Philip-type infiltration capacity in the demo.", drainage: "Free drainage through the bottom of the soil column.",
    formula: "This scheme's surface partition is the sum of saturation excess and infiltration excess. Philip-type infiltration capacity changes as the soil wets.",
    question: "Begin with dry soil and raise rainfall intensity to see both surface-runoff pathways." },
] as const;
export type RunId = typeof schemeOptions[number]["id"];
export const runSchemes = Object.fromEntries(schemeOptions.map(scheme => [scheme.id, scheme])) as Record<RunId, typeof schemeOptions[number]>;
