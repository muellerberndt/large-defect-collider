// Local phase, record append and transmission by previous-version references:
// model/candidate_laws/unison/versions.py (Versions with pulse, repair and finish; audit;
// check_seal).
//
// Every home keeps a ratio of two amplitudes. A pulse multiplies it by exp(-i THETA) on
// every active home and reads it at the homes that ask; a read resets it to 1. NumPy's
// complex multiply on arm64 is fused: re = fma(zr, er, -(zi * ei)), im = fma(zr, ei, zi * er).
// The amplitude of a home is therefore the k-th fused power of exp(-i THETA), k the number
// of pulses since its last read, and the kernel keeps k and a table of powers. The value
// exp(-i THETA) calls the platform cos and sin, so it is an exported table (data/numpy.js).

import { fma, fromHex } from './float.js';
import { sha256Into, sha256 } from './sha256.js';
import { EXP_MINUS_I_THETA } from './data/numpy.js';
import { eccentricities, distances } from './sphere.js';

const ER = fromHex(EXP_MINUS_I_THETA[0]);
const EI = fromHex(EXP_MINUS_I_THETA[1]);
const POW_RE = [1];
const POW_IM = [0];

function power(k) {
  while (POW_RE.length <= k) {
    const zr = POW_RE[POW_RE.length - 1];
    const zi = POW_IM[POW_IM.length - 1];
    POW_RE.push(fma(zr, ER, -(zi * EI)));
    POW_IM.push(fma(zr, EI, zi * ER));
  }
  return k;
}

// The k-th fused power of exp(-i THETA) as [re, im].
export function amplitude(k) {
  power(k);
  return [POW_RE[k], POW_IM[k]];
}

const fail = (msg) => {
  throw new Error(msg);
};

function putInt32(row, at, v) {
  row[at] = v & 0xff;
  row[at + 1] = (v >>> 8) & 0xff;
  row[at + 2] = (v >>> 16) & 0xff;
  row[at + 3] = (v >>> 24) & 0xff;
}

// changes(codes): does any of the home's three comparisons move its load?
export function changes(codes, n) {
  const ask = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    for (let s = 0; s < 3; s++) {
      const c = codes[3 * i + s];
      if (Math.floor(c / 3) % 3 !== Math.floor(c / 27)) {
        ask[i] = 1;
        break;
      }
    }
  }
  return ask;
}

export class Versions {
  // source: a Generator (the private read source, default_rng([seed, 637])) or a
  // replay of the recorded hands, { hand: Int8Array rows x n }.
  constructor(log, flag, source, chart) {
    const n = log.faces.length;
    this.n = n;
    this.links = log.neighbors;
    this.faces = log.faces;
    this.slot = chart.slots;
    this.source = source;
    this.count = new Int32Array(n); // pulses since the last read
    this.hands = [];
    this.end = new Int32Array(n);
    const row = new Uint8Array(46);
    this.root = new Uint8Array(32 * n);
    for (let i = 0; i < n; i++) {
      putInt32(row, 0, i);
      for (let s = 0; s < 3; s++) {
        putInt32(row, 4 + 4 * s, log.faces[i][s]);
        putInt32(row, 16 + 4 * s, log.neighbors[i][s]);
        putInt32(row, 28 + 4 * s, log.partners[i][s]);
      }
      row[40] = log.initial_loads[i];
      putInt32(row, 41, log.ballots[i]);
      row[45] = flag;
      sha256Into(row, 0, 46, this.root, 32 * i);
    }
  }

  pulse(active, ask) {
    const n = this.n;
    for (let i = 0; i < n; i++) if (ask[i] && !active[i]) fail('read on halted program');
    let hand;
    if (this.source && typeof this.source.random === 'function') {
      for (let i = 0; i < n; i++) if (active[i]) this.count[i]++;
      hand = new Int8Array(n);
      let reads = 0;
      for (let i = 0; i < n; i++) if (ask[i]) reads++;
      const u = this.source.random(reads);
      let q = 0;
      for (let i = 0; i < n; i++) {
        if (!ask[i]) continue;
        const k = power(this.count[i]);
        const mean = i % 2 ? POW_IM[k] : POW_RE[k];
        hand[i] = u[q++] < (1 + mean) / 2 ? 1 : -1;
        this.count[i] = 0; // sharp read, followed by re-preparation
      }
    } else {
      const t = this.hands.length;
      const rows = this.source.hand;
      if ((t + 1) * n > rows.length) fail('wrong read or missing hand');
      hand = rows.subarray(t * n, (t + 1) * n);
      for (let i = 0; i < n; i++) if (Math.abs(hand[i]) !== (ask[i] ? 1 : 0)) fail('wrong read or missing hand');
    }
    this.hands.push(hand);
    return hand;
  }

  // repair(codes, lo, hi, rate, close, flag): one admitted phase and one commit.
  // rate holds `width` values per corner (4 with the Arc meter, 1 without). The row of
  // home i is root[i], root[links[i]], codes[i], lo[slot[i]], hi[slot[i]], rate[faces[i]],
  // close[slot[i]], flag, hand[i]: little-endian, as hashes() lays it out.
  repair(codes, lo, hi, rate, close, flag, width = 4) {
    const n = this.n;
    const hand = this.pulse(new Uint8Array(n).fill(1), changes(codes, n));
    const size = 32 + 96 + 3 + 24 + 24 + 24 * width + 24 + 2;
    const row = new Uint8Array(size);
    const view = new DataView(row.buffer);
    const row32 = new Int32Array(row.buffer, 0, 32);
    const old = this.root;
    const old32 = new Int32Array(old.buffer, old.byteOffset, old.byteLength >> 2);
    const next = new Uint8Array(32 * n);
    const slot = this.slot;
    const links = this.links;
    const faces = this.faces;
    for (let i = 0; i < n; i++) {
      for (let w = 0; w < 8; w++) row32[w] = old32[8 * i + w];
      const link = links[i];
      for (let s = 0; s < 3; s++) {
        const from = 8 * link[s];
        for (let w = 0; w < 8; w++) row32[8 + 8 * s + w] = old32[from + w];
      }
      row[128] = codes[3 * i];
      row[129] = codes[3 * i + 1];
      row[130] = codes[3 * i + 2];
      const e0 = slot[3 * i];
      const e1 = slot[3 * i + 1];
      const e2 = slot[3 * i + 2];
      view.setFloat64(131, lo[e0], true);
      view.setFloat64(139, lo[e1], true);
      view.setFloat64(147, lo[e2], true);
      view.setFloat64(155, hi[e0], true);
      view.setFloat64(163, hi[e1], true);
      view.setFloat64(171, hi[e2], true);
      let at = 179;
      const face = faces[i];
      for (let s = 0; s < 3; s++) {
        const c = width * face[s];
        for (let w = 0; w < width; w++, at += 8) view.setFloat64(at, rate[c + w], true);
      }
      view.setFloat64(at, close[e0], true);
      view.setFloat64(at + 8, close[e1], true);
      view.setFloat64(at + 16, close[e2], true);
      row[at + 24] = flag;
      row[at + 25] = hand[i] & 0xff;
      sha256Into(row, 0, size, next, 32 * i);
    }
    this.root = next;
  }

  // finish(): stop new field samples, deliver the last version and seal once empty.
  // Home i seals in round r = ecc(i) of the flood, at version end = T + r + 1. The digest
  // of round r lists the homes at distance r + 1 (empty at the seal).
  finish() {
    const n = this.n;
    const T = this.hands.length;
    const stopRoot = this.root.slice();
    const shared = sha256(stopRoot);
    const ecc = eccentricities(this.links);
    let D = 0;
    for (let i = 0; i < n; i++) if (ecc[i] > D) D = ecc[i];
    for (let r = 0; r <= D; r++) {
      const active = new Uint8Array(n);
      const seal = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        active[i] = ecc[i] >= r ? 1 : 0;
        seal[i] = ecc[i] === r ? 1 : 0;
      }
      this.pulse(active, seal);
      for (let i = 0; i < n; i++) if (seal[i]) this.end[i] = this.hands.length;
    }
    const bytes = (n + 7) >> 3;
    const size = 32 + bytes + 1 + 32;
    const row = new Uint8Array(size);
    const local = stopRoot.slice();
    const d = new Int32Array(n);
    const order = new Int32Array(n);
    const first = new Int32Array(D + 3);
    for (let i = 0; i < n; i++) {
      distances(this.links, i, d);
      // homes sorted by distance from i: order[first[r] .. first[r + 1]) are at distance r
      first.fill(0);
      for (let j = 0; j < n; j++) first[d[j] + 1]++;
      for (let r = 0; r <= D + 1; r++) first[r + 1] += first[r];
      const fill = first.slice();
      for (let j = 0; j < n; j++) order[fill[d[j]]++] = j;
      for (let r = 0; r <= ecc[i]; r++) {
        row.fill(0);
        for (let b = 0; b < 32; b++) row[b] = local[32 * i + b];
        for (let q = first[r + 1]; q < first[r + 2]; q++) {
          const j = order[q];
          row[32 + (j >> 3)] |= 1 << (j & 7);
        }
        const sealing = r === ecc[i];
        row[32 + bytes] = this.hands[T + r][i] & 0xff;
        if (sealing) for (let b = 0; b < 32; b++) row[33 + bytes + b] = shared[b];
        sha256Into(row, 0, size, local, 32 * i);
      }
    }
    this.root = local;
    const hand = new Int8Array(this.hands.length * n);
    this.hands.forEach((h, t) => hand.set(h, t * n));
    return {
      hand,
      handShape: [this.hands.length, n],
      seal: this.end.slice(),
      active_root: stopRoot,
      local_root: local,
      passes: T,
    };
  }
}

// check_seal(routes, T, who, origin, digest, hand, expected): recompute a receiver's own
// chain from its actual arrivals and its last read.
export function checkSeal(routes, T, who, origin, digest, hand, expected) {
  const n = routes.length;
  const bytes = (n + 7) >> 3;
  const last = routes[routes.length - 1][1];
  let root = Uint8Array.from(origin);
  const row = new Uint8Array(32 + bytes + 1 + 32);
  const shared = new Uint8Array(32);
  for (let b = 0; b < 32; b++) shared[b] = parseInt(digest.substr(2 * b, 2), 16);
  for (let step = 1; step <= last + 1; step++) {
    row.fill(0);
    row.set(root, 0);
    for (const [item, t] of routes) if (t === step) row[32 + (item >> 3)] |= 1 << (item & 7);
    const sealing = step === last + 1;
    if (sealing) {
      row[32 + bytes] = ((hand % 256) + 256) % 256;
      row.set(shared, 33 + bytes);
    }
    root = sha256(row);
  }
  for (let b = 0; b < 32; b++) {
    if (root[b] !== expected[b]) fail(`receiver ${who} seal at ${T + last + 1} does not match packets`);
  }
}

// audit(log, tape, saved) of versions.py: replay the public commitments from the records,
// the tape and the recorded reads, without the private read source or the seed, and
// compare the book. codes: the decoded records (n rows of 3 T bytes).
export function audit(log, codes, tape, saved, chart) {
  const n = log.faces.length;
  const T = log.passes;
  const flags = log.stop_flags;
  for (let t = 0; t <= T; t++) {
    let zero = 0;
    let two = 0;
    for (let i = 0; i < n; i++) {
      const v = t ? Math.floor(codes[3 * T * i + 3 * t - 1] / 3) % 3 : log.initial_loads[i];
      if (v === 0) zero = 1;
      else if (v === 2) two = 1;
    }
    const word = zero + 2 * two;
    if (word !== flags[t] || (word === 3) !== t < T) fail('wrong consent word');
  }
  const replay = new Versions(log, flags[0], { hand: saved.hand }, chart);
  const width = tape.rate.shape.length === 3 ? tape.rate.shape[2] : 1;
  const E = tape.lo.shape[1];
  const V = tape.rate.shape[1];
  const current = new Uint8Array(3 * n);
  for (let t = 0; t < T; t++) {
    for (let i = 0; i < n; i++) for (let s = 0; s < 3; s++) current[3 * i + s] = codes[3 * T * i + 3 * t + s];
    const row = (k, size) => tape[k].data.subarray(t * size, (t + 1) * size);
    replay.repair(current, row('lo', E), row('hi', E), row('rate', V * width), row('close', E), flags[t + 1], width);
  }
  const book = replay.finish();
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  if (book.handShape.join(',') !== (saved.handShape || []).join(',') || !same(book.hand, saved.hand)) fail('bad commit hand');
  if (!same(book.seal, saved.seal)) fail('bad commit seal');
  if (!same(book.active_root, saved.active_root)) fail('bad commit active_root');
  if (!same(book.local_root, saved.local_root)) fail('bad commit local_root');
  if (book.passes !== saved.passes) fail('bad commit passes');
}
