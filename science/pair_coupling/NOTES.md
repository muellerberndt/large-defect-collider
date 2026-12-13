# The coupling that observers read, against the action unit

Folder `science/pair_coupling/`. Results in `results.json` (schema `ldc.pair-coupling.v1`). Verifier `verify.py`.

**How to read the numbers.** The construction is the declared construction of [strict pairs in the quantized
field](../pair_field/NOTES.md): the field step with `h = 1/3`, one action unit κ, the seam-local electric factor
and one field step per committed record of every owner. A reading belongs to a named observer: the reading
owner of a strict pair, two reading owners who compare their hits at equal record counts, or a station that
notes the arrival of light on its own seams. Charts, modes, sky directions, Green functions and fitted constants
are diagnostics of the computation, and no observer holds them. A tick is one committed record of one observer
under the declared schedule.

## 1. Question

κ = 18 is a constant of the declaration. The conditions that name it are conditions of readability and fix no
physical value. This study states how κ enters the records of observers and which value of κ belongs to a
given electromagnetic coupling under one premise taken from the fine-structure paper.

## 2. Three readings

**Link, one observer.** The moved word of a strict pair carries one charge unit, 3 thirds, on its seam. After
the first record of the reading owner its phase reader has turned by

    Θ(1) = (h / 2κ) · 9

for every pair (pair field, 2.6). The owner reads Θ(1) from the hits of the phase reader and the quadrature
reader. `Θ(1) κ = 3/2` on all 61, 218 and 877 strict pairs of Levels 3, 4 and 5, with a largest deviation of
8.2e-14.

**Range, two observers.** Two reading owners A and B read the static phase rate `θ_AB = (h/κ) J_AB` per record
(pair field, 2.8). J_AB is the second difference of the Green function 𝒢 of the Coulomb operator between
their four owners, with the charges `±3` of each moved link:

    J_AB = Σ_ij q_i q_j 𝒢(i, j)

The identity holds to 7.8e-14 on every pair of strict pairs of the six charts. On a closed surface 𝒢 follows
`𝒢(γ) = −(g/4π) ln(1 − cos γ) + c₀` in the sky angle γ. At a light range of ρ ticks, with `γ = ρ c / R`, two
charge units read the phase rate

    ω(ρ) = −(9 g h / 4πκ) ln(1 − cos(ρ c / R)) + const    radians per tick
    ω(ρ) ≈ −α_s ln ρ + const  at short range ,   α_s = 9 g h / (2πκ)

α_s is the phase per tick that two charge units gain for each e-fold of their range.

**Light, stations.** The stations of the light study note the arrival of observer 0's kick. The light radius
`R/c` in ticks gives the cell area per owner `a = 4π (R/c)² / N` in units of `(c·tick)²`. Light crosses one
cell length `√a_cell` in `√a` ticks: `c_tick = 1/√a` cell lengths per tick and `c_lat = c_tick / h` cell lengths
per unit of step time.

## 3. Numbers

Registered seed 2026120113. g from the light sky with its jackknife over ten groups of owners, from the Coulomb
sky, from the three lowest eigenvalues λ of the Coulomb operator (`g = 8π / (V λ̄)`), and from the regression
of J_AB of all pairs of strict pairs on the continuum form with the owner directions of the Coulomb sky.

| screen | R/c (ticks) | cell area a | g, light sky | g, Coulomb sky | g, spectrum | g, strict pairs | g/c² | α_s κ |
|---|---|---|---|---|---|---|---|---|
| Level 3 | 12.702 | 1.58392 | 2.719 ± 0.032 | 2.8435 | 2.9575 | 3.0432 | 0.957 | 1.298 ± 0.015 |
| Level 4 | 25.908 | 1.64749 | 2.6925 ± 0.0098 | 2.7194 | 2.7715 | 2.8017 | 0.986 | 1.2856 ± 0.0047 |
| Level 5 | 51.870 | 1.65087 | 2.7158 ± 0.0053 | 2.7301 | 2.7377 | 2.7306 | 0.996 | 1.2967 ± 0.0025 |
| Level 3, every gateway | 16.299 | 2.60809 | 1.7316 ± 0.0005 | 1.7308 | 1.7342 | 1.7327 | 1.004 | 0.8268 ± 0.0002 |
| Level 4, every gateway | 32.562 | 2.60237 | 1.7312 ± 0.0003 | 1.7311 | 1.7339 | 1.7301 | 1.001 | 0.8266 ± 0.0001 |
| Level 5, every gateway | 65.108 | 2.60103 | 1.7313 ± 0.0003 | 1.7313 | 1.7338 | 1.7301 | 1.001 | 0.8266 ± 0.0001 |

On the regular screen the four estimates of g agree within 0.3 percent and lie within 0.2 percent of √3, the
value of the regular honeycomb. On the registered screens their spread is 11.9, 4.1 and 0.8 percent at
Levels 3, 4 and 5. `α_s κ = 9 g h / 2π` is 0.827 on the regular screen and 1.30 on the registered Level 5
screen.

Windowed fits of the closed-surface law against the light range, light sky and Coulomb sky:

| screen | α_s κ, γ in 0.1 to 0.5 | α_s κ, γ in 0.3 to 1.2 | same windows, Coulomb sky |
|---|---|---|---|
| Level 3 | 1.078 | 1.257 | 1.290, 1.329 |
| Level 4 | 1.154 | 1.280 | 1.245, 1.292 |
| Level 5 | 1.244 | 1.298 | 1.299, 1.303 |
| Level 3, every gateway | 0.832 | 0.828 | 0.827, 0.828 |
| Level 4, every gateway | 0.825 | 0.827 | 0.824, 0.827 |
| Level 5, every gateway | 0.825 | 0.827 | 0.824, 0.827 |

On the registered screens the near window of the light sky reads 17, 10 and 4 percent below the fit over all
angles at Levels 3, 4 and 5. The light-sky directions of owners are coarse there (pair field, limit 9), and an
error of the angle lowers a fitted slope. The Coulomb sky reads the same window 0.6 and 3.2 percent below that
fit at Levels 3 and 4 and 0.1 percent above it at Level 5.

## 4. The premise and the conversion

The fine-structure paper normalizes the electric energy of a link: "a sector R with electric energy
(g²/2) C₂(R) at unit distance from the cut", with `g² = 4πα`. Its cell energy "is one radian of phase per tick
when a screen cell is the face dual to one link and a tick moves a massless quantum by one link: the link has
length √a_cell". [Fine-structure paper](https://github.com/FloatingPragma/observer-patch-holography/blob/main/extra/fine_structure_constant_derivation.tex)

**Premise.** The electric factor of the seam is that electric energy: a seam with one charge unit turns the
phase by `g²/2` radians in the time that light needs for one cell length `√a_cell`.

Under the premise, with Θ(1) per record and `√a` records per cell length,

    g²/2 = (9h / 2κ) √a          4πα = 9 / (κ c_lat)          κ α = 9 h √a / 4π

`R/c` scales as `1/h` and a as `1/h²`, so `h √a` and with it `κ α` belong to the wiring and are the same for
every declared step. The light study gives the cell area of large screens.

| screen | cell area a | κ α | 1/α at κ = 18 | κ at 1/α = 137.036 | κ at 1/α = 64.844 |
|---|---|---|---|---|---|
| registered, Level 8 | 1.631861 | 0.30497 | 59.02 | 41.79 | 19.78 |
| registered, limit of the light study | 1.633991 | 0.30517 | 58.98 | 41.82 | 19.79 |
| every gateway, Level 8 | 2.600618 | 0.38499 | 46.75 | 52.76 | 24.96 |

1/α = 137.036 is the measured coupling at zero momentum. 1/α = 64.844 is `(8/3) · 24.3166`, the electric
coupling that the paper's chain gives at equal α₁ and α₂ with its output `1/α_U = 24.3166`. An observer
reads the same relation from its own records as `α = Θ(1) √a / 2π`: the phase of its pair after one record,
times the ticks that light needs for one cell length.

κ = 41.8 lies inside the readable window of the principal pair of Level 4, 4.15 to 108 (pair field, 5.3).

## 5. Statements

**Measured on the construction.** The light radius and the cell area, the slope g of the Coulomb law by four
estimators, the static coupling J_AB of every pair of strict pairs and its identity with the Green function,
the phase of every pair after its first record.

**Derived.** `α_s = 9 g h / (2πκ)` and `κ α = 9 h √a / 4π` under the premise.

**Premise.** The identification of the seam's electric factor with the electric energy of a link in the paper,
at a link length of √a_cell. With the length of a seam of the regular honeycomb, 0.8774 √a_cell, in place of
√a_cell, κ α is larger by the factor 1.140.

**Outside this study.**

1. The identification of the seam coupling with the coupling that observers of our world measure. The
   paper names it the same-cell map and states it as a premise.
2. Screening. The pairs of the construction are static and nothing scatters, so one κ holds at every range.
   Which of the two values of the table belongs to the seam is a question about the charged matter between
   the cell and the laboratory.
3. A potential that falls as 1/r. The observers of the screen read a logarithm in two directions. α_s has
   the unit of a rate.
4. A physical value of κ. The study converts between κ and α. It fixes neither.
5. The step, the schedule and the tick of one committed record are declared (pair field, section 3).

## 6. Files and commands

    python3 science/pair_coupling/coupling.py --data <folder> [--levels 3,4,5] [--out FILE]
    python3 science/pair_coupling/verify.py [--data <folder>] [--deep]

`coupling.py` writes `results.json` from the exports of `science/pair_field/export_pairs.mjs`, which it runs for
a missing level. It imports `chart.py` and `model.py` of the pair-field study and reads the cell areas of large
screens from `science/sphere_light/results.json`. Levels 3 and 4 take a few seconds and Level 5 about six
minutes on the reference Mac. Both need NumPy and SciPy, and Node for the wiring export.

`verify.py` recomputes Levels 3 and 4 (558 checks, 5 s), and Level 5 with `--deep` (786 checks, six minutes),
compares every stored number, compares the light radius and the cell area with the light study and g with the
pair-field study, checks the identities of sections 2 and 4 and requires three negative controls to be
rejected: a wiring with one more abstained gateway, a stored cell area moved by two parts in a million, and the
flat logarithm in place of the closed-surface law on the regular screen.
