import {atlasHash,readAtlasHash} from "../src/atlas-link.ts";
import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {registerHooks} from "node:module";
import {searchAtlas} from "../src/atlas-search.ts";

// Load the same aliases as the browser, including disambiguation and the weekly feed.
registerHooks({
  resolve(s,c,next){return next(s.startsWith("./")&&!/\.\w+$/.test(s)?s+".ts":s,c);},
  load(url,c,next){return next(url,url.endsWith(".json")?{...c,importAttributes:{type:"json"}}:c);},
});
const {studies,areas}=await import("../src/atlas-data.ts");
const feed=JSON.parse(readFileSync(new URL("../public/evaluations.json",import.meta.url),"utf8"));
for(const {study,area} of feed.records){studies.push(study);areas[study.id]=area;}
const search=(q,target="")=>searchAtlas(studies,areas,q,target);
const ids=(q,target)=>search(q,target).hits.map(s=>s.id);
const has=(q,id)=>assert.ok(ids(q).includes(id),q+" → "+id);

test("regional questions recognize names, natural wording and bilingual variants",()=>{
  for(const q of ["雅鲁藏布江流域适合用什么参数化方案组合模拟径流？","雅 江 流 域 径 流",
    "Which runoff schemes should I use in the Yarlung Tsang Po River Basin?","Upper Brahmaputra runoff"]){
    has(q,"lei-2025");
    has(q,"yang-yarlung-2024");
  }
  has("青藏高原 积雪","hu-tp-2023");
  for(const q of ["QTP runoff","Qinghai–Tibetan Plateau runoff","中国青藏高原地区河川径流"])has(q,"li-2024");
  has("美国西部哪个参数化方案组适合模拟洪峰？","su-2025");
  has("Floods in the Western U.S.","su-2025");
  has("中国黄河径流","nmh-yellow-2025");
  has("US runoff in the Mississippi Basin","cai-mississippi-2014");
  has("非洲陆地水储量","li-africa-tws-2026");
  has("珠江洪水","qiu-pearl-2026");
  has("中国0.1°径流","qian-soil-china-2025");
  has("中国 地下水补给","li-2026");
  has("我想在中国进行地下水模拟，选择什么参数化方案比较好？","li-2026");
  has("US low flows","wang-2026");
  assert.deepEqual(ids("青藏高原玛曲土壤水分"),["liu-maqu-2026"]);
  assert.deepEqual(ids("美国西部加州积雪"),["gupta-california-2026"]);
  assert.deepEqual(ids("雅江拉孜径流"),["yang-yarlung-2024"]);
});

test("topic, process and scheme-only searches keep every requested constraint",()=>{
  has("蒸散发相关研究","bieri-2025");
  has("地表径流","lei-2025");
  has("雅江降雨径流","lei-2025");
  has("low-flow","wang-2026");
  has("降水相态","shi-phase-2026");
  has("rain-snow partitioning","shi-phase-2026");
  has("SFR","donaire-2025");
  has("RUN 4 + PTP 2","lei-2025");
  assert.deepEqual(ids("中国雅鲁藏布江流域 ＲＵＮ４ + ＰＴＰ ３"),["yang-yarlung-2024"]);
  assert.deepEqual(ids("雅江 RUN:4，PTP=2 RAD-3"),["lei-2025"]);
  assert.deepEqual(ids("雅江 RUN4PTP3"),["yang-yarlung-2024"]);
  assert.deepEqual(ids("雅江 OptRunoffSurface=4 OptRainSnowPartition=2"),["lei-2025"]);
  assert.deepEqual(ids("雅江径流","flood"),[]);
  assert.deepEqual(ids(""),studies.map(s=>s.id));
  assert.ok(ids("","snow").every(id=>areas[id].topics.includes("snow")));
});

test("unsupported variables, locations and switches never broaden to nearby results",()=>{
  for(const q of ["在美国西部模拟低流量","low flows in the Western US","雅江流量峰值","雅江气温","雅江 VIC",
    "雅江降雨","雅江 RUN99","雅江 RUN4PTP9","中国汉江径流","中国上海径流","中国汉江","美国西部长江径流",
    "US runoff in the Kuskokwim Basin","Amazon wind speed","东南亚径流","珠江洪峰","未知流域的蒸散发","Sahara runoff","unknownxyz"]){
    assert.deepEqual(ids(q),[],q);
  }
  assert.equal(search("在美国西部模拟低流量").place,true);
  assert.equal(search("雅江流量峰值").goal,"flood");
  assert.equal(search("中国汉江径流").place,false);
});

test("bibliographic lookups use the paper, not inferred keywords in a title",()=>{
  for(const s of studies){
    for(const q of [s.title,"https://doi.org/"+s.doi,"DOI: "+s.doi.toUpperCase()]){
      assert.deepEqual(ids(q),[s.id],q);
    }
    has(s.cite+" ("+s.year+")",s.id);
  }
  assert.deepEqual(ids("Lei 2025"),["lei-2025"]);
  has("Wang et al.","wang-2026");
  assert.deepEqual(ids("Lei 2025","flood"),[]);
});

test("atlas fragments restore selections, goals and unanswered questions",()=>{
  const question="雅江 / RUN3 + ET? #径流 & β";
  assert.deepEqual(readAtlasHash(atlasHash("lei-2025",question,"runoff")),{id:"lei-2025",question,target:"runoff"});
  assert.deepEqual(readAtlasHash(atlasHash("","雅江洪峰")),{id:"",question:"雅江洪峰",target:""});
  assert.equal(readAtlasHash("#study-map").id,"lei-2025");
  assert.equal(readAtlasHash("#study-map-li-2026").id,"li-2026");
});
