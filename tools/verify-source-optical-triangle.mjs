import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sourceOpticalTriangle} from '../docs/LSS/source-optical-triangle.js';
import data from '../docs/LSS/data/source-optical-triangle.json' with {type:'json'};

const docs=new URL('../docs/LSS/',import.meta.url);
const wasm=(await WebAssembly.instantiate(readFileSync(new URL('engine/lss.wasm',docs)))).instance.exports;
const camera=JSON.parse(readFileSync(new URL('data/player-electric/face.json',docs)));
const native=new Map(camera.nodes.map(row=>[row[0],row]));
for(const [u,,slots] of data.sample) {
  const row=native.get(u);
  assert.ok(row);
  assert.deepEqual(slots,row[4].flatMap((v,i)=>row[7][i]>0?[[i,v]]:[]));
}
const output=new Map(sourceOpticalTriangle(wasm).rows);
assert.equal(output.get('Sender clock, near / held closed winding'),'3 / 3 phase landmarks');
assert.equal(output.get('Held / near proper range predicted on the stationary fluid family'),'0.863891 to 0.863898');
assert.throws(()=>sourceOpticalTriangle(wasm,{...data,opened:data.clock}),/shutter/);
const silent=Object.create(wasm);
Object.defineProperty(silent,'electric_term_value',{value:(a,b,c,d,i)=>i===5?0:wasm.electric_term_value(a,b,c,d,i)});
assert.throws(()=>sourceOpticalTriangle(silent),/never returned/);
console.log('Verified material, closed windings, radar timings, altered shutter and silent sender.');
