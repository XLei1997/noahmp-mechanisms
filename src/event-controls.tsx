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
      if(file.size>2_000_000)throw new Error("请用小于 2 MB 的 CSV，只保留相应事件时段。");
      const loaded=parseRainEvent(await file.text(),file.name);
      onImport(loaded);
      setMessage({text:"已载入 "+loaded.amounts.length+" 个降雨时段。",ok:true});
    } catch (error) {
      setMessage({text:error instanceof Error?error.message:"无法读取 CSV。",ok:false});
    } finally {
      if(input.current)input.current.value="";
    }
  }
  return <div className="ml-forcing">
    <div className="ml-forcing-row">
      <div className="ml-forcing-choices" role="group" aria-label="降雨输入">
        <button type="button" aria-pressed={!event} onClick={()=>onSelect(null)}>教学匀雨</button>
        <button type="button" aria-pressed={event?.id===zhengzhouEvent.id} onClick={()=>onSelect(zhengzhouEvent)}><CloudRain size={15}/>郑州「7·20」实测雨量</button>
        {custom&&<button type="button" aria-pressed={event?.id==="custom"} onClick={()=>onSelect(custom)}>我的降雨事件</button>}
      </div>
      <a className="ml-principles-entry" href="#run-principles" onClick={onPrinciples}><BookOpen size={16}/>看原理</a>
    </div>
    <details className="ml-data-details">
      <summary><Database size={15}/>数据来源与导入</summary>
      <div className="ml-data-layout">
        <div>
          <h3>公开数据</h3>
          <p>已收录郑州国家气象站 24 小时降水记录。逐时序列来自 Zhang 等（2026）附表 S2，24 小时总量与峰值时段已核对国务院调查组发布的雨情。</p>
          <div className="ml-event-links">
            <a href={eventSource.supplement} target="_blank" rel="noreferrer">论文数据附表</a>
            <a href={eventSource.report} target="_blank" rel="noreferrer">官方雨情</a>
            <button type="button" onClick={()=>downloadCsv(rainCsv(zhengzhouEvent),"郑州720-24小时站点雨量.csv")}><Download size={14}/>下载演示雨量</button>
          </div>
        </div>
        <div>
          <h3>导入你选定的事件</h3>
          <p>CSV 每行填写时段起点 <code>time</code> 和该时段累计雨量 <code>precip_mm</code>（mm）。使用连续等间隔记录。时间未带时区时按北京时间读取。导入文件只在本页计算。</p>
          <div className="ml-event-links">
            <button type="button" onClick={()=>downloadCsv(importTemplate,"降雨导入模板.csv")}><Download size={14}/>下载 CSV 模板</button>
            <button type="button" onClick={()=>input.current?.click()}><Upload size={14}/>选择降雨 CSV</button>
            <input ref={input} type="file" accept=".csv,text/csv" aria-label="导入降雨 CSV" hidden onChange={e=>{
              const file=e.target.files?.[0];
              if(file)void importFile(file);
            }}/>
          </div>
          <p className="ml-event-requirements"><strong>复现流域洪水需另补</strong> 站点或网格位置、前期分层土壤含水量、土壤水力参数、空间雨场、流域出口流量及相应的汇流条件。</p>
          {message&&<p className={message.ok?"ml-import-success":"ml-import-error"} role={message.ok?"status":"alert"}>{message.text}</p>}
        </div>
      </div>
    </details>
  </div>;
}

export function EventCard({event,onTime}: {event:RainEvent;onTime:(time:number)=>void}) {
  const stats=rainStats(event);
  const local=event.id==="zhengzhou-2021";
  return <section className="ml-event-card" aria-label="当前真实事件的降雨资料">
    <div className="ml-event-card-head">
      <div className="ml-event-icon"><CloudRain size={21}/></div>
      <div>
        <h2>{event.title}</h2>
        <p>{local?"郑州国家气象站 · 逐小时实测":event.location+" · "+event.intervalMinutes+" 分钟间隔"}</p>
      </div>
      <button type="button" className="ml-jump-peak" onClick={()=>onTime(eventPeakTime(event))}>跳到{local?"最强一小时":"最大雨强时段"}</button>
    </div>
    <div className="ml-event-facts">
      <div><span>窗口总雨量</span><strong>{fixed(stats.total,local?1:2)} <small>mm</small></strong></div>
      <div><span>{local?"最大小时雨强":"最大时段平均雨强"}</span><strong>{fixed(stats.peakRate,local?1:2)} <small>mm/h</small></strong></div>
      <div><span>数据窗口（北京时间）</span><strong className="ml-dates">{dateAt(event,0)} 至 {dateAt(event,stats.end)}</strong></div>
    </div>
    <p className="ml-event-evidence">
      {local?<a href={eventSource.paper} target="_blank" rel="noreferrer">雨量出处：Zhang 等（2026）附表 S2</a>:"雨量出处：用户导入，来源和代表性待核对"}
      <span>土壤初始条件为教学设定，产流由演示土柱计算。</span>
    </p>
  </section>;
}
