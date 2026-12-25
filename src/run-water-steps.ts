import type { RunFrame } from "./runoff";
import type { RunId } from "./schemes";
import { baseflowSteps } from "./run-baseflow.ts";
import { runCalculation, aligned as rows, showNumber as show, mathNumber as n } from "./run-calculations.ts";
import type { RunCalculation } from "./run-calculations.ts";

export type Phase = 1 | 2 | 3;
const m=String.raw;
const mm=m`\,\mathrm{mm}`;

// Keep step depths separate from the animation rates. Every result below
// uses the recorded solver values, never rounded operands from the screen.
export function calculationAt(id:RunId,frame:RunFrame,phase:Phase,zh:boolean):RunCalculation {
  const tr=frame.trace;
  if(!tr||phase===1)return runCalculation(id,frame,zh);
  const t=(en:string,cn:string)=>zh?cn:en;
  const w=n(tr.input),r=n(tr.partition.runoff),proposed=n(tr.desiredInfiltration);
  const i=n(tr.infiltrated),o=n(tr.overflow),rs=n(tr.runoff),a=n(tr.acceptance);
  const rb=tr.subsurface;
  if(phase===2)return {
    heading:t("Can the top layer accept it?","表层能接纳多少水？"),
    concept:tr.overflow>0
      ?t("Some proposed infiltration cannot enter the top layer. The excess becomes surface runoff.","拟入渗量超过表层接纳量，多出的水转为地表径流。")
      :t("All proposed infiltration fits. There is no additional overflow.","表层能接纳全部拟入渗水量，本步没有额外溢流。"),
    params:[
      {label:t("Top wetness s₁","首层相对湿度 s₁"),value:show(tr.topWetness)},
      {label:t("Conductivity K","饱和导水率 K"),value:show(tr.conductivity)+" mm/h"},
      {label:t("Space in layer 1 V₁","首层剩余空间 V₁"),value:show(tr.topSpace)+" mm"},
      {label:t("Space in layer 2 V₂","第二层剩余空间 V₂"),value:show(tr.secondSpace)+" mm"},
    ],
    steps:[
      {label:t("Proposed infiltration","拟入渗量"),tex:rows(m`I_*&=W-R_0`,m`&\approx ${w}-${r}\approx ${proposed}${mm}`)},
      {label:t("Downward transfer allowance","向下传输可腾出的空间"),tex:rows(
        m`J&=\min(1.3K\Delta t\,s_1^3,V_2)`,
        m`&\approx\min(${n(tr.transferLimit)},${n(tr.secondSpace)})`,
        m`&\approx ${n(tr.immediateTransfer)}${mm}`),
        note:t("This is the allowance estimated before infiltration. Later redistribution uses updated wetness.","这里用步初湿度估算可腾出的空间。入渗后的层间水流会按更新后的湿度计算。")},
      {label:t("Top-layer acceptance","表层接纳量上限"),tex:rows(m`A&=V_1+J`,m`&\approx ${n(tr.topSpace)}+${n(tr.immediateTransfer)}\approx ${a}${mm}`)},
      {label:t("Actual infiltration and overflow","实际入渗与溢流"),tex:rows(
        m`I&=\min(I_*,A)`,m`&\approx\min(${proposed},${a})\approx ${i}${mm}`,
        m`O&=I_*-I\approx ${proposed}-${i}\approx ${o}${mm}`)},
      {label:t("Final surface runoff","最终地表径流"),tex:rows(
        m`R_s&=R_0+O`,m`&\approx ${r}+${o}\approx ${rs}${mm}`)},
    ]
  };
  return {
    heading:t("Runoff from both pathways","地表和地下共排出多少水？"),
    concept:t("Rain splits into infiltration and surface runoff. Subsurface discharge can also draw on water already stored in the soil or aquifer.","本步降雨分成入渗和地表径流。地下径流还可以来自土壤或含水层的前期蓄水。"),
    params:[
      {label:t("Initial runoff R₀","初次产流 R₀"),value:show(tr.partition.runoff)+" mm"},
      {label:t("Overflow O","表层溢流 O"),value:show(tr.overflow)+" mm"},
      {label:t("Time step Δt","步长 Δt"),value:show(tr.step)+" h"},
    ],
    steps:[
      {label:t("Surface runoff and infiltration","地表径流与入渗"),tex:rows(
        m`R_s&=R_0+O\approx ${r}+${o}\approx ${rs}${mm}`,
        m`I&=W-R_s\approx ${w}-${rs}\approx ${i}${mm}`)},
      ...baseflowSteps(frame,zh),
      {label:t("Total runoff","总径流量"),tex:rows(m`R&=R_s+R_b`,m`&\approx ${rs}+${n(rb)}\approx ${n(tr.runoff+rb)}${mm}`)},
    ]
  };
}
