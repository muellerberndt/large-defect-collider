// Delivery to named receivers: model/candidate_laws/unison/observer.py (packets, unpack,
// delivered) with chime/delivery.receive and unison/reader.verify.
//
// Each home sends one immutable packet: its address, face, contacts, ballot, partners,
// opening load, the consent words, its comparison codes, the field readings on its own
// sides and corners, its recorded reads and its active root. Journals flood one hop per
// version. A receiver rebuilds the whole active history from the packets alone, audits
// it, replays the version chain from the recorded reads, and recomputes its own seal.
// receipts() returns observer.delivered()'s receipt for each receiver.

import { adjacency, verify as verifyRecords } from './sphere.js';
import { seamChart } from './memory.js';
import { Versions, checkSeal } from './versions.js';
import { sha256Hex, hex } from './sha256.js';

const fail = (msg) => {
  throw new Error(msg);
};

// packets(log, tape, book) of observer.py. codes: n rows of 3 T bytes (the records).
export function packets(log, codes, tape, book) {
  const n = log.faces.length;
  const T = log.passes;
  const chart = seamChart(log.faces);
  const E = chart.seams;
  const width = tape.rate.shape.length === 3 ? tape.rate.shape[2] : 1;
  const V = tape.rate.shape[1];
  const out = [];
  for (let i = 0; i < n; i++) {
    const face = log.faces[i];
    const rate = new Float64Array(T * 3 * width);
    const cols = { lo: new Float64Array(3 * T), hi: new Float64Array(3 * T), close: new Float64Array(3 * T) };
    const hand = new Int8Array(T);
    for (let t = 0; t < T; t++) {
      for (let s = 0; s < 3; s++) {
        for (let w = 0; w < width; w++) rate[(3 * t + s) * width + w] = tape.rate.data[(t * V + face[s]) * width + w];
        const e = chart.slots[3 * i + s];
        for (const k of ['lo', 'hi', 'close']) cols[k][3 * t + s] = tape[k].data[t * E + e];
      }
      hand[t] = book.hand[t * n + i];
    }
    out.push({
      home: i,
      face,
      neighbors: log.neighbors[i],
      ballot: log.ballots[i],
      peers: log.partners[i],
      opening: log.initial_loads[i],
      consent: log.stop_flags,
      codes: codes.subarray(3 * T * i, 3 * T * (i + 1)),
      rate,
      width,
      hand,
      root: book.active_root.subarray(32 * i, 32 * i + 32),
      ...cols,
    });
  }
  return out;
}

// delivery.receive(log, local, receiver): one immutable packet per origin, flooded by
// reference and dereferenced at the receiver, in arrival order. Every home holds the set
// of origins it knows (a bitset); at each version it ORs in its neighbours' sets of the
// previous version. The receiver logs each new origin as [origin, version, neighbour],
// neighbour by neighbour in its own order, lowest origin first.
export function receive(log, local, receiver = 0) {
  const byOrigin = new Map(local.map((p) => [p.home, p]));
  const links = local.map((p) => p.neighbors);
  const n = links.length;
  if (byOrigin.size !== n) fail('duplicate home');
  const W = (n + 31) >>> 5;
  const lastMask = n & 31 ? ((1 << (n & 31)) - 1) >>> 0 : 0xffffffff;
  let known = new Uint32Array(n * W);
  let fresh = new Uint32Array(n * W);
  for (let i = 0; i < n; i++) known[i * W + (i >>> 5)] = (1 << (i & 31)) >>> 0;
  const allFull = () => {
    for (let i = 0; i < n; i++) {
      for (let w = 0; w < W - 1; w++) if (known[i * W + w] !== 0xffffffff) return false;
      if (known[i * W + W - 1] !== lastMask) return false;
    }
    return true;
  };
  const inbox = [byOrigin.get(receiver)];
  const routes = [[receiver, 0, null]];
  let version = 0;
  while (!allFull()) {
    version++;
    fresh.set(known);
    for (let i = 0; i < n; i++) {
      const at = i * W;
      for (const peer of links[i]) {
        const from = peer * W;
        if (i === receiver) {
          for (let w = 0; w < W; w++) {
            let delta = (known[from + w] & ~fresh[at + w]) >>> 0;
            while (delta) {
              const tag = delta & -delta;
              const origin = w * 32 + 31 - Math.clz32(tag);
              inbox.push(byOrigin.get(origin));
              routes.push([origin, version, peer]);
              delta = (delta ^ tag) >>> 0;
            }
          }
        }
        for (let w = 0; w < W; w++) fresh[at + w] |= known[from + w];
      }
    }
    let same = true;
    for (let q = 0; q < n * W; q++) {
      if (fresh[q] !== known[q]) {
        same = false;
        break;
      }
    }
    if (same) fail('incomplete journal');
    [known, fresh] = [fresh, known];
  }
  if (receiver === 0) {
    const expected = log.flood.observer_0_arrivals;
    const same =
      expected.length === routes.length &&
      routes.every((r, k) => r[0] === expected[k][0] && r[1] === expected[k][1] && r[2] === expected[k][2]);
    if (!same) fail('arrival mismatch');
  }
  return { inbox, routes };
}

const sameRows = (a, b) => a.length === b.length && a.every((row, i) => row.length === b[i].length && row.every((v, j) => v === b[i][j]));

// unpack(inbox, corner_bundle) of observer.py: reconstruct all active prefixes solely
// from relayed packets. Returns the received records, tape, hands and active digest.
// observer.py also stores the codes zlib-compressed in the rebuilt log and reader.verify
// decompresses them again; that lossless round trip is not repeated here, and the audit
// reads the same bytes with the same digest.
export function unpack(inbox) {
  const items = inbox.slice().sort((a, b) => a.home - b.home);
  const n = items.length;
  let L = 0;
  while (20 * 4 ** L < n) L++;
  if (n !== 20 * 4 ** L || items.some((p, i) => p.home !== i)) fail('missing or duplicate origin');
  const flags = items[0].consent;
  const T = flags.length - 1;
  if (items.some((p) => p.consent.length !== flags.length || p.consent.some((f, k) => f !== flags[k]))) {
    fail('consent disagreement');
  }
  const codes = new Uint8Array(3 * T * n);
  items.forEach((p, i) => {
    if (p.codes.length !== 3 * T) fail('invalid packet column');
    codes.set(p.codes, 3 * T * i);
  });
  const initial = items.map((p) => p.opening);
  const final = T ? items.map((p, i) => Math.floor(codes[3 * T * i + 3 * T - 1] / 3) % 3) : initial.slice();
  let zeros = 0;
  let twos = 0;
  for (const v of initial) {
    if (v === 0) zeros++;
    else if (v === 2) twos++;
  }
  const log = {
    level: L,
    faces: items.map((p) => p.face),
    neighbors: items.map((p) => p.neighbors),
    ballots: items.map((p) => p.ballot),
    partners: items.map((p) => p.peers),
    initial_loads: initial,
    final_loads: final,
    stop_flags: flags,
    passes: T,
    comparisons_per_observer: 3 * T,
    strict_repairs: Math.min(zeros, twos),
    records_sha256: sha256Hex(codes),
  };
  const ranks = log.ballots.slice().sort((a, b) => a - b);
  if (ranks.some((v, i) => v !== i)) fail('not a permutation');
  const chart = seamChart(log.faces);
  const E = chart.seams;
  const V = chart.corners;
  const width = items[0].width;
  const tape = {
    lo: { data: new Float64Array(T * E).fill(NaN), shape: [T, E] },
    hi: { data: new Float64Array(T * E).fill(NaN), shape: [T, E] },
    rate: { data: new Float64Array(T * V * width).fill(NaN), shape: width === 1 ? [T, V] : [T, V, width] },
    close: { data: new Float64Array(T * E).fill(NaN), shape: [T, E] },
  };
  for (const p of items) {
    for (const k of ['lo', 'hi', 'rate', 'close']) {
      const w = k === 'rate' ? width : 1;
      const col = p[k];
      if (col.length !== T * 3 * w || (k === 'rate' && p.width !== width)) fail('invalid packet column');
      for (let q = 0; q < col.length; q++) if (!Number.isFinite(col[q])) fail('invalid packet column');
      const dest = tape[k].data;
      const size = k === 'rate' ? V * width : E;
      for (let t = 0; t < T; t++) {
        for (let s = 0; s < 3; s++) {
          const target = k === 'rate' ? p.face[s] : chart.slots[3 * p.home + s];
          for (let c = 0; c < w; c++) {
            const at = t * size + target * w + c;
            const value = col[(3 * t + s) * w + c];
            const prev = dest[at];
            if (Number.isFinite(prev) && prev !== value) fail('conflicting copies');
            dest[at] = value;
          }
        }
      }
    }
  }
  readerVerify(log, codes, tape, chart, width);
  const hands = new Int8Array(T * n);
  items.forEach((p, i) => {
    if (p.hand.length !== T) fail('invalid packet column');
    for (let t = 0; t < T; t++) hands[t * n + i] = p.hand[t];
  });
  const replay = new Versions(log, flags[0], { hand: hands }, chart.slots);
  const loadsAt = (t) => (t ? Array.from({ length: n }, (_, i) => Math.floor(codes[3 * T * i + 3 * t - 1] / 3) % 3) : initial);
  const current = new Uint8Array(3 * n);
  const slice = (k, t) => {
    const size = k === 'rate' ? V * width : E;
    return tape[k].data.subarray(t * size, (t + 1) * size);
  };
  for (let t = 0; t <= T; t++) {
    const loads = loadsAt(t);
    const word = (loads.some((v) => v === 0) ? 1 : 0) + 2 * (loads.some((v) => v === 2) ? 1 : 0);
    if (word !== flags[t]) fail('invalid consent');
    if (t) {
      for (let i = 0; i < n; i++) for (let s = 0; s < 3; s++) current[3 * i + s] = codes[3 * T * i + 3 * (t - 1) + s];
      replay.repair(current, slice('lo', t - 1), slice('hi', t - 1), slice('rate', t - 1), slice('close', t - 1), flags[t], width);
    }
  }
  for (let i = 0; i < n; i++) {
    for (let b = 0; b < 32; b++) if (replay.root[32 * i + b] !== items[i].root[b]) fail('broken active chain');
  }
  return { log, codes, tape, hands, digest: sha256Hex(replay.root) };
}

// reader.verify(log, tape): the records, the tape shapes and the split of every odd load.
// With the corner bundle the rate column read is the middle reading (index 1).
export function readerVerify(log, codes, tape, chart, width) {
  log = { ...log, comparisons_per_observer: 3 * log.passes };
  if (!sameRows(adjacency(log.faces), log.neighbors)) fail('wrong contact geometry');
  verifyRecords(log, codes);
  const T = log.passes;
  const E = chart.seams;
  const V = chart.corners;
  for (const k of ['lo', 'hi', 'rate', 'close']) {
    const { data } = tape[k];
    const want = k === 'rate' ? T * V * width : T * E;
    if (data.length !== want) fail('missing data');
    if (k === 'rate') {
      const c = width === 1 ? 0 : 1;
      for (let q = 0; q < T * V; q++) if (!Number.isFinite(data[q * width + c])) fail('missing data');
    } else {
      for (let q = 0; q < want; q++) if (!Number.isFinite(data[q])) fail('missing data');
    }
  }
  const n = log.faces.length;
  const lo = tape.lo.data;
  const hi = tape.hi.data;
  for (let i = 0; i < n; i++) {
    log.partners[i].forEach((peer, j) => {
      if (i >= peer) return;
      const e = chart.slots[3 * i + log.neighbors[i].indexOf(peer)];
      for (let t = 0; t < T; t++) {
        const code = codes[3 * T * i + 3 * t + j];
        const total = Math.floor(code / 27) + (Math.floor(code / 9) % 3);
        const odd = total % 2;
        const a = lo[t * E + e];
        const b = hi[t * E + e];
        if (a === b) fail('split disagrees with recorded comparison');
        const win = a > b ? 1 : 0;
        if (Math.floor(code / 3) % 3 !== Math.floor(total / 2) + odd * win) fail('split disagrees with recorded comparison');
      }
    });
  }
}

// observer.delivered(log, tape, book, who) for each receiver: the packets are flooded to
// that receiver, which rebuilds and audits the whole active history from its own inbox
// and recomputes its own seal.
export function receipts(log, codes, tape, book, receivers) {
  const local = packets(log, codes, tape, book);
  const n = log.faces.length;
  return receivers.map((who) => {
    if (!Number.isInteger(who) || who < 0 || who >= n) fail('no such receiver');
    const { inbox, routes } = receive(log, local, who);
    const shared = unpack(inbox);
    const T = shared.log.passes;
    const arrives = T + routes[routes.length - 1][1];
    if (arrives + 1 !== book.seal[who]) fail('seal count');
    checkSeal(
      routes,
      T,
      who,
      book.active_root.subarray(32 * who, 32 * who + 32),
      shared.digest,
      book.hand[arrives * n + who],
      book.local_root.subarray(32 * who, 32 * who + 32),
    );
    return {
      receiver: who,
      first: 0,
      last_repair: T,
      last_receipt: arrives,
      seal: arrives + 1,
      active_sha256: shared.digest,
      local_sha256: hex(book.local_root, 32 * who, 32),
    };
  });
}
