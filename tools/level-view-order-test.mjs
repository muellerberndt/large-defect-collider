// The causal order rebuilt from books, and an observer's own clock: Node test.
//
// Every number the view shows comes from docs/kernel/level-indexed/order.js.
// This test runs the same functions on the same stored openings and compares
// them with records made with the law's own code (fixtures/level-indexed/order,
// see its README.md) and with records that the law stores.
//
//   node tools/level-view-order-test.mjs            all checks
//   node tools/level-view-order-test.mjs --quick    without the wide bounded region
//   node tools/level-view-order-test.mjs --stored DIR   also compare the two journal
//       copies with the stored run (the folder that holds Ada.jsonl.gz and Bea.jsonl.gz)
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {settle} from '../docs/kernel/level-indexed/kernel.js';
import {attachExtended, decodeInputs, runExperiment, verifyResult} from '../docs/kernel/level-indexed/experiments.js';
import * as O from '../docs/kernel/level-indexed/order.js';

const root = new URL('..', import.meta.url);
const read = path => fs.readFileSync(new URL(path, root));
const fixture = name => read('fixtures/level-indexed/order/' + name);
const quick = process.argv.includes('--quick');
const storedDir = process.argv.includes('--stored') ? process.argv[process.argv.indexOf('--stored') + 1] : null;
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const plain = value => JSON.parse(JSON.stringify(value));
// The text of a stored journal: one entry per line, keys sorted.
const canon = o => Array.isArray(o) ? '[' + o.map(canon).join(',') + ']' :
  o && typeof o === 'object' ? '{' + Object.keys(o).sort().map(k => JSON.stringify(k) + ':' + canon(o[k])).join(',') + '}' : JSON.stringify(o);
const journalText = entries => entries.map(e => canon(e) + '\n').join('');

let checks = 0;
const equal = (actual, expected, why) => {
  assert.deepStrictEqual(actual, expected, why);
  checks++;
};
const ok = (condition, why) => {
  assert.ok(condition, why);
  checks++;
};
const fails = (action, why) => {
  assert.throws(action, undefined, why);
  checks++;
};

const ref = JSON.parse(fixture('reference.json'));
const data = decodeInputs(read('docs/kernel/level-indexed/inputs.json'));
const readings = JSON.parse(fixture('readings.json'));
const measurements = JSON.parse(fixture('measurements.json'));
const verification = JSON.parse(fixture('verification.json'));
const notes = [];

// ---------------------------------------------------------------------------
// The fixture: copies of stored records are intact, and the law sources behind
// the fixture are the sources behind the stored openings.
// ---------------------------------------------------------------------------
for (const [name, digest] of Object.entries(ref.copies)) equal(sha(fixture(name)), digest, 'copy ' + name);
for (const [name, digest] of Object.entries(data.sources)) equal(ref.sources[name], digest, 'law source ' + name);
equal(ref.law, data.law);
if (storedDir) {
  for (const name of ['Ada', 'Bea']) {
    equal(sha(fs.readFileSync(storedDir + '/' + name + '.jsonl.gz')), ref.copies['L202-R50-' + name + '.jsonl.gz'], 'stored ' + name);
  }
  notes.push('journal copies equal the stored run');
}

// ---------------------------------------------------------------------------
// The clock.
// ---------------------------------------------------------------------------
ref.dial.forEach((row, credit) => equal(O.dial(credit), row));
ref.bright.forEach((row, credit) => equal([0, 1, 2].map(k => Number(O.bright(0, credit, 1, k))), row));
// The law's structural check: one credit read with orientation 1, 2 and 0.
equal([1, 2, 0].map(orientation => O.dial(1, orientation).sector), [1, 2, 0]);
equal([1, 2, 0].map(orientation => O.dial(1, orientation).sector), ref.sectors);
ref.orientations.forEach(row => equal(O.dial(row.credit, row.orientation), row.dial));
for (let credit = 0; credit < 400; credit++) {
  assert.deepStrictEqual(O.dial(credit), {credit, laps: Math.floor(credit / 3), sector: credit % 3});
}
checks++;

// ---------------------------------------------------------------------------
// The order utilities on small hand-made cases: each check can fail.
// ---------------------------------------------------------------------------
{
  // Two chains of three, one contact from (0,2) to (1,2).
  const order = O.chainOrder([3, 3], [[0, 2, 1, 2]]);
  ok(order.acyclic);
  equal([order.events, order.pairs, order.related, order.unrelated, order.longest], [6, 15, 10, 5, 4]);
  ok(order.before(order.id(0, 1), order.id(1, 3)) && !order.before(order.id(1, 1), order.id(0, 3)));
  for (const policy of ['fifo', 'lifo', 'shuffle']) ok(O.isLinearExtension(order, O.linearExtension(order, policy, 7)));
  const wrong = Array.from(O.linearExtension(order));
  const i = wrong.indexOf(order.id(0, 2)), j = wrong.indexOf(order.id(1, 2));
  [wrong[i], wrong[j]] = [wrong[j], wrong[i]];
  ok(!O.isLinearExtension(order, wrong), 'a payment after its receipt is no linear extension');
  // A loop: (0,2) before (1,1) and (1,2) before (0,1).
  const loop = O.chainOrder([2, 2], [[0, 2, 1, 1], [1, 2, 0, 1]]);
  ok(!loop.acyclic && loop.cycle.length === 2 && loop.stuck === 4);
  fails(() => O.linearExtension(loop));
}

// ---------------------------------------------------------------------------
// The three stored openings.
// ---------------------------------------------------------------------------
const lawEntry = (e, view) => [e.version, e.kind, e.credit, e.stock, e.hand, e.labels, e.packet, e.sender, e.receiver, e.side, e.ordinal,
  e.gateway, e.door, view.latest(e.register, e.credit)];
const playerEntry = e => [e.version, e.kind, e.tick, e.balance, e.hand, e.labels, e.packet ?? null, e.from, e.to, e.side ?? null,
  e.ordinal ?? null, e.gateway ?? null, e.door ?? null, e.latest ?? 0];
const rows5 = packed => Array.from({length: packed.length / 5}, (_, i) => Array.from(packed.subarray(5 * i, 5 * i + 5)));
const pageOf = (view, h, k) => {
  const word = view.result.page[10 * h + k];
  return word ? [Number(word & 0xffffffffn) - 1, Number(word >> 32n)] : null;
};
const poolCounts = ['entries', 'debits', 'credits', 'matched', 'toCollector', 'toOutside', 'fromOutside', 'beyond'];
const orderCounts = ['pairs', 'related', 'unrelated', 'longest'];
const kept = {};
let journalEntries = 0, journalFields = 0;

for (const [key, R] of Object.entries(ref.screens)) {
  const plan = O.plans[key], a = data.openings[key];
  equal([a.level, a.placement, a.seed, a.stock, a.names.length, a.bea], [R.level, R.placement, R.seed, R.stock, R.homes, R.bea]);
  equal(plan.pairIndex, R.pairIndex);
  const x = settle(a, {pairIndex: plan.pairIndex});
  verifyResult(a, x, a.reference.ordinary);
  const xr = settle(a, {pairIndex: plan.pairIndex, reverse: true});
  if (key === 'deadline') verifyResult(a, xr, a.reference.control);
  checks++;
  const view = O.books(a, x), viewR = O.books(a, xr);

  // Both arms against the law's own run: totals, every native field, journals.
  for (const [arm, v] of [['ordinary', view], ['reversed', viewR]]) {
    const A = R.arms[arm], r = v.result;
    equal([r.payments, r.stock[v.sink], Number(r.credit[0]), Number(r.credit[v.bea])], [A.payments, A.absorbed, ...A.credits]);
    equal(O.historyDigest(v), A.historyDigest, key + ' ' + arm + ' history');
    equal(Array.from(r.ack, Number), A.ack);
    equal(Array.from({length: 10}, (_, k) => pageOf(v, 0, k)), A.adaPage);
    equal(Array.from({length: 10}, (_, k) => pageOf(v, v.bea, k)), A.beaPage);
    for (const [h, stored] of Object.entries(A.journals)) {
      const mine = v.lawJournal(Number(h));
      assert.equal(mine.length - 1, stored.entries);
      assert.equal(sha(journalText(mine)), stored.sha256, key + ' ' + arm + ' journal of register ' + h);
      checks++;
    }
    const s = O.screenReport(v);
    ok(s.ok && s.acyclic && !s.faults.length && !s.unmatched, key + ' ' + arm + ' whole screen');
    equal([s.homes, s.books, s.payments, s.receipts, s.matched, s.toCollector, s.entries],
      [R.homes, R.registers, A.payments, A.receipts, A.receipts, A.absorbed, A.payments + A.receipts]);
    equal([s.ada.credit, s.bea.credit, s.ada.role, s.bea.role, s.bea.register], [...A.credits, 'Ada', 'Bea', R.bea]);
    // Two registers per home: the registers without a book belong to collector homes.
    equal(s.collectors, 2 * R.homes - R.registers);
  }

  // The expansion equals the player's own journal of Ada and Bea.
  const run = runExperiment(data, key, 'ordinary');
  for (const [i, h] of [0, a.bea].entries()) {
    const mine = view.book(h), theirs = run.books[i];
    equal(mine.length, theirs.length);
    for (let j = 0; j < mine.length; j++) assert.deepStrictEqual(lawEntry(mine[j], view), playerEntry(theirs[j]), key + ' entry ' + j);
    checks++;
  }

  // The order-of-work control: the receiving priority reversed at every book.
  const control = O.priorityControl(view, viewR, plan.pairIndex);
  equal(control.equal, {...R.priority.equal, payments: true});
  equal([control.doors, control.changedBooks, control.changedEntries, control.entries, control.differingDoors],
    [R.priority.doors, R.priority.changedBooks, R.priority.changedEntries, R.priority.entries, 0]);
  equal(control.readings.map(r => r.acks.map(v => v ?? 0)), [R.arms.ordinary.ack, R.arms.reversed.ack]);
  equal(control.readings.map(r => [r.adaPage && [r.adaPage.writer, r.adaPage.credit], r.beaPage && [r.beaPage.writer, r.beaPage.credit]]),
    ['ordinary', 'reversed'].map(arm => [R.arms[arm].adaPage[plan.pairIndex], R.arms[arm].beaPage[plan.pairIndex]]));
  const firsts = key === 'deadline' ? [readings.ordinary, readings.reversed] : [R.ack, R.ackReversed];
  equal(control.readings.map(r => [...r.firstHeld, r.ack]), firsts.map(f => [f.adaFirst.at, f.beaFirst.at, f.acknowledgement.adaReceiptCredit]));
  ok(control.changedBooks > 0 && control.changedEntries > 0, 'the control moves the books');
  for (const r of control.readings) {
    for (const held of [r.adaPage, r.beaPage]) {
      if (held) equal([held.name.register, held.name.home, held.name.lane, held.name.name], [held.writer, held.writer >> 1, held.writer & 1, a.names[held.writer >> 1]]);
    }
  }

  // The lanes and the pooled order of the drawn entries.
  const lanes = O.defaultLanes(view), poolSet = new Set(lanes);
  equal(lanes, R.lanes);
  const report = O.laneReport(view, lanes, plan.nominal);
  equal(report.limits, R.pooled.limits);
  equal(poolCounts.map(f => report[f]), poolCounts.map(f => R.pooled[f]));
  equal(orderCounts.map(f => report[f]), orderCounts.map(f => R.pooled[f]));
  equal(report.completeRelated, R.pooled.completeRelated);
  equal(report.completeUnrelated, R.pooled.pairs - R.pooled.completeRelated);
  ok(report.completeRelated >= report.related, 'more books fix no fewer pairs');
  equal(report.links.length / 4, R.pooled.matched);
  equal(report.lanes.map(l => [l.register, l.limit, l.words.length, l.credit.length]), lanes.map((h, i) => [h, R.pooled.limits[i], R.pooled.limits[i], R.pooled.limits[i] + 1]));
  const pool = O.poolOrder(view, lanes, report.limits), L = lanes.length;
  for (const policy of ['fifo', 'lifo', 'shuffle']) {
    for (const seed of [1, 2, 3]) ok(O.isLinearExtension(pool.order, O.linearExtension(pool.order, policy, seed)));
  }
  // The longest chain is a chain: each of its entries precedes the next.
  equal(report.chain.length / 2, report.longest);
  for (let i = 2; i < report.chain.length; i += 2) {
    assert.ok(pool.order.before(pool.order.id(report.chain[i - 2], report.chain[i - 1]), pool.order.id(report.chain[i], report.chain[i + 1])));
  }
  checks++;
  // The past of an entry: all books (the law's reader) and the shown books.
  for (const sample of R.pasts) {
    const whole = O.pastOf(view, sample.event), shown = O.pastOf(view, sample.event, poolSet);
    equal([whole.books, whole.entries, sha(JSON.stringify([...whole.last].sort((p, q) => p[0] - q[0])))], [sample.books, sample.entries, sample.sha256]);
    equal(lanes.map(r => shown.last.get(r) ?? 0), sample.pooled);
    const e = pool.order.id(lanes.indexOf(sample.event[0]), sample.event[1]);
    equal(Array.from(report.front.subarray(e * L, (e + 1) * L)), sample.pooled);
    const facts = O.entryReport(view, lanes, ...sample.event);
    equal([facts.pooled.last, facts.pooled.entries, facts.complete.books, facts.complete.entries],
      [sample.pooled, sample.pooled.reduce((p, q) => p + q, 0) - 1, sample.books, sample.entries]);
    // The far end of the entry is the entry of the other book that states the same contact.
    const own = view.lawJournal(sample.event[0])[sample.event[1]];
    if (facts.other) {
      const far = view.lawJournal(facts.other.register)[facts.other.version];
      equal([far.contact, far.kind, far.clock.credit, far.packetLabels], [own.contact, own.kind === 'debit' ? 'credit' : 'debit', facts.other.credit, own.packetLabels]);
    } else equal([own.kind, own.peer], ['debit', null], 'only a payment to the collector has no far end');
    equal([facts.kind, facts.credit, facts.dial, facts.packet], [own.kind, own.clock.credit, own.clock, own.packetLabels]);
  }
  for (const [p, q, shown, whole] of R.relations) {
    equal([O.related(view, p, q, poolSet), O.related(view, p, q)], [shown, whole]);
    const ep = pool.order.id(lanes.indexOf(p[0]), p[1]), eq = pool.order.id(lanes.indexOf(q[0]), q[1]);
    equal(pool.order.before(ep, eq) ? 'before' : pool.order.before(eq, ep) ? 'after' : 'unrelated', shown);
  }

  // One book alone against more books.
  const book = O.bookReport(view, 0, report.limits[lanes.indexOf(0)]);
  const bookCounts = ['entries', 'credits', 'debits', 'toCollector', 'named', 'total', 'pairs', 'alone', 'neighbours', 'complete', 'unrelated'];
  equal(bookCounts.map(f => book[f]), bookCounts.map(f => R.oneBook[f]));
  equal(book.links.map(l => ({register: l.register, sent: l.sent, received: l.received})), R.oneBook.links);
  equal(sha(JSON.stringify(O.oneBook(view, 0, book.entries).namedEntries.map(n => [n.own, n.kind, n.register, n.version]))), R.oneBook.namedSHA256);
  equal([book.books, book.rows.length, book.owner.role], [R.registers, R.oneBook.entries, 'Ada']);
  equal(book.pool, 1 + new Set(R.oneBook.links.map(l => l.register).filter(r => r !== null)).size, 'Ada and her neighbours');
  ok(book.alone <= book.neighbours && book.neighbours <= book.complete && book.complete <= book.pairs);
  // Each row of the book is the law's own journal entry.
  const adaJournal = view.lawJournal(0);
  for (const [version, credit, door, sender, side, ordinal, receiver, count, packet] of book.rows) {
    const e = adaJournal[version];
    assert.deepStrictEqual([e.kind, e.gateway, e.contact, e.clock.credit, e.packetLabels, e.peer],
      [credit ? 'credit' : 'debit', O.gateways[door], [view.address(sender), side, ordinal], count, packet,
        credit ? view.address(sender) : receiver < 0 ? null : view.address(receiver)]);
  }
  checks++;

  // Clocks: the dial of Ada, and the two clocks compared through shared events.
  const clocks = O.clockReport(view, 0, a.bea);
  for (const direction of ['forward', 'backward']) {
    const rows = rows5(clocks[direction]), C = R.clocks[direction];
    equal([rows.length, sha(JSON.stringify(rows)), rows.slice(0, 12), rows[rows.length - 1]], [C.count, C.sha256, C.head, C.last]);
  }
  equal({entries: clocks.entries, ...clocks.dial}, R.clocks.ada);
  equal(clocks.payments, R.clocks.ada.entries - R.clocks.ada.credit);
  const other = O.clockReport(view, a.bea, 0);
  equal({entries: other.entries, ...other.dial}, R.clocks.bea);
  equal([rows5(other.forward), rows5(other.backward)], [rows5(clocks.backward), rows5(clocks.forward)]);
  ok(!O.clockReport(view, 0, lanes[lanes.length - 1]).neighbours, 'Ada and a neighbour of Bea share no contact');
  // A debit turns no hand: the dial moves at receipts only.
  {
    const words = view.words(0);
    for (let v = 1; v < clocks.series.length; v++) assert.equal(clocks.series[v] - clocks.series[v - 1], (words[v - 1] & 7) >= 3 ? 1 : 0);
    checks++;
  }
  for (const [name, stored] of Object.entries(R.clockPairs ?? {})) {
    const [p, q] = name.split('-').map(Number), c = O.clockReport(view, p, q);
    equal([rows5(c.forward), rows5(c.backward)], [stored.forward, stored.backward]);
  }

  // Intervals on pooled books: the law's reader.
  for (const row of R.intervals) {
    const [mine, counts] = view.measure(row.root, 3, row.laps);
    equal({root: row.root, ownReceipts: counts.get(row.root) ?? 0, ...mine}, row);
  }
  const interval = O.intervalReport(view, 0);
  equal(interval.rows.map(r => [r.laps, r.startCredit, r.endCredit, r.receipts, r.homes, r.registers, r.own]),
    R.intervals.filter(r => r.root === 0 && [1, 8].includes(r.laps)).map(r => [r.laps, r.startCredit, r.endCredit, r.receipts, r.homes, r.registers, r.ownReceipts]));

  // The first report and its acknowledgement, rebuilt from compact books.
  const pair = O.pairReport(view, plan.pairIndex);
  const stored = key === 'deadline' ? {...readings.ordinary, throughAdaCredit: 82, pairMask: 3} : R.ack;
  equal([pair.pair, pair.mask, pair.cut], [R.pair, stored.pairMask, stored.throughAdaCredit]);
  equal(plain({adaFirst: pair.reading.adaFirst, beaFirst: pair.reading.beaFirst, acknowledgement: pair.reading.acknowledgement}),
    {adaFirst: stored.adaFirst, beaFirst: stored.beaFirst, acknowledgement: stored.acknowledgement});
  equal(pair.cuts, [pair.table.ack - 1, pair.table.ack].map(c => ({credit: c, ...stored.cut[c]})));
  equal([pair.cuts[0].ack, pair.cuts[1].ack], [false, true], 'the acknowledgement is absent one credit earlier');
  equal([pair.books, pair.words], [stored.cut[stored.throughAdaCredit].homes, stored.cut[stored.throughAdaCredit].words]);
  equal(pair.marks.map(m => [m.role, m.register, m.version]), R.marks);
  // The reader's result is the kernel's own table.
  equal([pair.table.ack, pair.table.adaPage.writer.register, pair.table.adaPage.credit],
    [pair.reading.acknowledgement.adaReceiptCredit, ...pair.reading.adaFirst.writer]);
  equal([pair.table.beaPage.writer.register, pair.table.beaPage.credit], pair.reading.beaFirst.writer);
  equal(Array.from(x.firstHeld), [pair.reading.adaFirst.at, pair.reading.beaFirst.at]);
  const text = JSON.stringify(O.capture(view, pair.cut));
  if (key === 'deadline') equal(text, zlib.gunzipSync(fixture('ordinary.json.gz')).toString(), 'capture equals the stored record');
  else equal(sha(text), stored.captureSHA256, 'capture equals the law\'s capture');
  if (key !== 'deadline') {
    const [, reader] = O.measureAck(JSON.parse(text), '', stored.pairMask);
    equal([sha(JSON.stringify(reader.endpoints)), sha(JSON.stringify(reader.direct))], [stored.endpointsSHA256, stored.directSHA256]);
    const reversed = O.pairReport(viewR, plan.pairIndex), S = R.ackReversed;
    equal(plain([reversed.reading.adaFirst, reversed.reading.beaFirst, reversed.reading.acknowledgement, reversed.cut]),
      [S.adaFirst, S.beaFirst, S.acknowledgement, S.throughAdaCredit]);
    equal(sha(JSON.stringify(O.capture(viewR, reversed.cut))), S.captureSHA256);
  }
  // Every admissible order of reading gives the same reading.
  const steps = new Set();
  for (const seed of ['fifo', 'lifo', 1, 2, 3, 4, 5, 6, 7, 8]) {
    const again = O.pairShuffle(pair, seed);
    ok(again.same, key + ' order ' + seed);
    equal([again.adaFirst, again.beaFirst, again.ack, again.steps], [stored.adaFirst.at, stored.beaFirst.at, stored.acknowledgement.adaReceiptCredit, pair.words]);
    steps.add(again.ackStep);
  }
  ok(steps.size > 1, 'the orders of reading differ');
  ok(!O.sameReading({...pair.reading, acknowledgement: {...pair.reading.acknowledgement, adaReceiptCredit: 0}}, pair.reading));

  // The tamper control on the shown books.
  const tamper = O.tamperControl(view, lanes, 0), T = R.tamper;
  equal([tamper.reply.entries.map(e => e.version), tamper.arrival.entries.map(e => e.version), tamper.key.entries[0].version],
    [T.reply.versions, T.arrival.versions, T.key.version]);
  ok(tamper.intact.ok && tamper.intact.acyclic && !tamper.intact.faults.length);
  // The control reads whole books. On the smallest screen that is the drawn part.
  equal(tamper.intact.matched, O.poolOrder(view, lanes).matched);
  if (key === 'neighbours') equal(tamper.intact.matched, R.pooled.matched);
  equal([T.intact.loopInLanes, T.reply.loopInLanes, T.arrival.loopInLanes], [false, true, false]);
  ok(!tamper.reply.ok && !tamper.reply.acyclic && tamper.reply.cycle.length >= 2, 'the swapped reply makes a loop');
  ok(!tamper.key.ok && tamper.key.faults.some(f => f.check === 'count') &&
    tamper.key.faults.some(f => f.check === 'duplicate' || f.check === 'no payment'), 'the raised ordinal is found by the count');
  ok(tamper.arrival.ok && tamper.arrival.acyclic && !tamper.arrival.faults.length, 'two receipts of one visit swap freely');
  {
    const stated = tamper.key.faults.find(f => f.check === 'count'), ordinal = view.lawJournal(0)[T.key.version].contact[2];
    equal([stated.version, stated.stated, stated.counted], [T.key.version, ordinal + 1, ordinal]);
  }
  // The flat map: every home with a book that a path across shared sides
  // reaches within the drawn depth, found here from the contact map alone.
  {
    const depth = view.registers().length <= 64 ? Infinity : 4, map = O.screenMap(view, 0, depth);
    const sink = a.hand.length - 1, ring = new Map([[0, 0]]), queue = [0];
    const across = t => [0, 1].flatMap(lane => view.working[2 * t + lane] ? [0, 1, 2].map(k => a.near[3 * (2 * t + lane) + k]) : [])
      .filter(v => v !== sink).map(v => v >> 1);
    for (let q = 0; q < queue.length; q++) {
      const t = queue[q];
      if (ring.get(t) >= depth) continue;
      for (const u of across(t)) if (!ring.has(u)) {
        ring.set(u, ring.get(t) + 1);
        queue.push(u);
      }
    }
    equal(map.homes.map(m => m.home).sort((p, q) => p - q), [...ring.keys()].sort((p, q) => p - q));
    equal(map.homes.map(m => m.ring), map.homes.map(m => ring.get(m.home)));
    if (depth === Infinity) equal(map.homes.length, R.homes - (2 * R.homes - R.registers) / 2, 'every home with books');
  }
  if (key === 'neighbours') {
    const all = view.registers(), whole = O.tamperControl(view, all, 0);
    equal([whole.intact.ok, whole.intact.matched, whole.reply.acyclic, whole.arrival.ok, whole.key.ok], [true, T.intact.matched, false, true, false]);
    equal([T.intact.lawAgreements, T.reply.lawAgreements, T.arrival.lawAgreements, T.key.lawAgreements], ['pass', 'pass', 'pass', 'AssertionError']);
    equal([T.intact.loop, T.reply.loop, T.arrival.loop], [false, true, false]);
    const plan0 = O.tamperPlan(view, 0);
    ok(!O.checkScreen(O.swapped(view, 0, ...plan0.reply)).ok && O.checkScreen(O.swapped(view, 0, ...plan0.arrival)).ok);
    // The order over all books of the screen, and a few other pools.
    const everyone = O.poolOrder(view, all);
    equal([...poolCounts.map(f => everyone[f]), ...orderCounts.map(f => everyone.order[f])], [...poolCounts, ...orderCounts].map(f => R.whole[f]));
    equal(everyone.matched, R.agreedContacts);
    equal(R.agreedContacts, verification.structural.agreedLevel0Contacts, 'the stored total of the law (another placement of the labels)');
    for (const P of R.pools) {
      const some = O.poolOrder(view, P.registers);
      equal([...poolCounts.map(f => some[f]), ...orderCounts.map(f => some.order[f])], [...poolCounts, ...orderCounts].map(f => P[f]));
    }
  }
  kept[key] = {a, view, viewR, pair};
}

// ---------------------------------------------------------------------------
// The stored journals of the bounded run: every entry, field by field.
// ---------------------------------------------------------------------------
{
  const {view, a} = kept.receipt;
  for (const [name, h] of [['Ada', 0], ['Bea', a.bea]]) {
    const bytes = zlib.gunzipSync(fixture('L202-R50-' + name + '.jsonl.gz')), lines = bytes.toString().trimEnd().split('\n');
    const mine = view.lawJournal(h);
    equal(mine.length, lines.length);
    lines.forEach((line, i) => {
      const want = JSON.parse(line);
      assert.deepStrictEqual(mine[i], want, name + ' entry ' + i);
      journalFields += Object.keys(want).length;
    });
    journalEntries += lines.length;
    equal(sha(journalText(mine)), sha(bytes), name + ' journal text');
    equal(sha(bytes), ref.storedJournalText[name]);
  }
  checks++;
}

// ---------------------------------------------------------------------------
// The stored acknowledgement record on the sphere of size 4.
// ---------------------------------------------------------------------------
{
  const {view, viewR, pair} = kept.deadline;
  const gz = name => fixture(name + '.json.gz'), raw = name => JSON.parse(zlib.gunzipSync(gz(name)));
  const digests = {ordinary: sha(gz('ordinary')), reversed: sha(gz('reversed')), writer: sha(gz('writer'))};
  const mine = O.ackReadings(raw('ordinary'), raw('reversed'), digests, raw('writer'));
  equal(JSON.stringify(mine, null, 2) + '\n', fixture('readings.json').toString(), 'readings.json, byte for byte');
  equal(JSON.stringify(O.capture(viewR, 82)), zlib.gunzipSync(gz('reversed')).toString(), 'reversed capture equals the stored record');
  // The same reading in the page's own report, and in the law's stored verification record.
  const reversed = O.pairReport(viewR, 0);
  const mineHere = [pair.reading.adaFirst.at, pair.reading.beaFirst.at, pair.table.ack, reversed.reading.adaFirst.at, reversed.reading.beaFirst.at, reversed.table.ack];
  equal(mineHere, [readings.ordinary.adaFirst.at, readings.ordinary.beaFirst.at, readings.ordinary.acknowledgement.adaReceiptCredit,
    readings.reversed.adaFirst.at, readings.reversed.beaFirst.at, readings.reversed.acknowledgement.adaReceiptCredit]);
  equal(mineHere, [76, 78, 79, 78, 76, 81], 'credit 79 against 81');
  // The stored references of the opening: the acknowledgement of all ten pairs in both runs.
  const {a} = kept.deadline;
  equal([Array.from(view.result.ack, Number), Array.from(viewR.result.ack, Number)], [a.reference.ordinary.ack, a.reference.control.ack]);
  equal([a.reference.ordinary.ack[0], a.reference.control.ack[0]], [79, 81]);
  const first = verification.settlement.ordinary.find(r => r.level === 4 && !r.muted);
  equal([O.historyDigest(view), view.result.payments, pair.table.ack, [pair.writers.acknowledged.name, pair.writers.acknowledged.lane], pair.writers.acknowledged.credit],
    [first.digest, first.payments, first.first.AdaAcknowledgementCredit, first.first.writer, first.first.writerCredit]);
  const back = verification.settlement.reversedPriority;
  equal([reversed.table.ack, [reversed.writers.acknowledged.name, reversed.writers.acknowledged.lane], reversed.writers.acknowledged.credit],
    [back.AdaAcknowledgementCredit, back.writer, back.writerCredit]);
}

// ---------------------------------------------------------------------------
// The stored interval record on the bounded region, and the pair of sources
// 0 and 1 of the stored verification record.
// ---------------------------------------------------------------------------
{
  const {view, viewR, a} = kept.receipt;
  equal([a.level, a.stock, a.placement, a.seed, data.law], [measurements.level, measurements.stock, measurements.placement, measurements.seed, measurements.law]);
  const analyze = v => ({historyDigest: O.historyDigest(v), Ada: O.intervalReader(v, 0), Bea: O.intervalReader(v, v.bea)});
  const narrow = analyze(view), reversed = analyze(viewR);
  equal(plain(narrow), measurements.runs['50'], 'intervals on the bounded region');
  equal(plain(reversed), measurements.reversed50, 'intervals with the receiving priority reversed');
  equal(O.intervalDifferences(narrow, reversed), measurements.priorityDifferences);
  // One resident unit and a single release: the interval is the joined path.
  const options = {stock: 1, grant: 1}, single = O.books(a, settle(a, options), options);
  const track = runExperiment(data, 'flight', 'single').track, positions = new Map();
  track.forEach((step, j) => {
    if (step.to === 0) positions.set(step.recipientCredit, j);
  });
  const rows = [1, 2].map(laps => {
    const [row] = single.measure(0, 3, laps), left = positions.get(3), right = positions.get(3 + 3 * laps);
    const between = track.slice(left + 1, right);
    equal([between.length, new Set(between.map(step => step.to >> 1)).size], [row.receipts, row.homes]);
    return {...row, pathEndpointOrdinals: [left + 1, right + 1]};
  });
  equal(plain({historyDigest: O.historyDigest(single), Ada: rows}), measurements.singleReleaseStockOne);
  const pair = O.pairReport(view, 0), stored = verification.settlement.ordinary.find(r => r.level === 202 && !r.muted);
  equal([O.historyDigest(view), view.result.payments, pair.table.ack, pair.reading.acknowledgement.adaReceiptCredit,
    [pair.writers.acknowledged.name, pair.writers.acknowledged.lane], pair.writers.acknowledged.credit],
    [stored.digest, stored.payments, stored.first.AdaAcknowledgementCredit, stored.first.AdaAcknowledgementCredit, stored.first.writer, stored.first.writerCredit]);
  if (quick) notes.push('wide bounded region skipped');
  else {
    attachExtended(data, read('docs/kernel/level-indexed/extended.json'));
    const wide = analyze(O.books(data.openings.wide, settle(data.openings.wide, {})));
    equal(plain(wide), measurements.runs['150'], 'intervals on the wide bounded region');
    equal(O.intervalDifferences(narrow, wide), measurements.extensionDifferences);
    const last = row => row.trials.find(t => t.startCredit === 3 && t.laps === 64);
    equal([last(narrow.Ada).homes, last(wide.Ada).homes, last(narrow.Ada).receipts, last(wide.Ada).receipts], [3212, 5198, 528965, 630536]);
    notes.push('stored interval record reproduced on both bounded regions');
  }
}

console.log('level-view-order: ' + checks + ' checks passed; ' + journalEntries + ' stored journal entries compared in ' +
  journalFields + ' fields' + (notes.length ? '; ' + notes.join('; ') : ''));
