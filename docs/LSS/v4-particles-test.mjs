// From the repository root run node docs/LSS/v4-particles-test.mjs.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { checkRecords, report, recordURL, evidence } from './v4-particles-data.js';
import { isolated } from './v4-energy.js';
import { decodeHistory } from './v4-player-kernel.js';

const data = checkRecords(await decodeHistory(await readFile(recordURL)));
const bad = structuredClone(data);
bad.examples[0].booked[1] += 1;
assert.throws(() => checkRecords(bad), /Unmatched trial/);
assert.throws(() => report(data), /Missing marker/);
Object.assign(data, await evidence());
const result = report(data);
const [low, high] = result.markers.windows;
const bosons = result.bosons;
const mismatched = structuredClone(data);
mismatched.bosons.pairs[0].source_sha256 = bosons.pairs[1].source_sha256;
assert.throws(() => report(mismatched), /Wrong boson source/);
assert.equal(bosons.inputs['regions.json'], result.regions_sha256);
assert.equal(bosons.inputs['delayed.json'], result.delayed_sha256);
assert.equal(bosons.pairs.length, 39);
assert.equal(bosons.field.length, 2);
assert.equal(bosons.colour.length, 2);
assert.equal(bosons.auxiliary_exchange_gap.toFixed(6), '0.618034');
for (const [i, {auxiliary:a, native:n}] of bosons.pairs.entries()) {
  assert.equal(n.exchange_change_thirds, result.trials[i].booked_thirds[0] ? 3 : -3);
  assert.equal(n.write_thirds, data.panels[data.examples[i].panels[0]].write_AH);
  assert.equal(n.neutral_control_max, 0);
  assert.equal(n.flip.length, 8);
  assert.ok(Math.abs(n.flip[1]-0.997188556048)<1e-11);
  assert.equal(a.marked_line_abs.filter((x) => x > 1e-10).length, 3);
  assert.deepEqual(a.idle_uniform_line_abs, [0,0]);
  assert.equal(a.cut_peak_abs, 0);
  assert.ok(a.largest_trace_change > 0.4);
  assert.ok(a.quarter_line_abs.every((x,k)=>Math.abs(x-a.marked_line_abs[k]) < 1e-10));
}
for (const [i, field] of bosons.field.entries()) {
  for (const [label, f] of Object.entries(field)) {
    const raw = result.delayed.windows[i].first[label];
    assert.deepEqual(f.receiver, raw.receiver.offsets);
    assert.deepEqual(f.source, raw.source.offsets);
    assert.equal(f.write_thirds, raw.source.primary[0]);
    assert.equal(f.receiver_thirds.length, 12);
    assert.equal(f.first_ten_moments.length, 10);
    assert.equal(f.distinct_visible_eigenvalues, label === 'signal' ? 3 : 0);
    if (label === 'signal') assert.deepEqual(f.receiver_thirds.slice(0,3), ['0','1/27','11/81']);
    else {
      assert.ok(f.first_ten_moments.every((x) => x===0));
      assert.ok(f.receiver_thirds.every((x) => x==='0'));
    }
  }
  const c = bosons.colour[i];
  assert.deepEqual(c.pair, result.regions.windows[i].first.lower.contacts[2].offsets);
  assert.deepEqual(c.tests.map((x)=>x.contrast_rank),[0,8,8]);
  const [park,one,two] = c.tests;
  for (let k=0;k<9;k++) {
    assert.deepEqual(park.yes[k],park.yes[0]);
    assert.equal(two.yes[k][k],1);
    assert.ok(one.yes[k].every((x)=>x>=0 && x<=1));
  }
}
for (const id of ['gluon','w-plus','w-minus','z-boson','higgs'])
  assert.equal(result.standings.find((x)=>x.id===id).score, 0);
assert.throws(() => report({...data, regions: null}), /Missing marker/);
const regional = ['charged-antileptons', 'up-type', 'down-type', 'anti-up-type'];
for (const id of regional) {
  const reading = result.standings.find((row) => row.id === id);
  assert.deepEqual(reading.passed, ['Source']);
  assert.equal(reading.rank, 3);
  assert.equal(result.archiveOnly.find((row) => row.id === id).score, 1);
}
assert.equal(result.regions.markers_sha256, result.marker_sha256);
assert.equal(result.regions.manifest_sha256, result.manifest);
assert.equal(result.regions.windows.length, 2);
for (const [i, w] of result.regions.windows.entries()) {
  assert.deepEqual(w.input_sha256, result.markers.windows[i].input_sha256);
  for (const key of ['observed', 'rotated']) {
    const p = w[key];
    const count = (predicate) => p.patterns.reduce((n, row) => n + (predicate(row.charges) ? row.count : 0), 0);
    assert.equal(count((r) => r.length === 3), p.paths);
    assert.equal(count((r) => r.length === 4), p.extensions);
    assert.equal(count((r) => r.join() === '-3,1,1'), p.lower);
    assert.equal(count((r) => r.join() === '0,1,1'), p.upper);
    assert.equal(count((r) => r.slice(1).join() === '1,1,1'), p.positive);
    assert.ok(p.lower && p.upper && p.positive && p.positive < p.extensions);
  }
  const {lower, upper, positive, triple_blank, pair_blank} = w.first;
  assert.deepEqual(lower.charges_HABC_D, [0, -3, 1, 1]);
  assert.deepEqual(upper.charges_HABC_D, [-3, 0, 1, 1]);
  assert.deepEqual(positive.charges_HABC_D.slice(2), [1, 1, 1]);
  assert.notDeepEqual(pair_blank.charges_HABC_D.slice(2), [1, 1]);
  assert.notDeepEqual(triple_blank.charges_HABC_D.slice(2), [1, 1, 1]);
  for (const witness of Object.values(w.first)) {
    const links = witness.contacts;
    assert.equal(links.length + 1, witness.charges_HABC_D.length);
    for (const [j, edge] of links.entries()) {
      if (j) assert.equal(edge.offsets[0], links[j-1].offsets[1]);
      assert.equal(edge.decision, j ? 0 : 1);
      assert.equal(edge.primary[0] + edge.primary[1], 0);
    }
  }
  // The archive leaves two possible colour assignments on B–C.
  const bc = lower.contacts[2];
  const home = (j) => ({row:bc.rows[j], offset:bc.offsets[j], settled:1, charges:[1,lower.charges_HABC_D[j+2]]});
  assert.deepEqual(isolated({group:'quiet', a:home(0), b:home(1)}).alternatives, [0, Math.PI/4]);
}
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
const en = result.encounter;
assert.equal(en.first_stop, null);
assert.equal(en.cases.length, 1278);
assert.equal(en.profiles.length, 90);
for (const [q, c] of Object.entries(en.coverage)) {
  const cases = en.cases.filter((row) => String(row[0]) === q);
  for (const order of ['AB', 'BX', 'missing'])
    assert.equal(cases.filter((row) => (row[8] ?? 'missing') === order).length, c[order]);
  for (const [, a, s, b, r, p, x, u, order] of cases) {
    assert.ok(s >= 0 && s < 3);
    if (order) {
      assert.equal(new Set([a, b, x]).size, 3);
      assert.ok(p >= 0 && p < 3 && r !== u);
      assert.equal(order, r < u ? 'AB' : 'BX');
    } else assert.ok(x === null && u === null && p === null);
  }
}
assert.deepEqual(en.coverage['1'], { AB: 1122, BX: 60, missing: 57 });
assert.equal(en.booked_positive.length, 3);
for (const p of en.booked_positive) {
  assert.deepEqual(p.booked, { AB: [-1, 1], strict_BX: 0 });
  for (const arm of ['ordinary', 'withheld', 'returned']) assert.deepEqual(p[arm], { AB: [0, 0], strict_BX: 1 });
}
for (const r of en.profiles) {
  if (!r.q) assert.deepEqual(r.identical, r.distinguishable);
  for (const arm of ['identical', 'distinguishable', 'marked']) {
    assert.equal(r[arm].length, 9);
    assert.ok(r[arm].every((p) => p >= 0 && p <= 1));
    assert.equal(r[arm][0], 1);
  }
}
for (const r of en.followup) {
  const profiles = en.profiles.filter((p) => p.center === r.center && p.q === r.q);
  for (const [name, key] of [
    ['identical', 'identical'],
    ['distinct', 'distinguishable'],
    ['marked', 'marked'],
  ]) {
    const values = profiles.map((p) => p[key][3]);
    assert.deepEqual(r[name], [Math.min(...values), Math.max(...values)]);
  }
  if (r.q === 1)
    for (const k of [1, 2, 3, 4]) {
      const values = profiles.map((p) => (p.identical[3] + (k - 1) * p.distinguishable[3]) / k);
      const span = r.reference_bank[k];
      assert.ok(
        Math.abs(span[0] - Math.min(...values)) < 1e-11 && Math.abs(span[1] - Math.max(...values)) < 1e-11,
      );
    }
}
const choice = en.followup.find((r) => r.q === 1 && r.center === -18).reference_bank;
assert.ok(choice[3][0] - choice[2][1] > 0.02 && choice[4][0] - choice[3][1] < 0.02);
const fieldRows = result.delayed.windows.flatMap((w) => w.comparisons);
assert.equal(fieldRows.length, 191);
for (const [key, count] of [
  ['signal', 77],
  ['cancel', 24],
  ['strict_zero', 90],
]) {
  const cases = fieldRows.filter((r) => r[7] === key);
  assert.equal(cases.length, count);
  for (const r of cases) {
    assert.equal(r[5] === 0, key === 'strict_zero');
    assert.equal(r[6] === '0', key !== 'signal');
    if (key === 'signal') assert.ok(['1/27', '-1/27'].includes(r[6]));
  }
  for (const w of result.delayed.windows) {
    const sample = w.first[key];
    assert.equal(sample.faces.length, 10);
    const z = sample.neighbour_curls;
    const sign = (z.slice(6).reduce((a, b) => a + b) - z.slice(0, 6).reduce((a, b) => a + b)) / 3;
    assert.equal(sample.second_in_thirds[0], sign ? sign + '/27' : '0');
  }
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
        ['charged-leptons', 'neutrinos', 'photon', 'anti-down-type', ...regional].includes(row.id) &&
          omitted !== 'Primary settlement',
      ) +
      Number(['charged-leptons', 'anti-down-type'].includes(row.id) && omitted !== 'Booked charge transfer') +
      Number(row.id === 'photon' && omitted !== 'Field step') +
      Number(['charged-leptons', 'neutrinos', 'anti-down-type'].includes(row.id) && omitted !== 'Occupancy probe');
    assert.equal(row.score, points);
    const higher = new Set(standings.filter((s) => s.score > points).map((s) => s.score));
    assert.equal(row.rank, 1 + higher.size);
    assert.ok(!row.passed.includes('Species'));
  }
}
console.log(
  'Checked the 39 source triples, 78 release comparisons, 30 targets, 13 groups and all omitted-design rankings.',
);
