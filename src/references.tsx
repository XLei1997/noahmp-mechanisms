import { eventSource } from "./rainfall";
import { manualUrl, paperUrl, repositoryUrl } from "./schemes";

export default function References() {
  return (
    <section className="ml-white-panel ml-references" id="references" aria-labelledby="references-title">
      <h2 id="references-title">Sources and licenses</h2>
      <div className="ml-reference-grid">
        <div>
          <h3>Zhengzhou rainfall</h3>
          <p>
            Rainfall is transcribed from Supplementary Table S2 by Chunxia Zhang, Ziyu Wang and Nana Kong (2026).
            The demo selects 24 hourly observations, formats interval-start times in UTC+08:00 and retains the original rainfall amounts.
            The source article is licensed under CC BY 4.0.
          </p>
          <div className="ml-sources">
            <a href={eventSource.paper} target="_blank" rel="noreferrer">Water 18(19), 2428 · doi:10.3390/w18192428</a>
            <a href={eventSource.supplement} target="_blank" rel="noreferrer">Supplementary Table S2</a>
            <a href={eventSource.license} target="_blank" rel="noreferrer">CC BY 4.0</a>
            <a href={eventSource.report} target="_blank" rel="noreferrer">State Council investigation report (2022)</a>
          </div>
        </div>
        <div>
          <h3>Noah-MP methods</h3>
          <p>
            The process illustrations and browser calculations are educational approximations based on the published model description.
            The National Center for Atmospheric Research developed Noah-MP with university partners.
          </p>
          <div className="ml-sources">
            <a href={manualUrl} target="_blank" rel="noreferrer">Technical note NCAR/TN-575+STR (He et al., 2023)</a>
            <a href={paperUrl} target="_blank" rel="noreferrer">Model description (He et al., 2023)</a>
            <a href={repositoryUrl} target="_blank" rel="noreferrer">NCAR community repository</a>
            <a href={repositoryUrl+"/blob/master/LICENSE.txt"} target="_blank" rel="noreferrer">UCAR software terms</a>
          </div>
        </div>
        <div>
          <h3>Website software</h3>
          <p>The charts and soil sections are drawn for this demo. Interface icons come from Lucide.</p>
          <div className="ml-sources">
            <a href="./third-party-licenses.md">Bundled dependency notices</a>
            <a href="./vite-license.txt">Vite MIT notice</a>
          </div>
        </div>
      </div>
    </section>
  );
}
