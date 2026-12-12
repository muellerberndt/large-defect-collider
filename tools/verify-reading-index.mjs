#!/usr/bin/env node
// Recompute reverse inferences from counts and opening readings.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { posterior, footprints, entropy, trajectory, sum, fraction } from '../docs/LSS/reading-model.js';
const bytes = (n) =>
  readFileSync(new URL('../docs/LSS/data/observer-readings/' + n + '.json', import.meta.url));
const json = (n) => JSON.parse(bytes(n));
const large = 'c13ed79a95c83f92dfc2f181ffbe23c0950550cdb9551cc4770e94538aed1cac';
const small = '4c394867bb29e6f11a783817708eb7e04e65405d9b2185c72eda04bb01a3bb47';
const close = (a, b) => assert.ok(Math.abs(a - b) < 2e-11, a + ' vs ' + b);
const info = json('information'),
  shapes = json('shapes'),
  d = json('spectrum'),
  motion = json('motion');
for (const x of [info, shapes, d, motion]) assert.equal(x.manifest_sha256 ?? x.native_manifest_sha256, large);
const modes = json('modes'),
  changed = json('changed'),
  sets = json('supports');
for (const x of [modes, changed, sets]) assert.equal(x.manifest_sha256, small);
for (const t of info.comparisons) {
  const marginal = t.counts.map((row) => sum(row));
  assert.equal(sum(marginal), t.n);
  const post = t.y_labels.map((v) => posterior(t, v));
  let residual = 0,
    shift = 0;
  for (const [j, p] of post.entries()) {
    if (!p) {
      assert.equal(t.given_y[j], null);
      continue;
    }
    assert.equal(t.given_y[j].n, p.n);
    close(t.given_y[j].remaining_bits, p.remaining);
    const gain = sum(
      p.counts.map((n, i) => (n ? (n / p.n) * Math.log2((n * t.n) / (p.n * marginal[i])) : 0)),
    );
    close(t.given_y[j].shift_bits, gain);
    residual += (p.remaining * p.n) / t.n;
    shift += (gain * p.n) / t.n;
  }
  close(shift, t.mutual_bits);
  close(residual, t.x_given_y_bits);
  close(entropy(marginal) - residual, shift);
}
assert.deepEqual(
  posterior(
    info.comparisons.find((t) => t.id === 'guard_primary'),
    '0',
  ).counts,
  [119530277, 2006862],
);
assert.deepEqual(shapes.columns, ['u', 'delivery', 'shape', 'edges', 'class_id', 'count']);
const bins = new Set(shapes.cells.map((r) => r[0] + ':' + r[1]));
let n = 0,
  left = 0;
for (const key of bins) {
  const p = footprints(shapes, ...key.split(':'));
  assert.equal(p.n, sum(p.shapes.map((r) => r[1])));
  n += p.n;
  left += p.n * p.remaining;
}
assert.equal(n, 3668264);
assert.equal(bins.size, 30);
close(left / n, shapes.overall.h_class_given_joint);
close(footprints(shapes, 'any', 'any').remaining - left / n, shapes.overall.i_class_joint);
const half = footprints(shapes, '0.5', 'both');
assert.equal(half.n, 154);
assert.equal(half.classes.length, 9);
assert.equal(
  footprints(shapes, '3', 'both').n,
  shapes.cells.filter((r) => r[0] === 3 && r[1] === 'both').reduce((a, r) => a + r[5], 0),
);
assert.equal(createHash('sha256').update(bytes('pairs')).digest('hex'), d.pairs_sha256);
const pairs = json('pairs');
for (const l of [6, 7]) {
  const rows = pairs.filter((r) => r[2] === l),
    q = d.frequencies[l];
  assert.equal(rows.length, q.pairs);
  assert.equal(rows.filter((r) => r[6]).length, q.nonzero);
  assert.equal(rows.filter((r) => r[7].length > 1).length, q.variable);
  for (const [a, b, , m, ka, kb, x, shots, edges] of rows) {
    assert.ok(a < b && [6, 12].includes(ka) && [6, 12].includes(kb));
    assert.equal(sum(edges.map((e) => e[6] * e[7])), x);
    assert.ok(shots.some(([v, k]) => v === x && k === 0));
    assert.ok(shots.some(([v]) => v === 0));
    assert.equal(new Set(shots.map((s) => s[0])).size, shots.length);
    const readings = trajectory(l, x);
    close(readings[1], ((9 - l) * x) / 9);
    close(readings[2], (((18 - l) * (9 - l) - 81) * x) / 81);
    assert.equal(l === 6, m === 0);
  }
}
assert.equal(fraction(-6, 9), '-2/3');
assert.equal(fraction(177, 81), '59/27');
assert.equal(modes.modes.length, 27);
assert.deepEqual(
  modes.modes.filter((m) => !m.excited).map((m) => m.lambda),
  [6, 7],
);
assert.deepEqual(modes.record_fit.held_errors, [0, 0]);
assert.deepEqual(
  Object.values(changed.trials).map((x) => x.frequencies),
  [25, 26, 26, 27],
);
assert.deepEqual(
  sets.supports.map((x) => x.frequencies),
  [0, 1, 1, 2, 25, 26, 26, 27],
);
for (const { longest_with_later_read: w } of Object.values(motion.witnesses)) {
  assert.equal(w.transfers, w.path.length - 1);
  assert.ok(w.later_internal_contact);
}
console.log(
  'Verified',
  info.comparisons.length,
  'reverse tables,',
  n,
  'footprints,',
  pairs.length,
  'pairs, 27 lines and 4 material paths.',
);
