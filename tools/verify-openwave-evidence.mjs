// Recompute both executable row controls, check each displayed source field and
// verify that corruption anywhere in the shared release is refused.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {openWaveStudies,runOpenWaveStudy} from '../docs/LSS/openwave-row-evidence.js';
import {packetDigest} from '../docs/LSS/openwave-row-index.js';

const base=new URL('../docs/LSS/data/',import.meta.url);
const raw=await readFile(new URL('openwave-evidence/records.json',base));
const fullEndpoint=await readFile(new URL('openwave-evidence/row-12-source.json',base));
const packet=JSON.parse(raw);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
assert.equal(sha(raw),packetDigest);
assert.equal(sha(fullEndpoint),packet.records[12].sha256);
assert.equal(packet.release,'20261203-electric-seams-v1');
assert.equal(Object.hasOwn(JSON.parse(fullEndpoint),'archived_held_pair'),false);
assert.notEqual(packet.records[12].upstream_sha256,packet.records[12].sha256);
const kernel=(await WebAssembly.instantiate(await readFile(new URL('../docs/LSS/engine/lss.wasm',import.meta.url)))).instance.exports;
const expected=Array.from({length:31},(_,n)=>n+1).filter(n=>n!==9&&n!==30);
assert.deepEqual(openWaveStudies.map(s=>s.id),expected.map(n=>'row-'+n));
let fetches=0;
globalThis.fetch=async url=>{
  ++fetches;
  if(url.pathname.endsWith('/corrupt/openwave-evidence/records.json'))return new Response(Buffer.concat([raw,Buffer.from(' ')]));
  assert.equal(url.href,new URL('openwave-evidence/records.json',base).href);
  return new Response(raw);
};
const results=await Promise.all(openWaveStudies.map(async spec=>{
  assert.ok(spec.receiptURL&&spec.scope&&spec.title);
  const run=await spec.load();
  return run(kernel,{base});
}));
assert.equal(fetches,1);
for(const [i,stages] of results.entries()){
  const row=expected[i],rec=packet.records[row];
  assert.ok(stages.length >= ([4,12].includes(row)?3:2));
  assert.ok(['Electric-seam measurement','Supporting comparison','Open measurement'].includes(rec.standing));
  if(rec.standing==='Open measurement'){
    assert.deepEqual(rec.readings,[]);
    assert.equal(stages[1].rows[0][1],'Unmeasured on the registered electric preparation');
  }else{
    assert.ok(rec.readings.length>0);
    assert.deepEqual(stages[1].rows.map(r=>r[0]),rec.readings.map(r=>r.label));
  }
  assert.ok(!JSON.stringify(stages).includes('original preparation'));
  assert.ok(stages.every(s=>s.title&&s.description&&s.rows.every(([k,v])=>k&&typeof v==='string'&&v.length)));
}
await assert.rejects(runOpenWaveStudy(1,kernel,{base:new URL('corrupt/',base)}),/differ from the release digest/);
console.log('Verified '+results.length+' row records, '+results.reduce((sum,r)=>sum+r.length,0)+' stages, both live controls, and byte-corruption rejection.');
