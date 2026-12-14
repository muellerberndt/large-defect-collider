# Which archived regions carry the content of a Standard Model boson?

14 December 2026 · law `reciprocal_seam_v4` · cut `level202-r13952` · campaign `20261213-v4-r13952-01` · release `20261203-electric-seams-v1` · seed 2026120202 · electric shot 0 · manifest SHA-256 `da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`

**What this tests.** Level 1, the substrate, on archived history. The census counts connected groups of single homes in the two 65,536-row windows whose label content has the quantum numbers of a minimal content for W⁺, W⁻, W³/Z, a neutral scalar and the gluon, and compares the counts with independent labels. Each home holds its own settled charge and load (one observer). A region is several observers, its homes. A strict repair, a bridge and a booked exchange are shared records of their two homes. Derived colours are supplied. The J content is declared code under a supplied frame premise. Every count is our tally; no observer made it. No protection or persistence under an operation is tested: the census reads one settled cut and applies no operation. Nothing here is a reading at 2a (no detector, clock or effective-field measurement) or at 2b (no agreed history or geometry). A region acquires a particle interpretation only through a demonstrated link to observer readings, and none is shown here.

## Method

Written at 14:05 on 14 December 2026, after the smoke test below and before any count, null, J content or example was computed. Later changes go under dated "Changes after …" sections. The JSON records the SHA-256 of this section, from its heading up to the heading "Results" (`method_sha256`).

Before writing it I read the Collider manual (`docs/LSS/manual.js`), the RER note INTERPRETATION_AND_TERMS (section "What an experiment tests"), the v4 `SPEC.md` and `dynamics.py`, the parent `electric.py`, `REGIONS.md`, `regions.py`, `markers.py`, `audit_sources.py`, the notes and scripts of `weak_currents`, `group_release`, `spin_isospin`, `sm_sort`, `photon_field` and `spin_frame`, the rubric `science/electric_catalogue/RANKING.md`, `BOSONS.md` and the published window tables of `sm_sort.json`. I inspected the window layout without labels: in window 0, 768 of 196,608 slots of core homes lead outside the window, 166,920 are quiet, 23,494 abstained and 5,426 strict; in window 1 (33,376 core homes), 636 lead outside, 572 to non-core homes, 84,062 are quiet, 12,066 abstained and 2,792 strict. I printed the outcomes of `repair_terms(0, 6)` and `repair_terms(6, 0)`. No region, content, null or ball was computed.

### Smoke test of the region reader (supplied inputs, reported before the method)

Two readers enumerate every connected induced k-set of a graph once: ESU (Wernicke 2006), used by the experiment, and a set-growing reader with deduplication, used by the check. On a supplied periodic honeycomb of 8 × 8 homes both give 64, 96, 192, 448 and 1,152 sets for k = 1 … 5, that is 1, 3/2, 3, 7 and 18 per home, the lattice-animal numbers of the honeycomb (trees only, since its shortest cycle has six homes). On the dodecahedron graph both agree with brute force over all subsets (20, 30, 60, 140 and 312, including the twelve pentagons at k = 5). On a supplied random honeycomb subgraph (80 % of the homes, 88 % of the links) they agree at k = 4 and 5 (821 and 1,491 sets). This tests the readers only.

### Question

Which archived regions carry the quantum numbers of a minimal content for each Standard Model boson? How many are there, and how does that compare with independent labels? What J content does each content have under both frame premises?

### Declared code used, verified against the sources

| Piece | Source (RER unless marked) | Check in the script |
|---|---|---|
| Labels 0 vacancy, 1–3 colours, 4 upper, 5 lower; q = (0,1,1,1,0,−3) thirds of e; the double 6 at −3 | `model/candidate_laws/reciprocal_seam_v4/SPEC.md` line 15; `model/candidate_laws/reciprocal_seam/electric.py` line 15 (`CHARGE_THIRDS`) | imported and compared |
| Exchange S_e\|a,b,E⟩ = \|b,a,E+q(b)−q(a)⟩ | SPEC line 17; `electric.py` lines 57–59 (`swap_term`) | every ordered label pair: labels permuted, link changed by q(b) − q(a); swap_term(a, a, E) returns the same word |
| H = ΣE²/108 + gΣ(I − S_e), g = π/4 | SPEC lines 23–24; `model/candidate_laws/reciprocal_seam_v4/dynamics.py` lines 13–14 and 109–115 | RATE = π/4, PHASE_DENOMINATOR = 108 |
| On two weak labels g(I − S) = g/2 − 2g J_a·J_b: triplet 0, singlet 2g | `weak_currents` NOTE (a) A3 | eigenvalues of g(I − SWAP) on {4,5}⊗{4,5} |
| On six labels SWAP = I/6 + ½Σλ⊗λ, a U(6) contact | `weak_currents` NOTE (a) A4 | 35 generalized Gell-Mann matrices, error below 10⁻¹² |
| Layered update; an exchange across r links first appears at count r | SPEC line 42; `dynamics.py` lines 18–28 (`_layers`) | registered `Sector` on paths of r + 1 homes, upper medium, lower at one end, r = 1, 2, 3: zero before count r, nonzero at r |
| Labels conserved; identical labels exchange symmetrically | SPEC line 36 | as above |
| Strict write: a vacancy–double contact settles as one upper and one lower, amplitude −½ on (lower, upper) | `electric.py` lines 46–54 (`repair_terms`) | outcomes of `repair_terms(0, 6)` and `(6, 0)` |
| Held label of a +1 single: 1 + (byte mod 5), byte the first digest byte ≠ 255 of SHA-256("reciprocal-seam-electric-stock\0" ‖ seed ‖ 0 ‖ key ‖ trial) | Collider `science/reciprocal_seam_v4/markers.py` lines 19–25; `group_release.py` lines 45–52 | every held single: initial charge = settled charge = q(label) |
| Orientation of a strict pair: a sign bit of SHA-256 of the two keys | Collider `audit_sources.py` lines 197–205 | not used; null S draws it by a fair coin |
| Locked group G ≅ (U(1)×U(1)×2I)/Z₂, z = (−1)^(weak labels); premise (i) slow frame is space (colour 3, weak 2′), premise (ii) fast frame is space (colour 3′, weak 2) | `spin_isospin` NOTE sections 1–2 | J table recomputed and compared |

The archive stores the charge of a +1 single, not its colour. The colour label is a supplied derivation from the sampler draw. Every colour reading is reported colour-blind beside the derived one.

### Candidate contents (declared code)

| Candidate | Minimal content in singles | Q | Weak isospin | Colour |
|---|---|---|---|---|
| W⁺ | three colours in the colour singlet + two uppers | +e | T = 1, T3 = +1 by content | singlet |
| W⁻ | three colours + two lowers | −e | T = 1, T3 = −1 by content | singlet |
| W³ / Z | three colours + upper + lower in the isospin triplet m = 0 | 0 | T = 1 | singlet |
| Neutral scalar h | three colours + upper + lower in the isospin singlet | 0 | T = 0 | singlet |
| Gluon | three colours in mixed symmetry (octet) + an upper–lower singlet | 0 | 0 | octet |

Among at most five singles each of these label multisets is unique: Q = 0 with Y = 0 forces k = 3 colour singles, one upper and one lower; Q = ±e with T3 = ±1 and Y = 0 forces three colours and two weak labels of one kind. An upper with a lower has its isospin fixed only where a record reads it. The strict pairs read the singlet on the connected reader (`weak_currents` (c)), a reading fixed by the declared phase of the strict write. Elsewhere the census reports "isospin not recorded"; the matter-only (sharp) account gives the product state weight ½ on T = 1, m = 0 and ½ on T = 0.

Added for minimality, written here before any count: a double is declared as the weak determinant, Λ² of the weak block, so it carries T = 0, Y = −1 and Q = −e. Three colour singles with one double have Q = 0, Y = 0 and declared T = 0 on four homes. This content has the quantum numbers of h (colour singlet) and of the gluon (octet) and is smaller than the five-single content. It is counted as a separate family (A2). The vacancy itself has the quantum numbers (1, 0, 0) of h and is the vacuum of the one dictionary; it is no candidate. *Amended after the audit (M2): (1, 0, 0) names the colour singlet with T = 0 and Y = 0, so Q = 0; under both frame premises the J content of the vacancy and of the h content is trivial (j = 0, D2).*

Colour weights. Under the declared preparation each colour single has the reduced state I/3 and the members are independent, so three colour singles sit in the singlet with weight 1/27, in the two octets with 16/27 and in the decuplet with 10/27, whatever the derived colours (`colour_symmetry`, `sm_sort` B). Under the derived (sharp) colours a product |a,b,c⟩ has singlet weight 1/6, octet weight 2/3 and decuplet 1/6 when a, b, c are distinct; 0, 2/3 and 1/3 when two are equal; 0, 0 and 1 when all are equal. Three distinct derived colours are therefore the condition for the colour singlet.

### A · Regions

**A1 · Regions of singles.** In each window the region graph has the core singles (settled load 1) as vertices. Its edges are the contacts between two singles that `Window.edge` (`markers.py` lines 47–83) returns: both ends core and inside the window, reciprocal, certified, enrolled at both ends with equal rank, decision quiet or strict. Abstained contacts and contacts that leave the window or the core are no edges. A region is a set of k singles whose induced subgraph is connected, enumerated once per member set by ESU (k = 4 and 5). Window 0 is rows 0–65,535, window 1 rows 295,974,993–296,040,528, as in `regions.py` and `sm_sort.py`. The windows are disjoint, so every region is counted once.

Labels. A formed half (row byte 2 = 2) is an upper when its settled charge is 0 and a lower when it is −3. A held single (row byte 2 = 1) carries its derived label; the script requires its initial and settled charges to equal the charge of that label.

Tabulation, per window and for both together: the colour-blind content (k colours, u uppers, l lowers); for k = 3 the derived colour pattern (three distinct, two equal, all equal); for the neutral content k = 3, u = l = 1, whether its upper and lower are the two homes of one strict contact inside the region ("strict pair inside", isospin singlet on the connected reader) or not ("isospin not recorded"). Sub-counts: regions with at least one strict pair inside, regions with formed halves, and regions whose two weak members share a booked exchange (the contact joining them is the booked slot of both rows, electric byte 7). A booking between identical labels records a transfer of 0, which every state gives; it carries no isospin reading.

**A2 · Three colours with a double.** Vertices: core singles and core doubles of the window; edges as in A1. Every connected four-set with exactly one double; counted when its three singles are colour singles, split by derived colour pattern.

**A3 · Cross-check with the published paths.** Every path H–A–B–C(–D) of `regions.py`, enumerated with its window hashes and path digests checked against `regions.json`, gives the member sets {H, A, B, C} and {H, A, B, C, D}. Each must be a four- or five-member region of A1. This control could fail if an edge were missed.

### B · Nulls

- **Null P (independent labels, as briefed).** A uniform permutation of the five-valued labels over all singles of the window, held and formed together. The geometry stays fixed: homes, loads, edges, strict contacts and doubles.
- **Null S (the declared preparation).** Labels of held singles are permuted among held singles. Each strict pair inside the window keeps one upper and one lower, with its orientation drawn by a fair coin; a formed half whose partner lies outside the window becomes an upper or a lower by a fair coin. This null holds the declared structure: independent held draws and the declared strict write.
- **Null C (colours only).** The derived colours are permuted among the colour singles of the window; every other label stays. It is the reference for the colour patterns.
- **Seeds.** 256 seeds, 20261214000 … 20261214255. Each draw uses `numpy.random.default_rng([seed, window, null])`. Both windows are shuffled independently and a combined count is the sum of the two windows' counts for the same seed.
- **Statistics.** For each count O, the null mean m and standard deviation s over the 256 seeds. O/E = O/m with error s/m, z = (O − m)/s, and the two-sided empirical p = (1 + #{|N − m| ≥ |O − m|})/257 (Phipson and Smyth 2010). A content counts as **enriched** when z > 3 and **depleted** when z < −3 on the combined windows, and only then. Where s = 0 the count is reported with its empirical p and no z. The number of tests is reported; at 3σ about 0.27 % of tests on a true null cross the line by chance.
- **Colour-shift control.** Derived colours from byte 1 and byte 2 of the same accepted digest, colour = 1 + (byte mod 3) (probabilities 86/256, 85/256, 85/256 for colours 1, 2, 3; the fraction of three distinct colours is 0.222206 against 2/9 = 0.222222 for byte 0; *amended after the audit: 6 · 86 · 85 · 85 / 256³ = 0.222212*). For every k = 3 content the number with three distinct colours is read under bytes 0, 1 and 2 and compared with null C. The derived colours are distinctive only if byte 0 crosses 3σ while bytes 1 and 2 do not.

### C · Medium excitations and chains

**C1 · One home in a uniform neighbourhood.** Graph: all core homes of the window (singles, vacancies, doubles) with the edges of A1. B_r(x) is the set of homes y ≠ x at graph distance at most r from x. The ball is complete when x and every home at distance below r have all three slots as edges. Kinds, for r = 1 and 2:

| Kind | Centre x | Every home of B_r(x) | Content relative to the medium (declared code) |
|---|---|---|---|
| (a) lower among uppers | lower | upper | ΔQ = −e, ΔT3 = −1, ΔY = 0, colour singlet: the W⁻ quantum numbers |
| (b) upper among lowers | upper | lower | ΔQ = +e, ΔT3 = +1, ΔY = 0, colour singlet: the W⁺ quantum numbers |
| (c) colour c among colour c′ | colour single with derived colour c | colour singles of one derived colour c′ ≠ c | ΔQ = 0, ΔT3 = 0, ΔY = 0; the change \|c⟩⟨c′\| is an off-diagonal colour generator, the octet: the gluon quantum numbers |
| (d) weak label among vacancies | upper or lower | vacancy (settled load 0) | upper: ΔQ = 0, ΔT3 = +½, ΔY = −½ (ν, H⁰*); lower: ΔQ = −e, ΔT3 = −½, ΔY = −½ (e_L, H⁻) |
| (e) references | upper, lower, colour c | the same label as the centre | no excitation |

Counted on complete balls (primary) and on every ball with at least one home (secondary), with nulls P and S. Kind (c) uses the derived colours and is also read under bytes 1 and 2.

**C2 · Chains of linked strict repairs.** A repair is a strict contact with both homes in the window core. A bridge is an enrolled quiet contact between homes of two different repairs (the definition of `collective.json`). Groups are the connected components of repairs joined by bridges. A chain is a group whose repairs form a path, including n = 1 (an isolated repair) and n = 2. Rings and branched groups are counted apart. A group is cut when one of its homes has a slot that leaves the window or the core. Counts by length n. Control that could fail: for the uncut groups the fraction of repairs in each shape is compared with the core-wide tally of `collective.json` (degrees and shapes) by a binomial z, which must lie within 3σ. Content: n uppers and n lowers, Q = −ne, T3 = 0, Y = −n, colour singlet relative to a vacancy medium; relative to its prepared double–vacancy pairs ΔQ = 0, ΔT3 = 0, ΔY = 0, with T = 0 per pair on the connected account and weight ½ on T = 1 per pair on the sharp account.

### D · J content

The nine conjugacy classes of 2I by the quaternion half-angle α ∈ {0, π, π/2, π/3, 2π/3, π/5, 3π/5, 2π/5, 4π/5}, sizes 1, 1, 30, 20, 20, 12, 12, 12, 12. Spin-j characters sin((2j+1)α)/sin α in Q(√5); the Galois conjugation √5 → −√5 gives 2′ and 3′. Premise (i): colour block 3, weak block 2′. Premise (ii): colour block 3′, weak block 2. The colour part of a content is the Schur functor S_λ of the colour block (λ ⊢ k, at most three rows; Λ³ = (1,1,1) singlet, (2,1) octet, (3) decuplet), the weak part S_μ of the weak block (μ = (m/2 + T, m/2 − T)). Characters of S_λ by the Jacobi–Trudi determinant, with complete symmetric functions from power sums (Newton) and power sums p_m(g) = χ(g^m). Decomposition into the nine irreps; the lowest continuum j of each irrep from the subduction of spin j ≤ 4. Flags: j = 0 (irrep 1 present), j = 1 (irrep 3 present, labelled relative to the premise's spatial spinor), z = χ(−1)/dim = (−1)^(weak labels).

Rows: every (λ, μ) with |λ| + |μ| ≤ 5 ("singles through five members", 58 rows including the empty content), the double, the candidates (W±: Λ³ ⊗ Sym², W³/Z: Λ³ ⊗ Sym², h: Λ³ ⊗ Λ², gluon: (2,1) ⊗ Λ², and the double variants Λ³ ⊗ det and (2,1) ⊗ det), and the medium operators (SU(2) adjoint Sym²/T = 1; SU(3) adjoint, the octet). Full products V_c^⊗k ⊗ V_w^⊗m are compared with `sm_sort.content_2i`, and the objects of the `spin_isospin` J table with its JSON.

One claim is checked as stated: Λ³(colour) ⊗ Λ²(weak) is the trivial irrep, j = 0, under both premises, because the exterior square of a two-dimensional representation of 2I in SU(2) is its determinant, 1, and Λ³ of the colour block in SO(3) is its determinant, 1. Reported: the lowest j of the octet contents under each premise, and every premise under which the gluon content and the W content do not both carry j = 1.

### E · Examples

For each candidate kind (W⁺, W⁻ and the neutral content without a strict pair, each with three distinct derived colours; the neutral content with a strict pair inside; the gluon-compatible contents with octet weight above 0; three colours with a double; the four medium kinds at r = 1; the longest chains), up to five examples in enumeration order, window 0 first: window, archive rows, native offsets, labels, and every edge inside the region with its two rows, slots, ports and decision.

### Named alternatives and what each predicts

| Alternative | Prediction on these readers |
|---|---|
| Independent labels (held draws independent of geometry, declared strict pairs) | Every count within 3σ of null S. Under null P, deviations only where formed halves or strict pairs enter. Three distinct derived colours in 2/9 of three-colour contents, and the same under bytes 1 and 2 |
| Bound five-member carriers (a W⁺ or W⁻ unit) | W⁺ or W⁻ contents enriched beyond 3σ under both nulls; among them three distinct colours above 2/9 if the carrier is a colour singlet |
| Label–geometry correlation (a sampler or archive artefact) | Deviations under null S on contents without strict pairs; byte 0 colours differing from bytes 1 and 2 |
| Strict pair as isospin singlet (declared) against triplet m = 0 | The connected reader reads the singlet on every strict pair; no record reads the triplet. Not read here; cited from `weak_currents` |
| Frame premise (i) against (ii) | J content differs; no record decides it (`spin_frame`) |

### Criteria, with a control that could fail and a positive control

| Id | Criterion | Control that could fail | Positive control |
|---|---|---|---|
| A1 | Enumeration: ESU equals the check's set-growing reader on both windows (same member sets) | Check recount | Smoke test on supplied graphs (passed above) |
| A3 | Every published path's member set is a region | Missing edges would fail it | — |
| A4 | Labels: every held single has initial = settled = q(derived label) | Any mismatch stops the run | — |
| B1 | Enrichment or depletion of a content only at \|z\| > 3 on the combined windows | Null S: predicted no content beyond 3σ | PC1: under null P the five-member regions with a strict pair inside are enriched in contents with u ≥ 1 and l ≥ 1 beyond 3σ. PC2: planted W⁺ (below) |
| B2 | Colour patterns: byte 0 against null C, bytes 1 and 2 as controls | Bytes 1 and 2 must stay within 3σ | PC2 plants three distinct colours |
| C1 | Medium kinds counted with nulls | Null S | PC3: planted lower-among-uppers balls |
| C2 | Window chains against the core-wide tally, \|z\| ≤ 3 per shape | The tally of `collective.json` | — |
| D1 | J table equals `spin_isospin` objects and `sm_sort.content_2i` full products | Any mismatch | The weak single reads 2 (j = ½) under (ii) and 2′ (j = 7/2) under (i), so the reader separates the premises |
| D2 | Λ³ ⊗ Λ² is trivial under both premises | Computed, not assumed | — |

**PC2 · planted W⁺ (supplied apparatus).** In a copy of each window's labels, relabel n disjoint five-member regions made only of held singles (seeded random order 2026121401, greedily disjoint) as three distinct colours and two uppers; n = round(f × held singles / 5) with f = 0.01, 0.03 and 0.10. Run nulls P and S with the same seeds. The reader passes when at f = 0.10 the W⁺ count and the W⁺ count with three distinct colours are enriched beyond 3σ under both nulls. The z at each f is reported as the sensitivity.

**PC3 · planted medium (supplied apparatus).** In a copy of the labels, choose disjoint complete radius-1 balls of held singles (seeded order 2026121402), 50 in window 0 and 25 in window 1, and set the centre to lower and its three neighbours to upper. Kind (a) at r = 1, complete, must be enriched beyond 3σ under both nulls.

### Premises

| Premise | Class |
|---|---|
| Labels, charges, exchange, g = π/4, factor 1/108, layered update, strict write, held-label sampler, double as Λ² | Declared by the law |
| Settled loads and charges, formed and held status, decisions, enrolment and ranks, neighbours, keys, booked slots | Recorded in the archive |
| Isospin singlet of a strict pair on the connected reader | Declared (`weak_currents` (c): the declared phase of the strict write; the archived analyzer cells follow the producer's declared singlet table) |
| Colour of a +1 single | Supplied (derived from the sampler draw) |
| Colour weights 1/27, 16/27, 10/27 | Declared preparation |
| Frame premise (i) or (ii) | Supplied (`spin_frame` decided no frame from records; the slow frame v follows the declared gluing) |
| Nulls P, S, C, planted controls | Supplied apparatus |
| Calculated on a fresh copy | None: no release is computed here |

### Levels, scope and provenance

| Reading | Level | Scope | Provenance |
|---|---|---|---|
| Settled charge and load of a home | 1 | one observer (the home) | archived history |
| Strict repair, bridge, booked exchange | 1 | shared record (its two homes) | archived history |
| Region content and its count | 1 | several observers compared (the region's homes); the count is our tally | archived history read with declared code |
| Derived colour pattern | 1 | several observers | supplied |
| Isospin of a strict pair | 1 | shared record (both homes and their link) | declared code |
| Null comparisons and planted controls | 1 | several observers | supplied apparatus |
| Medium kinds and chains | 1 | several observers | archived history read with declared code; colours supplied for kind (c) and the colour references (*amended after the audit*) |
| J content | 1 | none (declared code) | declared code under a supplied frame premise |

The JSON carries `level`, `scope` and `provenance` in every block and lists supplied pieces under `supplied_not_an_observer_record`. No reading is 2a or 2b.

### Scoring rule

Points are proposed only; scores change only through `RANKING.md` after an independent audit. Current v4 boson scores: photon 2; gluon, W⁺, W⁻, Z and Higgs 0.

- **W⁺, W⁻, Z · Source.** Proposed only where an archived region carries the content with a recorded isospin-one signature that the singlet cannot give: a record of the region's weak members that reads isospin one. The label content is the candidate site. For W± its T3 = ±1 follows from two recorded labels through declared code and holds for any two same-label weak singles, so it does not separate a W carrier from independent singles. Counts of candidate sites earn no point. An enrichment beyond both nulls would make a content a lead for a recorded isospin test; it would not meet the clause by itself.
- **Gluon and h · Source.** The rubric asks for a target-compatible material branch, charge or field signature of an addressed region. Q = 0 is shared by the vacancy, the upper and every neutral group, so it is not candidate-specific. The colour octet is not recorded (derived colours are supplied, the weights are declared), and the T = 0 of a strict pair or a double is declared. A point needs a recorded colour or isospin reading that separates the content from the vacuum or a colour singlet. *Amended after the audit (M2): this route applies to the gluon only. The declared h content is the trivial representation under both frame premises (Q = T = Y = 0, colour singlet, j = 0), the same as the vacancy, the vacuum of the one dictionary, and a colour or isospin reading reads singlet on both. Quantum numbers alone therefore cannot source an h point. Source for h needs a recorded material branch or field signature of the region that the vacancy medium lacks, such as a line or a response.*
- **Other questions.** The census applies no intervention, receiver or rotation, so it can earn no Receiver, Controlled response, Spin or Species point. Its readers form one design.

### Predictions, written before computing

- A1, A3, A4 pass. W⁺ and W⁻ contents occur by the thousand per window, both counts within 3σ of null S. Their three-distinct fractions are near 2/9 under bytes 0, 1 and 2, all within 3σ of null C.
- Null S: no content beyond 3σ. Null P: the strict-pair regions are enriched in u ≥ 1, l ≥ 1 contents (PC1); other deviations, if any, sit on contents with formed halves.
- PC2 passes at f = 0.10. PC3 passes.
- Medium kinds at r = 1 complete: tens per window for (a) and (b), more for (c), a few for (d), all within 3σ of the nulls; at r = 2 complete about zero.
- Chains: window fractions within 3σ of the core-wide tally.
- J content: h content (Λ³ ⊗ Λ²) trivial under both premises. W and W³/Z content: (i) 3′, lowest j = 3; (ii) 3, j = 1. Octet content: (i) 3 + 5, lowest j = 1; (ii) 3′ + 5, lowest j = 2. No premise gives j = 1 to both the W content and the octet content.
- No point proposed.

### Independent check

`check_boson_census.py` imports nothing from the experiment, from the families or from RER. It reads the window bytes itself (offset seeks, its own decoding of rows, electric bytes, neighbours, reverse slots and core mask), verifies the manifest digest and the window buffer hashes against `markers.json`, derives the held labels with its own SHA-256 loop, decides edges by its own reciprocity, enrolment and decision tests, and enumerates regions by the set-growing reader. It recomputes every observed count and colour split, the strict-pair and booking sub-counts, the byte-1 and byte-2 colours, the medium kinds by its own ball search, the chains by its own grouping, the exact null-P expectations by falling factorials (the experiment's null-P means must lie within four standard errors of them), its own shuffles with a different generator (Python `random`) for the null standard deviations (within a factor 0.8–1.25 of the experiment's), the verdicts from the observed counts and the published null moments, the J table from the 120 explicit unit quaternions with characters by the dual Jacobi–Trudi formula on elementary symmetric functions of the matrices' eigenvalues, every example's membership and edges, the planted controls' verdicts, and the method hash.

## Changes after 14:05, written at 14:20 before any result

These precisions were fixed while writing the script, before any count, null, J content or example was computed. None changes a criterion threshold.

1. **Hash spans.** `method_sha256` covers the Method section from its heading up to the next level-2 heading, the text written at 14:05. This section has its own hash, `changes_sha256`.
2. **Order.** A region is listed by its members' archive rows in ascending order, and regions are sorted lexicographically. "Enumeration order" in E means this order, so any reader reproduces it. The planted controls permute this canonical list: PC2 with `numpy.random.default_rng([2026121401, window])` over the regions made only of held singles, PC3 with `default_rng([2026121402, window])` over the centres (ascending rows) of complete radius-1 balls of held singles, window 0 or 1. In a planted W⁺ region the three lowest rows receive colours 1, 2 and 3 and the two highest rows the upper label.
3. **Null draws.** The generator key is `[seed, window, null]` with P = 1, S = 2, C = 3. Null S draws the permutation of the held labels first, then one coin per strict pair inside the window (pairs in ascending order of their smaller row; coin 0 gives the upper label to the home with the smaller row), then one coin per formed half whose partner lies outside the window (ascending rows; coin 0 gives the upper). The byte-1 and byte-2 colours are read under nulls P, S and C with the same draws as byte 0.
4. **Chains.** A group is also cut when a member has a quiet contact to a formed half whose strict partner lies outside the window core, the window analogue of "a quiet contact to a strict contact with one reporting end" in `collective.json`. The comparison with the core-wide tally uses classes fixed now so that every expected count on the combined windows is at least 5 (checked and reported): bridges per repair 0, 1 and at least 2, binomial in the uncut repairs; group shapes isolated repair, linked pair, chain of 3 and all other groups, binomial in the uncut groups, each group counted once because the repairs of one group are not independent draws. The criterion is \|z\| ≤ 3 per class on the combined windows. Per-shape counts are reported without a criterion.
5. **Medium references.** Kind (e) has four rows: upper among uppers, lower among lowers, colour c among colour c (same derived colour) and, colour-blind, a colour single among colour singles.
6. **Check spreads.** The check draws 256 shuffles of its own and compares standard deviations only where the null mean is at least 20; smaller counts are compared by their mean.
7. **Tests.** The number of tests is the number of (count, null) pairs on the combined windows with s > 0.

**Changes after the code test, 14:28.** A test run with four seeds into the scratch area (not a result; its spreads are meaningless) showed that booked exchanges inside the windows join singles of every label pair, not only an issuer and a vacancy. The booked sub-count of A1 therefore now also lists, for every weak pair of a region that shares a booked exchange, the archived delivery of that booking at both ends (electric byte 3 minus the primary of the booked slot) and its returned value (byte 4), and counts the bookings whose delivery equals the charge difference of the two sharp labels. This is a description of the shared record; no criterion uses it.

## Results

Runs 7 and 8 at 16:21–16:32 on 14 December 2026, side by side, after the edits listed under "Changes for public release" and "Changes after the audit". The two JSON files are byte-identical (SHA-256 `cc26fcd8d9867873273a5817bc7b198eb6e842d98e795846271376ea83204967`). Each run took 11.2 minutes beside the other and at most 0.42 GB; runs 1 and 2 (14:28–14:40, one after the other, before the plants added after the audit) took 5.7 to 6.3 minutes each. Every reading of runs 1 to 6 is unchanged. The independent check, run as documented, passed 121 of 121 comparisons (7.7 minutes, 0.57 GB); its null-P means lie within 2.3 standard errors of the exact expectations and its own shuffles give spreads within 0.8–1.25 of the experiment's on all 220 counts compared. RER stood at commit `9504dd31cd818cd69647cd6e88b526a4bf1396e6`. It moved from `647235b1b38789eafdd6702a1c756e0f64c7e5a5` (read for the Method) through `79a3346`, `36d4f0c`, `3447496` and `56ae4d8` during the work, and `git diff` from `647235b` to `9504dd3` is empty for `SPEC.md`, the interpretation note and every imported RER module, among them `dynamics.py`, `electric.py` and `model/experiments/joined_seam/`. The declared-code block of the JSON reproduces every row of the table in the Method: 245 exchange terms, eigenvalues 0, 0, 0 and π/2 of g(I − S) on two weak labels, the six-label Fierz identity to 3 × 10⁻¹⁶, a lower at the far end of a path of r links with probability below 10⁻²⁰ before count r and 0.50, 0.25 and 0.12 at count r = 1, 2, 3, and the strict write with amplitude +½ on (upper, lower) and −½ on (lower, upper).

Every reading below is level 1. None is a reading at 2a or 2b.

### Windows

Level 1 · one observer per home, tallied here · archived history; held labels read with declared code, colours supplied.

| | Window 0 (rows 0–65,535) | Window 1 (rows 295,974,993–296,040,528) |
|---|---|---|
| Core homes | 65,536 | 33,376 |
| Vacancies, doubles | 6,453, 6,547 | 3,327, 3,361 |
| Singles = held + formed | 52,536 = 47,087 + 5,449 | 26,688 = 23,864 + 2,824 |
| Held labels: colour 1, 2, 3, upper, lower | 9,399, 9,512, 9,487, 9,409, 9,280 | 4,654, 4,768, 4,834, 4,832, 4,776 |
| Formed halves: upper, lower | 2,723, 2,726 | 1,413, 1,411 |
| Strict pairs inside the window | 2,713, each one upper and one lower | 1,396, each one upper and one lower |
| Formed halves whose partner lies outside | 23 | 32 |
| Four- and five-member regions | 123,091 and 220,173 | 61,437 and 109,387 |
| Four-sets of three singles and one double | 68,336 | 33,728 |

The slot layout equals the inspection reported in the Method. Every held single has initial charge = settled charge = q(derived label) (A4).

### A · Region census

Level 1 · several observers compared (the homes of each region); every count is our tally · archived history read with declared code; derived colours supplied; nulls are supplied apparatus.

| Content (five members unless marked) | Observed (window 0 + 1) | Null S: mean ± sd, z | Null P: mean, z | Null C: mean, z |
|---|---|---|---|---|
| W⁺: c3u2l0 | 23,134 (15,469 + 7,665) | 22,942.1 ± 363.6, +0.53 | 27,660.3, −10.24 | s = 0 |
| W⁺ with three distinct colours | 4,992 (3,271 + 1,721) | 5,095.2 ± 137.9, −0.75 | 6,153.4, −7.57 | 5,151.1, −1.66 |
| W⁻: c3u0l2 | 22,813 (15,138 + 7,675) | 22,405.7 ± 336.4, +1.21 | 27,123.2, −10.46 | s = 0 |
| W⁻ with three distinct colours | 5,114 (3,411 + 1,703) | 4,981.4 ± 125.6, +1.06 | 6,026.7, −6.03 | 5,071.6, +0.44 |
| Neutral: c3u1l1 | 57,379 (38,604 + 18,775) | 56,880.3 ± 495.8, +1.01 | 54,775.5, +4.89 | s = 0 |
| Neutral, isospin not recorded | 45,749 (30,690 + 15,059) | 45,331.7 ± 449.5, +0.93 | 53,649.9, −14.82 | s = 0 |
| Neutral, isospin not recorded, three distinct colours (W³/Z or h site) | 10,142 (6,705 + 3,437) | 10,075.1 ± 190.4, +0.35 | 11,937.9, −8.67 | 10,170.8, −0.21 |
| Neutral, strict pair inside (declared singlet) | 11,630 (7,914 + 3,716) | 11,548.6 ± 204.6, +0.40 | 1,125.6, +112.03 | s = 0 |
| Neutral, strict pair inside, three distinct colours (h-compatible) | 2,569 (1,755 + 814) | 2,563.1 ± 80.0, +0.07 | 251.6, +89.48 | 2,586.1, −0.31 |
| Neutral, strict pair inside, colours not all equal (gluon-compatible) | 10,294 (6,990 + 3,304) | 10,257.9 ± 193.5, +0.19 | 1,003.1, +110.51 | 10,338.2, −0.91 |
| Neutral, colours not all equal, either isospin account | 51,008 (34,269 + 16,739) | 50,550.4 ± 475.0, +0.96 | 48,691.8, +4.66 | 51,001.3, +0.05 |
| A2: three colour singles with a double (four members) | 17,736 (11,944 + 5,792) | 17,664.7 ± 247.1, +0.29 | 15,955.2, +7.74 | s = 0 |
| A2 with three distinct colours | 3,909 (2,650 + 1,259) | 3,926.9 ± 96.7, −0.18 | 3,552.1, +4.25 | 3,938.1, −0.38 |
| A2 with two equal colours | 11,767 (7,876 + 3,891) | 11,776.3 ± 174.7, −0.05 | 10,630.6, +6.79 | 11,821.3, −0.77 |

- **W⁺ and W⁻.** The W⁺ and W⁻ label contents occur 23,134 and 22,813 times, within 3σ of null S. Their fractions with three distinct derived colours are 21.6 % and 22.4 %, against null-C means of 22.3 % and 22.2 %. No W content is enriched beyond any null.
- **Neutral content.** Of 57,379 regions, 11,630 hold their upper and lower on the two homes of one strict contact, which the connected reader reads as the declared isospin singlet. The other 45,749 hold them on homes without a shared strict contact; there the isospin is not recorded, and the sharp account gives weight ½ to T = 1, m = 0. Every split is within 3σ of nulls S and C.
- **A2.** 17,736 connected four-sets join three colour singles and one double, 3,909 of them with three distinct derived colours, within 3σ of nulls S and C.
- **Booked exchanges.** In 4,440 + 2,314 five-member regions the two weak members share a booked exchange: 945 + 541 W⁺, 714 + 425 W⁻ and 2,781 + 1,348 neutral contents. In every one the archived delivery equals the charge difference of the two sharp labels at both ends (0 for two uppers or two lowers, ±3 for an upper with a lower), and the returned value is 0 or minus the delivery. Both readings are fixed by the two sharp labels. For two uppers every state gives the same record, so none of these records separates isospin one from the singlet.
- **A3.** Every published path is a region: 9,070 four-member and 11,558 five-member sets in window 0, 4,504 and 5,677 in window 1, with path digests equal to `regions.json`.

All 21 colour-blind contents of five members, combined windows:

| c u l | Observed | Null S: mean, z | Null P: mean, z |
|---|---|---|---|
| 0 0 5 | 95 | 121.1, −1.33 | 212.2, −3.97 |
| 0 1 4 | 1,061 | 1,223.7, −2.13 | 1,070.9, −0.15 |
| 0 2 3 | 3,365 | 3,566.9, −1.68 | 2,154.9, +13.36 |
| 0 3 2 | 3,499 | 3,615.5, −0.89 | 2,172.0, +13.84 |
| 0 4 1 | 1,196 | 1,256.8, −0.77 | 1,094.1, +1.45 |
| 0 5 0 | 97 | 123.3, −1.34 | 220.4, −4.23 |
| 1 0 4 | 1,505 | 1,591.8, −0.94 | 2,475.5, −8.10 |
| 1 1 3 | 11,093 | 11,362.1, −1.23 | 9,993.8, +4.78 |
| 1 2 2 | 20,767 | 20,927.7, −0.56 | 15,101.8, +21.01 |
| 1 3 1 | 11,437 | 11,610.7, −0.70 | 10,158.9, +5.62 |
| 1 4 0 | 1,507 | 1,653.2, −1.63 | 2,552.1, −8.99 |
| 2 0 3 | 8,537 | 8,459.5, +0.35 | 11,598.3, −11.39 |
| 2 1 2 | 38,973 | 38,684.4, +0.71 | 35,051.4, +9.48 |
| 2 2 1 | 39,150 | 39,122.6, +0.07 | 35,395.0, +9.12 |
| 2 3 0 | 8,206 | 8,738.6, −2.37 | 11,898.3, −13.43 |
| 3 0 2 (W⁻) | 22,813 | 22,405.7, +1.21 | 27,123.2, −10.46 |
| 3 1 1 (neutral) | 57,379 | 56,880.3, +1.01 | 54,775.5, +4.89 |
| 3 2 0 (W⁺) | 23,134 | 22,942.1, +0.53 | 27,660.3, −10.24 |
| 4 0 1 | 29,452 | 29,633.7, −0.44 | 31,787.9, −4.90 |
| 4 1 0 | 30,493 | 30,003.8, +1.19 | 32,136.1, −3.18 |
| 5 0 0 | 15,801 | 15,636.7, +0.43 | 14,927.4, +2.22 |

The four-member contents, the A2 contents and both windows separately are in the JSON (`A_regions`, `B_nulls.table`).

### B · Nulls and controls

Level 1 · several observers compared · supplied apparatus on archived geometry.

- **Tests.** 245 counts with s > 0 on the combined windows: 106 under null P, 105 under null S, 34 under null C. At 3σ about 0.66 of them would cross by chance on a true null.
- **Null S.** No count crosses 3σ. The largest deviation is z = −2.37 (c2u3l0).
- **Null C.** No count crosses 3σ. The largest deviation is z = −1.66 (W⁺ with three distinct colours).
- **Null P.** 75 of 106 counts cross 3σ. Region contents with at least one upper and one lower are enriched and most contents that lack one of them depleted; medium kinds (a) and (b) are enriched and the same-label weak references depleted; the A2 contents shift as well. Null P scatters the formed halves, which the strict write places as one upper next to one lower. Null S keeps them in place and permutes only the held labels. Of the 75 counts that cross under null P, 73 lie within 3σ of null S; the other two, the four- and five-member regions with a strict pair inside and u, l ≥ 1, have s = 0 under null S and equal its fixed values (27,748 and 65,014). The crossings are therefore attributed to the declared strict write and the structure of the held draws, as null S shows. Null S holds two things at once: the formed halves stay weak labels in upper–lower pairs, and held labels are permuted only among held singles. No null here separates the two. PC1 reads 65,014 five-member regions with a strict pair inside and u, l ≥ 1 against 32,955 ± 385 under null P (z = +83.2). PC1 passed.
- **Colour shift.** Under null C no three-colour content crosses 3σ with byte 0, byte 1 or byte 2. Of the 199 byte-1 and byte-2 tests, 45 cross 3σ, all under null P and none under null S or null C. B2's control passed. Byte 0 shows no colour pattern that bytes 1 and 2 lack, so the derived colours are not distinctive on this reader.

| Three-colour content | Byte 0: observed, null C mean, z | Byte 1 | Byte 2 |
|---|---|---|---|
| c3u0l1, four members | 5,500, 5,480.1, +0.24 | 5,614, 5,472.7, +1.68 | 5,395, 5,473.4, −0.87 |
| c3u1l0, four members | 5,591, 5,625.2, −0.42 | 5,653, 5,618.9, +0.41 | 5,583, 5,626.2, −0.45 |
| W⁻ | 5,114, 5,071.6, +0.44 | 5,074, 5,063.8, +0.10 | 5,004, 5,066.5, −0.58 |
| Neutral | 12,711, 12,756.8, −0.30 | 13,013, 12,743.7, +1.65 | 12,717, 12,757.5, −0.21 |
| W⁺ | 4,992, 5,151.1, −1.66 | 5,175, 5,138.8, +0.36 | 5,144, 5,149.5, −0.05 |
| Neutral, strict pair inside | 2,569, 2,586.1, −0.31 | 2,637, 2,583.1, +0.92 | 2,593, 2,587.6, +0.09 |
| Neutral, isospin not recorded | 10,142, 10,170.8, −0.21 | 10,376, 10,160.6, +1.56 | 10,124, 10,169.9, −0.29 |
| A2 | 3,909, 3,938.1, −0.38 | 3,971, 3,935.4, +0.50 | 3,988, 3,942.3, +0.73 |

- **PC2, planted W⁺ and W⁻.** The reader passed at f = 0.10 (the criterion, W⁺). The planted W⁻ (two lowers) and the plants at f = 0.02 were added after the audit. Sensitivity:

| Plant | f | Planted regions (window 0 + 1) | W count: z under S, P | W with three distinct colours: z under S, P | Crosses 3σ |
|---|---|---|---|---|---|
| W⁺ | 0.01 | 94 + 48 | 24,377: +2.75, −8.21 | 5,485: +2.09, −5.03 | neither null |
| W⁺ | 0.02 | 188 + 95 | 25,581: +5.08, −6.41 | 6,063: +5.60, −1.82 | null S |
| W⁺ | 0.03 | 283 + 143 | 26,782: +7.14, −4.75 | 6,667: +9.30, +1.52 | null S |
| W⁺ | 0.10 | 942 + 477 | 35,378: +20.45, +6.76 | 10,670: +30.99, +22.48 | both |
| W⁻ | 0.01 | 94 + 48 | 24,073: +3.77, −8.33 | 5,665: +4.62, −3.02 | null S |
| W⁻ | 0.02 | 188 + 95 | 25,318: +5.96, −6.36 | 6,216: +8.00, −0.01 | null S |
| W⁻ | 0.03 | 283 + 143 | 26,506: +8.12, −4.51 | 6,799: +11.63, +3.23 | null S |
| W⁻ | 0.10 | 942 + 477 | 34,651: +22.55, +7.74 | 10,670: +34.76, +24.27 | both |

  Null P sits above the archive for the W contents, as for most contents without both weak labels, because it scatters the formed halves that the strict write places in upper–lower pairs; planted excesses below f = 0.10 therefore still read as depletions under null P. Null S is the reference that holds the declared preparation. The published null means of every plant agree with exact null-P and null-S expectations, which the check computes. The audit's own plants, made the same way with its own shuffles, gave z under S of +2.93, +5.24 and +7.27 for W⁺ and +3.31, +5.80 and +7.53 for W⁻ at f = 0.01, 0.02 and 0.03; the differences come from the estimated spreads, which carry about 4 % uncertainty each at 256 draws. At f = 0.01 the W⁻ plant crosses 3σ under null S in both computations only through the archive's own +1.21; its shift, +2.56, does not exclude a 1 % population.
- **PC3, planted medium.** 239 complete radius-1 balls of kind (a) against 152.3 ± 11.7 under null S (z = +7.4) and 77.5 ± 8.5 under null P (z = +18.9). PC3 passed.

### C1 · Medium kinds

Level 1 · several observers compared (the centre and its ball) · archived history read with declared code; colours supplied.

| Kind, radius 1 | Complete balls: observed, null S mean ± sd, z, null P z | Any ball: observed, null S z, null P z |
|---|---|---|
| (a) lower among uppers (W⁻ change) | 160, 148.7 ± 11.4, +0.99, +10.15 | 655, +0.77, +15.92 |
| (b) upper among lowers (W⁺ change) | 138, 144.8 ± 12.2, −0.55, +7.73 | 620, −0.35, +12.78 |
| (c) colour among another colour (octet change) | 171, 169.8 ± 12.9, +0.09, +0.54 | 1,153, −1.21, +0.70 |
| (d) upper among vacancies | 14, 13.6 ± 3.3, +0.11, −0.45 | 136, +1.39, −0.37 |
| (d) lower among vacancies | 16, 13.2 ± 3.4, +0.84, +0.17 | 135, +1.46, −0.33 |
| (e) upper among uppers | 42, 49.3 ± 7.0, −1.04, −4.05 | 283, +0.15, −4.82 |
| (e) lower among lowers | 43, 48.0 ± 7.0, −0.71, −3.58 | 284, +0.56, −4.82 |
| (e) colour among the same colour | 98, 84.5 ± 8.9, +1.52, +1.64 | 624, +1.30, +2.47 |
| (e) colour among colour singles | 2,357, 2,301.9 ± 46.5, +1.19, +2.79 | 5,376, +0.65, +3.75 |

Every kind lies within 3σ of null S, and kind (c) within 3σ of null C (z = −0.43 complete, −1.26 any). Under null P kinds (a) and (b) are enriched because every formed half has its strict partner, of the other weak label, as a neighbour; null S holds that and reads no excess. Complete balls surround 35,749 + 17,813 single centres at radius 1 and 16,492 + 7,926 at radius 2 (windows 0 + 1). At radius 2 no complete ball of kinds (a) to (d), and none of the same-label references, exists in either window; every null expects fewer than 0.01 of each, so the complete radius-2 reader has no sites for them on this domain. The colour-blind reference has 7 complete radius-2 balls (null S 6.6). Radius-2 balls with at least one home give 15 (a), 14 (b), 46 (c), 4 and 6 (d), all within 3σ of null S.

### C2 · Chains of linked repairs

Level 1 · shared records of several homes (strict repairs and bridges) · archived history.

| Window | Repairs | Bridges | Groups (cut) | Uncut groups by shape |
|---|---|---|---|---|
| 0 | 2,713 | 258 | 2,458 (46) | 2,200 isolated repairs, 175 linked pairs, 31 chains of 3, 3 chains of 4, 2 rings of 3, 1 ring of 3 with 1 more |
| 1 | 1,396 | 135 | 1,261 (44) | 1,106 isolated repairs, 93 linked pairs, 16 chains of 3, 2 chains of 4 |

The longest chains in the windows have four repairs (eight homes). Against the core-wide tally of `collective.json`:

| Class (uncut, both windows) | Observed | Expected | z |
|---|---|---|---|
| Repairs with 0 bridges | 3,306 | 3,285.0 | +0.86 |
| Repairs with 1 bridge | 641 | 674.3 | −1.41 |
| Repairs with 2 or more bridges | 66 | 53.7 | +1.69 |
| Isolated repairs | 3,306 | 3,290.7 | +0.87 |
| Linked pairs | 268 | 293.4 | −1.55 |
| Chains of 3 | 47 | 37.3 | +1.60 |
| All other groups | 8 | 7.6 | +0.16 |

C2 passed: every |z| ≤ 1.69 and every expected count is at least 7.6. A chain of n repairs holds n uppers and n lowers: Q = −ne, T3 = 0, Y = −n relative to a vacancy medium, and no change of Q, T3 or Y relative to its prepared double–vacancy pairs (declared code).

### D · J content

Level 1 · no observer (declared code) · declared code under a supplied frame premise.

| Content | Schur functors (colour ⊗ weak) | Dimension | z | Premise (i): irreps, lowest j | Premise (ii): irreps, lowest j |
|---|---|---|---|---|---|
| W⁺, W⁻, W³/Z | Λ³ ⊗ Sym² | 3 | +1 | 3′, j = 3 | 3, j = 1 |
| Neutral scalar h | Λ³ ⊗ Λ² | 1 | +1 | 1, j = 0 | 1, j = 0 |
| Gluon | (2,1) ⊗ Λ² | 8 | +1 | 3 + 5, j = 1 | 3′ + 5, j = 2 |
| Double | Λ² of the weak block | 1 | +1 | 1, j = 0 | 1, j = 0 |
| Three colours with a double | Λ³ ⊗ det | 1 | +1 | 1, j = 0 | 1, j = 0 |
| Octet with a double | (2,1) ⊗ det | 8 | +1 | 3 + 5, j = 1 | 3′ + 5, j = 2 |
| SU(2) adjoint, the change of kinds (a) and (b) | Sym² of the weak block | 3 | +1 | 3′, j = 3 | 3, j = 1 |
| SU(3) adjoint, the change of kind (c) | (2,1) of the colour block | 8 | +1 | 3 + 5, j = 1 | 3′ + 5, j = 2 |

Λ³(colour) ⊗ Λ²(weak) is the trivial irrep, j = 0, under both premises (D2 passed). The lowest j of the octet contents is 1 under premise (i) and 2 under premise (ii). Under neither premise do the gluon content and the W content both carry j = 1: premise (i) gives j = 1 to the octet and j = 3 to the W content, premise (ii) the reverse with lowest j = 2 for the octet. All 58 rows equal the full products of `sm_sort.content_2i` and the ten objects of the `spin_isospin` table (D1 passed); the weak single reads 2′ under (i) and 2 under (ii), the positive control. Ten of the 58 rows carry j = 1 under both premises, for example the colour decuplet Sym³; none is a candidate content.

### E · Examples for the Collider player

Level 1 · several observers (the listed homes) and shared records (the listed contacts) · archived history; labels read with declared code, colours supplied.

The JSON lists up to five examples of each kind with window, archive rows, native offsets, labels, the byte-1 and byte-2 colours, and every contact inside with its rows, slots, ports, rank, decision, primary and source hash. The first of each, all in window 0:

| Kind | Rows (labels) |
|---|---|
| W⁺, three distinct colours | 66 (colour 3), 73 (colour 1), 74, 75 (upper), 78 (colour 2); four quiet contacts |
| W⁻, three distinct colours | 37 (colour 3), 39, 42 (lower), 43 (colour 2), 45 (colour 1) |
| Neutral without a strict pair, three distinct colours | 21, 26, 27 (upper), 29, 54 (lower) |
| Neutral with a strict pair inside | 5, 10, 13, 50 (lower), 62 (upper); strict contact 50–62 |
| Gluon-compatible | 5, 10, 11 (upper), 13, 50 (lower); colours 3, 3, 2 |
| Three colours with a double | 16, 192, 195 (colour 2), 194 (double) |
| (a) lower among uppers | centre 755 among 752, 753, 754; 753–755 strict |
| (b) upper among lowers | centre 749 among 741, 746, 751; 749–751 strict |
| (c) colour among another colour | centre 334 (colour 1) among 322, 329, 335 (colour 2) |
| (d) weak label among vacancies | centre 3035 (lower) among 3032, 3033, 3034 |
| Longest chain, four repairs | 709–754, 714–717, 728–752, 753–755 |

### Criteria

| Id | Result |
|---|---|
| A1 | Passed: ESU and the check's set-growing reader give the same member sets in both windows (hashes of 123,091 + 61,437 and 220,173 + 109,387 sets) |
| A3 | Passed |
| A4 | Passed |
| B1 | Rule applied; PC1 and PC2 passed; under null S no count crosses 3σ. The W⁻ plant added after the audit also crosses under both nulls at f = 0.10 |
| B2 | Control passed (bytes 1 and 2 within 3σ); byte 0 within 3σ too |
| C1 | PC3 passed; every kind within 3σ of null S |
| C2 | Passed |
| D1 | Passed |
| D2 | Passed |

### Alternatives

| Alternative | Reading | Standing |
|---|---|---|
| Independent labels with declared strict pairs (null S) | 105 counts within 3σ, largest \|z\| 2.37; colour patterns at the null-C rates | Compatible with every reading |
| Bound five-member W⁺ or W⁻ carriers | W⁺, W⁻: z = +0.53, +1.21 under S; three distinct colours z = −0.75, +1.06 under S and −1.66, +0.44 under C | Excluded on this reader in the two windows for populations of disjoint W⁺ or W⁻ regions of held singles (PC2). On the Method's reading, beyond 3σ under both nulls, only at 10 % of the held singles (z under P +6.76 for W⁺, +7.74 for W⁻; at 3 % null P reads −4.75 and −4.51). On null S alone, the declared preparation: W⁺ and W⁻ from 2 %, neither at 1 %. A plant adds to the archive's own z (+0.53, +1.21), so a fraction is excluded only where its shift (planted minus archive z) exceeds the archive's z by 3: +4.55 and +4.75 at 2 %, +2.22 and +2.56 at 1 % |
| Label–geometry correlation from the sampler or the archive | No count beyond 3σ under null S; byte 0 colours read like bytes 1 and 2 | Excluded on this reader in the two windows for shifts of a count outside its observed excess over null S ± three null-S standard deviations: W⁺ above +1,283 or below −899 regions, W⁻ above +1,416 or below −602, neutral above +1,986 or below −989; for a shift of the W form see PC2 |
| Strict pair as isospin triplet m = 0 against the declared singlet | Not read here; the booking records of weak pairs are fixed by the sharp labels | Open; `weak_currents` reads the declared singlet on the connected reader |
| Frame premise (i) against (ii) | J content differs as predicted | Open; no record decides it (`spin_frame`) |

### Proposed points

Points are proposals; scores change only through `RANKING.md` after an independent audit.

| Candidate | Clause | Met | Reason |
|---|---|---|---|
| W⁺ | Source | No | The content is a candidate site. T3 = +1 follows from two recorded uppers through declared code and holds for any two upper singles; the booking records of the pair are fixed by the sharp labels. No record reads isospin one. Not enriched beyond any null. |
| W⁻ | Source | No | As W⁺, with two lowers. |
| Z | Source | No | No record reads the triplet m = 0; the strict pairs read the declared singlet. |
| Gluon | Source | No | Q = 0 is not candidate-specific; the octet is not recorded (colours supplied, weights declared); the T = 0 of a strict pair or a double is declared. |
| Higgs | Source | No | The declared h content is the trivial representation under both frame premises (Q = T = Y = 0, colour singlet, j = 0), the same as the vacancy, the vacuum of the one dictionary. Quantum numbers alone (charge, colour, isospin or J) therefore cannot source an h point. Source needs a recorded material branch or field signature of the region that the vacancy medium lacks, such as a line or a response. |

No intervention, receiver or rotation is applied, so no Receiver, Controlled response, Spin or Species point is possible from this census. Proposed change: none. The v4 boson scores stay photon 2; gluon, W⁺, W⁻, Z and Higgs 0.

### Open questions

1. **A record that reads isospin.** The exchange term separates the pair states (g(I − S) is 0 on the triplet and 2g on the singlet), but the archive stores sharp settled labels and booking deliveries fixed by them. A prepared follow-up on a fresh copy that records the exchange phase of two uppers against an upper with a lower on the same contact would be the first candidate reader for the W clause.
2. **A record that reads colour.** The archive stores the charge of a +1 single, not its colour. Every colour reading here is supplied.
3. **Domain.** The census reads 98,912 core homes in two windows, about 0.03 % of the cut's rows. There 16,492 + 7,926 single centres have complete radius-2 balls, but none is of kinds (a) to (d) or of the same-label references, and the nulls expect fewer than 0.01 of each.
4. **Frame premise.** Which of (i) and (ii) holds decides whether the W content or the octet content carries j = 1.

### Files and commands

```
RER=/path/to/reverse-engineering-reality
SOURCE=/path/to/20261213-v4-r13952-01/observations/level202-r13952
PYTHONPATH=$RER OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 python3 -B \
    boson_census.py --rer "$RER" --run "$SOURCE" --out boson_census.json
OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 python3 -B \
    check_boson_census.py --rer "$RER" --run "$SOURCE" --json boson_census.json
```

Python 3.13.7 with NumPy 2.3.5. In both scripts `--rer` defaults to the environment variable RER, then to `reverse-engineering-reality` beside the Collider checkout, and `--run` to the environment variable SOURCE. The check hashes the RER modules without importing them. SOURCE is the cut `level202-r13952` of campaign `20261213-v4-r13952-01`. Unless its manifest has the SHA-256 given at the top of this note, the experiment stops and the check fails.

| File | SHA-256 |
|---|---|
| `boson_census.py` | `583c0f06c50bf0d3e1c0d01fc589bf52682b5e100b5d683fa7dd8c8f0fd5e3b2` |
| `check_boson_census.py` | `b68d3f90658349052183b647c2fbba51f3e50177fd952c494a1038ace0dc8c6e` |
| `boson_census.json` | `cc26fcd8d9867873273a5817bc7b198eb6e842d98e795846271376ea83204967` |

The JSON records the SHA-256 of the manifest, the material files (from the manifest), the window buffers, `markers.json`, `regions.json`, `collective.json`, `spin_isospin.json` and every imported module of the Collider and RER, each under its repository-relative name.

Literature, each DOI verified at Crossref: Wernicke 2006, ESU enumeration, [10.1109/TCBB.2006.51](https://doi.org/10.1109/TCBB.2006.51); Phipson and Smyth 2010, permutation p-values, [10.2202/1544-6115.1585](https://doi.org/10.2202/1544-6115.1585); Macdonald 1995, Jacobi–Trudi and Newton identities, [10.1093/oso/9780198534891.001.0001](https://doi.org/10.1093/oso/9780198534891.001.0001); Elliott 1958, SU(3) to SO(3) branching, [10.1098/rspa.1958.0072](https://doi.org/10.1098/rspa.1958.0072).

## Changes after the runs, written at 14:45

1. The check draws 512 shuffles of its own, not the 256 of item 6 above, to halve its share of the variance in the spread comparison. The number was set before the check's first complete run.
2. The check's first complete run passed 95 of 96 comparisons. The failure: three radius-2 complete medium counts whose 256 null-P draws are all 0 while the exact expectation is 0.0012 to 0.0013. With s = 0 the four-standard-error rule has no scale, and the check had applied a fixed tolerance of 0.001. The check now uses the Poisson standard error √(E/256) where all draws are equal. The probability that 256 draws are all 0 at E = 0.0013 is 0.72. The experiment and its JSON are unchanged.

## Changes for public release, written at 14:55 (items 1 and 2) and 15:30 (items 3 and 4)

1. **Paths.** The experiment reads the research checkout from `--rer`, else from the environment variable RER, else from `reverse-engineering-reality` beside the Collider checkout. Both scripts read the archived cut from `--run`, else from the environment variable SOURCE. The commands under "Files and commands" use placeholder paths, and no file of this folder names a local path.
2. **One citation in the Method.** The Method now cites "the RER note INTERPRETATION_AND_TERMS (section "What an experiment tests")" where the text of 14:05 read "RER `docs/INTERPRETATION_AND_TERMS.md` ("What an experiment tests")". No other character of the Method changed. The JSON records the hash of the Method as it stands (`method_sha256`, `b05a67a18b89bc987d9f6ae7296c6fac68a6ad7d6bafff46958001395d80a952`), the edit (`method_edits_after_1405`) and the hash of the Method with the edit reverted (`method_sha256_at_1405`). The latter equals the hash of the text written at 14:05, `c1e3fc62c713d3d0d172b1f8485fa02313cc0ffb1679bfd225818b62ef85b441`. The check verifies both hashes and the listed edit. The section "Changes after 14:05" is unchanged (`changes_sha256` `602cd995dbd0ac855e796e76f164b9295b386cba3bf3341dafa063c3129bb568`).
3. **Input hashes.** Runs 3 and 4 (14:52–15:14, one after the other) gave JSON files that differ in one field, the hash of `spin_isospin.json`. Its family rewrote the file at 15:06, while run 4 was computing; the experiment had parsed the file at its start and hashed it at its end. The experiment now hashes the bytes it parses. It hashes its imported modules after the imports and stops if any of them differs at the end. Runs 5 and 6 ran side by side. The check also hashes the bytes it parses, and it compares the recorded hash of every imported module with the file now in the Collider checkout and in RER; it hashes the RER modules without importing them.
4. **Module hashes and readings.** The Collider family `sm_sort` changed only its default research path; its readings are unchanged. `sm_sort.py` now has SHA-256 `a32c9f2ea2d766a97cb581d7db4979946d49942ebec047b044bcbe4d0885ad43`, and `sm_sort.json` (read for the Method, not by the script) has `5755427b4975e7d6ce0499e0da4cb49e0d4d483dd2fc9ba8fd10dc9b850f2526`. `spin_isospin.json` now has `3b622fb3b9e04956fca07f22cb34478e059ea0cf4d0b5927a5a924858771a108`; the ten objects that criterion D1 compares still match. RER moved to commit `3447496164b460828bc8bcaf340e8d4bfe68fcf0`, and `git diff` from `647235b1b38789eafdd6702a1c756e0f64c7e5a5` is empty for `SPEC.md`, the interpretation note and every RER module the script imports. The JSON of runs 5 and 6 differs from that of runs 1 and 2 in seven fields: the hashes of `boson_census.py`, `sm_sort.py` and `spin_isospin.json`, `rer_commit`, `method_sha256` and the two new method fields. Every reading is unchanged.

## Changes after the audit (14 December 2026)

An independent audit recomputed every count, null mean, control, chain, booking, example and J row with its own code. Its verdict was "confirmed with corrections", with no blocker. No reading and no proposed point changed. The items and what was done:

1. **M1 · Check command.** Run as documented with RER as a plain shell variable, the check failed one item (98 of 99): its default RER path beside the Collider checkout did not exist. The check command under "Files and commands" now passes `--rer "$RER"`; without it the check reads the environment variable RER.
2. **M2 · Higgs.** The scoring rule named a colour or isospin reading as the route to an h point. That route cannot separate h from the vacuum: under both frame premises the h content is the trivial representation (Q = T = Y = 0, colour singlet, j = 0), the same as the vacancy, and a colour or isospin reading reads singlet on both. Two amendments, marked in the Method, define "(1, 0, 0)" and give h its own scoring sentence. The h row under "Proposed points" and the JSON reason now state that quantum numbers alone cannot source an h point and that Source needs a recorded material branch or field signature of the region that the vacancy medium lacks, such as a line or a response.
3. **M3 · W± exclusion.** The exclusion named about 3 % for W⁺ or W⁻ carriers. At 3 % only null S detects the planted W⁺ (z = +7.14 against −4.75 under null P), the Method's prediction for this alternative asked for both nulls, and W⁻ had not been planted. PC2 now also plants W⁻ (two lowers), and both signs at f = 0.02, with the same regions and seeds. The row under "Alternatives" states the exclusion per reading and sign: under both nulls only at 10 %; on null S alone W⁺ and W⁻ from 2 %, neither at 1 %. The PC2 criterion (W⁺ at f = 0.10) is unchanged.
4. **Null-P sentence and attribution (minor 1 and 2).** Of the 75 null-P crossings, 73 lie within 3σ of null S; the two strict-pair counts equal their fixed null-S values. The attribution to the declared strict write and the held draws now states that null S holds both at once and that no null here separates them.
5. **Radius-2 sites (minor 3).** Open question 3 said the complete radius-2 reader had no sites. 16,492 + 7,926 single centres have complete radius-2 balls; none is of kinds (a) to (d) or of the same-label references. The JSON records the centres with complete balls per radius and window (`C1_medium.complete_ball_centres`), and the check recounts them.
6. **The 14:28 paragraph (minor 4).** It calls the four-seed test run "not a result". That run (14:26) computed every observed count, the PC2 counts and the J content; only its null spreads, from four seeds, were meaningless. The paragraph was written after those counts existed. It adds a descriptive booking sub-count and no criterion, and every criterion predates the counts. The section "Changes after 14:05" stands as written, under its hash.
7. **Size of the label–geometry exclusion (minor 5).** The row now gives the shifts outside the observed excess ± three null-S standard deviations for the W⁺, W⁻ and neutral counts.
8. **Provenance of the medium kinds (minor 6).** Kind (c) and the colour references use supplied colours. The table of levels in the Method carries an amendment, and the JSON's `levels.medium_kinds_and_chains` and `C1_medium` add "colours supplied (kind c and the colour references)".
9. **Colour-shift arithmetic (minor 7).** The three-distinct fraction under bytes 1 and 2 is 6 · 86 · 85 · 85 / 256³ = 0.222212, not 0.222206; the Method carries the correction. The comparison is with null C, so nothing else changes.
10. **Manifest (minor 8).** The experiment now hashes and parses the manifest from one read.
11. **RER commits (minor 9).** RER moved to `56ae4d88196d54c6a68bd03a12a6aaa5a73c6264` during runs 5 and 6 and stood at `9504dd31cd818cd69647cd6e88b526a4bf1396e6` for runs 7 and 8. `git diff` from `647235b1b38789eafdd6702a1c756e0f64c7e5a5` to `9504dd3` is empty for `SPEC.md`, the interpretation note and the 13 imported RER modules.
12. **Level-1 standard (item 10, optional).** The opening paragraph now states that no protection or persistence under an operation is tested.
13. **Method hash.** The Method now differs from its text of 14:05 by five listed edits: the citation of "Changes for public release" and the four amendments of items 2, 8 and 9. The JSON lists them (`method_edits_after_1405`) and records the hash of the Method as it stands (`method_sha256`, `0198cc0c51869054566c16985edff48caffe557b52025b40758b0c77f2e1c6ec`). Reverting the five edits gives `c1e3fc62c713d3d0d172b1f8485fa02313cc0ffb1679bfd225818b62ef85b441` (`method_sha256_at_1405`), and the check verifies both. The earliest record of that hash is the test JSON of 14:26.
14. **Check.** The check now verifies the W⁻ plants and the plants at f = 0.02 (planted regions, observed counts, verdicts). It compares the published null means of every plant with exact null-P and null-S expectations: under null S held labels are drawn without replacement from the held multiset, every formed member is the weak label with probability ½, and a strict pair inside a region excludes the W content. It also recounts the complete-ball centres and checks the list of Method edits.
15. **Runs.** Runs 7 and 8 at 16:21–16:32, side by side, gave byte-identical JSON files (SHA-256 `cc26fcd8d9867873273a5817bc7b198eb6e842d98e795846271376ea83204967`). Compared with runs 5 and 6 every reading is unchanged; the JSON adds the plants, the complete-ball centres, the amended provenance, the h reason and the list of Method edits, and records RER `9504dd3`. The check, run as documented, passed 121 of 121.
