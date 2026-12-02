# Large Defect Collider

Large Defect Collider is a Pragma Research playground for finite experiments on OPH holographic screens. Its Large Slice Simulator (LSS) runs in a browser or at the command line. The browser and the native runner execute the same Rust simulation rules. [Open the collider](https://ldc.floatingpragma.ai/)

## Choose an experiment

- **Native screen replay.** Locate a repair footprint or a station on Level 13 or Level 202. The map draws reciprocal native gateways, identifies mutual enrollment, and lets you inspect the two ports and their receipts. The playback follows formation, the registered outbound booking, the receiving record and the programmed return. Intermediate display positions interpolate between observed stations. The source archive supplies dependency depths and instrument exposure counts.
- **Endpoint dynamics.** Toggle bonds on an actual native patch. Move, hold, sustain, split, fuse or remove endpoints under a declared parity rule. Compare the bond parity crossing an enclosure with the odd endpoints inside. Each internal bond occurs twice in this sum. The two readers necessarily agree on a fully measured cut. [Finite enclosure proof](science/propagation_contours.lean)
- **Collision bench.** Inspect 16,588 recorded ordinary contacts between halves of different strict births. On matched replicas compare an ordinary contact, a withheld contact and a fresh strict formation using corrected X/Z analyzers. The recorded event and each simulated detector comparison have separate labels.
- **Gas and plasma.** Run a neutral exclusion gas and a two-charge lattice plasma on the same 109-station graph. Set the seed and population and compare accepted hops, occupancy blocking, conserved charge, energy and the Poisson residual.
- **Catalogue and mining.** Query 568,153 complete footprints, 620,538 forming seams and 2,321 additional station records. Inspect repair work, load entropy, class information and individual deliveries. The public site saves your annotations in this browser. [Measurement summaries and machine-readable data](docs/LSS/data/)

The captured Level 13 region is the first ordinal shard with an eight-ring trim. The Level 202 region is the radius-3,000 core with a 96-ring halo. Raw coverage includes 1,048,576 and 14,382,469 stations, respectively. The simulations reuse native geometry and declare their own dynamics. A species assignment, autonomous OPH propagation or a physical decay requires corresponding observer evidence. [Archived transport implication](science/settled_contours.lean)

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
node tools/replay.mjs --board l202 --id 4293383343
node tools/encounter.mjs --board l202 --index 0 --pair encounter --axis-a Z --axis-b Z
```

Both finite patches are embedded in the Rust binary. The CLI also accepts a compatible graph through `--fixture`. The engine guide describes the format, measured quantities, scenario-specific assumptions and available settings. [Engine reference](ENGINE.md)

## Static website

GitHub Pages serves the `docs/` directory of `main`. Its homepage opens `LSS/`. The site loads JavaScript, WebAssembly, spatial tiles and compressed SQLite measurements over HTTP. Exact native addresses remain integers or decimal strings throughout. A local preview uses the same files.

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
