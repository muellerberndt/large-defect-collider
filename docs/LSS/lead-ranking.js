import {hashHex} from './discovery-source.js';
import {pageLink, webPage} from './excitation-catalogue.js';
import {element} from './player-shell.js';

const largest = 'level202-r7904';
const count = new Intl.NumberFormat('en-US');
const asset = name => new URL('data/excitations/' + name, import.meta.url);
const methods = 'https://github.com/muellerberndt/large-defect-collider/blob/69695400454849f5990d9a4f3c644534399b1888/science/electric_catalogue/RANKING.md';

async function checked(url, digest) {
  const response = await fetch(url);
  if (!response.ok) throw Error('Could not load the evidence receipt (HTTP ' + response.status + ').');
  const bytes = await response.arrayBuffer();
  if (await hashHex(bytes) !== digest) throw Error('Evidence receipt differs from the published checksum.');
  return JSON.parse(new TextDecoder().decode(bytes));
}

function nativePairReadings(result) {
  const sources = element('section');
  sources.id = 'native-pair-colour';
  sources.append(element('h3', 'Colour readings on pairs selected by the native run'));
  const strict = result.strict_pair_colour;
  const birth = strict.totals.native_all_birth_terms;
  const born = element('p');
  born.append(element('strong', 'Pairs with a shared birth. '),
    'Both halves could be traced in all ' + strict.entered_bookings + ' booked strict formations in the window. ' +
    'On matched replays the two observers read weak levels in ' + count.format(birth.both_weak) + ' of ' +
    count.format(birth.offered) + ' trials. No trial admitted two colour readings, so this source has no measured colour parity. ' +
    'Prepared antisymmetric and symmetric pairs were distinguishable on the same routes.');
  const retained = result.retained_pair_colour;
  const independent = retained.readings_after_exchange.independent;
  const encounter = element('p');
  encounter.append(element('strong', 'Two retained colour stocks. '),
    'In ' + retained.archived_two_colour_encounters + ' native bookings both incoming stocks already carried +e/3. ' +
    'Fresh copies of the first booking gave two colour readings in ' + count.format(independent.admitted) + ' trials, with ' +
    count.format(independent.equal_clicks) + ' matching outcomes. This agrees with one-third antisymmetric and two-thirds symmetric weight for two independently supplied colours.');
  const custody = result.winding_colour_custody;
  const winding = element('p');
  winding.append(element('strong', 'Colour alongside a fractional winding. '),
    'Of the ' + custody.total_events + ' neutral homes that received +e/3, ' + custody.events_with_stationary_colour +
    ' had an enrolled neighbour holding a stationary +e/3 stock. The same transfer could be compared with ' +
    custody.custody_triples + ' such neighbours across the window. ');
  const joint = result.winding_colour_readout;
  const forward = joint.stages.forward;
  winding.append('At the first eligible site, the stock crossed from row ' + joint.observers.donor +
    ' to row ' + joint.observers.home + ', beside the stationary stock at row ' + joint.observers.stationary +
    '. On ' + count.format(forward.colour_admitted) + ' matched copies the same observers recorded a +1/3-turn perimeter change and two colour outcomes. ' +
    'The outcomes matched ' + count.format(forward.equal_clicks) +
    ' times, consistent with independent colours. With the exchange withheld, the destination stayed neutral.');
  const frame = element('details', null, 'candidate-comparison');
  frame.append(element('summary', 'How the two colour readers were aligned'),
    element('p', 'The replicas used a common calibrated colour basis. Applying the recorded port rotation to only one reader changed the antisymmetric control’s expected coincidence rate from 0 to 45.2%. The independent-colour rate stayed at one third. Rotating both readers together restored the controls.'));
  sources.append(born, encounter, winding, frame);
  return sources;
}

function colourStringTests(result) {
  const section = element('section');
  section.id = 'colour-string-tests';
  section.append(element('h3', 'Does the fractional transfer produce a colour string?'));
  const loop = result.string_loop;
  const outer = loop.faces.find(face => face.kind === 'encloses_both');
  const phase = element('p');
  phase.append(element('strong', 'A colour probe walked a closed circuit. '),
    'Observers compared its return with a copy held at the departure port. On the ' + outer.owner_hops.length +
    '-gateway circuit around both ends, applying the rotations from the ' + outer.grant_edges +
    ' archived bookings gave a return amplitude of −1/3. Withholding the fractional transfer gave the same −1/3. ' +
    'Changing the set of exposed ports changed this geometric signal in both preparations. The detector could resolve a supplied positive or negative one-third colour turn.');
  const oneEnd = result.string_end_loop;
  const differences = oneEnd.apertures.flatMap(circuit => circuit.samples.flatMap(bank => bank.measured_source_minus_blank_XY));
  const largestDifference = Math.max(...differences.map(Math.abs));
  const crossings = oneEnd.apertures.map(circuit => circuit.fully_readable_electric_inventory.crossings.length);
  const isolated = element('p');
  isolated.append(element('strong', 'Observers surrounded each end separately. '),
    'Three further scheduled transfers separated the original donor’s charge decrease from the receiving stock. Two circuits surrounded only the negative electric change, a third surrounded only the positive change, and a fourth surrounded both. On perimeters with ' +
    crossings.join(', ') + ' fully readable crossings the electric turns were −1/3, −1/3, +1/3 and zero. ' +
    'On all four material circuits, in both directions, the exact colour readings agreed with the matched control that withheld the original transfer. The largest measured difference in either phase coordinate was ' +
    largestDifference.toFixed(4) + ', with a simultaneous 99% uncertainty of ±' +
    oneEnd.simultaneous_99_difference_XY_radius.toFixed(4) + '. The run selected the first gateway. The later separations and probe tours were prepared on copies.');
  const work = result.string_work;
  const contact = work.work_contrasts[0].singlet_minus_octet;
  const relay = result.string_range.cases;
  const material = element('p');
  material.append(element('strong', 'Separating colour preparations. '),
    'Observers compared a prepared colour singlet and octet with identical charges and port occupancies. At contact, their material energy readings differed by ' +
    contact.exact + ' meter unit, measured as ' + contact.observed.toFixed(3) + ' ± ' + contact.simultaneous_99_radius.toFixed(3) +
    ' at simultaneous 99% coverage. At every separation from two through ' + relay.at(-1).contact_distance +
    ' port contacts their exact difference was zero. Returning to contact restored the difference. The meter reads local material energy. Measuring the total work done by a separating apparatus remains open.');
  const field = element('p');
  const distances = [...new Set(result.string_electric.cases.map(test => test.hops))].sort((a, b) => a - b);
  field.append(element('strong', 'How electric routing can imitate tension. '),
    'Across ' + result.string_electric.cases.length + ' destinations, deliberately carrying the same fractional charge along ' +
    distances.join(', ') + ' gateways gave squared electric readings proportional to the number traversed. All three colour labels gave the same readings. ' +
    'Spreading the field while preserving the two endpoint charges reduced that sum. A linear electric reading on a route chosen by the apparatus therefore leaves ordinary electric dressing tied.');
  section.append(phase, isolated, material, field);
  return section;
}

export async function showObserverWinding(run, survey, roster) {
  const digest = roster.runs[run].observer_winding_sha256;
  if (!digest) return;
  const panel = document.querySelector('#quark-winding');
  if (!panel) return;
  const readings = panel.querySelector('[data-winding-readings]');
  panel.hidden = false;
  const url = asset(run + '-observer-winding.json');
  try {
    const result = await checked(url, digest);
    if (result.schema !== 'ldc.observer-winding.v1' || result.run !== run ||
        result.release !== survey.release || result.native_manifest_sha256 !== survey.native_manifest_sha256 ||
        result.catalogue_sha256 !== survey.catalogue_sha256) throw Error('Winding receipt and selected cut disagree.');
    const gates = result.archive_transfers;
    const cuts = result.neutral_reference_cuts;
    const paths = result.replay_paths.summary;
    const colour = result.transported_colour;
    const archive = element('p');
    archive.append(element('strong', 'Original radius-7,904 bookings. '),
      'In a window of ' + gates.window_size + ' rows, the native ballot granted ' + gates.retained_single_bookings +
      ' bookings between retained singles. Of these, ' + gates.fractional + ' gave a fractional electric change. In ' +
      cuts.neutral_paired_with_one_third + ' bookings, a neutral home faced a donor carrying +e/3.');
    const perimeter = element('p');
    perimeter.append(element('strong', 'What the receiving observers agreed on. '),
      cuts.complete_one_home_perimeters + ' of the ' + cuts.neutral_paired_with_one_third +
      ' homes had three fully read gateway crossings. Enlarging the other ' + cuts.completed_by_enlargement +
      ' contours gave fully read circuits of four and nine crossings. The other owners inside each circuit had zero total charge change. ' +
      'The neutral reference, the +1/3-turn perimeter change and the finite Gauss identity give a final home charge of +e/3 in all ' +
      cuts.inferred_neutral_to_plus_one_third + ' cases. On the calibrated single-stock code, only the three colour levels carry +e/3. ' +
      'The receiving stock therefore belongs to that colour subspace. The archive records the reciprocal electric changes and inverse return. The final charge is inferred from those records.');
    const chamber = element('p');
    chamber.append(element('strong', 'Separately balanced chamber. '),
      'On one booked pair, observers measured opposite absolute turns of +1/3 and −1/3. Facing observers certified a connected route at ' +
      paths.fractional_links + '/' + paths.fractional_snapshots + ' readings, including the opening and every later tick through time one. The zero-charge pair gave ' +
      paths.zero_links + '/' + paths.zero_snapshots + '. These counts pool three face apertures and three step sizes on the same pair in each arm. ' +
      'The original gate retained a reciprocal fractional turn throughout. All ' + paths.post_opening_bypasses +
      ' later readings also admit a five-crossing route around that gate.');
    const controls = element('p');
    controls.append(element('strong', 'What remains tied. '),
      'Stationary ordinary electric dressing gave the same endpoint-and-route result in ' +
      paths.stationary_dressing_links + '/' + paths.fractional_snapshots +
      ' readings. The signed winding supports the fractional-charge channels. Identifying quark-specific binding, physical spin or individual flavours requires a further comparison on the same carriers.');
    const coincidence = element('p');
    const arms = colour.readings_after_transport;
    coincidence.append(element('strong', 'Colour comparison at the same gateway. '),
      'Commissioned antisymmetric and symmetric colour pairs transferred the same +e/3 and gave identical readings on all ' +
      colour.exterior_pointer_values_per_colour + ' exterior pointers across ' + colour.field_settings_per_colour +
      ' settings. Comparing material clicks after the constituents separated gave ' + count.format(arms.antisymmetric.equal_clicks) +
      ' coincidences for the antisymmetric pair, ' + count.format(arms.symmetric.equal_clicks) +
      ' for the symmetric pair and ' + count.format(arms.independent.equal_clicks) + ' for independent colours, in ' +
      count.format(colour.protocol.shot_count_per_arm_per_reader) + ' simulated trials per arm.');
    const spectator = element('details', null, 'candidate-comparison');
    spectator.append(element('summary', 'How an enlarged contour can change sign'),
      element('p', 'At home 48006088, a three-owner contour changed by −1 turn. Another owner inside that contour transferred −4e/3. Accounting for its transfer gives +e/3 at the neutral home. A seven-owner contour around the same home gave +1/3 turn directly because the other owners’ changes summed to zero.'));
    const sources = nativePairReadings(result);
    const stringTests = colourStringTests(result);
    readings.replaceChildren(archive, perimeter, spectator, chamber, coincidence, sources, controls,
      stringTests, pageLink('Download the observer records, controls and Lean proofs', url));
    // The family page folds these readings into an experiment entry; a link to them opens it.
    if (['#quark-winding', '#native-pair-colour', '#colour-string-tests'].includes(location.hash)) {
      const fold = panel.querySelector('details');
      if (fold) fold.open = true;
    }
    if (location.hash === '#quark-winding') panel.scrollIntoView();
    if (location.hash === '#native-pair-colour') sources.scrollIntoView();
    if (location.hash === '#colour-string-tests') stringTests.scrollIntoView();
  } catch (error) {
    readings.textContent = error.message;
  }
}

function annotate(row, ranking, report) {
  row.cells[0].append(element('small', 'Rank ' + ranking.rank + ' · ' + ranking.score + '/5', 'lead-score'));
  const detail = element('details', null, 'candidate-comparison');
  detail.append(element('summary', 'Evidence behind this score'));
  for (const [key, label] of Object.entries(report.questions)) {
    const proof = ranking.credited[key];
    const line = element('p');
    line.append(element('strong', label + '. '));
    if (proof) {
      line.append(proof.reading + ' ', pageLink('Receipt', asset(proof.receipt)));
    } else {
      const shared = ranking.measured[key]?.length;
      line.append(shared ? 'Measured in a design already credited for another question.' : 'Open on this candidate preparation.');
    }
    detail.append(line);
  }
  const range = values => values[0] === values[1] ? String(values[0]) : values.join('–');
  detail.append(element('p', 'When any one design is removed, this lead has ' + range(ranking.score_range) +
    '/5 points and rank ' + range(ranking.rank_range) + '.'));
  if (ranking.bookmarks.length) {
    const specimens = element('p');
    for (const id of ranking.bookmarks) {
      if (specimens.childNodes.length) specimens.append(' · ');
      specimens.append(pageLink('Scored footprint ' + id, webPage('catalogue.html', report.run, {board:'l202', id})));
    }
    detail.append(specimens);
  }
  detail.append(element('p', 'Closest alternative. ' + ranking.alternative));
  row.cells[2].append(detail);
}

export async function showLeadRanking(run, survey, roster, rows) {
  const panel = document.querySelector('#lead-ranking');
  const status = panel.querySelector('[data-ranking-status]');
  if (run !== largest) {
    status.replaceChildren('The second-round experiments used the radius-7,904 preparation. ',
      pageLink('Open that cut’s ranked leads', webPage('standard-model.html', largest) + '#lead-ranking'));
    return;
  }
  const url = asset(largest + '-lead-ranking.json');
  const r = await checked(url, roster.runs[run].lead_ranking_sha256);
  if (r.schema !== 'ldc.particle-lead-ranking.v1' || r.run !== run ||
      r.release !== survey.release || r.native_manifest_sha256 !== survey.native_manifest_sha256 ||
      r.catalogue_sha256 !== survey.catalogue_sha256 || Object.keys(roster.studies).length !== Object.keys(r.leads).length ||
      rows.some(row => !r.leads[row.id])) throw Error('Ranking and selected catalogue disagree.');
  for (const row of rows) annotate(row, r.leads[row.id], r);
  const tbody = rows[0].parentElement;
  rows.slice().sort((a,b) => r.leads[a.id].rank - r.leads[b.id].rank).forEach(row => tbody.append(row));
  const first = rows.filter(row => r.leads[row.id].rank === Math.min(...rows.map(item => r.leads[item.id].rank)));
  const leaders = first.map(row => row.cells[0].querySelector('a').textContent).join(' / ');
  status.textContent = 'The highest score in this family on the registered radius-7,904 specimens is ' + r.leads[first[0].id].score + '/5 (' + leaders + '). The linked charge, exchange, binding and wave experiments identify their own preparations. Each lead can earn one point for a measured source signature, a linked receiver, a controlled response, physical spin or a defining field representation, and a species discriminator. ' +
    'Each design earns at most one point. Tied targets share a rank. A score of zero keeps the assignment open. These points measure evidence coverage.';
  const controls = element('details', null, 'candidate-comparison');
  controls.append(element('summary', 'How the competing explanations scored'));
  for (const experiment of r.panels) {
    const line = element('p');
    line.append(element('strong', experiment.label + '. '), experiment.result + ' ', pageLink('Experiment and controls', asset(experiment.receipt)));
    controls.append(line);
    const list = element('ul');
    for (const score of experiment.scores)
      list.append(element('li', 'Rank ' + score.rank + ' · ' + score.label + ' · ' + score.matched + '/' + score.comparisons + ' matched'));
    controls.append(list);
  }
  panel.append(controls);
  const bookings = element('details', null, 'candidate-comparison');
  bookings.append(element('summary', 'Highest-priority weak receiver bookings'),
    element('p', 'Three selection points mark an idle Z/Z reference, an initially vacant destination in the settled preparation and two fully read incident faces. These points select a repeatable experiment.'));
  for (const [key, b] of Object.entries(r.bookings)) {
    const p = element('p');
    p.append(element('strong', (key === 'lower' ? 'Lower' : 'Upper') + ' weak branch. '),
      count.format(b.first_place_ties) + ' of ' + count.format(b.bookings) + ' bookings share the highest score of ' + b.best_score + '/3. ',
      pageLink('Inspect footprint ' + b.component_id, webPage('catalogue.html', run, {board:'l202', id:b.component_id})));
    if (Number.isInteger(b.separate_sharp_charge_thirds)) {
      const charge = b.separate_sharp_charge_thirds === -3 ? '−e' : b.separate_sharp_charge_thirds + 'e/3';
      p.append(' The separately prepared sharp source at this address reads ' + charge + '.');
    }
    bookings.append(p);
  }
  bookings.append(pageLink('All first-place bookings and score counts', asset(r.specimen_receipt)));
  panel.append(bookings);
  const links = element('p', null, 'candidate-evidence');
  links.append(pageLink('Scoring rules', methods),
    pageLink('Results and reproduction', 'https://github.com/muellerberndt/large-defect-collider/blob/main/science/electric_catalogue/RANKING.md#results'),
    pageLink('Download scores and sensitivity results', url));
  panel.append(links);
}
