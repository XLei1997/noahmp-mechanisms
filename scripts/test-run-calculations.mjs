import assert from "node:assert/strict";
import test from "node:test";
import katex from "katex";
import { runCalculation } from "../src/run-calculations.ts";
import { scenarios, simulateRunoff } from "../src/runoff.ts";

const controls = {
  RUN1: "saturatedMax", RUN2: "saturatedMax", RUN3: "storageScale", RUN4: "wetnessPower",
  RUN5: "saturatedMax", RUN6: "vicShape", RUN7: "freeWaterPower", RUN8: "dynamicVicShape",
};
const storm = { ...scenarios[3], boundary: "higher" };
const rain = { intervalMinutes: 5, amounts: [0, 1e-6, 4.9, 30, 0] };
const han = /\p{Script=Han}/u;

test("the initial frame and frames from a different scheme have no calculation", () => {
  const [initial, first] = simulateRunoff(storm, "RUN1", rain);
  for (const zh of [false, true]) {
    for (const card of [runCalculation("RUN1", initial, zh), runCalculation("RUN2", first, zh)]) {
      assert.deepEqual(card.steps, []);
      assert.deepEqual(card.params, []);
    }
  }
});

// Values at the ends of the individual equations, in presentation order.
// RUN8 has two results in each of its first two steps.
function results({ drivers, trace: t }) {
  const p = t.partition;
  const curve = [p.unfilled, p.maxSurficialCapacity, p.remaining];
  switch (p.id) {
    case "RUN1":
    case "RUN2": return [drivers.depth, p.area, p.runoff];
    case "RUN3": return [p.potentialStorage, p.available, t.desiredInfiltration, p.runoff];
    case "RUN4": return [Math.max(0.01, drivers.wetness), p.area, p.runoff];
    case "RUN5": return [drivers.depth, p.effectiveDepth, p.area, p.runoff];
    case "RUN6": return [p.area, ...curve, p.runoff];
    case "RUN7": return [p.tension, p.free, p.saturatedGeneration, p.freeWaterFraction, p.runoff];
    case "RUN8": return [p.area, p.capacity, p.excess, t.input - p.excess, ...curve, p.saturated, p.runoff];
  }
}

// Read the actual typeset numbers, including very small positive depths.
function readResults(steps) {
  const number = /(?:\\approx\s*|=)(\d+(?:\.\d+)?)(?:\\times10\^\{(-?\d+)\})?(?:\\,\\mathrm\{[\w/]+\})?$/;
  return steps.flatMap(({ tex }) => tex.replace("\\end{aligned}", "").split("\\\\")
    .map(row => row.match(number))
    .filter(Boolean)
    .map(match => Number(match[1] + "e" + (match[2] ?? 0))));
}

for (const [id, parameter] of Object.entries(controls)) {
  test(id + " shows the current teaching parameters and pre-overflow calculation in both languages", () => {
    const change = { parameter, value: id === "RUN3" ? 193 : 0.613 };
    const cases = [
      // A dry start, a wet profile, saturated soil with zero supply, and a tuned curve.
      simulateRunoff({ ...storm, wetness: 0 }, id, rain),
      simulateRunoff({ ...storm, wetness: 91 }, id, rain),
      simulateRunoff({ ...storm, wetness: 100 }, id, rain),
      simulateRunoff(storm, id, rain, change, 0.5),
    ];
    for (const frames of cases) for (const frame of frames.slice(1)) {
      const card = runCalculation(id, frame, false);
      const zh = runCalculation(id, frame, true);
      const { trace } = frame;
      assert(card.steps.length >= 3 && card.steps.length <= 5);
      assert.match(card.steps.at(-1).tex, /R_0&=/);
      assert.match(card.steps.at(-1).tex, /\\mathrm\{mm\}/);
      assert.deepEqual(zh.steps.map(s => s.tex), card.steps.map(s => s.tex));
      assert.deepEqual(zh.params.map(p => p.value), card.params.map(p => p.value));
      assert(card.params.some(p => parseFloat(p.value) === trace.parameters[parameter]));
      for (const c of [card, zh]) {
        const labels = [c.heading, c.concept, ...c.params.map(p => p.label),
          ...c.steps.flatMap(s => s.note ? [s.label, s.note] : [s.label])];
        for (const label of labels) {
          assert(label?.length);
          assert.equal(han.test(label), c === zh, label);
        }
      }
      for (const { tex } of card.steps) {
        assert.doesNotMatch(tex, /NaN|Infinity|undefined|null/);
        katex.renderToString(tex, { displayMode: true, strict: "error", throwOnError: true, trust: false });
      }
      const shown = readResults(card.steps);
      const expected = results(frame);
      assert.equal(shown.length, expected.length, card.steps.map(s => s.tex).join("\n"));
      expected.forEach((value, i) => {
        const tolerance = value < 1e-4 ? value * 0.005 : 0.000050001;
        assert(Math.abs(shown[i] - value) <= tolerance, id + " at " + frame.time + " h: " + shown[i] + " vs " + value);
      });
    }
  });
}
