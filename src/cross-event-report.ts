import type { CrossEventMetric } from "./cross-event-charts";
import type { CrossEventBatch, CrossEventCase, CrossEventResult } from "./cross-event";
import { mechanismEvidence } from "./cross-event-mechanisms";
import type { Language } from "./i18n";
import { localizeEvent, localizeMechanismNotes, mechanismText, schemeName } from "./localize-data";
import { releaseUrl, upstreamFile, version } from "./model-baseline";
import { dateAt } from "./rainfall";
import type { RainEvent } from "./rainfall";
import { drainHours } from "./runoff";
import { manualUrl, paperUrl } from "./schemes";

export function crossEventReportCopy(language: Language) {
  const t = (english: string, chinese: string) => language === "zh" ? chinese : english;
  return {
    t,
    title: t("Noah-MP Cross-Event Runoff Report", "Noah-MP 跨事件径流分析报告"),
    reproduce: t("Reproduce this comparison online", "在线复现此试验"),
    baseline: t("Baseline", "基准"),
    reference: t("Reference", "基准"),
    unconfirmed: t("Unconfirmed", "待确认"),
    notApplicable: t("N/A", "不适用"),
    noPeak: t("No positive peak", "未出现正径流峰值"),
    scheme: t("Scheme", "方案"),
    schemeOrder: t("Scheme order", "方案顺序"),
    chartMetric: t("Selected chart metric", "图表指标"),
    soilWetness: t("Initial soil wetness", "初始土壤湿度"),
    conductivity: t("Saturated hydraulic conductivity", "饱和导水率"),
    boundary: t("RUN5 neighboring aquifer boundary", "RUN5 邻近含水层边界"),
    appliesToRun5: t("Applies when RUN5 is selected", "选择 RUN5 时适用"),
    sources: t("Rainfall source and credits", "降水数据来源与署名"),
    importedProvenance: t(
      "Imported rainfall record. Station identity, measurement quality and provenance are unverified.",
      "用户导入的降水记录。站点身份、观测质量和数据出处均待确认。",
    ),
    mechanisms: t("Possible sources of scheme differences", "方案差异的可能来源"),
    figures: t("Cross-event charts", "跨事件比较图"),
    metricNames: {
      total: t("Total runoff (mm)", "累计径流深（mm）"),
      peak: t("Peak runoff rate (mm/h)", "峰值径流率（mm/h）"),
      timing: t("Peak elapsed time (h)", "峰现时间（h）"),
    },
    boundaries: {
      closed: t("No lateral exchange", "无侧向交换"),
      higher: t("Higher neighboring hydraulic head", "邻近含水层水头较高"),
      lower: t("Lower neighboring hydraulic head", "邻近含水层水头较低"),
    },
  };
}

export function crossEventReportInput(input: CrossEventCase, language: Language) {
  const forcing = input.forcing ? localizeEvent(input.forcing, language) : null;
  const label = language === "en" ? input.label
    : forcing?.source ? forcing.shortTitle : forcing?.title ?? "均匀降雨";
  return { forcing, label };
}

const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => entities[character]);

function externalLink(label: string, url: string): string {
  try {
    const target = new URL(url);
    if ((target.protocol === "https:" || target.protocol === "http:") && !target.username && !target.password) {
      return `<a href="${escapeHtml(target.href)}" rel="noreferrer">${escapeHtml(label)}</a>`;
    }
  } catch {
    // Invalid addresses remain plain text in the report.
  }
  return escapeHtml(label);
}

export function crossEventReportValue(value: number | null, digits = 2, signed = false, unknown = "Unconfirmed"): string {
  if (value === null || !Number.isFinite(value)) return unknown;
  const magnitude = Math.abs(value);
  const amount = magnitude !== 0 && magnitude < 0.5 * 10 ** -digits
    ? magnitude.toExponential(2)
    : magnitude.toFixed(digits);
  return (value < 0 ? "−" : signed && value > 0 ? "+" : "") + amount;
}

function eventTime(event: RainEvent, elapsedHours: number, unknown: string, utc = false) {
  const time = new Date(event.start + Math.round(elapsedHours * 3_600_000));
  if (!Number.isFinite(time.getTime())) return unknown;
  const exact = time.toISOString();
  const label = utc ? exact.replace("T", " ").replace(/\.000Z$/, " UTC") : dateAt(event, elapsedHours);
  return `<time datetime="${escapeHtml(exact)}">${escapeHtml(label)}</time>`;
}

type ReportCopy = ReturnType<typeof crossEventReportCopy>;

function eventSources(event: RainEvent, copy: ReportCopy, originalCredit?: string) {
  if (!event.source) return `<p>${copy.importedProvenance}</p>`;
  const { label, url, credit, method, links } = event.source;
  return `<details open>
    <summary>${copy.sources}</summary>
    <p>${escapeHtml(credit)}</p>
    ${originalCredit && originalCredit !== credit ? `<p lang="en">${escapeHtml(originalCredit)}</p>` : ""}
    <p>${escapeHtml(method)}</p>
    <ul>
      <li>${externalLink(label, url)}</li>
      ${links?.map(link => `<li>${externalLink(link.label, link.url)}</li>`).join("") ?? ""}
    </ul>
  </details>`;
}

function eventMechanisms(event: CrossEventResult, copy: ReportCopy) {
  const { t } = copy;
  const rows = mechanismEvidence(event).map((row, index) => {
    const components = [row.surfacePartitionDeltaMm, row.storageOverflowDeltaMm, row.subsurfaceDeltaMm];
    const rain = event.rows[index].peakRunoffMmh === 0 ? copy.noPeak : crossEventReportValue(row.peakRainMmh, 2, false, copy.unconfirmed);
    return `<tr><th scope="row">${escapeHtml(row.scheme)}</th>${components.map(value =>
      `<td>${index === 0 ? copy.reference : crossEventReportValue(value, 2, true, copy.unconfirmed)}</td>`).join("")}<td>${rain}</td></tr>`;
  }).join("");
  return `<div class="table-scroll" role="region" aria-label="${t("Mechanism evidence", "机制证据")}" tabindex="0">
      <table><caption>${t("Runoff component differences and rainfall at peak", "径流分量差值与峰现时步雨强")}</caption>
        <thead><tr><th scope="col">${copy.scheme}</th><th scope="col">${t("Δ Surface partition (mm)", "Δ 地表产流分配（mm）")}</th>
          <th scope="col">${t("Δ Storage overflow (mm)", "Δ 储水溢出（mm）")}</th><th scope="col">${t("Δ Subsurface runoff (mm)", "Δ 地下径流（mm）")}</th>
          <th scope="col">${t("Rain at own runoff peak (mm/h)", "本方案峰现时步雨强（mm/h）")}</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function eventSection(event: CrossEventResult, index: number, batch: CrossEventBatch, language: Language, copy: ReportCopy) {
  const { conditions } = batch;
  const { t } = copy;
  const valueText = (value: number | null, digits = 2, signed = false) => crossEventReportValue(value, digits, signed, copy.unconfirmed);
  const { forcing, label } = crossEventReportInput(event.input, language);
  const title = forcing?.title ?? label;
  const reference = event.rows.find(row => row.scheme === batch.baseline);
  const rows = event.rows.map(row => {
    const baseline = row.scheme === batch.baseline;
    const noPositivePeak = row.peakRunoffMmh === 0;
    const noPeak = copy.notApplicable + " · " + copy.noPeak;
    const peakTime = row.peakElapsedHours === null && noPositivePeak ? noPeak : valueText(row.peakElapsedHours);
    const deltaTime = row.deltaPeakHours === null && (noPositivePeak || reference?.peakRunoffMmh === 0)
      ? noPeak : valueText(row.deltaPeakHours, 2, true);
    return `<tr>
      <th scope="row">
        ${escapeHtml(row.scheme)}${baseline ? " · " + copy.baseline : ""}
        <span class="small">${escapeHtml(schemeName(row.scheme, language))}</span>
      </th>
      <td>${valueText(row.totalRunoffMm)}</td>
      <td>${baseline ? copy.reference : valueText(row.deltaTotalRunoffMm, 2, true)}</td>
      <td>${valueText(row.peakRunoffMmh)}</td>
      <td>${baseline ? copy.reference : valueText(row.deltaPeakRunoffMmh, 2, true)}</td>
      <td>${peakTime}${forcing && row.peakElapsedHours !== null
        ? `<span class="small">${eventTime(forcing, row.peakElapsedHours, copy.unconfirmed)}</span>` : ""}</td>
      <td>${baseline ? copy.reference : deltaTime}</td>
    </tr>`;
  }).join("");
  return `<section class="card event" aria-labelledby="event-${index}">
    <h3 id="event-${index}">${index + 1}. ${escapeHtml(title)}</h3>
    <dl class="facts">
      <div><dt>${t("Input", "输入类型")}</dt><dd>${forcing?.source ? t("Observed station rainfall", "站点实测降水") : forcing
        ? t("Imported rainfall series", "导入的降水序列") : t("Uniform teaching rainfall", "教学用均匀降雨")}</dd></div>
      ${title !== label ? `<div><dt>${t("Comparison label", "对比标签")}</dt><dd>${escapeHtml(label)}</dd></div>` : ""}
      ${forcing?.source ? `<div><dt>${t("Station", "站点")}</dt><dd>${escapeHtml(forcing.location)}</dd></div>` : ""}
      <div><dt>${t("Rainfall depth", "累计降水")}</dt><dd>${valueText(event.rainfallMm, forcing?.precision ?? 2)} mm</dd></div>
      <div><dt>${t("Simulation window", "模拟时长")}</dt><dd>${valueText(event.durationHours)} h</dd></div>
      <div><dt>${t("Model time step", "模型时间步长")}</dt><dd>${valueText(event.stepMinutes)} min</dd></div>
      ${forcing ? `
        <div><dt>${t("Rainfall intervals", "降水记录间隔")}</dt><dd>${valueText(forcing.intervalMinutes, 0)} min</dd></div>
        <div><dt>${t("Local window", "当地时间范围")}</dt><dd>${eventTime(forcing, 0, copy.unconfirmed)}${t(" to ", " 至 ")}${eventTime(forcing, event.durationHours, copy.unconfirmed)}
          <span class="small">${escapeHtml(forcing.clockLabel)} · ${escapeHtml(forcing.timeZone)}</span></dd></div>
        <div><dt>${t("UTC window", "UTC 时间范围")}</dt><dd>${eventTime(forcing, 0, copy.unconfirmed, true)}${t(" to ", " 至 ")}${eventTime(forcing, event.durationHours, copy.unconfirmed, true)}</dd></div>
      ` : `<div><dt>${t("Uniform rainfall", "均匀降雨")}</dt><dd>${valueText(conditions.rain)} mm/h${t(" for ", "，持续 ")}${valueText(conditions.duration)} h
        <span class="small">${t(`Followed by ${drainHours} h of drainage`, `停雨后继续模拟 ${drainHours} h 排水`)}</span></dd></div>`}
    </dl>
    ${forcing?.context ? `<p class="context">${escapeHtml(forcing.context)}</p>` : ""}
    <div class="table-scroll" role="region" aria-label="${t("Runoff and baseline differences", "径流结果及相对基准的差值")}" tabindex="0">
      <table>
        <caption>${t("Simulated runoff and within-event differences", "模拟径流及同一事件内的方案差值")}</caption>
        <thead><tr>
          <th scope="col">${copy.scheme}</th>
          <th scope="col">${t("Total", "累计径流深")} <span class="small">mm</span></th>
          <th scope="col">${t("Δ Total", "Δ 累计径流深")} <span class="small">mm</span></th>
          <th scope="col">${t("Peak rate", "峰值径流率")} <span class="small">mm/h</span></th>
          <th scope="col">${t("Δ Peak rate", "Δ 峰值径流率")} <span class="small">mm/h</span></th>
          <th scope="col">${t("Peak elapsed time", "峰现时间")} <span class="small">h</span></th>
          <th scope="col">${t("Δ Peak elapsed time", "Δ 峰现时间")} <span class="small">h</span></th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    ${eventMechanisms(event, copy)}
    ${forcing ? eventSources(forcing, copy, event.input.forcing?.source?.credit) : ""}
  </section>`;
}

function chartFigure(filename: string, name: string, caption: string) {
  if (/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.png$/i.exec(filename)?.[0] !== filename) {
    throw new Error("The report needs a relative PNG filename within its package.");
  }
  return `<figure class="card">
    <figcaption><strong>${escapeHtml(name)}</strong><span>${escapeHtml(caption)}</span></figcaption>
    <a href="${escapeHtml(filename)}"><img src="${escapeHtml(filename)}" alt="${escapeHtml(name + ". " + caption)}"></a>
  </figure>`;
}

export function buildCrossEventReportHtml(
  batch: CrossEventBatch,
  metric: CrossEventMetric,
  reproduceUrl: string,
  images: { bars: string; heatmap: string | null },
  language: Language = "en",
): string {
  const { baseline, comparisons, conditions, events } = batch;
  const copy = crossEventReportCopy(language);
  const { t } = copy;
  const valueText = (value: number | null, digits = 2) => crossEventReportValue(value, digits, false, copy.unconfirmed);
  const schemeIds = [baseline, ...comparisons];
  const metricName = copy.metricNames[metric];
  const schemeList = schemeIds.map((id, index) =>
    `<li><strong>${escapeHtml(id)}</strong> · ${escapeHtml(schemeName(id, language))}${index === 0 ? ` <span class="badge">${copy.baseline}</span>` : ""}</li>`,
  ).join("");
  const charts = [
    chartFigure(images.bars, t("Runoff by event and scheme", "各事件与方案的模拟径流"),
      t(metricName + " for each event and selected scheme in report order.", `按报告中的事件和方案顺序显示${metricName}。`)),
    images.heatmap
      ? chartFigure(images.heatmap, t("Differences from baseline", "相对基准方案的差值"),
        t(metricName + " for each alternative minus " + baseline + " in the same event.", `在同一事件内，计算各方案的${metricName}相对基准方案 ${baseline} 的差值。`))
      : `<p class="context">${comparisons.length
        ? t("The heatmap image is unavailable. Signed differences appear in the results tables.", "热力图暂不可用。结果表中列出了带正负号的差值。")
        : t("The comparison uses the baseline alone. A difference heatmap requires a comparison scheme.", "本次仅运行了基准方案。加入对比方案后可绘制差值热力图。")}</p>`,
  ].join("");
  return `<!doctype html>
<html lang="${t("en", "zh-CN")}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${copy.title}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; color: #182f2a; background: #f4f7f4; font: 16px/1.55 system-ui, "Microsoft YaHei", "PingFang SC", sans-serif; }
    main { max-width: 1110px; margin: 0 auto; padding: 28px 22px 50px; }
    h1, h2, h3, p { margin: 0 0 12px; }
    h1 { font-size: clamp(1.9rem, 4vw, 3rem); line-height: 1.13; letter-spacing: -.025em; }
    h2 { font-size: 1.4rem; }
    h3 { font-size: 1.12rem; }
    a { color: #10614d; text-decoration-thickness: .08em; text-underline-offset: .16em; }
    a:focus-visible, [tabindex]:focus-visible, summary:focus-visible { outline: 2px solid #15735b; outline-offset: 3px; }
    .hero { padding: clamp(21px, 4vw, 38px); color: #f1fbf5; background: #153f36; border-radius: 14px; }
    .hero p { max-width: 720px; color: #dbefe4; }
    .hero a { color: #fff; }
    nav { display: flex; flex-wrap: wrap; gap: 7px 18px; }
    section { margin-top: 25px; }
    .card { background: #fff; border: 1px solid #d8e4d9; border-radius: 12px; padding: 16px 18px; }
    .facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)); margin: 0 0 14px; gap: 8px 14px; }
    .facts div { min-width: 0; padding: 7px 9px; background: #edf5ee; border-radius: 6px; }
    dt { font-weight: 700; font-size: .84em; }
    dd { margin: 2px 0 0; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
    dl.definitions dt { margin-top: .6em; }
    dl.definitions dd { color: #324e43; }
    .scheme-order { margin: 0 0 0 1.4rem; padding: 0; }
    .badge { display: inline-block; padding: 1px 7px; border-radius: 4px; background: #dceee2; color: #214d3b; font-size: .78em; }
    figure { margin: 0 0 14px; }
    figcaption { margin-bottom: 8px; }
    figcaption span, .small { display: block; color: #3d5a51; font-size: .8em; }
    img { display: block; max-width: 100%; height: auto; border: 1px solid #d8e4d9; }
    .context { padding: 9px 12px; background: #edf5ee; border-inline-start: 3px solid #389177; }
    .event { margin-top: 14px; }
    .table-scroll { overflow-x: auto; }
    .table-scroll + .table-scroll { margin-top: 12px; }
    table { width: 100%; min-width: 690px; border-collapse: collapse; font-size: .84em; }
    caption { text-align: left; margin-bottom: 6px; font-weight: 700; }
    th, td { text-align: left; padding: .48em .5em; border-bottom: 1px solid #dfebe3; vertical-align: top; }
    thead th { color: #214438; background: #edf5ee; }
    td { font-variant-numeric: tabular-nums; }
    details { margin-top: 14px; }
    summary { cursor: pointer; font-weight: 700; }
    details p { margin: 7px 0; }
    details ul { margin: 6px 0 0; }
    @media print {
      body { color: #111; background: #fff; font-size: 11pt; }
      main { max-width: none; padding: 0; }
      .hero { padding: 10px 0; color: #111; background: #fff; border-radius: 0; }
      .hero p { color: #222; }
      .hero a { color: #111; }
      .card { padding: 8px; }
      table { min-width: 0; font-size: 9pt; }
      thead { display: table-header-group; }
      th, td { padding: .27em .35em; }
      .table-scroll { overflow: visible; }
      tr, figure, .facts div { break-inside: avoid; }
      a { text-decoration: underline; }
    }
  </style>
</head>
<body>
<main>
  <header class="hero">
    <h1>${copy.title}</h1>
    <p>${t(`Compare runoff from the selected schemes under shared soil conditions and ${events.length} rainfall ${events.length === 1 ? "input" : "inputs"}.`,
      `在相同土壤条件下，比较所选方案对 ${events.length} 个降水输入的径流响应。`)}</p>
    <nav aria-label="${t("Report files", "报告文件")}">
      ${externalLink(copy.reproduce, reproduceUrl)}
      <a href="cross-event-summary.csv">${t("Open the results CSV", "打开结果 CSV")}</a>
    </nav>
  </header>
  <section class="card" aria-labelledby="settings-title">
    <h2 id="settings-title">${t("Experiment settings", "试验设置")}</h2>
    <dl class="facts">
      <div><dt>${copy.soilWetness}</dt><dd>${t(`${valueText(conditions.wetness, 0)}% of saturation`, `饱和含水量的 ${valueText(conditions.wetness, 0)}%`)}</dd></div>
      <div><dt>${copy.conductivity}</dt><dd>${valueText(conditions.conductivity, 0)} mm/h</dd></div>
      <div><dt>${copy.boundary}</dt><dd>${escapeHtml(copy.boundaries[conditions.boundary])}${schemeIds.includes("RUN5")
        ? "" : `<span class="small">${copy.appliesToRun5}</span>`}</dd></div>
      <div><dt>${copy.chartMetric}</dt><dd>${escapeHtml(metricName)}</dd></div>
    </dl>
    <h3>${copy.schemeOrder}</h3>
    <ol class="scheme-order">${schemeList}</ol>
  </section>
  <section aria-labelledby="charts-title">
    <h2 id="charts-title">${t("Charts", "图表")}</h2>
    ${charts}
  </section>
  <section class="card" aria-labelledby="mechanisms-title">
    <h2 id="mechanisms-title">${copy.mechanisms}</h2>
    ${localizeMechanismNotes(language).map(note => `<p>${escapeHtml(note)}</p>`).join("")}
    <dl class="definitions">
      ${schemeIds.map(id => `<dt>${escapeHtml(id)}</dt><dd>${escapeHtml(mechanismText(id, language))}</dd>`).join("")}
    </dl>
  </section>
  <section aria-labelledby="results-title">
    <h2 id="results-title">${t("Results by rainfall input", "各降水输入的模拟结果")}</h2>
    <p>${t(
      `Each Δ is the scheme value minus the ${escapeHtml(baseline)} value for the same rainfall input. Values in the report are formatted for reading. The CSV retains numerical precision.`,
      `每个 Δ 都是同一降水输入下的方案值减去基准方案 ${escapeHtml(baseline)} 的值。报告中的数值按显示精度格式化，CSV 保留计算精度。`,
    )}</p>
    ${events.map((event, index) => eventSection(event, index, batch, language, copy)).join("")}
  </section>
  <section class="card" aria-labelledby="methods-title">
    <h2 id="methods-title">${t("Methods and interpretation", "方法与结果解读")}</h2>
    <dl class="definitions">
      <dt>${copy.metricNames.total}</dt><dd>${t("Surface plus subsurface runoff accumulated over each event’s displayed simulation window.", "在事件对应的模拟时段内，累计地表径流和地下径流的水深。")}</dd>
      <dt>${copy.metricNames.peak}</dt><dd>${t("Maximum simulated surface plus subsurface runoff rate over the model time steps.", "各模型时步的地表径流率与地下径流率之和的最大值。")}</dd>
      <dt>${copy.metricNames.timing}</dt><dd>${t("Time from the start of the event to the end of the first step with the positive peak runoff rate.", "从模拟开始到首次出现正径流峰值的时步结束所经过的时间。")}</dd>
      <dt>${t("Value status", "数值状态")}</dt><dd>${t("Zero is a numerical result. Unconfirmed marks an unavailable value. A peak time and its difference are inapplicable when the relevant simulation has no positive peak.", "零为计算结果。“待确认”表示数值不可用。任一相关模拟未出现正径流峰值时，相应的峰现时间或峰现时间差不适用。")}</dd>
    </dl>
    <p>${t(`Station and imported forcing use the available rainfall interval totals, spread evenly within each recorded interval. Those simulations end at the end of the record. The uniform input includes ${drainHours} h of drainage after rainfall stops.`,
      `站点观测和导入的降水量均在各记录时段内均匀分配，模拟在降水记录结束时停止。均匀降雨停雨后继续模拟 ${drainHours} h 排水。`)}</p>
    <p>${t(
      "All runoff metrics describe a simplified teaching soil column with common soil settings within and across events. Stored water can contribute to simulated runoff. Observed stations establish the precipitation forcing and the drought classifications describe the regional context. Initial soil conditions are prescribed for the comparison. Evaluation of the simulated responses requires suitable runoff and soil moisture observations.",
      "所有径流指标来自简化的教学土柱，方案之间和事件之间采用相同的土壤设置。初始储水可补给模拟径流。站点观测提供降水驱动，干旱等级说明区域背景，初始土壤条件由试验统一设定。评价模拟响应需要相应的径流和土壤水分观测。",
    )}</p>
    <p>${t(
      `The scheme names refer to ${externalLink("NCAR Noah-MP " + version, releaseUrl)}. The teaching setup pairs the surface and subsurface runoff options by number.`,
      `教学演示按相同编号配对地表和地下径流选项。方案名称参照 ${externalLink("NCAR Noah-MP " + version, releaseUrl)}。`,
    )}</p>
    <ul>
      <li>${externalLink(t("Noah-MP technical description", "Noah-MP 技术说明"), manualUrl)}</li>
      <li>${externalLink(t("He et al. (2023), Community Noah-MP v5.0 model description", "He 等（2023），社区版 Noah-MP v5.0 模型说明"), paperUrl)}</li>
      <li>${externalLink(t("Pinned soil-water option dispatch", "固定版本的土壤水文选项源码"), upstreamFile("src/SoilWaterMainMod.F90"))}</li>
      <li>${externalLink(t("NCAR software terms", "NCAR 软件许可条款"), upstreamFile("LICENSE.txt"))}</li>
    </ul>
    ${language === "zh" ? `<p>Noah-MP 建模系统由美国国家大气研究中心（NCAR）与合作高校共同开发。NCAR 由美国国家科学基金会资助。</p>` : ""}
    <p lang="en">The Noah-MP modeling system was developed at the National Center for Atmospheric Research (NCAR) with collaborations from university partners. NCAR is sponsored by the United States National Science Foundation.</p>
  </section>
</main>
</body>
</html>`;
}
