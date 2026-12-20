// Independent diagnostic using the *relative* layer wetness in the teaching column.
// Embedded table values are from parameters/NoahmpTable.TBL, NCAR/noahmp v5.2.1.
// Changing a diagnostic soil or plant parameter never alters the RUN water budget.
export const soils = {
  loam: { id: 6, saturation: .439, wilt: .066, field: .329, psi: .355, b: 5.25 },
  clay: { id: 12, saturation: .468, wilt: .138, field: .412, psi: .468, b: 11.55 },
} as const;
export type Soil = keyof typeof soils;
export type Stress = "Noah" | "CLM" | "SSiB";
export const grass = { rs: 40, rsMax: 5000, rgl: 100, hs: 36.35, optimum: 298 } as const;
const wiltingPotential = -150;
const weights = [.1, .3, .6]; // Three rooted layers within the assumed upper metre.
const environment = { par: 200, temperature: 298, deficit: .005, boundary: 25 } as const;

// Evaluate each layer before aggregation, following SoilWaterTranspirationMod.
// For CLM and SSiB the table stores positive suction and ψ is negative.
function availability(saturationFraction: number, soil: Soil, scheme: Stress) {
  const s = soils[soil];
  const liquid = s.saturation * saturationFraction;
  if (scheme === "Noah") return (liquid - s.wilt) / (s.field - s.wilt);
  const potential = Math.max(wiltingPotential, -s.psi * (Math.max(.01, liquid) / s.saturation) ** (-s.b));
  if (scheme === "CLM") return (1 - potential / wiltingPotential) / (1 + s.psi / wiltingPotential);
  return 1 - Math.exp(-5.8 * Math.log(wiltingPotential / potential));
}

function resistance(beta: number, rs: number) {
  const radiation = 2 * environment.par / grass.rgl;
  const light = Math.max(.0001, (radiation + rs / grass.rsMax) / (1 + radiation));
  const thermal = Math.max(.0001, 1 - .0016 * (grass.optimum - environment.temperature) ** 2);
  const humidity = Math.max(.01, 1 / (1 + grass.hs * environment.deficit));
  return rs / (light * thermal * humidity * beta);
}

const referencePath = environment.boundary + resistance(1, grass.rs);
export function diagnose(water: readonly number[], soil: Soil, scheme: Stress, rs: number) {
  if (!Number.isFinite(rs) || rs <= 0 || !weights.every((_, i) =>
    Number.isFinite(water[i]) && water[i] >= 0 && water[i] <= 1
  )) return null;

  const wetness = weights.reduce((s, w, i) => s + w * water[i], 0);
  const beta = weights.reduce((sum, w, i) => {
    const layer = Math.max(0, Math.min(1, availability(water[i], soil, scheme)));
    // Match the per-layer positive floor in the upstream summation.
    return sum + Math.max(.000001, w * layer);
  }, 0);
  const stomatal = resistance(beta, rs);
  const relative = (r: number) => 100 * referencePath / (environment.boundary + r);
  const index = relative(stomatal);
  return {
    wetness, beta, conductance: 1000 / stomatal, index,
    parameterEffect: index - relative(resistance(beta, grass.rs)),
  };
}
export type Response = NonNullable<ReturnType<typeof diagnose>>;

// The four cells use the same parameter values, environmental factors and reference.
// Effects are signed percentage points of the relative transpiration index.
export function contrasts(a: Response, b: Response, c: Response, d: Response) {
  const run = b.index - a.index;
  const runAlternative = d.index - c.index;
  const stressAfterRun = d.index - b.index;
  const joint = d.index - a.index;
  return {run, runAlternative, stressAfterRun, joint, interaction: runAlternative - run};
}
