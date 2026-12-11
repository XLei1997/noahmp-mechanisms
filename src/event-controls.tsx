import { useRef, useState } from "react";
import { BookOpen, CloudRain, Database, Download, Upload } from "lucide-react";
import { fixed } from "./controls";
import { dateAt, eventPeakTime, importTemplate, parseRainEvent, rainCsv, rainStats } from "./rainfall";
import type { ObservedRainEvent, RainEvent } from "./rainfall";
import { droughtEvents, observedEvents, stormEvents } from "./observed-events";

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

export function RainSourceLinks({ source }: { source: ObservedRainEvent["source"] }) {
  return <>
    <a href={source.url} target="_blank" rel="noreferrer">{source.label}</a>
    {source.links?.map(link => <a key={link.url} href={link.url} target="_blank" rel="noreferrer">{link.label}</a>)}
  </>;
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
      <label className="ml-event-picker">
        <span>Rainfall input</span>
        <select value={event?.id ?? "demo"} onChange={change=>{
          const id = change.target.value;
          onSelect(id === "custom" ? custom : observedEvents.find(item => item.id === id) ?? null);
        }}>
          <optgroup label="Observed storms">
            {stormEvents.map(item => <option key={item.id} value={item.id}>{item.shortTitle}</option>)}
          </optgroup>
          <optgroup label="Observed drought-period rainfall">
            {droughtEvents.map(item => <option key={item.id} value={item.id}>{item.shortTitle}</option>)}
          </optgroup>
          <optgroup label="Other inputs">
            <option value="demo">Uniform rainfall</option>
            {custom && <option value="custom">Imported event</option>}
          </optgroup>
        </select>
      </label>
      <a className="ml-principles-entry" href="#run-principles" onClick={onPrinciples}><BookOpen size={16}/>View principles</a>
    </div>
    <details className="ml-data-details">
      <summary><Database size={15}/>Rainfall sources and CSV</summary>
      <div className="ml-data-layout">
        <div>
          <h3>{event?.source ? "Observed rainfall and station record" : "Current rainfall input"}</h3>
          <p>{event?.source?.method ?? (event ? "The station and provenance of the imported values are unconfirmed." : "Uniform rainfall uses the intensity and duration set in the controls.")}</p>
          {event?.source && <p>{event.source.credit}</p>}
          <div className="ml-event-links">
            {event?.source && <RainSourceLinks source={event.source}/>}
            {event && <button type="button" onClick={()=>downloadCsv(rainCsv(event),event.id+"-rainfall.csv")}><Download size={14}/>Download rainfall CSV</button>}
            <a href="#event-sources">All event sources</a>
          </div>
        </div>
        <div>
          <h3>Import a rainfall event</h3>
          <p>Each row gives the interval start as <code>time</code> and total rainfall in mm as <code>precip_mm</code>. Use consecutive, equally spaced records. Downloads include explicit UTC timestamps. Imports interpret times with no offset as UTC+08:00 and process the file locally.</p>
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
  const hourly = event.intervalMinutes === 60;
  const intervalLabel = hourly ? "Hourly" : event.intervalMinutes + "-minute";
  return <section className="ml-event-card" aria-label="Current rainfall event">
    <div className="ml-event-card-head">
      <div className="ml-event-icon"><CloudRain size={21}/></div>
      <div>
        <h2>{event.title}</h2>
        <p>{event.location} · {intervalLabel} {event.source ? "observations" : "intervals"}</p>
      </div>
      <button type="button" className="ml-jump-peak" onClick={()=>onTime(eventPeakTime(event))}>Jump to {hourly?"peak hour":"peak interval"}</button>
    </div>
    <div className="ml-event-facts">
      <div><span>Rainfall in this window</span><strong>{fixed(stats.total,event.precision)} <small>mm</small></strong></div>
      <div><span>{hourly?"Peak hourly intensity":"Peak interval intensity"}</span><strong>{fixed(stats.peakRate,event.precision)} <small>mm/h</small></strong></div>
      <div><span>Record window ({event.clockLabel})</span><strong className="ml-dates">{dateAt(event,0)} to {dateAt(event,stats.end)}</strong></div>
    </div>
    {event.context && <p className="ml-event-context">{event.context}</p>}
    <p className="ml-event-evidence">
      {event.source ? <a href={event.source.url} target="_blank" rel="noreferrer">{event.source.label}</a> : "Imported rainfall. Source and representativeness need verification."}
      <span>Runoff comes from a teaching soil column with assumed initial soil conditions.</span>
    </p>
  </section>;
}
