# Level 4 instrument: source audit, stress and measured reuse

Date: 2026-12-07. Baseline: [`733bc8a2fab3cddbc7bf3f1b710d5a7d8d5beace`](https://github.com/muellerberndt/large-defect-collider/commit/733bc8a2fab3cddbc7bf3f1b710d5a7d8d5beace).

## Outcome

The complete Level 4 preparation supports **218 strict births and 436 named reciprocal endpoints**. Every endpoint cohort produced a complete receipt **byte-identical to the existing standalone runner**. A new additive headless session reuses the source census and certified apparatus while preparing and executing each cohort afresh.

Across five alternating-order rounds, a default **218-birth** batch took a median **8.066 seconds** through the standalone runner and **2.776 seconds** through the session: **2.91× faster on this host**. Both measurements include complete JSON serialization and hashing; the session measurement includes its initial source reconstruction and certifications. Every timed full-output digest agreed. These timings do not establish browser frame rates or a universal speedup. [Retained measurements](benchmark.json)

![Level 4 measured batch and component times](performance.svg)

The frozen compiler, runtime, native settlement/preparation, geometry and shipped WASM bytes remain unchanged. The improvement is reuse of the existing construction. No Rust rewrite, new quantum operation, physical time calibration or autonomous field coupling was added.

## Complete source custody

The primary settlement was rebuilt from registered seed `2026120113`. Its full arrays are retained in [settlement.json.gz](settlement.json.gz): native keys, reciprocal peer/slot wiring, home and settled loads, formation/partner flags, all gateway words, ranks and offers. This is a source replay, not a new archive acquisition.

| Reading | Result |
|---|---:|
| Native owners | 5,120 |
| Undirected gateways | 7,680 |
| Served gateways | 6,789 |
| Strict births | 218 |
| Quiet services | 6,571 |
| Abstentions | 891 |
| Highest service rank | 55 |
| Home loads 0 / 1 / 2 | 702 / 3,689 / 729 |
| Settled loads 0 / 1 / 2 | 484 / 4,125 / 511 |

All **15,360 directed endpoint records** satisfy reciprocal peer, slot, word and rank checks. The 436 strict endpoints match their birth mounts and the 18/24 reciprocal strict words. The load census obeys the existing strict-service conservation rule. The independently retained Level 4 census used by `tools/verify-settlement.mjs` agrees.

The first birth is owner 0, slot 2, paired with owner 256, slot 0, at service rank 22. Owner 0 supplies the vacancy-to-double orientation. Each execution retains its actual source mount, orientation and declared incoming link value; apparatus reuse does not substitute one birth's identity for another.

## Full endpoint audit

The predeclared [protocol](protocol.json) visits every birth at both endpoints, cycles incoming flux through −3, 0 and +3, varies the named pulse count and simulation seed, and checks both positive and negative declared coupling. Each audit cohort uses 16 simulated draws and 64 symmetric response steps. These are programmed controls at fresh private preparations on named source births.

The [compressed JSON-lines receipt](cohorts.jsonl.gz) retains **all 436 complete executions**:

- **11,772 adaptive leaves**, including zero-weight refusals and all three records in each leaf;
- **6,976 simulated shot journals**, each containing its three read records;
- **83,712 controller pulses**, including every before/after expectation and work entry;
- the source mount, exact certificates, single reads, clock, coupled/free response, inverse and premature-record controls for every cohort.

The uncompressed complete receipts occupy **21,606,051 bytes**, with SHA-256 `cb052183e18a272868e1eeb10cdca7f3356b76ba0dcd07b637eda79ffbdd6ecd`. Six certified apparatuses serve this audit; all 436 cohorts execute freshly. [Acceptance](validation.json)

The separate timing workload uses 256 draws and 512 response steps at every birth's endpoint zero. It needs two apparatuses, one per orientation. All ten measured batch outputs share SHA-256 `2defaa071a81b8757542c2bb281877d779a9690efcfafdcc315ef349ab5cabc5`. Full timing rounds and source hashes are retained in the benchmark.

## Reference and boundary stress

The [stress receipt](reference-stress.json.gz) records 24 complex preparations over reference dimensions **1, 2, 8, 32, 64 and 256**, with both a rank-one correlated state and a full-rank mixture, on forced JS and WASM backends. Public preparations have trace one. Nonunit branch weight is tested after an actual retained read: the 3/8 branch continues coherently and survives a refused booking without normalization; the complementary launch outcome remains in the receipt.

An independent oracle forms every predicted density from transformed vector amplitudes plus the white-noise term $KK^\dagger\otimes I/d$. It does not reuse the runtime's density-block multiplication. It checks the complete complex matrices, including off-diagonal reference correlations.

| Stress gate | Result |
|---|---:|
| Full-density oracle comparisons | 1,248 |
| Complete adaptive leaves through reference dimension 64 | 1,080 |
| Explicit single-read refusal branches | 48 |
| Maximum full-density discrepancy | $1.39\times10^{-16}$ |
| Maximum untouched-reference marginal discrepancy | $1.11\times10^{-16}$ |
| Maximum inverse and JS/WASM discrepancy | $5.56\times10^{-17}$ |
| Maximum coherent segment | 65,536 commands, accepted on both backends |
| Long-segment inverse residual | $2.28\times10^{-13}$ |
| Maximum complete protocol | 6,561 branches, all eight-read journals retained |

The suite exercises nonzero middle-booking refusals, unchanged prior records, caller-buffer mutation, the reference-size limit and the branch-budget refusal. At reference dimension 256, the collective negative-matrix control is rejected while the tiny positive coherent block is accepted. A 65,537th coherent command and a ninth complete ternary read exceed their respective budgets and are refused. No outcome is removed to fit a limit.

Every stress branch's outcome, weight and journal is retained. Large density matrices are checked entry by entry, bound by SHA-256 and procedurally reproducible from [stress.mjs](stress.mjs); the receipt does not duplicate every large matrix as JSON. This distinction keeps the artifact small without weakening the executed comparison.

## New headless interface

The additive [session module](../../docs/LSS/work-bay-session.js) exposes:

```javascript
import {createWorkBaySession} from './docs/LSS/work-bay-session.js';

const session = createWorkBaySession({kernel, level: 4, backend: 'auto'});
const {receipt, execution} = session.execute({
  birth: 0, end: 0, incomingFlux: 0, seed: 1,
  shots: 256, pulses: 43, exposure: 4, coupling: 1, steps: 512,
});
```

`receipt` preserves `ldc.work-bay.v2`; `execution` reports the session ordinal and apparatus reuse. `session.source` contains the complete immutable birth list. `session.statistics` reports successful executions, refusals, compilations and cache hits. An admission refusal prepares no numerical cohort and retains its ordinary refusal receipt. Invalid calls publish no receipt and do not increment the successful-execution count.

The private apparatus cache is keyed by source orientation and exact declared flux, has eight entries by default, and permits a limit of 1–32. Its least-recently-used eviction is tested. Exact matrices and the immutable instrument stay private. Source records and complete returned receipts are immutable. State densities, measurement journals, simulated draws and response trajectories are created afresh; finished numerical receipts are not cached.

The wrapper calls the existing source compiler and runtime primitives. It does not replace any physical operator. Its compatibility assembly is checked against entire standalone receipts, so a future schema/behavior change must update the wrapper deliberately rather than silently dropping new fields.

Run an example batch and the focused acceptance:

```sh
node tools/work-bay-batch.mjs --input examples/level4-work-bay-batch.json
node tools/work-bay-batch.mjs --help
node tools/verify-work-bay-session.mjs
```

The CLI retains all requested complete receipts, binds its input and module bytes, and includes the full source birth list. It streams one cohort at a time with stdout backpressure, so its retained working memory does not grow with the number of finished cohorts. It accepts up to 4,096 requests; large batches can still produce large output because records are preserved. The focused verifier checks 18 complete receipt comparisons across JS, WASM and hybrid execution, eviction, immutability, altered inputs and refusals.

## Performance decision and player scope

The warmed component profile measured source reconstruction/birth lookup at **10.80 ms**, exact certification at **4.34 ms**, a 512-step recorded response at **5.01 ms**, and JSON export at **1.43 ms**. These are separate measurements, not additive slices of one run. The original complete run repeats the source lookup and certificates; reuse addresses those repeated costs directly.

The existing Rust/WASM code already handles large references and long coherent segments. This study found no reason to replace its kernel or alter the compiler optimization level. It also supplies no browser rendering measurements. The current player attaches to the archived **Level 2** camera; this study does not relabel that camera as Level 4 or change player behavior. A future Level 4 player needs its own correctly attributed camera and mount contract.

## Reproduction and retained evidence

```sh
node science/level4_instrument/study.mjs --verify
```

This repeats the full source audit, all 436 endpoint equivalences, the independent reference stress and focused acceptance against the retained records. It does not replace receipts or rerun timing experiments. Within each process, every standalone/session receipt comparison is byte-exact. Across JavaScript runtime versions, the retained replay allows the declared $2\times10^{-10}$ absolute allowance only on an explicit list of calculated numerical readouts. Source custody, declared controls, counts, outcomes, exact rational tables and journal structure remain exact. The full retained replay also passed under Node 22.20.0; the measurements were generated under Node 24.22.3.

To deliberately generate a new host measurement rather than verify this one:

```sh
node science/level4_instrument/study.mjs --write
python3 science/level4_instrument/plot_performance.py
```

The generator writes only this Level 4 evidence directory. The plot reads the retained measurements. [MANIFEST.json](MANIFEST.json) binds the artifact sizes and hashes, including the additive source files. [Replay verification](replay-verification.json) records a successful read-only replay. Existing frozen evidence remains untouched.

This work establishes source-wide software compatibility, complete-record retention and a measured implementation improvement. It supplies no independent physical clock, autonomous continuation, stress measurement or gravity premise. Those remain separate source/receiver experiments in the OPH program.
