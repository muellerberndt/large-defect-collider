// Replays every published history of the rule alone from local copies of the
// archives with docs/kernel/level-indexed/replay.js, the code the page runs in
// its worker. Checks every array, the history fingerprint, the counts of the
// law's manifest, the journals of the law's own engine.py and the controls.
// Each archive replays in its own process, which reports time and peak memory.
//
//   node tools/level-view-replay-test.mjs DIR       DIR holds runs/<RUN-ID>/<file>.npz
//   LIR_ARCHIVES=DIR node tools/level-view-replay-test.mjs
//   node tools/level-view-replay-test.mjs --write-data   rewrite replay-data.json from the fixture
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';
import * as R from '../docs/kernel/level-indexed/replay.js';
import {settle} from '../docs/kernel/level-indexed/kernel.js';

const here = path => new URL(path, import.meta.url);
const FIXTURE = '../fixtures/level-indexed/replay/';
const DATA = '../docs/kernel/level-indexed/replay-data.json';
const MANIFEST_SHA256 = 'd87655fa536484fd69fcf528ffc9524c7f08d5472c1f995b616b392559659526';
// Run identifiers of the release 20261227-lir-v1 for the ten canonical archives.
const RUN_IDS = {
  'level-0.npz': 'LIR-01-WHOLE-L0', 'level-1.npz': 'LIR-01-WHOLE-L1', 'level-2.npz': 'LIR-01-WHOLE-L2',
  'level-3.npz': 'LIR-01-WHOLE-L3', 'level-4.npz': 'LIR-01-WHOLE-L4', 'level-5.npz': 'LIR-01-WHOLE-L5',
  'level-202.npz': 'LIR-01-PATCH-202', 'level-202-mute-fifth.npz': 'LIR-01-PATCH-202-MUTE-FIFTH',
  'level-4-reverse-priority.npz': 'LIR-01-WHOLE-L4-REVERSE-PRIORITY',
  'level-0-placement-12.npz': 'LIR-01-WHOLE-L0-PLACEMENT-12',
};
// A phone replays a history whose journal holds at most this many bytes. The
// measured peak memory and time per archive are printed below and in the report.
const PHONE_JOURNAL_BYTES = 64e6;

const bytesOf = buf => new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const readFixture = name => fs.readFileSync(here(FIXTURE + name));

function pageData() {
  const raw = readFixture('manifest.json');
  assert.equal(sha(raw), MANIFEST_SHA256, 'manifest fixture');
  const manifest = JSON.parse(raw);
  assert.equal(manifest.format, R.FORMAT);
  assert.equal(manifest.law, R.LAW);
  return {
    format: manifest.format, law: manifest.law, release: '20261227-lir-v1',
    manifest: {bytes: raw.length, sha256: MANIFEST_SHA256},
    phone: {journalBytes: PHONE_JOURNAL_BYTES},
    runs: manifest.files.map(f => ({
      id: RUN_IDS[f.file], file: f.file, path: `runs/${RUN_IDS[f.file]}/${f.file}`, bytes: f.bytes,
      sha256: f.sha256, history: f.history, settings: f.settings, homes: f.homes, payments: f.payments,
      absorbed: f.absorbed, journalBytes: f.journalBytes, credits: f.credits,
      browser: f.journalBytes <= PHONE_JOURNAL_BYTES,
    })),
  };
}

const args = process.argv.slice(2);
if (args[0] === '--write-data') {
  fs.writeFileSync(here(DATA), JSON.stringify(pageData(), null, 1) + '\n');
  console.log('wrote', fileURLToPath(here(DATA)));
  process.exit(0);
}

// ------------------------------------------------- one archive, one process
if (args[0] === '--one') {
  const [, id, dir] = args;
  const data = JSON.parse(fs.readFileSync(here(DATA)));
  const run = data.runs.find(r => r.id === id);
  const base = process.resourceUsage().maxRSS;
  const buf = fs.readFileSync(`${dir}/${run.path}`);
  const stages = [], t0 = performance.now();
  const result = await R.replayBuffer(bytesOf(buf), run, {
    onStage: s => stages.push([s, Math.round(performance.now() - t0)]),
  });
  const ms = performance.now() - t0, peak = process.resourceUsage().maxRSS;
  const {arrayBuffers} = process.memoryUsage();
  // The journals of the law's engine, read from the fixture after the measurement.
  const fixture = JSON.parse(zlib.gunzipSync(readFixture('journals.json.gz')));
  const own = fixture.archives[run.file];
  let entries = 0, registers = 0;
  if (own) {
    assert.equal(own.history, result.fingerprint.replayed, 'fixture history');
    assert.deepEqual(R.witnesses(result.prepared, result.x), own.report.witnesses, 'witnesses');
    for (const [h, book] of Object.entries(own.journals)) {
      const mine = R.journal(result.prepared, result.x, Number(h));
      assert.equal(mine.length, book.length, `journal length of ${h}`);
      for (let v = 0; v < book.length; v++) assert.deepEqual(mine[v], book[v], `${run.file} register ${h} version ${v}`);
      entries += book.length;
      registers++;
    }
    for (const [side, h] of [0, result.prepared.bea].entries()) {
      const s = R.registerSummary(result.prepared, result.x, h), r = own.report.readers[side];
      assert.deepEqual([s.address, s.clock], [r.address, r.clock], 'reader summary');
    }
    assert.equal(own.report.payments, result.counts.payments);
    assert.equal(own.report.absorbed, result.counts.absorbed);
    assert.equal(own.report.historyDigest, result.fingerprint.replayed);
  }
  process.stdout.write(JSON.stringify({
    summary: R.summarize(result), ms, stages, peakRSS: peak, baseRSS: base, arrayBuffers,
    journal: {entries, registers},
  }));
  process.exit(0);
}

// ------------------------------------------------------------- the checks
let checks = 0;
const ok = (value, text) => { assert.ok(value, text); checks++; };
const equal = (a, b, text) => { assert.deepEqual(a, b, text); checks++; };
const throwsWith = async (fn, pattern, text) => { await assert.rejects(async () => fn(), pattern, text); checks++; };

// Incremental SHA-256 against node:crypto, with odd chunk sizes.
for (const size of [0, 1, 55, 56, 63, 64, 65, 119, 120, 127, 128, 1000, 70001]) {
  const data = new Uint8Array(size).map((_, i) => (i * 131 + size) & 255);
  const want = sha(data), h = new R.Sha256();
  for (let p = 0, step = 1; p < size; p += step, step = (step * 7 + 3) % 97 + 1) h.update(data.subarray(p, p + step));
  equal([R.sha256Hex(data), h.hex()], [want, want], `SHA-256 of ${size} bytes`);
}

// The page data is the law's manifest with the run identifiers and the phone rule.
const data = pageData();
equal(JSON.parse(fs.readFileSync(here(DATA))), data, 'replay-data.json is written from the manifest fixture');
equal(data.runs.map(r => r.id), Object.values(RUN_IDS), 'ten runs in manifest order');
const fixture = JSON.parse(zlib.gunzipSync(readFixture('journals.json.gz')));
const kernelSHA = JSON.parse(readFixture('manifest.json')).kernelSHA256;
for (const f of ['engine.py', 'opening.py', 'screen.py']) equal(fixture.sources[f], kernelSHA[f], `journal fixture made with ${f}`);

const dir = args[0] ?? process.env.LIR_ARCHIVES;
if (!dir || !fs.existsSync(dir)) {
  console.error('Give the folder that holds runs/<RUN-ID>/<file>.npz as the first argument or as LIR_ARCHIVES.');
  process.exit(2);
}
const load = run => {
  const buf = fs.readFileSync(`${dir}/${run.path}`);
  equal([buf.length, sha(buf)], [run.bytes, run.sha256], `local copy of ${run.id}`);
  return bytesOf(buf);
};

// Controls on the smallest history. Every one of them must be able to fail.
const L0 = data.runs[0], l0 = load(L0);
const eager = await R.readArchive(l0);
const meta = R.archiveMetadata(eager);
const p0 = R.openingFromArchive(eager, meta);
equal(p0.options, {stock: 4, mute: false, reverse: false}, 'kernel settings of the standard run');
equal([p0.collectors, p0.working, p0.bea], [[38, 39], 38, 11], 'collectors, working registers and Bea');
const plain = await R.replayArchive(eager);
ok(plain.reproduced, 'an eagerly read archive reproduces');
const clone = (arrays, name, change) => {
  const a = arrays[name], data2 = Array.isArray(a.data) ? a.data.slice() : a.data.slice();
  change(data2);
  const bytes = Array.isArray(data2) ? a.bytes : new Uint8Array(data2.buffer);
  return {...arrays, [name]: {...a, data: data2, bytes}};
};
const withMeta = (arrays, change) => {
  const m = JSON.parse(arrays.metadata.data[0]);
  change(m);
  return {...arrays, metadata: {...arrays.metadata, data: [JSON.stringify(m)]}};
};
// A changed stored array is found at its first differing element.
{
  const r = await R.replayArchive(clone(eager, 'credit', d => { d[7] += 1n; }));
  const bad = r.fields.filter(f => !f.equal);
  equal(bad.map(f => [f.name, f.difference.at, f.difference.stored, f.difference.replayed]),
    [['credit', [7], String(plain.x.credit[7] + 1n), String(plain.x.credit[7])]], 'a changed credit is found');
  ok(!r.reproduced && r.fingerprint.equal, 'the fingerprint of the replay still equals the stated one');
}
{
  // A streamed journal with one changed byte, delivered in three pieces.
  const tape = eager.tape.bytes.slice();
  tape[4000] ^= 8;
  const piece = [0, 1500, 4001, tape.length];
  const streamed = {...eager, tape: {deferred: true, stream: async (onHeader, onBody) => {
    onHeader({descr: '|u1', shape: [tape.length]});
    for (let i = 0; i < 3; i++) onBody(tape.subarray(piece[i], piece[i + 1]), piece[i]);
  }}};
  const r = await R.replayArchive(streamed);
  const bad = r.fields.filter(f => !f.equal);
  equal(bad.map(f => [f.name, f.difference.index, f.difference.stored]), [['tape', 4000, String(tape[4000])]],
    'a changed journal byte is found in a streamed member');
}
{
  const r = await R.replayArchive(withMeta(eager, m => { m.history = m.history.replace(/^./, c => (c === '0' ? '1' : '0')); }));
  ok(!r.reproduced && !r.fingerprint.equal && r.fields.every(f => f.equal), 'a changed stated fingerprint is found');
}
{
  // The mute and priority settings reach the journal: flipping either changes the tape.
  for (const [setting, change] of [['mute', {mute: true}], ['reverse', {reverse: true}]]) {
    const x = settle(p0.opening, {...p0.options, ...change});
    const same = x.tape.length === plain.x.tape.length && x.tape.every((v, i) => v === plain.x.tape[i]);
    ok(!same && x.payments === plain.x.payments, `flipping ${setting} keeps the payments and changes the journal`);
  }
}
// Archives that hold something the kernel cannot settle.
const refuse = [
  [{...eager, grantReceipts: eager.direct}, /grantReceipts/],
  [withMeta(eager, m => { m.settings.grants = [3]; }), /setting grants/],
  [withMeta(eager, m => { m.law = 'another/1'; }), /written by another/],
  [clone(eager, 'opening_stock', d => { d[5] = 6; }), /opens with 6 units/],
  [clone(eager, 'opening_stock', d => d.forEach((v, i) => { if (v) d[i] = 5; })), /funds 1 to 4/],
  [clone(eager, 'opening_mask', d => { d[3] = 2; }), /Register 3 opens with labels 2/],
  [clone(eager, 'priority', d => { [d[0], d[1]] = [d[1], d[0]]; }), /Receiver 0 lists its senders/],
  [clone(eager, 'opening_hand', d => { d[2] = 3; }), /hand lies outside/],
  [Object.fromEntries(Object.entries(eager).filter(([k]) => k !== 'front')), /lacks front/],
  [{...eager, near: {...eager.near, dtype: '<i8'}}, /near has type <i8/],
  [withMeta(eager, m => { m.bea = 13; }), /Bea is no contact/],
];
for (const [arrays, pattern] of refuse) {
  await throwsWith(() => R.openingFromArchive(arrays), pattern, String(pattern));
}
await throwsWith(() => R.readArchive(l0.subarray(0, l0.length - 30)), /no zip archive|Broken zip/, 'a truncated archive');
await throwsWith(() => R.replayBuffer(l0.subarray(100)), /zip/, 'a cut archive');
{
  const r = await R.replayBuffer(l0, {...L0, sha256: '0'.repeat(64)});
  ok(r.reproduced && r.published === false, 'a file other than the listed one is no published file');
}

// ------------------------------------------- the ten histories, one per process
const rows = [];
let entries = 0, journalRegisters = 0;
for (const run of data.runs) {
  load(run);
  const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--one', run.id, dir],
    {encoding: 'utf8', maxBuffer: 1 << 26});
  if (child.status !== 0) {
    console.error(child.stderr);
    throw Error('The replay of ' + run.id + ' failed');
  }
  const out = JSON.parse(child.stdout), s = out.summary;
  equal(s.fields.map(f => f.name), R.ORDER, `${run.id}: every array of the fingerprint`);
  equal(s.fields.filter(f => !f.equal).map(f => f.name), [], `${run.id}: every array equal`);
  equal([s.reproduced, s.published], [true, true], `${run.id}: reproduced and published`);
  equal([s.fingerprint.replayed, s.fingerprint.stored, s.fingerprint.listed], [run.history, run.history, run.history],
    `${run.id}: fingerprint`);
  equal([s.file.bytes, s.file.sha256], [run.bytes, run.sha256], `${run.id}: file`);
  equal([s.counts.homes, s.counts.payments, s.counts.absorbed, s.counts.entries, s.counts.credits],
    [run.homes, run.payments, run.absorbed, run.journalBytes, run.credits], `${run.id}: counts of the manifest`);
  equal(s.counts.paired * 2 + s.counts.absorbed, s.counts.entries, `${run.id}: each paired payment writes two entries`);
  equal(s.settings, run.settings, `${run.id}: settings`);
  equal(s.kernel, {stock: run.settings.stock, mute: run.settings.mute_fifth, reverse: run.settings.reverse_priority},
    `${run.id}: kernel settings`);
  entries += out.journal.entries;
  journalRegisters += out.journal.registers;
  rows.push({run, out});
}
ok(entries > 0 && journalRegisters === Object.values(fixture.archives).reduce((n, a) => n + Object.keys(a.journals).length, 0),
  'every journal of the fixture compared');

// Decimal megabytes, as on the page: 1 MB = 1e6 bytes. maxRSS is reported by Node in kibibytes.
const mb = v => (v / 1e6).toFixed(1);
console.log('run                               homes    payments  archive MB  journal MB  settle s  total s  peak RSS MB  phone');
for (const {run, out} of rows) {
  const settled = out.stages.find(s => s[0] === 'compare')[1] - out.stages.find(s => s[0] === 'settle')[1];
  console.log([run.id.padEnd(33), String(run.homes).padStart(5), String(run.payments).padStart(11),
    mb(run.bytes).padStart(11), mb(run.journalBytes).padStart(11), (settled / 1000).toFixed(1).padStart(9),
    (out.ms / 1000).toFixed(1).padStart(8), (out.peakRSS * 1024 / 1e6).toFixed(0).padStart(12),
    run.browser ? '  replay' : '  download'].join(''));
}
console.log(`level-view-replay: ${rows.length} of ${data.runs.length} histories reproduced field by field ` +
  `(${R.ORDER.length} arrays and the fingerprint each), ${entries} journal entries equal the engine's, ${checks} checks`);
