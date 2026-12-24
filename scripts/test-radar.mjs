import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import {csvText,splitIndex,matchItem,topics} from "../src/radar-data.ts";
import {studies} from "../src/study-data.ts";
import {additions,additionRegions} from "../src/atlas-additions.ts";
import {goals} from "../src/atlas-search.ts";
import {topics as supported} from "../src/validate-evaluations.ts";
const json=file=>JSON.parse(readFileSync(new URL("../"+file,import.meta.url),"utf8"));
const index=json("public/radar/index.json");
const works=index.parts.flatMap(f=>json("public/radar/"+f));
const regions={...json("src/atlas-regions.json"),...additionRegions};
const records=[...[...studies,...additions].map(study=>({study,area:regions[study.id]})),...json("public/evaluations.json").records];
const [evaluated,named,cited]=splitIndex(records,works);
test("DOI union is lossless, mutually exclusive, and always favors reviewed entries",()=>{
  assert.deepEqual(Object.keys(topics).sort(),[...supported].sort());
  assert.deepEqual(Object.keys(goals).sort(),[...supported].sort());
  assert.equal(works.length,index.count);
  assert.equal(new Set(works.map(w=>w[0].toLowerCase())).size,index.count);
  const union=new Set([...records.map(r=>r.study.doi.toLowerCase()),...works.map(w=>w[0].toLowerCase())]);
  const entries=[...evaluated,...named,...cited];
  assert.equal(entries.length,union.size);
  assert.deepEqual(new Set(entries.map(w=>w.doi.toLowerCase())),union);
  assert.equal(evaluated.length,records.length);
  assert(named.length&&named.every(w=>!w.record&&(w.mask&12)));
  assert(cited.length&&cited.every(w=>!w.record&&(w.mask&3)&&!(w.mask&12)));
  assert(!cited.some(w=>matchItem(w,"","","runoff","")));
});
test("filters combine place, target, year and original paper details",()=>{
  const ids=(...q)=>evaluated.filter(w=>matchItem(w,...q)).map(w=>w.record.study.id);
  assert(ids("0.1° KGE","2025","runoff","中国").includes("qian-soil-china-2025"));
  assert.deepEqual(ids("NSE","2023","flow","开都河"),["yu-kaidu-2023"]);
  assert.deepEqual(ids("GRACE","","tws","非洲"),["li-africa-tws-2026"]);
  assert.deepEqual(ids("","2012","flow","开都河"),[]);
  assert(named.some(w=>matchItem(w,"积雪","","","")));
});
test("CSV quotes punctuation and prevents cells being interpreted as formulas",()=>{
  assert.equal(csvText([['A, B','"1"','=X','待确认']]),'\ufeff"A, B","""1""","\'=X","待确认"');
});
const audit=json("src/audit.json");
test("usage review preserves 346 stable links and separates unresolved options from tested settings",()=>{
  assert.equal(audit.length,346);
  const reviewed=new Set(audit.map(r=>r.doi.toLowerCase()));
  assert.equal(reviewed.size,audit.length);
  const indexed=new Set([...named,...evaluated].map(r=>r.doi.toLowerCase()));
  for(const [i,r] of audit.entries()){
    assert.equal(r.n,i+1);
    assert(indexed.has(r.doi.toLowerCase()),r.doi);
    assert.match(r.kind,/^(run|product|other|unclear)$/);
    assert.match(r.level,/^(abstract|full|title)$/);
    assert(r.title&&r.author&&r.year&&r.locator&&new URL(r.source).protocol==="https:");
    assert(!("abstract" in r));
    assert.equal(r.lon===null,r.lat===null);
    if(r.lon!==null){
      assert(r.region.every(Boolean));
      assert(Number.isFinite(r.lon)&&Math.abs(r.lon)<=180&&Number.isFinite(r.lat)&&Math.abs(r.lat)<=90);
    }
    assert(r.finding.every(Boolean)&&r.metric.every(Boolean));
    if(r.level==="title")assert.equal(r.kind,"unclear");
    for(const [k,[role,value]] of Object.entries(r.options)){
      assert(["RUN","RAD","PTP","SFR"].includes(k));
      assert(["c","f","l"].includes(role));
      assert(value===null||typeof value==="string"&&value.length>0);
      assert(r.scheme.every(Boolean));
    }
  }
  assert.equal(audit[159].options.RUN[0],"l");
  assert.equal(audit[165].options.RAD[0],"c");
  assert.equal(audit[303].options.RAD[1],"2 3D canopy");
  assert.equal(audit[307].kind,"product");
  assert.deepEqual(audit[276].options,{});
});
