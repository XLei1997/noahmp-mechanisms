import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compareColumn,events,soils,wetness} from "../src/column-data.ts";
import {heatCsv,readFilters,withGrid} from "../src/column-heat-tools.ts";
import {summarizeCase} from "../src/column-matrix.ts";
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
