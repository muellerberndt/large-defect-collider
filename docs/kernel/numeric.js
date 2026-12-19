// Complex arithmetic exactly as NumPy 2.3.5 performs it on macOS arm64.
//
// A complex array is a Float64Array of interleaved (re, im) pairs. Every helper below
// reproduces the binary64 result of one NumPy operation, checked against NumPy by
// tools/unison-fixtures.py and tools/verify-unison.mjs:
//
//   multiply      re = fma(ar, br, -(ai * bi)), im = fma(ar, bi, ai * br), a the first operand
//   divide by r   Smith's algorithm with the divisor (r, 0): rat = 0 / r,
//                 scl = 1 / (r + 0 * rat), re = (ar + ai * rat) * scl, im = (ai - ar * rat) * scl
//   add.reduce    the identity 0 plus NumPy's pairwise sum: below eight reals the terms are
//                 added in order from -0.0, from eight on four complex partial sums
//   absolute      larger * sqrt(fma(r, r, 1)) with r = smaller / larger
//
// No dependencies; runs unchanged in browsers and in Node.

import { fma } from './float.js';

// (ar + i ai)(br + i bi) into out[o], out[o + 1].
export function cmulInto(ar, ai, br, bi, out, o) {
  out[o] = fma(ar, br, -(ai * bi));
  out[o + 1] = fma(ar, bi, ai * br);
}

// np.true_divide(z, r) for a real divisor r, written into out[o], out[o + 1].
export function cdivRealInto(ar, ai, r, out, o) {
  const rat = 0 / r;
  const scl = 1 / (r + 0 * rat);
  out[o] = fma(ai, rat, ar) * scl;
  out[o + 1] = fma(-ar, rat, ai) * scl;
}

// add.reduce over three complex values at stride `step` (in doubles): sequential from -0.
export function sum3Into(a, o, step, out, k) {
  let r = -0.0;
  let i = -0.0;
  r += a[o];
  i += a[o + 1];
  r += a[o + step];
  i += a[o + step + 1];
  r += a[o + 2 * step];
  i += a[o + 2 * step + 1];
  out[k] = 0.0 + r;
  out[k + 1] = 0.0 + i;
}

// add.reduce over two complex values at stride `step`.
export function sum2Into(a, o, step, out, k) {
  let r = -0.0;
  let i = -0.0;
  r += a[o];
  i += a[o + 1];
  r += a[o + step];
  i += a[o + step + 1];
  out[k] = 0.0 + r;
  out[k + 1] = 0.0 + i;
}

// add.reduce over five complex values at stride `step`: ((x0 + x1) + (x2 + x3)) + x4.
export function sum5Into(a, o, step, out, k) {
  const r = ((a[o] + a[o + step]) + (a[o + 2 * step] + a[o + 3 * step])) + a[o + 4 * step];
  const i = ((a[o + 1] + a[o + step + 1]) + (a[o + 2 * step + 1] + a[o + 3 * step + 1])) + a[o + 4 * step + 1];
  out[k] = 0.0 + r;
  out[k + 1] = 0.0 + i;
}

// np.absolute of a complex value (npy_hypot as NumPy's SIMD loop computes it).
export function cabs(re, im) {
  const x = Math.abs(re);
  const y = Math.abs(im);
  if (x !== x || y !== y) return x === Infinity || y === Infinity ? Infinity : NaN;
  const big = x > y ? x : y;
  const small = x > y ? y : x;
  if (big === 0 || big === Infinity) return big;
  const r = small / big;
  return big * Math.sqrt(fma(r, r, 1.0));
}
