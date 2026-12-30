// The views of the player. Each view is one module with mount(root, options) that returns
// {destroy()}, its style sheets and the checks that test its numbers and its page. The player
// opens a view with ./?view=<name> and passes the other query parameters as options. The list
// of experiments (experiments.html) is written from the entries below.
//
// Adding a view takes one entry here: name, module, css, title, tests and the questions it
// answers. A question names its group, its parameters, optional links to other preparations
// (links: [label, parameters]), the section of the view it opens (hash) and, where the view
// replays records of the published release, the identifiers of those runs (runs) or of the run
// whose settled opening it starts from (bank). Otherwise source says where its numbers come from.

export const groups = [
  {id: '1', title: '1 · Substrate', note: 'Which records the repair keeps, and what each settlement reproduces.'},
  {id: '2a', title: '2a · Observer measurements', note: 'What one named observer reads in its own book, on its own clock.'},
  {id: '2b', title: '2b · Shared order and geometry', note: 'What several observers agree on, and which charts fit their records.'},
];

const page = ['level-hands.css'];

// The row labels identify the measurement or its control. The pinned source gives its scope.
export const openwaveCases = [
  {id: 'free-flight', file: 'matter', rows: ['OW-04'], question: 'What does Ada record when one released unit returns to her on a whole sphere?'},
  {id: 'tracked-return', file: 'flight', rows: ['OW-03', 'OW-04', 'OW-26', 'OW-27', 'OW-30'], question: 'Which payment returns to observer 0 on the bounded Level 202 patch?'},
  {id: 'parked-charge', file: 'matter', revision: '1e1aeb234 / 4ad3c140c', rows: ['OW-01'], question: 'What can returning probes tell a paid junction about its source?'},
  {id: 'rest-energy', file: 'chamber', rows: ['OW-02'], question: 'What mass does the chamber infer from the kicks of a prepared wave?'},
  {id: 'electric-work', file: 'chamber', rows: ['OW-20'], question: 'What change in work does the chamber record with distance?'},
  {id: 'atomic-orbitals', file: 'chamber', rows: ['OW-31'], question: 'Which emission lines and spatial patterns does the prepared atom produce?'},
  {id: 'covered-outlet', file: 'collection', rows: ['OW-08', 'OW-09', 'OW-18', 'OW-24', 'OW-25'], question: 'Can the neighbours count a third exit when one outlet is covered?'},
  {id: 'radial-origin', file: 'followups', revision: '05d92ee8b', rows: ['OW-20', 'OW-31'], question: 'Can Ada predict a fourth energy reading without knowing the source centre?'},
  {id: 'outlet-gates', file: 'followups', revision: '5f49bb4e3', rows: ['OW-08', 'OW-09', 'OW-18', 'OW-24', 'OW-25'], question: 'Can a neighbour count hidden exits when the covered station may receive grants?'},
  {id: 'moving-response', file: 'followups', revision: 'b9ccaaa45', rows: ['OW-01', 'OW-04'], question: 'Can two stations follow the same parked charge signature at every neutral handoff?'},
  {id: 'matter-clock', file: 'followups', rows: ['OW-02', 'OW-03', 'OW-30'], question: 'Can two receipt clocks measure fixed amounts of one moving probe’s phase?'},

  {id: 'turn-tally', file: 'followups', rows: ['OW-03'], question: 'Do the same two clock ticks at station 72 identify the same returning unit?'},
  {id: 'path-witness', file: 'followups', revision: '7727d0f3e', rows: ['OW-06', 'OW-07', 'OW-29'], question: 'Which books remember the incident path after Ada sends the same payment?'},
  {id: 'outer-binding', file: 'followups', rows: ['OW-20', 'OW-31'], question: 'Can outer work readings distinguish two bindings with identical inner readings?'},
  {id: 'carried-reference', file: 'followups', rows: ['OW-03'], question: 'Can station 51 identify a returning unit from the clock report it received?'},
  {id: 'flight-detection', file: 'followups', rows: ['OW-04'], question: 'Can a detector identify an earlier encounter and follow the original through another payment?'},
  {id: 'exchanged-pair', file: 'followups', rows: ['OW-04', 'OW-07'], question: 'Can two tracked units trade starting points while both receivers still hold them?'},
  {id: 'flight-geometry', file: 'followups', group: '2b', rows: ['OW-03', 'OW-04', 'OW-26', 'OW-27', 'OW-30'], question: 'Can two detectors both maximize proper time between repeated meetings with the same probe?'},
  {id: 'field-capacity', file: 'followups', rows: ['OW-04', 'OW-07'], question: 'Which two incoming doors can the payees distinguish from their own receipts?'},
  {id: 'flight-kinematics', file: 'followups', group: '2b', rows: ['OW-21', 'OW-27'], question: 'What would four stable sky directions reveal about the motion inferred from twelve receipt clocks?'},
  {id: 'flight-effects', file: 'followups', rows: ['OW-04'], question: 'What does observer 8 learn by reading one arrival together with an earlier entry?'},
  {id: 'three-source', file: 'followups', revision: '46a1eb704', rows: ['OW-01', 'OW-04', 'OW-07', 'OW-13', 'OW-16', 'OW-20', 'OW-22', 'OW-30'], question: 'Do the same pair forecasts survive when a third source participates?'},
  {id: 'spatial-response', file: 'followups', revision: '99ba0df35', rows: ['OW-01', 'OW-20', 'OW-23'], question: 'Can two funding patterns with the same mean contact scale give different readings?'},
  {id: 'four-body-field', file: 'followups', group: '2b', rows: ['OW-04', 'OW-21', 'OW-30'], question: 'How many units let observers distinguish a line from a plane, and which doors can a local field predict?'},
  {id: 'unmarked-observer', file: 'followups', rows: ['OW-04', 'OW-30'], question: 'Can observer 0 predict the six outlet counts before its calibration pulse finishes?'},
  {id: 'sequential-response', file: 'followups', rows: ['OW-03', 'OW-04'], question: 'Does reading the middle sign change the first return of the same released unit?'},
  {id: 'energy-closure', file: 'followups', revision: 'f3b145372', rows: ['OW-02', 'OW-03', 'OW-30', 'OW-31'], question: 'Can two earlier work readings predict the direction of flow at two radial counters?'},
  {id: 'third-direction', file: 'followups', group: '2b', rows: ['OW-21', 'OW-27'], question: 'Which calibration would let four source readings distinguish a plane from three-dimensional space?'},
  {id: 'collective-current', file: 'followups', rows: ['OW-04', 'OW-30'], question: 'Does the released unit travel to the outlet that gains a count?'},
  {id: 'signed-source', file: 'followups', revision: '4ad3c140c', rows: ['OW-01', 'OW-02', 'OW-20'], question: 'Do missing and additional grants shift the outlet reading by equal amounts in opposite directions?'},
  {id: 'held-target', file: 'followups', revision: '195a21e53', rows: ['OW-01', 'OW-20'], question: 'When can a paid probe distinguish a resting preparation?'},
  {id: 'fixed-sites', file: 'followups', revision: '8a665239d', rows: ['OW-01', 'OW-09', 'OW-20'], question: 'Can one more source grant reverse a probe reading at fixed stations?'},
  {id: 'equal-budget', file: 'followups', rows: ['OW-04'], question: 'Can a later probe still distinguish two earlier sources after the same disturbance?'},
  {id: 'calibrated-echo-clocks', file: 'followups', revision: 'f26d64e30', rows: ['OW-03', 'OW-20', 'OW-30'], question: 'Can Ada predict an echo after Bea waits?'},
  {id: 'two-receiver-optical-answers', file: 'followups', revision: '705d769df', rows: ['OW-29'], question: 'What can two neighbours read from one optical catch?'},
  {id: 'caught-two-reflector-echo', file: 'followups', revision: '828d0b49a', rows: ['OW-03', 'OW-20', 'OW-30'], question: 'Can X date two returns from one broadcast?'},
  {id: 'caught-polarization-delay', file: 'followups', revision: 'e08e8b4da', rows: ['OW-03', 'OW-29'], question: 'Can Y tell two positive optical catches apart?'},
  {id: 'original-after-optical-capture', file: 'followups', revision: 'e08e8b4da', rows: ['OW-03', 'OW-30'], question: 'Which optical record reaches the next receiver?'},
  {id: 'caught-extended-reflectors', file: 'followups', revision: 'c795a0436', rows: ['OW-03', 'OW-20', 'OW-30'], question: 'Can X resolve a reflector one contact farther?'},
  {id: 'three-catches-common-receiver', file: 'followups', revision: 'df6e53e03', rows: ['OW-01', 'OW-12'], question: 'Does the signed reading follow the removable catch?'},
  {id: 'crossed-optical-catch', file: 'followups', revision: 'df6e53e03', rows: ['OW-01', 'OW-20'], question: 'Can two reversed signs identify electric work?'},
  {id: 'six-catchers-pair-totals', file: 'followups', revision: 'df6e53e03', rows: ['OW-01', 'OW-12'], question: 'What can six pair measurements tell six catchers?'},
  {id: 'half-rate-orbit', file: 'followups', revision: '905cd7334', rows: ['OW-03', 'OW-30'], question: 'Which clock ticks carry the returning signal?'},
  {id: 'optical-reciprocal-turn', file: 'followups', revision: '905cd7334', rows: ['OW-29'], question: 'Where does the same incident field go next?'},
  {id: 'priced-orbit-beat', file: 'followups', revision: '852cdc5fb', rows: ['OW-03'], question: 'Does the work price beat with the clock?'},
  {id: 'three-orbit-phase', file: 'followups', revision: '039ca072e', rows: ['OW-03', 'OW-30'], question: 'Can three clocks distinguish two wavelengths?'},
  {id: 'interleaved-orbit-clocks', file: 'followups', revision: '5c56b7fde', rows: ['OW-03', 'OW-30'], question: 'What does a second clock read between phase reports?'},
  {id: 'spatial-phase-work-ruler', file: 'followups', revision: '039ca072e', rows: ['OW-30'], question: 'Are the three phase readers equally spaced on a work ruler?'},
  {id: 'three-spatial-work-amplitudes', file: 'followups', revision: '039ca072e', rows: ['OW-03', 'OW-30'], question: 'Do three observers measure the same phase in work units?'},
  {id: 'quarter-contact-work', file: 'followups', revision: '0c6e8b18e', rows: ['OW-03', 'OW-30'], question: 'Which clock transaction changes the work price?'},
  {id: 'optical-command-clock-gap', file: 'followups', revision: '89261d1a6', rows: ['OW-03'], question: 'How precisely do W and V date a command?'},
  {id: 'finite-survey-boundary', file: 'followups', revision: 'b501b87da', rows: ['OW-30'], question: 'How far do the three observers’ work purchases reach?'},
  {id: 'retained-loop-phase-coverage', file: 'followups', revision: '91b2633f2', rows: ['OW-01', 'OW-12'], question: 'Can two routes leave the same priced catch?'},
  {id: 'work-ruler-order-reversal', file: 'followups', revision: '91b2633f2', rows: ['OW-30'], question: 'Which four-contact distance reads larger?'},
  {id: 'radiated-clocked-pulse', file: 'followups', revision: '9c63d0987', rows: ['OW-03', 'OW-30'], question: 'Can a local collision send a signed pulse to three observers?'},
  {id: 'ruler-after-pulse', file: 'followups', revision: 'a98a8ccd8', rows: ['OW-03', 'OW-30'], question: 'Do equal arrival lags buy equal distances?'},
  {id: 'capturing-the-passing-crest', file: 'followups', revision: 'a98a8ccd8', rows: ['OW-03', 'OW-04', 'OW-30'], question: 'Can the middle observer spend a passing crest?'},
  {id: 'dating-one-pulse', file: 'followups', revision: 'a98a8ccd8', rows: ['OW-03', 'OW-30'], question: 'Can one clock date both ends of a flight?'},
  {id: 'ordinary-pulse-survey', file: 'followups', revision: '950037844', rows: ['OW-03', 'OW-30'], question: 'Do ordinary openings imitate the travelling pulse?'},
  {id: 'one-drive-two-catches', file: 'followups', revision: 'c56c5207d', rows: ['OW-01', 'OW-12'], question: 'Would the same electric turn follow a moving charge?'},
  {id: 'departed-charge-account', file: 'followups', revision: 'c56c5207d', rows: ['OW-01', 'OW-12'], question: 'Can the departed stations account for a change of sign?'},
  {id: 'two-work-probes', file: 'followups', revision: 'c56c5207d', rows: ['OW-01', 'OW-29'], question: 'Can two calibrated probes identify a passing crest?'},
  {id: 'price-a-mobile-phase', file: 'followups', revision: '8bcbe78ea', rows: ['OW-01', 'OW-12'], question: 'Can one moving deposit shift a remote clock?'},
  {id: 'four-source-receipt-panel', file: 'followups', revision: '8bcbe78ea', rows: ['OW-01', 'OW-12'], question: 'Can local receipt clocks identify a hidden mixture?'},
  {id: 'next-direct-receipt', file: 'followups', revision: '9ac435b29', rows: ['OW-03'], question: 'Can Bea predict Ada’s next payment?'},
  {id: 'three-catch-histories', file: 'followups', group: '2b', revision: 'e545b5547', rows: ['OW-24'], question: 'Which earlier payments can the three capture witnesses place in their shared past?'},
  {id: 'nested-charge', file: 'followups', revision: '0b3c92e11', rows: ['OW-14', 'OW-20'], question: 'Where does the compensating signed reading go?'},
  {id: 'beta-parity', file: 'followups', revision: 'f0638cb5f', rows: ['OW-25'], question: 'Does the turn asymmetry survive reversing the launch and aperture?'},
  {id: 'target-sign', file: 'followups', revision: 'b1934c8a7', rows: ['OW-01', 'OW-14', 'OW-20'], question: 'Can an optical return identify a target’s signed inventory?'},
  {id: 'charge-coverage', file: 'followups', revision: '4aa07bb47 / 1549b215c / 75b8240bf / e777138b1 / 1f20b6e07 / dded16a70 / 112575307 / 53915c95d / 373421323', rows: ['OW-01', 'OW-12'], question: 'Do two outlet meters still agree after the same unit calibration?'},
  {id: 'shared-reference', file: 'followups', revision: '460fd7ada', rows: ['OW-01', 'OW-09'], question: 'Can two comparisons against the same reference distinguish the sources?'},
  {id: 'counterprobe', file: 'followups', revision: '460fd7ada', rows: ['OW-01', 'OW-20'], question: 'Does the signed response double when one input swing doubles?'},
  {id: 'confinement', file: 'followups', revision: 'd349cde84', rows: ['OW-22'], question: 'Does moving one deposit change its companion’s measured cost?'},
  {id: 'junction-work', file: 'followups', revision: 'd349cde84', rows: ['OW-13', 'OW-22'], question: 'Do three equal pair distances fix the cost of meeting?'},
  {id: 'baryon-release', file: 'followups', revision: '93940077a', rows: ['OW-13'], question: 'Can three deposits reunite after separating?'},
  {id: 'colour-singlet', file: 'followups', revision: '0781bc35a', rows: ['OW-12', 'OW-13'], question: 'Can three observers distinguish a colour singlet from two stored answers?'},
  {id: 'constituent-sources', file: 'followups', revision: '1db8963ac', rows: ['OW-13'], question: 'How many source sites does a three-outlet capture require?'},
  {id: 'colour-phase', file: 'followups', revision: '0781bc35a', rows: ['OW-12', 'OW-13'], question: 'Can one receiver measure the sign of a projected colour axis?'},
  {id: 'successive-colour-axes', file: 'followups', revision: '0781bc35a', rows: ['OW-12', 'OW-13'], question: 'Can a second question distinguish two proposed colour frames?'},
  {id: 'flavour-current', file: 'followups', revision: '0781bc35a', rows: ['OW-12', 'OW-13'], question: 'Which of two conserved source readings follows the flight?'},
  {id: 'quiet-photon-count', file: 'followups', revision: '1549b215c', rows: ['OW-08'], question: 'Can a quiet detector tell two deposits from three?'},
  {id: 'first-door', file: 'followups', revision: '1549b215c', rows: ['OW-03'], question: 'Can two receivers predict which door will pay after release?'},
  {id: 'packet-threshold', file: 'followups', revision: 'e6b0cb0e2', rows: ['OW-08'], question: 'How many deposits reached one inlet before counting began?'},
  {id: 'emitter-work', file: 'followups', revision: '79a9f3594', rows: ['OW-01', 'OW-20'], question: 'Can observers identify the signed emitter by spending its payouts?'},
  {id: 'meson-echoes', file: 'followups', revision: '79a9f3594', rows: ['OW-18'], question: 'Can three echo ratios identify two decay products?'},
  {id: 'radiation-work', file: 'followups', revision: 'ff348c844 / 79a9f3594', rows: ['OW-08'], question: 'How much work is lost when an outlet sends a payment to the collector?'},
  {id: 'rail-assignments', file: 'followups', revision: 'ff348c844', rows: ['OW-08'], question: 'Which source supplied each collector payment?'},
  {id: 'late-source-report', file: 'followups', revision: 'ff348c844', rows: ['OW-08'], question: 'What can a listener learn from its first receipt after the release?'},
  {id: 'clocked-work', file: 'followups', revision: 'be46f9d73', rows: ['OW-02', 'OW-26'], question: 'Which work travelled on the return timed by observer 0?'},
  {id: 'charge-turns', file: 'followups', revision: '11f11a1d7 / d1ae70a6d / d410fa55b', rows: ['OW-05', 'OW-06', 'OW-07'], question: 'Does a task funded after a half-turn reveal the target’s charge?'},
  {id: 'peer-period', file: 'followups', revision: 'd1ae70a6d', rows: ['OW-02', 'OW-03', 'OW-26'], question: 'Do three sender ticks predict three receiver ticks?'},
  {id: 'exchanged-sources', file: 'followups', revision: 'e777138b1 / d1ae70a6d / 1298b8ace / a577ba1ae / 75b8240bf', rows: ['OW-01', 'OW-12'], question: 'Can six outlets distinguish a repeated source after the sources exchange places?'},
  {id: 'signed-release', file: 'followups', revision: 'b106bfe35 / fcc5848b1 / 4007c9468 / d410fa55b / 11f11a1d7 / a577ba1ae', rows: ['OW-01', 'OW-02', 'OW-03', 'OW-12', 'OW-20', 'OW-26'], question: 'Can two opposite launch signs be distinguished at the receiver?'},
  {id: 'guide-recoil', file: 'followups', revision: '112575307 / d410fa55b / 75b8240bf / e777138b1 / 1f20b6e07 / dded16a70', rows: ['OW-02'], question: 'Can three guide probes establish a two-product recoil?'},
  {id: 'receiver-work', file: 'followups', revision: 'c950a028c / d410fa55b / 11f11a1d7 / a577ba1ae', rows: ['OW-20', 'OW-23', 'OW-29'], question: 'Can single receivers predict which of three will collect?'},
  {id: 'signed-boundary', file: 'followups', revision: 'cc02f2110', rows: ['OW-01', 'OW-12', 'OW-20'], question: 'Which signals keep their sign?'},
  {id: 'optical-product', file: 'followups', revision: '046e46a28', rows: ['OW-01', 'OW-12'], question: 'Can P detect D separately from its partner?'},
  {id: 'optical-payout', file: 'followups', revision: '0aea8b358', rows: ['OW-01', 'OW-12'], question: 'Can P tell what D kept?'},
  {id: 'catch-halves', file: 'followups', revision: '8e6cc0c21 / 729a491f0', rows: ['OW-01', 'OW-12'], question: 'Can two equal readings copy one deposit?'},
  {id: 'three-listeners', file: 'followups', revision: 'd6771ed62', rows: ['OW-01', 'OW-12'], question: 'Which answers survive a change of listener?'},
  {id: 'remote-listener', file: 'followups', revision: '7379f2c35', rows: ['OW-01', 'OW-12'], question: 'When does O lose the shared reading?'},
  {id: 'rest-pair', file: 'followups', revision: '25c8b0a12', rows: ['OW-02'], question: 'How much work can two resting captures supply?'},
  {id: 'nucleon-work-resolution', file: 'followups', revision: '267ac2592', rows: ['OW-14', 'OW-15'], question: 'Can the work meter distinguish the two nucleon masses?'},
  {id: 'x-return-work', file: 'followups', revision: '267ac2592', rows: ['OW-02', 'OW-30'], question: 'Can an optical catch pay for a return?'},
  {id: 'x-hold-clock', file: 'followups', revision: 'f936b551c', rows: ['OW-02', 'OW-03'], question: 'How long does X keep a catch on B’s clock?'},
  {id: 'reversed-work-charge', file: 'followups', revision: 'cadbef13d', rows: ['OW-01', 'OW-02', 'OW-20'], question: 'Can a change of outlet look like half a unit?'},
  {id: 'same-axis-return', file: 'followups', revision: 'cadbef13d', rows: ['OW-07'], question: 'Who receives a full turn about the same axis?'},
  {id: 'x-guide-grant', file: 'followups', revision: 'cadbef13d', rows: ['OW-02', 'OW-30'], question: 'Which grant paid for the return?'},
  {id: 'x-two-clock-reports', file: 'followups', revision: 'cadbef13d', rows: ['OW-02', 'OW-03'], question: 'What can R time from two received reports?'},
  {id: 'same-inlet-237', file: 'followups', revision: '743ea4faf', rows: ['OW-04', 'OW-07'], question: 'Can two paths give the same paid receipt?'},
  {id: 'eight-shell-preparation', file: 'followups', revision: '5f86a8c9a', rows: ['OW-04'], question: 'Can seven shell settings predict the eighth-payment hits?'},
  {id: 'signed-pulse-237', file: 'followups', revision: '5f86a8c9a', rows: ['OW-01', 'OW-20'], question: 'What changes the work measured at 237?'},
  {id: 'reflected-flight-race', file: 'followups', revision: 'd55f1199d', rows: ['OW-02', 'OW-30'], question: 'Did the return from X slow the probe?'},
  {id: 'paired-front-clocks', file: 'followups', revision: 'd55f1199d', rows: ['OW-21'], question: 'Which count could a moving clock use?'},
  {id: 'reciprocal-loop-work', file: 'followups', revision: 'f11e5b592', rows: ['OW-05'], question: 'What survives a reversed circuit?'},
  {id: 'radar-clock-optical-return', file: 'followups', revision: 'f11e5b592', rows: ['OW-02', 'OW-30'], question: 'Can W time the return from X on its own clock?'},
  {id: 'hydrogen-band-weights', file: 'followups', revision: 'f11e5b592', rows: ['OW-31'], question: 'How much optical signal falls where hydrogen predicts?'},
  {id: 'two-outlet-meters', file: 'followups', revision: 'adb0666a1', rows: ['OW-01', 'OW-12', 'OW-20'], question: 'Do two outlet meters agree after sharing a unit?'},
  {id: 'two-catcher-work', file: 'followups', revision: 'adb0666a1', rows: ['OW-16', 'OW-22', 'OW-31'], question: 'Where did the apparent binding work go?'},
  {id: 'common-source-catcher', file: 'followups', revision: 'adb0666a1', rows: ['OW-07', 'OW-16', 'OW-31'], question: 'Can a catcher identify where a pair started?'},
  {id: 'frequency-selected-orbitals', file: 'followups', revision: '9c0436706', rows: ['OW-31'], question: 'Does changing one drive prepare a different orbital?'},
  {id: 'third-mark-work', file: 'followups', revision: '9c0436706', rows: ['OW-03', 'OW-30', 'OW-31'], question: 'Which signal reaches the observer first on its third and fourth return?'},
  {id: 'recurring-work-clock', file: 'followups', revision: '9c0436706', rows: ['OW-03'], question: 'What happens within one tick at the receiver?'},
  {id: 'spatial-band-tag', file: 'followups', revision: 'd9c117eb0', rows: ['OW-31'], question: 'Which optical band can two radial taps identify?'},
  {id: 'polarization-herald', file: 'followups', revision: '4980b7ee0', rows: ['OW-29'], question: 'Does deciding before the analyzer change the answer?'},
  {id: 'repeated-pair-sources', file: 'followups', revision: '4980b7ee0', rows: ['OW-07', 'OW-16', 'OW-31'], question: 'Which two homes repeatedly released the work?'},
  {id: 'reciprocal-bond-charge', file: 'followups', revision: '936147d24', rows: ['OW-01', 'OW-12', 'OW-20'], question: 'Does a moving unit keep the same work response when the drive reverses?'},
  {id: 'heralded-branch-coincidence', file: 'followups', revision: '936147d24', rows: ['OW-08', 'OW-29', 'OW-31'], question: 'Can an early branch report predict both counters’ work?'},
  {id: 'single-shot-release-sites', file: 'followups', revision: 'e34952126', rows: ['OW-07', 'OW-16', 'OW-31'], question: 'Where did two grants enter on this one shot?'},
  {id: 'restored-pair-work', file: 'followups', revision: '1bdd97dec', rows: ['OW-16', 'OW-31'], question: 'What does a pair pay after the ring is restored?'},
  {id: 'free-mode-dispersion', file: 'followups', revision: '1ecc52321', rows: ['OW-30', 'OW-31'], question: 'Does a fourth free chamber wave keep the same mass?'},
  {id: 'central-source-approach', file: 'followups', revision: 'cae4b6574', rows: ['OW-31'], question: 'When can a central source change the path of a probe?'},
  {id: 'free-flight-spatial-response', file: 'followups', revision: 'cae4b6574', rows: ['OW-30'], question: 'Is the free flight’s trail a wavelength?'},
  {id: 'calibrated-circuit-caught-unit', file: 'followups', revision: '8116512f7 / 3f8e81e15', rows: ['OW-01'], question: 'Does the signed circuit fix the charge of a caught unit?'},
  {id: 'boundary-stock-work-unit', file: 'followups', revision: '73f3c8908', rows: ['OW-01'], question: 'What work can one grant buy across the bounded patch?'},
  {id: 'long-wave-motion', file: 'followups', revision: 'de657a301', rows: ['OW-02', 'OW-30'], question: 'Can two standing waves predict the motion of a released packet?'},
  {id: 'signed-source-work', file: 'followups', revision: 'a6aa92eb1', rows: ['OW-01', 'OW-02', 'OW-20'], question: 'Who can spend the catch after the source reverses?'},
  {id: 'local-work-optical-lines', file: 'followups', revision: 'a6aa92eb1', rows: ['OW-31'], question: 'Can local work predict the next two optical lines?'},
  {id: 'binding-source-rank', file: 'followups', revision: 'de657a301', rows: ['OW-31'], question: 'How many independent changes does the binding source cause?'},
  {id: 'three-arm-charge', file: 'followups', revision: 'de657a301', rows: ['OW-01'], question: 'Can three matched paths compare one daughter with two charge standards?'},
  {id: 'two-return-clocks', file: 'followups', revision: 'ce8c3927b', rows: ['OW-03', 'OW-31'], question: 'Can two observers read regular returns from the same release?'},
  {id: 'recurring-source-turn', file: 'followups', revision: 'ce8c3927b', rows: ['OW-31'], question: 'Can a source change later probes after their earlier trails agree?'},
  {id: 'one-turn-endpoints', file: 'followups', revision: 'ce8c3927b', rows: ['OW-20', 'OW-31'], question: 'Can one local turn change twelve detectors?'},
  {id: 'two-paid-phase-settings', file: 'followups', revision: 'ce8c3927b', rows: ['OW-01'], question: 'Can a late observer compare two three-position settings?'},
  {id: 'continuing-source-work-balance', file: 'followups', revision: '3b13c5698', rows: ['OW-31'], question: 'Can the first excess of three receipts persist on a continuing source?'},
  {id: 'three-tick-ring-work', file: 'followups', revision: 'f8f97d0fd', rows: ['OW-30'], question: 'What can two sellers predict in three ticks?'},
  {id: 'measured-separation-price', file: 'followups', revision: 'f8f97d0fd', rows: ['OW-31'], question: 'What does it cost to move the packet outside?'},
  {id: 'source-separation-work', file: 'followups', revision: 'f8f97d0fd', rows: ['OW-16', 'OW-31'], question: 'Where is the work while the deposits are apart?'},
  {id: 'reflected-single-pulses', file: 'followups', revision: '3a6d1395b', rows: ['OW-29', 'OW-30'], question: 'Does the early signal reverse with the guide?'},
  {id: 'three-catcher-reciprocity', file: 'followups', revision: '3a6d1395b', rows: ['OW-29', 'OW-30'], question: 'Can reciprocal routing predict the sixth arrival time?'},
  {id: 'pair-release-return', file: 'followups', revision: 'aa4450987', rows: ['OW-16', 'OW-31'], question: 'Can two separated deposits trigger a return that either alone misses?'},
  {id: 'single-parent-products', file: 'followups', revision: 'c7cda2918', rows: ['OW-01'], question: 'Can a single parent prepare two separately testable products?'},
  {id: 'ask-after-matched-arrival', file: 'followups', revision: 'c7cda2918', rows: ['OW-29', 'OW-30'], question: 'Can a catcher identify two identical arrivals by asking a relay?'},
  {id: 'continuing-catcher-pulses', file: 'followups', revision: 'ca4e6619e', rows: ['OW-30', 'OW-31'], question: 'Does a catcher remember its first arrival?'},
  {id: 'pair-return-job-price', file: 'followups', revision: 'ca4e6619e', rows: ['OW-16', 'OW-31'], question: 'Who can spend the extra return at 389?'},
  {id: 'returned-charge-commands', file: 'followups', revision: '97735f3eb', rows: ['OW-01', 'OW-12'], question: 'Who can tell which paid command came first?'},
  {id: 'two-source-spatial-modes', file: 'followups', revision: '97735f3eb', rows: ['OW-31'], question: 'When does a second spatial work mode appear?'},
  {id: 'guide-capture-clock', file: 'followups', revision: '18519f7df', rows: ['OW-31'], question: 'Which return pays the central catcher on its third contact?'},
  {id: 'weak-flip-repeat', file: 'followups', revision: '2cc7d477a', rows: ['OW-01'], question: 'Which sign flip survives a second turn?'},
  {id: 'courier-order-phase', file: 'followups', revision: '45f081773', rows: ['OW-01', 'OW-12'], question: 'What can the neighbours remember during a phase test?'},
  {id: 'priced-antipodal-source', file: 'followups', revision: '45f081773', rows: ['OW-11'], question: 'Can the source ports verify a two-to-one work ratio?'},
  {id: 'pair-return-work', file: 'followups', revision: '9814edc0e', rows: ['OW-01'], question: 'What can a local job reveal after a paired loop?'},
  {id: 'screen-sweep-winding', file: 'followups', revision: '9814edc0e', rows: ['OW-01'], question: 'Can a full sweep distinguish odd and even winding?'},
  {id: 'paid-contour-reporter', file: 'followups', revision: 'fdd05330b', rows: ['OW-01'], question: 'Can a separate reporter identify the paid contour?'},
  {id: 'single-grant-double-lap', file: 'followups', revision: 'fdd05330b', rows: ['OW-01'], question: 'When does a single grant make two laps?'},
  {id: 'odd-connector-return', file: 'followups', revision: '7f91ca85b', rows: ['OW-01'], question: 'Can the opposite-lane tour return on one grant?'},
  {id: 'localized-turn-work', file: 'followups', revision: '3e80782e2', rows: ['OW-31'], question: 'Does a local return lower the price at a distance?'},
  {id: 'two-copy-phase-control', file: 'followups', revision: '9d2b17962', rows: ['OW-01', 'OW-12'], question: 'Can two copies reveal a phase?'},
  {id: 'late-tour-report', file: 'followups', revision: '9d2b17962', rows: ['OW-01'], question: 'Can a later payment reveal which tour was prepared?'},
  {id: 'two-register-pair-count', file: 'followups', revision: '9d2b17962', rows: ['OW-01'], question: 'Can two independent routes imitate a pair coincidence?'},
  {id: 'portable-packet-charge', file: 'followups', revision: '061a8487a', rows: ['OW-01'], question: 'Can sign and work alone define the charge of a travelling packet?'},
  {id: 'remote-return-counts', file: 'followups', revision: '0e1a6d154', rows: ['OW-20', 'OW-31'], question: 'How far does a local return change the arrival count?'},
  {id: 'packet-two-catcher-calibration', file: 'followups', revision: 'f1bd5a328', rows: ['OW-01'], question: 'Which charge reading returns with the packet?'},
  {id: 'two-shop-packet', file: 'followups', revision: 'f1bd5a328', rows: ['OW-01'], question: 'What does the same delivery cost after a return?'},
  {id: 'ordered-half-turn-guides', file: 'followups', revision: 'dfb339add', rows: ['OW-07'], question: 'Which register receives the grant when two half-turns are reversed?'},
  {id: 'six-observer-ranges', file: 'followups', revision: 'cd6157c40', rows: ['OW-20'], question: 'Can five stations predict what the sixth will read?'},
  {id: 'work-ruler-catcher-prices', file: 'followups', revision: '3dba4f1ae', rows: ['OW-20', 'OW-26'], question: 'Can fifteen range readings price a job at another station?'},
  {id: 'clocked-target-work', file: 'followups', revision: '3dba4f1ae', rows: ['OW-03', 'OW-30'], question: 'Does the moving target carry the work later priced at rest?'},
  {id: 'two-optical-catches', file: 'followups', revision: 'ca5ace46e', rows: ['OW-02', 'OW-09'], question: 'What can the other optical catch pay?'},
  {id: 'reference-sign', file: 'followups', revision: 'c2a3dafe3', rows: ['OW-12', 'OW-14', 'OW-20'], question: 'Can two measured source pairs predict a third?'},
  {id: 'flight-clocks', file: 'followups', revision: 'f71865347', rows: ['OW-02', 'OW-03', 'OW-15', 'OW-16', 'OW-30'], question: 'Can a station predict when the moving excess will leave on its own clock?'},

];

export const views = [
  {
    name: 'openwave', module: './level-view-openwave.js', css: ['level-view-openwave.css'],
    title: 'OpenWave evidence replays', tests: ['tools/openwave-test.mjs', 'tools/openwave-browser.py'],
    entries: openwaveCases.map(({id, file, group = '2a', rows, question, revision = file === 'followups' ? 'aea7d139b' : '1e1aeb234'}) => ({
      group, params: {experiment: id}, rows, question,
      source: 'Candidate evidence · ' + revision,
    })),
  },
  {
    name: 'settle', module: './level-view-settle.js', css: [], tests: ['tools/level-indexed-test.mjs', 'tools/level-browser.py'],
    title: 'Large Defect Collider',
    entries: [
      {group: '2a', params: {experiment: 'flight', arm: 'single', seed: 1477},
        question: 'Do the next ports in Ada’s and Bea’s books fit one unit released at Ada?',
        links: [['One release', {experiment: 'flight', arm: 'single', seed: 1477}], ['Two releases', {experiment: 'flight', arm: 'double', seed: 1477}],
          ['No release', {experiment: 'flight', arm: 'blank', seed: 1477}]]},
      {group: '2a', params: {experiment: 'flight', arm: 'single', seed: 64018},
        question: 'At her credit 3, does Ada’s confirmed return tell one release from two?',
        links: [['One release', {experiment: 'flight', arm: 'single', seed: 64018}], ['Two releases', {experiment: 'flight', arm: 'double', seed: 64018}]]},
      {group: '2a', params: {experiment: 'flight', arm: 'single', seed: 64032, observer: 'Bea'},
        question: 'Does the stamp on Bea’s direct receipts rule out a second launch at Ada?',
        links: [['One release', {experiment: 'flight', arm: 'single', seed: 64032, observer: 'Bea'}],
          ['Two at Ada', {experiment: 'flight', arm: 'double', seed: 64032, observer: 'Bea'}],
          ['Second far away', {experiment: 'flight', arm: 'remote', seed: 64032, observer: 'Bea'}]]},
      {group: '2a', params: {experiment: 'sphere', arm: 'single'}, question: 'Does the same test work on a whole sphere of 5,120 homes?',
        links: [['One release', {experiment: 'sphere', arm: 'single'}], ['Two releases', {experiment: 'sphere', arm: 'double'}],
          ['No release', {experiment: 'sphere', arm: 'blank'}]]},
      {group: '2a', params: {experiment: 'boundary', arm: 'ordinary'},
        question: 'At which entry can Ada tell a patch of radius 50 from one of radius 150?',
        links: [['Radius 50', {experiment: 'boundary', arm: 'ordinary'}], ['Radius 150', {experiment: 'boundary', arm: 'wide'}]],
        runs: ['LIR-01-PATCH-202', 'LIR-01-PATCH-R50-R150']},
      {group: '2b', params: {experiment: 'neighbours', arm: 'ordinary'}, question: 'How do Ada and Bea come to agree on the marks they hold?',
        links: [['Ordinary', {experiment: 'neighbours', arm: 'ordinary'}], ['Mute source 4', {experiment: 'neighbours', arm: 'control'}]],
        runs: ['LIR-01-WHOLE-L0-PLACEMENT-12']},
      {group: '2b', params: {experiment: 'deadline', arm: 'ordinary'}, question: 'Does Ada hold Bea’s confirmation by her tick 80?',
        links: [['Ordinary', {experiment: 'deadline', arm: 'ordinary'}], ['Reverse priority', {experiment: 'deadline', arm: 'control'}]],
        runs: ['LIR-01-WHOLE-L4', 'LIR-01-WHOLE-L4-REVERSE-PRIORITY']},
      {group: '2b', params: {experiment: 'receipt', arm: 'ordinary'}, question: 'Did Bea keep the same original as Ada?',
        links: [['Ordinary', {experiment: 'receipt', arm: 'ordinary'}], ['Mute source 4', {experiment: 'receipt', arm: 'control'}]],
        runs: ['LIR-01-PATCH-202', 'LIR-01-PATCH-202-MUTE-FIFTH']},
    ],
  },
  {
    name: 'replay', module: './level-view-replay.js', css: ['level-view-replay.css'], tests: ['tools/level-view-replay-test.mjs'],
    title: 'Replay a stored history',
    options: query => ({base: query.get('base') || undefined, everyRun: query.has('every')}),
    entries: [
      {group: '1', question: 'Does this browser settle each published run to the same bytes?',
        runs: ['LIR-01-WHOLE-L0', 'LIR-01-WHOLE-L1', 'LIR-01-WHOLE-L2', 'LIR-01-WHOLE-L3', 'LIR-01-WHOLE-L4', 'LIR-01-WHOLE-L5',
          'LIR-01-WHOLE-L4-REVERSE-PRIORITY', 'LIR-01-WHOLE-L0-PLACEMENT-12', 'LIR-01-PATCH-202', 'LIR-01-PATCH-202-MUTE-FIFTH']},
    ],
  },
  {
    name: 'ports', module: './level-view-ports.js', css: ['level-view-ports.css'], tests: ['tools/level-view-ports-test.mjs'],
    title: 'The cell with twelve ports',
    entries: [
      {group: '1', question: 'What does an instrument installed in the cell do with its twelve ports?', source: 'Computed in this browser'},
    ],
  },
  {
    name: 'hands', module: './level-view-hands.js', css: page, tests: ['tools/level-hands-test.mjs', 'tools/level-hands-browser.py'],
    title: 'A meeting at Ada',
    entries: [
      {group: '1', question: 'Where are the extra units, read from the hands of all books after settlement?'},
    ],
  },
  {
    name: 'reserve', module: './level-view-reserve.js', css: [...page, 'level-reserve.css'], tests: ['tools/level-reserve-browser.py'],
    title: 'The reserve at 1577',
    entries: [
      {group: '1', question: 'What stays at observer 1577 after it pays its three neighbours?',
        runs: ['LIR-01-PATCH-202', 'LIR-01-PATCH-SOURCES']},
    ],
  },
  {
    name: 'donor', module: './level-view-donor.js', css: [...page, 'level-donor.css'], tests: ['tools/level-donor-browser.py'],
    title: 'Two clocks at the donor threshold',
    entries: [
      {group: '2a', question: 'How many credits lie between two numbered payments on each of two clocks?',
        runs: ['LIR-01-PATCH-202', 'LIR-01-PATCH-DOSE', 'LIR-01-PATCH-SOURCES']},
    ],
  },
  {
    name: 'occupation', module: './level-view-occupation.js', css: [...page, 'level-occupation.css'], tests: ['tools/level-occupation-browser.py'],
    title: 'Two payments at observer 1230',
    entries: [
      {group: '2a', question: 'Which source reached which exit at observer 1230?', runs: ['LIR-01-PATCH-SOURCES']},
    ],
  },
  {
    name: 'funded', module: './level-view-funded.js', css: [...page, 'level-funded.css'], tests: ['tools/level-funded-browser.py'],
    title: 'When does observer 1585 hear from 1712?',
    entries: [
      {group: '2a', question: 'On which of its own credits does observer 1585 hear from 1712?', runs: ['LIR-01-FUNDED-HEARING']},
    ],
  },
  {
    name: 'clocks', module: './level-view-clocks.js', css: [...page, 'level-volume.css', 'level-clocks.css'], tests: ['tools/level-clocks-browser.py'],
    title: 'Two clocks on one payment',
    entries: [
      {group: '2a', question: 'Do the two clocks on one payment repeat the same sequence?', runs: ['LIR-01-ONE-RELEASE-TWO-CLOCKS']},
    ],
  },
  {
    name: 'volume', module: './level-view-volume.js', css: [...page, 'level-volume.css'], tests: ['tools/level-volume-browser.py'],
    title: 'The fifth observer’s book',
    entries: [
      {group: '2a', question: 'Can four boundary counts predict how many payments reach observer 28?', runs: ['LIR-01-FOUR-COUNT-VOLUME']},
    ],
  },
  {
    name: 'sources', module: './level-view-sources.js', css: [...page, 'level-sources.css'], tests: ['tools/level-sources-browser.py', 'tools/level-sources-check.mjs'],
    title: 'Where did the signal start?',
    entries: [
      {group: '2a', question: 'Which funding sites fit the counts at Ada’s and Bea’s doors?', bank: 'LIR-01-HIDDEN-LANE'},
    ],
  },
  {
    name: 'hilbert', module: './level-view-hilbert.js', css: ['level-view-hilbert.css'], tests: ['tools/level-view-hilbert-test.mjs'],
    title: 'A Hilbert-space description from recorded counts',
    entries: [
      {group: '2a', question: 'How does Ada build a description with two complex coordinates from her counts?',
        source: 'Computed in this browser'},
    ],
  },
  {
    name: 'order', module: './level-view-order.js', css: ['level-view-order.css'], tests: ['tools/level-view-order-test.mjs'],
    title: 'The causal order rebuilt from books',
    entries: [
      {group: '2b', params: {screen: 'neighbours'}, question: 'Which order of events does each book fix, alone and pooled?',
        runs: ['LIR-01-WHOLE-L0-PLACEMENT-12']},
      {group: '2b', params: {screen: 'deadline'}, question: 'Does the pooled order survive a reversed receiving priority?',
        runs: ['LIR-01-WHOLE-L4', 'LIR-01-WHOLE-L4-REVERSE-PRIORITY']},
      {group: '2b', params: {screen: 'receipt'}, question: 'Which first report reaches Bea in the region of 3,226 homes?',
        runs: ['LIR-01-PATCH-202']},
    ],
  },
  {
    name: 'sharing', module: './level-view-sharing.js', css: ['level-view-sharing.css'], tests: ['tools/level-view-sharing-test.mjs'],
    title: 'How an observer’s book grows',
    entries: [
      {group: '2b', question: 'How does a book grow until every observer holds every original?', runs: ['SHARING-WHOLE-L4']},
    ],
  },
  {
    name: 'reunion', module: './level-view-reunion.js', css: [...page, 'level-reunion.css'], tests: ['tools/level-reunion-browser.py'],
    title: 'Two paths meet again',
    entries: [
      {group: '2b', question: 'Which of two paths reaches observer 28 first, in 28’s own book?', bank: 'LIR-01-WHOLE-L0'},
    ],
  },
  {
    name: 'scattering', module: './level-view-scattering.js', css: [...page, 'level-volume.css', 'level-clocks.css'],
    tests: ['tools/level-scattering-browser.py', 'tools/level-tree-flight-browser.py'],
    title: 'Which outlet stayed quiet?',
    entries: [
      {group: '2a', question: 'Which of six outlets stayed quiet, read from the paid reports in Ada’s or Bea’s book?',
        links: [['Unit withheld at 32', {trial: 'withheld'}], ['All six funded', {trial: 'full'}], ['Extra unit at 32', {trial: 'overfill'}],
          ['Changed report', {trial: 'changed'}], ['6,480 five-source trials', {trial: 'orbit'}]],
        runs: ['LIR-01-SIX-PORT-SCATTERING']},
      {group: '2a', hash: 'boundary-memory', runs: ['LIR-01-SIX-PORT-SCATTERING'],
        question: 'Which three stations supplied the units, read from the first payments of six boundary stations?'},
      {group: '2b', hash: 'tree-flight', runs: ['LIR-01-SIX-PORT-SCATTERING'],
        question: 'Which route does one unit released at station 21 take, matched payment by payment across the books?'},
    ],
  },
  {
    name: 'folded', module: './level-view-folded.js', css: [...page, 'level-folded.css'], tests: ['tools/level-reunion-browser.py'],
    title: 'Ada’s returns on the folded chart',
    entries: [
      {group: '2b', question: 'Which chart of Ada’s neighbourhood fits her two direct returns?', runs: ['LIR-01-PATCH-202']},
    ],
  },
  {
    name: 'dimension', module: './level-view-dimension.js', css: ['level-view-dimension.css'],
    tests: ['tools/level-view-dimension-test.mjs'], title: 'Ten pairs of first payments',
    entries: [
      {group: '2b', question: 'Which flat charts and which surface hold the pairs of first payments that Ada and Bea share?',
        links: [['Sphere of size 1', {domain: 'sphere1'}], ['Sphere of size 2', {domain: 'sphere2'}], ['Region of the sphere of size 202', {domain: 'region'}]],
        runs: ['LIR-01-UNLABELLED-SURVEY', 'LIR-01-WHOLE-L1', 'LIR-01-WHOLE-L2', 'LIR-01-PATCH-202']},
    ],
  },
];

export function viewNamed(name) {
  return views.find(view => view.name === (name || 'settle')) ?? null;
}

// Options of a view from the query of the page.
export function optionsOf(view, query) {
  if (view.options) return view.options(query);
  return Object.fromEntries([...query].filter(([key]) => key !== 'view'));
}

// The address of one entry, relative to the folder of the site. A hash names a section of the view.
export function entryHref(view, entry = {}) {
  const query = new URLSearchParams();
  if (view.name !== 'settle') query.set('view', view.name);
  for (const [key, value] of Object.entries(entry.params ?? {})) query.set(key, value);
  const text = query.toString();
  return './' + (text ? '?' + text : '') + (entry.hash ? '#' + entry.hash : '');
}
