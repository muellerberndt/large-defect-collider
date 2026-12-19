// Unison Spindle: model/candidate_laws/unison_spindle/law.py (RATIO, G, FREQUENCIES,
// BASIS, STEP, Spindle and settle), operation for operation. Spindle is Loom with one
// change: the free turn of the hand. Instead of turning the doublet alone by -THETA, every
// tick applies STEP = exp(-i THETA G) to the whole five-mode word, with
// G = H[1] + H[OPPOSITE[1]] + (1 + RATIO) on the doublet.

import { cos, sin } from './libm.js';
import { fma } from './float.js';
import { cmulInto } from './numeric.js';
import { gemm5T, gemmRows5T } from './blas.js';
import { eighInto } from './lapack.js';
import { H, OPPOSITE } from './ports.js';
import { THETA } from './versions.js';
import { Loom, simulate } from './loom.js';

export const RATIO = (3 + Math.sqrt(5)) / 2;

// G = H[1] + H[OPPOSITE[1]]; G[3:, 3:] += (1 + RATIO) * np.eye(2)
export const G = new Float64Array(50);
{
  const a = H[1];
  const b = H[OPPOSITE[1]];
  for (let k = 0; k < 50; k++) G[k] = a[k] + b[k];
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      const o = 10 * (3 + i) + 2 * (3 + j);
      G[o] += (1 + RATIO) * (i === j ? 1 : 0);
      G[o + 1] += 0;
    }
  }
}

// FREQUENCIES, BASIS = np.linalg.eigh(G)
export const FREQUENCIES = new Float64Array(5);
export const BASIS = new Float64Array(50);
eighInto(G.slice(), 0, 5, FREQUENCIES, 0, BASIS, 0);

// STEP = (BASIS * np.exp(-1j * THETA * FREQUENCIES)) @ BASIS.conj().T
// -1j * THETA is Python's complex product (-0.0, -1.0)(THETA, 0.0) = (0.0, -THETA); its
// product with each frequency is NumPy's fused one; exp of (+-0, y) is (cos y, sin y).
export const STEP = new Float64Array(50);
{
  const pr = -0.0 * THETA - -1.0 * 0.0;
  const pi = -0.0 * 0.0 + -1.0 * THETA;
  const phase = new Float64Array(10);
  for (let j = 0; j < 5; j++) {
    const f = FREQUENCIES[j];
    const re = fma(pr, f, -(pi * 0));
    const im = fma(pr, 0, pi * f);
    if (re !== 0) throw new Error('STEP: a nonzero real part reached exp');
    phase[2 * j] = cos(im);
    phase[2 * j + 1] = sin(im);
  }
  const X = new Float64Array(50);
  const C = new Float64Array(50);
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5; j++) {
      const o = 10 * i + 2 * j;
      cmulInto(BASIS[o], BASIS[o + 1], phase[2 * j], phase[2 * j + 1], X, o);
      C[o] = BASIS[o];
      C[o + 1] = -BASIS[o + 1];
    }
  }
  gemm5T(X, 0, C, 0, STEP, 0);
}

export class Spindle extends Loom {
  // tick(active): word[active] = word[active] @ STEP.T (all homes when active is omitted).
  tick(active = null) {
    const n = this.n;
    const rows = [];
    for (let i = 0; i < n; i++) if (active === null || active[i]) rows.push(10 * i);
    const m = rows.length;
    if (!m) return;
    // word[active] is a contiguous copy of the selected rows; the product goes to a new
    // array that is then written back.
    const copy = new Float64Array(10 * m);
    const at = new Array(m);
    for (let r = 0; r < m; r++) {
      copy.set(this.word.subarray(rows[r], rows[r] + 10), 10 * r);
      at[r] = 10 * r;
    }
    const out = new Float64Array(10 * m);
    gemmRows5T(copy, at, STEP, 0, out, at);
    for (let r = 0; r < m; r++) this.word.set(out.subarray(10 * r, 10 * r + 10), rows[r]);
  }

  pulse(active, ask) {
    if (this.pending === null) {
      // Delivery only. During repair interact already ticked the same hand.
      this.tick(active);
      this.pending = this.read(ask);
    }
    return super.pulse(active, ask);
  }
}

// settle(level, seed) of spindle/law.py: Loom's simulate with the Spindle hand and the
// hand stream 638. Options pass through to simulate (collider, inflate, progress).
export function settle(level, seed, options = {}) {
  return simulate(level, seed, { ...options, exchange: Spindle, handStream: 638 });
}
