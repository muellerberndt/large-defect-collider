# Finite screen simulation engine

The browser and the native runner compile the same dependency-free Rust core. Both embedded patches contain 109 stations and 144 reciprocal edges. The native geometry comes from a Level 13 archive shard and a Level 202 radius-3,000 slice. The two registered paths are anchored at components 1719147 and 4293383343. A patch records its original decimal station offsets and the SHA-256 of the complete propagation patch input. The exported fixtures preserve both node order and edge order. [Fixture converter](fixture_export.py)

## Command-line experiments

From this directory, use Cargo with an installed Rust toolchain. Each output line is one JSON observer record, beginning with the initial preparation. The embedded patches make the native executable portable without a web server.

```sh
cargo run --offline --release -- --board l202 --protocol travel --region-offset 1431127786 --radius 1
cargo run --offline --release -- --board l13 --protocol split --holds 8
cargo run --offline --release -- --board l202 --protocol fuse
cargo run --offline --release -- --board l13 --protocol decay --holds 3
cargo run --offline --release -- --board l202 --protocol gas --pairs 8 --seed 87 --steps 20
cargo run --offline --release -- --board l202 --protocol plasma --pairs 8 --seed 87 --steps 20
```

Use `--fixture /path/to/file.patch` to select an explicit compatible fixture. The declared board in that file must match `--board`. Use `--help` for the full option syntax. A parity record names the changed edge, every active edge and every odd station by native offset. Its chosen region has separate cut and interior measurements. The field `all_incident_native_ports` identifies regions whose native stations have all three measured ports in the finite patch. [Native CLI](src/main.rs)

To build the standalone native runner and a WebAssembly module, install Rust’s `wasm32-unknown-unknown` target and run the included script. The optional path specifies the browser module destination. Paths are interpreted from the directory holding this script.

```sh
./build.sh
./target/release/lss --board l13 --protocol sustain --holds 10
```

## Enclosure and reaction protocols

A binary reciprocal-edge record is either active or quiet. A commanded flip changes one edge and toggles its two endpoint readings. A station’s local reading q is the parity of incident active edges. The boundary reader counts active edges with exactly one endpoint inside the surveyed region, and then takes parity. Internal edges contribute twice to the sum of local readings, so boundary parity equals interior parity on every finite graph. A directed proposal is an instrument command. It does not establish autonomous motion of a catalogue footprint. The underlying Reciprocal Seam research result on settled archived repair marks keeps its own measurement and grade. [Finite simulations and tests](src/engine.rs)

| Protocol | Operations and resulting observer records |
|---|---|
| Travel | Prepare a pair on the first edge. Each successive path flip transfers the traveling endpoint. The closing flip removes the two endpoint readings. A closed string of active edges can remain. |
| Park | Perform the same first flip and hold the initial pair for the rest of the path’s observation window. |
| Sustain | Travel to the first furthest path station, then hold both endpoint readings for the requested number of steps. The hold is a declared identity operation. |
| Split | On the four-station path A–B–C–D, A supplies the distant reference and B is the initial local endpoint. Flip C–D to create an adjacent even pair. The local count in B,C,D goes 1→3 while the full-patch count goes 2→4. |
| Fuse | Prepare pairs on A–B and C–D, then flip B–C. Both facing endpoints disappear and the distant partners A,D remain. |
| Decay | Hold the freshly prepared neutral endpoint pair and reverse the preparation edge. The full-patch endpoint count goes 2→0. This is a model of pair recombination. A neutron-decay reading requires different product records. |

## Many-body comparison models

The **neutral lattice gas** places 2P hard-core carriers on distinct stations. Each sweep makes 2P proposals, selecting uniformly among directed native edges inside the patch. An empty source idles. An occupied destination blocks the hop. An occupied source with an empty destination moves. The gas has zero electric charge. Its cell value +1 denotes occupancy.

The **two-charge lattice plasma** uses the same initial occupied stations and directed-edge proposals at the same seed. It assigns P positive and P negative carriers. On this connected graph with no exterior edges, solve the finite Poisson equation Lφ=q with φ at station index zero fixed to zero. Every included edge has unit weight. Net charge zero enforces the equation at the reference station as well. Cholesky factorization supplies the Green matrix G on the other stations. The dimensionless energy is ½ qᵀGq. [Finite solver](src/ensemble.rs)

An allowed charge-s hop from a to b proposes energy change s(φᵦ−φₐ) + ½s²(Gₐₐ+Gᵦᵦ−Gₐᵦ−Gᵦₐ). Uphill proposals are accepted with probability exp(−ΔE), and downhill proposals are accepted with probability one. The finite model fixes inverse temperature and coupling to one. The two sectors consume the same random proposal and acceptance draw at each attempt. Each snapshot directly recomputes φ and reports the maximum absolute Poisson residual. It also records occupied stations, potentials, global signed charge and the cumulative idle, blocked, rejected and accepted counts. Their sum equals the number of attempts. Model sweeps and energies are dimensionless. A laboratory gas or plasma interpretation would require calibrated matter, interaction, clock and thermodynamic readings.

## Native readout checks and WebAssembly

The sharp-load kernel reproduces the enrolled Reciprocal Seam comparison of 0, 1 and 2 loads. A double–vacancy comparison is strict and both output stations read one. Withholding leaves both input loads intact. The compiled detector gives integer numerators over four for corrected X/Z readouts on the registered two-pair control preparations. The static verification reads all original exact probability tables. The archived sharp-repair and detector checks use Reciprocal Seam’s registered apparatus. The parity and ensemble sectors above are separately declared finite comparison laws. [WebAssembly ABI](src/wasm.rs)


The ABI uses zero-based node and edge indices. In the parity engine, `step()` returns an event-kind integer, −1 when the tape ends and exported operations use −2 for rejected input. Index arguments map to the declared patch order. The ensemble uses modes 0 for gas and 1 for plasma. `ensemble_init(mode,seed,pairs)` initializes it and `ensemble_step()` advances one sweep. A seed is an unsigned 32-bit bit pattern. At the browser boundary an integer with its high bit set retains the same bits. The last-proposal status codes are 0 idle, 1 blocked, 2 rejected and 3 moved, with −1 at preparation. No imported functions or clock are required.

## Verification

```sh
node verify.mjs target/lss.wasm /path/to/propagation-patches.json /path/to/collision-laws.json
```

Verification compares the native runner and WebAssembly step by step on both boards. For the shipped inputs it covers 116 parity snapshots, 22,620 fully observed enclosing comparisons, 1,512 many-body snapshots, all 24 corrected analyzer settings and all enrolled/withheld sharp-load pairs. It also checks both original move/park trajectories against the independent endpoint records in the input patches. The maximum Poisson residual in this run was 9.2×10⁻¹⁴. [Cross-runtime verification](verify.mjs)

## Electric Reciprocal Seam operations

The collider implements the completed native material operations from candidate revision 161baf823dbdb809627b254cf5c2020964460dc2. Stock labels 0 through 6 are vacancy, three colours, upper weak, lower weak and double. Their charges in units of e/3 are respectively 0, 1, 1, 1, 0, −3 and −3. The left observer’s outward reading changes by the left stock’s charge gain. The right observer reads its negative. [Research law](https://github.com/FloatingPragma/observer-patch-holography/blob/161baf823dbdb809627b254cf5c2020964460dc2/model/candidate_laws/reciprocal_seam/electric.py)

A strict repair of a double and vacancy produces an upper/lower pair with amplitude +1/2 and a lower/upper pair with amplitude −1/2 for each of two collar coin labels. The collar stores the original signed load difference. The flux stores the actual material charge transfer. The signed amplitudes retain the relative weak phase across the four orthogonal collar/matter terms. The two sharp flux outcomes for a double on the left are +3 and 0 charge thirds, each with probability 1/2. A completed quiet repair and an abstention return the stock unchanged. A booked exchange shifts by the exchanged charge. Its inverse restores the prior field. [Shared native Rust implementation](src/electric.rs) · [WASM reader](src/wasm.rs)

The browser field stores one exact rational reading per unoriented seam. Two endpoint views reconstruct opposite signs. A closed cut reads every crossing once from the inside. Registered face loops implement B′ = B − h CᵀE, then E′ = E + h CB′. Inverting the order and both kicks recovers the starting field. Local transfers and face steps preserve divergence minus material charge. The boundary gives absolute enclosed charge on preparations whose initial divergence equals their charge. [Field and boundary reader](docs/LSS/electric-field.js)

The settled reader uses the eight-byte signed record at the named immutable prefix. A missing comparison is −128 and stays absent in the display. At each included neighbour it checks the reverse gateway address and the signed primary copy. At home it checks that the measured charge change equals the sum of the observed primary changes. For a booked exchange it uses the charges of both stocks to check the transfer, then checks that the inverse restores the preceding seam reading. It also reads the core mask for slices. The archive digest identifies the complete electric object. A browser row request reads the requested bytes, their reciprocal copies and the published summary. The primary reading is a change from the preparation reference and the idle booked read is taken on its own sharp cohort. When the publisher registers an additional Level 202 slice, the browser verifies its manifest SHA-256 under the same release and matches the electric object digest before showing records. [Archive reader](docs/LSS/electric-archive.js) · [Verification](tools/verify-electric-archive.mjs)

## Causal set of an observer’s records

An event is one owner’s home record or one of its productive journal versions. The journal rule of the Reciprocal Seam law gives each event its sources: the owner’s previous version and each neighbour version that supplied a report the owner did not hold. The order is the transitive closure of those links. A second reading counts every enrolled neighbour version that was read, also when it supplied nothing new. Versions count one owner’s own records. The engine assigns no shared clock, distance or duration. [Journal rule](https://github.com/FloatingPragma/observer-patch-holography/blob/main/model/candidate_laws/reciprocal_seam/SPEC.md#renewal-of-an-observer-record) · [Causal set engine](docs/LSS/causal-set.js)

The history of an observer at one of its versions is the set of events whose records reach that version. A cut certifies an observer through the version at which the first owner with an enrolled gateway leading outside the cut enters. The engine refuses a later version, so every history it returns is complete on its cut. A journal that closes inside the cut ends at its last productive version. The canonical order of a cut lists every certified event with the sources its owner recorded and singles out no observer. Each observer’s history is a past-closed part of that order, and two histories carry the same order on every event they share. An export states the reading rule, the requested and the last certified version and the cut it was read on.

The reader counts events, direct links, ordered and unordered pairs, links of the order, chains of three and four events, the longest chain and the pairs by the number of events between them. The Myrheim–Meyer reading is the flat dimension whose uniformly sprinkled causal interval has the same ordering fraction. It describes the journal order, whose records are stored on the two-dimensional screen. The holographic description with three directions of space is a separate reading. It rests on what observers measure with clocks, ranges and signals, and a dimension, a volume or a duration of that description needs those calibrated readings on the same events. The reader also accepts any other order as a list of events and direct links. The chart comparison scores a supplied flat chart with integer coordinates against the recorded order in exact integer arithmetic and counts pairs on the light cone apart.

The native preparation draws each owner’s home load and its three gateway offers from a seeded word that depends on the owner’s key alone. A gateway is enrolled when both owners offer it. The collider replays that rule and rebuilds the enrolled wiring of a complete sphere of level 1 to 13, or of a slice of the Level 202 chart, without the archive. [Seeded preparation](docs/LSS/native-preparation.js) · [Headless reader](tools/causal-set.mjs) · [Player replays](docs/LSS/player-causal.js) · [Diagram](docs/LSS/causal-view.js)

A chart search looks for a flat chart of an observer’s interval with one, two or three directions of space. Chart time is the record’s version in chart units, every direct link must stay inside the cone and every unordered pair outside it. A found chart is rounded to integers and scored on every pair in exact arithmetic, and the headless `chart` command saves it as an experiment file that the player replays after computing the order and the score again. A search that finds no chart proves nothing. [Chart search](docs/LSS/causal-chart.js) · [Saved experiments](docs/LSS/data/causal)

The verification compares the engine with the research receipts of release `20261203-electric-seams-v1`: observer 0’s Level 202 history at six tips, the deposited tip-16 order byte for byte, chain and interval counts under both readings, the Level 1 and Level 2 growth tables at every tick and both saved flat charts. It checks the rules of a causal set with a separate search, executes the journal rule literally under several commit schedules and requires the same canonical order each time, and compares every observer of the Level 2 sphere with that order. The seeded preparation is checked against every archived home load and gateway of the shipped cameras. With `--deep` it also rebuilds the complete Level 8 sphere, where observer 0 reaches 1,307,271 origins and seals after version 1,535 as its run manifest records, and it repeats the largest published interval, 243,531 events and 6,529,994,194 ordered pairs at version 128 under all consultations. A second script runs the headless reader end to end and builds every causal replay of the player. [Engine verification](tools/verify-causal-set.mjs) · [Reader and replay verification](tools/verify-causal-tools.mjs)

## Primary settlement from the seed

The collider replays the primary repair of the Reciprocal Seam law for any complete sphere of level 1 to 13 and for any region of the Level 202 chart. Each owner draws its home load, its three gateway offers and its ballot from its key and the seed. Gateways are served in ballot order, by the higher ballot of a gateway and then by the lower. A gateway that both owners offer is compared. A double facing a vacancy forms two singles, and any other pair stays as it is. The outcome at a gateway depends only on gateways served before it at its two owners, so a region with a rim of 96 gateways holds the settled records of its interior. No port frame enters this stage. Electric readings and terminal detector records are separate stages. [Settlement](docs/LSS/native-settlement.js) · [Headless census](tools/settle.mjs)

The replay equals the archive on every gateway word, service rank and home load of the shipped cameras. With `--deep` it also equals the run summaries of the complete Level 10 sphere and of the radius-3,000 Level 202 region, with 14,382,469 owners, 615,378 strict services and highest rank 74. [Verification](tools/verify-settlement.mjs)

## Complete spheres

The study settles each complete sphere of level 1 to 10 from the registered seed and reads the records of observer 0, the owner with address 0. It reports the census of the primary repair, the version at which the journal seals, the origins that first arrive at each version, the growth of the causal interval through the seal on the small levels, the agreement of observer 0’s catalogue with four other observers and a search for flat charts of the whole Level 1 history. The saved study feeds the complete-spheres page. [Study](tools/sphere-study.mjs) · [Saved study](docs/LSS/data/causal/sphere-study.json) · [Page](docs/spheres.html)

On these spheres observer 0’s journal seals at 11, 24, 48, 95, 191, 383, 767, 1,535, 3,072 and 6,143 versions, within one version of six gateways per cell width from Level 2 on. It holds half of all origins at half the seal version. Two observers first share an origin at half their enrolled distance, and their catalogues are equal at the later of their two seals. Strict births settle at 0.0429 per observer on Level 10, and the Level 202 region reads 0.0428. The scaled count of new reports per version is the same on Levels 8 and 10 to within 0.02 and stays level over its middle third. The verification recomputes Levels 2 to 4 and Level 8 and compares the seals and censuses with the archived run summaries. [Verification](tools/verify-sphere-study.mjs)

## Audits

The Rust tests check all stock inputs, signed weak amplitudes, exchange inverses and charge conservation. The cross-runtime audit compares all 147 local comparisons in the native CLI and WebAssembly and checks an exact reversible circulation and its enclosing budgets. The source audit checks the native CLI against the research implementation for every ordered stock pair at three initial fluxes. The archive-reader controls reject unsupported schemas and altered reciprocal records. [CLI and WASM audit](tools/verify-electric.mjs) · [Research source audit](tools/check-rer.py)
