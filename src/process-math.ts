export type Process = "PTP" | "RAD" | "SFR";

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
