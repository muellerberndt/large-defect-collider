# Large Defect Collider

Large Defect Collider is a Pragma Research simulator for finite experiments on OPH holographic screens. The browser and the native runner execute the same Rust simulation rules. [Open the collider](https://ldc.floatingpragma.ai/)

The [feature and evidence guide](FEATURES.md) maps the browser pages, headless instruments, data exports and verification commands to the records they use.

The player puts a rotatable cut of the native repair network next to the selected observer’s spherical readout. Drag to orbit, scroll or pinch to zoom, and shift-drag to pan. Use the acquisition clock to step through a study or open the observer’s records. [Player](docs/index.html) · [Experimental journal](docs/journal.html)

The excitation catalogue searches each registered Level 202 reporting cut by formation, native station and measurement. The signed run selector preserves the acquisition through the catalogue, face bench and 3D camera. Select a station to inspect its reciprocal wiring. The Standard Model table records the particle candidates and the measurements behind each assignment. [Excitation catalogue](docs/catalogue.html) · [Detailed catalogue](docs/reciprocal-seam-particle-catalogue.html) · [Standard Model table](docs/standard-model.html)

In the 3D slice builder, select a formation or enter an exact sphere address, grow a connected patch and inspect its material ports. The moving-defect, gas and plasma controls run their own finite comparison protocols. [Slice builder](docs/slices.html) · [Substrate inspection](docs/native-inspection.html) · [Moving defect](docs/propagation.html) · [Ensembles](docs/ensembles.html) · [Observer volume](docs/observer-volume.html)

The player also draws the causal set of an observer’s recorded history. Every record of every observer is one event. A line joins a record to its owner’s previous record and to each neighbour record that gave it a new report. A second reading links every neighbour record that was read. Its replays step through observer 0’s versions on Level 202 and on the complete Level 2 sphere, compare two readings of the same journal, join the histories of two observers, place a 19-record interval in two saved flat charts and show saved exact flat charts of 58, 78 and 98 records. A chart with fewer directions is also a chart with more, and the smallest number that fits grows with the interval, so a chart is an auxiliary description and no reading of the dimension of space. Select a record to see what lies below and above it. Search the player for “causal set” to open them. [Player](docs/index.html) · [Complete spheres](docs/spheres.html) · [Causal set engine](ENGINE.md#causal-set-of-an-observers-records)

The collider reads reciprocal electric records on the native OPH screen. Two neighbouring observers report opposite outward flux at their common gateway. The native Rust comparison calculates the material term and its transferred charge together. The browser uses the same compiled kernel, keeps the signed field on the seam, and compares both copies of an archived read. [Reciprocal Seam law](https://github.com/FloatingPragma/observer-patch-holography/blob/161baf823dbdb809627b254cf5c2020964460dc2/model/candidate_laws/reciprocal_seam/SPEC.md#electric-seams) · [Collider implementation](ENGINE.md)

The reversible work meter records the weight, separate work receiver, electric field and controller while a tagged charge crosses a registered Level 202 gateway and returns. The browser bench and `node tools/work-meter.mjs` export the same reading format. [Work meter](docs/instruments.html#work-meter) · [Bench calibration and controls](ENGINE.md#reversible-work-meter)

[Collider research journal](science/JOURNAL.md)

## Run locally

Clone the repository and enter the checkout.

~~~sh
git clone https://github.com/muellerberndt/large-defect-collider.git
cd large-defect-collider
~~~

With Cargo, Rust’s wasm32-unknown-unknown target, Node.js and Python 3 installed, run from the checkout root.

~~~sh
./build.sh
node verify.mjs target/lss.wasm docs/LSS/data/propagation-patches.json docs/LSS/data/collision-laws.json
node tools/verify-slices.mjs
node tools/verify-electric.mjs
node tools/verify-electric-archive.mjs
python3 -m http.server 8080 --directory docs
~~~

Open `http://localhost:8080/` in a browser. The local player uses the checked-in browser module. The build writes the native runner and a separate WASM module under `target/`. The seam simulator accepts two material stocks, a comparison operation and an initial outward flux. The settled observer reader requests the named release over HTTPS. On a Level 202 slice choose a stored row index. Each row reports its core membership, signed gateway flux changes, reciprocal peer slots, booked exchange and return where available. The Atlas API supports a lookup by full native address. [User interface](docs/index.html) · [Simulation data and API](https://floatingpragma.ai/experiments/lss202-data.html)

Once the toolchain and checkout are in place, generated preparations and the experiments that use bundled fixtures run offline. For an experiment that needs a signed archive product, download that product beforehand and point the corresponding reader at the local assets. [Offline readers and data requirements](FEATURES.md)

The CLI takes the operation, the two stock labels and an optional initial flux in integer thirds of e. Each output line is a native material term with its signed amplitude, collar, and both electric readings. The browser field supports arbitrary rational starting values and exact reversible circulation on registered faces. Use the Python environment of the research checkout for the independent source comparison.

~~~sh
./target/release/lss repair 6 0 0
python3 -B tools/check-rer.py ../reverse-engineering-reality
~~~

The causal set reader runs headless and prints one JSON document. It rebuilds the enrolled gateways of a complete sphere of level 1 to 13, or of any slice of the Level 202 chart, from the registered seed, so it needs no archive. `--help` lists the commands and options.

~~~sh
node tools/causal-set.mjs --help
node tools/causal-set.mjs growth --level 202 --tip 48
node tools/causal-set.mjs check --level 1 --observers 0,16,3,4 --tip 11
node tools/causal-set.mjs canonical --level 2
node tools/causal-set.mjs chart --level 202 --tip 7 --output chart.json
python3 science/causal_charts/largest_margin.py chart.json --output widest.json
node tools/verify-causal-set.mjs
node tools/verify-causal-tools.mjs
node tools/settle.mjs --level 8
node tools/verify-settlement.mjs
node tools/sphere-study.mjs --levels 1-6 --output study.json
node tools/verify-sphere-study.mjs
~~~

The full Level 202 catalogue wiring test checks every stored gateway against the native triangle subdivision and the facing observer’s copy. Run it with NumPy installed.

```sh
python3 tools/verify-level202-wiring.py
```
