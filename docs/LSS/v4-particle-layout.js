// The static frames of the v4 particle pages in the markup of their v3 counterparts:
// the Standard Model table (standard-model.html), the three family pages, the particle
// guide and the source catalogue. tools/site-pages.mjs writes them into docs/v4/; the
// view v4-particles.js adds search, the source records and the downloads. Every reading
// and score here is the v4 assessment of v4-particles-data.js. The guide's two
// paragraphs on what each Standard Model particle is describe the target, not a
// measurement, and are shared with v3 (docs/data/particle-guesses.json).
import background from '../data/particle-guesses.json' with {type: 'json'};
import directory from './data/reciprocal_seam_v4/directory.json' with {type: 'json'};
import cut from './data/reciprocal_seam_v4/census.json' with {type: 'json'};
import receipts from './data/receipts.json' with {type: 'json'};
// The digest of a shipped data file. A file without a pinned digest stops the build.
const sha = (path) => {
  const digest = receipts.files[path];
  if (!/^[0-9a-f]{64}$/.test(digest ?? '')) throw Error('No pinned digest for ' + path);
  return digest;
};
import {readFile} from 'node:fs/promises';
import {census, checkRecords, designs, evidence, families, groups, lightMarks, recordURL, standings, study, tests} from './v4-particles-data.js';
import {decodeHistory} from './v4-player-kernel.js';
import {describe, names} from './v4-catalogue.js';

// The verified 39 sources with the probe, marker, contrast, encounter and delayed receipts.
// Only the page generator imports this module, so it reads them from disk once.
const data = Object.assign(checkRecords(await decodeHistory(await readFile(recordURL))), await evidence());

export const archive = 'https://floatingpragma.ai/experiments/lss202-data.html?law=v4';
const fmt = (n) => n.toLocaleString('en-US');
const link = (href, text) => '<a href="' + href + '">' + text + '</a>';
const source = (path, text) => link(study + path, text);
// Research notes whose numbers a text quotes are linked at the commit that holds them.
const pinned = (path, text, at = '35d5b84948b85dd95ccd85b81b62833a73de490d') => link(study.replace('/blob/main/', '/blob/' + at + '/') + path, text);
// The research commit of 15 December that holds the charged-pair, exchange and geometry notes.
const dec15 = '1f77fe8bd8b7b1277031a8bfda6b4b3328de1083';
// The commit that merged the notes on proposed changes of the law.
const merged = '141989a69cfc5f4bb28c38f9f67198638f8e3d56';
// A study note of this repository that is no family folder.
const collider = (path, text) => link(methods.replace('MARKERS.md', path), text);
const replay = (a) => link('./?home=' + a + '&amp;detector=occupied&amp;field=0&amp;step=4', 'Open in player');
const band = (links) => '<p class="experiment-links">' + links.join(' · ') + '</p>';
const note = (txt) => '<p>' + txt + '</p>';
// A collapsed experiment entry as on the v3 family pages: the question, the short answer,
// then the preparation, the numbers and the links.
// tests names the questions of the manual the entry answers (1 substrate, 2a field
// measurements, 2b consensus spacetime) and who reads the result.
const detail = (id, title, answer, body, tests = '') =>
  '<details class="experiment" id="v4-' + id + '"><summary><strong>' + title + '</strong></summary>' +
  (tests ? '<p class="scope">' + tests + '</p>' : '') +
  '<p><strong>' + answer + '</strong></p>' + body + '</details>';
// Filled by v4-particles.js from the verified source records.
const example = (kind) => '<div class="v4-example" data-example="' + kind + '"><p class="candidate-status">Verifying the source records…</p></div>';
const ranks = standings();
const scoreFor = (id) => ranks.find((r) => r.id === id);
// A question counts as answered through one design of the assessment. Say which, and whether its reading is
// an archived record or a calculation on prepared copies.
// The exchange study of 15 December read one part of the fourth question for three groups. It earns no point.
const exchangeRead = {
  'charged-leptons': 'Open · exchange sign of two bare lowers at a junction, calculated on Level 4 copies: +1, where a fermion gives −1 · the sign of a booked exchange and a rotation are open',
  'anti-down-type': 'Open · exchange sign of two bare singles of one colour at a junction, calculated on Level 4 copies: +1, where a fermion gives −1 · the sign of a booked exchange and a rotation are open',
  neutrinos: 'Open · the junction reader reads charge, so uppers enter it only as a reference pair',
};
const answeredBy = (g, t) => {
  const d = designs.find((x) => x.question === tests.indexOf(t) && x.leads.includes(g.id));
  if (d) return 'Answered · ' + d.name.toLowerCase() + ' · ' + (d.replay ? 'calculated on copies' : 'archived records');
  if (t === 'Receiver' && g.id === 'photon') return 'Open · in calculations with a supplied joint step a second group takes up to .71 of one quantum, and homes across the slice answer to a released group, which earns no point';
  return (t === 'Spin or field representation' && exchangeRead[g.id]) || 'Open';
};
const scope = 'Reciprocal Seam v4 &nbsp; / &nbsp; Level 202 · radius 13,952';
const familyPage = (family) => 'particles-' + family.toLowerCase() + '.html';
// Of the 39 pinned source records (long_13952.json), 20 booked readings deliver −e to B.
const charged = 20;
const raw = (name) => '../LSS/data/reciprocal_seam_v4/' + name + '.json';
// The family experiments of 14 December: method, audit corrections and every reading.
const familyLinks = (name, ...extra) => band([...extra,
  link(methods.replace('MARKERS.md', 'families/' + name + '/NOTE.md'), 'Method, controls and audit corrections ↗'),
  link(methods.replace('MARKERS.md', 'families/' + name + '/' + name + '.json'), 'All readings (JSON) ↗')]);
const methods = 'https://github.com/muellerberndt/large-defect-collider/blob/main/science/reciprocal_seam_v4/MARKERS.md';
// A small table inside an entry. The first column names the row.
const grid = (label, heads, rows) => '<div class="sort-scroll"><table class="v4-marks" aria-label="' + label + '"><thead><tr>' +
  heads.map((h) => '<th scope="col">' + h + '</th>').join('') + '</tr></thead><tbody>' +
  rows.map(([first, ...rest]) => '<tr><th scope="row">' + first + '</th>' + rest.map((x) => '<td>' + x + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
const marksTable = () => grid('Marks of light', ['Mark of light', 'What the calculations show', 'Standing'], lightMarks);
// The census of 14 December (families/sm_sort): which Standard Model groups each catalogued class
// can still join. The table is built from the census JSON when the pages are written, so it shows
// the census values themselves. A weight a | b gives the sharp and the connected weak account.
const sortCensus = JSON.parse(await readFile(new URL('../../science/reciprocal_seam_v4/families/sm_sort/sm_sort.json', import.meta.url), 'utf8'));
const sortGroups = {
  Leptons: [['charged leptons', 'Charged leptons'], ['charged antileptons', 'Charged antileptons'], ['neutrinos', 'Neutrinos']],
  Quarks: [['up', 'Up'], ['anti-up', 'Anti-up'], ['down', 'Down'], ['anti-down', 'Anti-down']],
  Bosons: [['photon', 'Photon'], ['gluon', 'Gluon'], ['W+', 'W⁺'], ['W-', 'W⁻'], ['Z', 'Z'], ['Higgs', 'Higgs']],
};
const sortSymbol = {e_L: 'e<sub>L</sub>', e_R: 'e<sub>R</sub>', u_L: 'u<sub>L</sub>', u_R: 'u<sub>R</sub>', d_L: 'd<sub>L</sub>',
  d_R: 'd<sub>R</sub>', 'e^c': 'e<sup>c</sup>', 'u^c': 'u<sup>c</sup>', 'd^c': 'd<sup>c</sup>', ebar: 'ē', ubar: 'ū', dbar: 'd̄',
  nu: 'ν', nubar: 'ν̄', H: 'H', 'H+': 'H⁺', 'H-': 'H⁻', Hconj: 'H̃', W3: 'W³', B: 'B', '(8,0,0)': 'octet'};
const sortUnit = {'5 regional groups': ' subset readings', '6a neighbourhoods of one repair': ' regions',
  '6b neighbourhoods of two linked repairs': ' regions', '6c group neighbourhoods': ' regions', '8 booked pairs': ' pairs',
  '9 sharp triples': ' triples'};
// The routes of a booking as the catalogue names them, from the issuer's formed flag and the receiver's load.
const sortRoute = {formed_to_partner: 'repair home to its partner', formed_to_third: 'repair home to a third home',
  held_to_held: 'held single to held single', held_to_nonsingle: 'held single to a vacancy or double'};
// A short name for a class: neighbourhoods by their repairs and neighbours, regional groups by their homes.
function sortLabel(c) {
  if (c.family === '1 stocks') return c.name + ' stocks';
  if (c.family === '2 strict repairs') return 'strict repairs';
  if (c.family === '7 field lead') return 'face-field lead';
  if (c.family === '8 booked pairs') return 'booked ' + (c.pairs ?? c.name) + ', ' + (sortRoute[c.route] ?? c.route);
  if (c.family === '9 sharp triples') return 'sharp triples ' + c.name.replace('H-A-B, ', 'H–A–B with ');
  let m = c.name.match(/^(\d+) repairs \+ neighbours, Q=-?\d+: (\d+) colour, (\d+) upper/);
  if (m) return m[1] + ' linked repairs with ' + m[2] + ' colour' + (+m[3] ? ' and ' + m[3] + ' upper' : '') + ' neighbours';
  m = c.name.match(/^(\d+) repair\(s\), Q=-?\d+: (\d+) colour singles held/);
  if (m) return (m[1] === '1' ? 'one repair' : m[1] + ' linked repairs') + ' with ' + m[2] + ' colour neighbours';
  return c.name.replace(/^([A-D,]+): /, '$1: ');
}
function sortLines(target) {
  // One line per class label and set of matched multiplets; classes that differ only in their number
  // of vacant neighbours share a label and add their counts. The route of a booking is part of its
  // label, so bookings on different routes keep separate lines. A cell that the catalogue tables
  // leave mixed is listed as possible, with the count of the whole cell.
  const lines = new Map();
  const count = (x) => (x.range ? fmt(x.range[0]) + '–' + fmt(x.range[1]) : fmt(x.count)) + (sortUnit[x.family] ?? '');
  for (const c of sortCensus.classes) {
    const possible = !c.survivors.includes(target) && (c.possible_survivors ?? []).includes(target);
    if (!c.survivors.includes(target) && !possible) continue;
    const matched = possible ? 'possible: the cell mixes ' + c.contents_possible.length + ' contents' :
      (sortCensus.contents[c.content_id].C2.matched?.[target] ?? []).map((m) => sortSymbol[m.multiplet.split(' ')[0]] +
        (m.w_sharp === null ? '' : ' ' + (m.w_sharp === m.w_connected ? m.w_sharp : m.w_sharp + ' | ' + m.w_connected))).join(', ');
    const key = sortLabel(c) + '\u0000' + matched;
    const line = lines.get(key) ?? {label: sortLabel(c), family: c.family, matched, count: 0};
    line.count += c.count ?? 0;
    if (c.count_range) line.range = line.range ? line.range.map((v, i) => v + c.count_range[i]) : [...c.count_range];
    lines.set(key, line);
  }
  const sources = sortCensus.per_target[target].field_sources;
  return [...lines.values()].map((x) => '<span>' + x.label + ' · ' +
    (x.family === '7 field lead' ? fmt(sources) + ' source repairs' : count(x)) + ' · ' + x.matched + '</span>').join('');
}
// W± match no catalogued class; the smallest content with their numbers is named instead.
const sortMissing = {'W+': 'an archived aperture of five named homes with three colour singles and two uppers, which no catalogued aperture holds; the boson census below counts connected groups of single homes with this content in two archived windows · 1 · several observers, the five homes',
  'W-': 'an archived aperture of five named homes with three colour singles and two lowers, which no catalogued aperture holds; the boson census below counts connected groups of single homes with this content in two archived windows · 1 · several observers, the five homes'};
function sortNext(target) {
  const seen = new Map();
  for (const c of sortCensus.classes.filter((x) => x.survivors.includes(target)))
    for (const n of sortCensus.contents[c.content_id].next) seen.set(n.reading, n);
  // The census of 14 December lists the exchange comparison as a reading to come. The junction study of
  // 15 December read its first part, so the line names what was read and what remains.
  const now = (text) => text === 'exchange half: two identical copies of the class compared by named observers'
    ? 'exchange half: the junction sign of two bare lowers and of two colour singles of one colour is read, +1 on calculated Level 4 copies; two equal groups in one pure state, prepared independently and moved as wholes, follow with +1, and independent mixed states give between 0 and +1; the sign under a booked exchange or the strict write, and groups whose members meet or part on the way, remain'
    : text;
  return [...seen.values()].map((n) => '<span>' + now(n.reading).replace(/ \((colour_symmetry|weak_currents|photon_field)[^)]*\)/, '') +
    ' · ' + n.level + ' · ' + n.scope + '</span>').join('');
}
function sortTies(target) {
  // Other groups that stay on the same classes, named by class when they share only one or two.
  const own = sortCensus.classes.filter((x) => x.survivors.includes(target)), names = Object.values(sortGroups).flat();
  const labels = new Set(own.map(sortLabel)), shared = new Map();
  for (const c of own) for (const t of c.survivors) if (t !== target) shared.set(t, (shared.get(t) ?? new Set()).add(sortLabel(c)));
  return [...shared].map(([t, on]) => '<span>' + names.find(([id]) => id === t)[1] + ' on ' +
      (on.size === labels.size ? 'every class' : on.size <= 2 ? [...on].join(' and ') : on.size + ' of ' + labels.size + ' classes') + '</span>').join('') +
    (sortCensus.targets[target].statistics === 'fermion' && own.length ? '<span>exchange flag: the declared exchange of identical labels is symmetric</span>' : '');
}
const sortTable = (family) => '<div class="sort-scroll"><table class="v4-sort" aria-label="' + family +
  ': catalogued classes by Standard Model group"><thead><tr><th>Group</th><th>Compatible classes · count · multiplet and weight</th>' +
  '<th>Still open</th><th>Next separating reading · question · who reads</th></tr></thead><tbody>' +
  sortGroups[family].map(([id, name]) => '<tr><th scope="row">' + name + '</th><td>' +
    (sortLines(id) || '<span>none</span>') + '</td><td>' + (sortTies(id) || '<span>—</span>') + '</td><td>' +
    (sortNext(id) || '<span>' + sortMissing[id] + '</span>') + '</td></tr>').join('') +
  '</tbody></table></div>';
// One census entry per family page: the table, then how the stages, weights and flags are read.
const sortEntry = (family, answer) => detail('census-' + family.toLowerCase(),
  family + ' · Which catalogued classes can each group still match?', answer,
  sortTable(family) +
  note('Each class is one aperture on the archived records, from the stock of one home to booked pairs, sharp triples and the neighbourhood of a group of repairs. Its charge and label content are read through the declared five-level code. A group stays when its charge matches, its colour channel has weight above zero under the declared preparation, and the weak sign and hypercharge of the declared code fit one of its multiplets. On the face-field lead a gapped boson also leaves, because both declared readers read the field gapless. Every stage acts on every class, so the order does not change what stays.') +
  note('The colour weight assumes each colour single is maximally mixed and independent of the others. Where two weights are given, the first reads every weak label as its charge record, the weight a matter-only reader assigns, and the second reads each strict pair with its link as the declared singlet. Where its cells can tell the two apart, the archive follows the producer’s declared singlet table, so neither weight is an outcome of the process. Regional counts are subset readings of overlapping paths. Where the catalogue tables leave a booked cell mixed, the table lists its groups as possible.') +
  note('The exchange flag removes no match. The declared exchange of identical labels is symmetric, and on calculated copies of a Level 4 junction two holders record that sign as +1 for two lowers and for two colour singles of one colour (' + link('particles-leptons.html#v4-exchange-channels', 'exchange at a junction') + '). Spin and statistics belong to the observers’ effective field description. Two equal groups in one pure state, prepared independently and moved as wholes, follow with +1, and independent mixed states give between 0 and +1. The sign under a booked exchange or the strict write, groups whose members meet or part on the way, and the link to a rotation are open, so the junction sign does not fix them. Every count is our tally of each home’s own records and of the records two homes share; no observer made it.') +
  familyLinks('sm_sort'),
  'Tests 1 · single-home records and records two homes share, sorted through the declared code · no class is named at 2a');
const pairLink = (edge, text) => link('catalogue.html?offset=' + edge.offsets[0] + '&amp;slot=' + edge.slots[0] + '#lookup', text);
const recordLinks = (section, name = 'markers') =>
  band([link(raw(name), 'Readings and controls (JSON)'), link(methods + '#' + section, 'Method and independent check ↗')]);
const studyLinks = (section, name = 'encounter') =>
  band([link(raw(name), 'Readings and controls (JSON)'), link(methods.replace('MARKERS.md', 'DISCRIMINATION.md') + '#' + section, 'Method and independent check ↗')]);

const intro = {
  Leptons:
    'Leptons are the matter particles without colour: the electron, muon and tau with charge −<i>e</i>, three neutral neutrinos and the antiparticles of all six. In v4 one repair leaves two occupied homes. One carries negative charge and the other is neutral. A third neighbour can test what gets delivered. Physical spin and the three families are open.',
  Quarks:
    'Quarks carry colour and fractional charge. Observers can add the charges held by neighbouring homes in the archive. Following the same group when its members move takes another test. No quark flavour has been identified on this run.',
  Bosons:
    'Bosons carry interactions. A field can transmit a change between receivers. Identifying the particle that could account for it takes measurements of that same signal: its spin, its coupling and its range.',
};

function stats() {
  return (
    '<div class="candidate-overview">' +
    '<div><strong>' + fmt(census.strict_pairs) + '</strong><span>Strict repairs in the reporting core</span></div>' +
    '<div><strong>' + fmt(census.third_copies) + '</strong><span>Booked copies with all three homes inside</span></div>' +
    '<div><strong>164,592</strong><span>Eligible triples with a vacant receiver</span></div>' +
    '</div>'
  );
}

function experiments() {
  const [low, high] = data.markers.windows;
  const sample = low.bookings.first['1'];
  const field = low.field.first.signal;
  const remote = field.faces[0][0];
  const sourceEdge = field.faces.flat().find((x) => x.decision === 1);
  const totals = (key) => fmt(low.bookings.by_charge[key] + high.bookings.by_charge[key]);
  const fractional = data.encounter.cases.find((row) => row[0] === 1 && row[8]);
  const delayed = data.delayed.windows[0].first;
  const bosonLinks = (...links) => band([...links, link(raw('bosons'), 'All four comparisons (JSON)'),
    link(methods.replace('MARKERS.md', 'BOSONS.md'), 'Method and controls ↗')]);
  const weakLinks = (...items) => band([...items, link(raw('weak'), 'All patterns and controls (JSON)'),
    link(methods.replace('MARKERS.md', 'WEAK.md'), 'Method and independent checks ↗')]);
  const exampleOf = (code) => data.weak.examples.find((e) => e.arm === 1 && e.result === code && e.vacant);
  const [pair] = data.bosons.pairs;
  const birthLink = pairLink({offsets: pair.owners, slots: [data.examples[0].birth[1]]}, 'Inspect A–H');
  const regions = data.regions.windows;
  const sum = (key, arm = 'observed') => regions.reduce((n, w) => n + w[arm][key], 0);
  const hits = (arm) => fmt(sum('lower', arm) + sum('upper', arm));
  const regionLinks = (name) => band([
    ...regions[0].first[name].contacts.map((edge, i) => pairLink(edge, ['H–A', 'A–B', 'B–C', 'C–D'][i])),
    link(raw('regions'), 'Both windows and controls (JSON)'),
    link(methods.replace('MARKERS.md', 'REGIONS.md'), 'Method and independent check ↗'),
  ]);
  return {
    Leptons: [
      sortEntry('Leptons', 'Lower stocks match e<sub>L</sub>, doubles, strict repairs and booked upper–lower pairs match e<sub>R</sub>, and upper stocks match ν in the lepton doublet. Lowers and uppers also carry the quantum numbers of the Higgs doublet components H⁻ and H⁰*, and on calculated copies of a Level 4 junction two lowers exchange with +1, the sign those components would give. The next separating readings are the sign of a booked exchange and a rotation against a calibrated direction (2a).'),
      detail('positive-region', 'Does any region hold a positive unit after repair?',
        'Yes. Three adjacent positive thirds add to +e, the charge of a positive lepton, though no receiver here reads the sum.',
        note('Starting from a repaired pair H–A, follow quiet links to three homes B, C and D that each kept one occupant. On ' +
          fmt(sum('positive')) + ' of ' + fmt(sum('extensions')) + ' paths, all three report +e/3. This uses their settled charges, so the positive sign cannot come from a negative charge leaving.') +
        note('Shift the neighbours’ charge records by one place within each window and ' + fmt(sum('positive', 'rotated')) +
          ' paths still pass. The charge total earns source credit only. The test leaves three independent contributions, a positive composite and the three lepton flavours tied.') +
        regionLinks('positive') + band([link('particles-quarks.html#v4-regional-charges', 'Compare the shorter regions')]),
        'Tests 1 · archived settled charges of B, C and D on ' + fmt(sum('extensions')) + ' paths, radius 13,952, tallied by us · no 2a or 2b'),

      detail(
        'equal-charge',
        'Can a second input change the negative or neutral reply?',
        'A charged encounter distinguishes two exchange predictions. For neutral inputs the detector stays blind to that distinction.',
        note(
          'On fresh copies hold H fixed. Release a single at A toward vacant B and supply another at X with the same charge. At B compare vacancy frequencies after three matched counts. One charged case lacks a spare gateway. The other 19 charged and 19 neutral cases admit this test.',
        ) +
          note(
            'Set both links toward B to −18 thirds, with an uncertainty of one third each. With two identical negative inputs B is vacant in 71.61–73.37% of trials. A distinguishable tag predicts 48.86–54.32%. Reversing the field reverses the ordering. Marking every position gives another result. The tag is a rival model. These predictions leave electron, muon and tau tied.',
          ) +
          note(
            'At zero charge, a symmetry forces both predictions to agree for every sequence of these two contacts. The neutral test needs a different observable. Neither comparison measures physical spin.',
          ) +
          band([link('#v4-probe', 'How B detects a vacancy'), link('particles-quarks.html#v4-reference-bank', 'Compare equal-charge controls')]) +
          studyLinks('two-inputs-one-vacancy'),
        'Tests 2a · receiver B’s vacancy reading on prepared copies of 38 archived triples, second input and fields supplied, radius 13,952 · no 2b',
      ),
      detail(
        'probe',
        'Did the silent booking leave B occupied?',
        'An added detector distinguishes delivery from a report sent to an empty receiver.',
        note(
          'All 19 silent bookings and 19 of the 20 charged controls have a spare quiet gateway. On separate copies B meets a double after each intervention. A vacancy triggers a strict repair with certainty. A single never does. The full exchange gives no strict repair. Withholding, ordinary repair and a round trip each restore the vacancy response.',
        ) +
          note(
            'B at 1360016499 has no qualifying spare gateway. The probe cannot tell an arriving single from an identical replacement. The archive records the original link readings. The added detector earns one controlled response point per group, with no new receiver point.',
          ) +
          band([
            pairLink(data.probe.cases.find((t) => t.branch === 'neutral' && t.auxiliary).auxiliary, 'Silent case · inspect the original B–X link'),
            pairLink(data.probe.cases.find((t) => t.branch === 'negative' && t.auxiliary).auxiliary, 'Charged control · inspect B–X'),
          ]) +
          recordLinks('a-probe-for-the-silent-booking', 'probe'),
        'Tests 1 and 2a · supplied double at X detects B’s occupancy on prepared copies of 38 archived bookings, radius 13,952 · no 2b',
      ),
      detail('neutral-substitution', 'Neutral singles · Can a charge reader miss every neutral occupant?',
        'Yes. Removing one specific neutral single can be easier to detect than removing them all.',
        note('On fresh copies of group 4085446856, use zero incoming field, the recorded strict writes and three matched counts. Home 5 in the catalogue drawing reports a negative single on 62.57% of intact trials. Replacing the neutral single there with a vacancy raises the rate to 65.50%.') +
        note('Replacing all neutral singles, or spreading one vacancy symmetrically across the neutral positions, restores 62.57%. Occupancy can distinguish these alternatives. A silent charge signal alone therefore cannot identify a neutrino.') +
        band([link('catalogue.html#collective/group/4085446856','Open the six homes'),link('https://github.com/FloatingPragma/observer-patch-holography/blob/f631a791cd8f2e81352e6febd675ab7f4b7f97ae/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/neutral_control.md','Calculation with homes numbered from zero')]),
        'Tests 1 and 2a · home 5’s charge reading on prepared copies of archived group 4085446856, radius 13,952 · no 2b'),
      detail(
        'silent-partner',
        'Can charge alone reveal a neutral neighbour?',
        'At one supplied field setting, a delayed charge reading separates the paired launch from a vacancy control.',
        note(
          'On fresh copies of each of the 39 recorded triples, keep the negative partner and replace the neutral one with a vacancy. B measures negative charge after eight matched counts from release. At field −1 the probability changes by at least 2.45 percentage points across the six preparations. At field zero two preparations show no difference through count eight.',
        ) +
          note(
            'The setting and stop were selected after comparing the results. Copying every position erases the contrast. Swapping the neutral partner and the vacancy leaves the charge test unchanged. The reading cannot locate the neutral partner, prove a booked arrival, or identify a neutrino.',
          ) +
          band([link('./?home=1442341204&amp;field=-1&amp;step=8', 'Replay the paired launch')]) +
          recordLinks('a-silent-partner', 'contrast'),
        'Tests 2a · B’s negative-charge reading on prepared copies of the 39 archived triples, supplied field; setting and stop chosen afterwards · no 2b',
      ),
      detail('comparison-gap','What does a stationary frequency compare?',
        'The first triple resolves a relative gap between vacancy and neutral occupancy at one home.',
        note('At home 1442341207 compare vacancy with neutral occupancy. The line at 0.86217157 radians per sweep on the zero-field launch occurs in two disjoint windows of 1,024 sweeps of the same calculation. A common price per upper cancels. The response is shared across possible species.')+
        band([source('openwave/rest_reference/README.md','Relative line and controls ↗'),replay(1442341204)]),
        'Tests 2a · home 1442341207’s own reports on prepared copies of the first archived triple, radius 13,952, exterior supplied · no 2b'),
      detail(
        'charged',
        'Where did the negative charge go?',
        'A vacant receiver gains a unit on the booked exchange.',
        note(
          'Among the 39 selected triples, ' +
            charged +
            ' give this signed reading. A positive outward change at A accompanies the loss of negative charge. Counting that sign again as a positive lepton would count one transfer twice.',
        ) +
          example('charged') +
          band([
            link('#v4-probe', 'Check the occupancy control'),
            source('openwave/slice202/follow.md', 'Sharp readings and controls ↗'),
            source('openwave/slice202/long_13952.md', 'Extended cut ↗'),
          ]),
        'Tests 1 and 2a · A and B on one archived booked comparison each, ' + charged + ' of 39 triples, radius 13,952 · no 2b',
      ),
      detail(
        'neutral',
        'Can the receiver see a neutral arrival?',
        'Occupancy can distinguish what charge alone misses.',
        note(
          'The other ' +
            (39 - charged) +
            ' bookings give zero electric change. A and H identify a neutral single by settled load and charge. B has no archived occupancy report after the booking. The separate probe tests this on a fresh copy. A spinless neutral signal could also pass this check.',
        ) +
          example('neutral') +
          note(
            'The predicted occupancy contrast exceeds 24.2 percentage points at both tested field settings. Errors below 12 points per probability would preserve the sign. This distinguishes copying the route from leaving it unresolved on these preparations.',
          ) +
          band([
            link('#v4-probe', 'Check the occupancy control'),
            source('openwave/slice202/follow_test.py', 'Independent calculation ↗'),
            source('openwave/slice202/long_13952.md', 'All 39 trials ↗'),
          ]),
        'Tests 1 and 2a · archived records of A, H and B on ' + (39 - charged) + ' silent bookings, radius 13,952; B’s occupancy is read on prepared copies · no 2b',
      ),
      detail(
        'sign',
        'Does an interference sign identify the family?',
        'Changing the preparation can reverse the sign.',
        note(
          'On fresh coherent copies, B compares the negative charge probability with and without a mark of which partner formed where. In the ten examples where A began with a double, inserting a whole A–B exchange before release reverses this contrast at count three. A sign cannot identify a species independently of that operation.',
        ) + band([source('openwave/slice202/intrinsic.md', 'Sources and controls ↗')]),
        'Tests 2a · B’s charge reading on coherent prepared copies of the 39 archived triples; opening sign declared, exterior supplied · no 2b',
      ),
      detail('weak-representation', 'Leptons and anti-down · Which representation does a delivered single read?',
        'The one the declared code assigns. A delivered −e or neutral single reads as the weak doublet of the declared code, and a prepared sharp +e/3 colour as its colour triplet; the archive records no colour. Which frame of the cell, if either, observers would rotate as space is open, so no spin follows.',
        note('Each archived booking is a record that A and B share: 20 weak lowers and 19 weak uppers from the 39 strict triples, and 1,239 +e/3 deliveries. For an upper, B’s own record matches no delivery; the arrival rests on A’s branch and the occupancy probe. Every recomputed chart equals the archived one. On a fresh copy B reads its twelve port currents. A weak single gives a dipole of ½ along its charge axis and a sharp colour a quadrupole; a colour mixture reads a flat 1/3 at every port, like a colourless stock. A weak analyzer has two outcomes per axis, a colour analyzer three.') +
        note('The twelve vertex turns generate the binary icosahedral group. Against a supplied coherent charge reference, the closed word whose matrix is its centre element reads −1 on the weak pair and +1 on colours; recording the charge after each turn removes most of the contrast. The word is chosen because its matrix is that centre, so the −1 restates the declared code; with the code’s charges it matches the sign of the weak isospin centre. A full turn of the port frame reads +1. If the slow frame is space, colour has lowest j = 1 and the weak pair lowest j = 7/2. If the fast frame is space, the weak pair has lowest j = ½ and colour lowest j = 3. Each premise is open.') +
        note('On two identical weak lowers the registered exchange differs from a hopping rival by up to 0.722 in B’s vacancy reading, and on two identical uppers the two tie exactly. That rival equals hard-core bosons without a contact term, so this reader separates a contact energy, not bosons from fermions. Every reading follows from the declared code on a label that the archived charge already fixes, so no point follows. A particle reading needs a link to what observers measure.') +
        familyLinks('current_response', link('#v4-charged', 'The charged lepton source')),
        'Tests 1 · bookings from the archive, recorded by A and B together; B alone reads prepared copies with supplied meters, ancilla and charge reference; the group and its characters are declared code'),
      detail('spin-isospin', 'Leptons · Does the declared code give a weak single half-integer spin?',
        'In the declared code, yes, under either frame premise. The weak block ties the isospin axis to a port direction, so one full turn of the locked group reads −1 on every content with an odd number of weak labels. Which frame of the cell, if either, observers would rotate as space is open, so no spin at 2a follows.',
        note('The vertex turns of the twelve port generators close into the binary icosahedral group of 120 elements, with colour locked to the slow frame and the weak block to its Galois conjugate, the fast frame. The group has one involution, z, and every continuous path from the identity to z runs through the block phases, which move no port and no label. If the slow frame is space, a weak single has lowest j = 7/2 and a colour single j = 1; if the fast frame is space, a weak single has j = ½ and a colour single lowest j = 3.') +
        note('The sign for exchanging two identical singles together with their frames follows a declared lift rule. No registered term selects the lift, and no continuous path does. Under the archived slot rule the face flux is the identity on the 78 faces around the strict triples and on all 64,360 faces of the two windows. The record that carries the lift, byte 31, is drawn from the declared table at the declared slot, so it records the lift and cannot choose it.') +
        note('Every reading made with registered operations alone is a function of the charge. On this code each charge value of a single occurs in one J class, so these readings cannot show any dependence on J beyond charge. A design for observer B on fresh copies with no supplied ancilla needs about 2,642 copies to see, with probability 0.95, a miss that separates a colour single from a weak upper. No point: the half-integer J is a property of the declared code under a frame premise.') +
        familyLinks('spin_isospin', link('#v4-weak-representation', 'The weak representation')),
        'Tests 1 · declared code, and archived records of several homes read with the declared chart rule; the 2a design names observer B on prepared copies; no reading is 2b'),
      detail('spin-frame', 'Leptons and quarks · Which frame do directions reconstructed from the journals follow?',
        'Neither, by the rule fixed beforehand, and at observer 0 of Level 202 neither frame is decided. Post hoc, 86–97% of the distance-2 homes whose contacts are enrolled decide the slow frame v, and none decides the fast frame w. The builder chose every port against v, so the records agree with a declared alignment and do not show that they select it.',
        note('On the four complete small spheres (80 to 5,120 homes) each home’s three gateway ports either lie at mutual cell distance 2 or include an antipodal pair. At a distance-2 home the slow frame v puts the three neighbours 116.57° apart and the fast frame w 63.43° apart. We reconstruct the mutual angles from the homes’ journals: the matched-count delay between two homes’ reports serves as their range, under the supplied premise that one version is one unit of range. A version is a matched count, not elapsed time.') +
        note('By the home rule fixed before computing, no sphere follows a single frame; the post hoc reading holds at every level. A relabelling of the cell that keeps every distance-2 triple reproduces the v reading, and the eighteen relabellings that keep none give a lower v fraction at every level. The builder chose each port by direction against a template equal to v up to a proper rotation, so the reading follows the declared gluing.') +
        note('At observer 0 of Level 202 the three neighbours lie at cell distance 2. The three reported stationary flat placements of the seven receiver histories and one home event give two angles of 105° to 107° and one of 61° to 67°, a split decision. In the equal-rate, simultaneous-home placements searched, two angles range across 90°, all three with the epoch of the home event free; further reports of the same journals reject this class. One gateway bearing resolves 37.38°, coarser than the half-separation of 26.57° between the two frames’ predictions.') +
        note('A sphere glued with the w template on the same storage graph, or a requirement that forces the template, would separate a declared alignment from a selected one. At Level 202, prompt round trips timed on the initiator’s calibrated clock between observer 0 and each neighbour and between each pair of neighbours would fix the angles. If v were carried to 2a, a colour single would carry j = 1 and a weak single at least j = 7/2; this study does not make that step. No point.') +
        familyLinks('spin_frame', link('#v4-spin-isospin', 'Spin and isospin of the declared code')),
        'Tests 1 · declared ports, frames and gluing · and 2b · journals of every home on the complete small spheres and of eight participants at Level 202, compared as shared records with a supplied reconstruction; no 2a reading'),
      detail('charged-pair', 'Charged leptons · Does a gap read at rest predict how a negative charge moves?',
        'Yes, on prepared guides. A held comparison at the join of two arms reads a gap of .0002456 radians per count, and that gap predicts the inertia coefficient of the motion on both arms, on Level 4 and around an archived opening of Level 202. Contacts, swaps and delays are supplied. As assessed from the label-blind exchange, a scalar on the same stock would give every reading, so the row keeps 3/5.',
        note('On Level 4 copies observer 1950 compares the packed word, eight negative charges on one side of a join and eight vacancies on the other, with one transfer across the join, at 16 placements. The packed word lies .00024559023 to .00024559034 radians per count above the lowest line with one separated charge and deficit at fields −1 and −2, and every arrangement with two or more transfers lies at least .16 above packed. The gap predicts the inertia coefficient of the joint motion, 2.00013414 to 2.00013419 sweeps per squared cell, against 2.00013414 to 2.00013420 obtained independently from the transfers of the receiving arm on calculated copies. A changed law that adds .0002 per active equal pair moves the gap at field −1 to .00064559023–.00064559033.') +
        note('One receiving arm alone lowers the held contact by .00012279509 to .00012279519 radians per count. The donor arm gives the same value, and their sum predicts the joint gap within 2 × 10⁻¹⁰. Two separated arrivals on routes that share no link read .00024558991 to .00024559065, twice the single-arm value, and routing a donor charge through the first receiving cell breaks the doubling.') +
        note('On a Level 202 path of ten holders at radius 7,904, around the archived strict opening 1557804866–1557804867, fresh simulations repeat the push, clock and companion trials of Level 4. All 352 probabilities agree within 2 × 10⁻¹⁰, as the construction implies, with an inertia coefficient of 2.0001337 to 2.0001346. Setting the path’s electric readings to zero keeps the launch clock and cuts the distant hit rate from .55726 to .06280.') +
        note('Two alternatives were read on the same holders. With three uppers and four vacancies on the other seats in 169 supplied inputs, only the input uniform over neutral positions reproduces the bare charge history, so at fixed inventory neutral companions hide no second state. A colour-neutral group of two negative singles and three positive colours carries the same charge and responds at .34705378 radians per count or more on all four fields. Its excited branches remain open.') +
        note('No point. The species question asks for a calibrated dispersion that separates the named particle from its ties. This one is read in sweeps and cells of one guide, a conversion between counts and links that also fits neutral motion has not been found, and a scalar with the same stock and operations would, as assessed, give the same gap and coefficient.') +
        band([pinned('openwave/row_02/charged_pair/gap.md', 'Gap and joint motion ↗', dec15), pinned('openwave/row_02/charged_pair/single_end.md', 'One arm ↗', dec15), pinned('openwave/row_02/charged_pair/two_lowers.md', 'Two arrivals ↗', dec15), pinned('openwave/row_02/charged_pair/level_202.md', 'Level 202 repeat ↗', dec15), pinned('openwave/row_02/charged_pair/neutral_seats.md', 'Neutral companions ↗', dec15), pinned('openwave/row_02/charged_pair/singlet.md', 'Group of five ↗', dec15), link('#v4-geometry-gate', 'Which calibrations are missing')]),
        'Tests 1 and 2a · observer 1950 and the join holders on prepared Level 4 copies; ten holders of a Level 202 path at radius 7,904 on fresh copies of one archived opening; contacts, swaps, pulses, delays, stocks and fields supplied · no 2b'),
      detail('exchange-channels', 'Leptons and quarks · Which exchange sign do two holders record for two stocks at a junction?',
        'Plus one for equal labels. On calculated copies of a Level 4 junction holders C and D record +1 for two lowers and for two colour singles of one colour. The registered exchange swaps labels with no sign, so the reading returns a declared rule. As assessed, a scalar of the same charge would give it too, and no point follows.',
        note('At the three-way junction of the published fork experiment, centre 1951 with leaves 1950, 1948 and 1949 on the Level 4 companion sphere, two movers start on the centre C and the leaf D. After eight supplied contacts C and D report on fresh copies whether each holds a mover, at seven settings of a supplied phase pulse. The third harmonic of the joint rate over the seven settings z, the mean of R(z)·z⁻³, divided by the same harmonic for a preparation symmetric in both pairs, equals the mean swap sign of the mover pair times that of the reference pair, for two movers of one charge and a reference of one other charge. No direction, rotation or calibrated length enters.') +
        note('Two lowers read +1 among vacancies, as published, and +1 with uppers on the other seats. Two colour singles read +1 for the same colour or a symmetric pair, −1 for the alternating pair, 0 for a sharp pair of two colours and 1/3 for independent maximally mixed colours, the declared preparation. Every row holds on five electric settings. Every −1 comes from a supplied label state: the 26 readings are one identity evaluated on 26 label states. A reference can carry the minus sign: the three-colour determinant on three seats reads −1 on all three seat pairs, and a reference of one equal-charge class reads −1 on every pair on at most three seats. A reference that alternates a vacancy, an upper and one colour lies outside that bound and reads −1 within .021. In the published return experiment on a Level 202 path at radius 7,904 the same received lower gives a negative exchange signal, −.831041, with its parked reference and a positive one, .537081, with a fresh vacancy, so that minus sign belongs to the prepared neutral pair.') +
        note('The junction ratios do not test the rule for a contact between two stocks of equal charge. That rule cancels in the reference pair and never acts on the movers: with no exchange between two colours, and with the sign of their exchange reversed, all 130 ratios stay on their predictions to 2 × 10⁻¹⁴. The ratios carry two facts, that the exchange of a mover with a reference stock is blind to the label and that a hop carries no sign.') +
        note('On the registered release a count commutes with every rotation of the labels inside an equal-charge class, so without selection on a report the weight of each exchange channel is constant. The alternating channel of two or three colours follows the rules of identical fermions with contact phase exp(−2ig) under the same electric term, checked to 10⁻¹⁵ on an engine written from the specification. On a 16-holder line of the Level 4 wiring, over counts 17 to 96, a symmetric colour pair started on one pair of neighbours is found on neighbouring holders with mean probability 0.295 and an alternating pair with 0.118. Over counts 97 to 960 they read 0.297 to 0.298 and 0.142. Uniform placement, 0.125, is no prediction of the law for this start. This difference does test the contact rule: +0.177 becomes 0 with no exchange between two colours and −0.177 with its sign reversed.') +
        note('Controls: a planted fermion rule for the movers reads −1 where the release reads +1; copying C’s first charge report into an unread bit gives 0; a changed law in which one colour exchanges at half the rate lets the alternating weight drift by 0.44 within eight counts. Each row follows from the declared exchange and charge table and was computed on copies with supplied label states. The fourth scoring question is therefore read and stays unanswered for the names: a quark field needs −1 for two quarks of the same colour, spin and flavour, and a lepton field −1 for two equal leptons, where these holders record +1. Open: the sign under booked exchange or the strict write, and every reading in which a rotation enters. No point.') +
        note('Dressing alone does not turn the sign on this reader. If two groups are prepared independently and change places as wholes, the mean sign is the overlap Tr(ρ₁ρ₂) of their label states: never negative, and +1 for two equal groups in one pure state, such as two lowers that each travel with the neutral partner of their repair. Two equal leptons or quarks give −1 also when they are made independently, so on this reader that sign would have to enter by another route: the booked exchange, the strict write, contacts between the groups on the way, a field carried along, or a frame that turns. A source that entangles two groups can supply a minus sign too, and it then belongs to the prepared pair. Groups whose members meet or part on the way are not covered by the proof.') +
        familyLinks('exchange_channels', pinned('openwave/row_02/charged_pair/fork.md', 'The published fork experiment ↗'), pinned('openwave/row_02/charged_pair/return_sign.md', 'The returned sign ↗', dec15), link('#v4-weak-representation', 'The weak representation'), link('particles-quarks.html#v4-colour-channels', 'Colour channels of the quark groups')),
        'Tests 1 · declared exchange, proof and exact numerics · and 2a · holders C and D compare joint charge reports on calculated copies of the archived Level 4 star, and 16 holders report charge on a line of the same wiring; contacts, pulses, whole exchanges and label states supplied · no 2b'),
      detail('changed-rules', 'Charged leptons · Which constructions give one negative charge a full-turn sign of −1?',
        'Constructions that supply address registers to the registered rule, or that change or extend it. In each the −1 is read under turns of a declared frame, and under the unchanged exchange two aligned lowers read +1. None reads the registered release against a surveyed direction, so no point follows.',
        note('Booked whole swaps under unchanged rules carry one lower between 120 chart addresses on an electric tree, with supplied address registers, coherent paths and filters. The filters keep the inputs on which a full turn of the declared port frame reads −1. Two independent strict openings read +1 when aligned and 0 when orthogonal, and copying the addresses first drops the aligned reading to 1/90. A −1 at exchange needs a supplied source: an antisymmetric prepared input, an added central turn, the shared neutral address of a changed two-body law, or an added contact phase that makes the order of charge moves count.') +
        note('A proposed change to the contact turns each lower’s chart address under control of the electric readings at a crossing. With it a closed exchange of parallel inputs at a supplied fork reads difference-port probability 1 against 0 for idle turns, and joint occupation after 12 intervals has probability .61682390 against .22830803. On trees with at most three edges per holder, closed histories of identical lowers that read −1 under a full turn then carry the permutation sign. Without the command, aligned lowers give +1.') +
        note('An extension that keeps a declared ring of 39 holders active reads −1 for an extra lower and for the hole, and +1 for the filled reference, under a repeated half turn of the declared port frame. An alternative model in which a lower’s electric record controls a neutral contact reads −1 on its two lowest modes under a full turn. A changed law with a chosen lift of the port turns on two rails gives −1 at a fork where a bare double of the registered contact would give +1.') +
        note('Two further proposed changes read the sign from an order: of charge moves at a junction, and of two half turns on an array. On a prepared junction each of two delivered charges moves into vacancies only, a turn is 34 charged swaps on neighbouring ports, and an added phase acts on the contacts. For aligned copies the difference detector fires in every simulated trial, and bearings one edge, two edges and half a turn apart give .861803, .638197 and .5. A supplied minus sign would give the same rates. On an array with three directions and four seats per address, two half turns about perpendicular axes give one delivered lower opposite signs when their order is exchanged. Readings on the turned array agree in 384 comparisons, and leaving out the turn of the local ports breaks 240 of them. The directions are those of the array, and the two results do not combine.') +
        note('Each turn is a map of a declared frame applied through supplied registers, ports or seats. Its link to a rotation that observers reconstruct from ranges or bearings is the open premise of the geometry entry below. No point.') +
        band([pinned('research/charged_words/PAIR.md', 'Unchanged rules with address registers ↗', dec15), pinned('research/charged_words/SPIN.md', 'Full turn on 120 addresses ↗', dec15), pinned('research/flux_turns/EXCHANGE.md', 'Proposed turn command ↗', dec15), pinned('research/flux_turns/README.md', 'Joint occupation after 12 intervals ↗', dec15), pinned('research/charged_ring/README.md', 'Ring extension ↗', dec15), pinned('research/electric_frame/README.md', 'Alternative model ↗', dec15), pinned('research/turn_pairs/README.md', 'Chosen turn lift ↗', dec15), pinned('research/port_crossings/README.md', 'Junction of charge moves ↗', merged), pinned('research/turning_scale/README.md', 'Array with three directions ↗', merged), pinned('research/paired_ends/paid/packet/README.md', 'Opposite charges from one source ↗', merged), link('#v4-exchange-channels', 'The registered exchange at a junction'), link('#v4-geometry-gate', 'Which calibrations are missing')]),
        'Tests 1 and 2a · declared port frame and sign proofs on trees; receivers on simulated prepared copies; address registers, routes, forks and filters supplied; six of the seven constructions change or extend the registered rule · no 2b'),
      detail('geometry-gate', 'All families · Which particle questions can be tested before the observers’ geometry is calibrated?',
        'Those that need only the contact tree, charge records and a holder’s own count: charges and transfers, decay controls, exchange signs and gaps. A sign after a full turn, two polarizations, handedness, vector or scalar character, a dispersion shared by charged and neutral motion and a lifetime in proper time each need a calibrated direction, length or clock, and no record supplies one yet. A decay rate in a holder’s own count can be read now.',
        note('At the pinned research commit no proper length, independent clock standard or single conversion between counts and links is a record of the process. The clock notes state that their comparison “supplies neither a proper second nor a common conversion from those records to proper time”, and the conversion taken from neutral motion does not fit the charged currents: a pitch that should give .63245553 gives .63227458 and .63081917.') +
        note('For directions there is a proposed ruler. In simulated follow-ups with supplied filters and a shared port calibration, observers compare the port directions of the declared code through a transmitted colour, and an equal-link survey reconciles the comparisons into one chart of observer 0’s component on each of Levels 1 to 4. Its axes were chosen after inspecting the survey. The chart resolves a third direction, and it is thin: its span is below .07214, .03133, .02422 and .01087 of the x span on Levels 1 to 4. The directions are those of the declared code. No direction is reconstructed from ranges, bearings or delays: “These are inferred bearings. We have no independent measurement of light directions or proper areas in this comparison.”') +
        note('A mean shift of one marked colour has been calculated for an experiment that the archive does not hold. Seven holders of a Level 202 guide at radius 3,000, selected after inspecting the registration, start with one marked colour among six others, and each records one sign at count five. Their averages and six pair averages taken on the same copies predict where the mark is seen at counts six and seven and three components of the change of its mean position on the port chart. Two preparations whose single sightings agree through count six move opposite ways by count seven, and the joint signs at count five tell them apart. The signs give, for each of the four contacts used at counts six and seven, the net chance that the mark crosses it and in which sense. The directions of the chart are those of the declared code, with one team’s frame aligned by a supplied reflection. The single mark, the aligned detector angles, the matched counts and the units of the chart are supplied, and the sightings lie in two layers. The reading is a mean over many copies. It turns no label of a stock and fixes no length or clock, so the questions on spin, on polarization and on a lifetime in proper time keep waiting.') +
        note('The fourth scoring question accepts a physical rotation, an exchange or a defining polarization, colour or current response. Its exchange part needs no geometry and has been read at a junction. Its rotation and polarization parts wait for a direction. A rotation test against the proposed ruler would read the declared code on the slow frame of the twelve-port cell, under which a colour single has lowest j = 1 and a weak single lowest j = 7/2.') +
        note('The smallest measurements that would open the second group: six immediate round trips between two suppliers of observer 0 on Level 202, timed on the sender’s own clock; rate ratios of the holders of one guide against one reference holder; one pair of units in which the neutral speed and both charged currents fit one curve; and one direct range across the chart that does not pass through the port comparisons. Arrival counts on an occupied guide do not supply that range, because they follow the supplied schedule of visits. For the round trips the needed precision is known. Two stationary flat placements were fitted to seven selected histories and one further home, with equal units, simultaneous home events, unit limiting speed, prompt reflection and straight paths, and they give 12.24 and 13.20 ticks. A further archived report rejects the placement that both share, so the two numbers show how fine the test must be and predict no reading. No score changes.') +
        band([collider('GEOMETRY_GATE.md', 'The classification with every quotation ↗'), pinned('openwave/row_26/slab.md', 'The common chart ↗', dec15), pinned('openwave/row_26/whole_sky.md', 'Inferred bearings ↗', dec15), pinned('openwave/row_26/seven_flow.md', 'Mean shift predicted from seven holders’ signs ↗', dec15), pinned('openwave/row_27/five_clock.md', 'Clock comparison ↗', dec15), pinned('openwave/row_26/dimension_volume.md', 'Round trips that would fix a shape ↗', dec15), pinned('openwave/row_26/moving_volume.md', 'The report that rejects the shared placement ↗', dec15), pinned('openwave/row_27/spatial_echo.md', 'What arrival counts can fix ↗', dec15), link('#v4-exchange-channels', 'The exchange reading'), link('#v4-spin-isospin', 'Spin and isospin of the declared code')]),
        'Tests 2a and 2b · a classification of readings by the premises they need, quoted from the research notes at the pinned commit; no new measurement'),
      detail('early-records', 'All families · Which part of an observer’s history does the cut hold, and can it be compared with the early universe?',
        'The first 13,952 records of observer 0, less than 6 × 10⁻⁵⁸ of a journal that holds every home of a Level 202 sphere. Seven facts about our universe were set beside these records. The law has a reading for five of them, a declared piece fixes each of the five, and no comparison goes beyond those pieces.',
        note('The hypothesis under investigation: the archived records are the first an observer writes, so the excitations reconstructed from them should match what can be measured about the earliest state of our universe and not today’s particle table. Its first half describes the archive. Observer 0 holds 13,952 records after its home record, and the cut with its buffer holds 296,040,529 homes, 3.6 × 10⁻¹¹⁵ of a Level 202 sphere. On the premise that a ball of links never holds more homes than on a flat tiling, as on the complete spheres of Levels 1 to 6, a journal with every home needs at least 2.3 × 10⁶¹ records. Each later record would bring the initial reading of a farther home, the same kind of record. The archive therefore holds the nearest records as much as the first.') +
        note('Nine ratios of the archived counts agree with the declared draws within sampling error, with a lowest p-value of .13: the enrolment, the even outcome of a strict repair, the charges of a single, the independence of the two ends, vacancies and doubles as equally frequent receivers, the marker and the 157 settings. The loads in observer 0’s own journal agree too, with a p-value of .56. No difference between conjugate counts is resolved, and none is expected, because the registered draws treat the members of each pair alike and the charge table holds no state of opposite charge.') +
        note('Neutral matter, the excess of matter over antimatter, the thermal spectrum, the primordial fluctuations and the weak mixing parameter have a reading of the law. The charge table gives the first and the last, and independent draws at every home give the other three. Spatial flatness has no reader on these records, and the number of light species was not read.') +
        note('One of the seven could be read further on the archive. The background radiation shows fluctuations of nearly equal strength on every scale. The number of homes formed by strict repairs in blocks of 4 to 1,048,576 homes scatters like a sum of independent local events. On blocks of 4 to 4,096 homes 120 fresh Level 8 spheres settled by the registered rules give the same values. A part with equal contrast on every scale is not resolved, with a bound of .0024 on the contrast per scale. The square root of the measured primordial amplitude, 4.6 × 10⁻⁵, lies about fifty times below that bound, and no relation between the two quantities is established. On this cut, seed and shot the reading excludes this count, on patches of 64 to 1,048,576 homes, as the carrier of a part with equal contrast above the bound, and nothing more. No record links patches of the screen with directions on an observer’s sky.') +
        note('The second half of the hypothesis is not tested on this archive. It needs a link between an observer’s record count and the cosmic time of comoving clocks, and a registered process whose later records differ in kind from the first. Measurements that would carry a comparison are the record count against calibrated ranges, the census of a continuing process as a function of the count, and a reader that separates copies of the five-level code. The scores of the table are unchanged.') +
        familyLinks('early_slice', link('catalogue.html#arrival', 'What reached observer 0'), collider('families/early_slice/BLOCKS.md', 'Repairs in blocks of growing size ↗'), link('#v4-geometry-gate', 'Which calibrations are missing')),
        'Tests 1 · archived records of the homes, tallied by us, against fresh settled spheres · and 2a · the initial loads in observer 0’s own journal · a table of seven targets tests nothing by itself · no 2b'),
    ],
    Quarks: [
      sortEntry('Quarks', 'Colour singles match the anti-down d<sup>c</sup> with weight 1. Up matches 13,381,195 colour-to-colour bookings and regional groups of two colour singles, alone or with an upper, always with colour weight 1/3, and anti-up also matches booked pairs with weight 1. Down matches only regional groups and one neighbourhood class. The declared code gives a colour single lowest j = 1 under one frame premise and 3 under the other, with no j = ½ component under either. Every fermion match here carries the exchange flag, and on calculated copies of a Level 4 junction two singles of one colour exchange with +1.'),
      detail('regional-charges', 'Which fractional charges occur without preparing the group?',
        'The same path gives three quark-compatible sums. Each earns source credit only.',
        note('In the first and last 65,536 rows of the Level 202 cut, start at a repaired pair H–A. Follow two quiet contacts to B and C. Select the paths before reading charge. In ' +
          hits() + ' of ' + fmt(sum('paths')) + ' paths, B and C each hold +e/3. Together they give <strong>+2e/3</strong>.') +
        note('On ' + fmt(sum('lower')) + ' of those paths A holds −e. A and B then give <strong>−2e/3</strong>, while A, B and C give <strong>−e/3</strong>. On the other ' +
          fmt(sum('upper')) + ' paths A is neutral. Inspect the settled charge column at each linked pair below. Each unit there is one third of e.') +
        note('Paths can share homes. Shift the neighbours’ readings one place within each window and ' + hits('rotated') +
          ' paths still give the positive pair. Independent contributions explain these sums too. No receiver here tracks the whole group or separates flavours.') +
        regionLinks('lower') +
        band([pairLink(regions[0].first.upper.contacts[1], 'Neutral A control'), pairLink(regions[0].first.pair_blank.contacts[2], 'Failed pair control'),
          link('#v4-quiet-energy', 'Compare the generator values of the isolated pair'), link('particles-leptons.html#v4-positive-region', 'Extend to a positive unit')]),
        'Tests 1 · archived settled charges of A, B and C on ' + fmt(sum('paths')) + ' paths, radius 13,952, tallied by us · no 2a or 2b'),
      detail('group-release', 'Up, down, anti-up and positive groups · Does a released group arrive at a receiver as one charge?',
        'No, on this reader. In counts 2 to 8 members block each other, so a closed cut is predicted to see the whole charge less often than independent members would give. On supplied rings the exchange alone keeps about 0.38 of an adjacent identical pair launched at rest bound, and 0.19 of a distinct pair.',
        note('Take the first eligible archived group of each lead from the regional paths: up (two +e/3), down (−e with two +e/3), anti-up (−e with +e/3) and positive (three +e/3). Release a fresh copy under the registered v4 exchange with the exterior held fixed. Homes on a closed cut around initially vacant homes read the charge that crossed it. Averaged over counts 2 to 8, the whole charge arrives with probability .0918 against .1834 for independent members (up), .0003 against .0117 (down), .0840 against .1624 (anti-up) and .0003 against .0210 (positive).') +
        note('With the electric price switched off the deficit stays (−.0960, −.0142, −.0960, −.0211). It comes from exclusion: one contact per count lets one member block the other. A supplied rigid carrier passes the same reader on every lead, by +.121 to +.273. A supplied attraction still gives a deficit, so this reader cannot detect a slow bound group. Later counts can turn positive: two up placements reach +.077 and +.133 from count 10, and 12 of 68 groups in an extended sample exceed +.05, up to +.237 for anti-up; with the electric price omitted these late values lie between +.080 and +.207.') +
        note('With the exchange term alone on supplied rings of 40 to 80 homes, an adjacent pair launched at rest keeps about 0.38 of its weight on bound levels for identical labels and 0.19 for distinct labels; on a 120-home ring it stays within three homes with probability .37 and .21. The share depends little on the margin. The electric string from each charge back to its launch home is a construction of the supplied fixed exterior, not an outcome of the reading. No receiver or controlled point: on this reader and for these preparations a whole carrier moving at about a single member’s pace is excluded, while independent members that exclude each other, a bound part with a free remainder and every colour assignment tie.') +
        familyLinks('group_release', link('#v4-regional-charges', 'The archived regional sums')),
        'Tests 1 and 2a · several observers on a closed cut, predicted on prepared copies'),
      detail('colour-channels', 'Quarks · Do the groups carry the colour their names require?',
        'Only with the weights of the declared preparation, in which each single is maximally mixed and independent: 1/3 of a pair and 1/27 of three sit in the required channel, and the release keeps every channel weight. The archive records no colour, so a bound composite in the archived run is neither shown nor excluded.',
        note('The archive reads +e/3 for all three colour labels, so colour is unread. On the declared preparation each single is maximally mixed in colour and independent of the others. An up-type pair then puts 1/3 of its weight into the antisymmetric channel that the name requires, and three singles put 1/27 into the colour singlet. Over 20 trees at zero field, 7 supplied field settings and counts 0 to 12 of the registered release, no channel weight changes by more than 3.1·10⁻¹⁵. A supplied colour turn moves a bound weight by up to .060.') +
        note('A one-step comparison of two routes, the released copy against a supplied untreated copy, reads 2/3 − i/3 at count 1 on the declared state of the archived pair, −i on a bound pair and 1 on a symmetric pair. At zero supplied link field and from count 7, a reader of the weak stock separates the bound account from the independent one by up to .292; the contrast depends on the supplied fields and vanishes for the down trio at fields (−2, −2). This neither shows nor excludes a bound composite in the archived run.') +
        note('Anti-down: on a supplied alphabet of twelve colours the booked +e/3 delivery transmits the declared three-level code with fidelity F = (1 + 2p)/3, where p is the charge arrival. F is 1 on the booked exchange and .99998 two counts after release; at counts 0, 4, 8 and 12 the law’s own release returns the stock to A and F reads 1/3. Closed-form comparators give 1/3 for an omitted link and 1/2 for dephasing. Routing the whole stock gives the same channel, and p already earns the receiver point, so no point follows.') +
        familyLinks('colour_symmetry', link('#v4-group-release', 'The release of the same groups'), link('particles-leptons.html#v4-weak-representation', 'The anti-down colour reading')),
        'Tests 1 · declared code and prepared copies with supplied readers; the two-route, swap and transmission comparisons join several homes, and the weak-stock reader is one home'),
      detail('quiet-energy', 'Can the catalogue energy decide which quark this is?',
        'The two positive neighbours still allow two values of the declared generator, and no observer reads either here.',
        note('Isolate B and C on a fresh copy. On this prepared copy the declared generator puts equal colour labels at zero and distinct sharp labels at π/4 radians per visit above its minimum. Both cases have the same archived charges. The catalogue keeps both answers.') +
        note('This comparison concerns the isolated pair. The three-home release with a vacant receiver uses a different preparation. Neither supplies a measurement that distinguishes up, charm and top.') +
        band([pairLink(regions[0].first.lower.contacts[2], 'Inspect B–C and its alternatives'), link('catalogue.html#rest', 'How to read relative energy')]),
        'Tests 1 · declared generator on an isolated prepared B–C pair with supplied colour labels · no observer reading, no 2a or 2b'),

      detail(
        'fractional-probe',
        'Does the positive third leave B occupied?',
        'After the booking a separate probe distinguishes occupancy from a vacancy on matched copies.',
        note(
          'Of 1,239 positive-third bookings, 1,182 have a second quiet contact inside the tested window. The other 57 remain untested. Give X a double at the stop. B and X record a strict repair with probability zero after the exchange and one after withholding, ordinary repair or the round trip. All three compatible inputs agree.',
        ) +
          note('This is the same occupancy control as for the leptons. It contributes one controlled response point. An identical replacement at B would also pass.') +
          band([
            pairLink({offsets: [fractional[1]], slots: [fractional[2]]}, 'Read the booked pair'),
            pairLink({offsets: [fractional[3]], slots: [fractional[5]]}, 'Inspect the spare contact'),
          ]) +
          studyLinks('an-occupancy-check-for-a-positive-third'),
        'Tests 1 and 2a · supplied double at X detects B’s occupancy, prepared copies of 1,182 archived +e/3 bookings, radius 13,952 · no 2b',
      ),
      detail(
        'reference-bank',
        'Can a charge-blind detector distinguish equal positive thirds?',
        'The predicted vacancy rate depends on how many distinct equal-charge inputs the apparatus can supply.',
        note(
          'On separate copies use a second +e/3 input at X. At count three B reports only vacancy. With both fields toward B set to −18 ± 1 thirds, one internal alternative predicts 1.87–1.94% vacancy. An equal mixture of three orthogonal references gives 13.65–14.73%.',
        ) +
          note(
            'At one percentage point of absolute error the three-reference result separates from one or two alternatives. Four still overlap. The apparatus supplies the reference choices. An external tag can mimic a distinction. No colour representation, spin or flavour point follows.',
          ) +
          studyLinks('equal-positive-thirds'),
        'Tests 2a · B’s vacancy reading on prepared copies of archived +e/3 bookings; second input, reference bank and fields supplied · no 2b',
      ),
      detail(
        'single-transfer',
        'Can a vacant neighbour receive +e/3?',
        'A and B record opposite thirds on the booking and their primary values again after its inverse.',
        note(
          'On the first and last 65,536 rows of this cut, 2,048 bookings link a settled single to a vacant receiver. B gained +e/3 in ' + totals('1') + ' cases and −e in ' + totals('-3') +
            '. The remaining ' + totals('0') + ' were electrically silent. The value stored after each inverse equals the primary link, as the booked rule prescribes.',
        ) +
          note(
            'At ' + sample.offsets.join(' and ') +
              ' the quiet pair read zero. On the booked copy A read −1 and B read +1 in thirds of e. A single charge can give this signal without any antiquark identity. No colour rotation, confinement or flavour has been measured here.',
          ) +
          band([pairLink(sample, 'Read the first pair'), pairLink(high.bookings.first['1'], 'Repeat on the other window'), pairLink(low.bookings.first['0'], 'Zero control')]) +
          band([link('#v4-fractional-probe', 'Test occupancy'), link('#v4-reference-bank', 'Compare equal charges')]) +
          recordLinks('a-third-at-the-receiver'),
        'Tests 1 and 2a · A and B on 2,048 archived booked comparisons and their inverses, two windows, radius 13,952 · no 2b',
      ),
      detail(
        'field-reversal',
        'Can the same gate distinguish three charges?',
        'Reversing a supplied electric field changes the two charged responses in opposite directions.',
        note(
          'On isolated copies of the bookmarked pairs, B checks occupancy after two continuing counts. For starting fields +18 and −18 in thirds of e, the +e/3 branch gives 95.81% and 95.33%. The negative unit gives 60.34% and 70.10%. A neutral single arrives with certainty in both calculations. Parking the exchange leaves B empty.',
        ) +
          note('A common price per stock leaves these probabilities unchanged. The field settings and isolation are supplied. These predicted responses add no archive points.') +
          recordLinks('reversing-the-field', 'contrast'),
        'Tests 2a · B’s occupancy on isolated prepared copies of six archived pairs, supplied fields ±18 thirds · no 2b',
      ),
      detail('charge-cut','Did a positive group stay together?',
        'Requiring net charge removes the gain in retention.',
        note('At count 84 on a prepared guide, three positive reports fit inside seven sites with probability 0.773564. A net +1 reading occurs with probability 0.161244. Moving the negative return far away gives 0.161334 on the same charge test.')+
        band([source('openwave/charged_bound/README.md','Charged guide and controls ↗')]),
        'Tests 1 and 2a · terminal charge reports of seven consecutive holders, supplied launch on the archived 2,049-holder route, radius 13,952 · no 2b'),
      detail(
        'fraction',
        'Can one meter distinguish the fractions?',
        'A transfer through a vacancy gives two different signed answers.',
        note(
          'Prepare two colour readings with one weak partner. Move all three through a vacancy. Subtract the initial link reading and compare the change with delivery of one negative unit on the same meter. The neutral partner gives +2/3 and the negative partner gives −1/3. A single colour gives +1/3. The neutral four-member control gives zero.',
        ) +
          note(
            'The comparison works with two starting link readings. An error below one sixth of a unit resolves adjacent answers. The charge assignments and whole exchanges are supplied. This experiment leaves the identity of a freely moving group open.',
          ) +
          band([
            source('openwave/row_12/README.md', 'Charge test and controls ↗'),
            source('research/group_records/adjacent.json', 'Prepared transfers ↗'),
          ]),
        'Tests 2a · the holders’ outward link readings on a prepared triple moved through a vacancy, radius 7,904 path; charge assignments and whole exchanges supplied · no 2b',
      ),

      detail(
        'constituents',
        'Do three prepared groups keep their partners?',
        'In a supplied preparation of nine members and one vacancy on ten path holders at radius 7,904, the middle occupied place moves one link and all three groups, read in occupied order, return the same charges and exchange signs, with a joint probability above .0256 per direction at every sweep, counting every attempt. With ten members beside a vacancy, 13.90% of the neutral and 13.82% of the positive launches pass the combined test after two counts.',
        note(
          'In a separate v4 trial on the earlier radius 7,904 path, two colour contributions of +e/3 and a neutral or negative partner give +2e/3 or −e/3. Prepare three such groups and a balancing tenth member. A vacancy beside them lets them spread.',
        ) +
          note(
            'After two counts, 13.90% of the neutral launches and 13.82% of the positive launches still pass the original tests of partner placement, colour correlations and no gaps together. Other assignments may survive a rearrangement. This is a calculated release of a supplied preparation.',
          ) +
          note(
            'A second preparation, on the ten holders of the same path, keeps nine members and one empty seat: six positive colours, two lowers and one upper. It is supplied: it uses two low sweep lines of a ten-member preparation on these holders, selected after exploring the spectrum, with their two uppers replaced by an even sum of an upper and an empty seat in either order. Record the centre and the three groups, read in occupied order, just before one layer of contacts and again after it. When the centre has changed, the middle occupied place has exchanged with the vacancy across one link, and the three groups return the same charges, +2e/3, −e/3 and −e/3 in some order, and the same exchange signs. Counting every attempt, the joint probability exceeds .0256 per direction at every sweep, and withholding that one exchange gives zero crossings. The comparison joins two records: it establishes neither a rigid displacement of all nine members nor an uninterrupted history of named constituents, and the sign tests need a shared colour chart.',
          ) +
          band([
            pinned('openwave/row_13/README.md', 'Preparation and controls ↗'),
            pinned('openwave/row_13/mobile_nine.md', 'Nine members and a vacancy ↗'),
            pinned('research/group_records/profile.json', 'Pass rates after two counts (JSON) ↗'),
            pinned('openwave/row_14/README.md', 'Charge profiles ↗'),
          ]),
        'Tests 1 and 2a · holders’ rank, charge and gap readings with supplied colour comparisons, on calculated releases of supplied preparations; eleven and ten path holders at radius 7,904 · no 2b',
      ),
      detail(
        'triple',
        'Does moving together identify three quarks?',
        'Even three identical neutral signals can stay close.',
        note(
          'On the radius 13,952 route, 2,049 neighbours provide the comparison order. The release uses a prepared packet of three identical neutral signals. At any of 319 complete stops, the probability of fewer than 200 vacancies in each of the two gaps exceeds 63.72% with exact calibration. A second packet fails the same separation test.',
        ) +
          note(
            'On a separate 24-holder preparation the neighbouring observers 1375516542 and 1375516543 both report occupancy in 1.225% of trials. Placing one signal in each of three fixed blocks forbids this joint answer. These are occupancy and separation tests. They supply neither distinct colour tags nor a proton or neutron identity.',
          ) +
          band([
            source('openwave/slice202/threshold.md', 'Bound and control ↗'),
            source('openwave/slice202/occupancy.md', 'Two local readings ↗'),
          ]),
        'Tests 1 and 2a · moving receivers and two holders read prepared neutral packets on the archived 2,049-holder route, radius 13,952 · no 2b',
      ),
      detail('paid-split', 'Positive groups · What must an apparatus pay to hold two three-colour groups apart?',
        'On ten Level 202 holders with one vacancy, more than any free reading: a supplied preparation that places the vacancy between two colour-neutral triples forces the largest of four mean prices above 1.397 radians per record, where every free reading stays at or below .986 on the neutral and 1.263 on the positive arrangement. On 457 holders supplied launches part two groups by 270 vacancies, and by 436 on the neutral arrangement with groups spread over ten places, while the suppliers gain in the mean. On this reader the extra price belongs to tight packing and not to distance. Lasting escape, the price of building the apparatus and binding of three tags stay open.',
        note('On ten holders of a Level 202 path at radius 7,904, calculated follow-ups hold six colours, lowers, uppers and one vacancy in a neutral and a positive arrangement. Supplied pulses and stores place the vacancy between two colour-neutral triples with probability at least 1 − 10⁻⁸. The largest of four mean prices then exceeds 1.397 radians per record from any starting offset. On the positive arrangement, splitting off a colourless fragment peaks below .902, so that division can return work.') +
        note('The bound survives imperfect splits. A split probability of .802 on the neutral or .942 on the positive arrangement already forces the peak above every free reading, while free stops on the two calibrated lines pass the split test on at most .0030 and .0038 of attempts. A preparation that passes the split test at release and again four continuing records later, each on at least 99.9% of attempts, forces the peak above 1.877 on the neutral and 1.294 on the positive arrangement.') +
        note('On the Level 1 star, holder 0 holds a lower and holders 16, 3 and 4 share the alternating three colours. A supplied preparation that conserves the total active price can pass a split test at count 0 and at count 5 on 89.3% of attempts with value recovered at every price stop; 89.5% forces a debit above .003 radians per record, and no preparation reaches 94.1% on both. The free launch gives 0, then .054636.') +
        note('On a guide of 457 holders whose last ten are these, a supplied launch places two quartets: each holds three positives in the alternating colour combination with a lower, and on the positive arrangement the outer one has an upper instead. The 270 holders between them, 1557806329 to 1557804680, report vacancies through seven visits. Counting the pulse and every switch, the suppliers gain more than .035 radians per record on the neutral and 7 on the positive arrangement in the mean at each of the seven stops. With one lower moved to the inner side of the neutral arrangement the outer charge is +3, and each cut in the gap costs 9/108 radian per record. A second launch on the neutral arrangement lets two such groups move freely for fourteen visits, and the suppliers still recover more than .030 radians per record in the mean at every stop. A return test on that launch shows that stored preparation work can explain the gain. On one uniform survey price of this guide, with both triples in the alternating combination and both ends uncharged, every preparation that is certainly unsplit, touching groups included, costs at least .391 radians per record on the neutral inventory and .614 on the positive one, while separated ones exist below .37943 and .59852. Moving the left group one place away from the parked charge raises the positive arrangement by 9/108 radian per record and leaves the neutral one unchanged, so this order depends on the screening of the exterior.') +
        note('On the same guide, simulated follow-ups release the nine members of the ten-holder lines from its last ten places, six colours with two lowers and one upper (N) or one lower and two uppers (P). A supplied collective detector that a controlled split passes with certainty in the ideal calculation reads below .828 on N and .848 on P at every count of the free release. At any stop two named occupied flanks at least eight links apart with only vacancies between have probability below .993 on N and .995 on P, and two such checks one sweep apart average below .756. Long-lived imperfect separation stays open.') +
        note('On the neutral inventory of the same guide, two compact alternating triples kept apart on at least 97% of attempts need a mean supply above .026 radians per record when the final matching is drawn with supplied unequal weights, and above .0008 at 99.99% with a uniform draw. Groups that may spread over ten places each let a controller recover work with 436 vacancies between them. On this reader the price belongs to the tight packing. With neither address nor gap fixed, two checks for compact groups seven visits apart average below .765 on the neutral and .803 on the positive inventory.') +
        note('A third supplied launch, on the neutral arrangement of the longer guide, starts with two neutral groups in contact, each a lower with three positives in the alternating combination, and lets every contact act. Both triples keep their sign through the first three visits, and by the third a gap with zero field has opened between the groups on 63.62% of attempts. At the fourth visit 8.1% of attempts lose a tag. Under the same price limit no preparation of this class that always keeps both tags through the fourth visit shows the gap on more than 56.82% at the third. The groups were screened before release, and how they could form on their own is open.') +
        note('Two gaps can also open with no supplied separation, on a small share of attempts. Release the nine members from their last ten places in any mixture of the two calibrated lines. At count nine vacancies at 1557804672 and 1557806848 divide them into three ordered triples, each with two positives of even exchange sign, on .00618 to .01468 of trials on the neutral and .00423 to .01143 on the positive inventory. The separated groups still share colour entanglement: more than 67% and 57% of the trials with this layout must carry it across all three. When the answer at nine is recorded, 7.81% of the openings pass again at sixteen. With the electric term switched off, exchange alone gives 5/64, or 7.8125%, so this repeat is weak evidence for a binding force. With 223 vacancies in each gap, the widest on this guide, any passed check repeats after one sweep on fewer than 25.11% of trials.') +
        note('Every controlled preparation, pulse, store and meter is supplied. The readings are prices and split, occupancy and tag answers on two Level 202 paths and the Level 1 star. A free release that forms a wide split, independent fragments at later stops and the binding of three tags are not established. No point.') +
        band([pinned('openwave/row_13/paid_breakup.md', 'The forced split ↗', dec15), pinned('openwave/row_13/split_reliability.md', 'Split threshold ↗', dec15), pinned('openwave/row_13/paid_survival.md', 'Two checks four records apart ↗', dec15), pinned('openwave/row_13/star_survival.md', 'Level 1 star ↗', dec15), pinned('openwave/row_13/free_sector.md', 'Interference test of the split ↗', dec15), pinned('openwave/row_13/free_return.md', 'Bound on the free gap ↗', dec15), pinned('openwave/row_13/charged_reach.md', 'Two triples 270 vacancies apart ↗', dec15), pinned('openwave/row_13/mobile_threshold.md', 'Two groups that drift apart ↗', dec15), pinned('openwave/row_13/electric_contact.md', 'Touching against separated ↗', dec15), pinned('openwave/row_13/floating_split.md', 'Compact against spread groups ↗', dec15), pinned('openwave/row_13/three_openings.md', 'A gap that opens after release ↗', dec15), pinned('openwave/row_13/tagged_open.md', 'Two gaps without supplied separation ↗', dec15), pinned('openwave/row_13/tagged_repeat.md', 'The same check one sweep later ↗', dec15), pinned('openwave/row_13/tagged_budget.md', 'Bound on the widest gaps ↗', dec15), link('#v4-constituents', 'The prepared groups')]),
        'Tests 1 and 2a · operator bounds; split answers and prices of ten and of 457 holders on calculated and simulated follow-ups of an archived Level 202 path at radius 7,904, and of the archived Level 1 star; preparations, pulses, stores and meters supplied · no 2b'),
    ],
    Bosons: [
      sortEntry('Bosons', 'No catalogued class carries the quantum numbers of W⁺ or W⁻: the smallest such content has five members, three colour singles and two weak labels of one kind, and no catalogued aperture holds one. Connected groups of five single homes in the two archived windows do hold such contents, at the rates of independent labels with the strict pairs kept (boson census, below). Photon, Z and gluon tie on neighbourhoods of one or two repairs. The gapless face field keeps the photon and not the Z, without separating a classical wave or a one-polarization field. The components of the Higgs doublet tie with a lepton or antilepton on every class that keeps them, H⁻ with a charged lepton on lower stocks and H⁰*, the table’s H̃, with a neutrino on upper stocks, while the neutral scalar h of the boson census carries the quantum numbers of the vacancy.'),
      detail('photon-light', 'Photon · Which marks of light does the field signal show?',
        'Two follow from the declared field step. Three more rest on a declared schedule or on a supplied joint step. Two are open.',
        marksTable() +
        note('A photon needs every mark on one signal, and observers who agree on it. The photon keeps 2/5, for its settled source and its delayed signal. The one-quantum calculation earns no receiver point: its source is prepared separately from an archived write, and it runs matter and field in one count, which the registered law does not define. The flight across the slice earns none either, because it uses the same supplied step.') +
        band([link('#v4-photon-standins', 'What the experiments use as light'), link('#v4-photon-one-quantum', 'One quantum given and taken'), link('#v4-photon-flight', 'Light across the slice'), link('#v4-photon-front', 'What arrives first'), link('#v4-photon-marks', 'What one home can tell'), link('#v4-photon-entropy', 'Entropy of a contact'), link('#v4-photon-channels', 'Channels and polarization')]),
        'Tests 1 and 2a · calculated on prepared copies, as each entry says · one comparison of two receivers (2b), no geometry'),
      detail('photon-standins', 'Photon · What do the experiments here use as light?',
        'One of three stand-ins. The first is the photon candidate, and none of them is an identified photon.',
        grid('Stand-ins for light', ['Stand-in', 'Experiments that use it', 'What it lacks'], [
          ['The declared electric wave on the faces, with charges held or moved by a supplied joint step', 'Delayed signals, echoes between homes, the shared pulse and the single quantum', 'A registered step that joins it to moving charges, a second polarization and one speed on the clocks of observers'],
          ['A colour mark on a prepared path', 'Ranges and returns along archived guides', 'It carries colour, its path is supplied, and between three homes it fails a test that light on fixed paths, read with steady gains, would pass'],
          ['A ray in an assumed geometry', 'Predictions for round trips and image shapes near a source', 'It is no signal of the run'],
        ]) +
        note('The wave is part of the declared law, and its quantum follows from the declared quantization. An experiment that sends such a wave shows how it travels and who can read it. It does not show that the wave is the light that observers know.') +
        band([link('#v4-photon-light', 'All marks of light'), link('journal.html#can-two-receivers-recognise-one-pulse-of-the-field', 'Two receivers of one pulse'), link('journal.html#does-a-pulse-of-the-field-travel-differently-past-different-charges', 'A pulse past held charges'), link('journal.html#do-echoes-of-the-field-give-observers-a-common-clock-and-a-distance', 'Echoes between six homes'), link('journal.html#do-ordered-returns-add-up-to-a-travelling-pulse', 'Returns of a colour mark'), link('journal.html#do-colour-marks-pass-between-three-homes-as-light-would', 'Colour marks between three homes'), link('journal.html#what-would-a-light-round-trip-show-around-a-measured-energy', 'A ray around a source')]),
        'Tests 2a and 2b · a guide to the experiments on this page and in the journal, no new reading'),
      detail('photon-one-quantum', 'Photon · Can one group of homes pass a single quantum to another?',
        'In part, in a calculation on the complete Level 1 sphere. One group passes a single quantum to the field with probability .92, and a group three face rings away takes up to .71 of it before it flows back.',
        note('A group is three homes in a row that share one lower (−e). The lower has two levels whose difference lies in the band of the field. When it moves, it writes its charge on the two contacts of the group, and the exchange reads the electric field there. Matter and field act on each other in no other way.') +
        grid('One quantum between two groups', ['Reading', 'Level 1', 'Level 3'], [
          ['Field holds exactly one quantum', '.921 at count 54', '.294 at count 288'],
          ['Two or more quanta, above the unexcited source', '.0013', '.0019'],
          ['Largest rise of the receiver’s upper level', '.713 at count 93', '.017 at count 290'],
          ['First count at which the receiver can depend on the source', '5', '5'],
          ['Receiver with no level difference in the band', '.0005', '.00001'],
          ['Roles of the two groups exchanged', '.718', '.017'],
          ['Two receivers excited together, against independent chance', '.12', '.56'],
          ['The same for a coherent field with a mean of one quantum', '1.22', 'not run'],
        ]) +
        note('On Level 1 two receivers rarely take the quantum together. A classical wave of fixed amplitude excites them together exactly as often as chance, and a coherent field more often. The first possible count follows from an exact bound on the field step.') +
        note('This is an exchange inside a small closed sphere, and no travelling signal is shown. Level 1 has only 26 field modes, and four fifths of the quantum sit in one of them. The strength of the coupling sets the time, and the quantum returns to its source. On Level 3 the transfer is slow and misses two limits that were fixed beforehand: .017 against .02 for the rise at the receiver and .56 against .5 for the two receivers.') +
        note('The registered release is defined on trees only, so running the exchange and the field step in one count is supplied. So are the groups, their preparation and the interferometer that reads a level. What a home records itself is whether it holds the lower. The quantization and the vacuum are declared. Polarization is not tested.') +
        familyLinks('one_quantum', link('#v4-quantum-light', 'The two-route test'), link('#v4-photon-light', 'All marks of light')),
        'Tests 1 · the number of quanta and the first possible count, read by no observer · 2a · a supplied reader of each group on prepared copies of complete Level 1 and Level 3 spheres · 2b · two receivers compare one record each, no geometry'),
      detail('photon-flight', 'Photon · Does light from one group of homes change the record of another, farther away?',
        'Yes, in a calculation on copies of the archive. When one group of homes is released, the record of a home 8 to 33 face spacings away changes, in most cases later the farther away it is. The change comes with the field and not from the resting charge.',
        grid('Both groups as the archive left them', ['Region and distance in face spacings', 'Change that comes with the field', 'Shift of that change when a third quantum is allowed', 'Change from the moved charge at rest', 'Start after the release'], [
          ['First region, 8.2', '.0530', '.0233', '.0020', 'count 44'],
          ['First region, 15.1', '.0149', '.0038', '.0009', 'count 51'],
          ['First region, 24.6', '.0085', '.0015', '.0001', 'count 75'],
          ['First region, 32.6', '.0104', '.0012', '.0001', 'count 85'],
          ['Second region, 7.5', '.0274', '.0079', '.0032', 'count 24'],
          ['Second region, 15.5', '.0158', '.0056', '.0002', 'count 44'],
          ['Second region, 24.0', '.0209', '.0046', '.0001', 'count 98'],
          ['Second region, 31.0', '.0087', '.0016', '.0001', 'count 76'],
        ]) +
        note('A group is three homes in a row that share one lower (−e). Both groups start exactly as the archive left them, and both are released at the same count. The reading is the record of one receiving home, “I hold the lower”, with the source released and with the source held. Nothing is prepared in a level, and no instrument reads one. Before the first count at which anything can arrive, the record changes by less than 2 × 10⁻⁵.') +
        note('Five limits were set on the first region and then applied to the second, where four hold. One fails: at the nearest group a small forerunner passes before long waves arrive, and the part of the change that comes with the field reaches .00104, where .001 was allowed. At the nearest homes the near field of the moving charge is not told apart from light that has left it.') +
        note('The calculation allows three quanta in the field. With a fourth one in the 80 strongest field patterns, the two nearest changes become .0527 and .0131 in the first region and .0271 and .0167 in the second, and they start at the same counts.') +
        grid('One quantum from a prepared group', ['Reading', 'First region', 'Second region'], [
          ['Faces in the calculation', '50,646', '51,550'],
          ['Half of the quantum has left the source', 'count 37', 'count 70'],
          ['Field holds exactly one quantum after 360 counts', '.990', '.948'],
          ['Mean distance of the quantum after 360 counts', '43 face spacings', '29 face spacings'],
          ['Start of the answer, rank correlation with distance', '.88, ten groups', '.90, fifteen groups'],
          ['Counts per face spacing, 1,190 groups each, at first order', '3.2', '3.3'],
          ['Largest signal at a group 8 to 40 spacings away', '.0045 to .097', '.0007 to .0105'],
          ['Largest signal before long waves could arrive', '4 × 10⁻⁶', '3 × 10⁻⁵'],
          ['Largest difference with the field between the groups cut', '.0008', '.0004'],
        ]) +
        note('In this second table the source starts in its upper level, and a supplied instrument reads the level of each receiver. A signal is what is left after the same difference with the field between the groups cut is subtracted. Eight limits were set on the first region and then applied to the second, where four hold. The order of arrival repeats. Four fail because the signals are weak: ten of fifteen groups reach the required strength, a resting charge moves one reading by 9% of its tiny signal, a third quantum changes one signal by 65%, and the chance that two groups answer together is too small to decide. In the first region two groups answer together .15 times as often as independent chance.') +
        note('On the complete Level 1 sphere, with only 27 faces, the same record of a home does not tell light from a resting charge: a charge that only rests at another home changes it by 3 to 88% of the change after a release.') +
        note('What is supplied: one count runs the exchange and the field step together, and all other homes are held. The registered settings fix the exchange where a contact reads a whole number of thirds of e, as on trees. Beside a closed face the field spreads that reading, and the calculation uses the same formula in between. Any other rule that multiplies the registered exchange by a bounded function of the reading, and agrees at every whole number, contains pushes, and each of them leaves a mean of 50 or more quanta in the vacuum field of a Level 1 contact or of a fully linked sheet. Whether one exchange beside a closed face ever does that is the open comparison, and the photon keeps 2/5.') +
        familyLinks('quantum_flight', collider('families/quantum_flight/audit/BETWEEN.md', 'The exchange between whole numbers ↗'), collider('families/light_record/NOTE.md', 'The record on a small sphere ↗'), link('#v4-photon-one-quantum', 'One quantum on a small sphere'), link('#v4-photon-light', 'All marks of light')),
        'Tests 1 · where the quantum is after each count, read by no observer · 2a · a home’s own record “I hold the lower” on prepared copies of two regions of the archived slice, radius 13,952, and a supplied reader of levels in the first test · no clocks compared, no 2b'),
      detail('photon-front', 'Photon · Does light reach a home before anything else?',
        'Its reach does. With one field step per count its first change comes before the journal at 99.5% of the pairs that both reach on the complete Level 3 sphere. No record resolves a change that small, and a detector of 1% reads the journal first at most homes.',
        grid('Reach and speed of each operation', ['Operation', 'Reach in one count', 'Long-run speed'], [
          ['Field step', 'One ring of faces: two contacts on a fully linked sheet, four to five on the archived one', '.71 contact lengths per count on a fully linked sheet, .89 to .90 on the archived one'],
          ['Journal version', 'One contact', 'One contact per count'],
          ['One released layer', 'One contact', 'One neutral stock on a line of contacts: .71 contacts per count, which is .87 or .75 of the speed of long waves by direction'],
        ]) +
        note('The journal is a home’s own list of the homes it has heard from, and it grows by one contact per version. Pair every linked contact with every home on the complete Level 3 sphere. The field comes first at 1,904,394 of 2,132,196 pairs, ties with the journal at 9,569 and comes later at 37. It never arrives at 218,196, where a bridge is the source or the home’s only link: a bridge has the same face on both sides, and the field step does not change it.') +
        note('Around the first archived source on Level 202 the field is first at 1,217 of 1,228 homes within ten rings of faces, and around the second at 1,353 of 1,362. The others tie or have bridges only. That first change is exact on the copies and a few parts in a billion of the change at the source. An archived electric reading is a whole number of e/3, so no record resolves it. Around the first source a supplied detector of 1% reads the journal first at 938 homes, and one of .1% reads the field first at 1,205.') +
        note('The order holds on the declared schedule, in which one field step, one released layer, one journal version and one booking make one count. No clock comparison measures that schedule, so no common speed limit follows. Long waves are no limit for the other signals either: the first change of a released layer runs one contact per count, 1.22 times the speed of long waves along one direction of a fully linked sheet. The journal lists the homes it has heard from, and its use as the messenger of a later event is supplied.') +
        familyLinks('signal_limit', link('#v4-photon-channels', 'Speed of long waves'), link('#v4-photon-light', 'All marks of light')),
        'Tests 1 · first arrival of each operation, exact on prepared copies of complete spheres and around two archived sources, radius 13,952, read by no observer · 2a · a supplied detector at each home around the first source · no 2b'),
      detail('photon-marks', 'Photon · What can one home tell about a light signal from its own contacts?',
        'Two things. The signal brings no charge and answers to currents only, and it has no rest frequency within the size of the spheres.',
        note('<strong>No charge, and currents only.</strong> At every home that the field reaches around the two archived sources the three outward readings change and their sum stays exactly the same. A colour single that arrives at the same home raises the sum by e/3. Three equal outward writes at one home leave the field silent everywhere, and a loop that returns every charge is read. Both follow from one identity of the declared step, which every field on faces shares, with or without a rest frequency. A field driven by charge density does the opposite: it carries the three writes and stays silent for the loop.') +
        note('<strong>No rest frequency.</strong> A home writes on its own contact and records the echo for 8,192 counts. With every contact linked, a supplied wiring, its lowest line is the lowest line of the face field. The squared frequency of that line, in field units, times the number of faces is 43.47 on Level 3 and 43.49 on Level 4. Waves without a gap on a smooth sphere of the same area give 43.67 and 43.57. The two sizes together return a supplied rest term of .01 to .1%.') +
        note('<strong>No protected defect.</strong> A settled charge is protected because the outward readings on a ring around it add to that charge, and only a crossing charge changes the sum. A light signal adds nothing to any such sum, and a later write can add or remove quanta of the field.') +
        familyLinks('signal_limit', link('#v4-photon-channels', 'Channels of the face field'), link('#v4-photon-light', 'All marks of light')),
        'Tests 2a · each home reads its own contacts on prepared copies of two archived sources, radius 13,952, and of complete spheres of Levels 1, 3 and 4; the comparison of copies is supplied · no 2b'),
      detail('photon-entropy', 'Photon · Does light change the entropy of a contact?',
        'A pulse of known sign does not. A pulse of unknown sign and a single quantum do. A resting charge changes nothing either, so a zero change is no mark of light.',
        grid('Change of a contact’s entropy', ['Signal', 'Largest change, nats', 'The same with a supplied rest frequency'], [
          ['Pulse of known sign', '0', '0'],
          ['Pulse of unknown sign, 18 writes of e/3', '.38', '.36'],
          ['One quantum', '.31', '.34'],
          ['Resting charge', '0', '0'],
        ]) +
        note('In the declared quantized field a contact has two variables: its electric reading and the difference of the circulations beside it. No home of the run holds a circulation, so these are values of the field and no reading of a home. We take the published receiver contact and one contact on each of eight rings around each archived source, over 40 counts. A pulse of known sign shifts the mean values and leaves their spread as it was, as it does in every linear field. An unknown sign or a single quantum leaves the state of the contact less certain than before.') +
        note('A field with a supplied rest frequency gives the same pattern, so the entropy of a contact does not tell the two fields apart. The vacuum, the quantization and the preparations are declared or supplied, and no record of the run holds an entropy.') +
        familyLinks('light_entropy', link('#v4-photon-marks', 'What one home can tell'), link('#v4-photon-light', 'All marks of light')),
        'Tests 1 · the state of one contact in the declared quantized field, on prepared copies of two archived sources, radius 13,952; vacuum and preparations supplied, read by no observer · no 2a or 2b'),
      detail('photon-modes', 'Photon · Can the same pulse keep one receiver silent?',
        'For two counts in window 0 and three in window 1. A separate trial gives a delayed signal while the cancellation receiver stays silent. On the ten selected faces that silence lasts, but on the full declared chart the receiver responds at count 3 (window 0) or 4 (window 1).',
        note('Take the first signal, cancellation and zero control in each of the two windows. Hold the exterior fixed. On a fresh copy of the signal case, the receiver pair first reads zero, then opposite changes of e/81 and then 11e/243 in magnitude on the ten faces, or 32e/729 (window 0) and 7e/162 (window 1) on the full declared chart. Reversing the source reverses the signs.') +
        note('In both cancellation cases the source also changes, but the paths cancel at that receiver. On the ten faces, ten exact comparisons of the face geometry prove the cancellation for any number of counts. The measured source seam lies on the edge of that patch, so the face across it is held at zero. On the full declared chart the window 0 receiver reads −e/1458 at count 3, which restoring that face alone reproduces, and the window 1 receiver reads −e/26244 at count 4, which comes from other faces two rings out. Counts 1 and 2 are the same on both charts.') +
        note('On the ten faces one signed circulation per face reproduces all twelve tested counts, and the three frequencies visible in the signal trace describe that patch. The receiver still needs a test for two transverse polarizations and single quanta.') +
        bosonLinks(pairLink(delayed.signal.receiver, 'Signal receiver'), pairLink(delayed.cancel.receiver, 'Silent receiver'), link('#v4-delayed-field', 'Full second-step sample')),
        'Tests 2a · one receiver pair on matched copies of archived sources, ten-face patch and full declared chart, radius 13,952 · no 2b'),
      detail('quantum-light', 'Photon · Can a receiver tell a quantum field from a classical one?',
        'Yes, in a prepared two-route test on the ten published faces. The archived sharp write alone passes the classical test.',
        note('On the ten published faces of each window, supply two coherent routes for the same source exchange: the direct swap of the source pair, and the five other links of its hexagon in the order 0,1,2,3,4,3,2,1,0. Both routes leave the same matter. Their net writes differ by one circulation. A detector at the source heralds the difference with probability .060071 and .070043. Given that herald, the receiver pair reads W = −.00068723 and −.00220415, at free count 2, chosen after inspecting the stops. Every mixture of classical displaced fields gives W ≥ 0. The other output reads +.00000281 and +.00001250.') +
        note('The routes, the calibrated vacuum, the herald and the phase correction are supplied. The source is prepared separately from the archived write, so the photon keeps 2/5. The sharp write alone excites a mean of .0245 quanta, and its delayed mean also follows from a classical field step. A quantized field with one polarization passes every comparison here. Two transverse polarizations remain open. The receivers are read up to twenty counts deep on the ten faces, which hold the face across the source seam at zero and differ from the full declared chart from count 3 on, so the values of W above belong to the ten faces. For every complete chart compatible with the recorded contacts, a finite bound on the declared field step predicts W below zero at the receiver pair of each window. Its assumptions include the same supplied routes, herald and calibrated vacuum and no further excitations. At free count 2, −W is at least .0000176 and .0005125 with the original reading scale and .000224 and .00650 with the scale fixed at 1/3 per third of e. The recorded contacts supply neither a route eraser nor a measured vacuum, so no photon production follows.') +
        band([link('https://github.com/FloatingPragma/observer-patch-holography/blob/1ccf2706e98dff287aeae236ef2bd1bbfc7eb797/model/candidate_laws/reciprocal_seam_v4/openwave/slice202/bosons/light.md', 'Routes, receivers and bounds ↗'), link('https://github.com/FloatingPragma/observer-patch-holography/blob/1ccf2706e98dff287aeae236ef2bd1bbfc7eb797/model/candidate_laws/reciprocal_seam_v4/openwave/slice202/bosons/light.json', 'Probabilities (JSON) ↗'), pinned('openwave/slice202/bosons/route_bound.md', 'Bound on every compatible chart ↗'), pinned('openwave/slice202/bosons/seam_extent.md', 'Beyond the ten faces ↗'), link('#v4-photon-modes', 'The original delayed signal')]),
        'Tests 2a · several observers: a herald at the source and a receiver pair, on prepared copies · no 3+1D calibration'),
      detail('photon-channels', 'Photon · How many transverse channels does the face field carry, and how fast are they?',
        'One per wavevector, with no gap out to a patch radius of 117 faces. On the archived chart long waves travel 0.513 to 0.522 faces per matched count. A fully linked chart gives the declared 0.408.',
        note('On the ideal lattice each of 2,304 wavevectors carries one oscillating pair and two static modes, with long-wave speed 0.408248. On three archived patches of 1,713, 1,854 and 46,439 faces there is one oscillator per face, and the divergence reading never changes. The archived chart merges faces across the 12.3% of abstaining contacts, and a merged face acts as a rigid link, so long waves run faster. The eigenvalues and an effective-medium estimate give 0.513 to 0.522 faces per matched count, and quench readers 0.499 to 0.547. Whether the speed depends on direction depends on which reader is used.') +
        note('At 114 listeners around two sources the first nonzero reading comes at count ring + 1 or later, and exactly at ring + 1 on 104 of them. The predeclared main-pulse slope fails on one source. One substrate channel per wavevector excludes nothing about two photon polarizations, which need a 3+1D comparison that no reading here establishes. No point: the channel count is fixed by the declared step, and the listeners record the same field-step intervention as the delayed-signal design.') +
        note('The research paper states where two polarizations would appear: “on a supplied domain with three space directions the continuum limit of the seam field has two transverse polarizations at one limiting speed”, by a theorem that “constrains the declared step, and no record of the law derives it”. The face chart read here is one sheet with one circulation per face. Two transverse channels need three surveyed space directions, and the chart that observers reconcile from port comparisons on Levels 1 to 4 has a thin third direction and no proper length.') +
        familyLinks('photon_field', link('#v4-photon-modes', 'The ten-face patch and its limits'), link('#v4-delayed-field', 'The delayed-signal design'), link('https://github.com/FloatingPragma/observer-patch-holography/blob/' + dec15 + '/paper/executable_observer_construction.tex#L4141-L4153', 'The paper passage ↗'), link('particles-leptons.html#v4-geometry-gate', 'Which calibrations are missing')),
        'Tests 1 · channel count, gap and speed of the declared face step, read by no observer · and 2a · each listener reads its own seams on prepared copies; no 3+1D comparison is established'),
      detail('boson-census', 'W⁺, W⁻, Z, gluon and Higgs · How many archived regions carry a boson’s minimal content?',
        'Tens of thousands, at the rates of independent labels with the declared strict pairs kept: the two archived windows hold 23,134 five-member regions with the content of a W⁺ and 22,813 with that of a W⁻, and every one of 105 counts lies within 3σ of the null that keeps the declared strict pairs. No record reads isospin or colour, so no region sources a boson.',
        note('In the two archived windows of 65,536 rows, count every connected group of single homes whose labels carry a minimal content: three colour singles with two uppers (W⁺), two lowers (W⁻), or an upper and a lower (W³/Z or a neutral scalar), and the colour patterns that an octet allows. Compare with three nulls: labels shuffled with the declared strict pairs kept (S), with them scattered (P), and colours shuffled (C). The archive stores a single’s charge, not its colour, so every colour here is derived from the sampler draw and supplied.') +
        note('The largest deviation from null S is 2.37σ, and the colour patterns read at the null-C rates. Null P expects about 10σ more W regions than the archive holds; null S, which keeps the strict write’s upper–lower pairs and draws labels only among held singles, reads no excess. No null here separates the two. Media for a charged flip, a lower among uppers or an upper among lowers, and for a colour flip occur 138 to 171 times in complete radius-1 balls, at null-S rates, and chains of linked repairs end at four repairs, at the core-wide rates.') +
        note('Under either frame premise the neutral scalar content is the trivial representation, j = 0, the same as the vacancy, the vacuum of the specification, so quantum numbers alone cannot source a Higgs point; a source would need a recorded line or response that the vacancy medium lacks. The W content carries j = 3 if the slow frame is space and j = 1 if the fast frame is, the octet’s lowest j 1 and 2 respectively, so under neither premise do both carry j = 1.') +
        note('Planted populations of disjoint W regions set the reach of this reader. On null S alone, bound W⁺ or W⁻ carriers making up 2 % of the held singles are excluded in these windows and 1 % is not; the two-null rule fixed beforehand excludes only 10 %. The census counts 98,912 core homes, about 0.03 % of the cut’s rows. No point: W and Z need a record that reads isospin and the gluon one that reads colour.') +
        familyLinks('boson_census', link('#v4-census-bosons', 'The class census'), link('#v4-weak-currents', 'The weak currents')),
        'Tests 1 · archived history of two windows read with declared code, tallied by us: each home’s own record, regions as several observers and repairs as shared records; colours, nulls and plants supplied; J content declared under a supplied frame premise · no 2a or 2b'),
      detail('weak-survey', 'W⁺ and W⁻ · Do the remaining contacts show either charge change?',
        'Both signs occur beyond the 39 selected sources. Every such change in this test followed a pulse.',
        note('A and H start with one lower (−e) and one upper (0) reading between them. On the archived material copy, A books a comparison with a different receiver B. Check the corrected readings against B’s copy and H’s own record. Both lower means one unit less than the starting sum. Both upper means one unit more.') +
        note('Of 178,273 comparable trials on the two Z axes, 6,385 gave −1 and 6,320 gave +1. Excluding the 39 selected sources leaves 6,385 and 6,318. No change appeared in 1,103 idle trials. One pulse gave 1,212 changes and two pulses gave 11,493. The prescribed turns of the material labels predict about 1,216 and 11,678.') +
        note('On the separate electric copies, exchange of the recorded charges accounts for every one of the 52,699,118 internal bookings. The two tests leave a separate charged carrier unresolved. A repeatable charged-current resonance with a spin-one angular response would give a new comparison.') +
        note('The links show the booked contacts for two initially vacant receivers. The terminal records are in the download, under examples. The other eight axis pairs on these distinct contacts cannot resolve a final diagonal phase. An unchanged sum alone cannot identify a Z boson.') +
        weakLinks(pairLink(exampleOf(0).booking, 'Negative example'), pairLink(exampleOf(3).booking, 'Positive example'),
          link('#v4-quiet-bridges', 'Search across repairs'), link('#v4-weak-pair', 'The original 39 pairs')),
        'Tests 1 and 2a · B’s copy and H’s record on 178,273 archived material trials, radius 13,952; drive supplied · no 2b'),
      detail('neutral-regions', 'Z · Do nearby positive charges complete a neutral region?',
        'Yes. A control that shifts the neighbouring charges produces almost the same totals.',
        note('One strict pair gives −e. With three nearby singles and a vacancy, 249,610 of 1,158,323 regions add to zero. Shifting the held charges by one position gives 249,913. With two linked repairs and six nearby singles, 5,018 of 105,760 regions add to zero. The shifted control gives 4,985.') +
        note('Every neutral example needs all three or all six neighbours to report +e/3. The totals alone leave independent contributions, a bound group and a weak carrier indistinguishable. Look for a neutral-current response across the same preparations, then check its energy and angular dependence.') +
        band([link('catalogue.html#neutral/1/0','One repair'), link('catalogue.html#neutral/2/0','Two repairs'),
          link('#v4-quiet-bridges','Separate release test'), link(raw('weak-sums'),'Contacts and controls (JSON)'),
          link(methods.replace('MARKERS.md','WEAK.md'),'Method and checks ↗')]),
        'Tests 1 · archived settled charges around one or two repairs in 1,264,083 regions, radius 13,952, tallied by us · no 2a or 2b'),
      detail('group-charge', 'W, Z and Higgs · Which larger groups pass a charge comparison?',
        'Counting the members and all distinct immediate neighbours gives −e in 2,631 cases. Every readable total is negative.',
        note('On the Level 202 slice, 2,565 of those readings come from three repairs without a ring, 42 from three repairs with a ring and 24 from four repairs. Another 23 groups have incomplete neighbourhoods. The strict repairs alone each contribute −e. Three or more repairs leave too few neighbour slots for +e/3 contributions to cancel them.') +
        note('This choice of region gives no neutral and no positive total. In 2,578 of the −e cases, the inner repairs also give correlated charge counts in a separate release. That test holds the surrounding neighbours fixed. It leaves open whether the entire charge travels together or exhibits a weak resonance. Wider neutral regions remain separate candidates.') +
        band([link('catalogue.html#collective/find/any/any/any/any/-3/connected','Regions at −e'),link('catalogue.html#collective/find/any/any/any/any/-3/correlated','Correlated interiors'),link('#v4-neutral-regions','Other neutral regions'),link('https://github.com/muellerberndt/large-defect-collider/blob/main/science/collective/README.md#charge-of-the-immediate-neighbourhood','Charge bound')]),
        'Tests 1 · archived charges of linked repairs and their immediate neighbours, radius 13,952, tallied by us with the declared charge table; the correlated interiors come from one prepared release · no 2b'),
      detail('whole-return', 'Composite search · Do the two outer readings show the whole group returning?',
        'In pattern 14 the outer homes alone count twice as many returns as the full charge comparison.',
        note('After one sweep of two counts at zero incoming field, H and D regain their original charges in 25.03% of attempts. Ask both original negative holders A and D instead. Their two yes answers recover the entire charge placement in 12.52%. These are separate trials from the nine-count comparison below.') +
        note('Each strict repair adds −e across its two homes. The members of a larger linked group alone cannot supply a neutral Z or Higgs reading on this charge test. A surrounding region with additional positive charges remains a separate preparation. The joint return provides no spin or resonance measurement.') +
        band([link('catalogue.html#bridges/14/2','Pattern 14 at two counts'),link('catalogue.html#collective','Larger groups'),link('https://github.com/FloatingPragma/observer-patch-holography/blob/f631a791cd8f2e81352e6febd675ab7f4b7f97ae/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/pair_return.md','Pair controls')]),
        'Tests 1 and 2a · two holders’ own label readings on prepared copies of archived four-home patterns, radius 13,952, isolation supplied · no 2b'),
      detail('quiet-bridges', 'Composite search · Can two separate entries give a joint signal?',
        'Yes. Two repairs linked by a quiet contact can affect each other. The four occupants can also separate.',
        note('The catalogue groups strict repairs through shared faces. Across 453,432 quiet links each repair stands alone in that catalogue. In 48,145 cases the two inner observers record equal and opposite changes. The four settled charges still add to −2e. A balanced change alone gives no neutral particle.') +
        note('On fresh four-home copies, compare the two outer observers after nine matched comparisons. In pattern 14 both report the lower label together with probability 3.28%. Independent answers would give 24.98%. Keeping the middle exchange off removes the difference in all 56 patterns.') +
        note('Of these links, 4,641 have a vacant neighbour at each end. On six-home copies of pattern 25, comparison 11 puts all four occupants one site to the left or right with probability 25.36%. Recording each intermediate placement gives 11.78%. With the middle exchange parked a shift has probability zero. Even with it active a gap appears in 59.53% of the final readings.') +
        note('These are selected predictions on small preparations. The same final occupancy can follow separate exchanges. Testing a bound carrier would require persistence and transport under wider release. A Z assignment would also require a neutral-current response distinguishable from ordinary exchange, with a repeatable resonance and angular signature.') +
        weakLinks(link('catalogue.html#bridges/14', 'Compare the outer readings'), link('catalogue.html#bridges/25/11', 'Open both exits'),
          link('#v4-weak-survey', 'Full charged survey')),
        'Tests 1 and 2a · archived linked repairs, radius 13,952; outer holders H and D, then six holders, read prepared copies · no 2b'),
      detail('colour-transfer', 'Gluon · Can colour travel while charge stays still?',
        'All eight colour directions reach a second home in a prepared test. Matter exchange alone gives every answer.',
        note('Start with B and C from each window’s first negative A and two positive neighbours. Both B and C hold +e/3. Supply nine colour preparations at B on fresh copies, and let C compare each with nine local colour settings. The archive supplies the charges and contacts. The colour settings are added.') +
        note('C distinguishes zero directions before release and eight after either one or two matched counts. Both homes remain occupied. Their electric link records no change. After two counts C receives the full colour label by exchange of the occupants.') +
        note('To distinguish a gluon, hold the matter transfer fixed and look for a colour response at a further receiver that the same exchanges cannot explain.') +
        bosonLinks(pairLink(regions[0].first.lower.contacts[2], 'Inspect B–C'), link('particles-quarks.html#v4-regional-charges', 'Source selection'), link('#v4-ports','How the probes work')),
        'Tests 1 and 2a · C reads supplied colour projectors on prepared copies of two archived B–C pairs, radius 13,952 · no 2b'),
      detail('colour-relay', 'Gluon · Can two contacts carry an unknown colour?',
        'Yes. After four or five counts B matches D’s colour with probability 7/8. Matter exchange alone predicts every reading.',
        note('Take D, C and B from the first all-positive extension in each window. Each holds +e/3. D starts with one of twelve colours drawn from four mutually unbiased bases. C and B start with random sharp colours. B tests the matching colour after the visits C–D, then B–C. The match rate rises from 1/3 to 7/8 at counts four and five, chosen after inspecting all thirteen stops. A relay with at most two coherent dimensions in total per classical branch and no shared entanglement stays at or below 3/4; the dimension of a single contact stays open. Measuring and resending stays at or below 1/2. Omitting either link leaves 1/3.') +
        note('A joint reading of B and C before the next visit, chosen after the fidelity test, separates coherent exchange from random routing of whole stocks. At count 3 the two ordered comparisons read .159224 and .062999, while every random permutation gives 1/9 for each. The colour bases, references and detectors are supplied. The occupied matter accounts for the source and the transfer, so the gluon stays at 0/5. A further mediator that gives the same readings is not excluded.') +
        band([link('https://github.com/FloatingPragma/observer-patch-holography/blob/1ccf2706e98dff287aeae236ef2bd1bbfc7eb797/model/candidate_laws/reciprocal_seam_v4/openwave/slice202/bosons/colour.md', 'Bases, bounds and the joint reading ↗'), link('https://github.com/FloatingPragma/observer-patch-holography/blob/1ccf2706e98dff287aeae236ef2bd1bbfc7eb797/model/candidate_laws/reciprocal_seam_v4/openwave/slice202/bosons/colour.json', 'Probabilities (JSON) ↗'), link('#v4-colour-transfer', 'The earlier eight-direction test')]),
        'Tests 1 and 2a · B alone, then B and C together, on prepared copies with supplied colour bases and detectors; no archived record holds colour'),
      detail('colour-exchange', 'Gluon · Can two colours exchange through a lower that sits between them?',
        'Yes, and the rate depends on the probe. On three Level 1 holders the probability that the two colours end exchanged rises from .636019 to .885809 with the incoming pulse train. A one-body price on the lower gives the same readings, so no mediator follows.',
        note('On Level 1 holders 7, 5 and 2, calculated follow-ups place a lower between colours 1 and 2. The analyser, storage, launch control and probe frequency are supplied. At one fixed detector, changing the incoming pulse train raises the probability of exchanged colours from .636019 to .885809, and reversing the electric bias reverses the preference. Three early rates predict the response, and the odd-to-even ratio of the effective contact is −i on every setting within 3 × 10⁻¹⁰.') +
        note('An unread mark of the entry gives .292598 at every pitch at bias ±1, so the dependence needs the coherence of the passage. The matter on the three holders accounts for every reading: a one-body price on the lower gives the same numbers. The gluon stays at 0/5.') +
        band([pinned('openwave/row_23/virtual_scale.md', 'Frequency response and controls ↗', dec15), link('#v4-colour-relay', 'The two-contact relay'), link('#v4-price-test', 'The electric coefficient')]),
        'Tests 2a · holders 7, 5 and 2 on calculated follow-ups of Level 1 wiring; analyser, storage, launch control and probe frequency supplied · no 2b'),
      detail('marked-bond', 'Higgs · Does the earlier line return at the v4 addresses?',
        'Yes, in the added bond experiment. A uniform drive leaves the partner silent.',
        note('At each of the 39 repaired pairs, keep the recorded ports and add the same two-cell exchange instrument used to investigate the v3 lead. Pulse one of the five bonds at the source opening. At every address, three bonds give a partner line at ' +
          data.bosons.auxiliary_exchange_gap.toFixed(6) + ' in the instrument’s exchange units. The other two, the idle control and the uniform pulse stay dark.') +
        note('Reducing the coupling to a quarter changes the trace over exposures but leaves that line unchanged. Disconnecting the pair removes it. The local exchange geometry predicts the line. The archive itself records the repair, with no such pulse.') +
        note('The free v4 comparison runs on matched counts, and no calibration relates them to the instrument’s exposures. Neither experiment establishes a neutral spin-zero resonance or a change in another particle’s gap.') +
        bosonLinks(birthLink, link('../particles-bosons.html#marked-bond', 'Earlier v3 experiment'), link('#v4-weak-pair', 'Free v4 comparison')),
        'Tests 2a · supplied two-cell bond instrument read at H’s facing port, at the 39 archived repairs · no 2b'),
      detail('scalar-line', 'Higgs · Can a detector blind to direction see the marked-bond line?',
        'Not as an amplitude. The line reverses sign at the opposite port, so a linear reading that weights all twelve ports equally gives zero. Adding the twelve line powers keeps a positive signal but loses the beat at the gap.',
        note('At each of the 39 repaired pairs, mark each of the five bonds at the source opening in turn and read the partner cell against a coherent reference. All 117 bright marks of the 195 give the line .618034 apparatus units above the starting frequency at the facing port, and with the opposite sign at the opposite port. Any linear reading unchanged by the proper rotations of the cell weights the ports equally and cancels the line. Adding the twelve line powers gives a positive signal, but that detector loses the beat at the gap.') +
        note('The marked bond, its exchange and the reference are supplied, and the exchange geometry of the cell predicts every reading. The native pair gap of 1.573005259 radians per matched count belongs to a different comparison, and no calibration relates its matched counts to the instrument’s exposures. A directional response of the apparatus explains the line, so the Higgs stays at 0/5.') +
        band([link('https://github.com/FloatingPragma/observer-patch-holography/blob/1ccf2706e98dff287aeae236ef2bd1bbfc7eb797/model/candidate_laws/reciprocal_seam_v4/openwave/slice202/bosons/scalar.md', 'Ports, projectors and checks ↗'), link('https://github.com/FloatingPragma/observer-patch-holography/blob/1ccf2706e98dff287aeae236ef2bd1bbfc7eb797/model/candidate_laws/reciprocal_seam_v4/openwave/slice202/bosons/scalar.json', 'Addressed results (JSON) ↗'), link('#v4-marked-bond', 'The marked-bond line')]),
        'Tests 2a · one partner cell per copy, against a supplied reference'),
      detail('weak-pair', 'W⁺, W⁻ and Z · Do the two signs need another carrier?',
        'The same exchange of a negative and a neutral occupant explains both signs and the neutral label reading.',
        note('On fresh copies of the 39 repairs, isolate A and H with their recorded electric write. After two matched counts the predicted chance of exchanging the labels is ' +
          (100 * pair.native.flip[1]).toFixed(2) + '% on every pair, with the supplied seam reference that places each pair at a detuning of |d| = 1/24. A gains a unit on exchange for 20 preparations and loses one for 19. H gives the opposite answer.') +
        note('The charge and the upper or lower reading at A always agree about the swap. Two identical neutral inputs give no change. The oscillation of this pair therefore leaves the W and Z assignments open. A separate charged or neutral current with a common spin-one resonance would distinguish them.') +
        bosonLinks(birthLink, link('#v4-current', 'Compare the booked trial'), link('#v4-ports', 'Weak probe calibration')),
        'Tests 1 and 2a · A and H read charge and label on isolated prepared copies of the 39 archived repairs, radius 13,952; seam reference supplied · no 2b'),
      detail('weak-currents', 'W⁺, W⁻ and Z · Do the weak exchanges carry a mediator?',
        'Not on these readers. The weak swap is a contact that acts only on the isospin singlet, and its line has one peak at zero detuning.',
        note('On two weak singles the registered swap equals (I + σ⃗·σ⃗)/2; under a supplied dictionary that reads the labels as a weak doublet, it is a contact between two weak currents. Its exchange generator g(I − S) has eigenvalue 0 on the three triplet states and 2g = π/2 on the singlet, so only the singlet channel exchanges. A charged swap that moves −e from A to B reads from B as +e moving to A. Both readings belong to one record, so W⁺ and W⁻ stay tied.') +
        note('Isolate each of the 39 archived strict pairs on a fresh copy and scan a supplied detuning d. Every pair gives one line centred at d = 0, with half-width 1.048 g over counts 1 to 12 and g on the long-count line. A supplied mediator level at 2.0 shows a side line at d = −2.139, so the reader would see a third level. The isolated pair has only two words, so a line at finite detuning cannot appear. That exclusion is declared.') +
        note('A supplied analyzer that reads the pair with its link reads the singlet (−1, −1, −1), fixed by the declared phase of the strict write; a write with the other phase reads the triplet. Among 3,567,887 active formed halves on core homes in the archive, the analyzer cells that can tell the states apart follow the producer’s declared singlet table on the formation route, κ = 1.0008 ± 0.0024 over 434,888 reads on the raw arm (1.0042 ± 0.0042 corrected). On the other route they read the producer’s zeros. No archived cell reads an isospin-one state.') +
        note('On trees a swap reaches one link per count, by the declared layer rule. Over several counts the lower itself moves. In a supplied medium of uppers a moving lower carries, under the dictionary, the quantum numbers of a W⁻ relative to that medium, and observers could describe it as an effective mediator; archived regions of uppers were not read. No point: every reading is set by declared pieces.') +
        familyLinks('weak_currents', link('#v4-weak-pair', 'The original 39 pairs'), link('#v4-census-bosons', 'The census of W contents')),
        'Tests 1 · A, H and their link on prepared copies, and our tally of their archived analyzer records, whose values the producer’s declared table sets · the W and Z reading is a description under a supplied dictionary'),
      detail('weak-range', 'W⁺, W⁻ and Z · Does the weak exchange fall off with distance as a short-range mediator’s would?',
        'Not shown in the vacuum, on the readers fixed beforehand: there the exchange displaces the medium at every separation from 2 to 8 homes. In a prepared medium of uppers or lowers with supplied barriers it falls off exponentially with a range of about 1.14 links, but that reader has no passing positive control, and the fall-off comes from the supplied barriers and the update order, not from the medium.',
        note('On fresh copies, put an upper at A and a lower at B, r = 1 to 8 homes apart on a path, with vacancies, uppers, lowers, one colour or singlet strict pairs between them, and run the registered layered update for up to 2²⁰ counts. Supplied link readings detune every intermediate placement of the moving probe (the upper in a medium of lowers, otherwise the lower) by Δ per count. A short-range mediator would show the two probes exchanging with the medium restored, at a rate that falls exponentially with r. Contact with transport would show the medium displaced.') +
        note('In the vacancy medium, the vacuum of the specification, the probes do exchange, with largest restored readings of 0.23 to 0.99, but at no separation from 2 to 8 homes and no detuning read does the exchange persist with the medium as prepared: the copies spend on average at least half of their counts outside both the launch and the exchanged arrangement, against a bound of 0.05 fixed beforehand. At the detunings 11π/8 and 19π/8 the charged lower reaches A while staying off the interior homes, and the neutral upper crosses by free transport. No criterion on the lower alone was fixed beforehand, so that reading carries no point.') +
        note('In a medium of uppers or lowers the medium stays as prepared at the gap centres 11π/8 and 19π/8. At the 94 detunings that put the probes’ levels in the gap, the exchange rate falls exponentially with r, with ranges of 1.133 to 3.71 links and about 1.14 at the gap centres. The update’s two-count period bounds the range below by 1/ln(1 + √2) = 1.1346 links, up to a correction from the end coupling, so the continuous-time range 1/ln(Δ/g) is not reached. The positive control of this reader fails as fixed at reader 2’s resolution gate, the barriers of 65 to 204 thirds of e are supplied, and on window 0 the non-abstaining archived link readings take only −3, 0 and 3.') +
        note('On one archived path of window 0, an upper, two colours and a lower with r = 3, the exchanged word costs r/12 = 0.25 rad per count more than the launch word, so the exchange stays off resonance, and the medium is displaced in every release read. Under the brickwork order B’s record first depends on A at count r, as the layer rule declares, and no neutral phase arrives before that count on the vacancy, lower or colour medium. No point.') +
        familyLinks('weak_range', link('#v4-weak-currents', 'The weak currents at count one')),
        'Tests 1 · prepared follow-ups on fresh copies with supplied barriers, read by home A or B alone, by all homes on one count and across copies, and one archived path · 2a only as a description under a supplied dictionary · no 2b'),
      detail('medium-waves', 'W⁺, W⁻, Z and gluon · How do flips move in a prepared matter medium?',
        'In the V preparation a charged flip keeps an rms displacement at or below 10.22 links over 960 counts, but its weight beyond 25 links reaches 3.5 × 10⁻⁵, above the threshold of 10⁻⁶ fixed beforehand, so the criterion failed on its tail clause. A colour flip moves freely; in a chain of strict pairs the medium itself melts and a triplet splits into two walls within four counts. A W-, Z- or gluon-like name for any of them rests on a supplied premise that the medium is the observers’ vacuum, while the vacuum of the specification is the vacancy.',
        note('Relative to a uniform medium of uppers, a single lower carries the charge and weak isospin of a W⁻, and an upper among lowers those of a W⁺. A different colour in a one-colour medium carries a colour–anticolour pair, and a triplet in place of one singlet in a chain of strict pairs those of the weak triplet. On fresh copies these media evolve under the registered exchange with the supplied brickwork order: on a path of 241 homes, a tree of 1,534 homes, chains of 6 to 10 strict pairs, and supplied rings of 16 to 128 homes, which lie outside the law’s tree domain.') +
        note('With the price omitted a flip on the 241-home path moves on the layered band, with a spread speed of 0.5412 and a front speed of 0.717 links per count, and on the supplied rings the band is gapless and quadratic at zero momentum. With the registered price a charged weak flip, ±e relative to its medium, stays bounded on the 241-home path in the V, T₀, T₁ and T₋₁ preparations over 480 to 960 counts: in the T preparations its spread oscillates with period 2π/|σ_F|, set by the price, and in the V preparation its rms stays at or below 10.22 links, against 59.5 at count 110 with the price off. The criterion fixed beforehand for the V preparation, an rms of at most 18.85 links and a weight below 10⁻⁶ beyond 25 links at every count, held on the rms and failed on the tail: the weight beyond 25 links reaches 3.5 × 10⁻⁵ at count 39, and beyond 30 links it stays at or below 2.3 × 10⁻⁸. The size of the bound scales as 1/|σ_F| and depends on the supplied link preparation.') +
        note('A colour flip carries charge 0 relative to its medium, so its steps change no link reading, and it moves on the free layered band, the only flip here that does with the price on. In a chain of strict pairs under the law the medium itself melts, and a triplet in place of one singlet splits into two walls within 4 counts, on chains of 6, 8 and 10 pairs over 120 counts.') +
        note('In the two archived windows uniform media hold at most 9 homes and chains of strict pairs at most 4 pairs, smaller than every prepared medium. The W-, Z- and gluon-like names rest on the supplied premise that the observers’ effective vacuum is the medium; no W-, Z- or gluon-like excitation of the vacancy is read here. No point.') +
        familyLinks('medium_waves', link('#v4-weak-range', 'Weak range'), link('#v4-boson-census', 'Boson census')),
        'Tests 1 · prepared follow-ups on fresh copies under the registered exchange, read by all homes on one count, supplied rings, and archived sizes of media · 2a only as a description under the supplied medium premise · no 2b'),
      detail('boson-decays', 'W⁺, W⁻, Z and Higgs · Do the boson contents decay, and into what?',
        'Every content breaks up within a few counts, with no resonance window, into products that differ from independent break-up. The products read the preparation: the compact five-member block splits two and three between the receivers in 0.996–0.998 of arrivals, so W⁻ gives the dū-like partition in 0.9993 of its arrivals with one weak label at each receiver, and that ratio reads the split, not a count of channels.',
        note('On fresh copies, release each content as five adjacent members in the vacancy vacuum, midway along a path of 21 or 25 homes: three colours in the colour singlet with two lowers (W⁻), two uppers (W⁺), or an upper and a lower in the triplet (Z) or the singlet (h) state. Run the registered update and read the charge that enters a receiver at each end. A resonance would keep its launch state and decay exponentially with a line width Γ and Γτ = 1, and independent members would arrive as the template of single walkers. Supplied controls, a rigid carrier, a level in a continuum and planted products, show that each reader sees what it tests.') +
        note('The return probability falls to 6.8 × 10⁻⁴ to 1.5 × 10⁻³ by count 4, no exponential window exists, and all five members sit together, in any order, with probability about 0.001 by count 10. Arrivals as two contiguous fragments stay below the independent template, and the products differ from independent break-up by a total variation of 0.26. In the declared code no registered process on the release domain changes the label of a single, so no single decays there; the archive’s equal initial and settled charges hold by construction of the producer and check storage, not the stability of singles.') +
        note('Among arrivals with one weak label at each receiver, W⁻ gives the dū-like partition in 0.9993 and the e⁻ν̄-like one in 0.0007, and Z and h give dd̄ and uū near one half each. Single occupancy and exchange-only motion divide the compact block near its middle, two and three, in 0.996–0.998 of arrivals, against 0.743 for independent members, and every lepton-like channel needs a one–four split, so this split, not the 3 : 1 of channel counting, sets the ratio. Under the other supplied priority order, odd links first, the lepton-like share rises 4 to 5 times, and it grows with the count.') +
        note('At level 2a the joint charge readings of the two receivers, (−2, −1) or (−1, −2) in thirds of e, occur only for dū-like arrivals of W⁻. Counts are matched counts of the update, not a lifetime on an observer’s clock. A resonance whose state does not overlap these preparations is not excluded; a search for localized eigenvectors of the update period would decide it on the path of 25 homes. No point.') +
        familyLinks('boson_decays', link('#v4-boson-census', 'Boson census'), link('#v4-medium-waves', 'Medium waves')),
        'Tests 1 · prepared follow-ups on fresh copies, read by all homes of the path, with supplied controls; declared code for singles · 2a · the two receivers’ joint charge readings · no 2b'),
      detail(
        'delayed-field',
        'Can a distant source be silent at the first comparison?',
        'The second field comparison predicts a delayed signal in 77 cases and cancellation in 24 more.',
        note(
          'The receiver and every edge on both adjoining faces start quiet. Ten complete enrolled faces fix the second comparison. On matched copies the first response is zero. At the second comparison, 77 pairs read opposite changes of magnitude e/81. Another 24 show cancellation despite a nonzero source. All 90 strict zero controls remain silent.',
        ) +
          note(
            'Reversing the input reverses the signal. A gradient or parked field gives zero. A single signed circulation per face reproduces every result. This longer run establishes neither two polarizations nor quantization and earns no extra point.',
          ) +
          band([
            pairLink(delayed.signal.source, 'Read the source'),
            pairLink(delayed.signal.receiver, 'Delayed receiver'),
            pairLink(delayed.cancel.source, 'Source with cancellation'),
            pairLink(delayed.cancel.receiver, 'Silent receiver'),
          ]) +
          studyLinks('a-delayed-field-reading', 'delayed'),
        'Tests 2a · receiver pairs after two field steps on matched copies of 191 archived quiet centres, radius 13,952 · no 2b',
      ),
      detail(
        'remote-field',
        'Can another pair detect the measured circulation?',
        'One field step predicts opposite electric readings at two separate receivers.',
        note(
          'The first source pair, ' + sourceEdge.offsets.join(' and ') + ', recorded a strict transfer. The two complete contours at the quiet receiver pair ' + remote.offsets.join(' and ') +
            ' have signed sums 0 and +e. Those changes are archived. The next reading is a calculation on a matched copy.',
        ) +
          note(
            'Keep the matter fixed and match the initial magnetic readings. After one inherited field step, the receivers read differences of +e/9 and −e/9. Reversing the input reverses the signs. Holding the field still or withholding the input gives zero.',
          ) +
          note(
            'Both calculations agree on 818 signal comparisons and 844 strict zero controls across two windows. One point comes from the measured source, one from the controlled field response. A classical field passes too. Polarization and quantized delivery remain open.',
          ) +
          band([
            pairLink(sourceEdge, 'Read the source'),
            pairLink(remote, 'Read the quiet receiver'),
            pairLink(high.field.first.signal.faces[0][0], 'Opposite sign'),
            pairLink(low.field.first.strict_zero.faces[0][0], 'Zero control'),
          ]) +
          band([link('#v4-delayed-field', 'Check the second comparison')]) +
          recordLinks('a-remote-electric-reading'),
        'Tests 2a · quiet receiver pairs after one field step on matched copies of archived strict sources, radius 13,952 · no 2b',
      ),
      detail('price-test','Does the interaction strength vary with frequency?',
        'The motion varies at a fixed electric coefficient.',
        note('On four prepared holders the direct signal varies nearly 39-fold. Combining charge and exchange-sign readings on matched copies gives 1/108 in all nine tests. This calibration identifies no mediator.')+
        note('A further test on ten prepared holders at radius 7,904 cycles through three possible charges at the end. Changing the sign of the end exchange leaves all six tour probabilities unchanged. A coherent comparison with a reference schedule detects the sign. This tests how the charge moves and leaves the identity of any carrier open.')+
        note('On twelve Level 4 holders two lowers launched at three supplied pitches return the electric coefficient 1/108 on the next free visit, read by a supplied receiver keyed to the local squared cut. Raising only that link’s coefficient by 25% returns 1.25/108. A control receiver keyed to position suggests a coefficient between −.020326 and −.018219 that changes with the launch.')+
        note('On a booked mobile array of supplied sites, calculated follow-ups launch one lower, and a reciprocal pulse pair returns the coefficient 1/108 within 7 × 10⁻⁸ in 18 frequency comparisons. One trained ratio predicts two held ratios at an unseen plate setting, 4.93848719 and 24.84605164, within 6 × 10⁻⁵, and a changed price gives 5.25834 and 28.2442. Pooling six receivers cancels the first response. The electric price stays a declared term.')+
        note('On a prepared Level 4 source one lower crosses a contact, so that a gap moves on one arm and an extra lower on the other. Both arms move for five sweeps, the contact acts for four counts, and both move for five sweeps again. Observer 1950 then reads a joint signal that separate motions of the two arms cannot give, and two short local trials predict its phase and size with the coefficient 1/108. In the same source the transfer between two probes next to the contact runs from 0 to 1 with the supplied frequency on all four electric preparations, although their lowest gaps differ almost ninefold. Routing, phases and the comparison of the other holders’ records are supplied.')+
        note('Two further calculations on that source follow the return of two transfers that share the cut at the contact. After one, two and three sweeps of the left arm observer 1950 reads three charged lines on each of the four electric preparations, the lowest at .02853 to .14633 radians per sweep once a common price is subtracted. The lines stay the same with one or two return ports. The resonance found by eliminating the other placements moves with the detector, from .48 to .62 radians with one port to 1.13 to 1.15 with two, so a resonance in such a return is no line of the charge by itself. Over their separate motions the two transfers gain an extra phase that depends on the analysis frequency, 1.348 radians at π/4 and .285 at π/2 per sweep on one preparation, at the fixed coefficient 1/108 and with no onset at the lowest gap.')+
        band([link('journal.html#can-observers-read-the-exchange-sign','Compare the three charges')])+
        band([source('openwave/threshold_readout/inverse.md','Price and transfer controls ↗'), pinned('openwave/row_23/rank_work.md', 'Coefficient between two moving charges ↗', dec15), pinned('openwave/row_23/interband.md', 'Frequency against strength ↗', dec15), pinned('openwave/row_23/join_vertex.md', 'Joint signal of two moving arms ↗', dec15), pinned('openwave/row_23/transfer_vertex.md', 'Transfer between two probes ↗', dec15), pinned('openwave/row_23/join_memory.md', 'Phase of two transfers ↗', dec15), pinned('openwave/row_23/join_lines.md', 'Lines against resonances ↗', dec15)]),
        'Tests 2a · endpoint charge and supplied sign readers on prepared copies, four Level 1 holders, ten radius 7,904 holders, twelve and sixteen Level 4 holders and a supplied mobile array · no 2b'),
      detail(
        'field',
        'Can a distant receiver sense charge motion?',
        'A stopped release can feed a second field measurement.',
        note(
          'On a separate Level 1 experiment, stop the v4 release on 11–10–13 and use its electric report as input to one field step. On the link from 0 to 3 the three changes are −2/29, 0 and +2/29, depending on the final location of the charge. Neighbour 3 reads the opposite sign. Holding the field fixed makes all three zero.',
        ) +
          note(
            'An error below 1/29 in the difference resolves the three readings. The handoff and clock alignment are supplied. A classical field also passes this detector.',
          ) +
          band([source('research/observer_clock/RECEIVER.md', 'Independent receiver and controls ↗')]),
        'Tests 2a · observer 0 and neighbour 3 read one field step after a supplied handoff, complete Level 1 sphere · no 2b',
      ),
      detail(
        'current',
        'Do opposite signs mean two charged particles?',
        'Both receipts can describe the same transfer.',
        note(
          'In the radius 13,952 archive A records +3 thirds and B records −3 thirds on one booked comparison. A negative unit moves to B. No independent resonance or weak reaction has been identified.',
        ) +
          example('charged') +
          band([source('openwave/slice202/census.md', 'Source and booking checks ↗')]),
        'Tests 1 and 2a · A and B on one archived booked comparison, radius 13,952 · no 2b',
      ),
      detail(
        'ports',
        'What do the twelve port readings establish?',
        'They separate local responses on a prepared signal.',
        note(
          'A prepared five-level signal undergoes two free comparisons and a booked detector test. Raw and corrected probe settings jointly distinguish twelve independent directions. Leaving an extra copy of the input label reduces this to six with the same filter.',
        ) +
          note(
            'The result tests access to colour and weak responses. Identifying a travelling gluon, a gapped neutral mediator or a scalar resonance would require separate measurements.',
          ) +
          band([source('GAUGE.md', 'Port measurements and calibration ↗')]),
        'Tests 1 and 2a · declared code and port probes on one prepared cell, booked receiver, supplied reference and drive · no archive, no 2b',
      ),
    ],
  };
}

// The first sentence leads to the table; the rest of the introduction folds, as on the v3 family pages.
function introduction(family) {
  const text = intro[family], cut = text.indexOf('. ') + 1;
  if (!cut) return '<p class="candidate-intro">' + text + '</p>';
  return '<p class="candidate-intro">' + text.slice(0, cut) + '</p>' +
    '<details class="candidate-intro intro-more"><summary>More about ' + family.toLowerCase() + '</summary><p>' + text.slice(cut + 1) + '</p></details>';
}

function head(title, family) {
  return (
    '<div class="ledger-title"><div><p class="technical">' + scope + '</p><h1>' + title + '</h1></div></div>' +
    (family ? introduction(family) : '') +
    '<p class="candidate-intro">' +
    link('reciprocal-seam-particle-catalogue.html', 'Detailed excitation catalogue') + ' · ' +
    link(archive + '#v4-files', 'Run receipt') + ' · ' +
    link('standard-model.html', 'All particle groups') + ' · ' +
    link('particle-guide.html', 'Particle guide') +
    '</p>' +
    stats() +
    '<p class="candidate-status" id="source-state" role="status">Verifying the 39 source records…</p>'
  );
}

function footer() {
  return (
    '<footer class="candidate-footer">' +
    link('journal.html', 'Experimental journal') +
    '<a data-v4-register download="v4-particles-r13952.json">Download the candidate register</a>' +
    '<a href="../LSS/data/reciprocal_seam_v4/long_13952.json" download>Download the 39 source records</a>' +
    link(archive + '#v4-files', 'Run and checksums ↗') +
    link('https://home.cern/science/physics/standard-model', 'Standard Model scope · CERN') +
    '</footer>'
  );
}

// One family page: the group rows of that family, then its collapsed experiments.
export function familyLayout(family) {
  // Highest standing first, as the Standard Model table and the v3 family pages order them.
  const rows = groups
    .filter((g) => g.family === family)
    .sort((a, b) => scoreFor(a.id).rank - scoreFor(b.id).rank)
    .map((g) => {
      const {score, rank, passed} = scoreFor(g.id);
      return (
        '<tr id="' + g.id + '" data-family="' + family.toLowerCase() + '" data-targets="' + g.particles.length + '" data-aliases="' +
        g.particles.map((p) => p.id + ' ' + p.name).join(' ') + '">' +
        '<th scope="row"><a href="particle-guide.html#' + g.id + '">' + g.name + '</a><small>' +
        g.particles.map((p) => p.symbol).join(' · ') + '</small><small class="lead-score">Rank ' + rank + ' · ' + score + '/5</small></th>' +
        '<td><span class="candidate-standing">' + (score ? 'Lead · ' + passed.join(', ').toLowerCase() : 'Identity open') +
        '</span><strong>' + g.reading + '</strong> ' + g.gap +
        '<div class="candidate-evidence">' + link('#v4-' + g.experiment, 'Experiment below') + link('particle-guide.html#' + g.id, 'Group guide') + '</div></td>' +
        '<td><p>' + g.question + '</p><details class="candidate-comparison"><summary>Controls and alternatives</summary><p>' + g.alternative + '</p></details></td>' +
        '</tr>'
      );
    })
    .join('\n');
  const lower = family.toLowerCase();
  return (
    head(family + ' · particle evidence', family) +
    '<div class="candidate-controls">' + link('standard-model.html', 'All particle candidates') +
    '<label class="search"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="10.5" cy="10.5" r="6.75"/><path d="m16 16 5 5"/></svg>' +
    '<input type="search" id="candidate-search" aria-label="Search particles and readings" placeholder="Search particles and readings" autocomplete="off" spellcheck="false"></label></div>' +
    '<p class="candidate-status" id="candidate-count" role="status"></p>' +
    '<div class="candidate-table" id="candidate-results"><table aria-label="' + family.slice(0, -1) + ' leads and what would distinguish each species">' +
    '<thead><tr><th scope="col">Particle targets</th><th scope="col">Lead and its reading</th><th scope="col">What would distinguish the species</th></tr></thead><tbody>\n' +
    rows + '\n</tbody></table></div>' +
    '<p class="candidate-empty" id="candidate-empty" hidden>No matches. Try a particle name or a measured property.</p>' +
    '<section class="identity-audit" id="' + lower.slice(0, -1) + '-experiments"><h2>More ' + lower.slice(0, -1) + ' experiments</h2>' +
    '<p>Each line states the question. Open it for the short answer, the preparation, the numbers and the links.</p>' +
    experiments()[family].join('\n') +
    '</section>' +
    footer()
  );
}

const meter = (score) =>
  '<span class="meter" aria-hidden="true">' + Array.from({length: 5}, (_, i) => '<i' + (i < score ? ' class="on"' : '') + '></i>').join('') + '</span>';

function rubric() {
  const subset = groups.filter((g) => scoreFor(g.id).score > 0);
  const rows = [['All designs', ''], ['Archive only', 'archive'], ...designs.map((d) => ['Without ' + d.name.toLowerCase(), d.name])];
  return (
    '<div class="table-scroll"><table class="v4-sensitivity"><thead><tr><th>Score · rank</th>' + subset.map((g) => '<th>' + g.name + '</th>').join('') + '<th>Others</th></tr></thead><tbody>' +
    rows
      .map(([name, omit]) => {
        const r = standings(omit);
        return '<tr><th>' + name + '</th>' +
          [...subset, groups.find((g) => !scoreFor(g.id).score)].map((g) => {
            const row = r.find((x) => x.id === g.id);
            return '<td>' + row.score + '/5 · ' + row.rank + '</td>';
          }).join('') + '</tr>';
      })
      .join('') +
    '</tbody></table></div>'
  );
}

// The Standard Model table in the markup of docs/standard-model.html.
export function mapLayout() {
  const entries = groups
    .flatMap((g) => g.particles.map((p) => ({g, p, score: scoreFor(g.id).score})))
    .sort((a, b) => b.score - a.score);
  const count = (family) => entries.filter((e) => !family || e.g.family === family).length;
  const body = entries
    .map(({g, p, score}, i) => {
      const family = g.family.slice(0, -1);
      const first = entries.findIndex((e) => e.g === g) === i && g.id !== p.id;
      return (
        '<tbody class="map-entry" id="' + p.id + '" data-family="' + g.family + '" data-group="' + g.id + '" data-vibe="' + score + '" data-name="' + p.name +
        '" data-terms="' + (g.name + ' ' + g.reading + ' ' + g.gap).replaceAll('"', '&quot;').replace(/<[^>]+>/g, '') + '">\n' +
        '<tr class="overview"' + (first ? ' id="' + g.id + '"' : '') + '>\n' +
        '  <th scope="row"><a href="particle-guide.html#' + g.id + '" class="open-entry"><span class="symbol" aria-hidden="true">' + p.symbol + '</span><span>' + p.name +
        '<small>' + family + (p.generation ? ' · Gen ' + p.generation : '') + '</small></span></a></th>\n' +
        '  <td class="map-reading">' + g.reading + '</td>\n' +
        '  <td class="vibe" title="' + (scoreFor(g.id).passed.join(' · ') || 'No question answered yet') + '">' + meter(score) + '<b>' + score + '/5</b></td>\n' +
        '  <td class="guide-link"><a href="particle-guide.html#' + g.id + '" aria-label="' + p.name + ' guide">Guide →</a></td>\n' +
        '</tr>\n</tbody>'
      );
    })
    .join('\n');
  return (
    '<section class="map-header" aria-labelledby="map-title"><div><p class="technical">' + scope + '</p>' +
    '<h1 id="map-title">Standard Model candidates</h1>' +
    '<p>' + entries.length + ' particle names, ' + groups.length + ' groups of readings. Each group scores the questions its records answer. <strong>No individual species is confirmed.</strong></p></div>' +
    '<a class="export-map" data-v4-register download="v4-particles-r13952.json">Download JSON <span aria-hidden="true">↓</span></a></section>' +
    '<details class="map-key" id="score-guide"><summary><strong>Evidence score</strong> <span>Questions answered out of 5</span> <span class="key-link">How to read this table</span></summary><div class="key-body">' +
    '<p>Each group earns one point for each question its records answer:</p><ol>' + tests.map((t) => '<li>' + t + '</li>').join('') + '</ol>' +
    '<p>One design can earn at most one point, and repeating the same test adds none. Ties share a rank. A score counts answered questions. It gives no probability, and even a 5 would still need a species test.</p>' +
    '<p>The points of one group are not independent readings: the source reading is the declared charge of the letter that the sampler drew, the receiver reading is that charge moved by a booked exchange of the run’s schedule, and the probe and the field step are calculated on copies. The lower, the upper and the three colours are the five letters of one declared code, which the class census reads as one five-dimensional multiplet (charged lepton, neutrino, anti-down). Every settled single is therefore a source for one of these three groups by declaration, and the choice between this multiplet and its conjugate is a naming convention.</p>' +
    '<p>A regional sum earns the source point of positive leptons, up, down and anti-up when the settled charges of neighbouring homes add to the charge of the group. These sums occur at the rate of independent draws, so the point marks a site for a follow-up and no carrier. The W and Z contents occur at the rate of independent labels with the strict pairs kept and earn no source point, because their census fixed beforehand that a count of sites needs a recorded isospin-one signature.</p>' +
    '<p>The 17 conventional names expand to 30 entries when we list the twelve antimatter partners and both W signs. Names in one group share its evidence. The points use only the Level 202 run of v4 at radius 13,952 and its selected records. The cells of the W and Z rows and the junction sign also report follow-ups on supplied paths and on a Level 4 sphere, as each says, and family entries report follow-ups at radius 7,904, on small complete spheres and on supplied paths and rings; these earn no point. The archive supplies the primary readings and the booked exchanges. The field step and occupancy probe give controlled responses on matched copies. Archive only excludes both. A silent electric booking earns no receiver point.</p>' +
    '<p>Dropping one design shows how much each score depends on it:</p>' + rubric() +
    '<p>' + link('catalogue.html#species', 'Evidence checklist in the catalogue') + ' · ' +
    link('https://home.cern/science/physics/standard-model/', 'CERN overview ↗') + ' · ' +
    link(methods + '#what-earns-a-point', 'How the checklist is scored ↗') + ' · ' +
    link('https://github.com/muellerberndt/large-defect-collider/blob/main/science/electric_catalogue/RANKING.md#score-the-evidence-on-a-named-preparation', 'The five questions ↗') + '</p>' +
    '</div></details>' +
    '<div class="map-tools" hidden><div role="group" aria-label="Particle family" id="map-filters">' +
    '<button type="button" aria-pressed="true">All <span>' + count() + '</span></button>' +
    families.map((f) => '<button type="button" aria-pressed="false">' + f + ' <span>' + count(f) + '</span></button>').join('') +
    '</div><div class="map-inputs"><label class="search"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg>' +
    '<input type="search" aria-label="Find a particle or reading" id="map-search" placeholder="Particle or reading"></label>' +
    '<select id="map-sort" aria-label="Order particles"><option value="best">Best match</option><option value="family">By family</option><option value="name">Name A–Z</option></select></div></div>' +
    '<div class="map-status"><span id="map-count" role="status">' + entries.length + ' entries</span><span>Choose a particle to read its group guide</span></div>' +
    '<section id="candidate-results" aria-labelledby="map-title"><table id="guess-table">' +
    '<caption class="visually-hidden" id="lead-ranking">Candidates for individual Standard Model particles in Reciprocal Seam v4</caption>' +
    '<thead><tr><th scope="col">Particle</th><th scope="col">Reading · archived record or calculated copy</th><th scope="col">Evidence</th><th scope="col">Details</th></tr></thead>\n' +
    body + '\n</table><p id="map-empty" hidden>No matching entries. <button type="button">Show all particles</button></p></section>' +
    '<nav class="map-more" aria-label="More measurements">' +
    families.map((f) => link(familyPage(f), f.slice(0, -1) + ' experiments')).join('') +
    link('reciprocal-seam-particle-catalogue.html', 'Detailed excitation catalogue') + '</nav>' +
    '<details class="map-key" id="run-details"><summary><strong>Run details</strong> <span>Level 202 · radius 13,952 · shot 0</span></summary><div class="key-body">' +
    '<p>Release 20261203-electric-seams-v1 · seed 2026120202 · sharp electric shot 0. The run holds the neighbourhood of observer 0 out to 13,952 links: 296,040,529 of the 20·4²⁰² owners of the Level 202 sphere, a share of about 3.6 × 10⁻¹¹⁵, with the exterior left out. The primary repair is shared with v3. Predictions after release use the v4 exchange on separate copies and repeat the archived order of the open contacts, which the specification names a schedule assumption.</p>' +
    '<p>' + link('../LSS/data/reciprocal_seam_v4/long_13952.json', '39 source records ↓') + ' · ' + link(archive + '#v4-files', 'Run and checksums ↗') + ' · ' +
    source('openwave/slice202/long_13952.md', 'Methods and controls ↗') + '</p></div></details>'
  );
}

// The particle guide in the markup of docs/particle-guide.html.
export function guideLayout() {
  const order = ['photon', 'charged-leptons', 'charged-antileptons', 'neutrinos', 'up-type', 'down-type', 'anti-up-type', 'anti-down-type', 'gluon', 'w-plus', 'w-minus', 'z-boson', 'higgs'];
  const ordered = [...groups].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const articles = ordered
    .map((g) => {
      const {score, passed} = scoreFor(g.id);
      const about = background.groups[g.id] ?? {};
      return (
        '<article id="' + g.id + '" class="group-guide" data-members="' + g.particles.map((p) => p.id).join(' ') + '">\n' +
        '<header><p class="technical">Level 202 · radius 13,952 &nbsp; / &nbsp; Evidence ' + score + '/5</p>\n' +
        '<h2 tabindex="-1">' + g.name + '</h2><p class="roster">' + g.particles.map((p) => p.symbol).join(' ') + '</p></header>\n' +
        (about.special ? '<h3>What makes this special?</h3><p>' + about.special + '</p>\n' : '') +
        (about.role ? '<h3>What does it represent?</h3><p>' + about.role + '</p>\n' : '') +
        '<section class="finding"><h3>What do the records and calculations show?</h3><p class="scope">Tests ' + g.tests + '</p><p>' + g.reading + ' ' + g.gap + '</p>' +
        '<details><summary>Experiment and other explanations</summary><p><strong>' + g.question + '</strong></p><p>' + g.alternative + '</p></details></section>\n' +
        (g.id === 'photon' ? '<h3>Which marks of light does it show?</h3>\n' + marksTable() + '\n' : '') +
        '<h3>Which questions are answered, and by what?</h3>\n' +
        '<dl class="targets">' + tests.map((t) => '<div><dt>' + t + '</dt><dd>' + answeredBy(g, t) + '</dd></div>').join('') + '</dl>\n' +
        '<nav class="sources" aria-label="' + g.name + ' evidence">' + link(familyPage(g.family) + '#v4-' + g.experiment, 'Experiment') +
        link('standard-model.html#' + g.particles[0].id, 'Candidate table') + link('catalogue.html#species', 'Catalogue') +
        link('https://home.cern/science/physics/standard-model/', 'Standard Model ↗') + '</nav>\n' +
        '</article>'
      );
    })
    .join('\n');
  return (
    '<div class="guide-layout"><aside>' + link('standard-model.html', '← Candidate table').replace('<a ', '<a class="back-map" ') +
    '<h1>Particle guide</h1><p>In Observer Patch Holography (OPH), observers compare local records. A particle name is a guess about what explains those records. Start with a reading, then see what else could explain it and which measurement would tell the difference.</p>' +
    '<details class="guide-basics"><summary>How the simulation works</summary>' +
    '<p><strong>Who observes?</strong> Each cell has a local observer. Neighbours compare what they recorded at a shared boundary and apply a rule to resolve disagreements. An observer can use its own sequence of records as a clock.</p>' +
    '<p><strong>What is new in v4?</strong> The primary repair is the same as in v3. v4 adds a registered release on a small tree of enrolled bridges: after release, the existing exchange of two neighbours contributes to each later comparison. The prepared releases apply it on fresh copies, for example between a formed pair and a third observer.</p>' +
    '<p><strong>What did we supply?</strong> An archive contains records from a run. A replay repeats a comparison on a copy. In a prepared experiment we can add a source, route or detector. It tells us what that setup can do. Seeing the same event arise on its own takes another test.</p>' +
    '<p><strong>What do the numbers mean?</strong> Level 202 specifies how finely the simulated sphere is divided. A radius counts links from the central observer. The run holds the neighbourhood of that observer out to 13,952 links, about 3.6 × 10⁻¹¹⁵ of the sphere, and leaves the exterior out. The evidence score counts the questions a group’s records answer.</p>' +
    '<p><strong>Which questions can be tested now?</strong> Charges, transfers, decay controls, exchange signs and gaps need only the contacts, the charge records and an observer’s own count, and they are being read. A sign after a full turn, a polarization, a dispersion shared by charged and neutral motion and a lifetime in proper time need a calibrated direction, length or clock, which the observers’ records do not yet supply. ' + link('particles-leptons.html#v4-geometry-gate', 'Which calibrations are missing') + '</p></details>' +
    '<details class="guide-basics"><summary>Particle terms in plain language</summary>' +
    '<p><strong>Charge.</strong> The symbol e is the size of an electron’s charge. An electron reads −e. Two contributions of +e/3 add to +2e/3.</p>' +
    '<p><strong>Spin.</strong> A quantum property revealed by how a signal responds to rotations. The direction of a switch inside the simulation cannot tell us this by itself.</p>' +
    '<p><strong>Weak pair.</strong> Two choices the model lets us switch between. The upper choice is electrically neutral and the lower one has charge −e.</p>' +
    '<p><strong>Flavour.</strong> A name for which relative in a particle family took part in a reaction. Different flavours can carry exactly the same charge.</p>' +
    '<p><strong>Resonance.</strong> A peak in how often a particular reaction happens as observers vary the available energy. Its position and the outgoing particles help identify what produced it.</p></details>' +
    '<details id="chapters" open><summary>Choose a group</summary><nav aria-label="Particle groups">\n' +
    ordered.map((g) => '<a href="#' + g.id + '">' + g.name + '</a>').join('\n') +
    '\n</nav></details></aside><div class="guide-body">\n' + articles + '\n' +
    link('standard-model.html', '← All ' + groups.reduce((n, g) => n + g.particles.length, 0) + ' candidates') + '</div></div>'
  );
}

// The 39 prepared sources, one collapsed entry each. v4-particles.js fills the entries.
// The detailed excitation catalogue in the layout of its v3 counterpart: the path, the
// slice, the footprint classes, the measured groups and the downloads, then the 39
// selected sources. Every count is read from census.json and directory.json.
export function sourcesLayout() {
  const f = cut.footprints;
  const cell = (text, cls = '') => '<td' + (cls ? ' class="' + cls + '"' : '') + '>' + text + '</td>';
  const read = (key) => link('catalogue.html#lookup/' + key, 'Read the first');
  const reader = (key) => key.includes('_to_') ? 'Issuer and receiver' : 'Two neighbours';
  const order = Object.keys(directory.groups).sort((a, b) => Number(reader(a) !== 'Two neighbours') - Number(reader(b) !== 'Two neighbours'));
  const files = ['census.json', 'directory.json', 'eligible.json', 'long_13952.json', 'regions.json', 'bosons.json', 'weak.json', 'weak-sums.json'];
  return (
    '<nav class="catalogue-path" aria-label="Related views">' + link('./', 'Large Defect Collider') + link('catalogue.html', 'Excitation catalogue') +
    link('standard-model.html', 'Standard Model candidates') + '</nav>' +
    '<h1>Detailed excitation catalogue</h1>' +
    '<p class="catalogue-intro"><label>Level 202 slice <select aria-label="Level 202 slice"><option>Radius 13,952</option></select></label> · ' +
    link(archive + '#v4-files', 'Run receipt') + '</p>' +
    '<p class="catalogue-intro">The archived Level 202 run of radius 13,952 supplies every archived record in this catalogue. The probe and the release in each entry are calculated on fresh copies. A footprint joins strict repairs that share a native face, and it is complete when all its faces lie among reporting homes. ' +
    'Each class reads its first footprint from the public archive, where both partners’ electric readings and the copy kept at a booked receiver can be compared.</p>' +
    '<p class="catalogue-intro">A primary reading is the change of the declared charge at each end of a contact, in units of e/3. The catalogue lists the initial and settled charges, the booked outward change and its inverse, which the booked rule sets equal to the start. ' +
    link('catalogue.html#primary', 'Weigh the readings in bits') + '.</p>' +
    '<details class="definition" id="excitation-classes"><summary>All ' + directory.classes.length + ' footprint classes</summary>' +
    '<div class="table-scroll"><table class="ledger" aria-label="Footprint classes"><thead><tr><th>Class</th><th>Shape</th><th>Class key in directory.json</th><th class="number">Seams each</th>' +
    '<th class="number">Footprints</th><th class="number">Nonzero changes</th><th class="number">Third bookings</th><th>Native records</th></tr></thead><tbody>' +
    directory.classes.map((d) => '<tr>' + cell(d.id, 'identity') + cell(names[d.shape] ?? d.shape) + cell('<code>' + d.code + '</code>', 'key') + cell(d.size, 'number') +
      cell(fmt(d.count), 'number') + cell(fmt(d.moving), 'number') + cell(fmt(d.third), 'number') + cell(read('shape/' + d.id)) + '</tr>').join('') +
    '</tbody></table></div></details>' +
    '<details class="definition" id="excitation-readings"><summary>Archived readings of two neighbours and of a booked receiver</summary>' +
    '<div class="table-scroll"><table class="ledger" aria-label="Archived groups of readings"><thead><tr><th>Reader</th><th>Observation</th><th class="number">Count</th><th>Named record</th></tr></thead><tbody>' +
    order.map((key) => '<tr>' + cell(reader(key)) + cell(describe(key)) + cell(fmt(directory.groups[key].count), 'number') + cell(read(key)) + '</tr>').join('') +
    '</tbody></table></div></details>' +
    '<dl class="summary-strip" id="coverage">' +
    [[f.complete_components, 'Complete footprints'], [f.complete_seams, 'Strict repairs in complete footprints'], [f.third, 'Third bookings on complete footprints'], [0, 'Established topological particles']]
      .map(([n, label]) => '<div><dt>' + label + '</dt><dd>' + fmt(n) + '</dd></div>').join('') + '</dl>' +
    '<details class="measure-guide"><summary>Download the catalogue data</summary><ul class="downloads">' +
    files.map((name) => '<li><a href="../LSS/data/reciprocal_seam_v4/' + name + '" download>' + name + '</a> <span class="caption">SHA-256 <code>' + sha('reciprocal_seam_v4/' + name) + '</code></span></li>').join('') +
    '</ul></details>' +
    '<nav class="ledger-nav" aria-label="Catalogue sections"><a href="#excitation-classes">Complete footprints</a><a href="#sources">Selected sources</a>' +
    link('catalogue.html#lookup', 'Read a pair') + link('catalogue.html#formations', 'Compare classes in bits') + '</nav>' +
    '<section id="sources" class="source-catalogue" aria-labelledby="sources-title"><h2 id="sources-title">Selected sources</h2>' +
    '<p class="catalogue-intro">Each entry joins three local records to observer 0’s receipt of their home loads. Here A and H repaired a double beside a vacancy. A also has a quiet contact with B. In shot 0 of the run every home holds one definite letter, and B was vacant before the booked exchange. The 39 entries share six preparations, each calculated at fields 0 and −1 and set by which single A holds, what the A–H repair wrote and which contact came first. These deliberately selected examples cannot estimate particle abundance. ' +
    link('catalogue.html#releases', 'Explore every eligible triple') + '</p>' +
    '<p class="candidate-status" id="source-state" role="status">Verifying the 39 source records…</p>' +
    '<div class="candidate-controls">' + link('standard-model.html', 'All particle candidates') +
    '<label class="search"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="10.5" cy="10.5" r="6.75"/><path d="m16 16 5 5"/></svg>' +
    '<input type="search" id="source-search" aria-label="Find a native offset" placeholder="Native offset" inputmode="numeric" autocomplete="off"></label>' +
    '<label class="source-filter">Booked reading <select id="source-filter"><option value="all">All booked readings</option><option value="3">B receives −e (A reads +3)</option><option value="0">No charge change</option></select></label></div>' +
    '<p class="candidate-status" id="source-count" role="status"></p>' +
    '<div class="identity-audit" id="source-list"></div></section>' +
    footer()
  );
}
