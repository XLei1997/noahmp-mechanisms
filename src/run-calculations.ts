import type { RunId } from "./schemes";
import type { RunFrame } from "./runoff";

export type RunCalculation = {
  heading:string;
  concept:string;
  params:{label:string;value:string}[];
  steps:{label:string;tex:string;note?:string}[];
};

const m = String.raw;
const mm = m`\,\mathrm{mm}`, metre = m`\,\mathrm{m}`, rate = m`\,\mathrm{mm/h}`;
const n = (v:number) => {
  if (v !== 0 && Math.abs(v) < 1e-4) {
    const [mantissa,power] = v.toExponential(2).split("e");
    return m`${Number(mantissa)}\times10^{${Number(power)}}`;
  }
  return String(Number(v.toFixed(4)));
};
const base = (formatted:string) => formatted.includes("\\times") ? m`(${formatted})` : formatted;
const display = (v:number) => v !== 0 && Math.abs(v) < 1e-4 ? v.toExponential(2) : n(v);
const lines = (...rows:string[])=>m`\begin{aligned}${rows.join(m`\\`)}\end{aligned}`;

// Use the teaching solver's unrounded intermediate values from this very step.
// All depths below are millimetres except the water table (m). R₀ precedes
// the common top-layer acceptance check shown by the animation panel.
export function runCalculation(id:RunId,frame:RunFrame,zh:boolean):RunCalculation {
  const t = (en:string,cn:string)=>zh?cn:en;
  const tr = frame.trace;
  if(!tr || tr.partition.id!==id) return {
    heading:t("Waiting for a step","等待计算步"),
    concept:t("Advance the animation to see this scheme's calculation.","向前播放一步，即可查看此方案的计算过程。"),
    params:[],steps:[],
  };
  const p=tr.partition, cfg=tr.parameters;
  const w=n(tr.input), dt=n(tr.step), k=n(tr.conductivity), r=n(p.runoff);
  const s=frame.drivers.wetness, u=frame.drivers.shallowWetness;
  const params:RunCalculation["params"]=[], steps:RunCalculation["steps"]=[];
  const param=(label:string,v:number,unit="")=>params.push({label,value:display(v)+unit});
  const step=(label:string,tex:string,note?:string)=>steps.push({label,tex,note});
  const finish=(heading:string,concept:string)=>({heading,concept,params,steps});
  const runoffLabel=t("Initial runoff","初次产流");
  const wetness=t("Column wetness s","全柱相对湿度 s");
  const shallow=t("Shallow wetness u","浅层相对湿度 u");
  const conductivity=t("Conductivity K","饱和导水率 K");
  const areaLabel=t("Saturated fraction","饱和面积比例");
  function areaRunoff(area:number) {
    step(runoffLabel,lines(m`R_0&=W f_s`,m`&\approx ${w}\times ${n(area)}\approx ${r}${mm}`));
  }

  switch(p.id){
    case "RUN1":
    case "RUN2":
    case "RUN5": {
      const depth=frame.drivers.depth!;
      if(p.id==="RUN2"){
        param(wetness,s);
        step(t("Equilibrium depth","平衡水位埋深"),lines(
          m`z&=0.35+3.75(1-s)^{1.25}`,
          m`&\approx 0.35+3.75(1-${n(s)})^{1.25}`,
          m`&\approx ${n(depth)}${metre}`));
      }else{
        const mmf=p.id==="RUN5";
        const floor=mmf?0.45:1.5, intercept=mmf?3.9:3.8, scale=mmf?84:82;
        param(t("Initial aquifer store A","步初含水层储水 A"),p.aquifer!," mm");
        step(t("Water-table depth","地下水埋深"),lines(
          m`z&=\max(${floor},${intercept}-A/${scale})`,
          m`&\approx\max(${floor},${intercept}-${n(p.aquifer!)}/${scale})`,
          m`&\approx ${n(depth)}${metre}`));
        if(mmf){
          step(t("Depth below 2 m","超过 2 m 的埋深"),lines(
            m`z_e&=\max(0,z-2)`,
            m`&\approx\max(0,${n(depth)}-2)\approx ${n(p.effectiveDepth)}${metre}`));
        }
      }
      param(t("Maximum fraction fₘ","最大饱和比例 fₘ"),cfg.saturatedMax);
      param(t("Decay α","衰减系数 α"),.85," m⁻¹");
      step(areaLabel,lines(
        m`f_s&=f_m e^{-\alpha ${p.id==="RUN5"?"z_e":"z"}}`,
        m`&\approx ${n(cfg.saturatedMax)}e^{-0.85\times ${n(p.effectiveDepth)}}\approx ${n(p.area)}`));
      areaRunoff(p.area);
      if(p.id==="RUN1")return finish(t("Aquifer storage","含水层储水控制"),
        t("More stored groundwater raises the water table and expands the runoff-producing area.","含水层储水越多，水位越浅，直接产流的面积越大。"));
      if(p.id==="RUN2")return finish(t("Equilibrium water table","平衡地下水位"),
        t("The current soil profile sets the depth. Wetting the column expands the saturated area.","用步初全柱湿度推算水位。全柱越湿，饱和面积越大。"));
      return finish(t("Water-table threshold","地下水位阈值"),
        t("Within 2 m of the surface, the saturated area reaches its maximum. Lateral exchange can affect later steps.","地下水埋深在 2 m 以内时，饱和面积达到上限。侧向交换会影响后续水位。"));
    }
    case "RUN3": {
      const S=n(p.potentialStorage), D=n(p.available), I=n(tr.desiredInfiltration);
      param(wetness,s);
      param(t("Column capacity C","全柱蓄水容量 C"),cfg.soilCapacity," mm");
      param(conductivity,tr.conductivity," mm/h");
      param(t("Storage scale L","蓄水尺度 L"),cfg.storageScale," mm");
      step(t("Storage deficit","储水缺口"),lines(
        m`S&=C(1-s)`,
        m`&\approx ${n(cfg.soilCapacity)}(1-${n(s)})\approx ${S}${mm}`));
      step(t("Available this step","本步可用缺口"),lines(
        m`D&=S(1-e^{-K\Delta t/L})`,
        m`&\approx ${S}(1-e^{-${k}\times ${dt}/${n(cfg.storageScale)}})`,
        m`&\approx ${D}${mm}`));
      step(t("Proposed infiltration","拟入渗量"),tr.input+p.available>0?lines(
        m`I_*&=\frac{W D}{W+D}`,
        m`&\approx \frac{${w}\times ${D}}{${w}+${D}}\approx ${I}${mm}`):
        m`W+D=0\;\Longrightarrow\; I_*=0${mm}`);
      step(runoffLabel,lines(
        m`R_0&=W-I_*`,
        m`&\approx ${w}-${I}\approx ${r}${mm}`));
      return finish(t("Available storage","可用储水空间"),
        t("Only part of the soil deficit is accessible in one step. Less accessible storage leaves more runoff.","土壤的总储水缺口只有一部分能在本步利用。可利用的空间越少，产流越多。"));
    }
    case "RUN4": {
      const x=n(Math.max(.01,s)), power=n(cfg.wetnessPower);
      param(wetness,s);
      param(t("Wetness exponent p","湿度指数 p"),cfg.wetnessPower);
      step(t("Apply the wetness floor","限定湿度下限"),lines(
        m`x&=\max(0.01,s)`,
        m`&\approx\max(0.01,${n(s)})\approx ${x}`));
      step(areaLabel,lines(m`f_s&=x^p`,m`&\approx ${base(x)}^{${power}}\approx ${n(p.area)}`));
      areaRunoff(p.area);
      return finish(t("Wetness power law","湿度幂律"),
        t("The exponent controls the saturated area. A small increase in wetness near saturation can sharply increase runoff.","指数控制饱和区面积。接近饱和时，湿度稍有增加就可能明显增大产流。"));
    }
    case "RUN6":
    case "RUN8": {
      const dynamic=p.id==="RUN8";
      const b=dynamic?cfg.dynamicVicShape:cfg.vicShape;
      const B=n(1+b), C=n(cfg.topCapacity), U=n(p.unfilled), M=n(p.maxSurficialCapacity), x=n(p.remaining);
      const Wv=p.id==="RUN8"?n(tr.input-p.excess):w;
      const input=dynamic?"W'":"W";
      param(shallow,u);
      param(t("Shallow capacity C","浅层容量 C"),cfg.topCapacity," mm");
      param(t("Curve exponent b","曲线指数 b"),b);
      const fraction=m`f_s&=1-(1-u)^{b/(1+b)}`;
      if(!dynamic)step(areaLabel,lines(
        fraction,
        m`&\approx 1-${base(n(1-u))}^{${n(b)}/${B}}\approx ${n(p.area)}`),
        t("This describes the wet part of the grid. The curve below also accounts for areas that fill during this step.","这是步初的饱和比例。下面的曲线还考虑步内新增的饱和区。"));
      if(p.id==="RUN8"){
        param(conductivity,tr.conductivity," mm/h");
        param(t("Event initial wetness s₀","事件初始湿度 s₀"),tr.initialWetness);
        param(t("Prior wet hours t","此前有雨时长 t"),tr.wettingHours," h");
        step(t("Saturated area and Philip-type limit","饱和比例与 Philip 型入渗上限"),lines(
          fraction+m`\approx ${n(p.area)}`,
          m`k&=K\left(0.62+0.55\sqrt{\frac{1-s_0}{t+0.08}}\right)`,
          m`&\approx ${k}\left(0.62+0.55\sqrt{\frac{${n(1-tr.initialWetness)}}{${n(tr.wettingHours+.08)}}}\right)`,
          m`&\approx ${n(p.capacity)}${rate}`));
        step(t("Infiltration excess","超渗产流"),lines(
          m`R_i&=\max(0,W(1-f_s)-k\Delta t)`,
          m`&\approx \max(0,${n(p.susceptibleInput)}-${n(p.capacity*tr.step)})`,
          m`&\approx ${n(p.excess)}${mm}`,
          m`W'&=W-R_i\approx ${Wv}${mm}`));
      }
      step(t("Storage curve","蓄水容量曲线"),lines(
        m`U&=C(1-u)\approx ${U}${mm}`,
        m`M&=C(1+b)\approx ${M}${mm}`,
        m`x&=\left[(1-u)^{1/(1+b)}-\frac{${input}}{M}\right]_+`,
        m`&\approx\left[${base(n(1-u))}^{1/${B}}-\frac{${Wv}}{${M}}\right]_+\approx ${x}`),
        t("U is unfilled storage and M the maximum point capacity. [ ]₊ keeps the positive part.","U 为剩余储水空间，M 为最大点容量。[ ]₊ 表示负值取零。"));
      const sat=p.id==="RUN8"?p.saturated:p.runoff;
      const satRows=[
        m`${dynamic?"R_s^*":"R_0"}&=\left[${input}-U+Cx^{1+b}\right]_0^{${input}}`,
        m`&\approx\left[${Wv}-${U}+${C}\times ${base(x)}^{${B}}\right]_0^{${Wv}}`,
        m`&\approx ${n(sat)}${mm}`,
      ];
      step(dynamic?t("Saturation excess","蓄满产流"):runoffLabel,lines(...satRows),
        t("Bounds keep runoff between zero and the remaining supply. Calculations use unrounded values.","产流量限制在零和可用来水量之间，计算使用未舍入值。"));
      if(p.id==="RUN8"){
        step(runoffLabel,lines(
          m`R_0&=R_i+R_s^*`,
          m`&\approx ${n(p.excess)}+${n(p.saturated)}\approx ${r}${mm}`));
        return finish(t("Two runoff pathways","超渗与蓄满共同产流"),
          t("Remove infiltration excess first. Apply the storage curve only to the remaining input.","先扣除超渗产流，再用剩余来水计算蓄满产流。"));
      }
      return finish(t("Spatially varying storage","空间变化的蓄水容量"),
        t("Parts of the grid fill at different times. Low-capacity patches generate runoff first.","网格内各处蓄水容量不同，容量较小的地方先蓄满并产流。"));
    }
    case "RUN7": {
      const T=n(p.tension), F=n(p.free), threshold=n(p.fieldCapacity);
      const G=n(p.saturatedGeneration), H=n(p.freeWaterFraction);
      param(shallow,u);
      param(t("Field-capacity ratio c","田间持水量比例 c"),p.fieldCapacity);
      param(t("Free-water exponent p","自由水指数 p"),cfg.freeWaterPower);
      step(t("Tension water fraction","张力水蓄满程度"),lines(
        m`T&=\min(1,u/c)`,
        m`&\approx\min(1,${n(u)}/${threshold})\approx ${T}`));
      step(t("Free water fraction","自由水蓄满程度"),lines(
        m`F&=\max\!\left(0,\frac{u-c}{1-c}\right)`,
        m`&\approx\max\!\left(0,\frac{${n(u)}-${threshold}}{${n(1-p.fieldCapacity)}}\right)\approx ${F}`));
      step(t("Potential contribution","潜在产流比例"),p.tension<.5?lines(
        m`G&=\sqrt{T/2}\quad(T<0.5)`,
        m`&\approx\sqrt{${T}/2}\approx ${G}`):lines(
        m`G&=1-\sqrt{(1-T)/2}\quad(T\ge0.5)`,
        m`&\approx 1-\sqrt{${n(1-p.tension)}/2}\approx ${G}`));
      step(t("Free-water adjustment","自由水修正比例"),lines(
        m`H&=1-(1-F)^p`,
        m`&\approx 1-${base(n(1-p.free))}^{${n(cfg.freeWaterPower)}}\approx ${H}`));
      step(runoffLabel,lines(
        m`R_0&=W G H`,
        m`&\approx ${w}\times ${G}\times ${H}\approx ${r}${mm}`));
      return finish(t("Tension and free water","张力水与自由水"),
        t("Below the field-capacity threshold the free-water store is empty. Above it, the free-water fraction controls how much runs off.","低于田间持水量阈值时，没有自由水参与初次产流。超过阈值后，自由水比例控制产流量。"));
    }
  }
}

export {n as mathNumber, display as showNumber, lines as aligned};
