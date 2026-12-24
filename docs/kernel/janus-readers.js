// Janus v1, the repair law: the readers of its folder, function for function.
//
//   https://github.com/FloatingPragma/observer-patch-holography/tree/main/model/candidate_laws/janus
//
// Each namespace below is one file of that folder and keeps its function names:
//
//   readings   fields/readings.py   contacts from the seals, consensus order, shell field, third sign
//   collect    fields/collect.py    the seals and deliveries a home holds, from a settled run
//   geometry   fields/geometry.py   the order witness on all pairs, screen addresses, the refinement limit
//   causal     fields/causal.py     the causal set one observer reconstructs from its final book
//   pair       fields/pair.py       two loop readings of the projected field, forecast and control
//   cores      fields/cores.py      simple zeros of the detector on every triangulation of a loop
//   control    fields/control.py    a prepared failure of closure on four scalar histories
//   stencil    fields/stencil.py    the six-direction equation as integer equality
//   hierarchy  hierarchy/causal_reader.py, verify.py, pasts.py   the bit words of causal pasts and their ranks
//   triple     hierarchy/triple.py  three pages of one author under every setting of its poles: the mark
//                                   of three different pairs of signs and the exact mass of every outcome
//   angles     hierarchy/angles.py  the same mark on the questions a, a, b of every home: the cosine
//                                   between two questions and the table of the cosines of six questions
//   operators  hierarchy/operators.py   invertible maps over the two-element field with a given fixed
//                                   space, counted with and without a limit on what the second pair reads
//   encodings  hierarchy/encodings.py   the recodings of three such maps that leave seven independent maps
//   modular    modular/ordinary.py  the turns of an author's direction: the table of single services
//                                   and the turns in the pages every home holds, version by version
//   entropy    entropy/run_stock.py, views.py, check.py, gravity.py   three pages with fixed questions
//                                   under every setting of their private poles: the words, what each
//                                   home's record determines of them, entropy and openness of a summary
//   survey     survey/collect.py, audit.py, fisher.py, tensor.py, interval.py, ceiling.py   four pages
//                                   of two authors under every setting of their poles: the words, the
//                                   exact mass of every word, and the scalar curvature of the family of
//                                   distributions that the two later replies give, with its certificates
//   returns    modular/collect.py, reader.py   three pages of one author whose first and last
//                                   requests are fixed, under every second request and every setting
//                                   of the two later poles: the words, how many of the pages each
//                                   home holds at each version, and the entropy derivatives of the
//                                   record beside what two repeated questions predict for them
//   python     the arithmetic of Python that those records depend on (sum, round, log, atanh, Fraction)
//   law        law.py, network.py   the opening and a settled run, here made by the Collider's kernel;
//                                   the modular parameter of a version (network.hand); one service
//                                   and the weights of its poles
//
// A reader gets the pages, seals and collections that a named home holds at a stated version,
// and nothing else. `law.run` settles the screen with the kernel (janus.js) and then replays
// the reference schedule of the law on the kernel's records, so that a schedule named in a
// result has been run. The kernel's contact table stays on the simulator's side: readers find
// the contacts by matching receipts, and compare with the table only afterwards.
//
// Arithmetic is exact. A number a + b·√5 is the pair [a, b]. Bit masks, determinants and the
// detector's quadratic are BigInt wherever they can pass 2^53. Where the law computes with
// floating point (probabilities, ratios of the refinement limit), the same operations are made
// in the same order, and `dumps` writes them as Python writes them, so that a record of the
// law can be reproduced byte for byte.
//
// No dependencies beyond the kernel. Runs unchanged in browsers and in Node.

import { run as kernelRun, tape as kernelTape, screen as kernelScreen, pageOf, wordsOf, journalVersions, digestOfRun, PyRandom } from './janus.js';
import { SIDE, OPP as PORT_OPP } from './janus-tables.js';
import { sha256Hex } from './sha256.js';

// --- errors, as the law raises them ----------------------------------------------------------

// A reader that cannot decide stops. ValueError carries the law's own message.
export class ValueError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValueError';
  }
}
// A failed consistency check of the law. `python` is the text Python gives (none).
export class AssertionError extends Error {
  constructor(where = '') {
    super(where ? `Check failed: ${where}` : 'Check failed');
    this.name = 'AssertionError';
    this.python = '';
  }
}
function assert(ok, where) {
  if (!ok) throw new AssertionError(where);
}

// --- small tools -------------------------------------------------------------------------------

const range = (a, b) => (b === undefined ? Array.from({ length: Math.max(0, a) }, (_, i) => i) : Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i));
const sum = (list) => list.reduce((s, v) => s + v, 0);
const ascending = (a, b) => a - b;
const sorted = (list) => [...list].sort(ascending);

// Equality of nested lists of integers (pages, prefixes, seals).
export function same(a, b) {
  if (a === b) return true;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!same(a[i], b[i])) return false;
  return true;
}
function sameSet(a, b) {
  if (a.size !== b.size) return false;
  for (const x of a) if (!b.has(x)) return false;
  return true;
}
// Python's list[index] with a negative index counted from the end.
const at = (list, i) => list[i < 0 ? list.length + i : i];

// --- text as Python writes it ------------------------------------------------------------------

// A floating-point number of the law. Integers stay plain numbers; a Float is written with
// Python's repr, so 1 as a float is "1.0".
export class Float {
  constructor(value) {
    this.value = value;
  }
  valueOf() {
    return this.value;
  }
}
const float = (value) => new Float(value);

// repr(float) of Python: the shortest digits that give the number back, in positional
// notation while the decimal point lies within 16 digits, otherwise with an exponent of at
// least two digits.
export function floatRepr(x) {
  if (Number.isNaN(x)) return 'NaN';
  if (!Number.isFinite(x)) return x > 0 ? 'Infinity' : '-Infinity';
  if (x === 0) return Object.is(x, -0) ? '-0.0' : '0.0';
  const [mantissa, e] = Math.abs(x).toExponential().split('e');
  const digits = mantissa.replace('.', '');
  const exponent = Number(e);
  const point = exponent + 1; // the value is 0.digits times 10^point
  let s;
  if (point > -4 && point <= 16) {
    if (point <= 0) s = '0.' + '0'.repeat(-point) + digits;
    else if (point >= digits.length) s = digits + '0'.repeat(point - digits.length) + '.0';
    else s = digits.slice(0, point) + '.' + digits.slice(point);
  } else {
    s = digits[0] + (digits.length > 1 ? '.' + digits.slice(1) : '') + 'e' + (exponent < 0 ? '-' : '+') + String(Math.abs(exponent)).padStart(2, '0');
  }
  return (x < 0 ? '-' : '') + s;
}

const pyString = (s) => JSON.stringify(s).replace(/[\u007f-\uffff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

// json.dumps(value, separators=(",", ":")) of Python, or json.dumps(value, indent=n).
// A Map is a dict in the order of its entries (a plain object would put integer keys first).
export function dumps(value, { indent = null } = {}) {
  const out = [];
  const line = (depth) => (indent === null ? '' : '\n' + ' '.repeat(indent * depth));
  const colon = indent === null ? ':' : ': ';
  const write = (v, depth) => {
    if (v === null) out.push('null');
    else if (v === true) out.push('true');
    else if (v === false) out.push('false');
    else if (typeof v === 'number') {
      if (!Number.isSafeInteger(v)) throw new Error(`Not an integer of the law: ${v}`);
      out.push(String(v));
    } else if (typeof v === 'bigint') out.push(v.toString());
    else if (v instanceof Float) out.push(floatRepr(v.value));
    else if (typeof v === 'string') out.push(pyString(v));
    else if (Array.isArray(v) || ArrayBuffer.isView(v)) {
      if (!v.length) return void out.push('[]');
      out.push('[');
      for (let i = 0; i < v.length; i++) {
        out.push(i ? ',' : '', line(depth + 1));
        write(v[i], depth + 1);
      }
      out.push(line(depth), ']');
    } else if (typeof v === 'object') {
      const entries = v instanceof Map ? [...v.entries()] : Object.entries(v);
      if (!entries.length) return void out.push('{}');
      out.push('{');
      entries.forEach(([k, x], i) => {
        out.push(i ? ',' : '', line(depth + 1), pyString(String(k)), colon);
        write(x, depth + 1);
      });
      out.push(line(depth), '}');
    } else throw new Error(`Cannot write ${typeof v}`);
  };
  write(value, 0);
  return out.join('');
}

const UTF8 = new TextEncoder();
// SHA-256 of a text, as hashlib.sha256(text.encode()).hexdigest().
export const sha256Text = (text) => sha256Hex(UTF8.encode(text));
// The values of a result as plain JSON data (Maps become objects, Floats numbers).
export const plain = (value) => JSON.parse(dumps(value));

// repr of a page and of a tuple, as Python prints them.
const pageRepr = ([x, q, y, w]) => `Page(x=${x}, q=${q}, y=${y}, w=${w})`;
const tupleRepr = (items) => (items.length === 1 ? `(${items[0]},)` : `(${items.join(', ')})`);

// --- the law's side: an opening and a settled run -----------------------------------------------

const levelOf = (n) => {
  const level = Math.round(Math.log(n / 20) / Math.log(4));
  if (!(level >= 0) || 20 * 4 ** level !== n) throw new ValueError(`No screen has ${n} homes`);
  return level;
};

// random.Random(n) of Python for a nonnegative integer seed, with the one draw the reference
// schedule makes: choice(list).
function randomOfInt(seed) {
  const rng = new PyRandom();
  const key = [];
  let v = BigInt(seed);
  do {
    key.push(Number(v & 0xffffffffn));
    v >>= 32n;
  } while (v > 0n);
  const mt = rng.mt;
  mt[0] = 19650218;
  for (let i = 1; i < 624; i++) mt[i] = Math.imul(1812433253, mt[i - 1] ^ (mt[i - 1] >>> 30)) + i;
  let i = 1;
  let j = 0;
  for (let k = Math.max(624, key.length); k; k--) {
    mt[i] = (mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1664525)) + key[j] + j;
    i++;
    j++;
    if (i >= 624) { mt[0] = mt[623]; i = 1; }
    if (j >= key.length) j = 0;
  }
  for (let k = 623; k; k--) {
    mt[i] = (mt[i] ^ Math.imul(mt[i - 1] ^ (mt[i - 1] >>> 30), 1566083941)) - i;
    i++;
    if (i >= 624) { mt[0] = mt[623]; i = 1; }
  }
  mt[0] = 0x80000000;
  rng.at = 624;
  // _randbelow(m): as many bits as m has, redrawn while not below m
  return {
    below(m) {
      const bits = 32 - Math.clz32(m);
      let r;
      do r = rng.u32() >>> (32 - bits);
      while (r >= m);
      return r;
    },
  };
}

// The files of a kernel run of the complete sphere as the records of its homes.
//   own[h]       the three pages home h wrote
//   seals[h]     [own pages, three receipts]: receipt k is the start of the replies of the
//                neighbour across slot k, up to its reply to h, as h received it
//   arrivals[h]  per version from 4 on, the homes whose seals are new in the collection of h
//   clocks[h]    the versions of h: 1, 2, 3 (replies), 4 (seal), then one per growing collection
//   near[h]      the contacts of h in slot order: the simulator's table, no reader gets it
//   pages        every page under [author, neighbour], in the order the replies were made
//   books[h]     per version from 4 on, the homes whose seals h holds, in the order they came
function records(level, text, files, info) {
  const n = info.homes;
  const { across } = kernelScreen(false, level);
  const P = files.get(`pages-${text}.bin`);
  const R = files.get(`receipts-${text}.bin`);
  const last = wordsOf(files.get('last_version.u32'));
  const words = wordsOf(files.get('journals-all.u32'));
  const own = [], seals = [], near = [], arrivals = [], clocks = [], pages = [], books = [];
  let k0 = 0;
  for (let h = 0; h < n; h++) {
    own.push([0, 1, 2].map((k) => pageOf(P[3 * h + k])));
    near.push([across[3 * h], across[3 * h + 1], across[3 * h + 2]]);
    const heard = [0, 1, 2].map((k) => {
      const prefix = [];
      for (let e = 0; e < 3 && R[9 * h + 3 * k + e] !== 0xff; e++) prefix.push(pageOf(R[9 * h + 3 * k + e]));
      return prefix;
    });
    seals.push([own[h], heard]);
    for (let k = 0; k < 3; k++) pages.push([[h, near[h][k]], own[h][k]]);
    if (words[k0] !== h) throw new Error('Broken journals');
    const versions = journalVersions(words.subarray(k0 + 2, k0 + 2 + words[k0 + 1]));
    k0 += 2 + words[k0 + 1];
    const log = versions.map(({ version, runs }, r) => {
      if (version !== 4 + r) throw new Error('Broken journals');
      const batch = [];
      for (let i = 0; i < runs.length; i += 2) for (let x = runs[i]; x < runs[i + 1]; x++) batch.push(x);
      return batch;
    });
    if (last[h] !== 3 + log.length) throw new Error('The last version of a home disagrees with its journal');
    arrivals.push(log);
    clocks.push(range(1, last[h] + 1));
    const held = [];
    books.push(log.map((batch) => { held.push(...batch); return held.slice(); }));
  }
  return { level, n, own, seals, near, arrivals, clocks, pages, books, digest: digestOfRun(level, text, files), prepared: info.prepared ?? null };
}

// settle(level, seed, { prepare }): the kernel settles the complete sphere of 20·4^level
// homes for this seed. `prepare` is a prepared tape, { home: { opening, requests, poles } },
// that replaces the private input of the named homes and nothing else.
export function settle(level, seed, { prepare = null } = {}) {
  const text = BigInt(seed).toString();
  const { files, info } = kernelRun({ mode: 'sphere', level, seeds: [text], named: 'all', full: true, receipts: true, ...(prepare ? { prepare } : {}) });
  return { ...records(level, text, files, info), seed: typeof seed === 'bigint' ? seed : Number(text), order: null, scheduler: null };
}

// The reference schedule of network.run on the contacts `near`: any home that can move may
// move; order 0 takes the first, 1 the last, 2 one drawn by Random(509). A reply needs
// nothing, a seal the three receipts, a collection of radius r + 1 the collections of radius
// r of the three neighbours. Returns the homes in the order they moved, the order of the
// replies, and each home's collections in the order their seals came.
function schedule(n, near, order) {
  const own = new Int32Array(n), inbound = new Int32Array(n), sealed = new Uint8Array(n), done = new Uint8Array(n);
  const balls = range(n).map(() => []);
  const versions = range(n).map(() => []);
  const scheduler = [], replies = [];
  const rng = order === 2 ? randomOfInt(509) : null;
  const ready = (h) => {
    if (done[h]) return false;
    if (own[h] < 3) return true;
    if (!sealed[h]) return inbound[h] === 3;
    const k = balls[h].length - 1;
    return near[h].every((j) => done[j] || balls[j].length > k);
  };
  let finished = 0;
  while (finished < n) {
    const available = [];
    for (let h = 0; h < n; h++) if (ready(h)) available.push(h);
    assert(available.length, 'a home can move');
    const h = order === 0 ? available[0] : order === 1 ? available[available.length - 1] : available[rng.below(available.length)];
    scheduler.push(h);
    const previous = own[h] + balls[h].length;
    if (own[h] < 3) {
      replies.push([h, own[h]]);
      inbound[near[h][own[h]]]++;
      own[h]++;
    } else if (!sealed[h]) {
      sealed[h] = 1;
      const has = new Uint8Array(n);
      has[h] = 1;
      balls[h].push({ list: [h], has });
    } else {
      const r = balls[h].length - 1;
      const cur = balls[h][r];
      const next = { list: cur.list.slice(), has: cur.has.slice() };
      for (const j of near[h]) {
        for (const origin of balls[j][Math.min(r, balls[j].length - 1)].list) {
          if (!next.has[origin]) {
            next.has[origin] = 1;
            next.list.push(origin);
          }
        }
      }
      if (next.list.length === cur.list.length) {
        assert(next.list.length === n, 'a home stops with every seal');
        done[h] = 1;
        finished++;
      } else balls[h].push(next);
    }
    const current = own[h] + balls[h].length;
    if (previous !== current) {
      assert(current === versions[h].length + 1, 'one version per new record');
      versions[h].push(current);
    }
  }
  return { scheduler, replies, books: balls.map((log) => log.map((b) => b.list)), clocks: versions };
}

// network.hand: the modular parameter of a journal at a version, version * ((pi / 6) / ln 3).
// ln 3 is written out as the correctly rounded number 1.0986122886681098, which Python's
// math.log(3) returns: Math.log(3) of V8 returns 1.0986122886681096, one unit in the last
// place lower, and the step would differ in its last digit. The phases of the five-level hand
// are not computed here.
const LN3 = 1.0986122886681098;
const HAND_STEP = Math.PI / 6 / LN3;

export const law = {
  // hand(version): { version, modular_parameter }, as network.hand returns them.
  hand: (version) => ({ version, modular_parameter: version * HAND_STEP }),
  du: HAND_STEP,

  // opening(n, seed): per home [opening direction, three [request, pole]], as the seed draws them.
  opening(n, seed) {
    const level = levelOf(n);
    return kernelTape({ mode: 'sphere', level, seeds: [BigInt(seed).toString()] }, range(n)).map((e) => [e.opening, e.requests.map((q, k) => [q, e.poles[k]])]);
  },

  // run(level, start, order): settle the screen on the opening `start`. The kernel makes the
  // moves; the reference schedule `order` (0, 1 or 2) is then replayed on its records and has
  // to give every home the same collections at the same versions.
  run(level, start, order = 0) {
    if (![0, 1, 2].includes(order)) throw new ValueError('Invalid schedule');
    const n = 20 * 4 ** level;
    assert(start.length === n, 'one input per home');
    const prepare = new Map(start.map(([p0, slots], h) => [h, { opening: p0, requests: slots.map((s) => s[0]), poles: slots.map((s) => s[1]) }]));
    const { files, info } = kernelRun({ mode: 'sphere', level, seeds: ['0'], named: 'all', full: true, receipts: true, prepare });
    return law.replay({ ...records(level, '0', files, info), seed: null, prepared: null }, order);
  },

  // replay(run, order): the reference schedule on a settled run. Fails if the schedule gives
  // a home another collection or another number of versions than the kernel wrote.
  replay(run, order = 0) {
    if (![0, 1, 2].includes(order)) throw new ValueError('Invalid schedule');
    const { n, near, own, arrivals } = run;
    const s = schedule(n, near, order);
    for (let h = 0; h < n; h++) {
      assert(same(s.clocks[h], run.clocks[h]), `versions of home ${h} in schedule ${order}`);
      assert(s.books[h].length === arrivals[h].length, `collections of home ${h} in schedule ${order}`);
      let seen = 0;
      s.books[h].forEach((book, r) => {
        assert(same(sorted(book.slice(seen)), arrivals[h][r]), `arrivals of home ${h} at version ${4 + r} in schedule ${order}`);
        seen = book.length;
      });
    }
    return { ...run, order, scheduler: s.scheduler, books: s.books, pages: s.replies.map(([h, k]) => [[h, near[h][k]], own[h][k]]) };
  },

  // The law's own response, from the kernel's tables.
  pole: (p, sign) => (sign > 0 ? p : PORT_OPP[p]),
  side: (p, u) => SIDE[p][u],
  reports: (p, q, u) => [SIDE[p][u], SIDE[q][u]],
  compare: (x, y) => (x === y ? 1 : -1),
  ports: range(12),
  opp: PORT_OPP,

  // Beyond the law's file: replies(input), the three pages a home writes on its own input
  // [opening direction, three [request, pole]], by the response above alone. The first reply
  // starts from the opening direction, each later one from the direction the reply before it
  // left (network.run). No screen is settled.
  replies([p0, slots]) {
    let p = p0;
    return slots.map(([q, u]) => {
      const [x, y] = law.reports(p, q, u);
      const w = law.compare(x, y);
      p = law.pole(q, w);
      return [x, q, y, w];
    });
  },

  // weight(q, u): the weight with which the law draws the pole u for a request q, as the
  // coefficients [a, b] of (a + b·√5)/40. The two poles on the axis of the request weigh
  // (−5 + 5√5)/40 each, the ten others (5 − √5)/40 each.
  weight: (q, u) => (u === q || u === PORT_OPP[q] ? [-5, 5] : [5, -1]),

  // service(level, home, peer, p, q, u): the page `home` writes when its neighbour `peer` asks
  // q, its own direction is p and the pole of the shared probe is u. The kernel makes the
  // service in one prepared run: the home opens on p, and in the slots before the one of
  // `peer` it is asked p with the pole p, which leaves its direction at p.
  service(level, home, peer, p, q, u) {
    const { across } = kernelScreen(false, level);
    const k = [0, 1, 2].find((slot) => across[3 * home + slot] === peer);
    assert(k !== undefined, 'the peer is a contact of the home');
    const requests = [null, null, null], poles = [null, null, null];
    for (let slot = 0; slot < k; slot++) requests[slot] = poles[slot] = p;
    requests[k] = q;
    poles[k] = u;
    const { files } = kernelRun({ mode: 'sphere', level, seeds: ['0'], named: String(home), radius: 1, prepare: new Map([[home, { opening: p, requests, poles }]]) });
    return pageOf(files.get('pages-0.bin')[3 * home + k]);
  },
};

// The book of a home at radius r as the law holds it: origin -> seal.
const bookOf = (run, h, r) => new Map(at(run.books[h], r).map((i) => [i, run.seals[i]]));
const sameBook = (a, b) => a.size === b.size && [...a].every(([i, seal]) => b.has(i) && same(seal, b.get(i)));

// --- fields/readings.py --------------------------------------------------------------------------
// "Construct an order and field predictions from delivered pages. No simulator imports."

// Native port calibration from the independently checked finite chart.
const NEAR = [
  [0, 1, 5, 7, 10, 11],
  [1, 0, 5, 7, 8, 9],
  [2, 3, 4, 6, 10, 11],
  [3, 2, 4, 6, 8, 9],
  [4, 2, 3, 5, 9, 11],
  [5, 0, 1, 4, 9, 11],
  [6, 2, 3, 7, 8, 10],
  [7, 0, 1, 6, 8, 10],
  [8, 1, 3, 6, 7, 9],
  [9, 1, 3, 4, 5, 8],
  [10, 0, 2, 6, 7, 11],
  [11, 0, 2, 4, 5, 10],
];
const OPP = [3, 2, 1, 0, 7, 6, 5, 4, 11, 10, 9, 8];

// The contacts of every home, in slot order, from the seals alone: receipt k of home h is
// the start of the replies of exactly one other home, whose receipt at that length is the
// start of the replies of h.
function decode(seals) {
  const graph = [];
  seals.forEach(([own, heard], h) => {
    assert(own.length === 3 && heard.length === 3, 'three pages and three receipts');
    assert(own.every(([x, , y, w]) => x * y === w), 'the decision is the product of the two signs');
    const row = [];
    heard.forEach((prefix, k0) => {
      const k = k0 + 1;
      const t = prefix.length;
      const found = [];
      seals.forEach(([other, box], j) => {
        if (h !== j && same(other.slice(0, t), prefix) && same(at(box, t - 1), own.slice(0, k))) found.push(j);
      });
      if (found.length !== 1) throw new ValueError(found.length ? 'too many values to unpack (expected 1)' : 'not enough values to unpack (expected 1, got 0)');
      row.push(found[0]);
    });
    assert(new Set(row).size === 3, 'three different contacts');
    graph.push(row);
  });
  return graph;
}

// Contacts between every two homes: per home a Map home -> distance, in the order found.
function distance(graph) {
  const d = [];
  for (let h = 0; h < graph.length; h++) {
    const row = new Map([[h, 0]]);
    const todo = [h];
    for (let x = 0; x < todo.length; x++) {
      const i = todo[x];
      for (const j of graph[i]) {
        assert(graph[j].includes(i), 'contacts are mutual');
        if (!row.has(j)) {
          row.set(j, row.get(i) + 1);
          todo.push(j);
        }
      }
    }
    assert(row.size === graph.length, 'every home is reached');
    d.push(row);
  }
  return d;
}

const EVENT = 4096; // an event (home, version) as the number home·4096 + version
const event = (h, k) => h * EVENT + k;

// Past sets via explicit registered dependency edges, excluding self.
function order(g, d, receipts) {
  const n = g.length;
  const homes = range(n);
  const radii = d.map((row) => Math.max(...row.values()));
  const past = new Map();
  let arcs = 0;
  const write = (e, preds) => {
    arcs += preds.length;
    const set = new Set(preds);
    past.set(e, set);
    for (const a of preds) {
      assert(a % EVENT < e % EVENT, 'an arrow raises the version');
      for (const x of past.get(a)) set.add(x);
    }
  };
  for (const h of homes) {
    write(event(h, 1), []);
    for (const k of [2, 3]) write(event(h, k), [event(h, k - 1)]);
  }
  for (const h of homes) write(event(h, 4), [event(h, 3), ...g[h].map((i) => event(i, 1 + g[i].indexOf(h)))]);
  let common = null;
  let mismatch = 0;
  for (let r = 0; r <= Math.max(...radii); r++) {
    for (const h of homes) {
      if (r > radii[h]) continue;
      const now = event(h, 4 + r);
      if (r) write(now, [h, ...g[h]].map((j) => event(j, r + 3)));
      // Independent derivation via the actual seals and the distance law.
      const held = new Set();
      for (const batch of receipts[h].slice(0, r + 1)) for (const i of batch) held.add(i);
      assert(sameSet(held, new Set(homes.filter((i) => d[h].get(i) <= r))), 'the seals held are those within r contacts');
      const expected = new Set();
      for (const i of held) for (const k of [1, 2, 3]) expected.add(event(i, k));
      for (const i of held) for (const j of g[i]) for (let k = 1; k < 2 + g[j].indexOf(i); k++) expected.add(event(j, k));
      for (const i of held) for (let a = 0; a < 1 + r - d[h].get(i); a++) expected.add(event(i, 4 + a));
      assert(expected.delete(now), 'the record itself is expected');
      assert(sameSet(past.get(now), expected), 'the past of a record is what its seals and the distance law give');
      if (r === radii[h]) common = common === null ? new Set(past.get(now)) : new Set([...common].filter((x) => past.get(now).has(x)));
    }
  }
  const text = [];
  for (const e of sorted(past.keys())) {
    const h = Math.floor(e / EVENT), k = e % EVENT;
    const deps = past.get(e);
    text.push(`((${h}, ${k}), [${sorted(deps).map((x) => `(${Math.floor(x / EVENT)}, ${x % EVENT})`).join(', ')}])`);
    for (const i of homes) {
      for (let t = 1; t < 4; t++) {
        const x = event(i, t);
        if (x !== e && deps.has(x) !== (t + d[h].get(i) <= k)) mismatch++;
      }
    }
  }
  assert(!past.get(event(1, 2)).has(event(0, 1)) && mismatch > 0, 'a reply is not ordered by distance alone');
  assert(sameSet(common, new Set(homes.flatMap((i) => [1, 2, 3, 4].map((k) => event(i, k))))), 'the common past is every reply and seal');
  const count = past.size;
  let strict = 0, postseal = 0;
  for (const deps of past.values()) {
    strict += deps.size;
    for (const a of deps) if (a % EVENT >= 4) postseal++;
  }
  return {
    events: count,
    arcs,
    strict,
    incomparable: (count * (count - 1)) / 2 - strict,
    common_past: common.size,
    order_digest: sha256Text(text.join('')),
    postseal_strict: postseal,
    reply_distance_discrepancies: mismatch,
  };
}

function predict(start, settings) {
  let sign = start;
  let count = 0;
  for (let i = 0; i + 1 < settings.length; i++) {
    const p = settings[i], q = settings[i + 1];
    sign *= NEAR[p].includes(q) ? 1 : -1;
    count += p !== q && p !== OPP[q] ? 1 : 0;
  }
  return [sign, count];
}

// 5^(-n/2) for the counts that occur. 1/√5 is the double Python's 5 ** -0.5 gives; division
// and square root are correctly rounded everywhere, so no browser's pow enters.
const INVERSE_ROOT = [1, 1 / Math.sqrt(5), 0.2];

// Forecast of an author's last decision from an earlier one, by the requests in between.
function third_sign(seals, k) {
  const tally = new Map();
  const add = (n, hit) => tally.set(`${n},${hit}`, (tally.get(`${n},${hit}`) ?? 0) + 1);
  const get = (n, hit) => tally.get(`${n},${hit}`) ?? 0;
  const clues = [];
  seals.forEach(([own], h) => {
    const [forecast, n] = predict(own[k][3], own.slice(k).map((z) => z[1]));
    const target = at(own, -1)[3];
    add(n, target === forecast);
    clues.push([h, forecast, n, target]);
  });
  assert(!get(0, false), 'no oblique request, no miss');
  const rows = new Map();
  for (let n = 0; n < 3 - k; n++) {
    const total = get(n, true) + get(n, false);
    if (!total) continue;
    const p = (1 + INVERSE_ROOT[n]) / 2;
    const hits = get(n, true);
    // sum of binomial coefficients over 2^total: an exact integer, rounded once
    let tail = 0n, c = 1n;
    for (let i = 0; i <= total; i++) {
      if (i >= hits) tail += c;
      c = (c * BigInt(total - i)) / BigInt(i + 1);
    }
    rows.set(n, {
      correct: hits,
      total,
      probability: float(p),
      expected: float(total * p),
      sd: float(Math.sqrt(total * p * (1 - p))),
      fair_upper_tail: float(Number(tail) / 2 ** total),
    });
  }
  return { readings: rows, forecast_oblique_count_observed: clues };
}

// The sum of the decisions of the seals new at each version, per home.
function shells(books) {
  const s = books.seals.map(([own]) => sum(own.map((page) => page[3])));
  return books.arrivals.map((log) => log.map((batch) => sum(batch.map((i) => s[i]))));
}

function field(case_, g, d) {
  const vals = shells(case_);
  let good = 0, bad = 0, weighted = 0;
  const records = [];
  // S_{r+1} = (sum across neighbours - B*S_{r-1} - A*S_r)/C
  // Derive multiplicities only from independent contact geometry.
  g.forEach((row, i) => {
    for (let r = 0; r < vals[i].length - 1; r++) {
      const layers = new Map([[r - 1, new Set()], [r, new Set()], [r + 1, new Set()]]);
      let score = 0;
      for (const t of row) {
        for (const v of case_.arrivals[t][r]) {
          if (d[i].get(v) === r + 1) {
            const mult = row.filter((z) => d[z].get(v) === r).length;
            score += sum(case_.seals[v][0].map((a) => at(a, -1))) * Math.floor(6 / mult);
          }
        }
      }
      for (const [v, radius] of d[i]) if (layers.has(radius)) layers.get(radius).add(row.filter((j) => d[j].get(v) === r).length);
      const actual = vals[i][r + 1];
      assert(score === 6 * actual, 'the weighted prediction of a shell');
      weighted++;
      if (r === 0) layers.set(-1, new Set([0]));
      if ([...layers.values()].some((s) => s.size !== 1)) continue;
      const [b, a, c] = [...layers.values()].map((s) => s.values().next().value);
      const total = sum(row.map((t) => vals[t][r]));
      const numerator = total - b * (r ? vals[i][r - 1] : 0) - a * vals[i][r];
      good += numerator === actual * c ? 1 : 0;
      bad += numerator + 1 !== actual * c ? 1 : 0;
      assert(c > 0 && numerator === actual * c, 'the scalar prediction of a shell');
      if (i === 0) records.push({ tick: 4 + r, neighbour_total: total, b, a, c, next: actual });
    }
  });
  return { shells: vals, scalar_predictions: good, unit_errors_detected: bad, weighted_predictions: weighted, observer_0: records };
}

// read(case): one archived book, { n, seed, seals, arrivals, addresses }. `say` receives the
// line the law prints.
function readCase(case_, say = () => {}) {
  const g = decode(case_.seals);
  const d = distance(g);
  const out = order(g, d, case_.arrivals);
  assert(same(g, case_.addresses), 'the contacts found are the addresses');
  assert(same(case_.arrivals.map((x) => x.length + 3), d.map((a) => Math.max(...a.values()) + 4)), 'one version per shell');
  const f = field(case_, g, d);
  say([case_.n, case_.seed, out.events, out.strict, out.common_past, f.scalar_predictions, f.weighted_predictions].join(' '));
  return { n: case_.n, seed: case_.seed, order: out, field: f, one: third_sign(case_.seals, 1), two: third_sign(case_.seals, 0) };
}

export const readings = {
  NEAR,
  OPP,
  decode,
  distance,
  order,
  predict,
  third_sign,
  shells,
  field,
  read: readCase,
  // The command line of readings.py: every archived book, with its cross-checks. The text
  // of records/readings.json is dumps(record(cases), { indent: 2 }) + '\n'.
  record(cases, say) {
    const out = cases.map((c) => readCase(c, say));
    for (const i of [0, 1]) assert(same(cases[i].seals.map((s) => s[0]), cases[i + 2].seals.slice(0, 20).map((s) => s[0])), 'the first twenty homes reply alike on both screens');
    for (const n of [20, 80]) assert(new Set(out.filter((a) => a.n === n).map((a) => a.order.order_digest)).size === 1, 'one order per screen');
    return out;
  },
};

// --- fields/collect.py ---------------------------------------------------------------------------
// "Replay v1. Keep a receiver's seals and the observed per-receiver deliveries."

function collectRead(level, seed, archive = [], say = () => {}) {
  const n = 20 * 4 ** level;
  const start = law.opening(n, seed);
  const first = law.run(level, start);
  const { pages, books, clocks } = first;
  for (const o of [1, 2]) {
    const alt = law.run(level, start, o);
    assert(sameSet(new Set(alt.pages.map(([key, page]) => `${key}:${page}`)), new Set(pages.map(([key, page]) => `${key}:${page}`))), 'the same pages in every schedule');
    assert(alt.books.every((log, h) => log.length === books[h].length && log.every((book, r) => sameBook(bookOf(alt, h, r), bookOf(first, h, r)))), 'the same collections in every schedule');
    assert(same(alt.clocks, clocks), 'the same versions in every schedule');
  }
  const before = first.digest;
  const reference = archive.find((a) => a.homes === n && a.seed === seed) ?? null;
  if (reference) assert(reference.digest === before, 'the archived digest');
  const final = bookOf(first, n - 1, -1);
  assert(books.every((v, h) => sameBook(bookOf(first, h, -1), final)) && sameSet(new Set(final.keys()), new Set(range(n))), 'every home ends with every seal');
  const arrivals = [];
  books.forEach((history, h) => {
    let seen = new Set();
    const log = [];
    assert(same(clocks[h], range(1, 4 + history.length)), 'versions count the records of a home');
    history.forEach((book) => {
      const now = new Set(book);
      assert(book.every((i) => same(final.get(i), first.seals[i])), 'a seal never changes');
      assert(seen.size < now.size && [...seen].every((i) => now.has(i)), 'a collection only grows');
      log.push(sorted(book.filter((i) => !seen.has(i))));
      seen = now;
    });
    arrivals.push(log);
  });
  const seals = range(n).map((i) => final.get(i));
  // Check the inferred endpoints only AFTER attempting reciprocal matching.
  const graph = range(n).map((h) => pages.filter(([[a]]) => a === h).map(([[, b]]) => b));
  let ambiguous = 0;
  seals.forEach(([own, inbound], i) => {
    inbound.forEach((entry, k) => {
      const t = entry.length - 1;
      const compatible = [];
      seals.forEach(([out, inc], j) => {
        if (i !== j && same(out.slice(0, t + 1), entry) && same(inc[t], own.slice(0, k + 1))) compatible.push(j);
      });
      assert(compatible.includes(graph[i][k]), 'the address is among the matches');
      ambiguous += compatible.length > 1 ? 1 : 0;
    });
  });
  say(`${n} ${seed} ambiguous slots ${ambiguous} last versions [${sorted(new Set(clocks.map((c) => at(c, -1)))).join(', ')}]`);
  return { n, seed, archive: reference !== null, digest: before, receiver: n - 1, seals, arrivals, addresses: graph, ambiguous };
}

// One pole of one home turned, read by home 19 at its last version.
function perturb() {
  const trial = law.opening(20, 321);
  const sample = (u) => {
    const changed = [[0, [[1, u], ...trial[0][1].slice(1)]], ...trial.slice(1)];
    const run = law.run(0, changed, 2);
    const last = bookOf(run, 19, -1);
    return range(20).map((h) => last.get(h)[0]);
  };
  const a = sample(0), b = sample(8);
  assert(same(a.slice(1), b.slice(1)), 'no other home changes');
  assert(a[0].length === b[0].length && a[0].every((i, t) => same(i, [-b[0][t][0], b[0][t][1], b[0][t][2], -b[0][t][3]])), 'the first sign and the decision of home 0 turn');
  return {
    observer: 19,
    version: 9,
    home: 0,
    before: a[0],
    after: b[0],
    other_unchanged: 19,
    others_hash: sha256Text(`[${a.slice(1).map((own) => tupleRepr(own.map(pageRepr))).join(', ')}]`),
  };
}

export const collect = {
  read: collectRead,
  perturb,
  // The command line of collect.py. The text of records/books.json is dumps(record(archive)) + '\n'.
  record(archive, say) {
    const runs = [];
    for (const level of [0, 1]) for (const s of [321, 881]) runs.push(collectRead(level, s, archive, say));
    runs.push(collectRead(1, 20261224, archive, say));
    return { page: 'x,q,y,w', runs, intervention: perturb() };
  },
};

// --- fields/geometry.py --------------------------------------------------------------------------
// "Order and incidence checks. No larger actuator or new law."

// Directed reply, receipt and collection dependencies in home-major order. The event of home
// h at version t is the number h·T + t − 1.
function dependencies(g, T) {
  const out = [];
  g.forEach((row, h) => {
    for (let t = 1; t <= T; t++) {
      const a = h * T + t - 1;
      const following = t <= 3 ? [a + 1, row[t - 1] * T + 3] : t < T ? [h, ...row].map((i) => i * T + t) : [];
      for (const b of following) out.push([a, b]);
    }
  });
  return out;
}

// A binary heap of numbers, smallest first.
function heapPush(heap, x) {
  let i = heap.length;
  heap.push(x);
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (heap[p] <= x) break;
    heap[i] = heap[p];
    i = p;
  }
  heap[i] = x;
}
function heapPop(heap) {
  const top = heap[0];
  const x = heap.pop();
  const n = heap.length;
  if (n) {
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= n) break;
      if (c + 1 < n && heap[c + 1] < heap[c]) c++;
      if (heap[c] >= x) break;
      heap[i] = heap[c];
      i = c;
    }
    heap[i] = x;
  }
  return top;
}

// The order witness on every pair of events. Each arrow becomes an undirected edge whose
// length is its gap of versions. A pair is ordered exactly when its shortest path is as
// long as its gap of versions; otherwise every path is at least two steps longer. With
// `past` (one bit mask per event, the transitive closure of the arrows) every decision is
// also compared with the closure. `each(a, b, gap, span, ordered)` sees every pair.
function embedding(case_, { past = null, each = null } = {}) {
  const g = decode(case_.seals);
  const d = distance(g);
  const n = g.length;
  const T = 4 + Math.max(...d[0].values());
  assert(case_.arrivals.length === n, 'one delivery log per home');
  case_.arrivals.forEach((batches, h) => {
    assert(batches.length === T - 3 && T - 3 === 1 + Math.max(...d[h].values()), 'one version per shell');
    batches.forEach((batch, r) => assert(same(sorted(batch), range(n).filter((i) => d[h].get(i) === r)), 'a seal arrives at its distance'));
  });
  const size = n * T;
  const graph = range(size).map(() => []);
  for (const [a, b] of dependencies(g, T)) {
    const diff = (b % T) - (a % T);
    assert(diff > 0, 'an arrow raises the version');
    graph[a].push(b, diff);
    graph[b].push(a, diff);
  }
  const dist = d.map((row) => Int32Array.from(range(n), (i) => row.get(i)));
  const bits = past && past.map((p) => {
    const words = new Uint32Array((size + 31) >> 5);
    for (let i = 0, x = p; x > 0n; i++, x >>= 32n) words[i] = Number(x & 0xffffffffn);
    return words;
  });
  const totals = new Map();
  let min_gap = T * 100;

  const smaller = (i, u, j, v) => {
    if (u === v) return false;
    if (v <= 3) return i === j;
    if (u <= 3) {
      let low = dist[j][i];
      for (const s of g[i].slice(u - 1)) low = Math.min(low, dist[j][s]);
      return low <= v - 4;
    }
    return u + dist[i][j] <= v;
  };

  const best = new Int32Array(size);
  const found = new Int32Array(size);
  for (let a = 0; a < size; a++) {
    const i = Math.floor(a / T), u = a % T;
    best.fill(-1);
    best[a] = 0;
    found[0] = a;
    let count = 1;
    const todo = [a]; // entries time·size + event: ordered as the pairs (time, event)
    while (todo.length) {
      const top = heapPop(todo);
      const time = Math.floor(top / size), b = top % size;
      if (time !== best[b]) continue;
      const edges = graph[b];
      for (let e = 0; e < edges.length; e += 2) {
        const c = edges[e], w = edges[e + 1];
        if (best[c] < 0 || time + w < best[c]) {
          if (best[c] < 0) found[count++] = c;
          best[c] = time + w;
          heapPush(todo, best[c] * size + c);
        }
      }
    }
    assert(count === size, 'every event is reached');
    for (let x = 0; x < size; x++) {
      const b = found[x], span = best[b];
      const j = Math.floor(b / T), v = b % T;
      if (v < u || (v === u && j <= i)) continue;
      const delta = v - u;
      const ordered = smaller(i, u + 1, j, v + 1);
      if (bits) assert(ordered === Boolean((bits[b][a >> 5] >>> (a & 31)) & 1), 'the record formula agrees with the closure');
      let gap;
      if (ordered) {
        assert(span === delta, 'an ordered pair lies on a directed path');
        gap = delta * (T + 2) - span * (T + 1);
        totals.set('ordered', (totals.get('ordered') ?? 0) + 1);
      } else {
        assert(span >= delta + 2, 'an unrelated pair needs a step back');
        gap = span * (T + 1) - delta * (T + 2);
        totals.set('unrelated', (totals.get('unrelated') ?? 0) + 1);
      }
      assert(gap >= 1, 'a pair keeps off the cone');
      min_gap = Math.min(min_gap, gap);
      if (each) each(a, b, delta, span, ordered);
    }
  }
  assert(sum([...totals.values()]) === (size * (size - 1)) / 2, 'every pair is decided');
  return Object.fromEntries([['n', n], ['T', T], ['vertices', size], ['edges', sum(graph.map((x) => x.length / 2)) / 2], ...totals, ['denominator', T + 2], ['margin_numerator', min_gap]]);
}

// The address of every home of one face after L refinements: three times its centre in the
// triangular chart with corners (0, 0), (K, 0), (0, K), K = 2^L. Map from x·65536 + y to home.
const ADDRESS = 65536;
function addresses(L) {
  const K = 2 ** L;
  let faces = [[[0, 0], [K, 0], [0, K]]];
  const mid = (p, q) => [Math.floor((p[0] + q[0]) / 2), Math.floor((p[1] + q[1]) / 2)];
  for (let l = 0; l < L; l++) {
    const updated = [];
    for (const [a, b, c] of faces) {
      const x = mid(a, b), y = mid(b, c), z = mid(c, a);
      updated.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]);
    }
    faces = updated;
  }
  return new Map(faces.map((f, h) => [sum(f.map((p) => p[0])) * ADDRESS + sum(f.map((p) => p[1])), h]));
}

// The screen at any level as the law's Screen class holds it: the three corners of every
// home and the home across each side. Corners are numbered as there: the twelve first, then
// the midpoints of each refinement by the rank of (lower corner, higher corner).
const FACES = [
  [0, 1, 2], [0, 3, 1], [0, 2, 4], [0, 6, 3], [0, 4, 6],
  [1, 5, 2], [1, 3, 7], [1, 7, 5], [2, 8, 4], [2, 5, 8],
  [3, 6, 9], [3, 9, 7], [4, 10, 6], [4, 8, 10], [5, 7, 11],
  [5, 11, 8], [6, 10, 9], [7, 9, 11], [8, 11, 10], [9, 10, 11],
];
class Screen {
  constructor(level) {
    let homes = Uint32Array.from(FACES.flat());
    let corners = 12;
    for (let l = 0; l < level; l++) {
      const n = homes.length / 3;
      const code = new Float64Array(3 * n);
      for (let h = 0; h < n; h++) {
        for (let k = 0; k < 3; k++) {
          const p = homes[3 * h + k], q = homes[3 * h + ((k + 1) % 3)];
          code[3 * h + k] = Math.min(p, q) * corners + Math.max(p, q);
        }
      }
      const unique = Float64Array.from(new Set(code)).sort();
      const rank = new Map();
      unique.forEach((c, i) => rank.set(c, i));
      const children = new Uint32Array(12 * n);
      for (let h = 0; h < n; h++) {
        const a = homes[3 * h], b = homes[3 * h + 1], c = homes[3 * h + 2];
        const x = corners + rank.get(code[3 * h]), y = corners + rank.get(code[3 * h + 1]), z = corners + rank.get(code[3 * h + 2]);
        children.set([a, x, z, b, y, x, c, z, y, x, y, z], 12 * h);
      }
      homes = children;
      corners += unique.length;
    }
    const { n, across, back } = kernelScreen(false, level);
    assert(n === homes.length / 3, 'the kernel refines the same screen');
    // side k of h joins corners k and k + 1; the home across holds the same side reversed
    for (let h = 0; h < n; h++) {
      for (let k = 0; k < 3; k++) {
        const j = across[3 * h + k], m = back[3 * h + k];
        assert(homes[3 * j + m] === homes[3 * h + ((k + 1) % 3)] && homes[3 * j + ((m + 1) % 3)] === homes[3 * h + k], 'the home across shares the side');
      }
    }
    this.level = level;
    this.n_homes = n;
    this.n_corners = corners;
    this.n_sides = (3 * n) / 2;
    assert(this.n_corners - this.n_sides + this.n_homes === 2, 'a sphere');
    this.homes = homes; // homes[3 h + k]: corner k of home h
    this.across = across; // across[3 h + k]: the home across side k of h
  }
}

// One step of refinement after another: balls, their overlap and the diamond between two
// records on the screen of 20·4^L homes, counted by contacts.
function limit(L) {
  const s = new Screen(L);
  const K = 2 ** L;
  assert(s.n_homes === 20 * K * K, 'homes of the screen');
  const ix = addresses(L);
  const pairs = new Map();
  for (const [key, index] of ix) {
    const x = Math.floor(key / ADDRESS), y = key % ADDRESS;
    const r = x % 3;
    assert(y % 3 === r && (r === 1 || r === 2), 'an address is three times a centre');
    const a = Math.floor(x / 3), b = Math.floor(y / 3);
    const corners = new Set([(a + 1) * ADDRESS + b, a * ADDRESS + b + 1, (a + (r === 2 ? 1 : 0)) * ADDRESS + b + (r === 2 ? 1 : 0)]);
    for (let k = 0; k < 3; k++) {
      const v = s.homes[3 * index + k];
      pairs.set(v, new Set([...(pairs.get(v) ?? corners)].filter((c) => corners.has(c))));
    }
  }
  assert([...pairs.values()].every((set) => set.size), 'every corner has one place in the chart');

  const up = (i, j) => ix.get((3 * i + 1) * ADDRESS + 3 * j + 1);
  const explore = (origin, steps) => {
    const D = new Map([[origin, 0]]);
    const queue = [origin];
    for (let x = 0; x < queue.length; x++) {
      const i = queue[x];
      if (D.get(i) >= steps) continue;
      for (let k = 0; k < 3; k++) {
        const j = s.across[3 * i + k];
        if (!D.has(j)) {
          D.set(j, D.get(i) + 1);
          queue.push(j);
        }
      }
    }
    return D;
  };

  const k = Math.floor(K / 8);
  const r = 2 * k;
  const centre = up(2 * k, 2 * k);
  const [x, y, xy, xmy] = [[k, 0], [0, k], [k, k], [k, -k]].map(([i, j]) => up(2 * k + i, 2 * k + j));
  const D = explore(centre, 2 * r);
  assert(D.get(x) === r && D.get(y) === r && D.get(xy) === 2 * r && D.get(xmy) === r, 'the four chart steps');
  const disk = new Set([...D.keys()].filter((i) => D.get(i) <= r));
  const moved = explore(x, r);
  const seam = explore(up(2 * k, 0), r);
  assert([...seam.keys()].some((i) => i >= K * K), 'the third ball crosses a seam of the first face');
  assert(seam.size === disk.size && disk.size === moved.size && moved.size === 1 + (3 * r * (r + 1)) / 2, 'the size of a ball');
  const intersection = [...disk].filter((i) => moved.has(i)).length;
  const shells = new Map();
  for (const v of seam.values()) shells.set(v, (shells.get(v) ?? 0) + 1);
  assert(shells.size === r + 1 && shells.get(0) === 1 && range(1, r + 1).every((i) => shells.get(i) === 3 * i), 'three more homes per shell');
  const diamond = sum([...disk].map((i) => 2 * r + 1 - 2 * D.get(i)));
  assert(diamond === (2 * r + 1) * (1 + (r * (r + 1)) / 2), 'the size of a diamond');
  return {
    K,
    homes: s.n_homes,
    hops: r,
    ball: disk.size,
    seam: seam.size,
    intersection,
    variance: float(disk.size / s.n_homes),
    covariance: float(intersection / s.n_homes),
    diamond,
    size_ratio: float(diamond / (2 * r) ** 3),
    parallelogram_ratio: float((D.get(xy) ** 2 + D.get(xmy) ** 2) / (2 * (D.get(x) ** 2 + D.get(y) ** 2))),
  };
}

export const geometry = {
  Screen,
  dependencies,
  embedding,
  addresses,
  limit,
  // The command line of geometry.py on the archived books. The text of records/geometry.json
  // is dumps(record(cases), { indent: 2 }) + '\n'.
  record(cases) {
    const finite = [0, 2].map((i) => embedding(cases[i]));
    const limits = [];
    for (let level = 3; level < 8; level++) {
      const row = limit(level);
      assert(row.parallelogram_ratio.value === 5 / 4, 'the parallelogram ratio');
      assert(row.intersection === 2 * Math.floor(row.hops / 2) ** 2 + row.hops + 1, 'the overlap of two balls');
      limits.push(row);
    }
    return { orders: finite, limits };
  },
};

// --- fields/causal.py ----------------------------------------------------------------------------
// "Reconstruct a finite causal set and a curved 3+1 order witness from one Janus book."

const BIT = (a) => 1n << BigInt(a);
function bit_count(x) {
  let c = 0;
  for (; x > 0n; x >>= 32n) {
    let v = Number(x & 0xffffffffn);
    v -= (v >>> 1) & 0x55555555;
    v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
    c += (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
  }
  return c;
}

// Counts in an induced suborder, including the selected vertices themselves.
function counts(past, mask) {
  const n = bit_count(mask);
  let pairs = 0;
  past.forEach((p, a) => {
    if (mask & BIT(a)) pairs += bit_count(p & mask);
  });
  return { events: n, ordered: pairs, incomparable: (n * (n - 1)) / 2 - pairs };
}

// Use just one receiver's final seals in screen order and its hand reading. The result
// carries the closure as `past` (one bit mask per event), outside its listed values.
// `each(a, b, gap, span, ordered)` sees every pair of the order witness as it is decided.
function reconstruct(seals, receiver, version, { each = null } = {}) {
  const n = seals.length;
  if (![20, 80].includes(n) || !(Number.isInteger(receiver) && receiver >= 0 && receiver < n)) throw new ValueError('Expected a receiver on the 20- or 80-home Janus screen');
  for (const seal of seals) {
    if (!Array.isArray(seal) || seal.length !== 2) throw new ValueError('A seal is three pages and three receipts');
    const [own, inbox] = seal;
    if (own.length !== 3 || inbox.length !== 3 || inbox.some((p) => !(p.length >= 1 && p.length <= 3))) throw new ValueError('Incomplete seal or invalid prefix length');
    for (const [x, q, y, w] of own) {
      if (![-1, 1].includes(x) || ![-1, 1].includes(y) || w !== x * y || !(Number.isInteger(q) && q >= 0 && q < 12)) throw new ValueError('Invalid signed page');
    }
  }
  let g, d;
  try {
    g = decode(seals);
    d = distance(g);
  } catch (exc) {
    if (exc instanceof ValueError || exc instanceof AssertionError) throw new ValueError('Missing, inconsistent or ambiguous reciprocal receipts');
    throw exc;
  }
  const T = 4 + Math.max(...d[receiver].values());
  if (version !== T) throw new ValueError('Hand reading disagrees with the decoded final collection');
  const arrivals = d.map((row) => range(T - 3).map((r) => range(n).filter((i) => row.get(i) === r)));
  // Event identifier h*T + v - 1. Take the strict transitive closure using
  // the version as a topological rank, without the cone distance formula.
  const arcs = dependencies(g, T);
  const past = new Array(n * T).fill(0n);
  for (const [a, b] of [...arcs].sort((p, q) => (p[1] % T) - (q[1] % T))) {
    assert(a % T < b % T, 'an arrow raises the version');
    past[b] |= past[a] | BIT(a);
  }
  const all_events = BIT(n * T) - 1n;
  let common = all_events;
  for (let h = 0; h < n; h++) {
    const end = h * T + T - 1;
    common &= past[end] | BIT(end);
  }
  assert(common === range(n).reduce((s, h) => s + (15n << BigInt(h * T)), 0n), 'the common past is every reply and seal');
  const end = receiver * T + T - 1;
  const through_receiver = past[end] | BIT(end);
  const scopes = { common: counts(past, common), receiver: counts(past, through_receiver), reconstructed: counts(past, all_events) };
  const check = embedding({ seals, arrivals }, { past, each });
  assert(scopes.reconstructed.ordered === check.ordered, 'the closure and the witness count the same ordered pairs');
  assert(scopes.reconstructed.incomparable === check.unrelated, 'the closure and the witness count the same unrelated pairs');
  // A bad choice of cylinder lengths joins two independent replies.
  // R(i,1) -> seal(j) <- R(j,3), where j asks i the first question.
  const i = receiver, j = g[receiver][0];
  const a = i * T, b = j * T + 2, c = j * T + 3;
  const has = (x, y) => arcs.some((arc) => arc[0] === x && arc[1] === y);
  assert(has(a, c) && has(b, c) && !(past[b] & BIT(a)), 'two independent replies meet in one seal');
  const height = T + 2;
  const gap = (b % T) - (a % T);
  const span = (c % T) - (a % T) + ((c % T) - (b % T));
  // Original lengths forbid this link. At scale 1/3 even the path
  // including all three possible chamber crossings fits in the gap.
  assert(span * (height - 1) > gap * height, 'the witness keeps the two replies apart');
  assert(span * (2 * T * height) + 9 < gap * (6 * T * height), 'tubes a third as long join them');
  // One home step after scaling has distance at most height - 1/2.
  // A constant speed path of length sqrt(height**2 - 1) fits.
  assert((2 * height - 1) ** 2 < 4 * (height ** 2 - 1), 'a path of one hand step fits');
  const witness = {
    spatial_dimension: 3,
    time_coordinate: 'v',
    tube_length_per_version: [T + 1, T + 2],
    chamber_diameter_bound: [1, 2 * T * (T + 2)],
    graph_gap: [check.margin_numerator, T + 2],
    smooth_gap_lower_bound: [1, 2 * (T + 2)],
    clock_scale_in_hand_steps: T + 2,
    short_tube_control: { path: [a, c, b], scale: [1, 3], time_gap: gap },
  };
  const result = { scopes, witness, dependencies: arcs, order_sha256: sha256Text(dumps(arcs)), arrivals };
  Object.defineProperty(result, 'past', { value: past, enumerable: false });
  Object.defineProperty(result, 'contacts', { value: g, enumerable: false });
  return result;
}

// Only after reconstruction, compare against all actual local records.
function verify_collections(derived, seals, books, clocks) {
  const expected = derived.arrivals;
  if (expected.length !== books.length || books.length !== clocks.length) throw new ValueError('One history per home');
  expected.forEach((row, h) => {
    if (!same(clocks[h], range(1, row.length + 4))) throw new ValueError(`Clock mismatch at home ${h}`);
    if (row.length !== books[h].length) throw new ValueError(`Collection mismatch at home ${h}`);
    const seen = new Set();
    row.forEach((batch, r) => {
      for (const i of batch) seen.add(i);
      if (!sameSet(seen, new Set(books[h][r]))) throw new ValueError(`Collection mismatch at home ${h}, version ${4 + r}`);
    });
  });
}

// The reader on a settled run: only the receiver's final seals and its last version go in.
function replayRun(run, receiver, options = {}) {
  const n = run.n;
  const last = bookOf(run, receiver, -1);
  const seals = range(n).map((h) => last.get(h));
  const version = at(run.clocks[receiver], -1);
  const result = reconstruct(seals, receiver, version, options);
  verify_collections(result, seals, run.books, run.clocks);
  const data = { law: 'Janus v1', homes: n, seed: run.seed, schedule: run.order, receiver, last_version: version, seals, digest: run.digest, ...result };
  Object.defineProperty(data, 'past', { value: result.past, enumerable: false });
  Object.defineProperty(data, 'contacts', { value: result.contacts, enumerable: false });
  return data;
}

function replay(n, seed, receiver, order = 0) {
  if (![20, 80].includes(n) || !(receiver >= 0 && receiver < n) || ![0, 1, 2].includes(order)) throw new ValueError('Invalid Janus screen, home or schedule');
  const run = law.run(n === 80 ? 1 : 0, law.opening(n, seed), order);
  return replayRun({ ...run, seed }, receiver);
}

// What the command line of causal.py prints: the result without the book and the arrows.
function summary(data) {
  const out = {};
  for (const [k, v] of Object.entries(data)) if (!['seals', 'dependencies', 'arrivals'].includes(k)) out[k] = v;
  out.arcs = data.dependencies.length;
  return out;
}

export const causal = { counts, bit_count, reconstruct, verify_collections, replay, replayRun, summary };

// --- fields/pair.py ------------------------------------------------------------------------------
// "Two loop readings predicted from eight Janus v1 collections at local v6. The field sums
// the two signs in their requested directions. The detector uses the projected commands a, b
// and reads (a.a - b.b, 2 a.b). Interpolate commands before applying this quadratic. A
// winding counts a net index. It does not count individual zeros or establish particle
// identity."

const SEED = 1044;
const LOOPS = [[0, 1, 3, 4, 2], [0, 2, 8, 9, 5]];
const PATCH = sorted(new Set(LOOPS.flat()));

// The two signs of a set of pages, each summed on its requested port.
function commands(pages) {
  const a = new Array(12).fill(0), b = new Array(12).fill(0);
  for (const [x, q, y, w] of pages) {
    assert(x * y === w, 'the decision is the product of the two signs');
    a[q] += x;
    b[q] += y;
  }
  return [a, b];
}

// Exact sign of r + s sqrt(5) for integer coefficients.
function sign(value) {
  const r = BigInt(value[0]), s = BigInt(value[1]);
  const t = r * r > 5n * s * s ? r : s;
  return t > 0n ? 1 : t < 0n ? -1 : 0;
}

// Apply sqrt(5) times the Gram matrix of the twelve unit directions.
function project(v) {
  const d = OPP.map((j, i) => v[i] - v[j]);
  return NEAR.map((row, i) => [sum(row.filter((j) => j !== i).map((j) => d[j])), d[i]]);
}

// Symmetric bilinear form. On the diagonal this is the scaled detector. Returns the real and
// the imaginary part, each a pair of BigInt.
function polar(p, q) {
  const [a, b] = p;
  const x = project(q[0]), y = project(q[1]);
  let big = 0, wide = 0;
  for (let i = 0; i < 12; i++) {
    big = Math.max(big, Math.abs(a[i]), Math.abs(b[i]));
    wide = Math.max(wide, Math.abs(x[i][0]), Math.abs(x[i][1]), Math.abs(y[i][0]), Math.abs(y[i][1]));
  }
  if (24 * big * wide < 2 ** 52) {
    let r0 = 0, r1 = 0, i0 = 0, i1 = 0;
    for (let i = 0; i < 12; i++) {
      const u = a[i], v = b[i], e = x[i], f = y[i];
      r0 += u * e[0] - v * f[0];
      r1 += u * e[1] - v * f[1];
      i0 += u * f[0] + v * e[0];
      i1 += u * f[1] + v * e[1];
    }
    return [[BigInt(r0), BigInt(r1)], [BigInt(i0), BigInt(i1)]];
  }
  let r0 = 0n, r1 = 0n, i0 = 0n, i1 = 0n;
  for (let i = 0; i < 12; i++) {
    const u = BigInt(a[i]), v = BigInt(b[i]);
    const e0 = BigInt(x[i][0]), e1 = BigInt(x[i][1]), f0 = BigInt(y[i][0]), f1 = BigInt(y[i][1]);
    r0 += u * e0 - v * f0;
    r1 += u * e1 - v * f1;
    i0 += u * f0 + v * e0;
    i1 += u * f1 + v * e1;
  }
  return [[r0, r1], [i0, i1]];
}

// All quadratic images of convex mixtures are convex combinations
// of these polar values. A strict common sign keeps the hull off zero.
function separated(nodes) {
  const values = [];
  for (let i = 0; i < nodes.length; i++) for (let j = i; j < nodes.length; j++) values.push(polar(nodes[i], nodes[j]));
  for (const s of [-1, 1]) for (const k of [0, 1]) if (values.every((z) => sign(z[k]) === s)) return true;
  return false;
}

const plus = (p, q) => p.map((x, i) => x.map((a, j) => a + q[i][j]));

// Signed crossing of the positive ray, with a half-open endpoint rule.
function crossing(p, q, depth = 18) {
  if (separated([p, q])) {
    // Within one open half-plane, replacing the arc by its chord
    // preserves the degree. A vertical sign change fixes the x sign.
    const [x, y] = polar(p, p);
    const above = (sign(polar(q, q)[1]) > 0 ? 1 : 0) - (sign(y) > 0 ? 1 : 0);
    return sign(x) > 0 ? above : 0;
  }
  if (!depth) throw new ValueError('Unresolved arc at the detector origin');
  // Double the endpoints to clear the midpoint denominator.
  const m = plus(p, q);
  const first = crossing(plus(p, p), m, depth - 1);
  return first + crossing(m, plus(q, q), depth - 1);
}

const edges = (loop) => loop.map((i, x) => [i, loop[(x + 1) % loop.length]]);

// The net index of each of the two loops. `row` maps a home to its commands.
const indices = (row) => LOOPS.map((f) => sum(edges(f).map(([i, j]) => crossing(row.get(i), row.get(j)))));

// Certify every convex interpolation on a contact between v6 and v7.
function clear_hull(nodes, corners = null, depth = 22) {
  if (separated(nodes)) return true;
  if (!depth) return false;
  if (corners === null) corners = range(4).map((i) => range(4).map((j) => (i === j ? 1 : 0)));
  // Bisect a longest edge of the simplex of mixture coefficients.
  let i = 0, j = 0, longest = -1;
  for (let a = 0; a < 4; a++) {
    for (let b = a; b < 4; b++) {
      const length = sum(corners[a].map((x, k) => (x - corners[b][k]) ** 2));
      if (length > longest) [i, j, longest] = [a, b, length];
    }
  }
  for (const k of [i, j]) {
    const sub = nodes.map((p) => plus(p, p));
    sub[k] = plus(nodes[i], nodes[j]);
    const coords = corners.map((v) => v.map((x) => 2 * x));
    coords[k] = corners[i].map((x, t) => x + corners[j][t]);
    if (!clear_hull(sub, coords, depth - 1)) return false;
  }
  return true;
}

const pageKey = (page) => `page ${page.join(',')}`;

// Match receipts using only the eight receivers' v6 collections. `books` maps a receiver to
// its collection, a Map from author to seal.
function pool(books) {
  const seals = new Map();
  for (const h of PATCH) {
    for (const [i, seal] of books.get(h)) {
      if (!seals.has(i)) seals.set(i, seal);
      assert(same(seals.get(i), seal), 'one seal per author');
    }
  }
  // Two different first pages are absent from the complete seals.
  // With just two missing authors these pages name them unambiguously.
  const own = new Map([...seals].map(([i, [pages]]) => [i, pages]));
  const seen = new Set([...own.values()].map((pages) => pageKey(pages[0])));
  const graph = new Map();
  for (const [h, [pages, heard]] of seals) {
    const row = [];
    heard.forEach((prefix, k0) => {
      const k = k0 + 1;
      const t = prefix.length;
      let peer;
      if (seen.has(pageKey(prefix[0]))) {
        const found = [...seals].filter(([j, [other, box]]) => j !== h && same(other.slice(0, t), prefix) && same(at(box, t - 1), pages.slice(0, k))).map(([j]) => j);
        if (found.length !== 1) throw new ValueError('A receipt of the patch fits no single author');
        peer = found[0];
      } else {
        peer = pageKey(prefix[0]);
        const old = own.get(peer) ?? [];
        assert(same(old.slice(0, t), prefix.slice(0, old.length)), 'two receipts of one missing author agree');
        own.set(peer, prefix.length > old.length ? prefix : old);
      }
      row.push(peer);
    });
    assert(new Set(row).size === 3, 'three different contacts');
    graph.set(h, row);
  }
  assert(seals.size === 18 && own.size === 20, 'eighteen seals and two more authors');
  for (const loop of LOOPS) {
    for (const [i, j] of edges(loop)) {
      const k = loop[(loop.indexOf(j) + 1) % loop.length];
      assert(graph.get(j)[(graph.get(j).indexOf(i) + 1) % 3] === k, 'the loop turns one way around its corner');
    }
  }
  return [own, graph];
}

const comparePages = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3];

// Enumerate the finite legal next readings without later books or the seed.
function forecast(books) {
  const [own, graph] = pool(books);
  const lacking = [...own].filter(([, pages]) => pages.length < 3).map(([i]) => i);
  if (lacking.length !== 1) throw new ValueError('Expected one author with a missing page');
  const [missing] = lacking;
  const known = sum([...own.values()].map((pages) => pages.length));
  assert(known === 59, 'fifty-nine pages are known');
  // Each next ball adds the neighbours of the authors already present.
  const authors = new Map([...books].map(([h, book]) => [h, new Set([...book.keys(), ...[...book.keys()].flatMap((i) => graph.get(i))])]));
  const previous = at(own.get(missing), -1);
  const p = law.pole(previous[1], previous[3]);
  const alternatives = new Map();
  for (const q of law.ports) {
    for (const u of law.ports) {
      const [x, y] = law.reports(p, q, u);
      const page = [x, q, y, law.compare(x, y)];
      const key = page.join(',');
      alternatives.set(key, [page, (alternatives.get(key)?.[1] ?? 0) + 1]);
    }
  }
  const outcomes = new Map();
  for (const [last] of alternatives.values()) {
    const full = new Map(own);
    full.set(missing, [...own.get(missing), last]);
    const row = new Map(PATCH.map((h) => [h, commands([...authors.get(h)].flatMap((j) => full.get(j)))]));
    const answer = indices(row);
    outcomes.set(answer.join(','), answer);
  }
  if (outcomes.size !== 1) throw new ValueError('The legal last pages give different readings');
  const [answer] = outcomes.values();
  return {
    known_pages: known,
    missing_author_prefix: own.get(missing),
    question_pole_count: sum([...alternatives.values()].map(([, c]) => c)),
    possible_pages: [...alternatives.values()].sort((a, b) => comparePages(a[0], b[0]) || a[1] - b[1]),
    predicted_v7: answer,
  };
}

// The commands a home reads from the seals it holds at version v.
const held = (run, h, v) => commands(at(run.books[h], v - 4).flatMap((i) => run.seals[i][0]));

// measure(start, order): settle 20 homes on the opening `start`; the eight homes of the two
// loops forecast version 7 from their collections at version 6, then the readings follow.
function measure(start, order) {
  const run = law.run(0, start, order);
  const logs = run.books;
  assert(run.clocks.every((v) => same(v, range(1, 10))), 'every home ends at version 9');
  const books = new Map(PATCH.map((h) => [h, bookOf(run, h, 2)]));
  const prediction = forecast(books);
  const rows = new Map([6, 7, 8].map((v) => [v, new Map(PATCH.map((h) => [h, held(run, h, v)]))]));
  const measured = new Map([...rows].map(([v, row]) => [v, indices(row)]));
  assert(same(measured.get(7), prediction.predicted_v7), 'the forecast for version 7 holds');
  const final = bookOf(run, 19, -1);
  assert(same(final.get(19)[0].slice(0, 2), prediction.missing_author_prefix), 'the missing author is home 19');
  assert(prediction.possible_pages.some(([page]) => same(page, at(final.get(19)[0], -1))), 'its last page is one of the legal pages');
  const contacts = [...new Map(LOOPS.flatMap((f) => edges(f)).map((edge) => sorted(edge)).map((e) => [e.join(','), e])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const clear = contacts.filter(([i, j]) => clear_hull([rows.get(6).get(i), rows.get(6).get(j), rows.get(7).get(i), rows.get(7).get(j)]));
  logs.forEach((log, h) => {
    assert(sameBook(bookOf(run, h, -1), final), 'every home ends with the same book');
  });
  const result = {
    digest: run.digest,
    forecast: prediction,
    measured,
    certified_contacts_v6_v7: clear,
    seals: range(20).map((i) => final.get(i)),
    patch_collections: new Map(PATCH.map((h) => [h, [2, 3, 4].map((r) => sorted(logs[h][r]))])),
  };
  Object.defineProperty(result, 'run', { value: run, enumerable: false });
  Object.defineProperty(result, 'rows', { value: rows, enumerable: false });
  return result;
}

// The record of PAIR.md: seed 1044 on 20 homes, and the same opening with one pole of home 2
// (slot 3) turned to its opposite. The text of records/pair.json is dumps(certificate()) + '\n'.
function certificate(order = 0) {
  const start = law.opening(20, SEED);
  const original = measure(start, order);
  const changed = start.slice();
  const [p, slots] = changed[2];
  const [q, u] = slots[2];
  changed[2] = [p, [...slots.slice(0, 2), [q, law.opp[u]]]];
  const control_ = measure(changed, order);
  return {
    law: 'Janus v1',
    seed: SEED,
    homes: 20,
    loops: LOOPS,
    observers: PATCH,
    versions: [6, 7, 8],
    modular_step: 'pi / (6 log 3)',
    page: 'x,q,y,w',
    original,
    opposite_pole_author_2_slot_3: control_,
  };
}

export const pair = { SEED, LOOPS, PATCH, NEAR, OPP, commands, sign, project, polar, separated, plus, crossing, edges, indices, clear_hull, pool, forecast, held, measure, certificate };

// --- fields/cores.py -----------------------------------------------------------------------------
// "Count individual simple zeros on a Janus contour with affine command triangles."

const difference = (a, b) => a.map((u, i) => u.map((x, j) => x - b[i][j]));

// det(u,v) in the basis 1, sqrt(5).
function determinant(u, v) {
  const [[x, a], [y, b]] = u;
  const [[s, c], [t, d]] = v;
  return [x * t - y * s + 5n * (a * d - b * c), x * d + a * t - y * c - b * s];
}

// Positive and negative simple zeros. Fail closed on an unresolved leaf.
function triangle(p, q, r, depth = 14) {
  const nodes = [p, q, r];
  if (separated(nodes)) return [0, 0];
  if (nodes.some((v) => !polar(v, v).some((z) => sign(z)))) throw new ValueError('Detector zero at a subdivision vertex');
  // The derivative along direction d is twice the polar form with d.
  // Check the six quadratic Bernstein coefficients of the Jacobian.
  const du = difference(q, p), dv = difference(r, p);
  const u = nodes.map((v) => polar(v, du));
  const v = nodes.map((w) => polar(w, dv));
  const signs = new Set();
  for (let i = 0; i < 3; i++) {
    for (let j = i; j < 3; j++) {
      const [a, b] = determinant(u[i], v[j]);
      const [c, d] = determinant(u[j], v[i]);
      signs.add(sign([a + c, b + d]));
    }
  }
  if (signs.size === 1 && (signs.has(1) || signs.has(-1))) {
    const degree = crossing(p, q) + crossing(q, r) + crossing(r, p);
    assert(degree === 0 || signs.has(Math.sign(degree)), 'the degree has the sign of the Jacobian');
    return [Math.max(degree, 0), Math.max(-degree, 0)];
  }
  if (depth === 0) throw new ValueError('Unresolved Jacobian sign near a possible zero');
  // Clear the midpoint denominators by doubling every command.
  const x = plus(p, q), y = plus(q, r), z = plus(r, p);
  const children = [[plus(p, p), x, z], [x, plus(q, q), y], [z, y, plus(r, r)], [x, y, z]];
  const parts = children.map((child) => triangle(...child, depth - 1));
  return [sum(parts.map((c) => c[0])), sum(parts.map((c) => c[1]))];
}

// All signed counts over convex polygon triangulations with no new vertices: the pairs
// [positive, negative], sorted.
function possible_counts(points) {
  const memo = new Map();
  const split = (i, j) => {
    const key = `${i},${j}`;
    if (memo.has(key)) return memo.get(key);
    let totals;
    if (j === i + 1) totals = new Map([['0,0', [0, 0]]]);
    else {
      totals = new Map();
      for (let k = i + 1; k < j; k++) {
        const [a, b] = triangle(points[i], points[k], points[j]);
        for (const [left, right] of split(i, k).values()) {
          for (const [u, v] of split(k, j).values()) totals.set(`${a + left + u},${b + right + v}`, [a + left + u, b + right + v]);
        }
      }
    }
    memo.set(key, totals);
    return totals;
  };
  if (points.length < 3) throw new ValueError('A polygon needs at least three vertices');
  return [...split(0, points.length - 1).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

export const cores = { difference, determinant, triangle, possible_counts };

// --- fields/control.py ---------------------------------------------------------------------------
// "A failure of closure on four scalar histories. New controlled openings, same law."

function controlSample(flip) {
  const a = law.opening(80, 321);
  for (const h of [5, 6, 22]) {
    // All three homes are three contacts from 0. Their last peers
    // are four contacts away, so no changed prefix arrives early at 0.
    const high = (h === 6) === flip;
    a[h] = [0, [[0, 0], [1, 0], [0, high ? 0 : 8]]];
  }
  const run = law.run(1, a);
  const other = law.run(1, a, 1);
  assert(sameSet(new Set(other.pages.map(([key, page]) => `${key}:${page}`)), new Set(run.pages.map(([key, page]) => `${key}:${page}`))), 'the same pages in both schedules');
  assert(other.books.every((log, h) => log.length === run.books[h].length && log.every((book, r) => sameSet(new Set(book), new Set(run.books[h][r])))), 'the same collections in both schedules');
  const signs = (h) => {
    const path = [];
    let seen = new Set();
    for (const book of run.books[h].slice(0, 4)) {
      path.push(sum(book.filter((k) => !seen.has(k)).flatMap((k) => run.seals[k][0].map((row) => row[3]))));
      seen = new Set(book);
    }
    return path;
  };
  return [
    run.pages,
    range(3).map((r) => bookOf(run, 0, r)),
    {
      zero: signs(0).slice(0, 3),
      adjacent: new Map([4, 3, 8].map((h) => [h, signs(h).slice(0, 3)])),
      next_zero: signs(0)[3],
      digest: run.digest,
      visible_at_zero_v7: sorted(run.books[0][3].filter((i) => !run.books[0][2].includes(i))),
      last: at(run.clocks[0], -1),
    },
  ];
}

export const control = {
  sample: controlSample,
  // The command line of control.py. The text of records/control.json is
  // dumps(record(), { indent: 2 }) + '\n'.
  record() {
    const [p, a, x] = controlSample(false);
    const [q, b, y] = controlSample(true);
    const other = new Map(q.map(([key, page]) => [String(key), page]));
    const changed = p.filter(([key, page]) => !same(page, other.get(String(key)))).map(([key]) => key);
    assert(a.every((book, r) => sameBook(book, b[r])) && same(x.zero, y.zero) && same([...x.adjacent], [...y.adjacent]), 'the first three versions of home 0 and its neighbours are the same');
    assert(x.next_zero - y.next_zero === 2, 'the next reading differs by two');
    assert(same([...changed].sort((u, v) => u[0] - v[0] || u[1] - v[1]), [[5, 14], [6, 24], [22, 36]]), 'three pages changed');
    return { changed, before: x, after: y };
  },
};

// --- fields/stencil.py ---------------------------------------------------------------------------
// "Test the six-direction equation as integer equality for every source at once."

const V = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];

function* combinations(list, k, from = 0, chosen = []) {
  if (chosen.length === k) return void (yield chosen);
  for (let i = from; i < list.length; i++) yield* combinations(list, k, i + 1, [...chosen, list[i]]);
}

// The coefficients of the equation: [lag, dx, dy] -> coefficient, in the order first met.
function terms() {
  const table = new Map();
  for (let k = 0; k < 7; k++) {
    for (const group of combinations(V, k)) {
      const key = `${2 * k},${sum(group.map((g) => g[0]))},${sum(group.map((g) => g[1]))}`;
      table.set(key, (table.get(key) ?? 0) + (-1) ** k);
    }
  }
  return new Map([...table].filter(([, v]) => v));
}

function stencilCheck(say = () => {}) {
  const s = new Screen(5);
  const home = addresses(5);
  const mask = (origin, r) => {
    const marked = new Set([origin]);
    let work = [origin];
    for (let step = 0; step < r; step++) {
      const next = new Set();
      for (const i of work) for (let k = 0; k < 3; k++) if (!marked.has(s.across[3 * i + k])) next.add(s.across[3 * i + k]);
      work = [...next];
      for (const i of work) marked.add(i);
    }
    assert(Math.max(...marked) < 1024, 'the marks stay on the first face');
    return marked;
  };
  const forecasts = [];
  const table = terms();
  for (const parity of [1, 2]) {
    const a = 30 + parity;
    for (let r = 12; r < 18; r++) {
      const residual = new Map();
      for (const [key, coeff] of table) {
        const [lag, dx, dy] = key.split(',').map(Number);
        const centre = home.get((a + 3 * dx) * ADDRESS + a + 3 * dy);
        for (const mark of mask(centre, r - lag)) residual.set(mark, (residual.get(mark) ?? 0) + coeff);
      }
      assert(![...residual.values()].some((v) => v), 'every coefficient cancels');
      const n = mask(home.get(a * ADDRESS + a), r).size;
      assert(n === residual.size && n === 1 + (3 * r * (r + 1)) / 2, 'the marks of a ball');
      forecasts.push([parity, r, n]);
    }
  }
  assert(table.size === 53, 'fifty-three terms');
  say(`Total inputs per prediction: ${table.size - 1}`);
  say(`All coefficients cancel (orientation, radius, marks): ${JSON.stringify(forecasts).replace(/,/g, ', ')}`);
  return { terms: [...table].map(([key, v]) => [...key.split(',').map(Number), v]), checks: forecasts };
}

// The text of records/stencil.json is dumps(check(), { indent: 2 }) + '\n'.
export const stencil = { V, terms, check: stencilCheck };

// --- hierarchy/causal_reader.py, verify.py, pasts.py ----------------------------------------------
// "Recursive comparison of delivered Janus signs." A reply carries its two signs as a word of
// two bits; a seal or a collection carries the empty word. For a word and each nonempty set S
// of its positions the reader asks whether the word is nonzero with every set bit inside S,
// and keeps the parity of the count of yes over the event's causal past, the event included.
// Two bits give 3 answers, those give 7, those give 127. Words are BigInt from the first step on.

const bitLength = (x) => {
  if (x === 0n) return 0;
  const hex = x.toString(16);
  return 4 * (hex.length - 1) + (32 - Math.clz32(parseInt(hex[0], 16)));
};

// Rank over the field of two elements.
function hRank(rows) {
  const pivots = new Map();
  for (let x of rows) {
    x = BigInt(x);
    while (x) {
      const p = bitLength(x), q = pivots.get(p);
      if (q === undefined) {
        pivots.set(p, x);
        break;
      }
      x ^= q;
    }
  }
  return pivots.size;
}

// The set bits of a mask, lowest first.
function ones(mask) {
  const out = [];
  let base = 0;
  for (let x = BigInt(mask); x > 0n; x >>= 32n, base += 32) {
    let w = Number(x & 0xffffffffn);
    while (w) {
      const b = w & -w;
      out.push(base + 31 - Math.clz32(b));
      w ^= b;
    }
  }
  return out;
}

// For S = 1, ..., 2**bits - 1 set bit S - 1 iff word is nonzero and supported in S.
const insideCache = new Map();
function inside(word, bits) {
  assert(Number.isInteger(word) && word >= 0 && word < 1 << bits && bits <= 7, 'a word of at most seven bits');
  const key = word * 8 + bits;
  let value = insideCache.get(key);
  if (value === undefined) {
    value = 0n;
    if (word) for (let set = 1; set < 1 << bits; set++) if ((word & set) === word) value |= 1n << BigInt(set - 1);
    insideCache.set(key, value);
  }
  return value;
}

function lift(words, past, bits) {
  let tests;
  if (bits <= 7) tests = words.map((w) => inside(Number(w), bits));
  else {
    // Exact rank and equality representation on observed types only.
    // Never represents all predicates on an unobserved alphabet.
    const kinds = [...new Set(words.map((w) => BigInt(w)))].filter((w) => w !== 0n).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const index = new Map(kinds.map((w, i) => [w, 1n << BigInt(i)]));
    tests = words.map((w) => index.get(BigInt(w)) ?? 0n);
  }
  return past.map((ids) => {
    let x = 0n;
    for (const i of ids) x ^= tests[i];
    return x;
  });
}

const kindsOf = (v) => new Set(v.map((x) => BigInt(x)).filter((x) => x !== 0n)).size;

function hSummary(rows, domains) {
  const out = {};
  for (const [domain, ids] of Object.entries(domains)) {
    const vs = rows.map((r) => ids.map((i) => r[i]));
    const ranks = vs.map(hRank), types = vs.map(kindsOf);
    if (domain !== 'ticks') assert(same(ranks.slice(1), types.slice(0, -1)), 'the rank of a step is the count of words of the step before');
    out[domain] = { events: ids.length, ranks, nonzero_types: types };
  }
  return out;
}

function sequence(words, past) {
  const rs = [words];
  for (const n of [2, 3, 7, 127]) rs.push(lift(at(rs, -1), past, n));
  return rs;
}

function initial(seals, T, base = 0, decision = false) {
  const words = new Array(seals.length * T).fill(0);
  seals.forEach(([own], h) => own.forEach(([x, , y, w], k) => {
    assert(x * y === w, 'the decision is the product of the two signs');
    words[h * T + k] = decision ? (w < 0 ? 1 : 0) : (((x < 0 ? 1 : 0) << 1) | (y < 0 ? 1 : 0)) ^ base;
  }));
  return words;
}

function closure(arcs, T, n) {
  const masks = range(T * n).map((i) => BIT(i));
  for (const [i, j] of [...arcs].sort((a, b) => (a[1] % T) - (b[1] % T))) {
    assert(i % T < j % T, 'an arrow raises the version');
    masks[j] |= masks[i];
  }
  return masks;
}

// Independent check using only actually delivered complete seals and prefixes.
function record_audit(seals, arrivals, g, words, past, T) {
  arrivals.forEach((batches, h) => {
    const pages = new Map();
    batches.forEach((batch, r) => {
      for (const i of batch) {
        const [own, inbox] = seals[i];
        assert(g[i].length === inbox.length, 'one prefix per contact');
        for (const [origin, records] of [[i, own], ...g[i].map((o, k) => [o, inbox[k]])]) {
          records.forEach((page, k) => {
            const a = origin * T + k;
            if (!pages.has(a)) pages.set(a, page);
            assert(same(pages.get(a), page), 'one page per reply');
          });
        }
      }
      const ids = sorted([...pages.keys()]);
      assert(same(ids, past[h * T + 3 + r].filter((a) => a % T < 3)), 'the replies before a record are the pages delivered to it');
      assert(ids.every((a) => words[a] === 2 * (pages.get(a)[0] < 0 ? 1 : 0) + (pages.get(a)[2] < 0 ? 1 : 0)), 'the words are the delivered signs');
    });
  });
}

function grouped(seals, arrivals, h) {
  const codes = seals.map(([own]) => {
    let code = 0;
    for (const [x, , y] of own) {
      const t = 2 * (x < 0 ? 1 : 0) + (y < 0 ? 1 : 0);
      if (t) code ^= 1 << (t - 1);
    }
    return code;
  });
  const histories = arrivals.map((batches) => {
    let value = 0;
    return batches.map((batch) => {
      for (const i of batch) if (codes[i]) value ^= 1 << (codes[i] - 1);
      return value;
    });
  });
  return { total_types: new Set(histories.flat()).size, receiver: histories[h], rank: hRank(histories[h]), full_homes: histories.filter((r) => hRank(r) === 7).length };
}

function first_rank(v, goal) {
  for (let i = 1; i <= v.length; i++) if (hRank(v.slice(0, i)) >= goal) return i;
  return null;
}

// analyze(seals, arrival, T, h): the ranks and words of the record of causal_reader.py, from
// the seals home h holds at its last version T and the deliveries decoded from them.
function analyze(seals, arrival, T, h) {
  const n = seals.length;
  const g = decode(seals);
  const masks = closure(dependencies(g, T), T, n);
  const past = masks.map(ones);
  const finals = range(n).map((a) => masks[a * T + T - 1]);
  const common = finals.reduce((a, b) => a & b);
  const domains = { ticks: range(T).map((k) => h * T + k), past: past[(h + 1) * T - 1], common: ones(common), full: range(n * T) };
  const words = initial(seals, T);
  record_audit(seals, arrival, g, words, past, T);
  const rows = sequence(words, past);
  const stats = hSummary(rows, domains);
  const own = rows.slice(0, 3).map((r) => domains.ticks.map((i) => Number(r[i])));
  // Every linear question on the seven recorded coordinates, evaluated over the home history.
  const parity = (x) => { let c = 0; for (; x; x &= x - 1) c ^= 1; return c; };
  const traces = range(128).map((m) => own[2].reduce((s, w, i) => s + parity(w & m) * 2 ** i, 0));
  assert(new Set(traces).size === 1 << stats.ticks.ranks[2], 'the traces count the rank of the own words');
  const full_at = range(n).map((a) => first_rank(rows[2].slice(a * T, (a + 1) * T), 7));
  const full_homes = range(n).filter((a) => full_at[a] !== null);
  const observed = (mask) => kindsOf(ones(mask).map((a) => rows[2][a]));
  const scores = finals.map(observed);
  const pooled = range(n).filter((i) => i !== h && observed(finals[i] | finals[h]) === 127);
  const controls = {};
  for (const [key, other] of [['decision', initial(seals, T, 0, true)], ...[1, 2, 3].map((b) => [`base${b}`, initial(seals, T, b)])]) {
    const sr = hSummary(sequence(other, past), domains);
    controls[key] = Object.fromEntries(Object.entries(sr).map(([k, v]) => [k, v.ranks]));
  }
  controls.erase_order = hSummary(sequence(words, range(n * T).map((i) => [i])), domains).full.ranks;
  return {
    scopes: stats,
    receiver_words: own,
    distinct_nonzero_traces: new Set(traces.filter((x) => x !== 0)).size,
    rank7_at: full_at[h],
    rank7_homes: full_homes.length,
    best_past: Math.max(...scores),
    full_pasts: scores.filter((x) => x === 127).length,
    pooled_with: pooled,
    controls,
    grouped: grouped(seals, arrival, h),
  };
}

// run(n, seed): one row of records/hierarchy/results.json, for the last home in schedule 2.
// The kernel settles the screen; the stored books of the law are not read. Beyond the law's
// command, { observer } reads the last record of another home and { prepare } settles a
// prepared tape; the row then names the prepared homes.
function hierarchyRun(n, seed, { observer = null, prepare = null } = {}) {
  if (![20, 80].includes(n)) throw new ValueError('Expected the 20- or 80-home Janus screen');
  const h = observer ?? n - 1;
  if (!(Number.isInteger(h) && h >= 0 && h < n)) throw new ValueError('Invalid Janus home');
  const level = n === 80 ? 1 : 0;
  const settled = prepare ? law.replay(settle(level, seed, { prepare }), 2) : law.run(level, law.opening(n, seed), 2);
  const data = replayRun({ ...settled, seed }, h);
  const T = data.last_version;
  assert(settled.clocks.every((clock) => at(clock, -1) === T), 'every home stops at the same version');
  const arrivals = settled.books.map((history) => {
    const seen = new Set();
    return history.map((book) => {
      const row = sorted(book.filter((i) => !seen.has(i)));
      for (const i of book) seen.add(i);
      return row;
    });
  });
  assert(same(data.arrivals, arrivals), 'the decoded deliveries are the deliveries of the run');
  const result = analyze(data.seals, data.arrivals, T, h);
  assert(result.scopes.past.events === data.scopes.receiver.events, 'one past, two readers');
  return { n, seed, receiver: h, version: T, schedule: 2, digest: settled.digest, ...(prepare ? { prepared: settled.prepared } : {}), ...result };
}

// verify.events: inclusive predecessors by journal contents, independently of the closure.
function hEvents(seals, arrivals) {
  const graph = decode(seals), n = seals.length, versions = arrivals[0].length + 3;
  const past = new Array(n * versions).fill(0n), signs = new Array(n * versions).fill(0);
  seals.forEach(([own], h) => {
    own.forEach(([x, , y, w], k) => {
      assert(w === x * y, 'the decision is the product of the two signs');
      const a = h * versions + k;
      signs[a] = (x < 0 ? 2 : 0) + (y < 0 ? 1 : 0);
      past[a] = ((2n << BigInt(k)) - 1n) << BigInt(h * versions);
    });
    arrivals[h].forEach((batches, radius) => {
      const a = h * versions + 3 + radius;
      arrivals[h].slice(0, radius + 1).forEach((batch, earlier) => {
        for (const i of batch) {
          // Each seal and its already completed growth steps.
          past[a] |= ((1n << BigInt(4 + radius - earlier)) - 1n) << BigInt(i * versions);
          assert(graph[i].length === seals[i][1].length, 'one prefix per contact');
          graph[i].forEach((origin, k) => {
            const prefix = seals[i][1][k];
            assert(same(seals[origin][0].slice(0, prefix.length), prefix), 'a receipt is a prefix of its author');
            past[a] |= ((1n << BigInt(prefix.length)) - 1n) << BigInt(origin * versions);
          });
        }
      });
      assert((past[a] >> BigInt(a)) & 1n, 'a record is in its own past');
    });
  });
  return [versions, signs, past];
}

// verify.histograms: the exact-type basis. Every nonzero input gets one indicator, in the order
// of first occurrence; bit j of a result is the parity of the count of type j in the past.
// The law takes the parity of a masked bit count; adding up the indicators over the past is
// the same number.
function histograms(values, pasts) {
  const kind = new Map();
  for (const x of values) {
    const key = BigInt(x);
    if (key !== 0n && !kind.has(key)) kind.set(key, 1n << BigInt(kind.size));
  }
  const tests = values.map((x) => kind.get(BigInt(x)) ?? 0n);
  return pasts.map((ids) => {
    let x = 0n;
    for (const i of ids) x ^= tests[i];
    return x;
  });
}

// pasts.compare: the 127 words on single causal pasts, in descending ready order 1.
function comparePasts() {
  const settled = law.run(1, law.opening(80, 321), 1);
  const T = at(settled.clocks[8], -1);
  assert(T === 15, 'the last version of home 8');
  const book = bookOf(settled, 8, -1);
  const seals = range(80).map((i) => book.get(i));
  // Infer which reports could be known from this one book, then check them.
  const distances = distance(decode(seals));
  const arrivals = distances.map((d) => range(T - 3).map((r) => range(80).filter((i) => d.get(i) === r)));
  arrivals.forEach((batches, h) => batches.forEach((group, r) => {
    const prior = new Set(r ? settled.books[h][r - 1] : []);
    assert(same(sorted(group), sorted(settled.books[h][r].filter((i) => !prior.has(i)))), 'the inferred deliveries are the deliveries of the run');
    assert(group.every((i) => same(bookOf(settled, h, r).get(i), seals[i])), 'every holder holds the same seal');
  }));
  const [, w, masks] = hEvents(seals, arrivals);
  const pasts = masks.map(ones);
  const y = histograms(histograms(w, pasts), pasts);
  const full = range(80).filter((h) => kindsOf(pasts[h * T + T - 1].map((a) => y[a])) === 127);
  assert(full.includes(8) && !full.includes(79), 'home 8 sees every word, home 79 does not');
  const cases = [];
  for (const h of [8, 79]) {
    // Restrict first, then compute. No events outside this ancestor set enter the reader.
    const ids = pasts[(h + 1) * T - 1];
    const where = new Map(ids.map((a, i) => [a, i]));
    const past = ids.map((a) => pasts[a].map((b) => where.get(b)));
    let rows = ids.map((i) => w[i]);
    for (const n of [2, 3]) rows = lift(rows, past, n);
    const seen = new Set(rows.map(Number));
    const missing = range(127).map((i) => i + 1).filter((i) => !seen.has(i));
    const r = hRank(lift(rows, past, 7));
    assert(r === 127 - missing.length && r === kindsOf(ids.map((a) => y[a])), 'the rank of the third step is the count of words of the second');
    cases.push({ home: h, events: ids.length, missing_R2: missing, rank_R3: r });
  }
  return { seed: 321, homes: 80, order: 1, digest: settled.digest, version: T, complete_pasts: full, checks: cases };
}

export const hierarchy = { rank: hRank, ones, inside, lift, summary: hSummary, sequence, initial, closure, record_audit, grouped, first_rank, analyze, run: hierarchyRun,
  events: hEvents, histograms, compare: comparePasts };

// --- hierarchy/triple.py ---------------------------------------------------------------------------
// "Full Janus settlements. Count tapes and exact masses separately."
//
// On 20 homes with seed 321 the experimenter gives home 0 the opening direction 0 and three
// requests: 1, 0, 1 in the arm `oblique`, 0, 0, 0 in the arm `aligned`. Its three private poles
// are set to each of the 12³ triples. Every other input stays as the seed draws it. Each
// preparation is settled, and home 19 reads the three pages of home 0 from the seal in its
// last book, at its version 9. A tape is one pole triple. Its mass is the product of the law's
// three pole weights, kept as the coefficients [a, b] of (a + b·√5)/40³.
//
// A pair of signs (x, y) has the type 2·[x < 0] + [y < 0]. `distinct` is 1 where the three
// types of a tape are all different, `net` is the XOR of the three types.
export const triple = (() => {
  const DEN = 40 ** 3;
  const REQUESTS = { oblique: [1, 0, 1], aligned: [0, 0, 0] };
  const ARMS = Object.keys(REQUESTS);
  const requestsOf = (arm) => {
    // Python looks the arm up in a table and raises KeyError, which has no text of the law.
    if (!ARMS.includes(arm)) throw new ValueError('Expected the arm oblique or aligned');
    return REQUESTS[arm];
  };
  const bits = (x) => {
    let n = 0;
    for (; x; x &= x - 1) n++;
    return n;
  };
  // The pole triples in the order of itertools.product(range(12), repeat=3): the last varies
  // fastest. `place` is the position of a triple in that order.
  const settings = () => range(12 ** 3).map((i) => [Math.floor(i / 144), Math.floor(i / 12) % 12, i % 12]);
  const place = ([u, v, z]) => 144 * u + 12 * v + z;

  // weight(offers): the product of the law's weights of three [request, pole].
  function weight(offers) {
    let a = 1, b = 0;
    for (const [q, u] of offers) {
      const [c, d] = law.weight(q, u);
      [a, b] = [a * c + 5 * b * d, a * d + b * c];
    }
    return [a + 0, b + 0];
  }
  // The private input of every home in one preparation.
  function start(arm, poles, seeded = law.opening(20, 321)) {
    const q = requestsOf(arm);
    return [[0, q.map((request, k) => [request, poles[k]])], ...seeded.slice(1)];
  }

  // experiment(arm): the 1,728 settlements of one arm. With `direct`, beyond the law's file,
  // no screen is settled: the three pages of home 0 follow from its own input (law.replies).
  // `each(poles, run, opening)` is called with every settled screen and its input.
  function experiment(arm, { direct = false, each = null } = {}) {
    const q = requestsOf(arm);
    const seeded = law.opening(20, 321);
    const table = new Map(), counts = new Map(), joint = new Map(), totals = new Map();
    const add = (map, key, v) => map.set(key, (map.get(key) ?? 0) + v);
    const moments = range(8).map(() => [0, 0]);
    const all = settings();
    for (const poles of all) {
      const opening = start(arm, poles, seeded), offers = opening[0][1];
      let own;
      if (direct) own = law.replies(opening[0]);
      else {
        const run = law.run(0, opening, 2);
        assert(at(run.clocks[19], -1) === 9 && at(run.books[19], -1).length === 20, 'home 19 ends at its version 9 with 20 seals');
        const seal = bookOf(run, 19, -1).get(0);
        assert(run.books.every((_, h) => same(bookOf(run, h, -1).get(0), seal)), 'every last book holds the same seal of home 0');
        own = seal[0];
        if (each) each(poles, run, opening);
      }
      assert(same(own.map((r) => r[1]), q) && own.every(([x, , y, w]) => x * y === w), 'the three requests, and the third sign of a page is the product of its two signs');
      const types = own.map(([x, , y]) => 2 * Number(x < 0) + Number(y < 0));
      const net = types[0] ^ types[1] ^ types[2];
      const distinct = Number(new Set(types).size === 3);
      const w = own.map((row) => (row[3] > 0 ? '+' : '-')).join('');
      let value = 0, h = 0;
      for (const t of types) {
        value ^= sum(range(1, 4).filter((s) => t && (t & s) === t).map((s) => 1 << (s - 1)));
        if (t) h ^= 1 << (t - 1);
      }
      const [a, b] = weight(offers);
      moments.forEach((coeffs, mask) => {
        const sign = 1 - 2 * (bits(mask & h) % 2);
        coeffs[0] += sign * a;
        coeffs[1] += sign * b;
      });
      const key = `${w}/${net}`;
      add(counts, distinct, 1);
      if (!joint.has(key)) joint.set(key, new Map());
      for (const [c, v] of [['a', a], ['b', b]]) {
        add(joint.get(key), c + distinct, v);
        add(totals, c + distinct, v);
      }
      table.set(place(poles), [types, w, net, distinct, value, a, b]);
    }
    let paired = 0, example = null;
    for (const [index, [types, w, z, d, value, a, b]] of table) {
      const poles = all[index];
      if (new Set(w).size === 1) {
        assert(!d, 'a constant verdict word has no three different pairs');
        continue;
      }
      const majority = [...w].filter((c) => c === '+').length === 2 ? '+' : '-';
      const pair = [w.indexOf(majority), w.indexOf(majority === '-' ? '+' : '-')];
      const other = poles.map((u, i) => (pair.includes(i) ? law.opp[u] : u));
      const [t2, w2, z2, d2, v2, a2, b2] = table.get(place(other));
      assert(w2 === w && z2 === z && d2 === 1 - d && a2 === a && b2 === b, 'two reversed poles keep the verdicts, the net type and the mass, and turn the mark');
      assert((v2 ^ value) === 7, 'the two summaries are complements');
      assert(types.every((t, i) => t2[i] === (t ^ (pair.includes(i) ? 3 : 0))), 'a reversed pole flips both signs of its page');
      paired++;
      if (example === null && !d) example = { poles: [poles, other], types: [types, t2], verdicts: w, net: z, summary: [value, v2], exact_mass_each: [a, b, DEN] };
    }
    const total = (name) => totals.get(name) ?? 0;
    assert(total('a0') + total('a1') === DEN && total('b0') + total('b1') === 0, 'the masses add up to one');
    assert(same([total('a1'), total('b1')], arm === 'oblique' ? [22400, -3200] : [0, 0]), 'the mass of three different pairs');
    for (const [key, c] of joint) {
      if (new Set(key.slice(0, 3)).size > 1) assert((c.get('a1') ?? 0) === (c.get('a0') ?? 0) && (c.get('b1') ?? 0) === (c.get('b0') ?? 0), 'at a mixed verdict word the mark is fair');
    }
    const relation = new Map([...table.values()].map((r) => [`${r[2]} ${r[3]} ${r[4]}`, [r[2], r[3], r[4]]]));
    assert(relation.size === new Set([...relation.values()].map((r) => r[2])).size && relation.size === new Set([...relation.values()].map((r) => `${r[0]} ${r[1]}`)).size,
      'the summary and the pair of net type and mark determine each other');
    return {
      seed: 321,
      screen: 20,
      author: 0,
      receiver: 19,
      version: 9,
      opening: 0,
      requests: q.slice(),
      runs: table.size,
      tapes_by_distinct: counts,
      paired_tapes: paired,
      different_journals: new Set([...table.values()].map((r) => r[0].join(' '))).size,
      net_distinct_summary: [...relation.values()].sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]),
      example,
      histogram_moments: moments,
      mass_format: '(a + b sqrt(5))/64000, suffix 1 means three distinct',
      total: totals,
      by_verdict_and_net: joint,
    };
  }

  // The text of records/hierarchy/oblique.json and aligned.json is text(experiment(arm)).
  const text = (value) => dumps(sortedKeys(value), { indent: 2 }) + '\n';

  return { DEN, REQUESTS, ARMS, settings, place, weight, start, experiment, text };
})();

// --- hierarchy/angles.py ---------------------------------------------------------------------------
// "Can a single relabeling-invariant bit on three delivered reports resolve the port Gram matrix?"
//
// On 20 homes with the openings of seed 321 the experimenter gives every home the three
// requests a, a, b of one ordered pair of questions, and all homes the same pole triple, each
// of the 12³ in turn. The 36 ordered pairs of the six questions 0, 1, 4, 5, 8, 9 and four
// pairs of opposite questions make two blocks of 20 homes. Each preparation is settled. The
// reader takes the two question labels of every author and one mark from the last book of home
// 19: 1 where the author's three pairs of signs (x, y) are all different. A row of the record
// is one ordered pair: the tapes with the mark, their mass [u, v] for (u + v·√5)/40³ under the
// law's pole weights, and the reading 1 − 4·mass with the same denominator.
export const angles = (() => {
  const AXES = [0, 1, 4, 5, 8, 9];
  const EXTRA = [[0, 3], [1, 2], [4, 7], [5, 6]];
  const { DEN, weight } = triple;
  const key = (a, b) => 12 * a + b;
  const pairsOf = (block) => {
    if (block !== 0 && block !== 1) throw new ValueError('Expected block 0 or 1');
    return [...AXES.flatMap((a) => AXES.map((b) => [a, b])), ...EXTRA].slice(20 * block, 20 * (block + 1));
  };

  // read(seals): per seal the two questions of its author and the mark.
  function read(seals) {
    // No geometry, pole, verdict or opening here.
    return seals.map(([own]) => {
      assert(own.length === 3, 'three pages of an author');
      const [a, c, b] = own.map((r) => r[1]);
      assert(a === c, 'the first two questions of an author are the same');
      return [a, b, Number(new Set(own.map(([x, , y]) => `${x} ${y}`)).size === 3)];
    });
  }
  // The private input of every home in one preparation of a block.
  function start(block, poles, initial = law.opening(20, 321)) {
    return pairsOf(block).map(([a, b], i) => [initial[i][0], [[a, poles[0]], [a, poles[1]], [b, poles[2]]]]);
  }

  // experiment(block): the 1,728 settlements of one block, and the rows the law's file writes
  // to records/hierarchy/angles<block>.json. With `direct`, beyond the law's file, no screen is
  // settled: the pages of every home follow from its own input (law.replies).
  // `each(poles, run, start)` is called with every settled screen and its input.
  function experiment(block, { direct = false, each = null } = {}) {
    const pairs = pairsOf(block);
    const initial = law.opening(20, 321);
    const hist = new Map();
    for (const poles of triple.settings()) {
      const begin = start(block, poles, initial);
      let seals;
      if (direct) seals = begin.map((input) => [law.replies(input), null]);
      else {
        const run = law.run(0, begin, 2);
        const book = bookOf(run, 19, -1);
        assert(at(run.clocks[19], -1) === 9 && run.books.every((_, h) => sameBook(bookOf(run, h, -1), book)), 'home 19 ends at its version 9, and every last book holds the same seals');
        seals = range(20).map((h) => book.get(h));
        assert(seals.every((seal) => seal !== undefined), 'the last book of home 19 holds the seal of every home');
        if (each) each(poles, run, begin);
      }
      read(seals).forEach(([a, b, d], i) => {
        assert(a === pairs[i][0] && b === pairs[i][1], 'the questions of a home are those of its pair');
        const [u, v] = weight(begin[i][1]);
        if (!hist.has(key(a, b))) hist.set(key(a, b), [a, b, [0, 0, 0, 0, 0]]);
        const entry = hist.get(key(a, b))[2];
        [d, d * u, d * v, u, v].forEach((k, j) => {
          entry[j] += k;
        });
      });
    }
    const out = [];
    for (const [a, b, [count, u, v, total, root]] of hist.values()) {
      assert(total === DEN && root === 0, 'the masses of a pair add up to one');
      out.push({ a, b, distinct_tapes: count, mass: [u, v], reading: [DEN - 4 * u, -4 * v + 0] });
    }
    return out;
  }

  const gram = (rows) => new Map(rows.map((r) => [key(r.a, r.b), r.reading]));
  const unweighted = (rows) => new Map(rows.map((r) => [key(r.a, r.b), [1728 - 4 * r.distinct_tapes, 0]]));
  // certificate(g, den): the table g over the six questions, with the denominator den, is
  // symmetric with unit diagonal; the answer is whether its square is twice the table.
  function certificate(g, den) {
    for (const a of AXES) {
      for (const b of AXES) {
        assert(same(g.get(key(a, b)), g.get(key(b, a))), 'the table is symmetric');
        if (a === b) assert(same(g.get(key(a, b)), [den, 0]), 'the diagonal of the table is one');
        const products = AXES.map((i) => times(g.get(key(a, i)), g.get(key(i, b))));
        if (!same(plusPairs(...products), g.get(key(a, b)).map((x) => 2 * den * x))) return false;
      }
    }
    return true;
  }
  // check(rows): the checks of angles.py on the 40 rows of the two blocks, which the law's file
  // reads from its two records. Returns the two lines the law's command prints.
  function check(rows) {
    assert(rows.length === 40, 'forty rows');
    const g = gram(rows), u = unweighted(rows);
    assert(certificate(g, DEN) && !certificate(u, 1728), 'the square of the table is twice the table at the exact weights, and not for equal tape counts');
    // Chart check only after extracting both tables.
    for (const { a, b } of rows) {
      const s = law.side(a, b);
      const parallel = a === b || EXTRA.some(([x, y]) => x === a && y === b);
      assert(same(g.get(key(a, b)), parallel ? [DEN * s, 0] : [0, (DEN / 5) * s]), 'the reading is the cosine of the chart');
      assert(same(u.get(key(a, b)), [s * (parallel ? 1728 : 576), 0]), 'the equal tape counts of the chart');
    }
    return [
      '36 ordered pairs and 4 antipodes. G^2=2G at exact weights, fails for equal tape counts.',
      JSON.stringify(AXES.map((a) => AXES.map((b) => g.get(key(a, b))))).replaceAll(',', ', '),
    ];
  }

  // ---- beyond the law's file: what the Collider's view of this study shows

  const R5 = Math.sqrt(5);
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  // (a + b·√5)/d in lowest terms, as [a, b, d].
  const lowest = ([a, b], d) => {
    const g = gcd(gcd(a, b), d);
    return [a / g + 0, b / g + 0, d / g];
  };
  // The sign of a + b·√5 for integers a and b.
  const signOf = ([a, b]) => {
    if (!a || !b || Math.sign(a) === Math.sign(b)) return Math.sign(a || b);
    return a * a > 5 * b * b ? Math.sign(a) : Math.sign(b);
  };
  // The rank of a table of numbers [a, b] = a + b·√5, by elimination without division.
  function rank(table) {
    const rows = table.map((row) => row.map(([a, b]) => [BigInt(a), BigInt(b)]));
    const mul = ([a, b], [c, d]) => [a * c + 5n * b * d, a * d + b * c];
    const zero = ([a, b]) => a === 0n && b === 0n;
    let found = 0;
    for (let col = 0; col < rows[0].length && found < rows.length; col++) {
      const pivot = rows.findIndex((row, i) => i >= found && !zero(row[col]));
      if (pivot < 0) continue;
      [rows[found], rows[pivot]] = [rows[pivot], rows[found]];
      const top = rows[found];
      for (let i = found + 1; i < rows.length; i++) {
        const factor = rows[i][col];
        if (zero(factor)) continue;
        rows[i] = rows[i].map((x, j) => {
          const p = mul(top[col], x), q = mul(factor, top[j]);
          return [p[0] - q[0], p[1] - q[1]];
        });
      }
      found++;
    }
    return found;
  }

  // shown(block): the one preparation of a block that the player settles on its screen. Every
  // home is asked a, a, b of its pair, and all homes get the pole triple (3, 0, 11), the second
  // triple of the worked example in the law's note. The openings stay as seed 321 draws them.
  // `setting` is the place of the triple among the 1,728.
  const SHOWN = [3, 0, 11];
  function shown(block) {
    const pairs = pairsOf(block);
    return { block, poles: SHOWN.slice(), setting: triple.place(SHOWN), pairs,
      tape: Object.fromEntries(pairs.map(([a, b], h) => [h, { requests: [a, a, b], poles: SHOWN.slice() }])) };
  }
  // held(run, h, version): what home h reads at its version from the seals it holds, in the
  // order of their homes: per seal its author, the version of h at which it came, the two
  // questions and the mark (`read`), and the three pairs of signs the mark compares.
  function held(run, h, version) {
    const out = [];
    run.arrivals[h].slice(0, Math.max(0, version - 3)).forEach((batch, r) => {
      read(batch.map((i) => run.seals[i])).forEach(([a, b, mark], k) => {
        out.push({ author: batch[k], version: 4 + r, a, b, mark, pairs: run.seals[batch[k]][0].map(([x, , y]) => [x, y]) });
      });
    });
    return out.sort((x, y) => x.author - y.author);
  }

  // study({ rows, arms }): everything in that view that does not depend on the run on the
  // screen. `rows` are the 40 rows of the two blocks, `arms` the results of triple.experiment
  // by arm; both default to the direct computation, which settles no screen.
  //   relations   the ordered pairs by the relation of their two questions in the chart of the
  //               ports (the same, near, far, opposite): how many pairs, the tapes with the
  //               mark, and the probability of the mark, the cosine 1 − 4·probability and the
  //               value with equal weight per tape, each exact and as a number
  //   gram        the table of the cosines of the six questions, [a, b] for (a + b·√5)/40³;
  //               `cosines` the same as numbers, `control` the table with equal weight per
  //               tape over 1,728
  //   checks      what holds of the two tables: the checks of `check`, the trace, the ranks,
  //               the first diagonal entry of each square, the signs, and the control as
  //               I + (√5/3)(G − I)
  //   prepared    the two arms of triple.py: the different three-page records, the tapes with a
  //               mixed verdict word, the tapes with the mark and its exact probability
  function study({ rows = [0, 1].flatMap((block) => experiment(block, { direct: true })), arms = new Map(triple.ARMS.map((arm) => [arm, triple.experiment(arm, { direct: true })])) } = {}) {
    const lines = check(rows);
    const g = gram(rows), u = unweighted(rows);
    const real = ([a, b], d) => (a + R5 * b) / d;
    const relations = ['same', 'near', 'far', 'opposite'].map((relation) => {
      const members = rows.filter((r) => requestClass(r.a, r.b) === relation), [first] = members;
      assert(members.length > 0 && members.every((r) => r.distinct_tapes === first.distinct_tapes && same(r.mass, first.mass) && same(r.reading, first.reading)), 'one reading per relation of the two questions');
      const equal = 1728 - 4 * first.distinct_tapes, e = gcd(equal, 1728);
      return { relation, pairs: members.length, tapes: first.distinct_tapes,
        probability: lowest(first.mass, DEN), cosine: lowest(first.reading, DEN), equal_weight: [equal / e, 1728 / e],
        probability_value: real(first.mass, DEN), cosine_value: real(first.reading, DEN), equal_weight_value: equal / 1728 };
    });
    // The values of the law's note: 0, (1 − 1/√5)/4, (1 + 1/√5)/4, 1/2; 1, 1/√5, −1/√5, −1; 1, 1/3, −1/3, −1.
    assert(same(relations.map((r) => [r.probability, r.cosine, r.equal_weight]), [
      [[0, 0, 1], [1, 0, 1], [1, 1]],
      [[5, -1, 20], [0, 1, 5], [1, 3]],
      [[5, 1, 20], [0, -1, 5], [-1, 3]],
      [[1, 0, 2], [-1, 0, 1], [-1, 1]],
    ]), 'the four readings of the note');
    const table = (of) => AXES.map((a) => AXES.map((b) => of.get(key(a, b))));
    const G = table(g), U = table(u);
    const trace = plusPairs(...AXES.map((a) => g.get(key(a, a))));
    const corner = (of) => plusPairs(...AXES.map((i) => times(of.get(key(AXES[0], i)), of.get(key(i, AXES[0])))));
    const checks = {
      symmetric: AXES.every((a) => AXES.every((b) => same(g.get(key(a, b)), g.get(key(b, a))))),
      unit_diagonal: AXES.every((a) => same(g.get(key(a, a)), [DEN, 0])),
      square_is_twice: certificate(g, DEN),
      trace: lowest(trace, DEN),
      rank: rank(G),
      square_corner: lowest(corner(g), DEN * DEN),
      control_same_signs: AXES.every((a) => AXES.every((b) => signOf(g.get(key(a, b))) === signOf(u.get(key(a, b))))),
      control_square_is_twice: certificate(u, 1728),
      control_rank: rank(U),
      control_square_corner: lowest(corner(u), 1728 * 1728),
      // I + (√5/3)(G − I), entry by entry: c/1728 = (√5/3)·(y·√5)/40³ off the diagonal.
      control_is_affine: AXES.every((a) => AXES.every((b) => {
        const [x, y] = g.get(key(a, b)), [c] = u.get(key(a, b));
        return a === b ? c === 1728 && x === DEN && y === 0 : x === 0 && 3 * DEN * c === 5 * 1728 * y;
      })),
    };
    assert(checks.symmetric && checks.unit_diagonal && checks.square_is_twice && same(checks.trace, [6, 0, 1]) && checks.rank === 3 && same(checks.square_corner, [2, 0, 1]),
      'the table of cosines: symmetric, unit diagonal, its square twice itself, trace 6, rank three');
    assert(checks.control_same_signs && !checks.control_square_is_twice && checks.control_rank === 6 && same(checks.control_square_corner, [14, 0, 9]) && checks.control_is_affine,
      'the control with equal weights: the same signs, rank six, its square not twice itself');
    const prepared = triple.ARMS.map((arm) => {
      const r = arms.get(arm);
      const mass = [r.total.get('a1') ?? 0, r.total.get('b1') ?? 0];
      return { arm, requests: r.requests, runs: r.runs, records: r.different_journals, mixed: r.paired_tapes, marked: r.tapes_by_distinct.get(1) ?? 0, probability: lowest(mass, DEN), probability_value: real(mass, DEN) };
    });
    assert(same(prepared.map((p) => [p.records, p.mixed, p.marked, p.probability]), [[64, 960, 480, [7, -1, 20]], [8, 0, 0, [0, 0, 1]]]), 'the prepared check of the note');
    return { runs: 1728 * 2, pairs: rows.length, axes: AXES.slice(), relations, gram: G, cosines: G.map((row) => row.map((x) => real(x, DEN))), control: U.map((row) => row.map((x) => x[0])), checks, prepared, lines };
  }

  // The text of records/hierarchy/angles<block>.json is text(experiment(block)).
  const text = (rows) => dumps(rows, { indent: 2 }) + '\n';

  return { AXES, EXTRA, DEN, pairs: pairsOf, read, start, experiment, gram, unweighted, certificate, check, rank, shown, held, study, text };
})();

// --- hierarchy/operators.py ------------------------------------------------------------------------
// "Finite GF(2) operator counts. This is algebra, not a Janus run."
//
// A vector over the two-element field is an integer, low bit first. A space is the Set of its
// vectors; `code` names it by the bits of its members, which serves as the key of a table.
export const operators = (() => {
  const code = (space) => {
    let m = 0;
    for (const x of space) m |= 1 << x;
    return m;
  };
  function span(xs) {
    const out = new Set([0]);
    for (const x of xs) for (const a of [...out]) out.add(a ^ x);
    return out;
  }
  function subsets(xs) {
    return range(1, 1 << xs.length).map((m) => span(xs.filter((_, j) => (m >> j) & 1)));
  }
  function outputs(cols) {
    let out = [0];
    for (const col of cols) out = out.concat(out.map((a) => a ^ col));
    return out;
  }
  // matrices(n, targets): per target space the invertible n by n matrices whose fixed vectors
  // are exactly that space, each as [matrix, causal, one_bit, verdict], in the order of
  // itertools.product over the columns (the last column varies fastest).
  function matrices(n, targets) {
    // Low bit first within every vector. Low two bits of a 4-vector are the first row.
    const found = new Map(targets.map((s) => [code(s), []]));
    const size = 1 << n, choices = size - 1;
    const cols = new Array(n).fill(1);
    for (let index = 0; index < choices ** n; index++) {
      let rest = index;
      for (let j = n - 1; j >= 0; j--) {
        cols[j] = 1 + (rest % choices);
        rest = Math.floor(rest / choices);
      }
      const values = outputs(cols);
      if (new Set(values).size !== size) continue;
      const list = found.get(code(values.filter((y, x) => x === y)));
      if (list === undefined) continue;
      const rows = range(n).map((i) => sum(cols.map((c, j) => ((c >> i) & 1) << j)));
      const m = sum(rows.map((r, i) => r << (n * i)));
      // Classify constrained lifts with two successive paired inputs.
      const causal = n === 4 && !((cols[2] | cols[3]) & 3);
      const one_bit = causal && span([cols[0] >> 2, cols[1] >> 2]).size <= 2;
      const verdict = one_bit && (cols[0] >> 2) === (cols[1] >> 2);
      list.push([m, causal, one_bit, verdict]);
    }
    return targets.map((s) => found.get(code(s)));
  }
  function choose(families) {
    const out = [];
    const order = range(families.length).sort((i, j) => families[i].length - families[j].length);
    for (const i of order) {
      const used = span(out);
      const pick = families[i].find((m) => !used.has(m));
      assert(pick !== undefined, 'a matrix outside the span of the earlier choices');
      out.push(pick);
    }
    assert(span(out).size === 1 << out.length, 'the chosen matrices are independent');
    return range(order.length).map((j) => out[order.indexOf(j)]);
  }
  // itertools.permutations(items), in its order.
  const permutations = (items) => (items.length <= 1 ? [items] : items.flatMap((x, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [x, ...rest])));
  // The spaces of a list of triples, each once, with the matrices of every space.
  function catalogue(triples) {
    const spaces = new Map();
    for (const t of triples) for (const s of subsets(t)) spaces.set(code(s), s);
    const list = [...spaces.values()], found = matrices(4, list);
    return new Map(list.map((s, i) => [code(s), found[i]]));
  }

  // "Permute the four matrix entries, then test a recoding that mixes entries."
  function recoding_check(basis) {
    const recode = (p) => basis.map((x) => sum(p.map((j, i) => ((x >> j) & 1) << i)));
    const triples = permutations(range(4)).map(recode);
    const mixed = [1, 3, 4];
    const catalog = catalogue([...triples, mixed]);
    const families = (t) => subsets(t).map((space) => catalog.get(code(space)).filter((row) => row[3]).map((row) => row[0]));
    let impossible = 0, deficient = 0;
    for (const t of triples) {
      const choices = families(t);
      if (!choices.every((c) => c.length)) {
        impossible++;
        continue;
      }
      const selected = [1, 2, 3, 5, 6, 7].flatMap((j) => choices[j - 1]);
      assert(span(selected).size === 32, 'six targets span five dimensions');
      deficient++;
    }
    assert(impossible === 20 && deficient === 4, '20 permutations miss a target, 4 leave five dimensions');
    const witness = [51235, 51218, 19489, 35890, 35875, 36626, 35873];
    const groups = families(mixed);
    assert(witness.length === groups.length && witness.every((m, i) => groups[i].includes(m)), 'the witness holds a matrix of every target');
    assert(span(witness).size === 128, 'the seven witness matrices are independent');
    return { permutations_missing_target: impossible, permutations_six_targets_rank_five: deficient, mixed_basis: mixed, mixed_verdict_witness: witness };
  }

  function enumerate_lifts() {
    const first = matrices(2, subsets([1, 2]));
    assert(same(first.map((f) => f.length), [1, 1, 1]), 'one matrix per fixed space of the first step');
    const basis = first.map((f) => f[0][0]);
    assert(same(basis, [11, 13, 9]) && span(basis).size === 8, 'the three matrices of the first step are independent');
    const second = matrices(4, subsets(basis));
    const counts = second.map((f) => f.length);
    assert(same(counts, [776, 776, 74, 776, 74, 74, 7]), 'the matrices of each of the seven targets');
    const result = {
      first_row_major_lsb: basis,
      unrestricted: counts,
      independent_family_lower_bound: sorted(counts).reduce((product, m, i) => product * (m - ((1 << i) - i - 1)), 1),
    };
    ['unrestricted', 'chronological', 'one_bit', 'verdict'].forEach((label, i) => {
      const families = second.map((f) => f.filter((row) => i === 0 || row[i]).map((row) => row[0]));
      result[label] = families.map((f) => f.length);
      if (Math.min(...families.map((f) => f.length))) result[`${label}_witness`] = choose(families);
    });
    assert(result.one_bit[2] === 0 && result.verdict[0] === 0, 'one carried bit leaves a target without a matrix');
    result.recoding = recoding_check(basis);
    return result;
  }

  // The text of records/hierarchy/operators.json is text(enumerate_lifts()).
  const text = (value) => dumps(value, { indent: 2 }) + '\n';

  return { code, span, subsets, outputs, matrices, choose, permutations, catalogue, recoding_check, enumerate_lifts, text };
})();

// --- hierarchy/encodings.py ------------------------------------------------------------------------
// "Count successful recodings of three operators in two successive binary pairs."
export const encodings = (() => {
  const { subsets, code, catalogue } = operators;

  function feasible(families) {
    // Exact backtracking. The occupied space contains at most 128 words.
    const ordered = [...families].sort((a, b) => a.length - b.length);
    const extend = (index, used) => {
      if (index === 7) return true;
      for (const m of ordered[index]) {
        if (used.has(m)) continue;
        const next = new Set(used);
        for (const u of used) next.add(m ^ u);
        if (extend(index + 1, next)) return true;
      }
      return false;
    };
    return extend(0, new Set([0]));
  }

  function count() {
    // Reordering the three generators permutes the seven targets.
    const triples = [];
    for (let a = 1; a < 16; a++) for (let b = a + 1; b < 16; b++) for (let c = b + 1; c < 16; c++) if ((a ^ b) !== c) triples.push([a, b, c]);
    assert(triples.length === 420, '420 independent triples');
    const targets = triples.map(subsets);
    const options = catalogue(triples);
    const results = {};
    ['chronological', 'one_bit', 'verdict'].forEach((kind, i) => {
      let present = 0, independent = 0;
      for (const groups of targets) {
        const families = groups.map((s) => options.get(code(s)).filter((m) => m[i + 1]).map((m) => m[0]));
        if (families.every((f) => f.length)) {
          present++;
          independent += Number(feasible(families));
        }
      }
      results[kind] = { ordered: 6 * triples.length, each_target: 6 * present, jointly_independent: 6 * independent };
    });
    return results;
  }

  // The text of records/hierarchy/encodings.json is text(count()).
  const text = (value) => dumps(value, { indent: 2 }) + '\n';

  return { feasible, count, text };
})();

// --- modular/ordinary.py ---------------------------------------------------------------------------
// "Certify the sector multiplicities from the actual transitions, then read native views."
//
// An author keeps a direction: the port of its last reply where the two signs agreed, the
// opposite port where they differed (`signed`). A turn is the step from one direction to the
// next: S on the same port, A to one of the five near ports, B to a far port. The direction
// never turns to the opposite port.

const MODULAR_PORTS = range(12);
const COUNT = { S: 4, A: 20, B: 20 };
// Conditional probabilities per word for one given request in units of 1/40.
const MASS = { S: [20, 0], A: [10, 2], B: [10, -2] };

// entropy/check.py: a number a + b·√5 as the pair [a, b].
const times = ([a, b], [c, d]) => [a * c + 5 * b * d, a * d + b * c];
const plusPairs = (...xs) => xs[0].map((_, i) => sum(xs.map((x) => x[i])));

const signed = (q, w) => (w === 1 ? q : OPP[q]);

function turn(p, r) {
  assert(r !== OPP[p], 'a direction never turns to its opposite');
  if (r === p) return 'S';
  return NEAR[p].includes(r) ? 'A' : 'B';
}

function turns(rows) {
  const axes = rows.map(([, q, , w]) => signed(q, w));
  return axes.slice(1).map((r, i) => turn(axes[i], r)).join('');
}

// Every single service of home 0 toward its first neighbour: twelve directions, twelve
// requests, twelve poles. Beyond the law's result, the tables are kept on it out of sight
// of `dumps`: `step` (direction -> page -> [page, mass]) and `first` (page -> [page, mass]).
function transition_check() {
  const peer = kernelScreen(false, 0).across[0];
  const step = new Map();
  const first = new Map();
  const add = (table, page, mass) => {
    const key = String(page);
    table.set(key, [page, plusPairs(table.get(key)?.[1] ?? [0, 0], mass)]);
  };
  for (const p of MODULAR_PORTS) {
    const table = new Map();
    for (const q of MODULAR_PORTS) {
      for (const u of MODULAR_PORTS) {
        const page = law.service(0, 0, peer, p, q, u);
        assert(page[1] === q && page[0] * page[2] === page[3], 'a page carries its request and the product of its signs');
        add(table, page, law.weight(q, u));
        add(first, page, law.weight(q, u));
      }
    }
    const labels = { S: 0, A: 0, B: 0 };
    for (const [row, m] of table.values()) {
      const t = turn(p, signed(row[1], row[3]));
      assert(same(m, MASS[t]), 'the mass of a page is the mass of its turn');
      labels[t]++;
    }
    assert(Object.keys(COUNT).every((t) => labels[t] === COUNT[t]), 'four pages on the axis, twenty to near ports, twenty to far ports');
    step.set(p, table);
  }
  assert(first.size === 48 && [...first.values()].every(([, m]) => same(m, [120, 0])), '48 first pages of equal mass');
  const counts = new Map();
  const word_masses = new Map();
  for (const [a] of first.values()) {
    for (const [b, x] of step.get(signed(a[1], a[3])).values()) {
      for (const [c, y] of step.get(signed(b[1], b[3])).values()) {
        const key = turns([a, b, c]);
        const mass = times(x, y);
        if (!word_masses.has(key)) word_masses.set(key, mass);
        assert(same(word_masses.get(key), mass), 'one mass per word');
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
  }
  assert(counts.size === 9 && Object.keys(COUNT).every((i) => Object.keys(COUNT).every((j) => counts.get(i + j) === 48 * COUNT[i] * COUNT[j])), 'the count of every word');
  const out = {
    local_services: 12 ** 3,
    first_words: first.size,
    counts,
    triple_words: sum([...counts.values()]),
    mass_denominator: 48 * 480 ** 2,
    triple_word_mass: word_masses,
  };
  Object.defineProperty(out, 'step', { value: step, enumerable: false });
  Object.defineProperty(out, 'first', { value: first, enumerable: false });
  return out;
}

// The turns in the pages every home holds at each of its versions, on the archived books.
// `cases` are the runs of records/books.json (collect.record(archive).runs): the law reads
// them from its record, the Collider settles them with its kernel.
function check_views(cases) {
  const results = [];
  const paired = new Map();
  const repeated = new Map();
  const bump = (counter, key, by = 1) => counter.set(key, (counter.get(key) ?? 0) + by);
  for (const run of cases) {
    const n = run.n, seed = run.seed;
    const level = { 20: 0, 80: 1 }[n];
    const settled = law.run(level, law.opening(n, seed), 2);
    const contacts = settled.near;
    const { books, clocks: versions } = settled;
    assert(settled.digest === run.digest, 'the digest of the archived run');
    const final = bookOf(settled, run.receiver, -1);
    assert(same(range(n).map((h) => final.get(h)), run.seals), 'the last book of the receiver is the archived book');
    const traces = new Map();
    for (const [own] of final.values()) bump(traces, turns(own));
    for (const [own] of final.values()) {
      const [[, e, , w1], [, q], [, f, , w3]] = own;
      if (f === e || f === OPP[e]) {
        const cls = q === e || q === OPP[e] ? 'aligned' : 'oblique';
        const failed = w1 !== w3 * (e === f ? 1 : -1);
        if (cls === 'aligned') assert(!failed, 'a question repeated on one axis gives the first direction back');
        bump(repeated, cls + '_' + (failed ? 'miss' : 'match'));
      }
    }
    for (const [k, v] of traces) if (!k.includes('S')) bump(paired, k, v);
    const compact = [];
    assert(books.length === versions.length, 'one clock per home');
    books.forEach((history, h) => {
      assert(same(versions[h], range(1, history.length + 4)), 'versions count the records of a home');
      let prior = new Set();
      const record = [];
      history.forEach((_, r) => {
        const seals = bookOf(settled, h, r);
        const cache = new Map(); // (author, k) as the number 3·author + k
        const include = (author, rows) => rows.forEach((page, k) => {
          const key = 3 * author + k;
          if (!cache.has(key)) cache.set(key, page);
          assert(same(cache.get(key), page), 'two seals hold the same page of an author');
        });
        for (const [origin, [own, heard]] of seals) {
          include(origin, own);
          assert(contacts[origin].length === heard.length, 'one receipt per contact');
          contacts[origin].forEach((author, m) => include(author, heard[m]));
        }
        assert([...prior].every((key) => cache.has(key)), 'a home keeps every page it held');
        prior = new Set(cache.keys());
        const owners = new Map();
        for (const key of cache.keys()) bump(owners, Math.floor(key / 3));
        const labels = [];
        for (const [j, length] of owners) {
          const prefix = range(length).map((k) => cache.get(3 * j + k));
          assert(same(prefix, final.get(j)[0].slice(0, length)), 'a held start is the start of the replies of its author');
          labels.push(turns(prefix));
        }
        const turn_counts = { S: 0, A: 0, B: 0 };
        for (const t of labels.join('')) turn_counts[t]++;
        const power = (base, k) => BigInt(base) ** BigInt(k);
        const dim = power(48, owners.size) * Object.entries(turn_counts).reduce((d, [t, k]) => d * power(COUNT[t], k), 1n);
        assert(dim === power(48, owners.size) * power(4, turn_counts.S + turn_counts.A + turn_counts.B) * power(5, turn_counts.A + turn_counts.B), 'the multiplicity of the held words');
        record.push([owners.size, turn_counts.S, turn_counts.A, turn_counts.B]);
      });
      compact.push(record);
    });
    assert(compact.every((r) => same(at(r, -1), at(compact[0], -1))), 'every home ends with the same count');
    results.push({
      size: n,
      seed,
      digest: run.digest,
      receiver: run.receiver,
      last_version: at(versions[run.receiver], -1),
      seals_and_collections: sum(books.map((history) => history.length)),
      final_turn_pairs: traces,
      views: compact,
    });
  }
  return {
    columns: 'per home, versions 4 onward, distinct authors and S,A,B counts',
    runs: results,
    total_views: sum(results.map((r) => r.seals_and_collections)),
    two_oblique_turns: paired,
    ordinary_returns: repeated,
  };
}

// json.dumps(value, separators=(",", ":"), sort_keys=True): every table with its keys in order.
function sortedKeys(value) {
  if (Array.isArray(value)) return value.map(sortedKeys);
  if (value instanceof Map || (value !== null && typeof value === 'object' && !(value instanceof Float))) {
    const entries = value instanceof Map ? [...value.entries()] : Object.entries(value);
    return new Map(entries.map(([k, v]) => [String(k), sortedKeys(v)]).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  }
  return value;
}

// --- beyond the law's file: the same pages, counted for the Collider's view of the odds of a reply

// The starts of replies a book holds: author -> pages. A seal holds its author's three pages
// and, of each contact of the author, the replies up to the one that contact gave to it.
// `contacts` are the contacts of the screen in slot order.
function starts(book, contacts) {
  const held = new Map();
  const include = (author, rows) => {
    const have = held.get(author) ?? [];
    assert(same(rows.slice(0, have.length), have.slice(0, rows.length)), 'two seals hold the same page of an author');
    if (rows.length > have.length) held.set(author, rows);
  };
  for (const [origin, [own, heard]] of book) {
    include(origin, own);
    assert(contacts[origin].length === heard.length, 'one receipt per contact');
    contacts[origin].forEach((author, m) => include(author, heard[m]));
  }
  return held;
}

// The request q against the author's direction p: the same port, a near port (cos θ = 1/√5),
// a far port (cos θ = −1/√5) or the opposite port.
const requestClass = (p, q) => (q === p ? 'same' : q === OPP[p] ? 'opposite' : NEAR[p].includes(q) ? 'near' : 'far');

// tally(prefixes): what a reader counts on starts of replies. Second and third replies by the
// class of their request, [held, reversed]; the turns; and of the authors with three pages
// the words and the returns of a repeated question, [held, reversed], as check_views reads them.
function tally(prefixes) {
  const out = {
    authors: 0, pages: 0, complete: 0,
    replies: { same: [0, 0], near: [0, 0], far: [0, 0], opposite: [0, 0] },
    turns: { S: 0, A: 0, B: 0 },
    returns: { aligned: [0, 0], oblique: [0, 0] },
    words: { SS: 0, SA: 0, SB: 0, AS: 0, AA: 0, AB: 0, BS: 0, BA: 0, BB: 0 },
  };
  for (const rows of prefixes) {
    out.authors++;
    out.pages += rows.length;
    for (let k = 1; k < rows.length; k++) {
      const p = signed(rows[k - 1][1], rows[k - 1][3]);
      const [, q, , w] = rows[k];
      const cell = out.replies[requestClass(p, q)];
      cell[0]++;
      if (w === -1) cell[1]++;
      out.turns[turn(p, signed(q, w))]++;
    }
    if (rows.length === 3) {
      out.complete++;
      out.words[turns(rows)]++;
      const [[, e, , w1], [, q], [, f, , w3]] = rows;
      if (f === e || f === OPP[e]) {
        const cell = out.returns[q === e || q === OPP[e] ? 'aligned' : 'oblique'];
        cell[0]++;
        if (w1 !== w3 * (e === f ? 1 : -1)) cell[1]++;
      }
    }
  }
  return out;
}

// held(run, h): the tally of home h at each of its versions from 4 on, on a settled run.
const heldTallies = (run, h) => run.books[h].map((_, r) => tally(starts(bookOf(run, h, r), run.near).values()));

// odds(n, seed, { observer, prepare }): what one home of a screen of 20 or 80 homes counts at
// each of its versions. The kernel settles the screen, on the seeded input or on a prepared
// tape; the schedule is the law's order 2. The result then names the prepared homes.
function odds(n, seed, { observer = null, prepare = null } = {}) {
  if (![20, 80].includes(n)) throw new ValueError('Expected the 20- or 80-home Janus screen');
  const h = observer ?? n - 1;
  if (!(Number.isInteger(h) && h >= 0 && h < n)) throw new ValueError('Invalid Janus home');
  const level = n === 80 ? 1 : 0;
  const settled = prepare ? law.replay(settle(level, seed, { prepare }), 2) : law.run(level, law.opening(n, seed), 2);
  const rows = heldTallies(settled, h);
  return { law: 'Janus v1', homes: n, seed, observer: h, schedule: 2, digest: settled.digest, ...(prepare ? { prepared: settled.prepared } : {}), last_version: at(settled.clocks[h], -1),
    versions: rows.map((row, r) => ({ version: 4 + r, seals: settled.books[h][r].length, ...row })) };
}

export const modular = { PORTS: MODULAR_PORTS, COUNT, MASS, times, plus: plusPairs, signed, turn, turns, transition_check, check_views,
  // The text of records/modular/views.json is text({ transition: transition_check(), books: check_views(cases) }).
  text: (value) => dumps(sortedKeys(value)) + '\n',
  starts, requestClass, tally, held: heldTallies, odds };

// --- numbers as Python computes them -----------------------------------------------------------------
// entropy/check.py and entropy/gravity.py compute with floating point. Their records are
// reproduced byte for byte only where every operation returns the same double as in Python:
//
//   sum       sum() of Python 3.12 and later on floats: the first term is added to the integer
//             0, the others with Neumaier's compensation, which is added at the end
//   round     round(x, digits): the exact value of x, rounded to the nearest and half to even
//   ratio     int / int: the double nearest to the quotient
//   log, log2 math.log and math.log2. On the law's machine they return the double nearest to
//             the logarithm at every argument its two scripts evaluate; the check holds this
//             against the list in fixtures/janus/readers/entropy.json. Math.log of a
//             JavaScript engine may lie one unit in the last place off (Math.log(3) of V8
//             does), so the nearest double is worked out here with integers.

const F64 = new DataView(new ArrayBuffer(8));
// A finite positive double as m · 2^e with integers m and e.
function exactOf(x) {
  F64.setFloat64(0, x);
  const high = F64.getUint32(0), biased = (high >>> 20) & 0x7ff;
  const fraction = (BigInt(high & 0xfffff) << 32n) | BigInt(F64.getUint32(4));
  return biased ? [fraction | (1n << 52n), biased - 1075] : [fraction, -1074];
}
// 2^k as a double, for a normal result.
function pow2(k) {
  if (!(Number.isInteger(k) && k >= -1022 && k <= 1023)) throw new Error(`2^${k} is no normal double`);
  F64.setUint32(0, (k + 1023) << 20);
  F64.setUint32(4, 0);
  return F64.getFloat64(0);
}
// The double nearest to n / d for positive integers n and d, ties to even.
function ratio(n, d) {
  if (!(n > 0n && d > 0n)) throw new ValueError('Expected two positive integers');
  const shift = Math.max(0, 55 + bitLength(d) - bitLength(n));
  const scaled = n << BigInt(shift);
  let q = scaled / d;
  const inexact = scaled % d !== 0n;
  const extra = bitLength(q) - 53; // at least 2
  const rest = q & ((1n << BigInt(extra)) - 1n), half = 1n << BigInt(extra - 1);
  q >>= BigInt(extra);
  if (rest > half || (rest === half && (inexact || (q & 1n) === 1n))) q += 1n;
  if (extra - shift > 970) throw new Error('A quotient beyond the doubles');
  return Number(q) * pow2(extra - shift);
}
// atanh(a / b) · 2^P for integers 0 <= a < b / 2, by z + z³/3 + z⁵/5 + …; every step is
// rounded down, so the result is low by less than three units per term.
function atanhFixed(a, b, P) {
  const bits = BigInt(P), z = (a << bits) / b, zz = (z * z) >> bits;
  let term = z, total = z;
  for (let k = 3n; term > 0n; k += 2n) {
    term = (term * zz) >> bits;
    total += term / k;
  }
  return total;
}
// ln(x) · 2^P to within LN_SLACK units: x = y · 2^E with 1 <= y < 2, and
// ln x = E ln 2 + 2 atanh((y − 1)/(y + 1)), ln 2 = 2 atanh(1/3).
const LN2_FIXED = new Map();
const LN_SLACK = 1n << 24n;
function lnFixed(x, P) {
  const [m, e] = exactOf(x), bits = bitLength(m), top = 1n << BigInt(bits - 1);
  if (!LN2_FIXED.has(P)) LN2_FIXED.set(P, 2n * atanhFixed(1n, 3n, P));
  return BigInt(e + bits - 1) * LN2_FIXED.get(P) + 2n * atanhFixed(m - top, m + top, P);
}
const positive = (x) => {
  if (typeof x !== 'number' || !(x > 0) || x === Infinity) throw new ValueError('expected a positive input');
};
// The double nearest to ln x. The precision doubles until both ends of the interval that
// holds the logarithm round to the same double.
function ln(x) {
  positive(x);
  if (x === 1) return 0;
  for (let P = 192; ; P *= 2) {
    const L = lnFixed(x, P), size = L < 0n ? -L : L, unit = 1n << BigInt(P);
    if (size <= LN_SLACK) continue;
    const low = ratio(size - LN_SLACK, unit), high = ratio(size + LN_SLACK, unit);
    if (low === high) return L < 0n ? -low : low;
  }
}
// The double nearest to log2 x: the exponent itself for a power of two.
function log2(x) {
  positive(x);
  const [m, e] = exactOf(x), bits = bitLength(m);
  if (m === 1n << BigInt(bits - 1)) return e + bits - 1;
  for (let P = 192; ; P *= 2) {
    const L = lnFixed(x, P), size = L < 0n ? -L : L, two = LN2_FIXED.get(P);
    if (size <= LN_SLACK) continue;
    const low = ratio(size - LN_SLACK, two + LN_SLACK), high = ratio(size + LN_SLACK, two - LN_SLACK);
    if (low === high) return L < 0n ? -low : low;
  }
}
// sum(values) of Python on floats.
function floatSum(values) {
  let total = 0, lost = 0, first = true;
  for (const x of values) {
    if (first) {
      total = 0 + x;
      first = false;
      continue;
    }
    const t = total + x;
    lost += Math.abs(total) >= Math.abs(x) ? (total - t) + x : (x - t) + total;
    total = t;
  }
  if (lost !== 0 && Number.isFinite(lost)) total += lost;
  return total;
}
// round(x, digits) of Python for digits >= 0: the decimal number nearest to the exact value of
// x, half to even, and then the double nearest to that decimal number.
function roundTo(x, digits) {
  if (!Number.isFinite(x) || x === 0) return x;
  const [m, e] = exactOf(Math.abs(x)), product = m * 10n ** BigInt(digits);
  let n;
  if (e >= 0) n = product << BigInt(e);
  else {
    const s = BigInt(-e), rest = product & ((1n << s) - 1n), half = 1n << (s - 1n);
    n = product >> s;
    if (rest > half || (rest === half && (n & 1n) === 1n)) n += 1n;
  }
  const text = n.toString().padStart(digits + 1, '0');
  const value = Number(`${text.slice(0, text.length - digits)}.${text.slice(text.length - digits) || '0'}`);
  return x < 0 ? -value : value;
}
// math.isclose(a, b) with its default tolerances.
const isclose = (a, b) => a === b || (Number.isFinite(a) && Number.isFinite(b) && (Math.abs(b - a) <= Math.abs(1e-9 * b) || Math.abs(b - a) <= Math.abs(1e-9 * a)));

// survey/ computes with fractions.Fraction and takes math.atanh of three numbers.
//
//   atanh     math.atanh. On the law's machine it returns the double nearest to the inverse
//             hyperbolic tangent at the three arguments of survey/; the check holds this
//             against the list in fixtures/janus/readers/survey.json. Here the nearest double is
//             worked out with integers, as for the logarithm.
//   Fraction  a quotient of two integers in lowest terms with a positive denominator.
//             str(): "3/7", and "5" for a whole number. float(): the double nearest to the
//             quotient, which is what int / int of Python returns.

// ln(m) · 2^P for a positive integer m, as lnFixed works it out for a double: low by less
// than three units per term of its series, per bit of m.
function lnWhole(m, P) {
  const bits = bitLength(m), top = 1n << BigInt(bits - 1);
  if (!LN2_FIXED.has(P)) LN2_FIXED.set(P, 2n * atanhFixed(1n, 3n, P));
  return BigInt(bits - 1) * LN2_FIXED.get(P) + 2n * atanhFixed(m - top, m + top, P);
}
// The double nearest to atanh x for −1 < x < 1. With x = m · 2^−k exactly, atanh x is half of
// ln(2^k + m) − ln(2^k − m). The precision doubles until both ends of the interval that holds
// the value round to the same double.
function atanh(x) {
  if (typeof x !== 'number' || !(Math.abs(x) < 1)) throw new ValueError('math domain error');
  if (x === 0) return x;
  const [m, e] = exactOf(Math.abs(x)), one = 1n << BigInt(-e), a = one + m, b = one - m;
  for (let P = 192; ; P *= 2) {
    const twice = lnWhole(a, P) - lnWhole(b, P), slack = BigInt((4 * P + 64) * bitLength(a)), unit = 1n << BigInt(P + 1);
    if (twice <= slack) continue;
    const low = ratio(twice - slack, unit), high = ratio(twice + slack, unit);
    if (low === high) return x < 0 ? -low : low;
  }
}

const SAFE = BigInt(Number.MAX_SAFE_INTEGER);
// math.gcd of two integers: the remainders are taken as doubles once both fit.
function gcdOf(a, b) {
  if (a < 0n) a = -a;
  if (b < 0n) b = -b;
  while (b !== 0n) {
    if (a <= SAFE && b <= SAFE) {
      let x = Number(a), y = Number(b);
      while (y !== 0) {
        const t = x % y;
        x = y;
        y = t;
      }
      return BigInt(x);
    }
    const t = a % b;
    a = b;
    b = t;
  }
  return a;
}
const wholeOf = (x) => {
  if (typeof x === 'bigint') return x;
  if (!Number.isSafeInteger(x)) throw new ValueError(`Expected an integer, got ${x}`);
  return BigInt(x);
};
// A Fraction is made by fraction(n, d), which reduces it. The operations take a Fraction or an
// integer and return a new Fraction; sums and products reduce as fractions.py does.
export class Fraction {
  constructor(n, d) {
    this.n = n;
    this.d = d;
  }
  add(other) {
    const o = fraction(other), na = this.n, da = this.d, nb = o.n, db = o.d;
    if (na === 0n) return o;
    if (nb === 0n) return this;
    if (da === 1n && db === 1n) return new Fraction(na + nb, 1n);
    const g = gcdOf(da, db);
    if (g === 1n) return new Fraction(na * db + da * nb, da * db);
    const s = da / g, t = na * (db / g) + nb * s, g2 = gcdOf(t, g);
    return g2 === 1n ? new Fraction(t, s * db) : new Fraction(t / g2, s * (db / g2));
  }
  neg() {
    return this.n === 0n ? this : new Fraction(-this.n, this.d);
  }
  sub(other) {
    return this.add(fraction(other).neg());
  }
  mul(other) {
    const o = fraction(other);
    let na = this.n, da = this.d, nb = o.n, db = o.d;
    if (na === 0n || nb === 0n) return NOUGHT;
    if (da === 1n && db === 1n) return new Fraction(na * nb, 1n);
    const g1 = gcdOf(na, db);
    if (g1 > 1n) {
      na /= g1;
      db /= g1;
    }
    const g2 = gcdOf(nb, da);
    if (g2 > 1n) {
      nb /= g2;
      da /= g2;
    }
    return new Fraction(na * nb, db * da);
  }
  div(other) {
    const o = fraction(other);
    if (o.n === 0n) throw new RangeError('Fraction: division by zero');
    return this.mul(o.n < 0n ? new Fraction(-o.d, -o.n) : new Fraction(o.d, o.n));
  }
  // x ** k for a whole number k >= 0.
  pow(k) {
    if (!(Number.isInteger(k) && k >= 0)) throw new ValueError('Expected a whole number as the exponent');
    return new Fraction(this.n ** BigInt(k), this.d ** BigInt(k));
  }
  // −1, 0 or 1: the order of this number and another.
  cmp(other) {
    const o = fraction(other), a = this.n * o.d, b = o.n * this.d;
    return a < b ? -1 : a > b ? 1 : 0;
  }
  eq(other) {
    const o = fraction(other);
    return this.n === o.n && this.d === o.d;
  }
  lt(other) {
    return this.cmp(other) < 0;
  }
  gt(other) {
    return this.cmp(other) > 0;
  }
  sign() {
    return this.n > 0n ? 1 : this.n < 0n ? -1 : 0;
  }
  abs() {
    return this.n < 0n ? new Fraction(-this.n, this.d) : this;
  }
  // float(x) of Python.
  float() {
    if (this.n === 0n) return 0;
    return this.n < 0n ? -ratio(-this.n, this.d) : ratio(this.n, this.d);
  }
  // str(x) of Python.
  toString() {
    return this.d === 1n ? this.n.toString() : `${this.n}/${this.d}`;
  }
}
const NOUGHT = new Fraction(0n, 1n);
// fraction(n, d): Fraction(n, d) of Python for integers or Fractions; fraction(x) of a Fraction is itself.
function fraction(n, d) {
  if (d === undefined) return n instanceof Fraction ? n : new Fraction(wholeOf(n), 1n);
  if (n instanceof Fraction || d instanceof Fraction) return fraction(n).div(d);
  let top = wholeOf(n), bottom = wholeOf(d);
  if (bottom === 0n) throw new RangeError('Fraction: division by zero');
  if (bottom < 0n) {
    top = -top;
    bottom = -bottom;
  }
  const g = gcdOf(top, bottom);
  return g === 1n ? new Fraction(top, bottom) : new Fraction(top / g, bottom / g);
}

export const python = { sum: floatSum, round: roundTo, ratio, log: ln, log2, isclose, atanh, Fraction, fraction };

// --- entropy/run_stock.py, views.py, check.py, gravity.py -----------------------------------------------
// "Collect complete Janus settlements. Only public receipts enter the reading."
//
// On 20 homes with seed 321 and schedule 2, three pages have fixed questions: A is the first
// reply of home 0, to home 1; B and C are the first and second replies of home 1. Their
// requests are 1, 1 and 0. An arm is the pair of opening directions of homes 0 and 1: 00, 11,
// 12, 21 or 22. For each arm the experimenter sets the three private poles of those replies to
// each of the 12³ triples and settles the screen; every other input stays as the seed draws
// it. The word of a run is the nine signs "xyw xyw xyw" of A, B and C.
//
// The functions keep the names of the law's four files. Where a file of the law reads a
// record, the function here takes the value from its caller: `load` the document of an arm,
// `overlaps` the archived books, `native_views` the receipts, `comparison` the pasts.
export const entropy = (() => {
  const ARMS = ['00', '11', '12', '21', '22'];
  const D = 40 ** 3;
  const R = Math.sqrt(5);
  const A = (1 + 1 / R) / 2;
  const B = 1 - A;

  // An integer has no negative zero: a product with a zero factor is the integer 0.
  const whole = (x) => x.map((c) => c + 0);
  const mul = (x, y) => whole(times(x, y));
  const plus = (...xs) => whole(plusPairs(...xs));
  const scaled = (t, x) => x.map((c) => t * c + 0);
  // collections.Counter of a list: value -> count, in the order of first occurrence.
  const counter = (list) => {
    const out = new Map();
    for (const x of list) out.set(x, (out.get(x) ?? 0) + 1);
    return out;
  };
  const sameCounts = (a, b) => a.size === b.size && [...a].every(([key, count]) => b.get(key) === count);
  const sameValue = (a, b) => dumps(sortedKeys(a)) === dumps(sortedKeys(b));
  const byText = ([a], [b]) => (a < b ? -1 : a > b ? 1 : 0);

  // ---- run_stock.py

  const head = (arm) => ({ arm, seed: 321, screen: 20, order: 2, readers: [[1, 4], [19, 9]], requests: [1, 1, 0], slots: [[0, 1], [1, 1], [1, 2]],
    pole_order: 'lexicographic 0..11 triples, last varies fastest', columns: 'xyw xyw xyw' });
  const registered = (arm) => {
    if (!ARMS.includes(arm)) throw new ValueError('Use assertions and a registered pair of openings');
  };
  // The contacts of the screen of 20 homes: the experimenter's side, as run_stock.py takes them.
  const peers = () => {
    const { across } = kernelScreen(false, 0);
    return range(20).map((h) => [across[3 * h], across[3 * h + 1], across[3 * h + 2]]);
  };
  // The receipt of home 1 that comes from home 0.
  function slotOfA() {
    const near = peers();
    assert(near[0][0] === 1, 'the first contact of home 0 is home 1');
    const slot = near[1].indexOf(0);
    if (slot < 0) throw new ValueError('0 is not in list');
    return slot;
  }
  // The private input of every home in one preparation: homes 0 and 1 open on the two
  // directions of the arm; home 0 is asked 1 in its first slot, with the pole u; home 1 is
  // asked 1 and then 0, with the poles v and z. Every other input is as seed 321 draws it.
  function start(arm, u, v, z, seeded = law.opening(20, 321)) {
    registered(arm);
    const out = seeded.slice();
    out[0] = [Number(arm[0]), [[1, u], ...seeded[0][1].slice(1)]];
    out[1] = [Number(arm[1]), [[1, v], [0, z], seeded[1][1][2]]];
    return out;
  }
  // The same preparation as a prepared tape of the kernel on seed 321.
  function tape(arm, u, v, z) {
    registered(arm);
    return { 0: { opening: Number(arm[0]), requests: [1, null, null], poles: [u, null, null] }, 1: { opening: Number(arm[1]), requests: [1, 0, null], poles: [v, z, null] } };
  }
  const wordOf = (pages) => pages.map(([x, , y, w]) => [x, y, w].map((s) => (s === 1 ? '+' : '-')).join('')).join('');
  // The seal of home i in the collection of home h at radius r, if h holds it there.
  const sealIn = (settled, h, r, i) => (at(settled.books[h], r).includes(i) ? settled.seals[i] : undefined);

  // The three pages of one settled run, read twice: from the seal of home 1 at its version 4
  // and from the last book of home 19 at its version 9. The checks are those of run_stock.run.
  function triple(settled, slot = slotOfA()) {
    const { books, clocks } = settled;
    assert(clocks[1][3] === 4 && at(clocks[19], -1) === 9 && at(books[19], -1).length === 20, 'home 1 seals at its version 4, home 19 ends at its version 9 with 20 seals');
    const seal = sealIn(settled, 1, 0, 1);
    assert(seal !== undefined, 'the first collection of home 1 is its own seal');
    const [own, inbox] = seal;
    assert(inbox[slot].length === 1, 'the receipt of home 1 from home 0 is one page');
    const pages = [...inbox[slot], ...own.slice(0, 2)];
    assert(same(pages, [...sealIn(settled, 19, -1, 0)[0].slice(0, 1), ...sealIn(settled, 19, -1, 1)[0].slice(0, 2)]), 'home 19 reads the same three pages from its last book');
    assert(books.every((_, h) => same(sealIn(settled, h, -1, 1), seal)), 'every last book holds the same seal of home 1');
    assert(same(pages.map((p) => p[1]), [1, 1, 0]), 'the requests are 1, 1 and 0');
    assert(pages.every(([x, , y, w]) => w === x * y && Math.abs(x) === 1 && Math.abs(y) === 1), 'two signs and their product');
    return pages;
  }
  // Two runs deliver the same collections: to every home at every version the same seals.
  function sameBooks(a, b) {
    if (a.books.length !== b.books.length) return false;
    const origins = new Set();
    for (let h = 0; h < a.books.length; h++) {
      if (a.books[h].length !== b.books[h].length) return false;
      for (let r = 0; r < a.books[h].length; r++) {
        if (!same(sorted(a.books[h][r]), sorted(b.books[h][r]))) return false;
        for (const i of a.books[h][r]) origins.add(i);
      }
    }
    return [...origins].every((i) => same(a.seals[i], b.seals[i]));
  }

  // run_stock.run(arm, views): the 1,728 settlements of one arm and the word of each. `views`,
  // a Map, keeps under each word the books of the first trial that gave it; every later trial
  // with that word has to deliver the same collections to every home.
  function run(arm, views = null) {
    registered(arm);
    const seeded = law.opening(20, 321), slot = slotOfA();
    const words = [];
    for (const u of range(12)) for (const v of range(12)) for (const z of range(12)) {
      const settled = law.run(0, start(arm, u, v, z, seeded), 2);
      const word = wordOf(triple(settled, slot));
      words.push(word);
      if (views !== null) {
        // Verify every delivered collection for all trials with the same three replies.
        if (!views.has(word)) views.set(word, settled);
        assert(sameBooks(views.get(word), settled), 'the same three replies deliver the same collections to every home');
      }
    }
    return { ...head(arm), words };
  }

  // Beyond the law's file: the same document without settling the screen. The three pages
  // follow from the inputs of their two authors alone, by the law's own response (law.reports,
  // law.compare, law.pole). Home 0 opens on its direction and is asked 1 with the pole u. Home
  // 1 opens on its direction and is asked 1 with the pole v; its second reply, to the request 0
  // with the pole z, starts from the direction its first reply left.
  function direct(arm) {
    registered(arm);
    const page = (p, q, u) => {
      const [x, y] = law.reports(p, q, u);
      return [x, q, y, law.compare(x, y)];
    };
    const words = [];
    for (const u of range(12)) for (const v of range(12)) for (const z of range(12)) {
      const a = page(Number(arm[0]), 1, u), b = page(Number(arm[1]), 1, v);
      words.push(wordOf([a, b, page(law.pole(b[1], b[3]), 0, z)]));
    }
    return { ...head(arm), words };
  }
  // Beyond the law's file: the first pole setting of each word of an arm, word -> [u, v, z],
  // and the books of exactly those settings as the kernel settles them: what run(arm, views)
  // keeps in `views`, without the other settlements.
  function first(arm) {
    const out = new Map();
    direct(arm).words.forEach((word, i) => {
      if (!out.has(word)) out.set(word, [Math.floor(i / 144), Math.floor(i / 12) % 12, i % 12]);
    });
    return out;
  }
  function books(arm) {
    const seeded = law.opening(20, 321), slot = slotOfA(), views = new Map();
    for (const [word, [u, v, z]] of first(arm)) {
      const settled = law.run(0, start(arm, u, v, z, seeded), 2);
      assert(wordOf(triple(settled, slot)) === word, 'the settled screen gives the word of the direct computation');
      views.set(word, settled);
    }
    return views;
  }

  // ---- views.py
  // "Check all local journal versions through settlement against A, B and C."

  // What home h has made public by its version: its own replies up to version 3, then the
  // collection it holds, origin -> seal.
  function publicRecord(b, h, version) {
    if (version <= 3) return sealIn(b, h, 0, h)[0].slice(0, version);
    return new Map(sorted(b.books[h][version - 4]).map((i) => [i, b.seals[i]]));
  }
  // labels(views): for every home and each of its versions 1 to 9, which of A, B and C its
  // public record determines over the words of the arm: the pages whose signs tell the same
  // trials apart as the whole record does. "-" for none.
  function labels(views) {
    // Compare full public records, prior to digesting. The last collection includes all earlier ones by known schedule of radii.
    const trials = [...views].sort(byText);
    const masks = [];
    for (const h of range(20)) {
      const row = [];
      for (const v of range(1, 10)) {
        const ids = new Map(), classes = new Map();
        for (const [w, b] of trials) {
          assert(b.books[h].length === 6, 'six collections per home');
          const reading = dumps(publicRecord(b, h, v));
          if (!ids.has(reading)) ids.set(reading, ids.size);
          classes.set(w, ids.get(reading));
        }
        let found = null;
        for (const a of range(2)) {
          for (const bc of range(3)) {
            const joint = new Set([...classes].map(([w, id]) => `${id} ${w.slice(0, 3 * a) + w.slice(3, 3 + 3 * bc)}`));
            if (found === null && joint.size === ids.size && ids.size === 4 ** (a + bc)) found = 'A'.repeat(a) + 'BC'.slice(0, bc) || '-';
          }
        }
        if (found === null) throw new AssertionError(`(${h}, ${v})`);
        row.push(found);
      }
      masks.push(row);
    }
    return masks;
  }
  // receipt(views): the SHA-256 of the books under every word, as Python serialises them:
  // per home and version the collection as origin -> seal, the origins in order.
  function receipt(views) {
    return new Map([...views].sort(byText).map(([w, b]) => [w, sha256Text(dumps(b.books.map((log) => log.map((book) => new Map(sorted(book).map((i) => [i, b.seals[i]]))))))]));
  }
  // The command line of views.py for one arm. The text of records/entropy/views<arm>.json is
  // text(views_main(arm)). The law's command also holds run(arm, views) against the stored
  // document of the arm; here the result carries that document (`doc`) and the books
  // (`views`) out of sight of `dumps`, and the check compares the text of the document.
  function views_main(arm) {
    registered(arm);
    const views = new Map(), doc = run(arm, views);
    const out = { arm, public: receipt(views) };
    if (arm === '00') {
      out.masks = labels(views);
      out.histogram = counter(out.masks.flat());
    }
    Object.defineProperty(out, 'doc', { value: doc, enumerable: false });
    Object.defineProperty(out, 'views', { value: views, enumerable: false });
    return out;
  }

  // ---- check.py
  // "Read delivered records. Compare exact Janus masses in Q(sqrt(5)) before taking logs."

  function pole(q, u) {
    // Requests 0 and 1 have antipodes 3 and 2 respectively.
    assert(q === 0 || q === 1, 'a request 0 or 1');
    return u === q || u === 3 - q ? [-5, 5] : [5, -1];
  }
  // load(arm, doc): the mass of every word of an arm as the coefficients of 1 and √5 over 40³,
  // and the number of pole settings that give it. `doc` is the document of the arm.
  function load(arm, doc) {
    const { words, ...rest } = doc;
    assert(sameValue(rest, head(arm)), 'the head of the document');
    assert(Array.isArray(words) && words.length === 12 ** 3, 'one word per pole setting');
    const weights = new Map();
    let i = 0;
    for (const u of range(12)) for (const v of range(12)) for (const z of range(12)) {
      const w = words[i++];
      assert(typeof w === 'string' && w.length === 9 && /^[+-]*$/.test(w), 'nine signs');
      assert([0, 3, 6].every((j) => (w[j] === w[j + 1]) === (w[j + 2] === '+')), 'the third sign of a page is the product of its two signs');
      const mass = mul(mul(pole(1, u), pole(1, v)), pole(0, z));
      weights.set(w, plus(weights.get(w) ?? [0, 0], mass));
    }
    assert(same(plus(...weights.values()), [D, 0]), 'the masses add up to one');
    return [weights, counter(words)];
  }
  const signs = (w) => [w[2], w[5], w[5] === w[8] ? '+' : '-'];
  const k = (w) => signs(w).filter((s) => s === '-').length;
  function parity(w) {
    const typ = (s) => 2 * (s[0] === '-') + (s[1] === '-');
    return Number(inside(typ(w), 2) ^ inside(typ(w.slice(3)), 2));
  }
  // A label is a number, a truth value or a text; a pair of them is written as one text.
  function reduce_words(mass, label) {
    const result = new Map();
    for (const [w, m] of mass) result.set(label(w), plus(result.get(label(w)) ?? [0, 0], m));
    return result;
  }
  const shannon = (ps) => -floatSum([...ps].filter((p) => p).map((p) => p * ln(p)));

  // "Reference and tangent have the same denominator. Check both finite transfers."
  // Beyond the law's result, `at(t)` gives the three changes at any parameter of the family,
  // out of sight of `dumps`.
  function measure(reference, velocity, denom, counts, slope, step) {
    const value = (pair) => (pair[0] + R * pair[1]) / denom;
    const p = new Map([...reference].map(([i, ri]) => [i, value(ri)]));
    const v = new Map([...velocity].map(([i, vi]) => [i, value(vi)]));
    const keys = [...p.keys()];
    assert(keys.every((i) => v.has(i) && counts.has(i)), 'one velocity and one count per summary');
    assert(keys.every((i) => p.get(i) > 0), 'every summary has a positive probability');
    assert(isclose(floatSum(p.values()), 1) && Math.abs(floatSum(v.values())) < 1e-13, 'the probabilities add up to one and their velocities to zero');
    const h = shannon(p.values());
    const omega = floatSum(keys.map((i) => p.get(i) * ln(counts.get(i))));
    const dh = -floatSum(keys.map((i) => v.get(i) * ln(p.get(i))));
    const dOmega = floatSum(keys.map((i) => v.get(i) * ln(counts.get(i))));
    assert(Math.abs(dh - slope) < 1e-12 && Math.abs(dOmega + slope) < 1e-12, 'the two slopes at the reference');
    const at = (t) => {
      const q = new Map(keys.map((i) => [i, p.get(i) + t * v.get(i)]));
      assert(Math.min(...q.values()) > 0, 'every summary keeps a positive probability');
      const kl = floatSum(keys.map((i) => q.get(i) * ln(q.get(i) / p.get(i))));
      const change = shannon(q.values()) - h;
      const delta = floatSum(keys.map((i) => (q.get(i) - p.get(i)) * ln(counts.get(i))));
      return { dH: change, dOmega: delta, KL: kl };
    };
    const result = [];
    for (const t of [-step, -0.01, 0.01, step]) {
      const { dH: change, dOmega: delta, KL: kl } = at(t);
      assert(kl > 0 && Math.abs(change + delta + kl) < 1e-12, 'the changes of entropy and openness add up to minus the divergence');
      if (Math.abs(t) === 0.01) assert(change * delta < 0, 'entropy and openness change in opposite directions');
      result.push({ parameter: float(t), dH: float(change), dOmega: float(delta), KL: float(kl) });
    }
    const out = { labels: p.size, H: float(h), openness: float(omega), H_slope: float(dh), openness_slope: float(dOmega), checks: result };
    Object.defineProperty(out, 'at', { value: at, enumerable: false });
    return out;
  }

  // The first lines of pair_test: the ordered pairs of A and B over the four openings 11, 12,
  // 21 and 22, their masses and their velocities over 4·40³.
  function pair_masses(m) {
    // Later page C summed out. Four opening weights (1 +/- r)/4.
    const rr = new Map(), vv = new Map();
    for (const arm of ARMS.slice(1)) {
      for (const [w, mass] of m.get(arm)) {
        const pair = w.slice(0, 6);
        rr.set(pair, plus(rr.get(pair) ?? [0, 0], mass));
        vv.set(pair, plus(vv.get(pair) ?? [0, 0], scaled(arm[0] === arm[1] ? 1 : -1, mass)));
      }
    }
    return [rr, vv];
  }
  // m: arm -> the masses of its words (load).
  function pair_test(m) {
    const [rr, vv] = pair_masses(m);
    assert(rr.size === 16 && [...rr.values()].every((x) => same(x, [D / 4, 0])), 'sixteen pairs of equal mass');
    for (const w of rr.keys()) {
      assert(same(vv.get(w), scaled(w[2] === w[5] ? 1 : -1, rr.get(w))), 'the velocity of a pair has the sign of the product of its two verdicts');
      assert((parity(w) === 0) === (w.slice(0, 2) === w.slice(3, 5)), 'the parity is zero where the two reports are equal');
    }
    // Home 1 already has B at v1. Retain it beside the parity, and every A is determined.
    assert(new Set([...rr.keys()].map((w) => `${parity(w)} ${w.slice(3, 5)}`)).size === 16, 'the parity and B determine A');
    assert([...reduce_words(vv, (w) => w.slice(3, 5)).values()].every((x) => same(x, [0, 0])), 'B alone does not change');
    const results = {};
    for (const [name, label, slope] of [['subset_parity', parity, -ln(2) / 4], ['equal_only', (w) => parity(w) === 0, ln(3) / 4]]) {
      const counts = counter([...rr.keys()].map(label));
      const expected = name === 'subset_parity' ? [2, 2, 2, 2, 2, 2, 4] : [4, 12];
      assert(same(sorted([...counts.values()]), expected), 'the completions of each label');
      const h = measure(reduce_words(rr, label), reduce_words(vv, label), 4 * D, counts, slope, 0.5);
      assert(Math.abs(h.H.value + h.openness.value - ln(16)) < 1e-12, 'entropy and openness add up to ln 16');
      results[name] = h;
    }
    return results;
  }

  // m: arm -> the masses of its words; n: arm -> the number of pole settings of each word.
  function triple_test(m, n) {
    const ref = m.get('00'), others = ARMS.slice(1);
    assert(ref.size === 64, '64 words in arm 00');
    assert(sameSet(new Set(others.flatMap((s) => [...m.get(s).keys()])), new Set(ref.keys())), 'the four other arms give the same words');
    for (const s of others) {
      assert(m.get(s).size === 16, '16 words per arm');
      const fixed = [...s].map((x) => (x === '1' ? '+' : '-')).join('');
      assert([...m.get(s).keys()].every((w) => signs(w).slice(0, 2).join('') === fixed), 'the opening fixes the first verdict of each home');
    }
    const sectors = counter([...ref.keys()].map(k));
    assert(sameCounts(sectors, new Map([[0, 8], [1, 24], [2, 24], [3, 8]])), 'the four groups hold 8, 24, 24 and 8 words');
    const derivative = new Map(), uniform = new Map();
    const coeffs = [[3, 1], [2, 0], [2, 0], [3, -1]];
    for (const [w, x] of ref) {
      // a,b have numerator (5,+/-1) over 10. A further factor 1/8 for the three orientations.
      let num = [8, 0];
      for (const sign of signs(w)) num = mul(num, [5, sign === '+' ? 1 : -1]);
      assert(same(num, x), 'the mass of a word follows from its three comparison signs');
      const terms = others.map((s) => m.get(s).get(w) ?? [0, 0]);
      assert(same(plus(...coeffs.map((c, j) => mul(c, terms[j]))), scaled(10, x)), 'the mixture of the four arms is arm 00, word for word');
      derivative.set(w, plus(terms[2], scaled(-1, terms[1])));
      // Independent control using equal probabilities for the 12 poles per slot.
      assert(sum([4, 2, 2, 1].map((c, j) => c * (n.get(others[j]).get(w) ?? 0))) === 9 * (n.get('00').get(w) ?? 0), 'the same mixture with poles of equal weight');
      uniform.set(w, (n.get('21').get(w) ?? 0) - (n.get('12').get(w) ?? 0));
    }
    assert([...reduce_words(derivative, k).values()].every((x) => same(x, [0, 0])), 'every group keeps its probability');
    const last = [...ref.keys()].filter((w) => w[8] === '-');
    assert(same(plus(...last.map((w) => ref.get(w))), [(2 * D) / 5, 0]), 'the verdict of C is minus with probability 2/5');
    assert(same(plus(...last.map((w) => derivative.get(w))), [0, -D / 5]), 'and changes by −1/√5 per unit of the parameter');
    assert(sum(last.map((w) => uniform.get(w))) === -(12 ** 3) / 3, 'by −1/3 with poles of equal weight');
    const results = {};
    for (const [site, index] of [['A', 0], ['B', 3]]) {
      const label = (w) => `${k(w)} ${w.slice(index, index + 2)}`;
      const counts = counter([...ref.keys()].map(label));
      assert(same(sorted([...counts.values()]), [4, 4, 4, 4, 4, 4, 4, 4, 8, 8, 8, 8]), 'eight labels with four completions and four with eight');
      const p = reduce_words(ref, label), v = reduce_words(derivative, label);
      assert(floatSum([...v.values()].map(([a, b]) => Math.abs(a + b * R))) === 2 * D, 'the velocities add up to 2 in absolute value');
      for (const [w, x] of ref) {
        const d = counts.get(label(w)), below = k(w) - (w[index + 2] === '-' ? 1 : 0);
        assert(below >= 0 && d === 4 * ([1, 2, 1][below] ?? 0), 'the completions of a label');
        assert((d === 8) === (signs(w)[1 - index / 3] !== signs(w)[2]), 'eight completions where the other two comparison signs differ');
        if (site === 'A') assert((d === 8) === (w[8] === '-'), 'eight completions where the verdict of C is minus');
        assert(same(p.get(label(w)), scaled(d, x)), 'the completions of a label have equal mass');
      }
      results[site] = measure(p, v, D, counts, (ln(2) / R) * (site === 'A' ? 1 : -1), 0.1);
    }
    const bare = reduce_words(ref, (w) => w.slice(0, 2));
    assert([...bare.keys()].every((i) => [...ref.keys()].filter((w) => w.slice(0, 2) === i).length === 16), 'sixteen words per pair of signs of A');
    assert(sameSet(new Set([...bare.values()].map(String)), new Set([String([D / 4, D / 20]), String([D / 4, -D / 20])])), 'the two masses of A alone');
    const turned = reduce_words(derivative, (w) => w[2]);
    assert(turned.size === 2 && same(turned.get('+'), [-D, 0]) && same(turned.get('-'), [D, 0]), 'the verdict of A changes by one per unit of the parameter');
    return {
      sector_sizes: new Map([...sectors].sort(([a], [b]) => a - b)),
      projections: results,
      unweighted_verdict_slope: float(-1 / 3),
      no_count_slack: float(ln(2) - shannon([A, B])),
      no_count_entropy_slope: float(ln(A / B)),
    };
  }

  // overlaps(runs): for every home of the archived books, the reply slots its seal shares
  // with the seals of the other homes. `runs` are the runs of records/books.json.
  function overlaps(runs) {
    const rows = [];
    for (const one of runs) {
      const seals = one.seals, graph = decode(seals), totals = [];
      const id = (j, i) => 3 * j + i;
      seals.forEach(([own, heard], h) => {
        const shared = new Set(range(own.length).map((i) => id(h, i)));
        assert(graph[h].length === heard.length, 'one receipt per contact');
        graph[h].forEach((j, x) => {
          const prefix = heard[x];
          assert(same(seals[j][0].slice(0, prefix.length), prefix), 'a receipt is the start of the replies of its author');
          for (const i of range(prefix.length)) shared.add(id(j, i));
        });
        const others = new Set();
        seals.forEach(([, inbox], j) => {
          if (j === h) return;
          for (const i of range(3)) others.add(id(j, i));
          assert(graph[j].length === inbox.length, 'one receipt per contact');
          graph[j].forEach((source, x) => {
            for (const i of range(inbox[x].length)) others.add(id(source, i));
          });
        });
        assert([...shared].every((x) => others.has(x)), 'every slot of a seal is in another seal');
        totals.push(shared.size);
      });
      rows.push({ n: seals.length, seed: one.seed, slots: totals.slice(0, 2), hist: new Map([...counter(totals)].sort(([a], [b]) => a - b)) });
    }
    return rows;
  }

  // analyze(docs, runs): the result of check.py. `docs`: arm -> its document; `runs`: the
  // archived books. The digest of an arm is taken over the text of its record.
  function analyze(docs, runs) {
    const tables = new Map(), counts = new Map(), digests = new Map();
    for (const arm of ARMS) {
      const [weights, count] = load(arm, docs.get(arm));
      tables.set(arm, weights);
      counts.set(arm, count);
      digests.set(arm, sha256Text(stock_text(docs.get(arm))));
    }
    const later = ln(24) + (5 / 6) * shannon([A, B]);
    return {
      sha256: digests,
      complete_runs: sum([...counts.values()].map((x) => sum([...x.values()]))),
      pairs: pair_test(tables),
      triples: triple_test(tables, counts),
      seals: overlaps(runs),
      ordinary_later_entropy: float(later),
      ordinary_later_slack: float(ln(44) - later),
    };
  }
  // "Keep displayed nats insensitive to differences in math libraries."
  function portable(x) {
    if (x instanceof Float) return float(roundTo(x.value, 12));
    if (Array.isArray(x)) return x.map(portable);
    if (x instanceof Map) return new Map([...x].map(([key, v]) => [String(key), portable(v)]));
    if (x !== null && typeof x === 'object') return new Map(Object.entries(x).map(([key, v]) => [key, portable(v)]));
    return x;
  }

  // ---- gravity.py
  // "Audit a shared entropy contrast and separately test the historical strength formula."

  // native_views(receipts, tables): "Join digests of the second execution across opening
  // arms." `receipts`: arm -> the result of views_main; `tables`: arm -> the masses of its words.
  function native_views(receipts, tables) {
    const ref = receipts.get('00');
    assert(new Set(ref.public.values()).size === 64, '64 different books in arm 00');
    for (const [arm, doc] of receipts) {
      assert(doc.arm === arm, 'the arm of a receipt');
      assert(sameSet(new Set(doc.public.keys()), new Set(tables.get(arm).keys())), 'a receipt for every word of the arm');
      assert([...doc.public].every(([w, h]) => ref.public.get(w) === h), 'the books of a word are those of arm 00');
    }
    const rows = ref.masks;
    assert(rows.length === 20 && rows.every((row) => row.length === 9), 'twenty homes, nine versions');
    assert(sameCounts(counter(rows.flat()), ref.histogram), 'the histogram of the labels');
    assert(same(rows[1].slice(0, 4), ['B', 'BC', 'BC', 'ABC']), 'home 1 holds B, then B and C, then all three from its seal');
    const both = [];
    rows.forEach((row, h) => row.forEach((s, v) => {
      if (s === 'AB') both.push([h, v + 1]);
    }));
    assert(same(both, [[4, 5], [12, 6]]), 'A and B without C at two records only');
    return rows;
  }
  // "Vary only the correlation of the first two verdicts by changing opening probabilities."
  function contrast(receipts, tables) {
    const arms = new Map(ARMS.slice(1).map((s) => [s, tables.get(s)]));
    const base = new Map(), velocity = new Map();
    for (const [s, table] of arms) {
      for (const [w, p] of table) {
        assert(!base.has(w), 'a word belongs to one arm');
        // Denominator 8 * D. r = 1/2 - t. The equal-verdict arms each have weight 3/8 - t/4.
        const equal = s[0] === s[1];
        base.set(w, scaled(equal ? 3 : 1, p));
        velocity.set(w, scaled(equal ? -2 : 2, p));
      }
    }
    assert(base.size === 64 && same(plus(...base.values()), [8 * D, 0]), '64 words of total mass one');
    const marginal = new Map();
    for (const mask of [...new Set(native_views(receipts, tables).flat())].sort()) {
      const label = (w) => ['A', 'B', 'C'].map((name, j) => (mask.includes(name) ? w.slice(3 * j, 3 * j + 3) : '')).join('');
      const p = reduce_words(base, label), v = reduce_words(velocity, label);
      const sizes = counter([...base.keys()].map(label));
      assert(new Set(sizes.values()).size === 1, 'every label has the same number of words');
      if (mask.includes('AB')) {
        // For an arbitrary mixture, the arm is known from the verdicts.
        // Every arm leaves exactly the same conditional entropy on this view.
        const per_arm = [...arms.values()].map((table) => reduce_words(table, label));
        const ordered = (x) => [...x.values()].sort(([a, b], [c, d]) => a - c || b - d);
        assert(sum(per_arm.map((x) => x.size)) === p.size, 'the labels of the four arms are apart');
        assert(per_arm.every((x) => same(ordered(x), ordered(per_arm[0]))), 'every arm has the same masses');
        if (mask === 'AB') assert(per_arm[0].size === 4 && [...per_arm[0].values()].every((x) => same(x, [D / 4, 0])), 'four labels of equal mass per arm');
      }
      if (!mask.includes('A') || !mask.includes('B')) assert([...v.values()].every((x) => same(x, [0, 0])), 'no change without both A and B');
      const real = (x) => (x[0] + R * x[1]) / (8 * D);
      const slope = -floatSum([...p].map(([i, x]) => real(v.get(i)) * ln(real(x))));
      const expected = mask.includes('AB') ? ln(3) / 2 : 0;
      assert(Math.abs(slope - expected) < 1e-12, 'the slope of the entropy');
      const initial = shannon([...p.values()].map(real));
      const end = shannon([...p].map(([i, x]) => real(plus(scaled(2, x), v.get(i))) / 2));
      const delta = end - initial;
      assert(Math.abs(delta - (mask.includes('AB') ? 0.75 * ln(3) - ln(2) : 0)) < 1e-12, 'the change of the entropy');
      marginal.set(mask, { words: p.size, completions_per_word: [...sizes.values()][0], entropy_slope: float(roundTo(slope, 12) || 0), entropy_change_to_zero_correlation: float(roundTo(delta, 12)) });
    }
    return marginal;
  }
  // "External comparator only. CODATA 2022 in SI units. No Janus mass or gravitational reading."
  // `pasts` is the value of records/hierarchy/pasts.json (hierarchy.compare).
  function comparison(pasts) {
    const h = 6.62607015e-34, c = 299792458;
    const mp = 1.67262192595e-27, ump = 0.00000000052e-27;
    const g = 6.67430e-11, ug = 0.00015e-11;
    const scale = (h * c) / (2 * Math.PI * (mp * mp));
    const raw = 2n ** 127n + 136n;
    const corrected = ratio(raw * 209n, 210n);
    const obs = scale / g;
    const pred = scale / corrected;
    // Linear uncertainty sum is a conservative propagation even with unknown covariance.
    const u = ug + (2 * pred * ump) / mp;
    const counts = new Map(pasts.checks.map((r) => [r.home, r.rank_R3]));
    assert(sameCounts(counts, new Map([[8, 127], [79, 124]])), 'the ranks of homes 8 and 79');
    return {
      CODATA_2022_inverse_coupling: float(obs),
      observed_log2: float(log2(obs)),
      historical_inverse_coupling: float(corrected),
      G_raw_SI: float(scale / ratio(raw, 1n)),
      G_corrected_SI: float(pred),
      relative_difference_ppm: float((pred / g - 1) * 1e6),
      absolute_difference_over_linear_uncertainty: float(Math.abs(pred - g) / u),
      ratio_if_local_rank_sets_G79_over_G8: float(ratio(2n ** BigInt(counts.get(8)) + 136n, 2n ** BigInt(counts.get(79)) + 136n)),
      area_per_bit_over_reduced_compton_squared: float((4 * ln(2)) / corrected),
      shared_transfer_area_slope_over_reduced_compton_squared: float((-2 * ln(3)) / corrected),
    };
  }

  // ---- beyond the law's files: what the Collider's view of this study shows
  // shown(): the one preparation the player settles on its screen: the openings 00 with the
  // three poles as seed 321 draws them. Its tape replaces the two opening directions and the
  // three requests and nothing else. `setting` is its place among the 1,728 pole settings.
  function shown() {
    const seeded = law.opening(20, 321);
    const poles = [seeded[0][1][0][1], seeded[1][1][0][1], seeded[1][1][1][1]];
    return { arm: '00', poles, setting: 144 * poles[0] + 12 * poles[1] + poles[2],
      tape: { 0: { opening: 0, requests: [1, null, null] }, 1: { opening: 0, requests: [1, 0, null] } } };
  }
  // study(docs): everything in that view that does not depend on the run on the screen.
  // `docs` (arm -> its document) defaults to the direct computation, which settles no screen.
  //   runs      the number of preparations
  //   groups    the 64 words of opening 00 by k: how many, and the probability of one word and
  //             of the whole group, as [a, b, c] for (a + b·√5)/c and as a number
  //   pairs     two replies at r = 0, for the summaries subset_parity and equal_only (the
  //             numbers pair_test measures) and parity_and_B: labels, the completions of every
  //             label, entropy, openness and their two slopes
  //   triples   triple_test as it stands
  //   three     for the summaries A and B of three replies: the completions of every label, and
  //             the changes of entropy and openness and the divergence at t = j/500, |j| < 100
  //   ceiling   the largest H + Ω of a summary of three replies at the reference's mean of k
  function study(docs = new Map(ARMS.map((arm) => [arm, direct(arm)]))) {
    const tables = new Map(), counts = new Map();
    for (const arm of ARMS) {
      const [weights, count] = load(arm, docs.get(arm));
      tables.set(arm, weights);
      counts.set(arm, count);
    }
    const measured = pair_test(tables), triples = triple_test(tables, counts);
    const ref = tables.get('00');
    const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
    const lowest = ([a, b], d) => {
      const g = gcd(gcd(a, b), d);
      return [a / g, b / g, d / g];
    };
    const real = (x, d) => (x[0] + R * x[1]) / d;
    const groups = range(4).map((count) => {
      const words = [...ref.keys()].filter((w) => k(w) === count), each = ref.get(words[0]), group = scaled(words.length, each);
      assert(words.every((w) => same(ref.get(w), each)), 'the words of a group have one mass');
      return { k: count, words: words.length, each: lowest(each, D), group: lowest(group, D), each_value: real(each, D), group_value: real(group, D) };
    });
    const [rr, vv] = pair_masses(tables);
    const pairs = {};
    for (const [name, label] of [['subset_parity', parity], ['equal_only', (w) => parity(w) === 0], ['parity_and_B', (w) => `${parity(w)} ${w.slice(3, 5)}`]]) {
      const completions = counter([...rr.keys()].map(label)), p = reduce_words(rr, label), v = reduce_words(vv, label), keys = [...p.keys()];
      const share = (i) => real(p.get(i), 4 * D), speed = (i) => real(v.get(i), 4 * D);
      pairs[name] = {
        labels: p.size,
        completions: sorted([...completions.values()]),
        H: shannon(keys.map(share)),
        openness: floatSum(keys.map((i) => share(i) * ln(completions.get(i)))),
        H_slope: -floatSum(keys.map((i) => speed(i) * ln(share(i)))),
        openness_slope: floatSum(keys.map((i) => speed(i) * ln(completions.get(i)))),
      };
      const m = measured[name];
      if (m) assert(m.labels === p.size && ['H', 'openness', 'H_slope', 'openness_slope'].every((key) => pairs[name][key] === m[key].value), 'the numbers pair_test measures');
    }
    const three = {};
    for (const [site, index] of [['A', 0], ['B', 3]]) {
      const label = (w) => `${k(w)} ${w.slice(index, index + 2)}`;
      three[site] = {
        completions: sorted([...counter([...ref.keys()].map(label)).values()]),
        curve: range(-99, 100).map((j) => ({ t: j / 500, ...triples.projections[site].at(j / 500) })),
      };
    }
    // The ceiling of H + Ω at a fixed mean of k. For every distribution p over the values of a
    // summary, H + Ω = ln(8/a³) + β·⟨k⟩ − KL(p ‖ reference), with β = ln(a/b): the reference
    // reaches the ceiling at its own mean of k, 3b. ln 64 is what 64 words of equal probability give.
    const beta = ln(A / B), mean = floatSum(groups.map((g) => g.k * g.group_value));
    const ceiling = { beta, mean_k: mean, value: ln(8 / A ** 3) + beta * mean, uniform: ln(64) };
    return { runs: sum([...counts.values()].map((x) => sum([...x.values()]))), groups, pairs, triples, three, ceiling };
  }

  // The text of the record of an arm (records/entropy/<arm>.json) from its document, and of
  // the other records (views<arm>.json, results.json, gravity.json) from their values:
  // text(views_main(arm)), text(portable(analyze(docs, runs))),
  // text({ janus: contrast(receipts, tables), external: comparison(pasts) }).
  const stock_text = (doc) => dumps(doc) + '\n';
  const text = (value) => dumps(sortedKeys(value), { indent: 2 }) + '\n';

  return { ARMS, D, R, A, B, head, start, tape, triple, word: wordOf, run, direct, first, books, public: publicRecord, labels, receipt, views_main,
    times: mul, plus, scaled, pole, load, signs, k, parity, reduce_words, entropy: shannon, measure, pair_masses, pair_test, triple_test, overlaps, analyze, portable,
    native_views, contrast, comparison, shown, study, stock_text, text };
})();

// --- survey/collect.py, audit.py, fisher.py, tensor.py, interval.py, ceiling.py ---------------------------
// "Collect the actual Janus replies before evaluating any geometric response."
//
// On 20 homes with seed 321 and schedule 2, four pages have fixed questions: A and B are the
// first replies of homes 0 and 1, U and V their second replies. A and B answer the request 1.
// A setting names the requests of U and V: 00, 01, 10 or 11. An arm is the pair of opening
// directions of homes 0 and 1: 11, 12, 21 or 22. For each arm the experimenter gives each
// first reply the pole 1 or 2 and each second reply each of the 12 poles, and settles the
// screen: 4·4·12² = 2,304 preparations per setting. Every other input stays as the seed
// draws it. The word of a run is the twelve signs "xyw xyw xyw xyw" of A, B, U and V.
//
// Each namespace of the result is one file of the law's folder survey/ and keeps its function
// names. Where a file of the law reads a record, the function here takes the value from its
// caller: `audit.channel` and `audit.analyze` the documents of the settings. A Fraction of
// Python is a Fraction here, and a number a + b·√5 a pair. A float is made only where Python
// makes one, by the same operations in the same order.
export const survey = (() => {
  const SETTINGS = ['00', '01', '10', '11'];
  const ARMS = ['11', '12', '21', '22'];
  const DEN = 4 * 40 ** 2;
  const ORDERING = '11,12,21,22 openings then first poles 1..2 twice then second poles 0..11 twice, last varies fastest';
  const COLUMNS = 'A B U V as xyw, requests 1,1 then setting';
  // The three readers of the record, each with the first of its versions that is read.
  const READERS = [[4, 5], [12, 6], [19, 9]];
  // A, B, U and V as [author, reply].
  const SLOTS = [[0, 0], [1, 0], [0, 1], [1, 1]];
  const NAMES = 'ABUV';
  const { times, plus, scaled, pole } = entropy;
  const F = fraction, ZERO = F(0), ONE = F(1);
  const total = (list) => list.reduce((s, x) => s.add(x), ZERO);
  const sameValue = (a, b) => dumps(sortedKeys(a)) === dumps(sortedKeys(b));

  // ---- collect.py

  const registered = (setting) => {
    if (!SETTINGS.includes(setting)) throw new ValueError('Use enabled assertions and a registered setting.');
  };
  // The contacts of the screen of 20 homes: the experimenter's side, as collect.py takes them.
  let near20 = null;
  const contacts = () => {
    if (near20 === null) {
      const { across } = kernelScreen(false, 0);
      near20 = range(20).map((h) => [across[3 * h], across[3 * h + 1], across[3 * h + 2]]);
    }
    return near20;
  };
  // delivered(seals): "Recover addressed replies either from original seals or from a delivered prefix."
  // `seals` is a book, origin -> seal. A seal holds the three pages of its author and, per
  // contact, the start of that contact's replies up to its reply to the author. Returns the
  // pages A, B, U and V, with null for a page that no seal of the book holds.
  function delivered(seals) {
    const near = contacts(), seen = new Map();
    const add = (author, prefix) => {
      if (author !== 0 && author !== 1) return;
      prefix.slice(0, 2).forEach((p, k) => {
        const key = 2 * k + author;
        if (!seen.has(key)) seen.set(key, p);
        assert(same(seen.get(key), p), 'every copy of a reply is the same page');
      });
    };
    for (const [h, [own, heard]] of seals) {
      add(h, own);
      assert(near[h].length === heard.length, 'one receipt per contact');
      near[h].forEach((j, k) => add(j, heard[k]));
    }
    return SLOTS.map(([author, k]) => seen.get(2 * k + author) ?? null);
  }
  // The preparations of a setting in the order of the record, each as [arm, f, g, u, v]: the
  // opening pair, the poles of A and B, the poles of U and V. `place` is the index in that order.
  function preparations() {
    const out = [];
    for (const arm of ARMS) for (const f of [1, 2]) for (const g of [1, 2]) for (const u of range(12)) for (const v of range(12)) out.push([arm, f, g, u, v]);
    return out;
  }
  const place = ([arm, f, g, u, v]) => (((ARMS.indexOf(arm) * 2 + f - 1) * 2 + g - 1) * 12 + u) * 12 + v;
  // The private input of every home in one preparation: homes 0 and 1 open on the two
  // directions of the arm and are asked 1, with the poles f and g; their second requests are
  // those of the setting, with the poles u and v. Every other input is as seed 321 draws it.
  function start(setting, [arm, f, g, u, v], seeded = law.opening(20, 321)) {
    registered(setting);
    const [q, r] = [...setting].map(Number);
    const out = seeded.slice();
    out[0] = [Number(arm[0]), [[1, f], [q, u], seeded[0][1][2]]];
    out[1] = [Number(arm[1]), [[1, g], [r, v], seeded[1][1][2]]];
    return out;
  }
  const wordOf = (pages) => pages.map(([x, , y, w]) => [x, y, w].map((s) => (s === 1 ? '+' : '-')).join('')).join('');
  // Beyond the law's file: the four pages from the inputs of their two authors alone, by the
  // law's own response (law.replies). The second reply of a home starts from the direction
  // its first reply left.
  function pagesOf(begin) {
    const a = law.replies(begin[0]), b = law.replies(begin[1]);
    return [a[0], b[0], a[1], b[1]];
  }
  // What audit.channel requires of the masks of a record: home 4 holds A, B and U at its
  // version 5 and home 12 at its version 6, each holds all four pages from its next version
  // on, and home 19 holds all four at its version 9.
  const masksOf = () => new Map(READERS.flatMap(([h, first]) => range(first, 10).map((t) => [`${h}.${t}`, h !== 19 && t === first ? 'ABU' : 'ABUV'])));

  // collect.run(setting): the 2,304 settlements of one setting. On each, every home has the
  // versions 1 to 9 and every last book holds the same 20 seals. The four pages are read from
  // the last book of home 19, and again from the book of each reader at each of its versions
  // read; `masks` names the pages a reader holds there, the same in every preparation.
  // Returns the document of records/survey/<setting>.json.
  // `each(preparation, run, start, pages)` is called with every settled screen and its input.
  // With `direct`, beyond the law's file, no screen is settled: the pages follow from the
  // inputs of homes 0 and 1, and `masks` is what audit.channel requires of a record.
  function run(setting, { direct = false, each = null } = {}) {
    registered(setting);
    const seeded = law.opening(20, 321);
    const [q, r] = [...setting].map(Number);
    const masks = direct ? masksOf() : new Map(), words = [];
    for (const preparation of preparations()) {
      const begin = start(setting, preparation, seeded);
      let pages;
      if (direct) pages = pagesOf(begin);
      else {
        const settled = law.run(0, begin, 2);
        assert(settled.clocks.every((c) => same(c, range(1, 10))), 'every home has the versions 1 to 9');
        const final = bookOf(settled, 19, -1);
        assert(final.size === 20 && settled.books.every((_, h) => sameBook(bookOf(settled, h, -1), final)), 'every last book holds the same 20 seals');
        pages = delivered(final);
        assert(pages.every((p) => p !== null) && same(pages.map((p) => p[1]), [1, 1, q, r]), 'the requests are 1, 1 and those of the setting');
        assert(pages.every(([x, , y, w]) => w === x * y && Math.abs(x) === 1 && Math.abs(y) === 1), 'two signs and their product');
        for (const [h, first] of READERS) {
          for (const version of range(first, 10)) {
            const items = delivered(bookOf(settled, h, version - 4));
            const mask = [...NAMES].filter((_, i) => items[i]).join(''), key = `${h}.${version}`;
            if (!masks.has(key)) masks.set(key, mask);
            assert(masks.get(key) === mask, 'a reader holds the same pages in every preparation');
            assert(items.every((a, i) => a === null || same(a, pages[i])), 'a delivered page is the page of the last book');
          }
        }
        if (each) each(preparation, settled, begin, pages);
      }
      words.push(wordOf(pages));
    }
    return { setting, seed: 321, homes: 20, order: 2, words, ordering: ORDERING, columns: COLUMNS, masks };
  }
  // Beyond the law's file: the same document without settling a screen.
  const direct = (setting) => run(setting, { direct: true });
  // The text of records/survey/<setting>.json from the document of a setting.
  const receipt_text = (doc) => dumps(doc) + '\n';

  // ---- audit.py
  // "Recover the two fresh channels from delivered pages, then test their survey geometry."

  const sign = (c) => (c === '+' ? 1 : -1);
  // "Numerator of 1 + prod * contrast, in tenths."
  const factors = (s, prod) => (s === '1' ? [10 + 10 * prod, 0] : [10, 2 * prod]);
  function projected(weighted, f) {
    const result = new Map();
    for (const [w, x] of weighted) result.set(f(w), plus(result.get(f(w)) ?? [0, 0], x));
    return result;
  }
  const sameTable = (a, b) => a.size === b.size && [...a].every(([key, x]) => b.has(key) && same(x, b.get(key)));
  // The first lines of channel: the head and the masks of a document, and per arm the mass of
  // every word as the coefficients of 1 and √5 over 6400, under the law's weights for the
  // poles of U and V and equal weight for the poles of A and B.
  function masses(setting, doc) {
    registered(setting);
    const { words, masks, ...rest } = doc;
    assert(sameValue(masks, masksOf()), 'the pages each reader holds at each of its versions read');
    assert(sameValue(rest, { setting, seed: 321, homes: 20, order: 2, ordering: ORDERING, columns: COLUMNS }), 'the head of the document');
    const groups = new Map(ARMS.map((s) => [s, new Map()]));
    const [q, r] = [...setting].map(Number);
    const all = preparations();
    assert(Array.isArray(words) && words.length === all.length, 'one word per preparation');
    all.forEach(([s, f, g, u, v], i) => {
      const w = words[i];
      assert(typeof w === 'string' && w.length === 12 && /^[+-]*$/.test(w), 'twelve signs');
      assert([0, 3, 6, 9].every((k) => (w[k] === w[k + 1]) === (w[k + 2] === '+')), 'the third sign of a page is the product of its two signs');
      assert((w[2] === '+') === (s[0] === '1') && (w[5] === '+') === (s[1] === '1'), 'the opening of a home fixes the verdict of its first reply');
      assert((w[1] === '+') === (f === 1) && (w[4] === '+') === (g === 1), 'the pole of a first reply fixes its second sign');
      const dist = groups.get(s);
      dist.set(w, plus(dist.get(w) ?? [0, 0], times(pole(q, u), pole(r, v))));
    });
    return groups;
  }
  // channel(setting, doc): the checks of one setting on its document, and what the audit keeps.
  function channel(setting, doc) {
    const groups = masses(setting, doc);
    const correlations = new Map();
    for (const [s, dist] of groups) {
      assert(same(plus(...dist.values()), [DEN, 0]), 'the masses of an arm add up to one');
      assert(dist.size === 64 / 2 ** [...setting].filter((c) => c === '1').length, 'the number of different words of an arm');
      for (const [w, x] of dist) {
        assert(same(x, times(factors(setting[0], sign(w[2]) * sign(w[8])), factors(setting[1], sign(w[5]) * sign(w[11])))), 'the mass of a word follows from the two products of a first and a later verdict');
      }
      correlations.set(s, plus(...[...dist].map(([w, x]) => scaled(sign(w[2]) * sign(w[5]) * sign(w[8]) * sign(w[11]), x))));
    }
    assert(new Set([...correlations.values()].map(String)).size === 1, 'every arm has the same mean of the product of the four verdicts');
    const expected = { '00': [DEN / 5, 0], '01': [0, DEN / 5], '10': [0, DEN / 5], '11': [DEN, 0] };
    assert(same(correlations.get('11'), expected[setting]), 'the mean of the product of the four verdicts');
    // "Average over the two possible sign orientations of each match class."
    const both = (i, j, retain) => projected(new Map([i, j].flatMap((s) => [...groups.get(s)])), retain);
    assert(sameTable(both('11', '22', (w) => w.slice(6, 9)), both('12', '21', (w) => w.slice(6, 9))), 'U alone is the same for matching and mismatching openings');
    assert(sameTable(both('11', '22', (w) => w.slice(9)), both('12', '21', (w) => w.slice(9))), 'V alone is the same for matching and mismatching openings');
    return {
      trials: doc.words.length,
      sha256: sha256Text(receipt_text(doc)),
      available: doc.masks,
      joint_words_per_arm: groups.get('11').size,
      signed_product_over_6400: correlations.get('11'),
    };
  }
  // analyze(docs): the result of audit.py. `docs`: setting -> its document. The digest of a
  // setting is taken over the text of its record.
  function analyze(docs) {
    const settings = new Map(SETTINGS.map((s) => [s, channel(s, docs.get(s))]));
    const ordinary = F(1, 6);
    const [n, d] = interval_rational(ordinary);
    for (const z of [F(0), F(1, 3), F(1, 2), F(9, 10)]) {
      const [R, R1, R2] = curvature(ordinary, z);
      const x = z.mul(z);
      const b = n.mul(d.d()).sub(n.d().mul(d));
      assert(n.at(x).div(d.at(x)).eq(R), 'the scalar as a quotient of two polynomials');
      assert(F(-2).mul(z).mul(b.at(x)).div(d.at(x).pow(2)).eq(R1), 'its first derivative');
      assert(F(-2).mul(b.at(x)).div(d.at(x).pow(2)).sub(F(4).mul(x).mul(b.d().mul(d).sub(b.mul(2).mul(d.d())).at(x)).div(d.at(x).pow(3))).eq(R2), 'its second derivative');
    }
    const ref = test_calibration(ordinary, F(1, 2));
    const unit = test_calibration(ordinary, F(1, 3));
    const slopes = ref.minus_dR_dz.value / unit.minus_dR_dz.value;
    assert(slopes > ln(3) / ln(2), 'the ratio of the two slopes is above ln 3 / ln 2');
    return {
      complete_runs: sum([...settings.values()].map((m) => m.trials)),
      channels: settings,
      single_reference: transfer_test(),
      local_ceiling: ceiling_certificate(),
      curvature_checks: [unit, ref, test_calibration(F(1, 2), F(1, 2)), test_calibration(F(1, 100), F(1, 2))],
      interval_proof: interval_certificate(),
      area_slope_ratio: float(slopes),
      target_ratio: float(ln(3) / ln(2)),
      held_out_residual: float(ref.score_slope.value - slopes * unit.score_slope.value),
    };
  }
  // The text of records/survey/results.json is text(analyze(docs)).
  const text = (value) => dumps(sortedKeys(value), { indent: 2 }) + '\n';

  // ---- fisher.py
  // "Exact scalar curvature of the three-parameter labelled sign experiment."
  // A Taylor series is the list of its first coefficients, each a Fraction.

  const multiply = (x, y) => range(Math.min(x.length, y.length)).map((k) => total(range(k + 1).map((i) => x[i].mul(y[k - i]))));
  // "Divide Taylor series at a regular point, including the constant term."
  function quotient(x, y) {
    const result = [];
    for (const k of range(Math.min(x.length, y.length))) result.push(x[k].sub(total(range(1, k + 1).map((i) => result[k - i].mul(y[i])))).div(y[0]));
    return result;
  }
  const slope = (x) => range(1, x.length).map((k) => x[k].mul(k));
  // "Return scalar curvature, first and second z derivatives, and diagonal metric."
  function curvature(h, z) {
    h = F(h);
    z = F(z);
    const mix = [[ONE, h], [F(1, 5), ONE.sub(h)]];
    const A = [ZERO, ZERO, ZERO, ZERO], C = [ZERO, ZERO, ZERO, ZERO];
    for (const [i, p] of mix) {
      for (const [j, q] of mix) {
        // "i,j are squared reliabilities. Variable is delta z."
        const ij = i.mul(j);
        const den = [ONE.sub(ij.mul(z).mul(z)), F(-2).mul(ij).mul(z), ij.neg(), ZERO];
        quotient([p.mul(q).mul(i), ZERO, ZERO, ZERO], den).forEach((u, k) => {
          A[k] = A[k].add(u);
          C[k] = C[k].add(j.mul(u));
        });
      }
    }
    const cross = multiply([z, ONE, ZERO, ZERO], C);
    const low = A.map((x, k) => x.sub(cross[k])), high = A.map((x, k) => x.add(cross[k]));
    const [alpha, beta, gamma] = [low, high, C].map((series) => quotient(slope(series), series));
    const products = [multiply(alpha, alpha), multiply(beta, beta), multiply(alpha, beta), multiply(alpha, gamma), multiply(beta, gamma)];
    assert(products.every((p) => p.length === products[0].length), 'series of one length');
    const num = products[0].map((a, k) => a.add(products[1][k]).sub(products[2][k]).sub(products[3][k]).sub(products[4][k]));
    const [r, dr, half] = quotient(num, C.map((c) => c.mul(2)));
    return [r, dr, half.mul(2), [low[0], high[0], C[0]]];
  }
  function test_calibration(h, z) {
    h = F(h);
    z = F(z);
    const [r, dr, ddr, metric] = curvature(h, z);
    const ds = atanh(z.float());
    assert(dr.n !== 0n, 'the scalar changes along z');
    const gain = -ds / dr.float();
    return {
      h: h.toString(),
      z: z.toString(),
      scalar: float(r.float()),
      minus_dR_dz: float(dr.neg().float()),
      exact_minus_dR_dz: dr.neg().toString(),
      second: float(ddr.float()),
      metric: metric.map(String),
      score_slope: float(ds),
      area_coefficient: float(((2 * Math.PI) / 15) * dr.float()),
      gain_for_negative_scalar: float(gain),
      objective_second: float(-1 / ONE.sub(z.mul(z)).float() - gain * ddr.float()),
    };
  }

  // ---- tensor.py
  // "Full Fisher tensor and directional derivatives directly from the channel probabilities."
  // A number a + b·√5 with rational a and b is the pair [a, b] of two Fractions. A tensor of
  // rank two is the list of its 9 entries, (a, b) at 3a + b; one of rank three the list of
  // its 27, (a, b, c) at 9a + 3b + c.

  const DIMS = [0, 1, 2];
  const qtimes = ([a, b], [c, d]) => [a.mul(c).add(b.mul(d).mul(5)), a.mul(d).add(b.mul(c))];
  const qscaled = (t, x) => [x[0].mul(t), x[1].mul(t)];
  const qplus = (...xs) => [total(xs.map((x) => x[0])), total(xs.map((x) => x[1]))];
  const inverse = ([a, b]) => qscaled(ONE.div(a.mul(a).sub(b.mul(b).mul(5))), [a, b.neg()]);
  function tensor_rational(z) {
    assert(z[1].n === 0n, 'no part with √5');
    return z[0];
  }
  function invert(g) {
    const rows = DIMS.map((i) => [...DIMS.map((j) => g[3 * i + j]), ...DIMS.map((j) => (i === j ? ONE : ZERO))]);
    for (const i of DIMS) {
      const pivot = rows[i][i];
      assert(pivot.sign() > 0, 'a positive pivot');
      rows[i] = rows[i].map((v) => v.div(pivot));
      for (const j of DIMS) {
        if (i === j) continue;
        const factor = rows[j][i];
        rows[j] = rows[j].map((a, k) => a.sub(factor.mul(rows[i][k])));
      }
    }
    return DIMS.flatMap((i) => DIMS.map((j) => rows[i][j + 3]));
  }
  // "Exact changes through second order of the metric and the symmetric cubic tensor."
  function derivatives(point, direction, h) {
    assert(point.length === 3 && direction.length === 3, 'three coordinates');
    const here = point.map((c) => F(c)), along = direction.map((c) => F(c));
    h = F(h);
    const none = [ZERO, ZERO];
    const g = new Array(9).fill(none), T = new Array(27).fill(none), dT = new Array(27).fill(none), ddT = new Array(27).fill(none);
    const mix = [[[ONE, ZERO], h], [[ZERO, F(1, 5)], ONE.sub(h)]];
    for (const [i, p] of mix) for (const [j, q] of mix) for (const u of [1, -1]) for (const v of [1, -1]) {
      if (p.mul(q).n === 0n) continue;
      const w = [qscaled(F(u), i), qscaled(F(v), j), qscaled(F(u * v), qtimes(i, j))];
      const n = qplus([ONE, ZERO], ...here.map((c, k) => qscaled(c, w[k])));
      const dn = qplus(...along.map((c, k) => qscaled(c, w[k])));
      const rec = inverse(n);
      const rate = qscaled(F(-2), qtimes(rec, dn));
      const second = qscaled(F(3, 2), qtimes(rate, rate));
      const share = p.mul(q).div(4);
      for (const a of DIMS) for (const b of DIMS) {
        const dyad = qscaled(share, qtimes(rec, qtimes(w[a], w[b])));
        g[3 * a + b] = qplus(g[3 * a + b], dyad);
        for (const c of DIMS) {
          const cube = qscaled(F(-1), qtimes(dyad, qtimes(rec, w[c]))), key = 9 * a + 3 * b + c;
          T[key] = qplus(T[key], cube);
          dT[key] = qplus(dT[key], qtimes(rate, cube));
          ddT[key] = qplus(ddT[key], qtimes(second, cube));
        }
      }
    }
    return [g, T, dT, ddT].map((tensor) => tensor.map(tensor_rational));
  }
  // "With inv = g inverse, R = (squared norm of T − squared norm of its trace)/4."
  function full(point, direction, h = F(1, 6)) {
    const along = direction.map((c) => F(c));
    const [g, T, dT] = derivatives(point, direction, h);
    const inv = invert(g);
    const dg = range(9).map((ab) => total(DIMS.map((c) => T[3 * ab + c].mul(along[c]))));
    const dinv = range(9).map((ab) => total(range(9).map((ij) => inv[3 * Math.floor(ab / 3) + Math.floor(ij / 3)].mul(dg[ij]).mul(inv[3 * (ij % 3) + (ab % 3)]))).neg());
    let r = ZERO, dr = ZERO;
    for (const abc of range(27)) {
      for (const ijk of range(27)) {
        const a = Math.floor(abc / 9), b = Math.floor(abc / 3) % 3, c = abc % 3, i = Math.floor(ijk / 9), j = Math.floor(ijk / 3) % 3, k = ijk % 3;
        const s = 3 * a + i, t = 3 * b + j, w = 3 * c + k;
        const height = inv[s].mul(inv[t]).mul(inv[w]);
        const dh = dinv[s].mul(inv[t]).mul(inv[w]).add(inv[s].mul(dinv[t]).mul(inv[w])).add(inv[s].mul(inv[t]).mul(dinv[w]));
        // a term with both factors zero adds nothing to either sum
        if (height.n === 0n && dh.n === 0n) continue;
        const aic = 9 * a + 3 * i + c, bjk = 9 * b + 3 * j + k;
        const norm = T[abc].mul(T[ijk]).sub(T[aic].mul(T[bjk]));
        const change = dT[abc].mul(T[ijk]).add(T[abc].mul(dT[ijk])).sub(dT[aic].mul(T[bjk])).sub(T[aic].mul(dT[bjk]));
        r = r.add(height.mul(norm));
        dr = dr.add(dh.mul(norm).add(height.mul(change)));
      }
    }
    return [r.div(4), dr.div(4)];
  }
  function transfer_test() {
    // "Coordinates of the 11,12,21,22 mixture (3,1,1,2)/7."
    const point = [F(1, 7), F(1, 7), F(3, 7)];
    const [base, a] = full(point, [0, -2, -2]); // "11 to 12"
    const [other, b] = full(point, [2, 0, -2]); // "22 to 12"
    assert(base.eq(other) && a.sign() > 0 && a.lt(b), 'one scalar at the reference, and the two slopes in order');
    // "Exact cancellation of the area coefficient on a realizable two-sided transfer."
    const v = [b.neg().div(a.add(b)), b.sub(a).div(a.add(b)), ZERO, a.div(a.add(b))];
    assert(total(v).n === 0n, 'the transfer keeps the total');
    const mixture = [F(3, 7), F(1, 7), F(1, 7), F(2, 7)];
    assert(v.every((u, k) => mixture[k].gt(u.abs().div(4))), 'a quarter of the transfer leaves a mixture on both sides');
    const dxyz = [[1, 1, -1, -1], [1, -1, 1, -1], [1, -1, -1, 1]].map((column) => total(column.map((si, k) => v[k].mul(si))));
    const [again, change] = full(point, dxyz);
    assert(again.eq(base) && change.n === 0n, 'the scalar does not change along the transfer');
    const slopes = a.div(b).float();
    return {
      transfer: v.map(String),
      scalar: float(base.float()),
      d11_to_12: a.toString(),
      d22_to_12: b.toString(),
      ratio: float(slopes),
      target: float(ln(3) / ln(2)),
      residual_after_binary_calibration: float(ln(3) - slopes * ln(2)),
      minimum_common_error: float((b.float() * ln(3) - a.float() * ln(2)) / a.add(b).float()),
    };
  }
  // "Independently contract the raised cubic through second order along a line."
  function quadratic(point, direction, h = F(1, 6)) {
    const along = direction.map((c) => F(c));
    const [g, t, dt, ddt] = derivatives(point, direction, h);
    const dot = (a, b) => range(9).map((ij) => total(DIMS.map((k) => a[3 * Math.floor(ij / 3) + k].mul(b[3 * k + (ij % 3)]))));
    const grad = (c) => range(9).map((ij) => total(DIMS.map((k) => c[3 * ij + k].mul(along[k]))));
    // "Series coefficients include the factorial denominators."
    const a = invert(g);
    const left = dot(a, grad(t));
    const b = dot(left, a).map((x) => x.neg());
    const x = dot(left, b), y = dot(a, dot(grad(dt), a));
    const c = range(9).map((k) => x[k].neg().sub(y[k].div(2)));
    const ig = [a, b, c];
    const cubic = [t, dt, ddt.map((v) => v.div(2))];
    const raised = DIMS.map((n) => range(27).map((ijk) => total(range(n + 1).flatMap((r) => DIMS.map((m) => ig[r][3 * Math.floor(ijk / 9) + m].mul(cubic[n - r][9 * m + (ijk % 9)]))))));
    const coefficient = (n) => {
      let answer = ZERO;
      for (const r of range(n + 1)) {
        for (const s of range(n - r + 1)) {
          const d = raised[s], e = raised[n - r - s];
          for (const i of DIMS) for (const j of DIMS) for (const k of DIMS) for (const m of DIMS) {
            answer = answer.add(ig[r][3 * j + k].mul(d[9 * i + 3 * j + m].mul(e[9 * m + 3 * k + i]).sub(d[12 * i + m].mul(e[9 * m + 3 * j + k]))));
          }
        }
      }
      return answer.div(4);
    };
    return [coefficient(0), coefficient(1), coefficient(2).mul(2)];
  }

  // ---- interval.py
  // "Exact interval test for the sign and second variation of the labelled Fisher ruler."

  const PASCAL = [[1n]];
  // math.comb(n, k).
  const comb = (n, k) => {
    if (k < 0 || k > n) return 0n;
    while (PASCAL.length <= n) {
      const above = PASCAL[PASCAL.length - 1];
      PASCAL.push(range(above.length + 1).map((i) => (above[i - 1] ?? 0n) + (above[i] ?? 0n)));
    }
    return PASCAL[n][k];
  };
  // "Polynomial in x = z squared, constant term first." The coefficients are Fractions; a zero
  // at the end is dropped. Poly.of(2, -2) is Poly(2, -2) of Python.
  class Poly {
    constructor(values) {
      let n = values.length;
      while (n > 1 && values[n - 1].n === 0n) n--;
      this.c = n === values.length ? values : values.slice(0, n);
    }
    static of(...values) {
      return new Poly(values.map((v) => F(v)));
    }
    get length() {
      return this.c.length;
    }
    add(other) {
      const o = other instanceof Poly ? other : Poly.of(other);
      return new Poly(range(Math.max(this.c.length, o.c.length)).map((i) => (this.c[i] ?? ZERO).add(o.c[i] ?? ZERO)));
    }
    mul(other) {
      const o = other instanceof Poly ? other : Poly.of(other);
      const out = new Array(this.c.length + o.c.length - 1).fill(ZERO);
      this.c.forEach((a, i) => {
        if (a.n !== 0n) o.c.forEach((b, j) => {
          out[i + j] = out[i + j].add(a.mul(b));
        });
      });
      return new Poly(out);
    }
    sub(other) {
      return this.add((other instanceof Poly ? other : Poly.of(other)).mul(-1));
    }
    d() {
      return this.c.length > 1 ? new Poly(this.c.slice(1).map((x, i) => x.mul(i + 1))) : Poly.of(0);
    }
    at(x) {
      const point = F(x);
      let power = ONE, value = ZERO;
      for (const a of this.c) {
        value = value.add(a.mul(power));
        power = power.mul(point);
      }
      return value;
    }
    // "Check coefficients of (1+u)^degree f(limit*u/(1+u)), including the endpoint."
    positive(limit) {
      const n = this.c.length - 1, powers = [ONE];
      for (const i of range(1, n + 1)) powers.push(powers[i - 1].mul(limit));
      for (const j of range(n + 1)) assert(total(range(j + 1).map((i) => this.c[i].mul(powers[i]).mul(comb(n - i, j - i)))).sign() > 0, 'a positive coefficient');
      return n + 1;
    }
  }
  // "Return the scalar as a rational function of x using the two metric sums."
  function interval_rational(h) {
    h = F(h);
    const x = Poly.of(0, 1);
    const mix = [[ONE, h], [F(1, 5), ONE.sub(h)]];
    const parts = [ONE, F(1, 5), F(1, 25)].map((r) => [r, Poly.of(1, r.neg())]);
    const D = parts[0][1].mul(parts[1][1]).mul(parts[2][1]);
    let P = Poly.of(0), Q = Poly.of(0);
    for (const [i, p] of mix) {
      for (const [j, q] of mix) {
        let term = Poly.of(i.mul(p).mul(q));
        for (const [k, fac] of parts) if (!k.eq(i.mul(j))) term = term.mul(fac);
        P = P.add(term);
        Q = Q.add(term.mul(j));
      }
    }
    const S = P.mul(P).sub(x.mul(Q).mul(Q));
    const L = S.d().mul(D).sub(S.mul(2).mul(D.d()));
    const M = Q.d().mul(D).sub(Q.mul(D.d()));
    const J = P.mul(Q.add(x.mul(2).mul(Q.d()))).sub(x.mul(2).mul(Q).mul(P.d()));
    return [
      x.mul(L).mul(L).mul(Q).add(J.mul(3).mul(J).mul(D).mul(D).mul(Q)).sub(x.mul(4).mul(L).mul(M).mul(S)),
      Q.mul(2).mul(Q).mul(D).mul(S).mul(S),
    ];
  }
  function interval_certificate() {
    const [n, d] = interval_rational(F(1, 6));
    // "f=-dR/dx = b/d². For c use 2(1-x) f' - f = c/d³."
    const b = n.mul(d.d()).sub(n.d().mul(d));
    const c = Poly.of(2, -2).mul(b.d().mul(d).sub(b.mul(2).mul(d.d()))).sub(b.mul(d));
    const limit = F(9, 10);
    return { through_z_squared: limit.toString(), positive_coefficients: [d, b, c].map((p) => p.positive(limit)) };
  }

  // ---- ceiling.py
  // "Strict local ceiling for an interval of fixed gains on the masked survey."

  const H = F(1, 6);
  const LO = F(1997, 2000), HI = F(4999, 5000);
  const Z = Poly.of(0, 1);
  const factorial = (n) => range(1, n + 1).reduce((p, k) => p * BigInt(k), 1n);
  function product_poly(items) {
    let out = Poly.of(1);
    for (const item of items) out = out.mul(item);
    return out;
  }
  // "Divide by (1-x)^count, checking each remainder exactly."
  function remove_endpoint(p, count) {
    for (let step = 0; step < count; step++) {
      assert(total(p.c).n === 0n, 'the polynomial vanishes at 1');
      const sums = [];
      let s = ZERO;
      for (const a of p.c) sums.push(s = s.add(a));
      p = new Poly(sums.slice(0, -1));
    }
    return p;
  }
  // The two polynomials that axial and small_gain start from: the numerator and the
  // denominator of the scalar without their zeros at the endpoint, and from them b and c.
  function axis() {
    const [n, d] = interval_rational(H).map((p) => remove_endpoint(p, 3));
    const b = n.d().mul(d).sub(n.mul(d.d()));
    const c = b.mul(2).mul(d).add(Z.mul(4).mul(b.d().mul(d).sub(b.mul(2).mul(d.d()))));
    return [d, c];
  }
  function axial() {
    const [d, c] = axis();
    // "d>0 and -971000 < Rzz < 0 on 0 ≤ z² ≤ 1."
    const proof = [d, c.add(d.mul(971000).mul(d).mul(d)), c.mul(-1)].map((p) => p.positive(ONE));
    assert(ONE.div(ONE.sub(LO.mul(LO))).gt(F(971000, 3500)), 'the entropy term is the larger one at the lower end');
    // "atanh(LO) < 3.6 by a truncated lower bound on exp(7.2)."
    assert(total(range(20).map((i) => F(36, 5).pow(i).div(factorial(i)))).gt(ONE.add(LO).div(ONE.sub(LO))), 'atanh at the lower end is below 3.6');
    assert(curvature(H, LO)[1].neg().div(3800).gt(F(18, 5)), 'the first derivative is positive at the lower end for the smallest gain');
    // "atanh(HI) > 13/3 since ln(2)=2 atanh(1/3)>2/3."
    assert(ONE.add(HI).div(ONE.sub(HI)).gt(2 ** 13) && curvature(H, HI)[1].neg().div(3500).lt(F(13, 3)), 'the first derivative is negative at the upper end for the largest gain');
    return proof;
  }
  function small_gain() {
    // "At the largest gain 1/4000, B(z)=atanh(z)+R'(z)/4000 has B' of sign p(z²)."
    const [d, c] = axis();
    const p = d.mul(4000).mul(d).mul(d).add(Poly.of(1, -1).mul(c));
    const signs = [];
    for (const j of range(p.length)) {
      const t = total(range(j + 1).map((i) => p.c[i].mul(comb(p.length - 1 - i, j - i))));
      assert(t.n !== 0n, 'no coefficient is zero');
      signs.push(t.n > 0n ? '+' : '-');
    }
    assert(signs.join('') === '+'.repeat(34) + '-'.repeat(8) + '+', 'the signs of the coefficients change twice');
    const lo = F(9974, 10000), hi = F(9975, 10000);
    assert(p.at(0).sign() > 0 && p.at(lo.mul(lo)).sign() < 0 && p.at(hi.mul(hi)).sign() > 0, 'the polynomial is positive, negative and positive again');
    // "atanh(lo)>ln(768)/2=8 atanh(1/3)+atanh(1/2)."
    assert(ONE.add(lo).div(ONE.sub(lo)).gt(768), 'atanh at the minimum is above ln(768)/2');
    const lower = total([1, 3, 5, 7].map((i) => F(8).mul(F(1, 3).pow(i)).add(F(1, 2).pow(i)).div(i)));
    assert(lower.gt(F(332, 100)) && F(332, 100).gt(F(326, 100)) && F(326, 100).gt(curvature(H, hi)[1].neg().div(4000)), 'no balance at the gain 1/4000');
    return signs.join('');
  }
  // "On the z axis, D clears g and K=det(D g)."
  function denominator() {
    const mix = [[ONE, H], [F(1, 5), ONE.sub(H)]];
    const parts = [ONE, F(1, 5), F(1, 25)].map((r) => [r, Poly.of(1, 0, r.neg())]);
    const d = product_poly(parts.map(([, t]) => t));
    let p = Poly.of(0), q = Poly.of(0);
    for (const [i, w] of mix) {
      for (const [j, v] of mix) {
        const term = product_poly(parts.filter(([r]) => !r.eq(i.mul(j))).map(([, t]) => t)).mul(w.mul(v).mul(i));
        p = p.add(term);
        q = q.add(term.mul(j));
      }
    }
    const k = q.mul(p.mul(p).sub(Z.mul(Z).mul(q).mul(q)));
    return product_poly([k, k, k, k, d, d, d]);
  }
  // "Exact Newton divided differences, with distinct nodes."
  function interpolate(nodes, values) {
    let poly = Poly.of(0), base = Poly.of(1);
    nodes.forEach((z, i) => {
      poly = poly.add(base.mul(values[0]));
      base = base.mul(Poly.of(z.neg(), 1));
      values = values.slice(0, -1).map((a, k) => values[k + 1].sub(a).div(nodes[k + 1 + i].sub(nodes[k])));
    });
    return poly;
  }
  // "Recover a degree ≤75 polynomial by its values, with a reflected-axis check."
  function transverse() {
    const den = denominator();
    const nodes = range(-38, 38).map((i) => F(i, 39));
    const values = nodes.map((z) => {
      const [r, dr, ddr] = quadratic([0, 0, z], [1, 1, 0]);
      assert(dr.n === 0n && r.eq(curvature(H, z)[0]), 'no first derivative across the line, and the scalar of the symmetric formula');
      return den.at(z).mul(ddr).div(2);
    });
    const poly = interpolate(nodes, values);
    assert(poly.length <= 76, 'a polynomial of degree 75 at most');
    for (const z of [LO, F(999, 1000), HI]) {
      for (const s of [1, -1]) {
        const ddr = quadratic([0, 0, z], [1, s, 0])[2];
        assert(poly.at(z.mul(s)).eq(den.at(z).mul(ddr).div(2)), 'the polynomial gives the second derivative at a point that is no node');
      }
    }
    // "R++ > -170 and R-- > -360000 over 0 ≤ z < 1."
    const reflected = new Poly(poly.c.map((c, i) => (i % 2 ? c.neg() : c)));
    assert(F(170, 3500).lt(F(1, 2)) && F(360000, 3500).lt(ONE.div(ONE.sub(LO))), 'the entropy terms are the larger ones');
    return [den.mul(170).add(poly), den.mul(360000).add(reflected)].map((p) => remove_endpoint(p, 7).positive(ONE));
  }
  function example() {
    const z = F(999, 1000);
    const [r, dr, ddr] = curvature(H, z);
    const gain = -atanh(z.float()) / dr.float();
    assert(1 / 3800 < gain && gain < 1 / 3500, 'the gain of the example lies in the interval');
    const slopes = [...[1, -1].map((s) => quadratic([0, 0, z], [1, s, 0])[2].div(2)), ddr];
    const entropic = [F(-1).div(ONE.add(z)), F(-1).div(ONE.sub(z)), F(-1).div(ONE.sub(z.mul(z)))];
    const per_match = ONE.add(z).div(4);
    const per_miss = ONE.sub(z).div(4);
    const score = per_match.mul(-2).float() * ln(per_match.float()) - per_miss.mul(2).float() * ln(per_miss.float()) - gain * r.float();
    const uniform = ln(4) - 1.5 * gain;
    assert(score < uniform, 'the uniform preparation has the larger score');
    return {
      z: z.toString(),
      gain: float(gain),
      scalar: float(r.float()),
      derivative: float(dr.float()),
      scalar_hessian: slopes.map((x) => float(x.float())),
      score_hessian: entropic.map((a, i) => float(a.float() - gain * slopes[i].float())),
      score: float(score),
      uniform_score: float(uniform),
    };
  }
  // The four entries are worked out in the order in which Python builds its dict.
  function ceiling_certificate() {
    return {
      gain: ['1/3800', '1/3500'],
      z: [LO.toString(), HI.toString()],
      axial_coefficients: axial(),
      cutoff_signs: small_gain(),
      transverse_coefficients: transverse(),
      example: example(),
    };
  }

  // ---- beyond the law's files: what the Collider's view of this study shows

  // shown(setting): the one preparation of a setting that the player settles on its screen.
  // Homes 0 and 1 open on 1 and 2, as seed 321 draws them, and are asked 1 with the pole 1.
  // Their second requests are those of the setting; the poles of the second replies stay as
  // the seed draws them. `tape` is that input as a prepared tape of the kernel on seed 321,
  // `preparation` its [arm, f, g, u, v] and `place` its index among the 2,304 of the setting.
  function shown(setting) {
    registered(setting);
    const seeded = law.opening(20, 321), [q, r] = [...setting].map(Number);
    const preparation = ['12', 1, 1, seeded[0][1][1][1], seeded[1][1][1][1]];
    return { setting, preparation, place: place(preparation),
      tape: { 0: { opening: 1, requests: [1, q, null], poles: [1, null, null] }, 1: { opening: 2, requests: [1, r, null], poles: [1, null, null] } } };
  }
  // held(run, h, version): the pages A, B, U and V in the records of home h at its version,
  // null for a page they do not hold. Up to version 3 a home holds the replies it has written
  // itself; from version 4 on, what `delivered` finds in the seals of its collection.
  function held(run, h, version) {
    if (version < 4) return SLOTS.map(([author, k]) => (author === h && k < version ? run.seals[h][0][k] : null));
    return delivered(bookOf(run, h, Math.min(version, at(run.clocks[h], -1)) - 4));
  }
  // A polynomial at x = p/q as one quotient of two integers, [top, bottom]: with L a common
  // denominator of its n + 1 coefficients c, the sum of (c·L)·p^i·q^(n−i) over L·q^n. No
  // fraction is reduced on the way, which keeps many points fast.
  const CLEARED = new WeakMap();
  function wholeAt(poly, x) {
    if (!CLEARED.has(poly)) {
      let L = 1n;
      for (const c of poly.c) L = (L * c.d) / gcdOf(L, c.d);
      CLEARED.set(poly, [poly.c.map((c) => c.n * (L / c.d)), L]);
    }
    const [whole, L] = CLEARED.get(poly);
    let top = 0n, power = 1n;
    for (let i = whole.length - 1; i >= 0; i--) {
      top = top * x.n + whole[i] * power;
      if (i) power *= x.d;
    }
    return [top, L * power];
  }
  // score(gain, z): the leading model on the symmetric line x = y = 0 for 0 <= z < 1, as
  // `example` works it out at z = 999/1000: the entropy H of the four opening pairs in nats,
  // the scalar R of the labelled later replies under the uniform request law, and
  // F = H − gain·R. z is a Fraction or an integer. R is the quotient of the two polynomials
  // of interval.rational(1/6) at z², the identity that `analyze` asserts against
  // fisher.curvature, and the float is the double nearest to that exact quotient, as
  // float(Fraction) of Python is. `scalar` passes the two polynomials to a caller that asks
  // for many points.
  function score(gain, z, scalar = interval_rational(H)) {
    z = F(z);
    const x = z.mul(z), [above, below] = scalar.map((poly) => wholeAt(poly, x));
    const num = above[0] * below[1], den = below[0] * above[1];
    assert(den !== 0n, 'the scalar is defined at this point');
    const size = (n) => (n < 0n ? -n : n);
    const r = num === 0n ? 0 : ((num < 0n) === (den < 0n) ? 1 : -1) * ratio(size(num), size(den));
    const per_match = ONE.add(z).div(4), per_miss = ONE.sub(z).div(4);
    const h = per_match.mul(-2).float() * ln(per_match.float()) - per_miss.mul(2).float() * ln(per_miss.float());
    return { z: z.toString(), H: h, R: r, F: h - gain * r };
  }
  // study(docs): everything in that view that does not depend on the run on the screen and
  // is worked out in the page. `docs` (setting -> its document) defaults to the direct
  // computation, which settles no screen. A number (a + b·√5)/d is written [a, b, d].
  //   runs       the number of preparations
  //   masks      what each reader holds at each of its versions read, as the record names it
  //   settings   per setting: the requests of U and V; the different words of one opening pair;
  //              `reliability`, the means of a·u and of b·v (a, b, u, v the verdicts of A, B, U
  //              and V); `product`, the mean of a·b·u·v as the audit certifies it; and the means
  //              of u·v, of u and of v over the matching openings 11 and 22 and over the
  //              mismatching openings 12 and 21. The poles of U and V have the law's weights,
  //              the opening pairs of a class and the poles of A and B equal weight.
  //   line       the leading model on the symmetric line at the gain of ceiling.example:
  //              `gain`, the score of the uniform preparation (z = 0), the score at the
  //              example's z = 999/1000, `coarse`, the scores at z = 0, 0.01, …, 0.98, and
  //              `points`, the scores at z = 0.9900, 0.9901, …, 0.9999
  //   limits     the interval of z of ceiling.py and the example's z, each with the probability
  //              (1 + z)/2 that the two first verdicts agree, and for the example the probability
  //              (1 + z/5)/2 that two later verdicts to the request 0 agree, as Fractions in text
  function study(docs = new Map(SETTINGS.map((s) => [s, direct(s)]))) {
    const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
    const lowest = ([a, b], d) => {
      const g = gcd(gcd(a, b), d);
      return [a / g + 0, b / g + 0, d / g];
    };
    const a = (w) => sign(w[2]), b = (w) => sign(w[5]), u = (w) => sign(w[8]), v = (w) => sign(w[11]);
    const settings = SETTINGS.map((setting) => {
      const doc = docs.get(setting), groups = masses(setting, doc), kept = channel(setting, doc);
      const mean = (arms, f) => lowest(plus(...arms.flatMap((s) => [...groups.get(s)].map(([w, x]) => scaled(f(w), x)))), arms.length * DEN);
      const classes = (f) => ({ match: mean(['11', '22'], f), mismatch: mean(['12', '21'], f) });
      const reliability = [mean(ARMS, (w) => a(w) * u(w)), mean(ARMS, (w) => b(w) * v(w))];
      assert(ARMS.every((s) => same(mean([s], (w) => a(w) * u(w)), reliability[0]) && same(mean([s], (w) => b(w) * v(w)), reliability[1])), 'every opening pair has the same two reliabilities');
      return { setting, requests: [...setting].map(Number), trials: kept.trials, words_per_arm: kept.joint_words_per_arm, reliability,
        product: lowest(kept.signed_product_over_6400, DEN), uv: classes((w) => u(w) * v(w)), u: classes(u), v: classes(v) };
    });
    const z0 = F(999, 1000), scalar = interval_rational(H);
    const gain = -atanh(z0.float()) / curvature(H, z0)[1].float();
    const line = { gain, uniform: score(gain, 0, scalar), maximum: score(gain, z0, scalar),
      coarse: range(99).map((k) => score(gain, F(k, 100), scalar)), points: range(100).map((k) => score(gain, F(9900 + k, 10000), scalar)) };
    const agreement = (z) => ONE.add(z).div(2).toString();
    const limits = { z: [LO, HI].map(String), agreement: [LO, HI].map(agreement),
      example: { z: z0.toString(), agreement: agreement(z0), later_agreement: agreement(z0.div(5)) } };
    return { runs: sum(settings.map((s) => s.trials)), masks: [...masksOf()], settings, line, limits };
  }

  return {
    SETTINGS, ARMS, DEN, READERS, SLOTS, NAMES,
    collect: { SETTINGS, ARMS, delivered, run },
    audit: { SETTINGS, ARMS, DEN, sign, factors, projected, channel, analyze },
    fisher: { multiply, quotient, slope, curvature, test_calibration },
    tensor: { inverse, rational: tensor_rational, invert, derivatives, full, transfer_test, quadratic },
    interval: { Poly, rational: interval_rational, certificate: interval_certificate },
    ceiling: { H, LO, HI, Z, product_poly, remove_endpoint, axial, small_gain, denominator, interpolate, transverse, example, certificate: ceiling_certificate },
    preparations, place, start, word: wordOf, pages: pagesOf, masks: masksOf, masses, direct, shown, held, score, study, receipt_text, text,
  };
})();

// --- modular/collect.py, reader.py ---------------------------------------------------------------------
// "Exhaust all second requests and both private poles on each terminal request."
// "Forecast a full-record entropy differential using independent endpoint returns."
//
// On 20 homes with seed 321 and schedule 2, home 0 writes three pages whose first and last
// requests an experimenter fixes. A menu names the two: 10 asks 1 first and 0 last. Home 0
// opens on the first request e and is asked e with the pole e, so its first page is "+++".
// For its second reply the experimenter runs through the twelve requests q and the twelve
// poles u, and for its third reply, to the last request f, through the twelve poles v:
// 12³ = 1,728 preparations per menu. Every other input stays as the seed draws it. The word
// of a run is the nine signs "xyw xyw xyw" of the three pages.
//
// `collect` and `reader` are the two files of the law and keep their function names. Where
// reader.py reads a record, the function here takes the document from its caller: `load` the
// document of a menu, `analyze` the documents of the five. A number a + b·√5 is a pair, of
// integers or of Fractions as in Python. A float is made only where Python makes one, by the
// same operations in the same order.
export const returns = (() => {
  const MENUS = ['00', '11', '55', '10', '15'];
  const PORTS = MODULAR_PORTS;
  const ORDER_OF_INPUTS = 'second request, second pole, third pole, 0..11 last fastest';
  const COLUMNS = 'x y w in each slot';
  // How many pages of home 0 the seals of each home carry at its versions 4 to 9, as the five
  // records name them (prefix_lengths). collect.run finds the table on every screen it settles;
  // only the route that settles no screen takes it from here.
  const PREFIX_LENGTHS = [
    [3, 3, 3, 3, 3, 3], [1, 3, 3, 3, 3, 3], [3, 3, 3, 3, 3, 3], [0, 1, 3, 3, 3, 3], [0, 3, 3, 3, 3, 3],
    [2, 3, 3, 3, 3, 3], [0, 1, 3, 3, 3, 3], [0, 2, 3, 3, 3, 3], [0, 3, 3, 3, 3, 3], [0, 2, 3, 3, 3, 3],
    [0, 0, 1, 3, 3, 3], [0, 0, 1, 3, 3, 3], [0, 0, 3, 3, 3, 3], [0, 0, 3, 3, 3, 3], [0, 0, 2, 3, 3, 3],
    [0, 0, 2, 3, 3, 3], [0, 0, 0, 3, 3, 3], [0, 0, 0, 2, 3, 3], [0, 0, 0, 3, 3, 3], [0, 0, 0, 0, 3, 3],
  ];
  const { times, plus } = entropy;
  const F = fraction, ZERO = [0, 0];
  const sameValue = (a, b) => dumps(sortedKeys(a)) === dumps(sortedKeys(b));

  // ---- collect.py

  const registered = (first, last) => {
    if (!(Number.isInteger(first) && Number.isInteger(last) && MENUS.includes(`${first}${last}`))) throw new ValueError('Use enabled assertions and a registered last request');
  };
  // The contacts of the screen of 20 homes: the experimenter's side, as collect.py takes them.
  let near20 = null;
  const contacts = () => {
    if (near20 === null) {
      const { across } = kernelScreen(false, 0);
      near20 = range(20).map((h) => [across[3 * h], across[3 * h + 1], across[3 * h + 2]]);
    }
    return near20;
  };
  // read(seals, contacts): "Only delivered, addressed prefixes of home 0. Require all copies to agree."
  // `seals` is a book, origin -> seal. The seal of home 0 holds its three pages. The seal of a
  // contact of home 0 holds, as one of its receipts, the start of the replies of home 0 up to
  // its reply to that contact. Returns the longest start found, [] where the book holds none.
  function read(seals, contacts) {
    const found = [];
    if (seals.has(0)) found.push(seals.get(0)[0]);
    for (const [origin, [, heard]] of seals) {
      assert(contacts[origin].length === heard.length, 'one receipt per contact');
      contacts[origin].forEach((peer, k) => {
        if (peer === 0) found.push(heard[k]);
      });
    }
    let longest = [];
    for (const row of found) if (row.length > longest.length) longest = row;
    assert(found.every((row) => same(row, longest.slice(0, row.length))), 'every copy of the replies of home 0 holds the same pages');
    return longest;
  }
  const head = (first, last) => ({ size: 20, seed: 321, order: 2, author: 0, first: [first, first, first], last, order_of_inputs: ORDER_OF_INPUTS, columns: COLUMNS, versions: range(4, 10) });
  // The private input of every home in the preparation [q, u, v] of a menu: home 0 opens on
  // the first request and is asked it with that pole; it is then asked q with the pole u and
  // the last request with the pole v. Every other input is as seed 321 draws it.
  function start(first, last, [q, u, v], seeded = law.opening(20, 321)) {
    registered(first, last);
    const out = seeded.slice();
    out[0] = [first, [[first, first], [q, u], [last, v]]];
    return out;
  }
  // The index of a preparation in the order of the record: the second request, its pole and
  // the pole of the third reply, the last fastest.
  const place = ([q, u, v]) => (q * 12 + u) * 12 + v;
  const wordOf = (pages) => pages.map(([x, , y, w]) => [x, y, w].map((s) => (s === 1 ? '+' : '-')).join('')).join('');

  // collect.run(last, first): the 1,728 settlements of one menu. On each, every home has the
  // versions 1 to 9 and every last book holds the same 20 seals. The three pages of home 0 are
  // read from the last book of home 19, and again from the book of every home at each of its
  // versions 4 to 9: what a book holds is a start of those three pages, and its length is the
  // same in every preparation. Returns the document of records/modular/menu<first><last>.json.
  // `each(preparation, run, start, pages)` is called with every settled screen and its input.
  // With `direct`, beyond the law's file, no screen is settled: the pages follow from the
  // input of home 0 by the law's own response (law.replies), and prefix_lengths is the table
  // the records name.
  function run(last, first = 1, { direct = false, each = null } = {}) {
    registered(first, last);
    const seeded = law.opening(20, 321), near = contacts(), words = [];
    let views = direct ? PREFIX_LENGTHS.map((row) => row.slice()) : null;
    for (const q of PORTS) for (const u of PORTS) for (const v of PORTS) {
      const begin = start(first, last, [q, u, v], seeded);
      let pages;
      if (direct) pages = law.replies(begin[0]);
      else {
        const settled = law.run(0, begin, 2);
        const final = bookOf(settled, 19, -1);
        assert(final.size === 20 && settled.books.every((_, h) => sameBook(bookOf(settled, h, -1), final)), 'every last book holds the same 20 seals');
        pages = read(final, near);
        assert(same(pages.map((p) => p[1]), [first, q, last]), 'the requests of home 0 are the first request, the second request and the last request');
        assert(pages.every(([x, , y, w]) => w === x * y && Math.abs(x) === 1 && Math.abs(y) === 1), 'two signs and their product');
        assert(settled.clocks.every((c) => same(c, range(1, 10))), 'every home has the versions 1 to 9');
        const masks = settled.books.map((log, h) => log.map((_, r) => {
          const prefix = read(bookOf(settled, h, r), near);
          assert(same(pages.slice(0, prefix.length), prefix), 'what a book holds of home 0 is a start of its three pages');
          return prefix.length;
        }));
        if (views === null) views = masks;
        assert(same(views, masks), 'every home holds as many pages of home 0 at each of its versions in every preparation');
        if (each) each([q, u, v], settled, begin, pages);
      }
      words.push(wordOf(pages));
    }
    return { ...head(first, last), prefix_lengths: views, words };
  }
  // Beyond the law's file: the document of a menu without settling a screen.
  const direct = (menu) => run(Number(menu[1]), Number(menu[0]), { direct: true });
  // The text of records/modular/menu<first><last>.json from the document of a menu.
  const receipt_text = (doc) => dumps(doc) + '\n';

  // ---- reader.py

  const R5 = Math.sqrt(5);
  const A = (1 + 1 / R5) / 2;
  const B = 1 - A;
  // math.log, the double nearest to the logarithm (python.log), kept per argument.
  const LOGS = new Map();
  const log = (x) => {
    if (!LOGS.has(x)) LOGS.set(x, ln(x));
    return LOGS.get(x);
  };
  const H = -A * log(A) - B * log(B);
  // Beyond the law's file: every argument at which a logarithm has been taken so far, in order.
  const logarithms = () => [...LOGS.keys()].sort((x, y) => x - y);
  const number = (c) => (c instanceof Fraction ? c.float() : c);
  // real(m): the float of a + b·√5.
  const real = (m) => number(m[0]) + number(m[1]) * R5;
  // math.isclose(x, y, rel_tol=rel, abs_tol=abs)
  const within = (x, y, rel, abs) => x === y || (Number.isFinite(x) && Number.isFinite(y) && (Math.abs(y - x) <= Math.abs(rel * y) || Math.abs(y - x) <= Math.abs(rel * x) || Math.abs(y - x) <= abs));
  function close(x, y) {
    assert(within(x, y, 2e-13, 2e-13), `${x} is close to ${y}`);
  }
  const oblique = (p, q) => q !== p && q !== OPP[p];
  // times and plus of entropy/check.py where a coefficient is a Fraction.
  const timesQ = ([a, b], [c, d]) => [F(a).mul(c).add(F(b).mul(d).mul(5)), F(a).mul(d).add(F(b).mul(c))];
  const plusQ = (...xs) => [0, 1].map((i) => xs.reduce((s, x) => s.add(x[i]), F(0)));
  const isZero = ([a, b]) => F(a).eq(0) && F(b).eq(0);

  // load(menu, doc): the checks of reader.load on the document of a menu, and what it returns:
  // `tables`, per second request q the mass of every outcome of the two later pages, as the
  // coefficients of 1 and √5 over 1600, under the law's weights for the two poles (an outcome
  // is kept with its mass, in the order in which the preparations give it); the prefix
  // lengths; the digest of the record's text; and per q the share of the 144 pairs of poles
  // that give a negative last decision, which is its probability with poles of equal weight.
  function load(menu, doc) {
    const [e, f] = [...menu].map(Number);
    const { words, prefix_lengths: views, ...rest } = doc;
    assert(sameValue(rest, head(e, f)), 'the head of the document');
    assert(Array.isArray(views) && views.length === 20 && views.every((row) => row.length === 6 && same(row, sorted(row)) && at(row, -1) === 3), 'twenty homes, six versions each: a home keeps what it holds and ends with all three pages');
    assert(same(views[5].slice(0, 2), [2, 3]) && same(views[19], [0, 0, 0, 0, 3, 3]), 'home 5 holds two pages at its version 4 and three at 5, home 19 none before its version 8');
    assert(Array.isArray(words) && words.length === 12 ** 3, 'one word per preparation');
    const tables = PORTS.map(() => new Map()), flat = PORTS.map(() => 0);
    let i = 0;
    for (const q of PORTS) for (const u of PORTS) for (const v of PORTS) {
      const w = words[i++];
      assert(typeof w === 'string' && w.length === 9 && w.startsWith('+++') && /^[+-]*$/.test(w), 'nine signs, and the first page is +++');
      const [x, y, b, r, s, c] = [...w.slice(3)].map((t) => (t === '+' ? 1 : -1));
      assert(x * y === b && r * s === c, 'the third sign of a page is the product of its two signs');
      const outcome = [[x, q, y, b], [r, f, s, c]], key = String(outcome);
      const m = times(law.weight(q, u), law.weight(f, v));
      tables[q].set(key, [outcome, plus(tables[q].get(key)?.[1] ?? ZERO, m)]);
      if (c < 0) flat[q]++;
    }
    return [tables, views, sha256Text(receipt_text(doc)), flat.map((count) => count / 144)];
  }

  // profile(e, tables, length): the record of the first `length` pages, with the first page
  // fixed. "Each conditional table has denominator 1600. The complete word includes q." A
  // word is named by its turns from the direction e (S, A or B per later page), its sector.
  // `scores`: three rows of twelve numbers, one per second request q: the sum over its words
  // of probability times −ln of the probability of the word, times −ln of the probability of
  // its sector, and times ln of the number of words of its sector. "Score of the recorded
  // word, score of its sector, and log cardinality are read separately."
  function profile(e, tables, length) {
    const entries = [], sector_mass = new Map(), dims = new Map();
    tables.forEach((table, q) => {
      const distinct = new Map();
      for (const [outcome, m] of table.values()) {
        const rows = outcome.slice(0, length - 1), key = String(rows);
        distinct.set(key, [rows, plus(distinct.get(key)?.[1] ?? ZERO, m)]);
      }
      assert(same(plus(...[...distinct.values()].map(([, m]) => m)), [1600, 0]), 'the masses of the words of one second request add up to one');
      for (const [rows, m] of distinct.values()) {
        const name = turns([[1, e, 1, 1], ...rows]);
        const check = times(MASS[name[0]], length === 3 ? MASS[name[1]] : [40, 0]);
        if (!sector_mass.has(name)) sector_mass.set(name, m);
        assert(same(m, check) && same(sector_mass.get(name), m), 'the mass of a word follows from its turns');
        dims.set(name, (dims.get(name) ?? 0) + 1);
        entries.push([q, name, m]);
      }
    });
    const slopes = range(3).map(() => PORTS.map(() => 0));
    for (const [q, name, m] of entries) {
      const cond = real(m) / 1600;
      const word = cond / 12;
      const sector = real(sector_mass.get(name)) * dims.get(name) / (12 * 1600);
      [-log(word), -log(sector), log(dims.get(name))].forEach((cost, i) => {
        slopes[i][q] += cond * cost;
      });
    }
    for (const q of PORTS) close(slopes[0][q], slopes[1][q] + slopes[2][q]);
    return { dims, count: entries.length, scores: slopes };
  }

  // mismatch(table): the probability that the last decision is negative, the first being
  // positive, as a pair of Fractions.
  function mismatch(table) {
    const [a, b] = plus(ZERO, ...[...table.values()].filter(([[, last]]) => at(last, -1) < 0).map(([, m]) => m));
    return [F(a, 1600), F(b, 1600)];
  }

  // contrast(row, e): the mean of twelve numbers over the ten second requests oblique to e,
  // less their mean over the two on the axis of e.
  function contrast(row, e) {
    const yes = row.filter((_, q) => oblique(e, q)), no = row.filter((_, q) => !oblique(e, q));
    return floatSum(yes) / yes.length - floatSum(no) / no.length;
  }

  // The transfer of blind_test, beyond the law's result: the three second requests whose
  // probabilities change, and the rate of each of the twelve.
  function transfer(e, f) {
    assert(NEAR[e].includes(f) && f !== e, 'the last request is a near port of the first');
    const extra = PORTS.filter((q) => oblique(e, q) && oblique(f, q));
    const pos = extra.filter((q) => NEAR[e].includes(q) === NEAR[f].includes(q));
    const neg = extra.filter((q) => !pos.includes(q));
    assert(pos.length === 4 && neg.length === 4, 'four second requests of either kind');
    const shift = PORTS.map(() => ZERO);
    shift[e] = [-1, 0];
    shift[pos[0]] = [F(1, 2), F(1, 2)];
    shift[neg[0]] = [F(1, 2), F(-1, 2)];
    return { ports: [e, pos[0], neg[0]], shift };
  }
  // blind_test(e, f, ms, full): "Unit transfer from the first axis to a signed mixture of the
  // other four." The rates add up to zero and leave the probability of a negative last
  // decision unchanged, exactly; the three scores of the three-page record change all the same.
  function blind_test(e, f, ms, full) {
    const { ports, shift } = transfer(e, f);
    assert(isZero(plusQ(...shift)) && isZero(plusQ(...shift.map((x, q) => timesQ(x, ms[q])))), 'the rates add up to zero and leave the mismatch of the first and last decision unchanged');
    assert(shift.every((x) => Math.abs(real(x)) / 24 < 1 / 12), 'every probability stays positive up to the parameter 1/24');
    const response = full.scores.map((row) => floatSum(shift.map((x, q) => real(x) * row[q])));
    close(response[0], H);
    close(response[2], log(4));
    return { ports, final_mismatch: 0, derivatives: response.map(float) };
  }

  // relocation(e, f, tables, short, full): "Move probability from the first request to the
  // last. All four endpoint signs, not only the mean mismatch, keep their distribution."
  function relocation(e, f, tables, short, full) {
    const project = (q) => {
      const dist = new Map();
      for (const [[, last], m] of tables[q].values()) dist.set(String(last), plus(dist.get(String(last)) ?? ZERO, m));
      return dist;
    };
    const one = project(e), other = project(f);
    assert(one.size === other.size && [...one].every(([key, m]) => other.has(key) && same(m, other.get(key))), 'the last page has the same distribution after either second request');
    const [before, after] = [short, full].map((r) => r.scores.map((row) => row[f] - row[e]));
    [H, H - log(5), log(5)].forEach((b, i) => close(before[i], b));
    for (const x of after) close(x, 0);
    // "Both zero and nonzero changes of one-turn entropy can give the same full-book
    // derivative, although the middle-page distribution changes."
    return {
      short: before.map(float),
      full: after.map(float),
      full_record_double_radius_error_min: float(H / 3),
      reverse_angular_double_radius_error_min: float((log(5) - H) / 3),
    };
  }

  // analyze(docs): the result of reader.py. `docs`: menu -> its document. The digest of a
  // menu is taken over the text of its record.
  function analyze(docs) {
    const results = new Map(), rates = new Map();
    let masks = null;
    for (const name of MENUS) {
      const [e, f] = [...name].map(Number);
      const [tables, views, digest, flat] = load(name, docs.get(name));
      if (masks === null) masks = views;
      assert(same(masks, views), 'the five records name the same prefix lengths');
      // "Receiver projection uses only the final sign and the fixed first sign."
      const ms = tables.map(mismatch);
      if (e === f) {
        assert(ms.every(([a, b], q) => a.eq(oblique(e, q) ? F(2, 5) : 0) && b.eq(0)), 'a return reverses with probability 2/5 after an oblique second request and never after one on its axis');
        close(contrast(flat, e), 4 / 9);
        rates.set(e, ms.map(real));
      }
      const short = profile(e, tables, 2);
      const full = profile(e, tables, 3);
      assert(short.dims.size === 3 && short.dims.get('S') === 4 && short.dims.get('A') === 20 && short.dims.get('B') === 20, 'the two-page sectors have 4, 20 and 20 words');
      // "Held-out calculation. Each vector comparison includes eleven independent transfers
      // relative to the first port. No coefficient is fitted to them."
      const small = rates.get(e).map((x) => 2.5 * x);
      const both = rates.get(e).map((x, q) => 2.5 * (x + rates.get(f)[q]));
      for (const [data, gain, edge_unit] of [[short, small, log(5)], [full, both, e === f ? log(5) / 2 : log(4)]]) {
        for (const q of range(1, 12)) {
          const dn = gain[q] - gain[0];
          [H, H - edge_unit, edge_unit].forEach((factor, i) => close(data.scores[i][q] - data.scores[i][0], dn * factor));
        }
      }
      const result = {
        receipt_sha256: digest,
        runs: 1728,
        short: short.dims,
        full: full.dims,
        signed_mismatch: ms.map((m) => float(real(m))),
        mismatch_contrast: float(contrast(ms.map(real), e)),
        uniform_poles_contrast: float(contrast(flat, e)),
        short_response: short.scores.map((s) => float(contrast(s, e))),
        full_response: full.scores.map((s) => float(contrast(s, e))),
        directions: 11,
      };
      if (e !== f) {
        close(result.mismatch_contrast.value, 2 / (5 * R5));
        result.blind_transfer = blind_test(e, f, ms, full);
        result.relocation = relocation(e, f, tables, short, full);
      }
      results.set(name, result);
    }
    return {
      menus: results,
      H: float(H),
      complete_runs: sum([...results.values()].map((d) => d.runs)),
      derivative_columns: 'full record, angular sector, log multiplicity',
      home5: masks[5],
      home19: masks[19],
      plateau_two_radius_lower: float(2 * H / 3),
    };
  }
  // The text of records/modular/results.json is text(analyze(docs)).
  const text = (value) => dumps(sortedKeys(value), { indent: 2 }) + '\n';

  // ---- beyond the law's files: what the Collider's view of this study shows

  // The returns counted in the law's five books with every input as the seed draws it
  // (records/modular/views.json, ordinary_returns, which the export `modular` reproduces):
  // returns after a second request on the axis of the first, which all came back as they left,
  // and returns after another second request, reversed (miss) or not (match). The view names
  // them beside the exact probabilities of the prepared runs; the check holds them against
  // that record.
  const ORDINARY = Object.freeze({ aligned_match: 15, oblique_miss: 22, oblique_match: 21 });
  // shown(menu): the one preparation of a menu that the player settles on its screen. Home 0
  // opens on the first request and is asked it with that pole, as in every preparation. Its
  // second request, the pole of that reply and the pole of its third reply stay as seed 321
  // draws them: 9, 9 and 6. `tape` is that input as a prepared tape of the kernel on seed 321,
  // `preparation` its [q, u, v] and `place` its index among the 1,728 of the menu.
  function shown(menu) {
    const [first, last] = [...menu].map(Number);
    registered(first, last);
    const [, [, [q, u], [, v]]] = law.opening(20, 321)[0];
    return { menu, first, last, preparation: [q, u, v], place: place([q, u, v]),
      tape: { 0: { opening: first, requests: [first, null, last], poles: [first, null, null] } } };
  }
  // held(run, h, version): the pages of home 0 in the records of home h at its version, in
  // their order, [] where they hold none. Up to version 3 a home holds the replies it has
  // written itself; from version 4 on, what `read` finds in the seals of its collection.
  function held(run, h, version) {
    if (version < 4) return h === 0 ? run.seals[0][0].slice(0, version) : [];
    return read(bookOf(run, h, Math.min(version, at(run.clocks[h], -1)) - 4), contacts());
  }
  // (p + q·√5) for Fractions or integers p and q as [a, b, d]: (a + b·√5)/d in lowest terms.
  const over = ([p, q]) => {
    p = F(p);
    q = F(q);
    const d = (p.d * q.d) / gcdOf(p.d, q.d);
    return [Number(p.n * (d / p.d)), Number(q.n * (d / q.d)), Number(d)];
  };
  // contrast(row, e) for twelve pairs of Fractions, exactly.
  const contrastQ = (rows, e) => {
    const mean = (list) => plusQ(...list).map((c) => c.div(list.length));
    const yes = mean(rows.filter((_, q) => oblique(e, q))), no = mean(rows.filter((_, q) => !oblique(e, q)));
    return [yes[0].sub(no[0]), yes[1].sub(no[1])];
  };
  // study(docs): everything in that view that does not depend on the run on the screen.
  // `docs` (menu -> its document) defaults to the direct computation, which settles no screen.
  // A number (a + b·√5)/d is written [a, b, d].
  //   runs, h, a, b   the number of preparations; h = −a ln a − b ln b with a = (1 + 1/√5)/2
  //   lengths    how many pages of home 0 each home holds at its versions 4 to 9, as the records name it
  //   menus      per menu, in the order of the law:
  //     differ        per second request q, the probability that the last decision differs from the
  //                   first (reader.mismatch), under the law's weights for the two poles
  //     equal_weight  per q, how many of its 144 pairs of poles give a negative last decision
  //     contrast, equal_weight_contrast   the mean of those probabilities over the ten q oblique to
  //                   the first request less the mean over the two on its axis, exactly
  //     moved         the same difference for the rate M_e of the menu (e, e), which enters the
  //                   two-page record, and for M_e + M_f, which enters the three-page record
  //     short, full   the two-page and the three-page record: the number of words per sector;
  //                   `measured`, the three derivatives of the result (short_response,
  //                   full_response); `predicted`, what the two returns give for them:
  //                   contrast(gain, e) times h, h − edge and edge, with the gain and the edge of
  //                   reader.analyze (5/2 times the rates; ln 5, ln 5/2 for a repeat, ln 4 mixed)
  //     blind         mixed menus: the three second requests of blind_test with their rates and
  //                   their probabilities `differ`; `returns`, the sum M_e + M_f of the two return
  //                   probabilities at each of them, and `moved`, the change of that sum at
  //                   those rates; the three derivatives of the result
  //     relocation    mixed menus: the derivatives of the two records when probability moves
  //                   from the second request e to the second request f; `moved`, the change of
  //                   M_e, which enters the two-page record, and of M_e + M_f under that move
  //   bounds     the two numbers of `relocation` that the law's note derives under stated hypotheses
  //   ordinary   the returns counted in the law's five books with every input as the seed draws it
  function study(docs = new Map(MENUS.map((m) => [m, direct(m)]))) {
    const result = analyze(docs);
    const differ = new Map(MENUS.map((m) => [m, load(m, docs.get(m))[0].map(mismatch)]));
    const repeat = (e) => differ.get(`${e}${e}`);
    const menus = MENUS.map((name) => {
      const [e, f] = [...name].map(Number), d = result.menus.get(name), ms = differ.get(name), words = docs.get(name).words;
      const counts = PORTS.map((q) => words.slice(144 * q, 144 * (q + 1)).filter((w) => w[8] === '-').length);
      const me = repeat(e).map(real), mf = repeat(f).map(real);
      const small = me.map((x) => 2.5 * x), both = me.map((x, q) => 2.5 * (x + mf[q]));
      const predicted = (gain, edge) => {
        const dn = contrast(gain, e);
        return [H, H - edge, edge].map((factor) => dn * factor);
      };
      const values = (list) => list.map((x) => x.value);
      const out = {
        menu: name, first: e, last: f, runs: d.runs, transfers: d.directions,
        differ: ms.map(over),
        equal_weight: counts,
        contrast: over(contrastQ(ms, e)),
        equal_weight_contrast: over(contrastQ(counts.map((c) => [F(c, 144), 0]), e)),
        moved: { short: over(contrastQ(repeat(e), e)), full: over(contrastQ(repeat(e).map((x, q) => plusQ(x, repeat(f)[q])), e)) },
        short: { words: Object.fromEntries(d.short), measured: values(d.short_response), predicted: predicted(small, log(5)) },
        full: { words: Object.fromEntries(d.full), measured: values(d.full_response), predicted: predicted(both, e === f ? log(5) / 2 : log(4)) },
      };
      if (e !== f) {
        const { ports, shift } = transfer(e, f);
        assert(same(ports, d.blind_transfer.ports), 'the second requests of the blind test');
        const two = PORTS.map((q) => plusQ(repeat(e)[q], repeat(f)[q])), less = (x, y) => [F(x[0]).sub(y[0]), F(x[1]).sub(y[1])];
        out.blind = { ports, rates: ports.map((q) => over(shift[q])), differ: ports.map((q) => over(ms[q])), returns: ports.map((q) => over(two[q])),
          moved: over(plusQ(...shift.map((x, q) => timesQ(x, two[q])))), final_mismatch: d.blind_transfer.final_mismatch, derivatives: values(d.blind_transfer.derivatives) };
        out.relocation = { short: values(d.relocation.short), full: values(d.relocation.full), moved: { short: over(less(repeat(e)[f], repeat(e)[e])), full: over(less(two[f], two[e])) } };
      }
      return out;
    });
    const mixed = result.menus.get('10').relocation;
    return { runs: result.complete_runs, h: H, a: A, b: B, lengths: docs.get(MENUS[0]).prefix_lengths, menus,
      bounds: { full_record: mixed.full_record_double_radius_error_min.value, angular: mixed.reverse_angular_double_radius_error_min.value },
      ordinary: { ...ORDINARY } };
  }

  return {
    MENUS, PORTS, PREFIX_LENGTHS, ORDINARY, A, B, H,
    collect: { read, run },
    reader: { MENUS, A, B, H, ZERO, real, close, oblique, load, profile, mismatch, contrast, blind_test, relocation, analyze },
    contacts, head, start, place, word: wordOf, direct, transfer, logarithms, shown, held, study, receipt_text, text,
  };
})();
