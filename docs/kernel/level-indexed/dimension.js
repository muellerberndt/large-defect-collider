// The view `dimension`: five stations, ten pairs, and the two accounts of
// their paid order. A pure reader of a settled history of the rule alone,
// ported from the law's unlabelled survey (experiments/current/
// unlabelled_survey: survey.py with contacts.cpp, panels.py, the routes and
// the two-lane surface of cover/check.py, and the prefix closure of audit.py).
// No DOM; runs in Node 22+, in browsers and in a worker.
//
// The reader erases the five source labels. It reads the low three bits of
// each journal word (0 to 2: a debit through that side; 3 to 5: a credit in
// that receiving slot), the journal starts, the contacts and the receiving
// order. A debit and its credit are matched by sender, side and directed
// ordinal. The charts and the surface are supplied constructions; the reader
// checks them against the paid order.
import {settle} from './kernel.js';
import {ORDER, replayFields, Sha256} from './replay.js';

export const FORMAT = 'ldc-level-indexed-dimension-1';
export const LAW = 'level_indexed_repair/0.1';
// Source pairs in lexicographic order, as in survey.py (combinations(range(5), 2)).
export const PAIRS = ['01', '02', '03', '04', '12', '13', '14', '23', '24', '34'];
const MASK = PAIRS.map(k => (1 << Number(k[0])) | (1 << Number(k[1])));
const PAIR_OF = new Int8Array(32).fill(-1);
MASK.forEach((m, i) => { PAIR_OF[m] = i; });
const fail = message => { throw new Error(message); };
export const sharesSource = (a, b) => [...a].some(c => b.includes(c));
// The pairs that have a receipt, in survey order. (An object lists keys such
// as '12' before '01', so never rely on the order of its keys.)
export const foundPairs = test => PAIRS.filter(k => Object.hasOwn(test.witnesses, k));
// The fifteen pairs of survey edges with no common source, in survey order.
export const INDEPENDENT = PAIRS.flatMap((a, i) => PAIRS.slice(i + 1).filter(b => !sharesSource(a, b)).map(b => [a, b]));

// ------------------------------------------------------------- the history
export function workingRegisters(opening) {
  const n = opening.hand.length, working = new Uint8Array(n).fill(1, 0, n - 1);
  for (const h of opening.inactive) working[h] = 0;
  return working;
}

/** Settle the stored opening with the kernel of the Collider. */
export function settleOpening(opening) {
  return settle(opening);
}

/**
 * The history fingerprint of engine.py (Settlement.fingerprint) over the
 * kernel's arrays, through replay.js. Equal fingerprints mean the browser
 * holds the stored history word for word.
 */
export function historyFingerprint(opening, x) {
  const n = opening.hand.length, working = workingRegisters(opening);
  const openingStock = new Int32Array(n), openingMask = new Uint8Array(n);
  for (let h = 0; h < n - 1; h++) if (working[h]) openingStock[h] = opening.stock;
  opening.sources.forEach((h, i) => { openingMask[h] = 1 << i; });
  const fields = replayFields({n, opening, openingStock, openingMask}, x);
  const hash = new Sha256();
  for (const name of ORDER) hash.update(fields[name].bytes);
  return hash.hex();
}

/** The pooled books with the labels erased: low three bits of every word. */
export function eraseLabels(x) {
  const op = new Uint8Array(x.tape.length);
  for (let i = 0; i < op.length; i++) op[i] = x.tape[i] & 7;
  return {op, start: Int32Array.from(x.start)};
}

/**
 * The paid relation of the books. For every directed contact (sender u,
 * side k) to a working receiver: the local versions of its debits in order.
 * For every receiving slot: the contact that feeds it. The o-th credit in a
 * slot matches the o-th debit of its contact.
 */
export function paidRelation({op, start}, {near, priority, sink}) {
  const n = sink + 1;
  if (start.length !== n + 1 || start[n] !== op.length || start[sink] !== start[n]) fail('Journal starts and words disagree');
  const count = new Int32Array(3 * n);
  for (let u = 0; u < sink; u++) {
    for (let i = start[u]; i < start[u + 1]; i++) {
      const o = op[i];
      if (o > 5) fail('Unknown journal word');
      if (o < 3 && near[3 * u + o] !== sink) count[3 * u + o]++;
    }
  }
  const linkStart = new Int32Array(3 * n + 1);
  for (let l = 0; l < 3 * n; l++) linkStart[l + 1] = linkStart[l] + count[l];
  const debitAt = new Int32Array(linkStart[3 * n]);
  const fill = linkStart.slice(0, 3 * n);
  for (let u = 0; u < sink; u++) {
    const s = start[u];
    for (let i = s; i < start[u + 1]; i++) {
      const o = op[i];
      if (o < 3 && near[3 * u + o] !== sink) debitAt[fill[3 * u + o]++] = i - s + 1;
    }
  }
  const slotLink = new Int32Array(3 * n).fill(-1);
  for (let v = 0; v < sink; v++) {
    for (let r = 0; r < 3; r++) {
      const u = priority[3 * v + r];
      if (u < 0) continue;
      let k = 0;
      while (k < 3 && near[3 * u + k] !== v) k++;
      if (k === 3) fail('A receiving slot names no contact');
      slotLink[3 * v + r] = 3 * u + k;
    }
  }
  const taken = new Int32Array(3 * n);
  for (let v = 0; v < sink; v++) {
    for (let i = start[v]; i < start[v + 1]; i++) {
      const o = op[i];
      if (o < 3) continue;
      if (slotLink[3 * v + o - 3] < 0) fail('A credit in an idle slot');
      taken[3 * v + o - 3]++;
    }
  }
  let fed = 0;
  for (let slot = 0; slot < 3 * n; slot++) {
    const l = slotLink[slot];
    if (l < 0) continue;
    if (taken[slot] !== count[l]) fail('A debit and its credits disagree in number');
    fed += count[l];
  }
  if (fed !== debitAt.length) fail('A contact feeds no slot or two slots');
  return {op, start, n, sink, near, priority, linkStart, debitAt, slotLink, paired: debitAt.length};
}

export const bookLength = (rel, u) => rel.start[u + 1] - rel.start[u];

/** survey.py Books.record: site, version, own credit, opcode and ordinal of one entry. */
export function record(rel, site, version) {
  const s = rel.start[site];
  if (!Number.isInteger(version) || version < 1 || version > bookLength(rel, site)) throw new RangeError('No such entry');
  const opcode = rel.op[s + version - 1];
  let credit = 0, ordinal = 0;
  for (let i = s; i < s + version; i++) {
    if (rel.op[i] >= 3) credit++;
    if (rel.op[i] === opcode) ordinal++;
  }
  return {site, version, credit, opcode, ordinal};
}

/**
 * The paid past of one entry as a prefix length per register (audit.py
 * Books.trail). A past holds a prefix of every book. Close it under the debit
 * matched to every credit it holds.
 */
export function pastOf(rel, site, version) {
  const {op, start, n, linkStart, debitAt, slotLink} = rel;
  const reach = new Int32Array(n), seen = new Int32Array(n), taken = new Int32Array(3 * n);
  const stack = [site];
  reach[site] = version;
  while (stack.length) {
    const v = stack.pop(), s = start[v];
    for (let i = seen[v]; i < reach[v]; i++) {
      const o = op[s + i];
      if (o < 3) continue;
      const slot = 3 * v + o - 3, l = slotLink[slot];
      const d = debitAt[linkStart[l] + taken[slot]++], u = (l / 3) | 0;
      if (d > reach[u]) { reach[u] = d; stack.push(u); }
    }
    seen[v] = reach[v];
  }
  return reach;
}

export const holds = (reach, e) => reach[e.site] >= e.version;

/** The past of the two closing observers and their common prefix per register. */
export function closingPasts(rel, bea) {
  const ada = pastOf(rel, 0, bookLength(rel, 0)), beas = pastOf(rel, bea, bookLength(rel, bea));
  const common = new Int32Array(rel.n);
  for (let u = 0; u < rel.n; u++) common[u] = Math.min(ada[u], beas[u]);
  let entries = 0, receipts = 0;
  for (let u = 0; u < rel.sink; u++) {
    entries += common[u];
    for (let i = rel.start[u]; i < rel.start[u] + common[u]; i++) if (rel.op[i] >= 3) receipts++;
  }
  return {ada, bea: beas, common, entries, receipts};
}

// ------------------------------------------------------ stations by spacing
/**
 * The contact graph rebuilt from the books (survey.py spread): the first
 * receipt in each working incoming slot names its issuer. It must equal the
 * registered contacts.
 */
export function contactGraph(rel, working) {
  const {op, start, sink, near, slotLink} = rel;
  const adj = Array.from({length: rel.n}, () => []);
  for (let u = 0; u < sink; u++) {
    if (!working[u]) continue;
    for (let r = 0; r < 3; r++) {
      let first = -1;
      for (let i = start[u]; i < start[u + 1]; i++) if (op[i] === 3 + r) { first = i; break; }
      if (first >= 0) adj[u].push((slotLink[3 * u + r] / 3) | 0);
    }
  }
  for (let u = 0; u < sink; u++) {
    const registered = working[u] ? [0, 1, 2].map(k => near[3 * u + k]).filter(v => v !== sink) : [];
    if (registered.length !== adj[u].length || registered.some(v => !adj[u].includes(v))) fail('Rebuilt contacts differ from the registered contacts');
    if (adj[u].some(v => !adj[v].includes(u))) fail('Rebuilt contacts are not mutual');
  }
  return adj;
}

function hops(adj, from) {
  const d = new Int32Array(adj.length).fill(-1), queue = [from];
  d[from] = 0;
  for (let i = 0; i < queue.length; i++) {
    const v = queue[i];
    for (const w of adj[v]) if (d[w] < 0) { d[w] = d[v] + 1; queue.push(w); }
  }
  return d;
}

/**
 * Five stations: Ada, then each time the register farthest in contacts from
 * the stations chosen so far, the smaller register on a tie. The spacing is
 * that count of contacts when the station is chosen: a count, no distance.
 */
export function spreadStations(adj) {
  const sites = [0], spacing = [0], d = hops(adj, 0);
  while (sites.length < 5) {
    let u = 0;
    for (let i = 1; i < d.length; i++) if (d[i] > d[u]) u = i;
    if (!(d[u] > 0)) fail('Fewer than five stations are reachable');
    sites.push(u);
    spacing.push(d[u]);
    const e = hops(adj, u);
    for (let i = 0; i < d.length; i++) if (d[i] >= 0 && e[i] >= 0 && e[i] < d[i]) d[i] = e[i];
  }
  return {sites, spacing};
}

export function firstIssue(rel, site) {
  for (let i = rel.start[site]; i < rel.start[site + 1]; i++) if (rel.op[i] < 3) return {site, version: i - rel.start[site] + 1};
  return fail('A station never pays');
}

// ------------------------------------------------------------- the survey
// Marked entries grouped by register, for the ordered passes below.
function marking(rel, marks) {
  const sorted = marks.map((e, bit) => ({...e, bits: 1 << bit})).sort((a, b) => a.site - b.site || a.version - b.version);
  const head = new Int32Array(rel.n).fill(-1);
  for (let i = sorted.length - 1; i >= 0; i--) head[sorted[i].site] = i;
  return {sorted, head};
}

/**
 * Visit every entry once in an order that keeps the paid relation: an entry
 * follows the previous entry of its book, a credit follows its debit. A
 * register reads until a credit waits for its debit, and that debit wakes it.
 * enter(u, version, opcode, from) runs at each entry; from is the index of
 * the matched debit's stored value for a credit, -1 for a debit. store(u, at)
 * keeps the value of a debit to a working register at index at.
 */
function walk(rel, {store, enter}) {
  const {op, start, n, sink, near, linkStart, slotLink} = rel;
  const done = new Int32Array(3 * n), taken = new Int32Array(3 * n), wait = new Int32Array(3 * n).fill(-1);
  const next = new Int32Array(n), stack = [];
  for (let u = sink - 1; u >= 0; u--) if (start[u + 1] > start[u]) stack.push(u);
  let visited = 0;
  while (stack.length) {
    const u = stack.pop(), s = start[u], e = start[u + 1] - s;
    let i = next[u];
    while (i < e) {
      const o = op[s + i];
      if (o < 3) {
        enter(u, i + 1, o, -1);
        const l = 3 * u + o;
        if (near[l] !== sink) {
          store(u, linkStart[l] + done[l]++);
          const w = wait[l];
          if (w >= 0) { wait[l] = -1; stack.push(w); }
        }
      } else {
        const slot = 3 * u + o - 3, l = slotLink[slot], c = taken[slot];
        if (c >= done[l]) { wait[l] = u; break; }
        taken[slot] = c + 1;
        enter(u, i + 1, o, linkStart[l] + c);
      }
      i++;
    }
    visited += i - next[u];
    next[u] = i;
  }
  if (visited !== op.length) fail('The books admit no order: a credit waits for a debit that never comes');
}

/**
 * survey.py Books.measure: for each pair of the five issues, every receipt in
 * the common past whose paid past holds exactly that pair, and the earliest
 * such receipt by local version (the smaller register on a tie).
 */
export function measure(rel, issues, common) {
  const {sorted, head} = marking(rel, issues);
  const linkBits = new Uint8Array(rel.paired), bits = new Uint8Array(rel.n), cursor = head.slice();
  const counts = new Float64Array(32), best = PAIRS.map(() => null), selected = new Array(issues.length).fill(0);
  walk(rel, {
    store: (u, at) => { linkBits[at] = bits[u]; },
    enter: (u, version, o, from) => {
      let m = bits[u];
      if (from >= 0) m |= linkBits[from];
      const c = cursor[u], marked = c >= 0 && sorted[c].version === version;
      if (marked) {
        m |= sorted[c].bits;
        cursor[u] = c + 1 < sorted.length && sorted[c + 1].site === u ? c + 1 : -1;
      }
      bits[u] = m;
      if (marked) selected[31 - Math.clz32(sorted[c].bits)] = m;
      if (from >= 0 && version <= common[u]) {
        counts[m]++;
        const k = PAIR_OF[m];
        if (k >= 0 && (!best[k] || version < best[k][0] || (version === best[k][0] && u < best[k][1]))) best[k] = [version, u];
      }
    },
  });
  const pairs = {}, witnesses = {};
  PAIRS.forEach((k, i) => { pairs[k] = counts[MASK[i]]; });
  PAIRS.forEach((k, i) => { if (best[i]) witnesses[k] = record(rel, best[i][1], best[i][0]); });
  return {sources: issues.map(e => record(rel, e.site, e.version)), selectedPast: selected, pairs, witnesses};
}

/**
 * The order among the selected events (survey.py chart_order without the
 * funded track): the five issues, the receipts, then the two closing entries.
 * ancestors[i] has bit j when event j lies in the paid past of event i.
 */
export function orderOf(rel, test, bea, ends) {
  const found = foundPairs(test), names = ['s0', 's1', 's2', 's3', 's4', ...found];
  const events = [...test.sources, ...found.map(k => test.witnesses[k])].map(r => ({site: r.site, version: r.version}));
  const reaches = events.map(e => pastOf(rel, e.site, e.version));
  for (const [name, site, reach] of [['Ada', 0, ends.ada], ['Bea', bea, ends.bea]]) {
    const e = {site, version: bookLength(rel, site)};
    if (events.some(f => f.site === e.site && f.version === e.version)) continue;
    names.push(name); events.push(e); reaches.push(reach);
  }
  const ancestors = reaches.map(reach => events.reduce((m, e, j) => (holds(reach, e) ? m + 2 ** j : m), 0));
  return {names, events: events.map(e => record(rel, e.site, e.version)), ancestors, reaches};
}

/** Where a paid past lies: per home, bit 0 for lane 0 and bit 1 for lane 1. */
export function pastSummary(reach, sink) {
  const homes = new Uint8Array(sink / 2);
  let registers = 0, entries = 0;
  for (let u = 0; u < sink; u++) {
    if (!reach[u]) continue;
    registers++;
    entries += reach[u];
    homes[u >> 1] |= 1 << (u & 1);
  }
  return {registers, entries, homes: homes.reduce((c, f) => c + (f ? 1 : 0), 0), lanes: homes};
}

// ------------------------------------------------------- routes (sphere 1)
/**
 * cover/check.py ten_paths: from each issue, the fewest paid hops to every
 * entry it reaches, a step along the own book costing nothing. A route is
 * traced back from a receipt; on a tie the own book is preferred.
 */
export function witnessRoutes(rel, test) {
  const {op, start, sink, linkStart, debitAt, slotLink} = rel;
  const roots = test.sources.map(r => start[r.site] + r.version - 1);
  const far = op.length + 1, hopsLink = roots.map(() => new Int32Array(rel.paired));
  const here = roots.map(() => new Int32Array(rel.n).fill(far));
  const viaPayment = new Uint8Array(op.length);
  walk(rel, {
    store: (u, at) => { for (let s = 0; s < 5; s++) hopsLink[s][at] = here[s][u]; },
    enter: (u, version, o, from) => {
      const j = start[u] + version - 1;
      for (let s = 0; s < 5; s++) {
        let d = here[s][u];
        if (j === roots[s]) d = 0;
        if (from >= 0 && hopsLink[s][from] + 1 < d) { d = hopsLink[s][from] + 1; viaPayment[j] |= 1 << s; }
        here[s][u] = d;
      }
    },
  });
  // The debit matched to the credit at global index j.
  const siteOf = j => { let lo = 0, hi = sink; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (start[m] <= j) lo = m; else hi = m - 1; } return lo; };
  const parent = j => {
    const v = siteOf(j), slot = 3 * v + op[j] - 3;
    let ordinal = 0;
    for (let i = start[v]; i <= j; i++) if (op[i] === op[j]) ordinal++;
    const l = slotLink[slot], u = (l / 3) | 0;
    return start[u] + debitAt[linkStart[l] + ordinal - 1] - 1;
  };
  const rec = j => { const u = siteOf(j); return record(rel, u, j - start[u] + 1); };
  const paths = {};
  for (const k of foundPairs(test)) {
    const w = test.witnesses[k];
    paths[k] = {};
    for (const c of k) {
      const s = Number(c), root = roots[s];
      let point = start[w.site] + w.version - 1;
      const links = [];
      while (point !== root) {
        if (viaPayment[point] & (1 << s)) {
          const before = parent(point);
          links.push([rec(before), rec(point)]);
          point = before;
        } else {
          if (point === start[siteOf(point)]) fail('A route leaves its book before the issue');
          point -= 1;
        }
      }
      links.reverse();
      const stations = [test.sources[s].site, ...links.map(([, arrive]) => arrive.site)];
      if (stations.at(-1) !== w.site) fail('A route ends away from its receipt');
      paths[k][c] = {stations, paidLinks: links};
    }
  }
  const support = Object.fromEntries(Object.entries(paths).map(([k, ends]) => [k, new Set(Object.values(ends).flatMap(p => p.stations))]));
  const independent = INDEPENDENT.filter(([a, b]) => support[a] && support[b]).map(([a, b]) => {
    const homesA = new Set([...support[a]].map(u => u >> 1));
    const shared = [...support[b]].filter(u => support[a].has(u)).sort((x, y) => x - y);
    const homes = [...new Set([...support[b]].map(u => u >> 1))].filter(h => homesA.has(h)).sort((x, y) => x - y);
    return {pairs: [a, b], sharedStations: shared, sharedHomes: homes};
  });
  const paidLinkLengths = Object.fromEntries(Object.entries(paths).map(([k, p]) => [k, Object.values(p).map(x => x.paidLinks.length)]));
  return {paths, independent, paidLinkLengths};
}

// ---------------------------------------------- the two-lane surface (cover)
const FACES = [
  [0, 1, 2], [0, 3, 1], [0, 2, 4], [0, 6, 3], [0, 4, 6], [1, 5, 2], [1, 3, 7], [1, 7, 5], [2, 8, 4], [2, 5, 8],
  [3, 6, 9], [3, 9, 7], [4, 10, 6], [4, 8, 10], [5, 7, 11], [5, 11, 8], [6, 10, 9], [7, 9, 11], [8, 11, 10], [9, 10, 11],
];

/**
 * The whole screen of one level (screen.py Screen, combinatorics only): the
 * corners of every home, and for every side the home across and its side
 * number there. Children of home i are 4i to 4i+3; midpoints are numbered by
 * the sorted code of their side.
 */
export function sphereScreen(level) {
  let homes = FACES.map(f => f.slice()), corners = 12;
  for (let t = 0; t < level; t++) {
    const codes = [];
    for (const [a, b, c] of homes) for (const [p, q] of [[a, b], [b, c], [c, a]]) codes.push(Math.min(p, q) * corners + Math.max(p, q));
    const unique = [...new Set(codes)].sort((x, y) => x - y), rank = new Map(unique.map((c, i) => [c, i]));
    const next = [];
    homes.forEach(([a, b, c], h) => {
      const [x, y, z] = [0, 1, 2].map(k => corners + rank.get(codes[3 * h + k]));
      next.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]);
    });
    homes = next;
    corners += unique.length;
  }
  const slot = new Map();
  homes.forEach((tri, h) => tri.forEach((p, k) => slot.set(p * corners + tri[(k + 1) % 3], 3 * h + k)));
  const across = new Int32Array(3 * homes.length), back = new Int32Array(3 * homes.length);
  homes.forEach((tri, h) => tri.forEach((p, k) => {
    const t = slot.get(tri[(k + 1) % 3] * corners + p);
    if (t === undefined) fail('A side has no reverse');
    across[3 * h + k] = (t / 3) | 0;
    back[3 * h + k] = t % 3;
  }));
  const ring = new Int32Array(corners);
  for (const tri of homes) for (const p of tri) ring[p]++;
  if (corners - 3 * homes.length / 2 + homes.length !== 2 || ring.some(r => r !== 5 && r !== 6) ||
      ring.filter(r => r === 5).length !== 12) fail('Not the refined icosahedron');
  return {level, homes, corners, across, back, ring};
}

/**
 * cover/check.py surface: every home taken once per lane. Crossing a side
 * switches the lane. Faces are traced by crossing a side and taking the next
 * side of the home reached. Returns the counts and the dart map.
 */
export function twoLaneSurface(screen) {
  const n = 2 * screen.homes.length, twin = new Int32Array(3 * n);
  for (let d = 0; d < 3 * n; d++) {
    const u = (d / 3) | 0, k = d % 3, h = u >> 1;
    twin[d] = 3 * (2 * screen.across[3 * h + k] + 1 - (u & 1)) + screen.back[3 * h + k];
  }
  for (let d = 0; d < 3 * n; d++) if (twin[d] === d || twin[twin[d]] !== d) fail('Sides do not pair');
  const reached = new Uint8Array(n), queue = [0];
  reached[0] = 1;
  for (let i = 0; i < queue.length; i++) {
    for (let k = 0; k < 3; k++) {
      const v = (twin[3 * queue[i] + k] / 3) | 0;
      if (!reached[v]) { reached[v] = 1; queue.push(v); }
    }
  }
  const visited = new Uint8Array(3 * n), faces = [], census = {}, byCorner = new Map();
  for (let d = 0; d < 3 * n; d++) {
    if (visited[d]) continue;
    const cycle = [];
    let step = d;
    while (!visited[step]) {
      visited[step] = 1;
      cycle.push(step);
      const t = twin[step];
      step = 3 * ((t / 3) | 0) + ((t % 3) + 1) % 3;
    }
    if (step !== d) fail('A face does not close');
    const verts = new Set(cycle.map(x => (x / 3) | 0));
    const corner = new Set(cycle.map(x => screen.homes[((x / 3) | 0) >> 1][x % 3]));
    if (verts.size !== cycle.length || corner.size !== 1) fail('A face revisits a station or leaves its corner');
    const c = [...corner][0];
    faces.push({corner: c, darts: cycle});
    census[cycle.length] = (census[cycle.length] ?? 0) + 1;
    byCorner.set(c, [...(byCorner.get(c) ?? []), cycle.length]);
  }
  for (const [c, lengths] of byCorner) {
    const degree = screen.ring[c], want = degree % 2 ? [2 * degree] : [degree, degree];
    if (lengths.slice().sort((a, b) => a - b).join() !== want.join()) fail('A corner lifts to the wrong faces');
  }
  const edges = 3 * n / 2, euler = n - edges + faces.length;
  return {
    vertices: n, edges, faces: faces.length, connected: queue.length === n,
    faceLengthCensus: Object.fromEntries(Object.entries(census).sort((a, b) => a[0] - b[0])),
    oddBaseCornerIds: [...screen.ring.keys()].filter(c => screen.ring[c] % 2),
    euler, orientableGenus: 1 - euler / 2, twin, faceList: faces,
  };
}

/**
 * cover/check.py route: every directed contact of a working register is an
 * edge of the surface, and every working payment runs along one; payments
 * into a collector end there.
 */
export function contactsOnSurface(rel, working, surface) {
  const {op, start, sink, near} = rel;
  const directed = {working: 0, collecting: 0}, used = {working: new Set(), collecting: new Set()};
  for (let u = 0; u < sink; u++) {
    for (let k = 0; k < 3; k++) {
      const v = (surface.twin[3 * u + k] / 3) | 0;
      if (near[3 * u + k] !== (working[v] ? v : sink)) fail('A contact is no edge of the surface');
      if (!working[u]) continue;
      let count = 0;
      for (let i = start[u]; i < start[u + 1]; i++) if (op[i] === k) count++;
      const kind = working[v] ? 'working' : 'collecting';
      directed[kind] += count;
      if (count) used[kind].add(3 * u + k);
    }
  }
  if (2 * directed.working + directed.collecting !== op.length) fail('Payments and words disagree');
  return {totalWords: op.length, directedDebits: directed,
    usedDirectedDoors: {working: used.working.size, collecting: used.collecting.size}};
}

// -------------------------------------------------------------- the charts
// panels.py tetrahedral_panel: one issue at the centre of a tetrahedron, four
// at its corners, at chart date 0; each receipt at date 16.
const TETRA = [[8, 8, 8], [8, -8, -8], [-8, 8, -8], [-8, -8, 8]];
export function tetrahedralChart(observed) {
  const points = {};
  [[0, 0, 0], ...TETRA].forEach((x, i) => { points[`s${i}`] = [0, ...x]; });
  for (const pair of observed) {
    const i = Number(pair[0]), j = Number(pair[1]);
    let place;
    if (i === 0) {
      const [x, y, z] = TETRA[j - 1];
      place = [x + 1, y, z];
    } else {
      place = TETRA[i - 1].map((x, k) => (x === TETRA[j - 1][k] ? 18 * (x > 0 ? 1 : -1) : 0));
    }
    points[pair] = [16, ...place];
  }
  return points;
}

// The nine-pair plane of experiments/commands/vacancy/chart/pages/plane.py:
// (date, x, y) in tenths, all five issues at date 0.
const NINE_SOURCES = [[-60, 0], [0, 30], [0, 20], [60, 0], [0, 90]];
const NINE_SEALS = {
  '02': [42, -20, -10], '01': [41, -40, 30], '04': [71, -60, 70], '14': [31, 0, 60], '03': [109, 0, -90],
  '12': [31, 0, 0], '23': [42, 20, -10], '13': [41, 40, 30], '34': [71, 60, 70],
};
// panels.py fit for fewer than ten pairs: relabel the nine-pair plane so that
// the first missing pair takes the place of its missing pair.
export function planeChart(pairs, observed) {
  const missing = PAIRS.find(k => pairs[k] === 0);
  if (!missing) fail('A plane chart needs a missing pair');
  const order = [Number(missing[0]), Number(missing[1]), ...[0, 1, 2, 3, 4].filter(k => !missing.includes(String(k)))];
  const perm = {};
  order.forEach((k, i) => { perm[k] = [2, 4, 0, 1, 3][i]; });
  const points = {};
  for (let k = 0; k < 5; k++) points[`s${k}`] = [0, ...NINE_SOURCES[perm[k]]];
  for (const pair of observed) {
    const key = [perm[Number(pair[0])], perm[Number(pair[1])]].sort((a, b) => a - b).join('');
    if (!NINE_SEALS[key]) fail('The plane has no place for this pair');
    points[pair] = NINE_SEALS[key].slice();
  }
  return points;
}

// Both closing entries far later, Ada and Bea one unit apart (panels.py fit).
function closing(points, order, dims) {
  const a = order.names.indexOf('Ada'), b = order.names.indexOf('Bea');
  const aLater = Math.floor(order.ancestors[a] / 2 ** b) % 2, bLater = Math.floor(order.ancestors[b] / 2 ** a) % 2;
  points.Ada = [1000 + 100 * aLater, 0, ...new Array(dims - 1).fill(0)];
  points.Bea = [1000 + 100 * bLater, 1, ...new Array(dims - 1).fill(0)];
  return points;
}

/**
 * A chart keeps the order when, for every ordered pair of events, the second
 * lies in or on the future light cone of the first exactly when the first is
 * in its paid past. Every absent paid path is read as spacelike.
 */
export function checkChart(points, order) {
  const names = Object.keys(points);
  let comparisons = 0, agree = 0;
  const disagreements = [];
  for (const p of names) {
    for (const q of names) {
      if (p === q) continue;
      const u = points[p], v = points[q], dt = v[0] - u[0];
      let norm = 0;
      for (let k = 1; k < u.length; k++) norm += (v[k] - u[k]) ** 2;
      const i = order.names.indexOf(p), j = order.names.indexOf(q);
      if (i < 0 || j < 0) fail('The chart names an event the order lacks');
      const cone = dt > 0 && dt * dt >= norm, past = Math.floor(order.ancestors[j] / 2 ** i) % 2 === 1;
      comparisons++;
      if (cone === past) agree++;
      else disagreements.push([p, q]);
    }
  }
  return {events: names.length, comparisons, agree, disagreements};
}

/** panels.py fit: the smallest flat chart of the survey and its exact check. */
export function panelOf(test, order) {
  const observed = foundPairs(test);
  if (test.selectedPast.join() !== '1,2,4,8,16' || observed.length <= 4) fail('The panel needs five incomparable issues and more than four pairs');
  const ten = observed.length === 10;
  const dims = ten ? 3 : 2;
  const points = closing(ten ? tetrahedralChart(observed) : planeChart(test.pairs, observed), order, dims);
  return {minimumSpatialDimension: dims, events: Object.keys(points).length, distinctPairs: observed.length, coordinates: points};
}

/** The tetrahedral chart for any set of found pairs, with both closing entries. */
export function solidChart(test, order) {
  return closing(tetrahedralChart(foundPairs(test)), order, 3);
}

// --------------------------------------------- drawing the pairs in a plane
// Five places with one crossing: centre D, outer triangle A B C, and E inside
// the triangle D A B. The edges E-C and D-A cross. Station i sits at place i
// before any relabelling.
export const FLAT_PLACES = [[0, 0.12], [-0.86, 0.62], [0.86, 0.62], [0, -0.92], [-0.2, 0.43]];

const orient = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const within = (a, b, c) => Math.min(a[0], b[0]) - 1e-12 <= c[0] && c[0] <= Math.max(a[0], b[0]) + 1e-12 &&
  Math.min(a[1], b[1]) - 1e-12 <= c[1] && c[1] <= Math.max(a[1], b[1]) + 1e-12;
/** Whether two closed segments meet. */
export function segmentsMeet(a, b, c, d) {
  const d1 = orient(c, d, a), d2 = orient(c, d, b), d3 = orient(a, b, c), d4 = orient(a, b, d);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  return (d1 === 0 && within(c, d, a)) || (d2 === 0 && within(c, d, b)) || (d3 === 0 && within(a, b, c)) || (d4 === 0 && within(a, b, d));
}

/** Every meeting of two straight edges that share no station. */
export function crossings(places, edges) {
  const out = [];
  for (let i = 0; i < edges.length; i++) {
    for (let j = i + 1; j < edges.length; j++) {
      const [a, b] = [edges[i], edges[j]];
      if (sharesSource(a, b)) continue;
      const p = places[a[0]], q = places[a[1]], r = places[b[0]], s = places[b[1]];
      if (!segmentsMeet(p, q, r, s)) continue;
      const den = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]);
      const t = den ? ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / den : 0.5;
      out.push({pairs: [a, b], at: [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]});
    }
  }
  return out;
}

function permutations(items) {
  if (items.length <= 1) return [items.slice()];
  return items.flatMap((x, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map(p => [x, ...p]));
}

/** Stations on the five places, with as few crossings as the places allow. */
export function flatDrawing(edges) {
  let best = null;
  for (const perm of permutations([0, 1, 2, 3, 4])) {
    const places = {};
    perm.forEach((station, place) => { places[station] = FLAT_PLACES[place]; });
    const found = crossings(places, edges);
    if (!best || found.length < best.crossings.length) best = {places, crossings: found};
    if (!found.length) break;
  }
  return best;
}

// --------------------------------------------------------------- one domain
/**
 * The whole reading of one settled history. opening: the stored opening;
 * x: the kernel's result. Returns plain data (typed arrays for drawing).
 * options.selections: which selections to measure (spread always).
 * options.routes: trace the twenty routes and build the two-lane surface.
 */
export function readDomain(opening, x, {selections = ['spread'], routes = false, orders = ['spread']} = {}) {
  const n = opening.hand.length, sink = n - 1, working = workingRegisters(opening);
  const rel = paidRelation(eraseLabels(x), {near: opening.near, priority: x.priority, sink});
  const adj = contactGraph(rel, working);
  const {sites, spacing} = spreadStations(adj);
  const ends = closingPasts(rel, opening.bea);
  const choose = {
    spread: () => sites.map(u => firstIssue(rel, u)),
    installed: () => opening.sources.map(u => firstIssue(rel, u)),
    oneBook: () => {
      const out = [];
      for (let i = rel.start[0]; i < rel.start[1] && out.length < 5; i++) if (rel.op[i] < 3) out.push({site: 0, version: i - rel.start[0] + 1});
      return out;
    },
  };
  const tests = {}, order = {};
  for (const key of selections) {
    tests[key] = measure(rel, choose[key](), ends.common);
    if (orders.includes(key)) order[key] = orderOf(rel, tests[key], opening.bea, ends);
  }
  const spread = tests.spread, spreadOrder = order.spread;
  const pasts = {};
  if (spreadOrder) {
    foundPairs(spread).forEach((k, i) => { pasts[k] = pastSummary(spreadOrder.reaches[5 + i], sink); });
  }
  const result = {
    homes: sink / 2, registers: n, working: working.reduce((a, b) => a + b, 0), entries: rel.op.length,
    payments: x.payments, paired: rel.paired, stations: sites.map((site, i) => ({site, spacing: spacing[i]})),
    common: {entries: ends.common.reduce((a, b) => a + b, 0), receipts: ends.receipts}, tests, pasts,
    order: Object.fromEntries(Object.entries(order).map(([k, o]) => [k, {names: o.names, events: o.events, ancestors: o.ancestors}])),
  };
  if (spreadOrder && foundPairs(spread).length > 4) {
    const o = result.order.spread;
    result.panel = panelOf(spread, o);
    result.panel.check = checkChart(result.panel.coordinates, o);
    const solid = solidChart(spread, o);
    result.solid = {coordinates: solid, check: checkChart(solid, o)};
  }
  if (routes) {
    const level = opening.level;
    const surface = twoLaneSurface(sphereScreen(level));
    result.surface = {...surface, contacts: contactsOnSurface(rel, working, surface)};
    delete result.surface.twin;
    delete result.surface.faceList;
    result.routes = witnessRoutes(rel, spread);
  }
  return result;
}
