# Large Defect Collider

The collider reads reciprocal electric records on the native OPH screen. Two neighbouring observers report opposite outward flux at their common gateway. The native Rust comparison calculates the material term and its transferred charge together. The browser uses the same compiled kernel, keeps the signed field on the seam, and compares both copies of an archived read. [Reciprocal Seam law](https://github.com/FloatingPragma/observer-patch-holography/blob/161baf823dbdb809627b254cf5c2020964460dc2/model/candidate_laws/reciprocal_seam/SPEC.md#electric-seams) · [Collider implementation](ENGINE.md)

[Collider research journal](science/JOURNAL.md)

## Run locally

With Cargo, Rust’s wasm32-unknown-unknown target and Node.js installed, run from the checkout root.

~~~sh
./build.sh docs/LSS/engine/lss.wasm
node tools/verify-electric.mjs
node tools/verify-electric-archive.mjs
python3 -m http.server 8080 --directory docs
~~~

Open the local server in a browser. The seam simulator works locally after loading the compiled module. Its inputs are two material stocks, the comparison operation and the initial outward flux. The settled observer reader requests the named release over HTTPS. On a Level 202 slice choose a stored row index. Each row reports its core membership, signed gateway flux changes, reciprocal peer slots, booked exchange and return where available. The Atlas API supports a lookup by full native address. [User interface](docs/index.html) · [Simulation data and API](https://floatingpragma.ai/experiments/lss202-data.html)

The CLI takes the operation, the two stock labels and an optional initial flux in integer thirds of e. Each output line is a native material term with its signed amplitude, collar, and both electric readings. The browser field supports arbitrary rational starting values and exact reversible circulation on registered faces. Use the Python environment of the research checkout for the independent source comparison.

~~~sh
./target/release/lss repair 6 0 0
python3 -B tools/check-rer.py ../reverse-engineering-reality
~~~
