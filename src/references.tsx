import { droughtEvents, observedEvents } from "./observed-events";
import { RainSourceLinks } from "./event-controls";
import { manualUrl, paperUrl } from "./schemes";
import { releaseUrl, revision, snowReferences, upstreamFile, version } from "./model-baseline";

export default function References() {
  return (
    <section className="ml-white-panel ml-references" id="references" aria-labelledby="references-title">
      <h2 id="references-title">Sources and licenses</h2>
      <div className="ml-reference-grid">
        <section className="ml-reference-events" aria-labelledby="event-sources">
          <h3 id="event-sources">Rainfall data and attribution</h3>
          <div className="ml-reference-event-grid">
            {observedEvents.map(event =>
              <article key={event.id}>
                <h4>{event.shortTitle}</h4>
                {droughtEvents.includes(event) && <p>{event.context}</p>}
                <p>{event.source.credit}</p>
                <div className="ml-sources"><RainSourceLinks source={event.source}/></div>
              </article>
            )}
          </div>
        </section>
        <div>
          <h3>Noah-MP methods</h3>
          <p>
            Ground snow cover, snow compaction, snow albedo and rain–snow partitioning use selected Fortran routines from Noah-MP {version} ({revision.slice(0,10)}).
            The runoff, canopy-gap and evaporation-resistance comparisons use teaching calculations.
          </p>
          <div className="ml-sources">
            <a href={releaseUrl} target="_blank" rel="noreferrer">NCAR release {version}</a>
            <a href={manualUrl} target="_blank" rel="noreferrer">V5.0 technical note (He et al., 2023)</a>
            <a href={paperUrl} target="_blank" rel="noreferrer">V5.0 model description (He et al., 2023)</a>
          </div>
        </div>
        <div>
          <h3>Snow scheme papers</h3>
          <div className="ml-sources">
            <a href="https://doi.org/10.1029/2007JD008674" target="_blank" rel="noreferrer">Ground snow cover · Niu and Yang (2007)</a>
            <a href={snowReferences.cover.url} target="_blank" rel="noreferrer">Scale-aware snow cover · {snowReferences.cover.label}</a>
            <a href={snowReferences.compaction.url} target="_blank" rel="noreferrer">Snow compaction · {snowReferences.compaction.label}</a>
            <a href={snowReferences.snicar.url} target="_blank" rel="noreferrer">SNICAR snow albedo · {snowReferences.snicar.label}</a>
          </div>
        </div>
        <div className="ml-software-notices">
          <h3>Software and illustrations</h3>
          <p>The charts and process scenes were drawn for this demo. Interface icons come from Lucide.</p>
          <p>The Noah-MP modeling system was developed at the National Center for Atmospheric Research (NCAR) with collaborations from university partners. NCAR is sponsored by the United States National Science Foundation.</p>
          <div className="ml-sources">
            <a href={upstreamFile("LICENSE.txt")} target="_blank" rel="noreferrer">UCAR software terms</a>
            <a href="./third-party-licenses.md">Bundled dependency notices</a>
            <a href="./vite-license.txt">Vite MIT notice</a>
          </div>
        </div>
      </div>
    </section>
  );
}
