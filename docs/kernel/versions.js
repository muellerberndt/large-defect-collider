// Local phase, record append and transmission by previous-version references:
// model/candidate_laws/unison/versions.py (THETA, changes, hashes, Versions with pulse,
// repair and finish; audit; check_seal), step for step.
//
// finish() runs the journal flood literally: every home holds the set of origins whose
// journals it has (a bitset), every version ORs in the previous sets of its three
// neighbours, and each home seals at the first version that brings it nothing new. The
// row hashed at every version is the previous root, the bytes of the new origins, the
// read and, at the seal, the digest of the stop roots.

import { fma, fromHex } from './float.js';
import { sha256Into, sha256 } from './sha256.js';
import { EXP_MINUS_I_THETA, THETA as THETA_HEX } from './data/numpy.js';

export const THETA = fromHex(THETA_HEX); // np.pi / 6
// np.exp(-1j * THETA): NumPy's complex exponential, exported as a table (data/numpy.js);
// tools/verify-unison.mjs checks it against the transcribed libm cos and sin.
export const ER = fromHex(EXP_MINUS_I_THETA[0]);
export const EI = fromHex(EXP_MINUS_I_THETA[1]);

const fail = (msg) => {
  throw new Error(msg);
};

function putInt32(row, at, v) {
  row[at] = v & 0xff;
  row[at + 1] = (v >>> 8) & 0xff;
  row[at + 2] = (v >>> 16) & 0xff;
  row[at + 3] = (v >>> 24) & 0xff;
}

// changes(codes): does any of the home's three comparisons move its load? (n x 3 codes)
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
  // source: a Generator (the private read source) or a replay of the recorded hands,
  // { hand: Int8Array of rows x n }. slots: the seam of each face side (chart slots).
  constructor(log, flag, source, slots) {
    const n = log.faces.length;
    this.n = n;
    this.links = log.neighbors;
    this.faces = log.faces;
    this.slot = slots;
    this.source = source;
    this.phase = THETA;
    this.basis = Uint8Array.from({ length: n }, (_, i) => i % 2);
    this.amplitude = new Float64Array(2 * n); // ratio of the two amplitudes
    for (let i = 0; i < n; i++) this.amplitude[2 * i] = 1;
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
    this.snapshots = [this.root];
  }

  pulse(active, ask) {
    const n = this.n;
    for (let i = 0; i < n; i++) if (ask[i] && !active[i]) fail('read on halted program');
    let hand;
    if (this.source && typeof this.source.random === 'function') {
      // amplitude[active] *= exp(-1j * phase), NumPy's fused complex product.
      const a = this.amplitude;
      for (let i = 0; i < n; i++) {
        if (!active[i]) continue;
        const zr = a[2 * i];
        const zi = a[2 * i + 1];
        a[2 * i] = fma(zr, ER, -(zi * EI));
        a[2 * i + 1] = fma(zr, EI, zi * ER);
      }
      let reads = 0;
      for (let i = 0; i < n; i++) if (ask[i]) reads++;
      const u = this.source.random(reads);
      hand = new Int8Array(n);
      let q = 0;
      for (let i = 0; i < n; i++) {
        if (!ask[i]) continue;
        const mean = this.basis[i] ? a[2 * i + 1] : a[2 * i];
        hand[i] = u[q++] < (1 + mean) / 2 ? 1 : -1;
        a[2 * i] = 1; // sharp read, followed by re-preparation
        a[2 * i + 1] = 0;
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

  // repair(codes, lo, hi, rate, close, flag): one admitted phase and one commit. The row
  // of home i is root[i], root[links[i]], codes[i], lo[slot[i]], hi[slot[i]],
  // rate[faces[i]], close[slot[i]], flag, hand[i]: little-endian, as hashes() lays it out.
  // rate holds `width` values per corner.
  repair(codes, lo, hi, rate, close, flag, width = 4) {
    const n = this.n;
    const hand = this.pulse(new Uint8Array(n).fill(1), changes(codes, n));
    const size = 32 + 96 + 3 + 24 + 24 + 24 * width + 24 + 2;
    const row = new Uint8Array(size);
    const view = new DataView(row.buffer);
    const old = this.root;
    const next = new Uint8Array(32 * n);
    const slot = this.slot;
    const links = this.links;
    const faces = this.faces;
    for (let i = 0; i < n; i++) {
      row.set(old.subarray(32 * i, 32 * i + 32), 0);
      const link = links[i];
      for (let s = 0; s < 3; s++) row.set(old.subarray(32 * link[s], 32 * link[s] + 32), 32 + 32 * s);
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
    this.snapshots.push(next);
  }

  // finish(): stop new field samples, deliver the last version and seal once empty.
  finish() {
    const n = this.n;
    const T = this.hands.length;
    const stopRoot = this.root;
    const shared = sha256(stopRoot);
    const W = (n + 31) >>> 5;
    const nbytes = (n + 7) >> 3;
    let seen = new Uint32Array(n * W);
    let next = new Uint32Array(n * W);
    for (let i = 0; i < n; i++) seen[i * W + (i >>> 5)] = (1 << (i & 31)) >>> 0;
    const lastMask = n & 31 ? ((1 << (n & 31)) - 1) >>> 0 : 0xffffffff;
    const isFull = (arr, i) => {
      const at = i * W;
      for (let w = 0; w < W - 1; w++) if (arr[at + w] !== 0xffffffff) return false;
      return arr[at + W - 1] === lastMask;
    };
    const size = 32 + nbytes + 1 + 32;
    const row = new Uint8Array(size);
    const digest = new Uint8Array(4 * W);
    const digest32 = new Uint32Array(digest.buffer);
    const updated = new Uint8Array(32);
    const active = new Uint8Array(n);
    const seal = new Uint8Array(n);
    for (;;) {
      let open = false;
      for (let i = 0; i < n; i++) if (this.end[i] === 0) open = true;
      if (!open) break;
      for (let i = 0; i < n; i++) {
        const at = i * W;
        const [a, b, c] = this.links[i];
        const pa = a * W;
        const pb = b * W;
        const pc = c * W;
        for (let w = 0; w < W; w++) next[at + w] = seen[at + w] | seen[pa + w] | seen[pb + w] | seen[pc + w];
      }
      for (let i = 0; i < n; i++) {
        active[i] = this.end[i] === 0 ? 1 : 0;
        let same = true;
        for (let w = 0, at = i * W; w < W; w++) {
          if (seen[at + w] !== next[at + w]) {
            same = false;
            break;
          }
        }
        seal[i] = active[i] && same ? 1 : 0;
        if (seal[i] && !isFull(next, i)) fail('disconnected journal');
      }
      const hand = this.pulse(active, seal);
      // Only new origin handles belong to this delivery. Keep seal read local.
      const root = new Uint8Array(this.root);
      for (let i = 0; i < n; i++) {
        for (let w = 0, at = i * W; w < W; w++) digest32[w] = (seen[at + w] ^ next[at + w]) >>> 0;
        row.set(this.root.subarray(32 * i, 32 * i + 32), 0);
        row.set(digest.subarray(0, nbytes), 32);
        row[32 + nbytes] = hand[i] & 0xff;
        if (seal[i]) row.set(shared, 33 + nbytes);
        else row.fill(0, 33 + nbytes);
        sha256Into(row, 0, size, updated, 0);
        if (active[i]) root.set(updated, 32 * i);
      }
      this.root = root;
      for (let i = 0; i < n; i++) if (seal[i]) this.end[i] = this.hands.length;
      [seen, next] = [next, seen];
    }
    const hand = new Int8Array(this.hands.length * n);
    this.hands.forEach((h, t) => hand.set(h, t * n));
    return {
      hand,
      handShape: [this.hands.length, n],
      seal: this.end.slice(),
      active_root: stopRoot,
      local_root: this.root,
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
// compare the book. codes: the decoded records (n rows of 3 T bytes); slots: chart slots.
// Returns the snapshots (the root after the opening and after every repair).
export function audit(log, codes, tape, saved, slots) {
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
  const replay = new Versions(log, flags[0], { hand: saved.hand }, slots);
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
  return replay.snapshots;
}
