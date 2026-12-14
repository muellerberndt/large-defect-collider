# Do the v4 quark leads carry the colour their names require?

14 December 2026 · Reciprocal Seam v4 · Level 202 cut `level202-r13952` ·
campaign `20261213-v4-r13952-01` · release `20261203-electric-seams-v1` ·
seed 2026120202 · shot 0 · manifest SHA-256
`da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`

**What this tests.** Level 1, the substrate, only: the colour channels of
the declared five-level code on the archived quark leads, their fate under
the registered v4 release, and transmission of the three-level code over
the booked +e/3 delivery on a supplied alphabet. It does not test level 2a,
the colour representation that observers would assign a quark in their
effective field description, or level 2b, the consensus geometry. The
level of each reading is named in the results and in the JSON. Levels as
defined in RER `docs/INTERPRETATION_AND_TERMS.md#what-an-experiment-tests`
and the Collider manual `docs/help.html`.

**Observers and scope.** The observers are the homes A, B, C and D of each
lead. A home reading its own charge record is one observer; the
weak-stock reader is of this kind. The Ramsey, swap and transmission
comparisons join two or three homes with a supplied alignment (several
observers). Channel weights, Casimirs and the Georgi–Glashow
identification are properties of the declared code. The archive supplies
the leads, charges, priority ranks and bookings (archived history). Every
colour reading is a prepared follow-up.

## Method (fixed before computing)

### Question

The archive reads charge in thirds of e. A reading of +1 names no colour,
because labels 1, 2 and 3 all read +1. The name anti-down asks that the
three colour levels of the +e/3 single form a 3̄. Under that naming the
regional sums match Standard Model representations only through
antisymmetric colour channels:

| Lead | Members | Charge | Required channel | Other channels |
|---|---|---:|---|---|
| Anti-down | one single | +1/3 | 3̄ (the single itself) | none |
| Up | two singles B, C | +2/3 | Λ²3̄ = 3 | Sym²3̄ = 6̄ |
| Down | lower A, singles B, C | −1/3 | lower ⊗ Λ²3̄ = 3 | lower ⊗ 6̄ |
| Anti-up | lower A, single B | −2/3 | lower ⊗ 3̄ = 3̄ | none |
| Positive lepton | singles B, C, D | +1 | Λ³3̄ = 1 | 10̄, two copies of 8 |

Do the archived preparations, and the registered v4 release applied to
them, put the members into the required channel?

### What the archive and the law fix (to be verified in code)

* The parent specification, step 1: each single load carries a five-level
  code with its own held reference. The electric summary of this cut:
  "sharp charge on matched maximally entangled singles". The row 04
  material-flight proof of the parent: every primary service restores
  each stock–reference pair, and other services act on the exterior alone.
* Hence a held single that reads +1 is maximally entangled with its own
  reference on the three colour levels and uncorrelated with every other
  home. This is a **declared preparation**. The archive records no colour.
  The entanglement with the reference rests on a further declared premise:
  the charge read is a Lüders read that restores the colour–reference pair
  (row 04). The channel weights below need only the reduced state I/3 of
  each member and hold either way.

### Named alternatives and their predictions

For a pair of singles, with S the exchange of their colour contents:

| Account | Weight in Λ² | ⟨S⟩ |
|---|---:|---:|
| Colour-bound composite in the required channel | 1 | −1 |
| Independent singles (the declared preparation) | 1/3 | 1/3 |
| Symmetric pair | 0 | +1 |

For three singles: bound gives weight 1 in Λ³ and ⟨S⟩ = −1 on every pair.
Independent gives 1/27 in Λ³, 10/27 in Sym³, 16/27 in the mixed channel
and ⟨S⟩ = 1/3 on every pair. Symmetric gives weight 1 in Sym³.
Reason for the independent values: ρ = I/9 or I/27, so the weight is the
dimension of the channel divided by 9 or 27, and ⟨S⟩ = tr S / 9 = 3/9.
More generally, if one member is maximally entangled with its own
reference, the pair weight is 1/3 whatever the other member holds.

Anti-down and anti-up hold one single. Their colour content is the
single's representation with weight 1 under every account. No channel
can be tested there.

### (a) Channel weights on the declared preparation of the archived leads

Enumerate every H–A–B–C(–D) path of the Regions selection in both
65,536-row windows with the existing reader. Check that each member is a
held single (initial and settled load 1, quiet contacts only) whose
settled charge equals the seed draw. Count the up pairs (B, C = +1), the
down trios (A = −3, B, C = +1), the anti-up pairs (A = −3, B = +1) and the
positive triples (B, C, D = +1). Compute the weights and ⟨S⟩ from the
declared state. Require the counts to equal `regions.json`.

### (b) Release

Apply the registered v4 release (`dynamics.Sector`) on the tree that joins
the members, with fixed exterior, internal fields zero at release
(supplied; the archive stores only changes, and every member contact has
primary change zero) and the archived priority order. Trees: B–C (up),
A–B–C with the lower (down) and with the upper (the neutral arm), A–B
(anti-up), B–C–D (positive) and A–B–C–D with the weak stock at A. Track
counts 0–12 from release, read on fresh copies at each count.

**Claim to prove or refute.** Every colour stock has charge +1. The
electric price then depends only on where the weak stock sits. On a
colour–colour edge, S_e is a transposition of colour contents. On a
weak–colour edge, S_e carries the colour content along. So the colour
exchange X (two colours) and the S₃ isotypic projectors (three colours)
commute with every H_M, including field links and weak members. Then all
channel weights are constant. Refuted if any weight changes by more than
10⁻¹² at any count, tree or priority pattern.

**A charge reader of the channel.** The colour–colour contact adds 0
(symmetric) or π/2 (antisymmetric) per count. This shifts interference in
the motion of the weak stock. Predict the probability that the weak stock
is recorded at each home under the bound, independent and symmetric
accounts. The reader distinguishes bound from independent if some count
and home differ by at least .02, which ±.01 per probability resolves.

**Secondary reading, not scored.** The antisymmetric weight conditional
on where the weak stock is recorded. A selection on a reading is an
observer filter, so it does not enter the score.

### (c) Ramsey and swap readers (supplied comparison, level 1)

Supplied swap test on B–C. A supplied ancilla controls the booked full
exchange S on the B–C contact (idle or exchange in coherent alternative,
every mark of the choice erased). Reading the ancilla gives
P(−) = (1 − Re⟨S⟩)/2 = weight in Λ². For equal charges the exchange writes
no electric change, so the link leaves no record of the choice. For three
singles, a supplied six-level register controls the six exchange words
and is read in the sign representation: P(sign) = weight in Λ³. The
ancilla, its control and its readout are supplied. The booked exchange is
registered. Positive controls: an ideal antisymmetric pair reads 1, an
ideal symmetric pair reads 0. Blank: the same reader on a vacancy pair,
computed from the registered exchange of that sector; it reads 0 because
identical labels have no distinguishable exchange. Independent
calculation: Young symmetrizers in exact rational arithmetic, and a
separate first-quantized build of the release.

### (d) Transmission of the three-level code on the anti-down preparation

Use the archived booked +e/3 deliveries to a vacant B (`markers.json`,
first witnesses 1358954509 → 1358954511 and 3740016287 → 3740016284). On
fresh copies, put A's colour into one of twelve rays of four mutually
unbiased bases (supplied alphabet). Reading the held reference in one of
the four bases is equivalent only if the colour stays coherent with its
reference: the charge read must be a Lüders read that restores the
colour–reference pair, as row 04 states. If the five-outcome read resolves
the label, the reference steers only the computational basis, where
dephasing ties identity, and that version reads (2 + p)/6, about 1/2.
Send over (i) the booked full exchange and (ii) the released A–B contact
at counts 0–12, with supplied link field 0 (±18 as a sensitivity check).
B reads occupancy. If B is vacant it outputs a fixed colour (supplied
completion). Then F = (3 + Σ|tr K|²)/12.

Predictions. All three colours carry +1, so the arrival amplitude is the
same for every colour. The channel is identity with probability p and
replacement otherwise: F = (1 + 2p)/3. Booked: F = 1. Released, count 2:
p ≈ .99997, F ≈ .99998.

Controls, with predictions:

| Control | Predicted F |
|---|---|
| Omitted link, wait kept | 1/3 |
| Unread copy of the sharp colour (dephasing) | (2 + p)/6, at most 1/2 |
| Uniformly random relabelling of the three colours | (4 + p)/12, at most 5/12 |
| Fair incoherent whole-stock routing (swap or stay, 1/2 each count) | 2/3 for counts ≥ 1 |
| Incoherent whole-stock routing with the release's arrival probability | (1 + 2p)/3, a tie |
| Positive control: identity or booked exchange | 1 |
| Bound checks: measure and prepare; rank-two Kraus (I − ∣j⟩⟨j∣)/√2 | 1/2; 3/4 |

After the audit these rows are reported as comparator bounds. They are
closed forms in p and pass by construction once p is known. The scored
blank is now the law's own: see D2 below.

The tie is declared now. A whole-stock permutation acts as the identity on
the colour block, so routing the stock classically carries the colour as
well as the coherent release does. This test reads the colour content of
the stock. It does not test whether the route is coherent.

Independent calculation: the twelve-ray average against the trace formula,
and the closed form p = (g sin(nw)/w)² with d = ((E − 1)² − E²)/216.

### Scoring (fixed by the requester; I propose, the requester decides)

* **Anti-down, Spin or field representation.** A point only if (d) gives
  F > 3/4 on the same booked preparation with the controls passing,
  stated as transmission of the three-level code on the supplied
  alphabet. Passing means: omitted link, dephasing, random relabelling and
  fair incoherent routing all stay at or below 3/4, and the positive
  control reads 1. The matched routing tie is reported, not counted as a
  failure. (After the audit the proposal is no point; see the rubric
  proposal and M1.)
* **Up, down, anti-up, positive leptons.** No point unless the archived
  or released state puts weight significantly above the independent value
  into the required channel. Threshold: an unconditional excess above
  1/3 (pairs) or 1/27 (triples) larger than 10⁻⁹. Otherwise state that a
  colour-bound reading is excluded on these readers for the declared
  preparation, with the independent account tied.
* **Collapse.** Booked and released contacts, all counts, both fields,
  both windows and all leads of one class form one design per group.

### Predeclared criteria

| ID | Criterion | Pass if |
|---|---|---|
| A1 | Declared state verified | Every enumerated member is a held single with charge equal to its seed draw; counts equal `regions.json` |
| A2 | Archived weights | Exactly 1/3 (pair), 1/27 (triple); ⟨S⟩ = 1/3 |
| B1 | Release conserves channels | Max change ≤ 10⁻¹² over counts 0–12, all trees, patterns, fields tested |
| B2 | Charge reader resolves bound from independent | Max difference ≥ .02 at some count and home |
| C1 | Swap reader | Positive controls 1 and 0, blank 0, archived 1/3, independent exact calculation agrees |
| D1 | Transmission | F > 3/4 at some count on the release; F = 1 on the booked exchange |
| D2 | Controls | Omitted link 1/3; dephasing ≤ 1/2; relabelling ≤ 5/12; fair routing 2/3; bounds 1/2 and 3/4 attained |
| D3 | Independent check | Ray average, trace formula and closed form agree to 10⁻¹² |

After the audit, D2 reads the law's own blanks instead of the closed-form
comparators: at counts 0, 4, 8 and 12 with link field 0 the release
returns the stock to A, and both witnesses must read F = 1/3 within 10⁻⁶
with table rank 1.

### Amendment before computing: literature notes

The coordinator's literature notes (section 4; kept outside this
repository, while the literature study is `../literature/LITERATURE.md`) arrived after the protocol above was written and before any
weight, release or fidelity was computed. Only the path enumeration had
been run, to check the counts. Changes:

1. **Changed the primary reader (note 1).** One release count on the B–C
   contact is U = e^(−iπ/4)(I + iS)/√2 = P_S − iP_A, because equal charges
   write no field. The primary reader in (c) is now a Ramsey
   comparison of the released copy with an untreated copy:
   tr(ρUₙ) = w(Sym²) + (−i)ⁿ w(Λ²). At count 1 the imaginary part reads
   −w(Λ²). At count 2 the release equals the booked exchange S and the
   real part reads ⟨S⟩. The registered release imprints the phase. The
   coherent alternative between released and untreated copies is supplied,
   as in the SPEC's own cycle test. The ancilla-controlled booked exchange
   stays as a cross-check. Criterion C1 applies to both.
2. **Added a structural identification (note 2).** The declared code has
   the charges of the Georgi–Glashow 5̄: (d^c, d^c, d^c, ν, e⁻), with the
   colour levels a 3̄ and the weak pair the lepton doublet (Georgi and
   Glashow 1974, PRL 32, 438). Check it against the port service: the mean
   generator must be the hypercharge diag(1/3,1/3,1/3,−1/2,−1/2), and
   q/3 = Y + T₃. This is an identification of the declared code, not a
   result. The 3 versus 3̄ name only means something relative to another
   coloured object. The observable is which clusters are colour-neutral:
   three alike, or one colour with its conjugate.
3. **Added a finite triality check (note 3).** Report 3Q mod 3 from the
   charge records for every regional lead. Predicted: pair +2e/3 → 2,
   trio −e/3 → 2, pair −2e/3 → 1, triple +e → 0, single +e/3 → 1.
4. **Added a channel-price reader (note 4).** With S = 1/3 + 2T₁·T₂, the
   exchange term is g(I − S) = g(2/3 − 2T₁·T₂). It prices the Λ² channel
   2g above Sym². Check the identity with the port-service generators.
   Read w(Λ²) also as the amplitude of the count-period-4 fringe (beat 2g
   per count) in the Ramsey record, including the three-single case, where
   the fringe decomposes into the three S₃ channels.
5. **Cited bounds and added a rank witness (note 5).** F_avg > 3/4 on four
   unbiased bases is the same threshold as the channel's entanglement
   fidelity F_e > 2/3, since F_avg = (3F_e + 1)/4. F_e > 2/3 certifies
   Schmidt number 3 (Terhal and Horodecki 2000). The MUB form follows
   Spengler et al. 2012. Added a cheap prepare-and-measure check (in the
   spirit of Gallego et al. 2010): the rank of the 12 × 12 table
   P(outcome | ray, basis). A d-level quantum carrier gives rank ≤ d², a
   d-level classical carrier rank ≤ d. Rank 9 excludes a classical carrier
   of fewer than nine levels and a quantum carrier of fewer than three.
   Predicted: 9 on the release, 3 under dephasing, 1 with the link omitted.
6. **Added a control that can fail (note 6).** All release calculations act
   on the whole tree with its links and compare against an untreated copy.
   For B1, add a symmetry-breaking positive control: one supplied colour
   turn at home B after count 1 (the colour block of port generator 0 at
   θ = π/6). Predicted: the bound and symmetric weights change, the
   archived weight stays 1/3 because a local turn leaves I/9 unchanged.
   This shows the conservation test can fail.

## Results

RER commit `f03fc0d4cdd1e470d6e2fcc9d3f94f5393c4dd86`. Other sessions
commit to RER, and its head moved during this work (`ac5a59e3`,
`48ac7c3e`, `f03fc0d4`). None of the input files changed between these
commits, and none is modified in the working tree, so reruns differ only
in the field `rer_commit`. The JSON records the SHA-256 of all 20 input
files. Two runs at the same commit give byte-identical JSON. The
independent check script passes. A count is one release comparison,
counted from release by each participant as in the v4 SPEC. The alignment
of counts between homes is supplied. No count is read as elapsed time.

### Level, scope and status of each reading

Every reading is level 1. The level labels were added after the
computation, and scope and status after the audit. No number changed.
Scope says what a reading needs: one observer (a home reading its own
record), several observers (a comparison that joins homes) or only the
declared code. Status says where it comes from: archived history, a
prepared follow-up or the declared code.

| Reading | Scope | Status | Link to observer records |
|---|---|---|---|
| Lead counts and charges | several observers | archived history | Read directly from the archived electric bytes. Each home's own electric reading records its charge. No electric reading resolves colour. |
| Triality | one observer (anti-down), several (other leads) | archived history | Sum of the homes' own charge records. |
| Channel weights, ⟨S⟩, Casimirs, channel price, Georgi–Glashow identification | declared code | declared code | None. No observer record holds a channel weight. |
| Conservation under release, colour-turn control, field settings | declared code | prepared follow-up | None. |
| Weak-stock reader and its field scan | one observer | prepared follow-up | A home's own endpoint electric reading after its own count from release, as in the SPEC's prediction for observer 0. The alignment, record horizon, endpoint comparisons and ensemble of copies are supplied. |
| Ramsey reading | several observers | prepared follow-up | Supplied coherent comparison with an untreated copy, as in the SPEC's own instrument test. No registered record holds it. |
| Swap ancilla | several observers | prepared follow-up | Supplied ancilla or register. |
| Transmission F, rank witness, native blanks | several observers | prepared follow-up | A prepares, B reads. Supplied alphabet, reference access, completion and detector. The archive records only the +e/3 arrival and its inverse. |
| Witness replay | declared code | prepared follow-up | Archived homes and ranks, calculated release. |

Level 2a would need a stated link: the observers' own records would have
to hold a comparison that resolves colour, for example the native-step
Ramsey reading between homes. Here that comparison is supplied. The
registered records are electric readings and release counts. Each colour
label gives the same electric reading. The channel reaches the electric
records only through the statistics of a weak stock after release, and
reading it there needs a supplied ensemble and alignment. So no
conclusion below is carried to level 2a. Level 2b is not touched.

### Premises

| Premise | Status |
|---|---|
| Member charges, held-single status, quiet contacts with change zero, formed A | Recorded in the archive |
| Priority ranks of the joining contacts | Recorded in the archive |
| Booked +e/3 arrival at a vacant B and its inverse (`markers.json`) | Recorded in the archive |
| Each single maximally entangled with its own held reference, independent of other homes | Declared preparation (parent SPEC step 1, electric summary, row 04 material flight) |
| The charge read is a Lüders read that restores the colour–reference pair | Declared (row 04 material flight). Needed only where the note reads through the reference; see (a) and (d). |
| The reference carries the conjugate action t ↦ −tᵀ | Declared |
| Three colour labels of equal charge +1; weak labels 0 and −3 | Declared by the law |
| Exchange rule, g = π/4 and its sign, layers from priority | Declared by the law |
| Matched counts c3 and c6 | Declared by the parent; alignment supplied |
| Port-service generators as the colour basis | Declared by the parent (`port_service`) |
| Fixed exterior; internal fields zero at release | Supplied. The archive stores changes, and every member contact records change zero. |
| Link fields ±18 and the other flux settings | Supplied, as sensitivity checks |
| Coherent comparison of the Ramsey reading | Supplied |
| Swap ancilla and six-level register | Supplied |
| Colour turn of the symmetry-breaking control | Supplied |
| Twelve-ray alphabet, reference access, vacancy completion, detector | Supplied |
| Every release and transmission reading | Calculated on fresh copies |

### (a) The archived preparations

| | Window 0 | Window 295,974,993 |
|---|---:|---:|
| Base paths | 9,070 | 4,504 |
| Up paths (distinct pairs) | 3,349 (3,087) | 1,648 (1,524) |
| Down trios | 1,602 | 794 |
| Neutral-arm trios (upper at A) | 1,747 | 854 |
| Anti-up paths (distinct pairs) | 2,661 (1,852) | 1,294 (891) |
| Extensions | 11,558 | 5,677 |
| Positive paths (distinct triples) | 2,550 (2,368) | 1,238 (1,163) |
| Distinct colour members | 7,178 | 3,505 |
| Booked deliveries by charge −3 / 0 / +1 | 283 / 256 / 869 | 138 / 132 / 370 |

Every member is a held single whose settled charge equals its seed draw.
Every member contact is quiet with change zero. Every path count,
including up and anti-up, equals the three-home and four-home patterns of
`regions.json`. The bookings equal `markers.json`. The independent walk,
which starts at B with its own rank reader, gives the same counts and
priority patterns. All twelve orders of the four-home trees occur in both
windows.

Channel weights of the declared state:

| Lead | Required channel | Weight | Independent value | ⟨S⟩ per pair |
|---|---|---:|---:|---:|
| Up | Λ² | 1/3 | 1/3 | 1/3 |
| Down and neutral arm | weak member ⊗ Λ² | 1/3 | 1/3 | 1/3 |
| Positive | Λ³ | 1/27 | 1/27 | 1/3 |
| Anti-down, anti-up | the single itself | 1 | 1 | none |

The symmetric weights are 2/3 (pair) and 10/27 (triple), the mixed weight
16/27. Exact Young symmetrizers give the same fractions. These weights
depend only on the reduced state I/3 of each member. Since tr_B P_A = I,
the pair weight is 1/3 whatever the second member holds, as long as one
member is maximally mixed and uncorrelated with it. That alternative stays
tied with the independent account.

**Triality.** 3Q mod 3 from the charge records: anti-down 1, up 2, down 2,
anti-up 1, positive 0. These are the values the named representations
need. Λ² and Sym² carry the same triality, so the charge records do not
separate the channels.

**Representation.** The note names the single 3̄, so Λ² is a 3 and Sym² a
6̄. C₂ on the port-service colour block: 4/3 on a single and on Λ², 10/3
on Sym², 0 on Λ³, 6 on Sym³ and 3 on the mixed channel. C₃ is computed
with the port-service generators as the defining basis, which gives the
single +10/9, the sign the Gell-Mann convention gives a 3. In the 3̄
naming every C₃ changes sign: single −10/9, Λ² +10/9. Only the relative
sign is a reading: Λ² is the conjugate of the single. Swapping the names 3
and 3̄ changes no reading. The port-service mean generator is the
hypercharge diag(1/3, 1/3, 1/3, −1/2, −1/2). With q taken from the
registered charge table, q/3 minus that mean vanishes on colour (5.6·10⁻¹⁷)
and is a weak generator of the port service with eigenvalues ±1/2
(residual 1.6·10⁻¹⁷), so q/3 = Y + T₃. The declared code has the charges
of the Georgi–Glashow 5̄. This is a structural identification of the
declared code at level 1, not a result of the archive.

**Colour-neutral clusters.** A single with its own held reference is
colour neutral with weight 1 (C₂ = 2·10⁻¹⁶). This rests on two declared
premises: the charge read restores the colour–reference pair, and the
reference carries the conjugate action −tᵀ. If the five-outcome read
resolves the label, the pair is only classically correlated and its
singlet weight is 1/3. Two singles are never neutral. Three singles are
neutral with weight 1/27. In the declared preparation the neutral cluster
is one colour with its conjugate, the reference, not three alike.

### (b) The release

Twenty trees: up B–C; down and neutral arm A–B–C, each with AB first and
BC first; anti-up A–B; positive B–C–D with BC first and CD first; positive
A–B–C–D with the lower or the upper at A, each in all six orders. Seven
field settings: fluxes (1, −2), (18, −18) and (−4, 7) with either weak
label, and (3, −5, 1) on a four-home tree. Counts 0–12.

**Conservation.** The largest change of any channel weight is 3.1·10⁻¹⁵
over all trees, orders, states and counts, and 2.3·10⁻¹⁵ over the field
settings. The claim of the method holds: the colour exchange and the S₃
channel projectors commute with every H_M, links and weak members
included. The six regional witnesses, rebuilt with their own homes, ranks
and offsets, give the canonical trees with difference 0.0. The check
script re-reads their keys, charges and ranks from the raw arrays.

**The control that can fail.** One supplied colour turn at B after count 1
(generator eigenvalues 0, 0, 1; θ = π/6) changes the bound pair weight by
(2 − √3)/6 = .044658, the symmetric pair by (2 − √3)/12 = .022329 and the
triple sign weight by (4 − 2√3)/9 = .059544 where the colour sits at B
with certainty. On the AB-first trees the bound pair changes by about
half as much (.022372 on the down trio, .022329 on the neutral arm),
because after the first layer the colour sits at B with probability about
1/2. The archived weight changes by at most 1.1·10⁻¹⁵, as predicted,
because a local turn leaves I/9 and I/27 unchanged. The check script
repeats the control in a different eigenbasis.

**The weak-stock reader.** The probability that the weak stock sits at a
home after n counts, under each account, at zero internal link field. The
largest bound-versus-archived difference per tree:

| Tree | Count | Home | Bound | Archived | Symmetric | Difference |
|---|---:|---|---:|---:|---:|---:|
| Down, AB first | 7 | B | .109367 | .365927 | .494208 | .256560 |
| Down, BC first | 8 | B | .109367 | .365927 | .494208 | .256560 |
| Neutral arm, AB first | 8 | B | .550055 | .571874 | .582784 | .021819 |
| Neutral arm, BC first | 9 | B | .550055 | .571874 | .582784 | .021819 |
| Positive, lower at A, 4 of 6 orders | 11 or 12 | A | .854875 | .562885 | .383793 | .291990 |
| Positive, lower at A, AB–BC–CD and CD–BC–AB | 8 or 12 | C | .443335 | .156117 | .076235 | .287218 |
| Positive, upper at A, 4 of 6 orders | 11 or 12 | A | .299534 | .125445 | .203521 | .174089 |
| Positive, upper at A, AB–BC–CD | 11 | C | .103945 | .215208 | .146584 | .111262 |
| Positive, upper at A, CD–BC–AB | 8 | C | .635424 | .565585 | .613967 | .069839 |

At zero internal link field and counts of 7 or more, every tree with a
weak stock separates the bound account from the archived one by more than
.02. The neutral arm clears .02 by .0018, and over counts 0–6 it reaches
only .0066. The internal fields are supplied, and the contrast depends on
them:

| Link fields | Down trio | Neutral arm |
|---|---:|---:|
| (0, 0) | .256560 | .021819 |
| (−1, −1) | .162186 | .021819 |
| (−2, −2) | 4·10⁻¹⁶ | .064855 |
| (18, 18) | .007498 | .223767 |
| (−18, −18) | .253514 | .213642 |
| (18, −18) | .189193 | .576522 |

At (−2, −2) the lower's move flips each link field it crosses between −2
and +2, so the electric price is the same at every position, and the down
trio's contrast vanishes (4·10⁻¹⁶). The archived values are those of the
independent account. This reader cannot tell the archived state from any
other state with pair weight 1/3.

**Heralded weights (not scored).** On the down trio, recording the lower
at A after 7 counts (AB first) or 8 (BC first) raises the Λ² weight to
.782493; that record has probability .190400. The neutral arm reaches
.408516 (probability .096738); the positive trees at most .105176. This is
a selection on a reading, so it stays out of the score.

### (c) Ramsey and swap readers (supplied comparison, level 1)

Ramsey reading on B–C, tr(ρUₙ) against an untreated copy:

| Count | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| Archived | 1 | 2/3 − i/3 | 1/3 | 2/3 + i/3 | 1 |
| Bound (Λ²) | 1 | −i | −1 | i | 1 |
| Symmetric (Sym²) | 1 | 1 | 1 | 1 | 1 |

The antisymmetric channel gains a phase of −π/2 per count. At count 2 the
release equals the booked exchange, and the real part reads ⟨S⟩ = 1/3.
Writing the archived fringe as the weighted sum of the channel fringes
returns (1/3, 2/3) on the pair trees and (1/27, 10/27, 16/27) on the
triple trees, with residual at most 9·10⁻¹⁶. This is an identity: the
archived state is the weighted sum of the channel states, so its fringe
is the weighted sum of theirs. It is a consistency check of the
calculation, not a further reading.

The supplied swap ancilla agrees. P(−) is 1/3 on the archived pair, 1 on
an ideal antisymmetric pair and 1·10⁻¹⁶ on an ideal symmetric pair. The
blank, computed from the registered exchange of a vacancy pair, reads 0.
The six-level sign register on three singles reads 1/27 archived, 1 on the
sign channel and 0 on the symmetric one.

**Channel price.** g(I − S) = g(2/3 − 2T₁·T₂) holds on the port-service
basis. The exchange term prices Λ² at π/2 per count and Sym² at 0; the
archived mixture at π/6. The declared sign of g puts Λ² above Sym². This
is the opposite sign to one-gluon exchange, which favours the
antisymmetric channel. It is a property of the declared term, not a
reading.

### (d) Transmission of the three-level code

Both witnesses give the same numbers. Link field 0:

| Count | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|
| Arrival p | 0 | .499996 | .999965 | .499942 | 0 | .500051 | .999965 | 0 | .999965 | 0 |
| F | 1/3 | .666664 | .999977 | .666628 | 1/3 | .666701 | .999977 | 1/3 | .999977 | 1/3 |
| Rank at ±.001 | 1 | 9 | 9 | 9 | 1 | 9 | 9 | 1 | 9 | 1 |

F = (1 + 2p)/3 at every count and field, within 2·10⁻¹⁵, where p is the
charge arrival. The channel's entanglement fidelity is (4F − 1)/3 =
.999969 at count 2. It equals the fidelity with the held reference only
under the coherence premise above. The booked full exchange gives F = 1,
entanglement fidelity 1 and rank 9. With link field +18, F at count 2 is
.972083; with −18 it is .968861. Counts 2, 6 and 10 exceed 3/4 at all
three fields, and at −18 so does count 9 (.755342).

**Native blanks (D2).** At counts 0, 4, 8 and 12 with link field 0 the
law's own release returns the stock to A (arrival below 3·10⁻⁸). There
both witnesses read F − 1/3 ≤ 1.8·10⁻⁸ and table rank 1, with the same
alphabet and detector.

**Comparator bounds** at count 2. These are closed forms in p, so they
pass by construction once p is known. They are not runs of the law.

| Comparator | F | Rank |
|---|---:|---:|
| Omitted link | 1/3 | 1 |
| Unread copy of the sharp colour (dephasing) | .499994 | 3 |
| Random relabelling of the three colours | .416664 | 2 |
| Fair whole-stock routing | .666667 | 9 |
| Whole-stock routing with the release's arrival probability | .999977 | 9 |
| Identity; measure and prepare; rank-two Kraus | 1; 1/2; 3/4 | 9; 3; 9 |

The rank is certified at ±.001 per probability. A measured table loses at
most 12 × .001 per singular value (Weyl), so the ideal table must exceed
24 × .001 = .024. At link field 0 the ninth singular value is either
above .47 or below 2.2·10⁻⁸, so those ranks are the same at .012 and .024.
At ±18, count 8 has ninth singular values .0137 and .0170: rank 9 at .012,
rank 1 at .024. No criterion uses the rank.

What the reading says. The released contact delivers the declared
three-level code from A to B with its coherences. F > 3/4 is a channel
entanglement fidelity above 2/3, which needs Schmidt number 3 (Terhal and
Horodecki 2000). The rank witness 9 excludes a classical carrier of fewer
than nine levels and a quantum carrier of fewer than three. The home label
has six values, so no classical reading of it gives rank 9. If the
five-outcome read resolves the label, preparing A by reading the held
reference steers only the computational basis, where dephasing ties
identity, and F becomes (2 + p)/6: .499994 at count 2 and 1/2 booked. F,
F_e and the rank on the supplied alphabet do not depend on that premise.

The tie. Whole-stock routing with the same arrival probability is the
same channel: the Choi matrices differ by at most 5·10⁻¹⁶ over all counts
and fields. A whole-stock move carries the colour as well as the coherent
release does. So F is fixed by the charge arrival p and the declared
code. This test reads the colour content of the stock. It does not read
the coherence of the route.

### Criteria

| ID | Reading | Result |
|---|---|---|
| A1 | Held singles with seed-draw charges; every count, including up and anti-up, equals `regions.json` | pass |
| A2 | 1/3, 1/27 and ⟨S⟩ = 1/3 on every tree at launch | pass |
| B1 | Largest weight change 3.1·10⁻¹⁵ | pass |
| B2 | Best .291990; weakest tree .021819, margin .0018, at zero internal field and counts ≥ 7 | pass |
| C1 | Ramsey and swap readers: archived 1/3, controls 1 and 0, computed blank 0, exact calculation agrees | pass |
| D1 | F = .999977 on the release (count 2); F = 1 booked | pass |
| D2 | Native blanks at counts 0, 4, 8 and 12: F − 1/3 ≤ 1.8·10⁻⁸, rank 1 (replaces the comparators after the audit) | pass |
| D3 | Ray average, trace formula and closed form agree within 2·10⁻¹⁵ | pass |

Every criterion is a level 1 reading.

### Changes made after seeing results, before the audit

1. **Rank certificate.** The numerical rank at 10⁻¹⁰ read 9 at counts 4, 8
   and 12, where the arrival is below 3·10⁻⁸. I added a rank at the stated
   precision. The threshold was first 12 × .001; the audit corrected it to
   24 × .001 (m5 below). No scored criterion uses the rank.
2. **Booking recheck.** I added a check that the booked deliveries by
   charge, and their digest, equal `markers.json`. It adds coverage and
   changes no number.
3. **Key names.** The weak-reader contrasts stored the compared state's
   probability under the key `bound`, also for the symmetric comparison.
   Each probability now sits under its state's name. No number changed.
4. **Levels.** Every reading in the JSON now carries `level` and
   `observer_link`. No number or criterion changed.

### Changes after the audit

An independent audit (its report is kept outside this repository)
reproduced every number and returned "confirmed with corrections". Each
change below follows one finding.

* **M1, rubric.** The anti-down proposal changed from a point to no point.
  The predeclared rule is met as written, but it does not implement the
  rubric question. F is fixed by the charge arrival p, which the booked
  charge-transfer design already reads, so the same comparison would earn
  twice. Whole-stock routing gives the same channel. Every +e/3 label of
  this law is a colour label, so the alternatives that the test separates
  are only noise models. "Colour-triplet" became "three-level code"
  throughout, including the predeclared scoring sentence.
* **m1, coherence premise.** The premise that the colour stays coherent
  with its held reference is now stated in the method (the declared
  preparation and (d)), the premises table, (a) and (d). The value
  .999969 is now called the channel's entanglement fidelity, (4F − 1)/3.
  The conjugate action of the reference is named as declared. The JSON
  adds the singlet weight 1/3 and the reference-read F = (2 + p)/6 that
  hold if the read resolves the label.
* **Question wording, with M1.** The question now says that the name
  anti-down asks for a 3̄, instead of reading the single as a colour
  antitriplet.
* **m2, B2 scope.** The every-tree sentence is now limited to zero
  internal field and counts ≥ 7, with the margin .0018. A field scan
  (`weak_reader_scope`) gives the down trio 4·10⁻¹⁶ at (−2, −2). The check
  script's every-tree assertion is a zero-field assertion.
* **m3, blank.** The vacancy blank is computed from the registered
  exchange of the vacancy sector. It was a constant.
* **m4, D2.** D2 now reads the law's own blanks at counts 0, 4, 8 and 12.
  The closed-form controls are reported as comparator bounds. This
  replaces a predeclared criterion after the results.
* **m5, rank threshold.** 24 × .001 = .024 on the ideal table. At link
  field 0 no rank changed. At ±18 the rank at count 8 fell from 9 to 1
  (ninth singular values .0137 and .0170). No criterion uses the rank.
* **m6, tautology.** The flag `charge_is_Y_plus_T3` compared three fixed
  matrices. It is replaced by `charge_minus_port_mean`, which takes q
  from the registered charge table and tests the remainder against the
  port service's weak blocks.
* **m7, identity.** The Ramsey decomposition is reported as an identity
  and a consistency check.
* **m8, inputs.** `model/experiments/joined_seam/replay.py` and
  `model/executable_model/carrier.py` are now hashed: 20 inputs.
* **m9, check coverage.** The check script now covers anti-up, the field
  settings, the colour-turn control (in another eigenbasis, with the
  closed forms), the witness replay (keys, charges and ranks re-read from
  the raw arrays), the B2 field scan and the native blanks. A1 now
  compares the up and anti-up counts with `regions.json` in both scripts.
* **m10, wording.** The archive records no colour. "Exclusion on the
  archived preparation" became the scoped statement in the rubric
  proposal below. The method's scoring sentence now reads "a colour-bound
  reading is excluded on these readers for the declared preparation".
* **m11, labels.** Heading (c) is now "Ramsey and swap readers (supplied
  comparison, level 1)". w(6) became w(Sym²). The C₃ naming is stated
  once. Each reading in the JSON carries `scope` (one observer, several
  observers, declared code) and `status` (archived history, prepared
  follow-up, declared code). The note opens with the observers and scope.
  The JSON also records the Choi difference between the release and
  whole-stock routing.

### Changes after the site re-audit (14 December 2026)

A re-audit of the site pages that cite this note found one text point.
Only this note changed. No number, JSON key, script or check changed.

* **Heading (a) of the method.** "Channel weights on the archived
  preparations" became "Channel weights on the declared preparation of
  the archived leads". The archive records no colour, so the weights
  belong to the declared preparation of the archived leads.

### Outcome of the literature notes

1. The native-step Ramsey reading replaced the ancilla as the primary
   reader. It reads as predicted. The ancilla agrees.
2. The Georgi–Glashow identification of the declared code holds on the
   port service.
3. The trialities match the named representations. They do not separate
   the channels.
4. The channel-price identity holds. The fringe decomposition is an
   identity and serves as a consistency check.
5. The rank witness reads 9 on the release, 3 under dephasing and 1 with
   the link omitted, as predicted.
6. The symmetry-breaking control moves the bound and symmetric weights and
   leaves the archived weight, as predicted.
* **Paths.** The commands give the folder from the Collider root and `RER` as a placeholder, and the literature notes and audit report are named without local paths. No number changed.

## Proposal for the rubric (the requester decides)

* **Anti-down, Spin or field representation: no point.** Proposed cell
  text: "On a supplied twelve-ray alphabet the booked +e/3 delivery
  transmits the declared three-level code: F = (1 + 2p)/3 with p the
  charge arrival (F = 1 booked, .99998 released; omitted link 1/3,
  dephasing 1/2). Whole-stock routing ties. No point." Reasons:
  * F is a function of the charge arrival p and the declared code. The
    booked charge-transfer design already reads p, and the catalogue's
    rule says the same comparison cannot earn twice (`RANKING.md`, the
    paragraph after the question table).
  * Whole-stock routing with the same arrival gives the same channel.
  * Every +e/3 label of this law is a colour label. The separated
    alternatives (omitted link, dephasing, relabelling, fair routing) are
    noise models, not representable accounts of the candidate.
  * The catalogue's precedents agree: `DISCRIMINATION_PLAN.md` ("A
    dimension of a supplied reference earns no representation or flavour
    point"; "Claim no physical colour representation from the supplied
    bank"), the reference-bank entry on the same lead, and the gluon
    relay of RER `bosons/colour.md`, which uses the same twelve-ray design
    and keeps the gluon at 0/5.
  * Earning the point would need a colour comparison whose outcome the
    declared code does not decide in advance, read from a v4 record. A
    particle interpretation would also need a demonstrated level 2a link
    (RER `docs/INTERPRETATION_AND_TERMS.md#what-an-experiment-tests`; the
    Collider manual).
* **Up, down and positive leptons: no point.** Proposed cell text: "The
  archive records no colour. On the declared preparation (independent
  singles, parent SPEC step 1) the Ramsey, swap and weak-stock readers
  give the independent values, 1/3 in Λ² and 1/27 in Λ³, where a bound
  composite gives 1. The release conserves them. This neither shows nor
  excludes a bound composite in the archived run. Other preparations were
  not read." In scoped form: a colour-bound reading is excluded on these
  readers for the declared preparation. The independent account, and any
  state in which one member is maximally mixed and uncorrelated with the
  other, stay tied. The weak-stock reader separates the accounts by up to
  .257 (down) and .292 (positive) at zero internal field; the separation
  depends on the supplied fields.
* **Anti-up: no point.** It holds one single. Its colour content is the
  single's representation with weight 1 under every account, so the
  preparation offers no channel test.
* **Collapse.** Booked and released contacts, all counts, all field
  settings, both windows and every tree of a class form one design per
  group. The heralded weight (.78 on the down trio) is a selection on a
  reading and stays out.

## What this establishes and what it does not

Established, at level 1:

* On every archived quark lead, the declared preparation gives the
  independent channel weights: 1/3 in Λ² and 1/27 in Λ³.
* The registered release conserves every colour channel weight on every
  tree, order and field tested. A supplied turn shows that the test could
  fail.
* On a supplied alphabet, the booked +e/3 delivery and the released A–B
  contact transmit the declared three-level code with its coherences,
  with F fixed by the charge arrival.
* The declared code has the charges of the Georgi–Glashow 5̄, and the
  port-service mean is the hypercharge.
* The charge records give the trialities that the named representations
  need, in every channel.

Not established:

* Any level 2a statement. Which colour representation observers would
  assign a quark in their effective field description needs their own
  records of a comparison that resolves colour. Every such comparison here
  is supplied.
* Whether the archived run holds a bound composite. The archive records
  no colour, and the readings above are for the declared preparation.
  Other preparations, such as clusters formed by a process or a release of
  a whole region with its exterior, were not read.
* Which of 3 and 3̄ the single is. That is a convention.
* The coherence of the delivery route. Whole-stock routing ties.
* The coherence of each colour with its held reference. It is declared.
* Whether the sign of g is forced. It is declared.

## Files and commands

Folder, from the Collider root:
`science/reciprocal_seam_v4/families/colour_symmetry/`

* `NOTE.md`, this note.
* `colour_symmetry.py`, the experiment.
* `check_colour_symmetry.py`, the independent check. It imports nothing
  from RER or from the experiment.
* `colour_symmetry.json`, the result.

```sh
F=<the folder above>
RER=/path/to/reverse-engineering-reality   # a checkout of the research repository, read only
SRC="/Volumes/My Passport/OPH Universes/Reciprocal Seam v4/20261213-v4-r13952-01/observations/level202-r13952"
PYTHONDONTWRITEBYTECODE=1 python -B -W error $F/colour_symmetry.py $RER "$SRC" $F/colour_symmetry.json
PYTHONDONTWRITEBYTECODE=1 python -B -W error $F/check_colour_symmetry.py $RER "$SRC" $F/colour_symmetry.json
```

Python 3.13.7 with NumPy and SymPy. Under a minute each.
