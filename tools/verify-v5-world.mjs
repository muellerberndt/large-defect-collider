import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validate, lift, position, recover, causal, job, pin } from '../docs/LSS/v5-world-model.js';
const data=name=>JSON.parse(readFileSync(new URL('../docs/LSS/data/reciprocal_seam_v5/world/'+name+'.json',import.meta.url)));
const sky=validate(data('sky')),tracks=data('tracks'),lines=data('spectra').results;
assert.throws(()=>validate({...sky,manifest:''}));
assert.equal(sky.rows.length,9340);
const broken=structuredClone(sky.rows[0]);
broken[2][0]++;
assert.throws(()=>validate({...sky,rows:[broken]}));
for(const [,,counts,,x] of sky.rows){
  for(const [j,o] of sky.anchors.entries()){
    for(let c=0;c<4;c++){
      const v=position(x,o,c),a=lift(o,c);
      assert.deepEqual(recover(v,counts[j],j,c).map(n=>n||0),lift(x,c).map((n,i)=>n-a[i]));
    }
  }
}
assert.equal(causal(sky.times,0,0,4,3728),'before');
assert.equal(causal(sky.times,0,0,4,3727),'incomparable');
assert.equal(tracks.campaign,job);
for(const s of tracks.levels){
  if(s.level===202)assert.equal(s.manifest,pin);
  assert.equal(s.frames.length,65);
  assert.equal(s.receivers.length,7);
  for(const f of s.frames){
    for(let j=0;j<7;j++){
      assert.ok(Math.abs(f.observed[j]-f.forecast[j])<=s.radius);
      assert.ok(Math.abs(f.replica[j]-f.forecast[j])<=s.replicaRadius);
    }
    assert.ok(Math.abs(f.observed.reduce((a,v)=>a+v,0)-1)<1e-7);
  }
}
assert.deepEqual(tracks.levels.filter(s=>s.level===202).map(s=>s.summary.arrival[6].observed),[10,11]);
assert.equal(lines.length,24);
for(const g of lines){
  if(g.level===202)assert.equal(g.manifest,pin);
  for(const l of g.lines){
    assert.ok(Math.abs(l.omega-l.other)<=2*l.error);
    assert.ok(Math.abs(Math.sin(l.omega)-Math.sin(l.k)**2)<=l.error);
  }
}
console.log('v5 world · four chart inversions, seven receivers, terminal tracking and phase panels passed');
const {checkRegistry,searchRegistry}=await import('../docs/LSS/v5-world-catalogue.js');
const registry=checkRegistry(JSON.parse(readFileSync(new URL('../docs/v5/holographic-particles.json',import.meta.url))));
assert.deepEqual(registry.levels,[202]);
assert.throws(()=>checkRegistry({...registry,particles:[{id:'P001',status:'candidate'}]}));
const sample={id:'P999',name:'Test signal',domain:'Test',preparation:'Test',clock:'Test',level:202,
  tags:['test'],status:'established',discriminator:'Test',uncertainty:'Test',observers:['C','B'],
  evidence:Object.fromEntries(Object.keys(registry.admission).map(k=>[k,{source:'Test',control:'Test',reading:'Test'}]))};
assert.equal(searchRegistry({...registry,particles:[sample]},'202 P999 test').length,1);
assert.throws(()=>checkRegistry({...registry,particles:[sample,sample]}));
assert.throws(()=>checkRegistry({...registry,particles:[{...sample,level:4}]}));
