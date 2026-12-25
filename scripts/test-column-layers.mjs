import {test} from "node:test";
import assert from "node:assert/strict";
import {compatible,contributing,cumulative,focusFor,layerValue,layers,leader,strongest} from "../src/column-layers.ts";
import {budget} from "../src/column-budget.ts";

function point(a,b,c){
  const flux=(p,o,d)=>({partition:p,overflow:o,subsurface:d});
  const pairs=[{source:flux(5+a,5+b,5+c),teaching:flux(5,5,5)}];
  return {phase:"drain",budget:budget(pairs,"total",0,false),delta:a+b+c};
}
test("All fields in a map refer to the same target interval and phase links are explicit",()=>{
  const rain=point(3,-2,0),flow=point(1,-2,4);
  assert.equal(leader(rain.budget),"partition");
  assert.equal(leader(flow.budget),"drain");
  assert.equal(focusFor(rain,"lead"),"partition");
  assert.equal(focusFor(flow,"cancelled"),"drain");
  assert.equal(focusFor(rain,"net"),"drain");
  for(const k of contributing("total"))assert.equal(focusFor(rain,k),k);
  assert.deepEqual(["net","partition","soil","drain","cancelled","ratio"].map(k=>layerValue(rain,k)),[1,3,-2,0,2,80]);
  assert.equal(strongest([flow,rain],"ratio"),rain);
  assert.equal(strongest([flow,rain],"lead"),flow);
  assert.equal(strongest([rain,flow],"soil"),rain);
  assert.deepEqual(["peak","cancel","end","accumulated"].map(cumulative),[false,false,true,true]);
});
test("A tied, fully offset budget is distinct from a zero denominator",()=>{
  const equal=point(3,-3,0),zero=point(0,0,0);
  assert.equal(leader(equal.budget),"tie");
  assert.equal(leader(zero.budget),"none");
  assert.equal(layerValue(equal,"ratio"),100);
  assert.equal(layerValue(zero,"ratio"),null);
  assert.equal(strongest([zero],"ratio"),undefined);
  assert.equal(strongest([zero,equal],"cancelled"),equal);
  assert.equal(strongest([],"lead"),undefined);
});
test("Inactive processes cannot be presented as zero contributions",()=>{
  const grid={storms:["demo"],wets:[58],stat:"cancel",layer:"drain"};
  assert.equal(compatible(grid,"total"),grid);
  assert.deepEqual(compatible(grid,"surface"),{...grid,layer:"net"});
  assert.deepEqual(compatible(grid,"subsurface"),{...grid,stat:"peak"});
  assert.deepEqual(layers("subsurface"),["net","drain"]);
  assert.ok(!layers("infiltration").includes("drain"));
});
