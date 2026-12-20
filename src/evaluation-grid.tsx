import { useState } from "react";
import { ArrowRight, ArrowUpDown } from "lucide-react";
import { useTranslation } from "./i18n";
import { runSchemes } from "./schemes";
import type { RunId } from "./schemes";
import "./evaluation-grid.css";

const article = "https://hess.copernicus.org/articles/29/1221/2025/";
const metrics = ["KGE", "RMSE", "MAE"] as const;
type Metric = typeof metrics[number];
type StudyRun = Exclude<RunId, "RUN5">;
type Scores = [number, number, number, number, number];

// Hamitouche et al. (2025), CC BY 4.0. EXP identifiers per Table 1.
// Global (Table 2), cold, warm temperate, equatorial and arid (Table 3).
// Exclude the ERA5-Land benchmark from rankings of Noah-MP schemes.
const scores: Record<StudyRun, Record<Metric, Scores>> = {
  RUN1: {
    KGE: [0.70, 0.39, 0.53, 0.75, 0.59],
    RMSE: [11628.8, 7578.3, 5716.5, 26212.9, 1241.9],
    MAE: [4246.2, 3436.6, 2856.0, 13349.6, 549.2],
  },
  RUN2: {
    KGE: [0.75, 0.45, 0.76, 0.77, 0.44],
    RMSE: [9791.5, 7274.0, 4693.2, 21529.6, 1375.5],
    MAE: [3830.9, 3430.5, 2315.4, 11608.6, 810.6],
  },
  RUN3: {
    KGE: [0.82, 0.79, 0.82, 0.80, 0.47],
    RMSE: [9995.4, 5900.8, 4647.9, 22992.3, 1344.0],
    MAE: [3741.6, 2998.5, 2315.0, 11982.4, 759.8],
  },
  RUN4: {
    KGE: [0.89, 0.62, 0.64, 0.86, -0.11],
    RMSE: [9200.4, 7290.8, 4922.2, 19576.9, 1717.9],
    MAE: [3728.6, 3290.9, 2544.7, 10288.8, 1171.4],
  },
  RUN6: {
    KGE: [0.84, 0.57, 0.79, 0.81, 0.13],
    RMSE: [9476.5, 7247.5, 4532.0, 20675.1, 1564.0],
    MAE: [3675.4, 3049.7, 2367.9, 11027.0, 1018.7],
  },
  RUN7: {
    KGE: [0.78, 0.45, 0.78, 0.80, 0.55],
    RMSE: [10558.2, 7824.1, 4734.0, 23399.1, 1330.1],
    MAE: [3890.8, 3342.8, 2369.2, 12171.5, 710.0],
  },
  RUN8: {
    KGE: [0.31, 0.12, -0.92, 0.62, -4.14],
    RMSE: [16359.7, 11396.1, 15244.6, 29853.7, 6512.5],
    MAE: [8858.9, 7089.8, 8147.3, 19879.7, 3836.1],
  },
};

const studyRuns = Object.keys(scores) as StudyRun[];
function covered(id: RunId | undefined): id is StudyRun {
  return id !== undefined && id !== "RUN5";
}

export function dischargeKge(codes:string[]){
  return codes.filter((id):id is StudyRun=>Object.hasOwn(scores,id)).map(id=>id+" "+scores[id].KGE[0].toFixed(2)).join(" · ");
}

export default function EvaluationGrid({ selected, onPair }: {
  selected: readonly RunId[];
  onPair: () => void;
}) {
  const { t } = useTranslation();
  const [metric, setMetric] = useState<Metric>("KGE");
  const [all, setAll] = useState(false);
  const [focus, setFocus] = useState<StudyRun | null>(null);
  const zones = [t("Global", "全球"), t("Cold", "寒冷区"), t("Warm temperate", "暖温带"), t("Equatorial", "赤道区"), t("Arid", "干旱区")];
  const rows = [...new Set([...selected, ...(all ? studyRuns : [])])];
  const baseId = selected[0];
  const base = covered(baseId) ? scores[baseId][metric] : null;
  const peers = rows.filter(covered).filter(id => id !== baseId);
  const peer = focus && peers.includes(focus) ? focus : peers[0];
  const direction = metric === "KGE" ? 1 : -1;
  const unit = metric === "KGE" ? "" : " m³/s";
  const digits = metric === "KGE" ? 2 : 1;
  const format = (x: number, sign = false) =>
    (x < 0 ? "−" : x > 0 && sign ? "+" : "") + Math.abs(x).toFixed(digits);
  const differences = base && peer ? scores[peer][metric].map((s, i) => s - base[i]) : [];
  const better = zones.filter((_, i) => i > 0 && differences[i] * direction > 0);
  const worse = zones.filter((_, i) => i > 0 && differences[i] * direction < 0);
  const tied = zones.filter((_, i) => i > 0 && differences[i] === 0);
  const explain = (list: string[], en: string, zh: string) => {
    if (!list.length) return null;
    const names = list.map(zone => zone.toLowerCase());
    const regions = names.length === 1 ? names[0] : names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
    return t(en + " in " + regions + " regions", "在" + list.join("、") + zh);
  };
  const result = [explain(better, "performs better", "表现较好"), explain(worse, "performs worse", "表现较差"), explain(tied, "ties", "持平")]
    .filter(Boolean).join(t(", but ", "，"));

  return <section className="eg-panel">
    <header className="eg-heading">
      <div>
        <span>Hamitouche et al. · HESS 2025</span>
        <h3>{t("How does discharge skill vary by climate?", "气候区不同，日流量模拟表现如何变化？")}</h3>
      </div>
      <div className="eg-metrics" role="group" aria-label={t("Evaluation metric", "评价指标")}>
        {metrics.map(m => <button type="button" key={m} aria-pressed={m === metric} onClick={() => setMetric(m)}>{m}</button>)}
      </div>
    </header>
    <p className="eg-method">{t(
      "Published daily discharge at GRDC gauges. Noah-MP v5.0 used ERA5-Land forcing and CaMa-Flood routing (1985–2023). Lab settings filter the rows only.",
      "论文评估了 GRDC 站点的日流量。1985–2023 年模拟采用 ERA5-Land 驱动 Noah-MP v5.0，并用 CaMa-Flood 汇流。本站的方案选择只筛选行，数值均来自论文。"
    )}</p>
    <div className="eg-tools">
      <span>{metric === "KGE" ? t("Kling–Gupta efficiency · higher is better", "Kling–Gupta 效率系数 · 越高越好")
        : (metric === "RMSE" ? t("Root mean square error", "均方根误差") : t("Mean absolute error", "平均绝对误差")) +
          t(" (m³/s) · lower is better", "（m³/s）· 越低越好")}</span>
      <label><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)}/>{t("Show all 7 study schemes", "显示论文全部 7 种方案")}</label>
    </div>
    <div className="eg-grid">
      <div className="eg-row eg-labels" aria-hidden="true">
        <span>{t("Scheme", "径流方案")}</span>{zones.map(z => <span key={z}>{z}</span>)}
      </div>
      {rows.map(id => {
        const isBase = id === baseId;
        const active = !!base && peer === id;
        const label = <><b>{id}</b><span>{runSchemes[id].short}</span></>;
        return <div className="eg-row" key={id} data-focus={active}>
          {base && !isBase && covered(id) && peers.length > 1 ? <button type="button" className="eg-name" aria-pressed={active}
            onClick={() => setFocus(id)}>{label}</button> : <div className="eg-name">{label}</div>}
          {!covered(id) ? <div className="eg-excluded">{isBase && t("Baseline · ", "基准 · ")}
            {t("RUN5 was outside this study.", "论文未纳入 RUN5。")}</div> :
            scores[id][metric].map((value, i) => {
              const rank = 1 + studyRuns.filter(run => (scores[run][metric][i] - value) * direction > 0).length;
              const rankText = t("Rank " + rank + " of 7", "7 种方案中第 " + rank + " 名");
              return <div className="eg-cell" key={i} data-rank={rank} title={id + " · " + zones[i] + " · " + rankText}>
                <span>{zones[i]}</span>
                <strong>{format(value)}</strong>
                <small>{isBase ? t("Baseline", "基准") : base ? "Δ " + format(value - base[i], true) : rankText}</small>
              </div>;
            })}
        </div>;
      })}
    </div>
    <div className="eg-caption">
      <span className="eg-scale">{t("Best", "优")}<i aria-hidden="true"/>{t("Worst", "差")}</span>
      <span>{t("Rank among 7 schemes in each column. Ties share a rank.", "各列按论文 7 种方案排名，相同数值并列。")}</span>
      {base && <span>Δ = {t("scheme", "方案值")} − {baseId}</span>}
    </div>
    <div className="eg-insight">
      <ArrowUpDown size={17} aria-hidden="true"/>
      <div aria-live="polite">
        {!base ? <strong>{t("Select a published baseline to see differences.", "请选择论文纳入的基准方案查看差值。")}</strong> :
          !peer ? <strong>{t("Show all schemes to compare with the baseline.", "勾选全部方案，与当前基准对比。")}</strong> :
          <>
            <strong>{peer} − {baseId} · {t("Global", "全球")} Δ{metric} {format(differences[0], true)}{unit}</strong>
            <p>{better.length && worse.length ? t("The order reverses across climates. ", "两者的优劣顺序随气候区变化。") : ""}
              {peer} {result}{t(".", "。")}</p>
            {peers.length > 1 && <small>{t("Select another scheme name to compare.", "点击其他方案名称，切换对照。")}</small>}
          </>}
      </div>
      <button type="button" onClick={onPair}>{t("Try RUN1 vs RUN6", "试验 RUN1 与 RUN6")} <ArrowRight size={15}/></button>
    </div>
    <footer className="eg-source">
      <span>{t("Adapted from", "数据改绘自")} <a href={article} target="_blank" rel="noreferrer">Hamitouche et al. (2025)</a></span>
      {[1, 2, 3].map(n => <a key={n} href={article + "hess-29-1221-2025-t0" + n + ".xlsx"}>{t("Table ", "表 ")}{n}</a>)}
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
      <span>{t("Ranks and differences calculated here. RUN5 was excluded.", "排名与差值由本站计算。原研究未纳入 RUN5。")}</span>
    </footer>
  </section>;
}
