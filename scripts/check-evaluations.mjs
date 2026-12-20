import {searchAtlas} from '../src/atlas-search.ts';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateFeed} from '../src/validate-evaluations.ts';
import {studies} from '../src/study-data.ts';
import {additions,additionRegions} from '../src/atlas-additions.ts';
import {catalogCore} from '../src/catalog-core.ts';
import {catalogOptions} from '../src/catalog-options.ts';
const json=async path=>JSON.parse(await readFile(new URL(path,import.meta.url),'utf8'));
const feed=await json('../public/evaluations.json');
const areas={...await json('../src/atlas-regions.json'),...additionRegions};
const bundled=[...studies,...additions].map(study=>({study,area:areas[study.id],added:feed.checked}));
const data=validateFeed({checked:feed.checked,records:[...bundled,...feed.records]},[],[...catalogOptions,...catalogCore]);
const allStudies=data.records.map(r=>r.study);
const locations=Object.fromEntries(data.records.map(r=>[r.study.id,r.area]));
for(const [query,id] of [["雅江径流","lei-2025"],["拉孜","yang-yarlung-2024"],["Floods in the western US","su-2025"],["亚马孙蒸散发","bieri-2025"]]){
  assert(searchAtlas(allStudies,locations,query,"").hits.some(s=>s.id===id),query);
}
assert.equal(searchAtlas(allStudies,locations,"雅江洪峰","").hits.some(s=>s.id==="lei-2025"),false);
assert.equal(searchAtlas(allStudies,locations,"雅江 RUN99","").hits.length,0);
assert.throws(()=>validateFeed({...feed,records:[data.records[0],data.records[0]]},[],[...catalogOptions,...catalogCore]));
console.log(data.checked,data.records.length,'unique published records,',data.records.filter(r=>r.area.lat!=null).length,'geolocated,',data.records.filter(r=>r.area.candidate).length,'with scoped candidates');
