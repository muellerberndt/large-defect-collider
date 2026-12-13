#!/usr/bin/env node
// The settled replays of the v4 player must restate the v4 campaign 20261213-v4-r13952-01.
//  - Each complete sphere settled from its seed gives the primary rows and observer 0's journal that the run archived.
//  - The Level 202 camera decodes with the native port chart, and its primary columns equal the v3 camera of the same
//    seed: v4 keeps the primary repair and the home journal, so only the storage row of each owner may differ.
//  - The bins of observer 0's journal through version 13,952 count exactly the camera's origins where the camera
//    holds every origin, and add up to the run's total.
//  - Each release on a complete sphere uses ports of its own owners, and its panels reproduce the recorded stops.
//    On the Level 8 sphere its arrivals and home loads equal the settlement of this browser.
// science/reciprocal_seam_v4/player.py writes the data from the archived run.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {settleSphere,observerJournal,sphereDigests,sphereCamera,placeSphere,journalCounts,journalBins,NEVER} from '../docs/LSS/v4-spheres.js';
import {decodeCamera,arrivals,repairs} from '../docs/LSS/player-camera.js';
import {loadMaterialPortChart} from '../docs/LSS/material-ports.js';
import {causalReplay} from '../docs/LSS/player-causal.js';
import {selectPanel,simulate} from '../docs/LSS/v4-player-kernel.js';

const read=name=>JSON.parse(readFileSync(new URL('../docs/LSS/data/'+name,import.meta.url)));
const folder='reciprocal_seam_v4/player/';
const spheres=read(folder+'spheres.json'),central=read(folder+'central.json'),complete=read(folder+'complete.json'),packet=read(folder+'journal.json');
const manifest='da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07';
let checks=0;

// Complete spheres of levels 1 to 4 and 8, settled from the campaign seed.
assert.equal(spheres.seed,2026120113);
assert.equal(spheres.manifest_sha256,'07bf4fdb6f554f2e7dda0db759ac60e3cc5587fcdf5789bb064e74fe58dd92d9'); // spheres/manifest.json of the campaign
assert.deepEqual(spheres.levels.map(l=>l.level),[1,2,3,4,8]);
let level8;
for(const record of spheres.levels){
  const sphere=settleSphere(record.level,spheres.seed),journal=observerJournal(sphere),digests=await sphereDigests(sphere,journal);
  assert.equal(sphere.owners,record.owners);
  assert.equal(digests.primary,record.primary_sha256,'primary rows of Level '+record.level);
  assert.equal(digests.journal,record.journal_sha256,'observer 0’s journal on Level '+record.level);
  for(const key of ['strict','quiet','abstained'])assert.equal(sphere[key],record[key]);
  assert.equal(journal.origins,record.origins);
  assert.equal(journal.last,record.last_version);
  const keys=record.patch?record.patch.owners:Array.from({length:sphere.owners},(_,i)=>i);
  const mouths=record.patch?.mouths??record.mouths,readings=record.patch?.readings??record.readings;
  assert.equal(mouths.length,3*keys.length);assert.equal(readings.length,3*keys.length);
  const camera=sphereCamera(sphere,journal,{keys,mouths,readings});
  // Both ends of a gateway hold transposed words of one service and opposite readings.
  for(const g of camera.gateways){
    const [a,b]=g.receipts;
    assert.equal(a>>4,b>>4);assert.equal(a&15,(b&3)<<2|(b>>2&3));
    if(g.outward!=null)assert.equal(readings[3*keys.indexOf(g.b)+g.slot_b]+g.outward,0);
  }
  for(const cell of camera.cells)assert.ok(cell.tangent.every(Number.isFinite)&&cell.world.every(Number.isFinite));
  if(record.patch){
    assert.equal(record.level,8);assert.equal(record.seal,record.last_version+1);
    assert.equal(journal.words[record.deepest[0]]>>4,record.last_version);
    // The bins that the page shows add up to the run's origins and seal after the last version. The patch holds
    // every owner within 24 gateways, so it holds every origin that reports by version 24.
    const bins=journalBins(journalCounts(sphere,journal),journal.last);
    assert.equal(bins.reduce((n,b)=>n+b.count,0),record.origins);
    assert.equal(bins.at(-1).last_version+1,record.seal);
    const counts=journalCounts(sphere,journal),patch=new Map();
    for(const cell of camera.cells)if(cell.arrival)patch.set(cell.arrival[0],(patch.get(cell.arrival[0])??0)+1);
    for(let v=0;v<=record.patch.radius;v++)assert.equal(patch.get(v)??0,counts[3*v]+counts[3*v+1]+counts[3*v+2],'patch reports at version '+v);
    level8={sphere,journal};
  }else{
    const a=arrivals(camera),r=repairs(camera);
    assert.equal(a.last,record.last_version);
    assert.equal(a.central.at(-1).count,record.origins);
    assert.equal(r.native.filter(f=>f.rank).reduce((n,f)=>n+f.events.filter(g=>g.strict).length,0),record.strict);
    if(record.level===2){
      const built=await causalReplay({causal:{kind:'consensus',observer:0}},camera,new URLSearchParams());
      assert.ok(built.frames.length>record.last_version);
      assert.match(built.meta,/^All 317 observers/);
    }
  }
  checks++;
}

// The Level 202 camera of run level202-r13952.
assert.equal(packet.run,'level202-r13952');
assert.equal(packet.sources.manifest_sha256,manifest);
assert.equal(packet.sources.journal_sha256,central.journal_sha256);
assert.equal(read('reciprocal_seam_v4/long_13952.json').journal_sha256,central.journal_sha256);
const chart=await loadMaterialPortChart('l202');
const wide=decodeCamera(packet,{ports:chart.rule});
assert.equal(wide.center,central.observer_offset);
const shared=new Map(read('player-electric/journal.json').nodes.map(row=>[row[0],row]));
for(const row of packet.nodes){
  const other=shared.get(row[0]);
  assert.ok(other,'owner '+row[0]+' lies in the v3 camera');
  for(let column=0;column<row.length;column++)if(column!==2)assert.deepEqual(row[column],other[column],'column '+column+' of owner '+row[0]);
}
checks++;

// Observer 0's journal through version 13,952 in bins of 32 versions.
assert.equal(central.manifest_sha256,manifest);
assert.equal(central.complete_through_version,13952);
assert.equal(central.first_halo_version,13953);
assert.equal(central.closure_certified,false);
assert.equal(central.load_counts.reduce((x,y)=>x+y,0),central.origins);
assert.equal(central.slot_counts.reduce((x,y)=>x+y,0),central.origins);
assert.equal(central.shell_bins.reduce((n,b)=>n+b.count,0),central.origins);
central.shell_bins.forEach((b,i)=>{
  assert.equal(b.first_version,32*i);assert.equal(b.last_version,Math.min(13952,32*i+31));
  assert.equal(b.loads.reduce((x,y)=>x+y,0),b.count);
});
const reach=arrivals(wide).last,first=new Map();
for(const cell of wide.cells)if(cell.arrival)first.set(cell.arrival[0],(first.get(cell.arrival[0])??0)+1);
const exact=central.shell_bins.filter(b=>b.last_version<=reach);
assert.ok(exact.length>=2);
for(const b of exact){
  let n=0;for(let v=b.first_version;v<=b.last_version;v++)n+=first.get(v)??0;
  assert.equal(n,b.count,'versions '+b.first_version+' to '+b.last_version);
}
checks++;

// Releases on the complete Level 8, 10 and 13 spheres.
assert.equal(complete.local_horizon,49152);
// slice202/complete.json and complete_clock.json of the research record.
assert.equal(complete.primary_sha256,'52f3f34caec7ecf9c5b2f79c93ab846d6a74eb1366c0f5eb504feb50e05b423e');
assert.equal(complete.clock_sha256,'5d969079c6d4e4eb4063c81438b09e0f97272d1bb912b92f8ea363d9a4eff146');
assert.deepEqual([complete.examples.filter(x=>x.booked[0]===3).length,complete.examples.filter(x=>x.booked.every(b=>b===0)).length],[25,23]);
assert.deepEqual(complete.spheres.map(s=>[s.level,s.seal]),[[8,1536],[10,6144],[13,49152]]);
assert.equal(complete.examples.length,48);
for(const level of [8,10,13])assert.equal(complete.examples.filter(x=>x.level===level).length,16);
for(const ex of complete.examples){
  const seal=complete.spheres.find(s=>s.level===ex.level).seal;
  [ex.birth,ex.gate].forEach(([a,slot_a,port_a,b,slot_b,port_b],i)=>{
    assert.deepEqual([a,b],[ex.owners[0],ex.owners[i+1]]);
    assert.equal(ex.mouths[0][slot_a],port_a);assert.equal(ex.mouths[i+1][slot_b],port_b);
  });
  for(const arrival of ex.arrival)assert.ok(arrival[0]>0&&arrival[0]<seal);
  for(const field of [0,-1])simulate(complete,selectPanel(complete,ex,field).panel);
  const cells=ex.owners.map((offset,i)=>({offset,mouths:ex.mouths[i]}));
  placeSphere(ex.level,ex.owners[0],cells);
  assert.ok(cells.every(c=>c.tangent.every(Number.isFinite)));
  if(ex.level===8){
    ex.owners.forEach((owner,i)=>{
      const word=level8.journal.words[owner];
      assert.notEqual(word,NEVER);
      assert.deepEqual(ex.arrival[i],[word>>4,word&3,word>>2&3],'arrival of '+owner+' on Level 8');
      assert.equal(ex.loads[i],level8.sphere.home[owner]);
    });
  }
}
checks++;
console.log('v4 player data: '+checks+' groups of checks passed (spheres of levels 1, 2, 3, 4 and 8, the Level 202 camera, observer 0’s journal, 48 releases on complete spheres).');
