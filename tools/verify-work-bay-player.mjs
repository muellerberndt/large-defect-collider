// The public unified-instrument replay is one complete source-bound receipt.
// Check the camera contract, exported records and dynamically computed panels.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {experiments,groups,runExperiment} from '../docs/LSS/player-experiments.js';
import {decodeCamera} from '../docs/LSS/player-camera.js';
import {runWorkBayReplay} from '../docs/LSS/work-bay-experiment.js';

const docs=new URL('../docs/',import.meta.url),base=new URL('LSS/',docs);
const kernel=(await WebAssembly.instantiate(readFileSync(new URL('engine/lss.wasm',base)))).instance.exports;
const bytes=readFileSync(new URL('data/player-electric/birth-level2.json',base));
const camera=decodeCamera(JSON.parse(bytes));
camera.cameraSha256=createHash('sha256').update(bytes).digest('hex');
const manifest=JSON.parse(readFileSync(new URL('data/player-electric/manifest.json',base)));
assert.equal(camera.cameraSha256,manifest.cameras['birth-level2'].sha256);

const spec=experiments.find(entry=>entry.id==='work-bay');
assert.equal(spec.group,groups[0]);
assert.equal(spec.group,'Unified instrument');
assert.match(spec.status,/Specified coherent apparatus/);
assert.match(readFileSync(new URL('index.html',docs),'utf8'),/href="\?experiment=work-bay"/);
const stages=await runExperiment(spec,kernel,{camera,pulses:12,exposure:1,coupling:1,steps:64});
const row=(title,label)=>stages.find(stage=>stage.title===title)?.rows.find(([name])=>name===label)?.[1];
for(const stage of stages){
  assert.ok(stage.title&&stage.description&&stage.rows.length);
  assert.equal(new Set(stage.activeOffsets).size,2);
  assert.ok(stage.activeOffsets.every(id=>camera.cells.some(cell=>cell.offset===id)));
  for(const [label,value] of stage.rows){
    assert.equal(typeof label,'string');assert.equal(typeof value,'string');
    assert.ok(value.length>0&&!/undefined|NaN|Infinity/.test(value),label);
  }
}
const receipt=JSON.parse(JSON.stringify(stages[0].receipt));
assert.equal(receipt.player.id,'work-bay');
assert.equal(receipt.player.source.camera_sha256,camera.cameraSha256);
assert.deepEqual(receipt.player.endpointRecords.map(record=>record.serviceWord),[18,24]);
const [a,b]=receipt.player.endpointRecords;
assert.equal(a.owner,b.peer);assert.equal(a.peer,b.owner);
assert.equal(a.slot,b.peerSlot);assert.equal(a.peerSlot,b.slot);
assert.equal(a.serviceRank,b.serviceRank);
assert.ok(receipt.law.pin&&receipt.evidence.write&&receipt.evidence.commissioned);
assert.match(receipt.player.source.preparation,/Fresh private copy/);
assert.equal(row('Read the link','Hit'),receipt.singleReads.flux.hit);
assert.equal(row('Read the phase through the echo','Hit'),receipt.singleReads.phase.hit);
assert.equal(row('Run the reserved three-read tree','Complete branches'),'27');
assert.equal(receipt.unified.allBranches.length,27);
assert.equal(receipt.unified.allBranches.filter(branch=>branch.outcomes.includes('refused')).length,19);
assert.ok(receipt.unified.allBranches.every(branch=>branch.journal.length===3));
assert.ok(Math.abs(receipt.unified.allBranches.reduce((sum,branch)=>sum+branch.probability,0)-1)<1e-11);
assert.equal(receipt.shots.journal.length,receipt.shots.shots);
assert.ok(receipt.shots.journal.every(draw=>draw.records.length===3));
assert.match(row('Compare exact probabilities with simulated draws','Evidence'),/Seeded simulation/);
// Non-default settings reach the shared runtime and its displayed readings.
assert.equal(receipt.unified.clock.pulses,12);
assert.equal(receipt.unified.clock.decodedPulses,12);
assert.equal(row('Read the shared pulse clock','Booked pulses'),'12');
assert.equal(receipt.unified.response.exposure,1);
assert.equal(receipt.unified.response.steps,64);
assert.equal(row('Compile the controlled response','Symmetric compiler steps'),'64');
assert.equal(receipt.unified.response.controllerBudget.ledger.length,192);
assert.equal(receipt.unified.response.controllerBudget.pulses,192);
assert.ok(receipt.unified.controls.inversePreservesJournal);
assert.equal(receipt.refusalControl.admission.granted,false);
assert.deepEqual(receipt.refusalControl.reads,[]);
assert.match(row('Control: refuse the booking','Admission'),/^refused:/);
assert.ok(stages.some(stage=>stage.title==='Resolve a pair-only clock alias'));
assert.deepEqual(receipt.unified.clock.aliasControl.decoded,[0,12]);

// A replay must not attach fresh instrument results to a different birth record.
const altered=change=>{const copy=structuredClone(camera);change(copy);return copy;};
const receiver=receipt.player.endpointRecords[1];
for(const broken of [
  altered(copy=>{copy.release='old-release';}),
  altered(copy=>{copy.run='level202-r3000';}),
  altered(copy=>{copy.cells.pop();}),
  altered(copy=>{copy.cells[1]=copy.cells[0];}),
  altered(copy=>{copy.cells.find(cell=>cell.offset===receiver.owner).neighbors[receiver.slot].service_receipt=18;}),
  altered(copy=>{copy.cells.find(cell=>cell.offset===receiver.owner).neighbors[receiver.slot].service_rank+=1;}),
  altered(copy=>{copy.cells.find(cell=>cell.offset===receiver.owner).neighbors[receiver.slot].reverse_slot=(receiver.peerSlot+1)%3;}),
])assert.throws(()=>runWorkBayReplay(kernel,{camera:broken}),/camera|reciprocal/);

console.log('Verified unified player: source camera and both endpoint records, 27 exported branches, all simulated journals, clock/response settings, controller ledger, and seven altered-camera refusals.');
