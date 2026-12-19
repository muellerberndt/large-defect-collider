// Appointments and dual faces: candidate.appointments of model/candidate_laws/unison/
// candidate.py and face() of unison_weave/transport.py.
// No dependencies beyond the kernel; runs unchanged in browsers and in Node.

import { seamChart } from './memory.js';

// appointments(log): the contact order (pairs i < j sorted by the two ballots, larger
// first, descending), the partners of every home in that order, the seam of every
// contact (ind), the seams (sides) and the corner weights (area).
export function appointments(log) {
  const ranks = log.ballots;
  const rows = log.neighbors;
  const order = [];
  rows.forEach((row, i) => {
    for (const j of row) if (i < j) order.push([i, j]);
  });
  const key = ([a, b]) => {
    const x = ranks[a];
    const y = ranks[b];
    return x > y ? [x, y] : [y, x];
  };
  // Python's stable sort with reverse=True; the keys are distinct.
  order.sort((p, q) => {
    const [p0, p1] = key(p);
    const [q0, q1] = key(q);
    return q0 - p0 || q1 - p1;
  });
  const visits = rows.map(() => []);
  for (const [i, j] of order) {
    visits[i].push(j);
    visits[j].push(i);
  }
  const chart = seamChart(log.faces);
  const ind = Int32Array.from(order, ([i, j]) => chart.slots[3 * i + rows[i].indexOf(j)]);
  const check = Int32Array.from(ind).sort();
  for (let k = 0; k < check.length; k++) if (check[k] !== k || check.length !== chart.seams) throw new Error('appointments: seams are not a permutation');
  return { visits, order, ind, chart };
}

// face(log, center): the oriented ring of homes around a corner, starting at the least
// home, as pairs of consecutive homes.
export function face(log, center) {
  const ring = new Set();
  log.faces.forEach((f, i) => {
    if (f.includes(center)) ring.add(i);
  });
  const route = [Math.min(...ring)];
  const used = new Set(route);
  while (route.length < ring.size) {
    const options = log.neighbors[route[route.length - 1]].filter((j) => ring.has(j) && !used.has(j));
    if (!options.length) throw new Error('broken face');
    const next = Math.min(...options);
    route.push(next);
    used.add(next);
  }
  if (!log.neighbors[route[route.length - 1]].includes(route[0])) throw new Error('broken face');
  return route.map((a, k) => [a, route[(k + 1) % route.length]]);
}
