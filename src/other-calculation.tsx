import MathBlock from "./math-block";
import { useTranslation } from "./i18n";
import type { canopyGap, soilResistance } from "./process-math";
import "./other-calculation.css";

type Phase = {
  kind:"PTP"; temperature:number; humidity:number; pressure:number; precip:number;
  f:number|null; rain:number|null; solid:number|null;
};
type Gap = {
  kind:"RAD"; angle:number; cover:number; index:number; gap:ReturnType<typeof canopyGap>;
};
type Resistance = {
  kind:"SFR"; result:ReturnType<typeof soilResistance>; snowResistance:number;
};
export type OtherTrace = Phase | Gap | Resistance;
type Translate = (en:string,zh:string)=>string;
type Working = { title:string; lines:string[]; note:string };
const m=String.raw;

// Preserve small, non-zero values, e.g. the 0.001 s/m resistance floor in SFR4.
export function measurement(n:number,digits=1) {
  return n!==0 && Math.abs(n)<10**-digits ? String(Number(n.toPrecision(2))) : n.toFixed(digits);
}
function num(n:number,precision=4) {
  const [a,e]=String(Number(n.toPrecision(precision))).split("e");
  return e===undefined?a:m`${a}\times 10^{${Number(e)}}`;
}

function phase(id:string,x:Phase,t:Translate):Working {
  const {temperature:T,humidity,pressure,precip:P,f,rain,solid}=x;
  if(f===null || rain===null || solid===null) return {
    title:t("Solid fraction unconfirmed","固态比例待确认"),
    lines:[m`P_s=P f_s,\quad P_r=P(1-f_s)`],
    note:id==="PTP4"
      ? t("Supply a solid fraction to split the precipitation.","勾选「提供固态比例」后才能划分雨雪。")
      : t("No Fortran sample for these inputs.","这组输入没有对应的 Fortran 样本。"),
  };
  let title=t(`Air temperature ${T} °C · ${P} mm`,`气温 ${T} °C · 降水 ${P} mm`);
  let note=t("At the threshold all precipitation falls as rain. The Fortran samples are 0.1 °C apart.",
    "气温达到阈值时就全部判为雨。Fortran 样本的温度间隔为 0.1 °C。");
  const lines:string[]=[];
  const fs=num(f,7);
  if(id==="PTP1") {
    const branch=T<=.5?m`${T}\le0.5`:T<=2?m`0.5<${T}\le2`:T<=2.5?m`2<${T}\le2.5`:m`${T}>2.5`;
    if(T>.5&&T<=2)lines.push(branch,m`f_s\approx 1-0.2\cdot ${T}\approx ${num(f)}`);
    else lines.push(m`${branch}\quad\Rightarrow\quad f_s=${fs}`);
    note=t("The active Jordan interval sets the solid fraction. Water amounts use the full sample precision.",
      "按当前气温选择 Jordan 分段。水量计算保留源码样本精度。");
  } else if(id==="PTP2"||id==="PTP3") {
    const threshold=id==="PTP2"?2.2:0;
    lines.push(m`${T}${T<threshold?"<":m`\ge`} ${threshold}\quad\Rightarrow\quad f_s=${fs}`);
  } else if(id==="PTP4") {
    title=t(`Prescribed phase · ${P} mm`,`外部指定相态 · 降水 ${P} mm`);
    lines.push(m`f_s=${Math.round(100*f)}\% =${fs}`);
    note=t("The supplied fraction replaces a temperature test.","本方案直接用外部固态比例，不按气温判别。");
  } else {
    title=`${T} °C · RH ${humidity}% · ${pressure} kPa`;
    if(T>=8) {
      lines.push(m`${T}\ge8\quad\Rightarrow\quad f_s=0`);
      note=t("The warm cutoff gives all rain.","达到暖端阈值，全部降水判为雨。");
    } else {
      lines.push(m`a=6.99\cdot 10^{-5}e^{2(T_w+3.97)}`,m`f_s=(1+a)^{-1}\approx ${fs}`);
      note=t("Fortran samples store the solid fraction at each 0.1 °C step, without the intermediate wet-bulb temperature.",
        "按气温、湿度和气压查 Fortran 样本。样本只保留固态比例，未保存中间湿球温度。");
    }
  }
  lines.push(m`P_s=${P}\cdot ${fs}\approx ${num(Number(measurement(solid)),6)}`,
    m`P_r=${P}(1-f_s)\approx ${num(Number(measurement(rain)),6)}`);
  return {title,lines,note};
}

function radiation(id:string,x:Gap,t:Translate):Working {
  const {angle,cover:c,index,gap:{direct,diffuse,geometry:g}}=x;
  const title=`${t("Cover","覆盖率")} ${Math.round(c*100)}% · VAI ${index} · θ ${angle}°`;
  const open=num(1-c);
  const lines:string[]=[];
  let note:string;
  if(c===0 || index===0) {
    lines.push(m`${c===0?"c":"VAI"}=0\Rightarrow g_b=g_d=1`);
    note=t("With no canopy, all direct and diffuse light passes through.","无有效冠层，直射和散射短波全部通过。");
  } else if(g) {
    // Cancel πr² in crown density and h in the within-crown exponent.
    const A=g.density*Math.PI*g.radius**2;
    const v=1/Math.cos(g.angle);
    const w=g.halfHeight*g.foliage/g.cos;
    lines.push(m`A=-\ln(${num(Math.max(1-c,.01))})\approx ${num(A)}`,
      m`B=e^{-${num(A)}\cdot ${num(v)}}\approx ${num(g.between)}`,
      m`w=\frac{${index}}{1.33\,A\cos ${angle}^\circ}\approx ${num(w)}`,
      m`W=(1-B)e^{-w}\approx ${num(g.within)}`,
      m`g_b=\min(${open},B+W)\approx ${num(direct)}`,
      m`g_d=${diffuse}`);
    note=t(`B and W are the between- and within-crown contributions. The path factor √(1 + 0.8² tan² θ) is ${num(v)}. ${c===1?"The log input is floored at 0.01.":g.between+g.within>1-c?"Open ground caps direct transmission.":"Crown geometry limits direct transmission."}`,
      `B 为冠间穿隙，W 为冠内穿隙。光程系数 √(1 + 0.8² tan² θ) 为 ${num(v)}。${c===1?"取对数前将裸地比例下限设为 0.01。":g.between+g.within>1-c?"直射穿隙比例受裸地比例上限约束。":"直射穿隙比例由树冠几何决定。"}`);
  } else if(id==="RAD2") {
    lines.push(m`g_b=g_d=0`);
    note=t("All light enters the two-stream solver. This does not imply full absorption.","所有短波都进入双流求解，仍可能发生反射或透射。");
  } else {
    lines.push(m`g_b=g_d=1-${c}=${open}`);
    note=t("Both gap fractions depend only on vegetation cover when a canopy is present.","存在有效冠层时，两种穿隙比例只取决于植被覆盖率。");
  }
  lines.push(m`1-g_b\approx ${num(100*(1-direct))}\%`);
  return {title,lines,note};
}

function soil(x:Resistance,t:Translate):Working {
  const {result:r,snowResistance}=x;
  const {liq:u,snow:s,coefficient:k,conductance:G}=r;
  const snow=k!==null||G!==null?t(` · snow ${Math.round(s*100)}%`,` · 积雪 ${Math.round(s*100)}%`):"";
  const title=t(`Relative water ${Math.round(u*100)}%${snow}`,`相对含水量 ${Math.round(u*100)}%${snow}`);
  if(r.dryLimit) return {title,lines:[m`r=10^6\ \mathrm{s/m}`],note:t("Dry-soil limit applied.","极干无雪条件下启用阻力上限。")};
  const lines:string[]=[];
  let note:string;
  if(k!==null) {
    lines.push(m`r_b=e^{8.25-${k}\cdot ${u}}\approx ${num(r.bare)}`,
      m`r=${s}\cdot 1+${num(1-s)}\cdot r_b`);
    note=t(`Area-weighted resistance. The moisture coefficient is ${k} and snow resistance is 1 s/m.`,
      `按面积加权雪面和裸土阻力。水分系数为 ${k}，雪面阻力固定为 1 s/m。`);
  } else {
    lines.push(m`d=0.1\,\frac{e^{(1-${u})^2}-1}{e-1}\approx ${num(r.dryThickness)}`,
      m`D\approx ${Number((r.diffusion*1e6).toPrecision(4))}\cdot 10^{-6}\ \mathrm{m^2/s}`,
      m`r_0=d/D\approx ${num(r.dry)}`);
    if(G!==null) {
      lines.push(m`r_b=\max(r_0,0.001)\approx ${num(r.bare)}`,
        m`G=\frac{${s}}{${snowResistance}}+\frac{${num(1-s)}}{r_b}\approx ${num(G)}`);
    }
    const layer=t("Dry layer d in m. Diffusivity D stays fixed. ",
      "干层厚度 d 的单位为 m，扩散率 D 固定。");
    note=layer+(G!==null?t("Snow and soil conductances add in parallel.","雪面和裸土导度按面积并联。"):t("Snow cover is not used here.","本方案不按积雪面积加权。"));
  }
  lines.push(m`r${G!==null?"=1/G":k===null?"=r_0":""}\approx ${measurement(r.resistance,0)}\ \mathrm{s/m}`);
  return {title,lines,note};
}

export default function OtherCalculation({id,trace}:{id:string;trace:OtherTrace}) {
  const {t}=useTranslation();
  const {title,lines,note}=trace.kind==="PTP"?phase(id,trace,t):trace.kind==="RAD"?radiation(id,trace,t):soil(trace,t);
  return <section className="other-work" aria-label={id+" "+t("live calculation","实时代入")}>
    <div className="other-work-input">{title}</div>
    <MathBlock tex={m`\begin{gathered}${lines.join(m`\\`)}\end{gathered}`}/>
    <div className="other-work-note">{note}</div>
  </section>;
}
