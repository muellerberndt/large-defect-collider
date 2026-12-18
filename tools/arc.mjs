#!/usr/bin/env node
// Command line of the Unison Arc kernel (docs/arc/kernel/). Runs the law, writes and reads
// the records (home.json, pass.npz, versions.npz), checks stored records bit for bit,
// delivers to named receivers and writes the compact replay files of replay.js.
//
//   node tools/arc.mjs run <level> <seed> [--pulse V,SITE,P]... [--series] [--out DIR]
//   node tools/arc.mjs verify <dir> [--series]
//   node tools/arc.mjs reference [--rer PATH]
//   node tools/arc.mjs deliver <dir> [--receiver N]...
//   node tools/arc.mjs export <dir> <outdir>
//
// --pulse V,SITE,P adds a launch of momentum P at version V on corner SITE ("home" is the
// first corner of home 0). Without --pulse a run takes the launches of the stored runs
// (one pulse of 2**18 at version 1 on that corner at Level 3, none below); --pulse none
// removes them. --series runs the Series meter (Level 3). A usage error prints one line
// and exits 2; a failed check prints one line and exits 1.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Arc, Series, RUNS, SERIES_SEED, standardLaunches, simulate } from '../docs/arc/kernel/arc.js';
import { receipts as deliverReceipts } from '../docs/arc/kernel/deliver.js';
import { audit } from '../docs/arc/kernel/versions.js';
import { seamChart } from '../docs/arc/kernel/memory.js';
import { canonical } from '../docs/arc/kernel/canonical.js';
import { homeText, replayFiles } from '../docs/arc/kernel/replay.js';
import { sha256Hex } from '../docs/arc/kernel/sha256.js';
import { base64Decode } from '../docs/arc/kernel/deflate.js';
import { toHex } from '../docs/arc/kernel/float.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const LDC = path.dirname(HERE);
export { homeText };
const RECORDS = path.join('model', 'candidate_laws', 'unison', 'round_screen', 'records');
export const REFERENCE = [...RUNS.map(([level, seed]) => ({ name: String(seed), level, seed })), { name: 'series', level: 3, seed: SERIES_SEED }];

class UsageError extends Error {}
class CheckError extends Error {}

// --- .npy and .npz ------------------------------------------------------------------------

const TYPES = {
  '<f8': Float64Array,
  '<i4': Int32Array,
  '|i1': Int8Array,
  '|u1': Uint8Array,
  '<i8': BigInt64Array,
  '|b1': Uint8Array,
};

function npyHeader(descr, shape) {
  const repr = shape.length === 0 ? '()' : shape.length === 1 ? `(${shape[0]},)` : `(${shape.join(', ')})`;
  let header = `{'descr': '${descr}', 'fortran_order': False, 'shape': ${repr}, }`;
  if (shape.length) header += ' '.repeat(21 - String(shape[0]).length);
  const hlen = header.length + 1;
  const pad = 64 - ((10 + hlen) % 64);
  const text = header + ' '.repeat(pad) + '\n';
  const out = Buffer.alloc(10 + text.length);
  out.write('\x93NUMPY', 0, 'latin1');
  out[6] = 1;
  out[7] = 0;
  out.writeUInt16LE(text.length, 8);
  out.write(text, 10, 'latin1');
  return out;
}

export function npyBytes({ descr, shape, data }) {
  const count = shape.reduce((a, b) => a * b, 1);
  if (data.length !== count) throw new Error('array size does not match its shape');
  return Buffer.concat([npyHeader(descr, shape), Buffer.from(data.buffer, data.byteOffset, data.byteLength)]);
}

export function parseNpy(buf) {
  if (buf.toString('latin1', 0, 6) !== '\x93NUMPY') throw new Error('not a .npy entry');
  const major = buf[6];
  const hlen = major === 1 ? buf.readUInt16LE(8) : buf.readUInt32LE(8);
  const start = major === 1 ? 10 : 12;
  const header = buf.toString('latin1', start, start + hlen);
  const descr = /'descr':\s*'([^']+)'/.exec(header)[1];
  if (/'fortran_order':\s*True/.test(header)) throw new Error('Fortran order is not read');
  const shapeText = /'shape':\s*\(([^)]*)\)/.exec(header)[1];
  const shape = shapeText.split(',').map((s) => s.trim()).filter(Boolean).map(Number);
  const Type = TYPES[descr];
  if (!Type) throw new Error('unsupported dtype ' + descr);
  const count = shape.reduce((a, b) => a * b, 1);
  const bytes = buf.subarray(start + hlen, start + hlen + count * Type.BYTES_PER_ELEMENT);
  const data = new Type(count);
  new Uint8Array(data.buffer).set(bytes);
  return { descr, shape, data };
}

const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(bytes) {
  let c = -1;
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

// np.load reads this zip of .npy entries (deflated, dated 1980-01-01 for reproducible files).
export function writeNpz(file, arrays) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const [name, array] of Object.entries(arrays)) {
    const raw = npyBytes(array);
    const packed = zlib.deflateRawSync(raw, { level: 6 });
    if (raw.length >= 0xffffffff || offset >= 0xffffffff) throw new Error('archive beyond 4 GiB');
    const fname = Buffer.from(name + '.npy');
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0x21, 12);
    const crc = crc32(raw);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(fname.length, 26);
    local.writeUInt16LE(0, 28);
    const head = Buffer.alloc(46);
    head.writeUInt32LE(0x02014b50, 0);
    head.writeUInt16LE(20, 4);
    head.writeUInt16LE(20, 6);
    head.writeUInt16LE(0, 8);
    head.writeUInt16LE(8, 10);
    head.writeUInt16LE(0, 12);
    head.writeUInt16LE(0x21, 14);
    head.writeUInt32LE(crc, 16);
    head.writeUInt32LE(packed.length, 20);
    head.writeUInt32LE(raw.length, 24);
    head.writeUInt16LE(fname.length, 28);
    head.writeUInt32LE(0x01800000, 38); // -rw------- as Unix attributes
    head.writeUInt32LE(offset, 42);
    central.push(head, fname);
    parts.push(local, fname, packed);
    offset += local.length + fname.length + packed.length;
  }
  const dir = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  const count = Object.keys(arrays).length;
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  fs.writeFileSync(file, Buffer.concat([...parts, dir, end]));
}

// Entries of a zip written by np.savez or np.savez_compressed (ZIP64 records included).
export function readNpz(file) {
  const buf = fs.readFileSync(file);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error(file + ' is not a zip archive');
  let entries = buf.readUInt16LE(eocd + 10);
  let cdOffset = buf.readUInt32LE(eocd + 16);
  if ((cdOffset === 0xffffffff || entries === 0xffff) && eocd >= 20 && buf.readUInt32LE(eocd - 20) === 0x07064b50) {
    const z = Number(buf.readBigUInt64LE(eocd - 12));
    entries = Number(buf.readBigUInt64LE(z + 32));
    cdOffset = Number(buf.readBigUInt64LE(z + 48));
  }
  const out = {};
  let p = cdOffset;
  for (let k = 0; k < entries; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('broken central directory in ' + file);
    const method = buf.readUInt16LE(p + 10);
    let csize = buf.readUInt32LE(p + 20);
    let usize = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    let local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    let q = p + 46 + nameLen;
    const extraEnd = q + extraLen;
    while (q + 4 <= extraEnd) {
      const id = buf.readUInt16LE(q);
      const size = buf.readUInt16LE(q + 2);
      if (id === 0x0001) {
        let r = q + 4;
        if (usize === 0xffffffff) { usize = Number(buf.readBigUInt64LE(r)); r += 8; }
        if (csize === 0xffffffff) { csize = Number(buf.readBigUInt64LE(r)); r += 8; }
        if (local === 0xffffffff) { local = Number(buf.readBigUInt64LE(r)); r += 8; }
      }
      q += 4 + size;
    }
    p = extraEnd + commentLen;
    if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error('broken local header in ' + file);
    const dataStart = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const packed = buf.subarray(dataStart, dataStart + csize);
    const raw = method === 8 ? zlib.inflateRawSync(packed) : method === 0 ? packed : null;
    if (!raw || raw.length !== usize) throw new Error('unreadable entry ' + name + ' in ' + file);
    out[name.replace(/\.npy$/, '')] = parseNpy(raw);
  }
  return out;
}

// --- records ---------------------------------------------------------------------------------

export const passArrays = (tape) => ({
  lo: { descr: '<f8', ...tape.lo },
  hi: { descr: '<f8', ...tape.hi },
  rate: { descr: '<f8', ...tape.rate },
  close: { descr: '<f8', ...tape.close },
});

export const versionArrays = (book, n) => ({
  hand: { descr: '|i1', shape: book.handShape, data: book.hand },
  seal: { descr: '<i4', shape: [n], data: book.seal },
  active_root: { descr: '|u1', shape: [n, 32], data: book.active_root },
  local_root: { descr: '|u1', shape: [n, 32], data: book.local_root },
  passes: { descr: '<i4', shape: [], data: Int32Array.of(book.passes) },
});

// The decoded comparison codes of a home.json (n rows of 3 T bytes), checked by digest.
export function recordCodes(log) {
  const raw = log.passes ? zlib.inflateSync(Buffer.from(base64Decode(log.records))) : Buffer.alloc(0);
  const codes = new Uint8Array(raw);
  if (sha256Hex(codes) !== log.records_sha256) throw new CheckError('changed comparison stream');
  if (codes.length !== 3 * log.passes * log.faces.length) throw new CheckError('wrong comparison count');
  return codes;
}

// A stored record as the kernel holds it: { log, codes, tape, book }.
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

// Launches of a stored Arc run, read from its impulse column rate[..., 3].
export function launchesOf(tape) {
  const [T, V, width] = tape.rate.shape;
  if (width !== 4) return null;
  const launches = [];
  for (let t = 0; t < T; t++) {
    for (let c = 0; c < V; c++) {
      const value = tape.rate.data[(t * V + c) * 4 + 3];
      if (value !== 0) launches.push([t + 1, c, value]);
    }
  }
  return launches;
}

// The first element whose bytes differ, with both values (float64 with its bit pattern).
function firstDifference(name, a, b) {
  if (a.descr !== b.descr) return `${name}: dtype ${a.descr} != ${b.descr}`;
  if (a.shape.join(',') !== b.shape.join(',')) return `${name}: shape (${a.shape}) != (${b.shape})`;
  const x = new Uint8Array(a.data.buffer, a.data.byteOffset, a.data.byteLength);
  const y = new Uint8Array(b.data.buffer, b.data.byteOffset, b.data.byteLength);
  if (x.length !== y.length) return `${name}: ${x.length} bytes != ${y.length} bytes`;
  for (let i = 0; i < x.length; i++) {
    if (x[i] === y[i]) continue;
    const k = Math.floor(i / a.data.BYTES_PER_ELEMENT);
    const idx = [];
    let r = k;
    for (let d = a.shape.length - 1; d >= 0; d--) {
      idx.unshift(r % a.shape[d]);
      r = Math.floor(r / a.shape[d]);
    }
    const show = (v) => (a.descr === '<f8' ? `${v} (0x${toHex(v)})` : String(v));
    return `${name}[${idx.join(',')}]: kernel ${show(a.data[k])} != stored ${show(b.data[k])}`;
  }
  return null;
}

// Every byte of home.json and every array of pass.npz and versions.npz; null if identical.
export function compareRecord(result, stored) {
  const text = homeText(result.log);
  if (text !== stored.text) {
    let i = 0;
    while (i < text.length && text[i] === stored.text[i]) i++;
    return `home.json differs at byte ${i}: kernel ${JSON.stringify(text.slice(i, i + 40))} stored ${JSON.stringify(stored.text.slice(i, i + 40))}`;
  }
  const n = result.log.faces.length;
  for (const [file, mine, theirs] of [
    ['pass.npz', passArrays(result.tape), stored.pass],
    ['versions.npz', versionArrays(result.book, n), stored.versions],
  ]) {
    const names = Object.keys(mine).sort().join(',');
    if (names !== Object.keys(theirs).sort().join(',')) return `${file}: arrays ${names} != ${Object.keys(theirs).sort().join(',')}`;
    for (const k of Object.keys(mine)) {
      const d = firstDifference(`${file} ${k}`, mine[k], theirs[k]);
      if (d) return d;
    }
  }
  return null;
}

// --- replay files ------------------------------------------------------------------------

function writeFiles(dir, files) {
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    const bytes = typeof content === 'string' ? content : Buffer.from(content.buffer, content.byteOffset, content.byteLength);
    fs.writeFileSync(path.join(dir, name), bytes);
  }
}

// --- commands --------------------------------------------------------------------------

function parseInteger(text, what) {
  if (!/^-?\d+$/.test(text)) throw new UsageError(`${what} must be an integer`);
  return Number(text);
}

function parsePulse(text) {
  const parts = text.split(',');
  if (parts.length !== 3) throw new UsageError('--pulse takes V,SITE,P');
  const when = parseInteger(parts[0], 'pulse version');
  const site = parts[1] === 'home' ? null : parseInteger(parts[1], 'pulse site');
  const value = Number(parts[2]);
  if (!Number.isFinite(value) || parts[2].trim() === '') throw new UsageError('pulse momentum must be a number');
  return [when, site, value];
}

function summary(name, result, delivered) {
  const { log, book } = result;
  return `${name}: level ${log.level} seed ${log.seed} passes ${log.passes} strict ${log.strict_repairs} seal ${book.seal[0]} active ${delivered[0].active_sha256}`;
}

export function rerPath(arg) {
  const candidates = arg ? [arg] : [process.env.OPH_RER, path.join(LDC, '..', 'reverse-engineering-reality'), path.join(LDC, '..', 'observer-patch-holography')].filter(Boolean);
  for (const c of candidates) if (fs.existsSync(path.join(c, RECORDS))) return path.resolve(c);
  throw new UsageError('theory repository not found; pass --rer PATH or set OPH_RER');
}

// Re-run a stored record and compare it. Returns { ok, line, result }.
export function checkStored(dir, { series = false, name = path.basename(dir), expectedReceipts = null } = {}) {
  const stored = loadRecord(dir);
  const { level, seed } = stored.log;
  const isSeries = series || seed === SERIES_SEED;
  const launches = isSeries ? null : launchesOf(stored.tape);
  const meter = isSeries ? new Series() : launches === null ? null : new Arc(launches);
  const t0 = performance.now();
  const result = simulate(level, seed, { meter });
  const seconds = (performance.now() - t0) / 1000;
  const diff = compareRecord(result, stored);
  if (diff) return { ok: false, line: `FAIL ${name}: ${diff}`, result };
  // versions.audit: the stored book replays from the stored records, tape and reads alone.
  try {
    audit(stored.log, stored.codes, stored.tape, stored.book, seamChart(stored.log.faces));
  } catch (err) {
    return { ok: false, line: `FAIL ${name}: audit: ${err.message}`, result };
  }
  const n = stored.log.faces.length;
  const delivered = deliverReceipts(result.log, result.codes, result.tape, result.book, [0, n - 1]);
  if (delivered[0].active_sha256 !== delivered[1].active_sha256) return { ok: false, line: `FAIL ${name}: two different receipts`, result };
  if (expectedReceipts) {
    for (const [k, mine] of [['first', delivered[0]], ['last', delivered[1]]]) {
      const want = canonical(expectedReceipts[k]);
      if (canonical(mine) !== want) return { ok: false, line: `FAIL ${name}: receipt ${k} ${canonical(mine)} != ${want}`, result };
    }
  }
  const line = `OK ${name}: home.json bytes, pass.npz lo hi rate close, versions.npz hand seal active_root local_root passes identical; audit passes; receipts of homes 0 and ${n - 1}${expectedReceipts ? ' equal observer.delivered' : ''}; ${summary(name, result, delivered).split(': ')[1]}; ${seconds.toFixed(2)} s`;
  return { ok: true, line, result, delivered, seconds };
}

function loadExpectedReceipts() {
  const file = path.join(LDC, 'fixtures', 'arc', 'receipts.json');
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

function cmdRun(args) {
  if (args.length < 2) throw new UsageError('run needs <level> <seed>');
  const level = parseInteger(args[0], 'level');
  const seed = parseInteger(args[1], 'seed');
  if (level < 0 || level > 5) throw new UsageError('level must be 0 to 5 (the levels whose round chart is checked)');
  if (seed < 0 || !Number.isSafeInteger(seed)) throw new UsageError('seed must be an integer from 0 to 2**53 - 1');
  let launches = null;
  let series = false;
  let out = null;
  for (let k = 2; k < args.length; k++) {
    const a = args[k];
    if (a === '--pulse' && k + 1 < args.length) {
      const v = args[++k];
      if (v === 'none') launches = launches || [];
      else (launches = launches || []).push(parsePulse(v));
    } else if (a === '--series') series = true;
    else if (a === '--out' && k + 1 < args.length) out = args[++k];
    else throw new UsageError('unknown argument ' + a);
  }
  if (series && launches) throw new UsageError('--series takes no --pulse');
  const corners = 10 * 4 ** level + 2;
  for (const [, site] of launches || []) {
    if (site !== null && (site < 0 || site >= corners)) throw new UsageError(`pulse site must be home or a corner from 0 to ${corners - 1}`);
  }
  if (series && level !== 3) throw new UsageError('the Series meter runs at Level 3');
  const meter = series ? new Series() : new Arc(launches === null ? standardLaunches(level) : launches);
  const t0 = performance.now();
  const result = simulate(level, seed, { meter });
  const seconds = (performance.now() - t0) / 1000;
  const n = result.log.faces.length;
  const delivered = deliverReceipts(result.log, result.codes, result.tape, result.book, [0, n - 1]);
  if (out) {
    writeFiles(out, replayFiles(result.log, result.tape, result.book, delivered));
    writeNpz(path.join(out, 'pass.npz'), passArrays(result.tape));
    writeNpz(path.join(out, 'versions.npz'), versionArrays(result.book, n));
  }
  console.log(`${summary(`level ${level} seed ${seed}`, result, delivered).split(': ')[1]}; ${seconds.toFixed(2)} s${out ? '; wrote ' + out : ''}`);
}

function cmdVerify(args) {
  if (args.length < 1) throw new UsageError('verify needs <dir>');
  const dir = args[0];
  let series = false;
  for (const a of args.slice(1)) {
    if (a === '--series') series = true;
    else throw new UsageError('unknown argument ' + a);
  }
  if (!fs.existsSync(path.join(dir, 'home.json'))) throw new UsageError('no home.json in ' + dir);
  const r = checkStored(dir, { series });
  if (!r.ok) throw new CheckError(r.line);
  console.log(r.line);
}

function cmdReference(args) {
  let rer = null;
  for (let k = 0; k < args.length; k++) {
    if (args[k] === '--rer' && k + 1 < args.length) rer = args[++k];
    else throw new UsageError('unknown argument ' + args[k]);
  }
  const root = path.join(rerPath(rer), RECORDS);
  const expected = loadExpectedReceipts();
  let failed = 0;
  for (const { name } of REFERENCE) {
    const r = checkStored(path.join(root, name), { name, expectedReceipts: expected ? expected[name] : null });
    console.log(r.line);
    if (!r.ok) failed++;
  }
  if (failed) throw new CheckError(`${failed} of ${REFERENCE.length} stored records differ`);
}

function cmdDeliver(args) {
  if (args.length < 1) throw new UsageError('deliver needs <dir>');
  const dir = args[0];
  const who = [];
  for (let k = 1; k < args.length; k++) {
    if (args[k] === '--receiver' && k + 1 < args.length) who.push(parseInteger(args[++k], 'receiver'));
    else throw new UsageError('unknown argument ' + args[k]);
  }
  if (!fs.existsSync(path.join(dir, 'home.json'))) throw new UsageError('no home.json in ' + dir);
  const { log, codes, tape, book } = loadRecord(dir);
  const n = log.faces.length;
  const receivers = who.length ? who : [0, n - 1];
  for (const r of receivers) if (r < 0 || r >= n) throw new UsageError(`receiver must be 0 to ${n - 1}`);
  const delivered = deliverReceipts(log, codes, tape, book, receivers);
  for (const d of delivered) {
    console.log(`receiver ${d.receiver}: seal ${d.seal} arrivals ${n} last_receipt ${d.last_receipt} last_repair ${d.last_repair} active ${d.active_sha256} local ${d.local_sha256}`);
  }
}

function cmdExport(args) {
  if (args.length !== 2) throw new UsageError('export needs <dir> <outdir>');
  const [dir, outdir] = args;
  if (!fs.existsSync(path.join(dir, 'home.json'))) throw new UsageError('no home.json in ' + dir);
  const { log, codes, tape, book, text } = loadRecord(dir);
  if (homeText(log) !== text) throw new CheckError('home.json is not in canonical form');
  const n = log.faces.length;
  const delivered = deliverReceipts(log, codes, tape, book, [0, n - 1]);
  writeFiles(outdir, replayFiles(log, tape, book, delivered));
  console.log(`exported ${dir} to ${outdir}: passes ${log.passes} versions ${book.handShape[0]} active ${delivered[0].active_sha256}`);
}

const USAGE =
  'usage: arc.mjs run <level> <seed> [--pulse V,SITE,P]... [--series] [--out DIR] | verify <dir> [--series] | reference [--rer PATH] | deliver <dir> [--receiver N]... | export <dir> <outdir>';

export function main(argv) {
  const [command, ...args] = argv;
  try {
    const commands = { run: cmdRun, verify: cmdVerify, reference: cmdReference, deliver: cmdDeliver, export: cmdExport };
    if (!commands[command]) throw new UsageError('');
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
