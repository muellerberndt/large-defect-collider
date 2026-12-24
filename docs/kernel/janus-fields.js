// Effective fields read from Janus records.
//
// A page of the law is (x, q, y, w): two reported signs x and y on port q, and the decision
// w = x·y. A home at version 4 + r holds the seals of every home within r contacts. From the
// pages in those seals it can add up
//
//   U       the decisions                                  one real number
//   (X, Y)  the two reported signs, each summed            two real numbers
//   (A, B)  the two signs summed as vectors along their    two vectors of three components
//           ports: A = Σ x·n_q, B = Σ y·n_q
//
// n_q is the unit vector of port q of the icosahedron. The map from a count on the twelve
// ports to Σ c_q·n_q is, up to the factor 2, the orthogonal projection onto the
// three-dimensional simple part of the algebra the installed response generates:
// P = (1 + H/√5)(1 − T)/4, with T the exchange of opposite ports and H the adjacency of ports.
//
// The detector Z = (|A|² − |B|², 2 A·B) does not change when A and B are turned together. It
// vanishes where A and B have equal length and stand at right angles (or both vanish). Around
// a corner of the screen, five or six homes, Z can turn once around zero. That is a winding.
// The windings are counted exactly: the straight filling of (A, B) between two homes makes Z
// a quadratic curve, which is subdivided in integers of Z[√5] until every piece lies in one
// open half-plane.
//
// The detector, the straight filling and the reading of a version as a time are choices of
// the reader. A winding is a reading of this detector. It is no charge and no particle.
//
// Nothing here runs the law. The functions read stored pages and the contacts of the screen.

export const OPP = [3, 2, 1, 0, 7, 6, 5, 4, 11, 10, 9, 8];
// The five neighbours of port 0, in the order of the law's oriented faces.
const RING0 = [1, 7, 10, 11, 5];
// One version of a home on its modular hand: the hand has weights 3^-g, so its parameter is v·π / (6 ln 3).
// Computed as the law computes it, (π / 6) / ln 3, with ln 3 written out as the correctly rounded
// 1.0986122886681098: Math.log(3) of V8 is one unit in the last place lower.
export const TICK = Math.PI / 6 / 1.0986122886681098;

const SQRT5 = Math.sqrt(5);
export const PORTS = (() => {
  const n = new Array(12), c = 1 / SQRT5, s = Math.sqrt(1 - c * c);
  n[0] = [0, 0, 1];
  RING0.forEach((q, k) => { n[q] = [s * Math.cos(2 * Math.PI * k / 5), s * Math.sin(2 * Math.PI * k / 5), c]; });
  for (let q = 0; q < 12; q++) if (!n[q]) n[q] = n[OPP[q]].map(v => 0 - v);
  return n;
})();
// Six axes: a port and its opposite count with opposite sign.
const REP = [0, 1, 4, 5, 8, 9];
const AXIS = new Int8Array(12), SIGN = new Int8Array(12);
REP.forEach((q, j) => { AXIS[q] = j; SIGN[q] = 1; AXIS[OPP[q]] = j; SIGN[OPP[q]] = -1; });
const AX = REP.map(q => PORTS[q]);
// √5 times the cosine between two axes is +1 or −1.
const S = REP.map((a, j) => REP.map((b, k) => j === k ? 0 : Math.round(SQRT5 * (PORTS[a][0] * PORTS[b][0] + PORTS[a][1] * PORTS[b][1] + PORTS[a][2] * PORTS[b][2]))));
for (const row of S) if (row.filter(v => Math.abs(v) === 1).length !== 5) throw Error('The port directions are no icosahedron.');

// ---- contacts of the screen, in slot order ---------------------------------------------------

// The contact of cell c across side k on a screen refined `level` times, with the side of the
// neighbour that faces back. `base` gives the contacts of level 0; on a single face it is
// null and a side of the face returns -1.
export function neighbour(base, c, k, level) {
  if (level === 0) return base ? [base.across[c][k], base.back[c][k]] : [-1, 0];
  const H = Math.floor(c / 4), j = c - 4 * H;
  if (j === 3) return [4 * H + (k + 1) % 3, 1];
  if (k === 1) return [4 * H + 3, (j + 2) % 3];
  const side = k === 0 ? j : (j + 2) % 3;
  const [N, m] = neighbour(base, H, side, level - 1);
  if (N < 0) return [-1, 0];
  return k === 0 ? [4 * N + (m + 1) % 3, 2] : [4 * N + m, 0];
}

// Contacts of a list of cells (or of all cells when `cells` is null) as rows of three, in
// slot order, as indices into that list. -1 marks a contact outside the list.
export function contactRows(base, level, cells, count) {
  const n = cells ? cells.length : count, rows = new Int32Array(3 * n);
  let index = null;
  if (cells) { index = new Map(); for (let i = 0; i < n; i++) index.set(cells[i], i); }
  for (let i = 0; i < n; i++) {
    const c = cells ? cells[i] : i;
    for (let k = 0; k < 3; k++) {
      const [N] = neighbour(base, c, k, level);
      rows[3 * i + k] = N < 0 ? -1 : cells ? (index.has(N) ? index.get(N) : -1) : N;
    }
  }
  return rows;
}

// The corners of the screen: around each corner, the homes met by always leaving through the
// slot after the one entered. The numbering follows the first home and slot of each corner.
export function corners(rows) {
  const n = rows.length / 3, owner = new Int32Array(3 * n).fill(-2), rev = new Int32Array(3 * n).fill(-1), rings = [];
  for (let a = 0; a < n; a++) for (let s = 0; s < 3; s++) {
    const b = rows[3 * a + s];
    if (b < 0) continue;
    let m = 0;
    while (m < 3 && rows[3 * b + m] !== a) m++;
    if (m === 3) throw Error('The contacts are not mutual.');
    rev[3 * a + s] = 3 * b + m;
  }
  for (let h = 0; h < n; h++) for (let k = 0; k < 3; k++) {
    if (owner[3 * h + k] !== -2) continue;
    const ring = [], used = [];
    let e = 3 * h + k, whole = false;
    for (;;) {
      if (owner[e] !== -2) { whole = e === 3 * h + k && ring.length > 0; break; }
      if (rows[e] < 0) { owner[e] = -1; break; }
      owner[e] = rings.length; used.push(e); ring.push((e - e % 3) / 3);
      const back = rev[e];
      e = back - back % 3 + (back % 3 + 1) % 3;
    }
    if (whole) rings.push({homes: ring, edges: used});
    else for (const u of used) owner[u] = -1;
  }
  return {rings, owner, rev};
}

// ---- the readings of every home -----------------------------------------------------------

// rows: contacts in slot order. pages: three bytes per home (bit 0 x, bit 1 y, bit 2 w, bits 3-6 q).
// radius < 0: a closed, settled screen, every home to its last version.
// radius >= 0: what an observer at row `centre` can work out from the seals within `radius`
// contacts: for a home d contacts away, the readings up to radius − d.
// Entry start[i] + r holds the reading of home i at version 4 + r: twelve odd port counts
// (six for x, six for y), then U, X, Y and the number of seals.
export function* readerSteps(rows, pages, {centre = -1, radius = -1} = {}) {
  const n = rows.length / 3, closed = radius < 0;
  let dist = null;
  if (!closed) {
    dist = new Int32Array(n).fill(-1);
    const q = new Int32Array(n);
    let head = 0, tail = 0;
    dist[centre] = 0; q[tail++] = centre;
    while (head < tail) {
      const h = q[head++];
      if (dist[h] === radius) continue;
      for (let k = 0; k < 3; k++) { const j = rows[3 * h + k]; if (j >= 0 && dist[j] < 0) { dist[j] = dist[h] + 1; q[tail++] = j; } }
    }
  }
  // what one seal adds: twelve odd port counts, U, X, Y and one seal
  const part = new Int8Array(16 * n), has = new Uint8Array(n);
  for (let h = 0; h < n; h++) {
    let ok = 1;
    for (let k = 0; k < 3; k++) {
      const b = pages[3 * h + k];
      if (b === 255) { ok = 0; break; }
      const p = (b >> 3) & 15, x = b & 1 ? 1 : -1, y = b & 2 ? 1 : -1;
      part[16 * h + AXIS[p]] += SIGN[p] * x; part[16 * h + 6 + AXIS[p]] += SIGN[p] * y;
      part[16 * h + 12] += b & 4 ? 1 : -1; part[16 * h + 13] += x; part[16 * h + 14] += y;
    }
    part[16 * h + 15] = 1; has[h] = ok;
  }
  const start = new Int32Array(n + 1), reach = new Int32Array(n).fill(-1), stopped = new Uint8Array(n);
  let cap = Math.max(1024, 8 * n), odd = new Int32Array(12 * cap), tot = new Int32Array(4 * cap), used = 0;
  const grow = () => {
    cap *= 2;
    const o = new Int32Array(12 * cap), t = new Int32Array(4 * cap);
    o.set(odd.subarray(0, 12 * used)); t.set(tot.subarray(0, 4 * used));
    odd = o; tot = t;
  };
  const stamp = new Int32Array(n), queue = new Int32Array(n), acc = new Int32Array(16);
  let work = 0;
  for (let i = 0; i < n; i++) {
    start[i] = used;
    const limit = closed ? Infinity : dist[i] < 0 ? -1 : radius - dist[i];
    if (limit < 0) continue;
    acc.fill(0);
    let head = 0, tail = 0, end, r = 0;
    stamp[i] = i + 1; queue[tail++] = i; end = tail;
    for (;;) {
      for (; head < end; head++) {
        const h = queue[head], o = 16 * h;
        if (!has[h]) throw Error(`Home ${h} has no pages.`);
        for (let k = 0; k < 16; k++) acc[k] += part[o + k];
        if (r < limit) for (let k = 0; k < 3; k++) {
          const j = rows[3 * h + k];
          if (j < 0) { if (closed) continue; throw Error('A seal within the stated reach is missing.'); }
          if (stamp[j] !== i + 1) { stamp[j] = i + 1; queue[tail++] = j; }
        }
      }
      if (used === cap) grow();
      odd.set(acc.subarray(0, 12), 12 * used); tot.set(acc.subarray(12, 16), 4 * used); used++;
      if (head === tail) { stopped[i] = r < limit ? 1 : 0; break; }
      r++; end = tail;
    }
    reach[i] = r;
    work += tail;
    if (work > 2e6) { work = 0; yield (i + 1) / n; }
  }
  start[n] = used;
  return {n, closed, centre, radius, dist, start, reach, stopped, odd: odd.subarray(0, 12 * used), tot: tot.subarray(0, 4 * used), entries: used,
    last: reach.reduce((a, b) => Math.max(a, b), 0)};
}
export function reader(rows, pages, options) {
  const steps = readerSteps(rows, pages, options);
  for (;;) { const s = steps.next(); if (s.done) return s.value; }
}

// The entry of home i at radius r, or -1 where the observer cannot work it out. A home that
// holds every seal keeps its last reading.
export const entry = (F, i, r) => r < 0 || F.reach[i] < 0 ? -1 : r <= F.reach[i] ? F.start[i] + r : F.stopped[i] ? F.start[i] + F.reach[i] : -1;

// The two vectors of an entry, into out[0..5].
export function vectors(F, e, out) {
  let a0 = 0, a1 = 0, a2 = 0, b0 = 0, b1 = 0, b2 = 0;
  for (let j = 0; j < 6; j++) {
    const x = F.odd[12 * e + j], y = F.odd[12 * e + 6 + j], v = AX[j];
    a0 += x * v[0]; a1 += x * v[1]; a2 += x * v[2]; b0 += y * v[0]; b1 += y * v[1]; b2 += y * v[2];
  }
  out[0] = a0; out[1] = a1; out[2] = a2; out[3] = b0; out[4] = b1; out[5] = b2;
  return out;
}

// ---- exact windings -------------------------------------------------------------------------

// Sign of x + y√5 for integers x, y.
function sgnBig(x, y) {
  if (x === 0n) return y > 0n ? 1 : y < 0n ? -1 : 0;
  if (y === 0n) return x > 0n ? 1 : -1;
  if ((x > 0n) === (y > 0n)) return x > 0n ? 1 : -1;
  return (x * x > 5n * y * y ? x : y) > 0n ? 1 : -1;
}
function sgn(x, y) {
  if (x === 0) return y > 0 ? 1 : y < 0 ? -1 : 0;
  if (y === 0) return x > 0 ? 1 : -1;
  if ((x > 0) === (y > 0)) return x > 0 ? 1 : -1;
  const s = x + y * SQRT5;
  if (Math.abs(s) > 1e-9 * (Math.abs(x) + Math.abs(y) * SQRT5)) return s > 0 ? 1 : -1;
  return sgnBig(BigInt(x), BigInt(y));
}
// The bilinear form of Z between two entries, times five: real and imaginary part, each a + b√5.
function form(F, e, f, out) {
  const o = F.odd, p = 12 * e, q = 12 * f;
  let xx = 0, yy = 0, xy = 0, yx = 0, sxx = 0, syy = 0, sxy = 0, syx = 0;
  for (let j = 0; j < 6; j++) {
    const xj = o[p + j], yj = o[p + 6 + j];
    xx += xj * o[q + j]; yy += yj * o[q + 6 + j]; xy += xj * o[q + 6 + j]; yx += yj * o[q + j];
    let hx = 0, hy = 0;
    for (let k = 0; k < 6; k++) { hx += S[j][k] * o[q + k]; hy += S[j][k] * o[q + 6 + k]; }
    sxx += xj * hx; syy += yj * hy; sxy += xj * hy; syx += yj * hx;
  }
  out[0] = 5 * (xx - yy); out[1] = sxx - syy; out[2] = 5 * (xy + yx); out[3] = sxy + syx;
  return out;
}
const chord = (sr, si) => si[0] <= 0 && si[2] > 0 ? (sr[0] > 0 ? 1 : 0) : si[2] <= 0 && si[0] > 0 ? (sr[0] > 0 ? -1 : 0) : 0;
const oneSide = s => s[0] !== 0 && s[0] === s[1] && s[1] === s[2];
function arcBig(a, b, c, depth) {
  const sr = [sgnBig(a[0], a[1]), sgnBig(b[0], b[1]), sgnBig(c[0], c[1])], si = [sgnBig(a[2], a[3]), sgnBig(b[2], b[3]), sgnBig(c[2], c[3])];
  if (oneSide(sr) || oneSide(si)) return chord(sr, si);
  if (depth === 18 || (sr[0] === 0 && si[0] === 0) || (sr[2] === 0 && si[2] === 0)) return null;
  const ab = a.map((v, i) => v + b[i]), bc = b.map((v, i) => v + c[i]), mid = ab.map((v, i) => v + bc[i]);
  const x = arcBig(a.map(v => 4n * v), ab.map(v => 2n * v), mid, depth + 1);
  const y = arcBig(mid, bc.map(v => 2n * v), c.map(v => 4n * v), depth + 1);
  return x === null || y === null ? null : x + y;
}
const fa = new Float64Array(4), fb = new Float64Array(4), fc = new Float64Array(4);
// The turn of Z along the straight filling from entry e to entry f: +1, 0, −1, or null where it
// cannot be certified (the curve meets zero).
export function edgeTurn(F, e, f) {
  form(F, e, e, fa); form(F, e, f, fb); form(F, f, f, fc);
  const sr = [sgn(fa[0], fa[1]), sgn(fb[0], fb[1]), sgn(fc[0], fc[1])], si = [sgn(fa[2], fa[3]), sgn(fb[2], fb[3]), sgn(fc[2], fc[3])];
  if (oneSide(sr) || oneSide(si)) return chord(sr, si);
  const big = v => Array.from(v, BigInt);
  return arcBig(big(fa), big(fb), big(fc), 0);
}

// Are the combined vectors (A, B) of three entries linearly independent? Exact, by the sign of
// their Gram determinant. Where this holds at every three homes of a corner with a winding,
// A and B cannot both vanish inside under any filling by flat triangles: the zero of Z there
// has A and B of equal length and at right angles.
function independent(F, e3) {
  const g = (e, f) => {
    const o = F.odd, p = 12 * e, q = 12 * f;
    let d = 0, s = 0;
    for (let j = 0; j < 6; j++) {
      const xj = o[p + j], yj = o[p + 6 + j];
      d += xj * o[q + j] + yj * o[q + 6 + j];
      let hx = 0, hy = 0;
      for (let k = 0; k < 6; k++) { hx += S[j][k] * o[q + k]; hy += S[j][k] * o[q + 6 + k]; }
      s += xj * hx + yj * hy;
    }
    return [BigInt(5 * d), BigInt(s)];
  };
  const mul = (a, b) => [a[0] * b[0] + 5n * a[1] * b[1], a[1] * b[0] + a[0] * b[1]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const [a, b, c] = e3, u = g(a, a), v = g(b, b), w = g(c, c), x = g(a, b), y = g(a, c), z = g(b, c);
  const det = add(mul(u, sub(mul(v, w), mul(z, z))), sub(mul(x, sub(mul(y, z), mul(x, w))), mul(y, sub(mul(y, v), mul(x, z)))));
  return sgnBig(det[0], det[1]) === 1;
}

// The turn of the two sums (X, Y) around a corner, joined by straight lines. null where a
// reading or a line meets zero.
function turnOfSums(F, es) {
  let total = 0;
  for (let i = 0; i < es.length; i++) {
    const e = es[i], f = es[(i + 1) % es.length];
    const x = F.tot[4 * e + 1], y = F.tot[4 * e + 2], u = F.tot[4 * f + 1], v = F.tot[4 * f + 2], cross = x * v - y * u;
    if ((x === 0 && y === 0) || (cross === 0 && x * u + y * v < 0)) return null;
    if (y <= 0 && v > 0 && cross > 0) total++;
    if (v <= 0 && y > 0 && cross < 0) total--;
  }
  return total;
}

// The windings every corner shows when each home is read at version 4 + r.
// For each of the two detectors: the corners with a positive and with a negative winding
// (a corner is listed once per unit), the corners where the count is undefined, and for the
// projected detector the corners whose zero is certified to have A and B at right angles.
export function windings(F, C, r) {
  const turns = new Int8Array(C.owner.length).fill(9);
  const out = {r, projected: {positive: [], negative: [], open: [], certified: [], degree: new Array(C.rings.length).fill(undefined)},
    sums: {positive: [], negative: [], open: [], degree: new Array(C.rings.length).fill(undefined)}, unread: 0};
  const es = [];
  C.rings.forEach((ring, id) => {
    es.length = 0;
    for (const h of ring.homes) { const e = entry(F, h, r); if (e < 0) break; es.push(e); }
    if (es.length < ring.homes.length) { out.unread++; return; }
    let w = 0;
    for (let i = 0; i < ring.edges.length && w !== null; i++) {
      const d = ring.edges[i];
      if (turns[d] === 9) {
        const t = edgeTurn(F, es[i], es[(i + 1) % es.length]);
        turns[d] = t === null ? 8 : t; turns[C.rev[d]] = t === null ? 8 : -t;
      }
      w = turns[d] === 8 ? null : w + turns[d];
    }
    const s = turnOfSums(F, es);
    for (const [name, v] of [['projected', w], ['sums', s]]) {
      const o = out[name];
      o.degree[id] = v;
      if (v === null) o.open.push(id);
      else for (let k = 0; k < Math.abs(v); k++) (v > 0 ? o.positive : o.negative).push(id);
    }
    if (w) {
      let all = true;
      for (let a = 0; a < es.length && all; a++) for (let b = a + 1; b < es.length && all; b++) for (let c = b + 1; c < es.length && all; c++) all = independent(F, [es[a], es[b], es[c]]);
      if (all) out.projected.certified.push(id);
    }
  });
  return out;
}

// ---- how long a corner keeps its turn ---------------------------------------------------------

// wind[r] is windings(F, C, r) for r = 0, 1, ...: every home read at its version 4 + r.
// A run is one corner turning the same way, the same sign of its winding, at consecutive
// versions. A version at which its winding is zero or undefined ends the run. Returns
// byLength (byLength[k] runs of k versions), the number of runs, and every run of the greatest
// length as {corner, sign, from, to}, from and to being versions, the earliest first.
export function turnRuns(wind, name = 'projected') {
  const corners = wind.length ? wind[0][name].degree.length : 0, byLength = [0], longest = [];
  let runs = 0, most = 0;
  for (let id = 0; id < corners; id++) {
    for (let r = 0; r < wind.length; r++) {
      const v = wind[r][name].degree[id];
      if (!v) continue;
      let e = r;
      while (e + 1 < wind.length) { const u = wind[e + 1][name].degree[id]; if (!u || (u > 0) !== (v > 0)) break; e++; }
      const length = e - r + 1;
      while (byLength.length <= length) byLength.push(0);
      byLength[length]++; runs++;
      if (length > most) { most = length; longest.length = 0; }
      if (length === most) longest.push({corner: id, sign: v > 0 ? 1 : -1, from: 4 + r, to: 4 + e});
      r = e;
    }
  }
  longest.sort((a, b) => a.from - b.from || a.corner - b.corner);
  return {byLength, runs, longest};
}

// The corner with exactly these homes around it, in any order: its number in corners(rows), or -1.
export function cornerOf(C, homes) {
  const key = list => [...list].sort((a, b) => a - b).join(',');
  const want = key(homes);
  return C.rings.findIndex(ring => ring.homes.length === homes.length && key(ring.homes) === want);
}

// The winding of one corner at every version 4 + r: a number, or null where it is undefined or
// a home around the corner cannot be read.
export const cornerTurns = (wind, id, name = 'projected') => wind.map(w => w[name].degree[id] ?? null);

// ---- what becomes of a turn at the next version, and a control --------------------------------

// wind[r] as for turnRuns. Every corner that turns at version 4 + r, for r from `from` to
// `to` − 1, is followed to the next version. It stays where the same corner turns the same way.
// It steps where it does not, and a corner across one of its sides turns that way and did not
// before. Otherwise it ends. Returns the four counts.
export function turnFates(wind, C, from = 0, to = wind.length - 1, name = 'projected') {
  const across = C.rings.map(ring => [...new Set(ring.edges.map(e => C.owner[C.rev[e]]))].filter(c => c >= 0));
  const out = {turning: 0, stays: 0, steps: 0, ends: 0};
  for (let r = Math.max(0, from); r < Math.min(to, wind.length - 1); r++) {
    const a = wind[r][name].degree, b = wind[r + 1][name].degree;
    for (let id = 0; id < a.length; id++) {
      const t = a[id];
      if (!t) continue;
      const same = x => Boolean(x) && (x > 0) === (t > 0);
      out.turning++;
      if (same(b[id])) out.stays++;
      else if (across[id].some(c => same(b[c]) && !same(a[c]))) out.steps++;
      else out.ends++;
    }
  }
  return out;
}

// The same seals on the homes in another order: home h gets the three pages home order[h]
// wrote. Every page is kept, and so is every disc of the screen. Which pages sit next to which
// is redrawn. This is a control of a reading, and no run of the law.
export function reseated(pages, order) {
  const n = order.length, out = new Uint8Array(pages.length);
  if (pages.length !== 3 * n) throw Error('One home of the order for every three pages.');
  const seen = new Uint8Array(n);
  for (let h = 0; h < n; h++) {
    const g = order[h];
    if (!(g >= 0 && g < n) || seen[g]) throw Error('The order is no permutation of the homes.');
    seen[g] = 1;
    for (let k = 0; k < 3; k++) out[3 * h + k] = pages[3 * g + k];
  }
  return out;
}
// A permutation of n homes from a 32-bit seed (mulberry32, Fisher-Yates): the same for the same seed.
export function orderOf(n, seed) {
  let s = seed >>> 0;
  const next = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const order = Int32Array.from({length: n}, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)), x = order[i]; order[i] = order[j]; order[j] = x; }
  return order;
}
// The control as run on 300 spheres of 1,280 homes, each against two random orders of its own
// seals (node tools/janus-readers.mjs corners --homes 1280 --seeds 1-300 --orders 2). Of the
// corners that turn at a version: [where the law wrote the seals, in a random order, the
// difference, its standard error over the spheres].
export const TURN_CONTROL = {homes: 1280, seeds: [1, 300], spheres: 300, orders: 2, versions: [8, 43],
  stay: [0.1731, 0.1721, 0.001, 0.001], step: [0.3991, 0.3999, -0.0009, 0.0016], end: [0.4279, 0.428, -0.0001, 0.0015]};

// From the seals alone: the contacts, found by matching each receipt with the replies of
// its author. A seal is three own pages and three receipts; receipt k is the start of a
// neighbour's replies, up to the reply it gave to this home. Returns the rows in slot order
// and the number of receipts that fit more than one author.
export function decodeContacts(rows, pages) {
  const n = rows.length / 3, back = new Int8Array(3 * n);
  for (let h = 0; h < n; h++) for (let k = 0; k < 3; k++) {
    const j = rows[3 * h + k];
    let m = 0;
    while (m < 3 && rows[3 * j + m] !== h) m++;
    back[3 * h + k] = m;
  }
  const own = (h, t) => Array.from(pages.subarray(3 * h, 3 * h + t)).join(',');
  // receipt k of h is own(j, m + 1) with j, m the contact and its facing slot; a seal lists them in slot order
  const receipt = (h, k) => own(rows[3 * h + k], back[3 * h + k] + 1);
  const byPrefix = new Map();
  for (let j = 0; j < n; j++) for (let t = 1; t <= 3; t++) {
    const key = t + ':' + own(j, t) + '|' + receipt(j, t - 1);
    if (!byPrefix.has(key)) byPrefix.set(key, []);
    byPrefix.get(key).push(j);
  }
  const found = new Int32Array(3 * n).fill(-1);
  let ambiguous = 0;
  for (let h = 0; h < n; h++) for (let k = 0; k < 3; k++) {
    const prefix = receipt(h, k), t = prefix.split(',').length;
    const fit = (byPrefix.get(t + ':' + prefix + '|' + own(h, k + 1)) || []).filter(j => j !== h);
    if (fit.length === 1) found[3 * h + k] = fit[0]; else ambiguous++;
  }
  return {rows: found, ambiguous};
}

// ---- the odds of a reply ------------------------------------------------------------------------
//
// An author keeps a direction: the port of its last reply where the two reported signs agreed
// (w = +1), the opposite port where they differed. Its opening direction is private, so the
// direction is known from the second reply on. The next request meets that direction at one of
// four angles θ: the same port, a near port (cos θ = 1/√5), a far port (cos θ = −1/√5), the
// opposite port. The two signs differ, which reverses the request, with a probability that
// follows from the weights with which the law draws the author's private pole, in proportion
// to |cos| of the angle between the pole and the port asked: (1 − cos θ)/2. A spin-½ prepared
// along the kept direction and measured along the port asked has the same odds; the law is a
// classical rule that gives them. Poles of equal weight would give 0, 1/3, 2/3 and 1.
//
// A turn is the step from one direction to the next: S on the same port, A to a near port, B
// to a far port. The two turns of an author are a word. A return: the third request lies on
// the axis of the first. With the second request on that axis too, the third reply gives the
// first direction back. With the second request off the axis it gives the opposite one with
// probability 2ab = 2/5, where a = (1 + 1/√5)/2 and b = 1 − a. Equal weights would give 4/9.
//
// Everything is counted from stored pages. No pole and no opening direction is read.

export const ODDS_CLASSES = ['same', 'near', 'far', 'opposite'];
export const ODDS_TURNS = ['S', 'A', 'B'];
export const ODDS_WORDS = ['SS', 'SA', 'SB', 'AS', 'AA', 'AB', 'BS', 'BA', 'BB'];
// One count is a row of 27 numbers, in this order. "held" counts replies (or returns) whose
// pages are held, "reversed" those among them that came out reversed. "complete" counts the
// authors of whom all three pages are held.
export const ODDS_COLUMNS = ['authors', 'pages', 'complete',
  'same held', 'same reversed', 'near held', 'near reversed', 'far held', 'far reversed', 'opposite held', 'opposite reversed',
  'S', 'A', 'B', 'aligned held', 'aligned reversed', 'oblique held', 'oblique reversed', ...ODDS_WORDS];
const ODDS_N = ODDS_COLUMNS.length;

// The request q against the direction p: 0 the same port, 1 a near port, 2 a far port, 3 the opposite port.
const CLASS = new Uint8Array(144);
for (let p = 0; p < 12; p++) for (let q = 0; q < 12; q++) {
  const dot = PORTS[p][0] * PORTS[q][0] + PORTS[p][1] * PORTS[q][1] + PORTS[p][2] * PORTS[q][2];
  CLASS[12 * p + q] = q === p ? 0 : q === OPP[p] ? 3 : dot > 0 ? 1 : 2;
}
export const oddsClass = (p, q) => CLASS[12 * p + q];
// A byte is a page if its port is one of the twelve and its decision is the product of its two signs.
const PAGE_OK = new Uint8Array(256);
for (let b = 0; b < 128; b++) PAGE_OK[b] = ((b >> 3) & 15) < 12 && ((b >> 2) & 1) === ((b & 1) === ((b >> 1) & 1) ? 1 : 0) ? 1 : 0;

// One reply after another of the same author: the class of the request, the turn (0 S, 1 A,
// 2 B) and whether the request was reversed, as the number 8·class + 2·turn + reversed.
function replyStep(prev, cur) {
  const d = (prev >> 3) & 15, p = prev & 4 ? d : OPP[d], c = CLASS[12 * p + ((cur >> 3) & 15)], reversed = cur & 4 ? 0 : 1;
  const t = c === 0 || c === 3 ? 0 : (c === 1) === (reversed === 0) ? 1 : 2;
  return 8 * c + 2 * t + reversed;
}
function countStep(row, s) {
  const c = s >> 3;
  row[3 + 2 * c]++; row[4 + 2 * c] += s & 1; row[11 + ((s >> 1) & 3)]++;
}
// All three pages of an author: its word and, where the third request lies on the axis of the first, its return.
function countWhole(row, b0, b1, b2, s1, s2) {
  row[2]++;
  row[18 + 3 * ((s1 >> 1) & 3) + ((s2 >> 1) & 3)]++;
  const e = (b0 >> 3) & 15, q = (b1 >> 3) & 15, f = (b2 >> 3) & 15;
  if (f !== e && f !== OPP[e]) return;
  const k = q === e || q === OPP[e] ? 14 : 16;
  row[k]++;
  // the first direction comes back where the two decisions agree on one port or differ on opposite ports
  if ((((b0 >> 2) & 1) !== ((b2 >> 2) & 1)) === (e === f)) row[k + 1]++;
}

// Every author of a file of pages, three bytes per home. A home that wrote nothing (three
// bytes 0xff) is left out and counted in `silent`. Returns {row, homes, silent}.
export function oddsOfPages(pages) {
  const n = Math.floor(pages.length / 3), row = new Float64Array(ODDS_N);
  let silent = 0;
  for (let h = 0, o = 0; h < n; h++, o += 3) {
    const b0 = pages[o], b1 = pages[o + 1], b2 = pages[o + 2];
    if (b0 === 255 && b1 === 255 && b2 === 255) { silent++; continue; }
    if (!(PAGE_OK[b0] && PAGE_OK[b1] && PAGE_OK[b2])) throw Error(`Home ${h} holds a byte that is no page.`);
    row[0]++; row[1] += 3;
    const s1 = replyStep(b0, b1), s2 = replyStep(b1, b2);
    countStep(row, s1); countStep(row, s2); countWhole(row, b0, b1, b2, s1, s2);
  }
  return {row, homes: n, silent};
}

// What one observer holds, version by version.
// rows: contacts in slot order, -1 for a contact the list does not hold. pages: three bytes
// per home. arrival[i]: the observer's version at which the seal of home i arrived, 0 for
// never. last: its last version.
// A seal holds its author's three pages and, of each contact of the author, the replies up to
// the one that contact gave to the author. The count of a version is taken over exactly those
// pages of the seals that have arrived by then.
// Returns {table, last, exact}: table[27·v + k] is column k of the count at version v.
// `exact` is the last version at which the count is all the observer holds. A seal that
// arrives later names a contact whose pages the list lacks; from there on the table keeps
// the count of version `exact`.
export function oddsByVersion(rows, pages, arrival, last) {
  const n = rows.length / 3, table = new Float64Array(ODDS_N * (last + 1)), row = new Float64Array(ODDS_N), have = new Uint8Array(n);
  const start = new Int32Array(last + 2);
  for (let i = 0; i < n; i++) { const v = arrival[i]; if (v > 0 && v <= last) start[v + 1]++; }
  for (let v = 0; v <= last; v++) start[v + 1] += start[v];
  const fill = start.slice(0, last + 1), order = new Int32Array(start[last + 1]);
  for (let i = 0; i < n; i++) { const v = arrival[i]; if (v > 0 && v <= last) order[fill[v]++] = i; }
  const slotOf = (j, i) => { for (let m = 0; m < 3; m++) if (rows[3 * j + m] === i) return m; throw Error('The contacts are not mutual.'); };
  // the observer now holds the first `length` replies of author a
  const grow = (a, length) => {
    const had = have[a];
    if (length <= had) return;
    for (let k = had; k < length; k++) if (!PAGE_OK[pages[3 * a + k]]) throw Error(`Home ${a} holds no page ${k + 1}.`);
    const b0 = pages[3 * a], b1 = pages[3 * a + 1], b2 = pages[3 * a + 2];
    if (!had) row[0]++;
    row[1] += length - had;
    if (had < 2 && length >= 2) countStep(row, replyStep(b0, b1));
    if (length === 3) { const s2 = replyStep(b1, b2); countStep(row, s2); countWhole(row, b0, b1, b2, replyStep(b0, b1), s2); }
    have[a] = length;
  };
  let exact = last;
  for (let v = 1; v <= last; v++) {
    let whole = true;
    for (let x = start[v]; x < start[v + 1] && whole; x++) for (let k = 0; k < 3; k++) if (rows[3 * order[x] + k] < 0) whole = false;
    if (!whole) {
      exact = v - 1;
      for (let u = v; u <= last; u++) table.set(row, ODDS_N * u);
      break;
    }
    for (let x = start[v]; x < start[v + 1]; x++) {
      const i = order[x];
      grow(i, 3);
      for (let k = 0; k < 3; k++) { const j = rows[3 * i + k]; grow(j, slotOf(j, i) + 1); }
    }
    table.set(row, ODDS_N * v);
  }
  return {table, last, exact};
}

// One count as named numbers: row v of a table, or a single row.
export function oddsCounts(table, v = 0) {
  const o = ODDS_N * v, two = k => [table[o + k], table[o + k + 1]];
  return {authors: table[o], pages: table[o + 1], complete: table[o + 2],
    replies: {same: two(3), near: two(5), far: two(7), opposite: two(9)},
    turns: {S: table[o + 11], A: table[o + 12], B: table[o + 13]},
    returns: {aligned: two(14), oblique: two(16)},
    words: Object.fromEntries(ODDS_WORDS.map((w, k) => [w, table[o + 18 + k]]))};
}

// What the law gives and what poles of equal weight would give, in the order of the lists above.
const ODDS_A = (1 + 1 / SQRT5) / 2, ODDS_B = (1 - 1 / SQRT5) / 2;
const TURN_LAW = [1 / 6, 5 * ODDS_A / 6, 5 * ODDS_B / 6];
export const ODDS_LAW = {
  cos: [1, 1 / SQRT5, -1 / SQRT5, -1],
  reversed: [0, ODDS_B, ODDS_A, 1],              // (1 − cos θ)/2
  turns: TURN_LAW,                               // a request is one of twelve ports, each as likely
  acute: ODDS_A,                                 // of the turns to another axis, those to a near port
  returns: [0, 2 / 5],                           // 2ab
  words: ODDS_WORDS.map(w => TURN_LAW[ODDS_TURNS.indexOf(w[0])] * TURN_LAW[ODDS_TURNS.indexOf(w[1])]),
};
export const ODDS_EQUAL = {reversed: [0, 1 / 3, 2 / 3, 1], acute: 2 / 3, returns: [0, 4 / 9]};

// A count with its shares. Each line: count of `of`, the share, its standard error
// √(share·(1 − share)/of), the law's value and, where it differs, the value for equal weights.
export function oddsTable(c) {
  const part = (count, of, law, equal) => {
    const share = of ? count / of : NaN;
    return {count, of, share, error: of ? Math.sqrt(share * (1 - share) / of) : NaN, law, ...(equal === undefined ? {} : {equal})};
  };
  const oblique = c.turns.A + c.turns.B, replies = c.turns.S + oblique;
  return {authors: c.authors, pages: c.pages, complete: c.complete, replies,
    classes: ODDS_CLASSES.map((name, k) => ({name, cos: ODDS_LAW.cos[k], ...part(c.replies[name][1], c.replies[name][0], ODDS_LAW.reversed[k], ODDS_EQUAL.reversed[k])})),
    turns: ODDS_TURNS.map((name, k) => ({name, ...part(c.turns[name], replies, ODDS_LAW.turns[k])})),
    acute: part(c.turns.A, oblique, ODDS_LAW.acute, ODDS_EQUAL.acute),
    returns: ['aligned', 'oblique'].map((name, k) => ({name, ...part(c.returns[name][1], c.returns[name][0], ODDS_LAW.returns[k], ODDS_EQUAL.returns[k])})),
    words: ODDS_WORDS.map((name, k) => ({name, ...part(c.words[name], c.complete, ODDS_LAW.words[k])}))};
}
