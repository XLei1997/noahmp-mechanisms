import { useState } from "react";
import { Download, Link2, Play } from "lucide-react";
import { ComparisonLegend, SchemeBadge, comparisonColor } from "./comparison";
import { fixed } from "./controls";
import { runCrossEvent } from "./cross-event";
import type { CrossEventBatch, CrossEventCase } from "./cross-event";
import CrossEventCharts from "./cross-event-charts";
import type { CrossEventMetric } from "./cross-event-charts";
import { makeCrossEventLink } from "./cross-event-link";
import type { CrossEventLinkState } from "./cross-event-link";
import { mechanismEvidence, mechanismNotes, schemeMechanism } from "./cross-event-mechanisms";
import { buildCrossEventReportHtml } from "./cross-event-report";
import { droughtEvents, stormEvents } from "./observed-events";
import { dateAt, rainStats } from "./rainfall";
import type { ObservedRainEvent, RainEvent } from "./rainfall";
import { buildCrossEventCsv, downloadBlob, downloadCrossEventCsv } from "./run-exports";
import { drainHours } from "./runoff";
import type { Conditions } from "./runoff";
import type { RunId } from "./schemes";
import { makeZip } from "./zip";
import "./cross-event.css";

type CrossEventLabProps = {
  baseline: RunId;
  comparisons: readonly RunId[];
  conditions: Conditions;
  customRain: RainEvent | null;
  restored: CrossEventLinkState | null;
  restoreInvalid: boolean;
};

type ShareFeedback = {
  batch: CrossEventBatch;
  metric: CrossEventMetric;
  url: string;
  message: string;
};

const caseFromRecord = (forcing: ObservedRainEvent): CrossEventCase => ({
  id: forcing.id, label: forcing.shortTitle, forcing,
});
const stormCases = stormEvents.map(caseFromRecord);
const droughtCases = droughtEvents.map(caseFromRecord);
const uniformCase: CrossEventCase = { id: "demo", label: "Uniform rainfall", forcing: null };
const boundaries = {
  closed: "No lateral exchange",
  higher: "Higher neighboring head",
  lower: "Lower neighboring head",
} as const;

function sameSetup(batch: CrossEventBatch, cases: readonly CrossEventCase[], props: CrossEventLabProps) {
  const { baseline, comparisons, conditions } = props;
  return batch.baseline === baseline
    && batch.comparisons.length === comparisons.length
    && batch.comparisons.every((scheme, i) => scheme === comparisons[i])
    && batch.events.length === cases.length
    && batch.events.every(({ input }, i) => input.id === cases[i].id && input.forcing === cases[i].forcing)
    && batch.conditions.rain === conditions.rain
    && batch.conditions.duration === conditions.duration
    && batch.conditions.wetness === conditions.wetness
    && batch.conditions.conductivity === conditions.conductivity
    && batch.conditions.boundary === conditions.boundary;
}

function comparisonLink(batch: CrossEventBatch, metric: CrossEventMetric) {
  return makeCrossEventLink({
    eventIds: batch.events.map(({ input }) => input.id),
    baseline: batch.baseline,
    comparisons: batch.comparisons,
    conditions: batch.conditions,
    customRain: batch.events.find(({ input }) => input.id === "custom")?.input.forcing ?? null,
    metric,
  }, window.location.href);
}

function CaseSummary({ input, conditions }: { input: CrossEventCase; conditions: Conditions }) {
  if (!input.forcing) {
    return <>{fixed(conditions.rain)} mm/h for {fixed(conditions.duration, 2)} h · {drainHours} h drainage</>;
  }
  const { end, total } = rainStats(input.forcing);
  return <>{fixed(end, 2)} h · {fixed(total, input.forcing.precision)} mm at {input.forcing.location}</>;
}

function SetupSummary({ baseline, comparisons, conditions }: Pick<CrossEventLabProps, "baseline" | "comparisons" | "conditions">) {
  const schemes = [baseline, ...comparisons];
  return <>
    <ComparisonLegend items={schemes.map((label, index) => ({ index, label }))}/>
    <p className="xe-conditions">
      {conditions.wetness}% initial soil wetness · {conditions.conductivity} mm/h saturated hydraulic conductivity
      {schemes.includes("RUN5") && <> · RUN5 {boundaries[conditions.boundary].toLowerCase()}</>}
    </p>
  </>;
}

function Difference({ value, digits = 2 }: { value: number | null; digits?: number }) {
  if (value === null) return null;
  const precision = 0.5 * 10 ** -digits;
  const prefix = value >= precision ? "+" : "";
  return <small className="xe-delta">{prefix}{fixed(value, digits)} vs baseline</small>;
}

function Magnitude({ value, max, color, delta, baseline }: {
  value: number | null;
  max: number;
  color: string;
  delta: number | null;
  baseline: boolean;
}) {
  if (value === null) return <span className="xe-unconfirmed">Unconfirmed</span>;
  return <div className="xe-amount">
    <strong>{fixed(value, 2)}</strong>
    {!baseline && <Difference value={delta}/>}
    {max > 0 && <span className="xe-track" aria-hidden="true">
      <span style={{ width: 100 * value / max + "%", backgroundColor: color }}/>
    </span>}
  </div>;
}

function CrossEventTable({ batch }: { batch: CrossEventBatch }) {
  const rows = batch.events.flatMap(event => event.rows);
  const maxTotal = Math.max(0, ...rows.map(row => row.totalRunoffMm).filter(value => value !== null));
  const maxPeak = Math.max(0, ...rows.map(row => row.peakRunoffMmh).filter(value => value !== null));
  return <div className="xe-scroll" role="region" aria-label="Runoff results by rainfall event" tabIndex={0}>
    <table className="xe-table">
      <caption>
        Bars use a common scale within each runoff column.
        {batch.comparisons.length > 0 && " Differences use the baseline from the same event."}
      </caption>
      <thead>
        <tr><th scope="col">Scheme</th><th scope="col">Total runoff <small>(mm)</small></th>
          <th scope="col">Peak runoff <small>(mm/h)</small></th><th scope="col">Peak elapsed time <small>(h)</small></th></tr>
      </thead>
      {batch.events.map(event => <tbody key={event.input.id}>
        <tr className="xe-event-heading">
          <th scope="rowgroup" colSpan={4}>
            <strong>{event.input.label}</strong>
            <span>
              {fixed(event.rainfallMm, event.input.forcing?.precision ?? 2)} mm rainfall in a {fixed(event.durationHours, 2)} h simulation
              {" · "}{fixed(event.stepMinutes, 2)} min model step
            </span>
            {event.input.forcing && <span>
              {dateAt(event.input.forcing, 0)} to {dateAt(event.input.forcing, event.durationHours)} ({event.input.forcing.clockLabel})
            </span>}
          </th>
        </tr>
        {event.rows.map((row, index) => {
          const reference = row.scheme === batch.baseline;
          const clock = event.input.forcing && row.peakElapsedHours !== null
            ? dateAt(event.input.forcing, row.peakElapsedHours)
            : null;
          return <tr key={row.scheme}>
            <th scope="row"><SchemeBadge index={index}/> {row.scheme}</th>
            <td><Magnitude value={row.totalRunoffMm} max={maxTotal} color={comparisonColor(index)}
              delta={row.deltaTotalRunoffMm} baseline={reference}/></td>
            <td><Magnitude value={row.peakRunoffMmh} max={maxPeak} color={comparisonColor(index)}
              delta={row.deltaPeakRunoffMmh} baseline={reference}/></td>
            <td>
              {row.peakElapsedHours === null
                ? <span className="xe-unconfirmed">{row.peakRunoffMmh === 0 ? "N/A · No positive peak" : "Unconfirmed"}</span>
                : <div className="xe-amount">
                  <strong>{fixed(row.peakElapsedHours, 2)}</strong>
                  {clock && <span className="xe-peak-clock">{clock}</span>}
                  {!reference && <Difference value={row.deltaPeakHours}/>}
                </div>}
            </td>
          </tr>;
        })}
      </tbody>)}
    </table>
  </div>;
}

function diagnosticValue(value: number | null, signed = false) {
  if (value === null) return "Unconfirmed";
  const magnitude = Math.abs(value);
  const amount = magnitude > 0 && magnitude < .005 ? magnitude.toExponential(2) : fixed(magnitude, 2);
  return (value < 0 ? "−" : signed && value > 0 ? "+" : "") + amount;
}

function MechanismExplanation({ batch }: { batch: CrossEventBatch }) {
  const schemes = [batch.baseline, ...batch.comparisons];
  return <details className="xe-mechanisms">
    <summary>Possible sources of scheme differences</summary>
    {mechanismNotes.map(note => <p key={note}>{note}</p>)}
    <dl className="xe-mechanism-list">
      {schemes.map(id => <div key={id}><dt>{id}{id === batch.baseline ? " · Baseline" : ""}</dt><dd>{schemeMechanism(id)}</dd></div>)}
    </dl>
    <div className="xe-scroll" role="region" aria-label="Mechanism evidence by rainfall event" tabIndex={0}>
      <table className="xe-table xe-mechanism-table">
        <caption>Runoff component differences from {batch.baseline} in each event</caption>
        <thead><tr><th scope="col">Scheme</th><th scope="col">Δ Surface partition <small>(mm)</small></th>
          <th scope="col">Δ Storage overflow <small>(mm)</small></th><th scope="col">Δ Subsurface runoff <small>(mm)</small></th>
          <th scope="col">Rain at own runoff peak <small>(mm/h)</small></th></tr></thead>
        {batch.events.map(event => <tbody key={event.input.id}>
          <tr className="xe-event-heading"><th scope="rowgroup" colSpan={5}>{event.input.label}</th></tr>
          {mechanismEvidence(event).map((row, index) => <tr key={row.scheme}>
            <th scope="row"><SchemeBadge index={index}/> {row.scheme}</th>
            {[row.surfacePartitionDeltaMm, row.storageOverflowDeltaMm, row.subsurfaceDeltaMm].map((delta, column) =>
              <td key={column}>{index === 0 ? "Reference" : diagnosticValue(delta, true)}</td>)}
            <td>{event.rows[index].peakRunoffMmh === 0 ? "No positive peak" : diagnosticValue(row.peakRainMmh)}</td>
          </tr>)}
        </tbody>)}
      </table>
    </div>
    <p><a className="xe-source-link" href="#run-principles">Explore the runoff pathways in the single-event lab</a></p>
  </details>;
}

export default function CrossEventLab(props: CrossEventLabProps) {
  const { baseline, comparisons, conditions, customRain, restored, restoreInvalid } = props;
  const [selection, setSelection] = useState(() => new Set(restored?.eventIds ?? stormCases.map(input => input.id)));
  const [metric, setMetric] = useState<CrossEventMetric>(restored?.metric ?? "total");
  const otherCases = [uniformCase];
  if (customRain) otherCases.push({ id: "custom", label: customRain.title, forcing: customRain });
  const groups = [
    { title: "Storms", cases: stormCases },
    { title: "Drought windows", cases: droughtCases },
    { title: "Other inputs", cases: otherCases },
  ];
  const selected = groups.flatMap(group => group.cases.filter(input => selection.has(input.id)));
  const [result, setResult] = useState(() => restored ? calculateComparison() : { batch: null, error: "" });
  const [usingShared, setUsingShared] = useState(Boolean(restored));
  const [share, setShare] = useState<ShareFeedback | null>(null);
  const { batch, error } = result;
  const stale = batch !== null && !sameSetup(batch, selected, props);
  const shareFeedback = !stale && share?.batch === batch && share.metric === metric ? share : null;
  const showShared = usingShared && !restoreInvalid && !stale && batch !== null;

  function clearError() {
    setResult(previous => previous.error ? { ...previous, error: "" } : previous);
  }

  function toggle(id: string) {
    setSelection(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    clearError();
  }

  function setGroup(cases: readonly CrossEventCase[], checked: boolean) {
    setSelection(previous => {
      const ids = new Set(previous);
      for (const { id } of cases) {
        if (checked) ids.add(id);
        else ids.delete(id);
      }
      return ids;
    });
    clearError();
  }

  function calculateComparison() {
    try {
      return { batch: runCrossEvent(selected, baseline, comparisons, conditions), error: "" };
    } catch {
      return { batch: null, error: "The comparison could not be calculated. Check the selected rainfall inputs and try again." };
    }
  }

  function calculate() {
    setResult(calculateComparison());
    setUsingShared(false);
    setShare(null);
  }

  function download() {
    if (!batch || stale) return;
    try {
      clearError();
      downloadCrossEventCsv(batch);
    } catch {
      setResult(previous => ({ ...previous, error: "The CSV could not be downloaded. Try exporting the comparison again." }));
    }
  }

  async function copyComparison() {
    if (!batch || stale) return;
    let url: string;
    try {
      url = comparisonLink(batch, metric);
    } catch (error) {
      const message = error instanceof Error ? error.message : "The comparison could not be saved as a link.";
      setShare({ batch, metric, url: "", message });
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setShare({ batch, metric, url, message: "Cross-event link copied." });
    } catch {
      setShare({ batch, metric, url, message: "Select and copy the cross-event link below." });
    }
  }

  async function downloadReport(images: { bars: Blob; heatmap: Blob | null }) {
    if (!batch || stale) return;
    const url = comparisonLink(batch, metric);
    const bars = "grouped-bars.png";
    const heatmap = images.heatmap ? "difference-heatmap.png" : null;
    const files: { name: string; data: string | Blob }[] = [
      { name: "report.html", data: buildCrossEventReportHtml(batch, metric, url, { bars, heatmap }) },
      { name: bars, data: images.bars },
      { name: "cross-event-summary.csv", data: "\uFEFF" + buildCrossEventCsv(batch) },
      { name: "reproduce-link.txt", data: url + "\r\n" },
    ];
    if (images.heatmap && heatmap) files.push({ name: heatmap, data: images.heatmap });
    const zip = await makeZip(files);
    downloadBlob(zip, "noah-mp-cross-event-report", ".zip");
  }

  async function downloadPdf(images: { bars: Blob; heatmap: Blob | null }) {
    if (!batch || stale) return;
    const url = comparisonLink(batch, metric);
    const { buildCrossEventPdf } = await import("./cross-event-pdf");
    const pdf = await buildCrossEventPdf(batch, metric, url, images);
    downloadBlob(pdf, "noah-mp-cross-event-report", ".pdf");
  }

  return <section id="run-cross-events" className="ml-white-panel xe-panel" aria-labelledby="xe-title">
    <header className="xe-header">
      <h2 id="xe-title">Compare rainfall events</h2>
      <p>Apply the same soil conditions and runoff schemes to multiple rainfall inputs.</p>
    </header>
    <div className="xe-controls">
      <fieldset className="xe-selection">
        <legend>Rainfall inputs</legend>
        {groups.map(({ title, cases }) => {
          const allChecked = cases.every(input => selection.has(input.id));
          const groupAction = allChecked ? "Clear all" : "Select all";
          return <div key={title} className="xe-input-group">
            <div className="xe-group-header">
              <h3>{title}</h3>
              {cases.length > 1 && <button type="button" aria-label={`${groupAction} ${title.toLowerCase()}`}
                onClick={() => setGroup(cases, !allChecked)}>{groupAction}</button>}
            </div>
            <div className="xe-case-list">
              {cases.map(input => <label className="xe-case" key={input.id}>
                <input type="checkbox" checked={selection.has(input.id)} onChange={() => toggle(input.id)}/>
                <span>
                  <strong>{input.label}</strong>
                  <small><CaseSummary input={input} conditions={conditions}/></small>
                </span>
              </label>)}
            </div>
          </div>;
        })}
      </fieldset>
      <div className="xe-setup">
        <h3>Shared runoff setup</h3>
        <SetupSummary baseline={baseline} comparisons={comparisons} conditions={conditions}/>
        <p>Change schemes and soil settings in the runoff lab above.</p>
        <p className="xe-drought-note">Drought windows use station rainfall during documented regional droughts. The slider controls initial soil wetness. Simulated runoff can exceed rainfall when the column releases initial water storage.</p>
        <a className="xe-source-link" href="#event-sources">Rainfall and drought sources</a>
      </div>
    </div>
    <div className="xe-actions">
      <button className="ml-export-button xe-run" type="button" disabled={!selected.length} onClick={calculate}>
        <Play size={15} aria-hidden="true"/>{stale ? "Rerun comparison" : "Run comparison"}
      </button>
      <button className="ml-export-button" type="button" disabled={!batch || stale} onClick={download}>
        <Download size={15} aria-hidden="true"/>Cross-event CSV
      </button>
      <button className="ml-export-button" type="button" disabled={!batch || stale} onClick={() => void copyComparison()}>
        <Link2 size={15} aria-hidden="true"/>Copy cross-event link
      </button>
      <span className="xe-selected-count">{selected.length
        ? selected.length + (selected.length === 1 ? " input selected" : " inputs selected")
        : "Select at least one rainfall input."}</span>
    </div>
    {(shareFeedback || (batch && !stale && selection.has("custom"))) && <div className="ml-share-row">
      {shareFeedback && <p role={shareFeedback.url ? "status" : "alert"}>{shareFeedback.message}</p>}
      {selection.has("custom") && <p>The link includes the selected imported rainfall amounts and its event name.</p>}
      {shareFeedback?.url && <textarea rows={2} readOnly aria-label="Cross-event comparison link" value={shareFeedback.url}
        onFocus={event => event.currentTarget.select()}/>}
    </div>}
    {restoreInvalid && <p className="ml-export-error" role="alert">This cross-event link could not be restored. Check that you have the complete link.</p>}
    {error && <p className="ml-export-error" role="alert">{error}</p>}
    {stale && <p className="xe-stale" role="status">Inputs changed. The results below show the previous run. Rerun the comparison to update them and enable sharing and export.</p>}
    {batch && <div className="xe-results" id="run-cross-event-results" data-shared={showShared}>
      <header>
        <h3>{stale ? "Previous comparison" : "Comparison results"}</h3>
        <p role="status">{showShared && "Shared comparison loaded · "}{batch.events.length} rainfall {batch.events.length === 1 ? "input" : "inputs"} · {batch.comparisons.length + 1} {batch.comparisons.length === 0 ? "scheme" : "schemes"}</p>
      </header>
      <SetupSummary {...batch}/>
      <CrossEventCharts batch={batch} exportEnabled={!stale} metricKey={metric} onMetricChange={setMetric}
        onDownloadReport={downloadReport} onDownloadPdf={downloadPdf}/>
      <CrossEventTable batch={batch}/>
      <MechanismExplanation batch={batch}/>
    </div>}
    <p className="xe-method">
      Total runoff sums simulated surface and subsurface runoff over each window. Peak rate uses their sum at the model time step.
      Peak elapsed time runs from the start of the event to the end of the first peak step. Station and imported simulations stop at the end of the rainfall record.
      Uniform rainfall includes {drainHours} hours of drainage afterward. All runoff results come from the teaching soil column.
    </p>
  </section>;
}
