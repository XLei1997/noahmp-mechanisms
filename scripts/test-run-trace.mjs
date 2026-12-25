import assert from "node:assert/strict";
import { test } from "node:test";
import katex from "katex";
import { baseflowSteps } from "../src/run-baseflow.ts";
import { mathNumber } from "../src/run-calculations.ts";
import { runoffStep, scenarios, simulateRunoff, surfaceDefaults } from "../src/runoff.ts";

const ids = Array.from({ length: 8 }, (_, i) => "RUN" + (i + 1));
const rain = { intervalMinutes: 5, amounts: [1.3, 0, 10, 27, 3.1, 0, 0] };
const storm = { ...scenarios[3], boundary: "higher" };
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, a + " vs " + b);

test("traces reproduce the pre-trace replay of an uneven storm for all eight schemes", () => {
  // Cumulative infiltration and subsurface outflow in mm, from a8c5883.
  const expected = [
    [18.111596904306996, 0.427124951335242],
    [18.051207615064758, 0.7903813284748625],
    [4.176120913190926, 0.8097923315315884],
    [18.075702763440287, 0.8097938502513004],
    [17.734780561629155, 1.0663048126244419],
    [18.02078367001407, 0.8097937470035854],
    [18.02810898253846, 0.8097937636136091],
    [11.162045732858578, 0.8097928532400799],
  ];
  ids.forEach((id, i) => {
    const frames = simulateRunoff(storm, id, rain);
    const totals = frames.at(-1).totals;
    close(totals.infiltration, expected[i][0]);
    close(totals.subsurface, expected[i][1]);
    close(totals.rain, 41.4);
    close(totals.residual, 0);
  });
});

test("step depths agree with the animated rates, initial states and cumulative budget", () => {
  let overflowSeen = false;
  for (const id of ids) for (const wetness of [0, 42, 97, 100]) {
    const frames = simulateRunoff({ ...storm, wetness }, id, rain);
    assert.equal(frames[0].trace, null);
    assert.equal(frames.length, 1 + 2 * rain.amounts.length);
    let wettingHours = 0;
    for (let i = 1; i < frames.length; i++) {
      const prev = frames[i - 1], frame = frames[i], t = frame.trace;
      const p = t.partition;
      assert.equal(p.id, id);
      assert.equal(p.area, frame.area);
      close(t.step, runoffStep(rain));
      close(t.input, rain.amounts[Math.floor((i - 1) / 2)] / 2);
      close(t.wettingHours, wettingHours);
      if (t.input > 0) wettingHours += t.step;
      close(t.topWetness, prev.water[0]);
      close(t.topSpace, 42 * (1 - prev.water[0]));
      close(t.secondSpace, 126 * (1 - prev.water[1]));
      close(t.transferLimit, 1.3 * storm.conductivity * t.step * prev.water[0] ** 3);
      close(t.immediateTransfer, Math.min(t.transferLimit, t.secondSpace));
      close(t.acceptance, t.topSpace + t.immediateTransfer);
      close(t.desiredInfiltration, t.input - p.runoff);
      close(t.infiltrated, Math.min(t.desiredInfiltration, t.acceptance));
      close(t.overflow, t.desiredInfiltration - t.infiltrated);
      if (t.overflow > 0.1) overflowSeen = true;
      close(t.runoff, p.runoff + t.overflow);
      close(t.infiltrated + t.runoff, t.input);
      for (const [field, amount] of Object.entries({
        rain: t.input, surface: t.runoff, infiltration: t.infiltrated,
        partitionRunoff: p.runoff, storageOverflow: t.overflow,
        subsurface: t.subsurface, recharge: t.baseflow.recharge, lateral: t.baseflow.lateral,
      })) {
        close(frame[field] * t.step, amount);
        close(frame.totals[field] - prev.totals[field], amount);
      }
      close(frame.totals.residual, 0);
      if (id === "RUN2") assert.equal(p.aquifer, null);
      if (id === "RUN1" || id === "RUN5") {
        const a = prev.totals;
        close(p.aquifer, 65 + 105 * wetness / 100 + a.recharge + a.lateral - a.subsurface);
      }
    }
  }
  assert(overflowSeen);
});

test("subsurface discharge uses the correct store, boundary and pre-step water table", () => {
  for (const id of ids) for (const boundary of ["higher", "lower", "closed"]) {
    const frames = simulateRunoff({ ...storm, boundary }, id, rain, undefined, 0.36);
    for (let i = 1; i < frames.length; i++) {
      const frame = frames[i], t = frame.trace, b = t.baseflow, z = frame.drivers.depth;
      close(b.bottomCapacity, 360);
      close(b.bottomWetness, b.bottomWater / 360);
      const aquifer = id === "RUN1" || id === "RUN5";
      if (id !== "RUN2") {
        close(b.drainageDemand, t.conductivity * t.step * b.bottomWetness ** 4.6);
        const out = Math.min(b.bottomWater, b.drainageDemand);
        close(frame.water.at(-1) * 360, b.bottomWater - out);
        close(b.recharge, aquifer ? out : 0);
      }
      if (id === "RUN5" && boundary !== "closed") {
        assert.equal(b.adjacentDepth, boundary === "higher" ? 0.8 : 4.1);
        close(b.lateral, Math.max(-(t.partition.aquifer + b.recharge), 1.8 * (z - b.adjacentDepth) * t.step));
      } else {
        assert.equal(b.adjacentDepth, null);
        close(b.lateral, 0);
      }
      if (aquifer) {
        close(b.available, t.partition.aquifer + b.recharge + b.lateral);
      } else if (id === "RUN2") {
        assert.equal(b.drainageDemand, null);
        close(b.available, frame.drivers.wetness * t.parameters.soilCapacity + t.infiltrated);
        close(frame.water.at(-1) * 360, Math.max(0, b.bottomWater - b.demand));
      } else {
        close(b.available, b.bottomWater);
      }
      const potential = id === "RUN5" ? (0.7 + 1.9 * Math.max(0, 2.9 - z)) * t.step
        : id === "RUN1" || id === "RUN2" ? 3.5 * Math.exp(-0.72 * z) * t.step
        : b.drainageDemand;
      close(b.demand, potential);
      close(t.subsurface, Math.min(b.available, potential));
      close(frame.totals.residual, 0);
    }
  }
  // A trace amount of water can supply RUN2 from upper layers only.
  const [, first, second] = simulateRunoff({ ...storm, wetness: 0 }, "RUN2", { intervalMinutes: 3, amounts: [0.001, 0] });
  assert.ok(first.trace.subsurface > first.trace.baseflow.bottomWater);
  close(first.trace.subsurface, first.trace.baseflow.available);
  close(second.trace.subsurface, 0);
  assert.ok(second.trace.baseflow.demand > 0);

  // A prolonged dry spell can exhaust the aquifer after lateral outflow.
  const dry = simulateRunoff({ ...storm, wetness: 0, rain: 0, duration: 100, boundary: "lower" }, "RUN5");
  const limited = dry.find(({ trace: t }) => t && t.baseflow.available < t.baseflow.demand);
  assert.ok(limited.trace.baseflow.lateral < 0);
  close(limited.trace.subsurface, limited.trace.baseflow.available);
  close(dry.at(-1).trace.subsurface, 0);
  close(dry.at(-1).totals.residual, 0);
});

test("bilingual subsurface steps render and end at the actual discharge in mm", () => {
  const forcing = { intervalMinutes: 3, amounts: [0, 0.0001, 31] };
  for (const id of ids) for (const boundary of id === "RUN5" ? ["closed", "higher", "lower"] : ["closed"]) {
    for (const wetness of [0, 100]) for (const frame of simulateRunoff({ ...storm, boundary, wetness }, id, forcing)) {
      for (const zh of [false, true]) {
        const steps = baseflowSteps(frame, zh);
        if (!frame.trace) {
          assert.deepEqual(steps, []);
          continue;
        }
        assert.ok(steps.length >= 1 && steps.length <= 3);
        for (const { label, tex, note } of steps) {
          assert.equal(/\p{Script=Han}/u.test(label), zh);
          assert.equal(/\p{Script=Han}/u.test(note), zh);
          assert.doesNotMatch(tex, /NaN|undefined|Infinity|null/);
          katex.renderToString(tex, { displayMode: true, throwOnError: true, strict: "error" });
        }
        assert.ok(steps.at(-1).tex.endsWith("\\approx " + mathNumber(frame.trace.subsurface) + "\\,\\mathrm{mm}\\end{aligned}"));
      }
    }
  }
});

test("every partition is reproducible from its own active parameters and pre-step drivers", () => {
  const controls = ["saturatedMax", "saturatedMax", "storageScale", "wetnessPower",
    "saturatedMax", "vicShape", "freeWaterPower", "dynamicVicShape"];
  ids.forEach((id, i) => {
    const parameter = controls[i], value = surfaceDefaults[parameter] * 0.75;
    const frames = simulateRunoff(storm, id, rain, { parameter, value }, 0.5);
    for (const { drivers, trace: t } of frames.slice(1)) {
      const p = t.partition;
      assert.equal(t.parameters[parameter], value);
      assert.equal(t.parameters.soilCapacity, 1000);
      assert.equal(t.parameters.topCapacity, 200);
      close(t.initialWetness, storm.wetness / 100);
      close(t.conductivity, storm.conductivity);
      if (["RUN1", "RUN2", "RUN5"].includes(id)) {
        close(p.effectiveDepth, id === "RUN5" ? Math.max(0, drivers.depth - 2) : drivers.depth);
        close(p.runoff, t.input * value * Math.exp(-0.85 * p.effectiveDepth));
      } else if (id === "RUN3") {
        close(p.potentialStorage, 1000 * (1 - drivers.wetness));
        close(p.available, p.potentialStorage * (1 - Math.exp(-t.conductivity * t.step / value)));
        close(t.desiredInfiltration, t.input * p.available / (t.input + p.available));
      } else if (id === "RUN4") {
        close(p.runoff, t.input * Math.max(0.01, drivers.wetness) ** value);
      } else if (id === "RUN7") {
        close(p.tension, Math.min(1, drivers.shallowWetness / p.fieldCapacity));
        close(p.free, Math.max(0, (drivers.shallowWetness - p.fieldCapacity) / (1 - p.fieldCapacity)));
        close(p.freeWaterFraction, 1 - (1 - p.free) ** value);
        close(p.runoff, t.input * p.saturatedGeneration * p.freeWaterFraction);
      } else {
        const excess = id === "RUN8" ? p.excess : 0;
        if (id === "RUN8") {
          close(p.susceptibleInput, t.input * (1 - p.area));
          close(excess, Math.max(0, p.susceptibleInput - p.capacity * t.step));
          close(p.saturated, p.runoff - excess);
        }
        const w = t.input - excess;
        close(p.unfilled, 200 * (1 - drivers.shallowWetness));
        close(p.maxSurficialCapacity, 200 * (1 + value));
        close(p.remaining, Math.max(0, (1 - drivers.shallowWetness) ** (1 / (1 + value)) - w / p.maxSurficialCapacity));
        close(p.runoff - excess, Math.max(0, Math.min(w, w - p.unfilled + 200 * p.remaining ** (1 + value))));
      }
    }
  });
});
