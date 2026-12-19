// Unison Loom: model/candidate_laws/unison_loom/law.py (Loom with turns, tick and
// interact, and simulate), operation for operation. The moving hand crosses the same
// link its load drives.
//
// simulate() executes every pass of the law in full: the comparator readings, the two
// repair schedules (checked against each other), the hand exchange on every contact, the
// Wilson loops and gradient of every corner, the drift of every seam, the rate and close
// readings, the consent word and the commit of every home, and at the end the literal
// journal flood with a hand read at every delivery version. Nothing is skipped or
// replaced by a closed form, and the run stops only on the law's own consent word.

import { fma } from './float.js';
import { cos, sin } from './libm.js';
import { defaultRng } from './random.js';
import { sphere, adjacency, layers, repairPass, flood, consent, lastPassGain, verify } from './sphere.js';
import { appointments } from './candidate.js';
import { changes } from './versions.js';
import { cmulInto } from './numeric.js';
import { gemv5N, gemv5T } from './blas.js';
import { P, Q } from './ports.js';
import { Weave } from './weave.js';
import { Mesh, S, central, channels } from './connection.js';
import { zlibCompress, base64Encode, base64Decode } from './deflate.js';
import { sha256Hex } from './sha256.js';

export const BOOKINGS = [];
for (const l of [1, 2]) for (const b of [6090, 7090, 8090, 9090]) BOOKINGS.push([l, b + l + 1]);

const fail = (msg) => {
  throw new Error(msg);
};

// np.expm1(1j * z) for a real z, written to out[o], out[o + 1].
// 1j * z is NumPy's fused product (0, 1)(z, 0) = (fma(0, z, -0), fma(0, 0, z)); the complex
// expm1 of NumPy is (expm1(x) cos y - 2 a a, exp(x) sin y) with a = sin(y / 2), the first
// product fused with the subtraction as the compiled loop does it. Here x is a signed
// zero, so expm1(x) = x and exp(x) = 1 exactly.
function expm1I(z, out, o) {
  const x = fma(0, z, -(1 * 0));
  const y = fma(0, 0, 1 * z);
  if (x !== 0) fail('expm1: a nonzero real part');
  const a = sin(y / 2);
  out[o] = fma(x, cos(y), -((2 * a) * a));
  out[o + 1] = 1 * sin(y);
}

export class Loom extends Weave {
  // turns(lo, hi): eye(5) + c P[port] + conj(c) Q[port] for every seam, c = expm1(i z)
  // and z = sqrt(S) (lo - hi) / 2.
  turns(lo, hi) {
    const E = lo.length;
    const out = new Float64Array(50 * E);
    const c = new Float64Array(2);
    const a = new Float64Array(2);
    const b = new Float64Array(2);
    const root = Math.sqrt(S);
    for (let e = 0; e < E; e++) {
      const z = (root * (lo[e] - hi[e])) / 2;
      expm1I(z, c, 0);
      const p = P[this.port[e]];
      const q = Q[this.port[e]];
      const base = 50 * e;
      for (let r = 0; r < 5; r++) {
        for (let s = 0; s < 5; s++) {
          const k = 10 * r + 2 * s;
          cmulInto(c[0], c[1], p[k], p[k + 1], a, 0);
          cmulInto(c[0], -c[1], q[k], q[k + 1], b, 0);
          // np.eye(5) is cast to (v, 0) for the complex sum.
          const re = (r === s ? 1 : 0) + a[0];
          const im = 0 + a[1];
          out[base + k] = re + b[0];
          out[base + k + 1] = im + b[1];
        }
      }
    }
    return out;
  }

  // tick(): word[:, 3:] *= exp(-1j THETA) for every home.
  tick() {
    this.advance(new Uint8Array(this.n).fill(1));
  }

  // interact(codes, turns, links, flux): the hand of each contact, layer by layer.
  interact(codes, turns, links, flux) {
    if (this.pending !== null) fail('uncommitted sign');
    this.tick();
    const word = this.word;
    const conj = new Float64Array(50);
    const a = new Float64Array(10);
    const b = new Float64Array(10);
    const swapped = new Float64Array(10);
    const kept = new Float64Array(10);
    for (const batch of this.layers) {
      // All contacts of a layer touch distinct homes, so contact by contact is the same
      // as NumPy's vectorized layer.
      for (let q = 0; q < batch.length; q += 5) {
        const id = batch[q];
        const i = batch[q + 1];
        const j = batch[q + 2];
        const left = batch[q + 3];
        const k = this.idx[id];
        // a = turns[k] @ word[i]; b = adj(turns[k]) @ word[j]
        gemv5N(turns, 50 * k, word, 10 * i, a, 0);
        for (let t = 0; t < 50; t += 2) {
          conj[t] = turns[50 * k + t];
          conj[t + 1] = -turns[50 * k + t + 1];
        }
        gemv5T(conj, 0, word, 10 * j, b, 0);
        const w = codes[3 * i + left];
        const odd = (Math.floor(w / 27) + (Math.floor(w / 9) % 3)) % 2;
        const swap = odd === 1 && flux[k] !== 0;
        // np.where evaluates both branches: adj(links[k]) @ b and links[k] @ a.
        for (let t = 0; t < 50; t += 2) {
          conj[t] = links[50 * k + t];
          conj[t + 1] = -links[50 * k + t + 1];
        }
        gemv5T(conj, 0, b, 0, swapped, 0);
        gemv5N(links, 50 * k, a, 0, kept, 0);
        word.set(swap ? swapped : a, 10 * i);
        word.set(swap ? kept : b, 10 * j);
      }
    }
    this.pending = this.read(changes(codes, this.n));
  }
}

// simulate(level, seed, options) of loom/law.py. Options: exchange (the journal class,
// Loom by default), handStream (637 for Loom, 638 for Spindle), collider (an alternative
// forward repair service, as the RER adapter uses), inflate (zlib inflate, to decode the
// records back for the audit exactly as sphere.verify reads them; without it the audit
// reads the same bytes before compression) and progress (called after every pass).
export function simulate(level, seed, options = {}) {
  const { exchange = Loom, handStream = 637, collider = null, inflate = null, progress = null } = options;
  const rng = defaultRng(seed);
  const faces = sphere(level);
  const n = faces.length;
  const LOADS = [0, 1, 1, 1, 1, 1, 2];
  const labels = rng.integers(7, n);
  const initial = Uint8Array.from(labels, (k) => LOADS[k]);
  const log = {
    level,
    seed,
    faces,
    neighbors: adjacency(faces),
    ballots: Array.from(rng.permutation(n)),
    initial_loads: Array.from(initial),
  };
  const appts = appointments(log);
  const { visits, order, ind, chart } = appts;
  log.partners = visits;
  const schedules = [layers(order, visits, false), layers(order, visits, true)];
  const lower = Int32Array.from(order, ([i]) => i);
  const position = Int32Array.from(order, ([i, j]) => visits[i].indexOf(j));
  const loads = initial.slice();
  const check = initial.slice();
  const fl = flood(log.neighbors);
  const stopWord = () => consent(loads, log.neighbors, fl.latest_seal_version);

  const flags = [stopWord()];
  const writes = new exchange(log, flags[0], defaultRng([seed, handStream]), appts);
  const mesh = new Mesh(log, appts);
  const E = chart.seams;
  const V = chart.corners;
  let links = null;
  let electric = new Float64Array(50 * E);
  const readings = { lo: [], hi: [], rate: [], close: [] };
  const journal = [];
  const spread = Math.sqrt(2 / S);
  const root = Math.sqrt(S);
  while (flags[flags.length - 1] === 3) {
    const middle = central(electric, E, new Float64Array(E));
    const noise = rng.normal(2 * E);
    const lo = new Float64Array(E);
    const hi = new Float64Array(E);
    for (let e = 0; e < E; e++) {
      lo[e] = middle[e] + spread * noise[e];
      hi[e] = middle[e] + spread * noise[E + e];
    }
    for (let e = 0; e < E; e++) if (lo[e] === hi[e]) throw new Error('unresolved comparator tie');
    const winner = Uint8Array.from(ind, (e) => (lo[e] > hi[e] ? 1 : 0));
    const codes = collider ? collider(order, visits, loads, winner) : repairPass(loads, schedules[0], winner, new Uint8Array(3 * n));
    const other = repairPass(check, schedules[1], winner, new Uint8Array(3 * n));
    for (let q = 0; q < 3 * n; q++) if (codes[q] !== other[q]) fail('order dependence');
    const flux = new Float64Array(E);
    for (let k = 0; k < order.length; k++) {
      const code = codes[3 * lower[k] + position[k]];
      flux[ind[k]] = (Math.floor(code / 3) % 3) - Math.floor(code / 27);
    }
    const turns = writes.turns(lo, hi);
    if (links === null) links = turns.slice();
    writes.interact(codes, turns, links, flux);
    const loops = new Float64Array(50 * V);
    const grad = new Float64Array(50 * E);
    mesh.evaluate(links, loops, grad);
    const rate = channels(loops, V, new Float64Array(4 * V));
    const rateNoise = rng.normal(4 * V);
    for (let q = 0; q < 4 * V; q++) rate[q] += rateNoise[q] / root;
    const nextLinks = new Float64Array(50 * E);
    const nextElectric = new Float64Array(50 * E);
    mesh.step(links, electric, flux, grad, nextLinks, nextElectric);
    links = nextLinks;
    electric = nextElectric;
    const close = central(electric, E, new Float64Array(E));
    const closeNoise = rng.normal(E);
    for (let e = 0; e < E; e++) close[e] += closeNoise[e] / root;
    const flag = stopWord();
    writes.repair(codes, lo, hi, rate, close, flag);
    journal.push(codes);
    readings.lo.push(lo);
    readings.hi.push(hi);
    readings.rate.push(rate);
    readings.close.push(close);
    flags.push(flag);
    if (progress) progress({ pass: journal.length, flag, homes: n });
  }
  const T = journal.length;
  // np.concatenate(journal, axis=1): home by home, all passes of that home in order.
  const raw = new Uint8Array(3 * T * n);
  for (let t = 0; t < T; t++) {
    const codes = journal[t];
    for (let i = 0; i < n; i++) {
      raw[3 * T * i + 3 * t] = codes[3 * i];
      raw[3 * T * i + 3 * t + 1] = codes[3 * i + 1];
      raw[3 * T * i + 3 * t + 2] = codes[3 * i + 2];
    }
  }
  let zeros = 0;
  let twos = 0;
  for (const v of initial) {
    if (v === 0) zeros++;
    else if (v === 2) twos++;
  }
  Object.assign(log, {
    passes: T,
    comparisons_per_observer: 3 * T,
    records: base64Encode(zlibCompress(raw)),
    records_sha256: sha256Hex(raw),
    stop_flags: flags,
    final_loads: Array.from(loads),
    schedules_checked: 2,
    strict_repairs: Math.min(zeros, twos),
    flood: fl,
  });
  const decoded = recordsOf(log, inflate, raw);
  log.last_pass_gain = lastPassGain(decoded, n, T);
  verify(log, decoded);
  const stack = (rows, size) => {
    const out = new Float64Array(T * size);
    rows.forEach((row, t) => out.set(row, t * size));
    return out;
  };
  const tape = {
    lo: { data: stack(readings.lo, E), shape: [T, E] },
    hi: { data: stack(readings.hi, E), shape: [T, E] },
    rate: { data: stack(readings.rate, 4 * V), shape: [T, V, 4] },
    close: { data: stack(readings.close, E), shape: [T, E] },
  };
  return { log, tape, book: writes.finish(), codes: decoded };
}

// sphere._codes(log): the records decoded and checked against their digest.
export function recordsOf(log, inflate, fallback) {
  let raw = fallback;
  if (inflate) {
    raw = inflate(base64Decode(log.records));
  }
  if (sha256Hex(raw) !== log.records_sha256) fail('changed comparison stream');
  return raw;
}
