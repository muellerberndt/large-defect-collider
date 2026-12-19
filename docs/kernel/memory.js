// The seam chart of model/candidate_laws/chime/memory.py (chart). The Spindle and Loom laws
// read the seams, the seam of every face side and the corner count from it; the corner
// weights are checked as memory.py asserts them. No dependencies.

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
