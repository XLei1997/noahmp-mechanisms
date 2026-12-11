import { rainStats } from "./rainfall";
import type { RainEvent } from "./rainfall";
import { drainHours, runoffStep, simulateRunoff } from "./runoff";
import type { Conditions, RunFrame } from "./runoff";
import type { RunId } from "./schemes";

export type CrossEventCase = {
  id: string;
  label: string;
  forcing: RainEvent | null;
};

export type CrossEventMetrics = {
  scheme: RunId;
  totalRunoffMm: number | null;
  peakRunoffMmh: number | null;
  peakElapsedHours: number | null;
  surfacePartitionMm: number | null;
  storageOverflowMm: number | null;
  subsurfaceMm: number | null;
  peakRainMmh: number | null;
  deltaTotalRunoffMm: number | null;
  deltaPeakRunoffMmh: number | null;
  deltaPeakHours: number | null;
};

export type CrossEventResult = {
  input: CrossEventCase;
  durationHours: number;
  rainfallMm: number;
  stepMinutes: number;
  rows: CrossEventMetrics[];
};

export type CrossEventBatch = {
  baseline: RunId;
  comparisons: RunId[];
  conditions: Conditions;
  events: CrossEventResult[];
};

function finite(value: number) {
  return Number.isFinite(value) ? value : null;
}

function summarize(scheme: RunId, frames: readonly RunFrame[]) {
  const totals = frames.at(-1)?.totals;
  let peakRunoffMmh = frames.length > 1 ? 0 : null;
  let peakElapsedHours: number | null = null;
  let peakRainMmh: number | null = null;
  // Frame zero describes initial conditions. Later frames mark interval ends.
  for (let index = 1; index < frames.length; index++) {
    const frame = frames[index];
    const rate = finite(frame.surface + frame.subsurface);
    if (rate === null) {
      peakRunoffMmh = null;
      peakElapsedHours = null;
      peakRainMmh = null;
      break;
    }
    // Retain the earliest interval end when positive peak rates tie.
    if (peakRunoffMmh !== null && rate > peakRunoffMmh) {
      peakRunoffMmh = rate;
      peakElapsedHours = finite(frame.time);
      peakRainMmh = finite(frame.rain);
    }
  }
  return {
    scheme,
    totalRunoffMm: totals ? finite(totals.surface + totals.subsurface) : null,
    peakRunoffMmh,
    peakElapsedHours,
    surfacePartitionMm: totals ? finite(totals.partitionRunoff) : null,
    storageOverflowMm: totals ? finite(totals.storageOverflow) : null,
    subsurfaceMm: totals ? finite(totals.subsurface) : null,
    peakRainMmh,
  };
}

export function differenceFromBaseline(value: number | null, baseline: number | null) {
  return value === null || baseline === null ? null : finite(value - baseline);
}

export function runCrossEvent(
  cases: readonly CrossEventCase[],
  baseline: RunId,
  comparisons: readonly RunId[],
  conditions: Conditions,
): CrossEventBatch {
  const schemes = [baseline, ...comparisons];
  const events = cases.map(input => {
    const forcing = input.forcing ?? undefined;
    const rain = forcing ? rainStats(forcing) : null;
    const summaries = schemes.map(scheme => summarize(scheme, simulateRunoff(conditions, scheme, forcing)));
    const reference = summaries[0];
    return {
      input,
      durationHours: rain?.end ?? conditions.duration + drainHours,
      rainfallMm: rain?.total ?? conditions.rain * conditions.duration,
      stepMinutes: runoffStep(forcing) * 60,
      rows: summaries.map((row, index) => ({
        ...row,
        deltaTotalRunoffMm: index === 0 ? null : differenceFromBaseline(row.totalRunoffMm, reference.totalRunoffMm),
        deltaPeakRunoffMmh: index === 0 ? null : differenceFromBaseline(row.peakRunoffMmh, reference.peakRunoffMmh),
        deltaPeakHours: index === 0 ? null : differenceFromBaseline(row.peakElapsedHours, reference.peakElapsedHours),
      })),
    };
  });
  return { baseline, comparisons: [...comparisons], conditions: { ...conditions }, events };
}
