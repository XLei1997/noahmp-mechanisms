import {energyEquations} from "./formula-energy.ts";
import {snowEquations} from "./formula-snow.ts";
import {soilEquations} from "./formula-soil.ts";
import {waterEquations} from "./formula-water.ts";
import type {Formula} from "./formula-data";

export const formulas: Record<string,Formula> = {
  ...energyEquations, ...snowEquations, ...soilEquations, ...waterEquations
};

// A single step in depth units, with no ice, no active conductivity floor
// and no subsequent saturation overflow. It never mutates the lab scenario.
export function schaakeStep(input:number,available:number){
  const infiltration=input>0 ? input*available/(input+available) : 0;
  return {infiltration,runoff:input-infiltration};
}
