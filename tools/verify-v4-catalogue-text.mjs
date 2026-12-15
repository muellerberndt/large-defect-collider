#!/usr/bin/env node
// Statements of the v4 excitation catalogue that an audit of 15 December 2026 corrected must stay corrected:
// a declared or sampled value is never called measured, a calculation on copies is never called an archived
// record, a record count is never called a time, and the numbers the text quotes are those of the tables.
import assert from 'node:assert/strict';
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {decodeHistory} from '../docs/LSS/v4-player-kernel.js';
import {correlatedTotal} from '../docs/LSS/v4-collective.js';
import {census as leads, designs, groups, lightMarks, standings} from '../docs/LSS/v4-particles-data.js';

const read = (name) => readFileSync(new URL('../docs/LSS/' + name, import.meta.url), 'utf8');
const page = read('v4-catalogue-page.js'), layout = read('v4-catalogue-layout.js'), lookup = read('v4-catalogue.js'),
  collective = read('v4-collective.js'), energy = read('v4-energy.js'), particles = read('v4-particle-layout.js');
const data = (name) => JSON.parse(read('data/reciprocal_seam_v4/' + name));
const census = data('census.json'), information = data('information.json'), weak = data('weak.json'), measures = data('collective-measures.json');
const fmt = (n) => n.toLocaleString('en-US');

// 1. Phrases the audit removed, each with the reason.
const removed = [
  [page, 'Select a measured charge', 'a charge is the declared value of a sampled letter'],
  [page, 'time zero for observer 0', 'a load is no clock event'],
  [page, 'by version 13,952', 'the unit of observer 0’s journal is the entry'],
  [page, 'Every inverse restored', 'the stored return equals the primary value by the booked rule'],
  [page, 'A third reading after the inverse', 'no separate reading was taken'],
  [page, 'read a lower Z', 'Z names an analyser axis in that count'],
  [page, 'Duration excess', 'a stretch of a visit is a setting of the calculation'],
  [page, 'formation station', 'an undefined term'],
  [page, 'all 2,193,949 pairs recorded a strict opening', 'the rule forces that opening'],
  [page, 'Each strict repair contributes', 'the −e was the charge of the double'],
  [page, 'The archive contains 453,432 such links', 'the archive holds more bridges than the release tests use'],
  [page, 'What observers can distinguish', 'seven of the thirteen readings are calculations on copies'],
  [page, 'measurement table', 'the tables hold records and calculations'],
  [page, 'both negative singles', 'one name per letter: the lower'],
  [page, 'One negative unit', 'a total of −e is no letter'],
  [page, 'the neutral partner', 'one name per letter: the upper'],
  [collective, 'negative single', 'one name per letter: the lower'],
  [collective, 'neutral single', 'one name per letter: the upper'],
  [layout, 'What did the observer measure', 'the list holds records and calculations'],
  [layout, 'Checking the measurement tables', 'the tables hold records and calculations'],
  [lookup, 'Rest energy', 'no statement on a rest energy'],
  [lookup, 'inverse verified', 'the stored return equals the primary value by the booked rule'],
  [lookup, 'interior signal', 'the shape names a sum of orientation marks'],
  [collective, 'the charges left on the repairs after one sweep are correlated', 'a prediction on fresh copies'],
  [collective, 'measured joint and independent predictions', 'both probabilities are calculated'],
  [collective, 'have a separate trial', 'one calculation per pattern'],
  [collective, 'those dates', 'entries of a journal are no dates'],
  [collective, 'Each repair contributes', 'the −e was the charge of the double'],
  [energy, 'Duration excess', 'a stretch of a visit is a setting of the calculation'],
  [particles, 'Answered by a v4 record', 'two of the four designs are calculations on copies'],
  [particles, 'Measured lead', 'a lead can rest on a calculation'],
  [particles, 'What observers recorded', 'the column also holds calculated readings'],
  [particles, 'Every inverse restored', 'the stored return equals the primary value by the booked rule'],
];
for (const [text, phrase, why] of removed) assert.ok(!text.includes(phrase), 'returned: "' + phrase + '" (' + why + ')');

// 2. Every heading names the kind of its reading.
const kinds = [...page.matchAll(/^  (?:'([^']+)'|(\w+)): '[^']+',$/gm)].map((m) => m[1] ?? m[2]);
assert.deepEqual(kinds, ['Archived', 'Booked', 'Journal', 'Prepared', 'Simulated follow-up', 'Archive and new copies', 'Assessed']);
const used = [...page.matchAll(/\btag\('[^']+'(?:, '([^']+)')?\)/g)].map((m) => m[1] ?? 'Archived');
assert.ok(used.length >= 12, 'too few tagged headings: ' + used.length);
for (const k of used) assert.ok(kinds.includes(k), 'a heading uses the unknown kind ' + k);
assert.ok(page.includes("Tests 1, records of the homes tallied by us") && page.includes('Tests 2a, calculated on copies'));
assert.ok(collective.includes('Tests 1, tallied by us') && collective.includes('releases calculated on copies (Tests 2a)'));

// 3. The words of the catalogue are defined on the page.
for (const term of ['Owner, home, reporting', 'Load and letter', 'Slot, port, enrolled', 'Strict, quiet, seam', 'Change and U',
  'Booking', 'Face and footprint', 'Bridge and group', 'Triple A, H, B', 'Heard', 'Release, count, sweep', 'Calibrated visit'])
  assert.ok(layout.includes('<strong>' + term + '.</strong>'), 'no definition of ' + term);
assert.ok(layout.includes('id="v4-words"'));

// 4. Numbers that the text states in words equal the tables.
const r = 13952;
assert.equal(census.reporting, 1 + (3 * r * (r + 1)) / 2);                      // the owners within 13,952 links
assert.ok(layout.includes(fmt(census.reporting) + ' owners within 13,952 links'));
const unheard = information.observer0.reporting_without_arrival;
assert.equal(information.observer0.through, r);
assert.ok(layout.includes(fmt(unheard) + ' reporting owners had not been heard'));
assert.equal(information.rows.find((x) => x.id === 'observer0').n, census.reporting - unheard);   // heard by entry 13,952
assert.equal(weak.patterns.reduce((n, q) => n + q.count, 0), 1220408);
assert.equal(weak.patterns.filter((q) => q.isolated_footprints).reduce((n, q) => n + q.count, 0), 453432);
// The three domains of the footprint paragraph: complete footprints against all reporting contacts and bookings.
assert.ok(census.footprints.moving < census.primary.moving && census.footprints.third < census.booked.formed_third);
assert.ok(page.includes("fmt(f.moving) + ' of the ' + fmt(c.primary.moving)") && page.includes("fmt(f.third) + ' of the ' + fmt(c.booked.formed_third)"));
// Shares that the load section calls fixed by the preparation: 2/7, 2/7 and 3/7 of the reporting owners.
assert.deepEqual(information.substrate.charge_thirds, [0, 1, 1, 1, 0, -3, -3]);
assert.deepEqual(information.substrate.load_multiplicities, [1, 5, 1]);
// The declared table and the sampler fix the mean charge: five letters of a single sum to zero, a double holds −3 thirds.
const settled = information.comparisons.find((x) => x.id === 'settled_charge');
assert.deepEqual(settled.y_labels, ['-3', '0', '1']);
const thirds = settled.counts.reduce((n, row) => n + row[2] - 3 * row[0], 0);
assert.equal(settled.n, census.reporting);
assert.ok(Math.abs(thirds / settled.n + 3 / 7) < 1e-4, 'mean charge per home is no longer −e/7');
assert.ok(layout.includes('the prepared cut holds −e/7 per home on average'));
assert.ok(page.includes('A lower (−e) that leaves the issuer for a vacancy reads +3 there and −3 at the receiver'));
assert.equal(measures.counts.closed_tree, 134809);

// 5. A minus sign in a signed value is printed as a minus sign.
assert.ok(lookup.includes("String(n).replace('-','−')"));

// 6. What the run is: a part of the sphere, a schedule, a declared enrolment.
const root = (path) => new URL('../' + path, import.meta.url);
const runs = data('runs.json');
const owners = census.coverage.owners;
assert.equal(owners - census.reporting, 4032144);                                 // the buffer rings do not report
assert.equal((owners / (20 * 4 ** 202)).toExponential(1), '3.6e-115');
for (const text of ['a share of about 3.6 × 10⁻¹¹⁵', 'The exterior is left out', fmt(owners - census.reporting) + ' owners of the 96 buffer rings do not report',
  'The specification names this repetition a schedule assumption', 'Isolation, the starting fields, the alignment of the counts and the stops are supplied'])
  assert.ok(layout.includes(text), 'the scope no longer says: ' + text);
const ticks = runs.histories.map((h) => h.productive_ticks);
assert.deepEqual([ticks.length, Math.min(...ticks), Math.max(...ticks)], [7, 10237, r]);
assert.ok(layout.includes('seven receivers, which run to entries 10,237 to 13,952'));
const contacts = census.primary.strict + census.primary.quiet + census.primary.abstained;
assert.ok(Math.abs(census.primary.abstained / contacts - (1 - (15 / 16) ** 2)) < 1e-4, 'abstentions no longer follow the declared enrolment');
assert.ok(page.includes('12.1% of the contacts as the declared enrolment of 15 in 16 per end gives'));
// A booking is an operation of the schedule: the statuses of the reporting homes account for every single.
const status = census.terminal_status;
assert.equal(status.reduce((a, b) => a + b, 0), census.reporting);
assert.equal(census.reporting - status[2], 233583804);                            // singles of the reporting core
assert.ok(status[1] >= census.booked.total && status[1] + status[3] + status[4] + status[7] + status[8] === census.reporting - status[2]);
assert.ok(page.includes('A booking is an operation of the run’s schedule and no event of the settlement.'));
assert.ok(census.booked.formed_third >= census.controls.third_receipts_all_three_core && census.controls.third_receipts_all_three_core >= census.footprints.third);
// Regional totals follow independent draws of the declared sampler (three letters of five carry +e/3).
const sums = data('weak-sums.json');
for (const region of sums.regions) {
  const n = Object.values(region.observed).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(region.observed['0'] / n - (3 / 5) ** (3 * region.strict)) < 2e-3, 'neutral share left the rate of independent draws');
}
assert.ok(page.includes('Independent draws of the declared sampler') && page.includes('at the rate of independent draws within sampling error'));

// 7. The detailed catalogue: digests are printed, and the 39 calculated blocks are six preparations at two fields.
const built = (name) => readFileSync(root('docs/v4/' + name), 'utf8');
const receipts = JSON.parse(read('data/receipts.json')).files;
const detailed = built('reciprocal-seam-particle-catalogue.html');
const digests = [...detailed.matchAll(/download>([\w.-]+)<\/a> <span class="caption">SHA-256 <code>([^<]*)<\/code>/g)];
assert.equal(digests.length, 8);
for (const [, name, digest] of digests) assert.equal(digest, receipts['reciprocal_seam_v4/' + name], 'wrong digest printed for ' + name);
let pages = 0;
for (const name of readdirSync(root('docs/v4')).filter((x) => x.endsWith('.html'))) {
  const html = built(name).replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ');
  const shown = html.replace(/<[^>]+>/g, ' ') + ' ' + [...html.matchAll(/="([^"]*)"/g)].map((m) => m[1]).join(' ');
  assert.ok(!/\bundefined\b|\bNaN\b|\[object Object\]|\bInfinity\b/.test(shown), name + ' prints a missing value');
  pages++;
}
const bytes = readFileSync(root('docs/LSS/data/reciprocal_seam_v4/long_13952.json'));
const history = await decodeHistory(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
const first = [...new Set(history.examples.map((e) => e.panels[0]))];
const free = first.map((k) => history.panels[k].stops[history.stops.indexOf(4)][3]);
assert.equal(first.length, 6);
assert.deepEqual([Math.min(...free), Math.max(...free)].map((x) => (100 * x).toFixed(2)), ['86.70', '87.91']);
const entry = read('v4-particles.js');
assert.ok(entry.includes('In the six preparations that the 39 entries share') && entry.includes('86.70% to 87.91%'));
assert.ok(!entry.includes('measured signs') && !entry.includes('The return restored the starting link'));
assert.ok(particles.includes('The 39 entries share six preparations, each calculated at fields 0 and −1'));
assert.equal(new Set(history.examples.map((e) => e.panels.join())).size, 6);
assert.ok(history.examples.every((e) => e.panels.length === 2));

// 8. The Standard Model table: one sentence for the reading, one for what is open, and each says where it was read.
const sentences = (text) => (text.match(/[.?!](?=\s|$)/g) ?? []).length;
for (const g of groups) {
  assert.equal(sentences(g.reading), 1, g.id + ': the reading is not one sentence');
  assert.equal(sentences(g.gap), 1, g.id + ': the open part is not one sentence');
  assert.ok(sentences(g.alternative) <= 2, g.id + ': more than two sentences of alternatives');
  for (const text of [g.reading, g.gap]) if (text.includes('junction')) assert.ok(text.includes('Level 4') && text.includes('calculated'), g.id + ': a junction reading without its construction');
  assert.ok(/radius 13,952|supplied paths/.test(g.tests), g.id + ': the tests line names no construction');
}
const row = (id) => groups.find((g) => g.id === id);
for (const id of ['charged-antileptons', 'up-type', 'down-type']) assert.ok(/In two archived windows .* independent draws/.test(row(id).reading), id);
assert.ok(row('anti-up-type').reading.includes('as separate charges give') && row('higgs').reading.includes('supplied') && row('z-boson').reading.includes('supplied paths'));
assert.ok(!groups.some((g) => /confirms|measured changes|consistent with/.test(g.reading)));
// Scores: unchanged by the audit of 15 December, and equal to the table of MARKERS.md.
assert.deepEqual(Object.fromEntries(standings().map((x) => [x.id, x.score])), {'charged-leptons': 3, neutrinos: 2, 'charged-antileptons': 1,
  'up-type': 1, 'down-type': 1, 'anti-up-type': 1, 'anti-down-type': 3, photon: 2, gluon: 0, 'w-plus': 0, 'w-minus': 0, 'z-boson': 0, higgs: 0});
// The source point of a regional sum is stated with its standard, beside the stricter one of the W and Z census.
const regional = ['charged-antileptons', 'up-type', 'down-type', 'anti-up-type'];
const primary = designs.find((d) => d.name === 'Primary settlement').leads;
assert.ok(regional.every((id) => primary.includes(id)) && !['w-plus', 'w-minus', 'z-boson'].some((id) => primary.includes(id)));
const markers = readFileSync(root('science/reciprocal_seam_v4/MARKERS.md'), 'utf8');
for (const text of [particles, markers]) assert.ok(text.includes('so the point marks a site for a follow-up and no carrier') && text.includes('recorded isospin-one signature'));
assert.ok(particles.includes('The points of one group are not independent readings') && particles.includes('the five letters of one declared code'));
assert.ok(particles.includes("link(methods + '#what-earns-a-point', 'How the checklist is scored ↗')") && markers.includes('\n## What earns a point?\n'));
assert.ok(particles.includes('exchange half: the junction sign of two bare lowers and of two colour singles of one colour is read'));

// 9. Every note and record that an entry links exists in this tree.
let linked = 0;
for (const [, name] of particles.matchAll(/familyLinks\('(\w+)'/g))
  for (const file of ['NOTE.md', name + '.json']) {
    assert.ok(existsSync(root('science/reciprocal_seam_v4/families/' + name + '/' + file)), 'no families/' + name + '/' + file);
    linked++;
  }
const modules = readdirSync(root('docs/LSS')).filter((x) => /^v4-.*\.js$/.test(x)).map(read).join('\n');
for (const [, path] of modules.matchAll(/large-defect-collider\/(?:blob|tree)\/main\/([^'"#?)\s]+)/g)) {
  assert.ok(existsSync(root(path)), 'a page links ' + path + ', which this tree does not hold');
  linked++;
}
for (const [, path] of particles.matchAll(/collider\('([^'#]+)/g)) {       // relative to the folder of MARKERS.md
  assert.ok(existsSync(root('science/reciprocal_seam_v4/' + path)), 'a page links ' + path + ', which this tree does not hold');
  linked++;
}

// 10. Words the notes of the v4 study must not carry.
const noteDir = root('science/reciprocal_seam_v4/');
for (const name of readdirSync(noteDir).filter((x) => x.endsWith('.md') && !x.endsWith('_PLAN.md'))) {
  const note = readFileSync(new URL(name, noteDir), 'utf8');
  for (const word of ['rest mass', 'rest energy', 'a mass', 'mass inference', 'massive', 'impossible', 'MeV', 'keV'])
    assert.ok(!note.includes(word), name + ' says "' + word + '"');
}

// 11. Numbers recomputed in the audit of 15 December: the text prints what the data hold.
const groupsFile = data('collective.json'), eligible = data('eligible.json');
const share = (x) => (100 * x).toFixed(2) + '%', sum = (xs) => xs.reduce((a, b) => a + b, 0);
let quoted = 0;
const printed = (where, text, name) => { assert.ok(where.includes(text), name + ' no longer prints: ' + text); quoted++; };
// Groups of linked repairs.
const {closed_tree: closed, open_tree: open, cut} = measures.counts, linkedGroups = groupsFile.census.larger;
assert.deepEqual([correlatedTotal(measures), closed - correlatedTotal(measures), open, cut, closed + open + cut], [134242, 567, 23, 4698, linkedGroups]);
assert.ok(collective.includes("fmt(correlatedTotal(m))+' of the '+fmt(m.counts.closed_tree)") && collective.includes("k==='correlated'?fmt(correlatedTotal(meta))"));
printed(collective, 'All ' + fmt(linkedGroups - open) + ' readable regions have negative total charge. Another ' + open + ' have incomplete coverage.', 'the group view');
const correlatedE = sum(Object.values(measures.correlated).map((h) => h['-3'] ?? 0));
printed(collective, fmt(correlatedE) + ' with a correlated interior', 'the group view');
const inPairs = (same) => sum(groupsFile.pairs.filter((q) => (q.pattern[2] === q.pattern[3]) === same).map((q) => q.in_pairs));
const like = inPairs(true), unlike = inPairs(false), zero = measures.by_field_and_unlike['0'];
assert.equal(like + unlike, groupsFile.census.sizes['2']);
for (const text of ['the ' + fmt(like + unlike) + ' four-home groups', share(zero[2].probability) + ' for the ' + fmt(like) + ' groups', share(zero[3].probability) + ' for the ' + fmt(unlike),
  'This includes ' + (groupsFile.census.open_groups - open) + ' isolated fragments'])
  printed(collective, text, 'the four-home comparison');
// Bookings that moved a charge with an outward value of zero.
const outward = information.comparisons.find((x) => x.id === 'outward'), none = outward.y_labels.indexOf('0');
assert.equal(sum(outward.counts.map((row, i) => (outward.x_labels[i] === '0' ? 0 : row[none]))), census.booked.outward_false_negative);
assert.equal(outward.n - sum(outward.counts[outward.x_labels.indexOf('0')]), census.booked.moving);
assert.equal(census.booked.outward_false_positive, 0);
// Bridges: the nearest two of the 56 patterns, and the two examples chosen as the largest readings.
const isolated = weak.patterns.filter((q) => q.isolated_footprints), signature = (q) => [5, 8].flatMap((k) => q.observations[k].slice(0, 2));
assert.equal(isolated.length, groupsFile.baseline.isolated_patterns);
let nearest = 1;
isolated.forEach((a, i) => isolated.slice(0, i).forEach((b) => {
  nearest = Math.min(nearest, Math.max(...signature(a).map((x, k) => Math.abs(x - signature(b)[k]))));
}));
assert.ok(nearest > 2 * 0.025, 'two patterns lie within the stated reading error');
printed(page, 'The ' + isolated.length + ' predictions differ by at least ' + (Math.floor(1e4 * nearest) / 100).toFixed(2) + ' percentage points', 'the bridge view');
const largest = (value) => isolated.flatMap((q, i) => q.observations.map((_, k) => [value(q, k), i + 1, k + 1])).reduce((a, b) => (b[0] > a[0] ? b : a)).slice(1);
assert.deepEqual([largest((q, k) => Math.abs(q.observations[k][3])), largest((q, k) => q.outlets.observations[k][1])], [[14, 9], [25, 11]]);
for (const text of ['#bridges/14/9">pattern 14 at nine', '#bridges/25/11">pattern 25 at eleven']) printed(page, text, 'the bridge view');
// The prepared releases.
// Whether a home lies in the earlier cut is read from the addresses of that cut (recount/beyond_7904.py), since an arrival entry bounds the link distance from above only.
const earlier = JSON.parse(readFileSync(root('science/reciprocal_seam_v4/recount/beyond_7904.json'), 'utf8'));
assert.deepEqual(earlier.examples.map((e) => e.owners.join()).sort(), history.examples.map((e) => e.owners.join()).sort());
const beyond = earlier.examples.filter((e) => e['in the cut at radius 7,904'].every((x) => x === 'outside')).length;
assert.equal(history.examples.filter((e) => e.arrival.every(([entry]) => entry > 7904)).length, beyond);
assert.deepEqual([history.examples.length, new Set(history.examples.flatMap((e) => e.owners)).size, beyond], [39, 117, 20]);
printed(page, 'These 39 examples use 117 distinct homes from the common settlement. Twenty triples lie entirely beyond the earlier cut of the same preparation at radius 7,904.', 'the release view');
assert.equal(leads.third_copies, eligible.counts.all_three_core);
printed(particles, '<strong>' + fmt(eligible.counts.settled_B_0) + '</strong><span>Eligible triples with a vacant receiver', 'the particle layout');
printed(read('v4-player-layout.js'), fmt(eligible.counts.settled_B_0) + ' eligible sources', 'the player');
// Three nested counts of third receivers, and the two axis counts inside them.
const {booked, controls, footprints} = census;
assert.deepEqual([booked.formed_third - eligible.counts.third_with_H_outside, controls.third_receipts_all_three_core - booked.formed_third_complete,
  census.primary.strict - footprints.complete_seams, controls.third_z_lower - footprints.z_lower, controls.third_z_upper - footprints.z_upper],
[controls.third_receipts_all_three_core, 340, census.primary.strict_boundary, 63, 65]);
assert.equal(2 * contacts + census.one_reporting_end.primary_slots, 3 * census.reporting);      // every reporting home has three contacts
// Loads in observer 0’s journal, read through the receiving slot and alone.
const inlet = information.comparisons.find((x) => x.id === 'inlet'), heard = information.rows.find((x) => x.id === 'observer0');
assert.deepEqual(inlet.counts.map(sum), heard.counts);
// The scope line and the size of the name table.
for (const text of [fmt(owners) + ' of the 20·4²⁰² owners', fmt(census.reporting) + ' report', 'seed ' + groupsFile.seed + ' and shot ' + census.shot]) printed(layout, text, 'the scope line');
assert.deepEqual([sum(groups.map((g) => g.particles.length)), groups.length], [30, 13]);
printed(page, 'Thirty particle names share thirteen groups', 'the assessment');
// The two windows of the boson census.
const bosons = JSON.parse(readFileSync(root('science/reciprocal_seam_v4/families/boson_census/boson_census.json'), 'utf8'));
const region = (name) => fmt(bosons.A_regions.candidates[name].observed), homes = fmt(sum(bosons.windows.map((x) => x.core_homes)));
for (const [id, name] of [['w-plus', 'W+ content (c3u2l0)'], ['w-minus', 'W- content (c3u0l2)']]) printed(row(id).reading, region(name) + ' five-member regions', id);
printed(particles, 'the two archived windows hold ' + region('W+ content (c3u2l0)') + ' five-member regions with the content of a W⁺ and ' + region('W- content (c3u0l2)') + ' with that of a W⁻', 'the boson page');
printed(particles, homes + ' core homes', 'the boson page');

// 12. The entry on the early records prints what its two stored results hold, and the journal the scores of the table.
const slice = JSON.parse(readFileSync(root('science/reciprocal_seam_v4/families/early_slice/early_slice.json'), 'utf8'));
const blocks = JSON.parse(readFileSync(root('science/reciprocal_seam_v4/families/early_slice/blocks.json'), 'utf8'));
const raised = (n) => [...String(n)].map((c) => '⁻⁰¹²³⁴⁵⁶⁷⁸⁹'['-0123456789'.indexOf(c)]).join('');
const power = (x, digits = 1) => { const [m, e] = x.toExponential(digits).split('e'); return m + ' × 10' + raised(Number(e)); };
const extent = slice.E1_extent, held = extent.counting_bound.records_of_observer_0_as_a_share_of_that, early = 'the entry on the early records';
assert.ok(held < 6e-58 && held > 5.9e-58);
printed(particles, 'The first ' + fmt(extent.records_observer_0) + ' records of observer 0, less than 6 × 10⁻⁵⁸ of a journal', early);
printed(particles, 'holds ' + fmt(extent.owners_in_cut) + ' homes, ' + power(extent.cut_share_of_sphere) + ' of a Level 202 sphere', early);
printed(particles, 'a journal with every home needs at least ' + power(extent.counting_bound.least_records_float) + ' records', early);
const {table, result, reference} = blocks, top = table.formed.at(-1);
assert.ok(['B1_control', 'B2_rules', 'B3_finite_range'].every((name) => result[name].holds) && !result.B4_scale_invariant_part.resolved);
printed(particles, 'The number of homes formed by strict repairs in blocks of 4 to ' + fmt(top.homes) + ' homes scatters like a sum of independent local events.', early);
const compared = reference.sums.formed ? Object.keys(reference.sums.formed).map(Number).filter((k) => k <= 6).at(-1) : 0;       // B2 compares k = 1 … 6
assert.equal(compared, 6);
printed(particles, 'On blocks of 4 to ' + fmt(4 ** compared) + ' homes ' + reference.seeds + ' fresh Level ' + reference.level + ' spheres settled by the registered rules give the same values.', early);
const bound = result.B4_scale_invariant_part.bound_on_the_contrast;
printed(particles, 'with a bound of ' + bound.toFixed(4).slice(1) + ' on the contrast per scale', early);
const primordial = Math.sqrt(Math.exp(3.044) * 1e-10);          // ln(10¹⁰ A_s) = 3.044, the value quoted in the note
printed(particles, 'The square root of the measured primordial amplitude, ' + power(primordial) + ', lies about fifty times below that bound, and no relation between the two quantities is established.', early);
assert.ok(bound / primordial > 45 && bound / primordial < 55);
const journal = read('v4-report-layout.js'), points = Object.fromEntries(standings().map((x) => [x.id, x.score]));
assert.ok([['charged-leptons', 'anti-down-type'], ['neutrinos', 'photon'], ['up-type', 'down-type', 'anti-up-type', 'charged-antileptons'], ['gluon', 'w-plus', 'w-minus', 'z-boson', 'higgs']]
  .every((ids, i) => ids.every((id) => points[id] === 3 - i)));
printed(journal, 'Negative charged leptons and down-type antiquarks answer 3 of 5 questions, neutrinos and the photon 2, up, down, anti-up and positive leptons 1, and the gluon, W, Z and Higgs 0.', 'the journal');

// 13. Gaps that planted errors found in the second audit of 15 December: extent, counts in running text, declared values,
// the signs of a route, the question a reading belongs to, and the sign of each named particle.
const within = (radius) => 1 + (3 * radius * (radius + 1)) / 2, rings = 96;
assert.equal(within(r + rings), owners);
printed(layout, 'The ' + rings + ' rings beyond them form the buffer', 'the words of the catalogue');
for (const n of [booked.outward_false_negative, booked.moving, census.primary.abstained]) printed(page, fmt(n), 'the catalogue');
for (const text of ['shares 1/7, 5/7 and 1/7', 'reads +3 there and −3 at the receiver, and a colour single (+e/3) that leaves reads −1 there and +1 at the receiver',
  "Prepared: 'Prepared · Tests 2a, calculated on copies'", "'Simulated follow-up': 'Simulated follow-up · Tests 2a, calculated on copies'",
  "Archived: 'Archived · Tests 1, records of the homes tallied by us'", "Booked: 'Booked · Tests 1, records of the homes tallied by us'"]) assert.ok(page.includes(text), 'the catalogue no longer says: ' + text);
for (const text of ['15 times in 16 per end', '+e/3 for a colour single (letters 1, 2 and 3), 0 for the upper (letter 4), −e for the lower (letter 5) and −e for a double'])
  assert.ok(layout.includes(text), 'the declared values changed: ' + text);
for (const [text, name] of [[page, 'the catalogue'], [layout, 'its words'], [lookup, 'the lookup']]) {
  assert.ok(!text.includes('generator units'), name + ' gives U a second unit');
  assert.ok(/108 (?:radians|is the declared electric term)/.test(text), name + ' no longer names the electric term');
}
for (const g of groups) {
  assert.equal(/calculated/.test(g.tests), /2a/.test(g.tests), g.id + ': a calculation on copies answers question 2a');
  if (/tallied by us/.test(g.tests)) assert.ok(/^1\b/.test(g.tests), g.id + ': a tally of archived records answers question 1');
}
const sign = {'charged-leptons': '⁻', 'charged-antileptons': '⁺', 'w-plus': '⁺', 'w-minus': '⁻'};
for (const g of groups) if (sign[g.id]) for (const q of g.particles) assert.ok(q.symbol.endsWith(sign[g.id]), g.id + ' lists ' + q.symbol);
assert.ok(/W⁺ content/.test(row('w-plus').reading) && /W⁻ content/.test(row('w-minus').reading));
const windows = data('regions.json').windows.map((x) => x.observed), pairs = sum(windows.flatMap((x) => x.patterns.filter((q) => q.charges.length === 3 && q.charges[1] + q.charges[2] === 2).map((q) => q.count)));
printed(row('up-type').reading, (100 * pairs / sum(windows.map((x) => x.paths))).toFixed(1) + '% of ' + fmt(sum(windows.map((x) => x.paths))) + ' paths, against 36%', 'the up-type row');
// The W and Z contents occur at the rate of independent labels only when the strict pairs are kept.
for (const [text, name] of [[particles, 'the table key'], [markers, 'MARKERS.md'], [row('w-plus').reading + row('w-minus').reading, 'the W rows']])
  for (const [phrase] of text.matchAll(/(?:W and Z contents|which|W[⁺⁻] content,|thousands,|page,|lead,)? ?(?:occur )?at the rates? of independent labels[^.,;]{0,48}/g)) assert.ok(/with the (?:declared )?strict pairs kept/.test(phrase), name + ': ' + phrase);
// The sign of two whole groups is +1 only for equal pure states that were prepared independently.
assert.ok(!particles.includes('of any make') && [...particles.matchAll(/equal groups in one pure state/g)].length >= 3);

// 14. The photon entries, the marks of light and the journal print what the three stored results of 15 December hold.
const stored = (name) => JSON.parse(readFileSync(root('science/reciprocal_seam_v4/families/' + name + '/' + name + '.json'), 'utf8'));
const quantum = stored('one_quantum'), limit = stored('signal_limit'), entropy = stored('light_entropy'), light = 'the photon entries';
const dot = (x, n) => x.toFixed(n).replace(/^0/, '');
const shown = lightMarks.map((x) => x[1]).join('\n'), cells = (name, ...values) => printed(particles, "['" + [name, ...values].join("', '") + "']", light);
const given = [quantum.emission.L1_N3.intended, quantum.emission.L3_N2.intended], taken = [quantum.flight.L1_N3_main, quantum.flight.L3_N2_main];
assert.deepEqual([quantum.census.L1.selection.main_ring, quantum.census.L3.selection.main_ring], [3, 3]);          // three face rings apart
cells('Field holds exactly one quantum', ...given.map((x) => dot(x.P1_u, 3) + ' at count ' + x.n));
cells('Two or more quanta, above the unexcited source', ...given.map((x) => dot(x.dP2plus, 4)));
cells('Largest rise of the receiver’s upper level', ...taken.map((x) => dot(x.max_S, 3) + ' at count ' + x.n_peak));
cells('First count at which the receiver can depend on the source', ...['L1', 'L3'].map((x) => quantum.cone[x].main.n_first));
cells('Receiver with no level difference in the band', dot(quantum.flight.L1_N3_det.max_S, 4), dot(quantum.flight.L3_N2_det.max_S, 5));
cells('Roles of the two groups exchanged', dot(quantum.flight.L1_N3_swap.max_S, 3), dot(quantum.flight.L3_N2_swap.max_S, 3));
cells('Two receivers excited together, against independent chance', dot(quantum.coincidence.L1_N3.g, 2), dot(quantum.coincidence.L3_N2.g, 2));
cells('The same for a coherent field with a mean of one quantum', quantum.coincidence.classical_L1_N4.g.toFixed(2), 'not run');
printed(particles, 'Level 1 has only ' + quantum.census.L1.modes + ' field modes', light);
printed(particles, dot(taken[1].max_S, 3) + ' against .02 for the rise at the receiver and ' + dot(quantum.coincidence.L3_N2.g, 2) + ' against .5 for the two receivers', light);
printed(shown, 'holds exactly one quantum from a prepared group of homes with probability ' + dot(given[0].P1_u, 2) + ', and a second group takes up to ' + dot(taken[0].max_S, 2) + ' of it', 'the marks of light');
// The independent audit returns the Level 1 numbers, and most of the quantum sits in one mode.
const second = JSON.parse(readFileSync(root('science/reciprocal_seam_v4/families/one_quantum/audit/audit.json'), 'utf8')), close = (a, b, d) => assert.ok(Math.abs(a - b) < d, a + ' against ' + b);
close(second.emission_count_54.exactly_one_quantum, given[0].P1_u, 1e-4); close(second.transfer.largest_rise, taken[0].max_S, 6e-4); assert.equal(second.transfer.count, taken[0].n_peak);
close(second.two_receivers.three_quanta.at(-1).g, quantum.coincidence.L1_N3.g, 5e-4); close(second.roles_exchanged, quantum.flight.L1_N3_swap.max_S, 1e-3);
close(second.emitted_quantum.share_of_the_mode_at_395, .8, .02);
const all3 = limit.allpairs_L3, pairs3 = all3.tallies, [near, far] = ['S0', 'S1'].map((x) => limit.receiver[x]), both = ' pairs of a contact and a home';
const reached3 = pairs3.field_first + pairs3.tied + pairs3.journal_first, never3 = pairs3.never_reached + pairs3.bridge_as_source;
assert.equal(reached3 + never3, all3.pairs);
assert.equal(all3.bridges, limit.fronts_L3.registered.owners_with_only_bridges_or_abstentions);
printed(shown, fmt(pairs3.field_first) + ' of ' + fmt(all3.pairs) + both, 'the marks of light');
printed(particles, 'The field comes first at ' + fmt(pairs3.field_first) + ' of ' + fmt(all3.pairs) + ' pairs, ties with the journal at ' + fmt(pairs3.tied) + ' and comes later at ' + pairs3.journal_first +
  '. It never arrives at ' + fmt(never3), light);
printed(particles, 'comes before the journal at ' + (100 * pairs3.field_first / reached3).toFixed(1) + '% of the pairs that both reach', light);
printed(particles, 'the field is first at ' + fmt(near.tallies.field_strictly_first) + ' of ' + fmt(near.tallies.listeners) + ' homes within ten rings of faces, and around the second at ' +
  fmt(far.tallies.field_strictly_first) + ' of ' + fmt(far.tallies.listeners) + '. The others tie or have bridges only', light);
for (const source of [near, far]) {
  const t = source.tallies, middle = source.first_change_of_source_change.median;
  assert.ok(t.journal_before_field === 0 && t.field_never === source.homes_with_three_bridges && t.field_strictly_first + t.field_tied_with_journal + t.field_never === t.listeners);
  assert.ok(middle > 1e-9 && middle < 1e-8, 'the first change is no longer a few parts in a billion');
}
// A finite resolution is quoted for the first source only: around the second the exact counts end before most homes are decided.
const coarse = near.resolution_order.field_at_1e2_against_journal, fine = near.resolution_order.field_at_1e3_against_journal;
assert.equal(coarse.undecided + fine.undecided, 0);
assert.ok(far.resolution_order.field_at_1e2_against_journal.undecided > far.tallies.listeners / 2 && coarse.journal_first > near.tallies.listeners / 2);
printed(particles, 'Around the first source a supplied detector of 1% reads the journal first at ' + coarse.journal_first + ' homes, and one of .1% reads the field first at ' + fmt(fine.field_first), light);
const stock = limit.packets.geometry.rows[0], layer = limit.packets.geometry.rows[1], lines = ['L3-full', 'L4-full'].map((x) => limit.marks.C2[x]);
printed(shown, 'moves at ' + dot(stock.armchair_over_c, 2) + ' or ' + dot(stock.zigzag_over_c, 2) + ' of the speed of long waves', 'the marks of light');
printed(particles, 'runs one contact per count, ' + layer.zigzag_over_c.toFixed(2) + ' times the speed of long waves', light);
const smooth = (faces) => 24 * Math.PI / Math.sqrt(3) * faces / (faces - 2);                                         // a sphere with the area of the chart
printed(particles, 'is ' + lines.map((x) => (x.declared.lambda1_median * x.faces).toFixed(2)).join(' on Level 3 and ') + ' on Level 4. Waves without a gap on a smooth sphere of the same area give ' +
  lines.map((x) => smooth(x.faces).toFixed(2)).join(' and '), light);
assert.ok(Math.abs(limit.marks.C2.two_size_extrapolation_post_hoc.full_face_psi.mu_median / .01 - 1) < .001);
assert.ok(['S0', 'S1'].every((x) => limit.marks['C1_' + x].declared.listener_counts_with_nonzero_sum === 0 && limit.marks['C3_' + x].identity_CT_of_a_is_zero && limit.marks['C3_' + x].c_circulation_one_face.seam_share === 1));
const readers = (field) => entropy.sources.flatMap((x) => x.fields[field].listeners), largestOf = (field, key) => Math.max(...readers(field).map((x) => Math.abs(x[key])));
const twice = (key) => ['declared', 'with a supplied rest frequency'].map((field) => dot(largestOf(field, key), 2));
cells('Pulse of unknown sign, 18 writes of e/3', ...twice('unknown_sign_18_dS_max'));
cells('One quantum', ...twice('quantum_dS_max'));
for (const key of ['pulse_dS_max', 'pulse_18_dS', 'resting_charge_dS']) for (const field of ['declared', 'with a supplied rest frequency']) assert.ok(largestOf(field, key) < 1e-14, key);
for (const text of ['holds exactly one with probability ' + dot(given[0].P1_u, 3) + ' at count ' + given[0].n, 'takes up to ' + dot(taken[0].max_S, 3) + ' of it by count ' + taken[0].n_peak,
  fmt(pairs3.field_first) + ' of ' + fmt(all3.pairs) + both + ', ties at ' + fmt(pairs3.tied) + ', comes later at ' + pairs3.journal_first + ' and never arrives at ' + fmt(never3), 'reads the journal first at ' + coarse.journal_first + ' of ' + fmt(near.tallies.listeners) + ' homes',
  'a single quantum changes it by up to ' + twice('quantum_dS_max')[0] + ' nats', 'so that joint step is supplied and the photon keeps 2/5']) printed(journal, text, 'the journal');
// The flight across the slice: both tables print the stored readings, and the limits fail where the text says so.
const flight = stored('quantum_flight'), [one, two] = ['first_region', 'second_region'].map((x) => flight.prepared[x]), [near1, near2] = ['first_region', 'second_region'].map((x) => flight.settled[x]);
const each = (f) => [one, two].map(f), span = (xs, n) => dot(Math.min(...xs), n) + ' to ' + dot(Math.max(...xs), n), tens = (x) => Number(x.toExponential(0).split('e')[0]) + ' × 10⁻' + '⁰¹²³⁴⁵⁶⁷⁸⁹'[-Number(x.toExponential(0).split('e')[1])];
cells('Faces in the calculation', ...each((x) => fmt(x.faces)));
cells('Half of the quantum has left the source', ...each((x) => 'count ' + Math.round(x.emission.half_time)));
cells('Field holds exactly one quantum after 360 counts', ...each((x) => dot(x.emission.one_quantum, 3)));
cells('Mean distance of the quantum after 360 counts', ...each((x) => Math.round(x.emission.mean_distance.at(-1)) + ' face spacings'));
cells('Start of the answer, rank correlation with distance', dot(one.criteria['4 later when farther'].rank_correlation, 2) + ', ten groups', dot(two.criteria['4 later when farther'].rank_correlation, 2).padEnd(3, '0') + ', fifteen groups');
assert.deepEqual([one.receivers.length, two.receivers.length, one.map.groups, two.map.groups], [10, 15, 1190, 1190]);
cells('Counts per face spacing, 1,190 groups each, at first order', ...each((x) => x.map.counts_per_spacing.toFixed(1)));
cells('Largest signal at a group 8 to 40 spacings away', span(one.receivers.map((x) => x.largest), 4).replace('.0967', '.097'), span(two.receivers.map((x) => x.largest), 4));
cells('Largest signal before long waves could arrive', ...each((x) => tens(x.criteria['3 not before light'].largest)));
cells('Largest difference with the field between the groups cut', ...each((x) => dot(Math.max(...x.receivers.map((y) => y.cut_largest)), 4)));
assert.deepEqual(each((x) => Object.values(x.criteria).filter((y) => y.holds).length), [8, 4]);
assert.deepEqual(Object.entries(two.criteria).filter(([, y]) => !y.holds).map(([k]) => k[0]), ['2', '6', '7', '8']);
// Both groups as the archive left them: the table prints the readings with three quanta, and one limit of the second region fails.
for (const [name, region] of [['First region', near1], ['Second region', near2]]) for (const g of region.receivers) cells(name + ', ' + g.distance.toFixed(1), dot(g.three_quanta.light, 4), dot(g.three_quanta.largest_change, 4), dot(g.static, 4), 'count ' + Math.round(g.three_quanta.start));
assert.deepEqual([near1, near2].map((x) => Object.entries(x.criteria).filter(([, y]) => !y.holds).map(([k]) => k[0]).join()), ['', '3']);
assert.ok([near1, near2].every((x) => x.receivers.length === 4 && x.receivers.every((g) => g.static / g.three_quanta.light < .12)));
printed(particles, 'the part of the change that comes with the field reaches ' + dot(near2.criteria['3 not before light'].largest, 5) + ', where .001 was allowed', light);
const arrival = Object.values(flight.after_the_runs.settled_first_possible_count).flat();
assert.ok(arrival.length === 8 && arrival.every((x) => x.before_it.record < 2e-5 && x.first_possible_count === x.face_rings + 2));
printed(particles, 'Before the first count at which anything can arrive, the record changes by less than 2 × 10⁻⁵.', light);
printed(journal, 'a resting charge explains at most .12 of the change', 'the journal');
printed(shown, 'with rank correlations of ' + each((x) => x.criteria['4 later when farther'].rank_correlation.toFixed(2).replace(/^0/, '')).join(' and ') + ' over ten and fifteen groups', 'the marks of light');
const fourth = ['first', 'second'].map((x) => flight.after_the_runs.settled_more_quanta[x].filter((y) => y.four).map((y) => dot(y.four, 4)));
printed(particles, 'the two nearest changes become ' + fourth[0].join(' and ') + ' in the first region and ' + fourth[1].join(' and ') + ' in the second, and they start at the same counts', light);
assert.ok(['first', 'second'].every((x) => flight.after_the_runs.settled_more_quanta[x].every((y) => !y.four || Math.round(y.start4) === Math.round(y.start))));
const [light1, light2] = [near1, near2].map((x) => x.receivers.map((g) => g.three_quanta.light));
printed(journal, 'by ' + dot(Math.max(...light1), 3) + ' to ' + dot(Math.min(...light1), 4) + ' in the first region and by ' + dot(Math.max(...light2), 3) + ' to ' + dot(Math.min(...light2), 3) + ' in the second', 'the journal');
// On the complete Level 1 sphere the record of a home answers to a resting charge too.
const small = stored('light_record'), released = small.level1.archive[5].map((x) => x.largest), resting = small.resting_charge.rows.map((x) => x.largest);
printed(journal, 'by ' + span(released, 3) + ' when another group is released than when that group is held, at all ' + released.length + ' pairs', 'the journal');
printed(journal, 'changes by ' + span(resting, 3) + ', between 3% and 88% of that', 'the journal');
// The calculated exchange earns no point while its joint step is supplied.
assert.ok(!designs.some((d) => d.leads.includes('photon') && d.question === 1) && particles.includes('The one-quantum calculation earns no receiver point'));

console.log('v4 catalogue statements: ' + removed.length + ' corrected phrases absent, ' + used.length + ' headings carry their kind, 12 terms defined, ' + quoted + ' quoted numbers of the last three sections equal the tables, ' +
  pages + ' built pages print no missing value, ' + groups.length + ' table rows of one sentence each, ' + linked + ' linked files present');
