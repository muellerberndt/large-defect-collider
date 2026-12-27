// Runs every Node check of the Collider in turn: the kernel against its references, the
// readers of the views and the registry of the player. The replay of the published
// archives reads their files: set LIR_ARCHIVES to the folder of the release to include it.
// The same folder then checks every run identifier of the registry against its manifest.
//
//   node tools/test.mjs
//   LIR_ARCHIVES=DIR node tools/test.mjs
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

const tools = fileURLToPath(new URL('.', import.meta.url));
const archives = process.env.LIR_ARCHIVES;
const tests = fs.readdirSync(tools).filter(name => name.endsWith('-test.mjs')).sort();
const failed = [];

for (const name of tests) {
  if (name === 'level-view-replay-test.mjs' && !archives) {
    console.log(`skip  ${name}  (set LIR_ARCHIVES to the folder of the release)`);
    continue;
  }
  const args = name === 'level-registry-test.mjs' && archives ? [archives] : [];
  const started = Date.now();
  const run = spawnSync(process.execPath, [tools + name, ...args], {
    encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'],
  });
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  const last = (run.stdout || '').trim().split('\n').at(-1) ?? '';
  if (run.status === 0) {
    console.log(`pass  ${name}  ${seconds} s  ${last.slice(0, 160)}`);
  } else {
    failed.push(name);
    console.log(`FAIL  ${name}  ${seconds} s`);
    process.stdout.write((run.stdout || '').split('\n').slice(-20).join('\n') + '\n');
    process.stdout.write((run.stderr || '').split('\n').slice(-40).join('\n') + '\n');
  }
}
if (failed.length) {
  console.log(`${failed.length} of ${tests.length} checks failed: ${failed.join(', ')}`);
  process.exit(1);
}
console.log('Every check passed.');
