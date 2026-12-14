# Medium waves: flips and triplets in matter media under the v4 exchange

14 December 2026 · law `reciprocal_seam_v4` · cut `level202-r13952` · campaign `20261213-v4-r13952-01` · release `20261203-electric-seams-v1` · seed 2026120202 · shot 0 · manifest SHA-256 `da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`

**The vacuum and the media.** The vacuum of the specification is the vacancy. Every excitation in this note is an excitation of a matter medium: a uniform medium of uppers, of lowers or of one colour, or a chain of strict pairs. Relative to such a medium a flip can carry the charge and weak isospin of W⁺ or W⁻, a triplet those of the weak triplet, and a colour flip a colour–anticolour pair. A W-, Z- or gluon-like reading needs a link to the vacancy vacuum. Here that link is a supplied premise, the **medium premise**: the observers' effective vacuum is the medium. It is named in every level-2a description and is neither derived nor measured.

**What this tests.** Level 1, the substrate: how flips and triplets move under the registered v4 exchange on prepared media, read on fresh copies (prepared follow-ups, predicted and not recorded) and, for spectra, on supplied rings outside the declared tree domain (supplied apparatus); and how large uniform media are in two archived windows (archived history). Level 2a enters only as descriptions under the medium premise and the dictionary premise of `weak_currents`. Level 2b is not tested.

## Method (written at 14:15 on 14 December 2026, UTC+7, before any computation)

Before writing this section I read the v4 specification (`SPEC.md`), `dynamics.py`, the parent `electric.py` and the strict write `charged_write`, the Collider manual, the RER note INTERPRETATION_AND_TERMS (section "What an experiment tests"), the rubric `RANKING.md`, and the notes of `weak_currents`, `group_release`, `spin_isospin`, `sm_sort`, `photon_field` and `spin_frame`. I checked the manifest digest of the mounted cut. Nothing was computed on the law. Later changes go into dated sections after the results.

### Question

Do excitations of matter media carry W-, Z- or gluon-like quantum numbers relative to their medium? Do they propagate under the registered update, and with what dispersion, gap and speed? Do they stay whole?

### Declared code used

| Piece | Source |
|---|---|
| Labels 0 vacancy, 1–3 colours, 4 upper, 5 lower; charges q = (0, 1, 1, 1, 0, −3) in thirds of e | parent `electric.py` line 15 (`CHARGE_THIRDS`; the seventh entry is the double, absent after release) |
| Exchange S_e\|a,b,E⟩ = \|b,a,E + q(b) − q(a)⟩ | v4 `SPEC.md` line 17; `electric.swap_term` lines 57–59 with `flux_after` lines 30–36 |
| H_M = Σ_all links E²/108 + g Σ_{e∈M}(I − S_e), U_M = exp(−iH_M), g = π/4 | v4 `SPEC.md` lines 23–24; `dynamics.py` lines 13–14 and 109–115 |
| Layers: each contact takes the earliest layer after all earlier contacts at either end; one layer per matched count, repeated | v4 `SPEC.md` line 42; `dynamics._layers` lines 18–28; `Sector.evolve` lines 127–146 |
| Trees only, at most three gateways per owner, fixed exterior | v4 `SPEC.md` lines 11 and 19; `Sector.__init__` lines 38–58 |
| Strict write: +½ on (upper, lower), −½ on (lower, upper) per collar coin; the link carries the charge moved | `model/experiments/joined_seam/replay.py` `charged_write` lines 57–72; `electric.repair_terms` lines 46–54 |

Consequences used below (finite implications, written before computing):

1. On two different labels at equal price the gate is exp(−ig(I − S)) = e^{−ig}(cos g + i sin g S). On the two words of one flip across one link it is e^{−ig}exp(igσx), a balanced splitter. On identical labels it is the identity up to the link price.
2. The swap conserves every label. The price is diagonal in the words.
3. With equal charges (a colour flip in a colour medium) no link value changes, so the price is a common phase and the colour flip moves exactly as a weak flip with the price omitted.

### Supplied pieces

Prepared media (labels on every home), geometry (path, tree, ring), priority order, initial link values, the exterior fixed by Gauss from the launch word, isolation, fresh copies and the alignment of matched counts, the price-off variant, every control circuit, the colour labels of archived singles (derived from the shot-0 sampler draw, label 1 + byte mod 5), the seam reference (the prepared strict link read as 0), the medium premise and the dictionary premise (level 2a), and the frame premises (i) and (ii) for J. None of these is an observer's record.

**Priority (supplied).** Paths use brickwork: links (0,1), (2,3), … first, then (1,2), (3,4), …. Under the layer rule this gives two layers, so one period is two matched counts. A chain of strict pairs lists its pair links first and its bridges second (two layers). Trees list the edges of a proper three-colouring class by class (three layers). Rings use the same brickwork; a ring has a cycle and lies outside the declared tree domain, so every ring reading is a supplied extension with the price omitted, where no link value enters. (Superseded for the C2 and C4 colour rings by change 8 of 14:34: their supplied field gives a constant price.)

### Predictions derived before computing

**Single flip, price off (also the colour flip).** On a ring of L homes (L even) the flip sector has a two-home cell. Per period the Floquet operator relative to the medium is e^{−2ig}U_odd(K)U_even(K), with U ∈ SU(2) and cell momentum K. Its trace gives cos ω = cos²g − sin²g cos K, so the relative quasi-energies per period are

    Ω∓(K) = 2g ∓ ω(K),  and at g = π/4:  Ω∓(K) = π/2 ∓ arccos(sin²(K/2))  (mod 2π).

- At K = 0, Ω₋ = 0: gapless, the Goldstone partner of the declared global label symmetry.
- Near K = 0, Ω₋ ≈ (tan g)K²/4 per period: quadratic. With home momentum k = K/2 this is ε(k) ≈ k²/2 per count at g = π/4.
- The two branches cross linearly at K = π (U(π) is the identity). Read diabatically they form one band per home momentum with sin 2ε = sin²k per count, from 0 at k = 0 to π/2 at k = π. The group velocity is v(k) = sin k/√(1 + sin²k), largest 1/√2 = 0.7071 links per count at k = π/2.
- From a single home the spread obeys ⟨(x − x₀)²⟩/n² → ∫ v²dk/2π = 1 − 1/√2 = 0.2929, a spread speed of 0.5412 links per count.
- On rings the lowest nonzero quasi-energy is Ω₋(4π/L) = arcsin(sin²(2π/L)) ≈ 4π²/L²: finite-size exponent 2.
- The continuous-time swap chain with every link active every count, 2g(1 − cos k), has curvature g = 0.785 per count and maximal speed 2g = 1.571 links per count, above the strict light cone of one link per count. Its Trotter limit with each link active every other count is g(1 − cos k) per count. The layered update at g = π/4 differs from both.

**Charged flip, price on.** A lower among uppers moving right across a link at value F raises it to F + 3 and the price by (6F + 9)/108; moving left across a link at F lowers it to F − 3 and raises the price by (9 − 6F)/108. Two field preparations follow.

- *V preparation* (all internal links start at 0, the convention of `group_release`): the price rises by σ = 1/12 rad per count per link in both directions, a V-shaped string back to the launch home. Semiclassically the excursion is bounded by the bandwidth over σ, (π/2)/(1/12) = 6π = 18.85 links. The return times depend on the launch momentum, so no single period is predicted.
- *T preparation* (links behind the flip at F + 3, ahead at F, so the exterior at the flip's home is zero and the flux behind the flip is its own field): a uniform tilt σ_F = (6F + 9)/108 per link. Predicted Bloch period T_B = 2π/|σ_F|: 75.40 counts at F = 0 (σ = 1/12), 45.24 at F = 1 (σ = 5/36), 226.19 at F = −1 (σ = 1/36). Alternative from the two-home cell: π/|σ_F|. On the integer grid σ_F never vanishes; the free point F = −3/2 lies off the grid, so every price-on charged flip is tilted or confined.
- An upper among lowers moving right lowers the link by 3 and raises the price by (9 − 6F)/108. With F = 0 in both preparations its dynamics equals that of the lower among uppers exactly.

**Triplets in a chain of strict pairs.** Every link of the chain carries the same g, so the chain is the uniform brickwork of `exp(−ig(I − S))` gates, an integrable Trotterization of the XXX chain (Vanicat, Zadnik and Prosen 2018). Predictions:

- The pair-singlet product is not stationary: one bridge gate between two singlets leaves each singlet weight 5/8. The mean pair-singlet weight falls below 0.75 by count 2 (first bridge layer).
- With the bridges parked (supplied), each singlet gains e^{−2ig} per pair layer and a triplet 1, so the triplet's quasi-energy relative to the medium is −2g = −π/2 per period exactly: the contact gap 2g.
- With weak bridges g_b = g/8 (supplied), first order in g_b gives a triplet band centred at −2g with a bandwidth of about 2g_b = 0.196 rad per period.
- With g_b = g (the law) the literature on uniform chains predicts that a local triplet splits into two spinon walls.

**J content (declared code under a premise).** The excitation operator relative to the medium is a label change: the traceless part of End(block) for flips inside one block, Sym²(weak) over Λ²(weak) for a triplet replacing a singlet. Predicted with the 2I characters: (ii) weak flip 3, j = 1; triplet 3, j = 1; colour flip 3′ ⊕ 5, j = 3 and 2. (i) weak flip 3′, j = 3; triplet 3′, j = 3; colour flip 3 ⊕ 5, j = 1 and 2. z = +1 on all of them.

### Named alternatives

| Alternative | What it predicts on the readers below |
|---|---|
| A-band: free flip on the layered band (price off) | Ring eigenphases equal Ω∓(K); K = 0 gap 0; finite-size exponent 2; spread speed 0.5412; front speed 0.7071 |
| A-cont: continuous-time swap chain | Curvature 0.785 per count; speed above one link per count; excluded if the ring eigenphases follow Ω∓(K) |
| A-lin: gapless linear mode, like the face field (c = 0.513–0.522 faces per count) | Finite-size exponent 1 |
| A-tilt: Bloch oscillation of the charged flip (T preparation) | Dominant frequency \|σ_F\|, period 2π/\|σ_F\| |
| A-half: ladder of the two-home cell | Period π/\|σ_F\| |
| A-conf: confinement by the V string | Max rms displacement ≤ 18.85 links; no weight beyond 25 links |
| A-free-on: free spreading with the price on | rms displacement growing as 0.54 n |
| B-whole: one triplet that keeps its identity | Two-wall far weight W_far ≤ 0.15 at all counts |
| B-walls: two walls that separate | W_far ≥ 0.35 within 2N counts |
| B-melt: the singlet medium is not stationary | Mean pair-singlet weight < 0.75 by count 2 and < 0.9 for counts 2–120 |
| C-motion: the colour flip is the motion of one colour label | Equal occupancy with a lone colour among vacancies when the price is off; differs on the charge reader and with the price on |

### Readers

All readers act on fresh copies evolved with the registered update unless a control is named. Frequencies and gaps are in rad per matched count or per period (two counts), stated each time. Distances are links (homes along the medium); speeds are links per count.

- **Occupancy** P(x, n): the probability that home x holds the flip label at count n. One observer per home (the home reading its own label on its own matched counts); a profile compares several.
- **Spread** ⟨(x − x₀)²⟩(n), mean displacement, and the spread speed √⟨(x − x₀)²⟩/n.
- **Front.** Outermost home on each side with P ≥ 10⁻³; front speed is the slope of a linear fit over counts 40–110, averaged over the two sides.
- **Return probability** P(x₀, n).
- **Gauss cut.** The outward value of one link read by its end home. For a charged flip, "the charge has crossed this link" is the event that the link differs from its launch value. By Gauss on a tree this equals the occupancy summed beyond the link.
- **Dragged price.** ⟨Σ E²⟩/108 at count n minus its launch value.
- **Period.** The dominant nonzero frequency of ⟨(x − x₀)²⟩(n) over the computed counts, from the largest peak of a zero-padded discrete Fourier transform (padding to 2¹⁶) with parabolic refinement. Period = 2π/frequency.
- **Ring eigenphases.** The Floquet eigenphases per period of the flip sector on rings of L = 16, 32, 64, 128 homes, from the full flip-sector matrix, matched to cell momenta by the eigenvectors' phase under two-home translation. No observer reads them.
- **Medium singlet weight** w_s(n): mean over pairs of ⟨(I − S_pair)/2⟩.
- **Two-wall pair correlation** g(r, n) = Σ over ordered home pairs at ring or path distance r of [⟨s_z(x)s_z(y)⟩_triplet − ⟨s_z(x)s_z(y)⟩_medium], with s_z = +½ on an upper and −½ on a lower. Label conservation fixes S_z, so for m = ±1 the sum over r ≥ 1 equals 1 exactly at every count. A whole triplet (u, u) on one pair gives g(1) = 1. Two separated walls with a shifted pairing between them give ½ at r = 1 and ½ at their separation. W_far(n) = Σ_{r ≥ 4} g(r, n). The vector form with s·s = (S_xy − ½)/2 (S_xy the swap of two homes) sums to 1 for every m when the price is off.
- **Triplet amplitude** A_{j′}(n) = ⟨D(n)\|T_{j′}†\|ψ(n)⟩ on rings, price off: the overlap of the evolved triplet copy with the evolved medium carrying the same triplet at pair j′. Its Fourier transform in j′ gives A(K, n); the relative quasi-energy is read from its phase per period, and the weight Z(n) = Σ_{j′}\|A_{j′}(n)\|². Two copies are compared; no observer reads it.
- **Excess charge through cuts** (paths): the charge to the right of each pair boundary in the triplet copy minus the medium copy, from the labels (by Gauss equal to the link reading plus the fixed exterior).

### Parts, preparations and criteria

**(a) Charged weak flip.** Paths of L = 241 homes with the flip at x₀ = 120: a lower among uppers and the reverse, an upper among lowers. Field preparations V (all links 0) and T_F with F ∈ {0, 1, −1}. Price on and price off. Counts: 110 with the price off (inside the light cone), 480 with the price on (960 for F = −1). A tree with root degree 3 and depth 9 (1,534 homes), the flip at the root, V preparation, price on and off, 24 counts. Rings L = 16, 32, 64, 128, price off.

| Id | Criterion | Control that could fail |
|---|---|---|
| A1 | The vectorized update equals `Sector.evolve` to 10⁻¹² on every small case: paths of 9 homes (both media, V, T₀, T₁), a colour flip, a lone colour among vacancies, a tree of 10 homes, chains of 3 and 4 strict pairs with each triplet, counts 1–10 | Any error in words, links, layers or blocks |
| A2 | Blank: a uniform medium with no flip keeps its launch word with probability 1 at every count, on path and tree, price on and off | A wrong identical-label block |
| A3 | Ring eigenphases equal Ω∓(K) to 10⁻¹² at every allowed K and every L; K = 0 gap below 10⁻¹²; fitted finite-size exponent of the lowest nonzero quasi-energy over L = 32, 64, 128 equal to 2 within 0.1 | A-cont and A-lin predict other values |
| A3c | Supplied gapped control: a phase Δ = 0.3 rad per count on the flip label. The K = 0 relative quasi-energy must read 2Δ per period to 10⁻¹², at every L | A gap reader that cannot see a shift |
| A4 | Price off: spread speed at count 110 within 3 % of 0.5412; front speed within 8 % of 0.7071. Positive control (supplied full swap, g = π/2): both read 1.000 | A-cont predicts speeds above 1 |
| A5 | T preparations: period within 3 % of 2π/\|σ_F\| for F = 0, 1, −1 (A-tilt). A-half is read if it lies within 3 % of π/\|σ_F\|. Positive control: a supplied continuous-time tilted chain (hopping ¼, tilt 1/12, exact period 24π) must read within 1 % | Period reader on a known period |
| A6 | V preparation: max rms displacement over 480 counts ≤ 18.85 links and P(\|x − x₀\| > 25) < 10⁻⁶ at every count (A-conf). Price off excludes A-conf on the same reader (rms ≥ 50 at count 110) | A-free-on |
| A7 | Gauss cut equals the occupancy summed beyond the link to 10⁻¹² at every link and count (path and tree) | A wrong link history |
| A8 | Upper among lowers equals lower among uppers to 10⁻¹² in occupancy, V and T₀ | Charges entering asymmetrically |

Reported without a criterion: the tree's depth profile, front and return probability; the dragged price; the return probability on the path; the V preparation's frequency content.

**(b) Triplets in chains of strict pairs.** Each pair is the connected singlet of `weak_currents` part (c) with seam reference 0: (\|u,l,3⟩ − \|l,u,0⟩)/√2. Bridges start at 0. One pair (the middle one, j₀ = ⌊N/2⌋) is replaced by a triplet: m = +1 (\|u,u⟩, link 0), m = 0 ((\|u,l,3⟩ + \|l,u,0⟩)/√2, the dressed triplet of `weak_currents`), m = −1 (\|l,l⟩, link 0). Each copy's exterior is fixed by Gauss from its own launch. Paths of N = 6, 8, 10 pairs, price on and off, 120 counts. Rings of N = 6, 8, 10 pairs, price off, 120 counts. Bridge variants: the law (g_b = g), parked bridges (supplied: never active), weak bridges g_b = g/8 (supplied).

| Id | Criterion | Control that could fail |
|---|---|---|
| B1 | Parked: w_s = 1 and the triplet amplitude A_{j₀} has relative quasi-energy −2g per period to 10⁻¹², all N | The contact gap reader |
| B2 | Weak bridges: w_s ≥ 0.9 at every count; W_far ≤ 0.15 at every count; band centre within 0.05 of −2g per period and bandwidth within 30 % of 2g_b, at N = 10 | Positive control of the triplet readers |
| B3 | Law: B-melt (w_s < 0.75 at count 2 and < 0.9 for counts 2–120) | A stationary medium |
| B4 | Law: B-whole if W_far ≤ 0.15 at every count up to 120; B-walls if W_far ≥ 0.35 at some count ≤ 2N; otherwise undecided. Read at N = 10 on the ring and on the path, price off and on | B2 reads B-whole on the same reader |
| B5 | Sum rule Σ_{r≥1} g(r, n) = 1 for m = ±1 at every count to 10⁻¹⁰, price on and off. Price off: g for m = +1 equals g for m = −1, and A for m = 0 equals A for m = +1, to 10⁻¹⁰ | Label conservation, SU(2) with the price off |
| B6 | Static two-wall control (supplied): an ideal two-wall state with walls 3, 5 and 7 pairs apart reads g(1) = ½ and g(d) = ½, so W_far = ½ for d ≥ 4 | The reader can see separated walls |
| B7 | Splitting by the price: with the price on, the m = +1, 0 and −1 copies give different excess readings (largest difference above 10⁻³); with the price off m = +1 and m = −1 agree to 10⁻¹⁰ | Price-off symmetry |

Reported: the excess charge through cuts for m = ±1 (total ±e, its spread and front), the relative quasi-energy and Z(n) of the law at N = 6, 8, 10 (finite-size scaling of the gap reading), the dragged price per m.

**(c) Colour flip.** Colour 2 in a colour-1 medium: path of 241 homes, price on (registered); rings of 16–128 homes. Lone colour 2 among vacancies on the same path, V preparation, price on and off.

| Id | Criterion | Control that could fail |
|---|---|---|
| C1 | Colour-flip occupancy with the price on equals the weak flip with the price off to 10⁻¹² | Equal charges, common price |
| C2 | Ring eigenphases equal Ω∓(K) to 10⁻¹² and the K = 0 quasi-energy is 0 with the price on; the global generator Σ_x \|2⟩⟨1\|_x commutes with the one-period update to 10⁻¹² on rings and paths | Declared colour symmetry |
| C3 | Price off: lone colour among vacancies equals the colour flip in occupancy to 10⁻¹² (C-motion). Price on: they differ by more than 10⁻⁶ in occupancy at count 110, and the charge reader differs (+e/3 against 0) | C-motion would fail if the lone colour moved differently with the price off |
| C4 | Finite-size exponent 2 within 0.1 (A-lin, the face-field form, excluded on this reader) | As A3 |

The colour content relative to the medium is an off-diagonal generator \|c′⟩⟨1\| of the colour block. Its octet membership is a statement of declared code: the eight traceless generators of u(3) act on the colour block, and two of them, \|2⟩⟨1\| and \|3⟩⟨1\|, create a flip on a colour-1 medium.

**(d) J content.** Characters of 2I on the 120 elements, exact over Q(√5): decompose the traceless part of 2⊗2 and 2′⊗2′ (weak flip), Sym²(2) and Sym²(2′) (triplet over the singlet), the traceless part of 3⊗3 and 3′⊗3′ (colour flip), and 2′⊗3 and 2⊗3′ (a weak label in a colour medium). Give the lowest j of each irrep from the subduction table and z = χ(−1)/dim. Criterion D1: the decompositions equal the predictions above. Declared code under premise (i) or (ii).

**(e) Archived media.** Bounded reads of the two 65,536-row windows used by `sm_sort` and `group_release` (rows 0 and 295,974,993), with the window hashes checked against `markers.json`. Core homes are labelled by settled load and charge: vacancy (0, 0), colour (1, +1), upper (1, 0), lower (1, −3), double (2, −3). Bridges are enrolled contacts with both ends core and inside the window (`markers.Window.edge`).

- E1: connected clusters of uppers, of lowers, of colour singles, and of one derived colour, along enrolled bridges; size histogram; largest; longest shortest path inside each cluster; clusters touching the window edge are flagged (their size is a lower bound).
- E2: for each lower, the number of uppers in the upper clusters adjacent to it; the same for an upper among lowers and a colour single among one-colour clusters of another colour.
- E3: chains of strict pairs: pairs linked by quiet bridges; the number of pairs per component; the largest; whether the component is a path.
- E4: every strict pair reads one upper and one lower (0 and −3); this check could fail.

Prediction: no archived uniform cluster holds a path of 19 homes, the V-string confinement length of the charged flip, and no chain exceeds 8 pairs. An archived medium supports a medium-wave reading only up to its own size; the link between a prepared medium and an archived one is its size and its labels, both read here.

### Controls, summarized

Blank media (A2); supplied gapped control (A3c); supplied full swap (A4); supplied tilted chain (A5); price-off variants (A, B, C); parked and weak bridges (B1, B2); static two-wall state (B6); lone colour among vacancies (C3); finite-size scaling of every gap over at least three sizes (rings L = 32, 64, 128 for the flip; N = 6, 8, 10 for the triplet); momentum resolution over four ring lengths (A3, C2).

### Premise table

| Premise | Class |
|---|---|
| Labels, charges, swap, g = π/4, price E²/108, layer rule, trees only | Declared by the law |
| Strict-write singlet phase −½ | Declared code |
| Settled loads and charges, enrolled bridges, strict decisions in the two windows | Recorded in the archive |
| Colour labels of archived singles | Supplied derivation from the shot-0 sampler |
| Every evolved reading on a prepared medium | Calculated on a fresh copy (prepared follow-up, predicted) |
| Media, geometry, priority, initial links, exterior, isolation, alignment, rings, price-off variant | Supplied |
| Parked and weak bridges, full swap, tilted chain, Zeeman phase, ideal two-wall state | Supplied apparatus |
| Medium premise, dictionary premise, frame premises (i) and (ii) | Supplied (level 2a and J only) |
| Frame premise (i): the slow frame is space (weak block 2′, colour block 3). Frame premise (ii): the fast frame is space (weak block 2, colour block 3′). Both as in the note [`spin_isospin`](../spin_isospin/NOTE.md). Chart premise: a content with members at several homes assumes that the charts of those homes identify their frames; the triplet over the singlet spans the two homes of a pair (added after the audit) | Supplied (J only) |

### Levels, scope and provenance

| Reading | Level | Scope | Provenance |
|---|---|---|---|
| Occupancy, spread, return, front | 1 | One observer per home; profiles compare several | Prepared follow-up |
| Gauss cut | 1 | One observer: the home at the cut reading its link | Prepared follow-up |
| Dragged price | 1 | Several observers (every link's end homes) | Prepared follow-up |
| Ring eigenphases, closed forms, finite-size exponents | 1 | No observer | Declared code on a supplied ring |
| Triplet amplitude A, Z(n), relative quasi-energy | 1 | No observer: two copies compared | Prepared follow-up on a supplied ring |
| Pair correlation g(r, n), singlet weight | 1 | Several observers (label records of two homes; the exchange sign needs a calibrated interference reading) | Prepared follow-up |
| Excess charge through cuts | 1 | Several observers | Prepared follow-up |
| Controls | 1 | As their reader | Supplied apparatus |
| J content | 1 (declared code) | No observer | Declared code under a supplied frame premise |
| Archived clusters and chains | 1 | Several observers: each home's own record and bridge records that both ends hold | Archived history (colours: supplied derivation) |
| Names W-like, Z-like, gluon-like, magnon, triplon | 2a | Description | Supplied medium and dictionary premises; not measured |
| Consensus geometry | 2b | Not tested | — |

Corrected after the audit (see "Changes after the audit"). Any reading that combines every home's label at one common count is scoped **several observers on one count**. This covers a spread, rms, front, period, tail weight, tree depth, dragged price, and the comparison of two profiles. "One observer" is kept for one home's own record. Every ring reading is **supplied apparatus (ring, outside the declared tree domain)**: the ring eigenphases, the exponents, the triplet amplitude and the ring runs. The Results tables carry the corrected labels.

### Literature and what it changed

All DOIs were checked against the Crossref API on 14 December 2026 (title, authors, journal, volume, pages, year).

| Reference | DOI | Change to the design |
|---|---|---|
| C. Cedzich et al., "Propagation of Quantum Walks in Electric Fields", PRL 111, 160601 (2013) | [10.1103/PhysRevLett.111.160601](https://doi.org/10.1103/PhysRevLett.111.160601) | Discrete-time walks in a field revive in ways that depend on the field and the cell: added A-half and the long windows |
| M. Genske et al., "Electric Quantum Walks with Individual Atoms", PRL 110, 190601 (2013) | [10.1103/PhysRevLett.110.190601](https://doi.org/10.1103/PhysRevLett.110.190601) | The spread and return readers of a walk in a field |
| G. H. Wannier, Phys. Rev. 117, 432 (1960) | [10.1103/PhysRev.117.432](https://doi.org/10.1103/PhysRev.117.432) | Wannier–Stark ladder: the T preparation as a uniform tilt |
| M. Ben Dahan et al., "Bloch Oscillations of Atoms in an Optical Potential", PRL 76, 4508 (1996) | [10.1103/PhysRevLett.76.4508](https://doi.org/10.1103/PhysRevLett.76.4508) | Period 2π/σ as the observable; positive control on a tilted chain |
| J. Kogut and L. Susskind, PRD 11, 395 (1975) | [10.1103/PhysRevD.11.395](https://doi.org/10.1103/PhysRevD.11.395) | The E² link term as a string tension per link |
| S. Coleman, "More about the massive Schwinger model", Ann. Phys. 101, 239 (1976) | [10.1016/0003-4916(76)90280-3](https://doi.org/10.1016/0003-4916(76)90280-3) | Charges are free only at a half-integer background: the statement that σ_F never vanishes on the integer grid |
| H. Watanabe and H. Murayama, PRL 108, 251602 (2012) | [10.1103/PhysRevLett.108.251602](https://doi.org/10.1103/PhysRevLett.108.251602) | Goldstone modes of a ferromagnet-like medium are quadratic: the finite-size exponent 2 against 1 |
| T. Fukuhara et al., "Quantum dynamics of a mobile spin impurity", Nat. Phys. 9, 235 (2013) | [10.1038/nphys2561](https://doi.org/10.1038/nphys2561) | Single-flip occupancy and spread as the readers |
| T. Fukuhara et al., "Microscopic observation of magnon bound states and their dynamics", Nature 502, 76 (2013) | [10.1038/nature12541](https://doi.org/10.1038/nature12541) | Pair correlations of two defects as the whole-or-split reader |
| M. Vanicat, L. Zadnik and T. Prosen, "Integrable Trotterization: Local Conservation Laws and Boundary Driving", PRL 121, 030606 (2018) (author and title corrected after the audit) | [10.1103/PhysRevLett.121.030606](https://doi.org/10.1103/PhysRevLett.121.030606) | The chain of strict pairs under uniform g is an integrable brickwork; added the weak-bridge control |
| L. D. Faddeev and L. A. Takhtajan, "What is the spin of a spin wave?", Phys. Lett. A 85, 375 (1981) | [10.1016/0375-9601(81)90335-2](https://doi.org/10.1016/0375-9601(81)90335-2) | Spin-½ walls in uniform chains: alternative B-walls |
| J. des Cloizeaux and J. J. Pearson, Phys. Rev. 128, 2131 (1962) | [10.1103/PhysRev.128.2131](https://doi.org/10.1103/PhysRev.128.2131) | The uniform chain's excitation band, as background for B-walls |
| K. P. Schmidt and G. S. Uhrig, PRL 90, 227204 (2003) | [10.1103/PhysRevLett.90.227204](https://doi.org/10.1103/PhysRevLett.90.227204) | Triplons of dimerized chains: alternative B-whole and the weak-bridge prediction |
| M. Kohno, O. A. Starykh and L. Balents, Nat. Phys. 3, 790 (2007) | [10.1038/nphys749](https://doi.org/10.1038/nphys749) | Spinons against triplons as the decisive distinction |

### Scoring rule

A point is proposed only where a rubric clause is met on the vacancy vacuum, or on an archived medium with its link to the observers' vacuum stated. A reading on a prepared medium whose W-, Z- or gluon-like name rests on the supplied medium premise meets no Source clause. Scores change only through `RANKING.md` after an independent audit.

### Changes after the method, before any computation (14:34 on 14 December 2026)

These fix readers that the method left loose. Nothing had been computed on the law.

1. **Full-swap front.** The supplied full swap moves a flip launched on an even home one link per count to the right and never to the left, so the two-sided average of the front reader would read 0.5 by construction. The control is read on two launches: the right front of a launch at home 120 and the left front of a launch at home 121, averaged. Its spread speed is read on the launch at 120.
2. **Ring eigenphases.** The full flip-sector matrix of one period is projected on each two-home momentum K (two Bloch states per K). The two eigenphases of each 2 × 2 block are compared with Ω∓(K), and the union of all blocks is compared with the eigenphases of the full matrix as a multiset, both to 10⁻¹². With the colour field on (C2) the medium's own phase per period is subtracted.
3. **B6 separations** are home distances d = 3, 5, 7 between the two free labels (one, two and three shifted pairs between them). W_far = ½ is expected for d = 5 and 7; for d = 3 the far weight is 0 by definition of W_far (r ≥ 4).
4. **B7 reader.** "Excess reading" is the singlet-deficit profile δ_j(n) = w_s(j, n)_medium − w_s(j, n)_triplet over pairs j, defined for all three m. The excess charge through cuts is reported beside it and differs between m by construction (+e, 0, −e).
5. **Vector form.** g_vec(r, n) = ½ Σ over ordered pairs at distance r of [⟨s·s⟩_triplet − ⟨s·s⟩_medium], so that Σ_r g_vec = S(S + 1)/2 = 1. It is read at counts 0, 10, 20, 40, 60 and 120 for the law at N = 10 on the ring with the price off.
6. **Relative quasi-energy from A.** A(K, n) = Σ_{j′} e^{−iKj′}A_{j′}(n); Ω(K) = −arg Σ_p A(K, p + 1)A(K, p)* over periods p (an amplitude-weighted phase per period). Band centre is the mean of Ω(K) over the N momenta, bandwidth max − min.
7. **Domains of B1–B3.** A is defined on rings with the price off, so B1 and the band of B2 are read there; the w_s and W_far parts of B2 are read on the same ring at N = 10. B3 is read on the medium copy at N = 6, 8 and 10, on rings with the price off and on paths with the price off and on.
8. **Colour field.** With links at 0 the colour medium has no price at all, so C1 would hold trivially. C1 is read with links at 0 and with a supplied nonuniform field E_j = (j mod 5) − 2, which makes the price a nonzero constant. C2 uses the same field on the rings. The commutation in C2 is checked on the zero-flip to one-flip and one-flip to two-flip sectors of a 16-home ring and a 16-home path.
9. **A1 price off.** A1 also compares the price-off engine with `Sector` instances whose electric diagonal is set to zero (a supplied variant on the instance; the registered file is not changed).
10. **A2** is read as the zero-flip sector on the 241-home path and the 1,534-home tree.
11. **T preparation of the upper among lowers.** Links behind the flip at F − 3 and ahead at F, so that the tilt is again (9 − 6F)/108 = 1/12 per link at F = 0.
12. **Tree front.** The largest depth whose shell occupancy is at least 10⁻³.
13. **Period reader.** The zero-frequency bin is excluded; the series runs over counts 0 to the last count.

## Results

All readings come from `medium_waves.json`. Matched counts are the layer counts of the registered update on each copy; they are not elapsed time on any observer's clock. The independent check (`check_medium_waves.py`) recomputed every criterion by other constructions: 141 checks, 0 failed. They include the manifest, every research file against the recorded commit, the window hashes, B4 at N = 6, 8 and 10, the medium polarization at counts 1–4 and its closed form. On a heavily shared machine the check took 966 s of wall time (518 s of user time), with a peak memory footprint of 1.30 GB.

**Scopes.** *One observer* is one home's own record: the occupancy of one home, the return probability at the launch home, or the Gauss cut read by the home at a link. *Several observers on one count* combines every home's own label record at one common count. This covers profiles, sums over homes, spreads, fronts, periods, tails, dragged prices and comparisons of two profiles. The alignment of matched counts across homes is supplied, so such a reading is neither a shared record nor a level-2b reading. *Several observers* in the archive means each home's settled record together with the bridge records that both ends hold. *No observer* marks a calculation that no home reads: spectra, two-copy overlaps, closed forms, differences of table entries.

### Criteria after the results

| Id | Verdict | Reading |
|---|---|---|
| A1 | Passed | 34 cases; largest deviation from `Sector.evolve` 1.2 × 10⁻¹⁵ |
| A2 | Passed | Blank media keep their launch word with probability 1 on the path and the tree, price on and off |
| A3 | Passed | Ring blocks equal Ω∓(K) to 1.3 × 10⁻¹⁵ and the full spectrum to 2.7 × 10⁻¹⁵; K = 0 reads 0; exponent 1.991 |
| A3c | Passed | The supplied phase of 0.3 rad per count reads 0.6 rad per period at L = 16, 32, 64, 128 |
| A4 | Passed | Spread speed 0.5412 (prediction 0.5412); front speed 0.7169 (prediction 0.7071, +1.4 %); full swap 1.000 and 1.000 |
| A5 | Passed (A-tilt) | Periods 75.26, 45.21, 226.34 counts against 2π/\|σ_F\| = 75.40, 45.24, 226.19 (−0.19 %, −0.07 %, +0.06 %); A-half (37.70, 22.62, 113.10) excluded; tilted-chain control 75.26 against 24π = 75.40 (−0.19 %). The independent audit reads an exact Wannier–Stark ladder (75.39823, 45.23894, 226.19468 counts); the −0.19 % is a bias of the FFT reader |
| A6 | **Failed on its tail clause** | Max rms 10.22 links over 960 counts (bound 18.85: held); P(\|x − x₀\| > 25) reaches 3.5 × 10⁻⁵ at count 39 (threshold 10⁻⁶: not held); price off rms 59.5 links at count 110 (≥ 50: held) |
| A7 | Passed | Gauss cut equals the occupancy beyond the link exactly (deviation 0) on the path and the tree |
| A8 | Passed | Upper among lowers equals lower among uppers exactly (V, T₀, price off) |
| B1 | Passed | Parked bridges: w_s = 1 (deviation 2 × 10⁻¹⁶); relative quasi-energy −π/2 per period exactly at N = 6, 8, 10 |
| B2 | Passed | Weak bridges, ring N = 10: w_s ≥ 0.986; W_far ≤ 0.133; band centre −1.5660 (prediction −1.5708); bandwidth 0.2055 (prediction 0.1963, +4.6 %) |
| B3 | Passed (B-melt) | w_s at count 2: 0.4375 on every ring, 0.474–0.500 on the paths; at most 0.895 over counts 2–120 |
| B4 | **B-walls** on all three | Declared at N = 10. The first count with W_far ≥ 0.35 is 4 on the ring (price off) and on the path (price off and on), with W_far there 0.496, 0.496 and 0.510; the largest W_far within 2N = 20 counts is 0.59, 0.75 and 1.34. The same runs at N = 6 and 8 are reported beside it: first count 4 on all three geometries, with W_far 0.496, 0.441, 0.520 (N = 6) and 0.496, 0.475, 0.520 (N = 8). With the price on, the reader includes the medium's staggered polarization (±0.0265 at count 1), so the price-on B-walls is the verdict of the declared threshold on that reader. At count 4 it lies beside the price-off readings |
| B5 | Passed | Sum rule to 9 × 10⁻¹⁴; g(m = +1) = g(m = −1) to 1.2 × 10⁻¹⁴; A(m = 0) = A(m = +1) to 1.4 × 10⁻¹⁴ |
| B6 | Passed | Static two-wall state: g(1) = g(d) = ½; W_far = 0, ½, ½ at d = 3, 5, 7 on the ring and the path |
| B7 | Passed | Price on: largest differences of δ_j 0.108 (m = +1 against 0), 0.237 (+1 against −1), 0.138 (0 against −1); price off at most 2.1 × 10⁻¹⁵ |
| C1 | Passed | Colour flip with the price on equals the weak flip with the price off: 0 with links at 0, 1.7 × 10⁻¹⁵ with the supplied field (price constant 4.444 rad per count) |
| C2 | Passed | Ring blocks with the field equal Ω∓(K) to 1.8 × 10⁻¹⁵; K = 0 reads 0; commutation 4.4 × 10⁻¹⁶ (ring) and 4.0 × 10⁻¹⁶ (path) |
| C3 | Passed (C-motion) | Price off: lone colour equals colour flip exactly; price on: occupancy differs by 0.064 at count 110; charge +e/3 against 0 |
| C4 | Passed | Exponent 1.991 |
| D1 | Passed | Decompositions equal the predictions under premises (i) and (ii) |
| E4 | Passed | Every strict pair reads one upper and one lower (2,713 and 1,396 pairs) |
| E prediction (split after the development run, change 4) | Held for one-label clusters and chains; not held for clusters of colour singles of mixed colour | One-label clusters: longest path 7 links, largest 9 homes. Colour singles of any colour: 24 links, 39 homes. Largest chain: 4 pairs. Edge clusters followed by the independent audit stay below these maxima |

A3, A3c, C2 and C4 read supplied rings, outside the declared tree domain, so their readings are supplied apparatus. The rings of A3 and A3c omit the price. The C2 and C4 rings carry the supplied field, whose price is a constant phase. A4 reads the price-omitted variant on the path. B1 and B2 read parked and weak bridges on supplied rings. B3 and B4 read three geometries: supplied rings with the price omitted, paths with the price omitted, and paths under the registered law (price on).

### (a) Charged weak flip

Unless a row says otherwise, the rows read a lower among uppers on the path of 241 homes under the supplied brickwork priority. "Price omitted" marks the supplied variant with the link price set to zero.

| Reading | Value | Level | Scope | Provenance |
|---|---|---|---|---|
| Spread speed at count 110, price off | 0.5412 links per count | 1 | Several observers on one count | Prepared follow-up, price omitted |
| Front speed, price off | 0.7169 links per count | 1 | Several observers on one count | Prepared follow-up, price omitted |
| rms displacement at count 110, price off | 59.53 links | 1 | Several observers on one count | Prepared follow-up, price omitted |
| Return probability at count 110, price off | 0.0029 | 1 | One observer (the launch home) | Prepared follow-up, price omitted |
| Lowest nonzero ring quasi-energy, L = 16, 32, 64, 128 | 0.14698, 0.038069, 0.0096075, 0.0024076 rad per period, equal to arcsin(sin²(2π/L)) | 1 | No observer | Supplied apparatus (ring, outside the declared tree domain), price omitted |
| Finite-size exponent, L = 32, 64, 128 | 1.991 | 1 | No observer | Supplied apparatus (ring), price omitted |
| Period of the spread, T₀, T₁, T₋₁, price on | 75.26, 45.21, 226.34 counts (FFT reader); exact period 2π/\|σ_F\| = 75.39823, 45.23894, 226.19468 counts (independent audit) | 1 | Several observers on one count | Prepared follow-up |
| Max rms, T₀, T₁, T₋₁ | 12.96, 7.79, 38.85 links (480, 480, 960 counts) | 1 | Several observers on one count | Prepared follow-up |
| Max rms, V preparation, 960 counts | 10.22 links | 1 | Several observers on one count | Prepared follow-up |
| Largest weight beyond 19, 25, 30, 38, 45 links, V, 960 counts | 0.031 (count 37); 3.5 × 10⁻⁵ (count 39); 2.3 × 10⁻⁸ (count 38); 7.0 × 10⁻¹¹; 5.6 × 10⁻¹² | 1 | Several observers on one count | Prepared follow-up |
| Spectrum of the spread, V | Largest peak at period 80.58 counts; second peak at 0.0942 rad per count, 0.53 of its height | 1 | Several observers on one count | Prepared follow-up |
| Return probability after launch, V | Between 0.0022 and 0.50 | 1 | One observer (the launch home) | Prepared follow-up |
| Largest dragged price, V, T₀, T₁, T₋₁ | 0.672, 0.292, 0.296, 0.291 rad per count | 1 | Several observers on one count (the end homes of every link) | Prepared follow-up |
| Gauss cut against the occupancy beyond the link | Deviation 0 | 1 | One observer (the home at the cut) | Prepared follow-up |
| Tree front (1,534 homes, depth 9), price on and off | Depth n at count n up to depth 9 | 1 | Several observers on one count | Prepared follow-up (price on); price omitted (off) |
| Tree mean depth at count 16 | 6.42 (price on), 7.65 (price off) | 1 | Several observers on one count | Prepared follow-up (price on); price omitted (off) |
| Tree return probability at count 24 | 0.075 (price on), 0.0041 (price off) | 1 | One observer (the root) | Prepared follow-up (price on); price omitted (off) |
| Tree largest dragged price | 0.535 rad per count (count 16) | 1 | Several observers on one count | Prepared follow-up |
| Full swap; tilted chain; supplied phase on a ring | 1.000 and 1.000; 75.26 against 75.40; 0.6 rad per period | 1 | As their readers | Supplied apparatus |

With the price off, a single flip in a uniform medium moves on the layered band. On the supplied rings the blocks equal Ω∓(K) at every allowed momentum, and the band is gapless at K = 0 and quadratic there (exponent 1.991). On the path the flip spreads at 0.5412 links per count with a front at 0.717.

With the registered price, a charged weak flip (charge ±e relative to its medium) stays bounded on the path of 241 homes. The domains are V, T₀ and T₁ over 480 counts and V and T₋₁ over 960 counts. The bound holds because each step changes a link value and with it the price. Its semiclassical size is the bandwidth over the tilt, (π/2)/|σ_F|, so it scales as 1/|σ_F| and depends on the supplied link preparation: 18.85 links for V and T₀, 11.3 for T₁ and 56.5 for T₋₁. The largest rms readings (10.22, 12.96, 7.79 and 38.85 links) lie below these sizes.

In the T preparations the spread oscillates with period 2π/|σ_F|. The independent audit reads the one-period operator of each T preparation as an exact Wannier–Stark ladder, with spacing 2σ_F per period to 10⁻¹³. A fit with four harmonics gives 75.39823, 45.23894 and 226.19468 counts. The deviation of −0.19 % at F = 0 is therefore a bias of the FFT reader. The reader gives 75.26 on the tilted-chain control, and the audit's reimplementation of it gives 75.2585 on a pure cosine of period 24π over 481 counts.

In the V preparation the rms displacement stays at or below 10.22 links over 960 counts, against 59.5 links at count 110 with the price off. The tail beyond 25 links reaches 3.5 × 10⁻⁵, above the declared threshold, so A6 fails as declared. Beyond 30 links the weight stays below 2.3 × 10⁻⁸, and beyond 38 links below 10⁻¹⁰.

A lone colour (+e/3) among vacancies drags a V string nine times weaker, with a tilt of 1/108 rad per count per link. Its semiclassical turning point therefore lies near (π/2)·108 = 54π ≈ 170 links. That is beyond the ends of this path, which has 120 links on each side of the launch home, so no bound on the e/3 colour is read here. Its rms reaches 55.47 links at count 110 with the price on.

On the tree the front advances one shell per count with the price on and off. With the price on the mean depth trails (6.42 against 7.65 at count 16), and the return probability at count 24 is 18 times larger.

### (b) Triplets in chains of strict pairs

Every row reads chains with seam reference 0, bridges launched at 0 and the supplied priority (pair links, then bridges). Ring rows are supplied apparatus (ring, outside the declared tree domain, price omitted). Path rows with the price off are prepared follow-ups with the price omitted. Path rows with the price on are prepared follow-ups of the registered law.

| Reading | Value | Level | Scope | Provenance |
|---|---|---|---|---|
| w_s at count 2, law, N = 6, 8, 10 | 0.4375 on the rings; 0.500, 0.484, 0.475 on the paths (price off); 0.499, 0.483, 0.474 (price on) | 1 | Several observers on one count (the two homes of each pair; the exchange sign needs a calibrated interference reading) | Rings: supplied apparatus; paths: prepared follow-up |
| Largest w_s over counts 2–120, law | 0.763, 0.607, 0.580 (rings); 0.895, 0.807, 0.767 (paths, price off); 0.554, 0.510, 0.504 (paths, price on) | 1 | Several observers on one count | Rings: supplied apparatus; paths: prepared follow-up |
| First count with W_far ≥ 0.35, and W_far there, law, m = +1, N = 6, 8, 10 | Count 4 on every geometry and N. Rings 0.496, 0.496, 0.496; paths, price off 0.441, 0.475, 0.496; paths, price on 0.520, 0.520, 0.510 | 1 | Several observers on one count | Rings: supplied apparatus; paths: prepared follow-up |
| Largest W_far over 120 counts, law, m = +1, N = 6, 8, 10 | Rings 0.82, 0.83, 0.76; paths, price off 0.79, 0.75, 0.78; paths, price on 1.17, 2.04, 1.70 (the reader includes the medium's polarization) | 1 | Several observers on one count | Rings: supplied apparatus; paths: prepared follow-up |
| W_far at count 1, before any bridge acts, law, path N = 10, m = +1 | −0.0028 (price on); 0 (price off) | 1 | Several observers on one count | Prepared follow-up |
| Largest \|⟨s_z⟩\| over the homes of the medium copy, law, paths N = 6, 8, 10 | Price on: 0.026510 at counts 1 and 2 (staggered: +0.026510 on the first home of each pair, −0.026510 on the second); 0.0737 at counts 3 and 4; 0.14–0.22 at counts 10, 20, 60 and 120. Price off: 0 at every count read | 1 | Several observers on one count (each home's own label mean) | Prepared follow-up |
| ⟨s_z⟩ after one pair gate on the connected singlet, price on | ±0.026509806, equal to the count-1 reading | 1 | No observer | Declared code (closed form of one gate on the two words, priced 1/12 and 0 rad per count) |
| Largest W_far, weak bridges, N = 10, m = +1 | 0.133 (ring), 0.077 (path, price off), 0.074 (path, price on) | 1 | Several observers on one count | Supplied apparatus (weak bridges) |
| w_s, parked bridges, path N = 10, price on | Between 0.989 and 1.000 | 1 | Several observers on one count | Supplied apparatus (parked bridges) |
| Pair correlation, law, path N = 10, price on, m = +1, counts 40–120 | Negative for r ≤ 6, positive for r ≥ 8, largest at r = 13–15 | 1 | Several observers on one count | Prepared follow-up |
| Z(n), law, rings N = 6, 8, 10 | 0.034, 0.063, 0.019 at count 20; 0.043, 0.006, 0.008 at count 120 | 1 | No observer: two copies compared | Supplied apparatus (ring, price omitted) |
| Relative quasi-energy at K = 0, law, rings N = 6, 8, 10 | −0.368, −0.171, −0.098 rad per period | 1 | No observer | Supplied apparatus (ring, price omitted) |
| Relative quasi-energy at K = π, law, rings N = 6, 8, 10 | −2.155, −2.143, −2.159 rad per period | 1 | No observer | Supplied apparatus (ring, price omitted) |
| Z(120), weak bridges, ring N = 10 | 0.951 | 1 | No observer | Supplied apparatus (ring, weak bridges) |
| Vector form, law, ring N = 10, price off | Σ_r g_vec = 1 at counts 0, 10, 20, 40, 60, 120 for every m; equal profiles for the three m | 1 | Several observers on one count | Supplied apparatus (ring, price omitted) |
| Excess charge, total, paths | +e, 0, −e for m = +1, 0, −1 at every count | 1 | Several observers on one count | Prepared follow-up |
| Excess charge front (outermost home with \|Δq\| ≥ 10⁻³ e), path N = 10 | Law: one home per count from count 1, the far end at count 11, price on and off. Weak bridges: the far end at count 41 (price off) and 41–43 (price on) | 1 | Several observers on one count | Law: prepared follow-up; weak bridges: supplied apparatus |
| Excess charge right of the middle cut of the path at count 120, N = 10 (the triplet starts just right of it) | Price off: +0.52 e (m = +1), −0.52 e (m = −1). Price on: +0.75 e (m = +1), −0.07 e (m = −1) | 1 | Several observers on one count | Prepared follow-up |
| Dragged price at count 120, law, path N = 10, price on | Medium copy 3.30; m = +1 2.77; m = 0 2.70; m = −1 2.71 rad per count | 1 | Several observers on one count | Prepared follow-up |

Under the law, with every bridge at g, the chain of strict pairs is not stationary. The mean pair-singlet weight falls to 0.4375 at count 2 on every ring and stays at or below 0.895 over 120 counts (B-melt). A triplet launched on one pair splits into two walls. At N = 6, 8 and 10, W_far passes 0.35 at count 4 on the rings (0.496) and on the paths with the price off (0.441–0.496) and on (0.510–0.520). B4 is declared at N = 10, and the readings at N = 6 and 8 come from the same runs. With the price off W_far reaches 0.75 to 0.83 within 120 counts at every N. On the same reader the weak-bridge control stays at or below 0.133 (B-whole), and the static two-wall state reads ½, so the reader separates the two outcomes. The overlap Z(n) of the triplet copy with the evolved medium carrying the triplet falls to 0.02–0.06 by count 20. The magnitude of the relative quasi-energy at K = 0 falls with N (0.368, 0.171, 0.098 rad per period). With Z this small it is a reading of the two-copy overlap, not of a whole triplet band. With parked bridges the contact gap of −2g per period holds exactly. With weak bridges the triplet band is centred at −1.566 rad per period with width 0.205, within 5 % of the first-order prediction.

With the price on the three triplets separate. Their singlet-deficit profiles differ by up to 0.237. The +e of m = +1 stays mostly right of the middle cut (+0.75 e at count 120) and the −e of m = −1 mostly left of it (−0.07 e right of the cut), against ±0.52 e with the price off. The direction of this drift follows the supplied seam reference (the prepared strict link read as 0), which the preparation supplies and the law does not select. With the price on even parked bridges leave the singlet slightly unsteady (w_s down to 0.989): its two words carry different link prices (1/12 and 0 rad per count).

The same price difference polarizes the medium, and g(r, n) is not a connected correlation. One pair gate leaves every home of the medium copy with ⟨s_z⟩ = ±0.0265, staggered along the chain. The closed form of one gate on the two words gives 0.026509806, equal to the reading at count 1. The polarization grows to 0.074 by count 3 and lies between 0.14 and 0.22 at counts 10, 20, 60 and 120. With the price off it is 0 at every count read. Its sign follows the supplied seam reference.

Products of these means enter g. On the 10-pair path W_far already reads −0.0028 at count 1, before any bridge has acted. Later the price-on pair correlation turns negative at short range and is largest at separations of 13 to 15 homes on the 20-home path, and W_far reaches 1.17, 2.04 and 1.70 at N = 6, 8 and 10, above the sum rule's total of 1. The static two-wall state of B6 has no negative weight. At count 4 the price-on readings (0.510–0.520) lie beside the price-off readings (0.441–0.496), so the split by count 4 holds with the price on. The later price-on readings are not two-wall readings. A connected correlation would separate the two contributions; it was not computed.

### (c) Colour flip

| Reading | Value | Level | Scope | Provenance |
|---|---|---|---|---|
| Colour flip with the price on against the weak flip with the price off (path of 241 homes) | 0 with links at 0; 1.7 × 10⁻¹⁵ with the supplied field (price constant 4.444 rad per count) | 1 | Several observers on one count | Prepared follow-up (the weak flip: price omitted) |
| Largest Gauss-cut crossing of the colour flip, links at 0 and with the field | 0 at every link and count | 1 | One observer (the home at the cut) | Prepared follow-up |
| Ring blocks with the field; K = 0 | Ω∓(K) to 1.8 × 10⁻¹⁵; 0 | 1 | No observer | Supplied apparatus (ring, outside the declared tree domain). The supplied field (j mod 5) − 2 makes the price a constant phase, the same for every word: 0.315, 0.602, 1.167 and 2.361 rad per count at L = 16, 32, 64 and 128, subtracted as the medium's own phase |
| Commutation of Σ_x \|2⟩⟨1\|_x with one period (16 homes, with the field) | 4.4 × 10⁻¹⁶ (ring), 4.0 × 10⁻¹⁶ (path) | 1 | No observer | Ring: supplied apparatus; path: declared code |
| Finite-size exponent, rings with the field | 1.991 | 1 | No observer | Supplied apparatus (ring, constant price) |
| Lone colour among vacancies against the colour flip | 0 (price off); 0.064 at count 110 (price on) | 1 | Several observers on one count | Prepared follow-up (price off: price omitted) |
| rms of the lone colour at count 110 | 55.47 links (price on), 59.53 (price off) | 1 | Several observers on one count | Prepared follow-up (price off: price omitted) |
| Largest Gauss-cut crossing of the lone colour | 0.75 (price on and off) | 1 | One observer (the home at the cut) | Prepared follow-up |
| Dragged price of the lone colour at count 110, price on | 0.448 rad per count | 1 | Several observers on one count | Prepared follow-up |
| Charge relative to the medium | Colour flip 0; lone colour +e/3; lower among uppers −e | 1 | No observer (a difference of charge-table entries) | Declared code |

The colour flip is the only prepared excitation here whose motion with the registered price equals the free layered band. Its two labels carry equal charge, so no link value changes. On the 241-home path its occupancy equals the price-off weak flip to 10⁻¹⁵, and the Gauss cut at every link reads no crossing. On the supplied rings with the field its price is a constant phase: it is gapless at K = 0 with exponent 1.991. It spreads at 0.5412 links per count. With the price off it moves exactly as one colour label among vacancies (C-motion). With the price on the lone colour carries +e/3, drags a price of 0.448 rad per count at count 110 and spreads less (rms 55.5 against 59.5 links). Relative to its medium the colour flip carries charge 0. That is a difference of table entries, and the observer reading behind it is the Gauss cut, which never reads a crossing.

### (d) J content

The frame premises are those of the note [`spin_isospin`](../spin_isospin/NOTE.md). Premise (i): the slow frame is space, so the weak block is 2′ and the colour block 3. Premise (ii): the fast frame is space, so the weak block is 2 and the colour block 3′. The triplet over the singlet spans the two homes of a pair, so its row also rests on the chart premise of that note: a content with members at several homes assumes that the charts of those homes identify their frames. The other rows act on one home.

| Object | Premise (i): weak 2′, colour 3 | Premise (ii): weak 2, colour 3′ | Level | Scope | Provenance |
|---|---|---|---|---|---|
| Weak flip, traceless part of End(weak) | 3′ (j = 3), z = +1 | 3 (j = 1), z = +1 | 1 (declared code) | No observer | Declared code under a supplied frame premise |
| Triplet over the singlet, Sym² | 3′ (j = 3), z = +1 | 3 (j = 1), z = +1 | 1 (declared code) | No observer | Declared code under a supplied frame premise and the supplied chart premise |
| Colour flip, traceless part of End(colour) | 3 ⊕ 5 (j = 1 and 2), z = +1 | 3′ ⊕ 5 (j = 3 and 2), z = +1 | 1 (declared code) | No observer | Declared code under a supplied frame premise |
| Weak label in a colour medium | 6 (j = 5/2), z = −1 | 6 (j = 5/2), z = −1 | 1 (declared code) | No observer | Declared code under a supplied frame premise |

Lowest j of each irrep from the subduction table: 1 → 0, 2 → ½, 3 → 1, 4 → 3/2, 5 → 2, 6 → 5/2, 3′ → 3, 4′ → 3, 2′ → 7/2. Under either premise the weak flip and the triplet carry the same three-dimensional irrep, and the colour flip carries the other one together with 5. No premise gives all three objects a single j = 1 irrep. Under (ii) the weak objects read j = 1 and the colour flip j = 3 and 2. Under (i) the weak objects read j = 3 and the colour flip j = 1 and 2.

### (e) Archived media

| Reading | Window at row 0 | Window at row 295,974,993 | Level | Scope | Provenance |
|---|---|---|---|---|---|
| Core homes | 65,536 | 33,376 | 1 | Several observers | Archived history |
| Settled vacancy, colour, upper, lower, double | 6,453; 28,398; 12,132; 12,006; 6,547 | 3,327; 14,256; 6,245; 6,187; 3,361 | 1 | Several observers (every home's settled record in the window) | Archived history |
| Enrolled bridges, strict and quiet | 2,713 and 83,460 | 1,396 and 42,031 | 1 | Two observers per bridge (both ends hold the record) | Archived history |
| Upper clusters: largest size; longest path | 9 homes; 7 links | 6 homes; 5 links | 1 | Several observers | Archived history |
| Lower clusters | 7 homes; 5 links | 7 homes; 6 links (8 homes; 6 links when followed beyond the window, independent audit) | 1 | Several observers | Archived history |
| One-colour clusters | 8 homes; 7 links | 7 homes; 6 links | 1 | Several observers | Archived history, colours by supplied derivation |
| Clusters of colour singles of any colour | 39 homes; 24 links (4 clusters hold a path of 19 homes) | 32 homes; 21 links (2 clusters) | 1 | Several observers | Archived history |
| Largest medium next to a lower among uppers, an upper among lowers, a colour single among one other colour (inside the window; not followed beyond it) | 10, 8, 9 homes | 10, 10, 9 homes | 1 | Several observers | Archived history |
| Longest free run next to such a flip (inside the window) | 8, 6, 8 links | 6, 7, 7 links | 1 | Several observers | Archived history |
| Chains of 1, 2, 3, 4 strict pairs | 2,244; 177; 33; 4 | 1,146; 97; 16; 2 | 1 | Several observers | Archived history |
| Strict pairs that are not one upper and one lower | 0 of 2,713 | 0 of 1,396 | 1 | Two observers per pair | Archived history |
| Held singles whose archived shot charge equals the settled charge | 47,087 of 47,087 | 23,864 of 23,864 | 1 | Several observers (every held single's own records) | Archived history |
| Clusters flagged because they touch a slot outside the window (or, in the second window, a non-core neighbour) | One-label classes 101–136 each; colour singles of any colour 296 | One-label classes 124–165 each; colour singles of any colour 358 | 1 | Several observers | Archived history |
| Clusters and chains that touch a slot outside the window, followed through the archive (independent audit, 6,473 bounded single-row reads) | One-label: largest 7 homes, longest path 6 links; colour singles of any colour: 23 homes, 15 links; 43 chains, largest 2 pairs | One-label: largest 8 homes, longest path 6 links; colour singles of any colour: 22 homes, 16 links; 32 chains, largest 2 pairs | 1 | Several observers | Archived history, read by the audit |

No one-label cluster in either window holds a path longer than 7 links, and the largest holds 9 homes. Chains of strict pairs hold at most 4 pairs. Clusters of colour singles of mixed colours reach 39 homes and 24 links. They are not uniform media for the colour flip, which needs one colour.

The script flags the clusters that touch a slot outside the window (or, in the second window, a non-core neighbour), and their in-window sizes are lower bounds. It flags no chain and follows nothing beyond the window. The independent audit followed every cluster and chain that touches a slot outside the window through the archive. A non-core home carries no label, so no cluster continues through it. In the first window 8 to 20 clusters per one-label class grow beyond the window, and in the second 9 to 19. None exceeds the maxima read inside the windows. The largest extended one-label cluster holds 8 homes, with a longest path of 6 links. The largest extended chain holds 2 pairs. Extended clusters of colour singles of any colour reach at most 23 homes and 16 links. The maxima of 9 homes, 7 links and 4 pairs therefore hold beyond the windows. Two classes grow past their own in-window values: the lower clusters of the second window (8 homes against 7) and the colour-1 clusters of the first window (a path of 6 links against 5). The media next to a flip (E2) were not followed. Their sizes (at most 10 homes, free runs up to 8 links) are limited to the windows.

Every prepared medium here (241 homes, 1,534 homes, 6 to 10 pairs) is larger than every archived uniform medium. A free colour flip at 0.5412 links per count crosses the longest one-colour cluster (7 links) in about 13 counts.

## What this establishes

Level 1, on prepared follow-ups (predicted, not recorded) under the registered v4 exchange with the supplied brickwork priority, and on supplied rings where stated:

1. A single flip in a uniform medium moves on the layered band when no link value enters. Two kinds of reading support this. On the path of 241 homes with the price omitted (a supplied variant), the spread speed is 0.5412 and the front speed 0.717 links per count. On supplied rings of 16–128 homes, outside the declared tree domain, the band is gapless and quadratic at K = 0. That is a finite implication of the declared gate on a supplied ring.
2. With the registered price a charged weak flip, of charge ±e relative to its medium, stays bounded on the path of 241 homes. The domain is 480 counts in the V, T₀ and T₁ preparations and 960 counts in V and T₋₁. Its spread oscillates with period 2π/|σ_F| in the T preparations, and its rms stays at or below 10.22 links in the V preparation. The semiclassical size of the bound is (π/2)/|σ_F|, so it scales as 1/|σ_F| and depends on the supplied link preparation: 18.85 links for V and T₀, 11.3 for T₁ and 56.5 for T₋₁. A lone colour of charge +e/3 drags a string of tilt 1/108 and turns only near 170 links, beyond the ends of this path.
3. A colour flip in a one-colour medium moves on the free layered band with the registered price and carries charge 0 relative to the medium. On the 241-home path this holds with links at 0 and with the supplied field. With the price off it is the motion of one colour label.
4. In a chain of strict pairs under the law the medium itself melts, and a triplet replacing one singlet splits into two walls within 4 counts on the declared threshold W_far ≥ 0.35. The domain is 6, 8 and 10 strict pairs, supplied rings with the price off, and paths with the price off and on. The seam reference is 0, the bridges are launched at 0, and the runs last 120 counts. With the price on the medium carries its own staggered polarization (±0.0265 at count 1, 0.074 by count 3), which the two-wall reader includes. At count 4 the price-on reading lies beside the price-off readings, so the split holds there. The later price-on readings (up to 2.04) are not two-wall readings.

Level 1, archived history: in the two windows of shot 0, uniform media hold at most 9 homes and chains of strict pairs at most 4 pairs. These maxima also hold where the independent audit followed the edge clusters through the archive. Media next to a flip hold at most 10 homes inside the windows; they were not followed beyond them.

Declared code under a supplied frame premise: the J content in the table of part (d).

## What this does not establish

- No W-, Z- or gluon-like excitation of the observers' vacuum. Every such name rests on the supplied medium premise. The vacuum of the specification is the vacancy, and no W-, Z- or gluon-like excitation of the vacancy is read here.
- No level-2a field reading. The names W-like, Z-like and gluon-like are descriptions under the medium and dictionary premises, not measurements.
- Nothing at level 2b.
- No recorded medium wave. Every evolved reading is a prepared follow-up or supplied apparatus. The archive supplies sizes and labels of media, and its uniform media are smaller than the prepared ones.
- No spin reading. The J content is declared code under premise (i) or (ii).
- Rings lie outside the declared tree domain. Every ring reading is supplied apparatus. The price is omitted on every ring except the C2 colour rings, where it is a constant phase.
- No connected two-wall correlation with the price on. The two-wall reader includes the polarization of the medium, so the price-on chain readings after count 4 are not two-wall readings.

## Alternatives excluded on these readers

| Alternative | Reader that excludes it | Domain |
|---|---|---|
| A-cont | Ring eigenphases equal Ω∓(K) | Supplied rings of 16–128 homes (outside the declared tree domain), brickwork priority, price off |
| A-lin | Finite-size exponent 1.991 | Supplied rings of 32–128 homes, brickwork priority, price off; colour flip on the same rings with the supplied field (constant price) |
| A-free-on | rms at most 10.22 (V) and 7.79–38.85 links (T) against 59.53 free | Lower among uppers (charge −e relative to the medium; the upper among lowers equal by A8), path of 241 homes, registered update with the supplied brickwork priority, price on, 480 counts (V, T₀, T₁) and 960 counts (V, T₋₁) |
| A-half | Periods at 2π/\|σ_F\|, not π/\|σ_F\| | Lower among uppers, T₀, T₁ and T₋₁ preparations, path of 241 homes, registered update with the supplied brickwork priority, price on, 480 counts (960 for T₋₁) |
| A-conf in its declared form (rms at most 18.85 links and P(\|x − x₀\| > 25) below 10⁻⁶ at every count) | The tail beyond 25 links reaches 3.5 × 10⁻⁵ at count 39, above the threshold of 10⁻⁶; the rms clause holds (10.22) | Lower among uppers, V preparation, path of 241 homes, registered update with the supplied brickwork priority, price on, 960 counts |
| B-whole under the law | W_far ≥ 0.35 from count 4 at N = 6, 8 and 10; 0.75–2.04 within 120 counts | Chains of 6, 8 and 10 strict pairs, supplied priority (pair links, then bridges), seam reference 0, bridges launched at 0, 120 counts; supplied rings with the price off, paths with the price off and on. With the price on the reader includes the medium's polarization, and the split holds at count 4 |
| A stationary chain of strict pairs under the law | w_s 0.4375–0.500 at count 2 | Same |
| A colour flip that moves otherwise than one colour label with the price off | Occupancy equal to the lone colour exactly | Path of 241 homes, supplied brickwork priority, price off, 110 counts |

Each exclusion holds for its reader and domain only.

## Scoring proposal

No points are proposed. The Source clause of `RANKING.md` asks that "A freely settled source or addressed region has a target-compatible material branch, charge or field signature". The W-, Z- and gluon-like quantum numbers here belong to excitations of prepared media, and their names rest on the supplied medium premise. The archived uniform media are smaller than every prepared medium (at most 9 homes; chains of at most 4 pairs). The scoring rule written before computing therefore gives no point. Scores change only through `RANKING.md` after an independent audit.

## Open questions

1. Which observer records would link a matter medium to the observers' effective vacuum? Under the specification the vacuum is the vacancy, and this note supplies the link as the medium premise.
2. Do larger uniform media or longer chains of strict pairs occur in other windows, shots or cuts? Two windows of shot 0 were read.
3. Does each wall of a split triplet carry half of its charge? The middle cut reads about ±½ e with the price off, which a symmetric spread of one whole excitation also gives. A cut reader conditioned on the wall positions would separate the two.
4. Which link field does a freely settled medium carry? The charged-flip readings depend on it (V against T), and the drift of the triplet charges with the price on follows the supplied seam reference.

## Changes during and after the development runs (14:36 to 15:35 on 14 December 2026)

1. **Ring multiset.** The first development run compared rounded phases and read 5 × 10⁻¹³. The comparison now uses unrounded phases (largest deviation 3.6 × 10⁻¹⁵).
2. **Excess charge.** Its spread was replaced by its signed second moment and its front. The signed second moment can be negative, so its square root is undefined.
3. **Tails.** A6 failed on its tail clause in the development run. The weight beyond 19, 25, 30, 38 and 45 links was then added for every preparation, and the V preparation was also run over 960 counts. A6, its threshold and its verdict were kept.
4. **E prediction.** The method's prediction concerns uniform clusters. The development run showed clusters of colour singles of mixed colour up to 39 homes. The prediction is now reported for one-label clusters (uppers, lowers, each colour) and separately for colour singles of any colour. This split was made after the development run.
5. **Two fixes that change no reader.** The blank criterion compared a level label with a number; it now reads only the probability entries. The B5 sum rule is stored as its largest deviation per copy instead of a series.
6. **Smoke tests.** The full script with chains of 8 pairs only, and the check on its JSON for parts (a), (c), (d) and (e), computed every criterion with 0 failed checks. A smoke test with chains of 6 pairs stopped in B6, whose largest separation (7 homes) does not fit a 12-home ring. B6 runs on the largest chain, and the recorded run uses 6, 8 and 10 pairs as declared.
7. **Reproduction.** The research checkout and the archive are read from `RER` and `SOURCE`, and input hashes are recorded by repository-relative names.
8. **Research commit.** Two recorded runs differed only in `rer_commit` because the checkout moved between them, with every imported research file unchanged. The script now records the commit `647235b1b38789eafdd6702a1c756e0f64c7e5a5` and requires every imported research file to be byte-identical to its blob at that commit. The check repeats the comparison. The SciPy version was added to `environment`.
9. **Marks on the criteria.** Every criterion entry in the JSON now carries the level, scope and provenance of the readings it uses, and the strict pair carries its own (declared code, with the seam reference supplied). No reading or verdict changed.

## Changes after the audit (14 December 2026)

An independent audit confirmed the readings with corrections. Its verdict was "confirmed with corrections", with no blocker and no change to a reading or a verdict. Every numeric value of the earlier JSON is unchanged in the new one: 66,343 shared entries, and the colour-ring entries moved with equal values. The JSON changed in its marks and gained the new readings listed below.

1. **M1 · Rings.** Rings lie outside the declared tree domain. Every ring reading is now supplied apparatus (ring, outside the declared tree domain), in the NOTE tables and in the JSON. This covers `rings`, A3, A3c, C2, C4, `rings_price_on_field`, `triplet_amplitude_scope` and the ring runs of part (b). Item 1 of "What this establishes" states that "gapless and quadratic at K = 0" comes from supplied rings, as a finite implication of the declared gate. The C2 colour rings do not omit the price: the supplied field makes it a constant phase. The JSON records it per ring (0.315, 0.602, 1.167, 2.361 rad per count).
2. **M2 · Scope.** Readings that combine every home's label at one common count are now scoped "several observers on one count", in the NOTE and in the JSON. These are spreads, rms, fronts, periods, tails, tree depths, dragged prices and comparisons of profiles. "One observer" is kept for the occupancy of one home, the return probability at the launch home or the root, and the Gauss cut. The archived counts of settled labels and held singles are scoped "several observers", like the rest of the archive block.
3. **m1 · The bound.** Item 2 and part (a) now give the charge (±e), the path (241 homes), the brickwork priority and the counts (480 or 960). They state that the bound scales as 1/|σ_F| (18.85, 11.3 and 56.5 links), and that a lone colour of charge e/3 turns only near 170 links, beyond the ends of the path.
4. **m2 · Edge clusters.** The census sentence on edge clusters is replaced by the result of the audit's follow-up through the archive (6,473 bounded single-row reads). The maxima hold. This folder's scripts flag the edge clusters (E1) but flag no chain and follow nothing beyond the windows. The JSON's new `edge_note` says so. The media next to a flip (E2) were not followed and are limited to the windows.
5. **m3 · Polarization.** The JSON records the largest |⟨s_z⟩| of the medium copy at counts 1, 2, 3, 4, 10, 20, 60 and 120 for every chain run, and the profile at count 1 for the price-on runs. It also records the closed form of one pair gate (`b_triplets.medium_polarization_closed_form`). The check recomputes the polarization at counts 1–4 for N = 6, 8 and 10, and derives the closed form independently. The B4 row, part (b), item 4, the exclusions and "What this does not establish" carry the caveat.
6. **m4 · B4 domain.** B4 stays declared at N = 10. `criteria.B4.value.all_N` records, at N = 6, 8 and 10 and on the three geometries, the first count with W_far ≥ 0.35, W_far at that count, the largest within 2N and the largest over 120 counts. The check verifies these at every N. Item 4 carries the domain of the exclusion.
7. **m5 · Exclusions.** Each row names the charge, the path, the brickwork priority, the price and the counts. A-conf names its threshold of 10⁻⁶.
8. **m6 · E prediction.** The results row marks the split after the development run (change 4), and `criteria.E.value.prediction_note` does the same in the JSON.
9. **m7 · JSON marks.** The colour-flip block is marked entry by entry. The names are marked as a description resting on supplied premises. The charge relative to the medium is "no observer, declared code". Its observer reading, the Gauss-cut crossing of 0, has its own row in part (c).
10. **m8 · J premises.** Premises (i) and (ii) are defined in words, with a link to `spin_isospin`. The chart premise of the two-home triplet is in the premise table, in part (d) and in the JSON.
11. **m9 · Citation.** The entry for 10.1103/PhysRevLett.121.030606 now reads M. Vanicat, L. Zadnik and T. Prosen, "Integrable Trotterization: Local Conservation Laws and Boundary Driving".
12. **m10 · Reproduction.** The command exports `RER` and `SOURCE`. Both scripts stop at the start if the imported research modules do not lie under `$RER`.
13. **m11 · Held singles.** The row compares the archived shot charge with the settled charge, and its provenance is archived history only.
14. **m12 · Exact period.** Part (a) and A5 cite the audit's reading of an exact Wannier–Stark ladder (75.39823, 45.23894 and 226.19468 counts). The −0.19 % is therefore a bias of the FFT reader.
15. **Rerun.** Two runs of the corrected script wrote byte-identical JSON, and the check on it reported 141 checks with 0 failed. The 46 new checks cover B4 at N = 6, 8 and 10 (9), the polarization at counts 1–4 on every N and geometry (36), and its closed form (1).
16. **Re-audit.** A second independent reading confirmed every correction, reproduced the new B4 and polarization readings, and found no number changed. Two wording edits followed it, after the runs: the follow-up sentence of part (e) now names the clusters and chains that touch a slot outside the window, and the Method's sentence on colour rings points to change 8 of 14:34, which gives those rings a constant price. No reading changes.
17. **Vacancy sentence.** "What this does not establish" and the scoring reason in the JSON said that no excitation of the vacancy is read here. The lone colour among vacancies (+e/3) is read, so both now say that no W-, Z- or gluon-like excitation of the vacancy is read. Two runs after this fix wrote byte-identical JSON. It differs from the re-audited JSON (SHA-256 `05a95782…`) only in that string and in the recorded hash of `medium_waves.py`. The check reports 141 checks with 0 failed.

## Files and reproduction

| File | Content |
|---|---|
| `NOTE.md` | This note |
| `medium_waves.py` | The experiment: prepared follow-ups, readers, criteria and the archive census |
| `check_medium_waves.py` | Independent recomputation of every criterion by other constructions |
| `medium_waves.json` | Readings with level, scope and provenance, criteria, and the SHA-256 of every input |

    export RER=/path/to/reverse-engineering-reality
    export SOURCE=/path/to/level202-r13952
    PYTHONPATH="$RER" OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 python3 -B medium_waves.py --run "$SOURCE"
    PYTHONPATH="$RER" OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 python3 -B check_medium_waves.py --run "$SOURCE"

Both scripts stop at the start if the imported research modules do not lie under `$RER`.

Python 3.13.7, NumPy 2.3.5, SciPy 1.16.3, SymPy 1.14.0; research commit `647235b1b38789eafdd6702a1c756e0f64c7e5a5`. The two recorded runs ran one after the other on a heavily shared machine. They took 460 s and 569 s of wall time (242 s and 264 s of user time), with peak memory footprints of 0.81 and 0.82 GB. On a lighter load the same computation took 286 s and 289 s side by side, with peak footprints of 0.78 and 0.79 GB. Two runs on the same inputs wrote byte-identical JSON: `medium_waves.json`, SHA-256 `723bc96076be16efecfc98a7c95455753b2f113f02c8c01d36f054ce29cd52f0`.
