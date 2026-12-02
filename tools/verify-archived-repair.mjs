/* Compare on-demand browser/Node trajectories to every published independent Rust witness. */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {withholdFormation} from '../docs/LSS/archived-repair.js';
import {measureEnclosure,fixedShellJournals} from '../docs/LSS/enclosing-current.js';
import {wiringWindow} from '../docs/LSS/wiring-data.js';
import {screenPoint} from '../docs/LSS/replay-data.js';

const assets=new URL('../docs/LSS/data/',import.meta.url);
const files=async name=>JSON.parse(await readFile(new URL(name,assets),'utf8'));
const wasm=await WebAssembly.instantiate(await readFile(new URL('../docs/LSS/engine/lss.wasm',import.meta.url)));
const singles=await files('repair-interventions.json'),encounters=await files('encounter-interventions.json');
const rims=await files('enclosing-currents.json');
const fixed=await files('fixed-apertures.json');
const options={base:new URL('native-wiring/',assets),load:async url=>new Response(await readFile(new URL(url)))};
let comparisons=0,perimeters=0,fullShells=0;

function normalized(events) {
  return events.map(e=>{
    const s=e.a<e.b?[0,1]:[1,0],sides=[e.a,e.b],slots=[e.slot_a,e.slot_b];
    return [e.rank,...s.map(i=>sides[i]),...s.map(i=>slots[i]),...s.map(i=>e.native_receipts[i]),
            ...s.map(i=>e.control_incoming[i]),e.control_service,...s.map(i=>e.control_outgoing[i])];
  }).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]);
}
async function check(board,source,partner,rank,reference) {
  const measured=await withholdFormation(board,{source_offset:source,partner_offset:partner,formation_rank:rank},wasm.instance.exports,options);
  const address=board+'/'+source+'/'+partner;
  for(const [key,value] of Object.entries(measured.readings))assert.equal(value,reference.readings[key],address+' · '+key);
  assert.deepEqual(normalized(measured.events),normalized(reference.events),address+' · native and controlled receipt sequence');
  const sort=arr=>[...arr].sort((a,b)=>a.station-b.station);
  assert.deepEqual(sort(measured.settled_observers),sort(reference.settled_observers),address+' · settled observers');
  comparisons++;
}
for(const board of ['l13','l202']){
  for(const c of Object.values(singles.boards[board].cases))await check(board,c.source,c.partner,c.formation_rank,c);
  for(const c of Object.values(encounters.boards[board].cases)){
    await check(board,c.offset_a,c.partner_a,c.rank_a,c.arms[0]);
    await check(board,c.offset_b,c.partner_b,c.rank_b,c.arms[1]);
  }
  for(const c of Object.values(rims.boards[board].cases)){
    const chart=await wiringWindow({board,center:screenPoint(board,c.source),radius:40},options);
    const trial=await withholdFormation(board,{source_offset:c.source,partner_offset:c.partner,formation_rank:c.formation_rank},wasm.instance.exports,options);
    for(const cut of c.cuts){
      const instrument=measureEnclosure(chart,trial.events,cut.rank);
      assert.deepEqual(instrument.endpoints.map(p=>p.station),[cut.positive,cut.negative].filter(p=>p!=null));
      for(const record of cut.rims){
        const rim=instrument.readRim(record.center,record.radius);
        assert.equal(rim.complete,record.complete);
        if(!record.complete)continue;
        assert.deepEqual([rim.baseline,rim.controlled,rim.local],[record.baseline_inward,record.control_inward,record.enclosed_load_difference]);
        const ports=rim.gateways.map(g=>[g.a,g.slot_a,g.b,g.slot_b]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
        assert.deepEqual(ports,record.gateways);
        perimeters++;
      }
    }
  }
  for(const c of Object.values(fixed.boards[board].cases)){
    const chart=await wiringWindow({board,center:screenPoint(board,c.source),radius:32},options);
    const trial=await withholdFormation(board,{source_offset:c.source,partner_offset:c.partner,formation_rank:c.formation_rank},wasm.instance.exports,options);
    const measurements=fixedShellJournals(chart,trial);
    for(const r of c.fixed_apertures){
      const m=measurements[r.radius-1];
      assert.deepEqual(m.crossing,r.crossing_records);
      assert.deepEqual(m.journal,r.shell_records);
      assert.equal(m.changedShell,r.changed_shell_reporters);
      assert.equal(m.changedCrossings,r.changed_crossing_words);fullShells++;
    }
  }
}
console.log(comparisons+' native histories agree in headless Rust and the on-demand browser reader, including complete and boundary preparations.');
console.log(perimeters+' independently reconstructed perimeter domains, absolute current sums and signed load readings agree in Rust, Python and the browser engine.');
console.log(fullShells+' complete fixed shell and crossing journals agree byte-for-byte with the independent forward-schedule oracle.');
