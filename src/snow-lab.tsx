import { useSelectionsForLab } from "./lab-selection";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, Layers3, Pause, Play, RotateCcw, Snowflake, Sun } from "lucide-react";
import { Range, Select, fixed } from "./controls";
import { ComparisonLegend, ComparisonPicker, SchemeBadge, comparisonColor } from "./comparison";
import { releaseUrl, revision, snowReferences, upstreamFile, version } from "./model-baseline";
import Plot from "./plot";
import SnowVisual from "./snow-visual";
import { useTranslation } from "./i18n";
import samples from "./snow-samples.json";

export type SnowProcess = "cover" | "compaction" | "albedo";
const sampledOptions = [0, 1] as const;
type Option = typeof sampledOptions[number];
type Metric = [label: string, value: number, unit: string];

const configs = {
  cover: {
    icon: Snowflake, name: "Ground snow cover", flag: "OptSnowCoverGround",
    title: "How much of the ground is covered by snow?",
    intro: "Move the snow depth slider to see how much ground is covered. Try a different grid spacing at the same depth.",
    note: "The example uses the MODIS grassland parameters. Snow cover describes the fraction of the ground beneath any canopy.",
    x: "Snow depth", unit: "cm", y: "Snow-covered ground", yUnit: "%", initial: 12, limit: 60, play: "Sweep depth",
    schemes: [
      { name: "Niu and Yang 2007", file: "SnowCoverGroundNiu07Mod.F90", description: "Uses snow depth, bulk density and a vegetation-dependent melt factor. With these inputs fixed, changing grid spacing leaves this curve unchanged." },
      { name: "Scale-aware (AR25)", file: "SnowCoverGroundAR25Mod.F90", description: "Uses the same family of snow-cover relationships with grid-spacing-dependent parameters. Compare 1 km and 30 km to see how aggregation changes the estimated snow-covered area." },
    ],
  },
  compaction: {
    icon: Layers3, name: "Snowpack compaction", flag: "OptSnowCompaction",
    title: "How quickly does a dry snowpack settle?",
    intro: "Start with the same two snow layers. Compare how their thickness and density evolve under their own weight.",
    note: "The upper layer contains 30 mm of snow water equivalent and the lower layer 60 mm. The example holds temperature and pressure fixed and excludes snowfall, melt and liquid-water effects.",
    x: "Elapsed time", unit: "h", y: "Snowpack depth", yUnit: "cm", initial: 24, limit: 48, play: "Play",
    schemes: [
      { name: "Anderson", file: "SnowpackCompactionMod.F90", description: "Settling combines rearrangement of the snow structure with compression from overburden. The routine has a liquid-water contribution, which is zero in this dry-snow example." },
      { name: "Abolafia-Rosenzweig et al. (AR24)", file: "SnowpackCompactionAR24Mod.F90", description: "The updated compaction formulation uses air pressure and air temperature in the overburden viscosity terms. Try different pressures and check how snowpack depth changes." },
    ],
  },
  albedo: {
    icon: Sun, name: "Snow albedo", flag: "OptSnowAlbedo",
    title: "How much sunlight does aging snow reflect?",
    intro: "Follow snow albedo as the snow ages. Add a small snowfall at hour 24 to see how the schemes refresh the surface.",
    note: "The example holds snow surface temperature constant. Select a shortwave band and illumination type to compare the fraction of incident light reflected by snow.",
    x: "Elapsed time", unit: "h", y: "Snow albedo", yUnit: "%", initial: 36, limit: 72, play: "Play",
    schemes: [
      { name: "BATS", file: "SnowAlbedoBatsMod.F90", description: "Tracks a temperature-dependent snow age. Visible and near-infrared albedos can differ, and the direct component can increase under low sun." },
      { name: "CLASS", file: "SnowAlbedoClassMod.F90", description: "Relaxes a single broadband albedo toward a lower value as the snow ages and increases it after snowfall. The sampled routine assigns that value to both bands and illumination types." },
    ],
  },
} as const;

const configsZh = {
  cover: {
    ...configs.cover, name: "地面积雪覆盖", title: "地面有多少被积雪覆盖？",
    intro: "拖动雪深滑块，看积雪覆盖率怎样变化。再换一个网格间距，对比同一雪深下的结果。",
    note: "示例采用 MODIS 草地参数。积雪覆盖率指冠层下方的地面被积雪覆盖的比例。",
    x: "雪深", y: "地面积雪覆盖率", play: "扫描雪深",
    schemes: [
      { ...configs.cover.schemes[0], name: "Niu 和 Yang（2007）", description: "使用雪深、积雪平均密度和随植被变化的融雪系数。固定这些条件时，网格间距的变化不会改变曲线。" },
      { ...configs.cover.schemes[1], name: "考虑网格尺度（AR25）", description: "采用同类积雪覆盖关系式，并调整随网格间距变化的参数。比较 1 km 和 30 km，查看空间聚合对估算覆盖率的影响。" },
    ],
  },
  compaction: {
    ...configs.compaction, name: "雪层压实", title: "干雪层以多快的速度沉降？",
    intro: "点播放，观察两层积雪如何在自重作用下变薄。调整雪温，再比较压实速度。",
    note: "上层雪水当量为 30 mm，下层为 60 mm。示例固定温度和气压，省略降雪、融化和液态水的作用。",
    x: "经过时间", y: "积雪总厚度", play: "播放",
    schemes: [
      { ...configs.compaction.schemes[0], description: "沉降包括雪结构重排和上覆雪层的压力压缩。例程包含液态水分量，本干雪示例中该分量为零。" },
      { ...configs.compaction.schemes[1], description: "更新的压实方案将气压和气温用于计算上覆压力作用下的黏滞项。调整气压可查看雪层厚度的响应。" },
    ],
  },
  albedo: {
    ...configs.albedo, name: "积雪反照率", title: "老化的积雪可以反射多少短波辐射？",
    intro: "跟踪随雪龄变化的反照率。在第 24 小时加入少量新雪，比较不同方案更新雪面的方式。",
    note: "本例固定雪面温度。选择短波波段和入射类型，比较积雪反射的入射光比例。",
    x: "经过时间", y: "积雪反照率", play: "播放",
    schemes: [
      { ...configs.albedo.schemes[0], description: "追踪随温度变化的雪龄。可见光和近红外反照率可不同，太阳高度较低时直射分量可增大。" },
      { ...configs.albedo.schemes[1], description: "随积雪老化，宽波段反照率逐渐衰减，降雪则使其升高。所采样的例程对两个波段和两种入射类型均使用同一数值。" },
    ],
  },
} as const;

const bands = ["Diffuse visible", "Diffuse near-infrared", "Direct visible", "Direct near-infrared"];
const bandsZh = ["可见光散射", "近红外散射", "可见光直射", "近红外直射"];
const coverCases: Record<string, number[][]> = samples.cover;
const compactionCases: Record<string, number[][][]> = samples.compaction;
const albedoCases: Record<string, number[][][]> = samples.albedo;

function Numbers({label,values,value,unit,onChange}: {
  label:string; values:readonly number[]; value:number; unit:string; onChange:(number:number)=>void;
}) {
  return <Select label={label}><select value={value} onChange={e=>onChange(Number(e.target.value))}>
    {values.map(n=><option value={n} key={n}>{n} {unit}</option>)}
  </select></Select>;
}

export default function SnowLab({kind}:{kind:SnowProcess}) {
  const { language, t } = useTranslation();
  const config = (language === "zh" ? configsZh : configs)[kind];
  const [cursor,setCursor] = useState<number>(config.initial);
  const [playing,setPlaying] = useState(false);
  const comparison = useSelectionsForLab()[kind];
  const [density,setDensity] = useState(kind==="compaction"?120:250);
  const [spacing,setSpacing] = useState(10);
  const [temperature,setTemperature] = useState(-8);
  const [pressure,setPressure] = useState(825);
  const [angle,setAngle] = useState(70);
  const [fresh,setFresh] = useState(false);
  const [band,setBand] = useState(2);
  const Icon = config.icon;
  const schemeOptions = sampledOptions.map(id=>({id,label:`${id+1} · ${config.schemes[id].name}`}));

  useEffect(()=>{
    const id = "process-principles-"+kind;
    if (window.location.hash==="#"+id) document.getElementById(id)?.scrollIntoView();
  },[kind]);

  useEffect(()=>{
    if (!playing) return;
    if (cursor >= config.limit) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(()=>setCursor(cursor+1),130);
    return ()=>window.clearTimeout(timer);
  },[config.limit,cursor,playing]);

  const xs = useMemo(()=>Array.from({length:config.limit+1},(_,i)=>i),[config.limit]);
  const cover = coverCases[density+":"+spacing];
  const compaction = compactionCases[density+":"+temperature+":"+pressure];
  const albedo = albedoCases[temperature+":"+angle+":"+Number(fresh)];
  const selected = comparison.selected.map((option,index)=>{
    let values: number[], metrics: Metric[];
    let caption: string, scene: Parameters<typeof SnowVisual>[0]["scene"];
    if (kind==="cover") {
      values = cover.map(row=>row[option]*100);
      const fraction = cover[cursor][option];
      const swe = cursor*density/100;
      metrics = [[t("Snow-covered ground", "地面积雪覆盖率"), values[cursor], "%"], [t("Exposed ground", "裸露地面比例"), 100-values[cursor], "%"], [t("Snow water equivalent", "雪水当量"), swe, "mm"]];
      caption = t(`At ${cursor} cm depth, snow covers ${fixed(values[cursor])}% of the ground.`, `雪深为 ${cursor} cm 时，积雪覆盖 ${fixed(values[cursor])}% 的地面。`);
      scene = {kind, fraction, depth:cursor};
    } else if (kind==="compaction") {
      const layers = compaction[option];
      values = layers.map(([top,bottom])=>top+bottom);
      const [top,bottom] = layers[cursor];
      const depth = values[cursor];
      metrics = [[t("Snowpack depth", "积雪总厚度"), depth, "cm"], [t("Bulk density", "积雪平均密度"), 9000/depth, "kg/m³"], [t("Settlement", "沉降量"), values[0]-depth, "cm"]];
      caption = t(`The upper and lower layers are ${fixed(top)} and ${fixed(bottom)} cm thick at hour ${cursor}. The snow water equivalent is 90 mm.`,
        `第 ${cursor} 小时，上下两层分别厚 ${fixed(top)} 和 ${fixed(bottom)} cm，雪水当量为 90 mm。`);
      scene = {kind, top, bottom, initialDepth:values[0]};
    } else {
      values = albedo[option].map(row=>row[band]*100);
      const reflectance = albedo[option][cursor][band];
      metrics = [[t("Reflected fraction", "反射比例"), 100*reflectance, "%"], [t("Unreflected fraction", "未反射比例"), 100*(1-reflectance), "%"]];
      caption = t(`${fixed(100*reflectance)}% of the selected incident shortwave component is reflected at hour ${cursor}.`,
        `第 ${cursor} 小时，所选短波分量的 ${fixed(100*reflectance)}% 被反射。`);
      scene = {kind, reflectance, angle, direct:band>=2, flurries:fresh && cursor>=24 && cursor<=26};
    }
    return { index, option, metrics, caption, scene, line: {xs,values,color:comparisonColor(index),label:config.schemes[option].name,comparison:index} };
  });
  const seek = (n:number) => {
    setPlaying(false);
    setCursor(Math.round(n));
  };
  const play = () => {
    if (!playing && cursor>=config.limit) setCursor(0);
    setPlaying(!playing);
  };
  const source = kind==="albedo" ? snowReferences.snicar : snowReferences[kind];
  const alternate = selected[1];
  const contrast = alternate ? alternate.line.values[cursor]-selected[0].line.values[cursor] : undefined;
  return <section className="ml-other ml-snow" id={"process-"+kind}>
    <div className="ml-section-heading">
      <div>
        <h2>{config.title}</h2>
        <p>{config.intro}</p>
      </div>
      <a className="ml-principles-entry" href={"#process-principles-"+kind}><BookOpen size={16}/>{t("Explain results", "解读结果")}</a>
    </div>
    <details className="lab-choices">
      <summary>{t("Change schemes","更换方案")} <span>{comparison.selected.map(i=>config.schemes[i].name).join(" · ")}</span>
        <small>{t("Fortran samples","源码算例")}</small></summary>
      <ComparisonPicker options={schemeOptions} comparison={comparison}/>
    </details>
    <div className="ml-main-grid">
      <section className="ml-control ml-white-panel" aria-label={t("Shared snow inputs", "共享积雪输入")}>
        <div className="ml-panel-heading"><h3>{t("Shared inputs", "共享输入")}</h3><code>{config.flag}</code></div>
        <Range label={config.x} value={cursor} min={0} max={config.limit} step={1} unit={config.unit} onChange={seek}/>
        {kind==="cover"&&<>
          <Numbers label={t("Bulk snow density", "积雪平均密度")} value={density} values={[100,250,400]} unit="kg/m³" onChange={setDensity}/>
          <Numbers label={t("Grid spacing", "网格间距")} value={spacing} values={[1,10,30]} unit="km" onChange={setSpacing}/>
        </>}
        {kind==="compaction"&&<>
          <Numbers label={t("Initial bulk density", "初始积雪平均密度")} value={density} values={[120,240,360]} unit="kg/m³" onChange={setDensity}/>
          <Numbers label={t("Air and snow temperature", "气温与雪温")} value={temperature} values={[-15,-8,-2]} unit="°C" onChange={setTemperature}/>
          <Numbers label={t("Air pressure", "气压")} value={pressure} values={[780,825,1000]} unit="hPa" onChange={setPressure}/>
        </>}
        {kind==="albedo"&&<>
          <Numbers label={t("Snow surface temperature", "雪面温度")} value={temperature} values={[-15,-8,-1]} unit="°C" onChange={setTemperature}/>
          <Numbers label={t("Solar zenith angle", "太阳天顶角")} value={angle} values={[20,45,70]} unit="°" onChange={setAngle}/>
          <Select label={t("Shortwave component", "短波辐射分量")}><select value={band} onChange={e=>setBand(Number(e.target.value))}>
            {(language === "zh" ? bandsZh : bands).map((name,i)=><option key={i} value={i}>{name}</option>)}
          </select></Select>
          <label className="ml-check"><input type="checkbox" checked={fresh} onChange={e=>setFresh(e.target.checked)}/>{t("Add 1 mm SWE of snowfall at hour 24", "第 24 小时加入 1 mm 雪水当量的新雪")}</label>
        </>}
        <p className="ml-control-note">
          {config.note}
          {kind==="albedo"&&<>{t(" SNICAR results remain unconfirmed for these inputs. ", " 当前输入下 SNICAR 的结果为待确认。 ")}<a href="#selected-process">{t("View option 3 in the catalog.", "查看目录中的方案 3。")}</a></>}
        </p>
      </section>
      <div className="ml-stage" aria-label={t(config.name+" comparison", config.name+"对比")}>
        <div className="ml-stage-header">
          <div className="ml-stage-title"><Icon size={17}/>{config.name}</div>
          <a className="ml-stage-status ml-model-source" href={releaseUrl} target="_blank" rel="noreferrer">{t(`${version} Fortran output`, `${version} Fortran 输出`)}</a>
        </div>
        <div className="ml-scenes comparison-scenes" data-count={selected.length}>
          {selected.map(({index,option,metrics,scene,caption})=><article className="ml-scene ml-process-scene" key={option}>
            <div className="comparison-scheme-title">
              <SchemeBadge index={index}/>
              <strong>{option+1} · {config.schemes[option].name}</strong>
            </div>
            <SnowVisual scene={scene} playing={playing} label={config.schemes[option].name+". "+caption}/>
            <div className={"ml-process-metrics"+(kind==="albedo"?" ml-two-metrics":"")}>
              {metrics.map(([label,value,unit])=><div key={label}><span>{label}</span><strong>{fixed(value)}</strong><small> {unit}</small></div>)}
            </div>
          </article>)}
        </div>
        <div className="ml-timeline">
          <div className="ml-play-controls">
            <button type="button" className="ml-play" onClick={play}>
              {playing?<Pause size={15}/>:<Play size={15}/>} {playing?t("Pause", "暂停"):config.play}
            </button>
            <button type="button" className="ml-rewind" aria-label={t("Go to start", "回到起点")} title={t("Go to start", "回到起点")} onClick={()=>seek(0)}><RotateCcw size={15}/></button>
          </div>
          <div className="ml-scrubber">
            <input type="range" min={0} max={config.limit} step={1} value={cursor} aria-label={t(config.x+" timeline", config.x+"滑块")} aria-valuetext={cursor+" "+config.unit} onChange={e=>seek(Number(e.target.value))}/>
            <div className="ml-time-labels"><span>0 {config.unit}</span><span>{config.limit} {config.unit}</span></div>
          </div>
          <span className="ml-clock">{cursor} <small>{config.unit}</small></span>
        </div>
      </div>
    </div>
    <div className="ml-white-panel ml-process-chart">
      <div className="ml-panel-heading">
        <div><h3>{config.y}</h3><p>{t("Select a point on the chart or use the slider to examine a sample.", "在图上选一点，或拖动滑块查看样本。")}</p></div>
        {alternate&&contrast!==undefined&&<span className="ml-snow-delta" title={alternate.line.label+" − "+selected[0].line.label}>
          {t("Difference from baseline", "相对基准的差值")} <b>{contrast >= .05 ? "+" : ""}{fixed(contrast)} {config.yUnit==="%"?t("pp", "百分点"):config.yUnit}</b>
        </span>}
      </div>
      <ComparisonLegend items={selected.map(({index,line})=>({index,label:line.label}))}/>
      <Plot series={selected.map(item=>item.line)} minX={0} maxX={config.limit} cursor={cursor} unit={config.yUnit} xUnit={config.x+" ("+config.unit+")"}
        maxY={config.yUnit==="%"?100:undefined} onScrub={seek}
        label={t(config.y+" by "+config.x.toLowerCase()+" for "+selected.map(({line})=>line.label).join(" and "),
          `${selected.map(({line})=>line.label).join("、")}的${config.y}随${config.x}变化`)}/>
    </div>
    <section id={"process-principles-"+kind} className="ml-diagnosis" aria-labelledby={"snow-principles-"+kind}>
      <div className="ml-diagnosis-heading">
        <div><p className="ml-kicker"><BookOpen size={16}/>{t("Scheme principles", "方案原理")}</p><h2 id={"snow-principles-"+kind}>{alternate?t("What controls the difference?", "哪些过程控制方案差异？"):t("What controls the baseline response?", "哪些过程控制基准响应？")}</h2></div>
        <a className="ml-subtle-link" href={kind==="albedo"?upstreamFile("src/SurfaceAlbedoMod.F90"):source.url} target="_blank" rel="noreferrer">{t("Model reference", "模型参考")}</a>
      </div>
      <div className="ml-mechanism-grid comparison-cards" data-count={selected.length}>
        {selected.map(({index,option,caption})=>{
          const scheme = config.schemes[option];
          return <article className="ml-white-panel ml-diagnosis-card ml-process-principle" key={option}>
            <h3><SchemeBadge index={index}/>{scheme.name}</h3>
            <p className="ml-process-contribution">{caption}</p>
            <p>{scheme.description}</p>
            <div className="ml-sources"><a href={upstreamFile("src/"+scheme.file)} target="_blank" rel="noreferrer">{scheme.file}</a></div>
          </article>;
        })}
      </div>
      <details className="ml-method ml-white-panel">
        <summary>{t("Experiment setup and sources", "试验设置与来源")}</summary>
        <p>{t(`Each point comes from running the selected Fortran routines from Noah-MP ${version} (${revision.slice(0,10)}) with the inputs shown. The scene uses illustrative terrain and geometry. These controlled cases isolate the selected process from the coupled land-surface energy and water budgets.`,
          `各点来自以所示输入运行 Noah-MP ${version}（${revision.slice(0,10)}）相应 Fortran 例程的结果。地形和几何为示意。受控试验单独考察所选过程，在完整陆面模型中这些过程与能量及水量平衡耦合。`)}</p>
        {kind==="cover"&&<p>{t("Ground parameters follow MODIS grassland (category 10), with MFSNO = 2 and SCFFAC = 0.020 m. Snow density is held fixed along each depth sweep.", "地表采用 MODIS 草地参数（类别 10），MFSNO = 2，SCFFAC = 0.020 m。每次改变雪深时均固定积雪密度。")}</p>}
        {kind==="compaction"&&<p>{t("The experiment uses 15-minute model steps and displays hourly samples. Both layers start with the same density. The fixed initial water mass lets the depth change isolate settling.", "试验时步为 15 分钟，展示逐小时样本。初始两层雪的密度相同，固定水质量后，厚度变化反映沉降。")}</p>}
        {kind==="albedo"&&<p>{t("Both examples use one-hour model steps. Option 3, SNICAR, uses a separate spectral calculation and additional snow and aerosol inputs. Results for this option are unconfirmed for the cases shown here.", "两种方案均以 1 小时为计算步长。方案 3（SNICAR）采用独立的光谱计算，并使用其他积雪和气溶胶输入。本示例中该方案的结果为待确认。")}</p>}
        <div className="ml-sources">
          <a href={source.url} target="_blank" rel="noreferrer">{source.label}{kind==="albedo"?" (SNICAR)":""}</a>
          <a href={upstreamFile("parameters/NoahmpTable.TBL")} target="_blank" rel="noreferrer">{t("Parameter table", "参数表")}</a>
          <a href="https://github.com/XLei1997/noahmp-mechanisms/tree/main/scripts" target="_blank" rel="noreferrer">{t("Reproduce these samples", "复现这些样本")}</a>
        </div>
      </details>
    </section>
  </section>;
}
