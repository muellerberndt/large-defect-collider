// The names follow the collider's 30-entry register. The evidence is specific to this cut.
import { auditDigest, receipt } from './v4-receipts.js';
import { decodeHistory, historyURL as recordURL, historyDigest as digest } from './v4-player-kernel.js';
export { recordURL, digest };

export const run = 'level202-r13952';
export const manifest = 'da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07';
export const archive = 'https://floatingpragma.ai/experiments/lss202-data.html?law=v4';
export const study =
  'https://github.com/FloatingPragma/observer-patch-holography/blob/archive-2026-12-17/model/candidate_laws/reciprocal_seam_v4/';
export const law = 'reciprocal_seam_v4';
export const families = ['Leptons', 'Quarks', 'Bosons'];
export const tests = ['Source', 'Receiver', 'Controlled response', 'Spin or field representation', 'Species'];

// Counts refer to the complete reporting core. A comparison with a third receiver
// is a separate booked test. Neither number counts identified particles.
export const census = {
  strict_pairs: 12501370,
  third_copies: 1605211,
  source: study + 'openwave/slice202/census_13952.json',
};
const generations = ['I', 'II', 'III'];
const neutrinos = ['Electron', 'Muon', 'Tau'].flatMap((name, i) =>
  ['neutrino', 'antineutrino'].map((kind) => [
    name.toLowerCase() + '-' + kind,
    name + ' ' + kind,
    (kind === 'neutrino' ? 'ν' : 'ν̅') + ['ₑ', 'μ', 'τ'][i],
    generations[i],
  ]),
);
const quarks = (names, anti = false) =>
  names.map((name, i) => [
    (anti ? 'anti-' : '') + name.toLowerCase(),
    name + (anti ? ' antiquark' : ' quark'),
    name[0].toLowerCase() + (anti ? '̅' : ''),
    generations[i],
  ]);
const up = ['Up', 'Charm', 'Top'],
  down = ['Down', 'Strange', 'Bottom'];

// tests names the questions of the manual the reading answers (1 substrate, 2a observer measurements,
// 2b consensus history) and where the reading comes from. The particle guide shows it.
function group(family, id, name, particles, reading, gap, question, alternative, experiment, tests) {
  return {
    family: families[family],
    id,
    name,
    reading,
    gap,
    question,
    alternative,
    experiment,
    tests,
    particles: particles.map(([id, name, symbol, generation = null]) => ({ id, name, symbol, generation })),
  };
}

export const groups = [
  group(
    0,
    'charged-leptons',
    'Negative charged leptons',
    [
      ['electron', 'Electron', 'e⁻', 'I'],
      ['muon', 'Muon', 'μ⁻', 'II'],
      ['tau', 'Tau', 'τ⁻', 'III'],
    ],
    'A booking of the run’s schedule delivers −e to a vacant neighbour, and on calculated copies a double supplied at a fourth home reads the receiver as occupied.',
    'Its weak doublet and half-integer J are those of the declared code, and two bare lowers return the exchange sign +1 on calculated copies of a Level 4 junction, as the Higgs component H⁻ would; a rotation against a calibrated direction and flavour are open.',
    'Which negative partner did the receiver get?',
    'An electron, muon and tau carry the same charge, and a spinless signal also passes this detector. Compare the same signal under a rotation about a calibrated direction and in a calibrated decay.',
    'charged',
    '1 and 2a · archived booking at radius 13,952, probe calculated on matched copies · junction sign calculated on Level 4 copies',
  ),
  group(
    0,
    'neutrinos',
    'Neutrinos and antineutrinos',
    neutrinos,
    'On calculated copies a double supplied at a fourth home tells a neutral single at the receiver from a vacancy.',
    'Its weak doublet and half-integer J are those of the declared code, and the same upper stock fits the Higgs component H⁰*; a rotation against a calibrated direction and flavour are open.',
    'Does a silent charge detector mean the receiver is empty?',
    'An empty destination and a neutral arrival both read zero on the charge detector, and the added probe checks occupancy on a fresh copy. Compare handedness and flavour in a reaction that distinguishes neutrinos from their antiparticles.',
    'neutral',
    '2a · supplied probe X, calculated on matched copies of archived sources at radius 13,952',
  ),
  group(
    0,
    'charged-antileptons',
    'Positive charged leptons',
    [
      ['positron', 'Positron', 'e⁺', 'I'],
      ['antimuon', 'Antimuon', 'μ⁺', 'II'],
      ['antitau', 'Antitau', 'τ⁺', 'III'],
    ],
    'In two archived windows three neighbours hold +e in total, at the rate of three independent draws of the declared sampler.',
    'In releases predicted on fresh copies the three reach a closed cut together no more often than separate charges, averaged over counts 2 to 8, the declared colour preparation gives the colour-neutral channel 1/27, and a single carrier and flavour are open.',
    'Can one receiver recover the positive unit as a whole?',
    'Three independent positive thirds also pass. Track the charge across a second region and test a conjugate reaction with a negative partner.',
    'positive-region',
    '1 and 2a · archived settled charges in two windows at radius 13,952, tallied by us (1) · releases predicted on fresh copies (2a, calculated)',
  ),
  group(
    1,
    'up-type',
    'Up-type quarks',
    quarks(up),
    'In two archived windows two neighbours hold +2e/3 in total on 36.8% of 13,574 paths, against 36% for two independent draws of the declared sampler.',
    'In releases predicted on fresh copies the two reach a closed cut together no more often than separate charges, averaged over counts 2 to 8, and more often in some placements from count 10 on, the declared colour preparation gives the channel an up quark needs 1/3, and common motion and flavour are open.',
    'Do the two contributions stay together?',
    'Two independent contributions can add to the same charge, and they tie on the tested release reader. Follow the bound part of a released pair with a reader for slow groups, and compare a colour reading that the declared code does not fix.',
    'regional-charges',
    '1 and 2a · archived settled charges in two windows at radius 13,952, tallied by us (1) · releases predicted on fresh copies (2a, calculated)',
  ),
  group(
    1,
    'down-type',
    'Down-type quarks',
    quarks(down),
    'In two archived windows a lower and two colour singles on one path total −e/3, at the rate of independent draws.',
    'In releases predicted on fresh copies the three reach a closed cut together no more often than separate charges, averaged over counts 2 to 8, and flavour is open.',
    'Can an observer recover the same trio after a release?',
    'A fresh set of partners can have the same total. Test correlations across the group and look for a flavour-specific reaction on the recovered signal.',
    'regional-charges',
    '1 and 2a · archived settled charges in two windows at radius 13,952, tallied by us (1) · releases predicted on fresh copies (2a, calculated)',
  ),
  group(
    1,
    'anti-up-type',
    'Up-type antiquarks',
    quarks(up, true),
    'On the same archived paths a lower and one neighbouring colour single total −2e/3, as separate charges give.',
    'In releases predicted on fresh copies the two reach a closed cut together no more often than separate charges, averaged over counts 2 to 8, and more often in some placements from count 10 on, and flavour is open.',
    'Is the pair the conjugate of an up-type signal?',
    'Separate contributions give the same arithmetic. Its single colour member offers no channel test, so test whether the pair annihilates in a matched reaction.',
    'regional-charges',
    '1 and 2a · archived settled charges in two windows at radius 13,952, tallied by us (1) · releases predicted on fresh copies (2a, calculated)',
  ),
  group(
    1,
    'anti-down-type',
    'Down-type antiquarks',
    quarks(down, true),
    'A booking of the run’s schedule delivers +e/3 to a vacant neighbour, and on calculated copies a double supplied at a fourth home reads the receiver as occupied.',
    'The declared code gives a colour single lowest j = 1 or 3, by frame premise, and no j = ½ component, and two bare singles of one colour return the exchange sign +1 on calculated copies of a Level 4 junction, as a scalar of the same charge would; a colour reading that the code does not fix and flavour are open.',
    'Does one fractional reading distinguish an antiquark?',
    'A positive third fits all three antiquark flavours, and every +e/3 label of this law is a colour label. Compare a colour reading that the declared code does not fix and a reaction that distinguishes those flavours.',
    'single-transfer',
    '1 and 2a · archived booking at radius 13,952, probe calculated on matched copies · junction sign calculated on Level 4 copies',
  ),
  group(
    2,
    'photon',
    'Photon',
    [['photon', 'Photon', 'γ']],
    'A field step calculated on matched copies turns archived changes into delayed signals at a separate receiver pair, and in calculations with a supplied joint step a prepared group of homes passes a single quantum to another and a released archived group changes the record of a home up to 33 face spacings away.',
    'Those calculations run matter and field in one count, which is supplied, and two polarizations need three surveyed space directions, which no record supplies yet.',
    'What would make the electric response a photon?',
    'A classical wave of fixed amplitude can transmit an electric change too, and it excites two receivers together exactly as often as chance, where the calculated exchange does so .12 times as often. Test two transverse polarizations on the same signal, and repeat the exchange under a registered joint step of matter and field.',
    'photon-light',
    '2a · receiver pairs, calculated on matched copies of archived sources at radius 13,952 · two groups of homes, calculated on copies of a Level 1 sphere and of two regions at radius 13,952',
  ),
  group(
    2,
    'gluon',
    'Gluon',
    [['gluon', 'Gluon', 'g']],
    'In a prepared test with supplied colour bases two contacts relay an unknown colour, and exchange of the occupied matter predicts every reading.',
    'A propagating colour exchange remains open.',
    'Who carries the change of colour?',
    'Ordinary exchange between two occupied homes can carry the whole colour signal. Seek a separate field response while the material transfer is held fixed.',
    'colour-relay',
    '1 and 2a · B and C, calculated on prepared copies of two archived paths at radius 13,952, colour bases supplied',
  ),
  group(
    2,
    'w-plus',
    'W⁺ boson',
    [['w-plus', 'W⁺ boson', 'W⁺']],
    'Two archived windows hold 23,134 five-member regions with the W⁺ content, at the rate of independent labels with the strict pairs kept, and no record reads isospin.',
    'Released on fresh copies on supplied paths of 21 and 25 homes, a W⁺ content breaks up within a few counts with no resonance window, and by the declared rule the weak swap is a contact with one line at zero detuning, so these readers show no mediator.',
    'Did a positive mediator cross the link?',
    'On a booked comparison a positive link change accompanies a negative departure, which accounts for that sign. Seek a positive charged-current transition and a spin-one resonance at the same energy across reactions.',
    'boson-census',
    '1 and 2a · two archived windows at radius 13,952 read with declared code, tallied by us (1) · releases on supplied paths of 21 and 25 homes (2a, calculated)',
  ),
  group(
    2,
    'w-minus',
    'W⁻ boson',
    [['w-minus', 'W⁻ boson', 'W⁻']],
    'Two archived windows hold 22,813 five-member regions with the W⁻ content, at the rate of independent labels with the strict pairs kept, and no record reads isospin.',
    'Released on fresh copies on supplied paths of 21 and 25 homes, a W⁻ content breaks up within a few counts with no resonance window, and by the declared rule the weak swap is a contact with one line at zero detuning, so these readers show no mediator.',
    'What distinguishes a negative mediator from delivered charge?',
    'On a booked comparison a receiver gains one negative unit, and delivery of a charged partner accounts for that sign. A charged-current reaction and a common spin-one resonance would supply different evidence.',
    'boson-census',
    '1 and 2a · two archived windows at radius 13,952 read with declared code, tallied by us (1) · releases on supplied paths of 21 and 25 homes (2a, calculated)',
  ),
  group(
    2,
    'z-boson',
    'Z boson',
    [['z-boson', 'Z boson', 'Z⁰']],
    'On supplied paths of 21 and 25 homes, a Z content released on fresh copies breaks up within a few counts with no resonance window.',
    'The weak swap acts only on the isospin singlet and its line has one peak at zero detuning, and a neutral weak resonance in other preparations remains open.',
    'Is a Z reading a Z boson?',
    'Z also names an axis on an instrument. Resolve a repeatable neutral-current resonance and its angular response with the same calibrated source.',
    'boson-decays',
    '2a · prepared follow-ups calculated on fresh copies, supplied paths of 21 and 25 homes, read by their homes',
  ),
  group(
    2,
    'higgs',
    'Higgs boson',
    [['higgs', 'Higgs boson', 'H']],
    'On a supplied bond instrument at the 39 archived repairs, the line of a marked bond reverses sign at the opposite port, so a linear reading that weights all ports equally cancels it.',
    'Its declared content, the neutral scalar h, carries the quantum numbers of the vacancy, and the components H⁻ and H⁰* share the lower and upper stocks with the leptons, where the exchange sign +1 of two bare lowers on calculated copies of a Level 4 junction fits H⁻; the sign of a booked exchange and a rotation against a calibrated direction are open.',
    'How could a neutral scalar be identified?',
    'A marked bond in the added detector can produce a repeatable line by itself. Test whether a neutral spin-zero response changes other measured gaps on the same preparation.',
    'scalar-line',
    '2a · supplied two-cell bond instrument, calculated at the 39 archived repair addresses, radius 13,952',
  ),
];

export function checkRecords(data) {
  if (
    data.run !== run ||
    data.manifest_sha256 !== manifest ||
    data.seed !== 2026120202 ||
    data.examples.length !== 39 ||
    new Set(data.examples.flatMap((e) => e.owners)).size !== 117
  ) {
    throw Error('The v4 source selection changed.');
  }
  for (const ex of data.examples) {
    const [a, h, b] = ex.owners;
    const [a0, h0, b0] = ex.arrival.map((r) => r[2]);
    if (
      !ex.rows ||
      ex.rows.length !== 3 ||
      new Set(ex.rows).size !== 3 ||
      ex.priority[0] === ex.priority[1] ||
      ex.birth[1] === ex.gate[1] ||
      ex.arrival.some(([tick, slot]) => tick < 1 || tick > 13952 || slot < 0 || slot > 2) ||
      ex.birth[0] !== a ||
      ex.birth[3] !== h ||
      ex.gate[0] !== a ||
      ex.gate[3] !== b ||
      ![0, 2].includes(a0) ||
      a0 + h0 !== 2 ||
      b0 !== 0 ||
      ex.panels.length !== 2
    )
      throw Error('Unmatched source.');
    for (const [i, key] of ex.panels.entries()) {
      const p = data.panels[key];
      if (
        p.gate_reference !== -i ||
        p.write_AH !== p.charge_A + (a0 === 2 ? 3 : 0) ||
        ![-3, 0].includes(p.charge_A) ||
        ex.booked[0] !== -p.charge_A ||
        ex.booked[1] !== p.charge_A ||
        p.birth_first !== ex.priority[0] < ex.priority[1]
      )
        throw Error('Unmatched trial.');
    }
  }
  return data;
}

export const probeDigest = '7061cab720afeed4faf00f673a987ccf6087c10f2f6673fd8751e8a26c2ec456';
export const markerDigest = 'b042e4f1814e08890ed108fbdbe31ec308889702bf0d0991ee7306896e092018';
export const contrastDigest = '4b22cba1cd7f396c1f3e6e6c8ed0e5aae2c050f9d3f87e61ea6d4bce43ac8f7f';

export const bosonDigest = '086181e86d26100ffcce4f90082a3c05168d9156cb304eeba025ccd1ac75db38';
export const sumsDigest = 'efe9b2fe814db286e0e4101d671b1fc4650940bc664f4c99c389ce70b96d7c8d';
export const weakDigest = 'd69f8c31a8d60f14aef8c7d9550d665b8b9c2b019014ea9bc61339b51c585b2a';
export const regionDigest = 'cca79c84ffdc102000f5d7f44d696bebbed381952f487bc75372cedafdce1b16';
export const encounterDigest = '57dbb77fad3bdf208db4ef79562bd74c7dfdabc3f13e3f201012a7df26432ab7';
export const delayedDigest = 'f52b0bfcb798d99d57c96d47f42e5b82a86948606072d5b350e8339a4adfe9a1';

export async function evidence() {
  const [probe, markers, contrast, encounter, delayed, regions, bosons, weak, sums] = await Promise.all([
    receipt('probe.json', probeDigest),
    receipt('markers.json', markerDigest),
    receipt('contrast.json', contrastDigest),
    receipt('encounter.json', encounterDigest),
    receipt('delayed.json', delayedDigest),
    receipt('regions.json', regionDigest),
    receipt('bosons.json', bosonDigest),
    receipt('weak.json', weakDigest),
    receipt('weak-sums.json', sumsDigest),
  ]);
  if (
    probe.audit_sha256 !== auditDigest ||
    encounter.inputs['markers.json'] !== markerDigest ||
    encounter.inputs['observer-audit.json'] !== auditDigest ||
    encounter.inputs['probe.json'] !== probeDigest ||
    encounter.inputs['long_13952.json'] !== digest ||
    delayed.markers_sha256 !== markerDigest ||
    bosons.inputs['regions.json'] !== regionDigest ||
    bosons.inputs['delayed.json'] !== delayedDigest ||
    bosons.inputs['long_13952.json'] !== digest ||
    bosons.inputs['observer-audit.json'] !== auditDigest ||
    bosons.pairs.length !== 39 ||
    sums.weak_sha256 !== weakDigest ||
    weak.inputs['observer-audit.json'] !== auditDigest ||
    weak.inputs['census.json'] !== 'bfe296ce5df2dce8ae805242cc3c267fb09baa9ba4fac5b541c16d941eaa7434' ||
    weak.patterns.filter((p) => p.isolated_footprints && p.outlets).length !== 56 ||
    regions.markers_sha256 !== markerDigest ||
    regions.windows.length !== markers.windows.length ||
    regions.windows.some((w, i) => w.first_row !== markers.windows[i].first_row ||
      w.rows !== markers.windows[i].rows || w.observed.lower < 1 || w.observed.upper < 1 ||
      w.observed.positive < 1 || !w.first.pair_blank || !w.first.triple_blank) ||
    [markers, contrast, probe, encounter, delayed, regions, bosons, weak, sums].some(
      (r) => r.manifest_sha256 !== manifest || r.run !== run || r.seed !== 2026120202 || r.shot !== 0,
    ) ||
    markers.observer_audit_sha256 !== auditDigest ||
    contrast.history_sha256 !== digest ||
    contrast.markers_sha256 !== markerDigest
  )
    throw Error('Evidence belongs to another preparation.');
  return { markers, contrast, probe, encounter, delayed, regions, bosons, weak, sums };
}

export async function loadRecords() {
  const response = await fetch(recordURL);
  if (!response.ok) throw Error('Unavailable v4 source.');
  const data = checkRecords(await decodeHistory(await response.arrayBuffer()));
  return Object.assign(data, await evidence());
}

// One design per question in this assessment. Repeated preparations never increase a score.
// The marks of light: what the calculations on copies show for each, and on what each one rests. The Bosons page and
// the photon guide print this list. tools/verify-v4-catalogue-text.mjs compares its numbers with the stored results.
export const lightMarks = [
  ['Brings no charge and answers to currents', 'The three outward readings of a home change and their sum stays the same. Three equal outward writes leave the field silent, and a loop that returns every charge is read.', 'Calculated on copies · one identity of the declared step'],
  ['Has no rest frequency', 'With every contact linked, the lowest squared frequency a home reads falls as one over the number of faces from Level 3 to Level 4.', 'Calculated on copies · full wiring supplied'],
  ['Arrives first', 'With one field step per count, its first change comes before the journal at 1,904,394 of 2,132,196 pairs of a contact and a home on the complete Level 3 sphere. No record resolves a change that small.', 'Calculated on copies · schedule declared'],
  ['Comes one quantum at a time', 'On Level 1 the field holds exactly one quantum from a prepared group of homes with probability .92, and a second group takes up to .71 of it.', 'Calculated on copies · joint step and readers supplied'],
  ['Arrives later the farther it goes', 'One quantum from a prepared group reaches other groups later on average the farther away they are, with rank correlations of .88 and .90 over ten and fifteen groups. When a group as the archive left it is released, the record of a home 8 to 33 face spacings away changes.', 'Calculated on copies · joint step supplied, and readers of levels in the first test'],
  ['Has two transverse polarizations', 'With matter at rest the face field carries one transverse channel per mode. Two need three surveyed space directions.', 'Open'],
  ['Sets one speed limit for every signal', 'Echoes of the field give six homes one clock rate if travel times are steady and each mirror answers in one write. Their times count contacts on the surface, which is no distance in space yet. A stock released along a line of a fully linked sheet moves at .75 or .87 of the speed of long waves, by direction.', 'Open'],
];

export const designs = [
  {
    name: 'Primary settlement',
    question: 0,
    leads: ['charged-leptons', 'neutrinos', 'anti-down-type', 'photon',
      'up-type', 'down-type', 'anti-up-type', 'charged-antileptons'],
    scope: 'Archived local readings, including charge totals on adjacent homes',
  },
  {
    name: 'Booked charge transfer',
    question: 1,
    leads: ['charged-leptons', 'anti-down-type'],
    scope: 'Archived sharp idle comparison and inverse',
  },
  {
    name: 'Occupancy probe',
    question: 2,
    leads: ['charged-leptons', 'neutrinos', 'anti-down-type'],
    replay: true,
    scope: 'Calculated at B with an added double on a spare gateway',
  },
  {
    name: 'Field step',
    replay: true,
    question: 2,
    leads: ['photon'],
    scope: 'Calculated on the measured difference with matched magnetic inputs',
  },
];

export function standings(omit = '') {
  const rows = groups.map((g) => {
    const evidence = designs.filter(
      (d) => d.name !== omit && !(omit === 'archive' && d.replay) && d.leads.includes(g.id),
    );
    const passed = tests.filter((_, i) => evidence.some((d) => d.question === i));
    return { id: g.id, passed, score: passed.length };
  });
  const scores = [...new Set(rows.map((x) => x.score))].sort((a, b) => b - a);
  return rows.map((row) => ({ ...row, rank: scores.indexOf(row.score) + 1 }));
}

export function report(data) {
  if (!data.markers || !data.contrast || !data.probe || !data.encounter || !data.delayed || !data.regions || !data.bosons || !data.weak || !data.sums)
    throw Error('Missing marker receipts.');
  const trials = data.examples.map((e, i) => {
    const pair = data.bosons.pairs[i];
    if (pair.source_sha256 !== e.source_sha256 || pair.owners.join() !== e.owners.slice(0, 2).join())
      throw Error('Wrong boson source.');
    const trial = data.probe.cases[i];
    if (trial.owners.join() !== e.owners.join() || trial.branch !== (e.booked[1] ? 'negative' : 'neutral'))
      throw Error('Wrong probe source.');
    const [a, h, b] = e.owners;
    const panel = data.panels[e.panels[0]];
    return {
      source: a,
      partner: h,
      receiver: b,
      negative: panel.charge_A ? a : h,
      neutral: panel.charge_A ? h : a,
      booked_thirds: e.booked,
      probe_available: trial.auxiliary !== null,
      rows: e.rows,
      preparation: e.source_sha256,
      reference: e.reference ?? null,
      strict_contact: e.birth,
      quiet_contact: e.gate,
      service_ranks: e.priority,
      home_arrivals_at_observer_0: e.arrival,
      panels: e.panels,
      selection: e.group,
    };
  });
  return {
    law,
    run,
    manifest,
    seed: data.seed,
    shot: 0,
    digest,
    source_audit_sha256: auditDigest,
    source_audit: '/LSS/data/reciprocal_seam_v4/observer-audit.json',
    marker_sha256: markerDigest,
    contrast_sha256: contrastDigest,
    markers: data.markers,
    contrast: data.contrast,
    probe_sha256: probeDigest,
    probe: data.probe,
    encounter_sha256: encounterDigest,
    encounter: data.encounter,
    delayed_sha256: delayedDigest,
    delayed: data.delayed,
    regions_sha256: regionDigest,
    regions: data.regions,
    bosons_sha256: bosonDigest,
    bosons: data.bosons,
    weak_sha256: weakDigest,
    weak: data.weak,
    sums_sha256: sumsDigest,
    sums: data.sums,
    archiveOnly: standings('archive'),
    census,
    recordURL: '/LSS/data/reciprocal_seam_v4/long_13952.json',
    scope:
      '39 strict triples, two bounded windows and a full reporting-core survey of bookings and linked repairs. The four- and six-home releases are predictions on new copies. Local primary and booked readings are archived. Regional charge totals earn source credit only. Overlapping paths and independent contributions can give the same totals. The field steps, occupancy probe and equal-charge encounters are calculated on matched copies. Only the first field step and the occupancy probe earn controlled response credit. No species identified.',
    tests,
    designs,
    groups,
    trials,
    standings: standings(),
    omission: designs.map(({ name }) => ({ omitted: name, standings: standings(name) })),
  };
}
