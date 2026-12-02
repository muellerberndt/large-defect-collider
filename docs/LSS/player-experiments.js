// Each entry names the archived preparation, its original instrument and the records
// supporting its journal text. A component is a group of connected strict seams.
// An offset names a native observer in the released board chart.
function wideOpening(level, center, cells, reports, lastArrival) {
  const board='l'+level;
  const number=n=>n.toLocaleString('en-US');
  return {
    id:'level-'+level+'-wide-opening', board:board.toUpperCase(), category:'Opening', group:'opening',
    title:'The wide opening on Level '+level,
    href:'observer-volume.html?board='+board, suiteFiles:['player-context/'+board+'-origins.json.gz'],
    kind:'archive', offset:center, screenSpec:{centerOffset:center}, defaultZoom:0.08,
    scope:'104 gateway hops · central journal versions 0–128',
    summary:'Watch initial-load reports from a wide native surface cut reach Observer 0.',
    observations:[
      'The cut contains '+number(cells)+' wired observers within 104 gateway hops. Observer 0 recorded the original loads of '+number(reports)+' of them by journal version '+lastArrival+'. The remaining '+number(cells-reports)+' have no matched arrival in this cut through version 128.',
      'The screen lights each origin at its first central receipt. The sphere groups those same receipts by journal version. Shell depth gives the order of arrival. A physical distance and sky bearing require additional measurements.'
    ]
  };
}
function wideRepairs(level,center,strict,quiet,interior) {
  const board='l'+level;
  return {
    id:'level-'+level+'-wide-repairs',board:board.toUpperCase(),category:'Repairs',group:'opening',
    title:'Track formations through seam repairs on Level '+level,
    href:'native-inspection.html?board='+board+'&station='+center,
    suiteFiles:['player-context/manifest.json'],kind:'archive',offset:center,defaultZoom:.08,
    scope:'Native sharp-load law · 104 gateway hops · service ranks',
    summary:'Select a strict formation and follow its two homes through their later primary comparisons.',
    observations:[
      'The Rust repair kernel evolves the measured initial loads in the registered service order. It reproduces '+strict.toLocaleString('en-US')+' strict repairs and '+quiet.toLocaleString('en-US')+' quiet comparisons. Both endpoint receipts agree on every service.',
      'All '+interior.toLocaleString('en-US')+' fully enclosed stations reproduce their settled load. At the edge of the cut a station can meet an exterior neighbor, so each visible appointment there uses its recorded incoming boundary load.',
      'A selectable formation identifies its gateway, birth rank and original partner. The native quiet write restores each single stock to its home. Later appointments show where that comparison was made. A third-station handoff requires the source booking and its own receiver record.'
    ]
  };
}
function protectedEndpoint(level,component) {
  const board='l'+level;
  return {
    id:'level-'+level+'-protected-endpoint',board:board.toUpperCase(),category:'Topology',
    title:'Follow a protected parity endpoint on Level '+level,
    href:'propagation.html?board='+board+'&protocol=travel&survey=apex&radius=2&step=5',
    suiteFiles:['propagation-patches.json'],kind:'instrument',component,
    scope:'Added binary bond registers · moving and parked controls',
    summary:'Follow an odd endpoint as seams change inside two fixed enclosing cuts on a native patch.',
    observations:[
      'Each of 109 observers counts its incident marked bonds. Two fixed boundaries independently count marked bonds that cross them. Steps 4 through 6 give odd parity on both boundaries of the moving arm and even parity in the parked control.',
      'Two successive interior flips move an endpoint while preserving both boundary readings. Each internal bond contributes twice, which proves parity protection under such flips. At step 14 the marked path closes with 14 bonds and zero odd endpoints.',
      'This experiment equips the native patch with binary bond registers and commanded flips. An archived particle assignment needs a co-moving invariant measured on that same original excitation.'
    ]
  };
}
const records = [
  {
    "id": "level-202-opening",
    "title": "The first records on Level 202",
    "category": "Opening",
    "board": "L202",
    "href": "campaign-volume.html?board=l202&view=archive&cut=0",
    "suiteFiles": [
      "volume-apertures.json",
      "observer-volume.json"
    ],
    "summary": "Random initialization on the native screen, as recorded at the central aperture.",
    "observations": [
      "The archived preparation uses seed 2026120202. The recorded aperture contains 126 native observers and 173 gateways around Observer 0. The full Level 202 reporting core contains 13,504,501 observers. Each central entry identifies the station that supplied the original load.",
      "Observer 0 received 126 distinct aperture-origin reports by journal version 12. Each origin lights up at its first recorded arrival. Zooming out reveals 10,210 observers within 82 native gateway hops of the centre. The spherical display continues to use the same 126 aperture reports.",
      "Radial extent follows journal arrival depth in the displayed chart. These receipts establish causal reach. A continuum plasma density and individual particle positions would require additional calibrated readers."
    ],
    "kind": "archive",
    "offset": 1597151118,
    "scope": "Archived initial loads · journal versions",
    "screenSpec": {
      "centerOffset": 1597151118
    },
    "group": "opening"
  },
  wideOpening(202,1597151118,16381,16349,118),
  wideRepairs(202,1597151118,698,20626,16069),
  protectedEndpoint(202,4293383343),
  {
    id:'face-defect-topology', board:'L202', category:'Topology', kind:'instrument',
    title:'Classify the face defect by its loop phase',
    href:'face-defect.html', standalone:true, component:4293383343, offset:1431127797,
    suiteFiles:['face-topology.json','face-defect-replay.json','historical-lepton-readout.json'],
    scope:'Historical prepared register and a blank-collar Reciprocal Seam control on the matched port chart.',
    summary:'Compare a unit probe with a paired probe on the same closed route, then change the winding without changing the flux.',
    observations:[
      'Two equal-length routes around face 4–5–11 distinguish all six supplied centre fluxes. Class 3 gives a minus sign to a unit probe in either direction. The paired probe gives a plus sign, which is also compatible with class 0.',
      'The three historical clock modes share one supplied class-3 flux. On the same chart, the blank-collar Reciprocal Seam stock gives a plus sign around the loop. Opposite launch windings have identical clock spectra on this native preparation.'
    ]
  },
  {
    id:'crowded-gas',board:'L202',category:'Transport',kind:'instrument',
    title:'52 carriers in a crowded gas',
    href:'campaign-dynamics.html?trial=l202-p03-gas-d4-r1-a',
    suiteFiles:['dynamics-campaign.json'],offset:1463828505,
    scope:'Exclusion gas · measured occupations and gateway hops',
    summary:'Watch 52 occupied sites on a 64-observer patch. A carrier can cross a native gateway when its destination is vacant.',
    observations:[
      'Across 81 gateways the booked gas made 1,664 proposals. Observers recorded 262 accepted hops, 1,079 attempts blocked by an occupied destination and 323 idle proposals.',
      'The occupancy readers show where carriers are present. Gateway counts show which transfers were accepted. This many-body instrument supplies site exclusion and stochastic hopping. Its records carry no individual carrier names or mechanical rebound velocities.'
    ]
  },
  {
    id:'tagged-charge-handoff', board:'L202', category:'Excitations', kind:'archive',
    title:'Follow one tagged excitation to its receiver',
    href:'native-inspection.html?board=l202&id=4293383343&source=1431127786&observer=receiver&stage=delivery',
    suiteFiles:['screen-replay/manifest.json'], component:4293383343, offset:1431127786,
    scope:'Named forming seam · original partner · booked third receiver',
    summary:'Track the excitation from its forming seam through primary contacts to a receiver’s weak-component reading.',
    observations:[
      'At rank 1, stations 1431127786 and 1431127797 corroborated a strict repair. At rank 3 the source met station 1431127787 in a quiet primary comparison. That station later recorded the booked weak-component delivery.',
      'The booking and the receiver record identify the handoff. The original partner supplies an independent weak-pair check on matched preparations. Evidence for a subsequent freely moving particle requires another tagged acquisition.'
    ]
  },
  {
    id:'repair-to-observer-0',board:'L202',category:'Repairs',kind:'instrument',
    title:'Follow a seam repair’s effect to Observer 0',
    href:'campaign-catalogue-marker.html?board=l202&variant=0&turns=6&basis=ZZ&panel=formed-slit&phase=0&shot=11',
    suiteFiles:['volume-marker-native.json','volume-marker.json','volume-journal-relays.json'],
    screenSpec:{centerOffset:1597151118},
    scope:'Rank-43 native repair · added optical probe and routed endpoint reports',
    summary:'Execute the forming write, compare pre-repair and formed probes, then follow their named readouts to the central detector.',
    observations:[
      'At rank 43, native reciprocal words 24 and 18 identify a vacancy and a double at the two mouths. The Wasm write yields two singles. Holding the service retains the incoming loads.',
      'With the registered probe, Observer 0 recorded 122 positive outputs in 4,096 pre-repair preparations and 2,035 in 4,096 formed preparations. Driving both ends in the aligned control gave 119 in 4,096 for each preparation.',
      'On the illustrated formed trial, Observer 0 reads its probe output in round 3 and compares both forwarded endpoint signs in round 7. The repair rank and the probe rounds belong to separately recorded stages.'
    ]
  },
  {
    "id": "three-hop-report",
    "playerTimeline": "journal-relay",
    "title": "Follow one report through three gateways",
    "category": "Opening",
    "board": "L202",
    "href": "campaign-custody.html?trial=l202-observer0-custody-report-only-6",
    "suiteFiles": [
      "volume-journal-relays.json",
      "volume-apertures.json",
      "compact-custody.json"
    ],
    "summary": "Follow the original load from observer 1597151114 into the central journal through enrolled gateways.",
    "observations": [
      "Observer 1597151114 recorded load 0. Observer 0 first learned that named reading at version 3 through gateway slot 1. The native enrolment and the recorded ingress certify the route through 1597151117 and 1597151119.",
      "The source keeps its reading. Each neighbour can copy it from the previous version and make its own record available to the next neighbour. The four frames show the finite relay allowed by the certificate. The archive supplies the central first arrival and the reciprocal gateway receipts.",
      "The three material appointments on these wires have dependency ranks 43, 20 and 19 in path order. Their ranks identify the enrolled wires. The report reaches the center in three journal updates. The original instrument includes a separate measurement of whether the charged stock also arrived."
    ],
    "kind": "archive",
    "offset": 1597151118,
    "scope": "Origin-tagged load · enrolled path · certified central receipt",
    "screenSpec": {
      "centerOffset": 1597151118
    },
    "group": "opening"
  },
  {
    "id": "level-202-repairs",
    "title": "First scheduled repairs on Level 202",
    "category": "Opening",
    "board": "L202",
    "href": "native-inspection.html?board=l202&x=21113&y=112658&radius=24",
    "suiteFiles": [
      "native-wiring/manifest.json"
    ],
    "summary": "Quiet and strict reciprocal appointments on the original cut, ordered by native dependency rank.",
    "observations": [
      "Inside the original 126-observer aperture, 153 of its 173 gateways booked a service through rank 43. The paired receipts identify 147 quiet appointments and six strict repairs. A strict repair balances a double load and a vacancy into two singles.",
      "Zooming out exposes the surrounding service records at the selected dependency rank. The count in the corner gives the number of native observers currently in view.",
      "The central journal versions and the native dependency ranks use separate clocks. The service replay carries no measured spherical plasma density."
    ],
    "kind": "archive",
    "offset": 1597151118,
    "scope": "Native gateway receipts · dependency ranks",
    "screenSpec": {
      "centerOffset": 1597151118,
      "archive": true,
      "radius": 6
    },
    "group": "opening"
  },
  {
    "id": "level-13-opening",
    "title": "The first records on Level 13",
    "category": "Opening",
    "board": "L13",
    "href": "campaign-volume.html?board=l13&view=archive&cut=0",
    "suiteFiles": [
      "volume-apertures.json",
      "observer-volume.json"
    ],
    "summary": "Random initialization on the native screen, as recorded at the central aperture.",
    "observations": [
      "The archived preparation uses seed 2026120113. Each station reports its initial integer load when its record reaches Observer 0.",
      "Observer 0 received 124 distinct aperture-origin reports by journal version 13. Each origin lights up at its first recorded arrival. Zooming out reveals 10,080 observers within 89 native gateway hops of the centre, using records from adjoining Level 13 shards. The spherical display follows the original 124 aperture reports.",
      "Radial extent follows journal arrival depth in the displayed chart. These receipts establish causal reach. A continuum plasma density and individual particle positions would require additional calibrated readers."
    ],
    "kind": "archive",
    "offset": 0,
    "scope": "Archived initial loads · journal versions",
    "screenSpec": {
      "centerOffset": 0
    },
    "group": "opening"
  },
  wideOpening(13,0,13729,13681,120),
  wideRepairs(13,0,591,17329,13468),
  protectedEndpoint(13,1719147),
  {
    "id": "level-13-repairs",
    "title": "First scheduled repairs on Level 13",
    "category": "Opening",
    "board": "L13",
    "href": "native-inspection.html?board=l13&x=3070&y=1&radius=24",
    "suiteFiles": [
      "native-wiring/manifest.json"
    ],
    "summary": "Quiet and strict reciprocal appointments on the original cut, ordered by native dependency rank.",
    "observations": [
      "The original close-up at the corner of the first released shard contains 16 stations and 18 gateways. Through rank 38, their paired receipts identify 13 quiet appointments and two strict repairs. A strict repair balances a double load and a vacancy into two singles.",
      "The central journal versions and the native dependency ranks use separate clocks. The service replay carries no measured spherical plasma density."
    ],
    "kind": "archive",
    "offset": 0,
    "scope": "Native gateway receipts · dependency ranks",
    "screenSpec": {
      "centerOffset": 0,
      "archive": true,
      "radius": 6
    },
    "group": "opening"
  },
  {
    "id": "birth-herald",
    "title": "Form a stationary charge from a catalogued repair",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4293383343&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald.json"
    ],
    "summary": "Move one original stock inward through a real internal seam. Read the compact-mode detector and weigh the accepted and rejected preparations separately.",
    "observations": [
      "The source accepted 5,543 of 32,768 inward-swapped births. Accepted stocks gave 3.02556 exchange units and an independent clock of 3.00266. The untreated source accepted zero.",
      "All 621,942 indexed addresses met the geometrical premises of the one-sixth conversion theorem on this preparation."
    ],
    "kind": "instrument",
    "scope": "One full internal swap · measured local formation",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "compact-energy",
    "title": "Weigh a charge inside one observer",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-compact.html?trial=l202-4293383343-compact-5-open-compact-a-60",
    "suiteFiles": [
      "compact-campaign.json"
    ],
    "summary": "Open all available native seams. Compare a stationary charged mode’s independently counted exchange energy and clocked return.",
    "observations": [
      "The short clock read 2.99987 [2.99797, 3.00176] per exposure. The late work reading was 2.99927 [2.95671, 3.04182] exchange units. The compact charge stayed home in all 3,735,552 terminal surveys.",
      "Three preparations on this footprint gave 2.24544 bits of initial port-position entropy and zero ongoing strict repairs, yet their energies were 3.01306, 1.66254 and 2.49188 exchange units."
    ],
    "kind": "instrument",
    "scope": "Full echosahedral contacts · 552 measured ports",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "strict-birth-energy",
    "title": "Weigh the pair written by a strict repair",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-compact.html?trial=l202-4293383343-birth-5-open-birth-singlet-4",
    "suiteFiles": [
      "birth-campaign.json"
    ],
    "summary": "Weigh the new weak singlet at its actual forming mouth. Follow both native cells and compare the energy after one endpoint is read.",
    "observations": [
      "The singlet gave 3.51025 [3.46770, 3.55281] exchange units and 16,384 antisymmetric returns in 16,384 trials. By exposure four, 1,537 charge surveys found it outside both forming cells.",
      "Recording one endpoint produced 2.99591 exchange units. The symmetric preparation produced 2.48877 with the same initial sharp-port histogram."
    ],
    "kind": "instrument",
    "scope": "Matched singlet, measured endpoint and symmetric preparations",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "birth-recoil",
    "title": "Kick the pair at its forming seam",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-birth-recoil.html?trial=l202-4293383343-birth-kick-singlet-open-0.4-0.25",
    "suiteFiles": [
      "birth-recoil.json"
    ],
    "summary": "Apply opposite phase impulses. Compare the change in signed gateway current with independent charge arrivals in the receiving native cell.",
    "observations": [
      "Opposed pulses gave a 0.79556-radian phase difference, a −0.39040 oriented current difference and a ratio of −2.03782 [−2.17772, −1.90552]. Independent receiving-cell counts were 71,349 and 59,140.",
      "This instrument measures phase per unit of native current. Converting that reading to a rest mass requires an independent mechanical impulse and same-tag energy calibration."
    ],
    "kind": "instrument",
    "scope": "Phase kick · local recoil response",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "compact-gradient",
    "title": "Push a confined charge",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-flat.html?board=l202&id=4293383343&field=up&kind=balanced",
    "suiteFiles": [
      "compact-recoil.json"
    ],
    "summary": "Vary the potential from cell to cell. Compare the accumulated relative phase with a receiving-cell charge survey.",
    "observations": [
      "A potential gradient between native cells shifted the relative phase of two compact occupations. Each compact charge stayed in its original cell under the scalar drive."
    ],
    "kind": "instrument",
    "scope": "Driven compact doublet · free bright-stock control",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    id:'tagged-source-position',board:'L202',category:'Holography',kind:'instrument',
    title:'Locate one tagged source in the observer’s volume',
    href:'campaign-volume.html?case=l202-parked-000&frame=0',
    suiteFiles:['volume-apertures.json','volume-campaign.json'],screenSpec:{centerOffset:1597151118},
    summary:'Match a stationary reference emitter on a catalogued forming seam to the range and bearing inferred from returned aperture readings.',
    observations:[
      'The emitter is mounted at native observer 1597150810 on Level 202 footprint 4791452431. Gold A identifies its station and the compatible volume reading on this single-source preparation.',
      'In the first acquisition, nine returned detector records put the emitter at 3.79 guide units, with a range interval of 2.91–4.31 and a bearing cone of half-angle 86.1°. The cone shows how much direction remains unresolved.',
      'At each detector, the emitter changes the probability of a binary reading. Observer 0 fits the returned counts against reference-lamp measurements. This apparatus models that detector response directly. Locating the original excitation requires a spatial readout coupled to that excitation.'
    ],scope:'Parked reference emitter · independently calibrated aperture · guide units'
  },
  {
    "id": "resolved-source-motion",
    "title": "Two sources across five spatial readings",
    "category": "Holography",
    "board": "L202",
    "href": "campaign-volume-pair.html?board=l202&epoch=0&second=1",
    "suiteFiles": [
      "volume-pair.json",
      "volume-pair-routes.json"
    ],
    "summary": "Five complete measurements from the central aperture show the ranges and bearings of two prepared sources.",
    "observations": [
      "Each frame uses the final received detector records for one acquisition epoch. The screen highlights the native stations that contributed during that acquisition. The first epoch resolves ranges near 2.25 and 7.75 guide units. By the middle epoch the two ranges agree within the measurement resolution, and their angular assignment is ambiguous.",
      "The final epoch resolves the near and far sources again with their bearings exchanged. The replay displays five measured configurations. It supplies no intermediate particle trajectory."
    ],
    "kind": "instrument",
    "scope": "Completed spatial fits · five acquisition epochs",
    "screenSpec": {
      "centerOffset": 1597151118
    },
    "playerTimeline": "resolved-epochs"
  },
  {
    "id": "two-moving-sources",
    "title": "Resolve two moving sources in a sphere",
    "category": "Holography",
    "board": "L202",
    "href": "campaign-volume-pair.html?board=l202&epoch=0&second=1",
    "suiteFiles": [
      "volume-pair.json"
    ],
    "summary": "Acquire their bearings and ranges on the same aperture. Follow the sources through a coincident range and read how a quadrupole can distinguish two compatible skies.",
    "observations": [
      "All 1,024 bearing and range assignments covered the prepared sources. The calibrated readers resolved 512 signed radial changes.",
      "At coincident range, 64 mirror pairs agreed on the first fourteen readings. A tilted quadrupole distinguished all 64 pairs."
    ],
    "kind": "instrument",
    "scope": "Matched native counters · independent reference lamps",
    "screenSpec": {
      "centerOffset": 1597151118
    }
  },
  {
    "id": "original-stock-transfer",
    "title": "Send the original excitation to Observer 0",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-custody.html?trial=l202-observer0-custody-both-6",
    "suiteFiles": [
      "compact-custody.json"
    ],
    "summary": "Compare receiving the original charged mode with receiving only its journal entry. An untouched reference distinguishes original, inspected and replacement stocks.",
    "observations": [
      "Three native gateways and 126 full swaps delivered the original rank-43 compact code to Observer 0. The receiver read 3.00635 exchange units and 8,192 reunions in 8,192 trials.",
      "An intermediate logical reading gave 4,116 reunions. A replacement stock gave 2,086. Delivering only the receipt left the local charge reader empty."
    ],
    "kind": "instrument",
    "scope": "Three Level 202 native handoffs · eight on Level 13",
    "offset": 1597151114,
    "partner": 1597151117,
    "rank": 43,
    "component": 4791453344
  },
  {
    "id": "exceptional-cell-clock",
    "title": "Listen to an exceptional native cell",
    "category": "Energy",
    "board": "L13",
    "href": "campaign-gaps.html?station=67108867&line=2&channel=0&port=4",
    "suiteFiles": [
      "compact-frequency-gaps.json"
    ],
    "summary": "The three service mouths include two opposite ports. Read two frequency components beating at an interior detector while all three gateway counters stay quiet.",
    "observations": [
      "The Level 13 census found 38 exceptional aperture stations. Three interior frequency differences were 0.618033989, 1.618033989 and 2.236067977 per exchange exposure. All three gateway occupations can remain dark through the beating."
    ],
    "kind": "instrument",
    "scope": "Level 13 · native occupation clocks",
    "offset": 67108867
  },
  {
    "id": "pair-gated-emission",
    "title": "Let a forming pair gate two spatial detectors",
    "category": "Holography",
    "board": "L202",
    "href": "campaign-volume-coincidence.html?board=l202&mode=strong&variant=0",
    "suiteFiles": [
      "volume-coincidence.json"
    ],
    "summary": "Use the two original endpoint signs to enable independent emissions. Compare separately reported single clicks with coincidences that reach the central journal.",
    "observations": [
      "In the featured Level 202 preparations the normalized coincidence reading rose from 0.372 for the idle pair to 1.086 after a durable endpoint record and 1.803 after six turns. The single-window rates changed little.",
      "Two local click counters routed their records to the centre. Independent native parity and optical inference agreed within all 192 tested intervals across both boards.",
      "N and F identify the near and far detector windows and the native observers that read them. Each window has a measured background rate and responds to both sources. A single click identifies its detector. The two-source correlation comes from repeated comparisons."
    ],
    "kind": "instrument",
    "scope": "Matched near and far windows · native tagged readout",
    "offset": 1597151114,
    "partner": 1597151117,
    "screenSpec": {
      "centerOffset": 1597151118
    },
    "rank": 43,
    "component": 4791453344
  },
  {
    "id": "pair-path-marker",
    "title": "Mark one path with a strict forming pair",
    "category": "Holography",
    "board": "L202",
    "href": "campaign-catalogue-marker.html?board=l202&turns=6&basis=ZZ",
    "suiteFiles": [
      "volume-marker.json"
    ],
    "summary": "Couple the aperture to a freshly prepared replica of the recorded rank-43 pair. Read the two marker endpoints and compare their common path report.",
    "observations": [
      "A joint reading of the two strong-marker endpoints distinguished the path with one bit. Across the 40 configurations the largest contrast from a single endpoint was 0.0284.",
      "All 6,720 held quadrature comparisons passed. On the featured source the recovered ZZ port separation was 0.9443."
    ],
    "kind": "instrument",
    "scope": "Source, marker and receiver · two-path measurement",
    "offset": 1597151114,
    "partner": 1597151117,
    "screenSpec": {
      "centerOffset": 1597151118
    },
    "rank": 43,
    "component": 4791453344
  },
  {
    "id": "return-work",
    "title": "Weigh the returned collision partners",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-swap.html?trial=l202-s2-coherent-held-chsh-reference&work=return-both&load=resonant&wshot=2",
    "suiteFiles": [
      "encounter-swap-work.json"
    ],
    "summary": "Bring the original remote partners to a calibrated exchange weight. Read whether it rises following the first singlet or symmetric tag.",
    "observations": [
      "After the original partners returned, all 4,242 first singlet tags transferred one exchange gap to the weight. The 12,142 symmetric tags transferred zero. The matched inverse lowered the weight and restored the high exchange reading."
    ],
    "kind": "instrument",
    "scope": "Tagged stock custody · reversible gap transfer",
    "offset": 1430260310,
    "partner": 1430260311,
    "rank": 34
  },
  {
    "id": "passive-enclosure",
    "title": "Ask an enclosing shell where the charge is",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-enclosure.html?board=l202&id=4293383343",
    "suiteFiles": [
      "compact-enclosure.json"
    ],
    "summary": "Compare every shell port and both directions of every crossing current with the charge prepared inside or outside. An independent interior count distinguishes the preparations.",
    "observations": [
      "Across the featured shell, 108 port records and both signs of six crossing-current meters stayed zero with the charge prepared inside or outside. The independent interior reader reported 32,768 inside clicks versus zero.",
      "This passive enclosure cannot identify the tagged compact charge within the free-exchange construction."
    ],
    "kind": "instrument",
    "scope": "Passive native enclosure · inward and outward controls",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "gateway-tomography",
    "title": "Read what the three gateways can detect",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-mouth.html?board=l202&frame=0&prep=compact-visible-inside",
    "suiteFiles": [
      "compact-mouth-readings.json"
    ],
    "summary": "Compare the three mouth journals with a new detector inside the native cell. The additional detector can read a component invisible at every gateway.",
    "observations": [
      "The three gateway readers recover ten dimensions of the twelve-port preparation. Two compact components remain invisible to those readers. An added interior occupation reader distinguishes the held-out preparations."
    ],
    "kind": "instrument",
    "scope": "Held-out local tomography · signed material-port preparations",
    "offset": 1430257664
  },
  {
    "id": "forming-source-index",
    "title": "Follow a forming source from the complete index",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-index.html?board=l202&category=two_rim",
    "suiteFiles": [
      "repair-interventions.json"
    ],
    "summary": "Follow the two-rim example from the complete source index on its native screen.",
    "observations": [
      "The replay follows source 1430265073 in Level 202 footprint 4290795146. At rank 23 its forming seam joined native observer 1430265075. Two enclosing rims followed the signed difference in the matched held-write comparison.",
      "Both boards supplied 621,942 distinct forming sources, including supplemental station records. Every original write was compared with a held write on its released appointment schedule.",
      "A footprint groups connected strict seams. The archive contains 528,330 complete Level 202 footprints and 39,823 complete Level 13 footprints."
    ],
    "kind": "archive",
    "scope": "621,942 forming sources · searchable column shards",
    "offset": 1430265073,
    "partner": 1430265075,
    "component": 4290795146,
    "rank": 23,
    "screenSpec": {
      "componentId": 4290795146,
      "archive": true
    }
  },
  {
    "id": "capture-work",
    "title": "Bind two charges and collect the work",
    "category": "Interactions",
    "board": "L202",
    "href": "campaign-capture.html?trial=l202-4293383343-capture-d2-pi-4-hold-current-full-0",
    "suiteFiles": [
      "capture-campaign.json"
    ],
    "summary": "Resolve the energy-lowering component of the native current. The added work receiver stores a gap when the separated pair binds.",
    "observations": [
      "The resonant receiver collected the one-exchange-unit drop into a bound pair and returned it on dissociation. All 294,912 fully matched joint measurements agreed. Across 1,944 inactive controls the weight stayed still."
    ],
    "kind": "instrument",
    "scope": "Matched fission and fusion · conserved charge and energy",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "mechanical-mass-test",
    "title": "Test a relativistic mass assignment",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-momentum.html?trial=l202-4293383343-momentum-18-exchange-8",
    "suiteFiles": [
      "momentum-campaign.json"
    ],
    "summary": "Compare the momentum phase, oriented current and kinetic frequency of the same stock with a finite mass identity.",
    "observations": [
      "The calibrated relativistic references covered their assigned masses in 1,188 of 1,188 settings. The measured native exchange branch rejected the tested mass identity in 84 of 396 momentum settings.",
      "The low-momentum response supplies a native inertia. The full dispersion test remains essential for an absolute rest-mass assignment."
    ],
    "kind": "instrument",
    "scope": "Independent impulse and energy comparisons · Dirac controls",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "collision-partners",
    "title": "Read the remote partners after a collision",
    "category": "Interactions",
    "board": "L202",
    "href": "campaign-swap.html?trial=l202-s2-coherent-held-chsh-reference&shot=6&stage=5",
    "suiteFiles": [
      "encounter-swap.json",
      "encounter-swap-analyzers.json"
    ],
    "summary": "Read the local exchange of two meeting stocks. Compare the remaining partners after their own observers receive the local result.",
    "observations": [
      "At the booked rank-34 contact, the local exchange pointer could herald a correlated pair of original remote partners. Across both boards the protocol recorded 11,114,496 acquisitions over 33,496 preparations.",
      "Independent detector calibration used 512 preparations. Its held-frame fit predicted a singlet CHSH value of −2.75215 ± 0.00543."
    ],
    "kind": "instrument",
    "scope": "Disjoint archived strict births · four-stock comparison",
    "offset": 1430260310,
    "partner": 1430260311,
    "rank": 34
  },
  {
    "id": "two-path-interference",
    "title": "Record a two-path interference experiment",
    "category": "Holography",
    "board": "L202",
    "href": "campaign-interferometer.html?board=l202&mode=erase",
    "suiteFiles": [
      "volume-interferometer.json"
    ],
    "summary": "The native observers at the two paths can mark the passage. Compare local clicks, erased or durable records, and the final Observer 0 reception.",
    "observations": [
      "All 64 configurations showed an ordinary fringe and opposite conditional eraser slopes. Leaving a durable path copy distinguished the resulting fringes. All 8,192 held comparisons passed."
    ],
    "kind": "instrument",
    "scope": "Two mutually enrolled native routes · actual terminal pointers",
    "screenSpec": {
      "centerOffset": 1597151118
    },
    "offset": 1597150796
  },
  {
    "id": "withhold-strict-write",
    "title": "Withhold a strict write",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=two_replacements",
    "suiteFiles": [
      "repair-interventions.json"
    ],
    "summary": "Follow the two changed loads through subsequent gateway appointments and compare the repairs, work and settled records.",
    "observations": [
      "Withholding one strict service changed subsequent native appointments. Local site and bond meters measured their respective work differences through the last available appointment.",
      "Holding the original formation changed 3 appointments through rank 22. The new schedule added 2 strict services and removed 1.",
      "The bond meter changed by +0 half-gaps. At settlement, 2 native observers had a different recorded load."
    ],
    "kind": "archive",
    "scope": "Complete catalogues · paired interventions",
    "offset": 1430297128,
    "partner": 1430297316,
    "component": 4290891384,
    "rank": 11
  },
  {
    "id": "fixed-volume-transfer",
    "title": "Measure a fixed-volume boundary",
    "category": "Holography",
    "board": "L202",
    "href": "campaign-volume-boundary.html?board=l202&radius=2&loops=1",
    "suiteFiles": [
      "volume-boundary.json"
    ],
    "summary": "Withhold the only stock-changing service in a ten-observer ball. Compare the complete regional word, the separate work receivers and a tangential survey.",
    "observations": [
      "One outward rank-43 transfer in the fixed ten-observer region lowered random-origin load entropy from 0.970951 to 0.881291 bits. The site meter recorded one gap and the bond meter half a gap. Twelve boundary gateways stayed available.",
      "Inferring proper area from this transfer requires proper-volume and tangential-area readers attached to the same event."
    ],
    "kind": "instrument",
    "scope": "Level 202 rank 43 · fixed-volume chart controls",
    "offset": 1597151114,
    "partner": 1597151117,
    "screenSpec": {
      "centerOffset": 1597151118
    },
    "rank": 43,
    "component": 4791453344
  },
  {
    "id": "paced-plasma",
    "title": "Monitor a bath change",
    "category": "Interactions",
    "board": "L202",
    "href": "campaign-chamber.html?trial=l202-bypass-wall-pulse-b1-r1&sweep=333",
    "suiteFiles": [
      "thermal-chamber.json"
    ],
    "summary": "Follow the same preparation across a timed intervention. Measure charge order, seam crossings and energy exchange after the side gate closes.",
    "observations": [
      "A brief side-gateway opening left a different cyclic sign order after reclosure in 210 of 432 preparations. Leaving it closed changed zero of 432.",
      "Nine acquisition blocks produced 6,048 trajectories. Independent native execution reproduced 8,134,560 sweep snapshots."
    ],
    "kind": "instrument",
    "scope": "Successive acquisition blocks · durable receipts",
    "offset": 1431127781
  },
  {
    "id": "bound-pair",
    "title": "Weigh a bound pair",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-exchange.html?trial=l202-4293383343-exchange-ring-paired-9-6",
    "suiteFiles": [
      "exchange-campaign.json"
    ],
    "summary": "Compare the joint clock and contact energy against two independently weighed stocks at the same total translation phase.",
    "observations": [
      "On the eighteen-port circuit, the adjacent two-stock mode at total phase π carried one exchange unit. Independent free stocks at the same total phase carried two. All 294,912 bound-mode occupation surveys found neighbours."
    ],
    "kind": "instrument",
    "scope": "Eighteen surveyed material ports · closed coherent exchange",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "fixed-charge-kick",
    "title": "Kick one fixed charge",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-exchange.html?trial=l202-4293383343-exchange-ring-single-1-3",
    "suiteFiles": [
      "exchange-campaign.json"
    ],
    "summary": "Read the translation phase and current separately. The same single charge has a uniform preparation with zero exchange frequency.",
    "observations": [
      "Independent translation-phase and signed-current tests followed the same stock around the loop. Across 18 uniform preparations the exchange-energy meter registered zero clicks. All 216 held clock tests passed."
    ],
    "kind": "instrument",
    "scope": "Original stocks · opposed momentum settings",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "three-colour-binding",
    "title": "Test three-colour binding",
    "category": "Interactions",
    "board": "L202",
    "href": "campaign-colour.html?trial=l202-4293383343-colour-exchange-18-singlet-packed-3",
    "suiteFiles": [
      "colour-exchange.json"
    ],
    "summary": "Exchange three distinct colours on the surveyed material loop and compare all occupied triples with the free orbital prediction.",
    "observations": [
      "All 162 held singlet comparisons agreed with the antisymmetric independent-orbital spectrum. The ground clock fell from 0.12084 to 0.04331 exchange units as the tested circuit grew from 18 to 30 ports.",
      "The uniform equal-load generator supplies no additional three-colour binding below that reference on the proved circuits."
    ],
    "kind": "instrument",
    "scope": "Antisymmetric singlet · symmetric control",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "fixed-rim-journals",
    "title": "Inspect fixed outer journals",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=fixed%3Aidentical_remote_motion",
    "suiteFiles": [
      "fixed-apertures.json"
    ],
    "summary": "Change a central formation and read every entry at two fixed remote groups. Both entire journals can agree even while an interior load moves.",
    "observations": [
      "One interior signed load shifted between native cells while the two outer groups kept identical complete journals. Fixed outer charts can miss interior motion under this reader.",
      "The fixed shells at radii 1, 2 and 3 counted 2, 0, 0 changed journal words, respectively. The site meter changed by +0 gaps and the bond meter by +0 half-gaps."
    ],
    "kind": "archive",
    "scope": "Complete remote journals · matched schedules",
    "offset": 1430258186,
    "partner": 1430258189,
    "component": 4290774560,
    "rank": 28
  },
  {
    "id": "moving-signed-load",
    "title": "Follow a signed load difference",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=rim%3Atwo_rims_follow",
    "suiteFiles": [
      "enclosing-currents.json"
    ],
    "summary": "Compare two enclosing gateway surveys before and after the signed discrepancy moves to its next native observer.",
    "observations": [
      "Two independent gateway rims resolved the same signed load contrast before and after it moved to another native observer. Each rim compared the archived schedule with the held-write schedule.",
      "Across 4 recorded cuts the gateway rims gave 16 complete surveys. The two independent radii witnessed 1 hops together.",
      "The positive load difference moved 2 times and the negative difference 1 times. The source formed at rank 23."
    ],
    "kind": "archive",
    "scope": "Independent boundary currents · unchanged partner",
    "offset": 1430265073,
    "partner": 1430265075,
    "component": 4290795146,
    "rank": 23
  },
  {
    "id": "plasma-thermometer",
    "title": "Read a plasma thermometer",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-calorimetry.html?trial=l202-disk-heat-b100-r193",
    "suiteFiles": [
      "plasma-calorimetry.json"
    ],
    "summary": "Infer the bath setting from held-out field energies and compare fluctuation and finite heat-capacity readings.",
    "observations": [
      "On the held-out Level 202 disk, terminal energies gave inverse temperature 1.073 [0.868, 1.289] for the setting 1 per native graph gap. The fluctuation heat capacity was 0.469 and the exact sector prediction was 0.481."
    ],
    "kind": "instrument",
    "scope": "Accessible sectors · independent terminal spectra",
    "offset": 1569186216
  },
  {
    "id": "withhold-two-births",
    "title": "Change both sides of an encounter",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=enc%3Aactivated_contact&arm=2",
    "suiteFiles": [
      "encounter-interventions.json"
    ],
    "summary": "Withhold each forming write separately, then withhold both. Read whether the same later contact stays quiet or books a strict repair.",
    "observations": [
      "Of 15,471 Level 202 meetings, holding both original strict writes activated 7,188 previously quiet contacts. Four matched schedules distinguish the joint effect from each single hold.",
      "The two source writes formed at ranks 19 and 31. At rank 32 the archived pair met quietly. With both writes held the contact read strict.",
      "The four-arm site interaction was +1 gaps and the bond interaction was +2 half-gaps."
    ],
    "kind": "archive",
    "scope": "Four matched schedules · two forming sources",
    "offset": 1430271650,
    "partner": 1430271662,
    "component": 4290814952,
    "rank": 19
  },
  {
    "id": "guided-gap",
    "title": "Compare a spectral gap with charge",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-guide.html?trial=l202-4293383343-guide-p0-1-triple-weak",
    "suiteFiles": [
      "guide-campaign.json"
    ],
    "summary": "Measure the turn with two independent clock settings. Compare the moving direction with the independently read weak charge.",
    "observations": [
      "In the featured guide the measured frequency gap was 0.61984 [0.50421, 0.71842]. The native weak and directional meters each recorded 3,001 flips. Across the campaign all 8,064 held readings passed."
    ],
    "kind": "instrument",
    "scope": "Six reciprocal gateways · controlled coherent walk",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "passing-gateway",
    "title": "Open a passing place",
    "category": "Interactions",
    "board": "L202",
    "href": "campaign-equilibrium.html?trial=l202-bypass-plasma-p2-r193",
    "suiteFiles": [
      "plasma-equilibrium.json"
    ],
    "summary": "Follow charged stocks along an archived loop. Opening one side gateway lets them exchange cyclic order.",
    "observations": [
      "On the Level 202 bypass with two pairs the signed plasma recorded 1,508 changes of cyclic order. A closed simple cycle preserves the order under the same exclusion rule."
    ],
    "kind": "instrument",
    "scope": "Exact finite ensemble · surveyed bypass",
    "offset": 1431127781
  },
  {
    "id": "strand-fission",
    "title": "Measure fission and fusion",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-dynamics.html?trial=l202-p01-fission-m1-b4",
    "suiteFiles": [
      "dynamics-campaign.json"
    ],
    "summary": "Watch a link split. Compare the weight delivered to storage with a matched hold and the inverse fusion.",
    "observations": [
      "Severing a three-link strand with endpoint gap one and middle tension four paid two gaps to local storage. The matched hold and blank both read zero.",
      "The strand apparatus recorded 6,471 releasing fissions and 6,879 releasing fusions in its thermal ensemble. In 457 trajectories both directions paid the storage register at distinct events."
    ],
    "kind": "instrument",
    "scope": "Two-station gauges · controlled strands",
    "component": 4293383343,
    "offset": 1431127786,
    "partner": 1431127797
  },
  {
    "id": "signed-plasma",
    "title": "Follow a plasma",
    "category": "Interactions",
    "board": "L202",
    "href": "campaign-dynamics.html?trial=l202-p01-plasma-d3-r1-e",
    "suiteFiles": [
      "dynamics-campaign.json"
    ],
    "summary": "Read accepted hops, signed flux, electric potential and energy deposited in the bath. Compare with the exclusion gas at the same seed.",
    "observations": [
      "At three-fifths occupancy the charged plasma accepted fewer hops than the neutral gas in 95 of 96 held-out matched Level 202 pairs. The mean reduction was 5.35 percentage points [4.95, 5.74].",
      "In this 18-carrier replay the bath received 22.399 and supplied 19.490 graph-energy units. Its net heat gain of 2.909 agrees with the measured drop in field energy. The heat ledger counts energy exchanged on accepted hops.",
      "The charge stocks, potential and bath are specified preparations on the archived gateway graph."
    ],
    "kind": "instrument",
    "scope": "Native gateway graph · many-body comparison",
    "component": 4293383343,
    "offset": 1431127786,
    "partner": 1431127797
  },
  {
    "id": "facing-collision",
    "title": "Collide two facing halves",
    "category": "Interactions",
    "board": "L202",
    "href": "campaign-dynamics.html?trial=l202-p05-collision-strict_control-facing-ZZ",
    "suiteFiles": [
      "dynamics-campaign.json"
    ],
    "summary": "Compare a parked encounter, an ordinary service, and a fresh strict preparation at facing stations.",
    "observations": [
      "The archived facing contact served two singly loaded ends. A fresh strict control prepares a different incident pair on the same native geometry. Compare the local pair and remote readouts at the booked gates."
    ],
    "kind": "instrument",
    "scope": "Archive encounter · controlled replicas",
    "component": 4354299375,
    "offset": 1451433125,
    "partner": 1451433133
  },
  {
    "id": "optical-scattering",
    "title": "Send an optical probe",
    "category": "Interactions",
    "board": "L202",
    "href": "campaign-probes.html?trial=l202-4293383343-beam-2_0_3_0",
    "suiteFiles": [
      "probe-campaign.json"
    ],
    "summary": "Launch one quantum into the native wiring and read first clicks at the target and witness. Turn the target’s phase word off to compare.",
    "observations": [
      "Turning on the target phase word lowered witness click probability by 4.69 percentage points in the selected matched trial. Parking the target reader prevented every target click in the 540-setting guide survey."
    ],
    "kind": "instrument",
    "scope": "Added optical guide · two counters",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "scalar-rest-frequency",
    "title": "Read a rest-frequency gap",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-probes.html?trial=l202-4293383343-gap-0.5_0.95_0.2_15",
    "suiteFiles": [
      "probe-campaign.json"
    ],
    "summary": "Fit two moving modes using local antennas. Test the predicted rest frequency against a separate uniform-mode reading.",
    "observations": [
      "The independent antennas tested the scalar guide fit against 576 held-out modes. All 576 passed. The scalar field and clock define the gap in this commissioned apparatus."
    ],
    "kind": "instrument",
    "scope": "Controlled scalar field · held-out spectra",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "recoil-calibration",
    "title": "Weigh a recoiling target",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-probes.html?trial=l202-4293383343-recoil-1_0.4_excite_0.00001",
    "suiteFiles": [
      "probe-campaign.json"
    ],
    "summary": "Measure the impulse, light energy, and stopping weight independently. Compare the estimate with a target that also retained internal energy.",
    "observations": [
      "Independent incident and outgoing optical energies, impulse and stopping weight resolved 312 of 540 reference settings. Uncounted internal excitation biased the inferred recoil reading by up to 1.95982 in the apparatus units."
    ],
    "kind": "instrument",
    "scope": "Relativistic calibration · positive and null controls",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "triplet-preparation",
    "title": "Prepare three colour stocks",
    "category": "Interactions",
    "board": "L202",
    "href": "campaign-probes.html?trial=l202-4293383343-colour-singlet_common_1",
    "suiteFiles": [
      "probe-campaign.json"
    ],
    "summary": "Compare singlet returns and the work to separate one stock. A symmetric preparation has the same one-site colour entropy.",
    "observations": [
      "The supplied triplet registers preserved the singlet under a common colour turn. A symmetric preparation with the same one-site colour entropy gave a different return under the group comparison."
    ],
    "kind": "instrument",
    "scope": "Supplied triplet registers · exchange benchmark",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "weak-port-charge",
    "title": "Probe a tagged weak stock",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-probes.html?trial=l202-4293383343-port-lower_p0_1_antipodal_Y_open",
    "suiteFiles": [
      "probe-campaign.json"
    ],
    "summary": "The source receives a signed material-port word on one interferometer path. Compare its exit readings with the vacant and marked arms.",
    "observations": [
      "The Level 202 charge calibration read −0.97382 for the weak-lower tag, 0.01794 for the upper tag and 0.00553 for vacancy. Each simultaneous 99% half-width was 0.10326 electric-code units."
    ],
    "kind": "instrument",
    "scope": "Registered weak turns · added local probe",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "spherical-aperture",
    "title": "Reconstruct a spherical volume",
    "category": "Holography",
    "board": "L202",
    "href": "campaign-volume.html?case=l202-depths-000&frame=2",
    "suiteFiles": [
      "volume-campaign.json"
    ],
    "summary": "Decode measured direction and depth from a central circular aperture. An additional radial reading tests whether one source could explain the echoes.",
    "observations": [
      "In 880 mixed-depth epochs the added radial counter distinguished two depths from a single-depth explanation. Five observed frames per trajectory supply the aperture comparison."
    ],
    "kind": "instrument",
    "scope": "Calibrated aperture · 3D time series",
    "screenSpec": {
      "centerOffset": 1597151118
    }
  },
  {
    "id": "ambiguous-skies",
    "title": "Resolve two different skies",
    "category": "Holography",
    "board": "L202",
    "href": "campaign-volume.html?board=l202&view=shadows&variant=0&q=1",
    "suiteFiles": [
      "volume-campaign.json"
    ],
    "summary": "Two disjoint four-source skies give the same nine measured moments. Read the extra quadrupole pointer to distinguish them.",
    "observations": [
      "Disjoint four-source skies matched all nine base records in 640 of 640 comparisons. Every added signed quadrupole distinguished the two prepared skies."
    ],
    "kind": "instrument",
    "scope": "Matched full records · signed quadrupole",
    "screenSpec": {
      "centerOffset": 1597151118
    }
  },
  {
    "id": "bearing-lamps",
    "title": "Survey the bearing reference",
    "category": "Holography",
    "board": "L202",
    "href": "campaign-volume.html?board=l202&view=orientation&variant=0&third=1",
    "suiteFiles": [
      "volume-campaign.json"
    ],
    "summary": "Read the calibration lamps and compare directions that coincide on a two-bearing aperture.",
    "observations": [
      "Across 256 calibrations the two-bearing aperture gave identical partial records for the ambiguous orientations. The third lamp distinguished all 256, and every held lamp test passed."
    ],
    "kind": "instrument",
    "scope": "Three-dimensional orientation · held-out lamp",
    "screenSpec": {
      "centerOffset": 1597151118
    }
  },
  {
    "id": "compatible-charts",
    "title": "Compare two compatible charts",
    "category": "Holography",
    "board": "L202",
    "href": "campaign-volume.html?board=l202&view=charts",
    "suiteFiles": [
      "observer-volume.json"
    ],
    "summary": "The same central causal records permit two different ranges for one landmark. Inspect both placements.",
    "observations": [
      "The same 19 Level 202 central records admit two different radial placements for one landmark. A unique continuum range requires an additional calibrated comparison."
    ],
    "kind": "archive",
    "scope": "Archived central journal · 19 events",
    "screenSpec": {
      "centerOffset": 1597151118
    }
  },
  {
    "id": "l13-longest-history",
    "title": "Longest changed repair history · Level 13",
    "category": "Native records",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&case=longest_history",
    "suiteFiles": [
      "repair-interventions.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Holding the original formation changed 11 appointments through rank 31. The new schedule added 3 strict services and removed 3.",
      "The bond meter changed by +0 half-gaps. At settlement, 2 native observers had a different recorded load."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 347966,
    "partner": 347967,
    "component": 1043823,
    "rank": 1
  },
  {
    "id": "l13-quiet-work-difference",
    "title": "A quiet service changes the work balance · Level 13",
    "category": "Native records",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&case=quiet_work_difference",
    "suiteFiles": [
      "repair-interventions.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Holding the original formation changed 3 appointments through rank 35. The new schedule added 0 strict services and removed 1.",
      "The bond meter changed by -1 half-gaps. At settlement, 2 native observers had a different recorded load."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 54808,
    "partner": 54832,
    "component": 129900,
    "rank": 10
  },
  {
    "id": "l13-two-archived-one-replacement",
    "title": "Two repairs become one · Level 13",
    "category": "Native records",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&case=two_archived_one_replacement",
    "suiteFiles": [
      "repair-interventions.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Holding the original formation changed 3 appointments through rank 28. The new schedule added 1 strict services and removed 2.",
      "The bond meter changed by +0 half-gaps. At settlement, 2 native observers had a different recorded load."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 67914,
    "partner": 67915,
    "component": 203728,
    "rank": 10
  },
  {
    "id": "l13-two-replacements",
    "title": "One repair becomes two · Level 13",
    "category": "Native records",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&case=two_replacements",
    "suiteFiles": [
      "repair-interventions.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Holding the original formation changed 3 appointments through rank 34. The new schedule added 2 strict services and removed 1.",
      "The bond meter changed by +0 half-gaps. At settlement, 2 native observers had a different recorded load."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 73268,
    "partner": 73271,
    "component": 219805,
    "rank": 32
  },
  {
    "id": "l202-changed-receipts-same-settlement",
    "title": "Different receipts, matching settlement · Level 202",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=custom&id=4708442954&source=1569480986",
    "suiteFiles": [
      "repair-interventions.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Holding the original formation changed 6 appointments through rank 33. The new schedule added 3 strict services and removed 3.",
      "The bond meter changed by +0 half-gaps. At settlement, 0 native observers had a different recorded load."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1569480986,
    "partner": 1569480987,
    "component": 4708442954,
    "rank": 4
  },
  {
    "id": "l202-closed-rematch",
    "title": "A different pairing settles identically · Level 202",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=closed_rematch",
    "suiteFiles": [
      "repair-interventions.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Holding the original formation changed 6 appointments through rank 33. The new schedule added 3 strict services and removed 3.",
      "The bond meter changed by +0 half-gaps. At settlement, 0 native observers had a different recorded load."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1569480986,
    "partner": 1569480987,
    "component": 4708442954,
    "rank": 4
  },
  {
    "id": "l202-longest-history",
    "title": "Longest changed repair history · Level 202",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=longest_history",
    "suiteFiles": [
      "repair-interventions.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Holding the original formation changed 13 appointments through rank 37. The new schedule added 3 strict services and removed 3.",
      "The bond meter changed by +0 half-gaps. At settlement, 2 native observers had a different recorded load."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1574316565,
    "partner": 1574316573,
    "component": 4722949695,
    "rank": 2
  },
  {
    "id": "l202-quiet-work-difference",
    "title": "A quiet service changes the work balance · Level 202",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=quiet_work_difference",
    "suiteFiles": [
      "repair-interventions.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Holding the original formation changed 3 appointments through rank 36. The new schedule added 0 strict services and removed 1.",
      "The bond meter changed by -1 half-gaps. At settlement, 2 native observers had a different recorded load."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1430457642,
    "partner": 1430457653,
    "component": 4291372926,
    "rank": 21
  },
  {
    "id": "l202-two-archived-one-replacement",
    "title": "Two repairs become one · Level 202",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=two_archived_one_replacement",
    "suiteFiles": [
      "repair-interventions.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Holding the original formation changed 3 appointments through rank 36. The new schedule added 1 strict services and removed 2.",
      "The bond meter changed by +0 half-gaps. At settlement, 2 native observers had a different recorded load."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1430270182,
    "partner": 1430270183,
    "component": 4290810543,
    "rank": 22
  },
  {
    "id": "l13-enc-activated-contact",
    "title": "Activate a quiet encounter · Level 13",
    "category": "Native records",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&case=enc%3Aactivated_contact&arm=2",
    "suiteFiles": [
      "encounter-interventions.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "The two source writes formed at ranks 25 and 17. At rank 26 the archived pair met quietly. With both writes held the contact read strict.",
      "The four-arm site interaction was +1 gaps and the bond interaction was +2 half-gaps."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 13261,
    "partner": 13263,
    "component": 39775,
    "rank": 17
  },
  {
    "id": "l13-enc-additive-comparison",
    "title": "Independent work at a meeting · Level 13",
    "category": "Native records",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&case=enc%3Aadditive_comparison&arm=2",
    "suiteFiles": [
      "encounter-interventions.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "The two source writes formed at ranks 32 and 33. At rank 34 the archived pair met quietly. With both writes held the contact read quiet.",
      "The four-arm site interaction was +0 gaps and the bond interaction was +0 half-gaps."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 17238,
    "partner": 17369,
    "component": 51714,
    "rank": 32
  },
  {
    "id": "l13-enc-bond-only-interaction",
    "title": "A bond-only work response · Level 13",
    "category": "Native records",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&case=enc%3Abond_only_interaction&arm=2",
    "suiteFiles": [
      "encounter-interventions.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "The two source writes formed at ranks 13 and 19. At rank 31 the archived pair met quietly. With both writes held the contact read strict.",
      "The four-arm site interaction was +0 gaps and the bond interaction was +1 half-gaps."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 151722,
    "partner": 151725,
    "component": 455168,
    "rank": 13
  },
  {
    "id": "l13-enc-boundary-contact",
    "title": "A meeting at the reporting boundary · Level 13",
    "category": "Native records",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&case=enc%3Aboundary_contact&arm=2",
    "suiteFiles": [
      "encounter-interventions.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "The two source writes formed at ranks 22 and 6. At rank 32 the archived pair met quietly. With both writes held the contact read quiet.",
      "The four-arm site interaction was +0 gaps and the bond interaction was +0 half-gaps."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 541619,
    "partner": 541618,
    "component": null,
    "rank": 6
  },
  {
    "id": "l202-enc-additive-comparison",
    "title": "Independent work at a meeting · Level 202",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=enc%3Aadditive_comparison&arm=2",
    "suiteFiles": [
      "encounter-interventions.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "The two source writes formed at ranks 38 and 35. At rank 39 the archived pair met quietly. With both writes held the contact read quiet.",
      "The four-arm site interaction was +0 gaps and the bond interaction was +0 half-gaps."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1430294391,
    "partner": 1430294390,
    "component": 4290883171,
    "rank": 35
  },
  {
    "id": "l202-enc-bond-only-interaction",
    "title": "A bond-only work response · Level 202",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=enc%3Abond_only_interaction&arm=2",
    "suiteFiles": [
      "encounter-interventions.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "The two source writes formed at ranks 10 and 30. At rank 31 the archived pair met quietly. With both writes held the contact read strict.",
      "The four-arm site interaction was +0 gaps and the bond interaction was +1 half-gaps."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1430296165,
    "partner": 1430296186,
    "component": 4290888497,
    "rank": 10
  },
  {
    "id": "l202-enc-boundary-contact",
    "title": "A meeting at the reporting boundary · Level 202",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=enc%3Aboundary_contact&arm=2",
    "suiteFiles": [
      "encounter-interventions.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "The two source writes formed at ranks 35 and 36. At rank 37 the archived pair met quietly. With both writes held the contact read strict.",
      "The four-arm site interaction was +1 gaps and the bond interaction was +2 half-gaps."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1430373866,
    "partner": 1430373867,
    "component": null,
    "rank": 35
  },
  {
    "id": "l202-enc-interacting-quiet-contact",
    "title": "Remote work from a quiet contact · Level 202",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=enc%3Ainteracting_quiet_contact&arm=2",
    "suiteFiles": [
      "encounter-interventions.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "The two source writes formed at ranks 21 and 8. At rank 23 the archived pair met quietly. With both writes held the contact read quiet.",
      "The four-arm site interaction was -1 gaps and the bond interaction was +0 half-gaps."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1607130835,
    "partner": 1607130833,
    "component": 4821392500,
    "rank": 8
  },
  {
    "id": "l13-rim-boundary-read",
    "title": "Rim readings at the archive edge · Level 13",
    "category": "Native records",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&case=rim%3Aboundary_read",
    "suiteFiles": [
      "enclosing-currents.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Across 1 recorded cuts the gateway rims gave 4 complete surveys. The two independent radii witnessed 0 hops together.",
      "The positive load difference moved 0 times and the negative difference 0 times. The source formed at rank 37."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 84,
    "partner": 87,
    "rank": 37
  },
  {
    "id": "l13-rim-compensated-birth",
    "title": "Enclose both opposite load changes · Level 13",
    "category": "Native records",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&case=rim%3Acompensated_birth",
    "suiteFiles": [
      "enclosing-currents.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Across 1 recorded cuts the gateway rims gave 4 complete surveys. The two independent radii witnessed 0 hops together.",
      "The positive load difference moved 0 times and the negative difference 0 times. The source formed at rank 6."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 166,
    "partner": 167,
    "component": 499,
    "rank": 6
  },
  {
    "id": "l13-rim-longest-signed-route",
    "title": "Longest signed load route · Level 13",
    "category": "Native records",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&case=rim%3Alongest_signed_route",
    "suiteFiles": [
      "enclosing-currents.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Across 6 recorded cuts the gateway rims gave 24 complete surveys. The two independent radii witnessed 3 hops together.",
      "The positive load difference moved 5 times and the negative difference 0 times. The source formed at rank 12."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 12198,
    "partner": 12199,
    "component": 35596,
    "rank": 12
  },
  {
    "id": "l13-rim-one-rim-follows",
    "title": "One rim follows a signed load · Level 13",
    "category": "Native records",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&case=rim%3Aone_rim_follows",
    "suiteFiles": [
      "enclosing-currents.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Across 3 recorded cuts the gateway rims gave 12 complete surveys. The two independent radii witnessed 0 hops together.",
      "The positive load difference moved 2 times and the negative difference 0 times. The source formed at rank 22."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1666,
    "partner": 1667,
    "component": 4999,
    "rank": 22
  },
  {
    "id": "l13-rim-two-rims-follow",
    "title": "Two rims follow a signed load · Level 13",
    "category": "Native records",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&case=rim%3Atwo_rims_follow",
    "suiteFiles": [
      "enclosing-currents.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Across 4 recorded cuts the gateway rims gave 16 complete surveys. The two independent radii witnessed 1 hops together.",
      "The positive load difference moved 2 times and the negative difference 1 times. The source formed at rank 2."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1288,
    "partner": 12804,
    "component": 3864,
    "rank": 2
  },
  {
    "id": "l202-rim-boundary-read",
    "title": "Rim readings at the archive edge · Level 202",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=rim%3Aboundary_read",
    "suiteFiles": [
      "enclosing-currents.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Across 1 recorded cuts the gateway rims gave 4 complete surveys. The two independent radii witnessed 0 hops together.",
      "The positive load difference moved 0 times and the negative difference 0 times. The source formed at rank 12."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1430349338,
    "partner": 1430349341,
    "rank": 12
  },
  {
    "id": "l202-rim-compensated-birth",
    "title": "Enclose both opposite load changes · Level 202",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=rim%3Acompensated_birth",
    "suiteFiles": [
      "enclosing-currents.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Across 1 recorded cuts the gateway rims gave 4 complete surveys. The two independent radii witnessed 0 hops together.",
      "The positive load difference moved 0 times and the negative difference 0 times. The source formed at rank 39."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1430257669,
    "partner": 1430257671,
    "component": 4290773008,
    "rank": 39
  },
  {
    "id": "l202-rim-longest-signed-route",
    "title": "Longest signed load route · Level 202",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=rim%3Alongest_signed_route",
    "suiteFiles": [
      "enclosing-currents.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Across 7 recorded cuts the gateway rims gave 28 complete surveys. The two independent radii witnessed 4 hops together.",
      "The positive load difference moved 2 times and the negative difference 4 times. The source formed at rank 5."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1570820617,
    "partner": 1570820619,
    "component": 4712461852,
    "rank": 5
  },
  {
    "id": "l202-rim-one-rim-follows",
    "title": "One rim follows a signed load · Level 202",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=rim%3Aone_rim_follows",
    "suiteFiles": [
      "enclosing-currents.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Across 3 recorded cuts the gateway rims gave 12 complete surveys. The two independent radii witnessed 0 hops together.",
      "The positive load difference moved 1 times and the negative difference 1 times. The source formed at rank 2."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1430258229,
    "partner": 1430258237,
    "component": 4290774687,
    "rank": 2
  },
  {
    "id": "l202-rim-rematched-closure",
    "title": "Watch the signed contrast close · Level 202",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=rim%3Arematched_closure",
    "suiteFiles": [
      "enclosing-currents.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "Across 6 recorded cuts the gateway rims gave 20 complete surveys. The two independent radii witnessed 0 hops together.",
      "The positive load difference moved 1 times and the negative difference 3 times. The source formed at rank 4."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1451645292,
    "partner": 1451645295,
    "component": 4354935855,
    "rank": 4
  },
  {
    "id": "l13-fixed-identical-remote-motion",
    "title": "Interior motion under identical shell journals · Level 13",
    "category": "Native records",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&case=fixed%3Aidentical_remote_motion",
    "suiteFiles": [
      "fixed-apertures.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "The fixed shells at radii 1, 2 and 3 counted 2, 0, 0 changed journal words, respectively. The site meter changed by +0 gaps and the bond meter by +0 half-gaps."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 661,
    "partner": 663,
    "component": 1984,
    "rank": 29
  },
  {
    "id": "l13-fixed-identical-remote-work",
    "title": "Different work under identical shell journals · Level 13",
    "category": "Native records",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&case=fixed%3Aidentical_remote_work",
    "suiteFiles": [
      "fixed-apertures.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "The fixed shells at radii 1, 2 and 3 counted 1, 0, 0 changed journal words, respectively. The site meter changed by -1 gaps and the bond meter by -1 half-gaps."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 322,
    "partner": 3201,
    "component": 961,
    "rank": 35
  },
  {
    "id": "l13-fixed-quiet-shell-distinguishes",
    "title": "Quiet shell receipts distinguish the arms · Level 13",
    "category": "Native records",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&case=fixed%3Aquiet_shell_distinguishes",
    "suiteFiles": [
      "fixed-apertures.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "The fixed shells at radii 1, 2 and 3 counted 2, 2, 1 changed journal words, respectively. The site meter changed by +0 gaps and the bond meter by +0 half-gaps."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 544,
    "partner": 3600,
    "component": 1632,
    "rank": 40
  },
  {
    "id": "l13-fixed-visible-crossing",
    "title": "Signed current through a fixed rim · Level 13",
    "category": "Native records",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&case=fixed%3Avisible_crossing",
    "suiteFiles": [
      "fixed-apertures.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "The fixed shells at radii 1, 2 and 3 counted 4, 2, 1 changed journal words, respectively. The site meter changed by -1 gaps and the bond meter by +0 half-gaps."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1666,
    "partner": 1667,
    "component": 4999,
    "rank": 22
  },
  {
    "id": "l202-fixed-identical-remote-work",
    "title": "Different work under identical shell journals · Level 202",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=fixed%3Aidentical_remote_work",
    "suiteFiles": [
      "fixed-apertures.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "The fixed shells at radii 1, 2 and 3 counted 2, 0, 0 changed journal words, respectively. The site meter changed by -1 gaps and the bond meter by -1 half-gaps."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1430257669,
    "partner": 1430257671,
    "component": 4290773008,
    "rank": 39
  },
  {
    "id": "l202-fixed-quiet-shell-distinguishes",
    "title": "Quiet shell receipts distinguish the arms · Level 202",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=fixed%3Aquiet_shell_distinguishes",
    "suiteFiles": [
      "fixed-apertures.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "The fixed shells at radii 1, 2 and 3 counted 4, 3, 2 changed journal words, respectively. The site meter changed by +0 gaps and the bond meter by +0 half-gaps."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1430257676,
    "partner": 1430257679,
    "component": 4290773008,
    "rank": 7
  },
  {
    "id": "l202-fixed-visible-crossing",
    "title": "Signed current through a fixed rim · Level 202",
    "category": "Native records",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&case=fixed%3Avisible_crossing",
    "suiteFiles": [
      "fixed-apertures.json"
    ],
    "summary": "Compare the original reciprocal services with the matched held-write schedule.",
    "observations": [
      "The fixed shells at radii 1, 2 and 3 counted 4, 2, 1 changed journal words, respectively. The site meter changed by -1 gaps and the bond meter by +0 half-gaps."
    ],
    "kind": "archive",
    "group": "archive-controls",
    "scope": "Matched archive intervention",
    "offset": 1430263196,
    "partner": 1430263199,
    "component": 4290789567,
    "rank": 12
  },
  {
    "id": "matched-z-first",
    "title": "Identical source receipts, corrected Z = 1",
    "category": "Native records",
    "board": "L202",
    "href": "native-inspection.html?board=l202&id=4649180402&source=1549726800&observer=1549726803&stage=delivery",
    "suiteFiles": [
      "archive-campaign.json"
    ],
    "summary": "Two matched formations gave opposite corrected receiver signs.",
    "observations": [
      "Footprint 4649180402 formed at rank 1, paid 1 bond half-gap and had the same rank-4 primary contact as its matched twin. After 98 outbound exposures, receiver 1549726803 recorded corrected Z = 1."
    ],
    "kind": "archive",
    "scope": "Two matched native receipts",
    "group": "matched-twins",
    "offset": 1549726800,
    "partner": 1549727520,
    "component": 4649180402,
    "rank": 1,
    "receiver": 1549726803
  },
  {
    "id": "matched-z-second",
    "title": "Identical source receipts, corrected Z = 0",
    "category": "Native records",
    "board": "L202",
    "href": "native-inspection.html?board=l202&id=4793101250&source=1597700416&observer=1597700419&stage=delivery",
    "suiteFiles": [
      "archive-campaign.json"
    ],
    "summary": "Two matched formations gave opposite corrected receiver signs.",
    "observations": [
      "Footprint 4793101250 formed at rank 1, paid 1 bond half-gap and had the same rank-4 primary contact as its matched twin. After 98 outbound exposures, receiver 1597700419 recorded corrected Z = 0."
    ],
    "kind": "archive",
    "scope": "Two matched native receipts",
    "group": "matched-twins",
    "offset": 1597700416,
    "partner": 1597701760,
    "component": 4793101250,
    "rank": 1,
    "receiver": 1597700419
  },
  {
    "id": "l202-two-seam-work",
    "title": "A reinforcing middle face accompanies higher formation work · Level 202",
    "category": "Census",
    "board": "L202",
    "href": "native-inspection.html?board=l202&id=4290780980&source=1430260326&stage=formation",
    "suiteFiles": [
      "mining-results.json"
    ],
    "summary": "Replay the registered example and compare it with the complete Level 202 footprint census.",
    "observations": [
      "Among two-seam footprints with middle face magnitude 2, the fraction paying above the two-half-gap minimum. The Level 202 result was 12,947 of 18,065 cases (71.67%).",
      "The comparison uses two seams in both groups. The reinforcing group also pays more per seam within each of four formation-rank ranges and each orientation-count group on both boards.",
      "Middle face zero gave 30.59%."
    ],
    "kind": "archive",
    "scope": "Footprint census · recorded example",
    "group": "mining",
    "component": 4290780980,
    "offset": 1430260326,
    "partner": 1430260332,
    "rank": 16
  },
  {
    "id": "l13-two-seam-work",
    "title": "A reinforcing middle face accompanies higher formation work · Level 13",
    "category": "Census",
    "board": "L13",
    "href": "native-inspection.html?board=l13&id=7177&source=2392&stage=formation",
    "suiteFiles": [
      "mining-results.json"
    ],
    "summary": "Replay the registered example and compare it with the complete Level 13 footprint census.",
    "observations": [
      "Among two-seam footprints with middle face magnitude 2, the fraction paying above the two-half-gap minimum. The Level 13 result was 1,004 of 1,374 cases (73.07%).",
      "The comparison uses two seams in both groups. The reinforcing group also pays more per seam within each of four formation-rank ranges and each orientation-count group on both boards.",
      "Middle face zero gave 30.57%."
    ],
    "kind": "archive",
    "scope": "Footprint census · recorded example",
    "group": "mining",
    "component": 7177,
    "offset": 2392,
    "partner": 2395,
    "rank": 15
  },
  {
    "id": "l202-face-composition",
    "title": "Two repairs can cancel on their shared face · Level 202",
    "category": "Census",
    "board": "L202",
    "href": "native-inspection.html?board=l202&id=4290773008&source=1430257669&stage=formation",
    "suiteFiles": [
      "mining-results.json"
    ],
    "summary": "Replay the registered example and compare it with the complete Level 202 footprint census.",
    "observations": [
      "Fraction of two-seam paths whose two signed contributions cancel on the middle face. The Level 202 result was 22,166 of 40,231 cases (55.10%).",
      "The other two-seam paths reinforce to magnitude 2. Summing signed unit seam contributions reproduced every face reading, including all branched footprints. This is composition of recorded screen marks. Binding or fusion would require a time-ordered product and its own readout."
    ],
    "kind": "archive",
    "scope": "Footprint census · recorded example",
    "group": "mining",
    "component": 4290773008,
    "offset": 1430257669,
    "partner": 1430257671,
    "rank": 39
  },
  {
    "id": "l13-face-composition",
    "title": "Two repairs can cancel on their shared face · Level 13",
    "category": "Census",
    "board": "L13",
    "href": "native-inspection.html?board=l13&id=1984&source=661&stage=formation",
    "suiteFiles": [
      "mining-results.json"
    ],
    "summary": "Replay the registered example and compare it with the complete Level 13 footprint census.",
    "observations": [
      "Fraction of two-seam paths whose two signed contributions cancel on the middle face. The Level 13 result was 1,691 of 3,065 cases (55.17%).",
      "The other two-seam paths reinforce to magnitude 2. Summing signed unit seam contributions reproduced every face reading, including all branched footprints. This is composition of recorded screen marks. Binding or fusion would require a time-ordered product and its own readout."
    ],
    "kind": "archive",
    "scope": "Footprint census · recorded example",
    "group": "mining",
    "component": 1984,
    "offset": 661,
    "partner": 663,
    "rank": 29
  },
  {
    "id": "l202-quiet-bound",
    "title": "Every extra bond half-gap links to a later quiet contact · Level 202",
    "category": "Census",
    "board": "L202",
    "href": "native-inspection.html?board=l202&id=4290796885&source=1430265628&stage=formation",
    "suiteFiles": [
      "mining-results.json"
    ],
    "summary": "Replay the registered example and compare it with the complete Level 202 footprint census.",
    "observations": [
      "Among seams paying more than one bond half-gap, the fraction with at least payout minus one later ordinary contacts at the two ends. The Level 202 result was 133,384 of 133,384 cases (100.00%).",
      "Checking each contributing exterior port gives a later quiet reading on that very port for all 159,794 extra half-gaps. At a quiet return the conditional sharp site and bond work is zero at fixed exterior loads. An appointment rank orders services. A maintenance rate per physical tick requires a measured clock interval and work over that interval."
    ],
    "kind": "archive",
    "scope": "Footprint census · recorded example",
    "group": "mining",
    "component": 4290796885,
    "offset": 1430265628,
    "partner": 1430265631,
    "rank": 1
  },
  {
    "id": "l13-quiet-bound",
    "title": "Every extra bond half-gap links to a later quiet contact · Level 13",
    "category": "Census",
    "board": "L13",
    "href": "native-inspection.html?board=l13&id=1069909&source=356636&stage=formation",
    "suiteFiles": [
      "mining-results.json"
    ],
    "summary": "Replay the registered example and compare it with the complete Level 13 footprint census.",
    "observations": [
      "Among seams paying more than one bond half-gap, the fraction with at least payout minus one later ordinary contacts at the two ends. The Level 13 result was 10,060 of 10,060 cases (100.00%).",
      "Checking each contributing exterior port gives a later quiet reading on that very port for all 159,794 extra half-gaps. At a quiet return the conditional sharp site and bond work is zero at fixed exterior loads. An appointment rank orders services. A maintenance rate per physical tick requires a measured clock interval and work over that interval."
    ],
    "kind": "archive",
    "scope": "Footprint census · recorded example",
    "group": "mining",
    "component": 1069909,
    "offset": 356636,
    "partner": 356639,
    "rank": 5
  },
  {
    "id": "l202-work-screen",
    "title": "Formation work partially predicts the measured two-seam category · Level 202",
    "category": "Census",
    "board": "L202",
    "href": "native-inspection.html?board=l202&id=4290780980&source=1430260326&stage=formation",
    "suiteFiles": [
      "mining-results.json"
    ],
    "summary": "Replay the registered example and compare it with the complete Level 202 footprint census.",
    "observations": [
      "Classify a path as reinforcing if its total payout exceeds two bond half-gaps. The displayed value is the fraction correctly classified. The Level 202 result was 28,333 of 40,231 cases (70.43%).",
      "The threshold comes from the minimum payout of two independently formed seams. The same rule is scored unchanged on both boards. The comparison always chooses the more common category. Individual readings overlap.",
      "Always predict cancellation gave 55.10%."
    ],
    "kind": "archive",
    "scope": "Footprint census · recorded example",
    "group": "mining",
    "component": 4290780980,
    "offset": 1430260326,
    "partner": 1430260332,
    "rank": 16
  },
  {
    "id": "l13-work-screen",
    "title": "Formation work partially predicts the measured two-seam category · Level 13",
    "category": "Census",
    "board": "L13",
    "href": "native-inspection.html?board=l13&id=7177&source=2392&stage=formation",
    "suiteFiles": [
      "mining-results.json"
    ],
    "summary": "Replay the registered example and compare it with the complete Level 13 footprint census.",
    "observations": [
      "Classify a path as reinforcing if its total payout exceeds two bond half-gaps. The displayed value is the fraction correctly classified. The Level 13 result was 2,178 of 3,065 cases (71.06%).",
      "The threshold comes from the minimum payout of two independently formed seams. The same rule is scored unchanged on both boards. The comparison always chooses the more common category. Individual readings overlap.",
      "Always predict cancellation gave 55.17%."
    ],
    "kind": "archive",
    "scope": "Footprint census · recorded example",
    "group": "mining",
    "component": 7177,
    "offset": 2392,
    "partner": 2395,
    "rank": 15
  },
  {
    "id": "l202-class-bits",
    "title": "A footprint’s signed shape carries about half a bit on average · Level 202",
    "category": "Census",
    "board": "L202",
    "href": "native-inspection.html?board=l202&id=4290773396&source=1430257798&stage=formation",
    "suiteFiles": [
      "mining-results.json"
    ],
    "summary": "Replay the registered example and compare it with the complete Level 202 footprint census.",
    "observations": [
      "Mean signed-class self-information when a complete footprint is sampled uniformly from that board. The Level 202 result was 0.54576 bits per footprint across 528,330 complete footprints.",
      "One-seam dipoles dominate both catalogues. Rare classes have much larger individual surprisal. This entropy belongs to the distribution of signed classes in this sampling scheme."
    ],
    "kind": "archive",
    "scope": "Footprint census · recorded example",
    "group": "mining",
    "component": 4290773396,
    "offset": 1430257798,
    "partner": 1430257804,
    "rank": 2
  },
  {
    "id": "l13-class-bits",
    "title": "A footprint’s signed shape carries about half a bit on average · Level 13",
    "category": "Census",
    "board": "L13",
    "href": "native-inspection.html?board=l13&id=499&source=166&stage=formation",
    "suiteFiles": [
      "mining-results.json"
    ],
    "summary": "Replay the registered example and compare it with the complete Level 13 footprint census.",
    "observations": [
      "Mean signed-class self-information when a complete footprint is sampled uniformly from that board. The Level 13 result was 0.55115 bits per footprint across 39,823 complete footprints.",
      "One-seam dipoles dominate both catalogues. Rare classes have much larger individual surprisal. This entropy belongs to the distribution of signed classes in this sampling scheme."
    ],
    "kind": "archive",
    "scope": "Footprint census · recorded example",
    "group": "mining",
    "component": 499,
    "offset": 166,
    "partner": 167,
    "rank": 6
  },
  {
    "id": "l202-sign-sampling",
    "title": "Very few sampled footprints contain both weak Z readings · Level 202",
    "category": "Census",
    "board": "L202",
    "href": "native-inspection.html?board=l202&id=4290941498&source=1430313832&stage=formation",
    "suiteFiles": [
      "mining-results.json"
    ],
    "summary": "Replay the registered example and compare it with the complete Level 202 footprint census.",
    "observations": [
      "Among footprints with at least one linked Z reading, the fraction with both a corrected lower and upper observation. The Level 202 result was 43 of 24,619 cases (0.17%).",
      "A blank entropy has no Z sample. Empirical entropy zero can result from just one sample. The ordered-load entropy separately follows the observed orientation frequencies of the strict seams."
    ],
    "kind": "archive",
    "scope": "Footprint census · recorded example",
    "group": "mining",
    "component": 4290941498,
    "offset": 1430313832,
    "partner": 1430313844,
    "rank": 23
  },
  {
    "id": "l13-sign-sampling",
    "title": "Very few sampled footprints contain both weak Z readings · Level 13",
    "category": "Census",
    "board": "L13",
    "href": "native-inspection.html?board=l13&id=161780&source=53926&stage=formation",
    "suiteFiles": [
      "mining-results.json"
    ],
    "summary": "Replay the registered example and compare it with the complete Level 13 footprint census.",
    "observations": [
      "Among footprints with at least one linked Z reading, the fraction with both a corrected lower and upper observation. The Level 13 result was 4 of 1,876 cases (0.21%).",
      "A blank entropy has no Z sample. Empirical entropy zero can result from just one sample. The ordered-load entropy separately follows the observed orientation frequencies of the strict seams."
    ],
    "kind": "archive",
    "scope": "Footprint census · recorded example",
    "group": "mining",
    "component": 161780,
    "offset": 53926,
    "partner": 53932,
    "rank": 5
  },
  {
    "id": "l13-different-bond-work-first",
    "title": "Same measured inputs, different bond work · Level 13 · A",
    "category": "Census",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&id=4075&case=custom&source=1358",
    "suiteFiles": [
      "formation-predictors.json"
    ],
    "summary": "Two different formations have the same input signature on the specified local reader.",
    "observations": [
      "The held site and bond readings were -1 gaps and -1 half-gaps here, compared with +0 and +0 at source 15958.",
      "The two rims jointly registered 0 load hops here and 0 at the matched source."
    ],
    "kind": "archive",
    "scope": "Matched local input records",
    "group": "matched-comparisons",
    "offset": 1358,
    "partner": 1359,
    "component": 4075,
    "rank": 15
  },
  {
    "id": "l13-different-bond-work-second",
    "title": "Same measured inputs, different bond work · Level 13 · B",
    "category": "Census",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&id=47874&case=custom&source=15958",
    "suiteFiles": [
      "formation-predictors.json"
    ],
    "summary": "Two different formations have the same input signature on the specified local reader.",
    "observations": [
      "The held site and bond readings were +0 gaps and +0 half-gaps here, compared with -1 and -1 at source 1358.",
      "The two rims jointly registered 0 load hops here and 0 at the matched source."
    ],
    "kind": "archive",
    "scope": "Matched local input records",
    "group": "matched-comparisons",
    "offset": 15958,
    "partner": 16089,
    "component": 47874,
    "rank": 15
  },
  {
    "id": "l13-different-motion-first",
    "title": "Same measured inputs, different load motion · Level 13 · A",
    "category": "Census",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&id=4075&case=custom&source=1358",
    "suiteFiles": [
      "formation-predictors.json"
    ],
    "summary": "Two different formations have the same input signature on the specified local reader.",
    "observations": [
      "The held site and bond readings were -1 gaps and -1 half-gaps here, compared with +0 and +0 at source 15958.",
      "The two rims jointly registered 0 load hops here and 0 at the matched source."
    ],
    "kind": "archive",
    "scope": "Matched local input records",
    "group": "matched-comparisons",
    "offset": 1358,
    "partner": 1359,
    "component": 4075,
    "rank": 15
  },
  {
    "id": "l13-different-motion-second",
    "title": "Same measured inputs, different load motion · Level 13 · B",
    "category": "Census",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&id=47874&case=custom&source=15958",
    "suiteFiles": [
      "formation-predictors.json"
    ],
    "summary": "Two different formations have the same input signature on the specified local reader.",
    "observations": [
      "The held site and bond readings were +0 gaps and +0 half-gaps here, compared with -1 and -1 at source 1358.",
      "The two rims jointly registered 0 load hops here and 0 at the matched source."
    ],
    "kind": "archive",
    "scope": "Matched local input records",
    "group": "matched-comparisons",
    "offset": 15958,
    "partner": 16089,
    "component": 47874,
    "rank": 15
  },
  {
    "id": "l13-different-rim-motion-first",
    "title": "Same local signature, different two-rim motion · Level 13 · A",
    "category": "Census",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&id=2812&case=custom&source=937",
    "suiteFiles": [
      "formation-predictors.json"
    ],
    "summary": "Two different formations have the same input signature on the specified local reader.",
    "observations": [
      "The held site and bond readings were +0 gaps and +0 half-gaps here, compared with +0 and +0 at source 270885.",
      "The two rims jointly registered 0 load hops here and 1 at the matched source."
    ],
    "kind": "archive",
    "scope": "Matched local input records",
    "group": "matched-comparisons",
    "offset": 937,
    "partner": 939,
    "component": 2812,
    "rank": 12
  },
  {
    "id": "l13-different-rim-motion-second",
    "title": "Same local signature, different two-rim motion · Level 13 · B",
    "category": "Census",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&id=812657&case=custom&source=270885",
    "suiteFiles": [
      "formation-predictors.json"
    ],
    "summary": "Two different formations have the same input signature on the specified local reader.",
    "observations": [
      "The held site and bond readings were +0 gaps and +0 half-gaps here, compared with +0 and +0 at source 937.",
      "The two rims jointly registered 1 load hops here and 0 at the matched source."
    ],
    "kind": "archive",
    "scope": "Matched local input records",
    "group": "matched-comparisons",
    "offset": 270885,
    "partner": 270906,
    "component": 812657,
    "rank": 12
  },
  {
    "id": "l13-opposite-site-work-first",
    "title": "Same measured inputs, opposite site work · Level 13 · A",
    "category": "Census",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&id=23816&case=custom&source=7938",
    "suiteFiles": [
      "formation-predictors.json"
    ],
    "summary": "Two different formations have the same input signature on the specified local reader.",
    "observations": [
      "The held site and bond readings were -1 gaps and +0 half-gaps here, compared with +1 and +0 at source 275341.",
      "The two rims jointly registered 0 load hops here and 0 at the matched source."
    ],
    "kind": "archive",
    "scope": "Matched local input records",
    "group": "matched-comparisons",
    "offset": 7938,
    "partner": 7950,
    "component": 23816,
    "rank": 5
  },
  {
    "id": "l13-opposite-site-work-second",
    "title": "Same measured inputs, opposite site work · Level 13 · B",
    "category": "Census",
    "board": "L13",
    "href": "campaign-archive.html?board=l13&id=826024&case=custom&source=275341",
    "suiteFiles": [
      "formation-predictors.json"
    ],
    "summary": "Two different formations have the same input signature on the specified local reader.",
    "observations": [
      "The held site and bond readings were +1 gaps and +0 half-gaps here, compared with -1 and +0 at source 7938.",
      "The two rims jointly registered 0 load hops here and 0 at the matched source."
    ],
    "kind": "archive",
    "scope": "Matched local input records",
    "group": "matched-comparisons",
    "offset": 275341,
    "partner": 275343,
    "component": 826024,
    "rank": 5
  },
  {
    "id": "l202-different-bond-work-first",
    "title": "Same measured inputs, different bond work · Level 202 · A",
    "category": "Census",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&id=4290777520&case=custom&source=1430259173",
    "suiteFiles": [
      "formation-predictors.json"
    ],
    "summary": "Two different formations have the same input signature on the specified local reader.",
    "observations": [
      "The held site and bond readings were -1 gaps and -1 half-gaps here, compared with +0 and +0 at source 1430352200.",
      "The two rims jointly registered 0 load hops here and 1 at the matched source."
    ],
    "kind": "archive",
    "scope": "Matched local input records",
    "group": "matched-comparisons",
    "offset": 1430259173,
    "partner": 1430259175,
    "component": 4290777520,
    "rank": 13
  },
  {
    "id": "l202-different-bond-work-second",
    "title": "Same measured inputs, different bond work · Level 202 · B",
    "category": "Census",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&id=4291056602&case=custom&source=1430352200",
    "suiteFiles": [
      "formation-predictors.json"
    ],
    "summary": "Two different formations have the same input signature on the specified local reader.",
    "observations": [
      "The held site and bond readings were +0 gaps and +0 half-gaps here, compared with -1 and -1 at source 1430259173.",
      "The two rims jointly registered 1 load hops here and 0 at the matched source."
    ],
    "kind": "archive",
    "scope": "Matched local input records",
    "group": "matched-comparisons",
    "offset": 1430352200,
    "partner": 1430352248,
    "component": 4291056602,
    "rank": 13
  },
  {
    "id": "l202-different-motion-first",
    "title": "Same measured inputs, different load motion · Level 202 · A",
    "category": "Census",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&id=4290777520&case=custom&source=1430259173",
    "suiteFiles": [
      "formation-predictors.json"
    ],
    "summary": "Two different formations have the same input signature on the specified local reader.",
    "observations": [
      "The held site and bond readings were -1 gaps and -1 half-gaps here, compared with +0 and +0 at source 1430352200.",
      "The two rims jointly registered 0 load hops here and 1 at the matched source."
    ],
    "kind": "archive",
    "scope": "Matched local input records",
    "group": "matched-comparisons",
    "offset": 1430259173,
    "partner": 1430259175,
    "component": 4290777520,
    "rank": 13
  },
  {
    "id": "l202-different-motion-second",
    "title": "Same measured inputs, different load motion · Level 202 · B",
    "category": "Census",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&id=4291056602&case=custom&source=1430352200",
    "suiteFiles": [
      "formation-predictors.json"
    ],
    "summary": "Two different formations have the same input signature on the specified local reader.",
    "observations": [
      "The held site and bond readings were +0 gaps and +0 half-gaps here, compared with -1 and -1 at source 1430259173.",
      "The two rims jointly registered 1 load hops here and 0 at the matched source."
    ],
    "kind": "archive",
    "scope": "Matched local input records",
    "group": "matched-comparisons",
    "offset": 1430352200,
    "partner": 1430352248,
    "component": 4291056602,
    "rank": 13
  },
  {
    "id": "l202-different-rim-motion-first",
    "title": "Same local signature, different two-rim motion · Level 202 · A",
    "category": "Census",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&id=4652972263&case=custom&source=1550990754",
    "suiteFiles": [
      "formation-predictors.json"
    ],
    "summary": "Two different formations have the same input signature on the specified local reader.",
    "observations": [
      "The held site and bond readings were +0 gaps and +0 half-gaps here, compared with +0 and +0 at source 1594852894.",
      "The two rims jointly registered 0 load hops here and 1 at the matched source."
    ],
    "kind": "archive",
    "scope": "Matched local input records",
    "group": "matched-comparisons",
    "offset": 1550990754,
    "partner": 1550990755,
    "component": 4652972263,
    "rank": 1
  },
  {
    "id": "l202-different-rim-motion-second",
    "title": "Same local signature, different two-rim motion · Level 202 · B",
    "category": "Census",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&id=4784558683&case=custom&source=1594852894",
    "suiteFiles": [
      "formation-predictors.json"
    ],
    "summary": "Two different formations have the same input signature on the specified local reader.",
    "observations": [
      "The held site and bond readings were +0 gaps and +0 half-gaps here, compared with +0 and +0 at source 1550990754.",
      "The two rims jointly registered 1 load hops here and 0 at the matched source."
    ],
    "kind": "archive",
    "scope": "Matched local input records",
    "group": "matched-comparisons",
    "offset": 1594852894,
    "partner": 1594852895,
    "component": 4784558683,
    "rank": 1
  },
  {
    "id": "l202-opposite-site-work-first",
    "title": "Same measured inputs, opposite site work · Level 202 · A",
    "category": "Census",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&id=4290783361&case=custom&source=1430261120",
    "suiteFiles": [
      "formation-predictors.json"
    ],
    "summary": "Two different formations have the same input signature on the specified local reader.",
    "observations": [
      "The held site and bond readings were -1 gaps and +0 half-gaps here, compared with +1 and +0 at source 1549320002.",
      "The two rims jointly registered 0 load hops here and 0 at the matched source."
    ],
    "kind": "archive",
    "scope": "Matched local input records",
    "group": "matched-comparisons",
    "offset": 1430261120,
    "partner": 1430261123,
    "component": 4290783361,
    "rank": 28
  },
  {
    "id": "l202-opposite-site-work-second",
    "title": "Same measured inputs, opposite site work · Level 202 · B",
    "category": "Census",
    "board": "L202",
    "href": "campaign-archive.html?board=l202&id=4647960003&case=custom&source=1549320002",
    "suiteFiles": [
      "formation-predictors.json"
    ],
    "summary": "Two different formations have the same input signature on the specified local reader.",
    "observations": [
      "The held site and bond readings were +1 gaps and +0 half-gaps here, compared with -1 and +0 at source 1430261120.",
      "The two rims jointly registered 0 load hops here and 0 at the matched source."
    ],
    "kind": "archive",
    "scope": "Matched local input records",
    "group": "matched-comparisons",
    "offset": 1549320002,
    "partner": 1549320014,
    "component": 4647960003,
    "rank": 28
  },
  {
    "id": "herald-l13-41069",
    "title": "Herald at source 41069 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=123184&source=41069&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Branched component, formation sign -1, rank 31.",
    "observations": [
      "The one-ended inward swap was accepted 5,537 times in 32,768 preparations. The accepted branch gave 3.00588 [2.72393, 3.28784] exchange units and a clock of 2.99596 per exposure."
    ],
    "kind": "instrument",
    "offset": 41069,
    "partner": 41071,
    "rank": 31,
    "component": 123184,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-261770",
    "title": "Herald at source 261770 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=785305&source=261770&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Branched component, formation sign -1, rank 2.",
    "observations": [
      "The one-ended inward swap was accepted 5,443 times in 32,768 preparations. The accepted branch gave 2.99635 [2.71481, 3.27789] exchange units and a clock of 2.99839 per exposure."
    ],
    "kind": "instrument",
    "offset": 261770,
    "partner": 261817,
    "rank": 2,
    "component": 785305,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-422213",
    "title": "Herald at source 422213 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=1266640&source=422213&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Branched component, formation sign -1, rank 20.",
    "observations": [
      "The one-ended inward swap was accepted 5,337 times in 32,768 preparations. The accepted branch gave 2.98190 [2.70039, 3.26340] exchange units and a clock of 3.00103 per exposure."
    ],
    "kind": "instrument",
    "offset": 422213,
    "partner": 422215,
    "rank": 20,
    "component": 1266640,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-684890",
    "title": "Herald at source 684890 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=2054657&source=684890&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Branched component, formation sign -1, rank 2.",
    "observations": [
      "The one-ended inward swap was accepted 5,416 times in 32,768 preparations. The accepted branch gave 2.99387 [2.71104, 3.27671] exchange units and a clock of 3.00764 per exposure."
    ],
    "kind": "instrument",
    "offset": 684890,
    "partner": 684893,
    "rank": 2,
    "component": 2054657,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-238885",
    "title": "Herald at source 238885 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=716655&source=238885&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Branched component, formation sign 1, rank 9.",
    "observations": [
      "The one-ended inward swap was accepted 5,528 times in 32,768 preparations. The accepted branch gave 2.99737 [2.71527, 3.27946] exchange units and a clock of 2.99722 per exposure."
    ],
    "kind": "instrument",
    "offset": 238885,
    "partner": 238893,
    "rank": 9,
    "component": 716655,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-446978",
    "title": "Herald at source 446978 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=1340936&source=446978&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Branched component, formation sign 1, rank 45.",
    "observations": [
      "The one-ended inward swap was accepted 5,468 times in 32,768 preparations. The accepted branch gave 2.98569 [2.70303, 3.26834] exchange units and a clock of 3.00439 per exposure."
    ],
    "kind": "instrument",
    "offset": 446978,
    "partner": 446990,
    "rank": 45,
    "component": 1340936,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-494004",
    "title": "Herald at source 494004 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=1481977&source=494004&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Branched component, formation sign 1, rank 10.",
    "observations": [
      "The one-ended inward swap was accepted 5,468 times in 32,768 preparations. The accepted branch gave 2.99534 [2.71403, 3.27664] exchange units and a clock of 2.99943 per exposure."
    ],
    "kind": "instrument",
    "offset": 494004,
    "partner": 494007,
    "rank": 10,
    "component": 1481977,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-909521",
    "title": "Herald at source 909521 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=2728418&source=909521&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Branched component, formation sign 1, rank 7.",
    "observations": [
      "The one-ended inward swap was accepted 5,464 times in 32,768 preparations. The accepted branch gave 2.99270 [2.71013, 3.27528] exchange units and a clock of 2.99633 per exposure."
    ],
    "kind": "instrument",
    "offset": 909521,
    "partner": 909523,
    "rank": 7,
    "component": 2728418,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-135256",
    "title": "Herald at source 135256 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=405768&source=135256&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Extended balanced path, formation sign -1, rank 44.",
    "observations": [
      "The one-ended inward swap was accepted 5,519 times in 32,768 preparations. The accepted branch gave 2.97367 [2.69204, 3.25531] exchange units and a clock of 2.99942 per exposure."
    ],
    "kind": "instrument",
    "offset": 135256,
    "partner": 135972,
    "rank": 44,
    "component": 405768,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-404681",
    "title": "Herald at source 404681 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=1214043&source=404681&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Extended balanced path, formation sign -1, rank 33.",
    "observations": [
      "The one-ended inward swap was accepted 5,475 times in 32,768 preparations. The accepted branch gave 3.01180 [2.72873, 3.29486] exchange units and a clock of 2.99568 per exposure."
    ],
    "kind": "instrument",
    "offset": 404681,
    "partner": 404686,
    "rank": 33,
    "component": 1214043,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-671474",
    "title": "Herald at source 671474 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=2014423&source=671474&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Extended balanced path, formation sign -1, rank 6.",
    "observations": [
      "The one-ended inward swap was accepted 5,555 times in 32,768 preparations. The accepted branch gave 2.98710 [2.70481, 3.26938] exchange units and a clock of 3.00598 per exposure."
    ],
    "kind": "instrument",
    "offset": 671474,
    "partner": 671475,
    "rank": 6,
    "component": 2014423,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-919652",
    "title": "Herald at source 919652 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=1773002&source=919652&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Extended balanced path, formation sign -1, rank 18.",
    "observations": [
      "The one-ended inward swap was accepted 5,466 times in 32,768 preparations. The accepted branch gave 2.98786 [2.70627, 3.26945] exchange units and a clock of 3.00300 per exposure."
    ],
    "kind": "instrument",
    "offset": 919652,
    "partner": 919672,
    "rank": 18,
    "component": 1773002,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-127596",
    "title": "Herald at source 127596 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=382760&source=127596&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Extended balanced path, formation sign 1, rank 23.",
    "observations": [
      "The one-ended inward swap was accepted 5,329 times in 32,768 preparations. The accepted branch gave 2.97302 [2.69021, 3.25584] exchange units and a clock of 3.00221 per exposure."
    ],
    "kind": "instrument",
    "offset": 127596,
    "partner": 127599,
    "rank": 23,
    "component": 382760,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-402834",
    "title": "Herald at source 402834 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=1208502&source=402834&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Extended balanced path, formation sign 1, rank 8.",
    "observations": [
      "The one-ended inward swap was accepted 5,496 times in 32,768 preparations. The accepted branch gave 2.97247 [2.69036, 3.25458] exchange units and a clock of 3.00228 per exposure."
    ],
    "kind": "instrument",
    "offset": 402834,
    "partner": 408161,
    "rank": 8,
    "component": 1208502,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-662834",
    "title": "Herald at source 662834 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=1988499&source=662834&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Extended balanced path, formation sign 1, rank 36.",
    "observations": [
      "The one-ended inward swap was accepted 5,403 times in 32,768 preparations. The accepted branch gave 3.00694 [2.72438, 3.28950] exchange units and a clock of 3.00036 per exposure."
    ],
    "kind": "instrument",
    "offset": 662834,
    "partner": 662835,
    "rank": 36,
    "component": 1988499,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-918048",
    "title": "Herald at source 918048 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=2754145&source=918048&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Extended balanced path, formation sign 1, rank 46.",
    "observations": [
      "The one-ended inward swap was accepted 5,348 times in 32,768 preparations. The accepted branch gave 3.00099 [2.71917, 3.28281] exchange units and a clock of 2.99670 per exposure."
    ],
    "kind": "instrument",
    "offset": 918048,
    "partner": 918051,
    "rank": 46,
    "component": 2754145,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-140002",
    "title": "Herald at source 140002 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=420003&source=140002&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Path with internal face sum, formation sign -1, rank 13.",
    "observations": [
      "The one-ended inward swap was accepted 5,361 times in 32,768 preparations. The accepted branch gave 2.97864 [2.69727, 3.26001] exchange units and a clock of 3.00382 per exposure."
    ],
    "kind": "instrument",
    "offset": 140002,
    "partner": 140003,
    "rank": 13,
    "component": 420003,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-409698",
    "title": "Herald at source 409698 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=1229095&source=409698&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Path with internal face sum, formation sign -1, rank 18.",
    "observations": [
      "The one-ended inward swap was accepted 5,552 times in 32,768 preparations. The accepted branch gave 3.00879 [2.72632, 3.29125] exchange units and a clock of 2.99864 per exposure."
    ],
    "kind": "instrument",
    "offset": 409698,
    "partner": 409699,
    "rank": 18,
    "component": 1229095,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-664017",
    "title": "Herald at source 664017 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=1992052&source=664017&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Path with internal face sum, formation sign -1, rank 29.",
    "observations": [
      "The one-ended inward swap was accepted 5,337 times in 32,768 preparations. The accepted branch gave 3.00062 [2.71821, 3.28302] exchange units and a clock of 2.99922 per exposure."
    ],
    "kind": "instrument",
    "offset": 664017,
    "partner": 664019,
    "rank": 29,
    "component": 1992052,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-932186",
    "title": "Herald at source 932186 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=2796559&source=932186&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Path with internal face sum, formation sign -1, rank 22.",
    "observations": [
      "The one-ended inward swap was accepted 5,576 times in 32,768 preparations. The accepted branch gave 2.98269 [2.70000, 3.26538] exchange units and a clock of 2.99758 per exposure."
    ],
    "kind": "instrument",
    "offset": 932186,
    "partner": 932187,
    "rank": 22,
    "component": 2796559,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-123094",
    "title": "Herald at source 123094 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=369126&source=123094&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Path with internal face sum, formation sign 1, rank 12.",
    "observations": [
      "The one-ended inward swap was accepted 5,406 times in 32,768 preparations. The accepted branch gave 2.99144 [2.70984, 3.27305] exchange units and a clock of 3.00194 per exposure."
    ],
    "kind": "instrument",
    "offset": 123094,
    "partner": 123100,
    "rank": 12,
    "component": 369126,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-387249",
    "title": "Herald at source 387249 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=1161748&source=387249&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Path with internal face sum, formation sign 1, rank 13.",
    "observations": [
      "The one-ended inward swap was accepted 5,414 times in 32,768 preparations. The accepted branch gave 3.02833 [2.74653, 3.31013] exchange units and a clock of 2.99721 per exposure."
    ],
    "kind": "instrument",
    "offset": 387249,
    "partner": 387251,
    "rank": 13,
    "component": 1161748,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-662249",
    "title": "Herald at source 662249 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=1986748&source=662249&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Path with internal face sum, formation sign 1, rank 44.",
    "observations": [
      "The one-ended inward swap was accepted 5,522 times in 32,768 preparations. The accepted branch gave 2.98774 [2.70661, 3.26887] exchange units and a clock of 2.99723 per exposure."
    ],
    "kind": "instrument",
    "offset": 662249,
    "partner": 662251,
    "rank": 44,
    "component": 1986748,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-929641",
    "title": "Herald at source 929641 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=2788902&source=929641&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Path with internal face sum, formation sign 1, rank 26.",
    "observations": [
      "The one-ended inward swap was accepted 5,445 times in 32,768 preparations. The accepted branch gave 2.98886 [2.70565, 3.27207] exchange units and a clock of 2.99883 per exposure."
    ],
    "kind": "instrument",
    "offset": 929641,
    "partner": 929646,
    "rank": 26,
    "component": 2788902,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-133973",
    "title": "Herald at source 133973 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=401921&source=133973&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Single seam dipole, formation sign -1, rank 2.",
    "observations": [
      "The one-ended inward swap was accepted 5,519 times in 32,768 preparations. The accepted branch gave 2.99216 [2.71128, 3.27305] exchange units and a clock of 2.99804 per exposure."
    ],
    "kind": "instrument",
    "offset": 133973,
    "partner": 134006,
    "rank": 2,
    "component": 401921,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-400417",
    "title": "Herald at source 400417 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=1201251&source=400417&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Single seam dipole, formation sign -1, rank 39.",
    "observations": [
      "The one-ended inward swap was accepted 5,461 times in 32,768 preparations. The accepted branch gave 3.01991 [2.73793, 3.30190] exchange units and a clock of 3.00291 per exposure."
    ],
    "kind": "instrument",
    "offset": 400417,
    "partner": 400428,
    "rank": 39,
    "component": 1201251,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-658346",
    "title": "Herald at source 658346 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=1975040&source=658346&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Single seam dipole, formation sign -1, rank 40.",
    "observations": [
      "The one-ended inward swap was accepted 5,658 times in 32,768 preparations. The accepted branch gave 2.99904 [2.71664, 3.28143] exchange units and a clock of 3.00425 per exposure."
    ],
    "kind": "instrument",
    "offset": 658346,
    "partner": 658349,
    "rank": 40,
    "component": 1975040,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-918633",
    "title": "Herald at source 918633 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=2755899&source=918633&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Single seam dipole, formation sign -1, rank 36.",
    "observations": [
      "The one-ended inward swap was accepted 5,471 times in 32,768 preparations. The accepted branch gave 3.00377 [2.72234, 3.28520] exchange units and a clock of 2.99990 per exposure."
    ],
    "kind": "instrument",
    "offset": 918633,
    "partner": 918638,
    "rank": 36,
    "component": 2755899,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-135264",
    "title": "Herald at source 135264 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=405792&source=135264&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Single seam dipole, formation sign 1, rank 5.",
    "observations": [
      "The one-ended inward swap was accepted 5,370 times in 32,768 preparations. The accepted branch gave 2.98696 [2.70471, 3.26921] exchange units and a clock of 2.99621 per exposure."
    ],
    "kind": "instrument",
    "offset": 135264,
    "partner": 180368,
    "rank": 5,
    "component": 405792,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-398978",
    "title": "Herald at source 398978 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=1196936&source=398978&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Single seam dipole, formation sign 1, rank 25.",
    "observations": [
      "The one-ended inward swap was accepted 5,506 times in 32,768 preparations. The accepted branch gave 3.00271 [2.72087, 3.28454] exchange units and a clock of 3.00405 per exposure."
    ],
    "kind": "instrument",
    "offset": 398978,
    "partner": 398990,
    "rank": 25,
    "component": 1196936,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-659540",
    "title": "Herald at source 659540 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=1978622&source=659540&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Single seam dipole, formation sign 1, rank 21.",
    "observations": [
      "The one-ended inward swap was accepted 5,401 times in 32,768 preparations. The accepted branch gave 2.99425 [2.71378, 3.27473] exchange units and a clock of 3.00793 per exposure."
    ],
    "kind": "instrument",
    "offset": 659540,
    "partner": 659672,
    "rank": 21,
    "component": 1978622,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-916278",
    "title": "Herald at source 916278 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&id=2748835&source=916278&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Single seam dipole, formation sign 1, rank 9.",
    "observations": [
      "The one-ended inward swap was accepted 5,490 times in 32,768 preparations. The accepted branch gave 2.98564 [2.70390, 3.26739] exchange units and a clock of 2.99949 per exposure."
    ],
    "kind": "instrument",
    "offset": 916278,
    "partner": 916279,
    "rank": 9,
    "component": 2748835,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-32856",
    "title": "Herald at source 32856 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&station=32856&source=32856&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Supplemental, formation sign -1, rank 10.",
    "observations": [
      "The one-ended inward swap was accepted 5,446 times in 32,768 preparations. The accepted branch gave 3.01719 [2.73398, 3.30039] exchange units and a clock of 2.99867 per exposure."
    ],
    "kind": "instrument",
    "offset": 32856,
    "partner": 33572,
    "rank": 10,
    "component": null,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-273446",
    "title": "Herald at source 273446 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&station=273446&source=273446&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Supplemental, formation sign -1, rank 17.",
    "observations": [
      "The one-ended inward swap was accepted 5,326 times in 32,768 preparations. The accepted branch gave 3.00094 [2.71934, 3.28253] exchange units and a clock of 2.99754 per exposure."
    ],
    "kind": "instrument",
    "offset": 273446,
    "partner": 273447,
    "rank": 17,
    "component": null,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-413192",
    "title": "Herald at source 413192 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&station=413240&source=413192&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Supplemental, formation sign -1, rank 18.",
    "observations": [
      "The one-ended inward swap was accepted 5,426 times in 32,768 preparations. The accepted branch gave 2.97631 [2.69430, 3.25833] exchange units and a clock of 2.99963 per exposure."
    ],
    "kind": "instrument",
    "offset": 413192,
    "partner": 413240,
    "rank": 18,
    "component": null,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-627237",
    "title": "Herald at source 627237 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&station=627237&source=627237&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Supplemental, formation sign -1, rank 4.",
    "observations": [
      "The one-ended inward swap was accepted 5,344 times in 32,768 preparations. The accepted branch gave 2.99501 [2.71304, 3.27698] exchange units and a clock of 2.99866 per exposure."
    ],
    "kind": "instrument",
    "offset": 627237,
    "partner": 627245,
    "rank": 4,
    "component": null,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-34544",
    "title": "Herald at source 34544 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&station=34544&source=34544&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Supplemental, formation sign 1, rank 10.",
    "observations": [
      "The one-ended inward swap was accepted 5,412 times in 32,768 preparations. The accepted branch gave 3.00835 [2.72648, 3.29022] exchange units and a clock of 2.99948 per exposure."
    ],
    "kind": "instrument",
    "offset": 34544,
    "partner": 34547,
    "rank": 10,
    "component": null,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-270372",
    "title": "Herald at source 270372 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&station=270372&source=270372&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Supplemental, formation sign 1, rank 2.",
    "observations": [
      "The one-ended inward swap was accepted 5,456 times in 32,768 preparations. The accepted branch gave 3.01471 [2.73161, 3.29781] exchange units and a clock of 3.00503 per exposure."
    ],
    "kind": "instrument",
    "offset": 270372,
    "partner": 270392,
    "rank": 2,
    "component": null,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-533749",
    "title": "Herald at source 533749 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&station=533749&source=533749&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Supplemental, formation sign 1, rank 13.",
    "observations": [
      "The one-ended inward swap was accepted 5,537 times in 32,768 preparations. The accepted branch gave 2.99164 [2.70904, 3.27424] exchange units and a clock of 3.00273 per exposure."
    ],
    "kind": "instrument",
    "offset": 533749,
    "partner": 533751,
    "rank": 13,
    "component": null,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l13-628772",
    "title": "Herald at source 628772 · Level 13",
    "category": "Herald replication",
    "board": "L13",
    "href": "campaign-herald.html?board=l13&station=628772&source=628772&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Supplemental, formation sign 1, rank 1.",
    "observations": [
      "The one-ended inward swap was accepted 5,502 times in 32,768 preparations. The accepted branch gave 2.98541 [2.70324, 3.26758] exchange units and a clock of 2.99609 per exposure."
    ],
    "kind": "instrument",
    "offset": 628772,
    "partner": 628775,
    "rank": 1,
    "component": null,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1547814805",
    "title": "Herald at source 1547814805 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4643444364&source=1547814805&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Branched component, formation sign -1, rank 11.",
    "observations": [
      "The one-ended inward swap was accepted 5,496 times in 32,768 preparations. The accepted branch gave 2.97394 [2.69226, 3.25561] exchange units and a clock of 2.99896 per exposure."
    ],
    "kind": "instrument",
    "offset": 1547814805,
    "partner": 1547814813,
    "rank": 11,
    "component": 4643444364,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1569167009",
    "title": "Herald at source 1569167009 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4707501024&source=1569167009&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Branched component, formation sign -1, rank 22.",
    "observations": [
      "The one-ended inward swap was accepted 5,448 times in 32,768 preparations. The accepted branch gave 2.97674 [2.69506, 3.25843] exchange units and a clock of 2.99979 per exposure."
    ],
    "kind": "instrument",
    "offset": 1569167009,
    "partner": 1569167011,
    "rank": 22,
    "component": 4707501024,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1594258658",
    "title": "Herald at source 1594258658 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4782775728&source=1594258658&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Branched component, formation sign -1, rank 38.",
    "observations": [
      "The one-ended inward swap was accepted 5,463 times in 32,768 preparations. The accepted branch gave 3.00898 [2.72719, 3.29077] exchange units and a clock of 3.00487 per exposure."
    ],
    "kind": "instrument",
    "offset": 1594258658,
    "partner": 1594258659,
    "rank": 38,
    "component": 4782775728,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1600368894",
    "title": "Herald at source 1600368894 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4801106668&source=1600368894&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Branched component, formation sign -1, rank 4.",
    "observations": [
      "The one-ended inward swap was accepted 5,612 times in 32,768 preparations. The accepted branch gave 2.99149 [2.71052, 3.27246] exchange units and a clock of 2.99555 per exposure."
    ],
    "kind": "instrument",
    "offset": 1600368894,
    "partner": 1600368895,
    "rank": 4,
    "component": 4801106668,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1548640100",
    "title": "Herald at source 1548640100 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4645920223&source=1548640100&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Branched component, formation sign 1, rank 19.",
    "observations": [
      "The one-ended inward swap was accepted 5,408 times in 32,768 preparations. The accepted branch gave 2.98235 [2.69946, 3.26524] exchange units and a clock of 2.99613 per exposure."
    ],
    "kind": "instrument",
    "offset": 1548640100,
    "partner": 1548640103,
    "rank": 19,
    "component": 4645920223,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1571368853",
    "title": "Herald at source 1571368853 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4714106559&source=1571368853&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Branched component, formation sign 1, rank 1.",
    "observations": [
      "The one-ended inward swap was accepted 5,424 times in 32,768 preparations. The accepted branch gave 3.00112 [2.72031, 3.28193] exchange units and a clock of 2.99807 per exposure."
    ],
    "kind": "instrument",
    "offset": 1571368853,
    "partner": 1571368861,
    "rank": 1,
    "component": 4714106559,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1595550262",
    "title": "Herald at source 1595550262 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4786650737&source=1595550262&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Branched component, formation sign 1, rank 20.",
    "observations": [
      "The one-ended inward swap was accepted 5,446 times in 32,768 preparations. The accepted branch gave 3.01580 [2.73420, 3.29740] exchange units and a clock of 3.00554 per exposure."
    ],
    "kind": "instrument",
    "offset": 1595550262,
    "partner": 1595550263,
    "rank": 20,
    "component": 4786650737,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1606972061",
    "title": "Herald at source 1606972061 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4820916171&source=1606972061&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Branched component, formation sign 1, rank 45.",
    "observations": [
      "The one-ended inward swap was accepted 5,443 times in 32,768 preparations. The accepted branch gave 2.99529 [2.71227, 3.27832] exchange units and a clock of 2.99330 per exposure."
    ],
    "kind": "instrument",
    "offset": 1606972061,
    "partner": 1606972063,
    "rank": 45,
    "component": 4820916171,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1548332056",
    "title": "Herald at source 1548332056 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4644991596&source=1548332056&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Extended balanced path, formation sign -1, rank 28.",
    "observations": [
      "The one-ended inward swap was accepted 5,517 times in 32,768 preparations. The accepted branch gave 3.00641 [2.72494, 3.28789] exchange units and a clock of 2.99258 per exposure."
    ],
    "kind": "instrument",
    "offset": 1548332056,
    "partner": 1548332080,
    "rank": 28,
    "component": 4644991596,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1571096310",
    "title": "Herald at source 1571096310 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4713288927&source=1571096310&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Extended balanced path, formation sign -1, rank 17.",
    "observations": [
      "The one-ended inward swap was accepted 5,466 times in 32,768 preparations. The accepted branch gave 3.01457 [2.73207, 3.29707] exchange units and a clock of 2.99794 per exposure."
    ],
    "kind": "instrument",
    "offset": 1571096310,
    "partner": 1571096316,
    "rank": 17,
    "component": 4713288927,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1595159146",
    "title": "Herald at source 1595159146 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4785477438&source=1595159146&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Extended balanced path, formation sign -1, rank 18.",
    "observations": [
      "The one-ended inward swap was accepted 5,419 times in 32,768 preparations. The accepted branch gave 3.00789 [2.72544, 3.29035] exchange units and a clock of 2.99357 per exposure."
    ],
    "kind": "instrument",
    "offset": 1595159146,
    "partner": 1595159157,
    "rank": 18,
    "component": 4785477438,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1606869945",
    "title": "Herald at source 1606869945 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4820609695&source=1606869945&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Extended balanced path, formation sign -1, rank 38.",
    "observations": [
      "The one-ended inward swap was accepted 5,417 times in 32,768 preparations. The accepted branch gave 2.98409 [2.70142, 3.26675] exchange units and a clock of 3.00099 per exposure."
    ],
    "kind": "instrument",
    "offset": 1606869945,
    "partner": 1606869947,
    "rank": 38,
    "component": 4820609695,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1548276386",
    "title": "Herald at source 1548276386 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4644829159&source=1548276386&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Extended balanced path, formation sign 1, rank 16.",
    "observations": [
      "The one-ended inward swap was accepted 5,352 times in 32,768 preparations. The accepted branch gave 2.98949 [2.70678, 3.27219] exchange units and a clock of 2.99512 per exposure."
    ],
    "kind": "instrument",
    "offset": 1548276386,
    "partner": 1548276387,
    "rank": 16,
    "component": 4644829159,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1571049892",
    "title": "Herald at source 1571049892 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4713149594&source=1571049892&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Extended balanced path, formation sign 1, rank 31.",
    "observations": [
      "The one-ended inward swap was accepted 5,549 times in 32,768 preparations. The accepted branch gave 2.98356 [2.70141, 3.26571] exchange units and a clock of 2.99891 per exposure."
    ],
    "kind": "instrument",
    "offset": 1571049892,
    "partner": 1571050264,
    "rank": 31,
    "component": 4713149594,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1595124276",
    "title": "Herald at source 1595124276 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4785372799&source=1595124276&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Extended balanced path, formation sign 1, rank 37.",
    "observations": [
      "The one-ended inward swap was accepted 5,467 times in 32,768 preparations. The accepted branch gave 2.98908 [2.70744, 3.27072] exchange units and a clock of 2.99911 per exposure."
    ],
    "kind": "instrument",
    "offset": 1595124276,
    "partner": 1595124279,
    "rank": 37,
    "component": 4785372799,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1606810569",
    "title": "Herald at source 1606810569 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4820431171&source=1606810569&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Extended balanced path, formation sign 1, rank 37.",
    "observations": [
      "The one-ended inward swap was accepted 5,456 times in 32,768 preparations. The accepted branch gave 3.02229 [2.74078, 3.30379] exchange units and a clock of 2.99825 per exposure."
    ],
    "kind": "instrument",
    "offset": 1606810569,
    "partner": 1606810571,
    "rank": 37,
    "component": 4820431171,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1548180933",
    "title": "Herald at source 1548180933 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4644542799&source=1548180933&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Path with internal face sum, formation sign -1, rank 8.",
    "observations": [
      "The one-ended inward swap was accepted 5,632 times in 32,768 preparations. The accepted branch gave 2.97523 [2.69270, 3.25777] exchange units and a clock of 3.00836 per exposure."
    ],
    "kind": "instrument",
    "offset": 1548180933,
    "partner": 1548180941,
    "rank": 8,
    "component": 4644542799,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1571030721",
    "title": "Herald at source 1571030721 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4713092164&source=1571030721&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Path with internal face sum, formation sign -1, rank 16.",
    "observations": [
      "The one-ended inward swap was accepted 5,504 times in 32,768 preparations. The accepted branch gave 2.99252 [2.71061, 3.27443] exchange units and a clock of 2.99710 per exposure."
    ],
    "kind": "instrument",
    "offset": 1571030721,
    "partner": 1571030723,
    "rank": 16,
    "component": 4713092164,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1595119938",
    "title": "Herald at source 1595119938 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4785359810&source=1595119938&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Path with internal face sum, formation sign -1, rank 33.",
    "observations": [
      "The one-ended inward swap was accepted 5,497 times in 32,768 preparations. The accepted branch gave 3.00221 [2.72030, 3.28412] exchange units and a clock of 3.00723 per exposure."
    ],
    "kind": "instrument",
    "offset": 1595119938,
    "partner": 1595119939,
    "rank": 33,
    "component": 4785359810,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1606875290",
    "title": "Herald at source 1606875290 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4820625852&source=1606875290&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Path with internal face sum, formation sign -1, rank 30.",
    "observations": [
      "The one-ended inward swap was accepted 5,536 times in 32,768 preparations. The accepted branch gave 2.99358 [2.71091, 3.27624] exchange units and a clock of 2.99928 per exposure."
    ],
    "kind": "instrument",
    "offset": 1606875290,
    "partner": 1606875313,
    "rank": 30,
    "component": 4820625852,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1548167065",
    "title": "Herald at source 1548167065 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4644498915&source=1548167065&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Path with internal face sum, formation sign 1, rank 18.",
    "observations": [
      "The one-ended inward swap was accepted 5,516 times in 32,768 preparations. The accepted branch gave 2.99190 [2.71059, 3.27322] exchange units and a clock of 2.99872 per exposure."
    ],
    "kind": "instrument",
    "offset": 1548167065,
    "partner": 1548167070,
    "rank": 18,
    "component": 4644498915,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1571029470",
    "title": "Herald at source 1571029470 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4713088375&source=1571029470&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Path with internal face sum, formation sign 1, rank 30.",
    "observations": [
      "The one-ended inward swap was accepted 5,341 times in 32,768 preparations. The accepted branch gave 2.97861 [2.69663, 3.26058] exchange units and a clock of 3.00857 per exposure."
    ],
    "kind": "instrument",
    "offset": 1571029470,
    "partner": 1571029471,
    "rank": 30,
    "component": 4713088375,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1595112462",
    "title": "Herald at source 1595112462 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4785337347&source=1595112462&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Path with internal face sum, formation sign 1, rank 44.",
    "observations": [
      "The one-ended inward swap was accepted 5,463 times in 32,768 preparations. The accepted branch gave 2.97360 [2.69224, 3.25496] exchange units and a clock of 2.99662 per exposure."
    ],
    "kind": "instrument",
    "offset": 1595112462,
    "partner": 1595112463,
    "rank": 44,
    "component": 4785337347,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1606823190",
    "title": "Herald at source 1606823190 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4820469572&source=1606823190&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Path with internal face sum, formation sign 1, rank 4.",
    "observations": [
      "The one-ended inward swap was accepted 5,477 times in 32,768 preparations. The accepted branch gave 3.00561 [2.72277, 3.28845] exchange units and a clock of 3.00579 per exposure."
    ],
    "kind": "instrument",
    "offset": 1606823190,
    "partner": 1606823196,
    "rank": 4,
    "component": 4820469572,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1548276130",
    "title": "Herald at source 1548276130 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4644828391&source=1548276130&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Single seam dipole, formation sign -1, rank 4.",
    "observations": [
      "The one-ended inward swap was accepted 5,560 times in 32,768 preparations. The accepted branch gave 2.97356 [2.69242, 3.25470] exchange units and a clock of 2.99691 per exposure."
    ],
    "kind": "instrument",
    "offset": 1548276130,
    "partner": 1548276131,
    "rank": 4,
    "component": 4644828391,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1571043644",
    "title": "Herald at source 1571043644 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4713130933&source=1571043644&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Single seam dipole, formation sign -1, rank 8.",
    "observations": [
      "The one-ended inward swap was accepted 5,424 times in 32,768 preparations. The accepted branch gave 2.98858 [2.70625, 3.27091] exchange units and a clock of 3.00218 per exposure."
    ],
    "kind": "instrument",
    "offset": 1571043644,
    "partner": 1571043647,
    "rank": 8,
    "component": 4713130933,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1595139721",
    "title": "Herald at source 1595139721 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4785419164&source=1595139721&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Single seam dipole, formation sign -1, rank 11.",
    "observations": [
      "The one-ended inward swap was accepted 5,563 times in 32,768 preparations. The accepted branch gave 2.99163 [2.70998, 3.27328] exchange units and a clock of 2.99532 per exposure."
    ],
    "kind": "instrument",
    "offset": 1595139721,
    "partner": 1595139723,
    "rank": 11,
    "component": 4785419164,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1606906022",
    "title": "Herald at source 1606906022 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4820718067&source=1606906022&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Single seam dipole, formation sign -1, rank 2.",
    "observations": [
      "The one-ended inward swap was accepted 5,550 times in 32,768 preparations. The accepted branch gave 3.01517 [2.73241, 3.29792] exchange units and a clock of 2.99999 per exposure."
    ],
    "kind": "instrument",
    "offset": 1606906022,
    "partner": 1606906023,
    "rank": 2,
    "component": 4820718067,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1548241458",
    "title": "Herald at source 1548241458 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4644724376&source=1548241458&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Single seam dipole, formation sign 1, rank 4.",
    "observations": [
      "The one-ended inward swap was accepted 5,491 times in 32,768 preparations. The accepted branch gave 2.99997 [2.71872, 3.28122] exchange units and a clock of 3.00316 per exposure."
    ],
    "kind": "instrument",
    "offset": 1548241458,
    "partner": 1548241470,
    "rank": 4,
    "component": 4644724376,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1571071357",
    "title": "Herald at source 1571071357 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4713214072&source=1571071357&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Single seam dipole, formation sign 1, rank 24.",
    "observations": [
      "The one-ended inward swap was accepted 5,411 times in 32,768 preparations. The accepted branch gave 3.01869 [2.73596, 3.30142] exchange units and a clock of 2.99559 per exposure."
    ],
    "kind": "instrument",
    "offset": 1571071357,
    "partner": 1571071359,
    "rank": 24,
    "component": 4713214072,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1595130597",
    "title": "Herald at source 1595130597 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4785391791&source=1595130597&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Single seam dipole, formation sign 1, rank 50.",
    "observations": [
      "The one-ended inward swap was accepted 5,398 times in 32,768 preparations. The accepted branch gave 2.99476 [2.71302, 3.27651] exchange units and a clock of 2.99306 per exposure."
    ],
    "kind": "instrument",
    "offset": 1595130597,
    "partner": 1595130605,
    "rank": 50,
    "component": 4785391791,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1606846789",
    "title": "Herald at source 1606846789 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4820540368&source=1606846789&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Single seam dipole, formation sign 1, rank 9.",
    "observations": [
      "The one-ended inward swap was accepted 5,423 times in 32,768 preparations. The accepted branch gave 2.99239 [2.71136, 3.27342] exchange units and a clock of 3.00540 per exposure."
    ],
    "kind": "instrument",
    "offset": 1606846789,
    "partner": 1606846791,
    "rank": 9,
    "component": 4820540368,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1434124525",
    "title": "Herald at source 1434124525 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&station=1434124525&source=1434124525&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Supplemental, formation sign -1, rank 34.",
    "observations": [
      "The one-ended inward swap was accepted 5,498 times in 32,768 preparations. The accepted branch gave 3.01368 [2.73062, 3.29674] exchange units and a clock of 3.00204 per exposure."
    ],
    "kind": "instrument",
    "offset": 1434124525,
    "partner": 1434124527,
    "rank": 34,
    "component": null,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1551359065",
    "title": "Herald at source 1551359065 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&station=1551359065&source=1551359065&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Supplemental, formation sign -1, rank 9.",
    "observations": [
      "The one-ended inward swap was accepted 5,531 times in 32,768 preparations. The accepted branch gave 3.00657 [2.72531, 3.28782] exchange units and a clock of 3.00220 per exposure."
    ],
    "kind": "instrument",
    "offset": 1551359065,
    "partner": 1551359782,
    "rank": 9,
    "component": null,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1574200168",
    "title": "Herald at source 1574200168 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&station=1574200168&source=1574200168&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Supplemental, formation sign -1, rank 1.",
    "observations": [
      "The one-ended inward swap was accepted 5,481 times in 32,768 preparations. The accepted branch gave 3.00648 [2.72474, 3.28822] exchange units and a clock of 2.98973 per exposure."
    ],
    "kind": "instrument",
    "offset": 1574200168,
    "partner": 1574200180,
    "rank": 1,
    "component": null,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1609179010",
    "title": "Herald at source 1609179010 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&station=1609179010&source=1609179010&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Supplemental, formation sign -1, rank 24.",
    "observations": [
      "The one-ended inward swap was accepted 5,341 times in 32,768 preparations. The accepted branch gave 3.01504 [2.73430, 3.29578] exchange units and a clock of 2.99732 per exposure."
    ],
    "kind": "instrument",
    "offset": 1609179010,
    "partner": 1609179011,
    "rank": 24,
    "component": null,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1451528153",
    "title": "Herald at source 1451528153 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&station=1451528153&source=1451528153&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Supplemental, formation sign 1, rank 11.",
    "observations": [
      "The one-ended inward swap was accepted 5,457 times in 32,768 preparations. The accepted branch gave 3.01167 [2.73023, 3.29311] exchange units and a clock of 2.99863 per exposure."
    ],
    "kind": "instrument",
    "offset": 1451528153,
    "partner": 1451528155,
    "rank": 11,
    "component": null,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1551714916",
    "title": "Herald at source 1551714916 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&station=1551714916&source=1551714916&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Supplemental, formation sign 1, rank 16.",
    "observations": [
      "The one-ended inward swap was accepted 5,405 times in 32,768 preparations. The accepted branch gave 2.97537 [2.69307, 3.25767] exchange units and a clock of 2.99806 per exposure."
    ],
    "kind": "instrument",
    "offset": 1551714916,
    "partner": 1551727000,
    "rank": 16,
    "component": null,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1574343752",
    "title": "Herald at source 1574343752 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&station=1574343752&source=1574343752&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Supplemental, formation sign 1, rank 33.",
    "observations": [
      "The one-ended inward swap was accepted 5,583 times in 32,768 preparations. The accepted branch gave 3.00127 [2.71880, 3.28374] exchange units and a clock of 3.00440 per exposure."
    ],
    "kind": "instrument",
    "offset": 1574343752,
    "partner": 1574352004,
    "rank": 33,
    "component": null,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "herald-l202-1609222978",
    "title": "Herald at source 1609222978 · Level 202",
    "category": "Herald replication",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&station=1609222978&source=1609222978&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Supplemental, formation sign 1, rank 19.",
    "observations": [
      "The one-ended inward swap was accepted 5,384 times in 32,768 preparations. The accepted branch gave 2.97367 [2.69146, 3.25587] exchange units and a clock of 3.00122 per exposure."
    ],
    "kind": "instrument",
    "offset": 1609222978,
    "partner": 1609222979,
    "rank": 19,
    "component": null,
    "scope": "Frozen source · independent replication",
    "group": "herald-replication",
    "series": "Herald replication"
  },
  {
    "id": "frozen-heralds",
    "title": "The eighty frozen formation addresses",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-herald.html?board=l202&id=4643444364&source=1547814805&catalogue=1&operation=source&herald=true&branch=0&time=16",
    "suiteFiles": [
      "birth-herald-strata.json"
    ],
    "summary": "Before opening the detector, freeze four addresses in each board, footprint class and sign stratum.",
    "observations": [
      "Untreated controls accepted zero. One inward swap accepted 437,039 of 2,621,440 births (16.67%). Two swaps accepted 874,900 of 2,621,440 (33.37%).",
      "All 240 accepted-branch energy and clock intervals covered three. All 1,311,259 terminal surveys found the charge in the accepting cell."
    ],
    "kind": "instrument",
    "offset": 1547814805,
    "partner": 1547814813,
    "component": 4643444364,
    "rank": 11,
    "scope": "80 frozen sources · first Level 202 replay"
  },
  {
    "id": "missed-gateway",
    "title": "Miss the last delivery to the collision gate",
    "category": "Interactions",
    "board": "L202",
    "href": "campaign-swap.html?trial=l202-s2-coherent-held-chsh-reference&route=hold-both-last&rshot=12&stage=5",
    "suiteFiles": [
      "encounter-swap-routes.json"
    ],
    "summary": "Compare the facing pointer with both original remote partners, even when spares reach the local gate.",
    "observations": [
      "In the held-frame Level 202 route test, proper delivery gave conditional CHSH −2.728 ± 0.032. Missing both last transfers gave +0.004 ± 0.044. Each arm still booked approximately one antisymmetric tag in four."
    ],
    "kind": "instrument",
    "offset": 1430260310,
    "partner": 1430260311,
    "rank": 34,
    "scope": "Six-stock route controls"
  },
  {
    "id": "l202-p01-fusion-m1-b1",
    "title": "Join two severed strands",
    "category": "Interactions",
    "board": "L202",
    "href": "campaign-dynamics.html?trial=l202-p01-fusion-m1-b1",
    "suiteFiles": [
      "dynamics-campaign.json"
    ],
    "summary": "Join two fragments on a commissioned strand or stock preparation.",
    "observations": [
      "Joining the pre-existing fragments with tension one paid one gap to local storage. The matched hold read zero.",
      "The forward and inverse preparations exchange work with the same storage register. The sign of the payment depends on the energies of the booked channels."
    ],
    "kind": "instrument",
    "group": "strand-controls",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "scope": "Native gateway graph · added preparation"
  },
  {
    "id": "l202-p01-decay-m2-b1",
    "title": "Remove a measured strand pair",
    "category": "Interactions",
    "board": "L202",
    "href": "campaign-dynamics.html?trial=l202-p01-decay-m2-b1",
    "suiteFiles": [
      "dynamics-campaign.json"
    ],
    "summary": "Remove a measured pair on a commissioned strand or stock preparation.",
    "observations": [
      "Two endpoint readers record the prepared pair before removal. The inverse restores it on the same controlled strand apparatus."
    ],
    "kind": "instrument",
    "group": "strand-controls",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "scope": "Native gateway graph · added preparation"
  },
  {
    "id": "l202-p01-sustain-m1-b3-h16",
    "title": "Sustain a strand",
    "category": "Interactions",
    "board": "L202",
    "href": "campaign-dynamics.html?trial=l202-p01-sustain-m1-b3-h16",
    "suiteFiles": [
      "dynamics-campaign.json"
    ],
    "summary": "Hold the same strand on a commissioned strand or stock preparation.",
    "observations": [
      "Holding the link fixed supplies the matched comparison for a severed strand on the same patch."
    ],
    "kind": "instrument",
    "group": "strand-controls",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "scope": "Native gateway graph · added preparation"
  },
  {
    "id": "l202-p01-gas-d2-r1-a",
    "title": "Replay the exclusion gas",
    "category": "Interactions",
    "board": "L202",
    "href": "campaign-dynamics.html?trial=l202-p01-gas-d2-r1-a",
    "suiteFiles": [
      "dynamics-campaign.json"
    ],
    "summary": "Exclusion gas on a commissioned strand or stock preparation.",
    "observations": [
      "Accepted vacancies and mobile charges are counted on the native gateway graph. The neutral rule provides the matched control for the signed plasma."
    ],
    "kind": "instrument",
    "group": "strand-controls",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "scope": "Native gateway graph · added preparation"
  },
  {
    "id": "l202-p01-work-m2-b1-held1",
    "title": "Weigh two endpoints",
    "category": "Interactions",
    "board": "L202",
    "href": "campaign-dynamics.html?trial=l202-p01-work-m2-b1-held1",
    "suiteFiles": [
      "dynamics-campaign.json"
    ],
    "summary": "Weigh two endpoints on a commissioned strand or stock preparation.",
    "observations": [
      "Across 192 endpoint-work settings the gauges confirmed all 96 uniform cases and detected all 96 altered links. The exact inverse gave zero net work in every case."
    ],
    "kind": "instrument",
    "group": "strand-controls",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "scope": "Native gateway graph · added preparation"
  },
  {
    "id": "l202-p01-work-m2-b1-held3",
    "title": "Change the held-out link",
    "category": "Interactions",
    "board": "L202",
    "href": "campaign-dynamics.html?trial=l202-p01-work-m2-b1-held3",
    "suiteFiles": [
      "dynamics-campaign.json"
    ],
    "summary": "Change the held-out link on a commissioned strand or stock preparation.",
    "observations": [
      "Across 192 endpoint-work settings the gauges confirmed all 96 uniform cases and detected all 96 altered links. The exact inverse gave zero net work in every case."
    ],
    "kind": "instrument",
    "group": "strand-controls",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "scope": "Native gateway graph · added preparation"
  },
  {
    "id": "l202-p01-thermal-mobile-a50-r2",
    "title": "Thermal fission and fusion",
    "category": "Interactions",
    "board": "L202",
    "href": "campaign-dynamics.html?trial=l202-p01-thermal-mobile-a50-r2",
    "suiteFiles": [
      "dynamics-campaign.json"
    ],
    "summary": "Thermal fission and fusion on a commissioned strand or stock preparation.",
    "observations": [
      "Among 2,304 thermal strand trials, 457 trajectories contained both a splitting and a joining event that paid the independent storage receiver."
    ],
    "kind": "instrument",
    "group": "strand-controls",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "scope": "Native gateway graph · added preparation"
  },
  {
    "id": "compact-gateway",
    "title": "Prepare the gateway",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-compact.html?trial=l202-4293383343-compact-5-open-gateway-12",
    "suiteFiles": [
      "compact-campaign.json"
    ],
    "summary": "Prepare the gateway on the registered 552-port patch.",
    "observations": [
      "Across 983,040 first-gateway surveys the gateway preparation gave zero compact-sector clicks."
    ],
    "kind": "instrument",
    "scope": "Full native cell · compact-mode control",
    "group": "energy-controls",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "compact-delivery",
    "title": "Prepare the neighbouring interior port",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-compact.html?trial=l202-4293383343-compact-5-open-internal-12",
    "suiteFiles": [
      "compact-campaign.json"
    ],
    "summary": "Prepare the neighbouring interior port on the registered 552-port patch.",
    "observations": [
      "Across 884,736 internal-port surveys the compact detector clicked 295,301 times."
    ],
    "kind": "instrument",
    "scope": "Full native cell · compact-mode control",
    "group": "energy-controls",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "compact-broken",
    "title": "Break one internal seam",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-compact.html?trial=l202-4293383343-compact-5-cut-seam-compact-a-12",
    "suiteFiles": [
      "compact-campaign.json"
    ],
    "summary": "Break one internal seam on the registered 552-port patch.",
    "observations": [
      "Changing one internal seam opens a leakage channel for compact mode A. The exterior receiving ports register the escaping occupation."
    ],
    "kind": "instrument",
    "scope": "Full native cell · compact-mode control",
    "group": "energy-controls",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "compact-protected",
    "title": "Protect the orthogonal compact mode",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-compact.html?trial=l202-4293383343-compact-5-cut-seam-compact-b-12",
    "suiteFiles": [
      "compact-campaign.json"
    ],
    "summary": "Protect the orthogonal compact mode on the registered 552-port patch.",
    "observations": [
      "With the same internal seam changed, the orthogonal mode B stays compact. Its nodal structure leaves the altered seam insensitive on this preparation."
    ],
    "kind": "instrument",
    "scope": "Full native cell · compact-mode control",
    "group": "energy-controls",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "momentum-positive",
    "title": "Recover a calibrated reference mass",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-momentum.html?trial=l202-4293383343-momentum-18-dirac-heavy-8",
    "suiteFiles": [
      "momentum-campaign.json"
    ],
    "summary": "Compare the low-mode and known-mass controls with the native momentum sweep.",
    "observations": [
      "The claimed relativistic mass identity covered every calibrated reference across 1,188 settings."
    ],
    "kind": "instrument",
    "scope": "Impulse and independent energy meters",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "momentum-low",
    "title": "Read native inertia at low momentum",
    "category": "Energy",
    "board": "L202",
    "href": "campaign-momentum.html?trial=l202-4293383343-momentum-18-exchange-1",
    "suiteFiles": [
      "momentum-campaign.json"
    ],
    "summary": "Compare the low-mode and known-mass controls with the native momentum sweep.",
    "observations": [
      "The separately measured phase, oriented current and exchange energy constrain the mobile branch near zero momentum. The complete sweep can reject a mass identity that survives a low-mode comparison."
    ],
    "kind": "instrument",
    "scope": "Impulse and independent energy meters",
    "offset": 1431127786,
    "partner": 1431127797,
    "component": 4293383343,
    "rank": 1
  },
  {
    "id": "unseen-remote-field",
    "title": "A remote signal hidden from the central journal",
    "category": "Holography",
    "board": "L202",
    "href": "campaign-volume.html?board=l202&view=field",
    "suiteFiles": [
      "observer-volume.json"
    ],
    "summary": "A remote emitter changes its preparation while the complete certified central input to the proposed decoder stays identical.",
    "observations": [
      "Across 131,072 exposures per arm the peer recorded 65,788 and 92,266 clicks. Its conditional click probabilities were 0.50000 and 0.70328. Observer 0 received identical input on the two preparations.",
      "A decoder using only that shared central input must produce one probability. Its smallest possible worst-arm error against the two remote probabilities is 0.10164. Receiving the emitter setting would change the measurement."
    ],
    "kind": "instrument",
    "offset": 1597151115,
    "partner": 1597151112,
    "scope": "Finite indistinguishability witness",
    "screenSpec": {
      "centerOffset": 1597151118
    }
  },
  {
    "id": "coincident-range-mirror",
    "title": "Break the mirror ambiguity at coincident range",
    "category": "Holography",
    "board": "L202",
    "href": "campaign-volume-pair.html?board=l202&epoch=2&mirror=1&tilt=1&second=1",
    "suiteFiles": ["volume-pair.json"],
    "summary": "At the shared depth, compare the original angular record with the independently oriented quadrupole.",
    "observations": [
      "At the meeting epoch, 64 paired preparations matched on all fourteen original readings. Their extra tilted-quadrupole records distinguished all 64. The independently calibrated tilted standards passed all 192 held comparisons."
    ],
    "kind": "instrument",
    "scope": "Prepared mirror sources · tilted quadrupole",
    "screenSpec": {"centerOffset": 1597151118}
  }
];

export const experiments = records.map(record => {
  const [path, query] = record.href.split('?');
  return {
    ...record,
    path,
    params: Object.fromEntries(new URLSearchParams(query)),
    sourceFile: record.suiteFiles[0],
  };
});
