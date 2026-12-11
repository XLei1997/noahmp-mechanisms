import { differenceFromBaseline } from "./cross-event";
import type { CrossEventResult } from "./cross-event";
import { runSchemes } from "./schemes";
import type { RunId } from "./schemes";

type MechanismEvidence = {
  scheme: RunId;
  surfacePartitionDeltaMm: number | null;
  storageOverflowDeltaMm: number | null;
  subsurfaceDeltaMm: number | null;
  peakRainMmh: number | null;
};

export function mechanismEvidence(event: CrossEventResult): MechanismEvidence[] {
  const baseline = event.rows[0];
  return event.rows.map((row, index) => ({
    scheme: row.scheme,
    surfacePartitionDeltaMm: index === 0 ? null : differenceFromBaseline(row.surfacePartitionMm, baseline.surfacePartitionMm),
    storageOverflowDeltaMm: index === 0 ? null : differenceFromBaseline(row.storageOverflowMm, baseline.storageOverflowMm),
    subsurfaceDeltaMm: index === 0 ? null : differenceFromBaseline(row.subsurfaceMm, baseline.subsurfaceMm),
    peakRainMmh: row.peakRainMmh !== null && Number.isFinite(row.peakRainMmh) ? row.peakRainMmh : null,
  }));
}

export function schemeMechanism(id: RunId): string {
  const { partition, drainage } = runSchemes[id];
  if (id === "RUN5") {
    return partition + " The teaching aquifer receives soil recharge and produces depth-dependent discharge."
      + " A closed boundary sets lateral exchange to zero. With a neighboring head prescribed, exchange varies with the head difference."
      + " The reported fluxes are at the column scale, before regional channel routing.";
  }
  return partition + " " + drainage;
}

export const mechanismNotes: readonly string[] = [
  "Surface partitioning, storage overflow and subsurface drainage account for the modeled runoff difference from the baseline. They interact through changing soil and groundwater storage. Isolating the influence of an individual process requires controlled sensitivity runs.",
  "Subsurface runoff can draw on water already stored in the soil or aquifer. The reported rainfall rate comes from each scheme’s own first positive peak runoff step, which can fall in a dry interval.",
  "Each event uses the same rainfall window for all schemes. Station and imported runs end with the record. Uniform-rainfall runs include the drainage period.",
];
