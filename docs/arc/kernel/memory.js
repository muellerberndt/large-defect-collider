// The seam chart and the two local field operations of model/candidate_laws/chime/memory.py.
// Floating point follows NumPy operation for operation: elementwise IEEE arithmetic and
// np.bincount, which accumulates in input order. No dependencies.

const KEY = 2 ** 22; // above every corner index up to Level 9

// chart(log) of memory.py: seams (edges) in increasing corner order, the seam of each face
// side (slots), the corner weights (number of faces at a corner / 6) and the sign of b - a
// for the side (a, b) = (f[s], f[s + 1]).
export function seamChart(faces) {
  const F = faces.length;
  const keys = new Float64Array(3 * F);
  for (let i = 0; i < F; i++) {
    const f = faces[i];
    for (let s = 0; s < 3; s++) {
      const a = f[s];
      const b = f[(s + 1) % 3];
      keys[3 * i + s] = Math.min(a, b) * KEY + Math.max(a, b);
    }
  }
  const sorted = keys.slice().sort();
  const unique = [];
  for (let k = 0; k < sorted.length; k++) if (k === 0 || sorted[k] !== sorted[k - 1]) unique.push(sorted[k]);
  const E = unique.length;
  const index = new Map();
  const edges = new Int32Array(2 * E);
  unique.forEach((key, e) => {
    index.set(key, e);
    edges[2 * e] = Math.floor(key / KEY);
    edges[2 * e + 1] = key - edges[2 * e] * KEY;
  });
  const slots = new Int32Array(3 * F);
  const count = new Int32Array(E);
  const directions = new Int8Array(3 * F);
  let V = 0;
  for (let i = 0; i < F; i++) {
    for (let s = 0; s < 3; s++) {
      const e = index.get(keys[3 * i + s]);
      slots[3 * i + s] = e;
      count[e]++;
      const a = faces[i][s];
      const b = faces[i][(s + 1) % 3];
      directions[3 * i + s] = Math.sign(b - a);
      if (a + 1 > V) V = a + 1;
    }
  }
  for (let e = 0; e < E; e++) if (count[e] !== 2) throw new Error('each seam must have two sides');
  const incidence = new Int32Array(V);
  for (const f of faces) for (const v of f) incidence[v]++;
  const weights = new Float64Array(V);
  for (let v = 0; v < V; v++) {
    weights[v] = incidence[v] / 6;
    if (weights[v] !== 1 && weights[v] !== 5 / 6) throw new Error('corner of the wrong degree');
  }
  return { edges, slots, weights, directions, corners: V, seams: E };
}

// differences(x, edges, area): u = x / sqrt(area), then u[a] - u[b] for every seam (a, b).
// rootArea holds np.sqrt(area) (Math.sqrt is correctly rounded, as is np.sqrt).
export function differences(x, edges, rootArea, out) {
  const V = x.length;
  const u = new Float64Array(V);
  for (let i = 0; i < V; i++) u[i] = x[i] / rootArea[i];
  const E = edges.length >> 1;
  for (let e = 0; e < E; e++) out[e] = u[edges[2 * e]] - u[edges[2 * e + 1]];
  return out;
}

// divergence(y, edges, area): (bincount(a, y) - bincount(b, y)) / sqrt(area).
export function divergence(y, edges, rootArea, out, scratchA, scratchB) {
  const V = rootArea.length;
  scratchA.fill(0);
  scratchB.fill(0);
  const E = edges.length >> 1;
  for (let e = 0; e < E; e++) scratchA[edges[2 * e]] += y[e];
  for (let e = 0; e < E; e++) scratchB[edges[2 * e + 1]] += y[e];
  for (let i = 0; i < V; i++) out[i] = (scratchA[i] - scratchB[i]) / rootArea[i];
  return out;
}
