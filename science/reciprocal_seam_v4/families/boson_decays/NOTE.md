# Boson decays · W, Z and scalar contents released in the vacancy vacuum

Release `20261203-electric-seams-v1`, campaign `20261213-v4-r13952-01`, cut `level202-r13952`, seed 2026120202, shot 0. Registered v4 code in the RER checkout (commit recorded in `boson_decays.json`). Scripts: [`boson_decays.py`](boson_decays.py) and the independent check [`check_boson_decays.py`](check_boson_decays.py).

## What this tests

- **1 · Substrate.** Whether the declared W⁻, W⁺, Z and h contents, released on fresh copies in the vacancy vacuum under the registered v4 update, persist, go into two bound fragments or break up, and how the members divide between the two ends of the path. The controls that could break the readers are K1′ (a supplied rigid carrier that must read as persistent), K2′ (a supplied level in a continuum whose width must be read within 10%) and N2 (products fed through the observed reader must return the independent template, and a planted correlated state must not).
- **2a · Observer measurements.** The charges the two receiver cuts read on their cut links, recorded jointly.
- **2b · Emergent consensus.** Not tested.

**Finding.** Level 1, several observers, prepared follow-ups on fresh copies. Every content breaks up within a few counts: the return probability F falls to 6.8e−4–1.5e−3 by count 4, the return probability summed over all translations of the launch state along the path (P_int) averages 0.009 over counts 2–10, the probability that all five members sit on contiguous homes in any order falls to 0.001 by count 10, no exponential window exists, and arrivals as two contiguous fragments (P_2B) stay below their independent template. The split of the products between the receivers is set by the preparation and the window. The five adjacent members, released midway between two receivers, split two–three between the receivers in 0.996–0.998 of arrivals, against 0.743 for independent members, because the law holds one label per home and moves a member only by exchange. Every lepton-like channel needs a one–four split. W⁻ therefore gives the dū-like partition in 0.9993 of its SM-like arrivals (every member arrived, one weak label in each receiver) and the e⁻ν̄-like one in 0.0007, and Z and h give dd̄ and uū near one half each and the lepton-like pairs below 0.001. The observed ratio is set by this split, not by the channel counting of the Standard Model (3 : 1). The lepton-like share changes by a factor of 4–5 under the other priority order of the links and grows with the count. The products differ from independent break-up (total variation 0.26). At level 2a the joint charge readings of the two receivers identify the dū-like arrivals of W⁻. Resonance′ and Channels fail on paths of 21 and 25 homes while the positive controls pass. No point is proposed.

## Method

Written 2026-12-14 14:22 +0700, before any reading of this experiment was computed. No smoke test preceded it.

### Question

Prepare each candidate content on fresh copies in the vacancy vacuum of the registered v4 release. Does it persist, break into independent members, or go into two bound fragments? Which survival, line and branching readings does the update give? Do the branching fractions count channels as the Standard Model does?

### Levels and scope

| Reading | Level | Scope | Provenance |
|---|---|---|---|
| Fate of the content: survival, internal state, line, partitions by label | 1 · substrate | several observers (the homes of the path) | prepared follow-up on a fresh copy (predicted, not recorded) |
| Charge reading of one receiver cut | 2a · observer measurement | one observer | prepared follow-up on a fresh copy (predicted, not recorded) |
| Joint charge readings (Q_L, Q_R), invisible fraction | 2a · observer measurement | several observers | prepared follow-up on a fresh copy (predicted, not recorded) |
| Stability of singles, face quantum, spin of the contents | 1 · substrate | shared record (the specification) | declared code |
| Held singles in the two marker windows | 1 · substrate | several observers (each home's own record) | archived history |
| Controls K1 to K3, templates | — | — | supplied apparatus, listed under `supplied_not_an_observer_record` |

Level 2b is not tested. The names W, Z, h, e⁻ν̄, dū and so on are descriptions under the dictionary premise of the v4 table; no reading below carries a name across levels without the link stated beside it.

### Construction

**Update.** `Sector` in `reciprocal_seam_v4/dynamics.py`: words over labels 0 (vacancy), 1 to 3 (colours), 4 (upper), 5 (lower) on a tree, q = (0, 1, 1, 1, 0, −3) thirds of e, exchange Sₑ|a,b,E⟩ = |b,a,E+q(b)−q(a)⟩ (`swap_term`), H_M = Σ_all E²/108 + g Σ_{e∈M}(I − Sₑ) with g = π/4, layers by the registered priority rule `_layers`, one layer per matched count. No new dynamics is added.

**Engine.** The contents reach 1.06 million colour-blind words, beyond the dense `Sector`. `boson_decays.py` implements the same update on colour-blind words over {0, c, u, l} in the colour-singlet sector: on a link with a colour at one end and no colour at the other the exchange carries the sign (−1)^(number of colours on homes strictly between the two ends in owner order); two colours on an active link take the factor of the antisymmetric word, exp(−i(E²/108 + 2g)). Inside a layer the active terms commute (disjoint ends, and Sₑ changes only Eₑ on a tree), so each active link acts as the closed-form two-by-two block of the v4 specification and each idle link as its phase. The engine is used only after control E1 passes.

**Geometry.** Paths of L homes 0 … L−1, oriented edges (h, h+1), supplied brickwork priority (links with h even first, then h odd), which `_layers` turns into two layers. Content homes C = {m, …, m+4} with m = (L−5)/2; buffer homes m−1 and m+5; receivers R_L = {0, …, m−2} and R_R = {m+6, …, L−1}, read as closed cuts. The reading of a receiver is the flux on its cut link, which by Gauss equals the charge that entered it. Sizes L1 = 17, L2 = 21, L3 = 25; horizon 24 counts on every size. Y tree: the L1 path plus a stem y1 … y4 (homes 17 … 20) joined at the middle content home J = m+2, priority path even, path odd, (y1,y2), (y3,y4), (J,y1), (y2,y3), which `_layers` turns into three layers; the stem is an unread side region and its occupancy is reported.

**Exterior.** Supplied: zero flux on every internal link at the launch word, so the fixed exterior equals the launch charges (`Sector` `boundary`). A member displaced from its launch home carries a string of its charge back to it.

**Candidates** (definite declared states; colours always in the colour singlet (1/√6)Σ_π sgn(π)|π⟩ on the three non-weak content homes):

| Content | Weak homes hold | Charge (thirds) |
|---|---|---|
| W⁻ | two lowers | −3 |
| W⁺ | two uppers | +3 |
| Z | (|w₀⟩ + |w₀′⟩)/√2, dressed triplet m = 0 | 0 |
| h | (|w₀⟩ − |w₀′⟩)/√2, dressed singlet | 0 |

w₀ has the upper on the left weak home and the lower on the right one; w₀′ exchanges them, with the internal fluxes fixed by Gauss (−3 on the links between the weak homes), as in weak_currents (c). The h weak state is the state written by a strict birth (`charged_write`, `joined_seam/replay.py` lines 65–68: (u,l) with +½ and (l,u) with −½ per collar coin). Arrangements: the weak homes are any two of the five content homes (10 arrangements); the primary arrangement is c c w w c (weak homes m+2, m+3). All arrangements run on L1 and L2; the primary arrangement also on L3 and the Y tree.

**Control contents:** single lower, single upper, single colour at home m+2; strict pair (|u l, 0⟩ − |l u, −3⟩)/√2 on one isolated link (the two-word orbit) and at homes (m+2, m+3) of the path; two lowers at (m+2, m+3).

### Named alternatives and predictions

| Alternative | Prediction on the readers |
|---|---|
| P · resonance | S(n) above the independent template, ln F(n) linear over a window with a line narrower than the template's, Γτ = 1, P_int ≥ 0.5 over counts 2–10, products independent of the arrangement |
| I · independent break-up | S ≈ S_I, F ≈ F_I, partitions within total variation 0.1 of the independent template |
| X · correlated prompt break-up | break-up within a few counts, partitions away from the independent template by exclusion, order and string cross terms, products depending on the arrangement |
| B · two bound fragments | P_2B ≥ 0.05 and at least twice its independent template |
| N · channel counting | SM-like fraction ≥ 0.9 among arrivals, W channels e⁻ν̄ : dū = 1 : 3, Z and h channels νν̄ : e⁺e⁻ : uū : dd̄ = 1 : 1 : 3 : 3 |

Expected reading before running: X. The colours carry e/3 strings priced 1/108 per link and count, so they move as free walkers on these windows. A lower carries a string priced 9/108 = 1/12 rad per link and count, 0.106 g. A lone lower turns around near 12π/2 ≈ 19 counts with an excursion of order 6π ≈ 19 homes (V-shaped potential |x − x₀|/12 per count against a quasienergy band of width π per two-count period). Identical labels keep their order on a path, and two lowers moving together pay (6² − 2·3²)/108 = 1/6 extra per shared link, so the two weak labels of W⁻ separate more often than independent members would. Equal weight per way (1 : 3) also follows from symmetric independent break-up, so the ratio alone does not separate N from I; the SM-like fraction and C3 do. The Standard Model Z widths weight channels by couplings; equal weight per way is the colour-counting template only.

### Readers and criteria

All criteria use the primary arrangement on L1 and L2 unless stated. Windows: survival window counts 2–10, late window counts 8–10. The first recurrence count r of a size is the first count at which any reported reading differs between L and L+4 (same content and arrangement) by more than 1e−10. If r ≤ 10 for L1, the criteria are evaluated on L2 and L3 and the L1 values are reported as size-affected. Extended late window: the three counts before r on L2 and L3 (reported, no criterion).

1. **Survival.** S(n) = P(all five content homes occupied). F(n) = |⟨ψ₀|ψ(n)⟩|². P_int(n) = Σ_t |⟨T_tψ₀|ψ(n)⟩|² over translations t along the path that keep the content on it. Templates from single-member releases with their own launch exterior: S_I(n) = Π_m P_m(in C), F_I(n) = Π_m |A_m(n)|², P_int,I(n) = Σ_t Π_m P_m(x_m + t). For Z and h the amplitude template uses w₀ and the probability templates the equal mixture of w₀ and w₀′. Price-off variant: the same content with the electric price removed (supplied change), reported as background. **R1:** mean over the survival window of S − S_I ≥ 0.05.
2. **Line.** A(n) for n = 0 … n_w with n_w = r − 1 (at most 23). P(ω) = |Σ_n A(n)e^{iωn}|² on 4096 points of [−π, π); centre at the maximum, FWHM by linear interpolation of the half maximum on both sides (unresolved if a side does not cross within π). Template line from A_I(n) = Π_m A_m(n). Exponential window: the longest run of at least 5 consecutive counts in [1, n_w] on which the least-squares line through ln F has negative slope and maximal residual ≤ 0.05; τ = −1/slope. **R2:** FWHM ≤ 0.5 × template FWHM, and an exponential window with FWHM·τ in [0.9, 1.1]. **Resonance** = R1 ∧ R2 on L1 and L2.
3. **Products.** At each late count: the label content of R_L and R_R, "all arrived" when every member is in R_L ∪ R_R (stem homes count as not arrived), the unordered partition, the charge readings (Q_L, Q_R) and the SM-like class (all arrived, exactly one weak label in each receiver). P_2B: all arrived, both receivers non-empty, members of each receiver on contiguous homes; template P_2B,I from the independent product over positions, with coincident homes counted as not contiguous. Templates for branching: T_ind (independent single-member arrival probabilities; Z and h the equal mixture of the two components), T_count (equal weight per way among SM-like partitions), observed. **C1:** mean late P(all arrived) ≥ 0.05 and SM-like fraction among arrivals ≥ 0.9. **C2:** total variation between the observed SM-channel fractions (unordered, normalised over SM-like arrivals) and T_count ≤ 0.1. **C3:** total variation between the observed partition distribution over arrivals (unordered, all partitions) and T_ind ≥ 0.1. **Channels** = C1 ∧ C2 ∧ C3 on L1 and L2.
4. **Fate.** Persists if the mean P_int over the survival window ≥ 0.5; otherwise two bound fragments if mean late P_2B ≥ 0.05 and ≥ 2 P_2B,I; otherwise break-up, independent if the total variation to T_ind ≤ 0.1 and correlated otherwise. Arrangement dependence: total variation between the late partition distributions of the primary and each other arrangement on L2 (a resonance predicts ≤ 0.1 for all).
5. **Invisible fraction (Z, h).** P(Q_L = 0 and Q_R = 0) at late counts, split into νν̄-like arrivals, arrivals without a split and copies in which not every member arrived.
6. **Stability of singles (declared).** Every registered process that can change the label of a single, with source lines. Archived consistency check on the two marker windows of `markers.json` (buffers checked against their recorded SHA-256): held singles (core, `r[:,2] == 1`) with initial load = settled load = 1 and held charge = settled charge = shot charge. This is a producer consistency check of the archived history.
7. **Face quantum (declared).** Exact linearity of the registered `ElectricField.step` on rational inputs, and conservation of the parent's quadratic form, on a small two-face chart. A linear passive step maps a state with one quantum to states with one quantum; the release has no face coupling (v4 SPEC line 11), so no two-photon channel is read.
8. **Spin of the h content (declared under a frame premise).** Characters of the 120 lifts of `charts.lifts()`: χ_h = det(colour block)·det(weak block). χ_h = 1 on all lifts makes h the trivial representation, j = 0 under premise (i) and (ii). The Z content carries the representation of the W content, cited from spin_isospin.
9. **String-price scale.** Single lower, single colour and single upper on a path of 61 homes from home 30, 40 counts: first maximum of ⟨|x − x₀|⟩, its count and the largest home reached with probability above 1e−3, price on and off.
10. **Fragment scattering time delay.** Not run.

### Controls

| Control | What it checks | Pass |
|---|---|---|
| E1 | engine against `Sector` with full labels and the singlet as six words: paths of 6 and 7 homes, a Y tree of 7 homes, every candidate and control content, counts 1–6 | max amplitude difference ≤ 1e−12 |
| N1 | two members launched 26 homes apart on a path of 40 homes (colour and lower; two lowers) | joint positions = product of single-member positions to 1e−12, counts 1–12 |
| N2 | branching readers fed the independent product | C3 total variation = 0 to 1e−12 |
| K1 | supplied rigid carrier: the content as a rigid block walking with the brickwork coin, readers unchanged | mean P_int ≥ 0.5 and mean S − S_I ≥ 0.05, fate "persists" |
| K2 | supplied level at band centre coupled with v = 1/2 to the end of a 200-site chain with hopping J = 5/3, continuous time per count; Γ_GR = 2v²/J = 0.3 rad per count (exact pole 0.3145) | line FWHM within 10% of Γ_GR on n_w = 19, Γτ in [0.9, 1.1] |
| K3 | supplied two rigid fragments of W⁻, {l} and {cccl}, then {cl} and {ccl}, moving outward one home per count | partition fraction 1 for the supplied channel, SM-like fraction 1, P_2B = 1 |

Each control can fail: E1 and N1 by any difference above tolerance, K1 if the readers miss a persistent carrier, K2 if the line reader is biased by the window, K3 if the partition reader misassigns members.

### Premise table

| Premise | Class |
|---|---|
| Labels, charges, exchange, update, g = π/4, 108, layer rule | declared code (`dynamics.py` 13–28, 109–146; `electric.py` 15, 30–36, 57–59; v4 SPEC 15–42) |
| Vacancy vacuum | declared (parent SPEC c5) |
| Priority order on paths and the Y tree | supplied (v4 SPEC 42: the agreed priority is an input) |
| Exterior at the launch word | supplied |
| Colour singlet, dressed triplet and singlet preparations | supplied preparation of declared states |
| Receivers, cuts, windows, sizes | supplied apparatus |
| Templates T_ind and T_count, price-off variant | supplied comparisons |
| Dictionary names | premise of the v4 table |
| Frame premises (i) and (ii) for j | declared code under a stated frame premise; spin_frame decided no frame |
| Every reading of the fate | calculated on fresh copies (predicted, not recorded) |
| Held singles in the marker windows | recorded (archived history) |

### Proposed scoring rule

The decay reading supports a point under Source or Species for W⁻, W⁺, Z or h only if Resonance and Channels both hold on both sizes. Otherwise no point is proposed. Scores change only through RANKING.md after an independent audit.

### Level 2b

Not tested. For the source home and the two receivers to agree on one decay event they would need to share the release record of the source, each receiver's arrival record on its own matched count, and the comparison that matches both arrivals to the same release (Q_L + Q_R equal to the content charge). Such shared records give an order, release before each arrival, and no elapsed time.

### Budget

`OPENBLAS_NUM_THREADS=1`, `OMP_NUM_THREADS=2`; full run under 25 minutes and 4 GB; two runs must give byte-identical JSON; the check script recomputes every criterion by a separate construction.

## Changes after the first control runs

Written 2026-12-14 14:37 +0700. Before this section the engine check E1, the far-pair check N1, the controls K1 to K3, the string scale, the control contents and the declared readings had run once, and the primary readings of W⁻, Z and h at L = 17 and L = 25 had run once to time the engine. Those primary readings showed P_int near 0.01 over the survival window, F(n) falling below 0.002 by count 4 and fewer than 0.05 of the copies with every member arrived in the late window. Item 3 changes the scoring rule: it now uses Resonance′, which accepts mobile composites that R1 rejects. Every declared criterion is still evaluated and reported, and every verdict is the same under both rules (wording corrected after the audit).

1. **K1 failed on its survival clause.** The supplied rigid carrier gives P_int = 1 and fate "persists", but mean S − S_I = 0.020 < 0.05. A carrier that walks leaves the initial region, so R1 has no power against a mobile composite and a null on R1 excludes nothing. Added **R1′**: mean over the survival window of P_int − P_int,I ≥ 0.05. **K1′**: the rigid carrier must pass R1′.
2. **K2 failed.** On the 20-count window the line reader returned FWHM 0.367 rad per count against Γ_GR = 0.3 and the exact pole width 0.3145, and Γτ = 1.17. The exponential window returned τ = 3.178 counts, 1/τ = 0.3146. The window cuts the amplitude at 5%, which broadens the line of the finite sum. Added the window-corrected width **Γ_line**: the decay rate whose pure exponential, summed over the same window, has the observed FWHM (bisection; 0 when the observed line is narrower than any exponential on that window, none when no half maximum is crossed). **R2′**: Γ_line ≤ 0.5 × Γ_line of the template, and an exponential window with Γ_line·τ in [0.9, 1.1]. **K2′**: Γ_line within 10% of the exact pole width and Γ_line·τ in [0.9, 1.1], on windows of 20 and 11 counts. **Resonance′** = R1′ ∧ R2′ on L1 and L2.
3. **Scoring rule.** A point is proposed only if Resonance′ and Channels hold on L1 and L2 and K1′ and K2′ pass. Resonance under R1 and R2 is still reported.
4. **Recurrence size.** A path of 29 homes runs the primary arrangement with the price on, without templates, only to locate the first recurrence count of L3.
5. **Citation.** The vacancy vacuum is the dictionary of the v4 table (the vacuum is the vacancy). Parent SPEC c5 declares the field vacuum, the ground state of the face step's quadratic form, and is cited for the face quantum only.

## Changes after the first full run

Written 2026-12-14 14:49 +0700, after the first full run had computed every reading. No threshold changed.

1. **Criteria sizes.** The first run gave first recurrence counts 7 on L1, 9 on L2 and 11 on L3 for all four contents. The first count of L1 lies inside the late window, so the Method's rule applies and the criteria are evaluated on L2 and L3. The first run had evaluated them on L1 and L2; the script now follows the Method and records the sizes used. The first count at which each reader differs between sizes is now recorded as well.
2. **Extended window.** The extended window was defined by the first recurrence of any reading. In the first run that gave counts 6–8 on L2 and 8–10 on L3, no later than the late window. It is now the three counts before the category distribution, the reading the window reports, first differs from the next size. The window carries no criterion.
3. **Inputs.** The scripts read the research checkout from `--rer` or the environment variable `RER` and the archive cut from `--run` or `SOURCE`, so that no local path is written into the folder.

## Changes after the second full run

Items 1 and 2 written 2026-12-14 14:56 +0700, during the second full run; items 3 and 4 written 15:01 +0700 and item 5 at 15:08 +0700, after it. No change touches a criterion or a threshold.

1. **String-price scale geometry.** Method item 9 names a path of 61 homes launched from home 30. A member moves at most one home per count, so a free walker reaches the ends of that path at count 30, inside the 40-count window. The script was written at 14:33, before any reading, with a path of 81 homes launched from home 40; every string-scale reading below comes from that path. This deviation from the Method text was not recorded in the earlier change sections.
2. **Size of the control contents.** The Method names no size for the control contents in the path. They run on L1 = 17.
3. **Invisible fraction.** The second full run filed arrivals without a split under "other": the reader tested the first side of the unordered partition for the empty fragment, and the empty fragment always sorts last. The test now looks at both sides. The numbers are unchanged; the label is corrected. Both runs were repeated after this change.
4. **Citations.** The JSON now cites the RER notes by name, and the chart lifts by the v4 note's line on kept bookings (`SPEC.md` line 9) in place of the parent clause c1, which names the reader apparatus of a strict pair. In the Method and the earlier change sections, "v4 SPEC" is the RER note `reciprocal_seam_v4/SPEC.md` and "parent SPEC" the RER note `reciprocal_seam/SPEC.md`.
5. **Labels in the JSON.** The criteria, the per-size blocks and the verdicts now carry level, scope and provenance, and the criteria state that T_ind holds only configurations in which every member arrived. A third pair of runs started before this label change was stopped; the pair after it is the one recorded.
6. **Unresolved template line (clarification, 15:10 +0700).** The Method does not say how a template line without a half-maximum crossing enters R2 and R2′. The script reads it as infinitely broad, the reading most favourable to a resonance. Every R2 and R2′ verdict here fails on the exponential-window clause, so the choice does not decide any verdict.
7. **String-scale variants (clarification, 15:11 +0700).** Method item 9 names price on and off for each single. The script runs the price-off variant for the lower only; the upper carries no charge, so its walk does not depend on the price, and the colour without the price was not run. The reach is read up to count 36, four counts before a free member could meet an end of the path.
8. **Rendering of the candidate table (15:12 +0700).** In the Method's candidate table the ket bars split the Z and h rows when the table is rendered. The states are Z = (w₀ + w₀′)/√2 and h = (w₀ − w₀′)/√2 with the weak words of the paragraph below the table. The Method text stays as written, since its digest is recorded in the JSON.
9. **Research checkout (15:25 +0700).** The RER checkout moved from `36d4f0c` to `3447496` between the second and the final pair of runs. None of the 31 RER files the run imports or reads differs between the two commits, and every reading of the final pair equals the second pair's; the final JSON records `3447496`.
10. **Check of the research commit (15:31 +0700).** The checkout moved again, to `56ae4d8`, while the check ran, and the check's comparison of HEAD with the recorded commit failed; every other item passed. The check now accepts a different HEAD only when `git diff` finds none of the recorded RER files changed between the recorded commit and HEAD; the digest of every such file is compared with the JSON as before.

## Changes after the audit (14 December 2026)

Written 2026-12-14 17:10 +0700. An independent audit of this folder recomputed the readings and confirmed them. It found two errors, N2 and the stated cause of the dū-like dominance, and a number of smaller points. All are corrected here. No threshold, criterion or verdict changed, and the Method text is unchanged. Both full runs and the check were repeated after these changes.

1. **N2 could not fail.** It compared T_ind with itself. N2 now feeds products through the observed reader (`Record`, the category code and `summarize_window`) and compares the result with T_ind built from the same single-member distributions. The first product is the far pair of N1, two members that move independently under the update, read with receivers on the even and the odd homes over counts 0–12. The others are planted products of the five members of each content on the 21-home path, with member j uniform on the homes h with h mod 5 = j. Both agree with T_ind to 3.3e−15. A planted correlated state puts every member on its left-receiver homes or every member on its right-receiver homes, each with weight one half. It lies 0.9375 from the T_ind of its own marginals, and the break-up clause of the fate rule reads correlated break-up on it and independent break-up on the planted product. The comparison can therefore fail. The exclusion of I stands: the observed products lie 0.262–0.266 from T_ind.
2. **Cause of the dū-like dominance.** The earlier text attributed it to colours that must cross weak labels. A smaller factor of about 2, the label of the lone member, follows the supplied priority order and reverses with odd links first. The main cause is the split of the five members between the receivers. The split is now a recorded reader (`splits` in the JSON), with the label of the lone member of each one–four split. It is recorded on every size and arrangement, with the price off, and in two supplied variants: the other priority order (odd links first) and receivers without buffer homes. The Finding, Products, the extended window, the arrangements and the price-off paragraph now report the split, and that it sets the observed ratio.
3. **Scoring rule.** "Changes after the first control runs" said that no declared criterion was removed or loosened. Its item 3 changed the scoring rule to Resonance′, which accepts mobile composites that R1 rejects; the wording there now says so. Every verdict is the same under both rules, since R1, R1′, R2 and R2′ fail for every content.
4. **K2′ on the line window of L2.** K2′ ran on n_w = 19 and 10, while the line window of L2 is n_w = 8. It now also runs on n_w = 8 and passes there.
5. **Cluster reader.** R1′ reads overlaps with translates of the exact launch state and misses a composite that rearranges its members. The cluster reader, every member on contiguous path homes in any order and at any place, is now recorded with its independent template. The rigid carrier of K1 reads 1 on it.
6. **Scope of the B exclusion.** P_2B cannot exceed P(all arrived), which is at most 0.021 in the late window, so the clause P_2B ≥ 0.05 could not hold on these windows. The exclusion of B rests on the comparison with the template over arrived copies.
7. **Archive census.** The producer writes the compared values equal by construction, so the census checks the storage of the archive, not the stability of singles. The declared readings and the JSON now say so. The check now also recomputes the settled charge against the shot charge from the keys of the two windows.
8. **Research commit.** The JSON recorded the HEAD of the research checkout, so a rerun at a later HEAD changed the digest. It now records the last commit that changed any recorded RER file and whether the files equal that commit. The two producer sources cited by the census are recorded with the imported files.
9. **Check.** The check now runs 29 homes for all four contents and recomputes r(L3) for W⁺, Z and h, which it previously took from the JSON. It also recomputes the split readings, the cluster reader, the νν̄-like arrivals, N2, K2′ on n_w = 8 and the settled charge against the shot charge.
10. **Labels and units.** The JSON gives units for the line readings, K2 and the string scale. The level-2b entry has the provenance "not tested", and the string scale is scoped to the homes of the path. The receiver note and the charge readings state that only joint readings are recorded. The results give rates in rad per matched count. T_count is named the colour-counting template for h as for Z, since the Standard Model weights the h channels by Yukawa couplings and has no tree-level νν̄. The invisible fraction leads with the νν̄-like arrivals.
11. **Time of the Method.** This folder is not under version control. The time at the head of the Method rests on the note itself. The Method digest in the JSON binds the text to the runs that recorded it, not to an earlier time.
12. **Re-audit.** A second independent reading confirmed the corrections, the new N2 and the two variants, and found that the factor of about 2 inside the one–four splits follows the supplied priority order and reverses with odd links first, so it does not come from colours crossing weak labels. The Finding, item 2 and the Products paragraph now say so, and four numbers were corrected to the recorded values (4.1–5.1, 0.990–0.992, 0.996–0.998 and the independent template 0.50 under odd links first). No reading changed.

## Results

Every reading below is a prepared follow-up on a fresh copy (predicted, not recorded) unless marked otherwise. Counts are matched counts of the registered update from release; rates are rad per matched count. No receiver clock is calibrated against these counts, so the readings give orders and count differences on the update's own schedule, not a lifetime on an observer's clock. The criteria use L2 = 21 and L3 = 25 (Changes after the first full run, item 1).

### Sizes and recurrence · level 1 · several observers (the homes of the path)

First count at which each reader differs between L and L + 4, primary arrangement, price on; the same counts hold for all four contents:

| Reader | L1 = 17 against 21 | L2 = 21 against 25 | L3 = 25 against 29 |
|---|---|---|---|
| P_2B | 7 | 9 | 11 |
| P_int | 9 | 12 | 15 |
| Category distribution (labels per receiver) | 12 | 16 | 20 |
| S and F | 13 | 17 | 21 |

P_2B changes first because it reads positions inside a receiver: the fastest member reaches the far end at count m (m = (L − 5)/2 = 6, 8, 10) and the end changes its position from count m + 1. The label counts of a receiver change only when a member that met the far end can come back across the cut (count 2m). Every arrangement on L1 also gives r = 7. Since r(L1) = 7 lies inside the late window, the criteria use L2 and L3. On L2 the P_2B reading is size-affected at counts 9 and 10; L3 is unaffected up to count 10 and gives the same fate. The line windows are n_w = 8 on L2 and 10 on L3. Except P_2B and the line readings, every criterion value is the same on L1, L2 and L3 to the digits printed below.

### Engine and controls · level 1 · K1 to K3 supplied apparatus

| Control | Reading | Pass |
|---|---|---|
| E1 engine against `Sector` | 12 cases, counts 1–6, up to 1,260 full-label words: paths of 6 and 7 homes, Y trees of 6 and 7 homes and an isolated link, holding W⁻, W⁺, Z and h, the three singles, the strict pair (on the link and in a path) and two lowers. Largest amplitude difference 8.2e−16, largest singlet leak 1.1e−15, fluxes equal word by word | yes |
| N1 far pair | 40 homes, launched at 7 and 33, 12 counts: colour and lower 8.6e−16, two lowers 8.3e−16 | yes |
| N2 (Changes after the audit, item 1) | products fed through the observed reader against T_ind of the same single-member distributions: the far pair of N1 with receivers on the even and the odd homes, counts 0–12 (largest difference 3.3e−15), and planted five-member products on 21 homes (1.0e−17, partition total variation 8.3e−17), read as independent break-up. A planted correlated state gives total variation 0.9375 and reads as correlated break-up | yes |
| K1 rigid carrier | mean P_int = 1.000, cluster reader 1.000, fate "persists", mean S − S_I = 0.020 | no (survival clause) |
| K1′ | mean P_int − P_int,I = 0.999 | yes |
| K2 level in a continuum, 20 counts | FWHM 0.367 against Γ_GR = 0.300 and the exact pole width 0.3145; exponential window counts 1–19, τ = 3.178, FWHM·τ = 1.165 | no |
| K2′ | Γ_line = 0.3146, 0.3174 and 0.3200 on windows of 20, 11 and 9 counts (n_w = 19, 10 and 8, the line windows of L3 and L2 among them), against 0.3145; exponential window from count 1 to the end of each window; Γ_line·τ = 1.0001, 1.0080 and 1.0157 | yes |
| K3 supplied fragments | {cccl} \| {l} and {ccl} \| {cl}: channel fraction 1, SM-like fraction 1, P_2B = 1 | yes |

The engine reproduces the registered update on every E1 case to rounding. The survival reader S has no power against a mobile composite, and the plain FWHM is biased on short windows; R1′ and R2′ have passing positive controls, the partition and channel readers return a supplied channel exactly, and the observed reader returns T_ind on products and departs from it on a correlated state.

### Fate · level 1 · several observers (the homes of the path)

| Content | F(1), F(2), F(3), F(4) | mean S − S_I (R1) | mean P_int − P_int,I (R1′) | Line on L2; L3 (FWHM, Γ_line) | Exponential window | mean late P_2B on L3 (independent) | Fate on L1, L2, L3 |
|---|---|---|---|---|---|---|---|
| W⁻ | 0.500, 0.0627, 0.0166, 0.00068 | −0.0076 | 0.0087 | 1.76, 1.65; 1.74, 1.63 | none | 0.00078 (0.00247) | correlated break-up |
| W⁺ | 0.500, 0.0625, 0.0163, 0.00121 | −0.0073 | 0.0087 | 1.68, 1.58; 1.64, 1.55 | none | 0.00078 (0.00285) | correlated break-up |
| Z | 0.499, 0.0623, 0.0163, 0.00098 | −0.0074 | 0.0086 | 1.72, 1.62; 1.70, 1.60 | none | 0.00079 (0.00265) | correlated break-up |
| h | 0.499, 0.0623, 0.0163, 0.00150 | −0.0080 | 0.0087 | 2.40, 2.16; 2.40, 2.15 | none | 0.00086 (0.00265) | correlated break-up |

The line centres lie at 2.28 (W⁻, Z), 2.19–2.20 (W⁺) and near ±π (h: 3.11 on L2, −3.10 on L3). The template lines of independent members cross no half maximum within π (unresolved, read as broader than any resolved line). No run of five or more counts in 1–8 (L2) or 1–10 (L3) fits ln F with residual ≤ 0.05, so the Breit–Wigner relation Γτ = 1 has no window to test. R1, R1′, R2 and R2′ fail for all four contents on both criteria sizes; Resonance and Resonance′ do not hold.

The first layer matches the links (m, m+1), (m+2, m+3) and (m+4, m+5). The two left colours take a phase, the weak pair takes a phase (identical labels for W; for Z and h a near-eigenstate of the exchange, compare the isolated strict pair below), and the right colour exchanges with the vacancy at m+5 with probability close to sin²g = 1/2. This gives F(1) = 0.500 (0.499 for Z and h). F falls to between 6.8e−4 and 1.5e−3 by count 4. The mean P_int over counts 2–10 is 0.0093 to 0.0095, against 0.5 for a content that persists.

The cluster reader (every member on contiguous path homes, in any order and at any place; Changes after the audit, item 5) does not need the launch state. It reads 0.250 at count 2, 0.024 at count 4 and 0.0007–0.0014 at count 10 for every content, a mean of 0.044–0.045 over counts 2–10. Independent members, which can share homes, give 0.0055. A composite that kept its members together while rearranging them would hold the cluster reader near 1, as the rigid carrier of K1 does. The readings are the same on all three sizes.

### Products · level 1 by label · several observers

Late window, counts 8–10, primary arrangement c c w w c; the values are the same on L2 and L3. Channel columns list dū and e⁻ν̄ for W⁻, d̄u and e⁺ν for W⁺, and dd̄, uū, e⁺e⁻, νν̄ for Z and h:

| Content | P(all arrived) | SM-like among arrivals | Channels among SM-like arrivals | Independent template (T_ind) | Channel counting (T_count) | TV to counting (C2) | TV to independent (C3) |
|---|---|---|---|---|---|---|---|
| W⁻ | 0.0096 | 0.813 | 0.9993, 0.0007 | 0.883, 0.117 | 0.75, 0.25 | 0.249 | 0.266 |
| W⁺ | 0.0139 | 0.766 | 0.9993, 0.0007 | 0.882, 0.118 | 0.75, 0.25 | 0.249 | 0.262 |
| Z | 0.0119 | 0.761 | 0.550, 0.449, 0.0003, 0.0004 | 0.441, 0.441, 0.059, 0.059 | 3/8, 3/8, 1/8, 1/8 | 0.249 | 0.263 |
| h | 0.0207 | 0.610 | 0.481, 0.518, 0.0003, 0.0003 | 0.441, 0.441, 0.059, 0.059 | 3/8, 3/8, 1/8, 1/8 | 0.249 | 0.264 |

C1 fails (arrivals 0.010–0.021 below 0.05, SM-like fractions 0.61–0.81 below 0.9), C2 fails, C3 holds. Channels does not hold for any content on either criteria size. Independent members arrive more often (0.12–0.15 in the late window). T_count is the colour-counting template for every content. The Standard Model weights the Z channels by couplings, and the h channels by Yukawa couplings with no tree-level νν̄.

Partitions of the W⁻ arrivals: {ccl | cl} 0.812, {cc | cll} 0.179, {ccc | ll} 0.005, {c | ccll} 0.003, {cccl | l} 0.0006, unsplit 4e−9. The independent template gives {ccl | cl} 0.577, {c | ccll} 0.158, {cc | cll} 0.147, {cccl | l} 0.077, unsplit 0.022, {ccc | ll} 0.018. The partitions with all three colours in one receiver, which carry the e⁻ν̄-, e⁺ν-, e⁺e⁻- and νν̄-like channels and the unsplit arrivals, take 0.006 (W⁻), 0.011 (W⁺), 0.010 (Z) and 0.010 (h) of the arrivals, against 0.117 in the independent template.

**The split between the receivers** (Changes after the audit, item 2). Every lepton-like channel (e⁻ν̄, e⁺ν, e⁺e⁻, νν̄) needs a one–four split of the five members, with all three colours and one weak label in one receiver. The quark-like channels need a two–three split. Among arrivals in the late window, the same on L1, L2 and L3:

| Content | Two–three | One–four | Unsplit | Independent template: two–three, one–four, unsplit | Lone member of a one–four split is weak (independent) | Lepton-like among SM-like arrivals (independent) |
|---|---|---|---|---|---|---|
| W⁻ | 0.9962 | 0.0038 | 4e−9 | 0.743, 0.235, 0.022 | 0.16 (0.33) | 0.0007 (0.117) |
| W⁺ | 0.9973 | 0.0027 | 3e−9 | 0.743, 0.235, 0.022 | 0.20 (0.33) | 0.0007 (0.118) |
| Z | 0.9970 | 0.0030 | 3e−9 | 0.743, 0.235, 0.022 | 0.18 (0.33) | 0.0007 (0.117) |
| h | 0.9975 | 0.0025 | 2e−9 | 0.743, 0.235, 0.022 | 0.13 (0.33) | 0.0005 (0.117) |

The law holds one label per home and moves a member only by exchange across an active link. The occupied homes therefore act as hard-core walkers, and the compact block released midway between the receivers divides near its middle. Independent members can share and pass homes, and they split one–four in 0.235 of arrivals. For W⁻ the one–four split is 62 times rarer than that (87, 78 and 96 times for W⁺, Z and h). A second, smaller factor decides which member ends alone, the outermost on its side, and it follows the supplied priority order. With even links first the lone member of a W⁻ one–four split is a lower in 0.16 of cases, against 0.33 for independent members under the same order; with odd links first it is a weak label in 0.61–0.66 of cases, against 0.50. This factor of about 2 reverses with the priority order, so it does not come from crossing.

The dominance of the quark-like channels is a property of the preparation (five adjacent members launched midway between two receivers) and of the short window, acting through single occupancy and exchange-only motion. It does not come from the charges, the price or the colour singlet:

- With the price off the update reads no charge, and the split is two–three in 0.997–0.998 of arrivals.
- In every arrangement of every content on L2 it is two–three in 0.9960–0.9980. That includes w w c c c and c c c w w, where the lepton-like partitions {l | lccc} and {cccl | l} need no label to pass another. There W⁻ still gives e⁻ν̄-like arrivals in only 0.0031 and 0.00045 of SM-like arrivals.
- Receivers without buffer homes (R_L ending at m − 1, R_R starting at m + 5) give two–three in 0.990–0.992 and lepton-like shares of 0.0021–0.0022.
- Under the other priority order, odd links first, the split stays two–three in 0.996–0.997. The lone member of a one–four split becomes a weak label in 0.61–0.66 of cases, against 0.50 for independent members under the same order, and the lepton-like share rises by a factor of 4.1–5.1, to 0.0027–0.0034.
- The share grows with the count: for W⁻ 0.0007, 0.009 and 0.020 over counts 8–10, 13–15 and 17–19.
- The independent audit, with a full-label engine, found the same split with three distinguishable colours outside the singlet (e⁻ν̄-like 0.0008 of SM-like arrivals). The scripts here do not run that variant.

The comparison with 1 : 3 therefore reads the split of this preparation on this window, not a count of channels. C2's total variation to channel counting, 0.249, is close to the 0.25 that a lepton-like share of zero gives, so the split decides C2.

### Charge readings · level 2a · several observers (the two receivers, read jointly)

Each receiver reads the flux on its cut link, equal by Gauss to the charge that entered it. Only the joint readings of the two receivers are recorded; the reading of one receiver is their marginal. Over the late window the joint readings (Q_L, Q_R) in thirds of e take 54 values with probability above 1e−15 for W⁻, 10 for W⁺ (an upper carries no charge) and 28 for Z and h. In most copies not every member has arrived, and the most frequent joint reading is (+1, +1), one colour in each receiver: 0.244 (W⁻), 0.437 (W⁺), 0.323 (Z) and 0.255 (h). For W⁻ the joint readings (−2, −1) and (−1, −2) occur only when every member has arrived in the dū-like partition, so the two receivers identify that channel by their charges alone. On L3 the left receiver reads −2 and the right −1 (one colour and a lower on the left, two colours and a lower on the right) in 0.82 of those copies, and the reverse in 0.18.

**Invisible fraction (Z, h).** Among arrivals both receivers read zero only for νν̄-like arrivals: 3.9e−6 (Z) and 3.7e−6 (h) of the copies over the late window, against 0.0052 for independent members, whose arrivals add 0.0030 unsplit. Unsplit arrivals contribute below 1e−10 here. Copies in which not every member has arrived also read zero on both receivers, in 0.0158 (Z) and 0.0153 (h) of the copies. They have not finished breaking up, and the template holds no such copies, so these totals and the template's 0.0082 do not measure the same thing.

### Extended window · level 1 · several observers · no criterion

The three counts before the category distribution first differs from the next size: counts 13–15 on L2 and 17–19 on L3.

| Content | Window | P(all arrived) | SM-like among arrivals | Channels among SM-like arrivals (order as above) | Independent: arrived, SM-like |
|---|---|---|---|---|---|
| W⁻ | 13–15 (L2) | 0.112 | 0.925 | 0.991, 0.009 | 0.261, 0.656 |
| W⁻ | 17–19 (L3) | 0.219 | 0.918 | 0.980, 0.020 | 0.269, 0.659 |
| W⁺ | 13–15 (L2) | 0.162 | 0.710 | 0.990, 0.010 | 0.385, 0.648 |
| W⁺ | 17–19 (L3) | 0.307 | 0.652 | 0.977, 0.023 | 0.492, 0.643 |
| Z | 13–15 (L2) | 0.149 | 0.744 | 0.609, 0.381, 0.003, 0.007 | 0.317, 0.652 |
| Z | 17–19 (L3) | 0.299 | 0.697 | 0.644, 0.332, 0.005, 0.019 | 0.364, 0.651 |
| h | 13–15 (L2) | 0.198 | 0.703 | 0.505, 0.484, 0.006, 0.006 | 0.317, 0.652 |
| h | 17–19 (L3) | 0.368 | 0.691 | 0.522, 0.453, 0.012, 0.013 | 0.364, 0.651 |

In the extended window W⁻ meets both clauses of C1 (arrivals 0.11 and 0.22, SM-like fraction 0.92), while its channels stay at 0.98–0.99 dū-like against 0.75 for channel counting (total variation 0.23–0.24). The lepton-like channels grow slowly with the count (W⁻ e⁻ν̄-like 0.0007, 0.009, 0.020 over the three windows), as the one–four split grows: W⁻ arrivals split one–four in 0.0038, 0.044 and 0.079 of cases over the same windows. No other content reaches an SM-like fraction of 0.9. By count 19 on L3, the last count unaffected by size, every member has arrived in 0.24 (W⁻), 0.33 (W⁺), 0.32 (Z) and 0.39 (h) of the copies.

### Arrangement dependence · level 1 · several observers · L2, late window

All ten arrangements of the weak homes on L1 and L2 give a correlated break-up. On L2 the SM-like fraction among arrivals ranges over 0.54–0.81 (W⁻), 0.32–0.77 (W⁺), 0.32–0.76 (Z) and 0.24–0.70 (h), and the mean P_int over 0.0026–0.0164. W⁻ and W⁺ give the dū-like (d̄u-like) channel in at least 0.996 of SM-like arrivals in every arrangement; Z and h give dd̄ and uū between 0.41 and 0.59 each, and e⁺e⁻ and νν̄ at most 0.002 each. The largest total variation of the partition distribution from the primary arrangement is 0.27 (W⁻), 0.45 (W⁺), 0.44 (Z) and 0.37 (h), above the 0.1 a resonance that forgets its preparation would give. The split stays two–three in 0.9960–0.9980 of arrivals in every arrangement, so the arrangements change which members share a receiver but not the split.

### Other geometry and the price · level 1 · several observers

**Y tree** (L1 path with a stem of four homes at home m+2, three layers; supplied stem priority). For every content, price on and off, the mean P_int over counts 2–10 is 0.0114–0.0115, and the stem holds at least one member with probability 0.71–0.77 at counts 8–10. Every member has arrived in about 1e−5 of the copies in the late window and 0.02–0.05 by count 24; on that small population the fate reads correlated break-up (total variation to the independent template 0.21–0.26), and P_2B stays below 1e−5 against 3e−4 independent.

**Price off** (supplied change, background; the same on L1, L2 and L3). Without the price W⁻, W⁺ and Z give the same readings, because their labels then differ in nothing the update reads: all arrived 0.0143, SM-like fraction 0.767, and the partition {ccl | cl} or its counterpart in 0.999 of SM-like arrivals (for Z, dd̄ and uū 0.4996 each). h gives all arrived 0.024 and SM-like fraction 0.611. The price leaves the survival unchanged (mean P_int 0.0094 with and without it) and lowers the arrivals that carry lowers: W⁻ 0.0096, Z 0.0119 and W⁺ 0.0139 with the price. It also splits the Z channels into dd̄ 0.550 and uū 0.449. With and without the price the members split two–three in 0.996–0.998 of arrivals, so the price does not produce the dominance of the quark-like channels.

### Control contents · level 1 · several observers · L1 = 17

| Content | Reading |
|---|---|
| Strict pair on one isolated link | two words with fluxes 0 (u l) and −3 (l u); the singlet keeps probability ≥ 0.99719 over 24 counts, the triplet at most 0.0028 |
| Strict pair at homes m+2, m+3 | F = 1, 0.9986, 0.249, 0.248, 0.016 at counts 0–4; late arrivals 0.451, of which {l \| u} 0.900 and {ul \| ∅} 0.100; independent 0.440, 0.655 and 0.345 (total variation 0.246) |
| Two lowers at m+2, m+3 | F = 1, 1.000, 0.250, 0.250, 0.078; arrivals 0.241, of which {l \| l} 0.948 and {ll \| ∅} 0.052; independent 0.404, 0.653 and 0.347 (total variation 0.296) |
| Single lower, upper, colour at m+2 | late arrivals 0.689, 0.741 and 0.740; each keeps its label; the lower reads (Q_L, Q_R) = (0, −3) with 0.558 and (−3, 0) with 0.131, the bias of the supplied priority, which matches the link (m+2, m+3) first |

The two lowers separate more often than independent lowers would, as the Method predicted from identical labels that do not pass each other and the string price of a shared link.

### String-price scale · level 1 · several observers (the homes of the path)

Path of 81 homes, launch at home 40, 40 counts (Changes after the second full run, item 1):

| | Prediction (Method) | Reading |
|---|---|---|
| Price per link and count, charge e | 9/108 = 1/12 rad, 0.106 g | declared |
| Price per link and count, charge e/3 | 1/108 rad | declared |
| Lone lower, turnaround | near 6π ≈ 19 counts | ⟨\|x − x₀\|⟩ reaches its first maximum, 8.06 homes, at count 29 and falls to 6.37 at count 40 |
| Lone lower, excursion | of order 6π ≈ 19 homes | largest distance reached with probability above 1e−3 by count 36: 22 homes |
| Lone colour | free on these windows | ⟨\|x − x₀\|⟩ = 19.58 at count 40; reach 28 homes |
| Lone upper; lone lower with the price off | free | ⟨\|x − x₀\|⟩ = n/2 at count n (20.0 at count 40); reach 28 homes |

The lower turns back: its mean excursion peaks at count 29 and its reach stays at 22 homes at the 1e−3 level, as for a walker in a uniform field (Wannier–Stark localization; electric quantum walks). Its first maximum comes later than the estimate, which assumed motion at one home per count up to the turning point; its mean excursion stays below half of the estimated 19 homes. The colours, whose price per link is nine times smaller, spread like the free upper over these 40 counts.

### Declared readings

**Stability of singles · level 1 · shared record (the specification) · declared code.** On the release domain no registered process changes the label of a single:

| Process | Source | Reading |
|---|---|---|
| Booked full exchange used by the release | `reciprocal_seam/electric.py` 57–59; `reciprocal_seam_v4/dynamics.py` 82–86 | permutes the two labels of a link and moves their charge current |
| Release domain | `reciprocal_seam_v4/dynamics.py` 56–58 | vacancies and singles only after preparation; no double, so no strict write inside a release |
| Native repair comparison | `reciprocal_seam/electric.py` 46–54 | identity on every pair except (vacancy, double), lines 51–52 |
| Strict write and collar coin | `experiments/joined_seam/replay.py` 57–72 | writes an upper–lower pair from (vacancy, double), lines 65–68; other load pairs are relabelled by slot, which permutes the two labels, lines 69–71 |
| Face step | `reciprocal_seam/electric.py` 119–136 | link fluxes and face values only |
| Booked port pulses and chart lifts | `reciprocal_seam_v4/charts.py` 46–75; the RER note `reciprocal_seam_v4/SPEC.md`, line 9 | block diagonal in colour and weak labels; 4 of 120 lifts commute with the declared charge, the other 116 rotate an upper into a lower and need a supplied charge reference; booked apparatus, not run by the release |

Paths are relative to `model/candidate_laws/` except the strict write, which is under `model/`.

**Held singles in the archive · level 1 · several observers (each home's own record) · archived history.** In the two marker windows of `markers.json` (rows 0–65,535 with 65,536 core homes, and the last 65,536 rows with 33,376 core homes; every buffer checked against its recorded SHA-256), all 47,087 and 23,864 held singles keep load 1 and their charge from the initial to the settled record, and the settled charge equals the shot charge in every case. Held charges in the first window: −3 on 9,280, 0 on 9,409 and +1 on 28,398. The windows also hold 5,449 and 2,824 strict-formed homes, with settled charges −3 and 0 in equal numbers within 3. These equalities hold by construction: the producer sets the initial load, the settled load and the held flag together (`coupled/coupled_run.cpp` lines 122–123) and writes the shot charge of every single as both its initial and its settled charge (`coupled/electric_run.cpp` lines 113–114), and only the strict branches change them (lines 142 and 139; paths relative to the RER folder `model/candidate_laws/reciprocal_seam/`). The census therefore checks the storage of the archive, not the stability of singles.

**Face quantum · level 1 · shared record · declared code.** On a chart of two triangular faces sharing a seam, with step h = 1/3, the registered face step is exactly linear on rational inputs and conserves Q = EᵀE + BᵀB − hBᵀCᵀE (unit areas) over 1, 2, 3 and 5 steps. With the field vacuum declared as the ground state of Q (the RER note `reciprocal_seam/SPEC.md`, c5), a state with one quantum stays a state with one quantum under the step. The release has no face cycles (the RER note `reciprocal_seam_v4/SPEC.md`, line 11), so no two-photon channel is read and the Landau–Yang selection rule is not tested.

**Spin · level 1 · shared record · declared code under a stated frame premise.** On all 120 lifts of `charts.lifts()` the h content transforms by det(colour block)·det(weak block) = 1 (largest deviation 1.3e−15): the trivial representation, j = 0 under premise (i) and premise (ii). The Z content carries the irreducible three-dimensional representation of the W content (norm 1.000): j = 3 under premise (i) and j = 1 under premise (ii), as tabulated by spin_isospin. spin_frame decided no frame.

**Level 2b.** Not tested; the Method lists the records the source home and the two receivers would have to share.

## Alternatives excluded

Each exclusion holds on this reader and domain: the definite declared preparations of the Method, the registered update with the supplied brickwork priority and launch exterior, the primary arrangement on paths of 21 and 25 homes, counts up to 10 for the criteria (up to 19 for the extended window), price on.

| Alternative | Reader | Reading | Status |
|---|---|---|---|
| P · resonance | R1′, R2′ (K1′ and K2′ pass); cluster reader (K1 reads 1) | mean P_int − P_int,I 0.0086–0.0087 against 0.05; no exponential window; Γ_line 1.55–2.16 rad per matched count; cluster reader 0.044–0.045 over counts 2–10 and 0.0007–0.0014 at count 10 | excluded on this reader |
| B · two bound fragments | P_2B against its template (K3 passes) | mean late P_2B 0.0008–0.0009 against the independent 0.0025–0.0029. P_2B cannot exceed P(all arrived), at most 0.021 in the late window, so the clause P_2B ≥ 0.05 could not hold on these windows; the exclusion rests on the comparison with the template over arrived copies | excluded on this reader |
| I · independent break-up | C3 (N2 passes, and fails on a planted correlated state) | total variation to T_ind 0.262–0.266; two–three split in 0.996–0.998 of arrivals against 0.743; arrangement dependence up to 0.45 | excluded on this reader |
| N · channel counting | C1, C2 | arrivals 0.010–0.021 and SM-like fraction 0.61–0.81 in the late window; total variation to counting 0.249, set by the two–three split of this preparation rather than by a count of channels | excluded on this reader |
| X · correlated prompt break-up | fate rule | every content, size, arrangement, the Y tree, the price-off variant and both split variants | the reading |

Not excluded: a resonance whose state does not overlap these definite preparations, for example a five-member eigenstate of the update period with dressed internal fluxes; other exteriors and priority orders beyond the odd-links-first variant; fragments that have not reached the receivers, since P_2B reads arrived copies only and no reader of two runs elsewhere on the path is recorded here; decays through the strict write, which needs a double and lies outside the release domain; and longer windows on larger paths.

## Proposed points

None. Resonance′ and Channels fail for W⁻, W⁺, Z and h on both criteria sizes, and K1′ and K2′ pass, so the rule's readers had the power to see a persistent carrier and a resonance width. The current v4 scores are unchanged by this note: photon 2; gluon, W⁺, W⁻, Z and Higgs 0. Scores change only through RANKING.md after an independent audit.

## Open questions

1. Does the five-member sector at fixed charge hold an eigenvector of one update period that stays localized on the content region? A search for localized eigenvectors of the period operator (for example by shift-invert Arnoldi with a localization score) over the 1.06 million colour-blind words of L3 would decide it on that path, and a positive answer would give a preparation for these readers.
2. Does a decay reading exist on the booked processes, where the strict write turns a double into an upper–lower pair? The release domain excludes doubles.
3. How do the channel fractions behave beyond count 19, where the paths used here feel their ends? The extended window shows the lepton-like channels rising slowly.
4. Which observer clock should the counts be read on? A receiver's own record clock (one tick per committed record, the RER note `reciprocal_seam/SPEC.md`, c6) would turn the count differences into a lifetime on that clock.

## Reproduce

```sh
export RER=/path/to/reverse-engineering-reality
export SOURCE=/path/to/20261213-v4-r13952-01/observations/level202-r13952
export PYTHONPATH=$RER OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2
python -B boson_decays.py                               # writes boson_decays.json
python -B boson_decays.py --output - | shasum -a 256    # a second run gives the same digest while the recorded RER files are unchanged
python -B check_boson_decays.py                         # independent recomputation, exit 0 on pass
```

The scripts check the manifest SHA-256 of the cut before they read it and read only the two marker windows, in bounded pieces. Python 3.13.7, NumPy 2.3.5, SciPy 1.16.3. The JSON records the SHA-256 of the manifest, of the 33 RER files the run imports, reads or cites and of the four Collider inputs, each by its repository-relative name, of `boson_decays.py` and of the Method section. It records as `rer_commit` the last RER commit that changed any of those files, `d7f16fcd357d67efc83cceb28fb52314f76964d0`, so later RER commits that leave them unchanged leave the JSON unchanged (Changes after the audit, item 8). Two runs started together on a shared machine, under a load average between 30 and 84, took 1,466 s each (740 s of processor time), with a maximum resident set of 1.7 GB, and wrote byte-identical JSON with SHA-256 `3cedd08b808a2ece59b79b798d63f2e879e2a1729033457197b3565458d1b4f2`. The check compared 660 items with the JSON and reported no failure (692 s, maximum resident set 1.9 GB).

## Literature

Every DOI below was checked against the Crossref record.

- Breit–Wigner resonance line and Γτ = 1: Phys. Rev. 49, 519 (1936), [doi:10.1103/PhysRev.49.519](https://doi.org/10.1103/PhysRev.49.519).
- Exponential decay of a level coupled to a continuum, the basis of control K2: Z. Phys. 63, 54 (1930), [doi:10.1007/BF01336768](https://doi.org/10.1007/BF01336768).
- Short-time deviations from exponential decay, the reason a line reader needs a window correction: Rep. Prog. Phys. 41, 587 (1978), [doi:10.1088/0034-4885/41/4/003](https://doi.org/10.1088/0034-4885/41/4/003).
- Electric quantum walks with a uniform field on a line: Phys. Rev. Lett. 111, 160601 (2013), [doi:10.1103/PhysRevLett.111.160601](https://doi.org/10.1103/PhysRevLett.111.160601).
- Wannier–Stark localization of a band in a uniform field: Phys. Rev. 117, 432 (1960), [doi:10.1103/PhysRev.117.432](https://doi.org/10.1103/PhysRev.117.432).
- Confinement of a pair joined by a string after a quench in a spin chain: Nat. Phys. 13, 246 (2017), [doi:10.1038/nphys3934](https://doi.org/10.1038/nphys3934).
- Lattice pairs bound by an interaction larger than the band width, the case alternative B would need: Nature 441, 853 (2006), [doi:10.1038/nature04918](https://doi.org/10.1038/nature04918).
- Landau–Yang selection rule for two photons: Phys. Rev. 77, 242 (1950), [doi:10.1103/PhysRev.77.242](https://doi.org/10.1103/PhysRev.77.242).
- Z line shape and partial widths: Phys. Rep. 427, 257 (2006), [doi:10.1016/j.physrep.2005.12.006](https://doi.org/10.1016/j.physrep.2005.12.006).
- W and Z branching fractions: Review of Particle Physics, Phys. Rev. D 110, 030001 (2024), [doi:10.1103/PhysRevD.110.030001](https://doi.org/10.1103/PhysRevD.110.030001).
