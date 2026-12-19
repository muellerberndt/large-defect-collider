#!/usr/bin/env node
// Parity checks of the Unison Spindle and Loom kernels against NumPy 2.3.5 with Accelerate
// and against the records stored in the theory repository.
//
//   node tools/verify-unison.mjs [--rer PATH] [--skip-reference] [--skip-level3]
//
// Reads fixtures/unison/*.json (written by tools/unison-fixtures.py fixtures with the
// reference Python) and checks the kernel's generator, libm, complex arithmetic, matrix
// products, eigensolver, ports, JSON, zlib, npz writer and fresh runs of both laws. Then
// it re-runs the 32 stored bookings (unison_spindle and unison_loom, records/ and
// clock_replica/records/) and prints a parity table: byte identity of each file, identity
// of the discrete records, the largest float deviation, the audit and the receipts of
// homes 0 and n - 1 against the manifests. Prints one line per check and exits 1 if any
// check fails.

import fs from 'node:fs';
import path from 'node:path';
import { SeedSequence, PCG64, PCG64Reference, defaultRng } from '../docs/kernel/random.js';
import { log1p, exp, sin, cos } from '../docs/kernel/libm.js';
import { floatRepr, canonical, pyFloat } from '../docs/kernel/canonical.js';
import { zlibCompress } from '../docs/kernel/deflate.js';
import { sha256Hex } from '../docs/kernel/sha256.js';
import { fma, fromHex } from '../docs/kernel/float.js';
import { cmulInto, cdivRealInto, sum2Into, sum3Into, sum5Into, cabs } from '../docs/kernel/numeric.js';
import { gemm5, gemm5T, gemm3T, gemm2T, gemmRows5T, gemv5N, gemv5T } from '../docs/kernel/blas.js';
import { eighInto } from '../docs/kernel/lapack.js';
import { OPPOSITE, P, Q, H } from '../docs/kernel/ports.js';
import { Y } from '../docs/kernel/connection.js';
import { G, FREQUENCIES, BASIS, STEP } from '../docs/kernel/spindle.js';
import { PLUS, TEST, colours } from '../docs/kernel/weave.js';
import { THETA, ER, EI } from '../docs/kernel/versions.js';
import { npzBytes } from '../docs/kernel/npz.js';
import { LDC, LAWS, rerPath, storedBookings, checkStored, recordFiles } from './unison.mjs';
import zlib from 'node:zlib';

const FIX = path.join(LDC, 'fixtures', 'unison');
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
    report(false, name, 'missing; run tools/unison-fixtures.py fixtures with the reference Python');
    return null;
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

const bytesOf = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
const hex128 = (v) => v.toString(16).padStart(32, '0');
const parseSeed = (s) => (Array.isArray(s) ? s.map(parseSeed) : BigInt(s) <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(s) : BigInt(s));

// SHA-256 of several typed arrays one after the other, as the fixtures' digest().
function digest(...arrays) {
  const size = arrays.reduce((s, a) => s + a.byteLength, 0);
  const all = new Uint8Array(size);
  let at = 0;
  for (const a of arrays) {
    all.set(bytesOf(a), at);
    at += a.byteLength;
  }
  return sha256Hex(all);
}

// --- generator and libm -----------------------------------------------------------------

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
    const parts = [];
    const n = 1280;
    parts.push(BigInt64Array.from(g.integers(7, n), (v) => BigInt(v)));
    parts.push(BigInt64Array.from(g.permutation(n), (v) => BigInt(v)));
    for (let k = 0; k < 40; k++) {
      parts.push(g.normal(2 * 1920));
      parts.push(g.normal(642 * 4));
      parts.push(g.random(17));
      parts.push(g.normal(1920));
      parts.push(g.random(0));
    }
    if (digest(...parts) !== c.mixed_sha256) problems.push('mixed sequence');
    const end = g.bitGenerator.state;
    if (hex128(end.state.state) !== c.end_state || hex128(end.state.inc) !== c.end_inc || end.has_uint32 !== c.has_uint32 || end.uinteger !== c.uinteger) {
      problems.push('end state');
    }
    report(!problems.length, name, problems.length ? problems.join(', ') : 'pool, state, 10000 raw draws, the draws of 40 passes, end state');
  }
  for (const seed of [0, 6092, [6092, 638], 2 ** 52 + 3]) {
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
  const trig = [
    ...z.map((v) => v * 0.25),
    ...z.map((v) => v * 2.0),
    ...z.map((v) => v * 8.0),
    ...z.map((v) => v * 64.0),
    ...w.map((v) => (v - 0.5) * 2 ** 19),
    ...z.map((v) => v * 2 ** -30),
  ];
  const args = {
    log1p: [...u.map((v) => -v), ...w.map((v) => (v - 0.5) * 1e-3), ...w.map((v) => v * 40.0 - 0.99)],
    exp: [...z.map((v) => -0.5 * v * v), ...w.map((v) => (v - 0.5) * 1400.0)],
    sin: trig,
    cos: trig,
  };
  const fns = { log1p, exp, sin, cos };
  for (const [name, list] of Object.entries(args)) {
    const values = Float64Array.from(list, fns[name]);
    const ok = values.length === f[name].count && sha256Hex(bytesOf(values)) === f[name].sha256;
    report(ok, `libm ${name}`, `${values.length} values against the platform ${name}`);
  }
  const e = [cos(-THETA), sin(-THETA)];
  report(e[0] === ER && e[1] === EI, 'exp(-1j THETA)', 'the table equals cos and sin of -THETA');
}

// --- elementwise, products, eigensolver --------------------------------------------------

const complexDraws = (g, n) => g.normal(2 * n);

const SPECIAL = [0.0, -0.0, 1.0, -1.0, 0.5, 2 ** -1074, -(2 ** -1022), 1e-300, -1e300, 3.0, 1 / 3];
function specialComplex() {
  const out = new Float64Array(2 * SPECIAL.length ** 2);
  let k = 0;
  for (const a of SPECIAL) {
    for (const b of SPECIAL) {
      out[k++] = a;
      out[k++] = b;
    }
  }
  return out;
}

// out[k] = f(a[k], b[k]) for complex arrays (b may be null for unary forms).
function map2(a, b, f) {
  const out = new Float64Array(a.length);
  for (let k = 0; k < a.length; k += 2) f(a[k], a[k + 1], b ? b[k] : 0, b ? b[k + 1] : 0, out, k);
  return out;
}

function checkNumeric() {
  const f = fixture('numeric.json');
  if (!f) return;
  const g = defaultRng(21);
  const a = complexDraws(g, 4000);
  const b = complexDraws(g, 4000);
  const s = specialComplex();
  const m = s.length / 2;
  const pa = new Float64Array(2 * m * m);
  const pb = new Float64Array(2 * m * m);
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < m; j++) {
      const k = 2 * (i * m + j);
      pa[k] = s[2 * i];
      pa[k + 1] = s[2 * i + 1];
      pb[k] = s[2 * j];
      pb[k + 1] = s[2 * j + 1];
    }
  }
  const mul = (x, y) => map2(x, y, (ar, ai, br, bi, out, k) => cmulInto(ar, ai, br, bi, out, k));
  report(digest(mul(a, b), mul(pa, pb)) === f.multiply, 'complex multiply', 'random and special operands');
  const r = g.normal(4000);
  const realFirst = (re, y) => map2(y, null, (yr, yi, _a, _b, out, k) => cmulInto(typeof re === 'number' ? re : re[k / 2], 0, yr, yi, out, k));
  const sReal = Float64Array.from({ length: m }, (_, i) => s[2 * i]);
  report(
    digest(realFirst(r, b), realFirst(1 / 3, b), realFirst(6 / 5, b), realFirst(6 / 6, b), realFirst(sReal, s)) === f.real_times_complex,
    'real times complex',
    'f * Y, H * g, (6/m) * t',
  );
  const scalarFirst = (cr, ci, y) => map2(y, null, (yr, yi, _a, _b, out, k) => cmulInto(cr, ci, yr, yi, out, k));
  const asComplex = (re) => {
    const out = new Float64Array(2 * re.length);
    re.forEach((v, i) => {
      out[2 * i] = v;
    });
    return out;
  };
  report(
    digest(scalarFirst(0, 1, asComplex(r)), scalarFirst(-0, -1, b), scalarFirst(0, 1, asComplex(sReal)), scalarFirst(-0, -1, s)) === f.scalar_times_complex,
    'complex scalar times array',
    '1j * z and -1j * e',
  );
  const c = map2(b, null, (br, bi, _a, _b, out, k) => cmulInto(br, bi, ER, EI, out, k));
  report(digest(c) === f.inplace_exp, 'in-place multiply by exp(-1j THETA)');
  const div = (y, d) => map2(y, null, (yr, yi, _a, _b, out, k) => cdivRealInto(yr, yi, d, out, k));
  report(digest(div(b, 2), div(b, 5), div(b, Math.sqrt(2)), div(s, 2), div(s, 5)) === f.divide, 'complex divide by a real', '/ 2, / 5, / sqrt(2)');
  const stack = complexDraws(g, 25 * 400);
  const parts = [new Float64Array(800), new Float64Array(800), new Float64Array(800), new Float64Array(800), new Float64Array(800)];
  for (let q = 0; q < 400; q++) {
    sum3Into(stack, 50 * q, 12, parts[0], 2 * q);
    sum2Into(stack, 50 * q + 36, 12, parts[1], 2 * q);
    sum5Into(stack, 50 * q, 12, parts[2], 2 * q);
    sum3Into(stack, 50 * q, 12, parts[3], 2 * q);
    sum5Into(stack, 50 * q, 2, parts[4], 2 * q);
  }
  report(digest(...parts) === f.sums, 'complex sums', 'diagonal blocks, traces and a row sum');
  const absOf = (y) => Float64Array.from({ length: y.length / 2 }, (_, i) => cabs(y[2 * i], y[2 * i + 1]));
  const ab = absOf(b);
  report(digest(ab, absOf(s), ab.map((v) => v * v)) === f.absolute, 'complex absolute value', 'and its square');
  const zr = g.normal(4000).map((v) => v * 2.0);
  // np.expm1(1j * z) as Loom.turns computes it (loom.js expm1I).
  const expm1I = (z, out, k) => {
    const x = fma(0, z, -(1 * 0));
    const y = fma(0, 0, 1 * z);
    const half = sin(y / 2);
    out[k] = fma(x, cos(y), -((2 * half) * half));
    out[k + 1] = 1 * sin(y);
  };
  const em = (zs) => {
    const out = new Float64Array(2 * zs.length);
    zs.forEach((z, i) => expm1I(z, out, 2 * i));
    return out;
  };
  report(digest(em(zr), em(zr.map((v) => v * 2 ** -20))) === f.expm1_i, 'expm1 of 1j z');
  const d = g.normal(4000).map((v) => v * 4.0);
  const expI = (cr, ci, ds) => {
    const out = new Float64Array(2 * ds.length);
    ds.forEach((v, i) => {
      const re = fma(cr, v, -(ci * 0));
      const im = fma(cr, 0, ci * v);
      if (re !== 0) throw new Error('nonzero real part');
      out[2 * i] = cos(im);
      out[2 * i + 1] = sin(im);
    });
    return out;
  };
  const third = [0 * (1 / 3) - 1 * 0, 0 * 0 + 1 * (1 / 3)];
  const minusTheta = [-0.0 * THETA - -1.0 * 0.0, -0.0 * 0.0 + -1.0 * THETA];
  report(digest(expI(third[0], third[1], d), expI(minusTheta[0], minusTheta[1], d)) === f.exp_i, 'exp of 1j H d and of -1j THETA f');
  const eye = new Float64Array(50 * 400);
  for (let q = 0; q < 400; q++) {
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 5; j++) {
        const k = 50 * q + 10 * i + 2 * j;
        eye[k] = (i === j ? 1 : 0) + stack[k];
        eye[k + 1] = 0 + stack[k + 1];
      }
    }
  }
  report(digest(eye) === f.eye_plus, 'np.eye(5) plus a complex stack');
}

function conjOf(a, o, count) {
  const out = new Float64Array(2 * count);
  for (let k = 0; k < 2 * count; k += 2) {
    out[k] = a[o + k];
    out[k + 1] = -a[o + k + 1];
  }
  return out;
}

function checkBlas() {
  const f = fixture('blas.json');
  if (!f) return;
  const g = defaultRng(23);
  const A = complexDraws(g, 25 * 64);
  const B = complexDraws(g, 25 * 64);
  const x = complexDraws(g, 5 * 64);
  const A3 = complexDraws(g, 9 * 64);
  const B3 = complexDraws(g, 9 * 64);
  const A2 = complexDraws(g, 4 * 64);
  const B2 = complexDraws(g, 4 * 64);
  const S = complexDraws(g, 25);
  const out = {
    gemm5: new Float64Array(50 * 64),
    gemm5_adj: new Float64Array(50 * 64),
    gemm3_adj: new Float64Array(18 * 64),
    gemm2_adj: new Float64Array(8 * 64),
    gemv5: new Float64Array(10 * 64),
    gemv5_adj: new Float64Array(10 * 64),
  };
  for (let q = 0; q < 64; q++) {
    gemm5(A, 50 * q, B, 50 * q, out.gemm5, 50 * q);
    gemm5T(A, 50 * q, conjOf(B, 50 * q, 25), 0, out.gemm5_adj, 50 * q);
    gemm3T(A3, 18 * q, conjOf(B3, 18 * q, 9), 0, out.gemm3_adj, 18 * q);
    gemm2T(A2, 8 * q, conjOf(B2, 8 * q, 4), 0, out.gemm2_adj, 8 * q);
    gemv5N(A, 50 * q, x, 10 * q, out.gemv5, 10 * q);
    gemv5T(conjOf(A, 50 * q, 25), 0, x, 10 * q, out.gemv5_adj, 10 * q);
  }
  for (const [k, v] of Object.entries(out)) report(digest(v) === f[k], `matmul ${k.replace('_', ' ')}`, '64 products');
  const bad = [];
  for (const m of [1, 2, 3, 4, 5, 7, 80, 255, 256, 257, 320, 1280]) {
    const W = complexDraws(g, 5 * m);
    const rows = Array.from({ length: m }, (_, r) => 10 * r);
    const C = new Float64Array(10 * m);
    gemmRows5T(W, rows, S, 0, C, rows);
    if (digest(C) !== f.rows[String(m)]) bad.push(m);
  }
  report(!bad.length, 'matmul rows times STEP.T', bad.length ? 'differs for m = ' + bad.join(', ') : 'm = 1 to 1280 rows');
}

function checkEigh() {
  const f = fixture('eigh.json');
  if (!f) return;
  const g = defaultRng(29);
  for (const n of [2, 3]) {
    const cases = [];
    const fixed = (fill) => {
      const M = new Float64Array(2 * n * n);
      for (let i = 0; i < n; i++) M[2 * (n * i + i)] = fill(i);
      return M;
    };
    // -diag negates every component, so its zeros are -0.0 (eigh reads the lower triangle).
    const negated = fixed((i) => i + 1).map((v) => -v);
    cases.push(fixed(() => 0), fixed(() => 1), fixed((i) => i + 1), negated, fixed(() => 1e-17));
    for (let c = 0; c < 2000; c++) {
      const x = g.normal(n * n);
      const M = new Float64Array(2 * n * n);
      let q = 0;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j <= i; j++) {
          if (i === j) M[2 * (n * i + i)] = x[q++];
          else {
            M[2 * (n * i + j)] = x[q];
            M[2 * (n * i + j) + 1] = x[q + 1];
            M[2 * (n * j + i)] = x[q];
            M[2 * (n * j + i) + 1] = -x[q + 1];
            q += 2;
          }
        }
      }
      cases.push(M);
    }
    const w = new Float64Array(n * cases.length);
    const V = new Float64Array(2 * n * n * cases.length);
    cases.forEach((M, k) => eighInto(M, 0, n, w, n * k, V, 2 * n * n * k));
    const ok = cases.length === f[String(n)].count && digest(w) === f[String(n)].w && digest(V) === f[String(n)].v;
    report(ok, `eigh ${n} x ${n}`, `${cases.length} Hermitian matrices, eigenvalues and eigenvectors`);
  }
}

function checkPorts() {
  const f = fixture('ports.json');
  if (!f) return;
  const stack = (list) => {
    const out = new Float64Array(50 * list.length);
    list.forEach((m, k) => out.set(m, 50 * k));
    return out;
  };
  report(OPPOSITE.join(',') === f.opposite.join(','), 'ports OPPOSITE');
  report(digest(stack(P)) === f.P && digest(stack(Q)) === f.Q && digest(stack(H)) === f.H, 'ports P, Q and H', 'twelve 5 x 5 blocks each');
  report(digest(Y) === f.Y, 'connection Y');
  report(digest(G) === f.G && digest(FREQUENCIES) === f.frequencies && digest(BASIS) === f.basis, 'Spindle G and its eigh');
  report(digest(STEP) === f.step, 'Spindle STEP');
  report(digest(PLUS) === f.plus && digest(TEST[0], TEST[1]) === f.test, 'hand PLUS and TEST');
  const bad = [];
  for (let L = 0; L < 6; L++) if (digest(BigInt64Array.from(colours(L), (v) => BigInt(v))) !== f.colours[String(L)]) bad.push(L);
  report(!bad.length, 'corner colours', bad.length ? 'differ at levels ' + bad.join(', ') : 'levels 0 to 5');
}

// --- formats ---------------------------------------------------------------------------

function checkCanonical() {
  const f = fixture('canonical.json');
  if (!f) return;
  const vals = f.bits.map((h) => new DataView(Uint8Array.from(h.match(/../g), (x) => parseInt(x, 16)).buffer).getFloat64(0, true));
  const text = '[' + vals.map(floatRepr).join(',') + ']';
  report(text === f.text, 'json floats', `${vals.length} values as Python repr`);
  const obj = { b: 1, a: [1, pyFloat(2.5), null, true, false], Z: { y: pyFloat(-0), x: 1e-7 }, e: 'é \u0000"\\', aa: [], k: {} };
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

function checkNpz() {
  const f = fixture('npz.json');
  if (!f) return;
  const g = defaultRng(f.seed);
  for (const c of f.cases) {
    const { T, n } = c;
    const E = (3 * n) / 2;
    const V = n / 2 + 2;
    const pass = {
      lo: { descr: '<f8', shape: [T, E], data: g.normal(T * E) },
      hi: { descr: '<f8', shape: [T, E], data: g.normal(T * E) },
      rate: { descr: '<f8', shape: [T, V, 4], data: g.normal(T * V * 4) },
      close: { descr: '<f8', shape: [T, E], data: g.normal(T * E) },
    };
    const hand = Int8Array.from(g.integers(3, (T + 9) * n), (v) => v - 1);
    const book = {
      hand: { descr: '|i1', shape: [T + 9, n], data: hand },
      seal: { descr: '<i4', shape: [n], data: Int32Array.from(g.integers(2 ** 31 - 1, n)) },
      active_root: { descr: '|u1', shape: [n, 32], data: Uint8Array.from(g.integers(256, 32 * n)) },
      local_root: { descr: '|u1', shape: [n, 32], data: Uint8Array.from(g.integers(256, 32 * n)) },
      passes: { descr: '<i4', shape: [], data: Int32Array.of(T) },
    };
    const ok = sha256Hex(npzBytes(pass)) === c.pass && sha256Hex(npzBytes(book)) === c.versions;
    report(ok, `npz T ${T} homes ${n}`, 'np.savez_compressed bytes of pass.npz and versions.npz');
  }
}

// --- runs -------------------------------------------------------------------------------

const inflate = (bytes) => new Uint8Array(zlib.inflateSync(bytes));

function checkRuns(skipLevel3) {
  const f = fixture('runs.json');
  if (!f) return;
  for (const c of f.runs) {
    if (skipLevel3 && c.level >= 3) continue;
    const t0 = performance.now();
    const result = LAWS[c.law].run(c.level, c.seed, { inflate });
    const seconds = ((performance.now() - t0) / 1000).toFixed(2);
    const files = recordFiles(result);
    const bad = Object.keys(c.files).filter((k) => sha256Hex(files[k]) !== c.files[k]);
    report(!bad.length, `fresh run ${c.law} level ${c.level} seed ${c.seed}`, bad.length ? bad.join(', ') + ' differ' : `${c.passes} passes, the three files byte-identical with NumPy (${seconds} s)`);
  }
}

function checkReference(rer) {
  let root;
  try {
    root = rerPath(rer);
  } catch (err) {
    report(false, 'reference records', err.message);
    return;
  }
  const rows = [];
  for (const [law, label, dir] of storedBookings(root)) {
    let r;
    try {
      r = checkStored(dir, { law, name: label });
    } catch (err) {
      r = { ok: false, line: `FAIL ${label}: ${err.message}` };
    }
    report(r.ok, `record ${label}`, r.line.replace(/^(OK|FAIL) [^:]+: /, ''));
    if (r.cmp) rows.push([label, r.cmp, r.seconds, r.ok]);
  }
  console.log('');
  console.log('booking                                  home.json  pass.npz  versions.npz  discrete  max float dev  audit+receipts');
  for (const [label, cmp, , ok] of rows) {
    const yes = (v) => (v ? 'identical' : 'DIFFERS');
    console.log(
      `${label.padEnd(40)} ${yes(cmp.files['home.json']).padEnd(10)} ${yes(cmp.files['pass.npz']).padEnd(9)} ${yes(cmp.files['versions.npz']).padEnd(13)} ${(cmp.discreteIdentical ? 'same' : 'DIFFER').padEnd(9)} ${String(cmp.maxDeviation).padEnd(14)} ${ok ? 'pass' : 'FAIL'}`,
    );
  }
  console.log('');
}

async function main(argv) {
  let rer = null;
  let skipReference = false;
  let skipLevel3 = false;
  for (let k = 0; k < argv.length; k++) {
    if (argv[k] === '--rer' && k + 1 < argv.length) rer = argv[++k];
    else if (argv[k] === '--skip-reference') skipReference = true;
    else if (argv[k] === '--skip-level3') skipLevel3 = true;
    else {
      console.error('usage: verify-unison.mjs [--rer PATH] [--skip-reference] [--skip-level3]');
      return 2;
    }
  }
  checkRng();
  checkLibm();
  checkNumeric();
  checkBlas();
  checkEigh();
  checkPorts();
  checkCanonical();
  checkZlib();
  checkNpz();
  checkRuns(skipLevel3);
  if (!skipReference) checkReference(rer);
  console.log(`${checks - failures} of ${checks} checks passed`);
  return failures ? 1 : 0;
}

process.exitCode = await main(process.argv.slice(2));
