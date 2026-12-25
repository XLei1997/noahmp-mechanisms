import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compareColumn,events,soils,wetness} from "../src/column-data.ts";
import {heatCsv,readFilters,withGrid} from "../src/column-heat-tools.ts";
import {summarizeCase} from "../src/column-matrix.ts";
import {budget,mostCancelled} from "../src/column-budget.ts";
import {metrics,setup,shareUrl} from "../src/column-tools.ts";
import {revision,version} from "../src/model-baseline.ts";

const launch={hash:"#run-source",initialRun:"RUN3",initialWet:58,initialEvent:"demo"};
const storms=["demo","heavy","pulse"],wets=[30,58,85];
test("Legacy source links stay single. Filters retain only known options in catalog order",()=>{
  const defaults={filters:{storms:events,wets:wetness,stat:"peak"},view:"single"};
  assert.deepEqual(readFilters(launch.hash),defaults);
  assert.deepEqual(readFilters("#run-source?storm=light&wet=30&run=RUN3"),defaults);
  assert.deepEqual(readFilters("#run-source?view=x&stat=y&storms=unknown&wets=0,100,999"),defaults);
  assert.deepEqual(readFilters("#run-source?view=heat&stat=end&storms=pulse%2Cdemo,unknown,heavy,demo&wets=85,30,0,58,30"),
    {filters:{storms,wets,stat:"end"},view:"heat"});
});

test("Cross-event sharing preserves the exact selected curve, clock, metric, inputs and filter scope",()=>{
  globalThis.location=new URL("https://example.org/noahmp-mechanisms/");
  try{
    for(const view of ["heat","inspect"])for(const stat of ["peak","end","accumulated"])for(const metric of metrics){
      const mode=stat==="peak"?"step":"cumulative";
      const state=setup({...launch,hash:"#run-source?run=RUN4&runs=RUN6,RUN4,RUN3&soil=12&wet=85&storm=pulse&step=87&phase=soil&span=1&metric="+metric+"&mode="+mode});
      const {setting,index,phase,span,selected}=state;
      const url=shareUrl(setting,index,phase,span,"zh",selected,metric,mode);
      const filters={storms,wets,stat};
      assert.equal(withGrid(url,filters,"single"),url);
      const target=new URL(withGrid(url,filters,view));
      assert.equal(target.search,"?lang=zh");
      assert.equal(target.pathname,"/noahmp-mechanisms/");
      assert.deepEqual(readFilters(target.hash),{filters,view});
      assert.deepEqual(setup({...launch,hash:target.hash}),state);
      assert.equal(withGrid(target.href,filters,view),target.href);
    }
  }finally{delete globalThis.location;}
});

test("Bilingual CSV keeps paired results, empty unconfirmed values and verified zero differences distinct",()=>{
  const setting={run:"RUN4",storm:"heavy",soil:6,wet:85};
  const bytes=readFileSync(new URL("../src/column-runs/RUN4-6.bin",import.meta.url));
  const results=summarizeCase(setting,compareColumn(setting,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)));
  for(const metric of metrics)for(const stat of ["peak","end","accumulated"]){
    const cell=results[metric][stat];
    const pending=["waterTable","dynamicVic","unavailable","failed"];
    const rows=[{setting,cell,status:"ok"},...pending.map(status=>({setting,status})),
      {setting,cell:{...cell,index:0,source:0,teaching:0,delta:0},status:"ok"},
      {setting,status:"ok"},{setting,cell,status:"failed"}];
    for(const zh of [true,false]){
      const csv=heatCsv(rows,metric,stat,zh);
      assert.ok(csv.startsWith("\ufeff"));
      const [header,...data]=csv.slice(1).split("\r\n").map(line=>line.split(","));
      assert.equal(data.length,rows.length);
      assert.equal(header.length,new Set(header).size);
      assert.ok(data.every(row=>row.length===header.length));
      assert.deepEqual(data[0].slice(0,4),[version,revision,"RUN4","heavy"]);
      assert.deepEqual(data[0].slice(5,9),["120","2","7","6"]);
      assert.equal(+data[0][11],soils.find(s=>s.id===6).ks);
      assert.equal(data[0][12],"85");
      assert.deepEqual(data[0].slice(-4).map(Number),[(cell.index+1)*3,cell.teaching,cell.source,cell.delta]);
      assert.deepEqual(data.slice(1,5).map(r=>r[15]),pending);
      assert.ok(data[1][16].includes(zh?"待确认":"Unconfirmed"));
      for(const i of [1,2,3,4,6,7])assert.deepEqual(data[i].slice(-4),["","","",""]);
      assert.deepEqual(data[5].slice(-4),["3","0","0","0"]);
    }
  }
});

test("Hourly station labels are CSV escaped and the forcing period is distinguishable from wet hours",()=>{
  const rows=["zhengzhou-2021","pulse"].map(storm=>({setting:{run:"RUN5",storm,soil:6,wet:30},status:"unavailable"}));
  const [,station,pulse]=heatCsv(rows,"surface","end",false).split("\r\n");
  assert.match(station,/"Zhengzhou · Jul 20, 2021",624\.1,24,24,/);
  assert.match(pulse,/,90,2,8,/);
});

test("Every signed or categorical layer and the maximum cancellation step survive chart and detail sharing",()=>{
  const base="https://example.org/noahmp-mechanisms/?lang=en#run-source?run=RUN3&metric=total&phase=soil&step=45";
  for(const view of ["heat","inspect"])for(const layer of ["net","lead","partition","soil","drain","cancelled","ratio"]){
    const filters={storms,wets,stat:"cancel",layer};
    const url=withGrid(base,filters,view);
    const {hash}=new URL(url);
    assert.deepEqual(readFilters(hash),{filters,view});
    assert.equal(setup({...launch,hash}).index,44);
    assert.equal(setup({...launch,hash}).phase,"soil");
    assert.equal(withGrid(url,filters,view),url);
    assert.ok(!withGrid(url,{storms,wets,stat:"peak"},view).includes("layer="));
  }
  assert.deepEqual(readFilters("#run-source?view=heat&layer=bad").filters,{storms:events,wets:wetness,stat:"peak"});
});

test("Contribution CSV exports signed terms, percentage, ties, true zeros and empty non-applicable fields",()=>{
  const setting={run:"RUN3",storm:"demo",soil:6,wet:58};
  const amounts=(partition,overflow,subsurface)=>({
    partition,overflow,subsurface,surface:partition+overflow,infiltration:2-partition-overflow
  });
  const pairs=[{teaching:amounts(0,0,0),source:amounts(0,0,0)},
    {teaching:amounts(0,1,0),source:amounts(1,0,0)}];
  for(const metric of metrics){
    const cell=mostCancelled(setting,pairs,metric);
    cell.budget=budget(pairs,metric,cell.index,false);
    const zero={...cell,index:0,budget:budget(pairs,metric,0,false)};
    const rows=[{setting,cell,status:"ok"},{setting,cell:zero,status:"ok"},
      {setting,status:"waterTable"},{setting,cell,status:"failed"}];
    for(const zh of [true,false]){
      const [header,row,empty,pending,failed]=heatCsv(rows,metric,"cancel",zh).split("\r\n").map(l=>l.split(","));
      assert.equal(header.length,28);
      assert.equal(header[22],zh?"抵消率_pct":"cancellation_pct");
      assert.equal(row[14],zh?"单步抵消量最大时":"Largest step cancellation");
      assert.deepEqual(pending.slice(17),Array(11).fill(""));
      assert.deepEqual(failed.slice(17),Array(11).fill(""));
      assert.equal(empty[22],"");
      assert.equal(empty[23],"");
      if(metric==="subsurface"){
        assert.deepEqual(row.slice(17,24),["","","0","0","","",""]);
      }else{
        const sign=metric==="infiltration"?-1:1;
        assert.deepEqual(row.slice(17,24),[String(sign),String(-sign),metric==="total"?"0":"","2","1","100",
          zh?"初次产流、溢流":"Initial runoff / Overflow"]);
        assert.equal(row[24],"6");
        assert.equal(empty[21],"0");
      }
    }
  }
});
