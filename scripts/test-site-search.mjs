// Node 24. Match Vite's extensionless source imports for this isolated test.
import { registerHooks } from "node:module";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import test from "node:test";

registerHooks({
  resolve(specifier,context,next) {
    if(specifier.startsWith("./")&&!/\.\w+$/.test(specifier))return next(specifier+".ts",context);
    return next(specifier,context);
  },
  load(url,context,next) {
    if(url.endsWith(".json"))return next(url,{...context,importAttributes:{type:"json"}});
    return next(url,context);
  },
});
const { searchSite }=await import("../src/site-search.ts");
const { readExperimentHash }=await import("../src/run-experiment.ts");
const { catalogOptions }=await import("../src/catalog-options.ts");
const { catalogCore }=await import("../src/catalog-core.ts");
const { observedEvents }=await import("../src/observed-events.ts");
const { localizeProcess }=await import("../src/catalog-zh.ts");
const { refreshIndex, studies }=await import("../src/atlas-data.ts");
const { lessons }=await import("../src/lessons.ts");
const first=(q,lang="zh")=>searchSite(q,lang)[0]?.href;

test("plain-language and technical lookups lead to practical destinations",()=>{
  for(const [query,destination] of [
    ["径流","lesson=runoff#process-lab"],["入渗","lesson=runoff#process-lab"],
    ["水量平衡","#run-results"],["Water balance","#run-results"],
    ["下载 CSV","#run-results"],["导出 PDF","#run-cross-events"],
    ["蒸散发","process=evapotranspiration-budget#selected-process"],["ET","process=evapotranspiration-budget#selected-process"],
    ["积雪","process=cover#process-lab"],["PTP","process=ptp#process-lab"],
    ["SFR 2","process=sfr#selected-process"],["RAD","process=rad#process-lab"],
    ["OptRunoffSurface","process=run#selected-process"],["完整 Noah-MP 模拟","#features"],
    ["最新文献","#study-updates"],["sources","#references"],
    ["雅江","#study-map-lei-2025"],["Yarlung Tsangpo","#study-map-lei-2025"],
  ])for(const lang of ["zh","en"]){
    assert.ok(first(query,lang)?.endsWith(destination),query+" → "+first(query,lang));
    assert.ok(first(query,lang).startsWith("./?lang="+lang));
  }
  assert.match(searchSite("ALBEDO3","zh")[0].description,/仅提供原理/);
  assert.match(searchSite("SFR 2","en")[0].description,/SFR2/);
  for(const input of ["","  ","RUN99","雅江洪峰","雅江 地下水","Yarlung Tsangpo winds","irrelevantxyz"]){
    assert.deepEqual(searchSite(input,"zh"),[],input);
  }
});

test("all lessons, both languages of the process catalog, switches and events are linked",()=>{
  for(const [lesson,item] of Object.entries(lessons)){
    assert.ok(searchSite(item.heading[0],"zh").some(x=>x.href.endsWith("&lesson="+lesson+"#"+item.hash)));
  }
  for(const p of [...catalogOptions,...catalogCore]){
    for(const value of [p.title,p.flag,localizeProcess(p,"zh").title].filter(Boolean)){
      assert.ok(searchSite(value,"en").some(x=>x.href.endsWith("&process="+p.id+"#selected-process")),value);
    }
  }
  for(const e of observedEvents)assert.ok(searchSite(e.id,"zh").some(x=>x.href.endsWith("&event="+e.id+"#process-lab")),e.id);
});

test("specific RUN codes and names restore the requested comparison",()=>{
  for(const [q,b,c] of [["RUN 8","RUN8","RUN3"],["VIC","RUN6","RUN3"],["新安江","RUN7","RUN3"],["RUN3 与 RUN6","RUN3","RUN6"],["RUN8 vs RUN4","RUN8","RUN4"]]){
    const link=new URL(first(q),"file:///");
    const {experiment}=readExperimentHash(link.hash);
    assert.equal(experiment?.baseline,b,q);
    assert.deepEqual(experiment?.comparisons,[c],q);
    assert.equal(experiment?.forcing,null);
  }
});

test("after the local feed refresh, every DOI opens the corresponding paper",async t=>{
  const feed=JSON.parse(await readFile(new URL("../public/evaluations.json",import.meta.url),"utf8"));
  t.mock.method(globalThis,"fetch",async()=>({ok:true,json:async()=>feed}));
  const original=studies.length;
  searchSite("snow","en");
  await refreshIndex();
  assert.equal(studies.length,original+feed.records.length);
  for(const study of studies){
    assert.ok(first("https://doi.org/"+study.doi,"en")?.endsWith("#study-"+study.id),study.doi);
  }
  assert.ok(first("亚马孙蒸散发")?.endsWith("#study-map-bieri-2025"));
});
