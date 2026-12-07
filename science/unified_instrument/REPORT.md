# Unified instrument: implementation and ecosystem migration

Date: 2026-12-07. Review baseline: [`6ed86b6539e7e1d66f11226394709ea29a5dc049`](https://github.com/muellerberndt/large-defect-collider/commit/6ed86b6539e7e1d66f11226394709ea29a5dc049), following the initial work-bay implementation in [`176728b4ea43fe4cea30bf58b5c2685e9363028f`](https://github.com/muellerberndt/large-defect-collider/commit/176728b4ea43fe4cea30bf58b5c2685e9363028f).

## Outcome

LDC now has one reusable coherent measurement and exchange instrument. The exact native-source compiler supplies the flux query, phase query and exchange. A complex runtime applies them to correlated references, preserves every read/refusal branch, and keeps immutable measurement journals. The same runtime supplies the shared clock, controlled field response and interference controls. The browser replay and its complete JSON export use one execution of this instrument.

The new Rust/WASM ABI accelerates the operator action and coherent command segments. Measured adapter costs determine a hybrid policy: small calls stay in JavaScript, while larger references and long coherent segments use WASM. The exact compiler remains the source of the operators.

The electric law, archive release and candidate rankings retain their existing meanings. The new results concern a specified executable apparatus. Physical commissioning and calibration are explicit remaining conditions.

## One construction, several uses

```mermaid
flowchart TD
    A["Pinned joined write and electric lift"] --> B["Exact echo and coarse contrast query"]
    B --> C["Certified pair encoding"]
    C --> D["Complex instrument with reference"]
    D --> E["Complete reads and immutable journal"]
    D --> F["Coherent phase and exchange"]
    F --> G["Pair and slow-hand clock"]
    F --> H["Controlled response and work ledger"]
    E --> I["One player and JSON receipt"]
    G --> I
    H --> I
```

The [exact compiler](../../docs/LSS/work-bay.js) verifies the joined write on all 49 ordered stock inputs, its electric lift, and the full-sector echo

\[
J=\begin{pmatrix}0&W^\dagger\\W&I-WW^\dagger\end{pmatrix},\qquad J^2=I.
\]

The primary phase predicate now uses the existing material query

\[
G=\mathbf 1_{|n_a-n_b|=2},\qquad Q=JGJ,\qquad QV=VE,
\]

where \(E=|{-}\rangle\langle{-}|\). The flux predicate obeys \(FV=VP\), with \(P=|0\rangle\langle0|\). The booked native exchange satisfies \(X=I-2E\). A staging write exposes the coarse query and is uncomputed; the private work collar and staging collar have separate reset checks. The original blank-flag construction remains an independent comparison on the admitted code.

The [runtime](../../docs/LSS/work-bay-runtime.js) certifies these identities before applying the compressed operators numerically. It implements

\[
\rho\longmapsto(A\otimes I_r)\rho(A^\dagger\otimes I_r)
\]

without tracing away the reference or normalizing a selected outcome. Every read returns all three labels `0`, `1`, and `refused`, including zero-weight branches. A recorded hit has outcome label `0` and pointer bit `1`; the established bit convention is preserved.

## Changes to Claude's implementation

| Area | Baseline | Revised behavior |
| --- | --- | --- |
| Phase construction | Echo around a blank flag | Native coarse-contrast query, staging-collar identities, blank query retained as a control |
| Reusability | Exact real work-bay demonstration | General complex state/reference runtime and JSON command tapes |
| Adaptive records | Eight binary tree leaves | All 27 read/refusal records, with absolute weights and immutable histories |
| Simulated shots | Repeated compiled calculations; only a sample of journals retained | Seven exact compiled prefixes reused; every simulated journal retained |
| Coherent controls | Single-read demonstration | Reusable phase, phase sequence and native exchange operations; existing journals preserved |
| Clock | Record order only | Pair quadratures and the existing neutral-exchange slow hand, with a finite-horizon decoder |
| Response | No common coherent response runtime | Source-based controlled response, analytical circuit bound and every controller pulse |
| Native execution | Electric/settlement engine | Additive coherent ABI, general reference action, coherent-segment batching |
| Player | Work-bay stages | First-class unified instrument, complete export, source checks on both reciprocal endpoints |
| Reproducibility | Compiler recorded in module receipt | Exact Rust toolchain pinned; both native targets, fresh WASM and shipped WASM checked |

The review also corrected numerical and API failures that could otherwise undermine the new evidence:

- Subtracting two large field energies could corrupt the coupling difference while the analytical comparison reused that same incorrect difference. The difference is now formed with exact integer arithmetic before conversion. Independent checks cover both orientations through incoming flux \(9\times10^{15}\).
- A huge common energy offset could turn floating-point norm drift into apparent controller work. The ledger now uses the traceless Hamiltonian and retains the scalar offset separately, including its exact integer field numerator.
- Entrywise tolerances near a zero positivity pivot could admit a collectively negative reference density. A bound on the full residual now rejects that case.
- Imported read histories now reject impossible outcomes and probabilities. States and journal values cannot be mutated through returned objects.
- Borrowed WASM input views are copied before memory growth can detach them. JS and WASM both reject nonfinite/overflowing operations. Failed native calls preserve the last published output.

## What the new evidence establishes

### Complete instrument

The strict preparation gives flux-hit probability \(1/2\) and phase-hit probability \(1\). The admitted adaptive tree has eight binary branches with weights \(1/2,0,0,0,1/8,1/8,1/8,1/8\), plus 19 explicit zero-weight refusal-containing branches. The sum is the faithful reference \(\operatorname{diag}(3/4,1/4)\). Refusing an operation leaves the input in the refusal branch and records the reason.

The phase-interference control returns probability zero when its intermediate flag remains coherent, and \(1/2\) when a flux read is published too early. A coherent inverse restores the density while preserving previously published records. These are executable distinctions between coherent control and a recorded measurement.

### Shared clock

The pair phase is \(\theta=n\pi/6\); the slow hand comes from the existing 12-port neutral-exchange operator with eigenvalue \((5-\sqrt5)/2\). Four matched terminal-read cohorts yield two quadratures for each hand. Counts 0 and 12 alias on the pair and separate on the slow hand. The decoder certifies uniqueness for integer counts 0–100 at probability error 0.01; all 1,616 corners of those probability boxes are checked.

The reported modular parameter is \(\theta/\log3\). A common booked exposure is an apparatus condition. Journal count, exposure count, this modular parameter and calibrated proper time remain distinct quantities.

### Controlled response

The circuit uses

\[
H=E+g\,\operatorname{diag}(F^2,F'^2)/18
\]

with symmetric Strang steps and terminal reads from the same instrument. For \(F=0,g=1,t=4,N=512\), the compiled return is approximately **0.504820515**, versus **0.173178190** without coupling. The analytic coupled value is approximately **0.504820643**; the circuit's record-error bound is approximately **\(3.45\times10^{-5}\)**. All **1,536** controller pulses remain in the ledger.

The ledger records expectation-work balance. It does not assert a simultaneous sharp distribution of noncommuting energy and work. The controlled circuit still requires an independent identification with autonomous reciprocal dynamics and physical energy/time units.

These results are exact finite algebra certificates and executable numerical comparisons. This change does not add a Lean proof or establish an unbounded continuum theorem.

## Rust/WASM performance and limits

Coherent ABI **1** accepts a supplied complex 2×2 operator and an untouched reference of dimension **1–256**. Its action costs \(O(r^2)\). A coherent segment may contain up to **65,536** operators and returns its final density. It introduces no separate projector, clock, energy law or normalization.

The default `auto` selection reports `hybrid`. It uses JS for an individual call with reference dimension below 8, and WASM for larger references or coherent segments with at least 32 operators. Explicit `js` and `wasm` modes remain available. A batch cannot cross a recorded measurement or discard required intermediate controller-work entries.

The retained [benchmark](benchmark.json) compares the public adapters, including transfers and output copies, over five alternating-order rounds after warmup. It records the module, adapter and script hashes, CPU, Node and V8 versions. Timings describe that host and workload; they are not a universal speed guarantee or a CI threshold. This run measured WASM gains of 3.32×, 3.66× and 2.23× at reference dimensions 8, 32 and 64; coherent segments of 32, 512 and 1,536 operators measured 1.73×, 2.03× and 1.85×. A single reference-dimension-1 operation was slower in WASM (0.71×), supporting the hybrid choice. The [native verification receipt](native-verification.json) records comparison with an independent dense complex implementation.

![Measured public-adapter performance](performance.svg)

The size-optimized compiler setting is retained. A separate optimization-level-3 trial increased the module size without a compelling performance gain. The shipped module is **53,854 bytes**; its SHA-256 is in [module.json](../../docs/LSS/engine/module.json).

## Contracts downstream consumers must update

| Contract | New value or rule | Consumer action |
| --- | --- | --- |
| Mounted work-bay receipt | `ldc.work-bay.v2` | Read exact compatibility fields and the complete `.unified` object; preserve older v1 receipts as historical records |
| Runtime | `ldc.unified-instrument.v2` | Use the shared `UnifiedInstrument` API for new coherent experiments |
| Command-tape output | `ldc.unified-protocol.v2` | Retain the original tape and every terminal branch; adaptive settings must define refusal continuations |
| Native extension | `coherent_abi_version() == 1` | Check capability before using native buffers; use the documented interleaved complex layout |
| Backend field | `hybrid`, `js` or `wasm` | Treat backend as execution provenance, not a physical parameter |
| Measurement labels | `0` hit, `1` complement, `refused` | Keep zero branches and absolute weights; distinguish outcome label from pointer bit |
| Simulated cohort | `.shots.journal` contains all draws | Label it simulated; do not describe a seeded draw as an archived acquisition |
| Controller energy | Traceless expectation plus explicit common offset | Calculate work from the recorded offset-independent ledger |
| Numerical allowance | `2e-10` implementation comparison/admission allowance | Keep separate from the analytical response bound; tiny negative traces can display zero without altering density |
| Player URL | `?experiment=work-bay` | Existing links continue to work; the downloadable record is `ldc-unified-instrument.json` |

Native ABI details, error codes and memory lifetimes are in [COHERENT_ABI.md](../../docs/LSS/engine/COHERENT_ABI.md). The [example command tape](../../examples/unified-instrument.json) reproduces the adaptive tree. Custom preparation uses interleaved real/imaginary density entries and a declared `referenceDim`. `read`, `phase` and `swap` are the public command operations. The protocol budget is 4,096 commands and 6,561 complete terminal branches; exceeding it is refused rather than dropping outcomes.

## Source compatibility and retained experiments

The electric pin remains `161baf823dbdb809627b254cf5c2020964460dc2`, and the acquisition release remains `20261203-electric-seams-v1`. The joined-write implementation, material law and electric lift are byte-identical at that pin and OPH revision `621e1fb8039d70c733aa10775974cbe92b5c1225`; [source-equivalence.json](source-equivalence.json) records their hashes.

The expanded independent SymPy bridge compares all **441** native stock/flux/operation cases, all **49** joined-write columns, and **54** complete exact matrices in six orientation/flux sectors. It checks the full echo, code, queries and exchange, rather than comparing only the displayed probabilities.

The old work-bay description was stale and has been replaced. Historical OpenWave preparations, native null controls, work-meter results and particle candidates have separate meanings; the addition of commissioned coherent controls does not invalidate them. They remain available and are exercised by the existing replay tests. No official OpenWave grade or Standard Model candidate ranking is raised by this change.

## OPH ecosystem actions and the remaining minimum

1. **Paper and research kernels:** pin the final LDC commit and module receipt; cite the exact compiler, complete runtime and retained evidence separately. Replace descriptions of the earlier blank-only demonstration with the coarse-contrast construction. Preserve the explicit physical assumptions.
2. **Machine-checked theorem library:** reuse existing write-isometry, echo, compression, reference-extension and instrument-completeness results where available. A new Lean status requires an actual checked theorem with matching hypotheses; this executable update is not such a status change.
3. **OpenWave implementations:** call the unified API for any new coherent measurement, phase, exchange, clock or controlled-response experiment. Keep row-specific source states, controls and held predictions. The [OpenWave follow-on audit](OPENWAVE_FOLLOWUP.md) identifies the shared remaining calibration/physical dependencies and relevant rows.
4. **Experiment pages and evidence importers:** accept the new schemas, keep all branches and journals, preserve the camera digest and both reciprocal endpoint records, and display supplied exposures/couplings as supplied controls.
5. **Native clients:** retain the electric ABI. Adopt coherent ABI 1 only where general reference action or batching is useful; use its explicit error handling and memory-lifetime rules.

The shared unresolved work is physical commissioning of the full coherent interface, common clock custody/exposure calibration, an independently fixed energy/time scale, and the identification of the controlled response with autonomous reciprocal stress/geometry. These dependencies should be addressed once and reused across rows. A row closes only after its own specified source/receiver comparison and falsifying controls have been run; successful software reuse alone does not close it.

## Reproduction and acceptance

From the repository root, with the pinned Rust toolchain, Node 22 or later, and the documented Python packages:

```sh
sh build.sh
node tools/verify-work-bay.mjs
node tools/verify-unified-instrument.mjs
node tools/verify-coherent-wasm.mjs
node tools/verify-work-bay-player.mjs
python3 tools/check-rer.py
node tools/work-bay.mjs --protocol examples/unified-instrument.json
node tools/benchmark-work-bay.mjs --output science/unified_instrument/benchmark.json
node tools/test.mjs --mutants --browser
```

The [complete retained instrument record](instrument-record.json) contains the Level 2 birth-0 run with all 256 simulated journals, every adaptive branch, shared-clock output and the full controller ledger. The [runtime verification receipt](instrument-verification.json) binds its actual check output and source hashes.

The dedicated runtime suite covers 36 correlated-reference branches, 60 phase comparisons, 12 complete-refusal checks, six complete adaptive trees, the 101 clock counts and 1,616 error-box corners, and 18 controlled responses with every controller pulse. It also tests large fluxes, collectively negative reference states, immutable histories, imported-history validation, nonfinite arithmetic and borrowed WASM memory. The native oracle checks 160 complex matrix units, 35 correlated cases and an order-sensitive 1,024-operator segment.

The player verifier checks source identity and altered reciprocal camera controls. The browser tier visits every page, replay and stage, and checks the unified JSON download for its complete branches, simulated journals, controller ledger and refusal control. The pinned compiler must reproduce the shipped WASM bytes. These gates are part of the repository CI workflow.
