#!/usr/bin/env node
// Extract fixed geometry, never loads, charges, transfer records or earlier-law outcomes.
// The four archive digests identify the same sphere preparations as RER v5 preparations.json.
import assert from 'node:assert/strict';
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';
const source = new URL('../docs/LSS/data/reciprocal_seam_v4/player/spheres.json', import.meta.url);
const target = new URL('../docs/LSS/data/reciprocal_seam_v5/ports.json', import.meta.url);
const hashes = [
  '7d8e08e1537ba838aebe0c90dc107acd0b1048e784758bcff4c1a42f4b3c0a1e',
  '81382f8608b0123fc68cf1fec7362bd68a2737022b863e8cd95cf8e94ba8cdeb',
  '61bfc1810eefd91ab2fdd49aaba7e90a5ba15c5ad3598ba4e42c86052848d130',
  'bcb6e3a640ca2d4214c754f6d02720a0b0754006203deb0b2831d1982c1e9593',
];
const {release, levels} = JSON.parse(readFileSync(source));
assert.equal(release, '20261203-electric-seams-v1');
const data = {preparation: release, levels: hashes.map((hash, i) => {
  const {level, mouths, archive_sha256} = levels[i];
  assert.equal(level, i+1);
  assert.equal(archive_sha256, hash);
  assert.equal(mouths.length, 3 * 20 * 4**level);
  assert.ok(mouths.every(p => Number.isInteger(p) && p >= 0 && p < 12));
  return {level, archive_sha256, ports: mouths};
})};
const text = JSON.stringify(data) + '\n';
if (process.argv[2] === '--check') assert.equal(readFileSync(target, 'utf8'), text);
else {
  mkdirSync(new URL('./', target), {recursive: true});
  writeFileSync(target, text);
}
console.log('v5 geometry · four complete spheres, three fixed port labels per owner');
