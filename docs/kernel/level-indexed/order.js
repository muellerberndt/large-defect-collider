// The causal order rebuilt from books, and an observer's own clock.
//
// Pure logic on one settled opening of the paid rule: no DOM, no clock of the
// machine, no random number outside a seeded shuffle. Everything is computed
// from the opening and from what settle() returns. Three readers are ports of
// the law's own code and reproduce its records:
//   Books.index / contacts / counterpart / past / future / measure / shortest /
//   fullTurn        experiments/diamonds/intervals.py   (class Books)
//   intervalReader, intervalDifferences   experiments/diamonds/measure.py
//   capture                               experiments/order/ack_readout/capture.py
//   AckReader, measureAck, ackReadings    experiments/order/ack_readout/read.py
//   dial, bright                          engine.py, three_phase.py
//   Books.lawJournal, historyDigest       engine.py (journal, fingerprint)
//   matchContacts                         verify.py (agreements)
//
// An event is one journal entry (register, version), version 1 or later. Two
// relations generate the order: consecutive entries of one journal, and a debit
// with its credit (one contact). No service rank and no step of the solver
// enters any function below.
import {sha256Hex} from '../sha256.js';

export const gateways = [0, 1, 7];
export const pairMasks = [3, 5, 9, 17, 6, 10, 18, 12, 20, 24];
export const pairSources = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]];

const mod = (x, m) => ((x % m) + m) % m;
const utf8 = text => new TextEncoder().encode(text);
function require(ok, why) {
  if (!ok) throw Error(why);
}
// numpy.searchsorted(a, x, side='left') and side='right' on an ascending list.
function lowerBound(a, x) {
  let lo = 0, hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
function upperBound(a, x) {
  let lo = 0, hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (a[mid] <= x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function encodeBase64(bytes) {
  let out = '';
  const n = bytes.length;
  for (let i = 0; i < n; i += 3) {
    const a = bytes[i], b = i + 1 < n ? bytes[i + 1] : 0, c = i + 2 < n ? bytes[i + 2] : 0;
    out += B64[a >> 2] + B64[((a & 3) << 4) | (b >> 4)] +
      (i + 1 < n ? B64[((b & 15) << 2) | (c >> 6)] : '=') + (i + 2 < n ? B64[c & 63] : '=');
  }
  return out;
}
const B64Index = new Int8Array(128).fill(-1);
for (let i = 0; i < 64; i++) B64Index[B64.charCodeAt(i)] = i;
export function decodeBase64(text) {
  let n = text.length;
  while (n && text[n - 1] === '=') n--;
  const out = new Uint8Array(Math.floor(n * 3 / 4));
  let bits = 0, held = 0, at = 0;
  for (let i = 0; i < n; i++) {
    const v = B64Index[text.charCodeAt(i)];
    require(v >= 0, 'Invalid base64 text');
    bits = (bits << 6) | v;
    held += 6;
    if (held >= 8) {
      held -= 8;
      out[at++] = (bits >> held) & 255;
    }
  }
  return out;
}
// A small seeded generator for the shuffled orders of reading. It selects
// among admissible orders only. No reading depends on it.
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// The clock. three_phase.py bright() and engine.py dial().
// ---------------------------------------------------------------------------
export function bright(prepared, elapsed, orientation, exitLabel) {
  const powers = [0, 1, 2].map(k => mod(k * (prepared + orientation * elapsed - exitLabel), 3));
  const coeffs = [0, 1, 2].map(i => powers.filter(p => p === i).length);
  const a = coeffs[0] - coeffs[2], b = coeffs[1] - coeffs[2];
  // |a + b*omega|^2 = a^2 - ab + b^2. Divide by 9 for normalized vectors.
  const value = a * a - a * b + b * b;
  require(value === 0 || value === 9, 'The three-phase count left its two values');
  return value === 9;
}
// A credit count is the owner's own clock reading. A debit turns no hand.
export function dial(credit, orientation = 1) {
  const sector = [0, 1, 2].find(k => bright(0, credit, orientation, k));
  return {credit, laps: orientation ? Math.floor(credit / 3) : 0, sector};
}

// ---------------------------------------------------------------------------
// Books: every register's journal, expanded on demand.
// ---------------------------------------------------------------------------
export class Books {
  // options are the options given to settle(): stock, grant, remote, mute, grants.
  constructor(opening, result, options = {}) {
    const {stock = opening.stock, grant = 0, remote = null, mute = false, grants = []} = options;
    const n = opening.hand.length, sink = n - 1;
    this.opening = opening;
    this.result = result;
    this.options = {stock, grant, remote, mute, grants};
    this.n = n;
    this.sink = sink;
    this.bea = opening.bea;
    this.names = opening.names;
    this.near = Int32Array.from(opening.near);
    this.priority = result.priority;
    this.start = result.start;
    this.tape = result.tape;
    const working = this.working = new Uint8Array(n);
    working.fill(1, 0, sink);
    for (const h of opening.inactive) working[h] = 0;
    // The opening record of each register: funding, hand and labels.
    const stock0 = this.stock0 = new Int32Array(n), labels0 = this.labels0 = new Uint8Array(n);
    for (let h = 0; h < sink; h++) if (working[h]) stock0[h] = stock;
    stock0[0] += grant;
    if (remote !== null) stock0[remote]++;
    for (const h of grants) stock0[h]++;
    opening.sources.forEach((h, i) => {
      if (!(mute && i === 4)) labels0[h] = 1 << i;
    });
    this.hand0 = Int32Array.from(opening.hand);
    // For side k of h: the side of the neighbour that faces h, and the slot
    // of h in the neighbour's supplied receiving priority. For slot r of v:
    // the own door through which that sender arrives.
    const near = this.near, priority = this.priority;
    const back = this.back = new Int8Array(3 * n).fill(-1);
    const slotAt = this.slotAt = new Int8Array(3 * n).fill(-1);
    const doorOfSlot = this.doorOfSlot = new Int8Array(3 * n).fill(-1);
    for (let h = 0; h < sink; h++) {
      if (!working[h]) continue;
      for (let k = 0; k < 3; k++) {
        const v = near[3 * h + k];
        if (v === sink) continue;
        for (let j = 0; j < 3; j++) {
          if (near[3 * v + j] === h && back[3 * h + k] < 0) back[3 * h + k] = j;
          if (priority[3 * v + j] === h) slotAt[3 * h + k] = j;
        }
        require(back[3 * h + k] >= 0 && slotAt[3 * h + k] >= 0, 'Nonreciprocal contact');
      }
      for (let r = 0; r < 3; r++) {
        const s = priority[3 * h + r];
        if (s < 0) continue;
        for (let k = 0; k < 3; k++) if (near[3 * h + k] === s) doorOfSlot[3 * h + r] = k;
        require(doorOfSlot[3 * h + r] >= 0, 'A priority slot names no neighbour');
      }
    }
    // For slot r of v: the directed contact 3 * sender + sender's side.
    const linkOfSlot = this.linkOfSlot = new Int32Array(3 * n).fill(-1);
    for (let i = 0; i < 3 * sink; i++) {
      if (doorOfSlot[i] >= 0) linkOfSlot[i] = 3 * priority[i] + back[i - i % 3 + doorOfSlot[i]];
    }
    this.replaced = new Map();
    this.cache = {index: new Map(), links: new Map(), book: new Map(), words: []};
  }

  // The same screen with one register's compact journal replaced (for the
  // tamper control). Nothing of the original is changed.
  withWords(h, words) {
    const copy = Object.create(Books.prototype);
    Object.assign(copy, this);
    copy.replaced = new Map(this.replaced).set(h, Uint8Array.from(words));
    copy.cache = {index: new Map(), links: this.cache.links, book: new Map(), words: []};
    return copy;
  }

  registers() {
    const out = [];
    for (let h = 0; h < this.sink; h++) if (this.working[h]) out.push(h);
    return out;
  }
  // One byte per local entry: 8 * packet labels + opcode. Opcode 0 to 2 is a
  // debit through that side, 3 to 5 a credit in that receiving slot.
  words(h) {
    let words = this.cache.words[h];
    if (!words) {
      require(Number.isInteger(h) && h >= 0 && h < this.sink && this.working[h], 'Choose a working register');
      words = this.cache.words[h] = this.replaced.get(h) ?? this.tape.subarray(this.start[h], this.start[h + 1]);
    }
    return words;
  }
  length(h) {
    return this.words(h).length;
  }
  // Physical name of the home and the lane, as the law prints them.
  address(h) {
    require(Number.isInteger(h) && h >= 0 && h < this.sink, 'A register must identify a home and lane');
    return [String(this.names[h >> 1]), h & 1];
  }
  neighbours(h) {
    const out = [];
    for (let k = 0; k < 3; k++) {
      const v = this.near[3 * h + k];
      out.push(v === this.sink ? null : v);
    }
    return out;
  }
  // The latest mark of the other reader that a payment has delivered by this
  // credit of Ada or Bea (the law's front row). Zero for any other register.
  latest(h, credit) {
    if (!credit || (h !== 0 && h !== this.bea)) return 0;
    const front = this.result.front, width = front.length / 2;
    return Number(front[(h === 0 ? 0 : width) + credit - 1]);
  }

  // Expand one compact journal. Entries carry the version, the kind, the
  // contact key (sender, sender's side, ordinal on that side), the owner's
  // credit count (its clock reading), stock, hand and labels after the entry.
  // faults lists every place where the words break the form of a local book.
  expand(h, upto = Infinity) {
    const {near, sink, priority, back, doorOfSlot} = this;
    const raw = this.words(h), size = Math.min(raw.length, upto);
    let credit = 0, hand = this.hand0[h], stock = this.stock0[h], labels = this.labels0[h];
    const sent = [0, 0, 0], received = [0, 0, 0], faults = [];
    const entries = [{register: h, version: 0, kind: 'opening', credit, stock, hand, labels, packet: null,
      sender: null, receiver: null, side: null, ordinal: null, door: null, slot: null, gateway: null}];
    for (let i = 0; i < size; i++) {
      const version = i + 1, code = raw[i] & 7, packet = raw[i] >> 3, debit = code < 3;
      let sender, receiver, side, door, slot = null;
      if (code > 5) {
        faults.push({check: 'word', register: h, version, detail: 'unknown opcode ' + code});
        break;
      }
      if (debit) {
        const v = near[3 * h + code];
        sender = h;
        receiver = v === sink ? null : v;
        side = door = code;
        if (hand !== code) faults.push({check: 'hand', register: h, version, detail: 'pays through side ' + code + ', the hand shows ' + hand});
        if (stock < 2) faults.push({check: 'stock', register: h, version, detail: 'pays with ' + stock + ' in stock'});
        if (labels !== packet) faults.push({check: 'held', register: h, version, detail: 'sends labels ' + packet + ', holds ' + labels});
        hand = (code + 1) % 3;
        stock--;
      } else {
        slot = code - 3;
        sender = priority[3 * h + slot];
        receiver = h;
        if (sender < 0) {
          faults.push({check: 'slot', register: h, version, detail: 'no sender in slot ' + slot});
          break;
        }
        door = doorOfSlot[3 * h + slot];
        side = back[3 * h + door];
        credit++;
        stock++;
        labels |= packet;
      }
      const ordinal = debit ? ++sent[side] : ++received[door];
      entries.push({register: h, version, kind: debit ? 'debit' : 'credit', credit, stock, hand, labels, packet,
        sender, receiver, side, ordinal, door, slot, gateway: gateways[door]});
    }
    return {entries, faults};
  }
  // The whole journal of one register, cached. Throws if the words are no valid book.
  book(h) {
    let book = this.cache.book.get(h);
    if (!book) {
      const {entries, faults} = this.expand(h);
      require(!faults.length, 'Invalid local book');
      if (!this.replaced.has(h)) {
        const last = entries[entries.length - 1];
        require(last.credit === Number(this.result.credit[h]) && last.stock === this.result.stock[h] &&
          last.labels === this.result.mask[h] && last.hand === this.result.hand[h], 'Journal mismatch');
      }
      this.cache.book.set(h, book = entries);
    }
    return book;
  }
  entry(h, version) {
    return this.book(h)[version];
  }

  // engine.py journal(h): the same entries in the law's own schema.
  lawJournal(h) {
    const me = this.address(h), {result, bea} = this;
    const notes = new Map();
    if (h === 0) {
      for (const row of this.witnesses()) {
        const at = row.AdaAcknowledgementCredit;
        if (!notes.has(at)) notes.set(at, {acknowledged: []});
        notes.get(at).acknowledged.push(row);
      }
    }
    const out = [];
    let labels = this.labels0[h];
    for (const e of this.book(h)) {
      if (!e.version) {
        out.push({owner: me, version: 0, kind: 'opening', clock: dial(0), labels: e.labels, stock: e.stock, hand: e.hand});
        continue;
      }
      const peer = e.kind === 'debit' ? e.receiver : e.sender;
      const details = {};
      if (e.kind === 'credit') {
        const joined = labels | e.packet;
        if (joined !== labels && pairMasks.includes(joined)) {
          details.original = {sources: [0, 1, 2, 3, 4].filter(i => joined & (1 << i)), writer: me, writerCredit: e.credit};
        }
        labels = joined;
        Object.assign(details, notes.get(e.credit) ?? {});
        if (h === 0 || h === bea) {
          details.latestForeignCredit = this.latest(h, e.credit);
          if (peer === (h === 0 ? bea : 0)) details.peerFirstGateway = gateways[Number(result.first[h === bea ? 1 : 0]) - 1];
        }
      }
      out.push({owner: me, version: e.version, previous: e.version - 1, kind: e.kind,
        peer: peer === null ? null : this.address(peer), gateway: e.gateway, clock: dial(e.credit),
        packetLabels: e.packet, contact: [this.address(e.sender), e.side, e.ordinal], ...details});
    }
    return out;
  }
  // engine.py witnesses(): the pairs whose receipt Bea confirmed to Ada.
  witnesses() {
    const rows = [], {page, ack} = this.result;
    for (let k = 0; k < 10; k++) {
      if (!ack[k]) continue;
      const word = page[k];
      rows.push({sources: pairSources[k], writer: this.address(Number(word & 0xffffffffn) - 1),
        writerCredit: Number(word >> 32n), AdaAcknowledgementCredit: Number(ack[k])});
    }
    return rows;
  }

  // -------------------------------------------------------------------------
  // experiments/diamonds/intervals.py, class Books.
  // -------------------------------------------------------------------------
  // Sorted local versions for one opcode. The scanned prefix grows on demand
  // until it covers `upto` entries and `number` occurrences.
  index(h, slot, upto = 0, number = 0) {
    const raw = this.words(h);
    let state = this.cache.index.get(h);
    if (!state) this.cache.index.set(h, state = {n: 0, columns: [[], [], [], [], [], []]});
    const columns = state.columns, column = columns[slot];
    let n = state.n;
    while (n < raw.length && (n < upto || column.length < number)) {
      const op = raw[n] & 7;
      require(op < 6, 'Unknown journal word');
      columns[op].push(++n);
    }
    state.n = n;
    if (number) require(column.length >= number, 'Missing contact');
    return column;
  }
  // Incoming: (slot opcode, sender's side, sender). Outgoing: (side, slot opcode at the peer, peer).
  contacts(h) {
    let links = this.cache.links.get(h);
    if (!links) {
      const incoming = [], outgoing = [];
      for (let slot = 0; slot < 3; slot++) {
        const sender = this.priority[3 * h + slot];
        if (sender >= 0) incoming.push([slot + 3, this.back[3 * h + this.doorOfSlot[3 * h + slot]], sender]);
      }
      for (let side = 0; side < 3; side++) {
        const v = this.near[3 * h + side];
        if (v !== this.sink) outgoing.push([side, this.slotAt[3 * h + side] + 3, v]);
      }
      this.cache.links.set(h, links = [incoming, outgoing]);
    }
    return links;
  }
  // The n-th entry with opcode `slot` at v is the other end of entry i of h.
  counterpart(h, i, v, slot, n) {
    const j = this.index(v, slot, 0, n)[n - 1];
    require(this.words(h)[i - 1] >> 3 === this.words(v)[j - 1] >> 3, 'Payload changed on a matched contact');
    return j;
  }
  // Every local past is a prefix. Find the last version included at each
  // register. With `pool` only the books of that set are read: a contact from
  // a register outside it is named and not followed. `last` may carry the
  // frontier of an earlier entry of the same root, which this call extends.
  past(root, end, pool = null, last = new Map()) {
    if (!(last.get(root) >= end)) last.set(root, end);
    const todo = [root];
    for (let q = 0; q < todo.length; q++) {
      const h = todo[q], stop = last.get(h);
      for (const [slot, side, sender] of this.contacts(h)[0]) {
        if (pool && !pool.has(sender)) continue;
        const versions = this.index(h, slot, stop);
        const n = upperBound(versions, stop);
        if (n) {
          const j = this.counterpart(h, versions[n - 1], sender, side, n);
          if (j > (last.get(sender) ?? 0)) {
            last.set(sender, j);
            todo.push(sender);
          }
        }
      }
    }
    return last;
  }
  // Earliest version reached via each channel, restricted to the upper endpoint's past.
  future(root, start, last) {
    const first = new Map([[root, start]]);
    const todo = [root];
    for (let q = 0; q < todo.length; q++) {
      const h = todo[q];
      for (const [side, slot, peer] of this.contacts(h)[1]) {
        if (!last.has(peer)) continue;
        const versions = this.index(h, side, last.get(h));
        const m = lowerBound(versions, first.get(h));
        if (m < versions.length && versions[m] <= last.get(h)) {
          const j = this.counterpart(h, versions[m], peer, slot, m + 1);
          if (j <= last.get(peer) && j < (first.get(peer) ?? j + 1)) {
            first.set(peer, j);
            todo.push(peer);
          }
        }
      }
    }
    return first;
  }
  // The local version of the owner's j-th credit.
  versionOfCredit(h, credit) {
    const raw = this.words(h);
    let count = 0;
    for (let i = 0; i < raw.length; i++) if ((raw[i] & 7) >= 3 && ++count === credit) return i + 1;
    throw Error('Unreached endpoint');
  }
  // The open interval between two credits of one book, counted on pooled books.
  measure(root, startCredit, laps, trace = false) {
    const stopCredit = startCredit + 3 * laps;
    require(stopCredit <= Number(this.result.credit[root]) || this.replaced.has(root), 'Unreached endpoint');
    const start = this.versionOfCredit(root, startCredit), end = this.versionOfCredit(root, stopCredit);
    const last = this.past(root, end);
    const first = this.future(root, start, last);
    first.set(root, first.get(root) + 1);
    last.set(root, last.get(root) - 1);
    const counts = new Map(), traceRows = [], included = [];
    for (const h of [...first.keys()].sort((a, b) => a - b)) {
      const lo = first.get(h), hi = last.get(h);
      if (hi < lo) continue;
      const raw = this.words(h).subarray(lo - 1, hi);
      let n = 0;
      for (let i = 0; i < raw.length; i++) if ((raw[i] & 7) >= 3) n++;
      if (n) counts.set(h, n);
      // The complete interval is the union of these contiguous version ranges.
      included.push([h, lo, hi, sha256Hex(raw)]);
      if (trace) {
        const entries = this.lawJournal(h).slice(lo, hi + 1);
        traceRows.push({owner: this.address(h), firstVersion: lo, lastVersion: hi, credits: n,
          entries: entries.map(e => ({version: e.version, kind: e.kind, credit: e.clock.credit, contact: e.contact}))});
      }
    }
    let receipts = 0;
    for (const k of counts.values()) receipts += k;
    const result = {startCredit, endCredit: stopCredit, laps, endpointVersions: [start, end], receipts,
      homes: new Set([...counts.keys()].map(h => h >> 1)).size, registers: counts.size,
      intervalSHA256: sha256Hex(utf8(JSON.stringify(included)))};
    if (trace) result.trace = traceRows;
    return [result, counts];
  }
  // Distances to working registers and the nearest possible missing input.
  shortest(root, radius) {
    const dist = new Map([[root, 0]]);
    const todo = [root];
    let drain = null;
    for (let q = 0; q < todo.length; q++) {
      const h = todo[q];
      if (dist.get(h) === radius) continue;
      for (let k = 0; k < 3; k++) {
        const v = this.near[3 * h + k];
        if (v === this.sink) {
          if (drain === null) drain = dist.get(h) + 1;
        } else if (!dist.has(v)) {
          dist.set(v, dist.get(h) + 1);
          todo.push(v);
        }
      }
    }
    return [dist, drain];
  }
  // Finite forecast from distances and incoming ranks only. Check the early exposure.
  fullTurn(root, start, laps, dist, drain) {
    const stop = 2 * (Math.floor(start / 3) + laps) - root % 2;
    const guaranteed = drain !== null && drain > stop;
    const forecast = new Map([[root, 3 * laps - 1]]);
    for (const [h, d] of dist) {
      if (d > laps) continue;
      if (d) {
        let p = 0;
        for (let r = 0; r < 3 && !p; r++) {
          const v = this.priority[3 * h + r];
          if (v >= 0 && dist.get(v) === d - 1) p = r + 1;
        }
        require(p, 'No nearer sender');
        forecast.set(h, 3 * (laps - d) + 4 - p);
      }
      if (guaranteed) {
        // A miss at this h could affect the result only through stop-d.
        const n = stop - d, raw = this.words(h);
        require(raw.length >= 3 * n, 'Unexpected early silence');
        for (let t = 0; t < n; t++) {
          const turn = [raw[3 * t] & 7, raw[3 * t + 1] & 7, raw[3 * t + 2] & 7];
          const incoming = t % 2 === 1 - h % 2;
          if (!incoming) turn.sort((a, b) => a - b);
          const want = incoming ? [3, 4, 5] : [0, 1, 2];
          require(turn.every((op, i) => op === want[i]), 'Incomplete early turn');
        }
      }
    }
    return [forecast, guaranteed];
  }
}
export function books(opening, result, options) {
  return new Books(opening, result, options);
}

// experiments/diamonds/measure.py: doubling(), reader(), differences().
function doubling(a, b) {
  // Smallest relative tolerance e around a common calibrated power law.
  const bound = (x, y, factor) => Math.abs(y - factor * x) / (y + factor * x);
  const out = {};
  for (const d of [2, 3]) {
    const c = bound(a.receipts, b.receipts, 2 ** (d + 1)), h = bound(a.homes, b.homes, 2 ** d);
    out[d] = {receipts: c, homes: h, both: Math.max(c, h)};
  }
  return out;
}
export function intervalReader(view, root, plan = [[3, [1, 2, 3, 8, 16, 32, 64]], [6, [8, 16, 32, 64]]]) {
  const [dist, drain] = view.shortest(root, 64);
  require(drain !== null, 'No drain in test range');
  const out = {address: view.address(root), nearestSink: drain, trials: []};
  for (const [start, turns] of plan) {
    let baseline = null, prior = null;
    for (const k of turns) {
      const [forecast, certified] = view.fullTurn(root, start, k, dist, drain);
      const [row, counts] = view.measure(root, start, k, start === 3 && k === 1);
      let forecastReceipts = 0, differing = 0;
      for (const v of forecast.values()) forecastReceipts += v;
      for (const h of new Set([...counts.keys(), ...forecast.keys()])) {
        if ((counts.get(h) ?? 0) !== (forecast.get(h) ?? 0)) differing++;
      }
      row.fullTurn = {receipts: forecastReceipts, homes: new Set([...forecast.keys()].map(h => h >> 1)).size,
        guaranteed: certified, differingRegisters: differing};
      if (certified || k <= 3) require(certified && !differing && counts.size === forecast.size, 'Short-distance prediction failed');
      if (k === 8) baseline = row;
      if (k >= 16) {
        row.fromEight = {};
        for (const d of [2, 3]) {
          row.fromEight[d] = {receipts: baseline.receipts * Math.floor(k / 8) ** (d + 1), homes: baseline.homes * Math.floor(k / 8) ** d};
        }
        row.doublingMinRelativeError = doubling(prior, row);
      }
      prior = row;
      out.trials.push(row);
    }
  }
  return out;
}
export function intervalDifferences(left, right) {
  const out = {};
  for (const name of ['Ada', 'Bea']) {
    out[name] = {};
    for (const field of ['intervalSHA256', 'receipts', 'homes']) {
      out[name][field] = left[name].trials.map((a, i) => [a, right[name].trials[i]])
        .filter(([a, b]) => a[field] !== b[field]).map(([a]) => [a.startCredit, a.endCredit]);
    }
  }
  return out;
}

// engine.py fingerprint(): one digest over the opening and every native field.
export function historyDigest(view) {
  const {result, n} = view;
  const long = values => new Uint8Array(BigInt64Array.from(values, BigInt).buffer);
  const raw = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  const parts = [raw(view.hand0), raw(view.stock0), view.labels0, raw(view.near), raw(result.priority),
    long(result.start), raw(result.stock), raw(result.hand), raw(result.sent), raw(result.credit),
    raw(result.debit), result.tape, result.mask, raw(result.page), raw(result.offer), raw(result.ack),
    raw(result.known), raw(result.front), raw(result.direct), raw(result.progress), raw(result.first)];
  require(view.hand0.length === n && result.stock.length === n, 'Unexpected field shape');
  let size = 0;
  for (const p of parts) size += p.length;
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.length;
  }
  return sha256Hex(all);
}

// ---------------------------------------------------------------------------
// The order of events.
// ---------------------------------------------------------------------------
// All events that precede (h, version): for each register the last version
// in its past. The event itself is the last entry of its own register.
export function pastOf(view, [h, version], pool = null) {
  require(version >= 1 && version <= view.length(h), 'No such entry');
  const last = view.past(h, version, pool);
  let entries = 0;
  for (const v of last.values()) entries += v;
  return {last, books: last.size, entries: entries - 1};
}
// 'before': a precedes b. 'after': b precedes a. 'unrelated': no chain either way.
export function related(view, a, b, pool = null) {
  if (a[0] === b[0]) return a[1] === b[1] ? 'same' : a[1] < b[1] ? 'before' : 'after';
  if ((view.past(b[0], b[1], pool).get(a[0]) ?? 0) >= a[1]) return 'before';
  if ((view.past(a[0], a[1], pool).get(b[0]) ?? 0) >= b[1]) return 'after';
  return 'unrelated';
}

// One tape and its offsets for the screen. A view with replaced words gets
// a tape of its own.
function layout(view) {
  if (!view.replaced.size) return {tape: view.tape, start: view.start};
  const start = new Int32Array(view.n + 1);
  for (let h = 0; h < view.sink; h++) start[h + 1] = start[h] + (view.working[h] ? view.length(h) : 0);
  start[view.n] = start[view.sink];
  const tape = new Uint8Array(start[view.sink]);
  for (let h = 0; h < view.sink; h++) if (view.working[h]) tape.set(view.words(h), start[h]);
  return {tape, start};
}

// The whole screen: the form of every local book, the match of every contact
// (the n-th debit on a directed contact is the n-th credit of the receiver,
// with the same labels), and a reading order that consumes every entry after
// its predecessors (so the relation has no cycle).
export function checkScreen(view) {
  const {n, sink, near, working, linkOfSlot} = view;
  const {tape, start} = layout(view);
  const faults = [], note = fault => {
    if (faults.length < 32) faults.push(fault);
  };
  // First pass, book by book: the form of each book and the count on each link.
  const sentOn = new Int32Array(3 * n), receivedOn = new Int32Array(3 * n), offset = new Int32Array(3 * n + 1);
  let entries = 0, payments = 0, credits = 0, collector = 0;
  for (let h = 0; h < sink; h++) {
    if (!working[h]) continue;
    const lo = start[h], hi = start[h + 1], row = 3 * h;
    let hand = view.hand0[h], stock = view.stock0[h], labels = view.labels0[h], credit = 0;
    for (let i = lo; i < hi; i++) {
      const word = tape[i], code = word & 7, packet = word >> 3;
      if (code < 3) {
        if (hand !== code || stock < 2 || labels !== packet) note({check: 'form', register: h, version: i - lo + 1});
        hand = code === 2 ? 0 : code + 1;
        stock--;
        sentOn[row + code]++;
      } else {
        const link = code < 6 ? linkOfSlot[row + code - 3] : -1;
        if (link < 0) note({check: 'form', register: h, version: i - lo + 1});
        else receivedOn[link]++;
        credit++;
        stock++;
        labels |= packet;
      }
    }
    entries += hi - lo;
    credits += credit;
    payments += hi - lo - credit;
    if (!view.replaced.has(h) && (credit !== Number(view.result.credit[h]) || stock !== view.result.stock[h] ||
        labels !== view.result.mask[h] || hand !== view.result.hand[h])) note({check: 'end', register: h, version: hi - lo});
  }
  for (let link = 0; link < 3 * sink; link++) {
    offset[link + 1] = offset[link] + sentOn[link];
    if (near[link] === sink) collector += sentOn[link];
    else if (sentOn[link] !== receivedOn[link]) {
      note({check: 'count', sender: (link - link % 3) / 3, side: link % 3, sent: sentOn[link], received: receivedOn[link]});
    }
  }
  // Second pass: read the books in an order that respects both relations. A
  // book is read until its next receipt names a payment that no book has
  // issued so far. The labels of each payment wait on its link for the receipt.
  const labelsOn = new Uint8Array(offset[3 * sink]);
  const cursor = Int32Array.from(start.subarray(0, n)), emitted = new Int32Array(3 * n), taken = new Int32Array(3 * n);
  const waiting = new Int32Array(3 * n).fill(-1), ready = new Int32Array(n);
  let top = 0, consumed = 0, matched = 0;
  for (let h = sink - 1; h >= 0; h--) if (working[h]) ready[top++] = h;
  while (top) {
    const h = ready[--top], hi = start[h + 1], row = 3 * h;
    let i = cursor[h];
    for (; i < hi; i++) {
      const word = tape[i], code = word & 7;
      if (code < 3) {
        const link = row + code;
        labelsOn[offset[link] + emitted[link]++] = word >> 3;
        if (waiting[link] >= 0) {
          ready[top++] = waiting[link];
          waiting[link] = -1;
        }
      } else {
        const link = code < 6 ? linkOfSlot[row + code - 3] : -1;
        if (link < 0) break;
        if (taken[link] >= emitted[link]) {
          waiting[link] = h;
          break;
        }
        if (labelsOn[offset[link] + taken[link]++] === word >> 3) matched++;
        else note({check: 'labels', register: h, version: i - start[h] + 1, sender: (link - link % 3) / 3, side: link % 3, ordinal: taken[link]});
      }
    }
    consumed += i - cursor[h];
    cursor[h] = i;
  }
  return {registers: view.registers().length, entries, payments, credits, matched, collector,
    unmatched: payments - collector - matched, consumed, acyclic: consumed === entries, faults,
    ok: !faults.length && consumed === entries && matched === credits && matched === payments - collector};
}

// A partial order on a few chains. Chain l has positions 1 to lengths[l] in
// its own order. An edge [l1, p1, l2, p2] puts (l1, p1) before (l2, p2).
// Every node has at most one such predecessor in another chain.
export function chainOrder(lengths, edges) {
  const L = lengths.length, base = [0];
  for (const k of lengths) base.push(base[base.length - 1] + k);
  const E = base[L], cross = new Int32Array(E).fill(-1), id = (l, p) => base[l] + p - 1;
  const laneOf = new Int32Array(E);
  for (let l = 0; l < L; l++) laneOf.fill(l, base[l], base[l + 1]);
  for (const [l1, p1, l2, p2] of edges) {
    require(l1 !== l2 && p1 >= 1 && p1 <= lengths[l1] && p2 >= 1 && p2 <= lengths[l2], 'Edge outside the chains');
    require(cross[id(l2, p2)] < 0, 'Two predecessors in other chains');
    cross[id(l2, p2)] = id(l1, p1);
  }
  const position = e => e - base[laneOf[e]] + 1;
  // One pass in an order that respects both relations. front[e][l] is the
  // last position of chain l that precedes or equals e. depth[e] is the
  // number of entries on the longest chain that ends at e.
  const front = new Int32Array(E * L), depth = new Int32Array(E), done = new Uint8Array(E);
  const cursor = new Int32Array(L), queue = [];
  const waitingOn = new Map();
  const wait = (c, l) => waitingOn.has(c) ? waitingOn.get(c).push(l) : waitingOn.set(c, [l]);
  for (let l = L - 1; l >= 0; l--) queue.push(l);
  let consumed = 0, longest = 0, deepest = -1;
  while (queue.length) {
    const l = queue.pop();
    while (cursor[l] < lengths[l]) {
      const e = base[l] + cursor[l], c = cross[e];
      if (c >= 0 && !done[c]) {
        wait(c, l);
        break;
      }
      const row = e * L;
      let d = 0;
      if (cursor[l]) {
        for (let k = 0; k < L; k++) front[row + k] = front[row - L + k];
        d = depth[e - 1];
      }
      if (c >= 0) {
        for (let k = 0; k < L; k++) if (front[c * L + k] > front[row + k]) front[row + k] = front[c * L + k];
        if (depth[c] > d) d = depth[c];
      }
      front[row + l] = cursor[l] + 1;
      depth[e] = d + 1;
      if (d + 1 > longest) {
        longest = d + 1;
        deepest = e;
      }
      done[e] = 1;
      consumed++;
      cursor[l]++;
      if (waitingOn.has(e)) {
        queue.push(...waitingOn.get(e));
        waitingOn.delete(e);
      }
    }
  }
  const order = {lengths, base, events: E, cross, front, depth, laneOf, position, id, acyclic: consumed === E, cycle: null};
  if (!order.acyclic) {
    // Follow the waits from one blocked chain until a chain repeats. Each
    // step names the blocked entry and the later entry that another chain awaits.
    const blocked = l => base[l] + cursor[l];
    const seen = [];
    let l = [...waitingOn.values()][0][0];
    while (!seen.includes(l)) {
      seen.push(l);
      l = laneOf[cross[blocked(l)]];
    }
    const loop = seen.slice(seen.indexOf(l));
    // loop[i] waits for an entry of loop[i + 1]. Reverse it to the causal direction.
    order.cycle = loop.map((lane, i) => {
      const waiter = loop[(i - 1 + loop.length) % loop.length];
      return {lane, blocked: cursor[lane] + 1, awaited: position(cross[blocked(waiter)]), awaitedBy: waiter};
    }).reverse();
    order.stuck = E - consumed;
    return order;
  }
  // Pairs of entries with an order between them: for every entry, the number
  // of entries that precede it.
  let relatedPairs = 0;
  for (let e = 0; e < E; e++) {
    for (let k = 0; k < L; k++) relatedPairs += front[e * L + k];
    relatedPairs--;
  }
  const chain = [];
  for (let e = deepest; e >= 0;) {
    chain.push(e);
    const c = cross[e], p = position(e) > 1 ? e - 1 : -1;
    e = c >= 0 && (p < 0 || depth[c] >= depth[p]) ? c : p;
  }
  order.pairs = E * (E - 1) / 2;
  order.related = relatedPairs;
  order.unrelated = order.pairs - relatedPairs;
  order.longest = longest;
  order.chain = chain.reverse();
  // before(a, b): a precedes b.
  order.before = (a, b) => a !== b && front[b * L + laneOf[a]] >= position(a);
  return order;
}

// A linear extension of a chainOrder: 'fifo', 'lifo' or a seeded shuffle.
export function linearExtension(order, policy = 'fifo', seed = 1) {
  const {lengths, base, cross, events} = order, L = lengths.length;
  const cursor = new Int32Array(L), done = new Uint8Array(events), out = new Int32Array(events);
  const random = seeded(seed), ready = [];
  const waitingOn = new Map();
  for (let l = 0; l < L; l++) if (lengths[l]) ready.push(l);
  let at = 0, head = 0;
  while (head < ready.length) {
    let l;
    if (policy === 'lifo') l = ready.pop();
    else if (policy === 'fifo') l = ready[head++];
    else {
      const i = head + Math.floor(random() * (ready.length - head));
      l = ready[i];
      ready[i] = ready[ready.length - 1];
      ready.pop();
    }
    const e = base[l] + cursor[l], c = cross[e];
    if (c >= 0 && !done[c]) {
      if (waitingOn.has(c)) waitingOn.get(c).push(l);
      else waitingOn.set(c, [l]);
      continue;
    }
    out[at++] = e;
    done[e] = 1;
    cursor[l]++;
    if (waitingOn.has(e)) {
      ready.push(...waitingOn.get(e));
      waitingOn.delete(e);
    }
    if (cursor[l] < lengths[l]) ready.push(l);
  }
  require(at === events, 'The relation has a cycle');
  return out;
}
export function isLinearExtension(order, sequence) {
  const {events, cross, laneOf} = order, rank = new Int32Array(events).fill(-1);
  if (sequence.length !== events) return false;
  for (let i = 0; i < events; i++) {
    if (rank[sequence[i]] >= 0) return false;
    rank[sequence[i]] = i;
  }
  for (let e = 0; e < events; e++) {
    if (e && laneOf[e - 1] === laneOf[e] && rank[e - 1] > rank[e]) return false;
    if (cross[e] >= 0 && rank[cross[e]] > rank[e]) return false;
  }
  return true;
}

// Ada, Bea and their neighbours: Ada's other neighbours, Ada, Bea, Bea's
// other neighbours. The order of the lanes is a drawing choice.
export function defaultLanes(view) {
  const others = (h, skip) => view.neighbours(h).filter(v => v !== null && v !== skip);
  const lanes = [...others(0, view.bea), 0, view.bea, ...others(view.bea, 0)];
  require(new Set(lanes).size === lanes.length, 'A register is listed twice');
  return lanes;
}
// The drawn part of a pool: the first `nominal` entries of each book and
// every entry of these books that precedes one of them. The set is closed
// under predecessors, so its own contacts give the order of the whole books
// on it.
export function causalCut(view, registers, nominal = Infinity) {
  const pool = new Set(registers), tops = registers.map(h => Math.min(view.length(h), nominal));
  const last = new Map();
  registers.forEach((h, i) => {
    if (tops[i]) view.past(h, tops[i], pool, last);
  });
  return registers.map((h, i) => Math.max(tops[i], last.get(h) ?? 0));
}

// The pooled order of a chosen set of books, each read up to limits[i]
// entries. Only these books are read: a contact with a register outside the
// set, or with an entry beyond a limit, is named in one book and left open.
export function poolOrder(view, registers, limits = null) {
  const lanes = new Map(registers.map((h, i) => [h, i]));
  const lengths = registers.map((h, i) => Math.min(view.length(h), limits?.[i] ?? Infinity));
  const edges = [], lines = [];
  let debits = 0, credits = 0, toCollector = 0, toOutside = 0, fromOutside = 0, beyond = 0;
  registers.forEach((h, l) => {
    const raw = view.words(h), sent = [0, 0, 0], received = [0, 0, 0];
    for (let i = 0; i < lengths[l]; i++) {
      const code = raw[i] & 7;
      if (code < 3) {
        debits++;
        const ordinal = ++sent[code], v = view.near[3 * h + code];
        if (v === view.sink) toCollector++;
        else if (!lanes.has(v)) toOutside++;
        else {
          const j = view.counterpart(h, i + 1, v, view.slotAt[3 * h + code] + 3, ordinal);
          if (j > lengths[lanes.get(v)]) beyond++;
          else {
            edges.push([l, i + 1, lanes.get(v), j]);
            lines.push({from: h, fromVersion: i + 1, to: v, toVersion: j, side: code, ordinal, packet: raw[i] >> 3});
          }
        }
      } else {
        credits++;
        const slot = code - 3, s = view.priority[3 * h + slot], ordinal = ++received[slot];
        if (!lanes.has(s)) fromOutside++;
        else if (view.index(s, view.back[3 * h + view.doorOfSlot[3 * h + slot]], 0, ordinal)[ordinal - 1] > lengths[lanes.get(s)]) beyond++;
      }
    }
  });
  const order = chainOrder(lengths, edges);
  return {registers, lengths, order, lines, entries: order.events, debits, credits, matched: edges.length,
    toCollector, toOutside, fromOutside, beyond};
}

// The same entries in the order that all books of the screen fix. front[e][l]
// is the last entry of lane l in the complete past of entry e.
export function completeFront(view, registers, lengths) {
  const L = registers.length, base = [0];
  for (const k of lengths) base.push(base[base.length - 1] + k);
  const front = new Int32Array(base[L] * L);
  let relatedPairs = 0;
  registers.forEach((h, l) => {
    const last = new Map();
    for (let p = 1; p <= lengths[l]; p++) {
      view.past(h, p, null, last);
      const row = (base[l] + p - 1) * L;
      for (let k = 0; k < L; k++) {
        const v = Math.min(lengths[k], last.get(registers[k]) ?? 0);
        front[row + k] = v;
        relatedPairs += v;
      }
      relatedPairs--;
    }
  });
  const events = base[L];
  return {front, events, pairs: events * (events - 1) / 2, related: relatedPairs,
    unrelated: events * (events - 1) / 2 - relatedPairs};
}

// What one book holds. Its own entries in its own order, and for each entry
// the contact it names. The entry at the other end is named by the key
// (sender, side, ordinal) and belongs to another book. Three orders on the
// same set of entries (the own ones and the named ones) are compared:
//   alone       the own book: own succession, each contact, and the count on
//               each directed contact (the n-th before the n+1-th)
//   neighbours  the own book pooled with the books of its neighbours
//   complete    all books of the screen
export function oneBook(view, h, limit = Infinity) {
  const size = Math.min(view.length(h), limit), raw = view.words(h);
  const sides = view.neighbours(h);
  const links = sides.map((v, door) => ({register: v, door, gateway: gateways[door], sent: 0, received: 0}));
  // Chain 0 is the own book. Chains 1 to 6: for each side the receipts of
  // that neighbour from this book, then its payments to this book.
  const chains = [size, 0, 0, 0, 0, 0, 0], edges = [], named = [];
  let credits = 0, debits = 0, toCollector = 0;
  for (let i = 0; i < size; i++) {
    const code = raw[i] & 7;
    if (code < 3) {
      debits++;
      links[code].sent++;
      if (sides[code] === null) {
        toCollector++;
        continue;
      }
      const ordinal = ++chains[1 + 2 * code];
      edges.push([0, i + 1, 1 + 2 * code, ordinal]);
      const v = sides[code];
      named.push({own: i + 1, kind: 'receipt', register: v, version: view.counterpart(h, i + 1, v, view.slotAt[3 * h + code] + 3, ordinal)});
    } else {
      credits++;
      const slot = code - 3, door = view.doorOfSlot[3 * h + slot], s = view.priority[3 * h + slot];
      links[door].received++;
      const ordinal = ++chains[2 + 2 * door];
      edges.push([2 + 2 * door, ordinal, 0, i + 1]);
      named.push({own: i + 1, kind: 'payment', register: s, version: view.index(s, view.back[3 * h + door], 0, ordinal)[ordinal - 1]});
    }
  }
  const alone = chainOrder(chains, edges);
  // The same entries as places in the real books: the own prefix, and for
  // each neighbour the entries that this book names, in that book's order.
  const others = [...new Set(sides.filter(v => v !== null))];
  const pool = [h, ...others];
  const marked = pool.map(r => r === h ? null : named.filter(e => e.register === r).map(e => e.version).sort((a, b) => a - b));
  const count = (l, upto) => l ? upperBound(marked[l], upto) : Math.min(upto, size);
  const total = size + named.length, pairs = total * (total - 1) / 2;
  const tally = pastOfEntry => {
    let relatedPairs = 0;
    pool.forEach((r, l) => {
      const versions = l ? marked[l] : Array.from({length: size}, (_, i) => i + 1);
      const last = new Map();
      for (const p of versions) {
        const past = pastOfEntry(r, p, last);
        for (let k = 0; k < pool.length; k++) relatedPairs += count(k, past.get(pool[k]) ?? 0);
        relatedPairs--;
      }
    });
    return relatedPairs;
  };
  const few = new Set(pool);
  const withNeighbours = tally((r, p, last) => view.past(r, p, few, last));
  const complete = tally((r, p, last) => view.past(r, p, null, last));
  return {register: h, entries: size, credits, debits, toCollector, links, named: named.length,
    namedEntries: named, total, pairs, alone: alone.related, neighbours: withNeighbours, complete,
    unrelated: pairs - complete, pool};
}

// ---------------------------------------------------------------------------
// The matching check on expanded books. verify.py agreements(), made to
// report instead of assert. `pooled` maps a register to its entries. A debit
// and its credit must state one contact key and the same labels.
// ---------------------------------------------------------------------------
const keyText = e => e.sender + ':' + e.side + ':' + e.ordinal;
export function matchContacts(view, pooled) {
  const sent = new Map(), received = new Map(), faults = [];
  for (const [h, entries] of pooled) {
    const arrivals = new Map(), paid = [0, 0, 0];
    entries.forEach((e, j) => {
      if (e.version !== j) faults.push({check: 'version', register: h, version: j, detail: 'entry ' + j + ' states version ' + e.version});
      if (!j) return;
      if (e.kind === 'debit') {
        // The owner's own count on the side it pays through.
        const own = ++paid[e.door];
        if (e.sender !== h || e.side !== e.door || e.ordinal !== own) {
          faults.push({check: 'count', register: h, version: j, stated: e.ordinal, counted: own});
        }
        if (e.receiver === null) return;
        if (!pooled.has(e.receiver)) return;
      } else {
        // Counting arrivals on that link gives the matching ordinal.
        const own = (arrivals.get(e.door) ?? 0) + 1;
        arrivals.set(e.door, own);
        if (e.ordinal !== own) faults.push({check: 'count', register: h, version: j, stated: e.ordinal, counted: own});
        if (!pooled.has(e.sender)) return;
      }
      const book = e.kind === 'debit' ? sent : received, key = keyText(e);
      if (book.has(key)) faults.push({check: 'duplicate', register: h, version: j, key: [e.sender, e.side, e.ordinal]});
      else book.set(key, {labels: e.packet, register: h, version: j, key: [e.sender, e.side, e.ordinal]});
    });
  }
  let matched = 0;
  for (const [key, debit] of sent) {
    const credit = received.get(key);
    if (!credit) faults.push({check: 'no receipt', register: debit.register, version: debit.version, key: debit.key});
    else if (credit.labels !== debit.labels) faults.push({check: 'labels', register: credit.register, version: credit.version, key: debit.key});
    else matched++;
  }
  for (const [key, credit] of received) {
    if (!sent.has(key)) faults.push({check: 'no payment', register: credit.register, version: credit.version, key: credit.key});
  }
  return {books: pooled.size, sent: sent.size, received: received.size, matched, faults, ok: !faults.length};
}

// The three checks on a pool of whole books: the form of each book, the
// match of every contact between them, and a pooled order with no cycle.
export function checkPool(view, registers, edit = null) {
  const pooled = new Map(), faults = [];
  let entries = 0;
  for (const h of registers) {
    const {entries: list, faults: local} = view.expand(h);
    faults.push(...local);
    pooled.set(h, list);
    entries += list.length - 1;
  }
  if (edit) edit(pooled);
  const match = matchContacts(view, pooled);
  faults.push(...match.faults);
  // The order from the stated keys: a credit follows the debit that states its key.
  const lanes = new Map(registers.map((h, l) => [h, l])), where = new Map(), edges = [];
  for (const [h, list] of pooled) for (const e of list) if (e.kind === 'debit') where.set(keyText(e), [lanes.get(h), e.version]);
  const claimed = new Set();
  for (const [h, list] of pooled) {
    for (const e of list) {
      if (e.kind !== 'credit' || !where.has(keyText(e)) || claimed.has(keyText(e))) continue;
      claimed.add(keyText(e));
      edges.push([...where.get(keyText(e)), lanes.get(h), e.version]);
    }
  }
  const order = chainOrder(registers.map(h => pooled.get(h).length - 1), edges);
  const cycle = order.cycle?.map(step => ({register: registers[step.lane], blocked: step.blocked, awaited: step.awaited,
    awaitedBy: registers[step.awaitedBy]})) ?? null;
  return {registers, entries, matched: match.matched, faults, acyclic: order.acyclic, cycle,
    stuck: order.acyclic ? 0 : order.stuck, ok: !faults.length && order.acyclic};
}

// ---------------------------------------------------------------------------
// The first report of a pair and its acknowledgement, rebuilt from local
// port words. experiments/order/ack_readout/capture.py and read.py.
// ---------------------------------------------------------------------------
// Publish only the local predecessors of Ada's incoming payment `cutoff`:
// each needed register's opening label, its three contacts in door order and
// a finite prefix of its words, with each arrival slot decoded to its door.
export function capture(view, cutoff, binary = false) {
  const needed = view.past(0, view.versionOfCredit(0, cutoff));
  const homes = {};
  for (const h of [...needed.keys()].sort((a, b) => a - b)) {
    const words = Uint8Array.from(view.words(h).subarray(0, needed.get(h)));
    for (let i = 0; i < words.length; i++) {
      const op = words[i] & 7;
      if (op >= 3) words[i] = (words[i] & 248) + 3 + view.doorOfSlot[3 * h + op - 3];
    }
    const doors = [0, 1, 2].map(k => view.near[3 * h + k] === view.sink ? -1 : view.near[3 * h + k]);
    homes[h] = [view.labels0[h], doors, binary ? words : encodeBase64(words)];
  }
  return {ada: 0, bea: view.bea, throughAdaCredit: cutoff, homes};
}

const samePage = (a, b) => a === b || (a !== null && b !== null && a[0] === b[0] && a[1] === b[1]);
export class AckReader {
  // pair is the label mask of the tracked pair of sources (3 is sources 0 and 1).
  constructor(raw, pair = 3) {
    this.ada = raw.ada;
    this.bea = raw.bea;
    this.pair = pair;
    this.homes = new Map();
    for (const [h, [labels, doors, tape]] of Object.entries(raw.homes)) {
      // air[side] holds what each payment through that side carries, by ordinal.
      this.homes.set(Number(h), {labels, doors, words: typeof tape === 'string' ? decodeBase64(tape) : tape,
        version: 0, credit: 0, sent: [0, 0, 0], received: [0, 0, 0], page: null, first: null, air: [[], [], []], busy: false});
    }
    this.offer = null;
    this.ack = null;
    // The number of entries read so far, and that number when the
    // acknowledgement is read. They describe the order of reading only.
    this.steps = 0;
    this.ackStep = null;
    this.endpoints = {[this.ada]: [], [this.bea]: []};
    this.direct = {[this.ada]: [], [this.bea]: []};
  }
  // Whether the payment with this contact key has been issued.
  issued([peer, side, serial]) {
    return this.homes.get(peer).air[side].length >= serial;
  }
  key(h) {
    const home = this.homes.get(h);
    require(home.version < home.words.length, 'A local book ends before the requested entry');
    const op = home.words[home.version] & 7;
    if (op < 3) return null;
    const side = op - 3, peer = home.doors[side];
    return [peer, this.homes.get(peer).doors.indexOf(h), 1 + home.received[side]];
  }
  advance(h, expected) {
    const v = this.homes.get(h);
    require(v.version < v.words.length, 'A local book ends before the requested entry');
    const word = v.words[v.version];
    v.version++;
    this.steps++;
    const op = word & 7, labels = word >> 3;
    if (op < 3) {
      require(labels === v.labels, 'A debit sends other labels than its book holds');
      v.sent[op]++;
      // Freeze both the ordinary copy and Bea's last direct offer
      // on issuance, before any later receipt can change either.
      const direct = h === this.bea && v.doors[op] === this.ada;
      v.air[op].push([labels, v.page, direct ? this.offer : null, v.credit]);
      return [h, op, v.sent[op]];
    }
    const [peer, peerSide, serial] = expected;
    const [copiedLabels, page, echoed, peerCredit] = this.homes.get(peer).air[peerSide][serial - 1];
    require(labels === copiedLabels, 'Payload changed on a matched contact');
    const side = op - 3;
    v.received[side]++;
    require(serial === v.received[side], 'Contact ordinal out of step');
    v.credit++;
    const joined = v.labels | labels;
    const created = joined === this.pair && v.labels !== this.pair;
    if (created) {
      require(v.page === null, 'A second seal of one pair');
      v.page = [h, v.credit];
    } else if (v.page === null) v.page = page;
    if (v.first === null && v.page !== null) {
      v.first = {at: v.credit, via: expected, writer: v.page, localSeal: created, packetLabels: labels};
    }
    v.labels = joined;
    if (h === this.ada || h === this.bea) this.endpoints[h].push({at: v.credit, fromContact: expected, labels});
    if (!((peer === this.ada && h === this.bea) || (peer === this.bea && h === this.ada))) return null;
    this.direct[h].push({at: v.credit, fromContact: expected, labels, carried: page,
      echoOf: echoed ? echoed[0] : null, peerCredit});
    if (h === this.bea) this.offer = [page, expected, v.credit];
    else if (echoed && echoed[0] && samePage(echoed[0], v.page) && this.ack === null) {
      this.ack = {writer: echoed[0], offeredOn: echoed[1], beaReceiptCredit: echoed[2], returnedOn: expected,
        beaSendCredit: peerCredit, adaReceiptCredit: v.credit, packetLabels: labels};
      this.ackStep = this.steps;
    }
    return null;
  }
  // Follow only predecessors of the next requested Ada mark. Stop
  // servicing a remote home the instant the missing contact is emitted.
  demand(cutoff) {
    const todo = [[this.ada, null]], ada = this.homes.get(this.ada);
    ada.busy = true;
    while (todo.length) {
      const [h, target] = todo[todo.length - 1];
      if ((target === null && ada.credit === cutoff) || (target !== null && this.issued(target))) {
        this.homes.get(h).busy = false;
        todo.pop();
        continue;
      }
      const need = this.key(h);
      if (need !== null && !this.issued(need)) {
        const next = this.homes.get(need[0]);
        require(!next.busy, 'Cyclic or mismatched local books');
        next.busy = true;
        todo.push([need[0], need]);
      } else this.advance(h, need);
    }
    return this;
  }
  // All complete linear extensions of these prefixes are permitted. order is
  // false (first ready), true (last ready) or a function that returns a number
  // in [0, 1) and picks any ready book.
  linearize(order) {
    const ready = [...this.homes.keys()], waiting = new Map();
    let head = 0;
    while (head < ready.length) {
      let h;
      if (order === true) h = ready.pop();
      else if (!order) h = ready[head++];
      else {
        const i = head + Math.floor(order() * (ready.length - head));
        h = ready[i];
        ready[i] = ready[ready.length - 1];
        ready.pop();
      }
      const v = this.homes.get(h);
      if (v.version === v.words.length) continue;
      const need = this.key(h);
      if (need !== null && !this.issued(need)) {
        // One receiver waits on a directed contact: the next ordinal on it.
        const link = need[0] * 3 + need[1];
        require(!waiting.has(link), 'Two books wait on one contact');
        waiting.set(link, h);
        continue;
      }
      const sent = this.advance(h, need);
      if (sent !== null && waiting.has(sent[0] * 3 + sent[1])) {
        ready.push(waiting.get(sent[0] * 3 + sent[1]));
        waiting.delete(sent[0] * 3 + sent[1]);
      }
      ready.push(h);
    }
    require(!waiting.size && [...this.homes.values()].every(v => v.version === v.words.length), 'Entries left unread');
    return this;
  }
  result() {
    return {adaFirst: this.homes.get(this.ada).first, beaFirst: this.homes.get(this.bea).first, acknowledgement: this.ack};
  }
  used() {
    let homes = 0, words = 0;
    for (const h of this.homes.values()) {
      homes += h.version > 0 ? 1 : 0;
      words += h.version;
    }
    return {homes, words};
  }
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function firstDifference(left, right, fields) {
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    if (fields.some(k => !same(left[i][k], right[i][k]))) return [left[i], right[i]];
  }
  return null;
}
// read.py measure(): the reading at five cuts, the cut two before the end
// read again with every unused word and home deleted, and two further
// linear extensions (first ready, last ready) compared with the demand order.
export function measureAck(raw, recordSHA256, pair = 3) {
  const through = raw.throughAdaCredit, cuts = {};
  let view;
  for (const cutoff of [through - 4, through - 3, through - 2, through - 1, through]) {
    view = new AckReader(raw, pair).demand(cutoff);
    cuts[cutoff] = {ack: view.ack !== null, ...view.used()};
    if (cutoff === through - 2) {
      // Delete every unused word and every unused home, then hand just this
      // earlier cut to a fresh reader.
      const prefix = {};
      for (const [h, v] of view.homes) if (v.version) prefix[h] = [raw.homes[h][0], v.doors, v.words.subarray(0, v.version)];
      const blinded = new AckReader({ada: view.ada, bea: view.bea, homes: prefix}, pair).demand(cutoff);
      require(same(blinded.result(), view.result()) && same(blinded.used(), view.used()), 'The blinded cut differs');
      require([...blinded.homes.values()].every(v => v.version === v.words.length), 'The blinded cut left words unread');
    }
  }
  const result = view.result();
  for (const order of [false, true]) {
    const independent = new AckReader(raw, pair).linearize(order);
    require(same(independent.result(), result) && same(independent.endpoints, view.endpoints) &&
      same(independent.direct, view.direct) && same(independent.used(), view.used()), 'A linear extension gives another reading');
  }
  return [{recordSHA256, ...result, cut: cuts}, view];
}
// read.py main(): the record readings.json. writer is the stored change of
// one home prefix (the single-writer control), or null to leave it out.
export function ackReadings(ordinaryRaw, reversedRaw, digests, writer = null) {
  const [ordinary, a] = measureAck(ordinaryRaw, digests.ordinary);
  const [reversedPriority, b] = measureAck(reversedRaw, digests.reversed);
  const compared = {};
  for (const h of [a.ada, a.bea]) {
    compared[h] = {
      firstArrival: firstDifference(a.endpoints[h], b.endpoints[h], ['fromContact', 'labels']),
      firstDifferentLabelAtSameCredit: firstDifference(a.endpoints[h], b.endpoints[h], ['labels']),
      firstDirectReading: firstDifference(a.direct[h], b.direct[h], ['at', 'labels', 'carried', 'echoOf', 'peerCredit']),
      firstDirectPacketContent: firstDifference(a.direct[h], b.direct[h], ['labels', 'carried', 'echoOf']),
    };
  }
  const out = {ordinary, reversed: reversedPriority, compared};
  if (writer) {
    const homes = {...ordinaryRaw.homes};
    for (const h of writer.remove) delete homes[h];
    Object.assign(homes, writer.replace);
    const remote = new AckReader({...ordinaryRaw, homes}).demand(ordinaryRaw.throughAdaCredit);
    for (const h of [a.ada, a.bea]) {
      require(same(Array.from(a.homes.get(h).words), Array.from(remote.homes.get(h).words)), 'The control changed a reader');
    }
    require(!samePage(remote.ack.writer, a.ack.writer) && remote.ack.adaReceiptCredit === a.ack.adaReceiptCredit,
      'The single-writer control lost its contrast');
    out.singleWriterControl = {deltaSHA256: digests.writer, updatedHomePrefixes: Object.keys(writer.replace).length,
      removedHomePrefixes: writer.remove.length, sameAdaAndBeaWords: true, ...remote.result()};
  }
  return out;
}

// One reading of the captured prefixes in a seeded shuffled order, compared
// with the demand-driven reading. Every admissible order gives the same.
export function readAck(raw, pair = 3, seed = null) {
  const reader = new AckReader(raw, pair);
  if (seed === null) reader.demand(raw.throughAdaCredit);
  else reader.linearize(seed === 'fifo' ? false : seed === 'lifo' ? true : seeded(seed));
  return {...reader.result(), ...reader.used(), endpoints: reader.endpoints, direct: reader.direct,
    steps: reader.steps, ackStep: reader.ackStep};
}
// Two readings agree when every observer reading agrees. The order of
// reading (steps, ackStep) is left out of the comparison.
export function sameReading(a, b) {
  return ['adaFirst', 'beaFirst', 'acknowledgement', 'homes', 'words', 'endpoints', 'direct'].every(k => same(a[k], b[k]));
}

// ---------------------------------------------------------------------------
// Clocks.
// ---------------------------------------------------------------------------
// The owner's credit count after each journal version, 0 to the last.
export function dialSeries(view, h, limit = Infinity) {
  const raw = view.words(h), size = Math.min(raw.length, limit), credit = new Int32Array(size + 1);
  for (let i = 0; i < size; i++) credit[i + 1] = credit[i] + ((raw[i] & 7) >= 3 ? 1 : 0);
  return credit;
}
// Every matched contact between two registers that exchange payments
// directly: the sender's credit count at issue and the receiver's credit
// count at receipt. Each pair is one event in each of the two books.
export function clockPairs(view, a, b) {
  const one = (s, r) => {
    const side = view.neighbours(s).indexOf(r);
    require(side >= 0, 'The two registers share no contact');
    const debits = view.index(s, side, view.length(s)), slot = view.slotAt[3 * s + side] + 3;
    const sender = dialSeries(view, s), receiver = dialSeries(view, r);
    return debits.map((version, i) => {
      const at = view.counterpart(s, version, r, slot, i + 1);
      return {ordinal: i + 1, side, senderVersion: version, senderCredit: sender[version], receiverVersion: at, receiverCredit: receiver[at]};
    });
  };
  return {forward: one(a, b), backward: one(b, a)};
}

// ---------------------------------------------------------------------------
// Controls.
// ---------------------------------------------------------------------------
// Three edits of one book, each the first place where the rule applies.
//   reply   a payment and the next entry, a receipt from the same neighbour,
//           where the neighbour's book puts its receipt before its payment
//   key     the stated ordinal of the first receipt, raised by one
//   arrival two receipts with no payment between them
export function tamperPlan(view, h) {
  const raw = view.words(h), plan = {}, sent = [0, 0, 0], received = [0, 0, 0];
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i] & 7;
    if (a < 3) sent[a]++;
    else {
      received[a - 3]++;
      if (!plan.key) plan.key = i + 1;
    }
    if (i + 1 === raw.length) break;
    const b = raw[i + 1] & 7;
    if (!plan.arrival && a >= 3 && b >= 3) plan.arrival = [i + 1, i + 2];
    if (!plan.reply && a < 3 && b >= 3 && view.near[3 * h + a] === view.priority[3 * h + b - 3]) {
      // The neighbour pays this receipt after it has received this payment.
      const v = view.near[3 * h + a], m = received[b - 3] + 1;
      const receipt = view.counterpart(h, i + 1, v, view.slotAt[3 * h + a] + 3, sent[a]);
      const payment = view.index(v, view.back[3 * h + a], 0, m)[m - 1];
      if (receipt < payment) plan.reply = [i + 1, i + 2];
    }
  }
  return plan;
}
export function swapped(view, h, i, j) {
  const words = Uint8Array.from(view.words(h));
  [words[i - 1], words[j - 1]] = [words[j - 1], words[i - 1]];
  return view.withWords(h, words);
}
export function tamperControl(view, registers, h = registers[0]) {
  const plan = tamperPlan(view, h);
  const describe = v => {
    const e = view.entry(h, v);
    return {version: v, kind: e.kind, sender: e.sender, receiver: e.receiver, side: e.side, ordinal: e.ordinal};
  };
  // In each edited arm `entries` names the edited entries. The intact arm
  // gives the count of entries read.
  const out = {register: h, registers, intact: checkPool(view, registers)};
  if (plan.reply) {
    out.reply = {...checkPool(swapped(view, h, ...plan.reply), registers), entries: plan.reply.map(describe)};
  }
  if (plan.key) {
    const edit = pooled => {
      const list = pooled.get(h).slice();
      list[plan.key] = {...list[plan.key], ordinal: list[plan.key].ordinal + 1};
      pooled.set(h, list);
    };
    out.key = {...checkPool(view, registers, edit), entries: [describe(plan.key)]};
  }
  if (plan.arrival) {
    out.arrival = {...checkPool(swapped(view, h, ...plan.arrival), registers), entries: plan.arrival.map(describe)};
  }
  return out;
}

// The order-of-work control. Both runs use one opening. `reversed` is settled
// with the receiving priority reversed at every receiver. Which readings stay
// equal and which move.
export function priorityControl(ordinary, reversed, pairIndex = 0) {
  const a = ordinary.result, b = reversed.result, n = ordinary.n;
  const differing = (x, y) => {
    let count = 0;
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) count++;
    return count;
  };
  let doors = 0, changedBooks = 0, changedEntries = 0;
  for (let h = 0; h < ordinary.sink; h++) {
    if (!ordinary.working[h]) continue;
    doors += 3;
    const d = differing(ordinary.words(h), reversed.words(h));
    changedEntries += d;
    if (d) changedBooks++;
  }
  const page = (view, h) => {
    const word = view.result.page[10 * h + pairIndex];
    if (!word) return null;
    const writer = Number(word & 0xffffffffn) - 1;
    return {writer, credit: Number(word >> 32n), name: label(view, writer)};
  };
  // firstHeld is the readers' own credit when each first holds a report of
  // the pair that the settlement follows. It is read only for that pair.
  const reading = view => ({ack: Number(view.result.ack[pairIndex]) || null, adaPage: page(view, 0), beaPage: page(view, view.bea),
    firstHeld: view.result.firstHeld ? Array.from(view.result.firstHeld, v => v || null) : null,
    acks: Array.from(view.result.ack, v => Number(v) || null)});
  return {
    pair: pairSources[pairIndex], doors, registers: doors / 3, payments: [a.payments, b.payments],
    equal: {doorTotals: differing(a.sent, b.sent) === 0, payments: a.payments === b.payments,
      credits: differing(a.credit, b.credit) === 0, debits: differing(a.debit, b.debit) === 0,
      stock: differing(a.stock, b.stock) === 0, hands: differing(a.hand, b.hand) === 0,
      labels: differing(a.mask, b.mask) === 0, lengths: differing(a.start, b.start) === 0},
    differingDoors: differing(a.sent, b.sent), changedBooks, changedEntries, entries: a.tape.length,
    readings: [reading(ordinary), reading(reversed)], books: n - 1,
  };
}

// ---------------------------------------------------------------------------
// Reports: the plain data behind each panel of the view. The view formats
// them and adds no number of its own. tools/level-view-order-test.mjs checks
// them against records made with the law's own code.
// ---------------------------------------------------------------------------
// For each stored opening: the pair of sources that is followed, and how many
// entries of each book are drawn (all of them on the smallest screen).
export const plans = {
  neighbours: {pairIndex: 6, nominal: Infinity},
  deadline: {pairIndex: 0, nominal: 200},
  receipt: {pairIndex: 3, nominal: 200},
};

// A register as the page names it. The two readers are Ada and Bea. Any
// other register is named by its home and lane. Where the name of a home is
// long, the short form gives its index in the stored region after a # sign.
export function label(view, h) {
  if (h === null || h === undefined || h < 0) return null;
  const [name, lane] = view.address(h);
  return {register: h, home: h >> 1, lane, name, role: h === 0 ? 'Ada' : h === view.bea ? 'Bea' : null,
    short: (name.length > 9 ? '#' + (h >> 1) : name) + '/' + lane};
}

export function screenReport(view) {
  const check = checkScreen(view), {result} = view;
  const reader = h => ({...label(view, h), entries: view.length(h), credit: Number(result.credit[h])});
  return {homes: view.names.length, books: check.registers, collectors: view.sink - check.registers, entries: check.entries,
    payments: check.payments, receipts: check.credits, matched: check.matched, toCollector: check.collector,
    unmatched: check.unmatched, acyclic: check.acyclic, ok: check.ok, faults: check.faults, ada: reader(0), bea: reader(view.bea)};
}

// The lanes of the drawing and the pooled order of the drawn entries.
export function laneReport(view, registers, nominal = Infinity) {
  const limits = causalCut(view, registers, nominal);
  const pool = poolOrder(view, registers, limits), {order} = pool;
  const lane = new Map(registers.map((h, l) => [h, l]));
  const links = new Int32Array(4 * pool.lines.length);
  pool.lines.forEach((x, i) => links.set([lane.get(x.from), x.fromVersion, lane.get(x.to), x.toVersion], 4 * i));
  const complete = completeFront(view, registers, limits);
  return {
    registers, nominal: Number.isFinite(nominal) ? nominal : null, limits,
    lanes: registers.map((h, l) => ({...label(view, h), length: view.length(h), limit: limits[l],
      words: view.words(h).slice(0, limits[l]), credit: dialSeries(view, h, limits[l])})),
    links, entries: pool.entries, debits: pool.debits, credits: pool.credits, matched: pool.matched,
    toCollector: pool.toCollector, toOutside: pool.toOutside, fromOutside: pool.fromOutside, beyond: pool.beyond,
    pairs: order.pairs, related: order.related, unrelated: order.unrelated, longest: order.longest,
    chain: Int32Array.from(order.chain.flatMap(e => [order.laneOf[e], order.position(e)])),
    completeRelated: complete.related, completeUnrelated: complete.unrelated, needsOthers: complete.related - order.related,
    books: view.registers().length, base: Int32Array.from(order.base), front: order.front,
  };
}

// One entry in full: what its own book states, the entry at the other end
// of its contact, and its past in the shown books and in all books.
export function entryReport(view, registers, h, version) {
  const e = view.entry(h, version), pool = new Set(registers);
  let other = null;
  if (e.kind === 'debit' && e.receiver !== null) {
    other = [e.receiver, view.counterpart(h, version, e.receiver, view.slotAt[3 * h + e.side] + 3, e.ordinal)];
  } else if (e.kind === 'credit') other = [e.sender, view.index(e.sender, e.side, 0, e.ordinal)[e.ordinal - 1]];
  const shown = pastOf(view, [h, version], pool), whole = pastOf(view, [h, version]);
  return {...e, owner: label(view, h), dial: dial(e.credit), from: label(view, e.sender), to: label(view, e.receiver),
    held: view.book(h)[version - 1].labels,
    other: other && {...label(view, other[0]), version: other[1], credit: dialSeries(view, other[0], other[1])[other[1]],
      shown: pool.has(other[0])},
    pooled: {books: shown.books, entries: shown.entries, last: registers.map(r => shown.last.get(r) ?? 0)},
    complete: {books: whole.books, entries: whole.entries}};
}

// One book alone: its entries in its own order with the contact each names,
// and the comparison of what it fixes with what more books fix.
export function bookReport(view, h, limit = Infinity) {
  const one = oneBook(view, h, limit), book = view.book(h), rows = [], seen = new Set([h]);
  for (let v = 1; v <= one.entries; v++) {
    const e = book[v];
    rows.push([v, e.kind === 'credit' ? 1 : 0, e.door, e.sender, e.side, e.ordinal, e.receiver ?? -1, e.credit, e.packet, e.labels]);
    seen.add(e.sender);
    if (e.receiver !== null) seen.add(e.receiver);
  }
  return {owner: label(view, h), length: view.length(h), entries: one.entries, credits: one.credits, debits: one.debits,
    toCollector: one.toCollector, links: one.links.map(l => ({...l, neighbour: label(view, l.register)})),
    named: one.named, total: one.total, pairs: one.pairs, alone: one.alone, neighbours: one.neighbours,
    complete: one.complete, unrelated: one.unrelated, needsNeighbours: one.neighbours - one.alone,
    needsOthers: one.complete - one.neighbours, pool: one.pool.length, books: view.registers().length,
    rows, names: [...seen].map(r => label(view, r))};
}

// The first report of one pair of sources and its acknowledgement, rebuilt
// from compact books by the reader, beside the kernel's own table. `raw`
// holds the prefixes that the reader pools. It stays out of any message.
export function pairReport(view, pairIndex) {
  const {result, bea} = view, ack = Number(result.ack[pairIndex]), mask = pairMasks[pairIndex];
  const page = h => {
    const word = result.page[10 * h + pairIndex];
    return word ? {writer: label(view, Number(word & 0xffffffffn) - 1), credit: Number(word >> 32n)} : null;
  };
  const out = {pair: pairSources[pairIndex], mask, table: {ack: ack || null, adaPage: page(0), beaPage: page(bea)}, reading: null};
  if (!ack) return out;
  const cut = ack + 3, raw = capture(view, cut, true), cuts = [];
  for (const credit of [ack - 1, ack]) {
    if (credit < 1) continue;
    const reader = new AckReader(raw, mask).demand(credit);
    cuts.push({credit, ack: reader.ack !== null, ...reader.used()});
  }
  const reading = readAck(raw, mask), a = reading.acknowledgement;
  const at = (h, credit) => view.versionOfCredit(h, credit);
  const sentAt = ([h, side, ordinal]) => view.index(h, side, 0, ordinal)[ordinal - 1];
  const marks = [];
  if (reading.adaFirst) marks.push({role: 'report', register: 0, version: at(0, reading.adaFirst.at)});
  if (reading.beaFirst) marks.push({role: 'report', register: bea, version: at(bea, reading.beaFirst.at)});
  if (a) {
    marks.push({role: 'offer', register: 0, version: sentAt(a.offeredOn)},
      {role: 'received', register: bea, version: at(bea, a.beaReceiptCredit)},
      {role: 'return', register: bea, version: sentAt(a.returnedOn)},
      {role: 'acknowledged', register: 0, version: at(0, a.adaReceiptCredit)});
  }
  const writer = first => first && {...label(view, first.writer[0]), credit: first.writer[1]};
  // The reader's result beside the kernel's own table.
  const agrees = !!a && a.adaReceiptCredit === ack && !!out.table.adaPage && !!reading.adaFirst &&
    reading.adaFirst.writer[0] === out.table.adaPage.writer.register && reading.adaFirst.writer[1] === out.table.adaPage.credit;
  return {...out, cut, raw, cuts, reading, marks, books: Object.keys(raw.homes).length, words: reading.words, agrees,
    writers: {ada: writer(reading.adaFirst), bea: writer(reading.beaFirst), acknowledged: a && {...label(view, a.writer[0]), credit: a.writer[1]}}};
}
// The same prefixes read in a seeded shuffled order.
export function pairShuffle(report, seed) {
  const again = readAck(report.raw, report.mask, seed);
  return {seed, same: sameReading(again, report.reading), steps: again.steps, ackStep: again.ackStep,
    adaFirst: again.adaFirst ? again.adaFirst.at : null, beaFirst: again.beaFirst ? again.beaFirst.at : null,
    ack: again.acknowledgement ? again.acknowledgement.adaReceiptCredit : null};
}

// The dial of one book, and its exchange with a neighbour: for each payment
// between the two, [ordinal, sender's version, sender's credit, receiver's
// version, receiver's credit].
export function clockReport(view, a, b) {
  const series = dialSeries(view, a), credit = series[series.length - 1];
  const out = {a: label(view, a), b: label(view, b), entries: series.length - 1, credit, dial: dial(credit),
    payments: series.length - 1 - credit, series, neighbours: a !== b && view.neighbours(a).includes(b), forward: null, backward: null};
  if (out.neighbours) {
    const pairs = clockPairs(view, a, b);
    const pack = rows => Int32Array.from(rows.flatMap(r => [r.ordinal, r.senderVersion, r.senderCredit, r.receiverVersion, r.receiverCredit]));
    out.forward = pack(pairs.forward);
    out.backward = pack(pairs.backward);
  }
  return out;
}

// The open interval between two credits of one book, counted on the pooled
// books: receipts and homes strictly between the two ends.
export function intervalReport(view, root, start = 3, lapsList = [1, 8]) {
  const rows = [];
  for (const laps of lapsList) {
    if (start + 3 * laps > Number(view.result.credit[root])) continue;
    const [row, counts] = view.measure(root, start, laps);
    rows.push({laps, startCredit: row.startCredit, endCredit: row.endCredit, receipts: row.receipts, homes: row.homes,
      registers: row.registers, own: counts.get(root) ?? 0, intervalSHA256: row.intervalSHA256});
  }
  return {owner: label(view, root), rows};
}

// A flat drawing of the homes near one home, unfolded across shared sides
// from the contact map alone. Each home is a triangle of unit side. Side k
// runs from corner k to corner k + 1, and the home across it is drawn on the
// other side of that edge. Two homes that touch on a curved screen can lie
// apart in the flat drawing. The drawing is a choice of the page. A home
// whose two books collect has no contact of its own and is left out.
export function screenMap(view, centre = 0, depth = Infinity) {
  const {near, sink, working} = view;
  const across = (t, k) => {
    for (const lane of [0, 1]) {
      const h = 2 * t + lane;
      if (!working[h]) continue;
      const v = near[3 * h + k];
      return v === sink ? -1 : v >> 1;
    }
    return -1;
  };
  const corners = new Map([[centre, [[0, 0], [1, 0], [0.5, Math.sqrt(3) / 2]]]]);
  const ring = new Map([[centre, 0]]), queue = [centre];
  for (let q = 0; q < queue.length; q++) {
    const t = queue[q], P = corners.get(t);
    if (ring.get(t) >= depth) continue;
    for (let k = 0; k < 3; k++) {
      const u = across(t, k);
      if (u < 0 || corners.has(u)) continue;
      const j = [0, 1, 2].find(i => across(u, i) === t);
      if (j === undefined) continue;
      // The third corner is the mirror image of this home's third corner.
      const A = P[k], B = P[(k + 1) % 3], C = P[(k + 2) % 3];
      const dx = B[0] - A[0], dy = B[1] - A[1], along = ((C[0] - A[0]) * dx + (C[1] - A[1]) * dy) / (dx * dx + dy * dy);
      const Q = [];
      Q[j] = B;
      Q[(j + 1) % 3] = A;
      Q[(j + 2) % 3] = [2 * (A[0] + along * dx) - C[0], 2 * (A[1] + along * dy) - C[1]];
      corners.set(u, Q);
      ring.set(u, ring.get(t) + 1);
      queue.push(u);
    }
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const homes = queue.map(t => {
    const P = corners.get(t);
    for (const [px, py] of P) {
      minX = Math.min(minX, px);
      maxX = Math.max(maxX, px);
      minY = Math.min(minY, py);
      maxY = Math.max(maxY, py);
    }
    return {home: t, ring: ring.get(t), corners: P, sides: [0, 1, 2].map(k => across(t, k)),
      books: [0, 1].map(lane => working[2 * t + lane] ? label(view, 2 * t + lane) : null)};
  });
  return {centre, homes, bounds: [minX, minY, maxX, maxY]};
}
