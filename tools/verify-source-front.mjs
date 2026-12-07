import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sourceFront,firstNullAlternative} from '../docs/LSS/source-front.js';
import data from '../docs/LSS/data/source-front.json' with {type:'json'};

const root=new URL('../docs/LSS/',import.meta.url);
const kernel=(await WebAssembly.instantiate(readFileSync(new URL('engine/lss.wasm',root)))).instance.exports;
const journal=JSON.parse(readFileSync(new URL('data/player-electric/journal.json',root)));
const raw=new Map(journal.nodes.map(row=>[row[0],row]));
for(const [owner,load,ports] of data.sampled){
  const row=raw.get(owner);
  assert.equal(row[9][2],load);
  const registered=row[4].flatMap((peer,i)=>row[7][i]>0?[[i,peer]]:[]);
  assert.deepEqual(ports,registered);
}
const rows=new Map(sourceFront(kernel).rows);
assert.equal(rows.get('Private first responses, both source settings'),'1/9 / −1/9');
assert.equal(rows.get('Received / sent interval from the local phase counts'),'0.994619 to 1.004342');
const companion=new Map(firstNullAlternative().rows);
assert.equal(companion.get('First null / timelike / spacelike pairs'),'2 / 10129 / 61500');
assert.equal(companion.get('Predicted outer clock gain, mass length 1'),'1000.04 to 1003.59 parts per million');
const silent=Object.create(kernel);
Object.defineProperty(silent,'electric_term_value',{value:(a,b,c,d,i)=>i===5?0:kernel.electric_term_value(a,b,c,d,i)});
assert.throws(()=>sourceFront(silent),/background|marked|threshold|control|source never/);
console.log('Verified native front, altered kernel, two marked null alternatives and release wiring.');
