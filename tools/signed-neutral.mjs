// Supply the three archived track settings produced by the two-vertex replay.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { signedNeutral } from '../docs/LSS/signed-neutral.js';

const wasm=readFileSync(new URL('../docs/LSS/engine/lss.wasm', import.meta.url));
assert.equal(createHash('sha256').update(wasm).digest('hex'),
  '2942b3a5d670dceea255782c1ec41f2b06817da0b794d75f14c83c35918f5916');
const kernel=(await WebAssembly.instantiate(wasm)).instance.exports;
const {columns,tracks}=JSON.parse(readFileSync(0,'utf8'));
assert.equal(columns.release,'20261203-electric-seams-v1');
const reads = {};
for (const [name,track] of Object.entries(tracks)) {
  const run=columns.tracks[name];
  reads[name]=signedNeutral(kernel,track,{...run,...run.settings[0]});
}
console.log(JSON.stringify(reads));
