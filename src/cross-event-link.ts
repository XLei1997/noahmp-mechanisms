import type { CrossEventMetric } from "./cross-event-charts";
import { observedEvents } from "./observed-events";
import type { RainEvent } from "./rainfall";
import { makeExperimentLink, readExperimentHash } from "./run-experiment";
import type { Conditions } from "./runoff";
import type { RunId } from "./schemes";

export type CrossEventLinkState = {
  eventIds: string[];
  baseline: RunId;
  comparisons: RunId[];
  conditions: Conditions;
  customRain: RainEvent | null;
  metric: CrossEventMetric;
};

const prefix = "#cross-events=";
const setupPrefix = "#experiment=";
const version = "1";
const maxHashLength = 365_000;
const maxSelectionLength = 1024;
const eventOrder = [...observedEvents.map(event => event.id), "demo", "custom"];

function orderedSelection(value: unknown): string[] | null {
  if (!Array.isArray(value) || !value.length || value.length > eventOrder.length) return null;
  const unique = new Set(value);
  if (unique.size !== value.length) return null;
  const ids = eventOrder.filter(id => unique.has(id));
  return ids.length === unique.size ? ids : null;
}

function validMetric(value: unknown): value is CrossEventMetric {
  return value === "total" || value === "peak" || value === "timing";
}

function base64url(value: string) {
  return value.length > 0 && !/[^A-Za-z0-9_-]/.test(value);
}

export function isCrossEventHash(hash: string): boolean {
  return hash === "#cross-events" || hash.startsWith(prefix);
}

export function makeCrossEventLink(state: CrossEventLinkState, currentUrl: string): string {
  const { baseline, comparisons, conditions, customRain, metric } = state;
  const eventIds = orderedSelection(state.eventIds);
  if (!eventIds || !validMetric(metric)) throw new Error("Select valid rainfall inputs and a chart metric to share.");
  const usesCustom = eventIds.includes("custom");
  if (usesCustom && customRain?.id !== "custom") throw new Error("The selected imported rainfall record is unavailable.");

  const url = new URL(makeExperimentLink({
    baseline, comparisons, conditions, forcing: usesCustom ? customRain : null,
    time: 0, metric: "Total runoff", cumulative: false, difference: false,
  }, currentUrl));
  const setup = url.hash.slice(setupPrefix.length);
  // IDs and metric keys use ASCII. The setup segment already encodes the CSV payload.
  const selection = btoa(JSON.stringify({ eventIds, metric })).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const hash = prefix + version + "." + selection + "." + setup;
  if (hash.length > maxHashLength || selection.length > maxSelectionLength) {
    throw new Error("The current comparison is too large to share as a link.");
  }
  url.hash = hash;
  return url.href;
}

export function readCrossEventHash(hash: string): { comparison: CrossEventLinkState | null; invalid: boolean } {
  const invalid = { comparison: null, invalid: true };
  if (!isCrossEventHash(hash)) return { comparison: null, invalid: false };
  if (hash === "#cross-events") return invalid;
  if (hash.length > maxHashLength) return invalid;
  const parts = hash.slice(prefix.length).split(".");
  const [revision, selection, setup] = parts;
  if (parts.length !== 3 || revision !== version || selection.length > maxSelectionLength
    || !base64url(selection) || !base64url(setup)) return invalid;
  try {
    const metadata: unknown = JSON.parse(atob(selection.replace(/-/g, "+").replace(/_/g, "/")));
    if (typeof metadata !== "object" || metadata === null || Array.isArray(metadata)
      || !("eventIds" in metadata) || !("metric" in metadata) || Object.keys(metadata).length !== 2) return invalid;
    const eventIds = orderedSelection(metadata.eventIds);
    if (!eventIds || !validMetric(metadata.metric)) return invalid;
    const { experiment } = readExperimentHash(setupPrefix + setup);
    if (!experiment || experiment.time !== 0 || experiment.metric !== "Total runoff"
      || experiment.cumulative || experiment.difference) return invalid;
    const { baseline, comparisons, conditions, forcing } = experiment;
    if (eventIds.includes("custom") ? forcing?.id !== "custom" : forcing !== null) return invalid;
    return {
      comparison: { eventIds, baseline, comparisons, conditions, customRain: forcing, metric: metadata.metric },
      invalid: false,
    };
  } catch {
    return invalid;
  }
}
