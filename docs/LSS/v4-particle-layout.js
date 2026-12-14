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
import {readFile} from 'node:fs/promises';
import {census, checkRecords, designs, evidence, families, groups, recordURL, standings, study, tests} from './v4-particles-data.js';
import {decodeHistory} from './v4-player-kernel.js';
import {describe, names} from './v4-catalogue.js';

// The verified 39 sources with the probe, marker, contrast, encounter and delayed receipts.
// Only the page generator imports this module, so it reads them from disk once.
const data = Object.assign(checkRecords(await decodeHistory(await readFile(recordURL))), await evidence());

export const archive = 'https://floatingpragma.ai/experiments/lss202-data.html?law=v4';
const fmt = (n) => n.toLocaleString('en-US');
const link = (href, text) => '<a href="' + href + '">' + text + '</a>';
const source = (path, text) => link(study + path, text);
const replay = (a) => link('./?home=' + a + '&amp;detector=occupied&amp;field=0&amp;step=4', 'Open in player');
const band = (links) => '<p class="experiment-links">' + links.join(' · ') + '</p>';
const note = (txt) => '<p>' + txt + '</p>';
// A collapsed experiment entry as on the v3 family pages: the question, the short answer,
// then the preparation, the numbers and the links.
const detail = (id, title, answer, body) =>
  '<details class="experiment" id="v4-' + id + '"><summary><strong>' + title + '</strong></summary>' +
  '<p><strong>' + answer + '</strong></p>' + body + '</details>';
// Filled by v4-particles.js from the verified source records.
const example = (kind) => '<div class="v4-example" data-example="' + kind + '"><p class="candidate-status">Verifying the source records…</p></div>';
const ranks = standings();
const scoreFor = (id) => ranks.find((r) => r.id === id);
const scope = 'Reciprocal Seam v4 &nbsp; / &nbsp; Level 202 · radius 13,952';
const familyPage = (family) => 'particles-' + family.toLowerCase() + '.html';
// Of the 39 pinned source records (long_13952.json), 20 booked readings deliver −e to B.
const charged = 20;
const raw = (name) => '../LSS/data/reciprocal_seam_v4/' + name + '.json';
const methods = 'https://github.com/muellerberndt/large-defect-collider/blob/main/science/reciprocal_seam_v4/MARKERS.md';
const pairLink = (edge, text) => link('catalogue.html?offset=' + edge.offsets[0] + '&amp;slot=' + edge.slots[0] + '#lookup', text);
const recordLinks = (section, name = 'markers') =>
  band([link(raw(name), 'Readings and controls (JSON)'), link(methods + '#' + section, 'Method and independent check ↗')]);
const studyLinks = (section, name = 'encounter') =>
  band([link(raw(name), 'Readings and controls (JSON)'), link(methods.replace('MARKERS.md', 'DISCRIMINATION.md') + '#' + section, 'Method and independent check ↗')]);

const intro = {
  Leptons:
    'Leptons are the matter particles without colour: the electron, muon and tau with charge −<i>e</i>, three neutral neutrinos and the antiparticles of all six. In v4 one repair leaves two occupied homes. One carries negative charge and the other is neutral. A third neighbour can test what gets delivered. Physical spin, the three families and their rest energies are open.',
  Quarks:
    'Quarks carry colour and fractional charge. Observers can add the charges held by neighbouring homes in the archive. Following the same group when its members move takes another test. No quark flavour has been identified on this run.',
  Bosons:
    'Bosons carry interactions. A field can transmit a change between receivers. Identifying the particle that could account for it takes measurements of that same signal: its spin, its coupling and its rest energy.',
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
      detail('positive-region', 'Does any region hold a positive unit after repair?',
        'Yes. Three adjacent positive thirds give the same sum as one positive lepton.',
        note('Starting from a repaired pair H–A, follow quiet links to three homes B, C and D that each kept one occupant. On ' +
          fmt(sum('positive')) + ' of ' + fmt(sum('extensions')) + ' paths, all three report +e/3. This uses their settled charges, so the positive sign cannot come from a negative charge leaving.') +
        note('Shift the neighbours’ charge records by one place within each window and ' + fmt(sum('positive', 'rotated')) +
          ' paths still pass. The charge total earns source credit only. The test leaves three independent contributions, a positive composite and the three lepton flavours tied.') +
        regionLinks('positive') + band([link('particles-quarks.html#v4-regional-charges', 'Compare the shorter regions')])),

      detail(
        'equal-charge',
        'Can a second input change the negative or neutral reply?',
        'A charged encounter distinguishes two exchange predictions. For neutral inputs the detector stays blind to that distinction.',
        note(
          'On fresh copies hold H fixed. Release a single at A toward vacant B and supply another at X with the same charge. At B compare vacancy frequencies after three matched counts. One charged case lacks a spare gateway. The other 19 charged and 19 neutral cases admit this test.',
        ) +
          note(
            'Set both links toward B to −18 thirds, with an uncertainty of one third each. With two identical negative inputs B is vacant 71.61–73.37% of the time. A distinguishable tag predicts 48.86–54.32%. Reversing the field reverses the ordering. Marking every position gives another result. The tag is a rival model. These predictions leave electron, muon and tau tied.',
          ) +
          note(
            'At zero charge, a symmetry forces both predictions to agree for every sequence of these two contacts. The neutral test needs a different observable. Neither comparison measures physical spin.',
          ) +
          band([link('#v4-probe', 'How B detects a vacancy'), link('particles-quarks.html#v4-reference-bank', 'Compare equal-charge controls')]) +
          studyLinks('two-inputs-one-vacancy'),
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
      ),
      detail('neutral-substitution', 'Neutral singles · Can a charge reader miss every neutral occupant?',
        'Yes. Removing one specific neutral single can be easier to detect than removing them all.',
        note('On fresh copies of group 4085446856, use zero incoming field, the recorded strict writes and three matched counts. Home 5 in the catalogue drawing reports a negative single on 62.57% of intact trials. Replacing the neutral single there with a vacancy raises the rate to 65.50%.') +
        note('Replacing all neutral singles, or spreading one vacancy symmetrically across the neutral positions, restores 62.57%. Occupancy can distinguish these alternatives. A silent charge signal alone therefore cannot identify a neutrino or weigh one.') +
        band([link('catalogue.html#collective/group/4085446856','Open the six homes'),link('https://github.com/FloatingPragma/observer-patch-holography/blob/f631a791cd8f2e81352e6febd675ab7f4b7f97ae/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/neutral_control.md','Calculation with homes numbered from zero')])),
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
      ),
      detail('comparison-gap','Does a stationary frequency fix a rest energy?',
        'The first triple resolves a relative gap. Rest energy stays unresolved.',
        note('At home 1442341207 compare vacancy with neutral occupancy. The line at 0.86217157 radians per sweep on the zero-field launch occurs in two disjoint time windows of the same calculation. A common price per upper cancels. The response is shared across possible species.')+
        band([source('openwave/rest_reference/README.md','Relative line and controls ↗'),replay(1442341204)])),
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
      ),
      detail(
        'sign',
        'Does an interference sign identify the family?',
        'Changing the preparation can reverse the sign.',
        note(
          'On fresh coherent copies, B compares the negative charge probability with and without a mark of which partner formed where. In the ten examples where A began with a double, inserting a whole A–B exchange before release reverses this contrast at count three. A sign cannot identify a species independently of that operation.',
        ) + band([source('openwave/slice202/intrinsic.md', 'Sources and controls ↗')]),
      ),
    ],
    Quarks: [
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
          link('#v4-quiet-energy', 'Compare the energy readings'), link('particles-leptons.html#v4-positive-region', 'Extend to a positive unit')])),
      detail('quiet-energy', 'Can the catalogue energy decide which quark this is?',
        'The two positive neighbours still allow two different energy readings.',
        note('Isolate B and C on a fresh copy. Equal colour labels give zero excess above the minimum. Distinct labels in a sharp preparation give π/4 radians above the minimum. Both cases have the same measured charges. The catalogue keeps both answers.') +
        note('This comparison concerns the isolated pair. The three-home release with a vacant receiver uses a different preparation. Neither supplies an absolute rest energy or a measurement that distinguishes up, charm and top.') +
        band([pairLink(regions[0].first.lower.contacts[2], 'Inspect B–C and its alternatives'), link('catalogue.html#rest', 'How to read relative energy')])),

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
      ),
      detail(
        'single-transfer',
        'Can a vacant neighbour receive +e/3?',
        'Both ends confirm a fractional transfer and its return.',
        note(
          'On the first and last 65,536 rows of this cut, 2,048 bookings link a settled single to a vacant receiver. B gained +e/3 in ' + totals('1') + ' cases and −e in ' + totals('-3') +
            '. The remaining ' + totals('0') + ' were electrically silent. Every inverse restored the primary link.',
        ) +
          note(
            'At ' + sample.offsets.join(' and ') +
              ' the quiet pair read zero. On the booked copy A read −1 and B read +1 in thirds of e. A single charge can give this signal without any antiquark identity. No colour rotation, confinement or flavour has been measured here.',
          ) +
          band([pairLink(sample, 'Read the first pair'), pairLink(high.bookings.first['1'], 'Repeat on the other window'), pairLink(low.bookings.first['0'], 'Zero control')]) +
          band([link('#v4-fractional-probe', 'Test occupancy'), link('#v4-reference-bank', 'Compare equal charges')]) +
          recordLinks('a-third-at-the-receiver'),
      ),
      detail(
        'field-reversal',
        'Can the same gate distinguish three charges?',
        'Reversing a supplied electric field changes the two charged responses in opposite directions.',
        note(
          'On isolated copies of the bookmarked pairs, B checks occupancy after two continuing counts. For starting fields +18 and −18 in thirds of e, the +e/3 branch gives 95.81% and 95.33%. The negative unit gives 60.34% and 70.10%. A neutral single arrives with certainty in both calculations. Parking the exchange leaves B empty.',
        ) +
          note('A common rest price leaves these probabilities unchanged. The field settings and isolation are supplied. These predicted responses add no archive points.') +
          recordLinks('reversing-the-field', 'contrast'),
      ),
      detail('charge-cut','Did a positive group stay together?',
        'Requiring net charge removes the gain in retention.',
        note('At count 84 on a prepared guide, three positive reports fit inside seven sites with probability 0.773564. A net +1 reading occurs with probability 0.161244. Moving the negative return far away gives 0.161334 on the same charge test.')+
        band([source('openwave/charged_bound/README.md','Charged guide and controls ↗')])),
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
      ),

      detail(
        'constituents',
        'Do three prepared groups keep their partners?',
        'Most launches fail the combined test after two counts.',
        note(
          'In a separate v4 trial on the earlier radius 7,904 path, two colour contributions of +e/3 and a neutral or negative partner give +2e/3 or −e/3. Prepare three such groups and a balancing tenth member. A vacancy beside them lets them spread.',
        ) +
          note(
            'After two counts, 13.90% of the neutral launches and 13.82% of the positive launches still pass the original tests of partner placement, colour correlations and no gaps together. Other assignments may survive a rearrangement. This is a calculated release of a supplied preparation.',
          ) +
          band([
            source('openwave/row_13/README.md', 'Preparation and controls ↗'),
            source('openwave/row_14/README.md', 'Charge profiles ↗'),
          ]),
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
      ),
    ],
    Bosons: [
      detail('weak-survey', 'W⁺ and W⁻ · Do the remaining contacts show either charge change?',
        'Both signs occur beyond the 39 selected sources. Every such change in this test followed a pulse.',
        note('A and H start with one lower (−e) and one upper (0) reading between them. On a fresh copy, A books a comparison with a different receiver B. Check the corrected readings against B’s copy and H’s own record. Both lower means one unit less than the starting sum. Both upper means one unit more.') +
        note('Of 178,273 comparable trials on the two Z axes, 6,385 gave −1 and 6,320 gave +1. Excluding the 39 selected sources leaves 6,385 and 6,318. No change appeared in 1,103 idle trials. One pulse gave 1,212 changes and two pulses gave 11,493. The prescribed turns of the material labels predict about 1,216 and 11,678.') +
        note('On the separate electric copies, exchange of the recorded charges accounts for every one of the 52,699,118 internal bookings. The two tests leave a separate charged carrier unresolved. A repeatable charged-current resonance with a spin-one angular response would give a new comparison.') +
        note('The links show the booked contacts for two initially vacant receivers. The terminal records are in the download, under examples. The other eight axis pairs on these distinct contacts cannot resolve a final diagonal phase. An unchanged sum alone cannot identify a Z boson.') +
        weakLinks(pairLink(exampleOf(0).booking, 'Negative example'), pairLink(exampleOf(3).booking, 'Positive example'),
          link('#v4-quiet-bridges', 'Search across repairs'), link('#v4-weak-pair', 'The original 39 pairs'))),
      detail('neutral-regions', 'Z · Do nearby positive charges complete a neutral region?',
        'Yes. A control that shifts the neighbouring charges produces almost the same totals.',
        note('One strict pair gives −e. With three nearby singles and a vacancy, 249,610 of 1,158,323 regions add to zero. Shifting the held charges by one position gives 249,913. With two linked repairs and six nearby singles, 5,018 of 105,760 regions add to zero. The shifted control gives 4,985.') +
        note('Every neutral example needs all three or all six neighbours to report +e/3. The totals alone leave independent contributions, a bound group and a weak carrier indistinguishable. Look for a neutral-current response across the same preparations, then check its energy and angular dependence.') +
        band([link('catalogue.html#neutral/1/0','One repair'), link('catalogue.html#neutral/2/0','Two repairs'),
          link('#v4-quiet-bridges','Separate release test'), link(raw('weak-sums'),'Contacts and controls (JSON)'),
          link(methods.replace('MARKERS.md','WEAK.md'),'Method and checks ↗')])),
      detail('group-charge', 'W, Z and Higgs · Which larger groups pass a charge comparison?',
        'Counting the members and all distinct immediate neighbours gives −e in 2,631 cases. Every readable total is negative.',
        note('On the Level 202 slice, 2,565 of those readings come from three repairs without a ring, 42 from three repairs with a ring and 24 from four repairs. Another 23 groups have incomplete neighbourhoods. The strict repairs alone each contribute −e. Three or more repairs leave too few neighbour slots for +e/3 contributions to cancel them.') +
        note('This choice of region gives no neutral Z or Higgs reading and no positive W reading. In 2,578 of the −e cases, the inner repairs also give correlated charge counts in a separate release. That test holds the surrounding neighbours fixed. It leaves open whether the entire charge travels together or exhibits a weak resonance. Wider neutral regions remain separate candidates.') +
        band([link('catalogue.html#collective/find/any/any/any/any/-3/connected','Regions at −e'),link('catalogue.html#collective/find/any/any/any/any/-3/correlated','Correlated interiors'),link('#v4-neutral-regions','Other neutral regions'),link('https://github.com/muellerberndt/large-defect-collider/blob/main/science/collective/README.md#charge-of-the-immediate-neighbourhood','Charge bound')])),
      detail('whole-return', 'Composite search · Do the two outer readings show the whole group returning?',
        'In pattern 14 the outer homes alone count twice as many returns as the full charge comparison.',
        note('After one sweep of two counts at zero incoming field, H and D regain their original charges in 25.03% of attempts. Ask both original negative holders A and D instead. Their two yes answers recover the entire charge placement in 12.52%. These are separate trials from the nine-count comparison below.') +
        note('Each strict repair adds −e across its two homes. The members of a larger linked group alone cannot supply a neutral Z or Higgs reading on this charge test. A surrounding region with additional positive charges remains a separate preparation. The joint return provides no spin or resonance measurement.') +
        band([link('catalogue.html#bridges/14/2','Pattern 14 at two counts'),link('catalogue.html#collective','Larger groups'),link('https://github.com/FloatingPragma/observer-patch-holography/blob/f631a791cd8f2e81352e6febd675ab7f4b7f97ae/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/pair_return.md','Pair controls')])),
      detail('quiet-bridges', 'Composite search · Can two separate entries give a joint signal?',
        'Yes. Two repairs linked by a quiet contact can affect each other. The four occupants can also separate.',
        note('The catalogue groups strict repairs through shared faces. Across 453,432 quiet links each repair stands alone in that catalogue. In 48,145 cases the two inner observers record equal and opposite changes. The four settled charges still add to −2e. A balanced change alone gives no neutral particle.') +
        note('On fresh four-home copies, compare the two outer observers after nine matched comparisons. In pattern 14 both report the lower label together with probability 3.28%. Independent answers would give 24.98%. Keeping the middle exchange off removes the difference in all 56 patterns.') +
        note('Of these links, 4,641 have a vacant neighbour at each end. On six-home copies of pattern 25, comparison 11 puts all four occupants one site to the left or right with probability 25.36%. Recording each intermediate placement gives 11.78%. With the middle exchange parked a shift is impossible. Even with it active a gap appears in 59.53% of the final readings.') +
        note('These are selected predictions on small preparations. The same final occupancy can follow separate exchanges. Testing a bound carrier would require persistence and transport under wider release. A Z assignment would also require a neutral-current response distinguishable from ordinary exchange, with a repeatable resonance and angular signature.') +
        weakLinks(link('catalogue.html#bridges/14', 'Compare the outer readings'), link('catalogue.html#bridges/25/11', 'Open both exits'),
          link('#v4-weak-survey', 'Full charged survey'))),
      detail('photon-modes', 'Photon · Can the same pulse keep one receiver silent?',
        'Yes. On the ten selected faces, one receiver stays silent at every step while a separate trial gives a delayed signal.',
        note('Take the first signal, cancellation and zero control in each of the two windows. Hold the exterior fixed. On a fresh copy of the signal case, the receiver pair first reads zero, then opposite changes of e/81 and then 11e/243 in magnitude. Reversing the source reverses the signs.') +
        note('In both cancellation cases the source also changes, but the paths cancel at that receiver. Ten exact comparisons of the face geometry prove this for any number of steps on that patch. Adding more faces changes the test.') +
        note('One signed circulation per face reproduces all twelve tested steps. The three frequencies visible in the signal trace describe this finite patch. The receiver still needs a test for two transverse polarizations and single quanta.') +
        bosonLinks(pairLink(delayed.signal.receiver, 'Signal receiver'), pairLink(delayed.cancel.receiver, 'Silent receiver'), link('#v4-delayed-field', 'Full second-step sample'))),
      detail('colour-transfer', 'Gluon · Can colour travel while charge stays still?',
        'All eight colour directions reach a second home in a prepared test. Matter exchange alone gives every answer.',
        note('Start with B and C from each window’s first negative A and two positive neighbours. Both B and C hold +e/3. Supply nine colour preparations at B on fresh copies, and let C compare each with nine local colour settings. The archive supplies the charges and contacts. The colour settings are added.') +
        note('C distinguishes zero directions before release and eight after either one or two matched counts. Both homes remain occupied. Their electric link records no change. After two counts C receives the full colour label by exchange of the occupants.') +
        note('To distinguish a gluon, hold the matter transfer fixed and look for a colour response at a further receiver that the same exchanges cannot explain.') +
        bosonLinks(pairLink(regions[0].first.lower.contacts[2], 'Inspect B–C'), link('particles-quarks.html#v4-regional-charges', 'Source selection'), link('#v4-ports','How the probes work'))),
      detail('marked-bond', 'Higgs · Does the earlier line return at the v4 addresses?',
        'Yes, in the added bond experiment. A uniform drive leaves the partner silent.',
        note('At each of the 39 repaired pairs, keep the recorded ports and add the same two-cell exchange instrument used to investigate the v3 lead. Pulse one of the five bonds at the source opening. At every address, three bonds give a partner line at ' +
          data.bosons.auxiliary_exchange_gap.toFixed(6) + ' in the instrument’s exchange units. The other two, the idle control and the uniform pulse stay dark.') +
        note('Reducing the coupling to a quarter changes the time trace but leaves that line unchanged. Disconnecting the pair removes it. The local exchange geometry predicts the line. The archive itself records the repair, with no such pulse.') +
        note('The free v4 comparison uses a different clock. Neither experiment establishes a neutral spin-zero resonance or a change in another particle’s mass gap.') +
        bosonLinks(birthLink, link('../particles-bosons.html#marked-bond', 'Earlier v3 experiment'), link('#v4-weak-pair', 'Free v4 comparison'))),
      detail('weak-pair', 'W⁺, W⁻ and Z · Do the two signs need another carrier?',
        'The same exchange of a negative and a neutral occupant explains both signs and the neutral label reading.',
        note('On fresh copies of the 39 repairs, isolate A and H with their recorded electric write. After two matched counts the predicted chance of exchanging the labels is ' +
          (100 * pair.native.flip[1]).toFixed(2) + '% on every pair. A gains a unit on exchange for 20 preparations and loses one for 19. H gives the opposite answer.') +
        note('The charge and the upper or lower reading at A always agree about the swap. Two identical neutral inputs give no change. The oscillation of this pair therefore leaves the W and Z assignments open. A separate charged or neutral current with a common spin-one resonance would distinguish them.') +
        bosonLinks(birthLink, link('#v4-current', 'Compare the booked trial'), link('#v4-ports', 'Weak probe calibration'))),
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
      ),
      detail('price-test','Does the interaction strength vary with frequency?',
        'The motion varies at a fixed electric coefficient.',
        note('On four prepared holders the direct signal varies nearly 39-fold. Combining charge and exchange-sign readings on matched copies gives 1/108 in all nine tests. This calibration identifies no mediator.')+
        note('A further test on ten prepared holders at radius 7,904 cycles through three possible charges at the end. Changing the sign of the end exchange leaves all six tour probabilities unchanged. A coherent comparison with a reference schedule detects the sign. This tests how the charge moves and leaves the identity of any carrier open.')+
        band([link('journal.html#can-observers-read-the-exchange-sign','Compare the three charges')])+
        band([source('openwave/threshold_readout/inverse.md','Price and transfer controls ↗')])),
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
      ),
      detail(
        'ports',
        'What do the twelve port readings establish?',
        'They separate local responses on a prepared signal.',
        note(
          'A prepared five-level signal undergoes two free comparisons and a booked detector test. Raw and corrected probe settings jointly distinguish twelve independent directions. Leaving an extra copy of the input label reduces this to six with the same filter.',
        ) +
          note(
            'The result tests access to colour and weak responses. Identifying a travelling gluon, a neutral massive mediator or a scalar resonance would require separate measurements.',
          ) +
          band([source('GAUGE.md', 'Port measurements and calibration ↗')]),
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
        '<td><span class="candidate-standing">' + (score ? 'Measured lead · ' + passed.join(', ').toLowerCase() : 'Identity open') +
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
    '<thead><tr><th scope="col">Particle targets</th><th scope="col">Lead and what observers read</th><th scope="col">What would distinguish the species</th></tr></thead><tbody>\n' +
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
    '<p>The 17 conventional names expand to 30 entries when we list the twelve antimatter partners and both W signs. Names in one group share its evidence. This assessment uses only the Level 202 run of v4 at radius 13,952 and its selected records. The archive supplies the primary readings and booked transfers. The field step and occupancy probe give controlled responses on matched copies. Archive only excludes both. A silent electric booking earns no receiver point.</p>' +
    '<p>Dropping one design shows how much each score depends on it:</p>' + rubric() +
    '<p>' + link('catalogue.html#species', 'Evidence checklist in the catalogue') + ' · ' +
    link('https://home.cern/science/physics/standard-model/', 'CERN overview ↗') + ' · ' +
    link('https://github.com/muellerberndt/large-defect-collider/blob/main/science/electric_catalogue/RANKING.md', 'How the checklist is scored ↗') + '</p>' +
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
    '<thead><tr><th scope="col">Particle</th><th scope="col">What observers recorded</th><th scope="col">Evidence</th><th scope="col">Details</th></tr></thead>\n' +
    body + '\n</table><p id="map-empty" hidden>No matching entries. <button type="button">Show all particles</button></p></section>' +
    '<nav class="map-more" aria-label="More measurements">' +
    families.map((f) => link(familyPage(f), f.slice(0, -1) + ' experiments')).join('') +
    link('reciprocal-seam-particle-catalogue.html', 'Detailed excitation catalogue') + '</nav>' +
    '<details class="map-key" id="run-details"><summary><strong>Run details</strong> <span>Level 202 · radius 13,952 · shot 0</span></summary><div class="key-body">' +
    '<p>Release 20261203-electric-seams-v1 · seed 2026120202 · sharp electric shot 0. The primary repair is shared with v3. Predictions after release use the v4 exchange on separate copies.</p>' +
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
        '<section class="finding"><h3>What did the observers find?</h3><p class="scope">Radius 13,952 · v4 records</p><p>' + g.reading + ' ' + g.gap + '</p>' +
        '<details><summary>Experiment and other explanations</summary><p><strong>' + g.question + '</strong></p><p>' + g.alternative + '</p></details></section>\n' +
        '<h3>Which questions do the records answer?</h3>\n' +
        '<dl class="targets">' + tests.map((t) => '<div><dt>' + t + '</dt><dd>' + (passed.includes(t) ? 'Answered by a v4 record' : 'Open') + '</dd></div>').join('') + '</dl>\n' +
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
    '<p><strong>What is new in v4?</strong> The primary repair is the same as in v3. v4 adds a registered exchange between a formed pair and a third observer. The prepared releases follow that exchange on fresh copies of three homes.</p>' +
    '<p><strong>What did we supply?</strong> An archive contains records from a run. A replay repeats a comparison on a copy. In a prepared experiment we can add a source, route or detector. It tells us what that setup can do. Seeing the same event arise on its own takes another test.</p>' +
    '<p><strong>What do the numbers mean?</strong> Level 202 specifies how finely the simulated sphere is divided. A radius counts links from the central observer. The evidence score counts the questions a group’s records answer.</p></details>' +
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
    '<p class="catalogue-intro">The v4 run of radius 13,952 supplies every record in this catalogue. A footprint joins complete faces across strict repairs. ' +
    'Each class reads its first footprint from the public archive, where both partners’ electric readings and the copy kept at a booked receiver can be compared.</p>' +
    '<p class="catalogue-intro">The primary readings measure changes in units of e/3. The catalogue records the initial and settled charges, the booked outward change and its inverse separately. ' +
    'Rest energy stays unresolved: ' + cut.rest_energy.reason.replace(/^./, (c) => c.toLowerCase()) + ' ' + link('catalogue.html#primary', 'Weigh the readings in bits') + '.</p>' +
    '<details class="definition" id="excitation-classes"><summary>All ' + directory.classes.length + ' footprint classes</summary>' +
    '<div class="table-scroll"><table class="ledger" aria-label="Footprint classes"><thead><tr><th>Class</th><th>Geometry</th><th>Signed code</th><th class="number">Seams each</th>' +
    '<th class="number">Footprints</th><th class="number">Transfers</th><th class="number">Third receipts</th><th>Native records</th></tr></thead><tbody>' +
    directory.classes.map((d) => '<tr>' + cell(d.id, 'identity') + cell(names[d.shape] ?? d.shape) + cell('<code>' + d.code + '</code>', 'key') + cell(d.size, 'number') +
      cell(fmt(d.count), 'number') + cell(fmt(d.moving), 'number') + cell(fmt(d.third), 'number') + cell(read('shape/' + d.id)) + '</tr>').join('') +
    '</tbody></table></div></details>' +
    '<details class="definition" id="excitation-readings"><summary>Stock, seam and receiver measurements</summary>' +
    '<div class="table-scroll"><table class="ledger" aria-label="Measured groups"><thead><tr><th>Reader</th><th>Observation</th><th class="number">Count</th><th>Named record</th></tr></thead><tbody>' +
    order.map((key) => '<tr>' + cell(reader(key)) + cell(describe(key)) + cell(fmt(directory.groups[key].count), 'number') + cell(read(key)) + '</tr>').join('') +
    '</tbody></table></div></details>' +
    '<dl class="summary-strip" id="coverage">' +
    [[f.complete_components, 'Complete footprints'], [f.complete_seams, 'Strict repairs in complete footprints'], [f.third, 'Third receipts on complete footprints'], [0, 'Established topological particles']]
      .map(([n, label]) => '<div><dt>' + label + '</dt><dd>' + fmt(n) + '</dd></div>').join('') + '</dl>' +
    '<details class="measure-guide"><summary>Download the catalogue data</summary><ul class="downloads">' +
    files.map((name) => '<li><a href="../LSS/data/reciprocal_seam_v4/' + name + '" download>' + name + '</a> <span class="caption">SHA-256 <code>' + receipts['reciprocal_seam_v4/' + name] + '</code></span></li>').join('') +
    '</ul></details>' +
    '<nav class="ledger-nav" aria-label="Catalogue sections"><a href="#excitation-classes">Complete footprints</a><a href="#sources">Selected sources</a>' +
    link('catalogue.html#lookup', 'Read a pair') + link('catalogue.html#formations', 'Compare classes in bits') + '</nav>' +
    '<section id="sources" class="source-catalogue" aria-labelledby="sources-title"><h2 id="sources-title">Selected sources</h2>' +
    '<p class="catalogue-intro">Each entry joins three local records to observer 0’s receipt of their home loads. Here A and H repaired a double beside a vacancy. A also has a quiet contact with B. In the sharp electric trial B was vacant before the booked exchange. These deliberately selected examples cannot estimate particle abundance. ' +
    link('catalogue.html#releases', 'Explore every eligible triple') + '</p>' +
    '<p class="candidate-status" id="source-state" role="status">Verifying the 39 source records…</p>' +
    '<div class="candidate-controls">' + link('standard-model.html', 'All particle candidates') +
    '<label class="search"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="10.5" cy="10.5" r="6.75"/><path d="m16 16 5 5"/></svg>' +
    '<input type="search" id="source-search" aria-label="Find a native offset" placeholder="Native offset" inputmode="numeric" autocomplete="off"></label>' +
    '<label class="source-filter">Booked reading <select id="source-filter"><option value="all">All booked readings</option><option value="3">B receives −e</option><option value="0">No charge change</option></select></label></div>' +
    '<p class="candidate-status" id="source-count" role="status"></p>' +
    '<div class="identity-audit" id="source-list"></div></section>' +
    footer()
  );
}
