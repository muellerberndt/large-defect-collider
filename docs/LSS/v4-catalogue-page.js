// The v4 excitation catalogue in the layout of the v3 catalogue: a list of observer
// readings, each answered in the shared reading panel (catalogue-readings.js), plus the
// footprint classes and a pair lookup. Every table belongs to the v4 run at radius 13,952
// (campaign 20261213-v4-r13952-01, shot 0). No v3 table fills a gap.
import {fmt,bits,pct,heading,stats,more,table,bars,select,controls,methods,missing,informationReading} from './catalogue-readings.js';
import {entropy} from './reading-model.js';
import {checked,files,pin,root as cdn,run,openIndex} from './v4-archive.js';
import {census,mountLookup,names,signed} from './v4-catalogue.js';
import {loadEnergy,energyPanel,sweepTable,interval,probability,guide} from './v4-energy.js';
import {loadGaps,lineText,beatURL} from './v4-gap.js';
import {receiptDigest} from './v4-arrivals.js';
import {decodeHistory,historyURL,selectPanel,simulate} from './v4-player-kernel.js';
import {groups as particleGroups,regionDigest,weakDigest,sumsDigest,standings,tests as particleTests} from './v4-particles-data.js';

const informationDigest = '598fb0bbad3be41ee1ae1facff2b87babd3e952cc1a70a8b2a04e51755505adc';
const eligibleDigest = '47e2ad1880d9ad02844b761a89a9951e41159c99b4591e516d841ede081353a9';
const research = 'https://github.com/FloatingPragma/observer-patch-holography/blob/e6fc51467d67b4af51a95116e3d1652b271af96c/model/candidate_laws/reciprocal_seam_v4/openwave/';
const builders = 'https://github.com/muellerberndt/large-defect-collider/tree/main/science/reciprocal_seam_v4';
const atlas = 'https://floatingpragma.ai/experiments/lss202-data.html?law=v4';
// Each heading names the kind of reading: our tally of the homes' archived records (question 1 of the
// manual), observer 0's own journal, or probabilities calculated on prepared copies (question 2a).
const kinds = {
  Archived: 'Archived · Tests 1, records of the homes tallied by us',
  Booked: 'Booked · Tests 1, records of the homes tallied by us',
  Journal: 'Archived · Tests 2a, observer 0’s own journal, no second observer compared',
  Prepared: 'Prepared · Tests 2a, calculated on copies',
  'Simulated follow-up': 'Simulated follow-up · Tests 2a, calculated on copies',
  'Archive and new copies': 'Archive (Tests 1) and new copies (Tests 2a, calculated)',
  Assessed: 'Assessed · no new reading',
};
const tag = (what, kind = 'Archived') => what + ' · Radius 13,952 · ' + kinds[kind];
const el = (id) => document.getElementById(id);
const on = (id, fn) => (el(id).onchange = () => fn(el(id).value));
const focus = (id) => el(id)?.focus({preventScroll: true});
const route = (...parts) => history.replaceState(null, '', '#' + parts.map(encodeURIComponent).join('/'));
const sources = (path, ...items) =>
  '<div class="sources note"><a href="' + path + '">Method and controls ↗</a> &nbsp; ' +
  items.map(([name, href]) => '<a download href="' + href + '">' + name + ' ↓</a>').join(' &nbsp; ') + '</div>';
const dataURL = (name) => new URL(name, files).href;
const json = async (name, digest) => JSON.parse(new TextDecoder().decode(await checked(await fetch(new URL(name, files)), digest)));

// The same comparisons as the v3 catalogue, in the wording of this run.
const context = {
  primary: [
    tag('Two neighbours'),
    'What does an electric change tell us?',
    'Each home reports the change of its own charge at the contact. Its neighbour records the opposite sign. Choose a reading at the lower offset to see which pairs could have produced it.',
    [
      ['guard_primary', 'Signed change in thirds of e', 'Repair decision'],
      ['pair_primary', 'Signed change in thirds of e', 'Input loads at contact'],
      ['guard_U', 'Squared change U', 'Repair decision'],
      ['pair_U', 'Squared change U', 'Input loads at contact'],
      ['primary_U', 'Squared change U', 'Signed change'],
    ],
    'A change is the rise of the charge at the home that reports it, in thirds of e: +3 means that this home gained +e. Strict means that a double and a vacancy met and became a lower and an upper. If the lower stays at the home that held the double, both ends read 0. If it settles at the home that held the vacancy, that home reads −3 and the other +3. Which of the two occurred is sampled once, in shot 0. Quiet means any other enrolled meeting, with loads and link unchanged. Each enrolled pair counts once. The 53,038,830 abstentions, 12.1% of the contacts as the declared enrolment of 15 in 16 per end gives, have no reading. U = d²/108 is the declared electric term of the change from a zero starting link, in radians of phase per count. Retaining the sign can distinguish which end held the double. Check both input loads to distinguish the two kinds of zero.',
    '<a href="#lookup">Read both ends of a pair</a> · <a href="#formations">Compare complete footprints</a>',
  ],
  load: [
    tag('Local observer'),
    'Which loads fit the local reading?',
    'Select a charge or a settled load. A charge is the declared value of a home’s letter: sampled in shot 0 for the initial reading, and written by the strict repair at its two homes for the settled reading. The initial shares follow from the preparation. Compare what the same reporting owners recorded in the material and electric registers.',
    [
      ['initial_charge', 'Initial charge in thirds of e', 'Initial load'],
      ['settled_charge', 'Settled charge in thirds of e', 'Settled load'],
      ['load_repair', 'Settled load', 'Prepared load'],
    ],
    'The sharp material code assigns one letter to a vacancy, five to a single and one to a double. The declared charges in thirds of e are 0 for a vacancy, +1 for each of the three colours, 0 for the upper, −3 for the lower and −3 for a double. The preparation draws loads 0, 1 and 2 with shares 1/7, 5/7 and 1/7 and the five letters of a single equally, so the initial charges −3, 0 and +1 hold shares 2/7, 2/7 and 3/7 by construction. A single with charge +1 still admits three colour letters. A second, colour-sensitive comparison would be needed to separate them.',
    '<a href="#lookup">Read a home and its three contacts</a> · <a href="#arrival">Compare the loads observer 0 received</a>',
  ],
  booked: [
    tag('Issuer and receiver', 'Booked'),
    'What moved and returned?',
    'The issuer compares its outward reading with its primary reading. The receiver checks the opposite transfer. The value stored after the inverse equals the primary value, as the booked rule prescribes.',
    [
      ['charge_pair_0', 'Transfer in thirds of e', 'Issuer and receiver charges'],
      ['route_0', 'Transfer in thirds of e', 'Booking class'],
      ['outward', 'Outward reading in thirds of e', 'Booked transfer'],
    ],
    'The archive contains shot 0. A booking is the registered whole exchange of the stocks of two neighbours on a fresh copy of the settled pair, followed by its inverse. The addresses fix who books with whom, and the transfer is the difference of the two settled charges. A detector reading only the outward value misses 980,605 of the 33,533,099 nonzero transfers, all of them bookings back to the partner of a strict repair.',
    '<a href="#routes">Compare the four booking routes</a> · <a href="#lookup">Read a booked pair</a>',
  ],
  arrival: [
    tag('Observer 0', 'Journal'),
    'What reached the centre?',
    'Observer 0 records a prepared load and the receiving slot of its first arrival. Use the slot to see which loads arrived through it. The coverage check includes owners whose reports had not arrived by entry 13,952 of its journal.',
    [
      ['inlet', 'Receiving slot', 'Recorded load'],
      ['receipt', 'Coverage through entry 13,952', 'Prepared load'],
    ],
    'Of 15,317,396 enrolled pairs whose opposite home loads both reached observer 0, 3,128,194 compared quiet: at least one load had changed before the neighbours met, so a home report cannot predict a later meeting. When that meeting was the first service at both homes, the rule forces a strict opening, and all 2,193,949 such pairs show it. Observer 0’s own first record is zero on its clock, and every other home load that arrives does so at a later entry of its journal. An entry orders observer 0’s records and dates no repair. An absent arrival gives no load reading there. No cosmic date follows.',
    '<a href="#heard">Which triples did observer 0 hear?</a> · <a href="spheres.html">Complete spheres</a> · <a href="' + research + 'slice202/census.md">Census of the home loads ↗</a> · <a href="https://github.com/muellerberndt/large-defect-collider/blob/main/science/reciprocal_seam_v4/recount/README.md">Second count of the archive ↗</a>',
  ],
};

let lookup;
const cache = new Map();
function get(name) {
  const loaders = {
    information: () => json('information.json', informationDigest),
    census: () => census(),
    eligible: () => json('eligible.json', eligibleDigest),
    arrivals: () => json('arrivals.json', receiptDigest),
    sums: () => json('weak-sums.json', sumsDigest),
    weak: () => json('weak.json', weakDigest),
    regions: () => json('regions.json', regionDigest),
    lines: () => loadGaps(),
    energy: () => loadEnergy(),
    history: async () => {
      const response = await fetch(historyURL);
      if (!response.ok) throw Error('Missing release records');
      return decodeHistory(await response.arrayBuffer());
    },
    directory: async () => openIndex(await get('census')),
  };
  if (!cache.has(name)) cache.set(name, loaders[name]().catch((e) => { cache.delete(name); throw e; }));
  return cache.get(name);
}

function noMatch(key) {
  el('reading-body').innerHTML = '<p role="alert" id="missing-reading">No matching record for this selection. ' +
    '<a href="#' + key + '">Choose a recorded example</a>.</p>';
}

function information(key, data, args) {
  informationReading({
    body: el('reading-body'), data, entry: context[key], key, args, noMatch, route,
    sources: sources(builders + '/information', ['information.json', dataURL('information.json')]),
  });
}

// Four routes of a booked exchange and the signed change each delivered.
function routes(c) {
  const b = c.booked;
  const st = c.terminal_status;
  const rows = Object.entries(c.signed_change_from_minus4_to_plus4);
  const changes = Array.from({length: 9}, (_, j) => j - 4).filter((d) => rows.some(([, s]) => s[d + 4]));
  el('reading-body').innerHTML =
    heading(tag('Issuer and receiver', 'Booked'), 'Which routes carried a transfer?',
      'Every booked exchange names an issuer, a receiver and a route. Read the outward change relative to the primary value in thirds of e, signed as the charge the issuer gains. A lower (−e) that leaves the issuer for a vacancy reads +3 there and −3 at the receiver, and a colour single (+e/3) that leaves reads −1 there and +1 at the receiver. Select a count to read the first pair of that group.') +
    stats([[fmt(b.total), 'booked exchanges'], [fmt(b.moving), 'changed the reading'], [fmt(b.no_station_moving), 'changes with no home of a strict repair']]) +
    table(['Route', ...changes.map(signed)], rows.map(([k, s]) => [names[k], ...changes.map((d) => s[d + 4]
      ? '<button type="button" class="text" data-pick="' + k + '/' + d + '">' + fmt(s[d + 4]) + '</button>' : '0')])) +
    '<p>' + fmt(b.no_station) + ' pairs had no home of a strict repair. Of these, ' + fmt(b.no_station_moving) + ' still transferred charge. Reading only the outward value would miss ' + fmt(b.outward_false_negative) + ' changes, all among the ' + fmt(b.original_partner) + ' bookings back to the partner of a strict repair, and would falsely count ' + (b.outward_false_positive || 'none') + '. The stored return equals the primary reading in every booking, as the booked rule prescribes, and no separate reading was taken. A primary and a booked count can refer to the same pair.</p>' +
    '<p>A booking is an operation of the run’s schedule and no event of the settlement. Each single has one booked route, the contact to its sibling under the same parent, and a seeded ballot grants at most one proposal per family. Of the ' + fmt(c.reporting - st[2]) + ' singles of the reporting core, ' + fmt(st[1]) + ' issued a booking, ' + fmt(b.total) + ' of them to a reporting receiver. Of the others, ' + fmt(st[7]) + ' lost the ballot, ' + fmt(st[4]) + ' had an end that was not enrolled, ' + fmt(st[3]) + ' were the passive home of a formed pair and ' + fmt(st[8]) + ' faced a formed home that was not their partner. Each granted booking was applied on a fresh copy and then reversed.</p>' +
    '<p><a href="#booked">Compare the routes in bits</a> · <a href="#lookup">Read a booked pair</a></p>' +
    sources(research + 'slice202/census.md', ['census.json', dataURL('census.json')]);
  for (const button of el('reading-body').querySelectorAll('[data-pick]')) button.onclick = () => openLookup(button.dataset.pick);
}

// The footprint classes: strict repairs joined along shared native faces.
function formations(c, directory, [shape = 'any', size = 'any']) {
  const f = c.footprints;
  const shapes = [...new Set(directory.classes.map((d) => d.shape))];
  const sizes = [...new Set(directory.classes.map((d) => d.size))].sort((a, b) => a - b);
  if ((shape !== 'any' && !shapes.includes(shape)) || (size !== 'any' && !sizes.includes(Number(size)))) return noMatch('formations');
  const chosen = directory.classes.filter((d) => (shape === 'any' || d.shape === shape) && (size === 'any' || d.size === Number(size)))
    .sort((a, b) => b.count - a.count);
  const total = chosen.reduce((n, d) => n + d.count, 0);
  el('reading-body').innerHTML =
    heading(tag('Shared faces'), 'Which repairs share a face?',
      'A seam is one strict contact with its two homes, and a native face is a closed walk of five or six contacts. Joining seams along a common native face gives footprints. A footprint is complete when all its faces lie among reporting homes. The shapes describe where the homes compared records, and a shape alone identifies no particle. Select a class to read its lowest-address seam.') +
    controls(
      select('shape', 'Shape', [['any', 'Any shape'], ...shapes.map((s) => [s, names[s] ?? s.replaceAll('_', ' ')])], shape),
      select('size', 'Seams per footprint', [['any', 'Any count'], ...sizes.map((s) => [s, String(s)])], size),
    ) +
    stats([[fmt(total), 'complete footprints'], [fmt(chosen.length), chosen.length === 1 ? 'class' : 'classes'], [bits(entropy(chosen.map((d) => d.count))), 'bits across these classes']]) +
    table(['Class', 'Seams each', 'Footprints', 'Nonzero changes', 'Third bookings'], chosen.map((d) =>
      ['<button type="button" class="text" data-pick="shape/' + d.id + '">' + (names[d.shape] ?? d.shape) + ' · ' + d.id + '</button>', d.size, fmt(d.count), fmt(d.moving), fmt(d.third)])) +
    '<p>All ' + fmt(f.complete_components) + ' complete footprints contain ' + fmt(f.complete_seams) + ' repairs in ' + directory.classes.length + ' classes, the largest with ' + f.max_size + ' seams. The ' + fmt(f.boundary_components) + ' incomplete footprints touch the buffer and stay separate. This table therefore counts complete footprints only: ' + fmt(f.moving) + ' of the ' + fmt(c.primary.moving) + ' strict contacts with a nonzero change and ' + fmt(f.third) + ' of the ' + fmt(c.booked.formed_third) + ' third bookings. A third booking goes from a home of a strict repair to a neighbour that is not its partner; ' + fmt(c.controls.third_receipts_all_three_core) + ' of them have all three homes in the reporting core, and ' + fmt(f.third) + ' of those lie on complete footprints. A seam has a nonzero change when its lower settled at the home that held the vacancy, which is sampled once per seam, so about half of all seams have one. It is a change inside the repair and no booked transfer.</p>' +
    '<p>A path is a row of repairs in which neighbours share one face. On a shared face each repair leaves a mark, +1 or −1, for the side on which its double sat. In a balanced path the marks cancel on every shared face, and in a path with an interior sum they add on at least one. A branched footprint has a face shared by three or more repairs. These are groupings of records and name no signal.</p>' +
    '<p>On the third bookings of complete footprints whose analyser was set to the axis named Z, one setting in three drawn in the preparation, the receiver’s copy shows the lower level ' + fmt(f.z_lower) + ' times and the upper level ' + fmt(f.z_upper) + ' times. Z names an instrument axis here and no Z boson.</p>' +
    '<p>Footprints join repairs along shared faces. Enrolled quiet contacts join repairs into groups, the candidates listed under <a href="#collective">Collective excitations</a>.</p>' +
    '<p><a href="' + research + 'slice202/CATALOGUE.md">What the entries allow ↗</a></p>' +
    sources(builders.replace('/tree/', '/blob/') + '/ARCHIVE.md#coverage-and-controls', ['directory.json', dataURL('directory.json')]);
  on('shape', (v) => { route('formations', v, size); show(); focus('shape'); });
  on('size', (v) => { route('formations', shape, v); show(); focus('size'); });
  for (const button of el('reading-body').querySelectorAll('[data-pick]')) button.onclick = () => openLookup(button.dataset.pick);
}

// The six prepared releases and the 39 replays of the player.
function releases(c, eligible, lines, history) {
  const groupsOf = eligible.issuer_index.groups;
  const k = eligible.counts;
  const names39 = {catalogue: 'Earlier examples', interior: 'Earlier journal search', beyond: 'Extended journal search', prefix: 'First eligible rows'};
  el('reading-body').innerHTML =
    heading(tag('A, H and B', 'Prepared'), 'Which openings can we replay?',
      'A is a home of a strict repair that issued a third booking, H its partner in the repair and B the third receiver. Of the bookings with all three homes reporting, those with a vacant receiver fix, from the records, which of A’s two contacts was served first and which charge A holds. The player isolates the three homes on a fresh copy and supplies two possible starting fields.') +
    stats([[fmt(k.all_three_core), 'all-core third bookings'], [fmt(k.settled_B_0), 'with a vacant receiver'], ['6', 'preparations'], ['12', 'conditional histories']]) +
    table(['Preparation', 'Sources', 'First meeting', 'A before settlement', 'A settled charge', 'Line · field 0', 'Line · field −1', 'Replay'], groupsOf.map((g, i) => {
      const ex = g.example;
      return [String(i + 1), '<button type="button" class="text" data-pick="release/' + i + '">' + fmt(g.count) + '</button>', history.panels[g.panels[0]].birth_first ? 'A–H' : 'A–B', ['vacancy', 'single', 'double'][ex.loads[0]], inE(ex.settled_charges[0]),
        lines[g.panels[0]].gap.toFixed(8), lines[g.panels[1]].gap.toFixed(8),
        '<a href="./?home=' + ex.owners[0] + '&amp;field=0&amp;step=3">Play</a>'];
    })) +
    '<p class="note">Lines are relative gaps in radians per two local counts between the vacancy and the neutral upper at B. Each count opens the first source of its class. A receiver holding a single (' + fmt(k.settled_B_1) + ') or a double (' + fmt(k.settled_B_2) + ') needs another preparation and detector.</p>' +
    '<h3>39 prepared experiments</h3><p>These 39 examples use 117 distinct homes from the common settlement. Twenty triples lie entirely beyond the earlier cut of the same preparation at radius 7,904. The selection is deliberate. Its proportions do not estimate particle frequencies.</p>' +
    controls(select('selection', 'Selection', [['all', 'All 39 triples'], ...Object.entries(names39)], 'all')) +
    '<div id="v4-triples"></div>' +
    sources(research + 'rest_reference/eligible.md', ['eligible.json', dataURL('eligible.json')], ['long_13952.json', historyURL.href], ['beat.json', beatURL.href]);
  const list = el('v4-triples');
  const render = (which) => {
    list.innerHTML = history.examples.map((ex, i) => {
      if (which !== 'all' && ex.group !== which) return '';
      const homes = ex.owners.map((home, j) => {
        const a = ex.arrival[j];
        return '<p class="note">' + 'AHB'[j] + ' · ' + home + ' · ' + (a ? 'initial load ' + a[2] + ' · incoming slot ' + a[1] + ' at observer 0 · <a href="' + atlas + '&amp;tick=' + a[0] + '#notebook">entry ' + fmt(a[0]) + '</a> of observer 0' : 'no report at observer 0 by entry 13,952') + '</p>';
      }).join('');
      const settings = ex.panels.map((id) => '<a href="./?home=' + ex.owners[0] + '&amp;field=' + lines[id].f + '&amp;step=3">Field ' + signed(lines[id].f) + ' · ' + lineText(lines[id]) + '</a>').join('<br>');
      return '<details><summary>Replay ' + String(i + 1).padStart(2, '0') + ' · A ' + ex.owners[0] + ' · ' + names39[ex.group] + '</summary>' + homes +
        '<p>On the booked A–B comparison the electric changes in thirds were ' + ex.booked.map(signed).join(' and ') + '.</p><p>' + settings + '</p>' +
        '<p><button type="button" class="text" data-offset="' + ex.owners[0] + '" data-slot="' + ex.birth[1] + '">Read A and H in the archive</button></p></details>';
    }).join('');
    for (const b of list.querySelectorAll('[data-offset]')) b.onclick = () => openLookup(null, {offset: +b.dataset.offset, slot: +b.dataset.slot});
  };
  render('all');
  on('selection', render);
  for (const button of el('reading-body').querySelectorAll('[data-pick]')) button.onclick = () => openLookup(button.dataset.pick);
}

// Detector readings on the twelve conditional histories, computed with the registered
// v4 exchange in this browser.
const detectorsV4 = {
  negative: ['Negative at B', (r) => r[2], (r) => r[5]],
  occupied: ['B occupied', (r) => r[3], (r) => r[6]],
  odd: ['Odd A–B', (r) => r[4], (r) => r[7]],
  upper: ['Upper at B', (r) => r[3] - r[2], (r) => r[6] - r[5]],
};
const countsV4 = [0, 1, 2, 3, 4, 8, 20, 2582, 3000, 7904, 13952];
let traces;
function histories(history, eligible) {
  if (!traces) {
    const ids = Object.keys(history.panels).sort();
    traces = ids.map((id, i) => {
      const panel = history.panels[id];
      const sources = eligible.issuer_index.groups.filter((g) => g.panels.includes(id)).reduce((n, g) => n + g.count, 0);
      return {id, i, panel, sources, at: simulate(history, panel)};
    });
  }
  return traces;
}
// A declared charge of one home in units of e, and a difference of two probabilities in percentage points.
const inE = (x) => ({'-3': '−e', 0: '0', 1: '+e/3'})[x] ?? signed(x) + ' e/3';
const points = (d) => (Math.abs(d) < 5e-5 ? '0.00' : (d > 0 ? '+' : '−') + (Math.abs(d) * 100).toFixed(2)) + ' pp';
function readings(key, history, eligible, [detector, count]) {
  const memory = key === 'memory';
  detector ??= memory ? 'odd' : 'upper';
  count = count == null ? (memory ? 2 : 20) : Number(count);
  if (!detectorsV4[detector] || !countsV4.includes(count)) return noMatch(key);
  const [label, live, marked] = detectorsV4[detector];
  const rows = histories(history, eligible).map((h) => ({h, p: live(h.at(count)), q: marked(h.at(count))}));
  const sorted = rows.map((r) => r.p).sort((a, b) => a - b);
  const gap = Math.min(...sorted.slice(1).map((x, i) => x - sorted[i]));
  const distinct = new Set(sorted.map((x) => x.toFixed(6))).size;
  const largest = Math.max(...rows.map((r) => Math.abs(r.p - r.q)));
  el('reading-body').innerHTML =
    heading(tag('Receiver B', 'Prepared'), memory ? 'Does marking every visit change the reading?' : 'Can B tell an upper from a vacancy?',
      memory
        ? 'On identical copies, the unmarked trial keeps indistinguishable alternatives. The control marks all three positions after every visit and averages over the marks. Compare the same detector at the same local count.'
        : 'On identical copies B reports a charge, an occupancy or the odd sign of A–B. Occupancy minus the negative reading isolates the upper (0) at B. Compare all twelve histories at one local count.') +
    controls(
      select('detector', 'Detector', Object.entries(detectorsV4).map(([k, [name]]) => [k, name]), detector),
      select('count', 'Local count', countsV4.map((n) => [n, fmt(n)]), count),
    ) +
    stats(memory
      ? [[(largest * 100).toFixed(2) + ' pp', 'largest marked difference'], [String(rows.filter((r) => Math.abs(r.p - r.q) > 1e-9).length) + ' of 12', 'histories changed by marking'], [fmt(count), 'local counts from release']]
      : [[String(distinct) + ' of 12', 'distinct readings'], [(gap * 100).toFixed(2) + ' pp', 'smallest separation'], [fmt(count), 'local counts from release']]) +
    table(['History', 'Opening', 'Field', 'Sources', 'Unmarked', 'Marked', 'Difference'], rows.map(({h, p, q}) => [
      String(h.i + 1), (h.panel.birth_first ? 'A–H first' : 'A–B first') + ' · A ' + inE(h.panel.charge_A), signed(h.panel.gate_reference), fmt(h.sources),
      pct(p), pct(q), points(p - q)])) +
    (memory
      ? '<p>The marked control records the complete word after every visit. A difference therefore measures interference between alternatives that no observer recorded. The two traces start together at release.</p>'
      : '<p>' + (distinct === 12 ? 'At this count the detector separates all twelve histories. Each estimated probability can be off by ' + (gap * 50).toFixed(2) + ' percentage points and still name its history.' : 'At this count only ' + distinct + ' of the twelve histories give distinct readings. Choose another count or detector.') + ' Several histories share a frequency line, so a frequency alone cannot tell them apart. A mixture of histories can imitate a single history.</p>') +
    '<p><a href="./?detector=' + detector + '&amp;step=' + count + '">Play the first replay with this detector</a> · <a href="#modes">Compare the frequency lines</a></p>' +
    more('How is this computed?', '<p>Each history isolates A, H and B, holds the exterior fixed and alternates the two contacts in priority order. The page runs the registered v4 exchange on the six possible words and checks every stored stop of the release record to 2·10⁻¹¹. Local counts start at release on a fresh copy. They are no time on observer 0’s clock.</p>') +
    sources(research + (memory ? 'slice202/long_13952.md' : 'rest_reference/discrimination.md'), ['long_13952.json', historyURL.href]);
  on('detector', (v) => { route(key, v, count); show(); focus('detector'); });
  on('count', (v) => { route(key, detector, v); show(); focus('count'); });
}

// The stationary lines of the twelve histories.
function modes(lines, history, eligible) {
  const rows = histories(history, eligible).map((h) => ({h, line: lines[h.id]}));
  const distinct = new Set(rows.map((r) => r.line.gap.toFixed(8))).size;
  el('reading-body').innerHTML =
    heading(tag('Receiver B', 'Prepared'), 'Which frequencies can B resolve?',
      'At B, subtract the probability of an upper from that of a vacancy. The difference oscillates with a stationary line on each history. Each sweep uses two local counts, and two windows of 1,024 sweeps measure each line.') +
    stats([['12', 'histories'], [String(distinct), 'distinct lines'], ['2', 'windows of 1,024 sweeps']]) +
    table(['History', 'Opening', 'Field', 'Sources', 'Line (rad / two counts)', 'Early amplitude', 'Late amplitude'], rows.map(({h, line}) => [
      String(h.i + 1), (h.panel.birth_first ? 'A–H first' : 'A–B first') + ' · A ' + inE(h.panel.charge_A), signed(line.f), fmt(h.sources),
      line.gap.toFixed(8) + (line.coincident_high ? ' ·2' : ''), line.readings[0].amplitude.toFixed(5), line.readings[1].amplitude.toFixed(5)])) +
    '<p class="note">·2 marks two coincident lines at the higher frequency. A second starting field splits them.</p>' +
    '<p>On all 39 selected triples the charge and exchange-sign probabilities of two informative visits predict the line at both fields. A common energy offset per conserved upper cancels from every line, so the lines compare preparations.</p>' +
    '<p><a href="#rest">Compare relative energies and returns</a> · <a href="#witness">Separate the histories at one count</a></p>' +
    sources(research + 'rest_reference/README.md', ['beat.json', beatURL.href]);
}

// Each group of eligible issuers selects two field settings on isolated copies.
function rest(c, data) {
  const {index, study} = data;
  if (index.directory_sha256 !== c.index_sha256) throw Error('Mismatched energy directory');
  const rows = Object.keys(study.panels).sort().map((id, i) => {
    const p = energyPanel(data, id), r = p.return_probability;
    const group = Math.floor(i / 2);
    return ['<a href="#lookup/release/' + group + '">Release ' + (group + 1) + '</a>', signed(p.gate_reference),
      interval(p.conserved_duration_excess_interval), interval(p.minimum_mean_interval),
      probability(r.lower_home_count_2, r.lower_home_radius), probability(r.full_arrangement_count_18, r.full_arrangement_radius)];
  });
  const first = study.panels.panel_00;
  const body = el('reading-body');
  body.innerHTML =
    heading(tag('Three homes', 'Simulated follow-up'), 'How much energy does a release carry above its lowest mode?',
      'The archive selects the three homes. On fresh, isolated copies, A visits H and B once each. These two local counts make one sweep. Each of the six preparations has two starting fields on A–B. Many archived triples share the same prediction.') +
    stats([[fmt(index.statistics.releases), 'eligible triples'], [fmt(rows.length), 'settings tested'], ['rad / sweep', 'unit of both intervals']]) +
    '<p>The calculation stops each copy after a randomly chosen number of complete sweeps to isolate the conserved response to a supplied stretch of both visits. <strong>Stretch excess</strong> is how far that response sits above its minimum. The stretch is a setting of the calculation, and no observer’s clock measures it. <strong>Minimum mean</strong> bounds the smallest average excitation among constant generators that repeat the same sweep. Both intervals use radians per sweep.</p>' +
    '<p>After two counts, is the negative charge (the lower) back home? After eighteen, are the lower, upper and vacancy all back in place? Select a release to inspect the first archived example at both fields.</p>' +
    table(['Preparation', 'A–B field', 'Stretch excess', 'Minimum mean', 'Lower home · 2 counts', 'All home · 18 counts'], rows) +
    '<p class="note">Return probabilities include the phase of each calibrated visit: a contact whose phase per visit is taken as known from the registered rule and the supplied field, an input of the calculation. The ± allowances in percentage points (pp) cover simulated sampling and filtering under that calibration. The two sampling budgets give at least 98% joint coverage.</p>' +
    '<h3>Why do the two energy readings differ?</h3>' +
    '<p>The conserved response leaves out part of the phase that determines the return. For <a href="#lookup/release/0">release 1</a> at field 0, using that response alone predicts a ' + pct(first.home_from_duration_only) + ' chance of the lower returning home. Including the two visit phases predicts ' + pct(first.closure.home) + '. A separate simulated charge reading gives ' + pct(first.home_record) + '.</p>' +
    sweepTable(Object.keys(study.panels).sort().map((id,i) => [String(1+Math.floor(i/2)),energyPanel(data,id)])) +
    more('What do the clock and closer-frequency tests add?',
      '<p>These tests use separate v4 preparations. On Level 1, <a href="journal.html#what-does-a-reply-at-count-five-say-about-its-source">observer 12 detects a reply at count five</a>. A relay can use more than one count outside travel. Tying that reply to a property of its source needs a calibrated path and direction.</p>' +
      '<p>On a supplied schedule the <a href="journal.html#what-would-a-million-clock-counts-reveal">million-count test</a> would limit a proposed clock difference if the tick units are equal and the delays unchanged. <a href="journal.html#does-entropy-fix-the-pull">Two ways of estimating area</a> still give different pulls. In a separate Level 3 trial, a <a href="journal.html#which-way-did-the-echo-return">four-count echo</a> has a measurable direction on the detector. The proposed map disagrees.</p>' +
      '<p>On a ten-holder path at radius 7,904, a <a href="journal.html#what-does-a-third-charge-change-in-the-closer-line">new charge comparison</a> resolves about +0.000046 radians per sweep. Changing just the boundary phase reverses the sign. On two prepared copies, a <a href="journal.html#can-two-equal-price-readings-hide-a-transfer">local contact</a> can also distinguish energy transfers hidden by the sweep reading.</p>' +
      '<p>On this radius 13,952 run, <a href="journal.html#can-seven-receivers-agree-on-one-map">a fifth report tests the map</a> used to interpret clock readings. A disagreement at three receivers leaves the geometry open.</p>') +
    more('What do these comparisons leave unchanged?', '<p>These comparisons describe the whole release. Adding the same energy per conserved label leaves both returns and all relative lines unchanged.</p>') +
    '<p><a href="#releases">Prepared openings</a> · <a href="#modes">Compare the twelve lines</a> · <a href="instruments.html">Energy and occupancy tests</a> · <a href="journal.html">Journal</a></p>' +
    sources(guide, ['energy_index.json', dataURL('energy_index.json')], ['lapse.json', dataURL('lapse.json')], ['three_way.json', dataURL('three_way.json')], ['energy_index.bin', dataURL('energy_index.bin')]) +
    '<p class="note"><a href="' + research + 'rest_reference/README.md">Frequency method and controls ↗</a> · <a download href="' + dataURL('census.json') + '">census.json ↓</a></p>';
  const readings = body.querySelector('[role="table"]');
  readings.tabIndex = 0;
  readings.setAttribute('aria-label', 'Relative energy in radians per sweep and predicted returns by release and field');
}

// Four-home preparations and their six-home extensions have distinct witnesses.
// The first example of each is linked to the archived contacts, never to an
// inferred history. The lookup identifies only a preparation in this finite set.
function bridges(w, [which = '14', stop = '9', ...extra]) {
  if (w.manifest_sha256 !== pin || w.run !== run || w.seed !== 2026120202 || w.shot !== 0)
    throw Error('Wrong linked repairs');
  const list = w.patterns.filter((p) => p.isolated_footprints);
  const index = (value, max) => /^[1-9]\d*$/.test(value) && Number(value) <= max;
  if (!index(which, list.length) || !index(stop, 12) || extra.length) return noMatch('bridges');
  const p = list[which - 1];
  const [dl, dr, qa, qc, left, right] = p.pattern;
  const [h, d, both] = p.observations[stop - 1];
  const out = p.outlets;
  const [home, shift, gap, , , apart, , marked] = out.observations[stop - 1];
  const percent = (x) => (100 * x).toFixed(2) + '%';
  const pp = (x) => (x > 0 ? '+' : '') + (100 * x).toFixed(2);
  const address = (label, e) =>
    '<a href="?offset=' + e.offsets[0] + '&amp;slot=' + e.slots[0] + '#lookup">' + label + '</a>';
  const contacts = (f) => [
    ...(f.left_end ? [address('H–X', f.left_end)] : []),
    address('A–H', f.left), address('A–C', f.middle), address('C–D', f.right),
    ...(f.right_end ? [address('D–Y', f.right_end)] : []),
  ].join(' · ');
  const signature = (q) => [5, 8].flatMap((k) => q.observations[k].slice(0, 2));
  const labels = ['H at 6', 'D at 6', 'H at 9', 'D at 9'];
  const after = (flag) => flag ? 'before' : 'after';
  el('reading-body').innerHTML =
    heading(tag('Linked repairs', 'Archive and new copies'), 'Can two separate repairs act together?',
      'H and A repair one contact. C and D repair another. The enrolled quiet contact A–C links them. The archive holds ' + fmt(w.patterns.reduce((n, q) => n + q.count, 0)) + ' such bridges between two repairs, and the release tests below use the ' + fmt(list.reduce((n, q) => n + q.count, 0)) + ' whose two repairs are each a single-seam footprint. Choose a pattern to compare two experiments on new copies.') +
    controls(select('bridge-choice', 'Pattern · changes at A and C in units of e', list.map((q, i) =>
      [i + 1, (i + 1) + ' · ' + q.pattern.slice(0, 2).map(signed).join(', ') + ' · ' + fmt(q.count) + ' links']), which),
      select('bridge-stop', 'Matched comparisons', p.observations.map((_, i) => [i+1, i+1]), stop)) +
    '<p><strong>Archived pattern ' + which + '.</strong> A records ' + signed(dl) + ' and C records ' + signed(dr) +
    ' in units of e, each three thirds. Their settled charges are ' + signed(qa) + ' and ' + signed(qc) + '. A repairs ' + after(left) +
    ' the quiet meeting and C repairs ' + after(right) + ' it. Each comparison below stops a fresh copy with the other contacts held fixed.</p>' +
    '<h3>Are the outer readings independent?</h3>' +
    '<p>On H–A–C–D, H reports the lower label with probability ' + percent(h) + ' and D with ' + percent(d) +
    '. Independent outcomes would give both lower with probability ' + percent(h*d) + '.</p>' +
    stats([[percent(both), 'both lower'], [pp(both-h*d), 'difference in percentage points'],
      [fmt(p.count), 'links with this pattern']]) +
    '<p>Inspect the archived contacts for the first example · ' + contacts(p.first) + '</p>' +
    more('All twelve comparisons with controls', '<p>Each difference is the joint probability minus the product of the two individual probabilities, in percentage points. Parking turns off exchange at A–C. Marking records every intermediate placement.</p>' +
      table(['Count','Both lower','Difference','Parked','Marked'], p.observations.map((r,i) => [i+1,percent(r[2]),...r.slice(3).map(pp)]))) +
    '<div id="pair-return"></div>' +
    '<h3>What happens with room to move?</h3>' +
    '<p>In ' + fmt(out.count) + ' of those links, H and D each met an empty neighbour after their repair. Open those two contacts as well, giving X–H–A–C–D–Y. All six observers compare which four sites are occupied at the end.</p>' +
    stats([[percent(home), 'original four sites'], [percent(shift), 'four together one site over'], [percent(gap), 'a gap between occupants']]) +
    '<p>Marking intermediate placements gives ' + percent(marked) + ' shifted. With the middle exchange parked a shift has probability zero, and ' +
      percent(apart) + ' of the final readings have a gap. A shifted final reading can also arise through separate exchanges. It does not establish binding.</p>' +
    '<p>Inspect the first example with both exits · ' + contacts(out.first) + '</p>' +
    more('All twelve comparisons with both exits', table(['Count','Shifted','Marked shift','Gap','Gap with middle off'],
      out.observations.map((r,i) => [i+1,...[1,7,2,5].map((k)=>percent(r[k]))]))) +
    '<p>Try <a href="#bridges/14/9">pattern 14 at nine</a> for the outer readings or <a href="#bridges/25/11">pattern 25 at eleven</a> for the largest shift. Both examples were selected after comparing the predictions.</p>' +
    more('Identify a four-home pattern from four readings',
      '<p>Enter the percentage of lower readings at each end on fresh four-home copies. The 56 predictions differ by at least 5.19 percentage points in at least one entry for each pair. This check allows 2.5 points of error per entry. It assumes the same preparation and calibration. It cannot identify a particle.</p>' +
      controls(...signature(p).map((x,i) => '<label>' + labels[i] + ' (%)<input id="linked-' + i + '" type="number" min="0" max="100" step="any" value="' + (100*x).toFixed(3) + '"></label>')) +
      '<p role="status" id="linked-answer"></p>') +
    '<p>These counts specify local comparisons in the release calculation. The archive records the starting contacts. It supplies no elapsed time for this follow-up.</p>' +
    '<p><a href="particles-bosons.html#v4-quiet-bridges">Composite test</a> · <a href="#neutral">Neutral regions</a> · <a href="particles-bosons.html#v4-weak-survey">Full survey of the charged changes</a> · <a href="#collective">Groups of three or more repairs</a></p>' +
    sources(builders + '/WEAK.md', ['Linked repairs and charge survey', dataURL('weak.json')]);
  const panel = el('pair-return');
  Promise.all([import('./v4-collective.js'),import('./v4-collective-measures.js')])
    .then(async ([{loadCollective},{loadMeasures}]) => {
      const m = await loadMeasures(await loadCollective());
      if (!panel.isConnected) return;
      const n = qa === qc ? 2 : 3;
      const holders = [qa === -1 ? 'A' : 'H', qc === -1 ? 'C' : 'D'];
      const rows = ['0','-1'].map((f) => {
        const {probability,lower} = m.by_field_and_unlike[f][n];
        return [f === '0' ? '0' : '−1', percent(probability), percent(m.by_field_and_unlike[f][2].probability), '≥ ' + (Math.floor(1e5*lower)/1e5).toFixed(5)];
      });
      panel.innerHTML = '<h3>Did both negative charges return?</h3>' +
        '<p>In a separate one-sweep trial, ' + holders.join(' and ') + ' ask whether they still hold both lowers (−e each) after ' + (left===right?2:3) + ' matched counts. Compare these four homes with the middle bridge active and held still. The trial isolates these two repairs even when they belong to a larger group.</p>' +
        table(['Incoming field','Both return','Bridge held','Excess energy'],rows) +
        '<p class="note">The last column bounds the mean excitation above the lowest mode in radians per sweep with the bridge active. <a href="https://github.com/FloatingPragma/observer-patch-holography/blob/f631a791cd8f2e81352e6febd675ab7f4b7f97ae/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/pair_return.md">Field settings and controls ↗</a></p>';
    }).catch((e) => { if (panel.isConnected) panel.textContent='The one-sweep comparison could not be verified. '+e.message; });
  const match = () => {
    const observed = labels.map((_,i) => el('linked-' + i).valueAsNumber);
    const valid = observed.every((x) => x >= 0 && x <= 100);
    const hits = list.filter((q) => signature(q).every((x,i) => Math.abs(100*x-observed[i]) <= 2.5));
    el('linked-answer').textContent = !valid ? 'Enter four percentages from 0 to 100.' :
      hits.length === 1 ? 'Consistent with pattern ' + (list.indexOf(hits[0])+1) + '.' :
      hits.length ? 'Several patterns fit.' : 'No pattern fits within 2.5 percentage points.';
  };
  labels.forEach((_,i) => el('linked-' + i).oninput = match);
  match();
  for (const id of ['bridge-choice', 'bridge-stop']) on(id, () => {
    const args = [el('bridge-choice').value, el('bridge-stop').value];
    route('bridges', ...args);
    bridges(w, args);
    focus(id);
  });
}

// Preserve the complete path, each outward address and the comparison with
// shifted charge labels. These regions use all eligible quiet contacts.
// Share of n independent singles of the declared sampler (three letters at +1 third, one at 0, one at −3) that sum to s thirds.
const drawn = (n, s) => {
  let d = new Map([[0, 1]]);
  for (let i = 0; i < n; i++) {
    const e = new Map();
    for (const [k, p] of d) for (const [v, q] of [[1, 3 / 5], [0, 1 / 5], [-3, 1 / 5]]) e.set(k + v, (e.get(k + v) ?? 0) + p * q);
    d = e;
  }
  return d.get(s) ?? 0;
};
function neutral(sums, [size = '2', target = '0', ...rest]) {
  if (sums.run !== run || sums.manifest_sha256 !== pin || sums.weak_sha256 !== weakDigest ||
      sums.seed !== 2026120202 || sums.shot !== 0) throw Error('Wrong regional charge survey');
  if (!['1','2'].includes(size) || !['0','-3'].includes(target) || rest.length) return noMatch('neutral');
  const r = sums.regions[size-1];
  const first = r.first[target];
  const count = Object.values(r.observed).reduce((x,y) => x+y, 0);
  const share = (x) => (100 * x).toFixed(1) + '%';
  const independent = (total) => drawn(3 * size, Number(total) + 3 * size);
  const edges = first.path.concat(first.outward);
  const sum = (values) => values.map(signed).join(', ');
  el('reading-body').innerHTML =
    heading(tag('Complete regions'), 'Can nearby charges make the whole region neutral?',
      'The two homes of a strict repair hold −e together, the charge of the double that entered it. Three neighbours at +e/3 each can balance it. Choose a region and compare the recorded charges with a control that shifts the charges by one held single in reporting order.') +
    controls(select('neutral-size','Region',[['1','One repair, three singles and a vacancy'],['2','Two repairs and six singles']],size),
      select('neutral-target','Total',[['0','Neutral'],['-3','−e']],target)) +
    stats([[fmt(count),'regions checked'], [fmt(r.observed[target]),'recorded matches'], [fmt(r.shifted[target]),'matches after shifting']]) +
    '<p>Every outward contact is quiet. The control keeps the same geometry and changes who supplies each neighbouring charge. Similar counts occur even with this reassignment. The regions can overlap.</p>' +
    '<p>Independent draws of the declared sampler, in which three of the five letters of a single carry +e/3, one 0 and one −e, give this total on ' + share(independent(target)) + ' of such regions. The archive shows ' + share(r.observed[target] / count) + '. Every total of the table below occurs at the rate of independent draws within sampling error.</p>' +
    '<h3>First recorded match</h3><p>In thirds of e, the homes along the central path give ' + sum(first.central_thirds) +
    '. The outside neighbours give ' + sum(first.outer_thirds) + ', in the order of the outward contacts below. A vacancy contributes zero.</p>' +
    table(['Contact','Observers','Slots','Ports'],edges.map((e,i)=>[
      '<a href="?offset=' + e.offsets[0] + '&amp;slot=' + e.slots[0] + '#lookup">' + (i<first.path.length?'Path':'Outward') + '</a>',
      e.offsets.join(' ↔ '),e.slots.join(' ↔ '),e.ports.join(' ↔ ')])) +
    more('All regional charges',table(['Thirds of e','Recorded','Shifted','Independent draws'],Object.keys(r.observed)
      .sort((a,b)=>Number(a)-Number(b)).map((x)=>[signed(Number(x)),fmt(r.observed[x]),fmt(r.shifted[x]),fmt(Math.round(independent(x)*count))]))) +
    '<p>These are sums at settlement. The <a href="#bridges/25/11">release test</a> uses different preparations. To identify a neutral weak carrier, the same region would need a distinctive response in another measurement.</p>' +
    '<p><a href="particles-bosons.html#v4-neutral-regions">What a neutral total can and cannot identify</a></p>' +
    sources(builders + '/WEAK.md', ['Neighbourhoods and controls', dataURL('weak-sums.json')]);
  for (const id of ['neutral-size','neutral-target']) on(id, () => {
    const args = [el('neutral-size').value, el('neutral-target').value];
    route('neutral', ...args);
    neutral(sums,args);
    focus(id);
  });
}

function species(regions) {
  if (regions.manifest_sha256 !== pin || regions.run !== run) throw Error('Wrong regional readings');
  const ranks = standings();
  const score = (g) => ranks.find((r) => r.id === g.id);
  el('reading-body').innerHTML =
    heading(tag('Candidate groups', 'Assessed'), 'Which Standard Model targets fit these records?',
      'Thirty particle names share thirteen groups of possible readings. Each group earns one point per question its records answer: ' + particleTests.join(', ').toLowerCase() + '. Charge narrows the search. No species has been identified.') +
    stats([['30', 'particle names'], [String(particleGroups.length), 'groups of readings'], [String(Math.max(...ranks.map((r) => r.score))) + ' / 5', 'highest score']]) +
    table(['Group', 'Particles', 'Score', 'Reading · archived record or calculated copy, as stated'], particleGroups.map((g) => [
      g.name, g.particles.map((p) => p.symbol).join(' '), score(g).score + ' / 5', g.reading])) +
    '<p><a href="standard-model.html">Open the Standard Model table</a> · <a href="particle-guide.html">Identification guide</a></p>' +
    '<p>Regional charge sums earn source credit only. Compare the <a href="particles-quarks.html#v4-regional-charges">fractional sums</a> and the <a href="particles-leptons.html#v4-positive-region">positive unit</a> with shifted readings.</p>' +
    '<p>See what the <a href="particles-bosons.html#v4-photon-light">photon</a>, <a href="particles-bosons.html#v4-colour-relay">gluon</a>, <a href="particles-bosons.html#v4-scalar-line">Higgs</a>, <a href="particles-bosons.html#v4-boson-census">W</a> and <a href="particles-bosons.html#v4-boson-decays">Z</a> tests can distinguish. <a href="#bridges/25/11">Explore linked repairs</a>.</p>' +
    '<p><a href="' + builders.replace('/tree/', '/blob/') + '/MARKERS.md#what-earns-a-point">How a point is earned ↗</a></p>' +
    sources(builders + '/REGIONS.md', ['Regional readings and controls', dataURL('regions.json')]).replace('Method and controls ↗', 'Regional sums: method and controls ↗');
}

function heard(meta) {
  const [none, one, two] = meta.covered.homes_per_triple;
  const all = meta.triples - none - one - two;
  el('reading-body').innerHTML =
    heading(tag('Observer 0', 'Journal'), 'Which triples did observer 0 hear?',
      'Each eligible triple has three homes. Observer 0 receives their initial loads in its own journal. Count how many of the three reports had arrived by its entry 13,952.') +
    stats([[fmt(meta.triples), 'eligible triples'], [fmt(all), 'all three heard'], [bits(entropy([none, one, two, all])), 'bits across outcomes']]) +
    '<h3>Reports received of the three</h3>' + bars([['none', none], ['one', one], ['two', two], ['all three', all]]) +
    '<p>An absent report can still arrive after the last recorded entry. The journal is open at entry 13,952 and carries no closure seal. The later release counts of the player belong to separate experiments on fresh copies.</p>' +
    '<p><a href="#arrival">Which loads reached the centre?</a> · <a href="' + atlas + '#notebook">Observer 0’s notebook</a></p>' +
    sources(research + 'rest_reference/arrivals.md', ['arrivals.json', dataURL('arrivals.json')]);
}

// Open the lookup and read one entry. pushState fires no hashchange, so the lookup
// mounts once.
async function openLookup(group, request) {
  if (location.hash !== '#lookup') {
    history.pushState(null, '', '#lookup');
    await show();
  }
  const reader = await lookup;
  if (group) reader?.pick(group);
  else if (request) reader?.inspect(request);
  el('reading-body').scrollIntoView({block: 'start'});
}

async function lookupView(args = []) {
  const body = el('reading-body');
  body.innerHTML = heading(tag('Two neighbours'), 'Read a pair of records',
    'Choose a comparison and an entry number, or enter a home offset and slot. Each lookup reads the two records from the public archive and checks them against each other. The examples load a recorded pair.') +
    '<div id="v4-lookup"></div>' +
    more('Scope and machine-readable records', '<p>Level 202 · radius 13,952 · 96 buffer rings · seed 2026120202 · shot 0 · release 20261203-electric-seams-v1. The primary settlement is shared by v3 and v4. Only the prepared releases test the extra v4 exchange.</p><p>Manifest SHA-256 <code>' + pin + '</code></p>') +
    sources(builders, ['manifest.json', cdn + run + '/manifest.json'], ['directory.json', dataURL('directory.json')]);
  lookup = mountLookup(el('v4-lookup'), {after: groupNote});
  const reader = await lookup;
  if (args.length) reader?.pick(args.join('/'));
}

// A pair whose homes belong to a group of three or more linked repairs names that group.
let noted = 0;
async function groupNote(r, receipt) {
  // The note belongs to this rendering of the pair only: a later lookup replaces the heading.
  const mine = ++noted, head = receipt.firstElementChild, current = () => mine === noted && head?.isConnected;
  try {
    const {loadCollective, groupOfHome} = await import('./v4-collective.js');
    const c = await loadCollective();
    const found = new Map();
    for (const owner of [r.a, r.b]) {
      const g = await groupOfHome(c, owner.offset);
      if (g && !found.has(g.id)) found.set(g.id, {g, offset: owner.offset});
    }
    if (!current()) return;
    for (const {g, offset} of found.values()) {
      const t = c.topologies.find((x) => x.id === g.topology), shape = c.shapes.find((x) => x.id === t.shape);
      receipt.insertAdjacentHTML('beforeend', '<p class="note" data-group="' + g.id + '">Home ' + fmt(offset) + ' belongs to group ' + fmt(g.id) +
        ': ' + g.repairs + ' strict repairs joined by ' + g.bridges + (g.bridges === 1 ? ' bridge' : ' bridges') + ', topology T' + t.id + ' · ' + shape.name +
        '. <a href="#collective/group/' + g.id + '">Open the group in Collective excitations</a></p>');
    }
  } catch (e) {
    if (current()) receipt.insertAdjacentHTML('beforeend', '<p class="note">Could not check the collective catalogue for this pair.</p>');
  }
}

const legacy = {'v4-find': 'lookup', 'v4-shapes': 'formations', 'v4-sample': 'releases', 'v4-releases': 'releases', 'v4-charge': 'primary', 'v4-energy': 'rest'};
const decode = (part) => { try { return decodeURIComponent(part); } catch { return part; } };
let serial = 0;
async function show() {
  const ticket = ++serial;
  const parts = location.hash.slice(1).split('/').map(decode);
  let key = legacy[parts[0]] ?? parts[0];
  if (!key) key = new URL(location.href).searchParams.has('offset') ? 'lookup' : 'primary';
  const args = parts.slice(1).filter((x) => x !== '');
  const links = [...document.querySelectorAll('#instruments a')];
  const selected = links.find((a) => a.hash === '#' + key);
  const tabs = {readings: el('show-readings'), formations: el('show-formations'), collective: el('show-collective'), lookup: el('show-lookup')};
  const tab = ['formations', 'collective', 'lookup'].includes(key) ? key : 'readings';
  for (const a of links) a.toggleAttribute('aria-current', a === selected);
  for (const [k, a] of Object.entries(tabs)) if (k === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  const body = el('reading-body');
  if (!selected) return noMatch('primary');
  if (key === 'lookup' && body.dataset.ready === 'lookup') {
    if (args.length) (await lookup)?.pick(args.join('/'));
    return;
  }
  delete body.dataset.ready;
  body.innerHTML = '<p role="status">Checking the tables against their receipts…</p>';
  try {
    // Each view names the records it needs. They load first; a view renders only while its
    // hash is still the current one, so a slow file cannot overwrite a later choice.
    const info = ['information'];
    const views = {
      primary: [info, (d) => information(key, d, args)],
      load: [info, (d) => information(key, d, args)],
      booked: [info, (d) => information(key, d, args)],
      arrival: [info, (d) => information(key, d, args)],
      routes: [['census'], routes],
      neutral: [['sums'], (s) => neutral(s, args)],
      bridges: [['weak'], (w) => bridges(w, args)],
      collective: [[], async () => (await import('./v4-collective.js')).showCollective(el('reading-body'), args, {route, noMatch})],
      formations: [['census', 'directory'], (c, d) => formations(c, d, args)],
      lookup: [[], () => lookupView(args)],
      releases: [['census', 'eligible', 'lines', 'history'], releases],
      witness: [['history', 'eligible'], (h, e) => readings('witness', h, e, args)],
      memory: [['history', 'eligible'], (h, e) => readings('memory', h, e, args)],
      modes: [['lines', 'history', 'eligible'], modes],
      rest: [['census', 'energy'], rest],
      species: [['regions'], species],
      heard: [['arrivals'], heard],
    };
    const [needs, render] = views[key];
    const loaded = await Promise.all(needs.map((name) => get(name)));
    if (ticket !== serial) return;
    await render(...loaded);
    if (ticket === serial) body.dataset.ready = key;
  } catch (e) {
    if (ticket === serial) body.innerHTML = '<p role="alert">Could not verify this table against its receipt. Reload to retry or <a href="#lookup">read a pair from the archive</a>.</p>';
    console.error(e);
  }
}

export async function showCatalogue() {
  addEventListener('hashchange', show);
  await show();
}
