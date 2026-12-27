// Checks the port of the installed twelve-port response against the fixture
// made with the law's own ports.py, screen.py and symmetry reader, and against
// the stored records of the law. Run: node tools/level-view-ports-test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as P from '../docs/kernel/level-indexed/ports.js';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const ref = read('../fixtures/level-indexed/ports/reference.json');
const data = read('../docs/kernel/level-indexed/ports-data.json');
let checks = 0;
const equal = (a, b, text) => { assert.deepEqual(a, b, text); checks++; };
const ok = (value, text) => { assert.ok(value, text); checks++; };
const numbers = m => Array.from(m, Number);
const grid = (m, n) => Array.from({length: n}, (_, r) => numbers(m.slice(r * n, r * n + n)));
const close = (a, b, eps, text) => { assert.ok(Math.abs(a - b) <= eps, `${text}: ${a} against ${b}`); checks++; };

// Constants of the chart.
equal(P.FACES, ref.constants.faces, 'faces');
equal(P.LEAN, ref.constants.lean, 'lean');
equal(P.OPPOSITE, ref.constants.opposite, 'opposite');
equal(P.GATEWAYS, ref.constants.gateways, 'gateways');
equal(P.RINGS, ref.constants.rings, 'rings');
equal([0, 1, 2].map(P.gateway), ref.run.gatewayPorts, 'gateway of each side');
for (const side of [-1, 3, 1.5, '0', null]) assert.throws(() => P.gateway(side), /sides 0, 1 and 2/);

// Every integer of the twelve responses.
equal(P.A.map(m => grid(m, 13)), ref.A, 'integer part A');
equal(P.B.map(m => grid(m, 13)), ref.B, 'integer part B');
equal(P.skew(), {parts: 24, skew: 24, responses: 12}, 'skew');
equal(ref.skew, [true, true], 'skew in the fixture');

// Ranks: the span, the gateways, the control and every subset the fixture holds.
const rank = list => P.rankBound(list.map(i => P.A[i]), list.map(i => P.B[i]));
equal(rank(P.PORTS), ref.ranks.full, 'rank of the span');
equal(rank(P.GATEWAYS), ref.ranks.gateways, 'rank of the gateway responses');
equal(P.control().rank, ref.ranks.control, 'rank of the control');
equal(P.control().rival, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10], 'the control replaces 11 by 10');
ok(P.control().gatewaysUnchanged, 'the control leaves the gateways');
equal(P.PORTS.map(n => rank(P.PORTS.slice(0, n + 1))), ref.ranks.prefix, 'prefix ranks');
equal(P.PORTS.map(j => rank(P.PORTS.filter(k => k !== j))), ref.ranks.without, 'ranks with one response removed');
equal(ref.ranks.replaced.length, 132);
for (const [j, k, r] of ref.ranks.replaced) {
  const c = P.control(j, k);
  equal(c.rank, r, `replace ${j} by ${k}`);
  equal(c.gatewaysUnchanged, !P.GATEWAYS.includes(j), `gateways after replacing ${j}`);
}
equal(ref.ranks.pairs.length, 66);
for (const [i, j, r] of ref.ranks.pairs) equal(rank([i, j]), r, `rank of the pair ${i}, ${j}`);
assert.throws(() => P.control(12, 0), /port from 0 to 11/);
assert.throws(() => P.rankBound(P.A, P.B.slice(1)), /matching/);

// All 144 brackets: both integer coefficients and the combination they equal.
let closed = 0;
for (const i of P.PORTS) {
  for (const j of P.PORTS) {
    const b = P.bracket(i, j);
    equal(numbers(b.c0), ref.brackets.c0[i][j], `c0 of [${i}, ${j}]`);
    equal(numbers(b.c1), ref.brackets.c1[i][j], `c1 of [${i}, ${j}]`);
    equal(numbers(b.u), ref.brackets.u[i][j], `u of [${i}, ${j}]`);
    equal(numbers(b.v), ref.brackets.v[i][j], `v of [${i}, ${j}]`);
    if (b.closes) closed++;
  }
}
equal(closed, 144, 'closed brackets');
equal(P.brackets(), {pairs: 144, closed: ref.run.brackets}, 'bracket count');

// The sixty proper turns.
const t = P.turns();
const sorted = list => list.map(g => g.slice()).sort((a, b) => {
  for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return a[k] - b[k];
  return 0;
});
equal(t.pulses, ref.turns.pulses, 'pulses');
equal(P.PORTS.map(P.pulse), ref.turns.pulses, 'pulse of each port');
equal(t.growth, ref.turns.growth, 'growth of the set of turns');
equal(sorted(t.turns), ref.turns.turns, 'turns');
equal(sorted(t.faces), ref.turns.faces, 'oriented face positions');
equal([t.identities, t.turns.length, t.faces.length, t.preserving, t.conjugating], [12, 60, 60, 60, 60], 'turn counts');
ok(t.reached, 'the gateway face reaches every oriented face position');
equal(t.turns.length, ref.run.properTurns, 'proper turns');
// A mirror image keeps every neighbour and fails: only proper turns pass.
const mirror = P.mirror();
ok(new Set(mirror).size === 12 && mirror.join() !== P.PORTS.join(), 'the mirror image is a relabelling');
equal(P.classify(mirror, t.turns), {keepsNeighbours: true, amongTurns: false, carries: false}, 'the mirror image fails');
equal(P.classify(mirror), P.classify(mirror, t.turns), 'classify builds the turns itself');
for (const g of t.turns) equal(P.classify(g, t.turns), {keepsNeighbours: true, amongTurns: true, carries: true}, 'a proper turn passes');
// Every mirror image of the cell fails: the mirror followed by any of the sixty turns.
for (const g of t.turns) {
  equal(P.classify(mirror.map(i => g[i]), t.turns), {keepsNeighbours: true, amongTurns: false, carries: false}, 'a mirror image fails');
}
equal(P.classify([1, 0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], t.turns), {keepsNeighbours: false, amongTurns: false, carries: false},
  'a swap of two ports does not carry the responses');

// The law's run() and its stored record.
const result = P.run();
equal(result, ref.run, 'run() against the scratch run of ports.py');
equal(result, ref.stored, 'run() against the stored record');
equal(data.installed.value, ref.stored, 'page data: stored record');
equal(data.installed.sha256, ref.sources['verification.json'], 'page data: digest of the stored record');
equal(data.sources['ports.py'], ref.sources['ports.py']);
equal(data.sources['screen.py'], ref.sources['screen.py']);
equal(data.sources['read.py'], ref.sources['experiments/spectrometer/symmetry/read.py']);

// The checks can fail: one changed entry of one response breaks them, and run() refuses.
const cell = 2 * 13 + 9, kept = P.A[4][cell];
P.A[4][cell] = kept + 1n;
equal(P.skew(), {parts: 24, skew: 23, responses: 11}, 'a changed entry is seen by the skew check');
ok(P.brackets().closed < 144, 'a changed entry breaks brackets');
ok(P.turns().conjugating < 60, 'a changed entry breaks turns');
assert.throws(() => P.run(), /not independent and skew/);
P.A[4][cell] = kept;
equal(P.run(), ref.run, 'run() after the entry is restored');
const angle = P.ANGULAR[0][0][1 * 12 + 5];
P.ANGULAR[0][0][1 * 12 + 5] = angle + 1n;
ok(P.split().commuting < 36, 'a changed angular block breaks the split');
assert.throws(() => P.sectors());
P.ANGULAR[0][0][1 * 12 + 5] = angle;

// The split of the twelve directions and the reach of brackets (symmetry reader).
const g = ref.algebra;
equal(P.sectors(), g.sectors, 'sectors() against the scratch run');
equal(P.sectors(), g.receipt.decomposition, 'sectors() against the stored receipt');
equal(data.symmetry.decomposition, g.receipt.decomposition, 'page data: decomposition');
equal(data.symmetry.sha256, g.receipt.sha256, 'page data: digest of the receipt');
const q = P.projectors();
equal(grid(q.graph, 12), g.graph, 'adjacency of the ports');
for (const [name, part] of [['1', q.q1], ['3', q.q3], ['8', q.q8]]) {
  equal(part.map(m => grid(m, 12)), g.projectors[name], `projector of size ${name}`);
}
const s = P.split();
equal(s.traces.map(pair => pair.map(Number)), [g.traces['1'], g.traces['3'], g.traces['8']], 'traces');
equal([s.symmetric, s.idempotent, s.commuting, s.disjoint], [3, 3, 36, 3], 'projector checks');
ok(s.adjacency && s.balanced && s.scalar, 'adjacency, balance and scalar slot');
equal(s.angularRank, g.angularRank, 'rank of the angular blocks');
equal([0, 1].map(k => s.rates.map(pair => Number(pair[k]))), g.tripletTraces, 'triplet traces');
equal(P.bracketRanks(P.GATEWAYS), g.gatewayBracketRanks, 'span reached from the gateways');
const made = P.generation();
equal(made.gatewayBracketRanks, g.receipt.calibration.gatewayBracketRanks);
equal(made.gatewayBracketRanks, data.symmetry.gatewayBracketRanks);
equal(made.pairs.map(p => [p.i, p.j, p.ranks, p.commute]), g.pairs, 'span reached from each pair');
equal(made.fullPairs, g.receipt.calibration.fullPairs, 'pairs that reach all twelve');
equal(made.commutingOppositePairs, g.receipt.calibration.commutingOppositePairs, 'commuting opposite pairs');
equal([made.fullPairs, made.commutingOppositePairs], [data.symmetry.fullPairs, data.symmetry.commutingOppositePairs]);
ok(made.commutator01, '[D0, D1] = D7 - D5');
equal(numbers(P.bracket(0, 1).u), g.commutator01.column, 'column of the first bracket');
equal(numbers(P.bracket(0, 1).v), g.commutator01.columnPhi);
equal(made.commutator01NormSquaredAsOnePhi, g.receipt.calibration.commutator01NormSquaredAsOnePhi);
equal(made.commutator01Entry01, g.receipt.calibration.commutator01Entry01);

// Floating point: the response, and the pulse that turns the cell by one fifth.
const n = ref.numeric;
close(P.PHI, n.phi, 0, 'phi');
close(P.EXPOSURE, n.exposure, 1e-15, 'exposure');
const response = P.response(n.strengths);
response.forEach((v, k) => close(v, n.response[Math.floor(k / 13)][k % 13], 1e-12, `response entry ${k}`));
[0, 7].forEach((port, index) => {
  const unit = P.response(P.PORTS.map(i => (i === port ? 1 : 0)));
  unit.forEach((v, k) => close(v, n.unit[index][Math.floor(k / 13)][k % 13], 1e-15, `unit response of port ${port}`));
});
for (const bad of [null, [1, 2], Array(12).fill(NaN), Array(12).fill(Infinity)]) {
  assert.throws(() => P.response(bad), /twelve finite real strengths/);
}
let worst = 0;
for (const row of n.pulses) {
  const d = P.pulseDeviation(row.port);
  ok(d.toShift < 1e-12 && row.toShift < 1e-12, `pulse of port ${row.port} equals the turn`);
  close(d.toInverse, row.toInverse, 1e-12, `pulse of port ${row.port} against the reverse turn`);
  worst = Math.max(worst, d.toShift);
}
const zero = P.exponential(new Float64Array(169));
ok(zero.every((v, k) => v === (k % 14 === 0 ? 1 : 0)), 'exponential of zero is the identity');

// The picture: same corners as screen.py up to a turn of the whole solid.
const points = P.portPoints();
for (const i of P.PORTS) {
  for (const j of P.PORTS) {
    const dot = points[i][0] * points[j][0] + points[i][1] * points[j][1] + points[i][2] * points[j][2];
    close(dot, ref.drawing.gramByPort[i][j], 1e-12, `angle between ports ${i} and ${j}`);
  }
}
const corner = P.corners();
P.FACES.forEach(([a, b, c], k) => {
  const [p, q2, r] = [corner[a], corner[b], corner[c]];
  const det = p[0] * (q2[1] * r[2] - q2[2] * r[1]) - p[1] * (q2[0] * r[2] - q2[2] * r[0]) + p[2] * (q2[0] * r[1] - q2[1] * r[0]);
  close(det, ref.drawing.faceDeterminants[k], 1e-12, `orientation of face ${k}`);
  ok(det > 0, `face ${k} is counterclockwise from outside`);
});
equal(P.edges().length, 30, 'edges');
// A drawn turn by one fifth about a port moves every port as the pulse says.
for (const i of P.PORTS) {
  const turn = P.rotation(points[i], 2 * Math.PI / 5), move = P.pulse(i);
  for (const j of P.PORTS) {
    const p = P.apply(turn, points[j]), goal = points[move[j]];
    ok(Math.hypot(p[0] - goal[0], p[1] - goal[1], p[2] - goal[2]) < 1e-12, `drawn pulse ${i} at port ${j}`);
  }
}
const flip = P.mirrorMatrix();
for (const j of P.PORTS) {
  const p = P.apply(flip, points[j]), goal = points[mirror[j]];
  ok(Math.hypot(p[0] - goal[0], p[1] - goal[1], p[2] - goal[2]) < 1e-12, `drawn mirror image at port ${j}`);
}
const twice = P.compose(P.rotation(points[0], 0.3), P.rotation(points[0], 0.4));
P.rotation(points[0], 0.7).forEach((v, k) => close(v, twice[k], 1e-12, 'composition of two rotations'));

console.log(`Ports: ${checks} checks passed. rank ${result.rank}, ${result.brackets} brackets, ${result.properTurns} turns, ` +
  `gateways ${result.gatewayPorts.join(' ')} with rank ${result.gatewayRank}, control rank ${result.controlRank}, ` +
  `split ${[P.sectors().commandCentre, ...P.sectors().angularIdeals].join(' + ')}, ` +
  `pulse within ${worst.toExponential(1)} of the turn.`);
