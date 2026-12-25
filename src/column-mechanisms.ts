import type { RunId } from "./schemes";
import type { RunFrame } from "./runoff";
import type { ColumnStep, ColumnSoil } from "./column-data";
import { aligned, mathNumber as n, showNumber as show } from "./run-calculations.ts";

type Explanation={teach:string;official:string;note:string;file:string;extra?:string};
const m=String.raw;
const mm=m`\,\mathrm{mm}`;
const source=(name:string,a:number,b:number)=>`src/${name}Mod.F90#L${a}-L${b}`;
const soilMain=source("SoilWaterMain",160,188);
// A subtraction at full runoff can leave a signed roundoff residue.
const value=(v:number)=>m`${n(v<0&&v>-1e-12?0:v)}${mm}`;
const depth=(z:number|null)=>z===null?"z":n(z);

// Each panel compares a 180 s depth. A subscript j refers to a 60 s
// substep in the checked replay grid. Keep both results from their traces.
// Derived wetness and capacities below are annotations, never flux estimates.
export function mechanism(
  id:RunId, phase:"partition"|"soil"|"drain", t:RunFrame, s:ColumnStep, soil:ColumnSoil, zh:boolean,
):Explanation {
  const msg=(en:string,cn:string)=>zh?cn:en;
  const tr=t.trace;
  const unavailable=()=>({
    teach:m`\ldots`,official:m`\ldots`,file:soilMain,
    note:msg("No matched step is available.","当前没有可配对的计算步。")
  });
  if(!tr||id!==tr.partition.id||id==="RUN5")return unavailable();
  const p=tr.partition;
  const w=n(tr.input);
  const rain=n(s.rain),initial=n(s.partition);
  if(phase==="soil"){
    return {
      teach:aligned(m`I&=\min(W-R_0,A)`,
        m`&\approx\min(${n(tr.desiredInfiltration)},${n(tr.acceptance)})\approx ${value(tr.infiltrated)}`),
      official:aligned(m`I&=W-R_0-O`,
        m`&\approx ${rain}-${initial}-${n(s.overflow)}\approx ${value(s.infiltration)}`),
      note:msg("The demo limits intake A to empty top-layer space plus potential downward transfer. Noah-MP solves Richards’ equation and redistributes excess through four layers. Only the remainder O returns to the surface, so I here is net infiltration.",
        "教学模型用首层空余空间加上可向下传输的水量，得到接纳上限 A。源码求解 Richards 方程，在四层间重新分配超饱和水，剩余部分才计为溢流 O。这里的 I 是扣除溢流后的净入渗。"),
      file:source("SoilMoistureSolver",81,138),extra:soilMain
    };
  }
  if(phase==="drain"){
    if(id==="RUN1"||id==="RUN2"){
      const teach=aligned(m`R_b&=\min(S,3.5e^{-0.72z}\Delta t)`,
        m`&\approx\min(${n(tr.baseflow.available)},${n(tr.baseflow.demand)})\approx ${value(tr.subsurface)}`);
      if(id==="RUN1")return {
        teach,
        // K_u in mm/h and Δt in h. The conversion to mm/s inside
        // GroundWaterTopModel precedes a separate factor of 10³ in line 123.
        official:aligned(m`R_b&=10^3 K_u e^{3-10.5-Bz/3}\Delta t`,
          m`B&=${n(soil.b)},\quad R_b\approx ${value(s.subsurface)}`),
        note:msg("The demo limits a depth-based demand to the available aquifer water S. Noah-MP also uses conductivity Kᵤ in the unsaturated layer above the water table (mm/h), the texture exponent B and topographic index 10.5. Depth z is in metres and Δt in hours.",
          "教学模型按水位埋深 z 估算出流，并受含水层可用储水 S 限制。源码还用到水位上方非饱和层的导水率 Kᵤ（mm/h）、土壤指数 B 和地形指数 10.5。z 用 m，Δt 用 h。"),
        file:source("GroundWaterTopModel",100,151),extra:source("RunoffSubSurfaceGroundWater",34,37)
      };
      return {
        teach,
        official:aligned(m`R_b&=4e^{-10.5-2z}\times180`,
          m`&\approx 720e^{-10.5-2\times ${depth(s.depth)}}\approx ${value(s.subsurface)}`),
        note:msg("The demo withdraws from the available soil water S, bottom first (Δt in hours). The code diagnoses depth z in metres and applies a 4 mm/s coefficient over 180 s. It draws from layers in proportion to conductivity times thickness.",
          "教学模型从底层向上取水，可用土壤水为 S，Δt 用 h。源码先诊断埋深 z（m），按 4 mm/s 的系数计算 180 s 的出流，再按各层导水率与厚度的乘积分摊取水量。"),
        file:source("RunoffSubSurfaceEquiWaterTable",38,46),extra:source("SoilWaterMain",199,209)
      };
    }
    const b=tr.baseflow;
    return {
      teach:aligned(m`R_b&=\min(W_4,K_s u_4^{4.6}\Delta t)`,
        m`&\approx\min(${n(b.bottomWater)},${n(b.demand)})\approx ${value(tr.subsurface)}`),
      official:aligned(m`R_b&=\sum_j K_s u_{4,j}^{${n(2*soil.b+3)}}\delta t`,
        m`K_s&=${n(soil.ks)}\,\mathrm{mm/h},\quad R_b\approx ${value(s.subsurface)}`),
      note:msg(`The demo drains after redistribution, up to the bottom store W₄. The code uses bottom wetness u₄ at each 60 s substep and a texture exponent 2B + 3 = ${show(2*soil.b+3)}. With u₄ below one, a larger exponent reduces conductivity for the same wetness.`,
        `教学模型在层间传水后排水，最多排出底层储水 W₄。源码按每个 60 s 子步的底层相对湿度 u₄ 计算，土壤指数 2B + 3 = ${show(2*soil.b+3)}。同样的未饱和湿度下，指数越大，导水率越小。`),
      file:source("SoilWaterDiffusionRichards",123,132),extra:source("SoilHydraulicProperty",97,112)
    };
  }

  const result=(v:number)=>m`R_0\approx ${value(v)}`;
  switch(p.id){
    case "RUN5":return unavailable();
    case "RUN1":
    case "RUN2": {
      const gw=id==="RUN1";
      const power=gw?m`Bz/6`:"z";
      return {
        teach:aligned(m`R_0&=W\times ${n(tr.parameters.saturatedMax)}e^{-0.85z}`,
          m`&\approx ${w}\times ${n(p.area)}\approx ${value(p.runoff)}`),
        official:aligned(m`R_0&=W\times0.38 e^{-${power}}`,
          m`z&=${depth(s.depth)}\,\mathrm{m},\quad ${result(s.partition)}`),
        note:gw?msg(`The demo starts with a larger maximum saturated area. Noah-MP uses the soil exponent B = ${show(soil.b)} to set how fast that area shrinks with depth. The two aquifer calculations can also change depth z as the event unfolds.`,
          `教学模型的最大饱和面积比例较高。源码用土壤指数 B = ${show(soil.b)} 决定饱和面积随埋深减小的速度。两侧含水层的演变还会改变后续的水位埋深 z。`):
          msg("The demo estimates depth z from mean soil wetness. Noah-MP matches the soil water deficit against a fine vertical profile. Both the depth and the maximum saturated fraction affect how much of W runs off.",
            "教学模型由全柱湿度推算埋深 z。源码在细分的垂向剖面上匹配土壤储水缺口。埋深和最大饱和面积比例都会影响来水 W 的产流份额。"),
        file:gw?source("RunoffSurfaceTopModelGrd",41,50):source("RunoffSurfaceTopModelEqui",39,47),
        extra:gw?source("GroundWaterTopModel",146,176):source("WaterTableEquilibrium",47,70)
      };
    }
    case "RUN3": {
      const deficit=s.before.reduce((a,theta,i)=>a+(soil.sat-theta)*[100,300,600,1000][i],0);
      const firstD=deficit*(-Math.expm1(-soil.ks/60/57.6));
      return {
        // Ks [mm/h] · δt [h] / 57.6 mm = REFKDT·Ks [m/s] / REFDK · δt [days].
        teach:aligned(m`D&=S(1-e^{-K_s\Delta t/${n(tr.parameters.storageScale)}})\approx ${n(p.available)}`,
          tr.input+p.available>0?m`R_0&=W-\frac{WD}{W+D}\approx ${value(p.runoff)}`:m`R_0&=${value(p.runoff)}`),
        official:aligned(m`D_j&=S_j(1-e^{-K_s\delta t/57.6})`,
          m`D_1&\approx ${value(firstD)},\quad W_1\approx ${value(s.rain/3)}`,
          s.rain>0?m`I_j^*&=\min\!\left(W_j,\max\!\left(\frac{W_jD_j}{W_j+D_j},K_{1,j}\delta t\right)\right)`:m`I_j^*&=0`,
          m`R_0&=\sum_j(W_j-I_j^*)\approx ${value(s.partition)}`),
        note:msg(`Only part D of the storage deficit S is accessible. With Kₛ in mm/h and time in hours, the code’s table parameters give a 57.6 mm scale versus ${show(tr.parameters.storageScale)} mm in the demo. Each 60 s substep repeats the split and raises intake I* to at least what surface conductivity allows, capped by the water supplied.`,
          `储水缺口 S 中只有 D 在本步可用。Kₛ 用 mm/h、时间用 h 时，源码查表参数折算出的尺度为 57.6 mm，教学值为 ${show(tr.parameters.storageScale)} mm。源码每 60 s 重算分配，还用表层导水率 K₁ 给拟入渗量 I* 设下限，且不超过来水量。`),
        file:source("RunoffSurfaceFreeDrain",72,121),extra:soilMain
      };
    }
    case "RUN4": {
      const u=(s.before[0]*.1+s.before[1]*.3+s.before[2]*.6+s.before[3])/(2*soil.sat);
      const power=(wet:number,input:string,exp:number,out:number)=>aligned(
        m`R_0&=W\max(0.01,u)^{${n(exp)}}`,
        m`&\approx ${input}\times ${n(Math.max(.01,wet))}^{${n(exp)}}\approx ${value(out)}`);
      return {
        teach:power(t.drivers.wetness,w,tr.parameters.wetnessPower,p.runoff),
        official:power(u,rain,4,s.partition),
        note:msg("Both use the fourth power of relative wetness u over 2 m. With identical starting soil water, the first split should agree up to rounding. Later splits can differ because previous steps have changed each profile differently.",
          "两侧都用 2 m 土柱相对湿度 u 的四次方分配来水。初始土壤水相同时，首步分配应在舍入误差内一致。之后土层储水演变不同，代入同一公式也会出现差异。"),
        file:source("RunoffSurfaceBats",49,61),extra:source("SoilMoistureSolver",81,138)
      };
    }
    case "RUN6":
      return {
        teach:aligned(m`R_0&=[W-U+Cx^{1+b}]_0^W`,
          m`b&=${n(tr.parameters.vicShape)},\quad ${result(p.runoff)}`),
        official:aligned(m`R_0&=\sum_j[W_j-U_j+Cx_j^{1+b}]_0^{W_j}`,
          m`b&=${n(soil.bvic)},\quad ${result(s.partition)}`),
        note:msg("C is shallow capacity, U the unfilled part and x the remaining fraction on the infiltration curve. The demo weights layers by thickness (0.1 and 0.3 m). The code uses layer-bottom depths (0.1 and 0.4 m), a table exponent b and repeats the split each substep.",
          "C 是浅层容量，U 是剩余空间，x 是入渗曲线上剩余的比例。教学模型按层厚 0.1、0.3 m 加权。源码按层底深度 0.1、0.4 m 加权，查表取曲线指数 b，并在每个子步重算。"),
        file:source("RunoffSurfaceVic",62,94),extra:soilMain
      };
    case "RUN7":
      return {
        teach:aligned(m`R_0&=WG[1-(1-F)^{${n(tr.parameters.freeWaterPower)}}]`,
          m`F&\approx ${n(p.free)},\quad ${result(p.runoff)}`),
        official:aligned(m`R_0&=\sum_j W_j G_j[1-(1-F_j)^{${n(soil.xx)}}]`,
          m`\theta_{fc}&=${n(soil.fc)},\quad ${result(s.partition)}`),
        note:msg(`G represents the tension-water contribution and F the fraction of free storage filled. The demo applies a ${show(100*p.fieldCapacity)}% threshold to mean shallow wetness. The code separates water by layer at field capacity θfc (m³/m³) and uses AXAJ = ${show(soil.ax)} and BXAJ = ${show(soil.bx)} for G.`,
          `G 为张力水产流比例，F 为自由水蓄满程度。教学模型对浅层平均相对湿度用 ${show(100*p.fieldCapacity)}% 阈值。源码按田间持水量 θfc（m³/m³）逐层分水，再用 AXAJ = ${show(soil.ax)} 和 BXAJ = ${show(soil.bx)} 计算 G。`),
        file:source("RunoffSurfaceXinAnJiang",66,104),extra:soilMain
      };
    case "RUN8":
      return {
        teach:aligned(m`R_0&=R_i+R_{\rm sat}`,
          m`&\approx ${n(p.excess)}+${n(p.saturated)}\approx ${value(p.runoff)}`),
        official:aligned(m`R_0&=\sum_j (R_{i,j}+R_{{\rm sat},j})`,
          m`b&=${n(soil.bdvic)},\quad ${result(s.partition)}`),
        note:msg("The demo removes infiltration excess Rᵢ first, then estimates saturation excess from the remainder. Noah-MP combines the Philip limit with the subgrid storage curve (shape b) each substep. Both contributions precede any overflow from the soil solver.",
          "教学模型先扣除超渗产流 Rᵢ，再用剩余来水算蓄满产流。源码在各子步把 Philip 入渗限制与网格内蓄水曲线（指数 b）共同求解。这两部分都在土壤求解器计算溢流之前产生。"),
        file:source("RunoffSurfaceDynamicVic",87,127),extra:source("SoilWaterInfilPhilip",77,98)
      };
  }
}
