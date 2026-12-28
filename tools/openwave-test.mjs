// Check that every tagged catalog entry actually opens the released measurement, and
// that all local ticket clocks and book entries agree wherever consecutive legs meet.
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {entryHref, openwaveCases, viewNamed} from '../docs/player/registry.js';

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
      if (i > 0) {
        const incoming = exp.payments[i - 1];
        assert.equal(ticket.from, incoming.to);
        assert(ticket.sendEntry > incoming.receiveEntry);
        assert(ticket.sendCredit >= incoming.receiveCredit);
      }
    }
    payments += exp.payments.length;
  }
}
assert.deepEqual([...ids].sort(), openwaveCases.map(item => item.id).sort());
assert.equal(ids.size, catalog.entries.length);
console.log(ids.size + ' tagged experiments, ' + frames + ' measurement steps and ' + payments + ' matched or terminal payments.');
