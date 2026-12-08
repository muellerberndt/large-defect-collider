# Agreement energy and the records of a sector-preserving instrument

Law: the reciprocal seam law, electric pin `161baf823dbdb809627b254cf5c2020964460dc2`.
Engine module `2942b3a5d670dceea255782c1ec41f2b06817da0b794d75f14c83c35918f5916`. Registered seed `2026120113`.
Release `20261203-electric-seams-v1`.

Folder `science/agreement_energy/`. `agreement_energy.mjs` runs the experiment through the public runtime of the
[unified instrument](../unified_instrument/REPORT.md) and writes `results.json` (schema
`ldc.agreement-energy.results.v1`). `reconstruct.py` rebuilds the record with exact algebra, without the runtime,
and writes `reconstruction.json` (schema `ldc.agreement-energy.reconstruction.v1`).

## 1. What the reading owner and the word holder read

**The reading owner** is observer 1. The collider settles a closed screen of 320 native observers, the complete
Level 2 sphere, from the registered seed. A seam joins two neighbouring observers. Strict birth 0 is the seam
between the observers at the native addresses 1 and 66, and its write left a code of two levels on the seam, the
pair code (section 2.1). In one run observer 1 reads this pair two or three times. Each read is one record of
its journal: the setting of the read, `flux` or `phase`, and its outcome, which is a hit (0), the complement (1)
or a refusal. The outcomes of a run in record order form its **outcome word**, for example `1, 0, 1`. The record
count orders the reads. It stands for no elapsed time.

**The word holder** is a declared register of four levels. It holds a **sign word** w = ab: one sign a published
by a collar A and one sign b published by a collar B, in the order 00, 01, 10, 11. In the collider a collar is
the register at a seam that stores the signed load contrast of a write. The experiment declares the two signs
and reads no native collar. The signs **agree** in the words 00 and 11. The record calls the sign word the
word.

**The comparison.** The two holders compare one outcome word with one sign word. The **complete record law** of
a run lists, for every outcome word, its probability, its joint probability with each sign word, the
probabilities that its journal records and the density matrix that it leaves on pair code and sign word, its
density for short.

**The energy.** The sign word has the energy H_χ = H_0 + χ C. C is 1 on the two agreeing words and 0 on the two
others, and χ is a real number, the **agreement energy**. Take two ensembles of sign words: independent signs
p0 = (1/4, 1/4, 1/4, 1/4) and agreeing signs p1 = (3/8, 1/8, 1/8, 3/8). The **ensemble contrast** is the mean
energy of p1 minus the mean energy of p0. The agreement energy adds χ/4 to it. The members H_χ are
counterfactual identification controls and no change of the law. The question is which records tell them apart.

**A run** starts from a specified preparation of the pair and follows a **tape**, a fixed list of operations.
The operations of the instrument are reads, coherent phase commands and one exchange. They act on the pair code
and hold the common part H_0. Between them the tape books **exposures**. An exposure t applies exp(−iχtC) to
the sign word. It is a dimensionless booking and carries no elapsed time and no energy unit.

**Result.** For χ = −1, 0 and +1 the reading owner and the word holder read the same records. The experiment
calculates the complete record law of 90 families of runs, each with one of six ensembles of the sign word, one
of three preparations of the pair and one of five tapes. It keeps every outcome word of every run, 5,346
terminal branches in all, the refusals and the branches of weight zero included. Within every family the three
laws agree in every number: the largest difference over 1,430,514 compared numbers is 0. In the same three
members the ensemble contrast differs by −1/4, 0 and +1/4. The complete records of an instrument whose
operations preserve the recorded sign word therefore fix neither the sign nor the size of the agreement energy.
The exact reconstruction gives the reason and its reach: an exposure multiplies the part of a density between
two sign words by a phase, and this phase is 1 for two words of equal agreement, for every real χ, every
exposure and every phase angle of the tapes. The phase differs from 1 between an agreeing and a disagreeing
word alone. A comparison that is coherent between two such words reads χ: after one exposure t a declared
interferometric reader of the sign word hits with probability (1 + cos χt)/2 and a declared quadrature reader
with probability (1 + sin χt)/2.

One family as an example: agreeing signs p1, the strict preparation and the tree tape (sections 2.4 and 2.5).

| outcome word of the reading owner | probability | with sign word 00 | with 01 | with 10 | with 11 |
|---|---:|---:|---:|---:|---:|
| 0, 0, 0 | 1/2 | 3/16 | 1/16 | 1/16 | 3/16 |
| 1, 0, 0 | 1/8 | 3/64 | 1/64 | 1/64 | 3/64 |
| 1, 0, 1 | 1/8 | 3/64 | 1/64 | 1/64 | 3/64 |
| 1, 1, 0 | 1/8 | 3/64 | 1/64 | 1/64 | 3/64 |
| 1, 1, 1 | 1/8 | 3/64 | 1/64 | 1/64 | 3/64 |

The other 22 outcome words have the weight 0. The table is the same for the three values of χ, bit for bit.

### 1.1 Additional energy contrast

The ensemble contrast of H_χ is D0/8 + χ/4, with D0 = E_0(00) + E_0(11) − E_0(01) − E_0(10) for the energies
E_0 of the common part. D0/8 is the **ordinary contrast** and χ/4 the **additional contrast** of the agreement
energy. The record holds four declared tables of E_0 in exact rationals (section 4.2).

| χ | additional contrast | contrast, table `zero` | `additive` | `interacting` | `additive_and_agreement` | χ from two work readings |
|---:|---:|---:|---:|---:|---:|---:|
| −1 | −1/4 | −1/4 | −1/4 | −155/3696 | −1/9 | −1 |
| 0 | 0 | 0 | 0 | 769/3696 | 5/36 | 0 |
| +1 | +1/4 | +1/4 | +1/4 | 1693/3696 | 7/18 | +1 |

The last column is (W1 + W2 − D0)/2 from the two reversible strokes of section 6. The tables `interacting` and
`additive_and_agreement` hold an ordinary contrast at χ = 0. On `additive_and_agreement` it is 5/36, the
contrast that the table `zero` gives at χ = 5/9. One measured contrast leaves χ open as long as the ordinary
contrast is unknown.

### 1.2 Largest record difference across χ

For a fixed ensemble, preparation and tape the three values of χ are compared in pairs: −1 with 0, 0 with +1
and −1 with +1.

| tape | families | outcome-word probabilities | joint probabilities with a sign word | density numbers | journal numbers | largest difference |
|---|---:|---:|---:|---:|---:|---:|
| tree | 18 | 1,458 | 5,832 | 373,248 | 9,666 | 0 |
| phases | 18 | 1,458 | 5,832 | 373,248 | 11,340 | 0 |
| swap | 18 | 486 | 1,944 | 124,416 | 2,754 | 0 |
| refusal | 18 | 1,458 | 5,832 | 373,248 | 9,450 | 0 |
| adaptive_exposure | 18 | 486 | 1,944 | 124,416 | 1,998 | 0 |
| all tapes | 90 | 5,346 | 21,384 | 1,368,576 | 35,208 | 0 |

A density number is the real or the imaginary part of one entry of a branch density on pair code, sign word and
reference qubit. A journal number is the absolute or the conditional probability of a read record, or a weight
that the harness carried (section 2.7). The largest difference is 0 in each of the three preparations and in
each of the six ensembles (`comparisons.byPreparation`, `comparisons.byEnsemble`). At the exposures 0.37, 1.1
and π the computed cos² + sin² equals 1 exactly in double precision, so the phases cancel without a rounding
residue on the reference machine. Other exposures leave a residue of 1.7e-16 (section 4.6). The replay accepts
1e-12.

### 1.3 Coherent control

The sign word starts in the superposition (00 + 01)/√2 of an agreeing and a disagreeing word. One exposure t is
followed by the three reads of the tree tape. Two declared readers then read the sign word. The interferometric
reader projects onto (00 + 01)/√2 and (00 − 01)/√2, and the quadrature reader onto (00 + i·01)/√2 and
(00 − i·01)/√2. The coherence is the entry of the density of the sign word between 00 and 01.

| exposure t | χ | coherence | shift of the coherence from χ = 0 | interferometric reader | quadrature reader |
|---:|---:|---:|---:|---:|---:|
| 0.37 | −1 | 0.466164 + 0.180808 i | 0.183947 | 0.966164, 0.033836 | 0.319192, 0.680808 |
| 0.37 | 0 | 0.5 | 0 | 1, 0 | 0.5, 0.5 |
| 0.37 | +1 | 0.466164 − 0.180808 i | 0.183947 | 0.966164, 0.033836 | 0.680808, 0.319192 |
| 1.1 | −1 | 0.226798 + 0.445604 i | 0.522687 | 0.726798, 0.273202 | 0.054396, 0.945604 |
| 1.1 | 0 | 0.5 | 0 | 1, 0 | 0.5, 0.5 |
| 1.1 | +1 | 0.226798 − 0.445604 i | 0.522687 | 0.726798, 0.273202 | 0.945604, 0.054396 |
| π | −1 | −0.5 | 1 | 0, 1 | 0.5, 0.5 |
| π | 0 | 0.5 | 0 | 1, 0 | 0.5, 0.5 |
| π | +1 | −0.5 | 1 | 0, 1 | 0.5, 0.5 |

The strict preparation and the preparation with a reference qubit give the same digits. The readings follow
exp(−iχt)/2, (1 ± cos χt)/2 and (1 ± sin χt)/2 within 7.8e-16. The interferometric reader fixes the size of χt
and the quadrature reader its sign. At t = π the quadrature reader reads 0.5 for both signs, because sin χπ is
0 for χ = ±1. The records of the reading owner alone show no χ in this control: its outcome-word probabilities
and the density of pair and reference qubit differ by 0 across χ.

On the five tapes the two readers read the booked exposure T of each branch:

| tape | booked exposure T | interferometric reader, χ = ±1 | quadrature reader, χ = −1 | quadrature reader, χ = +1 |
|---|---:|---:|---:|---:|
| tree, swap, refusal | 4.611593 | 0.449687, 0.550313 | 0.997462, 0.002538 | 0.002538, 0.997462 |
| phases | 6.081593 | 0.989874, 0.010126 | 0.600115, 0.399885 | 0.399885, 0.600115 |
| adaptive_exposure | 0.37 after a first outcome 0, 1.1 after a first outcome 1 | 0.846481, 0.153519 | 0.186794, 0.813206 | 0.813206, 0.186794 |

At χ = 0 every tape reads 1, 0 and 0.5, 0.5. Two words of equal agreement in superposition, (00 + 11)/√2 and
(01 + 10)/√2, show no χ on any tape: the complete density of every terminal branch differs by 0 across χ over
76,032 numbers, and the coherence between the two words stays 0.5.

## 2. Construction

### 2.1 The mount, the pair code and the instrument

A complete sphere is a closed screen of native observers that the collider settles from the registered seed.
The Level 2 sphere has 320 observers. Each observer has three gateway slots. A seam joins one slot of each of
two observers and carries an electric link. A **strict birth** is a settled seam at which a double faced a
vacancy: one end held two loads and the other end none, and the write left one load at each end. The Level 2
sphere has 20 strict births.

Strict birth 0 joins gateway slot 2 of observer 1 and gateway slot 0 of observer 66 at service rank 12, its
place in the dependency order of the settlement. Observer 1 held the double and reads the orientation
`double_to_vacancy`. The archived endpoint records of the release name the same seam with the service words 18
and 24. Every run starts from a fresh specified preparation at this birth. No archived state is copied.

The **pair code** of the birth has two levels. In level 0 the link of the seam holds its prepared value, which
is 0 thirds of the charge unit in this study. In level 1 one charge unit has crossed the seam.

The [instrument](../../docs/LSS/work-bay-runtime.js) (`UnifiedInstrument`, version `ldc.unified-instrument.v2`)
compiles its operators from the shipped kernel and certifies them exactly before a run. Its menu on the pair
code:

| operation | operator on (level 0, level 1) | meaning |
|---|---|---|
| read on the setting `flux` | projector P = diag(1, 0) | a hit says that the link holds its prepared value |
| read on the setting `phase` | projector E = ½ [[1, −1], [−1, 1]] | a hit says that the pair is in (level 0 − level 1)/√2, the state that the strict write leaves |
| phase command | exp(−iθq) with q = P or E | a coherent turn by the angle θ |
| exchange | X = I − 2E | the booked exchange of the two levels |

A read has three outcomes. For an admitted read, outcome 0 keeps qρq, outcome 1 keeps (1 − q)ρ(1 − q) and the
refusal keeps nothing. A read that is withheld keeps ρ in the refusal together with the reason, and its two
other outcomes keep nothing. The instrument returns all three branches of every read with their weights and
appends one record to the journal of each branch. It normalizes no branch.

The instrument accepts a finite reference system next to the pair code and acts as the identity on it. The
experiment passes the sign word, and in one preparation a reference qubit, as this reference. No operation of
the instrument reaches the sign word. Both orientations of the birth compile the same two projectors and the
same exchange, so the mount names the owner of the records and enters no number.

### 2.2 The sign word and the energy family

c(w) is 1 for the words 00 and 11 and 0 for 01 and 10. C is the projector with these eigenvalues.

| ensemble | weights of 00, 01, 10, 11 |
|---|---|
| `p0`, independent signs | 1/4, 1/4, 1/4, 1/4 |
| `p1`, agreeing signs | 3/8, 1/8, 1/8, 3/8 |
| `w00`, `w01`, `w10`, `w11` | one sharp word with the weight 1 |

H_χ = H_0 + χ C with χ = −1, 0 and +1. H_0 is common to the three members and preserves the sectors of
section 2.3. It commutes with C, so exp(−itH_χ) = exp(−itH_0) · exp(−iχtC). The tapes hold the first factor as
instrument operations and the second factor as booked exposures.

### 2.3 Exposures, sectors and the recorded word

The **sector** of a sign word w holds every state of pair code and reference in which the register reads w. An
operation **preserves the sectors** when it maps the sector of each word into itself. Every operation of the
instrument menu does, because the menu acts on the pair code alone.

A sign word is **recorded** when the density is block diagonal in the sign word: it has no entry between two
different words.

An exposure t multiplies the block of a density between the words w and v by φ(w) · conj(φ(v)) with
φ(w) = exp(−iχ t c(w)). The harness forms this product for every pair of words, equal words included, so the
cancellation inside a sector is computed. The three exposures are 0.37, 1.1 and π.

### 2.4 Preparations

| preparation | pair code | reference qubit | reference dimension | arithmetic |
|---|---|---|---:|---|
| `strict` | E, the state of `instrument.strict()` | none | 4 | JavaScript |
| `flux0` | level 0, the state of `instrument.fluxPreparation(0)` | none | 4 | JavaScript |
| `bell` | maximally correlated with a reference qubit, the layout of `bell_reference` | one | 8 | WASM kernel |

In a panel the density is the product of the ensemble of the sign word and the pair preparation. The pair
preparation is the same in every sign word, so the outcome word and the sign word are independent in every
panel. Section 4.5 removes this independence.

The runtime orders the rows of a density with the pair index first: row = pair · R + word · q + qubit, with
q = 1 without a reference qubit, q = 2 with it and R = 4q. Section 4.7 checks this order on the runtime.

### 2.5 Tapes

| tape | operations in order | outcome words | booked exposure of a branch |
|---|---|---:|---|
| `tree` | exposure 0.37, read flux, exposure 1.1, read phase after a first outcome 1 and flux otherwise, exposure π, read flux | 27 | 4.611593 |
| `phases` | exposure 0.37, read flux, exposure 1.1, phase command on phase by 0.731059, exposure π, phase command on flux by 1.202057, read phase, exposure 0.37, phase command on flux by 2.236068, phase command on phase by 0.577216, exposure 1.1, read flux | 27 | 6.081593 |
| `swap` | exposure 0.37, read flux, exposure 1.1, exchange, phase command on phase by 1.618034, exposure π, read flux | 9 | 4.611593 |
| `refusal` | exposure 0.37, read flux, exposure 1.1, a withheld read on phase with the reason `reader withheld`, exposure π, read phase | 27 | 4.611593 |
| `adaptive_exposure` | read flux, exposure 0.37, 1.1 or π after a first outcome 0, 1 or refused, phase command on phase by 2.718282, read phase | 9 | 0.37, 1.1 or π |

The stored protocol holds every angle in full. The tree tape without its exposures, on the strict preparation,
is `completeTree` of the runtime.

### 2.6 Panels and branches

A **panel** is one ensemble, one preparation, one tape and one value of χ: 6 · 3 · 5 · 3 = 270 panels. A
**family** is the three panels that differ in χ alone. A **terminal branch** is one outcome word at the end of
a tape. The record keeps every terminal branch of every panel: its outcome word, its probability, its joint
probability with each sign word, its journal, the weights that the harness carried and its density, block by
block. Branches of weight zero and branches with a refusal are kept. No branch is selected, normalized for
display or sampled by shots.

### 2.7 How weights and journals pass a word-register operation

The sign word lies outside the instrument menu, so the harness applies each exposure itself. `prepare` of the
instrument accepts a density of trace one. It refuses a branch of smaller weight and the zero density. The
harness therefore takes each branch separately at each exposure.

**Literal route.** The harness reads the density of the branch from the instrument. For a branch with weight it
applies the exposure, divides by the trace, hands the conditional density and the complete journal of the
branch to `prepare`, checks that the returned journal equals the journal that it handed in, and multiplies the
carried weight of the branch by the trace. A branch without weight has the zero density, which the exposure
maps to itself, and it continues on its own instrument state. A read after a conditional preparation records
its weight relative to that preparation. The stored absolute probability of a read is this weight times the
weights carried before it. The stored conditional probability is the one that the instrument recorded. The
panels take 1,422 conditional preparations with carried journals and 1,872 passes of a branch without weight.
The protocol treats a branch as one with weight from the weight 1e-6 upward and as one without weight when no
entry of its density exceeds 1e-15, and it stops on a branch between the two. The smallest weight of a branch
at a conditional preparation is 0.0943 and the largest entry of a branch without weight is 0.

**Uninterrupted route.** The instrument runs the same tape on its own branch states with their absolute weights
and journals. The harness keeps the operator on the sign word of each branch aside and applies it to the
terminal density.

The two routes agree on every terminal branch of every panel: probabilities within 1.1e-16, complete densities
within 3.3e-16 and the absolute probabilities of 15,066 read records within 3.3e-16. A third run uses the
public protocol runner `runUnifiedProtocol` on each tape with every exposure deleted. It agrees with the panels
within 1.1e-16 in probabilities and densities.

## 3. Why the records agree

Write [w] for the projector onto the sign word w. Let the density be block diagonal in the sign word and let
every operation K of a tape preserve the sectors:

    ρ = Σ_w [w] ⊗ ρ_w        K = Σ_w [w] ⊗ K_w        U = Σ_w φ(w) [w] ⊗ 1,   φ(w) = exp(−iχ t c(w))

    U K ρ K† U† = Σ_w |φ(w)|² [w] ⊗ K_w ρ_w K_w† = K ρ K†

The exposure U contributes one scalar phase in each sector, and the phase cancels against its conjugate. By
induction over the operations of a tape every terminal branch density of a recorded sign word is the same for
every χ and every exposure, and with it every probability and every journal.

For a density with entries between different sign words the exposure multiplies the block between w and v by
exp(−iχ t (c(w) − c(v))):

| the two sign words | multiplier of their block after the booked exposure T of a branch |
|---|---|
| the same word | 1 |
| two words of equal agreement: 00 with 11, 01 with 10 | 1 |
| an agreeing and a disagreeing word | exp(−iχT) or its conjugate |

A comparison reads χ through a block of the third kind alone. Coherence between 00 and 11 carries no χ.

`reconstruct.py` proves these statements in SymPy with χ, the three exposures and the six phase angles of the
tapes as symbols. Each phase angle a enters through the unit complex number z = exp(−ia) with conjugate 1/z.

1. Ten operator identities, among them: P and E are projectors, X = I − 2E, a phase command is exp(−iθq) and is
   unitary, a read is complete, an exposure is unitary and diagonal, exposures add.
2. The induction step above for arbitrary 2 × 2 blocks ρ_w and K_w in each of the four sectors.
3. For each of the 99 terminal branches of the five tapes: the 396 multipliers inside a sector and the 396
   multipliers between two words of equal agreement equal 1, the 792 multipliers between words of different
   agreement equal exp(−iχT) or its conjugate, and the operator of the branch on the pair code holds neither χ
   nor an exposure.
4. Every tape on the complete density with explicit Kronecker products. For a recorded sign word with symbolic
   weights on each of the three preparations, every entry of every terminal branch density is free of χ and of
   the exposures: 297 branch densities with 38,016 complex entries. The six ensembles of the panels are special
   cases of the symbolic weights. The same holds for the matched preparation of section 4.5 (99 densities,
   6,336 entries) and for (00 + 11)/√2 and (01 + 10)/√2 (198 densities). For (00 + 01)/√2 the same calculation
   keeps χ (198 densities).

The reconstruction then rebuilds the stored numbers from these operators, with every exposure and angle
evaluated to thirty digits: 5,346 branch probabilities within 1.1e-16, and 242,621 numbers in all within
1.0e-15. These are the probabilities on both routes, the joint probabilities with the sign words, the stored
density blocks, the journal probabilities, the carried weights and the readings of the coherent, mixing,
sensitivity and matched controls.

**Operations chosen from the published signs.** The statement covers a preparation or a tape that depends on
the sign word, because such an operation preserves the sectors. A tape that the reading owner chooses from the
published signs runs as its own tape in each sector. For a recorded sign word its law is a mixture of the 180
sharp-word panels, and each of them shows no χ. Section 4.5 runs one preparation of this kind on the
instrument.

## 4. Controls and what each could have shown

### 4.1 A sign word that is not recorded

The table of section 1.3. This control leaves the hypothesis of a recorded sign word and keeps the instrument
menu. Had the harness lost a phase between two sectors, or had the declared readers been blind to it, the
readers would read 1, 0 and 0.5, 0.5 for every χ. They read cos χt and sin χt at all three exposures, on both
preparations and on all five tapes. The verifier also computes the control with its phases omitted and
requires that this version fails its own acceptance.

### 4.2 Energy bookkeeping

Identities on four declared energy tables in exact rationals. No native work reading is taken.

| table of E_0(00), E_0(01), E_0(10), E_0(11) | D0 | W1 + W2 at χ = −1, 0, +1 |
|---|---:|---|
| `zero`: 0, 0, 0, 0 | 0 | −2, 0, 2 |
| `additive`: 25/12, 1/2, 27/20, −7/30, one term for each collar | 0 | −2, 0, 2 |
| `interacting`: 2/7, −1/3, 5/11, 3/2 | 769/462 | −155/462, 769/462, 1693/462 |
| `additive_and_agreement`: −131/72, −41/14, 41/72, 4/7, one term for each collar and 5/9 on the agreeing words | 10/9 | −8/9, 10/9, 28/9 |

W1 = E(00) − E(01) and W2 = E(11) − E(10) are the two strokes of section 6. On every table and for every χ the
additional contrast is χ/4, the strokes return χ = (W1 + W2 − D0)/2, and an energy with one term for each
collar cancels in W1 + W2. A wrong identity would have shown as a stroke estimate different from χ on the
tables with D0 ≠ 0. The reconstruction repeats the twelve rows with Python fractions and proves the identities
for every table with symbols.

### 4.3 An operation that leaves the sectors

The declared mixing is a real rotation of the sign word that sends 00 to (00 + 01)/√2 and 01 to (00 − 01)/√2
and leaves 10 and 11 in place. It is its own inverse and lies outside the instrument menu. The tape is
exposure 0.37, read flux, exposure 1.1, read phase on the strict preparation, with the mixing in one of three
positions: absent, once before the exposure 1.1, or before and after it. A declared reader then reads the sign
word: none, the two signs, the interferometric reader or the quadrature reader. With three ensembles this gives
36 arms.

| ensemble | mixing | reader of the sign word | law of the reader | largest difference of the law across χ |
|---|---|---|---|---:|
| `w00` | before | interferometric | cos²(0.55χ), sin²(0.55χ), 0 | 0.273202 |
| `w00` | before | quadrature | (1 + sin 1.1χ)/2, (1 − sin 1.1χ)/2, 0 | 0.891207 |
| `w00` | before and after | two signs | cos²(0.55χ), sin²(0.55χ), 0, 0 | 0.273202 |
| `w00` | before and after | quadrature | (1 − sin 1.1χ)/2, (1 + sin 1.1χ)/2, 0 | 0.891207 |
| `p1` | before | interferometric | 1/4 + cos(1.1χ)/8, 1/4 − cos(1.1χ)/8, 1/2 | 0.068300 |
| `p1` | before | quadrature | 1/4 + sin(1.1χ)/8, 1/4 − sin(1.1χ)/8, 1/2 | 0.222802 |
| `p1` | before and after | two signs | 1/4 + cos(1.1χ)/8, 1/4 − cos(1.1χ)/8, 1/8, 3/8 | 0.068300 |
| `p1` | before and after | quadrature | 1/4 − sin(1.1χ)/8, 1/4 + sin(1.1χ)/8, 1/2 | 0.222802 |

These eight arms depend on χ. The other 28 arms differ by 0 across χ: every arm without the mixing, every arm
of the independent ensemble `p0`, whose equal weights of 00 and 01 leave no coherence after the mixing, a
single mixing followed by a read of the two signs, and the mixing on both sides followed by the interferometric
reader. The outcome law of the instrument alone differs by 0 in all 36 arms. Had the comparison across χ been
blind to a change of the law of the sign word, all 36 arms would agree. With the mixing on both sides of an
exposure a plain read of the two signs shows χ. The exposure 0.37 before the mixing leaves no trace in any arm.

### 4.4 An energy that acts inside a sector

At every exposure t the pair code of a sharp sign word is also turned by two phase commands of the instrument,
on the phase setting and on the flux setting, each by the angle χ t c(w). This stands for an agreement energy
that acts on the pair code inside a sector. It is no scalar in a sector and lies outside the hypothesis.

| sharp sign word | tree | phases | swap | refusal | adaptive_exposure |
|---|---:|---:|---:|---:|---:|
| 00 and 11 | 0.5 | 0.243221 | 0.201899 | 0.198563 | 0.198563 |
| 01 and 10 | 0 | 0 | 0 | 0 | 0 |

The entries are the largest differences of an outcome-word probability across χ. On the tree tape the first
two reads both hit with probability (1 + cos 1.1χ)/4: 0.363399 at χ = ±1 and 0.5 at χ = 0. The comparison of
the panels therefore reads 0.2 to 0.5 on the instrument's own records when the energy acts inside a sector, and
it reads 0 in the panels. A blind comparison would have read 0 in the first row of this table.

### 4.5 A pair preparation matched to the signs

The pair holds the flux preparation in the words 00 and 11 and the strict preparation in the words 01 and 10.
The density is block diagonal in the sign word, so the sign word is recorded, and the outcome word of the
reading owner depends on the agreement of the signs. The ensembles `p0` and `p1` run the five tapes at the
three values of χ. For `p1` on the tree tape:

| outcome word of the reading owner | probability | with sign word 00 | with 01 | with 10 | with 11 |
|---|---:|---:|---:|---:|---:|
| 0, 0, 0 | 7/8 | 3/8 | 1/16 | 1/16 | 3/8 |
| 1, 0, 0 | 1/32 | 0 | 1/64 | 1/64 | 0 |
| 1, 0, 1 | 1/32 | 0 | 1/64 | 1/64 | 0 |
| 1, 1, 0 | 1/32 | 0 | 1/64 | 1/64 | 0 |
| 1, 1, 1 | 1/32 | 0 | 1/64 | 1/64 | 0 |

A first outcome 1 tells the reading owner that the signs differ. The law of the outcome word for agreeing
signs and its law for differing signs lie at the total variation distance 1/2 on every tape, because every
tape starts its pair operations with a flux read that hits with certainty on the flux preparation and with
probability 1/2 on the strict preparation. The ten rows differ by 0 across χ over 83,142 compared numbers.
Each joint probability equals the weight of the sign word times the probability of the outcome word in the
panel of that sharp word on its own preparation, within 4.2e-17. A dependence on χ in this control would have
shown that the panels agree across χ through the independence of the two records alone. The reading owner
learns from its own records whether the signs agree, and its records show no χ.

### 4.6 Rounding

The five tapes with the exposures 0.36, 1.12 and 2.5 on three ensembles and three preparations. For these
exposures the computed product φ(w) · conj(φ(w)) differs from 1 by 2.2e-16. The largest difference across χ is
1.7e-16 over 2,673 probabilities and 1.1e-16 over 684,288 density numbers. The verifier also passes under the
rounding tool of the repository with the seeds 1 and 2. The tool moves the result of a mathematical library
function by one unit in the last place, down, up or by nothing, as a fixed function of the seed and the
arguments. The largest difference across χ is then below 1e-15 in the panels and in the matched control. A
cancellation that depended on exact arithmetic would have left differences above the replay tolerance 1e-12.

### 4.7 Checks of the runtime

| check | cases | largest deviation |
|---|---:|---:|
| each instrument operation on a product of a pair density and a reference density of dimension 4 or 8, against the operation on the pair density alone | 32 | 4.2e-17 |
| the 20 of these cases with a nonzero result, against the opposite order with the reference index first | 20 | at least 0.0269 |
| tree tape on the strict preparation against `completeTree`: 27 outcome words, probabilities, summed pair density | 18 panels | 0 |
| every panel at χ = +1 on the JavaScript implementation alone | 1,782 branches | 5.6e-17 |
| every panel at χ = +1 on the WASM kernel alone | 1,782 branches | 1.1e-16 |

The second row shows that the layout check can fail: a harness with the opposite index order would deviate by
0.0269 or more.

### 4.8 Altered records

`agreement_energy.mjs --verify` recomputes the record, compares structure, counts, labels and digests exactly
and calculated numbers within 1e-12, and requires that each of thirteen altered copies of the stored record is
refused: a refusal branch with weight is dropped, one probability is moved by 1e-6, one χ label is changed, a
sector phase is omitted from the coherent control, a branch of weight zero is removed, an ensemble weight is
changed, one density entry is moved by 1e-6, an outcome label of a journal is changed, a booked exposure of a
tape is changed, an input digest is changed, the reading owner is changed, a comparison count is changed, a
joint probability of the matched control is moved by 1e-6. All thirteen are refused.

`reconstruct.py` requires that each of seventeen altered copies is refused by the check that it names: a
branch probability moved by 1e-9, a density entry moved by 1e-9, a changed conditional probability, a dropped
refusal reason, a dropped terminal branch, a weight of 1e-9 on a branch of weight zero, a changed carried
weight, a changed stored difference across χ, a changed comparison count, a changed phase angle of a tape, a
changed ensemble weight, a changed input digest, a coherence with the opposite sign, a changed stroke
estimate, a changed reading of the mixing control, a changed row of the sensitivity control, a joint
probability of the matched control moved by 1e-9. All seventeen are refused.

## 5. Counts

| quantity | count |
|---|---:|
| panels: 6 ensembles, 3 preparations, 5 tapes, 3 values of χ | 270 |
| families of three panels | 90 |
| terminal branches | 5,346 |
| terminal branches of weight zero | 4,248 |
| terminal branches with a refusal in the outcome word | 3,618 |
| numbers compared across χ in the panels | 1,430,514 |
| conditional preparations with a carried journal | 1,422 |
| passes of a branch without weight | 1,872 |
| read records compared between the two routes | 15,066 |
| runs of the coherent control | 78 |
| arms of the mixing control, arms that depend on χ | 36, 8 |
| rows of the sensitivity control, rows that respond | 20, 10 |
| rows of the matched control, numbers compared across χ | 10, 83,142 |
| numbers compared across χ in the rounding control | 686,961 |
| rows of the energy tables, cancellation rows | 12, 8 |
| altered records refused by the verifier, by the reconstruction | 13, 17 |
| terminal branches treated with symbols, complete densities treated with symbols | 99, 792 |
| stored numbers rebuilt by the reconstruction | 242,621 |

Panels with three reads have 27 terminal branches and panels with two reads have 9. A panel with every read
admitted gives weight to at most 8 of 27 or 4 of 9 outcome words. On the refusal tape the weight lies on the
four outcome words with a refusal in the middle.

## 6. What fixes χ

Three comparisons fix the agreement energy.

**Two calibrated reversible work readings, with the ordinary contrast subtracted.** W1 = E(00) − E(01) is the
work of a reversible stroke that takes the sign word from 01 to 00, and W2 = E(11) − E(10) the work of the
stroke from 10 to 11. Their sum is D0 + 2χ. Hence

    χ = (W1 + W2 − D0)/2        additional contrast = (W1 + W2 − D0)/8

D0 is the same sum for the common part H_0, eight times the ordinary contrast. An energy with one term for each
collar drops out of W1 + W2. Allowances e1, e2 and e0 on W1, W2 and D0 give the allowance (e1 + e2 + e0)/8 on
the additional contrast. For 1/50, 1/40 and 1/100 it is 11/1600, the worst case over the eight sign choices in
the record.

**A comparison that is coherent between an agreeing and a disagreeing sign word.** The interferometric and the
quadrature reader of section 1.3 read cos χt and sin χt and fix χt up to a multiple of 2π. Coherence between
two words of equal agreement fixes nothing.

**An independent specification of the complete Hamiltonian,** which states χ directly.

A positive χ is a statement about one energy contrast between two ensembles. The active gravitational source
of a system at rest is its energy density plus the sum of its three principal pressures, and the energy that
pays for the agreement leaves another part of a closed system. A positive agreement energy alone therefore
gives no positive active gravitational stress. The pressures and the compensating energy enter with it.

## 7. Scope

Every number of this study is a calculated outcome law of a declared instrument. No laboratory measurement and
no astronomical measurement is reported, and no native work reading is taken.

1. The pair code and the instrument operators come from the shipped kernel at the named birth. The sign word,
   its ensembles, the exposures, the mixing, the readers of the sign word, the energy tables and the allowances
   are declared apparatus.
2. The members H_χ are counterfactual identification controls and no change of the law. The reciprocal seam
   law, its electric pin and the kernel are the same in every run.
3. An exposure is a dimensionless booking. No clock of an observer is attached to it, and χ has no energy unit.
4. The instrument menu is finite: reads on two settings, phase commands and one exchange on a two-level code.
   The panels use five tapes, three exposures and three values of χ. The statement for every real χ, every
   exposure and every phase angle rests on the symbolic reconstruction, which is exact algebra in SymPy and no
   Lean proof.
5. The panels use product preparations. One preparation that depends on the sign word runs in section 4.5.
   Arbitrary blocks ρ_w and K_w are covered by the induction step of the reconstruction and by no run.
6. The rounding control, the layout check, the backend check and the comparison of the two routes are numerical
   checks of the runtime. The reconstruction does not repeat them.
7. A verdict on the sign or the size of an agreement energy in the reciprocal seam law lies outside this study.
   The study states which comparisons would give that verdict.

## 8. Files and commands

    node science/agreement_energy/agreement_energy.mjs
    node science/agreement_energy/agreement_energy.mjs --verify
    python3 science/agreement_energy/reconstruct.py
    python3 science/agreement_energy/reconstruct.py --check
    LDC_ROUNDING_SEED=1 LDC_ROUNDING_REPORT=1 node --import ./tools/rounding-jitter.mjs science/agreement_energy/agreement_energy.mjs --verify

Run them from the root of the repository. The first command writes `results.json` and the second recomputes it,
compares it with the stored file and runs the checks of section 4.8. The third command writes
`reconstruction.json` and the fourth recomputes it, compares it with the stored file and writes nothing. The
fifth command is the replay under rounding jitter of section 4.6. The node commands take a few seconds each and
the reconstruction under one minute on the reference Mac. The record was made with Node 25.8.1, Python 3.13.7,
SymPy 1.14.0 and mpmath.

| file | content |
|---|---|
| `agreement_energy.mjs` | the experiment and its verifier |
| `results.json` | protocol, mount, inputs, 270 panels with every terminal branch, comparisons across χ, route checks, the six controls, summary |
| `reconstruct.py` | the independent exact reconstruction, which shares no code with the runtime |
| `reconstruction.json` | symbolic statements, rebuilt numbers, refused alterations, the digests of `results.json` and `reconstruct.py` |

`results.json` has 2,242,526 bytes and the SHA-256 digest
`fe1d92def78ce078a184dfc020d5e6edd6083be2273b0e33896b387905ac92fe`. `reconstruction.json` names this digest.

## 9. Input digests

The record binds every module that the run loads and four data files. The reconstruction checks each digest
before it reads the record.

| input | bytes | SHA-256 |
|---|---:|---|
| `docs/LSS/causal-set.js` | 33,790 | `0634517d1292858762860dd4e4392dddc95a2f5d69a20031c44846055a949532` |
| `docs/LSS/data/player-electric/birth-level2.json` | 29,270 | `6e8168ffcfda15e036368a0765b8906f05d1feae728cd26b96fcffc0b3f5524d` |
| `docs/LSS/data/player-electric/manifest.json` | 4,174 | `7c894e222c2ec37a622f4a294868f983c25a73519d8206b102490abdb2dc2757` |
| `docs/LSS/digest.js` | 315 | `df1f9fcdb93ea4fec6fefba4c1c1f3c5dc8a1cd2c170cf4d36bd004d557751f7` |
| `docs/LSS/discovery-source.js` | 6,778 | `138363336ad25c02979d6ada1ba4ef66a8367a17d889e1804fb1afdc32e178fa` |
| `docs/LSS/electric-archive.js` | 7,903 | `4e1ef05b2c2e82996c8117d7f602c611afec21796bda5600a2baf62f549e020d` |
| `docs/LSS/electric-field.js` | 4,827 | `6ce1b645705dfc526f1aaf113cae019658b14aa7c821b0f57c1e810334f434c6` |
| `docs/LSS/engine/lss.wasm` | 53,854 | `2942b3a5d670dceea255782c1ec41f2b06817da0b794d75f14c83c35918f5916` |
| `docs/LSS/engine/module.json` | 541 | `290d84c11a72190aad6bb80e50afdcc182e6bad82bf3468ad827a7b936c65345` |
| `docs/LSS/material-ports.js` | 3,780 | `fa1a92284ce41ec96003027418c8a7181d939494d39e945e2fb9407f4b95924c` |
| `docs/LSS/native-preparation.js` | 6,588 | `f9237f597def927d38e59119106f3dc833ffd17a07743161613564a35e65fed6` |
| `docs/LSS/native-settlement.js` | 6,575 | `7bd692b9b90cf0adfe6db1a13e312921e8e8742a1aa9a33de92792a05780b56c` |
| `docs/LSS/native-slice.js` | 10,549 | `c517805552f630e2a6a534a40cf766674c3fc7309f6d5e7cc56f843a8c9d97bb` |
| `docs/LSS/player-camera.js` | 17,253 | `a8060c8d769c77347ae970beb831fd705f8123bbfc2c7b6fb6a66c50ce64cc9a` |
| `docs/LSS/replay-data.js` | 10,180 | `2c2928faf96cb5b2271a81bcc09f1a23db0108360c5b7964c5f782c9ed3a6f1f` |
| `docs/LSS/sphere-frame.js` | 1,889 | `4a71efb45a73dc566d33c6e50009900f95ee7dc16f7dbeee9fe1f661f537efb0` |
| `docs/LSS/sphere-geometry.js` | 4,532 | `6f9fee813ea1e3665991391be7ca8934a71d87e36f6ccf8a54224ab68dc45bdf` |
| `docs/LSS/vendor/js-sha256.js` | 18,769 | `2db6c8e554fbee14672368a0d7551a8ddd841ee96c91526eb7987a0179cfc717` |
| `docs/LSS/whole-sphere.js` | 5,322 | `6dc15e5caa1d1525ed6de7e2e799b5001f9644f5be9f472c3cc607380afe34c3` |
| `docs/LSS/wiring-data.js` | 10,262 | `28cebb6065e4bedf9fd4825020fea89bb6e06ac73bad902e296506bc6989f976` |
| `docs/LSS/work-bay-runtime.js` | 29,941 | `c9155b8d08f04e12f94aed70554b66ece2add516bc779e19444f8a28ba5c248a` |
| `docs/LSS/work-bay.js` | 28,766 | `abfa5923c5220871ef23eeda3f6d88d944118a27357dccba313391328d6d8f9f` |
| `science/agreement_energy/agreement_energy.mjs` | 79,228 | `de7a13c3d08572add5d0e802f8cfa7c3414aa8a977c969bb0958f811932f1608` |
