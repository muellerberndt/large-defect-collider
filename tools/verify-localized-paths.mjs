import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import data from '../docs/LSS/data/localized-paths.json' with {type:'json'};
import {localizedPaths} from '../docs/LSS/localized-paths.js';

const home=new URL('../docs/LSS/',import.meta.url);
const wasm=(await WebAssembly.instantiate(readFileSync(new URL('engine/lss.wasm',home)))).instance.exports;
const camera=JSON.parse(readFileSync(new URL('data/player-electric/face.json',home)));
const actual=new Map(camera.nodes.map(row=>[row[0],row]));
const raw=new Map(data.raw);
for(const f of data.faces)for(let i=0;i<f.length;i++){
  const a=f[i],b=f[(i+1)%f.length];
  assert.ok(raw.get(a).some(([u,k])=>u===b && k>0));
  const row=actual.get(a);
  // The shipped camera covers the face aperture; its services agree wherever present.
  if(row)assert.ok(row[7][row[4].indexOf(b)]>0);
}
const rows=new Map(localizedPaths(wasm).rows);
assert.equal(rows.get('Far first mark, ordinary / converted'),'4 / 3 updates');
assert.equal(rows.get('Far clock, converted / ordinary'),'3.013 / 4.010 local pulse units');
assert.equal(rows.get('First port energy supports, ordinary / converted'),'110 / 101');
const silent=Object.create(wasm);
Object.defineProperty(silent,'electric_term_value',{value:(a,b,c,d,i)=>i===5?0:wasm.electric_term_value(a,b,c,d,i)});
assert.throws(()=>localizedPaths(silent),/monitor|contacts/i);
const altered={...data,faces:data.faces.filter(f=>!(f.includes(data.guard[0])&&f.includes(data.heads[0][0])))};
assert.throws(()=>localizedPaths(wasm,altered),/monitor|contacts/i);
console.log('Verified native registered sentinels, source scattering, local hand and delayed-gate control.');
