// The round chart of model/candidate_laws/unison/round_screen/geometry.py: integer
// barycentric labels from twelve bounded floods, the chordal corner areas, the seam
// stiffnesses, the radius and the antipodal corner. All of these use only IEEE operations,
// and the kernel reproduces NumPy's order of operations exactly: np.sum over the twelve
// label columns is NumPy's pairwise sum (eight accumulators, then the rest in order), the
// sums over three triangle sides run in order, np.bincount accumulates in input order,
// and radius**2 equals radius * radius on every level (checked by tools/arc-fixtures.py).
//
// The corner directions xyz come from a Cholesky factor, a linear solve and row norms
// (LAPACK and BLAS). They are exported tables in data/chart-xyz-<level>.js and orient the
// drawing only; loadDirections(level) reads them. No reading of the law depends on them.

import { seamChart } from './memory.js';
import { base64Decode } from './deflate.js';
import { sha256Hex } from './sha256.js';

const fail = (msg) => {
  throw new Error(msg);
};

// NumPy's add.reduce over a contiguous row of twelve: 0.0 + pairwise(row).
function sum12(a, o) {
  let r = ((a[o] + a[o + 1]) + (a[o + 2] + a[o + 3])) + ((a[o + 4] + a[o + 5]) + (a[o + 6] + a[o + 7]));
  r += a[o + 8];
  r += a[o + 9];
  r += a[o + 10];
  r += a[o + 11];
  return 0.0 + r;
}

function sum3(a, b, c) {
  return 0.0 + ((a + b) + c);
}

// _labels(t, edges, n): p[i * 12 + k] = max(n - dist(i, root k), 0) on the corner graph.
function labels(faces, edges, V, n) {
  const E = edges.length >> 1;
  const degree = new Int32Array(V);
  for (let e = 0; e < 2 * E; e++) degree[edges[e]]++;
  const roots = [];
  for (let v = 0; v < V; v++) {
    if (degree[v] === 5) roots.push(v);
    else if (degree[v] !== 6) fail('expected twelve degree-five corners and otherwise six');
  }
  if (roots.length !== 12) fail('expected twelve degree-five corners and otherwise six');
  const start = new Int32Array(V + 1);
  for (let v = 0; v < V; v++) start[v + 1] = start[v] + degree[v];
  const fillAt = start.slice(0, V);
  const nbr = new Int32Array(2 * E);
  for (let e = 0; e < E; e++) {
    const a = edges[2 * e];
    const b = edges[2 * e + 1];
    nbr[fillAt[a]++] = b;
    nbr[fillAt[b]++] = a;
  }
  const p = new Int32Array(12 * V);
  const dist = new Int32Array(V);
  const queue = new Int32Array(V);
  const rootDist = new Int32Array(144);
  roots.forEach((root, k) => {
    dist.fill(-1);
    dist[root] = 0;
    let head = 0;
    let tail = 0;
    queue[tail++] = root;
    while (head < tail) {
      const v = queue[head++];
      if (dist[v] === n) continue; // the flood is bounded by n steps
      for (let q = start[v]; q < start[v + 1]; q++) {
        const w = nbr[q];
        if (dist[w] < 0) {
          dist[w] = dist[v] + 1;
          queue[tail++] = w;
        }
      }
    }
    for (let v = 0; v < V; v++) p[12 * v + k] = dist[v] < 0 ? 0 : n - dist[v];
    roots.forEach((other, j) => {
      rootDist[12 * k + j] = dist[other];
    });
  });
  const seen = new Set();
  for (let v = 0; v < V; v++) {
    let s = 0;
    for (let k = 0; k < 12; k++) s += p[12 * v + k];
    if (s !== n) fail('invalid barycentric subdivision');
    const key = Array.from(p.subarray(12 * v, 12 * v + 12)).join(',');
    if (seen.has(key)) fail('invalid barycentric subdivision');
    seen.add(key);
  }
  for (let e = 0; e < E; e++) {
    let s = 0;
    for (let k = 0; k < 12; k++) {
      const d = p[12 * edges[2 * e] + k] - p[12 * edges[2 * e + 1] + k];
      s += d * d;
    }
    if (s !== 2) fail('edge is not a single barycentric step');
  }
  const adjacent = new Uint8Array(144);
  for (let q = 0; q < 144; q++) adjacent[q] = rootDist[q] === n ? 1 : 0;
  for (const f of faces) {
    const active = new Uint8Array(12);
    let count = 0;
    for (let k = 0; k < 12; k++) {
      active[k] = p[12 * f[0] + k] + p[12 * f[1] + k] + p[12 * f[2] + k] > 0 ? 1 : 0;
      count += active[k];
    }
    if (count !== 3) fail('triangle crosses a parent face');
    let pairs = 0;
    for (let k = 0; k < 12; k++) for (let j = 0; j < 12; j++) pairs += active[k] * adjacent[12 * k + j] * active[j];
    if (pairs !== 6) fail('triangle crosses a parent face');
  }
  return { p, adjacent, roots };
}

// The antipodal corner of _frame: hops between parent corners, the unique corner three
// hops away, and the corner whose labels are those of the antipodes.
function antipodes(p, adjacent, V) {
  const hops = new Int32Array(144);
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 12; j++) {
      let two = 0;
      for (let k = 0; k < 12; k++) two += adjacent[12 * i + k] * adjacent[12 * k + j];
      hops[12 * i + j] = i === j ? 0 : adjacent[12 * i + j] ? 1 : two ? 2 : 3;
    }
  }
  const reverse = new Int32Array(12);
  for (let i = 0; i < 12; i++) {
    const row = Array.from(hops.subarray(12 * i, 12 * i + 12));
    const sorted = row.slice().sort((a, b) => a - b).join(',');
    if (sorted !== '0,1,1,1,1,1,2,2,2,2,2,3') fail('invalid parent distances');
    reverse[i] = row.indexOf(3);
  }
  const index = new Map();
  for (let v = 0; v < V; v++) index.set(Array.from(p.subarray(12 * v, 12 * v + 12)).join(','), v);
  const opposite = new Int32Array(V);
  for (let v = 0; v < V; v++) {
    const key = Array.from(reverse, (r) => p[12 * v + r]).join(',');
    const w = index.get(key);
    if (w === undefined) fail('no antipodal corner');
    opposite[v] = w;
  }
  return opposite;
}

// chart(faces) of geometry.py without xyz: { edges, slots, area, weight, radius, opposite, labels }.
export function roundChart(faces) {
  const F = faces.length;
  const n = Math.round(Math.sqrt(F / 20));
  let lo = Infinity;
  let hi = -Infinity;
  for (const f of faces) for (const v of f) {
    if (!Number.isInteger(v)) fail('expected integer corner triples');
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (!n || F !== 20 * n * n || lo !== 0 || hi !== 10 * n * n + 1) {
    fail('expected a subdivided icosahedron with consecutive IDs');
  }
  const { edges, slots, corners: V, seams: E } = seamChart(faces);
  for (let e = 0; e < E; e++) if (edges[2 * e] === edges[2 * e + 1]) fail('each proper edge must have two incident triangles');
  const { p, adjacent } = labels(faces, edges, V, n);
  const radius = Math.sqrt((F * Math.sqrt(3)) / (16 * Math.PI));
  const c = 1 / Math.sqrt(5);
  const u = new Float64Array(12 * V);
  for (let v = 0; v < V; v++) {
    let s = 0;
    for (let k = 0; k < 12; k++) s += p[12 * v + k] * p[12 * v + k];
    const norm = Math.sqrt((1 - c) * s + c * (n * n));
    for (let k = 0; k < 12; k++) u[12 * v + k] = p[12 * v + k] / norm;
  }
  const radius2 = radius * radius;
  const chord2 = new Float64Array(E);
  const du = new Float64Array(12);
  const sq = new Float64Array(12);
  for (let e = 0; e < E; e++) {
    const a = 12 * edges[2 * e];
    const b = 12 * edges[2 * e + 1];
    for (let k = 0; k < 12; k++) {
      du[k] = u[a + k] - u[b + k];
      sq[k] = du[k] * du[k];
    }
    const s = sum12(du, 0);
    chord2[e] = radius2 * ((1 - c) * sum12(sq, 0) + c * (s * s));
  }
  const area = new Float64Array(V);
  const weight = new Float64Array(E);
  const cot = new Float64Array(3 * F);
  const fourArea = new Float64Array(F);
  for (let i = 0; i < F; i++) {
    const s0 = chord2[slots[3 * i]];
    const s1 = chord2[slots[3 * i + 1]];
    const s2 = chord2[slots[3 * i + 2]];
    const total = sum3(s0, s1, s2);
    const fourArea2 = total * total - 2 * sum3(s0 * s0, s1 * s1, s2 * s2);
    if (!(fourArea2 > 0)) fail('degenerate chordal triangle');
    const fa = Math.sqrt(fourArea2);
    fourArea[i] = fa;
    cot[3 * i] = (total - 2 * s0) / fa;
    cot[3 * i + 1] = (total - 2 * s1) / fa;
    cot[3 * i + 2] = (total - 2 * s2) / fa;
  }
  for (let i = 0; i < F; i++) for (let s = 0; s < 3; s++) area[faces[i][s]] += fourArea[i];
  const unitArea = 6 * Math.sqrt(3);
  for (let v = 0; v < V; v++) area[v] /= unitArea;
  for (let q = 0; q < 3 * F; q++) weight[slots[q]] += cot[q];
  const half = Math.sqrt(3) / 2;
  for (let e = 0; e < E; e++) {
    weight[e] = half * weight[e];
    if (!(weight[e] > 0)) fail('nonpositive edge stiffness');
  }
  const opposite = antipodes(p, adjacent, V);
  return { edges, slots, area, weight, radius, opposite, labels: p, corners: V, seams: E };
}

// Unit corner directions (exported LAPACK output), as a Float64Array of corners x 3.
export async function loadDirections(level) {
  const mod = await import(`./data/chart-xyz-${level}.js`);
  const bytes = base64Decode(mod.XYZ);
  if (sha256Hex(bytes) !== mod.XYZ_SHA256) fail('corrupt direction table');
  const out = new Float64Array(bytes.length / 8);
  new Uint8Array(out.buffer).set(bytes);
  return out;
}
