# Large Defect Collider

Large Defect Collider is a Pragma Research playground for finite experiments on OPH holographic screens. The simulator runs in a browser or at the command line. The browser and the native runner execute the same Rust simulation rules. [Open the collider](https://ldc.floatingpragma.ai/)

The [LDC player](docs/index.html) pairs a rotatable cut of the native repair network with the central observer’s spherical readout. Search for an experiment, scrub its acquisition clock, or follow its entry in the [experimental journal](docs/journal.html). The [excitation catalogue](docs/catalogue.html) queries both archived levels and opens a footprint or station directly in the player. Serve the files over HTTP using the command below.

The journal searches across all pages and opens a linked entry on its page. **Download journal JSON** exports every replay and research note, including credited contributions, structured tables and links to the underlying experiment receipts.

Scroll or pinch the screen window to zoom. Shift-drag pans, dragging orbits, and the scale button resets the camera. The wider Level 202 cut contains 10,210 observers and 15,129 reciprocal connections. Level 13 displays 10,080 observers around its central station. Internal material seams resolve as you zoom in. Each replay retains its own acquisition clock and its original observer aperture. [Two sources across five spatial readings](https://ldc.floatingpragma.ai/?experiment=resolved-source-motion) shows the reconstructed bearings and ranges at each completed epoch. During a longer acquisition the player keeps the last completed fit visible. Prepared gas, plasma and material-port replays identify the central occupancy reader when this is the available measurement.

The opening follows tagged initial-load reports on the random Level 202 preparation. Both panes use the same local journal versions. Shell radius represents first-receipt depth. Separate replays show native service ranks, calibrated spatial pointers and prepared plasma instruments. The journal links each comparison to its original bench and acquisition records. For prepared bench replays, `python3 tools/export-player-records.py --base http://127.0.0.1:8767/` uses Playwright and Chrome to export the original instrument readings. Long sweep histories retain up to 81 evenly spaced recorded cuts plus the selected exposure.

The 2 December 2026 campaign covers every released forming source and the eligible two-birth encounters on the captured Level 13 and Level 202 patches. Direct links, operational energy units, simulated detector readings and the counted preparation classes are in the [campaign report](science/COLLIDER_RUN_LOG.md) and [machine-readable run register](docs/LSS/data/collider-run-log.json). Verify the register against every acquisition manifest with `node tools/campaign-register.mjs --verify`.

## Choose an experiment

The [electron search](science/ELECTRON_SEARCH.md) follows two named births through exchange, motion and gauge-response comparisons. The [Standard Model roster](../reverse-engineering-reality/model/candidate_laws/reciprocal_seam/v3/particles/standard_model/README.md) gives the measured lepton, quark and boson candidates and the tests that still distinguish their physical identities.

The [particle candidate table](docs/standard-model.html) links the strongest current leads to individual catalogue footprints and detector receipts. The [journal’s lepton hierarchy entry](docs/journal.html#historical-lepton-hierarchy) traces the earlier prepared face register and the native release controls. From this checkout, run `python3 -B science/standard_model_evidence.py --verify` to check the catalogue joins and phase-reversal comparison against the sibling research checkouts.

The [top-candidate study](science/TOP_CANDIDATES.md) records how the leading specimens were chosen and which alternatives survive. Run `python3 -B science/top_candidates.py --verify` to repeat the full catalogue scan and confirm the thirteen group comparisons.

The [face defect replay](docs/face-defect.html) compares the historical three-position register with a lower stock prepared around the corresponding native face, with either six or all thirty internal links open. The comparison uses separate clocks in the two constructions. Run `python3 -B science/face_defect_replay.py --verify` to reconstruct the matched chart, native swap generator and winding readouts. The [topology comparison](science/FACE_TOPOLOGY.md) reproduces the six centre flux classes and explains the blank native loop result.

- **Native screen replay.** Locate a repair footprint or a station on Level 13 or Level 202. The map draws reciprocal native gateways, identifies mutual enrollment, and lets you inspect the two ports and their receipts. The playback follows formation, the registered outbound booking, the receiving record and the programmed return. Intermediate display positions interpolate between observed stations. The source archive supplies dependency depths and instrument exposure counts.
- **Endpoint dynamics.** Toggle bonds on an actual native patch. Move, hold, sustain, split, fuse or remove endpoints under a declared parity rule. Compare the bond parity crossing an enclosure with the odd endpoints inside. Each internal bond occurs twice in this sum. The two readers necessarily agree on a fully measured cut. [Finite enclosure proof](science/propagation_contours.lean)
- **Collision bench.** Inspect 16,588 recorded ordinary contacts between halves of different strict births. On matched replicas compare an ordinary contact, a withheld contact and a fresh strict formation using corrected X/Z analyzers. The recorded event and each simulated detector comparison have separate labels.
- **Gas and plasma.** Run a neutral exclusion gas and a two-charge lattice plasma on the same 109-station graph. Set the seed and population and compare accepted hops, occupancy blocking, conserved charge, energy and the Poisson residual.
- **Catalogue and mining.** Query 568,153 complete footprints, 620,538 forming seams and 2,321 additional station records. Inspect repair work, load entropy, class information and individual deliveries. The public site saves your annotations in this browser. [Measurement summaries and machine-readable data](docs/LSS/data/)

The captured Level 13 region is the first ordinal shard with an eight-ring trim. The Level 202 region is the radius-3,000 core with a 96-ring halo. Raw coverage includes 1,048,576 and 14,382,469 stations, respectively. The simulations reuse native geometry and declare their own dynamics. A species assignment, autonomous OPH propagation or a physical decay requires corresponding observer evidence. [Archived transport implication](science/settled_contours.lean)

## Follow one excitation on the screen

One station is one native observer. Its echosahedron has twelve material ports joined by thirty internal seams. Three material ports also connect to neighboring cells. A gateway slot numbers one of those three connections. Select an observer in the replay to read its own gateway receipt or terminal register at the current stage. Change observers while keeping the same formation selected to see what another station recorded. The tagged formation in the catalogue is identified by comparing these local records. A single gateway byte contains the service outcome and the two incoming loads. [Inspect a source and its neighbor in 3D](https://ldc.floatingpragma.ai/slices.html?board=l202&station=1431127786&radius=1#native-cell) · [Native cell specification](https://github.com/FloatingPragma/observer-patch-holography/blob/main/model/executable_model/carrier.py)

Try standing at the eventual receiver at formation. It has no entry for that repair. At rank 3 its own gateway records a quiet meeting with the source. At delivery its terminal inbox contains the two active detector bits. The source register identifies the active analyzer, and the original partner can corroborate its held reading. The enclosing sum is another observable, assembled by comparing records around a boundary. A protected particle label would require an enclosing measurement that follows the same excitation through a controlled transfer. [Receiver at formation](https://ldc.floatingpragma.ai/?board=l202&id=4293383343&observer=receiver&stage=formation) · [Receiver at delivery](https://ldc.floatingpragma.ai/?board=l202&id=4293383343&observer=receiver&stage=delivery)

Level 202 footprint 4293383343 contains three distinct forming seams. On the seam with a booked third receiver, stations 1431127786 and 1431127797 agreed on a strict double–vacancy repair at rank 1. Their two reciprocal words are 18 and 24. Three later ordinary endpoint readings are present. At rank 3 the source met station 1431127787. Both ports read byte 5 for a quiet contact between single loads. After settlement a separate booking delivered the weak half to that same station. Its terminal inbox read byte 18, which records the raw and corrected detector bits 1 and 0. The primary gateway word and terminal inbox have different registered meanings. The source's enclosing sum was −2 and the receiver's was −2. On comparison footprint 4290841757 the source read −1 and the receiver zero, even though the receiver again registered the lower weak branch. This is a testable distinction between repair geometry and detector identity. [Follow the formation](https://ldc.floatingpragma.ai/?board=l202&id=4293383343) · [Compare the quiet receiver](https://ldc.floatingpragma.ai/?board=l202&id=4290841757)

## Command line and headless execution

Rust builds the native runner without network dependencies. Once built, it writes JSON Lines to standard output without a browser, display, or application server.

```sh
cargo build --offline --release
./target/release/lss --board l202 --protocol split --holds 3
./target/release/lss --board l13 --protocol plasma --pairs 8 --seed 87 --steps 20
./target/release/lss --help
```

The archive reader accepts any catalogued component ID and emits its native formation and booked-receiver records. It uses the repository’s local measurement files and the shared WebAssembly kernel.

```sh
node tools/replay.mjs --board l202 --id 4293383343 --contacts
node tools/replay.mjs --board l202 --id 4293383343 --observer 1431127787
node tools/encounter.mjs --board l202 --index 0 --pair encounter --axis-a Z --axis-b Z
```

Both finite patches are embedded in the Rust binary. The CLI also accepts a compatible graph through `--fixture`. The engine guide describes the format, measured quantities, scenario-specific assumptions and available settings. [Engine reference](ENGINE.md)

## Static website

GitHub Pages serves the `docs/` directory of `main`. The player opens directly at the domain root. Older page links under `/LSS/` preserve their settings and anchors when redirecting to the root pages. The site loads JavaScript, WebAssembly, spatial tiles and compressed SQLite measurements over HTTP. Exact native addresses remain integers or decimal strings throughout. A local preview uses the same files.

```sh
python3 -m http.server 8766 --bind 127.0.0.1 --directory docs
```

To serve measurements from object storage, copy the complete `docs/LSS/data/` tree to an HTTPS prefix and pass that prefix in `?dataBase=`. Keep the JavaScript and WebAssembly under the website origin. Configure the object store to permit GET requests from the website origin. Each data release should have its own prefix so that indexes and tiles resolve to the same measurement version. [Amazon S3 cross-origin configuration](https://docs.aws.amazon.com/AmazonS3/latest/userguide/cors.html)

## Build and validate both runtimes

Install Rust’s `wasm32-unknown-unknown` target once. The website includes a prebuilt module. To rebuild it and check the browser and native implementations against the supplied observer readings, run these commands from the repository root.

```sh
rustup target add wasm32-unknown-unknown
./build.sh docs/LSS/engine/lss.wasm
node verify.mjs docs/LSS/engine/lss.wasm docs/LSS/data/propagation-patches.json docs/LSS/data/collision-laws.json
```

The static SQLite reader uses sql.js 1.13.0, distributed with its license. [Third-party notices](docs/LSS/vendor/LICENSE)

## Create a slice and follow a formation

The 3D slice builder displays the refined faces of the native icosahedron and the reciprocal wiring among selected stations. Choose an archived footprint to inspect its strict repairs, later enrolled services and booked receiver. The **full catalogue** remains searchable by address, class and measurement. An exact native face address can also seed a fresh graph anywhere on either sphere. For these generated graphs, enrollment, initial loads and detector outcomes require a separately specified preparation. Each expansion finishes a native ring before admitting it into the slice and reports any boundary or station budget it reached.

```sh
node tools/slice.mjs --board l202 --footprint 4293383343 --radius 8 --budget 4096 --fixture /tmp/ldc.patch
./target/release/lss --board l202 --fixture /tmp/ldc.patch --protocol travel
node tools/slice.mjs --mode geometry --board l13 --address 0 --radius 12 --budget 4096
```

The station budget currently spans 1–65,536, with requested radii up to 3,000 native hops. The plasma solver uses a dense finite graph and supports up to 256 stations. The neutral gas uses the ordinary graph budget. On Level 202, local offsets, magnification and exact decimal addresses keep neighboring cells distinguishable when their difference would disappear in a full-sphere floating-point view. [Slice builder](https://ldc.floatingpragma.ai/slices.html) · [Offline slice generator](tools/slice.mjs)

The Observer 0 view follows the reports delivered to the selected station's registered journal. Its shell diagrams count handoffs, and two compatible spatial charts display the range ambiguity on a measured 19-event interval. A separate two-mode detector is a reproducible experiment on a fresh preparation. One exposure writes a local pointer bit. Explicitly relaying that receipt lets a second station record the same trial and outcome. The catalogue records, these new simulated acquisitions, and the compatible spacetime charts each have their own readout. [Observer journal and scientific scope](science/OBSERVER_VOLUME.md)

```sh
node tools/observe.mjs --board l202 --prep plus --reader local --trials 4 --relay
node tools/observe.mjs --board l202 --prep minus --reader recombined --trials 4
```
