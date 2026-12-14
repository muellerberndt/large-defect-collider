# Photon lead: field channels, dispersion and arrival order on the declared face chart

14 December 2026 · law `reciprocal_seam_v4` · cut `level202-r13952` · campaign `20261213-v4-r13952-01` · release `20261203-electric-seams-v1` · seed 2026120202 · shot 0 · manifest SHA-256 `da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`

**What this tests: 1 and 2a.** The levels follow the RER definition ([what an experiment tests](https://github.com/FloatingPragma/observer-patch-holography/blob/main/docs/INTERPRETATION_AND_TERMS.md#what-an-experiment-tests)) and the three questions of the Collider manual (`docs/LSS/manual.js`): what survives repair (1), what a detector can distinguish (2a) and what we call objective reality (2b).

- **Level 1.** The transverse channel count, the Euler count, the Bloch and Weyl counts and the dispersion eigenvalues. They are properties of the declared face step on the archived seams. No owner reads them.
- **Tests 1 and 2a.** The published receiver readings, the instrument finding and the listener readings: first count, sign and magnitude, reversal, silent controls, arrival order and far-listener rank. In each, a named owner reads its own seam fluxes on a prepared copy. No 3+1D comparison is established. Distances come from a derived plane chart, and counts are declared matched counts (c3, c6).
- **Not tested.** The polarization count of an effective 3+1D field. No reading is 2b.

**Observers and scope.** "A detector reading belongs to the observer who made it" (`docs/LSS/manual.js`). The observers are named owners.

- Each published receiver and each listener reads its own three seam fluxes on its own matched counts: one observer.
- Arrival orders, the cone and the slopes compare several listeners whose records were not matched: several observers, no shared account and no elapsed time.
- Mode counts, the Euler count, the dispersion and the eigenvalues are properties of the declared step on the archived geometry that no owner reads: no observer.
- The only shared records are the archived source changes and gateway decisions, which both owners of a seam hold.
- Every field reading is a prepared follow-up on a fresh copy. Kicks, partner fields and the fully enrolled chart are supplied apparatus, not records.

The JSON gives `level`, `scope`, `record` and `observers` for every section and row, and `comparison_3plus1` for every section that tests 2a.

[Method](#method) · [Changes after the smoke test](#changes-made-after-the-smoke-test) · [Changes after the audit](#changes-after-the-audit) · [Results](#results) · [Criteria](#criteria) · [What this establishes](#what-this-establishes-and-what-it-does-not) · [Scoring proposal](#scoring-proposal) · [Open caveats](#open-caveats) · [Reproduce](#reproduce)

## Method

This section was written before parts (a), (b) and (c) were computed. Before writing it, the chart builder was checked against the published one-step and two-step receipts (calibration of the instrument). That check also showed that the cancellation receiver of window 0 reads a nonzero value at count 3 once the chart extends past the ten published faces. No other reading was inspected before the criteria below were fixed.

### Question

On the photon lead's own source, three readings of the face field:

1. How many independent transverse field channels does the face field carry per direction?
2. What is its dispersion ω(k) as k → 0, and is it isotropic?
3. In what order do listeners at increasing distance first respond?

### Sources

| Role | Window | Seam (native offsets, reading from the first) | Archived primary change (e/3) | Published receiver |
|---|---|---|---:|---|
| First delayed signal, S0 | first (row 0) | 1358954742 → 1358954748 | +3 | 1358954730 → 1358954733 |
| First delayed signal, S1 | last (row 295974993) | 3740017086 → 3740017087 | +3 | 3740017061 → 3740017069 |
| Cancellation | first | 1358956473 → 1358956478 | −3 | 1358956429 → 1358956431 |
| Cancellation | last | 3740018976 → 3740018979 | −3 | 3740019169 → 3740019180 |
| Strict zero | first | 1358955302 → 1358955308 | 0 | 1358954576 → 1358955296 |
| Strict zero | last | 3740017985 → 3740017987 | 0 | 3740018508 → 3740018511 |
| Markers field signal | first | 1358954566 → 1358954572 | +3 | 1358954565 → 1358954573 |
| Markers field signal | last | 3740016294 → 3740016300 | −3 | 3740016293 → 3740016301 |

The sources come from `delayed.json` and `markers.json` (the same as in `bosons.json`).

### Chart, step and inputs

- **Chart (declared, parent c2).** Faces are the orbits of the native rotation in `neighbors.u32` and `reverse.u8`: arrive by slot a, leave by slot a+1. They are merged across every gateway whose primary decision is an abstention (decision 3, no seam). The area of a face is its corner count over six. Seams are oriented from the lower native offset to the higher. C has entry +1 where a face boundary runs along the seam orientation and −1 where it runs against it.
- **Step (declared, parent c2 and c3).** B′ = B − (h/A_f)CᵀE, then E′ = E + hCB′, with h = 1/3 and one step per matched count. The count is the matched count of continuing records of the participating readers (c3, c6). It is no global time.
- **Inputs (the existing field design).** The single measured source change on the source seam (recorded in the archive), with all other seam changes zero and equal magnetic inputs B = 0 on matched copies (supplied, as in `delayed.py` and `bosons.py`). Matter is held fixed during the field steps (supplied). A full-archive arm that keeps every measured change in the patch is reported only as a background reading.
- **Patch and boundary (supplied).** Use every chart face within ring R of the two faces at the source seam, in the chart's face adjacency. Faces outside are frozen at B = 0 and seams outside are not updated, as `delayed.py` does. R is at least 16 rings for the exact rational runs and up to 100 rings for the floating runs. If the core boundary or an incomplete face comes nearer, R is cut back to the last complete ring.
- **Exactness.** A reading at a seam of a ring-r face is reported only for counts n ≤ 2R − r − 1. The cone statement (after n steps no reading changes outside ring n − 1) is checked directly. Nested patches R and R + 4 must agree exactly within that bound. (The bound is conservative by two counts: changes after the audit, m8.)
- **Directions and distances (derived analysis chart).** The native rotation system is developed into the plane with face spacing Δ = 1. This is possible because every elementary face is a hexagon, which is checked. Directions and Euclidean distances come from this development. They are no observer readings. Ring distance in the face chart is intrinsic and is reported beside them.
- **Readers.** A listener is one owner, chosen with all three gateways enrolled. It reads its own three seam fluxes, outward from itself. The two owners of a seam read opposite signs. B on a face is no direct owner reading. Changes of seam readings between counts equal hCB′, so they are fixed by the magnetic values of the bordering faces.

### Premises

| Premise | Status |
|---|---|
| Source seam change, and the seam or abstention status of every patch gateway | Recorded in the archive |
| Rotation system (which slots bound which faces) | Recorded in the archive (native geometry) |
| Merging across abstentions, areas, h = 1/3, one step per count | Declared by the law (parent c2, c3) |
| Counts as clock | Declared (c3, c6): matched counts of continuing records |
| Matter fixed, B = 0 at start, frozen exterior | Supplied preparation, as in the existing design |
| Kick basis, TE+TM control field, gapped control field, ideal lattice | Supplied apparatus and controls |
| Plane development, directions, Euclidean distances | Derived analysis chart, no reading |

### Named alternatives and predictions

**(a) Channels per direction.**

- *Two-polarization (3+1) photon.* Two gapless branches for each wavevector. A Weyl coefficient b = 2. At a fixed frequency a far listener's in-plane response to a basis of source kicks has two singular values of the same order. Their ratio σ2/σ1 does not fall with distance.
- *One-channel (2+1) field.* One gapless branch, b = 1. σ2/σ1 falls roughly as 1/(kr), because the second value comes only from the longitudinal near field. The dominant in-plane polarization is perpendicular to the direction to the source.
- *Longitudinal scalar wave sourced by charge.* Divergence readings DE at distant owners would change. The registered step keeps DE fixed at every owner because DC = 0. A gradient input must stay static.

**(b) Dispersion.**

- *Gapless linear.* ω → 0 as k → 0 with ω ≈ ck. The SPEC predicts c = h√(3/2) = 0.408248 faces per count for a fully enrolled chart, isotropic to leading order.
- *Massive neutral alternative.* A gap: ω(k → 0) = ω0 > 0.
- *Classical wave and single-polarization quantized field.* Both give the same ω(k) as the registered step. Dispersion cannot separate them.

**(c) Arrival order.**

- *Strict cone.* The first nonzero reading at a ring-r seam comes at count r + 1 or later, with an exact rational magnitude.
- *Main pulse.* The main transverse pulse arrives at about distance/c.

### Readers and controls

**(a) Channels.**

- *A1, ideal lattice.* A Bloch analysis of the four-by-four step map on (B, three seams) for each k, on a grid over the Brillouin zone. Count the eigenvalues that equal 1 identically (static) and the pairs e^{±iω} with ω → 0.
- *A2, archived patch.* rank C = number of patch faces, so there is one oscillator per face. The number of static modes is the number of seams minus the number of faces. DE is unchanged at every owner for every kick and count. A gradient input never changes.
- *A3, Weyl count.* On the archived chart around S0, take the lowest eigenvalues λ of A^{−1/2}CᵀCA^{−1/2}. Fix the speed c from (b) and map each eigenvalue to k = 2 arcsin(h√λ/2)/c. Fit N(k) = αk² + βk over 0.15 ≤ k ≤ 0.5. Then b = 4πα/Area, where the area is the number of hexagons times √3/2.
- *A4, listener rank.* The kick basis is a unit E change on each seam at the two source owners and a unit B on each face touching them. Listeners sit at distances 6 to 25 faces in 12 directions. Each listener's three seam changes (count differences, so no static part) give an in-plane vector ε. Take the Hann-windowed discrete Fourier transform at ω = 0.35, 0.5 and 0.65 rad per count, form the 2 × J matrix over the kicks and compute σ1, σ2 and the angle of the dominant vector to the direction from the source. Fit σ2/σ1 ∝ r^p.
- *Positive control for A4.* Supply a TM partner on the same chart, z on owners and b on seams, with b′ = b + h_m Dᵀz and z′ = z − h_m Db′, h_m = 0.6. Add kicks on z at the two source owners and on b at the source seam. Read (ε, Δz). Two radiated channels must give |p| < 0.3.

**(b) Dispersion.**

- *B-2D reader.* Store B on all chart faces for the counts allowed by the exactness bound. Spread each face value over its hexagon centres and take the spatial Fourier sum at k = κ ê for six directions ê (three lattice directions and three bisectors). Take the Hann-windowed temporal transform and find the peak ω(κ) by parabolic interpolation. Fit ω² = ω0² + c²κ² for 0.1 ≤ κ ≤ 0.5.
- *B-line reader.* The listener records along the three lattice directions through the source face, transformed over distance and counts, with a peak per k.
- *Positive controls.* The same readers run on the fully enrolled lattice, where they must return c within 2 % of 0.408248 and |ω0| < 0.03. They also run on a supplied gapped field with a face mass m² = 0.36, implemented with a supplied face variable Ψ: B′ = B − (h/A)CᵀE − h m² Ψ, Ψ′ = Ψ + hB′. The exact gap is ω0 = arccos(1 − h²m²/2) = 0.20034, and the reader must return it within 15 %.

**(c) Listeners.**

- Listeners sit at distances 1 to 10 faces in the six lattice directions from S0 and S1. Use exact rational arithmetic for the first nonzero count, its sign and its magnitude. Use floating arithmetic for the count of the largest change, as a main-pulse marker.
- *Reversal.* Every reading is negated exactly.
- *Strict zero sources.* Every reading is zero.
- *Parked field (no step).* Zero.
- *Gradient input.* Zero.
- *Independent check (`check_photon_field.py`).* An independent face walk with explicit merged boundaries, exact rationals against floats, closed-form Bloch dispersion, an independent singular-value calculation and an independent cone test.

### Criteria (fixed before computing)

| Id | Criterion | Pass condition |
|---|---|---|
| P1 | Published receipts on the chart | Delayed receivers 0, ±1/27 at counts 1 and 2. Markers receivers ±1/3 at count 1. All exact. |
| P2 | Cone and exactness | Nested patches agree exactly within the bound. No change outside ring n − 1 after n steps. |
| A1 | Ideal-lattice branches | Exactly 1 branch with ω → 0 and 2 identically static modes at every k of the grid |
| A2 | Archived chart | rank C = number of faces on every patch. DE static to exact zero (rationals) and below 10⁻¹² (floats). Gradient input static. |
| A3 | Weyl coefficient | One channel if 0.75 ≤ b ≤ 1.25, two if 1.75 ≤ b ≤ 2.25, otherwise undecided |
| A4 | Listener rank | One channel if p < −0.5 and the median longitudinal fraction is below 0.3 at r ≥ 12. The control must give \|p\| < 0.3, otherwise A4 is void. |
| B1 | Reader calibration | Ideal lattice c within 2 % and \|ω0\| < 0.03. Gapped control ω0 within 15 %. |
| B2 | Archived dispersion | Gapless if \|ω0\| < 0.03 rad per count. Report c per direction. Isotropic if the spread over six directions is below 5 %. |
| C1 | First response | The first nonzero count at a ring-r seam is at least r + 1. Report it, with exact sign and magnitude. |
| C2 | Reversal | Exact negation everywhere |
| C3 | Silent controls | Strict zero sources, parked field and gradient input all exactly zero |
| C4 | Main pulse | Slope of the main-pulse count against distance within 20 % of 1/c from B2 |

### Literature notes folded in before computing

These notes arrived after the criteria above were written and before any reading of (a), (b) or (c) was computed. [Notes, section 3](../../../../../literature/tricks.md)

1. **Euler-characteristic count (Henley 2010, arXiv 0912.4531).** *Changes the design: adds criterion A2e.*
   - On a closed genus-0 complex, V − E + F = 2 gives #seams = (V − 1) + (F − 1). Gauss's law fixes the V − 1 gradient modes, which leaves F − 1 curl modes, one transverse polarization per wavevector.
   - The full sphere is not in the archive, so count on each patch with its boundary rule: frozen exterior faces, open disk. There χ = V − S + F should equal 1, with rank D = V − 1 gradient modes and F curl modes.
   - Report this count next to the listener rank.
   - **A2e, as applied (reworded after the audit).** Seams = rank D + rank C + h on every patch, with rank C equal to the number of faces F and h equal to the number of exterior face clusters that the patch encloses (holes). The wording first written read "A2e passes if S = rank D + F exactly on every patch, with any surplus reported as holes". Taken literally it fails: S exceeds rank D + F by 2, 2 and 17. The pass always rested on surplus = holes (change 4 below).
2. **Leapfrog dispersion and the finite-size intercept (Villa et al. 2019, PRA 100, 063632).** *Changes the design: adds reader B3.*
   - The relation sin(ω/2) = (h/2)√λ is the one already used in A3, with the count as the time unit.
   - **B3**: the lowest eigenvalue of A^{−1/2}CᵀCA^{−1/2} on nested patches of physical radius ρ. Gapless means ω_min → 0 with ω_min·ρ roughly constant. A gap means a finite intercept.
   - The gapped control must show its intercept ω0 = 0.2003.
   - On a patch, ρ plays the role of the sphere's angular index l.
3. **Compactness (Polyakov 1977).** No test. If the declared quantization makes the field compact, compact U(1) in 2+1 dimensions is gapped by monopole-instantons. A classical linear step cannot show this, so gaplessness stays open on that point.
4. **Light cone at 5- and 6-coordinated sites.** *Changes the design: adds a split of C4.*
   - Pentagons do not occur in these patches (checked: every elementary face is a hexagon).
   - The merged chart has elementary hexagons with fewer than six distinct neighbours, next to merged faces. C4 is reported separately for listeners whose faces are all six-coordinated hexagons and for listeners that touch merged faces or lower-coordinated faces.
   - The strict cone (first nonzero count, C1) is kept apart from the group-velocity slope (C4).
5. **Single quanta (Grangier, Roger and Aspect 1986; Wigner negativity).** No computation. The results include a summary of how the W < 0 result in the RER note `light.md` relates to the anticorrelation parameter α and to Wigner negativity.

### Levels

The RER definition governs ([what an experiment tests](https://github.com/FloatingPragma/observer-patch-holography/blob/main/docs/INTERPRETATION_AND_TERMS.md#what-an-experiment-tests)). The Collider manual (`docs/LSS/manual.js`) asks the same three questions.

| Level | Question (Collider manual) | RER definition, in short | Readings here |
|---|---|---|---|
| 1, substrate | What survives repair? | Protected defects, allowed operations and invariants on the native screen | Channel count (A1, A2), Euler count (A2e), Weyl count (A3), dispersion eigenvalues (B, B3) |
| 2a, observer measurements | What can a detector distinguish? | "One or more observers measure detector responses to a specified preparation." For a 3+1D field, say which spatial and temporal comparisons are established and which are assumed. | Published receivers (P1), the instrument finding, listener readings (C1 to C4) and the far-listener rank (A4). Each also tests 1. No 3+1D comparison is established. |
| 2b, consensus universe | What do we call objective reality? | The shared causal history and the geometry it justifies | None |

- The mode count, the Euler count and the dispersion are level-1 properties of the declared step. No owner reads them.
- A listener's first count, sign and magnitude are its own detector readings on a prepared copy. They test 1 and 2a. The distance is read in a derived plane chart and the count is a declared matched count, so no 3+1D spatial or temporal comparison is established.
- An arrival order across listeners compares several observers whose records were not matched. It supplies no elapsed time. Reading the cone slope as a light cone in a 3+1D geometry (2b) is open.
- An earlier version of this section put every reading at level 1, under a framing in which 2a meant effective 3+1D field measurements. It changed after the audit (M4 below).

### Scoring rule (fixed by the brief)

- **Spin or field representation.** A point only if the face field carries two independent transverse channels per direction on this source. A channel count of the declared step is a level-1 property and earns nothing either way. One substrate channel per wavevector is no exclusion of two photon polarizations in an effective 3+1D description. That count is a 2a question with a 3+1D comparison, which this experiment does not establish.
- **Species.** Dispersion separates the photon from massive neutral alternatives, but not from the classical wave or a single-polarization quantized field. No point unless the result also separates those.
- **Receiver.** The listeners record the same field-step intervention as the existing design. Under the collapse rule they belong to that design and earn no new point. They are reported as arrival-order readings.

## Changes made after the smoke test

A smoke test ran the whole pipeline on small patches (`--quick`: dispersion patch R = 30, Weyl patch R = 24, listeners to r = 12). Its readings are not reported as results. Seven things changed afterwards. Each is stated here because it was decided after seeing smoke-test output.

1. **Dispersion reader (B).**
   - *What the smoke test showed.* The FFT-peak reader failed its own calibration with a 58-count window: the fully enrolled control read c = 0.461 against the exact 0.408. The archived chart read 0.539.
   - *Change.* The primary reader is now the three-term linear-prediction estimator cos ω = Re⟨x_t, x_{t+1} + x_{t−1}⟩ / (2⟨x_t, x_t⟩), applied to each spatial Fourier amplitude. It is exact for a single leapfrog mode, with or without the supplied mass. The fit range is now 0.1 ≤ κ ≤ 0.6.
   - The FFT-peak reader is still computed and reported. The calibration criterion B1 is unchanged.
2. **A4 positive control.**
   - *What the smoke test showed.* The unscaled TM control channel was weaker than the TE longitudinal near field, so the control read as one channel (p = −1.17).
   - *Change.* The TM block now gets one fixed gain per frequency, set so its response equals the TE response at the listeners nearest r = 6. The criterion is unchanged.
3. **Main-pulse marker (C4).**
   - *What the smoke test showed.* The count of the largest change follows late ringing near the source, not a pulse arrival.
   - *Change.* The predeclared marker is still reported and still scored. A fixed-threshold front is added as a post hoc descriptive marker: the first count at which a listener's change per count reaches 10⁻³ of the source change. It earns no criterion.
4. **A2e count.**
   - *What the smoke test showed.* A surplus of 2 on both exact patches.
   - *Change.* The dense ranks are replaced by exact rank D = owners − components and by rank C from the smallest eigenvalue of CᵀC. The surplus is compared with the number of exterior face clusters that the patch encloses (holes), as the predeclared wording allows.
5. **Weyl patch size (A3).** The archived chart uses R = 40 and the fully enrolled control R = 64, for memory. The criterion is unchanged.
6. **A4 reader control on the fully enrolled chart.** Added because the smoke-test TE+TM control failed. The same kicks and listener targets run on the supplied fully enrolled chart, without the TM partner. It shows what the reader returns for a known one-channel field without merged faces. It earns no criterion.
7. **Dispersion patch size (B).** R = 80 instead of 100, for run time on a loaded machine. An incomplete face cut the archived patch to 77 rings.

**Corrections of the method text, made before any reading.**

- The TM partner step is h_m = 0.8, not 0.6. The code had 0.8 from its first version. It makes the TM long-wave speed h_m/2 = 0.40 on the ideal lattice, close to 0.408. The 0.6 above is a slip in the text.
- The Weyl fit window is 0.15 ≤ k ≤ 0.4, not 0.5. It was set with the eigenvalue budget before the first run.

**Additions after the first full run.** No number and no criterion changed.

- The labels `level`, `scope`, `record` and `observers` were added after the first full run. The run was repeated to write them. Every number of the repeat equals the first run (compared field by field).
- The check script gained four parts after the first full run: the cone in face space, the walk-chart recomputation of the R = 32 lowest eigenvalue, the account of the walk-chart area differences, and two post hoc isotropy diagnostics.
- The check script does not recompute the listener rank, although the method text lists an independent singular-value calculation. A4 is void by its own control (below).

## Changes after the audit

An independent audit on 14 December reproduced the JSON and the check output byte for byte and recomputed the key numbers with its own code. Its verdict was "confirmed with corrections". The changes below follow its findings. All of them were made after seeing every result. The scoring proposal is unchanged.

1. **M2, an undeclared quartic term.**
   - *Finding.* The method declares the fit ω² = ω0² + c²κ² (range 0.1 to 0.5, moved to 0.6 by change 1), and A3 maps k = 2 arcsin(h√λ/2)/c. The code fitted ω0² + c²κ² + dκ⁴ and inverted that quartic for A3. Neither step was declared or listed as a change. The earlier results called these quartic fits "predeclared". That was wrong.
   - *Change.* The primary fit is now the declared model on 0.1 ≤ κ ≤ 0.6 with the linear-prediction reader, and A3 uses k = ω/c with the primary speed. The quartic fit is kept and labelled post hoc. The JSON adds the declared model on the range first written (0.1 to 0.5) and the FFT-peak reader with the declared model and range.
   - *Changed numbers, archived chart.* Speed 0.567 → 0.547. Spread over six directions 29.4 % → 11.8 %. Intercept ω0 −0.023 → +0.002. Weyl b 1.244 → 1.217. Fully enrolled control: c 0.40809 → 0.4047, ω0 0.0024 → 0.0121. Gapped control: 0.197 → 0.1989. Weyl controls 1.010 and 2.019 → 1.015 and 2.033.
   - *Verdicts.* B1 passes and B2 is gapless on both readers, as before. A3 reads one channel, as before, at b = 1.217 near the window edge 1.25. The range first written gives b = 1.274, undecided. Isotropy fails on the primary reader (11.8 %) and passes on the FFT-peak reader with the declared model (4.0 %). So isotropy is reader-dependent and not established. Before the audit it was reported as a fail at 29 %.
2. **M3, the speed.** The headline speed 0.567 came from the linear-prediction reader, which reads high on the merged chart. The results now lead with the eigenvalue and effective-medium speeds (0.513 to 0.522) and say why the speed exceeds the SPEC value. The check tolerances are tightened and stated: enrolled disc speeds within 1 % of the SPEC speed, archived disc speeds within 2 % of the effective-medium speed, the FFT-peak speed within 5 % of it, and the enrolled quench speed within 2 % of the SPEC speed. They were chosen after seeing the numbers. Before, the check accepted 12 % and 15 % gaps to the quench reading. The bias of the linear-prediction reader (+6.6 %, and +10.5 % for the quartic fit) is reported and not required.
3. **M4, levels.** The RER definition governs. The published receivers, the instrument finding and the listener readings now read "Tests 1 and 2a", with the statement that no 3+1D comparison is established. The channel count, the Euler count and the dispersion eigenvalues stay at level 1. Where no owner reads a quantity, the scope is now "no observer", not "several observers" (also m6). No framing is attributed to a person.
4. **M5, light.md.** The summary of `light.md` now carries the truncation caveat: it reads its receivers 8 + 12 counts deep on the ten faces, so its W values are untested on the declared chart.
5. **m1, the window 1 count.** The text said the published cancellation holds "at counts 1 and 2 only" and "for two counts only". That holds for window 0. The window 1 cancellation stays silent through count 3. Its first nonzero reading is −1/8748 at count 4.
6. **m2, check output.** The check took its output path from the input name and so overwrote the committed check file. It now writes to `--output PATH`, or to stdout without that option. Progress goes to stderr.
7. **m3, controls that cannot fail.** Stated in the results and the criteria table:
   - The parked check compares the first record with itself, so it is true by construction (as in `delayed.py`).
   - The strict-zero and reversal controls hold by linearity of the step.
   - The B3 gapped control adds m² to λ, so its plateau at 0.2006 holds by construction. The B1 gapped control is a dynamical control and can fail.
   - A1, A2 and A2e are identities of the declared step (one B per face, DC = 0, Euler). They can fail only through a fault of the chart.
8. **m4, FFT fit form.** The code fitted the FFT-peak reader on 0.25 ≤ κ ≤ 0.7 with a quartic term. That form was never declared. Its full-run numbers are now stated: mean 0.480, spread 37.6 % and ω0 = +0.032, which would fail gapless. The FFT-peak reader with the declared model and range is reported beside the primary.
9. **m5, the planned C4 split.** It was computed and not reported. On S0 the 5 listeners among six-coordinated unit hexagons give a main-pulse slope of −0.99 counts per face. S1 has 3 such listeners and no slope.
10. **m7, A2e wording.** The criterion text now states the rule as applied (method, literature note 1).
11. **m8, exactness bound.** The stated bound n ≤ 2R − r − 1 is conservative by two counts. Under the frozen exterior a seam of a ring-r face first departs from the unbounded chart at count 2R + 2 − r or later (audit). So the W1 cancellation readings at counts 11 and 12 on its 6-ring patch are exact, although they lie past the stated bound. No number changes.
12. **Smaller corrections.** The S1 front speed is 0.59 faces per count, not 0.58 (rounding). The check gained two parts: the declared fit recomputed in closed form from the stored frequencies, and the Weyl count recomputed on the walk chart.

## Results

Numbers come from `photon_field.json` (main run) and `photon_field_check.json` (independent check). Seam readings are in e/3. Distances are in faces of the developed analysis chart, which no observer reads; rings are intrinsic to the face chart.

### Instrument (tests 1 and 2a)

Each receiver reading is the receiver owner's own seam reading on a prepared copy. No 3+1D comparison is established.

- **P1, published receipts: pass.** On the 16-ring patches the receivers of S0 and S1 read 0 and +1/27 at counts 1 and 2. The cancellation and strict-zero receivers read 0 and 0. The markers receivers read +1/3 (window 0) and −1/3 (window 1) at count 1. All agree exactly with `delayed.json` and `markers.json`.
- **Past the published counts (instrument finding).** At counts 3 and 4 the full chart gives 32/243 and 176/729 on S0, and 7/54 and 56/243 on S1. The published ten-face patch gives 11/81 and 572/2187 for both. The cancellation receivers read −1/486 at count 3 (window 0) and −1/8748 at count 4 (window 1). The ten-face patch keeps them at zero through count 4. On the full chart the published cancellation holds through count 2 in window 0 and through count 3 in window 1. The window 1 cancellation patch has 6 complete rings (core boundary).
- **Cause (independent audit, not recomputed here).** The ten published faces are the receiver pair and its eight neighbours. In every nonzero trial the measured source seam lies on their outer boundary, and the face across it is left out, so that face never moves. On the declared chart it reads B = −(h/A_f)(CᵀE) at count 1, and by the cone its effect reaches the receiver at count 3. Adding that one face back reproduces the count-3 readings of S0, S1 and W0. For W1 the first departure comes from other ring-2 faces at count 4. Ring 2 of the receiver pair reproduces the full chart through count 4 in all four trials. Counts 1 and 2 depend only on the ten faces, so the published second-count receipts stand.
- **Background arm.** With all 115 archived changes of the S0 patch as input, the S0 receiver reads 0, 1/27, 31/243 and 28861/131220. The first two counts equal the single-source reading.
- **P2, cone and exactness: pass.** Patches of 16 and 20 rings agree exactly at every listener seam within the bound, for 21 counts. After n counts no seam outside ring n − 1 has changed (all patch seams, 21 counts).
- **Independent chart.** The check walks face boundaries on its own and develops its own plane chart. It reproduces the rings, face counts and total areas of five patches, the published receivers, and the first counts and values of all 342 listener seams (177 on S0, 165 on S1), exactly. Its face-space recursion confirms the cone for 21 counts. On 9 to 14 faces per patch the walk's own corner count falls short of six times the shoelace area. Each shortfall is three corners per enclosed owner with no enrolled path to the face boundary, which a walk along seams never visits. The two charts give the same total area, and their exact readings agree.

### (a) Channels per direction

A1, A2, A2e and A3 are level 1: no owner reads them. A4 tests 1 and 2a: each listener reads its own seams, and no 3+1D comparison is established.

- **A1, ideal lattice: pass.** At all 2304 Bloch points the step map has one oscillating pair and two eigenvalues equal to one. The pair follows sin(ω/2) = (h/2)√λ to 6.7 × 10⁻¹⁶. Its long-wave speed is 0.408248, the SPEC value h√(3/2).
- **A2, archived patches: pass.** rank C equals the number of faces on both exact patches, 1713 and 1854. The smallest eigenvalue of CᵀC is 0.028 and 0.027. So there is one oscillator per face. The remaining 5411 and 5931 seam modes are static. DE is unchanged at every owner: exactly in every rational run, and to 2.6 × 10⁻¹⁶ (dispersion runs) and 8.9 × 10⁻¹⁶ (listener-rank runs) in floating point. A gradient input stays static for 6 counts at every patch seam.
- **A2e, Euler count: pass.** Seams = rank D + rank C + h on every patch, with h the number of exterior face clusters the patch encloses. S0: 7124 = 5409 + 1713 + 2. S1: 7785 = 5929 + 1854 + 2. Dispersion patch: 186628 = 140172 + 46439 + 17. Each surplus equals the enclosed clusters (2, 2, 17).
- **A3, Weyl count: one channel, near the window edge.** With the declared map k = ω/c and the primary speed 0.547, b = 1.217 on the archived chart (40 rings, 11,718 faces, 227 modes below k = 0.4). The controls give 1.015 (fully enrolled chart) and 2.033 (with the supplied TM partner). The archived value lies near the upper edge of the one-channel window, 0.75 to 1.25. b grows with the square of the speed taken from B:

  | Speed used | c | b | A3 rule |
  |---|---:|---:|---|
  | Primary: linear prediction, declared model, 0.1–0.6 | 0.547 | 1.217 | one channel |
  | Same reader and model, range first written, 0.1–0.5 | 0.556 | 1.274 | undecided |
  | Post hoc quartic fit and inversion (reported before the audit) | 0.567 | 1.244 | one channel |
  | Lowest eigenvalue of the 64-ring patch (disc formula) | 0.522 | 1.105 | one channel |
  | FFT-peak reader, declared model, 0.1–0.5 | 0.499 | 1.008 | one channel |

  The check recomputes the eigenvalues on its own walk chart and returns b = 1.217 at the primary speed. At the effective-medium speed 0.513 it gives b = 1.064, and at the disc speeds 0.516 and 0.522 it gives 1.077 and 1.105 (reported, not required). So b lies between 1.06 and 1.11 at the eigenvalue and effective-medium speeds, and at 1.01 at the FFT-peak speed. With the linear-prediction speeds it lies at 1.22 to 1.27, and on the range first written the reading is undecided.
- **A4, listener rank: void.** The TE+TM control gives p = −0.69, and the rule needs |p| < 0.3. On the archived chart p = −0.51 (72 listeners, 12 directions, r = 6 to 25, 136 counts). At r ≥ 12 the median σ2/σ1 is 0.21 and the median longitudinal fraction 0.68. The reader control on the fully enrolled chart gives p = −0.98, a median ratio of 0.035 and a median longitudinal fraction of 0.13. That is one channel by the A4 rule.
- **Post hoc reading of A4.** The TM partner lives on the owner graph, where an abstention is a missing link. Its amplitude falls faster with distance than the face field's, so a gain fixed near r = 6 cannot hold the control ratio. On the archived chart the dominant in-plane vector at far listeners is not perpendicular to the developed direction to the source: 0.68 is near 0.71, the median for a random direction. Two accounts fit. Merged faces may scatter the wave, or the reader's geometry may fail next to a merged face, whose single value spans many hexagons. This run does not separate them.

**Answer to (a), level 1.** The substrate face field carries one transverse channel per wavevector: one oscillator per face (A2, A2e), one branch per Bloch vector (A1) and b = 1.22 between controls at 1.01 and 2.03 (A3, near the edge of its window). The far-listener rank, which tests 1 and 2a, is void on this chart. The count is fixed by the declared chart and step, with one magnetic value per face and DC = 0. The archive enters only through which gateways are seams. The polarization count of the effective 3+1D field is untested.

### (b) Dispersion

Level 1. The spatial transform needs every face value of a prepared copy, which no owner reads.

- **Speed.** The eigenvalues give the archived long-wave speed. The lowest Dirichlet eigenvalue gives 0.516 and 0.522 faces per count on the 32- and 64-ring patches (disc formula j01/ρ, check). The audit's calibrated Euclidean discs give 0.513 to 0.516. Bond effective-medium theory gives 0.5134 from the abstained fraction 0.1226 (60,602 owners, check). These agree within 2 %. The quench readers bracket them:

  | Reader and fit | Archived c | Against 0.5134 |
  |---|---:|---:|
  | FFT peak, declared model, 0.1–0.5 | 0.499 | −2.8 % |
  | Small-κ slope through the origin, κ ≤ 0.3 (post hoc) | 0.538 | +4.8 % |
  | Linear prediction, declared model, 0.1–0.6 (primary) | 0.547 | +6.6 % |
  | Linear prediction, quartic fit (post hoc, reported before the audit) | 0.567 | +10.5 % |

- **Why the linear-prediction reader reads high (audit).** cos ω from this reader is a power-weighted mean of cos ω over the modes in the signal, so it reads near their RMS frequency. On the merged chart a plane-wave projection spreads over a band of modes, which pushes the reading up. On the fully enrolled chart one mode carries each κ, so the calibration B1 cannot see this bias.
- **Why the speed exceeds the SPEC value.** The SPEC speed h√(3/2) = 0.408 holds on a fully enrolled chart: "Away from the twelve pentagons a fully enrolled chart is a triangular lattice of face spacing Δ" (the law's specification, RER `model/candidate_laws/reciprocal_seam/SPEC.md`, face step). The declared chart c2 merges the faces of every gateway that carries no seam. Here 12.3 % of gateways abstain. A merged face carries one magnetic value over several hexagons and acts as a rigid link. With infinitely conducting merged bonds on the six-coordinated face lattice, bond effective-medium theory gives c = 0.408248/√(1 − 3p) = 0.5134. On the fully enrolled control the disc speeds are 0.4067 and 0.4098, within 0.4 % of the SPEC value. The speed is set by the declared merging rule and by the archived abstentions.
- **B1, calibration: pass on both readers.** On the fully enrolled chart the primary reader gives c = 0.4047 over six directions (exact 0.408248), with a spread of 0.015 % and ω0 = 0.0121. The FFT-peak reader with the declared model gives c = 0.4079 and ω0 = −0.0155. The gapped control gives ω0 = 0.1989 (primary) and 0.2024 (FFT peak) against the exact 0.2003. This gapped control is dynamical and could fail.
- **B2, gapless: pass on both readers.** On the archived chart (77 rings, 46,439 faces, 152 counts) the primary mean intercept is ω0 = +0.002 rad per count, with the six intercepts between −0.047 and +0.040. The FFT-peak reader gives +0.011. The post hoc quartic fit gave −0.023.
- **B3, finite-size intercept: gapless.** ω_min·ρ stays near 1.24: 1.20, 1.24, 1.24 and 1.26 for ρ = 13, 27, 57 and 117 faces. At ρ = 117 the lowest frequency is 0.0107 rad per count. The fully enrolled chart gives 0.94 to 0.99, near j01 × 0.408 = 0.98. The gapped control levels off at 0.2006 (exact 0.2003), but it adds m² to λ, so this plateau holds by construction and cannot fail.
- **B2, isotropy: reader-dependent, not established.** The criterion is a spread below 5 % over six directions.

  | Reader and fit | c over six directions | Mean | Spread | Rule |
  |---|---|---:|---:|---|
  | Linear prediction, declared model, 0.1–0.6 (primary) | 0.540, 0.517, 0.554, 0.538, 0.581, 0.554 | 0.547 | 11.8 % | fail |
  | FFT peak, declared model, 0.1–0.5 (the reader first declared) | 0.503, 0.486, 0.506, 0.500, 0.496, 0.504 | 0.499 | 4.0 % | pass |
  | Linear prediction, declared model, 0.1–0.5 | 0.521, 0.512, 0.578, 0.587, 0.576, 0.564 | 0.556 | 13.6 % | fail |
  | Linear prediction, quartic, 0.1–0.6 (post hoc) | 0.478, 0.519, 0.584, 0.645, 0.596, 0.583 | 0.567 | 29.4 % | fail |
  | FFT peak, quartic, 0.25–0.7 (code form before the audit, undeclared) | 0.459, 0.509, 0.474, 0.482, 0.386, 0.566 | 0.480 | 37.6 % | fail, and ω0 = +0.032 fails gapless |

  - Isotropy passes on the reader first declared and fails on the reader chosen after the smoke test. The reader was switched because the FFT-peak reader failed B1 with a 58-count window. In the full run, with 152 counts, it passes B1. Neither reader is preferred by the criterion. So isotropy is neither established nor excluded on this chart.
  - Post hoc diagnostics give spreads of a few percent. A line through the origin for κ ≤ 0.3 gives 0.526 to 0.553 (spread 5.1 %). On the fully enrolled chart the same line gives 0.4076 to 0.4081. Abstentions show no preferred orientation: 12.1 %, 12.3 % and 12.4 % of about 30,000 bonds in each developed direction. The audit finds the m = 1 disc doublet split by 1.1 to 1.4 % on the archived chart (0.02 to 0.2 % on the enrolled chart). An anisotropic long-wave speed would split that doublet, so the audit reads no anisotropy beyond a few percent. None of these diagnostics is a criterion.
- **B-line reader: void.** On the fully enrolled chart it returns c = 0.256 and ω0 = 0.98. A transform along one line sums over all perpendicular wavevectors, and its spectral peak sits at the upper band edge. No criterion used it.
- **Not tested.** Pentagons do not occur in these patches. Compactness (Polyakov) stays open.

**Answer to (b), level 1.** Around S0 the face field is gapless up to the largest patch. Its long-wave speed is 0.513 to 0.522 faces per count by eigenvalues and effective medium. The quench readers give 0.499 to 0.547 under the declared model. Isotropy depends on the reader: the spread is 4.0 % on the FFT-peak reader and 11.8 % on the linear-prediction reader.

### (c) Arrival order (tests 1 and 2a)

Each listener reads its own three seam fluxes on a prepared copy. No 3+1D comparison is established: distances come from the derived plane chart, and counts are declared matched counts.

- **Listeners.** 59 owners around S0 and 55 around S1, in six lattice directions at target distances 1 to 10. A target was skipped when no owner with three seams lay within one face of it (1 on S0, 5 on S1).
- **C1, first response: pass.** Every first nonzero reading comes at count ring + 1 or later. 49 of 59 listeners on S0 and all 55 on S1 respond exactly at ring + 1. On the other 10 the leading term cancels. A listener's three outward readings sum to zero at every count. Magnitudes fall from 1/3 at ring 0 to about 10⁻⁹ at rings 7 and 8.

Three of the six directions. Each cell gives distance, seam ring, first count and the largest of the listener's three readings at that count. Exact values for all listeners and seams are in the JSON.

| r | S0, direction 0 | S0, direction 2 | S0, direction 4 |
|---|---|---|---|
| 1 | 1.0, 0, 1, +1/3 | 0.8, 0, 1, +1/3 | 0.8, 0, 1, −1/3 |
| 2 | 2.0, 1, 2, −1/27 | 2.3, 1, 3, +1/243 | 1.8, 1, 2, +1/27 |
| 3 | 3.0, 1, 2, +1/270 | 3.3, 2, 4, +1/2187 | 2.3, 2, 3, −1/486 |
| 4 | 4.0, 2, 3, −1/2430 | 3.8, 3, 4, +1/2187 | 3.8, 2, 3, +1/486 |
| 5 | 5.0, 2, 3, −1/4860 | 5.3, 3, 5, −1/19683 | 4.8, 3, 4, −1/4374 |
| 6 | 6.0, 2, 3, −1/4860 | 6.3, 4, 6, +1/118098 | 5.8, 4, 5, −1/39366 |
| 7 | 7.0, 3, 4, +1/21870 | 7.3, 5, 7, −2.3 × 10⁻⁶ | 6.8, 5, 6, −4.7 × 10⁻⁶ |
| 8 | 8.0, 4, 5, +1/98415 | 8.3, 6, 8, −4.4 × 10⁻⁷ | 7.8, 5, 6, −6.4 × 10⁻⁷ |
| 9 | 9.0, 5, 6, −1/393660 | 9.8, 6, 8, +2.6 × 10⁻⁸ | 9.3, 6, 7, −2.0 × 10⁻⁷ |
| 10 | 10.0, 6, 7, −5.5 × 10⁻⁷ | none | 10.3, 6, 7, +2.0 × 10⁻⁷ |

| r | S1, direction 0 | S1, direction 2 | S1, direction 4 |
|---|---|---|---|
| 1 | 1.0, 0, 1, −1/3 | 1.3, 1, 2, −5/108 | 1.3, 0, 1, −1/6 |
| 2 | 2.0, 1, 2, −1/27 | 2.3, 2, 3, +1/324 | 1.8, 0, 1, −1/6 |
| 3 | 3.0, 2, 3, +1/243 | 2.8, 2, 3, +1/324 | 2.3, 1, 2, +1/54 |
| 4 | 3.5, 2, 3, −1/972 | none | 3.8, 1, 2, −1/216 |
| 5 | none | 5.3, 3, 4, −23/209952 | 4.8, 1, 2, +1/216 |
| 6 | none | none | 5.8, 2, 3, +1/1944 |
| 7 | 7.5, 3, 4, +5/104976 | 7.3, 4, 5, −9.1 × 10⁻⁶ | 6.8, 3, 4, −5/52488 |
| 8 | 8.0, 3, 4, −5/104976 | 7.8, 5, 6, +2.0 × 10⁻⁶ | 8.3, 4, 5, −5/472392 |
| 9 | 9.0, 4, 5, −5/1889568 | none | 8.8, 4, 5, +5/472392 |
| 10 | 10.0, 5, 6, −2.9 × 10⁻⁷ | 10.3, 5, 6, +7.3 × 10⁻⁸ | 9.8, 5, 6, +2/1594323 |

- **C2, reversal: pass.** Every reading is negated exactly, at every listener seam and count. The step is linear, so this control holds by construction. It checks the code, not the law.
- **C3, silent controls: pass.** Both strict-zero sources leave every patch seam and face at zero (checked after 12 counts). The gradient input stays static. These hold by linearity and DC = 0. The parked control withholds the step, as in `delayed.py`. Its code check compares the first record with itself, so it is true by construction and cannot fail.
- **C4, main pulse: fail.** The predeclared marker, the count of the largest change, gives slope × c = 2.13 on S0 and 0.92 on S1 with the primary speed 0.547. On S0 it follows late ringing near the source. At every speed from 0.499 to 0.567, S0 gives 1.94 to 2.21, so the failure does not depend on the reader. The planned split: on S0 the 5 listeners whose three faces are all six-coordinated unit hexagons give a slope of −0.99 counts per face, and the other 54 give 4.13. S1 has 3 such listeners, too few for a slope. Post hoc, a front at 10⁻³ of the source change per count gives slope × c = 1.10 and 0.93, a front speed of 0.50 and 0.59 faces per count. The core boundary cuts the S1 float patch to 17 rings (33 counts).
- **Rings and distances.** The strict cone runs in face rings. Rings grow more slowly than distance where merged faces are large. Around S0 the first response reaches distance 4.8 at count 2 in direction 5, but distance 3.3 only at count 4 in direction 2. In rings the first response is exact. In distance its order depends on direction.
- **Scope.** Each listener's first count and value is one observer's detector reading on a prepared follow-up (tests 1 and 2a). The order across listeners is a several-observer comparison on declared matched counts. The listeners' records were not matched, so this order is no part of the shared account, and it supplies no elapsed time. Reading the slope as a light cone in a 3+1D geometry (2b) is open.

### Single quanta: the RER note `light.md` (summary, not recomputed)

- **What it computes.** A prepared follow-up on the published ten-hexagon patches of both windows. The apparatus is supplied: two exchange routes under coherent control (a direct exchange and a five-link detour), a calibrated vacuum reference with the inherited mode factors, and a herald D at the source. The archive supplies only the initial changes and contacts.
- **Its classical test.** For any mixture of coherent fields, W = (1 + C(1))/2 − C(1/2)² is the variance of cos(shift/2), so W ≥ 0. Given D, the receivers read W = −0.00069 (window 0) and −0.0022 (window 1). The complementary output reads W ≥ 0. The archived sharp write alone passes the classical test.
- **Relation to α and Wigner negativity.** W < 0 excludes every mixture of coherent states, which is also what α < 1 does (Grangier, Roger and Aspect 1986). It is a quadrature witness, not α. Its two-detector bound uses the arrangement of the Grangier experiment: a herald, a balanced split against vacuum and two detectors. It gives a lower bound on one quantum given D, 0.82 and 0.79, not a value of α. light.md computes no Wigner function, so Wigner negativity is not shown there. The nonclassicality comes from the supplied coherent routes, the supplied vacuum and the herald, with the inherited quantization of the face field.
- **For one channel.** light.md notes that a quantized oscillator without two photon polarizations can pass its comparisons. Its witness concerns one normalized receiving mode. This agrees with the one channel per wavevector found here, and it says nothing about the polarization count.
- **Truncation caveat (added after the audit).** light.md uses "the published ten hexagons of each trial, unit areas and fixed exterior". It routes for eight counts and then reads 0 to 12 free counts, with a ten-mode vacuum σ = 2.795199. So it reads its receivers 8 + 12 counts deep on the ten faces. The instrument finding above shows that the ten faces depart from the declared chart from count 3. Its W values (−0.00069 and −0.0022), its σ and its "zero at their selected receivers for twelve counts" are therefore readings of the ten-face patch. Their values on the declared chart are untested.
- **Level and scope.** light.md asks a 2a question, what a detector can distinguish, on a prepared follow-up. The witness compares the receiver's records with the source herald, so it needs several observers.

### Criteria

| Id | Level | Result | Reading | Can it fail? |
|---|---|---|---|---|
| P1 | 1 and 2a | Pass | Receivers 0, ±1/27 and markers ±1/3, exact | Yes |
| P2 | 1 | Pass | Nested patches exact for 21 counts; no change outside ring n − 1 | Yes |
| A1 | 1 | Pass | One oscillating pair and two static modes at all 2304 points | Only through a chart fault (identity of the step) |
| A2 | 1 | Pass | rank C = faces; DE static; gradient static | Only through a chart fault (DC = 0) |
| A2e | 1 | Pass | Seams = rank D + rank C + h, with h the enclosed clusters, on all three patches (criterion as applied) | Only through a chart fault (Euler) |
| A3 | 1 | One channel | b = 1.217, near the edge 1.25; controls 1.015 and 2.033; range first written 1.274, undecided | Yes |
| A4 | 1 and 2a | Void | Control p = −0.69; archived p = −0.51 and longitudinal fraction 0.68; enrolled reader control p = −0.98 and 0.13 | Yes |
| B1 | 1 | Pass | Primary c = 0.4047, ω0 = 0.0121; FFT peak c = 0.4079, ω0 = −0.0155; gapped control 0.1989 and 0.2024 against 0.2003 | Yes |
| B2, gapless | 1 | Pass | ω0 = +0.002 (primary) and +0.011 (FFT peak); ω_min·ρ ≈ 1.24 out to ρ = 117 | Yes; the B3 gapped plateau cannot |
| B2, isotropic | 1 | Reader-dependent | Spread 11.8 % on the primary reader (fail), 4.0 % on the FFT-peak reader (pass); not established | Yes |
| C1 | 1 and 2a | Pass | First count ≥ ring + 1 at all 114 listeners; exact signs and magnitudes | The bound only through a chart or code fault (cone of the step); the values are readings |
| C2 | 1 and 2a | Pass | Exact negation | No: linearity |
| C3 | 1 and 2a | Pass | Strict zero, gradient and parked silent | No: linearity, DC = 0, and the parked check compares a record with itself |
| C4 | 1 and 2a | Fail | slope × c = 2.13 (S0) and 0.92 (S1); S0 gives 1.94 to 2.21 at every speed from 0.499 to 0.567; S0 split: slope −0.99 on 5 six-coordinated listeners | Yes |

## What this establishes and what it does not

Level 1 covers the properties of the declared step on the archived geometry. The receiver, instrument and listener readings test 1 and 2a: named owners read their own seams on prepared copies, and no 3+1D comparison is established.

**Established.**

- The chart reproduces the published receipts exactly. The step obeys the strict cone in face rings.
- The face field has one oscillator per face and one branch per wavevector. The Weyl coefficient on the archived chart is 1.22 on the declared pipeline, and 1.06 to 1.11 at the eigenvalue and effective-medium speeds. DE stays static.
- The field is gapless out to a patch radius of 117 faces. Its long-wave speed is 0.513 to 0.522 faces per count on the archived chart by eigenvalues and effective medium, and 0.408 on the fully enrolled chart.
- The first-response count, sign and magnitude are exact at 114 listeners around the first source of each window. Reversal and the silent controls behave as required, by linearity.
- On the full chart the published cancellation holds through count 2 in window 0 and through count 3 in window 1. The published ten-face patch leaves out the face across the measured source seam (audit).

**Not established.**

- A 3+1D comparison, and anything at level 2b. The polarization count of an effective 3+1D field is untested. One substrate channel is no exclusion of two photon polarizations in the effective description.
- The far-listener rank, which is void on this chart.
- Isotropy. It passes on the reader first declared and fails on the primary reader.
- Main-pulse arrival at the speed from B (C4 fails on S0 at every speed in range).
- A separation of the classical wave from a single-polarization quantized field. Their dispersion is the same.
- Gaplessness of a compact quantized field, the effect of pentagons, and the reading of the cone slope as a light cone of observers.
- The values of the `light.md` witness on the declared chart.

**Declared pieces.** The channel count is fixed by the declared chart and step: one magnetic value per face, merged across abstentions. The long-wave speed depends on the declared merging rule and on the archived abstentions. Counts are declared matched counts.

## Scoring proposal

- **Spin or field representation: no point.** The substrate carries one channel per wavevector, fixed by the declared step. A channel count of the declared step is a level-1 property and earns nothing either way. It excludes nothing at 2a. The only polarization-rank detector reading, A4, is void.
- **Species: no point.** Gaplessness separates the photon lead from a gapped alternative on this chart. It does not separate a classical wave from a single-polarization quantized field. The W < 0 of `light.md` comes from supplied routes and a herald on another preparation, and it was read on the ten-face patch.
- **Receiver: no point.** The listeners record the same field-step intervention as `delayed.py` and `bosons.py`. Under the collapse rule they belong to that design. They are reported as arrival-order readings.
- The photon lead keeps its current score.

## Open caveats

- A4 is void. Scattering and reader geometry are not separated at the far listeners.
- Isotropy depends on the reader: 4.0 % on the FFT-peak reader, 11.8 % on the linear-prediction reader. The criterion does not choose between them.
- The linear-prediction reader reads the archived speed 6.6 % above the effective-medium value. That bias feeds A3 and C4.
- The Weyl coefficient lies near the edge of its window and grows with the square of the speed. On the range first written it is undecided.
- The archived long-wave speed differs from the SPEC value for a fully enrolled chart. It depends on the merging rule.
- C4 fails on S0. The S1 window is short (17 rings, 33 counts).
- The frozen exterior is supplied. Readings are exact within the stated bound, which is conservative by two counts.
- C2, C3 and the B3 gapped plateau cannot fail. A1, A2 and A2e can fail only through a chart fault.
- The listener's in-plane vector and all directions use the developed chart, which is no observer reading.
- The `light.md` witness was read 8 + 12 counts deep on the ten-face patch. Its values on the declared chart are untested.
- Compactness and pentagons are untested. Single quanta were not computed here.

## Reproduce

From the Collider worktree root (W), with Python 3.13.7, numpy 2.3.5 and scipy 1.16.3:

```
python -B science/reciprocal_seam_v4/families/photon_field/photon_field.py science/reciprocal_seam_v4/families/photon_field/photon_field.json
python -B science/reciprocal_seam_v4/families/photon_field/check_photon_field.py science/reciprocal_seam_v4/families/photon_field/photon_field.json --output science/reciprocal_seam_v4/families/photon_field/photon_field_check.json
```

- `--source DIR` points both scripts to another copy of the observation folder. The default is the mounted archive.
- `--quick` runs the smoke test on small patches. Its readings are not results.
- Without `--output` the check prints its report to stdout. Progress goes to stderr. To compare with the committed report, write to another path.
- Two runs of the main script give byte-identical JSON.
- On a loaded laptop the main run takes about 4 minutes and the check under a minute.
- The JSON records the manifest SHA-256, the SHA-256 of every material file read (from the manifest, with sizes checked), of the three receipts and of the code, and a SHA-256 of the archived bytes read for each chart.

## Changes after the site re-audit (14 December 2026)

- **Citations.** The summary of single quanta cites the RER note `light.md` by name. No number changed.
