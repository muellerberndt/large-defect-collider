# Row 1: the missing charge test on the unified instrument

8 December 2026. **Row 1 remains Partial on Reciprocal Seam.** This work supplies and independently verifies a smaller experiment for the missing absolute-charge comparison. It does not establish the compact/topological origin of the charge unit, so it does not request an OpenWave award.

The [upstream M10 row](https://github.com/openwave-labs/openwave/blob/a592cc61258c1f786aa7d8ceec5b17746bc5de3f/MODELS.md#oph-m10) remains **not yet tested (🚧)** on its own pinned-candidate record. That official status is separate from the local Reciprocal Seam assessment. This package is research in the Collider and changes neither.

## What is now available

The same LDC source echo that implements the pair readers can temporarily compare different local loads. It needs only the strict birth column: one blank word and four written words. A local electric phase inserted during that echo would distinguish a half-unit charge offset from zero with certainty. The source-to-code identity is exact, and two independent checks reconstruct it.

For the observer who prepared a definite link-read bit, the conditional prediction is

\[
P(\text{same bit after echo, electric phase, echo})=\cos^2(\pi t),
\]

where \(t\) is the alternative charge per unit of load in \(Q_t=Q_0+tN\).

| Alternative | Same bit | Changed bit |
|---|---:|---:|
| Registered assignment, \(t=0\) | 1 | 0 |
| Half-offset control, \(t=1/2\) | 0 | 1 |
| Integer-offset alias, \(t=1\) | 1 | 0 |
| Phase information published before the pulse | 1/2 | 1/2 |

The zero/half alternatives have total-variation distance **1**. Publishing the phase result before the pulse makes that distance **0**. The positive control therefore needs retained coherence. Both launch bits and every subsequent outcome must remain identifiable; pooling opposite launches hides the difference.

**The electric pulse in this comparison is supplied.** The exact source echo establishes how to expose the offset to a detector. A gate programmed with a hypothesized electric charge does not establish that the source produces that charge response. The remaining task is the same-source electric phase/current/topology correspondence, with its independently fixed reference and unit. Integer offsets and colour normalization also need the independent constraints stated below.

[Full proof and scope](proof.md) · [Design and ancestry](DESIGN.md) · [Retained summary](result.json) · [Complete numerical records](records.json.gz)

## Why the new instrument helps, and what it cannot do by itself

On the released pair, each endpoint has one load. Adding \(tN\) to a local electric generator there adds only a multiple of the identity. It changes an unobservable common phase. This remains true with an arbitrary correlated reference, adaptive settings, complete measurement outcomes and explicit refusals. The proof is an equality of complete conditional maps, not merely a statement about averaged readings.

The echo supplies a way around that restriction. It sends the singlet component back to its double/vacancy source while its orthogonal component remains in the written one-load-per-end sector. Both have total load two, but an endpoint can now coherently compare local loads zero and one, or two and one. The exact identity is

\[
J_b N_a J_b V=V[I+(n_{\rm in}-1)E],\qquad
J_b(-1)^{N_a}J_bV=-VX.
\]

The equality includes zero leakage outside the pair code. The operative echo is the five-word reflection
\(J_b=I-(b-\beta)(b-\beta)^*\), constructed from the actual strict input and its written image. The full joined-write echo is a separate checked implementation with the same code action. No additional flavour, colour, spatial or many-body register is introduced for this detector.

This result narrows the required apparatus: an independently established local electric phase during an already compiled echo suffices for the half-offset comparison. It does not require every extra preparation that a separate two-site path interferometer would need.

## Source audit: what selects the numerical charge assignment?

The audit covers **all 153 native repair/exchange/withhold terms in 147 input/operation columns**, and **all 102 joined-write terms in 49 columns**. Their additive charge-conservation constraints have rank one:

\[
q_{\rm vacancy}+q_{\rm double}=q_{\rm upper}+q_{\rm lower}.
\]

After imposing vacancy zero, equal colour charges, and a unit weak charge gap, the complete family is

\[
q(c,t)=(0,c,c,c,t,t-1,2t-1).
\]

Material conservation therefore leaves **two parameters**. The narrower family \(Q_0+tN\) already assumes the additional colour-to-upper contrast \(c-t=1/3\). The strict-pair echo has no colour coordinate and cannot determine that second parameter.

A four-setting current experiment reads withholding, upper exit, lower exit and colour exit. It separates meter gain, difference-record offset and both charge parameters. The shipped source returns **0, 0, 3, −1** in its current thirds, giving \(t=0,c=1/3\). Those values predict **149 held native terms exactly**. All **36** synthetic gain/intercept/charge-assignment controls are recovered correctly.

That is useful operational identification of the implemented electric law. Its source still defines `CHARGE_THIRDS` and obtains each field increment from the difference of two table entries. This regression does not derive the table from material repair or topology. [Independent classification, inference formulas and finite-error bound](classification.md) · [Exact receipt](charge_audit.json) · [Raw source terms](source_terms.json)

Two alternatives prevent an accidental circular inference. Without the independent weak-gap comparison, pure hypercharge assigns −1 to the source double and −1/2 to each released weak stock while preserving every material coefficient. After fixing the weak gap, a load-offset alternative still permits half-unit currents. These are comparison laws with changed electric dressings. They are not claims that the registered electric implementation has produced a half electron.

## A tempting topological argument fails on this apparatus

The pair's flux and phase queries generate the full two-by-two matrix algebra. Its exchange maps the two local outcome projectors into each other:

\[
SPS^*=I-P.
\]

They therefore have the same rank and the same unrestricted \(K_0\) class, although their local charge records are neutral and charged. That topological class cannot identify local electric charge. Also, multiplying a sharp charge observable by any positive constant leaves its spectral projector unchanged, so projector topology alone cannot fix the elementary magnitude.

This excludes the particular shortcut through the unrestricted pair matrix algebra. It does not exclude an invariant that retains the local boundary, a compact gauge character, or another native topological selection mechanism. [Exact argument](proof.md#4-why-the-pairs-matrix-algebra-topology-does-not-supply-electric-charge)

## What was executed and independently checked

The numerical study uses fresh commissioned preparations mounted on strict birth 0 of the complete Level 2 sphere. Its two ends are owner **1 at gateway slot 2** and owner **66 at gateway slot 0**, with source service rank **12**. Every phase pulse identifies its selected endpoint. The source rank is an order label, not elapsed time. The studies execute probabilities of complete observer journals; they do not report seeded draws as additional physical evidence.

| Check | Retained result |
|---|---:|
| Exact echo checks: orientations × incoming fluxes × endpoints | 12 |
| Fixed-load comparisons with reference dimensions 1, 2 and 4 | 72 panels; 1,944 branches |
| Echo-phase comparisons and dephasing controls | 168 panels; 2,016 branches |
| Changed-charge-gap sensitivity controls | 2 controls; 108 branches |
| Largest complete-record discrepancy for a scalar offset | \(2.23\times10^{-16}\) or less |
| Largest echo probability discrepancy | \(1.12\times10^{-16}\) or less |
| Half-offset versus zero total variation | 1 |
| Same comparison after phase publication | 0 |
| Changed relative charge gap total variation | 1 |

The complete numerical receipt retains **4,068 branches**, including all zero-weight and nonzero refusals. The comparison tolerance is the existing runtime's \(2\times10^{-10}\) absolute software contract. Outcomes, sequence numbers, declared settings, source hashes and integer counts are exact; a numerical allowance applies only to the named probability/density fields. These tolerances are not statistical confidence intervals.

An independent JavaScript check uses the **full 28-dimensional exact matrices and compiled pointer/read/reset operation**, without the compressed numerical runtime. It retains 48 coherent experiments with 96 terminal branches, 192 dephased terminal branches and 12 triplet nulls. It checks both launch bits. A second independent route reconstructs the write, echo and encoding in SymPy from exported source columns and checks all three coefficients of the polynomial in \(z\) in \(J_bz^{N_a}J_bV\). This verifies every phase algebraically, beyond the numerical menu. Neither exact route introduces a new Lean proof.

Independent review caught a phase-insensitive ordering in the initial numerical design: reading flux first erased the phase that the test needed. The retained protocol reads phase first, and a changed-gap control gives total variation one. Review also required exact comparison of discrete journal fields and explicit pulse-owner attribution. These corrections are included in the retained results.

## What completes row 1 from here

The [official row](https://github.com/openwave-labs/openwave/blob/a592cc61258c1f786aa7d8ceec5b17746bc5de3f/MODELS.md#simplest-test-per-criterion) asks for integer topological charge and excludes splitting a unit into two halves. The [prior review](https://github.com/openwave-labs/openwave/blob/a592cc61258c1f786aa7d8ceec5b17746bc5de3f/openwave/xperiments/m10_oph/research/findings/m10_2_maintainer_review.md) rejects supplied integer bookkeeping and an equivalent topological relabelling as a derivation of quantization.

A sufficient remaining bridge is a source-selected compact phase action whose character weight equals the same independently calibrated closed-cut charge on every admitted isolated daughter sector. A full physical period then gives \(e^{2\pi iq/e}=1\), hence integer \(q/e\); the existing conservation and observer-cut theorems can then exclude two half-charge daughters.

The remaining work is thus specific:

1. Establish the actual local electric phase during the strict-column echo and its independent relation to the cut/current reference.
2. Fix the absolute assignment and colour normalization through independent source constraints or corresponding calibrated comparisons; retain integer aliases where the tested phase menu cannot separate them.
3. Establish that the resulting compact character or equivalent localized invariant controls all daughter sectors covered by the row, rather than only this preselected strict pair.

The finite construction in this package resolves the detector's passage through different local loads. It does not resolve these physical/topological premises. The existing [whole-charge and no-split results](https://github.com/FloatingPragma/observer-patch-holography/blob/9092e32f1e463289b8ce44b20247c350cd81275d/model/candidate_laws/reciprocal_seam/openwave/row_01/topology_closeout/README.md) retain their calibrated domains. No grade, particle rank, archived receipt or upstream pin is changed.

## Reproduce

From the LDC root, with Node 22+ and Python/SymPy:

```sh
node tools/verify-row1-charge.mjs
python3 science/row1_charge_attachment/charge_audit.py --verify
```

The first command checks the numerical complete records, exact full-bay pointer implementation and artifact manifest. The second independently reconstructs the source algebra. `--verify` does not replace receipts. Explicit `--write` modes are available on the three producer scripts if a new result is intended.

Public inputs are pinned to LDC **`99e95f015a4f9751683e4ab60bfeb6d01fac87b4`**, OPH **`9092e32f1e463289b8ce44b20247c350cd81275d`**, and OpenWave **`a592cc61258c1f786aa7d8ceec5b17746bc5de3f`**. The implemented electric-law provenance is **`161baf823dbdb809627b254cf5c2020964460dc2`**. File digests bind the exact executed sources separately from those repository heads. [Manifest](MANIFEST.json) · [Independent review](REVIEW.md)
