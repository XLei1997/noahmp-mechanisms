export type Process = "PTP" | "RAD" | "SFR";

export const details = {
  PTP: {
    title: "同样的降水，有多少以雪落下？",
    unit: "固态比例（%）",
    xUnit: "近地面气温（°C）",
    intro: "保持降水量一致。比较气温阈值、湿球温度和外部相态信息怎样改变液态与固态的分配。",
    source: "AtmosForcingMod · OptRainSnowPartition",
    schemes: [
      ["PTP1","Jordan 分段气温","近地面气温分段计算固态比例。≤ 0.5 °C 为全雪，> 2.5 °C 为全雨，中间按分段关系计算。"],
      ["PTP2","BATS 气温阈值","气温低于 2.2 °C 时按全雪处理，达到阈值后切为全雨。"],
      ["PTP3","冰点气温阈值","气温低于 0 °C 时按全雪处理，达到冰点后切为全雨。与 PTP2 的判别形式相同，阈值不同。"],
      ["PTP4","外部相态","读取驱动资料中雪、霰和雹的总量相对非对流降水的比例，随后计算雨雪分配。演示用滑块提供这个比例。"],
      ["PTP5","湿球温度 Logistic","由气温、湿度和气压估计湿球温度，再将其转换为连续的固态比例。"],
    ],
  },
  RAD: {
    title: "太阳辐射怎样穿过冠层？",
    unit: "直射间隙比例（%）",
    xUnit: "太阳天顶角（°）",
    intro: "调整植被覆盖、有效植被面积指数和太阳角度，比较短波穿过冠层间隙的比例。",
    source: "CanopyRadiationTwoStreamMod · OptCanopyRadiationTransfer",
    schemes: [
      ["RAD1","树冠几何修正双流","由冠间和冠内间隙估计直射间隙比例，并以裸露比例为上限。该分支的散射间隙比例设为 0.05。"],
      ["RAD2","整格无间隙双流","有植被时，两类间隙比例都设为 0。入射短波进入共同的冠层双流求解。"],
      ["RAD3","植被覆盖比例双流","有植被时，用 1 减去植被覆盖率得到直射和散射间隙比例。"],
    ],
  },
  SFR: {
    title: "水汽从土壤出来有多难？",
    unit: "地表阻力（s/m）",
    xUnit: "表层相对液态含水量（%）",
    intro: "调整表层土壤水分与积雪覆盖。阻力改变水汽传输条件，还需能量和湿度梯度才能计算蒸发通量。",
    source: "ResistanceGroundEvaporationMod · OptGroundResistanceEvap",
    schemes: [
      ["SFR1","干土层扩散","由表层液态含水量诊断干土层厚度，再用厚度除以有效水汽扩散率。"],
      ["SFR2","Sellers","雪面阻力在该式中设为 1 s/m，再与裸土阻力按面积加权。裸土阻力取决于相对液态含水量，指数中的湿度系数为 4.225。"],
      ["SFR3","调整 Sellers","与 SFR2 共用函数形式，湿度系数改为 6.0。"],
      ["SFR4","干土层与积雪并联","以 SFR1 估计裸土阻力，再把积雪和裸土的导度按面积比例求和，取倒数获得有效阻力。"],
    ],
  },
} as const;

function limit(value:number) { return Math.min(1,Math.max(0,value)); }

export function wetBulb(temperature:number, rh:number, pressure:number) {
  const saturation = (t:number) => 610.8*Math.exp(17.27*t/(237.3+t));
  const vapor=saturation(temperature)*rh/100;
  const psych=1004*(pressure*1000)/(.622*(temperature>0 ? 2.501e6 : 2.835e6));
  let low=-60,high=temperature;
  for(let i=0;i<32;i++) {
    const middle=(low+high)/2;
    if(saturation(middle)-psych*(temperature-middle)>vapor)high=middle;
    else low=middle;
  }
  return (low+high)/2;
}

export function frozenFraction(id:string, temperature:number, rh:number, pressure:number, external:number|null) {
  if(id==="PTP1") {
    if(temperature<=.5)return 1;
    if(temperature<=2)return limit(1-(-54.632+.2*(temperature+273.15)));
    return temperature<=2.5 ? .6 : 0;
  }
  if(id==="PTP2")return temperature<2.2 ? 1:0;
  if(id==="PTP3")return temperature<0 ? 1:0;
  if(id==="PTP4")return external == null ? null : limit(external/100);
  if(temperature>=8)return 0;
  const tw=wetBulb(temperature,rh,pressure);
  return 1/(1+6.99e-5*Math.exp(2*(tw+3.97)));
}

export function canopyGap(id:string, coverage:number, zenith:number, index:number) {
  const cover=coverage/100;
  if(index===0||cover===0)return {direct:1,diffuse:1};
  if(id==="RAD2")return {direct:0,diffuse:0};
  if(id==="RAD3")return {direct:1-cover,diffuse:1-cover};
  const cos=Math.max(.01,Math.cos(zenith*Math.PI/180));
  const radius=2;
  const halfHeight=1.6;
  const density=-Math.log(Math.max(1-cover,.01))/(Math.PI*radius**2);
  const angle=Math.atan(halfHeight/radius*Math.tan(Math.acos(cos)));
  const between=Math.exp(-density*Math.PI*radius**2/Math.cos(angle));
  const foliage=index/(1.33*Math.PI*radius**3*(halfHeight/radius)*density);
  const within=(1-between)*Math.exp(-.5*(2*halfHeight*foliage)/cos);
  return {direct:Math.min(1-cover,between+within),diffuse:.05};
}

export function soilResistance(id:string, wetness:number, snowCover:number, snowResistance:number) {
  const liq=wetness/100;
  const snow=snowCover/100;
  const porosity=.45;
  const dryThickness=.1*Math.expm1((1-liq)**2)/Math.expm1(1);
  const diffusion=2.2e-5*porosity**2*(1-.10/porosity)**(2+3/4);
  let rs=dryThickness/diffusion;
  if(id==="SFR2"||id==="SFR3")rs=snow+(1-snow)*Math.exp(8.25-(id==="SFR2"?4.225:6)*liq);
  if(id==="SFR4")rs=1/(snow/snowResistance+(1-snow)/Math.max(rs,.001));
  if(liq*porosity<.01&&snow===0)rs=1e6;
  return {resistance:rs,dryThickness};
}
