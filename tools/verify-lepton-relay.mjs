// Reconstruct the six prepared directions and work columns, separately from the browser calculation.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {compareRelay, gapFraction, laboratory} from "../docs/LSS/lepton-relay.js";

const data = new URL("../docs/LSS/data/", import.meta.url);
const record = JSON.parse(readFileSync(new URL("charged-lepton-relay.json", data)));
const reference = JSON.parse(readFileSync(new URL("charged-lepton-identification.json", data)));
const {layout, collider, connected, flags, all_binary_gains: census} = record;
assert.equal(layout.release, reference.release);
assert.equal(layout.manifests[reference.run], reference.manifest_sha256);
assert.equal(collider.wasm_sha256, reference.wasm_sha256);
assert.equal(collider.reader_sha256, reference.electric_reader_sha256);
const words = layout.upper_triples;
assert.equal(words.length, 35);
const source = collider.source_amplitudes_times_sqrt_eight;
const costs = words.map(word => layout.distal.reduce((sum, branch, k) => {
  const lower = branch.filter(j => !word.includes(j)).length;
  return sum + (3 * lower - layout.offsets[k]) ** 2;
}, 0));
assert.deepEqual(costs, collider.active_costs);
// Flip all weak positions and the probe. On this balanced layout each active
// word has the same electric price after the flip, including outside the six lines.
for (const [i, word] of words.entries()) {
  const neutral = layout.distal.reduce((sum, branch, k) => {
    const lower = branch.filter(j => word.includes(j)).length;
    return sum + (3 * lower - layout.offsets[k]) ** 2;
  }, 0);
  assert.equal(neutral, costs[i]);
}
const all = Array.from({length: 7}, (_, b) => Array.from({length: b}, (_, a) => [a, b])).flat();
const choices = {connected: connected.active_pairs, two: [[0,4], [5,6]], all};
const number = x => {
  const [n,d = 1] = String(x).split("/").map(Number);
  return n / d;
};
for (const probe of record.neutral_probes) {
  const squareSum = readings => readings.reduce((sum, e) => sum + e * e, 0);
  const difference = squareSum(probe.after) - squareSum(probe.before);
  assert.equal(difference, probe.neutral_exterior_squares - collider.common_exterior_squares);
  assert.equal(difference / 36, number(probe.shift));
  assert.ok(Math.abs(1 / (1 + (difference / 36) ** 2) - number(probe.maximum)) < 1e-12);
}
const norm = x => x.reduce((n, v) => n + v * v, 0);
function swap(x, a, b) {
  return words.map(w => {
    const key = w.map(i => i === a ? b : i === b ? a : i).sort().join("");
    return x[words.findIndex(t => t.join("") === key)];
  });
}
function select(x, a, b, odd) {
  return swap(x, a, b).map((v, i) => (x[i] + (odd ? -v : v)) / 2);
}
function prepare(x, [a, b]) {
  return select(select(x, 0, 4, a), 5, 6, b);
}
assert.equal(norm(source), 8);
const columns = [];
for (const {tag, swap_03, probability, second_direction_conditional} of flags.preparations) {
  const first = prepare(swap_03 ? swap(source, 0, 3) : source, tag);
  const second = select(select(first, 1, 3, true), 1, 2, false);
  assert.equal(norm(first) / norm(source), number(probability));
  assert.equal(norm(second) / norm(first), number(second_direction_conditional));
  for (const x of [first, second]) {
    if (tag[0] === tag[1]) {
      const switched = prepare(swap(x, 4, 5), tag.map(v => 1 - v));
      assert.equal(norm(switched) / norm(x), 3 / 4);
    }
    for (const y of columns) assert.equal(y.reduce((s,v,i) => s + v*x[i],0), 0);
    columns.push(x);
  }
}
assert.equal(columns.length, 6);
for (const [setting, pairs] of Object.entries(choices)) {
  const {lines, fraction} = compareRelay(record, setting, 0, false);
  assert.equal(fraction, setting === "all" ? null : 0.5);
  if (setting === "connected") assert.deepEqual(lines, connected.absolute_c4);
  for (const [j, x] of columns.entries()) {
    const work = x.map((v, i) => v * (costs[i] + collider.common_exterior_squares));
    for (const pair of pairs) select(x, ...pair, true).forEach((v, i) => {work[i] += 36*v;});
    const line = number(lines[Math.floor(j / 2)]);
    assert.ok(work.every((v, i) => Math.abs(v - x[i] * 36 * line) < 1e-12));
  }
  for (let q = 0; q <= 4; ++q) {
    const actual = compareRelay(record, setting, q, false).returns;
    const copied = compareRelay(record, setting, q, true).returns;
    for (const [i, test] of record.phase_tests.entries()) {
      const expected = setting === "all" || q === 0 || q === 4 ? 1 :
        number(test.returns_at_pi_over_two_and_pi[q === 2 ? 1 : 0]);
      assert.ok(Math.abs(actual[i].probability - expected) < 1e-12);
      assert.equal(copied[i].probability, 5 / 8);
    }
  }
}
assert.equal(census.total, 2 ** 21);
assert.equal(census.three_double_orbits.reduce((n, r) => n + r.count, 0), 108);
assert.equal(census.six_with_three_double_lines, 108);
for (const {lines} of census.three_double_orbits) assert.equal(gapFraction(lines.map(number)), 0.5);
assert.deepEqual(laboratory.map(x => x.toFixed(8)), ["0.05918764", "0.05919364"]);
console.log("Verified six charged directions, three work settings, 60 return probabilities and the recorded 108-setting gap comparison.");
