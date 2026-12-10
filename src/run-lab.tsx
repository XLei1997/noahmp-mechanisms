import { useEffect, useMemo, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, CloudRain, Compass, Droplets, GitCompare, Pause, Play, RotateCcw } from "lucide-react";
import { Range, SchemeMark, Select, fixed } from "./controls";
import { EventCard, EventToolbar } from "./event-controls";
import Plot from "./plot";
import type { DataLine } from "./plot";
import { dateAt, eventPeakTime, rainStats, zhengzhouEvent } from "./rainfall";
import type { RainEvent } from "./rainfall";
import RunPrinciples from "./run-principles";
import { drainHours, runoffStep, scenarios, simulateRunoff } from "./runoff";
import type { Boundary, Conditions, RunFrame } from "./runoff";
import { manualUrl, paperUrl, repositoryUrl, runSchemes, schemeOptions } from "./schemes";
import type { RunId } from "./schemes";
import Terrain, { colors, defaultCamera } from "./terrain";
import type { Camera, Flow } from "./terrain";

const flowLabels: Record<Flow,string> = {
  rain: "降雨", infiltration: "入渗", surface: "地表径流", subsurface: "地下径流", lateral: "侧向交换",
};
const flowDescriptions: Record<Flow,string> = {
  rain: "两侧获得相同的地表液态来水。",
  infiltration: "入渗水进入土壤，可在土层间重新分配。含水层方案还可获得土壤补给。",
  surface: "地表径流由方案分配的产流和超过表层可接纳量的溢流构成。箭头表示流向，数值是网格平均水深通量。",
  subsurface: "方案决定地下出口的闭合关系，例如土柱底部自由排水或向河道排泄。",
  lateral: "只在 RUN5 示意边界启用时显示。流入取正，流出取负。",
};
const comparePresets: {name:string;a:RunId;b:RunId}[] = [
  {name:"超渗 / 水位",a:"RUN3",b:"RUN1"},
  {name:"预报 / 诊断水位",a:"RUN1",b:"RUN2"},
  {name:"VIC / 动态 VIC",a:"RUN6",b:"RUN8"},
];
const metrics = ["总产流","地表径流","地下径流","入渗","储水变化"] as const;
type Metric = typeof metrics[number];
const plotColors = ["#087e69","#ae621b"];

function Scene({side,id,onSelect,frame,camera,rotate,focus}:{
  side:"A"|"B";id:RunId;onSelect:(id:RunId)=>void;frame:RunFrame;camera:Camera;rotate:(yaw:number,tilt:number)=>void;focus:Flow|null;
}){
  const scheme=runSchemes[id];
  return <article className="ml-scene">
    <div className="ml-scheme-select"><SchemeMark side={side}/>
      <select aria-label={side+" 方案"} value={id} onChange={event=>onSelect(event.target.value as RunId)}>
        {schemeOptions.map(s=><option key={s.id} value={s.id}>{s.id} · {s.name}</option>)}
      </select>
    </div>
    <div className="ml-scene-subtitle">{scheme.family}</div>
    <Terrain frame={frame} camera={camera} onRotate={rotate} focus={focus}
      label={id+" 土柱立体剖面，地表径流 "+fixed(frame.surface)+"、入渗 "+fixed(frame.infiltration)+"、地下径流 "+fixed(frame.subsurface)+" 毫米每小时"}/>
    <div className="ml-scene-metrics">
      {(["surface","infiltration","subsurface"] as const).map(flow=><div key={flow}>
        <span><i style={{background:colors[flow]}}/>{flowLabels[flow]}</span>
        <strong data-testid={side+"-"+flow}>{fixed(frame[flow])}</strong><small> mm/h</small>
      </div>)}
    </div>
    <div className="ml-state-line">
      {frame.depth!=null && <span>水位埋深 <b>{fixed(frame.depth,2)} m</b></span>}
      {frame.area!=null && <span>饱和面积 <b>{fixed(frame.area*100,1)}%</b></span>}
      {frame.effectiveInfiltration!=null && <span>{id==="RUN3"?"有效入渗容量":"Philip 型入渗能力"} <b>{fixed(frame.effectiveInfiltration)} mm/h</b></span>}
      {frame.depth==null&&frame.area==null&&frame.effectiveInfiltration==null&&<span>浅层相对湿润度 <b>{fixed(frame.water[0]*100,1)}%</b></span>}
      {frame.saturationExcess!=null&&frame.infiltrationExcess!=null&&<span>饱和超量 <b>{fixed(frame.saturationExcess)}</b> + 入渗超量 <b>{fixed(frame.infiltrationExcess)} mm/h</b></span>}
      {frame.storageOverflow>=.05&&frame.saturationExcess==null&&<span>地表径流分量 <b>{fixed(frame.partitionRunoff)}</b> + 储水上限溢流 <b>{fixed(frame.storageOverflow)} mm/h</b></span>}
      {frame.storageOverflow>=.05&&frame.saturationExcess!=null&&<span>另有储水上限溢流 <b>{fixed(frame.storageOverflow)} mm/h</b></span>}
      {id==="RUN5"&&<span>邻格交换 <b>{fixed(frame.lateral)} mm/h</b></span>}
    </div>
  </article>;
}

function Budget({a,b,ids,showLateral}: {a:RunFrame;b:RunFrame;ids:[RunId,RunId];showLateral:boolean}){
  const fields=[
    ["累计降雨","rain"],
    ["地表径流","surface"],
    ["地下径流","subsurface"],
    ["储水变化","storage"],
    ...(showLateral?[["侧向净流入","lateral"]]:[]),
    ["收支残差","residual"],
  ] as [string,keyof RunFrame["totals"]][];
  return <section className="ml-white-panel ml-budget" aria-label="累计水量收支">
    <div className="ml-panel-heading"><div><h3>累计水量收支</h3><p>0–{fixed(a.time,2)} h，单位为 mm</p></div><Droplets size={20}/></div>
    <div className="ml-budget-table-wrap">
      <table><thead><tr><th>水量项</th><th>A · {ids[0]}</th><th>B · {ids[1]}</th></tr></thead>
        <tbody>{fields.map(([label,k])=><tr key={k}><th scope="row">{label}</th><td>{fixed(a.totals[k],k==="residual"?3:1)}</td><td>{fixed(b.totals[k],k==="residual"?3:1)}</td></tr>)}</tbody>
      </table>
    </div>
    <p className="ml-budget-note">降雨{showLateral?"＋侧向净流入":""}＝地表径流＋地下径流＋储水变化。入渗是内部转移。负储水变化表示初始储水也在排泄。</p>
  </section>;
}

function valueAt(frame:RunFrame, metric:Metric,cumulative:boolean) {
  const display=cumulative||metric==="储水变化" ? frame.totals : frame;
  if(metric==="地表径流")return display.surface;
  if(metric==="地下径流")return display.subsurface;
  if(metric==="入渗")return display.infiltration;
  if(metric==="储水变化")return frame.totals.storage;
  return display.surface+display.subsurface;
}

export default function RunLab({initialRealEvent=false}:{initialRealEvent?:boolean}){
  const [conditions,setConditions]=useState<Conditions>({...scenarios[0],boundary:"closed"});
  const [forcing,setForcing]=useState<RainEvent|null>(initialRealEvent?zhengzhouEvent:null);
  const [customRain,setCustomRain]=useState<RainEvent|null>(null);
  const [a,setA]=useState<RunId>("RUN3"),[b,setB]=useState<RunId>("RUN1");
  const [time,setTime]=useState(initialRealEvent?eventPeakTime(zhengzhouEvent):.75),[playing,setPlaying]=useState(false),[speed,setSpeed]=useState(1);
  const [camera,setCamera]=useState<Camera>(defaultCamera),[focus,setFocus]=useState<Flow|null>(null);
  const [metric,setMetric]=useState<Metric>("总产流"),[cumulative,setCumulative]=useState(false);
  const frames=useMemo(()=>[simulateRunoff(conditions,a,forcing??undefined),simulateRunoff(conditions,b,forcing??undefined)] as const,[conditions,a,b,forcing]);
  const step=runoffStep(forcing??undefined);
  const end=frames[0].at(-1)!.time;
  const frameIndex=Math.min(frames[0].length-1,Math.max(0,Math.round(time/step)));
  const currentA=frames[0][frameIndex],currentB=frames[1][frameIndex];
  const includeLateral=(a==="RUN5"||b==="RUN5")&&conditions.boundary!=="closed";
  const hasMMF=a==="RUN5"||b==="RUN5";
  const inStorm=currentA.rain>1e-8;
  const eventClock=forcing?dateAt(forcing,currentA.time):null;
  const clock=eventClock ? eventClock+"（北京时间，时步末）" : "第 "+fixed(currentA.time,2)+" 小时";
  const stageState=frameIndex===0 ? "输入起点" : forcing&&frameIndex===frames[0].length-1 ? "数据窗口终点" : inStorm?"降雨中":forcing?"记录无雨":"停雨后";
  const activePreset=scenarios.find(s=>s.rain===conditions.rain&&s.wetness===conditions.wetness&&s.duration===conditions.duration&&s.conductivity===conditions.conductivity)?.name;
  const series=useMemo<DataLine[]>(()=>frames.map((path,i)=>({label:i===0?a:b,color:plotColors[i],xs:path.map(frame=>frame.time),
    values:path.map(frame=>valueAt(frame,metric,cumulative))
  })),[frames,a,b,metric,cumulative]);
  const rainSeries=useMemo<DataLine[]>(()=>{
    if(!forcing)return [];
    const interval=forcing.intervalMinutes/60;
    return [{
      label:"输入雨强",color:"#8dc7d4",binHours:interval,
      xs:forcing.amounts.map((_,index)=>index*interval),values:forcing.amounts.map(amount=>amount/interval),
    }];
  },[forcing]);
  useEffect(()=>{
    if(!playing)return;
    let previous=performance.now();
    const timer=window.setInterval(()=>{
      const now=performance.now();
      const increment=Math.min(.12,(now-previous)/1000)*Math.max(.58,end/23)*speed;
      previous=now;
      setTime(t=>Math.min(end,t+increment));
    },50);
    return()=>window.clearInterval(timer);
  },[playing,end,speed]);
  useEffect(()=>{if(time>=end&&playing)setPlaying(false);},[time,end,playing]);

  function tune(key:keyof Conditions, value:number|Boundary){
    setPlaying(false);
    setConditions(old=>({...old,[key]:value}));
    if(key==="duration"&&!forcing)setTime(t=>Math.min(t,Number(value)+drainHours));
  }
  function scrub(value:number){
    setPlaying(false);
    setTime(Math.max(0,Math.min(end,Math.round(value/step)*step)));
  }
  function selectForcing(event: RainEvent|null){
    setPlaying(false);
    setForcing(event);
    setTime(event?eventPeakTime(event):Math.min(.75,conditions.duration));
  }
  function importForcing(event:RainEvent){
    setCustomRain(event);
    selectForcing(event);
  }
  function togglePlayback(){
    if(playing){setPlaying(false);return;}
    if(time>=end)setTime(0);
    setPlaying(true);
  }
  function rotate(x:number,y:number){
    setCamera(old=>({yaw:Math.min(1.06,Math.max(-1.06,old.yaw+x)),tilt:Math.min(.82,Math.max(.34,old.tilt+y))}));
  }
  return <section className="ml-run" aria-label="径流与地下水">
    <EventToolbar event={forcing} custom={customRain} onSelect={selectForcing} onImport={importForcing} onPrinciples={()=>setPlaying(false)}/>
    {forcing&&<EventCard event={forcing} onTime={scrub}/>}
    <div className="ml-main-grid">
      <section className="ml-white-panel ml-control" aria-label="共同试验条件">
        <div className="ml-panel-heading"><h2>共同试验条件</h2><span className="ml-pill">A / B</span></div>
        {!forcing&&<><div className="ml-presets" aria-label="降雨和土壤情景">
          {scenarios.map(s=><button type="button" key={s.name} aria-pressed={activePreset===s.name} onClick={()=>{
            setPlaying(false);
            setTime(Math.min(.75,s.duration));
            setConditions(({boundary})=>({rain:s.rain,duration:s.duration,wetness:s.wetness,conductivity:s.conductivity,boundary}));
          }}>{s.name}</button>)}
        </div>
        <Range label="降雨强度" min={1} max={70} step={1} value={conditions.rain} unit="mm/h" onChange={v=>tune("rain",v)}/>
        <Range label="降雨历时" min={.5} max={6} step={.25} value={conditions.duration} unit="h" onChange={v=>tune("duration",v)}/></>}
        <Range label="前期土壤湿润度" min={15} max={96} step={1} value={conditions.wetness} unit="%" onChange={v=>tune("wetness",v)}/>
        <Range label="饱和导水率" min={4} max={36} step={1} value={conditions.conductivity} unit="mm/h" onChange={v=>tune("conductivity",v)}/>
        <div className="ml-rain-total"><CloudRain size={20}/><span>{forcing?"窗口总雨量":"全场降雨量"}</span><strong>{fixed(forcing?rainStats(forcing).total:conditions.rain*conditions.duration,1)} <small>mm</small></strong></div>
        {forcing&&<p className="ml-control-note ml-event-initial">两侧读取相同的降雨记录。可调湿润度和导水率用于教学对照。</p>}
        {hasMMF&&<div className="ml-boundary">
          <Select label="RUN5 相邻含水层">
            <select value={conditions.boundary} onChange={event=>tune("boundary",event.target.value as Boundary)}>
              <option value="closed">关闭侧向交换</option><option value="higher">邻格水头较高</option><option value="lower">邻格水头较低</option>
            </select>
          </Select>
          <p className="ml-control-note">侧向交换使用示意边界，完整 MMF 过程依赖宿主驱动。</p>
        </div>}
      </section>
      <section id="run-stage" className="ml-stage" aria-label="同步立体剖面对照">
        <div className="ml-stage-header">
          <div className="ml-stage-title"><Compass size={19}/><span>径流过程剖面</span><small>拖动转动视角</small></div>
          <div className="ml-stage-tools" aria-label="视角控制">
            <button type="button" aria-label="左转视角" title="左转视角" onClick={()=>rotate(-.2,0)}><ChevronLeft size={17}/></button>
            <button type="button" aria-label="右转视角" title="右转视角" onClick={()=>rotate(.2,0)}><ChevronRight size={17}/></button>
            <button type="button" aria-label="复位视角" title="复位视角" onClick={()=>setCamera(defaultCamera)}><RotateCcw size={15}/></button>
          </div>
          <div className={"ml-stage-status"+(inStorm?" ml-in-storm":"")}><span/>{stageState}</div>
        </div>
        <div className="ml-scenes">
          <Scene side="A" id={a} onSelect={setA} frame={currentA} camera={camera} rotate={rotate} focus={focus}/>
          <Scene side="B" id={b} onSelect={setB} frame={currentB} camera={camera} rotate={rotate} focus={focus}/>
        </div>
        <div className="ml-flow-legend" aria-label="剖面通量图例">
          {(Object.keys(flowLabels) as Flow[]).filter(flow=>flow!=="lateral"||includeLateral).map(flow=><button type="button" key={flow}
            aria-pressed={focus===flow} onClick={()=>setFocus(old=>old===flow?null:flow)}>
            <i style={{background:colors[flow]}}/>{flowLabels[flow]}</button>)}
        </div>
        {focus&&<p className="ml-stage-note">{flowDescriptions[focus]}</p>}
        {forcing&&<div className="ml-event-clock"><time>{eventClock}</time><span>北京时间 · {frameIndex===0?"降雨记录起点":<>本步雨强 <b>{fixed(currentA.rain,2)} mm/h</b></>}</span></div>}
        <div className="ml-timeline">
          <div className="ml-play-controls">
            <button className="ml-play" type="button" onClick={togglePlayback}>{playing?<Pause size={16} fill="currentColor"/>:<Play size={16} fill="currentColor"/>}{playing?"暂停":time>=end?"重播":"播放"}</button>
            <button className="ml-rewind" type="button" aria-label="回到降雨开始" title="回到降雨开始" onClick={()=>scrub(0)}><RotateCcw size={17}/></button>
          </div>
          <div className="ml-scrubber">
            <input type="range" min={0} max={frames[0].length-1} step={1} value={frameIndex} aria-label="试验时间"
              aria-valuetext={clock} onChange={event=>scrub(Number(event.target.value)*step)}/>
            <div className="ml-time-labels"><span>0 h</span><span>{forcing?"降雨记录窗口":"降雨 "+conditions.duration+" h"}</span><span>{fixed(end,2)} h</span></div>
          </div>
          <output className="ml-clock" aria-label="当前时刻">{fixed(currentA.time,2)} <small>h</small></output>
          <select className="ml-speed" aria-label="播放速度" value={speed} onChange={event=>setSpeed(Number(event.target.value))}>
            <option value={.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option>
          </select>
        </div>
      </section>
    </div>
    <div className="ml-quick-compare"><GitCompare size={17}/><span>快速换对照</span>{comparePresets.map(preset=><button key={preset.name} type="button"
      aria-pressed={a===preset.a&&b===preset.b} onClick={()=>{setA(preset.a);setB(preset.b);}}>{preset.name}</button>)}
      <a className="ml-quick-principles" href="#run-principles" onClick={()=>setPlaying(false)}><BookOpen size={15}/>查看过程贡献</a>
    </div>
    <RunPrinciples a={a} b={b} left={currentA} right={currentB} boundary={conditions.boundary} clock={clock}
      onFocus={flow=>{setFocus(flow);setPlaying(false);}}/>
    <section className="ml-results-grid" aria-label="模拟时序和水量收支">
      <div className="ml-white-panel ml-chart-panel">
        <div className="ml-panel-heading">
          <div><h3>通量与储水时序</h3><p>点击曲线区，同步查看对应时刻的剖面。</p></div>
          <select aria-label="图表变量" value={metric} onChange={event=>setMetric(event.target.value as Metric)}>
            {metrics.map(value=><option key={value}>{value}</option>)}
          </select>
        </div>
        <div className="ml-chart-controls">
          <div className="ml-chart-legend">{series.map((line,i)=><span key={i}><i style={{background:line.color}}/>{i===0?"A":"B"} · {line.label}</span>)}</div>
          {metric!=="储水变化"&&<div className="ml-toggle"><button type="button" aria-pressed={!cumulative} onClick={()=>setCumulative(false)}>通量</button>
            <button type="button" aria-pressed={cumulative} onClick={()=>setCumulative(true)}>累计</button></div>}
        </div>
        {forcing&&<div className="ml-event-hyetograph"><h4>共同降雨输入</h4><Plot series={rainSeries} minX={0} maxX={end} unit="mm/h" xUnit="历时（h）"
          cursor={currentA.time} onScrub={scrub} label="降雨强度时段柱状图及当前选中时段"/></div>}
        <Plot series={series} minX={0} maxX={end} rainEnd={forcing?undefined:conditions.duration} unit={cumulative||metric==="储水变化"?"mm":"mm/h"}
          xUnit="时间（h）" cursor={currentA.time} onScrub={scrub} label={a+" 与 "+b+" 的"+metric+"对照曲线"}/>
      </div>
      <Budget a={currentA} b={currentB} ids={[a,b]} showLateral={includeLateral}/>
    </section>
    <details className="ml-method ml-white-panel">
      <summary>计算口径与来源</summary>
      <p>两侧使用相同的地表液态来水、前期土壤湿润度和饱和导水率。前期湿润度是初始含水量占饱和含水量的比例。计算步长为 {fixed(step*60,2)} 分钟。{forcing?"每个记录间隔内按均匀雨强分配原始雨量，演示止于数据窗口终点。":"匀雨结束后继续追踪 "+drainHours+" 小时。"}来水按方案分配，超过表层存储和当步下传能力的水量另计为溢流。</p>
      <p>RUN 编号在此用于并排展示同编号的地表和地下产流选项。Noah-MP v5 将它们拆为 <code>OptRunoffSurface</code> 和 <code>OptRunoffSubsurface</code>。立体剖面为网格内过程示意。数值来自简化的四层土柱与含水层水量收支，参数为教学设定。该场景省略蒸散、冻土、冠层截留和河道汇流。</p>
      <p>地下水位、土层通量以及 RUN5 的邻格交换均采用概化关系。RUN8 用 Philip 型入渗能力演示超渗分量，完整动态 VIC 还联立求解亚网格容量与入渗能力的分布。</p>
      <div className="ml-sources">
        <a href={manualUrl+"#page=147"} target="_blank" rel="noreferrer">Noah-MP v5.0 技术说明 · 土壤水文</a>
        <a href={paperUrl} target="_blank" rel="noreferrer">He 等（2023）模型说明</a>
        <a href={repositoryUrl} target="_blank" rel="noreferrer">NCAR 源码</a>
      </div>
    </details>
  </section>;
}
