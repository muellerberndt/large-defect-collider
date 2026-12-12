// Run both calibrated banks using the local signed kernel. With no input,
// compute the Level 202 columns on the shipped electric camera.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { decodeCamera } from '../docs/LSS/player-camera.js';
import { neutralTrack, twoVertexColumns } from '../docs/LSS/neutral-tags.js';

function file(path, digest) {
  const data=readFileSync(new URL('../docs/LSS/'+path,import.meta.url));
  assert.equal(createHash('sha256').update(data).digest('hex'),digest);
  return data;
}
const kernel=(await WebAssembly.instantiate(file('engine/lss.wasm',
  '2942b3a5d670dceea255782c1ec41f2b06817da0b794d75f14c83c35918f5916'))).instance.exports;
const camera=decodeCamera(JSON.parse(file('data/player-electric/row9.json',
  'c0860409023144b2658b6594d4cee3328e08152ef3b2e1e2a25bf0213066e9be')));
const schedule = [[camera,neutralTrack]];
if (process.argv[2] === '--both') {
  const {small,tracks} = JSON.parse(readFileSync(0, 'utf-8'));
  assert.equal(small.run, 'level1');
  for (const [k,v] of Object.entries(neutralTrack)) assert.deepEqual(tracks[camera.run][k],v);
  schedule.push([small, tracks.level1]);
} else assert.equal(process.argv.length,2,'node tools/neutral-tags.mjs [--both < track.json]');
const results = schedule.map(([c,t])=>[0,1,-1].map(w=>twoVertexColumns(kernel,c,t,w)));
console.log(JSON.stringify(results));
