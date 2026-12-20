import { useState } from "react";
import { ArrowRight, BookOpen, Droplets, Leaf, RotateCcw } from "lucide-react";
import { SchemeBadge } from "./comparison";
import { Range } from "./controls";
import { useTranslation } from "./i18n";
import { upstreamFile, version } from "./model-baseline";
import { contrasts, diagnose, grass, soils } from "./bridge-physics";
import type { Response, Soil, Stress } from "./bridge-physics";
import type { RunSnapshot } from "./run-principles";
import "./process-bridge.css";

const sourceTable = upstreamFile("parameters/NoahmpTable.TBL");
const effect = (value: number) => value === 0 ? "0.00" :
  (value > 0 ? "+" : "−") + (Math.abs(value) < .005 ? Math.abs(value).toPrecision(2) : Math.abs(value).toFixed(2));
const small = (value: number, digits: number) => value > 0 && value < .5 * 10 ** -digits
  ? "<" + (.5 * 10 ** -digits).toFixed(digits + 1) : value.toFixed(digits);

function ResponseCell({ value, variant, max, custom }: {
  value: Response | null; variant: Stress; max: number; custom: boolean;
}) {
  const { t } = useTranslation();
  if (!value) return <div className="pb-value">{t("Unconfirmed", "待确认")}</div>;
  return <div className="pb-value" data-rule={variant}>
    <div className="pb-number"><b>{variant}</b><strong>{small(value.index, 2)}%</strong></div>
    <div className="pb-meter" aria-hidden="true"><i style={{width: value.index / max * 100 + "%"}}/></div>
    <div className="pb-components">
      <span>β {small(value.beta, 3)}</span>
      <span>gₛ {small(value.conductance, 2)} mm/s</span>
    </div>
    {custom && <small>{t("RS effect", "RS 影响")} {effect(value.parameterEffect)} {t("pp", "个百分点")}</small>}
  </div>;
}

function Breakdown({ a, b, c, d, from, to, alternative }: {
  a: Response; b: Response; c: Response; d: Response; from: string; to: string; alternative: Stress;
}) {
  const { t } = useTranslation();
  const {run, runAlternative, stressAfterRun, joint, interaction} = contrasts(a, b, c, d);
  const opposite = run * stressAfterRun < 0;
  const text = Math.abs(run) < .005 || Math.abs(stressAfterRun) < .005
    ? t("At least one change is below 0.005 pp. Try a drier starting profile.", "至少有一步变化小于 0.005 个百分点。可试着降低初始土壤湿度。")
    : opposite ? t("The two changes partly or fully offset each other along this path.", "按这个顺序切换时，两步的影响方向相反，存在抵消。")
      : t("The two changes act in the same direction along this path.", "按这个顺序切换时，两步的影响方向相同。");
  const numbers = [
    [t("Change RUN only", "只换径流方案"), from + " → " + to, run],
    [t("Then change β", "再换 β 方案"), "Noah → " + alternative, stressAfterRun],
    [t("Combined change", "两步合计"), from + " / Noah → " + to + " / " + alternative, joint],
  ] as const;
  return <div className="pb-breakdown">
    <div className="pb-effects">
      {numbers.map(([label, change, number]) => <div key={label}>
        <span>{label}</span><strong>{effect(number)} <small>{t("pp", "个百分点")}</small></strong><span>{change}</span>
      </div>)}
    </div>
    <p>{text} <strong>{t("Interaction", "交互项")} {effect(interaction)} {t("pp", "个百分点")}</strong>
      {t(`. The RUN difference is ${effect(run)} pp with Noah and ${effect(runAlternative)} pp with ${alternative}. The interaction is the latter minus the former.`,
         `。采用 Noah 和 ${alternative} 时，径流方案造成的相对蒸腾差值分别为 ${effect(run)} 和 ${effect(runAlternative)} 个百分点。后者减去前者即交互项。`)}
    </p>
  </div>;
}

export default function ProcessBridge({ snapshots }: { snapshots: readonly RunSnapshot[] }) {
  const { t } = useTranslation();
  const [soil, setSoil] = useState<Soil>("loam");
  const [alternative, setAlternative] = useState<"CLM" | "SSiB">("CLM");
  const [rs, setRs] = useState<number>(grass.rs);
  const [focus, setFocus] = useState<string>("");
  if (!snapshots.length) return null;
  const s = soils[soil];
  const rows = snapshots.map(({id, frame}) => ({
    id, noah: diagnose(frame.water, soil, "Noah", rs),
    other: diagnose(frame.water, soil, alternative, rs),
  }));
  const base = rows[0];
  const other = rows.slice(1).find(row => row.id === focus) ?? rows[1];
  const max = Math.max(100, ...rows.flatMap(r => [r.noah, r.other].flatMap(v => v ? [v.index] : [])));
  const custom = rs !== grass.rs;
  const soilName = soil === "loam" ? t("Loam","壤土") : t("Clay","黏土");

  return <section className="pb-panel ml-white-panel" id="process-bridge" aria-labelledby="pb-heading">
    <header className="pb-heading">
      <h2 id="pb-heading">{t("How does runoff affect plant water use?", "径流方案怎样影响植物用水？")}</h2>
      <span>{t("Teaching diagnostic", "教学诊断")} · {snapshots[0].frame.time.toFixed(2)} h</span>
    </header>
    <p className="pb-intro">{t("The bars show relative transpiration for two water stress rules using each RUN’s soil wetness under fixed daytime conditions. This diagnostic omits total ET and leaves the RUN water balance unchanged.",
      "将各径流方案当前的分层土壤湿度代入两种水分胁迫公式。条形图显示相同白天条件下的相对蒸腾。这里不计算总蒸散发（ET），也不从土柱中扣除蒸腾耗水量。")}</p>
    <div className="pb-path">
      <span><Droplets size={16}/>RUN</span><ArrowRight size={15}/>
      <span>{t("Root-zone wetness","根区湿度")}</span><ArrowRight size={15}/>
      <span>{t("Water availability β","水分可利用度 β")}</span><ArrowRight size={15}/>
      <span>{t("Stomatal conductance gₛ","气孔导度 gₛ")}</span><ArrowRight size={15}/>
      <span><Leaf size={16}/>{t("Relative transpiration","相对蒸腾")}</span>
    </div>

    <div className="pb-controls">
      <label>{t("Contrast with Noah β","与 Noah β 对比")}
        <select value={alternative} onChange={e=>setAlternative(e.target.value === "CLM" ? "CLM" : "SSiB")}>
          <option value="CLM">CLM</option><option value="SSiB">SSiB</option>
        </select>
      </label>
      <label>{t("Soil table for β only","β 计算用土壤查表值")}
        <select value={soil} onChange={e=>setSoil(e.target.value === "clay" ? "clay" : "loam")}>
          <option value="loam">{t("Loam", "壤土")} · STAS 6</option>
          <option value="clay">{t("Clay", "黏土")} · STAS 12</option>
        </select>
      </label>
      <Range label={t("Minimum stomatal resistance (RS)", "最小气孔阻力（RS）")} min={20} max={200} step={5}
        value={rs} unit="s/m" onChange={setRs}/>
      <button type="button" onClick={()=>{setSoil("loam");setAlternative("CLM");setRs(grass.rs);setFocus("");}}>
        <RotateCcw size={14}/>{t("Reset", "重置")}
      </button>
    </div>
    <p className="pb-hint">
      {t("MODIS grassland (10) has RS = 40 s/m. 100% means no water stress at that reference RS. A smaller RS can give values above 100%.",
        "MODIS 草地（第 10 类）查表值为 40 s/m。以该阻力下无水分胁迫时的蒸腾为 100%，调低阻力后可超过 100%。")}
      {custom && t(" The RS effect compares the slider value with 40 s/m for each combination.", " 各组合的 RS 影响为当前值相对 40 s/m 的变化。")}
    </p>
    <div className="pb-grid">
      {rows.map(({id, noah, other: alt}, index)=><div key={id} className="pb-row">
        <div className="pb-state">
          <strong><SchemeBadge index={index}/>{id}</strong>
          <span>{t("Root zone", "根区相对湿度")} {noah ? (100 * noah.wetness).toFixed(1) + "%" : t("Unconfirmed","待确认")}</span>
        </div>
        <ResponseCell value={noah} variant="Noah" max={max} custom={custom}/>
        <ResponseCell value={alt} variant={alternative} max={max} custom={custom}/>
      </div>)}
    </div>
    <div className="pb-contrast">
      <h3>{t("Do the two changes offset each other?", "两个方案的影响会相互抵消吗？")}</h3>
      {rows.length > 2 && <div className="pb-switch" role="group" aria-label={t("Inspect a contrast", "查看一组差值")}>
        {rows.slice(1).map(row=><button key={row.id} type="button" aria-pressed={row.id===other?.id}
          onClick={()=>setFocus(row.id)}>{row.id} − {base.id}</button>)}
      </div>}
    </div>
    {!other ? <p className="pb-hint">{t("Add a RUN comparison to calculate the interaction.", "添加一个径流对照方案后即可计算交互项。")}</p> :
      base.noah && base.other && other.noah && other.other ?
        <Breakdown a={base.noah} b={other.noah} c={base.other} d={other.other} from={base.id} to={other.id} alternative={alternative}/> :
        <p className="pb-hint">{t("Root-zone inputs are unconfirmed.","根区输入待确认。")}</p>}
    <div className="pb-evidence">
      <BookOpen size={17} aria-hidden="true"/>
      <p><a href="https://doi.org/10.1029/2010JD015140" target="_blank" rel="noreferrer">Yang et al. (2011) · {t("Fig. 14","图 14")}</a>{" "}
      {t("In their 36-member global ensemble for 1983–2006, mean soil moisture and ET varied more across runoff schemes than across β rules. A single time step in this column cannot establish the long-term ranking.",
        "在该研究 1983—2006 年的 36 组全球试验中，平均土壤水分和 ET 在不同径流方案间的差异大于不同 β 方案间的差异。此处单个时刻的土柱结果不能用来判定长期表现。")}</p>
    </div>
    <details className="pb-method">
      <summary>{t("Equations, parameter sources and assumptions", "公式、参数来源与假设")} · Noah-MP {version}</summary>
      <p>{t("The teaching column supplies relative wetness. Each of the upper three layers is treated as unfrozen. Multiply wetness by the selected saturation value to estimate liquid content. The assumed layer depths are 0.1, 0.3 and 0.6 m. Changing soil here leaves the RUN input and layer storage untouched.",
        "取教学土柱上三层的相对湿度，假定土壤未冻结，逐层乘所选土壤的饱和含水量来估算液态含水量。假定层厚依次为 0.1、0.3 和 0.6 m。这里切换土壤类型时，径流计算的输入和蓄水量保持不变。")}</p>
      <p><a href={sourceTable+"#L786-L825"} target="_blank" rel="noreferrer">STAS {s.id} · {soilName}</a>{" "}
        {t("Saturation, field capacity and wilting point", "饱和含水量、田间持水量和凋萎含水量依次为")} {s.saturation}, {s.field}, {s.wilt} m³/m³. SATPSI = {s.psi} m, B = {s.b}.{" "}
        <a href={sourceTable+"#L481"} target="_blank" rel="noreferrer">PSIWLT = −150 m</a>.
      </p>
      <p><a href={upstreamFile("src/SoilWaterTranspirationMod.F90#L53-L84")} target="_blank" rel="noreferrer">OptSoilWaterTranspiration</a>{" "}
        {t("Noah uses fractional water between wilting and field capacity. CLM and SSiB use matric potential with linear and nonlinear responses, respectively. β sums layer availability weighted by thickness with a 10⁻⁶ floor per contribution. A larger β indicates less water stress.",
          "Noah 按凋萎点与田间持水量之间的含水比例计算。CLM 和 SSiB 分别采用基质势的线性和非线性响应。逐层计算后按层厚加权求和得到 β，每层贡献下限为 10⁻⁶。β 越大，水分胁迫越弱。")}</p>
      <p><a href={sourceTable+"#L355-L366"} target="_blank" rel="noreferrer">{t("Grassland table", "草地参数表")}</a>{" "}
        NROOT = 3, RGL = 100, HS = 36.35, TOPT = 298 K, RSMAX = 5000 s/m.{" "}
        <a href={upstreamFile("src/ResistanceCanopyStomataJarvisMod.F90#L79-L93")} target="_blank" rel="noreferrer">Jarvis</a>{" "}
        {t("Leaf resistance rₛ = RS / (fₗ × fₜ × fᵥ × β), and gₛ = 1000 / rₛ in mm/s. Teaching conditions fix absorbed leaf PAR at 200 W/m², canopy temperature at 298 K and mixing-ratio deficit at 0.005 kg/kg.",
          "叶片气孔阻力 rₛ = RS /（光照因子 × 温度因子 × 湿度因子 × β），气孔导度 gₛ = 1000 / rₛ（mm/s）。教学条件固定叶片吸收的光合有效辐射为 200 W/m²、冠层温度为 298 K、混合比亏缺为 0.005 kg/kg。")}</p>
      <p><a href={upstreamFile("src/SurfaceEnergyFluxVegetatedMod.F90#L291-L292")} target="_blank" rel="noreferrer">{t("Leaf exchange", "叶片交换")}</a>{" "}
        {t("For one dry leaf at fixed vapor gradient and boundary resistance rᵦ = 25 s/m, relative transpiration is 100 × (rᵦ + rₛ,ref) / (rᵦ + rₛ). This diagnostic evaluates formulas in the browser. It omits canopy energy balance, root uptake feedback and evaporation. Differences are in percentage points (pp).",
          "教学假设为单片干叶，水汽梯度固定，叶片边界层阻力 rᵦ = 25 s/m。相对蒸腾为 100 × (rᵦ + rₛ,ref) / (rᵦ + rₛ)。浏览器按公式计算，未求解冠层能量平衡、根系吸水反馈与蒸发。差值单位为百分点。")}</p>
    </details>
  </section>;
}
