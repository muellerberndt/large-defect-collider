#!/usr/bin/env node
// Writes fixtures/janus/runs.json: runs of the C kernel of the Janus v1 law, for the parity
// check of the JavaScript kernel (node tools/janus.mjs verify).
//
//   node tools/janus-fixtures.mjs <path to the C kernel binary>
//
// For a fixed list of option sets it runs the C kernel, one run at a time, and records the
// options, the SHA-256 of every file it wrote and the content of kernel.json without the
// fields that depend on the machine (threads, seconds, peak_set_bytes, seconds_replies,
// seconds_seals). The screens are small: at most 5,120 homes.

import fs from 'node:fs';
import path from 'node:path';
import { LDC, nativeArgs, nativeRun, comparable, sha256 } from './janus.mjs';

const [binary] = process.argv.slice(2);
if (!binary || !fs.existsSync(binary)) {
  console.error('usage: janus-fixtures.mjs <path to the C kernel binary>');
  process.exit(2);
}

const seeds = [321, 881, 20261224];
const sets = [
  // complete spheres, three named observers and their neighbours
  ...[0, 1, 2, 3, 4].map((level) => ({ mode: 'sphere', level, seeds, named: '0,centre,last', neighbours: true, full: true })),
  // every home named: all journals in one file
  ...[0, 1, 2].map((level) => ({ mode: 'sphere', level, seeds, named: 'all', full: true })),
  // 20 and 80 homes with every pulse required in all frame pairs
  ...[0, 1].map((level) => ({ mode: 'sphere', level, seeds, named: '0', full: true, atlas: false })),
  // named observers to a radius
  { mode: 'sphere', level: 3, seeds, named: '0,centre,last', neighbours: true, radius: 9 },
  { mode: 'sphere', level: 4, seeds, named: 'centre', radius: 20 },
  // one face: a part of the level 202 screen, and a face labelled by its own level
  { mode: 'face', level: 6, labelLevel: 202, seeds, named: 'centre', neighbours: true, radius: 38 },
  { mode: 'face', level: 5, labelLevel: 5, seeds, named: 'centre', radius: 12 },
];

const runs = [];
for (const options of sets) {
  const written = nativeRun(binary, options);
  const kernel = comparable(JSON.parse(new TextDecoder().decode(written.get('kernel.json'))));
  const files = {};
  for (const [name, bytes] of written) if (name !== 'kernel.json') files[name] = sha256(bytes);
  runs.push({ options, files, kernel });
  console.log(`${nativeArgs(options).join(' ')}: ${Object.keys(files).length} files`);
}

const meta = { written_by: 'tools/janus-fixtures.mjs', kernel: 'janus_kernel.c', binary_sha256: sha256(fs.readFileSync(binary)) };
const out = path.join(LDC, 'fixtures', 'janus', 'runs.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `{"meta":${JSON.stringify(meta)},"runs":[\n${runs.map((r) => JSON.stringify(r)).join(',\n')}\n]}\n`);
console.log(`wrote ${path.relative(process.cwd(), out)}: ${runs.length} runs`);
