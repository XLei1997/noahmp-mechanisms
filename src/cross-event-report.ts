import type { CrossEventMetric } from "./cross-event-charts";
import type { CrossEventBatch, CrossEventResult } from "./cross-event";
import { mechanismEvidence, mechanismNotes, schemeMechanism } from "./cross-event-mechanisms";
import { releaseUrl, upstreamFile, version } from "./model-baseline";
import { dateAt } from "./rainfall";
import type { RainEvent } from "./rainfall";
import { drainHours } from "./runoff";
import { manualUrl, paperUrl, runSchemes } from "./schemes";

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

const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => entities[character]);

function externalLink(label: string, url: string): string {
  try {
    const target = new URL(url);
    if ((target.protocol === "https:" || target.protocol === "http:") && !target.username && !target.password) {
      return `<a href="${escapeHtml(target.href)}" rel="noreferrer">${escapeHtml(label)}</a>`;
    }
  } catch {
    // Invalid addresses remain plain text in the report.
  }
  return escapeHtml(label);
}

function valueText(value: number | null, digits = 2, signed = false): string {
  if (value === null || !Number.isFinite(value)) return "Unconfirmed";
  const magnitude = Math.abs(value);
  const amount = magnitude !== 0 && magnitude < 0.5 * 10 ** -digits
    ? magnitude.toExponential(2)
    : magnitude.toFixed(digits);
  return (value < 0 ? "−" : signed && value > 0 ? "+" : "") + amount;
}

function eventTime(event: RainEvent, elapsedHours: number, utc = false) {
  const time = new Date(event.start + Math.round(elapsedHours * 3_600_000));
  if (!Number.isFinite(time.getTime())) return "Unconfirmed";
  const exact = time.toISOString();
  const label = utc ? exact.replace("T", " ").replace(/\.000Z$/, " UTC") : dateAt(event, elapsedHours);
  return `<time datetime="${escapeHtml(exact)}">${escapeHtml(label)}</time>`;
}

function eventSources(event: RainEvent) {
  if (!event.source) return "<p>Imported rainfall record. Station identity, measurement quality and provenance are unverified.</p>";
  const { label, url, credit, method, links } = event.source;
  return `<details open>
    <summary>Rainfall source and credits</summary>
    <p>${escapeHtml(credit)}</p>
    <p>${escapeHtml(method)}</p>
    <ul>
      <li>${externalLink(label, url)}</li>
      ${links?.map(link => `<li>${externalLink(link.label, link.url)}</li>`).join("") ?? ""}
    </ul>
  </details>`;
}

function eventMechanisms(event: CrossEventResult) {
  const rows = mechanismEvidence(event).map((row, index) => {
    const components = [row.surfacePartitionDeltaMm, row.storageOverflowDeltaMm, row.subsurfaceDeltaMm];
    const rain = event.rows[index].peakRunoffMmh === 0 ? "No positive peak" : valueText(row.peakRainMmh);
    return `<tr><th scope="row">${escapeHtml(row.scheme)}</th>${components.map(value =>
      `<td>${index === 0 ? "Reference" : valueText(value, 2, true)}</td>`).join("")}<td>${rain}</td></tr>`;
  }).join("");
  return `<div class="table-scroll" role="region" aria-label="Mechanism evidence" tabindex="0">
      <table><caption>Runoff component differences and rainfall at peak</caption>
        <thead><tr><th scope="col">Scheme</th><th scope="col">Δ Surface partition (mm)</th>
          <th scope="col">Δ Storage overflow (mm)</th><th scope="col">Δ Subsurface runoff (mm)</th>
          <th scope="col">Rain at own runoff peak (mm/h)</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function eventSection(event: CrossEventResult, index: number, batch: CrossEventBatch) {
  const { conditions } = batch;
  const { forcing, label } = event.input;
  const title = forcing?.title ?? label;
  const reference = event.rows.find(row => row.scheme === batch.baseline);
  const rows = event.rows.map(row => {
    const baseline = row.scheme === batch.baseline;
    const noPositivePeak = row.peakRunoffMmh === 0;
    const peakTime = row.peakElapsedHours === null && noPositivePeak ? "N/A · No positive peak" : valueText(row.peakElapsedHours);
    const deltaTime = row.deltaPeakHours === null && (noPositivePeak || reference?.peakRunoffMmh === 0)
      ? "N/A · No positive peak" : valueText(row.deltaPeakHours, 2, true);
    return `<tr>
      <th scope="row">
        ${escapeHtml(row.scheme)}${baseline ? " · Baseline" : ""}
        <span class="small">${escapeHtml(runSchemes[row.scheme].name)}</span>
      </th>
      <td>${valueText(row.totalRunoffMm)}</td>
      <td>${baseline ? "Reference" : valueText(row.deltaTotalRunoffMm, 2, true)}</td>
      <td>${valueText(row.peakRunoffMmh)}</td>
      <td>${baseline ? "Reference" : valueText(row.deltaPeakRunoffMmh, 2, true)}</td>
      <td>${peakTime}${forcing && row.peakElapsedHours !== null
        ? `<span class="small">${eventTime(forcing, row.peakElapsedHours)}</span>` : ""}</td>
      <td>${baseline ? "Reference" : deltaTime}</td>
    </tr>`;
  }).join("");
  return `<section class="card event" aria-labelledby="event-${index}">
    <h3 id="event-${index}">${index + 1}. ${escapeHtml(title)}</h3>
    <dl class="facts">
      <div><dt>Input</dt><dd>${forcing?.source ? "Observed station rainfall" : forcing ? "Imported rainfall series" : "Uniform teaching rainfall"}</dd></div>
      ${title !== label ? `<div><dt>Comparison label</dt><dd>${escapeHtml(label)}</dd></div>` : ""}
      ${forcing?.source ? `<div><dt>Station</dt><dd>${escapeHtml(forcing.location)}</dd></div>` : ""}
      <div><dt>Rainfall depth</dt><dd>${valueText(event.rainfallMm, forcing?.precision ?? 2)} mm</dd></div>
      <div><dt>Simulation window</dt><dd>${valueText(event.durationHours)} h</dd></div>
      <div><dt>Model time step</dt><dd>${valueText(event.stepMinutes)} min</dd></div>
      ${forcing ? `
        <div><dt>Rainfall intervals</dt><dd>${valueText(forcing.intervalMinutes, 0)} min</dd></div>
        <div><dt>Local window</dt><dd>${eventTime(forcing, 0)} to ${eventTime(forcing, event.durationHours)}
          <span class="small">${escapeHtml(forcing.clockLabel)} · ${escapeHtml(forcing.timeZone)}</span></dd></div>
        <div><dt>UTC window</dt><dd>${eventTime(forcing, 0, true)} to ${eventTime(forcing, event.durationHours, true)}</dd></div>
      ` : `<div><dt>Uniform rainfall</dt><dd>${valueText(conditions.rain)} mm/h for ${valueText(conditions.duration)} h
        <span class="small">Followed by ${drainHours} h of drainage</span></dd></div>`}
    </dl>
    ${forcing?.context ? `<p class="context">${escapeHtml(forcing.context)}</p>` : ""}
    <div class="table-scroll" role="region" aria-label="Runoff and baseline differences" tabindex="0">
      <table>
        <caption>Simulated runoff and within-event differences</caption>
        <thead><tr>
          <th scope="col">Scheme</th>
          <th scope="col">Total <span class="small">mm</span></th>
          <th scope="col">Δ Total <span class="small">mm</span></th>
          <th scope="col">Peak rate <span class="small">mm/h</span></th>
          <th scope="col">Δ Peak rate <span class="small">mm/h</span></th>
          <th scope="col">Peak elapsed time <span class="small">h</span></th>
          <th scope="col">Δ Peak elapsed time <span class="small">h</span></th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    ${eventMechanisms(event)}
    ${forcing ? eventSources(forcing) : ""}
  </section>`;
}

function chartFigure(filename: string, name: string, caption: string) {
  if (/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.png$/i.exec(filename)?.[0] !== filename) {
    throw new Error("The report needs a relative PNG filename within its package.");
  }
  return `<figure class="card">
    <figcaption><strong>${escapeHtml(name)}</strong><span>${escapeHtml(caption)}</span></figcaption>
    <a href="${escapeHtml(filename)}"><img src="${escapeHtml(filename)}" alt="${escapeHtml(name + ". " + caption)}"></a>
  </figure>`;
}

export function buildCrossEventReportHtml(
  batch: CrossEventBatch,
  metric: CrossEventMetric,
  reproduceUrl: string,
  images: { bars: string; heatmap: string | null },
): string {
  const { baseline, comparisons, conditions, events } = batch;
  const schemeIds = [baseline, ...comparisons];
  const metricName = metricNames[metric];
  const schemeList = schemeIds.map((id, index) =>
    `<li><strong>${escapeHtml(id)}</strong> · ${escapeHtml(runSchemes[id].name)}${index === 0 ? ` <span class="badge">Baseline</span>` : ""}</li>`,
  ).join("");
  const charts = [
    chartFigure(images.bars, "Runoff by event and scheme", metricName + " for each event and selected scheme in report order."),
    images.heatmap
      ? chartFigure(images.heatmap, "Differences from baseline", metricName + " for each alternative minus " + baseline + " in the same event.")
      : `<p class="context">${comparisons.length
        ? "The heatmap image is unavailable. Signed differences appear in the results tables."
        : "The comparison uses the baseline alone. A difference heatmap requires a comparison scheme."}</p>`,
  ].join("");
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Noah-MP Cross-Event Runoff Report</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; color: #182f2a; background: #f4f7f4; font: 16px/1.55 system-ui, sans-serif; }
    main { max-width: 1110px; margin: 0 auto; padding: 28px 22px 50px; }
    h1, h2, h3, p { margin: 0 0 12px; }
    h1 { font-size: clamp(1.9rem, 4vw, 3rem); line-height: 1.13; letter-spacing: -.025em; }
    h2 { font-size: 1.4rem; }
    h3 { font-size: 1.12rem; }
    a { color: #10614d; text-decoration-thickness: .08em; text-underline-offset: .16em; }
    a:focus-visible, [tabindex]:focus-visible, summary:focus-visible { outline: 2px solid #15735b; outline-offset: 3px; }
    .hero { padding: clamp(21px, 4vw, 38px); color: #f1fbf5; background: #153f36; border-radius: 14px; }
    .hero p { max-width: 720px; color: #dbefe4; }
    .hero a { color: #fff; }
    nav { display: flex; flex-wrap: wrap; gap: 7px 18px; }
    section { margin-top: 25px; }
    .card { background: #fff; border: 1px solid #d8e4d9; border-radius: 12px; padding: 16px 18px; }
    .facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)); margin: 0 0 14px; gap: 8px 14px; }
    .facts div { min-width: 0; padding: 7px 9px; background: #edf5ee; border-radius: 6px; }
    dt { font-weight: 700; font-size: .84em; }
    dd { margin: 2px 0 0; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
    dl.definitions dt { margin-top: .6em; }
    dl.definitions dd { color: #324e43; }
    .scheme-order { margin: 0 0 0 1.4rem; padding: 0; }
    .badge { display: inline-block; padding: 1px 7px; border-radius: 4px; background: #dceee2; color: #214d3b; font-size: .78em; }
    figure { margin: 0 0 14px; }
    figcaption { margin-bottom: 8px; }
    figcaption span, .small { display: block; color: #3d5a51; font-size: .8em; }
    img { display: block; max-width: 100%; height: auto; border: 1px solid #d8e4d9; }
    .context { padding: 9px 12px; background: #edf5ee; border-inline-start: 3px solid #389177; }
    .event { margin-top: 14px; }
    .table-scroll { overflow-x: auto; }
    .table-scroll + .table-scroll { margin-top: 12px; }
    table { width: 100%; min-width: 690px; border-collapse: collapse; font-size: .84em; }
    caption { text-align: left; margin-bottom: 6px; font-weight: 700; }
    th, td { text-align: left; padding: .48em .5em; border-bottom: 1px solid #dfebe3; vertical-align: top; }
    thead th { color: #214438; background: #edf5ee; }
    td { font-variant-numeric: tabular-nums; }
    details { margin-top: 14px; }
    summary { cursor: pointer; font-weight: 700; }
    details p { margin: 7px 0; }
    details ul { margin: 6px 0 0; }
    @media print {
      body { color: #111; background: #fff; font-size: 11pt; }
      main { max-width: none; padding: 0; }
      .hero { padding: 10px 0; color: #111; background: #fff; border-radius: 0; }
      .hero p { color: #222; }
      .hero a { color: #111; }
      .card { padding: 8px; }
      table { min-width: 0; font-size: 9pt; }
      thead { display: table-header-group; }
      th, td { padding: .27em .35em; }
      .table-scroll { overflow: visible; }
      tr, figure, .facts div { break-inside: avoid; }
      a { text-decoration: underline; }
    }
  </style>
</head>
<body>
<main>
  <header class="hero">
    <h1>Noah-MP Cross-Event Runoff Report</h1>
    <p>Compare runoff from the selected schemes under shared soil conditions and ${events.length} rainfall ${events.length === 1 ? "input" : "inputs"}.</p>
    <nav aria-label="Report files">
      ${externalLink("Reproduce this comparison online", reproduceUrl)}
      <a href="cross-event-summary.csv">Open the results CSV</a>
    </nav>
  </header>
  <section class="card" aria-labelledby="settings-title">
    <h2 id="settings-title">Experiment settings</h2>
    <dl class="facts">
      <div><dt>Initial soil wetness</dt><dd>${valueText(conditions.wetness, 0)}% of saturation</dd></div>
      <div><dt>Saturated hydraulic conductivity</dt><dd>${valueText(conditions.conductivity, 0)} mm/h</dd></div>
      <div><dt>RUN5 neighboring aquifer boundary</dt><dd>${escapeHtml(boundaries[conditions.boundary])}${schemeIds.includes("RUN5")
        ? "" : `<span class="small">Applies when RUN5 is selected</span>`}</dd></div>
      <div><dt>Selected chart metric</dt><dd>${escapeHtml(metricName)}</dd></div>
    </dl>
    <h3>Scheme order</h3>
    <ol class="scheme-order">${schemeList}</ol>
  </section>
  <section aria-labelledby="charts-title">
    <h2 id="charts-title">Charts</h2>
    ${charts}
  </section>
  <section class="card" aria-labelledby="mechanisms-title">
    <h2 id="mechanisms-title">Possible sources of scheme differences</h2>
    ${mechanismNotes.map(note => `<p>${escapeHtml(note)}</p>`).join("")}
    <dl class="definitions">
      ${schemeIds.map(id => `<dt>${escapeHtml(id)}</dt><dd>${escapeHtml(schemeMechanism(id))}</dd>`).join("")}
    </dl>
  </section>
  <section aria-labelledby="results-title">
    <h2 id="results-title">Results by rainfall input</h2>
    <p>Each Δ is the scheme value minus the ${escapeHtml(baseline)} value for the same rainfall input. Values in the report are formatted for reading. The CSV retains numerical precision.</p>
    ${events.map((event, index) => eventSection(event, index, batch)).join("")}
  </section>
  <section class="card" aria-labelledby="methods-title">
    <h2 id="methods-title">Methods and interpretation</h2>
    <dl class="definitions">
      <dt>Total runoff (mm)</dt><dd>Surface plus subsurface runoff accumulated over each event’s displayed simulation window.</dd>
      <dt>Peak runoff rate (mm/h)</dt><dd>Maximum simulated surface plus subsurface runoff rate over the model time steps.</dd>
      <dt>Peak elapsed time (h)</dt><dd>Time from the start of the event to the end of the first step with the positive peak runoff rate.</dd>
      <dt>Value status</dt><dd>Zero is a numerical result. Unconfirmed marks an unavailable value. A peak time and its difference are inapplicable when the relevant simulation has no positive peak.</dd>
    </dl>
    <p>Station and imported forcing use the available rainfall interval totals, spread evenly within each recorded interval. Those simulations end at the end of the record. The uniform input includes ${drainHours} h of drainage after rainfall stops.</p>
    <p>All runoff metrics describe a simplified teaching soil column with common soil settings within and across events. Stored water can contribute to simulated runoff. Observed stations establish the precipitation forcing and the drought classifications describe the regional context. Initial soil conditions are prescribed for the comparison. Evaluation of the simulated responses requires suitable runoff and soil moisture observations.</p>
    <p>The scheme names refer to ${externalLink("NCAR Noah-MP " + version, releaseUrl)}. The teaching setup pairs the surface and subsurface runoff options by number.</p>
    <ul>
      <li>${externalLink("Noah-MP technical description", manualUrl)}</li>
      <li>${externalLink("He et al. (2023), Community Noah-MP v5.0 model description", paperUrl)}</li>
      <li>${externalLink("Pinned soil-water option dispatch", upstreamFile("src/SoilWaterMainMod.F90"))}</li>
      <li>${externalLink("NCAR software terms", upstreamFile("LICENSE.txt"))}</li>
    </ul>
    <p>The Noah-MP modeling system was developed at the National Center for Atmospheric Research (NCAR) with collaborations from university partners. NCAR is sponsored by the United States National Science Foundation.</p>
  </section>
</main>
</body>
</html>`;
}
