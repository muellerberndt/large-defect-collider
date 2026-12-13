// From the repository root run node docs/LSS/v4-particles-test.mjs.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { checkRecords, report, recordURL, evidence } from './v4-particles-data.js';
import { decodeHistory } from './v4-player-kernel.js';

const data = checkRecords(await decodeHistory(await readFile(recordURL)));
const bad = structuredClone(data);
bad.examples[0].booked[1] += 1;
assert.throws(() => checkRecords(bad), /Unmatched trial/);
assert.throws(() => report(data), /Missing marker/);
Object.assign(data, await evidence());
const result = report(data);
const [low, high] = result.markers.windows;
assert.deepEqual(low.bookings.by_charge, { '-3': 283, 0: 256, 1: 869 });
assert.deepEqual(high.bookings.by_charge, { '-3': 138, 0: 132, 1: 370 });
assert.deepEqual(low.field.counts, { signal: 555, strict_zero: 572 });
assert.deepEqual(high.field.counts, { signal: 263, strict_zero: 272 });
for (const w of [low, high]) {
  for (const [q, ex] of Object.entries(w.bookings.first)) {
    assert.equal(ex.out[1], Number(q));
    assert.equal(ex.out[0] + ex.out[1], 0);
    assert.deepEqual(ex.inverse, ex.primary);
    assert.deepEqual(ex.settled, [Number(q), 0]);
  }
  for (const [name, example] of Object.entries(w.field.first)) {
    const [left, right] = example.faces;
    assert.deepEqual(left[0].offsets, right[0].offsets.slice().reverse());
    const curl = example.faces.map((face) => {
      assert.equal(face.length, 6);
      for (const [j, edge] of face.entries()) {
        assert.equal(edge.offsets[1], face[(j + 1) % 6].offsets[0]);
        assert.equal(edge.primary[0] + edge.primary[1], 0);
      }
      return face.reduce((sum, edge) => sum + edge.primary[0], 0);
    });
    assert.deepEqual(curl, example.circulations);
    const sign = (curl[1] - curl[0]) / 3;
    assert.equal(Boolean(sign), name === 'signal');
    assert.equal(example.predicted_outward[0], sign ? sign + '/3' : '0');
    assert.deepEqual(example.reversed, example.predicted_outward.slice().reverse());
  }
}
assert.equal(result.trials.filter((t) => t.reference).length, 11);
for (const t of result.trials.filter((t) => t.reference)) {
  assert.equal(t.reference.run, 'level202-r7904');
  assert.notEqual(t.reference.source_sha256, t.preparation);
  assert.notDeepEqual(t.reference.rows, t.rows);
}
const contrast = result.contrast;
assert.equal(contrast.neutral.first_common, null);
const lower = (key, n) => contrast.neutral.panels[key][n];
for (const [k, p] of Object.entries(data.panels)) {
  const [full, blank] = lower(k, 8);
  if (p.gate_reference === -1) assert.ok(Math.abs(full - blank) > 0.0245);
  if (['panel_02', 'panel_04'].includes(k)) for (const [x, y] of contrast.neutral.panels[k]) assert.equal(x, y);
}
for (const [q, probs] of Object.entries(contrast.single.occupied_B)) {
  for (const [j, f] of contrast.single.fields.entries()) {
    const g = Math.PI / 4,
      d = ((f - q) ** 2 - f * f) / 216,
      w = Math.hypot(g, d);
    assert.ok(Math.abs(((g * Math.sin(2 * w)) / w) ** 2 - probs[j]) < 1e-12);
  }
}
assert.deepEqual(result.probe.coverage, { negative: 19, neutral: 19, missing_negative: 1 });
assert.deepEqual(result.probe.strict_probability_by_label, [1, 0, 0, 0, 0, 0, 0]);
for (const trial of result.probe.cases) {
  const [a, h, b] = trial.owners;
  if (!trial.auxiliary) {
    assert.equal(b, 1360016499);
    continue;
  }
  assert.equal(trial.auxiliary.offsets[0], b);
  assert.equal(new Set([a, h, b, trial.auxiliary.offsets[1]]).size, 4);
  const arms = result.probe.panels[trial.branch];
  assert.deepEqual(arms.booked.AB, result.trials.find((t) => t.source === a).booked_thirds);
  assert.equal(arms.booked.strict_BX, 0);
  for (const name of ['ordinary', 'withheld', 'returned'])
    assert.deepEqual(arms[name], { AB: [0, 0], strict_BX: 1 });
}
for (const r of result.archiveOnly) assert.ok(!r.passed.includes('Controlled response'));
assert.equal(result.archiveOnly.find((r) => r.id === 'neutrinos').score, 1);
assert.equal(result.archiveOnly.find((r) => r.id === 'photon').score, 1);
assert.equal(result.standings.find((r) => r.id === 'photon').score, 2);
assert.equal(result.trials.length, 39);
assert.equal(result.trials.filter((x) => x.booked_thirds[1] === -3).length, 20);
assert.equal(result.groups.length, 13);
const entries = result.groups.flatMap((g) => g.particles);
assert.equal(entries.length, 30);
assert.equal(new Set(entries.map((p) => p.id)).size, 30);
for (const { panels, source, partner, negative, neutral } of result.trials) {
  assert.deepEqual(new Set([negative, neutral]), new Set([source, partner]));
  for (const id of panels) {
    const row = data.panels[id].stops[data.stops.indexOf(4)];
    assert.ok(row[3] - row[6] > 0.242);
  }
}
for (const { standings, omitted } of [result, ...result.omission]) {
  for (const row of standings) {
    const points =
      Number(
        ['charged-leptons', 'neutrinos', 'photon', 'anti-down-type'].includes(row.id) &&
          omitted !== 'Primary settlement',
      ) +
      Number(['charged-leptons', 'anti-down-type'].includes(row.id) && omitted !== 'Booked charge transfer') +
      Number(row.id === 'photon' && omitted !== 'Field step') +
      Number(['charged-leptons', 'neutrinos'].includes(row.id) && omitted !== 'Occupancy probe');
    assert.equal(row.score, points);
    const higher = new Set(standings.filter((s) => s.score > points).map((s) => s.score));
    assert.equal(row.rank, 1 + higher.size);
    assert.ok(!row.passed.includes('Species'));
  }
}
console.log(
  'Checked the 39 source triples, 78 release comparisons, 30 targets, 13 groups and all omitted-design rankings.',
);
