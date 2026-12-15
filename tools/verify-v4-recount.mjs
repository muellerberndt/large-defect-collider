#!/usr/bin/env node
// Every base table of the v4 catalogue against a second count of all rows of the archive, made by a script that
// shares no code with the builders of the tables (science/reciprocal_seam_v4/recount).
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const root = (path) => new URL('../' + path, import.meta.url);
const read = (path) => readFileSync(root(path), 'utf8');
const data = (name) => JSON.parse(read('docs/LSS/data/reciprocal_seam_v4/' + name));
const folder = 'science/reciprocal_seam_v4/recount/';
const readme = read(folder + 'README.md'), stored = read(folder + 'full_recount.json'), digest = (text) => createHash('sha256').update(text).digest('hex');
const second = JSON.parse(stored), census = data('census.json'), information = data('information.json'), eligible = data('eligible.json');
const A = second.pass_A, B = second.pass_B, n = second.counts;
const sum = (xs) => xs.reduce((a, b) => a + b, 0), total = (table) => sum(table.map(sum));
const table = (id) => information.comparisons.find((x) => x.id === id).counts;
const row = (id) => information.rows.find((x) => x.id === id).counts;
const fmt = (x) => x.toLocaleString('en-US');
// `equal` counts the cells of the shipped tables that the second count returned. A number that a table repeats is
// asserted again without being counted.
let cells = 0;
const equal = (mine, shipped, what) => { assert.deepEqual(mine, shipped, what); cells += [mine].flat(Infinity).length; };

// The result belongs to this script and to the run of the catalogue, and it read every row of the listed files.
assert.ok(readme.includes('SHA-256 `' + digest(stored) + '`'), 'the README names another result file');
assert.equal(second.script_sha256, digest(read(folder + 'full_recount.py')), 'the result was written by another version of the script');
assert.equal(second.manifest_sha256, census.manifest_sha256);
assert.equal(second.rows, census.coverage.owners);
assert.deepEqual(Object.entries(second.bytes_read_equal_the_manifest).filter(([, same]) => !same), []);
assert.deepEqual(Object.keys(second.bytes_read_equal_the_manifest).sort(), ['core-mask.u8', 'electric.i8', 'keys.u64', 'neighbors.u32', 'reverse.u8', 'rows.u8']);
assert.deepEqual(second.violations, {}, 'a rule failed on some row');
// Each rule of the script stands in one line of the README table, with the number of rows it was read on.
const contacts = census.primary.strict + census.primary.quiet + census.primary.abstained, met = contacts - census.primary.abstained, homes = census.reporting, formed = census.coverage.core_strict_halves;
const lines = readme.split('\n').filter((l) => /^\| .* \| .* \| 0 \|$/.test(l));
const named = [
  ['A contact is strict exactly when', {'a contact is strict exactly when a double meets a vacancy': met, 'an enrolled double beside a vacancy meets quiet or strict': total(second.pass_B.opposite.flat())}],
  ['A home takes part in at most one strict repair', {'a home takes part in at most one strict repair': homes, 'a home is marked as formed exactly when it took part in a strict repair': homes, 'a formed home names its strict contact': formed, 'a formed home settles as a single of charge -3 or 0': formed}],
  ['A home without a strict repair keeps', {'a home without a strict repair keeps its load and charge': homes - formed}],
  ['A contact shows the prepared load', {'a contact shows the prepared load up to the strict repair of the home and a single after it': null}],
  ['Both ends of a contact record the same outcome', {'both ends record the same outcome': contacts, 'both ends record the same two loads': contacts, 'both ends record opposite changes': met}],
  ['An abstained contact holds no reading', {'a contact holds no reading exactly when it abstained': homes, 'a contact abstained exactly when it carries no rank': homes, 'both ends agree on the enrolment': contacts}],
  ['Each contact of a reporting home has its far end in the archive, and the wiring names every contact from both ends', {'each contact of a reporting home has its far end in the archive': 3 * homes}],
  ['The enrolled contacts of a home carry different', {'the enrolled contacts of a home carry different ranks': homes, 'the strict and another booked contact of an issuer carry different ranks': null}],
  ['The transfer of a booking equals', {'the transfer is the charge of the receiver minus that of the issuer': census.booked.total, 'the receiver holds the same booking with the opposite sign': census.booked.total, 'the stored return equals the primary reading': census.booked.total}],
  ['An issuer names its contact', {'an issuer names its booked contact': n.issuers, 'no booking uses an abstained contact': null, 'a third booking leaves a home of a strict repair': census.booked.formed_third}],
  ['A load in the journal of observer 0', {'a load in the journal of observer 0 equals the prepared load': second.journal_origins, 'only reporting homes occur in the journal': second.journal_origins}],
  ['Every stored value lies in its declared range', {'the mask of a row is 0 or 1': second.rows, 'the certificate byte of a home is 1': homes, 'a prepared charge is -3, 0 or +1': homes, 'a settled charge is -3, 0 or +1': homes, 'a primary reading is 0, +3, -3 or absent': homes,
    'an outcome is quiet, strict or abstained': homes, 'a booking status is one of nine': homes, 'a booked transfer is at most four thirds': null, 'an outward value is one of seven': census.booked.total}],
];
assert.equal(lines.length, named.length, 'the README lists another number of rules');
assert.deepEqual(named.flatMap(([, rules]) => Object.keys(rules)).sort(), Object.keys(second.rules).sort(), 'the script reads other rules than the README names');
for (const [start, rules] of named) {
  const line = lines.find((l) => l.startsWith('| ' + start));
  assert.ok(line, 'the README no longer states: ' + start);
  for (const [rule, rows] of Object.entries(rules)) {
    if (rows !== null) assert.equal(second.rules[rule], rows, 'rows of the rule: ' + rule);
    assert.ok(line.includes(fmt(second.rules[rule])), 'the README states another number of rows for: ' + rule);
  }
}
// The wiring on every row and the service ranks between reporting homes read the same from both ends.
for (const {'sum as named here': here, 'sum as named from the far end': there} of Object.values(second.named_from_both_ends)) assert.equal(here, there);
assert.equal(second.named_from_both_ends.ranks['directed contacts'], 2 * contacts);
for (const x of Object.values(second.named_from_both_ends)) assert.ok(readme.includes(fmt(x['directed contacts'])), 'the README states another number of directed contacts');

// Homes: loads, letters, settled charges, bookings and arrivals at observer 0.
equal(second.core, census.reporting, 'reporting homes');
equal(second.formed_owners, census.coverage.core_strict_halves, 'homes of a strict repair');
equal(A.status, census.terminal_status, 'booking status');
equal(A.load_settled, table('load_repair'), 'prepared and settled load');
equal(A.load_charge, table('initial_charge'), 'prepared load and charge');
equal(A.settled_charge, table('settled_charge'), 'settled load and charge');
equal(A.heard_load.map(([missing, arrived]) => [arrived, missing]), table('receipt'), 'arrivals at observer 0');
assert.equal(second.journal_origins_joined, second.journal_origins, 'origins of the journal with a row');
equal(second.journal_origins, information.rows.find((x) => x.id === 'observer0').n, 'entries of observer 0');
equal(A.trial.slice(0, census.acquired_trial_counts.length), census.acquired_trial_counts, 'trials of the issuers');
assert.equal(sum(A.trial.slice(census.acquired_trial_counts.length)), 0);

// Contacts, joined from both ends. A status row lists the change of the lower offset as 0, +3, −3, none.
const [quiet, strict, abstained] = B.status_change, ordered = ([zero, up, down]) => [down, zero, up];
equal([ordered(quiet), ordered(strict)], table('guard_primary'), 'outcome and change');
assert.equal(quiet[3] + strict[3] + sum(abstained.slice(0, 3)), 0, 'an abstained contact holds no reading');
equal([sum(quiet), sum(strict), abstained[3]], row('guard'), 'outcomes of the contacts');
equal([sum(strict), sum(quiet), abstained[3]], [census.primary.strict, census.primary.quiet, census.primary.abstained], 'census of the outcomes');
equal(B.primary, table('peer_copy'), 'changes at the two ends');
equal(B.loads_change, table('pair_primary'), 'loads at the contact and change');
equal(B.loads_change.map(([down, zero, up]) => [zero, down + up]), table('pair_U'), 'loads at the contact and electric term');
equal(strict[1] + strict[2], census.primary.moving, 'strict contacts that moved a charge');
equal([n['slots with one reporting end'], n['strict slots with one reporting end'], n['booked slots with one reporting end'], n['moving booked slots with one reporting end']],
  ['primary_slots', 'strict_slots', 'booked_slots', 'moving_booked_slots'].map((k) => census.one_reporting_end[k]), 'contacts with one reporting end');

// Bookings: routes, transfers and the outward value.
const routes = ['held_to_held', 'held_to_nonsingle', 'formed_to_third', 'formed_to_partner'];
equal(B.route_transfer, routes.map((k) => census.signed_change_from_minus4_to_plus4[k]), 'route and transfer');
equal(total(B.route_transfer), census.booked.total, 'bookings between reporting homes');
assert.equal(n.issuers, census.terminal_status[1], 'issuers');
const seven = (r) => r.filter((_, i) => i !== 2 && i !== 6);                  // no booking transfers ±2
assert.equal(sum([...B.outward_transfer, ...B.charge_transfer].map((r) => r[2] + r[6])), 0);
const outward = B.outward_transfer.map(seven);
equal(outward[0].map((_, j) => outward.map((r) => r[j])), table('outward'), 'transfer and outward value');
equal(B.charge_transfer.map(seven), table('charge_pair_0'), 'charges of issuer and receiver and transfer');
equal([sum(B.miss_route), n['outward nonzero without a transfer']], [census.booked.outward_false_negative, census.booked.outward_false_positive], 'outward value against transfer');
assert.equal(B.miss_route[3], census.booked.outward_false_negative, 'a missed change away from the original partner');

// Third bookings and the eligible triples.
equal([n['third bookings'], n['third bookings whose partner does not report']], [census.booked.formed_third, eligible.counts.third_with_H_outside], 'third bookings');
equal([n['third bookings with three reporting homes · axis Z, lower'], n['third bookings with three reporting homes · axis Z, upper']], [census.controls.third_z_lower, census.controls.third_z_upper], 'axis Z');
equal(B.third_settled, [0, 1, 2].map((k) => eligible.counts['settled_B_' + k]), 'settled load of the third receiver');
equal(B.groups, eligible.issuer_index.groups.map((x) => x.count), 'six preparations of the eligible triples');

// The sentence on opposite loads under “First arrival”: [heard][quiet, strict][other, first service at both homes].
const [unheard, heard] = B.opposite, pairs = {heard: total(heard), quiet: sum(heard[0]), first: heard[1][1]};
for (const x of [total(unheard) + pairs.heard, sum(unheard[0]) + pairs.quiet, unheard[1][1] + pairs.first, n['slots with one reporting end'], n['issuers whose receiver does not report']])
  assert.ok(readme.includes(fmt(x)), 'the README no longer states ' + fmt(x));
assert.equal(heard[0][1] + unheard[0][1], 0, 'two opposite homes met first and stayed quiet');
assert.equal(sum(unheard[1]) + sum(heard[1]), census.primary.strict, 'every strict contact joins homes prepared as a double and a vacancy');
const page = read('docs/LSS/v4-catalogue-page.js');
for (const text of ['Of ' + fmt(pairs.heard) + ' enrolled pairs whose opposite home loads both reached observer 0, ' + fmt(pairs.quiet) + ' compared quiet', 'all ' + fmt(pairs.first) + ' such pairs show it'])
  assert.ok(page.includes(text), 'the arrival view no longer prints: ' + text);
assert.ok(read('docs/LSS/v4-catalogue-layout.js').includes('the same number in all ' + cells + ' compared cells of the base tables'), 'the page states another number of cells');
assert.ok(readme.includes('agree in all ' + cells + ' compared cells'), 'the README states another number of cells');
assert.ok(read('docs/LSS/v4-report-layout.js').includes('Yes, in all ' + cells + ' cells compared.'), 'the journal states another number of cells');

console.log('v4 recount: the stored result of full_recount.py names ' + fmt(second.rows) + ' rows read, every byte equal to the manifest and ' + Object.keys(second.rules).length + ' rules unbroken where they were read; ' + cells + ' cells of the shipped tables equal it');
