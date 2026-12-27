// Checks the port of the sketch's Hilbert-space readers against the fixture
// made with the sketch's own quantum_reconstruction.py, journal_qubit.py,
// record_effects.py, law.py and modular_clocks.py, and against the records the
// browser reads. Run: node tools/level-view-hilbert-test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as K from '../docs/kernel/level-indexed/hilbert.js';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const ref = JSON.parse(readFileSync(here('../fixtures/level-indexed/hilbert/reference.json'), 'utf8'));
const data = JSON.parse(readFileSync(here('../docs/kernel/level-indexed/hilbert-data.json'), 'utf8'));

let count = 0;
const failures = [];
const check = (ok, message) => { count += 1; if (!ok) failures.push(message); };
const canon = (x) => JSON.stringify(x, (key, value) => (value && typeof value === 'object' && !Array.isArray(value)
  ? Object.fromEntries(Object.keys(value).sort().map((k) => [k, value[k]])) : value));
const same = (a, b, message) => check(canon(a) === canon(b), `${message}: ${canon(a).slice(0, 160)} != ${canon(b).slice(0, 160)}`);
const near = (a, b, tol, message) => check(Math.abs(a - b) <= tol, `${message}: ${a} vs ${b}`);
const attempt = (call) => {
  try { return { ok: call() }; } catch (error) {
    if (!(error instanceof K.ReadingError)) throw error;
    return { error: error.message };
  }
};
const pairs = (z) => z.pair();
const ray = (list) => list.map(([re, im]) => new K.Cx(K.Frac.of(re), K.Frac.of(im)));
const RAYS = { ...K.PREPARATIONS, Mperp: K.M_PERP };
const json = (z) => z.asJson();

// Constants of the readers.
same(K.STATES, ref.constants.states, 'states');
for (const [name, [c, s]] of Object.entries(ref.constants.phases)) same(K.PHASES[name].map(String), [c, s], `phase ${name}`);
for (const [name, value] of Object.entries(ref.constants.preparations)) same(RAYS[name].map(pairs), value, `preparation ${name}`);
same(Object.fromEntries(Object.entries(K.AXES).map(([k, v]) => [k, v.map(([n]) => n)])), ref.constants.axes, 'axes');
same([K.SHOTS, K.LEVELS, K.HOMES], [ref.constants.shots, ref.constants.levels, ref.constants.homes], 'shots, levels, homes');

// The supplied comparator and the fresh-exposure masks.
for (const [left, right, phase, conjugate, value] of ref.comparator) {
  check(K.comparatorWeight(left, right, phase, conjugate).toString() === value, `comparator ${left} ${right} ${phase} ${conjugate}`);
}
for (const [total, bright, offset, hex] of ref.masks) {
  const mask = K.drawMask(total, bright, offset);
  check(K.hexOf(mask) === hex && K.popcount(mask) === bright, `mask ${total} ${bright} ${offset}`);
}

// recover() on the comparator's tables, and on tables it must refuse.
const countsOf = (conjugate) => K.STATES.map((a) => K.STATES.map((b) => K.TRAINING_PHASES.map(
  (p) => K.comparatorWeight(a, b, p, conjugate))));
const recovered = (counts) => {
  const { gram, columns } = K.recover(counts);
  return {
    gram: gram.map((row) => row.map(pairs)),
    columns: columns.map((col) => col.map(pairs)),
    predictions: Object.fromEntries(Object.keys(K.PHASES).map((p) => [p, gram.map((row) => row.map((z) => K.predictBright(z, p).toString()))])),
  };
};
same(recovered(countsOf(false)), ref.recover.coherent, 'recover coherent');
same(recovered(countsOf(true)), ref.recover.conjugate, 'recover conjugate');
for (const { name, edits, result } of ref.damaged) {
  const table = countsOf(false).map((row) => row.map((cell) => cell.slice()));
  for (const [i, j, k, value] of edits) table[i][j][k] = K.Frac.of(value);
  same(attempt(() => recovered(table)), result, `damaged: ${name}`);
  const counted = K.checks(table);
  check(counted.passes === ('ok' in result), `checks agree with recover: ${name}`);
}
const healthy = K.checks(countsOf(false));
same([healthy.hermitian, healthy.unit, healthy.orthogonal, healthy.carried, K.rank(healthy.gram)], [16, 4, true, 16, 2], 'four checks and rank');
same([K.rank(K.recover(countsOf(true)).gram), K.rank([[K.ONE, K.ZERO], [K.ZERO, K.ZERO]])], [2, 1], 'rank by elimination');

// settle() and read() on the Level 3 screen, with the sketch's refusals.
const across3 = ref.screens['3'];
const request = { reader: 0, detector: 3, left: 'M', right: 'Q', phase: 'quarter' };
const books = K.settle(request, across3);
const replyRow = (reply) => [Number(reply.author), reply.version, reply.total, K.hexOf(reply.brightMask)];
const readings = {
  delivered: () => replyRow(K.read(books, 0)),
  'no shared side': () => K.settle({ ...request, detector: 5, phase: 'zero' }, across3),
  'version zero': () => K.settle(request, across3, { firstVersion: 0 }),
  'weight outside the ticket bank': () => K.settle(request, across3, { apparatus: () => [50, K.Frac.of(1, 3)] }),
  'wrong reader': () => K.read(books, 3),
  'wrong version': () => K.read(books, 0, { firstVersion: 2 }),
  'later version': () => replyRow(K.read(K.settle(request, across3, { firstVersion: 7 }), 0, { firstVersion: 7 })),
};
for (const { case: name, result } of ref.reading) {
  const got = attempt(readings[name]);
  same('ok' in result ? got : { error: got.error }, result, `reading: ${name}`);
}

// The sharp instrument: supplied weights and the clicks of the 25 tickets.
for (const [a, b, result] of ref.sharp.weights) same(attempt(() => K.sharpWeight(RAYS[a], RAYS[b]).toString()), result, `sharp weight ${a} ${b}`);
for (const [state, basis, result] of ref.sharp.measurement) {
  same(attempt(() => Array.from({ length: 25 }, (_, t) => K.measurement(RAYS[state], basis, t)[0])), result, `measurement ${state} ${basis}`);
}
same(K.forecastSharp(K.recover(countsOf(false)).gram), ref.forecastSharp.coherent, 'forecast_sharp coherent');
same(K.forecastSharp(K.recover(countsOf(true)).gram), ref.forecastSharp.conjugate, 'forecast_sharp conjugate');
for (const [name, value] of Object.entries(ref.coordinates)) {
  const got = K.coordinates(RAYS[name]);
  same({ amplitudes: got.amplitudes, bloch: got.bloch }, value, `coordinates ${name}`);
}
const recoveredColumns = K.recover(countsOf(false)).columns;
same(K.oppositeOfM(recoveredColumns).map(pairs), ref.constants.preparations.Mperp, 'opposite of M from the recovered M');

// The Level 3 lab: every home reads its own book, as the stored record says.
const l3 = data.level3;
same({ homes: l3.homes, peers: l3.peers, bookClass: l3.bookClass, brightMasks: l3.brightMasks, conjugateMasks: l3.conjugateMasks },
  { homes: ref.level3.homes, peers: ref.level3.peers, bookClass: ref.level3.bookClass, brightMasks: ref.level3.brightMasks, conjugateMasks: ref.level3.conjugateMasks },
  'page data of the Level 3 lab');
let collected = 0;
for (let home = 0; home < l3.homes; home += 1) {
  const { packed, forecast } = K.collect(home, l3.peers[home], across3);
  if (canon(packed) === canon(l3.brightMasks[l3.bookClass[home]]) && forecast.toString() === ref.level3.heldOut.forecast) collected += 1;
}
check(collected === 1280, `collect() reproduces ${collected} of 1280 stored books`);
same(K.collect(0, l3.peers[0], across3, { conjugate: true }).packed, ref.level3.conjugateMasks, 'conjugate book of home 0');
const screen = K.readScreen(l3);
same([screen.homes, screen.books, screen.agreeing, screen.heldMatching, screen.rank, screen.exposuresPerHome],
  [1280, 250, 1280, 1280, ref.level3.rank, ref.level3.trialsPerHome], 'Level 3 lab');
same(screen.gram.map((row) => row.map(json)), ref.level3.gram, 'Level 3 Gram matrix');
same([screen.forecast.toString(), screen.held.bright, screen.held.total], [ref.level3.heldOut.forecast, ref.level3.heldOut.bright, ref.level3.heldOut.total], 'Level 3 held out');
const first = K.describe(l3.brightMasks[0].slice(0, 32), l3.brightMasks[0][32]);
same(first.counts.map((row) => row.map((cell) => Object.fromEntries(Object.entries(cell).map(([p, v]) => [p, { bright: v.bright, total: v.total }])))),
  ref.level3.phaseCounts, 'Level 3 counts');
const conj3 = K.describe(l3.conjugateMasks.slice(0, 32), l3.conjugateMasks[32]);
const control = ref.level3.conjugateControl;
same([conj3.counts[2][3].quarter.bright, conj3.forecast.toString(), conj3.held.bright],
  [control.quarterBright, control.forecast, control.bright], 'Level 3 conjugate control');
check(K.STATES.every((a, i) => K.STATES.every((b, j) => conj3.counts[i][j].zero.bright === first.counts[i][j].zero.bright)) === control.allZeroPhaseCountsMatch,
  'conjugate in-phase counts match');

// The qubit journals at Levels 4 to 8 and 202.
const LETTER = { H: 'H', V: 'V', M: 'M', Mperp: 'P' };
const summary = { heldOut: [], firstCounts: [], returns: [] };
for (const level of ref.constants.levels) {
  const key = String(level);
  const page = data.levels[key];
  const stored = ref.summaries[key];
  same(page, ref.levels[key], `page data of Level ${key}`);
  check(page.rawSha256 === stored.publication.rawSha256, `raw archive digest of Level ${key}`);
  const coherent = K.describe(page.rails.coherent.masks, page.rails.coherent.reserved);
  const conjugate = K.describe(page.rails.conjugate.masks, page.rails.conjugate.reserved);
  const rec = stored.reconstruction;
  same([coherent.rank, coherent.forecast.toString(), coherent.held.bright, coherent.held.total, coherent.heldMatches],
    [rec.rank, page.rails.coherent.sealedForecast, rec.heldOut.bright, rec.heldOut.total, true], `held out, Level ${key}`);
  same(coherent.gram.map((row) => row.map(json)), rec.gram, `Gram matrix, Level ${key}`);
  same(K.STATES.map((s, i) => coherent.columns[i].map(json)), K.STATES.map((s) => rec.coordinates[s]), `coordinates, Level ${key}`);
  same(coherent.counts.map((row) => row.map((cell) => Object.fromEntries(Object.entries(cell).map(([p, v]) => [p, { bright: v.bright, total: v.total }])))),
    rec.phaseCounts.map((row) => row.map((cell) => Object.fromEntries(Object.entries(cell).map(([p, v]) => [p, { bright: v.bright, total: v.total }])))),
    `counts, Level ${key}`);
  same([conjugate.counts[2][3].quarter.bright, conjugate.forecast.toString(), conjugate.held.bright, conjugate.heldMatches],
    [rec.conjugateControl.quarterBright, page.rails.conjugate.sealedForecast, rec.conjugateControl.bright, true], `conjugate, Level ${key}`);
  check(K.STATES.every((a, i) => K.STATES.every((b, j) => conjugate.counts[i][j].zero.bright === coherent.counts[i][j].zero.bright))
    === rec.conjugateControl.allZeroPhaseCountsMatch, `in-phase counts of both comparators, Level ${key}`);

  // The clicks of the sharp instrument, ticket by ticket.
  const clicks = K.sharpSequence(level);
  for (const name of ['first', 'repeat', 'back', 'copy', 'controlFirst', 'reset', 'bypass']) {
    check(clicks[name] === page.sharp[name], `${name} clicks, Level ${key}`);
  }
  const counted = K.countSequence(page.sharp);
  const seq = stored.sequence;
  same([counted.firstCounts, counted.matchedRepeats, counted.returnM], [seq.firstCounts, seq.matchedRepeats, seq.returnMCount], `sequence, Level ${key}`);
  same(seq.paths.map((p) => counted.paths[`${p.first}${p.repeat}${LETTER[p.last]}`]), seq.paths.map((p) => p.count), `paths, Level ${key}`);
  const nonrepeatable = stored.controls.nonrepeatable;
  same([counted.mismatches, counted.matches, counted.pairCounts, counted.sameControlFirst],
    [nonrepeatable.mismatches, nonrepeatable.matches, nonrepeatable.pairCounts, nonrepeatable.sameFirstEachShot ? 625 : -1], `reset bench, Level ${key}`);
  same([counted.bypassM, counted.copies], [stored.controls.bypass.returnM, stored.publication.matchingSingleCopies], `bypass and copies, Level ${key}`);
  const sealed = K.forecastSharp(coherent.gram);
  same(sealed, page.sharp.sealedProbabilities, `sealed probabilities, Level ${key}`);
  same(sealed, seq.exactForecast, `exact forecast, Level ${key}`);
  const forecastPaths = K.pathForecast(sealed);
  same(forecastPaths.filter((row) => !row.chance.isZero()).map((row) => [row.key, row.count.toString()]),
    seq.paths.map((p) => [`${p.first}${p.repeat}${LETTER[p.last]}`, String(p.count)]), `path forecast, Level ${key}`);
  check(forecastPaths.filter((row) => row.chance.isZero()).every((row) => !counted.paths[row.key]), `paths of chance zero never recorded, Level ${key}`);
  const non = K.noncommuting(coherent.columns);
  same([non.offDiagonal.toString(), non.squaredCommutatorNorm.toString()], [seq.noncommuting.offDiagonal, seq.noncommuting.squaredCommutatorNorm], `noncommuting, Level ${key}`);
  const rival = K.mixture(coherent.gram);
  same([rival.returnM.mul(625).toString(), rival.description.mul(625).toString()],
    [String(stored.controls.bypass.interveningHVReturnM), String(stored.controls.bypass.returnM)], `mixture rival, Level ${key}`);

  // Every hand stamp on the records decodes to its reading, and capture() writes it.
  const stamps = [
    ...Object.values(page.rails.coherent.clocks), ...Object.values(page.rails.conjugate.clocks),
    ...Object.values(page.sharp.clocks), page.peerStart.clock, page.controlsOpening.clock,
  ];
  for (const stamp of stamps) {
    check(String(K.ticksRead(stamp, true)) === stamp.ticks, `hand stamp ${stamp.ticks} at home ${stamp.home}, Level ${key}`);
    const made = K.capture(Number(stamp.ticks));
    same([made.windings, made.sector, made.xPlusCode, made.yPlusCode], [stamp.windings, stamp.sector, stamp.xPlusCode, stamp.yPlusCode], `capture ${stamp.ticks}, Level ${key}`);
  }
  summary.heldOut.push(`${coherent.held.bright}/${coherent.held.total}`);
  summary.firstCounts.push(`${counted.firstCounts.H}/${counted.firstCounts.V}`);
  summary.returns.push(counted.returnM);
}

// The clock: the step of law.py, the reference probes and the hand of modular_clocks.py.
near(K.MODULAR_STEP, ref.clock.step, 1e-15, 'modular step');
near(K.MODULAR_STEP * Math.log(3), ref.clock.phasePerTick, 1e-15, 'phase per tick');
near(K.TURN, ref.hand.turn, 1e-15, 'turn of one sector');
same([K.FINE, K.CODE_SCALE, K.SECTORS], [ref.hand.fine, ref.hand.codeScale, ref.clock.reference.sitesPerPeriod], 'hand constants');
for (const record of ref.clock.reference.probeRecords) {
  const got = K.probe(record.tick);
  same([got.sector, got.windings], [record.sector, record.windings], `probe ${record.tick}`);
  near(got.xPlus, record.xPlus, 1e-12, `probe x ${record.tick}`);
  near(got.yPlus, record.yPlus, 1e-12, `probe y ${record.tick}`);
  const at = K.probeAt(record.tick);
  near(at.xPlus, record.xPlus, 1e-12, `probeAt x ${record.tick}`);
}
for (const [ticks, windings, sector, x, y, fine, coarse] of ref.hand.rows) {
  const stamp = K.capture(Number(ticks));
  same([stamp.windings, stamp.sector, stamp.xPlusCode, stamp.yPlusCode], [windings, sector, x, y], `capture ${ticks}`);
  check(K.ticksRead(stamp, true) === Number(fine) && K.ticksRead(stamp, false) === Number(coarse), `ticks_read ${ticks}`);
}
for (const { case: name, stamp, result } of ref.hand.refusals) same(attempt(() => String(K.ticksRead(stamp, true))), result, `hand refusal: ${name}`);

// Supplied by the reader: the description turned with the hand.
const recoveredGram = K.recover(countsOf(false)).gram;
const turnedRays = [...recoveredColumns, K.oppositeOfM(recoveredColumns)];
const names = [...K.STATES, 'Mperp'];
const blochOf = Object.fromEntries(names.map((n, k) => [n, K.coordinates(turnedRays[k]).bloch]));
let worstTurned = 0;
for (const row of ref.turned.rows) {
  for (const n of names) {
    const got = K.turnedBloch(blochOf[n], Number(row.ticks));
    got.forEach((v, k) => near(v, row.bloch[n][k], 1e-12, `turned ${n} at ${row.ticks}`));
  }
  near(K.turnedPredictions(recoveredColumns, Number(row.ticks)).phase, row.phaseRadians, 1e-15, `phase at ${row.ticks}`);
  const turned = K.turnedPredictions(recoveredColumns, Number(row.ticks));
  check(turned.rows.length === 48 && turned.worst < 1e-12 && row.worstPredictionChange < 1e-12, `turned predictions at ${row.ticks}`);
  worstTurned = Math.max(worstTurned, turned.worst);
}
const unit = { 0: [1, 0], 3: [0, 1], 6: [-1, 0], 9: [0, -1] };
for (const [ticks, value] of Object.entries(ref.turned.quarterTurns)) {
  const u = new K.Cx(K.Frac.of(unit[ticks][0]), K.Frac.of(unit[ticks][1]));
  for (const [k, n] of names.entries()) {
    const col = [turnedRays[k][0], turnedRays[k][1].mul(u)];
    same({ columns: col.map(pairs), bloch: K.coordinates(col).bloch }, value[n], `quarter turn ${ticks} of ${n}`);
  }
}
same(K.turnInvariance(recoveredGram, recoveredColumns), { pairs: 16, invariant: 16, forecasts: 48, forecastsOf: 48, keptMoving: 9 }, 'turn invariance');

// The checks can fail. The page's damaged books change one reply by one
// exposure, as the sketch's damaged tables do, and are refused with its messages.
const DAMAGE = [
  [['M', 'Q', 'quarter', -1]],
  [['M', 'M', 'zero', -1]],
  [['H', 'V', 'zero', 1], ['V', 'H', 'zero', 1]],
  [['M', 'Q', 'zero', 1], ['Q', 'M', 'zero', 1]],
];
for (const level of ref.constants.levels) {
  const rail = data.levels[String(level)].rails.coherent;
  DAMAGE.forEach((edits, k) => {
    const changed = K.damage(rail.masks, edits);
    const replies = K.repliesOf(changed);
    const fraction = (a, b, p) => K.frequency(replies[K.settingIndex(a, b, p)]).toString();
    const expected = ref.damaged[k + 1];
    same(edits.map(([a, b, p]) => fraction(a, b, p)), expected.edits.map((e) => e[3]), `damaged book ${k + 1}, Level ${level}: counts`);
    check(replies.filter((r, i) => r.brightMask !== rail.masks[i]).length === edits.length, `damaged book ${k + 1}, Level ${level}: replies changed`);
    same(attempt(() => K.describe(changed, rail.reserved)), expected.result, `damaged book ${k + 1}, Level ${level}: refusal`);
  });
}
const changed = { ...data.levels['4'].sharp, repeat: `V${data.levels['4'].sharp.repeat.slice(1)}` };
check(K.countSequence(changed).matchedRepeats === 624, 'one changed repeat is counted');

if (failures.length) {
  console.error(failures.slice(0, 25).join('\n'));
  console.error(`Hilbert: ${failures.length} of ${count} checks failed.`);
  process.exit(1);
}
console.log(`Hilbert: ${count} checks passed. rank 2 at Levels 4 to 8 and 202, held out ${[...new Set(summary.heldOut)].join(', ')}, `
  + `first clicks H/V ${[...new Set(summary.firstCounts)].join(', ')} of 625, returns ${[...new Set(summary.returns)].join(', ')}, `
  + `1280 of 1280 Level 3 books, turned predictions within ${worstTurned.toExponential(1)}.`);
