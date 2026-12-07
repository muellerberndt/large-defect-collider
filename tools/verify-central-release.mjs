import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {centralRelease} from '../docs/LSS/central-release.js';
import packet from '../docs/LSS/data/central-release.json' with {type:'json'};

const bytes=readFileSync(new URL('../docs/LSS/engine/lss.wasm',import.meta.url));
const kernel=(await WebAssembly.instantiate(bytes)).instance.exports;
const stage=centralRelease(kernel), values=new Map(stage.rows);
assert.equal(values.get('Source work / field change on the central guide'),'−1/2 / −1/9');
const changed=structuredClone(packet);
changed.panels.vacancy.arms.switched[2]=Math.floor(changed.shots*.07);
assert.throws(()=>centralRelease(kernel,changed),/Neutral count fails/);
const zero=Object.create(kernel);
Object.defineProperty(zero,'electric_term_value',{
  value:(operation,a,b,branch,field)=>field===5?0:kernel.electric_term_value(operation,a,b,branch,field),
});
assert.throws(()=>centralRelease(zero),/disagree/);
console.log('Verified central charged releases, held neutral and a broken native charge response.');
