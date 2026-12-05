# Release notes

## Unreleased

- **Consensus on a complete sphere.** `node tools/consensus.mjs` reads the records of all observers of a complete sphere of level 1 to 4. Two observers each first hold the other’s home record at the same version of their own journals, and all observers agree on one history, which the journal rule entails. The reader scores descriptions of that history as events of flat spacetime on what they predict for the records. One chart with three directions of space holds the records of all observers, predicts a first receipt to 1.5 to 3.7 versions on average and keeps 90 to 97 percent of the pairs of records, against 81 to 82 percent for a chart without places. Its Lorentz transformations give charts that order every pair alike, and each observer has a flat chart of its own in which it rests at the centre. Neither chart keeps every pair, and no chart with one place for each observer and a multiple of the version as chart time can. The player replays it on the Level 2 sphere as “One history for all observers of a sphere”. [Engine reference](ENGINE.md#consensus-on-a-complete-sphere)
- **Two rulers from records.** `node tools/rulers.mjs` reads, for stations on one large face of a complete sphere of level 4 to 8, the first-receipt range and the range from the weight of the chains of reads between two records, and fits a chart with two directions to each. With every gateway enrolled the read chains fit a flat chart to 0.1 to 0.2 percent at the chain lengths used, and the front of first receipts has six sides: a sixth harmonic of 5.7 percent in the bearing, the 2/35 of counting gateways on a lattice of triangles. On the registered Level 8 sphere both rulers miss the chart by about 3 percent and the sixth harmonic is 2.5 percent against 0.3 percent from random bearings. It follows the gateway directions of the screen and is a property of the wiring that stores the records. The reader identifies no signal and reads no limiting speed. [Engine reference](ENGINE.md#two-rulers-from-records)
- **Readings that do not depend on rounding.** Two readings of the consensus reader were decided by exact ties: the first receipt that the sphere chart predicts for observers at opposite places of the screen layout, and the order of two records of one observer that an own chart puts at its edge. The last bit of a tangent then chose the count, and it differs between processors. The reader decides such ties by rule, and `node tools/verify-rounding.mjs` repeats the checks of the readers on two stand-ins for another platform. The summed error of the chart with places from the layout of the screen is 5,358 and 142,587 versions on Levels 1 and 2. No percentage of the engine reference changes. [Engine reference](ENGINE.md#audits)

## 1.0.0

Large Defect Collider 1.0.0 reads the electric release `20261203-electric-seams-v1` of the Reciprocal Seam law. The shipped browser module has the SHA-256 recorded in its [receipt](docs/LSS/engine/module.json).

### What the version ships

- **One player.** Every entry replays in two panes, the screen substrate and the observer’s view. The finder and the list under the player group the entries: settled records, experiments, the detector and causal sets. Every stage lights the observers it is about, or says that it reads another cut, and the screen pane states how many it lights. The timeline, the step buttons and the arrow keys move one stage at a time. The record icon opens the journal entry, the engine section or the research record behind the replay. An earlier link to a page of its own resolves to the replay or to the bench it named.
- **Settled records.** The first records that reach observer 0 on Level 202, its certified journal through version 3,000 with 13,113,716 origins, and the reciprocal repairs of every gateway in a camera cut, from the home loads on.
- **Experiments.** The daughter of a birth in the Level 202 archive, the matter-wave preparation at a birth and the electric field tag on fresh preparations.
- **Causal sets.** The order of an observer’s records under two reading rules, the canonical order of a cut, agreement between observers, order statistics, a flat chart search with exact integer scoring, a proved bound on the margin of every flat chart with the weights that prove it, saved chart experiments and a headless reader for all of it.
- **Settlement from the seed.** The primary repair of any complete sphere of level 1 to 13 and of any region of the Level 202 chart, equal to the archive on every compared gateway word, service rank and home load, and a study of ten complete spheres.
- **Instruments.** The reversible work meter, the lookup of stored observer rows with their reciprocal receipts, and the local seam simulator.
- **Catalogue and particle table.** The excitation catalogue of three Level 202 cuts, a table of every complete footprint under a short summary, and the Standard Model table with its scoring rules.
- **Benches.** The slice builder, substrate inspection, the moving defect and the ensembles, with the same navigation as the other pages.
- **Readers that refuse.** The camera decoder, the live archive camera, the archive reader and the saved-chart replay accept what the release producer writes and nothing else, each relation with its own refusal. A reader refuses a version that its cut does not certify. A page refuses a compiled module or a replayed data file that differs from its receipt.
- **Receipts for the data.** Every shipped data file has a SHA-256 in [`docs/LSS/data/receipts.json`](docs/LSS/data/receipts.json).
- **One test command.** `node tools/test.mjs` runs every check. Tiers add the large spheres, the mutation run, the published archive and a headless browser run over every page, every replay and every stage.

### How the version was checked

Independent reviews compared the engine with the law, the release archive and the research receipts, the readers with altered inputs, the instruments with independent recomputation, the particle table with its inputs, the logged experiments with their methods, the documentation with the behaviour of every tool, and every page and stage of the player in a browser. Every defect found has a regression test or a corrected statement. The reviews found no divergence between the engine’s rules and the law. A mutation run weakened 77 rules of the readers, the settlement replay and the tools and 36 rules of the Rust engine, one at a time, and the checks caught every one.

### What the version leaves out

- **Row records without a replay.** Tables of readings copied from research receipts are no player entries. The player lists experiments that were replayed on the substrate.
- **A shared clock.** No reader assigns elapsed time to a version, a rank or a replay step.
- **A dimension of space.** Exact flat charts of the journal order exist for observer 0 through version 9. At version 10 saved weights prove that no chart has a margin above 2 × 10⁻⁶ squared version units. The number of directions belongs to the chart. Every chart gives each record its version as chart time. An embedding in which each record’s time is free is untested.
- **Particle masses.** The particle table scores evidence coverage of leads.
- **Electric flux records and terminal detector stages from the seed.** The settlement replay covers the primary repair. Electric readings and terminal records come from the archive.
- **Complete spheres above level 10.** The study reads levels 1 to 10. Settling a complete sphere takes about 70 bytes per owner: 1.5 GB on Level 10, 5.9 GB on Level 11, 24 GB on Level 12 and 94 GB on Level 13. The settlement tool and the study refuse a sphere that exceeds the memory of the machine.
- **Footprint centres for the headless slice builder.** They need the screen-replay products of their cut, which the checkout does not ship. A station or a full address works from the checkout.
- **A cloud runner.** Large runs use the local machine.

### Requirements

Node.js 22 or newer and Python 3. A build needs Cargo with the `wasm32-unknown-unknown` target. The browser tier of the tests needs Playwright for Python. The wiring check needs NumPy. The largest-margin method needs NumPy, SciPy and scs. The source comparison needs NumPy, SymPy and the pinned revision of the research repository beside the checkout, which one blobless fetch supplies: see [Test](README.md#test).
