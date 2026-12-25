import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import katex from "katex";
import {catalogCore} from "../src/catalog-core.ts";
import {catalogOptions} from "../src/catalog-options.ts";
import {formulas,schaakeStep} from "../src/formulas.ts";
import {upstreamFile,revision} from "../src/model-baseline.ts";

const entries=[...catalogCore,...catalogOptions];
test("Every process has a bilingual, typeset and source-linked explanation",()=>{
  assert.deepEqual(Object.keys(formulas).sort(),entries.map(e=>e.id).sort());
  assert.equal(revision,"17751dcd7a2442a3c57138f530f523daf08dc1c5","Review the formulas and source lines for a new model revision");
  for(const e of entries){
    const f=formulas[e.id];
    if(f.variants||e.demo){
      assert.deepEqual(Object.keys(f.variants??{}).sort(),e.options.map(o=>o.value).sort(),e.id);
    }
    for(const item of [f,...Object.values(f.variants??{})]){
      assert(["model","principle","switch"].includes(item.kind));
      for(const pair of [item.explanation,item.symbols]){
        assert.match(pair[0],/[a-zA-Z]/,e.id);
        assert.match(pair[1],/\p{Script=Han}/u,e.id);
      }
      const out=katex.renderToString(item.tex,{displayMode:true,strict:"error",trust:false,throwOnError:true});
      assert(out.includes("<math")&&out.includes("katex-html"),e.id);
      const m=/^((?:src|drivers\/(?:hrldas|wrf))\/\w+\.F90)#L(\d+)-L(\d+)$/.exec(item.source);
      assert(m&&+m[2]>0&&+m[3]>=+m[2],item.source);
      assert.equal(upstreamFile(item.source),"https://github.com/NCAR/noahmp/blob/"+revision+"/"+item.source);
      if(process.env.NOAHMP_ROOT){
        const lines=readFileSync(join(process.env.NOAHMP_ROOT,m[1]),"utf8").split(/\r?\n/);
        assert(lines.length>=+m[3],item.source);
        assert(lines.slice(+m[2]-1,+m[3]).some(line=>line.split("!")[0].trim()),item.source);
      }
    }
  }
});
test("Shared bottom drainage and option-specific surface runoff retain separate equations",()=>{
  const surface=formulas.run.variants,base=formulas["subsurface-runoff"].variants;
  for(const id of [6,7,8])assert.equal(base[id].tex,base[3].tex);
  assert.equal(new Set(Object.values(surface).map(item=>item.source)).size,8);
  assert.match(surface[3].source,/FreeDrain/);
  assert.match(surface[6].source,/SurfaceVic/);
  assert.match(surface[8].source,/DynamicVic/);
  assert.notEqual(surface[1].explanation[1],surface[2].explanation[1]);
});
test("Schaake teaching step closes the water budget at both slider endpoints and throughout",()=>{
  assert.deepEqual(schaakeStep(20,30),{infiltration:12,runoff:8});
  for(let w=0;w<=60;w++){
    let previous=w;
    for(let d=0;d<=90;d++){
      const {infiltration,runoff}=schaakeStep(w,d);
      assert(infiltration>=0&&runoff>=0&&runoff<=previous);
      assert(Math.abs(infiltration+runoff-w)<1e-10);
      previous=runoff;
    }
  }
});
