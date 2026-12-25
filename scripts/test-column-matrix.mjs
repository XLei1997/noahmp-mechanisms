import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compareColumn,events,info,soils,wetness} from "../src/column-data.ts";
import {metrics} from "../src/column-tools.ts";
import {seriesFor} from "../src/column-series.ts";
import {greatest,summarizeCase} from "../src/column-matrix.ts";
import {schemeOptions} from "../src/schemes.ts";

test("Heatmap cells open the exact signed values and indices in all verified hydrographs",()=>{
  let cases=0,steps=0;
  const peaks=[];
  for(const {id:soil} of soils)for(const {id:run} of schemeOptions){
    let buffer;
    for(const wet of wetness)for(const storm of events){
      const x={run,soil,wet,storm};
      const {key,offset}=info(x);
      if(typeof offset!=="number")continue;
      if(!buffer){
        const bytes=readFileSync(new URL("../src/column-runs/"+key+".bin",import.meta.url));
        buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
      }
      const pairs=compareColumn(x,buffer),data=summarizeCase(x,pairs);
      cases++;
      steps+=pairs.length;
      for(const metric of metrics){
        const series=seriesFor({run,pairs},metric,"step");
        const cumulative=seriesFor({run,pairs},metric,"cumulative");
        const verify=(cell,line,index)=>assert.deepEqual(cell,{
          run,storm,wet,index,source:line.source[index],teaching:line.teaching[index],delta:line.delta[index]
        });
        verify(data[metric].peak,series,series.peak);
        verify(data[metric].accumulated,cumulative,cumulative.peak);
        verify(data[metric].end,cumulative,pairs.length-1);
      }
      peaks.push(data.surface.peak);
    }
  }
  assert.equal(cases,570);
  assert.equal(steps,117180);
  assert.ok(peaks.some(c=>c.delta>0)&&peaks.some(c=>c.delta<0));
  assert.equal(Math.abs(greatest(peaks).delta),Math.max(...peaks.map(c=>Math.abs(c.delta))));
});

const setting={run:"RUN3",soil:6,storm:"demo",wet:58};
function pair(source,teaching){
  const flux=surface=>({surface,subsurface:1,infiltration:10-surface});
  return {source:flux(source),teaching:flux(teaching)};
}

test("Step and cumulative extrema keep their first signed maximum despite later cancellation",()=>{
  const a=summarizeCase(setting,[pair(2,4),pair(2,5),pair(5,2),pair(4,2)]);
  const {peak,accumulated,end}=a.surface;
  assert.deepEqual([peak.index,peak.delta],[1,-3]);
  assert.deepEqual([accumulated.index,accumulated.delta],[1,-5]);
  assert.deepEqual([end.index,end.delta],[3,0]);
  assert.equal(a.infiltration.accumulated.delta,5);
  assert.equal(a.total.accumulated.source,6);
  assert.equal(a.total.accumulated.teaching,11);
  assert.equal(a.subsurface.peak.index,0);
  assert.equal(a.subsurface.accumulated.index,0);
  assert.strictEqual(greatest([end,peak,accumulated,a.infiltration.accumulated]),accumulated);
  assert.strictEqual(greatest([a.infiltration.peak,peak]),a.infiltration.peak);
  const repeated=summarizeCase(setting,[pair(2,3),pair(4,2)]).surface;
  assert.equal(repeated.accumulated.index,0);
  assert.equal(repeated.end.delta,1);
});

test("No valid cases, non-finite inputs and valid equal flows remain distinct",()=>{
  assert.equal(greatest([]),undefined);
  assert.throws(()=>summarizeCase(setting,[]),/No paired steps/);
  assert.throws(()=>summarizeCase(setting,[pair(NaN,0)]),/Non-finite/);
  const equal=summarizeCase(setting,[pair(4,4)]).surface;
  for(const cell of Object.values(equal)){
    assert.equal(cell.index,0);
    assert.equal(cell.source,4);
    assert.equal(cell.teaching,4);
    assert.equal(cell.delta,0);
  }
  assert.strictEqual(greatest([equal.end]),equal.end);
});
