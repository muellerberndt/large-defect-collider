#!/usr/bin/env node
// Parity checks of the Unison Arc kernel against NumPy 2.3.5 and the stored records.
//
//   node tools/verify-arc.mjs [--rer PATH] [--skip-reference]
//
// Reads fixtures/arc/*.json (written by tools/arc-fixtures.py fixtures with the reference
// Python) and re-runs the seven stored records of round_screen/records in the theory
// repository. Prints one line per check and exits 1 if any check fails.

import fs from 'node:fs';
import path from 'node:path';
import { SeedSequence, PCG64, PCG64Reference, Generator, defaultRng } from '../docs/arc/kernel/random.js';
import { log1p, exp } from '../docs/arc/kernel/libm.js';
import { seamChart } from '../docs/arc/kernel/memory.js';
import { roundChart, loadDirections } from '../docs/arc/kernel/chart.js';
import { amplitude } from '../docs/arc/kernel/versions.js';
import { floatRepr, canonical, pyFloat } from '../docs/arc/kernel/canonical.js';
import { zlibCompress } from '../docs/arc/kernel/deflate.js';
import { sphere } from '../docs/arc/kernel/sphere.js';
import { Arc, simulate } from '../docs/arc/kernel/arc.js';
import { sha256Hex } from '../docs/arc/kernel/sha256.js';
import { toHex } from '../docs/arc/kernel/float.js';
import { LDC, REFERENCE, rerPath, checkStored, homeText, passArrays, versionArrays } from './arc.mjs';

const FIX = path.join(LDC, 'fixtures', 'arc');
let failures = 0;
let checks = 0;

function report(ok, name, detail = '') {
  checks++;
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ': ' + detail : ''}`);
}

function fixture(name) {
  const file = path.join(FIX, name);
  if (!fs.existsSync(file)) {
    report(false, name, 'missing; run tools/arc-fixtures.py fixtures with the reference Python');
    return null;
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

const bytesOf = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
const hex128 = (v) => v.toString(16).padStart(32, '0');
const parseSeed = (s) => (Array.isArray(s) ? s.map(parseSeed) : BigInt(s) <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(s) : BigInt(s));

class Bytes {
  constructor() {
    this.parts = [];
  }
  f64(a) {
    this.parts.push(bytesOf(Float64Array.from(a)));
  }
  i64(a) {
    this.parts.push(bytesOf(BigInt64Array.from(a, (v) => BigInt(v))));
  }
  digest() {
    const size = this.parts.reduce((s, p) => s + p.length, 0);
    const all = new Uint8Array(size);
    let at = 0;
    for (const p of this.parts) {
      all.set(p, at);
      at += p.length;
    }
    return sha256Hex(all);
  }
}

function checkRng() {
  const f = fixture('rng.json');
  if (!f) return;
  for (const c of f.cases) {
    const seed = parseSeed(c.seed);
    const name = `rng seed ${JSON.stringify(c.seed).replace(/"/g, '')}`;
    const ss = new SeedSequence(seed);
    const bg = new PCG64(ss);
    const st = bg.state.state;
    const problems = [];
    if (ss.pool.join(',') !== c.pool.join(',')) problems.push('pool');
    if (hex128(st.state) !== c.state || hex128(st.inc) !== c.inc) problems.push('PCG64 state');
    const raw = new Uint32Array(20000);
    for (let i = 0; i < 10000; i++) {
      bg.next64();
      raw[2 * i] = bg.lo;
      raw[2 * i + 1] = bg.hi;
    }
    if (sha256Hex(bytesOf(raw)) !== c.raw_sha256) problems.push('10000 raw draws');
    const g = defaultRng(seed);
    const out = new Bytes();
    const n = 1280;
    out.i64(g.integers(7, n));
    out.i64(g.permutation(n));
    const r15 = Math.sqrt(1.5);
    for (let k = 0; k < 40; k++) {
      out.f64(g.normal(2 * 642).map((z) => r15 * z));
      out.f64(g.normal(3840));
      out.f64(g.random(17));
      out.f64(g.normal(642));
      out.i64(g.integers(2, 5));
    }
    if (out.digest() !== c.mixed_sha256) problems.push('mixed sequence');
    const end = g.bitGenerator.state;
    if (
      hex128(end.state.state) !== c.end_state ||
      hex128(end.state.inc) !== c.end_inc ||
      end.has_uint32 !== c.has_uint32 ||
      end.uinteger !== c.uinteger
    ) {
      problems.push('end state');
    }
    report(!problems.length, name, problems.length ? problems.join(', ') : 'pool, state, 10000 raw draws, 47,000 mixed draws, end state');
  }
  // The 16-bit limb generator against a BigInt transcription of the same recurrence.
  for (const seed of [0, 1804, [1804, 4121], 2 ** 52 + 3]) {
    const a = new PCG64(new SeedSequence(seed));
    const b = new PCG64Reference(new SeedSequence(seed));
    let same = true;
    for (let i = 0; i < 5000 && same; i++) same = a.nextUint64() === b.nextUint64();
    report(same, `rng limbs vs BigInt reference, seed ${JSON.stringify(seed)}`, '5000 draws');
  }
}

function checkLibm() {
  const f = fixture('libm.json');
  if (!f) return;
  const g = defaultRng(99);
  const u = g.random(60000);
  const z = g.normal(60000);
  const w = g.random(60000);
  const logArgs = [...u.map((v) => -v), ...w.map((v) => (v - 0.5) * 1e-3), ...w.map((v) => v * 40.0 - 0.99)];
  const expArgs = [...z.map((v) => -0.5 * v * v), ...w.map((v) => (v - 0.5) * 1400.0)];
  for (const [name, fn, args] of [['log1p', log1p, logArgs], ['exp', exp, expArgs]]) {
    const values = Float64Array.from(args, fn);
    const ok = values.length === f[name].count && sha256Hex(bytesOf(values)) === f[name].sha256;
    report(ok, `libm ${name}`, `${values.length} values against the platform ${name}`);
  }
}

async function checkCharts() {
  const f = fixture('chart.json');
  if (!f) return;
  for (const c of f.levels) {
    const faces = sphere(c.level);
    const m = seamChart(faces);
    const r = roundChart(faces);
    const xyz = await loadDirections(c.level);
    const problems = [];
    const want = {
      edges_sha256: bytesOf(m.edges),
      slots_sha256: bytesOf(m.slots),
      directions_sha256: bytesOf(Int32Array.from(m.directions)),
      weights_sha256: bytesOf(m.weights),
      area_sha256: bytesOf(r.area),
      weight_sha256: bytesOf(r.weight),
      opposite_sha256: bytesOf(r.opposite),
      xyz_sha256: bytesOf(xyz),
    };
    for (const [k, bytes] of Object.entries(want)) if (sha256Hex(bytes) !== c[k]) problems.push(k.replace('_sha256', ''));
    if (toHex(r.radius) !== c.radius) problems.push('radius');
    if (!c.radius_squared_is_product) problems.push('radius**2 differs from radius*radius');
    report(!problems.length, `chart level ${c.level}`, problems.length ? problems.join(', ') : 'seams, slots, signs, weights, round areas, stiffnesses, radius, antipodes, directions');
  }
}

function checkPowers() {
  const f = fixture('powers.json');
  if (!f) return;
  const v = new Float64Array(2 * f.count);
  for (let k = 1; k <= f.count; k++) {
    const [re, im] = amplitude(k);
    v[2 * k - 2] = re;
    v[2 * k - 1] = im;
  }
  report(sha256Hex(bytesOf(v)) === f.sha256, 'amplitude powers', `${f.count} fused complex products`);
}

function checkCanonical() {
  const f = fixture('canonical.json');
  if (!f) return;
  const vals = f.bits.map((h) => new DataView(Uint8Array.from(h.match(/../g), (x) => parseInt(x, 16)).buffer).getFloat64(0, true));
  const text = '[' + vals.map(floatRepr).join(',') + ']';
  report(text === f.text, 'json floats', `${vals.length} values as Python repr`);
  const obj = { b: 1, a: [1, pyFloat(2.5), null, true, false], Z: { y: pyFloat(-0), x: 1e-7 }, e: 'é \u0000"\\', aa: [], k: {} };
  report(canonical(obj) === f.object, 'json object', 'sorted keys, separators and escapes');
}

function checkZlib() {
  const f = fixture('zlib.json');
  if (!f) return;
  const g = defaultRng(f.seed);
  for (const c of f.cases) {
    let data;
    if (c.kind === 'codes') {
      data = Uint8Array.from(g.integers(81, c.size));
      for (let i = c.size >> 1; i < c.size; i++) data[i] = Math.floor(data[i] / 27) * 27 + 13;
    } else {
      data = Uint8Array.from(g.integers(3, c.size));
    }
    report(sha256Hex(zlibCompress(data)) === c.sha256, `zlib ${c.kind} ${c.size} bytes`, `zlib ${f.zlib} level 6`);
  }
}

function checkRuns() {
  const f = fixture('runs.json');
  if (!f) return;
  for (const c of f.runs) {
    const t0 = performance.now();
    const result = simulate(c.level, c.seed, { meter: new Arc(c.launches) });
    const seconds = ((performance.now() - t0) / 1000).toFixed(2);
    const problems = [];
    if (sha256Hex(new TextEncoder().encode(homeText(result.log))) !== c.home_sha256) problems.push('home.json');
    const arrays = { ...passArrays(result.tape), ...versionArrays(result.book, result.log.faces.length) };
    for (const [k, a] of Object.entries(arrays)) if (sha256Hex(bytesOf(a.data)) !== c.arrays[k]) problems.push(k);
    const launches = JSON.stringify(c.launches);
    report(!problems.length, `run level ${c.level} seed ${c.seed} launches ${launches}`, problems.length ? problems.join(', ') : `${c.passes} passes, home.json and 9 arrays identical (${seconds} s)`);
  }
}

// The seven Unison Arc records (round_screen/records), then the six records of the plain
// Unison candidate without a meter (unison/records), which exercise the meterless path.
const PLAIN = ['0', '1', '2', '3', 'repeat', 'prospective'];

function checkReference(rer) {
  let unison;
  try {
    unison = path.join(rerPath(rer), 'model', 'candidate_laws', 'unison');
  } catch (err) {
    report(false, 'reference records', err.message);
    return;
  }
  const expected = fixture('receipts.json');
  const records = [
    ...REFERENCE.map(({ name }) => [name, path.join(unison, 'round_screen', 'records', name)]),
    ...PLAIN.map((name) => [`unison/${name}`, path.join(unison, 'records', name)]),
  ];
  for (const [name, dir] of records) {
    const want = expected ? expected[name] : null;
    if (want) {
      const changed = Object.entries(want.files).filter(([file, digest]) => sha256Hex(fs.readFileSync(path.join(dir, file))) !== digest);
      if (changed.length) {
        report(false, `record ${name}`, `${changed.map(([f]) => f).join(', ')} changed since the fixtures were written`);
        continue;
      }
    }
    let r;
    try {
      r = checkStored(dir, { name, expectedReceipts: want });
    } catch (err) {
      r = { ok: false, line: `FAIL ${name}: ${err.message}` };
    }
    report(r.ok, `record ${name}`, r.line.replace(/^(OK|FAIL) [^:]+: /, ''));
  }
}

async function main(argv) {
  let rer = null;
  let skipReference = false;
  for (let k = 0; k < argv.length; k++) {
    if (argv[k] === '--rer' && k + 1 < argv.length) rer = argv[++k];
    else if (argv[k] === '--skip-reference') skipReference = true;
    else {
      console.error('usage: verify-arc.mjs [--rer PATH] [--skip-reference]');
      return 2;
    }
  }
  checkRng();
  checkLibm();
  await checkCharts();
  checkPowers();
  checkCanonical();
  checkZlib();
  checkRuns();
  if (!skipReference) checkReference(rer);
  console.log(`${checks - failures} of ${checks} checks passed`);
  return failures ? 1 : 0;
}

process.exitCode = await main(process.argv.slice(2));
