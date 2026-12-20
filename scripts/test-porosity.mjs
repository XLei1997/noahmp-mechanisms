// Run with Node 24: node --test scripts/test-porosity.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { scenarios, simulateRunoff, surfaceDefaults, timeStep } from "../src/runoff.ts";

const common = { ...scenarios[0], boundary: "closed" };
const ids = Array.from({length:8}, (_, i) => "RUN" + (i + 1));
const levels = [0.30, 0.395, 0.42, 0.439, 0.468, 0.60];
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, actual + " vs " + expected);

test("the 0.42 column retains the original runoff outputs", () => {
  // Final surface and subsurface depths (mm) from the pre-change replay, commit 1d9d929.
  const previous = [
    [25.260606976841004, 5.589556928252231],
    [26.581446782727006, 10.15929010975604],
    [47.69160618852392, 10.29498959139893],
    [25.503453295221647, 10.471128694083191],
    [45.75932692309352, 12.902243550576367],
    [30.585534407562186, 10.422753851379344],
    [39.41153178629327, 10.378467851178351],
    [42.362347979273856, 10.335757784336375],
  ];
  ids.forEach((id, i) => {
    const original = simulateRunoff(common, id);
    simulateRunoff(common, id, undefined, undefined, 0.60);
    assert.deepEqual(simulateRunoff(common, id, undefined, undefined, 0.42), original);
    const { surface, subsurface } = original.at(-1).totals;
    close(surface, previous[i][0]);
    close(subsurface, previous[i][1]);
  });
});

test("saturated storage scales over 2 m for RUN3 and the upper 0.4 m for both VIC schemes", () => {
  const c = { ...common, wetness:50, rain:6, conductivity:24 };
  for (const theta of levels) {
    const change = { parameter:"storageScale", value:250 };
    const schaake = simulateRunoff(c, "RUN3", undefined, change, theta)[1];
    const capacity = 2000 * theta * 0.5 * (1 - Math.exp(-c.conductivity * timeStep / change.value));
    close(schaake.effectiveInfiltration * timeStep, capacity);
    for (const [id, shape] of [["RUN6", surfaceDefaults.vicShape], ["RUN8", surfaceDefaults.dynamicVicShape]]) {
      const first = simulateRunoff(c, id, undefined, undefined, theta)[1];
      if (id === "RUN8") assert.equal(first.infiltrationExcess, 0);
      const top = 400 * theta;
      const input = c.rain * timeStep;
      const remain = (0.5 ** (1 / (1 + shape)) - input / (top * (1 + shape))) ** (1 + shape);
      close(first.partitionRunoff * timeStep, input - top * (0.5 - remain));
    }
  }
});

test("all schemes conserve water across storage, conductivity, forcing and boundary choices", () => {
  const pulse = { intervalMinutes:10, amounts:[0, 8, 42, 5, 0, 0, 21, 0] };
  for (const id of ids) for (const theta of levels) for (const conductivity of [2, 12.17, 36])
    for (const boundary of ["closed","higher","lower"]) for (const wetness of [15,58,96])
      for (const forcing of [undefined,pulse]) {
        const c = { ...common, conductivity, boundary, wetness };
        const frames = simulateRunoff(c, id, forcing, undefined, theta);
        const relative = wetness / 100;
        for (const layer of frames[0].water) close(layer, relative);
        if (id === "RUN1" || id === "RUN5") {
          assert.equal(frames[0].depth, simulateRunoff(c, id, {intervalMinutes:10, amounts:[0]})[0].depth);
        }
        for (const {water,totals:v} of frames) {
          assert.ok(water.every(x=>x>=0 && x<=1));
          const soilChange = water.reduce((s,x,i)=>s+(x-relative)*[100,300,600,1000][i]*theta,0);
          const aquiferChange = id === "RUN1" || id === "RUN5" ? v.recharge + v.lateral - v.subsurface : 0;
          close(v.storage, soilChange + aquiferChange);
          close(v.surface, v.partitionRunoff + v.storageOverflow);
          close(v.rain, v.infiltration + v.surface);
          close(v.residual, 0);
        }
      }
});

test("reject out-of-range, invalid and non-numeric saturation values", () => {
  for (const theta of [0, 0.29999, 0.60001, NaN, Infinity, -Infinity, null, "0.42"]) {
    assert.throws(()=>simulateRunoff(common,"RUN3",undefined,undefined,theta), RangeError);
  }
});
