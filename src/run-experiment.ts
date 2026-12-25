import { observedEvents } from "./observed-events";
import type { RainEvent } from "./rainfall";
import { drainHours, runoffStep } from "./runoff";
import type { Conditions } from "./runoff";
import { runSchemes } from "./schemes";
import type { RunId } from "./schemes";

export const runMetrics = ["Total runoff", "Surface runoff", "Subsurface runoff", "Infiltration", "Storage change"] as const;
export type RunMetric = typeof runMetrics[number];

export type RunExperiment = {
  baseline: RunId;
  comparisons: RunId[];
  forcing: RainEvent | null;
  conditions: Conditions;
  time: number;
  metric: RunMetric;
  cumulative: boolean;
  difference: boolean;
  calculation?: 1 | 2 | 3;
};

const prefix = "#experiment=";
const version = 1;
const maxMinutes = 7 * 24 * 60;
const maxDate = 8_640_000_000_000_000;
// This accommodates 10,080 JSON numbers even at full floating-point precision.
const maxEncodedLength = 360_000;

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finiteBetween(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function schemeId(value: unknown): value is RunId {
  return typeof value === "string" && Object.hasOwn(runSchemes, value);
}

function metricId(value: unknown): value is RunMetric {
  return runMetrics.some(metric => metric === value);
}

function readConditions(data: unknown): Conditions | null {
  if (!record(data)) return null;
  const { rain, duration, wetness, conductivity, boundary } = data;
  if (!finiteBetween(rain, 1, 70) || !Number.isInteger(rain)
    || !finiteBetween(duration, .5, 6) || !Number.isInteger(duration * 4)
    || !finiteBetween(wetness, 15, 96) || !Number.isInteger(wetness)
    || !finiteBetween(conductivity, 4, 36) || !Number.isInteger(conductivity)
    || (boundary !== "closed" && boundary !== "higher" && boundary !== "lower")) return null;
  return { rain, duration, wetness, conductivity, boundary };
}

// A null value denotes uniform rainfall. Undefined means an invalid event.
function readForcing(data: unknown): RainEvent | null | undefined {
  if (data === null) return null;
  if (typeof data === "string") return observedEvents.find(event => event.id === data);
  if (!record(data)) return undefined;
  const { title, start, intervalMinutes, amounts } = data;
  if (typeof title !== "string" || !title.length || title.length > 80
    || !finiteBetween(start, -maxDate, maxDate) || start % 60_000 !== 0
    || !finiteBetween(intervalMinutes, 1, maxMinutes) || !Number.isInteger(intervalMinutes)
    || !Array.isArray(amounts) || amounts.length < 2
    || intervalMinutes * amounts.length > maxMinutes
    || start + intervalMinutes * 60_000 * amounts.length > maxDate) return undefined;
  let total = 0;
  for (const amount of amounts) {
    if (!finiteBetween(amount, 0, Number.MAX_VALUE)
      || !Number.isFinite(amount * 60 / intervalMinutes)) return undefined;
    total += amount;
  }
  if (!Number.isFinite(total)) return undefined;
  return {
    id: "custom", title, start, intervalMinutes, amounts,
    location: "Station and provenance unverified",
    timeZone: "Asia/Shanghai",
    clockLabel: "UTC+08:00",
    precision: 2,
  };
}

function readExperiment(data: unknown): RunExperiment | null {
  if (!record(data) || data.version !== version) return null;
  const { baseline, comparisons, metric, time, cumulative, difference } = data;
  if (!schemeId(baseline) || !Array.isArray(comparisons) || comparisons.length > 7
    || ![...comparisons].every(schemeId) || comparisons.includes(baseline)
    || new Set(comparisons).size !== comparisons.length
    || !metricId(metric) || typeof cumulative !== "boolean" || typeof difference !== "boolean") return null;
  const forcing = readForcing(data.forcing);
  const conditions = readConditions(data.conditions);
  if (forcing === undefined || !conditions) return null;
  const step = runoffStep(forcing ?? undefined);
  const hours = forcing ? forcing.intervalMinutes * forcing.amounts.length / 60 : conditions.duration + drainHours;
  const end = Math.round(hours / step) * step;
  if (!finiteBetween(time, 0, end)) return null;
  const {calculation} = data;
  if (calculation !== undefined && calculation !== 1 && calculation !== 2 && calculation !== 3) return null;
  return { baseline, comparisons, forcing, conditions, time, metric, cumulative, difference,
    ...(calculation ? {calculation} : {}) };
}

export function makeExperimentLink(state: RunExperiment, currentUrl: string): string {
  const { baseline, comparisons, forcing, conditions, time, metric, cumulative, difference } = state;
  const { rain, duration, wetness, conductivity, boundary } = conditions;
  const event = forcing?.id === "custom"
    ? { title: forcing.title, start: forcing.start, intervalMinutes: forcing.intervalMinutes, amounts: forcing.amounts }
    : forcing?.id ?? null;
  const payload = {
    version, baseline, comparisons, forcing: event,
    conditions: { rain, duration, wetness, conductivity, boundary },
    time, metric, cumulative, difference, calculation: state.calculation,
  };
  if (!readExperiment(payload)) throw new Error("The current experiment could not be saved to a link.");
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  let binary = "";
  for (let start = 0; start < bytes.length; start += 8192) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
  }
  const encoded = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  if (encoded.length > maxEncodedLength) throw new Error("The current experiment is too large to share as a link.");
  const url = new URL(currentUrl);
  url.username = "";
  url.password = "";
  url.search = "";
  url.hash = prefix + encoded;
  return url.href;
}

export function readExperimentHash(hash: string): { experiment: RunExperiment | null; invalid: boolean } {
  if (hash === "#experiment") return { experiment: null, invalid: true };
  if (!hash.startsWith(prefix)) return { experiment: null, invalid: false };
  const encoded = hash.slice(prefix.length);
  if (encoded.length > maxEncodedLength || !/^[A-Za-z0-9_-]+$/.test(encoded)) {
    return { experiment: null, invalid: true };
  }
  try {
    const decoded = atob(encoded.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(decoded, value => value.charCodeAt(0));
    const data: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    const experiment = readExperiment(data);
    return { experiment, invalid: experiment === null };
  } catch {
    return { experiment: null, invalid: true };
  }
}
