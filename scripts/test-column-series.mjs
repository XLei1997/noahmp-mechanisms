import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compareColumn, events, info, rates} from "../src/column-data.ts";
import {axis, phaseFor, pickLine, seriesFor} from "../src/column-series.ts";

const schemes=["RUN1","RUN2","RUN3","RUN4","RUN6","RUN7","RUN8"];
const metrics=["infiltration","surface","subsurface","total"];
const depth=(side,metric)=>metric==="total"?side.surface+side.subsurface:side[metric];
function realEntries(storm,soil,wet){
  const entries=[];
  for(const run of schemes){
    const x={run,storm,soil,wet};
    const {key,offset}=info(x);
    if(typeof offset!=="number")continue; // No numerical line for unavailable source runs.
    const bytes=readFileSync(new URL("../src/column-runs/"+key+".bin",import.meta.url));
    const pairs=compareColumn(x,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
    assert.equal(pairs.length,rates(storm).length);
    entries.push({run,pairs});
  }
  assert.ok(entries.length>=5);
  return entries;
}

function checkAxis(lines,gap){
  const {min,max,ticks}=axis(lines,gap);
  assert.ok(Number.isFinite(min)&&Number.isFinite(max)&&min<max);
  assert.ok(ticks.includes(0));
  assert.equal(ticks[0],min);
  assert.equal(ticks.at(-1),max);
  assert.ok(ticks.every((v,i)=>i===0||v>ticks[i-1]));
  for(const line of lines)for(const k of gap?["delta"]:["source","teaching"]){
    for(const value of line[k])assert.ok(value>=min&&value<=max);
  }
}

for(const [j,storm] of events.entries()){
  test(storm+" · real paired trajectories, sign, absolute peak, axes and step-end selection",()=>{
    const entries=realEntries(storm,[3,6,12][j%3],[30,58,75,85,96][j%5]);
    const signs=new Set();
    for(const metric of metrics)for(const mode of ["step","cumulative"]){
      const lines=entries.map(entry=>seriesFor(entry,metric,mode));
      checkAxis(lines,false);
      checkAxis(lines,true);
      for(const [k,{pairs,run}] of entries.entries()){
        const line=lines[k];
        assert.equal(line.run,run);
        for(const values of [line.source,line.teaching,line.delta])assert.equal(values.length,pairs.length);
        let source=0,teaching=0;
        for(const [i,p] of pairs.entries()){
          source+=depth(p.source,metric);
          teaching+=depth(p.teaching,metric);
          const a=mode==="step"?depth(p.source,metric):source;
          const b=mode==="step"?depth(p.teaching,metric):teaching;
          assert.equal(line.source[i],a);
          assert.equal(line.teaching[i],b);
          assert.equal(line.delta[i],a-b);
          if(Math.abs(a-b)>1e-6)signs.add(Math.sign(a-b));
        }
        const magnitudes=line.delta.map(Math.abs);
        assert.equal(line.peak,magnitudes.indexOf(Math.max(...magnitudes)));
        for(const key of ["source","teaching","delta"])for(const i of [0,line.peak,pairs.length-1]){
          const hit=pickLine(lines,run,key==="delta",(i+1)/pairs.length,line[key][i]);
          assert.equal(hit.run,run);
          assert.equal(hit.index,i);
          assert.ok(hit.distance<1e-10);
        }
      }
    }
    assert.ok(signs.has(-1)&&signs.has(1));
  });
}

test("Curve selection interpolates only the hit test, rounds the clock and clamps the ends",()=>{
  const lines=[
    {run:"RUN3",source:[0,1,2,3],teaching:[0,0,0,0],delta:[0,1,2,3]},
    {run:"RUN6",source:[0,4,8,12],teaching:[0,8,16,24],delta:[0,-4,-8,-12]}
  ];
  assert.deepEqual(pickLine(lines,"RUN3",false,1.25/4,1),{run:"RUN6",index:0,distance:0});
  assert.deepEqual(pickLine(lines,"RUN3",false,1.75/4,6),{run:"RUN6",index:1,distance:0});
  assert.deepEqual(pickLine(lines,"RUN3",true,2.75/4,-7),{run:"RUN6",index:2,distance:0});
  assert.deepEqual(pickLine(lines,"RUN6",false,-1,0),{run:"RUN6",index:0,distance:0});
  assert.deepEqual(pickLine(lines,"RUN6",true,2,3),{run:"RUN3",index:3,distance:0});
  assert.deepEqual(pickLine(lines,"RUN6",true,.25,0),{run:"RUN6",index:0,distance:0});
});

test("Exactly overlapping points preserve the active scheme at non-binary time fractions",()=>{
  for(const [n,step] of [[140,29],[200,7],[480,31]]){
    const flat=Array(n).fill(0),other=Array(n).fill(1);
    other[step-1]=0;
    const lines=[{run:"RUN1",delta:flat},{run:"RUN3",delta:other}];
    const hit=pickLine(lines,"RUN3",true,step/n,0);
    assert.equal(hit.run,"RUN3");
    assert.equal(hit.index,step-1);
  }
});

test("Phase links select the relevant component of the instantaneous difference",()=>{
  const pair=(partition,overflow,subsurface)=>({
    source:{partition,overflow,subsurface,surface:partition+overflow},
    teaching:{partition:2,overflow:2,subsurface:2,surface:4}
  });
  const inlet=pair(0,2,3),excess=pair(3,0,2),drain=pair(1,2,0);
  assert.equal(phaseFor("infiltration",inlet),"soil");
  assert.equal(phaseFor("subsurface",inlet),"drain");
  assert.equal(phaseFor("surface",inlet),"partition");
  assert.equal(phaseFor("surface",excess),"soil");
  assert.equal(phaseFor("total",inlet),"partition");
  assert.equal(phaseFor("total",excess),"soil");
  assert.equal(phaseFor("total",drain),"drain");
});

test("Axes remain finite for zero flow, small signed values and unidirectional gaps",()=>{
  for(const v of [0,1e-10,-1e-10,250,-250]){
    const lines=[{source:[v,v],teaching:[0,0],delta:[v,v]}];
    checkAxis(lines,false);
    checkAxis(lines,true);
  }
});
