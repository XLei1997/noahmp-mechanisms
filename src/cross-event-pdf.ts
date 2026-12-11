import type { CrossEventMetric } from "./cross-event-charts";
import { mechanismEvidence, mechanismNotes, schemeMechanism } from "./cross-event-mechanisms";
import type { CrossEventBatch, CrossEventResult } from "./cross-event";
import { releaseUrl, upstreamFile, version } from "./model-baseline";
import { createPdfLayout } from "./pdf-layout";
import { dateAt } from "./rainfall";
import type { RainEvent } from "./rainfall";
import { drainHours } from "./runoff";
import { manualUrl, paperUrl, runSchemes } from "./schemes";

type PdfLayout = ReturnType<typeof createPdfLayout>;

const metricNames: Record<CrossEventMetric, string> = {
  total: "Total runoff (mm)",
  peak: "Peak runoff rate (mm/h)",
  timing: "Peak elapsed time (h)",
};

const boundaries = {
  closed: "No lateral exchange",
  higher: "Higher neighboring hydraulic head",
  lower: "Lower neighboring hydraulic head",
} as const;

function valueText(value: number | null, digits = 2, signed = false): string {
  if (value === null || !Number.isFinite(value)) return "Unconfirmed";
  const magnitude = Math.abs(value);
  const amount = magnitude !== 0 && magnitude < 0.5 * 10 ** -digits
    ? magnitude.toExponential(2)
    : magnitude.toFixed(digits);
  return (value < 0 ? "-" : signed && value > 0 ? "+" : "") + amount;
}

function utcWindow(forcing: RainEvent, hours: number): string {
  const stamp = (time: number) => new Date(time).toISOString().replace("T", " ").replace(/\.000Z$/, " UTC");
  return stamp(forcing.start) + " to " + stamp(forcing.start + Math.round(hours * 3_600_000));
}

function reportLink(layout: PdfLayout, label: string, address: string) {
  let url: URL | undefined;
  try {
    url = new URL(address);
  } catch {
    // Plain text preserves the citation when the link is invalid.
  }
  if (url && (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) {
    layout.link(label, url.href);
  } else {
    layout.paragraph(label);
  }
}

function writeOverview(layout: PdfLayout, batch: CrossEventBatch, metric: CrossEventMetric, reproduceUrl: string) {
  const { baseline, comparisons, conditions, events } = batch;
  const schemes = [baseline, ...comparisons];
  layout.heading("Noah-MP Cross-Event Runoff Report", 1);
  layout.paragraph(
    "Teaching soil-column simulations for " + events.length + " rainfall " + (events.length === 1 ? "input" : "inputs")
    + " and " + schemes.length + " runoff " + (schemes.length === 1 ? "scheme." : "schemes."),
  );
  reportLink(layout, "Reproduce this comparison online", reproduceUrl);

  layout.heading("Shared experiment settings", 2);
  layout.paragraph("Initial soil wetness " + valueText(conditions.wetness, 0) + "% of saturation");
  layout.paragraph("Saturated hydraulic conductivity " + valueText(conditions.conductivity, 0) + " mm/h");
  layout.paragraph("RUN5 neighboring aquifer boundary · " + boundaries[conditions.boundary]
    + (schemes.includes("RUN5") ? "" : " (applies when RUN5 is selected)"));
  if (events.some(event => event.input.forcing === null)) {
    layout.paragraph("Uniform rainfall " + valueText(conditions.rain) + " mm/h for " + valueText(conditions.duration)
      + " h, followed by " + drainHours + " h of drainage.");
  }
  layout.paragraph("Selected chart metric · " + metricNames[metric]);
  layout.heading("Scheme order", 3);
  for (const [index, id] of schemes.entries()) {
    layout.paragraph((index + 1) + ". " + id + " · " + runSchemes[id].name + (index === 0 ? " (baseline)" : ""));
  }

  layout.heading("Metric definitions and interpretation", 2);
  layout.paragraph("Total runoff is the accumulated surface plus subsurface runoff over the displayed simulation window.");
  layout.paragraph("Peak runoff rate is the greatest surface plus subsurface runoff rate over the model time steps.");
  layout.paragraph("Peak elapsed time runs from the beginning of the simulation to the end of the first step with the positive peak.");
  layout.paragraph("Each change is the scheme value minus the " + baseline + " value for the same rainfall input. Reference identifies the baseline. Unconfirmed marks an unavailable result. N/A marks a timing result or timing difference without a positive peak in the relevant run.");
  layout.paragraph("The simulation spreads each observed or imported rainfall amount evenly over its input interval and stops at the end of that record. Initial soil conditions are prescribed. Stored water can contribute to runoff.");
  layout.paragraph("This teaching setup pairs surface and subsurface runoff options by number. Evaluation of the simulated responses requires suitable runoff and soil moisture observations.");
  reportLink(layout, "NCAR Noah-MP " + version + " release", releaseUrl);
  reportLink(layout, "He et al. (2023), Community Noah-MP v5.0 model description", paperUrl);
  reportLink(layout, "Noah-MP technical description", manualUrl);
  reportLink(layout, "NCAR software terms", upstreamFile("LICENSE.txt"));
  layout.paragraph("The Noah-MP modeling system was developed at the National Center for Atmospheric Research (NCAR) with collaborations from university partners. NCAR is sponsored by the United States National Science Foundation.", { size: 9, muted: true });
}

function writeMechanisms(layout: PdfLayout, batch: CrossEventBatch) {
  layout.heading("Possible sources of scheme differences", 2);
  for (const note of mechanismNotes) layout.paragraph(note);
  layout.heading("Mechanisms represented by the selected schemes", 3);
  for (const id of [batch.baseline, ...batch.comparisons]) {
    layout.paragraph(id + " · " + runSchemes[id].name, { bold: true });
    layout.paragraph(schemeMechanism(id));
  }
}

function writeEvent(layout: PdfLayout, event: CrossEventResult, index: number, batch: CrossEventBatch) {
  const { forcing, label } = event.input;
  const title = forcing?.title ?? label;
  layout.heading((index + 1) + ". " + title, 2);
  if (title !== label) layout.paragraph("Comparison label · " + label, { muted: true });
  if (forcing?.source) layout.paragraph("Observed station rainfall · " + forcing.location);
  else if (forcing) layout.paragraph("Imported rainfall series. Station identity, measurement quality and provenance are unverified.");
  else layout.paragraph("Uniform teaching rainfall followed by " + drainHours + " h of drainage.");
  layout.paragraph(valueText(event.rainfallMm, forcing?.precision ?? 2) + " mm rainfall across a "
    + valueText(event.durationHours) + " h simulation window. Model time step " + valueText(event.stepMinutes) + " min.");
  if (forcing) {
    layout.paragraph("Local window " + dateAt(forcing, 0) + " to " + dateAt(forcing, event.durationHours)
      + " (" + forcing.clockLabel + ", " + forcing.timeZone + ").");
    layout.paragraph("UTC window " + utcWindow(forcing, event.durationHours) + ". Input interval "
      + valueText(forcing.intervalMinutes, 0) + " min.");
    if (forcing.context) layout.paragraph(forcing.context, { muted: true });
  }

  const reference = event.rows.find(row => row.scheme === batch.baseline);
  const rows = event.rows.map(row => {
    const baseline = row.scheme === batch.baseline;
    const noPositivePeak = row.peakRunoffMmh === 0;
    const hasPeakTime = row.peakElapsedHours !== null;
    const peakTime = !hasPeakTime && noPositivePeak ? "N/A" : valueText(row.peakElapsedHours);
    const deltaTime = row.deltaPeakHours === null && (noPositivePeak || reference?.peakRunoffMmh === 0)
      ? "N/A" : valueText(row.deltaPeakHours, 2, true);
    return [
      row.scheme + (baseline ? " (baseline)" : ""),
      valueText(row.totalRunoffMm),
      baseline ? "Reference" : valueText(row.deltaTotalRunoffMm, 2, true),
      valueText(row.peakRunoffMmh),
      baseline ? "Reference" : valueText(row.deltaPeakRunoffMmh, 2, true),
      peakTime,
      baseline ? "Reference" : deltaTime,
    ];
  });
  layout.table([
    "Scheme", "Total (mm)", "Change total (mm)", "Peak rate (mm/h)",
    "Change peak rate (mm/h)", "Peak elapsed time (h)", "Change peak time (h)",
  ], rows, { widths: [15, 12, 14, 13, 16, 15, 15] });

  layout.heading("Component evidence for possible differences", 3);
  layout.paragraph("Changes are cumulative values relative to the same-event baseline. Rainfall is the input rate during the first step at which each scheme reaches its runoff peak.", { muted: true });
  const peakRates = new Map(event.rows.map(row => [row.scheme, row.peakRunoffMmh]));
  const evidence = mechanismEvidence(event).map(row => {
    const baseline = row.scheme === batch.baseline;
    return [
      row.scheme + (baseline ? " (baseline)" : ""),
      baseline ? "Reference" : valueText(row.surfacePartitionDeltaMm, 2, true),
      baseline ? "Reference" : valueText(row.storageOverflowDeltaMm, 2, true),
      baseline ? "Reference" : valueText(row.subsurfaceDeltaMm, 2, true),
      row.peakRainMmh === null && peakRates.get(row.scheme) === 0 ? "N/A" : valueText(row.peakRainMmh),
    ];
  });
  layout.table([
    "Scheme", "Change in surface partition (mm)", "Change in storage overflow (mm)",
    "Change in subsurface runoff (mm)", "Rainfall at runoff peak (mm/h)",
  ], evidence, { widths: [15, 22, 21, 21, 21] });
}

function writeSources(layout: PdfLayout, batch: CrossEventBatch) {
  const observed = batch.events.flatMap(({ input }) => input.forcing?.source
    ? [{ eventLabel: input.label, source: input.forcing.source }]
    : []);
  if (!observed.length) return;
  layout.heading("Rainfall source and credits", 2);
  for (const { eventLabel, source } of observed) {
    const { label, url, credit, method, links } = source;
    layout.heading(eventLabel, 3);
    layout.paragraph(credit);
    layout.paragraph(method);
    reportLink(layout, label, url);
    for (const link of links ?? []) reportLink(layout, link.label, link.url);
  }
}

export async function buildCrossEventPdf(
  batch: CrossEventBatch,
  metric: CrossEventMetric,
  reproduceUrl: string,
  images: { bars: Blob; heatmap: Blob | null },
): Promise<Blob> {
  const layout = createPdfLayout();
  writeOverview(layout, batch, metric, reproduceUrl);
  const wideCharts = batch.events.length > 4 || (batch.events.length >= 3 && batch.comparisons.length >= 5);
  layout.pageBreak(wideCharts ? "landscape" : "portrait");
  layout.heading("Cross-event charts", 2);
  await layout.image(images.bars, "Figure 1. " + metricNames[metric] + " by rainfall input and scheme.");
  if (images.heatmap) {
    await layout.image(images.heatmap, "Figure 2. " + metricNames[metric] + " relative to " + batch.baseline + " within each rainfall input.");
  } else {
    layout.paragraph(batch.comparisons.length
      ? "Heatmap image unavailable. Signed changes appear in the result tables."
      : "This report includes the baseline alone. A difference heatmap requires a comparison scheme.");
  }
  layout.pageBreak("portrait");
  writeMechanisms(layout, batch);
  for (const [index, event] of batch.events.entries()) {
    layout.pageBreak();
    writeEvent(layout, event, index, batch);
  }
  writeSources(layout, batch);
  return layout.finish();
}
