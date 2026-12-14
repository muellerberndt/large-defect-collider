// The static frames of the v4 report pages (journal, evidence, instruments, spheres,
// observer records and the lab benches) in the markup of their v3 counterparts: the
// ledger title, the journal entries and the lab tabs. tools/site-pages.mjs writes them
// into docs/v4/. Every number and link belongs to the v4 run at radius 13,952 or to a
// v4 research note. A bench that runs only the v3 kernel says so and offers the v4
// reading that answers the same question. Only the page generator imports this module.
import history from './data/reciprocal_seam_v4/long_13952.json' with {type: 'json'};
import beat from './data/reciprocal_seam_v4/beat.json' with {type: 'json'};
import runs from './data/reciprocal_seam_v4/runs.json' with {type: 'json'};

const archive = 'https://floatingpragma.ai/experiments/lss202-data.html?law=v4';
const cdn = 'https://dovybzrnzxfo1.cloudfront.net/local-replays/joined-law/20261213-v4-r13952-01/observations/';
const research = 'https://github.com/FloatingPragma/observer-patch-holography/blob/1cf30cde26ec10b74989bfb8c8936a90a51951cb/model/candidate_laws/reciprocal_seam_v4/openwave/slice202/';
const route = 'https://github.com/FloatingPragma/observer-patch-holography/blob/e6fc51467d67b4af51a95116e3d1652b271af96c/model/candidate_laws/reciprocal_seam_v4/openwave/';
const scope = 'Reciprocal Seam v4 &nbsp; / &nbsp; Level 202 · radius 13,952';
const release = '20261203-electric-seams-v1';
const fmt = (n) => n.toLocaleString('en-US');
const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
const link = (text, href) => '<a href="' + href + '">' + text + '</a>';
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const carryLaw = (href) => href;
const player = (home, field = 0) => './?home=' + home + '&field=' + field + '&step=3';
const search = (id, label) =>
  '<label class="search"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="10.5" cy="10.5" r="6.75"/><path d="m16 16 5 5"/></svg>' +
  '<input type="search" id="' + id + '" aria-label="' + label + '" placeholder="' + label + '" autocomplete="off" spellcheck="false"></label>';
const title = (h1, aside = '') => '<div class="ledger-title"><div><p class="technical">' + scope + '</p><h1>' + h1 + '</h1></div>' + aside + '</div>';
// One journal entry as on the v3 journal: the scope and question on the left, the
// observation and its links on the right.
const entry = (id, meta, heading, observations, links) =>
  '<article class="entry" id="' + id + '"><div><span class="technical">' + meta + '</span><h3>' + heading + '</h3></div><div>' +
  observations.map((t, i) => '<p' + (i ? '' : ' class="observation"') + '>' + t + '</p>').join('') +
  '<div class="sources">' + links.map(([t, h]) => link(t, h)).join('') + '</div></div></article>';
// A research note folds to its date and question, as the v3 journal folds its notes.
const note = ([heading, description, text, href], meta) =>
  '<article class="entry note-entry" id="' + slug(heading) + '"><details><summary><span class="technical">' + meta + '</span><h3>' + heading + '</h3></summary>' +
  '<div class="note-body"><div><p class="observation">' + description + '</p><div class="sources">' + link(text, href) + '</div></div></div></details></article>';

// Notes without an explicit date belong to the first v4 report.
const notes = [
  ["What would a million clock counts reveal?", "In the Level 1 follow-up, observer 0 sends at counts 0 and 1,048,576. Observer 12 first detects the tags at 3 and 1,048,579. We supplied the long schedule. Equal proper tick units and unchanged delays would limit the clock difference to less than one part per million.", "See both retained outcomes", "https://github.com/FloatingPragma/observer-patch-holography/blob/7efb9093e80fe291d9f672611bf31ce8d21fed24/model/candidate_laws/reciprocal_seam_v4/openwave/row_27/long_tags.md", "14 December 2026"],
  ["Could ordinary gravity fit those times?", "Under the proposed source and area calibration, a smooth static ball with density decreasing outwards and pressures bounded above by the energy density fails the Level 1 clock test. A different model with a sharp change of gravity near the rim fits the timing. These are tests of a calibration. No tidal force was measured.", "Check the bound and the counterexample", "https://github.com/FloatingPragma/observer-patch-holography/blob/7efb9093e80fe291d9f672611bf31ce8d21fed24/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/rim_tide.md", "14 December 2026"],
  ["Does entropy fix the pull?", "Two rules turn the same signal strengths into boundary readings. Both pass the entropy test, yet one predicts only about 64% of the other’s pull for a small change. A second independently surveyed flat region could tell them apart.", "Compare the two calibrations", "https://github.com/FloatingPragma/observer-patch-holography/blob/7efb9093e80fe291d9f672611bf31ce8d21fed24/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/product_zero.md", "14 December 2026"],
  ["Which way did the echo return?", "On the Level 3 sphere, observer 346 detects a return after four counts. Its direction on three local flux detectors lies 30° from each reference. The proposed sky cannot reproduce that equal split anywhere in the receiving patch. A gravitational bend remains unmeasured.", "Test the map and the detector", "https://github.com/FloatingPragma/observer-patch-holography/blob/7efb9093e80fe291d9f672611bf31ce8d21fed24/model/candidate_laws/reciprocal_seam_v4/openwave/row_27/echo_sky.md", "14 December 2026"],
  ["Do two local clocks predict the same shift?", "Two signed signals sent 4,096 counts apart by observer 346 first reach observer 84 the same number of counts apart. On one prepared field, two local modular frequencies would predict opposite changes of the relative clock rate. Neither reproduces the timing under the tested calibration.", "Check the frequency and timing measurements", "https://github.com/FloatingPragma/observer-patch-holography/blob/7efb9093e80fe291d9f672611bf31ce8d21fed24/model/candidate_laws/reciprocal_seam_v4/openwave/row_27/echo_clocks.md", "14 December 2026"],
  ["When do two neighbouring pulses reveal their correlation?", "Two Level 3 preparations give identical readings on every separate pair of adjacent faces at launch. One count later a squared flux reading on face 7 recovers a difference in the entropy response of the larger region. Its energy changes during the echo.", "Read the regional comparison", "https://github.com/FloatingPragma/observer-patch-holography/blob/7efb9093e80fe291d9f672611bf31ce8d21fed24/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/flux_pair.md", "14 December 2026"],
  ["Can a reply weigh an excitation?", "Observer 12 first sees the reply at count five on both Level 1 preparations. Sampling and waiting for the next contact can reproduce that timing. A proposed energy calibration would forbid a particular angled signal from reaching twice the radius if the reference delay is at most two ticks. The optical path and the angle have yet to be established.", "Check the timing and the proposed test", "https://github.com/FloatingPragma/observer-patch-holography/blob/51e4b36f72ac5569e0df1692423390ae7f42a276/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/echo_energy.md", "14 December 2026"],
  ["Can opposite responses cancel?", "On the same Level 1 reference, holder 16 can recover a directional response of −0.00853 before one visit and +0.00853 before the other. Recording which alternative occurred removes the signal. Over complete sweeps this comparison gives no lasting average current.", "See the local measurement", "https://github.com/FloatingPragma/observer-patch-holography/blob/51e4b36f72ac5569e0df1692423390ae7f42a276/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/modular_current.md", "14 December 2026"],
  ["Can seven receivers agree on one map?", "On the radius 13,952 cut, a rule that delays reports from one direction fits four selected home reports. A fifth report contradicts that map at three receivers. Inferring light travel from every missing report would need independent checks.", "Compare the five reports", "https://github.com/FloatingPragma/observer-patch-holography/blob/51e4b36f72ac5569e0df1692423390ae7f42a276/model/candidate_laws/reciprocal_seam_v4/openwave/row_27/service_time.md", "14 December 2026"],
  ["How much growth would the timing allow?", "Two comparisons on the same cut limit growth to less than 0.05064% between observer 0’s counts 4,000 and 10,000 under a proposed comoving interpretation. That interpretation fails on the wider set of reports. This is a test of the clock assumptions.", "Inspect the clock brackets", "https://github.com/FloatingPragma/observer-patch-holography/blob/51e4b36f72ac5569e0df1692423390ae7f42a276/model/candidate_laws/reciprocal_seam_v4/openwave/row_28/scale_window.md", "14 December 2026"],
  ["Can two equal price readings hide a transfer?", "On two prepared ten-holder paths from radius 7,904, reversing the exchange setting makes the first path gain or lose active energy. A single contact detects the difference. On each stationary launch both settings give the same complete distribution of prices inferred from the sweep.", "Check the separation test", "https://github.com/FloatingPragma/observer-patch-holography/blob/51e4b36f72ac5569e0df1692423390ae7f42a276/model/candidate_laws/reciprocal_seam_v4/openwave/row_13/steer_gap.md", "14 December 2026"],
  ["Does a closer line weigh a particle?", "A third charge on the last of ten prepared holders reveals a difference near +0.000046 radians per sweep. Changing the boundary phase reverses its sign. This line alone cannot give an absolute rest energy. The path comes from the radius 7,904 cut.", "Repeat the charge and boundary comparison", "https://github.com/FloatingPragma/observer-patch-holography/blob/51e4b36f72ac5569e0df1692423390ae7f42a276/model/candidate_laws/reciprocal_seam_v4/openwave/threshold_readout/third_route.md", "14 December 2026"],
  ["Can observers read the exchange sign?", "On the prepared ten, changing the sign of an end interaction leaves all six measured tour probabilities unchanged. Combining the two schedules coherently reveals that change. The phase reference between schedules is supplied.", "Read the three-charge comparison", "https://github.com/FloatingPragma/observer-patch-holography/blob/51e4b36f72ac5569e0df1692423390ae7f42a276/model/candidate_laws/reciprocal_seam_v4/openwave/threshold_readout/closed_route.md", "14 December 2026"],
  ["Does a stronger field always imply positive extra weight?", "On Level 3, three nested entropy readings for one field mode cannot all come from a nonnegative spherical source under the proposed calibration. A mixture of three modes passes the same test. This leaves the physical source of gravity open.", "Compare three regions", "https://github.com/FloatingPragma/observer-patch-holography/blob/51e4b36f72ac5569e0df1692423390ae7f42a276/model/candidate_laws/reciprocal_seam_v4/openwave/row_19/cap_profile.md", "14 December 2026"],
  ['Can a volume reading predict a clock shift?', 'On a prepared Level 1 path the two sends and the two arrivals are each 128 counts apart. Treating the signal strength as an area and those counts as proper time requires radial tension under the static assumptions. Two example geometries agree on volume and clock ratio but predict different pulls. No individual gravitational mass has been measured.', 'Clock test and geometric controls', 'https://github.com/FloatingPragma/observer-patch-holography/blob/f631a791cd8f2e81352e6febd675ab7f4b7f97ae/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/lapse_volume.md', '14 December 2026'],
  ['Can repairs act together while the return rate stays the same?', 'Yes. In 30,500 closed groups the original charge placement returns as often as on independent repairs, yet one repair can gain the charge another loses. A comparison of all charges after one sweep detects this. A separate energy bound still leaves the rest mass open.', 'Compare all groups of three to eight repairs', 'catalogue.html#collective', '14 December 2026'],
  ['Do separate catalogue entries ever act together?', 'The same 56 local patterns occur in the four- and six-home tests. On copies of two linked repairs, the outer readings are correlated. Opening both ends can give a shifted group or a gap. The full charge survey also finds both signs under a drive.', 'Compare the releases and controls', 'catalogue.html#bridges/25/11', '14 December 2026'],
  ['Which boson signals need a separate carrier?', 'A delayed electric signal and a silent receiver both follow from the same field rule. The eight colour directions and the weak signs can travel with the matter. A repeatable line in the added bond experiment survives a change in coupling.', 'Photon, gluon, Higgs and weak comparisons', 'particles-bosons.html#v4-photon-modes', '14 December 2026'],
  ['Which quark charges occur in the archive?', 'Two independent readers agree on the regional charges after repair. Shortening the same path gives different fractional sums. Shifting the neighbours’ readings still produces these sums, leaving common motion and flavour open.', 'Compare the regions and controls', 'particles-quarks.html#v4-regional-charges', '14 December 2026'],
  ['Can one charge reading distinguish two phases?', 'On fresh copies of release 1 at field 0, both individual contacts give the same initial price for two opposite phases. Ten counts later, A finds the negative charge with predicted probabilities of 55.62% and 37.97%. The difference comes from the order of the two exchanges. The price applies to the whole release.', 'Compare the quarter turns', 'catalogue.html#rest'],
  ['Does the energy of a release predict its return?', 'For 164,592 prepared triples we can compare two starting fields. On the first history the conserved response alone predicts a 31.09% return. Including the phase of the two visits gives 25.03%, matching a separate simulated charge reading. The catalogue gives both energy comparisons and the probabilities after two and eighteen counts.', 'Compare the twelve settings', 'catalogue.html#rest'],
  ['Can a vacancy record distinguish two equal charges?', 'On matched copies a field reversal separates two negative-input predictions. At zero charge the same detector provably loses the distinction for every sequence on these two bridges.', 'Compare the lepton controls', 'particles-leptons.html#v4-equal-charge'],
  ['Can the positive third pass an occupancy test?', 'An extra detector is available on 1,182 of the 1,239 fractional bookings. All three compatible sharp inputs give the same occupancy response. A second comparison varies a supplied reference at fixed charge.', 'Inspect the fractional trials', 'particles-quarks.html#v4-fractional-probe'],
  ['When does a distant field reading cancel?', 'After a silent first comparison, 77 pairs respond on the second and 24 remain silent despite a nonzero source. A scalar circulation calculation agrees on all tested pairs.', 'Compare source and receiver', 'particles-bosons.html#v4-delayed-field'],
  ['Where did the 39 preparations come from?', 'An independent read matched 164,592 local triples to observer 0’s journal, including 12,113 missing home reports. Eleven earlier bookmarks retain their radius 7,904 fingerprints alongside the new row numbers and fingerprints for radius 13,952. The signs and selected arrivals agree.', 'Check the two audits', 'https://github.com/muellerberndt/large-defect-collider/blob/main/science/reciprocal_seam_v4/MARKERS.md#two-checks-on-the-catalogue'],
  ['Can a separate receiver detect the field change?', 'Across two Level 202 windows, 818 pairs have a measured circulation difference and 844 have a strict opening with zero change. On matched copies one field step predicts opposite changes of magnitude e/9 at the separate receiver pair in every nonzero case. A classical field also gives this response.', 'Open the field test', 'particles-bosons.html#v4-remote-field'],
  ['Who received a positive third?', 'On 2,048 bookings to vacancies, receivers recorded 1,239 transfers of +e/3. Both ends and every inverse agree. A detector calibrated only for charge leaves the three down-type antiquark flavours tied with other carriers of the same charge.', 'Inspect the measured pairs', 'particles-quarks.html#v4-single-transfer'],
  ['Can the receiver tell a silent booking from a vacancy?', 'In 19 electrically silent cases and 19 negative controls a separate probe distinguishes a booked arrival from an empty destination on matched copies. One charged case lacks a spare gateway. A delayed charge comparison can also reveal a neutral neighbour, but swapping that neighbour with the vacancy gives the same charge readings.', 'Compare the probes and controls', 'particles-leptons.html#v4-probe'],
  ['Does a contact phase fix a rest energy?', 'The latest comparison uses a calibrated two-stock phase to predict a later four-charge return on a Level 202 guide. Common prices for each conserved stock cancel. The observed phase comparison leaves absolute rest energies open.', 'Compare the two preparations', 'https://github.com/FloatingPragma/observer-patch-holography/blob/3be1e78ac7d1c7a31e7f2327803d860e1b74f941/model/candidate_laws/reciprocal_seam_v4/openwave/charged_bound/cross_phase.md'],
  ['Can the energy balance after four visits?', 'On a Level 1 test of a proposed extension, holders 10, 11 and 13 compare two opposite incoming pulses. They get the same address and exchange readings during four visits, while the field gains differ by 0.0000307 in phase units. A fixed energy for each matter configuration cannot make both totals balance. The pulses become distinguishable at the contacts on the fifth count.', 'Compare the two launches',route+'local_energy/SCHEDULE.md'],
  ['Can one distant reading test the energy balance?', 'In a proposed extension on Level 1, a lower charge moves from 10 to 11 on about half the first visits. At 6–20 the signed electric mean follows free propagation for every possible launch. On this chart those two facts rule out conserving the original field energy plus any fixed price on the three address alternatives. The proof uses an identity for every preparation. A few quiet measurements alone could miss a change.', 'Read the one-receiver proof',route+'local_energy/REMOTE.md'],
  ['Can a wider interaction pay for a hop?', 'In a separate experiment the charge at 10 can give one quantum to a field and take it back at either contact. The total stays fixed through any change of partner. But trapping that quantum removes a pulse at 6–20. On the original randomized launch fewer than 25.9% return to 10 after four visits, compared with 32.43% for the earlier proposal. This trial changes the field rule and remains experimental.', 'Compare both actions and the lost pulse',route+'local_energy/ISOLATE.md'],
  ['Does a delivered signal keep all twelve responses?', 'In two versions of that wider experiment, about one in three launches reaches 11 after four contacts. With a calibrated reference the original detector resolves all twelve directions, counting unsuccessful launches too. Leaving a copy of the input label reduces the count to six. This tests delivery to an existing instrument.', 'Check the arrival and reference controls',route+'local_energy/PORT.md'],
  ['Why does the measured cost rise before anything escapes?', 'On a prepared Level 202 guide, observers check whether four charges fit inside seven neighbouring sites. They compare the average cost of seven possible contact settings. At launch it is lower than for any preparation in which the four can never fit. The measured cost rises on the very first count, before any charge can leave the launch interval. Most of the rise comes from changes in neighbouring exchange signs. This comparison supplies no conserved breakup energy.', 'Follow the changes at each contact',route+'charged_bound/pump.md'],
  ['Why keep two possible routes coherent?', 'On the three-holder release, electric readings alone allow two colours to exchange places completely. Suppose one conserved comparison costs more when the marked colour starts in the middle than when it starts at either end. Within the tested class of independent local exchanges, both contacts must then preserve a coherent mixture of staying and moving if there is any motion. The extra price condition still needs an independent test.', 'See which exchanges the records exclude',route+'onset/choice.md'],
  ['Can a probe miss the first resonance?', 'On the four-holder guide one probe sees the first resonance and another misses it. A control preserves the frequencies and all histories starting at one definite position. Start with a coherent spread instead and holder 5 detects the negative charge on 22% of the first sweeps under v4, compared with 45% for the control. A change in the response of this prepared guide does not establish a change in the fundamental coupling.', 'Compare the three delays and the control',route+'threshold_readout/spectral.md'],
  ['How can we check the starting field?', 'On fresh Level 1 copies, two different preparations give identical electric readings at the first two stops. At the third, the mean squared difference from the reference at 10–11 is 5.279 for one and 6.331 for the other. Combining the signed readings from all 105 links at three stops tests whether the preparation has the minimum allowed fluctuations. Two contact responses then predict how much interference survives on that preparation.', 'Check the three readings and motion error',route+'influence/ELECTRIC.md'],
  ['What does a charge leave behind when it comes home?', 'Observer 10 compares three fresh trials. The charge stays home, travels out and back, or makes that same trip one count later. With a coherent comparison, the delay measures the work left in the field. For 81 schedules the result, including the starting field, agrees with the local electric readings. A rest price paid equally on every trial cancels.', 'Replay the delayed trip',route+'influence/README.md'],
  ['Can two contacts predict later motion?', 'In a proposed extension, the field changes where a charge goes next. Two contacts predict a return to holder 10 on 32.43% of trials after four visits for a uniform starting mixture. Ignoring the response gives one third. The extension gains field energy on a separate first visit with no compensating change in the exchange reading. We kept the registered rule unchanged.', 'Inspect the action and energy test',route+'influence/ACTION.md'],
  ['Do the same four charges fit in a short stretch?', 'On fresh copies of a neutral group prepared on the Level 202 guide, observers compare exchange signs and charges at both ends. The chance that all four fit in seven consecutive places stays above 71% at each of 84 stops. At the last stop it is 76.51%. Changing the colour symmetry gives 3.97%. This measures a group at chosen stops and leaves its breakup energy unknown.', 'Compare all 84 stops',route+'charged_bound/joint.md'],
  ['What distinguishes a quiet visit from a release?', 'On thirteen Level 8 pairs the same initial charge readings allow two different follow-ups. A controller needs one distinguishable choice to keep the pair still or let it move. The release record can carry that choice. The initial report alone leaves the starting time open.', 'Check the release test',route+'onset/switch.md'],
  ['Can two separate probes affect one another?', 'The two loops share no edge. A prepared charge on the path between them shifts their joint signal by −0.028204 radians per sweep relative to the mean of four lines. This response depends on the preparation. It leaves open whether the coupling itself changes with scale.', 'Check the two probes',route+'threshold_readout/induced.md'],
  ['Which initial reports reached observer 0?', 'Of 164,592 eligible triples, 160,542 have all three loads in this journal. Another 24 have one or two. An absent report can still arrive after the last recorded update. The subsequent release counts belong to separate experiments.', 'Check the arrival directory',route+'rest_reference/arrivals.md'],
  ['Can B tell all twelve preparations apart?', 'Several preparations share a frequency. At count twenty, the chance of a neutral upper at B on identical copies distinguishes all twelve with a margin of 1.1 percentage points on each estimate. Recording every position erases the distinction for four pairs.', 'Check the probabilities',route+'rest_reference/discrimination.md'],
  ['Can the first visits predict a later frequency?', 'On all 39 selected triples the charge and exchange sign probabilities from two informative visits predict the stationary line at both settings. The calculation uses the short rotation branch and the same exchange during later visits. A common energy offset remains invisible.', 'Reproduce the calibration',route+'threshold_readout/origin.md'],
  ['Could the observers miss a longer rotation?', 'At field zero a longer exposure reproduces all four early probabilities and fails the third visit. With the other field, the two contacts give different price magnitudes. Their four probabilities constrain the exchange to 0.78527–0.78552 radians per local count on all six preparations, allowing 0.0001 error per probability and testing up to 1,200 radians. No conversion to seconds follows.', 'Check the exposure test',route+'threshold_readout/branches.md'],
  ['Can electric readings restore the neutral motion formula?', 'Two preparations give identical electric distributions but require different corrections to the motion formula. Adding the same function of electric and charge readings fails this comparison. The joint compactness test answers a separate question about how often the group fits in a window.', 'Check the exact contrast',route+'charged_bound/moment.md'],
  ['Can we predict a line for every eligible triple?', 'All 164,592 verified openings with the vacant third receiver fall into six classes. Two starting fields per class give twelve conditional histories. The contact order also follows from the load at the quiet comparison.', 'Read the classification and native checks',route+'rest_reference/eligible.md'],
  ['Can B resolve a stationary line?', 'For A 1442341204 at zero starting field the line is 0.86217157 radians per two counts. A second field splits a coincident transition. An additive price per upper is invisible in these measurements.', 'Inspect the two windows',route+'rest_reference/README.md'],
  ['Does inertia set the measured phase?', 'One velocity and one clock phase predict a stationary comparison on four neutral preparations. Treating the square-root energy as the action generator fails a separate phase test.', 'Check the phase and the velocity',route+'transfer/shell.md'],
  ['Does the compact group carry a positive charge?', 'The seven-holder aperture catches all three positive contributions with probability 0.773564. Requiring a unit net charge leaves 0.161244, within 0.001 of the separated control. The full compact group is neutral.', 'Read the charge control',route+'charged_bound/README.md'],
  ['How soon can the signs be separated?', 'The sharp charge reports on a prepared quartet agree for a complete sweep. The first difference appears at count eight. Its charged links also break the simpler neutral velocity rule.', 'Check the first difference',route+'charged_bound/parity.md'],
  ['Does a larger response mean stronger coupling?', 'A four-holder path gives a nearly 39-fold change in transfer. Correcting with the signs of the same exchanges returns 1/108 throughout nine comparisons. The detector catches a planted 25% change.', 'Read the two-meter comparison',route+'threshold_readout/inverse.md'],
  ['What would a charge-only search miss?', 'Among 12,501,370 strict repairs, the electric reading is zero on 6,253,198. Separate fresh bookings show another blind spot. The outward reading vanishes in 980,605 cases with a real change relative to the primary value. The inverse and two endpoint copies agree.', 'Inspect the records and controls',carryLaw('catalogue.html#primary')],
  ['Do all transfers involve a newly formed pair?', 'No. Both ends lack a formation station in 49,131,475 bookings. Of these, 30,386,232 change the electric reading. A formation-only directory misses all of them.', 'Open the full census','../LSS/data/reciprocal_seam_v4/census.json'],
  ['Can a short replay separate electric charge and occupancy?', 'Compare both tests on independent copies of a three-home release. The neutral partner contributes to occupied outcomes and is absent from the negative reading. The control marks all placements after each visit.', 'Play the experiment',player(1358981654)],
  ['Could the old cut predict the next batch?', 'All 981 missing partners and all 23,110 reports at tick 7,905 agreed with predictions using the earlier cut’s records of neighbours and contacts. The centre learns the home load and which neighbour brought it.', 'Check the prediction',research+'census.md'],
  ['How close is one flat map?', 'On seven histories and two selected home events, a stationary flat map can keep every dependency in three spatial dimensions if one extra signal is possible a tick early. This tests an exact order assumption. It leaves physical dimension and curvature open.', 'Compare the two maps',research+'ranges_relax.md'],
  ['Can separate launches imitate the triple?', 'A phase comparison alone can agree. After 14 local counts the probability of at least one odd sign is 13.89% for a prepared neutral triple and exceeds 98.23% for both controls.', 'Check the detector and alternative launches',research+'guide_alias.md'],
  ['What survives rearrangement?', 'A single exchange flips the interference contrast in 10 of 39 examples. A charge-only calibration predicts a separate held probability of 0.54414. A changed price rule gives 0.56169.', 'Follow the local charges',research+'intrinsic.md'],
  ['Can two holders separate the launches?', 'In the compact preparation, two neighbouring sites at the start of the aperture both answer upper with probability 0.01225. In the specified three separate blocks, only one can. This distinguishes the launches at the beginning. Persistence needs a later comparison.', 'Check the occupancy test', research+'occupancy.md'],
  ['Did the receivers miss a turn?', 'A much faster rotation can mimic six charge probabilities at three settings to within 0.00005. At a reversed setting, the sharp transfer probabilities differ by more than 0.006. This excludes that specific alternative on matched copies.', 'Test the reversed setting',research+'turns.md'],
  ['Can the receivers compare an action?', 'Two moving groups compare their phase with a single compact group. Their relative phase predicts a reading at a second speed. Any common rest energy per constituent cancels.', 'Check the two speeds',research+'../transfer/action.md'],
];

const a = 1358981654;
const instrumentNotes = [
  ['Electric change','Compare a source with its neighbour and check that the inverse returns the primary value. A nonzero change can cancel a previous reading.','Inspect a local pair',carryLaw('catalogue.html#lookup')],
  ['Negative charge at B','In a prepared copy with the gate at zero, B reports the negative charge with probability 62.12% at count three.','Measure charge',player(a)],
  ['Presence at B','An occupied neutral destination and an empty one can both report zero charge. Ask for occupancy on a separate copy.','Measure occupancy',player(a)+'&detector=occupied'],
  ['Neutral occupancy at B','At count twenty, subtract negative probability from occupancy. With the same release clock the twelve possible histories differ by more than 2.379 percentage points. This needs repeated trials.','Compare the neutral reading',player(1442341204).replace('step=3','step=20')+'&detector=upper'],
  ['Exchange sign','At count two the odd probability on A–B is 46.88%. Compare the same count with the marked control.','Compare the signs',player(a).replace('step=3','step=2')+'&detector=odd'],
  ['Timing check','On A 1442341204 at field zero the first two visits admit an exposure 2.99438 times as long. At count three that rival predicts 58.51% odd on A–B. The registered rule gives 46.24%. The marked control in the player tests a separate question.','Check the registered value',player(1442341204)+'&detector=odd'],
  ['Sensitivity to the starting field','Change the A–B starting link from zero to −1 while keeping the recorded opening. Compare the two curves at the same count.','Try the second field',player(a,-1)],
  ['Rest energy','Measure motion from a sequence of displacements and compare phase on identical launches. A common offset per conserved constituent cancels from this comparison. The catalogue leaves absolute rest energy unresolved.','Read the two-speed comparison',research+'../transfer/action.md'],
];

const groupNames = {catalogue: 'Earlier examples', interior: 'Earlier journal search', beyond: 'Extended journal search', prefix: 'First eligible rows'};
function replays() {
  return history.examples.map((ex, i) => {
    const n = String(i + 1).padStart(2, '0');
    const panel = history.panels[ex.panels[0]];
    const lines = ex.panels.map((k) => beat.panels[k]);
    const [A, H, B] = ex.owners;
    return entry(
      'replay-' + n,
      'Level 202 · ' + groupNames[ex.group],
      'Replay ' + n + ' · A ' + A,
      [
        (panel.birth_first ? 'A and H met first.' : 'A and B met first.') + ' A and H repaired a double beside a vacancy and A settled with charge ' + signed(panel.charge_A) +
          ' thirds of e. On the booked A–B comparison the electric changes were ' + ex.booked.map(signed).join(' and ') + ' thirds. H ' + H + ' · B ' + B + '.',
        'Fresh copy of A, H and B. Lines ' + lines.map((l) => 'field ' + signed(l.f) + ' ' + l.gap.toFixed(8)).join(' · ') + ' radians per two local counts.',
      ],
      [
        ['Play experiment', './?home=' + A],
        ['Read A and H in the archive', 'catalogue.html?offset=' + A + '&slot=' + ex.birth[1] + '#lookup'],
        ['Method and controls', research + 'long_13952.md'],
      ],
    );
  }).join('\n');
}

const journal = () =>
  title('Experimental journal', search('filter', 'Search observations')) +
  '<div class="index-line journal-index"><p id="count" role="status">39 experiments · ' + notes.length + ' research notes · ' + release + '</p>' +
  '<div class="journal-actions">' + link('Research notes ↓', '#research-notes') + link('Run register', archive + '#v4-files').replace('<a ', '<a id="receipts" ') +
  '<button type="button" id="journal-download">Download journal JSON</button></div></div>' +
  '<nav class="journal-pages paging" aria-label="Journal pages" hidden></nav>' +
  '<div id="entries">\n' + replays() + '\n</div>' +
  '<nav class="journal-pages paging" aria-label="Journal pages at end" hidden></nav>' +
  '<section id="research-notes" class="journal-notes"><h2>Research notes</h2>' +
  '<p class="technical note-count" role="status"></p><nav class="paging note-pages" aria-label="Research note pages" hidden></nav>\n' +
  notes.map((x) => note(x, (x[4] ?? '13 December 2026') + ' · Reciprocal Seam v4')).join('\n') +
  '\n<nav class="paging note-pages" aria-label="Research note pages at end" hidden></nav></section>';

const instruments = () =>
  title('Electric instruments', link('Open the player', './')) +
  '<p class="definition">Playback uses the same exchange rule at every prepared visit. A visitor can choose the history, field, count and detector. One count is one local comparison opportunity. Two consecutive counts form a sweep.</p>' +
  '<section class="journal-notes"><h2>Choose a comparison</h2><p class="definition">On identical copies, change one detector or one preparation. The player computes terminal probabilities from the registered exchange. The marked control keeps a record of the placement after each visit.</p>\n' +
  instrumentNotes.map((x) => note(x, 'Prepared copy · player')).join('\n') +
  '</section><p class="definition">' + link('Compare all 39 experimental preparations', 'catalogue.html#releases') + ' · ' + link('Electric readings in the catalogue', 'catalogue.html#primary') + '</p>';

const spheres = () =>
  title('Complete spheres', link('Run manifest ↗', archive + '#v4-files')) +
  '<p class="definition">Seven settlements of the v4 campaign, from 80 to ' + fmt(Math.max(...runs.spheres.map((r) => r.owners))) + ' observers, settled from the registered seed. On the four smallest spheres every observer’s journal is available. On the larger ones the settlement and component census cover the sphere and observer 0’s journal seals at its next check. A version counts one observer’s own records and is no shared clock.</p>' +
  '<section class="journal-notes"><h2>Finished sphere histories</h2>\n' +
  runs.spheres.map((r) => entry('level-' + r.level, 'Level ' + r.level, fmt(r.owners) + ' observers',
    [r.scope === 'all'
      ? 'Every observer’s journal is available. The minimum, median and maximum productive local updates were ' + r.ticks.map(fmt).join(', ') + '. The primary record includes ' + fmt(r.strict) + ' strict repairs.'
      : 'The settlement and component census cover the sphere. Observer 0 received reports from ' + fmt(r.origins) + ' homes in ' + fmt(r.ticks) + ' productive updates. Its next check at ' + fmt(r.seal) + ' sealed the journal.'],
    [[r.scope === 'all' ? 'Download all journals' : 'View the run manifest', cdn + r.path]])).join('\n') +
  '</section>';

const historyEntries = () =>
  '<section class="journal-notes" id="histories"><h2>Whose clock is this?</h2><p class="definition">The first home entry is tick zero for that receiver. Each productive update adds a batch of initial reports. Later arrivals extend this history. They do not date a repair at another home. Select a receiver to inspect the last certified batch.</p>\n' +
  runs.histories.map((r) => entry('receiver-' + r.receiver, r.receiver === 1597151118 ? 'Observer 0' : 'Home near the centre',
    (r.receiver === 1597151118 ? 'Observer 0 · ' : 'Home ') + r.receiver + ' · ' + fmt(r.productive_ticks) + ' updates',
    [fmt(r.origins) + ' origins including home. The largest batch held ' + fmt(r.peak) + ' reports. The final batch held ' + fmt(r.last_arrivals) + '.'],
    [['Open this history', archive + '&receiver=' + r.receiver + '&tick=' + r.productive_ticks + '#notebook']])).join('\n') +
  '<p class="definition">' + link('How to compare the arrival order', research + 'ranges_relax.md') + '</p></section>';

const records = () =>
  title('Observer records', link('Read a pair ↗', 'catalogue.html#lookup')) +
  '<p class="intro">Read a local record, then see when observer 0 first heard the initial load. The two observers have different records. A journal version belongs to its receiver.</p>' +
  '<div class="counts"><div><b>292,008,385</b>Reporting observers · radius 13,952</div><div><b>284,099,809</b>Origins in observer 0’s journal</div><div><b>7,908,576</b>Without an arrival through version 13,952</div></div>' +
  historyEntries();

// A lab bench that runs the v3 kernel only. The page keeps the v3 heading and tabs.
const tabs = (current) =>
  '<nav class="lab-tabs" aria-label="Benches">' +
  [['native-inspection.html', 'Substrate inspection'], ['slices.html', 'Slice builder'], ['propagation.html', 'Moving defect'], ['ensembles.html', 'Gas &amp; plasma'], ['observer-records.html', 'Observer records']]
    .map(([href, text]) => '<a href="' + href + '"' + (href === current ? ' aria-current="page"' : '') + '>' + text + '</a>').join('') + '</nav>';
const bench = (page, h1, lede, instead) =>
  '<header class="lab-heading"><h1>' + h1 + '</h1><p>' + lede + '</p></header>' + tabs(page) +
  '<section class="v4-bench"><p class="technical">' + scope + '</p><h2>Not yet built on v4</h2>' +
  '<p>The v3 bench runs the v3 kernel on v3 cuts. Until its v4 version is built, this page runs nothing rather than show v3 results under the v4 name. These v4 readings answer the nearest questions:</p>' +
  '<ul>' + instead.map(([t, h, d]) => '<li>' + link(t, h) + ' · ' + d + '</li>').join('') + '</ul>' +
  '<p>' + link('Open the same bench on v3', '../' + page) + '</p></section>';

const evidence = () =>
  title('Finite experiments and reproducible evidence', link('Journal', 'journal.html')) +
  '<p class="definition">Each entry names a v4 measurement table, the archive it came from and how to check it. Every table is pinned by its SHA-256 in the ' + link('data receipts', '../LSS/data/receipts.json') + ' and checked again in the browser before it is shown.</p>' +
  '<div class="index-line"><p>Campaign 20261213-v4-r13952-01 · run level202-r13952 · release ' + release + '</p><div class="journal-actions">' + link('Run register', archive + '#v4-files') + '</div></div>' +
  '<section class="journal-notes"><h2>Measurement tables</h2>\n' +
  [
    ['information', 'Information tables', 'Entropy and mutual information of every local comparison of the catalogue, counted over the whole archive by the ' + link('information reader ↗', 'https://github.com/muellerberndt/large-defect-collider/tree/main/science/reciprocal_seam_v4/information') + '.', 'catalogue.html#primary'],
    ['census', 'Pair census', 'Primary, booked and footprint totals of the radius-13,952 cut, with witnesses and controls.', 'catalogue.html#routes'],
    ['directory', 'Pair directory', 'Pages of native offsets for every comparison group and footprint class, used by the pair lookup.', 'catalogue.html#lookup'],
    ['weak', 'Linked repairs and charge changes', 'The full booking comparison, the quiet links between separate repairs and the release predictions with and without vacant neighbours.', 'catalogue.html#bridges/25/11'],
    ['weak-sums', 'Neutral regions', 'All eligible neighbourhoods of one or two repairs, with the same totals recalculated after shifting the neighbouring charges.', 'catalogue.html#neutral'],
    ['eligible', 'Eligible triples', 'The 164,592 openings with a vacant third receiver in six preparation classes.', 'catalogue.html#releases'],
    ['arrivals', 'Arrivals at observer 0', 'Which of the three home reports of each eligible triple observer 0 received by entry 13,952.', 'catalogue.html#heard'],
    ['beat', 'Stationary lines', 'The relative line of each of the twelve release histories in two windows of 1,024 sweeps.', 'catalogue.html#modes'],
    ['long_13952', 'Release histories', 'The 39 prepared triples and twelve histories that the player replays.', './'],
  ].map(([file, heading, text, href]) => entry('table-' + file, file + '.json', heading, [text],
    [['Read it in the collider', href], ['Download ' + file + '.json', '../LSS/data/reciprocal_seam_v4/' + file + '.json']])).join('\n') +
  '</section><section class="journal-notes"><h2>Research notes</h2><p class="definition">' + notes.length + ' notes with their calculations and controls. ' + link('Read them in the journal', 'journal.html#research-notes') + '.</p></section>';

export const reports = Object.freeze({
  'journal.html': journal,
  'evidence.html': evidence,
  'instruments.html': instruments,
  'spheres.html': spheres,
  'observer-records.html': records,
  'face-defect.html': () =>
    title('Face defect replay', link('Footprint classes ↗', 'catalogue.html#formations')) +
    '<p class="face-intro">On v3 this replay follows the named observers around a measured native face, gateway by gateway. On v4, start from a footprint class in the catalogue and read both ends of its anchor pair.</p>' +
    '<section class="v4-bench"><h2>Not yet built on v4</h2><p>The face replay steps through v3 face records. Its v4 version is not built yet. The catalogue lists all 104 v4 footprint classes and reads the lowest-address seam of each.</p><ul><li>' +
    link('Explore all 104 classes', 'catalogue.html#formations') + '</li><li>' + link('Read both ends of a recorded comparison', 'catalogue.html?offset=1358981654&slot=0#lookup') + '</li></ul>' +
    '<p>' + link('Open the face replay on v3', '../face-defect.html') + '</p></section>',
  'slices.html': () => bench('slices.html', '3D slice builder', 'On v3 this bench grows a connected region from a formation or native station along its reciprocal ports, shows where it sits on the sphere and launches a measured or controlled preparation.',
    [['Read a pair', 'catalogue.html#lookup', 'any home offset and slot of the radius-13,952 archive'], ['Footprint classes', 'catalogue.html#formations', 'repairs joined along shared faces'], ['Prepared triples', './', 'replay A, H and B on fresh copies']]),
  'native-inspection.html': () => bench('native-inspection.html', 'Substrate inspection', 'Every station on the holographic screen is a native observer. On v3 this bench follows one excitation through the records those observers can compare.',
    [['Read a pair', 'catalogue.html?offset=1358981654&slot=0#lookup', 'both ends of a recorded comparison with loads, charges and bookings'], ['Observer records', 'observer-records.html', 'seven receivers and their own clocks']]),
  'propagation.html': () => bench('propagation.html', 'Moving defect experiment', 'On v3 this bench flips a bond to create two endpoints, moves one around the native screen graph and compares what a fixed enclosure reads when that endpoint arrives or stays at its source.',
    [['Prepared triples', './', 'follow a negative partner to a vacant receiver after release'], ['Booking routes', 'catalogue.html#routes', 'which bookings moved charge between neighbours'], ['Arrival order', 'observer-records.html#histories', 'when observer 0 heard each home']]),
  'ensembles.html': () => bench('ensembles.html', 'Gas &amp; plasma', 'On v3 this bench prepares two clouds on the same native screen and compares their motion through the same reciprocal gates under the same seeded sequence of proposals.',
    [['Fresh copies in the player', './?detector=occupied', 'repeat one preparation and read occupancy, charge or the odd sign'], ['Twelve histories', 'catalogue.html#witness', 'compare the same detector across preparations']]),
});
