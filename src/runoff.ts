import type { RunId } from "./schemes";
import type { RainInput } from "./rainfall";

export type Boundary = "closed" | "higher" | "lower";
export type Conditions = {
  rain: number;
  duration: number;
  wetness: number;
  conductivity: number;
  boundary: Boundary;
};

export const scenarios = [
  { name: "Moderate storm", rain: 30, duration: 3, wetness: 58, conductivity: 14 },
  { name: "Dry soil", rain: 42, duration: 1.5, wetness: 30, conductivity: 10 },
  { name: "Wet soil", rain: 16, duration: 5, wetness: 85, conductivity: 18 },
  { name: "Heavy storm", rain: 60, duration: 2, wetness: 65, conductivity: 10 },
] as const;

export const timeStep = 0.05;
export const drainHours = 5;
// Scheme-specific teaching parameters. Overrides are local to one simulation.
export const surfaceDefaults = Object.freeze({
  saturatedMax: .72, storageScale: 175, wetnessPower: 4,
  vicShape: .45, freeWaterPower: 1.4, dynamicVicShape: .4,
});
export type SurfaceParameter = keyof typeof surfaceDefaults;
export type SurfaceValues = Readonly<Record<SurfaceParameter | "soilCapacity" | "topCapacity", number>>;
export type SurfaceChange = { parameter: SurfaceParameter; value: number };
const layerThicknessMm = [100, 300, 600, 1000];
const clip = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const fraction = (value: number) => clip(value, 0, 1);

type VicCurve = { unfilled: number; maxSurficialCapacity: number; remaining: number };

// These are the actual terms of the teaching calculation. Runoff and storage
// are depths (mm), capacity is a rate (mm/h), and water-table depth is in m.
export type PartitionTrace = { runoff: number } & (
  | { id: "RUN1" | "RUN2" | "RUN5"; area: number; effectiveDepth: number; aquifer: number | null }
  | { id: "RUN3"; area: null; potentialStorage: number; available: number; capacity: number }
  | { id: "RUN4"; area: number }
  | ({ id: "RUN6"; area: number } & VicCurve)
  | { id: "RUN7"; area: null; fieldCapacity: number; tension: number; free: number; saturatedGeneration: number; freeWaterFraction: number }
  | ({ id: "RUN8"; area: number; susceptibleInput: number; saturated: number; excess: number; capacity: number } & VicCurve)
);

export type RunTrace = {
  step: number;           // h
  wettingHours: number;   // time with positive input before this step
  conductivity: number;  // mm/h
  initialWetness: number;
  topWetness: number;     // surface layer at the start, fraction of saturation
  parameters: SurfaceValues;
  partition: PartitionTrace;
  baseflow: {
    // After vertical transfers and before discharge. Stores and fluxes in mm.
    bottomWater: number;
    bottomCapacity: number;
    bottomWetness: number;
    drainageDemand: number | null; // RUN2 withdraws from the whole profile instead
    recharge: number;
    adjacentDepth: number | null; // m, only for RUN5 with an open boundary
    lateral: number;              // positive into the aquifer
    available: number;            // water in the store used for discharge
    demand: number;               // potential discharge before limiting by store
  };
  // All terms below are millimetres over this step, before conversion to rates.
  input: number;
  desiredInfiltration: number;
  topSpace: number;
  secondSpace: number;
  transferLimit: number;
  immediateTransfer: number;
  acceptance: number;
  overflow: number;
  infiltrated: number;
  runoff: number;
  subsurface: number;
};

export type RunFrame = {
  trace: RunTrace | null; // The initial state has no preceding calculation.
  time: number;
  rain: number;
  infiltration: number;
  surface: number;
  subsurface: number;
  recharge: number;
  lateral: number;
  area: number | null;
  depth: number | null;
  water: number[];
  partitionRunoff: number;
  storageOverflow: number;
  saturationExcess: number | null;
  infiltrationExcess: number | null;
  effectiveInfiltration: number | null;
  drivers: { wetness: number; shallowWetness: number; depth: number | null };
  totals: {
    rain: number;
    surface: number;
    subsurface: number;
    infiltration: number;
    lateral: number;
    storage: number;
    residual: number;
    partitionRunoff: number;
    storageOverflow: number;
    saturationExcess: number;
    infiltrationExcess: number;
    recharge: number;
    lateralIn: number;
    lateralOut: number;
  };
};

function vicPartition(input: number, wetness: number, capacity: number, shape: number) {
  const unfilled = capacity * (1 - wetness);
  const maxSurficialCapacity = capacity * (1 + shape);
  const remaining = Math.max(0, (1 - wetness) ** (1 / (1 + shape)) - input / maxSurficialCapacity);
  const saturated = clip(input - unfilled + capacity * remaining ** (1 + shape), 0, input);
  return { unfilled, maxSurficialCapacity, remaining, saturated };
}

export function surfacePartition(
  id: RunId,
  input: number,
  relativeWater: number,
  shallowWetness: number,
  depth: number | null,
  aquifer: number,
  time: number,
  ksat: number,
  initialWetness: number,
  step: number,
  parameters: SurfaceValues,
): PartitionTrace {
  switch (id) {
    case "RUN1":
    case "RUN2":
    case "RUN5": {
      const effectiveDepth = id === "RUN5" ? Math.max(0, depth! - 2) : depth!;
      const area = fraction(parameters.saturatedMax * Math.exp(-0.85 * effectiveDepth));
      return { id, runoff: input * area, area, effectiveDepth, aquifer: id === "RUN2" ? null : aquifer };
    }
    case "RUN3": {
      const potentialStorage = parameters.soilCapacity * (1 - relativeWater);
      const available = potentialStorage * -Math.expm1(-ksat * step / parameters.storageScale);
      const infiltrated = input + available > 0 ? input * available / (input + available) : 0;
      return { id, runoff: input - infiltrated, area: null, potentialStorage, available, capacity: available / step };
    }
    case "RUN4": {
      const area = fraction(Math.max(0.01, relativeWater) ** parameters.wetnessPower);
      return { id, runoff: input * area, area };
    }
    case "RUN6": {
      const shape = parameters.vicShape;
      const area = 1 - (1 - shallowWetness) ** (shape / (1 + shape));
      const { unfilled, maxSurficialCapacity, remaining, saturated } = vicPartition(input, shallowWetness, parameters.topCapacity, shape);
      return { id, runoff: saturated, area, unfilled, maxSurficialCapacity, remaining };
    }
    case "RUN7": {
      const fieldCapacity = 0.57;
      const tension = fraction(shallowWetness / fieldCapacity);
      const free = fraction((shallowWetness - fieldCapacity) / (1 - fieldCapacity));
      const saturatedGeneration = tension < 0.5
        ? Math.sqrt(0.5 * tension)
        : 1 - Math.sqrt(0.5 * (1 - tension));
      const freeWaterFraction = 1 - (1 - free) ** parameters.freeWaterPower;
      return { id, runoff: input * saturatedGeneration * freeWaterFraction, area: null,
        fieldCapacity, tension, free, saturatedGeneration, freeWaterFraction };
    }
    case "RUN8": {
      const shape = parameters.dynamicVicShape;
      const area = 1 - (1 - shallowWetness) ** (shape / (1 + shape));
      // Philip-shaped teaching limit. The full model integrates the subgrid closure.
      const capacity = 0.62 * ksat + 0.55 * ksat * Math.sqrt(1 - initialWetness) / Math.sqrt(time + 0.08);
      const susceptibleInput = input * (1 - area);
      const excess = Math.max(0, susceptibleInput - capacity * step);
      const curve = vicPartition(input - excess, shallowWetness, parameters.topCapacity, shape);
      return { id, runoff: curve.saturated + excess, area, ...curve, susceptibleInput, excess, capacity };
    }
  }
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export function runoffStep(forcing?: RainInput) {
  if (!forcing) return timeStep;
  return forcing.intervalMinutes / (60 * Math.ceil(forcing.intervalMinutes / (timeStep * 60)));
}

export function simulateRunoff(conditions: Conditions, id: RunId, forcing?: RainInput, change?: SurfaceChange, thetaSat = 0.42): RunFrame[] {
  if (!Number.isFinite(thetaSat) || thetaSat < 0.3 || thetaSat > 0.6) {
    throw new RangeError("Teaching saturated water content must be between 0.3 and 0.6 m³/m³");
  }
  if (change && (!Number.isFinite(change.value) || change.value <= 0 || (change.parameter === "saturatedMax" && change.value > 1))) {
    throw new RangeError("Invalid teaching parameter");
  }
  // A single volumetric saturation (m³/m³) applies to all four layers.
  // Relative wetness stays fixed, so absolute initial soil water varies with capacity.
  const storageLimits = layerThicknessMm.map(thickness => thickness * thetaSat);
  const soilCapacity = sum(storageLimits);
  const topCapacity = storageLimits[0] + storageLimits[1];
  const parameters: SurfaceValues = {
    ...surfaceDefaults, ...(change && { [change.parameter]: change.value }), soilCapacity, topCapacity,
  };
  const step = runoffStep(forcing);
  const substeps = forcing ? Math.ceil(forcing.intervalMinutes / (timeStep * 60)) : 1;
  const wetness = conditions.wetness / 100;
  const water = storageLimits.map(capacity => wetness * capacity);
  const holdsAquifer = id === "RUN1" || id === "RUN5";
  let aquifer = holdsAquifer ? 65 + wetness * 105 : 0;
  const initialStorage = sum(water) + aquifer;
  const totals: RunFrame["totals"] = {
    rain: 0, surface: 0, subsurface: 0, infiltration: 0, lateral: 0, storage: 0, residual: 0,
    partitionRunoff: 0, storageOverflow: 0, saturationExcess: 0, infiltrationExcess: 0, recharge: 0, lateralIn: 0, lateralOut: 0,
  };
  function waterTable() {
    if (id === "RUN1") return Math.max(1.5, 3.8 - aquifer / 82);
    if (id === "RUN5") return Math.max(0.45, 3.9 - aquifer / 84);
    if (id === "RUN2") return 0.35 + 3.75 * (1 - fraction(sum(water) / soilCapacity)) ** 1.25;
    return null;
  }
  const driversAtStart = () => ({
    wetness: fraction(sum(water) / soilCapacity),
    shallowWetness: fraction((water[0] + water[1]) / topCapacity),
    depth: waterTable(),
  });
  const snapshot = (time: number, partition: PartitionTrace, drivers: RunFrame["drivers"], trace: RunTrace | null): RunFrame => ({
    time, drivers, trace,
    subsurface: trace ? trace.subsurface / step : 0,
    recharge: trace ? trace.baseflow.recharge / step : 0,
    lateral: trace ? trace.baseflow.lateral / step : 0,
    rain: trace ? trace.input / step : 0,
    surface: trace ? trace.runoff / step : 0,
    infiltration: trace ? trace.infiltrated / step : 0,
    area: partition.area, depth: waterTable(), water: water.map((value, index) => fraction(value / storageLimits[index])),
    partitionRunoff: partition.runoff / step,
    storageOverflow: trace ? trace.overflow / step : 0,
    saturationExcess: partition.id === "RUN8" ? partition.saturated / step : null,
    infiltrationExcess: partition.id === "RUN8" ? partition.excess / step : null,
    effectiveInfiltration: partition.id === "RUN3" || partition.id === "RUN8" ? partition.capacity : null,
    totals: { ...totals },
  });
  const initialDrivers = driversAtStart();
  const initialPartition = surfacePartition(id, 0, wetness, wetness, initialDrivers.depth, aquifer, 0, conditions.conductivity, wetness, step, parameters);
  const frames: RunFrame[] = [snapshot(0, initialPartition, initialDrivers, null)];
  const numSteps = forcing ? forcing.amounts.length * substeps : Math.round((conditions.duration + drainHours) / step);
  let wettingHours = 0;
  for (let index = 1; index <= numSteps; index++) {
    const start = (index - 1) * step;
    const input = forcing
      ? forcing.amounts[Math.floor((index - 1) / substeps)] / substeps
      : conditions.rain * clip(conditions.duration - start, 0, step);
    const drivers = driversAtStart();
    const depth = drivers.depth;
    const ksat = conditions.conductivity;
    const partition = surfacePartition(id, input, drivers.wetness, drivers.shallowWetness, depth, aquifer, wettingHours, ksat, wetness, step, parameters);
    const desiredInfiltration = input - partition.runoff;
    const topWetness = fraction(water[0] / storageLimits[0]);
    const topSpace = storageLimits[0] - water[0];
    const secondSpace = storageLimits[1] - water[1];
    const transferLimit = ksat * step * topWetness ** 3 * 1.3;
    const immediateTransfer = Math.min(transferLimit, secondSpace);
    const acceptance = topSpace + immediateTransfer;
    const infiltrated = clip(desiredInfiltration, 0, acceptance);
    const overflow = Math.max(0, desiredInfiltration - infiltrated);
    const runoff = input - infiltrated;
    water[0] += infiltrated;

    for (let layer = 0; layer < water.length - 1; layer++) {
      const donorWetness = fraction(water[layer] / storageLimits[layer]);
      const transfer = clip(ksat * step * donorWetness ** 3 * (1.3 - layer * 0.19), 0, Math.min(water[layer], storageLimits[layer + 1] - water[layer + 1]));
      water[layer] -= transfer;
      water[layer + 1] += transfer;
    }
    const bottom = water.length - 1;
    const bottomWater = water[bottom], bottomCapacity = storageLimits[bottom];
    const bottomWetness = fraction(bottomWater / bottomCapacity);
    const drainageDemand = id === "RUN2" ? null : ksat * step * bottomWetness ** 4.6;
    const freeDrainage = Math.min(bottomWater, drainageDemand ?? 0);
    let demand: number;
    let available: number;
    let adjacentDepth: number | null = null;
    let subsurface = 0;
    let recharge = 0;
    let lateral = 0;
    if (holdsAquifer) {
      recharge = freeDrainage;
      water[bottom] -= recharge;
      aquifer += recharge;
      if (id === "RUN5" && conditions.boundary !== "closed") {
        adjacentDepth = conditions.boundary === "higher" ? 0.8 : 4.1;
        lateral = Math.max(-aquifer, 1.8 * (depth! - adjacentDepth) * step);
        aquifer += lateral;
      }
      const discharge = id === "RUN1"
        ? 3.5 * Math.exp(-0.72 * depth!)
        : 0.7 + 1.9 * Math.max(0, 2.9 - depth!);
      available = aquifer;
      demand = discharge * step;
      subsurface = Math.min(available, demand);
      aquifer -= subsurface;
    } else if (id === "RUN2") {
      available = sum(water);
      demand = 3.5 * Math.exp(-0.72 * depth!) * step;
      let remaining = demand;
      for (let layer = bottom; layer >= 0; layer--) {
        const withdrawal = Math.min(water[layer], remaining);
        water[layer] -= withdrawal;
        remaining -= withdrawal;
        subsurface += withdrawal;
      }
    } else {
      available = bottomWater;
      demand = drainageDemand!;
      water[bottom] -= freeDrainage;
      subsurface = freeDrainage;
    }
    const trace: RunTrace = {
      step, wettingHours, conductivity: ksat, initialWetness: wetness, topWetness, parameters, partition,
      input, desiredInfiltration, topSpace, secondSpace, transferLimit, immediateTransfer, acceptance,
      overflow, infiltrated, runoff, subsurface,
      baseflow: { bottomWater, bottomCapacity, bottomWetness, drainageDemand, recharge, adjacentDepth, lateral, available, demand },
    };
    if (input > 0) wettingHours += step;
    totals.rain += input;
    totals.surface += runoff;
    totals.subsurface += subsurface;
    totals.infiltration += infiltrated;
    totals.lateral += lateral;
    totals.partitionRunoff += partition.runoff;
    totals.storageOverflow += overflow;
    if (partition.id === "RUN8") {
      totals.saturationExcess += partition.saturated;
      totals.infiltrationExcess += partition.excess;
    }
    totals.recharge += recharge;
    totals.lateralIn += Math.max(0, lateral);
    totals.lateralOut += Math.max(0, -lateral);
    totals.storage = sum(water) + aquifer - initialStorage;
    totals.residual = totals.rain + totals.lateral - totals.surface - totals.subsurface - totals.storage;
    frames.push(snapshot(index * step, partition, drivers, trace));
  }
  return frames;
}
