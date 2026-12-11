import type { Language } from "./i18n";
import { mechanismNotes, schemeMechanism } from "./cross-event-mechanisms";
import type { RainEvent } from "./rainfall";
import { runSchemes } from "./schemes";
import type { RunId } from "./schemes";

type SchemeText = Record<"name" | "family" | "input" | "partition" | "drainage" | "formula" | "question", string>;
const chineseSchemes: Record<RunId, SchemeText> = {
  RUN1: { name: "TOPMODEL 与地下水", family: "地下水位与饱和面积", input: "土壤向含水层的补给及含水层储量", partition: "由随时间演变的地下水位估算饱和面积比例，并按该比例将地表来水分配为径流。", drainage: "含水层补给和排泄共同改变储量及地下水位。", formula: "Qₛ ≈ P × fₛₐₜ(z)。含水层储量变化为补给减去排泄。", question: "提高初始土壤湿度，观察含水层补给及降雨结束后的排泄。" },
  RUN2: { name: "TOPMODEL 平衡地下水位", family: "由土壤湿度诊断地下水位", input: "各层土壤含水量及其饱和亏缺", partition: "根据土壤含水量诊断平衡地下水位，再估算产生径流的饱和面积。", drainage: "地下径流随诊断的地下水埋深变化。", formula: "z = f(土壤含水量)，fₛₐₜ ∝ exp(−a z)，Qₛ ≈ P × fₛₐₜ。", question: "用同一降雨比较此方案与 RUN1 的雨后排泄。" },
  RUN3: { name: "Schaake（1996）", family: "地表供水与入渗能力", input: "单个时步的地表供水量和土壤可用储水容量", partition: "估算当前时步的入渗量，剩余地表来水形成径流。", drainage: "重力驱动土柱底部的自由排水。", formula: "入渗深 I = P × C / (P + C)，C 为该时步的有效可用储水容量。", question: "固定初始土壤湿度并提高雨强，观察入渗和产流分配。" },
  RUN4: { name: "BATS", family: "土壤湿度的幂函数响应", input: "约 2 m 土柱的深度加权相对湿度", partition: "取相对湿度的四次方估算饱和面积，再分配地表来水。", drainage: "土柱底部自由排水。", formula: "fₛₐₜ ≈ w̄⁴，Qₛ ≈ P × fₛₐₜ。", question: "固定降雨，从较干逐步调到较湿，观察产流面积的非线性变化。" },
  RUN5: { name: "TOPMODEL 与 MMF", family: "地下水位、河道交换与侧向地下水流", input: "地下水位、河床边界和相邻网格水头", partition: "由地下水位估算地表饱和面积比例，并据此分配地表来水。", drainage: "完整驱动启用时，地下水可在网格间交换并向河道排泄。", formula: "地下水埋深控制地表分配，水头差决定侧向交换方向。", question: "调整相邻水头，观察侧向交换如何进入水量平衡。" },
  RUN6: { name: "可变入渗容量（VIC）", family: "网格内储水容量的空间差异", input: "浅层土壤水分、最大储水量及储水容量分布", partition: "低容量区域先达到饱和，并将额外来水转为径流。", drainage: "土柱底部自由排水。", formula: "对容量分布积分以分配来水。浅层土壤变湿时，饱和区域通常扩大。", question: "拖动降雨过程的时间轴，观察浅层土壤湿润时的产流面积。" },
  RUN7: { name: "新安江", family: "张力水与自由水", input: "由浅层土壤湿度和田间持水量估算的张力水与自由水储量", partition: "张力水容量分布控制透水区产流，自由水储量影响地表径流份额。", drainage: "当前配对采用土柱底部自由排水。", formula: "地表径流与透水区产流量和自由水分配系数的乘积成正比。", question: "提高初始土壤湿度，查看超过演示中的田间持水量阈值后的分配。" },
  RUN8: { name: "动态 VIC", family: "蓄满产流与超渗产流", input: "浅层储水量、容量分布和随时间变化的入渗能力", partition: "演示以 Philip 型入渗能力表示超渗产流，并单独计算蓄满产流。", drainage: "土柱底部自由排水。", formula: "地表分配为蓄满和超渗分量之和。Philip 型入渗能力随土壤湿润而变化。", question: "从较干的土壤开始并逐渐提高雨强，观察两种地表产流途径。" },
};

export function localizeScheme(id: RunId, language: Language) {
  return language === "zh" ? { ...runSchemes[id], ...chineseSchemes[id] } : runSchemes[id];
}

export const schemeName = (id: RunId, language: Language) => localizeScheme(id, language).name;

export function mechanismText(id: RunId, language: Language): string {
  if (language === "en") return schemeMechanism(id);
  const { partition, drainage } = chineseSchemes[id];
  if (id === "RUN5") return partition + "演示含水层接收土壤补给，排泄量随地下水埋深改变。关闭边界时侧向交换为零，指定相邻水头时则由水头差控制。结果表示河道汇流之前的土柱通量。";
  return partition + drainage;
}

export function localizeMechanismNotes(language: Language): readonly string[] {
  return language === "en" ? mechanismNotes : [
    "地表来水分配、储水溢出和地下排水三个分量合计为模拟总径流相对基准的差值。三者会随土壤和地下水储量变化而相互影响。识别单一过程的作用需要受控敏感性试验。",
    "地下径流可以来自土壤或含水层已有的储水。表中的雨强取各方案首次达到正径流峰值的时步，这一时步可能处于无雨时段。",
    "每场事件的所有方案使用相同的降水窗口。台站和导入序列模拟至记录结束，均匀降雨模拟包含雨后排水阶段。",
  ];
}

type EventText = { shortTitle: string; title: string; location: string; context?: string; label: string; method: string; credit: string };
const droughtMethod = "采用 P_CALC 字段连续 168 条经过质量控制的逐小时降水量（mm），保留记录中的零值。以 UTC 标记的整点表示小时结束，回放采用当地夏令时记录对应小时的开始时刻。干旱等级由台站坐标与起止日期的周尺度干旱地图叠置判定。";
const droughtCredit = "美国 NOAA 国家环境信息中心，美国气候参考网（USCRN，CC0 1.0）。数据引用 Diamond 等（2013）。干旱等级来自美国干旱监测（NDMC、USDA 和 NOAA）。";
const chineseEvents: Record<string, EventText> = {
  "zhengzhou-2021": {
    shortTitle: "郑州暴雨（中国，2021）", title: "2021 年 7 月 20 日郑州暴雨", location: "郑州国家气象站",
    label: "Zhang 等（2026），补充表 S2", method: "选取郑州国家气象站连续 24 小时降水观测。时间标记为区间起始时刻，保留已发布雨量。国务院调查报告核实了 24 小时累计降水量和最大一小时雨强。",
    credit: "Chunxia Zhang、Ziyu Wang 和 Nana Kong（2026），Water 18(19), 2428。CC BY 4.0。",
  },
  "harvey-2017": {
    shortTitle: "飓风哈维（美国，2017）", title: "2017 年 8 月飓风哈维降雨", location: "美国德州沿海 Port Aransas 32 NNE 气候参考网台站（WBAN 23906）",
    context: "所选窗口覆盖哈维首次登陆及随后数小时，记录来自登陆点附近的德州沿海台站。",
    label: "NOAA USCRN Hourly02 台站文件", method: "采用 P_CALC 字段中连续 48 条经过质量控制的降水量（mm）。原始记录以小时结束时刻标记，回放采用美国中部夏令时的小时起始时刻。48 条记录均可用，含 14 个实测零降水小时。",
    credit: "美国 NOAA 国家环境信息中心，美国气候参考网（USCRN，CC0 1.0）。网络说明见 Diamond 等（2013）。",
  },
  "germany-2021": {
    shortTitle: "德国西部暴雨（2021）", title: "2021 年 7 月 14 日德国西部暴雨", location: "德国科隆-施塔姆海姆，DWD 台站 02968",
    context: "低压系统 Bernd 带来的持续强降雨是德国西部及邻国严重洪水的诱因之一。",
    label: "德国气象局 DWD 逐小时台站档案", method: "采用连续 24 条逐小时 R1 降水量（mm）。原记录标称 UTC 时刻为 2021071323 至 2021071422；用同站 10 分钟记录核对后，回放以 UTC 每小时第 50 分钟为区间结束。原雨量及零值均保留。各行 QN_8 = 3，表示自动质量控制与订正，降水相态标志待确认。",
    credit: "德国气象局（DWD）气候数据中心，德国逐小时台站降水观测，台站 02968。CC BY 4.0。",
  },
  "hagibis-2019": {
    shortTitle: "台风海贝思（日本，2019）", title: "台风海贝思在箱根的降雨", location: "日本神奈川县箱根 AMeDAS 台站",
    context: "回放覆盖 2019 年 10 月 12 日并采用固定整点。日本气象厅还报告，截至日本标准时 19:21 的滑动一小时降水为 85.0 mm。",
    label: "日本气象厅箱根逐小时降水，2019 年 10 月 12 日", method: "录入连续 24 条无质量标记的逐小时降水量（mm），将日本标准时 01–24 时的区间结束标签换算为区间起始时刻。原雨量含两个报告为 0.0 mm 的时次均保留。按 0.5 mm 的报告分辨率，0.0 mm 可能包含微量降水。",
    credit: "Noah-MP 物理过程实验室根据日本气象厅（JMA）箱根 AMeDAS 观测整理。公共数据许可证 1.0。",
  },
  "california-drought-2014": {
    shortTitle: "加州干旱（2014）", title: "2014 年 7 月加州干旱期降水", location: "美国加州 USCRN Yosemite Village 12 W 台站（WBAN 53150）",
    context: "美国干旱监测在 2014 年 7 月 15 日和 22 日将台站所在地评为异常干旱（D4）。该记录覆盖区域干旱期内连续七天的当地降水。",
    label: "NOAA USCRN Hourly02 台站记录", method: droughtMethod, credit: droughtCredit,
  },
  "texas-drought-2011": {
    shortTitle: "得州干旱（2011）", title: "2011 年 10 月得州干旱期降水", location: "美国得州 USCRN Austin 33 NW 台站（WBAN 23907）",
    context: "美国干旱监测在 2011 年 10 月 4 日和 11 日将台站所在地评为异常干旱（D4）。该记录覆盖区域干旱期内连续七天的当地降水。",
    label: "NOAA USCRN Hourly02 台站记录", method: droughtMethod, credit: droughtCredit,
  },
  "central-plains-drought-2012": {
    shortTitle: "美国中部大平原干旱（2012）", title: "2012 年 7 月美国中部大平原干旱期降水", location: "美国内布拉斯加州 USCRN Lincoln 8 ENE 台站（WBAN 94995）",
    context: "美国干旱监测在 2012 年 7 月 24 日和 31 日将台站所在地评为重度干旱（D2）。该记录覆盖区域干旱期内连续七天的当地降水。",
    label: "NOAA USCRN Hourly02 台站记录", method: droughtMethod, credit: droughtCredit,
  },
};

const chineseSourceLinks: Record<string, string> = {
  "Supplementary data": "补充数据", "State Council investigation report": "国务院调查报告",
  "Hourly data documentation": "逐小时数据说明", "USCRN data citation": "USCRN 数据引用说明",
  "Data license": "数据许可", "NOAA Hurricane Harvey report": "NOAA 飓风哈维报告",
  "DWD hourly dataset description": "DWD 逐小时数据集说明", "DWD 10-minute archive for timing check": "用于核对时刻的 DWD 10 分钟档案",
  "DWD terms (CC BY 4.0)": "DWD 使用条款（CC BY 4.0）", "Flood event analysis (Mohr et al., 2023)": "洪水事件分析（Mohr 等，2023）",
  "JMA observation times": "日本气象厅观测时间说明", "JMA quality symbols and trace amounts": "日本气象厅质量标记与微量降水说明",
  "JMA Hagibis event report": "日本气象厅海贝思事件报告", "JMA terms of use": "日本气象厅使用条款",
  "Public Data License 1.0": "公共数据许可证 1.0", "Precipitation fields and time conventions": "降水字段与时间定义",
  "USCRN data license": "USCRN 数据许可", "U.S. Drought Monitor map at start (GIS download)": "起始日美国干旱监测地图（GIS）",
  "U.S. Drought Monitor map at end (GIS download)": "结束日美国干旱监测地图（GIS）",
};

export function localizeEvent<T extends RainEvent>(event: T, language: Language): T {
  if (language === "en") return event;
  if (!event.source) return { ...event, location: "台站及数据来源待确认" };
  const localized = chineseEvents[event.id];
  if (!localized) return event;
  const { label, method, credit, ...display } = localized;
  const links = event.source.links?.map(link => ({ ...link, label: chineseSourceLinks[link.label] ?? link.label }));
  return { ...event, ...display, source: { ...event.source, label, method, credit, links } };
}
