# Finite evidence catalogue

The [player evidence page](../../docs/evidence.html) gives stable evidence IDs E01–E13,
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

## Standalone checks

From this repository:

```sh
node tools/verify-evidence-catalogue.mjs
python3 tools/verify-causal-evidence.py
python3 tools/verify-pages.py --only evidence.html
```

The first command checks catalogue links, all local download hashes, the numerical
gauge calculation against the retained exact receipt, its negative control, and
the browser graph algorithm against every exact Python field. The second verifies
all 81 export byte hashes, independently reconstructs the local union, compares
the canonical and browser graph inputs, and recomputes all exact pair margins.
The third exercises both browser calculators and their downloaded results, then
checks the page on a phone and with other hosts blocked. It uses the same
Playwright setup as the repository's browser suite.

The two headless checks are included in `node tools/test.mjs`; the interactive
checks run with its `--browser` tier. A one-time `--baseline` option on
`verify-evidence-catalogue.mjs` additionally verifies that the player-shell change
from base `99e95f015a4f9751683e4ab60bfeb6d01fac87b4` consists only of the Evidence
navigation item. This baseline option is for reviewing this change; it is not a
constraint on future navigation development.

E09–E11 provide independently implemented quantum-reader, regular-mesh field and
finite-graph checks. Each entry states its dependencies and reproduction command.
These checks keep their constructed apparatus or mathematical input explicit;
they do not replace a native acquisition or one of the unreleased whole-sphere
packages described by E08.

## Updating the page

Edit `docs/data/evidence/catalogue-v1.json`, update a download where necessary, then
run:

```sh
python3 tools/build-evidence-catalogue.py
node tools/verify-evidence-catalogue.mjs
```

The generator refreshes each local download's bytes and SHA-256 and renders the
HTML. Preserve existing evidence IDs when adding a result. Keep source revisions,
actual replay controls, reported candidate evidence and independent checks
explicit. The page has no external runtime dependencies beyond its two local
JavaScript modules and the compact local graph.
