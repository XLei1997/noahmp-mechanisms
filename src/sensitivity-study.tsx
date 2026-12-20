import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "./i18n";
import "./sensitivity-study.css";

// Published Sobol' total-effect indices, Zheng et al. (2019), Table 2.
// Columns: stomatal conductance, β-factor, turbulence, runoff.
// Retain all three published decimals, including canopy evaporation's two 0.000 values.
const table = [
  { label: ["Evapotranspiration (ET)", "蒸散发（ET）"], values: [0.508, 0.036, 0.205, 0.264] },
  { label: ["Transpiration", "植被蒸腾"], values: [0.918, 0.068, 0.028, 0.013] },
  { label: ["Soil evaporation", "土壤蒸发"], values: [0.462, 0.041, 0.120, 0.425] },
  { label: ["Canopy evaporation", "冠层蒸发"], values: [0.000, 0.000, 0.999, 0.001] },
  { label: ["Surface runoff", "地表径流"], values: [0.054, 0.003, 0.026, 0.929] },
  { label: ["Subsurface runoff", "地下径流"], values: [0.614, 0.048, 0.199, 0.162] },
  { label: ["Total runoff", "总径流"], values: [0.527, 0.037, 0.185, 0.263] },
] as const;

export default function SensitivityStudy({ onTry }: { onTry: () => void }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const row = table[index];
  const processes = [
    t("Stomatal conductance", "气孔导度"),
    t("Water stress (β)", "水分胁迫（β）"),
    t("Turbulent exchange", "近地层湍流交换"),
    t("Runoff generation", "产流"),
  ];
  const top = row.values.findIndex(value => value === Math.max(...row.values));
  const flux = t(row.label[0], row.label[1]);
  return <section className="sst-panel">
    <header className="sst-header">
      <div>
        <a href="https://doi.org/10.1029/2017WR022236" target="_blank" rel="noreferrer">
          Zheng et al. (2019) · {t("Table 2", "表 2")}
        </a>
        <h3>{t("Which process choices matter most?", "模拟结果对哪个过程的方案选择最敏感？")}</h3>
      </div>
      <label>{t("Flux", "通量")}
        <select value={index} onChange={event => setIndex(Number(event.target.value))}>
          {table.map(({ label }, i) => <option key={label[0]} value={i}>{t(label[0], label[1])}</option>)}
        </select>
      </label>
    </header>
    <p className="sst-context">{t(
      "The authors compared 48 Noah-MP v3.6 configurations using 1982–2011 mean fluxes over the contiguous United States.",
      "论文比较了 48 组 Noah-MP v3.6 配置，分析美国本土 1982—2011 年的区域平均通量。"
    )}</p>
    <figure className="sst-chart">
      <figcaption>{t("Sobol’ total-effect index", "Sobol 总效应敏感度指数")} · {flux}</figcaption>
      <div className="sst-line sst-axis" aria-hidden="true"><span>0</span><span>0.5</span><span>1</span></div>
      {processes.map((name, i) => <div key={i} className="sst-line">
        <span>{name}</span>
        <div className="sst-track" aria-hidden="true"><i style={{ width: row.values[i] * 100 + "%" }}/></div>
        <strong>{row.values[i].toFixed(3)}</strong>
      </div>)}
    </figure>
    <div className="sst-result">
      <p aria-live="polite">{t(
        "For " + flux.replace(" (ET)", "").toLowerCase() + ", " + processes[top].toLowerCase() + " has the highest index in this study.",
        "在这组试验中，" + flux + "对" + processes[top] + "方案的选择最敏感。"
      )}</p>
      <button type="button" onClick={onTry}>{t("Try the process experiment", "进入过程联动实验")}<ArrowRight size={15}/></button>
    </div>
    <p className="sst-note">{t(
      "These unitless indices include shared interactions, so they need not sum to 1. They are not percentages and cannot establish whether effects offset each other. Values follow the paper’s rounding.",
      "指数无量纲，不代表百分比。多个过程的总效应会计入相同的交互项，合计不一定为 1。仅凭敏感度不能判定各过程的影响是否相互抵消。数值保留原表精度。"
    )}</p>
  </section>;
}
