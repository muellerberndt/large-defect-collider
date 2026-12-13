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
  const r = json('quiet-charge');
  assert.equal(r.manifest_sha256, large);
  assert.equal(r.footprint, 79044661257994);
  assert.equal(r.owners.length, 224);
  assert.equal(r.moves.length, 16);
  assert.deepEqual(r.destinations.as_found.retained, []);
  assert.deepEqual(r.destinations.prepared.retained, [[691, [666,691,996], [645,688,700]]]);
  assert.equal(sum(r.destinations.prepared.checked), 395342748502);
  const phase = [];
  for (const label of ['00', '10', '01', '11']) {
    const t = r.tests[label];
    const q = Object.fromEntries(r.owners.map(([id,,,charge]) => [id,charge]));
    const swap = (a,b) => { [q[a],q[b]] = [q[b],q[a]]; };
    for (const [a,b] of t.stage) swap(a,b);
    const before = {...q};
    const flux = new Map();
    for (const [a,b] of r.moves) {
      const link = a + '/' + b;
      flux.set(link, (flux.get(link) ?? 0) + q[b] - q[a]);
      swap(a,b);
    }
    const jump = r.tests['00'];
    assert.equal(flux.size, 9);
    for (const [a,b,v] of jump.writes) assert.equal(flux.get(a+'/'+b), v);
    assert.deepEqual(Object.keys(q).filter(i => q[i] !== before[i]).map(i => [+i,before[i],q[i]]), jump.changes);
    assert.deepEqual([before[664],q[664],before[691],q[691]], [-3,0,1,-3]);
    const cost = sum([...flux.values()].map(x => x*x));
    const pairing = before[664]-before[666]-before[689]-before[690]-2*before[691];
    assert.equal(pairing, t.pairing);
    assert.equal(cost, 12);
    assert.equal(fraction(cost+2*pairing,36), t.work);
    const angle = -(cost+2*pairing)/4;
    const [x,y] = r.coherent_control['27'].pairs[phase.length];
    close(2*x-1, Math.cos(angle));
    close(2*y-1, Math.sin(angle));
    phase.push(angle);
  }
  assert.equal(phase[1]+phase[2]-phase[0], 1);
  assert.equal(phase[3], 1);
  assert.deepEqual(r.coherent_control['27'].pairs[3], r.coherent_control['27'].predict_11);
  assert.deepEqual(r.at_664_toward_688, {unprepared:['3','19/9'],one_wait_after:'1',one_wait_inside:'1/3'});
}
{
  const r = json('charge-trapped');
  assert.equal(r.manifest_sha256, large);
  assert.equal(r.register.length, 26);
  assert.equal(r.register.filter(t => !t.from_double.length && !t.from_vacancy.length).length, 24);
  const site = r.register.find(t => t.sharp_lower === 1596276371);
  assert.deepEqual(site.from_double, [1596276374]);
  assert.deepEqual(site.corners, [12, 6]);
  const q = r.sharp_rows.map(row => row[3]);
  assert.deepEqual(q, [1, 1, -3, -3, 0, 1, 0]);
  const kicks = r.exchange_batches.map(batch => {
    let total = 0;
    for (const k of batch) {
      const [a, b] = r.contacts[k];
      total += [1, 1, 2, 3, 3, 1][k] * (q[b] - q[a]);
      [q[a], q[b]] = [q[b], q[a]];
    }
    return total;
  });
  assert.deepEqual(kicks, [27, -33, 27]);
  assert.deepEqual(q, [1, 1, -3, 0, 0, 1, -3]);
  const number = text => {
    const [n, d = 1] = text.split('/').map(Number);
    return n/d;
  };
  const {idle, transfer, late, quiet} = r.trials;
  assert.deepEqual(transfer.kicks, kicks);
  assert.deepEqual(transfer.projected, idle.projected);
  for (const t of [transfer, late, quiet]) assert.deepEqual(t.final_thirds, q);
  const trials = [idle, transfer, late, quiet];
  assert.deepEqual(trials.map(t => t.line_work), ['1/24','1/24','971/5832','0']);
  for (const t of trials) {
    const [a, b, c] = t.contact.map(number);
    const steady = (9*a - 11*b + 9*c)/7;
    close(steady, t === idle ? 0 : 1.5);
    const x = 14*(a - steady), y = 6*(b - a) + x/3;
    close(x, number(t.projected[0]));
    close((x*x/7 + y*y - x*y/3)/216, number(t.line_work));
  }
}
{
  const r = json('charge-inertia');
  assert.equal(r.opening.lead, 79044661257994);
  assert.equal(r.manifest_sha256, large);
  assert.equal(r.single_rest_energy, null);
  assert.deepEqual(r.opening.surroundings.enrolled.readings, ['3','7/3','41/27','7/6']);
  assert.equal(r.opening.surroundings.enrolled.determinant,'11');
  assert.deepEqual(r.panels.map(p=>p.gain),[1,0.5]);
  for (const t of r.panels) {
    assert.deepEqual(t.probabilities.map(p=>p.q),[0.002,0.004,0.006]);
    const slopes = t.lines.map((line,i) => {
      assert.ok(line.move > 0);
      const measured = t.probabilities.reduce((s,p,j) =>
        s+t.gain*[1.5,-0.6,0.1][j]*(p.plus[i]-p.minus[i])/p.q,0);
      assert.ok(Math.abs(measured-line.slope)<1e-7);
      return measured;
    });
    assert.equal(t.lines[1].stay,0);
    const [a,b,c] = slopes;
    const [e,f,g] = t.lines.map(x=>x.energy);
    const forecast = (f-e)*a*b/((f-e)*b+(g-e)*(a-b));
    assert.ok(Math.abs(forecast-t.comparison.predicted_slope)<1e-6);
    assert.ok(forecast-c > t.minimum_miss && t.minimum_miss > 0.0002);
    assert.ok(1/c-2/b+1/a > 0.0005);
    for (const term of ['contact','potential','radiation']) {
      const [x,y,z] = t.lines.map(line=>line[term]);
      assert.ok(z-2*y+x < -8e-8);
    }
    assert.equal(new Set(t.fixed_oscillator.map(line=>line.slope)).size,1);
  }
}
{
  const r = json('stationary-probes');
  assert.equal(r.lead, 79044661257994);
  assert.equal(r.manifest_sha256, large);
  assert.equal(r.reciprocal_sha256, createHash('sha256').update(bytes('reverse-delivery')).digest('hex'));
  assert.equal(r.single_rest_energy, null);
  assert.deepEqual(r.sites, [1553752664, 1553752999]);
  assert.deepEqual(r.counts, [1,3,5,7,9]);
  assert.deepEqual(r.weights, [6561,567,11728,567,6561]);
  const number = word => {
    const [a,b=1] = String(word).split('/').map(Number);
    return a/b;
  };
  const mean = a => a.reduce((t,x,i) => t+r.weights[i]*x,0)/25984;
  const size = v => v.reduce((s,x)=>s+x*x,0);
  const radial = r.cuts.reduce((t,[q,n])=>t+q*q/(36*n),0);
  close(radial,5/24);
  assert.equal(r.trials.length,2);
  for (const t of r.trials) {
    const [a,b,c,d] = t.bank.map(p => (36*mean(p.electric.map(number))-size(p.write))/2);
    close((-a+(b+c)/2+d)/36+radial,355/1008);
    const predicted = -(2*(c-b+d)+size(t.held.write))/108;
    close(predicted,-41/378);
    const observed = mean(t.held.xy.map(([x,y])=>Math.atan2(1-2*y,2*x-1)));
    close(observed,predicted);
    close(observed,number(t.estimate.held_phase));
  }
  assert.ok(number(r.trials[1].bank[0].electric[0])<0);
}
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
  const r = json('ow01-unread');
  assert.equal(r.manifest, small);
  assert.deepEqual(r.idle_total_opposite, {X:[98,56],Y:[124,59],Z:[119,119]});
  const {whole,quarter,half,half_tagged: tagged} = r.cases;
  assert.deepEqual(whole, quarter);
  assert.deepEqual(whole, r.half_trit);
  assert.deepEqual(tagged[0], whole[0]);
  assert.deepEqual(tagged[2], whole[2]);
  assert.notDeepEqual(tagged[1], whole[1]);
  assert.deepEqual(whole[2].map(p => new Set(p).size), [2,2,4,4]);
  assert.deepEqual(half[2].map(p => new Set(p).size), [1,1,1,1]);
  const p = r.probabilities_per_orientation;
  assert.equal(p.held.count, 120*157*24*2);
  for (const q of [p.same,p.different]) assert.equal(q.count, 120*157*9*2);
  assert.equal(p.held.half_changed+p.same.half_changed+p.different.half_changed, 575668);
  assert.deepEqual(r.controls.matches, ['0000011','0000101','0111011','0111101']);
}
{
  const { level3: b, level202: w } = json('charge-probe');
  const value = s => {
    const [n, d = 1] = s.split('/').map(Number);
    return n / d;
  };
  assert.equal(b.manifest_sha256, '3d219cfc680b34b9ac5a66d3b6e870b5d0a23f1e7370322791dee0dac3801135');
  assert.deepEqual(b.edges[2], [726,0,1049,2,9,24,18,-3]);
  const trials = b.price.trials_by_share_then_label_at_726;
  assert.deepEqual(Object.keys(trials).sort(), ['0','1/2','1/3','1/4']);
  for (const [split, outcomes] of Object.entries(trials)) {
    const t = value(split), q = [0,1,1,1,-3*t,-3*(1-t),-3];
    for (const label of [4,5]) {
      const r = outcomes[label], f = {}, bills = [];
      const labels = Object.fromEntries(Object.entries(b.starting_loads).map(([i,x]) => [i,x*3]));
      assert.equal(r.swaps.length, 14);
      for (const [k,[i,j,x,y,shift]] of r.swaps.entries()) {
        if (k === 8) {
          assert.deepEqual([labels[726],labels[1049]], [0,6]);
          labels[726] = label;
          labels[1049] = 9 - label;
          f['726-1049'] = q[label];
        }
        assert.deepEqual([labels[i],labels[j]], [x,y]);
        close(value(shift), q[y]-q[x]);
        const key = i+'-'+j, before = f[key] || 0;
        f[key] = before + value(shift);
        if (i === 726 && j === 1049 && x === 6 && y === 0)
          bills.push((f[key]**2 - before**2)/18);
        [labels[i],labels[j]] = [y,x];
      }
      assert.deepEqual([labels[732],labels[726],labels[1049],labels[1051]], [6,label,9-label,0]);
      close(f['726-1049'], q[label]);
      close(f['732-726'], 0);
      close(f['1051-1049'], 0);
      assert.equal(bills.length, 3);
      bills.forEach((x,k) => close(x, value(r.prices[k])));
      close((bills[2]-bills[0])/(bills[1]-bills[0]), value(r.share));
      close(value(r.share), label === 4 ? t : 1-t);
    }
  }
  for (const row of b.echo.fixed_labels) {
    const [a,c,d] = row.jump;
    close(a*d-(c-a)**2, row.residual);
  }
  assert.equal(w.manifest_sha256, large);
  const costs = w.changes_by_order_then_share;
  assert.equal(Object.keys(costs).length, 16);
  for (const s of Object.keys(trials)) {
    const t = value(s), peak = 51*t*(t-1)/55;
    for (const [bits, prices] of Object.entries(costs)) {
      close(value(prices[s]), peak + value(prices['0'])*(1-2*t)**2);
      assert.equal(Math.abs(peak-value(prices[s])) < 1e-12, t === 0.5 || bits[1] !== bits[2]);
    }
  }
}
{
  const b = json('charge-balance');
  assert.equal(b.manifest_sha256, '1224d7926950ec05890252f9d3f1fd155bd05520b7ec89dd8f98c8635c094594');
  assert.deepEqual(b.path.pointer.word, [2,2,6,2,2,6]);
  assert.equal(b.connected.length, 5);
  const r = b.path.home_records;
  assert.deepEqual([112,113,115].map(i => r[i].sharp0[5]), [1,0,0]);
  assert.deepEqual([112,113,115].map(i => r[i].sharp0.slice(0,3).filter(x => x !== -128)), [[0],[0],[0,0]]);
  for (const [key, hist] of Object.entries(b.path.balanced_pairs_of_25)) {
    const [n, d = 1] = key.split('/').map(Number);
    const q = [d,d,d,-3*n,3*(n-d)], name = 'CCCUL', actual = {};
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      const label = name[i] + name[j];
      if (q[i] + q[j] === 0) actual[label] = (actual[label] || 0) + 1;
      for (const [k, record] of Object.entries(b.path.pointer.by_repetitions)) {
        const plus = Number(k !== '1' || (i < 3) === (j < 3));
        assert.equal(record.plus[i][j], plus);
        assert.equal(record.minus[i][j], 1 - plus);
      }
    }
    assert.deepEqual(actual, hist);
  }
}
{
  const v = json('charge-voltage');
  assert.equal(v.manifest_sha256, 'c13ed79a95c83f92dfc2f181ffbe23c0950550cdb9551cc4770e94538aed1cac');
  assert.equal(v.offset, 1360240000);
  assert.deepEqual(v.opening, [1572,1575]);
  assert.deepEqual(v.receiver, [1243,1240]);
  for (const [d, expected] of [['none',0], ['1240',5], ['1592',2]]) {
    const layout = v.layouts[d];
    assert.equal(layout.centered.length, expected);
    for (const colours of layout.centered) {
      const sum = sites => sites.reduce((total, i) => total + v.levels_204[i], 0);
      assert.equal(sum(colours) - 3*sum(layout.doubles), -306);
    }
    assert.equal(layout.zero_mean['1/2'].count, 0);
  }
  const table = v.mean_work_mean_signal_second_moment;
  assert.deepEqual(table['0'], ['0','-1/6','1/18']);
  assert.deepEqual(table['1/4'], ['-3/64','-1/6','5/144']);
  assert.deepEqual(table['1/2'], ['-1/16','-1/6','1/36']);
}
{
  const r = json('charge-moments');
  assert.equal(r.manifest_sha256, json('charge-hosts').manifest_sha256);
  assert.deepEqual(r.receiver, [52,56]);
  assert.deepEqual(r.sources, [[1,3],[10,11],[25,66]]);
  assert.deepEqual(r.archived_shot, [0,0,0]);
  assert.deepEqual(r.first_impulse, ['0','1/2673','209/247860']);
  assert.deepEqual(r.conditioning.map(x => x.det_mod_101), [33,41,40,4]);
  assert.equal(r.counts_2_to_17.length, 16);
  for (const [name, ratio, residual] of [
    ['registered','1','0'], ['quarters','1/4','729/256'], ['halves','0','81/16'],
  ]) {
    assert.equal(r.checks[name].first_ratio, ratio);
    assert.deepEqual(r.checks[name].sources.map(x => x.residual), Array(3).fill(residual));
  }
  assert.deepEqual(r.checks.tied.sources, r.checks.registered.sources);
  assert.notEqual(r.checks.tied.mixed12, r.checks.registered.mixed12);
  assert.equal(r.checks.mixed.sources[0].residual, '243/16');
}
{
  const { manifest_sha256, primary, prepared, delivery, counts } = json('charge-hosts');
  assert.equal(manifest_sha256, 'af8af2c44fbe1e488c101cc5c00c36b556d5525c22e1cf24106615b139a4c7f3');
  assert.deepEqual([primary.initial_thirds, primary.settled_thirds], [-46, -46]);
  assert.deepEqual(Object.values(prepared).map(p => [p.total_load, p.layout[2].length, p.quarter_control.C]),
    [[80,3,36],[79,3,39],[80,9,42]]);
  assert.deepEqual(prepared.B.exhaustive_schedule, [[35,1,18]]);
  assert.equal(counts.tested, 376200);
  assert.equal(counts.feasible.length, 44);
  assert.deepEqual([...new Set(counts.feasible.map(row => row.slice(3,5).join(',')))].sort(), ['0,1','1,0']);
  assert.equal(delivery.parked_route.at(-1), 79);
  assert.deepEqual(delivery.orders.map(row => row.slice(-2)), [[0,-3],[-3,0],[0,-3],[-3,0]]);
}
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
  const data = json('charged-spread');
  assert.equal(data.lead, json('charged-reversal').lead);
  assert.equal(data.rest_energy, null);
  assert.equal(data.balanced.prior, '-3/2');
  assert.equal(data.balanced.stationary, '-' + data.balanced.radiation);
  for (const record of Object.values(data.cases)) {
    const [[x,y],[a,b]] = record.rates.map(pair => pair.map(p => 2*p-1));
    const variance = -4.5 * Math.log(Math.hypot(a,b));
    assert.ok(Math.abs(record.mean + 3*Math.atan2(y,x)) < 1e-9);
    assert.ok(Math.abs(record.variance - variance) < 1e-9);
    assert.ok(Math.abs(record.deviation - Math.sqrt(variance)) < 1e-9);
  }
  assert.equal(Math.abs(data.cases.balanced.mean), 0);
  assert.equal(data.cases.balanced.deviation.toFixed(6), '0.412918');
}
{
  const {rim,trials} = json('charged-walls');
  assert.equal(Object.keys(trials).length,16);
  const value = s => {
    const [a,b=1] = s.split('/').map(Number);
    return a/b;
  };
  for (const [word, trial] of Object.entries(trials)) {
    let cost = 0;
    const hits = {};
    for (let i=0; i<4; i++) {
      const delta = 3*(word[(i+1)%4]-word[i]);
      if (delta) hits[rim[5*i+1]] = delta;
      if (word[i]==='1') cost += (value(trials['0000'].stationary_contacts[i])+value(trial.stationary_contacts[i]))/12;
    }
    assert.deepEqual(trial.hits,hits);
    assert.ok(Math.abs(cost-value(trial.excess))<1e-12);
  }
  assert.equal(trials['0010'].excess,trials['1010'].excess);
}
{
  const d = json('reverse-delivery');
  assert.equal(d.lead, 79044661257994);
  assert.equal(d.single_rest_energy, null);
  assert.equal(Object.keys(d.bank.pairs).length, 9);
  assert.ok(!d.bank.pairs['02']);
  const angle = ([x,y]) => Math.atan2(1-2*y, 2*x-1);
  const phase = pair => -(angle(pair[0])+angle(pair[1]))/2;
  const gain = phase(d.bank.loop)/54;
  const key = (i,j) => [i,j].sort().join('');
  const dist = (i,j) => {
    const p = d.bank.pairs[key(i,j)];
    return p.write_squared - phase(p.xy)/gain;
  };
  const gap = [1,5,6].reduce((s,j)=>s+dist(2,j)-dist(0,j),0)*9*gain/16;
  assert.ok(Math.abs(gap-1/28)<1e-10);
  assert.ok(Math.abs(gap-1.5*(angle(d.held[1])-angle(d.held[0])))<1e-10);
  assert.ok(Math.abs(3*phase(d.held)-1/14)<1e-10);
  assert.deepEqual(d.common,d.held);
  assert.ok(Math.abs(1.5*(angle(d.receiver_only[1])-angle(d.receiver_only[0]))-5/42)<1e-10);
}
{
  const arrival = json('empty-arrival');
  assert.equal(arrival.rest_energy, null);
  const a = arrival.vacancy_delay_nine;
  assert.deepEqual(a.all_sites, a.field_only);
  assert.ok(a.receiver_only.Y > a.field_only.Y + 0.12);
  for (const [key, gap, phase] of [['024','0','0'], ['015','1/6','-1/2'], ['123','-1/6','1/2']]) {
    const c = arrival.cases[key];
    assert.equal(c.stationary_work, gap);
    assert.equal(c.vacancy_control[2], 0);
    assert.equal(c.paths.return.final.lower, 1553777122);
    for (const bias of [-3, 0, 3]) {
      assert.equal(c.tests.return[9][bias].phase, phase);
      assert.equal(c.tests.return[9][bias].visibility, 1);
      assert.ok(c.tests.direct[9][bias].visibility < 1);
    }
  }
}
{
  const circuit = json('charge-circuit');
  assert.equal(circuit.rest_energy, null);
  assert.equal(circuit.sites[0], 1553777120);
  const { returned, minimum } = circuit.measurements;
  assert.deepEqual(returned.final, minimum.final);
  for (const r of [returned, minimum]) {
    assert.equal(r.transported_thirds, -3);
    assert.equal(r.excess_at_end, '0');
    assert.equal(r.visibility, 1);
  }
  assert.deepEqual([returned.exchanges, minimum.exchanges], [10, 36]);
  assert.deepEqual([returned.peak, minimum.peak], ['2/3', '7/36']);
  const { spoke } = circuit.extra_price_controls;
  assert.deepEqual(spoke.field_only, spoke.extra_on_lower);
  assert.ok(spoke.field_only.Y - spoke.extra_on_screen.Y > 0.013);
}
{
  const pair = json('screened-pair');
  assert.equal(pair.single_rest_energy, null);
  assert.equal(pair.apparatus.sites[0], 1553777120);
  assert.deepEqual(pair.census.map(c => c.placements), [840, 1260]);
  assert.deepEqual(pair.records.map(r => r.B), ['0','0','0','-1','-1']);
  assert.equal(pair.records[1].stationary, '5/24');
  assert.equal(pair.records[4].stationary, '1/6');
  assert.equal(pair.records[4].circulation, '1/24');
  assert.equal(pair.records[1].stored, pair.records[4].stored);
}
{
  const copies = json('charged-copies');
  assert.equal(copies.lead, json('charged-spread').lead);
  assert.equal(copies.rest_energy, null);
  const num = s => {
    const [x, d=1] = s.split('/').map(Number);
    return x/d;
  };
  for (const layout of [copies.separated, copies.connected]) {
    const weights = [10816,-23439,20277,-9477,2187];
    const [a,b] = layout.trials['10'].change.map(values =>
      values.reduce((sum,x,i) => sum + num(x)*weights[i], 0)/364);
    assert.ok(Math.abs((3-a-b)/6-num(layout.trials['11'].radiation))<1e-12);
    assert.ok(Math.abs(b/6+num(layout.interaction))<1e-12);
  }
  assert.equal(copies.separated.joint_prediction, '1/12');
  assert.equal(copies.connected.joint_prediction, '7/52');
}
{
  const data = json('charged-reversal');
  assert.equal(createHash('sha256').update(bytes('charged-reversal')).digest('hex'), '50187020294800389c9f5aec79d8840a743231c9dd68d9f740632756ed59d659');
  assert.equal(data.lead, json('charged-support').phases.lead);
  assert.equal(data.rest_energy, null);
  for (const [name, entry] of Object.entries(data.cases)) {
    const z = entry.rates.map(([x,y]) => [2*x-1, 2*y-1]);
    const [u,v,w] = z.map(pair => -Math.log(Math.hypot(...pair)));
    const r = v/u - 2;
    if (name === 'added_loop') {
      assert.ok(w - u*(1+r)**2 > 7e-5);
      assert.equal(entry.stationary, null);
      continue;
    }
    close(w, u*(1+r)**2);
    const [a,b] = z.map(([x,y]) => Math.atan2(y,x));
    const price = 3*(r*a-b)/(2-r);
    const radiated = 3*u*Math.sqrt((2+r)/(2-r));
    close(price, {H:-1/12, B:1/28, other_lower_moved:5/84,
      local_extra:-1/30, common_load_extra:-1/12}[name]);
    close(radiated, 1/14);
    entry.third_predicted.forEach((x,i) => close(x, entry.rates[2][i]));
  }
}
{
  const {phases, pairs} = json('charged-support');
  const value = s => { const [n,d = 1] = s.split('/').map(Number); return n / d; };
  assert.equal(createHash('sha256').update(bytes('charged-support')).digest('hex'),
    '750e88b83da228d5a40d2e3ac295a54de4fd7659c1d3048248aec23ee4ed0ff5');
  for (const p of [phases,pairs]) {
    assert.equal(p.lead, json('charged-phase').lead);
    assert.equal(p.manifest_sha256, large);
    assert.equal(p.input_sha256, phases.input_sha256);
  }
  assert.deepEqual(phases.with_order_mark,[.5,.5]);
  assert.equal(phases.rest_energy,null);
  assert.equal(phases.results.length,5);
  for (const [i,r] of phases.results.entries()) {
    const panel = pairs.panels[i];
    assert.deepEqual(r.additional_face,panel.extra);
    assert.equal(r.direct,panel.stationary_excess);
    const faces = [...phases.base_faces,...r.additional_face];
    assert.equal(r.ports.length,5);
    const raw = 3*sum(r.ports.map(p=>Math.atan2(2*p.Y-1,2*p.X-1)));
    close(raw,r.uncorrected);
    const turns = faces.map((_,k)=>-3*sum(r.ports.map(p=>value(p.early[k])-value(p.late[k]))));
    // Check the solution of the loop equations by multiplying it back.
    const weights = i === 1 ? [-3,-1,-3,-14].map(x=>x/78) : faces.map(()=>0);
    const next = (f,x,y) => f[(f.indexOf(x)+1)%f.length] === y && f.includes(x);
    for (const [k,f] of faces.entries()) {
      close(turns[k],r.turns[k]);
      const dot = g => sum(f.map((x,j)=>{
        const y = f[(j+1)%f.length];
        return Number(next(g,x,y))-Number(next(g,y,x));
      }));
      close(sum(faces.map((g,j)=>dot(g)*weights[j])), turns[k]);
    }
    const correction = sum(turns.map((x,k)=>x*weights[k]))/36;
    close(correction,value(r.correction));
    close(raw+correction,r.recovered);
    close(r.recovered,value(r.direct));
    close(value(panel.minimum)-value(panel.remaining),value(panel.shortfall));
  }
  assert.deepEqual(pairs.panels.map(p=>p.within_budget),[24,134,189,4,189]);
  assert.deepEqual(pairs.panels.map(p=>p.partner),[0,2,9,0,14]);
  assert.ok(pairs.panels.every(p=>p.both===0));
  close(Math.min(...pairs.panels.map(p=>value(p.shortfall))),1/63);
  assert.deepEqual([pairs.reference[pairs.source],pairs.reference[pairs.second]],[0,-3]);
  assert.ok(pairs.accepting_one.length===13 && pairs.accepting_one.every(n=>n>0));
  assert.equal(pairs.excluding_pairs.length,3);
  assert.deepEqual(pairs.excluding_pairs[0],[1553752664,1553752999]);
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

// Cross-check compact follow-ups without the research checkout. Source replay
// and the full electric-moment inversion remain in the pinned research tools.
function verifyRemoteReadings(r, prior, camera) {
  assert.equal(r.schema, 'oph.observer-census.remote-readings.v1');
  assert.equal(r.release, prior.release);
  assert.match(r.revision, /^[a-f0-9]{40}$/);
  const folders = {
    '04': ['charge_release','coverage/bounds.json','coverage/prediction.json','electric.json','verdict.json'],
    '13': ['silent_exit','receipt.json'],
    '14': ['common_reference','floor/fixed/fixed.json','floor/floors.json','record.json'],
    '23': ['free_scale','comparison.json','records.json'],
  };
  assert.deepEqual(Object.keys(r.rows).sort(), Object.keys(folders).sort());
  for (const [k, [folder, ...files]] of Object.entries(folders)) {
    const row = r.rows[k];
    assert.equal(row.source, 'https://github.com/FloatingPragma/observer-patch-holography/tree/' +
      r.revision + '/model/candidate_laws/reciprocal_seam/openwave/row_' + k + '/' + folder);
    assert.ok(row.scope && row.preparation && row.apparatus && row.controls);
    assert.equal(row.level, prior.rows[k].level);
    assert.equal(row.manifest_sha256, prior.rows[k].manifest_sha256);
    assert.deepEqual(Object.keys(row.inputs).sort(), files);
    for (const value of Object.values(row.inputs)) assert.match(value, /^[0-9a-f]{64}$/);
  }
  const {'04': m, '13': g, '14': c, '23': p} = r.rows;
  const q = (s) => { const [a,b=1] = s.split('/').map(Number); return a/b; };
  const within = (a,b,tol) => assert.ok(Number.isFinite(a) && Math.abs(a-b) < tol, a+' vs '+b);
  assert.equal(m.sphere_sha256, g.sphere_sha256);
  assert.equal(m.contacts.length, 3);
  for (const [i, x] of m.contacts.entries()) {
    const before = prior.rows['04'].results[i];
    assert.deepEqual(x.owners, before.owners);
    assert.equal(x.seam, before.seam);
    close(x.angle, 1/12 + x.incoming/18);
    close(x.angle, Math.atan2(x.contrast[1], x.contrast[0]));
  }
  const z = Math.hypot(...m.contacts[0].contrast), a = m.two_setting, fake = m.counterfeit;
  within(a.amplitude, z, 1e-10);
  assert.ok(z-a.error > a.contrast_floor && a.contrast_floor*(1+.05468*a.theta_upper) > 1);
  assert.ok((1+(1-.614*a.theta_upper)**2)/2 > a.retention_floor && a.retention_floor >= .94048);
  close(fake.theta, fake.scale/12);
  within(fake.contrast, z**fake.scale * Math.cos(fake.theta + fake.scale*fake.shift/18), 3e-11);
  assert.ok(fake.contrast > .99142 && fake.theta > .09);
  const h = m.receiver;
  assert.deepEqual([h.owners,h.distance,h.settings,h.first,h.last], [[52,56],7,1353,177,262094]);
  assert.deepEqual([h.phase_error,h.moment_error,h.residual,h.filter_caps], [1e-12,1e-6,1e-8,[67,21]]);
  const error = (cap, L) => cap*h.moment_error +
    26*(2*L+.5)*(h.residual + 2*262144*h.phase_error*cap);
  assert.equal(m.selection, 3/8);
  for (const name of ['compensated','raw','marked','uniform']) {
    const b = m.banks[name];
    close(m.selection * b.blank, b.total);
    for (const k of ['one','blank']) {
      const range = b['range_'+k];
      assert.ok(0 <= range[0] && range[0] <= b[k] && b[k] <= range.at(-1) && range.at(-1) <= 1);
    }
    assert.ok(b.vacuum >= 0 && b.vacuum+b.one <= 1);
    if (name === 'uniform') {
      assert.deepEqual([b.witness,b.lower,b.error,b.trace,b.trace_upper], [null,null,null,null,null]);
      continue;
    }
    // The occupancy bound must hold using its own error, before using
    // that bound in the witness. Allow for the two tabulation precisions.
    const [wCap,lCap] = h.filter_caps;
    const excess = b.trace_upper - b.trace - error(lCap, b.trace_upper);
    assert.ok(excess > -6e-9 && excess < 1.06e-7);
    const err = error(wCap, b.trace_upper);
    within(b.error, err, 1.01e-7);
    assert.ok(b.witness-err-b.lower > -6e-9 && b.witness-err-b.lower < 1.06e-7);
  }
  assert.ok(m.banks.compensated.lower > .013654 && m.banks.raw.lower > 0 && m.banks.marked.witness < 0);
  assert.ok(m.banks.compensated.range_one[0] > .99 && m.banks.raw.one < .81);
  assert.deepEqual(m.packets.map(x=>x.wait), [0,1,7,13,150,151,1024,262144]);
  for (const t of m.packets) {
    close(t.matched, m.packets[0].matched);
    assert.ok(t.matched > .99 && t.matched <= m.banks.compensated.one);
  }
  assert.ok(m.packets[4].fixed < .021 && m.packets[4].reverse < .037);
  verifyCoverage(m, r.release, q);

  const {neutral,positive} = g.population;
  for (const x of [neutral,positive]) {
    assert.equal(x.no_upper+x.gradient+x.integer+x.delivered, x.total);
    assert.equal(x.total, 81);
  }
  assert.deepEqual([neutral.delivered, positive.delivered, positive.integer], [3,0,1]);
  close(q(g.conditional), g.routes.length/neutral.total);
  close(q(g.overall), q(g.conditional)*q(g.selection));
  assert.equal(g.selection, '1/108');
  assert.deepEqual([g.wait,g.early_wait,g.opening], [5202,241,[[37,78],[6,20]]]);
  assert.deepEqual(g.routes.map(x=>x.record), [34,43,52]);
  for (const x of g.routes) {
    const occupied = new Set(g.sites);
    assert.equal(x.travel[0][0], x.upper_from);
    assert.deepEqual(x.travel.map(v=>v[0]).sort((a,b)=>a-b), [10,11,36]);
    assert.deepEqual(x.travel.map(v=>v.at(-1)), [12,16,19]);
    let moves = g.opening.length;
    for (const path of x.travel) for (let i=1; i<path.length; i++) {
      assert.ok(occupied.delete(path[i-1]) && !occupied.has(path[i]));
      occupied.add(path[i]);
      moves++;
    }
    assert.equal(x.bookings, moves);
    assert.deepEqual(occupied, new Set([...g.detectors.groups.flat(),7]));
    assert.ok(x.peak_upper < 0 && x.instant_lower > .13 && x.delivery_lower > x.gradient);
    assert.ok(x.launch+x.peak_upper >= x.delivery_lower-1e-11);
    assert.equal(x.early_upper < 0, x.record === 52);
  }
  assert.ok(g.barrier.minimum-q(g.barrier.gradient_squared) > g.barrier.norm_sum_upper**2);
  const dt = g.detectors;
  const across = [[0,1],[2,1],[1,0],[1,2]];
  assert.equal(sum(across.map(([i,j])=>dt.send[i].length*dt.listen[j].length)), dt.contrasts);
  assert.equal(dt.contrasts, 34);
  assert.deepEqual(dt.listen[1], prior.rows['13'].dissolved.geometry.all_A_readings);
  close(q(dt.active.first), -2/15);
  assert.ok(q(dt.active.persistent) < -.1 && q(dt.expanded.persistent) > .1);

  const clock = prior.rows['14'];
  assert.equal(c.clock_sha256, clock.inputs['clock.json']);
  assert.equal(c.camera_sha256, clock.camera_record_sha256);
  close(q(c.minimum), 11/36-4/27);
  const upper = [];
  assert.equal(c.layouts.length, 2);
  for (const [i, row] of c.layouts.entries()) {
    const saved = camera.layouts[i];
    assert.deepEqual(row.sites, saved.sites);
    // Camera records use row numbers. The earlier control reports offsets.
    const origin = saved.offsets.at(-1)-saved.probe;
    assert.deepEqual(row.probes.map(p=>p.probe+origin), clock.layouts[i].probes);
    assert.deepEqual(row.probes.map(p=>p.clock_P_minus_N), clock.layouts[i].delta);
    const [lo,hi] = row.gradient_pair_N_minus_P;
    assert.ok(q(c.minimum)<lo && lo<=hi && row.means_control[1]<lo);
    for (const probe of row.probes) {
      close(q(probe.tree_return)-q(row.tree_pair_N_minus_P), q(probe.clock_P_minus_N));
      for (const bounds of [probe.gradient_N_minus_P,probe.cross_layout]) {
        assert.ok(bounds[0]<=bounds[1] && bounds[1]<-.0209);
        upper.push(bounds[1]);
      }
    }
  }
  close(c.common_offset_gap_lower, -Math.max(...upper));
  assert.ok(c.floors.scope && c.floors.layouts.length === 2);
  for (const [i, t] of c.floors.layouts.entries()) {
    const [n, b, gap] = t.nine;
    assert.equal(t.name,c.layouts[i].name);
    close(n-b,gap);
    within(t.quarter_gap,gap-.25,5.1e-9);
    within(t.charged_gap,gap-t.average,5.1e-9);
    within(t.positive_eight[1]-b,t.average,5.1e-9);
    assert.ok(0 < t.minimum_increment && t.minimum_increment < gap && gap < t.average);
    assert.equal(t.owners.length,6);
    assert.equal(t.owners[0],9);
    within(t.neutral[0],n,5.1e-9);
    within(t.positive_three[0],b,5.1e-9);
    within(t.positive_eight[0],b,5.1e-9);
    assert.equal(t.turn,i+4);
    for (let j=0; j<6; j++) {
      if (j) for (const series of [t.owners,t.neutral,t.positive_three,t.positive_eight]) {
        assert.ok(series[j]>series[j-1]);
      }
      within(t.gap_three[j],t.neutral[j]-t.positive_three[j],1.51e-8);
      within(t.gap_eight[j],t.neutral[j]-t.positive_eight[j],1.51e-8);
      assert.ok(t.gap_eight[j] > 0 && t.gap_eight[j] >= t.gap_three[j]);
      assert.equal(Math.sign(t.gap_three[j]),j<t.turn ? 1 : -1);
    }
    // A return chosen before disclosing the charge word must use one
    // fixed mean P price. Opening clocks have their own choice of return.
    assert.deepEqual(t.fixed.map(x=>x.count),[3,4,8]);
    assert.equal(t.positive_fixed.length,8);
    assert.equal(t.fourth_owner,1553016906);
    assert.equal(t.fourth_clock,['-5/9','-35/54'][i]);
    assert.equal(t.fourth_visibility_ppm,533360);
    const openings = [...c.layouts[i].probes.map(p=>-q(p.clock_P_minus_N)),q(t.fourth_clock)];
    for (const x of t.fixed) {
      const least = Math.min(...t.positive_fixed.slice(0,x.count));
      assert.equal(x.fixed_index,t.positive_fixed.indexOf(least));
      within(x.fixed,t.neutral[5]-least,1.51e-8);
      within(x.gain,x.conditional-x.fixed,1.51e-8);
      assert.ok(x.fixed<0 && x.gain>0);
      assert.equal(Math.sign(x.conditional),x.count===3 ? -1 : 1);
      if (x.count===3) close(x.conditional,t.gap_three[5]);
      if (x.count===8) {
        close(x.conditional,t.gap_eight[5]);
        assert.deepEqual([x.best_fixed_clock,x.best_conditional_clock],[null,null]);
      } else {
        close(q(x.best_fixed_clock),Math.max(...openings.slice(0,x.count)));
        assert.ok(q(x.best_fixed_clock)<=q(x.best_conditional_clock) && q(x.best_conditional_clock)<0);
      }
    }
  }
  assert.equal(c.complete.manifest_sha256, g.manifest_sha256);
  assert.equal(c.complete.launch_sha256, g.launch_sha256);
  assert.equal(c.complete.paths, 10*9/2);
  assert.ok(c.complete.loop.initial===6 && Math.abs(c.complete.loop.weighted)<c.complete.max_bias);
  for (const [i, layout] of c.complete.layouts.entries()) {
    const [n,b] = layout.neutral_positive;
    assert.ok(layout.contrast[0]>0 && layout.contrast[0]>=n.interaction[0]-b.interaction[1]-1e-8);
    assert.ok(layout.contrast[1]<=n.interaction[1]-b.interaction[0]+1e-8);
    assert.ok(i===0 ? n.whole[1]<b.whole[0] : n.whole[0]>b.whole[1]);
  }

  assert.deepEqual(p.birth, prior.rows['23'].birth);
  assert.equal(p.wait, p.slots+2*p.guard);
  assert.deepEqual(p.comparisons.map(x=>x.after), [null,0,32,64,128]);
  within(p.free_radians_per_record, 1/36, 1e-10);
  for (const x of p.comparisons) {
    const r = x.after;
    const response = (s) => r === null ? 1 : 1-2*Math.exp(-r*s)/(1+Math.exp(-p.slots*s/2));
    assert.equal(x.normalized_response.length, p.rates_per_record.length);
    p.rates_per_record.forEach((s,j)=>within(x.normalized_response[j],response(q(s)),2e-9));
    within(x.phase_adjacent, (r===0 ? -4 : 4)/36, 1e-9);
    within(x.phase_separated, r===null ? 4/36 : 0, 1e-9);
    assert.equal(x.distinct_single,r===null ? 1 : 2);
    assert.equal(x.signed_wait,r===null ? p.wait : 2*p.guard);
    if (r===null) assert.equal(x.half_per_record,null);
    else {
      assert.deepEqual(x.unprobed,p.comparisons[1].unprobed);
      within(response(x.half_per_record),r===0 ? -.5 : .5,1e-8);
    }
  }
}
// Lower bounds concern only the compensated ensemble and the two selected
// modes. The collector forecast is a separate calculation for each launch.
function verifyCoverage(m, release, q) {
  const {bounds:b,prediction:p} = m.coverage;
  const bank = m.banks.compensated, matrix = b.matrix;
  for (const data of [b,p]) {
    assert.equal(data.release,release);
    assert.equal(data.manifest_sha256,m.manifest_sha256);
    assert.equal(data.level,m.level);
    assert.equal(data.electric_sha256 ?? data.source_sha256,m.inputs['electric.json']);
    assert.deepEqual(data.owners ?? data.listener,m.receiver.owners);
  }
  assert.equal(b.witness_lower,bank.lower);
  assert.equal(b.trace_upper,bank.trace_upper);
  assert.equal(b.weights_floor.length,26);
  assert.ok(b.weights_floor.every(v=>Number.isSafeInteger(v) && v>0));
  const missing = b.unit-sum(b.weights_floor);
  assert.ok(missing>=0 && missing<=26 && q(b.allowed_intensity_error)===1e-7);
  const A = matrix.a_bounds.map(q), B = matrix.b_bounds.map(q);
  const [f,g] = p.gram_eigenvalues, tol = q(b.allowed_intensity_error);
  assert.deepEqual([A,B], [[.08568,.08569],[.06430,.06431]]);
  assert.ok(A[0]+tol<g && g<A[1]-tol && B[0]+tol<f && f<B[1]-tol);
  assert.equal(p.cap,A[1]);
  assert.equal(matrix.minor_scale,1e15);
  assert.deepEqual(matrix.minors_floor,[46257994202601,1132672025019,453052,61]);
  const gamma = q(matrix.gamma), beta = q(matrix.beta), cap = q(b.single_cap);
  const alpha = 1-gamma, tau = .572, eta = q(b.multi_cap);
  assert.deepEqual([gamma,beta,cap],[.0928,.0604,.02866]);
  assert.ok(A[1]/(A[1]+B[0])<tau);
  close(eta,alpha*(1+tau)-1);
  const corners = [];
  for (const a of A) for (const h of B) {
    assert.ok((cap+alpha*tau*a)*(cap+alpha*tau*h)>alpha**2*a*h);
    corners.push([beta**2+beta*gamma*(a+h)+(2*gamma-1)*a*h,
      beta*(1+gamma)+2*gamma*a+(2*gamma-1)*h, beta*(1+gamma)+2*gamma*h+(2*gamma-1)*a]);
  }
  for (const i of [0,1,2]) {
    const v = q(matrix.coefficients_min[i]);
    assert.ok(v>0);
    close(v, Math.min(...corners.map(row=>row[i])));
  }
  const W = .013654, L = .019096, net = W-eta*L;
  assert.ok(W<bank.lower && L>=bank.trace_upper && net>0 && W/L<2*alpha-1);
  const floor = x => Math.floor(x*1e4)/1e4;
  assert.equal(b.nonempty_floor,floor(W/beta));
  assert.equal(b.one_in_pair_floor,floor(net/cap));
  assert.equal(b.filter_success_floor,floor(net/((2*alpha-1-eta)*A[1])));
  assert.equal(b.bell_overlap_floor,floor((1+W/L)/(2*alpha)));
  assert.equal(q(p.one_moved),m.selection);
  assert.deepEqual(Object.keys(p.results).sort(),['compensated','marked','uncompensated']);
  for (const [name,t] of Object.entries(p.results)) {
    const old = m.banks[name==='uncompensated' ? 'raw' : name];
    const x = t.given_release, bell = t.bell_given_filter_success;
    close(t.blank_given_one_moved,old.blank);
    close(t.release_per_triple,t.blank_given_one_moved*m.selection);
    close(t.release_per_triple,old.total);
    assert.ok(0<x.filter_success && x.filter_success<=x.one && x.one<=x.nonempty && x.nonempty<=1);
    close(x.filter_success*p.cap,t.s1);
    close(2*t.s1*bell,t.t1);
    close(x.filter_success*bell,x.filter_and_bell);
    for (const k of ['nonempty','one','filter_success','filter_and_bell'])
      close(x[k]*t.release_per_triple,t.per_prepared_triple[k]);
    assert.ok(bell>0 && bell<=1);
    assert.equal(bell<.5,name==='marked');
    if (name==='compensated') {
      assert.ok(x.nonempty>=b.nonempty_floor && x.one>=b.one_in_pair_floor);
      assert.ok(x.filter_success>=b.filter_success_floor && bell>=b.bell_overlap_floor);
    }
  }
}
{
  const r = json('remote-readings'), prior = json('release-comparisons'), camera = json('three-groups');
  verifyRemoteReadings(r, prior, camera);
  // Check that plausible edits to each headline inference are rejected.
  for (const mutate of [
    rows=>{ rows['04'].banks.compensated.lower += .0001; },
    rows=>{ rows['04'].banks.raw.total = rows['04'].banks.raw.blank; },
    rows=>{ rows['04'].coverage.bounds.one_in_pair_floor += .0001; },
    rows=>{ rows['04'].coverage.prediction.results.marked.bell_given_filter_success = .95; },
    rows=>{ rows['13'].routes[0].travel[0].pop(); },
    rows=>{ rows['14'].layouts[0].probes[0].gradient_N_minus_P[1] *= -1; },
    rows=>{ rows['14'].floors.layouts[1].gap_three[5] *= -1; },
    rows=>{ const t = rows['14'].floors.layouts[0].fixed[1]; t.fixed = t.conditional; },
    rows=>{ rows['23'].comparisons[2].half_per_record *= 2; },
  ]) {
    const changed = structuredClone(r);
    mutate(changed.rows);
    assert.throws(()=>verifyRemoteReadings(changed,prior,camera), assert.AssertionError);
  }
  console.log('Verified the 52–56 witness budget, three delivered routes, six companion comparisons and five timing controls.');
}

// A different Level 1 preparation keeps the material location readable.
function verifyPriceSpectrum(r) {
  assert.equal(r.schema, 'oph.observer-census.price-spectrum.v1');
  assert.equal(r.archived, false);
  assert.equal(r.level, 1);
  assert.equal(r.release, '20261203-electric-seams-v1');
  assert.equal(r.seed, 2026120113);
  assert.equal(r.manifest_sha256, 'af8af2c44fbe1e488c101cc5c00c36b556d5525c22e1cf24106615b139a4c7f3');
  assert.equal(r.source_path, 'model/candidate_laws/reciprocal_seam/openwave/row_23/price_spectrum');
  assert.deepEqual(r.contacts, [[1,3],[10,11],[25,66]]);
  assert.deepEqual(r.receiver, [52,56]);
  assert.equal(r.location.length, 4);
  for (const [coin,collar,shift,left,right,rest,swapped] of r.location) {
    assert.ok([0,1].includes(coin) && collar === 2 && [0,3].includes(shift));
    assert.equal(rest, left);
    assert.equal(swapped, right);
    assert.notEqual(rest, swapped);
  }
  assert.equal(r.unit, 1e12);
  assert.deepEqual(r.probes.map((p) => p.q), [1,-3]);
  assert.equal(r.hold.length, 14);
  assert.equal(r.hold.at(-1), 1103);
  assert.equal(r.exact_coverage.appointment_rank, 53);
  assert.deepEqual(r.exact_coverage.cyclic, [26,26,26,26]);
  assert.equal(r.settings, 171);
  assert.ok(r.constant_max_gain_error < 2.9e-9 && r.max_normalized_error_first_price_to_held < 1.3e-11);
  assert.equal(r.lines.length, 26);
  let previous = 0;
  for (const [phi,residue,gain,phase,error,blur,ideal] of r.lines) {
    assert.ok(phi > previous && phi < Math.PI && residue > .00009869);
    previous = phi;
    assert.ok(Math.hypot(gain-1,phase) <= error + 2e-11 && error < 2.9e-9);
    close(Math.cos(phi),ideal);
    assert.ok(Math.abs(blur-ideal) < 2.8e-9);
  }
  assert.ok(r.lines[8][5]**2 > .5 && r.lines[9][5]**2 < .5);
  for (const {q,last} of r.probes) {
    assert.equal(last.length, 8);
    for (const [e,w] of last) assert.ok(Math.abs(18*w - 2*q*e - q*q*r.unit) <= 12);
  }
  for (let source = 0; source < 3; source++) {
    const crossed = r.probes.map(({q,last}) => {
      const mean = (column) => sum(last.map((v,i) => v[column]*(2*r.bits[i][source]-1))) / (4*r.unit);
      close(mean(0)/3, 3*mean(1)/q);
      return [mean(0)/3, 3*mean(2)/q];
    });
    close(crossed[0][0],crossed[1][0]);
    close(crossed[0][1],crossed[1][1]);
  }
}
{
  const prices = json('price-spectrum');
  verifyPriceSpectrum(prices);
  for (const alter of [
    r => { r.lines[0][5] = 1; },
    r => { r.location[0][5] = r.location[0][6]; },
    r => { r.probes[0].last[0][1] += 1000; },
    r => { r.probes[1].last[7][2] += 1000; },
  ]) {
    const changed = structuredClone(prices);
    alter(changed);
    assert.throws(() => verifyPriceSpectrum(changed), assert.AssertionError);
  }
  console.log('Verified 26 timed price comparisons and the final probe readings at 52–56.');
}

function checkGroupControls(extra) {
  const selected = json('selected-split'), work = extra.work, ring = extra.ring;
  const w = work.record, r = ring.record, prices = w.selected_positive;
  assert.equal(extra.schema, 'oph.observer-census.group-controls.v1');
  assert.equal(extra.archived, false);
  assert.equal(extra.release, selected.release);
  assert.equal(work.free_binding, null);
  assert.equal(ring.rest_mass_order, null);
  assert.equal(w.level1_manifest_sha256, selected.level1_manifest_sha256);
  assert.equal(r.enrollment.manifest_sha256, large);
  assert.equal(prices.detector_sha256, selected.receipt_sha256);
  assert.equal(prices.split_given_herald, selected.given_herald);
  assert.equal(prices.split_including_herald, selected.including_herald);
  assert.equal(BigInt(w.denominator) % BigInt(w.modulus), 0n);
  assert.equal(BigInt(w.modulus).toString(2).length, 55);
  for (const [s, count] of [[w.neutral,84],[w.positive,3]]) {
    assert.equal(s.split_groups, count);
    assert.equal(sum(s.maximum_support_histogram.map(([,n])=>n)), count);
    assert.equal(Math.max(...s.maximum_support_histogram.map(([v])=>5+3*v/81)), s.score_at_most);
    assert.equal(s.score_at_most, 7);
  }
  const gains = new Map(prices.gain_after_first_and_second_by_output);
  const [base,gap] = work.register_levels, blank = work.blank_mean;
  const ratio = (s) => { const [n,d] = s.split('/').map(Number); return n/d; };
  const norm = sum(selected.weights.map(([,v])=>v*v));
  assert.equal(base,0);
  assert.equal(gap,.436);
  assert.equal(gains.size,selected.weights.length);
  assert.equal(work.ceiling_sigma,.2158);
  let upper = 0, lower = 0, bins = 0, pairs = 0;
  const levelAngle = (gain) => Math.asin(Math.sqrt((blank+gain)/gap));
  const final = (i) => gains.get(i)[1].map((x)=>x/prices.price_scale);
  for (const [i,v] of selected.weights) {
    for (const bounds of gains.get(i)) {
      assert.ok(bounds[0] <= bounds[1]);
      assert.ok(bounds[0] >= -prices.price_scale/1e6);
      assert.ok(blank+bounds[1]/prices.price_scale <= gap);
    }
    const [a,b] = final(i);
    for (const [j,y] of selected.weights) {
      // Four ternary coordinates, exactly one changed by a detector swap.
      if ([1,3,9,27].filter((d)=>Math.floor(i/d)%3 !== Math.floor(j/d)%3).length !== 1) continue;
      const [c,d] = final(j), term = v*y/norm;
      const distance = Math.max(0, a-d, c-b);
      upper += term / Math.hypot(1, distance/(2*work.ceiling_sigma));
      lower += term * Math.cos(Math.max(levelAngle(b)-levelAngle(c), levelAngle(d)-levelAngle(a)));
      if (distance <= .08) bins += term;
      pairs++;
    }
  }
  const s = prices.score_bounds;
  lower *= ratio(selected.visibility_lower);
  assert.equal(pairs,432);
  assert.ok(upper < 7 && lower > 7);
  for (const [exact,bound] of [[upper,s.sigma_at_most_02158_upper],
      [lower,s.two_levels_0_and_0436_lower],[bins,s.orthogonal_at_gap_above_008_upper]]) {
    assert.ok(Math.abs(exact-bound/prices.score_scale) < 1.1e-9);
  }
  assert.equal(ring.travel_hand_actions,2**33);
  for (const [index,values] of r.integer_currents.entries()) {
    const mean = sum(values.map((x,j)=>r.durations[j]*x))/8;
    close(mean,-1.5*index);
    close(sum(values.map((x,j)=>r.durations[j]*(x-mean)**2))/8,1/4);
  }
  assert.deepEqual(r.readings.map((row)=>row.duty_twice),[2,1]);
  for (const row of r.readings) {
    const price = row.ring_x1e12[0]/1e12, leg = row.duty_twice/4;
    close(price-leg,row.whole_x1e12[0]/1e12);
    close(price-.25,row.ring_minus_quarter_x1e12[0]/1e12);
    assert.ok(price > 0 && price < Math.min(.25,leg));
    for (const [i,j] of [[1,1],[2,1],[1,0],[0,1]]) {
      const counter = row.counts['ring'+i+'_leg'+j].counters_at_256;
      for (const [t,[x,y,z,v]] of counter.entries()) {
        close(x+y,z+v);
        assert.ok(Math.abs(Math.atan2(z-v,x-y)-(t+1)*(i*price-j*leg))<.0002);
      }
    }
    const {early_2T:[lo,hi],late_2T:late,at_zero:initial} = row.tagged;
    assert.ok(initial < 1e-5 && late > .86 && late < lo && lo < hi && hi < 1);
  }
}
{
  const original = json('group-controls');
  checkGroupControls(original);
  for (const corrupt of [
    x=>{ x.work.record.neutral.maximum_support_histogram.at(-1)[0]++; },
    x=>{ x.work.record.selected_positive.score_bounds.two_levels_0_and_0436_lower+=5000; },
    x=>{ x.ring.record.integer_currents[1][0]=0; },
    x=>{ x.ring.record.readings[1].counts.ring1_leg1.counters_at_256[0].reverse(); },
  ]) {
    const bad = structuredClone(original);
    corrupt(bad);
    assert.throws(()=>checkGroupControls(bad),assert.AssertionError);
  }
  console.log('Checked 432 work comparisons and both monitored ring exposures.');
}

function checkElectricCount(r) {
  assert.equal(r.schema,'oph.electric-count.v1');
  assert.equal(r.manifest_sha256,json('selected-split').level1_manifest_sha256);
  assert.equal(r.archived,false);
  assert.equal(r.level,1);
  assert.equal(r.material_motion,null);
  assert.equal(r.intrinsic_onset,null);
  assert.equal(r.array.listeners.length,26);
  assert.equal(new Set([...r.launches,...r.array.listeners].flat()).size,58);
  assert.deepEqual(r.array.ranks,[26,26,25,22,18,12,7,1]);
  assert.equal(r.array.distance.filter(x => x === 1).length,1);
  assert.deepEqual(r.receiver,[52,56]);
  assert.equal(r.prices.appointments,171);
  assert.equal(r.prices.last,1103);
  assert.deepEqual(r.prices.rows.map(x=>x.thirds),[1,-3]);
  for (const row of r.prices.rows) {
    assert.ok(Math.max(...row.errors) < 2.1e-12);
    assert.ok(Math.min(...row.late) > .06);
  }
  for (const [name,bank] of Object.entries(r.result.banks)) {
    const [x,y] = r.blank[name].map(a=>2*a/r.blank_unit-1);
    const scale = Math.atan2(y,x)/4.5;
    assert.ok(Math.abs(bank.scale-scale)<1e-10);
    assert.ok(bank.positive[0]<scale && scale<bank.positive[1] && bank.positive[1]<scale+4*Math.PI/9);
    const main = bank.records.filter(z=>z.input==='corrected' && z.packet==='forward');
    assert.deepEqual(main.map(z=>z.start),[0,150,1024]);
    for (const row of main) {
      const [en,es,et] = row.errors;
      assert.ok(row.without_bridge>.7006 && row.without_bridge<row.lower && row.lower>.9723);
      assert.ok(row.lower<=2*(row.T-et)-2*(row.S+es)-row.N-en+1e-6);
      assert.ok(row.upper>=(row.T+et)/2-1e-6 && row.upper<=1);
    }
    const other = bank.records.filter(z=>z.input==='corrected' && z.packet!=='forward');
    assert.equal(other.length,4);
    assert.ok(other.every(z=>z.upper<.113));
  }
  const data=r.result.banks.registered.records;
  assert.ok(data.find(z=>z.input==='raw').upper<.811);
  assert.ok(data.find(z=>z.input==='marked').upper<.0055);
}
{
  checkElectricCount(json('electric-count'));
  for (const damage of [
    x=>x.archived=true,
    x=>x.array.listeners[1]=x.array.listeners[0],
    x=>x.blank.registered.reverse(),
    x=>x.result.banks.registered.records[0].lower=.99,
    x=>x.prices.rows[0].late.fill(0),
  ]) {
    const r=json('electric-count');
    damage(r);
    assert.throws(()=>checkElectricCount(r));
  }
  console.log('Verified the electric count, action ambiguity, price transfer and five damaged controls.');
}

function verifyReceiverControls(d) {
  assert.equal(d.archived,false);
  assert.equal(d.schema,'oph.receiver-controls.v1');
  assert.equal(d.sign.manifest_sha256,d.supply.manifest);
  assert.equal(d.recoil.enrollment.manifest_sha256,large);
  assert.equal(d.pulse.manifest_sha256,d.sign.manifest_sha256);
  assert.equal(d.sign.source,d.pulse.source_sha256[2]);
  assert.equal(d.pulse.fringe_wait,d.pulse.price_age+1);
  assert.equal(d.pulse.appointments,67);
  for (const [name,row] of Object.entries(d.pulse.banks)) {
    assert.ok(Math.abs(row.phase/d.pulse.relative_price-row.scale)<row.error);
    assert.ok(Math.abs(row.scale-1/(name==='changed'?81:54))<row.error);
    assert.ok(row.packet_lower>.9723);
  }
  assert.deepEqual(d.sign.records.map(r=>r.start),[0,150,1024]);
  for (const {start,bounds:b,results} of d.sign.records) {
    const ideal=.5+b.contrast/4;
    const test=(Math.sqrt(ideal*b.match)-Math.sqrt((1-ideal)*(1-b.match)))**2;
    assert.ok(Math.abs(test-b.any_axis)<2e-6);
    assert.ok(Math.abs(2*b.match-1-b.conditional)<1e-6);
    if(start) assert.ok(b.any_axis>.574 && results.corrected.all.minimum>.7316);
    for(const r of Object.values(results)) {
      for(const axis of ['X','Y','Z']) {
        const {joint:t,success}=r[axis];
        assert.ok(Math.abs(t.flat().reduce((a,b)=>a+b,0)-1)<5e-9);
        assert.ok(Math.abs(t[0][0]+t[1][1]-success)<1e-8);
        assert.ok(success>r.all.minimum && success<r.all.maximum);
      }
    }
  }
  assert.ok(d.sign.records[1].results.marked.all.maximum<.5026);
  assert.equal(d.supply.vacuum.exact_ladder_resonant.length,18);
  assert.equal(d.supply.bounds[0].small_supply_upper_millionths,6975078);
  assert.equal(d.supply.bounds[0].ladder_upper_millionths,5021078);
  assert.deepEqual(d.recoil.rank_appointments,[2**32,2**33]);
  for(const row of d.recoil.readings) {
    const a=row.curvature_P_over_N_x1e6;
    assert.ok(a[0][0]>1e6 && a[3][1]<1e6);
    assert.ok(row.least_rank_margin_x1e6.flat().every(x=>x>0));
  }
}
{
  verifyReceiverControls(json('receiver-controls'));
  for(const damage of [
    d=>d.sign.records[1].bounds.match=1,
    d=>d.supply.bounds[0].ladder_upper_millionths=7000001,
    d=>d.recoil.readings[0].least_rank_margin_x1e6[0][1]=0,
    d=>d.pulse.fringe_wait--,
  ]){
    const r=json('receiver-controls');
    damage(r);
    assert.throws(()=>verifyReceiverControls(r));
  }
  console.log('Verified sign guesses, supply, timed recoil, reciprocal phase and four corruptions.');
}

function verifyReleasedTests(t) {
  const {station, array, delivery, ranks, radius}=t;
  assert.equal(t.schema,'oph.released-tests.v1');
  assert.equal(t.archived,false);
  for (const [key,input] of Object.entries(t.inputs)) {
    assert.ok(input.url.includes('/tree/'+t.revision+'/'));
    assert.match(input.sha256,/^[0-9a-f]{64}$/);
    assert.ok(t[key]);
  }
  assert.equal(station.manifest_sha256,json('receiver-controls').sign.manifest_sha256);
  assert.equal(array.manifest_sha256,station.manifest_sha256);
  assert.equal(delivery.manifest_sha256,station.manifest_sha256);
  assert.equal(ranks.manifest_sha256,large);
  assert.equal(radius.manifest_sha256,'c2a013ac6c3938ee4dbab0f85574ebc0a70fc56f27e40c41aec6dae0c574fae6');
  assert.equal(radius.prior_scale_sha256,json('receiver-controls').inputs.pulse.sha256);
  assert.deepEqual(station.source,[1,3]);
  assert.deepEqual(station.receiver,[54,55]);
  assert.equal(array.certificate.rank,26);
  assert.equal(t.window.source_sha256[2],t.inputs.array.sha256);
  assert.equal(t.window.first_lower,array.lower[1]);
  assert.equal(t.window.manifest_sha256,array.manifest_sha256);
  assert.ok(t.window.first_lower/4 > t.window.pair_ideal_lower);
  assert.ok(t.window.loss_upper_trillionths/1e12<t.window.loss_ceiling);
  assert.ok(t.window.pair_ideal_lower-t.window.loss_ceiling>=t.window.pair_reported_lower);
  assert.equal(t.window.pair_reported_lower,0.00060);
  const keys=Object.keys(array.lower);
  assert.equal(keys.length,21);
  assert.equal(keys.filter(k=>station.bounds.ordinary[k][0]>0).length,11);
  assert.equal(array.small_positive,11);
  for (const k of keys) {
    assert.ok(array.lower[k]>.00244);
    for (const [name,bank] of Object.entries(station.bounds)) {
      const [lo,hi]=bank[k];
      assert.ok(lo<=hi && (name==='ordinary'||hi<0));
    }
  }
  const scale=delivery.probability_and_score_scale;
  assert.ok(delivery.conditional_score[0]>7.00793078*scale);
  assert.ok(delivery.route_copy_score===0);
  assert.ok(Number(delivery.external_basis_size)>1.68e80);
  assert.ok(delivery.split_including_herald[1]<delivery.split_given_herald[0]);
  for (const [rate,total] of [['split_given_herald','contribution_per_herald'],['split_including_herald','contribution_per_prepared']]) {
    for(const i of [0,1])
      assert.ok(Math.abs(delivery[rate][i]*delivery.conditional_score[i]/scale-delivery[total][i])<10);
  }
  for(const entry of ranks.readings) {
    assert.deepEqual(entry.slide_counts,[888,1008,888]);
    assert.equal(sum(entry.rank_counts),144);
    for (const r of entry.launches) {
      assert.ok(r.slide_floor_x1e8[2]>25990000 && r.ranks_floor_x1e8[2]>1680000);
      if (entry.group==='N') {
        assert.ok(r.shells_x1e8.every(([lo,hi],i)=>i<2?lo>0:hi<0));
      } else if (r.preparation_duty_x2===2) {
        const [,first,next]=r.prices;
        assert.ok(first.ring_difference_x1e8[0]>0 && next.ring_difference_x1e8[1]<0);
        assert.ok(first.whole_difference_x1e8[0]>0 && next.whole_difference_x1e8[0]>0);
      }
    }
  }
  assert.equal(radius.comparisons,1980);
  for(const e of radius.examples){
    const k=radius.radians_per_cut_per_record[Number(e.kind==='changed')];
    assert.ok(Math.abs(Math.PI/(4*e.radius)-e.first_half_power_wave_number)<1e-8);
    for(const [i,[one,two,opposite,w]] of e.rows.entries()) {
      const phase=k*radius.times[i]*e.radius;
      assert.ok(Math.abs(Math.cos(phase)**2-one)<1e-8);
      assert.ok(Math.abs(Math.cos(phase*2)**2-two)<1e-8);
      assert.equal(opposite,1);
      assert.ok(Math.abs((e.kind==='marked'?1:2)*Math.abs(Math.sin(phase))-w)<1e-8);
    }
  }
}
{
  verifyReleasedTests(json('released-tests'));
  for(const damage of [r=>r.window.pair_reported_lower=.001,r=>r.array.lower[150]=0,r=>r.delivery.split_given_herald[0]=10,
    r=>r.ranks.readings[0].slide_counts[2]++,r=>r.radius.examples[0].rows[4][1]=1]){
    const r=json('released-tests');
    damage(r);
    assert.throws(()=>verifyReleasedTests(r));
  }
  console.log('Verified joint reception, both delivery rates, released positions, spatial power, two-wait floor and five corruptions.');
}

function verifyTerminalComparisons(t) {
  const {capture:c, ports:p, identity, branch, transfer, interaction, price, wave, incident}=t;
  assert.equal(t.schema, 'oph.terminal-comparisons.v1');
  assert.equal(t.archived, false);
  assert.equal(Object.keys(t.inputs).length, 9);
  for (const [name, input] of Object.entries(t.inputs)) {
    assert.ok(t[name] && input.url.includes('/tree/'+t.revision+'/'));
    assert.match(input.sha256, /^[0-9a-f]{64}$/);
  }
  assert.equal(c.manifest_sha256, json('released-tests').station.manifest_sha256);
  assert.equal(p.comparison_sha256, t.inputs.capture.sha256);
  assert.deepEqual(c.contacts, [[10,11],[26,60],[65,67]]);
  assert.deepEqual(p.readers,c.contacts);
  assert.equal(Object.keys(c.fixed).length,51);
  assert.equal(Object.keys(c.refitted).length,139);
  assert.deepEqual(Object.keys(c.fixed).filter(k=>c.fixed[k][0]>0), ['14/4/2','42/4/2','43/4/2','44/4/2']);
  assert.equal(c.fixed[c.selected][0],.000160641);
  assert.ok(c.controls.marked[1]<0 && c.controls.shuffled[1]<0);
  assert.equal(p.unit,1e12);
  assert.equal(p.ports,8);
  // Recompute the transposed first-pointer test from all eight sign outcomes.
  function checkPointer(bank,bounds) {
    assert.equal(Object.keys(bank).length,27);
    for (const row of Object.values(bank)) {
      assert.ok(row.length===8 && row.every(v=>Number.isSafeInteger(v) && v>=0));
      assert.ok(Math.abs(row.reduce((a,b)=>a+b,0)-p.unit)<=4);
    }
    const dot=c.weights.reduce((total,w,i)=>{
      const axes=[i>>4,(i>>2)&3,i&3];
      const key=axes.map(k=>'XXYZ'[k]).join('');
      const mean=bank[key].reduce((sum,value,j)=>{
        let sign=axes[0]===2?-1:1;
        for (let k=0;k<3;k++) if(axes[k] && (j & (4>>k))) sign=-sign;
        return sum+sign*value;
      },0)/p.unit;
      return total-w*mean/(8*c.weights[0]);
    },0);
    const error=c.error*c.weights.reduce((s,w)=>s+Math.abs(w),0)/(8*c.weights[0]);
    assert.deepEqual(bounds,[Math.floor((dot-error)*1e9)/1e9,Math.ceil((dot+error)*1e9)/1e9]);
  }
  for (const [name,bank] of Object.entries(p.banks)) checkPointer(bank,p.bounds[name]);
  checkPointer(p.forgotten,p.no_correction);
  assert.equal(p.bounds[c.selected][0],.000323332);
  assert.equal(identity.enrollment.manifest_sha256,large);
  assert.equal(branch.source_sha256,t.inputs.identity.sha256);
  assert.deepEqual(branch.cases.map(x=>[x.admitted_of_810,x.rate_x1e10.full[0]]),
    [[18,6891107],[0,0],[9,23519],[360,8295712265]]);
  assert.equal(branch.cases[3].rate_x1e10.half[0],8223555009);
  assert.equal(transfer.level1_manifest_sha256,c.manifest_sha256);
  assert.equal(transfer.source_manifest_sha256,large);
  assert.equal(interaction.manifest_sha256,c.manifest_sha256);
  assert.deepEqual(transfer.preparations.map(x=>x.survey.positive_at_least),[28,7]);
  for (const [i,prep] of transfer.preparations.entries()) {
    assert.equal(prep.survey.unoriented,382480);
    assert.equal(prep.survey.positive_at_least+prep.survey.negative_at_least,382480);
    assert.deepEqual(prep.prices.map(x=>x.probe),[78,76]);
    assert.deepEqual(interaction.measurements[i].whole_x1e9,prep.prices[0].gain_x1e9);
    for (const pair of prep.prices) {
      assert.ok(pair.N_x1e9[0]-pair.P_x1e9[1]<=pair.gain_x1e9[0]);
      assert.ok(pair.N_x1e9[1]-pair.P_x1e9[0]>=pair.gain_x1e9[1]);
    }
    const cuts=interaction.measurements[i].cuts;
    assert.equal(cuts.length,20);
    assert.equal(cuts[0].two_singlets,'1/3');
    assert.equal(cuts.at(-1).two_singlets,'1/3');
    assert.ok(cuts[0].excess_x1e9[0]>0 && cuts.at(-1).excess_x1e9[1]<0);
  }
  assert.equal(incident.manifest,json('released-tests').radius.manifest_sha256);
  assert.equal(incident.first,price.records_sha256);
  assert.equal(wave.sha256,t.inputs.incident.sha256);
  assert.equal(wave.radiating_modes,1677);
  assert.equal(incident.rows.length,175);
  for (const [u,a,b] of price.direct.tables.original) {
    assert.ok(Math.abs(a-5/72+Math.cos(u/9)/16)<1e-9);
    assert.ok(Math.abs(b-5/72)<1e-9);
  }
  for(const x of wave.scales) assert.ok(Math.abs(x.signed_price+2*x.access_256/9)<1e-9);
}
{
  const loadTerminal=()=>json('terminal-comparisons');
  verifyTerminalComparisons(loadTerminal());
  for (const damage of [t=>t.ports.banks['43/4/2'].XYZ[2]=0, t=>t.ports.bounds['43/4/2'][0]=1,
    t=>t.branch.cases[3].rate_x1e10.full[0]++,t=>t.transfer.preparations[0].survey.positive_at_least++,
    t=>t.interaction.measurements[0].cuts[0].excess_x1e9[0]=-1,t=>t.price.direct.tables.original[0][1]=1,
    t=>t.wave.scales[0].signed_price=0,t=>t.incident.manifest='']) {
    const copy=loadTerminal();
    damage(copy);
    assert.throws(()=>verifyTerminalComparisons(copy));
  }
  console.log('Verified pointer signs, affordable splits, both neutral calibrations, wave controls and eight corruptions.');
}

function verifyChargeAndSeparation(t) {
  assert.equal(t.schema,'oph.charge-and-separation.v1');
  assert.equal(t.archived,false);
  assert.equal(Object.keys(t.inputs).length,8);
  for (const [key,input] of Object.entries(t.inputs)) {
    assert.match(input.sha256,/^[0-9a-f]{64}$/);
    assert.ok(t[key] && input.url.includes('/tree/'+t.revision+'/'));
  }
  const {ends,openings,panels,isolation,outside,gain,prices,powers}=t;
  assert.equal(ends.manifest_sha256,large);
  assert.equal(ends.inputs['openings.json'],t.inputs.openings.sha256);
  assert.deepEqual(panels.split,panels.rival);
  assert.deepEqual(openings.split.final,openings.rival.final);
  assert.deepEqual(ends.opening_current_thirds,[-3,0]);
  assert.deepEqual(['split','rival'].map(k=>{
    const [x,y,f,g]=openings[k].events[0][3][1];
    assert.equal(f+g,0);
    return x-y;
  }),[-2,2]);
  for (const [name,r] of Object.entries(ends.records)) {
    const {owners,contacts,arms}=panels[name];
    const [x,y]=arms;
    assert.deepEqual(r.double_minus_vacant_q2,r.path.map(i=>{
      const j=owners.indexOf(i);
      return 2*(y.sums[j]/y.n-x.sums[j]/x.n);
    }));
    assert.equal(r.double_minus_vacant_q2.reduce((v,z)=>v+z,0),-2);
    // Identify links directly from the terminal products.
    let found=0;
    for (const [i,[left,right]] of contacts.entries()) {
      const [a,b]=arms.map(z=>4*(z.products[i]/z.n-
        z.sums[owners.indexOf(left)]*z.sums[owners.indexOf(right)]/z.n**2));
      assert.ok([a,b].every(v=>v===0||v===-1));
      if (a===b) continue;
      found++;
      const j=r.path.indexOf(left),k=r.path.indexOf(right);
      assert.ok(Math.min(j,k)>=0 && Math.abs(j-k)===1);
      assert.equal(r.strict_arms[Math.min(j,k)],a===-1?0:1);
    }
    assert.equal(found,r.path.length-1);
    assert.equal(r.weighted?.length??0,found);
    let counts=[1];
    for (const [i,row] of (r.weighted||[]).entries()) {
      counts=Array.from({length:i+2},(_,k)=>(counts[k-1]||0)+(counts[k]||0));
      assert.equal(row.width,i+1);
      assert.deepEqual(row.counts,counts);
      assert.equal(row.variance,'1/'+(4*row.width));
    }
  }
  assert.equal(isolation.manifest_sha256,json('released-tests').station.manifest_sha256);
  assert.equal(outside.level1_manifest_sha256,isolation.manifest_sha256);
  const cores=[isolation.neutral,isolation.positive];
  assert.deepEqual(cores.map(c=>c.pooled_at_30_percent_upper_in_1e10),[2628,7285]);
  assert.deepEqual(cores.map(c=>c.split_at_30_percent_upper_in_1e10),[2628,2429]);
  assert.deepEqual(cores.map(c=>c.sharp.words.three),[27,14]);
  assert.equal(isolation.positive.pooled_disconnected.length,7);
  for(const c of cores) {
    assert.equal(c.prices,81);
    assert.ok(c.retain_both.every(p=>p.pieces===1));
  }
  assert.equal(outside.results.length,2);
  for (const {shells} of outside.results) {
    assert.equal(shells.length,8);
    for(const [i,x] of shells.entries()) {
      assert.equal(x.radius,i+2);
      assert.equal(x.gap_equalized>0,i<2);
      assert.ok(x.gap_schedule<=x.gap_equalized && x.gap_schedule<0);
      if (i) assert.ok(x.gap_equalized<=shells[i-1].gap_equalized);
    }
  }
  assert.equal(gain.prices_sha256,t.inputs.prices.sha256);
  assert.equal(gain.moments_sha256,t.inputs.powers.sha256);
  assert.equal(powers.first,gain.prices_sha256);
  assert.equal(prices.manifest_sha256,isolation.manifest_sha256);
  assert.deepEqual(prices.contact.owners,[1,3]);
  assert.equal(prices.modes.length,26);
  assert.equal(powers.powers.length,26);
  assert.deepEqual(gain.banks.map(b=>b.records_per_window),[1,4]);
  for (const b of gain.banks) {
    const n=b.records_per_window;
    assert.ok(Math.abs(b.half_kR-3*Math.sin(Math.acos(1-b.peak/4)/(2*n)))<1e-8);
    const [below,above]=b.bracketing_lines.map(j=>Math.sqrt(prices.modes[j][1]/prices.modes[j][0]));
    assert.ok(below<b.half_k && b.half_k<above);
    assert.ok(b.price_loss_residual_below_1e_minus_10 && b.spread_below_1e_minus_11);
    assert.ok(b.example.one_ratio<b.example.classical_lower);
    assert.ok(b.example.matched_random_ratio>=b.example.classical_lower);
  }
}
{
  const loadComparisons=()=>json('charge-and-separation');
  verifyChargeAndSeparation(loadComparisons());
  for(const damage of [t=>t.panels.rival.arms[0].sums[0]++,t=>t.ends.records.long.weighted[7].counts[4]++,
    t=>t.isolation.positive.sharp.words.three++,t=>t.outside.results[0].shells[2].gap_equalized=1,
    t=>t.gain.banks[1].half_kR=1,t=>t.gain.banks[1].example.classical_lower=.9]) {
    const t=loadComparisons();
    damage(t);
    assert.throws(()=>verifyChargeAndSeparation(t));
  }
  console.log('Verified the charge paths, all eight averages, both separation limits, return shells, timing and six corruptions.');
}

function verifyConfinedAndMediated(t) {
  assert.equal(t.schema, 'oph.confined-and-mediated.v1');
  assert.equal(t.archived, false);
  assert.equal(Object.keys(t.inputs).length, 7);
  for (const [key,source] of Object.entries(t.inputs)) {
    assert.ok(t[key] && source.url.includes('/tree/'+t.revision+'/'));
    assert.match(source.sha256,/^[0-9a-f]{64}$/);
  }
  const {birth,exit,rest,mediated,prices}=t;
  assert.equal(birth.manifest_sha256,large);
  assert.equal(birth.register,1189);
  const {single,traces}=t;
  assert.equal(single.manifest_sha256,large);
  assert.equal(single.inputs_sha256,t.inputs.birth.sha256);
  assert.equal(single.traces_sha256,t.inputs.traces.sha256);
  let windows=0, zeroBeats=0, activeBeats=0, flat=0;
  assert.equal(traces.length,26);
  assert.equal(single.contacts.length,26);
  for (const [i,r] of single.contacts.entries()) {
    assert.deepEqual(r.owners,birth.records[i].owners);
    assert.equal(r.opening,birth.records[i].archived);
    assert.deepEqual(r.late,traces[i][r.shot0].slice(-3));
    assert.equal(r.words[r.shot0][0],r.opening);
    assert.equal(traces[i].length,r.words.length);
    for (const [k,raw] of traces[i].entries()) {
      const values=raw.map(t=>{const [x,y]=t.split('/').map(Number); return x/y;});
      const [w,g,amp]=r.words[k];
      const [x,y=1]=g.split('/').map(Number);
      assert.equal(values.length,17);
      assert.equal(values[0],w);
      if(amp==='0')flat++; else if (w===0)zeroBeats++; else activeBeats++;
      for(let n=0;n<15;n++) {
        const [a,b,c]=values.slice(n,n+3);
        const centre=(9*a-11*b+9*c)/7;
        close(centre,x/y);
        assert.equal(centre>15/14?3:centre< -15/14?-3:0,w);
        assert.equal(Math.max(Math.abs(a-b),Math.abs(c-b))>1/22,amp!=='0');
        windows++;
      }
    }
  }
  assert.deepEqual([windows,zeroBeats,activeBeats,flat],[1230,14,41,27]);
  assert.equal(windows,single.windows);
  assert.equal(single.rates.held,12*(activeBeats+zeroBeats));
  assert.equal(Math.max(...single.meter.map(x=>x.corrected_worst)),0.0050639963);
  const pairs=json('pairs');
  const shared=pairs.filter(p=>p[3] && p[8].some(e=>e[8] && e[7]>1));
  assert.equal(shared.length,26);
  assert.equal(birth.records.length,26);
  assert.equal(birth.shared,26);
  let transfers=0, controls=0;
  for(const [i,r] of birth.records.entries()) {
    const p=shared[i], edge=p[8].find(e=>e[8] && e[7]===r.u[0]-r.u[1]);
    assert.deepEqual(r.faces,p.slice(0,2));
    assert.deepEqual(r.owners,[edge[0],edge[3]]);
    assert.equal(r.archived,edge[6]);
    assert.equal(r.X,r.write*edge[7]);
    assert.equal(Math.abs(r.write),3);
    assert.ok(r.archived===0 || r.archived===r.write);
    transfers+=Number(r.archived!==0);
    assert.deepEqual(r.controls.map(c=>c.owners), p[8].filter(e=>e[8] && e!==edge).map(e=>[e[0],e[3]]));
    for (const c of r.controls) {
      const [a,b]=c.change.split('/').map(Number);
      assert.ok(Math.abs(a/b)>=1/75);
      controls++;
    }
    const gain=r.X**2/(36*7*r.N*Math.sqrt(7*29/36));
    const floor=Math.exp(-2*gain);
    assert.ok(floor>=r.all_wait_visibility_floor && floor-r.all_wait_visibility_floor<1e-10);
    for (const [n,panel] of Object.entries(r.contrasts)) {
      assert.equal(panel.length,2**r.controls.length);
      const kept=panel.reduce((s,[a,b])=>s+Math.hypot(a,b),0)/r.unit;
      assert.ok(Math.abs(kept-Math.exp(-gain*(1-Math.cos(+n*Math.acos(11/18)))))<4e-10);
      if (+n===r.weakest) {
        const [a,b]=panel.reduce(([x,y],[i,j])=>[x+i,y+j],[0,0]);
        assert.ok(Math.abs(Math.hypot(a,b)/r.unit-r.blind_min_0_256)<4e-10);
      }
    }
  }
  assert.deepEqual([transfers,controls,birth.written,birth.rim_controls],[14,14,14,14]);
  assert.equal(exit.manifest_sha256,rest.manifest_sha256);
  assert.deepEqual([exit.neutral,exit.positive].map(x=>[x.gates.words.five_edge_colour,x.gates.words.six_edge_three]),[[2,3],[8,3]]);
  assert.equal(rest.directed_paths,20128);
  assert.deepEqual(rest.comparisons.map(x=>[x.trip.minimum,x.trip.maximum,x.fixed_legs.negative]),[[2981736,392970495,24],[23782061,378647823,4]]);
  assert.equal(prices.total,38);
  assert.deepEqual(mediated.map(x=>x.radius),[1.5,2]);
  for(const run of mediated) {
    for(const bank of run.banks) {
      if(bank.arm!=='turn') assert.ok(Object.values(bank.samples).every(x=>x[1]===0 && x[2]===0));
      else if(bank.kappa===18) {
        assert.equal(bank.samples[19][0].toFixed(6),run.radius===2?'2.932817':'0.745918');
        assert.equal(bank.half_first,4);
        assert.equal(bank.one_half_first,7);
      }
    }
  }
}
{
  const load=()=>json('confined-and-mediated');
  verifyConfinedAndMediated(load());
  for(const change of [t=>t.traces[0][0][16]="1/2",t=>t.single.contacts[0].shot0=0,t=>t.birth.records[0].archived=0,t=>t.birth.records[15].contrasts[133][0][0]+=1e8,
    t=>t.birth.records[0].controls[0].change='0/57',t=>t.exit.neutral.gates.words.six_edge_three++,
    t=>t.rest.comparisons[0].fixed_legs.negative++,t=>t.mediated[1].banks[1].samples[19][0]=1]) {
    const t=load();
    change(t);
    assert.throws(()=>verifyConfinedAndMediated(t));
  }
  console.log('Verified shared openings, interference, exits, closed paths and controlled mediation. Verified 1,230 raw windows and rejected eight corruptions.');
}
function additionalChecks(free) {
  const {visit,reference:r,spectrum:s,match:m,supply:u,mass,response:x}=free;
  const near=(a,b,t=2e-9)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b);
  for(const t of [r,s,u,mass,x]) assert.equal(t.release,visit.release);
  for(const t of [s,m,u,x]) assert.equal(t.manifest_sha256,visit.manifests[0]);
  for(const t of [s,u,x]) assert.equal(t.archive_sha256,free.delay.archive_sha256);
  assert.equal(mass.level1_manifest_sha256,visit.manifests[0]);
  assert.equal(mass.source14_index,free.rest.index_sha256);
  assert.equal(mass.source13_sha256,u.launch_sha256);
  assert.equal(u.spectrum_sha256,free.inputs.spectrum.sha256);
  assert.equal(m.parent_sha256,free.inputs.change.sha256);
  assert.equal(r.trials_sha256,visit.source_sha256);
  assert.deepEqual(r.levels.map(t=>t.manifest),visit.manifests);
  assert.deepEqual([r.rates.contacts,r.rates.nonbridge],[visit.all.contacts,visit.all.launching]);
  close(r.rates.flag_mean,visit.all.mean_success);
  near(r.rates.two_independent_flags_mean,sum(r.levels.map(l=>l.addresses*l.mean_simultaneous_pair_flag))/r.rates.contacts,6e-11);
  assert.deepEqual(r.rates.batch_range,[visit.all.max_success,visit.all.min_success].map(p=>Math.ceil(4/p)));
  const e=r.error;
  assert.equal(e,.0005);
  for(const [i,l] of r.levels.entries()){
    const v=visit.levels[i], {sharp:a,pair:b}=l;
    assert.deepEqual([l.addresses,l.launching],[v.contacts,v.launching]);
    for(const h of [a,b]){
      assert.deepEqual(h.worst.owners,v.witness);
      assert.equal(h.worst.measured,h.matched.low[0]);
      assert.equal(h.matched.pass94,l.launching);
      assert.equal(h[1].reject94,0);
      assert.ok(h.controls_upper.marked<.027 && h.controls_upper.orthogonal<.010);
      for(const n of [13,150,151,1024]) assert.equal(h[n].reject94,l.launching);
    }
    // Reconstruct both receiver scores on each level's least favourable matched trial.
    const [cold,C,P,A]=a.worst.dark, t=-Math.log(C-e), alias=t**6/Math.sqrt(479001600);
    assert.ok(t<Math.sqrt(6)-2 && l.retained[1]<Math.sqrt(6)-2);
    near(C,cold**(a.worst.sign_sum**2/a.worst.arms),3e-9);
    near(a.worst.measured,(2*((P-e)/(C+e)-2*alias/(1-alias))-1-e)/t);
    const {histogram:p,single:h}=b.worst;
    near(sum(p.flat()),1);
    near(sum(h),1);
    const score=3*(p[0][1]+p[1][0])-p[2][0]-p[0][2]-p[1][1]+p[1][2]+p[2][1]+p[2][2];
    const many=h[3]+h[4]+e, tail=2*many/.375+((h[2]+many)/.75)**2;
    const lower=z=>(z-tail-4*e-6*(h[0]+e))/(h[1]+(h[3]+h[4]-h[2]+4*e)/3);
    near(b.worst.measured,lower(score));
    // Solve the dark attenuation identity for z = exp(-s/2).
    // D = d z² and 2(1-A d z)² = 1+cold-D. The smaller root has no real phase.
    const q=v.one_min, w=-Math.log(cold), d=w/q, j=d*(1+2*A*A*d), k=4*A*d;
    const disc=Math.sqrt(k*k-4*j*(1-cold)), z=(k+disc)/(2*j);
    assert.ok((1-d*((k-disc)/(2*j))**2)/cold>1);
    const y=Math.acos((1-d*z*z)/cold), intensity=-2*Math.log(z);
    const two=q*(2*intensity*w-w*w+y*y)/(2*w);
    near(b.matched.any_phase.min_low,lower(2*q*q+2*q*two-1));
    assert.ok(b.matched.any_phase.min_low>.9446 && a.worst.measured>.9483);
    for(const n of [13,150,151,1024]){
      const o=b[n].any_phase;
      assert.ok(o.max_overlap<=o.max_principal_directions_squared &&
        o.max_principal_directions_squared<=o.max_overlap/b.matched.any_phase.min_low**2+1e-9);
      assert.ok(o.max_principal_directions_squared<.88521 && o.max_upper<.83);
    }
  }

  // Count roots of the energy polynomial over the two finite-field extensions.
  assert.deepEqual(s.primes,[293,331]);
  assert.deepEqual(s.degrees,[[2,25,25],[52]]);
  assert.equal(s.coefficients.length,53);
  assert.ok(s.coefficients.every((a,i)=>i%2===0 || a==='0'));
  for(const [p,checks] of [[293,{1:0,2:2,5:0,25:50}],[331,{4:0,26:0,52:52}]]){
    const f=s.coefficients.map(c=>Number(BigInt(c)%BigInt(p))).reverse();
    assert.ok(f[0] && f[52]);
    function mod(a,b){
      let inv=1;
      while(inv<p && (inv*b.at(-1)%p+p)%p!==1)inv++;
      assert.ok(inv<p);
      a=a.map(t=>t%p);
      for(let i=a.length-1;i>=0;--i){
        a[i]%=p;
        if(!a[i]){a.pop();continue;}
        if(i+1<b.length)break;
        const t=a[i]*inv%p;
        for(let j=0;j<b.length;++j) a[i+1-b.length+j]=(a[i+1-b.length+j]-t*b[j])%p;
        a.pop();
      }
      return a;
    }
    function mul(a,b){
      const c=Array(a.length+b.length).fill(0);
      for(let i=0;i<a.length;++i) for(let j=0;j<b.length;++j) c[i+j]+=a[i]*b[j];
      return mod(c,f);
    }
    let y=[0,1];
    for(let n=1;n<=Math.max(...Object.keys(checks));++n){
      let v=[1];
      for(const bit of p.toString(2)){
        v=mul(v,v);
        if(bit==='1')v=mul(v,y);
      }
      y=v;
      if(n in checks){
        const tmp=[...v,0,0]; tmp[1]--;
        let a=f,b=mod(tmp,f);
        while(b.length)[a,b]=[b,mod([...a],b)];
        assert.equal(a.length-1,checks[n]);
      }
    }
  }
  const line=free.lines.k.map(k=>2*Math.sqrt(k*(1-k/36)));
  assert.deepEqual(s.examples.map(t=>t.quanta),[1,2,3]);
  for(const t of s.examples){
    const energy=ids=>sum(ids.map(i=>line[i-1]));
    const err=energy(t.initial)-energy(t.final)-1/18;
    near(err,Number(t.mismatch_floor_1e20)/1e20,1e-13);
    assert.equal(BigInt(t.mismatch_ceil_1e20)-BigInt(t.mismatch_floor_1e20),1n);
    assert.ok(+t.all_pairs_abs_lower_1e20>0 && +t.all_pairs_abs_lower_1e20<=Math.abs(+t.mismatch_floor_1e20));
  }

  // Cross-check each price with the earlier local choices, then replay the booked routes.
  const hits=new Map(), charge=[0,1,1,1,0,-3];
  for(const [key,rows] of Object.entries(m.pairs)) for(const t of rows){
    const choices=free.change.families[key].controls.filter(op=>op.width===4);
    const work=['left','right'].map(side=>{
      const op=choices.find(c=>c.centres.join()===t[side].join());
      assert.equal(op.count,t[side+'_only']+t.both.length);
      return Number(op.price.split('/')[0]);
    });
    assert.equal(sum(work),t.work18);
    if(!t.work18) for(const i of t.both){
      assert.equal(key,'14_neutral');
      assert.ok(!hits.has(i));
      hits.set(i,[t.left,t.right]);
    }
  }
  assert.deepEqual(m.records.map(t=>t.index),[...hits.keys()]);
  assert.equal(hits.size,6);
  for(const t of m.records){
    assert.deepEqual(t.changes.map(c=>c.work18),[1,-1,0]);
    for(const [k,c] of t.changes.entries()){
      const use=k===2?[0,1]:[k], stock={}, phi={}, flux={};
      c.sites.forEach((s,i)=>stock[s]=c.start[i]);
      for(const j of use){
        const [pos,neg]=hits.get(t.index)[j];
        phi[pos]=1; phi[neg]=-1;
        for(const [a,b] of t.routes[j]){
          const key=[a,b].join();
          flux[key]=(flux[key]??0)+charge[stock[b]]-charge[stock[a]];
          [stock[a],stock[b]]=[stock[b],stock[a]];
        }
      }
      assert.deepEqual(c.sites.map(s=>stock[s]),c.end);
      assert.equal(c.shifts.length,4*use.length);
      assert.equal(Object.keys(flux).length,c.shifts.length);
      for(const [a,b,z] of c.shifts){
        assert.equal(flux[[a,b].join()],z);
        assert.equal(z,(phi[a]??0)-(phi[b]??0));
      }
      assert.equal(c.work18,2*sum(c.sites.map((s,i)=>charge[c.start[i]]*(phi[s]??0)))+sum(c.shifts.map(v=>v[2]**2)));
    }
  }
  for(const point of m.appointments){
    for(const [name,sign] of [['take',-1],['give',1],['joint',0],['idle',0]]){
      const angle=sign*point.n/108;
      close(point[name][0],(1+Math.cos(angle))/2);
      close(point[name][1],(1+Math.sin(angle))/2);
    }
    assert.deepEqual(point.marked,[.5,.5]);
  }
  assert.equal(u.external_gap,'109/250');
  assert.ok(BigInt(u.gradient_denominator)%250n);
  assert.equal(u.end[8],79);
  const labels=Array.from({length:81},(_,i)=>i), base=labels.filter(i=>i%9===6 || i%9===7);
  const neighbours=labels.map(i=>labels.filter(j=>[1,3,9,27].filter(k=>Math.floor(i/k)%3!==Math.floor(j/k)%3).length===1));
  assert.deepEqual(u.unchanged_ladder.map(t=>t[1]).sort((a,b)=>a-b),base);
  const deg=base.map(i=>neighbours[i].filter(j=>base.includes(j)).length);
  assert.equal(sum(deg),u.directed_score_terms);
  assert.equal(Math.max(...deg),u.score_ceiling);
  const g=u.any_single_gap, control=u.changed_gap;
  assert.equal(sum(Object.values(g.extra_vertex_histogram)),g.absolute_price_differences_including_zero);
  assert.equal(g.maximum_assignments,base.length+1);
  let bound=0;
  for(const extra of labels.filter(i=>!base.includes(i))){
    const weights=labels.map(i=>i===extra?794:base.includes(i)?
      [2000,1826,1783][Number(Math.floor(i/27)!==Math.floor(extra/27))+Number(Math.floor(i/9)%3!==Math.floor(extra/9)%3)]:0);
    for(const i of [...base,extra])bound=Math.max(bound,sum(neighbours[i].map(j=>weights[j]))/weights[i]);
  }
  const ratio=t=>{const [a,b]=t.split('/').map(Number);return a/b;};
  close(bound,ratio(g.score_ceiling));
  assert.deepEqual(neighbours[control.output].filter(i=>base.includes(i)),control.new_partners);
  close(ratio(control.ideal_graph_quotient),(25*sum(deg)+20*control.new_partners.length)/(25*base.length+4));
  const gaps=Math.floor((7-5)*27)+1-base.length;
  assert.deepEqual(u.necessary_to_exceed_seven,{distinct_gaps:gaps,distinct_levels:Math.ceil((1+Math.sqrt(1+8*gaps))/2),equally_spaced_levels:gaps+1});

  // Enumerate the exterior assignments and compare both ways to infer the port shift.
  assert.deepEqual(mass.ports,[17,65]);
  const cards=labels.map(i=>[1,3,9,27].map(d=>[0,1,-3][Math.floor(i/d)%3]));
  const bridge=([a,b,c,d])=>(a+b)**2+b*b+c*c+d*d;
  const drops=[];
  for(const a of cards) for(const b of cards){
    if([...a,-3].sort().join()!==[...b,0].sort().join() || bridge(a)!==bridge(b))continue;
    drops.push([a[0]+a[1]-b[0]-b[1],a[2]-b[2],a[3]-b[3]].join());
  }
  assert.equal(drops.length,mass.exterior.pairs);
  assert.deepEqual([...new Set(drops)].sort(),mass.exterior.different_drops.map(d=>d.join()).sort());
  assert.ok(mass.exterior.different_drops.every(d=>d[0]<=0));
  assert.equal(mass.records_x1e9.length,3);
  for(const [i,row] of mass.records_x1e9.entries()){
    for(const [j,p] of row.positive_with_return.entries()){
      const [a,b]=row.single_card_gaps[j], gap=row.mean_gaps[j];
      assert.ok(Math.abs((a+b)/2-gap)<=1 && a!==b);
      assert.ok(Math.abs(row.neutral-p-gap)<=1);
      assert.ok(row.positive_minimum[j]-(j?mass.pilot_shift_x1e9:0)>9e8);
    }
    assert.equal(row.positive_port_shift>0,i===0);
    assert.ok(Math.abs(row.positive_port_shift-row.mean_gaps[0]+row.mean_gaps[1])<=1);
    assert.ok(Math.abs(row.positive_port_shift+row.positive_with_return[0]-row.positive_with_return[1])<=1);
    assert.deepEqual(row.assigned_neutral_minus_positive,[1e8,9e8].map(v=>row.mean_gaps[0]+v));
    assert.ok(row.assigned_neutral_minus_positive[0]<0 && row.assigned_neutral_minus_positive[1]>0);
  }

  // Infer the appointment, fidelity and control from the phase readings.
  assert.deepEqual(x.contacts,free.lines.contacts.map(t=>t.owners));
  assert.deepEqual(x.low_band,[.05,.08]);
  assert.deepEqual(x.pairs,[[0,1],[0,2],[1,2]]);
  assert.deepEqual(x.joint.map(t=>t.wait),[383,459,645]);
  close(x.joint_confidence_cost,1.5*Math.sqrt(8*Math.log(300)/(3*x.shots_per_receiver_per_wait)));
  for(const t of x.joint){
    const [i,j]=t.pair;
    assert.equal(t.wait,Math.round(Math.PI/(2*Math.abs(x.static[i][j]))));
    close(t.fidelity_lower,(sum(t.stabilizers)-1)/2);
    close(t.copied_third_score,t.fidelity_lower-t.stabilizers[2]/2);
    close(t.biseparable_upper,Math.max(...t.cut_limits));
    assert.ok(t.fidelity_lower-2*x.joint_confidence_cost>t.biseparable_upper);
    assert.ok(t.biseparable_upper>Math.max(t.shuffled_score,t.copied_third_score));
  }
  assert.ok(Math.max(...x.joint[0].local_visibility.slice(0,2))<.001);
  const {registered:y,planted:z}=x;
  assert.ok(y.minimum_visibility>.9 && y.max_step<.2 && x.sharp_matrix_error<2e-9);
  assert.equal(x.eps_per_probability,1e-8);
  const floor=.23, err=2*Math.asin(2*Math.SQRT2*x.eps_per_probability/.9);
  const d=y.filtered.map((row,i)=>(row[i]+.061*err+1e-12)/floor);
  for(const [k,[i,j]] of x.pairs.entries()){
    const upper=Math.sqrt(d[i]*d[j]);
    near(y.pair_total_variation_upper[k],upper,1e-18);
    near(y.relative_to_static[k],upper/Math.abs(x.static[i][j]),1e-16);
  }
  assert.ok(Math.max(...y.relative_to_static)<6.85e-6);
  // Rebuild the positive filter and test the cancelling synthetic pair.
  const conv=(a,b)=>{
    const c=Array(a.length+b.length-1).fill(0n);
    for(const [i,v] of a.entries()) b.forEach((w,j)=>{c[i+j]+=v*w;});
    return c;
  };
  let poly=[1n];
  for(let i=0;i<32;++i)poly=conv(poly,Array(13).fill(1n));
  const ends=Array(81).fill(0n);ends[0]=ends[80]=-1n;ends[40]=2n;
  const c=conv(poly,ends).slice(232);
  const w=c.map((v,i)=>v-(c[i+2]??0n));
  assert.equal(w.length,x.filter_waits);
  assert.equal(w.reduce((v,t,i)=>v+BigInt(i+1)*t,0n),0n);
  close(x.l1,Number(w.reduce((v,t)=>v+(t<0n?-t:t),0n))/Number(2n*13n**32n));
  assert.ok(x.l1<.061 && (1-7*x.low_band[1]**2)**32>floor);
  const f=z.gap;
  close(f,Math.min(...x.static.map((v,i)=>v[i])));
  close(z.weight,.01*Math.min(...x.pairs.map(([i,j])=>Math.abs(x.static[i][j]))));
  const gain=(1-Math.cos(40*f))*(Math.sin(6.5*f)/(13*Math.sin(f/2)))**32;
  for(const h of [z.one,z.opposite])for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    near(h.filtered_difference[i][j],gain*z.weight*sum(h.direction.map(v=>v[i]*v[j])),1e-13);
  }
  assert.ok(z.one.max_pair_matrix_change>.02 && z.opposite.max_pair_matrix_change<1e-12);
}

function latestChecks(free) {
  const {local:r,intact:t,recoil:m,edge:e,visit,lines}=free;
  const near=(a,b,eps=8e-10)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);
  const fraction=x=>{const [a,b]=x.split('/').map(Number);return a/b;};
  for(const a of [r,t,m,e]){
    assert.equal(a.manifest_sha256,visit.manifests[0]);
    assert.equal(a.release,visit.release);
  }
  for(const a of [r,e])assert.equal(a.archive_sha256,free.delay.archive_sha256);
  assert.equal(r.trials_sha256,visit.source_sha256);
  assert.deepEqual(r.receiver,[52,56]);
  assert.deepEqual(r.waits,[0,1,13,150,151,1024]);
  assert.deepEqual(r.records.map(x=>x.owners),lines.contacts.map(x=>x.owners));
  assert.equal(r.complete_contacts,visit.levels[0].launching);
  assert.equal(r.complete_contacts+r.blind_bridges,visit.levels[0].contacts);
  assert.equal(r.slots.length,2*lines.k.length);
  assert.ok(r.slots.every((x,i)=>Number.isInteger(x) && x>=0 && x<1024 && (!i || x>r.slots[i-1])));
  assert.equal(r.slots.at(-1),1019);
  const theta=lines.k.map(k=>2*Math.asin(Math.sqrt(k)/6));
  const omega=lines.k.map(k=>Math.sqrt(k*(1-k/36)));
  const cap=r.radial_limit, cost=r.sign_tolerance+r.extra_sign_allowance;
  assert.deepEqual([cap,r.sign_tolerance,r.extra_sign_allowance,r.calibration_tolerance],[40,.0002,.00016,1e-12]);
  assert.ok(r.minimum_gain>.047 && (Math.sqrt(10*cap)+cap)*80*r.slots.length*r.calibration_tolerance/.047**2<r.extra_sign_allowance);
  assert.equal(r.per_bank_99,Math.ceil(2*Math.log(4*r.records.length*r.waits.length/.01)/r.sign_tolerance**2));
  const W=8*Math.exp(-.5)-2;
  const penalty=cost*W+2*(cap+1)*Math.exp(-cap/2)+1e-8;
  const bound=(a,b)=>Math.max(0,W*a-penalty-25*Math.max(0,1-2*(b-cost)+2*Math.exp(-cap/2)+1e-8));
  near(r.controls.coherent_one_upper,1/Math.E);
  assert.equal(bound(...r.controls.matching_plus_orthogonal),0);
  assert.deepEqual(r.records.map(y=>y.first_sharp_difference),[[2,'-73943/237202020'],[1,'1/891'],[1,'209/82620']]);
  assert.deepEqual(r.records[0].equivalent_contacts,[[0,3],[0,4],[1,3]]);
  for(const [i,h] of r.records.entries()){
    // From the earlier measured line weights alone, independently rebuild
    // the two mean signs and every held-wait marginal.
    const w=lines.contacts[i].kick_squared.map((u,k)=>u/(36*omega[k]));
    const re=n=>sum(w.map((x,k)=>x*Math.cos(theta[k]*n)));
    const im=n=>sum(w.map((x,k)=>x*Math.sin(theta[k]*n)));
    const s=re(0), x=s-re(1), y=im(1), den=1-Math.exp(-x)*Math.cos(y);
    const p=x*Math.exp(-s)/den, inside=(x*x+y*y)/(2*x), outside=s-inside;
    let q=1, term=1;
    for(let j=0;j<12;j++){term*=-outside/(25+j);q+=term;}
    near(h.flag,den/4);
    near(h.truth,p);
    near(h.mean_number,(s-Math.exp(-x)*(re(1)*Math.cos(y)-y*Math.sin(y)))/den);
    near(h.one_sign,p*Math.exp(outside)/W);
    near(h.empty_sign,q/2);
    near(h.lower,bound(h.one_sign,h.empty_sign),4e-9);
    near(h.marked_upper,inside*Math.exp(-inside)+penalty);
    assert.ok(h.lower>.951 && h.wrong_source_upper<.053 && h.mean_number<2);
    for(const [j,n] of r.waits.entries()){
      const ar=re(n)-re(n-1), ai=im(n)-im(n-1);
      const br=re(n+1)-re(n), bi=im(n+1)-im(n);
      const a=(ar*ar+ai*ai)/(2*x), b=(br*br+bi*bi)/(2*x);
      const z=(ar*br+ai*bi)/(2*x), v=(ar*bi-ai*br)/(2*x);
      const cross=Math.exp(-x-z)*(z*Math.cos(y-v)-v*Math.sin(y-v));
      near(h.missed_wait_upper[j],(.5*(a*Math.exp(-a)+b*Math.exp(-b))-cross)/den+penalty);
    }
  }

  // Generate the neutral inventory in path order. Codes 2 and 0 distinguish
  // the upper holder and the hole. Both have zero signed charge.
  const b=t.permission, path=free.rest.path;
  assert.equal(t.input_sha256.radiation_exchange,free.inputs.spectrum.sha256);
  assert.equal(b.input_sha256,free.inputs.match.sha256);
  assert.deepEqual([t.tags,t.candidates],[288,5570]);
  const words=[];
  for(let hole=0;hole<10;hole++)for(let upper=0;upper<3;upper++)for(let mask=0;mask<27;mask++){
    const w=Array(9).fill(1);
    for(let i=0;i<3;i++)w[3*i+Math.floor(mask/3**(2-i))%3]=i===upper?2:-3;
    w.splice(hole,0,0);words.push(w);
  }
  const charges=words.map(w=>w.map(x=>x===2?0:x)), occupied=words.map(w=>w.map(x=>Number(x!==0)));
  assert.equal(b.launch_count,words.length);
  assert.equal(b.different_charge_words,new Set(charges.map(w=>w.join())).size);
  // A donor requires both recorded current patterns on the very same word.
  const labels=words.map(w=>{
    const active=free.match.pairs['14_neutral'].filter(p=>{
      const edges=free.match.records.find(x=>x.index===p.both[0]).changes[2].shifts;
      const before=Object.fromEntries(path.map((v,i)=>[v,w[i]===2?0:w[i]]));
      const after={...before};
      for(const [a,c,z] of edges){
        after[a]=(after[a]??0)+z;after[c]=(after[c]??0)-z;
      }
      return [p.left,p.right].every(([a,c],i)=>{
        const sites=free.match.records.find(x=>x.index===p.both[0]).changes[i].sites;
        const bag=q=>sites.map(v=>q[v]??0).sort().join();
        return bag(before)===bag(after) && 2*((before[a]??0)-(before[c]??0))+7===(i?-1:1);
      });
    });
    assert.ok(active.length<=1);
    return active.length?active[0].right[1]:0;
  });
  const accept=labels.flatMap((v,i)=>v?[i]:[]);
  assert.deepEqual(accept,b.evidence.map(x=>x.index));
  assert.deepEqual(accept,free.match.records.map(x=>x.index));
  assert.equal(b.oriented_quiet_checks,2*accept.length*visit.levels[0].contacts);
  assert.deepEqual(b.strict,free.match.strict[1]);
  assert.deepEqual(b.permission_path,[38,39,37,9,11]);
  assert.deepEqual(b.knows_permission,b.permission_path.map((_,i)=>i===4));
  for(const v of b.evidence){
    const i=v.index;
    assert.equal(v.donor,labels[i]);
    assert.deepEqual(v.charge_alias,charges.flatMap((y,j)=>y.join()===charges[i].join()?[j]:[]));
    assert.deepEqual(v.upper_before,[path[words[i].indexOf(2)],free.change.probe]);
    const cases=free.match.records.find(x=>x.index===i).changes;
    const read=(c,id)=>sum(c.shifts.map(([a,d,z])=>z*((a===id)-(d===id))));
    assert.deepEqual(v.controls,[[0,0,0],...[1,0,2].map(j=>[read(cases[j],11),read(cases[j],38),cases[j].work18])]);
  }
  // Bit masks hitting all pairwise differences from the six positive cases.
  function solve(table,identify){
    const target=i=>labels[i]?(identify?i:labels[i]):0;
    const needed=new Set();
    for(const i of accept)for(let j=0;j<table.length;j++)if(target(i)!==target(j)){
      const mask=table[i].reduce((s,v,k)=>s+(v===table[j][k]?0:1<<k),0);
      if(!mask)return null;
      needed.add(mask);
    }
    const valid=[];
    for(let mask=0;mask<1024;mask++)if([...needed].every(z=>z&mask))
      valid.push(path.flatMap((_,j)=>mask&(1<<j)?[j]:[]));
    valid.sort((a,b)=>a.length-b.length||a.join().localeCompare(b.join()));
    const ids=valid[0], rows=new Map();
    for(const i of accept){
      const reply=ids.map(j=>table[i][j]);
      rows.set(reply.join(),{reply,donor:target(i)});
    }
    const cmp=(a,b)=>a.reply.reduce((v,x,j)=>v||x-b.reply[j],0);
    return {minimum:ids.length,settings:valid.filter(x=>x.length===ids.length).length,
      first:{holders:ids.map(j=>path[j]),accept:[...rows.values()].sort(cmp)}};
  }
  assert.equal(solve(charges,true),null);
  assert.deepEqual(b.readers,{charge:solve(charges,false),occupied:solve(occupied,false),
    combined:solve(words,false),identify:solve(words,true)});
  for(const [i,h] of [t.neutral,t.positive].entries()){
    const deg=h.changed_degree_histogram, split=h.split_degree_histogram;
    assert.equal(sum(Object.values(deg)),h.changed_covers);
    assert.equal(sum(Object.values(split)),h.split_covers);
    assert.equal(h.changed_covers-h.split_covers,26);
    assert.ok(Object.keys(split).every(k=>split[k]<=deg[k]));
    assert.deepEqual([h.patterns,h.changed_covers,h.max_terms],[i?1714:2168,i?2250:1119,i?24:18]);
    assert.deepEqual(Object.values(deg),i?[1578,221,370,26,17,38]:[44,723,155,140,52,5]);
    assert.deepEqual(Object.values(split),i?[1574,219,358,26,9,38]:[44,718,148,137,44,2]);
    assert.equal(h.example_cover.terms,h.max_terms);
    assert.equal(new Set(h.example_cover.sites).size,9);
    assert.equal(h.changed_score_upper,Math.max(h.incomplete.max_degree,...Object.keys(deg)));
    assert.deepEqual([h.original_degree,h.original_terms,h.changed_score_upper],[8,81,5]);
    const [n,d]=h.launch_deficit.split('/').map(BigInt);
    const ceil=(n,d)=>(n+d-1n)/d;
    assert.equal(BigInt(h.moved_probability_per_billion_upper),ceil(1000000000n*n,3n*d));
    const leakage=D=>Math.floor(1e6*(Math.sqrt((81-h.max_terms)*(3-D))-Math.sqrt(h.max_terms*D))**2/243);
    assert.equal(h.outside_per_million_at_seven,leakage(1));
    assert.equal(h.outside_per_million_at_launch,leakage(fraction(h.launch_deficit)));
  }
  // Anchor each work bound to the earlier balanced bills. Mixing fields
  // rather than prices subtracts one common squared-distance correction.
  assert.equal(m.source_sha256,free.mass.source13_sha256);
  assert.equal(m.index_sha256,free.rest.index_sha256);
  assert.deepEqual(m.ports,free.mass.ports);
  assert.deepEqual(m.pilot,[14,26,28]);
  assert.deepEqual(m.order,['13','14 full','14 half']);
  assert.deepEqual(m.X,[21,40,76]);
  assert.deepEqual(m.Y,[21,40,22]);
  assert.ok(m.pilot_complete_x1e9.every(v=>v>0 && v<9e8));
  const gaps=m.positive_minus_neutral;
  assert.deepEqual(gaps.map(i=>i.weight_X_16),[0,1,15,16]);
  const penaltyMix=[];
  for(const [i,v] of free.mass.records_x1e9.entries()){
    for(const [j,gap] of v.mean_gaps.entries()){
      const low=m.lower_bound_x1e9[i][j];
      assert.ok(low>0 && Math.abs(low+gap+m.pilot_complete_x1e9[j])<=1);
    }
    const [y,one,fifteen,x]=gaps.map(a=>a.gaps_x1e9[i]);
    assert.ok(y>0 && one>0 && (x<0)===(i>0) && (fifteen<0)===(i>0));
    penaltyMix.push((15*y+x)/16-one,(15*x+y)/16-fifteen);
  }
  assert.ok(Math.min(...penaltyMix)>0 && Math.max(...penaltyMix)-Math.min(...penaltyMix)<=2);
  assert.deepEqual(m.positive_shift_x1e9,[657582185,654897187]);
  assert.deepEqual(m.end_effects_N_P_x1e9,[[-4276960,-3117162],[-17911780,-15591812]]);
  assert.deepEqual(m.sweep.map(s=>s.distance),[2,3]);
  for(const [i,s] of m.sweep.entries()){
    const n=s.eligible_sites;
    assert.equal(s.triples,n*(n-1)*(n-2)/6);
    assert.deepEqual(s.positive_lighter,i?[0,0,0]:[2,236,194]);
    assert.equal(s.reversing_one_contact_both_duties,i?0:343);
    assert.equal(s.positive_lighter_together.length,Math.min(...s.positive_lighter));
    assert.ok(s.min_gap_x1e9.every((x,j)=>(x<0)===(s.positive_lighter[j]>0)));
  }

  // Rebuild the one-bit optical probabilities, then the quadratic
  // inclusion-exclusion identity for the logarithms of all eight.
  assert.deepEqual(e.contacts,r.records.map(x=>x.owners));
  assert.equal(e.unit,1e10);
  assert.equal(e.reference,56);
  assert.deepEqual(e.words,Array.from({length:8},(_,i)=>i.toString(2).padStart(3,'0')));
  const c=e.calibration,U=e.unit,q=c.word_edge_per_launch.map(v=>8*v/U);
  near(c.first_quantum,2*Math.min(...omega));
  for(const [i,y] of lines.contacts.entries()){
    const intensity=sum(y.kick_squared.map((a,k)=>a/(4*lines.k[k]*omega[k])));
    near(q[4>>i],Math.exp(-intensity));
  }
  near(q[0],1);
  near(q[7]*q[4]*q[2]*q[1],q[3]*q[5]*q[6]*q[0],2e-9);
  near(c.second_edge_given_first/U,q[2]);
  assert.ok(Math.min(...q)*q[2]/8>1/24);
  assert.ok(1-q[6]<fraction(c.probability_111_cheaper.before_upper) && q[7]>fraction(c.probability_111_cheaper.after_lower));
  assert.equal(e.trials_per_placement,320);
  assert.deepEqual(e.banks.map(a=>a.return_site),[9,12]);
  const miss=2*66*8*(23/24)**e.trials_per_placement;
  assert.ok(miss<e.miss_probability_upper && e.miss_probability_upper<miss+2e-10);
  const expectedSwitch=[[45,64,65,67],[]], visits=new Map();
  for(const [k,bank] of e.banks.entries()){
    const rows=bank.rows, base=rows.find(v=>v.site===e.reference);
    assert.deepEqual(rows.map(v=>v.site),Array.from({length:80},(_,i)=>i).filter(i=>![...e.contacts.flat(),0,2,4,5,6,7,8,bank.return_site].includes(i)));
    assert.deepEqual(bank.path,[56,40,44,47,46,64,67,66]);
    const gap=U*fraction(bank.opening_gap), cross=U*fraction(bank.cross_term);
    near(gap,base.edges[7]-base.edges[6],1.1);
    near(cross,base.edges[7]-base.edges[6]-base.edges[5]+base.edges[4],2.1);
    assert.ok(gap>0 && cross<0);
    let minimum=Infinity;
    const live=[];
    for(const v of rows){
      if(visits.has(v.site))assert.deepEqual([v.incident,v.distance],visits.get(v.site));
      visits.set(v.site,[v.incident,v.distance]);
      if(bank.path.includes(v.site))assert.equal(v.distance,7-bank.path.indexOf(v.site));
      for(const [i,z] of v.edges.entries()){
        const shift=sum(v.incident.map((a,j)=>a*Number(e.words[i][j])));
        near(z-v.edges[0],base.edges[i]-base.edges[0]+shift,3.6);
      }
      const [db,dm]=v.incident.slice(1), changed=Number(gap+dm<0);
      const win=6+changed;
      if(changed)live.push(v.site);
      assert.equal(v.word,Number(e.words[win]));
      assert.equal(v.after,v.edges[win-2]);
      assert.equal(Math.min(...v.edges),v.edges[win]);
      for(const bit of [0,1]){
        const ids=[0,1,2,3,4,5,6,7].filter(i=>((i>>1)&1)===bit).sort((i,j)=>v.edges[i]-v.edges[j]);
        assert.equal(ids[0],bit?win:4);
        minimum=Math.min(minimum,v.edges[ids[1]]-v.edges[ids[0]]);
      }
      near(v.unfiltered_swap_mean-base.unfiltered_swap_mean,-db,1.6);
      near(v.edge_swap_mean-base.edge_swap_mean,-db-cross*changed,1.6);
      assert.ok(v.edge_swap_mean>=v.after-v.edges[win]);
      if(db===0){
        assert.equal(v.site,e.reference);
        assert.deepEqual([v.edge_ratio,v.swap_ratio],[null,null]);
      }else{
        assert.ok(Math.abs(db)>8e6);
        near((v.edge_ratio-1)*db,-Math.max(0,-gap-dm),2);
        near((v.swap_ratio-1)*db,cross*changed,2);
        if(!changed)assert.deepEqual([v.edge_ratio,v.swap_ratio],[1,1]);
      }
    }
    near(minimum,U*fraction(bank.minimum_gap),1.1);
    assert.ok(minimum>8*U*fraction(e.work_error) && minimum>3e7);
    assert.deepEqual(live,bank.switched);
    assert.deepEqual(live,expectedSwitch[k]);
  }
}

function cycleChecks(free) {
  const {resolve:r,motion:m,joint:j,scale:s,lines,local,inputs}=free;
  const near=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<=e,a+' vs '+b);
  const frac=x=>{const [a,b]=x.split('/').map(Number);return a/b};
  const total=a=>a.reduce((x,y)=>x+y,0);
  assert.equal(Object.keys(inputs).length,95);
  for(const a of [r,m,j,s,free.mixed]){
    assert.equal(a.release,local.release);
    assert.equal(a.manifest_sha256,local.manifest_sha256);
    if(a!==j && a!==free.mixed)assert.equal(a.archive_sha256,local.archive_sha256);
  }
  assert.equal(r.previous_sha256,inputs.local.sha256);
  assert.deepEqual(r.listener,local.receiver);
  assert.deepEqual(r.guards,[12,19,45]);
  assert.deepEqual(r.ladder,[4,0,3,1]);
  assert.deepEqual([r.active,...r.closest.slice(1)],[76,17,69]);
  assert.ok(frac(r.closest[0])>1e-4);
  assert.equal(r.stride,2);
  const w=r.weights.map(BigInt);
  assert.equal(w.length,53);
  assert.ok(w.every((v,i)=>v>0n && v===w[52-i]));
  assert.equal(w.reduce((x,y)=>x+y),BigInt(r.normalizer));
  const ws=w.map(v=>Number(v)/Number(r.normalizer));
  for(const phi of lines.theta)for(const f of [Math.sin,Math.cos])
    near(total(ws.map((v,i)=>v*f(phi*i*r.stride))),0,2e-12);
  const delta=frac(r.spacing),gain=Math.PI/delta;
  near(delta,.006676548457912,1e-14);
  assert.equal(r.steady.length,4);
  r.steady.forEach((a,i)=>near(frac(a),i*delta-.039332167167793676,2e-15));
  near(gain,r.max_gain,6e-8);
  assert.equal(r.bits.length,6);
  assert.equal(new Set(r.bits.map(x=>x.source.join())).size,6);
  for(const {bits,source} of r.bits){
    const [u,v]=source.map(x=>r.ladder.indexOf(x));
    assert.ok(u>=0 && v>=0 && Math.abs(u-v)===1);
    assert.deepEqual(bits,[u%2,u>>1,v>>1]);
  }
  assert.deepEqual(r.collision.map(x=>x.source),[[1,3],[3,0]]);
  assert.deepEqual(r.collision.map(x=>x.guards),[[18,25,40],[1,16,40]]);
  assert.deepEqual(r.collision[0].steady,r.collision[1].steady);
  near(r.collision[0].steady.map(frac).reduce((a,b)=>a-b),delta,2e-15);
  assert.equal(r.local_packet_lower,local.records[0].lower);
  assert.equal(r.rate_stay,local.records[0].flag);
  assert.ok(r.vacuum_sd>2.56 && r.vacuum_sd<2.57);
  near(r.wrong_label_upper,(gain*r.absolute_sum_error*2.57)**2*102+1e-10,6e-11);
  assert.ok(r.wrong_label_upper<.00015);
  assert.ok(r.packet_filter_error*2.57*Math.sqrt(52*40)/.047*(Math.sqrt(10)+Math.sqrt(40)+.001)<r.packet_sign_error);
  near(r.corrected_packet_lower,r.local_packet_lower-53*r.packet_sign_error-1e-9,1e-11);
  assert.ok(r.corrected_packet_lower>.9645);

  const {floor:h,unit:U}=m,L=h.penalty,D=h.deficit/U;
  assert.deepEqual([m.budget,U,m.quiet,L,D,h.cap/U,h.candidates,h.complete,h.splits.length],['1/150',1e12,36,1100,1e-6,.607,7073,16,7]);
  for(const a of h.splits){
    assert.equal(new Set(a.sites).size,10);
    assert.ok(a.mean<=h.cap && a.variance_upper>0);
    near(a.adjusted,a.mean-a.variance_upper/L,1.002);
  }
  const finish=b=>b*(1-D/3)-U*L*D/3;
  near(h.neutral,finish(U*442906493720839803593/742315113832385463174*(1-12/L)),1);
  near(h.positive,finish(Math.min(h.cap*(1-12/L),...h.splits.map(a=>a.adjusted))),1);
  assert.equal(m.positive.apart.steady,Math.min(...h.splits.map(a=>a.mean)));
  const rows=[[38,39,579348783937,319142],[41,37,319764862585,338683],[42,38,337836261190,205884],[48,32,235506556406,186899]];
  for(const key of ['neutral','positive']){
    const b=m[key],a=free.intact[key];
    assert.deepEqual(b.start,[...a.sites,a.companion]);
    near(b.allowed_upper-b.release_upper,U/150,1);
    assert.ok(h[key]>b.allowed_upper);
    for(const [i,x] of [b.together,b.apart].entries()){
      assert.equal(x.pieces,i+1);
      assert.equal(new Set(x.end).size,10);
      assert.equal(x.changed_sites,x.end.slice(0,9).filter(y=>!a.sites.includes(y)).length);
      assert.ok(x.changed_sites>0 && x.bare_lower>b.allowed_upper && x.bare_swaps.every(k=>Number.isInteger(k)&&k>=0&&k<105));
      assert.ok(x.circulation_swaps>x.largest_detector_booking && x.steady<x.released_upper && x.released_upper<x.bare_lower);
      near(x.released_upper-b.release_upper,x.mean_change_upper,1);
      assert.equal(x.mean_change_upper<U/150,!i);
      assert.equal(x.released_upper<b.allowed_upper,!i);
      if(i)assert.ok(x.steady>h[key]);
      assert.ok(x.exchange_deficit_upper<h.deficit && x.maximum_steady_change>U/150);
      assert.ok(x.above_allowance>0 && x.below_zero>0 && x.above_allowance+x.below_zero<=81);
      assert.deepEqual([x.above_allowance,x.below_zero,x.maximum_steady_change,x.exchange_deficit_upper],rows.shift());
    }
  }

  assert.equal(free.mixed.source_sha256,inputs.motion.sha256);
  assert.equal(m.contrast_sha256,free.intact.input_sha256.contrast_floor);
  assert.equal(free.mixed.unit,U);
  for (const [i,k] of ['neutral','positive'].entries()){
    const x=free.mixed[k], t=m[k].together;
    assert.equal(t.first_transverse_whole_units,[680651,572174][i]);
    assert.equal(t.circulation_swaps,[4698246,4699264][i]);
    assert.ok(t.end.slice(0,9).every((v,n)=>m[k].start[n]!==v));
    assert.deepEqual(x.counts,[[244,21],[603,1210]][i]);
    assert.equal(x.achievable_ppm,Math.floor(1e6*U/(150*m[k].apart.mean_change_upper)));
    assert.deepEqual(Object.keys(x.cases),['budget','zero_deposit','connected_cost']);
    const costs=[m[k].allowed_upper,m[k].release_upper,t.released_upper];
    for(const [index,z] of Object.values(x.cases).entries()){
      assert.equal(z.work_upper,costs[index]);
      assert.equal(z.deficit_upper,index===2?t.exchange_deficit_upper:h.deficit);
      const [c,s]=x.minimizing_moments.map(([mu,v])=>frac(mu)-frac(v)/z.penalty);
      assert.ok(s>c && c>0 && z.penalty>0);
      const bound=(z.work_upper/U-c+(s+z.penalty)*z.deficit_upper/(3*U))/(s-c);
      assert.equal(z.upper_ppm,Math.ceil(1e6*bound));
    }
    assert.ok(x.cases.zero_deposit.upper_ppm<x.achievable_ppm && x.achievable_ppm<=x.cases.budget.upper_ppm && x.cases.budget.upper_ppm<1e6);
  }

  const {scan:q,binary:b}=j;
  assert.equal(j.index_sha256,free.rest.index_sha256);
  assert.deepEqual([q.paths,q.profiles,q.strata],[20128,4530,30*q.paths]);
  const rect=(q.least_maximal_contrast_grid-8)/q.grid;
  assert.ok(rect>=.0002318 && rect/54>.0000042);
  assert.deepEqual(q.means.map(x=>[x.duty_x2,x.positive_costs_more,x.both_profiles]),[[2,581,166],[1,325,115]]);
  for(const a of q.means)assert.ok(a.least_abs_mean_grid_squared>310*q.grid && a.both_profiles<a.positive_costs_more);
  assert.deepEqual(j.examples[0].path.slice(0,10),free.rest.path);
  assert.deepEqual(j.examples.map(a=>a.both_profiles),[false,true]);
  for(const a of j.examples){
    assert.equal(new Set(a.path).size,11);
    const matrix=a.P_majority_at_gap0_minority0;
    for(let i=0;i<3;i++){
      near(total(matrix[i]),-1.5,1.5);
      near(total(matrix.map(row=>row[i])),-1.5,1.5);
    }
    a.readings.forEach(({duty_x2,mean_N_P:[x,y],residual_rms_N_P:[n,p]},i)=>{
      assert.equal(duty_x2,2-i);
      assert.equal(y>x,a.both_profiles);
      assert.ok(n>p && p>4200);
    });
  }
  const [[n0,n1,n2,n3],[p0,p1,p2,p3]]=b.quiet_N_P_x1e10;
  const independent=n1*n2/n0, inferred=independent*(p3*p0/(p1*p2))**16;
  near(independent,b.independent_x1e10,4);
  near(inferred,b.forecast_x1e10,75);
  near(n3,b.forecast_x1e10,1);
  assert.ok(Math.abs(Math.log(n3/independent))>.138 && 16*Math.exp(-2*b.shots_per_setting*.0005**2)<.006);
  // Recover the crossed phases directly from all eight signed means per leg.
  const mul=([a,b],[c,d])=>[a*c-b*d,b*c+a*d], bar=([a,b])=>[a,-b];
  const extract=raw=>{
    const z=raw.map(row=>[0,1,2,3].map(i=>[0,1].map(k=>
      total(row.map((a,j)=>[0,3].includes(i&j)?a[k]:-a[k]))/s.unit)));
    const cross=(i,j)=>{
      const stride=[0,1,2].filter(t=>t!==i)[0]===j?2:1;
      return [0,3-stride].map(t=>mul(z[i][t+stride],bar(z[i][t])));
    };
    return [[0,1],[0,2],[1,2]].map(([i,j])=>{
      const v=cross(i,j),u=cross(j,i);
      const [[a,b],[c,d]]=v.map((p,k)=>mul(p,bar(u[k])));
      return Math.atan2(b+d,a+c);
    });
  };
  const phi=lines.theta, settings=s.fitted.concat(s.held), idx=settings.indexOf(6);
  assert.deepEqual(s.contacts,lines.contacts.map(x=>x.owners));
  assert.deepEqual([s.unit,s.fitted.length,s.held.length,new Set(settings).size],[1e13,53,14,67]);
  assert.equal(s.signed.length,settings.length);
  assert.deepEqual(s.rank.cyclic,[26,26,26,26]);
  assert.equal(s.rank.appointment_rank,53);
  const phases=s.signed.map(extract);
  phases.forEach(a=>near(a[0],0,1e-11));
  for(const a of [extract(s.alternate_six.noise),s.measured_angle_six])
    a.forEach((v,i)=>near(v,phases[idx][i],1e-10));
  assert.deepEqual(s.predicted_angle_six,s.measured_angle_six.slice(1));
  const bad=extract(s.alternate_six.plant);
  assert.ok(Math.abs(bad[1]-phases[idx][1])>1e-4);
  assert.equal(s.controls.length,6);
  for(const [i,a] of s.controls.entries()){
    assert.equal(a.n,6+Math.floor(i/3));
    assert.deepEqual(a.later,[[],[2],[0,1]][i%3]);
    extract(a.signs).forEach((v,k)=>{
      near(v,a.angle[k],6e-11);
      near(v,[0,1,-1][i%3]*phases[settings.indexOf(a.n)][k],1e-11);
    });
  }
  const vis=s.contrast_six;
  s.signed[idx].forEach((a,i)=>near(Math.hypot(...a.flat())/s.unit,vis.visibility[i],5.1e-9));
  const ceiling=1/Math.sqrt(1+Math.abs(Math.sin(phases[idx][2]/2)));
  assert.ok(Math.min(...vis.visibility.slice(1))<ceiling && ceiling<vis.smaller_BC_visibility_upper);
  const err=4*Math.asin(4*Math.SQRT2*Math.sqrt(2*Math.log(4800)/vis.trials_per_basis)/.9);
  assert.ok(err<vis.single_appointment_angle_error_upper && 2*err<Math.abs(phases[idx][2]));
  const basis=settings.map(n=>[1,...phi.map(x=>Math.cos(x*n)),...phi.map(x=>Math.sin(x*n))]);
  const inv=basis.slice(0,53).map((v,i)=>[...v,...v.map((_,j)=>Number(i===j))]);
  for(let i=0;i<53;i++){
    let k=i;
    for(let j=i+1;j<53;j++)if(Math.abs(inv[j][i])>Math.abs(inv[k][i]))k=j;
    [inv[k],inv[i]]=[inv[i],inv[k]];
    const p=inv[i][i];assert.ok(Math.abs(p)>1e-9);
    inv[i]=inv[i].map(x=>x/p);
    for(let j=0;j<53;j++)if(i!==j){
      const q=inv[j][i];inv[j]=inv[j].map((x,l)=>x-q*inv[i][l]);
    }
  }
  const coeff=inv.map(v=>v.slice(53)), norm=Math.max(...coeff.map(x=>total(x.map(Math.abs))));
  let smallest=Infinity;
  assert.equal(s.lines.length,26);
  assert.equal(s.maximum_holdout_error_below,1e-10);
  assert.equal(s.all_line_error_below,1e-6);
  for(let a=0;a<2;a++){
    const y=coeff.map(v=>total(v.map((x,i)=>x*phases[i][1+a])));
    basis.slice(53).forEach((v,i)=>near(total(v.map((x,l)=>x*y[l])),phases[i+53][1+a],s.maximum_holdout_error_below));
    let alternate=0;
    for(const [k,t] of phi.entries()){
      const row=s.lines[k], freq=2*(1-Math.cos(t)), plant=1+freq/(1+freq);
      near(row[0],t,5.1e-9);
      const val=Math.sqrt(lines.contacts[a].kick_squared[k]*lines.contacts[2].kick_squared[k])/lines.k[k]/6;
      const weight=val/Math.cos(t/2);
      smallest=Math.min(smallest,weight);
      near(Math.hypot(y[1+k],y[27+k])/weight,row[a+1],s.all_line_error_below);
      near(y[27+k],-y[1+k]*Math.tan(t/2),1e-10);
      near(row[1+a],1,s.all_line_error_below);
      near(row[3+a],1,s.all_line_error_below);
      near(row[5+a],plant,s.all_line_error_below);
      alternate+=plant*(y[1+k]*(Math.cos(6*t)-1)+y[27+k]*Math.sin(6*t));
    }
    near(alternate,bad[1+a],1e-10);
  }
  const bound=8*Math.asin(4*Math.SQRT2*1e-10/.9)*norm/smallest;
  near(Math.ceil(bound*1e6)/1e6,s.gain_error_if_sign_error_1e_10,1e-9);
}

function newChecks(free) {
  const {blind:b,standard:s,charged:c,local}=free;
  const near=(x,y,e=1e-10)=>assert.ok(Math.abs(x-y)<=e,x+' vs '+y);
  const frac=text=>{
    // The inserted stationary prices include 1,500-digit integers.
    const [p,q=1n]=text.split('/').map(BigInt);
    return Number(p*1000000000000000n/q)/1e15;
  };
  const sum=xs=>xs.reduce((x,y)=>x+y,0);
  for(const r of [b,s,c]){
    assert.equal(r.release,local.release);
    assert.equal(r.manifest_sha256,local.manifest_sha256);
    assert.equal(r.archive_sha256,local.archive_sha256);
  }
  // Every enrolled link appears in at least one exterior menu except
  // the three links carrying the fixed balancing charges.
  const links=new Set(['12,16','17,19','45,65']);
  for(const [,,u,v] of c.reports){
    assert.ok(Number.isInteger(u)&&Number.isInteger(v)&&0<=u&&u<v&&v<80);
    links.add([u,v].join());
  }
  const edges=[...links].map(k=>k.split(',').map(Number)).sort(([i,j],[a,d])=>i-a||j-d);
  assert.equal(edges.length,105);
  const vec=fn=>Array.from({length:80},(_,i)=>fn(i));
  const adj=vec(()=>[]);
  for(const [i,j] of edges){adj[i].push(j);adj[j].push(i);}
  assert.ok(adj.every(x=>x.length>0&&x.length<=3));
  const deg=adj.map(a=>a.length);
  const inverse=shift=>{
    // Solve both the balanced Laplacian (pin 79) and the shifted control.
    const rows=vec(i=>[...vec(j=>i===j?deg[i]+shift+Number(!shift&&i===79):-Number(adj[i].includes(j))),
                         ...vec(j=>Number(i===j))]);
    for(let i=0;i<80;i++){
      const p=rows[i][i]; assert.ok(p>1e-10);
      rows[i]=rows[i].map(t=>t/p);
      for(let j=0;j<80;j++)if(i!==j){
        const q=rows[j][i];
        for(let l=i;l<160;l++)rows[j][l]-=q*rows[i][l];
      }
    }
    return rows.map(r=>r.slice(80));
  };
  const G=inverse(0);
  const dot=(a,z)=>sum(a.map((x,i)=>x*z[i]));
  const read=(q,[u,v])=>dot(G[u],q)-dot(G[v],q);
  const charge=(hub,guards)=>vec(i=>i===hub?-3:Number(guards.includes(i)));

  assert.equal(b.parent_sha256,free.inputs.resolve.sha256);
  assert.deepEqual(b.path,free.resolve.ladder);
  assert.deepEqual(b.ports,[local.receiver,[4,7],[1,18],[1,25]]);
  assert.equal(b.packet_lower,free.resolve.corrected_packet_lower);
  assert.equal(b.launch_rate,free.resolve.rate_stay);
  const menu=b.menu;
  assert.equal(menu.guards_each,78*77*76/6);
  assert.equal(menu.ordered,6*menu.guards_each);
  assert.deepEqual([menu.eligible,menu.ties,menu.best_two_ties,menu.fully_remote_ties],[101,964,1,225]);
  const [i,j,left,right]=menu.remote_collision;
  assert.deepEqual([i,j,left,right],[0,1,[1,2,16],[2,18,25]]);
  const diff=charge(b.path[i],left).map((x,k)=>x-charge(b.path[j],right)[k]);
  for(const edge of edges)if(edge.every(x=>!b.path.includes(x)))near(read(diff,edge),0);
  assert.ok(b.ports.some(edge=>Math.abs(read(diff,edge))>.01));
  assert.deepEqual(b.nearest.map(x=>x.routes),[[0,1],[0,2],[1,2]]);
  assert.equal(b.unit,1e12);
  for(const {routes,guards,readings,gap_lower} of b.nearest){
    for(const [k,r] of routes.entries()){
      assert.equal(new Set([b.path[r],b.path[r+1],...guards[k]]).size,5);
      const q=charge(b.path[r],guards[k]);
      b.ports.forEach((edge,n)=>near(readings[k][n],b.unit*read(q,edge),3.02));
    }
    assert.equal(gap_lower,Math.max(...readings[0].map((x,n)=>Math.abs(x-readings[1][n])))-6);
    assert.ok(gap_lower/b.unit>2*b.error);
  }
  assert.equal(b.error,4*b.pointer_sd);
  near(b.four_read_miss_upper,4*.000063342483666,1e-9);
  const odd=b.odd;
  assert.deepEqual(odd.waits,[0,1,13,150,151,1024]);
  assert.equal(odd.forward.length,odd.waits.length);
  const direction=Math.exp(-.5)*Math.sin(2*odd.common_norm);
  odd.forward.forEach((f,k)=>{near(f,direction,6e-10);assert.equal(odd.reverse[k],-f);});
  assert.ok(direction>=odd.sign_margin+odd.sign_allowance);
  assert.equal(odd.successful_trials,Math.ceil(2*Math.log(100)/odd.sign_margin**2));
  const floor=(1-Math.sqrt(1-odd.one_copy_overlap**2))/2;
  near(floor,odd.binary_error_floor,1.1e-9);
  assert.ok(odd.binary_error_floor>.37374);

  assert.equal(s.contrast_sha256,free.motion.contrast_sha256);
  assert.equal(s.launch_sha256,free.motion.parent_sha256);
  assert.deepEqual(s.circuit,[35,33,74,75,73,34,35]);
  assert.deepEqual(s.pair,[10,36]);
  for(const [k,u] of s.circuit.slice(1).entries())assert.ok(adj[u].includes(s.circuit[k]));
  near(frac(s.even_work),(s.circuit.length-1)/18);
  assert.deepEqual(s.phase_hankel,{size:52,prime:1000003,determinant_mod:960970});
  assert.equal(s.phase_hankel.size,2*free.lines.theta.length);
  assert.equal(s.readings.length,7);
  let prior=0,theta=0;
  for(const [k,x] of s.readings.entries()){
    assert.equal(x.wait,k);
    const raw=frac(x.raw),work=frac(x.work4);
    near(frac(x.corrected),(raw+prior)/2);
    near(work,4*frac(x.corrected)/9);
    near(frac(x.phase4),theta);
    if(k>0&&k<6)near(work,3*(frac(s.readings[k+1].phase4)-frac(s.readings[k-1].phase4)));
    theta+=4*raw/54;
    prior=raw;
  }
  assert.ok(4*frac(s.readings[4].raw)/9-frac(s.readings[4].work4)>.066);
  for(const [p,name] of ['neutral','positive'].entries()){
    const a=s[name];
    assert.deepEqual(a.sites,free.motion[name].start);
    assert.equal(a.prior_deficit_upper,free.intact[name].launch_deficit);
    assert.equal(a.visibility_lower_ppm,[777389,777404][p]);
    const counts={};
    for(let n=0;n<81;n++){
      const q=Array(9).fill(1);
      for(let t=0;t<3;t++)q[3*t+Math.floor(n/3**t)%3]=((Math.floor(n/27)===t)===!!p)?-3:0;
      const d=q[a.sites.indexOf(36)]-q[a.sites.indexOf(10)];
      counts[d]=(counts[d]||0)+1;
    }
    assert.deepEqual(counts,a.counts);
    const moment=l=>sum(Object.entries(counts).map(([d,n])=>n*Math.abs(+d)**l))/(81-counts[0]);
    near(moment(1),frac(a.mean_abs_nonzero));
    near(moment(2),frac(a.mean_square_nonzero));
  }

  const a=c.analysis, resistance=frac(c.resistance);
  assert.deepEqual(c.first_centers,vec(k=>k).filter(k=>deg[k]===3));
  assert.equal(c.first_centers.length,53);
  const cheapest=[];
  for(let x=0;x<80;x++)for(let y=0;y<x;y++){
    const r=G[x][x]+G[y][y]-2*G[x][y];
    assert.ok(r>=resistance-1e-11);
    if(Math.abs(r-resistance)<1e-11)cheapest.push([y,x]);
  }
  assert.deepEqual(cheapest,[[37,78]]);
  assert.ok(resistance<2/3);
  const winners=[];
  for(const h of c.first_centers)for(const [x,y] of [[37,78],[78,37]]){
    if(adj[h].includes(x)&&h!==y&&!adj[h].includes(y))winners.push([h,x,y]);
  }
  assert.deepEqual(c.next_placements,winners);
  const J=inverse(resistance),source=h=>h===-1?charge(9,[6,11,78]):charge(h,adj[h]);
  for(const h of [1,10,66,9,-1]){
    const q=source(h),base=(3+(h===-1?resistance:0))/18;
    const [native,added,contact]=c.standard_prices[h].map(frac);
    near(native,base);
    near(contact,base+1/6);
    near(added,base+dot(q,J.map(x=>dot(x,q)))/18);
  }
  assert.equal(c.unit,1e12);
  assert.deepEqual(c.counts,[86,90,91]);
  assert.equal(c.reports.length,sum(c.counts));
  let row=0;
  for(const [i,j] of [[1,10],[1,66],[9,-1]]){
    const excluded=v=>[12,19,45].includes(v)||source(i)[v]||source(j)[v];
    for(const [u,v] of edges){
      if(excluded(u)||excluded(v))continue;
      const [p,q,x,y,...z]=c.reports[row++];
      assert.deepEqual([p,q,x,y],[i,j,u,v]);
      for(const [ix,h] of [i,j].entries()){
        const net=source(h);
        net[u]=net[19]=net[45]=1;net[12]=-3;
        const bill=(1-2*read(net,[u,v]))/18;
        const added=(J[u][u]+J[v][v]-2*J[u][v]-2*(dot(J[u],net)-dot(J[v],net)))/18;
        near(z[2*ix]/c.unit,bill,6e-13);
        near(z[2*ix+1]/c.unit,bill+added,6e-13);
      }
      if(j!==-1)assert.equal(z[0],z[2]);
    }
  }
  assert.equal(row,c.reports.length);
  assert.deepEqual(a.rank,[77,78,79]);
  assert.equal(a.lines,79);
  assert.equal(a.spectrum.length,a.lines);
  assert.equal(a.modulus,1000003);
  assert.equal(new Set(a.selected).size,78);
  assert.equal(a.held,c.reports.length-a.selected.length);
  assert.ok(a.selected.every(k=>Number.isInteger(k)&&k>=0&&k<c.reports.length));
  assert.equal(a.selected.filter(k=>k<176).length,77);
  assert.ok(a.selected.includes(a.examples.displaced)&&!a.selected.includes(a.examples.holdout));
  const contrast=(key,col)=>{const t=c.reports[a.examples[key]];return (t[col]-t[col+2])/c.unit;};
  near(contrast('standard',5),-.004025992109);
  near(contrast('displaced',4),-.012672879998);
  near(contrast('holdout',4),.011769000329);
  assert.deepEqual([a.fit_error_below,a.holdout_error_below,a.gain_uncertainty_upper],[1e-7,1e-9,.0000247]);
  let previous=0;
  for(const [k,n,p,t] of a.spectrum){
    assert.ok(k>previous&&k<6);previous=k;
    near(n,1,a.fit_error_below);
    near(p,1+k/(k+resistance),a.fit_error_below);
    near(t,1+k/4,a.fit_error_below);
  }
  near(sum(a.spectrum.map(r=>r[0])),sum(deg),4e-8);
  near(sum(a.spectrum.map(r=>r[0]**2)),sum(deg.map(d=>d*(d+1))),4e-7);
}

function driveChecks(free) {
  const r=free.drive, b=r.store, a=free.motion, d=BigInt(b.denominator);
  assert.equal(r.previous_sha256,free.inputs.motion.sha256);
  for(const key of ['manifest_sha256','release','archive_sha256','unit','quiet']) assert.equal(r[key],a[key]);
  assert.deepEqual([b.cap,b.width,b.initial_upper],[28672,16384,45069]);
  const k=BigInt(b.cap),w=BigInt(b.width);
  assert.equal(BigInt(b.labels),(d*(2n*(k+12n)+w)+1n)*(k+w+1n)**26n);
  const ticks=b.quantum_ticks.map(BigInt);
  assert.equal(ticks.length,26);
  assert.ok(ticks.every((v,i)=>v>2n*d && v<6n*d && (!i || v>ticks[i-1])));
  assert.ok((17000-b.cap*Math.log(2))/6 < Math.log(1e-180));
  const rows=[[478836,8873,8874,15710,15711,285237],[488902,8223,8225,15302,15303,256016],
      [497635,8954,8956,16832,16833,175924],[432480,5085,5086,9139,9141,166190]];
  for(const key of ['neutral','positive']){
    const t=r[key];
    for(const [i,x] of [t.together,t.apart].entries()){
      assert.equal(x.steps.length,13);
      assert.equal(x.steps.reduce((m,n)=>m+n,0),x.bookings);
      assert.deepEqual([x.bookings,x.mean.lower,x.mean.upper,x.sharp.lower,x.sharp.upper,x.exchange_deficit_upper],rows.shift());
      for(const v of [x.mean,x.sharp])assert.ok(v.at[0]>0 && v.at[0]<=x.steps[v.at.at(-1)]);
      assert.ok(x.sharp.at[1]>=0 && x.sharp.at[1]<81);
      assert.ok(x.ideal_deficit_upper<x.exchange_deficit_upper && x.exchange_deficit_upper<1e6);
      assert.equal(x.released_upper<a[key].allowed_upper,i===0);
      assert.ok(Math.abs(x.released_upper-a[key].release_upper-x.mean_change_upper)<=1);
    }
    assert.ok(t.together.mean.lower>t.apart.mean.upper);
    assert.ok(t.together.mean.upper*60<a[key].together.first_transverse_whole_units);
    assert.equal(t.split_ppm,Math.floor(1e6*r.unit/(150*t.apart.mean_change_upper)));
    assert.ok(t.split_ppm>free.mixed[key].achievable_ppm && t.split_ppm<free.mixed[key].cases.budget.upper_ppm);
  }
}

function interactionChecks(free,G) {
  const {interaction:r, basis:b, flavours:f}=free;
  for(const data of [r,b,f]){
    for(const k of ['archive_sha256','manifest_sha256','release'])assert.equal(data[k],free.local[k]);
    assert.equal(data.unit,1e12);
  }
  assert.equal(r.drive_sha256,free.inputs.drive.sha256);
  assert.equal(f.prior_sha256,free.inputs.basis.sha256);
  assert.equal(r.single_inputs,45);
  assert.deepEqual(r.strict_changes,[[-3,0],[0,3]]);
  assert.equal(r.error_pp12,100000);
  assert.deepEqual(r.waits,[1,16,256,4096,65536]);
  assert.deepEqual(r.slots,[[0,1,3,4],[3,5,6,7],[6,8,0,2],[1,2,4,5]]);
  const rect=([i,j,k,l])=>G[i][k]-G[j][k]-G[i][l]+G[j][l];
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10);
  let q=0;
  for(const k of ['neutral','positive']){
    const parent=free.motion[k];
    for(const route of ['launch','together','apart']){
      const z=r[k][route];
      assert.deepEqual(z.decoded,(route==='launch'?parent.start:parent[route].end).slice(0,9));
      assert.equal(z.connected,route!=='apart');
      assert.equal(z.coarse,[9,10,4,18,3,11][q++]);
      assert.equal(z.coarse_intact,1);
      assert.equal(z.coarse_connected,Number(z.connected));
      assert.equal(z.records.length,4);
      for(const [i,record] of z.records.entries()){
        const M=rect(r.slots[i].map(v=>z.decoded[v]));
        near(record.mixed_pp12/r.unit,M);
        assert.equal(record.scale,k==='neutral'?16:4);
        near(record.phase_pp12/r.unit,-record.scale*M/54);
      }
      assert.equal(z.prediction_pp12,z.records[3].mixed_pp12);
      const x=z.input_radius_pp12/r.unit, t=z.detector_pp12/r.unit, e=2*x*t+x*x;
      const v=1-2*x-t*t/2-e;
      assert.ok(v>.99917 && z.phase_error_pp12/r.unit<.000000424);
      near(v,z.visibility_pp12/r.unit);
      near(e/v,z.phase_error_pp12/r.unit);
    }
  }
  assert.equal(b.rank,27);
  assert.equal(b.readings.length,b.rank);
  for(const row of b.readings)near(row.phase,-16*rect(row.pairs)/54);
  near(b.control.with_interaction,b.readings[0].phase-4/75);
  near(f.control.base_phase,b.readings[0].phase/4);
  near(f.control.added_phase,f.control.base_phase-1/300);
  const sites=b.layouts[0].groups.flat().sort((a,b)=>a-b);
  const pairs=sites.flatMap(i=>sites.filter(j=>j!==i).map(j=>[i,j]));
  for(const [type,menu] of [['original',f.original],['alternative',f.alternative]]){
    for(const [directed,block] of [[false,menu.symmetric],[true,menu.ordered]]){
      assert.equal(block.rank,directed?55:27);
      assert.equal(block.settings.length,block.rank);
      const columns=pairs.filter(([i,j])=>directed||i<j);
      const matrix=block.settings.map(([layout,i,j,k,l])=>{
        const owner=v=>f.layouts[layout].groups.findIndex(g=>g.includes(v));
        assert.ok([0,1,type==='original'?2:3].includes(layout));
        assert.equal(owner(i),owner(j));
        assert.equal(owner(k),owner(l));
        assert.notEqual(owner(i),owner(k));
        const at=(a,b)=>((a===i)-(a===j))*((b===k)-(b===l));
        return columns.map(([a,b])=>at(a,b)+(directed?0:at(b,a)));
      });
      // Recompute the leading independent minor, including its winding factor.
      let n=0,det=1;
      for(let j=0;j<columns.length && n<matrix.length;j++){
        const pivot=matrix.findIndex((row,i)=>i>=n&&Math.abs(row[j])>1e-8);
        if(pivot===-1)continue;
        [matrix[n],matrix[pivot]]=[matrix[pivot],matrix[n]];
        const scale=matrix[n][j];
        det*=scale*(pivot===n?1:-1);
        for(let i=n+1;i<matrix.length;i++){
          const factor=matrix[i][j]/scale;
          for(let k=j;k<columns.length;k++)matrix[i][k]-=factor*matrix[n][k];
        }
        n++;
      }
      assert.equal(n,block.rank);
      near(Math.abs(det),Math.abs(block.det));
      assert.equal(Math.abs(block.det),directed && type==='original'?3:1);
    }
  }
}

function originChecks(free) {
  const {passive:p,clockOrigin:s,chargeOrigin:c,local}=free;
  const near=(x,y,e=1e-9)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<=e,x+' vs '+y);
  const frac=r=>{const [a,b=1]=r.split('/').map(Number);return a/b;};
  const sum=a=>a.reduce((x,y)=>x+y,0);
  const mean=a=>sum(a)/a.length;
  for(const r of [p,s,c])for(const k of ['archive_sha256','manifest_sha256','release'])assert.equal(r[k],local[k]);
  // Rebuild the measured contact graph from the exterior bills, including the three guard links.
  const vec=f=>Array.from({length:80},(_,i)=>f(i));
  const adj=vec(()=>new Set());
  for(const [a,b] of [[12,16],[17,19],[45,65],...free.charged.reports.map(x=>x.slice(2,4))]){
    adj[a].add(b);adj[b].add(a);
  }
  assert.equal(sum(adj.map(x=>x.size)),210);
  const lap=vec(i=>[...vec(j=>i===j?adj[i].size+Number(i===0):-Number(adj[i].has(j))),...vec(j=>Number(i===j))]);
  for(let i=0;i<80;i++){
    const pivot=lap[i][i];assert.ok(pivot>1e-10);
    lap[i]=lap[i].map(x=>x/pivot);
    for(let j=0;j<80;j++)if(j!==i){
      const q=lap[j][i];
      for(let k=i;k<160;k++)lap[j][k]-=q*lap[i][k];
    }
  }
  const G=lap.map(x=>x.slice(80));
  interactionChecks(free,G);
  sharedChecks(free,G);
  const drop=(a,b)=>vec(i=>G[a][i]-G[b][i]);
  assert.equal(p.filter_sha256,free.inputs.resolve.sha256);
  assert.deepEqual(p.waits,local.waits);
  assert.deepEqual(p.receiver,local.receiver);
  assert.deepEqual(p.records.map(r=>r.owners),[[1,3],[10,11],[25,66]]);
  assert.deepEqual([p.source_sign_error,p.phase_error,p.late_pointer_sd,p.detector_sign_error,p.empty_sign],[.003,.005,.01,.000363,.5]);
  assert.equal(p.calibration_trials,Math.ceil(2*Math.log(600)/p.source_sign_error**2));
  const W1=8*Math.exp(-.5)-2, E=p.detector_sign_error;
  const loss=E*W1+82*Math.exp(-20)+1e-8;
  const lower=x=>x-loss-25*(2*E+2*Math.exp(-20)+1e-8);
  for(const row of p.records){
    const [a,b]=row.owners,d=drop(a,b),s0=row.norm_squared,v=Math.exp(-s0/2);
    near(v,row.visibility);
    const one=t=>s0*Math.exp(-s0)/(2*(1-v*t));
    let lo=1,hi=-1,miss=0,total=0;
    const pool=vec(i=>i).filter(i=>i!==a&&i!==b);
    for(let i=0;i<76;i++)for(let j=i+1;j<77;j++)for(let k=j+1;k<78;k++){
      const angle=-(9+6*(d[pool[i]]+d[pool[j]]+d[pool[k]]-3*d[a]))/108;
      lo=Math.min(lo,angle);hi=Math.max(hi,angle);
      miss+=Number(one(Math.cos(angle))<.94); total++;
    }
    assert.equal(row.placements,total);assert.equal(row.unadjusted_below_94,miss);
    assert.equal(row.extrema.length,2);
    for(const [k,x] of row.extrema.entries()){
      assert.equal(new Set([a,b,...x.guards]).size,5);assert.equal(x.guards.length,3);
      near(x.steady,sum(x.guards.map(n=>d[n]))-3*d[a]);
      near(x.phase,[lo,hi][k]);near(x.phase,-(9+6*x.steady)/108);
      near(x.blank_quarter,(1+v*Math.sin(x.phase))/2);
    }
    near(row.calibration_bias_upper,Math.max(...[lo,hi].map(t=>Math.abs(t-v*Math.sin(t)))));
    assert.ok(row.calibration_bias_upper+p.source_sign_error+.0004<p.phase_error);
    near(row.fixed_phase_best,one(Math.cos((hi-lo)/2)),2e-9);assert.ok(row.fixed_phase_best<.94);
    const good=one(Math.cos(p.phase_error)),late=Math.exp(-.5*(p.late_pointer_sd/18)**2);
    near(row.rate_min,(1-v)/4); near(row.rate_max,(1-v*Math.cos(p.phase_error))/4);
    near(row.exactly_one,one(1)); near(row.one_sign_min,good/W1);
    near(row.packet_lower,lower(good));near(row.late_packet_lower,lower(one(late)));
    near(row.late_rate,(1-v*late)/8);near(row.marked_upper,one(0)+loss);
    assert.equal(row.frozen_upper.length,p.waits.length);near(row.frozen_upper[0],one(1)+loss);
    assert.ok(row.frozen_upper.slice(2).every(t=>t>0&&t<.31)&&row.other_upper>0&&row.other_upper<.06);
    assert.ok(row.unclosed_any_one>0&&row.unclosed_any_one<.5/Math.E);
  }

  assert.equal(s.sha256['contrast_floor/readings.json'],free.motion.contrast_sha256);
  assert.deepEqual(s.guards,[12,19,45]);assert.equal(s.unit,1e12);
  assert.deepEqual([s.phase_resolution,s.calibration_resolution,s.added_at_7],['1/100000','1/100000','9/50']);
  const edge=(i,j)=>[Math.min(i,j),Math.max(i,j)].join(',');
  const tree=new Set();
  for(const t of s.standards){
    const [a,b]=t.link,d=drop(a,b);
    tree.add(edge(a,b));assert.ok(adj[a].has(b));
    near(frac(t.drop),sum(s.guards.map(x=>d[x]))-3*d[a]);
    near(frac(t.price),.5+frac(t.drop)/3);
    near(frac(t.price),-6*Math.atan2(2*t.sin_plus-1,2*t.cos_plus-1));
  }
  assert.equal(tree.size,9);assert.equal(s.standards.length,9);
  const words=positive=>Array.from({length:81},(_,n)=>{
    const q=Array(9).fill(1);
    for(let k=0;k<3;k++)q[3*k+Math.floor(n/3**(3-k))%3]=((k===n%3)===positive)?-3:0;
    return [...q,positive?-3:0];
  });
  for(const port of [9,7]){
    const r=s['port'+port],u=r.sites;
    assert.deepEqual(u,[6,20,16-port,10,11,36,37,39,78,port]);
    const depth=Math.max(...Object.values(r.paths).map(a=>a.length-1));
    assert.equal(r.largest_depth,depth);
    for(const i of u.slice(0,9)){
      const h=r.paths[i];assert.equal(h[0],i);assert.equal(h.at(-1),port);
      assert.equal(h.length,new Set(h).size);
      h.slice(1).forEach((a,k)=>assert.ok(tree.has(edge(h[k],a))));
    }
    const w=x=>sum(x.map((v,i)=>v*sum(x.map((t,j)=>t*G[u[i]][u[j]]))))/18;
    const N=words(false),P=words(true),bills=[],pair=[],wrapped=[];
    let hit=0;
    for(const [i,x] of N.entries())for(const [j,y] of P.entries()){
      const k=x.findIndex((v,a)=>v!==y[a]);
      if(k===9||x[k]!==-3||y[k]!==0||x.some((v,a)=>a!==9&&a!==k&&v!==y[a]))continue;
      const bill=w(x)-w(y); bills.push(bill);
      if(r.marker.neutral===i&&r.marker.positive===j){
        hit++;assert.equal(r.marker.from_site,u[k]);near(frac(r.marker.neutral_minus_positive),bill);
      }
      pair.push(bill+.02*(x[0]*x[u.indexOf(7)]-y[0]*y[u.indexOf(7)]));
      const angle=(bill+.8125*(port**2-u[k]**2))/6;
      wrapped.push(6*Math.atan2(Math.sin(angle),Math.cos(angle)));
    }
    assert.equal(hit,1); assert.equal(bills.length,162); assert.equal(r.bridges,bills.length);
    assert.equal(r.positive,bills.filter(t=>t>0).length);
    const q=mean(bills),shift=q+(port===7?1:-1/9)*frac(s.added_at_7);
    near(frac(r.mean_n_minus_p),q);near(frac(r.whole_field_n_minus_p),q,1e-6);
    near(frac(r.shifted_mean),shift);
    assert.ok(shift*q<0&&r.min_overlap_ppb>999999000&&r.min_overlap_ppb<1e9);
    const err=r.mode_bias_upper/s.unit;
    assert.ok(err>0&&err<.000006);
    near(r.with_resolution_upper/s.unit,err+6*(depth+1)*frac(s.phase_resolution)+depth*frac(s.calibration_resolution),1e-12);
    for(const [key,m] of Object.entries({reference:q,one_site:shift,wrapped:mean(wrapped)})){
      const v=r.clock[key];assert.ok(v.largest_error>0&&v.largest_error<err);
      near(v.raw_mean,m,err);near(v.corrected_mean,q,err);
    }
    near(r.clock.pair_control,mean(pair),err);
  }

  assert.equal(c.seed,2026120113);
  const m=c.calibration, uncovered=[],covered=[],weights=new Map();
  for(const i of free.charged.first_centers){
    const tips=[...adj[i]].sort((a,b)=>a-b);
    const pairs=tips.map(a=>[a,tips.find(k=>k!==a&&adj[k].size===3&&!adj[k].has(a))]);
    if(pairs.some(([,k])=>k===undefined)){uncovered.push(i);continue;}
    const r=m.covered[covered.length];covered.push(i);
    assert.equal(r.center,i);assert.deepEqual(r.tip_and_reference,pairs);
    assert.equal(r.unequal_spoke_bills.length,3);
    near(frac(r.unequal_total),sum(r.unequal_spoke_bills.map(frac)));
    for(const [k,b] of r.unequal_spoke_bills.entries()){
      const j=frac(b)*18*105-106,e=edge(i,tips[k]);
      near(j,Math.round(j));assert.ok(j>=-1e-8&&j<=104+1e-8);
      if(weights.has(e))near(j,weights.get(e));
      weights.set(e,Math.round(j));
    }
  }
  assert.equal(covered.length,44);assert.equal(m.covered.length,44);assert.deepEqual(m.uncovered,uncovered);
  assert.equal(weights.size,new Set(weights.values()).size);
  assert.equal(m.covered.find(x=>x.center===10).unequal_total,'25/126');
  near(frac(m.common_bill),1/18);near(frac(m.native_total),3*frac(m.common_bill));
  assert.equal(m.contact_inferred,m.native_total);near(frac(m.contact_actual),frac(m.native_total)+12/72);
  assert.deepEqual(c.marks,{local_terms:104,terminal_matrices:2*120*157,active_weak:36068,mod_three_violations:0});
  assert.deepEqual(c.comparisons.map(r=>r.records),[0,1,19,56,113]);
  for(const r of c.comparisons){
    for(const [name,price] of Object.entries({bridge:-.5,supplied_native:frac(m.native_total),supplied_contact:frac(m.contact_actual)})){
      assert.equal(r[name].length,2);
      [Math.cos,Math.sin].forEach((f,k)=>near(r[name][k],(1+f(price*r.records/6))/2,6e-13));
    }
    assert.deepEqual(r.uncleared,[.5,.5]);
  }
}

function sharedChecks(free,G) {
  const u=free.shared;
  for (const k of ['manifest_sha256','archive_sha256','release'])assert.equal(u[k],free.local[k]);
  assert.equal(u.phase_sha256,free.inputs.interaction.sha256);
  assert.deepEqual([u.unit,u.horizon,u.error],[1e9,65536,30000000]);
  const edges=[[12,16],[17,19],[45,65],...free.charged.reports.map(x=>x.slice(2,4))];
  const links=[...new Set(edges.map(([a,b])=>Math.min(a,b)*80+Math.max(a,b)))].sort((a,b)=>a-b).map(n=>[Math.floor(n/80),n%80]);
  assert.equal(links.length,105);
  for(const [i,pair] of Object.entries(u.addresses))assert.deepEqual(pair,links[i]);
  function verify(row) {
    const {wait:t,center:c,currents:d,seams,products,lower}=row;
    assert.equal(products.length,4);
    assert.ok(products.every(v=>Number.isSafeInteger(v)&&Math.abs(v)<=u.unit));
    const [x,y,z,w]=products;
    assert.ok(x-y+z+w>=lower);
    assert.ok(lower-4*u.error>Math.sqrt(8)*u.unit);
    assert.ok(Number.isInteger(t)&&t>0&&t<=u.horizon&&[0,1,2].includes(c));
    assert.equal(new Set(seams.flatMap(j=>u.addresses[j])).size,6);
    // Two odd and one even stationary pair phases at the proposed count.
    for(const [i,j] of [[0,1],[0,2],[1,2]]){
      const [a,b]=u.addresses[seams[i]], [k,l]=u.addresses[seams[j]];
      const phase=-t*d[i]*d[j]*(G[a][k]-G[b][k]-G[a][l]+G[b][l])/54;
      assert.ok((i===c||j===c?-1:1)*Math.cos(phase)>0.6);
    }
  }
  verify(u.native);
  assert.deepEqual(u.native.contacts,free.selection.contacts);
  assert.deepEqual(u.native.seams.map(i=>links[i]),u.native.contacts);
  assert.deepEqual(u.native.currents,[3,3,3]);
  assert.equal(u.native.wait,55474);
  assert.deepEqual(u.native.products,[956563183,-899786943,914243168,939142181]);
  const floors=[];
  for(const key of ['neutral','positive'])for(const route of ['launch','together','apart']){
    const r=u.cases[key][route], spots=free.interaction[key][route].decoded;
    assert.equal(r.count,81);
    assert.equal(r.readings.length,r.count);
    const observed=new Set();
    for(const row of r.readings){
      verify(row);
      assert.equal(row.currents.filter(d=>Math.abs(d)===4).length,key==='neutral'?2:1);
      const tags=row.currents.map((d,k)=>{
        assert.ok([1,4].includes(Math.abs(d)));
        const [a,b]=links[row.seams[k]];
        const group=spots.slice(3*k,3*k+3);
        assert.ok(group.includes(a)&&group.includes(b));
        const weak=d>0?a:b;
        const choices=links.filter(p=>p.includes(weak)&&p.every(j=>group.includes(j))).flat().filter(j=>j!==weak);
        assert.equal(Math.min(...choices),weak===a?b:a);
        return [weak,Math.abs(d)];
      });
      observed.add(JSON.stringify(tags));
    }
    assert.equal(observed.size,r.count);
    assert.equal(r.lower,Math.min(...r.readings.map(z=>z.lower)));
    floors.push(r.lower);
  }
  assert.deepEqual(floors,[3123546262,2995919767,3038929597,3297388241,3378344637,3304950192]);
}

function releaseChecks(free) {
  const {selection:s,paired:p,responseFree:r,local}=free;
  const near=(a,b,eps=1e-12)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=eps,a+' vs '+b);
  const sum=xs=>xs.reduce((v,x)=>v+x,0);
  const mean=xs=>sum(xs)/xs.length;
  for(const study of [s,p,r])for(const key of ['release','manifest_sha256','archive_sha256'])assert.equal(study[key],local[key]);
  assert.deepEqual(s.contacts,free.passive.records.map(x=>x.owners));
  assert.deepEqual(s.gram,[[2,-1,0],[-1,2,0],[0,0,2]]);
  assert.equal(s.unit,1e14);
  assert.equal(s.one_lines.length,26);assert.equal(s.phase.length,26);
  assert.ok(s.one_lines.every(x=>Number.isSafeInteger(x)&&x>0));
  assert.equal(s.power.length,8);assert.equal(s.power[0],0);
  for(const [i,q] of free.passive.records.entries())near(s.power[4>>i],q.norm_squared,1e-10);
  const one=mean(s.power.map(x=>x*Math.exp(-x)));
  near(s.one,one); near(sum(s.one_lines)/s.unit,one);
  const observe=raw=>{
    assert.equal(raw.length,2);
    let joint=0,field=0;
    for(const bank of raw){
      assert.equal(bank.length,3);
      for(const [k,counts] of bank.entries()){
        assert.equal(counts.length,2);assert.ok(counts.every(x=>Number.isSafeInteger(x)&&x>=0));
        const a=(k===1?-1:1)/(2*s.unit);
        joint+=a*(counts[0]-counts[1]);field+=a*sum(counts);
      }
    }
    return [joint,field];
  };
  assert.deepEqual(s.records.map(x=>x.n),[0,1,7,13,150,151,1024,262144]);
  const start=s.records[0];
  for(const x of [...s.records,s.marked,s.single_contact]){
    const [joint,field]=observe(x.raw);
    near(x.joint,joint,1.1e-14);near(x.field,field,1.1e-14);
  }
  for(const x of s.records){
    const [joint,field]=observe(x.matched_raw);
    near(joint,one**2);near(field,start.field);near(x.one,one);
    near(x.matched[0],joint,1.1e-14);near(x.matched[1],field,1.1e-14);
    const prediction=sum([Math.cos,Math.sin].map(fn=>sum(s.one_lines.map((q,i)=>q*fn(x.n*s.phase[i])/s.unit))**2));
    near(x.prediction,prediction,2e-12); near(x.prediction,x.joint);
  }
  const eps=s.sign_error;
  assert.equal(eps,1e-6);assert.equal(s.illustrative_trials,Math.ceil(2*Math.log(20000)/eps**2));
  near(s.yield_ratio_lower,(one-eps)/(one+eps)-1e-10);
  near(s.purity_lower,(one**2-eps)/(one+eps)**2-1e-9,3e-11);
  near(s.entanglement_lower,start.joint-start.field-2*eps-1e-12);
  near(s.stop_gap_lower,start.joint-s.records[1].joint-2*eps-1e-12);
  assert.ok(s.stop_gap_lower>0&&s.entanglement_lower>0&&s.marked.joint<s.marked.field);
  near(s.marked.field,start.field);near(s.single_contact.joint,s.single_contact.field);
  near(s.single_contact.joint,(s.power[1]*Math.exp(-s.power[1])/2)**2);

  assert.equal(r.seed,2026120113);assert.equal(r.distinct_outputs,47+2*4);
  assert.deepEqual(r.ends,[3,9,26]);assert.deepEqual(r.readings.map(x=>x.owners),s.contacts);
  assert.equal(r.unit,1e12);assert.equal(r.loss,2e10);assert.equal(r.error,1e6);
  assert.equal(r.frequencies.length,26);
  s.phase.forEach((v,i)=>near(r.frequencies[i]/r.unit,v));
  const eta=r.loss/r.unit;
  for(const [k,row] of r.readings.entries()){
    const {ordinary:o,hidden:h,fast:f}=row.tests;
    const A=-Math.log(2*o.vacuum/r.unit-1),v=Math.exp(-A)/2;
    assert.ok(A>0&&A<1);
    const m=row.band_occupation.map(x=>x/r.unit);
    assert.equal(m.length,3);assert.ok(m.every(q=>q>0&&2*q<A));near(sum(m),A,2.5e-12);
    assert.equal(row.angles.length,3);assert.equal(row.angles[0],0);
    for(const fn of [Math.sin,Math.cos])near(sum(m.map((x,i)=>x*fn(row.angles[i]/r.unit))),0,2e-12);
    near(row.spontaneous/r.unit,free.passive.records[k].unclosed_any_one,6e-11);
    near(row.spontaneous/r.unit,v*A,1.2e-12);
    assert.equal(o.matched,row.spontaneous);assert.equal(o.dark,0);assert.equal(h.dark,0);
    // Total emitted mode work is the energy in the transverse part of the write.
    assert.ok(row.extra_energy>0&&row.extra_energy<r.unit/4);
    for(const [t,loss,removed] of [[o,0,0],[f,17*eta,eta*m[2]],[h,eta,eta*A]]){
      assert.equal(t.vacuum,o.vacuum);near(t.loss_trace/r.unit,loss);
      near(t.mixed/r.unit,v*(loss+A-removed)/26);
      const q=removed/eta;
      near(t.matched/r.unit,v*(removed+(A-q+Math.sqrt(1-eta)*q)**2)/A,2.5e-12);
      assert.ok(t.trace_ceiling>=t.loss_trace);
      near(t.trace_ceiling/r.unit,(loss-removed)/(1-A),4e-12);
    }
    near(f.dark/r.unit,v*(eta*m[2]+((1-Math.sqrt(1-eta))*m[2])**2)/A,2e-12);
    const err=(r.error+1)/r.unit,B=-Math.log(2*(o.vacuum/r.unit-err)-1);
    assert.equal(row.trace_limit,Math.ceil(54*Math.exp(B)*err/(1-B)*r.unit));
    assert.ok(row.trace_limit/r.unit<.0000582&&h.mixed>o.mixed&&f.dark>0);
  }
  const vec=f=>Array.from({length:80},(_,i)=>f(i));
  const adj=vec(()=>new Set());
  for(const [a,b] of [[12,16],[17,19],[45,65],...free.charged.reports.map(x=>x.slice(2,4))]){
    adj[a].add(b);adj[b].add(a);
  }
  assert.equal(sum(adj.map(x=>x.size)),210);
  const lap=vec(i=>[...vec(j=>i===j?adj[i].size+Number(i===0):-Number(adj[i].has(j))),...vec(j=>Number(i===j))]);
  for(let i=0;i<80;i++){
    const pivot=lap[i][i];assert.ok(pivot>1e-10);
    lap[i]=lap[i].map(x=>x/pivot);
    for(let j=0;j<80;j++)if(j!==i){
      const q=lap[j][i];
      for(let k=i;k<160;k++)lap[j][k]-=q*lap[i][k];
    }
  }
  const G=lap.map(x=>x.slice(80));
  for(const x of r.readings){
    const [i,j]=x.owners;
    near(x.extra_energy/r.unit,(1-G[i][i]+G[i][j]+G[j][i]-G[j][j])/4);
  }
  assert.equal(p.unit,1e12);assert.equal(p.input_sha256,free.motion.parent_sha256);
  assert.deepEqual(p.held,[0,4]);assert.equal(p.cells.length,9);
  const B=p.cells.map(([a,b])=>{assert.ok(adj[a].has(b));return a;});
  const range=Array.from({length:81},(_,i)=>i);
  const dot=(x,y)=>sum(x.map((q,i)=>q*y[i]));
  const product=(x,H)=>H.map(t=>dot(x,t));
  const check=(span,value)=>{
    assert.equal(span.length,2);
    const [l,h]=span;
    assert.ok(Number.isSafeInteger(l)&&Number.isSafeInteger(h)&&h-l===1);
    near((l+h)/2,value*p.unit,.72);
  };
  // Check both optimum assignments by bounding every alternating cycle.
  const optimum=(grid,perm,sign)=>{
    assert.deepEqual([...perm].sort((a,b)=>a-b),range);
    const bills=grid.map((row,i)=>row[perm[i]]);
    const d=grid.map((row,i)=>perm.map(j=>sign*(row[j]-bills[i])));
    for(let k=0;k<81;k++)for(let i=0;i<81;i++)for(let j=0;j<81;j++){
      const v=d[i][k]+d[k][j];
      if(v<d[i][j]-1e-12)d[i][j]=v;
    }
    assert.ok(range.every(i=>d[i][i]>-1e-10));
    return mean(bills);
  };
  for(const port of [7,9]){
    const layout=p.layouts[port],A=layout.core;
    assert.deepEqual(A,free.clockOrigin['port'+port].sites.slice(0,9));
    const slots=[...A,...B],w=slots.map(i=>G[0][i]-G[4][i]);
    const H=slots.map(i=>slots.map(j=>G[i][j]));
    const classes=['neutral','positive'].map((label,sector)=>{
      const report=layout[label];
      const q=range.map(n=>{
        const x=Array(9).fill(1);
        for(let k=0;k<3;k++)x[3*k+Math.floor(n/3**(3-k))%3]=((k===n%3)===!!sector)?-3:0;
        const used=new Set([...A,port,0,4,8,12,15]);
        p.cells.forEach(([i,j],k)=>{
          const center=x[k]===1?j:i;
          assert.equal(adj[center].size,3);
          for(const u of [center,...adj[center]]){assert.ok(!used.has(u));used.add(u);}
        });
        return x;
      });
      assert.equal(report.stars,sector?'7/6':'5/6');
      const stars=(5+2*sector)/6,hold=report.held;
      let best=0;
      const grid=q.map((x,i)=>q.map((y,j)=>{
        const z=[...x,...y.map(t=>-t)];
        const reading=dot(z,w);
        best=Math.max(best,Math.abs(reading));
        if(i===0&&j===0){check(hold.first,reading);check(hold.exchange_difference,reading/3);}
        if(i===hold.pair[0]&&j===hold.pair[1])check(hold.reading,reading);
        return stars+dot(z,product(z,H))/18;
      }));
      assert.ok(hold.pair.length===2&&hold.pair.every(i=>range.includes(i)));
      near(Math.abs(hold.reading[0]/p.unit),best,2e-12);
      const least=optimum(grid,report.least_perm,1),largest=optimum(grid,report.largest_perm,-1);
      const matched=mean(range.map(i=>grid[i][i])),independent=mean(grid.map(mean));
      for(const [k,bill] of Object.entries({least,largest,matched}))check(report[k],bill);
      return {least,largest,matched,independent};
    });
    for(const [key,other] of [['least','largest'],['largest','least'],['matched','matched'],['independent','independent']]){
      const diff=classes[0][key]-classes[1][other];
      check(layout[key].whole,diff);check(layout[key].corrected,diff+1/3);
      assert.equal(diff<0,key==='least');assert.ok(diff+1/3>.13);
    }
  }
}

function nextChecks(free) {
  const {localCopies:l,opposite:o,chargeProbe:p,selection:s,local}=free;
  const near=(a,b,eps=1e-12)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=eps,a+' vs '+b);
  const sum=xs=>xs.reduce((a,b)=>a+b,0);
  const mean=xs=>sum(xs)/xs.length;
  const dot=(a,b)=>sum(a.map((x,i)=>x*b[i]));
  const frac=t=>{const [a,b]=t.split('/').map(Number);return a/b;};
  for(const data of [l,o,p])for(const name of ['release','manifest_sha256','archive_sha256'])assert.equal(data[name],local[name]);
  // The chart recovered independently from all exterior comparisons.
  const vec=f=>Array.from({length:80},(_,i)=>f(i));
  const adj=vec(()=>new Set());
  for(const [a,b] of [[12,16],[17,19],[45,65],...free.charged.reports.map(x=>x.slice(2,4))]){
    adj[a].add(b);adj[b].add(a);
  }
  assert.equal(sum(adj.map(x=>x.size)),210);
  const lap=vec(i=>[...vec(j=>i===j?adj[i].size+Number(i===0):-Number(adj[i].has(j))),...vec(j=>Number(i===j))]);
  for(let i=0;i<80;i++){
    const pivot=lap[i][i];assert.ok(pivot>1e-10);
    lap[i]=lap[i].map(x=>x/pivot);
    for(let j=0;j<80;j++)if(j!==i){
      const q=lap[j][i];
      for(let k=i;k<160;k++)lap[j][k]-=q*lap[i][k];
    }
  }
  const G=lap.map(x=>x.slice(80));
  assert.equal(l.previous_sha256,free.inputs.selection.sha256);
  assert.deepEqual(l.receiver,local.receiver);assert.deepEqual(l.slots,local.slots);
  assert.deepEqual(l.guards,[0,2,4,5,6,7,8,9,12]);
  assert.equal(l.excess_covariance,0);assert.equal(l.hidden_excess,1);
  assert.ok(l.calibration.minimum_eigenvalue>1/450&&l.calibration.inverse_abs_sum<19000);
  assert.equal(l.calibration.moment_error,1e-12);assert.equal(l.calibration.pointer_error,1e-6);
  assert.deepEqual(l.direction.word,[1,1,1]);assert.ok(l.slots.includes(l.direction.slot));
  near(l.direction.electric[0],-.2331118605021);assert.equal(l.direction.electric.length,l.records.length);
  assert.equal(l.first_pair[0],0);assert.ok(l.first_pair[3]>l.first_pair[2]&&l.first_pair[2]>1);
  const angles=s.contacts.map(([i,j])=>{
    const drop=t=>G[i][t]-G[j][t];
    return -(9+6*(sum(l.guards.map(drop))-3*sum(s.contacts.map(([x])=>drop(x)))))/108;
  });
  // Rebuild the 64 signed Pauli reports from the sharp kick sizes and local phases.
  const bits=[4,2,1];
  const M=bits.map(a=>bits.map(b=>a===b?s.power[a]:(s.power[a+b]-s.power[a]-s.power[b])/2));
  assert.equal(l.source.length,64);
  for(const [k,signed] of l.source.entries()){
    const axes=bits.map(b=>Math.floor(k/(b*b))%4);
    let reconstructed=0;
    for(let x=0;x<8;x++){
      let phase=0;
      const d=axes.map((a,i)=>{
        const bit=Number(!!(x&bits[i]));
        if(a===3)phase+=Math.PI*bit;
        if(a===2)phase+=(.5-bit)*Math.PI;
        return a===1||a===2?2*bit-1:0;
      });
      reconstructed+=Math.cos(phase+dot(d,angles))*Math.exp(-dot(d,M.map(t=>dot(t,d)))/2)/8;
    }
    near(signed,reconstructed);
  }
  assert.deepEqual(l.records.map(r=>r.n),[...s.records.map(r=>r.n),262145]);
  for(const [i,r] of l.records.entries()){
    near(r.matched[0],s.one);near(r.matched[1],s.one**2);near(r.matched[2],s.records[0].field);
    near(r.marked[0],s.one);near(r.marked[1],s.marked.joint);near(r.marked[2],s.marked.field);
    near(r.crossed[0],s.one);
    const value=sum([Math.cos,Math.sin].map(fn=>sum(s.one_lines.map((v,j)=>v*fn(r.n*s.phase[j])/s.unit))**2));
    near(r.crossed[1],value,2e-12);
    if(i<s.records.length)near(r.crossed[2],s.records[i].field);
    else near(r.crossed[2],.000007574798);
  }
  const lim=l.limits;
  assert.deepEqual([lim.displaced_number,lim.one_error,lim.score_error],[1e-8,8e-5,3.4e-6]);
  const [one,joint,field]=l.records[0].matched;
  near(lim.matched_purity_lower,(joint-lim.score_error)/(one+lim.one_error)**2-1e-7,5.1e-9);
  near(lim.matched_entanglement_lower,joint-field-2*lim.score_error-1e-9,5.1e-11);
  near(lim.stop_gap_lower,joint-l.records[1].crossed[1]-2*lim.score_error-1e-9,5.1e-11);
  assert.ok(lim.stop_gap_lower>0&&lim.matched_entanglement_lower>0);

  assert.equal(o.input_sha256,free.paired.input_sha256);
  assert.equal(o.unit,1e12);assert.equal(o.exposures,80);assert.equal(o.pairs_per_layout,2*81**2);
  const cost=(q,b,e=1e-11)=>near(q/o.unit,b,e);
  const template=free.paired.cells.map(t=>t[0]);
  assert.deepEqual(Object.keys(o.anchors).sort(),['mean','peak','template']);
  assert.equal(o.active.length,10);assert.equal(o.peak_weights.length,10);
  for(const [name,anchor] of Object.entries(o.anchors)){
    const weights=vec(i=>name==='mean'?1/80:name==='template'?Number(template.includes(i))/9:
      (o.peak_weights[o.active.indexOf(i)]||0)/o.unit);
    near(sum(weights),1,6e-12);assert.ok(weights.every(x=>x>=0));
    const offset=G.map(row=>dot(weights,row));
    const scalar=dot(offset,weights);
    const K=G.map((row,i)=>row.map((x,j)=>x-offset[i]-offset[j]+scalar));
    const station=vec(i=>K[i][i]/2);
    cost(anchor.average,mean(station));cost(anchor.maximum,Math.max(...station));
    near(anchor.penalty,anchor.average-o.anchors.mean.average,1);
    if(name==='peak')assert.deepEqual(vec(i=>i).filter(i=>Math.max(...station)-station[i]<1e-9),o.active);
    for(const port of [7,9]){
      const stats=anchor.layouts[port],baseline=free.paired.layouts[port];
      const A=baseline.core;
      const bilinear=(x,u,y,v)=>sum(x.map((a,i)=>a*sum(y.map((b,j)=>b*K[u[i]][v[j]]))))/18;
      for(const [sector,label] of ['neutral','positive'].entries()){
        const q=Array.from({length:81},(_,n)=>{
          const x=Array(9).fill(1);
          for(let k=0;k<3;k++)x[3*k+Math.floor(n/3**(3-k))%3]=((k===n%3)===!!sector)?-3:0;
          return x;
        });
        const z=stats[label],w=q[31].map((x,i)=>x-q[24][i]);
        cost(z.rectangle,-2*bilinear(w,A,w,template));
        cost(z.body,mean(q.map(x=>bilinear(x,A,x,A))));
        cost(z.opposite,mean(q.map(x=>bilinear(x,template,x,template))));
        cost(z.interaction,-2*mean(q.map(x=>bilinear(x,A,x,template))));
        near(z.corrected,z.body+z.opposite+z.interaction,2);
        near(z.raw,z.corrected+o.unit*frac(baseline[label].stars),1.1);
        near(z.raw,baseline[label].matched[0],1);
        if(!sector)continue;
        const avg=A.map((_,k)=>mean(q.map(x=>x[k])));
        cost(stats.fluctuation,z.body/o.unit-bilinear(avg,A,avg,A));
        const drop=(x,sites)=>sum(x.map((v,t)=>v*(K[sites[t]][10]-K[sites[t]][11])));
        assert.deepEqual(stats.exchange.map(v=>v.partner),[24,31]);
        for(const [k,h] of stats.exchange.entries()){
          cost(h.from_body,(4*drop(q[31],A)+8)/9);
          cost(h.from_partner,-4*drop(q[h.partner],template)/9);
          near(h.whole,h.from_body+h.from_partner,1);
          assert.equal(h.whole>0,k===1);
          assert.equal(stats.inserted.exchange[k],h.whole-(k===1 ? .12 : 0)*o.unit);
        }
        assert.equal(stats.inserted.rectangle,z.rectangle+.12*o.unit);
      }
      near(stats.gap,stats.neutral.body-stats.positive.body,1);
      assert.equal(stats.gap>0,name==='mean');
      if(name==='mean')near(stats.critical_penalty,(Math.sqrt(stats.neutral.body-stats.fluctuation)-
        Math.sqrt(stats.positive.body-stats.fluctuation))**2,2);
    }
  }

  assert.equal(p.source_sha256,free.inputs.responseFree.sha256);
  assert.equal(p.seed,2026120113);assert.equal(p.unit,1e14);
  assert.deepEqual(p.guards,[12,19,45]);assert.deepEqual(p.alternative,[12,19,0]);
  assert.deepEqual(p.contacts.map(v=>v.owners),s.contacts);assert.deepEqual(p.waits,[1,13]);
  const phase=pair=>Math.atan2(2*pair[1]/p.unit-1,2*pair[0]/p.unit-1);
  const modulus=pair=>Math.hypot(2*pair[0]/p.unit-1,2*pair[1]/p.unit-1);
  const ratio=(x,y)=>modulus(x)/modulus(y)*Math.cos(phase(x)-phase(y));
  const checkB=t=>{
    const [x,y]=t.raw;
    assert.ok(modulus(x)>.8);
    const b=26*(1-ratio(y,x))+2*Math.log(modulus(x));
    near(b,t.deficit_pp12/1e12,6e-13);
    return b;
  };
  for(const [n,t] of p.contacts.entries()){
    const [i,j]=t.owners,v=vec(k=>G[i][k]-G[j][k]),pool=vec(k=>k).filter(k=>k!==i&&k!==j);
    const g=guards=>(2*sum(guards.map(u=>v[u]))-3*(v[i]+v[j]))/36;
    near(t.stationary/p.unit,g(p.guards));near(t.relocated/p.unit,g(p.alternative));
    assert.ok(t.stationary*t.relocated<0);
    const survey=p.survey[n];
    let positive=0,total=0,low=Infinity,high=0;
    for(let a=0;a<76;a++)for(let b=a+1;b<77;b++)for(let c=b+1;c<78;c++){
      const x=(2*(v[pool[a]]+v[pool[b]]+v[pool[c]])-3*(v[i]+v[j]))/36;
      positive+=Number(x>0);total++;
      low=Math.min(low,Math.abs(x));high=Math.max(high,Math.abs(x));
    }
    assert.equal(survey.placements,total);assert.equal(survey.positive,positive);
    near(frac(survey.min_abs),low);near(frac(survey.max_abs),high);near(Math.abs(g(survey.closest)),low);
    assert.ok(low>0&&checkB(t.immediate.fixed)>.1);near(checkB(t.immediate.ordinary),0);
    let reference;
    for(const [k,x] of [t.ordinary,t.inserted].entries()){
      assert.equal(x.lines.length,26);assert.equal(x.held.length,4);assert.equal(x.prediction.length,4);
      const kick=x.lines.map((y,j)=>{
        near(phase(y),phase(x.vacuum));
        const a=(1-ratio(y,x.vacuum))/(2*(1-Math.cos(s.phase[j])));
        assert.ok(a>0);return a;
      });
      if(!k)reference=kick;
      else for(const [j,a] of kick.entries()){
        const lambda=18*(1-Math.cos(s.phase[j]));
        near(a/reference[j],1+lambda/(9+lambda),2e-6);
      }
      near(x.inferred/p.unit,-phase(x.vacuum)-dot(kick,s.phase.map(Math.sin)),2e-12);
      near(x.inferred/p.unit,t.stationary/p.unit,1e-11);
      assert.ok(x.gain_pp8[0]<=x.gain_pp8[1]);
      const gains=s.phase.map(x=>1+k*(18-18*Math.cos(x))/(27-18*Math.cos(x)));
      near(x.gain_pp8[0]/1e8,gains[0],2e-6);near(x.gain_pp8[1]/1e8,gains.at(-1),2e-6);
      const [blank,bright,dark,mixed]=x.held;
      for(const [j,z] of x.prediction.entries())z.forEach((v,i)=>near(v,x.held[j][i],500));
      near(phase(blank),-13*x.inferred/p.unit-dot(kick,s.phase.map(a=>Math.sin(13*a))),1e-11);
      const drop=dot(kick,s.phase.map(a=>1-Math.cos(13*a)));
      near(modulus(blank),Math.exp(-drop),1e-11);near(ratio(mixed,blank),1-2*drop/26,1e-11);
      const turns=free.responseFree.readings[n].angles.map(v=>v/free.responseFree.unit);
      for(const [mode,datum] of [bright,dark].entries()){
        const m=sum([Math.sin,Math.cos].map(fn=>sum(kick.map((v,j)=>{
          const shift=mode*turns[j<3?0:j<9?1:2];
          return Math.sqrt(v*reference[j])*(fn(-shift)-fn(13*s.phase[j]-shift));
        }))**2))/sum(reference);
        near(ratio(datum,blank),1-m,1e-11);
      }
    }
    for(const [j,m] of p.waits.entries()){
      const x=t.checks.ordinary[j],y=t.checks.rotation[j],w=t.checks.wrapped[j];
      near(checkB(x),0);assert.ok(checkB(y)>.15);
      near(modulus(x.raw[0]),modulus(y.raw[0]));near(phase(x.raw[0]),phase(y.raw[0]));
      assert.equal(checkB(w)>.1,m===1);
      assert.deepEqual(x.raw,j?[t.ordinary.held[0],t.ordinary.held[3]]:[t.ordinary.vacuum,t.ordinary.mixed]);
      for(const [k,z] of t.relocated_records[j].entries()){
        near(modulus(z),modulus(x.raw[k]));near(phase(z)-phase(x.raw[k]),m*(t.stationary-t.relocated)/p.unit);
      }
    }
  }
}

function sharpChecks(free) {
  const {sharpFloor:f,sharpSource:s,sharpPositive:p}=free;
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12);
  const t=f.stationary, den=BigInt(t.work_denominator);
  const n=f.neutral, d=f.dipole;
  assert.deepEqual(s.groups.flat(),n.pinned_launch);
  assert.equal(s.probe,n.probe);
  assert.deepEqual(s.raw_cut_sums,[-1,-1,2]);
  assert.deepEqual(s.outputs.LL,{terms:192,probability:'1/4',work:'1/3'});
  assert.ok(Object.values(s.outputs).length===4&&Object.values(s.outputs).every(q=>q.terms===192&&q.probability==='1/4'));
  assert.equal(s.delayed.raw_residual_squared,'31/87');
  assert.equal(s.raw_residual,0);
  assert.deepEqual(s.odd_certain,[[3,16],[6,37],[4,11]]);
  assert.ok(s.block_tests.length===2&&s.block_tests.every(x=>x.odd==='1'&&x.marked==='1/2'));
  assert.deepEqual(p.charge,[2,2,-1]);
  assert.equal(p.preparation.probability,'1/4');
  assert.equal(p.preparation.success,'LL');
  assert.equal(p.moves.length,18);
  assert.deepEqual(p.moves[0].slice(1),[34,35,-1]);
  assert.ok(p.moves.every(z=>BigInt(z[0])>=BigInt(p.moves[0][0])));
  near(p.gap,Number(p.moves[0][0])/Number(den));
  near(p.gap,0.008224757742813723);
  near(p.initial,0.9389916437866229);
  assert.equal(p.denominator,t.work_denominator);
  assert.deepEqual([n.pinned,n.groupings,n.occupancies,n.pinned_occupancies,n.both_behaviours],[44,460,428,38,19]);
  assert.deepEqual(n.pinned_exit.work_times_18_and_parts,[[7,2],[7,1],[6,1],[6,3]]);
  assert.deepEqual(n.unlocked_exit.work_times_18_and_parts,[[6,3]]);
  assert.deepEqual(n.pinned_exit.final_flux,n.unlocked_exit.final_flux);
  assert.equal(f.transfer.edges.length,97);
  assert.deepEqual(f.transfer.work_times_18_and_parts.at(-1),[6,1]);
  assert.equal(t.placements_per_sign,71*t.cores_per_sign.reduce((a,b)=>a+b));
  assert.equal(t.witnesses_checked,4312);
  assert.deepEqual(d.sites,[37,78]);
  assert.equal(18n*BigInt(d.denominator),den);
  assert.equal(BigInt(t.neutral[1].components[1].numerator),den/3n+BigInt(d.numerator));
  near(d.excess,Number(d.numerator)/Number(den));
  near(d.excess,0.036252040775410804);
  assert.deepEqual(t.neutral[1].same_probe,[80,0,0]);
  assert.deepEqual(t.positive[1].same_probe,[1,19,60]);
  for (const name of ['positive','neutral']) for (const [i,row] of t[name].entries()) {
    assert.equal(row.min_steps,i+1);
    for (const w of row.components) if(w) {
      assert.ok(w.distance>=i+1);
      assert.equal(new Set(w.groups_weak_first.flat().concat(w.probe)).size,10);
      near(w.work,Number(w.numerator)/Number(den));
    }
  }
  const [one,two]=t.positive[1].components;
  assert.equal(one.numerator,two.numerator);
  assert.equal(one.work.toFixed(9),'0.461263376');
  assert.deepEqual(f.visitor.move,[77,79]);
  for(const [i,x] of f.visitor.bills.entries()){
    near(x,Number(f.visitor.numerators[i])/Number(den));
    near(x,i===0?0.02509821898360851:0.03777109898123784);
  }
}


function freshChecks(free) {
  const {localInput:l,sharpReference:r,dynamicScale:d,chargeProbe:p,sharpPositive:P,sharpSource:N}=free;
  const near=(x,y,e=1e-12)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<=e,x+' vs '+y);
  const sum=v=>v.reduce((a,b)=>a+b,0);
  const dot=(x,y)=>sum(x.map((a,i)=>a*y[i]));
  const frac=text=>{const [a,b]=text.split('/').map(Number);return a/b};
  const vec=f=>Array.from({length:80},(_,i)=>f(i));
  for(const x of [l,r,d])for(const k of ['release','manifest_sha256','archive_sha256'])assert.equal(x[k],free.local[k]);
  assert.equal(l.probe_sha256,free.inputs.chargeProbe.sha256);
  assert.deepEqual(l.receiver,free.local.receiver);assert.deepEqual(l.slots,free.local.slots);
  assert.equal(l.unit,p.unit);assert.equal(l.simple.ages.length,26);assert.equal(new Set(l.simple.ages).size,26);
  assert.ok(l.simple.ages.every(n=>l.slots.includes(n)));
  near(l.simple.min_eigenvalue,.0021676053);near(l.simple.omitted_change,.0476047388);
  assert.deepEqual(l.calibration,{moment_tolerance:1e-12,blank_tolerance:1e-6,excess_bound:1e-8,gram_floor:.0021,sign_error:.004});
  assert.deepEqual(l.derivative,{step:.001,coefficients:[-11,18,-9,2],tail:2.1e-8});
  const z=pair=>pair.map(x=>2*x/l.unit-1);
  const norm=pair=>Math.hypot(...z(pair));
  const close=(a,b,e)=>near(Math.hypot(...a.map((x,i)=>2*(x-b[i])/l.unit)),0,e);
  const affine=(quartet,vac)=>{
    const [a,b]=z(vac);
    const logs=quartet.map(pair=>{
      const [x,y]=z(pair);return [Math.log(norm(pair)/norm(vac)),Math.atan2(y*a-x*b,x*a+y*b)];
    });
    const m=logs.reduce(([x,y],[u,v])=>[x+u,y+v],[1,0]);
    for(let j=0;j<2;j++){
      const [x,y]=logs[j].map((q,i)=>(q-logs[j+2][i])/2);
      m[0]+=x*x-y*y;m[1]+=2*x*y;
    }
    return [a*m[0]-b*m[1],a*m[1]+b*m[0]].map(x=>(1+x)*l.unit/2);
  };
  assert.deepEqual(l.contacts.map(t=>t.owners),p.contacts.map(t=>t.owners));
  for(const [j,t] of l.contacts.entries()){
    const prior=p.contacts[j];
    assert.equal(t.comparisons.length,6);
    for(const [i,x] of t.comparisons.entries()){
      const name=['ordinary','rotation','wrapped'][Math.floor(i/2)];
      assert.equal(x.test,name);assert.equal(x.wait,p.waits[i%2]);
      const [vacuum,mixed]=prior.checks[name][i%2].raw;
      close(x.signs,vacuum,1e-11);close(x.affine,mixed,1e-10);close(x.mixed,mixed,l.derivative.tail);
      assert.ok(x.high_min>.4);assert.equal(x.opposite.length,26);
      const losses=x.opposite.map(([a,b])=>-Math.log(norm(a)*norm(b)/norm(x.signs)**2));
      near(x.sum_loss,sum(losses),6e-11);near(x.max_loss,Math.max(...losses),6e-11);
      near(x.least_modulus,Math.min(...x.opposite.flat().map(norm)),6e-11);
      assert.ok(x.least_modulus>.214);
      assert.equal(x.max_loss>.06,name==='rotation'||name==='wrapped'&&x.wait===1);
      assert.equal(x.powers.length,4);close(x.powers[0],x.signs,1e-12);
      const h=l.derivative.step;
      for(const [k,v] of z(x.mixed).entries()){
        const slope=sum(x.powers.map((q,n)=>z(q)[k]*Math.exp(n*h)*l.derivative.coefficients[n]))/(6*h);
        near(slope,v,1e-10);
      }
    }
    assert.equal(t.lines.length,26);assert.equal(t.calibration_raw.length,26);
    assert.equal(t.held_raw.length,2);assert.equal(t.held_packets.length,2);
    for(const [i,x] of t.lines.entries()){
      close(x,prior.ordinary.lines[i],l.derivative.tail);
      close(affine(t.calibration_raw[i],t.comparisons[0].signs),prior.ordinary.lines[i],1e-10);
    }
    for(const [i,x] of t.held_packets.entries()){
      close(x,prior.ordinary.held[1+i],1e-10);
      close(affine(t.held_raw[i],t.comparisons[1].signs),x,1e-10);
    }
    near(t.false_sum,-52*Math.log(Math.cos(.1)),6e-10);
    near(t.false_excess,-.0025/(2*Math.log(norm(t.comparisons[0].signs))),6e-11);
    assert.equal(t.common_noise,0);
  }

  // Reconstruct the contact metric and the work form from the older visitor chart.
  const adj=vec(()=>new Set()),sites=vec(i=>i);
  for(const [i,j] of [[12,16],[17,19],[45,65],...free.charged.reports.map(z=>z.slice(2,4))]){
    adj[i].add(j);adj[j].add(i);
  }
  assert.equal(sum(adj.map(s=>s.size)),210);
  const dist=vec(i=>vec(j=>i===j?0:adj[i].has(j)?1:Infinity));
  for(let k=0;k<80;k++)for(let i=0;i<80;i++)for(let j=0;j<80;j++)dist[i][j]=Math.min(dist[i][j],dist[i][k]+dist[k][j]);
  function inverse(inside) {
    const n=inside.length;
    const A=inside.map(i=>[...inside.map(j=>i===j?adj[i].size+Number(n===80&&i===0):-Number(adj[i].has(j))),...inside.map(j=>Number(i===j))]);
    for(let i=0;i<n;i++){
      const p=A[i][i];assert.ok(p>1e-10);A[i]=A[i].map(v=>v/p);
      for(let j=0;j<n;j++)if(i!==j){
        const q=A[j][i];for(let k=i;k<2*n;k++)A[j][k]-=q*A[i][k];
      }
    }
    return A.map(v=>v.slice(n));
  }
  const G=inverse(sites),field=q=>G.map(row=>dot(row,q)),work=q=>dot(q,field(q))/18;
  assert.deepEqual(r.source_sha256,{N:free.inputs.sharpSource.sha256,P:free.inputs.sharpPositive.sha256});
  assert.equal(r.unit,1e12);assert.equal(r.neutral,'1/3');near(r.positive_with_probe/r.unit,P.initial);
  assert.equal(r.calibration_transfers,79);
  const steps=i=>2*(i===71?dist[71][38]:dist[P.probe][i])-1;
  assert.equal(r.total_bookings,sum(sites.filter(i=>i!==P.probe).map(steps)));
  const charge=(groups,weak)=>vec(i=>{
    const k=groups.findIndex(t=>t.includes(i));
    return k<0?0:groups[k][0]===i?weak[k]:1;
  });
  const pos=charge(P.groups,[0,0,-3]),neg=charge(N.groups,[-3,-3,0]),core=P.groups.flat();
  const station=i=>vec(j=>pos[j]-3*Number(i===j));
  const q=station(P.probe),v=field(q);
  for(const [name,groups,bias] of [['neutral',N.groups,neg],['positive',P.groups,q]]){
    const profile=r.profiles[name],centres=groups.flat(),u=field(bias);
    const expected=sum(centres.map(i=>sum([...adj[i]].map(j=>centres.includes(j)&&j<i?0:1))));
    assert.equal(profile.bills.length,expected);
    assert.equal(new Set(profile.bills.map(([i,j])=>80*i+j)).size,expected);
    for(const [i,j,tmp,bill] of profile.bills){
      assert.ok(i<j&&adj[i].has(j)&&(centres.includes(i)||centres.includes(j)));
      assert.equal(tmp,i===34&&j===68?1:bias[j]-bias[i]);
      near(bill/r.unit,(tmp**2+2*tmp*(u[i]-u[j]))/18);
    }
    const rank=i=>sum(centres.map(j=>dist[i][j]));
    for(const label of ['upper','median']){
      const anchor=centres.filter(i=>label==='median'||!bias[i]).sort((i,j)=>rank(i)-rank(j))[0];
      assert.equal(profile[label],anchor);
      const shells=Array(1+Math.max(...centres.map(k=>dist[anchor][k]))).fill(0);
      for(const k of centres)shells[dist[anchor][k]]+=bias[k];
      assert.deepEqual(profile[label+'_shells'],shells);
    }
  }
  for(const i of [34,35,38]){
    const w=r.selected[i],target=q.slice(),p=P.probe,shift=q[i]-q[p];
    [target[i],target[p]]=[q[p],q[i]];assert.equal(w.steps,steps(i));
    near(w.stationary/r.unit,work(target));
    near(w.whole/r.unit,P.initial+(dist[i][p]*shift**2+2*shift*(v[p]-v[i]))/18);
  }
  assert.deepEqual(r.held.contact,[34,35]);near(r.held.drop/r.unit,v[34]-v[35]);
  near(r.held.price/r.unit,P.gap);near(r.held.price/r.unit,(1-2*r.held.drop/r.unit)/18);
  const depth=vec(i=>Math.min(...core.map(k=>dist[i][k])));
  const basis=sites.map(station),potential=basis.map(field);
  const K=basis.map(x=>potential.map(y=>dot(x,y)/18));
  assert.equal(r.references.length,5);
  for(const [k,x] of r.references.entries()){
    const inside=sites.filter(i=>depth[i]<=k),outside=sites.filter(i=>depth[i]>k);
    assert.equal(x.radius,k+1);assert.equal(x.outside,outside.length);
    assert.deepEqual(x.shell,outside.filter(i=>depth[i]===k+1));
    const R=inverse(inside),cut=y=>{const t=inside.map(i=>y[i]);return dot(t,R.map(z=>dot(t,z)))/18;};
    near(x.field_only_min/r.unit,cut(pos));
    const b=basis[34];
    near(x.one_colour_min/r.unit,cut(pos)-cut(vec(i=>pos[i]-b[i]))/3-(work(b)-cut(b))/2);
    const w=x.weights.map(a=>a/r.unit),alpha=x.multipliers.map(a=>a/r.unit);
    assert.ok([...w,...alpha].every(a=>a>0));near(sum(w),1,5e-12);near(sum(alpha),1,5e-12);
    assert.equal(w.length,x.shell.length);assert.equal(alpha.length,x.active.length);
    const linear=K.map(row=>dot(w,x.shell.map(i=>row[i]))),sq=dot(w,x.shell.map(i=>linear[i]));
    const diff=vec(i=>sq-2*linear[i]+K[i][i]),offset=-Math.min(...diff)/3;
    near(x.minimum_field_term/r.unit,sq,1e-11);near(x.minimum_offset/r.unit,offset,1e-11);
    near(x.minimum/r.unit,sq+offset,1e-11);
    assert.deepEqual(x.active,sites.filter(i=>Math.abs(diff[i]+3*offset)<1e-9));
    const grad=vec(i=>2*linear[i]+dot(alpha,x.active.map(j=>K[i][j])));
    const floor=Math.min(...outside.map(i=>grad[i]));
    for(const i of x.shell)near(grad[i],floor,1e-10);
    assert.equal(x.signed_minimum_too,outside.every(i=>Math.abs(grad[i]-floor)<1e-9));
    assert.ok(outside.includes(x.maximum_station));
    near(x.maximum/r.unit,K[x.maximum_station][x.maximum_station]);near(x.maximum/r.unit,Math.max(...outside.map(i=>K[i][i])));
  }
  const load=r.load_control;assert.equal(load.price_per_load,1);assert.equal(load.reference_radius,5);
  assert.equal(load.shifted_offset,'-1/3');near(load.no_offset_gap/r.unit,r.references[4].minimum_field_term/r.unit-1/3);
  near(load.shifted_gap/r.unit,load.no_offset_gap/r.unit-1/3,2e-12);assert.ok(load.shifted_gap<0&&load.no_offset_gap>0);

  assert.equal(d.resistance,free.charged.resistance);assert.equal(d.outputs,55);
  assert.equal(d.dark_stars,free.charged.first_centers.length);assert.equal(d.seed,free.charged.seed);
  assert.equal(d.unit,1e12);assert.equal(d.rate_unit,10000);assert.equal(d.cutoff,4096);
  assert.deepEqual(d.ages,[0,1,13,100,128,256,512,d.cutoff]);
  assert.deepEqual(d.cases.map(c=>c.opening),free.charged.next_placements.map(x=>x.slice(0,2)));
  const half=[];
  for(const [j,t] of d.cases.entries()){
    const [h,x,y]=free.charged.next_placements[j];
    assert.deepEqual(t.tips,[...adj[h]].filter(a=>a!==x).concat(y).sort((a,b)=>a-b));
    const [a,b]=t.visitor;
    assert.ok(adj[a].has(b)&&t.tips.includes(a)&&!t.tips.includes(b)&&b!==h&&b!==x);
    const start=vec(i=>Number(t.tips.includes(i))-3*Number(i===h));
    const end=vec(i=>Number(t.tips.includes(i))-3*Number(i===x));
    near(frac(t.work[0]),work(start));near(frac(t.work[1]),work(end));
    near(frac(t.work[0]),(3+frac(d.resistance))/18);
    const g=(work(end)-work(start))/6;
    near(frac(t.gap),g);near(t.phase/d.unit,g);
    const D=t.calibration/d.unit,B=t.no_radiation/d.unit/(2*Math.tan(g/2));
    near(D,[-1/45,-1/45,-1/54,1/54][j]);
    assert.ok(B>60&&t.no_radiation/d.unit>Math.exp(-.04)&&t.no_radiation<d.unit);
    const idle=[start,end].map(q=>{const e=field(q);return (1-2*(e[a]-e[b]))/18;});
    const read=bills=>{
      assert.equal(bills.length,2);
      for(const [i,[ordinary,sharp,base,minus,plus,copy1,copy2]] of bills.entries()){
        near(base/d.unit,idle[i]);near(2*ordinary,sharp+base,2);
        assert.equal(copy1,copy2);near(copy1,ordinary-(1-2*i)*t.calibration/4,1.5);
        near(minus+plus,2*copy1,2);
      }
      return sum(bills.map(z=>(z[3]-z[4])/t.calibration));
    };
    assert.equal(t.samples.length,d.ages.length);
    for(const [i,bills] of t.samples.entries()){
      const y=read(bills),sin=Math.sin(g*d.ages[i]);
      if(!i){near(y,0);near(bills[0][1]-bills[0][2],t.calibration,1);near(bills[1][2]-bills[1][1],t.calibration,1);}
      else assert.ok(y/sin>.9&&y/sin<=1+1e-8);
    }
    assert.deepEqual(t.windows.map(x=>x.rate),[50,100,125,150,250]);
    for(const x of t.windows){
      const s=x.rate/d.rate_unit;
      const response=read(x.mean)*(-Math.expm1(-s*d.cutoff))/Math.expm1(s)/B;
      const line=Math.sin(g/2)**2/(Math.sinh(s/2)**2+Math.sin(g/2)**2);
      near(x.response/d.unit,response,6e-10);near(x.predicted/d.unit,line,3e-12);
      near(line,response,.000027);
      assert.ok(Math.abs(x.mean[0][1]-x.mean[0][2])/d.unit>.039);
      if(x.rate===125)half.push(response<.5);
    }
  }
  assert.deepEqual(half,[true,false,true,false]);
}

function formationChecks(free) {
  const f=free.fieldTags, b=f.branches, d=f.detector;
  const near=(a,b,e=1e-12)=>assert.ok(Math.abs(a-b)<e);
  assert.deepEqual(f.services,[[32,70],[17,19]]);
  assert.deepEqual(f.tags.groups,[[32,33,35],[17,14,15],[70,29,31]]);
  assert.equal(f.tags.probe,19);
  assert.deepEqual(f.tags.block_odds,['1','1']);
  assert.equal(f.tags.all_red_odd,'0');
  const ones=f.tags.pair_odds.filter(a=>a[2]==='1');
  assert.deepEqual(ones.map(a=>a.slice(0,2)),f.tags.groups.map(x=>x.slice(1)));
  assert.equal(f.tags.pair_odds.filter(a=>a[2]==='1/2').length,12);
  assert.equal(f.reference.per_pattern,'1/2916');
  for(const k of ['LL','LU','UL','UU']){
    assert.equal(f.counts[k],384);
    assert.equal(b[k].probability,'1/4');
    assert.equal(b[k].companion,k[1]==='L'?0:-3);
    assert.equal(b[k].cuts.reduce((a,b)=>a+b)+b[k].companion,0);
    assert.deepEqual(b[k].cuts,[k[0]==='L'?-1:2,k[1]==='L'?-1:2,k[0]==='U'?-1:2]);
    near(b[k].work,b[k].stationary+b[k].radiation);
    near(b[k].radiation,k[0]==='L'?0:.1308842569816451);
  }
  for(const k of ['L','U']) near(b[k+'U'].work-b[k+'L'].work,.5);
  assert.deepEqual(d.station,[52,56]);
  assert.equal(d.first,4);
  assert.equal(d.means.findIndex(x=>x!==0),d.first);
  near(d.means[d.first],767/743580);
  assert.equal(d.count,37);
  near(d.change,.2283038338823631);
  near(d.hold,d.means[65]);
  near(d.single_shot,.5177546859526003);
  near(d.change,Math.max(...d.means.slice(0,65).map(Math.abs)));
  assert.equal(d.bridge_response,0);
  assert.equal(d.copies_per_class,Math.ceil(1600*d.variance/d.change**2));
  assert.deepEqual(f.bridge.marked,[.5,.5]);
  for(const [i,n] of f.bridge.waits.entries()) {
    near(f.bridge.both_masks[i][0],(1+Math.cos(n/12))/2);
    near(f.bridge.both_masks[i][1],(1-Math.sin(n/12))/2);
  }
  assert.equal(f.isolation.branches.length,4);
  for(const x of f.isolation.branches){
    assert.equal(x.matchings,584);
    assert.equal(x.bridge_work18,x.lower.includes(19)?-9:9);
    assert.equal(x.occupancy_width,x.lower.includes(32)?3:2);
  }
  assert.deepEqual(f.positive_exit.path,[[17,29],[33,74]]);
  near(f.positive_exit.parts_and_excess[1][1],-.08218732216588415);
  assert.equal(f.positive_exit.parts_and_excess[1][0],2);
  assert.deepEqual(f.control.positive.escape,[32,70]);
  near(f.control.positive.first_unequal,.01850833641386891);
  assert.equal(f.control.positive.change,0);
  assert.equal(f.control.controls,92);
}


function passiveChecks(free) {
  const {ordinarySignal:l,ordinaryMass:r,ordinaryScale:d}=free;
  const near=(x,y,e=1e-12)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<=e,x+' vs '+y);
  const sum=v=>v.reduce((a,b)=>a+b,0);
  const dot=(x,y)=>sum(x.map((a,i)=>a*y[i]));
  const vec=f=>Array.from({length:80},(_,i)=>f(i));
  for(const x of [l,r,d])for(const k of ['release','manifest_sha256','archive_sha256'])assert.equal(x[k],free.local[k]);
  // Reconstruct the contact metric and the work form from the older visitor chart.
  const adj=vec(()=>new Set()),sites=vec(i=>i);
  for(const [i,j] of [[12,16],[17,19],[45,65],...free.charged.reports.map(z=>z.slice(2,4))]){
    adj[i].add(j);adj[j].add(i);
  }
  assert.equal(sum(adj.map(s=>s.size)),210);
  const dist=vec(i=>vec(j=>i===j?0:adj[i].has(j)?1:Infinity));
  for(let k=0;k<80;k++)for(let i=0;i<80;i++)for(let j=0;j<80;j++)dist[i][j]=Math.min(dist[i][j],dist[i][k]+dist[k][j]);
  function inverse(inside) {
    const n=inside.length;
    const A=inside.map(i=>[...inside.map(j=>i===j?adj[i].size+Number(n===80&&i===0):-Number(adj[i].has(j))),...inside.map(j=>Number(i===j))]);
    for(let i=0;i<n;i++){
      const p=A[i][i];assert.ok(p>1e-10);A[i]=A[i].map(v=>v/p);
      for(let j=0;j<n;j++)if(i!==j){
        const q=A[j][i];for(let k=i;k<2*n;k++)A[j][k]-=q*A[i][k];
      }
    }
    return A.map(v=>v.slice(n));
  }
  const G=inverse(sites),field=q=>G.map(row=>dot(row,q)),work=q=>dot(q,field(q))/18;
  const sub=(x,y)=>x.map((v,i)=>v-y[i]);
  const edges=sites.flatMap(i=>[...adj[i]].filter(j=>j>i).map(j=>[i,j]));
  const zero=()=>vec(()=>0);
  const gradient=q=>{const u=field(q);return edges.map(([i,j])=>u[i]-u[j]);};
  const price=v=>dot(v,v)/18;
  const line=free.selection.phase,nu=line.map(x=>3*Math.sin(x));
  assert.deepEqual(d.source_sha256,{tags:free.inputs.fieldTags.sha256,active:free.inputs.dynamicScale.sha256});
  assert.equal(d.seed,free.dynamicScale.seed);assert.equal(d.unit,1e12);
  assert.deepEqual([d.rank,d.prime,d.locations,d.age],[26,1000003,512,13]);
  assert.deepEqual(d.bridge_shift,[5e11,5e11,0,0,0,0,5e11,0]);
  assert.deepEqual(d.bands,[[0,8],[8,17],[17,26]]);
  assert.equal(d.openings.length,9);assert.equal(d.profiles.length,8);
  assert.equal(d.colours.length,27);assert.equal(new Set([...d.colours,...d.openings.flat()]).size,45);
  assert.deepEqual(d.openings[0],free.dynamicScale.cases[0].opening);
  assert.deepEqual([d.openings[1],d.openings[8]],free.fieldTags.services);
  for(const [i,j] of d.openings)assert.deepEqual(d.openings.map(q=>q[1]).filter(k=>adj[i].has(k)),[j]);
  const U=d.profiles.map(x=>x.map(a=>a/d.unit));
  for(const v of U)assert.equal(v.length,26);
  const powers=line.map(x=>18*(1-Math.cos(x))),g=powers.map(x=>1-.4*x/(9+x));
  for(const [i,x] of line.entries())near(d.angles[i]/d.unit,x);
  assert.deepEqual(Object.keys(d.gains).sort(),['changed','detector','ordinary']);
  for(const [name,bank] of Object.entries(d.gains)){
    for(const i of line.keys()){
      near(bank.work[i]/d.unit,name==='changed'?g[i]:1,1e-9);
      near(bank.silence[i]/d.unit,name==='ordinary'?1:g[i],1e-9);
    }
  }
  const bit=(i,j)=>i>>(7-j)&1;
  const charge=zero();for(const i of d.colours)charge[i]=1;
  for(const [h] of d.openings)charge[h]=-3;
  const base=gradient(charge);
  assert.equal(d.records.length,256);assert.equal(d.parity.length,256);
  const probs=[];
  for(const [i,row] of d.records.entries()){
    const q=charge.slice(),E=base.slice(),z=line.map(()=>0);
    for(const [j,mode] of U.entries())if(bit(i,j)){
      const [h,x]=d.openings[j];q[h]+=3;q[x]-=3;
      E[edges.findIndex(([a,b])=>a===Math.min(h,x)&&b===Math.max(h,x))]+=Math.sign(x-h)*3;
      mode.forEach((a,k)=>z[k]+=a);
    }
    const n=z.map((x,k)=>x*x/(4*nu[k]));
    const expected=[work(q),price(E),Math.exp(-sum(n)),...d.bands.map(([a,b])=>Math.exp(-sum(n.slice(a,b)))),
      work(q)+2*sum(n.map((p,k)=>p*nu[k]*g[k])),Math.exp(-dot(n,g))];
    expected.forEach((x,k)=>near(row[k]/d.unit,x,3e-11));
    probs.push(row[2]/d.unit);
    near(d.parity[i]/d.unit,probs[i]*Math.exp(-.02*(bit(i,0)^bit(i,1)^bit(i,2))));
  }
  assert.deepEqual(d.higher,[0,1e10]);
  near(probs[128],free.dynamicScale.cases[0].no_radiation/free.dynamicScale.unit);
  for(let i=0;i<4;i++)near(sum(probs.slice(64*i,64*i+64))/64,d.marginal[i]/d.unit);
  near(d.marginal_log/d.unit,dot(d.marginal.map(Math.log),[1,-1,-1,1]),3e-12);
  const M=[];let flips=0;
  for(let i=0;i<8;i++)for(let j=i+1;j<8;j++){
    const v=U[i].map((a,k)=>-a*U[j][k]);
    const byBand=d.bands_predicted[M.length];M.push(v);
    for(const [k,[a,b]] of d.bands.entries()){
      const section=v.map((x,c)=>x/(2*nu[c])).slice(a,b);
      near(sum(section),byBand[k]/d.unit,1e-10);
      const log=sum(d.records.map((t,m)=>Math.log(t[k+3]/d.unit)*(bit(m,i)===bit(m,j)?1:-1)))/64;
      near(log,byBand[k]/d.unit,1e-10);
    }
    if(Math.min(...byBand)<0&&Math.max(...byBand)>0)flips++;
  }
  assert.equal(flips,25);
  // Numerical independence from the eight calibrated contact profiles alone.
  const basis=[];
  for(const k of line.keys()){
    let v=M.map(t=>t[k]);
    for(const b of basis){const c=dot(v,b);v=sub(v,b.map(x=>x*c));}
    const n=Math.sqrt(dot(v,v));assert.ok(n>.0057);basis.push(v.map(x=>x/n));
  }
  assert.deepEqual(d.singular,[116120446700,5728613912]);

  assert.deepEqual(l.receiver,free.fieldTags.detector.station);
  assert.deepEqual(l.birth,free.fieldTags.services);assert.equal(l.prior_sha256,free.inputs.fieldTags.sha256);
  assert.equal(l.outcomes,4);assert.equal(l.unit,1e12);
  assert.deepEqual(l.slots,[...free.local.slots,376].sort((a,b)=>a-b));
  const weights=U[1].map((x,k)=>x*x/(4*nu[k]));
  const stopped=n=>sum(weights.map((w,k)=>w*(1-Math.cos(n*line[k]))));
  near(l.moved_power,sum(weights),1e-11);
  near(l.one,sum(weights)*Math.exp(-sum(weights))/2,1e-11);
  near(l.overlap,Math.exp(-stopped(1)),1e-11);
  assert.equal(l.residual_upper,8e-8);assert.equal(l.moment_error,1e-11);
  near(l.one_lower,l.one-Math.sqrt(l.residual_upper)-1e-10,1e-11);
  near(l.one_upper,l.one+Math.sqrt(l.residual_upper)+1e-10,1e-11);
  const lower=x=>(1-l.overlap)*(1-Math.sqrt(1-l.overlap**2)-2*Math.sqrt(2*x))/4-1e-9;
  near(l.relay_lower,lower(l.residual_upper),1e-11);near(l.fixed_replacement,stopped(1)/4,1e-10);
  assert.deepEqual(l.records.map(x=>x.n),[0,1,2,13,14,37,38,150,151,1024,1025,262144,262145]);
  assert.deepEqual(l.hidden_rotation.slice(0,2),[0,0]);assert.ok(Math.min(...l.hidden_rotation.slice(2))>1e-6);
  // Interpolate the entire electric trace from the initial 53 samples.
  const row=n=>[1,...line.map(w=>Math.cos(w*n)),...line.map(w=>Math.sin(w*n))];
  const A=l.slots.map((s,i)=>[...row(s),l.records[0].mean[i]/l.unit]);
  for(let i=0;i<53;i++){
    for(let j=i+1;j<53;j++)if(Math.abs(A[j][i])>Math.abs(A[i][i])) [A[i],A[j]]=[A[j],A[i]];
    const x=A[i][i];assert.ok(Math.abs(x)>1e-10);A[i]=A[i].map(z=>z/x);
    for(let k=0;k<53;k++)if(k!==i){const c=A[k][i];A[k]=sub(A[k],A[i].map(y=>y*c));}
  }
  const coeff=A.map(a=>a[53]);near(l.static_difference,2*coeff[0],1e-10);
  for(const [n,v] of free.fieldTags.detector.means.entries())near(v,2*dot(row(n),coeff),2e-9);
  const s=l.single;
  assert.deepEqual([s.count,s.seed,s.first,s.last,s.number_upper],[3000,2026121204,89,261969,5.1e-6]);
  near(l.single_relay_lower,lower(s.number_upper),1e-11);
  for(const [i,t] of l.records.entries()){
    assert.equal(t.mean.length,53);assert.ok(Math.abs(t.residual)<1e-9&&t.weight_sum<30000);
    t.mean.forEach((v,k)=>near(v/l.unit,dot(row(t.n+l.slots[k]),coeff),5e-9));
    near(t.stopped,stopped(t.n),1e-9);near(t.one_late,stopped(1),1e-10);near(t.reverse,stopped(2*t.n),2e-9);
    near(t.static,l.moved_power/2,1e-10);near(t.half_power,t.static*(1-Math.SQRT1_2)**2,1e-10);
    const [age,nominal,idle,late,half]=s.rows[i];assert.equal(age,t.n);near(nominal,0,1e-9);
    near(half,idle*(1-Math.SQRT1_2)**2,1e-10);assert.ok(Math.min(idle,late,half)>s.number_upper);
    near(idle,s.rows[0][2]);near(late,s.rows[0][3]);
  }

  assert.deepEqual(r.openings,[[51,50],[48,44]]);assert.equal(r.probe,44);
  assert.equal(r.pattern_probability,'1/4');assert.deepEqual(r.waits,[1,12,240,4800]);
  const labels=['LL','LU','UL','UU'];
  for(const [name,tip] of [['source',46],['control',69]]){
    const t=r[name];assert.deepEqual(t.groups,[[51,tip,49],[48,52,56],[50,53,55]]);
    const core=t.groups.flat(),inner=edges.map(([u,v])=>core.includes(u)&&core.includes(v));
    const F={},B=t.branches;
    for(const code of labels){
      const q=zero();
      for(const [,a,b] of t.groups)q[a]=q[b]=1;
      for(const [a] of r.openings)q[a]=-3;
      const raw=gradient(q);
      r.openings.forEach(([u,v],j)=>{
        if(code[j]==='U'){
          q[u]=0;q[v]=-3;
          raw[edges.findIndex(([a,b])=>a===v&&b===u)]-=3;
        }
      });
      const z=B[code];F[code]=gradient(q);
      near(z.stationary,price(F[code]),1e-10);near(z.whole,price(raw),1e-10);
      near(z.moving,z.whole-z.stationary,2e-10);
      const shell=Array(1+Math.max(...core.map(i=>dist[52][i]))).fill(0);
      for(const i of core)shell[dist[52][i]]+=q[i];
      assert.deepEqual(z.shells,shell);
    }
    const differences=(a,b)=>F[a].map((x,i)=>(x*x-F[b][i]**2)/18);
    const reduce=(diff,fn)=>sum(diff.map((x,i)=>inner[i]?x:fn(x)));
    const least=z=>reduce(z,x=>Math.min(0,x));
    for(const a of ['LL','UL'])for(const b of ['LU','UU']){
      const x=t.comparisons[a+'-'+b],z=differences(a,b);
      near(x.full,sum(z),1e-10);near(x.inside,reduce(z,()=>0),1e-10);
      near(x.least,least(z),1e-10);near(x.most,reduce(z,n=>Math.max(0,n)),1e-10);
      const u=F[a].filter((_,i)=>!inner[i]),v=F[b].filter((_,i)=>!inner[i]);
      const disc=(dot(u,u)+dot(v,v))**2-4*dot(u,v)**2;
      near(x.mixed,x.inside+(dot(u,u)-dot(v,v)-Math.sqrt(disc))/36,2e-10);
    }
    const one=differences('LL','LU'),two=differences('UL','UU');
    const mean=one.map((x,i)=>(x+two[i])/2);
    near(t.mean.full,sum(mean),1e-10);near(t.mean.least,least(mean),1e-10);
    assert.equal(t.mean.full>0,name==='source');assert.ok(t.mean.mixed<0);
    assert.deepEqual(t.material.odd,{LL:'10',LU:'21/2',UL:'21/2',UU:'10'});
    assert.deepEqual(t.material.changing,[[48,51]]);
    const readings=t.echo.signs.map(([a,b,c,e,u,v,w,y])=>[[2*a,2*b],[2*c,2*e],[u-v,w+y]]);
    near(t.echo.least_visibility,Math.min(...readings.flat().map(z=>Math.hypot(...z))),3e-10);
    for(const [k,code] of labels.slice(1).entries()){
      const z=t.echo.versus_LL[code],delta=B[code].stationary-B.LL.stationary;
      near(z.first,B[code].whole-B.LL.whole,2e-10);
      let last=0;
      for(const [n,v] of r.waits.entries()){
        const [a,b]=readings[n][k];let angle=Math.atan2(b,a);
        if(n>=2)angle+=2*Math.PI*Math.round((20*last-angle)/(2*Math.PI));
        last=angle;near(-6*angle/v,n?z.recovered[n-1]:z.first,2e-9);
      }
      near(z.recovered.at(-1),delta,.000175);
    }
  }
}

function colourChecks(free) {
  const c=free.colourSelection,s=c.selection,r=c.references;
  for(const k of ['release','archive_sha256','manifest_sha256'])assert.equal(c[k],free.fieldTags[k]);
  assert.equal(c.previous_sha256,free.inputs.fieldTags.sha256);
  assert.deepEqual(c.groups,free.fieldTags.tags.groups);
  assert.deepEqual(c.mass_layouts.map(x=>x.groups),[free.ordinaryMass.source.groups,free.ordinaryMass.control.groups]);
  for(const m of c.mass_layouts){
    assert.deepEqual(m.selected,m.groups.map(x=>x.slice(1)));
    assert.deepEqual(m.contacts,[m.selected[0],[52,56],[52,55],[53,55]]);
  }
  assert.deepEqual(s.contacts,c.groups.map(g=>g.slice(1)));
  assert.deepEqual(r.tips,s.contacts.flat());
  const frac=x=>{const [a,b=1]=x.split('/').map(Number);return a/b;};
  const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-12);
  const total={};
  const keys=['EEE','EEO','EOE','EOO','OEE','OEO','OOE','OOO'];
  const seen=new Set();
  assert.equal(s.cases.length,15);
  assert.equal(r.cases.length,15);
  for(const [j,x] of s.cases.entries()){
    const {pairs,target,odd_possible}=r.cases[j];
    assert.deepEqual(x.pairs,pairs.map(p=>p.map(i=>r.tips[i])));
    assert.deepEqual(pairs.flat().sort(),[0,1,2,3,4,5]);
    seen.add(pairs.map(p=>[...p].sort().join('')).sort().join());
    const shared=pairs.filter(([a,b])=>(a>>1)===(b>>1)).length;
    assert.equal(shared,x.shared);
    assert.equal(odd_possible,({0:729,1:486,3:216})[shared]);
    assert.deepEqual(target,shared?[]:['000000','010101','020202']);
    assert.equal(x.sign,[0,0,0,0,1,-1,0,-1,1,-1,1,0,1,-1,0][j]);
    if(!shared){
      assert.deepEqual(x.clean,{common:'1',fourier:'1',overlap:'1'});
      assert.deepEqual(x.drift,{common:'1',fourier:'0',overlap:'0'});
    }
    for(const [drift,table] of [x.flags,x.drift_flags].entries()){
      assert.deepEqual(Object.keys(table).sort(),keys);
      for(const k of keys){
        // Project all 27 equal-colour emissions, retaining three root-of-unity coefficients.
        const out=new Map();
        for(let n=0;n<27;n++)for(let b=0;b<8;b++){
          const word=[];
          pairs.forEach(([a,d],i)=>{word[a]=word[d]=Math.floor(n/3**i)%3;});
          let sign=1;
          for(let i=0;i<3;i++)if((b>>i)&1){
            const h=2*i;
            [word[h],word[h+1]]=[word[h+1],word[h]];
            if(k[i]==='O')sign*=-1;
          }
          const key=word.join(''), result=out.get(key)||[0,0,0];
          result[drift*(n%3)]+=sign;
          out.set(key,result);
        }
        const norm=[...out.values()].reduce((q,[a,b,d])=>q+a*a+b*b+d*d-a*b-a*d-b*d,0);
        near(frac(table[k]),norm/(27*64));
        if(!drift)total[k]=(total[k]||0)+frac(table[k])/15;
      }
    }
  }
  assert.equal(seen.size,15);
  assert.equal(s.crossed,8);
  for(const k of keys)near(frac(s.pooled[k]),total[k]);
  assert.equal(s.reject,'133/135');
  assert.equal(s.mixed_overlap,'1/27');
  assert.equal(s.independent_bound,'1/6');
  for(const k of ['LL','LU','UL','UU']){
    const b=c.branches[k];
    assert.equal(b.per_attempt,'1/270');
    assert.deepEqual(b.cuts,free.fieldTags.branches[k].cuts);
    assert.equal(b.companion,free.fieldTags.branches[k].companion);
  }
  assert.equal(r.matching_labels,15*729);
  assert.equal(r.target_labels,r.cases.flatMap(x=>x.target).length);
  assert.deepEqual(r.alias_fourier,{'0':144,'1/2':48});
  assert.deepEqual(r.fidelity_counts,{'0':7188,'1':24,'1/4':192,'1/6':1560});
  near(frac(r.success),r.target_labels/r.matching_labels/36);
  near(frac(r.reject)+frac(r.success),1);
  near(frac(r.success)+frac(r.wrong_odd),1/27);
  near(frac(r.target_given_odd),frac(r.success)*27);
  assert.equal(r.rays,675);
}


function collisionChecks(free) {
  const s=free.collisions, r=free.colourSelection.references;
  assert.equal(s.source_sha256,free.inputs.colourSelection.sha256);
  for(const k of ['release','archive_sha256','manifest_sha256'])assert.equal(s[k],free.fieldTags[k]);
  assert.deepEqual(s.contacts,free.colourSelection.selection.contacts);
  assert.deepEqual(s.native,{columns:49,quiet:47,strict:2,touch_colour:33,swap_columns:49,colour_given_six_singles:'729/15625'});
  assert.deepEqual(s.three_questions,{'3':204,'6':4,'9':12});
  assert.deepEqual(s.two,{'0':1,'1':8,'2':12,'4':4,'3-sqrt3':1,'3+sqrt3':1});
  assert.deepEqual(s.four,{'0':1,'3':16,'6':10});
  assert.deepEqual(s.settings,[{count:2,separable:'1',biseparable:'2/3',zero_trials:40},{count:4,separable:'3',biseparable:'2',zero_trials:26}]);
  for(const a of s.settings){
    const p=1-2*(a.count-1)/(9*a.count);
    assert.ok(p**a.zero_trials<.01 && p**(a.zero_trials-1)>=.01);
  }
  const c=s.calibration;
  assert.deepEqual(c.ports,[4,1,8,9,6,11]);
  assert.equal(c.pilot_inputs,78);
  assert.equal(c.pilot_pulses,702);
  assert.equal(c.score_error,9e-13);
  assert.equal(c.pulses_total,108);
  assert.equal(c.repeated_basis_product,0);
  assert.equal(c.mismatch,4);
  const rows=s.labels;
  const sum=f=>rows.reduce((a,x)=>a+f(x),0);
  const frac=x=>{const [a,b=1]=x.split('/').map(Number);return a/b;};
  assert.equal(sum(x=>x.labels),r.matching_labels-r.numerator_counts['0']);
  assert.equal(sum(x=>x.weight),15*729*8);
  assert.equal(sum(x=>x.weight*frac(x.two)),15*729*16);
  assert.equal(sum(x=>x.weight*frac(x.four)),15*729*32);
  assert.deepEqual(rows.filter(x=>x.aliases).map(x=>[x.two,x.four,x.aliases]),[['1','3',r.alias_fourier['0']],['3/2','9/2',r.alias_fourier['1/2']]]);
  assert.equal(sum(x=>x.two==='0'?x.labels:0),r.target_labels);
  assert.equal(sum(x=>x.four==='0'?x.labels:0),r.target_labels);
}

function responseChecks(free) {
  const {privateSignal:l,isolatedResponse:r,dressedScale:d}=free;
  const near=(x,y,e=1e-12)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<=e,x+' vs '+y);
  const sum=v=>v.reduce((a,b)=>a+b,0);
  const dot=(x,y)=>sum(x.map((a,i)=>a*y[i]));
  const vec=f=>Array.from({length:80},(_,i)=>f(i));
  for(const x of [l,r,d])for(const k of ['release','manifest_sha256','archive_sha256'])assert.equal(x[k],free.local[k]);
  // Reconstruct the contact metric and the work form from the older visitor chart.
  const adj=vec(()=>new Set()),sites=vec(i=>i);
  for(const [i,j] of [[12,16],[17,19],[45,65],...free.charged.reports.map(z=>z.slice(2,4))]){
    adj[i].add(j);adj[j].add(i);
  }
  assert.equal(sum(adj.map(s=>s.size)),210);
  const dist=vec(i=>vec(j=>i===j?0:adj[i].has(j)?1:Infinity));
  for(let k=0;k<80;k++)for(let i=0;i<80;i++)for(let j=0;j<80;j++)dist[i][j]=Math.min(dist[i][j],dist[i][k]+dist[k][j]);
  function inverse(inside) {
    const n=inside.length;
    const A=inside.map(i=>[...inside.map(j=>i===j?adj[i].size+Number(n===80&&i===0):-Number(adj[i].has(j))),...inside.map(j=>Number(i===j))]);
    for(let i=0;i<n;i++){
      const p=A[i][i];assert.ok(p>1e-10);A[i]=A[i].map(v=>v/p);
      for(let j=0;j<n;j++)if(i!==j){
        const q=A[j][i];for(let k=i;k<2*n;k++)A[j][k]-=q*A[i][k];
      }
    }
    return A.map(v=>v.slice(n));
  }
  const G=inverse(sites),field=q=>G.map(row=>dot(row,q)),work=q=>dot(q,field(q))/18;
  const line=free.selection.phase,e=line.map(x=>6*Math.sin(x)),scale=d.unit;
  const eq=(a,b)=>near(a,b,3e-9);
  assert.equal(l.prior_sha256,free.inputs.ordinarySignal.sha256);
  assert.deepEqual(l.openings,free.ordinarySignal.birth);assert.deepEqual(l.receiver,free.ordinarySignal.receiver);
  assert.equal(l.delta,free.ordinarySignal.static_difference);
  assert.deepEqual([l.moment_error,l.score_upper],[1e-11,8e-8]);
  assert.deepEqual(l.trials.map(x=>x.kick),[0,1,3]);
  const U=free.ordinaryScale.profiles[1].map(z=>z/free.ordinaryScale.unit);
  const impulse=U.map((u,j)=>u*u/(2*e[j]));
  const kick=impulse.map((a,j)=>a*2*(1-Math.cos(line[j])));
  for(const trial of l.trials){
    const k=trial.kick,D=k?4*k*k*sum(kick):sum(impulse),c=Math.exp(-D/2),m=Math.sqrt(1-c*c),eps=l.score_upper;
    const b=16*eps,leak=(m*Math.sqrt(2*b)/c+b/(2*c)+b)/(1-c);
    const s=k?D/4:D,p=s/(k?Math.sinh(s):Math.expm1(s));
    const angle=2*Math.asin(Math.sqrt(1-p))+Math.asin(Math.sqrt(leak));
    eq(trial.distance,D);eq(trial.overlap,c);eq(trial.midpoint,D/4);
    eq(trial.relay_exact,D*c*c/4);eq(trial.matched_means,D*c*c/(4*m*m));
    eq(trial.relay_error,(1-m)/2);eq(trial.qubit_loss_upper,leak+1e-9);
    eq(trial.relay_lower,D*Math.max(0,c-4*Math.sqrt(eps))**2/4-1e-9);
    eq(trial.actual_one,s*Math.exp(-s)/(k?1:2));eq(trial.span_one,p);
    eq(trial.exact_minimum,(2*p-1)**2);eq(trial.one_transfer_lower,Math.cos(angle)**2-1e-9);
    assert.ok(angle<Math.PI/2&&trial.relay_lower>eps);
    const power=impulse.map((a,j)=>a/2+k*k*kick[j]);
    const delay=n=>sum(power.map((x,j)=>2*x*(1-Math.cos(n*line[j]))));
    assert.deepEqual(trial.rows.map(x=>x[0]),[0,1,13,37,150,1024,262144,262145]);
    for(const [i,[n,a,z,w,first,stopped,late,loss]] of trial.rows.entries()){
      assert.ok(w>0&&w<30000&&Math.max(Math.abs(a),Math.abs(z))+w*l.moment_error/4<eps);
      eq(stopped,delay(n));eq(late,delay(1));eq(loss,sum(power)*(1-Math.SQRT1_2)**2);
      if(n<=1)eq(first,k?0:l.delta);
      if(k===3)eq(first,3*l.trials[1].rows[i][4]);
    }
  }

  assert.equal(r.prior_sha256,free.inputs.ordinaryMass.sha256);
  assert.deepEqual(r.openings,free.ordinaryMass.openings);
  assert.deepEqual(r.waits,[1,24,120]);
  assert.equal(r.layouts.length,6);
  const volts=sites.map(i=>(G[48][48]-G[44][48]-G[48][i]+G[44][i])/3);
  const master=r.layouts[1],colors=x=>x.groups.flatMap(g=>g.slice(1));
  for(const [i,key] of [[1,'source'],[4,'control']]){
    assert.deepEqual(r.layouts[i].groups,free.ordinaryMass[key].groups.map(([u,j,k])=>[u,Math.min(j,k),Math.max(j,k)]));
    near(r.layouts[i].mean,free.ordinaryMass[key].mean.full,2e-9);
  }
  function rotate([a,b],t,[x,y]){
    assert.ok(Math.hypot(x,y)>.85);
    eq(x,a*Math.cos(t)-b*Math.sin(t));eq(y,b*Math.cos(t)+a*Math.sin(t));
  }
  const loc=r.locality;
  assert.deepEqual(loc.sites,[46,55,56]);
  [69,73,73].forEach((j,i)=>eq(loc.responses[i],volts[loc.sites[i]]-volts[j]));
  eq(loc.hold_46_to_69,volts[46]-volts[69]);eq(loc.hold_53_to_73,volts[53]-volts[73]);
  eq(r.shifted_tip_difference,loc.hold_46_to_69-.05);
  for(const row of r.layouts){
    const tips=colors(row);
    assert.equal(new Set([...tips,...r.openings.flat()]).size,10);
    assert.deepEqual(row.groups.map(x=>x[0]),[51,48,50]);
    for(const [i,j,k] of row.groups)assert.ok(Number(adj[i].has(j))+Number(adj[i].has(k))+Number(adj[j].has(k))>=2);
    const price=(x,y)=>work(vec(j=>tips.includes(j)?1:(x===j||y===j)?-3:0));
    near(row.mean,((price(51,48)-price(51,44))+(price(50,48)-price(50,44)))/2,2e-10);
    eq(row.measured,row.relative);eq(row.relative,row.mean-master.mean);
    eq(row.drop,master.drop-3*row.relative);
    eq(row.relative,dot(loc.responses,loc.sites.map(j=>Number(tips.includes(j))-Number(colors(master).includes(j)))));
    r.waits.forEach((n,i)=>rotate(master.signs[i],n*row.relative/6,row.signs[i]));
    rotate(master.offset_signs,20*row.relative,row.offset_signs);
  }
  const values=r.layouts.map(x=>x.mean).sort((a,b)=>a-b);
  eq(r.least_gap,Math.min(...values.slice(1).map((x,i)=>x-values[i])));eq(r.spread,values.at(-1)-values[0]);
  assert.ok(r.least_gap>.0024&&r.spread*20<Math.PI);
  assert.deepEqual(r.outside.moved,[53,73]);eq(r.outside.inferred,loc.hold_53_to_73);
  rotate(r.outside.signs,20*r.outside.inferred,master.signs[2]);
  assert.equal(r.replacements.length,8);
  for(const x of r.replacements){
    const empty=sites.filter(i=>![x.first,49,52,56,53,55,...r.openings.flat()].includes(i));
    assert.equal(empty.length,70);
    const scores=empty.map(i=>volts[x.site]-volts[i]);
    for(const [which,place,best] of [['least','at',Math.min(...scores)],['most','to',Math.max(...scores)]]){
      eq(x[which],best);eq(scores[empty.indexOf(x[place])],best);
    }
  }
  assert.deepEqual([d.active,d.layouts,d.equal_mean,d.age,d.window,scale],[101,101*78*77*76/6,0,13,1e8,1e12]);
  assert.deepEqual(d.cases.map(c=>[c.contact,c.colours]),[[[5,21],[7,23,24]],[[14,32],[15,29,35]]]);
  const raw=x=>x/scale,ratio=x=>x.split('/').map(Number).reduce((v,w)=>v/w);
  const gap=Math.min(...e.slice(1).map((x,j)=>x-e[j]),...e.flatMap(x=>e.flatMap(y=>e.map(z=>Math.abs(x-y-z)))));
  near(raw(d.min_gap_bound),gap,1e-11);
  assert.ok(gap>.0032);
  for(const i of e.keys()){near(raw(d.angles[i]),line[i]);near(raw(d.work[i]),e[i]);}
  const unit=e.map(()=>1),g=d.control_gain.map(raw);
  assert.ok(Math.min(...g)>.64&&Math.min(...g)<.66&&Math.max(...g)===1.5);
  const power=d.cases.map(c=>c.displacement_power.map(raw)),C=d.pair.reference.map(raw);
  const elastic=(p,k)=>[1,...p.map(x=>(1-x)**2)].map(x=>Math.exp(-sum(p))*x/k);
  function numbers(x,y,tol=1e-10){
    assert.equal(x.length,y.length);x.forEach((z,i)=>near(raw(z),y[i],tol));
  }
  function noise(x){
    return e.map((w,i)=>raw(x.second[i+1]-x.second[0])/w**2);
  }
  function bill(x,profiles,prices){
    const n=profiles.length+1;
    const mean=profiles.map((p,i)=>dot(p,e)+prices[i]),total=e.map((_,j)=>sum(profiles.map(p=>p[j])));
    const V=(dot(mean,mean)+dot(total,e.map(w=>w*w)))/n;
    near(raw(x.mean),sum(mean)/n,1e-10);
    numbers(x.second,[V,...total.map((p,i)=>V+2*e[i]**2*p/n)],1e-9);
  }
  for(const [i,c] of d.cases.entries()){
    const [u,v]=c.contact,q=vec(j=>j===u?-3:c.colours.includes(j)?1:0);
    const end=q=>q.map((x,j)=>j===u?0:j===v?-3:x);
    near(work(q),ratio(c.stationary));near(work(q),work(end(q)));
    near(ratio(c.resistance),G[u][u]+G[v][v]-2*G[u][v]);
    near(dot(power[i],e),(1-ratio(c.resistance))/2,1e-10);
    const [a,b]=c.shifted.relocate;
    assert.equal(q[a],1);assert.equal(q[b],0);q[a]=0;q[b]=1;
    const shift=ratio(c.shifted.static_delta);
    near(work(end(q))-work(q),shift);assert.ok(Math.abs(shift)>3e-4&&Math.abs(shift)<6e-4);
    for(const [name,gain] of [['native',unit],['changed',g],['shifted',unit]]){
      const p=power[i].map((x,j)=>x*gain[j]);
      bill(c[name],[p],[name==='shifted'?shift:0]);
      numbers(c[name].zero_and_moved,name==='shifted'?Array(27).fill(0):elastic(p,2));
    }
    numbers(c.predicted_zero,elastic(noise(c.native),2));
    for(const k of ['second','zero_and_moved'])assert.ok(Math.abs(c.native[k][0]-c.changed[k][0])<=20);
  }
  const I=ratio(d.pair.static_cross);
  near(I,G[5][14]-G[5][32]-G[21][14]+G[21][32]);
  assert.ok(I>8e-4&&I<1e-3);
  near(-2*dot(C,e),I,1e-10);
  for(const [name,gain] of [['native',unit],['changed',g]]){
    const bank=d.pair[name],ab=noise(bank.forward),ba=noise(bank.reverse);
    const cross=ab.map((v,j)=>(v-ba[j])/2);
    numbers(bank.cross,cross);numbers(bank.inferred_gain,gain,1e-6);
    near(-2*dot(cross,e),raw(bank.static_from_noise),1e-10);
    assert.ok(name==='native'?Math.abs(I-raw(bank.static_from_noise))<1e-10:raw(bank.static_from_noise)>.01);
    for(const [s,x] of [[1,bank.forward],[-1,bank.reverse]]){
      const [a,b]=power.map(y=>y.map((v,j)=>v*gain[j]));
      const both=a.map((v,j)=>v+b[j]+2*s*C[j]*gain[j]);
      bill(x,[a,b,both],[-s*I/2,-s*I/2,0]);numbers(x.zero_and_both,elastic(both,4));
    }
  }
  const [p,q]=d.cases.map(c=>noise(c.native)),rev=noise(d.pair.native.reverse);
  const prediction=elastic(p.map((x,i)=>3*(x+q[i])-2*rev[i]),4);
  numbers(d.pair.predicted_forward,prediction,1e-11);
  numbers(d.pair.native.forward.zero_and_both,prediction,1e-11);
  for(const [k,i] of [['forward',7],['reverse',24]]){
    const a=d.pair.native[k].zero_and_both;assert.equal(a.indexOf(Math.min(...a)),i);
  }
}

function isolationChecks(free) {
  const {charts,gaps}=free.isolatedGroups, times=free.splitClocks;
  const near=(a,b,e=1e-12)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<e,a+' vs '+b);
  for(const k of ['release','archive_sha256','manifest_sha256'])for(const item of [free.isolatedGroups,times])assert.equal(item[k],free.fieldTags[k]);
  assert.equal(free.isolatedGroups.candidates,54);
  assert.equal(free.isolatedGroups.small_candidates,0);
  assert.deepEqual(charts.map(q=>q.weak),[[50,56,53,40],[72,50,54,51],[22,56,61,52]]);
  const neighbors=new Map();
  for(const [i,j] of [[12,16],[17,19],[45,65],...free.charged.reports.map(z=>z.slice(2,4))]){
    for(const [a,b] of [[i,j],[j,i]]){
      if(!neighbors.has(a))neighbors.set(a,new Set());
      neighbors.get(a).add(b);
    }
  }
  const connected=points=>{
    const reach=new Set([points[0]]);
    for(const v of reach)for(const u of neighbors.get(v))if(points.includes(u))reach.add(u);
    return reach.size===points.length;
  };
  for(const [i,q] of charts.entries()){
    const b=q.branches;
    if(i<2)assert.ok(connected(q.pairs.flat()));
    for(const [j,k] of ['LL','LU','UL','UU'].entries()){
      const r=b[k];
      assert.deepEqual(r.cuts,[j<2?-1:2,j%2?2:-1,j<2?2:-1]);
      assert.equal(r.shells.reduce((a,b)=>a+b),3*(j%2));
      if(i<2){
        assert.equal(r.equal_patterns,1);
        assert.deepEqual(r.groupings,[j%2?6:3,0,0]);
        assert.equal(r.split,null);
      }
      if(r.split){
        assert.ok(!connected(r.split.groups.flat()));
        assert.ok(r.split.groups.every(connected));
      }
      if(j)near(q.echo.versus_LL[k].recovered.at(-1),r.stationary-b.LL.stationary,.000175);
    }
    near(q.neutral_excess[0],b.LL.stationary-b.LU.stationary);
    near(q.neutral_excess[1],b.UL.stationary-b.UU.stationary);
  }
  assert.ok(charts[0].neutral_excess.every(x=>x>0));
  assert.ok(charts[1].neutral_excess.every(x=>x<0));
  assert.ok(charts[2].branches.LL.split);
  assert.equal(gaps.per_sign,4451452281);
  assert.equal(gaps.records.length,8);
  assert.equal(times.records.length,8);
  assert.deepEqual(times.waits,Array.from({length:18},(_,i)=>5**i));
  for(const [i,x] of times.records.entries()){
    const g=gaps.records[i];
    assert.equal(g.delta,x.true);
    assert.equal(g.key,x.key);
    assert.ok(g.groups.every(connected)&&!connected(g.groups.flat()));
    assert.equal(new Set([...g.groups.flat(),g.probe]).size,10);
    assert.equal(Math.sign(g.change),i%2?1:-1);
    const [a,b]=g.delta.split('/').map(Number);
    near(g.change,a/b,1e-21);
    assert.equal(x.contacts,x.readings.length);
    let gap=0;
    for(const record of x.readings){
      assert.equal(record.signs.length,times.waits.length);
      assert.ok(neighbors.get(record.edge[0]).has(record.edge[1]));
      let last=0;
      for(const [i,[x,y]] of record.signs.entries()){
        const n=times.waits[i],z=Math.atan2(y,x),p=z+2*Math.PI*Math.round((last*n-z)/(2*Math.PI));
        assert.ok(Math.hypot(x,y)>=.39&&Math.hypot(x,y)<=1.004&&Math.abs(p-last*n)<=2.8);
        last=p/n;
      }
      gap-=6*last;
    }
    near(x.measured,gap,1e-13);
    near(x.radius,x.contacts*6*.46/times.waits.at(-1),1e-21);
    assert.ok(Math.abs(x.measured-g.change)<x.radius&&Math.abs(x.measured)>x.radius);
  }
}


function checkPublicSignal(free) {
  const s=free.publicSignal;
  for(const k of ['release','manifest_sha256','archive_sha256','delta'])assert.equal(s[k],free.privateSignal[k]);
  assert.equal(s.prior_sha256,free.inputs.privateSignal.sha256);
  assert.deepEqual(s.receiver,[52,56]);
  assert.deepEqual(s.openings,[[32,70],[17,19]]);
  assert.deepEqual(s.rows.map(r=>r.age),[0,1,13,37,150,1024,262144,262145]);
  assert.deepEqual([s.width,s.jump_error,s.visibility_error,s.ordered_error,s.occupation_upper,s.long_product_error],[11,1e-7,2e-5,1e-7,8e-8,1e-11]);
  const near=(x,y,e=1e-10)=>assert.ok(Math.abs(x-y)<e,x+' vs '+y);
  near(s.pilot[1],-17/30);
  near(s.power,free.privateSignal.trials[0].distance);
  near(s.midpoint_score,s.power/4);
  near(s.midpoint_contrast,Math.exp(-s.power/2));
  for(const r of s.rows){
    const v=Math.hypot(...r.blank.map(p=>2*p-1));
    near(v,r.contrast);
    assert.ok(v>.9628 && v<1.00000000001);
    const w=r.directions;
    assert.equal(w.length,s.width);
    assert.equal(r.products.length,66);
    const norm=w.reduce((a,p)=>a+Math.hypot(...p),0);
    near(norm,1,1e-6);
    let at=0, value=0;
    const lo=((s.delta-s.jump_error)*(v-s.visibility_error)/2)**2;
    for(let i=0;i<w.length;i++)for(let j=i;j<w.length;j++){
      const [x,y]=w[i],[a,b]=w[j],re=r.products[at++]-lo,im=-9*s.pilot[j-i];
      value+=(i===j?1:2)*((x*a+y*b)*re-(x*b-y*a)*im);
    }
    near(r.margins.at(-1),-value/(norm*norm)-s.ordered_error,3e-11);
    assert.ok(r.margins.at(-1)>1.2e-7 && r.margins.length===11);
    const d=s.occupation_upper,m=r.fraction_upper;
    near(r.separated_min,s.power*(v-s.visibility_error)**2/4);
    assert.ok(r.separated_min>.00706 && Math.abs(r.score)+r.weight*s.long_product_error/4<d);
    assert.ok(m<.000187 && m*v>s.visibility_error+d+2*Math.sqrt(d*(1-v*v+m/s.power)));
    assert.equal(r.stopped===0,r.age===0);
    // Controls come from 12-place products, with the same inversion weights.
    const controlTolerance=r.weight*5e-13/4+3e-11;
    near(r.silent,s.power/2,controlTolerance);
    near(r.late,-Math.log(s.rows[1].contrast),controlTolerance);
  }
}

function checkMaterialLoss(free) {
  const r=free.materialLoss,s=free.isolatedGroups;
  for(const k of ['release','manifest_sha256','archive_sha256'])assert.equal(r[k],s[k]);
  assert.equal(r.prior_sha256,free.inputs.isolatedGroups.sha256);
  assert.deepEqual(r.branches,['LL','LU','UL','UU']);
  assert.deepEqual([r.odd_collisions,r.damaged],[[0,0,0,0],['0','8/9','8/9','8/9']]);
  assert.deepEqual([r.conditional_loss,r.per_attempt,r.local_distance,r.joint_distance],['1/2','1/135',0,1]);
  assert.deepEqual(r.split,s.charts[2].branches.LL.split);
  const sites=Array.from({length:80},(_,i)=>i),adj=sites.map(()=>new Set());
  for(const [i,j] of [[12,16],[17,19],[45,65],...free.charged.reports.map(z=>z.slice(2,4))]){
    adj[i].add(j);adj[j].add(i);
  }
  const near=(i,j)=>Number(adj[i].has(j));
  const connected=(a,b,c)=>near(a,b)+near(a,c)+near(b,c)>=2;
  const dist=sites.map(i=>sites.map(j=>i===j?0:near(i,j)?1:Infinity));
  for(const k of sites)for(const i of sites)for(const j of sites)dist[i][j]=Math.min(dist[i][j],dist[i][k]+dist[k][j]);
  assert.deepEqual(r.clock.waits,[1,108]);
  for(const [name,delta] of [['fixed',0],['injected',1/18],['alias',12*Math.PI]]){
    for(const [i,n] of r.clock.waits.entries()){
      const a=-n*delta/6,[x,y]=r.clock[name][i];
      assert.ok(Math.hypot(x-Math.cos(a),y-Math.sin(a))<1e-11);
    }
  }
  assert.equal(r.matched.length,6);
  for(const [idx,entry] of s.charts.entries()){
    const name='ABC'[idx],{pairs,weak:[a,b,x,y]}=entry,tips=pairs.flat(),step=r.immediate[name];
    const holes=[...adj[x]].filter(i=>!tips.includes(i)&&!entry.weak.includes(i));
    assert.deepEqual(step.edge,[x,...holes]);assert.equal(holes.length,1);
    function inventory(lo,up,sign,pass){
      const weak=lo.concat(up);
      assert.equal(new Set(tips.concat(weak)).size,10);
      const legal=[];
      for(const w of weak)for(const i of tips)for(const j of tips)
        if(i<j&&connected(w,i,j))legal.push([w,i,j]);
      let count=0;
      for(const f of legal)for(const g of legal)for(const h of legal){
        if(!(f[0]<g[0]&&g[0]<h[0]))continue;
        const locations=[...f,...g,...h];
        if(new Set(locations).size===9&&lo.filter(i=>locations.includes(i)).length===2-sign)count++;
      }
      assert.equal(count,Number(pass));
      if(pass)assert.ok(pairs.every(([i,j])=>weak.some(k=>connected(k,i,j))));
      return up.reduce((n,i)=>n+tips.filter(j=>near(i,j)).length,0);
    }
    for(const sign of [0,1]){
      const m=r.matched[2*idx+sign],v=m.destinations,p=m.comparison,S=[];
      assert.equal(m.layout,name);assert.equal(m.charge,3*sign);
      assert.equal(v.length,2);assert.notEqual(v[0],v[1]);
      assert.equal(p.length,4);assert.equal(dist[p[0]][p[3]],3);assert.ok(v.includes(p[3]));
      assert.ok(p.slice(1).every((k,i)=>near(p[i],k)));
      for(const t of [0,1]){
        const lo=[[a,x][t],[b,y][sign]],other=m.other_upper[t],old=entry.weak.filter(w=>!lo.includes(w));
        const escaped=old.map(i=>i===x?holes[0]:i);
        const base=inventory(lo,old,sign,true);
        assert.equal(base,1+sign);
        const change=inventory(lo,escaped,sign,!!t)-base;
        assert.equal(change,step.contact_changes[2*t+sign]);assert.equal(change,t-1);
        for(const crossed of [0,1]){
          const up=[other,v[t^crossed]];
          assert.equal(inventory(lo,up,sign,!crossed),base);
          S.push(sites.map(i=>lo.includes(i)?5:up.includes(i)?4:tips.includes(i)?1:0));
        }
        assert.deepEqual(m.intact_rule[t],[S[2*t][p[0]],v[t]]);
      }
      const changed=sites.filter(i=>!v.includes(i)&&S[0][i]!==S[2][i]);
      assert.deepEqual(m.changed,changed);
      assert.ok(changed.includes(p[0])&&changed.every(i=>v.every(j=>dist[i][j]>=3)));
      // For any set of diameter two, the readout distributions agree
      // either directly or by interchanging the first opening outcomes.
      for(const i of sites)for(const t of [0,1])assert.equal(S[2*t][i],S[2*(t^Number(v.includes(i)))+1][i]);
      const observed=S.map(z=>10*z[p[0]]+z[p[3]]);
      assert.equal(new Set(observed).size,4);
    }
  }
}

function checkIndependentOffset(free) {
  const s=free.independentOffset,prior=free.isolatedGroups;
  const near=(x,y)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<2e-9,x+' vs '+y);
  for(const k of ['release','manifest_sha256','archive_sha256'])assert.equal(s[k],prior[k]);
  assert.equal(s.prior_sha256,free.inputs.isolatedGroups.sha256);
  assert.deepEqual(s.cases,['native','cancelled','inside_only','plus','minus']);
  const sum=v=>v.reduce((a,b)=>a+b,0);
  const dot=(x,y)=>sum(x.map((a,i)=>a*y[i]));
  const vec=f=>Array.from({length:80},(_,i)=>f(i));
  const adj=vec(()=>new Set()),sites=vec(i=>i);
  for(const [i,j] of [[12,16],[17,19],[45,65],...free.charged.reports.map(z=>z.slice(2,4))]){
    adj[i].add(j);adj[j].add(i);
  }
  assert.equal(sum(adj.map(s=>s.size)),210);
  function inverse(inside) {
    const n=inside.length;
    const A=inside.map(i=>[...inside.map(j=>i===j?adj[i].size+Number(n===80&&i===0):-Number(adj[i].has(j))),...inside.map(j=>Number(i===j))]);
    for(let i=0;i<n;i++){
      const p=A[i][i];assert.ok(p>1e-10);A[i]=A[i].map(v=>v/p);
      for(let j=0;j<n;j++)if(i!==j){
        const q=A[j][i];for(let k=i;k<2*n;k++)A[j][k]-=q*A[i][k];
      }
    }
    return A.map(v=>v.slice(n));
  }
  const G=inverse(sites),field=q=>G.map(row=>dot(row,q)),work=q=>dot(q,field(q))/18;
  assert.equal(s.coefficients,80*5+105*25);
  assert.equal(s.site_rank,79*5);assert.equal(s.pair_rank,25*105);
  assert.equal(s.rank,s.site_rank+s.pair_rank);assert.equal(s.granted_rank,s.coefficients-1);
  assert.ok(s.least_visibility>.98&&s.least_visibility<1);
  assert.equal(s.targets.length,2);
  for(const [k,a] of s.targets.entries()){
    const t=prior.charts[k],h=a.held,[u,v,b,c]=t.weak;
    assert.deepEqual(a.openings,[[u,b],[v,c]]);
    assert.deepEqual(a.signs,t.echo.signs.at(-1));
    assert.equal(a.rows.length,2);
    for(const [i,r] of a.rows.entries()){
      near(r.stationary,t.neutral_excess[i]);
      assert.deepEqual(r.paired_milli,[0,0,k?0:-50,0,0]);
      assert.deepEqual(r.nine_milli,[0,k?0:-50,k?0:-50,-90,90]);
    }
    assert.equal(h.wait,12);
    const [x,y]=t.echo.signs[1].map(z=>2*z),w=k?0:.04;
    near(h.nominal[0],x);near(h.nominal[1],y);
    near(h.longer[0],x*Math.cos(w)-y*Math.sin(w));near(h.longer[1],x*Math.sin(w)+y*Math.cos(w));
    near(h.inferred,w*6/h.wait);
  }
  assert.equal(s.drive.length,2);
  s.drive.forEach((a,i)=>{near(a.offset,i?-.09:.09);near(a.external,Math.sin(a.offset/6));near(a.balanced,0)});
  assert.equal(s.probes.length,3);
  s.probes.forEach((a,k)=>{
    const seq=a.path,x=seq[0],y=seq.at(-1),r=vec(()=>0);
    assert.deepEqual(seq,[[56,40],[50,51],[56,52,55,53,50]][k]);
    for(let j=1;j<seq.length;j++)assert.ok(adj[seq[j-1]].has(seq[j]));
    for(const [i,b] of a.occupied){assert.equal(r[i],0);r[i]=b}
    assert.equal(r[x],5);assert.equal(r[y],4);
    for(let i=1;i<=5;i++)assert.equal(r.filter(v=>v===i).length,2);
    assert.equal(r[55],0);
    const q=r.map(i=>[0,1,1,1,0,-3][i]),phi=field(q);
    const initial=work(q);
    q[x]+=3;q[y]-=3;
    near(a.stationary,work(q)-initial);
    near(a.sudden,(seq.length-1)/2+(phi[x]-phi[y])/3);
    const prices=v=>{
      const inside=v[56]===5&&[1,2,3].includes(v[52])?-.05:0;
      return [0,inside-(v[40]===5 ? .05 : 0),inside,0,0];
    };
    const before=prices(r);r[x]=4;r[y]=5;
    const delta=prices(r).map((z,n)=>before[n]-z);
    assert.ok(a.visibility>.91&&a.visibility<=1);assert.equal(a.signs.length,5);
    delta.forEach((z,n)=>{
      const [u,v]=a.signs[n],phase=(z-a.sudden)/6;
      near(a.inferred[n],z);
      near(u,a.visibility*Math.cos(phase));near(v,a.visibility*Math.sin(phase));
      const [a0,b0]=s.targets.map(t=>t.rows[0]);
      near(1000*z,k===2?a0.nine_milli[n]-b0.nine_milli[n]:s.targets[k].rows[0].paired_milli[n]);
    });
  });
}

function checkPrivateTransfer(free) {
  const p=free.privateTransfer,d=free.dressedScale;
  const raw=x=>x/p.unit,near=(x,y,eps=1e-10)=>assert.ok(Math.abs(x-y)<=eps,x+' vs '+y);
  const sum=x=>x.reduce((a,b)=>a+b,0),check=(x,y,eps)=>{assert.equal(x.length,y.length);y.forEach((z,i)=>near(raw(x[i]),z,eps));};
  for(const k of ['release','manifest_sha256','archive_sha256','seed','unit'])assert.equal(p[k],d[k]);
  assert.equal(p.prior_sha256,free.inputs.dressedScale.sha256);
  assert.deepEqual(p.contacts,d.cases.map(c=>c.contact));
  assert.deepEqual(p.receiver,free.privateSignal.receiver);
  assert.deepEqual([p.first,p.slots,p.last,p.cap,p.score_ceiling],[4,53,1019,96,60]);
  assert.deepEqual(p.line_samples,[0,7,24,26]);
  const [a,b]=d.cases.map(c=>c.displacement_power.map(raw)),C=d.pair.reference.map(raw),angle=d.angles.map(raw);
  const B=sum(b),c=Math.exp(-B/2),tail=1-c*c*(1+B),eps=raw(p.score_ceiling);
  const W=8*Math.exp(-.5)-2;check(p.ideal_signs,[.5,1/W]);
  assert.ok(eps>(50+W)*1e-12+52*(p.cap+1)*Math.exp(-p.cap/2));
  const overlaps=[c,...b.map(x=>c*Math.sqrt(x))];
  check(p.overlaps,overlaps,3e-10);assert.ok(Math.min(...overlaps)>.00121);
  near(raw(p.forward_relay),sum(overlaps.map(x=>x**4))+tail**2);
  const projection=b.map(x=>c*c*(1-(1-B)*x));
  check(p.projection,projection);assert.ok(Math.min(...projection)>.9578);
  check(p.reflected,projection.map((x,j)=>(2*(x+c**4*B*B*b[j]/tail)-1)**2),1e-9);
  const loss=(Math.sqrt(2*(4*Math.sqrt(eps)+4*eps)/.00121)+Math.sqrt(108*eps))**2;
  near(raw(p.code_loss),loss);assert.ok(loss<.05125);
  near(raw(p.held_lower),Math.cos(2*Math.acos(Math.sqrt(.9578))+Math.asin(Math.sqrt(loss)))**2);
  check(p.amplitude_upper,b.map(x=>2*Math.sqrt(-Math.log1p(-4*eps)/x)),1e-8);
  function deficit(power){
    const vac=sum(power.map(x=>-Math.expm1(-x)));
    return [vac,...power.map(x=>vac+x*(2-x)*Math.exp(-x))];
  }
  check(p.matched_means,deficit(b));assert.ok(raw(Math.min(...p.matched_means))>.035);
  const phase=angle.map(t=>18*(1-Math.cos(t))).map(k=>k/(9+k));
  check(p.hidden_phase,deficit(b.map((x,i)=>x*2*(1-Math.cos(phase[i])))));
  assert.ok(raw(Math.min(...p.hidden_phase))>.006);
  assert.deepEqual(p.rows.map(x=>x.age),[0,1,4,13,37,150,1024]);
  for(const row of p.rows){
    near(raw(row.prediction),raw(row.trace[1]),2e-11);
    if(row.age<4)assert.equal(row.prediction,0);
    if(row.age===4)near(raw(row.prediction),-.000502972108);
    if(row.age===13)near(raw(row.prediction),.076073705552);
    assert.equal(row.largest,0);
    for(const key of ['ordinary','late','changed','parity','stopped'])for(const i of [0,1]){
      const averages=p.line_samples.map(()=>0);
      for(const x of [0,1])for(const y of [0,1]){
        const delta=b.map((u,j)=>{
          const q=x*a[j]+(y-i)**2*u+2*x*(y-i)*C[j];
          if(key==='ordinary')return 0;
          if(key==='parity')return x===0&&y===0?4*q:0;
          if(key==='changed')return q*(Math.sqrt(raw(d.control_gain[j]))-1)**2;
          return 2*q*(1-Math.cos(angle[j]*(key==='late'?1:row.age)));
        });
        const z=deficit(delta);p.line_samples.forEach((j,k)=>averages[k]+=z[j]/4);
      }
      check(row[key][i],averages,5e-10);
    }
  }
  check(p.scaled_noise,a.map(()=>1),1e-6);
  for(const [i,key] of ['forward','reverse'].entries())check(p.rates[i],d.pair.native[key].zero_and_both.map(raw),8e-12);
}

function checkTwoReturns(free) {
  const d=free.twoReturns,u=d.unit,old=free.dressedScale;
  const near=(x,y,e=1e-9)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<e,x+' vs '+y);
  for(const key of ['release','manifest_sha256','archive_sha256','contacts','receiver'])
    assert.deepEqual(d[key],free.privateTransfer[key]);
  assert.equal(d.prior_sha256,free.inputs.privateTransfer.sha256);
  assert.equal(d.clock_price,old.pair.static_cross);
  const [num,den]=d.clock_price.split('/').map(Number),price=num/den;
  const sum=a=>a.reduce((x,y)=>x+y,0),dot=(v,w)=>sum(v.map((x,i)=>x*w[i]));
  const powers=old.cases.map(c=>c.displacement_power.map(x=>x/old.unit));
  const angles=old.angles.map(x=>x/old.unit),cross=old.pair.reference.map(x=>x/old.unit);
  assert.deepEqual([u,d.trials,d.seed,d.half,d.full,d.confidence,d.sign_error],
                   [1e10,100000,2026121304,Math.round(6*Math.PI/price),Math.round(12*Math.PI/price),.99,1e-8]);
  for(let k=0;k<26;k++){
    near(d.angles[k]/u,angles[k]);near(d.cross[k]/u,cross[k]);
    for(let j=0;j<2;j++)near(d.power[j][k]/u,powers[j][k]);
  }
  const margin=Math.sqrt(2*Math.log(21600)/d.trials);
  near(d.allowance/u,margin);
  let lower=1;
  const ages=[0,1,4,5,13,37,150,1024,d.half,d.half+1,d.full,d.full+1,262144,262145];
  assert.equal(d.rows.length,2*ages.length);
  for(let si=0;si<2;si++){
    const s=1-2*si,counts=d.counts[si];
    assert.deepEqual(d.rows.filter(x=>x.sign===s).map(x=>x.age),ages);
    for(const r of d.rows.filter(x=>x.sign===s)){
      const omega=s*price*r.age/12,im=angles.map(x=>-Math.sin(x*r.age)),re=angles.map(x=>Math.cos(x*r.age)-1);
      const phi=-2*omega+2*s*dot(cross,im);
      near(r.phase/u,phi,5e-8);
      const signs=powers.map((p,i)=>{
        const q=dot(p,im)+omega,v=Math.exp(dot(p,re)),z=s*v*(Math.sin(q)-Math.sin(q+phi))/2;
        near(r.vacuum[i]/u,z,5e-8);
        near(r.local[i]/u,v*Math.abs(Math.cos(phi/2)),5e-8);
        for(let y=0;y<2;y++){
          near(r.echo[0][y][i]/u,v*Math.cos(q+y*phi),5e-8);
          near(r.echo[1][y][i]/u,v*Math.sin(q+y*phi),5e-8);
        }
        return [z,...p.map((x,j)=>z*(1+2*x*re[j]))];
      });
      near(r.worst/u,Math.min(...signs[0].map((x,i)=>x+signs[1][i])),1e-7);
      assert.deepEqual(r.checks,[u,u]);
      assert.ok(r.no_bill/u<.08 && r.late/u<.987);
      if(r.age===d.half)for(let j=0;j<27;j++){
        for(let k=0;k<2;k++)near(2*counts[k][j]/d.trials-1,signs[k][j],margin);
        lower=Math.min(lower,(counts[0][j]+counts[1][j])/d.trials-1-margin);
      }
    }
    for(const pair of d.joint_raw[si]){
      const z=pair.map(b=>[(b[0][0]-b[1][0]+b[2][1]-b[3][1])/u,
                           (b[0][1]-b[1][1]-b[2][0]+b[3][0])/u]);
      for(const xy of z)near(Math.hypot(...xy),.5);
      const a=-s*price*d.half/6;
      near(dot(z[0],z[1])*4,Math.cos(a),3e-9);
      near((z[0][0]*z[1][1]-z[1][0]*z[0][1])*4,Math.sin(a),3e-9);
    }
  }
  near(d.bell_lower/u,lower-1e-9);
  assert.ok(lower>.954 && Math.min(...d.min_schmidt.flat())/u>.0000768);
  const loss=(8*Math.SQRT2+53)*d.sign_error+2e-9;
  near(d.loss_upper/u,loss);near(d.address_both/u,1-16*loss-1e-9);
  near(d.radiation_both/u,1-4*loss/.0000768-1e-8);
}

function checkRelocationWork(free) {
  const r=free.relocationWork,p=free.materialLoss;
  for(const k of ['release','manifest_sha256','archive_sha256'])assert.equal(r[k],p[k]);
  assert.equal(r.prior_sha256,free.inputs.materialLoss.sha256);
  assert.equal(r.offset_sha256,free.inputs.independentOffset.sha256);
  const sites=Array.from({length:80},(_,i)=>i),g=sites.map(()=>new Set());
  for(const [i,j] of [[12,16],[17,19],[45,65],...free.charged.reports.map(z=>z.slice(2,4))]){
    g[i].add(j);g[j].add(i);
  }
  const path=v=>assert.ok(new Set(v).size===v.length&&v.slice(1).every((x,i)=>g[x].has(v[i])));
  const dist=sites.map(i=>sites.map(j=>i===j?0:g[i].has(j)?1:Infinity));
  for(const k of sites)for(const i of sites)for(const j of sites)dist[i][j]=Math.min(dist[i][j],dist[i][k]+dist[k][j]);
  assert.deepEqual([r.door_work,r.peak_field_work,r.route_tv,r.joined_tv],[0,0,0,1]);
  assert.equal(r.records.length,6);
  for(const [index,z] of r.records.entries()){
    const old=p.matched[index],P=z.path,d=z.depth,{weak:[a,b,x,y],pairs}=free.isolatedGroups.charts[index>>1],tips=pairs.flat();
    const ring=sites.filter(i=>!tips.includes(i)&&tips.some(j=>g[i].has(j)));
    assert.deepEqual(z.neighbours,ring);
    assert.deepEqual(ring.filter(i=>ring.some(j=>g[i].has(j))),[a,x].sort((i,j)=>i-j));
    assert.deepEqual([z.layout,z.charge,P[0],P.at(-1)],[old.layout,old.charge,...old.destinations]);
    assert.deepEqual([z.bookings,z.active,z.zero_writes,P.length],[2*d,d,2*d,2*d+1]);
    path(P); assert.ok(!ring.includes(P[d]));
    assert.ok(P.every(i=>old.changed.every(j=>dist[i][j]>=3)));
    assert.equal(z.replacements.length,z.charge?0:2);
    for(const t of [0,1]){
      const lo=[t?x:a,z.charge?y:b],end=old.destinations[t],spare=old.other_upper[t];
      const Q=[0,1,1,1,0,-3],s=sites.map(i=>tips.includes(i)?1:lo.includes(i)?5:[a,b,x,y].includes(i)?4:0);
      const log=z.staging[t];
      for(const [i,j,w] of log.steps){
        assert.ok(g[i].has(j));assert.equal(w,Q[s[j]]-Q[s[i]]);[s[i],s[j]]=[s[j],s[i]];
      }
      assert.ok(log.peak>=Math.max(log.end,0));
      assert.deepEqual(s,sites.map(i=>tips.includes(i)?1:lo.includes(i)?5:[end,spare].includes(i)?4:0));
      const c=s[56]===5&&s[52]===1?-50:0;
      assert.deepEqual(z.controls[t],[c,c-(s[40]===5?50:0),s[56]===5&&s[55]===1?20:0,10]);
      if(!z.charge){
        const {spare:w,depart:[i,j]}=z.replacements[t];
        path(w);assert.equal(w[0],spare);assert.equal(i,end);
        assert.ok(g[i].has(j)&&new Set([i,j,...w.slice(-2)]).size===4&&s[j]===0);
        assert.ok([...w.slice(0,-1),j].every(k=>!ring.includes(k)&&!tips.includes(k)));
        assert.ok(w.slice(1).every(k=>s[k]===0)&&ring.includes(w.at(-1)));
        assert.ok(pairs.every(pair=>pair.some(k=>[...lo,w.at(-1)].some(v=>g[k].has(v)))));
      }
      s[end]=0;
      assert.ok(P.every(k=>s[k]===0));s[P[d]]=4;
      const arms=[P.slice(0,d+1).reverse(),P.slice(d)];
      for(const order of [0,1]){
        const copy=s.slice();
        for(const h of [order,1-order]){
          const arm=arms[h];
          for(let k=0;k<d;k++){
            const i=arm[k],j=arm[k+1];
            assert.deepEqual([copy[i],copy[j]],[h===order?4:0,0]);[copy[i],copy[j]]=[copy[j],copy[i]];
          }
        }
        const u=old.comparison;
        assert.deepEqual(z.readings[2*t+order],[copy[u[0]],copy[u.at(-1)],t^order]);
      }
    }
  }
  assert.deepEqual(r.bank.contacts,[[12,16],[17,19]]);
  assert.equal(g[12].size,1);assert.equal(g[19].size,1);
  assert.deepEqual(r.bank.delta,['-1/2','1/2']);
  assert.deepEqual(r.bank.levels.map(v=>v[0]),[0,1,75,76]);
  for(const [n,w,x,y,v] of r.bank.levels){
    assert.equal(w,n/2);
    assert.ok(Math.hypot(x-Math.cos(w/6),y+Math.sin(w/6))<1e-11);
    assert.ok(Math.abs(v+6*Math.atan2(y,x))<1e-10);
  }
  assert.deepEqual(r.receiver_debits,[0,38,-38]);
  assert.equal(r.mean_per_selected,19);assert.equal(r.mean_per_attempt,'38/135');
}

function checkRelativeMotion(free) {
  const s=free.relativeMotion,c=free.isolatedGroups,phase=free.selection.phase;
  const near=(x,y,e=2e-9)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<e,x+' vs '+y);
  for(const k of ['release','manifest_sha256','archive_sha256'])assert.equal(s[k],c[k]);
  assert.equal(s.prior_sha256,free.inputs.isolatedGroups.sha256);
  assert.equal(s.spectrum_sha256,free.inputs.spectrum.sha256);
  assert.deepEqual(s.receiver,free.ordinarySignal.receiver);
  assert.deepEqual(s.native.slots,free.ordinarySignal.slots);
  assert.equal(s.unit,1e14);assert.equal(s.window,2**44);
  assert.equal(s.preparations.length,8);assert.deepEqual(s.lines,[25,26]);
  const roots=s.preparations.map((a,i)=>{
    const key=['LL','LU','UL','UU'][i%4],b=c.charts[i>>2].branches[key];
    assert.equal(a.which,'AB'[i>>2]+key);
    assert.equal(a.steady,b.price);
    assert.ok(a.occupation>=0&&a.occupation<.065);
    assert.ok(2*a.occupation<=b.total-b.stationary+1e-9&&6*a.occupation>=b.total-b.stationary-1e-9);
    return b.stationary/6;
  });
  const words=[];
  function add(n,start,price){
    if(!n){for(const x of roots)words.push(x+price);return}
    for(let i=start;i<26;i++)add(n-1,i,price+phase[i]);
  }
  assert.equal(s.gaps.length,4);
  for(const [n,r] of s.gaps.entries()){
    add(n,0,0);words.sort((a,b)=>a-b);
    assert.equal(words.length,r.size);assert.equal(r.max_quanta,n);
    assert.ok(words.at(-1)-words[0]<Math.PI);
    const gap=Math.min(...words.slice(1).map((x,i)=>x-words[i]));
    const [a,b]=r.nearest.map(([j,lines])=>lines.reduce((v,l)=>v+phase[l-1],roots[j]));
    near(b-a,gap,1e-13);
    assert.ok(r.lower_units>0&&r.lower_units/s.unit<=gap+1e-14);
    near(gap,r.lower_units/s.unit,4e-13);
  }
  assert.equal(s.limits.length,2);
  for(const [i,r] of s.limits.entries()){
    assert.equal(r.mean,[.065,.136][i]);
    near(r.tail,r.mean**4/24,1.1e-12);
    const v=44*s.unit/(7*s.window*s.gaps[3].lower_units)+2*r.mean**2/Math.sqrt(24);
    assert.ok(r.limit>=v&&r.limit-v<=1.1e-8);
  }
  const g=phase[25]-phase[24],[u,v]=s.gain;
  near(g,s.rotation_gap);
  near(g,Math.min(...phase.slice(1).map((a,i)=>a-phase[i])));
  near(s.drift_lower,2*Math.sin(g/2),1.1e-10);
  near(s.work[0],3*(Math.sin(phase[24])+Math.sin(phase[25])));
  near(s.work[1],2*s.work[0]);
  near(4*u*v,s.contrast);near(u*u+v*v,s.control);
  assert.deepEqual(s.native.ages,[0,1,32,455,909,1364]);
  assert.deepEqual(s.windows.map(a=>a.age),s.native.ages);
  assert.equal(s.native.currents.length,6);assert.ok(s.native.weight<5&&s.native.weight>4);
  for(const [i,r] of s.windows.entries()){
    const h=Math.sin(g*r.age);
    near(h,r.sine);near(Math.cos(g*r.age),r.direction);
    assert.equal(r.raw.length,2);
    for(const [x,y,z] of r.raw){near(y-x,r.excess[0][0]);near(z-x,r.excess[0][1])}
    for(let t=0;t<2;t++)for(let a=0;a<2;a++)
      near((t+1)*(s.control+(a? -2:2)*u*v*h),r.excess[t][a]);
    const C=s.native.currents;
    assert.equal(C[i].length,4);
    for(let a=0;a<4;a++){
      const pred=(C[0][a]*Math.sin((455-r.age)*g)+C[3][a]*h)/Math.sin(455*g);
      near(pred,C[i][a]);
      near(C[i][a],C[3][a]*Math.sin((r.age+.5)*g)/Math.sin(455.5*g));
      assert.ok(Math.abs(C[3][a])>.0005);
    }
  }
  assert.ok(s.native.currents[3][1]<0&&s.native.currents[3][3]>0);
  for(const [k,n] of [0,4].entries()){
    const x=s.windows[n],y=s.windows[n===0?3:5];
    const signal=a=>a.raw.reduce((r,t)=>r+(t[1]-t[2])/(2*s.contrast),0);
    near(s.recovered[k],(signal(y)-signal(x)*Math.cos(455*g))/Math.sin(455*g));
    near(s.recovered[k],x.direction);
  }
}

function checkDelayedWork(free) {
  const d=free.delayedWork,p=free.dressedScale,v=free.privateTransfer,Q=d.unit;
  const raw=x=>x/Q,near=(x,y,tol=1e-9)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y);
  const sum=x=>x.reduce((a,b)=>a+b,0);
  function check(x,y,tol){assert.equal(x.length,y.length);y.forEach((z,i)=>near(raw(x[i]),z,tol));}
  for(const k of ['release','manifest_sha256','archive_sha256','seed','unit','work','age'])assert.deepEqual(d[k],p[k]);
  for(const k of ['receiver','contacts'])assert.deepEqual(d[k],v[k]);
  for(const [key,id] of [['private','privateTransfer'],['pair','dressedScale'],['active','dynamicScale']])assert.equal(d.source_sha256[key],free.inputs[id].sha256);
  assert.equal(d.active,free.dynamicScale.cases[0].work[0]);
  assert.deepEqual([d.anchor,d.cut,d.step,d.leak_denominator],[13,1,'20000000000000000',1e13]);
  const e=d.work.map(raw),[a,b]=p.cases.map(x=>x.displacement_power.map(raw)),C=d.reference.map(raw);
  assert.ok(e[0]>2.14&&e.length===26);
  check(d.reference,p.pair.reference.map(raw));
  const target=e.map(x=>1+x*x/(x*x+e[12]**2));
  check(d.gains,e.map(()=>1),1e-6);
  for(const key of ['target','planted','planted_work','burst_gain'])check(d[key],target,1e-6);
  const powers=[a,b,...[1,-1].map(s=>a.map((x,j)=>x+b[j]+2*s*C[j]))];
  assert.deepEqual(d.rows,['10','01','11+','11-']);
  const profiles=powers.map(ps=>[1,...ps].map(u=>u*Math.exp(-sum(ps))));
  profiles.forEach((y,i)=>check(d.empty[i],y));
  d.forecast.forEach((x,i)=>check(x,d.empty[i+2].map(raw),1e-11));
  const coeff=d.lottery.map(x=>raw(x)*Number(d.step)/d.leak_denominator);
  for(const [j,h] of coeff.entries()){
    assert.ok(h>0&&h<2000);
    near(1+9*h*(a[j]+b[j]),target[j],2e-7);
  }
  for(const [s,key] of ['forward','reverse'].entries()){
    const P=[a,b,powers[s+2]],old=p.pair.native[key].second.map(raw);
    const offset=sum(e.map((x,j)=>coeff[j]*x*x*sum(P.map(y=>y[j]**3))/4));
    const increase=[0,...e.map((x,j)=>9*x*x*coeff[j]*sum(P.map(y=>y[j]**2))/4)];
    check(d.burst_second[s],old.map((x,i)=>x+offset+increase[i]),2e-8);
  }
  assert.deepEqual(d.budgets.map(z=>[z.failure,z.rate_error]),[[v.score_ceiling,0],[v.score_ceiling,1e8],[1e6,1e8]]);
  for(const [h,row] of d.budgets.entries()){
    const noise=raw(row.rate_error),r=Math.asin(Math.sqrt(raw(row.failure)));
    const band=(x,s)=>Math.max(0,Math.min(1,Math.sin(Math.min(Math.PI/2,Math.max(0,Math.asin(Math.sqrt(Math.max(0,Math.min(1,x+s*4/Q))))+s*r)))**2+s*noise));
    const exclude=[];
    for(const [j,x] of C.entries()){
      function ratio(z,s){
        const vals=[[1,...e.map(()=>0)],...d.empty.slice(0,2).map(w=>w.map(raw)),d.empty[2+z].map(raw)];
        return sum(vals.map(y=>band(y[j+1],s)/band(y[0],-s)))/4;
      }
      const ends=[1,-1].flatMap(s=>[1,-1].map(t=>(ratio(0,s)-ratio(1,-s))/(x+t*4/Q)));
      near(raw(row.low[j]),Math.min(...ends),.0001);
      near(raw(row.high[j]),Math.max(...ends),.0001);
      if(raw(row.high[j])<target[j])exclude.push(j+1);
    }
    assert.deepEqual(row.exclude,exclude);assert.equal(exclude.length,[26,14,11][h]);
  }
}

function checkReceiverFirst(free) {
  const r=free.receiverFirst,prev=free.twoReturns,d=free.dressedScale,u=r.unit;
  for(const k of ['contacts','receiver','manifest_sha256','release','archive_sha256','half','clock_price','unit'])
    assert.deepEqual(r[k],prev[k]);
  assert.equal(r.prior_sha256,free.inputs.twoReturns.sha256);
  assert.deepEqual([r.block,r.times.length,r.times[0],r.times.at(-1),r.tests,r.rows.length,r.trials,r.error_below],[1020,53,0,1019,756,28,100000,1e-9]);
  assert.ok(r.times.every((t,j)=>Number.isInteger(t)&&(!j||t>r.times[j-1])));
  const near=(x,y,e=2e-7)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<e,x+' vs '+y);
  const eta=-28*Math.expm1(Math.log(.01/r.tests)/r.trials);
  near(r.joint_miss/u,eta,2e-10);near(r.address_ideal/u,1-4*eta,2e-10);
  near(r.address_both/u,1-16*eta,2e-10);
  assert.deepEqual(r.shear_errors,[1e6,1e7]);
  for(const [j,e] of r.shear_errors.entries())near(r.shear_lower[j]/u,1-16*(Math.sqrt(eta)+Math.sqrt(918)*e/u)**2,2e-10);
  assert.equal(r.radiation_trials,Math.ceil(Math.log(.01/r.tests)/Math.log1p(-.05*.0000768/112)));
  assert.equal(r.uncorrected_vacuum.length,26);
  assert.ok(r.uncorrected_vacuum.every(y=>y/u>.000093&&y/u<1));
  assert.ok(r.max_weight_sum/u<89 && r.max_correction/u>326 && r.max_correction/u<327);
  const a=d.angles.map(x=>x/d.unit),p=d.cases.map(y=>y.displacement_power.map(x=>x/d.unit));
  const c=d.pair.reference.map(x=>x/d.unit);
  const dot=(v,f)=>v.reduce((x,y,j)=>x+y*f(a[j]),0);
  for(const [i,t] of r.rows.entries()){
    const n=prev.rows[i].age,s=prev.rows[i].sign;
    assert.deepEqual([t.age,t.sign],[n,s]);
    const late=Array(27).fill(0);
    for(const [k,v] of p.entries()){
      const sine=N=>x=>Math.sin(x*N),diff=N=>x=>1-Math.cos(x*N);
      const phase=N=>dot(v,sine(N)),loss=N=>dot(v,diff(N));
      const mod=(N,g)=>(Math.cos(g*phase(N))+Math.cos(g*(phase(N)+2*s*dot(c,sine(N)))))/2;
      const m=Math.exp(-4*loss(n+1019))*mod(n+1019,2);
      near(t.products[k][0]/u,(1+m)/2);near(t.products[k][1]/u,(m-1)/2);
      near(t.reopen[k]/u,Math.cos(phase(n))**2);
      const L=n+6*r.block;
      const ph=Math.PI-2*Math.atan2(phase(L),loss(L));
      near(Math.sin(t.phase[k]/u),Math.sin(ph));near(Math.cos(t.phase[k]/u),Math.cos(ph));
      const h=Math.exp(-loss(1))*mod(1,1);
      for(let j=0;j<27;j++)late[j]+=(1-h*(j?1-2*v[j-1]*diff(1)(a[j-1]):1))/56;
    }
    near(t.late_min/u,Math.min(...late),1e-9);
  }
}


function checkCarriedGroups(free) {
  const r=free.carriedGroups;
  for(const k of ['release','manifest_sha256','archive_sha256'])assert.equal(r[k],free.relocationWork[k]);
  assert.equal(r.prior_sha256,free.inputs.relocationWork.sha256);
  assert.equal(r.unit,1e10);
  const S=Array.from({length:80},(_,i)=>i),g=S.map(()=>new Set());
  for(const [i,j] of [[12,16],[17,19],[45,65],...free.charged.reports.map(z=>z.slice(2,4))]){
    g[i].add(j);g[j].add(i);
  }
  const yes=(i,j)=>g[i].has(j);
  const path=([i,j,k])=>Number(yes(i,j))+Number(yes(i,k))+Number(yes(j,k))===2;
  const number=s=>{const [x,y]=s.split('/').map(Number);return x/y;};
  // Independently invert the grounded contact Laplacian.
  const M=S.map(i=>[...S.map(j=>i===j?g[i].size+Number(!i):-Number(yes(i,j))),...S.map(j=>Number(i===j))]);
  for(const k of S){
    const p=M[k][k];assert.ok(p>1e-6);
    for(let h=k;h<160;h++)M[k][h]/=p;
    for(const i of S)if(i!==k){
      const f=M[i][k];
      for(let h=k;h<160;h++)M[i][h]-=f*M[k][h];
    }
  }
  assert.deepEqual(r.layouts.map(x=>x.layout),['A','B','C']);
  for(const [index,v] of r.layouts.entries()){
    const {weak:[a,b,x,y],pairs}=free.isolatedGroups.charts[index],ref=v.reference;
    const rest=[b,x,...pairs[1],...pairs[2]],start=[a,...pairs[0]],fixed=[...rest,y];
    const candidates=S.filter(u=>!fixed.includes(u)&&rest.every(i=>!yes(i,u)));
    const ends=[];
    for(const i of candidates)for(const j of candidates)if(i<j)for(const w of candidates){
      if(w!==i&&w!==j&&path([w,i,j]))ends.push([w,i,j]);
    }
    assert.equal(ends.length,ref.count);
    const joint=p=>p.some(i=>rest.some(j=>yes(i,j)));
    assert.ok(path(ref.connected)&&joint(ref.connected));
    if(index)assert.ok(path(ref.detached)&&!joint(ref.detached));
    assert.deepEqual(v.counts,[[2,27],[3,259],[2,131]][index]);
    assert.ok(v.common[0]>v.common[1]);
    assert.equal(v.samples.length,4);
    for(const [word,z] of v.samples.entries()){
      const first=word>=2,side=word%2,h=ref.costs[word];
      const W=([w,i,j])=>{
        const tags=[i,j,...pairs[1],...pairs[2],first?x:w,side?y:b];
        const q=[1,1,1,1,1,1,-3,-3];
        return tags.reduce((s,u,k)=>s+q[k]*tags.reduce((t,p,l)=>t+M[u][80+p]*q[l],0),0)/18;
      };
      const home=W(start),d=ends.map(p=>W(p)-home);
      assert.ok(Math.abs(number(h.matched)-(W(ref.connected)-home))<1e-10);
      assert.ok(ends.some(p=>String(p)===String(h.closest)));
      assert.ok(Math.abs(number(h.gap)-(W(h.closest)-home))<1e-10);
      assert.ok(Math.abs(Math.abs(number(h.gap))-Math.min(...d.map(Math.abs)))<1e-10);
      assert.ok(Math.abs(number(h.lowest)-Math.min(...d))<1e-10);
      if(index===0)assert.equal(Math.abs(number(h.gap))>Math.abs(number(h.matched)),first);
      else assert.equal(Math.abs(W(ref.detached)-W(ref.connected))<1e-10,first);
      assert.equal(z.word,['LL','LU','UL','UU'][word]);
      assert.ok(z.floor[0]>z.floor[1]&&z.floor.every((n,i)=>n<=z.five[i]&&n>=0));
      assert.equal(z.same_writes,first);
      assert.equal(JSON.stringify(z.bills[0])===JSON.stringify(z.bills[1]),first);
      function trace(program,k){
        let loc=start.slice();const impulses=[];
        assert.equal(program.length,k===2?5:6);
        for(const [age,step] of program.entries()){
          assert.equal(new Set(step.flat()).size,step.length*2);
          const writes=[];
          for(const [i,j] of step){
            assert.ok(yes(i,j)&&!fixed.includes(i)&&!fixed.includes(j));
            const q=u=>loc[0]===u?(first?0:-3):Number(loc.includes(u));
            if(q(i)!==q(j))writes.push([i,j,q(j)-q(i)]);
            loc=loc.map(t=>i===t?j:j===t?i:t);
          }
          impulses.push(writes);
          if(k<2)assert.deepEqual(loc,v.locations[k][age]);
        }
        assert.ok(loc.every(i=>!start.includes(i))&&path(loc)&&yes(loc[1],loc[2]));
        assert.equal(joint(loc),k===0);
        return impulses;
      }
      const histories=v.moves.map(trace);
      assert.equal(JSON.stringify(histories[0])===JSON.stringify(histories[1]),first);
      trace(v.drain,2);
      if(first)assert.ok(z.floor[1]===0&&v.drain_costs[side].length===5&&v.drain_costs[side].every(x=>x<0));
    }
  }
}

function checkBoundaryRecoil(free) {
  const s=free.boundaryRecoil,c=free.relativeMotion;
  const near=(x,y,e=2e-9)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<e,x+' vs '+y);
  for(const k of ['release','manifest_sha256','archive_sha256','seed'])assert.equal(s[k],c[k]);
  assert.equal(s.prior_sha256,free.inputs.relativeMotion.sha256);
  assert.deepEqual(s.faces,[23,24,25,16]);assert.deepEqual(s.cuts,[[48,51],[53,55],[73,75]]);
  assert.equal(s.steps,6);assert.equal(s.ranges.length,4);assert.equal(s.readings.length,8);
  const sum=a=>a.reduce((x,y)=>x+y,0);
  for(const [i,r] of s.ranges.entries()){
    const a=i>>1,f='LU'[i%2],b=free.isolatedGroups.charts[a].branches;
    assert.equal(r.which,'AB'[a]+f);
    near(r.whole,b[f+'L'].stationary-b[f+'U'].stationary);
    assert.equal(r.outward.length,7);near(sum(r.outward.map(x=>x[0])),0);near(sum(r.outward.map(x=>x[1])),3);
    let lo=r.core,hi=r.core;
    for(const [x,y] of r.outward){
      lo+=(x*y<0?-y*y:Math.min(0,x*x-y*y))/18;
      hi+=(x*y<0?x*x:Math.max(0,x*x-y*y))/18;
    }
    near(r.lower,lo);near(r.upper,hi);
    assert.ok(lo>.0225&&hi<.24&&(a?r.whole<0:r.whole>0));
  }
  for(const [i,r] of s.readings.entries()){
    assert.equal(r.which,c.preparations[i].which);
    const b=free.isolatedGroups.charts[i>>2].branches[r.which.slice(1)];
    near(r.total,b.total);assert.equal(r.change.length,4);
    for(const k of ['current','ends','side','inside'])assert.equal(r[k].length,7);
    assert.equal(r.inward.length,6);near(r.ends[0],0);
    for(let n=0;n<6;n++){
      near(3*(r.current[n+1]-r.current[n]),r.ends[n+1]-(r.side[n]+r.side[n+1])/2);
      near(3*(r.inside[n+1]-r.inside[n]),r.inward[n]);
    }
    near(r.current[6]-r.current[0],sum(r.change));
    if(i%2===0)near(r.change[3],0);else assert.ok(Math.abs(r.change[3])>.001);
    if(i%4<2)near(r.change[2],0);
    if(i<4){
      assert.equal(r.kick.write,i<2?1:4);
      near(r.kick.after-r.current[3],r.kick.write*r.kick.gain);
      assert.ok(Math.abs(r.kick.gain*r.kick.write)>.00058);
      assert.ok((i<2?-1:1)*r.kick.work>.03);
    }else assert.equal(r.kick,null);
  }
  assert.ok(sum(s.readings[3].ends)>.04&&sum(s.readings[3].change)<-.06);
}

function checkLocalThreshold(free) {
 const d=free.localThreshold,m=free.delayedWork;
 const raw=x=>x/d.unit,near=(x,y,t=2e-12)=>assert.ok(Math.abs(x-y)<t,x+" vs "+y),sum=v=>v.reduce((x,y)=>x+y,0);
 for(const k of ['release','archive_sha256','manifest_sha256','seed','unit','contacts','receiver','age']) assert.deepEqual(d[k],m[k]);
 assert.equal(d.prior_sha256,free.inputs.delayedWork.sha256);
 assert.match(d.echo_sha256,/^[0-9a-f]{64}$/);
 if(free.inputs.twoReturns)assert.equal(d.echo_sha256,free.inputs.twoReturns.sha256);
 assert.deepEqual(d.pilots,[[11,9,6],[6,9,11],[6,9,37],[9,37,78],[9,78,37]]);
 const u=d.contrasts.map(([x,y])=>{assert.ok(.997<raw(x)&&raw(x)<1);return -Math.atan2(y,x)});
 assert.equal(u.length,5);
 u.slice(0,4).forEach(x=>near(x,1/108));
 const T=raw(d.threshold);
 near(T,sum(u.slice(0,3))+(u[3]-u[4])/2);
 const [a,b]=m.active.split('/').map(Number);
 near(T,a/b/6,1e-11);
 const t=d.angles.map(raw), w=t.map(Math.sin);
 assert.equal(w.length,26);w.forEach((x,i)=>near(6*x,raw(m.work[i]),1e-9));
 const V=m.empty.map(z=>z.map(raw));
 const slope=angles=>-sum(angles.map((x,j)=>x*(V[2][j+1]/V[2][0]-V[3][j+1]/V[3][0])/2));
 const L=slope(w);
 near(raw(d.phase.slope),L);
 assert.deepEqual([d.phase.half,d.phase.full,d.phase.wrong_half,d.phase.comparisons,d.phase.max_error_bound],[Math.round(Math.PI/L),Math.round(2*Math.PI/L),Math.round(Math.PI/slope(t)),56,2000000]);
 const gaps=w.flatMap((x,i)=>w.slice(0,i).map((y,j)=>[x-y,t[i]-t[j]]));
 assert.deepEqual([d.windows,d.above,d.misplaced],[gaps.length,gaps.filter(([x])=>x>T).length,gaps.filter(([x,y])=>(x>T)!==(y>T)).length]);
 near(raw(d.margin),Math.min(...gaps.map(([x])=>Math.abs(x-T))));
 near(raw(d.split),(w[16]-w[15])/(w[16]-w[14]));
 assert.deepEqual(d.rows.map(r=>[r.source,r.out]),[[21,16],[22,16]]);
 for(const r of d.rows){
   const i=r.source,j=r.out;
   near(raw(r.drop),w[i-1]-w[j-1]);
   near(raw(r.beat),t[i-1]-t[j-1]);
   for(const s of [0,1]){
     const rate=sum([V[0],V[1],V[2+s]].map(v=>v[i]*v[j]/v[0]))/4;
     near(raw(r.predicted[s]),rate); near(raw(r.observed[s]),rate);
     near(raw(r.routed[s]),rate*(raw(r.drop)>T?.5:1));
   }
 }
}

function checkClockedImpulses(free){
  const d=free.clockedImpulses,u=d.unit,s=1/64,old=free.localThreshold;
  for(const k of ['release','archive_sha256','manifest_sha256','contacts','receiver'])
    assert.deepEqual(d[k],free.receiverFirst[k]);
  assert.equal(d.clock_sha256,free.inputs.localThreshold.sha256);
  assert.equal(d.prior_sha256,free.inputs.receiverFirst.sha256);
  const near=(a,b,e=2e-11)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<e,a+' vs '+b);
  const H=64*Math.sinh(s)-16*Math.sinh(2*s)+Math.sinh(4*s),p=36*s/H;
  near(d.conditional/u,p);near(d.single/u,s/Math.sinh(s));near(d.scale/u,1/8);
  near(d.launch/u,H/(8*Math.exp(s/2)+Math.exp(2*s))**2);
  assert.deepEqual([d.seed,d.attempts,d.trials.length,d.allowance,u,d.max_age],[2026121404,2**32,18,500000,1e12,262145]);
  let hi=0,n=0,m=0;
  for(const [i,r] of d.trials.entries()){
    assert.equal(r.delay,2**i);n+=r.flashes;m+=r.dark;
    assert.ok(r.flashes>29e6&&r.flashes<30e6&&r.dark>=0&&r.dark<=2);
    function tail(t){
      let a=Math.exp(r.flashes*Math.log1p(-t)),v=a;
      for(let j=1;j<=r.dark;j++){a*=t*(r.flashes+1-j)/(j*(1-t));v+=a}
      return v;
    }
    assert.ok(tail(r.upper/u)<.01/18&&tail((r.upper-1)/u)>.01/18);
    hi=Math.max(hi,r.upper/u);
    let peak=0,total=0;
    for(let j=0;j<26;j++){
      const t=free.dressedScale.angles[j]/u,base=old.angles[j]/u;
      near(d.gain[j]/u,54*(1-Math.cos(t))/Math.sin(t),1e-9);
      let dark=0,imag=0,fact=1;
      for(let l=1;l<=11;l++){
        fact*=l;if(l%2===0)continue;
        const weight=(8-2**l)**2*s**l/(fact*H),phi=r.delay*(base-l*t);
        dark+=weight*Math.sin(phi/2)**2;imag+=weight*Math.sin(phi);
      }
      peak=Math.max(peak,dark);total+=dark;
      near(r.signs[j]/u,imag,1e-11+r.delay*6e-13);
    }
    near(r.mean/u,total/26);near(r.worst/u,peak);
  }
  assert.deepEqual([n,m],[525769130,2]);
  for(const [e,b] of [[5.1e-7,d.exact],[hi+5e-7,d.sample]]){
    const x=10*Math.sqrt(104*e)+2*Math.sqrt(2-2*Math.sqrt(p));
    near(b.one/u,1-x*x);near(b.prepared/u,1-(Math.sqrt(.0137)+x)**2);near(b.error/u,x);
  }
  assert.deepEqual(d.histogram,[1,18,274,2287,11494,35776,68552,78144,49344,14848,1408]);
  assert.equal(d.first,174763);assert.equal(d.direct.at(-1).terms,3);
  assert.equal(d.direct.at(-1).changed,101);near(d.one_mark/u,1/52);
  for(const [k,row] of d.threshold.entries()){
    assert.deepEqual(row.ordinary,old.rows[k].observed);
    for(let j=0;j<2;j++){
      let v=row.ordinary[j]/u;
      for(const h of [0,1,2+j]){
        const r=free.delayedWork.empty[h],b=-Math.log(r[0]/u),q=r[row.source]/r[0];
        v+=r[0]/u*(b+q-2*b*q+q*b*b/2)/4;
      }
      near(row.reset[j]/u,v);
    }
  }
}

function checkMobilePartner(free) {
  const r=free.mobilePartner;
  for(const k of ['release','manifest_sha256','archive_sha256'])assert.equal(r[k],free.carriedGroups[k]);
  assert.equal(r.prior_sha256,free.inputs.carriedGroups.sha256);
  const S=Array.from({length:80},(_,i)=>i),g=S.map(()=>new Set());
  for(const [i,j] of [[12,16],[17,19],[45,65],...free.charged.reports.map(z=>z.slice(2,4))]){
    g[i].add(j);g[j].add(i);
  }
  const yes=(i,j)=>g[i].has(j);
  const number=s=>{const [x,y]=s.split('/').map(Number);return x/y;};
  const M=S.map(i=>[...S.map(j=>i===j?g[i].size+Number(!i):-Number(yes(i,j))),...S.map(j=>Number(i===j))]);
  for(const k of S){
    const p=M[k][k];assert.ok(p>1e-6);
    for(let h=k;h<160;h++)M[k][h]/=p;
    for(const i of S)if(i!==k){
      const f=M[i][k];
      for(let h=k;h<160;h++)M[i][h]-=f*M[k][h];
    }
  }
  const fixed=[48,52,54,55,53,56],available=S.filter(i=>!fixed.includes(i)),away=available.filter(i=>!fixed.some(j=>yes(i,j)));
  const ends=[];
  for(const i of away)for(const j of away)if(i<j)for(const w of away)if(w!==i&&w!==j&&Number(yes(i,j))+Number(yes(i,w))+Number(yes(j,w))===2)for(const p of available)if(![i,j,w].includes(p))ends.push([w,i,j,p]);
  assert.equal(ends.length,r.detached);
  assert.equal(r.global_test.patterns,8);
  assert.deepEqual(r.global_test.rows.map(x=>x.parts),[[3,0,0],[6,0,0],[3,0,0],[6,0,0],[2,1,0],[6,3,0],[6,0,0],[18,0,0]]);
  assert.deepEqual(r.global_test.rows[6].changed,[15,2,0]);
  assert.equal(r.unit,1e15);
  assert.equal(r.lines.length,26);
  assert.equal(r.rows.length,4);
  for(const [k,z] of r.rows.entries()){
    const price=([w,i,j,p])=>{
      const tags=[i,j,48,52,54,55,k<2?w:53,k%2?p:56],q=[1,1,1,1,1,1,-3,-3];
      return tags.reduce((s,u,l)=>s+q[l]*tags.reduce((t,v,h)=>t+M[u][80+v]*q[h],0),0)/18;
    };
    const base=price([50,49,51,40]),d=price([34,73,75,40])-base;
    const change=p=>price(p)-base;
    assert.ok(Math.abs(number(z.shift)-d)<1e-12);
    let gap=1,wide=0;
    for(const p of ends){
      const x=change(p);
      gap=Math.min(gap,Math.abs(x),Math.abs(x-d));
      if(Math.abs(x)<=Math.abs(d)+1e-12)wide++;
    }
    assert.equal(wide,z.wide);
    const q=change(z.closest[0]);
    assert.ok(gap>1e-6&&Math.abs(q-number(z.closest[1]))<1e-12&&Math.abs(Math.min(Math.abs(q),Math.abs(q-d))-gap)<1e-12);
    if(k<2)continue;
    for(const [j,v] of z.guard.entries()){
      const pair=j?[73,75]:[49,51];
      const sites=S.filter(i=>![...pair,48,52,54,55,53,k===2?56:40].includes(i));
      const ring=p=>sites.filter(i=>p.some(y=>yes(i,y)));
      assert.deepEqual(v.first,ring(pair));
      assert.deepEqual(v.second,k===2?[]:ring([48,52]));
      const hit=(i,l)=>Number(v.first.includes(i)&&(k===2||v.second.includes(l)));
      const tally=[0,0,0];
      for(const i of sites)for(const l of sites)if(l>i)tally[hit(i,l)+hit(l,i)]++;
      assert.deepEqual(v.answers,tally);
    }
    const work=a=>a.reduce((s,i)=>s+r.lines[i-1]/r.unit,0);
    for(const rows of [z.whole_windows,z.all_windows]){
      assert.equal(rows.length,3);
      for(const [n,h]of rows.entries()){
        assert.equal(h.input.length,n);
        const residual=change(h.sites)-h.reference*d+work(h.output)-work(h.input);
        assert.ok(h.floor>0&&Math.abs(Math.abs(residual)-h.floor/r.unit)<1e-13);
      }
    }
    if(k===3){
      const v=z.tight;
      assert.deepEqual([v.reject.alias,v.reject.separate,v.signed_count],[14,9,10]);
      assert.ok(Math.abs(change(v.signed)-number(v.signed_price))<1e-12&&Math.abs(change(v.signed))<Math.abs(d));
      assert.ok(Math.abs(change(v.first)-number(v.price))<1e-12&&Math.abs(change(v.first))>Math.abs(d));
    }
  }
}

function checkPartnerReference(free) {
  const s=free.partnerReference,p=free.boundaryRecoil,phase=free.selection.phase;
  const near=(a,b,e=1e-8)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<e,a+' vs '+b);
  const sum=v=>v.reduce((x,y)=>x+y,0);
  for(const k of ['release','manifest_sha256','archive_sha256','seed'])assert.equal(s[k],p[k]);
  assert.equal(s.prior_sha256,free.inputs.boundaryRecoil.sha256);
  assert.deepEqual(s.slots,free.ordinarySignal.slots);assert.equal(s.offset,.16);assert.equal(s.cases.length,2);
  function row(t) {return [1,...phase.map(x=>Math.cos(t*x)),...phase.map(x=>Math.sin(t*x))]}
  for(const [i,c] of s.cases.entries()){
    const d=c.detector,route=c.route;
    assert.deepEqual(route,i?[51,49,69,71,68,34]:[40,44]);
    assert.equal(c.placements,71);assert.deepEqual(c.qualifying,i?[[5,34],[6,35],[7,33],[10,36]]:[[1,44],[3,46],[10,69]]);
    assert.equal(d.rates.length,53);
    const A=s.slots.map((t,j)=>[...row(t),d.rates[j]]);
    for(let j=0;j<53;j++){
      let h=j;
      for(let k=j+1;k<53;k++)if(Math.abs(A[k][j])>Math.abs(A[h][j]))h=k;
      [A[j],A[h]]=[A[h],A[j]];
      const a=A[j][j];assert.ok(Math.abs(a)>1e-8);
      A[j]=A[j].map(x=>x/a);
      for(let k=0;k<53;k++)if(k!==j){const z=A[k][j];A[k]=A[k].map((x,n)=>x-z*A[j][n])}
    }
    near(A[0][53]/6,d.inferred);near(sum(row(1020).map((x,j)=>x*A[j][53])),d.held);
    assert.ok(Math.abs(d.rates[0]-6*d.inferred)>.36&&d.gain<2.87&&d.gain>2.86);
    assert.equal(c.comparisons.length,2);
    for(const [k,x] of c.comparisons.entries()){
      const b=free.isolatedGroups.charts[i].branches;
      assert.equal(x.letter,'LU'[k]);
      near(x.first,b[x.letter+'U'].stationary);near(x.neutral_full,b[x.letter+'L'].stationary);
      assert.ok(x.incompatible[0][1]>x.incompatible[1][1]);
      near(x.neutral-(x.first+x.second)/2+d.inferred/4,x.lower);
      assert.ok(x.lower>.00888&&x.neutral<x.positive+s.offset&&x.positive+s.offset<x.least);
      assert.equal(x.support.length,7);assert.equal(x.distances.length,7);
      const w=x.support.map(a=>a[1]);near(sum(w),1);
      assert.equal(w.filter(a=>a<0).length,1);assert.equal(new Set(x.support.map(a=>a[0])).size,7);
      let cost=0;
      for(const [h,[id,y,price]] of x.support.entries()){
        assert.equal(x.distances[h].length,7);cost+=y*price;
        if(id===route[0])near(price,x.first);
        if(id===route.at(-1))near(price,x.second);
        for(let j=0;j<7;j++){
          const m=x.distances[h][j];near(m,x.distances[j][h]);assert.ok(j===h?m===0:m>0);
          cost-=m*y*w[j]/2;
        }
      }
      near(cost,x.positive);assert.ok(x.neutral-x.positive>.15678);
    }
    assert.equal(c.runs.length,4);
    for(const [k,r] of c.runs.entries()){
      const x=c.comparisons[k>>1];
      assert.equal(r.key,['LL','LU','UL','UU'][k]);
      assert.equal(r.track.length,route.length+1);assert.equal(r.work.length,route.length-1);
      assert.equal(r.carried.length,r.work.length);
      near(r.response,k%2?d.inferred:0);near(r.voltage,6*r.response);
      near(r.stationary,k%2?x.second-x.first:0);near(sum(r.work),r.stationary+r.radiation);
      near(r.track[0][0],p.readings[4*i+k].inside[0]);
      near(r.track.at(-1)[0]-r.track[0][0],r.free[0]);
      near(r.track.at(-1)[1]-r.track[0][1],r.free[1]+sum(r.carried)+sum(r.work)/2);
    }
  }
}

function checkClosedPrice(free) {
  const d=free.closedPrice,p=free.localThreshold,m=free.delayedWork;
  const raw=x=>x/d.unit,near=(x,y,t=2e-12)=>assert.ok(Math.abs(x-y)<t,x+' vs '+y);
  const frac=s=>{const [a,b]=s.split('/').map(Number);return a/b};
  for(const k of ['unit','seed','contacts','receiver','age','release','manifest_sha256','archive_sha256'])assert.deepEqual(d[k],p[k]);
  assert.equal(d.prior_sha256,free.inputs.localThreshold.sha256);
  const v=d.inventory,x=d.exchange,price=frac(v.price);
  assert.deepEqual(v.matches,{'4':[8,154],'11':[26,56400],'31':[40,0],'411':[88,0],'3111':[592,0]});
  assert.equal(v.nonbridge,0);
  assert.deepEqual(v.winners,[[16,0,3,12,0,16,-4],[16,0,4,12,0,16,-4],[0,3,12,16,0,16,4],[0,4,12,16,0,16,4]]);
  near(price,(5+frac(x.resistance))/18);
  near(price,.324124484372);
  const [lo,hi]=x.contrasts.map(([a,b])=>Math.atan2(-b,a));
  near(lo,1/108);
  near(54*(lo-hi),frac(x.resistance),1e-10);
  assert.ok(price<frac(v.next_single_inventory)&&price<1/3);
  assert.deepEqual([x.bridge,x.before,x.after,x.shifted],[[0,16],-2,2,'4/9']);
  const w=m.work.map(raw),a=p.angles.map(raw);
  assert.deepEqual([d.line_offset,d.onset,d.mode_error,d.extra],[13,20,1e7,1e4]);
  assert.equal(w.findIndex(z=>z>w[d.line_offset-1]+price)+1,d.onset);
  assert.deepEqual(d.rows.map(r=>[r.source,r.out]),[[19,13],[20,13],[21,16],[22,16]]);
  for(const [k,r] of d.rows.entries()){
    const i=r.source-1,j=r.out-1;
    near(raw(r.drop),w[i]-w[j]);
    if(k>=2)assert.deepEqual(r.received,p.rows[k-2].observed);
    for(const s of [0,1]){
      const P=[0,1,2+s].map(z=>m.empty[z].map(raw));
      const rate=P.reduce((n,v)=>n+v[i+1]*v[j+1]/v[0],0)/4;
      for(const f of ['release','prediction','received'])near(raw(r[f][s]),rate);
      const eta=raw(d.mode_error);
      near(raw(r.error[s]),2*eta*Math.sqrt(rate)+eta*eta+raw(d.extra));
      const V=P[2],dir=[[-1,-1],[-1,1],[1,-1],[1,-1]][k][s];
      const sign=2*dir*(1-V[i+1]/V[0])*Math.sqrt(V[i+1]*V[j+1])*Math.cos((a[i]-a[j])/2);
      near(raw(r.sign[s]),sign,5e-9); near(raw(r.forecast[s]),sign,5e-9);
      assert.equal(r.control[s],r.sign[s]*(r.source>=d.onset?-1:1));
    }
  }
}

function checkBothParities(free){
  const d=free.bothParities,u=d.unit;
  const near=(x,y,e=2e-11)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<e,x+' vs '+y);
  const sum=a=>a.reduce((x,y)=>x+y,0);
  for(const k of ['release','archive_sha256','manifest_sha256','contacts','receiver'])
    assert.deepEqual(d[k],free.clockedImpulses[k]);
  assert.equal(d.prior_sha256,free.inputs.clockedImpulses.sha256);
  assert.equal(d.price_sha256,free.inputs.closedPrice.sha256);
  assert.deepEqual([d.attempts,d.sizes,d.terms,d.max_age,d.seed,d.allowance,u],[[2**35,2**41,2**41],[26,26,325],10,262145,2026121504,500000,1e12]);
  const worst=[0,0,0];
  let flags=0,dark=0;
  for(const [i,t] of d.trials.entries()){
    assert.equal(t.delay,2**i);
    flags+=sum(t.flashes);dark+=sum(t.dark);
    for(let k=0;k<3;k++){
      const n=t.flashes[k],m=t.dark[k];
      assert.ok(n>0&&n<=d.attempts[k]&&m>=0&&m<=37);
      const tail=x=>{
        let a=Math.exp(n*Math.log1p(-x)),v=a;
        for(let j=1;j<=m;j++){a*=x*(n+1-j)/(j*(1-x));v+=a}
        return v;
      };
      assert.ok(tail(t.upper[k]/u)<1/5400&&tail((t.upper[k]-1)/u)>1/5400);
      worst[k]=Math.max(worst[k],t.upper[k]);
    }
  }
  assert.deepEqual([d.trials.length,flags,dark,worst],[18,6709823661,37,d.worst]);
  const weights=[];
  for(const [k,a] of [8,16].entries()){
    let h=0,g=1;
    for(let j=1;j<=16;j++){g/=64*j;if((j+k)%2===1)h+=g*(a-2**j)**2}
    near(d.herald[k]/u,h/(a*Math.exp(1/128)+Math.exp(1/32)+15*k)**2);
    weights.push((k?144/(2*64*64):36/64)/h);
  }
  weights.push(weights[0]**2);
  for(let j=0;j<3;j++){
    near(d.weight[j]/u,weights[j]);near(d.phase_gain[j]/u,j?weights[j]:0);
    near(d.reset_gain[j]/u,j?weights[j]/2:0);
  }
  near(d.herald[2]/u,(d.herald[0]/u)**2);
  const eps=d.terms*Math.sqrt(4*sum(worst.map((e,j)=>d.sizes[j]*(e+d.allowance)/u)))+2*Math.sqrt(2-2*Math.sqrt(Math.min(...weights)));
  near(d.error/u,eps);near(d.retention/u,1-eps**2);
  const limit=-Math.expm1(Math.log(.01/162)/d.shots);
  assert.deepEqual([d.shots,d.limit,d.miss,d.low_pairs],[2**30,Math.ceil(limit*u),13,[27,28,29,53]]);
  assert.deepEqual(d.records.map(r=>r.determinant),[64,37,226,64,37,144]);
  for(const [k,r] of d.records.entries()){
    assert.equal(r.move,['10','01','11'][k%3]);assert.equal(r.sign,k<3?1:-1);
    const t=r.power.map(x=>x/u),base=Math.exp(-sum(t)),cost=[],p=[];
    assert.ok(t.every(x=>x>0)&&t.length===26);
    for(let i=-1;i<26;i++){
      const prob=word=>{
        let y=base;
        for(const j of word)y*=t[j];
        if(word.length===2&&word[0]===word[1])y/=2;
        if(i>=0)y*=(word.filter(j=>j===i).length-t[i])**2/t[i];
        return y;
      };
      const a=[prob([]),...t.map((_,j)=>prob([j]))];
      for(let j=0;j<26;j++)for(let l=j;l<26;l++)a.push(prob([j,l]));
      const low=sum(a.slice(0,20))+sum(d.low_pairs.map(j=>a[j]));
      near(r.low[i+1]/u,low);near(r.omitted[i+1]/u,1-sum(a));
      near(r.phase[i+1]/u,k%3===2?4*low*(1-low):0);
      const empty=t.map((x,j)=>Math.exp(-x)*(j===i?x:1)),odds=empty.map(x=>(1-x)/x);
      let small=1+sum(odds);
      for(let j=0;j<26;j++)small+=odds[j]*sum(odds.slice(j+1));
      small*=empty.reduce((x,y)=>x*y,1);
      near(r.three[i+1]/u,4*small*(1-small));assert.ok(r.three[i+1]>1.97e7);
      p.push(a);
    }
    for(let j=1;j<378;j++)cost.push(Math.min(...p.map(a=>1/a[0]+1/a[j])));
    const f=Math.max(...cost);
    // Input powers are rounded to 1e-12. On 10 the weakest is only 5.45e-9.
    near(r.factor/1000/Math.sqrt(f),1,1e-5+1/Math.min(...r.power));
    near(r.loss/u,Math.min(1,f*limit),.000001);
    near(r.corrected/u,Math.min(1,f*(Math.sqrt(limit)+Math.sqrt(d.miss/u))**2),.000001);
  }
  assert.deepEqual(d.blind.map(r=>r.marked),[533,1096,137,451,1152,46]);
  for(const [i,b] of d.blind.entries()){
    assert.deepEqual([b.line,b.sign,sum(b.words),b.misses],[[0,19,20][i%3],i<3?1:-1,16384,0]);
    near(b.prediction/u,d.records[i<3?2:5].phase[b.line]/u);
  }
}

function checkNeutralIdentity(free) {
  const r=free.neutralIdentity;
  for(const k of ['release','manifest_sha256','archive_sha256'])assert.equal(r[k],free.mobilePartner[k]);
  assert.equal(r.prior_sha256,free.inputs.mobilePartner.sha256);
  const S=Array.from({length:80},(_,i)=>i),g=S.map(()=>new Set());
  for(const [i,j] of [[12,16],[17,19],[45,65],...free.charged.reports.map(z=>z.slice(2,4))]){
    g[i].add(j);g[j].add(i);
  }
  const yes=(i,j)=>g[i].has(j);
  const number=s=>{const [x,y]=s.split('/').map(Number);return x/(y??1);};
  const M=S.map(i=>[...S.map(j=>i===j?g[i].size+Number(!i):-Number(yes(i,j))),...S.map(j=>Number(i===j))]);
  for(const k of S){
    const p=M[k][k];assert.ok(p>1e-6);
    for(let h=k;h<160;h++)M[k][h]/=p;
    for(const i of S)if(i!==k){
      const f=M[i][k];
      for(let h=k;h<160;h++)M[i][h]-=f*M[k][h];
    }
  }
  const pairs=[[0,2],[0,3],[1,2],[1,3]],reject=[0,0,0,0,0];
  for(let n=0;n<625;n++){
    const u=[0,1,2,3].map(k=>Math.floor(n/5**k)%5),a=u.filter(v=>v<4);
    if(new Set(a).size!==a.length)continue;
    reject[pairs.filter(([i,j])=>![u[i],u[j]].includes(i)||![u[i],u[j]].includes(j)).length]++;
  }
  assert.deepEqual(reject,r.pilots.reject);
  assert.equal(r.pilots.routes,reject.reduce((x,y)=>x+y));
  assert.deepEqual(r.pilots.subsets,[209,14,14,14,14,2,2,4,4,2,2,1,1,1,1,1]);
  assert.deepEqual(r.colour,[[0,48,48],[24,0,288],[24,24,384]]);
  const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-11);
  for(const [k,b] of r.checks.entries()){
    assert.deepEqual(b.weak,[k?34:50,53,56,40]);
    assert.deepEqual(b.colours,[k?73:49,k?75:51,48,52,54,55]);
    const charge=i=>b.colours.includes(i)?1:-3;
    const price=(i,j)=>{
      const q=[...b.colours,i,j];
      return q.reduce((a,u)=>a+charge(u)*q.reduce((s,v)=>s+charge(v)*M[u][80+v],0),0)/18;
    };
    const tags=S.filter(i=>!b.colours.includes(i)),P=S.map(i=>S.map(j=>price(i,j)));
    const calc=u=>pairs.map(([i,j])=>P[u[i]][u[j]]),target=calc(b.weak);
    target.forEach((x,i)=>near(x,number(b.targets[i])));
    calc(b.first).forEach((x,i)=>near(x-target[i],number(b.differences[i])));
    let min=1,n=0;
    for(const i of tags)for(const j of tags)if(i!==j)
      for(const a of tags)if(i!==a&&j!==a&&Math.abs(P[i][a]-target[0])<.032&&Math.abs(P[j][a]-target[2])<.032)
        for(const h of tags)if(h!==a&&h!==j&&h!==i){
          const d=Math.max(...calc([i,j,a,h]).map((x,l)=>Math.abs(x-target[l])));
          if(d>.032||d<1e-12)continue;
          n++;min=Math.min(min,d);
        }
    near(min,number(b.threshold));assert.equal(n,b.candidates);
    near(min,Math.max(...b.differences.map(x=>Math.abs(number(x)))));
  }
  const book=p=>{
    const a=p.slice(1).map((j,i)=>[p[i],j]);
    assert.ok(a.every(([i,j])=>yes(i,j)));
    return a.concat(a.slice(0,-1).reverse());
  };
  const transport=r.carriage.flatMap(book);
  assert.equal(transport.length,r.bookings);
  assert.equal(r.unit,1e10);
  for(const [k,[i,j]] of pairs.entries()){
    const z=r.checks[0],a=r.checks[1],q=v=>[0,1,1,1,0,-3][v];
    for(const [x,extra] of [[],[[34,35]],book(r.swap)].entries()){
      const c=r.routes[['deliver','lose','replace'][x]][k];
      const s=S.map(v=>z.colours.includes(v)?1:z.weak.includes(v)?4:0);
      s[z.weak[i]]=s[z.weak[j]]=5;
      let n=0;
      const read=()=>r.monitor.sites.map(y=>Number(s[y]!==0));
      for(const [h,[u,v]] of transport.concat(extra).entries()){
        n+=Number(q(s[u])!==q(s[v]));
        [s[u],s[v]]=[s[v],s[u]];
        if(k===2&&h===transport.length-Number(!x))assert.deepEqual(read(),r.monitor.first[x]);
      }
      if(k===2)assert.deepEqual(read(),r.monitor.last[x]);
      assert.deepEqual(c.local,[34,35,40,68].map(y=>s[y]));
      assert.equal(n,c.nonzero);
      assert.equal(c.lower,[i,j].filter(l=>s[a.weak[l]]===5).length);
      assert.ok(c.peak>=c.final&&c.final>0);
      const v=S.reduce((t,u)=>t+q(s[u])*S.reduce((d,l)=>d+q(s[l])*M[u][80+l],0),0)/18;
      near(number(c.stationary),v-number(a.targets[k]));
    }
  }
  for(const k of [2,3]){
    const d=r.routes.deliver[k],l=r.routes.lose[k],s=r.routes.replace[k];
    assert.equal(l.final,d.final);assert.equal(l.peak,d.peak);assert.equal(l.last,0);
    if(k===2){assert.equal(s.final,d.final);assert.equal(s.peak,d.peak);assert.equal(s.last,0);}
  }
  assert.deepEqual(r.obstruction.charged.map(a=>a[0]),[101,101,101,101]);
  assert.deepEqual(r.obstruction.control,[0,16,-2,2]);
}

function checkStockPrice(free) {
  const s=free.stockPrice,p=free.partnerReference,t=s.terminal;
  for(const k of ['release','manifest_sha256','archive_sha256','seed']) assert.equal(s[k],p[k]);
  assert.equal(s.prior_sha256,free.inputs.partnerReference.sha256);
  assert.equal(s.mobile_sha256,free.inputs.mobilePartner.sha256);
  assert.deepEqual(s.route,[40,43,41,58,59,57]);
  assert.deepEqual(s.bridge.writes,[[0,0,0,0,0,1,0,-1],[3,3,3,3,3,4,3,-1]]);
  const near=(a,b,e=1e-8)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<e,a+' vs '+b);
  const sum=v=>v.reduce((a,b)=>a+b,0);
  const row=n=>[1,...free.selection.phase.map(x=>Math.cos(n*x)),...free.selection.phase.map(x=>Math.sin(n*x))];
  for(const [i,d] of [s.response,s.bridge.response].entries()){
    assert.equal(d.rates.length,53);
    const A=p.slots.map((n,j)=>[...row(n),d.rates[j]]);
    for(let j=0;j<53;j++){
      let h=j;
      for(let k=j+1;k<53;k++) if(Math.abs(A[k][j])>Math.abs(A[h][j])) h=k;
      [A[j],A[h]]=[A[h],A[j]];
      const a=A[j][j];assert.ok(Math.abs(a)>1e-8);
      A[j]=A[j].map(x=>x/a);
      for(let k=0;k<53;k++) if(k!==j) {const z=A[k][j];A[k]=A[k].map((x,n)=>x-z*A[j][n])}
    }
    near(d.inferred,A[0][53]/6);near(d.held,sum(row(1020).map((x,j)=>x*A[j][53])));
    near(d.inferred,i?.9338189046:.8053413879);near(d.gain,2.8683367585);
  }
  assert.equal(s.readings.length,2);assert.equal(s.offset,.18);
  for(const [i,x] of s.readings.entries()){
    assert.equal(x.site,34+i);assert.equal(x.reachable,70);assert.deepEqual(x.hidden,[72]);
    assert.deepEqual(x.passing,i?[[5,57],[10,74]]:[[5,57],[10,74],[11,33]]);
    near(x.neutral-(x.first+x.end)/2+s.response.inferred/4,x.lower);
    near(x.neutral-x.cap,x.sharp);near(x.neutral-x.positive,x.restored_gap);
    near(x.restored_gap,i?.1777108434:.177254902);
    assert.ok(x.failed<0&&x.lower>.0307&&x.sharp>.13639&&x.cap>x.positive&&x.restored_gap<s.offset);
    assert.ok(x.neutral<x.cap+s.offset&&x.cap+s.offset<x.least);
    for(const a of [x.support,x.restored]) {
      near(sum(a.map(v=>v[1])),1);assert.equal(new Set(a.map(v=>v[0])).size,a.length);
      assert.equal(a.some(v=>v[0]===72),a===x.restored);
      near(a.find(v=>v[0]===40)[2],x.first);near(a.find(v=>v[0]===57)[2],x.end);
    }
    assert.equal(x.d2.length,x.support.length);
    let c=0;
    for(const [j,[,y,W]] of x.support.entries()){
      c+=y*W;assert.equal(x.d2[j].length,x.support.length);
      for(const [k,[,z]] of x.support.entries()){
        near(x.d2[j][k],x.d2[k][j]);c-=y*z*x.d2[j][k]/2;
      }
    }
    near(c,x.cap);
  }
  assert.equal(t.held,120*157*24*2);assert.equal(t.weak,120*157*2*9*4);
  near(t.shared_zy,-.4253254042);assert.equal(t.distinct_zy,0);assert.equal(t.tolerance,1e-12);
  near(4*t.transition*(1-t.transition),.25);
  assert.deepEqual(t.baseline,[.125,.125]);assert.deepEqual(t.tracking,t.baseline);
  near(t.fixed[0]-t.fixed[1],.25*Math.sin(s.offset/6));near(sum(t.fixed),.25);
}

function checkPhaseScale(free) {
 const d=free.phaseScale,b=free.closedPrice,l=d.locality,m=d.mixed;
 const raw=x=>x/d.unit,sum=x=>x.reduce((a,h)=>a+h,0),near=(x,y,t=2e-11)=>assert.ok(Math.abs(x-y)<t,x+' vs '+y);
 for(const k of ['release','manifest_sha256','archive_sha256','contacts','receiver','seed','unit'])assert.deepEqual(d[k],b[k]);
 assert.equal(d.prior_sha256,free.inputs.closedPrice.sha256);
 assert.deepEqual(l.seams,[b.receiver,[24,62],[49,51]]);
 assert.deepEqual(l.ranks,[25,26]);assert.equal(l.prime,1000003);
 assert.equal(l.checks.flat().length,25); assert.equal(l.coefficients.length,26);
 assert.deepEqual(l.kick,[...Array(25).fill(0),-5100000000000]);
 near(raw(l.local_real),4.051981308520);
 const cost=1+sum(l.coefficients.map(x=>Math.abs(raw(x))));
 assert.ok(cost<4.332&&raw(l.min_weight)>.00171);
 assert.ok(Math.sqrt(2*cost*raw(l.tolerance)/raw(l.min_weight))<raw(l.radius));
 assert.equal(m.denominator,64);
 const q=1/m.denominator,inv=2*cost*raw(l.tolerance)/(1-q)**27;
 assert.ok(6*inv<raw(m.miss)&&2*Math.sqrt(.072*inv)<raw(m.bill_error));
 assert.deepEqual([l.radius,l.tolerance,m.miss,m.bill_error],[7120000000,10000,800000,196000000]);
 const ref=m.readings[0];
 assert.deepEqual(ref.kick,l.kick); near(raw(ref.raw)*(1-q)/(1+q),raw(l.local_real));
 assert.equal(m.readings.length,3);
 for(const [j,a] of m.readings.entries()){
   assert.equal(a.kick.length,26);
   const loss=raw(l.weight_sum)-raw(a.raw)*(1-q)/(1+q)+sum(a.kick.map((x,i)=>raw(x)*raw(l.coefficients[i])));
   near(raw(a.loss),loss,2e-10); near(raw(a.loss),[0,12.351385504844,7.321716033772][j]);
 }
 assert.deepEqual(d.cases.map(a=>a.orientation),[1,-1]);
 for(const [s,c] of d.cases.entries()){
   const A=raw(c.occupancy);near(raw(c.even),1-2*Math.exp(-A)*(A+A*A/2));
   assert.equal(c.gate.length,26); c.gate.forEach((x,i)=>assert.ok(i<19?raw(x)>.9:raw(x)<-.9));
   assert.deepEqual(c.rows.map(r=>r.age),[0,1,2,13,37]);
   for(const r of c.rows){
     assert.equal(r.mean.length,4);
     r.mean.forEach((x,i)=>near(raw(x),raw(r.predicted[i]),2e-9));
     near(raw(r.mean[3]),raw(r.mean[1]+r.mean[2]-r.mean[0]));
     r.mixed.forEach((x,i)=>{near(raw(x+r.mean[3]),raw(r.controlled[i]));assert.ok(r.age%2?Math.abs(raw(x))>.0007:x===0)});
   }
   near(raw(c.rows[3].mean[3]),[.079761218852,-.072386192253][s]);
   near(raw(c.rows[1].mixed[0]),[.004482998923,-.001567414391][s]);
 }
}

function checkMaterialSignal(free) {
  const d=free.materialSignal,u=d.unit,n=d.trials,b=free.twoReturns;
  for(const k of ['release','archive_sha256','manifest_sha256','clock_price','contacts','half','full'])assert.deepEqual(d[k],b[k]);
  assert.equal(d.calibration_sha256,free.inputs.twoReturns.sha256);
  assert.equal(d.prior_sha256,'bfd349c752d3537c39e58d84097068b6f7f5f3640077fd6fe1329e84486aac2a');
  assert.deepEqual([n,d.means,d.seed,u],[2**21,36,2026121604,1e10]);
  const err=Math.sqrt(2*Math.log(2*d.means/.01)/n);
  assert.equal(d.tolerance,Math.ceil(err*u));
  const sign=(q,local=false)=>{
    assert.ok(q.every(h=>Number.isSafeInteger(h)&&h>=0));
    const [a,b,c,e]=q;
    assert.equal(a+b+c+e,n);
    return (local?a-b+c-e:a-b-c+e)/n;
  };
  assert.equal(d.cases.length,4);
  d.cases.forEach((c,i)=>{
    assert.equal(c.sign,(-1)**i);
    assert.deepEqual(c.sender,d.contacts[i>>1]);
    assert.equal(c.rows.length,14);
    const prior=b.rows.filter(r=>r.sign===c.sign);
    c.rows.forEach((r,j)=>{
      assert.equal(r.age,prior[j].age);
      const [x,y,z]=r.response;
      assert.ok(Math.abs(x-prior[j].vacuum[i>>1])<=2&&Math.abs(z-prior[j].vacuum[1-(i>>1)])<=2);
      assert.ok(Math.abs((u+x+y+z)/4-r.entangled)<2);
      assert.ok(Math.abs((u+2*r.entangled)/3-r.mean)<2);
      assert.ok(Math.abs(Math.max(0,(x+z-Math.abs(r.bias))/2)-r.two)<2);
      assert.ok(r.floor>=r.two-1);
    });
    assert.equal(c.ordinary.length,2);
    assert.equal(c.confirmation.length,6);
    const [a,t]=c.ordinary;
    assert.equal(c.lower,Math.floor(u*(sign(a)+sign(t)-Math.abs(sign(t,true))-3*err)/2));
    const score=c.confirmation.reduce((v,q,j)=>v+(-1)**j*sign(q,j>=4),0)/6;
    assert.equal(c.six,Math.floor(u*(1+score-err)/2));
    assert.ok(c.lower>.9713*u&&c.six>.9827*u&&c.marked===c.missing&&Math.max(c.suppressed,c.marked)<2*u/3);
  });
  const v=d.cover;
  assert.deepEqual([v.shared,v.crossed,v.inactive,v.active,v.within,v.earliest.half,v.latest.half],[183,315,391,4571,4555,124,296989382]);
  assert.equal(d.envelope,9286797272);
  assert.deepEqual([v.weakest.lower,v.first.lower],[9152351765,9423417033]);
  assert.equal(v.detuning[1].corrected,v.detuning[0].raw);
  assert.ok(v.detuning[1].raw<.723*u);
  assert.deepEqual(d.ordinary.sites,[[1,3],[10,11],[25,66]]);
  assert.deepEqual(d.ordinary.rows.map(t=>t.age),[383,645,459]);
  for(const t of d.ordinary.rows){
    const [i,j,k]=t.positions;
    const G=d.ordinary.cost;
    assert.equal(t.sign,Math.sign(G[i][j]));
    assert.equal(t.age,Math.round(6*Math.PI*u/Math.abs(G[i][j])));
    for(const a of [t.reported,t.unread]){
      const [x,y,z]=a.response;
      assert.ok(Math.abs(a.two-(x+z-Math.max(...a.bias.map(Math.abs)))/2)<2);
      assert.ok(Math.abs(a.mean-(3*u+x+y+z)/6)<2);
      const den=a===t.reported?1:2;
      [i,j].forEach((e,q)=>{
        const delta=-t.age*G[e][k]/6/u;
        const turns=den*Math.round(delta/Math.PI/den);
        assert.equal(a.turns[q],turns||0);
        assert.ok(Math.abs(a.axis[q]/u-t.age*(G[e][e]+G[i][j])/12/u-(turns*Math.PI-delta)/2)<1e-8);
      });
    }
    assert.ok(t.reported.two>.8072*u&&t.reported.mean>t.unread.mean);
  }
}

function checkProtectedRoute(free) {
  const r=free.protectedRoute;
  for(const k of ['release','manifest_sha256','archive_sha256'])assert.equal(r[k],free.neutralIdentity[k]);
  assert.equal(r.prior_sha256,free.inputs.neutralIdentity.sha256);
  const S=Array.from({length:80},(_,i)=>i),g=S.map(()=>new Set());
  for(const [i,j] of [[12,16],[17,19],[45,65],...free.charged.reports.map(z=>z.slice(2,4))]){
    g[i].add(j);g[j].add(i);
  }
  const yes=(i,j)=>g[i].has(j);
  const number=s=>{const [x,y]=s.split('/').map(Number);return x/(y??1);};
  const M=S.map(i=>[...S.map(j=>i===j?g[i].size+Number(!i):-Number(yes(i,j))),...S.map(j=>Number(i===j))]);
  for(const k of S){
    const p=M[k][k];assert.ok(p>1e-6);
    for(let h=k;h<160;h++)M[k][h]/=p;
    for(const i of S)if(i!==k){
      const f=M[i][k];
      for(let h=k;h<160;h++)M[i][h]-=f*M[k][h];
    }
  }
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12);
  const price=(x)=>{
    const v=S.filter(j=>x[j]);
    return v.reduce((p,i)=>p+x[i]*v.reduce((q,j)=>q+x[j]*M[i][j+80],0),0)/18;
  };
  const act=(x,edges)=>{
    const q=x.slice(),seen=new Set;
    for(const [a,b] of edges){
      assert.ok(yes(a,b)&&!seen.has(a)&&!seen.has(b));
      seen.add(a);seen.add(b);[q[a],q[b]]=[q[b],q[a]];
    }
    return q;
  };
  assert.equal(r.unit,1e15);
  assert.deepEqual(r.active,[29,70]);
  assert.deepEqual(r.alias,[[13,15],[14,17],[29,31]]);
  assert.deepEqual(r.control,{edge:[32,70],split:[[3,6],[3,6]],write:0});
  const left=new Set([35,33,34,17,29,31,70,14,15]),size=[];
  while(left.size){
    const pile=[left.values().next().value];
    left.delete(pile[0]);
    for(const site of pile)for(const nx of g[site])if(left.delete(nx))pile.push(nx);
    size.push(pile.length);
  }
  assert.deepEqual(size.sort(),r.control.split[0]);
  near(number(r.alias_bill),5/18);
  assert.deepEqual(r.rows.map(z=>z.word),['LL','LU','UL','UU']);
  const field=([a,b],x)=>S.reduce((s,i)=>s+x[i]*(M[a][80+i]-M[b][80+i]),0);
  for(const [k,z] of r.rows.entries()){
    const x=S.map(i=>[14,15,29,31,33,35].includes(i)?1:0);
    x[k<2?32:70]=x[k%2?19:17]=-3;
    const y=act(x,[r.active]),p=[price(x),price(y)];
    p.forEach((w,i)=>near(w,number(z.prices[i])));
    assert.deepEqual(z.cuts,[32,17,70].map(i=>x[i]+2));
    assert.equal(z.write,x[70]-x[29]);
    if(k===0){
      const tied=act(y,r.alias);
      near(price(tied),price(x));assert.equal(tied[13],1);
      let sum=0,z0=x.slice();
      for(const [a,b] of [r.active,...r.alias]){
        const d=z0[b]-z0[a];sum+=d*(d+2*field([a,b],x))/18;z0=act(z0,[[a,b]]);
      }
      near(sum,number(r.alias_bill));
    }
    const q=x.slice();q[32]=-3;q[70]=0;
    near(z.mean/r.unit,(z.write+2*field(r.active,q))*z.write/18);
    near(z.occupation/r.unit,k<2?0:.030466157440429);
    assert.deepEqual(z.trials.map(t=>t.edge),[r.active,[13,15]]);
    for(const row of z.trials){
      const [i,j]=row.edge,d=x[j]-x[i];
      near(number(row.price),d*(d+2*field(row.edge,q))/18);
      assert.deepEqual(row.free,[.5,.5,1]);
      assert.deepEqual(row.marked,[.5,.5,.5]);
    }
    let veto=0,aliases=0,bare=1,two=1,guard=1;
    for(const [h,a] of [x,y].entries()){
      const edges=[];
      for(const i of S)for(const j of g[i])if(i<j&&a[i]!==a[j])edges.push([i,j]);
      let count=0;
      function step(j,path,used){
        for(let i=j;i<edges.length;i++){
          const [u,v]=edges[i];
          if(used.has(u)||used.has(v))continue;
          const more=path.concat([edges[i]]);
          step(i+1,more,new Set([...used,u,v]));
          if(!path.length&&u===29&&v===70)continue;
          count++;
          const out=act(a,more),b=price(out),d=Math.min(...p.map(t=>Math.abs(b-t)));
          bare=Math.min(bare,d);
          if(more.length<=2)two=Math.min(two,d);
          if(out[13])veto++;else guard=Math.min(guard,d);
          if(d<1e-12){aliases++;assert.equal(k,0);assert.equal(h,1);assert.equal(out[13],1);}
        }
      }
      step(0,[],new Set);
      assert.equal(count,z.counts[h]);
    }
    near(number(z.two),two);near(number(z.bare),bare);
    assert.equal(aliases,z.aliases);assert.equal(veto,z.veto);
    assert.ok(guard>.00022);near(guard,z.windows[0].floor/r.unit);
    assert.equal(z.windows.length,3);
    const work=list=>list.reduce((s,j)=>s+free.mobilePartner.lines[j-1]/r.unit,0);
    for(const [n,b] of z.windows.entries()){
      const out=act([x,y][b.start],b.route),d=price(out)-p[b.compare];
      assert.equal(out[13],0);near(d,number(b.change));
      assert.equal(b.before.length,n);assert.ok(b.floor>(k<2?0:6000000));
      near(Math.abs(d+work(b.after)-work(b.before)),b.floor/r.unit);
    }
  }
}

function checkBareReference(free) {
  const s=free.bareReference,x=free.stockPrice,c=s.capacity,a=s.alternative,p=s.parity;
  const near=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-8,a+' vs '+b);
  for(const k of ['release','manifest_sha256','archive_sha256','seed'])assert.equal(s[k],x[k]);
  assert.equal(s.prior_sha256,free.inputs.stockPrice.sha256);
  assert.deepEqual(s.sites,[34,35,73,53]);assert.deepEqual(s.edges,[[34,35],[34,73],[53,73]]);
  assert.equal(s.menu.chart,38);assert.equal(s.menu.issued,75);
  assert.deepEqual(s.menu.single_wins,[10,15]);assert.equal(s.menu.raw_wins,34);
  near(s.menu.corrected_max,.1844915379);
  const r=s.menu.trials;
  assert.deepEqual(r.map(v=>v[0]),[0,75,10,15,64]);
  const t=r[2][1];near(t,.6039558454);near(r[3][1],t);near(r[2][2],x.terminal.transition);
  near(r[1][1],r[0][1]);near(r[1][2],0);assert.ok(r[0][1]<.5&&r[4][1]>t);
  assert.equal(s.field.length,4);
  for(const [i,b] of s.field.entries()){
    assert.equal(b.word,['LL','LU','UL','UU'][i]);assert.equal(b.write,i<2?3:-3);
    assert.equal(b.missing,-b.write);near(b.work,.5+b.voltage*b.write/9);
  }
  near(c.margin,2*(t-c.read-c.miss)-1-c.tv);assert.ok(c.margin>.0479);
  near(c.split,c.radius+c.budget);near(c.split,.155);near(c.miss,.05);near(c.radius,.15);
  const gap=x.readings[0].restored_gap;
  near(c.remaining,gap-c.split);assert.ok(c.remaining>.022254);near(c.width_to_tie,2*gap);
  near(a.span,2*a.slope);near(a.remaining,gap-a.slope);assert.ok(a.remaining<0);
  assert.deepEqual(a.charge_rates,[[0,.3960441546,.6039558454],[.6039558454,.3960441546,0]]);
  assert.deepEqual(p.same,p.bare);
  const b=2*t*(1-t);
  for(const row of Object.values(p)){near(row[2],b);near(row[0]+row[1]+row[2],1)}
  near(p.same[1]-p.same[0],b);near(p.replaced[0],p.replaced[1]);near(p.inverted[1]-p.inverted[0],-b);
}

function checkChargeClock(free){
  const d=free.chargeClock,x=d.cross,a=d.cases[0],b=d.cases[4],raw=y=>y/d.unit;
  const near=(u,v,h=2e-11)=>assert.ok(Math.abs(u-v)<h,u+' vs '+v);
  const frac=t=>{const [u,v]=t.split('/').map(Number);return u/v;};
  for(const k of ['release','seed','manifest_sha256','archive_sha256','unit'])assert.deepEqual(d[k],free.phaseScale[k]);
  assert.equal(d.prior_sha256,free.inputs.phaseScale.sha256);
  assert.deepEqual([d.level,d.horizon,d.rate_unit],[1,4096,10000]);
  assert.deepEqual(d.ages,[0,1,13,100,200,300]);
  assert.deepEqual(d.columns,['all','marked','moved','moved_empty','changed','frozen']);
  assert.deepEqual(d.cases.map(t=>t.contact),[[9,37],[20,78],[39,37],[79,78],[9,37]]);
  assert.deepEqual(d.cases.map(t=>t.tips),[[6,11,78],[6,23,37],[36,38,78],[37,76,77],[6,11,20]]);
  near(frac(d.floor),.202918707442);
  const K=(s,t,r)=>1/(1+(Math.sin(t*r/2)/Math.sinh(s*r/2))**2);
  for(const [i,c] of d.cases.entries()){
    if(i<4)assert.equal(c.stationary[0],d.floor);else assert.ok(frac(c.stationary[0])>frac(d.floor));
    const D=frac(c.stationary[1])-frac(c.stationary[0]),g=D/6,Z=raw(c.vacuum);
    assert.ok(Z>.96&&Z<.965);near(g,raw(c.phase));near(2*D,raw(c.sharp[0]-c.sharp[1]));
    assert.equal(c.bands.length,12);assert.equal(c.samples.length,d.ages.length);
    for(const r of [1,2])near(raw(c.half[r-1]),2*Math.asinh(Math.sin(g*r/2))/r);
    for(const [j,m] of c.samples.entries()){
      const n=d.ages[j]; near(raw(m[3]),Z*(1-Math.cos(g*n))/4);
      assert.ok(m[2]>=m[3]&&m[3]>=0&&m[2]<=d.unit/2);
      if(n%2===0)assert.equal(m[0],m[4]);
      if(n===1)assert.ok(raw(m[4]-m[0])>.028);
      if(!n){assert.equal(m[0],0);near(raw(m[1]),raw(c.sharp[0])/4);}
    }
    for(const [j,y] of c.bands.entries()){
      assert.equal(y.stride,1+Math.floor(j/6));assert.equal(y.rate,[60,125,200,300,320,400][j%6]);
      const v=y.bills.map(raw);
      near(raw(y.predicted),K(y.rate/d.rate_unit,g,y.stride));
      near(raw(y.line),raw(y.predicted),5e-11);near(raw(y.line),1-4*v[3]/Z,4e-11);
      near(raw(y.total),4*(v[1]-v[0])/(D*Z),1e-10);
      const residual=raw(y.total-y.predicted-y.two);
      assert.ok(residual>=-4e-10&&residual<raw(y.tail)+4e-10&&raw(y.tail)<.0021);
      if(y.stride===2)assert.equal(y.bills[0],y.bills[4]);
    }
  }
  assert.equal(a.vacuum,b.vacuum);
  assert.deepEqual(x.probe,[78,20]);assert.equal(x.bands.length,12);
  const delta=raw(x.price),Z=raw(a.vacuum),u=6*raw(a.phase),v=6*raw(b.phase);
  near(delta,.054439021897);near(delta,raw(x.pilot[1]-x.pilot[0]));near(delta,v-u);
  for(const r of [1,2]){
    const s=raw(x.half[r-1]);assert.ok(.03<s&&s<.032);
    near(1-Z*(v*K(s,v/6,r)-u*K(s,u/6,r))/delta,.5,1e-9);
  }
  for(const [j,y] of x.bands.entries()){
    const l=a.bands[j],h=b.bands[j];
    assert.deepEqual([y.stride,y.rate],[l.stride,l.rate]);
    [0,1,5].forEach((k,i)=>near(raw(y.read[i]),4*raw(h.bills[k]-l.bills[k])/delta,1e-10));
    near(raw(y.read[1]),1,1e-9);assert.ok(raw(y.read[2])>0&&raw(y.read[2])<.038);
    near(raw(y.pole),1-Z*(v*raw(h.predicted)-u*raw(l.predicted))/delta);
    near(raw(y.correction),Z*(v*raw(h.two)-u*raw(l.two))/delta);
    near(raw(y.error),Z*Math.max(v*raw(h.tail),u*raw(l.tail))/delta+1e-8);
    assert.ok(raw(y.error)<.002218&&Math.abs(y.read[0]-y.pole+y.correction)<y.error);
    if(y.rate===300)assert.ok(raw(y.read[0])>.52);
    if(y.rate===320)assert.ok(raw(y.read[0])<.481);
  }
  near(raw(x.bands[0].read[0]),1.097763238097);near(raw(x.bands[5].read[0]),.355187737956);
  const direct=x.direct;
  assert.equal(direct.star,6);near(raw(direct.sharp[0]),1/18);
  assert.deepEqual(direct.gates.map(t=>t.age),[100,300]);
  for(const [i,row] of direct.gates.entries()){
    const j=d.ages.indexOf(row.age);
    near(raw(row.measured),4*raw(b.samples[j][0]-a.samples[j][0])/delta,1e-10);
    const wave=row.echo.map(([re,im],h)=>{
      const t=row.age+h-1,p=(Math.atan2(im,re)+t*raw(direct.sharp[0]-direct.sharp[1])/12)*9;
      assert.ok(Math.abs(p)<.04);
      return [Math.hypot(re,im)/d.unit,p];
    });
    const Hre=-3*(wave[2][1]-wave[0][1]),Him=27*Math.log(wave[2][0]/wave[0][0]);
    const C=D=>{
      const angle=wave[1][1]-row.age*D/6;
      return wave[1][0]**9*((D+Hre)*Math.cos(angle)-Him*Math.sin(angle));
    };
    near(raw(row.prediction),1-(C(v)-C(u))/delta,3e-9);
    near(raw(row.prediction),raw(row.measured),2e-9);
    near(raw(row.measured),[2.219630553642,-1.909944454872][i]);
  }
}

function checkLocalCurrent(free) {
  const r=free.localCurrent,c=r.compact,U=r.unit;
  const near=(a,b,t=2e-9)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b);
  const num=s=>{let [a,b=1]=s.split('/').map(Number);return a/b;};
  for (const k of ['manifest_sha256','archive_sha256','release'])assert.equal(r[k],free.materialSignal[k]);
  assert.equal(r.prior_sha256,free.inputs.materialSignal.sha256);
  assert.equal(c.manifest_sha256,'c13ed79a95c83f92dfc2f181ffbe23c0950550cdb9551cc4770e94538aed1cac');
  assert.equal(c.register,1189);
  assert.equal(U,1e10);
  assert.deepEqual(c.waits,[0,1,13,150,1024]);
  assert.deepEqual(r.charts.map(s=>s.hits),[[],[],[],[]]);
  assert.deepEqual(r.front.sources.map(s=>s.variation),['41/522','35/261','29/180']);
  for(const s of r.front.sources){
    assert.deepEqual(s.distance,s.arrived);
    assert.equal(s.distance.length,27);
    assert.ok(s.outside.every((v,i)=>v.slice(0,i+1).every(x=>x===0)&&v[i+1]>0));
  }
  assert.deepEqual(r.late.map(z=>z.first),[1,1,2,2,2,2]);
  assert.deepEqual(r.late.map(z=>z.share),[3996037114,3093280838,180629273,500437796,334554713,554113240]);
  assert.deepEqual(r.late.map(z=>z.outward),[190120944,300924899,-30354550,181597696,-93093348,314083461]);
  for(let k=0;k<6;k+=2)assert.equal(r.late[k].voltage,r.late[k+1].voltage);
  assert.equal(c.pulses.length,5);
  for(let k=0;k<5;k++){
    let [x,v,g,q,p]=Array.from({length:5},(_,i)=>+(i===k));
    for(const [i,ab] of c.pulses.entries()){
      const [a,b]=ab.map(num);
      if(i){v-=7*x/9;x+=v;}
      v-=a*q+b*p;q+=b*(x+g);p-=a*(x+g);
    }
    [x,v,g,q,p].forEach((t,i)=>near(t,num(c.transfer[i][k]),1e-12));
    c.inverse.forEach(([a,b],j)=>near(num(a)*q+num(b)*p,+(k===j),1e-12));
  }
  const T=c.trials,nu=Math.sqrt(7*29/36);
  assert.deepEqual([T.settings,T.attempts,T.total],[820,4194304,3439329280]);
  const err=Math.sqrt(Math.log(2*T.settings/.01)/2);
  let upper=0,lower=U,n=0;
  assert.equal(c.contacts.length,26);
  assert.equal(c.contacts.filter(z=>z.archived!==0).length,14);
  for(const [i,z] of c.contacts.entries()){
    const h=c.work[i],d=Math.sqrt(36*7*z.N*nu);
    assert.deepEqual(h.faces,z.faces);
    assert.ok([0,z.write].includes(z.archived));
    near(num(h.lower),1-2.115**2*num(h.ratio));
    assert.ok(num(h.lower)>.5);
    near(num(h.first[0]),num(h.ratio)*49/81);
    near(num(z.projection),z.X*z.X/(9*7*z.N));
    for(const s of z.patterns){
      n++;
      const a=z.X/d,b=s.other/d,y=-nu/3;
      const x0=11*b/18,y0=b*y,x1=x0-7*a/18,y1=y0+a*y;
      const A=x0*x0+y0*y0,B=x1*x1+y1*y1,imag=x0*y1-y0*x1;
      assert.deepEqual(s.bare,[b*b,(a+b)**2].map(x=>Math.round(U*x*Math.exp(-x))));
      for(const k of ['plain','corrected']){
        const [flag,one,mix,r0,r1]=s[k],angle=k==='plain'?-1/12:0;
        const f=angle-imag,Z=2*(1-Math.exp(-7*a*a/18)*Math.cos(angle));
        const M=A*Math.exp(-A)+B*Math.exp(-B);
        const cross=((x0*x1+y0*y1)*Math.cos(f)-imag*Math.sin(f))*Math.exp(-(A+B)/2);
        assert.equal(flag,Math.round(U*Z/8));
        assert.equal(one,Math.round(U*(M-2*cross)/Z));
        assert.equal(mix,Math.round(U*M/2));
        assert.ok(Math.abs(r0-r1)>.03372*U);
        assert.equal(s[k+'_counts'].length,5);
        for(const [a,b,m,l] of s[k+'_counts']){
          assert.ok(a>0 && a<=T.attempts && m>0 && m<=T.attempts);
          assert.ok(Math.abs(b/a-one/U)<err/Math.sqrt(a));
          assert.ok(Math.abs(l/m-mix/U)<err/Math.sqrt(m));
          if(k==='corrected')lower=Math.min(lower,Math.floor(U*(b/a-err/Math.sqrt(a))));
          upper=Math.max(upper,Math.floor(U*(l/m+err/Math.sqrt(m)))+1);
        }
      }
    }
  }
  assert.deepEqual([n,T.lower,T.upper],[41,lower,upper]);
  assert.ok(lower>.9181*U && upper<.02688*U);
  const p=free.pairedDelivery,s=p.single,F=([x,y])=>6*Math.atan2(2*y-1,2*x-1);
  assert.equal(p.prior_sha256,free.inputs.groupInertia.sha256);
  assert.equal(p.groups_sha256,free.inputs.passiveGroups.sha256);
  assert.equal(p.gap,free.groupInertia.gap);
  near(F(s.driven)-F(s.idle),num(p.gap));
  near(F(p.paired.positive_signs),num(p.gap));
  near(F(p.missed_pulse.driven)-F(s.idle),p.missed_pulse.gap);
  near(num(p.gap)-p.missed_pulse.gap,1/3);
  near(Math.hypot(...s.driven.map(x=>2*x-1)),p.visibility);
  assert.deepEqual(s.marked,[.5,.5]);
  assert.equal(p.comparisons,16);
}

function checkPassiveGroups(free) {
  const r=free.passiveGroups;
  for(const k of ['release','manifest_sha256','archive_sha256'])assert.equal(r[k],free.protectedRoute[k]);
  assert.equal(r.prior_sha256,free.inputs.protectedRoute.sha256);
  const S=Array.from({length:80},(_,i)=>i),g=S.map(()=>new Set());
  for(const [i,j] of [[12,16],[17,19],[45,65],...free.charged.reports.map(z=>z.slice(2,4))]){
    g[i].add(j);g[j].add(i);
  }
  const yes=(i,j)=>g[i].has(j);
  const number=s=>{const [x,y]=s.split('/').map(Number);return x/(y??1);};
  const M=S.map(i=>[...S.map(j=>i===j?g[i].size+Number(!i):-Number(yes(i,j))),...S.map(j=>Number(i===j))]);
  for(const k of S){
    const p=M[k][k];assert.ok(p>1e-6);
    for(let h=k;h<160;h++)M[k][h]/=p;
    for(const i of S)if(i!==k){
      const f=M[i][k];
      for(let h=k;h<160;h++)M[i][h]-=f*M[k][h];
    }
  }
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12);
  const price=(x)=>{
    const v=S.filter(j=>x[j]);
    return v.reduce((p,i)=>p+x[i]*v.reduce((q,j)=>q+x[j]*M[i][j+80],0),0)/18;
  };
  const act=(x,edges)=>{
    const q=x.slice(),seen=new Set;
    for(const [a,b] of edges){
      assert.ok(yes(a,b)&&!seen.has(a)&&!seen.has(b));
      seen.add(a);seen.add(b);[q[a],q[b]]=[q[b],q[a]];
    }
    return q;
  };
  assert.equal(r.unit,1e15);
  const components=q=>{
    const left=new Set(S.filter(i=>q[i])),sz=[];
    while(left.size){
      const a=[left.values().next().value];left.delete(a[0]);
      for(const i of a)for(const j of g[i])if(left.delete(j))a.push(j);
      sz.push(a.length);
    }
    return sz.sort((a,b)=>a-b);
  };
  assert.deepEqual(r.forms.map(z=>z.id),['LL','LU','UL','UU','ULT','UUT']);
  const costs=[],forms=[],slots=[];
  for(const [i,z] of r.forms.entries()){
    const q=S.map(j=>[33,35,14,15,29,31].includes(j)?1:0);
    q[i<2?32:70]=-3;q[i%2?19:17]=-3;
    if(i>=4)[q[29],q[70]]=[q[70],q[29]];
    const W=price(q);
    near(W,number(z.price));
    assert.deepEqual(z.cuts,[32,17,i<4?70:29].map(j=>2+q[j]));
    assert.deepEqual(z.bridge,i%2?[-3,-9]:[3,9]);
    const src=free.protectedRoute.rows[i<4?i:i-2];
    near(z.occupation/r.unit,i<4?src.occupation/r.unit:.165871301620115);
    near(W+z.radiation/r.unit,number(r.forms[0].price)+(i%2)*.5+(i>=2?.345401815679177:0)+(i>=4?src.mean/r.unit:0));
    const edges=[];
    for(const u of S)for(const v of g[u])if(u<v&&q[u]!==q[v])edges.push([u,v]);
    const fees=[];
    function recurse(k,path,used){
      const t=act(q,path);fees.push([price(t)-W,t]);
      for(let a=k;a<edges.length;a++){
        const [u,v]=edges[a];
        if(!used.has(u)&&!used.has(v))recurse(a+1,path.concat([edges[a]]),new Set([...used,u,v]));
      }
    }
    recurse(0,[],new Set());
    assert.equal(z.choices,fees.length);
    near(number(z.alone),Math.min(...fees.slice(1).map(z=>Math.abs(z[0]))));
    costs.push(fees);forms.push(q);
    slots.push(S.map(i=>Number([32,70,17,19,33,35,14,15,29,31].includes(i))));
  }
  const checkQuote=(pair,routes,parts)=>{
    let x=0;
    for(const [h,j] of pair.entries()){
      x+=price(act(forms[j],routes[h]))-price(forms[j]);
      if(parts)assert.deepEqual(components(act(slots[j],routes[h])),parts[h]);
    }
    return x;
  };
  const lookup=q=>forms.findIndex(y=>y.every((a,h)=>a===q[h]));
  assert.equal(r.rows.length,18);
  assert.equal(new Set(r.rows.map(z=>z.pair.join())).size,18);
  for(const z of r.rows){
    const [i,j]=z.pair;
    assert.ok(i>=0&&i<=j&&i<4&&j<6);
    let least=1;
    const pairs=[];
    for(const a of costs[i])for(const b of costs[j]){
      const gap=Math.abs(a[0]+b[0]);
      if(gap<1e-12)pairs.push([lookup(a[1]),lookup(b[1])]);else if(gap<least)least=gap;
    }
    assert.ok(pairs.every(v=>v.every(h=>h>=0)));
    assert.deepEqual(pairs.sort(),z.after.slice().sort());
    near(number(z.change),checkQuote(z.pair,z.routes,z.parts));
    near(Math.abs(number(z.change)),least);
    assert.ok(least>3.78e-7);
    assert.ok(z.lower.length===2&&z.lower.every(d=>d>3500));
  }
  const lines=free.mobilePartner.lines;
  const work=list=>list.reduce((v,i)=>v+lines[i-1]/r.unit,0);
  assert.equal(r.witness.length,4);
  for(const [i,z] of r.witness.entries()){
    const rows=r.rows.filter(y=>(y.pair[1]>=4)===(i>=2)),h=i%2;
    assert.equal(z.input.length,h+1);
    assert.equal(z.floor,Math.min(...rows.map(y=>y.lower[h])));
    assert.equal(z.floor,rows.find(y=>y.pair.join()===z.pair.join()).lower[h]);
    near(number(z.change),checkQuote(z.pair,z.routes));
    assert.ok(Math.abs(Math.abs(number(z.change)+work(z.output)-work(z.input))-z.floor/r.unit)<5e-14);
  }
  assert.deepEqual(r.control.edge,[32,70]);assert.equal(r.control.write,0);
  assert.deepEqual(r.control.partners,[[35,17,32],[35,70,17]]);
  for(const [i,v] of r.control.partners.entries()){
    const taken=[...r.control.pairs.flat(),...v];
    assert.equal(new Set(taken).size,9);
    for(const [j,w] of v.entries())assert.deepEqual(components(S.map(a=>Number(a===w||r.control.pairs[j].includes(a)))),[3]);
    assert.deepEqual(components(S.map(a=>Number(taken.includes(a)))),i?[3,6]:[9]);
  }
  assert.deepEqual(r.control.split,[[3,6],[3,6]]);
}

function checkGroupInertia(free) {
  const s=free.groupInertia,r=s.cases,z=s.rigid,h=s.shell;
  const near=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-8,a+' vs '+b);
  for(const k of ['release','manifest_sha256','archive_sha256','seed'])assert.equal(s[k],free.bareReference[k]);
  assert.equal(s.prior_sha256,free.inputs.bareReference.sha256);
  assert.deepEqual(s.start,[32,33,35,17,14,15,70,29,31]);
  assert.equal(s.slots.length,27);assert.equal(s.slots[0],0);assert.equal(s.hold,1020);
  assert.ok(s.gain<1.091&&s.held_gain<4.922&&s.visibility>.63058&&s.phase_cap<.252);
  assert.equal(s.gap,'699397126873922051/27493152364162424562');
  const [a,b]=s.gap.split('/').map(Number);
  assert.deepEqual(r.map(x=>x.changed),[6,12,12,17,0,0]);
  assert.deepEqual(r.map(x=>x.companion),[19,19,19,19,19,15]);
  assert.deepEqual(r[4].to,r[5].to);assert.deepEqual(r[5].moves,[...r[4].moves,[19,17],[17,14],[14,15]]);
  near(s.least_line,.0689849951);
  for(const [i,x] of r.entries()){
    assert.deepEqual(x.blocks.map(y=>y.traded),[false,true]);
    if(i<4)assert.deepEqual(x.to.slice(3,6),[14,15,13]);
    for(const y of x.blocks){
      assert.deepEqual(y.weak,[x.to[0],x.to[3],x.to[y.traded?7:6]]);
      assert.deepEqual(y.rows.map(w=>w.word),['LL','LU','UL','UU']);
      for(const w of y.rows){
        near(w.work,w.radiation+w.stationary);assert.ok(Number.isFinite(w.held));
        if(i<2&&!y.traded&&w.word[0]==='U'){assert.equal(w.trace.length,27);near(w.trace[0],w.work)}
      }
      for(const j of [0,2]){
        const n=y.rows[j],p=y.rows[j+1];
        if(i<4)near(n.work-p.work,a/b);
        if(i<3)assert.ok(p.stationary-n.stationary>=s.least_line-1e-8);
        if(i===4)assert.ok(n.work<p.work&&n.stationary<p.stationary);
        if(i===5)assert.ok(n.work>p.work&&n.stationary>p.stationary);
      }
    }
  }
  near(h.error,.001);
  for(const i of [0,1]){
    const [x,y]=r[i].blocks[0].rows.slice(2),e=(2*i-1)*h.error;
    const p=y.work-e,d=x.work+e-p,v=i?h.high:h.low;
    near(v[0],d+d*d/(2*p));near(v[1],d/p);
  }
  assert.ok(h.low[0]>h.high[0]&&h.low[1]>h.high[1]);
  assert.deepEqual([z.embeddings,z.moved,z.near,z.fixed_negative,z.following_positive],[24,20,4,79,60]);
  assert.equal(z.choices.length,20);assert.deepEqual(z.choices[0],[r[4].to,[15]]);
  assert.equal(z.choices.filter(x=>x[1].length===1).length,15);
  near(z.cut_min,.1182605905);near(z.following_min,.2572171206);
  near(r[4].blocks[0].rows[0].work,.7135321048);near(r[4].blocks[0].rows[1].work,1.1538521415);
  near(r[5].blocks[0].rows[1].work,.4464116018);
}

function checkIntrinsicWork(free){
  const d=free.intrinsicWork,c=free.chargeClock,raw=x=>x/d.unit;
  const near=(a,b,t=2e-11)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b);
  const f=x=>{const [n,m]=x.split('/').map(Number);return n/m;};
  for(const k of ['release','manifest_sha256','archive_sha256','level','unit','seed','floor'])assert.deepEqual(d[k],c[k]);
  assert.equal(d.prior_sha256,free.inputs.chargeClock.sha256);
  assert.deepEqual([d.degree,d.lines,d.last_residual_times_1e50,d.horizon],[53,26,275,4096]);
  assert.match(d.exact_sha256,/^[0-9a-f]{64}$/);assert.match(d.annihilator_sha256,/^[0-9a-f]{64}$/);
  assert.equal(d.initial_bills.length,d.degree+1);
  for(const row of d.initial_bills){assert.equal(row.length,7);row.forEach(b=>assert.ok(Number.isSafeInteger(b)&&Math.abs(raw(b))<1));}
  assert.equal(d.initial_bills[0][0],0);near(raw(d.initial_bills[1][0]),11/180);
  near(f(d.prompt_field)/3,f(d.prompt));near(f(d.prompt),raw(c.cases[0].sharp[0]));
  near(f(d.gap),f(d.prompt)-(1-f(d.rows[0].static))/2);
  near(f(d.gap),f(c.cases[0].stationary[1])-f(c.floor));
  near(f(d.gap)/6,raw(d.slope));near(raw(d.observed_steady),f(d.rows[0].static),4e-9);
  assert.deepEqual(d.ages,[54,100,300]);assert.deepEqual(d.decays,['99/100','97/100','121/125','3/5','2/5']);
  assert.deepEqual(d.rows.map(x=>x.contact),[[9,37],[6,7],[6,20],[11,8],[11,10],[78,20],[78,79]]);
  assert.deepEqual(d.rows.map(x=>x.sign_change),[0,33,14,35,16,16,38]);
  assert.deepEqual(d.band,[6000000000,40000000000]);
  const s=raw(d.slope),D=x=>Math.cos(2*x)**128*(1-(Math.sin(250*x)/(500*Math.sin(x/2)))**2);
  assert.ok(s>.006&&s<.04&&D(s)>.35);
  near(raw(d.control_score),D(s)*(1-f(d.rows[0].static))*.01,2e-9);
  near(raw(d.ordinary_score),0,1e-9);
  assert.equal(d.weight_limit,115000);assert.equal(d.cost_error,10000);
  assert.ok((4*raw(d.cost_error+.5)+(127/162)**128)/.35<raw(d.weight_limit));
  for(const [i,r] of d.rows.entries()){
    const stat=f(r.static);
    near(stat,[.664940595874,.035416013704,.140422651247,.025846389850,.133374349324,-.163317065690,-.022045148296][i]);
    assert.equal(r.predicted.length,5);assert.equal(r.observed.length,5);assert.equal(r.control.length,5);
    r.observed.forEach((x,j)=>near(raw(x),raw(r.predicted[j]),6e-10));
    assert.equal(r.held_bills.length,3);assert.equal(r.forecast_bills.length,3);
    r.held_bills.forEach((x,j)=>near(raw(x),raw(r.forecast_bills[j]),6e-10));
    if(!i){assert.equal(r.half_continue,0);continue;}
    near(-Math.log(raw(r.half_continue)),[0,.431296,.963807,.392770,.889071,.883588,.335253][i],.00000052);
    r.predicted.forEach((x,j)=>assert.equal(raw(x)>.5,f(d.decays[j])>raw(r.half_continue)));
    assert.ok(raw(r.observed[2])>.99&&raw(r.observed[1]-r.control[1])>.008);
  }
  near(-f(d.rows[5].static)/3,raw(c.cross.price));
  near(raw(d.rows[5].observed[1]),.999101701267,6e-10);near(raw(d.rows[6].observed[1]),.993039870438,6e-10);
}

function checkTerminalLine(free){
  const d=free.terminalLine,c=d.certificate,p=free.localCurrent.compact,u=d.unit;
  assert.equal(d.release,free.localCurrent.release);
  assert.equal(d.manifest_sha256,p.manifest_sha256);
  assert.equal(d.archive_sha256,p.prior_sha256);
  assert.equal(d.prior_sha256,free.inputs.localCurrent.sha256);
  assert.deepEqual(d.waits,p.waits);
  assert.deepEqual([d.family,d.seed,u,c.low,c.columns,c.stride],[903,2026121804,1e10,40,192,5]);
  assert.deepEqual([c.high,c.complement,c.leak,c.target],['7/25','9/25','41/10000','530331/1000000']);
  assert.deepEqual(c.weights,[87284,84445,94260,97037,92400,89148,92400,97037,94260,84445,87284]);
  const frac=s=>{const [x,y]=s.split('/');return Number(x)/Number(y);};
  assert.ok(frac(c.tail)<1e-19 && frac(c.row_bound)<.35809);
  assert.equal(c.pairs.length,10);
  const w=c.weights.map(x=>x/1e6);
  let residual=.28**2-.736*.28*Math.max(...w);
  c.pairs.forEach((s,j)=>{assert.ok(frac(s)>0);for(let i=j+1;i<w.length;i++)residual-=2*w[i]*w[i-j-1]*frac(s);});
  assert.ok(residual>.00075 && residual<.00076);
  const factor=Math.log(2*d.family/.01);
  const verify=(z,tries)=>{
    const {attempts,flags,hits}=z;
    assert.equal(attempts,tries);
    assert.ok(flags<=tries&&hits>=0&&hits<=flags);
    assert.equal(z.scores.length,11);
    assert.ok(Math.abs(z.scores.reduce((s,x,j)=>s+x*w[j],0)-z.score)<1);
    const raw=.736*hits/flags,err=.736*Math.sqrt(factor/(2*flags))+.0001;
    assert.ok(Math.abs(raw-z.score/u)<err);
    assert.ok(Math.abs(z.floor-u*(raw-err))<1.00001);
    assert.equal(z.upper,Math.ceil(u*Math.min(1,(raw+err+.0041)/.53033)));
    assert.equal(z.one,Math.floor(u*Math.max(0,...[.002,.004,.008,.012,.02,.03,.04,.05,.06,.08].map(t=>(raw-err-.36-t)/(.530331-.36-t+.0041**2/t)))));
  };
  verify(d.two,2**18);
  assert.ok(d.two.upper<.61*u);
  assert.equal(d.contacts.length,p.contacts.length);
  let count=0;
  for(const [i,r] of d.contacts.entries()){
    const original=p.contacts[i];
    for(const k of ['owners','faces','archived'])assert.deepEqual(r[k],original[k]);
    for(const [j,s] of r.patterns.entries()){
      const prior=original.patterns[j];count++;
      assert.deepEqual(s.bits,prior.bits);assert.equal(s.other,prior.other);
      assert.equal(s.ages.length,5);
      for(const row of s.ages){
        for(const k of ['zero','centre','plain','marked'])verify(row[k],2**(['zero','centre'].includes(k)?31:24));
        assert.ok(row.zero.one>.9103*u && row.zero.one<=prior.corrected[1]);
        assert.ok(row.centre.one>.9874*u && row.centre.one<=s.displaced_one);
        assert.ok(row.plain.one>.5934*u && row.marked.upper<.685*u);
      }
      for(const [n,a,h,m,e] of s.sine){
        assert.equal(n,2**28);assert.equal(e,Math.ceil(u*(Math.sqrt(2*factor/a)+.001)));
        assert.ok(Math.abs((2*h/a-1)*u-m)<=e);
      }
      const [a,b]=s.sine;
      assert.equal(s.change,Math.floor(u*Math.abs(2*a[2]/a[1]-2*b[2]/b[1]))-a[4]-b[4]);
      assert.ok(s.change>.01762*u);
    }
  }
  assert.equal(count,41);
  const threshold=free.recoilAccount.layouts[1].extra_upper;
  assert.ok(threshold.after_error>.006084&&threshold.after_error<.006086);
}

function checkFreeGroups(free) {
  const r=free.freeGroups;
  for(const k of ['release','manifest_sha256','archive_sha256'])assert.equal(r[k],free.passiveGroups[k]);
  assert.equal(r.prior_sha256,free.inputs.passiveGroups.sha256);
  const S=Array.from({length:80},(_,i)=>i),g=S.map(()=>new Set());
  for(const [i,j] of [[12,16],[17,19],[45,65],...free.charged.reports.map(z=>z.slice(2,4))]){
    g[i].add(j);g[j].add(i);
  }
  const yes=(i,j)=>g[i].has(j);
  const number=s=>{const [x,y]=s.split('/').map(Number);return x/(y??1);};
  const M=S.map(i=>[...S.map(j=>i===j?g[i].size+Number(!i):-Number(yes(i,j))),...S.map(j=>Number(i===j))]);
  for(const k of S){
    const p=M[k][k];assert.ok(p>1e-6);
    for(let h=k;h<160;h++)M[k][h]/=p;
    for(const i of S)if(i!==k){
      const f=M[i][k];
      for(let h=k;h<160;h++)M[i][h]-=f*M[k][h];
    }
  }
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12);
  const price=(x)=>{
    const v=S.filter(j=>x[j]);
    return v.reduce((p,i)=>p+x[i]*v.reduce((q,j)=>q+x[j]*M[i][j+80],0),0)/18;
  };
  const act=(x,edges)=>{
    const q=x.slice(),seen=new Set;
    for(const [a,b] of edges){
      assert.ok(yes(a,b)&&!seen.has(a)&&!seen.has(b));
      seen.add(a);seen.add(b);[q[a],q[b]]=[q[b],q[a]];
    }
    return q;
  };
  assert.deepEqual(r.birth,[[44,48],[40,56]]);
  assert.deepEqual(r.pairs,[[46,47],[41,43],[51,52]]);
  assert.deepEqual(r.source,{selector:'2/135',orders:2,collars:4,words:4,per_word:'1/270',settings:4});
  assert.deepEqual(r.coverage,{columns:49,quiet:47,strict:2,touch_colour:33,swap_columns:49,colour_given_six_singles:'729/15625'});
  const tips=r.pairs.flat(),all=[...tips,...r.birth.flat()];
  const components=q=>{
    const left=new Set(S.filter(i=>q[i])),sz=[];
    while(left.size){
      const a=[left.values().next().value];left.delete(a[0]);
      for(const i of a)for(const j of g[i])if(left.delete(j))a.push(j);
      sz.push(a.length);
    }
    return sz.sort((a,b)=>a-b);
  };
  const comp=L=>components(S.map(i=>Number(L.includes(i))));
  const slots=(pairs,W)=>pairs.map(a=>W.filter(i=>!pairs.flat().includes(i)&&comp([...a,i]).join()==='3'));
  const choices=(pairs,W)=>{
    const [A,B,C]=slots(pairs,W),ans=[];
    for(const a of A)for(const b of B)for(const c of C)if(comp([...pairs.flat(),a,b,c]).join()==='9')ans.push([a,b,c]);
    return ans;
  };
  assert.deepEqual(r.candidate_slots,slots(r.pairs,S));
  assert.deepEqual(r.answers,choices(r.pairs,S));
  assert.deepEqual(r.answers,[[44,40,48]]);
  assert.deepEqual(r.aliases,[[],[10,13]].map(e=>choices([[33,35],[14,15],[29,31]],[32,17,70,19,...e])));
  assert.deepEqual(r.aliases.map(a=>a.length),[1,6]);
  for(const i of r.birth.flat())assert.ok([...g[i]].every(j=>all.includes(j)));
  for(const a of tips)for(const b of g[a])if(tips.includes(b))assert.ok(r.pairs.some(v=>v.includes(a)&&v.includes(b)));
  const charge=([a,b])=>S.map(i=>tips.includes(i)?1:(i===(a?48:44)||i===(b?56:40))?-3:0);
  const V=(i,j)=>M[i][j+80];
  const q0=charge([0,0]);
  for(const [u,[a,b]] of r.birth.entries()){
    near(number(r.electric[u]),S.reduce((s,i)=>s+(V(a,i)-V(b,i))*q0[i],0));
    for(const [v,[c,d]] of r.birth.entries())near(number(r.projector[u][v]),V(a,c)-V(b,c)-V(a,d)+V(b,d));
  }
  assert.equal(r.rows.length,4);
  for(const [i,z] of r.rows.entries()){
    assert.deepEqual(z.bits,[i>>1,i%2]);
    const q=charge(z.bits),W=price(q);
    assert.deepEqual(z.cuts,[44,40,48].map(u=>q[u]+2));
    near(W,number(z.price));
    near(price(act(q,z.edges))-W,number(z.change));
    assert.deepEqual(components(act(S.map(j=>Number(all.includes(j))),z.edges)),z.parts);
    const edges=[];
    for(const u of S)for(const v of g[u])if(u<v&&q[u]!==q[v])edges.push([u,v]);
    let count=0,best=Infinity;
    function walk(i,path,used){
      count++;
      if(path.length)best=Math.min(best,Math.abs(price(act(q,path))-W));
      for(let k=i;k<edges.length;k++){
        const [u,v]=edges[k];
        if(!used.has(u)&&!used.has(v))walk(k+1,[...path,edges[k]],new Set([...used,u,v]));
      }
    }
    walk(0,[],new Set);
    assert.equal(z.options,count);near(Math.abs(number(z.change)),best);assert.ok(best>5.853e-5);
  }
  assert.deepEqual(r.rows[1].parts,[1,1,8]);
  const w=number(r.projector[0][1])/6;
  assert.deepEqual(r.bound,{window:Math.ceil(2*Math.PI/w),minimum:1.70,per_mean_error:.02,marked:0});
  const L=[0,1].map(i=>(1-number(r.projector[i][i]))/4);
  const mix=2*Math.sqrt(L[0]*L[1]);
  assert.ok((Math.exp(-2*L[0])+Math.exp(-2*L[1]))*Math.cos((mix+w/2)/2)>r.bound.minimum);
  assert.deepEqual(r.signals.map(z=>z.count),[0,1,131,262,394]);
  for(const z of [...r.signals,r.shifted]){
    assert.ok(Math.abs(z.phase+w*z.count)<mix);
    assert.equal(z.means.length,4);assert.equal(z.visibility.length,2);
    const a=[0,1].map(i=>Math.hypot(...z.means.slice(i*2,i*2+2)));
    for(const i of [0,1]){
      near(a[i],z.visibility[i]*Math.abs(Math.sin(z.phase/2)));
      assert.ok(z.visibility[i]>=Math.exp(-2*L[i])&&z.visibility[i]<=1);
    }
    near(a[0]+a[1],z.score);
  }
  near(r.signals[2].score,r.shifted.score);
  assert.equal(r.shifted.count,131);
  assert.ok(Math.abs(r.shifted.means[2]-r.signals[2].means[2])>.02);
  near(r.signals[1].score,0);
  assert.ok(r.signals[2].score>1.955&&r.signals[3].score<.013&&r.signals[4].score>1.951);
  assert.deepEqual(r.split,{edge:[17,19],components:comp([44,48,40,46,47,51,52,17,19,14,29]),score:0});
}

function checkRecoilAccount(free) {
  const s=free.recoilAccount;
  const near=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-8,a+' vs '+b);
  const frac=x=>{const [a,b]=x.split('/').map(Number);return a/b};
  const signal=([a,b])=>[2*a-1,2*b-1];
  for(const k of ['release','manifest_sha256','archive_sha256','seed'])assert.equal(s[k],free.groupInertia[k]);
  assert.equal(s.prior_sha256,free.inputs.groupInertia.sha256);
  assert.equal(s.precision,.00004);
  assert.deepEqual(s.layouts.map(c=>c.station),[19,56]);
  for(const [i,c] of s.layouts.entries()){
    const r=c.holders;
    assert.deepEqual(r,i?[44,46,47,40,41,43,48,51,52]:free.groupInertia.start);
    assert.equal(c.helper.at(-1),10);assert.equal(c.helper[0],c.station);
    assert.equal(c.paths.length,i?10:8);assert.equal(c.face,i?13:0);
    const weights=c.paths.map(p=>frac(p.weight));
    near(weights.reduce((a,b)=>a+b,0),1);
    let length=0;
    for(const [j,v] of c.paths.entries()){
      assert.ok(weights[j]>0);
      assert.equal(v.path[0],r[3]);assert.ok(!r.includes(v.path.at(-1)));
      length+=weights[j]*(v.path.length-1);
    }
    near(length,frac(c.length));near(frac(c.resistance),i?552/1169:837/1583);
    assert.deepEqual(c.records.map(x=>x.first),['L','U']);
    const gaps=c.records.map(x=>frac(x.gap));
    near(c.mean,(gaps[0]+gaps[1])/2);near(c.mean,i ? .2418021101 : .1813013266);
    near(c.margin,c.mean-1/6);near(c.critical,2*Math.min(...gaps));near(c.two_upper,c.mean-1/3);
    for(const rec of c.records){
      near(frac(rec.neutral)-frac(rec.positive),frac(rec.gap));
      near(rec.margin,frac(rec.gap)-1/6);
      assert.equal(rec.banks.length,3);
      for(const [k,b] of rec.banks.entries()){
        const [u,v]=signal(b.idle);
        let gap=-frac(c.resistance)/2,err=0;
        assert.equal(b.driven.length,c.paths.length);
        for(const [j,z] of b.driven.entries()){
          const [a,d]=signal(z),p=c.paths[j].path;
          const theta=Math.atan2(d*u-a*v,a*u+d*v);
          assert.ok(Math.hypot(a,d)>.52&&Math.abs(theta)<.45);
          const occupied=k!==2&&p.at(-1)===c.station;
          const x=occupied?3*theta-(p[1]===c.station ? .5 : 0):6*theta-(p.length-1)/2;
          gap-=weights[j]*x;
          err+=weights[j]*(occupied?3:6)*(Math.asin(s.precision/Math.hypot(u,v))+Math.asin(s.precision/Math.hypot(a,d)));
        }
        near(gap,b.gap);near(b.gap,frac(rec.gap));near(err,b.error);assert.ok(b.error<.000616);
      }
      assert.notDeepEqual(rec.banks[0].driven[0],rec.banks[1].driven[0]);
    }
  }
}

function checkPhaseResponse(free){
  const d=free.phaseResponse,c=free.intrinsicWork,r=x=>x/d.unit,f=x=>{const [n,m]=x.split('/').map(Number);return n/m;};
  for(const k of ['release','manifest_sha256','archive_sha256','level','unit','seed','floor'])assert.deepEqual(d[k],c[k]);
  assert.equal(d.prior_sha256,free.inputs.intrinsicWork.sha256);
  const near=(a,b,t=6e-10)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b);
  assert.deepEqual(d.contact,[9,37]);assert.deepEqual(d.receiver,[52,56]);
  assert.deepEqual([d.prices.length,d.powers.length,d.pairs,d.switched],[26,26,351,262]);
  const p=d.powers.map(r),E=d.prices.map(r),W=f(d.floor);
  near(p.reduce((s,v,j)=>s+v*E[j],0),f(c.prompt)-f(c.gap));
  const pairs=[];
  for(let i=0;i<E.length;i++){
    assert.ok(p[i]>0&&E[i]>2&&E[i]<5.2);
    for(let j=0;j<i;j++){assert.ok(E[i]>E[j]);pairs.push([E[i]-E[j],j+1,i+1]);}
  }
  pairs.sort((a,b)=>a[0]-b[0]);
  const z=pairs.findIndex(a=>a[0]>W);
  assert.equal(pairs.length-z,d.switched);
  assert.deepEqual(d.held,pairs.slice(z-1,z+1).map(a=>a.slice(1)));
  d.detuning.forEach((x,i)=>near(r(x),pairs[z-1+i][0]));
  assert.deepEqual(d.rows.map(t=>t.age),[0,1,13,100]);
  for(const t of d.rows){
    const n=t.age,u=E.map(x=>n*Math.asin(x/6)),C=p.map((y,i)=>2*y*(1-Math.cos(u[i])));
    const gamma=-n*f(c.gap)/6-p.reduce((a,v,i)=>a+v*Math.sin(u[i]),0),A=Math.exp(-C.reduce((a,b)=>a+b)/2);
    const b=[A*Math.cos(gamma),A*Math.sin(gamma)];
    assert.equal(t.one.length,27);assert.ok(t.cross_error>=0&&r(t.cross_error)<1e-9);
    t.one.forEach((a,i)=>b.forEach((x,j)=>near(r(a[j]),x*(i?1-C[i-1]:1))));
    d.held.forEach(([i,j],k)=>{
      const base=b.map(x=>x*(1-C[i-1])*(1-C[j-1]));
      for(const name of ['native','prediction','bare'])base.forEach((x,l)=>near(r(t[name][k][l]),x));
      const a=k?[-base[1],base[0]]:base;
      a.forEach((x,l)=>near(r(t.switch[k][l]),x));
    });
    const delta=C.map(x=>x*x/2/(1-x)**2);
    near(r(t.same_error),Math.max(...delta));near(r(t.same_error),delta[t.same_line-1]);
    assert.deepEqual(t.flight,(n%4===0?t.native:t.reader));
    assert.ok(Math.abs(r(t.reader[1][0]-t.native[1][0]))>.29);
  }
  assert.ok(r(d.pilot_error)<1e-9&&r(d.missed_shear)>.00009);
  const v=(13/14)**26/196,prob=2*d.switched*v*(24/15+2*(1-392/3375))/26;
  near(r(d.weight),v);
  assert.deepEqual([d.attempts,d.draw,d.orders,d.command_variance],[4194304,2026121723,378,'1/13']);
  assert.equal(d.limit,Math.ceil(-Math.expm1(Math.log(.01)/d.attempts)*d.unit/v));
  assert.equal(d.average,Math.floor((1-26*Math.log(100)/d.attempts)*d.unit));
  const errors={registered:[0,0],relative:[d.switched*v/2,prob/2],common:[0,prob],marker:[.5,0]};
  for(const [k,a] of Object.entries(errors))a.forEach((x,j)=>{
    near(r(d.fails[k][j]),x); near(d.counts[k][j]/d.attempts,x,.0015);
    if(x===0)assert.equal(d.counts[k][j],0);
  });
}

function checkWholeOpening(free) {
  const d=free.wholeOpening,u=d.unit,N=d.attempts,c=d.certificate;
  for(const k of ['release','manifest_sha256','archive_sha256'])assert.equal(d[k],free.terminalLine[k]);
  assert.equal(d.prior_sha256,free.inputs.terminalLine.sha256);
  assert.deepEqual([u,N,d.banks,d.seed,d.contacts.length],[1e10,2**27,1394,2026121904,26]);
  assert.deepEqual(d.waits,[0,1,2,3,4,5,6,13,150,1024]);
  assert.deepEqual(c.weights,free.terminalLine.certificate.weights);
  assert.deepEqual([c.stride,c.comp,c.leak,c.high,c.cross.length],[5,'9/25','14439925747/50000000000000','28487564854329/200000000000000',10]);
  const frac=s=>{const [x,y]=s.split('/');return Number(x)/Number(y);};
  assert.ok(frac(c.tail)<1e-19&&frac(c.row)<.35479);
  const lim=-Math.expm1(Math.log(.005/41)/N),nu=Math.sqrt(203)/6,theta=-Math.acos(11/18);
  const err=Math.sqrt(Math.log(2*d.banks/.005)/(2*N))+.00001;
  assert.equal(d.limit,Math.ceil(u*lim));
  const near=(stored,value)=>assert.ok(Number.isInteger(stored)&&Math.abs(stored-u*value)<2);
  let total=0,passed=0,pairs=0;
  for (const [i,r] of d.contacts.entries()) {
    const o=free.localCurrent.compact.contacts[i];
    for (const k of ['owners','faces','archived'])assert.deepEqual(r[k],o[k]);
    assert.equal(r.patterns.length,o.patterns.length);
    const scale=Math.sqrt(36*7*o.N*nu),a=o.X/scale,pi2=Math.exp(-a*a)*a**4/2;
    assert.equal(r.through_two,Math.floor(u*(1-2*lim/pi2)**2));
    for(const [j,p] of r.patterns.entries()){
      const b=p.other/scale;
      for(const k of ['bits','other'])assert.deepEqual(p[k],o.patterns[j][k]);
      assert.deepEqual(p.records.map(z=>z.age),d.waits);
      const radii=[];
      for(const rec of p.records){
        const n=rec.age,s=a*(a+2*b),V=Math.exp(-a*a*(1-Math.cos(theta*n)));
        const angle=-n*(1/12-nu*s/3)+s*Math.sin(theta*n),x=Math.cos(angle),y=Math.sin(angle);
        near(rec.sign[0],V*x);near(rec.sign[1],V*y);
        const [votes,real,imag]=rec.counts;
        assert.ok(rec.counts.every(v=>Number.isInteger(v)&&v>=0&&v<=N));
        if(!n)assert.equal(real,N);
        const X=2*real/N-1,Y=2*imag/N-1,lo=votes/N-err;
        assert.ok(Math.abs(votes/N-Math.SQRT1_2)<err&&Math.abs(X-x*V)<2*err&&Math.abs(Y-y*V)<2*err);
        const loss=Math.min(...[.002,.004,.008,.012,.02,.04].map(h=>(.707107-lo+.00029**2/h)/(.707107-.36-h)));
        const t=X*x+Y*y-2*err*(Math.abs(x)+Math.abs(y));
        const f=1-((1+V)*loss+V-t+2*Math.sqrt((1-V*V)*loss))/(2*V);
        assert.equal(rec.bounds.length,5);
        [lo,loss,t,f,(1+V)/2].forEach((v,k)=>near(rec.bounds[k],v));
        const e=rec.bounds[1]/u,h=rec.bounds[2]/u;
        assert.ok(h>.94323 && f>.988 && e<.001081);
        assert.ok(h*h*(1-Math.exp(-a*a))-4*e>.016716);
        if(n)assert.ok(h*h*(1-V*V)-4*e>.007115);
        if(n<=6){assert.ok(X>2*err);radii.push(2*Math.sqrt(e)/(X-2*err));}
        total++;passed+=Number(rec.bounds[3]>rec.bounds[4]);
      }
      if(!p.bits.some(Boolean)){
        for(let j=1;j<7;j++){
          assert.ok(Math.sqrt(1-Math.exp(-a*a*7/9))-radii[j-1]-radii[j]>.01425);
          pairs++;
        }
      }
      const mu=(a+b)**2,flip=1-(1+mu)*Math.exp(-mu);
      near(p.flip_prob,flip);
      assert.ok(p.flip_failures>3700 && Math.abs(p.flip_failures/N-flip)<6*Math.sqrt(flip/N));
      assert.ok(p.marked.length===2&&p.marked.every(v=>Math.abs(v/N-.5)<err));
      const g=n=>(nu*Math.cos(theta*n)+7/6*Math.sin(theta*n))/Math.sqrt(7);
      let frozen=0;
      c.weights.forEach((w,j)=>{for(const t of [b,b+a])frozen+=w*Math.exp(-(((g(5*j)-g(5*j+3))*t)**2))*Math.SQRT1_2/2e6;});
      near(p.frozen_score,frozen);
      assert.ok(Math.abs(p.frozen_votes/N-frozen)<err&&p.frozen_votes/N+2*err<.7);
    }
  }
  assert.deepEqual([total,passed,pairs],[410,295,156]);
}

function checkCollectiveCharge(free) {
  const r=free.collectiveCharge;
  for(const k of ['release','manifest_sha256','archive_sha256'])assert.equal(r[k],free.freeGroups[k]);
  assert.equal(r.prior_sha256,free.inputs.freeGroups.sha256);
  const S=Array.from({length:80},(_,i)=>i),g=S.map(()=>new Set());
  for(const [i,j] of [[12,16],[17,19],[45,65],...free.charged.reports.map(z=>z.slice(2,4))]){
    g[i].add(j);g[j].add(i);
  }
  const yes=(i,j)=>g[i].has(j);
  const number=s=>{const [x,y]=s.split('/').map(Number);return x/(y??1);};
  const M=S.map(i=>[...S.map(j=>i===j?g[i].size+Number(!i):-Number(yes(i,j))),...S.map(j=>Number(i===j))]);
  for(const k of S){
    const p=M[k][k];assert.ok(p>1e-6);
    for(let h=k;h<160;h++)M[k][h]/=p;
    for(const i of S)if(i!==k){
      const f=M[i][k];
      for(let h=k;h<160;h++)M[i][h]-=f*M[k][h];
    }
  }
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-12);
  const price=(x)=>{
    const v=S.filter(j=>x[j]);
    return v.reduce((p,i)=>p+x[i]*v.reduce((q,j)=>q+x[j]*M[i][j+80],0),0)/18;
  };
  const components=q=>{
    const left=new Set(S.filter(i=>q[i])),sz=[];
    while(left.size){
      const a=[left.values().next().value];left.delete(a[0]);
      for(const i of a)for(const j of g[i])if(left.delete(j))a.push(j);
      sz.push(a.length);
    }
    return sz.sort((a,b)=>a-b);
  };
  assert.deepEqual(r.contacts,free.freeGroups.birth);
  assert.equal(r.candidates,218618940);
  assert.equal(r.triples,70300);
  assert.deepEqual(r.lower,[[40,44],[44,56],[40,48],[48,56]]);
  assert.deepEqual(r.source,{orders:2,coins:4,letters:4,per_word:'1/4',colours:'729/15625',direct:'729/62500',settings:4});
  const colours=free.freeGroups.pairs.flat().sort((a,b)=>a-b);
  const others=S.filter(i=>!r.contacts.flat().includes(i));
  const cn=L=>components(S.map(i=>Number(L.includes(i)))).join();
  function groups(tips){
    const results=[];
    function tryPair(left,prior){
      if(!left.length){
        if(cn(prior.flat())==='9')results.push(prior.sort((a,b)=>a[0]-b[0]));
        return;
      }
      const [i,...tail]=left;
      for(const j of tail)for(const w of S)if(!tips.includes(w)&&cn([w,i,j])==='3')tryPair(tail.filter(x=>x!==j),[...prior,[w,i,j]]);
    }
    tryPair(tips,[]);
    return results;
  }
  assert.deepEqual(r.assignments,groups(colours));
  assert.equal(r.assignments.length,1);
  const q=(k,T=[])=>S.map(i=>T.includes(i)?1:r.lower[k].includes(i)?-3:0);
  const prices=r.lower.map((a,k)=>price(q(k,colours)));
  assert.equal(r.per_product,.01);
  assert.equal(r.cases.length,2);
  for(const [a,z] of r.cases.entries()){
    const b=3-a;
    assert.deepEqual(z.output,[a,b]);
    const base=price(q(a))-price(q(b));
    const val=others.map(i=>(r.lower[b].reduce((s,j)=>s+M[i][j+80],0)-r.lower[a].reduce((s,j)=>s+M[i][j+80],0))/3);
    const triples=[];
    for(let i=0;i<76;i++)for(let j=i+1;j<76;j++)for(let k=j+1;k<76;k++)triples.push([val[i]+val[j]+val[k],others[i],others[j],others[k]]);
    assert.equal(triples.length,r.triples);
    triples.sort((a,b)=>a[0]-b[0]);
    let closest=1;
    const found=[];
    assert.equal(z.goals,13);assert.equal(z.sums,59409);
    for(let i=0;i<4;i++)for(let j=0;j<4;j++)if(i!==j||!i){
      const aim=prices[i]-prices[j]-base;
      let p=triples.length;
      for(const [x,c,d,e] of triples){
        const need=aim-x;
        while(p>0&&triples[p-1][0]>=need-5e-13)p--;
        if(p)closest=Math.min(closest,need-triples[p-1][0]);
        let h=p;
        while(h<triples.length&&triples[h][0]<need+5e-13){
          const [,u,v,w]=triples[h++];
          if(e<u)found.push([[i,j],[c,d,e,u,v,w]]);
        }
        if(h<triples.length)closest=Math.min(closest,triples[h][0]-need);
      }
    }
    assert.deepEqual(found,z.hits);
    assert.deepEqual(z.hits,[[[a,b],colours]]);
    const [u,v]=z.initial,gap=Math.abs(price(q(a,z.nearest))-price(q(b,z.nearest))-prices[u]+prices[v]);
    assert.ok(Math.abs(gap-closest)<1e-13&&Math.abs(closest-number(z.mismatch))<1e-13);
    const l=number(z.majorant);
    assert.ok(Math.abs(l-[.04188565006063,.09680588770890][a])<1e-12);
    near(z.fringe,Math.floor(1e6*(1-2*l+2*l*l-4*l*l*l/3))/1e6);
    near(z.ideal,z.fringe**2);
    near(z.noisy,(z.fringe-2.829*r.per_product)**2);
  }
  assert.deepEqual(r.signals.map(s=>s.count),[0,1,131,262,394]);
  for(const z of r.signals){
    const [x,y,t,u]=z.products;
    near(z.moduli[0],Math.hypot(x-u,y+t));
    near(z.moduli[1],Math.hypot(x+u,t-y));
    for(const [i,v] of z.moduli.entries())assert.ok(v>=r.cases[i].fringe&&v<=1+1e-12);
    const prior=free.freeGroups.signals.find(t=>t.count===z.count);
    near(z.moduli[0]*z.moduli[1],(prior.visibility[0]*prior.visibility[1])**2);
  }
  const ctrl=r.controls;
  assert.deepEqual(ctrl.split,[40,43,42]);
  assert.deepEqual(ctrl.affected,[1,3]);
  assert.deepEqual(ctrl.parts,components(S.map(i=>Number([...colours,44,42,48,56].includes(i)))));
  assert.deepEqual(ctrl.joint,[0,0]);assert.deepEqual(ctrl.mark,[0,0]);
  assert.deepEqual(ctrl.driven,[46,64]);
  assert.deepEqual(ctrl.driven_tips,colours.filter(x=>x!==46).concat([64]));
  assert.equal(groups(ctrl.driven_tips).length,0);
}

function checkUpperCost(free) {
  const s=free.upperCost,x=free.recoilAccount,d=s.requirement,f=s.field;
  const near=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-8,a+' vs '+b);
  const frac=x=>{const [a,b='1']=x.split('/').map(Number);return a/b};
  for(const k of ['release','manifest_sha256','archive_sha256','seed'])assert.equal(s[k],x[k]);
  assert.equal(s.prior_sha256,free.inputs.recoilAccount.sha256);
  assert.deepEqual(s.bridge,[12,16]);assert.equal(s.assay.checks,768);
  assert.deepEqual(s.assay.upper,[[0,4,0,'0'],[4,0,0,'0']]);
  assert.deepEqual(s.assay.colours,[1,2,3].map(i=>[[0,i,1,'1/18'],[i,0,-1,'-1/18']]));
  assert.deepEqual(s.assay.borrow,[46,64,67,66,25,1,3,0,16]);
  const step=frac(s.quantum),sig=frac(s.sigma),plus=a=>(1+Math.exp(-a*a/(8*sig*sig)))/2;
  near(step,1/18);near(sig,1/72);near(f.calibration,plus(step));near(f.opposite,plus(2*step));
  near(f.neutral,1);near(f.marked,.5);near(f.phase_plus,(1+Math.cos(Math.PI/6))/2);
  near(f.miss,.0455002639);near(d.miss,.05);assert.ok(f.miss<d.miss);
  near(d.max_visibility,2*Math.sqrt(d.miss*(1-d.miss)));near(d.max_plus,(1+d.max_visibility)/2);
  assert.equal(d.needed,5);near(d.threshold,x.layouts[1].extra_upper.after_error);
  near(d.estimate,step/(2*d.needed));near(d.epsilon,.000616);
  assert.ok(d.estimate<d.threshold&&step/8>d.threshold);near(f.gaussian_threshold,plus(2*d.threshold));
  const gaps=x.layouts[1].records.map(r=>frac(r.gap));
  for(let i=0;i<2;i++)near(d.guarantee[i],gaps[i]-1/6-d.estimate-d.epsilon);
  assert.deepEqual(s.alternatives.map(k=>k.upper),['0','17/2500','1/6']);
  for(const row of s.alternatives){
    const u=frac(row.upper),l=frac(row.lower);
    for(let i=0;i<2;i++)near(row.first_order[i],gaps[i]+l-u);
    assert.deepEqual(row.responses.map(v=>v.strokes),[1,4,5]);
    for(const v of row.responses){
      const q=u*v.strokes;
      near(frac(v.shift),q);assert.equal(v.bin,Math.round(q/step));
      near(v.sharp_plus,v.bin ? .5 : 1);near(v.gaussian_plus,plus(2*q));
    }
  }
  assert.ok(s.alternatives[1].first_order[1]<0&&s.alternatives[2].first_order.every(g=>g<0));
}

function checkSourceScale(free){
  const d=free.sourceScale,c=free.phaseResponse,r=x=>x/d.unit,f=x=>{const [n,m]=x.split('/').map(Number);return n/m;};
  const near=(a,b,t=8e-10)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b);
  for(const k of ['release','manifest_sha256','archive_sha256','level','unit','seed','floor','held','contact'])assert.deepEqual(d[k],c[k]);
  assert.equal(d.prior_sha256,free.inputs.phaseResponse.sha256);
  assert.deepEqual(d.visitor_contact,[78,20]);assert.deepEqual(d.contact,[9,37]);
  const I=f(d.static),p=c.powers.map(r),E=c.prices.map(r),theta=E.map(x=>Math.asin(x/6)),b=d.lines.map(r);
  near(I,.054439021897);near(I,r(d.work[1]-d.work[0]));near(I,f(d.gaps[1])-f(d.gaps[0]));near(I,r(d.static_link));
  near(r(d.work[0]),.035230498884);
  for(const k of ['lines','calibrated','gain','alternate_gain'])assert.equal(d[k].length,26);
  const total=a=>a.reduce((s,v)=>s+v,0);
  near(I,6*total(b));near(I,6*total(b.map((x,j)=>x*r(d.alternate_gain[j]))));
  for(let j=0;j<26;j++){
    assert.ok(Math.abs(b[j])>7e-6);
    near(b[j],r(d.calibrated[j]));near(r(d.gain[j]),1);
    near(r(d.alternate_gain[j]),E[j]-E[0]<f(d.floor)?1.25:1.009245246341);
  }
  assert.deepEqual(d.tests.map(t=>t.age),[0,1,2,3,13,100]);
  for(const t of d.tests){
    const a=b.map((x,j)=>x*(Math.sin(t.age*theta[j])/Math.sin(theta[j])-t.age));
    near(r(t.predicted),total(a));near(r(t.observed),total(a));
    near(r(t.altered),total(a.map((x,j)=>x*r(d.alternate_gain[j]))));
    const [z,w]=t.visitor.map(v=>v.map(r)),phi=r(t.observed);
    near(w[0],z[0]*Math.cos(phi)-z[1]*Math.sin(phi));near(w[1],z[1]*Math.cos(phi)+z[0]*Math.sin(phi));
    assert.ok(Math.hypot(...z)>.99);
    if(t.age<2){assert.deepEqual(d.overlap[t.age].slice(0,2),t.visitor[0]);near(r(d.overlap[t.age][2]),Math.hypot(...z));}
  }
  near(r(d.tests[2].observed),-1/135);assert.ok(Math.abs(r(d.tests[2].altered)+1/135)>5.6e-5);
  assert.equal(d.certificate.commutator,'11/270');assert.equal(d.certificate.frame_pp12,Math.floor(d.unit*Math.sin(11/540)**2/24));
  const N=d.attempts,q=Math.log(1600)/N;
  assert.deepEqual([N,d.draw,d.signs.length],[8388608,2026121823,8]);
  d.signs.forEach((s,i)=>{
    assert.deepEqual([s.clicks,s.age,s.side],[0,i%4,Math.floor(i/4)]);
    const x=theta.map(t=>s.age*t),v=Math.exp(total(p.map((b,j)=>b*(Math.cos(x[j])-1))));
    near(r(s.visibility),v);near(r(s.mask),-s.age*f(d.gaps[s.side])/6-total(p.map((b,j)=>b*Math.sin(x[j]))));
    near(s.marked/N,.5,.001);near(s.success/N,(1+v)/2,.001);
    const m=2*s.success/N-1-Math.sqrt(2*q);
    near(r(s.lower),1-(v-m+(1+v)*q+2*Math.sqrt((1-v*v)*q))/(2*v));assert.ok(r(s.lower)>.9989);
  });
  const C=p.map((b,j)=>2*b*(1-Math.cos(theta[j]))),P=Math.exp(-total(C));
  near(r(d.stay[1]),P*d.held[1].reduce((x,j)=>x*(1-C[j-1])**2,1)/2);
  near(r(d.stay[0]),(1+P*d.held.flat().reduce((x,j)=>x*C[j-1],1))/2);
}

function verifyFreeTests(free) {
  additionalChecks(free);
  latestChecks(free);
  cycleChecks(free);
  newChecks(free);
  driveChecks(free);
  originChecks(free);
  releaseChecks(free);
  nextChecks(free);
  sharpChecks(free);
  freshChecks(free);
  formationChecks(free);
  passiveChecks(free);
  colourChecks(free);
  collisionChecks(free);
  responseChecks(free);
  isolationChecks(free);
  checkPublicSignal(free);
  checkMaterialLoss(free);
  checkIndependentOffset(free);
  checkPrivateTransfer(free);
  checkTwoReturns(free);
  checkRelocationWork(free);
  checkRelativeMotion(free);
  checkDelayedWork(free);
  checkReceiverFirst(free);
  checkCarriedGroups(free);
  checkBoundaryRecoil(free);
  checkLocalThreshold(free);
  checkClockedImpulses(free);
  checkMobilePartner(free);
  checkPartnerReference(free);
  checkClosedPrice(free);
  checkBothParities(free);
  checkNeutralIdentity(free);
  checkStockPrice(free);
  checkPhaseScale(free);
  checkMaterialSignal(free);
  checkProtectedRoute(free);
  checkBareReference(free);
  checkChargeClock(free);
  checkLocalCurrent(free);
  checkPassiveGroups(free);
  checkGroupInertia(free);
  checkIntrinsicWork(free);
  checkTerminalLine(free);
  checkFreeGroups(free);
  checkRecoilAccount(free);
  checkPhaseResponse(free);
  checkWholeOpening(free);
  checkCollectiveCharge(free);
  checkUpperCost(free);
  checkSourceScale(free);
  const {visit,barrier,rest,crossing}=free;
  assert.equal(free.schema,'oph.free-tests.v1');
  assert.equal(free.archived,false);
  assert.equal(Object.keys(free.inputs).length,95);
  for (const [key,input] of Object.entries(free.inputs)) {
    assert.ok(free[key] && input.url.includes('/tree/'+free.revision+'/'));
    assert.match(input.sha256,/^[0-9a-f]{64}$/);
  }
  const {binary,change,delay}=free;
  assert.equal(binary.source_sha256,visit.source_sha256);
  assert.deepEqual(binary.manifests,visit.manifests);
  assert.equal(binary.phases,12);
  assert.equal(binary.transmission,15/16);
  assert.equal(binary.precision,.0001);
  assert.deepEqual(binary.powers,[0,.5,1]);
  assert.equal(binary.two_per_power_at_99,Math.ceil(Math.log(400)/(2*.0015**2)));
  const e=Math.E, root=Math.SQRT2, eta=binary.transmission;
  const u=root**6/Math.sqrt(479001600);
  const leakage=2*root*u/(1-u);
  const inverse=x=>(x/eta-.125)/.875;
  const near=(x,y)=>assert.ok(Math.abs(x-y)<2e-9);
  for(const [b,v] of [[binary.all,visit.all],[binary.native,visit.native],...binary.levels.map((x,i)=>[x,visit.levels[i]])]){
    assert.equal(b.contacts,v.launching);
    const [p,q,z]=b.no_click;
    const score=4*Math.sqrt(e)*q-e*z-3*p;
    near(b.minimum,inverse(score-.0001*(4*Math.sqrt(e)+e+4)));
    near(b.single_min,inverse(((b.single_dark_min-.0001)*Math.exp(root)-leakage-1)/(root-1)));
    assert.ok(b.single_min>.9519 && b.single_min<=b.two_min && b.two_min_relaxed>.946);
    assert.equal(b.single_pass,b.contacts);
    assert.deepEqual(b.stopped.map(r=>r.wait),[0,1,13,150,151,1024]);
    for(const r of b.stopped.slice(2)){
      assert.equal(r.below_94,b.contacts);
      assert.equal(r.single_below,b.contacts);
      assert.ok(r.upper<.829 && r.single_upper<.8859);
    }
  }
  assert.equal(binary.all.stopped[1].over_94,8591);
  assert.equal(change.manifest_sha256,visit.manifests[0]);
  assert.equal(change.index_sha256,free.rest.index_sha256);
  assert.deepEqual(change.small_supports,[[1,4],[2,35],[3,255],[4,1510],[5,9423]]);
  const matches={'13_neutral':42471,'13_positive':82531,'14_neutral':1374504,'14_positive':2611380};
  assert.equal(sum(Object.values(change.families).map(r=>r.swap.tested)),1047816);
  for(const [key,total] of Object.entries(matches)){
    const r=change.families[key];
    assert.equal(r.matchings,total);
    assert.equal(Math.min(...r.controls.filter(c=>c.price==='0').map(c=>c.width)),key.startsWith('13')?5:6);
    for(const [width,price,count] of r.changes){
      assert.ok((width===4 && ['1/18','-1/18'].includes(price)) || (width===5 && price==='0'));
      assert.equal(sum(r.controls.filter(c=>c.width===width && c.price===price).map(c=>c.count)),count);
    }
  }
  assert.equal(delay.manifest_sha256,change.manifest_sha256);
  assert.equal(delay.choices.length,27);
  assert.equal(delay.band,4.5);
  assert.deepEqual(delay.records.map(x=>x.owners),free.lines.contacts.map(x=>x.owners));
  for(const r of delay.records){
    for(const [k,c] of Object.entries(r.cases)){
      const read=p=>-Math.log1p(-p);
      const soft=c.click[3].map((p,i)=>54*read(p)/r.soft_ref[i]);
      const hard=delay.weights.map((w,i)=>54*sum(w.map((a,j)=>a*read(c.broad_click[j])))/r.hard_ref[i]);
      close(soft[1]/soft[0],c.soft_ratio);
      close(hard[1]/hard[0],c.hard_ratio);
      if(k==='registered'){
        for(const x of [...soft,...hard])close(x,1);
      } else {
        assert.ok(c.guard_4m>1 && c.soft_ratio>1.10 && c.hard_ratio>1.14);
      }
    }
  }
  assert.equal(free.work.parent_sha256,free.inputs.crossing.sha256);
  assert.equal(free.work.manifest_sha256,large);
  close(free.work.work_half,.5313730334031139);
  close(free.work.late_work_half,.11808289631180313);
  assert.equal(free.lines.contacts.length,3);
  assert.equal(free.lines.k.length,26);
  for(const line of free.lines.contacts)for(const [i,k] of free.lines.k.entries()){
    const w=Math.sqrt(k*(1-k/36));
    for(const [bank,expected] of [[line.observed,1/54],[line.control,(1+k/(9+k))/54]]){
      const v=2*w*bank.two[i]/(3*line.kick_squared[i]*(2-k/18)*bank.one[i]);
      close(v,expected);
      close(bank.strength[i],expected);
    }
  }
  assert.equal(visit.manifests[0],barrier.manifest_sha256);
  assert.equal(rest.manifest_sha256,barrier.manifest_sha256);
  assert.equal(crossing.manifest_sha256,large);
  assert.match(visit.source_sha256,/^[0-9a-f]{64}$/);
  assert.deepEqual(visit.levels.map(x=>[x.contacts,x.launching]),[[105,101],[409,383],[1671,1595],[6789,6526]]);
  assert.deepEqual([visit.native.contacts,visit.native.launching],[302,290]);
  for (const k of ['contacts','launching']) assert.equal(visit.all[k],sum(visit.levels.map(x=>x[k])));
  close(visit.all.mean_success,sum(visit.levels.map(x=>x.contacts*x.mean_success))/visit.all.contacts);
  close(visit.all.detector_lower,Math.min(...visit.levels.map(x=>x.detector_lower)));
  close(visit.all.marked_max,Math.max(...visit.levels.map(x=>x.marked_max)));
  for (const v of [visit.all,visit.native,...visit.levels]) {
    assert.ok(v.detector_lower>.958 && v.detector_lower<=v.one_min && v.one_max<1);
    assert.ok(v.min_success>0 && v.min_success<v.mean_success && v.mean_success<v.max_success);
    assert.ok(v.marked_max>0 && v.marked_max<.0251 && v.no_swap_min<.71);
    assert.deepEqual(v.frozen.map(t=>t.wait),[0,1,13,150,151,1024]);
    assert.deepEqual(v.frozen.map(t=>t.over_94),[v.launching,v.launching,0,0,0,0]);
    close(v.frozen[0].minimum,v.one_min);
    close(v.frozen[0].maximum,v.one_max);
    assert.ok(v.frozen[1].minimum>.944 && v.frozen[2].maximum<.819 && v.frozen[5].maximum<.487);
  }

  assert.equal(barrier.unit,1e9);
  assert.equal(barrier.common.peak,354747679);
  assert.equal(barrier.common.schedule.length,15);
  const sites=Array.from({length:80},(_,i)=>i);
  for (const k of barrier.common.schedule) {
    const [i,j]=barrier.links[k];
    [sites[i],sites[j]]=[sites[j],sites[i]];
  }
  assert.deepEqual([sites[33],sites[35],sites[74]],[10,11,36]);
  for (const [i,row] of [barrier.neutral,barrier.positive].entries()) {
    const {counts:c,peak_index_relaxed_nominal:p}=row;
    assert.deepEqual([c.paid_0,c.paid_1,c.paid_4],[27,27,27]);
    assert.deepEqual([c.matchings,c.bank_split,c.neutral_moves??0],i?[82531,18,3]:[42471,9,0]);
    assert.equal(p.length,i?9:18);
    assert.deepEqual([1,2].map(k=>Math.min(...p.map(t=>t[k]))),[i?25573566:12279982,197885102]);
    assert.ok(p.every(([,a,b])=>a<b && b<barrier.common.peak));
  }

  assert.deepEqual([rest.floors.connected.supports,rest.floors.one_gap.supports],[19177,46340]);
  assert.deepEqual(rest.spectrum.by_clearance,[[1,727],[2,82],[4,1]]);
  assert.equal(rest.spectrum.far.length,1);
  const far=rest.spectrum.far[0];
  assert.deepEqual(far.input_indices,[461]);
  assert.deepEqual(far.colours,[1,4,5,7,11,16]);
  assert.equal(far.external,38);
  for (const f of Object.values(rest.floors)) {
    assert.equal(f.records[0].tests,f.supports*71*252);
    for (const [i,t] of f.records.entries()) {
      assert.equal(t.clearance,i+1);
      assert.equal(new Set([...t.colours,...t.upper,...t.lower]).size,10);
      assert.ok(t.minimum_hi>t.minimum_lo && t.minimum_hi-t.minimum_lo<=2);
      if(i) assert.ok(t.minimum_lo>f.records[i-1].minimum_hi);
    }
  }
  for (const launch of rest.launches) {
    for (const [i,t] of launch.thresholds.entries()) {
      const low=Math.min(...Object.values(rest.floors).map(x=>x.records[i].minimum_lo));
      assert.ok([0,1].includes(low-launch.N_mean-t.min_gap));
      assert.equal(t.min_gap>0,i>=3);
      if(i===3) assert.ok(t.denied_probability>579500000);
    }
  }

  const previous=json('confined-and-mediated');
  for(const [k,reference] of [['phases','birth'],['series','traces'],['shots','single']])
    assert.equal(crossing.hashes[k],previous.inputs[reference].sha256);
  assert.deepEqual([crossing.contacts,crossing.writers,crossing.contexts],[13,14,16]);
  assert.equal(crossing.comparisons.length,crossing.contexts);
  const theta=Math.acos(11/18), fraction=s=>{const [x,y]=s.split('/').map(Number);return x/y;};
  close(crossing.angular_frequency,theta);
  close(crossing.half_rate,Math.acosh(25/18));
  close(crossing.half_q,Math.exp(-crossing.half_rate));
  for (const sample of crossing.schedule) {
    const q=fraction(sample.q);
    let partial=0;
    for (let k=0;k<=16;k++) partial+=(1-q)*q**k*(1-Math.cos((k+.5)*theta)/Math.cos(theta/2));
    close(sample.finite,partial);
    close(sample.predicted,7*q/(9-11*q+9*q*q));
    close(sample.one_late,sample.predicted/q);
    close(sample.tail,2.12*q**17);
    assert.ok(Math.abs(partial-sample.predicted)<sample.tail);
    assert.ok(sample.one_late>.5);
  }
  assert.ok(crossing.schedule[1].finite+crossing.schedule[1].tail<.5);
  assert.ok(crossing.schedule[2].finite-crossing.schedule[2].tail>.5);
  let count=0;
  for (const r of crossing.comparisons) {
    const p=previous.birth.records.find(x=>x.owners.join()===r.to.join());
    assert.deepEqual(p.faces,r.faces);
    const i=p.controls.findIndex(x=>x.owners.join()===r.writer.join());
    assert.ok(i>=0);
    const shift=2**(p.controls.length-1-i);
    const base=(r.other??0)*(shift===1?2:1);
    const A=p.X*(p.X_other[base+shift]-p.X_other[base])/(7*p.N);
    close(fraction(r.stationary),-A/9);
    close(fraction(r.price1),-A*7/81);
    for (const [n,value] of Object.entries(r.angles)) {
      const phase=([a,b])=>Math.atan2(b,a);
      const raw=k=>phase(p.contrasts[k][base+shift])-phase(p.contrasts[k][base]);
      const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
      close(wrap(value-raw(n)+raw(0)),0);
      const expected=A*(n-Math.sin(n*theta)/Math.sin(theta))/54;
      assert.ok(Math.abs(wrap(value-expected))<1e-9);
      if(+n>0)count++;
    }
  }
  assert.equal(count,crossing.summary.phase_checks);
  assert.equal(count,128);
}
{
  const load=()=>json('free-tests');
  verifyFreeTests(load());
  for (const corrupt of [
  t=>t.reference.levels[0].pair.worst.histogram[1][0]+=.001,
  t=>t.reference.levels[1].sharp.worst.dark[2]+=.0005,
  t=>t.reference.levels[3].pair.matched.any_phase.min_low+=.001,
  t=>t.spectrum.coefficients[52]='0',
  t=>t.spectrum.examples[2].initial[0]++,
  t=>t.match.records[0].changes[2].shifts[5][2]++,
  t=>t.match.appointments[3].take[1]+=.001,
  t=>t.supply.any_single_gap.score_ceiling='5048/1000',
  t=>t.supply.necessary_to_exceed_seven.distinct_gaps--,
  t=>t.mass.records_x1e9[1].positive_port_shift+=5,
  t=>t.mass.records_x1e9[2].single_card_gaps[1][0]+=10,
  t=>t.response.joint[0].stabilizers[2]-=.01,
  t=>t.response.registered.relative_to_static[1]*=.5,
  t=>t.response.planted.opposite.filtered_difference[0][1]=.001,

  t=>t.local.records[1].empty_sign+=.001,
  t=>t.local.records[2].missed_wait_upper[2]+=.01,
  t=>t.local.records[0].lower+=.01,
  t=>t.intact.permission.readers.charge.first.accept[0].reply[2]=2,
  t=>t.intact.permission.readers.identify.settings--,
  t=>t.intact.permission.evidence[0].controls[2][0]--,
  t=>t.intact.permission.evidence[1].charge_alias.pop(),
  t=>t.intact.neutral.moved_probability_per_billion_upper--,
  t=>t.intact.positive.outside_per_million_at_launch--,
  t=>{t.intact.positive.changed_degree_histogram[0]++;t.intact.positive.changed_degree_histogram[1]--;},
  t=>t.recoil.lower_bound_x1e9[1][0]+=10,
  t=>t.recoil.positive_minus_neutral[1].gaps_x1e9[2]+=10,
  t=>t.edge.banks[0].rows.find(v=>v.site===67).swap_ratio=1,
  t=>t.edge.banks[1].rows[4].edges[7]+=100,
  t=>t.edge.banks[0].rows[2].unfiltered_swap_mean+=10,
  t=>t.edge.calibration.word_edge_per_launch[5]+=1000,

  t=>t.resolve.bits[2].bits[2]^=1,
  t=>t.resolve.weights[12]='1',
  t=>t.resolve.collision[1].steady.reverse(),
  t=>t.resolve.wrong_label_upper/=2,
  t=>t.resolve.corrected_packet_lower+=.0001,
  t=>t.motion.neutral.together.mean_change_upper+=100,
  t=>t.motion.positive.together.maximum_steady_change=0,
  t=>t.motion.neutral.apart.above_allowance--,
  t=>t.motion.positive.apart.exchange_deficit_upper++,
  t=>t.motion.floor.splits[4].variance_upper+=5000,
  t=>t.motion.floor.positive+=100,
  t=>t.joint.scan.least_maximal_contrast_grid--,
  t=>t.joint.examples[0].readings[0].mean_N_P.reverse(),
  t=>t.joint.examples[1].readings[1].residual_rms_N_P.reverse(),
  t=>t.joint.binary.quiet_N_P_x1e10[1][1]+=100,
  t=>t.scale.signed[54][2][1][1]+=100000,
  t=>t.scale.controls[2].angle[1]*=-1,
  t=>t.scale.contrast_six.visibility[0]+=.02,
  t=>t.scale.lines[6][5]=1,
  t=>t.scale.alternate_six.noise[0][2][0]+=100000,
  t=>t.motion.neutral.together.first_transverse_whole_units--,
  t=>t.mixed.positive.cases.budget.upper_ppm--,

  t=>t.blind.nearest[1].readings[1][1]+=1000,
  t=>t.blind.menu.best_two_ties=0,
  t=>t.blind.odd.reverse[5]*=-1,
  t=>t.blind.odd.binary_error_floor/=2,
  t=>t.blind.odd.successful_trials--,
  t=>t.standard.even_work='1/6',
  t=>t.standard.readings[4].corrected=t.standard.readings[4].raw,
  t=>t.standard.readings[5].phase4='0',
  t=>t.standard.positive.counts['4']++,
  t=>t.standard.phase_hankel.determinant_mod=0,
  t=>t.charged.next_placements.pop(),
  t=>t.charged.reports[112][7]+=1000,
  t=>t.charged.standard_prices['1'][2]='1/6',
  t=>t.charged.analysis.rank[1]--,
  t=>t.charged.analysis.spectrum[32][2]=1,
  t=>t.drive.store.initial_upper--,
  t=>t.drive.positive.together.steps[0]++,
  t=>t.drive.neutral.apart.mean.upper--,
  t=>t.drive.positive.split_ppm++,
  t=>t.drive.neutral.together.exchange_deficit_upper--,

  t=>t.passive.records[0].extrema[0].guards[0]++,
  t=>t.passive.records[1].unadjusted_below_94++,
  t=>t.passive.records[2].packet_lower=t.passive.records[2].exactly_one,
  t=>t.passive.records[1].late_rate*=2,
  t=>t.passive.records[0].marked_upper=1,
  t=>t.clockOrigin.standards[1].sin_plus=.5,
  t=>t.clockOrigin.port7.paths[36].splice(1,1),
  t=>t.clockOrigin.port9.positive++,
  t=>t.clockOrigin.port7.clock.one_site.corrected_mean=t.clockOrigin.port7.clock.one_site.raw_mean,
  t=>t.clockOrigin.port9.clock.pair_control=t.clockOrigin.port9.clock.reference.corrected_mean,
  t=>t.chargeOrigin.calibration.covered[0].tip_and_reference[0][1]++,
  t=>t.chargeOrigin.calibration.covered[10].unequal_total='1/6',
  t=>t.chargeOrigin.calibration.contact_actual='1/6',
  t=>t.chargeOrigin.marks.mod_three_violations++,
  t=>t.chargeOrigin.comparisons[4].supplied_contact[0]=t.chargeOrigin.comparisons[4].supplied_native[0],
  t=>t.interaction.neutral.launch.records[1].mixed_pp12+=10000,
  t=>t.interaction.positive.apart.decoded[0]++,
  t=>t.interaction.positive.together.coarse++,
  t=>t.basis.control.with_interaction+=.02,
  t=>t.flavours.original.ordered.det=1,
  t=>t.flavours.alternative.ordered.settings[1]=t.flavours.alternative.ordered.settings[0],
  t=>t.flavours.control.added_phase+=.01,

  t=>t.selection.records[1].raw[1][1][0]+=10000,
  t=>t.selection.one_lines[5]+=100000,
  t=>t.selection.marked.joint=t.selection.marked.field,
  t=>t.selection.records[3].matched[0]/=2,
  t=>t.selection.purity_lower=1,
  t=>t.paired.layouts[7].neutral.least_perm.reverse(),
  t=>t.paired.layouts[9].positive.largest_perm[2]=t.paired.layouts[9].positive.largest_perm[1],
  t=>t.paired.layouts[9].neutral.held.pair.reverse(),
  t=>t.paired.layouts[7].matched.corrected=t.paired.layouts[7].matched.whole,
  t=>t.paired.layouts[9].independent.whole=t.paired.layouts[9].matched.whole,
  t=>t.responseFree.readings[0].angles[1]*=-1,
  t=>t.responseFree.readings[1].tests.ordinary.mixed*=2,
  t=>t.responseFree.readings[2].tests.hidden.dark++,
  t=>t.responseFree.readings[2].tests.fast.trace_ceiling*=2,
  t=>t.responseFree.readings[0].trace_limit=0,
    t=>t.shared.native.wait++,
    t=>t.shared.native.products[0]--,
    t=>t.shared.cases.neutral.launch.count--,
    t=>t.shared.cases.neutral.together.lower--,
    t=>t.shared.cases.positive.apart.readings[0].currents[0]=0,
    t=>t.shared.cases.positive.together.readings[8].wait=1,
    t=>t.shared.cases.positive.launch.readings[0].products.fill(0),

  t=>t.localCopies.source[7]+=.001,
  t=>t.localCopies.records[7].crossed[1]/=2,
  t=>t.localCopies.records[3].marked[1]=t.localCopies.records[3].matched[1],
  t=>t.localCopies.limits.matched_purity_lower=1,
  t=>t.localCopies.hidden_excess=0,
  t=>t.opposite.peak_weights[0]*=2,
  t=>t.opposite.anchors.mean.layouts[9].gap*=-1,
  t=>t.opposite.anchors.template.layouts[7].exchange[1].from_body=0,
  t=>t.opposite.anchors.peak.layouts[7].inserted.rectangle=0,
  t=>t.opposite.anchors.mean.layouts[7].critical_penalty=0,
  t=>t.chargeProbe.contacts[1].checks.rotation[0].deficit_pp12=0,
  t=>t.chargeProbe.survey[1].positive++,
  t=>t.chargeProbe.contacts[2].inserted.lines[0][0]+=1000000,
  t=>t.chargeProbe.contacts[0].ordinary.held[1].reverse(),
  t=>t.chargeProbe.contacts[1].relocated*=-1,
    t=>t.sharpFloor.dipole.sites.reverse(),
    t=>t.sharpFloor.neutral.pinned_exit.work_times_18_and_parts[0][0]--,
    t=>t.sharpFloor.stationary.positive[1].components[1].numerator='0',
    t=>t.sharpFloor.visitor.bills[3]=0,
    t=>t.sharpPositive.moves[0][1]++,
    t=>t.sharpSource.outputs.LL.probability='1/2',
    t=>t.sharpSource.delayed.raw_residual_squared='0',

  t=>t.localInput.contacts[0].comparisons[2].sum_loss=0,
  t=>t.localInput.contacts[1].comparisons[4].opposite[3][1][0]+=100000,
  t=>t.localInput.contacts[0].comparisons[5].powers[2][0]+=100000,
  t=>t.localInput.contacts[2].held_raw[1][0].reverse(),
  t=>t.localInput.contacts[1].false_excess=0,
  t=>t.sharpReference.profiles.positive.bills[3][3]*=-1,
  t=>t.sharpReference.selected[34].whole=t.sharpReference.selected[34].stationary,
  t=>t.sharpReference.references[3].one_colour_min=t.sharpReference.references[2].one_colour_min,
  t=>t.sharpReference.references[4].weights.reverse(),
  t=>t.sharpReference.load_control.shifted_gap*=-1,
  t=>t.dynamicScale.cases[0].gap='1/3',
  t=>t.dynamicScale.cases[2].samples[3][0][6]=0,
  t=>t.dynamicScale.cases[3].windows[2].mean[0][0]*=-1,
  t=>t.dynamicScale.cases[1].windows[2].response*=2,
  t=>t.dynamicScale.cases[2].windows[2].predicted=0,
    t=>t.fieldTags.branches.UL.cuts.reverse(),
    t=>t.fieldTags.tags.block_odds[0]='1/2',
    t=>t.fieldTags.control.positive.change=1,
    t=>t.fieldTags.isolation.branches[2].matchings++,
    t=>t.fieldTags.detector.means[0]=1,
    t=>t.fieldTags.bridge.both_masks[2][0]=.5,
    t=>t.fieldTags.positive_exit.parts_and_excess[1][0]=1,

  t=>t.ordinarySignal.one_lower=0,
  t=>t.ordinarySignal.single.rows[9][1]=.01,
  t=>t.ordinarySignal.records[12].mean[45]*=-1,
  t=>t.ordinarySignal.records[5].reverse=0,
  t=>t.ordinarySignal.single_relay_lower=1,
  t=>t.ordinaryMass.source.branches.LU.shells[2]*=-1,
  t=>t.ordinaryMass.source.comparisons['LL-LU'].least=0,
  t=>t.ordinaryMass.control.mean.full*=-1,
  t=>t.ordinaryMass.source.echo.signs[3][4]*=-1,
  t=>t.ordinaryMass.source.material.odd.UL='10',
  t=>t.ordinaryScale.profiles[7][12]*=-1,
  t=>t.ordinaryScale.records[116][4]=0,
  t=>t.ordinaryScale.parity[44]=0,
  t=>t.ordinaryScale.gains.detector.work[18]=0,
  t=>t.ordinaryScale.bands_predicted[0][1]*=-1,
    t=>t.colourSelection.selection.cases[4].flags.OOO='0',
    t=>t.colourSelection.selection.cases[4].drift.fourier='1',
    t=>t.colourSelection.references.cases[0].target.push('010101'),
    t=>t.colourSelection.references.alias_fourier['0']++,
    t=>t.colourSelection.references.success='1/27',
    t=>t.colourSelection.branches.UU.cuts.reverse(),
    t=>t.colourSelection.mass_layouts[1].selected.reverse(),
    t=>t.collisions.labels[1].aliases=0,
    t=>t.collisions.calibration.pilot_inputs--,
    t=>t.collisions.settings[0].biseparable='0',
    t=>t.collisions.native.touch_colour--,
    t=>t.collisions.labels[0].two='1',
    t=>t.collisions.three_questions['3']++,
    t=>t.collisions.contacts.reverse(),

  t=>t.privateSignal.trials[0].relay_lower=0,
  t=>t.privateSignal.trials[2].matched_means=0,
  t=>t.privateSignal.trials[1].one_transfer_lower=1,
  t=>t.privateSignal.trials[2].rows[5][5]=0,
  t=>t.privateSignal.trials[1].rows[4][4]*=-1,
  t=>t.isolatedResponse.layouts[4].mean*=-1,
  t=>t.isolatedResponse.layouts[3].offset_signs[1]*=-1,
  t=>t.isolatedResponse.locality.responses[2]=0,
  t=>t.isolatedResponse.replacements[7].to=47,
  t=>t.isolatedResponse.outside.inferred*=-1,
  t=>t.dressedScale.cases[1].shifted.zero_and_moved[8]=1e10,
  t=>t.dressedScale.cases[0].native.second[10]=0,
  t=>t.dressedScale.pair.native.forward.zero_and_both[7]=0,
  t=>t.dressedScale.pair.changed.inferred_gain[12]=1e12,
  t=>t.dressedScale.pair.predicted_forward[24]=0,
    t=>t.isolatedGroups.charts[2].branches.LL.split=null,
    t=>t.isolatedGroups.charts[0].branches.LU.equal_patterns++,
    t=>t.isolatedGroups.charts[1].neutral_excess[0]*=-1,
    t=>t.isolatedGroups.gaps.records[3].change=0,
    t=>t.splitClocks.records[4].readings[0].signs[0]=[0,0],
    t=>t.splitClocks.records[4].radius=0,
    t=>t.splitClocks.waits[12]++,
    t=>t.publicSignal.rows[3].blank[0]=.5,
    t=>t.publicSignal.rows[4].products[30]++,
    t=>t.publicSignal.rows[6].fraction_upper=0,
    t=>t.publicSignal.pilot[4]*=-1,
    t=>t.materialLoss.immediate.A.edge[1]=72,
    t=>t.materialLoss.matched[3].other_upper.reverse(),
    t=>t.materialLoss.matched[4].comparison[1]=77,
    t=>t.materialLoss.clock.injected[1][1]=0,
    t=>t.independentOffset.probes[2].signs[1][1]*=-1,
    t=>t.independentOffset.probes[0].sudden=0,
    t=>t.independentOffset.targets[0].held.longer[1]=0,
    t=>t.independentOffset.drive[1].balanced=.015,
    t=>t.privateTransfer.rows[3].prediction*=-1,
    t=>t.privateTransfer.code_loss=0,
    t=>t.privateTransfer.reflected[24]=1e12,
    t=>t.privateTransfer.rates[1][24]=0,
    t=>t.twoReturns.half++,
    t=>t.twoReturns.counts[1][0][11]=0,
    t=>t.twoReturns.rows[9].echo[1][1][0]*=-1,
    t=>t.twoReturns.joint_raw[0][0][1][1][0]=0,
    t=>t.twoReturns.min_schmidt[1][5]=0,
    t=>t.twoReturns.address_both=t.twoReturns.unit,
    t=>t.relocationWork.records[0].path[3]=57,
    t=>t.relocationWork.records[1].staging[1].steps[0][2]+=1,
    t=>t.relocationWork.records[2].replacements[0].depart[1]=48,
    t=>t.relocationWork.bank.levels[3][4]=38,
    t=>t.relativeMotion.native.currents[5][1]*=-1,
    t=>t.relativeMotion.windows[3].raw[0][1]=0,
    t=>t.relativeMotion.gaps[3].lower_units*=2,
    t=>t.relativeMotion.work[1]=t.relativeMotion.work[0],
    t=>t.delayedWork.empty[2][7]=0,
    t=>t.delayedWork.budgets[2].exclude.pop(),
    t=>t.delayedWork.burst_second[0][13]=1,
    t=>t.delayedWork.lottery[3]=0,
    t=>t.receiverFirst.rows[11].products[1][1]=0,
    t=>t.receiverFirst.rows[9].phase[0]*=-1,
    t=>t.receiverFirst.uncorrected_vacuum[2]=0,
    t=>t.receiverFirst.radiation_trials--,
    t=>t.receiverFirst.address_both=t.receiverFirst.unit,
    t=>t.carriedGroups.layouts[0].reference.costs[2].gap='1/1000',
    t=>t.carriedGroups.layouts[1].reference.detached[0]=57,
    t=>t.carriedGroups.layouts[0].samples[2].bills[1][3]++,
    t=>t.carriedGroups.layouts[2].drain[0][0][1]=34,
    t=>t.carriedGroups.layouts[0].locations[1][4][0]=44,
    t=>t.carriedGroups.layouts[1].reference.count++,
    t=>t.boundaryRecoil.ranges[3].lower*=2,
    t=>t.boundaryRecoil.ranges[2].outward[0][1]*=-1,
    t=>t.boundaryRecoil.readings[3].change[3]=0,
    t=>t.boundaryRecoil.readings[1].inward[2]=0,
    t=>t.boundaryRecoil.readings[2].kick.after=0,
    t=>t.boundaryRecoil.readings[5].side[5]=0,
    t=>t.localThreshold.contrasts[4][1]*=-1,
    t=>t.localThreshold.phase.half--,
    t=>t.localThreshold.rows[1].observed[0]=0,
    t=>t.localThreshold.rows[1].routed[1]*=2,
    t=>t.localThreshold.misplaced++,
    t=>t.localThreshold.angles.reverse(),
    t=>t.clockedImpulses.sample.one=t.clockedImpulses.unit,
    t=>t.clockedImpulses.trials[16].dark+=1,
    t=>t.clockedImpulses.trials[0].signs[3]=100000,
    t=>t.clockedImpulses.histogram[10]++,
    t=>t.clockedImpulses.threshold[0].reset[0]=0,
    t=>t.clockedImpulses.direct.at(-1).terms=1,
    t=>t.mobilePartner.rows[2].guard[0].first[1]++,
    t=>t.mobilePartner.rows[3].tight.signed_count--,
    t=>t.mobilePartner.rows[3].whole_windows[2].floor+=10000,
    t=>t.mobilePartner.rows[0].wide++,
    t=>t.mobilePartner.global_test.rows[6].parts[1]++,
    t=>t.mobilePartner.rows[3].guard[1].answers[1]++,
    t=>t.partnerReference.cases[0].detector.rates[0]+=1,
    t=>t.partnerReference.cases[1].detector.held=0,
    t=>t.partnerReference.cases[0].comparisons[0].lower*=2,
    t=>t.partnerReference.cases[1].comparisons[1].support[0][1]*=-1,
    t=>t.partnerReference.cases[0].runs[1].radiation=0,
    t=>t.partnerReference.cases[1].runs[3].carried[1]+=1,
    t=>t.partnerReference.cases[1].runs[2].track[0][0]+=1,
    t=>t.partnerReference.offset=0,
    t=>t.closedPrice.inventory.matches['11'][1]--,
    t=>t.closedPrice.inventory.price='1/6',
    t=>t.closedPrice.rows[1].control[0]*=-1,
    t=>t.closedPrice.rows[0].error[1]=0,
    t=>t.closedPrice.rows[2].release.reverse(),
    t=>t.closedPrice.inventory.nonbridge=1,
    t=>t.bothParities.records[2].determinant=0,
    t=>t.bothParities.trials[15].dark[2]++,
    t=>t.bothParities.blind[4].marked=0,
    t=>t.bothParities.retention=t.bothParities.unit,
    t=>t.bothParities.records[5].corrected=0,
    t=>t.bothParities.records[1].three[20]=0,
    t=>t.bothParities.records[2].power[1]+=100000,
    t=>t.bothParities.phase_gain[2]=0,
    f=>f.neutralIdentity.pilots.reject[2]++,
 f=>f.neutralIdentity.checks[0].threshold='1/30',
 f=>f.neutralIdentity.routes.lose[1].lower++,
 f=>f.neutralIdentity.monitor.first[2][1]++,
 f=>f.neutralIdentity.checks[1].candidates--,
 f=>f.neutralIdentity.routes.replace[2].nonzero++,
    t=>t.stockPrice.bridge.writes[0][5]=-1,
    t=>t.stockPrice.bridge.response.rates[4]+=1,
    t=>t.stockPrice.readings[0].restored_gap*=2,
    t=>t.stockPrice.readings[1].support[0][1]*=-1,
    t=>t.stockPrice.readings[0].hidden=[],
    t=>t.stockPrice.terminal.shared_zy=0,
    t=>t.stockPrice.terminal.fixed[0]=.125,
    t=>t.stockPrice.terminal.tracking[1]=.1,
    t=>t.phaseScale.cases[1].rows[1].mixed.reverse(),
    t=>t.phaseScale.locality.ranks[0]++,
    t=>t.phaseScale.cases[0].rows[3].predicted[2]=0,
    t=>t.phaseScale.mixed.readings[2].loss=0,
    t=>t.phaseScale.mixed.readings[1].kick[7]=0,
    t=>t.phaseScale.locality.coefficients[11]=0,
    t=>t.materialSignal.cases[2].ordinary[1][1]++,
    t=>t.materialSignal.cases[3].confirmation[5].reverse(),
    t=>t.materialSignal.cases[1].six++,
    t=>t.materialSignal.cases[0].marked=0,
    t=>t.materialSignal.cases[0].rows[5].response[1]+=100,
    t=>t.materialSignal.cover.active++,
    t=>t.materialSignal.cover.weakest.lower++,
    t=>t.materialSignal.ordinary.rows[1].reported.turns[1]++,
    t=>t.materialSignal.ordinary.rows[0].unread.axis[0]=0,
    t=>t.materialSignal.ordinary.rows[2].reported.two=0,
    f=>f.protectedRoute.rows[0].veto++,
 f=>f.protectedRoute.rows[0].aliases--,
 f=>f.protectedRoute.rows[1].mean+=20000,
 f=>f.protectedRoute.rows[2].windows[2].floor+=100000,
 f=>f.protectedRoute.rows[3].windows[1].before[0]--,
 f=>f.protectedRoute.rows[3].counts[1]++,
 f=>f.protectedRoute.rows[0].trials[1].marked[2]=0,
 f=>f.protectedRoute.control.split[0][1]--,
    t=>t.bareReference.menu.trials[2][1]=.34,
    t=>t.bareReference.field[2].missing=-3,
    t=>t.bareReference.field[1].work=0,
    t=>t.bareReference.capacity.margin*=2,
    t=>t.bareReference.capacity.width_to_tie=0,
    t=>t.bareReference.alternative.span=.18,
    t=>t.bareReference.parity.replaced[0]=.5,
    t=>t.bareReference.parity.same[1]=.2,
    free=>free.chargeClock.cross.direct.gates[1].echo.reverse(),
 free=>free.chargeClock.cross.price=0,
 free=>free.chargeClock.cases[0].sharp.reverse(),
 free=>free.chargeClock.cross.bands[10].read[0]=free.chargeClock.unit,
 free=>free.chargeClock.cases[1].samples[1][3]=0,
 free=>free.chargeClock.cases[3].bands[2].predicted=0,
 free=>free.chargeClock.cases[4].bands[9].bills[5]=0,
 free=>free.chargeClock.cross.half.reverse(),
 free=>free.chargeClock.cases[0].samples[1][4]=free.chargeClock.cases[0].samples[1][0],
    t=>t.localCurrent.compact.pulses[2][0]='0',
    t=>t.localCurrent.compact.transfer[3][2]='1',
    t=>t.localCurrent.compact.contacts[4].patterns[0].corrected[1]--,
    t=>t.localCurrent.compact.contacts[3].patterns[0].plain[0]=1,
    t=>t.localCurrent.compact.contacts[1].patterns[0].corrected_counts[1][1]=0,
    t=>t.localCurrent.front.sources[1].arrived[1]++,
    t=>t.localCurrent.late[4].share=0,
    t=>t.localCurrent.compact.work[4].lower='1/2',
    t=>t.localCurrent.compact.contacts[0].archived=0,
    t=>t.localCurrent.compact.trials.lower++,
    t=>t.pairedDelivery.single.driven[1]=.5,
    t=>t.pairedDelivery.missed_pulse.gap=0,
    f=>f.passiveGroups.forms[4].occupation+=20000,
 f=>f.passiveGroups.forms[1].bridge[0]++,
 f=>f.passiveGroups.rows[5].after.pop(),
 f=>f.passiveGroups.rows[0].parts[1][0]++,
 f=>f.passiveGroups.rows[3].change='0',
 f=>f.passiveGroups.witness[1].floor++,
 f=>f.passiveGroups.control.partners[1][2]--,
 f=>f.passiveGroups.witness[3].output[0]++,
    t=>t.groupInertia.cases[1].blocks[0].rows[3].trace[0]=0,
    t=>t.groupInertia.cases[4].companion=15,
    t=>t.groupInertia.cases[5].moves.pop(),
    t=>t.groupInertia.cases[3].blocks[0].rows[1].radiation=0,
    t=>t.groupInertia.shell.high[1]=.95,
    t=>t.groupInertia.rigid.fixed_negative=80,
    t=>t.groupInertia.rigid.choices[0][1][0]=19,
    t=>t.groupInertia.cases[0].blocks[1].weak[2]=32,
    free=>free.intrinsicWork.degree++,
 free=>free.intrinsicWork.initial_bills[1][0]=0,
 free=>free.intrinsicWork.rows[2].predicted.reverse(),
 free=>free.intrinsicWork.rows[6].half_continue=0,
 free=>free.intrinsicWork.rows[1].control[1]=free.intrinsicWork.rows[1].observed[1],
 free=>free.intrinsicWork.rows[4].held_bills.reverse(),
 free=>free.intrinsicWork.control_score=0,
 free=>free.intrinsicWork.gap=free.intrinsicWork.floor,
 free=>free.intrinsicWork.weight_limit=1,
    t=>t.terminalLine.certificate.weights[3]++,
    t=>t.terminalLine.certificate.pairs[1]='4/5',
    t=>t.terminalLine.contacts[1].patterns[0].ages[1].zero.one++,
    t=>t.terminalLine.contacts[5].patterns[0].ages[2].centre.score=0,
    t=>t.terminalLine.contacts[9].patterns[0].ages[0].marked.upper=0,
    t=>t.terminalLine.contacts[10].patterns[0].sine[0][2]=0,
    t=>t.terminalLine.contacts[0].archived=0,
    t=>t.terminalLine.certificate.complement='1/4',
    t=>t.terminalLine.contacts[3].patterns[0].ages[1].plain.flags=2,
    t=>t.terminalLine.family=10,
    t=>t.recoilAccount.layouts[1].extra_upper.after_error=-1,
    t=>t.terminalLine.two.hits=0,
    f=>f.freeGroups.rows[1].change='0',
 f=>f.freeGroups.rows[3].options--,
 f=>f.freeGroups.candidate_slots[0].pop(),
 f=>f.freeGroups.aliases[1].pop(),
 f=>f.freeGroups.signals[2].means[1]+=.01,
 f=>f.freeGroups.projector[0][1]='1/5',
 f=>f.freeGroups.shifted.visibility[0]=.5,
 f=>f.freeGroups.bound.window++,
    t=>t.recoilAccount.layouts[0].records[0].banks[2].driven[1][1]=.5,
    t=>t.recoilAccount.layouts[1].records[0].banks[1].idle[0]=0,
    t=>t.recoilAccount.layouts[0].records[1].banks[0].error=0,
    t=>t.recoilAccount.layouts[0].paths[1].weight='41/1584',
    t=>t.recoilAccount.layouts[1].helper.pop(),
    t=>t.recoilAccount.layouts[1].resistance='552/1170',
    t=>t.recoilAccount.layouts[1].two_upper=.3,
    t=>t.recoilAccount.layouts[1].critical=.3,
    free=>free.phaseResponse.pairs=325,
 free=>free.phaseResponse.counts.registered[0]++,
 free=>free.phaseResponse.detuning.reverse(),
 free=>free.phaseResponse.powers[2]=0,
 free=>free.phaseResponse.rows[2].switch=free.phaseResponse.rows[2].native,
 free=>free.phaseResponse.rows[3].flight=free.phaseResponse.rows[3].reader,
 free=>free.phaseResponse.rows[1].one.reverse(),
 free=>free.phaseResponse.fails.common.reverse(),
 free=>free.phaseResponse.missed_shear=0,
 free=>free.phaseResponse.limit=1,
    t=>t.wholeOpening.contacts[0].archived=0,
    t=>t.wholeOpening.certificate.leak='1/2',
    t=>t.wholeOpening.limit++,
    t=>t.wholeOpening.contacts[1].through_two++,
    t=>t.wholeOpening.contacts[0].patterns[0].records[0].counts[1]--,
    t=>t.wholeOpening.contacts[2].patterns[0].records[3].bounds[3]=0,
    t=>t.wholeOpening.contacts[2].patterns[0].records[3].sign.reverse(),
    t=>t.wholeOpening.contacts[3].patterns[0].marked[0]=0,
    t=>t.wholeOpening.contacts[3].patterns[0].flip_failures=0,
    t=>t.wholeOpening.contacts[4].patterns[0].frozen_votes=0,
    f=>f.collectiveCharge.cases[1].initial.reverse(),
 f=>f.collectiveCharge.cases[0].hits.pop(),
 f=>f.collectiveCharge.cases[0].noisy+=.01,
 f=>f.collectiveCharge.lower[3][0]++,
 f=>f.collectiveCharge.signals[2].products[1]-=.001,
 f=>f.collectiveCharge.signals[4].moduli[1]=1,
 f=>f.collectiveCharge.assignments[0][1].reverse(),
 f=>f.collectiveCharge.controls.parts[0]++,
    t=>t.upperCost.assay.upper[1][2]=-1,
    t=>t.upperCost.assay.colours[1][0][3]='1/6',
    t=>t.upperCost.field.calibration=.7,
    t=>t.upperCost.field.miss=.01,
    t=>t.upperCost.requirement.needed=4,
    t=>t.upperCost.requirement.max_plus=.8,
    t=>t.upperCost.requirement.guarantee[1]=.006,
    t=>t.upperCost.alternatives[1].responses[1].sharp_plus=.5,
    free=>free.sourceScale.visitor_contact.reverse(),
 free=>free.sourceScale.work.reverse(),
 free=>free.sourceScale.lines[12]=0,
 free=>free.sourceScale.gain[0]=1,
 free=>free.sourceScale.signs[7].clicks++,
 free=>free.sourceScale.signs[4].lower=0,
 free=>free.sourceScale.stay.reverse(),
 free=>free.sourceScale.tests[2].altered=free.sourceScale.tests[2].observed,
 free=>free.sourceScale.tests[3].visitor.reverse(),
 free=>free.sourceScale.certificate.frame_pp12++,
    t=>t.binary.all.no_click[0]+=.01,t=>t.binary.native.single_dark_min+=.01,
    t=>t.change.families['14_neutral'].changes[0][2]++,
    t=>t.delay.records[0].cases.registered.click['3'][1]*=.9,
    t=>t.delay.records[1].cases.planted.broad_click[0]+=.001,
    t=>t.work.work_half=.42,t=>t.lines.contacts[1].observed.two[2]*=2,
    t=>t.visit.all.mean_success*=10,t=>t.visit.levels[1].frozen[2].over_94++,
    t=>t.barrier.common.schedule[0]=0,t=>t.barrier.positive.counts.neutral_moves=0,
    t=>t.rest.floors.connected.records[3].minimum_lo++,t=>t.rest.spectrum.far[0].external++,
    t=>t.crossing.comparisons[0].angles[9]+=.001,t=>t.crossing.schedule[1].finite+=.001]) {
    const t=load();
    corrupt(t);
    assert.throws(()=>verifyFreeTests(t));
  }
  console.log('Verified equal visits, local barriers, whole product prices and 128 phase readings. Verified binary readings, charge changes and passive delays. Checked paired launches, the exact prices and 233-wait bound. Verified the local contact, relocation limits, reference reversal and charged outcomes. Checked source directions, controlled motion, mixed limits, joint response and staggered readings. Verified hidden sources, bounded work, impulse response and charge standards. Verified calibrated packet sources, phase decoding, pair prices, clocks and inventory controls. Verified two-copy signals, joint comparisons, opposite partners and native absorption controls. Checked local meters, separation prices, partner work and charge returns. Checked four ordinary outcomes, local inputs, distant returns and active openings. Checked the ordinary launch, colour sources, stationary clocks and line strengths. Checked missing colours and all 220 question triples. Checked private launches, energy isolation, single-pair signals and joint work. Checked public launches, neutral loss, site and pair prices and protected transfers. Checked two ordinary returns, matched bookings, directional readings and delayed work. Checked detection before reset, carried groups, regional field work and the price crossing. Checked timed pulses, moving companions, regional prices and closed exchanges. Checked both parities, neutral replacements, compensated prices and hidden phases. Checked material signal recovery, protected exchanges, receiver work and charge clocks. Checked pulse extraction, disjoint protection, paired work and source frequencies. Checked terminal occupancy, free groups, projected field prices and nonlinear phase controls. Checked joint openings, charge locations, upper prices and source phase. Rejected 483 corruptions.');
}
