# Weak range: how the v4 weak exchange between two probes behaves over many counts

14 December 2026 · law `reciprocal_seam_v4` · cut `level202-r13952` · campaign `20261213-v4-r13952-01` · release `20261203-electric-seams-v1` · seed 2026120202 · shot 0 · manifest SHA-256 `da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`

**What this tests.** Level 1, the substrate: how the registered layered update exchanges two probes, an upper and a lower, across r intermediate homes over many matched counts. Every reading is a prepared follow-up on a fresh copy, predicted and not recorded. The vacancy medium is the vacuum of the specification. The upper, lower, colour and singlet-pair media are matter media, not the vacuum. *Amended after the audit (B1):* a mediator-like fall-off comes from the supplied barrier readings together with the brickwork priority. They act on the charged probe in every medium, the vacuum included, so the fall-off is not a property of a matter medium. Level 2a enters only as a description under a supplied dictionary premise. Level 2b is not tested.

**Observers and scope.** *Amended after the audit (M3):* P_A(n) is one observer: home A reading its own label on its own matched counts on one fresh copy. P_restored, P_displaced, P_launch and P_medium read the labels of all r + 1 homes on one matched count, so they compare several observers on one count. J_eff(r), the fall-off and the first-arrival count compare copies, so they involve several observers. The neutral phase is home A's own coherence, compared across copies that differ at B. No reading is a shared record. The archived path (part D) is archived history for its homes, labels, ranks and enrolment. Its release is a prepared follow-up.

## Method (written at 14:12, before any result was computed)

### Question

Observers who use W and Z read a short-range weak coupling: a contact at low energy, with a fall-off over distance set by the mediator. Over many counts, how does the v4 weak exchange between two probes at separation r behave? It might act only at contact and reach farther only by transport of a probe's own label. It might act through a restored-medium exchange that falls off with r as a mediator's coupling would. weak_currents part (e) read only count one and first arrival. This experiment reads the long-count behaviour.

### Named alternatives and their predictions

| Alternative | P_restored at long counts | P_displaced | J_eff(r), r ≥ 2 | Fall-off |
|---|---|---|---|---|
| Contact with transport | An exchange at r ≥ 2 appears only after the front arrives (count ≥ r), with the medium displaced. No restored-medium exchange persists when the intermediate placements are far detuned | Large whenever an exchange occurs | 0 when far detuned | – |
| Virtual exchange through detuned intermediate placements (lattice form of a short-range mediator, as in superexchange) | Oscillates between 0 and about 1 at frequency 2J_eff(r) | Small, of order the admixture of detuned placements | J_eff ≈ g(g/Δ)^(r−1) for Δ ≫ g in a continuous-time chain | Exponential, range λ = 1/ln(Δ/g) links |
| Supplied gapped mediator (positive control) | Oscillates at 2J_eff | Small | J_eff ∝ e^(−κ_M r), κ_M = arccosh((M − ε_end)/(2g)) | Exponential |
| Gapless mediator | Irregular revivals | Large | Splitting of the end levels set by the level spacing of a band | Power law, about 1/r |

### Exact prediction for the registered layered update

The update is a product of exponentials per count, so quasi-energies are defined modulo 2π per period. Under the brickwork priority (below) the period is two counts.

1. **Interior band.** Put one mobile label on a uniform stretch of homes at price Δ per count above the end words. On an active link between two such homes the block is e^(−i(P+g))(cos g I + i sin g S). With a two-home unit cell and Bloch phase k, the period operator has trace 2e^(−2i(Δ+g))(cos²g − sin²g cos k) and determinant e^(−4i(Δ+g)). So the quasi-energies per period are ε = 2Δ + 2g ± θ(k), with cos θ = cos²g − sin²g cos k. At g = π/4 this is cos θ = (1 − cos k)/2, so θ ∈ [0, π/2] and the band fills [2Δ, 2Δ + π] per period, half of the zone.
2. **Gap and evanescent rate.** For ε outside the band, θ ∈ (π/2, π] and cos k = 1 − 2cos θ > 1. So k = iκ_cell with cosh κ_cell = 1 − 2cos(ε − 2Δ − 2g). Per link the rate is κ(ε) = ½ arccosh(1 − 2cos(ε − 2Δ − 2g)). It is largest at the gap centre: κ_max = ½ arccosh 3 = ln(1 + √2) = 0.881374 per link. Hence J_eff(r) ∝ e^(−κ r) for probes whose end levels sit in the gap, with range λ = 1/κ ≥ 1/ln(1 + √2) = 1.1346 links.
3. **End coupling.** The link between an end word (price 0) and the first detuned placement (price Δ) has the per-count hop amplitude g|sin w|/w, with w = √(g² + Δ²/4). This falls as 2g/Δ and vanishes at w = mπ (Δ = 2√(m²π² − g²) = 6.0837 for m = 1). It is not periodic in Δ.
4. **Where Δ ≫ g can hold.** It holds for the end coupling (item 3). It cannot hold for the interior: the interior's offset 2Δ per period is defined modulo 2π, and the band fills half the zone, so the probes sit at most π/2 per period beyond a band edge. The evanescent rate is periodic in Δ with period π and bounded by ln(1 + √2) per link. The continuous-time range 1/ln(Δ/g), which falls toward 0 as Δ grows, is not reached.
5. **Where the end levels sit.** As the end coupling vanishes, the end word's quasi-energy per period tends to g (the diagonal g of one active contact per period). The end levels then lie in the gap for Δ ∈ (π/8, 5π/8) modulo π, with the gap centre at Δ = 3π/8 modulo π. For smaller Δ the end coupling is strong and the end levels are found numerically.

So the prediction for the layered update is an exponential fall-off whose rate is fixed by the pair's quasi-energy through item 2, with range at least 1.1346 links, wherever the end levels lie in the gap. Wherever they lie in the band the probes hybridize with the band and the exchange is transport.

### Preparation (fresh copies, supplied apparatus)

- **Path.** Homes 0 … r, r = 1 … 8, links k = 0 … r − 1 between homes k and k + 1, oriented from k to k + 1. A is home 0, B is home r.
- **Probes.** A upper (4), B lower (5). Reversal: A lower, B upper, with the mirror image of the link readings (E′_k = −E_{r−1−k}) and the same priority.
- **Media on homes 1 … r − 1.**
  - vacancy (0), the vacuum of the specification;
  - upper (4);
  - lower (5);
  - one colour (label 1, +e/3);
  - linked singlet strict pairs on homes (1,2), (3,4), …, prepared as the connected singlet of `charged_write` with its link: (|upper, lower, F₀ + 3⟩ − |lower, upper, F₀⟩)/√2 with F₀ = −3/2, so both components pay the same price on their own link. Odd r only (r = 3, 5, 7), because the pairs must tile the r − 1 intermediate homes.
- **Priority.** Primary: brickwork, the even links first and then the odd links. The registered rule (`dynamics._layers`) then gives two layers, one per matched count, repeated. Variant: sequential toward A, the order of weak_currents (e): links r − 1, r − 2, …, 0, giving r layers.
- **Link readings.** E_k = 3/2 + x_k, in thirds of e. At E = 3/2 a lower crossing a link toward A, which changes the reading by −3, costs nothing: ((E − 3)² − E²)/108 = 0. The detuning offsets are x_0 = +18Δ and x_{r−1} = −18Δ, with the interior links at 3/2. Then the launch word and the exchanged word have equal price, and every intermediate placement of the lower sits at +Δ per count. The lower medium uses the mirror pattern x_0 = −18Δ, x_{r−1} = +18Δ, because there the mobile label is the upper entering from A. Vacancy, colour and singlet media use the upper-medium pattern. There only the lower's placements follow the uniform barrier. The free upper's placements in the vacancy medium cannot be detuned, because an upper–vacancy swap moves no charge. The colour and singlet landscapes are reported as computed. For r = 1 the single link reads 3/2, the resonant contact. Readings off the integer grid are supplied apparatus.
- **Exterior.** Fixed by Gauss's law from the launch word and its link readings, as in weak_currents.
- **Detuning grid.** Δ = kπ/64 for k = −64 … 256, so Δ from −π to 4π. The time-series set is Δ ∈ {0, 3π/8, 7π/8, 11π/8, 19π/8}. By the prediction above, 3π/8, 11π/8 and 19π/8 are gap centres with end couplings 0.665, 0.255 and 0.128 per active count; 0 and 7π/8 put the end levels in or near the band.
- **Price-off variant.** Remove E²/108 from the generator, to isolate the electric detuning (supplied; used only as a background).

### Engine

The registered `dynamics.Sector` builds the words, their link readings, the swaps, the layers and the generator. Sector takes integer readings. For a supplied real reading E_k = F_k + δ_k (F_k integer), the script builds Sector with F_k and replaces its price array by Σ_k (f_k + δ_k)²/108 over each word's own readings f_k. That is the declared price at the supplied readings. Everything else is Sector's own code. The period operator is the product of `expm(−i Sector._generator(layer))` over the layers. Before use, the script shows:

- E1: with every δ_k = 0 the replaced price array equals Sector's own exactly;
- E2: the period-operator propagation agrees with `Sector.evolve(n)` to 1e−12 in amplitude for n = 1 … 12, on every medium, r = 1 … 5, both priorities, both probe orders and integer link patterns (all 0, all 1, all 2, and alternating ±1);
- E3: with real offsets, the period-operator propagation agrees with `Sector.evolve` (prices replaced) to 1e−12.

The check script recomputes all of this with its own words, its own swap rule typed from the RER note reciprocal_seam_v4/SPEC.md, its own layer rule and exponentials by Hermitian eigendecomposition.

### Readers

1. **P_restored(n; r) and P_displaced(n; r).** P_restored is the probability that the probes have exchanged with the medium as prepared: A holds B's original label, B holds A's, and the medium is the prepared word, or the prepared singlet state for that medium. P_displaced is the probability that A holds B's original label with the medium changed. For the vacancy and colour media also P_A(n), the probability that A holds B's original label, which is the sum of the two. Counts run at every period (stroboscopic) up to N = max(4096, ten periods of the exchange, 10π/J_eff), capped at 2²⁰ counts. Where the cap is below ten periods the note says so.
2. **J_eff(r).**
   - *Spectral.* Diagonalize the period operator (Schur form). The probe pair is the two eigenvectors with the largest weight on the launch and the exchanged target. It is resolved when each of the launch and the target has at least 0.9 of its weight in the pair. Then J_eff = |ε₁ − ε₂|/(2T) rad per count, with the difference folded into [0, π] and T the period in counts. The pair's mean quasi-energy, measured from the launch word's price, gives the predicted rate κ(ε) of item 2.
   - *Fourier.* The largest peak of the zero-padded FFT of P_restored(mT) − mean, above the first bin, gives 2J_eff in rad per count.
   - *Fits* over r = 2 … 8 (all r, and even and odd r separately): zero (J_eff = 0), exponential (ln J = a − r/λ) and power law (ln J = b − p ln r), compared by RMS residual of ln J. λ(Δ) is reported in links against 1/ln(Δ/g) and against the prediction 1/κ(ε).
3. **Neutral phase.** Home A holds the neutral superposition (|upper⟩ + |vacancy⟩)/√2. Both labels carry charge 0, so the two branches share one exterior and one set of readings. B holds an upper ("present") or the medium's own label ("absent"). No charge can pass between A and B: an upper–upper swap is the identity and an upper–vacancy swap moves no charge. The reading is A's own coherence c(n) = ⟨vacancy|ρ_A(n)|upper⟩. Report the first count at which |c_present − c_absent| exceeds 1e−12 (the neutral front), the long-count mean of |c_present − c_absent|, and, where |c_absent| stays above 0.1, the phase φ(n) = arg(c_present/c_absent) with its mean rate in rad per count against r. Media: vacancy, where every label is neutral and the price plays no role; lower, where the holes meet the barrier; colour. In the upper medium "present" and "absent" are the same preparation, a built-in blank.
4. **First-arrival count.** B's record is B's own label and B's outward reading on link r − 1. Compare two preparations of A, upper and vacancy, which carry the same charge and readings. The first-arrival count is the first n at which the total-variation distance between B's two record distributions exceeds 1e−12. It is also reported for the opposite direction, A's record against B's preparation. Prediction from the layer rule: B depends on A first at count r under brickwork and at count r² − r + 1 under the sequential order toward A. A depends on B first at count r (r odd) or r + 1 (r even) under brickwork, and at count r under the sequential order.

### Criteria, fixed now

- **W1, zero form.** Excluded on a preparation if the spectral J_eff ≥ 1e−9 rad per count at every r = 2 … 8 with the pair resolved.
- **W2, restored-medium exchange persists when far detuned.** Holds on a preparation and Δ if for every r = 2 … 8 the pair is resolved, the maximum of P_restored over the window is at least 0.9, and the window mean of P_displaced is at most 0.05. It is evaluated at the three gap centres of the time-series set, on every medium. If W2 holds, the contact-with-transport alternative is excluded on this reader for that preparation.
- **W3, form of the fall-off.** Where the pair is resolved for every r = 2 … 8, the preferred form has the lower RMS residual of ln J over r = 2 … 8.
- **W4, exact layered prediction** (upper and lower media, brickwork). Where the pair is resolved for r = 4 … 8, the fitted rate per link, from even r and from odd r, lies within 10 % of κ(ε) evaluated at the pair's mean quasi-energy at r = 8.
- **W5, bound on the range.** λ ≥ 1/ln(1 + √2) = 1.1346 links at every Δ where W3 prefers the exponential. Compare with 1/ln(Δ/g) where Δ > g.
- **F1, first arrival** equals the layer-rule prediction above on every medium, both priorities and the price-off variant.
- **N1, neutral front.** The first count at which A's coherence depends on B equals A's light-cone count from B (reader 4). A neutral phase before that count would contradict the layer rule.

### Controls

- **K1, blank.** A upper and B upper, every medium and every Δ of the time-series set: the probability that A holds a lower is exactly 0 at every count (at most 1e−15). In the upper medium the launch word keeps probability 1 within 1e−12.
- **K2, supplied ladder chain (positive control of the J_eff reader).** The ladder of weak_currents B3, extended to a chain: H = diagonal (0, M, …, M, 0) with hopping −g on neighbours, g = π/4, applied as one exponential per count, M ∈ {2.0, 3.0}. The spectral J_eff(r) over r = 2 … 8 must fit ln J = a − κr with every relative residual on J at most 10 %. The fitted κ must lie within 10 % of κ_M = arccosh((M − ε_end)/(2g)), with ε_end the pair's mean energy at r = 8, and the exponential must beat the power law. If K2 fails, the J_eff reader is not trusted. *Amended after the audit (M1):* this text names no resolution gate. Reader 2 defines J_eff after its resolution test, and the code applied that gate to K2 from 14:20, before any result. The results report K2 under both readings; the verdict as fixed is the gated one.
- **K3, simultaneous generator.** `Sector.simultaneous(1)` at r = 2 in the upper medium, with the readings of weak_currents (all 0) and with the barrier readings at Δ = 3π/8, gives a count-one exchange above 1e−6. The layered update gives exactly 0 there.
- **K4, price off.** For every medium and r the readings do not depend on Δ (difference at most 1e−12), because Δ enters only through the price. Prediction: for r ≥ 3 the pair is not resolved and the window mean of P_displaced exceeds 0.05. The exchange is transport.
- **K5, reversal.** The reversed probes with mirrored readings have the same quasi-energies as the original within 1e−12, for every r, Δ, medium and priority. The period operators are conjugate.
- **K6, engine.** E1–E3 above.

### Premises

| Premise | Class |
|---|---|
| Labels 0–5 with q = (0, 1, 1, 1, 0, −3) thirds of e; vacancy as the vacuum of the specification; S_e\|a,b,E⟩ = \|b,a,E + q(b) − q(a)⟩; H_M = ΣE²/108 + gΣ_{e∈M}(I − S_e) with g = π/4; one layer per matched count; the layer rule and its repetition | Declared by the law (the RER note reciprocal_seam_v4/SPEC.md, lines 15–34 and 42; `dynamics.py`; `electric.py` lines 15, 30–36, 57–59) |
| The connected singlet's amplitudes and link imprint | Declared code (`charged_write`, through `repair_terms`) |
| Path geometry, probe labels, media, priority orders, link readings and offsets, the balancing exterior, the singlet placement | Supplied |
| Price-off variant, ladder chain, simultaneous generator | Supplied apparatus |
| Archived path: homes, settled charges, ranks, enrolment, quiet decisions | Recorded in the archive |
| Its colour labels | Derived from the shot-0 sampler draw (declared producer rule) |
| Its absolute field (archived values as absolute, so quiet bridges read 0) | Supplied |
| Every P(n), J_eff, coherence and first-arrival count | Calculated on a fresh copy (prepared follow-up) |
| Identification of the weak labels with a doublet field and of the swap terms with its currents, for any 2a description | Supplied (dictionary premise) |

### Part D, one archived path

In the published Regions enumeration of window 0 (`regions.paths`, its own order, authenticated against `markers.json` and `regions.json`), take the first path A–B–C or A–B–C–D whose two ends hold an upper and a lower (settled charges 0 and −3) with held singles between. A is the upper end. Release it on a fresh copy with the archived labels (colours from the shot-0 sampler draw), the archived ranks as priority (lower rank first), and the archived readings taken as absolute (quiet bridges at 0). Read readers 1 and 2. Also release it with the barrier readings of the time-series set. Prediction: with the archived field the exchanged word costs r/12 per count more than the launch word, because the moved lower drags a field string. So P_restored stays small and the exchange is off resonance, not mediated. If no such path occurs in window 0, part D reports that and stops.

### Levels and scope of the readings

| Reading | Level | Scope | Provenance |
|---|---|---|---|
| P_restored, P_displaced, P_A | 1 | one observer: home A on its own matched counts | prepared follow-up |
| J_eff(r), fits, λ(Δ) | 1 | several observers: copies compared | prepared follow-up; the rate formula is declared code |
| Neutral phase | 1 | one observer per copy (A's own coherence), compared across copies | prepared follow-up |
| First-arrival count | 1 | several observers: B's record against A's preparation | prepared follow-up; its value is a finite implication of the layer rule (declared code) |
| Ladder chain, simultaneous generator | 1 | several observers | supplied apparatus |
| Archived path | 1 | several observers | archived history (selection), prepared follow-up (release) |
| A Yukawa-like coupling of range λ | 2a | description, not measured | dictionary premise |
| Range in the consensus geometry | 2b | – | not tested |

*Amended after the audit (M3):* P_restored, P_displaced, P_launch, P_medium and W2 read the labels of all r + 1 homes on one matched count. They compare several observers on one count; they are not a shared record and not Level 2b. Only P_A is home A's own record, one observer.

Link to 2a: under the dictionary premise a restored-medium exchange that falls off as e^(−r/λ) would read as a short-range coupling of range λ links. That is a description, not a measurement. Separations here are homes on a supplied path, not ranges that observers measured.

### Points rule (fixed now)

W⁺, W⁻ or Z gain a point only if a reading distinguishes a mediator from the contact exchange, on the vacancy vacuum or on an archived medium.

- **W⁺ and W⁻ (charged).** W2 and W3 must hold on the vacancy medium or on the archived path, with K1–K6 passing.
- **Z (neutral).** On the vacancy medium or the archived path, a neutral phase must precede the light-cone count, or there must be a persistent neutral phase rate with an exponential fall-off in r.

The clause that such a reading would meet is Controlled response. The matched intervention is the detuning, against the price-off background, with the ladder as positive control, the blank and the reversal. Otherwise no point. Scores change only through RANKING.md after an independent audit.

Prediction: W2 fails on the vacancy medium. Its upper's placements cannot be detuned, so the neutral label crosses by free transport and the medium is displaced. The neutral front sits at the light-cone count. No point.

### Literature, verified against Crossref on 14 December 2026

| Reference | DOI | Use |
|---|---|---|
| P. W. Anderson, "Antiferromagnetism. Theory of Superexchange Interaction", Phys. Rev. 79 (2), 350–356 (1950) | [10.1103/PhysRev.79.350](https://doi.org/10.1103/PhysRev.79.350) | Virtual exchange through detuned intermediate placements |
| S. Trotzky et al., "Time-Resolved Observation and Control of Superexchange Interactions with Ultracold Atoms in Optical Lattices", Science 319 (5861), 295–299 (2008) | [10.1126/science.1150841](https://doi.org/10.1126/science.1150841) | Superexchange read as an exchange oscillation frequency, the analogue of reader 1 |
| Y. Aharonov, L. Davidovich and N. Zagury, "Quantum random walks", Phys. Rev. A 48 (2), 1687–1690 (1993) | [10.1103/PhysRevA.48.1687](https://doi.org/10.1103/PhysRevA.48.1687) | Discrete-time walks |
| T. Kitagawa, M. S. Rudner, E. Berg and E. Demler, "Exploring topological phases with quantum walks", Phys. Rev. A 82 (3), 033429 (2010) | [10.1103/PhysRevA.82.033429](https://doi.org/10.1103/PhysRevA.82.033429) | Quasi-energy bands of a discrete-time walk modulo 2π and levels in its gaps |
| E. H. Lieb and D. W. Robinson, "The finite group velocity of quantum spin systems", Commun. Math. Phys. 28 (3), 251–257 (1972) | [10.1007/BF01645779](https://doi.org/10.1007/BF01645779) | Light cone, reader 4 |
| F. Grossmann, T. Dittrich, P. Jung and P. Hänggi, "Coherent destruction of tunneling", Phys. Rev. Lett. 67 (4), 516–519 (1991) | [10.1103/PhysRevLett.67.516](https://doi.org/10.1103/PhysRevLett.67.516) | Zeros of a driven hop amplitude, item 3 |
| G. H. Wannier, "Wave Functions and Effective Hamiltonian for Bloch Electrons in an Electric Field", Phys. Rev. 117 (2), 432–439 (1960) | [10.1103/PhysRev.117.432](https://doi.org/10.1103/PhysRev.117.432) | Stark ladder of a charge dragging a field string (part D) |

Title, authors, journal, volume, issue, pages and year were compared with the Crossref record of each DOI. The DOI of Yukawa's 1935 paper is not in Crossref, so it is not cited.

### Changes after the method, before any result (14:16)

Both changes come from writing the code. No result had been computed.

1. **A medium reader is added, and W2 uses it.** In the upper medium the only word in which A holds the lower is the exchanged word, so P_displaced is 0 by construction there. The displaced medium shows up instead as the lower sitting on an intermediate home. Define P_medium(n) = 1 − P_launch(n) − P_restored(n). This is the probability that the probes are not at the two ends with the medium as prepared, where P_launch is the probability of the launch word or state. W2 now requires both window means, of P_displaced and of P_medium, to be at most 0.05. The other W2 conditions are unchanged.
2. **The blank is made well posed.** With A and B both upper, the lower medium still holds lowers that can reach A. So "A holds a lower" is not a blank there. K1 becomes:
   - in the upper medium with A and B upper, and in the lower medium with A and B lower, the copy has one word, and the launch word keeps probability 1 within 1e−12 at every count;
   - in the vacancy and colour media with A and B upper, the inventory holds no lower, and P(A holds a lower) is exactly 0 at every count.

   These checks can fail only through a bug in the engine or the reader.

### Changes after the method, before any result (14:35)

These fix details the method left open. They come from writing the code. No result had been computed.

1. **Window for an unresolved pair.** Where the copy's own probe pair is not resolved, the upper-medium pair at the same r and Δ sets the window if that pair is resolved. Otherwise the window is the minimum of 4096 counts. W2 needs a resolved pair in any case.
2. **Scan coverage.** K5 asks for every medium and priority, so the spectral scan runs every medium under both priorities. The κ(ε) prediction of item 2, and with it W4 and the bound of W5, were derived for the brickwork priority. W5 is evaluated on brickwork. Values under the sequential order are reported without a criterion.
3. **Neutral reader windows.** The front is read at every count from 0 to r + 6. The long window is 2¹⁴ counts, read at every period. The phase rate is the least-squares slope of the unwrapped phase, read only where both |c_absent| and |c_present| stay above 0.1 over the whole long window, because the phase of a ratio needs both. The upper medium is the built-in blank: its difference must be exactly 0.
4. **Z rule, exponential fall-off.** "A persistent neutral phase rate with an exponential fall-off in r" is read as: phase rates exist and are nonzero at every r = 2 … 8 at one Δ of the time-series set, and the exponential beats the power law in RMS of ln |rate|. Part D runs readers 1 and 2 only, so the Z rule is evaluated on the vacancy medium.
5. **W rule on the archived path.** One archived path has one separation, so W3 cannot be evaluated there. The W rule as fixed needs W2 and W3 on the same preparation, so the archived path cannot meet it on its own. Its W2 conditions are reported.
6. **Opposite direction of reader 4.** B is prepared as a lower or as a vacancy. The launch readings are the same in both preparations, so only the label differs.
7. **E2 on the singlet medium.** The two components of a pair differ by 3 on their pair link. On the integer grid the pair links read 2 and −1 (5 instead of −1 in the reversed preparation). The other links carry the pattern.
8. **K4 verdict.** K4 passes or fails on Δ-independence. The unresolved pair and P_displaced > 0.05 at r ≥ 3 are predictions and are reported as such. P_medium is reported beside P_displaced, as in change 1 of 14:16.

### Changes after the results (14:58)

The first full run finished at 14:37. The changes below alter no preparation, reader, window, threshold, criterion or rule for points.

1. **Reporting.** The JSON nests the fall-off and first-arrival readings by preparation and the time-series and neutral readings by medium. The K2 rows report the launch and target weights of the probe pair. The N1 list of copies with a defined neutral phase rate is named `phase_rate_defined` (first `persistent_phase_rate`), because a defined rate is one condition of the Z rule and not the rule itself. The Z rule is unchanged (change 4 of 14:35).
2. **Publication.** The scripts read the research checkout from the environment variable RER, by default the folder `reverse-engineering-reality` beside the Collider checkout, and the observation folder from SOURCE or `--source`. The JSON names the archive inputs relative to the observation folder (`manifest.json` and `material/<file>, rows 0-65535`) and records the Python, NumPy and SciPy versions. It records the research commit `647235b1b38789eafdd6702a1c756e0f64c7e5a5` and checks that every imported research file is byte-identical to its blob at that commit. The research checkout advanced during the session, and no imported file changed. The Method's citations of research notes now read "the RER note …". No other word of the Method changed.
3. **The independent check.** The first check run reported eight disagreements with three causes, all in the check:
   - On the colour medium at r = 8 and Δ = 255π/64 the two quasi-energies of the probe pair lie 8.8 × 10⁻¹⁰ apart per period (J_eff = 2.2 × 10⁻¹⁰ rad per count), with 0.975 of the weight in the pair. The check's eigenvalue clustering at 10⁻⁹ merged them, which gave five of the eight. Its tolerance is now 10⁻¹², and a pair inside one cluster is read from the cluster's spread.
   - The check's Cayley-transform spectra reproduced K5 only to 1.1 × 10⁻¹², above the bound of 10⁻¹². The check now compares the K4 and K5 spectra by a general eigenvalue routine.
   - The check recomputed K2 without the 0.9 resolution gate of reader 2 and required K2 to pass. It now applies the gate at each r, as reader 2 defines J_eff, and compares its verdict with the JSON. *Amended after the audit (M1):* K2's own text names no gate; the experiment's code applied it from 14:20, before any result.

   No number of the experiment changed.

### Changes after the results (15:06)

The second check run, with the three fixes above, reported one disagreement: the check's K5 at 1.10 × 10⁻¹², still above the bound. The check builds each layer's exponential from a Hermitian eigendecomposition, whose rounding grows with the size of the prices, and the largest supplied readings give prices near 10³ per count. The check now subtracts one constant per count, the rounded midpoint of the copy's prices, before it exponentiates, and uses the same constant for the original and the mirrored copy. A common phase changes no probability and no difference of quasi-energies, and the pair's mean quasi-energy is measured from T times the launch price less that constant. The third check run passed, with K5 at 7.2 × 10⁻¹³. The experiment's own largest value is 7.1 × 10⁻¹³. No number of the experiment changed.

### Changes after the audit (14 December 2026)

An independent audit on 14 December 2026 rebuilt the model, reproduced every count of the JSON and confirmed the verdicts with corrections: one blocker, three major findings and nine minor ones. No reading changed and no point is proposed. Each finding and the change that answers it:

- **B1. The vacuum reading was misnamed.** At 11π/8 and 19π/8 the charged lower reaches A and stays off the interior homes, and on the J_eff reader the Fourier peak of P_restored lies within 1.004–1.126 of the upper medium's 2J_eff for r = 3 … 8. Only the neutral upper is transported, as the Method predicted. The phrases "it matches every reading there" and "no such coupling is read" are deleted. The header, the vacuum and matter-media results, the points and the 2a paragraph now state that the fall-off comes from the supplied barriers and the brickwork priority, not from the matter medium. The vacuum table gains P_A columns and a new reading, the lower on the interior homes, both labelled as added after the audit with no criterion and no point. The experiment reports the new reading (`P_lower_interior`, vacancy medium), and the check recomputes it and the mean P_A. Open question 5 asks for a reader of the charged label alone with a criterion fixed beforehand.
- **M1. K2 has two readings.** A marked amendment to K2 in the Method and the controls paragraph state both. Without the gate every control passes. With it the M = 2.0 arm fails at every r ≥ 3 at any length, because the chain's end state puts 1 − (g/M)² = 0.8458 of its weight on the end site. That arm tests the gate, not the reader. The verdict as fixed stays: the controls fail. Change 3 of 14:58 now says that the check applies the gate as reader 2 defines J_eff.
- **M2. Exclusions on the untrusted reader.** The power law, the continuous-time range and contact with transport on the matter media move to "Readings without a passing positive control", with the supporting evidence named as evidence, not as a control. The 2a paragraph carries the qualification.
- **M3. Scope of reader 1.** P_restored, P_displaced, P_launch, P_medium and W2 read all r + 1 homes on one matched count: several observers, not a shared record. Only P_A is home A's own record. The header, a marked amendment below the Method's levels table, the vacuum results and the JSON scopes of `time_series` and `K1_blank` say so.
- **Minor findings.**
  1. W3, W4 and W5 are reported with their tested denominators (122, 127 and 104) before the restriction to the gap windows.
  2. At Δ = 0 the vacuum period operator has exactly degenerate eigenvalues, so the launch weights of that row depend on the eigenvector basis. The vacuum table says so. No verdict uses them.
  3. K5's bound of 10⁻¹² sits at the rounding floor, about 7 × 10⁻¹³ at prices up to 960.7 per count. The controls table states the margin.
  4. The check's change log is completed below.
  5. "Uses no J_eff value" is corrected. The vacuum windows at 11π/8 and 19π/8 come from the upper-medium J_eff, and the verdict does not depend on the window.
  6. The vacuum exclusion names a persistent restored-medium exchange (W2).
  7. The exclusion of a neutral phase before the light cone is narrowed to the vacancy, lower and colour media.
  8. The JSON block `effective_reading` is a prepared follow-up under the supplied dictionary premise, not declared code.
  9. Open question 2 states what window 0 already shows.

**The check's changes, complete.** No change of the check altered a number of the experiment.

| Change | When | What it changed |
|---|---|---|
| The check recomputes the K3, K4 and controls verdicts instead of reading them from the JSON. A mismatch in K4's resolved flags fails. The research pin is checked against the committed file contents instead of the checkout's current commit | 14:46–14:47 | Strengthened the check |
| 1. Eigenvalue clustering at 10⁻¹² instead of 10⁻⁹ | 14:58 | Corrected a defect. The colour pair's splitting of 8.755 × 10⁻¹⁰ per period is genuine; the audit confirmed it at 40 digits |
| 2. A general eigenvalue routine for the K4 and K5 spectra | 14:58 | Changed nothing. K5 stayed at 1.10 × 10⁻¹² |
| 3. The resolution gate in K2 | 14:58 | A reading of the Method, reader 2's definition of J_eff. Not a numerical fix |
| 4. One common phase per count removed before exponentiating | 15:06 | Conditioning. K5 moved from 1.10 × 10⁻¹² to 7.2 × 10⁻¹³ |
| Recomputes `P_lower_interior` and the mean P_A, and verifies the Method hash against this note | after the audit | New checks for the readings in the vacuum table and for the Method hash rule |

**Method hash.** The Method section runs from the line "## Method (written at 14:12, before any result was computed)" up to the line "### Changes after the results (14:58)". As audited (lines 9–172) its SHA-256 was `ebcee9b705720ac073b62b33be196cb46e289ad7e5bb865514877142dc66f68f`. With the two marked amendments, M1 and M3 (lines 9–174), it is `6b12b4c7fe82063f8ce0274ee964e8b97947e698641120277f0d00e06313c1b4`. The JSON records the amended hash (`method_section_sha256`), and the check verifies it against this note. The header paragraphs above the Method carry marked amendments for B1 and M3.

**Numbers.** The experiment was rerun because its labels changed. No number changed. Compared leaf by leaf with the audited JSON, the new JSON differs only in the script hash, the Method span and its hash, the scope and provenance labels of `time_series`, `K1_blank` and `effective_reading`, the texts of `what_this_tests` and `effective_reading`, five notes, and the 40 new `P_lower_interior` readings of the vacancy medium.

## Results

Every reading is Level 1. The selection of the archived path is archived history; every other reading is a prepared follow-up on a fresh copy, predicted and not recorded. Frequencies are in rad per matched count and ranges in links. A matched count is not calibrated elapsed time.

### Controls

| Control | Reading | Verdict |
|---|---|---|
| K6 engine | E1 exact on every E2 case. E2 agrees with `Sector.evolve` to 5.7 × 10⁻¹⁶ over 352 cases, E3 to 8.7 × 10⁻¹⁵ over 88 cases | pass |
| K1 blank | One-word media lose at most 3.3 × 10⁻¹⁵ of the launch word. P(A holds a lower) is exactly 0 in the vacancy and colour media. 160 cases | pass |
| K2 ladder, M = 3.0 | The pair holds at least 0.931 of both weights at every r. Rate 1.3433 per link against κ_M = 1.3402, largest relative residual 1.3 %, RMS of ln J 0.0067 for the exponential against 0.52 for the power law | pass with and without the gate |
| K2 ladder, M = 2.0 | The pair holds 0.846–0.871 of the launch weight at r ≥ 3, below the gate of 0.9, so it is unresolved there. The fit over r = 2 … 8 gives 0.9497 per link against κ_M = 0.9347 (1.6 % apart), largest relative residual 4.7 %, RMS 0.025 against 0.349 | fail with the gate, pass without it |
| K3 simultaneous | Count-one exchange 0.0745 (readings 0) and 0.0620 (barrier at 3π/8) under `Sector.simultaneous`, exactly 0 under the layered update | pass |
| K4 price off | No reading depends on Δ (largest change 0). The predicted unresolved pair at r ≥ 3 holds on every medium. The predicted mean P_displaced above 0.05 at r ≥ 3 holds on the vacancy, lower, colour and singlet media. In the upper medium P_displaced is 0 by construction, and the mean P_medium exceeds 0.05 at every r ≥ 3 on every medium | pass |
| K5 reversal | Largest quasi-energy difference 7.1 × 10⁻¹³, on the singlet medium under the sequential order at r = 7, the copy with the longest period (7 counts) and prices up to 960.7 per count at Δ = 4π. The check finds 7.2 × 10⁻¹³ there with its own numerics. *Amended after the audit (minor 3):* the bound of 10⁻¹² sits at the double-precision rounding floor of this copy, about 7 × 10⁻¹³, so the margin is a factor of 1.4 | pass |

*Amended after the audit (M1).* K2 has two readings. Its own text names no resolution gate. Read that way, both arms pass and every control passes. Reader 2 defines J_eff after its resolution test, and the code applied that gate to K2 from 14:20, before any result. Read that way, the M = 2.0 arm fails at every r ≥ 3 and the controls fail. The verdict as fixed is the gated one: the controls fail, through K2 at M = 2.0 alone, and by the rule of K2 the J_eff reader is not trusted. W1, W3, W4 and W5 rest on it, and so does the resolved-pair condition inside W2.

The M = 2.0 arm cannot pass the gate at any length. The chain's end state is ψ_n = (g/M)ⁿ with energy −g²/M, so the launch site's weight in the pair tends to 1 − (g/M)² = 0.8458 at M = 2.0 and 0.9315 at M = 3.0. The gate needs M ≥ g/√0.1 = 2.48. The rate tends to ln(M/g), which is κ_M = 0.9347 per link at M = 2.0. The M = 2.0 arm therefore tests the gate, not the accuracy of the reader. The conditions of reader 1 on P_restored, P_displaced and P_medium use no J_eff value. On the vacuum the window length does, and the verdict does not depend on it (below).

### Vacancy medium, the vacuum of the specification

Brickwork priority, r = 2 … 8. *Amended after the audit (M3):* P_A is home A's own record, one observer. The other columns read all r + 1 homes on one matched count: several observers compared on one count. *Amended after the audit (B1):* the last three columns were added after the audit. P_A was declared in reader 1; the lower on the interior homes is a new reading. No criterion on either was fixed before the results, and neither carries a point.

| Δ | Launch weight in the pair | Largest P_restored | Mean P_displaced | Mean P_medium | W2 | Largest P_A | Mean P_A | Mean P(lower on homes 1 … r − 1) |
|---|---|---|---|---|---|---|---|---|
| 0 | 0.17–0.67 | 0.36–0.89 | 0.10–0.18 | 0.54–0.91 | not evaluated | 0.505–0.901 | 0.14–0.36 | 0.27–0.71 |
| 3π/8 | 0.20–0.45 | 0.49–0.97 | 0.20–0.33 | 0.60–0.88 | fails at every r | 0.749–0.982 | 0.35–0.40 | 0.20–0.29 |
| 7π/8 | 0.13–0.48 | 0.23–0.90 | 0.16–0.20 | 0.61–0.93 | not evaluated | 0.606–0.964 | 0.19–0.39 | 0.22–0.62 |
| 11π/8 | 0.23–0.49 | 0.73–0.96 | 0.24–0.40 | 0.52–0.85 | fails at every r | 0.864–0.986 | 0.46–0.48 | 0.037–0.085 |
| 19π/8 | 0.23–0.50 | 0.76–0.99 | 0.25–0.41 | 0.51–0.84 | fails at every r | 0.934–0.995 | 0.49–0.50 | 0.011–0.019 |

*Amended after the audit (minor 2):* at Δ = 0 the period operator of the vacuum copies has exactly degenerate eigenvalues, so the launch weights in that row depend on the eigenvector basis the routine returns. The audit's own basis gives other values. No verdict uses them.

The spectral scan resolves the pair at every r = 2 … 8 at none of the 321 detunings, under either priority, so W1, W3, W4 and W5 have no detuning to read on the vacuum. The exchange displaces the medium: the mean P_medium is at least 0.50 on every copy, against the bound of 0.05. The Method predicted this failure of W2. An upper–vacancy swap moves no charge and changes no reading, so the upper's placements in the vacuum carry no detuning and the upper crosses by free transport. *Amended after the audit (minor 5):* the conditions that fail use no J_eff value, but the window does. At 11π/8 and 19π/8 it is the window of the upper-medium pair at the same r and Δ (change 1 of 14:35). The verdict does not depend on it: over a fixed window of 4096 counts the mean P_medium agrees with the windowed means within 7 × 10⁻⁴ (largest difference 6.8 × 10⁻⁴, at 11π/8 and r = 6).

*Added after the audit (B1).* At the two headline detunings the charged lower crosses with a small admixture of its detuned placements, and only the neutral upper is transported. The lower reaches A: the largest P_A is 0.864–0.995 and the mean P_A 0.46–0.50. It stays off the interior homes: its mean occupation there is 0.037–0.085 at 11π/8 and 0.011–0.019 at 19π/8, and its largest occupation is 0.15 and 0.04. At Δ = 0, where the end levels lie in the band, the same reading is 0.27–0.71 and rises with r toward the uniform share (r − 1)/(r + 1). Every word other than the launch and restored words has the upper or the lower on an interior home, so the upper sits on the interior homes at least 0.48 of the time on average at both detunings: the neutral upper carries the displaced medium. On the J_eff reader, for r = 3 … 8, the Fourier peak of P_restored lies within 1.004–1.066 of the upper medium's 2J_eff at the same r and Δ at 11π/8 and within 1.006–1.126 at 19π/8, with a Fourier resolution of 9–14 % of the reading. At r = 2 the largest peak, 0.79–0.81 rad per count, is the upper's free motion. The barrier readings that detune the lower's placements are supplied, and they act on the charged probe in every medium. At 3π/8 and 7π/8 the lower occupies the interior homes 0.20–0.62 of the time on average, so this reading is limited to the two headline detunings.

### Upper and lower media (matter media)

*Amended after the audit (B1, M2).* The fall-off below comes from the supplied barrier readings together with the brickwork priority. The barriers act on the charged probe in every medium, the vacuum included (P_A above). In the upper and lower media the probe that matches the medium cannot displace it, so the medium stays as prepared. Every J_eff value below rests on the reader that K2 leaves untrusted as fixed.

The two media are mirror images. Their spectra agree to 10⁻¹⁶. For even r the mirror exchanges the two layers of the brickwork period, a shift of one count, so the time-series means differ there by at most 3.5 × 10⁻⁴. For odd r they agree.

**Spectral scan, brickwork.** The pair is resolved at every r = 2 … 8 at 122 of the 321 detunings. At 94 of them the predicted rate κ(ε) at the r = 8 pair is positive, so the end levels sit in the gap: Δ = 73π/64 … 102π/64, 136π/64 … 167π/64 and 200π/64 … 231π/64, around the gap centres 11π/8, 19π/8 and 27π/8. At the other 28 the pair lies in the band (κ(ε) = 0). There the power law is preferred at 18, and the exponential fits at the other 10 give J_eff growing with r or ranges of 16–31 links.

*Amended after the audit (minor 1):* as fixed, W3 covers all 122 resolved detunings: the exponential is preferred at 104 and the power law at 18. W4 was tested at the 127 detunings where the pair is resolved for r = 4 … 8 and holds at 92, all in the gap windows. W5 was tested at the 104 detunings where W3 prefers the exponential and holds at 94. It misses at the four marginal gap detunings below and at six band detunings where J_eff grows with r. The table restricts these counts to the 94 gap detunings.

| Criterion on the 94 gap detunings | Reading |
|---|---|
| W1 | Zero form excluded at all 94 |
| W3 | Exponential preferred at all 94. RMS of ln J at most 0.050 for the exponential and at least 0.060 for the power law |
| W4 | Fitted rate within 10 % of κ(ε) at 92. The misses are the window edges 167π/64 and 231π/64 |
| W5 | Range 1.133–3.71 links. λ ≥ 1.1346 links at 90. At 86π/64, 87π/64, 151π/64 and 215π/64 λ lies below the bound by 0.14 %, 0.033 %, 0.017 % and 0.003 %. There the fits over r = 4 … 8 stay below κ_max = 0.881374 per link (0.88134 on even r and 0.88129 on odd r at 86π/64); the fit over r = 2 … 8 carries the end-coupling correction at r = 2 and 3 |

| Gap centre | End coupling per active count | Fitted rate per link | κ(ε) at r = 8 | Range | 1/ln(Δ/g) |
|---|---|---|---|---|---|
| 11π/8 | 0.255 | 0.8776 | 0.8767 | 1.140 links | 0.587 links |
| 19π/8 | 0.128 | 0.8807 | 0.8805 | 1.135 links | 0.444 links |
| 27π/8 | 0.117 | 0.8808 | 0.8807 | 1.135 links | 0.384 links |

J_eff at 11π/8 for r = 1 … 8 is 0.785, 1.71 × 10⁻², 7.06 × 10⁻³, 2.94 × 10⁻³, 1.22 × 10⁻³, 5.08 × 10⁻⁴, 2.12 × 10⁻⁴ and 8.80 × 10⁻⁵ rad per count, with at least 0.979 of the weight in the pair. At 19π/8 it falls from 4.14 × 10⁻³ at r = 2 to 2.10 × 10⁻⁵ at r = 8, with at least 0.995 in the pair. The rate approaches κ_max as the end coupling weakens and never exceeds it on the r ≥ 4 fits. The interior band repeats with period π in Δ, so larger detunings do not shorten the range (items 2 and 4).

**Time series, brickwork, r = 2 … 8.**

| Δ | Weight in the pair | Largest P_restored | Mean P_medium | W2 |
|---|---|---|---|---|
| 3π/8 | 0.849–0.885 | 0.896–0.999 | 0.19–0.27 | fails at every r |
| 11π/8 | 0.979–0.983 | at least 0.993 | 0.034–0.041 | holds at every r |
| 19π/8 | 0.995–0.996 | at least 0.998 | 0.008–0.010 | holds at every r |

In the upper medium P_displaced is 0 by construction (change 1 of 14:16). In the lower medium the mean P_displaced equals the mean P_medium. Wherever W2 holds, the Fourier peak of P_restored agrees with 2J_eff within 0.6 %. At 19π/8 and r = 8 the cap of 2²⁰ counts holds fewer than ten exchange periods. At 3π/8 the end coupling is strong (0.665 per active count) and the end levels mix with the band.

**Sequential priority.** The pair is resolved at every r at 61 detunings, the exponential is preferred at 36 of them, and the smallest fitted range is 0.588 links. No criterion applies there (change 2 of 14:35).

### Colour and singlet media

Colour: the pair is resolved at every r = 2 … 8 at 16 detunings (217π/64 … 219π/64 and 244π/64 … 256π/64). The exponential is preferred at 7 of them, with ranges of 0.50–0.94 links, so W5 fails at all 7. The bound of item 2 assumes the uniform barrier of one mobile label. The colour landscape does not have it, because a lower crossing a colour changes a reading by 4, not 3. W2 fails at every gap centre: the pair holds at most 0.846 of the launch weight and the mean P_medium is at least 0.269.

Singlet pairs (r = 3, 5, 7): the pair is resolved at no detuning. W2 fails at every gap centre. The pair holds at most 0.83 of either weight, the mean P_medium is at least 0.34 and the largest P_restored is at most 0.69.

### First arrival (F1)

F1 holds on all 30 preparations: five media, both priorities, Δ = 0, Δ = 3π/8 and the price-off variant, at every r. B's record first depends on A's preparation at count r under brickwork and at count r² − r + 1 under the sequential order. A's record first depends on B's preparation at count r for odd r and r + 1 for even r under brickwork, and at count r under the sequential order. These counts are a finite implication of the layer rule, declared code. The reader shows that the engine reproduces them.

### Neutral phase (N1) and the Z rule

- On the vacancy, lower and colour media the neutral front equals the light-cone count at every detuning and r. No copy shows a neutral phase before it.
- Vacancy medium: every label is neutral, so no swap changes a reading, and the readings agree at every Δ to 3 × 10⁻¹¹. After the front, A's coherence depends on B. The long-window mean of |c_present − c_absent| is 0.17–0.28 for r = 2 … 8. At every r one of |c_present| and |c_absent| falls below 0.1 within the long window, so no phase rate is defined.
- Lower and colour media: a phase rate is defined only at r = 7 and 8 at one or two detunings, of magnitude at most 5 × 10⁻⁵ rad per count. No fall-off over r = 2 … 8 can be fitted.
- Upper medium, the built-in blank: the difference is exactly 0 at every count.

### Archived path (part D)

The selected path is index 3 of the 20,628 paths of window 0 in the published enumeration, whose trace digest matches `regions.json`. It runs through rows 22, 23, 21 and 54 (offsets 1358954518, 1358954519, 1358954517 and 1358954550). The first home is a strict member read as upper (settled charge 0, strict partner row 201). Held singles follow, read as colour (label 3), colour (label 1) and lower (settled charge −3), so r = 3. The link ranks 34, 38 and 32 give the priority [2, 0, 1] and a period of two counts. The archived medium is colour, a matter medium.

| Release | Exchanged minus launch price per count | Weight in the pair | Largest P_restored | Mean P_medium | W2 conditions |
|---|---|---|---|---|---|
| Archived field | 0.25 | 0.15 launch, 0.24 target | 0.247 | 0.87 | not met |
| Barrier at Δ = 0, 3π/8, 7π/8, 11π/8 and 19π/8 | 0 | 0.25–0.42 | 0.58–0.70 | 0.68–0.84 | not met |

With the archived field the exchanged word costs 0.25 = r/12 per count more than the launch word, as predicted, and the exchange stays off resonance. With the barrier readings the medium is displaced.

### Criteria

| Criterion | Verdict |
|---|---|
| W1 | Zero form excluded on the upper and lower media at 121 of 122 resolved detunings, including all 94 of the gap windows. No resolved detuning on the vacancy medium. J_eff reader |
| W2 | Holds on the upper and lower media at 11π/8 and 19π/8; its resolved-pair condition rests on the J_eff reader. Fails there at 3π/8, and at every gap centre on the vacancy, colour and singlet media, on reader 1 alone |
| W3 | Exponential at 104 of 122 resolved detunings of the upper and lower media, including all 94 gap detunings. Not evaluable on the vacancy medium. J_eff reader |
| W4 | Within 10 % at 92 of 127 tested, all in the gap windows. J_eff reader |
| W5 | Holds at 94 of 104 tested and at 90 of the 94 gap detunings. The four gap misses lie below the bound by at most 0.14 %. J_eff reader |
| F1 | Holds on all 30 preparations |
| N1 | Holds on the vacancy, lower and colour media. The upper medium is the blank and reads 0 by construction |
| Controls | Fail as fixed, through K2 at M = 2.0 with the resolution gate. Without the gate every control passes |

### Excluded on these readers, with their domains

*Amended after the audit (M2, minor findings 5–7).* Only readings that do not rest on the J_eff reader are listed here.

- **A persistent restored-medium exchange (W2) on the vacuum.** Excluded on reader 1 on the vacancy medium at Δ = 3π/8, 11π/8 and 19π/8, r = 2 … 8, brickwork, with the supplied barrier readings. A restored-medium exchange does occur: the largest P_restored reaches 0.49–0.99. What fails is its persistence with the medium as prepared. The mean P_displaced is 0.20–0.41 and the mean P_medium at least 0.50, against 0.05. The verdict does not depend on the window.
- **A persistent restored-medium exchange (the W2 conditions) on the archived path.** Excluded on reader 1 for the archived field and the five barrier releases. The mean P_medium is at least 0.68.
- **A neutral phase before the light cone.** Excluded on reader 3 on the vacancy, lower and colour media, at the five detunings and r = 1 … 8, brickwork. The upper medium is the blank and reads zero by construction.

W2 fails on the vacuum, so W2 as fixed does not exclude contact with transport there. The charged lower's own crossing on the vacuum (P_A and the lower on the interior homes, in the vacuum table) reads as the virtual-exchange row predicts, and its frequency comparison rests on the J_eff reader. No criterion on it was fixed before the results. A mediator on the vacuum is not excluded on any reader, detuning, path or priority outside these domains.

### Readings without a passing positive control

*Added after the audit (M2).* These rest on the J_eff reader, which the rule of K2 leaves untrusted while the controls fail as fixed. They are readings conditional on that reader, not exclusions.

- **Contact with transport on the upper and lower media**, at 11π/8 and 19π/8, r = 2 … 8, brickwork. W2 holds, and its resolved-pair condition rests on the J_eff reader. Its conditions on P_restored, P_displaced and P_medium hold without it.
- **A gapless, power-law fall-off** on the upper and lower media. The exponential is preferred at 104 of 122 resolved detunings, including all 94 gap detunings.
- **The continuous-time range 1/ln(Δ/g).** At the gap centres 11π/8, 19π/8 and 27π/8 the ranges of about 1.14 links exceed 1/ln(Δ/g) = 0.59, 0.44 and 0.38 links.

Supporting evidence, not a control: the M = 3.0 arm of K2 passes with pair weights of at least 0.931; the gap-centre pairs hold at least 0.979 of the weight; the Fourier peak of P_restored agrees with 2J_eff within 0.6 %; and the audit's independent recomputation agrees with every J_eff count.

### Proposed points

None. The clause would be Controlled response. The operation is an imposed preparation freely continued under the registered layered update. For W⁺ and W⁻ the points rule needs W2 and W3 on the vacuum or on the archived path, with K1–K6 passing. On the vacuum W2 fails and W3 has no resolved detuning, the archived path meets no W2 condition, and K2 fails as fixed. *Amended after the audit (B1):* the charged lower's crossing on the vacuum carries no point. No criterion on P_A was fixed before the results, and its detuning is supplied apparatus. For Z the vacancy medium shows no neutral phase before the light cone and no defined phase rate. The mediator-like fall-off on the upper and lower media comes from the supplied barriers and the brickwork priority, not from the matter medium; x₀ = 18Δ is about 78 thirds of e at 11π/8 and 134 at 19π/8. The v4 scores stay at photon 2 and gluon, W⁺, W⁻, Z and Higgs 0.

### Levels 2a and 2b

Level 2a is a description under the dictionary premise, not a measurement. *Amended after the audit (B1, M2):* under that premise the exchange at the gap centres would read as a short-range coupling of range about 1.14 links. The range comes from the supplied barrier readings and the brickwork priority, and it is read on the J_eff reader, which has no passing positive control as fixed. Under brickwork the update's period of two counts keeps the range at or above 1/ln(1 + √2) = 1.1346 links at every detuning that puts the end levels in the gap, up to the end-coupling correction of the fits over r = 2 … 8. On the vacuum the charged probe crosses at a matching frequency (P_A and the Fourier comparison above), while the neutral partner moves freely and displaces the medium. Level 2b is not tested. Separations are homes on a supplied path, not ranges in the observers' consensus geometry.

### Open questions

1. A J_eff reader whose resolution does not hang on a fixed gate of 0.9, or a positive control that can pass it. The ladder's end-site weight 1 − (g/M)² passes 0.9 only for M ≥ 2.48, so the M = 2.0 arm cannot.
2. Whether any archived field supplies barriers of the size used here, or any detuning of the upper's placements in the vacuum. Under the declared charges an upper–vacancy swap changes no reading. *Amended after the audit (minor 9):* window 0 answers part of this. Its archived link readings take only −3, 0 and 3, and −128 marks an abstaining link (load code 3), as `markers.py` reads it. `electric.i8` stores int8, so a reading of 135.8 thirds of e (19π/8) cannot be stored there, and 3/2 is off the integer grid.
3. The neutral reader on archived paths. Part D ran readers 1 and 2 only.
4. A closed-form rate for the sequential priority. Ranges down to 0.588 links were read there without a criterion.
5. *Added after the audit (B1).* A reader of the charged label alone on the vacuum, with a criterion fixed beforehand, so that the charged crossing can be scored apart from the neutral partner's transport.

## Reproduce

From the Collider checkout root:

```
export RER=/path/to/reverse-engineering-reality
export SOURCE=/path/to/level202-r13952
D=science/reciprocal_seam_v4/families/weak_range
PYTHONPATH=$RER OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 python3 -B $D/weak_range.py --out $D/weak_range.json
PYTHONPATH=$RER OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 python3 -B $D/check_weak_range.py --json $D/weak_range.json
```

SOURCE is the observation folder `level202-r13952` of campaign `20261213-v4-r13952-01`. The script checks the manifest SHA-256 before it reads the archive, then reads rows 0–65535 of seven material files. The research checkout must hold commit `647235b1b38789eafdd6702a1c756e0f64c7e5a5`, and every imported research file must match its blob there. The JSON records the SHA-256 of every input file and imported module.

After the audit two runs wrote byte-identical JSON with Python 3.13.7, NumPy 2.3.5 and SciPy 1.16.3. They took 422 s and 367 s on a machine shared with other jobs, with at most 0.96 GB resident. The check took 265 s with at most 0.82 GB resident and passed. Before the audit, on a less loaded machine, the runs took 208 s and 178 s.

| File | SHA-256 |
|---|---|
| `weak_range.py` | `4cb255b9488ef711f5ad3c957a1682bfba20858cd642cfd683749bb69deaaaf1` |
| `check_weak_range.py` | `11269f2dd44c153ad541e7df67b609960b9a2883768d060976c302253e4d1b8f` |
| `weak_range.json` | `1db95dba70e2450bb2cb3498648ea464f1702a8890fc2944d968f09846ba86e7` |
