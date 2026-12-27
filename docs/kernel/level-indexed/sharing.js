// The sharing rule of the sketch on complete spheres.
//
// The screen is the refined icosahedron of the repair law. Every home keeps a
// book of pages. At each service a home publishes the union of its previous
// page and the pages its three side neighbours published one edition earlier.
// The scheduler sweeps the sides in a given order and a home publishes when its
// inbox is full. The readers at the end work on the books: how one book grows,
// the order of the pages it holds, and the comparison of two books.
//
// Sources ported: screen.py (faces, _refine, across, back), settle_level3.py
// (settle, graph_distances) and the publication of the sketch's screen.py
// (_publish: a page rests on the previous page and the received pages, and
// conflicting copies of one event are refused). The sketch's twenty-home
// executable shares along a path. This file shares across the three sides,
// as the runs on Level 3 and larger do.
//
// Pure functions: no DOM, the same code in Node and in the browser.

export const FACES = [
  [0, 1, 2], [0, 3, 1], [0, 2, 4], [0, 6, 3], [0, 4, 6],
  [1, 5, 2], [1, 3, 7], [1, 7, 5], [2, 8, 4], [2, 5, 8],
  [3, 6, 9], [3, 9, 7], [4, 10, 6], [4, 8, 10], [5, 7, 11],
  [5, 11, 8], [6, 10, 9], [7, 9, 11], [8, 11, 10], [9, 10, 11],
];

const popcount = v => {
  v -= (v >>> 1) & 0x55555555;
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
};

// ---------------------------------------------------------------- the screen

// Twelve corner directions for drawing, oriented as the faces are (each face
// counterclockwise from outside). The law reads only which home touches which
// side; positions serve the picture.
function icosahedron() {
  const p = new Float64Array(36), z = 1 / Math.sqrt(5), r = 2 * z;
  const upper = [1, 2, 4, 6, 3], lower = [5, 8, 10, 9, 7];
  p[2] = 1;
  p[35] = -1;
  for (let k = 0; k < 10; k++) {
    const t = (k - 1) * Math.PI / 5, i = (k % 2 ? lower : upper)[k >> 1];
    p[3 * i] = r * Math.cos(t);
    p[3 * i + 1] = r * Math.sin(t);
    p[3 * i + 2] = k % 2 ? -z : z;
  }
  return p;
}

// One refinement: midpoints are numbered by the sorted code of their side, and
// the children of home i are rows 4i..4i+3: (a,x,z), (b,y,x), (c,z,y), (x,y,z).
function refine(homes, corners, points) {
  const n = homes.length / 3, code = new Float64Array(3 * n);
  for (let h = 0; h < n; h++) for (let k = 0; k < 3; k++) {
    const a = homes[3 * h + k], b = homes[3 * h + (k + 1) % 3];
    code[3 * h + k] = Math.min(a, b) * corners + Math.max(a, b);
  }
  const unique = Float64Array.from(new Set(code)).sort();
  const index = new Map();
  for (let i = 0; i < unique.length; i++) index.set(unique[i], corners + i);
  const children = new Int32Array(12 * n);
  for (let h = 0; h < n; h++) {
    const a = homes[3 * h], b = homes[3 * h + 1], c = homes[3 * h + 2];
    const x = index.get(code[3 * h]), y = index.get(code[3 * h + 1]), z = index.get(code[3 * h + 2]);
    children.set([a, x, z, b, y, x, c, z, y, x, y, z], 12 * h);
  }
  const next = new Float64Array(3 * (corners + unique.length));
  next.set(points);
  for (let i = 0; i < unique.length; i++) {
    const p = Math.floor(unique[i] / corners), q = unique[i] % corners, at = 3 * (corners + i);
    const x = points[3 * p] + points[3 * q], y = points[3 * p + 1] + points[3 * q + 1], z = points[3 * p + 2] + points[3 * q + 2];
    const norm = Math.hypot(x, y, z);
    next[at] = x / norm;
    next[at + 1] = y / norm;
    next[at + 2] = z / norm;
  }
  return {homes: children, corners: corners + unique.length, points: next};
}

// screen(level): homes[3h+k] is corner k of home h, across[3h+k] the home on the
// other side of side k (which joins corners k and k+1), back[3h+k] the number of
// that side in the neighbour, points[3c..] the direction of corner c.
export function screen(level) {
  if (!Number.isInteger(level) || level < 0 || level > 7) throw new Error('Level 0 to 7');
  let homes = Int32Array.from(FACES.flat()), corners = 12, points = icosahedron();
  for (let i = 0; i < level; i++) ({homes, corners, points} = refine(homes, corners, points));
  const n = homes.length / 3, sides = 3 * n / 2;
  if (corners - sides + n !== 2) throw new Error('The screen is no sphere');
  const slot = new Map();
  for (let i = 0; i < 3 * n; i++) slot.set(homes[i] * corners + homes[i - i % 3 + (i + 1) % 3], i);
  const across = new Int32Array(3 * n), back = new Uint8Array(3 * n);
  for (let i = 0; i < 3 * n; i++) {
    const twin = slot.get(homes[i - i % 3 + (i + 1) % 3] * corners + homes[i]);
    if (twin === undefined) throw new Error('A side has no second home');
    across[i] = (twin / 3) | 0;
    back[i] = twin % 3;
  }
  const ring = new Uint8Array(corners);
  for (let i = 0; i < 3 * n; i++) {
    ring[homes[i]]++;
    if (across[3 * across[i] + back[i]] !== ((i / 3) | 0)) throw new Error('Sides do not pair up');
  }
  let five = 0;
  for (const size of ring) {
    if (size !== 5 && size !== 6) throw new Error('A corner with a wrong ring');
    if (size === 5) five++;
  }
  if (five !== 12) throw new Error('Twelve corners carry five homes');
  return {level, n, corners, sides, homes, across, back, points};
}

// Contact distance from one home to every home: breadth-first over the sides.
export function distances(screen, start, out = new Int32Array(screen.n), queue = new Int32Array(screen.n)) {
  const {n, across} = screen;
  out.fill(-1);
  out[start] = 0;
  queue[0] = start;
  for (let head = 0, tail = 1; head < tail; head++) {
    const home = queue[head], next = out[home] + 1;
    for (let k = 0; k < 3; k++) {
      const peer = across[3 * home + k];
      if (out[peer] === -1) {
        out[peer] = next;
        queue[tail++] = peer;
      }
    }
  }
  for (let h = 0; h < n; h++) if (out[h] < 0) throw new Error('Disconnected sphere');
  return out;
}

// The table of contact distances between all pairs, filled some rows at a time
// so that a page can stay responsive. horizon is one more than the largest entry:
// the edition at which the last book holds every original.
export function contactTable(screen) {
  const {n} = screen, table = new Uint8Array(n * n), far = new Int32Array(n), row = new Int32Array(n);
  const queue = new Int32Array(n);
  const state = {table, far, next: 0, done: false, horizon: 0, rows};
  function rows(count = n) {
    const end = Math.min(n, state.next + count);
    for (let h = state.next; h < end; h++) {
      distances(screen, h, row, queue);
      let most = 0;
      for (let u = 0; u < n; u++) {
        if (row[u] > 255) throw new Error('Contact distance above 255');
        if (row[u] > most) most = row[u];
      }
      table.set(row, h * n);
      far[h] = most;
      if (most + 1 > state.horizon) state.horizon = most + 1;
    }
    state.next = end;
    state.done = end === n;
    return state.done;
  }
  return state;
}

// The four readers of the demonstration, fixed by rule on every level: Ada at
// home 0, Bea across side 1 of Ada's home (Bea of the rule alone), Cal at the
// first home of base face 9, Dee at the home farthest in contacts from Ada.
export function observers(screen) {
  const q = 4 ** screen.level;
  return [
    {name: 'Ada', home: 0},
    {name: 'Bea', home: screen.across[1]},
    {name: 'Cal', home: 9 * q},
    {name: 'Dee', home: 19 * q + (q >> 1)},
  ];
}

// ----------------------------------------------------------- the sharing rule

function mulberry32(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The order in which one sweep visits the sides. A side is 3 * receiver + k: the
// receiver takes the page of the home across its side k. 'ordinary' is the list
// of the law (receivers ascending, their sides in turn), 'reversed' that list
// backwards, {kind: 'shuffled', seed} a seeded permutation of it (a control of
// this file, no part of the law).
export function serviceOrder(n, order = 'ordinary') {
  const kind = typeof order === 'string' ? order : order.kind;
  const sides = new Int32Array(3 * n);
  for (let i = 0; i < sides.length; i++) sides[i] = i;
  if (kind === 'reversed') sides.reverse();
  else if (kind === 'shuffled') {
    if (!Number.isInteger(order.seed)) throw new Error('A shuffle needs an integer seed');
    const random = mulberry32(order.seed);
    for (let i = sides.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1)), keep = sides[i];
      sides[i] = sides[j];
      sides[j] = keep;
    }
  } else if (kind !== 'ordinary') throw new Error('Unknown service order');
  return sides;
}

// sharing(): the scheduler as an object that runs one sweep at a time.
//   authors   homes that author an original at their first edition, one bit each
//             (null: every home, bit h for home h)
//   horizon   pages per book
//   order     see serviceOrder
//   options   {records: 'all' | 'arrival'}: 'arrival' keeps only the arrival table
// The run it fills:
//   arrival[h * A + i]        edition at which home h first holds the original of authors[i]
//   known[h * horizon + e-1]  originals on page e of home h
//   parents[4 * id + j]       the pages page id rests on: its home's previous page and
//                             the pages received through sides 0, 1, 2; -1 on a first
//                             page. id = (edition - 1) * n + home.
export function sharing(screen, authors = null, horizon, order = 'ordinary', options = {}) {
  const {n, across} = screen;
  if (!Number.isInteger(horizon) || horizon < 1 || horizon > 65535) throw new Error('Horizon out of range');
  const list = authors ? Int32Array.from(authors) : Int32Array.from({length: n}, (_, h) => h);
  const A = list.length, W = (A + 31) >>> 5, all = options.records !== 'arrival';
  // Two pages per home suffice: a neighbour is never more than one edition ahead.
  const latest = new Uint32Array(n * W), before = new Uint32Array(n * W), union = new Uint32Array(n * W);
  const pages = new Uint16Array(n).fill(1);
  const inbox = new Uint8Array(n), copy = new Int32Array(3 * n).fill(-1);
  const arrival = new (horizon < 256 ? Uint8Array : Uint16Array)(n * A);
  const known = all ? new (A < 65536 ? Uint16Array : Uint32Array)(n * horizon) : null;
  const parents = all ? new Int32Array(4 * n * horizon).fill(-1) : null;
  const seen = new Uint8Array(n);
  for (let i = 0; i < A; i++) {
    const h = list[i];
    if (!(h >= 0 && h < n) || seen[h]) throw new Error('Invalid opening');
    seen[h] = 1;
    latest[h * W + (i >>> 5)] |= 1 << (i & 31);
    arrival[h * A + i] = 1;
    if (known) known[h * horizon] = 1;
  }
  union.set(latest);
  const sides = order instanceof Int32Array ? order : serviceOrder(n, order);
  const run = {
    screen, n, authors: list, A, everyHome: !authors || (A === n && list.every((h, i) => h === i)),
    horizon, order: order instanceof Int32Array ? {kind: 'given'} : typeof order === 'string' ? {kind: order} : {...order},
    services: 0, sweeps: 0, settled: false, arrival, known, parents, pages,
  };

  function publish(receiver, edition) {
    const r = receiver * W, at = receiver * A;
    let count = 0;
    for (let w = 0; w < W; w++) {
      const page = union[r + w];
      let fresh = page & ~latest[r + w];
      before[r + w] = latest[r + w];
      latest[r + w] = page;
      count += popcount(page);
      while (fresh) {
        arrival[at + 32 * w + 31 - Math.clz32(fresh & -fresh)] = edition;
        fresh &= fresh - 1;
      }
    }
    if (all) {
      const id = (edition - 1) * n + receiver;
      known[receiver * horizon + edition - 1] = count;
      parents[4 * id] = id - n;
      for (let k = 0; k < 3; k++) parents[4 * id + 1 + k] = copy[3 * receiver + k];
    }
    inbox[receiver] = 0;
    pages[receiver] = edition;
  }

  // One side service: the receiver takes exactly the edition it asks for.
  function serve(side) {
    const receiver = (side / 3) | 0, k = side - 3 * receiver, sender = across[side];
    const edition = pages[receiver];
    if (edition === horizon || pages[sender] < edition || (inbox[receiver] >> k) & 1) return false;
    if (pages[sender] > edition + 1) throw new Error('A neighbour ran more than one edition ahead');
    const from = pages[sender] === edition ? latest : before, s = sender * W, r = receiver * W;
    // The inbox slot holds a copy of an immutable page, so its union with the
    // receiver's page may be taken at once.
    for (let w = 0; w < W; w++) union[r + w] |= from[s + w];
    copy[side] = (edition - 1) * n + sender;
    inbox[receiver] |= 1 << k;
    run.services++;
    if (inbox[receiver] === 7) publish(receiver, edition + 1);
    return true;
  }

  function finish() {
    for (let h = 0; h < n; h++) {
      if (inbox[h] || pages[h] !== horizon) throw new Error('Frozen outstanding neighbour comparison');
    }
    run.settled = true;
  }

  // One pass over the sides. Returns false once a pass copies nothing.
  function sweep() {
    if (run.settled) return false;
    let progress = false;
    for (let i = 0; i < sides.length; i++) if (serve(sides[i])) progress = true;
    if (progress) run.sweeps++;
    else finish();
    return progress;
  }

  return {run, sides, serve, sweep, finish};
}

// share(): the scheduler run to rest. See sharing() for the run it returns.
export function share(screen, authors, horizon, order, options) {
  const job = sharing(screen, authors, horizon, order, options);
  while (job.sweep());
  return job.run;
}

// Two runs compared entry by entry: every first arrival, and every page with
// the pages it rests on and the number of originals it holds.
export function sameRun(a, b) {
  if (a.n !== b.n || a.A !== b.A || a.horizon !== b.horizon) throw new Error('Runs of different shape');
  if (!a.parents || !b.parents) throw new Error('A run kept no pages');
  let arrivals = 0, pages = 0;
  for (let i = 0; i < a.arrival.length; i++) if (a.arrival[i] === b.arrival[i]) arrivals++;
  const total = a.n * a.horizon;
  for (let h = 0; h < a.n; h++) for (let e = 0; e < a.horizon; e++) {
    const id = 4 * (e * a.n + h);
    if (a.known[h * a.horizon + e] === b.known[h * a.horizon + e] && a.parents[id] === b.parents[id] &&
      a.parents[id + 1] === b.parents[id + 1] && a.parents[id + 2] === b.parents[id + 2] &&
      a.parents[id + 3] === b.parents[id + 3]) pages++;
  }
  return {
    arrivals: a.arrival.length, arrivalsEqual: arrivals, pages: total, pagesEqual: pages,
    services: [a.services, b.services],
    same: arrivals === a.arrival.length && pages === total && a.services === b.services,
  };
}

// Arrival against contact distance, for every home and author: does a home first
// hold an original at edition 1 + its contact distance to the author?
export function contactCheck(run, table) {
  const {n, A, authors, arrival} = run;
  let agree = 0;
  for (let h = 0; h < n; h++) {
    for (let i = 0; i < A; i++) if (arrival[h * A + i] === 1 + table[h * n + authors[i]]) agree++;
  }
  return {pairs: n * A, agree, holds: agree === n * A};
}

// -------------------------------------------------------- readers on the books

// (a) How one observer's book grows. heard[e] is read from the pages of the
// run: the number of originals on the observer's page e. fresh[e] counts the
// originals that first arrive with page e and depth[e] is the largest number of
// contacts to an author on page e, both read from the arrival table. byContact[e]
// is the comparison the reader supplies: the number of authors within e - 1
// contacts, counted on the side table. rings[r] counts the homes r contacts
// away. These are counts of homes. The records give no length and no volume.
export function growth(run, home) {
  const {screen, n, A, authors, horizon, arrival, known} = run;
  if (!known) throw new Error('This run kept no page counts');
  const ringOf = distances(screen, home);
  let far = 0;
  for (let u = 0; u < n; u++) if (ringOf[u] > far) far = ringOf[u];
  const rings = new Int32Array(far + 1), authorRings = new Int32Array(far + 1);
  for (let u = 0; u < n; u++) rings[ringOf[u]]++;
  let offBy = 0, complete = 0;
  for (let i = 0; i < A; i++) {
    const d = ringOf[authors[i]], t = arrival[home * A + i];
    authorRings[d]++;
    if (t !== d + 1) offBy++;
    if (t > complete) complete = t;
  }
  const heard = new Int32Array(horizon + 1), byContact = new Int32Array(horizon + 1);
  const fresh = new Int32Array(horizon + 1), depth = new Int32Array(horizon + 1);
  for (let i = 0; i < A; i++) {
    const t = arrival[home * A + i], d = ringOf[authors[i]];
    if (!t) continue;
    fresh[t]++;
    if (d > depth[t]) depth[t] = d;
  }
  let sum = 0, same = 0;
  for (let e = 1; e <= horizon; e++) {
    if (e - 1 <= far) sum += authorRings[e - 1];
    heard[e] = known[home * horizon + e - 1];
    byContact[e] = sum;
    if (heard[e] === sum) same++;
    if (depth[e - 1] > depth[e]) depth[e] = depth[e - 1];
  }
  return {
    home, editions: horizon, authors: A, heard, byContact, fresh, depth, sameAt: same, countsAgree: same === horizon,
    rings, ringOf, farthest: far, arrivalOffBy: offBy, arrivalIsContactPlusOne: offBy === 0, complete,
  };
}

// A set of pages as one bitset of homes per edition, with its size.
function emptySet(n, edition) {
  const words = (n + 31) >>> 5;
  return {n, words, edition, layers: new Uint32Array(edition * words), sizes: new Int32Array(edition), events: 0};
}
export function holds(set, home, edition) {
  return edition >= 1 && edition <= set.edition &&
    ((set.layers[(edition - 1) * set.words + (home >>> 5)] >>> (home & 31)) & 1) === 1;
}
// The homes of one edition of a set, ascending.
export function homesAt(set, edition) {
  const out = new Int32Array(set.sizes[edition - 1]), base = (edition - 1) * set.words;
  for (let w = 0, m = 0; w < set.words; w++) {
    for (let bits = set.layers[base + w]; bits; bits &= bits - 1) out[m++] = 32 * w + 31 - Math.clz32(bits & -bits);
  }
  return out;
}

// Walk down from one page along "rests on". entries holds four entries per page
// (negative: none). at(home, edition) says where the entries of a page begin;
// without it they begin at 4 * id, the layout of a run. With a book as within,
// an entry that names a page the book holds no copy of is counted in unheld and
// not followed.
function walk(n, home, edition, entries, at, within) {
  const set = emptySet(n, edition), {words, layers, sizes} = set;
  let frontier = new Int32Array(n), next = new Int32Array(n), count = 1, unheld = 0;
  frontier[0] = home;
  layers[(edition - 1) * words + (home >>> 5)] |= 1 << (home & 31);
  for (let f = edition; f >= 1; f--) {
    sizes[f - 1] = count;
    set.events += count;
    if (f === 1) break;
    const below = (f - 2) * words, base = (f - 2) * n;
    let m = 0;
    for (let i = 0; i < count; i++) {
      const o = at ? at(frontier[i], f) : 4 * ((f - 1) * n + frontier[i]);
      for (let j = 0; j < 4; j++) {
        const p = entries[o + j];
        if (p < 0) continue;
        const u = p - base;
        if (u < 0 || u >= n) throw new Error('A page names a page outside the edition below it');
        const w = below + (u >>> 5), bit = 1 << (u & 31);
        if (within && !(within.layers[w] & bit)) {
          unheld++;
          continue;
        }
        if (!(layers[w] & bit)) {
          layers[w] |= bit;
          next[m++] = u;
        }
      }
    }
    [frontier, next] = [next, frontier];
    count = m;
  }
  set.unheld = unheld;
  return set;
}

// The pages a page of the run rests on, directly or through other pages, with
// that page itself: a walk along the entries each published page names.
export function reach(run, home, edition) {
  const {n, parents} = run;
  if (!parents) throw new Error('This run kept no pages');
  if (!(edition >= 1 && edition <= run.horizon)) throw new Error('No such edition');
  return walk(n, home, edition, parents, null, null);
}

// The highest edition each home has in a set (0: none). A set that a walk
// returns holds, with a page, the earlier pages of the same home, so these
// numbers describe it completely. The function checks that.
export function tops(set) {
  const {n, words, layers, edition} = set, top = new Int32Array(n);
  for (let f = 1; f <= edition; f++) {
    const base = (f - 1) * words;
    for (let w = 0; w < words; w++) {
      for (let bits = layers[base + w]; bits; bits &= bits - 1) top[32 * w + 31 - Math.clz32(bits & -bits)] = f;
    }
  }
  let sum = 0;
  for (let u = 0; u < n; u++) sum += top[u];
  if (sum !== set.events) throw new Error('A home holds a page without its earlier pages');
  return top;
}

// The number of pages a set holds of the listed homes, from its tops.
export function pagesOn(top, homes) {
  let sum = 0;
  for (let i = 0; i < homes.length; i++) sum += top[homes[i]];
  return sum;
}

// (b) The book of a home at one of its editions: every page its page of that
// edition rests on, directly or through other pages, and that page itself.
// The walk follows the pages each published page names, and the book keeps its
// own copy of each page it holds:
//   homes[i]         home of page i (editions ascending, homes ascending within one)
//   rests[4 * i + j] the pages page i names, as ids; -1 on a first page
//   original[i]      on a first page the index of its author's original, else -1
//   top[u]           the highest edition of home u in the book (0: none)
export function book(run, home, edition) {
  const {n, parents, authors, A} = run;
  const set = reach(run, home, edition);
  const {words, layers, events} = set;
  const homes = new Int32Array(events), rests = new Int32Array(4 * events), original = new Int32Array(events).fill(-1);
  const prefix = new Int32Array(edition * words), top = new Int32Array(n);
  let authorOf = null;
  if (!run.everyHome) {
    authorOf = new Int32Array(n).fill(-1);
    for (let i = 0; i < A; i++) authorOf[authors[i]] = i;
  }
  let i = 0;
  for (let f = 1; f <= edition; f++) {
    const base = (f - 1) * n;
    for (let w = 0; w < words; w++) {
      const all = layers[(f - 1) * words + w];
      prefix[(f - 1) * words + w] = i;
      if (all === 0xffffffff && f > 1) {
        // thirty-two neighbouring homes at once
        const first = 32 * w;
        rests.set(parents.subarray(4 * (base + first), 4 * (base + first + 32)), 4 * i);
        for (let k = 0; k < 32; k++) homes[i + k] = first + k;
        top.fill(f, first, first + 32);
        i += 32;
        continue;
      }
      for (let bits = all; bits; bits &= bits - 1) {
        const u = 32 * w + 31 - Math.clz32(bits & -bits), id = base + u;
        homes[i] = u;
        for (let j = 0; j < 4; j++) rests[4 * i + j] = parents[4 * id + j];
        if (f === 1) original[i] = authorOf ? authorOf[u] : u;
        top[u] = f;
        i++;
      }
    }
  }
  return {...set, home, prefix, homes, rests, original, top, altered: null};
}

// Where a book keeps its copy of a page, or -1.
export function slot(bk, home, edition) {
  if (!holds(bk, home, edition)) return -1;
  const w = (edition - 1) * bk.words + (home >>> 5);
  return bk.prefix[w] + popcount(bk.layers[w] & ((1 << (home & 31)) - 1));
}

// The pages a book's copy of one page names: [{home, edition}], none on a first page.
export function restsOn(bk, home, edition) {
  const at = slot(bk, home, edition), out = [];
  if (at < 0) throw new Error('The book holds no such page');
  for (let j = 0; j < 4; j++) {
    const p = bk.rests[4 * at + j];
    if (p >= 0) out.push({home: p % bk.n, edition: ((p / bk.n) | 0) + 1});
  }
  return out;
}

// The pages under one page of a book, read from the book's own copies: the
// order an observer reconstructs. The result holds the page itself as its top.
// unheld counts the entries that name a page the book holds no copy of.
export function pastIn(bk, home, edition) {
  if (slot(bk, home, edition) < 0) throw new Error('The book holds no such page');
  return walk(bk.n, home, edition, bk.rests, (u, f) => 4 * slot(bk, u, f), bk);
}

// Related and unrelated pairs among the pages of a past-closed set (a book, or
// the pages two books share). Two pages are related when one rests on the other,
// directly or through other pages. The number of pages under a page of home u at
// its edition f is read from the run: it is the sum of the originals on u's pages
// 2 to f (page g of the homes whose originals u held at its edition f - g + 1).
export function orderCounts(run, set) {
  const {n, horizon, known} = run;
  if (!run.everyHome || !known) throw new Error('Counting pairs needs a run in which every home authors');
  if (!run.under) {
    const under = new Int32Array(n * horizon);
    for (let h = 0; h < n; h++) {
      let sum = 0;
      for (let e = 1; e < horizon; e++) {
        sum += known[h * horizon + e];
        under[h * horizon + e] = sum;
      }
    }
    run.under = under;
  }
  const {words, layers, edition} = set, under = run.under;
  let events = 0, related = 0, first = 0;
  for (let f = 1; f <= edition; f++) {
    for (let w = 0; w < words; w++) {
      for (let bits = layers[(f - 1) * words + w]; bits; bits &= bits - 1) {
        const u = 32 * w + 31 - Math.clz32(bits & -bits);
        related += under[u * horizon + f - 1];
        events++;
        if (f === 1) first++;
      }
    }
  }
  const pairs = events * (events - 1) / 2;
  return {events, pairs, related, unrelated: pairs - related, links: 4 * (events - first)};
}

// A changed copy of one page in a copy of a book: the control of the comparison.
// On a later page one received "rests on" entry (1, 2 or 3) is replaced by a page
// the true copy does not name (of the edition below, held by the book where one
// exists). On a first page the original is replaced by another one.
export function tamper(bk, home, edition, entry = 1) {
  const at = slot(bk, home, edition);
  if (at < 0) throw new Error('The book holds no such page');
  if (entry !== 1 && entry !== 2 && entry !== 3) throw new Error('The control alters one of the three received entries');
  const {n} = bk, rests = bk.rests.slice(), original = bk.original.slice();
  const change = {home, edition};
  if (edition === 1) {
    change.entry = 'original';
    change.from = original[at];
    change.to = original[at] === 0 ? 1 : 0;
    original[at] = change.to;
  } else {
    const named = [0, 1, 2, 3].map(j => rests[4 * at + j] % n);
    let pick = -1;
    for (let u = 0; u < n && pick < 0; u++) if (!named.includes(u) && holds(bk, u, edition - 1)) pick = u;
    for (let u = 0; u < n && pick < 0; u++) if (!named.includes(u)) pick = u;
    change.entry = entry;
    change.from = rests[4 * at + entry];
    change.to = (edition - 2) * n + pick;
    rests[4 * at + entry] = change.to;
  }
  return {...bk, rests, original, altered: change};
}

// (c) Two books compared. The pages both hold, the pages one holds, and for
// every common page the two copies entry by entry, as the publication of the
// sketch does when it merges received pages: a page whose copies differ is a
// conflict and is refused. With no conflict the two books give the same
// relation "rests on" on the common pages, which is the order the two observers
// agree on. under counts, for a conflict, the pages that are under the page in
// one book and not in the other.
export function agreement(run, a, b) {
  const n = a.n, edition = Math.min(a.edition, b.edition);
  const common = emptySet(n, edition), {words} = common;
  const conflicts = [];
  let entries = 0;
  for (let f = 1; f <= edition; f++) {
    let size = 0;
    for (let w = 0; w < words; w++) {
      const at = (f - 1) * words + w, both = a.layers[at] & b.layers[at];
      common.layers[at] = both;
      for (let bits = both; bits; bits &= bits - 1) {
        const bit = bits & -bits, u = 32 * w + 31 - Math.clz32(bit);
        const i = a.prefix[at] + popcount(a.layers[at] & (bit - 1)), j = b.prefix[at] + popcount(b.layers[at] & (bit - 1));
        let differs = false;
        if (f === 1) {
          entries++;
          differs = a.original[i] !== b.original[j];
        } else {
          entries += 4;
          for (let k = 0; k < 4; k++) if (a.rests[4 * i + k] !== b.rests[4 * j + k]) differs = true;
        }
        if (differs) {
          conflicts.push({
            home: u, edition: f, refusal: `Conflicting copies of event (${u}, ${f})`,
            a: f === 1 ? [a.original[i]] : Array.from(a.rests.subarray(4 * i, 4 * i + 4)),
            b: f === 1 ? [b.original[j]] : Array.from(b.rests.subarray(4 * j, 4 * j + 4)),
          });
        }
        size++;
      }
    }
    common.sizes[f - 1] = size;
    common.events += size;
  }
  for (const conflict of conflicts) {
    const pa = pastIn(a, conflict.home, conflict.edition), pb = pastIn(b, conflict.home, conflict.edition);
    let differ = 0;
    for (let i = 0; i < pa.layers.length; i++) differ += popcount(pa.layers[i] ^ pb.layers[i]);
    conflict.under = differ;
  }
  const counts = orderCounts(run, common);
  return {
    edition, common, both: common.events, onlyA: a.events - common.events, onlyB: b.events - common.events,
    entries, conflicts, agreed: conflicts.length === 0,
    pairs: counts.pairs, related: counts.related, unrelated: counts.unrelated,
  };
}

// The common page a control alters: one of the highest edition. Of those it is
// the first on the list prefer (the homes a drawing shows), else the lowest home.
export function controlPage(common, prefer = null) {
  for (let f = common.edition; f >= 1; f--) {
    if (!common.sizes[f - 1]) continue;
    if (prefer) for (const home of prefer) if (holds(common, home, f)) return {home, edition: f};
    return {home: homesAt(common, f)[0], edition: f};
  }
  return null;
}

// Pages in both books, in the first only and in the second only, for both
// observers at edition e of their own count, for every e. The book of a home at
// edition e holds page g of the homes its last book holds page g + horizon - e
// of, so one walk per observer serves all editions.
export function overlap(run, homeA, homeB) {
  if (!run.everyHome) throw new Error('The comparison needs a run in which every home authors');
  const {horizon} = run, a = reach(run, homeA, horizon), b = reach(run, homeB, horizon), {words} = a;
  const both = new Int32Array(horizon + 1), onlyA = new Int32Array(horizon + 1), onlyB = new Int32Array(horizon + 1);
  let sum = 0, sumA = 0, sumB = 0, first = 0;
  for (let e = 1; e <= horizon; e++) {
    const at = (horizon - e) * words;
    let shared = 0;
    for (let w = 0; w < words; w++) shared += popcount(a.layers[at + w] & b.layers[at + w]);
    sum += shared;
    sumA += a.sizes[horizon - e];
    sumB += b.sizes[horizon - e];
    both[e] = sum;
    onlyA[e] = sumA - sum;
    onlyB[e] = sumB - sum;
    if (sum && !first) first = e;
  }
  return {
    both, onlyA, onlyB, firstShared: first,
    aHearsB: run.arrival[homeA * run.A + homeB], bHearsA: run.arrival[homeB * run.A + homeA],
  };
}

// ------------------------------------------------------- lines for the drawings

// A shortest line of contacts from one home to another: each home touches the
// next. Ties take the lowest side.
export function line(screen, from, to) {
  const d = distances(screen, to), path = [from];
  for (let h = from; h !== to;) {
    for (let k = 0; k < 3; k++) {
      const peer = screen.across[3 * h + k];
      if (d[peer] === d[h] - 1) {
        h = peer;
        break;
      }
    }
    path.push(h);
  }
  return Int32Array.from(path);
}

// A line of contacts that leaves a home on the side away from another home:
// every home on it is one contact further from the start, and the start lies
// on a shortest line from that other home to each of them. It runs to the
// farthest such home (lowest number on ties).
export function lineAway(screen, start, from) {
  const d = distances(screen, start), e = distances(screen, from), gap = e[start];
  let end = start;
  for (let u = 0; u < screen.n; u++) if (e[u] === d[u] + gap && d[u] > d[end]) end = u;
  const path = [end];
  for (let h = end; h !== start;) {
    for (let k = 0; k < 3; k++) {
      const peer = screen.across[3 * h + k];
      if (d[peer] === d[h] - 1 && e[peer] === d[peer] + gap) {
        h = peer;
        break;
      }
    }
    path.push(h);
  }
  return Int32Array.from(path.reverse());
}

// The homes a drawing of one observer's book samples: a line of contacts through
// the home that is a shortest line between any two of its homes. It follows a
// shortest line towards the farthest home (lowest number) for m steps and
// continues behind the home on a line away from the m-th home. m is the choice
// that makes the shorter of the two arms as long as it can be (the larger m on
// ties). Returned left to right with the observer at index centre.
export function meridian(screen, home) {
  const {n} = screen, d = distances(screen, home), e = new Int32Array(n), queue = new Int32Array(n);
  let far = home;
  for (let u = 0; u < n; u++) if (d[u] > d[far]) far = u;
  const right = line(screen, home, far);
  let best = 1, reach = -1;
  for (let m = 1; m < right.length; m++) {
    distances(screen, right[m], e, queue);
    let behind = 0;
    for (let u = 0; u < n; u++) if (e[u] === d[u] + m && d[u] > behind) behind = d[u];
    if (Math.min(m, behind) >= reach) {
      reach = Math.min(m, behind);
      best = m;
    }
  }
  const left = lineAway(screen, home, right[best]);
  const homes = new Int32Array(left.length + best);
  for (let i = 0; i < left.length; i++) homes[left.length - 1 - i] = left[i];
  homes.set(right.subarray(1, best + 1), left.length);
  return {homes, centre: left.length - 1};
}

// The homes a drawing of two books samples: a shortest line between the two
// observers, continued behind each of them on a line away from the other.
// Along the whole line the count of contacts to each observer changes by one
// per step. at[0], at[1] index the observers.
export function span(screen, homeA, homeB) {
  const middle = line(screen, homeA, homeB);
  const left = lineAway(screen, homeA, homeB), right = lineAway(screen, homeB, homeA);
  const homes = new Int32Array(left.length + middle.length + right.length - 2);
  for (let i = 0; i < left.length; i++) homes[left.length - 1 - i] = left[i];
  homes.set(middle.subarray(1), left.length);
  homes.set(right.subarray(1), left.length + middle.length - 1);
  return {homes, at: [left.length - 1, left.length + middle.length - 2]};
}
