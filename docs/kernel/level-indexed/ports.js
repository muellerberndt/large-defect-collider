// The installed response of the twelve-port cell: a port of ports.py of the
// repair law (the rule alone), with the oriented faces of its screen.py and
// the exact algebra checks of its symmetry reader (sectors, bracket_ranks).
// Pure functions on exact integers (BigInt, in 64-bit arrays like the NumPy
// original). No DOM. The response is an instrument supplied to the cell;
// ordinary payment service labels a payment with a gateway and applies none
// of these matrices.

// screen.py: the twenty outward-oriented faces of the base icosahedron.
export const FACES = [
  [0, 1, 2], [0, 3, 1], [0, 2, 4], [0, 6, 3], [0, 4, 6],
  [1, 5, 2], [1, 3, 7], [1, 7, 5], [2, 8, 4], [2, 5, 8],
  [3, 6, 9], [3, 9, 7], [4, 10, 6], [4, 8, 10], [5, 7, 11],
  [5, 11, 8], [6, 10, 9], [7, 9, 11], [8, 11, 10], [9, 10, 11],
];

// Executable port j is corner LEAN[j] of the oriented boundary packet.
export const LEAN = [0, 1, 10, 11, 9, 3, 8, 2, 5, 7, 4, 6];
export const PORTS = LEAN.map((_, i) => i);
export const OPPOSITE = LEAN.map(v => LEAN.indexOf(11 - v));
export const GATEWAYS = FACES[0].map(v => LEAN.indexOf(v));
export const SIZE = 13;
const CELLS = SIZE * SIZE;

export function gateway(side) {
  if (!Number.isInteger(side) || side < 0 || side > 2) throw new Error('A home has sides 0, 1 and 2');
  return GATEWAYS[side];
}

function rings() {
  const next = PORTS.map(() => new Map());
  for (const face of FACES) {
    const [a, b, c] = face.map(v => LEAN.indexOf(v));
    for (const [i, j, k] of [[a, b, c], [b, c, a], [c, a, b]]) next[i].set(j, k);
  }
  return next.map(row => {
    const ring = [Math.min(...row.keys())];
    for (let n = 0; n < 4; n++) ring.push(row.get(ring.at(-1)));
    if (new Set(ring).size !== 5 || ring.some(j => !row.has(j)) || row.size !== 5 || row.get(ring.at(-1)) !== ring[0]) {
      throw new Error('Broken oriented link');
    }
    return ring;
  });
}

// Integer parts A, B of D = A + phi B, phi the golden ratio.
function coefficients(ringList) {
  const a = PORTS.map(() => new BigInt64Array(CELLS));
  const b = PORTS.map(() => new BigInt64Array(CELLS));
  ringList.forEach((ring, i) => {
    const far = ring.map(j => OPPOSITE[j]);
    for (const [m, row, step] of [[a[i], ring, 1], [b[i], far, 2]]) {
      row.forEach((x, j) => {
        const y = row[(j + step) % 5];
        m[y * SIZE + x] = 1n;
        m[x * SIZE + y] = -1n;
      });
    }
    for (let j = 0; j < 12; j++) {
      a[i][12 * SIZE + j] = 1n;
      a[i][j * SIZE + 12] = -1n;
    }
  });
  return [a, b];
}

export const RINGS = rings();
export const [A, B] = coefficients(RINGS);

const mod11 = v => ((v % 11n) + 11n) % 11n;
// Inverses modulo 11, as pow(x, -1, 11).
const INVERSE = [0n, 1n, 6n, 4n, 3n, 9n, 2n, 8n, 7n, 5n, 10n];

// Row reduction modulo 11 in the order the law uses; returns the pivot rows.
function reduce(rows) {
  const pivots = new Map();
  for (let row of rows) {
    for (const [j, pivot] of pivots) {
      const f = row[j];
      if (f) row = row.map((v, k) => mod11(v - f * pivot[k]));
    }
    const j = row.findIndex(v => v !== 0n);
    if (j >= 0) {
      const inverse = INVERSE[Number(row[j])];
      pivots.set(j, row.map(v => mod11(v * inverse)));
    }
  }
  return [...pivots.values()];
}

// A nonzero minor with phi = 4 mod 11 is nonzero over the reals (4*4 = 4 + 1 mod 11).
export function rankBound(a, b) {
  if (a.length !== b.length) throw new Error('Expected matching integer parts');
  return reduce(a.map((part, n) => Array.from(part, (v, k) => mod11(v + 4n * b[n][k])))).length;
}

function multiply(x, y, n = SIZE) {
  const out = new BigInt64Array(n * n);
  for (let r = 0; r < n; r++) {
    for (let k = 0; k < n; k++) {
      const v = x[r * n + k];
      if (!v) continue;
      for (let c = 0; c < n; c++) {
        const w = y[k * n + c];
        if (w) out[r * n + c] += v * w;
      }
    }
  }
  return out;
}
const combine = (x, y, sign) => x.map((v, k) => v + sign * y[k]);
const scale = (x, f) => x.map(v => v * f);
const commutator = (x, y) => combine(multiply(x, y), multiply(y, x), -1n);
const same = (x, y) => x.length === y.length && x.every((v, k) => v === y[k]);
const blank = x => x.every(v => v === 0n);
const transpose = (x, n = SIZE) => x.map((_, k) => x[(k % n) * n + Math.floor(k / n)]);

// Skew symmetry of both integer parts of every response.
export function skew() {
  const negative = m => same(m, transpose(m).map(v => -v));
  return {
    parts: 2 * PORTS.length,
    skew: [A, B].reduce((n, part) => n + part.filter(negative).length, 0),
    responses: PORTS.filter(i => negative(A[i]) && negative(B[i])).length,
  };
}

// [D_i, D_j] = D(first twelve entries of column j of D_i), in both integer
// coefficients, using phi^2 = 1 + phi.
export function bracket(i, j) {
  const x = A[i], y = B[i];
  const z = commutator(y, B[j]);
  const c0 = combine(commutator(x, A[j]), z, 1n);
  const c1 = combine(combine(commutator(x, B[j]), commutator(y, A[j]), 1n), z, 1n);
  const u = PORTS.map(k => x[k * SIZE + j]), v = PORTS.map(k => y[k * SIZE + j]);
  const e0 = new BigInt64Array(CELLS), e1 = new BigInt64Array(CELLS);
  for (const k of PORTS) {
    if (!u[k] && !v[k]) continue;
    for (let n = 0; n < CELLS; n++) {
      e0[n] += u[k] * A[k][n] + v[k] * B[k][n];
      e1[n] += u[k] * B[k][n] + v[k] * A[k][n] + v[k] * B[k][n];
    }
  }
  return {c0, c1, u, v, closes: same(c0, e0) && same(c1, e1)};
}

export function brackets() {
  let closed = 0;
  for (const i of PORTS) for (const j of PORTS) if (bracket(i, j).closes) closed++;
  return {pairs: PORTS.length ** 2, closed};
}

// The turn by one fifth about port i, as a relabelling of the ports.
export function pulse(i) {
  const g = PORTS.slice();
  RINGS[i].forEach((j, n) => {
    const k = RINGS[i][(n + 1) % 5];
    g[j] = k;
    g[OPPOSITE[j]] = OPPOSITE[k];
  });
  return g;
}

// Column c of the shift is the unit vector of g[c]; slot 12 stays.
function shiftMatrix(g) {
  const m = new BigInt64Array(CELLS);
  [...g, 12].forEach((r, c) => { m[r * SIZE + c] = 1n; });
  return m;
}

export function pulseIdentity(i) {
  const shift = shiftMatrix(pulse(i)), square = multiply(shift, shift);
  return same(combine(A[OPPOSITE[i]], A[i], -1n), combine(transpose(shift), shift, -1n)) &&
    same(combine(B[OPPOSITE[i]], B[i], -1n), combine(transpose(square), square, -1n));
}

const key = list => list.join(',');

// The relabelled response of every port equals the response of the turned port.
export function conjugates(g) {
  const perm = [...g, 12];
  return [A, B].every(part => PORTS.every(m => {
    const turned = part[g[m]], plain = part[m];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (turned[perm[r] * SIZE + perm[c]] !== plain[r * SIZE + c]) return false;
      }
    }
    return true;
  }));
}

export function turns() {
  const pulses = PORTS.map(pulse);
  const identities = PORTS.filter(pulseIdentity).length;
  const found = new Map([[key(PORTS), PORTS.slice()]]);
  const growth = [1];
  for (let round = 0; round < 3; round++) {
    for (const t of [...found.values()]) {
      for (const g of pulses) {
        const made = t.map(i => g[i]);
        found.set(key(made), made);
      }
    }
    growth.push(found.size);
  }
  const faces = new Map();
  RINGS.forEach((ring, i) => ring.forEach((j, n) => {
    const face = [i, j, ring[(n + 1) % 5]];
    faces.set(key(face), face);
  }));
  const list = [...found.values()];
  const images = new Set(list.map(g => key(GATEWAYS.map(i => g[i]))));
  const reached = images.size === faces.size && [...images].every(f => faces.has(f));
  let preserving = 0, conjugating = 0;
  for (const g of list) {
    const moved = new Set([...faces.values()].map(f => key(f.map(i => g[i]))));
    if (moved.size === faces.size && [...moved].every(f => faces.has(f))) preserving++;
    if (conjugates(g)) conjugating++;
  }
  return {pulses, identities, growth, turns: list, faces: [...faces.values()], reached, preserving, conjugating};
}

// What a relabelling of the ports does: a proper turn keeps neighbours, is
// one of the sixty and carries every response with it.
export function classify(g, list = turns().turns) {
  return {
    keepsNeighbours: PORTS.every(i => RINGS[i].every(j => RINGS[g[i]].includes(g[j]))),
    amongTurns: list.some(t => key(t) === key(g)),
    carries: conjugates(g),
  };
}

// A control for the turns: the mirror image through the plane of port 0 and
// its first neighbour. It keeps every neighbour and reverses every face.
export function mirror() {
  const g = PORTS.slice(), ring = RINGS[0];
  ring.forEach((j, n) => {
    const k = ring[(5 - n) % 5];
    g[j] = k;
    g[OPPOSITE[j]] = OPPOSITE[k];
  });
  return g;
}

// Replace the response of one port by that of another, as the law's control does.
export function control(replaced = 11, by = 10) {
  for (const i of [replaced, by]) if (!PORTS.includes(i)) throw new Error('Expected a port from 0 to 11');
  const rival = PORTS.slice();
  rival[replaced] = by;
  return {
    rival,
    rank: rankBound(rival.map(i => A[i]), rival.map(i => B[i])),
    gatewaysUnchanged: GATEWAYS.every(i => rival[i] === i),
  };
}

const need = (ok, text) => { if (!ok) throw new Error(text); };

// The law's own run(): every assertion of ports.py, and its six results.
export function run() {
  const rank = rankBound(A, B);
  const reversible = skew();
  need(rank === 12 && reversible.skew === reversible.parts, 'The twelve responses are not independent and skew');
  const closure = brackets();
  need(closure.closed === closure.pairs, 'A bracket leaves the span');
  const t = turns();
  need(t.identities === 12, 'A pulse differs from its shift');
  need(t.turns.length === 60 && t.faces.length === 60, 'Expected sixty proper turns');
  need(t.reached && t.preserving === 60 && t.conjugating === 60, 'A turn fails on the installed response');
  const ports = [0, 1, 2].map(gateway);
  const gatewayRank = rankBound(ports.map(i => A[i]), ports.map(i => B[i]));
  const rival = control();
  need(rival.gatewaysUnchanged, 'The control changes a gateway');
  need(gatewayRank === 3 && rival.rank === 11, 'Unexpected gateway or control rank');
  return {
    rank,
    brackets: closure.closed,
    properTurns: t.turns.length,
    gatewayPorts: ports,
    gatewayRank,
    controlRank: rival.rank,
  };
}

// The law's symmetry reader, sectors() and bracket_ranks(): which parts of the
// twelve command directions every response keeps apart, and how far brackets
// of a few responses reach.

const N = 12;
// The bracket of two commands is the command angular(x) y: the 12 by 12 block.
const block = m => {
  const out = new BigInt64Array(N * N);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) out[r * N + c] = m[r * SIZE + c];
  return out;
};
export const ANGULAR = [A.map(block), B.map(block)];

// Exact product over the integers extended by phi, phi^2 = 1 + phi.
function product([a, b], [c, d]) {
  const bd = multiply(b, d, N);
  return [
    combine(multiply(a, c, N), bd, 1n),
    combine(combine(multiply(a, d, N), multiply(b, c, N), 1n), bd, 1n),
  ];
}
const trace = m => PORTS.reduce((s, k) => s + m[k * N + k], 0n);

// Sixty times the three projectors: the uniform direction, the triplet in the
// odd antipodal space with adjacency +sqrt(5), and the rest.
export function projectors() {
  const eye = new BigInt64Array(N * N), graph = new BigInt64Array(N * N), odd = new BigInt64Array(N * N);
  for (const r of PORTS) {
    eye[r * N + r] = 1n;
    odd[r * N + r] += 1n;
    odd[r * N + OPPOSITE[r]] -= 1n;
    for (const j of RINGS[r]) graph[r * N + j] = 1n;
  }
  const q1 = [new BigInt64Array(N * N).fill(5n), new BigInt64Array(N * N)];
  const q3 = [
    scale(multiply(odd, combine(scale(eye, 5n), graph, -1n), N), 3n),
    scale(multiply(odd, graph, N), 6n),
  ];
  const q8 = [combine(combine(scale(eye, 60n), q1[0], -1n), q3[0], -1n), scale(q3[1], -1n)];
  return {graph, q1, q3, q8};
}

// Every check of sectors(), counted. Nothing is assumed about the outcome.
export function split() {
  const {graph, q1, q3, q8} = projectors();
  const parts = [q1, q3, q8];
  const adjacency = same(multiply(graph, q3[0], N), combine(scale(q3[1], 2n), q3[0], -1n)) &&
    same(multiply(graph, q3[1], N), combine(scale(q3[0], 2n), q3[1], 1n));
  const balanced = ANGULAR.every(part => {
    const total = new BigInt64Array(N * N);
    for (const m of part) for (let k = 0; k < N * N; k++) total[k] += m[k];
    const columns = part.every(m => PORTS.every(c => PORTS.reduce((s, r) => s + m[r * N + c], 0n) === 0n));
    return blank(total) && columns;
  });
  let commuting = 0;
  for (const q of parts) {
    for (const i of PORTS) {
      const g = [ANGULAR[0][i], ANGULAR[1][i]];
      const left = product(q, g), right = product(g, q);
      if (same(left[0], right[0]) && same(left[1], right[1])) commuting++;
    }
  }
  let disjoint = 0;
  for (let p = 0; p < 3; p++) {
    for (let q = p + 1; q < 3; q++) if (product(parts[p], parts[q]).every(blank)) disjoint++;
  }
  const rates = PORTS.map(i => {
    const g = [ANGULAR[0][i], ANGULAR[1][i]];
    return product(q3, product(g, g)).map(trace);
  });
  return {
    traces: parts.map(q => q.map(trace)),
    symmetric: parts.filter(q => q.every(t => same(t, transpose(t, N)))).length,
    idempotent: parts.filter(q => {
      const square = product(q, q);
      return same(square[0], scale(q[0], 60n)) && same(square[1], scale(q[1], 60n));
    }).length,
    commuting,
    disjoint,
    adjacency,
    balanced,
    angularRank: rankBound(ANGULAR[0], ANGULAR[1]),
    rates,
    scalar: PORTS.every(i => PORTS.every(j => A[i][12 * SIZE + j] === 1n && B[i][12 * SIZE + j] === 0n)),
  };
}

// The law's sectors(): its assertions, then the record it returns.
export function sectors() {
  const s = split();
  need(s.adjacency, 'The triplet is no adjacency eigenspace');
  need(s.balanced && s.angularRank === 11, 'The angular blocks do not have rank eleven');
  need(s.symmetric === 3 && s.idempotent === 3, 'A part is no projector');
  need(s.traces.every(t => t[0] % 60n === 0n && t[1] === 0n), 'A part has no whole dimension');
  need(s.commuting === 36 && s.disjoint === 3, 'A part is not kept by every response');
  need(s.rates.every(t => t[0] === s.rates[0][0] && t[1] === s.rates[0][1]), 'The triplet rates differ');
  need(s.rates[0].every(t => t % 120n === 0n), 'The triplet rate is no whole number');
  need(s.scalar, 'The scalar slot is not coupled to the uniform direction alone');
  const sizes = s.traces.map(t => Number(t[0] / 60n));
  return {
    commandCentre: sizes[0],
    angularIdeals: sizes.slice(1),
    tripletAdjacency: '+sqrt(5)',
    realProbeBlocks: [sizes[0] + 1, ...sizes.slice(1)],
    tripletPositiveSquaredRateAsOnePhi: s.rates[0].map(t => Number(-t / 120n)),
  };
}

// Sizes of the span reached from the named ports by repeated brackets.
// Lower bounds by the same reduction as rankBound.
export function bracketRanks(indices) {
  const angular = PORTS.map(i => Array.from(ANGULAR[0][i], (v, k) => mod11(v + 4n * ANGULAR[1][i][k])));
  let basis = [...indices].map(i => PORTS.map(k => (k === i ? 1n : 0n)));
  const sizes = [basis.length];
  for (let round = 0; round < 4; round++) {
    const products = [];
    for (let p = 0; p < basis.length; p++) {
      for (let q = p + 1; q < basis.length; q++) {
        const x = basis[p], y = basis[q];
        products.push(PORTS.map(j => {
          let s = 0n;
          for (const i of PORTS) {
            if (!x[i]) continue;
            for (const k of PORTS) if (y[k]) s += x[i] * angular[i][j * N + k] * y[k];
          }
          return mod11(s);
        }));
      }
    }
    basis = reduce([...basis, ...products]);
    sizes.push(basis.length);
    if (sizes.at(-1) === sizes.at(-2) || sizes.at(-1) === 12) break;
  }
  return sizes;
}

// The exact part of the law's controls(): which responses generate the rest.
export function generation() {
  const gatewayBracketRanks = bracketRanks(GATEWAYS);
  const pairs = [];
  for (const i of PORTS) {
    for (let j = i + 1; j < 12; j++) {
      const commute = PORTS.every(k => ANGULAR[0][i][k * N + j] === 0n && ANGULAR[1][i][k * N + j] === 0n);
      pairs.push({i, j, opposite: OPPOSITE[i] === j, commute, ranks: bracketRanks([i, j])});
    }
  }
  const a = combine(A[7], A[5], -1n), b = combine(B[7], B[5], -1n);
  const first = bracket(0, 1);
  return {
    gatewayBracketRanks,
    pairs,
    fullPairs: pairs.filter(p => !p.opposite && p.ranks.at(-1) === 12).length,
    commutingOppositePairs: pairs.filter(p => p.opposite && p.commute).length,
    commutator01: same(first.c0, a) && same(first.c1, b),
    commutator01NormSquaredAsOnePhi: [
      Number(a.reduce((s, v, k) => s + v * v + b[k] * b[k], 0n)),
      Number(a.reduce((s, v, k) => s + 2n * v * b[k] + b[k] * b[k], 0n)),
    ],
    commutator01Entry01: Number(a[0 * SIZE + 1]),
  };
}

// Floating point from here on.

export const PHI = (1 + Math.sqrt(5)) / 2;
// Exposure at which the command on a port and its opposite turns the cell by one fifth.
export const EXPOSURE = (2 * Math.PI / 5) / Math.sin(2 * Math.PI / 5);

// Numerical evaluation of the installed command for twelve real strengths.
export function response(strengths) {
  if (!strengths || strengths.length !== 12 || ![...strengths].every(Number.isFinite)) {
    throw new Error('Expected twelve finite real strengths');
  }
  const out = new Float64Array(CELLS);
  for (const i of PORTS) {
    if (!strengths[i]) continue;
    for (let n = 0; n < CELLS; n++) out[n] += strengths[i] * (Number(A[i][n]) + PHI * Number(B[i][n]));
  }
  return out;
}

function times(x, y) {
  const out = new Float64Array(CELLS);
  for (let r = 0; r < SIZE; r++) {
    for (let k = 0; k < SIZE; k++) {
      const v = x[r * SIZE + k];
      if (!v) continue;
      for (let c = 0; c < SIZE; c++) out[r * SIZE + c] += v * y[k * SIZE + c];
    }
  }
  return out;
}

// exp(m) by scaling, a Taylor sum and repeated squaring.
export function exponential(m) {
  let norm = 0;
  for (let r = 0; r < SIZE; r++) {
    let sum = 0;
    for (let c = 0; c < SIZE; c++) sum += Math.abs(m[r * SIZE + c]);
    norm = Math.max(norm, sum);
  }
  const squarings = Math.max(0, Math.ceil(Math.log2(norm || 1)) + 3);
  const scaled = m.map(v => v / 2 ** squarings);
  let term = new Float64Array(CELLS), sum = new Float64Array(CELLS);
  for (let k = 0; k < SIZE; k++) term[k * SIZE + k] = sum[k * SIZE + k] = 1;
  for (let n = 1; n <= 24; n++) {
    term = times(term, scaled).map(v => v / n);
    sum = sum.map((v, k) => v + term[k]);
  }
  for (let n = 0; n < squarings; n++) sum = times(sum, sum);
  return sum;
}

// Hold the command +1 on the opposite port and -1 on port i for EXPOSURE:
// the largest difference between that pulse and the exact turn about port i,
// and between that pulse and the reverse turn.
export function pulseDeviation(i) {
  const command = new Float64Array(12);
  command[OPPOSITE[i]] = 1;
  command[i] = -1;
  const turned = exponential(response(command).map(v => v * EXPOSURE));
  const shift = shiftMatrix(pulse(i)), back = transpose(shift);
  let toShift = 0, toInverse = 0;
  for (let n = 0; n < CELLS; n++) {
    toShift = Math.max(toShift, Math.abs(turned[n] - Number(shift[n])));
    toInverse = Math.max(toInverse, Math.abs(turned[n] - Number(back[n])));
  }
  return {port: i, toShift, toInverse};
}

// A picture for the view: corner directions of a regular icosahedron with
// these oriented faces (counterclockwise seen from outside). The law reads
// only which port touches which face; positions are for drawing.
export function corners() {
  const next = new Map(), z = 1 / Math.sqrt(5), s = 2 / Math.sqrt(5);
  for (const [a, b, c] of FACES) {
    for (const [i, j, k] of [[a, b, c], [b, c, a], [c, a, b]]) if (i === 0) next.set(j, k);
  }
  const points = Array.from({length: 12}, () => null);
  points[0] = [0, 0, 1];
  let v = Math.min(...next.keys());
  for (let n = 0; n < 5; n++) {
    const angle = 2 * Math.PI * n / 5;
    points[v] = [s * Math.cos(angle), s * Math.sin(angle), z];
    v = next.get(v);
  }
  for (let i = 0; i < 12; i++) if (!points[i]) points[i] = points[11 - i].map(x => -x);
  return points;
}

// Position of each executable port, and the thirty edges between neighbours.
export const portPoints = () => { const c = corners(); return LEAN.map(v => c[v]); };
export const edges = () => PORTS.flatMap(i => RINGS[i].filter(j => j > i).map(j => [i, j]));

// Rotation by angle about a unit axis (right-handed), as a row-major 3 by 3 matrix.
export function rotation(axis, angle) {
  const [x, y, z] = axis, c = Math.cos(angle), s = Math.sin(angle), t = 1 - c;
  return [
    t * x * x + c, t * x * y - s * z, t * x * z + s * y,
    t * x * y + s * z, t * y * y + c, t * y * z - s * x,
    t * x * z - s * y, t * y * z + s * x, t * z * z + c,
  ];
}
// Reflection through the plane with unit normal n.
export const reflection = n => [
  1 - 2 * n[0] * n[0], -2 * n[0] * n[1], -2 * n[0] * n[2],
  -2 * n[1] * n[0], 1 - 2 * n[1] * n[1], -2 * n[1] * n[2],
  -2 * n[2] * n[0], -2 * n[2] * n[1], 1 - 2 * n[2] * n[2],
];
// The drawn mirror image that belongs to mirror().
export function mirrorMatrix() {
  const p = portPoints(), a = p[0], b = p[RINGS[0][0]];
  const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const size = Math.hypot(...n);
  return reflection(n.map(v => v / size));
}
export const apply = (m, p) => [0, 3, 6].map(r => m[r] * p[0] + m[r + 1] * p[1] + m[r + 2] * p[2]);
export const compose = (m, n) => Array.from({length: 9}, (_, k) => {
  const r = 3 * Math.floor(k / 3), c = k % 3;
  return m[r] * n[c] + m[r + 1] * n[3 + c] + m[r + 2] * n[6 + c];
});
