// log1p and exp exactly as the macOS arm64 libm (libsystem_m.dylib) computes them.
//
// NumPy's ziggurat sampler calls these two functions: log1p in the tail of the normal
// distribution, where its value becomes the draw, and exp in the wedge test. This log1p
// is not correctly rounded (about 0.4% of its results differ from the nearest binary64,
// and Math.log1p differs from it in about 5% of the cases), so the kernel follows the
// platform's instruction sequence step by step. Every FMADD, FMSUB and FNMSUB is an exact
// fused operation (float.js); every other step is one IEEE operation, as in the code.
// The constant pools are in data/libm-darwin-arm64.js; their code digests name the
// function bytes this transcription was read from.

import { fma, fromHex, fromWords, hiWord, loWord } from './float.js';
import { LOG1P, EXP } from './data/libm-darwin-arm64.js';

const P = LOG1P.poly.map(fromHex); // T0..T5 of the factored polynomial
const TABLE = LOG1P.table.map((row) => row.map(fromHex)); // [a, log hi, log lo] x 129
const LN2_HI = fromHex(LOG1P.literals['440']);
const LN2_LO = fromHex(LOG1P.literals['448']);
const SMALL = fromHex(LOG1P.literals['416']); // 2**-27
if (LOG1P.literals['424'] !== 'c018100000000000' || LOG1P.literals['432'] !== 'fffffffff8000000') {
  throw new Error('libm table does not match the transcribed log1p');
}

export function log1p(x) {
  if (x === Infinity || x !== x) return x;
  if (x === -1) return -Infinity;
  if (x < -1) return NaN;
  if (Math.abs(x) <= SMALL) {
    // x - x * (x / 2), fused; below 2**-1021 the halving is skipped
    const d1 = hiWord(Math.abs(x)) < 0x200000 ? x : x * 0.5;
    return fma(-x, d1, x);
  }
  const u = x + 1.0;
  const bh = hiWord(u);
  const bl = loWord(u);
  // k = (bits(u) - bits(0.748046875)) >> 52, arithmetic
  const k = ((bh + 0xc0181000) | 0) >> 20;
  const fh = bh & 0xfffff; // mantissa field, high 20 bits (low 32 bits are bl)
  const um1 = u - 1.0;
  const idx = (fh + 4096) >>> 13; // (f + 2**44) >> 45
  const m = fromWords(0x3ff00000 | fh, bl);
  const [a, logHi, logLo] = TABLE[idx];
  const r0 = fma(m, a, -1.0);
  let c = x - um1;
  c *= a;
  let e = 1024 - k - (fh < 0x7f000 ? 1 : 0);
  if (e < 0) e = 0;
  const s = fromWords(e * 1048576, 0);
  const q16 = fma(r0, P[1], P[0]);
  const q19 = r0 + P[3];
  const q21 = r0 + P[5];
  c *= s;
  const r = r0 + c;
  let p = r * r;
  const q18 = fma(r, q19, P[2]);
  const q20 = fma(r, q21, P[4]);
  p *= q16;
  p *= q18;
  p *= q20;
  if (k !== 0) {
    let lo = fma(k, LN2_LO, logLo);
    const hi = fma(k, LN2_HI, logHi);
    lo += p;
    return hi + (r + lo);
  }
  const prod = a * m;
  const d6 = prod - 1.0;
  const err = fma(a, m, -prod);
  const head = fromWords(hiWord(d6), loWord(d6) & 0xf8000000);
  let tail = d6 - head;
  tail = err + tail;
  tail += c;
  const sum = head + logHi;
  tail += logLo;
  tail += p;
  return sum + tail;
}

const E_LIT = Object.fromEntries(Object.entries(EXP.literals).map(([k, v]) => [k, fromHex(v)]));
const E_TAB = EXP.table.map((row) => row.map(fromHex)); // 2**(j/128) as [hi, lo]
const INV_LN2_128 = E_LIT['320'];
const INV_LN2_128_LO = E_LIT['328'];
const C16 = E_LIT['336'];
const C17 = E_LIT['344'];
const C18 = E_LIT['352'];
const C19 = E_LIT['360'];
const C20 = E_LIT['368'];
const TINY = E_LIT['296']; // 2**-1022
const HUGE = E_LIT['304']; // largest finite binary64
if (EXP.literals['288'] !== '40862e42fefa39f0' || EXP.literals['280'] !== 'c0874a0000000000') {
  throw new Error('libm table does not match the transcribed exp');
}

// Add k << 52 to the 64-bit pattern of x as an integer (the arm64 `add d0, d0, d1`).
function addExponent(x, k) {
  return fromWords((hiWord(x) + k * 1048576) >>> 0, loWord(x));
}

export function exp(x) {
  const bh = hiWord(x);
  const bl = loWord(x);
  // unsigned bits(x) >= 0x40862e42fefa39f0: x >= 709.78..., any negative x, or NaN
  if (bh > 0x40862e42 || (bh === 0x40862e42 && bl >= 0xfefa39f0)) {
    // signed bits(x) < bits(-745.25): a negative x above -745.25 takes the main path
    const sh = bh | 0;
    const inRange = sh < (0xc0874a00 | 0) || (sh === (0xc0874a00 | 0) && bl < 0);
    if (!inRange) {
      if (!(x < 0)) return x * HUGE; // x >= 0 or NaN
      // bits(x) + 2**52 carries out of 64 bits only for -Infinity and negative NaN payloads
      const carry = bh + 0x100000 > 0xffffffff;
      const t = carry ? 0 : TINY;
      return t * t;
    }
  }
  const t = x * INV_LN2_128;
  const n = Math.floor(t);
  const f = t - n;
  const e1 = fma(-x, INV_LN2_128, t); // t - x*C, fused
  const r = fma(x, INV_LN2_128_LO, -e1); // x*Clo - e1, fused
  const j = n & 0x7f;
  const hi = E_TAB[j][0];
  const lo = E_TAB[j][1];
  const d16 = f + C16;
  const d1 = lo + r;
  const d17 = f + C17;
  const g = f + d1;
  const d18 = fma(g, d16, C18);
  const d19 = fma(g, d17, C19);
  let p = g * C20;
  p *= d18;
  p *= d19;
  const k = Math.floor(n / 128); // n >> 7, arithmetic
  if (k + 0x3fe < 0) {
    const d0 = addExponent(hi, k + 0x3fe);
    const d3 = d0 + 1.0;
    let d4 = d3 - 1.0;
    d4 = d0 - d4;
    d4 = fma(d0, p, d4);
    let y = d3 + d4;
    y -= 1.0;
    return y * TINY;
  }
  return addExponent(fma(p, hi, hi), k);
}
