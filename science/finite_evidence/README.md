# Finite evidence catalogue

The [player evidence page](../../docs/evidence.html) gives stable evidence IDs E01–E16,
live replay links, source revisions, retained results and export instructions.
The [machine-readable catalogue](../../docs/data/evidence/catalogue-v1.json) binds every
standalone download by SHA-256. Pin that manifest and its relative downloads to the
same repository commit when citing them.

## Interactive calculations

E12 reconstructs the twelve current matrices from two separately normalized
Galois-conjugate icosahedral frames. **Run current algebra check** calculates rank 12,
the 66 unordered brackets, derived rank 11, sixty proper port transformations and
720 covariance comparisons. It also checks the six-element product-cover kernel
and the two complementary fifteen-state chiral anomaly-free packets in the stated
exterior menu. The double-precision calculation declares its tolerance and reports
each residual. The Python download performs the algebra exactly over
`Q(zeta_60)` with SymPy. **Run same-frame control** gives original derivative rank
9 even though adding commutators gives rank 12. **Export this calculation** saves
the fresh result.

E13 checks the complete 978-event Level 1 consultation graph. **Run all-pairs history
check** verifies the compact input's SHA-256 before calculating reachability and
all shortest undirected graph paths. The output retains all 477,753 pair checks,
159,908 comparable pairs, 317,845 incomparable pairs and the exact rational
margins. Three invalid-graph controls are rejected. **Export this history
calculation** saves the new result. The browser computes finite graph conditions;
it does not calculate smooth geodesics, physical coordinates or a count-volume
calibration. Metric existence requires the associated analytic construction.

The E13 Python checker reconstructs the union from eighty local exports before
reading the separate canonical comparison ledger. The 81-file public ZIP retains
the original bytes of those exports. Its file manifest records every member's
hash, the original 87-file archive's hash and the actual export source revision:
`1b9758b644a0da8408e3016a0f63827647534f6b`. The export execution used Node v24.22.3,
release `20261203-electric-seams-v1`, Level 1 and seed `2026120113`. The inherited
kernel hash was not independently rebuilt in that execution.

E15 constructs a selective charge-sector reader on the declared 32-state exterior
register. **Run pointer and sector check** evaluates all 512 joint basis states,
all 16,384 selective density matrix-unit maps, all charge-projector polynomials
and the block-algebra charge invariance. The occupation selector reports `6Y`,
the representation label, the final pointer value and membership in the selected
fifteen-state packet. **Export this reader calculation** retains the calculation
and selected occupation. A three-bit pointer and an altered colour weight are
rejected. The two neutral singlets remain unresolved. Coherent occupation controls
and the four-bit pointer are explicit apparatus additions; no acquisition of this
extension from the native seven-stock menu is asserted.

## Portable evidence bundles

E14, E15 and E16 each provide a ZIP containing the standalone source, any inputs,
the retained receipt, instructions and a byte manifest. Each manifest binds its
members by SHA-256, and the catalogue binds the ZIP and manifest. The checks run
from an extracted directory with the listed Python dependencies.

E14 independently replays 24 protocols against 1,296 retained public JS/WASM
branch matrices and checks 192 positive coarse-history cases. Its input and
output-bank bytes preserve the historical source commit and hashes. The declared
protocol graph includes quantum carrier, control and receipt dependencies;
identity subdivision preserves 2,904 original-vertex reachability comparisons.
These are finite retained-output and causal-dependency checks. The replay does
not execute a fresh source acquisition or compute a smooth metric.

E16 uses the already public E10 mesh helper to find a disjoint-edge commutator
of `2/45` after two ticks, rejecting one pointwise screen-time/null-depth map.
Its separate conditional metric calculation inverts a ten-direction reading
map, checks all 1,024 error-box corners and the sharp maximum row sum `5`, and
verifies a symbolic leading reciprocal correlation identity. A calibrated
four-dimensional Hadamard limit is an explicit premise of that metric reader;
the calculation does not establish that limit for the native screen.

## Standalone checks

From this repository:

```sh
node tools/verify-evidence-catalogue.mjs
python3 tools/verify-causal-evidence.py
python3 tools/verify-evidence-extensions.py
python3 tools/verify-pages.py --only evidence.html
```

The first command checks catalogue links, all local download hashes, the numerical
gauge and pointer calculations against their exact receipts, their negative
controls, and the browser graph algorithm against every exact Python field. The second verifies
all 81 export byte hashes, independently reconstructs the local union, compares
the canonical and browser graph inputs, and recomputes all exact pair margins.
The third extracts and runs all three portable bundles and checks input-corruption,
causal-cycle and disturbing-operation controls. The fourth exercises all three
browser calculators and their downloaded results, including a charged occupation
and the unresolved neutral outcome, then
checks the page on a phone and with other hosts blocked. It uses the same
Playwright setup as the repository's browser suite. Set `LDC_CHROMIUM` to a local
Chromium executable when using an existing browser installation.

The three headless checks are included in `node tools/test.mjs`; the interactive
checks run with its `--browser` tier. A one-time `--baseline` option on
`verify-evidence-catalogue.mjs` additionally verifies that the player-shell change
from base `99e95f015a4f9751683e4ab60bfeb6d01fac87b4` consists only of the Evidence
navigation item. This baseline option is for reviewing this change; it is not a
constraint on future navigation development.

E09–E11 provide independently implemented quantum-reader, regular-mesh field and
finite-graph checks. Each entry states its dependencies and reproduction command.
These checks keep their constructed apparatus or mathematical input explicit;
they do not replace a native acquisition or replay of the separately released
whole-sphere packages described by E08. E08 distinguishes their availability at
revision 1a06d0 from the historical absence at revision 99e95f0.

## Updating the page

Edit `docs/data/evidence/catalogue-v1.json`, update a download where necessary, then
run:

```sh
python3 tools/build-evidence-bundles.py
python3 tools/build-evidence-catalogue.py
node tools/verify-evidence-catalogue.mjs
python3 tools/verify-evidence-extensions.py
```

The bundle builder packages the standalone sources, inputs and regenerated
receipts deterministically. The catalogue generator refreshes each local download's
bytes and SHA-256 and renders the
HTML. Preserve existing evidence IDs when adding a result. Keep source revisions,
actual replay controls, reported candidate evidence and independent checks
explicit. The page has no external runtime dependencies beyond its three local
JavaScript modules and the compact local graph.
