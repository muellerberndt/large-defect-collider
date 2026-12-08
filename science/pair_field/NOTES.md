# Strict pairs in the quantized field

Folder `science/pair_field/`. Results in `results.json` (schema `ldc.pair-field.v1`). Verifier `verify.py`.
Every reading of sections 4 and 5 is stored in `results.json`. The replay counts of 5.9 follow by the rule stated
there from stored hit probabilities, and for C_AB and the conditional shift from the arrays that `run.py --arrays`
writes. The verifier reruns the validation and recomputes every table.

**How to read the numbers.** A reading belongs to a named observer: the reading owner of a strict pair (end 0 of
the pair), who applies the echo reader to its own pair after its own records, or two reading owners who compare
their hits at equal record counts. A reading p is the frequency of hits over N replays of the registered
preparation under the declared schedule. The tables give the closed-form probability that this frequency
approaches. A level-wide table is a census of the replay, and no single observer holds it. Chart counts, mode
spectra, Coulomb and radiative shares, fit constants and exponents are diagnostics of the computation. n counts
steps of the field and v the reading owner's own committed records. The declared schedule (section 3) sets n = v
for every owner, so a common n is an equal record count of the owners by construction: a constant of the
construction and no clock reading.

## 1. Method

**Source.** Native replay of the registered seed 2026120113 at Levels 1, 3 and 4: settlement, enrolled gateways
and strict births (`export_pairs.mjs`). The strict column is read from the shipped kernel
`docs/LSS/engine/lss.wasm`. Its SHA-256 is computed at run time, stored, and checked by the verifier. No archived
detector acquisition enters. The quantized field, its vacuum, the action unit and the readers are a declared
construction on that replay.

**Chart** (`chart.py`). Owners are vertices. Enrolled gateways are seams. Native faces merged across abstained
gateways are the faces, with area A_f = corners/6. The chart holds the enrolled component of owner 0: 80 of 80,
1,278 of 1,280 and 5,113 of 5,120 owners. Exact checks: reciprocal wiring, V − E + F = 2, ΣA equal to half the
number of owners, CᵀG = 0, twelve native pentagons, connected faces. The chart is a diagnostic of the computation. No observer holds it.

**Field** (`model.py`). The field step is the area-weighted step of the sphere field, equal to the registered step
on elementary hexagons (11 of 27, 276 of 395 and 1,238 of 1,678 faces at Levels 1, 3 and 4), with h = 1/3. It
is a linear symplectic map of the face variables, so within one charge sector the unitary that implements it at
action unit κ is unique up to a phase. A stated premise fixes the relative phase of two charge sectors: the
electric factor is the seam-local quadratic form of the complete seam reading (equivalently: no conditional phase
before the cone connects two pairs). The phase rate of a pair on a bridge seam is a convention. The vacuum of the
step is the ground state of the quadratic form that the step conserves.

**Pair.** A strict birth writes the singlet of two code words on a seam of the field. Word w0 leaves the link.
Word w1 moves the electric reading of its seam by one charge unit, 3 thirds. On the field this is a Weyl
displacement controlled by the pair. With the seam-local electric factor the pair is an independent boson model:
its words commute with the coupling, and every reading has a closed form. Each pair is held without a booked
exchange between its birth and its reading.

**Readers.** The phase reader undoes the dressing of the birth and asks the pair for the singlet. The field is
left unread. After n steps of the field it hits with p(n) = ½(1 + V cos Θ). The quadrature reader turns its
reference by a quarter turn and hits with p_q(n) = ½(1 + V sin Θ). The word reader asks a pair for its word.

**Schedule.** One synchronous schedule is declared. The settlement with every strict birth is complete before the
first field step. The field takes one step per journal round, and every owner commits one record per field step
(n = v). A joint reading of two owners is taken at equal record counts. The parked and per-origin triggers of 5.4
are alternatives to n = v for one pair.

**Order of work.** `validate.py` runs first. `run.py` writes no table when a validation fails. The first nonzero
term of every cross phase is decided in exact arithmetic (2.9). `verify.py` reruns the validation, recomputes every
table, checks 2,597 identities of the stored numbers (among them three first steps of Level 3, decided again by a
literal Fraction step in both directions) and runs six negative controls.

## 2. Conventions and derivations

### 2.1 Variables and step

Seam reading E_s in thirds of the charge unit, stored at the smaller owner toward the larger. Face reading b_f,
flux Φ_f = A_f b_f. C (seams × faces): +1 for the face of the stored dart, −1 for the face of the reverse dart,
zero row for a bridge. G (seams × owners): +1 at the smaller owner, −1 at the larger.

    b' = b − (h/A) CᵀE ,   E' = E + h C b'

A face with c_f corners has the weight h/A_f = 2/c_f. On an elementary hexagon A_f = 1, and the step is the
registered step there. Gauss split: E = E_G + C q with CᵀE_G = 0. GᵀE is conserved because GᵀC = 0, so E_G is
fixed by the charges and the step moves q alone:  Φ' = Φ − h CᵀC q ,  q' = q + h A⁻¹Φ'.

### 2.2 Bracket, symplectic form, unitary

    [q_f, Φ_g] = iκ δ_fg ,   σ((q,Φ),(q',Φ')) = q·Φ' − q'·Φ
    U = exp(−i(h/2κ) ΦᵀA⁻¹Φ) · exp(−i(h/2κ) EᵀE)        (the electric factor acts on the state first)

From [E_s, Φ_g] = iκ C_sg: [EᵀE, Φ_g] = 2iκ (CᵀE)_g, so the electric factor maps Φ to Φ − h CᵀE.
From [ΦᵀA⁻¹Φ, q_f] = −2iκ (A⁻¹Φ)_f: the magnetic factor maps q to q + h A⁻¹Φ. In the Heisenberg picture
U*ΦU = Φ − h CᵀE and U*qU = q + h A⁻¹(Φ − h CᵀE). That is the area-weighted step. Within one charge sector the
step fixes U up to a phase. The electric factor exp(−i(h/2κ) EᵀE) is the seam-local quadratic form of the
complete seam reading E = E_G + C q: the declared premise that fixes the relative phase of two charge sectors
(2.5). The brute force confirms U: the mean field of the moved branch follows the plain float step to 2.5e-13.

### 2.3 Modes and the role of the time-symmetric momentum

x = A^(1/2) q, π = A^(−1/2) Φ, M = A^(−1/2) CᵀC A^(−1/2) = Σ_j w_j u_j u_jᵀ. One uniform mode has w = 0. It is
unobservable and the total flux is zero. Per mode: π' = π − h w x, x' = x + h π'. The trace of the step is
2 − h²w = 2 cos φ:

    φ_j = 2 arcsin(h √w_j / 2)          (stable for h² w_max < 4; on the charts h² w_max ≤ 0.972)

The step conserves, exactly,

    H_eff = ½π² + ½ w x² − (h/2) w xπ = ½( π̄² + Ω² x² ),   π̄ = π − (h/2) w x ,   Ω² = w (1 − h² w/4)

Proof: x' = x + hπ' gives ½w x'² − (h/2) w π'x' = ½ w x'x, so H_eff' = ½π'(π' + h w x) + ½ w x² = ½π'π + ½ w x² = H_eff.
The pair (Ωx, π̄) turns rigidly by φ per step. π̄ = (π + π')/2 is the time-symmetric momentum: the mean of the
momenta before and after the electric kick. The stored π is the staggered one.

Vacuum of the step: the ground state of H_eff on the modes with w > 0. ⟨x²⟩ = κ/2Ω, ⟨π̄²⟩ = κΩ/2, no
correlation of x and π̄. In the stored variables ⟨π²⟩ = κw/2Ω and ½⟨{x,π}⟩ = κ h w/4Ω. Checks on the registered
charts: the covariance is invariant under the step to 1.5e-14 and pure to 3.5e-15.

### 2.4 Which variable the birth displaces

Read from the kernel's strict column in both orientations: four terms of amplitude ±½, relative sign −1 between
the two words (the singlet), w0 leaves the link, w1 changes the link by +3 thirds read outward from the owner of
the double. In the stored orientation the kick is d = +3 e_s when the smaller owner holds the double and
d = −3 e_s otherwise.

The birth changes one seam reading and leaves every face reading: it shifts E at fixed b. Split d = d_G + d_C,
d_G in ker Cᵀ (Coulomb part, a gradient: d_G = Gφ with GᵀGφ = Gᵀd), d_C = C δq in range C (radiative part).
‖d_G‖² + ‖d_C‖² = 9. ‖d_G‖²/9 is the effective resistance between the two owners in the network of enrolled
gateways with unit conductors. A bridge seam has d_C = 0.

The field part of w1 is the Weyl operator W(d) = exp(−i δq·Φ/κ): a shift of q by δq at fixed Φ. The Coulomb part
enters the electric factor of the moved branch as a number. In mode j the shift of x is ξ_j = c_j/w_j with
c_j = u_jᵀ A^(−1/2) Cᵀ d. A shift of x at fixed π also shifts π̄ by −(h/2) w ξ. The displaced vacuum is a
coherent state of H_eff with

    α_j = ξ_j (Ω_j − i h w_j/2) / √(2κΩ_j) ,     κ |α_j|² = g_j = c_j² / (2 w_j Ω_j)

Without the shift of π̄ the weight would read c_j² Ω_j/(2 w_j²). That form fails the brute force by 0.0076 to
0.036 (negative control).

### 2.5 Phase reader

After n steps the state is (|w0⟩ U₀ⁿ|Ω⟩ − |w1⟩ U₁ⁿ W|Ω⟩)/√2. The moved branch carries the Coulomb field
E_bg + d_G. Under the seam-local electric factor the cross term of a Coulomb field with C q vanishes, so
U₁ = exp(−iθ_G) U₀ with θ_G = (h/2κ)(‖E_bg + d_G‖² − ‖E_bg‖²). Here the premise of 2.2 enters: the uniqueness of
U per charge sector leaves this relative phase free, and an electric factor that implements the same step with
another dependence on E_G (for example one that keeps the radiative part alone) gives another θ_G (zero in that
example). A pair on a bridge seam connects to no other pair, so the cone form of the premise leaves its phase rate
free. The tables take the seam-local value (h/2κ)·9 as the convention. The reader applies W* on w1 and projects
the pair on (|w0⟩ − e^(−iχ_r)|w1⟩)/√2. With the vacuum phase of U₀ⁿ divided out,

    K(n) = ⟨WΩ| U₀ⁿ |WΩ⟩ = Π_j exp(−|α_j|² (1 − e^(−inφ_j))) = V e^(−iΦ_r)
    Γ(n) = (1/κ) Σ_j g_j (1 − cos nφ_j) ,  V = e^(−Γ) ,  Φ_r(n) = (1/κ) Σ_j g_j sin nφ_j
    p_χ(n) = ½(1 + V cos(Θ − χ_r)) ,  Θ(n) = n θ_G + Φ_r(n)

χ_r = 0 is the phase reader, χ_r = π/2 the quadrature reader. Every table uses E_bg = 0, so θ_G = (h/2κ)‖d_G‖².
The Coulomb phase rate θ_G κ/h = ‖d_G‖²/2 is the Coulomb energy of the moved link. |Φ_r(n)| ≤ Σ_j g_j/κ at every n.
The brute force of section 4 confirms V, Φ_r, Θ and θ_G in this convention.

### 2.6 Local form of the phase (exact)

    Θ(n) = (h/2κ) Σ_{m<n} ⟨d, E_m⟩ ,     E_m = classical field stepped from E_0 = d, b_0 = 0

Proof per mode: the orbit from x_0 = ξ, π_0 = 0 is x_m = ξ [cos mφ − (h w/2Ω) sin mφ], and with
1 − e^(−iφ) = i h (Ω − i h w/2) the sum is Σ_{m<n} x_m = ξ sin(nφ)/(hΩ). Then (h/2) c Σ x_m = g sin nφ.
Consequences, all checked by the verifier:

- Θ(1) = (h/2κ)·9 for every pair: the first step turns the phase by the whole link.
- Φ_r(1) κ = (h/2) ‖d_C‖².
- The phase advances by (h/2κ)·3·E_m(s) at step m, with E_m(s) the reading of the pair's own seam along the
  kick: the reader integrates that reading. It starts at 3 and its mean over the first D steps is
  ‖d_G‖²/3 + 2Φ_r(D)κ/(3hD).

### 2.7 Weyl Gram form

With z = (δq, 0) and Sⁿz the classical image after n steps,

    K(n) = exp[ (i/2κ) σ(z, Sⁿz) − (1/4κ) Q(Sⁿz − z) ]
    σ(z, Sⁿz) = δq·Φ_n = h n ‖d_G‖² − h Σ_{m<n} ⟨d, E_m⟩ = −2κ Φ_r(n)
    Q(η) = 2 [ η_Φᵀ X η_Φ − 2 η_Φᵀ Z η_q + η_qᵀ P η_q ]

X = ⟨q qᵀ⟩, Z = ½⟨{q, Φᵀ}⟩, P = ⟨Φ Φᵀ⟩ are the vacuum covariances at κ = 1. Q is twice the vacuum variance of
the generator of the displacement η. The Gram form holds with this sign of σ and this Q (validation 2).

### 2.8 Two pairs and many pairs

Link displacements commute. Word pattern (a, b) carries the displacement a d_A + b d_B. The local form of 2.6,
applied to that displacement, gives the phase of the pattern:

    a Θ_A + b Θ_B + a b χ ,     χ(n) = (h/κ) Σ_{m<n} ⟨d_A, E_m^B⟩      (symmetric in A and B for equal birth steps)
    χ(n) = n θ_AB + 2 Φ_AB(n) ,  θ_AB = (h/κ) ⟨d_G^A, d_G^B⟩ ,  Φ_AB = (1/κ) Σ_j g_j^AB sin nφ_j
    g_j^AB = c_j^A c_j^B / (2 w_j Ω_j) ,  Γ_AB(n) = (1/κ) Σ_j g_j^AB (1 − cos nφ_j)

Two patterns that differ by (Δa, Δb) overlap with exp(−(Δa² Γ_A + Δb² Γ_B + 2 Δa Δb Γ_AB)). Readings:

    p_A(hit) = ½ + ¼ V_A [cos Θ_A + cos(Θ_A + χ)]
    p_AB(hit, hit) = ¼ + ⅛ V_A [cos Θ_A + cos(Θ_A + χ)] + ⅛ V_B [cos Θ_B + cos(Θ_B + χ)]
                     + ⅛ V_A V_B [ e^(−2Γ_AB) cos(Θ_A + Θ_B + χ) + e^(2Γ_AB) cos(Θ_A − Θ_B) ]
    C_AB = p_AB(hit, hit) − p_A(hit) p_B(hit)
    p(A hit, B found in word b) = ¼ [1 + V_A cos(Θ_A + b χ)]   (phase reader on A, word reader on B)

A pair on a bridge seam couples to no other pair. Its kick has no radiative part (c^A = 0), and the current of
another pair's kick crosses no bridge, so θ_AB = Φ_AB = Γ_AB = 0 and C_AB = 0 with every pair. Section 5.7 reads
the bridge pairs as the control of the two-pair readers.

Births at different field steps s_A and s_B make the conditional phase one-sided: A reads
χ_AB(s_A + n − s_B) − χ_AB(s_A − s_B) after n steps of its own, with χ(j ≤ 0) = 0. The declared births (section 3)
have s_A = s_B.

One pair beside k − 1 pairs that are born on the same vacuum and left unread: the mean over their word
patterns of cos(Θ_A + Σ_B b_B χ_AB) gives

    p_A = ½ (1 + V_A F_A cos(Θ_A + δ_A)) ,   F_A = Π_B cos(χ_AB/2) ,   δ_A = Σ_B χ_AB/2

A reader that also holds the words of the other pairs reads the phase of its pattern at the full V_A.

### 2.9 Light sky, Coulomb sky, Coulomb law, exact cone

Light sky: face directions from the three lowest modes of M. Light radius R/c = √2/φ̄₁ steps (ℓ = 1 triplet).
c² = w̄₁ ΣA/(8π) in hexagon areas per unit of h squared. Distance of two pairs: angle γ between the pair centres,
chord 2R sin(γ/2) in units of the square root of the hexagon area, light travel in steps γ R/c. Coulomb sky:
owner directions from the three lowest modes of the Coulomb operator GᵀG.

Coulomb law of a closed surface: the Green function of GᵀG between owners, with zero mean, is
G(γ) = −(g/4π) ln(1 − cos γ) + c₀ with c₀ = (g/4π)(ln 2 − 1) (the neutralizing term). The coupling of two pairs
is the dipole form J_AB = ⟨d_G^A, d_G^B⟩ = 9 [G(D,D') − G(D,V') − G(V,D') + G(V,V')] (D the owner of the double,
V its partner). It falls as the inverse square of the distance. Planar duality of the network of owners and
the network of faces gives the expectation g = c² for an isotropic homogeneous sheet (both √3 on the regular
honeycomb). The ratio g/c² is a diagnostic of the computation (5.7).

Exact cone: one step couples a seam to the seams around its two faces. A kick on seam A changes the reading of
a seam at face-ring distance r after r + 1 steps at the earliest. The cross phase holds terms m < n, so it is
exactly zero for n < r + 2. Inside that cone a reading is a sum of rationals, and some of these sums cancel
exactly. The first nonzero term is decided in integers (`model.ScaledStep`, `model.first_cross_terms`): with L
the least common multiple of the corner counts the readings are E_m = e_m/(3L)^m and b_m = β_m/(3^(m−1) L^m), and

    β_{m+1} = 3L β_m − (2L/c_f) (Cᵀ e_m)_f ,     e_{m+1} = 3L e_m + C β_{m+1}

hold in integers. The float step leaves rounding residues where the exact reading is zero (up to 2.3e-18 in χκ at
the step before the first term, 5.8), while true first terms reach down to 6e-28 of the largest term. No float
threshold separates the two.

## 3. Forced by the law, declared, measured

**Forced by the law.** The strict column writes the singlet of two code words: w0 leaves the link, w1 moves it
by 3 thirds outward from the owner of the double. A strict birth writes its link on a seam of the field: one code
word moves the electric reading of its seam by one charge unit and the other leaves it. The field step is a linear
symplectic map of the face variables, so within one charge sector the unitary that implements it at action unit κ
is unique up to a phase. The kick sits on one seam. Every reading that it changes elsewhere arrives through the
step, inside the exact cone of the step.

**Declared construction.**

- The field step is the area-weighted step of the sphere field, equal to the registered step on elementary
  hexagons.
- The electric factor is the seam-local quadratic form of the complete seam reading (equivalently: no conditional
  phase before the cone connects two pairs). This fixes the relative phase of the two charge sectors that a pair
  superposes. The phase rate of a pair on a bridge seam is a convention.
- The action unit κ = 18, a constant of the declaration. The rule that names it (the multiple of 9 nearest to the
  geometric centre of the readable window of the principal pair of Level 4) gives 9 on the principal pair of
  Level 1 (5.3).
- The vacuum of the step as the state of the field before the births, with zero seam readings before the births
  (E_bg = 0).
- One synchronous schedule: the settlement with every strict birth is complete before the first field step, the
  field takes one step per journal round, and every owner commits one record per field step (n = v). A joint
  reading of two owners is taken at equal record counts. The parked and per-origin triggers are alternatives to
  n = v.
- Every strict birth of a level acts on the same vacuum before the first step (pairs of pairs, and one pair beside
  all other pairs).
- Each pair is held without a booked exchange between its birth and its reading.
- The echo of the dressed birth as the phase reader, its quarter-turn companion as the quadrature reader, and the
  word reader.
- A reading p is the frequency of hits over N replays of the registered preparation under the declared schedule.

**Measured on the construction.** Every number of section 5.

**Boundary.** The strict pairs are static two-state sources whose coupling commutes with their words: the field dephases each pair and mediates a retarded conditional phase between two pairs, while the word populations stay fixed between birth and reading and nothing scatters. The model is exactly solvable.

## 4. Validation (all passed before any table)

Tolerance 1e-8. Largest deviations over 13 step counts (n = 0 to 12):

| check | construction | largest deviation |
|---|---|---|
| 1. brute force, one pair, phase and quadrature reader | hand-made chart of three faces (areas 1/2, 4/3, 7/6), two local oscillators that are no normal modes, 30 Fock levels each, U, dressed birth and projector as matrices; κ = 18, 9, 2 | 3.4e-14, 6.9e-15, 2.1e-14 |
| one pair on a Coulomb background (E_bg ≠ 0) | same | 4.1e-14 |
| two pairs, joint table of two phase readers; A in quadrature | same | 2.7e-13 |
| two pairs, phase reader beside word reader | same | 2.2e-14 |
| one pair beside two unread pairs | same | 2.6e-13 |
| marginal of A with and without B before the cone | same | 1.8e-15 (after the cone 0.023 to 0.135) |
| vacuum is an eigenvector of U | same | 6.4e-10 (Fock truncation) |
| electric factor against the dense matrix of EᵀE | same, κ = 18 | 1.0e-14 |
| bridge seam: V = 1, Θ = n(h/2κ)·9 | hand-made chart with a bridge, 40 levels, κ = 9 | 9.9e-15 |
| brute force mode by mode, detuned Fock basis up to 140 levels | Level 1 (3 pairs), Level 3 (2 pairs); κ = 18, 9, 2h/π | 7.3e-15, 8.8e-14 |
| 2. Gaussian route: log abs K and arg K from the plain step and the vacuum covariance | every strict pair of Levels 1 and 3, n ≤ D | 4.1e-15, 1.8e-13 |
| local form of the phase (2.6) | same | 1.8e-13 |
| 3. classical limit: mean E and b of the moved branch against the plain float step | brute force above | 2.2e-13, 2.5e-13 |
| 4. κ = 1e9: 1 − V and Θ | first pair of Levels 1 and 3 | 8.9e-10, 5.4e-8 |
| bridge pairs of Level 3 (4 pairs): Γκ, Φ_rκ, ‖d_G‖² − 9 | mode sums | 0, 0, 0 |
| cross phase: symmetry, mode form against the plain step | 54 and 99 seams of Levels 1 and 3, 24 steps | 8.9e-15, 1.2e-13 |
| cross phase before the exact cone | 2,862 and 9,702 ordered seam pairs | exactly 0 while the Coulomb term reaches 0.60 and 0.54 |
| closed form of C_AB against the sum over patterns | 2,000 random draws | 5.6e-16 |

Controls inside the validation (each must exceed 1e-5): closed form without the π̄ shift 0.0076 to 0.036 (mode
route 0.0020 to 0.048); two-pair closed form without cross terms 0.042 to 0.193; background ignored 0.076 to
0.47; the other two pairs ignored 0.059 to 0.42.

The strong value κ = 2h/π needs more than 30 Fock levels per local oscillator. It is covered by the mode route.
The product space uses κ = 2 as its third value.

## 5. Numbers

κ-free quantities carry a factor κ: Γκ, Φ_rκ, χκ, Γ_ABκ. Divide by κ for a reading. The action unit κ = 18 is a
declared constant (5.3). Every table in radians or in hit probability is read at the declared action unit κ = 18
unless it names another κ, and the κ-free quantity stands beside it.

### 5.1 Charts (diagnostic of the computation)

| Level | owners in chart | seams | faces | elementary hexagons | bridges | largest face (sixths) | h²w_max | R/c (steps) | c² | ℓ = 1 spread |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 80 of 80 | 105 | 27 | 11 | 4 | 29 | 0.9342 | 3.4654 | 2.3744 | 0.473 |
| 3 | 1,278 of 1,280 | 1,671 | 395 | 276 | 76 | 71 | 0.9620 | 12.7018 | 2.8401 | 0.124 |
| 4 | 5,113 of 5,120 | 6,789 | 1,678 | 1,238 | 263 | 78 | 0.9720 | 25.9084 | 2.7311 | 0.0526 |

Settlement (strict, quiet, abstained): 3, 102, 15; 61, 1,610, 249; 218, 6,571, 891. Mean Coulomb share over
all seams: 0.752381, 0.764213, 0.752983, equal to (V − 1)/E (Foster) to 1e-11.

### 5.2 Census of strict pairs (reading owner: end 0)

κ-free quantities:

| quantity | Level 1 (3 pairs, principal pair first) | Level 3 (61 pairs, 4 on bridges) | Level 4 (218 pairs, 8 on bridges) |
|---|---|---|---|
| D, records of the reading owner | 11 | 43 to 49, median 46 | 86 to 97, median 89 |
| ‖d_G‖² (of 9) | 7.5082, 6.6460, 6.5113 | min 5.973, q25 6.478, median 6.858, mean 7.021, q75 7.385, max 9, sd 0.768 | min 5.992, q25 6.187, median 6.768, mean 6.766, q75 7.017, max 9, sd 0.643 |
| Coulomb share, mean | 0.7654 | 0.7801 (off bridges 0.7646) | 0.7518 (off bridges 0.7423) |
| ‖d_C‖² off bridges | 1.492 to 2.489 | 0.968 to 3.027, mean 2.118 | 0.973 to 3.008, mean 2.319 |
| phase rate θ_G κ/h = ‖d_G‖²/2 | 3.256 to 3.754 | 2.986 to 4.5, median 3.429 | 2.996 to 4.5, median 3.384 |
| Γκ at n = D | 0.512, 0.669, 0.974 | median 0.566, max 0.805 | median 0.638, max 0.888 |
| largest Γκ(n), n ≤ D | 0.678, 1.043, 1.068 | median 0.870, max 1.193 | median 0.967, max 1.191 |
| mean of Γκ over all step counts, Σ_j g_j | 0.435, 0.662, 0.662 | median 0.559, max 0.760 | median 0.651, max 0.804 |
| Φ_rκ at n = D | −0.080, −0.228, −0.168 | −0.206 to 0.177, median −0.007 | −0.177 to 0.154, median 0.000 |
| Θκ at n = D | 11.77 to 13.68 | 43.61 to 72.00 | 86.84 to 139.50 |
| rms of Φ_rκ over n > D/2, median | 0.142 | 0.062 | 0.043 |

Median over pairs off bridges of Γκ(n) at n = 1, 2, 3: 0.162, 0.527, 0.840 (Level 4); 0.150, 0.497, 0.828
(Level 3). For 199 of the 210 pairs off bridges of Level 4, 51 of 57 of Level 3 and all 3 of Level 1 the largest
Γκ(n) falls on n = 3 to 5: the visibility drops to exp(−Γκ_max/κ) within three to five steps and then stays near
exp(−Σ_j g_j/κ) (late mean of Γκ over Σ_j g_j: 0.995 to 1.025 at Level 4). Level 1 shares are exact rationals,
for example 11467953593866604950/13746576182081212281 for the principal pair; float and rational agree to 5.6e-16.
Levels 3 and 4 use floats (two routes agree to 4e-14).

Per action unit (range over the pairs of the level), at the declared action unit κ = 18 and at κ = 9 and 2h/π.
The κ-free quantities are the rows above: θ_G = (h/κ)·‖d_G‖²/2, V = exp(−Γκ/κ), Θ = Θκ/κ.

| Level | κ | θ_G per step (rad) | least V(n), n ≤ D | V(D) | Θ(D) (rad) | step at which V falls to 1/e |
|---|---|---|---|---|---|---|
| 4 | 18 | 0.0555 to 0.0833, median 0.0627 | ≥ 0.9360, median 0.9477 | ≥ 0.9519 | 4.82 to 7.75 | never (Γκ ≤ 1.19 < κ) |
| 4 | 9 | 0.111 to 0.167, median 0.1253 | ≥ 0.8761, median 0.8982 | ≥ 0.9061 | 9.65 to 15.5 | never |
| 4 | 2h/π | 4.71 to 7.07 | median 0.0105 | median 0.050 | 409 to 657 | 1 to 3, median 2 (210 pairs off bridges) |
| 3 | 18 | 0.0553 to 0.0833, median 0.0635 | ≥ 0.9359 | ≥ 0.9563 | 2.42 to 4.00 | never |
| 3 | 9 | 0.111 to 0.167 | ≥ 0.8759 | ≥ 0.9145 | 4.85 to 8.00 | never |
| 3 | 2h/π | 4.69 to 7.07 | median 0.0166 | median 0.070 | 206 to 339 | 1 to 3, median 2 (57 pairs) |
| 1 | 18 | 0.0603 to 0.0695 | ≥ 0.9424 | ≥ 0.9473 | 0.654 to 0.760 | never |
| 1 | 9 | 0.121 to 0.139 | ≥ 0.8882 | ≥ 0.8974 | 1.308 to 1.521 | never |
| 1 | 2h/π | 5.11 to 5.90 | ≥ 0.0065 | ≥ 0.0101 | 55.5 to 64.5 | 2 (all 3) |

A pair on a bridge keeps V = 1 and Θ = n(h/2κ)·9 at every κ.

### 5.3 Declared action unit

κ = 18 is a constant of the declaration (`run.KAPPA_DECLARED`), coupling 9/κ = 1/2. Two readability conditions
on the principal pair of Level 4 (D = 95) bound a window: V(n) ≥ 0.8 at every step gives κ ≥ Γκ_max/ln 1.25 =
4.1516 (2.5515 with the last step only), and Θ(D) ≥ 1 rad gives κ ≤ Θκ(D) = 108.0005. The rule that names the
constant is the multiple of 9 nearest to the geometric centre of that window (21.175 at Level 4). On the principal
pairs of the other levels the same rule gives 9 at Level 1 (window 3.0390 to 13.6849, centre 6.449) and 18 at
Level 3 (window 4.0032 to 54.0889, centre 14.715) (`levels.<L>.kappa_rule`). The upper end is Θκ(D) and grows with
D, so the rule depends on the level. Both conditions are conditions of readability. They fix no physical value of
κ. κ = 9 (coupling 1) lies in the window too. The strong value κ = 2h/π = 0.21220659 has coupling 42.41.

Reading beside all pairs: beside the 217 other strict pairs of Level 4, born on the same vacuum and unread, the
principal pair keeps V·abs(F) ≥ 0.8 at every one of its 95 records for κ = 18 (least value 0.8031, at the last
record) and falls to 0.3987 for κ = 9. 18 is the least multiple of 9 that keeps the floor there, by a margin of
0.003. This is a reading under the declared births (2.8, 7.3).

### 5.4 Clock law and triggers of the principal pairs

Principal pair: the first strict birth by owner address, reading owner = end 0. Readings at the declared action
unit κ = 18:

| Level | owners | slot | service rank | kick | D | ‖d_G‖² | ‖d_C‖² | θ_G per step | modular rate θ_G/ln 3 | least V | V(D) | Θ(D) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | (1, 3) | 1 | 36 | +3 | 11 | 7.50816646834 | 1.49183353166 | 0.0695201 | 0.0632799 | 0.963027 | 0.971949 | 0.760274 |
| 3 | (0, 256) | 0 | 35 | −3 | 48 | 6.73901499909 | 2.26098500091 | 0.0623983 | 0.0567974 | 0.951585 | 0.972511 | 3.004940 |
| 4 | (0, 256) | 2 | 22 | −3 | 95 | 6.81964405983 | 2.18035594017 | 0.0631449 | 0.0574769 | 0.949836 | 0.968865 | 6.000029 |

κ-free beside it (Levels 1, 3, 4): largest Γκ(n) over n ≤ D 0.678125, 0.893282, 0.926395 (at n = 5, 3, 4);
Γκ(D) 0.512133, 0.501730, 0.569340; Σ_j g_j 0.434776, 0.503087, 0.538515; Θκ(D) 13.684934, 54.088918,
108.000530.

κ = 9: least V 0.927421, 0.905513, 0.902188; Θ(D) 1.520548, 6.009880, 12.000059. κ = 2h/π: least V 0.0409,
0.0149, 0.0127; θ_G = 5.90, 5.29, 5.36 rad per step, so the phase is aliased and the pair is no readable clock;
at n = 1 the first-step phase 9π/4 gives p = p_q (0.7327, 0.6511, 0.6687).

Trigger table at the declared action unit κ = 18 (κ-free: Θκ = 18·Θ, Γκ = −18·ln V). record: n = v. parked:
n = 0, with p = 1 and p_q = ½ at every version. origin: n = the number of origins that the reading owner holds at
version v, minus 1. Columns V, Θ (rad), p, p_q, u = Θ/ln 3.

| Level | v | record n | V | Θ | p | p_q | u | origin n | V | Θ | p | p_q | u |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 4 | 1 | 1 | 0.991314 | 0.083333 | 0.993937 | 0.541257 | 0.075853 | 3 | 0.954167 | 0.207366 | 0.966863 | 0.598224 | 0.188753 |
| 4 | 2 | 2 | 0.971519 | 0.153704 | 0.980033 | 0.574369 | 0.139907 | 7 | 0.983858 | 0.437317 | 0.945634 | 0.708337 | 0.398064 |
| 4 | 3 | 3 | 0.954167 | 0.207366 | 0.966863 | 0.598224 | 0.188753 | 12 | 0.967391 | 0.747088 | 0.854873 | 0.828673 | 0.680029 |
| 4 | 95 | 95 | 0.968865 | 6.000029 | 0.965142 | 0.364656 | 5.461462 | 5,112 | 0.972154 | 322.795254 | 0.157459 | 0.844872 | 293.820902 |
| 3 | 1 | 1 | 0.990032 | 0.083333 | 0.993298 | 0.541204 | 0.075853 | 3 | 0.951585 | 0.199486 | 0.966357 | 0.594285 | 0.181580 |
| 3 | 2 | 2 | 0.968242 | 0.150926 | 0.978618 | 0.572789 | 0.137379 | 7 | 0.991375 | 0.439692 | 0.948539 | 0.710995 | 0.400225 |
| 3 | 3 | 3 | 0.951585 | 0.199486 | 0.966357 | 0.594285 | 0.181580 | 13 | 0.989790 | 0.804781 | 0.843095 | 0.856660 | 0.732543 |
| 3 | 48 | 48 | 0.972511 | 3.004940 | 0.018278 | 0.566242 | 2.735214 | 1,277 | 0.971252 | 79.679619 | 0.297118 | 0.058784 | 72.527515 |
| 1 | 1 | 1 | 0.995080 | 0.083333 | 0.995814 | 0.541414 | 0.075853 | 3 | 0.970502 | 0.227690 | 0.972727 | 0.609535 | 0.207252 |
| 1 | 2 | 2 | 0.983110 | 0.160121 | 0.985267 | 0.578373 | 0.145749 | 7 | 0.973344 | 0.481411 | 0.931358 | 0.725344 | 0.438199 |
| 1 | 3 | 3 | 0.970502 | 0.227690 | 0.972727 | 0.609535 | 0.207252 | 12 | 0.974633 | 0.826955 | 0.829972 | 0.858603 | 0.752727 |
| 1 | 11 | 11 | 0.971949 | 0.760274 | 0.852160 | 0.834895 | 0.692031 | 79 | 0.976169 | 5.488342 | 0.841853 | 0.151628 | 4.995704 |

The κ = 9 and κ = 2h/π tables are in `results.json`. Replays that separate the triggers: 5.9.

**Linearity of the phase in the record count.** Under the declared schedule the phase at the owner's version v is
Θ(v) = vθ_G + Φ_r(v), with |Φ_r| ≤ Σ_j g_j/κ. θ_G follows from the wiring alone: ‖d_G‖² = 9 R_eff, a resistance
solve without any field step. The stepped field gives Θκ(D) = 13.6849, 54.0889, 108.0005 against the Coulomb
advance Dh‖d_G‖²/2 = 13.7650, 53.9121, 107.9777 (Levels 1, 3, 4). The remainders Φ_rκ(D) = −0.0800, +0.1768,
+0.0228 are 0.6 %, 0.3 % and 0.02 % of the advance. At κ = 18 the bound Σ_j g_j/κ is 0.0242, 0.0279 and 0.0299
rad, and the largest abs Φ_r(n) over n ≤ D is 0.0211, 0.0261 and 0.0274 rad (`phase_remainder_bound`,
`phase_remainder_abs_max`).

A line through the phases of the versions v ≤ D/2, read at v = D, misses Θ(D) by a functional of Φ_r. The fit
residuals are values of the deterministic Φ_r and no sampling error. At the declared action unit κ = 18 (κ-free
phases: 18 times the listed phases):

| Level | trigger | slope of the line (rad per tick) | Coulomb θ_G | line at D | Θ(D) | difference | p of the line | p(D) | difference |
|---|---|---|---|---|---|---|---|---|---|
| 4 | record | 0.063020 | 0.063145 | 5.9909 | 6.0000 | −0.0092 | 0.964591 | 0.965142 | −0.00055 |
| 4 | origin | 0.0631441 | 0.0631449 | 322.7933 | 322.7953 | −0.0020 | 0.158825 | 0.157459 | +0.00137 |
| 3 | record | 0.062111 | 0.062398 | 2.9867 | 3.0049 | −0.0183 | 0.019523 | 0.018278 | +0.00125 |
| 3 | origin | 0.0623940 | 0.0623983 | 79.6787 | 79.6796 | −0.0009 | 0.296600 | 0.297118 | −0.00052 |
| 1 | record | 0.065848 | 0.069520 | 0.7484 | 0.7603 | −0.0119 | 0.853770 | 0.852160 | +0.00161 |
| 1 | origin | 0.069163 | 0.069520 | 5.4711 | 5.4883 | −0.0173 | 0.837411 | 0.841853 | −0.00444 |

Every miss lies within the bound Σ_j g_j/κ of its pair. The parked pair keeps p = 1 on the line and at D. At κ = 9
the line misses Θ(D) of the Level 4 record trigger by −0.0183 rad and p by −0.0035; at κ = 2h/π by −0.776 rad,
where the phase turns by more than π per step.

**Modular parameter.** Definition: u = Θ/ln 3 (column u). On the reference diag(3/4, 1/4) of the code the modular
flow is Ad e^(iu·ln 3·P), and a relative phase Θ of the two words is that flow at the parameter u. The Coulomb part
advances u by θ_G/ln 3 per record. The reference enters no reading.

### 5.5 Gram readout

K(n) = conj[(2p − 1) + i(2p_q − 1)]·e^(i n θ_G) from the two readings of the pair. With nθ_G from the wiring, the
two readers of one pair determine the overlap K(n) = V·exp(−iΦ_r) of the displaced vacuum with its image after n
steps. The three routes (mode sums, the two readings, Weyl Gram form from the plain step and the vacuum covariance)
agree to 1.5e-13. At the declared action unit κ = 18 (κ-free: −κ ln abs K = Γκ(n) and −κ arg K = Φ_rκ(n), the
series of `principal`):

| Level | n | 1 | 2 | 3 | D/2 | D |
|---|---|---|---|---|---|---|
| 4 | abs K | 0.991314 | 0.971519 | 0.954167 | 0.971778 (n = 47) | 0.968865 (n = 95) |
| 4 | arg K | −0.020188 | −0.027414 | −0.017932 | −0.000054 | −0.001268 |
| 3 | abs K | 0.990032 | 0.968242 | 0.951585 | 0.960734 (n = 24) | 0.972511 (n = 48) |
| 3 | arg K | −0.020935 | −0.026129 | −0.012291 | +0.008471 | −0.009822 |
| 1 | abs K | 0.995080 | 0.983110 | 0.970502 | 0.963027 (n = 5) | 0.971949 (n = 11) |
| 1 | arg K | −0.013813 | −0.021081 | −0.019130 | −0.000760 | +0.004447 |

### 5.6 One pair beside all other strict pairs of its level

All births act on the same vacuum. The other pairs stay unread. F = Π_B cos(χ_AB/2), δ = Σ_B χ_AB/2. At the
declared action unit κ = 18:

| Level | pair | n | V alone | F | δ (rad) | p alone | p beside all |
|---|---|---|---|---|---|---|---|
| 4 | principal | 1 | 0.991314 | 1 | 0 | 0.993937 | 0.993937 |
| 4 | principal | 47 | 0.971778 | 0.955912 | 0.264843 | 0.021425 | 0.037459 |
| 4 | principal | 95 | 0.968865 | 0.828876 | 0.558079 | 0.965142 | 0.886455 |
| 3 | principal | 24 | 0.960734 | 0.984351 | 0.289165 | 0.539206 | 0.402607 |
| 3 | principal | 48 | 0.972511 | 0.946657 | 0.524500 | 0.018278 | 0.073873 |
| 1 | principal | 11 | 0.971949 | 0.998202 | 0.083645 | 0.852160 | 0.822369 |

κ-free beside it: the summed cross phase Σ_B χ_ABκ of the principal pair (`cross_phase_kappa_sum`), 18 times
2δ. Census at each pair's own last record, κ = 18: F from 0.459 to 1 (median 0.980) and δ from −1.353 to +1.368 rad
at Level 4; F from 0.841 to 1 (median 0.993) and δ from −0.331 to +0.524 at Level 3. V·abs(F) stays at or above
0.8 at every step for 190 of 218 pairs at Level 4 (least 0.446), for all 61 at Level 3 and all 3 at Level 1.
At κ = 9: 143 of 218, 54 of 61, 3 of 3. 209 pairs lie inside the cone of the Level 4 principal pair at its
last record. The other 8 sit on bridges.

Rate: the summed cross phase grows at (h/κ) Σ_B ⟨d_G^A, d_G^B⟩ per step once the fields have arrived. Measured
over n from D/2 to D against that Coulomb rate: 1.055 for the Level 4 principal pair; median 1.002 over the 150
pairs of Level 4 with abs(Σ_B J_AB) ≥ 0.1 (quartiles 0.919 and 1.075, range 0.23 to 1.65). This is θ_G of 2.5
with E_bg equal to the mean Coulomb field of the other pairs' words.

Line through the phases beside all pairs (record trigger, Level 4, κ = 18): slope 0.068735 rad per record, line at
D 6.5334, Θ(D) 6.5581, difference −0.0247 rad. The line misses p: 0.9579 against p(D) 0.8865, because F keeps
falling (0.956 at D/2, 0.829 at D).

### 5.7 Two pairs: coupling against distance

Coulomb coupling J_AB = θ_AB κ/h, κ-free. Level 3: all 1,830 pairs of pairs. Level 4: all 23,653 for the laws,
the 200 closest by light-sky angle row by row. g, c₀, g/c² and the exponents are diagnostics of the computation.
Uncertainties: the jackknife over ten groups of owners describes the scatter over owner groups (g, c₀); standard
error of the fit (exponent). The choice of sky moves g/c² by 0.044 and 0.010 at Levels 3 and 4, more than the
jackknife.

| quantity | Level 3 | Level 4 | regular screen L3 | regular screen L4 |
|---|---|---|---|---|
| g of the monopole law, light sky | 2.719 ± 0.032 | 2.6925 ± 0.0098 | 1.7316 ± 0.0005 | 1.7312 ± 0.0003 |
| g of the monopole law, Coulomb sky | 2.8435 ± 0.0175 | 2.7194 ± 0.0075 | 1.7308 ± 0.0001 | 1.7311 ± 0.0003 |
| g/c², light sky | 0.957 ± 0.011 | 0.9859 ± 0.0036 | 1.0042 ± 0.0003 | 1.0013 ± 0.0002 |
| g/c², Coulomb sky | 1.0012 ± 0.0062 | 0.9957 ± 0.0027 | 1.0038 ± 0.0001 | 1.0012 ± 0.0002 |
| c₀ fitted, light sky | −0.06915 ± 0.00057 | −0.06646 ± 0.00027 | −0.042498 ± 0.000125 | −0.042358 ± 0.000061 |
| c₀ = (g/4π)(ln 2 − 1), light sky | −0.06639 | −0.06575 | −0.042282 | −0.042272 |
| c₀ fitted, Coulomb sky | −0.07318 ± 0.00033 | −0.06789 ± 0.00020 | −0.042491 ± 0.000119 | −0.042357 ± 0.000061 |
| c₀ = (g/4π)(ln 2 − 1), Coulomb sky | −0.06944 | −0.06640 | −0.042265 | −0.042270 |
| rms residual of the law, light sky / Coulomb sky | 0.081 / 0.035 | 0.045 / 0.016 | 0.0012 / 0.0011 | 0.0010 / 0.0010 |
| exponent of abs J against chord | −1.889 ± 0.057 | −1.946 ± 0.014 | −1.78 ± 0.10 | −1.928 ± 0.015 |
| dipole form from owner directions: correlation with J beyond the first fifth of distances | 0.856 to 0.985 (Coulomb sky) | 0.976 to 0.997 (Coulomb sky) | 0.9996 to 0.9997 (light sky) | 0.9998 to 0.9999 (light sky) |

rms J in tenths of the distance range, Level 4 (median chord, median light travel in steps, rms J, rms J·chord²):
(6.47, 11.9, 0.1069, 4.48), (11.13, 20.8, 0.00684, 0.847), (14.24, 27.1, 0.00398, 0.806),
(16.87, 32.8, 0.00279, 0.793), (19.24, 38.3, 0.00213, 0.788), (21.24, 43.5, 0.00174, 0.786),
(23.05, 48.7, 0.00150, 0.797), (24.71, 54.2, 0.00125, 0.764), (26.35, 60.9, 0.00115, 0.796),
(27.84, 69.8, 0.00106, 0.817). Level 3: rms J·chord² between 0.78 and 0.90 beyond chord 4.6.

Readings of two reading owners at equal record counts n = D/2 and n = D, with D the smaller D of the two pairs
(range of absolute values), at the declared action unit κ = 18. χκ and Γ_ABκ are 18 times the listed χ and Γ_AB.

| quantity | Level 3, all 1,830 | Level 4, 200 closest |
|---|---|---|
| abs J (κ-free) | median 0.0048, max 1.162 | median 0.114, max 1.297 |
| cross phase χ at D/2, D (rad) | median 0.0010, 0.0047; max 0.497, 0.996 | median 0.093, 0.186; max 1.084, 2.153 |
| cross dephasing Γ_AB at D/2, D | median 0.00086, 0.00070; max 0.028, 0.023 | median 0.0026, 0.0027; max 0.024, 0.025 |
| C_AB at D/2, D | median 3.8e-4, 1.9e-5; max 0.0133, 0.0511 | median 4.8e-4, 1.27e-3; max 0.0521, 0.1537 |
| part of C_AB from χ alone (Γ_AB = 0), max | 0.0003, 0.0504 | 0.0520, 0.1533 |
| part of C_AB from Γ_AB alone (χ = 0), max | 0.0131, 0.0016 | 0.0026, 0.0056 |
| shift of p_A when B is found in w1 | max 0.239, 0.141 | median 0.012, 0.043; max 0.425, 0.840 |

Control: the pairs of pairs that hold a pair on a bridge seam, counted over all pairs of pairs of the level (234 at
Level 3, 1,708 at Level 4). Their cross phase, cross dephasing and conditional shift are exactly 0 at D/2 and D,
and abs C_AB is at most 6.4e-17 and 2.2e-16, the rounding of the float sum (`bridge_control`). Before the cone
the conditional shift of every marginal is 0 as well (5.8).

### 5.8 Causality

Two reading owners at equal record counts read a conditional phase χ_AB(n): the phase of A's reader shifts by
χ_AB when B's word is w1. It is exactly zero until the cone of the field step connects the two seams
(n < ring + 2): until then the radiated cross term cancels the Coulomb term step by step. After the field of the
other pair has arrived, χ_AB grows at the Coulomb rate θ_AB = (h/κ)⟨d_G^A, d_G^B⟩ per step (ratio 0.9992 at the
median of 141 pairs of pairs of Level 4 between D/2 and D). The cone of the lattice step is 3.7 times wider than
the long-wave cone: the first term arrives at 0.35 to 0.40 of the long-wave travel count, the 10 % front at 0.85
to 0.90. For 65 of 1,596 and 1,124 of 21,945 connected pairs of pairs the first terms inside the cone cancel
exactly, and χ_AB stays zero one step longer at Level 3 and up to three steps longer at Level 4. First steps are
decided in exact arithmetic (2.9).

| quantity | Level 3 | Level 4 |
|---|---|---|
| pairs of pairs never connected | 234, all with a pair on a bridge | 1,708, all with a pair on a bridge |
| connected pairs of pairs | 1,596 | 21,945 |
| first nonzero cross phase at n ≥ ring + 2 | all | all |
| first nonzero cross phase at n = ring + 2 | 1,531 (95.9273 %) | 20,821 (94.8781 %) |
| first − ring, mean; largest | 2.0407; 3 | 2.0551; 5 |
| step before the first term, mean | 6.83 | 13.02 |
| before the first term: χ, exact | 0 | 0 |
| before the first term: χκ of the float step | 3.2e-21 | 2.3e-18 |
| before the first term: Coulomb term n θ_AB κ, largest | 0.387 | 0.432 |
| before the first term: radiative term 2Φ_AB κ | equal and opposite to 8.5e-15 | equal and opposite to 4.8e-14 |
| before the first term: shift of either marginal | 0 | 0 |
| before the first term: Γ_AB κ and C_AB, largest | 0.098, 5.2e-5 | 0.107, 9.1e-5 |
| first term over the largest term, median; least | 1.9e-6; 1.1e-13 | 4.9e-13; 6.1e-28 |
| first term over light travel, median | 0.397 | 0.351 |
| front (10 % of the largest term) over light travel, median; slope | 0.852; 0.852 ± 0.009 | 0.898; 0.8908 ± 0.0016 |
| first crest (30 %) over light travel, median; slope | 1.126; 0.990 ± 0.012 | 1.092; 0.9592 ± 0.0028 |
| rate of χ from D/2 to D over the Coulomb rate, pairs with abs J ≥ 0.1 | median 1.017 (56 pairs) | median 0.9992, quartiles 0.986 and 1.016 (141 pairs) |

C_AB is read at the declared action unit κ = 18. The other rows are κ-free or exact. C_AB is nonzero before the
cone through Γ_AB: a correlation of the vacuum that shifts no marginal and carries no signal.

Calibration of the readers on the fully enrolled screen (same gateways, every gateway enrolled): crest slope
1.027 ± 0.005 (Level 3) and 1.0341 ± 0.0011 (Level 4), front slope 0.949 ± 0.004 and 0.9738 ± 0.0007,
c² = 1.7243 and 1.7289 (√3 = 1.7321), Coulomb share of a link 0.6661 and 0.6664 (2/3 on the regular honeycomb).
On that screen the first nonzero term sits at ring + 2 for 97.86 % and 98.85 % of the connected pairs of pairs, and
the cone holds for every one. 6 of 1,830 and 12 of 23,653 pairs of pairs keep a cross term that is exactly zero
at every step of the window (58 and 114 steps), a symmetry of the regular screen (`unconnected_in_window`). The
shares count the connected pairs of pairs.

Journal horizon. Under n = v an owner holds after n records the origins within n gateways.

| quantity | registered L3 | registered L4 | regular L3 | regular L4 |
|---|---|---|---|---|
| exact cone, gateways per step | 4.38 | 4.20 | 2.00 | 2.00 |
| light travel, steps per gateway | 0.839 ± 0.006 | 0.8926 ± 0.0009 | 1.159 ± 0.003 | 1.1612 ± 0.0009 |
| first nonzero term before the gateway count | 98.4 % | 99.5 % | 96.4 % | 99.1 % |
| front before the gateway count | 87.7 % | 91.7 % | 2.8 % | 1.7 % |
| first crest before the gateway count | 46.8 % | 54.0 % | 0 % | 0 % |

On the registered charts the field step outruns the journal under n = v: for 98.4 % and 99.5 % of the connected
pairs of pairs the reader of A records the first term of B's field before A holds the origin of B. The face step
couples every seam around a merged face in one step, up to 8 and 9 gateways at once.

### 5.9 Replays

A reader records one bit per pair per replay. N below is the least number of replays per reader setting at which
the stated difference reaches three binomial standard errors. For two hit probabilities p₁ and p₂, each read from
N replays, N = ⌈9[p₁(1 − p₁) + p₂(1 − p₂)]/(p₁ − p₂)²⌉, with the better of the phase and the quadrature reader.
For abs K and arg K the errors of p and p_q propagate through K = conj[(2p − 1) + i(2p_q − 1)]·e^(inθ_G). For
C_AB and the conditional shift the error is that of the estimate from N joint replays of the two readers, with
the hit probabilities of the closed form (the C_AB rows come from the arrays that `run.py --arrays` writes). All at
the declared action unit κ = 18.

| comparison | difference | N |
|---|---|---|
| Level 4 principal pair, v = 95: record against parked trigger | Θ 6.000 rad against 0 (−0.283 rad modulo 2π); p 0.9651 against 1, p_q 0.3647 against 0.5 | 237 (quadrature reader) |
| same pair, v = 95: record against per-origin trigger | Θ differs by 316.80 rad (2.636 rad modulo 2π); p 0.9651 against 0.1575 | 3 |
| same pair, v = 1, 2, 3: record against per-origin trigger | Θ differs by 0.124, 0.284, 0.540 rad | 468, 227, 65 |
| Level 3 principal pair, v = 48: record against parked; record against per-origin | p 0.0183 against 1; Θ differs by 76.67 rad (1.276 rad modulo 2π) | 1; 11 |
| Level 1 principal pair, v = 11: record against parked; record against per-origin; per-origin against parked | Θ differs by 0.760, 4.728, 5.488 rad (0.760, −1.555, −0.795 rad modulo 2π) | 32; 6; 29 |
| Level 4 Gram readout: 1 − abs K at n = 1, 2, 3, 47, 95 | 0.0087, 0.0285, 0.0458, 0.0282, 0.0311 | 3,677; 1,103; 701; 1,248; 1,824 |
| Level 4 Gram readout: arg K at n = 1, 2, 3, 47, 95 | −0.0202, −0.0274, −0.0179, −0.000054, −0.00127 rad | 2.2e4; 1.2e4; 2.8e4; 3.1e9; 5.2e6 |
| C_AB, Level 4, largest of the 200 listed pairs of pairs | 0.1537 | about 20 |
| C_AB, Level 4, median of the 200 listed | 1.27e-3 | about 8.5e3 (median of the 200 counts 8.8e4) |
| C_AB, Level 4, all 21,945 connected pairs of pairs | median 7.6e-5; 1.1 % above 1e-3 | median about 2.2e7; 25 pairs of pairs within 1e3 replays, 63 within 1e4 |
| C_AB, Level 3, largest; median over the connected | 0.0511; 2.6e-5 | about 130; about 1.7e7 |
| shift of p_A when B is found in w1, largest | 0.840 (Level 4); 0.141 (Level 3) | about 6; about 230 |

The modulus of K is read with 700 to 3,700 replays per reader setting. Its phase (5e-5 to 0.027 rad) needs 1e4
to 3e9. The connected correlation of a typical pair of pairs needs about 1e7 replays; the conditional shift of the
closest pairs of pairs needs a handful.

### 5.10 Keys of `results.json`

- `kappa`: declared value 18 with its window, the value of its rule (`rule_value`) and the reading beside all
  pairs; `unit` 9; `strong` 2h/π; `couplings` 9/κ.
- `levels.<L>.kappa_rule`: the rule of 5.3 on the principal pair of the level (window, centre, value).
- `levels.<L>.chart`: counts and exact checks of the chart, settlement, Foster mean, vacuum checks.
- `levels.<L>.light`: step angles of the three lowest modes, R/c in steps, c², spread of the triplet.
- `levels.<L>.census.columns`: one entry per strict pair: owners, slots, loads, service rank, owner of the double,
  seam, bridge flag, kick in thirds, D of both ends, ‖d_G‖², ‖d_C‖², phase rate, Γκ and Φ_rκ at n = 1, 2, 3, D/2
  and D, Θκ(D), Σ_j g_j (`gamma_kappa_long_run_mean`), largest Γκ and its step, sums and means over n, the step
  at which V falls to 1/e per κ, exact rational share at Level 1.
- `levels.<L>.census.summary`: the distributions of 5.2; `series`: quartiles over pairs of Γκ(n) and Φ_rκ(n).
- `levels.<L>.principal`: 5.4 and 5.5 with the full series Γκ(n), Φ_rκ(n), the seam reading history, shells and
  origins of the reading owner, and per κ the trigger table, the line through the phases per trigger
  (`linearity`: `theta_line`, `V_line`, `p_line`, `p_quadrature_line` against the values at D), the bound
  Σ_j g_j/κ (`phase_remainder_bound`), the largest abs Φ_r over n ≤ D (`phase_remainder_abs_max`) and the Gram
  rows.
- `levels.<L>.all_pairs_born`: 5.6, with `linearity_record` for the line beside all pairs.
- `levels.<L>.two_pair` (Levels 3 and 4): 5.7 and 5.8. `coulomb_law` holds the light-sky fit and the
  Coulomb-sky fit (`coulomb_sky`). `bridge_control`: the bridge pairs of pairs. `causality.before_cone`:
  `cross_phase_abs_max` is the exact reading of χκ at the step before the first term, `cross_phase_float_abs_max`
  the float step's value there. `closest_rows` lists the 200 closest pairs of pairs.
- `levels.<L>.control_full_screen`: the calibration on the fully enrolled screen, with `pairs_of_pairs` and
  `unconnected_in_window`.
- `validation`: section 4. `statements`: section 3 (`forced_by_the_law`, `declared`, `measured`, `boundary`).
  `reading`: how to read the numbers. `source`: seed, kernel and its SHA-256.

## 6. Choices

1. **Causality reading.** The tables report the total cross phase χ = nθ_AB + 2Φ_AB, the quantity that two reading
   owners record. Its two terms are no separate readings: the radiative term 2Φ_AB is nonzero from n = 1 and
   equals −nθ_AB until contact, and Γ_AB is nonzero from n = 1 as a correlation of the vacuum (5.8).
2. **Coulomb law.** The logarithmic law with its neutralizing term is fitted to the Green function between owners,
   on the light sky and on the Coulomb sky. The coupling of two pairs is its dipole form (5.7).
3. **Action unit.** κ = 18 is declared (5.3). The tables at κ = 9 and 2h/π stand beside it.
4. **Connected correlation.** C_AB of two phase readers is of second order in χ and of first order in Γ_AB. The
   reading of first order in χ is the phase reader on A beside the word reader on B. The tables hold both.
5. **Reading beside all pairs.** One pair is read with every other strict pair of its level born on the same
   vacuum and unread (2.8, 5.6). E_bg = 0 in every one-pair table. The fields of the other pairs enter through
   the cross phases.
6. **Exact arithmetic.** Level 1 Coulomb shares are exact rationals. First steps of cross phases are integers of
   the scaled step (2.9). Levels 3 and 4 use floats elsewhere, checked by two routes. Mode sums are
   transcendental. Tolerances of the verifier: relative 1e-9, absolute 1e-11.
7. **What is stored.** `results.json` holds per-pair marks, distributions, quartile series, the full series of
   the principal pairs and the 200 closest pairs of pairs per level. The full series of every pair and the
   tables of all 1,830 and 23,653 pairs of pairs are npz files in the folder that `run.py --arrays` names.
8. **D of a pair of pairs** is the smaller D of its two reading owners.
9. **Arrival readers.** First nonzero term (exact), front at 10 % and first crest at 30 % of the largest term
   inside 3.5 R/c steps, all as counts n of field steps. Timed pairs: light travel between 5 steps and 0.8 of that
   window.
10. **Tick of the line.** The line of 5.4 runs against the step count: one tick is one committed record (record
    trigger) or one received origin (per-origin trigger).
11. **Verifier modes.** The default mode recomputes Level 4 in full and is the release check. `--quick` recomputes
    Levels 1 and 3 and the Level 4 census, principal pair and reading beside all pairs, and checks the stored
    pair-pair block and control of Level 4 against laws only.
12. **Brute force.** Three values of κ on the product space (18, 9, 2). 2h/π is covered mode by mode.
13. **Export.** `export_pairs.mjs` exports the wiring, the enrolled mask, the strict column and the births.

## 7. Limits of the reading

1. **Coulomb rate.** θ_G, and with it Θ, u, the factor e^(inθ_G) of the Gram readout and the rate θ_AB, rest on
   the declared seam-local electric factor (2.2, 2.5). The uniqueness of the implementing unitary holds per charge
   sector and leaves the relative phase of two sectors free.
2. **Schedule.** The declared n = v lets the field outrun the journal on the registered charts (5.8). A schedule
   with fewer field steps per record changes every table.
3. **Births.** All births act on one vacuum before the first step, and the joint tables read two owners at equal
   record counts. Births at different field steps make the conditional phase one-sided (2.8) and move F, δ and the
   floor beside all pairs. Service ranks of the births (principal pairs: 36, 35, 22) do not enter.
4. **Floor beside all pairs.** It holds for κ = 18 by a margin of 0.003. 28 of 218 pairs of Level 4 fall below it.
5. **Principal pair.** It is the first birth by owner address (`strictBirths(level)[0]`). 2, 52 and 119 births of
   Levels 1, 3 and 4 have a lower service rank. The lowest rank is 8 (pair 2), 1 (three pairs) and 1 (five pairs).
6. **Θ(D) = 6.000029 rad** at Level 4 with κ = 18 is a coincidence of this pair (Θκ(D) = 108.0005).
7. **Finite sphere.** The field returns. Late values of Γκ and Φ_rκ ring (5.2), and the largest term of the cross
   phase exceeds the static coupling by a median factor of 26 at Level 4.
8. **Level 1** has no clean ℓ = 1 triplet (spread 0.47). Its light radius is coarse.
9. **Skies.** Light-sky directions of owners are coarse on the registered charts (dipole form: correlation 0.55 to
   0.57 at Level 4). The Coulomb sky resolves them. The light travel uses pair centres on the light sky.
10. **g = c²** is an expectation from planar duality for an isotropic homogeneous sheet. The ratio is a diagnostic
    of the computation (5.7) and is proved nowhere in this folder.
11. **Area weights.** The weights 1/A_f on pentagons and merged faces are declared. The area-weighted step and the
    registered step agree on elementary hexagons (1,238 of 1,678 faces at Level 4).
12. **Strong coupling.** At κ = 2h/π the phase is aliased (more than π per step). Readings are stored, the clock is
    unreadable.
13. **Brute force.** It shares the chart, the matrix M and the Coulomb split with the closed forms. Its own parts
    are the operators: local oscillators, U, the vacuum from H_eff, W, the projectors.
14. **Platform.** Last digits depend on LAPACK. Front and crest are decided by float thresholds at 10 % and 30 % of
    the largest term. The regular screen holds symmetry ties among distances (1,030 of 23,653 at Level 4).
15. **Fit errors.** Standard errors of fits come from deterministic residuals. They describe scatter. They are no
    sampling errors.
16. **Owners outside the chart.** Seven owners of Level 4 and two of Level 3 lie outside the enrolled component of
    owner 0. The chart leaves them out.
17. **Exchange.** Each pair is held without a booked exchange between birth and reading. An exchange on the code
    would change the word populations; no table covers it.
18. **Closed form against frequencies.** Every reading is a probability of the closed form. The line of 5.4 is a
    property of that closed form. A comparison between records with content needs sampled frequencies: a line
    through frequencies of N replays per record at v ≤ D/2 against the frequency at v = D, with N stated (5.9).

## 8. Files, commands, run times

    node science/pair_field/export_pairs.mjs <data folder> 1 3 4
    python3 science/pair_field/run.py --data <data folder> [--arrays <folder>] [--levels 1,3,4] [--out FILE]
    python3 science/pair_field/verify.py [--data <data folder>] [--results FILE] [--quick]

`chart.py` chart and hand-made charts. `model.py` closed forms and the exact scaled step. `validate.py`
validation. `run.py` tables and `results.json`. `verify.py` verifier. `export_pairs.mjs` export. Without `--data`
the verifier fills a temporary folder with `export_pairs.mjs` (needs node) and removes it at the end.

SHA-256 of `results.json`: `c8df7290f9d42ff51248c2cfb3de5651ea85740ce2345914fb37378e2ffcc1b4`.

Run times on the reference Mac (Python 3.13.7, NumPy and SciPy, one thread: `OMP_NUM_THREADS=1`,
`OPENBLAS_NUM_THREADS=1`, `VECLIB_MAXIMUM_THREADS=1`, `MKL_NUM_THREADS=1`): `run.py` 61 s (validation 31 s,
Level 1 0.4 s, Level 3 1.1 s, Level 4 26 s). `verify.py` 66 to 178 s in the default mode, by the load of the
machine: 2,608 checks, of which 2,597
identities, six negative controls and five checks of the file form, schema, kernel, validation shape and
recomputation. `--quick` 41 s, for development; release checks use the default mode. Negative controls of the
verifier, each rejected as required: closed form without the π̄ shift (deviation 0.0141), two-pair closed form
without cross terms (0.0904), stored validation deviation of 1e-6, stored Coulomb share changed by 1e-6, stored
first step changed by one, wiring with one more abstained gateway.
