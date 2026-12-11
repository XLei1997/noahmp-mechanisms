import { useRef, useState } from "react";
import { BookOpen, CloudRain, Database, Download, Upload } from "lucide-react";
import { fixed } from "./controls";
import { useTranslation } from "./i18n";
import { localizeEvent } from "./localize-data";
import { dateAt, eventPeakTime, parseRainEvent, rainCsv, rainfallTemplate, rainStats } from "./rainfall";
import type { ObservedRainEvent, RainEvent } from "./rainfall";
import { droughtEvents, observedEvents, stormEvents } from "./observed-events";

type EventToolbarProps = {
  event: RainEvent | null;
  custom: RainEvent | null;
  onSelect: (event: RainEvent | null) => void;
  onImport: (event: RainEvent) => void;
  onPrinciples: () => void;
};

function rainfallImportError(message: string) {
  const fixedMessages: Record<string, string> = {
    "Choose a CSV under 2 MB and limit it to the event window.": "请选择小于 2 MB 的 CSV，仅包含事件时段。",
    "Use the template header time,precip_mm.": "请使用模板表头 时间,降水量_mm 或 time,precip_mm。",
    "Provide at least two consecutive records to determine the sampling interval.": "请提供至少两条连续记录，以确定观测间隔。",
    "Limit the event window to seven days.": "事件窗口最长为七天。",
    "Use consecutive, equally spaced timestamps in chronological order. Check for duplicates, missing records, or irregular intervals.": "请按时间顺序填写连续、等间隔的时间戳，并检查重复、缺测或不等间隔的记录。",
    "Rainfall exceeds the numeric range. Check the units and values.": "雨量超出可计算的数值范围，请核对单位和数值。",
  };
  const row = /^Row (\d+)/u.exec(message);
  if (row && message.includes("needs a timestamp")) return "第 " + row[1] + " 行应包含时间戳和降雨量。观测无降雨时填 0，导入前请核查缺测记录。";
  if (row && message.includes("invalid timestamp")) return "第 " + row[1] + " 行时间戳无效。请使用 YYYY-MM-DD HH:mm 表示区间起点。";
  if (row && message.includes("nonnegative rainfall")) return "第 " + row[1] + " 行应填写以 mm 为单位的非负降雨量。";
  return fixedMessages[message] ?? "无法读取 CSV。";
}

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
  const { language, t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [message,setMessage] = useState<{count:number}|{error:string}|null>(null);
  const display = event ? localizeEvent(event, language) : null;
  async function importFile(file:File) {
    setMessage(null);
    try {
      if(file.size>2_000_000)throw new Error("Choose a CSV under 2 MB and limit it to the event window.");
      const loaded=parseRainEvent(await file.text(),file.name);
      onImport(loaded);
      setMessage({count:loaded.amounts.length});
    } catch (error) {
      setMessage({error:error instanceof Error?error.message:"Unable to read the CSV."});
    } finally {
      if(input.current)input.current.value="";
    }
  }
  return <div className="ml-forcing">
    <div className="ml-forcing-row">
      <label className="ml-event-picker">
        <span>{t("Rainfall input","降雨输入")}</span>
        <select value={event?.id ?? "demo"} onChange={change=>{
          const id = change.target.value;
          onSelect(id === "custom" ? custom : observedEvents.find(item => item.id === id) ?? null);
        }}>
          <optgroup label={t("Observed storms","暴雨观测")}>
            {stormEvents.map(item => <option key={item.id} value={item.id}>{localizeEvent(item, language).shortTitle}</option>)}
          </optgroup>
          <optgroup label={t("Observed drought-period rainfall","干旱时段降雨观测")}>
            {droughtEvents.map(item => <option key={item.id} value={item.id}>{localizeEvent(item, language).shortTitle}</option>)}
          </optgroup>
          <optgroup label={t("Other inputs","其他输入")}>
            <option value="demo">{t("Uniform rainfall","均匀降雨")}</option>
            {custom && <option value="custom">{t("Imported event","导入事件")}</option>}
          </optgroup>
        </select>
      </label>
      <a className="ml-principles-entry" href="#run-principles" onClick={onPrinciples}><BookOpen size={16}/>{t("View principles","查看原理")}</a>
    </div>
    <details className="ml-data-details">
      <summary><Database size={15}/>{t("Rainfall sources and CSV","降雨来源与 CSV")}</summary>
      <div className="ml-data-layout">
        <div>
          <h3>{display?.source ? t("Observed rainfall and station record","实测降雨和站点记录") : t("Current rainfall input","当前降雨输入")}</h3>
          <p>{display?.source?.method ?? (event ? t("The station and provenance of the imported values are unconfirmed.","导入数据的站点和来源待确认。") : t("Uniform rainfall uses the intensity and duration set in the controls.","均匀降雨采用输入设置中的强度和历时。"))}</p>
          {display?.source && <p>{display.source.credit}</p>}
          <div className="ml-event-links">
            {display?.source && <RainSourceLinks source={display.source}/>}
            {event && <button type="button" onClick={()=>downloadCsv(rainCsv(event,language),event.id+t("-rainfall.csv","-降雨.csv"))}><Download size={14}/>{t("Download rainfall CSV","下载降雨 CSV")}</button>}
            <a href="#event-sources">{t("All event sources","所有事件的数据来源")}</a>
          </div>
        </div>
        <div>
          <h3>{t("Import a rainfall event","导入降雨事件")}</h3>
          <p>{language==="en"
            ? <>Each row gives the interval start as <code>time</code> and total rainfall in mm as <code>precip_mm</code>. Use consecutive, equally spaced records. Downloads include explicit UTC timestamps. Imports interpret times with no offset as UTC+08:00 and process the file locally.</>
            : <>每行的 <code>时间</code> 表示区间起始时间，<code>降水量_mm</code> 表示区间累计雨量（mm）。请使用连续、等间隔记录。下载文件标注 UTC，导入时缺少时区的记录按 UTC+08:00 解析，文件在本地处理。</>}</p>
          <div className="ml-event-links">
            <button type="button" onClick={()=>downloadCsv(rainfallTemplate(language),t("rainfall-import-template.csv","降雨导入模板.csv"))}><Download size={14}/>{t("Download CSV template","下载 CSV 模板")}</button>
            <button type="button" onClick={()=>input.current?.click()}><Upload size={14}/>{t("Choose rainfall CSV","选择降雨 CSV")}</button>
            <input ref={input} type="file" accept=".csv,text/csv" aria-label={t("Import rainfall CSV","导入降雨 CSV")} hidden onChange={e=>{
              const file=e.target.files?.[0];
              if(file)void importFile(file);
            }}/>
          </div>
          <p className="ml-event-requirements">{t("A catchment-scale flood simulation also requires spatial rainfall, site and soil properties, initial soil moisture by layer, streamflow observations and a routing model.","流域洪水模拟还需要降雨的空间分布、站点和土壤属性、各层初始土壤含水量、河道流量观测及汇流模型。")}</p>
          {message&&("count" in message
            ? <p className="ml-import-success" role="status">{t("Loaded "+message.count+" rainfall intervals.","已载入 "+message.count+" 个降雨时段。")}</p>
            : <p className="ml-import-error" role="alert">{t(message.error,rainfallImportError(message.error))}</p>)}
        </div>
      </div>
    </details>
  </div>;
}

export function EventCard({event,onTime}: {event:RainEvent;onTime:(time:number)=>void}) {
  const { language, t } = useTranslation();
  const display = localizeEvent(event, language);
  const stats=rainStats(event);
  const hourly = event.intervalMinutes === 60;
  const intervalLabel = hourly ? t("Hourly","逐小时") : t(event.intervalMinutes + "-minute",event.intervalMinutes + " 分钟");
  return <section className="ml-event-card" aria-label={t("Current rainfall event","当前降雨事件")}>
    <div className="ml-event-card-head">
      <div className="ml-event-icon"><CloudRain size={21}/></div>
      <div>
        <h2>{display.title}</h2>
        <p>{display.location} · {intervalLabel} {event.source ? t("observations","观测") : t("intervals","间隔")}</p>
      </div>
      <button type="button" className="ml-jump-peak" onClick={()=>onTime(eventPeakTime(event))}>{hourly?t("Jump to peak hour","跳至雨强峰值时刻"):t("Jump to peak interval","跳至雨强峰值时段")}</button>
    </div>
    <div className="ml-event-facts">
      <div><span>{t("Rainfall in this window","时段降雨量")}</span><strong>{fixed(stats.total,event.precision)} <small>mm</small></strong></div>
      <div><span>{hourly?t("Peak hourly intensity","最大小时雨强"):t("Peak interval intensity","时段峰值雨强")}</span><strong>{fixed(stats.peakRate,event.precision)} <small>mm/h</small></strong></div>
      <div><span>{t("Record window","记录时段")} ({display.clockLabel})</span><strong className="ml-dates">{dateAt(event,0)} {t("to","至")} {dateAt(event,stats.end)}</strong></div>
    </div>
    {display.context && <p className="ml-event-context">{display.context}</p>}
    <p className="ml-event-evidence">
      {display.source ? <a href={display.source.url} target="_blank" rel="noreferrer">{display.source.label}</a> : t("Imported rainfall. Source and representativeness need verification.","导入降雨的来源和代表性待核验。")}
      <span>{t("Runoff comes from a teaching soil column with assumed initial soil conditions.","径流由教学土柱模拟，初始土壤条件为设定值。")}</span>
    </p>
  </section>;
}
