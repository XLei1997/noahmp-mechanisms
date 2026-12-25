import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compareColumn,events,info,soils,wetness} from "../src/column-data.ts";
import {metricAmount,metrics} from "../src/column-tools.ts";
import {summarizeCase} from "../src/column-matrix.ts";
import {schemeOptions} from "../src/schemes.ts";
import {budget,mostCancelled} from "../src/column-budget.ts";

const setting={run:"RUN3",soil:6,storm:"demo",wet:58};
function pair(partition,soil,drain){
  const flux=(p,o,d)=>({partition:p,overflow:o,subsurface:d,surface:p+o,infiltration:30-p-o,rain:30});
  return {source:flux(6+partition,6+soil,6+drain),teaching:flux(6,6,6)};
}

test("Metric identities preserve sign, inactive terms and both sides of an offset",()=>{
  const p=[pair(4,-3,2)];
  assert.deepEqual(budget(p,"total",0,false),{
    parts:{partition:4,soil:-3,drain:2},gross:9,cancelled:3,ratio:2/3,leaders:["partition"]
  });
  assert.deepEqual(budget(p,"surface",0,false),{
    parts:{partition:4,soil:-3,drain:null},gross:7,cancelled:3,ratio:6/7,leaders:["partition"]
  });
  assert.deepEqual(budget(p,"infiltration",0,false),{
    parts:{partition:-4,soil:3,drain:null},gross:7,cancelled:3,ratio:6/7,leaders:["partition"]
  });
  assert.deepEqual(budget(p,"subsurface",0,false),{
    parts:{partition:null,soil:null,drain:2},gross:2,cancelled:0,ratio:null,leaders:["drain"]
  });
  assert.equal(budget([pair(0,1,2)],"total",0,false).ratio,0);
  assert.deepEqual(budget([pair(2,-2,2)],"total",0,false).leaders,["partition","soil","drain"]);
});

test("Cumulative offset is between net process contributions within the same window",()=>{
  const p=[pair(4,0,0),pair(0,-4,0),pair(-4,4,0)];
  assert.equal(budget(p,"total",1,false).cancelled,0);
  assert.deepEqual(budget(p,"total",1,true),{
    parts:{partition:4,soil:-4,drain:0},gross:8,cancelled:4,ratio:1,leaders:["partition","soil"]
  });
  assert.deepEqual(budget(p,"total",2,true),{
    parts:{partition:0,soil:0,drain:0},gross:0,cancelled:0,ratio:null,leaders:[]
  });
  const tiny=budget([pair(1e-13,-1e-13,0)],"total",0,false);
  assert.equal(tiny.ratio,null);
  assert.deepEqual(tiny.leaders,[]);
  assert.throws(()=>budget(p,"total",p.length,false),RangeError);
  assert.throws(()=>budget(p,"total",-1,false),RangeError);
  assert.throws(()=>budget([pair(NaN,0,0)],"surface",0,false),/Non-finite/);
  assert.throws(()=>mostCancelled(setting,[],"total"),/No paired steps/);
});

test("Selection uses first largest opposing volume, not the ratio or net flux peak",()=>{
  const p=[pair(1,-1,0),pair(-3,2,4),pair(3,2,-3),pair(5,5,5)];
  assert.deepEqual(mostCancelled(setting,p,"total"),{
    run:"RUN3",storm:"demo",wet:58,index:1,source:21,teaching:18,delta:3
  });
  assert.equal(mostCancelled(setting,p,"subsurface").index,0);
  assert.equal(mostCancelled(setting,p,"surface").index,1);
  assert.equal(mostCancelled(setting,p,"infiltration").delta,1);
});

test("All verified cases close at each heatmap time and reproduce the strongest step offset",()=>{
  let cases=0,steps=0;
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
      const pairs=compareColumn(x,buffer),summary=summarizeCase(x,pairs);
      cases++;
      steps+=pairs.length;
      for(const metric of metrics){
        const {peak,accumulated,end}=summary[metric];
        const maximum=mostCancelled(x,pairs,metric);
        let offset=0;
        for(const {source:s,teaching:t} of pairs){
          const p=metric==="subsurface"?0:s.partition-t.partition;
          const o=metric==="subsurface"?0:s.overflow-t.overflow;
          const d=metric==="subsurface"||metric==="total"?s.subsurface-t.subsurface:0;
          offset=Math.max(offset,(Math.abs(p)+Math.abs(o)+Math.abs(d)-Math.abs(p+o+d))/2);
        }
        assert.ok(Math.abs(offset-budget(pairs,metric,maximum.index,false).cancelled)<1e-10);
        assert.equal(maximum.source,metricAmount(pairs[maximum.index].source,metric));
        assert.equal(maximum.teaching,metricAmount(pairs[maximum.index].teaching,metric));
        for(const cell of [peak,accumulated,end,maximum]){
          const b=budget(pairs,metric,cell.index,cell===end||cell===accumulated);
          const net=Object.values(b.parts).reduce((sum,v)=>sum+(v??0),0);
          assert.ok(Math.abs(net-cell.delta)<1e-9);
          assert.ok(Math.abs(b.gross-2*b.cancelled-Math.abs(net))<1e-9);
          assert.ok(b.ratio===null||(b.ratio>=0&&b.ratio<=1));
        }
      }
    }
  }
  assert.equal(cases,570);
  assert.equal(steps,117180);
});
