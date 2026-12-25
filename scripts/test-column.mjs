import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import {simulateRunoff} from "../src/runoff.ts";
import {zhengzhouEvent} from "../src/rainfall.ts";

const read = name => readFileSync(new URL("../src/" + name, import.meta.url));
const data = JSON.parse(read("column-runs/index.json"));
const close = (a,b,tol=1e-9) => {
  if (!(Math.abs(a-b)<=tol)) assert.fail(a+" differs from "+b+" by more than "+tol);
};

test("column replay matches the pinned soil lookup and three-minute storm forcing",()=>{
  assert.equal(data.revision,"17751dcd7a2442a3c57138f530f523daf08dc1c5");
  assert.equal(data.stepSeconds,180);
  assert.deepEqual(data.fields,["netInfiltration","surface","subsurface","partition","overflow",
    "theta1","theta2","theta3","theta4","depth","aquifer","firstPartition","firstDrain"]);
  const table=JSON.parse(read("run-samples.json"));
  for(const soil of [3,6,12]){
    assert.deepEqual(data.soils[soil].slice(0,15),[...table.soil[soil],...table.reference]);
    for(const run of [1,2,3,4,6,7,8]) assert.ok(data.runs["RUN"+run+"-"+soil]);
    assert.equal(data.runs["RUN5-"+soil],undefined);
  }
  assert.deepEqual(data.rates[zhengzhouEvent.id],zhengzhouEvent.amounts.flatMap(x=>Array(20).fill(x)));
});

test("both columns close independently under identical inputs, with pending runs excluded",()=>{
  const stride=data.fields.length*8;
  let runs=0,steps=0,pending=0;
  for(const [name,meta] of Object.entries(data.runs)){
    const [id,soil]=name.split("-");
    const [sat,,,ks,,b,,,,,,,fs,kref,dkref,,slope]=data.soils[soil];
    const bytes=read("column-runs/"+name+".bin");
    assert.equal(bytes.length,meta.bytes);
    assert.equal(createHash("sha256").update(bytes).digest("hex"),meta.sha256);
    let end=0;
    for(const wetness of data.wetness)for(const [event,rates] of Object.entries(data.rates)){
      const offset=meta.offsets[wetness+":"+event];
      const wet=wetness/100;
      const z=3.8-(65+105*wet)/82;
      if(id==="RUN1" && z<2){
        assert.equal(offset,"waterTable");
        pending++;
        continue;
      }
      if(offset==="dynamicVic"){
        assert.equal(id,"RUN8");
        pending++;
        continue;
      }
      assert.equal(offset,end,name+" "+wetness+":"+event);
      end+=rates.length*stride;
      runs++;
      const forcing={intervalMinutes:3,amounts:rates.map(x=>x*0.05)};
      const conditions={rain:0,duration:rates.length*0.05,wetness,conductivity:ks*3600000,boundary:"closed"};
      const frames=simulateRunoff(conditions,id,forcing,undefined,sat);
      assert.equal(frames.length,rates.length+1);
      for(const layer of frames[0].water)close(layer,wet);
      close(frames[1].trace.parameters.soilCapacity,2000*sat);
      if(id==="RUN1") close(frames[1].drivers.depth,z);
      let storage=2000*sat*wet+(id==="RUN1"?(27-z)*200:0);
      for(let i=0;i<rates.length;i++){
        const at=k=>bytes.readDoubleLE(offset+i*stride+k*8);
        const input=forcing.amounts[i],infil=at(0),surface=at(1),sub=at(2),part=at(3),spill=at(4);
        const first=at(11),drain=at(12),f=frames[i+1],t=f.trace;
        for(let k=5;k<=8;k++)assert(at(k)>=-1e-8&&at(k)<=sat+1e-8);
        assert(Math.min(infil,surface,sub,part,spill,first)>=-1e-7 && first<=input/3+1e-7);
        const next=100*at(5)+300*at(6)+600*at(7)+1000*at(8)+(id==="RUN1"?at(10):0);
        close(input-surface-sub,next-storage,1e-6);
        close(infil+surface,input);
        close(part+spill,surface);
        close(f.time,(i+1)*0.05);
        close(t.input,input);
        close(f.totals.residual,0,1e-7);
        close(infil-t.infiltrated,-(part-t.partition.runoff)-(spill-t.overflow));
        // TOPMODEL and BATS keep their partition fractions throughout the three fine steps.
        if(id==="RUN1"||id==="RUN2"){
          close(part,input*fs*Math.exp(-at(9)*(id==="RUN1"?b/6:1)));
          close(part,3*first);
        }
        if(id==="RUN4"){
          close(part,input*(storage/(2000*sat))**4);
          close(part,3*first);
          if(i===0)close(part,t.partition.runoff);
        }
        if(i===0 && id!=="RUN1" && id!=="RUN2"){
          // Unfrozen free drainage and Schaake use 60 seconds in the first substep.
          const k60=ks*60000*wet**(2*b+3);
          close(drain,k60*slope);
          if(id==="RUN3"){
            const d=2000*sat*(1-wet)*(-Math.expm1(-kref*ks/dkref/1440));
            const w=input/3;
            close(first,Math.max(0,w-Math.max(k60,w*d/(w+d))));
          }
        }
        storage=next;
        steps++;
      }
    }
    assert.equal(end,bytes.length);
  }
  assert.deepEqual({runs,steps,pending},{runs:570,steps:117180,pending:60});
});
