// Oriented seam memory: model/candidate_laws/unison_loom/connection.py (H, S, Y, adj,
// drift, channels, central and Mesh with evaluate and step), operation for operation.
//
// All complex arrays are Float64Arrays of interleaved (re, im). A seam matrix is 50
// doubles (5 x 5, row-major); u, e and the gradient hold one per seam, in seam order.
// Every elementwise step is NumPy's (numeric.js), every matrix product Accelerate's
// (blas.js) and every eigen decomposition Accelerate's zheevd (lapack.js).

import { fma } from './float.js';
import { cos, sin } from './libm.js';
import { cmulInto, cdivRealInto, sum2Into, sum3Into, sum5Into } from './numeric.js';
import { gemm5, gemm5T, gemm3T, gemm2T } from './blas.js';
import { eighInto } from './lapack.js';
import { face } from './candidate.js';

export const H = 1 / 3;
export const S = 1 / 3;

// Y = 1j * np.diag([1/3] * 3 + [-1/2] * 2): NumPy's fused product of (0, 1) and (x, 0).
export const Y = new Float64Array(50);
{
  const diag = [1 / 3, 1 / 3, 1 / 3, -1 / 2, -1 / 2];
  const t = new Float64Array(2);
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5; j++) {
      cmulInto(0, 1, i === j ? diag[i] : 0, 0, t, 0);
      Y[10 * i + 2 * j] = t[0];
      Y[10 * i + 2 * j + 1] = t[1];
    }
  }
}

// adj(x) of one n x n matrix at A[a ..] into B[b ..]: x.conj().swapaxes(-2, -1).
export function adjInto(A, a, n, B, b) {
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      B[b + 2 * (n * j + i)] = A[a + 2 * (n * i + j)];
      B[b + 2 * (n * j + i) + 1] = -A[a + 2 * (n * i + j) + 1];
    }
  }
}

// conj of one n x n matrix (NumPy's conj() copy, still row-major).
function conjInto(A, a, count, B, b) {
  for (let k = 0; k < count; k++) {
    B[b + 2 * k] = A[a + 2 * k];
    B[b + 2 * k + 1] = -A[a + 2 * k + 1];
  }
}

// The exponential factor of drift: np.exp((1j * H) * d) with 1j * H = (0, H) in Python's
// complex arithmetic. The product with d is NumPy's fused one, re = fma(0, d, -(H * 0))
// (a signed zero) and im = fma(0, 0, H * d); exp of (+-0, y) is (cos y, sin y).
function expHalf(d, out, o) {
  const re = fma(0, d, -(H * 0));
  const im = fma(0, 0, H * d);
  if (re !== 0) throw new Error('drift: a nonzero real part reached exp');
  out[o] = cos(im);
  out[o + 1] = sin(im);
}

// drift(e) for every seam: exp(h E) block by block (3 x 3 and 2 x 2) through eigh.
// e and out hold `count` seam matrices; out is overwritten.
const BLOCKS = [
  [0, 3],
  [3, 2],
];
export function drift(e, count, out) {
  out.fill(0);
  const M = new Float64Array(18);
  const w = new Float64Array(3);
  const V = new Float64Array(18);
  const Vc = new Float64Array(18);
  const X = new Float64Array(18);
  const C = new Float64Array(18);
  const ex = new Float64Array(6);
  const work = new Float64Array(18);
  for (let s = 0; s < count; s++) {
    const base = 50 * s;
    for (const [b0, n] of BLOCKS) {
      // -1j * e[:, block, block]: the fused product of (-0, -1) and each entry.
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const o = base + 10 * (b0 + i) + 2 * (b0 + j);
          cmulInto(-0, -1, e[o], e[o + 1], M, 2 * (n * i + j));
        }
      }
      eighInto(M, 0, n, w, 0, V, 0, work);
      for (let j = 0; j < n; j++) expHalf(w[j], ex, 2 * j);
      // v * exp(...)[None, :], then @ adj(v): NT product with the conjugated copy.
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const o = 2 * (n * i + j);
          cmulInto(V[o], V[o + 1], ex[2 * j], ex[2 * j + 1], X, o);
        }
      }
      conjInto(V, 0, n * n, Vc, 0);
      if (n === 3) gemm3T(X, 0, Vc, 0, C, 0);
      else gemm2T(X, 0, Vc, 0, C, 0);
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const o = base + 10 * (b0 + i) + 2 * (b0 + j);
          out[o] = C[2 * (n * i + j)];
          out[o + 1] = C[2 * (n * i + j) + 1];
        }
      }
    }
  }
  return out;
}

// channels(loops): [Re a, Im a, Re b, Im b] with a the sum of the first three diagonal
// entries and b of the last two (add.reduce along the strided diagonal).
export function channels(loops, count, out) {
  const t = new Float64Array(4);
  for (let c = 0; c < count; c++) {
    sum3Into(loops, 50 * c, 12, t, 0);
    sum2Into(loops, 50 * c + 36, 12, t, 2);
    out[4 * c] = t[0];
    out[4 * c + 1] = t[1];
    out[4 * c + 2] = t[2];
    out[4 * c + 3] = t[3];
  }
  return out;
}

// central(e): the imaginary part of the trace of the 3 x 3 block of every seam.
export function central(e, count, out) {
  const t = new Float64Array(2);
  for (let s = 0; s < count; s++) {
    sum3Into(e, 50 * s, 12, t, 0);
    out[s] = t[1];
  }
  return out;
}

export class Mesh {
  // info: the log; appts: appointments(log).
  constructor(info, appts) {
    const { order, ind, chart } = appts;
    const E = chart.seams;
    this.seams = E;
    const ends = new Array(E);
    order.forEach((pair, k) => {
      ends[ind[k]] = pair;
    });
    const lookup = new Map();
    ends.forEach(([a, b], k) => lookup.set(a * 1048576 + b, k));
    this.size = chart.corners;
    // Rings grouped by length, groups in order of first appearance (dict insertion).
    const grouped = new Map();
    for (let i = 0; i < this.size; i++) {
      const route = face(info, i);
      const m = route.length;
      if (!grouped.has(m)) grouped.set(m, []);
      grouped.get(m).push({
        corner: i,
        ids: route.map(([a, b]) => lookup.get(Math.min(a, b) * 1048576 + Math.max(a, b))),
        reverse: route.map(([a, b]) => a > b),
      });
    }
    this.rings = [...grouped.entries()].map(([m, rows]) => ({ m, rows }));
  }

  // evaluate(u): loops (one 5 x 5 per corner) and the traceless anti-Hermitian gradient g
  // (one per seam). The derivative is accumulated with np.add.at, ring length by ring
  // length, position k by position k, corner by corner.
  evaluate(u, loops, g) {
    const E = this.seams;
    const total = new Float64Array(50 * E);
    const P = new Float64Array(50);
    const Q = new Float64Array(50);
    const Vc = new Float64Array(50);
    const t = new Float64Array(50);
    const two = new Float64Array(2);
    for (const { m, rows } of this.rings) {
      const F = rows.length;
      // v = u[ids]; v[reverse] = adj(v[reverse])
      const v = new Float64Array(F * m * 50);
      for (let r = 0; r < F; r++) {
        const { ids, reverse } = rows[r];
        for (let k = 0; k < m; k++) {
          const at = (r * m + k) * 50;
          if (reverse[k]) adjInto(u, 50 * ids[k], 5, v, at);
          else v.set(u.subarray(50 * ids[k], 50 * ids[k] + 50), at);
        }
      }
      // w = v[:, 0]; w = v[:, k] @ w for k = 1 .. m - 1
      const w = new Float64Array(F * 50);
      for (let r = 0; r < F; r++) {
        w.set(v.subarray(r * m * 50, r * m * 50 + 50), 50 * r);
        for (let k = 1; k < m; k++) {
          gemm5(v, (r * m + k) * 50, w, 50 * r, P, 0);
          w.set(P, 50 * r);
        }
        loops.set(w.subarray(50 * r, 50 * r + 50), 50 * rows[r].corner);
      }
      const scale = 6 / m;
      for (let k = 0; k < m; k++) {
        for (let r = 0; r < F; r++) {
          const vk = (r * m + k) * 50;
          // nxt = v[:, k] @ w @ adj(v[:, k])
          gemm5(v, vk, w, 50 * r, P, 0);
          conjInto(v, vk, 25, Vc, 0);
          gemm5T(P, 0, Vc, 0, Q, 0);
          const rev = rows[r].reverse[k];
          for (let q = 0; q < 50; q++) t[q] = rev ? -Q[q] : w[50 * r + q];
          // np.add.at(total, ids[:, k], (6/m) * t)
          const dest = 50 * rows[r].ids[k];
          for (let q = 0; q < 50; q += 2) {
            cmulInto(scale, 0, t[q], t[q + 1], two, 0);
            total[dest + q] += two[0];
            total[dest + q + 1] += two[1];
          }
          w.set(Q, 50 * r);
        }
      }
    }
    // g = (total - adj(total)) / 2; g -= eye(5) * trace(g) / 5
    const tr = new Float64Array(2);
    for (let s = 0; s < E; s++) {
      const b = 50 * s;
      for (let i = 0; i < 5; i++) {
        for (let j = 0; j < 5; j++) {
          const o = b + 10 * i + 2 * j;
          const p = b + 10 * j + 2 * i;
          cdivRealInto(total[o] - total[p], total[o + 1] - -total[p + 1], 2, g, o);
        }
      }
      sum5Into(g, b, 12, tr, 0);
      for (let i = 0; i < 5; i++) {
        for (let j = 0; j < 5; j++) {
          const o = b + 10 * i + 2 * j;
          cmulInto(i === j ? 1 : 0, 0, tr[0], tr[1], two, 0);
          cdivRealInto(two[0], two[1], 5, two, 0);
          g[o] -= two[0];
          g[o + 1] -= two[1];
        }
      }
    }
  }

  // step(u, e, flux, gradient): new = e + flux Y - H gradient; returns u @ drift(new).
  step(u, e, flux, gradient, uOut, eOut) {
    const E = this.seams;
    const a = new Float64Array(2);
    const b = new Float64Array(2);
    for (let s = 0; s < E; s++) {
      const f = flux[s];
      for (let q = 0; q < 50; q += 2) {
        const o = 50 * s + q;
        cmulInto(f, 0, Y[q], Y[q + 1], a, 0);
        cmulInto(H, 0, gradient[o], gradient[o + 1], b, 0);
        eOut[o] = (e[o] + a[0]) - b[0];
        eOut[o + 1] = (e[o + 1] + a[1]) - b[1];
      }
    }
    const D = drift(eOut, E, new Float64Array(50 * E));
    for (let s = 0; s < E; s++) gemm5(u, 50 * s, D, 50 * s, uOut, 50 * s);
  }
}
