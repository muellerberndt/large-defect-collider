// Check that every tagged catalog entry actually opens the released measurement, and
// that the local ticket clocks and book entries agree on paths and purchase ledgers.
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {entryHref, openwaveCases, viewNamed} from '../docs/player/registry.js';

const ledgerSizes = new Map([['joint-bill', 9], ['signal-balance', 28], ['blind-switch', 17], ['two-rates', 10], ['pulse-gate', 10]]);

function checkLedger({id, payments}) {
  assert.equal(payments.length, ledgerSizes.get(id), id + ' ledger size');
  const books = new Map(), doors = new Map(), neighbours = new Map();
  const edges = Array.from({length: payments.length * 2}, () => []);
  const pending = edges.map(() => 0);
  function precedes(a, b) {
    edges[a].push(b);
    pending[b]++;
  }
  function endpoint(site, entry, credit, event) {
    if (!books.has(site)) books.set(site, []);
    books.get(site).push({entry, credit, event});
  }
  for (const [i, t] of payments.entries()) {
    assert(t.from >= 0 && t.to >= 0 && t.from !== t.to);
    assert(Number.isInteger(t.door) && t.door >= 0 && t.door < 3);
    assert(Number.isInteger(t.ordinal) && t.ordinal > 0);
    assert(t.receiveEntry != null, id + ' needs both endpoints');
    const door = [t.from, t.door].join('/'), pair = [t.from, t.to].join('/');
    if (!doors.has(door)) doors.set(door, t.to);
    if (!neighbours.has(pair)) neighbours.set(pair, t.door);
    assert.equal(doors.get(door), t.to, id + ' changed door destination');
    assert.equal(neighbours.get(pair), t.door, id + ' changed outgoing door');
    endpoint(t.from, t.sendEntry, t.sendCredit, 2 * i);
    endpoint(t.to, t.receiveEntry, t.receiveCredit, 2 * i + 1);
    precedes(2 * i, 2 * i + 1);
  }

  // Display order can group jobs by worker. Only a worker's own book orders
  // its entries. A receipt advances the credit count and an issue leaves it fixed.
  for (const [site, book] of books) {
    const received = new Map();
    let hand, last = {entry: 0, credit: 0};
    for (const e of book.sort((a, b) => a.entry - b.entry)) {
      const gap = e.entry - last.entry, count = e.credit - last.credit;
      const arrival = e.event % 2, t = payments[Math.floor(e.event / 2)];
      const where = id + ' observer ' + site + ' entry ' + e.entry;
      assert(gap > 0, where + ' duplicate or invalid endpoint');
      assert(count >= arrival && count < gap + arrival, where + ' impossible credit increment');
      if (last.entry) precedes(last.event, e.event);
      if (arrival) {
        const prev = received.get(t.from) ?? {ordinal: 0, credit: 0};
        const jump = t.ordinal - prev.ordinal;
        assert(jump > 0 && jump <= e.credit - prev.credit, where + ' incoming ordinal');
        received.set(t.from, {ordinal: t.ordinal, credit: e.credit});
      } else {
        // Each issue advances the sender through its three doors, even if
        // intervening payments are omitted from this excerpt.
        const issue = e.entry - e.credit;
        assert.equal(t.ordinal, Math.ceil(issue / 3), where + ' outgoing ordinal');
        hand ??= (t.door + 3 - (issue - 1) % 3) % 3;
        assert.equal(t.door, (hand + issue - 1) % 3, where + ' outgoing order');
      }
      last = e;
    }
  }
  // A causal history must respect every local order and every issue → receipt.
  const ready = edges.map((_, i) => i).filter(i => !pending[i]);
  for (const i of ready) {
    for (const j of edges[i]) if (--pending[j] === 0) ready.push(j);
  }
  assert.equal(ready.length, edges.length, id + ' causal cycle');
}

const dir = new URL('../docs/player/data/', import.meta.url);
const catalog = viewNamed('openwave');
const ids = new Set();
let frames = 0, payments = 0;
for (const file of readdirSync(dir).filter(file => /^openwave-.*\.json$/.test(file))) {
  for (const exp of JSON.parse(readFileSync(new URL(file, dir), 'utf8'))) {
    assert(!ids.has(exp.id), exp.id);
    ids.add(exp.id);
    const item = openwaveCases.find(item => item.id === exp.id);
    assert(item, exp.id);
    assert.equal(file, 'openwave-' + item.file + '.json');
    const entry = catalog.entries.find(entry => entry.params.experiment === exp.id);
    assert.deepEqual(entry.rows, exp.rows);
    assert.deepEqual(exp.rows, [...new Set(exp.rows)].sort());
    assert(exp.rows.length && exp.rows.every(row => /^OW-(0[1-9]|[12]\d|3[01])$/.test(row)));
    assert.equal(entryHref(catalog, entry), './?view=openwave&experiment=' + exp.id);
    for (const key of ['title', 'preparation', 'scope']) assert(exp[key]?.trim(), exp.id + ' ' + key);
    const sources = new Set([exp.source, ...exp.frames.map(frame => frame.source).filter(Boolean)]);
    for (const source of sources) {
      assert.match(source, /^https:\/\/github\.com\/FloatingPragma\/observer-patch-holography\/(blob|tree)\/[a-f0-9]{40}\//);
    }
    if (['signed-source', 'equal-budget', 'flight-clocks'].includes(exp.id)) {
      const evidenceDirectory = exp.id.replace('-', '_');
      assert(exp.source.endsWith('/experiments/collective_current/' + evidenceDirectory + '/README.md'), exp.id + ' nested evidence link');
    }
    const revisions = [...new Set([...sources].map(source => new URL(source).pathname.split('/')[4].slice(0, 9)))];
    assert.equal(entry.source, 'Candidate evidence · ' + revisions.join(' / '), exp.id + ' revisions on list');
    assert(exp.frames.length > 1, exp.id + ' includes a comparison');
    for (const frame of exp.frames) {
      for (const key of ['label', 'substrate', 'observer', 'clock', 'reading']) assert(frame[key]?.trim());
      assert(frame.values.length);
      for (const {label, value} of frame.values) assert(label.trim() && value.trim());
    }
    frames += exp.frames.length;
    const ledger = ledgerSizes.has(exp.id);
    assert.equal(exp.paymentsLayout, ledger ? 'ledger' : undefined, exp.id + ' payment layout');
    if (ledger) assert(Array.isArray(exp.payments), exp.id + ' missing ledger');
    if (!exp.payments) continue;
    assert(exp.paymentsLabel?.trim());
    for (const [i, ticket] of exp.payments.entries()) {
      for (const key of ['from', 'to', 'sendEntry', 'sendCredit']) assert(Number.isInteger(ticket[key]));
      if (ticket.receiveEntry == null) {
        assert.equal(ticket.receiveCredit, null);
        assert.equal(i, exp.payments.length - 1);
      } else {
        assert(Number.isInteger(ticket.receiveEntry) && Number.isInteger(ticket.receiveCredit));
      }
      if (!ledger && i > 0) {
        const incoming = exp.payments[i - 1];
        assert.equal(ticket.from, incoming.to);
        assert(ticket.sendEntry > incoming.receiveEntry);
        assert(ticket.sendCredit >= incoming.receiveCredit);
      }
    }
    if (ledger) checkLedger(exp);
    payments += exp.payments.length;
  }
}
assert.deepEqual([...ids].sort(), openwaveCases.map(item => item.id).sort());
assert.equal(ids.size, catalog.entries.length);
console.log(ids.size + ' tagged experiments, ' + frames + ' measurement steps and ' + payments + ' matched or terminal payments.');
