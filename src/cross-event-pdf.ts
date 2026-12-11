import type { CrossEventMetric } from "./cross-event-charts";
import { mechanismEvidence } from "./cross-event-mechanisms";
import { crossEventReportCopy, crossEventReportInput, crossEventReportValue } from "./cross-event-report";
import type { CrossEventBatch, CrossEventResult } from "./cross-event";
import type { Language } from "./i18n";
import { localizeMechanismNotes, mechanismText, schemeName } from "./localize-data";
import { releaseUrl, upstreamFile, version } from "./model-baseline";
import { createPdfLayout } from "./pdf-layout";
import { dateAt } from "./rainfall";
import type { RainEvent } from "./rainfall";
import { drainHours } from "./runoff";
import { manualUrl, paperUrl } from "./schemes";

type PdfLayout = ReturnType<typeof createPdfLayout>;
type ReportCopy = ReturnType<typeof crossEventReportCopy>;

function numberText(copy: ReportCopy) {
  return (value: number | null, digits = 2, signed = false) =>
    crossEventReportValue(value, digits, signed, copy.unconfirmed).replace("−", "-");
}

function utcWindow(forcing: RainEvent, hours: number, separator: string): string {
  const stamp = (time: number) => new Date(time).toISOString().replace("T", " ").replace(/\.000Z$/, " UTC");
  return stamp(forcing.start) + separator + stamp(forcing.start + Math.round(hours * 3_600_000));
}

function reportLink(layout: PdfLayout, label: string, address: string) {
  let url: URL | undefined;
  try {
    url = new URL(address);
  } catch {
    // Plain text preserves the citation when the link is invalid.
  }
  if (url && (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password) {
    layout.link(label, url.href);
  } else {
    layout.paragraph(label);
  }
}

function writeOverview(layout: PdfLayout, batch: CrossEventBatch, metric: CrossEventMetric, reproduceUrl: string, language: Language, copy: ReportCopy) {
  const { baseline, comparisons, conditions, events } = batch;
  const { t } = copy;
  const valueText = numberText(copy);
  const schemes = [baseline, ...comparisons];
  layout.heading(copy.title, 1);
  layout.paragraph(t(
    "Teaching soil-column simulations for " + events.length + " rainfall " + (events.length === 1 ? "input" : "inputs")
    + " and " + schemes.length + " runoff " + (schemes.length === 1 ? "scheme." : "schemes."),
    `教学土柱采用 ${events.length} 个降水输入，对比 ${schemes.length} 套径流方案。`,
  ));
  reportLink(layout, copy.reproduce, reproduceUrl);

  layout.heading(t("Shared experiment settings", "共同试验设置"), 2);
  layout.paragraph(copy.soilWetness + t(` ${valueText(conditions.wetness, 0)}% of saturation`, `为饱和含水量的 ${valueText(conditions.wetness, 0)}%`));
  layout.paragraph(copy.conductivity + " " + valueText(conditions.conductivity, 0) + " mm/h");
  layout.paragraph(copy.boundary + " · " + copy.boundaries[conditions.boundary]
    + (schemes.includes("RUN5") ? "" : " (" + t("applies when RUN5 is selected", copy.appliesToRun5) + ")"));
  if (events.some(event => event.input.forcing === null)) {
    layout.paragraph(t(
      `Uniform rainfall ${valueText(conditions.rain)} mm/h for ${valueText(conditions.duration)} h, followed by ${drainHours} h of drainage.`,
      `均匀降雨雨强 ${valueText(conditions.rain)} mm/h，持续 ${valueText(conditions.duration)} h，停雨后继续模拟 ${drainHours} h 排水。`,
    ));
  }
  layout.paragraph(copy.chartMetric + " · " + copy.metricNames[metric]);
  layout.heading(copy.schemeOrder, 3);
  for (const [index, id] of schemes.entries()) {
    layout.paragraph((index + 1) + ". " + id + " · " + schemeName(id, language) + (index === 0 ? t(" (baseline)", "（基准）") : ""));
  }

  layout.heading(t("Metric definitions and interpretation", "指标定义与结果解读"), 2);
  layout.paragraph(t("Total runoff is the accumulated surface plus subsurface runoff over the displayed simulation window.", "累计径流深为模拟时段内地表径流与地下径流的累计水深之和。"));
  layout.paragraph(t("Peak runoff rate is the greatest surface plus subsurface runoff rate over the model time steps.", "峰值径流率为各时步地表径流率与地下径流率之和的最大值。"));
  layout.paragraph(t("Peak elapsed time runs from the beginning of the simulation to the end of the first step with the positive peak.", "峰现时间为从模拟开始到首次出现正径流峰值的时步结束所经过的时间。"));
  layout.paragraph(t(
    `Each change is the scheme value minus the ${baseline} value for the same rainfall input. Reference identifies the baseline. Unconfirmed marks an unavailable result. N/A marks a timing result or timing difference without a positive peak in the relevant run.`,
    `各项差值由同一降水输入下的方案值减去基准方案 ${baseline} 的值获得。零为计算结果，“待确认”表示数值不可用。相关模拟未出现正径流峰值时，相应的峰现时间或峰现时间差不适用。`,
  ));
  layout.paragraph(t(
    "The simulation spreads each observed or imported rainfall amount evenly over its input interval and stops at the end of that record. Initial soil conditions are prescribed. Stored water can contribute to runoff.",
    "站点实测或导入的降水量在各输入时段内均匀分配，模拟在记录结束时停止。试验统一设定初始土壤条件，初始储水可补给径流。",
  ));
  layout.paragraph(t(
    "This teaching setup pairs surface and subsurface runoff options by number. Evaluation of the simulated responses requires suitable runoff and soil moisture observations.",
    "该教学土柱按相同编号配对地表和地下径流选项。评价模拟响应需要相应的径流和土壤水分观测。",
  ));
  reportLink(layout, t("NCAR Noah-MP " + version + " release", "NCAR Noah-MP " + version + " 发布页"), releaseUrl);
  reportLink(layout, t("He et al. (2023), Community Noah-MP v5.0 model description", "He 等（2023），社区版 Noah-MP v5.0 模型说明"), paperUrl);
  reportLink(layout, t("Noah-MP technical description", "Noah-MP 技术说明"), manualUrl);
  reportLink(layout, t("NCAR software terms", "NCAR 软件许可条款"), upstreamFile("LICENSE.txt"));
  if (language === "zh") {
    layout.paragraph("Noah-MP 建模系统由美国国家大气研究中心（NCAR）与合作高校共同开发。NCAR 由美国国家科学基金会资助。", { size: 9, muted: true });
  }
  layout.paragraph("The Noah-MP modeling system was developed at the National Center for Atmospheric Research (NCAR) with collaborations from university partners. NCAR is sponsored by the United States National Science Foundation.", { size: 9, muted: true });
}

function writeMechanisms(layout: PdfLayout, batch: CrossEventBatch, language: Language, copy: ReportCopy) {
  layout.heading(copy.mechanisms, 2);
  for (const note of localizeMechanismNotes(language)) layout.paragraph(note);
  layout.heading(copy.t("Mechanisms represented by the selected schemes", "所选方案表征的物理过程"), 3);
  for (const id of [batch.baseline, ...batch.comparisons]) {
    layout.paragraph(id + " · " + schemeName(id, language), { bold: true });
    layout.paragraph(mechanismText(id, language));
  }
}

function writeEvent(layout: PdfLayout, event: CrossEventResult, index: number, batch: CrossEventBatch, language: Language, copy: ReportCopy) {
  const { t } = copy;
  const valueText = numberText(copy);
  const { forcing, label } = crossEventReportInput(event.input, language);
  const title = forcing?.title ?? label;
  layout.heading((index + 1) + ". " + title, 2);
  if (title !== label) layout.paragraph(t("Comparison label · ", "对比标签 · ") + label, { muted: true });
  if (forcing?.source) layout.paragraph(t("Observed station rainfall · ", "站点实测降水 · ") + forcing.location);
  else if (forcing) layout.paragraph(copy.importedProvenance);
  else layout.paragraph(t(`Uniform teaching rainfall followed by ${drainHours} h of drainage.`, `均匀降雨停雨后继续模拟 ${drainHours} h 排水。`));
  const rainfall = valueText(event.rainfallMm, forcing?.precision ?? 2);
  const duration = valueText(event.durationHours);
  const step = valueText(event.stepMinutes);
  layout.paragraph(t(
    `${rainfall} mm rainfall across a ${duration} h simulation window. Model time step ${step} min.`,
    `累计降水 ${rainfall} mm，模拟时长 ${duration} h，模型时间步长 ${step} min。`,
  ));
  if (forcing) {
    const separator = t(" to ", " 至 ");
    layout.paragraph(t("Local window ", "当地时间范围 ") + dateAt(forcing, 0) + separator + dateAt(forcing, event.durationHours)
      + " (" + forcing.clockLabel + ", " + forcing.timeZone + ").");
    layout.paragraph(t("UTC window ", "UTC 时间范围 ") + utcWindow(forcing, event.durationHours, separator)
      + t(". Input interval ", "。降水记录间隔 ") + valueText(forcing.intervalMinutes, 0) + t(" min.", " min。"));
    if (forcing.context) layout.paragraph(forcing.context, { muted: true });
  }

  const reference = event.rows.find(row => row.scheme === batch.baseline);
  const rows = event.rows.map(row => {
    const baseline = row.scheme === batch.baseline;
    const noPositivePeak = row.peakRunoffMmh === 0;
    const hasPeakTime = row.peakElapsedHours !== null;
    const peakTime = !hasPeakTime && noPositivePeak ? copy.notApplicable : valueText(row.peakElapsedHours);
    const deltaTime = row.deltaPeakHours === null && (noPositivePeak || reference?.peakRunoffMmh === 0)
      ? copy.notApplicable : valueText(row.deltaPeakHours, 2, true);
    return [
      row.scheme + (baseline ? t(" (baseline)", "（基准）") : ""),
      valueText(row.totalRunoffMm),
      baseline ? copy.reference : valueText(row.deltaTotalRunoffMm, 2, true),
      valueText(row.peakRunoffMmh),
      baseline ? copy.reference : valueText(row.deltaPeakRunoffMmh, 2, true),
      peakTime,
      baseline ? copy.reference : deltaTime,
    ];
  });
  layout.table([
    copy.scheme, t("Total (mm)", "累计径流深（mm）"), t("Change total (mm)", "累计径流深差（mm）"), t("Peak rate (mm/h)", "峰值径流率（mm/h）"),
    t("Change peak rate (mm/h)", "峰值径流率差（mm/h）"), copy.metricNames.timing, t("Change peak time (h)", "峰现时间差（h）"),
  ], rows, { widths: [15, 12, 14, 13, 16, 15, 15] });

  layout.heading(t("Component evidence for possible differences", "解释可能差异的径流分量证据"), 3);
  layout.paragraph(t("Changes are cumulative values relative to the same-event baseline. Rainfall is the input rate during the first step at which each scheme reaches its runoff peak.",
    "分量差值均为同一事件内相对基准方案的累计差值。雨强取各方案首次达到径流峰值的时步。"), { muted: true });
  const peakRates = new Map(event.rows.map(row => [row.scheme, row.peakRunoffMmh]));
  const evidence = mechanismEvidence(event).map(row => {
    const baseline = row.scheme === batch.baseline;
    return [
      row.scheme + (baseline ? t(" (baseline)", "（基准）") : ""),
      baseline ? copy.reference : valueText(row.surfacePartitionDeltaMm, 2, true),
      baseline ? copy.reference : valueText(row.storageOverflowDeltaMm, 2, true),
      baseline ? copy.reference : valueText(row.subsurfaceDeltaMm, 2, true),
      row.peakRainMmh === null && peakRates.get(row.scheme) === 0 ? copy.notApplicable : valueText(row.peakRainMmh),
    ];
  });
  layout.table([
    copy.scheme, t("Change in surface partition (mm)", "地表产流分配差（mm）"), t("Change in storage overflow (mm)", "储水溢出差（mm）"),
    t("Change in subsurface runoff (mm)", "地下径流差（mm）"), t("Rainfall at runoff peak (mm/h)", "峰现时步雨强（mm/h）"),
  ], evidence, { widths: [15, 22, 21, 21, 21] });
}

function writeSources(layout: PdfLayout, batch: CrossEventBatch, language: Language, copy: ReportCopy) {
  const observed = batch.events.flatMap(({ input }) => {
    const { forcing, label } = crossEventReportInput(input, language);
    return forcing?.source ? [{ eventLabel: label, source: forcing.source, originalCredit: input.forcing?.source?.credit }] : [];
  });
  if (!observed.length) return;
  layout.heading(copy.sources, 2);
  for (const { eventLabel, source, originalCredit } of observed) {
    const { label, url, credit, method, links } = source;
    layout.heading(eventLabel, 3);
    layout.paragraph(credit);
    if (originalCredit && originalCredit !== credit) layout.paragraph(originalCredit);
    layout.paragraph(method);
    reportLink(layout, label, url);
    for (const link of links ?? []) reportLink(layout, link.label, link.url);
  }
}

export async function buildCrossEventPdf(
  batch: CrossEventBatch,
  metric: CrossEventMetric,
  reproduceUrl: string,
  images: { bars: Blob; heatmap: Blob | null },
  language: Language = "en",
): Promise<Blob> {
  const copy = crossEventReportCopy(language);
  const { t } = copy;
  const metricName = copy.metricNames[metric];
  const layout = createPdfLayout(language);
  writeOverview(layout, batch, metric, reproduceUrl, language, copy);
  const wideCharts = batch.events.length > 4 || (batch.events.length >= 3 && batch.comparisons.length >= 5);
  layout.pageBreak(wideCharts ? "landscape" : "portrait");
  layout.heading(copy.figures, 2);
  await layout.image(images.bars, t(`Figure 1. ${metricName} by rainfall input and scheme.`, `图 1　各降水输入和方案的${metricName}。`));
  if (images.heatmap) {
    await layout.image(images.heatmap, t(`Figure 2. ${metricName} relative to ${batch.baseline} within each rainfall input.`,
      `图 2　同一降水输入下的${metricName}相对基准方案 ${batch.baseline} 的差值。`));
  } else {
    layout.paragraph(batch.comparisons.length
      ? t("Heatmap image unavailable. Signed changes appear in the result tables.", "热力图暂不可用。结果表中列出了带正负号的差值。")
      : t("This report includes the baseline alone. A difference heatmap requires a comparison scheme.", "本次仅运行了基准方案。加入对比方案后可绘制差值热力图。"));
  }
  layout.pageBreak("portrait");
  writeMechanisms(layout, batch, language, copy);
  for (const [index, event] of batch.events.entries()) {
    layout.pageBreak();
    writeEvent(layout, event, index, batch, language, copy);
  }
  writeSources(layout, batch, language, copy);
  return layout.finish();
}
