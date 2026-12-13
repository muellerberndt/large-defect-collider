// From the repository root run node docs/LSS/v4-particles-test.mjs.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { checkRecords, report, recordURL } from './v4-particles-data.js';
import { decodeHistory } from './v4-player-kernel.js';

const data = checkRecords(await decodeHistory(await readFile(recordURL)));
const bad = structuredClone(data);
bad.examples[0].booked[1] += 1;
assert.throws(() => checkRecords(bad), /Unmatched trial/);
const result = report(data);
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
      Number(['charged-leptons', 'neutrinos'].includes(row.id) && omitted !== 'Primary repair') +
      Number(row.id === 'charged-leptons' && omitted !== 'Booked charge transfer');
    assert.equal(row.score, points);
    const higher = new Set(standings.filter((s) => s.score > points).map((s) => s.score));
    assert.equal(row.rank, 1 + higher.size);
    assert.ok(!row.passed.includes('Species'));
  }
}
console.log(
  'Checked the 39 source triples, 78 release comparisons, 30 targets, 13 groups and all omitted-design rankings.',
);
