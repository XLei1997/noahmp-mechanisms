import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {studies} from "../src/study-data.ts";
import {additions} from "../src/atlas-additions.ts";
import {zones,zoneCodes,climateTags,climates,targets,scales,processes,defaults,units,matches,makeSources,contextFor,parseFilters,supportHash} from "../src/support-engine.ts";
import {guides,chooseGuide} from "../src/support-guides.ts";
const data=path=>JSON.parse(readFileSync(new URL("../"+path,import.meta.url)));
const tags=Object.assign({},...["atlas","first","last"].map(f=>data("src/support-"+f+".json")));
const places=data("src/support-places.json");
const atlas=[...studies,...additions,...data("public/evaluations.json").records.map(r=>r.study)];
const geo=data("src/kg-data.json"),audit=data("src/audit.json"),all=makeSources(tags,atlas,audit,{},geo);
const lookup=new Map(all.map(r=>[r.id,r]));
const search=q=>all.filter(r=>matches(r,{...defaults(false),...q}));
test("reviewed metadata use documented classifications with bilingual place names",()=>{
  const ids=new Set([...atlas.map(s=>s.id),...audit.map(r=>"audit-"+r.n)]);
  assert.equal(Object.keys(tags).length,451);
  for(const [id,t] of Object.entries(tags)){
    assert(ids.has(id),id);
    assert.equal(t.length,8);
    assert(t[5]&&Object.hasOwn(scales,t[3]));
    for(const [i,dict] of [[1,places],[2,places],[4,climates],[5,targets],[6,processes]]){
      for(const k of t[i].split(",").filter(Boolean))assert(Object.hasOwn(dict,k),id+" "+k);
    }
    if(t[0])assert.match(t[0],/^[A-Z]{2}(,[A-Z]{2})*$/);
    assert(["compare","config","sensitivity","other"].includes(t[7]));
  }
  assert.equal(new Set(all.map(s=>s.doi.toLowerCase())).size,all.length);
  assert(!lookup.has("audit-277")&&!lookup.has("audit-310"));
  assert(lookup.get("audit-73").reused);
  assert.equal(units([lookup.get("audit-166"),lookup.get("audit-235")]),1);
});
test("every recommendation matches its cited sources, target and scope",()=>{
  for(const g of guides){
    for(const target of g.targets){
      const subset=search({...g.when,target});
      for(const id of g.ids)assert(subset.includes(lookup.get(id)),JSON.stringify([target,g.when,id]));
      assert(units(g.ids.map(id=>lookup.get(id)))>=2);
      assert(g.advice.every(Boolean)&&g.reason.every(Boolean));
    }
  }
  for(const f of [{country:"CN",scale:"national",target:"runoff"},{basin:"雅鲁藏布江"},{country:"CN",admin:"新疆",target:"snow"},{country:"US",target:"et"},{target:"energy",process:"RAD"},{target:"snow",process:"SFR"},{climate:"arid"}]){
    const q={...defaults(false),...f},hits=search(f);
    const g=chooseGuide(hits,q,true);
    assert(g,JSON.stringify(f));
    assert(!chooseGuide([hits[0]],q,false));
    assert.equal(contextFor(all,q,hits).length,0);
    assert.deepEqual(parseFilters(supportHash(q,true),true),q);
  }
});
test("national scope, names, climate and fallback records stay separate",()=>{
  const china=search({country:"CN",target:"runoff"});
  const national=search({country:"CN",scale:"national",target:"runoff"});
  assert(china.length>national.length&&national.length>=2);
  assert(!national.some(r=>r.id==="lei-2025"));
  assert(!search({admin:"新疆",target:"snow"}).some(r=>r.id==="hamitouche-2025"));
  assert(search({place:"雅江"}).some(r=>r.id==="lei-2025"));
  const f={...defaults(false),country:"CN",admin:"新疆",climate:"alpine",target:"soil"};
  assert.equal(search(f).length,0);
  assert(!chooseGuide([],f,false));
  assert(contextFor(all,f,[]).every(r=>r.target.includes("soil")&&!matches(r,f)));
  for(const r of all.filter(x=>!x.climate.length))assert(!matches(r,{...defaults(false),target:r.target[0],climate:"arid"}));
});
test("paper labels and geographic estimates remain separate and exhaustive",()=>{
  const hits=origin=>search({target:"all",origin});
  assert.equal(hits("").length,432);
  assert.equal(hits("paper").length,65);
  assert.equal(hits("geo").length,157);
  assert.equal(hits("new").length,134);
  assert.equal(hits("both").length,23);
  assert.equal(hits("pending").length,233);
  assert.equal(hits("multi").length,29);
  for(const r of all){
    assert.equal(r.origin.includes("paper"),r.climate.length>0);
    assert.equal(r.origin.includes("geo"),!!geo[r.id]);
    assert.equal(r.origin.includes("pending"),!r.climate.length&&!geo[r.id]);
  }
  assert.deepEqual(climateTags("",{kind:"site",points:[[1,2,null]]}),{origin:["pending"],kg:[]});
  assert.equal(geo["audit-324"].points[0][2],"Cwb");
  assert(lookup.get("audit-324").admin.includes("云南"));
});
test("each footprint preserves all intersecting types, area closure and point semantics",()=>{
  for(const [id,a] of Object.entries(geo)){
    assert(tags[id],id);
    const types=zoneCodes(a);
    assert(types.length>0&&types.every(k=>Object.hasOwn(zones,k)),id);
    if(a.kind==="site"){
      assert(a.points?.length&&!a.areas&&!a.total&&!a.valid,id);
      assert(a.points.every(([x,y])=>Math.abs(x)<=180&&Math.abs(y)<=90),id);
      continue;
    }
    assert(!a.points&&a.total>=a.valid&&a.valid>0,id);
    const areas=Object.values(a.areas);
    assert(areas.every(n=>n>0));
    assert(Math.abs(areas.reduce((x,y)=>x+y)-a.valid)<0.0002,id);
  }
  const nu=geo["lei-2025"];
  assert.deepEqual(nu,geo["yang-yarlung-2024"]);
  assert.equal(zoneCodes(nu).length,7);
  assert(nu.total>200000&&nu.total<210000&&nu.areas.ET/nu.valid>.77&&nu.areas.ET/nu.valid<.79);
  assert(geo["wang-cuntan-2025"].total<geo["audit-321"].total);
  assert(geo["liu-xijiang-2023"].total<geo["qiu-pearl-2026"].total);
});
test("overlays can narrow either view without creating climate-specific advice",()=>{
  for(const sensitivity of [true,false]){
    for(const kg of ["BWk","E","ET","Dwb"]){
      const f={...defaults(sensitivity),target:"flow",basin:"雅鲁藏布江",kg,origin:"multi"};
      assert.deepEqual(parseFilters(supportHash(f,sensitivity),sensitivity),f);
      const rows=search(f);
      assert.equal(rows.length,2);
      assert(!chooseGuide(rows,f,sensitivity));
      assert(!rows.some(r=>matches(r,{...f,origin:"paper"})));
    }
  }
  assert(!search({origin:"pending",target:"all",kg:"C"}).length);
  assert(!search({origin:"context",target:"all"}).some(s=>s.origin.includes("multi")));
});
