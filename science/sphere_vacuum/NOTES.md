# The vacuum on the complete sphere as cap observers read it

The folder `science/sphere_vacuum/` holds the instrument: the face chart of a complete sphere of N = 20·4^L owners, the
vacuum of the field step on that chart, the reader of a cap observer, the readings, a 60-digit calibration of the reader,
a finite-element round sphere with a known answer as control, the verifier `verify.py` and the stored readings
`results.json`.

How to read the numbers. A cap observer holds the faces within sky angle α of a centre. The centres are three landmark
faces of each chart, named pentagon, generic_1 and generic_2. The records of a cap observer are the differences of q
between its faces and the fluxes of its faces. The total flux of the cap commutes with all of them, and every reading is
taken given it. A reading is an entropy of these records in the vacuum of the field step, a relative entropy between a
kicked vacuum and the vacuum, a modular energy or the variance of a fixed observable. Each belongs to a named cap
observer, and a mutual information to a named pair of cap observers. A mean, a fit or a trend over caps summarises the
readings of several cap observers. The chart, its counts, the eigenvalues and modes of the step, the light radius, the
sky directions and every fitted constant are diagnostics of the computation. The chart is built from the wiring and the
settlement words of the whole sphere, and no single observer holds it. One step of the field is no reading of a clock,
and a count of steps is no time that observers share. Light times are given in time units of H_eff; one step is h = 1/3
of a unit. A conversion into field steps or c·ticks takes one field step per tick, a declared schedule that no reading in
this folder measures. The sky has two directions. They are coordinates of the analysis and no reading of the dimension
of space.

## What the cap observers read

- **Entropy against the edge.** The entropy of a cap observer grows in proportion to the seams across its edge on every
  chart. The fitted slope, a diagnostic of the computation, is 0.0305, 0.0318 and 0.0324 nats per seam on the fully
  enrolled charts of Levels 3, 4 and 5, that is 0.0215, 0.0225 and 0.0229 nats per c·tick of edge length, and 0.0180,
  0.0222 and 0.0217 nats per seam on the registered charts. A cap observer and the observer of the complement read the
  same entropy to between 7e-12 and 4e-10.
- **Logarithm.** One fit over Levels 3 to 5 with S = η_s n + b log n + c₀ gives b = −0.13 ± 0.05 (fully enrolled) and
  −0.12 ± 0.07 (registered). One chart alone does not resolve b.
- **Mutual information.** Two cap observers of angle 0.3 share 3.9e-3 nats at 0.9 rad and 1.3e-4 nats at 1.5 rad
  (Level 5, fully enrolled). At 0.9 rad the value falls by 6 and 10 percent from level to level.
- **Unruh relation.** For a kick of the flux the relative entropy that the cap observer reads is 2π times the boost
  energy of the kick to within 0.5 percent in the mean on the fully enrolled charts: 1.0015, 0.9973 and 0.9955 at
  Levels 3, 4 and 5, sd 1.3 to 1.6 percent (local light time). For a bump of q it exceeds 2π times the canonical boost
  energy by 3.3, 4.7 and 5.2 percent and lies at 0.940, 0.960 and 0.970 of 2π times the boost energy plus the weight
  term.
- **First law.** For two families of global states the cap observer's δS and δ⟨K⟩ differ at second order in the step t
  (orders 1.981 to 2.005). At t = 1e-5 they agree to between 7e-8 and 7e-6 of δS.
- **Cap clock.** The modular clock at the centre of a cap, against the light time, follows cos(α/2) = √(1 − share).
  Level 4, fully enrolled: 1.0024, 1.0075, 1.0083 and 1.0072 of the prediction at shares 0.2 to 0.5, where the reading is
  resolved at all three centres. At shares 0.6 and 0.7 the modes beyond the window carry up to 3.0e-3 and 1.0e-2 of the
  reading, and the bracket of the temperature form holds the prediction: [0.9960, 1.0228] and [0.9924, 1.0109].
- **Refinement.** Four fixed observables of the fully enrolled charts change from Level 3 to Level 6 by differences that
  shrink by a factor of 3.86 to 4.06 per level, the pattern of second order in the lattice length.
- **Calibration and control.** Modes with sine at least 1e-10 (ε ≤ 47.44) agree with 60 digits to 5.5e-8 (Level 3) and
  with the modes of the complement to 1.0e-7 on every chart. Readings whose unresolved share lies below 1e-4 agree with
  60 digits to 8.8e-8. On the conformal finite-element sphere the reader returns the known answer to within 3.0 percent
  for kicks of 3 to 6 mesh lengths and 1.1 percent for 6 or more.

## Files, commands, run times

| file | content |
|---|---|
| `export_wiring.mjs` | the gateway wiring of one complete sphere (owners, peers, back, enrolled) from `docs/LSS/native-settlement.js`, run with Node |
| `chart.py` | the face chart of the largest enrolled component |
| `vacuum.py` | the vacuum of the step, its factors, the sky, the light radius, the local light, Lanczos forms |
| `caps.py` | the reader of a cap observer, the window and its constants |
| `screen.py` | the model of one chart: vacuum, sky, centres, light radius, local light |
| `readings.py` | the readings of cap observers: entropy, mutual information, Unruh relation, first law, cap clock, refinement |
| `control.py` | the finite-element round sphere |
| `calibrate_mp.py` | the 60-digit calibration (mpmath) |
| `run.py` | the stages; `assemble` writes `results.json` |
| `tables.py` | prints the tables of this note and longer ones from `results.json` |
| `verify.py` | the verifier |
| `results.json` | every reading with 10 significant digits, schema `ldc.sphere-vacuum.v1` |

Python 3.13.7 with NumPy, SciPy and mpmath, and Node for the wiring export. Every stored number comes from one thread.

    export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 MKL_NUM_THREADS=1
    python3 science/sphere_vacuum/calibrate_mp.py --level 2 --cache DIR --out DIR/calibration_L2.json
    python3 science/sphere_vacuum/calibrate_mp.py --level 3 --cache DIR --out DIR/calibration_L3.json
    python3 science/sphere_vacuum/run.py all --cache DIR                 # control, gate, chart, refine, assemble
    python3 science/sphere_vacuum/run.py chart --level 5 [--full] [--seed S] --cache DIR
    python3 science/sphere_vacuum/run.py assemble --cache DIR            # writes results.json
    python3 science/sphere_vacuum/tables.py [results.json]
    python3 science/sphere_vacuum/verify.py [--results FILE] [--cache DIR] [--deep] [--level5]

Every stage of `run.py` needs `--cache DIR`. The folder holds the wiring files, the decompositions, the two calibration
files and one part file per stage. `run.py` sets the four thread variables to 1 where they are unset; `--threads 2`
allows two threads for the dense algebra.

Run times on this machine (macOS, Accelerate, one thread). Calibration: Level 2 about 50 s; Level 3 about one hour, or
8 minutes with its 60-digit decomposition in the cache. Controls: conformal mesh 3 1 s and mesh 4 42 s, minimal mesh 4
36 s; conformal and minimal mesh 5 451 s and 416 s, or 202 s and 179 s with their decompositions in the cache. Charts:
Level 3 fully enrolled 18 s and registered 8 s; Level 4 fully enrolled 61 s, registered 27 s, seeds 11 and 12 23 s and
20 s; Level 5 fully enrolled 2,442 s and registered 338 s. Refinement: Level 5 4 s, Level 6 24 s. `assemble` 5 s. The
default run of `verify.py` passes 175 checks in 28 to 192 s, by the load of the machine.

## Method

1. **Chart** (`chart.py`, wiring from `export_wiring.mjs`). A native face is one orbit of the gateway walk and holds
   5 or 6 owners. A seam is an enrolled gateway between owners of the largest enrolled component. Native faces that
   share a gateway that is no seam join into one chart face. C has one row per seam and one column per face. A
   hexagon has area 1, a pentagon 5/6. Every chart passes V − S + F = 2 and Σ area = N/2.
2. **State** (`vacuum.py`). x = A^(1/2) q, π = A^(−1/2) Φ, M = A^(−1/2) CᵀC A^(−1/2). One step: π' = π − hMx,
   x' = x + hπ', h = 1/3. The step conserves H_eff = ½ π̄ᵀπ̄ + ½ xᵀM_eff x with π̄ = π − (h/2)Mx and
   M_eff = M(1 − h²M/4). The state is the ground state of H_eff on the modes with nonzero eigenvalue. No regulator
   enters. Factor form: q = 𝒜ξ and Φ̄ = ℬη, with ξ and η independent and of covariance ½ (action unit 1),
   𝒜 = A^(−1/2) U ω^(−1/2), ℬ = A^(1/2) U ω^(1/2), ω² the eigenvalues of M_eff. Φ̄ = A^(1/2) π̄. U comes from LAPACK
   evr. A chart on which evr leaves X·P = ¼ with a defect above 1e-12 on random columns takes evd.
3. **Sky and light.** The three lowest modes give every face a unit direction, n_f ∝ (U_1f, U_2f, U_3f) / √A_f.
   Angles between these directions define caps and probes. The light radius is R/c = √(2/ω₁²) in time units of H_eff,
   ω₁² the mean of the three lowest eigenvalues of M_eff. One step is 1/3 time unit. R² = (total area)/(4π).
4. **Reader** (`caps.py`). On the cap the reduced variables are canonical. Principal angles θ_j between the row
   spaces of 𝒜 and ℬ give the modes: ν_j = 1/(2 cos θ_j), ε_j = 2 log((1 + cos θ_j)/sin θ_j). sin θ_j is the
   canonical correlation of mode j with the rest of the sphere. The reader takes sin θ_j as singular values of
   (1 − Q_A Q_Aᵀ) Q_B. The modular Hamiltonian is K = Σ_j ε_j (x_j² + p_j²)/2.
5. **Kick.** A classical kick d shifts (x_j, p_j). The relative entropy between the kicked vacuum and the vacuum on
   the cap records is S(d) = ½ dᵀkd = ½ Σ_j ε_j (shift_j)². Convention on one mode: a thermal mode with
   ⟨x²⟩ = ⟨p²⟩ = ν and ε = log((ν + ½)/(ν − ½)), displaced by (dx, dp), has S = ε (dx² + dp²)/2. The verifier
   repeats this in a Fock space of 140 levels. Electric kick: a Gaussian bump of q of sky width w. Magnetic kick: a
   zero-sum dipole of Φ̄ with the same Gaussian envelope.
6. **Prediction.** S = 2π Σ_e τ_e E_e. E_e is the H_eff energy of the kick on element e of the cap: ½ E_s² on a seam
   with both faces in the cap and −(h²/8)(CᵀCq)_f²/A_f on a face for the electric kick, ½ Φ̄_f²/A_f on a face for
   the magnetic kick. τ_e = (R/c)(cos θ_e − cos α_e)/sin α_e is the light time to the edge. α_e is the mean sky
   angle of the midpoints of the seams that cross the edge. Sky form: R/c of the whole sphere. Local form: τ_e times
   the mean slowness of light along the radial sky segment to the edge, from the same stiffness and areas.
7. **Window.** Section "The resolved window".
8. **Controls** (`control.py`). Finite-element round sphere, continuous time. Conformal coupling (mass² = ¼, every
   φ_i a record) has the known answer of Casini, Huerta and Myers. Minimal coupling (mass² = 0, differences only)
   is the continuum reference of the field of the screen.
9. **Stages** (`run.py`). `control`, `gate`, `chart`, `refine`, `assemble`; `all` runs them in order. A chart stage
   refuses to run unless the gate passed: the 60-digit calibration at Levels 2 and 3 and the conformal control at
   meshes 3 and 4.

## Charts and state

Diagnostics of the computation. "Owners in the chart" counts the owners of the largest enrolled component (V).

| chart | owners in the chart | seams | faces | R/c (time units) | R/c (field steps) | c_light / c_lattice | split of the three lowest modes | X·P − ¼ | step defect |
|---|---|---|---|---|---|---|---|---|---|
| L3_full | 1280 | 1920 | 642 | 5.43982 | 16.3195 | 0.99683 | 2.5e-13 | 2.3e-15 | 2.1e-14 |
| L3_registered | 1278 | 1671 | 395 | 4.24122 | 12.7237 | 1.27854 | 1.2e-01 | 1.1e-14 | 3.8e-15 |
| L4_full | 5120 | 7680 | 2562 | 10.85751 | 32.5725 | 0.99886 | 5.4e-13 | 4.4e-15 | 2.2e-14 |
| L4_registered | 5113 | 6789 | 1678 | 8.63994 | 25.9198 | 1.25523 | 5.3e-02 | 2.0e-14 | 3.6e-15 |
| L4_registered_s11 | 5106 | 6725 | 1621 | 8.62935 | 25.8880 | 1.25677 | 4.6e-02 | 2.3e-14 | 5.0e-15 |
| L4_registered_s12 | 5103 | 6785 | 1684 | 8.69945 | 26.0983 | 1.24665 | 7.5e-02 | 2.1e-14 | 4.4e-15 |
| L5_full | 20480 | 30720 | 10242 | 21.70430 | 65.1129 | 0.99935 | 9.2e-13 | 2.0e-14 | 1.5e-13 |
| L5_registered | 20430 | 27022 | 6594 | 17.29205 | 51.8762 | 1.25435 | 1.6e-02 | 2.0e-14 | 5.8e-15 |

The step leaves the covariance of (q, Φ) invariant to the stated defect (limit 1e-12). X·P − ¼ is the largest entry
of the purity defect on the nonzero modes (charts above 3,000 faces: on 24 random columns). c_lattice = 3^(1/4) is
the wave speed of the fully enrolled screen. The Level 5 registered chart takes the LAPACK routine evd, because evr
leaves X·P = ¼ there with a defect above 1e-12. Every other chart takes evr. The verifier reads the Level 3 hemisphere
with both routines (section "Checks").

## The resolved window

**Rule.** A mode is resolved when its sine is at least 1e-10, that is ε ≤ 47.44. Every relative entropy reports S
with every mode at its double-precision energy, the share u of S in unresolved modes, the literal share (modes with
ν − ½ < 1e-11, ε > 25.33: the literal window) and the deep share (modes with sine below 1e-14). A reading is accepted
when u < 1e-3. `caps.accepted` raises `Unresolved` for any other reading. An unresolved reading enters no ratio.
S(1 − u) is the relative entropy on the subalgebra of the resolved modes and a lower bound of S on the cap algebra.

**Calibration against 60 digits** (`calibrate_mp.py`). The 60-digit side starts from the integer stiffness and the
rational areas, takes its own eigendecomposition and reads each cap in a second canonical basis (reference face).
Probes: electric and magnetic kicks of width 1.5 to 6 lattice lengths at depth 0.5 to 3 widths.

| level | faces | caps | largest true ε | probes | modes with sine ≥ 1e-10: worst ε defect | part of S inside the window: worst defect | probes with u < 1e-4: worst defect of S | probes with 1e-4 ≤ u < 1e-3: worst defect of S | probes with u ≥ 1e-3: worst defect of S | largest defect / u for u ≥ 1e-4 | largest u | true u / reported u |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| L2 | 162 | 5 caps, 18 to 81 faces | 57.4 | 118 | 5.9e-09 | 1.1e-10 | 113: 5.6e-11 | 5: 4.9e-10 | none | 3e-06 | 9.1e-04 | [1.0000, 1.0000] |
| L3 | 642 | 6 caps, 25 to 321 faces | 108.0 | 204 | 5.5e-08 | 1.1e-08 | 163: 8.8e-08 | 27: 1.2e-06 | 14: 1.9e-05 | 0.0027 | 1.4e-02 | [1.0000, 1.0027] |

Level 3, by candidate floor (the floor in force is 1e-10):

| sine floor | ε max | modes above | worst ε defect of modes above | worst defect of the part of S above | accepted probes: worst defect of S | probes with share < 1e-4: worst defect of S |
|---|---|---|---|---|---|---|
| 1e-14 | 65.9 | 840 | 3.1e-04 | 1.4e-05 | 204: 1.9e-05 | 200: 3.1e-06 |
| 1e-13 | 61.3 | 814 | 2.6e-05 | 1.3e-06 | 203: 9.1e-06 | 197: 7.5e-07 |
| 1e-12 | 56.6 | 792 | 3.0e-06 | 2.1e-07 | 199: 1.2e-06 | 190: 4.0e-07 |
| 3e-12 | 54.5 | 777 | 7.3e-07 | 8.9e-08 | 199: 1.2e-06 | 184: 4.0e-07 |
| 1e-11 | 52.0 | 763 | 5.2e-07 | 1.4e-07 | 198: 1.2e-06 | 176: 2.3e-07 |
| 3e-11 | 49.8 | 748 | 9.6e-08 | 2.7e-08 | 197: 1.2e-06 | 170: 8.8e-08 |
| 1e-10 | 47.4 | 732 | 5.5e-08 | 1.1e-08 | 190: 1.2e-06 | 163: 8.8e-08 |
| 1e-09 | 42.8 | 697 | 1.1e-08 | 2.9e-09 | 182: 4.0e-07 | 146: 8.8e-08 |

Where double precision loses a modular energy: on the Level 3 hemisphere (321 faces, centre generic_1) the
principal-angle reader departs from 60 digits by 5.5e-8, 5.2e-7, 3.0e-6, 2.6e-5 and 3.1e-4 in the sine bands from
1e-10 to 1e-9 down to 1e-14 to 1e-13, and by 1.5e-2 to 0.34 below. The eigenvalue reader departs by 0.28 to 0.41 in
the same five bands. `tables.py` prints the band table.

**Mirror check.** The modes of a cap and of its complement come from different matrices and carry equal sines in a
pure state. Worst relative difference of ε among the modes above each candidate floor (hemispheres; `tables.py` adds
the caps of α = 1):

| chart | cap angle | faces | modes compared | modes with sine ≥ 1e-10 | sine ≥ 1e-14 | sine ≥ 1e-13 | sine ≥ 1e-12 | sine ≥ 3e-12 | sine ≥ 1e-11 | sine ≥ 3e-11 | sine ≥ 1e-10 | sine ≥ 1e-09 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| L3_full | 1.5708 | 321 | 320 | 192 | 3.6e-04 | 1.9e-05 | 6.5e-06 | 4.9e-07 | 4.9e-07 | 9.2e-08 | 9.2e-08 | 3.6e-09 |
| L3_registered | 1.5708 | 196 | 195 | 112 | 4.9e-04 | 2.2e-05 | 5.6e-06 | 9.0e-07 | 2.5e-07 | 2.5e-07 | 5.4e-08 | 4.2e-09 |
| L4_full | 1.5708 | 1281 | 1280 | 420 | 5.6e-04 | 9.4e-05 | 8.5e-06 | 1.4e-06 | 1.3e-06 | 2.7e-07 | 1.0e-07 | 1.5e-08 |
| L4_registered | 1.5708 | 844 | 833 | 294 | 1.9e-03 | 8.4e-05 | 2.8e-06 | 1.7e-06 | 3.0e-07 | 3.0e-07 | 5.9e-08 | 1.0e-08 |
| L4_registered_s11 | 1.5708 | 806 | 805 | 279 | 1.2e-03 | 6.1e-05 | 5.6e-06 | 2.0e-06 | 7.2e-07 | 2.7e-07 | 9.7e-08 | 6.3e-09 |
| L4_registered_s12 | 1.5708 | 845 | 838 | 285 | 9.8e-04 | 6.7e-05 | 8.9e-06 | 1.9e-06 | 5.3e-07 | 2.2e-07 | 4.5e-08 | 9.6e-09 |
| L5_full | 1.5708 | 5121 | 5120 | 875 | 1.0e-03 | 5.8e-05 | 6.1e-06 | 2.4e-06 | 7.2e-07 | 4.0e-07 | 1.0e-07 | 7.9e-09 |
| L5_registered | 1.5708 | 3301 | 3292 | 581 | 1.7e-03 | 7.1e-05 | 8.7e-06 | 1.2e-06 | 6.3e-07 | 3.0e-07 | 1.0e-07 | 9.8e-09 |
| control conformal, mesh 3 | 1.5708 | 341 | 301 | 169 | 6.4e-05 | 3.5e-05 | 2.9e-06 | 8.7e-07 | 7.0e-07 | 1.3e-07 | 1.4e-08 | 4.7e-09 |
| control conformal, mesh 4 | 1.5708 | 1321 | 1241 | 373 | 2.6e-04 | 5.3e-05 | 4.7e-06 | 2.1e-06 | 4.4e-07 | 3.7e-07 | 1.0e-07 | 1.2e-08 |
| control minimal, mesh 4 | 1.5708 | 1321 | 1240 | 372 | 2.3e-03 | 5.5e-05 | 7.5e-06 | 1.7e-06 | 8.7e-07 | 1.1e-07 | 9.0e-08 | 5.8e-09 |

**The window.**
- In ε: every mode with ε ≤ 47.4 agrees with 60 digits to 5.5e-8 (Level 3) and with its mirror to 1.0e-7 on every
  chart. 1e-10 is the smallest candidate floor at which every test holds 1e-6 with a margin of 5. At 3e-11 the mirror
  check of the Level 5 hemisphere reaches 4.0e-7.
- In u: readings with u < 1e-4 agree with 60 digits to 8.8e-8. Readings with 1e-4 ≤ u < 1e-3 agree to 1.2e-6.
  Every calibrated reading departs by at most 0.0027 u.
- In depth over width: the table of the Unruh relation lists the accepted readings per cap angle and depth.
- The eigenvalue reader, which takes ν² as eigenvalues, agrees with 60 digits mode by mode up to ε = 24.1 to 28.0,
  depending on the cap. Under the literal rule (literal share below 1e-3) its relative entropies agree with 60 digits
  to 3.0e-5 (Level 2) and 1.8e-5 (Level 3).

**Beyond the calibration.** Double precision reads the energy of a mode with sine above 1e-14 to 3.1e-4. Below that
sine it reads the energies low: the 49 modes of Level 3 with a defect above 5 percent read 69.4 to 70.9 (true ε times
one minus the defect), while their true energies reach 108. The reported u therefore falls short of the true share. At
Level 3 the true share is 0.99999 to 1.0027 times the reported one. Deep share of the calibration probes:

| level | probes with a deep share | largest true deep share | largest true deep share, accepted probes | largest reported deep share | true deep share / reported deep share |
|---|---|---|---|---|---|
| L2 | 0 | 0.0e+00 | 0.0e+00 | 0.0e+00 | none |
| L3 | 84 | 9.7e-04 | 8.6e-05 | 9.4e-04 | [0.98, 1.09] |

The largest deep share of an accepted reading is 2.5e-4 on the Unruh grid (Level 5 registered, magnetic), 5.6e-4 at
depth 1 outside the grid (Level 5 registered, electric) and 2.9e-4 in the cap clock (Level 4 registered, seed 11). A
true energy of k times the double-precision value on every deep mode multiplies S by 1 + (k − 1) times the deep
share. A cap with more faces than its complement holds exactly pure modes. A kick with weight on such a mode has
infinite relative entropy on the cap algebra; its reading is the relative entropy on the resolved subalgebra. The
tables list those caps apart.

## Control with a known answer

Conformally coupled scalar on the finite-element round sphere (R = c = 1). Known answer: S = 2π Σ τ_e E_e with the
light time of the method and the weight term 2π Σ_f A_f cos θ_f /(4 sin α) φ_f² of a field of conformal weight ½.
The gate (`run.py gate`) holds every departure of the accepted control readings below its limit:

| gate check: largest departure from the known answer | readings | value | limit | verdict |
|---|---|---|---|---|
| mesh 3: electric kicks of width 3 to 6 mesh lengths return 2 pi * boost energy | 15 | 0.0220 | 0.035 | pass |
| mesh 3: magnetic kicks of width 3 to 6 mesh lengths return 2 pi * boost energy | 15 | 0.0172 | 0.035 | pass |
| mesh 3: cap clock of resolved shares returns cos(alpha/2) | 8 | 0.0105 | 0.02 | pass |
| mesh 3: temperature bracket of every share holds cos(alpha/2) | 12 | 0.0112 | 0.02 | pass |
| mesh 4: electric kicks of width 3 to 6 mesh lengths return 2 pi * boost energy | 22 | 0.0286 | 0.035 | pass |
| mesh 4: magnetic kicks of width 3 to 6 mesh lengths return 2 pi * boost energy | 23 | 0.0216 | 0.035 | pass |
| mesh 4: electric kicks of width 6 or more mesh lengths return 2 pi * boost energy | 17 | 0.0090 | 0.015 | pass |
| mesh 4: magnetic kicks of width 6 or more mesh lengths return 2 pi * boost energy | 16 | 0.0114 | 0.015 | pass |
| mesh 4: cap clock of resolved shares returns cos(alpha/2) | 8 | 0.0043 | 0.01 | pass |
| mesh 4: temperature bracket of every share holds cos(alpha/2) | 12 | 0.0058 | 0.01 | pass |

At mesh 5 the stored control readings depart by at most 0.0299 (electric) and 0.0228 (magnetic) at widths of 3 to 6
mesh lengths, and 0.0087 and 0.0041 at 6 or more. The verifier holds them to the same limits.

Ratio S / (2π · boost energy) of the accepted control readings, mean ± sd (n) over depth 1.5 to 3 widths:

| coupling | mesh | vertices | width (rad) | width (mesh lengths) | magnetic | electric, canonical boost energy | electric, with the weight term |
|---|---|---|---|---|---|---|---|
| conformal | 3 | 642 | 0.4517 | 2.99 | 1.0004 ± 0.0050 (9) | 1.4330 ± 0.3744 (9) | 1.0045 ± 0.0039 (9) |
| conformal | 4 | 2562 | 0.2259 | 2.99 | 1.0003 ± 0.0064 (15) | 1.2115 ± 0.2347 (14) | 1.0029 ± 0.0037 (14) |
| conformal | 4 | 2562 | 0.4517 | 5.98 | 1.0011 ± 0.0040 (10) | 1.3604 ± 0.3491 (11) | 1.0018 ± 0.0019 (11) |
| conformal | 5 | 10242 | 0.1129 | 2.99 | 1.0044 ± 0.0038 (6) | 1.0880 ± 0.0498 (6) | 1.0021 ± 0.0073 (6) |
| conformal | 5 | 10242 | 0.2259 | 5.98 | 0.9990 ± 0.0009 (8) | 1.1983 ± 0.2224 (7) | 0.9998 ± 0.0011 (7) |
| conformal | 5 | 10242 | 0.4517 | 11.96 | 1.0001 ± 0.0009 (5) | 1.3818 ± 0.3743 (5) | 1.0003 ± 0.0005 (5) |
| minimal | 4 | 2562 | 0.2259 | 2.99 | 0.9950 ± 0.0074 (15) | 1.0467 ± 0.0350 (14) | 0.9640 ± 0.0346 (14) |
| minimal | 4 | 2562 | 0.4517 | 5.98 | 0.9933 ± 0.0058 (10) | 1.0310 ± 0.0312 (11) | 0.9455 ± 0.0403 (11) |
| minimal | 5 | 10242 | 0.1129 | 2.99 | 1.0025 ± 0.0050 (6) | 1.0516 ± 0.0362 (6) | 0.9867 ± 0.0209 (6) |
| minimal | 5 | 10242 | 0.2259 | 5.98 | 0.9940 ± 0.0026 (8) | 1.0425 ± 0.0336 (7) | 0.9610 ± 0.0342 (7) |
| minimal | 5 | 10242 | 0.4517 | 11.96 | 0.9921 ± 0.0028 (5) | 1.0312 ± 0.0339 (5) | 0.9426 ± 0.0446 (5) |

Cap clock of the control (section "Cap clock against share" defines the readings):

| coupling | mesh | reading | share 0.2 | 0.3 | 0.4 | 0.5 | 0.6 | 0.7 |
|---|---|---|---|---|---|---|---|---|
| conformal | 3 | β form: resolved / centres | 2/2 | 2/2 | 2/2 | 2/2 | 0/2 | 0/2 |
| conformal | 3 | β form: q / predicted | 0.9916 ± 0.0030 | 0.9964 ± 0.0037 | 0.9993 ± 0.0055 | 0.9968 ± 0.0024 | none | none |
| conformal | 3 | temperature bracket / predicted | [0.9952, 0.9989] | [0.9987, 1.0042] | [0.9965, 1.0066] | [0.9960, 1.0023] | [0.9917, 0.9954] | [0.9888, 0.9958] |
| conformal | 3 | truncating reader / predicted | 0.9838 | 0.9647 | 0.9303 | 0.8732 | 0.8202 | 0.7519 |
| conformal | 4 | β form: resolved / centres | 2/2 | 2/2 | 2/2 | 2/2 | 0/2 | 0/2 |
| conformal | 4 | β form: q / predicted | 1.0007 ± 0.0031 | 0.9969 ± 0.0016 | 0.9985 ± 0.0026 | 0.9992 ± 0.0005 | none | none |
| conformal | 4 | temperature bracket / predicted | [0.9997, 1.0048] | [0.9970, 0.9992] | [0.9973, 1.0009] | [0.9990, 1.0003] | [0.9963, 1.0014] | [0.9942, 1.0022] |
| conformal | 4 | truncating reader / predicted | 0.9866 | 0.9619 | 0.9385 | 0.8951 | 0.8549 | 0.7801 |
| minimal | 4 | β form: resolved / centres | 2/2 | 2/2 | 2/2 | 2/2 | 0/2 | 0/2 |
| minimal | 4 | β form: q / predicted | 1.0115 ± 0.0031 | 1.0079 ± 0.0016 | 1.0087 ± 0.0026 | 1.0076 ± 0.0007 | none | none |
| minimal | 4 | temperature bracket / predicted | [1.0110, 1.0161] | [1.0085, 1.0108] | [1.0078, 1.0114] | [1.0072, 1.0088] | [1.0024, 1.0073] | [0.9971, 1.0047] |
| minimal | 4 | truncating reader / predicted | 0.9984 | 0.9748 | 0.9516 | 0.9082 | 0.8681 | 0.7939 |

The reader returns the known answer of the conformal control within 3.0 percent at widths of 3 to 6 mesh lengths and
1.1 percent at 6 or more, with mean ratios between 0.9990 and 1.0045. The minimal control is the same reader on the
field of the screen in the continuum: its magnetic ratio is 1 within 0.8 percent in the mean, and its electric ratio
exceeds 1. A reader that drops the modes beyond the literal window returns 0.75 (mesh 3) and 0.78 (mesh 4) of the known
cap clock at share 0.7. The verifier holds this as a negative control. It also tests monotonicity on the control: the
observer of differences of φ reads no more relative entropy than the observer of every φ, and both read a flux kick
alike to 1e-3.

## Readings

### Entropy of caps

S_q(α) is the entropy of the records of the cap observer given its central flux. Nine angles from 0.2 to π/2, three
centres (one at a pentagon, two generic). Fit S = η_s n + c₀ over all caps of a chart, n the number of seams that
cross the edge. Edge length: one seam crosses a face side of length 0.62040 (hexagon area 1). Light passes it in
0.62040 (R/c) / (R h) field steps, so one seam stands for that many c·ticks of edge length (column 7). Uncertainties:
standard error of the fit, and the scatter of η_s over the three centres. The fit constants are diagnostics of the
computation.

| chart | caps | η_s (nats per seam) | scatter of η_s over centres | c₀ | rms residual | seam in c·ticks | η (nats per c·tick) | log coefficient | η_s, one-step pair |
|---|---|---|---|---|---|---|---|---|---|
| L3_full | 27 | 0.03045 ± 0.00044 | 0.00052 | -0.388 ± 0.030 | 0.058 | 1.4187 | 0.02146 ± 0.00031 | -0.16 ± 0.08 | 0.03953 ± 0.00049 |
| L3_registered | 27 | 0.01796 ± 0.00072 | 0.00073 | -0.269 ± 0.056 | 0.105 | 1.1061 | 0.01624 ± 0.00065 | 0.01 ± 0.17 | 0.02278 ± 0.00109 |
| L4_full | 27 | 0.03179 ± 0.00036 | 0.00099 | -0.490 ± 0.050 | 0.095 | 1.4158 | 0.02245 ± 0.00026 | -0.14 ± 0.15 | 0.04068 ± 0.00041 |
| L4_registered | 27 | 0.02224 ± 0.00066 | 0.00067 | -0.565 ± 0.101 | 0.192 | 1.1267 | 0.01974 ± 0.00058 | -0.55 ± 0.26 | 0.02801 ± 0.00086 |
| L4_registered_s11 | 27 | 0.02192 ± 0.00041 | 0.00041 | -0.552 ± 0.063 | 0.113 | 1.1253 | 0.01948 ± 0.00036 | -0.41 ± 0.17 | 0.02752 ± 0.00056 |
| L4_registered_s12 | 27 | 0.02271 ± 0.00036 | 0.00011 | -0.613 ± 0.056 | 0.101 | 1.1344 | 0.02001 ± 0.00032 | -0.41 ± 0.16 | 0.02860 ± 0.00049 |
| L5_full | 27 | 0.03244 ± 0.00036 | 0.00122 | -0.602 ± 0.100 | 0.188 | 1.4151 | 0.02292 ± 0.00026 | -0.07 ± 0.32 | 0.04129 ± 0.00041 |
| L5_registered | 27 | 0.02169 ± 0.00035 | 0.00072 | -0.416 ± 0.107 | 0.200 | 1.1274 | 0.01924 ± 0.00031 | 0.49 ± 0.35 | 0.02689 ± 0.00050 |

One fit over the levels of a chart family (registered seed), S = η_s n + b log n + c₀. Uncertainties: standard error
of the fit; the values by centre show the scatter.

| charts | levels | caps | η_s (nats per seam) | η_s by centre (generic_1, generic_2, pentagon) | b | b by centre | c₀ | rms residual |
|---|---|---|---|---|---|---|---|---|
| fully enrolled | 3, 4, 5 | 81 | 0.03298 ± 0.00035 | 0.03267, 0.03218, 0.03471 | -0.128 ± 0.047 | -0.111, -0.091, -0.237 | -0.04 ± 0.17 | 0.123 |
| registered | 3, 4, 5 | 81 | 0.02273 ± 0.00047 | 0.02182, 0.02261, 0.02375 | -0.119 ± 0.069 | -0.007, -0.131, -0.208 | -0.07 ± 0.27 | 0.180 |

Mutual information of two caps of angle 0.3 whose centres lie 0.9 and 1.5 rad apart: quantum part
S(A) + S(B) − S(A ∪ B) given both central fluxes, classical part −½ log(1 − ρ²) of the two central fluxes. `tables.py`
prints both parts for every chart.

- **Area law.** On every chart the entropy that a cap observer reads grows in proportion to the seams across its edge.
  Fully enrolled: η_s = 0.0305, 0.0318, 0.0324 nats per seam at Levels 3, 4, 5. The steps between levels, 0.00134 and
  0.00065, halve. The fit over the three levels with a logarithm gives η_s = 0.0330 ± 0.0003; the three centres give
  0.0327, 0.0322 and 0.0347. Registered: η_s = 0.0180, 0.0222, 0.0217 at Levels 3, 4, 5, and 0.0227 ± 0.0005 over the
  three levels (centres 0.0218, 0.0226, 0.0237).
- **Scatter.** On the fully enrolled charts the sd of η_s over the three centres is 1.7, 3.1 and 3.8 percent of η_s at
  Levels 3, 4, 5, and the three values span 3.4, 6.1 and 7.2 percent. The count of seams per unit length depends on
  the direction of the edge in the lattice. At Level 5 the caps centred on a pentagon with α = 1.23, 1.40 and 1.57 share
  one edge of 330 seams and hold 3,496, 4,321 and 5,126 faces. Their entropies are 10.5667, 10.5658 and 10.5659. The
  entropy follows the edge; the size of the cap changes it by 1e-3.
- **Offset and logarithm.** c₀ is negative on every chart: −0.39, −0.49, −0.60 (fully enrolled). From level to level n
  doubles at a fixed cap angle, and c₀ falls by 0.10 and 0.11, as a term b log n with b = −0.15 does (0.10 / log 2).
  The fit over the three levels gives b = −0.13 ± 0.05; the three centres give −0.11, −0.09 and −0.24. The fit with a
  logarithm inside one chart gives b = −0.16 ± 0.08, −0.14 ± 0.15, −0.07 ± 0.32. One chart alone does not resolve the
  term. Registered: b = −0.12 ± 0.07 over the levels (centres −0.01, −0.13, −0.21), and 0.01 ± 0.17, −0.55 ± 0.26 and
  0.49 ± 0.35 inside one chart.
- **Per c·tick.** η = 0.0215, 0.0225, 0.0229 nats per c·tick of edge length (fully enrolled) and 0.0162, 0.0197,
  0.0192 (registered).
- **Canonical pair.** The records of one step (q̄, Φ) give 1.24 to 1.30 times the slope of the pair (q, Φ̄). The two
  pairs differ in the layer of faces at the edge.
- **Complement.** S of a cap equals S of its complement to between 7e-12 and 4e-10.
- **Mutual information.** Two caps of angle 0.3 share 3.9e-3 nats at 0.9 rad and 1.3e-4 nats at 1.5 rad (Level 5,
  fully enrolled). The ratio is 30 to 32 on the fully enrolled charts. The values fall by 6 and 10 percent per level at
  0.9 rad, so the readings of Level 5 are no limit of the refinement.

### Unruh relation

Grid: α ∈ {0.4, 0.7, 1.0, π/2}, w ∈ {3, 6, 12} lattice lengths, depth δ/w ∈ {1.5, 2, 3}, three centres, both kicks.
A cell exists when the probe centre lies between the cap centre and the edge. Ratio = S / (2π · boost energy),
mean ± sd over the accepted readings. "Scatter over centres" is the mean over cells of the sd over the three centres.

| chart | magnetic: accepted / grid | magnetic, sky light time | magnetic, local light time | range | scatter over centres | electric: accepted / grid | electric, sky | electric, local | range | electric, local, with the weight term |
|---|---|---|---|---|---|---|---|---|---|---|
| L3_full | 19/21 | 0.9983 ± 0.0214 | 1.0015 ± 0.0157 | 0.975 to 1.033 | 0.0141 | 14/21 | 1.0317 ± 0.0263 | 1.0331 ± 0.0256 | 0.998 to 1.074 | 0.9404 ± 0.0253 |
| L3_registered | 12/21 | 1.0297 ± 0.0781 | 1.0366 ± 0.0764 | 0.950 to 1.246 | 0.0523 | 9/21 | 1.0920 ± 0.0669 | 1.1011 ± 0.0681 | 1.011 to 1.229 | 0.9695 ± 0.0426 |
| L4_full | 42/51 | 0.9883 ± 0.0184 | 0.9973 ± 0.0131 | 0.967 to 1.022 | 0.0104 | 35/51 | 1.0424 ± 0.0469 | 1.0467 ± 0.0400 | 0.985 to 1.127 | 0.9599 ± 0.0401 |
| L4_registered | 23/51 | 0.9788 ± 0.0354 | 1.0002 ± 0.0292 | 0.953 to 1.085 | 0.0207 | 3/51 | 1.0816 ± 0.0954 | 1.1169 ± 0.0539 | 1.073 to 1.177 | 0.9821 ± 0.0180 |
| L4_registered_s11 | 29/51 | 1.0018 ± 0.0471 | 1.0151 ± 0.0352 | 0.980 to 1.157 | 0.0251 | 5/51 | 1.0815 ± 0.0820 | 1.0834 ± 0.0770 | 1.012 to 1.214 | 0.9491 ± 0.0544 |
| L4_registered_s12 | 25/51 | 0.9737 ± 0.0636 | 1.0106 ± 0.0454 | 0.907 to 1.077 | 0.0352 | 5/51 | 1.0155 ± 0.0847 | 1.0454 ± 0.0617 | 0.991 to 1.136 | 0.9276 ± 0.0381 |
| L5_full | 57/84 | 0.9903 ± 0.0398 | 0.9955 ± 0.0140 | 0.960 to 1.034 | 0.0115 | 48/84 | 1.0455 ± 0.0561 | 1.0516 ± 0.0422 | 0.959 to 1.136 | 0.9703 ± 0.0411 |
| L5_registered | 38/84 | 0.9989 ± 0.0396 | 1.0075 ± 0.0255 | 0.980 to 1.085 | 0.0139 | 1/84 | 1.0778 ± 0.0000 | 1.0696 ± 0.0000 | 1.070 to 1.070 | 0.9220 ± 0.0000 |

Classes of accepted readings (local light time), mean ± sd (n):

| chart | magnetic, u < 1e-4 | electric, u < 1e-4 | magnetic, literal rule | electric, literal rule | accepted in caps with exactly pure modes (magnetic, electric) | magnetic without those caps | electric without those caps | largest deep share accepted (magnetic, electric) |
|---|---|---|---|---|---|---|---|---|
| L3_full | 1.0018 ± 0.0162 (12) | 1.0343 ± 0.0262 (9) | 1.0105 ± 0.0242 (3) | 1.0296 ± 0.0109 (4) | 4, 3 | 1.0025 ± 0.0143 (15) | 1.0304 ± 0.0250 (11) | 1.3e-05, 2.0e-05 |
| L3_registered | 1.0494 ± 0.0783 (9) | 1.1011 ± 0.0681 (9) | 1.0567 ± 0.0466 (2) | 1.1183 ± 0.0000 (1) | 1, 0 | 1.0330 ± 0.0791 (11) | 1.1011 ± 0.0681 (9) | 1.4e-04, 0.0e+00 |
| L4_full | 0.9969 ± 0.0128 (28) | 1.0443 ± 0.0431 (19) | 0.9951 ± 0.0148 (6) | 1.0296 ± 0.0292 (6) | 5, 3 | 0.9977 ± 0.0120 (37) | 1.0476 ± 0.0407 (32) | 2.0e-05, 5.8e-05 |
| L4_registered | 1.0160 ± 0.0359 (6) | 1.1169 ± 0.0539 (3) | 1.0207 ± 0.0381 (5) | none | 2, 0 | 1.0003 ± 0.0306 (21) | 1.1169 ± 0.0539 (3) | 7.6e-05, 0.0e+00 |
| L4_registered_s11 | 1.0223 ± 0.0494 (11) | 1.1153 ± 0.0866 (3) | 1.0228 ± 0.0234 (5) | 1.0657 ± 0.0153 (2) | 0, 0 | 1.0151 ± 0.0352 (29) | 1.0834 ± 0.0770 (5) | 2.4e-04, 9.8e-06 |
| L4_registered_s12 | 1.0125 ± 0.0562 (7) | 1.0693 ± 0.0731 (3) | 1.0188 ± 0.0588 (6) | 0.9913 ± 0.0000 (1) | 1, 0 | 1.0109 ± 0.0463 (24) | 1.0454 ± 0.0617 (5) | 2.5e-04, 9.4e-05 |
| L5_full | 0.9955 ± 0.0130 (33) | 1.0508 ± 0.0478 (27) | 0.9916 ± 0.0180 (6) | 1.0175 ± 0.0257 (6) | 4, 3 | 0.9961 ± 0.0133 (53) | 1.0533 ± 0.0411 (45) | 2.6e-05, 7.1e-05 |
| L5_registered | 0.9964 ± 0.0224 (11) | none | 1.0027 ± 0.0293 (6) | none | 8, 0 | 1.0095 ± 0.0280 (30) | 1.0696 ± 0.0000 (1) | 2.5e-04, 2.4e-04 |

By depth. Charts: local light time. Control: the round sphere of the same field (minimal coupling, mesh 5), sky light
time. Depth 1 lies outside the grid. `tables.py` adds the other controls, the magnetic readings of the controls and
the electric readings with the weight term.

| kick | source | depth 1 | depth 1.5 | depth 2 | depth 3 |
|---|---|---|---|---|---|
| magnetic | L3_full | 1.0086 ± 0.0270 (15) | 1.0040 ± 0.0165 (12) | 1.0010 ± 0.0117 (6) | 0.9750 ± 0.0000 (1) |
| magnetic | L4_full | 1.0013 ± 0.0174 (27) | 0.9999 ± 0.0135 (24) | 0.9955 ± 0.0104 (12) | 0.9902 ± 0.0155 (6) |
| magnetic | L5_full | 0.9965 ± 0.0188 (33) | 0.9947 ± 0.0145 (31) | 0.9954 ± 0.0118 (19) | 0.9991 ± 0.0185 (7) |
| electric | L3_full | 1.0980 ± 0.0523 (15) | 1.0406 ± 0.0243 (10) | 1.0142 ± 0.0198 (4) | none |
| electric | L4_full | 1.1042 ± 0.0619 (27) | 1.0540 ± 0.0427 (21) | 1.0445 ± 0.0345 (10) | 1.0146 ± 0.0256 (4) |
| electric | L5_full | 1.1038 ± 0.0634 (33) | 1.0613 ± 0.0470 (26) | 1.0504 ± 0.0324 (15) | 1.0183 ± 0.0245 (7) |
| electric | control minimal, mesh 5 | 1.0890 ± 0.0498 (11) | 1.0527 ± 0.0371 (9) | 1.0435 ± 0.0255 (6) | 1.0092 ± 0.0168 (3) |

Accepted / all readings per cap angle and depth (the window in depth over width; `tables.py` adds the registered
charts of Levels 3 and 4):

| chart | kick | α = 0.40 | α = 0.70 | α = 1.00 | α = 1.57 |
|---|---|---|---|---|---|
| L3_full | magnetic |  | 1.5: 3/3 | 1.5: 3/3; 2: 3/3 | 1.5: 6/6; 2: 3/3; 3: 1/3 |
| L3_full | electric |  | 1.5: 3/3 | 1.5: 3/3; 2: 3/3 | 1.5: 4/6; 2: 1/3; 3: 0/3 |
| L4_full | magnetic | 1.5: 3/3 | 1.5: 6/6; 2: 3/3; 3: 3/3 | 1.5: 6/6; 2: 6/6; 3: 2/3 | 1.5: 9/9; 2: 3/6; 3: 1/6 |
| L4_full | electric | 1.5: 3/3 | 1.5: 6/6; 2: 3/3; 3: 3/3 | 1.5: 6/6; 2: 6/6; 3: 1/3 | 1.5: 6/9; 2: 1/6; 3: 0/6 |
| L5_full | magnetic | 1.5: 6/6; 2: 3/3; 3: 3/3 | 1.5: 9/9; 2: 6/6; 3: 3/6 | 1.5: 9/9; 2: 7/9; 3: 1/6 | 1.5: 7/9; 2: 3/9; 3: 0/9 |
| L5_full | electric | 1.5: 6/6; 2: 3/3; 3: 3/3 | 1.5: 9/9; 2: 5/6; 3: 3/6 | 1.5: 7/9; 2: 6/9; 3: 1/6 | 1.5: 4/9; 2: 1/9; 3: 0/9 |
| L5_registered | magnetic | 1.5: 5/6; 2: 2/3; 3: 2/3 | 1.5: 6/9; 2: 3/6; 3: 3/6 | 1.5: 5/9; 2: 4/9; 3: 0/6 | 1.5: 4/9; 2: 3/9; 3: 1/9 |
| L5_registered | electric | 1.5: 1/6; 2: 0/3; 3: 0/3 | 1.5: 0/9; 2: 0/6; 3: 0/6 | 1.5: 0/9; 2: 0/9; 3: 0/6 | 1.5: 0/9; 2: 0/9; 3: 0/9 |

Trend with level at fixed width in lattice lengths, fully enrolled, all accepted readings:

| width | level | magnetic, sky | magnetic, local | electric, sky | electric, local | electric, local with weight |
|---|---|---|---|---|---|---|
| 3 | L3 | 0.9988 ± 0.0234 (16) | 1.0026 ± 0.0168 (16) | 1.0370 ± 0.0274 (11) | 1.0386 ± 0.0264 (11) | 0.9380 ± 0.0284 (11) |
| 3 | L4 | 0.9877 ± 0.0197 (23) | 1.0008 ± 0.0142 (23) | 1.0563 ± 0.0521 (21) | 1.0621 ± 0.0393 (21) | 0.9773 ± 0.0367 (21) |
| 3 | L5 | 1.0044 ± 0.0598 (20) | 0.9974 ± 0.0188 (20) | 1.0570 ± 0.0690 (16) | 1.0633 ± 0.0450 (16) | 0.9936 ± 0.0257 (16) |
| 6 | L3 | 0.9958 ± 0.0024 (3) | 0.9958 ± 0.0066 (3) | 1.0123 ± 0.0042 (3) | 1.0129 ± 0.0005 (3) | 0.9491 ± 0.0007 (3) |
| 6 | L4 | 0.9879 ± 0.0184 (16) | 0.9928 ± 0.0110 (16) | 1.0259 ± 0.0306 (11) | 1.0283 ± 0.0316 (11) | 0.9313 ± 0.0336 (11) |
| 6 | L5 | 0.9810 ± 0.0205 (22) | 0.9959 ± 0.0120 (22) | 1.0486 ± 0.0538 (21) | 1.0561 ± 0.0402 (21) | 0.9736 ± 0.0385 (21) |
| 12 | L4 | 0.9948 ± 0.0026 (3) | 0.9944 ± 0.0103 (3) | 1.0054 ± 0.0007 (3) | 1.0069 ± 0.0070 (3) | 0.9433 ± 0.0073 (3) |
| 12 | L5 | 0.9854 ± 0.0205 (15) | 0.9923 ± 0.0085 (15) | 1.0229 ± 0.0326 (11) | 1.0261 ± 0.0336 (11) | 0.9299 ± 0.0358 (11) |

Trend with level at fixed sky width, with the round-sphere control of the same field (minimal coupling, mesh 5). The
differences chart minus control run over the cells (cap angle, depth) that both resolve:

| sky width (rad) | source | magnetic | magnetic: chart minus round sphere, cell by cell | electric | electric: chart minus round sphere, cell by cell |
|---|---|---|---|---|---|
| 0.1129 | L5 | 0.9974 ± 0.0188 (20) | -0.0044 ± 0.0093 (6) | 1.0633 ± 0.0450 (16) | 0.0174 ± 0.0194 (6) |
| 0.1129 | round sphere, mesh 5 | 1.0025 ± 0.0050 (6) |  | 1.0516 ± 0.0362 (6) |  |
| 0.2259 | L4 | 1.0008 ± 0.0142 (23) | 0.0065 ± 0.0099 (8) | 1.0621 ± 0.0393 (21) | 0.0207 ± 0.0096 (7) |
| 0.2259 | L5 | 0.9959 ± 0.0120 (22) | 0.0023 ± 0.0051 (8) | 1.0561 ± 0.0402 (21) | 0.0154 ± 0.0079 (7) |
| 0.2259 | round sphere, mesh 5 | 0.9940 ± 0.0026 (8) |  | 1.0425 ± 0.0336 (7) |  |
| 0.4517 | L3 | 1.0026 ± 0.0168 (16) | 0.0123 ± 0.0062 (5) | 1.0386 ± 0.0264 (11) | 0.0125 ± 0.0174 (5) |
| 0.4517 | L4 | 0.9928 ± 0.0110 (16) | 0.0024 ± 0.0039 (5) | 1.0283 ± 0.0316 (11) | 0.0049 ± 0.0088 (5) |
| 0.4517 | L5 | 0.9923 ± 0.0085 (15) | 0.0002 ± 0.0035 (5) | 1.0261 ± 0.0336 (11) | 0.0039 ± 0.0069 (5) |
| 0.4517 | round sphere, mesh 5 | 0.9921 ± 0.0028 (5) |  | 1.0312 ± 0.0339 (5) |  |

- **Magnetic kick.** On the fully enrolled charts the relative entropy that the cap observer reads for a flux kick is
  2π times the boost energy of the kick within 0.5 percent in the mean: 1.0015 ± 0.0157, 0.9973 ± 0.0131,
  0.9955 ± 0.0140 at Levels 3, 4, 5 (local light time, sd over the accepted readings). The three centres scatter by
  1.0 to 1.4 percent. With the sky light time the means are 0.9983, 0.9883, 0.9903 and the sd is 1.8 to 4.0 percent.
- **Magnetic departure.** At fixed sky width the charts approach the round-sphere control of the same field. Chart
  minus control, cell by cell: +0.0123 ± 0.0062, +0.0024 ± 0.0039, +0.0002 ± 0.0035 at 0.45 rad (Levels 3, 4, 5)
  and +0.0065 ± 0.0099, +0.0023 ± 0.0051 at 0.23 rad (Levels 4, 5). That control reads 0.9921 ± 0.0028 at 0.45 rad
  and 0.9940 ± 0.0026 at 0.23 rad. The conformal control reads 1.0001 ± 0.0009 and 0.9990 ± 0.0009 there. The
  relative entropy of the field of the screen lies 0.6 to 0.8 percent below 2π times the boost energy at these widths.
  The departure belongs to the vacuum of the massless field: in the conformal vacuum the observer of differences reads
  a flux kick as the observer of every φ does, to 1e-3 (a check of `verify.py`). It lies inside the window: the
  readings with u < 1e-4 give 0.9955 ± 0.0130 at Level 5.
- **Trend at fixed lattice width.** Width 3: 1.0026, 1.0008, 0.9974 at Levels 3, 4, 5. Width 6: 0.9958, 0.9928,
  0.9959. Width 12: 0.9944, 0.9923 (Levels 4, 5). The standard errors of these means are 0.2 to 0.6 percent. No step
  between levels exceeds the standard error of the difference.
- **Electric kick.** The relative entropy for a bump of q exceeds 2π times the canonical boost energy by 3.3, 4.7
  and 5.2 percent at Levels 3, 4, 5 (sd 2.6 to 4.2 percent). The excess falls with depth: 10, 6, 5 and 2 percent at
  depth 1, 1.5, 2 and 3 widths (Level 5). The round-sphere control of the same field reads 9, 5, 4 and 1 percent.
  Chart minus control, cell by cell: +0.0125 ± 0.0174, +0.0049 ± 0.0088, +0.0039 ± 0.0069 at 0.45 rad (Levels 3,
  4, 5); +0.0207 ± 0.0096, +0.0154 ± 0.0079 at 0.23 rad (Levels 4, 5); +0.0174 ± 0.0194 at 0.11 rad (Level 5). The
  excess is a departure inside the window: the readings with u < 1e-4 give 1.0508 ± 0.0478 at Level 5. At lattice
  width 3 it reads 1.039, 1.062, 1.063 at Levels 3, 4, 5 and shows no fall with level.
- **Standing of the electric prediction.** The cap observer holds differences of q. The canonical boost energy of a
  bump of q is no closed prediction for these records. In a conformal vacuum the observer of every φ reads 2π times
  the boost energy plus the weight term (control: 1.0003 ± 0.0005 at 12 mesh lengths). The observer of differences
  reads less, by monotonicity, which the verifier checks on the conformal control at mesh 3. With the weight term
  about the mean of q over the cap the charts read 0.940, 0.960, 0.970 of that sum at Levels 3, 4, 5. The mean
  electric reading lies between the two anchors on every fully enrolled chart.
- **Unresolved cells.** A kick at depth 3 widths in the hemisphere is unresolved at every level: 1 of 3, 1 of 6
  and 0 of 9 magnetic readings are accepted at Levels 3, 4, 5. These cells enter no ratio.
- **Registered charts.** Magnetic: 1.0366 ± 0.0764 (Level 3), 1.0002 ± 0.0292 (Level 4), 1.0151 ± 0.0352 and
  1.0106 ± 0.0454 (seeds 11, 12), 1.0075 ± 0.0255 (Level 5). Electric: 9 of 21 readings accepted at Level 3, 3 to 5
  of 51 at Level 4 and 1 of 84 at Level 5, all in caps of angle 1.0 or less. The mean magnetic ratio scatters over the
  three seeds of Level 4 by 0.0076 (local light time) and 0.0150 (sky light time). At 0.11 rad the Level 5 registered
  chart reads 1.040 ± 0.034 (6 readings), 0.040 ± 0.014 above the round-sphere control on 3 common cells.

### First law

Two families of global states act on one ℓ = 1 mode: a thermal admixture (both quadratures gain variance t) and a
squeeze (factor e^(2t) in q, e^(−2t) in the flux). The cap observer compares δS with δ⟨K⟩ = ½ Tr(k δσ). Steps
t = 1e-2 to 1e-5. Order: slope of log|δS − δ⟨K⟩| against log t over t ≥ 1e-4. `tables.py` adds the registered
charts of Levels 3 and 4.

| chart | α | faces | family | order of δS − δ⟨K⟩ in t | (δS − δ⟨K⟩) / t² at t = 1e-2, 1e-3, 1e-4, 1e-5 | |δS − δ⟨K⟩| / |δS| at t = 1e-5 |
|---|---|---|---|---|---|---|
| L3_full | 0.4 | 25 | thermal | 1.999 | -0.00075, -0.00076, -0.00076, -0.00052 | 6.1e-07 |
| L3_full | 0.4 | 25 | squeeze | 2.004 | -0.00173, -0.00170, -0.00169, -0.00166 | 4.9e-07 |
| L3_full | 0.7 | 74 | thermal | 1.986 | -0.04019, -0.04271, -0.04307, -0.04270 | 5.2e-06 |
| L3_full | 0.7 | 74 | squeeze | 2.004 | -0.04057, -0.03990, -0.03983, -0.04035 | 2.5e-06 |
| L4_full | 0.4 | 101 | thermal | 1.998 | -0.00084, -0.00085, -0.00085, 0.00019 | 1.4e-07 |
| L4_full | 0.4 | 101 | squeeze | 2.005 | -0.00189, -0.00185, -0.00184, -0.00024 | 6.7e-08 |
| L4_full | 0.7 | 302 | thermal | 1.983 | -0.04587, -0.04919, -0.04979, -0.05162 | 5.0e-06 |
| L4_full | 0.7 | 302 | squeeze | 2.003 | -0.04145, -0.04076, -0.04074, -0.04163 | 2.6e-06 |
| L5_full | 0.4 | 397 | thermal | 1.991 | -0.00090, -0.00090, -0.00094, -0.00573 | 3.4e-06 |
| L5_full | 0.4 | 397 | squeeze | 2.001 | -0.00181, -0.00178, -0.00181, -0.00119 | 3.3e-07 |
| L5_registered | 0.4 | 274 | thermal | 1.995 | -0.00104, -0.00104, -0.00107, -0.00685 | 3.9e-06 |
| L5_registered | 0.4 | 274 | squeeze | 2.001 | -0.00180, -0.00177, -0.00180, -0.00126 | 3.5e-07 |

δS − δ⟨K⟩ falls as t² on all eight charts: the orders lie between 1.981 and 2.005. At t = 1e-5 the cap observer's δS
and δ⟨K⟩ agree to between 7e-8 and 7e-6 of δS. Level 5 holds the cap of α = 0.4 only.

### Cap clock against share

Probe: a flux dipole of Gaussian width 0.4 α_e at the cap centre, tapered to zero at the edge. β form: the modular
energy of the probe per unit energy against 2π times the light time; q = cos(α_e/2) · (2π · boost energy) / S.
Temperature form: uᵀ k_p⁻¹ u for the matching test profile; unresolved modes add at most their weight over 47.44, so
the form carries a rigorous bracket at every share. Flat disc of equal area: its light time at the centre is
cos(α/2) times that of the cap, so the predicted clock ratio is q = cos(α/2) = √(1 − share). The bracket rows give
the lowest lower end and the highest upper end over the centres; their width holds the scatter over centres. The
row "widest bracket of one centre" is the part that unresolved modes leave open. The last row is a reader that drops
every mode with ν − ½ < 1e-11.

Level 4, fully enrolled (`tables.py` prints every chart):

| reading | share 0.2 | share 0.3 | share 0.4 | share 0.5 | share 0.6 | share 0.7 |
|---|---|---|---|---|---|---|
| q predicted | 0.8944 | 0.8364 | 0.7736 | 0.7066 | 0.6337 | 0.5481 |
| faces of the cap, per centre | 496, 518, 519 | 786, 767, 760 | 1051, 1024, 1018 | 1286, 1281, 1281 | 1511, 1538, 1544 | 1776, 1795, 1802 |
| exactly pure modes, per centre | 0, 0, 0 | 0, 0, 0 | 0, 0, 0 | 10, 0, 0 | 460, 514, 526 | 990, 1028, 1042 |
| β form: accepted / centres | 3/3 | 3/3 | 3/3 | 3/3 | 0/3 | 0/3 |
| largest unresolved share u | 8.8e-05 | 2.1e-04 | 4.6e-04 | 9.0e-04 | 3.0e-03 | 1.0e-02 |
| literal share, range over centres | 0.05 to 0.06 | 0.09 to 0.12 | 0.07 to 0.09 | 0.08 to 0.15 | 0.16 to 0.19 | 0.37 to 0.41 |
| largest deep share | 3.4e-07 | 3.6e-06 | 6.5e-06 | 4.2e-05 | 2.2e-04 | 8.1e-04 |
| β form: q (sky light time) | 0.8966 ± 0.0213 | 0.8427 ± 0.0055 | 0.7800 ± 0.0011 | 0.7117 ± 0.0062 | none | none |
| β form: q / predicted (sky) | 1.0024 ± 0.0240 | 1.0075 ± 0.0070 | 1.0083 ± 0.0025 | 1.0072 ± 0.0100 | none | none |
| β form: q / predicted (local) | 1.0062 ± 0.0102 | 1.0070 ± 0.0043 | 1.0028 ± 0.0084 | 1.0046 ± 0.0275 | none | none |
| temperature bracket / predicted (sky) | [0.9821, 1.0372] | [1.0003, 1.0168] | [1.0089, 1.0116] | [1.0030, 1.0187] | [0.9960, 1.0228] | [0.9924, 1.0109] |
| widest bracket of one centre / predicted | 0.0000 | 0.0001 | 0.0003 | 0.0005 | 0.0016 | 0.0046 |
| temperature bracket / predicted (local) | [0.9949, 1.0136] | [1.0005, 1.0086] | [0.9964, 1.0159] | [0.9895, 1.0330] | [0.9889, 1.0294] | [0.9897, 1.0094] |
| truncating reader / predicted | 0.9761 ± 0.0368 | 0.9566 ± 0.0064 | 0.9692 ± 0.0080 | 0.9508 ± 0.0285 | 0.9035 ± 0.0259 | 0.7400 ± 0.0162 |

- **Resolved shares.** β form, Level 4, fully enrolled: shares 0.2 to 0.5 are resolved at all three centres
  (u ≤ 9.0e-4). Shares 0.6 and 0.7 are unresolved (u up to 3.0e-3 and 1.0e-2). Level 3: shares 0.2 to 0.4, and one
  centre of three at 0.5. Level 5 (one centre, both charts): shares 0.2 to 0.4. Registered Level 3: share 0.2 at three
  centres and 0.3 at two. Registered Level 4: no share at the registered seed; one or two centres of three at shares
  0.2 to 0.4 (seed 11); one centre at shares 0.2 to 0.5 (seed 12). Under the literal rule no share is resolved on any
  chart (literal shares 0.01 to 0.41).
- **Temperature form.** It brackets the clock at every share. The bracket of one centre is at most 0.0046 wide on
  the Level 4 fully enrolled chart (share 0.7) and 0.0060 at Level 3.
- **Reading.** Level 4, fully enrolled: q / predicted = 1.0024 ± 0.0240, 1.0075 ± 0.0070, 1.0083 ± 0.0025 and
  1.0072 ± 0.0100 at shares 0.2 to 0.5 (sd over three centres). The cap clock follows cos(α/2) = √(1 − share) within
  1 percent in the mean at these shares. At shares 0.6 and 0.7 the brackets over the centres, [0.9960, 1.0228] and
  [0.9924, 1.0109], hold the prediction.
- **Departure.** The mean lies 0.2 to 0.8 percent above the prediction at shares 0.2 to 0.5. The round-sphere
  control of the same field (mesh 4) reads 1.0115, 1.0079, 1.0087, 1.0076 there. The conformal control (mesh 4) reads
  1.0007, 0.9969, 0.9985, 0.9992. The excess of 0.8 percent belongs to the vacuum of the massless field. It does not
  grow with the share: the brackets of the minimal control at shares 0.6 and 0.7 are [1.0024, 1.0073] and
  [0.9971, 1.0047].
- **Truncating reader.** A reader that drops the modes beyond the literal window returns 0.951, 0.904 and 0.740 of the
  prediction at shares 0.5, 0.6 and 0.7 on the same chart. On the conformal control at mesh 4, whose clock is the
  prediction, it returns 0.895, 0.855 and 0.780. Its fall is the precision floor of that reader. The window holds no
  departure of that size at any share up to 0.7.
- **Level 3.** Fully enrolled: q / predicted = 1.0009, 1.0117, 1.0081 (sky light time) at shares 0.2 to 0.4 and
  1.0171 at 0.5 (one centre); the brackets at shares 0.6 and 0.7 are [0.9875, 1.0137] and [0.9910, 1.0066].
- **Level 5.** One centre. Fully enrolled, shares 0.2 to 0.4: q / predicted = 0.9882, 1.0004, 1.0039 (sky light time)
  and 1.0046, 1.0061, 0.9962 (local); the brackets at shares 0.5 and 0.6 are [1.0012, 1.0020] and [0.9955, 0.9973].
  Registered: 0.9997, 1.0111, 1.0050 (sky) and 0.9899, 0.9987, 0.9900 (local) at shares 0.2 to 0.4; the brackets at
  shares 0.5, 0.6 and 0.7 are [0.9991, 0.9999], [0.9955, 0.9968] and [0.9900, 0.9960].
- **Registered Level 4.** The brackets over the centres hold the prediction at shares 0.4 to 0.7 on the registered
  seed and lie up to 7 percent below it at share 0.2 and up to 4 percent at share 0.3.

### Refinement of fixed observables

Bumps of sky width 0.3 at directions fixed by three landmark pentagons. Φ(g) = Σ_f g_f Φ̄_f.
q(g) = Σ_f A_f g_f q_f / Σ_f A_f g_f. g₀ sits at the centre generic_2, g₁ at generic_1, g₂ 0.8 rad from g₁. An
observer holding the faces under a bump reads these observables. Units: R²/(R/c) for Φ², (R/c)/R² for q². Dense
readings at Levels 3 to 5, Lanczos on the sparse operator at Level 6. Fully enrolled (`tables.py` adds the registered
charts):

| level | kind | ⟨Φ(g₀)²⟩ (R/c) / R² | ⟨(q(g₁) − q(g₂))²⟩ R² / (R/c) | ⟨Φ(g₁) Φ(g₂)⟩ (R/c) / R² | normalised cross |
|---|---|---|---|---|---|
| L3 | dense | 0.3766783 | 0.2587933 | -0.0251370 | -0.0619775 |
| L4 | dense | 0.3818520 | 0.2568923 | -0.0262027 | -0.0637775 |
| L5 | dense | 0.3831920 | 0.2564099 | -0.0264704 | -0.0642207 |
| L6 | Lanczos | 0.3835315 | 0.2562880 | -0.0265370 | -0.0643303 |
| L3 to L4 | difference | +0.0051738 | -0.0019010 | -0.0010657 | -0.0018000 |
| L4 to L5 | difference | +0.0013400 | -0.0004824 | -0.0002677 | -0.0004432 |
| L5 to L6 | difference | +0.0003394 | -0.0001220 | -0.0000666 | -0.0001096 |
| round sphere | continuum, continuous time | 0.3992402 | 0.2422957 | -0.0230158 | -0.0576491 |

Dense against Lanczos, largest relative difference: fully enrolled L3 1.3e-07, L4 3.1e-07, L5 6.8e-08; registered
L3 4.1e-08, L4 1.2e-07, L5 1.7e-07.

The flux bump at ten places fixed by the landmark pentagons (fully enrolled):

| level | ⟨Φ(g)²⟩ (R/c) / R² over ten places | range | chart area under the bump / even sky | range | correlation of the two |
|---|---|---|---|---|---|
| L3 | 0.3949 ± 0.0207 | 0.3764 to 0.4288 | 1.0031 ± 0.0323 | 0.9716 to 1.0533 | 0.996 |
| L4 | 0.4001 ± 0.0208 | 0.3816 to 0.4342 | 1.0031 ± 0.0326 | 0.9713 to 1.0539 | 0.996 |
| L5 | 0.4014 ± 0.0208 | 0.3829 to 0.4355 | 1.0031 ± 0.0327 | 0.9712 to 1.0540 | 0.996 |

- **Fully enrolled.** Each difference between levels is 3.86 to 4.06 times smaller than the one before, in all four
  columns: the pattern of second order in the lattice length. The flux variance at g₀ reads 0.3835 at Level 6; the
  round sphere of the same field reads 0.3992. The value depends on the place: over the ten landmark places the flux
  variance ranges from 0.3829 to 0.4355 at Level 5, with mean 0.4014 ± 0.0208, and follows the chart area under the
  bump with correlation 0.996 at every level.
- **Registered.** The registered charts of successive levels come from the settlements of their own levels and are no
  refinements of one another. The flux variance at g₀ reads 0.3579, 0.3976, 0.4016 and 0.3862 at Levels 3 to 6; its
  differences (+0.0397, +0.0040, −0.0154) do not fall with level. The correlation of the ten places with the chart
  area is 0.230, 0.919 and 0.994 at Levels 3, 4 and 5.

### Seed scatter at Level 4, registered charts

Registered seed and seeds 11 and 12, mean ± sd [min, max] (n). R/c and the entropy fit constants are diagnostics of
the computation; the other rows summarise readings of cap observers and of the observers of the bumps. The cap clock
reads 1.0051, 0.9889 and 0.9941 of the prediction at shares 0.2 to 0.4 (local light time, mean of seeds 11 and 12,
which resolve it) and 1.0060 at share 0.5 (seed 12).

| reading | mean ± sd [min, max] (n) |
|---|---|
| R/c (time units) | 8.65624 ± 0.03779 [8.62935, 8.69945] (3) |
| electric ratio, local light time | 1.08190 ± 0.03575 [1.04544, 1.11690] (3) |
| electric ratio, local light time, with the weight term | 0.95294 ± 0.02748 [0.92760, 0.98214] (3) |
| entropy: log coefficient b inside one chart | -0.45574 ± 0.08588 [-0.55490, -0.40571] (3) |
| entropy: c₀ | -0.57700 ± 0.03217 [-0.61338, -0.55228] (3) |
| entropy: η_s (nats per seam) | 0.02229 ± 0.00040 [0.02192, 0.02271] (3) |
| magnetic ratio, local light time | 1.00863 ± 0.00764 [1.00019, 1.01507] (3) |
| magnetic ratio, sky light time | 0.98479 ± 0.01496 [0.97373, 1.00182] (3) |
| ⟨Φ(g₁) Φ(g₂)⟩ (R/c) / R² | -0.02207 ± 0.00339 (3) |
| normalised cross | -0.05302 ± 0.00729 (3) |
| ⟨Φ(g₀)²⟩ (R/c) / R² | 0.40230 ± 0.02229 (3) |
| ⟨(q(g₁) − q(g₂))²⟩ R² / (R/c) | 0.24193 ± 0.00720 (3) |

## Checks

`verify.py` passes 175 checks in its default run and compares every recomputed number with `results.json`.

- **Every stored chart:** Euler number 2 and total area N/2; covariance invariant under one step and X·P = ¼ to 1e-12;
  no cap decided by rounding; cap and complement give the same modes above the floor to 1e-6 and the same entropy; the
  deep share of every reading lies inside its unresolved share.
- **Recomputed:** every Level 3 reading of both charts from the wiring; the conformal control at mesh 3 with its gate;
  a sample of Level 4 on both charts (light radius, three cap entropies, the kicks in one cap); chart counts, light
  radius and refinement readings of Levels 3, 4 and 5 by Lanczos on the sparse operator.
- **Small exact cases:** one mode in a Fock space of 140 levels (⟨x²⟩ = ν, S = ε (dx² + dp²)/2); Level 1 at 60 digits
  (relative entropies to 1e-9, cap entropies to 1e-12).
- **Structure:** the schema of the results; the calibration summaries follow from the stored caps and probes; every fit, table, trend and the seed
  scatter follow from the stored readings; ratios use the readings inside the window only; the stored controls pass
  the gate at meshes 3, 4 and 5; on the conformal control the observer of differences reads no more relative entropy
  than the observer of every φ, and both read a flux kick alike to 1e-3; the LAPACK routines evr and evd give the
  Level 3 hemisphere the same entropy to 1e-10 and the same modular energies above the floor to 1e-6.
- **Negative controls that must fail:** a reader that drops the modes beyond the literal window returns the known cap
  clock at shares 0.6 and 0.7; a regulated zero mode (μ² = 1e-6) leaves the cap entropy at the stored value; a probe
  outside the window is accepted; the vacuum built with unit areas on pentagons is invariant under the step; the
  eigenvalue reader agrees with 60 digits beyond ε = 25 (Levels 2 and 3).

`--deep` recomputes every reading of the Level 4 fully enrolled chart and the Level 6 refinement readings (about three
minutes). `--level5` recomputes a sample of Level 5 with dense algebra (two decompositions on one thread, 4 GB).

## Choices

1. **Reader and acceptance.** A reading is accepted when its share in modes with sine below 1e-10 (ε > 47.44) lies
   below 1e-3. The literal window (modes with ν − ½ < 1e-11) ends at ε = 25.3. It admits 6 of 51 magnetic grid
   readings of the Level 4 fully enrolled chart, 6 of 84 at Level 5, and no reading of the cap clock, and under it the
   eigenvalue reader agrees with 60 digits to 3e-5 only. Every row carries the literal share. The class table of the
   Unruh relation lists the ratios inside the literal rule.
2. **Calibration caps.** They reach 321 faces. The Level 3 hemisphere holds true energies up to 108 and shows where
   double precision fails.
3. **Floor.** 1e-10. The smallest floor that passes at Level 3 is 3e-12. The mirror check of the larger charts reaches
   1.3e-6 at 1e-11 (Level 4 hemisphere) and 4.0e-7 at 3e-11 (Level 5 hemisphere).
4. **Edge angle.** The light time runs to α_e, the mean sky angle of the midpoints of the crossing seams, in place of
   the nominal α. The edge of the cap observer lies on those seams.
5. **Local light time.** It stands beside the sky light time. The sky from the three lowest modes carries the lattice
   unevenly: the local speed of light in sky units varies over the faces with sd 4.6, 6.7 and 7.5 percent at Levels 3,
   4, 5 (fully enrolled; lowest value 0.71 at Level 5). Kernel: 1 lattice length (fully enrolled), 3 (registered).
6. **Columns beside the grid.** Weight term, minimal-coupling control, second canonical pair, depth 1, classes,
   deep share, truncating reader, common cells and ten landmark places stand beside the readings of the grid.
7. **Chart.** The field lives on the largest enrolled component of owners. On the registered charts 2, 7, 14, 17 and
   50 owners lie outside it (Level 3; Level 4 at the registered seed and seeds 11 and 12; Level 5). A gateway that is
   no seam of that component joins the two native faces it separates.
8. **Level 6.** Read by Lanczos on the sparse operator (400 steps, full reorthogonalisation). A dense decomposition of
   40,962 faces needs 13 GB.
9. **Cross correlation.** Read as ⟨Φ(g₁)Φ(g₂)⟩ at 0.8 rad, plain and normalised by the two variances.
10. **Cap clock.** Two forms, the β form and the temperature form. The flat disc enters by the equal-area formula; no
    flat lattice is built.
11. **Level 5 limits.** Cap clock: one centre. On the fully enrolled chart the shares run to 0.6: a cap of share 0.7
    holds about 7,170 faces, above the 6,400 faces whose dense reduction fits in 4 GB. First law: α = 0.4 only. Mirror
    check: the hemisphere only. Mesh-5 control: one centre, no clock, no mirror.
12. **First law.** Both families act on a global ℓ = 1 mode. No mode local to the cap is prepared.
13. **Control.** The control samples the profile with kicks at the grid places and with the clock probe at the cap
    centre. It does not visit every face: a kick on one face lies outside the window deep in a cap. Gate limits:
    0.015 for kicks of width 6 mesh lengths or more, 0.035 for width 3 to 6, 0.02 and 0.01 for the clock at meshes 3
    and 4.
14. **Threads.** One thread for every stored number.
15. **Stored digits.** Rows carry 10 significant digits.
16. **Mutual information.** One pair of cap sizes and two separations: angle 0.3, centres 0.9 and 1.5 rad apart.

## Limits of the reading

1. **Deep modes.** The reported u counts unresolved modes at their double-precision energies, which saturate near 70.
   The true share is larger. The 60-digit calibration covers caps up to 321 faces. Above that size the deep share of
   each row bounds what the precision floor can change: a true energy k times the double-precision value on every deep
   mode multiplies S by 1 + (k − 1) times the deep share.
2. **Exactly pure modes.** A cap with more faces than its complement holds modes that are exactly pure on the lattice.
   A kick with weight on one of them has infinite relative entropy on the cap algebra. The reading of such a cap is
   the relative entropy on the resolved subalgebra, a lower bound; the class table lists those readings apart.
3. **Entropy slope.** It depends on the canonical pair (factor 1.24 to 1.30 between the two pairs of the same state),
   on the level and on the direction of the edge in the lattice. The slope 0.0330 of the fit over levels rests on the
   form η_s n + b log n + c₀ and on three levels; its three centres differ by 8 percent. One chart alone does not
   resolve the logarithm. The fit takes one offset for all cap angles.
4. **Electric kicks.** No closed prediction exists here for the minimally coupled field. The round-sphere control of
   the same field is the only anchor of the electric departure. It holds one centre at mesh 5. Its own error at widths
   of 3 to 6 mesh lengths is 0.2 to 0.5 percent in the mean and 3.0 percent at most (conformal control).
5. **Geometry.** The screen refines to the icosahedral surface with twelve cone points. A sky cap is no round cap of
   that surface. The local light time corrects one radial segment per element (Simpson rule on three points). The
   scatter of the magnetic ratio (1.3 to 1.6 percent) holds that approximation.
6. **Registered charts.** The three lowest modes split by 1.6 to 12 percent, so their sky is no round sphere. Most
   readings at depth 2 and 3 are unresolved. The ratios scatter by 3 to 8 percent.
7. **Seams as edge length.** The fit counts seams. On registered charts joined faces change the length that one seam
   stands for.
8. **Light radius in steps.** R/c in field steps divides by h. The step advances mode k by arcsin(hω_k)/ω_k, longer
   by (hω_k)²/6: 3e-4 for the lowest modes of Level 4, 3e-3 at ω = c/w for kicks of width 3 lattice lengths.
9. **Gate limits.** At meshes 3 and 4 they sit 1.2 to 2.3 times above the observed departures of the control, and at
   mesh 5 1.2 to 3.7 times. No independent estimate of the finite-element error fixes them.
10. **Platform.** Every stored number comes from Accelerate on macOS with one thread. Another BLAS changes the last
    digits of resolved readings and the whole value of deep shares. The verifier compares within the calibrated
    bounds. The recorded runs use Python 3.13.7; Python 3.12.6 parses every file.
11. **Truncating reader.** It drops every mode with ν − ½ < 1e-11 and shows what a reader confined to the literal
    window returns. It is a diagnostic of that reader.
12. **Calibration probes.** Widths 1.5 to 6 lattice lengths at Levels 2 and 3. The grid of Levels 4 and 5 holds
    widths of 12 lattice lengths in caps of up to 5,126 faces.
13. **Mutual information.** It falls with level at fixed sky geometry and reaches no limit at Level 5.
14. **Chart and observers.** The chart is no record of any observer. Every reading here is a statement on the chart of
    the largest enrolled component; owners outside it read nothing of this field.
