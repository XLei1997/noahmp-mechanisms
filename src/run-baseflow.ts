import type { RunFrame } from "./runoff";
import { aligned, mathNumber as n, type RunCalculation } from "./run-calculations.ts";

const m = String.raw;
const mm = m`\,\mathrm{mm}`;

// As in the teaching solver, z is the depth at the start of the step,
// whereas W_b is measured after redistribution and before withdrawal.
export function baseflowSteps(frame: RunFrame, zh: boolean): RunCalculation["steps"] {
  const tr = frame.trace;
  if (!tr) return [];
  const t = (en: string, cn: string) => zh ? cn : en;
  const p = tr.partition, b = tr.baseflow;
  const dt = n(tr.step), water = n(b.bottomWater), store = n(b.available);
  const demand = n(b.demand), result = n(tr.subsurface);
  const steps: RunCalculation["steps"] = [];

  if (p.id !== "RUN2") {
    const recharge = p.id === "RUN1" || p.id === "RUN5";
    const wetness = n(b.bottomWetness);
    const s = wetness.includes("\\times") ? m`(${wetness})` : wetness;
    steps.push({
      label: t("Drainage from the bottom layer", "底层土壤排水"),
      tex: aligned(
        m`s_b&=W_b/C_b\approx ${water}/${n(b.bottomCapacity)}\approx ${wetness}`,
        m`D&=K\Delta t\,s_b^{4.6}`,
        m`&\approx ${n(tr.conductivity)}\times ${dt}\times ${s}^{4.6}`,
        m`&\approx ${n(b.drainageDemand!)}${mm}`,
      ),
      note: t("After vertical transfers, divide bottom-layer storage by its capacity. Wetter soil drains faster.",
        "层间水分重新分配后，用底层储水量除以该层容量。底层越湿，排水越快。"),
    });
    if (!recharge) {
      steps.push({
        label: t("Free drainage", "自由排水"),
        tex: aligned(
          m`R_b&=\min(W_b,D)`,
          m`&\approx\min(${water},${demand})\approx ${result}${mm}`,
        ),
        note: t("Drainage leaves the soil column directly as subsurface runoff.",
          "这部分水直接离开土柱，计入地下径流。"),
      });
      return steps;
    }
  }

  const depth = n(frame.drivers.depth!);
  if (p.id === "RUN1" || p.id === "RUN5") {
    const aquifer = n(p.aquifer!), recharge = n(b.recharge);
    const adjacent = b.adjacentDepth, open = adjacent !== null;
    const exchange = open ? [
      m`L&=\max[-(A+J_g),1.8(z-z_n)\Delta t]`,
      m`&\approx\max[-(${aquifer}+${recharge}),`,
      m`&\qquad 1.8(${depth}-${n(adjacent)})\times ${dt}]`,
      m`&\approx ${n(b.lateral)}${mm}`,
    ] : [];
    const lateral = b.lateral < 0 ? n(b.lateral) : "+" + n(b.lateral);
    steps.push({
      label: open ? t("Recharge and lateral exchange", "含水层补给与侧向交换")
        : t("Aquifer recharge", "含水层补给"),
      tex: aligned(
        m`J_g&=\min(W_b,D)\approx ${recharge}${mm}`,
        ...exchange,
        m`A_*&=A+J_g${open ? "+L" : ""}`,
        m`&\approx ${aquifer}+${recharge}${open ? lateral : ""}\approx ${store}${mm}`,
      ),
      note: open
        ? t("A is the initial aquifer store. Water enters when the neighboring depth zₙ (m) is smaller than z. Negative L means outflow.",
          "A 是步初含水层储水量。邻区埋深 zₙ（m）小于本地埋深 z 时水流入。L 为负表示水流出。")
        : t("Recharge adds to the initial aquifer store A before discharge. There is no lateral exchange.",
          "底层排水先补给步初储水量为 A 的含水层，再计算出流。本步无侧向交换。"),
    });
  }

  const fromSoil = p.id === "RUN2";
  const potential = p.id === "RUN5" ? [
    m`B_*&=[0.7+1.9\max(0,2.9-z)]\Delta t`,
    m`&\approx [0.7+1.9\max(0,2.9-${depth})]`,
    m`&\qquad\times ${dt}\approx ${demand}${mm}`,
  ] : [
    m`B_*&=3.5e^{-0.72z}\Delta t`,
    m`&\approx 3.5e^{-0.72\times ${depth}}\times ${dt}\approx ${demand}${mm}`,
  ];
  steps.push({
    label: fromSoil ? t("Withdrawal from the soil profile", "整层土柱取水")
      : t("Aquifer discharge", "含水层出流"),
    tex: aligned(
      ...potential,
      m`R_b&=\min(${fromSoil ? m`\textstyle\sum_i W_i` : "A_*"},B_*)`,
      m`&\approx\min(${store},${demand})\approx ${result}${mm}`,
    ),
    note: fromSoil
      ? t("Depth z (m) sets demand. The model takes water from the bottom layer first, then works upward until demand is met or the soil runs dry.",
        "步初埋深 z（m）决定取水需求。从底层开始向上逐层取水，直到满足需求或土柱无水可取。")
      : t("The starting depth z (m) sets potential discharge. Actual discharge cannot exceed the available aquifer water.",
        "步初埋深 z（m）决定潜在出流量。实际出流量受当前含水层可用水量限制。"),
  });
  return steps;
}
