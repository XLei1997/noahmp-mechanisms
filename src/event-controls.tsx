import { useRef, useState } from "react";
import { BookOpen, CloudRain, Database, Download, Upload } from "lucide-react";
import { fixed } from "./controls";
import { dateAt, eventPeakTime, eventSource, importTemplate, parseRainEvent, rainCsv, rainStats, zhengzhouEvent } from "./rainfall";
import type { RainEvent } from "./rainfall";

type EventToolbarProps = {
  event: RainEvent | null;
  custom: RainEvent | null;
  onSelect: (event: RainEvent | null) => void;
  onImport: (event: RainEvent) => void;
  onPrinciples: () => void;
};

function downloadCsv(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], {type:"text/csv;charset=utf-8"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function EventToolbar({event,custom,onSelect,onImport,onPrinciples}:EventToolbarProps) {
  const input = useRef<HTMLInputElement>(null);
  const [message,setMessage] = useState<{text:string;ok:boolean}|null>(null);
  async function importFile(file:File) {
    setMessage(null);
    try {
      if(file.size>2_000_000)throw new Error("Choose a CSV under 2 MB and limit it to the event window.");
      const loaded=parseRainEvent(await file.text(),file.name);
      onImport(loaded);
      setMessage({text:"Loaded "+loaded.amounts.length+" rainfall intervals.",ok:true});
    } catch (error) {
      setMessage({text:error instanceof Error?error.message:"Unable to read the CSV.",ok:false});
    } finally {
      if(input.current)input.current.value="";
    }
  }
  return <div className="ml-forcing">
    <div className="ml-forcing-row">
      <div className="ml-forcing-choices" role="group" aria-label="Rainfall input">
        <button type="button" aria-pressed={!event} onClick={()=>onSelect(null)}>Uniform rainfall</button>
        <button type="button" aria-pressed={event?.id===zhengzhouEvent.id} onClick={()=>onSelect(zhengzhouEvent)}><CloudRain size={15}/>Zhengzhou storm</button>
        {custom&&<button type="button" aria-pressed={event?.id==="custom"} onClick={()=>onSelect(custom)}>Imported event</button>}
      </div>
      <a className="ml-principles-entry" href="#run-principles" onClick={onPrinciples}><BookOpen size={16}/>View principles</a>
    </div>
    <details className="ml-data-details">
      <summary><Database size={15}/>Rainfall sources and CSV</summary>
      <div className="ml-data-layout">
        <div>
          <h3>Observed rainfall</h3>
          <p>The 24 hourly rainfall amounts come from Zhang, Wang and Kong (2026), Supplementary Table S2. The State Council investigation report confirms the 24-hour total and peak hour.</p>
          <div className="ml-event-links">
            <a href={eventSource.supplement} target="_blank" rel="noreferrer">Supplementary data</a>
            <a href={eventSource.report} target="_blank" rel="noreferrer">Investigation report</a>
            <a href="#references">Citation and license</a>
            <button type="button" onClick={()=>downloadCsv(rainCsv(zhengzhouEvent),"zhengzhou-2021-rainfall-zhang-et-al-2026-s2.csv")}><Download size={14}/>Download rainfall CSV</button>
          </div>
        </div>
        <div>
          <h3>Import a rainfall event</h3>
          <p>Each row gives the interval start as <code>time</code> and total rainfall in mm as <code>precip_mm</code>. Use consecutive, equally spaced records. Timestamps without an offset are read as China Standard Time (UTC+08:00). Your browser processes the file locally.</p>
          <div className="ml-event-links">
            <button type="button" onClick={()=>downloadCsv(importTemplate,"rainfall-import-template.csv")}><Download size={14}/>Download CSV template</button>
            <button type="button" onClick={()=>input.current?.click()}><Upload size={14}/>Choose rainfall CSV</button>
            <input ref={input} type="file" accept=".csv,text/csv" aria-label="Import rainfall CSV" hidden onChange={e=>{
              const file=e.target.files?.[0];
              if(file)void importFile(file);
            }}/>
          </div>
          <p className="ml-event-requirements">A catchment-scale flood simulation also requires spatial rainfall, site and soil properties, initial soil moisture by layer, streamflow observations and a routing model.</p>
          {message&&<p className={message.ok?"ml-import-success":"ml-import-error"} role={message.ok?"status":"alert"}>{message.text}</p>}
        </div>
      </div>
    </details>
  </div>;
}

export function EventCard({event,onTime}: {event:RainEvent;onTime:(time:number)=>void}) {
  const stats=rainStats(event);
  const local=event.id==="zhengzhou-2021";
  return <section className="ml-event-card" aria-label="Current rainfall event">
    <div className="ml-event-card-head">
      <div className="ml-event-icon"><CloudRain size={21}/></div>
      <div>
        <h2>{event.title}</h2>
        <p>{event.location} · {local?"hourly observations":event.intervalMinutes+"-minute intervals"}</p>
      </div>
      <button type="button" className="ml-jump-peak" onClick={()=>onTime(eventPeakTime(event))}>Jump to {local?"peak hour":"peak interval"}</button>
    </div>
    <div className="ml-event-facts">
      <div><span>Total rainfall</span><strong>{fixed(stats.total,local?1:2)} <small>mm</small></strong></div>
      <div><span>{local?"Peak hourly intensity":"Peak interval intensity"}</span><strong>{fixed(stats.peakRate,local?1:2)} <small>mm/h</small></strong></div>
      <div><span>Record window (UTC+08:00)</span><strong className="ml-dates">{dateAt(event,0)} to {dateAt(event,stats.end)}</strong></div>
    </div>
    <p className="ml-event-evidence">
      {local?<a href={eventSource.paper} target="_blank" rel="noreferrer">Rainfall data from Zhang et al. (2026), Table S2</a>:"Imported rainfall. Source and representativeness need verification."}
      <span>Runoff comes from a teaching soil column with assumed initial soil conditions.</span>
    </p>
  </section>;
}
