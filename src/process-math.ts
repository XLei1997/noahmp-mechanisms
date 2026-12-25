import phaseSamples from "./phase-samples.json";

export type Process = "PTP" | "RAD" | "SFR";
const phaseCurves: Record<string, number[]> = phaseSamples;

export const details = {
  PTP: {
    title: "How much precipitation falls as snow?",
    unit: "Solid fraction (%)",
    xUnit: "Near-surface air temperature (°C)",
    intro: "For the same precipitation total, compare how air-temperature thresholds, wet-bulb temperature and supplied phase information change the rain–snow split.",
    source: "AtmosForcingMod · OptRainSnowPartition",
    schemes: [
      ["PTP1","Jordan temperature function","A piecewise function of near-surface air temperature gives the solid fraction. All precipitation falls as snow at or below 0.5 °C and as rain above 2.5 °C."],
      ["PTP2","BATS air-temperature threshold","All precipitation falls as snow below 2.2 °C and as rain at or above that threshold."],
      ["PTP3","Freezing-point threshold","All precipitation falls as snow below 0 °C and as rain at or above 0 °C."],
      ["PTP4","Prescribed precipitation phase","The driving data supply the fraction of nonconvective precipitation made up by snow, graupel and hail. The slider supplies this fraction in the demo."],
      ["PTP5","Wet-bulb logistic function","Estimate wet-bulb temperature from air temperature, humidity and pressure. A logistic function converts it into a continuous solid fraction."],
    ],
  },
  RAD: {
    title: "How much sunlight passes through canopy gaps?",
    unit: "Direct gap fraction (%)",
    xUnit: "Solar zenith angle (°)",
    intro: "Adjust vegetation cover, effective vegetation area index and sun angle to compare the share of shortwave radiation that passes through canopy gaps.",
    source: "CanopyRadiationTwoStreamMod · OptCanopyRadiationTransfer",
    schemes: [
      ["RAD1","Two-stream with crown geometry","Estimate direct transmission through gaps within and between crowns, capped at the unvegetated fraction. Set the diffuse gap fraction to 0.05 for vegetated conditions."],
      ["RAD2","Two-stream without gaps","Set both gap fractions to zero where a canopy is present. The incoming shortwave radiation enters the two-stream solver."],
      ["RAD3","Two-stream with vegetation cover","Use one minus the vegetation cover fraction for both the direct and diffuse gap fractions when a canopy is present."],
    ],
  },
  SFR: {
    title: "What controls resistance to soil evaporation?",
    unit: "Surface resistance (s/m)",
    xUnit: "Relative surface liquid water content (%)",
    intro: "Adjust surface soil moisture and snow cover. Surface resistance affects vapor transfer. Evaporation also depends on energy availability and the vapor gradient.",
    source: "ResistanceGroundEvaporationMod · OptGroundResistanceEvap",
    schemes: [
      ["SFR1","Dry-layer diffusion","Estimate dry-layer thickness from surface liquid water content. Divide this thickness by the effective vapor diffusivity."],
      ["SFR2","Sellers","Use 1 s/m for snow resistance and area-weight it with bare-soil resistance. The bare-soil exponential uses a moisture coefficient of 4.225."],
      ["SFR3","Adjusted Sellers","Use the same functional form as SFR2 with a moisture coefficient of 6.0."],
      ["SFR4","Dry soil and snow in parallel","Use SFR1 for bare-soil resistance. Average snow and bare-soil conductances by area, then take the reciprocal to get effective resistance."],
    ],
  },
} as const;

export const detailsZh = {
  PTP: {
    ...details.PTP,
    title: "多少降水以雪的形式落下？", unit: "固态降水比例（%）", xUnit: "近地面气温（°C）",
    intro: "固定总降水量，比较气温阈值、湿球温度和外部指定相态如何改变雨雪分配。",
    schemes: [
      ["PTP1", "Jordan 温度函数", "根据近地面气温的分段函数确定固态比例。气温不高于 0.5 °C 时全为雪，高于 2.5 °C 时全为雨。"],
      ["PTP2", "BATS 气温阈值", "气温低于 2.2 °C 时全为雪，达到或超过 2.2 °C 时全为雨。"],
      ["PTP3", "冰点阈值", "气温低于 0 °C 时全为雪，达到或超过 0 °C 时全为雨。"],
      ["PTP4", "指定降水相态", "驱动数据提供非对流降水中雪、霰和冰雹的比例。演示通过滑块提供该比例。"],
      ["PTP5", "湿球温度逻辑斯蒂函数", "由气温、湿度和气压估算湿球温度，再通过逻辑斯蒂函数转换为连续的固态比例。"],
    ],
  },
  RAD: {
    ...details.RAD,
    title: "多少短波辐射穿过冠层空隙？", unit: "直射辐射穿隙比例（%）", xUnit: "太阳天顶角（°）",
    intro: "调整植被覆盖率、有效植被面积指数和太阳角度，对比穿过冠层空隙的短波辐射比例。",
    schemes: [
      ["RAD1", "考虑树冠几何的双流方案", "估算冠内和冠间空隙的直射透过，比例上限为非植被覆盖比例。有植被时散射穿隙比例取 0.05。"],
      ["RAD2", "忽略空隙的双流方案", "有冠层时两种穿隙比例都设为零，入射短波辐射进入双流求解器。"],
      ["RAD3", "按植被覆盖率的双流方案", "有冠层时，直射和散射穿隙比例均取 1 减植被覆盖率。"],
    ],
  },
  SFR: {
    ...details.SFR,
    title: "什么控制土壤蒸发阻力？", unit: "地表阻力（s/m）", xUnit: "地表相对液态含水量（%）",
    intro: "调整表层土壤湿度和积雪覆盖率。地表阻力影响水汽传输，蒸发还取决于可用能量和水汽梯度。",
    schemes: [
      ["SFR1", "干土层扩散", "由地表液态含水量估算干土层厚度，再以该厚度除以有效水汽扩散率。"],
      ["SFR2", "Sellers", "雪面阻力取 1 s/m，并与裸土阻力按面积加权。裸土指数式的水分系数为 4.225。"],
      ["SFR3", "调整后的 Sellers", "函数形式同 SFR2，水分系数取 6.0。"],
      ["SFR4", "干土和积雪并联", "裸土阻力采用 SFR1。分别求雪面和裸土导度，按面积平均后取倒数得到有效阻力。"],
    ],
  },
} as const;

function limit(value:number) { return Math.min(1,Math.max(0,value)); }

export function frozenFraction(id:string, temperature:number, rh:number, pressure:number, external:number|null) {
  if(id==="PTP4")return external == null ? null : limit(external/100);
  const key = id==="PTP5" ? rh+":"+pressure : id.slice(-1);
  return phaseCurves[key]?.[Math.round(temperature*10)+80] ?? null;
}

export function canopyGap(id:string, coverage:number, zenith:number, index:number) {
  const cover=coverage/100;
  if(index===0||cover===0)return {direct:1,diffuse:1,geometry:null};
  if(id==="RAD2")return {direct:0,diffuse:0,geometry:null};
  if(id==="RAD3")return {direct:1-cover,diffuse:1-cover,geometry:null};
  const cos=Math.max(.01,Math.cos(zenith*Math.PI/180));
  const radius=2;
  const halfHeight=1.6;
  const density=-Math.log(Math.max(1-cover,.01))/(Math.PI*radius**2);
  const angle=Math.atan(halfHeight/radius*Math.tan(Math.acos(cos)));
  const between=Math.exp(-density*Math.PI*radius**2/Math.cos(angle));
  const foliage=index/(1.33*Math.PI*radius**3*(halfHeight/radius)*density);
  const within=(1-between)*Math.exp(-.5*(2*halfHeight*foliage)/cos);
  return {direct:Math.min(1-cover,between+within),diffuse:.05,
    geometry:{radius,halfHeight,cos,density,angle,between,foliage,within}};
}

export function soilResistance(id:string, wetness:number, snowCover:number, snowResistance:number) {
  const liq=wetness/100;
  const snow=snowCover/100;
  const porosity=.45;
  const dryThickness=.1*Math.expm1((1-liq)**2)/Math.expm1(1);
  const diffusion=2.2e-5*porosity**2*(1-.10/porosity)**(2+3/4);
  const coefficient=id==="SFR2"?4.225:id==="SFR3"?6:null;
  const dry=dryThickness/diffusion;
  const bare=coefficient!==null?Math.exp(8.25-coefficient*liq):id==="SFR4"?Math.max(dry,.001):dry;
  const conductance=id==="SFR4"?snow/snowResistance+(1-snow)/bare:null;
  const dryLimit=liq*porosity<.01&&snow===0;
  const rs=conductance!==null?1/conductance:coefficient!==null?snow+(1-snow)*bare:bare;
  return {resistance:dryLimit?1e6:rs,dryThickness,diffusion,liq,snow,coefficient,dry,bare,conductance,dryLimit};
}
