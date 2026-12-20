import { makeExperimentLink, readExperimentHash, type RunExperiment } from "./run-experiment";
import { metrics, parameters, type ParameterMetric } from "./parameter-values";
import samples from "./run-samples.json";

export type Pair = [number, number]; // Ksat in mm/h, thetaSat in m³/m³
export type FactorSetup = { extra:Pair[]; row:number; col:number; metric:ParameterMetric };
export const presetLabels = {
  k:["Ksat only","只变导水率"],
  theta:["θsat only","只变饱和含水量"],
  both:["Ksat × θsat","两参数交叉"],
  table:["STAS soils","土壤查表"],
} as const;
export type Preset = keyof typeof presetLabels;

const soilPairs = (["3","6","12"] as const).map((key,i) => ({
  pair:[parameters.conductivity.examples[i].value,samples.soil[key][0]] as Pair,
  name:parameters.conductivity.examples[i].label,
}));
export function soilLabel([k,theta]:Pair) {
  return soilPairs.find(s=>s.pair[0]===k&&s.pair[1]===theta)?.name;
}

export function presetPairs(preset:Preset,k:number):Pair[] {
  const levels=[5,20,32,10].filter(v=>v!==k).slice(0,3);
  switch(preset) {
    case "k": return levels.map(v=>[v,.42]);
    case "theta": return [.36,.48,.54].map(v=>[k,v]);
    case "table": return soilPairs.map(s=>s.pair);
    case "both": {
      const [a,b]=[5,32,20].filter(v=>v!==k);
      return [[a,.42],[b,.42],[k,.48],[a,.48],[b,.48]];
    }
  }
}

export function validPair(pair:unknown):pair is Pair {
  if(!Array.isArray(pair)||pair.length!==2)return false;
  const [k,theta]=pair;
  return Number.isFinite(k)&&k>=2&&k<=36&&Number(k.toFixed(2))===k
    &&Number.isFinite(theta)&&theta>=.3&&theta<=.6&&Number(theta.toFixed(3))===theta;
}
export function distinct(pairs:Pair[]) {
  return new Set(pairs.map(p=>p.join("/"))).size===pairs.length;
}

// The suffix uses the existing storm codec, including its event and input checks.
export const factorPrefix="#run-factors=";
function validSetup(s:FactorSetup,e:RunExperiment) {
  return s && Array.isArray(s.extra) && s.extra.length>=1 && s.extra.length<=7 && s.extra.every(validPair)
    && distinct([[e.conditions.conductivity,.42],...s.extra])
    && Number.isInteger(s.row) && s.row>=0 && s.row<=e.comparisons.length
    && Number.isInteger(s.col) && s.col>=0 && s.col<=s.extra.length
    && typeof s.metric==="string" && Object.hasOwn(metrics,s.metric);
}
export function factorUrl(state:Pick<RunExperiment,"conditions"|"forcing"|"baseline"|"comparisons">,setup:FactorSetup) {
  const e={...state,time:0,metric:"Total runoff" as const,cumulative:false,difference:false};
  if(!validSetup(setup,e)) throw Error("Invalid factor design");
  const url=new URL(makeExperimentLink(e,window.location.href));
  const payload=btoa(JSON.stringify(setup)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
  url.hash=factorPrefix+"v1."+payload+"."+url.hash.slice("#experiment=".length);
  return url.href;
}
export function readRunHash(hash:string):ReturnType<typeof readExperimentHash>&{factor:FactorSetup|null} {
  if(!hash.startsWith(factorPrefix))return {...readExperimentHash(hash),factor:null};
  const invalid={experiment:null,invalid:true,factor:null};
  if(hash.length>362000)return invalid;
  const parts=hash.slice(factorPrefix.length).split(".");
  if(parts.length!==3||parts[0]!=="v1"||parts[1].length>1200||!/^[A-Za-z0-9_-]+$/.test(parts[1]))return invalid;
  try {
    const decoded=readExperimentHash("#experiment="+parts[2]);
    const factor=JSON.parse(atob(parts[1].replaceAll("-","+").replaceAll("_","/")));
    return decoded.experiment&&validSetup(factor,decoded.experiment)?{...decoded,factor}:invalid;
  } catch { return invalid; }
}
