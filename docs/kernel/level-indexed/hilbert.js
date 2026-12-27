// A Hilbert-space description from recorded counts. Pure functions, no DOM.
//
// Port of the readers of the sketch form of the repair law:
//   quantum_reconstruction.py  inner, predict_bright, comparator_weight, _draw_mask,
//                              settle, read, recover, collect
//   journal_qubit.py           frequency, reconstruct, norm_squared, forecast_sharp,
//                              coordinates, measurement, bank_ticket and the three
//                              successive tests of run()
//   record_effects.py          projector_entries, sharp_weight
//   modular_clocks.py          capture, ticks_read (the hand of an observer's clock)
//   law.py                     MODULAR_STEP, modular_ticks
// Fractions are exact (BigInt) wherever the Python uses Fraction.
//
// Two things here are no part of the sketch and are named as supplied by the
// reader wherever a page shows them: the rank by elimination (the sketch states
// the rank by argument) and the description turned with the hand of the clock.

function gcd(a, b) {
  if (a < 0n) a = -a;
  if (b < 0n) b = -b;
  while (b) [a, b] = [b, a % b];
  return a;
}

export class ReadingError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'ReadingError';
    this.code = code;
  }
}

/** An exact fraction, always in lowest terms with a positive denominator. */
export class Frac {
  constructor(n, d = 1n) {
    if (typeof n !== 'bigint' || typeof d !== 'bigint') throw new TypeError('Frac takes BigInt parts');
    if (d === 0n) throw new RangeError('Fraction with denominator zero');
    if (d < 0n) { n = -n; d = -d; }
    const g = gcd(n, d) || 1n;
    this.n = n / g;
    this.d = d / g;
    Object.freeze(this);
  }

  static of(x, d) {
    if (d !== undefined) return new Frac(BigInt(x), BigInt(d));
    if (x instanceof Frac) return x;
    if (typeof x === 'bigint') return new Frac(x);
    if (typeof x === 'number') {
      if (!Number.isInteger(x)) throw new TypeError('Frac.of takes whole numbers, fractions as text');
      return new Frac(BigInt(x));
    }
    const m = /^\s*(-?\d+)(?:\/(\d+))?\s*$/.exec(String(x));
    if (!m) throw new TypeError(`No fraction: ${x}`);
    return new Frac(BigInt(m[1]), m[2] === undefined ? 1n : BigInt(m[2]));
  }

  add(o) { o = Frac.of(o); return new Frac(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o) { o = Frac.of(o); return new Frac(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o) { o = Frac.of(o); return new Frac(this.n * o.n, this.d * o.d); }
  div(o) { o = Frac.of(o); return new Frac(this.n * o.d, this.d * o.n); }
  neg() { return new Frac(-this.n, this.d); }
  eq(o) { o = Frac.of(o); return this.n === o.n && this.d === o.d; }
  cmp(o) { o = Frac.of(o); const x = this.n * o.d - o.n * this.d; return x < 0n ? -1 : x > 0n ? 1 : 0; }
  isZero() { return this.n === 0n; }
  isInteger() { return this.d === 1n; }
  /** Python's str(Fraction). */
  toString() { return this.d === 1n ? `${this.n}` : `${this.n}/${this.d}`; }
  /** Python's float(Fraction) for parts below 2^53. */
  toNumber() { return Number(this.n) / Number(this.d); }
}

const F0 = new Frac(0n);
const F1 = new Frac(1n);
const F2 = new Frac(2n);
const HALF = new Frac(1n, 2n);

/** The sketch's Number: a complex number with exact fractional parts. */
export class Cx {
  constructor(re, im = F0) {
    this.re = Frac.of(re);
    this.im = Frac.of(im);
    Object.freeze(this);
  }

  conj() { return new Cx(this.re, this.im.neg()); }
  add(o) { return new Cx(this.re.add(o.re), this.im.add(o.im)); }
  mul(o) {
    return new Cx(
      this.re.mul(o.re).sub(this.im.mul(o.im)),
      this.re.mul(o.im).add(this.im.mul(o.re)),
    );
  }
  eq(o) { return this.re.eq(o.re) && this.im.eq(o.im); }
  isZero() { return this.re.isZero() && this.im.isZero(); }
  /** [str(re), str(im)] as the fixtures write a Number. */
  pair() { return [this.re.toString(), this.im.toString()]; }
  /** as_json() of the sketch's Number. */
  asJson() {
    return { re: this.re.toNumber(), im: this.im.toNumber(), reExact: this.re.toString(), imExact: this.im.toString() };
  }
}

export const ZERO = new Cx(F0);
export const ONE = new Cx(F1);
const cx = (re, im = 0) => new Cx(Frac.of(re), Frac.of(im));

export const STATES = Object.freeze(['H', 'V', 'M', 'Q']);
export const TRAINING_PHASES = Object.freeze(['zero', 'quarter']);
export const PHASES = Object.freeze({
  zero: Object.freeze([Frac.of(1), Frac.of(0)]),
  quarter: Object.freeze([Frac.of(0), Frac.of(1)]),
  reserved: Object.freeze([Frac.of('3/5'), Frac.of('4/5')]),
});
export const PREPARATIONS = Object.freeze({
  H: Object.freeze([ONE, ZERO]),
  V: Object.freeze([ZERO, ONE]),
  M: Object.freeze([cx('3/5'), cx('4/5')]),
  Q: Object.freeze([cx('3/5'), cx(0, '4/5')]),
});
export const M_PERP = Object.freeze([cx('-4/5'), cx('3/5')]);
export const AXES = Object.freeze({
  HV: Object.freeze([['H', PREPARATIONS.H], ['V', PREPARATIONS.V]]),
  'M/Mperp': Object.freeze([['M', PREPARATIONS.M], ['Mperp', M_PERP]]),
});
export const SHOTS = 625;
export const LEVELS = Object.freeze([4, 5, 6, 7, 8, 202]);
export const HOMES = Object.freeze([0, 3]);
export const TRAINING_TOTAL = 50;
export const RESERVED_TOTAL = 125;

/** Index of a training setting in a book of 32 masks: left, right, then phase. */
export function settingIndex(left, right, phase) {
  const i = STATES.indexOf(left), j = STATES.indexOf(right), k = TRAINING_PHASES.indexOf(phase);
  if (i < 0 || j < 0 || k < 0) throw new RangeError('No such training setting');
  return (i * 4 + j) * 2 + k;
}

export function inner(left, right) {
  if (left.length !== right.length) throw new RangeError('Rays of different length');
  return left.reduce((sum, x, k) => sum.add(x.conj().mul(right[k])), ZERO);
}

/** Bright fraction of the comparator for an overlap at a phase reference. */
export function predictBright(overlap, phase) {
  const [c, s] = PHASES[phase];
  return F1.add(c.mul(overlap.re)).add(s.mul(overlap.im)).div(F2);
}

/** The supplied optical apparatus. The reconstruction never calls this. */
export function comparatorWeight(left, right, phase, conjugate) {
  let other = PREPARATIONS[right];
  let initial = PREPARATIONS[left];
  if (conjugate) {
    other = other.map((z) => z.conj());
    initial = initial.map((z) => z.conj());
  }
  return predictBright(inner(initial, other), phase);
}

/** _draw_mask: which of `count` fresh exposures are bright, as a bit mask. */
export function drawMask(count, bright, offset) {
  const stride = gcd(17n, BigInt(count)) === 1n ? 17 : 1;
  let mask = 0n;
  for (let trial = 0; trial < count; trial += 1) {
    if ((stride * trial + offset) % count < bright) mask |= 1n << BigInt(trial);
  }
  return mask;
}

export function popcount(mask) {
  let n = 0;
  for (let m = BigInt(mask); m > 0n; m >>= 1n) if (m & 1n) n += 1;
  return n;
}

export const maskOf = (hex) => BigInt(`0x${hex}`);
export const hexOf = (mask) => mask.toString(16);

/** Exposure k is bright when bit k of the mask is one. */
export function bits(mask, total) {
  const m = typeof mask === 'bigint' ? mask : maskOf(mask);
  return Array.from({ length: total }, (_, k) => Number((m >> BigInt(k)) & 1n));
}

export function address(request) {
  return `${request.reader}>${request.detector}/${request.left}-${request.right}/${request.phase}`;
}

const sameRequest = (a, b) => String(a.reader) === String(b.reader) && String(a.detector) === String(b.detector)
  && a.left === b.left && a.right === b.right && a.phase === b.phase;
const sameOutcome = (a, b) => sameRequest(a.request, b.request) && String(a.author) === String(b.author)
  && a.version === b.version && a.total === b.total && a.brightMask === b.brightMask;

function neighbours(across, home) {
  const row = across instanceof Map ? across.get(home) ?? across.get(String(home)) : across[home];
  if (!row) throw new RangeError(`No home ${home} on this screen`);
  return row.map(String);
}

/**
 * settle(): a fresh batch through two services at fixed tickets. Each bit is a
 * fresh exposure. An optional apparatus reads the delivered request and returns
 * [bank size, bright weight].
 */
export function settle(request, across, { conjugate = false, apparatus = null, firstVersion = 1 } = {}) {
  const home = request.reader, peer = request.detector;
  if (!neighbours(across, home).includes(String(peer)) || !neighbours(across, peer).includes(String(home))) {
    throw new ReadingError('The comparator requires an actual shared side', 'side');
  }
  const reader = [request];
  const detector = [{ ...request }];
  const received = detector[0];
  if (firstVersion < 1) throw new ReadingError("A detector's local versions start at one", 'version');
  let total, probability;
  if (apparatus === null) {
    total = received.phase === 'reserved' ? RESERVED_TOTAL : TRAINING_TOTAL;
    probability = comparatorWeight(received.left, received.right, received.phase, conjugate);
  } else {
    [total, probability] = apparatus(received);
  }
  const bright = Frac.of(probability).mul(Frac.of(total));
  if (total < 1 || !bright.isInteger() || bright.cmp(0) < 0 || bright.cmp(total) > 0) {
    throw new ReadingError('The finite ticket bank cannot represent this apparatus probability', 'bank');
  }
  const offset = Number((3n * BigInt(home)) % BigInt(total));
  const mask = drawMask(total, Number(bright.n), offset);
  detector.push({ request: received, author: peer, version: firstVersion + 1, total, brightMask: mask });
  reader.push({ ...detector[1] });
  if (!sameOutcome(reader[1], detector[1]) || !sameRequest(reader[1].request, reader[0])) {
    throw new ReadingError('Copies identify different optical trials', 'copies');
  }
  const confirmation = [peer, detector[1].version, address(request)];
  reader.push(confirmation);
  detector.push(confirmation);
  return { readerPages: reader, detectorPages: detector };
}

/** read(): the indexed outcomes and the confirmation from the named home alone. */
export function read(books, home, { firstVersion = 1 } = {}) {
  const [request, reply, confirmed] = books.readerPages;
  if (String(request.reader) !== String(home) || !sameRequest(reply.request, request)
    || String(reply.author) !== String(request.detector)) {
    throw new ReadingError('Incorrectly delivered optical record', 'delivery');
  }
  const matches = String(confirmed[0]) === String(reply.author) && confirmed[1] === firstVersion + 1
    && confirmed[2] === address(request);
  if (!matches || reply.version !== firstVersion + 1) {
    throw new ReadingError('The optical batch has no matching confirmation at its recorded version', 'confirmation');
  }
  if (reply.total <= 0 || reply.brightMask < 0n || reply.brightMask >= 1n << BigInt(reply.total)) {
    throw new ReadingError('Invalid indexed exposure results', 'mask');
  }
  return reply;
}

const PAIRS16 = [];
for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) PAIRS16.push([i, j]);

/**
 * recover(): C^4 with inner form G. counts[i][j] carries two count fractions,
 * bright at the in-phase reference and bright at the quarter-turn reference.
 * Returns the Gram matrix and the two coordinates of each preparation, or
 * refuses with the sketch's own message.
 */
export function recover(counts) {
  const gram = counts.map((row) => row.map(([p0, p90]) => new Cx(
    F2.mul(Frac.of(p0)).sub(F1),
    F2.mul(Frac.of(p90)).sub(F1),
  )));
  for (const [i, j] of PAIRS16) {
    if (!gram[i][j].eq(gram[j][i].conj())) {
      throw new ReadingError('Copied phase readings do not define a Hermitian form', 'hermitian');
    }
    if (i === j && !gram[i][j].eq(ONE)) throw new ReadingError('Preparation normalization failed', 'normalization');
  }
  if (!gram[0][1].eq(ZERO)) {
    throw new ReadingError('The fitted H,V preparations are not the registered orthonormal basis', 'basis');
  }
  const columns = [0, 1, 2, 3].map((j) => [gram[0][j], gram[1][j]]);
  if (PAIRS16.some(([i, j]) => !gram[i][j].eq(inner(columns[i], columns[j])))) {
    throw new ReadingError('Two amplitude coordinates cannot carry all measured overlaps', 'rank');
  }
  return { gram, columns };
}

/** The Gram matrix alone, with no check: overlap = (2 f0 - 1) + i (2 f90 - 1). */
export function gramOf(counts) {
  return counts.map((row) => row.map(([p0, p90]) => new Cx(
    F2.mul(Frac.of(p0)).sub(F1),
    F2.mul(Frac.of(p90)).sub(F1),
  )));
}

/** The four checks of recover(), each counted on its own. */
export function checks(counts) {
  const gram = gramOf(counts);
  const columns = [0, 1, 2, 3].map((j) => [gram[0][j], gram[1][j]]);
  const hermitian = PAIRS16.filter(([i, j]) => gram[i][j].eq(gram[j][i].conj())).length;
  const unit = [0, 1, 2, 3].filter((i) => gram[i][i].eq(ONE)).length;
  const carried = PAIRS16.filter(([i, j]) => gram[i][j].eq(inner(columns[i], columns[j]))).length;
  return {
    gram,
    columns,
    hermitian,
    unit,
    basisOverlap: gram[0][1],
    orthogonal: gram[0][1].eq(ZERO),
    carried,
    passes: hermitian === 16 && unit === 4 && gram[0][1].eq(ZERO) && carried === 16,
  };
}

function cxInverse(z) {
  const n = z.re.mul(z.re).add(z.im.mul(z.im));
  return new Cx(z.re.div(n), z.im.neg().div(n));
}

/**
 * Rank of a matrix of exact complex numbers by elimination. Supplied by the
 * reader: the sketch states rank two by argument (G = C†C with an identity pivot).
 */
export function rank(matrix) {
  const rows = matrix.map((row) => row.slice());
  const width = rows[0].length;
  let r = 0;
  for (let col = 0; col < width && r < rows.length; col += 1) {
    const pivot = rows.findIndex((row, k) => k >= r && !row[col].isZero());
    if (pivot < 0) continue;
    [rows[r], rows[pivot]] = [rows[pivot], rows[r]];
    const inverse = cxInverse(rows[r][col]);
    for (let k = r + 1; k < rows.length; k += 1) {
      if (rows[k][col].isZero()) continue;
      const factor = rows[k][col].mul(inverse);
      const minus = new Cx(factor.re.neg(), factor.im.neg());
      rows[k] = rows[k].map((z, c) => z.add(minus.mul(rows[r][c])));
    }
    r += 1;
  }
  return r;
}

/** One home's book of 33 masks, read as collect() reads it. */
export function collect(home, peer, across, { conjugate = false } = {}) {
  const ordered = new Map();
  const packed = [];
  for (const left of STATES) for (const right of STATES) for (const phase of TRAINING_PHASES) {
    const record = read(settle({ reader: home, detector: peer, left, right, phase }, across, { conjugate }), home);
    ordered.set(`${left},${right},${phase}`, record);
    packed.push(hexOf(record.brightMask));
  }
  const counts = STATES.map((left) => STATES.map((right) => TRAINING_PHASES.map((phase) => {
    const record = ordered.get(`${left},${right},${phase}`);
    return new Frac(BigInt(popcount(record.brightMask)), BigInt(record.total));
  })));
  const { gram, columns } = recover(counts);
  // The fitted weights are fixed before the withheld instrument is asked.
  const forecast = predictBright(gram[2][3], 'reserved');
  const test = read(settle({ reader: home, detector: peer, left: 'M', right: 'Q', phase: 'reserved' }, across, { conjugate }), home);
  if (!new Frac(BigInt(popcount(test.brightMask)), BigInt(test.total)).eq(forecast)) {
    throw new Error('The independent setting disagrees with the reconstructed Hilbert form');
  }
  packed.push(hexOf(test.brightMask));
  return { ordered, gram, columns, forecast, test, packed };
}

/** frequency(): bright fraction of one stored record {brightMask (hex), total}. */
export function frequency(record) {
  const mask = maskOf(record.brightMask);
  if (mask < 0n || mask >= 1n << BigInt(record.total)) throw new ReadingError('Click mask has an unissued shot', 'mask');
  return new Frac(BigInt(popcount(mask)), BigInt(record.total));
}

/** reconstruct(): from 32 stored replies to the Gram matrix, the coordinates and the counts. */
export function reconstruct(records) {
  const table = new Map(records.map((r) => [`${r.left},${r.right},${r.phase}`, r]));
  if (table.size !== 32) throw new ReadingError('Incomplete overlap measurements', 'incomplete');
  const cell = (a, b, p) => {
    const record = table.get(`${a},${b},${p}`);
    if (!record) throw new RangeError(`No reply for ${a}, ${b}, ${p}`);
    return record;
  };
  const probs = STATES.map((a) => STATES.map((b) => TRAINING_PHASES.map((p) => frequency(cell(a, b, p)))));
  const { gram, columns } = recover(probs);
  const counts = STATES.map((a) => STATES.map((b) => Object.fromEntries(TRAINING_PHASES.map((p) => [p, {
    bright: popcount(maskOf(cell(a, b, p).brightMask)),
    total: cell(a, b, p).total,
    tag: cell(a, b, p).tag,
  }]))));
  return { gram, columns, counts, probs };
}

/**
 * A changed copy of a book of 32 masks: each edit [left, right, phase, step]
 * removes the lowest bright mark (step -1) or marks the lowest dark exposure
 * bright (step +1) of one reply. A control of the page, no record of the sketch.
 */
export function damage(masks, edits, total = TRAINING_TOTAL) {
  const out = masks.slice();
  for (const [left, right, phase, step] of edits) {
    const k = settingIndex(left, right, phase);
    const mask = maskOf(out[k]);
    let bit = -1;
    for (let t = 0; t < total; t += 1) {
      const on = (mask >> BigInt(t)) & 1n;
      if ((step < 0 && on) || (step > 0 && !on)) { bit = t; break; }
    }
    if (bit < 0) throw new RangeError('No exposure to change in this reply');
    out[k] = hexOf(mask ^ (1n << BigInt(bit)));
  }
  return out;
}

/** The 32 replies of a book of masks, in the order left, right, then phase. */
export function repliesOf(masks, total = TRAINING_TOTAL) {
  const records = [];
  let k = 0;
  for (const left of STATES) for (const right of STATES) for (const phase of TRAINING_PHASES) {
    records.push({ left, right, phase, total, brightMask: masks[k] });
    k += 1;
  }
  return records;
}

export function normSquared(z) {
  return z.re.mul(z.re).add(z.im.mul(z.im));
}

/** forecast_sharp(): the chances an observer seals for three successive tests. */
export function forecastSharp(gram) {
  const first = { H: normSquared(gram[0][2]), V: normSquared(gram[1][2]) };
  const labels = ['H', 'V'];
  return {
    initial: { H: first.H.toString(), V: first.V.toString() },
    repeat: Object.fromEntries(labels.map((label, i) => [label, Object.fromEntries(
      labels.map((name, j) => [name, normSquared(gram[i][j]).toString()]),
    )])),
    back: Object.fromEntries(labels.map((k) => [k, { M: first[k].toString(), Mperp: F1.sub(first[k]).toString() }])),
  };
}

/** coordinates(): the two amplitudes of a ray and its point on the sphere. */
export function coordinates(col) {
  const cross = col[0].conj().mul(col[1]);
  return {
    amplitudes: col.map((z) => z.asJson()),
    bloch: [
      F2.mul(cross.re).toNumber(),
      F2.mul(cross.im).toNumber(),
      normSquared(col[0]).sub(normSquared(col[1])).toNumber(),
    ],
    blochExact: [F2.mul(cross.re), F2.mul(cross.im), normSquared(col[0]).sub(normSquared(col[1]))],
  };
}

/** The ray opposite M, from the recovered M alone (as analyse() forms it). */
export function oppositeOfM(columns) {
  return [new Cx(columns[2][1].re.neg()), new Cx(columns[2][0].re)];
}

export function projectorEntries(ray) {
  if (ray.length !== 2 || !inner(ray, ray).eq(ONE)) throw new ReadingError('A qubit setting needs a unit ray', 'ray');
  const entries = [];
  for (const x of ray) for (const y of ray) entries.push(x.mul(y.conj()));
  return entries;
}

/**
 * sharp_weight(): the supplied odds of the sharp instrument, from the
 * equivalent-mixture identity of record_effects.py.
 */
export function sharpWeight(prepared, axis) {
  const certain = projectorEntries(prepared);
  const direct = projectorEntries(axis);
  const twice = cx(2), minus = cx(-1);
  const overlap = inner(prepared, axis);
  const reflected = prepared.map((s, k) => twice.mul(overlap).mul(s).add(minus.mul(axis[k])));
  const image = projectorEntries(reflected);
  const identity = [ONE, ZERO, ZERO, ONE];
  let solution = null;
  for (let k = 0; k < 4; k += 1) {
    const p = certain[k], e = direct[k], f = image[k], unit = identity[k];
    const complement = unit.add(minus.mul(p));
    const slope = p.add(minus.mul(complement));
    const offset = new Cx(HALF).mul(e.add(f)).add(minus.mul(complement));
    for (const [coefficient, target] of [[slope.re, offset.re], [slope.im, offset.im]]) {
      if (!coefficient.isZero()) {
        const candidate = target.div(coefficient);
        if (solution !== null && !solution.eq(candidate)) {
          throw new ReadingError('The two mixed detector effects differ', 'effects');
        }
        solution = candidate;
      } else if (!target.isZero()) {
        throw new ReadingError('No equivalent mixture of the two certain tests', 'mixture');
      }
    }
  }
  if (solution === null || solution.cmp(0) < 0 || solution.cmp(1) > 0) {
    throw new ReadingError('The equivalent mixture needs a valid choice probability', 'probability');
  }
  return solution;
}

const weightCache = new Map();
function cachedWeight(state, axis) {
  const key = JSON.stringify([state.map((z) => z.pair()), axis.map((z) => z.pair())]);
  if (!weightCache.has(key)) weightCache.set(key, sharpWeight(state, axis));
  return weightCache.get(key);
}

/** measurement(): the label and exit ray the sharp instrument issues on one ticket. */
export function measurement(state, basis, ticket) {
  const axes = AXES[basis];
  const weights = axes.map(([, axis]) => cachedWeight(state, axis));
  const threshold = Frac.of(25).mul(weights[0]);
  if (!weights[0].add(weights[1]).eq(F1) || !threshold.isInteger()) {
    throw new ReadingError('Ticket counter cannot implement this instrument', 'ticket');
  }
  return axes[Frac.of(ticket).cmp(threshold) < 0 ? 0 : 1];
}

/** bank_ticket(): the two ticket coordinates of one shot on one screen. */
export function bankTicket(level, shot) {
  const a = Math.floor(shot / 25), b = shot % 25;
  return [(7 * a + level) % 25, (11 * b + 3 * level) % 25];
}

const LETTER = { H: 'H', V: 'V', M: 'M', Mperp: 'P' };
const LABEL = { H: 'H', V: 'V', M: 'M', P: 'Mperp' };
export const labelOf = (letter) => LABEL[letter];

/**
 * The clicks of the supplied sharp instrument on 625 addressed shots, as run()
 * writes them: first H/V test, immediate repeat, return to M against its
 * opposite, the copy the neighbour acknowledges, and the two control benches.
 * One letter per shot: H, V, M, and P for the opposite of M.
 */
export function sharpSequence(level) {
  const out = { first: '', repeat: '', back: '', copy: '', controlFirst: '', reset: '', bypass: '' };
  const prepared = PREPARATIONS.M;
  for (let shot = 0; shot < SHOTS; shot += 1) {
    const [x, y] = bankTicket(level, shot);
    const first = measurement(prepared, 'HV', x)[0];
    const repeat = measurement(PREPARATIONS[first], 'HV', y)[0];
    const back = measurement(PREPARATIONS[repeat], 'M/Mperp', y)[0];
    out.first += LETTER[first];
    out.controlFirst += LETTER[measurement(prepared, 'HV', x)[0]];
    out.repeat += LETTER[repeat];
    out.copy += LETTER[first];
    out.reset += LETTER[measurement(prepared, 'HV', y)[0]];
    out.bypass += LETTER[measurement(prepared, 'M/Mperp', y)[0]];
    out.back += LETTER[back];
  }
  return out;
}

/** Counts of the stored click strings, as analyse() counts them. */
export function countSequence(sharp) {
  const total = sharp.first.length;
  const firstCounts = { H: 0, V: 0 };
  const paths = {};
  const pairCounts = { H: { H: 0, V: 0 }, V: { H: 0, V: 0 } };
  let matchedRepeats = 0, returnM = 0, bypassM = 0, copies = 0, sameControlFirst = 0;
  for (let i = 0; i < total; i += 1) {
    const a = sharp.first[i], b = sharp.repeat[i], c = sharp.back[i];
    firstCounts[a] += 1;
    const key = `${a}${b}${c}`;
    paths[key] = (paths[key] ?? 0) + 1;
    if (a === b) matchedRepeats += 1;
    if (c === 'M') returnM += 1;
    if (sharp.copy[i] === a) copies += 1;
    if (sharp.controlFirst[i] === a) sameControlFirst += 1;
    pairCounts[sharp.controlFirst[i]][sharp.reset[i]] += 1;
    if (sharp.bypass[i] === 'M') bypassM += 1;
  }
  const mismatches = pairCounts.H.V + pairCounts.V.H;
  return {
    total, firstCounts, paths, matchedRepeats, returnM, bypassM, copies, sameControlFirst,
    pairCounts, mismatches, matches: total - mismatches,
  };
}

/** The sealed chance of each path and the count it gives on `total` shots. */
export function pathForecast(sealed, total = SHOTS) {
  const rows = [];
  for (const a of ['H', 'V']) for (const b of ['H', 'V']) for (const c of ['M', 'Mperp']) {
    const chance = Frac.of(sealed.initial[a]).mul(Frac.of(sealed.repeat[a][b])).mul(Frac.of(sealed.back[b][c]));
    rows.push({ first: a, repeat: b, last: c, key: `${a}${b}${LETTER[c]}`, chance, count: chance.mul(Frac.of(total)) });
  }
  return rows;
}

/** The H and M tests do not commute in the description: analyse()'s two numbers. */
export function noncommuting(columns) {
  const m = columns[2];
  const offDiagonal = m[0].mul(m[1].conj()).re;
  return { offDiagonal, squaredCommutatorNorm: F2.mul(offDiagonal).mul(offDiagonal) };
}

/**
 * A rival: a classical mixture of H and V with the weights of the first clicks
 * (the pooled, unread H/V records of the sketch's notes). Its chance that a
 * direct M test accepts, against the description's own.
 */
export function mixture(gram) {
  const weights = [normSquared(gram[0][2]), normSquared(gram[1][2])];
  const returnM = weights[0].mul(normSquared(gram[0][2])).add(weights[1].mul(normSquared(gram[1][2])));
  return { weights, returnM, description: normSquared(gram[2][2]) };
}

/** A rival: the mirror description, every overlap replaced by its complex conjugate. */
export function mirror(gram) {
  return gram.map((row) => row.map((z) => z.conj()));
}

/** Predicted bright fractions of a Gram matrix for every pair at one phase reference. */
export function predictions(gram, phase) {
  return gram.map((row) => row.map((z) => predictBright(z, phase)));
}

// ---------------------------------------------------------------------------
// The clock: the hand of modular_clocks.py and the step of law.py.

export const TURN = Math.PI / 6;
export const FINE = 64;
export const CODE_SCALE = 1e8;
export const SECTORS = 12;
/** law.py: MODULAR_STEP = pi / (6 log 3). One step turns the reference by one sector. */
export const MODULAR_STEP = Math.PI / (6 * Math.log(3));
export const modularTicks = (version) => version - 1;
export const modularParameter = (ticks) => ticks * MODULAR_STEP;

function roundHalfEven(x) {
  const floor = Math.floor(x), rest = x - floor;
  if (rest > 0.5) return floor + 1;
  if (rest < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

/** capture(): what a hand stamps at a reading of `ticks` (a multiple of 1/64). */
export function capture(ticks) {
  const nearest = roundHalfEven(ticks);
  const sector = ((nearest % SECTORS) + SECTORS) % SECTORS;
  const cycles = (nearest - sector) / SECTORS;
  const phase = (ticks % SECTORS) * TURN;
  const codes = [Math.cos(phase), Math.sin(phase)].map((v) => roundHalfEven(((1 + v) * CODE_SCALE) / 2));
  return { windings: String(cycles), sector, xPlusCode: codes[0], yPlusCode: codes[1] };
}

/** ticks_read(): the reading an observer decodes from a stamp of its own hand. */
export function ticksRead(stamp, fine) {
  const k = Number(stamp.windings) * SECTORS + stamp.sector;
  if (!fine) return k;
  const x = (2 * stamp.xPlusCode) / CODE_SCALE - 1;
  const y = (2 * stamp.yPlusCode) / CODE_SCALE - 1;
  if (Math.abs(x * x + y * y - 1) > 5 / CODE_SCALE) {
    throw new ReadingError('A dephased probe cannot support this hand refinement', 'dephased');
  }
  const raw = Math.atan2(y, x) / TURN - stamp.sector + 6;
  const relative = (((raw % 12) + 12) % 12) - 6;
  if (Math.abs(relative) > 0.500001) throw new ReadingError('Turn count and transverse probes disagree', 'slipped');
  return k + roundHalfEven(FINE * relative) / FINE;
}

/** Phase of the hand at a reading, in degrees within one turn. */
export const phaseDegrees = (ticks) => (ticks % SECTORS) * 30;

/** The two probe readings of the reference clock at a whole tick. */
export function probe(tick) {
  return {
    tick,
    sector: tick % SECTORS,
    windings: Math.floor(tick / SECTORS),
    xPlus: (1 + Math.cos(tick * TURN)) / 2,
    yPlus: (1 + Math.sin(tick * TURN)) / 2,
  };
}

// ---------------------------------------------------------------------------
// Supplied by the reader: the description turned with the hand.
//
// The sketch applies the flow of its clock to the clock's own two queries. A
// reader that takes H and V for the two reference levels of that clock turns
// the second coordinate of every ray by the hand's phase.

/** A point of the sphere turned about the H, V axis by the hand's phase at `ticks`. */
export function turnedBloch(bloch, ticks) {
  const phase = (ticks % SECTORS) * TURN;
  const c = Math.cos(phase), s = Math.sin(phase);
  return [bloch[0] * c - bloch[1] * s, bloch[0] * s + bloch[1] * c, bloch[2]];
}

/**
 * Predicted bright fractions, in floating point, after the second coordinate of
 * every ray is multiplied by the hand's phase at `ticks`: one row per ordered
 * pair of the four settings and per phase reference, beside the exact fraction
 * of the unturned description. `worst` is the largest difference.
 */
export function turnedPredictions(columns, ticks) {
  const phase = (ticks % SECTORS) * TURN;
  const c = Math.cos(phase), s = Math.sin(phase);
  const rays = columns.map(([a, b]) => {
    const br = b.re.toNumber(), bi = b.im.toNumber();
    return [[a.re.toNumber(), a.im.toNumber()], [br * c - bi * s, br * s + bi * c]];
  });
  const rows = [];
  let worst = 0;
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) {
    const [x, y] = [rays[i], rays[j]];
    // conj(x0) y0 + conj(x1) y1
    const re = x[0][0] * y[0][0] + x[0][1] * y[0][1] + x[1][0] * y[1][0] + x[1][1] * y[1][1];
    const im = x[0][0] * y[0][1] - x[0][1] * y[0][0] + x[1][0] * y[1][1] - x[1][1] * y[1][0];
    const exactOverlap = inner(columns[i], columns[j]);
    for (const p of Object.keys(PHASES)) {
      const [pc, ps] = PHASES[p].map((f) => f.toNumber());
      const value = (1 + pc * re + ps * im) / 2;
      const exact = predictBright(exactOverlap, p);
      worst = Math.max(worst, Math.abs(value - exact.toNumber()));
      rows.push({ left: STATES[i], right: STATES[j], phase: p, value, exact });
    }
  }
  return { ticks, phase, rows, worst };
}

/** The hand's own transverse probe at a reading: a probe that does not turn, against the turned reference. */
export function probeAt(ticks) {
  const phase = (ticks % SECTORS) * TURN;
  return { xPlus: (1 + Math.cos(phase)) / 2, yPlus: (1 + Math.sin(phase)) / 2 };
}

// Laurent polynomials in a unit u (with conj(u) u = 1) over exact complex numbers.
const polyAdd = (a, b) => {
  const out = new Map(a);
  for (const [e, z] of b) out.set(e, (out.get(e) ?? ZERO).add(z));
  for (const [e, z] of out) if (z.isZero()) out.delete(e);
  return out;
};
const polyMul = (a, b) => {
  let out = new Map();
  for (const [e, z] of a) for (const [f, w] of b) out = polyAdd(out, new Map([[e + f, z.mul(w)]]));
  return out;
};
const polyConj = (a) => new Map([...a].map(([e, z]) => [-e, z.conj()]));

/**
 * Exact check for every angle at once: with the second coordinate of every ray
 * multiplied by one unit u, each overlap of two turned rays is free of u and
 * equal to the Gram entry. `kept` counts the overlaps of a turned ray with an
 * unturned one that do depend on u.
 */
export function turnInvariance(gram, columns) {
  const turned = columns.map((col) => [new Map([[0, col[0]]]), new Map([[1, col[1]]])]);
  const still = columns.map((col) => [new Map([[0, col[0]]]), new Map([[0, col[1]]])]);
  const overlap = (a, b) => polyAdd(polyMul(polyConj(a[0]), b[0]), polyMul(polyConj(a[1]), b[1]));
  let invariant = 0, keptMoving = 0, forecasts = 0;
  for (const [i, j] of PAIRS16) {
    const both = overlap(turned[i], turned[j]);
    const free = [...both.keys()].every((e) => e === 0);
    const value = both.get(0) ?? ZERO;
    if (free && value.eq(gram[i][j])) {
      invariant += 1;
      forecasts += Object.keys(PHASES).filter((p) => predictBright(value, p).eq(predictBright(gram[i][j], p))).length;
    }
    if ([...overlap(still[i], turned[j]).keys()].some((e) => e !== 0)) keptMoving += 1;
  }
  return { pairs: 16, invariant, forecasts, forecastsOf: 16 * Object.keys(PHASES).length, keptMoving };
}

// ---------------------------------------------------------------------------
// Whole readings, as a page shows them.

/** Everything an observer gets from one book of 32 replies and one reserved reply. */
export function describe(masks, reservedMask, { total = TRAINING_TOTAL, reservedTotal = RESERVED_TOTAL } = {}) {
  const { gram, columns, counts, probs } = reconstruct(repliesOf(masks, total));
  const forecast = predictBright(gram[2][3], 'reserved');
  const held = { bright: popcount(maskOf(reservedMask)), total: reservedTotal };
  return {
    gram,
    columns,
    counts,
    probs,
    rank: rank(gram),
    forecast,
    held,
    heldMatches: new Frac(BigInt(held.bright), BigInt(held.total)).eq(forecast),
  };
}

/** The Level 3 lab: every book class read from its recorded masks alone. */
export function readScreen(level3) {
  const classes = level3.brightMasks.map((masks) => describe(masks.slice(0, 32), masks[32]));
  const first = classes[0];
  const sameGram = (a, b) => PAIRS16.every(([i, j]) => a[i][j].eq(b[i][j]));
  let agreeing = 0, heldMatching = 0;
  for (const home of level3.bookClass) {
    const book = classes[home];
    if (sameGram(book.gram, first.gram) && book.forecast.eq(first.forecast)) agreeing += 1;
    if (book.heldMatches) heldMatching += 1;
  }
  return {
    homes: level3.bookClass.length,
    books: classes.length,
    exposuresPerHome: 32 * TRAINING_TOTAL + RESERVED_TOTAL,
    agreeing,
    heldMatching,
    rank: first.rank,
    gram: first.gram,
    forecast: first.forecast,
    held: first.held,
  };
}
