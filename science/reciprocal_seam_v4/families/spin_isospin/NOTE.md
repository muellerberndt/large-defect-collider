# Spin from isospin on the declared port generator

14 December 2026 · law `reciprocal_seam_v4` · cut `level202-r13952` · campaign `20261213-v4-r13952-01` · release `20261203-electric-seams-v1` · seed 2026120202 · shot 0 · manifest SHA-256 `da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`

**What this tests.** Level 1: the substrate and its declared code. The question is whether the declared weak block −(I + w_p·σ)/2, which ties the isospin axis to the port direction w_p, gives the singles a half-integer or integer "J = L + T" under the symmetries of the declared structure, and whether exchange of two identical composites (label plus frame) carries a sign that the law fixes. No reading here is an observer's measurement of spatial spin (2a) or a statement about the consensus geometry (2b). The open link to 2a is named in [Levels and scope](#levels-and-scope).

**Observers and scope.** Section 4 reads archived records of several named owners, not observer 0. For each triple it reads A's row bytes 22–26 and the incidence of A and B (ports, neighbours, reverse slots and keys). For each face it reads the gateway records of the six owners around it, and the census reads two windows of 65,536 rows. B's charge change enters only as a label, the branch of each triple and the charge column of the census; no lift or holonomy uses it. Section 5 designs a prediction for one observer, the home that reads its own occupancy on fresh copies. Everything else has no observer: it is declared code or supplied analysis. A detector reading belongs to the observer who made it ([Collider manual](../../../../docs/LSS/manual.js)). A protected defect acquires a particle interpretation only through a demonstrated link to observer readings at 2a (the RER note `INTERPRETATION_AND_TERMS.md`, section “What an experiment tests”).

## Method

Written before any reading below was computed. The folder is untracked in git, so this order cannot be verified from history. Later changes go under [Changes after seeing results](#changes-after-seeing-results). Amendments made after the audit of 14 December 2026 are marked *Amended after the audit* with the finding they answer, and are listed in [Changes after the audit](#changes-after-the-audit-14-december-2026). `spin_isospin.json` records the SHA-256 of this section as amended (`method_section_sha256`), and the check recomputes it.

### Hypothesis

The declared weak block of the port generator is a hedgehog: at port p its projector Q_p = (I + w_p·σ)/2 points the isospin along the fast-frame direction w_p. The colour block P_p = (I − v_p v_pᵀ − v_p·S)/2 is the helicity −1 projector along the slow-frame direction v_p, a spin-1 hedgehog. In the gauge theories of Jackiw and Rebbi and of Hasenfratz and 't Hooft such a locking leaves only combined rotations J = L + T as symmetries, so an isospin-½ state carries half-integer J although no constituent has spin. Goldhaber showed that charge–monopole composites then obey Fermi statistics even when their constituents exchange symmetrically; Finkelstein and Rubinstein gave the topological form of the spin–statistics connection for extended objects; Wilczek gave the 2+1 charge–flux version. The hypothesis to test is the discrete analogue on one twelve-port cell, and whether its sign is an outcome of the law or a declaration.

### References, checked against Crossref on 14 December 2026

| Reference | Crossref record |
|---|---|
| R. Jackiw and C. Rebbi, "Spin from Isospin in a Gauge Theory", Phys. Rev. Lett. 36 (19), 1116–1119 (1976) | [10.1103/PhysRevLett.36.1116](https://doi.org/10.1103/PhysRevLett.36.1116) |
| P. Hasenfratz and G. 't Hooft, "Fermion-Boson Puzzle in a Gauge Theory", Phys. Rev. Lett. 36 (19), 1119–1122 (1976) | [10.1103/PhysRevLett.36.1119](https://doi.org/10.1103/PhysRevLett.36.1119) |
| A. S. Goldhaber, "Connection of Spin and Statistics for Charge-Monopole Composites", Phys. Rev. Lett. 36 (19), 1122–1125 (1976) | [10.1103/PhysRevLett.36.1122](https://doi.org/10.1103/PhysRevLett.36.1122) |
| D. Finkelstein and J. Rubinstein, "Connection between Spin, Statistics, and Kinks", J. Math. Phys. 9 (11), 1762–1779 (1968) | [10.1063/1.1664510](https://doi.org/10.1063/1.1664510) |
| F. Wilczek, "Magnetic Flux, Angular Momentum, and Statistics", Phys. Rev. Lett. 48 (17), 1144–1146 (1982) | [10.1103/PhysRevLett.48.1144](https://doi.org/10.1103/PhysRevLett.48.1144) |

Title, authors, journal, volume, issue, pages and year were compared with the Crossref API record of each DOI. Only bibliographic metadata were checked; the physics statements above are the standard content of these papers.

### Premises

| Premise | Status |
|---|---|
| Twelve port generators H_p = P_p − Q_p, the two oriented frames v_p (slow) and w_p (fast), vertex turns V_p = exp(−i(2π/5)H_opp(p)) exp(i(2π/5)H_p) | declared code (`charts.py`, `gauge_mass_constraints.port_service`, `current_epoch.oriented_cell_frames`) |
| The cell incidence `CELL_SEAMS`, its 120 automorphisms, the 60 proper maps in the order of the atomic chart table | declared code (`carrier.py`, `atomic-rechart.json`) |
| Pointed chart rule; chart byte 2g for the shortest ascending registered word of map g, 2g + 1 for its adjoint descending | declared rule (`pointed_chart.py`, `row_schema.json`) |
| Mouths, gateway neighbours, reverse slots, chart bytes and keys of the archived homes | archived history |
| Release dynamics: H_M = Σ E²/108 + g Σ_{e∈M}(I − S_e) with S_e\|a,b,E⟩ = \|b,a,E + q(b) − q(a)⟩, g = π/4, on trees only. *Amended after the audit (m5): the swap formula S_e and the SPEC line numbers.* | declared by the law (`dynamics.py`; the RER note `reciprocal_seam_v4/SPEC.md`, lines 17 and 23–24) |
| Detector table of the coupled runner and its draws: byte 31 (`held_choi_raw_plus`) is drawn from `table.prob(chart, trial, blade, arm)` at the booked slot. *Amended after the audit (M2).* | declared code (`coupled/tables.bin.gz`, `coupled_run.cpp` lines 30–50, 223–226 and 250–251) |
| Which frame, if either, observers rotate as space | open; computed under both premises |
| Schedules of the interferometer, the charge reference for booked chart words | supplied |
| The same-word rule of §4, a supplied alternative path for comparison. *Amended after the audit (M1).* | supplied alternative rule |

### 1 · Symmetry group of the declared generator (exact)

A covariant pair (π, U) is a permutation π of the twelve ports and a unitary U on the five-level code with U H_p U† = H_{π(p)} for every p. An antiunitary map VK, with K complex conjugation, is covariant if V H_p* V† = H_{π(p)}; item 6 tests these. *Amended after the audit (m1).*

1. **Block form.** Σ_p H_p = diag(4,4,4,−6,−6) is invariant under every π, so U commutes with it and is block diagonal, U = U_c ⊕ U_w. The condition splits into U_c P_p U_c† = P_{π(p)} and U_w Q_p U_w† = Q_{π(p)}.
2. **Which π.** tr(P_p P_q) = ((1 + v_p·v_q)/2)² is preserved. Compute it exactly over Q(√5) for all pairs. If adjacent ports (v_p·v_q = 1/√5) and ports at distance two (−1/√5) give different values, every covariant π preserves the incidence, so π is one of the 120 cell automorphisms. This covers all 12! permutations.
3. **Each automorphism.** Write the unnormalized frame vectors u_p (slow) and u′_p = Galois(u_p) (fast) over Q(√5). Because π commutes with the antipodal map, the colour condition is equivalent to U_c (u_p u_pᵀ) = (u_{π(p)} u_{π(p)}ᵀ) U_c and U_c [u_p]_× = [u_{π(p)}]_× U_c, and the weak condition, with U_w = q₀I − i q·σ, to q·(u′_p − u′_{π(p)}) = 0 and q₀(u′_p − u′_{π(p)}) + q × (u′_p + u′_{π(p)}) = 0. All coefficients are real elements of Q(√5), so the complex solution space is the complexification of the real one. Solve both systems by exact Gaussian elimination for all 120 automorphisms and record the dimensions.
4. **The group.** Build the 12 vertex turns exactly (colour block a rotation matrix over Q(√5), weak block a unit quaternion over Q(√5)) and close them. For each proper map, check that the elements of the closed group over that map span the solution spaces. Check that R_fast = Galois(R_slow) on every element.
5. **Non-splitting.** If the extension 1 → U(1)² → G → A5 → 1 split, the weak block would carry a linear representation of A5 lifting the port action, with values in SU(2) after removing the determinant. Test it exactly: every lift in 2I of each of the 15 half-turns must square to z = diag(1,1,1,−1,−1), the only element of order two in 2I. *Amended after the audit (m2):* in G a half-turn lift with weak phase ±i squares to I, and G has other involutions, for example −I₃ ⊕ I₂, so the test needs one more step. A5 is perfect, so a homomorphic section would lie in the commutator subgroup [G, G], and the block phases are central, so [G, G] = [2I, 2I]. Compute the commutator subgroup of the closure and count the involutions of 2I and of A5.
6. **Antiunitary maps.** *Added after the audit (m1).* Solve V H_p* = H_{π(p)} V on the full 5 × 5 problem by singular values for all 120 automorphisms. Test whether (I₃ ⊕ σ_y)K realises the antipodal map p → opp(p), and compute its square for every pair of block phases.

Predictions. π must be a proper cell map; each proper map admits U = e^{iα}R_slow(π) ⊕ e^{iβ}W_fast(π), with one real solution direction per block; improper maps and non-automorphisms admit no unitary U (*amended after the audit, m1*). Port rotations alone (U = I, π ≠ id) are not symmetries. Label rotations alone (π = id) are only the block phases e^{iα}I₃ ⊕ e^{iβ}I₂. The locking is to both frames at once: colour to the slow frame, weak to the fast frame, through one π. The group of covariant pairs is G ≅ (U(1) × U(1) × 2I)/Z₂, a non-split extension of the 60 proper maps by the block phases.

### 2 · J content under the locked group

For each object compute its character on the 120 elements of 2I exactly, decompose into the nine irreps (labels of the nLab table: 4 is the faithful four-dimensional irrep, from j = 3/2; 4′ the other), and give for each irrep the lowest continuum j whose restriction contains it. Premise (i): the slow frame is space, and the spatial spinor is the Galois conjugate of the weak block. Premise (ii): the fast frame is space, and the weak block is the spatial spinor. Report z = χ(z)/dim, which needs no premise because z is the only element of order two in 2I and every embedding 2I → SU(2) sends it to −1.

Objects. A multi-home content needs one common rotation of its members, which requires their frames to be identified by the charts. That identification is assumed here and named as a premise; the table gives the internal content under the diagonal action.

| Object | Space |
|---|---|
| Vacancy | the sixth level, untouched by every U |
| Colour single (labels 1–3) | colour block |
| Weak single (labels 4, 5) | weak block |
| Up-type pair | Λ²(colour), two colour singles antisymmetric in colour |
| Down | weak ⊗ Λ²(colour) |
| Anti-up | weak ⊗ colour |
| Three-colour singlet | Λ³(colour) |
| W content, five members | Λ³(colour) ⊗ Sym²(weak), two weak labels of one kind |
| Weak pair, singlet / triplet | Λ²(weak) / Sym²(weak) |

"Up-type pair", "Down", "Anti-up" and "W content" are Collider catalogue labels for these label contents. None of them carries an identification at 2a. *Remark added after the audit (m13).*

A single label is a basis vector of its block. The locked group mixes the labels of a block, so the J content of a sharp label is that of its block. Only 4 of the 120 elements commute with the charge.

Predictions, from the McKay graph of 2I (1–2–3–4–5–6–4′–2′ with 3′ on 6):

| Object | (i) slow is space | (ii) fast is space | z |
|---|---|---|---|
| Vacancy | 1, j = 0 | 1, j = 0 | +1 |
| Colour single | 3, j = 1 | 3′, j = 3 | +1 |
| Weak single | 2′, j = 7/2 | 2, j = ½ | −1 |
| Up-type pair | 3, j = 1 | 3′, j = 3 | +1 |
| Down, anti-up | 6, j = 5/2 | 6, j = 5/2 | −1 |
| Three-colour singlet | 1, j = 0 | 1, j = 0 | +1 |
| W content | 3′, j = 3 | 3, j = 1 | +1 |
| Weak pair singlet | 1 | 1 | +1 |
| Weak pair triplet | 3′, j = 3 | 3, j = 1 | +1 |

Under the locked group z equals (−1) to the number of weak labels, the sign of the SU(2)_L centre. If the hypothesis holds, a weak doublet member carries half-integer J and a weak singlet integer J, in both premises.

### 3 · The continuous question

1. **Identity component.** A continuous path in G starting at the identity keeps π fixed, because the ports are discrete. Its tangent space is the commutant of the twelve H_p. Compute that commutant exactly; the prediction is the block phases, dimension two. z lies on the weak phase path exp(iθN_w/2), N_w = diag(0,0,0,1,1), at θ = 2π. That path rotates no port and no label. *Amended after the audit (m3):* every continuous path from I to z then lies in the block phases and moves no port and no label; the weak phase path is one of them.
2. **Families of rotations through locked points.** About one five-fold port axis p consider the one-parameter families F(θ) = R(v_p, θ) ⊕ exp(−icθ w_p·σ). They meet the cell's symmetries at θ ∈ (2π/5)Z. Compute exactly which element of 2I each family passes through at θ = 2π/5, and its value at θ = 2π. The current_response continuous pair exp(iθ(H_p − H_opp(p))) is c = 1. Prediction: c ≡ 1 (mod 5) passes through V_p and ends at I; c ≡ 7/2 or −3/2 (mod 5) passes through zV_p and ends at z.
3. **Hedgehog rotations in each frame.** In premise (i) take the slow-frame rotation with T = S on colour: its short lift of the 72° turn is exp(−i(π/5)v_p·σ) in the spatial spinor. In premise (ii) take the fast-frame rotation with T = σ/2 on the weak hedgehog: its 72° short lift is exp(−i(π/5)w_p·σ) and its 144° lift is exp(−i(2π/5)w_p·σ). Identify each with an element of 2I exactly. Predictions: (i) the 72° turn is zV_p; (ii) the 72° turn is zV_p³ and the 144° turn is V_p; in both premises one full spatial turn is z. The continuous pair is the fast-frame rotation by 2θ on the weak block and the slow-frame rotation by θ on colour. Its full turn of the port frame is two fast turns, and in premise (i) each vertex turn is the 72° rotation composed with z, so five vertex turns carry z⁵·z = I.
4. **The hedgehog rotations as families of declared projectors.** Write D = H_p − H_opp(p) = D_c + D_w (colour and weak blocks; D_c = P_p − P_opp(p), D_w = −w_p·σ). Every rotation about axis p of the form exp(iθ(a D_c + b D_w)) uses only declared projectors, with rates a and b that the declared H_p fixes to a = b = 1. Premise (i) needs the colour rate 1 per unit of slow angle and a weak rate b with b ≡ −3/2 (mod 5); premise (ii) needs the weak rate ½ per unit of fast angle and a colour rate a ≡ −2 (mod 5). Check numerically on all twelve axes that each family meets 2I at every multiple of 72° of its spatial angle, passes through the elements predicted in item 3, and reads z at the full spatial turn. These rates are the content of the hedgehog J = L + T on this cell; the declared rates give the continuous pair. *Amended after the audit (m3, m11):* for each family, test membership in G at every angle where the colour block permutes the ports, k·72°/|a| for k = 1, …, 5|a|. Add the control a = 1, b = ½, a half-integer weak rate with an integer colour rate, to test whether b alone fixes the sign of the full turn.

### 4 · Statistics on this law (Goldhaber's argument)

1. **Registered exchange of identical labels.** With `dynamics.Sector` on one contact holding the same label at both ends, check that the swap fixes the word, so g(I − S) vanishes on it and S|a,a⟩ = +|a,a⟩, for labels 1, 4 and 5. Check that a face cycle is rejected: the release is defined on trees only. *Amended after the audit (m4):* S|a,a,E⟩ = |a,a,E + q(a) − q(a)⟩ follows from the declared swap S|a,b,E⟩ = |b,a,E + q(b) − q(a)⟩ for every label, so only a code defect could fail this item. The check runs it for every label 0–6 and flux −6 to 6.
2. **Archived charts.** For each of the 39 strict triples of `long_13952.json` (A, H, B; the window bookings are in `markers.json`) read with bounded reads A's row, the mouths of A and B, and the keys. Recompute the pointed frames and the chart byte. Read the map g and test whether it is an involution. Build both deposited lifts of g exactly from the vertex-turn words and the archived slot's matrix.
3. **Contact exchange A↔B.** Two identical composites sit at A and B, with B's label the transport of A's (ψ_B = L(A→B)ψ_A). A frame-carrying exchange moves A's label to B with L(A→B) and B's label to A with L(B→A). Its phase on identical composites is the round-trip holonomy L(B→A)L(A→B) on ψ_A, times the registered swap sign. Compute it under two lift rules: the archived rule (ascending shortest word, adjoint descending) and the same-word rule (the shortest word of the transport map in both directions). Prediction: the booked map is a half-turn, so the round trip is two half-turns about one axis. The archived rule makes them opposite (holonomy I, phase +1 for every label); the same-word rule makes them equal (holonomy z, phase −1 on weak labels, +1 on colour). *Amended after the audit (M1):* under any rule with L(B→A) = L(A→B)⁻¹ the contact round trip is I identically, for every map and either lift. The archived rule is such a rule, so its +1 is a property of the convention and reads nothing from the archive. The same-word rule is a supplied alternative path, two half-turns in the same sense, one full turn. It is not inverse-consistent: on a backtracking path A→B→A it returns u² = z for a half-turn, so it defines no connection on the gateway graph and is no second lift of one connection. Its contact value z follows from u² = z alone.
4. **Exchange around a face.** For each triple, walk the two faces of the gateway graph through the A–B gateway (next slot (t + 1) mod 3 at each owner, as in `markers.Window.face`). At each owner use the frame pointed at the exit mouth for the outgoing transition and the frame pointed at the entry mouth for the incoming one. Compute every transition map, its slot under the archived rule, its lift, and the ordered product around the face under both rules. Classify each holonomy: port map identity or not; lifted product I, z or non-central (then give its rotation angles in both frames and its traces). If one composite goes A→B directly and the other B→…→A around the rest of the face, the exchange phase is the face holonomy on ψ_A whenever that holonomy is central. No prediction for the face holonomy is made.
5. **Fixed or declared.** The lift would be fixed by the law if (a) the registered dynamics transports the label by it, (b) an archived record determines the sign independently of the slot convention, or (c) a continuity requirement selects one lift. Test each: (a) inspect whether any registered release term involves a chart; (b) compare the archived chart byte with the declared slot rule; (c) test whether the two lifts of map g differ in rotation angle in either frame (a half-turn has angle π in both lifts) and whether both are endpoints of continuous paths of declared generators. If none holds, the sign is a declaration, and so is every exchange sign built from it.

   *Amended after the audit (m5):* (a) builds the SPEC formula H_M = Σ E²/108 + g Σ_{e∈M}(I − S_e), with S_e|a,b,E⟩ = |b,a,E + q(b) − q(a)⟩, from the words and fluxes of nine tree sectors and compares it with the registered generator on single edges and on the priority layers. The only action of the formula on labels is the swap. The declared face chart of the inherited source-free curl step (the RER note `reciprocal_seam/SPEC.md`, line 35, construction c2; `electric.py`, `ElectricField.step`) acts on link and face field values, not on labels.

   *Amended after the audit (M2):* (b) as executed is a consistency check of the declared rule. The chart byte (row byte 24, `signed_chart_index`) is written by the slot rule (`coupled_run.cpp` line 223), so its agreement can fail only through a code defect. The record that carries the lift is byte 31 (`held_choi_raw_plus`), which the runner draws from the declared table `table.prob(chart, trial, blade, arm)` at the booked slot (lines 226 and 250–251). Reproduce bytes 29–32 of every window booking from the declared table and the runner's declared draws, compare slots 30 and 31 in the table, and compare the plus counts of byte 31 by slot with the table. A record fixes the sign only if a lift-dependent byte is produced without the slot rule. X3 can therefore fail only through (a) or (c), and the verdict rests on (a), (c) and the face holonomy of item 4.

### 5 · A native interferometer with no supplied ancilla (2a design)

Registered operations only: one count of the release on a contact (a balanced splitter (I+S)/2 − i(I−S)/2 at equal price), transport across contacts, and the occupancy reading of one home. The registered swap carries a label value unchanged, so every release word is a permutation of the initial labels.

1. **Proof obligation.** Show that on any tree sector holding one single among vacancies the release generator depends on the label only through its charge. Then every occupancy reading is the same function for all labels of equal charge. *Amended after the audit (M3):* every registered-only reading is a function of the charge alone; on this code each charge value occurs in one J class, so these readings cannot show any dependence on J beyond charge. (The weak labels have charge 0 and −1 and z = −1; the colours have charge +1/3 and z = +1.)
2. **Design.** Ramsey on the path A–B–C. Count 1: release on A–B (splitter). Counts 2–5: release on B–C, a round trip of the B arm (two counts move the neutral label to C, two more return it). Count 6: release on A–B (recombiner). B reads its occupancy. The schedule is supplied. Compute with the registered generator of `dynamics.Sector` for labels 4, 5, 1, 2, 3 and a vacancy blank, fields zero. The round trip of the B arm is a closed path of the frame across one contact; under the archived chart rule its holonomy is I. *Amended after the audit (m8):* B's own count record serves as the clock, since all six counts are on the contacts A–B and B–C and each involves B. The supplied schedule AB, BC × 4, AB differs from the law's priority layering, which alternates AB and BC on a path (`dynamics._layers`); the charge-only statement holds for every schedule, because it is a property of the generator. Give the number of fresh copies B needs to record at least one miss with probability 0.95 when the single is a colour rather than a neutral single.
3. **Locked variant, for comparison.** Replace the round trip by two booked chart transports that apply the lifts (a booked operation with a supplied charge reference, not part of the release). The B arm then carries W = L(C→B)L(B→C) ∈ {I, z}, and B reads P(B) = |U_BA U_AA + χ U_BB U_BA|² with χ = ±1 the eigenvalue of W on the label and U the registered one-count step on A–B. Compute it for W = I and W = z.

Predictions. Registered operations only: weak upper 1, colour 1, 2 and 3 identical, weak lower a different function of its charge, blank 0; every reading a function of the charge alone, so no dependence on J beyond charge can show (*amended after the audit, M3*). Locked variant: W = I reproduces the arrival after two counts (weak upper 1, weak lower .997188556, colour .999965254); W = z gives about 0 on both weak labels and leaves colours unchanged.

Controls that can fail: the blank must read 0; colours 1, 2 and 3 must read identically; the weak upper must read 1 with W = I; a supplied ideal spin-½ object that is rotated with its frame (W = −1 by construction) must read 0.

### Criteria, fixed before computing

| Id | Criterion | Could fail on this law |
|---|---|---|
| S1 | Every unitary covariant π is a proper cell map; each proper map has exactly one real solution direction per block; improper maps and non-automorphisms have no unitary solution | yes: exact linear algebra on the declared generator |
| S2 | The commutant of the twelve H_p is the block phases, dimension two | yes |
| S3 | Colour locked to the slow frame, weak to the fast frame, R_fast = Galois(R_slow) on all 120 elements | yes |
| S4 | Every lift in 2I of every half-turn squares to z, and [G, G] = 2I (non-split extension) | yes |
| J1 | z = (−1)^(number of weak labels) on every object of the table | no: z is the declared centre element |
| C1 | The identity component of the covariance group is the block phases; every continuous path from I to z lies in them and moves no port and no label | yes |
| C2 | The continuous pair passes through V_p and ends at I; the family through zV_p ends at z | no: properties of the declared exponentials |
| X1 | The registered swap fixes identical-label words | no: follows from the declared swap; only a code defect could fail it |
| X2 | Recomputed chart bytes equal the archived ones on all 39 triples | yes |
| X3 | The lift of the booked chart is selected by a registered term, a record or continuity | only through (a) or (c); (b) as executed is a consistency check of the declared rule |
| N1 | Registered-only readings are equal for equal charge and the blank reads 0 | yes |

A null in any row excludes one reader on one construction. It says nothing about other readers. *Amended after the audit:* the S1, S4 and C1 wording (m1, m2, m3) and the "could fail" entries of X1 and X3 (m4, M2).

### Independent check

`check_spin_isospin.py` shares no code with the experiment. It imports from RER only the declared generators, `Sector`, `swap_term` and the atomic chart table. It finds the frames from the generators by trace formulas, solves the intertwiner equations for all 120 automorphisms numerically by singular values on the full 5 × 5 problem (not block by block), builds 2I from the 120 unit quaternions of the standard list, and checks the character table against the literature script `subduction.py`. It computes Λ², Λ³ and Sym² by explicit projectors on tensor spaces rather than by character formulas, reads the archive with its own key search and its own face walker, implements the pointed chart rule from the proper maps it derives from rotations of the slow frame, builds every lift by matrix exponentials of the generators, and recomputes the interferometer from the closed two-level formula. It then compares every number and classification with `spin_isospin.json`. *Amended after the audit:* regression checks cover every point the audit found could not fail or was not tested. They are listed in [Changes after the audit](#changes-after-the-audit-14-december-2026).

## Results

Every reading below is level 1 unless marked 2a. Scope and status of each are listed in [Levels and scope](#levels-and-scope).

| Id | Result | Verdict |
|---|---|---|
| S1 | Proper maps: one real solution direction per block on all 60. Improper maps: no unitary solution on all 60; each has a two-dimensional space of antiunitary intertwiners. Gram values 1, (3+√5)/10, (3−√5)/10, 0 for distance 0, 1, 2, 3 | holds |
| S2 | Commutant: one real direction per block (complex dimension 2 on the full 5 × 5 problem) | holds |
| S3 | Colour locked to the slow frame and weak to the fast frame through one port permutation; R_fast = Galois(R_slow) on all 120 elements | holds |
| S4 | Every lift in 2I of each of the 15 half-turns squares to z; the commutator subgroup of the closure has order 120, with one involution against 15 in A5 | holds |
| J1 | z = (−1)^(number of weak labels) on all ten objects | holds (declared) |
| C1 | Identity component = block phases; every continuous path from I to z inside G lies in them and moves no port and no label | holds |
| C2 | Continuous pair through V_p, full slow turn I; families with weak rate 7/2, −3/2, 17/2 through zV_p, full turn z | holds (declared) |
| X1 | Registered swap fixes identical-label words for labels 1, 4, 5 (and, in the check, for every label 0–6 and flux −6 to 6); face cycle rejected by `Sector` | holds (declared) |
| X2 | Recomputed chart byte equals the archived byte on all 39 triples (30 on all) and on all 2,048 window bookings | holds |
| X3 | Lift selected by a registered term (a) or by continuity (c); (b) as executed is a consistency check | neither (a) nor (c); byte 31 records the declared lift and cannot select it: the lift is declared |
| N1 | Registered-only readings equal for equal charge; blank 0; each charge value of a single occurs in one J class | holds |

### 1 · The symmetry group (level 1, declared code, exact over Q(√5))

The covariant pairs are G = {(π_g, e^{iα}R_g ⊕ e^{iβ}W_g) : g ∈ 2I} ≅ (U(1) × U(1) × 2I)/Z₂, with z = diag(1,1,1,−1,−1) identified with the weak phase −1. The closure of the twelve vertex turns has 120 elements with class sizes 1, 1, 12, 12, 12, 12, 20, 20, 30 and the single involution z. Each exact element equals `charts.vertex` and `charts.lifts` numerically.

- **Port rotations alone** (U = I) are no symmetry: the twelve generators are distinct.
- **Label rotations alone** (π = id) are only the block phases e^{iα}I₃ ⊕ e^{iβ}I₂.
- **Only locked combinations** survive. One proper port map π moves the colour block by the slow-frame rotation that carries v_p to v_{π(p)}, and the weak block by the fast-frame rotation that carries w_p to w_{π(p)}. The locking is to both frames at once through one π.
- **The extension does not split.** No lift of the 60 port maps into G is a homomorphism. The weak block carries only the double cover, and only 4 of the 120 elements commute with the charge.
  - Every lift in 2I of each of the 15 half-turns squares to z. In G itself a half-turn lift with weak phase i squares to I, and −I₃ ⊕ I₂ is another involution, so this alone excludes no section.
  - The 60 proper maps form A5, which is perfect, so a homomorphic section would lie in [G, G]. The block phases are central, so [G, G] = [2I, 2I], and the commutator subgroup of the closure has order 120: [G, G] = 2I.
  - 2I has one involution, z, and A5 has 15. A section would embed A5, with its 15 involutions, in 2I, so none exists.
- **Improper maps are realised antiunitarily.** Each of the 60 improper maps has a two-dimensional space of antiunitary intertwiners VK, and no proper map has one (smallest nonzero singular value 1.788854). (I₃ ⊕ σ_y)K realises the antipodal map p → opp(p), which is improper, and its square is z for every pair of block phases: −1 on the weak labels, a declared sign of Kramers type.

### 2 · J content (level 1, declared code)

The irrep labels follow the nLab table relative to each premise's spatial spinor. The lowest j of each irrep is 1 → 0, 2 → ½, 2′ → 7/2, 3 → 1, 3′ → 3, 4 → 3/2, 4′ → 3, 5 → 2, 6 → 5/2, as in `../literature/scripts/subduction.py`.

| Object | (i) slow frame is space | (ii) fast frame is space | z |
|---|---|---|---|
| Vacancy | 1, j = 0 | 1, j = 0 | +1 |
| Colour single (labels 1–3) | 3, j = 1 | 3′, j = 3 | +1 |
| Weak single (labels 4, 5) | 2′, j = 7/2 | 2, j = ½ | −1 |
| Up-type pair Λ²(colour) | 3, j = 1 | 3′, j = 3 | +1 |
| Down, weak ⊗ Λ²(colour) | 6, j = 5/2 | 6, j = 5/2 | −1 |
| Anti-up, weak ⊗ colour | 6, j = 5/2 | 6, j = 5/2 | −1 |
| Three-colour singlet Λ³(colour) | 1, j = 0 | 1, j = 0 | +1 |
| W content Λ³(colour) ⊗ Sym²(weak) | 3′, j = 3 | 3, j = 1 | +1 |
| Weak pair, singlet Λ²(weak) | 1, j = 0 | 1, j = 0 | +1 |
| Weak pair, triplet Sym²(weak) | 3′, j = 3 | 3, j = 1 | +1 |

Up-type pair, Down, Anti-up and W content are Collider catalogue labels for these label contents, with no identification at 2a.

- **The sign of a full turn is the same in both premises.** Under the locked group a weak doublet member has half-integer lowest j, and a weak singlet integer lowest j. The sign z = (−1)^(number of weak labels) is the centre of the declared weak block. It is a property of the declared code, and the J1 row could not fail.
- **The labels themselves depend on the premise.** In premise (ii) the weak block is the discrete analogue of the Jackiw–Rebbi locking on twelve ports: isospin ½ locked to the spatial direction w_p. The locked group is 2I, not SU(2). In premise (i) the isospin is locked to the Galois-conjugate direction, so the weak single is the 2′ irrep, which first appears at j = 7/2.
- **Composites need one more premise.** A content with members at several homes assumes that the charts identify their frames. The table gives the internal content only.

### 3 · The continuous question (level 1, declared code)

- **No continuous symmetry rotates the ports.** The identity component of G is the block phases (C1). Every continuous path inside G from I to z lies in the block phases and moves no port and no label; the weak phase path exp(iθN_w/2) is one of them. So no continuous one-parameter family of covariant pairs exp(θ(L+T)) exists on the declared structure. Every rotation family about one port axis built in this section meets G only at multiples of 72°.
- **Families exp(it(aD_c + bD_w)) about one port axis.** These use only declared projectors, with D_c = P_p − P_opp and D_w = −w_p·σ. The five declared and hedgehog rate pairs below hit G at every multiple of 72° of their spatial angle and fall outside it at 36°. At every angle where the colour block permutes the ports, k·72°/|a|, each family lies in G on some axis only at multiples of 72°. The control meets G only at 360°.

| Family | Colour rate a | Weak rate b | At one spatial 72° | One full spatial turn |
|---|---|---|---|---|
| Declared continuous pair, exp(iθ(H_p − H_opp)) | 1 | 1 | V_p | I |
| Hedgehog, premise (i), slow angle | 1 | −3/2 (or 7/2) | zV_p | z |
| Hedgehog, premise (ii), fast angle | −2 (or 3) | ½ | zV_p³ | z |
| Control, added after the audit | 1 | ½ | outside G | z |

- **Reconciliation with the audit.** The audit's continuous full turn of the port frame is the declared pair at θ = 2π, five vertex turns. That is one slow turn and two fast turns, and it reads I.
  - In premise (ii) it is two spatial turns. Its weak block is the spin-½ hedgehog rotation, but its colour block turns at half the spatial rate. At one fast turn (θ = π) its weak block is −1 on every axis, and its colour block is a half-turn about v_p, which is no symmetry of the ports.
  - In premise (i) each vertex turn is the 72° rotation composed with z, so five turns carry z⁵·z = I.
- **The hedgehog-compatible rotation reads z in both premises.** In the fast frame the isospin turns with the spatial spinor (T = σ/2) and colour turns at −2 (or 3) times the angle. In the slow frame colour turns as j = 1 and the weak block at −3/2 (or 7/2) times the angle.
- **The weak rate alone fixes the sign of the full turn.** With an integer colour rate a and an integer or half-integer weak rate b, the full turn is z^(2b). The control a = 1, b = ½ lies outside G at 72°, 144°, 216° and 288° and still reads z at 360°. The hedgehog rates add the locked points at every multiple of 72°; the sign of the full turn comes from b. This is consistent with C2, which could not fail.
- **The declared generator does not supply these rates.** It fixes a = b = 1. No registered term uses the hedgehog rates.

### 4 · Statistics (level 1; archived history read with the declared chart rule)

1. **Registered exchange.** On a word of two identical labels the swap returns the same word, for labels 1, 4 and 5. So S|a,a⟩ = +|a,a⟩ and g(I − S) vanishes on it. This follows from the declared swap S|a,b,E⟩ = |b,a,E + q(b) − q(a)⟩ for every label, so only a code defect could fail it; the check confirms it for every label 0–6 and flux −6 to 6. `Sector` rejects a face cycle, since the release is defined on trees.
   - **The release acts on labels only through the swap.** The registered generator equals the SPEC formula H_M = Σ E²/108 + g Σ_{e∈M}(I − S_e), with S_e|a,b,E⟩ = |b,a,E + q(b) − q(a)⟩ and q = (0, 1, 1, 1, 0, −3) in thirds (the RER note `reciprocal_seam_v4/SPEC.md`, lines 17 and 23–24). The comparison covers nine tree sectors (171 words), on single edges and on the priority layers, with largest difference 0.
   - **The face chart acts on fields.** The declared face chart of the inherited source-free curl step (the RER note `reciprocal_seam/SPEC.md`, line 35, construction c2; `electric.py`, `ElectricField.step`, lines 128–136) acts on link and face field values, not on labels.
2. **The archived booking map.** All 39 strict triples carry map 15 (a half-turn, 0↔3, 1↔2, 4↔5, 6↔7, 8↔10, 9↔11) at slot 30. All 2,048 bookings of the two windows carry map 15, 1,550 at slot 30 and 498 at slot 31:

   | Window | q = −3 (30 / 31) | q = 0 (30 / 31) | q = +1 (30 / 31) |
   |---|---|---|---|
   | First | 214 / 69 | 204 / 52 | 664 / 205 |
   | Last | 105 / 33 | 94 / 38 | 269 / 101 |

   The run summary (`material/summary.json`, `core_signed_chart_counts`, read whole and checked against the manifest) has nonzero counts only at slots 30 and 31: 40,998,218 and 11,704,678 bookings. Every core booking of the run therefore carries map 15.

   The lifts of map 15 are u = the word (6,6,2,2,2,2,6) and the other deposited word (2,6,2,2,2,2,6,6) = u† = zu, with u² = z. Both have weak q₀ = 0 and colour trace −1: each is a rotation by π in both frames.
3. **Contact exchange A↔B**, on all 39 triples. Under the archived rule the round trip is u†u = I, so the composite exchange phase is +1 for every label.
   - **The +1 is a property of the convention.** The archived rule sets L(B→A) = L(A→B)† = L(A→B)⁻¹. Under any rule with that property the contact round trip is I identically, for every map and either lift, whatever the archive contains. The inverse of each lift is a deposited lift of the inverse map, so such a rule exists for either lift.
   - **The same-word rule is a supplied alternative path.** It gives u·u = z: −1 on weak labels, +1 on colour. It is two half-turns in the same sense, one full turn. It is not inverse-consistent: 27 of the 60 maps return z on a backtracking path A→B→A, so it defines no connection on the gateway graph and is no second lift of one connection. Its value follows from u² = z alone.
4. **Exchange around a face.**
   - The 78 faces through the A–B gateways (both sides of all 39) are hexagons, with map 15 on all 468 steps.
   - Each has composite port map identity and three ascending key steps. The cyclic key pattern is +−++−− up to rotation.
   - Lifted holonomy: I under the archived rule, z under the same-word rule, on every face.
   - The census of the two archived windows, 64,360 closed faces (32,385 and 31,975), is the same: all hexagons, map 15 ×6, three ascending steps, archived rule I, same-word rule z.
   - **The face flux reads the archive.** Under the slot rule (one lift on every ascending key step, its inverse on every descending step), a face of n steps of one half-turn map has holonomy z^(d + n/2), with d the number of descending key steps. On a hexagon this is z^(d+3), since u⁻¹ = zu and u² = z. It is the one exchange result that combines the slot rule with the archived key order. An inverse-consistent rule that chooses the lift contact by contact gives z^(d + n/2 + f), with f the number of flipped contacts on the face: flipping one ascending step of an archived hexagon from u to zu, and its reverse to u, gives z.
   - d = 3 on all 78 triple faces and on all 64,360 window faces, and the archived holonomy equals z^(d+3) = I on every one. The same-word value z = u⁶ follows from u² = z alone.
5. **Round trips over all 60 maps** (declared table). The archived rule gives I for every map, since the descending slot is the adjoint, the inverse. The same-word rule gives z for the 15 half-turns, 8 of the 20 order-3 maps and 4 of the 24 order-5 maps (27 in all), and I for the rest.
6. **Fixed or declared: declared.** X3 can fail only through (a) or (c).
   - (a) No registered release term uses a chart: the generator equals the SPEC formula on all nine test sectors, and the face chart acts on fields.
   - (b) As executed, a consistency check of the declared rule.
     - The chart byte (byte 24, `signed_chart_index`) is written by the slot rule and is reproduced on all 39 triples and all 2,048 window bookings. It can fail only through a code defect.
     - The record that carries the lift is byte 31 (`held_choi_raw_plus`), drawn from the declared table at the booked slot. In that table the raw-arm plus probabilities of slots 30 and 31 differ by up to 0.144283, on 1,652 of 3,768 settings. The corrected arm (byte 32) agrees to below 10⁻¹⁵.
     - Trial, blade and bytes 31 and 32 are reproduced from the declared table and the runner's declared draws (seed 2026120202) on all 2,048 window bookings. Where the slots differ, the same draw would read the other bit at the other slot: on 13 of the 1,550 bookings at slot 30 and 4 of the 498 at slot 31.
     - Byte 31 thus records the lift that the declared rule applied. Its bits are sampled from the declared table at the declared slot, so it cannot select the sign.
     - The plus counts do not resolve the two slots: 794 at slot 30, against 776.85 ± 19.68 expected at the booked slot and 773.02 at the other; 253 at slot 31, against 248.07 ± 11.15 and 249.92.
   - (c) Both lifts of the booked half-turn are rotations by π in both frames, both are words of vertex turns, and inside G they are joined by the weak phase path. Continuity selects neither.

   The composite exchange sign is therefore a declaration, not an outcome of the law. The verdict rests on (a), (c) and the face flux z^(d+3). The archived pairing of the locked full turn z of a weak single with exchange sign +1 holds on the contact by construction and on the faces through d = 3. The supplied same-word rule pairs z with −1 on weak labels, the relation that Finkelstein–Rubinstein and Goldhaber derive from the topology of the configuration space. Nothing on this construction selects either.

### 5 · Native interferometer with no supplied ancilla (2a design: observer B, prepared follow-up)

**Registered operations only.** On a tree sector with one single among vacancies, every release word is a placement of the same label value, and the swap carries it unchanged. The generator therefore depends on the label only through its charge (fluxes enter as E²/108). With path A–B–C and schedule AB, BC, BC, BC, BC, AB, B reads its occupancy:

| Single | P(B) | P(A) | P(C) |
|---|---|---|---|
| Weak upper (4) | 1 | 0 | 0 |
| Weak lower (5) | 0.910998572 | 0.088991702 | 0.000009725 |
| Colour 1, 2, 3 (identical) | 0.998866608 | 0.001133391 | 0.000000001 |
| Vacancy blank | 0 | 0 | 0 |

Every registered-only reading is a function of the charge alone; on this code each charge value occurs in one J class, so these readings cannot show any dependence on J beyond charge. The weak labels have charge 0 and −1 and z = −1; the colours have charge +1/3 and z = +1. The weak singles read 1 and 0.910998572 and the colours 0.998866608, so the readings separate the two J classes through charge, and they also differ within one J class, between the two weak labels.

**Clock, schedule and copies.** B's own count record serves as the clock: all six counts are on the contacts A–B and B–C, so each involves B. The supplied schedule AB, BC × 4, AB differs from the law's priority layering, which alternates AB and BC on a path (`dynamics._layers`); the charge-only statement holds for every schedule. To record at least one miss with probability 0.95 when the single is a colour (miss probability 0.001133392 per copy), against a neutral single that reads 1, B needs ⌈ln 0.05 / ln 0.998866608⌉ = 2,642 fresh copies.

No registered operation rotates the internal label. The doublet is therefore internal isospin, and a spin needs the locked combination: a port map together with a label rotation. Only the booked chart words apply that combination, with a declared lift and, for all but 4 of the 120 lifts, a supplied charge reference.

**Locked variant**, a prepared follow-up with supplied apparatus: booked chart transports on the B arm and a supplied charge reference. B reads P(B) = |U_BA U_AA + χ U_BB U_BA|² with χ the eigenvalue of W = L(C→B)L(B→C). W = I is the archived rule. W = z applies the same-word rule, a supplied alternative rule that neither the archive nor the declared code uses:

| Single | W = I (archived rule) | W = z (same-word rule, supplied) |
|---|---|---|
| Weak upper (4) | 1 | 0 |
| Weak lower (5) | 0.997188556 | 0.002811079 |
| Colour 1, 2, 3 | 0.999965254 | 0.999965254 |
| Vacancy blank | 0 | 0 |

**Controls.** All of them pass:

- the blank reads 0;
- colours 1, 2 and 3 read identically;
- the weak upper reads 1 with W = I;
- a supplied ideal splitter reads 0 for a spin-½ object rotated with its frame (χ = −1) and 1 for χ = +1;
- colours read the same under both rules.

The locked variant reads the declared lift rule. It reads no property that the law selects.

## Changes after seeing results

1. **Weak intertwiner rows.** The first run used q × s with the wrong sign, so it solved for the inverse map. The exact comparison with the group elements stopped the run ("weak solution is q_g") before any reading was written. Corrected; the method is unchanged.
2. **Archived round trip by map.** The first table used the slot of the inverse map for the return step. The return across one gateway books 2g + 1 for the same map g. Corrected; the archived round trip is I for all 60 maps, as the slot rule requires.
3. **Added after seeing every face through the triples carry map 15.** A census of every closed face inside the two archived windows, and the cyclic key pattern of each face. It widens the domain of the face result from 78 to 64,360 faces. No criterion changed.
4. **Added after seeing results, listed here after the audit (m12).** None of these changes a verdict.
   - The 36° off-lattice check of the families in §3.
   - The round-trip table over all 60 maps in §4.5; change 2 records only its correction.
   - The controls "χ = +1 reads 1" and "colours read the same under both rules" in §5.
   - The closed face formula z^(d+3) in §4.4.

## Changes after the audit (14 December 2026)

An independent audit of this experiment on 14 December 2026 found no blocker, three major findings and thirteen minor ones. Each finding and the change that answers it:

**Major findings.**

- **M1. The contact exchange restates the adjoint convention; the same-word rule is a different kind of rule.**
  - §4.3 of the Method and of the Results states that under any rule with L(B→A) = L(A→B)⁻¹ the contact round trip is I identically, so the archived +1 is a property of the convention.
  - The same-word rule is described as a supplied alternative path, not a second lift: two half-turns in the same sense, one full turn. It is not inverse-consistent, and 27 of the 60 maps return z on a backtracking path.
  - §4.4 states the face flux z^(d+3) and its domain. The "declared" verdict rests on the face flux and on tests (a) and (c).
  - The pairing sentence of §4.6 reads: the archived pairing of z with +1 holds on the contact by construction and on the faces through d = 3.
  - JSON: `statistics.rules`, `lift_status.contact`, `lift_status.face_flux`, `lift_status.verdict_rests_on` and `exchange_phase.archived_pairing`; `descending_steps` and `face_flux` on every triple face; `face_flux_z_to_d_plus_half_length` in the face summary and in each window.
- **M2. Test (b) compares the declared slot rule with its own output.**
  - (b) is called a consistency check of the declared rule. X3 is marked as able to fail only through (a) or (c).
  - Byte 31 (`held_choi_raw_plus`) is named as the record that carries the lift, with the reason it cannot select the sign. Trial, blade and bytes 31 and 32 are reproduced from the declared table and the runner's declared draws on all 2,048 window bookings. The plus counts by slot are compared with the table, the optional comparison of the audit.
  - The written-in constants are replaced by computed values. `record_fixes_sign` is False only if every lift-dependent byte (24 and 31) is reproduced from the slot rule, and None otherwise. `continuity_selects_lift` is computed from the rotation angles, the words and the weak phase path of test (c). The verdict is computed from (a), (b) and (c).
  - JSON: `lift_status.test_a`, `test_b`, `test_c` and `x3_can_fail_through`.
- **M3. "No reading separates half-integer from integer J" does not follow from the charge-only proof.**
  - The Method §5, Results §5 and "What this establishes" use the audit's wording: every registered-only reading is a function of the charge alone; on this code each charge value occurs in one J class, so these readings cannot show any dependence on J beyond charge.
  - The JSON flag `separates_half_integer_from_integer_J: false` is replaced by `reading_depends_on_label_only_through_charge: true`, computed by grouping the readings by charge, with `z_of_the_singles_by_charge_thirds` and `each_charge_value_occurs_in_one_J_class`.

**Minor findings.**

- **m1.** S1 states unitary covariance. Item 6 of the Method §1 and a Results bullet add the antiunitary intertwiners: two complex dimensions for every improper map, none for proper maps. (I₃ ⊕ σ_y)K realises the antipodal map and squares to z for any block phases, a declared sign of Kramers type. JSON: `symmetry.antiunitary` and `symmetry.intertwiner_kind`.
- **m2.** The non-split argument adds the step through [G, G] = [2I, 2I] = 2I: the commutator subgroup of the closure has order 120, with one involution against 15 in A5. S4 is restricted to 2I. JSON: six new fields in `symmetry.non_split`.
- **m3.** §3 reads "every continuous path from I to z lies in the block phases and moves no port and no label". It restricts the 72° statement to the families about one port axis built there, and tests each family at every angle where its colour block permutes the ports. JSON: `identity_component.meaning`, `hedgehog_families.domain`, and per row `multiples_of_72_degrees_in_G`, `port_permuting_angles_tested`, `angles_in_G_on_some_axis_degrees` and `in_G_only_at_multiples_of_72_degrees`.
- **m4.** X1 is marked "no: follows from the declared swap; only a code defect could fail it", in the criteria and in the JSON note.
- **m5.** Test (a) compares the registered generator with the SPEC formula on nine tree sectors and replaces the substring search of `dynamics.py`. The declared face chart of the inherited source-free curl step is cited as acting on field values. JSON: `lift_status.test_a` replaces `registered_exchange.terms_in_dynamics_module_naming_a_chart_lift_vertex_or_pulse`.
- **m6.** The JSON level statement reads "Every result is level 1 except the section 5 design, a 2a prediction for B."
- **m7.** The Levels table and the JSON use the scopes "no observer (declared code)" and "no observer (supplied)". The same-word values have their own row with status "supplied alternative rule". The locked Ramsey row reads "prepared follow-up with supplied apparatus; W = z under a supplied alternative rule".
- **m8.** The 2a design names B's own count record as the clock, compares the supplied schedule with the law's priority layering, and gives the copy count 2,642. JSON: `registered_only.clock`, `schedule` and `copies`.
- **m9.** The header, the Levels table and the JSON scope definition state the records read: A's row bytes 22–26 and the incidence of A and B per triple, the gateway records of six owners per face, and two windows of 65,536 rows. B's charge change enters only as a label. JSON: `statistics.records_read` and `levels.scope_definitions`.
- **m10.** §4.2 reads "All 2,048 bookings of the two windows carry map 15, 1,550 at slot 30 and 498 at slot 31" and adds the run summary counts. JSON: `window_census.all_bookings` and `window_census.run_summary`.
- **m11.** §2 reads "the discrete analogue of the Jackiw–Rebbi locking on twelve ports" and notes that the locked group is 2I, not SU(2). §3 states that b alone fixes the sign of the full turn and that the hedgehog rates add the locked points, with the control a = 1, b = ½. JSON: the control row, `full_turn_is_z_to_the_2b` per row, and `hedgehog_families.full_turn`.
- **m12.** Change 4 under "Changes after seeing results" lists the four additions. The Method states that its order cannot be verified from the untracked folder and marks each amendment. Its SHA-256 is recorded in the JSON (`method_section_sha256`, defined in `method_section`). The Method section as audited (lines 9–137 of the audited NOTE) has SHA-256 `cb6676a5905d8089d06cf083c7cd2b32e1741d0682497eb17ab3a9e248951c81`; as amended (lines 9–146) it has `3f3f162a511d1b1c1f8cb2fdde9b847f7fc302ccab468caa81df03da7e5f2e7f`. Before re-audit fix R3 it had `52e5ad7f64d81a53bcef25343b496fd009f0466a4023d62c5ab15bb97a396a34`.
- **m13.** A remark at the first use of "Up-type pair", "Down", "Anti-up" and "W content" (Method §2, repeated under the Results table) states that they are Collider catalogue labels with no identification at 2a. JSON: `j_content.catalogue_names`.

**Numbers.** No number of the audited JSON changed. The new numbers are:

- the antiunitary dimensions, 2 for every improper map and 0 for proper maps, with smallest nonzero singular value 1.788854;
- the commutator subgroup order 120 and the involution counts 1 and 15;
- the face flux on 78 + 32,385 + 31,975 faces, with d = 3;
- test (a) on nine sectors and 171 words, with largest difference 0;
- the table difference 0.144283 on 1,652 of 3,768 settings, and the byte-31 tallies of §4.6;
- the same-word count 27;
- the slot counts 1,550 and 498, and 40,998,218 and 11,704,678 in the run summary;
- the copy count 2,642.

**JSON keys.** These keys were renamed or replaced:

- `separates_half_integer_from_integer_J`, now `reading_depends_on_label_only_through_charge`;
- `terms_in_dynamics_module_naming_a_chart_lift_vertex_or_pulse`, now `lift_status.test_a`;
- `lift_status.reasons`, now `test_a`, `test_b`, `test_c`, `face_flux`, `contact` and `verdict_rests_on`;
- the scope definitions "declared code" and "supplied", now "no observer (declared code)" and "no observer (supplied)".

The RER commit recorded in the JSON moved from `017614dde95c0c8a553e5830bf4aefc61bb18a93` to `36d4f0c992c47723ce7d223d4d0252c924e25f1a`. Every RER input file recorded before the audit has the same SHA-256.

**Regression checks.** `check_spin_isospin.py` adds a check for every point the audit found could not fail or was not tested:

- the contact round trip is I for every map and either lift under any rule whose reverse step is the inverse, and the inverse of each lift is a deposited lift of the inverse map; the archived rule is inverse-consistent on all 60 maps; 27 maps return z under the same-word rule (M1);
- the face flux z^(d + n/2), from the check's own holonomies, on the 78 triple faces and the 64,360 window faces (M1);
- test (a) rebuilt from the SPEC formula; the angles, words and weak phase path of test (c); byte 24 and the byte-31 draw, reproduced with the check's own parser of the table in its C++ layout and its own implementation of the runner's draws; the computed `registered_term_uses_chart`, `record_fixes_sign`, `continuity_selects_lift` and verdict (M2, m5);
- the charge-only flag from readings recomputed with the Sector generator and from the JSON readings, and one J class per charge from the check's own z values (M3);
- unitary and antiunitary intertwiner dimensions, and (I₃ ⊕ σ_y)K on 25 random pairs of block phases (m1); the commutator subgroup, the involutions, the lift with weak phase i and −I₃ ⊕ I₂ (m2);
- the swap for every label 0–6 and flux −6 to 6 (m4);
- the port-permuting angle scan, the predicted elements and the control family (m3, m11);
- the level, scope and status tags (m6, m7, m9); the clock, schedule and copy count (m8); the slot totals and the run summary, checked against the manifest (m10); and the Method hash (m12).

The check reports 1,296 comparisons, against 935 before the audit. On a copy of the JSON with seventeen fields altered, it reported a mismatch for every alteration.

**Publication.** The four files hold no local path and no private name. Both scripts read the RER checkout from the environment variable `RER`, falling back to a `reverse-engineering-reality` checkout beside the Collider root, and the archived run from `SOURCE` or `--run`. RER notes are cited as "the RER note" with their name, and input hashes are recorded under repository-relative names. These edits change no number.

**Re-audit fixes (14 December 2026).** A re-audit of the amended files found every finding applied, no number changed and checks that can fail. It asked for three text fixes:

- **R1. The face-flux formula was stated too generally.** §4.4 and the JSON field `lift_status.face_flux.formula` now state it under the slot rule: one lift on every ascending key step, its inverse on every descending step. An inverse-consistent rule that chooses the lift contact by contact gives z^(d + n/2 + f), with f the number of flipped contacts on the face.
- **R2. Wrong file size.** `material/summary.json` has 2,128 bytes, as in the manifest and in `archive_reads`; 1,710 bytes is the size of `electric-summary.json`.
- **R3. Two Method edits were unmarked.** They now carry the marker: the swap formula and the SPEC line numbers in the premises (m5), and "admit no unitary U" in the predictions of §1 (m1). The Method hash changed accordingly (see m12).
- **Optional points, also applied.** The statement z^(2b) is restricted to an integer or half-integer weak rate b, in §3 and in `hedgehog_families.full_turn`. The run times are given as ranges.

These fixes change no number.

## What this establishes and what it does not

**Established at level 1, on the declared code and the archived records:**

- the covariance group of the twelve port generators and its locking to both frames;
- the J content of every object under either frame premise;
- the sign z = (−1)^(number of weak labels) of one locked full turn;
- the continuous families and their reconciliation with the audit;
- that the frame-carrying exchange sign follows a declared lift rule and is no outcome of the law, on tests (a) and (c) and the face flux z^(d+3);
- that every registered-only reading is a function of the charge alone; on this code each charge value occurs in one J class, so these readings cannot show any dependence on J beyond charge.

**Not established:**

- **The link to 2a.** Observers' spatial rotation of a candidate must be identified with an element of the locked group, so that their 2π rotation acts as z. Which frame of the cell, if either, observers rotate as space is a frame question that a separate experiment tests. Until that link is measured, a half-integer J here is a property of the declared code under a premise.
- **Statistics as an outcome.** It would need a registered process that transports the label with its frame, or a record or requirement that fixes the lift.
- **Anything at 2b.**

No score change is proposed: this is a structural study.

## Levels and scope

| Reading | Level | Scope | Status |
|---|---|---|---|
| Symmetry group (unitary and antiunitary), J table, continuous families with the control, round trips over the 60 maps under the archived rule | 1 | no observer (declared code) | declared code |
| Release generator against the SPEC formula; registered swap on identical labels; face cycle outside the release; detector table at slots 30 and 31 | 1 | no observer (declared code) | declared code |
| For each triple A's row bytes 22–26 and the incidence of A and B (ports, neighbours, reverse slots, keys); for each face the gateway records of its six owners; the two 65,536-row windows with bytes 29–32 of every booking; the run summary. B's charge change enters only as a label | 1 | shared record (several named owners, not observer 0) | archived history |
| Lifts, contact round trips and face holonomies under the archived rule; face flux z^(d+3); bytes 31 and 32 reproduced from the declared table | 1 | shared record | archived history read with declared code |
| Contact and face values under the same-word rule, and its round trips over the 60 maps | 1 | no observer (supplied) | supplied alternative rule |
| Registered-only Ramsey readings, with B's count record as the clock and 2,642 copies | 2a | one observer (B) | prepared follow-up |
| Locked Ramsey readings | 2a | one observer (B) | prepared follow-up with supplied apparatus; W = z under a supplied alternative rule |
| Ideal splitter controls | 1 | no observer (supplied) | supplied |

Definitions: the RER note `INTERPRETATION_AND_TERMS.md`, section “What an experiment tests”, and the Collider manual (`docs/LSS/manual.js`). The scope and status labels are defined in `spin_isospin.json` (`levels.scope_definitions` and `levels.status_definitions`), and the check requires every tag in the JSON to use one of them.

## Files and commands

**Inputs and digests.**

- Archive: the run directory `20261213-v4-r13952-01/observations/level202-r13952` of release `20261203-electric-seams-v1`, manifest SHA-256 `da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`. Bounded reads only: 39 issuer rows and 1,014 owners of incidence, plus the two 65,536-row windows, whose bytes are checked against `markers.json`. `material/summary.json` (2,128 bytes) is read whole and checked against its manifest SHA-256.
- Receipts with SHA-256 in `spin_isospin.json`: `docs/LSS/data/reciprocal_seam_v4/long_13952.json` and `docs/LSS/data/reciprocal_seam_v4/markers.json`.
- RER files with SHA-256 under their repository-relative names, and the RER commit, in `spin_isospin.json`. Added after the audit, all under `model/candidate_laws/reciprocal_seam/`: `SPEC.md`, `coupled/coupled_run.cpp`, `coupled/tables.bin.gz`, and `coupled/joint_structure.py` with `coupled/spin_test/native.py`, whose `table_probabilities` and offsets parse the detector table.

```
export RER=/path/to/reverse-engineering-reality
export SOURCE=/path/to/20261213-v4-r13952-01/observations/level202-r13952
PYTHONPATH="$RER" OPENBLAS_NUM_THREADS=1 python3 -B science/reciprocal_seam_v4/families/spin_isospin/spin_isospin.py \
    --out science/reciprocal_seam_v4/families/spin_isospin/spin_isospin.json
PYTHONPATH="$RER" OPENBLAS_NUM_THREADS=1 python3 -B science/reciprocal_seam_v4/families/spin_isospin/check_spin_isospin.py
```

Run from the Collider root with Python 3.13.7, NumPy and SciPy. Both scripts read the RER checkout from the environment variable `RER`, falling back to a `reverse-engineering-reality` checkout beside the Collider root, and the archived run from `SOURCE`; `--rer` and `--run` override them. The experiment takes about 15–30 s and the check about 20–40 s, depending on the machine. Two runs give byte-identical JSON, and the check reports every comparison and exits non-zero on any mismatch. The check imports from RER only `booked_generators`, `_entries`, `Sector` and `swap_term`. It reads the declared detector table `coupled/tables.bin.gz` as data, parsed in its C++ layout, `manifest.json` and `material/summary.json` from the run, and the character table from `../literature/scripts/subduction.py`.
