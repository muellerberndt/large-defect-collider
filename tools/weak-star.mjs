import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {weakStar} from '../docs/LSS/weak-star.js';

const bytes=readFileSync(new URL('../docs/LSS/engine/lss.wasm',import.meta.url));
assert.equal(createHash('sha256').update(bytes).digest('hex'),
  '2942b3a5d670dceea255782c1ec41f2b06817da0b794d75f14c83c35918f5916');
const kernel=(await WebAssembly.instantiate(bytes)).instance.exports;
const data=JSON.parse(readFileSync(0,'utf8'));
assert.equal(data.release,'20261203-electric-seams-v1');
const entries=Object.entries(data.levels).map(([k,v])=>[k,weakStar(kernel,v)]);
console.log(JSON.stringify(Object.fromEntries(entries)));
