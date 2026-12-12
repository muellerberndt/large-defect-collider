#!/usr/bin/env node
// Join archived taps and replay receipts by oriented contact, face and shot.
// Use --rer PATH for a non-sibling observer-patch-holography checkout.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gunzipSync } from 'node:zlib';

const {
  values: { verify, rer, help },
} = parseArgs({
  options: { verify: { type: 'boolean' }, rer: { type: 'string' }, help: { type: 'boolean' } },
});
if (help) {
  console.log(
    'node tools/build-reading-dossiers.mjs [--verify] [--rer PATH]\nJoin local Level 202 receipts with the two compressed arrays in an adjacent observer-patch-holography repository. Pass --rer PATH for a different checkout. By default this writes dossiers.json. Use --verify for a byte comparison without writing.',
  );
  process.exit(0);
}
const root = fileURLToPath(new URL('../', import.meta.url));
const data = join(root, 'docs/LSS/data/observer-readings');
const directory = 'model/candidate_laws/reciprocal_seam/particles/observer_census/free_field/rest_term';
function sourceRoot() {
  if (rer) return resolve(rer, directory);
  let dir = dirname(root);
  while (dir !== dirname(dir)) {
    for (const name of ['reverse-engineering-reality', 'observer-patch-holography']) {
      const path = join(dir, name, directory);
      if (existsSync(path)) return path;
    }
    dir = dirname(dir);
  }
  throw Error('Pass --rer PATH with the path to observer-patch-holography');
}
const source = sourceRoot();
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const inputs = {};
function read(name, expected) {
  const native = name.endsWith('.gz');
  const bytes = native ? gunzipSync(readFileSync(join(source, name))) : readFileSync(join(data, name));
  const hash = sha(bytes);
  if (expected) assert.equal(hash, expected, name);
  inputs[native ? directory + '/' + name : name] = hash;
  return JSON.parse(bytes);
}
const run = 'level202-r7904';
const release = '20261203-electric-seams-v1';
const manifest_sha256 = 'c13ed79a95c83f92dfc2f181ffbe23c0950550cdb9551cc4770e94538aed1cac';
const spectrum = read('spectrum.json'),
  rest = read('rest.json'),
  flat = read('flat.json'),
  counts = read('pair-counts.json');
for (const receipt of [spectrum, rest, flat, counts]) {
  assert.equal(receipt.manifest_sha256, manifest_sha256);
  assert.equal(receipt.run, run);
  assert.equal(receipt.release, release);
}
const engine_sha256 = sha(readFileSync(join(root, 'docs/LSS/sphere-field.js')));
for (const receipt of [spectrum, rest, flat]) assert.equal(receipt.engine_sha256, engine_sha256);
assert.equal(spectrum.pairs_sha256, rest.pairs_sha256);
assert.equal(flat.patches_json_sha256, rest.patches_uncompressed_sha256);
assert.equal(flat.mu, rest.rest_term);
assert.equal(rest.rest_term, '0');
assert.equal(rest.propagation, '1/9');
assert.equal(flat.a, rest.propagation);
const rows = read('pairs.json', spectrum.pairs_sha256);
const patches = read('patches.json.gz', rest.patches_uncompressed_sha256);
const records = read('records.json.gz', rest.records_uncompressed_sha256);
for (const list of [records, patches, rest.rows, rows]) assert.equal(list.length, counts.pairs);
const ascending = (x, y) => x - y;
const idOf = ([a, b]) => a + '-' + b;
const contact = ([x, , , y]) => idOf([x, y].sort(ascending));
const initial = new Map(),
  groups = new Map(),
  byContact = new Map(),
  activeContacts = new Set();
function entropy(counts) {
  const total = counts.reduce((a, b) => a + b, 0);
  return counts.reduce((h, n) => h - (n / total) * Math.log2(n / total), 0);
}
const frequencies = {};
for (const [index, row] of rows.entries()) {
  const [a, b, , , , , x, , edges] = row;
  frequencies[x] = (frequencies[x] ?? 0) + 1;
  const cluster = new Set([...(groups.get(a) ?? [a]), ...(groups.get(b) ?? [b])]);
  for (const f of cluster) groups.set(f, cluster);
  for (const edge of edges) {
    const key = contact(edge);
    if (!byContact.has(key)) byContact.set(key, []);
    byContact.get(key).push(idOf(row));
    if (edge[6]) activeContacts.add(key);
  }
  const p = patches[index];
  for (const [i, [offset]] of p.taps.entries()) {
    if (initial.has(offset)) assert.equal(initial.get(offset), p.before[i]);
    initial.set(offset, p.before[i]);
  }
}
const openingDistribution = {
  unit: 'Signed shot 0 projection in e/3 for one uniformly selected support pair. Overlapping comparisons are retained.',
  counts: frequencies,
  entropyBits: entropy(Object.values(frequencies)),
  sampleSize: rows.length,
};

// Check the rank and equation D = S/9 exactly on the two opening rows.
const fraction = (s) => {
  const [n, d = 1n] = s.split('/').map(BigInt);
  return [n, d];
};
const mul = ([n, d], [u, v]) => [n * u, d * v];
const equal = ([n, d], [u, v]) => n * v === u * d;
function openingRank(rows) {
  const [[s, t], [r, u]] = rows.map((row) => row.map(fraction));
  if (!equal(mul(s, u), mul(t, r))) return 2;
  return Number([s, t, r, u].some(([n]) => n !== 0n));
}
const pairs = {};
const seen = new Set();
let active = 0,
  cancelled = 0,
  witnessCount = 0;
for (const [index, row] of rows.entries()) {
  const [a, b, lambda, shared, ka, kb, opening, witnesses, edges] = row;
  const id = idOf(row);
  assert(!pairs[id] && a < b);
  const p = patches[index],
    record = records[index];
  const [f, g, rank, n2, n3, example, matched, comparisons] = rest.rows[index];
  assert(p.complete);
  assert.deepEqual([f, g], [a, b]);
  assert.deepEqual(p.ids.slice(0, 2), [a, b]);
  assert.deepEqual(p.corners.slice(0, 2), [ka, kb]);
  assert.equal(p.left.filter((f) => f < 2).length, edges.length);
  assert.equal(rank, openingRank(comparisons.slice(0, 2)));
  for (const [s, , d] of comparisons)
    assert(equal(mul(fraction(rest.propagation), fraction(s)), fraction(d)));
  const contributors = [],
    sharedSeams = [];
  let possible = [0];
  const seams = edges.map((edge, i) => {
    const [x, slot, port, y, reverse, back, e, c, strict] = edge;
    const tap = p.taps[i];
    assert.deepEqual([x, slot, port, y, reverse, back], tap.slice(0, 6));
    assert.equal(strict, tap[8]);
    assert.equal(e, p.e[i]);
    const left = p.ids[p.left[i]],
      right = p.ids[p.right[i]];
    assert(left && right);
    const weight = (f) => (f === a ? kb / Math.min(ka, kb) : f === b ? -ka / Math.min(ka, kb) : 0);
    assert.equal(weight(left) - weight(right), c);
    assert(
      slot >= 0 &&
        slot < 3 &&
        reverse >= 0 &&
        reverse < 3 &&
        port >= 0 &&
        port < 12 &&
        back >= 0 &&
        back < 12,
    );
    const pre = initial.get(x),
      peer = initial.get(y);
    assert(Number.isInteger(pre) && Number.isInteger(peer));
    seen.add(x);
    seen.add(y);
    if (strict) {
      assert.deepEqual([pre, peer].sort(ascending), [-3, 0]);
      assert.deepEqual([pre + e, peer - e].sort(ascending), [-3, 0]);
      possible = possible.flatMap((v) => [v - c * pre, v + c * (-3 - pre)]);
    }
    const also = byContact.get(contact(edge)).filter((k) => k !== id);
    if (also.length) sharedSeams.push({ seam: i, also });
    if (e) {
      assert.equal(strict, 1);
      contributors.push({ seam: i, term: c * e, also });
    }
    return [...edge, left, right, pre, peer, tap[6], tap[7]];
  });
  assert.equal(
    contributors.reduce((s, r) => s + r.term, 0),
    opening,
  );
  const histogram = [...new Set(possible)]
    .sort(ascending)
    .map((x) => [x, possible.filter((v) => v === x).length]);
  assert.deepEqual(
    histogram.map(([x]) => x),
    witnesses.map(([x]) => x).sort(ascending),
  );
  assert.deepEqual(
    record.shots.map(([k, x]) => [Number(x[0]), k]),
    witnesses,
  );
  assert.equal(record.shots.find(([k]) => k === 0)[1][0], String(opening));
  // Compare exact projected series against the finite recurrence.
  for (const [, series] of record.shots) {
    assert.equal(series.length, 7);
    const samples = series.map(fraction);
    assert(equal(mul(samples[0], [BigInt(9 - lambda), 9n]), samples[1]));
    for (let j = 1; j < samples.length - 1; j++) {
      const [x, y] = samples[j - 1],
        [v, w] = samples[j + 1];
      assert(equal(mul(samples[j], [BigInt(18 - lambda), 9n]), [x * w + v * y, y * w]));
    }
  }
  witnessCount += record.shots.length;
  assert.deepEqual(record.sharp, matched);
  assert.equal(Boolean(matched), contributors.length > 0);
  if (matched) {
    const [src, dst, , yes, no] = matched;
    assert(edges[src][6] && !edges[dst][6] && yes !== no);
    assert(new Set([edges[src][0], edges[src][3], edges[dst][0], edges[dst][3]]).size === 4);
  }
  function receiver(step, n) {
    const samples = record.remote.filter(([, k]) => k === step);
    assert.equal(samples.length, n);
    const [i, , value] = samples[0],
      tap = p.taps[i];
    assert(!tap[6] && !tap[7] && value !== '0');
    return [...tap.slice(0, 6), value];
  }
  const near = receiver(2, n2),
    far = receiver(3, n3);
  assert.deepEqual(far, example);
  const status = opening ? 'active' : contributors.length ? 'cancelled' : 'quiet';
  if (opening) active++;
  if (status === 'cancelled') cancelled++;
  const aFit = rest.propagation,
    mu = rest.rest_term;
  pairs[id] = {
    id,
    faces: [a, b],
    group: [...groups.get(a)].sort(ascending),
    row: index,
    archive: { opening, seams },
    comparison: {
      status,
      contributors,
      ...(sharedSeams.length ? { sharedSeams } : {}),
      histogram,
      uniform_bits: entropy(histogram.map(([, n]) => n)),
    },
    geometry: { lambda, corners: [ka, kb], shared },
    replay: {
      rank,
      fit: rank === 2 ? { a: aFit, mu } : null,
      rows: comparisons.slice(0, 2),
      shots: record.shots,
      matched,
      radiansPerComparison: Math.acos(1 - lambda / 18),
    },
    calibration: { a: aFit, mu, rows: comparisons.slice(2), receivers: [n2, n3], near, far },
    unresolved: {
      species: null,
      restEnergy: null,
      occupation: null,
      spin: null,
      freeTransport: null,
      observer0Receipt: null,
    },
  };
}
assert.equal(active, counts.nonzero);
assert.equal(cancelled, counts.by_signal_and_nonzero_seams['0,2']);
assert.equal(witnessCount, rest.counts.witnesses);
assert.equal(activeContacts.size, counts.distinct_nonzero_strict_contacts);
assert.equal(new Set(groups.values()).size, counts.groups);
assert.equal(groups.size, flat.faces);
const result = {
  schema: 'oph.observer-census.dossiers.v1',
  release,
  run,
  manifest_sha256,
  engine_sha256,
  guide: {
    identity:
      'Key by release, run, manifest and id. Each id joins two face IDs in this chart. Each row is a comparison. Group lists all overlapping faces, with one independent difference fewer than faces. Distinct groups can share observers.',
    source:
      'row indexes pairs.json, rest.json rows and both uncompressed arrays in the observer-patch-holography repository. Array indices start at zero. Face IDs start at one. SHA-256 covers uncompressed bytes.',
    archive:
      'Native offsets, slot 0–2, port 0–11. Each shot 0 seam reports the outward electric change in e/3, opposite at its peer. Charges are before repair. The left and right face IDs and integer weights reconstruct the comparison. Opening is the weighted sum. Acquisition by observer 0 is untested.',
    comparison:
      'Active has a nonzero sum, cancelled has offsetting terms, quiet has no nonzero term. Contributors point to seam indices. The same unoriented contact occurs in the other pair IDs under also. If present, sharedSeams lists every repeated seam including those with zero reading. Histogram counts assignments of the two possible sharp outcomes at each strict seam on this support. uniform_bits assumes equal weight per local assignment. Neither histogram gives a particle distribution.',
    replay:
      'Matched incoming field, zero initial magnetic difference, fixed enrollment, no further current. c2 and c3 fix the area and alignment of comparisons. Each shot lists projected readings 0–6. Only the shot 0 opening uses archived values. Other shots witness each distinct sum locally at fixed repairs. The predicted angular rate arccos(1 − λ/18) applies to every direction, including silent openings.',
    fitting:
      'D = a S + μ t. The first two rows use the replay of shot 0 on both faces. A null fit means that these rows alone cannot separate a and μ. The calibration rows use supplied magnetic pulses on face A, its closed neighbourhood and an outside neighbour. μ is a dimensionless restoring coefficient.',
    matched:
      'When present, the replay changes one strict input inside the receiver dependency and compares step 1 to another shot. Source and receiver are indices into archive.seams. Else no matched trial was made.',
    calibration:
      'A separate pulse on A reaches disjoint contacts at comparisons 2 and 3. receivers gives their counts. near and far give one reading each. Reverse sign, blank and confined launch controls are in the source experiment. These are separate preparations from the opening.',
    unresolved:
      'Null records an unestablished property. The counts and fits provide no identification by themselves.',
  },
  columns: {
    seams: [
      ...spectrum.seam_columns,
      'left_face',
      'right_face',
      'from_initial_charge',
      'to_initial_charge',
      'from_any_strict',
      'to_any_strict',
    ],
    histogram: ['projection', 'assignments'],
    shots: ['shot', 'projection_series'],
    matched: rest.strict_columns,
    rows: rest.comparison_columns,
    near_and_far: [...flat.tap_columns, 'reading'],
  },
  inputs,
  openingDistribution,
  observers: seen.size,
  pairs,
};
// One comparison per line keeps diffs reviewable.
const { pairs: _, ...meta } = result;
const rendered =
  JSON.stringify(meta, null, 2).slice(0, -2) +
  ',\n  "pairs": {\n' +
  Object.entries(pairs)
    .map(([id, row]) => '    ' + JSON.stringify(id) + ': ' + JSON.stringify(row))
    .join(',\n') +
  '\n  }\n}\n';
const path = join(data, 'dossiers.json');
if (verify)
  assert(readFileSync(path, 'utf8') === rendered, 'dossiers.json differs from authenticated inputs');
else writeFileSync(path, rendered);
console.log({ pairs: rows.length, owners: seen.size, active, cancelled, witnessCount, openingDistribution });
