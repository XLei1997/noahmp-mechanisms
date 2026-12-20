import {studies as original, type Study} from "./study-data";
import regions from "./atlas-regions.json";
import { additions, additionRegions } from "./atlas-additions";
import { catalogCore } from "./catalog-core";
import { catalogOptions } from "./catalog-options";
import { validateFeed, type Weekly } from "./validate-evaluations";

export type Area={
  lat:number|null;lon:number|null;aliases:string[];topics:string[];
  advice:[string,string];candidate?:string[];
};
export const studies:Study[]=[...original,...additions];
export const areas:Record<string,Area>={...regions as unknown as Record<string,Area>, ...additionRegions};
// Ambiguous place names retain the country qualifier.
areas["hong-han-2014"].aliases=areas["hong-han-2014"].aliases.filter(x=>x!=="汉江");
areas["lei-2025"].aliases.push("中国","China","Yarlung Zangbo","西藏","Tibet");
areas["yang-yarlung-2024"].aliases.push("雅江流域","雅鲁藏布江流域","Upper Brahmaputra","Yarlung Zangbo","Lazi","拉孜县");
areas["cho-missouri-2026"].aliases.push("密苏里","Missouri");
areas["you-xinjiang-2024"].aliases.push("新疆北部");
areas["dunmire-alps-2026"].aliases.push("阿尔卑斯");
areas["hu-tp-2023"].aliases.push("青藏高原地区");
areas["hong-han-2014"].aliases.push("韩国汉江流域");
areas["hamitouche-2025"].aliases.push("cold climate","cold regions","赤道地区","equatorial","warm temperate","干旱地区","寒冷地区","暖温带地区");
export let weekly:Weekly|null=null;
export let feedStatus:"loading"|"ok"|"failed"="loading";

// All views use the same validated dataset. A rejected refresh leaves the bundled index usable.
let loading:Promise<void>|undefined;
export function refreshIndex(){
  return loading??=fetch("./evaluations.json",{cache:"no-cache",signal:AbortSignal.timeout?.(9000)})
    .then(async response=>{
      if(!response.ok)throw Error("No feed");
      weekly=validateFeed(await response.json(),studies,[...catalogOptions,...catalogCore]);
      for(const item of weekly.records){studies.push(item.study);areas[item.study.id]=item.area;}
      feedStatus="ok";
    }).catch(()=>{feedStatus="failed";});
}
