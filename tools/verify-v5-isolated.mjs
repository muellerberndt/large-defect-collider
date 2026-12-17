import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {hits,unpack,viewRow} from '../docs/LSS/v5-isolated.js';
import {pin,job} from '../docs/LSS/v5-world-model.js';
const base=new URL('../docs/LSS/data/reciprocal_seam_v5/world/',import.meta.url);
const read=f=>readFileSync(new URL(f,base));
const sky=JSON.parse(read('sky.json')),study=JSON.parse(read('fields/results.json'));
assert.equal(study.manifest,pin);
assert.equal(study.campaign,job);
assert.equal(study.coverage.all,sky.total);
let total=0;
for(const group of study.response){
  const bytes=read('fields/'+group.csv);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),group.sha256);
  const a=unpack(gunzipSync(bytes).toString(),group);
  assert.equal(a.length,group.confirmed*8);
  assert.equal(group.interrupted+group.confirmed,group.matchingEnds);
  for(let i=0;i<a.length;i+=8){
    if(i>0)assert(a[i]>=a[i-8]);
    assert.equal(a[i+2]-a[i+3],a[i+4]-a[i+5]);
    if(i%128===0)assert.equal(viewRow(a,i,sky,0).first,a[i]);
  }
  if(group.thirds===1){
    for(let c=0;c<4;c++)assert.deepEqual(hits(a,c,[4,4,4,2]),[0]);
    assert.deepEqual(sky.panel.map((_,who)=>viewRow(a,0,sky,who).first),[4,5,5,3,3728,3727,3729]);
  }
  total+=group.confirmed;
}
assert.equal(total,896813);
console.log('v5 · all '+total+' sustained field bins and four-chart example checked');
