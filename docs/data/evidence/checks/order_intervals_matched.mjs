#!/usr/bin/env node
// Compare the credited-supplier and all-consultation orders on matched journal intervals.
// Levels 1, 3 and 4, the eight seeds 2026120113 to 2026120120, owners 0, 3, N/4, N/2 and N-1, tips 8, 12 and 16.
// The pinned modules of commit 1b9758b644a0da8408e3016a0f63827647534f6b are loaded from --native-dir and checked by
// SHA-256. --manifests holds the registered release manifests of Levels 1, 3 and 4; --registered holds the
// independent Python counts of the registered credited intervals (order_intervals_check.py).
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';

const {values} = parseArgs({options: {output: {type: 'string'}, 'native-dir': {type: 'string'},
  manifests: {type: 'string'}, registered: {type: 'string'}}});
if (!values.output || !values['native-dir'] || !values.manifests || !values.registered)
  throw Error('Supply --native-dir DIRECTORY --manifests DIRECTORY --registered FILE.json --output OUTPUT.json.');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const source = {commit: '1b9758b644a0da8408e3016a0f63827647534f6b', files: {
  'native-preparation.js': 'f9237f597def927d38e59119106f3dc833ffd17a07743161613564a35e65fed6',
  'native-settlement.js': '7bd692b9b90cf0adfe6db1a13e312921e8e8742a1aa9a33de92792a05780b56c',
  'causal-set.js': '0634517d1292858762860dd4e4392dddc95a2f5d69a20031c44846055a949532',
  'whole-sphere.js': '6dc15e5caa1d1525ed6de7e2e799b5001f9644f5be9f472c3cc607380afe34c3',
  'sphere-geometry.js': '6f9fee813ea1e3665991391be7ca8934a71d87e36f6ccf8a54224ab68dc45bdf',
  'sphere-frame.js': '4a71efb45a73dc566d33c6e50009900f95ee7dc16f7dbeee9fe1f661f537efb0'}};
const referenceOrders = JSON.parse(readFileSync(values.registered));
const registeredSeed = 2026120113;
const rules = ['credited', 'consultations'];
const levels = [1, 3, 4];
const tips = [8, 12, 16];
const registeredManifestHashes = {
  1: 'af8af2c44fbe1e488c101cc5c00c36b556d5525c22e1cf24106615b139a4c7f3',
  3: '3d219cfc680b34b9ac5a66d3b6e870b5d0a23f1e7370322791dee0dac3801135',
  4: 'c2a013ac6c3938ee4dbab0f85574ebc0a70fc56f27e40c41aec6dae0c574fae6',
};
const rows = [];

// Independently extract the interval from the whole-sphere direct dependencies.
// Native orderStatistics uses packed past/future intersections on a local history.
// This check counts each intermediate vertex in the global graph by traversals.
function checkInterval(all, local, members, owner, tip, stats) {
  const first = all.id(owner, 0), last = all.id(owner, tip);
  const past = new Set([last]);
  for (const x of past) {
    for (let q = all.parentStart[x]; q < all.parentStart[x + 1]; q++) past.add(all.parents[q]);
  }
  assert.ok(past.has(first));
  const descendants = new Set([first]);
  for (const x of [...past].sort((a, b) => a - b)) {
    for (let q = all.parentStart[x]; q < all.parentStart[x + 1]; q++) {
      if (descendants.has(all.parents[q])) { descendants.add(x); break; }
    }
  }
  descendants.delete(first);
  descendants.delete(last);
  const selected = [...descendants].sort((a, b) => a - b);
  assert.deepEqual(selected, Array.from(members, x => all.id(local.offsetOf(x), local.version[x])));
  const index = new Map(selected.map((x, i) => [x, i]));
  const futures = selected.map(() => new Set());
  for (let i = selected.length - 1; i >= 0; i--) {
    const x = selected[i];
    for (let q = all.childStart[x]; q < all.childStart[x + 1]; q++) {
      const child = index.get(all.children[q]);
      if (child === undefined) continue;
      futures[i].add(child);
      for (const y of futures[child]) futures[i].add(y);
    }
  }
  const counts = [];
  for (const later of futures) {
    const between = new Uint32Array(selected.length);
    for (const z of later) for (const y of futures[z]) between[y]++;
    for (const y of later) counts[between[y]] = (counts[between[y]] ?? 0) + 1;
  }
  assert.deepEqual(Array.from(counts, x => x ?? 0), stats.intervals);
}


function endpointSummary(wiring, all, readers) {
  const top = new Int32Array(wiring.size);
  for (let x = 0; x < all.size; x++) top[all.owner[x]] = all.version[x];
  const componentSize = new Int32Array(wiring.size);
  for (let i = 0; i < wiring.size; i++) {
    if (componentSize[i]) continue;
    const seen = new Set([i]);
    for (const u of seen) for (let slot = 0; slot < 3; slot++) {
      const v = wiring.peers[3*u + slot];
      if (v >= 0) seen.add(v);
    }
    for (const u of seen) componentSize[u] = seen.size;
  }
  const range = xs => xs.length ? [Math.min(...xs), Math.max(...xs)] : [];
  return {productive: range(readers.map(i => top[i])), remoteOrigins: range(readers.map(i => componentSize[i] - 1))};
}

const working = resolve(values['native-dir']);
for (const [name, digest] of Object.entries(source.files))
  assert.equal(sha256(readFileSync(join(working, name))), digest, 'Native module differs from source pin: ' + name);
const load = file => import(pathToFileURL(join(working, file)));
const {enrolledSphere} = await load('native-preparation.js');
const {nativeRegion, settle} = await load('native-settlement.js');
const {canonicalSet, causalSet, scopeEvents, orderStatistics, orderAxioms, myrheimMeyer} = await load('causal-set.js');
for (const level of levels) {
  const raw = readFileSync(join(values.manifests, `registered_manifest_level${level}.json`));
  const manifest = JSON.parse(raw);
  assert.equal(manifest.release, '20261203-electric-seams-v1');
  assert.equal(manifest.seed, registeredSeed);
  assert.equal(sha256(raw), registeredManifestHashes[level]);
  for (let seed = registeredSeed; seed <= registeredSeed + 7; seed++) {
    const {wiring} = enrolledSphere({level, seed});
    const {strict, quiet, abstained, formed} = settle(nativeRegion({level, seed}));
    const readers = [];
    for (let i = 0; i < wiring.size; i++) if (formed[i] === 2) readers.push(i);
    assert.equal(readers.length, 2 * strict);
    const row = {level, seed, strict, quiet, abstained, readers: readers.length, directEdges: {}, intervals: []};
    for (const rule of rules) {
      const all = canonicalSet(wiring, {rule});
      row.directEdges[rule] = all.parents.length;
      if (rule === 'credited') {
        row.events = all.size;
        Object.assign(row, endpointSummary(wiring, all, readers));
      } else {
        assert.equal(all.size, row.events);
      }
      if (level === 1) {
        if (seed === registeredSeed && rule === 'consultations') {
          const members = Int32Array.from({length: all.size}, (_, i) => i);
          assert.equal(orderStatistics(all, members, {keep: false}).ordered, 159908);
        }
        continue;
      }
      const owners = [0, 3, wiring.size / 4, wiring.size / 2, wiring.size - 1];
      for (const owner of owners) {
        const past = causalSet(wiring, owner, {tip: tips.at(-1), rule});
        for (const tip of tips) {
          assert.ok(tip <= past.tip, 'Specified endpoint does not exist');
          const members = scopeEvents(past, {tip, scope: 'interior'});
          const stats = orderStatistics(past, members, {keep: true, spectrum: true});
          checkInterval(all, past, members, owner, tip, stats);
          const {events, ordered, orderingFraction, intervals} = stats;
          assert.equal(orderAxioms(past, members, {pairwise: false}).orderedPairs, ordered);
          assert.equal(intervals.reduce((p, v) => p + v, 0), ordered);
          assert.equal(intervals[0], stats.links);
          if (seed === registeredSeed && rule === 'credited' && referenceOrders.protocol.tips.includes(tip)) {
            const independent = referenceOrders.rows.find(x => x.level === level && x.owner === owner && x.tip === tip);
            assert.equal(independent.interior_events, events);
            assert.equal(independent.ordered_pairs, ordered);
            assert.deepEqual(independent.interval_abundance, intervals);
          }
          row.intervals.push({rule, owner, tip, events, ordered, orderingFraction,
            dimension: myrheimMeyer(orderingFraction), abundance: intervals});
        }
      }
    }
    rows.push(row);
  }
}
writeFileSync(values.output, JSON.stringify({release: '20261203-electric-seams-v1', commit: source.commit,
  manifestHashes: registeredManifestHashes, protocol: {levels, tips, rules, seeds: [registeredSeed, registeredSeed + 7],
    owners: '0, 3, N/4, N/2, N-1', scope: 'Home-to-version open interval; all ordered pairs of interior events. A_m counts pairs with m strictly intervening events.'}, rows}, null, 1) + '\n');
