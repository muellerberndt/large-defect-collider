import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {materialBalance} from '../docs/LSS/material-balance.js';
import packet from '../docs/LSS/data/material-balance.json' with {type:'json'};

const wasm=readFileSync(new URL('../docs/LSS/engine/lss.wasm',import.meta.url));
const kernel=(await WebAssembly.instantiate(wasm)).instance.exports;
const rows=new Map(materialBalance(kernel).rows);
assert.equal(rows.get('Guide energy, shared contact excluded'),'0.0026 to 0.0039');
assert.equal(rows.get('Guide energy, shared contact included'),'0.0254 to 0.0278');
assert.equal(rows.get('Level 2 guide, with the whole contact'),'−0.0127 to −0.0093');
assert.equal(rows.get('Cost of switching the contact, forecast / independent reading'),'0.02340 / 0.02345');
const dark=structuredClone(packet);
dark.contact_work.energy_counts.upper=dark.contact_work.energy_counts.lower;
assert.throws(()=>materialBalance(kernel,dark),/Independent clamped work/);
const altered=structuredClone(packet);
altered.panels['level202-r3000'].counts.intact.upper.different_contact_stocks =
  altered.panels['level202-r3000'].counts.intact.lower.different_contact_stocks;
assert.throws(()=>materialBalance(kernel,altered),/Withheld source/);
const wrong=structuredClone(packet);
wrong.panels.level2.generators.left[1][2]=1;
assert.throws(()=>materialBalance(kernel,wrong),/Local generators/);
console.log('Verified local material energy balance, held reader and two broken controls.');
