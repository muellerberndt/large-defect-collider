// Verify the native detector controls against the released row packet or original Row 12 source JSON.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runRow4Controls,runRow12Controls} from '../docs/LSS/row-04-12-controls.js';

const wasm = readFileSync(new URL('../docs/LSS/engine/lss.wasm',import.meta.url));
const kernel = (await WebAssembly.instantiate(wasm)).instance.exports;
let record;
if (process.argv[2]) {
  const original = JSON.parse(readFileSync(process.argv[2]));
  const perimeters = Object.fromEntries(Object.keys(original.ordered_owner_rims).map(name=>
    [name,original.after_antisymmetric_pair[name].outward_inward_thirds]));
  record = {preparation:original,perimeters};
} else {
  const packet = JSON.parse(readFileSync(new URL('../docs/LSS/data/openwave-evidence/records.json',import.meta.url)));
  record = packet.records['12'];
}

const signs = (k) => runRow4Controls(k,{}).flatMap(stage=>stage.rows).slice(1,4).map(row=>row[1]);
assert.deepEqual(signs(kernel),['100% / 100% / 100%','0% / 0% / 100%','50% / 50% / 100%']);
// Deliberately lose the relative sign in the preparation. Sharp flux and
// terminal weak signs stay fixed while the linked detector changes outcome.
const signless = {electric_term_count:kernel.electric_term_count,
  electric_term_value(...args) { const x = kernel.electric_term_value(...args); return args[4]===2?Math.abs(x):x; }};
assert.deepEqual(signs(signless),['0% / 0% / 100%','100% / 100% / 100%','50% / 50% / 100%']);
const turns = runRow12Controls(kernel,record)[0].rows;
assert.equal(turns[0][1],'0 / 1/3 / 2/3');
assert.equal(turns[1][1],'2/3 / -2/3 / 0 / 0');
const altered = structuredClone(record);
altered.perimeters.source_owner.find(tuple=>Number(tuple[2])===2)[3]='2';
assert.throws(()=>runRow12Controls(kernel,altered),/two published pointers/);
const skipped = structuredClone(record);
skipped.preparation.booked_routes[0].splice(1,2);
assert.throws(()=>runRow12Controls(kernel,skipped),/native port chart/);
console.log('Verified the joint, unread-link and phase-reversed birth, both endpoint bookings, five perimeters and three distinguishing mutations.');
