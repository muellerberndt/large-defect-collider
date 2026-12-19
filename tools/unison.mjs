#!/usr/bin/env node
// Command line of the Unison Spindle and Unison Loom kernels (docs/kernel/). Runs either
// law in full, writes and reads its records (home.json, pass.npz, versions.npz) in the
// exact format of the theory repository, re-runs stored records and compares them byte
// for byte, delivers them to named receivers and compares two record folders.
//
//   node tools/unison.mjs run <spindle|loom> <level> <seed> [--out DIR] [--progress]
//   node tools/unison.mjs verify <dir> [--law spindle|loom] [--progress]
//   node tools/unison.mjs reference [--rer PATH] [--progress]
//   node tools/unison.mjs deliver <dir> [--receiver N]...
//   node tools/unison.mjs info <dir>
//   node tools/unison.mjs compare <dir> <dir>
//
// Spindle is the reference law, Loom its control; the two differ only in the free turn of
// the hand. verify takes the law from --law, else from the path (unison_loom or
// unison_spindle), else Spindle. reference re-runs all 32 stored bookings of both laws
// (records/ and clock_replica/records/) and checks their manifests. compare reports the
// first pass at which two runs of the same booking differ and whether their integer
// histories (comparison codes, consent words, reads, seals) agree.
// A usage error prints one line and exits 2; a failed check prints one line and exits 1.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { simulate } from '../docs/kernel/loom.js';
import { settle } from '../docs/kernel/spindle.js';
import { receipts as deliverReceipts } from '../docs/kernel/deliver.js';
import { audit } from '../docs/kernel/versions.js';
import { seamChart } from '../docs/kernel/memory.js';
import { canonical } from '../docs/kernel/canonical.js';
import { sha256Hex } from '../docs/kernel/sha256.js';
import { base64Decode } from '../docs/kernel/deflate.js';
import { toHex } from '../docs/kernel/float.js';
import { npzBytes, readNpzBytes } from '../docs/kernel/npz.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const LDC = path.dirname(HERE);
const LAWS_DIR = path.join('model', 'candidate_laws');

export const LAWS = {
  spindle: { name: 'Unison Spindle', run: settle, folder: 'unison_spindle' },
  loom: { name: 'Unison Loom', run: simulate, folder: 'unison_loom' },
};

// The stored bookings of the theory repository, per law: records/ (loom.BOOKINGS) and
// clock_replica/records/ (eight Level 2 replicas of the clock trial).
export const STORED = [
  { set: 'records', names: ['L1-6092', 'L1-7092', 'L1-8092', 'L1-9092', 'L2-6093', 'L2-7093', 'L2-8093', 'L2-9093'] },
  { set: path.join('clock_replica', 'records'), names: ['L2-106093', 'L2-107093', 'L2-108093', 'L2-109093', 'L2-110093', 'L2-111093', 'L2-112093', 'L2-113093'] },
];

class UsageError extends Error {}
export class CheckError extends Error {}

const inflate = (bytes) => new Uint8Array(zlib.inflateSync(bytes));
const inflateRaw = (bytes) => new Uint8Array(zlib.inflateRawSync(bytes));
const bytesOf = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);

// --- records ------------------------------------------------------------------------------

// home.json as loom.generate writes it: json.dumps(log, sort_keys=True,
// separators=(',', ':')) plus a newline.
export const homeText = (log) => canonical(log) + '\n';

export function passArrays(tape) {
  const out = {};
  for (const k of ['lo', 'hi', 'rate', 'close']) out[k] = { descr: '<f8', shape: tape[k].shape, data: tape[k].data };
  return out;
}

export function versionArrays(book, n) {
  return {
    hand: { descr: '|i1', shape: book.handShape, data: book.hand },
    seal: { descr: '<i4', shape: [n], data: book.seal },
    active_root: { descr: '|u1', shape: [n, 32], data: book.active_root },
    local_root: { descr: '|u1', shape: [n, 32], data: book.local_root },
    passes: { descr: '<i4', shape: [], data: Int32Array.of(book.passes) },
  };
}

// The three files of a run, as bytes.
export function recordFiles(result) {
  const n = result.log.faces.length;
  return {
    'home.json': new TextEncoder().encode(homeText(result.log)),
    'pass.npz': npzBytes(passArrays(result.tape)),
    'versions.npz': npzBytes(versionArrays(result.book, n)),
  };
}

export function writeRecord(dir, result) {
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, bytes] of Object.entries(recordFiles(result))) fs.writeFileSync(path.join(dir, name), bytes);
}

export function readNpz(file) {
  return readNpzBytes(new Uint8Array(fs.readFileSync(file)), inflateRaw);
}

// sphere._codes(log): the comparison records, checked against their digest.
export function recordCodes(log) {
  const codes = log.passes ? inflate(base64Decode(log.records)) : new Uint8Array(0);
  if (sha256Hex(codes) !== log.records_sha256) throw new CheckError('changed comparison stream');
  if (codes.length !== 3 * log.passes * log.faces.length) throw new CheckError('wrong comparison count');
  return codes;
}

// A stored record as the kernel holds it: { text, log, codes, tape, book, pass, versions }.
export function loadRecord(dir) {
  const text = fs.readFileSync(path.join(dir, 'home.json'), 'utf8');
  const log = JSON.parse(text);
  const pass = readNpz(path.join(dir, 'pass.npz'));
  const ver = readNpz(path.join(dir, 'versions.npz'));
  const tape = {};
  for (const k of ['lo', 'hi', 'rate', 'close']) {
    if (!pass[k]) throw new CheckError(`pass.npz has no ${k}`);
    tape[k] = { data: pass[k].data, shape: pass[k].shape };
  }
  for (const k of ['hand', 'seal', 'active_root', 'local_root', 'passes']) if (!ver[k]) throw new CheckError(`versions.npz has no ${k}`);
  const book = {
    hand: ver.hand.data,
    handShape: ver.hand.shape,
    seal: ver.seal.data,
    active_root: ver.active_root.data,
    local_root: ver.local_root.data,
    passes: ver.passes.data[0],
  };
  return { text, log, codes: recordCodes(log), tape, book, pass, versions: ver };
}

// --- comparison ---------------------------------------------------------------------------

// Two arrays element by element: identical bytes, the first differing element and, for
// float64, the largest absolute deviation.
export function compareArrays(name, a, b) {
  const out = { name, identical: true, first: null, maxDeviation: 0, firstPass: null };
  if (a.descr !== b.descr || a.shape.join(',') !== b.shape.join(',')) {
    out.identical = false;
    out.first = `${name}: ${a.descr} (${a.shape}) != ${b.descr} (${b.shape})`;
    return out;
  }
  const row = a.shape.length ? a.data.length / a.shape[0] : a.data.length;
  for (let k = 0; k < a.data.length; k++) {
    const x = a.data[k];
    const y = b.data[k];
    if (Object.is(x, y)) continue;
    out.identical = false;
    if (out.first === null) {
      const idx = [];
      let r = k;
      for (let d = a.shape.length - 1; d >= 0; d--) {
        idx.unshift(r % a.shape[d]);
        r = Math.floor(r / a.shape[d]);
      }
      const show = (v) => (a.descr === '<f8' ? `${v} (0x${toHex(v)})` : String(v));
      out.first = `${name}[${idx.join(',')}]: ${show(x)} != ${show(y)}`;
      out.firstPass = a.shape.length ? Math.floor(k / row) : 0;
    }
    if (a.descr === '<f8') {
      const d = Math.abs(x - y);
      if (!(d <= out.maxDeviation)) out.maxDeviation = d;
    }
  }
  return out;
}

// Every file of a run against a stored record: byte identity per file, then per array
// identity (discrete arrays) and the largest float deviation.
export function compareRecord(result, stored, files = recordFiles(result), storedBytes = null) {
  const n = result.log.faces.length;
  const report = { files: {}, arrays: [], discreteIdentical: true, maxDeviation: 0, firstPass: null, first: null };
  for (const name of ['home.json', 'pass.npz', 'versions.npz']) {
    const theirs = storedBytes ? storedBytes[name] : null;
    report.files[name] = theirs ? sha256Hex(files[name]) === sha256Hex(theirs) : null;
  }
  const text = homeText(result.log);
  report.homeIdentical = text === stored.text;
  if (!report.homeIdentical) {
    let i = 0;
    while (i < text.length && text[i] === stored.text[i]) i++;
    report.first = `home.json differs at byte ${i}`;
    report.discreteIdentical = false;
  }
  const mine = { ...passArrays(result.tape), ...versionArrays(result.book, n) };
  for (const [k, a] of Object.entries(mine)) {
    const theirs = stored.pass[k] || stored.versions[k];
    if (!theirs) {
      report.discreteIdentical = false;
      report.first = report.first || `stored record has no ${k}`;
      continue;
    }
    const c = compareArrays(k, a, theirs);
    report.arrays.push(c);
    if (a.descr === '<f8') report.maxDeviation = Math.max(report.maxDeviation, c.maxDeviation);
    else if (!c.identical) report.discreteIdentical = false;
    if (!c.identical) {
      report.first = report.first || c.first;
      if (c.firstPass !== null && k in passArrays(result.tape)) {
        report.firstPass = report.firstPass === null ? c.firstPass : Math.min(report.firstPass, c.firstPass);
      }
    }
  }
  report.identical = Object.values(report.files).every((v) => v === true);
  return report;
}

// --- one stored booking -------------------------------------------------------------------

export function lawOf(dir, given) {
  if (given) {
    if (!LAWS[given]) throw new UsageError('law must be spindle or loom');
    return given;
  }
  const full = path.resolve(dir);
  if (full.includes(`${path.sep}unison_loom${path.sep}`)) return 'loom';
  return 'spindle';
}

// The manifest row of loom.verify for a record folder, if the folder sits in a
// records/ folder next to a manifest.json.
function manifestRow(dir) {
  const file = path.join(path.dirname(path.resolve(dir)), '..', 'manifest.json');
  if (!fs.existsSync(file)) return null;
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
  return manifest[path.basename(path.resolve(dir))] || null;
}

// unison_dwell.read.receive and the checks of loom.verify on a record: delivery to homes
// 0 and n - 1 with the corner bundle, the same active digest, versions.audit and the
// manifest row (writes, strict, signs, receipts, file digests).
export function deliverAndAudit(stored, dir, row = null) {
  const { log, codes, tape, book } = stored;
  const n = log.faces.length;
  const delivered = deliverReceipts(log, codes, tape, book, [0, n - 1]);
  if (delivered[0].active_sha256 !== delivered[1].active_sha256) throw new CheckError('disagreement between receivers 0 and ' + (n - 1));
  const T = log.passes;
  // dwell.read.receive delivers with the corner bundle: rate holds four readings a corner.
  if (tape.rate.shape.length !== 3 || tape.rate.shape[2] !== 4) throw new CheckError('invalid packet column');
  if (log.final_loads.includes(0) && log.final_loads.includes(2)) throw new CheckError('wrong assembly');
  audit(log, codes, tape, book, seamChart(log.faces).slots);
  let signs = 0;
  for (let q = 0; q < T * n; q++) if (book.hand[q] !== 0) signs++;
  const files = {};
  for (const f of ['home.json', 'versions.npz', 'pass.npz']) files[f] = sha256Hex(new Uint8Array(fs.readFileSync(path.join(dir, f))));
  const mine = { writes: T, strict: log.strict_repairs, signs, receipts: delivered, files };
  // The clock replica manifests carry no signs column; every column a row has is checked.
  const checked = row ? Object.keys(row) : [];
  for (const k of checked) {
    if (!(k in mine)) throw new CheckError(`manifest column ${k} is not known`);
    if (canonical(row[k]) !== canonical(mine[k])) throw new CheckError(`manifest ${k}: ${canonical(mine[k])} != ${canonical(row[k])}`);
  }
  return { delivered, row: mine, manifest: checked };
}

// Re-run the booking of a stored record with the given law and compare everything.
export function checkStored(dir, { law, name = path.basename(dir), progress = null } = {}) {
  const stored = loadRecord(dir);
  const { level, seed } = stored.log;
  const t0 = performance.now();
  const result = LAWS[law].run(level, seed, { inflate, progress });
  const seconds = (performance.now() - t0) / 1000;
  const storedBytes = {};
  for (const f of ['home.json', 'pass.npz', 'versions.npz']) storedBytes[f] = new Uint8Array(fs.readFileSync(path.join(dir, f)));
  const cmp = compareRecord(result, stored, recordFiles(result), storedBytes);
  let extra;
  try {
    extra = deliverAndAudit(stored, dir, manifestRow(dir));
  } catch (err) {
    return { ok: false, cmp, seconds, line: `FAIL ${name}: ${err.message}` };
  }
  const head = `${name} (${LAWS[law].name}): level ${level} seed ${seed} passes ${result.log.passes} strict ${result.log.strict_repairs} seal ${result.book.seal[0]}`;
  if (!cmp.identical) {
    const where = cmp.firstPass === null ? '' : `; first differing pass ${cmp.firstPass + 1}`;
    const kind = cmp.discreteIdentical ? `discrete identical, largest float deviation ${cmp.maxDeviation}` : 'discrete records differ';
    return { ok: false, cmp, seconds, line: `FAIL ${head}: ${cmp.first}; ${kind}${where}` };
  }
  const tail = `home.json, pass.npz and versions.npz byte-identical; audit passes; receipts of homes 0 and ${stored.log.faces.length - 1} agree (active ${extra.delivered[0].active_sha256.slice(0, 16)})${extra.manifest.length ? `; manifest ${extra.manifest.join(', ')} equal` : ''}; ${seconds.toFixed(2)} s`;
  return { ok: true, cmp, seconds, line: `OK ${head}: ${tail}`, result };
}

export function rerPath(arg) {
  const probe = path.join(LAWS_DIR, 'unison_spindle', 'law.py');
  const candidates = arg ? [arg] : [process.env.OPH_RER, path.join(LDC, '..', 'reverse-engineering-reality')].filter(Boolean);
  for (const c of candidates) if (fs.existsSync(path.join(c, probe))) return path.resolve(c);
  throw new UsageError('theory repository not found; pass --rer PATH or set OPH_RER');
}

// All 32 stored bookings: [law, label, folder].
export function storedBookings(rer) {
  const out = [];
  for (const law of ['spindle', 'loom']) {
    for (const { set, names } of STORED) {
      for (const name of names) out.push([law, `${law} ${set.replace(path.sep, '/')}/${name}`, path.join(rer, LAWS_DIR, LAWS[law].folder, set, name)]);
    }
  }
  return out;
}

// --- commands ---------------------------------------------------------------------------

function parseInteger(text, what) {
  if (!/^-?\d+$/.test(text)) throw new UsageError(`${what} must be an integer`);
  return Number(text);
}

function progressPrinter(on) {
  if (!on) return null;
  let last = 0;
  return ({ pass, flag }) => {
    const now = Date.now();
    if (now - last > 1000 || flag !== 3) {
      process.stderr.write(`pass ${pass}${flag !== 3 ? ' (consent word ' + flag + ')' : ''}\n`);
      last = now;
    }
  };
}

function needRecord(dir) {
  for (const f of ['home.json', 'pass.npz', 'versions.npz']) if (!fs.existsSync(path.join(dir, f))) throw new UsageError(`no ${f} in ${dir}`);
}

function cmdRun(args) {
  if (args.length < 3) throw new UsageError('run needs <spindle|loom> <level> <seed>');
  const law = args[0];
  if (!LAWS[law]) throw new UsageError('law must be spindle or loom');
  const level = parseInteger(args[1], 'level');
  const seed = parseInteger(args[2], 'seed');
  if (level < 0 || level > 9) throw new UsageError('level must be 0 to 9');
  if (seed < 0 || !Number.isSafeInteger(seed)) throw new UsageError('seed must be an integer from 0 to 2**53 - 1');
  let out = null;
  let progress = false;
  for (let k = 3; k < args.length; k++) {
    if (args[k] === '--out' && k + 1 < args.length) out = args[++k];
    else if (args[k] === '--progress') progress = true;
    else throw new UsageError('unknown argument ' + args[k]);
  }
  const t0 = performance.now();
  const result = LAWS[law].run(level, seed, { inflate, progress: progressPrinter(progress) });
  const seconds = (performance.now() - t0) / 1000;
  // loom.generate: versions.audit before the files are written.
  audit(result.log, result.codes, result.tape, result.book, seamChart(result.log.faces).slots);
  const n = result.log.faces.length;
  const delivered = deliverReceipts(result.log, result.codes, result.tape, result.book, [0, n - 1]);
  if (delivered[0].active_sha256 !== delivered[1].active_sha256) throw new CheckError('disagreement between receivers');
  if (out) writeRecord(out, result);
  console.log(
    `${LAWS[law].name} level ${level} seed ${seed}: homes ${n} passes ${result.log.passes} strict ${result.log.strict_repairs} ` +
      `seal ${result.book.seal[0]} versions ${result.book.handShape[0]} active ${delivered[0].active_sha256}; ${seconds.toFixed(2)} s${out ? '; wrote ' + out : ''}`,
  );
}

function cmdVerify(args) {
  if (args.length < 1) throw new UsageError('verify needs <dir>');
  const dir = args[0];
  let given = null;
  let progress = false;
  for (let k = 1; k < args.length; k++) {
    if (args[k] === '--law' && k + 1 < args.length) given = args[++k];
    else if (args[k] === '--progress') progress = true;
    else throw new UsageError('unknown argument ' + args[k]);
  }
  needRecord(dir);
  const r = checkStored(dir, { law: lawOf(dir, given), progress: progressPrinter(progress) });
  if (!r.ok) throw new CheckError(r.line);
  console.log(r.line);
}

function cmdReference(args) {
  let rer = null;
  let progress = false;
  for (let k = 0; k < args.length; k++) {
    if (args[k] === '--rer' && k + 1 < args.length) rer = args[++k];
    else if (args[k] === '--progress') progress = true;
    else throw new UsageError('unknown argument ' + args[k]);
  }
  const list = storedBookings(rerPath(rer));
  let failed = 0;
  for (const [law, label, dir] of list) {
    let r;
    try {
      r = checkStored(dir, { law, name: label, progress: progressPrinter(progress) });
    } catch (err) {
      r = { ok: false, line: `FAIL ${label}: ${err.message}` };
    }
    console.log(r.line);
    if (!r.ok) failed++;
  }
  if (failed) throw new CheckError(`${failed} of ${list.length} stored bookings differ`);
  console.log(`all ${list.length} stored bookings re-run byte-identical`);
}

function cmdDeliver(args) {
  if (args.length < 1) throw new UsageError('deliver needs <dir>');
  const dir = args[0];
  const who = [];
  for (let k = 1; k < args.length; k++) {
    if (args[k] === '--receiver' && k + 1 < args.length) who.push(parseInteger(args[++k], 'receiver'));
    else throw new UsageError('unknown argument ' + args[k]);
  }
  needRecord(dir);
  const { log, codes, tape, book } = loadRecord(dir);
  const n = log.faces.length;
  const receivers = who.length ? who : [0, n - 1];
  for (const r of receivers) if (r < 0 || r >= n) throw new UsageError(`receiver must be 0 to ${n - 1}`);
  const delivered = deliverReceipts(log, codes, tape, book, receivers);
  for (const d of delivered) {
    console.log(`receiver ${d.receiver}: last_repair ${d.last_repair} last_receipt ${d.last_receipt} seal ${d.seal} active ${d.active_sha256} local ${d.local_sha256}`);
  }
}

function cmdInfo(args) {
  if (args.length !== 1) throw new UsageError('info needs <dir>');
  const dir = args[0];
  needRecord(dir);
  const { log, book, tape } = loadRecord(dir);
  const n = log.faces.length;
  let lo = Infinity;
  let hi = -Infinity;
  for (const s of book.seal) {
    lo = Math.min(lo, s);
    hi = Math.max(hi, s);
  }
  let reads = 0;
  for (const v of book.hand) if (v !== 0) reads++;
  const files = ['home.json', 'pass.npz', 'versions.npz'].map((f) => `${f} ${sha256Hex(new Uint8Array(fs.readFileSync(path.join(dir, f))))}`);
  console.log(`level ${log.level} seed ${log.seed} homes ${n} seams ${tape.lo.shape[1]} corners ${tape.rate.shape[1]}`);
  console.log(`passes ${log.passes} strict ${log.strict_repairs} consent words ${log.stop_flags.join('')} flood bound ${log.flood.latest_seal_version}`);
  console.log(`versions ${book.handShape[0]} (passes ${book.passes} and ${book.handShape[0] - book.passes} delivery versions) reads ${reads} seals ${lo} to ${hi}`);
  console.log(`law: ${dir.includes('unison_loom') ? 'Unison Loom' : dir.includes('unison_spindle') ? 'Unison Spindle' : 'not named by the folder; home.json and pass.npz are the same for both laws, versions.npz tells them apart'}`);
  for (const f of files) console.log(f);
}

function cmdCompare(args) {
  if (args.length !== 2) throw new UsageError('compare needs <dir> <dir>');
  for (const d of args) needRecord(d);
  const [a, b] = args.map(loadRecord);
  if (a.log.level !== b.log.level || a.log.seed !== b.log.seed) throw new UsageError('the two folders hold different bookings');
  const n = a.log.faces.length;
  const result = { log: a.log, tape: a.tape, book: a.book };
  const cmp = compareRecord(result, b);
  const codesSame = a.codes.length === b.codes.length && a.codes.every((v, i) => v === b.codes[i]);
  const flagsSame = canonical(a.log.stop_flags) === canonical(b.log.stop_flags);
  const handSame = a.book.hand.length === b.book.hand.length && a.book.hand.every((v, i) => v === b.book.hand[i]);
  const sealSame = a.book.seal.every((v, i) => v === b.book.seal[i]);
  // First pass whose comparison codes differ (records are home by home, 3 T per home).
  let firstCodes = null;
  const T = Math.min(a.log.passes, b.log.passes);
  for (let t = 0; t < T && firstCodes === null; t++) {
    for (let i = 0; i < n && firstCodes === null; i++) {
      for (let s = 0; s < 3; s++) {
        if (a.codes[3 * a.log.passes * i + 3 * t + s] !== b.codes[3 * b.log.passes * i + 3 * t + s]) {
          firstCodes = t + 1;
          break;
        }
      }
    }
  }
  console.log(`booking level ${a.log.level} seed ${a.log.seed}: passes ${a.log.passes} and ${b.log.passes}`);
  console.log(`home.json ${cmp.homeIdentical ? 'identical' : 'differs'}; comparison codes ${codesSame ? 'identical' : 'differ from pass ' + firstCodes}; consent words ${flagsSame ? 'identical' : 'differ'}; reads ${handSame ? 'identical' : 'differ'}; seals ${sealSame ? 'identical' : 'differ'}`);
  for (const c of cmp.arrays) {
    const pass = c.firstPass !== null && ['lo', 'hi', 'rate', 'close'].includes(c.name) ? ` from pass ${c.firstPass + 1}` : '';
    console.log(`${c.name}: ${c.identical ? 'identical' : 'differs' + pass + (c.maxDeviation ? `, largest deviation ${c.maxDeviation}` : '') + '; first ' + c.first}`);
  }
  if (!cmp.homeIdentical || cmp.arrays.some((c) => !c.identical)) throw new CheckError('the two records differ');
}

const USAGE =
  'usage: unison.mjs run <spindle|loom> <level> <seed> [--out DIR] [--progress] | verify <dir> [--law spindle|loom] [--progress] | reference [--rer PATH] [--progress] | deliver <dir> [--receiver N]... | info <dir> | compare <dir> <dir>';

export function main(argv) {
  const [command, ...args] = argv;
  try {
    const commands = { run: cmdRun, verify: cmdVerify, reference: cmdReference, deliver: cmdDeliver, info: cmdInfo, compare: cmdCompare };
    if (!commands[command]) throw new UsageError(command ? 'unknown command ' + command : '');
    commands[command](args);
    return 0;
  } catch (err) {
    if (err instanceof UsageError) {
      console.error(err.message ? `${USAGE} (${err.message})` : USAGE);
      return 2;
    }
    console.error(err instanceof CheckError ? err.message : `FAIL ${err.message}`);
    return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
