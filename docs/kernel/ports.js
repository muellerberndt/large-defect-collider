// The twelve ports of the five-mode hand: model/candidate_laws/chime/ports.py (N, M,
// OPPOSITE, P, Q, H). Each port has a direction n of the oriented icosahedron (golden
// ratio g) and a partner direction m (conjugate ratio). P is the 3 x 3 projector block
// (I - n n^T - i [n]x) / 2 and Q the 2 x 2 block [[1 + w, u - i v], [u + i v, 1 - w]] / 2.
// H = P - Q. All of it is elementwise IEEE arithmetic, computed here in NumPy's order
// (complex products fused as NumPy does, the division by 2 in Smith's form).
// Each matrix is 50 doubles: 5 x 5 complex, row-major, interleaved (re, im).

import { cmulInto, cdivRealInto } from './numeric.js';

function frame(g) {
  const a = [
    [0, 1, g], [1, g, 0], [-1, -g, 0], [0, -1, -g], [1, -g, 0], [g, 0, 1],
    [-g, 0, -1], [-1, g, 0], [0, 1, -g], [g, 0, -1], [-g, 0, 1], [0, -1, g],
  ];
  const s = Math.sqrt(1 + g * g);
  return a.map((row) => row.map((v) => (v === 0 ? 0 : v) / s));
}

const ROOT5 = Math.sqrt(5);
export const N = frame((1 + ROOT5) / 2);
export const M = frame((1 - ROOT5) / 2);

// (N @ N.T).argmin(axis=1): opposite directions have dot product -1.
export const OPPOSITE = N.map((a) => {
  let best = 0;
  let low = Infinity;
  N.forEach((b, j) => {
    const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    if (d < low) {
      low = d;
      best = j;
    }
  });
  return best;
});

const tmp = new Float64Array(2);

function rays(n, m) {
  const p = new Float64Array(50);
  const q = new Float64Array(50);
  const [x, y, z] = n;
  const cross = [[0, -z, y], [z, 0, -x], [-y, x, 0]];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      // (eye(3) - outer(n, n)) is real; 1j * cross is NumPy's fused product of (0, 1)
      // and (c, 0); the real array minus the complex array, then the division by 2.
      const r = (i === j ? 1 : 0) - n[i] * n[j];
      cmulInto(0, 1, cross[i][j], 0, tmp, 0);
      cdivRealInto(r - tmp[0], 0 - tmp[1], 2, p, 10 * i + 2 * j);
    }
  }
  const [u, v, w] = m;
  // Python complex arithmetic: u - 1j*v = (u - 0*v + 0, -v) and u + 1j*v = (u + 0*v, v).
  const iv = [0 * v - 1 * 0, 0 * 0 + 1 * v];
  const block = [
    [[1 + w, 0], [u - iv[0], 0 - iv[1]]],
    [[u + iv[0], 0 + iv[1]], [1 - w, 0]],
  ];
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) cdivRealInto(block[i][j][0], block[i][j][1], 2, q, 10 * (3 + i) + 2 * (3 + j));
  }
  return [p, q];
}

export const P = [];
export const Q = [];
export const H = [];
for (let k = 0; k < 12; k++) {
  const [p, q] = rays(N[k], M[k]);
  P.push(p);
  Q.push(q);
  const h = new Float64Array(50);
  for (let e = 0; e < 50; e++) h[e] = p[e] - q[e];
  H.push(h);
}
