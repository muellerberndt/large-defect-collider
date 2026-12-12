#!/usr/bin/env node
// Recompute reverse inferences from counts and opening readings.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { posterior, footprints, entropy, trajectory, sum, fraction, chargedRoutePrediction } from '../docs/LSS/reading-model.js';
const bytes = (n) =>
  readFileSync(new URL('../docs/LSS/data/observer-readings/' + n + '.json', import.meta.url));
const json = (n) => JSON.parse(bytes(n));
const large = 'c13ed79a95c83f92dfc2f181ffbe23c0950550cdb9551cc4770e94538aed1cac';
const small = '4c394867bb29e6f11a783817708eb7e04e65405d9b2185c72eda04bb01a3bb47';
const close = (a, b) => assert.ok(Math.abs(a - b) < 2e-11, a + ' vs ' + b);
{
  const r = json('selected-split');
  assert.equal(r.level1_manifest_sha256, 'af8af2c44fbe1e488c101cc5c00c36b556d5525c22e1cf24106615b139a4c7f3');
  assert.equal(r.archived, false);
  assert.equal(r.level, 1);
  assert.equal(r.free_binding, null);
  assert.equal(r.programmes.length, r.assignments);
  assert.equal(r.assignments, 63);
  assert.equal(r.directed * r.colours_per_assignment, 20736);
  assert.equal(r.delay, 2108);
  const weight = r.weights.reduce((total,[,v]) => total + BigInt(v)**2n, 0n);
  const denominator = 81n * BigInt(r.controller_M);
  const [n,d] = r.given_herald.split('/').map(BigInt);
  const [a,b] = r.including_herald.split('/').map(BigInt);
  const [lo,ld] = r.score_lower.split('/').map(BigInt);
  const [hi,hd] = r.score_upper.split('/').map(BigInt);
  const [per,pd] = r.per_herald_upper.split('/').map(BigInt);
  assert.equal(n * denominator, weight * d);
  assert.equal(a * d * 108n, n * b);
  assert.equal(per * d * hd, n * hi * pd);
  assert(lo > 7n * ld && lo * hd < hi * ld && per * 1000000n < pd * 316405n);
  assert.equal(r.route_tape, 0);
  assert(r.no_loops_upper_millionths < 7000000);
}
{
  const cases = json('three-groups'), joint = json('transfer-assumptions');
  assert.equal(cases.manifest_sha256, large);
  assert.equal(joint.manifest_sha256, large);
  const value = (r) => { const [a,b = 1] = r.split('/').map(Number); return a/b; };
  const unique = new Map();
  for (const p of json('quiet-witness').panels) {
    const [a,,,b] = p.contact, key = [Math.min(a,b),Math.max(a,b)].join('-');
    const detail = joint.additional_locations.find((c) => c.contact.join('-') === key);
    if (detail) assert.equal(detail.neutral, p.checked_neutral);
    const code = detail?.sufficient || (p.stage === 'paired' ? 'extra_local' : 'any_real');
    assert.equal(unique.get(key) || code, code);
    unique.set(key, code);
  }
  assert.equal(unique.size, 481);
  for (const [k,n] of Object.entries(joint.counts)) assert.equal([...unique.values()].filter(x => x === k).length, n);
  assert.equal(cases.layouts.length, 2);
  for (const d of cases.layouts) for (const [tag,charge] of [['N',0],['P',1]]) {
    const r = d[tag], policies = r.separation.binary.strategies;
    close(sum(r.radial_e.map(value)),charge);
    assert.equal(d.offsets[4],1553016904);
    assert.ok(value(r.lower.weighted[2]) > 7);
    assert.ok(value(r.separation.fixed) > 0 && value(policies.uninformed.mean) > 0);
    const q = policies.unsharp;
    close(sum(q.replies.map(x => value(x.probability) * value(x.mean_given_reply))), value(q.mean));
    close(value(q.mean), charge ? -1/12 : -1/60);
    close(sum(q.replies.map(x => value(x.probability) * value(x.weighted_score))), 112/15);
    assert.ok(q.replies.every(x => value(x.weighted_score) > 7 && value(x.highest_work) > 0));
    close(value(policies.sharp.score), 20/3);
  }
  console.log('Verified both split controls and all 481 transfer assumptions.');
}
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
  // The surprisal shown for a reading, weighted by how often that reading occurs, is the entropy of the readings.
  close(sum(post.map((p) => (p ? (p.surprise * p.n) / t.n : 0))), t.y_bits);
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
const everything = footprints(shapes, 'any', 'any');
assert.deepEqual(Object.fromEntries(everything.shapes), Object.fromEntries(shapes.by_shape.map((g) => [g.shape, g.count])));
assert.deepEqual(Object.fromEntries(everything.sizes), Object.fromEntries(shapes.by_seams.map((g) => [g.edges, g.count])));
assert.equal(everything.classes.length, shapes.overall.classes);
for (const key of bins) {
  const p = footprints(shapes, ...key.split(':'));
  for (const list of [p.classes, p.shapes, p.sizes])
    assert.ok(list.every(([, count], i) => i === 0 || list[i - 1][1] >= count), 'listed by count');
}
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
    assert.equal(readings.length, 33);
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

const bundles = json('dossiers'),
  totals = json('pair-counts'),
  rest = json('rest'),
  flat = json('flat'),
  aperture = json('aperture'),
  signal = json('signal'),
  groups = json('charge-groups'),
  quantum = json('quantum'),
  species = json('species'),
  notes = json('identification');
for (const r of [bundles, totals, rest, flat, groups, quantum, species])
  assert.equal(r.manifest_sha256, large);
for (const r of [aperture, signal]) assert.equal(r.manifest_sha256, small);
for (const [name, hash] of Object.entries(bundles.inputs)) {
  if (!name.endsWith('.gz'))
    assert.equal(
      createHash('sha256')
        .update(bytes(name.slice(0, -5)))
        .digest('hex'),
      hash,
    );
}
assert.equal(Object.keys(bundles.pairs).length, pairs.length);
const seen = new Set(),
  contacts = new Map(),
  faceGroups = new Map();
const histogram = {};
let cancelled = 0,
  live = 0,
  matched = 0,
  totalShots = 0;
for (const [i, [a, b, lambda, shared, ka, kb, x, shots, edges]] of pairs.entries()) {
  const r = bundles.pairs[a + '-' + b];
  assert.equal(r.row, i);
  assert.deepEqual(
    r.archive.seams.map((e) => e.slice(0, 9)),
    edges,
  );
  assert.deepEqual(r.geometry, { lambda, shared, corners: [ka, kb] });
  assert.equal(r.archive.opening, x);
  histogram[x] = (histogram[x] || 0) + 1;
  const active = edges.filter((e) => e[6]);
  const status = x ? 'active' : active.length ? 'cancelled' : 'quiet';
  assert.equal(r.comparison.status, status);
  if (status === 'cancelled') cancelled++;
  if (x) live++;
  if (r.replay.matched) matched++;
  for (const e of edges) {
    const addr = [e[0], e[3]].sort((u, v) => u - v);
    addr.forEach((x) => seen.add(x));
    const tag = addr.join('-'),
      outward = e[0] === addr[0] ? e[6] : -e[6];
    if (contacts.has(tag)) assert.equal(contacts.get(tag), outward || 0);
    contacts.set(tag, outward || 0);
  }
  assert(r.group.includes(a) && r.group.includes(b));
  const g = r.group.join('-');
  if (!faceGroups.has(g)) faceGroups.set(g, { size: r.group.length, live: false, count: 0 });
  const group = faceGroups.get(g);
  group.live ||= !!x;
  group.count++;
  const [f, h, rank, n2, n3, far, comparison, rows] = rest.rows[i];
  assert.deepEqual(
    [f, h, rank, n2, n3, far, comparison, rows],
    [
      a,
      b,
      r.replay.rank,
      ...r.calibration.receivers,
      r.calibration.far,
      r.replay.matched,
      [...r.replay.rows, ...r.calibration.rows],
    ],
  );
  assert.deepEqual(r.replay.fit, rank === 2 ? { a: '1/9', mu: '0' } : null);
  assert.deepEqual(
    r.replay.shots.map(([k, s]) => [+s[0], k]),
    shots,
  );
  totalShots += shots.length;
  close(r.replay.radiansPerComparison, Math.acos(1 - lambda / 18));
  assert(Object.values(r.unresolved).every((v) => v === null));
}
assert.equal(bundles.observers, seen.size);
assert.deepEqual(
  [seen.size, contacts.size, live, cancelled, matched, totalShots],
  [11870, 12960, 233, 7, 240, 1691],
);
assert.equal([...contacts.values()].filter(Boolean).length, totals.distinct_nonzero_strict_contacts);
const grouped = [...faceGroups.values()];
assert(grouped.every((g) => g.count === (g.size * (g.size - 1)) / 2));
assert.equal(sum(grouped.map((g) => g.size - 1)), totals.spatial_rank);
assert.equal(grouped.filter((g) => g.live).length, totals.active_groups);
assert.equal(sum(grouped.filter((g) => g.live).map((g) => g.size - 1)), totals.active_row_rank);
assert.deepEqual(histogram, bundles.openingDistribution.counts);
close(entropy(Object.values(histogram)), bundles.openingDistribution.entropyBits);
assert.deepEqual(rest.rank.active, { 1: 3, 2: 230 });
assert.equal(flat.planted_recovered, flat.faces);
assert.equal(flat.faces, rest.counts.faces);
assert.equal(flat.mu, '0');
assert.equal(flat.planted_mu, '1/9');
assert.equal(aperture.archive.rest_term, '0');
assert.equal(aperture.archive.errors, 0);
assert.equal(aperture.archive.far_held + aperture.archive.near_held, 5843);
assert.equal(signal.controls.distributed_increments_matched, (signal.samples - 1) * signal.seams);
assert.deepEqual(
  signal.listeners.map((l) => l.series.findIndex((x) => x !== '0') + 1),
  [2, 3],
);
const [one, ref] = quantum.arms.map((arm) => arm.inferred);
assert.equal(one.single_probability_lower_millionths, 922924);
assert(one.factorial_second_millionths[1] < ref.factorial_second_millionths[0]);
for (const { owners, n, by_sum, tuples } of groups.groups) {
  assert.equal(sum(tuples.map((t) => t.count)), n);
  assert.equal(tuples.length, 3 ** owners);
  const roles = Array.from({ length: owners }, (_, i) =>
    Object.fromEntries(
      [-3, 0, 1].map((q) => [q, sum(tuples.filter((t) => t.q[i] === q).map((t) => t.count)) / n]),
    ),
  );
  for (const row of by_sum) {
    const matches = tuples.filter((t) => sum(t.q) === row.q);
    assert.equal(sum(matches.map((t) => t.count)), row.count);
    close(sum(matches.map((t) => t.q.reduce((p, q, i) => p * roles[i][q], 1))), row.product_share);
  }
  close(sum(by_sum.map((x) => x.product_share)), 1);
}
const rankingFile = readFileSync(
  new URL('../docs/LSS/data/excitations/level202-r7904-lead-ranking.json', import.meta.url),
);
assert.equal(createHash('sha256').update(rankingFile).digest('hex'), species.ranking_sha256);
const ranking = JSON.parse(rankingFile);
{
  const { manifest_sha256, contacts, programs, scans } = json('charge-flag');
  assert.equal(manifest_sha256, 'af8af2c44fbe1e488c101cc5c00c36b556d5525c22e1cf24106615b139a4c7f3');
  assert.deepEqual(contacts.map(c => c.owners), [[1,3], [10,11], [25,66]]);
  assert.equal(scans.length, 2);
  for (const scan of scans) {
    assert.equal(scan.grid.length, 39);
    for (const { total, k, original, swapped, peerKeys } of scan.grid) {
      const endpoint = total !== 0 && (k === 0 || k === total);
      const unequal = total !== 0 && 2*k !== total;
      assert.deepEqual(programs[original].echo, endpoint ? ['1','1/2','0'] : ['1','1','1']);
      assert.equal(programs[original].copiedThenPrivate, endpoint ? '1/2' : '1');
      assert.equal(peerKeys.length, 4);
      for (const key of [swapped, ...peerKeys])
        assert.equal(programs[key].echo[2], unequal ? '0' : '1');
    }
  }
}
{
  const { archive: a, controls: c } = json('charge-signs');
  assert.equal(a.manifest_sha256, small);
  assert.equal(a.selected, 989);
  assert.equal(sum(a.formed_idle.flat().map(row => row[0])), a.selected);
  for (const [i, row] of a.formed_idle.entries())
    for (const [j, counts] of row.entries())
      assert.deepEqual(counts, counts.map((_, k) => a.by_route.same[i][j][k] + a.by_route.distinct[i][j][k]));
  assert.deepEqual(a.formed_idle.map((row, i) => row[i]), [[98,46,56], [124,73,59], [119,80,119]]);
  assert.deepEqual(a.zz_by_active_formation_mouth.reduce(([n,k],[r,s]) => [n+r,k+s], [0,0]), [119,119]);
  const cap = (15 + Math.sqrt(5)) / 20;
  close(c.opposite.one_fixed_port_per_trial_ZZ_max, cap);
  close(c.primitive_upper_tail / cap ** 119, 1);
  const purity = (1 + 4 * sum(c.common_rotation.line_counts.map(n => (n / 119) ** 2))) / 5;
  const bound = ((4 + Math.sqrt(6 * purity - 2)) / 6) ** 119;
  close(c.common_rotation.bound_using_only_line_counts / bound, 1);
}
{
  const light = json('charged-light');
  assert.equal(light.manifest_sha256, large);
  assert.equal(light.lead, json('charged-phase').lead);
  assert.equal(sum(Object.values(light.aperture.charges)), 0);
  const {AB, AC, BC} = light.records;
  assert.deepEqual(AB.light, {down: 0, up: 0, marked: 0});
  const high = Math.acos(1 - 7/18), low = Math.acos(1 - 4/18);
  const cost = ({down, up, marked}, d) => 3 * Math.atan2(
    (down - up) / Math.sin(d), (down + up - 2 * marked) / Math.cos(d));
  // Rates rounded to 15 decimals give a work error below 1.81e-10 per route.
  // Allow two routes and the stored difference rounded to 10 decimals.
  const checkWork = (a, b) => assert.ok(Math.abs(a - b) < 4.2e-10, a + ' vs ' + b);
  for (const [route, expected] of [[AC, 25/112], [BC, 3/16]]) {
    checkWork(cost(route.light, high - low), expected);
    checkWork(cost(route.opposite_delivery, high - low), -expected);
    assert.ok(route.light.up > 0);
  }
  checkWork(cost(AC.light, high - low) - cost(BC.light, high - low), light.predicted_AB);
  checkWork(cost(AB.one_zero, high), light.direct_AB);
  close(light.direct_AB, 1/28);
  close(AB.vacuum.down / AB.vacuum.marked, 1 + Math.cos(1/84));
  assert.equal(light.rest_energy, null);
}
{
  const phase = json('charged-phase');
  assert.equal(phase.manifest_sha256, large);
  assert.equal(phase.supplier_sha256, createHash('sha256').update(bytes('charged-supplier')).digest('hex'));
  assert.equal(phase.lead, json('charged-supplier').lead);
  for (const [key, turn] of Object.entries({idle: 0, positive: 1, negative: -1, both: 0, copied: 0})) {
    const {X, Y} = phase.fringes[key];
    close(sum(X), .5);
    close(sum(Y), .5);
    close(X[0] - X[1], key === 'copied' ? 0 : .5 * Math.cos(turn * Math.PI / 6));
    close(Y[0] / sum(Y), .5 + turn / 4);
  }
  assert.deepEqual(phase.mirror_test.archived_blank.slice(2), [3,-3]);
  assert.deepEqual(phase.mirror_test.archived_colour.slice(2), [4,-4]);
  assert.equal(phase.rest_energy, null);
}
{
  const wait = json('charge-wait');
  assert.equal(wait.manifest, large);
  assert.equal(wait.timed_sha256, createHash('sha256').update(bytes('charge-return')).digest('hex'));
  assert.equal(wait.supplier_sha256, createHash('sha256').update(bytes('charged-supplier')).digest('hex'));
  assert.deepEqual(wait.parent.map(r => r.difference), ['0', '-2', '-40/9']);
  assert.deepEqual(wait.controls[0].local, ['0', '-1', '-29/9']);
  assert.deepEqual(wait.orders.map(r => r.inferred).sort(), ['0','0','1','1']);
  const value = (s) => { const [a, b = 1] = s.split('/').map(Number); return a / b; };
  const delta = r => value(r.early[0]) - value(r.early[1]) - value(r.late[0]) + value(r.late[1]);
  const ref = wait.parent.map(delta);
  close((2 * ref[1] - ref[2]) / 3, 4/27);
  for (const trial of wait.orders) {
    const ds = trial.readings.map(delta);
    close(ds[0], 0);
    for (const n of [1, 2])
      close((ds[n] + ds[n - 1]) / (ref[n] + ref[n - 1]), value(trial.inferred));
  }
}
{
  const timed = json('charge-return');
  assert.equal(createHash('sha256').update(bytes('charge-return')).digest('hex'),
    '5eee05cad84857005b22bed7ba800ce0ed0dd86684755f7355b03b056045a99f');
  assert.equal(timed.route_sha256, createHash('sha256').update(bytes('charged-route')).digest('hex'));
  assert.equal(timed.manifest, large);
  assert.equal(timed.lead, json('charged-route').lead);
  assert.deepEqual(timed.listener, json('charged-route').listeners[1]);
  const { orders, parentAB, parentAH, parentOut } = timed.arms;
  assert.equal(orders.length, 4);
  assert.deepEqual(parentAB.timed, ['0', '1/3', '7/18']);
  assert.deepEqual(parentAH.timed, ['-1/3', '-13/18', '-137/162']);
  assert.deepEqual(parentOut.timed, ['0', '1/3', '13/18']);
  assert.deepEqual(timed.controls.noReturn.timed, parentOut.timed);
  assert.equal(timed.controls.noReturn.returned, false);
  for (const coin of [0, 1]) {
    const pair = orders.filter((r) => r.coin === coin);
    assert.deepEqual(pair.map((r) => r.timed), [parentAH.timed, parentAB.timed]);
    assert.deepEqual(pair.map((r) => r.parentUnits), [['1', '0', '0'], ['0', '1', '-1']]);
    for (const r of pair) {
      assert.equal(r.probability, 0.25);
      assert.deepEqual(r.snapshots[0], r.snapshots[2]);
    }
  }
  for (const half of timed.controls.half)
    assert.deepEqual(half.timed, ['-1/6', '-7/36', '-37/162']);
  const read = (s) => { const [n, d = 1] = s.split('/').map(Number); return n / d; };
  for (const r of [...orders, parentAB, parentAH, parentOut, ...Object.values(timed.controls).flat()]) {
    const [a, b, c] = r.timed.map(read);
    const recovered = [-9*a, 9*b - 39*a/2, 9*c - 39*b/2 + 233*a/12];
    recovered.forEach((x, i) => close(x, read(r.writes[i])));
  }
}
{
  const route = json('charged-route');
  assert.equal(route.manifest, large);
  assert.equal(route.run, 'level202-r7904');
  assert.equal(route.units, 'e/3');
  assert(ranking.leads['charged-leptons'].bookmarks.includes(route.lead));
  const endpoints = route.listeners.flatMap(({ first, peer }) => [first, peer]);
  assert.equal(new Set(endpoints.map(([offset]) => offset)).size, 8);
  for (const [, slot, port] of endpoints) assert(slot >= 0 && slot < 3 && port >= 0 && port < 12);
  const controls = {
    park: [[0, 0, 0], [0, 0]], upper: [[3, 0, 0], [0, 0]], one: [[0, 3, 0], [3, 0]],
    two: [[0, 3, 3], [0, 3]], reversed: [[0, 3, 3], [3, 3]], double: [[0, 3, 3], [0, null]],
  };
  assert.deepEqual(Object.keys(route.arms).sort(), Object.keys(controls).sort());
  for (const [name, { writes, increments, probes, tags, farGuard, restEnergy }] of Object.entries(route.arms)) {
    assert.deepEqual([writes, probes], controls[name]);
    const [x, y, z] = writes;
    assert.deepEqual(increments, [-x, x - y, -z, y + z].map((turn, i) =>
      fraction(-2 * turn, 3 * route.listeners[i].corners[0])));
    const predicted = chargedRoutePrediction(increments.slice(0, 3));
    assert.deepEqual(predicted.transfers, writes.map(String));
    assert.equal(predicted.fourth, increments[3]);
    assert.equal(farGuard, probes[1] === null ? 'strict' : 'quiet');
    assert.equal(tags, probes.filter((p) => p === 3).length);
    assert.equal(restEnergy, null);
  }
  assert.deepEqual(route.arms.two.increments, ['0', '1/3', '1/6', '-2/3']);
  assert.deepEqual(route.arms.double.increments, route.arms.two.increments);
  assert.deepEqual(route.arms.reversed.increments, route.arms.two.increments);
  console.log('Verified the four listener pairs and six delivery controls.');
}
assert.deepEqual(Object.keys(notes).sort(), species.rows.map((r) => r.id).sort());
for (const r of species.rows) {
  const lead = ranking.leads[r.id];
  assert.equal(lead.score, r.score);
  assert.equal(r.score, new Set(Object.values(r.designs)).size);
  assert.equal(r.credited.includes('species'), false);
  const note = notes[r.id];
  assert(note.reading && note.limit && note.next);
  assert.equal(note.identified, false);
  const contexts = Object.values(note.preparations);
  assert(contexts.length);
  assert.deepEqual(contexts.flatMap(p => p.credited).sort(), [...r.credited].sort(), r.id);
  for (const p of contexts) {
    assert.equal(typeof p.archived, 'boolean');
    assert.equal(p.ranked, p.credited.length > 0, r.id);
    if (p.ranked) assert.equal(p.run, species.run);
    for (const key of p.credited) assert.equal(p.design, r.designs[key], r.id);
    if (p.run == null) {
      assert.equal(p.release, null);
      assert.equal(p.manifest_sha256, null);
      assert(!p.ranked && p.level);
    } else {
      assert.equal(p.release, species.release);
      assert.equal(p.manifest_sha256, {'level202-r3000': small, 'level202-r7904': large}[p.run]);
    }
    if (p.footprint) assert(lead.bookmarks.includes(p.footprint));
    for (const prefix of ['', 'control_']) {
      const link = p[prefix + 'href'];
      if (link?.startsWith('LSS/data/')) {
        const data = readFileSync(new URL('../docs/' + link, import.meta.url));
        assert.equal(createHash('sha256').update(data).digest('hex'), p[prefix + 'sha256'], link);
      }
    }
  }
  const [page, id] = note.href.split('#');
  assert(readFileSync(new URL('../docs/' + page, import.meta.url), 'utf8').includes('id="' + id + '"'));
  for (const entry of Object.values(lead.measured).flat())
    assert(readFileSync(new URL('../docs/LSS/data/excitations/' + entry.receipt, import.meta.url)).length);
}
console.log(
  'Checked opening overlaps, receiver controls, rest terms, charge sums and all 13 candidate groups.',
);
for (const key of ['gluon', 'higgs']) {
  const p = notes[key].preparations.other;
  assert.equal(p.run, 'level202-r3000');
  assert(!p.archived && !p.ranked);
}
assert(!notes.photon.preparations.other.ranked);
assert(!notes['charged-leptons'].preparations.other.archived);
const index = json('footprint-links');
assert.equal(index.manifest_sha256, large);
assert.equal(index.catalogue_sha256, species.catalogue_sha256);
assert.equal(index.inputs['pairs.json'], d.pairs_sha256);
const { linkFootprints } = await import('../docs/LSS/reading-model.js');
const strictIds = new Set(),
  nonzeroIds = new Set(),
  allIds = new Set();
let occurrences = 0,
  none = 0;
for (const r of Object.values(bundles.pairs)) {
  const matches = linkFootprints(r, index);
  if (!matches.length) none++;
  for (const t of matches) {
    const p = t.profile;
    allIds.add(t.id);
    if (t.strict.length) strictIds.add(t.id);
    if (t.nonzero.length) nonzeroIds.add(t.id);
    occurrences += t.strict.length;
    assert.equal(p.energy18, 9 * p.moving_primary_seams);
    const frequency = sum(shapes.cells.filter((row) => row[4] === p.class_id).map((row) => row[5]));
    close(p.information_bits, -Math.log2(frequency / n));
  }
  for (const [i, e] of r.archive.seams.entries())
    assert.equal(matches.filter((t) => t.strict.includes(i)).length, e[8]);
}
assert.deepEqual(
  [allIds.size, strictIds.size, nonzeroIds.size, occurrences, none],
  [542, 447, 242, 489, 688],
);
assert.equal(occurrences, index.summary.strict_occurrences);
assert.equal(Object.keys(index.stations).length, 1117);
const leads = new Set(Object.values(ranking.leads).flatMap((l) => l.bookmarks));
assert.equal(leads.size, 4);
assert([...leads].every((id) => !allIds.has(id)));
console.log('Verified station links, strict contacts and signed class information for 542 footprints.');

// Check each held-out repair and restriction against the independent dossier.
{
  const w = json('quiet-witness'), seen = new Map(), owners = new Set(), byCase = new Map();
  assert.equal(w.schema, 'oph.observer-census.quiet-witness.v1');
  assert.equal(w.manifest_sha256, large);
  assert.equal(w.run, bundles.run);
  assert.equal(w.release, bundles.release);
  const priority = ['inner', 'outer', 'later', 'paired'];
  const repairs = new Set();
  for (const pair of Object.values(bundles.pairs)) {
    for (const [i, t] of pair.archive.seams.entries()) {
      if (t[8]) {
        repairs.add(pair.id + '/' + i);
        owners.add(t[0]);
        owners.add(t[3]);
      }
    }
  }
  for (const x of w.panels) {
    assert.equal(x.key, x.pair + '/' + x.index);
    assert(repairs.delete(x.key));
    const edge = bundles.pairs[x.pair].archive.seams[x.index];
    assert.deepEqual(x.contact, edge.slice(0, 6));
    assert.equal(x.incoming, edge[11]);
    assert.equal(x.archived_change, edge[6]);
    const final = x.incoming + x.archived_change;
    assert([0, -3].includes(final));
    assert.equal(x.checked_neutral, edge[final === 0 ? 0 : 3]);
    assert.equal(x.inferred_neutral, x.stage === 'paired' ? null : x.checked_neutral);
    assert.equal(x.readings.length === 0, x.stage === 'paired');
    assert.equal(x.readings.some(([n]) => n === 2), x.stage === 'later');
    for (const [n,t,val,gap] of x.readings) {
      assert([1,2].includes(n) && !owners.has(t[0]) && !owners.has(t[3]));
      assert(t.length === 6 && /^-?\d+(\/\d+)?$/.test(val) && /^[1-9]\d*(\/[1-9]\d*)?$/.test(gap));
    }
    const id = [edge[0], edge[3]].sort().join(':');
    const rank = priority.indexOf(x.stage);
    assert(rank >= 0);
    seen.set(id, Math.min(rank,seen.get(id) ?? 4));
    byCase.set(x.pair + ':' + x.contact.join(), x);
  }
  assert.equal(repairs.size,0);
  assert.equal(seen.size, 481);
  const counts = priority.map((_, i) => [...seen.values()].filter((r) => r === i).length);
  assert.deepEqual(counts, [455,4,4,18]);
  assert.deepEqual(priority.map((k) => w.scope.stage_counts[k]),counts);
  const distinct = new Set();
  for (const [pair, r] of Object.entries(w.additions)) {
    assert.equal(pair, r.pair);
    const end = r.addresses.map((t) => {
      distinct.add(t[0]); distinct.add(t[3]);
      const p = byCase.get(pair + ':' + t.join());
      assert.equal(p.stage,'paired');
      return p.incoming + p.archived_change;
    });
    assert.deepEqual(end,[r.added,r.predicted]);
    assert.equal(r.possible.length,2);
    assert.deepEqual(r.possible.find(([v]) => v === r.added),end);
    assert(r.possible[0].every((v, i) => v !== r.possible[1][i]));
  }
  assert.equal(distinct.size,36);
  assert.equal(w.scope.minimum_binary_additions,9);
  assert.equal(w.scope.identical_field_histories,512);
  console.log('Verified 463 quiet identifications and nine additional binary answers on 481 repairs.');

  const checks = json('charged-crosscheck');
  for (const k of ['release', 'run', 'manifest_sha256']) assert.equal(checks[k], w[k]);
  for (const [file, key] of [['quiet-witness', 'witness_sha256'], ['footprint-links', 'footprints_sha256']])
    assert.equal(createHash('sha256').update(bytes(file)).digest('hex'), checks[key]);
  assert.equal(checks.counts.contacts, seen.size);
  assert.equal(checks.counts.joined, checks.counts.resolved + checks.counts.unresolved);
  assert.equal(checks.counts.resolved, checks.counts.occupied + checks.cases.length);
  assert.equal(checks.cases.length, 11);
  const unrestricted = checks.cases.filter(r => r.simulation.unrestricted);
  assert.equal(unrestricted.length, 6);
  assert.equal(unrestricted.filter(r => r.read[1] === -3).length, 3);
  assert.equal(sum(checks.cases.map(r => r.simulation.choices)), 792);
  assert.equal(new Set(checks.cases.map((r) => r.id)).size, 11);
  for (const c of checks.cases) {
    const wCase = w.panels.find((p) => p.key === c.key);
    assert.equal(wCase.stage, 'inner');
    const contact = wCase.contact;
    const [source,,,partner] = c.birth;
    assert.deepEqual(c.birth, contact[0] === source ? contact : [...contact.slice(3), ...contact.slice(0, 3)]);
    assert.strictEqual(c.neutral, wCase.inferred_neutral);
    assert.equal(c.gate[0], source);
    assert.equal(new Set([source, partner, c.gate[3]]).size, 3);
    assert(strictIds.has(c.id) && !leads.has(c.id));
    const predicted = c.neutral === partner ? 3 : 0;
    assert.equal(c.predict, predicted);
    assert.deepEqual(c.read, predicted ? [3, -3] : [0, 0]);
    assert.deepEqual(c.reset, [0, 0]);
    assert.equal(c.simulation.accepted, predicted ? 'sent' : 'neutral');
  }
  assert.equal(checks.cases.filter((r) => r.read[1] === -3).length, 4);
  assert.equal(checks.cases.filter((r) => r.read[1] === 0).length, 7);
  console.log('Verified 11 separate signed bookings against quiet witnesses and the return readings.');
}
{
  const r = json('release-comparisons');
  assert.equal(r.schema, 'oph.observer-census.release-comparisons.v1');
  assert.equal(r.release, '20261203-electric-seams-v1');
  assert.match(r.revision, /^[a-f0-9]{40}$/);
  for (const [n, row] of Object.entries(r.rows)) {
    assert.ok(row.source.includes('/tree/' + r.revision + '/model/candidate_laws/reciprocal_seam/openwave/row_' + n + '/'));
    assert.ok(row.preparation && row.scope && row.controls);
    for (const hash of Object.values(row.inputs)) assert.match(hash, /^[a-f0-9]{64}$/);
  }
  const {'04': memory, '13': groups, '14': clock, '23': price} = r.rows;
  assert.deepEqual([memory.level,groups.level,clock.level,price.level], [1,1,202,4]);
  assert.equal(clock.manifest_sha256, large);
  assert.equal(memory.manifest_sha256, json('selected-split').level1_manifest_sha256);
  assert.equal(groups.manifest_sha256, memory.manifest_sha256);
  assert.equal(price.manifest_sha256,'c2a013ac6c3938ee4dbab0f85574ebc0a70fc56f27e40c41aec6dae0c574fae6');
  const cal = memory.ordinary_calibration;
  assert.ok(2 * cal.blanks / cal.trials - 1 - 0.0002 > 0.99142);
  assert.equal(cal.every_wait_lower, '47237/50000');
  assert.deepEqual(memory.results.map((r) => r.owners), [[1,3],[10,11],[25,66]]);
  for (const [i,arm] of memory.results.entries()) {
    assert.deepEqual(arm.banks.map((b) => b.wait), [0,1,594,712,1024,1025,1144,2048,4096,8192]);
    assert.ok(arm.all_wait_floor > 0.94 && arm.all_wait_floor < arm.first_visibility_lower);
    for (const b of arm.banks) {
      assert.equal(b.release.length, 4);
      assert.ok(b.ordinary.four_lower > .972 && b.ordinary.four_lower < b.release[3]);
      assert.ok(b.ordinary.three_upper >= b.release[2] && b.ordinary.three_upper <= 1);
      assert.ok(b.release[3] > arm.all_wait_floor - 0.0003);
      assert.ok(Math.max(...b.fresh_or_marked) < 0.5001);
      assert.ok(b.isolated[3] - b.isolated[0] < 0.0001);
      if (b.wait === [594,1144,712][i]) assert.ok(b.release[2] + 0.0003 < 0.94);
    }
    assert.ok(Math.min(...arm.banks.map((b) => b.twice_kick[3])) + 0.0003 < 0.94);
  }
  assert.deepEqual([groups.placements,groups.silent,groups.sensitivity],[786225,5,'1/200']);
  for (const x of Object.values(groups.limits)) {
    close(x.floor - x.launch, x.margin);
    assert.ok(x.margin > 0 && x.first_cheap_strength > 1/200 && x.first_cheap_strength < 0.0056);
  }
  const q = (s) => { const [n,d=1] = s.split('/').map(Number); return n/d; };
  const cut = groups.dissolved;
  assert.deepEqual(cut.groups[0], [12,16,19]);
  assert.deepEqual(cut.endpoints.map(x=>x.affordable_sharp_count),[81,46]);
  for (const e of cut.endpoints) close(q(e.cost),sum(e.fields.map(x=>x[2]**2))/18);
  close(q(cut.endpoints[1].cost)-q(cut.endpoints[0].cost), -6*q(cut.transfer.angle));
  assert.ok(Math.abs(q(cut.geometry.expanded.persistent))>1/200);
  for (const x of clock.layouts) {
    const [base,far,near] = x.delta.map(q);
    close(far-base, q(x.shift));
    close(q(x.far.balanced_excess), (q(x.far.track_work)-base-far)/2);
    close(q(x.near.balanced_excess), (q(x.near.track_work)-base-near)/2);
    assert.ok(q(x.far.balanced_excess) > 0 && q(x.near.balanced_excess) < 0);
  }
  close(Math.abs(q(clock.layouts[0].shift) - q(clock.layouts[1].shift))/4, q(clock.shared_exit_fit.max_error_floor));
  for (const trial of price.trials) {
    const [a,b] = trial.price[price.rise.indexOf(0.1)], [c,d] = trial.price[price.rise.indexOf(0.75)];
    close(a*d-b*c,trial.determinant);
    assert.ok(a < 0 && b > 0 && trial.determinant < -1e-5);
    assert.ok(trial.spatial_half.every((x,j) => price.rise[j] < 1 ? x > 0 : x === null));
  }
  console.log('Verified 30 phase banks, two group inventories, six transfer clocks and both two-cut schedules.');
}
