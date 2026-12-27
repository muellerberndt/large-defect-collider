import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decodeHands, simulateHands} from '../docs/kernel/level-indexed/hands.js';
import {settle} from '../docs/kernel/level-indexed/kernel.js';

const raw = readFileSync(new URL('../docs/kernel/level-indexed/hands.json', import.meta.url));
const data = decodeHands(raw);
raw[70] ^= 1;
assert.throws(() => decodeHands(raw), /changed/);
assert.throws(() => simulateHands(data, '202', 'joint'), /level/);
assert.throws(() => simulateHands(data, 4, '__proto__'), /preparation/);

for (const level of [202, 4]) {
  const a = data.openings[level];
  const donors = level === 202 ? [48, 34] : [1052, 2054];
  const pair = level === 202 ? 6 : 3;
  assert.deepEqual(a.donors, donors);
  assert.deepEqual(a.labels.map(i => a.sources[i]), donors);
  const before = a.hand.slice();
  const arms = {
    joint: donors, first: donors.slice(0, 1), second: donors.slice(1), blank: [],
    three: [0, 0, 0], spread: a.near.slice(0, 3),
  };
  const runs = {};
  for (const [arm, expected] of Object.entries(arms)) {
    // simulateHands checks the payment total, final clocks, ten acknowledgements
    // and all 14 array digests against a fresh native solver run in the exporter.
    const {opening, x, grants} = simulateHands(data, level, arm);
    assert.equal(opening, a);
    assert.deepEqual(grants, expected);
    assert.deepEqual(a.hand, before);
    assert.equal(x.stock.at(-1), expected.length);
    assert.equal(x.tape.length, 2*x.payments - expected.length);
    assert.equal(x.start.at(-1), x.tape.length);
    runs[arm] = x;
  }
  const {joint, first, second, blank, three, spread} = runs;
  assert.equal(blank.payments, 0);
  assert.deepEqual(blank.deliveredToBea, []);
  assert.deepEqual(Array.from(blank.hand), before);
  assert.deepEqual(joint.firstHeld, [2, 1]);
  assert.equal(joint.ack[pair], 3n);
  assert.deepEqual(joint.deliveredToBea[0], [1, 1, 2]);
  const masks = a.labels.map(i => 1 << i);
  const firstPacket = x => x.tape[x.start[a.bea]] >> 3;
  assert.equal(firstPacket(joint), masks[0] | masks[1]);
  for (const [i, x] of [first, second].entries()) {
    assert.deepEqual(x.deliveredToBea[0], [1, 1, 1]);
    assert.equal(firstPacket(x), masks[i]);
  }
  // The same final hands can hide a full extra turn at Ada.
  assert.deepEqual(three.hand, spread.hand);
  assert.equal(three.payments, spread.payments + 3);
  assert.deepEqual(three.deliveredToBea[0], [1, 1, 0]);
  assert.deepEqual(spread.deliveredToBea[0], [1, 1, 3]);

  for (const grants of [null, {}, '0', [-1], [1.5], ['0'], [null], [NaN], [a.inactive[0]],
                        [a.hand.length-1], [a.hand.length], [0,,0], Array(1_000_000_001)]) {
    assert.throws(() => settle(a, {grants}), /opening grant/);
  }
  const expected = a.reference.blank.hashes.tape;
  a.reference.blank.hashes.tape = '0'.repeat(64);
  assert.throws(() => simulateHands(data, level, 'blank'), /Native comparison failed for tape/);
  a.reference.blank.hashes.tape = expected;
}
console.log('Verified 12 native results, two labelled encounters, hand ambiguity and rejected inputs.');
