import {readFileSync} from "node:fs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {areasByStudy,layersFor,unionBounds} from "../src/map-areas.ts";
import {studies} from "../src/study-data.ts";
import {additions} from "../src/atlas-additions.ts";

const json=path=>JSON.parse(readFileSync(new URL("../public/"+path+".json",import.meta.url),"utf8"));
const data=key=>json("map/"+key);
const ids=new Set([...studies,...additions,...json("evaluations").records.map(x=>x.study)].map(s=>s.id));

test("curated areas reference published studies and valid geographic paths",()=>{
  // Later weekly entries can use the unknown-area fallback until individually checked.
  for(const [id,a] of Object.entries(areasByStudy)){
    assert(ids.has(id),id);
    assert(a.note.length===2&&a.note.every(s=>s.trim().length),id);
    const files=a.file?data(a.file):{};
    const shapes=a.shape?[a.shape]:(a.keys??[]).map(k=>files[k]);
    assert.equal(shapes.length>0,!(["site","unknown"].includes(a.kind)),id);
    for(const poly of shapes){
      assert.match(poly.d,/^M[-.0-9MLHVZ ,]+Z$/,id);
      const [w,s,e,n]=poly.bbox;
      assert(w>=-180&&w<e&&e<=180&&s>=-90&&s<n&&n<=90,id);
    }
    for(const line of [...(a.interior??[]),...(a.rivers?[a.rivers]:[])])
      assert.match(files[line].d,/^M[-.0-9MLHVZ ,]+$/,line);
    if(!shapes.length)assert.equal(unionBounds(shapes),undefined);
  }
});
test("basin reference layers and labels remain distinct for shared markers",()=>{
  const asia=data("asia"),us=data("us-basins");
  assert.equal(areasByStudy["lei-2025"].keys[0],"nuxia");
  assert.deepEqual(areasByStudy["yang-yarlung-2024"].interior,["lazi","nugesha","yangcun"]);
  const b=["lazi","nugesha","yangcun","nuxia"].map(k=>asia[k].bbox);
  for(let i=1;i<b.length;i++)assert(b[i][2]>b[i-1][2]);
  assert.equal(us.mopex.d.match(/Z/g).length,12);
  const [w,s,e,n]=unionBounds([us.sacramento,us.sanJoaquin]);
  assert(w< -123&&s<37&&e> -119&&n>42);
  assert.equal(areasByStudy["shi-phase-2026"].kind,"context");
  assert.equal(areasByStudy["cuntz-2016"].kind,"basin");
  assert.equal(areasByStudy["liu-maqu-2026"].kind,"site");
});
test("tile selection covers each hemisphere, the equator and antimeridian",()=>{
  const world=[-180,-90,180,90];
  assert.deepEqual(layersFor(world,1),["overview"]);
  assert.deepEqual(layersFor([82,27,96,32],22),["ne-4-1","ne-4-2"]);
  const all=layersFor(world,4);
  assert.equal(all.length,18);
  for(const f of [...all,"overview"]){
    const tile=data(f);
    for(const [layer,value] of Object.entries(tile)){
      if(layer==="labels"){
        for(const [kind,x,y,span,en,zh] of value){
          assert(["water","states"].includes(kind)&&Math.abs(x)<=180&&Math.abs(y)<=90&&span>0&&en&&zh);
        }
      }else assert.match(value,/^M[-0-9MlZ ]+$/,f+" / "+layer);
    }
  }
  for(const k of ["borders","states","rivers","lakes"])assert(data("overview")[k]);
});

test("China uses the supplied national line at both scales and keeps offshore strokes open",()=>{
  const region=data("regions");
  const [w,s,e,n]=region.CHN.bbox;
  assert(w>73&&w<74&&s>3&&s<3.5&&e>135&&e<136&&n>53&&n<54);
  assert.equal(region.cnOffshore.d.match(/M/g).length,10);
  assert(!region.cnOffshore.d.includes("Z"));
  assert.equal(data("overview").cnOffshore.match(/M/g).length,10);
  for(const tile of ["overview","ne-4-1","ne-4-2","ne-5-1","ne-5-2"])assert(data(tile).cnBoundary);
  assert(data("ne-4-1").cnIslands);
});
