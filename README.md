# Large Defect Collider

[Collider manual](https://ldc.floatingpragma.ai/v5/help.html) · Earlier laws: [manual for v3](https://ldc.floatingpragma.ai/help.html), [manual for v4](https://ldc.floatingpragma.ai/v4/help.html) · [Feature and evidence guide](FEATURES.md)

Large Defect Collider is a Pragma Research simulator for finite experiments on OPH holographic screens. It replays what named observers on the screen record, compare and agree on. The browser and the native runner execute the same Rust simulation rules. The site opens on Holographic world of the reciprocal seam law, the 3+1D world that observers reconstruct from their records on the screen. The earlier laws v3 and v4 stay available in the law switch. [Open the collider](https://ldc.floatingpragma.ai/) · [Release notes](CHANGELOG.md)

## Where to find what

| Family | Web player or site | Repository | Command |
| --- | --- | --- | --- |
| Holographic world | [Holographic world](https://ldc.floatingpragma.ai/v5/?mode=world) of the reciprocal seam law, the landing view, [described below](#holographic-world) | `docs/LSS/v5-world.js` with its replay, field and catalogue modules, [`science/reciprocal_seam_v5/WORLD.md`](science/reciprocal_seam_v5/WORLD.md), `docs/LSS/data/reciprocal_seam_v5/world` | `node tools/verify-v5-world.mjs` · `python3 -B tools/verify-v5-browser.py` |
| Player replays | The [v3 player](https://ldc.floatingpragma.ai/?law=v3) in six groups. Each replay opens at `?experiment=` or `?setup=` and its id, [listed by group](#the-v3-player). | `docs/index.html`, `docs/LSS/player.js`, the register `docs/LSS/player-experiments.js`, the row replays `docs/LSS/openwave-replays.js` | `node tools/verify-player-register.mjs` · `node tools/verify-openwave-replays.mjs` |
| Unified instrument | [`?experiment=work-bay`](https://ldc.floatingpragma.ai/?experiment=work-bay) on the complete Level 2 sphere | `docs/LSS/work-bay.js`, `docs/LSS/work-bay-runtime.js`, `tools/work-bay.mjs`, [`science/unified_instrument`](science/unified_instrument/REPORT.md) | `node tools/work-bay.mjs --level 4 --birth 0 --shots 256` |
| Level 4 instrument | Repository only | [`science/level4_instrument`](science/level4_instrument/REPORT.md), `tools/work-bay-batch.mjs`, `docs/LSS/work-bay-session.js` | `node tools/work-bay-batch.mjs --input examples/level4-work-bay-batch.json` |
| Causal sets and charts | The causal set replays, such as [`?setup=causal-growth`](https://ldc.floatingpragma.ai/?setup=causal-growth) and [`?setup=causal-consensus`](https://ldc.floatingpragma.ai/?setup=causal-consensus), and the [complete spheres](https://ldc.floatingpragma.ai/spheres.html) | `tools/causal-set.mjs`, `tools/sphere-study.mjs`, `tools/consensus.mjs`, [`science/causal_charts`](science/causal_charts) | `node tools/causal-set.mjs --help` |
| Consensus atlas and rulers from records | Repository only | `tools/consensus-atlas.mjs` with its [notes](science/causal_charts/CONSENSUS_ATLAS.md), `tools/rulers.mjs`, `docs/LSS/record-rulers.js` | `node tools/consensus-atlas.mjs --level 4` · `node tools/rulers.mjs --level 7` |
| Electric catalogue and particle table | The [excitation catalogue](https://ldc.floatingpragma.ai/catalogue.html), the [detailed catalogue](https://ldc.floatingpragma.ai/reciprocal-seam-particle-catalogue.html) and the [Standard Model table](https://ldc.floatingpragma.ai/standard-model.html) | [`science/electric_catalogue`](science/electric_catalogue/README.md), `docs/LSS/data/excitations`, `docs/LSS/data/discovery` | `node tools/verify-particle-table.mjs`. The catalogue builders need the files of the release. |
| Benches | [Instruments](https://ldc.floatingpragma.ai/instruments.html) with the work meter, the [slice builder](https://ldc.floatingpragma.ai/slices.html), [substrate inspection](https://ldc.floatingpragma.ai/native-inspection.html), the [face replay](https://ldc.floatingpragma.ai/face-defect.html), the [moving defect](https://ldc.floatingpragma.ai/propagation.html) and the [ensembles](https://ldc.floatingpragma.ai/ensembles.html) | `docs/LSS/`, the Rust engine in `src/` | `node tools/work-meter.mjs` · `node tools/slice.mjs --help` · `./target/release/lss --board l202 --protocol travel` |
| Journals | The [experimental journal](https://ldc.floatingpragma.ai/journal.html) | `docs/journal.html`, the [research journal](science/JOURNAL.md) | None |
| Evidence catalogue | The [evidence page](https://ldc.floatingpragma.ai/evidence.html) | `docs/evidence.html`, `docs/data/evidence/catalogue-v1.json`, `tools/build-evidence-catalogue.py` | `node tools/verify-evidence-catalogue.mjs` |
| Finite evidence | The calculations of [E12](https://ldc.floatingpragma.ai/evidence.html#E12), [E13](https://ldc.floatingpragma.ai/evidence.html#E13) and [E15](https://ldc.floatingpragma.ai/evidence.html#E15) on the evidence page, and the portable bundles of E14–E22 | [`science/finite_evidence`](science/finite_evidence/README.md), `docs/data/evidence/checks` | `python3 tools/verify-causal-evidence.py` · `python3 tools/verify-evidence-extensions.py` · `python3 tools/verify-evidence-replays.py` |
| Field on a complete sphere | Repository only | [`science/sphere_field`](science/sphere_field/NOTES.md), `tools/sphere-field.mjs`, `tools/verify-sphere-field.mjs`, `docs/LSS/sphere-field.js` | `node tools/sphere-field.mjs --level 2` |
| Light, vacuum and strict pairs on complete spheres | Repository only | [`science/sphere_light`](science/sphere_light/NOTES.md), [`science/sphere_vacuum`](science/sphere_vacuum/NOTES.md), [`science/pair_field`](science/pair_field/NOTES.md) | `python3 science/sphere_light/verify.py`, and `verify.py` in the other two folders. They need NumPy, SciPy and Node. |
| Coupling against the action unit | Repository only | [`science/pair_coupling`](science/pair_coupling/NOTES.md) | `python3 science/pair_coupling/verify.py`. Needs NumPy, SciPy and Node. |
| Bay census | Repository only | [`science/bay_census`](science/bay_census/NOTES.md), `tools/bay-census.mjs`, `tools/verify-bay-census.mjs`, `docs/LSS/bay-census.js` | `node tools/bay-census.mjs --level 1-4` · `node tools/verify-bay-census.mjs` |
| Data and archives | The site serves the shipped data under `LSS/data/`. The pages of the reciprocal seam law read campaign `20261216-v5-r13952-02` of release `20261216-recorded-seam-v5`, and the v3 pages read the electric release `20261203-electric-seams-v1`, each over HTTPS. [Public data and API](https://floatingpragma.ai/experiments/lss202-data.html) | `docs/LSS/data` with its [receipts](docs/LSS/data/receipts.json), `docs/data`, `fixtures`, the saved readings of the studies in `science/` | `node tools/data-receipts.mjs` · `node tools/test.mjs --online` |

The site at [ldc.floatingpragma.ai](https://ldc.floatingpragma.ai/) serves every file of the `docs/` folder of `main`. A family marked repository only runs from a checkout with the command in its row. The modules `docs/LSS/sphere-field.js`, `docs/LSS/record-rulers.js`, `docs/LSS/work-bay-session.js` and `docs/LSS/bay-census.js` belong to headless tools, and no page imports them. The verifiers of light, the vacuum and strict pairs are not part of `node tools/test.mjs`.

The [feature and evidence guide](FEATURES.md) repeats this table in its [map](FEATURES.md#map) and ties the browser pages, headless instruments, data exports and verification commands to the records they use. The [engine reference](ENGINE.md) states the implemented operations, units and checks. The [research rules](AGENTS.md) state how a result is worded.

## Holographic world

The site opens on [Holographic world](https://ldc.floatingpragma.ai/v5/?mode=world), the player of the reciprocal seam law on the Level 202 cut of campaign `20261216-v5-r13952-02`, shot 0. Seven named receivers, observer 0 among them, each count versions of their own journal from their own home record. A receiver's journal at version k holds exactly the origins within k contacts of it ([Lean proof](https://github.com/FloatingPragma/observer-patch-holography/blob/main/Lean/Geometry/ObserverReceiptShells.lean)). From service comparisons on the surface alone the seven receivers recover all seven journals, 1,594,628,602 entries, and their 152,773,440 shared origins. Each keeps its own count and three relative coordinates, and an exact change of observer returns all 1,069,414,080 counts ([inside-out map and proofs](https://github.com/FloatingPragma/observer-patch-holography/blob/main/model/candidate_laws/reciprocal_seam_v5/research/holography/receivers/README.md)). The World draws those three coordinate differences in four charts.

| Views | Source |
| --- | --- |
| Hologram, Causal set | The archived first receipts of the seven receivers and the order of their events. |
| Field responses | Archived field readings at positions unique in all four charts, with simulated follow-ups of stationary phases. |
| Replays, Tracking, Scattering, Spectroscopy | Simulated releases on fresh copies of registered preparations. Activation and the exterior are supplied. |
| Search evidence, Particle catalogue | The tests with withheld first reports and the field charge test, and the register of established identities. No identity has passed all seven admission tests. |

The World draws receipts. It computes no radius or angle and supplies no ruler or proper duration: the same seven counts allow a separation of C and B anywhere from 2 to 837. The static de Sitter patch about one observer holds for follow-up surveys on the same registration under three stated calibrations of slice, distance and clock ([survey](https://github.com/FloatingPragma/observer-patch-holography/blob/main/model/candidate_laws/reciprocal_seam_v5/research/holography/common/settled/sky/METRIC.md)). The comparison of lapse and light time at two radii that would select it over flat space is open. Charges follow the declared table of the law in thirds of e, and phases read in radians per local visit or return. [World guide](science/reciprocal_seam_v5/WORLD.md) · [Collider manual](https://ldc.floatingpragma.ai/v5/help.html)

## The v3 player

The player puts a rotatable cut of the native repair network next to the selected observer’s readout. Every entry replays in these two panes: the screen substrate on the left and the observer’s view on the right. Choose a replay in the finder or in the grouped list under the player. Drag to orbit, scroll or pinch to zoom, and shift-drag to pan. Play a replay or move through its stages with the timeline, the step buttons or the arrow keys, and open the record behind it with the record icon. The screen pane states how many observers the current stage lights. [Player](docs/index.html) · [Experimental journal](docs/journal.html)

| Group | Address on ldc.floatingpragma.ai | Replays |
| --- | --- | --- |
| Unified instrument | [`?experiment=work-bay`](https://ldc.floatingpragma.ai/?experiment=work-bay) | One coherent apparatus for flux and phase reads, complete adaptive records, a shared clock, controlled exchange response and interference controls. Export the entire instrument record from the player. |
| Settled records | [`?setup=central-journal`](https://ldc.floatingpragma.ai/?setup=central-journal), [`observer-journal`](https://ldc.floatingpragma.ai/?setup=observer-journal), [`native-repairs`](https://ldc.floatingpragma.ai/?setup=native-repairs) | The first records that reach observer 0 on Level 202, its certified journal through version 3,000, and the reciprocal repairs of the gateways in the cut. |
| OpenWave rows | [`?experiment=row-1`](https://ldc.floatingpragma.ai/?experiment=row-1) to [`row-31`](https://ldc.floatingpragma.ai/?experiment=row-31) | One replay for each of the 31 OpenWave rows. Row 9 follows the daughter of a birth in the Level 202 archive and row 30 tests the matter-wave preparation at a birth. The other rows prepare named owners of the face cut or of the complete Level 2 sphere, run the native terms of the kernel and the face step of a field chart, and list what the observers read, with a control and what the row needs. |
| Experiments | [`?experiment=field-tag`](https://ldc.floatingpragma.ai/?experiment=field-tag) | The electric field tag for a vacant, a neutral and a charged target on fresh preparations. |
| Detector | [`?setup=observer-state-pointer`](https://ldc.floatingpragma.ai/?setup=observer-state-pointer) | The two-path position readout: prepare two modes, read a fresh local pointer and share its bit. |
| Causal set | [`?setup=causal-growth`](https://ldc.floatingpragma.ai/?setup=causal-growth), [`causal-readings`](https://ldc.floatingpragma.ai/?setup=causal-readings), [`causal-agreement`](https://ldc.floatingpragma.ai/?setup=causal-agreement), [`causal-sphere`](https://ldc.floatingpragma.ai/?setup=causal-sphere), [`causal-consensus`](https://ldc.floatingpragma.ai/?setup=causal-consensus), [`causal-charts`](https://ldc.floatingpragma.ai/?setup=causal-charts), [`causal-flat-chart-58`](https://ldc.floatingpragma.ai/?setup=causal-flat-chart-58), [`causal-flat-chart-four`](https://ldc.floatingpragma.ai/?setup=causal-flat-chart-four), [`causal-flat-chart-78`](https://ldc.floatingpragma.ai/?setup=causal-flat-chart-78), [`causal-flat-chart-98`](https://ldc.floatingpragma.ai/?setup=causal-flat-chart-98) | The order of an observer’s records: growth by version, two readings of one journal, the joined histories of two observers, a whole settled Level 2 sphere, the one history that all observers of that sphere agree on, and saved exact flat charts of 19, 58, 78 and 98 records. |

The causal replays draw every record of every observer as one event. A line joins a record to its owner’s previous record and to each neighbour record that gave it a new report. A second reading links every neighbour record that was read. Select a record to see what lies below and above it. [Causal set engine](ENGINE.md#causal-set-of-an-observers-records) · [Complete spheres](docs/spheres.html)

## The other v3 pages

The excitation catalogue searches each registered Level 202 reporting cut by formation, native station and measurement. The signed run selector preserves the acquisition through the catalogue, face bench and 3D camera. Select a station to inspect its reciprocal wiring. The Standard Model table records the particle candidates and the measurements behind each assignment. [Excitation catalogue](docs/catalogue.html) · [Detailed catalogue](docs/reciprocal-seam-particle-catalogue.html) · [Standard Model table](docs/standard-model.html)

The instruments page holds the interactive benches. The reversible work meter records the weight, separate work receiver, electric field and controller while a tagged charge crosses a registered Level 202 gateway and returns. The browser bench and `node tools/work-meter.mjs` export the same reading format. The page also looks up a stored observer row with its reciprocal receipts and runs a local seam comparison. [Instruments](docs/instruments.html) · [Bench calibration and controls](ENGINE.md#reversible-work-meter)

In the 3D slice builder, select a formation or enter an exact sphere address, grow a connected patch and inspect its material ports. The face replay steps around a registered face and reads its material ports and signed outward changes. The moving-defect, gas and plasma controls run their own finite comparison protocols. [Slice builder](docs/slices.html) · [Substrate inspection](docs/native-inspection.html) · [Face replay](docs/face-defect.html) · [Moving defect](docs/propagation.html) · [Ensembles](docs/ensembles.html)

The evidence page lists finite results under stable IDs, each with its source revisions, links and export instructions. Entries E12, E13 and E15 run their finite calculations in the browser and export the result, and E14–E22 carry portable replay bundles. E17–E22 replay pinned Collider sources: the observer protocol on every strict pair, the native field cohort, journal order intervals, signed field pulses, a declared source-dependent phase protocol and the archived Level 2 charge camera. [Evidence catalogue](docs/evidence.html) · [Finite evidence](science/finite_evidence/README.md)

The collider reads reciprocal electric records on the native OPH screen. Two neighbouring observers report opposite outward flux at their common gateway. The native Rust comparison calculates the material term and its transferred charge together. The browser uses the same compiled kernel, keeps the signed field on the seam, and compares both copies of an archived read. [Reciprocal Seam v3 law](https://github.com/FloatingPragma/observer-patch-holography/blob/161baf823dbdb809627b254cf5c2020964460dc2/model/candidate_laws/reciprocal_seam/SPEC.md#electric-seams) · [Collider implementation](ENGINE.md) · [Collider research journal](science/JOURNAL.md)

## How to read a result

- **Records of named observers.** Every reading belongs to the observer, port or register that acquired it. One echosahedron is one native observer. The state of the simulator serves derivation and audit and is no reading.
- **Order, and no shared clock.** Journal versions, service ranks and replay steps order records. A duration needs a named calibrated clock. A version counts one observer’s own records, and two observers have no common version.
- **What a cut certifies.** A camera cut certifies an observer through the version at which the first record from outside the cut could arrive. The readers refuse a later version. The replay of first records ends at that version: 8 on the close cut and 82 on the wide cut. The Level 202 run certifies observer 0’s journal through version 3,000 and records no closure.
- **Four kinds of source.** An archived native acquisition, a native replay, a commissioned apparatus and a reconstruction establish different things. The [feature guide](FEATURES.md#read-a-result-by-its-source) defines each. A booked exchange, a drive, a prepared stock, a clock duty, a chart or a calibration that the experimenter supplies is named with the result, and the result is about that apparatus.
- **Censuses.** A count over every owner, such as the strict births per owner, is a census of the replay. No single observer holds it.
- **Charts and dimension.** A flat chart of the journal order gives every observer one common chart time, its version. It is an auxiliary description and measures no range and no clock. A chart with fewer directions is also a chart with more, so descriptions with two, three or nine directions of space are charts of the same records where a chart exists. The number of directions belongs to the chart and is no reading of the dimension of space. The saved searches fit one direction through version 2, two through version 6, three at version 7 and four at version 8, and a search that finds no chart with fewer proves nothing. For observer 0 on Level 202 exact charts exist through version 9. At version 10 saved weights prove that no chart has a margin above 2 × 10⁻⁶ squared version units, and a chart with a smaller margin is not excluded. The Myrheim–Meyer number describes the journal order, whose records are stored on the two-dimensional screen. The holographic description with three directions of space rests on what observers measure with clocks, ranges and signals.
- **Particle names are leads.** The [Standard Model table](docs/standard-model.html) gives a subjective match for each of 30 particle and antiparticle entries. The separate [evidence checklist](science/electric_catalogue/RANKING.md) counts how many of five questions a lead answers on a named preparation. The points order the next measurements and estimate no probability.
- **Detector draws.** The two-mode detector draws each trial from its seed and trial number alone. Two settings with the same click probability return identical records under one seed.
- **The journal.** An entry logs one experiment of the research programme with its preparation and its supplied parts. The linked package holds the full scope.

## Run locally

Clone the repository and enter the checkout.

~~~sh
git clone https://github.com/muellerberndt/large-defect-collider.git
cd large-defect-collider
~~~

With rustup, Node.js 22 or newer and Python 3 installed, run from the checkout root. `rust-toolchain.toml` selects Rust 1.95.0 and its `wasm32-unknown-unknown` target so a fresh build can reproduce the shipped module.

~~~sh
./build.sh
node tools/test.mjs
python3 -m http.server 8080 --directory docs
~~~

Open `http://localhost:8080/` in a browser. The local player uses the checked-in browser module. The build writes the native runner and a separate WASM module under `target/`. The seam simulator accepts two material stocks, a comparison operation and an initial outward flux. The settled observer reader requests the named release over HTTPS. On a Level 202 slice choose a stored row index. Each row reports its core membership, signed gateway flux changes, reciprocal peer slots, booked exchange and return where available. The Atlas API supports a lookup by full native address. [User interface](docs/index.html) · [Simulation data and API](https://floatingpragma.ai/experiments/lss202-data.html)

Once the toolchain and checkout are in place, generated preparations and the experiments that use bundled fixtures run offline. For an experiment that needs a signed archive product, download that product beforehand and point the corresponding reader at the local assets. [Offline readers and data requirements](FEATURES.md)

## Unified instrument

Open [the unified instrument](https://ldc.floatingpragma.ai/?experiment=work-bay), or run the same apparatus headless:

```sh
node tools/work-bay.mjs --level 4 --birth 0 --shots 256
node tools/work-bay.mjs --protocol examples/unified-instrument.json
node tools/work-bay-batch.mjs --input examples/level4-work-bay-batch.json
node tools/verify-unified-instrument.mjs
node tools/benchmark-work-bay.mjs
```

The exact source-derived compiler supplies both readers and the exchange to one complex runtime. It preserves correlated references, every measurement outcome and refusal, and immutable journals. The default hybrid backend uses Rust/WASM for larger references and long coherent segments; explicit `--backend js` and `--backend wasm` support parity checks. A shared phase clock and controlled field response use this same runtime. Their exposures and couplings are specified controls whose physical calibration is separate.

For repeated complete Level 4 runs, the [session and batch interface](science/level4_instrument/REPORT.md) reuses the census and certified apparatus while retaining a fresh complete receipt for every cohort. The full 436-endpoint audit and reference stress suite pass. The measured 218-birth batch is 2.91× faster on the recorded host, including export; this is a headless measurement, separate from the player’s archived Level 2 camera.

The [migration and evidence report](science/unified_instrument/REPORT.md) records the implementation changes, versioned receipt contracts, retained measurements and the actions needed in the OPH paper, theorem and OpenWave repositories. The [engine reference](ENGINE.md#coherent-work-bay) and [native ABI](docs/LSS/engine/COHERENT_ABI.md) give the executable interfaces.

## Test

One command runs the checks of the collider and prints one line per check. A check whose tool is missing is reported as skipped with the reason. The verifiers of light, the vacuum and strict pairs on complete spheres run on their own, as [Headless tools](#headless-tools) shows.

~~~sh
node tools/test.mjs             # offline: build, engine tests, parity, receipts, readers, replays, links, documented commands
node tools/test.mjs --deep      # adds the Level 8 and Level 10 spheres, the Level 202 region of 14 million owners and every level of the sphere study
node tools/test.mjs --mutants   # adds the mutation run: one rule is weakened at a time and its check must fail
node tools/test.mjs --online    # adds the checks that read the published release archive
node tools/test.mjs --browser   # adds a headless browser run over every page, every replay and every stage
node tools/test.mjs --all
~~~

The deep tier takes several minutes and about 8 GB of memory. The mutation run executes one check per processor, and one at a time with `--deep`. `python3 -m pip install -r tools/requirements.txt` installs the Python packages at the versions CI uses, and `python3 -m playwright install chromium` adds the browser for the browser tier. Set `LDC_PYTHON` to the interpreter that has them. The wiring check needs NumPy, the nested-cut audit NumPy and cryptography, the source comparison NumPy and SymPy, the exact OpenWave continuation check SymPy, and the largest-margin example NumPy, SciPy and scs. A check whose package is missing is reported as skipped.

`LDC_CHROMIUM` can name an installed compatible Chromium executable. The browser check visits every replay and verifies that the unified instrument downloads all branches, journals and controller records. CI runs two jobs in parallel on every push to `main` and every pull request: `node tools/test.mjs --online --mutants` and `python3 tools/verify-pages.py`. A run that has started finishes. A newer push to the same branch waits for it and replaces any run still waiting.

The source comparison reads the law from the revision of the research repository that the engine names, and from nothing else. It looks for that repository beside this checkout, in a folder named `reverse-engineering-reality`. One revision without its files is enough, and the comparison then fetches the files it reads:

~~~sh
git init ../reverse-engineering-reality
git -C ../reverse-engineering-reality remote add origin https://github.com/FloatingPragma/observer-patch-holography
git -C ../reverse-engineering-reality fetch --depth 1 --filter=blob:none origin 161baf823dbdb809627b254cf5c2020964460dc2
~~~

The checks compare the browser module with the native runner step by step, the shipped module with its [receipt](docs/LSS/engine/module.json), the native terms with the pinned research law, the settlement replay with the archived records, the causal set engine with the research receipts, and every shipped camera with the relations that the release producer writes. Altered packets, altered archive rows and altered saved charts must be refused. The mutation run weakens one rule of a reader, of the settlement replay or of a tool at a time and requires the check of that rule to fail, and the engine’s own tests were measured the same way. Every shipped data file has a digest [receipt](docs/LSS/data/receipts.json): the tests compare every file with it, and the pages compare the compiled module and the records they replay before using them. After a deliberate change of data, `node tools/data-receipts.mjs --write` renews the receipts in the same commit. [What each check covers](ENGINE.md#audits)

## Headless tools

Every tool reads one repair law. Reciprocal Seam (v3) is the default and runs in the readers below and the native runner. The [v4 pages](docs/v4/) and [v5 pages](docs/v5/) have separate command lines. Choose `--law v3`, `--law v4` or `--law v5`. Set `export LDC_LAW=v5` for a shell. Each tool names the command for a law it cannot run.

[The reciprocal seam law](science/reciprocal_seam_v5/KERNEL.md) is the current law. The [catalogue](science/reciprocal_seam_v5/CATALOGUE.md) follows one primary pass on the Level 202 cut. A contact gives what both ends measured. Some strict pairs remain at the end of the pass.

~~~sh
node tools/laws.mjs                       # the laws, their pinned source, release, data and command line
node tools/v5.mjs sphere 2 --shot 0          # complete small sphere
node tools/v5.mjs cone --json                # observer 0 on the Level 202 cut
node tools/v5.mjs release triple --json     # prepared three-owner control
node tools/v5.mjs formation 1               # one formation and its footprint, online
node tools/v5.mjs census --json              # counts and file checksums
node tools/v5.mjs receiver 1597151118       # observer 0 and its terminal appointment, online
node tools/v5.mjs contact tie_exchange 1     # one archived bilateral record, online
node tools/v4.mjs census                  # v4: the observer census of the radius-13,952 cut
node tools/v4.mjs replays                 # v4: the 39 prepared releases
node tools/v4.mjs replay 25 --count 8,20  # v4: detector readings of one release in the v4 kernel
node tools/v4.mjs information guard_primary   # v4: one comparison in bits
node tools/v4.mjs pair 1358954518 --slot 1    # v4: both ends of one seam from the archive
~~~

The CLI takes the operation, the two stock labels and an optional initial flux in integer thirds of e. Each output line is a native material term with its signed amplitude, collar, and both electric readings. The browser field supports arbitrary rational starting values and exact reversible circulation on registered faces. Use the Python environment of the research checkout for the independent source comparison.

~~~sh
./target/release/lss repair 6 0 0
python3 -B tools/check-rer.py ../reverse-engineering-reality
~~~

The causal set reader runs headless and prints one JSON document. It rebuilds the enrolled gateways of a complete sphere of level 1 to 13, or of any slice of the Level 202 chart, from the registered seed, so it needs no archive. Every reader lists its commands and options with `--help`.

~~~sh
node tools/causal-set.mjs --help
node tools/causal-set.mjs growth --level 202 --tip 48
node tools/causal-set.mjs check --level 1 --observers 0,16,3,4 --tip 11
node tools/causal-set.mjs canonical --level 2
node tools/causal-set.mjs chart --level 202 --tip 7 --output target/chart.json
python3 science/causal_charts/largest_margin.py target/chart.json --output target/widest.json --certificate target/weights.json
node tools/settle.mjs --level 8
node tools/sphere-study.mjs --levels 1-6 --output target/study.json
node tools/consensus.mjs --levels 1-3
node tools/rulers.mjs --level 7
node tools/work-meter.mjs
node tools/bay-census.mjs --level 1
node tools/sphere-field.mjs --level 2
node tools/observe.mjs --prep plus --reader local --trials 8
node tools/slice.mjs --help
~~~

Three instruments in `science/` read light, the vacuum and strict pairs in the field of a complete sphere, and a fourth study reads how the action unit of that field enters the records of observers. Each verifier recomputes its saved readings and runs its controls. They need NumPy, SciPy and Node and stay out of the test command. Their notes give the commands that write the readings.

~~~sh
python3 science/sphere_light/verify.py
python3 science/sphere_vacuum/verify.py
python3 science/pair_field/verify.py
python3 science/pair_coupling/verify.py
~~~

The examples write into `target/`, the build folder, which git ignores. A tool answers a mistyped option, a missing value or a value outside its range with one line and exit status 2, and a refused reading with one line and exit status 1.

The full Level 202 catalogue wiring test checks every stored gateway against the native triangle subdivision and the facing observer’s copy. Run it with NumPy installed.

```sh
python3 tools/verify-level202-wiring.py
```

## Layout

| Path | Contents |
| --- | --- |
| `src/` | The Rust engine: parity and ensemble comparison protocols, the electric kernel, the detector, the native CLI and the WebAssembly interface. |
| `docs/` | The site as served: pages, the browser modules in `docs/LSS/`, the compiled module with its receipt in `docs/LSS/engine/`, the shipped data in `docs/LSS/data/`, and the evidence catalogue, candidate mappings and catalogue scripts in `docs/data/`. |
| `tools/` | Headless readers, the test command and the verification scripts. |
| `science/` | The research journal and one folder per study, [listed with what each reads](science/README.md): the electric catalogue with its ranking, the chart method and the consensus atlas in `causal_charts/`, the unified and Level 4 instruments, the bay census, the finite evidence notes, and the instruments that read the field, light, the vacuum and strict pairs on complete spheres. |
| `examples/` | The JSON command tape and the batch request that the unified instrument commands read. |
| `fixtures/` | Bundled preparations for offline runs. |

## Version

This is version 1.0.0. It reads the electric release `20261203-electric-seams-v1` of Reciprocal Seam v3. The unreleased changes on `main` add the reciprocal seam law with campaign `20261216-v5-r13952-02`. The [release notes](CHANGELOG.md) list what each version ships and what it leaves out.
