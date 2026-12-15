# One quantum between two stations · method fixed before the result runs

Written 15 December 2026 before any result run; hashed into `METHOD.sha256`. Smoke tests listed at the end were
run before this file and are not results.

## Question

On calculated copies of complete registered spheres (release `20261203-electric-seams-v1`, Level 1 and Level 3),
with the released exchange of law v4 and the declared field step c2 to c6 composed in one count (a supplied
composition of two declared operations), does a small station of released stocks lose one quantum of the field and a
distant station gain it: once, resonantly, never before the cone allows, with no charge moving between them?

## Construction (all formulas verified on small cases, see C0)

* Chart c2 on the enrolled component of owner 0: seams are mutually enrolled gateways, native faces are merged across
  every enrolled gateway that is no seam, `A_f = corners/6`. C seams x faces, G seams x owners.
* Field c3 to c5: modes of `M = A^-1/2 CᵀC A^-1/2`, phase per count `φ_j = 2 arcsin(√w_j/6)`, action unit κ = 18,
  vacuum = ground state of the step's conserved form. Electric split `E = E_L(word) + E_T`, `E_T = Q` in modes.
* One count (supplied composition): `U = U_B U_M = U_free · exp(−i|E_L(word)|²/108) · K`. K is the released exchange
  of every active contact after its electric factor:
  `K|L,E⟩ = e^{−ig}[a(d)|L,E⟩ + b(d)|R,E+Δδ_e⟩]`, `d = Δ(2E_e+Δ)/216`, E_e the complete reading (Coulomb plus
  transverse operator), and the transverse part of the write is the Weyl operator `D(β)`. Truncation: at most N
  quanta, with the exact normal-ordered form (lowering first, raising last), so `P K P` is exact for every N.
* Station: a path of three homes on two non-bridge seams with distinct registered priorities, one lower (−3) among
  vacancies, contacts in agreed priority order and scheduled by the v4 layer rule (period 2). Two-home station: one
  contact (period 1). Compensators: three colours (+1) per station at the owners farthest (enrolled hops) from the
  station's middle home, never within two hops of a station home; ties by lowest address.
* Levels (a supplied reference of the reader): eigenvectors of the station's period with the transverse field frozen at
  zero and the other lowers at their middle homes. Three homes: the two in-band lines form a cascade top → upper →
  lower; **u** = upper, **l** = lower, **t** = top. Two homes: u and l split by 2w per count.
* Local preparation: from the reference (every lower on its middle home, transverse vacuum) a local operation of each
  station on its own homes and seams: `Σ_p v_p |p⟩ ⊗ D(γ_p)|0⟩`, γ_p the transverse part of the local writes that
  carry the lower from the middle home to p.
* Local reader of station s (its own stocks): `|p⟩⟨p'| ⊗ D(γ_p − γ_p')`; level populations `v†ρ_loc v`, with v the
  level vector carried to the count's phase within the period; position populations are the diagonal. These operators
  act on the station's homes and the electric readings of its own seams only. Bare coherence readers
  `|p⟩⟨p'| ⊗ I` are not local and serve as the planted wrong detector.
* Quanta: number of transverse quanta of the whole calculated field (a reading of the copy, level 1, not of a home).

## Selection rules (deterministic)

* A: the path through owner 0 on its two non-bridge contacts of earliest priority, ends by address.
* B: among three-home paths with no home within one hop of A's homes, at face-ring distance r from A (least ring
  between faces of A's seams and of B's seams), the lower line nearest A's (each line computed for the station alone);
  ties by middle address, then homes. Level 1: r = 3 (largest available) as main, r = 1 as near; Level 3: r = 3 as
  main, r = 10 as far.
* C: no home within one hop of A's or B's homes, the same ring as main B if available (else the largest smaller ring),
  then the largest ring from B, then the line nearest A's.
* Detuned receiver: the two-home station on main B's contact of earliest priority, in place of B.

## Sources of every number

Archive: wiring, mutual enrolment and agreed priorities of the two spheres (manifest digests recorded in every part).
Declared: h = 1/3, κ = 18, g = π/4, the charges, c2 to c6, the v4 exchange. Supplied: the composition in one count,
the stations and compensators, the frozen-field level references, the local preparations and readers, the coherent
field of the classical control. Calculation: everything else. Proof: the cone (C3.1), the band edge (C1.1), the
withheld-step locality (C3.6), the structural charge bookkeeping (C3.8).

## Observers and levels of statements

* Level 1 (operation): band edge, line census, the cone theorem, charge bookkeeping, number of quanta.
* Level 2a (named reading): A's and B's own local level and position readings after n matched counts; a count is a
  matched count under c3 and c6, no elapsed time.
* Level 2b (comparison of records): the coincidence of B's and C's readings, and the order "A prepared before B
  reads" fixed only by the cone. No geometry is claimed.

## Named alternatives and their predictions

* H1 one quantum: A's u → l gives one quantum at the line; B absorbs resonantly; P(B and C) ≪ P_B P_C; no dependence
  before count r + 2.
* H2 classical wave: a sharp write gives a coherent pulse with P(exactly one) ≤ 1/e; P(B and C) ≥ P_B P_C.
* H3 no coupling (the parent-law situation): A stays in u, B never responds.
* H4 instantaneous coupling: B responds before count r + 2.
* H5 charge transfer: a lower leaves its station.

## Criteria (thresholds fixed here)

**C0 set-up identities.** (1) Tree with no closed face: U_E K = expm(−iH_M) to 1e-12, and the published v4 path reading
P(lower at 12, count 3) = .249880716. (2) No active contact: one count is the declared step (one-quantum phase
e^{−iφ_j}); a write shifts Q_e by Δ(P_T)_ee to 1e-12. (3) Tiny chart with closed faces: truncated normal-ordered count
against brute force expm of H_B and H_M at cutoff 36, difference ≤ 1e-8. (4) Independent code (rotated two-mode
basis, dense matrices, different quadrature) reproduces the Level 1 N = 2 main readings over 20 counts to 1e-8.

**C1 band and census.** (1) Integer identity `3·corners − 2CᵀC = NᵀN` (N the owner-by-face corner count) on Levels
1 and 3, hence w_j ≤ 9 and φ_j ≤ π/3. (2) Every two-home station: split ≥ π/2 > φ_max, so no one-quantum line in the
band (also modulo 2π while |E_e| < 89 thirds; archived station fields reported). (3) Every three-home station on two
non-bridge seams: number of in-band lines and their ranges. Registered v4 path (12, 16, 0) on Level 1: bridge test.

**C2 emission (A alone, preparations u, l, t).** `n_e = argmax_n ΔP_l(n)`, `ΔP_l = P_A(l|u) − P_A(l|l)`,
`ΔP_k` likewise for k quanta. (1) ΔP_l(n_e) ≥ 0.5 on Level 1, ≥ 0.3 on Level 3 within 400 counts. (2)
ΔP_1/ΔP_l ∈ [0.9, 1.1] and |ΔP_≥2| ≤ 0.1 ΔP_l at n_e. (3) P(1 quantum | u) at n_e > 1/e on Level 1 (Level 3
reported), against N̄e^{−N̄} ≤ .05 for every sharp write on a station seam. (4) The positive part of the excess
one-quantum spectrum at n_e has its centroid within 0.05 rad per count of the line and ≥ 50 % of its weight within
±0.05. (5) Report: from t, two quanta per two transitions.

**C3 flight and absorption (A and B).** `S_B(n) = P_B(u|A u) − P_B(u|A l)`; `Δ_B(n)` = largest difference of any
of B's local level or position readings between A u and A l. (1) Exact: n_first = k* + 1, k* the least number of
free counts after which the exact rational step links (E, A) on A's seams to (E, A) on B's seams; compare r + 2.
(2) Numerical: before n_first, max Δ_B falls ≥ 10× from N = 1 to 2 and from 2 to 3 (Level 1; Level 3 from 1 to 2);
at some n ≥ n_first Δ_B exceeds 100× the pre-cone maximum at the largest N. (3) max S_B ≥ 0.2 (Level 1), ≥ 0.02
(Level 3). (4) Bulk arrival n_half (first count with S_B ≥ max/2), n_peak, reported with n_first. (5) Resonance:
max S_Bdet ≤ 0.1 max S_B. (6) Face step withheld: exact proof in the electric representation; tiny-chart brute force
with U_M only and local readers gives Δ_B ≤ 1e-10 over 12 counts, while with the face step Δ_B > 1e-6 at some count.
(7) Exchanged roles: max S_A(swap) / max S_B ∈ [0.5, 2]. (8) No charge between stations: structural, plus per count
each station's position populations sum to the norm (1e-12) and Gauss's law holds for every word (1e-9). (9) Planted
wrong law (exchange blind to the reading, no transverse write): max S_B ≤ 0.01 of the v4 value, and Δ_B before
n_first > 1e-6 (H4 caught). (10) Planted wrong detector (bare coherences on B): Δ_B at count 1 does not fall 10× from
N = 2 to 3 (caught).

**C4 one, not two (A, B, C).** n* = argmax S_B of the A and B run (Level 1 N = 3, Level 3 N = 2), fixed before the
trio runs. `g = P_BC/(P_B P_C)` at n* with A u, joint local reader. (1) g ≤ 0.5 when P_B, P_C ≥ 0.05 (Level 1) or
≥ 0.01 (Level 3); otherwise undecided. (2) Classical-wave control (Level 1, N = 4): coherent field of mean number one
in the mode A emits, A replaced by a static lower; g at the count of largest P_B P_C ≥ 0.8. (3) g at N = 2 and 3 on
Level 1 within 0.1.

**C5 two-home station alone, prepared u.** max one-quantum excess over l ≤ 0.02; two-quantum excess reported.

**C6 truncation.** Level 1: A's and B's level readings at N = 2 and 3 within 0.02 at every count; norm loss at N = 2
≤ 0.02 over the horizon on both levels; Level 3 N = 1 against N = 2 reported.

## Horizons and runs

Level 1: 200 counts; N = 1, 2, 3 for emit and main, N = 2, 3 for det, swap, trio, pair, near; planted N = 2;
classical N = 4. Level 3: emit 400 counts at N = 1, 2; main, far, det, swap 300 counts at N = 2 (main also N = 1);
trio N = 2 to n* + 10; pair N = 2. At most two processes, `nice -n 10`, each run under about ten minutes.

## Smoke tests already seen (not results)

Tree check and tiny-chart brute force (C0.1 to C0.3) passed. On Level 1 a station prepared in u lost most of its upper
population within about 50 counts with about .93 of one quantum in the field, then partly revived (closed sphere).
Bare preparations and bare coherence readers showed a dependence of B on A at count 1 that did not shrink with N; local
preparations and readers removed it (it then shrank with N). The registered v4 test path lies on two bridges on
Level 1. Level 3 emission is slow (about 10 % in 20 counts). The exact cone gave r + 2 on the first selections.
