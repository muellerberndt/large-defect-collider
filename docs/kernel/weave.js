// The hand of the Unison family: FACE, BASE, PLUS, TEST, colours, setup and the Weave
// journal (read and pulse) of model/candidate_laws/unison_weave/law.py, step for step.
// Weave.interact itself belongs to the Weave law and is not used by Loom or Spindle,
// which replace it (loom.js).
//
// The hand of a home is a five-mode word, interleaved (re, im) in a Float64Array of
// 10 n doubles. Every elementwise step is NumPy's (numeric.js).

import { cmulInto, cdivRealInto, sum5Into, cabs } from './numeric.js';
import { sphere, layers } from './sphere.js';
import { appointments } from './candidate.js';
import { Versions, ER, EI } from './versions.js';

// FACE = [0, 1, 5]: the port of a seam whose corner colours differ by XOR 1, 2 or 3.
export const FACE = [0, 1, 5];
export const BASE = [0, 1, 0, 2, 1, 2, 1, 3, 0, 3, 2, 3];

// PLUS = np.array([1., 0, 0, 1, 0], complex) / np.sqrt(2.): Smith division by (sqrt 2, 0).
export const PLUS = new Float64Array(10);
{
  const unit = [1, 0, 0, 1, 0];
  for (let k = 0; k < 5; k++) cdivRealInto(unit[k], 0, Math.sqrt(2), PLUS, 2 * k);
}

// TEST = [PLUS, PLUS * [1, 1, 1, 1j, 1]]: the two read bases, row by row.
export const TEST = [PLUS.slice(), new Float64Array(10)];
{
  const tilt = [
    [1, 0],
    [1, 0],
    [1, 0],
    [0, 1],
    [1, 0],
  ];
  for (let k = 0; k < 5; k++) cmulInto(PLUS[2 * k], PLUS[2 * k + 1], tilt[k][0], tilt[k][1], TEST[1], 2 * k);
}

// colours(level): four corner colours. On refinement an old corner gets zero and a new
// one the XOR of the colours of the two ends of its parent side (sides of sphere(l) in
// sorted order, as np.unique numbers them).
export function colours(level) {
  let corner = Uint8Array.from(BASE);
  for (let l = 0; l < level; l++) {
    const f = sphere(l);
    const keys = new Set();
    const KEY = 2 ** 22;
    for (const row of f) {
      for (let s = 0; s < 3; s++) {
        const a = row[s];
        const b = row[(s + 1) % 3];
        keys.add(Math.min(a, b) * KEY + Math.max(a, b));
      }
    }
    const sorted = [...keys].sort((x, y) => x - y);
    const next = new Uint8Array(corner.length + sorted.length);
    sorted.forEach((key, e) => {
      const i = Math.floor(key / KEY);
      const j = key - i * KEY;
      next[corner.length + e] = corner[i] ^ corner[j];
    });
    corner = next;
  }
  return corner;
}

// setup(info): the appointments and the port of every seam.
export function setup(info, appts = appointments(info)) {
  const { visits, order, ind, chart } = appts;
  const same = visits.length === info.partners.length &&
    visits.every((row, i) => row.length === info.partners[i].length && row.every((v, k) => v === info.partners[i][k]));
  if (!same) throw new Error('inconsistent appointment order');
  const c = colours(info.level);
  const E = chart.seams;
  const port = new Uint8Array(E);
  for (let e = 0; e < E; e++) {
    const k = c[chart.edges[2 * e]] ^ c[chart.edges[2 * e + 1]];
    if (k === 0) throw new Error('uncoloured edge');
    port[e] = FACE[k - 1];
  }
  return { visits, order, idx: ind, port };
}

export class Weave extends Versions {
  // appts: appointments(log), computed once by the caller and shared.
  constructor(log, flag, source, appts) {
    super(log, flag, source, appts.chart.slots);
    const { visits, order, idx, port } = setup(log, appts);
    this.idx = idx;
    this.port = port;
    this.order = order;
    this.layers = layers(order, visits);
    this.visits = visits;
    this.word = new Float64Array(10 * this.n);
    for (let i = 0; i < this.n; i++) this.word.set(PLUS, 10 * i);
    this.pending = null;
  }

  // read(ask): one sharp read of every asked hand in its basis, then re-preparation.
  read(ask) {
    const n = this.n;
    const word = this.word;
    const prob = [];
    const term = new Float64Array(10);
    const total = new Float64Array(2);
    for (let i = 0; i < n; i++) {
      if (!ask[i]) continue;
      const view = TEST[this.basis[i]];
      // view.conj() * sample, then the sum over the five modes, abs and the square.
      for (let k = 0; k < 5; k++) {
        cmulInto(view[2 * k], -view[2 * k + 1], word[10 * i + 2 * k], word[10 * i + 2 * k + 1], term, 2 * k);
      }
      sum5Into(term, 0, 2, total, 0);
      const a = cabs(total[0], total[1]);
      prob.push(a * a);
    }
    for (const p of prob) if (!Number.isFinite(p) || p > 1 + 1e-10) throw new Error('invalid hand');
    const u = this.source.random(prob.length);
    const signs = new Int8Array(n);
    let q = 0;
    for (let i = 0; i < n; i++) {
      if (!ask[i]) continue;
      signs[i] = u[q] < prob[q] ? 1 : -1;
      q++;
      this.word.set(PLUS, 10 * i);
    }
    return signs;
  }

  // The Weave delivery advance: the doublet of every active hand turns by -THETA.
  advance(active) {
    const word = this.word;
    const t = new Float64Array(2);
    for (let i = 0; i < this.n; i++) {
      if (!active[i]) continue;
      for (let k = 3; k < 5; k++) {
        const o = 10 * i + 2 * k;
        cmulInto(word[o], word[o + 1], ER, EI, t, 0);
        word[o] = t[0];
        word[o + 1] = t[1];
      }
    }
  }

  pulse(active, ask) {
    let sign;
    if (this.pending === null) {
      // A final delivery advances the ordinary central hand only.
      this.advance(active);
      sign = this.read(ask);
    } else {
      sign = this.pending;
      this.pending = null;
    }
    for (let i = 0; i < this.n; i++) {
      if ((ask[i] && !active[i]) || (sign[i] !== 0) !== Boolean(ask[i])) throw new Error('wrong hand mask');
    }
    this.hands.push(sign);
    return sign;
  }
}
