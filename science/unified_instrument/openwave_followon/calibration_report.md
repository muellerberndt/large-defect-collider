# One calibration, held-out predictions on the unified instrument

The existing unified instrument can identify a **signed, programmed relative coupling** at finite report precision and use it to predict new field, orientation and clock settings. All **54 held-out readings** are enclosed by intervals fixed before their calculation. The signed phase reader rejects the wrong coupling sign in all **12 nonzero-gain comparisons**. Removing the coupling fails all **36 nonzero-gain readings**. Flux return alone cannot distinguish the sign, and a common energy offset remains invisible.

These are executable calculations on commissioned controls. They establish an implementation and inference capability. They do not establish an autonomous field-to-matter phase term, a physical energy scale, a rest energy or an OpenWave row closure. The recorded precision is a software rounding contract, not a measured detector accuracy. [Frozen protocol](calibration_protocol.json) · [Training receipt](calibration_training.json) · [Predictions fixed before execution](calibration_predictions.json) · [Complete held-out receipt, losslessly compressed](calibration_holdout.json.gz)

![Calibration estimates, interval coverage and the signed phase discriminator](calibration_results.svg)

## What the OPH search already resolves

This follow-on inspected the source-linked Row 02/03 studies, their response premises and the relevant Lean implications at OPH commit `621e1fb8039d70c733aa10775974cbe92b5c1225`. The exact electric law used by the public instrument remains pinned to `161baf823dbdb809627b254cf5c2020964460dc2`. Twenty source files, their findings, byte counts, SHA-256 digests and immutable links are retained in [the source audit](calibration_sources.json). Existing Lean sources were inspected rather than recompiled in this follow-on.

| Existing result | What is already established on its stated domain | Use here |
|---|---|---|
| `ClockComparison.lean`: `calibration_unique`, `affineConsistent_iff_crossMultiplication` | Two shared events determine a positive affine clock comparison; a third tests it without a new fit. A held-out interpretation additionally needs predesignation and custody. | Reuse the existing clock, state the common controller explicitly, and freeze the response predictions before evaluating their targets. No new physical clock comparison is inferred. |
| `NativeMassIdentifiability.lean`: `outcome_phase_invisible`, `history_phase_invisible`, `work_difference_invariant` | A common phase on a conserved-load sector changes neither the complete outcome law nor fixed-load work differences. A two-copy energy anchor does not remove that ambiguity. | Identify a relative coupling, retain the energy-origin ambiguity, and execute a common-phase control with the same gates. |
| `AffinePhase.lean`: `run_move`, `run_translate`, `reading_eq` | Under field-independent matter amplitudes and a common affine field phase, translated incident fields leave the stated matter readings unchanged. | Do not claim that a field label itself establishes a force or a matter phase. |
| `FieldMatterResponse.lean`: `reduced_under_common_schedule` | The complete reduced material/reference matrix is invariant under a common background translation on the specified phase-trivial coherent lift and common affine schedule. | Keep the supplied, field-dependent phase in the present experiment visible as an added control. |
| Row 03 `FIELD_FEEDBACK.md` | Signed supplied-action phase slopes and a held electric-energy contribution already have executable positive controls; freely evolving histories can leave distinct field records. | Reuse the idea on the public unified instrument and add a bounded-precision calibration followed by disjoint predictions. Do not describe signed response itself as newly discovered. |
| `GibbsReferenceEnergyIdentification.lean`: `slope_unique`, `slope_eq_beta` | The modular/energy slope is unique on the assumed Gibbs reference with distinguishable energy expectations. | Recognize that an independently selected reference or energy meter is still needed to price a phase gap physically. A second phase fit does not supply that reference. |
| `RateBridgeObstruction.lean`: `acceptedStep_changes_obs`, `firstLock_obs_determined` | The declared OPH observable determines the first-lock count for the declared scheduler. The abstract stuttering no-go in `RateNonidentifiability.lean` does not transfer to this repair layer. | Credit the positive accepted-count result. The remaining question is the physical duration of a count, as distinguished in `PhysicalCalibrationImport.lean`. |

The source studies already separate native selection, supplied apparatus, relative phase and absolute energy. The additional work needed here is an executable reuse of those distinctions: rounded input records, a fitted interval, predictions with no access to their target responses, a signed discriminator and retained controller accounting. [Row 02 chain][row02] · [Row 03 chain][row03] · [Clock comparison][clockcomparison] · [Common field/reference law][fieldmatter] · [Affine phase theorem][affinephase] · [Mass identifiability][mass]

## Observers, preparation and clock custody

The mount is strict birth 0 of the complete Level 2 sphere. Its endpoints are observers **1 and 66**, with the exact gateway slots and service rank preserved in every setup receipt. The forward orientation reads from observer 1; the reverse orientation reads from observer 66. Every cohort is a fresh commissioned preparation of the certified pair, electric-link and private-collar code. The source-derived projector and collar-reset certificate are retained. These are not continuations of archived detector shots.

Calibration prepares the phase eigenstate of the compiled projector \(Q\). Held-out response prepares the first flux eigenstate. The incoming seam labels are explicitly prepared settings in thirds of the charge unit. The experiment does not establish their production by a remote autonomous source, or a globally balanced field preparation on the complete sphere. The exact local source columns establish what the instrument does on those labels.

All exposures are obtained through the public `sharedClock` and `decodeClock` functions. The four clock probabilities are rounded to the same grid as the response reports, then decoded on the existing horizon of 0–100 booked pulses. The response functions receive the decoded count times the declared \(\pi/6\) pulse exposure. The held-out setting at 13 pulses exercises the existing slow hand beyond the pair clock's 12-pulse alias. Pair-clock hit, complement and refusal branches are retained. The slow-hand receipt keeps its complete coarse click/complement/refusal probability partition; the helper supplies no acquired detector journal, so that field remains `null`.

The hand and response share a supplied exposure controller and phase reference. Their common units are part of the apparatus contract. This does not independently calibrate seconds, identify a commit count with elapsed time, or establish that the chosen coherent interpolation is unique. The separate [continuation proof](continuation_proof.md) examines inequivalent continuous interpolations of the same native discrete exchange. The coupling estimates here are conditional on the continuation selected by the public phase API. [Physical calibration import][physical] · [Existing signed feedback study][feedback]

## One fit, then a separate prediction stage

The protocol declares three software controls, \(g=-4/5,0,+4/5\). They are not blinded physical constants. Their declared values are used only by the producer of the calculated records. The inference function receives neither those values nor any exact hidden probabilities or held-out matter response.

For each control, two calibration cohorts use the forward orientation, incoming flux label 0 and **four decoded pulses**. One cohort reads the cosine quadrature; the other appends the existing \(-\pi/2\) flux analysis phase and reads the sine quadrature. The exact probabilities are retained for auditing, but the fitter sees only their rounded reports and the stated precision. It fits one signed parameter. It does not fit a background, amplitude, clock scale or phase origin.

The `--calibrate` process writes the training receipt and **persists `calibration_predictions.json`**. A separate `--holdout` process verifies that file's bound source hashes and training digest before computing any held-out matter response. It then records the prediction file's SHA-256 and verifies that it is unchanged after the run. The prediction functions accept the fitted interval, source labels and decoded clock inputs. They have no response-runtime or fixture-gain argument. Clock inputs are permitted timing inputs; they are not held-out matter outcomes.

Each gain is tested at the following six designs. None is the calibration design.

| Reading orientation | Incoming label in thirds | Decoded pulses | Source difference \(\delta=(F^2-F_{\rm moved}^2)/18\) |
|---|---:|---:|---:|
| Forward | 3 | 3 | \(-3/2\) |
| Forward | −3 | 5 | \(+1/2\) |
| Forward | 1 | 7 | \(-5/6\) |
| Reverse | 3 | 9 | \(+1/2\) |
| Reverse | −3 | 2 | \(-3/2\) |
| Reverse | 0 | 13 | \(-1/2\) |

The code derives each difference from the exact source labels with integer arithmetic before converting it to a floating-point phase coefficient. It uses the same `controlledResponse` routine to retain every controller pulse, and executes that routine's phase tape with `phaseSequence` before the final reads. No second dynamical simulator or field-response law is introduced.

## Analytic identification and prediction

### The measured quadratures identify a signed relative gain

On the certified code the exact compiler yields

\[
F=\frac{I+Z}{2},\qquad Q=\frac{I-X}{2}.
\]

The runtime checks these compressed matrices against the source-derived projectors; the experiment does not substitute a hand-written projector for its actual read. Starting from \(Q\), the existing phase command \(e^{-ig\delta tF}\) gives

\[
p_c=\frac{1+\cos(g\delta t)}2,\qquad
p_s=\frac{1+\sin(g\delta t)}2.
\]

The second expression uses the supplied \(-\pi/2\) analysis phase. If \(\delta t\ne0\), both quadratures determine \(g\delta t\) modulo \(2\pi\). The prior domain \(-1.5\le g\le1.5\), calibration \(\delta=-1/2\) and four-pulse \(t=2\pi/3\) give \(|g\delta t|\le\pi/2\). Thus the principal branch determines one signed gain on this domain. One cosine probability alone leaves \(g\) and \(-g\) tied. This is a conditional identifiability statement for the declared phase family, not an argument that the native repair selects that family.

Every probability report is rounded to a grid of width

\[
q=1/4096,\qquad \varepsilon=q/2+2\times10^{-10}.
\]

The extra term is the public runtime's declared numerical tolerance; it is not a new formal floating-point error proof. Write \(\widehat z=(2\widehat p_c-1)+i(2\widehat p_s-1)\). If each probability error is at most \(\varepsilon\), the true unit phasor lies within radius \(r=2\sqrt2\varepsilon\) of \(\widehat z\). For \(r<|\widehat z|\), the angle lies in

\[
\arg\widehat z\;\pm\;
\arcsin\!\frac{r}{|\widehat z|}.
\]

This is the angle subtended by that disk from the origin. Dividing its endpoints by the signed \(\delta t\), ordering them and intersecting with the declared domain gives the retained gain interval. The fitter refuses an unresolved phasor or an aliasing domain. The bounds are deterministic enclosures conditional on the stated report and arithmetic allowances, not statistical confidence intervals.

### The fitted gain predicts three noncommuting response records

The controlled Hamiltonian already used by the public instrument is

\[
H=Q+g\operatorname{diag}(F^2,F_{\rm moved}^2)/18.
\]

Subtracting its common scalar leaves

\[
H_0=\frac{-X+\lambda Z}{2},\qquad
\lambda=g\delta,\qquad \omega=\sqrt{1+\lambda^2}.
\]

From the flux preparation \(|0\rangle\), Pauli multiplication or Rodrigues rotation gives

\[
\begin{aligned}
p_F&=1-\frac{1-\cos(\omega t)}{2\omega^2},\\
p_Q&=\frac12+\frac{\lambda[1-\cos(\omega t)]}{2\omega^2},\\
p_{Q,y}&=\frac12-\frac{\sin(\omega t)}{2\omega}.
\end{aligned}
\]

The last record appends the same \(-\pi/2\) flux analysis phase before the phase read. The independent closed-form predictor contains these formulas; the target records are generated by the source-derived runtime gates. The first and third formulas are even in \(g\); the middle formula obeys \(p_Q(-g)=1-p_Q(g)\). This states precisely which final record can distinguish the sign.

Let \(\widehat g\) be the fitted value and \(r_g\) the largest distance to its interval endpoints. After removing the scalar energy, the generator perturbation has norm \(|\delta|r_g/2\). Duhamel's identity bounds the unitary change by \(|t\delta|r_g/2\), which also bounds each outcome probability change, including a retained spectator reference. This supplies the parameter contribution to every prediction interval.

The target tape uses \(N=512\) symmetric steps. With \(M=(1+|g\delta|)/2\), the exact and split single-step operators agree through second order. Bounding the two Taylor remainders by their norm exponential gives a single-step error at most \((M|t|/N)^3e^{M|t|/N}/3\). Telescoping unitary products over \(N\) steps bounds the total operator error by

\[
B_U=\frac{(M|t|)^3e^{M|t|/N}}{3N^2}.
\]

The implementation uses the maximum \(|g|\) in the fitted interval and the conservative probability allowance \(2B_U\), capped at 1. Its final record interval adds the parameter allowance, compiler allowance and report precision. These bounds were computed before the target response. The present finite numerical replay checks their application; it does not claim an interval-arithmetic certification of every floating-point operation.

## Retained outcomes

| Programmed control | Gain inferred from rounded records | Enclosing gain interval |
|---|---:|---|
| −0.8 | −0.8001438017 | [−0.8004735441, −0.7998140593] |
| 0 | 0 | [−0.0003297063, +0.0003297063] |
| +0.8 | +0.8001438017 | [+0.7998140593, +0.8004735441] |

The calibration errors are nonzero for both nonzero controls and are enclosed by the predeclared precision argument. Across the three gains and six disjoint designs, every flux, phase and phase-with-analysis report is enclosed: **54 of 54**. The opposite-sign model is rejected by **12 of 12 signed phase readouts** for the nonzero controls. It remains tied on their flux returns, as the exact symmetry requires. The zero-coupling model is rejected by all **36 nonzero-gain readouts**, while all **18 zero-control readouts** remain compatible.

Each of the 18 response tapes retains **1,536 controller pulses**, for **27,648 total**. Their energies are evaluated with the same traceless convention as `controlledResponse`; the common scalar offset is retained separately. All main and common-offset readouts retain hit, complement and refusal outcomes, including the zero-weight refusals: **324 complete outcome branches**, in addition to the 18 calibration branches and the clock inputs. No accepted subset is renormalized. Full branch density arrays, journals and all per-pulse work entries remain in the held-out receipt.

For the common-offset control, the same instrument executes

\[
e^{-icF}S e^{-icF}S=e^{-icI},\qquad SFS=I-F.
\]

The command order in the executable gives the equivalent scalar product. Every probability is unchanged; the retained maximum difference is **0** on this run. This is a computational witness of the existing conserved-sector theorem. No amount of the present calibration determines an additive energy per conserved load. The command word is an algebraic dictionary control, not an independently powered energy standard. [Native mass theorem][mass]

## What remains for physical OpenWave claims

The relative gain can now be fitted, bounded and tested using one public API, one source-derived instrument and its existing clock. A future source experiment can provide calibration records to the same inference function and reserve the present held-out designs before acquiring its own outcomes. The current records have three specific limits:

1. **The phase response is programmed.** Native charge-to-field bookkeeping and its Gauss gain do not determine the converse field-to-matter phase coefficient. A source-selected coherent phase term, with its field records coherently accounted for, must supply that premise. The translated-field nulls remain valid under their own assumptions. [Seam-field premise][seampremise] · [Gain audit][gain]
2. **The reference and interpolation are supplied.** The comparison uses the phase API's continuation and a common exposure reference. A discrete exchange does not identify all intermediate phase histories. The continuation companion gives the separating controls on this same instrument.
3. **Relative phase is not absolute rest energy.** An independently priced energy reference on the same tagged excitation, an appropriate motional or vacuum comparison, and the physical time dictionary still carry the Row 02/03 claims. Existing Gibbs and work-reference theorems explain what such measurements would imply once their hypotheses are measured. [Row 02][row02] · [Row 03][row03] · [Gibbs identification][gibbs] · [Finite work reference][work]

No criterion standings or physical law are changed by this follow-on. Its implemented contribution is the reusable calibration, interval prediction and custody path, with concrete controls that fail when the sign or coupling is wrong.

## Reproduction and verification

From the LDC repository root:

```sh
node science/unified_instrument/openwave_followon/calibration_experiment.mjs --calibrate
node science/unified_instrument/openwave_followon/calibration_experiment.mjs --holdout
node science/unified_instrument/openwave_followon/calibration_experiment.mjs --verify
python science/unified_instrument/openwave_followon/calibration_plot.py
```

The first command replaces the training and frozen prediction artifacts for the exact checked-out inputs. The second executes the declared target designs and preserves the frozen prediction digest. The third is read-only: it reconstructs both banks, compares the full retained JSON values, checks source custody, verifies sign symmetries and exercises unresolved/aliased-fit refusals. The plotting script reads only retained artifacts.

The separate [verification receipt](calibration_verification.json) contains the actual successful verification stdout and an artifact manifest. The held-out receipt uses deterministic gzip compression; the verification binds both the compressed bytes and the complete logical JSON. No controller pulse, outcome or journal is discarded. Source, runtime, module, protocol, experiment, training and prediction hashes make the scope reviewable. Exact source compilation, finite response prediction and physical calibration remain separately identified.

Replay comparisons use an absolute allowance of `1e-12` for finite computed
readouts on an explicit numerical-path allowlist, because JavaScript engine
versions can differ in the last bit of transcendental calculations. Source
hashes, declared controls, outcome labels, counts, object shape, array lengths
and record order remain exact. This
replay allowance does not change any frozen prediction interval, declared
report precision or analytic error bound. Controls require the comparator
to reject changed probabilities, counts, hashes, missing refusals and
nonfinite numbers. The portable-verifier revision reran the separate
calibration and holdout processes and retained all original scientific
results; the preceding byte-bound checkpoint remains in Git history.

[row02]: https://github.com/FloatingPragma/observer-patch-holography/blob/621e1fb8039d70c733aa10775974cbe92b5c1225/model/candidate_laws/reciprocal_seam/openwave/solutions/row_02.md
[row03]: https://github.com/FloatingPragma/observer-patch-holography/blob/621e1fb8039d70c733aa10775974cbe92b5c1225/model/candidate_laws/reciprocal_seam/openwave/solutions/row_03.md
[clockcomparison]: https://github.com/FloatingPragma/observer-patch-holography/blob/621e1fb8039d70c733aa10775974cbe92b5c1225/Lean/Time/ClockComparison.lean
[physical]: https://github.com/FloatingPragma/observer-patch-holography/blob/621e1fb8039d70c733aa10775974cbe92b5c1225/Lean/Thermodynamics/PhysicalCalibrationImport.lean
[fieldmatter]: https://github.com/FloatingPragma/observer-patch-holography/blob/621e1fb8039d70c733aa10775974cbe92b5c1225/model/candidate_laws/reciprocal_seam/openwave/field_matter_response/FieldMatterResponse.lean
[affinephase]: https://github.com/FloatingPragma/observer-patch-holography/blob/621e1fb8039d70c733aa10775974cbe92b5c1225/model/candidate_laws/reciprocal_seam/openwave/premises/seam_field_on_matter/AffinePhase.lean
[mass]: https://github.com/FloatingPragma/observer-patch-holography/blob/621e1fb8039d70c733aa10775974cbe92b5c1225/model/candidate_laws/reciprocal_seam/openwave/row_02/native_mass_identifiability/NativeMassIdentifiability.lean
[feedback]: https://github.com/FloatingPragma/observer-patch-holography/blob/621e1fb8039d70c733aa10775974cbe92b5c1225/model/candidate_laws/reciprocal_seam/openwave/row_03/exchange_clock/FIELD_FEEDBACK.md
[seampremise]: https://github.com/FloatingPragma/observer-patch-holography/blob/621e1fb8039d70c733aa10775974cbe92b5c1225/model/candidate_laws/reciprocal_seam/openwave/premises/seam_field_on_matter/README.md
[gain]: https://github.com/FloatingPragma/observer-patch-holography/blob/621e1fb8039d70c733aa10775974cbe92b5c1225/model/candidate_laws/reciprocal_seam/openwave/premises/choice_ledgers/README.md
[gibbs]: https://github.com/FloatingPragma/observer-patch-holography/blob/621e1fb8039d70c733aa10775974cbe92b5c1225/Lean/Thermodynamics/GibbsReferenceEnergyIdentification.lean
[work]: https://github.com/FloatingPragma/observer-patch-holography/blob/621e1fb8039d70c733aa10775974cbe92b5c1225/model/candidate_laws/reciprocal_seam/openwave/row_02/finite_work_reference/README.md
