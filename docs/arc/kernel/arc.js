// The Unison Arc law: model/candidate_laws/unison/candidate.py simulate() with the Arc
// meter of round_screen/law.py and the Series meter of round_screen/series.py.
//
// simulate(level, seed, options) is synchronous and pure. It returns the home record (the
// object stored as home.json), the pass tape (pass.npz) and the version book
// (versions.npz), bit for bit as the reference computes them with NumPy 2.3.5:
// every random draw comes from kernel/random.js in the reference's order, and every
// floating point operation is the IEEE operation NumPy performs, in NumPy's order.
// options.onPass(t, loads, flag) is called after each repair (t counts from 1).

import { defaultRng } from './random.js';
import { sphere, adjacency, layers as dependencyLayers, repairPass, flood as journalFlood, consent, lastPassGain, verify } from './sphere.js';
import { seamChart, differences, divergence } from './memory.js';
import { roundChart } from './chart.js';
import { Versions } from './versions.js';
import { zlibCompress, base64Encode, base64Decode } from './deflate.js';
import { sha256Hex } from './sha256.js';
import { SERIES_RX } from './data/numpy.js';

export const H = 1 / 3;
export const S = H;
export const PULSE = 2 ** 18;
export const RUNS = [
  [0, 1801],
  [1, 1802],
  [2, 1803],
  [3, 1804],
  [3, 2804],
  [3, 3804],
];
// Series constants (series.py and radar.py).
export const OFFSET = 96;
export const SERIES_SEED = 4804;
export const SEND = [77, 81, 85, 89, 93];
export const B = 15;
export const OUT = 2 ** 14;
export const BACK = 2 ** 20;
export const TRIGGER = 256;

// The launches of a stored run of round_screen/law.py: one pulse at version 1 on the first
// corner of home 0 at Level 3, none below.
export function standardLaunches(level) {
  return level === 3 ? [[1, null, PULSE]] : [];
}

// Arc meter of law.py. Each launch is [active version, corner or null for the first corner
// of home 0, signed momentum].
export class Arc {
  constructor(launches = [], { gap = 1.0 } = {}) {
    this.launches = launches.map((l) => l.slice());
    this.gap = gap;
  }

  open(log, edges) {
    const surface = roundChart(log.faces);
    if (surface.edges.length !== edges.length || surface.edges.some((v, k) => v !== edges[k])) {
      throw new Error('inconsistent sides');
    }
    this.surface = surface;
    const V = surface.area.length;
    for (const [when, site, value] of this.launches) {
      if (!Number.isInteger(when) || !(site === null || (Number.isInteger(site) && site >= 0 && site < V)) || !Number.isFinite(value)) {
        throw new Error(`launch [${when}, ${site}, ${value}] does not name a version, a corner below ${V} and a momentum`);
      }
    }
    this.pin = (this.gap * Math.sqrt(1.5)) / (2 * surface.radius);
    this.rng = defaultRng([log.seed, 4121]);
    this.home = log.faces[0][0];
    const rootWeight = new Float64Array(surface.weight.length);
    for (let e = 0; e < rootWeight.length; e++) rootWeight[e] = Math.sqrt(surface.weight[e]);
    return { area: surface.area, rootWeight, s: S };
  }

  commitRate() {}

  // kick(x, p, count, first): read the pinned position, recoil the momentum, and on the
  // first kick of a pass add the launches due at this version. Returns [read, impulse].
  kick(x, p, count, first) {
    const V = x.length;
    const pin = this.pin;
    const pos = new Float64Array(V);
    for (let i = 0; i < V; i++) pos[i] = pin * x[i];
    const noise = this.rng.normal(V);
    const read = new Float64Array(V);
    const rootS = Math.sqrt(S);
    for (let i = 0; i < V; i++) read[i] = pos[i] + noise[i] / rootS;
    const recoil = this.rng.normal(V);
    const rootQuarter = Math.sqrt(S / 4);
    for (let i = 0; i < V; i++) p[i] += pin * ((-H * pos[i]) / 2 + rootQuarter * recoil[i]);
    const impulse = new Float64Array(V);
    if (first) {
      for (const [when, site, value] of this.launches) {
        if (count === when) impulse[site === null ? this.home : site] += value;
      }
      for (let i = 0; i < V; i++) p[i] += impulse[i];
    }
    return [read, impulse];
  }
}

let rxTemplate = null;
function seriesTemplate() {
  if (!rxTemplate) {
    const bytes = base64Decode(SERIES_RX);
    rxTemplate = new Float64Array(bytes.length / 8);
    new Uint8Array(rxTemplate.buffer).set(bytes);
  }
  return rxTemplate;
}

// Listen of series.py: subtract the pilot reply predicted from earlier crossings.
export class Listen {
  constructor(reference, threshold) {
    this.reference = reference;
    this.threshold = threshold;
    this.crossings = [];
    this.samples = [];
  }

  accept(x) {
    const n = this.samples.length + 1;
    let predicted = 0;
    for (const c of this.crossings) {
      if (n - c <= this.reference.length) predicted = predicted + this.reference[n - c - 1];
    }
    const sample = x - predicted;
    this.samples.push(sample);
    if (Math.abs(sample) >= this.threshold) {
      this.crossings.push(n);
      return true;
    }
    return false;
  }
}

// Series meter of series.py: the Arc pulse at OFFSET + 1, five differential sends from
// home 0 and up to five replies triggered by the Listen feedback on home B.
export class Series extends Arc {
  constructor(mute = false) {
    super([[OFFSET + 1, null, PULSE]]);
    this.listener = new Listen(seriesTemplate(), TRIGGER);
    this.mute = mute;
  }

  open(log, edges) {
    [this.b, this.c] = log.faces[B];
    const [, a, d] = log.faces[0];
    for (const age of SEND) {
      this.launches.push([OFFSET + age + 1, a, OUT], [OFFSET + age + 1, d, -OUT]);
    }
    return super.open(log, edges);
  }

  commitRate(rate) {
    if (this.listener.accept(rate[this.b] - rate[this.c])) {
      const hits = this.listener.crossings;
      if (hits.length <= SEND.length - (this.mute ? 1 : 0)) {
        const t = hits[hits.length - 1] + 1;
        this.launches.push([t, this.b, BACK], [t, this.c, -BACK]);
      }
    }
  }
}

// appointments(log) of candidate.py.
function appointments(log, chart) {
  const ranks = log.ballots;
  const rows = log.neighbors;
  const order = [];
  rows.forEach((row, i) => {
    for (const j of row) if (i < j) order.push([i, j]);
  });
  const key = ([a, b]) => [Math.max(ranks[a], ranks[b]), Math.min(ranks[a], ranks[b])];
  order.sort((e, f) => {
    const [a0, a1] = key(e);
    const [b0, b1] = key(f);
    return b0 - a0 || b1 - a1;
  });
  const visits = rows.map(() => []);
  for (const [i, j] of order) {
    visits[i].push(j);
    visits[j].push(i);
  }
  const ind = new Int32Array(order.length);
  const seen = new Uint8Array(chart.seams);
  order.forEach(([i, j], k) => {
    ind[k] = chart.slots[3 * i + rows[i].indexOf(j)];
    seen[ind[k]]++;
  });
  if (order.length !== chart.seams || seen.some((v) => v !== 1)) throw new Error('appointments do not cover the seams');
  return { visits, order, ind };
}

// simulate(level, seed, { meter, onPass }): meter is an Arc or Series instance or null
// (the plain Unison candidate, whose rate tape has one column per corner).
export function simulate(level = 1, seed = null, { meter = null, onPass = null } = {}) {
  seed = seed === null ? 1801 + level : seed;
  const rng = defaultRng(seed);
  const faces = sphere(level);
  const n = faces.length;
  const labels = rng.integers(7, n);
  const opening = [0, 1, 1, 1, 1, 1, 2];
  const initial = new Uint8Array(n);
  for (let i = 0; i < n; i++) initial[i] = opening[labels[i]];
  const log = {
    level,
    seed,
    faces,
    neighbors: adjacency(faces),
    ballots: Array.from(rng.permutation(n)),
    initial_loads: Array.from(initial),
  };
  const chart = seamChart(faces);
  const { visits, order, ind } = appointments(log, chart);
  log.partners = visits;
  const early = dependencyLayers(order, visits, false);
  const late = dependencyLayers(order, visits, true);
  const lower = Int32Array.from(order, ([i]) => i);
  const position = Int32Array.from(order, ([i, j]) => visits[i].indexOf(j));
  const loads = initial.slice();
  const check = initial.slice();
  const flood = journalFlood(log.neighbors);
  const flags = [consent(loads)];
  const writes = new Versions(log, flags[0], defaultRng([seed, 637]), chart);
  const E = chart.seams;
  const V = chart.corners;
  const edges = chart.edges;
  const start = rng.normal(2 * V);
  const root15 = Math.sqrt(1.5);
  const x = new Float64Array(V);
  const p = new Float64Array(V);
  for (let i = 0; i < V; i++) {
    x[i] = root15 * start[i];
    p[i] = root15 * start[V + i];
  }
  const h = H;
  let s = h / (level + 1);
  let area = chart.weights;
  let rootWeight = null; // 1.0 without a meter
  if (meter) ({ area, rootWeight, s } = meter.open(log, edges));
  const rootArea = new Float64Array(V);
  for (let i = 0; i < V; i++) rootArea[i] = Math.sqrt(area[i]);
  const width = meter ? 4 : 1;
  const tape = { lo: [], hi: [], rate: [], close: [] };
  const journal = [];
  const delta = new Float64Array(E);
  const lo = () => new Float64Array(E);
  const flux = new Float64Array(E);
  const y = new Float64Array(E);
  const div = new Float64Array(V);
  const scratchA = new Float64Array(V);
  const scratchB = new Float64Array(V);
  const coins = new Uint8Array(E);
  const codes2 = new Uint8Array(3 * n);
  const c2 = Math.sqrt(2 / s);
  const cQuarter = Math.sqrt(s / 4);
  const cRate = Math.sqrt(2 * s);
  const cDrift = Math.sqrt(s / 2);
  const cClose = Math.sqrt(s);
  const halfH = h / 2;
  const negHalfH = -h / 2;
  const weigh = (arr) => {
    if (rootWeight) for (let e = 0; e < E; e++) arr[e] = rootWeight[e] * arr[e];
    return arr;
  };
  while (flags[flags.length - 1] === 3) {
    const t = journal.length + 1;
    // Both ends measure the same directed difference at half the combined precision.
    weigh(differences(x, edges, rootArea, delta));
    const noise = rng.normal(2 * E);
    const lo1 = lo();
    const hi1 = lo();
    for (let e = 0; e < E; e++) {
      lo1[e] = delta[e] + c2 * noise[e];
      hi1[e] = delta[e] + c2 * noise[E + e];
      if (lo1[e] === hi1[e]) throw new Error('unresolved comparator tie');
    }
    for (let k = 0; k < E; k++) coins[k] = lo1[ind[k]] > hi1[ind[k]] ? 1 : 0;
    const codes = new Uint8Array(3 * n);
    repairPass(loads, early, coins, codes);
    repairPass(check, late, coins, codes2);
    for (let q = 0; q < 3 * n; q++) if (codes[q] !== codes2[q]) throw new Error('order dependence');
    for (let k = 0; k < E; k++) {
      const code = codes[3 * lower[k] + position[k]];
      flux[ind[k]] = (Math.floor(code / 3) % 3) - Math.floor(code / 27);
    }
    const recoil1 = rng.normal(E);
    for (let e = 0; e < E; e++) y[e] = (flux[e] - halfH * delta[e]) + cQuarter * recoil1[e];
    divergence(weigh(y), edges, rootArea, div, scratchA, scratchB);
    for (let i = 0; i < V; i++) p[i] += div[i];
    let openingRead = null;
    let impulse = null;
    if (meter) [openingRead, impulse] = meter.kick(x, p, t, true);
    const rateNoise = rng.normal(V);
    const rateMid = new Float64Array(V);
    for (let i = 0; i < V; i++) rateMid[i] = p[i] + rateNoise[i] / cRate;
    const drift = rng.normal(V);
    for (let i = 0; i < V; i++) x[i] += h * p[i] + cDrift * drift[i];
    weigh(differences(x, edges, rootArea, delta));
    const closeNoise = rng.normal(E);
    const close = new Float64Array(E);
    for (let e = 0; e < E; e++) close[e] = delta[e] + closeNoise[e] / cClose;
    const recoil2 = rng.normal(E);
    for (let e = 0; e < E; e++) y[e] = negHalfH * delta[e] + cQuarter * recoil2[e];
    divergence(weigh(y), edges, rootArea, div, scratchA, scratchB);
    for (let i = 0; i < V; i++) p[i] += div[i];
    let rate = rateMid;
    if (meter) {
      const [finalRead] = meter.kick(x, p, t, false);
      rate = new Float64Array(4 * V);
      for (let i = 0; i < V; i++) {
        rate[4 * i] = openingRead[i];
        rate[4 * i + 1] = rateMid[i];
        rate[4 * i + 2] = finalRead[i];
        rate[4 * i + 3] = impulse[i];
      }
    }
    const flag = consent(loads);
    writes.repair(codes, lo1, hi1, rate, close, flag, width);
    if (meter) meter.commitRate(rateMid);
    journal.push(codes);
    tape.lo.push(lo1);
    tape.hi.push(hi1);
    tape.rate.push(rate);
    tape.close.push(close);
    flags.push(flag);
    if (onPass) onPass(t, loads, flag);
  }
  const T = journal.length;
  const raw = new Uint8Array(3 * T * n);
  for (let t = 0; t < T; t++) {
    const c = journal[t];
    for (let i = 0; i < n; i++) {
      raw[3 * T * i + 3 * t] = c[3 * i];
      raw[3 * T * i + 3 * t + 1] = c[3 * i + 1];
      raw[3 * T * i + 3 * t + 2] = c[3 * i + 2];
    }
  }
  let zeros = 0;
  let twos = 0;
  for (let i = 0; i < n; i++) {
    if (initial[i] === 0) zeros++;
    else if (initial[i] === 2) twos++;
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
    flood,
  });
  log.last_pass_gain = lastPassGain(raw, n, T);
  verify(log, raw);
  const book = writes.finish();
  return {
    log,
    codes: raw,
    tape: {
      lo: stack(tape.lo, [T, E]),
      hi: stack(tape.hi, [T, E]),
      rate: stack(tape.rate, meter ? [T, V, 4] : [T, V]),
      close: stack(tape.close, [T, E]),
    },
    book,
  };
}

function stack(rows, shape) {
  const size = shape.slice(1).reduce((a, b) => a * b, 1);
  const data = new Float64Array(shape[0] * size);
  rows.forEach((r, t) => data.set(r, t * size));
  return { data, shape };
}

// The meter of a stored run: the Series meter for the series seed, else the Arc meter
// with the given launches (default: the launches of law.py's RUNS).
export function makeMeter({ level, seed, series = false, mute = false, launches = null }) {
  if (series || (seed === SERIES_SEED && level === 3 && launches === null)) return new Series(mute);
  return new Arc(launches === null ? standardLaunches(level) : launches);
}

export function run(level, seed, options = {}) {
  const meter = options.meter === undefined ? makeMeter({ level, seed, ...options }) : options.meter;
  return simulate(level, seed, { meter, onPass: options.onPass || null });
}
