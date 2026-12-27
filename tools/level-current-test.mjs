import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {decodeInputs} from '../docs/kernel/level-indexed/experiments.js';
import {current,verifyCurrent} from './level-current.mjs';

// No research workspace is required. Optionally compare each row literally
// against the sibling native experiment, in addition to the pinned digests.
const folder=process.argv[2];
const read=name=>JSON.parse(readFileSync(join(folder,name),'utf8'));
const data=decodeInputs(readFileSync(new URL('../docs/kernel/level-indexed/inputs.json',import.meta.url)));
assert.throws(()=>current(data,0),/level/);
for(const level of [202,4]){
  const result=current(data,level);
  const {reference,one,two,track}=result;
  assert.deepEqual(track.filter(row=>row[6]===data.openings[level===202?'receipt':'deadline'].hand.length-1),[track.at(-1)]);
  for(let i=1;i<track.length;i++){
    assert.equal(track[i-1][6],track[i][0]);
    assert(track[i-1][7]<track[i][3]);
  }
  assert.equal(new Set(track.map(row=>row[0])).size,one.changes.marked);
  assert(one.stamps.Bea.every(([,predicted,stamp])=>predicted===stamp));
  assert(two.stamps.Bea.some(([,predicted,stamp])=>predicted!==stamp));
  if(folder){
    assert.deepEqual(track,read('paths.json')[level]);
    const native=read('traffic.json').find(r=>r.level===level);
    assert.equal(reference.payments,native.referencePayments);
    assert.deepEqual([reference.credits.Ada,reference.credits.Bea],native.referenceCredits);
    for(const [arm,t] of [[one,native.tests[0]],[two,native.controls[0]]]){
      for(const k of ['positive','missing','maxPending','minPending','inferred','oneChain','exits','stamps'])
        assert.deepEqual(arm[k],t[k]);
    }
    if(level===202){
      const sample=read('clocks.json').find(r=>r.level===level && r.dense && r.seed===1477);
      for(const [k,v] of Object.entries(one.changes)) assert.equal(v,sample.arms[0].changes[k]);
    }
  }
  for(const corrupt of [
    x=>x.track[72][8]++,x=>x.two.stamps.Bea[0][2]++,x=>x.one.changes.early--,
    x=>x.reference.directReceipts.Bea++,x=>x.two.history='changed',
  ]){
    const changed=structuredClone(result);
    corrupt(changed);
    assert.throws(()=>verifyCurrent(changed),assert.AssertionError);
  }
  console.log('Verified level',level,'with',track.length,'contacts, two-unit control and five rejection checks.');
}
