# Weak currents: how the v4 exchanges read to observers who use W and Z

14 December 2026 · law `reciprocal_seam_v4` · cut `level202-r13952` · campaign `20261213-v4-r13952-01` · release `20261203-electric-seams-v1` · seed 2026120202 · shot 0 · manifest SHA-256 `da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`

**What this tests.** Level 1, the substrate: the v4 swap between two weak singles, its line in a supplied detuning, the analyzer correlations of the archived strict pairs, the charge one swap moves, and how far a swap reaches per count on a tree. Level 2a enters only as a description. Under a supplied dictionary premise the swap is rewritten as charged and neutral contact currents. The premise identifies the weak labels upper 4 and lower 5 with the two components of a weak-doublet field in the observers' effective description, and the swap terms with that field's currents. No observer here measures a field, a propagator, an energy or a distance, and no weak mixing angle or ρ parameter is predicted. Level 2b is not tested.

**Observers and scope.** The observers are homes A and H of each audited strict pair and every core home that owns a gateway. Each strict repair is a shared record of A and H (archived history). Its labels and write flux come from the electric copy and its weak terminal fields from the matched coupled copy. The sharp charge read is a shared record too: the producer writes one joint outcome for both strict ends. The analyzer correlations and the port census compare several observers (archived history), and the archived analyzer values follow the producer's declared table and rule. Each flip probability is one observer, home A on its own matched counts. The line and range tests compare such copies, and their values are finite implications of declared pieces. The Fierz form, the singlet phase and the charge table are declared code. The detuning offsets, the seam reference, the mediator ladder, the ideal and triplet inputs, the connected analyzer, the simultaneous generator and the path media are supplied, and none of them is an observer's record.

## Method (written at 10:48, before any computation)

### Question

Observers who describe weak processes with W and Z bosons read three things: the operator form of the interaction, its dependence on energy, and the weak isospin of the states it acts on. What do these readings give for the v4 exchange? Does any archived strict pair or exchange supply a source specific to W⁺, W⁻ or Z?

### Named alternatives and what each predicts

| Alternative | Line in the detuning d | Isospin reading of the strict pair | Range per count |
|---|---|---|---|
| Contact exchange (the registered g(I − S)) | One line centred at d = 0, half-width g = π/4 | Whatever the strict write gives | Zero beyond one link |
| Massive mediator at energy M (supplied control) | An extra line near \|d\| = M, and a narrower central line | Not fixed by the mediator | Can be nonzero through intermediate levels |
| Weak singlet (isospin 0) | – | XX = YY = ZZ = −1 | – |
| Triplet m = 0 (isospin 1) | – | XX = YY = +1, ZZ = −1 | – |
| Classical anticorrelated mixture | – | XX = YY = 0, ZZ = −1 | – |

The brief lists the triplet m = 0 reading as "−1, +1, +1". That is (ZZ, XX, YY). In the order XX, YY, ZZ it is +1, +1, −1. The mixture equals half singlet plus half triplet m = 0, so ⟨σ⃗·σ⃗⟩ = −1 and its isospin-one weight is 1/2. The weight is (⟨σ⃗·σ⃗⟩ + 3)/4 for every two-doublet state.

### Parts and predeclared criteria

**(a) Fierz form.** A finite implication of the declared swap. It changes no score.

- A1. Exact (SymPy): on two weak singles, SWAP = ½I + σ⁺⊗σ⁻ + σ⁻⊗σ⁺ + ½σz⊗σz = (I + σ⃗·σ⃗)/2.
- A2. Exact: the registered `swap_term` on the labels upper 4 and lower 5, with the link, equals (I + σzσz)/2 ⊗ I + σ⁺_a σ⁻_b ⊗ T⁺³ + σ⁻_a σ⁺_b ⊗ T⁻³. Here T shifts the outward link reading at a by one third of e. The check runs on a truncated link range and on every state whose image stays inside it.
- A3. Exact: with the electric price removed, g(I − S) has eigenvalue 0 on the three dressed triplet states and 2g on the dressed singlet. The pair frequency 2w = 2√(g² + d²) equals 1.573005259 at \|d\| = 1/24, and 2g = π/2 at d = 0.
- A4. On the full six-level label space (vacancy and five singles), SWAP = I/6 + ½ Σ λᴬ⊗λᴬ over the 35 generalized Gell-Mann matrices, to 10⁻¹². This shows what else the same contact carries.

**(b) Line-shape scan.** Calculated on fresh copies with supplied apparatus.

- Preparation: the 39 audited strict pairs A–H (`observer-audit.json`, `long_13952.json`), read from the archive by bounded seeks. Isolate A–H as in the W/Z entry of BOSONS.md. Keep the primary write F from A's side and start from the two observed labels. Only A and H continue, with no readout before the selected count.
- Supplied apparatus: an integer link offset δ in thirds of e, so that the A–H link reads F + δ. This needs a supplied exterior that keeps Gauss's law at both ends. The grid is δ = −130 … 130. With an exchange change q = ±3 this sets d = q(2(F + δ) + q)/216 in steps of 1/36. The native grid holds the odd multiples of 1/72, so d = 0 itself is not on it.
- Reader: the flip probability P(n, d) that A records a changed label at counts n = 1 … 12, computed with the registered `Sector` of `dynamics.py`. The line is L₁₂(d), the mean over n = 1 … 12. The long-count line L∞(d) is ½g²/(g² + d²) in closed form. Centre: the midpoint of the two half-maximum crossings, found by linear interpolation. Width: half the distance between them. Peaks: local maxima above half the global maximum.
- B1. For each pair, offset and count, `Sector` agrees with (g sin(nw)/w)² to 10⁻¹².
- B2. Contact line: exactly one peak above half maximum. Its centre lies within 0.01 of d = 0. Its half-width on L₁₂ lies within 15 % of g. On L∞ the half-width is g exactly (SymPy).
- B3. Positive control (supplied, not the law): a two-step ladder i → m → f with the same g. The mediator level m sits at energy M = 2.0 rad per count above the mean of i and f. The two ends keep their v4 prices −d and +d. The reader is "A has changed its label" (m or f). The control passes if L₁₂ has a peak above half maximum within 0.25 of \|d\| = M. If it fails, the reader is not trusted.
- B4. Blank: identical labels (4,4) and (5,5) give zero flip at every offset and count. Reversal: exchanging the two observed labels (q → −q) gives the same line in d.
- B5. Report the peak height in units of the unitarity limit of the two-word orbit, and the pair frequency at the archived pairs and its origin.
- Scoring for (b): a finite-energy resonance requires a line centred at \|d\| > 1/12 (three grid steps) or a second peak above half maximum. Otherwise the reading is: a contact, with no finite-energy pole on this reader.

**(c) Weak isospin of the strict pair.**

- C1. Reader controls (exact): ideal singlet, triplet m = 0 and mixture give (XX, YY, ZZ) = (−1,−1,−1), (+1,+1,−1) and (0,0,−1).
- C2. Law state (exact): build the strict write from the registered `repair_terms` (`charged_write` with `flux_after`), including the collar coin and the link. Three readers:
  1. connected: matter and link together, with the link shift that keeps Gauss's law at both ends (the process operation acts on the whole preparation);
  2. matter only: link and collar traced, the reader of the archived terminal fields;
  3. after the sharp charge read: link projected on its outcomes.

  Prediction from the parent text: singlet on the connected reader, (0,0,−1) on the other two. A supplied dressed triplet m = 0 with the same link imprint must read (+1,+1,−1) connected and (0,0,−1) matter-only. This is the control that could fail.
- C3. Archive census, streamed over all core rows. Select active formed halves: payload 2, terminal status 1, dependency closed. Tabulate the joint signs `weak_joint_raw` and `weak_joint_corrected` by analyzer pair `weak_axes`, trial and route.
  - Idle trial, corrected arm: C(X,X) and C(Y,Y) within 0.1 of 0, C(Z,Z) = −1, and off-diagonal pairs within 0.1 of 0.
  - Every trial with an X or Y analyzer on the active half: \|C\| ≤ 0.02.
  - Idle raw arm, Z/Z: within three standard errors of the pinned table value `corr` for each chart.
- C4. Reciprocal record: the passive partner's own fields (`held_partner_axis`, `held_partner_bits`) match the active row. The check covers every pair whose partner lies in the same streamed chunk.
- C5. Sharp read: on every active formed pair with both settled charges read, one end reads 0 and the other −3.
- Scoring for (c): an isospin-one signature needs a reading that the singlet with its link record cannot give. That means a connected XX or YY above 0, or a connected ⟨σ⃗·σ⃗⟩ above −1. The matter-only (0,0,−1) does not qualify, because it ties the singlet and the triplet m = 0.
  - *Correction after the audit.* The singlet gives ⟨σ⃗·σ⃗⟩ = −3, so a reading that the singlet cannot give is a connected ⟨σ⃗·σ⃗⟩ above −3 beyond its error, not above −1. No reading changes: the connected reading is −3 exactly.

**(d) Charge reach.**

- D1. Enumerate all 30 ordered pairs of distinct labels with the registered `swap_term`. Report the link change Δ = q(b) − q(a). Prediction: weak labels {0, 4, 5} give Δ ∈ {0, ±3}, and only exchanges that move the lower carry charge.
- D2. On one contact, the two endpoint records of "−e from A to B" equal those of "+e from B to A": the same word, the same link change. The count of distinct records is 1.
  - *Correction after the audit.* The first implementation called the same swap twice and could not fail. D2 now reads each contact from both ends: from A as \|a, b⟩ with outward link reading E, and from B as \|b, a⟩ with outward reading −E.

**(e) Range through intermediate homes** (added from literature notes 1 and 2).

- Preparation: paths of r + 1 homes A–m₁…–B with A upper, B lower and intermediates upper (also vacancy and colour for r = 2). Links start at 0 with a supplied balancing exterior, and the priority runs along the path. Everything except r is matched.
- R1. Registered layered update: the amplitude to exchange the probes with the medium restored after one count is exactly 0 for r = 2 and r = 3. So V(2)/V(1) = V(3)/V(1) = 0.
  - *Renamed after the audit.* This "V" is a ratio of count-one exchange probabilities. The results call it P(r), to keep it apart from the effective coupling V(r) of level 2a.
- R2. Positive control: the counterfactual single exponential of overlapping contacts (`Sector.simultaneous`) gives a nonzero count-one exchange at r = 2. If it gives zero, the reader is not trusted.
- R3. Over counts, the exchange at separation r appears first at count r, under the priority that moves the lower toward A first. Report the intermediate words. Each intermediate must be a matter word with the probe label displaced, with a unique link reading, and with one word per position. An exchanged SU(2) adjoint would need three degenerate intermediate levels.
  - *Dropped after the audit.* The criterion cannot tell an adjoint from placements. The swap permutes a fixed inventory of labels, so every intermediate word is a placement of the probe's own labels, and a level of equal price is a set of placements, not three isospin components. The audit gave as reason that no medium can produce a threefold level. A vacancy path with r = 3, added after the audit, has two: the lower at one home and the neutral upper at any of three.

**(f) Port histogram** (literature note 4, kept as a check of the archive). For core contacts, count the native port of each gateway by decision: strict, quiet or abstained. Prediction: strict births use the ports in proportion to the enrolled contacts. The loads are drawn independently of ports, and no production axis is recorded. A flat ratio says nothing about J ≥ 1 for an unpolarized source. A non-flat ratio would be a port preference of the births, to be explained before any reading of spin.

### Premise classes

| Premise | Class |
|---|---|
| Labels, charges q, swap, g = π/4, electric factor 1/108, strict write with the weak-determinant phase | Declared by the law |
| Analyzer axes, joint signs, partner mirror, settled charges, ports, decisions | Recorded in the archive. The joint signs are samples of the producer's calculated probabilities (coupled_run.cpp, SHA-256 equal to the manifest's `native_kernel_sha256`) |
| Isolated A–H pair, released and evolved | Calculated on a fresh copy |
| Link offsets δ, mediator ladder, ideal reader inputs, dressed triplet, path media, connected reader | Supplied |

*Added after the audit.* Two more premises are supplied. The seam reference places the archived pairs at \|d\| = 1/24: it assumes that the prepared seam reads zero absolutely, while the archive gives F as a change from the prepared seam value. The dictionary premise of every level-2a description identifies the weak labels with an observers' doublet field and the swap terms with its currents.

### Scoring rule (fixed by the coordinator)

W⁺, W⁻ and Z earn Source only if an archived region or pair carries a weak isospin-one signature, or a resonance at finite energy that distinguishes a mediator from the contact exchange. Otherwise state the exclusion on this reader. Part (a) alone changes no score.

### Literature notes and what they changed

- Notes 1 and 2 (range, and when a Fierz term counts as boson exchange) added part (e).
- Note 3 (Breit–Wigner heights) added the peak height in unitarity units and the plain statement in (b).
- Note 4 (port histograms) added the check (f). It cannot test J here, and the note says why.
- Note 5 (whole-preparation process operations) fixed the connected reader in (c): it acts on matter and link together. It also fixed its untreated copy (no write) and the dressed-triplet control that could fail.

### Levels, scope and provenance (added after the first results; no number or criterion changed)

The levels follow the three questions of the Collider manual (`docs/LSS/manual.js`, served as `/v4/help.html`) and RER `docs/INTERPRETATION_AND_TERMS.md#what-an-experiment-tests`: 1 Substrate, what survives repair; 2a Effective quantum fields, what a detector can distinguish; 2b Emergent consensus universe, what the observers agree on and can reconstruct together. As the manual says, a detector reading belongs to the observer who made it.

| Part | Level of the reading | Scope | Provenance | Link to another level |
|---|---|---|---|---|
| (a) Fierz form | 1: the declared swap on two weak singles | Several observers: both endpoint homes and their link | Declared code | A 2a description under the dictionary premise. The rewriting is exact; it is not an observer record. |
| (b) Line shape | 1: flip probability of an isolated A–H pair on a fresh copy, against a supplied detuning in units of the update per count | One observer per copy (home A on its own matched counts); the line compares copies, so several observers | Declared code: a finite implication of the two-word orbit, g = π/4 and E²/108. The offsets, the exterior, the sharp-read start and the seam reference are supplied. The mediator ladder is supplied apparatus. | None measured. An energy line at 2a needs the observers' own clocks and an energy calibration. |
| (c) Isospin, law readers | 1: analyzer correlations of the strict write on a fresh copy | Several observers: A, H and their link | Declared code (the −½ phase of `charged_write`); the connected analyzer is supplied; the ideal inputs and the dressed triplet are supplied apparatus | Calling the singlet "weak isospin 0" is a 2a description under the dictionary premise. |
| (c) Isospin, archive census | 1: joint signs, mirror fields and settled charges of the archived pairs | Several observers (A and H); the mirror C4 and the sharp read C5 are shared records | Archived history; the values follow the producer's pinned table and rule, which are declared code | As above. |
| (d) Charge reach | 1: link change of each swap | Several observers: both homes and their link | Declared code | The names W⁺ and W⁻ belong to a 2a description. |
| (e) Range | 1: exchange through intermediate homes on trees, counted in homes and counts | Several observers: both probe homes and the homes between them | Declared code (the layer rule); the media, the exterior and the priority order are supplied; the simultaneous generator is supplied apparatus | The observer comparison at 2a and 2b is named below and not run. |
| (f) Port histogram | 1: native ports of core gateways | Several observers: a cut sum over gateway owners | Archived history | None. |
| The 39 audited pairs | 1: strict repairs | Shared record of A and H, read on two matched copies (electric and coupled) | Archived history | None. |

In the JSON every labelled block has `level`, `scope` and `provenance` fields, and supplied pieces are listed under `supplied_not_an_observer_record`. The provenance class `supplied apparatus` marks reader checks on supplied inputs. The five `effective_reading` blocks (level `effective_field`) carry the status "description, not measured" and the dictionary premise. `range.geometry_reading` (level `consensus_geometry`) has the status "not tested". No reading here is a prepared follow-up whose value the declared pieces leave open.

## Results

RER is read at commit `ea644b2ff66d9025a921f59eb0f5c68baa93862e` and never edited. The script checks the manifest digest and that the RER source of the producer equals the manifest's native kernel (`18e3153e…`). The JSON records the SHA-256 of every input read or imported: 15 RER files (the imported modules, the producer source and the pinned table), three receipts, the electric summary and the five streamed archive files.

### (a) Fierz form · level 1, described at 2a · several observers · declared code

- A1 pass. SWAP = ½I + σ⁺⊗σ⁻ + σ⁻⊗σ⁺ + ½σz⊗σz = (I + σ⃗·σ⃗)/2. Exact in SymPy, and again in Gaussian integers in the check. In J⃗ = σ⃗/2 this is I − S = ½ − (J⁺_aJ⁻_b + J⁻_aJ⁺_b) − 2J³_aJ³_b = ½ − 2J⃗_a·J⃗_b, with J± = J¹ ± iJ².
- A2 pass. The registered `swap_term` on labels 4 and 5 equals the dressed form on all 94 columns whose image stays in the link range −12 … 12. The term σ⁺_aσ⁻_b moves the lower, charge −e, from a to b and shifts the outward link at a by +3 thirds. The term σ⁻_aσ⁺_b shifts it by −3. The neutral term ½σz⊗σz leaves the link alone.
- A3 pass. g(I − S) = g/2 − 2g J⃗_a·J⃗_b. Its eigenvalues are 0 on the three dressed triplet states and 2g = π/2 on the dressed singlet. The exchange acts only in the isospin-zero channel. The Cartesian components J¹J¹, J²J² and J³J³ carry 2g each, which is the SU(2) invariance of the swap. In the ladder basis the charged terms J⁺_aJ⁻_b and J⁻_aJ⁺_b carry g each, and the neutral term J³_aJ³_b carries 2g.
- Pair frequency. 1.573005259 = 2√(g² + (1/24)²) = √(36π² + 1)/12 radians per count. It is the splitting of the two eigenvalues of the update generator on the two-word orbit {\|u, l, F+3⟩, \|l, u, F⟩}: the singlet–triplet splitting 2g, widened by the electric detuning d = ((E+Δ)² − E²)/216. The archived pairs sit at \|d\| = 1/24 only if the prepared seam reads zero absolutely. The archive gives F as the change from the prepared seam value, with no absolute balanced initialization (`material/electric-summary.json`), so that reference is a supplied premise. At d = 0 the splitting is 2g = π/2 = 1.570796327.
- A4 pass. On the six labels, SWAP = I/6 + ½Σλᴬ⊗λᴬ over 35 generators, error 3.3·10⁻¹⁶ (8.9·10⁻¹⁶ in a seeded random orthonormal basis in the check). The same swap is a U(6) current–current contact. The weak doublet is one block of it.

Effective reading (level 2a, a description, not measured; no score). Under the dictionary premise the swap reads as the contact current–current term g/2 − 2g J⃗_a·J⃗_b. A W or Z propagator would replace the constant strength by g_W²/(M² − q²). That adds a dependence on the energy and momentum transfer, and a pole at q² = M². A contact has neither, and the propagator form reduces to a contact only for q² ≪ M². The electric price is the separate link term E²/108 and enters here only as the detuning. This description predicts no weak mixing angle and no ρ parameter: the dictionary premise fixes neither how observers would normalize their neutral current nor how they would mix it with the electric one.

### (b) Line shape · level 1 · one observer per copy, compared across copies · declared code

- The 39 pairs fall into four classes by (F, q): (−3, +3) 17 pairs, (0, −3) 12, (0, +3) 3, (+3, −3) 7. With the seam reference above, every archived pair sits at \|d\| = 1/24.
- B1 pass. `Sector` agrees with (g sin(nw)/w)² at every pair, offset and count to 1.8·10⁻¹⁴. The check rebuilds the lines by eigendecomposition and agrees to 5.3·10⁻¹³.
- B2 pass. All four classes give the same line in d. The count-mean line L₁₂ has one peak above half maximum. Its centre is 0.000. Its half-width is 0.8239 on the native grid, 0.8233 on a fine grid and 0.8235 by bisection in the check, that is 1.048 g. The long-count line is L∞(d) = ½g²/(g² + d²), with half-width g exactly.
- B3 pass (supplied apparatus). The supplied ladder with a mediator level at M = 2.0 shows a side line at d = −2.139 on the grid (−2.132 by continuous search, height 0.509 against a half maximum of 0.302) in the "A changed" reader, next to its central line. The reader can see a shifted line.
- B4 pass. Identical labels never flip. Exchanging the two labels gives the same line in d. Its centre in link offset moves from 1.5 to 4.5 thirds.
- B5. The per-count transfer reaches 1 only at d = 0, which needs a half-integer link offset off the native grid. That is the declared property of g = π/4 that two contacts give S (v4 SPEC line 30). On the native grid the largest transfer in counts 1–12 is 0.99969, at \|d\| = 1/72 and count 2. At the archived \|d\| = 1/24 it is 0.99719, on the seam premise. The count-mean height at the line centre is 0.5. The two-word orbit holds one dressed singlet and one dressed triplet state, and the transfer is their interference. Calling 1 the unitarity limit of a single resonant channel is an analogy.
- The native link grid holds d only at odd multiples of 1/72, so d = 0 needs a half-integer offset. In the link reading the centre sits at E = −q/2, half a charge quantum from every archived pair.

Reading. The line is the Rabi line of the isolated contact: one peak at d = 0, with a width set by g, and no pole at finite energy. No line is centred at \|d\| > 1/12 and no second peak appears. This is a finite implication of declared pieces, not an outcome of the process. An isolated A–H pair has a two-word orbit, so its line is the isolated-contact formula (g sin(nw)/w)² of v4 SPEC line 34 for every pair, offset and count, with g = π/4 and the price E²/108. A finite-energy resonance needs a third word, and the two-home preparation has none by construction. The mediator control shows that the reader would resolve a third level. The preparation contains no level for it to find. The scoring condition for a finite-energy resonance is not met, and that exclusion is declared.

Effective reading (level 2a, a description, not measured). d is in units of the update generator per count. Under the dictionary premise, and with an energy calibration that this experiment does not supply, observers would read an isolated contact line: centred at d = 0, half-width 1.048 g on the mean over counts 1–12 and g on the long-count line. To read d as an energy, observers need their own clocks and an energy calibration. Neither is supplied here.

### (c) Weak isospin · level 1 · several observers · declared code and archived history

C1 pass (supplied apparatus). The reader returns (−1,−1,−1), (+1,+1,−1) and (0,0,−1) for the ideal singlet, triplet m = 0 and mixture.

C2 pass (declared code). The law state is built on a fresh copy, exactly, for both orientations and F₀ ∈ {−3, 0, 5}. All six give the same readings:

| Reader | XX | YY | ZZ | ⟨σ⃗·σ⃗⟩ | Isospin-one weight |
|---|---|---|---|---|---|
| Connected (matter and link) | −1 | −1 | −1 | −3 | 0 |
| Matter only (link and collar traced) | 0 | 0 | −1 | −1 | ½ |
| After the sharp charge read (two link outcomes 3 thirds apart, ½ each, one matter word each) | 0 | 0 | −1 | −1 | ½ |
| Supplied dressed triplet, connected (supplied apparatus) | +1 | +1 | −1 | +1 | 1 |
| Supplied dressed triplet, matter only (supplied apparatus) | 0 | 0 | −1 | −1 | ½ |

The exchange sign on the formation link is −1 for the strict write, +1 for the dressed triplet and 0 for the untreated copy. The control reads the triplet on the connected reader, so this reader could have failed.

The connected singlet is fixed by a declared piece: the −½ amplitude on (lower, upper) in `charged_write`. A write with +½ reads the triplet on the same reader. The singlet is not an outcome of the process.

C3 pass, the archive census (several observers, A and H; archived history). All 296,040,529 rows were streamed, and the five files match the manifest digests. The census holds 3,567,887 active formed halves on core homes (payload 2, terminal status 1, dependency closed). Their joint signs are samples of the producer's calculated probabilities.

| Idle trial, corrected arm, C(own, held) | held X | held Y | held Z |
|---|---|---|---|
| own X | −0.006 (n 2,488) | +0.003 | +0.001 |
| own Y | +0.019 | +0.020 (n 2,619) | −0.024 |
| own Z | 0.000 | −0.021 | −1 (n 2,491) |

Every entry except ZZ has a 95 % interval of about ±0.04 around its value. ZZ is −1 on every read (interval −1 to −0.997). On all trials with an X or Y analyzer on the active half, C = +0.00005 (raw arm) and +0.00003 (corrected arm), n = 2,379,640, intervals ±0.0013. Idle raw Z/Z reads occur only on chart 30: C = −0.316 (n 2,491) against the table value −0.309, z = −0.36.

The producer rule fits the joint signs. Over the cells with a random outcome, χ² = 2,826.6 on 2,826 cells (raw) and 2,834.0 on 2,800 cells (corrected). The 26 deterministic cells have no violation. The rule is: correlation = table value if the active analyzer is Z and (route = partner or held = Z), otherwise 0 (`coupled_run.cpp` lines 263–264). The table is the singlet's value −R for the trial's rotation R (`make_tables.py`, `spin_correlation`).

Where the archive can tell the singlet, the triplet m = 0 and the mixture apart, it reads the singlet, and that reading is declared. On the singlet a rotation of either analyzer gives the same table value, so a comparison with another state needs the side of the rotation. The producer turns the stock of the lower-address end, the active half, and keeps its partner as an untouched reference until readout (`coupled_run.cpp` lines 279–280). A state with correlation matrix M then reads C = R M. In the own-Z, held-X/Y cells this predicts the table value T for the singlet, 0 for the link-traced mixture and −T for the triplet m = 0. A fit C = κT over those cells, weighted by the reads (the audit's method), gives:

| Own Z, held X or Y | Arm | Cells | Reads | κ | χ² at κ = 1 (singlet) | χ² at κ = 0 (mixture) | χ² at κ = −1 (triplet m = 0) |
|---|---|---|---|---|---|---|---|
| Route = formation partner | raw | 314 | 434,888 | 1.0008 ± 0.0024 | 274.6 | 177,435 | 9.55·10⁶ |
| Route = formation partner | corrected | 288 | 399,013 | 1.0042 ± 0.0042 | 305.7 | 56,403 | 341,509 |
| Other route | raw | 314 | 356,989 | −0.003 ± 0.003 | 2.01·10⁶ | 345.6 | 1.97·10⁶ |
| Other route | corrected | 288 | 327,567 | −0.005 ± 0.005 | 70,276 | 244.5 | 68,799 |

On the formation route the archive follows the singlet table: the χ² at κ = 1 has p = 0.95 (raw) and 0.23 (corrected). On another route it reads 0, as the producer's rule writes. In the own-X/Y, held-Z cells all three states predict T, and the archive reads 0 on both routes and both arms (κ from −0.004 to +0.002; χ² at κ = 1 from 70,775 to 2.47·10⁶ on 288 to 314 cells). These X/Y zeros are the producer's apparatus rule (`coupled_run.cpp` lines 263–264). They are not the matter-only reading of any two-weak state. The idle raw Z row shows the same split by route:

| Idle trial, raw arm, own Z | Route = formation partner | Other route | Singlet table, charts 30 and 31 |
|---|---|---|---|
| held X | −0.484 (n 1,431) | −0.008 (n 1,107) | −0.500 |
| held Y | −0.789 (n 1,392) | −0.019 (n 1,162) | −0.809 |
| held Z | −0.329 (n 1,388) | −0.300 (n 1,103) | −0.309 |

Pooled over the two routes, the raw idle cells read ZX = −0.277 (n 2,538) and ZY = −0.439 (n 2,554). Only the corrected idle reader ties the singlet, the triplet m = 0 and the mixture. There the trial's rotation is the identity, the table's Z row is (0, 0, −1), and all three states read (0, 0, −1). Every archived weak value is set by the producer's declared table and rule, and no cell reads an isospin-one state.

For auditors: the parent law's FINDINGS.md reports the singlet on matter alone for an earlier archive. There, in 34,516 corrected idle equal-axis trials, the partners always reported opposite outcomes. In this electric release the producer's source says that the formation flux distinguishes the two initial weak charges, that a distinct route records their change as well, and that the apparatus reads matter and traces out the links. Its rule keeps the singlet table's Z row on the formation route and writes 0 elsewhere.

C4 pass (shared record; a producer consistency check). On all 3,563,968 active halves whose partner lies in the same streamed chunk, the passive partner's own fields mirror the active row and point back to it. Every such partner has terminal status 3, the passive formed partner. The producer writes the partner's held fields from the active row in `acquire()` (`coupled_run.cpp` lines 286–289), so this check holds by construction and could not fail. It shows that the archive was written consistently. The other 3,919 halves have partners in another chunk. The audit checked all of them by random access: all mirror, all read 0 and −3, and every partner has terminal status 3.

C5 pass (shared record). On the same 3,563,968 pairs one end reads settled charge 0 and the other −3. The electric producer writes one joint outcome for both strict ends (`electric-summary.json`: "both strict endpoints share one joint outcome").

Effective reading (level 2a, a description, not measured). Calling the connected singlet "weak isospin 0" uses the dictionary premise: the two singles become doublet excitations of an effective field. Under the declared charge table each single has Y = −½, so two singles have Y = −1. No two-single state has the (T, T₃, Q) of W⁺ (1, +1, +1), W³ (1, 0, 0) or W⁻ (1, −1, −1). The two-single triplet has Q = T₃ − 1. Same-label neighbours (upper, upper) and (lower, lower) are isospin-one product states by their labels alone, with Q = 0 and −2e. They match none of the three, and their isospin is fixed by the labels. They were not counted in the archive.

### (d) Charge reach · level 1 · several observers · declared code

- D1 pass. Over the 30 ordered pairs of distinct labels the link changes by Δ ∈ {−4, −3, −1, 0, +1, +3, +4} thirds. On the weak labels {vacancy, upper, lower}, Δ ∈ {−3, 0, +3}. The charged weak swaps are (vacancy, lower), (lower, vacancy), (upper, lower) and (lower, upper). Each one moves the lower. The upper–vacancy swap moves no charge. Swaps between a colour single and a weak single move e/3 or 4e/3. They are not weak exchanges.
- D2 pass. Read from A as \|a, b⟩ with outward link reading E, and from B as \|b, a⟩ with outward reading −E, each contact gives the same words and opposite link readings. This holds for every ordered pair of distinct weak labels and E from −9 to 9, 114 cases. With the lower at A, "−e from A to B" reads (upper, lower, +3) from A, and "+e from B to A" reads (lower, upper, −3) from B: one record. A rule that ignored the reading side fails this test in the check.

Effective reading (level 2a, a description, not measured). Under the dictionary premise a weak exchange carries 0 or ±e. A W⁺ reading of a swap is the W⁻ reading in the other direction. One contact leaves one record, so W⁺ and W⁻ stay tied.

### (e) Range through intermediate homes · level 1, on trees · several observers · declared code

| Separation r (homes) | Count-one exchange, registered update | Count-one exchange, simultaneous control | First count with exchange (lower moves toward A first) | Probability at that count | Largest in counts 1–12 |
|---|---|---|---|---|---|
| 1 | 0.4997 | 0.4997 | 1 | 0.4997 | 0.9972 |
| 2 | 0 | 0.0745 | 2 | 0.2497 | 0.7925 |
| 3 | 0 | 0.00524 | 3 | 0.1248 | 0.5668 |

- R1 pass, fixed by declared code. P(2)/P(1) = P(3)/P(1) = 0 at count one in the registered layered update, computed from the path amplitudes. P(r) is the probability that the probes have exchanged after count one at separation r. It is not the effective coupling V(r) of level 2a. The zero follows from the declared layer rule (`dynamics._layers`; v4 SPEC lines 42 and 64): within a layer the active contacts have disjoint endpoints. R1 could not have failed.
- R2 pass (supplied apparatus). The counterfactual single exponential of overlapping contacts gives P(2)/P(1) = 0.149 and P(3)/P(1) = 0.0105. The reader sees range where the generator has it.
- R3 pass, fixed by declared code. In an upper medium the exchange appears first at count r. With the opposite priority it appears at counts 1, 3 and 7. This also follows from the layer rule: a label moves at most one home per count. Each intermediate word is the probe's own lower at an intermediate home. There is one word per position, with a unique link reading. For r = 2 it is [upper, lower, upper] with links −3 and 0 and price 1/12. At r = 2 the vacancy and colour media give four intermediate words each. In the vacancy medium two of them share the links and the price 1/12. In the colour medium all four links and prices differ. The vacancy path with r = 3 (added after the audit) has ten intermediate words in two threefold levels, at prices 1/12 and 1/6, and two twofold levels. In each threefold level the lower sits at one home and the neutral upper at any of three. The adjoint criterion of the method is dropped, because a level of placements is not an adjoint.

Reading. Per count the update is a contact. Over counts the lower moves at most one home per count, in an order set by the declared priority. What crosses the intermediate homes is the probe's own label, not a separate carrier. The neutral part carries nothing across an intermediate home, because the swap of two equal labels is the identity. Literature note 2 counts a Fierz term as boson exchange when the interaction gains range through intermediate homes and the intermediate states form the SU(2) adjoint. Here range over counts is the transport of the probe's own label. This swap permutes fixed labels, so its intermediate words are placements of the probe's own labels. Degenerate levels of placements occur, as on the vacancy path with r = 3, but they are not isospin triplets. The adjoint question is not decided by this preparation.

Effective reading (level 2a, a description, not measured). Under the dictionary premise, in a medium of uppers the moving lower carries T₃ = −1 and charge −e relative to the medium. These are the quantum numbers of W⁻ relative to that background. Observers could describe it as an effective mediator. This experiment does not exclude that description.

Level 2b. Not tested. Separations here are homes on a tree, not distances in the observers' consensus geometry.

### (f) Port histogram · level 1 · several observers · archived history

A cut sum over the owners of core gateways. Each gateway is counted once: at its lower-address end, or at its core end when the other end lies outside the core. The port is the counting end's native port.

| Native port | 0 | 1 | 2 | 3 | 8 | 10 |
|---|---|---|---|---|---|---|
| Strict | 2,084,844 | 2,084,508 | 2,084,284 | 2,082,850 | 2,082,648 | 2,084,015 |
| Quiet | 62,082,235 | 62,079,168 | 62,081,507 | 62,081,467 | 62,079,731 | 62,090,441 |
| Abstained | 8,840,815 | 8,843,136 | 8,842,054 | 8,842,446 | 8,835,356 | 8,842,466 |
| Strict share of strict + quiet | 0.032491 | 0.032487 | 0.032483 | 0.032461 | 0.032459 | 0.032474 |

Both ends of a core–core gateway record one decision: all 874,883,498 such ends whose other end lies in the same streamed chunk agree. The check finds the other end through `reverse.u8`. Core gateways use six of the twelve native ports. Ports 4, 5, 6, 7, 9 and 11 never occur at a core gateway. Strict against quiet gives χ² = 1.85 with 5 degrees of freedom, p = 0.87. Counting every gateway end instead, which enters each core–core gateway twice, gives χ² = 1.35 (p = 0.93); those counts are not independent. The births use the ports in proportion to the enrolled contacts, as predicted. The method fixed no numerical threshold for (f). A flat ratio says nothing about J for an unpolarized source. Literature note 4's decomposition 1 + 3 + 3′ + 5 assumes twelve ports, so it does not apply here as written.

## What this establishes

All statements are level 1, on the readers and preparations named above. Each is a finite implication of declared pieces, or an archived reading whose value declared code sets.

1. The v4 weak swap is a contact current–current term on the substrate. Only its dressed-singlet channel is active. Its Cartesian components have equal strength 2g. In the ladder basis the charged terms carry g each and the neutral J³J³ term 2g.
2. The flip line of every archived A–H pair, isolated on a fresh copy and scanned in a supplied detuning, is the Rabi line of that contact: one peak at d = 0, half-width 1.048 g on the count mean, no line at finite d. It follows from the two-word orbit of the preparation. The supplied mediator control shows that the reader would see a third level if the preparation had one.
3. The connected reader reads the strict pair as the singlet, fixed by the declared phase of the strict write. Where the archive's cells can separate the singlet, the triplet m = 0 and the mixture, they follow the producer's declared singlet table (κ = 1.0008 ± 0.0024 raw, 1.0042 ± 0.0042 corrected). Elsewhere they read the producer's zeros. Only the corrected idle reader ties the three states. No archived cell reads an isospin-one state, and every archived weak value is declared.
4. A weak swap moves 0 or ±e. The W⁺ and W⁻ readings of one contact are one record, read from both ends.
5. On trees a swap has no range per count, by the declared layer rule. Range over counts is the transport of the lower itself.

Under the coordinator's scoring rule, no archived pair on these readers carries a weak isospin-one signature or a finite-energy resonance that separates a mediator from the contact.

## What this does not establish

- It does not exclude an effective W or Z in the observers' description (level 2a), or a range in their consensus geometry (level 2b). A contact form on the substrate does not by itself rule out an effective mediator. To see one, an observer comparison would need:
  1. matched probe pairs at several separations that the observers range themselves, on their own clocks;
  2. the effective coupling V(r) read from their records at each separation. At matched separations a contact predicts V(2)/V(1) = 0, a mediator with a gap M a fall-off like e^{−Mr} in the observers' units, and transport a front at the light-cone count with no static V(r);
  3. an energy scan on their calibrated energy scale that shows a line at finite energy;
  4. intermediate records that form an isospin triplet, in a preparation whose labels could form one.
- The level-2a descriptions rest on a supplied dictionary premise. Without it the current reading is algebra on the substrate. No weak mixing angle and no ρ parameter follows from this experiment.
- It covers isolated pairs and paths of up to four homes. It does not cover collective excitations of many singles, such as a lower moving through an archived region of uppers. `regions.json` lists paths H–A–B–C–D with settled charges; same-label weak neighbours were not counted.
- The singlet is a declared reading, on the law reader and in the archive. The archive's singlet values and its zeros come from the producer's pinned table and rule. None is an outcome of the process.
- The detuning is supplied. Its offsets need a supplied exterior that keeps Gauss's law at both ends. The seam reference that places the archived pairs at \|d\| = 1/24 is supplied too.
- The census reads the 3,567,887 active formed halves on core homes with a closed dependency. Formed halves in other terminal states are counted by status in the JSON and not read. C4 and C5 here leave out the 3,919 pairs that straddle two streamed chunks; the audit checked them by random access.
- Other cuts and seeds are not covered. Release in v4 runs on trees, so a face cycle never enters these readings.

## Scoring proposal

| Group | Question | Point | Why |
|---|---|---|---|
| W⁺, W⁻, Z | Source | No | No isospin-one signature. The connected reader reads the declared singlet. Where the archive's cells separate the states, they follow the producer's declared singlet table, and elsewhere they read the producer's zeros. No finite-energy line: the isolated preparation has no third word, which is declared, while the mediator control shows that the reader would resolve one. |
| W⁺, W⁻, Z | Receiver, Controlled response, Spin or field representation, Species | No | No candidate-specific source is addressed. The line scan with its controls is one design. Under the collapse rule it gives at most one point per candidate, and its reading is the contact, fixed by declared pieces. |
| All other groups | – | No change | (a) is a finite implication of the declared swap and earns nothing. The singlet reading is fixed by the declared phase and the producer's table, and it is the same on every strict pair. |

Exclusion, with its scope: on the substrate readers of this experiment, no archived strict pair carries a weak isospin-one signature, because the archived weak values are the producer's declared singlet table and zeros. No isolated pair shows a finite-energy line, which follows from its two-word orbit. Both exclusions are fixed by declared pieces. The questions at levels 2a and 2b stay open.

Collapse rule: the 39 pairs, four classes, both orientations, both arms and all offsets repeat one design. Part (a) is algebra of a declared piece. The law readers and the archive readers in (c) answer one question about the same write.

## Criteria after the results

| Criterion | Result |
|---|---|
| A1 Fierz identity | Pass |
| A2 registered swap equals the dressed form | Pass, 94 columns |
| A3 spectrum and pair frequency | Pass |
| A4 six-level Fierz | Pass, error 3.3·10⁻¹⁶ |
| B1 `Sector` against the closed form | Pass, 1.8·10⁻¹⁴ |
| B2 one contact line at d = 0, half-width within 15 % of g | Pass: centre 0.000, half-width 1.048 g; L∞ half-width g. A finite implication of declared pieces |
| B3 mediator control shows a shifted line | Pass: side line at d = −2.139 (supplied apparatus) |
| B4 blank and reversal | Pass: blank 0, same line in d |
| B5 unitarity height and pair frequency | Reported: per-count transfer 1 only at d = 0, off the native grid; 0.99969 on the native grid; 0.99719 at \|d\| = 1/24 on the seam premise; count mean 0.5; 1.573005259 = √(36π² + 1)/12 |
| Scoring (b): finite-energy resonance | None on this reader, by the two-word orbit of the preparation (declared) |
| C1 reader on ideal inputs | Pass (supplied apparatus) |
| C2 law readers and triplet control | Pass, as predicted (declared code; the control is supplied apparatus) |
| C3 idle corrected XX and YY within 0.1 of 0 | Pass: −0.006, +0.020 |
| C3 idle corrected ZZ = −1 | Pass: −1 on 2,491 reads |
| C3 idle corrected off-diagonal within 0.1 of 0 | Pass: largest magnitude 0.024 |
| C3 X or Y analyzer, all trials, \|C\| ≤ 0.02 | Pass: +0.00005 raw, +0.00003 corrected |
| C3 idle raw ZZ within 3 SE of the table, per chart | Pass on chart 30 (z = −0.36); chart 31 has no idle Z/Z read |
| κ on own-Z, held-X/Y cells, route = formation partner (added after the audit, not predeclared) | 1.0008 ± 0.0024 raw, 1.0042 ± 0.0042 corrected: the declared singlet table |
| C4 reciprocal record | Pass: 3,563,968 of 3,563,968 pairs inside a chunk; a producer copy check that could not fail |
| C5 sharp read 0 and −3 | Pass: 3,563,968 of 3,563,968 |
| Scoring (c): isospin-one signature | None. The connected reader reads the declared singlet; the archive reads the declared singlet table and zeros |
| D1 charge reach | Pass |
| D2 one record for W⁺ one way and W⁻ the other | Pass: 114 orientation cases, one record each |
| R1 zero count-one exchange at r = 2 and 3 | Pass, fixed by the declared layer rule |
| R2 simultaneous control shows range | Pass: 0.149 and 0.0105 (supplied apparatus) |
| R3 first arrival at count r, one word per position | Pass, fixed by the layer rule; the adjoint criterion is dropped |
| (f) strict births use the ports in proportion | As predicted: p = 0.87 over six ports, once per gateway; no threshold was fixed |

No criterion changed after the results, apart from the two corrections marked in the method after the audit: the C3 threshold and the R3 adjoint criterion. Four computations changed after the first full run:

1. The port test uses the six ports that occur. The first full run stopped because six columns were empty.
2. The producer-rule χ² skips empty cells explicitly. The cells and values are the same.
3. The A3 closed form is written as √(36π² + 1)/12 in place of an unreadable SymPy rendering.
4. The JSON gained the pinned idle table and the level, scope and provenance labels of the Collider manual's three questions.

The JSON was regenerated after the audit by the plain command; see the next section.

The brief's triplet order "−1, +1, +1" is read as (ZZ, XX, YY). That clarification was written before any computation.

## Changes after the audit

An independent audit of 14 December 2026 confirmed every number, with corrections to statements, labels and tests. W⁺, W⁻ and Z stay 0/5. No archived or calculated number changed. New numbers were added where noted.

1. **Regeneration (M1).** `law_isospin` returned the orientation entry "double_at_a,F0=0" under a second key as one shared dict, so the labels wrote its note twice in a fresh run and once through `--relabel`. The law block is now a deep copy, and both blocks carry the same labels. The `--relabel` path is deleted. The JSON was regenerated with the plain command, twice; the two runs wrote byte-identical files (SHA-256 `9d4f32804f546be80a052aa95ab51970505b643bc09f6432ed55b39ce1f1a851`). The full check passed on this file.
2. **The archive reads the declared singlet where it can tell (M2).** The note said: "The archived reading is the matter-only reading (0, 0, −1). It ties the singlet, the triplet m = 0 and the mixture." That holds only on the corrected idle reader. Section (c) now gives the κ fits, the idle raw Z row split by route and the side of the producer's rotation, and states that the X/Y zeros are the producer's apparatus rule. The JSON gained `kappa_fits`, `idle_Z_row_by_route` and `archive_reading`, and the check recomputes them from its own cell counts.
3. **Level-2a blocks (M3).** The five `effective_reading` blocks carry the status "description, not measured" and the dictionary premise, which is also named in `what_this_tests` and in (a). The sentences "ρ = 1" and "as if sin²θ_W were 0" are removed; the note says that no weak mixing angle or ρ parameter is predicted. The line-shape description gives 1.048 g on the count mean and g on the long-count line.
4. **D2 (M4).** It called the same swap twice. It now reads each contact from both ends, in 114 cases, and the check shows that a rule ignoring the reading side fails.
5. **Declared exclusions (M5).** The line scan and its exclusion, R1 and R3 carry the provenance "declared code", with the declared pieces named. R3's adjoint criterion is dropped as a marked correction. The audit's reason, that no medium can give a threefold level, does not hold. A vacancy path with r = 3 was added, and every path now records `largest_degenerate_level`. That path has two threefold levels. They are placements of the neutral upper, so the criterion is dropped because it cannot tell an adjoint from placements. The check rebuilds every intermediate word, link, price and level from its own orbit. The mediator ladder, the ideal and triplet inputs and the simultaneous generator carry a new provenance class, "supplied apparatus": reader checks on supplied inputs.
6. **Ladder coefficients (m1).** "The charged part J⁺J⁻ and the neutral part J₃J₃ enter with the same coefficient 2g" is replaced: the charged ladder terms carry g, J³J³ carries 2g, and each Cartesian component carries 2g. The JSON records both sets of coefficients, and the check verifies them in integers.
7. **Seam reference (m2).** \|d\| = 1/24 at the archived pairs assumes that the prepared seam reads zero absolutely. It is named as a supplied premise in (a), (b) and B5, and the script reads the reference from `electric-summary.json` with its manifest digest.
8. **Peak values (m3).** "At d = 0 the flip reaches 1.0, the unitarity limit of the two-word orbit. That orbit has one channel" is replaced by the values 1 at d = 0 (off the native grid), 0.99969 on the native grid and 0.99719 at \|d\| = 1/24, with the analogy named.
9. **Labels (m4).** The `unitarity` block lists its supplied pieces. C1 is supplied apparatus. The pair frequency is declared code. C5 is a shared record. The line scan's supplied list names the start from the sharp charge read on the electric copy. The 39 pair blocks say that they combine two matched copies.
10. **C4 (m5).** It is labelled a producer consistency check that could not fail.
11. **Ports (m6).** Each gateway is now counted once, and the port census moved from `isospin/archive_census` to its own block `ports` for part (f). The both-ends table is kept beside it.
12. **Hashes (m7).** `rer_sha256` lists every RER module imported and the two data files, 15 files.
13. **"Or region" (m8).** No region was read, and the phrase is removed.
14. **C3 threshold (m9).** Marked correction in the method: above −3, not −1.
15. **Range ratios (m10).** The registered ratios are computed from the path amplitudes, not written as 0.0. They are called P(r), apart from the effective coupling V(r) of level 2a.
16. **Observer 0 (m11).** No reading uses its journal, and it is removed from the observers.
17. **Attribution.** The levels cite the Collider manual's three questions and RER `docs/INTERPRETATION_AND_TERMS.md#what-an-experiment-tests`.

## Files and reproduction

All four files are in `science/reciprocal_seam_v4/families/weak_currents/`:

- `NOTE.md`, this note;
- `weak_currents.py`, the experiment;
- `check_weak_currents.py`, the independent check;
- `weak_currents.json`, the result. It records the manifest digest, the producer kernel digest, the RER commit, the SHA-256 of the 15 RER files read or imported and of the three receipts, the electric summary with its digest, and the SHA-256 of the five streamed archive files.

```sh
RER=/path/to/reverse-engineering-reality   # a checkout of the research repository, read only
SOURCE="/Volumes/My Passport/OPH Universes/Reciprocal Seam v4/20261213-v4-r13952-01/observations/level202-r13952"
D=science/reciprocal_seam_v4/families/weak_currents
PYTHONPATH="$RER" python3 -B $D/weak_currents.py "$RER" "$SOURCE" $D/weak_currents.json
python3 -B $D/check_weak_currents.py $D/weak_currents.json "$SOURCE" --rer "$RER"
```

The experiment streams 21.3 GB from the external disk with bounded chunks of 2²¹ rows and took 513 s, with a peak resident set of 1.11 GB and a peak memory footprint of 0.50 GB. The check took 557 s. It reads the archive through memory maps, so its peak resident set of 4.39 GB counts mapped file pages; its peak memory footprint was 0.45 GB. `--skip-census` runs the fresh-copy parts alone in under a minute. `--quick` skips the check's second pass through the archive. `--census-limit N` (experiment) and `--rows N` (check) run a partial census for tests only, and the result is marked `partial_test_only`. The experiment uses no random numbers. The check's random generator basis uses seed 20261214.

The check rebuilds every number by a different construction. It types the swap rule from SPEC.md instead of importing it and uses exact fractions for the amplitudes. The lines come from eigendecompositions and bisection, and the range test from its own breadth-first orbit. The census is a second pass with memory maps and a different reduction. It reads the other end's core flag for the once-per-gateway rule from a memory map and finds the other end's decision through `reverse.u8`. It ends with the predeclared census criteria and the κ fits.

The full check passed on the regenerated JSON, with a second pass through all 296,040,529 rows. Every recomputed number agrees, including the census totals, both idle 3×3 tables (exactly), the idle Z row by route, the κ fits, the all-trial X/Y correlations, both port histograms and the producer-rule χ². It also checks every level, scope and provenance label and the digests of the RER files.

Python 3.13.7 with NumPy 2.3.5, SciPy 1.16.3, SymPy 1.14 and mpmath. The run read RER at commit `ea644b2ff66d9025a921f59eb0f5c68baa93862e`. The RER files read and the v4 specification are unchanged since `ac5a59e3c0e13cf09f0e57c27d79fb8aebce9b79`, the commit of the first run.

## Changes after the site re-audit (14 December 2026)

- **Research checkout.** `check_weak_currents.py` takes the research checkout from `--rer`, the environment variable `RER`, or a `reverse-engineering-reality` checkout beside the Collider root, instead of a fixed local path, and the commands show `RER` as a placeholder. The check passes and no number changed.
