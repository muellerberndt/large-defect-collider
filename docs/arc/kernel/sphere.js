// The screen and the load repair of model/candidate_laws/chime/sphere.py: the subdivided
// icosahedron, side adjacency, the dependency layers of a pass, the pass itself, the
// journal flood and the consent word, and the audit of the comparison records.
// No dependencies; runs unchanged in browsers and in Node.

const BASE = [
  [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
  [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
  [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
];
const KEY = 2 ** 22; // above every corner index up to Level 9

// sphere(level): consistently oriented faces, midpoints numbered in sorted edge order.
export function sphere(level) {
  if (!Number.isInteger(level) || level < 0) throw new RangeError('level must be nonnegative');
  let faces = BASE.map((f) => f.slice());
  for (let l = 0; l < level; l++) {
    const keys = new Set();
    for (const f of faces) {
      for (let i = 0; i < 3; i++) {
        const a = f[i];
        const b = f[(i + 2) % 3];
        keys.add(Math.min(a, b) * KEY + Math.max(a, b));
      }
    }
    const sorted = [...keys].sort((x, y) => x - y);
    const mid = new Map();
    let next = faces.length / 2 + 2;
    for (const k of sorted) mid.set(k, next++);
    const m = (a, b) => mid.get(Math.min(a, b) * KEY + Math.max(a, b));
    const out = [];
    for (const [a, b, c] of faces) {
      const x = m(a, b);
      const y = m(b, c);
      const z = m(c, a);
      out.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]);
    }
    faces = out;
  }
  return faces;
}

// adjacency(faces): the home across each side (f[s], f[s+1]).
export function adjacency(faces) {
  const sides = new Map();
  faces.forEach((f, i) => {
    for (let s = 0; s < 3; s++) sides.set(f[s] * KEY + f[(s + 1) % 3], i);
  });
  if (sides.size !== 3 * faces.length) throw new Error('duplicate directed side');
  return faces.map((f) => [0, 1, 2].map((s) => sides.get(f[(s + 1) % 3] * KEY + f[s])));
}

// _layers(pairs, partners, reverse): disjoint batches of [id, u, v, us, vs] in order.
export function layers(pairs, partners, reverse = false) {
  const depth = new Int32Array(partners.length);
  const batches = new Map();
  const m = pairs.length;
  for (let k = 0; k < m; k++) {
    const i = reverse ? m - 1 - k : k;
    const [a, b] = pairs[i];
    const d = Math.max(depth[a], depth[b]);
    depth[a] = depth[b] = d + 1;
    if (!batches.has(d)) batches.set(d, []);
    batches.get(d).push(i, a, b, partners[a].indexOf(b), partners[b].indexOf(a));
  }
  const keys = [...batches.keys()].sort((x, y) => (reverse ? y - x : x - y));
  return keys.map((d) => Int32Array.from(batches.get(d)));
}

// _pass(loads, layers, coins): codes[home*3 + slot] = 27a + 9b + 3x + y, local end first.
export function repairPass(loads, layerList, coins, codes) {
  for (const batch of layerList) {
    for (let q = 0; q < batch.length; q += 5) {
      const id = batch[q];
      const u = batch[q + 1];
      const v = batch[q + 2];
      const a = loads[u];
      const b = loads[v];
      const total = a + b;
      const x = (total >> 1) + (total & coins[id]);
      const y = total - x;
      codes[u * 3 + batch[q + 3]] = 27 * a + 9 * b + 3 * x + y;
      codes[v * 3 + batch[q + 4]] = 27 * b + 9 * a + 3 * y + x;
      loads[u] = x;
      loads[v] = y;
    }
  }
  return codes;
}

// Breadth-first distances from one home on the side graph (Int32Array, -1 if unreached).
export function distances(neighbors, from, out = new Int32Array(neighbors.length)) {
  out.fill(-1);
  out[from] = 0;
  const queue = new Int32Array(neighbors.length);
  let head = 0;
  let tail = 0;
  queue[tail++] = from;
  while (head < tail) {
    const i = queue[head++];
    const row = neighbors[i];
    for (let s = 0; s < 3; s++) {
      const j = row[s];
      if (out[j] < 0) {
        out[j] = out[i] + 1;
        queue[tail++] = j;
      }
    }
  }
  return out;
}

// Eccentricity of every home; throws on a disconnected screen.
export function eccentricities(neighbors) {
  const n = neighbors.length;
  const ecc = new Int32Array(n);
  const d = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    distances(neighbors, i, d);
    let e = 0;
    for (let j = 0; j < n; j++) {
      if (d[j] < 0) throw new Error('disconnected observers');
      if (d[j] > e) e = d[j];
    }
    ecc[i] = e;
  }
  return ecc;
}

// The arrival list of one receiver in the flood of immutable journals: [origin, version,
// neighbour through which it arrived]. At version v the receiver adds, neighbour by
// neighbour in its own order, the origins that neighbour held at v - 1 and it did not,
// lowest origin first. This is the order of chime/sphere._flood and delivery.receive.
export function arrivals(neighbors, receiver) {
  const n = neighbors.length;
  const d0 = distances(neighbors, receiver);
  const peers = neighbors[receiver];
  const dp = peers.map((j) => distances(neighbors, j));
  let ecc = 0;
  for (let j = 0; j < n; j++) {
    if (d0[j] < 0) throw new Error('disconnected observers');
    if (d0[j] > ecc) ecc = d0[j];
  }
  const byVersion = Array.from({ length: ecc + 1 }, () => []);
  for (let o = 0; o < n; o++) byVersion[d0[o]].push(o);
  const routes = [[receiver, 0, null]];
  for (let v = 1; v <= ecc; v++) {
    const taken = new Set();
    for (let k = 0; k < 3; k++) {
      for (const o of byVersion[v]) {
        if (!taken.has(o) && dp[k][o] === v - 1) {
          taken.add(o);
          routes.push([o, v, peers[k]]);
        }
      }
    }
  }
  return { routes, distance: d0, eccentricity: ecc };
}

// _flood(neighbors) of chime/sphere.py.
export function flood(neighbors, ecc = eccentricities(neighbors)) {
  const n = neighbors.length;
  let diameter = 0;
  for (let i = 0; i < n; i++) if (ecc[i] > diameter) diameter = ecc[i];
  const { routes, distance } = arrivals(neighbors, 0);
  const sizes = new Array(diameter + 1).fill(0);
  for (let j = 0; j < n; j++) sizes[distance[j]]++;
  for (let v = 1; v <= diameter; v++) sizes[v] += sizes[v - 1];
  return {
    complete_receivers: n,
    latest_seal_version: diameter,
    observer_0_arrivals: routes,
    observer_0_sizes: sizes,
  };
}

// _consent(loads, links, bound): every home floods its report (1 for a vacancy, 2 for a
// double) for `bound` versions. bound is the latest seal version of the flood, the
// largest eccentricity, so each home ends with the OR over all homes and they agree;
// the word is that OR.
export function consent(loads) {
  let word = 0;
  for (let i = 0; i < loads.length; i++) {
    if (loads[i] === 0) word |= 1;
    else if (loads[i] === 2) word |= 2;
    if (word === 3) break;
  }
  return word;
}

// last_pass_gain: local end load less opening load of each home's last three comparisons.
export function lastPassGain(codes, n, passes) {
  const out = new Array(n).fill(0);
  if (!passes) return out;
  const k = 3 * passes;
  for (let i = 0; i < n; i++) {
    out[i] = (Math.floor(codes[i * k + k - 1] / 3) % 3) - Math.floor(codes[i * k + k - 3] / 27);
  }
  return out;
}

const fail = (msg) => {
  throw new Error(msg);
};

// Base-three digits of a comparison code 27a + 9b + 3x + y.
const DA = new Uint8Array(256);
const DB = new Uint8Array(256);
const DX = new Uint8Array(256);
const DY = new Uint8Array(256);
for (let c = 0; c < 256; c++) {
  DA[c] = Math.floor(c / 27);
  DB[c] = Math.floor(c / 9) % 3;
  DX[c] = Math.floor(c / 3) % 3;
  DY[c] = c % 3;
}

// verify(receipt) of chime/sphere.py on the decoded codes (n rows of 3 * passes bytes).
export function verify(log, codes) {
  const n = log.faces.length;
  const T = log.passes;
  const k = 3 * T;
  if (codes.length !== n * k) fail('wrong comparison count');
  if (k !== log.comparisons_per_observer) fail('wrong comparison count');
  const neighbors = adjacency(log.faces);
  for (let i = 0; i < n; i++) {
    for (let s = 0; s < 3; s++) if (neighbors[i][s] !== log.neighbors[i][s]) fail('wrong contact geometry');
  }
  const home = log.initial_loads;
  let hmin = 3;
  let hmax = -1;
  for (const v of home) {
    if (v < hmin) hmin = v;
    if (v > hmax) hmax = v;
  }
  if (!k) {
    if ((hmin === 0 && hmax === 2) || home.some((v, i) => v !== log.final_loads[i])) fail('invalid empty history');
    return;
  }
  const peers = log.partners;
  for (let q = 0; q < codes.length; q++) if (codes[q] > 80) fail('bad pair code');
  let strict = 0;
  for (let i = 0; i < n; i++) {
    const row = i * k;
    if (DA[codes[row]] !== home[i]) fail('broken local history');
    for (let c = 1; c < k; c++) if (DA[codes[row + c]] !== DX[codes[row + c - 1]]) fail('broken local history');
    if (DX[codes[row + k - 1]] !== log.final_loads[i]) fail('broken local history');
  }
  for (let q = 0; q < codes.length; q++) {
    const code = codes[q];
    const a = DA[code];
    const b = DB[code];
    const x = DX[code];
    const y = DY[code];
    if (a + b !== x + y || Math.abs(x - y) > 1) fail('unfair output support or load loss');
    if (a === 2 && b === 0) strict++;
  }
  const ballots = log.ballots;
  for (let i = 0; i < n; i++) {
    const want = neighbors[i].slice().sort((p, q) => ballots[q] - ballots[p]);
    for (let s = 0; s < 3; s++) if (peers[i][s] !== want[s]) fail('wrong local priorities');
  }
  // A witness at each end records the reverse tuple on its own clock.
  for (let i = 0; i < n; i++) {
    for (let s = 0; s < 3; s++) {
      const other = peers[i][s];
      const slot = peers[other].indexOf(i);
      for (let t = 0; t < T; t++) {
        const mine = codes[i * k + 3 * t + s];
        const theirs = codes[other * k + 3 * t + slot];
        if (theirs !== 27 * DB[mine] + 9 * DA[mine] + 3 * DY[mine] + DX[mine]) fail('disagreeing witnesses');
      }
    }
  }
  for (let t = 0; t < T; t++) {
    let lo = 3;
    let hi = -1;
    for (let i = 0; i < n; i++) {
      const x = DX[codes[i * k + 3 * t + 2]];
      if (x < lo) lo = x;
      if (x > hi) hi = x;
    }
    const mixed = lo === 0 && hi === 2;
    if (mixed === (t === T - 1)) fail('wrong stopping pass');
  }
  if (hmin !== 0 || hmax !== 2) fail('wrong stopping pass');
  if (strict !== log.strict_repairs) fail('wrong strict count');
}
