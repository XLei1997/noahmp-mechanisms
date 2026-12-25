import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compareColumn, rates} from "../src/column-data.ts";
import {columnCsv, metrics, setup, shareUrl} from "../src/column-tools.ts";

const launch={hash:"#run-source",initialRun:"RUN3",initialWet:58,initialEvent:"demo"};
const open=(query)=>setup({...launch,hash:"#run-source?"+query});

test("Defaults, lab choices and legacy one-scheme links",()=>{
  assert.deepEqual(setup(launch).selected,["RUN3","RUN4","RUN6"]);
  assert.deepEqual(setup({...launch,initialRun:"RUN5"}).selected,["RUN5","RUN3","RUN4"]);
  assert.deepEqual(setup({...launch,initialSelection:["RUN1","RUN3","RUN8"]}).selected,["RUN3","RUN1","RUN8"]);
  assert.deepEqual(open("run=RUN4&soil=6&wet=85&storm=heavy&step=10&phase=soil&span=0"),{
    setting:{run:"RUN4",soil:6,wet:85,storm:"heavy"},index:9,phase:"soil",span:0,
    selected:["RUN4"],metric:"infiltration",mode:"step"
  });
  assert.equal(open("run=RUN6&phase=drain").metric,"subsurface");
  assert.deepEqual(open("run=RUN5").selected,["RUN5"]);
  const invalid=open("run=RUN1&runs=RUN8,foo,RUN8,RUN5&step=99999&mode=foo&metric=bogus");
  assert.deepEqual(invalid.selected,["RUN8","RUN5"]);
  assert.equal(invalid.setting.run,"RUN8");
  assert.equal(invalid.index,0);
  assert.equal(invalid.mode,"step");
  assert.equal(invalid.metric,"surface");
});

test("Sharing preserves ordered choices, active scheme, forcing, clock and chart settings",()=>{
  globalThis.location=new URL("https://example.org/noahmp-mechanisms/?discard=1#run-source");
  try {
    for(const metric of metrics)for(const mode of ["step","cumulative"]){
      const state=open("run=RUN6&runs=RUN1,RUN6,RUN4&soil=3&wet=75&storm=pulse&step=38&phase=drain&span=2&metric="+metric+"&mode="+mode);
      const {setting,index,phase,span,selected}=state;
      const url=new URL(shareUrl(setting,index,phase,span,"zh",selected,metric,mode));
      assert.equal(url.search,"?lang=zh");
      assert.equal(url.pathname,"/noahmp-mechanisms/");
      assert.deepEqual(setup({...launch,hash:url.hash,initialSelection:["RUN3","RUN8"]}),state);
    }
  }finally{delete globalThis.location;}
});

test("Paired CSV retains all real steps and resets cumulative values for each scheme",()=>{
  const {setting}=setup(launch);
  const entries=["RUN3","RUN4"].map(run=>{
    const file=readFileSync(new URL("../src/column-runs/"+run+"-6.bin",import.meta.url));
    const buf=file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength);
    return {run,pairs:compareColumn({...setting,run},buf)};
  });
  const [header,...rows]=columnCsv(entries,setting,false).trim().split("\r\n").map(r=>r.split(","));
  assert.equal(rows.length,2*rates(setting.storm).length);
  assert.equal(header.length,new Set(header).size);
  let i=0;
  for(const {run,pairs} of entries){
    let ss=0,ts=0;
    for(const {source:n,teaching:t} of pairs){
      const row=rows[i++];
      assert.equal(row.length,header.length);
      assert.equal(row[header.indexOf("scheme")],run);
      const field=key=>Number(row[header.indexOf(key)]);
      ss+=n.surface+n.subsurface;
      ts+=t.surface+t.subsurface;
      assert.equal(field("source_infiltration_mm"),n.infiltration);
      assert.equal(field("source_minus_teaching_surface_mm"),n.surface-t.surface);
      assert.equal(field("source_minus_teaching_total_mm"),(n.surface+n.subsurface)-(t.surface+t.subsurface));
      assert.equal(field("source_cumulative_total_mm"),ss);
      assert.equal(field("source_minus_teaching_cumulative_total_mm"),ss-ts);
    }
  }
  const zh=columnCsv(entries,setting,true).trim().split("\r\n");
  assert.ok(zh[0].includes("源码减教学_累计净入渗_mm"));
  assert.deepEqual(zh.slice(1),rows.map(row=>row.join(",")));
});
