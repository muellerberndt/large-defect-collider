#!/usr/bin/env node
// The catalogued preparations must correspond to the immutable public release.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const data = readFileSync(new URL('../docs/LSS/data/reciprocal_seam_v4/long_13952.json',import.meta.url));
const r = JSON.parse(data);
assert.equal(createHash('sha256').update(data).digest('hex'),'3b9f6b78abb80d0eb0d364e60d69673ba41d49c9c839cb3e36a2fa37007496f1');
assert.equal(r.manifest_sha256,'da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07');
assert.equal(r.journal_sha256,'1149c7e00e865daa0860f4cf26e9dc2edfe14a392c60ebd287142cba84d4be6a');
assert.equal(r.examples.length,39);
assert.equal(new Set(r.examples.flatMap(x=>x.owners)).size,117);
assert.equal(Object.keys(r.panels).length,12);
assert.equal(r.examples.filter(x=>x.arrival.every(([t])=>t>7904)).length,20);
assert.equal(r.examples.filter(x=>x.arrival[0][2]===2).length,10);
// docs/LSS/v4-particle-layout.js states that 20 of the 39 booked readings deliver −e to B.
assert.equal(r.examples.filter(x=>x.booked[0]===3).length,20);
for(const x of r.examples){
  const [a,h,b] = x.owners;
  assert.deepEqual([x.birth[0],x.birth[3],x.gate[0],x.gate[3]],[a,h,a,b]);
  assert.equal(x.arrival[0][2]+x.arrival[1][2],2);
  assert.equal(x.arrival[2][2],0);
  assert.equal(x.booked[0]+x.booked[1],0);
  assert.ok(x.arrival.every(([t,s])=>t>0 && t<=13952 && s>=0 && s<=2));
  assert.deepEqual(x.panels.map(k=>r.panels[k].gate_reference),[0,-1]);
  for(const k of x.panels) {
    const rows=r.panels[k].stops;
    assert.ok(rows.some(a=>Math.abs(a[2]-a[5])>.001));
  }
}
console.log('v4 archive verified for 39 triples, 117 homes and 12 profiles');
