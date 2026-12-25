import assert from 'node:assert/strict';
import test from 'node:test';
import katex from 'katex';
import {simulateRunoff,scenarios} from '../src/runoff.ts';
import {calculationAt} from '../src/run-water-steps.ts';
import {mathNumber} from '../src/run-calculations.ts';

test("live water steps use recorded depths even at dry intervals and on non-hourly inputs",()=>{
  let overflow=false;
  for(let i=1;i<=8;i++){
    const id="RUN"+i;
    const frames=simulateRunoff({...scenarios[3],wetness:96,boundary:'lower'},id,
      {intervalMinutes:5,amounts:[0,32,0,23,0]});
    assert.deepEqual(calculationAt(id,frames[0],2,true).steps,[]);
    for(const f of frames.slice(1)){
      const x=f.trace;
      overflow ||= x.overflow>0;
      assert(Math.abs(x.input-x.runoff-x.infiltrated)<1e-9);
      assert(Math.abs(x.runoff-x.partition.runoff-x.overflow)<1e-9);
      for(const phase of [2,3]){
        const {steps}=calculationAt(id,f,phase,i%2===0);
        assert(steps.length>=3);
        const last=phase===2?x.runoff:x.runoff+x.subsurface;
        assert(steps.at(-1).tex.includes(mathNumber(last)+String.raw`\,\mathrm{mm}`));
        for(const {tex} of steps){
          assert.doesNotMatch(tex,/NaN|Infinity|undefined|null/);
          katex.renderToString(tex,{displayMode:true,strict:'error',throwOnError:true});
        }
      }
    }
  }
  assert(overflow);
});
