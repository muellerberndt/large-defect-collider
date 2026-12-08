# Light on the complete sphere

The instrument in `science/sphere_light/` runs a commissioned field on the complete sphere of N = 20·4^L owners: one
electric reading E per seam and one magnetic reading b per face of the face chart of the enrolled component of observer
0. The chart is built from the wiring and the settlement words of the whole sphere, and no single observer holds it. A
station is an owner that records the E of its own seams and the b of its corner faces after every step. Light names the
waves of this field, and c is the speed of its long waves on the regular screen (Method, Units).

An arrival step, a line of a seam record, a range, a bearing and an angle between two bearings are readings of named
stations on their own seams. An eigenvalue, the torus conductivity, the light sky, a constant fitted over many
stations and every comparison with the layout of the screen are diagnostics of the computation. "n steps" means n steps
of the field. A step count orders the updates of the field and is no time that two stations share. A journal version
counts one observer's own records. The declared schedule takes one step of the field per tick of every station, with
h = 1/3. It is a premise. No clock comparison in this folder measures it. Every comparison of the step counts of two
stations, and every comparison of a step count with a journal version, rests on it. The light sky and the screen have
two directions. They are coordinates of the analysis and no reading of the dimension of space.

## What the stations read

The readings of named stations come first. Each is followed by the diagnostics of the computation that compile it.

- **Arrival of observer 0's pulse.** Every station notes on its own seams the step at which the energy of observer 0's
  kick reaches half its largest value. Against the light-sky angle θ of the station the notes follow
  t = t0 + k (R/c) θ. The slope k is a diagnostic of the computation: for a kick of 6 ticks k is 0.990 to 0.995 on
  Levels 4 to 7 and both enrollments, with a seed scatter of 0.0021 at Level 5 and 0.0014 at Level 6. The arrival rule
  moves k by 0.01: threshold 0.01 gives 0.977 to 0.981 on the regular screens. t0 is the lead of the rule plus 0.04 to
  0.05 R/c. The second term is the mark of the corner of the screen where observer 0's pulse starts.
- **Lines of observer 0's record.** Observer 0 records its own seams after one kick of its corner face. The record holds
  the three step angles of the ℓ = 1 modes as lines, within 0.0005 of its resolution on Levels 1 to 5. The radius
  R/c = √2 / φ̄₁ from the step angles of the spectrum, a diagnostic of the computation, is 25.91 ticks at Level 4 and
  412.56 ticks at Level 8 on the registered seed.
- **Light against the journal.** Each station compares two counts of its own: the step at which the light of observer
  0's kick arrives on its seams and the version at which its journal first holds observer 0's home record. Under the
  declared schedule the light of a kick of width 3 ticks comes first at 94 % to 95 % of the three-seam stations of
  registered Levels 5 to 7, and at under 1 % of the stations of the regular screen from Level 6. As a ratio of two
  fits, a diagnostic of the computation, the front of first receipts moves at 0.84 of light on registered spheres
  (Levels 5 to 7) and at 1.07 of light on the regular screen.
- **Range and bearing.** Observer 0 reads the range of a source station from the arrival step of its kick and the
  bearing from its three seam records. Against the light sky the held-out median error of the range is 1.4 % to 1.7 %
  on regular screens and 7.9 % (Level 4), 2.3 % (Level 5) and 1.6 % (Level 6) on the registered seed. The bearing error
  has a median of 2.4° to 3.1° on regular screens and 10.3°, 6.2° and 4.5° on registered Levels 4, 5 and 6 (kick of 6
  ticks, reader `sky_sides`). The tripod reader `tripod_120` has 25° to 37° on registered spheres. On regular screens
  the floor has two parts: a three-fold lattice term that falls by 1.4 to 2.0 per doubling of the kick width from 6
  ticks on, and a part from the twelve corners that follows the width as an angle, c τ / R.
- **Angle excess.** Three named stations read on their own seams the bearings of each other's pulses and compare the
  sum of their angles with 180°. The excess of one triangle counts the corners of the screen inside it, 60° each. The
  mean over placements, a diagnostic of the computation, is 29.9 ± 4.0, 26.4 ± 2.2 and 26.4 ± 1.5 on registered
  Levels 4 to 6 against Area/R² = 28.40°: +0.4, −0.9 and −1.3 standard errors.

Diagnostics of the computation that no station holds:

- **Cell area.** a = 4π (R/c)² / N tends to (3√3/2) σ / u = 1.633991 (c·tick)². Over fifteen Level 8 seeds a is
  1.63303 ± 0.00039 (−2.3 standard errors). With the cut count of each sphere moved to 31/256 it is 1.63413 ± 0.00020
  against 1.633900 (+1.1).
- **Medium.** s = 1.59251 ± 0.00038 at Level 8 against 1/σ = 1.591570 ± 0.000131. With the cut count of
  each sphere moved to 31/256 the difference is −1.1 standard errors.
- **Shape.** On the regular screen the waves follow a flat-faced icosahedron with twelve corners: ℓ = 1 has 0.99902
  round units, ℓ = 3 splits 3 + 4 by 13.108 %, a count round a corner follows 5/6 of the flat count, and the excess of
  a light triangle is about 60° with a corner inside and about 0° without.
- **Curvature by counting.** The count N(t) pools the arrival notes of every station, a census that no single station
  holds. With the lead of the arrival rule as third parameter its fit gives κR² = 1.01 ± 0.05 (Level 4 regular),
  1.20 ± 0.11 (Level 4 registered), 0.97 ± 0.12 and 0.86 ± 0.11 (Level 5): R_count/R = 0.995 ± 0.027, 0.913 ± 0.043,
  1.020 ± 0.066 and 1.081 ± 0.070 (mean and spread over four origins). The fit without the lead gives R_count/R = 0.72
  to 0.97 at Levels 4 to 6. The best flat curve leaves 3 to 5 times the residual of the sphere fit at Level 4.

## Files

| file | lines | content |
|---|---|---|
| `export_wiring.mjs` | 84 | native wiring of one sphere as JSON; `--receipts` adds observer 0's first receipts, `--geometry` the layout of the screen |
| `chart.py` | 233 | face chart of observer 0's enrolled component: seams, faces, areas, C, gateway distances |
| `light.py` | 2380 | the eleven parts, the lines reading and the bearing floor; one subcommand and one part file each; `assemble` writes the document |
| `verify.py` | 575 | recomputes the document and runs the controls |
| `results.json` | 12674 | the document `ldc.sphere-light.v1` |
| `NOTES.md` | 1219 | this file |

The wiring exports (727 MB) and the complete parts (2.6 MB) live in a work folder `$W` outside the repository. Both are
regenerable: `export_wiring.mjs` writes the wiring from the registered seed, and each subcommand of `light.py` writes
its part. Commands that write the document:

    export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 MKL_NUM_THREADS=1
    node science/sphere_light/export_wiring.mjs --out $W/wiring --receipts --geometry 1 2 3 4 5
    node science/sphere_light/export_wiring.mjs --out $W/wiring 6 7 8 1:11 1:12 ... 8:24
    python3 science/sphere_light/light.py --work $W spectrum --spheres 1,1:full,1:11,...,8:24
    python3 science/sphere_light/light.py --work $W spectrum --islands hole --skip-largest --spheres 5:11,...
    python3 science/sphere_light/light.py --work $W torus --sizes 176:6000,700:300
    python3 science/sphere_light/light.py --work $W sky --spheres 1,1:full,...,5,5:full
    python3 science/sphere_light/light.py --work $W pulse --spheres 3,3:full,...,7,7:full,3:11,...,6:14
    python3 science/sphere_light/light.py --work $W bearing --spheres 3,3:full,...,6,6:full,3:11,...,5:14
    python3 science/sphere_light/light.py --work $W floor --spheres 4,4:full,5,5:full,6,6:full
    python3 science/sphere_light/light.py --work $W lines --spheres 1,2,3,3:full,4,4:full,5
    python3 science/sphere_light/light.py --work $W count --spheres 3,3:full,...,6,6:full
    python3 science/sphere_light/light.py --work $W triangle --spheres 4,4:full,5,5:full,6,6:full,7:full
    python3 science/sphere_light/light.py --work $W assemble
    python3 science/sphere_light/verify.py                           # Levels 1 to 4 computed again, wiring through a pipe
    python3 science/sphere_light/verify.py --work $W --max-level 8   # every sphere computed again

A sphere is `LEVEL` (registered seed 2026120113), `LEVEL:SEED` or `LEVEL:full` (every gateway enrolled: the regular screen).

## Method

**Chart (`chart.py`).** Dart 3a + s names corner s of owner a. A native face is one orbit of the corner walk dart →
(peer, (back + 1) mod 3): a hexagon, or a pentagon at the twelve corners of the screen. A seam is an enrolled gateway
between two members of the enrolled component of observer 0. A chart face is a set of native faces joined across every
gateway that is no seam. Its area is its native corners divided by 6. C holds +1 and −1 at the two faces of a seam. A
seam with one face on both sides is a bridge: its row of C is zero and it carries no wave. Island rule `absorb`
(default) joins faces across an enrolled gateway outside the component. Rule `hole` drops the faces inside a closed
ring of outside owners. Counts, areas and gateway distances are whole numbers.

**Field (`light.py`).** One step with h = 1/3: b' = b − (h/A) Cᵀ E, then E' = E + h C b'. With
M = A^(−1/2) Cᵀ C A^(−1/2) a mode of eigenvalue λ turns by the step angle φ per step, cos φ = 1 − h² λ / 2. A step is
admitted when h² · max_f (2 n_f / A_f) < 4, with n_f the live seams round face f. That strict bound is 12 on every
chart: h < 0.577 is admitted. The bound is sufficient. Where section 1 computes it, the largest eigenvalue of M is 8.41
to 9.00 and the exact limit 2/√λ_max is 0.667 to 0.690: steps between 0.577 and that limit are stable and refused. The
sphere field instrument (`science/sphere_field`) places that eigenvalue in [8, 9) by exact arithmetic on Levels 1 and 2.

**Units.** On the regular screen the faces form a triangular lattice of spacing D, the side of an owner's triangle. Long
waves obey λ = (3/2) D² k². Light covers c·tick = h √(3/2) D per step: D/√6 at h = 1/3, or g/√2 with g = D/√3 the length
of a gateway on the honeycomb of owners. An owner's cell (√3/4) D² is 3√3/2 = 2.598 (c·tick)². On a round sphere tiled
by N/2 unit hexagons λ = [24π / (√3 N)] ℓ(ℓ+1). The bracket is the round unit. Lengths below are in c·ticks, areas in
(c·tick)².

**Light radius.** R/c = √2 / φ̄₁ ticks, with φ̄₁ the mean step angle of the three ℓ = 1 modes. a = 4π (R/c)² / N is the
cell area per owner, A = N a, H = c/R, Λ = 3/R² = 12π/A.

**Medium factor.** s is the multiplet mean of a registered sphere over that of the regular screen of the same level. An
abstained gateway joins two faces. In the network of faces that is a shorted bond. Its dual is the honeycomb of owners
with that bond cut. Planar duality gives s = 1/σ, with σ the conductivity of the cut honeycomb in units of the uncut
one. Then a = (3√3/2) σ / u on a registered sphere, with u the ℓ = 1 round-unit value of the regular screen.

**Light sky.** The three ℓ = 1 eigenvectors, divided by √A and normalised per face, give every face a direction on the
unit sphere. An owner's direction is the normalised sum of its three corner faces. The modes fix the sky up to a
rotation or a reflection. Every reading is invariant under that choice. Angles θ and bearings on the light sky are
coordinates of the analysis. A bearing combines the three flow sums of a station, its own readings, with the
directions of its three seams on the light sky.

**Kicks.** A kick adds a number to b on one face before a step. A shaped kick of width τ is a Gaussian schedule of
2⌈4τ⌉ + 1 kicks of unit sum. Arrival steps count from its centre. τ = 3, 6 and 12 ticks, and a single kick.

**Arrival.** A station's seam energy is the sum of E² over its live seams. Its arrival step is the first step at which
that energy reaches a fraction (0.01, 0.1 or 0.5) of its own largest value through step ⌈π R/c⌉ after the centre. Fits
use the stations with three live seams and light-sky angle between 0.1π and 0.8π from the kicked face. Three fits:
through the origin (t = (R/c) θ), least squares with an offset, and a robust fit (eight rounds of trimming at four
robust standard deviations). The offset holds the lead of the arrival rule and, for a pulse that starts at a corner of
the screen, a term of 0.04 to 0.05 R/c (section 7).

**Bearing readers.** A receiver sums, step by step, the mean b of its three corner faces times the E of each of its
seams. The three sums through its arrival step, or through the step of its largest seam energy, are its flow record.
Reader `sky_sides` solves the three sums for one vector by least squares, with each seam standing for the vector from
its minus face to its plus face on the light sky. Reader `tripod_120` holds three directions at 120° in slot order,
fitted to the directions of the station's three peers, with one handedness for the whole sphere.
The seam spread of a station is the smaller over the larger principal extent of its three side vectors. A station reads
a bearing when it holds three live seams and its seam spread is at least 0.001.

**Exactness and tolerances.** Chart counts and count curves are whole numbers and are compared exactly. Eigenvalues come
from dense `eigh` (two threads, the lowest 169) up to 11,000 faces and from shift-invert Lanczos above. Floats of the
document carry ten significant digits. The verifier compares spectra at 1e-7 relative, readings of stepped fields at
1e-6 and fit parameters at 1e-5. Ties are decided by rule (lowest index within 1e-9).

## The charts

Counts of the wiring, diagnostics of the computation. Registered seed. The counts of owners, seams, faces, bridges and
the largest face equal the chart table of the sphere field instrument (`science/sphere_field/NOTES.md`) on all eight
levels. In `results.json` the key `owners` of a chart entry holds N, every owner of the sphere, and the key `component`
holds the members of the enrolled component of observer 0, which are the owners of the chart. The sphere field
instrument calls the second count V.

| L | owners N | component | seams | faces | bridges | abstained gateways | greatest gateway distance | enrolled gateways outside | largest face (sixths) |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 80 | 80 | 105 | 27 | 4 | 15 | 11 | 0 | 29 |
| 2 | 320 | 317 | 409 | 94 | 26 | 69 | 24 | 2 | 59 |
| 3 | 1280 | 1278 | 1671 | 395 | 76 | 249 | 48 | 0 | 71 |
| 4 | 5120 | 5113 | 6789 | 1678 | 263 | 891 | 95 | 0 | 78 |
| 5 | 20480 | 20430 | 27022 | 6594 | 1014 | 3689 | 191 | 9 | 96 |
| 6 | 81920 | 81703 | 108014 | 26313 | 4032 | 14820 | 383 | 46 | 120 |
| 7 | 327680 | 326865 | 431990 | 105127 | 16082 | 59394 | 767 | 136 | 126 |
| 8 | 1310720 | 1307271 | 1726907 | 419638 | 65037 | 238567 | 1535 | 606 | 180 |

## 1. Low spectrum

Diagnostic of the computation. A multiplet is assigned by count: eigenvalues ℓ² to (ℓ+1)² − 1. Its round-unit value is
its mean eigenvalue over [24π / (√3 N)] ℓ(ℓ+1). The relative spread is (largest − smallest) / mean.

| L | registered l=1 (spread) | registered l=2 (spread) | registered l=3 (spread) | regular l=1 | regular l=2 | regular l=3, three | regular l=3, four | split (four - three) / mean |
|---|---|---|---|---|---|---|---|---|
| 1 | 1.370848 (0.4728) | 1.140281 (0.3545) | 0.906190 (0.2747) | 0.937464 | 0.854950 | 0.719000 | 0.765735 | 0.06267 |
| 2 | 1.692284 (0.1902) | 1.542773 (0.2449) | 1.408314 (0.3019) | 0.984313 | 0.959547 | 0.868582 | 0.976074 | 0.11558 |
| 3 | 1.639757 (0.1243) | 1.579544 (0.2192) | 1.549832 (0.3519) | 0.995537 | 0.986946 | 0.910648 | 1.035991 | 0.12760 |
| 4 | 1.576783 (0.0526) | 1.554901 (0.0980) | 1.545787 (0.2527) | 0.998192 | 0.993754 | 0.921464 | 1.051179 | 0.13029 |
| 5 | 1.573683 (0.0162) | 1.565756 (0.0394) | 1.567084 (0.1577) | 0.998824 | 0.995432 | 0.924187 | 1.054940 | 0.13090 |
| 6 | 1.581540 (0.0186) | 1.575962 (0.0250) | 1.580251 (0.1395) | 0.998976 | 0.995846 | 0.924868 | 1.055870 | 0.13104 |
| 7 | 1.589018 (0.0098) | 1.583746 (0.0166) | 1.589578 (0.1415) | 0.999013 | 0.995948 | 0.925039 | 1.056100 | 0.13107 |
| 8 | 1.592094 (0.0048) | 1.586973 (0.0064) | 1.593546 (0.1388) | 0.999022 | 0.995973 | 0.925081 | 1.056157 | 0.13108 |

From Level 4 to Level 8 the differences of the regular ℓ = 1 values between successive levels fall by a factor of
4.10 per level. The extrapolated limit is u = 0.999025. On the regular screen ℓ = 3 is a triplet and a quartet,
13.108 % apart at Level 8. Levels 1 and 2 hold no clean multiplets: the registered Level 1 chart has 27 faces and its
three counted multiplets spread by 0.47, 0.35 and 0.27 of their means.

Step angles of the ℓ = 1 triplet, the largest eigenvalue and the exact step limit 2/√λ_max:

| L | registered step angle l=1 | largest eigenvalue | exact step limit | regular step angle l=1 | largest eigenvalue | exact step limit | strict bound |
|---|---|---|---|---|---|---|---|
| 1 | 0.40809027 | 8.4074 | 0.6898 | 0.33829786 | 8.64266 | 0.68031 | 12.0 |
| 2 | 0.22649148 | 8.5578 | 0.6837 | 0.17271320 | 8.91792 | 0.66973 | 12.0 |
| 3 | 0.11133929 | 8.6581 | 0.6797 | 0.08676687 | 8.97038 | 0.66777 | 12.0 |
| 4 | 0.05458506 | 8.7479 | 0.6762 | 0.04343103 | 8.99316 | 0.66692 | 12.0 |
| 5 | 0.02726457 | 8.7744 | 0.6752 | 0.02172111 | 8.99814 | 0.66674 | 12.0 |
| 6 | 0.01366592 | 8.7962 | 0.6743 | 0.01086122 | 8.99955 | 0.66668 | 12.0 |
| 7 | 0.00684910 | 8.8048 | 0.6740 | 0.00543069 | 8.99988 | 0.66667 | 12.0 |
| 8 | 0.00342786 | 8.8286 | 0.6731 | 0.00271536 | - | - | 12.0 |

Every chart admits h up to 0.667 to 0.690 in the exact sense. The strict bound admits h < 0.577.

ℓ = 1 round-unit value of every seed:

| L | l=1 round unit per seed |
|---|---|
| 1 | 11: 1.454657, 12: 1.445153, 13: 1.241711, 14: 1.313726, 2026120113: 1.370848 |
| 2 | 11: 1.684601, 12: 1.590585, 13: 1.462829, 14: 1.502827, 2026120113: 1.692284 |
| 3 | 11: 1.604932, 12: 1.549431, 13: 1.489628, 14: 1.548631, 2026120113: 1.639757 |
| 4 | 11: 1.580658, 12: 1.555269, 13: 1.573003, 14: 1.606748, 2026120113: 1.576783 |
| 5 | 11: 1.587698, 12: 1.583940, 13: 1.567676, 14: 1.588343, 2026120113: 1.573683 |
| 6 | 11: 1.585539, 12: 1.586470, 13: 1.596383, 14: 1.579164, 2026120113: 1.581540 |
| 7 | 11: 1.591348, 12: 1.588022, 13: 1.596478, 14: 1.596652, 15: 1.590064, 16: 1.589399, 17: 1.586985, 2026120113: 1.589018 |
| 8 | 11: 1.590271, 12: 1.591022, 13: 1.590629, 14: 1.591208, 15: 1.590590, 16: 1.591600, 17: 1.590900, 18: 1.589809, 19: 1.588028, 20: 1.589003, 21: 1.590863, 22: 1.594404, 23: 1.592536, 24: 1.591298, 2026120113: 1.592094 |

## 2. Medium factor

Diagnostic of the computation. The standard error is the seed scatter over √seeds. "At nominal cut" moves each sphere to
the abstained fraction 31/256 with ds/dp = 7.88 from the torus.

| L | seeds | s(l=1) mean ± se | sd | registered seed | s(l=2) ± se | s(l=3) ± se | s(l=1) - 1/sigma (in se) | s(l=1) at nominal cut ± se | minus 1/sigma at nominal (in se) |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 5 | 1.45629 ± 0.04289 | 0.09589 | 1.46229 | 1.33216 ± 0.03108 | 1.20884 ± 0.01938 | -0.13528 (-3.15) | 1.49117 ± 0.03684 | -0.10049 (-2.73) |
| 2 | 5 | 1.61191 ± 0.04718 | 0.10549 | 1.71925 | 1.54000 ± 0.04251 | 1.45306 ± 0.03012 | +0.02034 (+0.43) | 1.53189 ± 0.01772 | -0.05977 (-3.37) |
| 3 | 5 | 1.57350 ± 0.02597 | 0.05806 | 1.64711 | 1.54351 ± 0.02254 | 1.51322 ± 0.02211 | -0.01807 (-0.70) | 1.55749 ± 0.00984 | -0.03417 (-3.47) |
| 4 | 5 | 1.58135 ± 0.00831 | 0.01858 | 1.57964 | 1.57101 ± 0.00847 | 1.55828 ± 0.00810 | -0.01022 (-1.23) | 1.59141 ± 0.00998 | -0.00025 (-0.03) |
| 5 | 5 | 1.58213 ± 0.00410 | 0.00917 | 1.57554 | 1.57896 ± 0.00416 | 1.57478 ± 0.00446 | -0.00944 (-2.30) | 1.58972 ± 0.00341 | -0.00194 (-0.57) |
| 6 | 5 | 1.58744 ± 0.00296 | 0.00662 | 1.58316 | 1.58623 ± 0.00277 | 1.58469 ± 0.00286 | -0.00413 (-1.39) | 1.59034 ± 0.00130 | -0.00132 (-1.01) |
| 7 | 8 | 1.59257 ± 0.00130 | 0.00368 | 1.59059 | 1.59225 ± 0.00134 | 1.59151 ± 0.00121 | +0.00100 (+0.76) | 1.59191 ± 0.00070 | +0.00026 (+0.36) |
| 8 | 15 | 1.59251 ± 0.00038 | 0.00148 | 1.59365 | 1.59241 ± 0.00038 | 1.59236 ± 0.00038 | +0.00094 (+2.32) | 1.59144 ± 0.00020 | -0.00022 (-1.06) |

Levels 7 and 8 against 1/σ (plain) and against 1/σ at the nominal cut probability (adjusted). The pooled standard error
uses the seed scatter times 2^L pooled over Levels 4 to 8.

| l | form | level | seeds | s ± se | minus target | in se | pooled se | in pooled se |
|---|---|---|---|---|---|---|---|---|
| 1 | plain | L7 | 8 | 1.592568 ± 0.001300 | +0.000998 | +0.76 | 0.001073 | +0.92 |
| 1 | plain | L8 | 15 | 1.592508 ± 0.000383 | +0.000938 | +2.32 | 0.000392 | +2.27 |
| 1 | adjusted | L7 | 8 | 1.591915 ± 0.000702 | +0.000256 | +0.36 | 0.000659 | +0.39 |
| 1 | adjusted | L8 | 15 | 1.591437 ± 0.000198 | -0.000222 | -1.06 | 0.000241 | -0.89 |
| 2 | plain | L7 | 8 | 1.592250 ± 0.001337 | +0.000680 | +0.51 | 0.001077 | +0.63 |
| 2 | plain | L8 | 15 | 1.592405 ± 0.000384 | +0.000835 | +2.06 | 0.000393 | +2.01 |
| 2 | adjusted | L7 | 8 | 1.591597 ± 0.000723 | -0.000062 | -0.09 | 0.000647 | -0.10 |
| 2 | adjusted | L8 | 15 | 1.591335 ± 0.000203 | -0.000325 | -1.52 | 0.000236 | -1.33 |
| 3 | plain | L7 | 8 | 1.591511 ± 0.001211 | -0.000059 | -0.05 | 0.001050 | -0.06 |
| 3 | plain | L8 | 15 | 1.592358 ± 0.000382 | +0.000787 | +1.95 | 0.000383 | +1.94 |
| 3 | adjusted | L7 | 8 | 1.590858 ± 0.000666 | -0.000801 | -1.20 | 0.000634 | -1.26 |
| 3 | adjusted | L8 | 15 | 1.591287 ± 0.000203 | -0.000372 | -1.75 | 0.000231 | -1.55 |

## 3. Torus conductivity

Diagnostic of the computation. Honeycomb on a flat torus of L × L sites in brick-wall form. A bond is cut when the top
byte of its PCG64 word is below 31 (probability 31/256). σ_x and 3σ_y of the largest component, in units of the uncut
lattice, by conjugate gradients to a residual of 1e-11. The isotropic value is their mean per sample. The regression of
the sample value on the sample's own cut fraction gives dσ/dp and σ at the nominal cut probability.

| L | samples | sigma_x | 3 sigma_y | isotropic | x - y | sd of sigma_x | d sigma / d p | sigma at nominal cut |
|---|---|---|---|---|---|---|---|---|
| 176 | 6000 | 0.628377 ± 0.000082 | 0.628258 ± 0.000082 | 0.628318 ± 0.000070 | 0.000119 ± 0.000085 | 0.00634 | -3.1176 ± 0.0225 | 0.628297 ± 0.000034 |
| 700 | 300 | 0.628289 ± 0.000090 | 0.628313 ± 0.000092 | 0.628301 ± 0.000077 | -0.000024 ± 0.000097 | 0.00156 | -2.9675 ± 0.0983 | 0.628248 ± 0.000038 |
| combined |  | 0.628337 ± 0.000061 |  | 0.628310 ± 0.000052 (chi2 0.03) |  |  | -3.1101 ± 0.0219 | 0.628275 ± 0.000026 (chi2 0.94) |

σ = 0.628310 ± 0.000052 (isotropic, both sizes) and 0.628275 ± 0.000026 at the nominal cut
probability. 1/σ = 1.591570 ± 0.000131 and 1.591659 ± 0.000065.

**1/σ against s.** Level 8, fifteen seeds: s − 1/σ = +0.00094, +2.3 standard errors. The fifteen spheres hold
an abstained fraction of 0.121230, which is 2.3 binomial standard deviations above 31/256 = 0.121094. With each
sphere moved to 31/256: s = 1.59144 ± 0.00020 against 1.591659 ± 0.000065, a difference of −0.00022, −1.1 standard
errors. Levels 1 to 3 sit 2.7 to 3.5 standard errors below 1/σ after the adjustment: a finite-size shift.

## 4. Radius and cell area

Diagnostic of the computation. R/c, the spread of √2/φ over the three ℓ = 1 modes, a, A = N a, H = c/R,
Λ = 3/R² = 12π/A on the registered seed, the mean of a over the seeds and the regular screen. R/c is a diagnostic that
observer 0 reads as lines of its own record (section "Lines of observer 0's record").

| L | N | component | R/c (ticks) | spread of R over the triplet | a | A = N a | H = c/R (per tick) | Lambda = 3/R^2 = 12 pi / A | a over seeds: mean ± se (n) | regular R/c | regular a |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 80 | 80 | 3.4654 | 0.2342 | 1.88642 | 150.9 | 0.288563 | 0.249806 | 1.89543 ± 0.05772 (5) | 4.1804 | 2.74506 |
| 2 | 320 | 317 | 6.2440 | 0.0970 | 1.53104 | 489.9 | 0.160154 | 0.0769476 | 1.63922 ± 0.04817 (5) | 8.1882 | 2.63293 |
| 3 | 1280 | 1278 | 12.7018 | 0.0612 | 1.58392 | 2027.4 | 0.0787288 | 0.0185947 | 1.65961 ± 0.02742 (5) | 16.2990 | 2.60809 |
| 4 | 5120 | 5113 | 25.9084 | 0.0264 | 1.64749 | 8435.1 | 0.0385975 | 0.00446929 | 1.64590 ± 0.00864 (5) | 32.5623 | 2.60237 |
| 5 | 20480 | 20430 | 51.8700 | 0.0081 | 1.65087 | 33809.8 | 0.019279 | 0.00111504 | 1.64406 ± 0.00428 (5) | 65.1078 | 2.60103 |
| 6 | 81920 | 81703 | 103.4847 | 0.0094 | 1.64275 | 134574.3 | 0.00966327 | 0.000280136 | 1.63834 ± 0.00305 (5) | 130.2076 | 2.60071 |
| 7 | 327680 | 326865 | 206.4818 | 0.0049 | 1.63502 | 535763.6 | 0.00484304 | 7.03652e-05 | 1.63299 ± 0.00133 (8) | 260.4114 | 2.60064 |
| 8 | 1310720 | 1307271 | 412.5643 | 0.0024 | 1.63186 | 2138912.9 | 0.00242386 | 1.76254e-05 | 1.63303 ± 0.00039 (15) | 520.8208 | 2.60062 |

Asymptote. The flat value (3√3/2) σ is 1.632398 ± 0.000135. The ℓ = 1 triplet of the screen gives it divided
by u: 1.633991. At the nominal cut probability: 1.632307 ± 0.000066 and 1.633900. Level 8: a = 1.63186 on the
registered seed and 1.63303 ± 0.00039 over fifteen seeds. Regular screen: a tends to (3√3/2)/u = 2.60061.

The two asymptotes differ by 0.0016. The fifteen-seed mean stands +1.5 standard errors from the flat value and
−2.3 from the value divided by u. A registered a is the regular a of its level over s, so the cut-count
adjustment of section 2 carries over: a = 2.60062 / s = 1.63413 ± 0.00020 at 31/256. That stands +8.5
standard errors from the flat value at the nominal cut probability and +1.1 from the value divided by u.

Levels 1 and 2 are too small for clean multiplets: the three ℓ = 1 modes give radii that differ by 23 % and 10 %.

## 5. Isotropy and dispersion

Diagnostic of the computation. Value per ℓ(ℓ+1) in round units, relative spread inside the multiplet and, on the
regular screen, the exact degeneracies.

`L3 registered`

| l | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| value / l(l+1) | 1.6398 | 1.5795 | 1.5498 | 1.4973 | 1.4329 | 1.3731 | 1.3110 | 1.2480 | 1.1994 | 1.1368 | 1.0772 | 1.0199 |
| relative spread | 0.1243 | 0.2192 | 0.3519 | 0.2636 | 0.2685 | 0.2384 | 0.2226 | 0.1953 | 0.1522 | 0.1231 | 0.1220 | 0.0935 |

`L3 regular`

| l | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| value / l(l+1) | 0.9955 | 0.9869 | 0.9823 | 0.9723 | 0.9579 | 0.9418 | 0.9232 | 0.9023 | 0.8793 | 0.8543 | 0.8276 | 0.7994 |
| relative spread | 0.0000 | 0.0000 | 0.1276 | 0.0944 | 0.1025 | 0.1689 | 0.1109 | 0.0900 | 0.0923 | 0.0845 | 0.0899 | 0.0953 |
| degeneracies | 3 | 5 | 3+4 | 5+4 | 3+5+3 | 1+3+5+4 | 3+3+5+4 | 5+4+5+3 | 3+4+3+5+4 | 5+4+1+3+5+3 | 3+5+3+3+5+4 | 1+5+3+4+5+3+4 |

`L4 registered`

| l | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| value / l(l+1) | 1.5768 | 1.5549 | 1.5458 | 1.5301 | 1.5071 | 1.4814 | 1.4535 | 1.4302 | 1.4031 | 1.3749 | 1.3428 | 1.3187 |
| relative spread | 0.0526 | 0.0980 | 0.2527 | 0.2235 | 0.2237 | 0.2674 | 0.2098 | 0.2075 | 0.1648 | 0.1573 | 0.1503 | 0.1369 |

`L4 regular`

| l | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| value / l(l+1) | 0.9982 | 0.9938 | 0.9956 | 0.9939 | 0.9898 | 0.9858 | 0.9810 | 0.9755 | 0.9693 | 0.9625 | 0.9550 | 0.9469 |
| relative spread | 0.0000 | 0.0000 | 0.1303 | 0.0965 | 0.1054 | 0.1767 | 0.1169 | 0.0961 | 0.1016 | 0.0940 | 0.1034 | 0.1123 |
| degeneracies | 3 | 5 | 3+4 | 5+4 | 3+3+5 | 1+3+5+4 | 3+3+5+4 | 5+4+5+3 | 3+4+3+5+4 | 5+4+1+3+5+3 | 3+3+5+3+5+4 | 1+5+3+4+5+3+4 |

`L5 registered`

| l | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| value / l(l+1) | 1.5737 | 1.5658 | 1.5671 | 1.5631 | 1.5544 | 1.5468 | 1.5402 | 1.5291 | 1.5198 | 1.5105 | 1.4973 | 1.4852 |
| relative spread | 0.0162 | 0.0394 | 0.1577 | 0.1355 | 0.1438 | 0.2002 | 0.1691 | 0.1616 | 0.1685 | 0.1515 | 0.1359 | 0.1458 |

`L5 regular`

| l | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| value / l(l+1) | 0.9988 | 0.9954 | 0.9989 | 0.9994 | 0.9979 | 0.9970 | 0.9959 | 0.9946 | 0.9931 | 0.9913 | 0.9895 | 0.9874 |
| relative spread | 0.0000 | 0.0000 | 0.1309 | 0.0971 | 0.1063 | 0.1787 | 0.1185 | 0.0977 | 0.1040 | 0.0966 | 0.1070 | 0.1170 |
| degeneracies | 3 | 5 | 3+4 | 5+4 | 3+3+5 | 1+3+5+4 | 3+3+5+4 | 5+4+5+3 | 3+4+3+5+4 | 5+4+1+3+5+3 | 3+3+5+3+5+4 | 1+5+3+4+5+3+4 |

On the regular screen ℓ = 1 and ℓ = 2 are exactly degenerate. From ℓ = 3 on the multiplets split into pieces of 1, 3, 4
and 5 modes: the screen has the symmetry of the icosahedron, and the spread (0.09 to 0.18) comes from its shape.
The value per ℓ(ℓ+1) falls with ℓ by the dispersion of the lattice: 0.9469 at ℓ = 12 on Level 4 and 0.9874 on Level 5.
On the registered spheres the spread at ℓ = 1 and 2 is the anisotropy of the seed: 0.053 and 0.098 at Level 4, 0.016 and
0.039 at Level 5.

## 6. The light-defined sky

Diagnostic of the computation. The directions of the faces on the light sky are aligned with the layout of the screen
(`refinedFace`) by one orthogonal map. Errors are angles between the two directions of a face. The cell width is
√(4π/N). Roundness is the rms deviation of the ℓ = 1 amplitude from that of a round sphere.

| sphere | faces | cell width (deg) | median face error (deg) | in cell widths | p90 (deg) | largest (deg) | median owner error (deg) | roundness rms | handedness matches |
|---|---|---|---|---|---|---|---|---|---|
| L1 regular | 42 | 22.708 | 0.000 | 0.000 | 0.000 | 0.000 | 0.000 | 0.0107 | yes |
| L1 registered | 27 | 22.708 | 7.159 | 0.315 | 11.894 | 20.373 | 10.810 | 0.1453 | yes |
| L2 regular | 162 | 11.354 | 0.263 | 0.023 | 1.809 | 1.809 | 0.534 | 0.0077 | yes |
| L2 registered | 94 | 11.354 | 7.358 | 0.648 | 12.804 | 27.256 | 9.262 | 0.1082 | yes |
| L3 regular | 642 | 5.677 | 0.845 | 0.149 | 1.824 | 1.912 | 0.615 | 0.0077 | yes |
| L3 registered | 395 | 5.677 | 4.512 | 0.795 | 8.463 | 14.358 | 5.303 | 0.0641 | yes |
| L4 regular | 2562 | 2.839 | 0.605 | 0.213 | 1.496 | 2.041 | 0.631 | 0.0077 | yes |
| L4 registered | 1678 | 2.839 | 2.862 | 1.008 | 5.221 | 8.980 | 3.168 | 0.0286 | yes |
| L5 regular | 10242 | 1.419 | 0.638 | 0.449 | 1.623 | 2.046 | 0.684 | 0.0077 | yes |
| L5 registered | 6594 | 1.419 | 1.678 | 1.182 | 2.988 | 5.926 | 1.789 | 0.0103 | yes |

On the regular screens the median error stays at 0.6° to 0.85° from Level 3 to Level 5 while the cell width halves per
level, and the largest error stays at 1.9° to 2.05°: the sky of the flat-faced screen differs from the layout by a fixed
pattern. On the registered spheres the median error is 1.0 to 1.2 cell widths at Levels 4 and 5.

## 7. The pulse from observer 0

Each station notes its arrival step on its own seams. The kicked face is the face at corner 0 of observer 0. It is a
native pentagon, a corner of the screen, on both enrollments. Above 25,000 members an even subsample of 25,000 stations
is watched. Half-maximum arrival, kicks of 3 and 6 ticks:

| sphere | tau | stations | robust slope / (R/c) | offset (steps) | scatter (MAD, steps) | late fraction | slope through origin / (R/c) | its rms (steps) | rms with offset (steps) | relative spread over bearings | largest harmonic | focus: largest / mean step over pi R/c |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| L3 regular | 3 | 1130 | 1.0082 | -2.19 | 0.52 | 0.000 | 0.9296 | 0.93 | 0.57 | 0.0178 | m=5 0.0085 | 1.152 / 1.111 |
| L3 regular | 6 | 1130 | 0.9910 | -5.71 | 0.62 | 0.049 | 0.8158 | 3.48 | 2.44 | 0.0193 | m=5 0.0042 | 0.937 / 1.037 |
| L3 registered | 3 | 673 | 1.0143 | -1.65 | 1.37 | 0.058 | 0.9722 | 2.69 | 2.56 | 0.1193 | m=1 0.0702 | 1.278 / 1.178 |
| L3 registered | 6 | 673 | 1.0362 | -5.83 | 1.31 | 0.042 | 0.8030 | 3.91 | 3.18 | 0.1090 | m=1 0.0670 | 1.303 / 1.111 |
| L4 regular | 3 | 4500 | 1.0059 | -1.40 | 0.95 | 0.000 | 0.9808 | 1.14 | 1.04 | 0.0191 | m=5 0.0188 | 1.114 / 1.098 |
| L4 regular | 6 | 4500 | 0.9921 | -4.92 | 0.72 | 0.000 | 0.9036 | 1.80 | 0.75 | 0.0153 | m=5 0.0101 | 0.968 / 1.038 |
| L4 registered | 3 | 2944 | 1.0082 | -0.88 | 2.34 | 0.139 | 1.0420 | 5.51 | 5.40 | 0.1196 | m=3 0.0540 | 1.179 / 1.145 |
| L4 registered | 6 | 2944 | 0.9950 | -4.54 | 1.59 | 0.019 | 0.9045 | 3.55 | 3.08 | 0.0598 | m=3 0.0325 | 1.179 / 1.102 |
| L5 regular | 3 | 17970 | 0.9970 | +0.44 | 1.63 | 0.088 | 1.0128 | 3.58 | 3.56 | 0.0315 | m=5 0.0172 | 1.085 / 1.073 |
| L5 regular | 6 | 17970 | 0.9925 | -3.20 | 1.25 | 0.000 | 0.9636 | 1.87 | 1.54 | 0.0121 | m=5 0.0135 | 1.085 / 1.038 |
| L5 registered | 3 | 11515 | 1.0233 | -0.83 | 3.69 | 0.064 | 1.0393 | 9.67 | 9.66 | 0.1320 | m=2 0.0341 | 1.117 / 1.125 |
| L5 registered | 6 | 11515 | 0.9921 | -3.47 | 2.20 | 0.010 | 0.9569 | 3.91 | 3.70 | 0.0449 | m=2 0.0267 | 1.111 / 1.081 |
| L6 regular | 3 | 21921 | 1.0491 | -2.12 | 7.41 | 0.000 | 1.0396 | 8.39 | 8.36 | 0.0355 | m=5 0.0193 | 1.056 / 1.067 |
| L6 regular | 6 | 21921 | 0.9899 | +0.48 | 2.47 | 0.007 | 0.9924 | 3.17 | 3.16 | 0.0082 | m=5 0.0131 | 1.019 / 1.034 |
| L6 registered | 3 | 14089 | 0.9988 | +2.70 | 4.73 | 0.108 | 1.0448 | 18.72 | 18.67 | 0.1194 | m=2 0.0217 | 1.089 / 1.104 |
| L6 registered | 6 | 14089 | 0.9899 | -0.82 | 3.17 | 0.028 | 0.9935 | 7.99 | 7.95 | 0.0408 | m=2 0.0139 | 1.086 / 1.074 |
| L7 regular | 3 | 21919 | 1.0415 | +0.97 | 8.76 | 0.009 | 1.0449 | 11.95 | 11.95 | 0.0204 | m=5 0.0149 | 1.068 / 1.083 |
| L7 regular | 6 | 21919 | 0.9904 | +7.28 | 5.41 | 0.050 | 1.0128 | 9.92 | 9.86 | 0.0192 | m=5 0.0136 | 1.021 / 1.031 |
| L7 registered | 3 | 14079 | 1.0243 | +3.09 | 13.76 | 0.065 | 1.0573 | 43.53 | 43.19 | 0.1452 | m=5 0.0209 | 1.030 / 1.102 |
| L7 registered | 6 | 14079 | 0.9898 | +3.11 | 6.12 | 0.100 | 1.0206 | 21.25 | 21.20 | 0.0616 | m=5 0.0168 | 1.027 / 1.076 |

Kick of 12 ticks and single kick (robust fit and focus):

| sphere | R/c | tau 12: robust slope / (R/c) | offset | scatter | focus | single kick: robust slope / (R/c) | offset | scatter | focus |
|---|---|---|---|---|---|---|---|---|---|
| L3 regular | 16.299 | 1.5505 | -22.74 | 6.85 | 0.820 / 0.864 | 1.1716 | -0.03 | 2.58 | 1.172 / 1.296 |
| L3 registered | 12.702 | 1.0072 | -12.83 | 1.54 | 0.827 / 0.823 | 0.8562 | +8.90 | 6.01 | 1.278 / 1.250 |
| L4 regular | 32.562 | 0.9796 | -11.87 | 0.75 | 0.919 / 1.018 | 1.0716 | +4.51 | 1.33 | 1.124 / 1.254 |
| L4 registered | 25.908 | 0.9759 | -11.63 | 1.44 | 0.909 / 1.042 | 0.6667 | +25.82 | 11.84 | 1.179 / 1.178 |
| L5 regular | 65.108 | 0.9887 | -10.59 | 1.23 | 0.963 / 1.024 | 1.0715 | +5.98 | 3.64 | 1.120 / 1.204 |
| L5 registered | 51.870 | 0.9860 | -10.67 | 1.66 | 0.957 / 1.034 | 0.5016 | +64.56 | 22.22 | 1.117 / 1.150 |
| L6 regular | 130.208 | 0.9899 | -7.31 | 2.41 | 1.017 / 1.027 | 1.0795 | +5.25 | 7.83 | 1.059 / 1.273 |
| L6 registered | 103.485 | 0.9891 | -8.20 | 2.69 | 1.089 / 1.042 | 0.6911 | +78.15 | 29.81 | 1.089 / 1.123 |
| L7 regular | 260.411 | 0.9878 | -0.23 | 4.55 | 1.018 / 1.027 | 1.0795 | +3.81 | 17.38 | 1.089 / 1.283 |
| L7 registered | 206.482 | 0.9895 | -4.01 | 4.83 | 1.027 / 1.046 | 0.9900 | +26.89 | 28.97 | 1.031 / 1.115 |

Robust slope over R/c against the threshold:

| sphere | R/c | tau 3: thresholds 0.01 / 0.1 / 0.5 | tau 6 | tau 12 |
|---|---|---|---|---|
| L3 regular | 16.299 | 0.9529 / 0.9839 / 1.0082 | 0.9778 / 0.9960 / 0.9910 | 0.9855 / 1.0138 / 1.5505 |
| L3 registered | 12.702 | 0.9281 / 0.9714 / 1.0143 | 0.9735 / 0.9976 / 1.0362 | 0.9466 / 0.9585 / 1.0072 |
| L4 regular | 32.562 | 0.9678 / 0.9842 / 1.0059 | 0.9767 / 0.9842 / 0.9921 | 0.9857 / 0.9888 / 0.9796 |
| L4 registered | 25.908 | 0.9296 / 0.9641 / 1.0082 | 0.9487 / 0.9704 / 0.9950 | 0.9773 / 0.9925 / 0.9759 |
| L5 regular | 65.108 | 0.9732 / 0.9851 / 0.9970 | 0.9787 / 0.9855 / 0.9925 | 0.9849 / 0.9873 / 0.9887 |
| L5 registered | 51.870 | 0.9487 / 0.9722 / 1.0233 | 0.9593 / 0.9757 / 0.9921 | 0.9730 / 0.9801 / 0.9860 |
| L6 regular | 130.208 | 0.9780 / 0.9873 / 1.0491 | 0.9791 / 0.9845 / 0.9899 | 0.9849 / 0.9876 / 0.9899 |
| L6 registered | 103.485 | 0.9580 / 0.9740 / 0.9988 | 0.9641 / 0.9771 / 0.9899 | 0.9747 / 0.9821 / 0.9891 |
| L7 regular | 260.411 | 0.9801 / 0.9867 / 1.0415 | 0.9807 / 0.9852 / 0.9904 | 0.9833 / 0.9857 / 0.9878 |
| L7 registered | 206.482 | 0.9671 / 0.9780 / 1.0243 | 0.9710 / 0.9812 / 0.9898 | 0.9762 / 0.9832 / 0.9895 |

- **Slope.** At half maximum on Levels 4 to 7 the robust slope is 0.990 to 0.995 of R/c for kicks of 6 ticks and
  0.976 to 0.990 for kicks of 12 ticks. Kicks of 3 ticks give 0.997 to 1.049: short waves travel slower on the
  lattice. The single kick gives 1.07 to 1.08 on regular screens and no line on registered spheres (scatter 12 to 30
  steps).
- **Fit through the origin.** The fit through the origin carries the offset: 0.90, 0.96, 0.99 and 1.01 to 1.02 at
  Levels 4 to 7 for the kick of 6 ticks.
- **Offset.** The offset is the lead of the arrival rule plus a term that grows with the radius. At half maximum on
  Levels 4 to 7 the offsets of the regular screens follow −6.64 + 0.0536 R/c steps (within 0.14 steps) for 6 ticks
  and −13.81 + 0.0517 R/c steps (within 0.26 steps) for 12 ticks. Those of the registered spheres follow
  −5.56 + 0.0426 R/c steps (within 0.33 steps) and −12.75 + 0.0426 R/c steps (within 0.15 steps). The term in R/c
  belongs to the corner where the pulse starts. In section 10 the pulse from the corner arrives 0.78, 1.60, 2.44 and 6.29
  steps later than the mean of the three other origins at θ = 0.45π on regular Levels 3 to 6 (3 ticks):
  0.048, 0.049, 0.037 and 0.048 R/c. Registered: 0.94, 1.52, 3.19 and 4.77 steps, 0.074, 0.059, 0.061 and 0.046 R/c.
  Round a corner one radian of the light sky spans more screen than R: the next corner stands at 1.2046 R and 1.1071
  rad, and a triangle round a corner holds 10 % more stations per solid angle (section 11).
- **Residuals.** Robust scatter 0.7 to 1.6 steps at Level 4 and 1.2 to 2.2 steps at Level 5 for kicks of 6 ticks.
- **Spread over bearings.** Standard deviation of the residual in bins of 0.1 rad over the travel part, kick of 6
  ticks: 0.008 to 0.019 on regular screens, with the largest harmonic at m = 5 (the five-fold surroundings of a corner).
  Registered: 0.060 at Level 4 and 0.045 at Level 5.
- **Antipodal focus.** Energy inside the cap of 0.15 rad round the antipode, kick of 6 ticks, Levels 4 to 7. Its largest
  value comes at 0.97 to 1.09 of π R/c (regular) and 1.03 to 1.18 (registered). Its energy-weighted mean step is 1.03 to
  1.04 (regular) and 1.07 to 1.10 (registered). Rays between antipodal corners of a flat-faced icosahedron of equal
  area travel 1.0144 π R.
- **Level 3.** A kick of 12 ticks is no short pulse there (R/c = 16.3 and 12.7 ticks).

Two-pulse test. A second kick 7 steps after the first, arrival at 0.1 of the maximum:

| sphere | gap (steps) | delayed record equals the moved record, bitwise | stations with the arrival exactly the gap later | same for pair minus first | pair minus first against the moved record | superposed minus direct run |
|---|---|---|---|---|---|---|
| L3 regular | 7 | yes | 1280 of 1280 | 1280 of 1280 | 3.0e-16 | 8.0e-17 |
| L3 registered | 7 | yes | 786 of 786 | 786 of 786 | 7.4e-16 | 1.5e-16 |
| L4 regular | 7 | yes | 5120 of 5120 | 5120 of 5120 | 2.6e-16 | 8.2e-17 |
| L4 registered | 7 | yes | 3352 of 3352 | 3352 of 3352 | 6.1e-16 | 1.6e-16 |
| L5 regular | 7 | yes | 20480 of 20480 | 20480 of 20480 | 2.6e-16 | 6.5e-17 |
| L5 registered | 7 | yes | 13180 of 13180 | 13180 of 13180 | 5.1e-16 | 1.8e-16 |

## 8. Light against the journal

The first receipt of X's home record in observer 0's journal comes at observer 0's version d(0, X), the enrolled gateway
distance. The reader `firstReceipts` returns exactly d(0, X) on registered Levels 3 to 5. The gateway distance is
symmetric, so the comparison uses d(0, X) for the front that leaves observer 0: station X first holds observer 0's home
record at its own version d(0, X). Each station compares that version with its own arrival step of the light of
observer 0's kick, under the declared schedule. Gateways per radian come from a line through the origin of d against
the light-sky angle. The journal front over light is (R/c) over gateways per radian, a ratio of two fits and a
diagnostic of the computation.

| sphere | greatest gateway distance | gateways per radian | relative rms | journal front over light | sector spread | largest harmonic | light first, tau 3 (raw / offset removed) | light first, tau 6 | light first, single kick at 0.01 | arrival step over version, tau 3: median [p16, p84] | first receipts equal the gateway distance |
|---|---|---|---|---|---|---|---|---|---|---|---|
| L3 regular | 47 | 14.964 | 0.0334 | 1.0892 | 0.041 | m=5 0.028 | 0.363 / 0.030 | 0.870 / 0.119 | 0.600 | 1.000 [0.900, 1.069] | - |
| L3 registered | 48 | 16.144 | 0.1700 | 0.7868 | 0.262 | m=1 0.146 | 0.962 / 0.939 | 0.969 / 0.945 | 0.990 | 0.739 [0.625, 0.821] | yes |
| L4 regular | 95 | 30.248 | 0.0306 | 1.0765 | 0.033 | m=5 0.025 | 0.119 / 0.041 | 0.679 / 0.107 | 0.328 | 1.050 [1.000, 1.097] | - |
| L4 registered | 95 | 31.884 | 0.1012 | 0.8126 | 0.137 | m=2 0.037 | 0.901 / 0.901 | 0.984 / 0.944 | 0.999 | 0.796 [0.711, 0.936] | yes |
| L5 regular | 191 | 60.814 | 0.0303 | 1.0706 | 0.028 | m=5 0.024 | 0.030 / 0.062 | 0.233 / 0.059 | 0.116 | 1.069 [1.038, 1.133] | - |
| L5 registered | 191 | 61.580 | 0.0522 | 0.8423 | 0.062 | m=1 0.030 | 0.943 / 0.943 | 0.995 / 0.994 | 0.998 | 0.843 [0.798, 0.935] | yes |
| L6 regular | 383 | 121.952 | 0.0302 | 1.0677 | 0.025 | m=5 0.023 | 0.007 / 0.000 | 0.057 / 0.079 | 0.028 | 1.088 [1.061, 1.163] | - |
| L6 registered | 383 | 122.971 | 0.0391 | 0.8415 | 0.058 | m=1 0.030 | 0.949 / 0.957 | 0.992 / 0.992 | 1.000 | 0.854 [0.819, 0.918] | - |
| L7 regular | 767 | 244.218 | 0.0302 | 1.0663 | 0.023 | m=5 0.023 | 0.002 / 0.004 | 0.015 / 0.081 | 0.007 | 1.102 [1.071, 1.157] | - |
| L7 registered | 767 | 246.189 | 0.0340 | 0.8387 | 0.024 | m=5 0.010 | 0.943 / 0.948 | 0.985 / 0.986 | 1.000 | 0.853 [0.826, 0.925] | - |

- **Registered spheres.** The journal front moves at 0.813 (Level 4) and 0.839 to 0.842 (Levels 5 to 7) of light. Seeds:
  0.828 ± 0.015 (Level 4), 0.839 ± 0.007 (Level 5), 0.839 ± 0.003 (Level 6).
- **Regular screens.** 1.077 at Level 4 and 1.066 at Level 7.
- **Why they differ.** Abstained gateways lengthen the gateway paths by 0.8 % (246.2 against 244.2 gateways per radian at
  Level 7) and shorten the light radius by √s = 1.261.
- **Stations.** Arrival step over version per three-seam station has the median 0.80 to 0.85 on registered Levels 4 to
  7 (kick of 3 ticks). On a flat honeycomb a straight ray gives between 1.061 (along a gateway direction) and 1.225
  (across), median 1.098. At half maximum the regular Level 7 screen gives 1.049, 1.071 and 1.102 for kicks of 12, 6
  and 3 ticks and 1.154 for the single kick.
- **Angular dependence.** Spread of gateways per radian over twelve sectors of the bearing: 0.14 at Level 4 and 0.06 to
  0.02 at Levels 5 to 7 (registered). Regular Levels 4 to 7: 0.033 to 0.023, with a five-fold harmonic of 0.023 to 0.025.
- **Corner.** The fitted ratio sets the spectral R/c against the gateways per radian. Light from the corner carries the
  corner term of section 7, and the fitted ratio leaves it out. Regular Level 7, kick of 6 ticks, lead removed: light
  arrives at 13.9 + 257.9 θ steps and the journal at 3.4 + 242.2 θ versions. The two lines stand in the ratio
  1.095 at θ = 0.45π, beside the ray median 1.098. The ratio falls from 1.19 at 0.1π to 1.08 at 0.8π.
  As an angle the offset of the light line is 0.054 rad and that of the journal line 0.014 rad.

Both counts enter through the declared schedule. The ratio scales with 1/(3h).

## 9. Range and bearing

**Range.** 240 source stations per sphere at 0.1π to 0.8π from observer 0. Each kicks the face at its corner 0. Observer 0
notes the half-maximum arrival on its own seams. The range reading is arrival step × c against R θ. "Pulse calibration"
applies the robust line of section 7. "Own calibration" is a robust line fitted on the even-indexed sources and applied
to the odd-indexed ones (held out). Errors are relative.

| sphere | kick | sources | seam spread of observer 0 | corner faces (sixths) | arrival step * c: median error | median absolute | pulse calibration: median absolute | own calibration: slope / (R/c) | offset (steps) | held out: median absolute | p90 | scatter mad |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| L3 regular | shaped_tau3 | 240 | 0.634 | 5/6/6 | -0.0919 | 0.0941 | 0.0217 | 1.0112 | -2.61 | 0.0193 | 0.0507 | 0.0287 |
| L3 regular | shaped_tau6 | 240 | 0.634 | 5/6/6 | -0.2642 | 0.2642 | 0.0297 | 0.9893 | -6.26 | 0.0169 | 0.0541 | 0.0247 |
| L3 registered | shaped_tau3 | 240 | 0.070 | 5/12/30 | -0.0765 | 0.1645 | 0.0715 | 1.2474 | -4.48 | 0.0987 | 0.1933 | 0.1139 |
| L3 registered | shaped_tau6 | 240 | 0.070 | 5/12/30 | -0.3462 | 0.3478 | 0.0742 | 1.3437 | -11.28 | 0.0828 | 0.2024 | 0.1099 |
| L4 regular | shaped_tau3 | 240 | 0.632 | 5/6/6 | -0.0382 | 0.0466 | 0.0245 | 1.0775 | -4.23 | 0.0307 | 0.0871 | 0.0401 |
| L4 regular | shaped_tau6 | 240 | 0.632 | 5/6/6 | -0.1226 | 0.1226 | 0.0195 | 0.9905 | -5.69 | 0.0141 | 0.0339 | 0.0214 |
| L4 registered | shaped_tau3 | 240 | 0.022 | 5/6/30 | +0.0909 | 0.1150 | 0.1210 | 1.0661 | +0.39 | 0.0995 | 0.2378 | 0.1383 |
| L4 registered | shaped_tau6 | 240 | 0.022 | 5/6/30 | -0.1281 | 0.1372 | 0.0902 | 1.0858 | -7.21 | 0.0791 | 0.1788 | 0.1179 |
| L5 regular | shaped_tau3 | 240 | 0.632 | 5/6/6 | +0.0108 | 0.0122 | 0.0125 | 1.0408 | -1.64 | 0.0253 | 0.0623 | 0.0341 |
| L5 regular | shaped_tau6 | 240 | 0.632 | 5/6/6 | -0.0535 | 0.0535 | 0.0161 | 0.9957 | -4.24 | 0.0145 | 0.0283 | 0.0216 |
| L5 registered | shaped_tau3 | 240 | 0.028 | 5/6/24 | +0.0423 | 0.0785 | 0.0782 | 1.0392 | +1.43 | 0.0875 | 0.3347 | 0.1397 |
| L5 registered | shaped_tau6 | 240 | 0.028 | 5/6/24 | -0.0671 | 0.0742 | 0.0285 | 0.9823 | -3.60 | 0.0230 | 0.1073 | 0.0359 |
| L6 regular | shaped_tau3 | 240 | 0.631 | 5/6/6 | +0.0719 | 0.0719 | 0.0366 | 1.0353 | +7.29 | 0.0192 | 0.0595 | 0.0278 |
| L6 regular | shaped_tau6 | 240 | 0.631 | 5/6/6 | -0.0149 | 0.0183 | 0.0162 | 0.9967 | -1.40 | 0.0137 | 0.0312 | 0.0196 |
| L6 registered | shaped_tau3 | 240 | 0.150 | 5/24/30 | +0.0781 | 0.0781 | 0.0658 | 1.0080 | +13.37 | 0.0781 | 0.3656 | 0.1158 |
| L6 registered | shaped_tau6 | 240 | 0.150 | 5/24/30 | -0.0186 | 0.0272 | 0.0187 | 0.9961 | -2.40 | 0.0163 | 0.0617 | 0.0263 |

**Bearing at observer 0.** Median absolute error / rms / mean signed error in degrees over the 240 sources:

| sphere | tau | seam spread of observer 0 | `sky_sides_through_arrival` | `sky_sides_through_largest_energy` | `tripod_120_through_arrival` | `tripod_120_through_largest_energy` |
|---|---|---|---|---|---|---|
| L3 regular | 3 | 0.634 | 2.90 / 8.00 / -0.1 | 3.11 / 5.42 / +0.0 | 6.64 / 8.59 / -0.1 | 4.70 / 6.49 / +0.0 |
| L3 regular | 6 | 0.634 | 2.92 / 5.50 / -0.1 | 2.43 / 3.63 / -0.1 | 5.49 / 6.87 / -0.1 | 4.73 / 5.63 / -0.1 |
| L3 registered | 3 | 0.070 | 17.80 / 24.93 / +1.3 | 9.93 / 17.35 / -2.7 | 34.45 / 45.20 / +36.5 | 38.11 / 44.33 / +37.0 |
| L3 registered | 6 | 0.070 | 17.16 / 21.67 / +2.2 | 11.07 / 15.04 / -0.6 | 34.86 / 49.09 / +37.5 | 34.30 / 44.51 / +35.9 |
| L4 regular | 3 | 0.632 | 4.03 / 7.63 / -0.0 | 3.85 / 5.39 / +0.1 | 6.29 / 8.25 / -0.3 | 4.38 / 6.58 / -0.2 |
| L4 regular | 6 | 0.632 | 3.23 / 6.06 / -0.0 | 2.77 / 4.26 / +0.0 | 5.52 / 7.23 / -0.3 | 4.82 / 6.00 / -0.2 |
| L4 registered | 3 | 0.022 | 13.58 / 25.00 / +0.8 | 9.01 / 15.60 / +3.7 | 27.29 / 31.66 / -8.0 | 29.56 / 31.10 / -6.7 |
| L4 registered | 6 | 0.022 | 17.88 / 26.61 / +2.4 | 10.27 / 15.16 / +1.7 | 30.46 / 35.97 / -9.1 | 29.38 / 33.28 / -8.0 |
| L5 regular | 3 | 0.632 | 3.76 / 6.41 / +0.1 | 4.12 / 4.62 / +0.0 | 5.21 / 7.23 / +0.1 | 4.13 / 6.11 / -0.0 |
| L5 regular | 6 | 0.632 | 3.94 / 6.19 / +0.1 | 3.01 / 4.41 / +0.0 | 5.59 / 7.23 / +0.0 | 4.74 / 5.98 / -0.0 |
| L5 registered | 3 | 0.028 | 9.28 / 15.17 / -1.8 | 6.14 / 11.54 / -3.5 | 27.14 / 35.39 / +19.4 | 27.14 / 36.86 / +20.7 |
| L5 registered | 6 | 0.028 | 11.77 / 14.82 / +0.1 | 6.22 / 8.94 / -1.6 | 26.21 / 36.57 / +19.4 | 25.18 / 35.48 / +19.5 |
| L6 regular | 3 | 0.631 | 3.20 / 4.88 / +0.0 | 3.80 / 4.51 / +0.1 | 4.69 / 6.45 / -0.1 | 4.24 / 6.15 / -0.0 |
| L6 regular | 6 | 0.631 | 4.00 / 6.41 / +0.0 | 3.11 / 4.83 / -0.0 | 6.02 / 7.46 / -0.1 | 4.81 / 6.42 / -0.2 |
| L6 registered | 3 | 0.150 | 6.12 / 9.84 / +0.7 | 6.80 / 10.26 / +0.3 | 39.28 / 43.99 / +39.2 | 36.75 / 44.40 / +38.8 |
| L6 registered | 6 | 0.150 | 6.60 / 10.63 / -0.4 | 4.46 / 7.45 / -0.1 | 39.34 / 43.07 / +38.9 | 37.10 / 43.18 / +38.6 |

**Every station reads observer 0's kick** (the reciprocal reading, readers through the step of largest energy). Regular
surroundings means three single native corner faces:

| sphere | tau | `sky_sides`, regular surroundings: median / rms (n) | beside a joined face | `tripod_120`, regular surroundings | beside a joined face |
|---|---|---|---|---|---|
| L3 regular | 3 | 3.15 / 4.62 (1130) | - | 3.04 / 4.88 (1130) | - |
| L3 regular | 6 | 1.80 / 2.98 (1130) | - | 1.90 / 3.33 (1130) | - |
| L3 registered | 3 | 6.06 / 10.05 (120) | 6.58 / 12.83 (550) | 7.30 / 14.11 (120) | 14.04 / 22.91 (550) |
| L3 registered | 6 | 5.24 / 8.02 (120) | 5.27 / 12.35 (550) | 7.60 / 13.56 (120) | 15.61 / 23.15 (550) |
| L4 regular | 3 | 3.87 / 5.69 (4500) | - | 3.82 / 5.62 (4500) | - |
| L4 regular | 6 | 3.03 / 4.33 (4500) | - | 2.92 / 4.30 (4500) | - |
| L4 registered | 3 | 6.98 / 10.89 (772) | 7.45 / 13.30 (2159) | 7.66 / 12.59 (772) | 14.76 / 22.97 (2159) |
| L4 registered | 6 | 4.80 / 7.38 (772) | 5.43 / 10.36 (2159) | 6.42 / 11.25 (772) | 14.79 / 22.51 (2159) |
| L5 regular | 3 | 3.84 / 6.49 (17970) | - | 3.80 / 6.35 (17970) | - |
| L5 regular | 6 | 3.24 / 5.49 (17970) | - | 3.15 / 5.33 (17970) | - |
| L5 registered | 3 | 5.50 / 9.22 (2625) | 6.22 / 10.64 (8835) | 7.69 / 12.49 (2625) | 14.87 / 22.81 (8835) |
| L5 registered | 6 | 4.12 / 6.66 (2625) | 4.82 / 8.46 (8835) | 6.94 / 11.11 (2625) | 14.45 / 22.44 (8835) |
| L6 regular | 3 | 3.62 / 7.39 (20000) | - | 3.52 / 7.23 (20000) | - |
| L6 regular | 6 | 3.46 / 6.72 (20000) | - | 3.41 / 6.55 (20000) | - |
| L6 registered | 3 | 5.98 / 9.36 (4617) | 6.21 / 10.11 (15383) | 8.44 / 13.20 (4617) | 15.01 / 23.11 (15383) |
| L6 registered | 6 | 4.83 / 7.53 (4617) | 5.22 / 8.67 (15383) | 7.64 / 12.22 (4617) | 14.79 / 22.72 (15383) |

By seam spread of the receiver (kick of 6 ticks, median absolute degrees and number of stations):

| sphere | reader | seam spread 0.001 to 0.03 | seam spread 0.03 to 0.1 | seam spread 0.1 to 0.3 | seam spread 0.3 to 1 |
|---|---|---|---|---|---|
| L3 registered | `sky_sides` | 11.7 (36) | 7.4 (77) | 4.9 (230) | 4.9 (327) |
| L3 registered | `tripod_120` | 29.7 (36) | 22.8 (77) | 16.6 (230) | 9.3 (327) |
| L4 registered | `sky_sides` | 14.4 (109) | 6.7 (270) | 5.5 (940) | 4.6 (1612) |
| L4 registered | `tripod_120` | 27.0 (109) | 21.0 (270) | 16.3 (940) | 8.5 (1612) |
| L5 registered | `sky_sides` | 11.7 (333) | 6.9 (905) | 4.9 (3731) | 4.1 (6491) |
| L5 registered | `tripod_120` | 34.6 (333) | 22.7 (905) | 16.1 (3731) | 9.1 (6491) |
| L6 registered | `sky_sides` | 11.6 (566) | 6.3 (1698) | 5.2 (6489) | 4.8 (11247) |
| L6 registered | `tripod_120` | 32.9 (566) | 23.1 (1698) | 16.4 (6489) | 9.4 (11247) |

**The floor and its cause.**

- **Registered spheres, observer 0.** At Level 4 the three corner faces of observer 0 have areas 5/6, 1 and 5. Its seam
  spread is 0.022: its three seams lie nearly along one direction of the light sky. Its `sky_sides` error is 10.3°
  (median, 6 ticks). Stations with a seam spread below 0.03 have median errors of 11.6° to 14.4°, stations above 0.3
  have 4.1° to 4.9°.
- **Tripod reader.** `tripod_120` assumes three gateways at 120°. Joined faces move the seams off that tripod: the
  three peers of observer 0 stand −0.02°, +54.9° and −54.9° off it at Level 4. The reader carries a mean error of −9° to
  +39° at observer 0 and a median of 14° to 16° at stations beside a joined face.
- **Regular screens.** On a round sphere the flow from one kicked face is radial by symmetry. Two things break the
  symmetry. The lattice gives an error that is three-fold in the receiver's own frame, with amplitude 1.7° to 2.1° at
  6 ticks, 1.0° to 1.1° at 12 ticks and 0.5° to 0.8° at 24 ticks. The shape of the screen gives the rest. It follows the
  width of the pulse as an angle, c τ / R: with the three-fold term removed the three levels agree within 18 % at equal
  c τ / R (36 % with it), and at 24 ticks they differ by a factor 4.5. The four bands of the angle from the kick end at
  49.5°, 81°, 112.5° and 144°. The two rings of five corners stand at 63.4° and 116.6°, in the second and the fourth
  band. At Levels 5 and 6 and kicks of 6 and 12 ticks the median error is 1.0° to 2.0° in the first band, 3.7° to 5.3°
  in the two bands with a ring and 1.8° to 5.1° in the band between them. Median error against c τ / R (`sky_sides`):

| c tau / R | L4 regular: median / without the three-fold term | L5 regular: median / without the three-fold term | L6 regular: median / without the three-fold term |
|---|---|---|---|
| 0.023 | - | - | 3.62 / 3.47 (tau 3) |
| 0.046 | - | 3.84 / 3.23 (tau 3) | 3.46 / 3.41 (tau 6) |
| 0.092 | 3.87 / 3.10 (tau 3) | 3.24 / 3.08 (tau 6) | 3.14 / 3.14 (tau 12) |
| 0.184 | 3.03 / 2.59 (tau 6) | 2.56 / 2.55 (tau 12) | 2.55 / 2.54 (tau 24) |
| 0.369 | 1.77 / 1.52 (tau 12) | 1.40 / 1.33 (tau 24) | 1.30 / 1.29 (tau 48) |
| 0.737 | 0.56 / 0.54 (tau 24) | 0.49 / 0.47 (tau 48) | - |

- **Seeds.** On seeds 11, 13 and 14 observer 0 holds 0, 2 and 2 live seams at Levels 3 to 5. Its reading is refused
  there and the reciprocal reading stands. The seed scatter of observer 0's own reading rests on two seeds.

The bearing floor against the pulse width, every station with regular surroundings reading observer 0's kick through
the step of its largest seam energy:

| sphere | tau | c tau / R | stations | `sky_sides`: median (deg) | rms | three-fold term | median without it | median in four bands of the angle from the kick | `tripod_120`: median | three-fold term |
|---|---|---|---|---|---|---|---|---|---|---|
| L4 regular | 3 | 0.092 | 4500 | 3.87 | 5.69 | 2.57 | 3.10 | 3.63 / 4.38 / 2.28 / 6.21 | 3.82 | 2.46 |
| L4 regular | 6 | 0.184 | 4500 | 3.03 | 4.33 | 2.13 | 2.59 | 2.43 / 4.09 / 1.62 / 5.03 | 2.92 | 2.03 |
| L4 regular | 12 | 0.369 | 4500 | 1.77 | 2.57 | 1.11 | 1.52 | 1.76 / 2.27 / 0.93 / 2.25 | 1.77 | 1.04 |
| L4 regular | 24 | 0.737 | 4500 | 0.56 | 0.97 | 0.82 | 0.54 | 1.36 / 0.85 / 0.30 / 0.55 | 0.59 | 0.78 |
| L4 registered | 3 | 0.116 | 772 | 6.98 | 10.89 | 0.60 | 6.98 | 10.48 / 6.24 / 7.05 / 6.53 | 7.66 | 0.71 |
| L4 registered | 6 | 0.232 | 772 | 4.80 | 7.38 | 0.28 | 4.69 | 7.86 / 4.52 / 4.04 / 5.06 | 6.42 | 0.58 |
| L4 registered | 12 | 0.463 | 772 | 2.83 | 4.73 | 0.16 | 2.85 | 6.01 / 3.03 / 2.31 / 2.86 | 5.77 | 0.42 |
| L5 regular | 3 | 0.046 | 17970 | 3.84 | 6.49 | 1.97 | 3.23 | 2.82 / 4.62 / 4.09 / 4.18 | 3.80 | 1.90 |
| L5 regular | 6 | 0.092 | 17970 | 3.24 | 5.49 | 1.96 | 3.08 | 1.99 / 4.52 / 3.19 / 4.99 | 3.15 | 1.89 |
| L5 regular | 12 | 0.184 | 17970 | 2.56 | 4.33 | 1.06 | 2.55 | 1.23 / 3.74 / 1.81 / 5.33 | 2.52 | 1.01 |
| L5 regular | 24 | 0.369 | 17970 | 1.40 | 2.47 | 0.59 | 1.33 | 0.89 / 2.32 / 0.92 / 2.05 | 1.46 | 0.55 |
| L5 regular | 48 | 0.737 | 17970 | 0.49 | 0.73 | 0.41 | 0.47 | 0.70 / 0.90 / 0.29 / 0.44 | 0.52 | 0.39 |
| L5 registered | 3 | 0.058 | 2625 | 5.50 | 9.22 | 0.66 | 5.47 | 5.82 / 5.92 / 5.07 / 5.26 | 7.69 | 0.24 |
| L5 registered | 6 | 0.116 | 2625 | 4.12 | 6.66 | 0.61 | 4.09 | 4.44 / 4.92 / 3.47 / 3.85 | 6.94 | 0.25 |
| L5 registered | 12 | 0.231 | 2625 | 3.08 | 4.72 | 0.34 | 3.02 | 3.32 / 3.78 / 2.20 / 3.16 | 6.55 | 0.06 |
| L5 registered | 24 | 0.463 | 2625 | 1.79 | 2.80 | 0.20 | 1.77 | 2.66 / 2.31 / 1.24 / 1.57 | 6.34 | 0.14 |
| L6 regular | 3 | 0.023 | 20000 | 3.62 | 7.39 | 1.42 | 3.47 | 1.52 / 4.65 / 4.31 / 5.74 | 3.52 | 1.38 |
| L6 regular | 6 | 0.046 | 20000 | 3.46 | 6.72 | 1.69 | 3.41 | 1.66 / 4.66 / 5.09 / 4.27 | 3.41 | 1.65 |
| L6 regular | 12 | 0.092 | 20000 | 3.14 | 5.59 | 1.04 | 3.14 | 1.01 / 4.38 / 3.60 / 4.83 | 3.06 | 1.01 |
| L6 regular | 24 | 0.184 | 20000 | 2.55 | 4.34 | 0.53 | 2.54 | 0.65 / 3.83 / 1.80 / 5.37 | 2.49 | 0.50 |
| L6 regular | 48 | 0.369 | 20000 | 1.30 | 2.44 | 0.28 | 1.29 | 0.48 / 2.30 / 0.91 / 2.04 | 1.38 | 0.27 |
| L6 registered | 3 | 0.029 | 10469 | 5.84 | 9.25 | 0.11 | 5.80 | 4.63 / 6.76 / 5.72 / 5.72 | 8.32 | 0.18 |
| L6 registered | 6 | 0.058 | 10469 | 4.80 | 7.47 | 0.39 | 4.82 | 3.38 / 5.56 / 4.88 / 4.97 | 7.57 | 0.46 |
| L6 registered | 12 | 0.116 | 10469 | 3.88 | 5.83 | 0.31 | 3.87 | 2.32 / 4.68 / 3.73 / 4.43 | 6.97 | 0.40 |
| L6 registered | 24 | 0.232 | 10469 | 2.67 | 4.06 | 0.15 | 2.68 | 1.41 / 3.35 / 1.98 / 4.40 | 6.45 | 0.26 |
| L6 registered | 48 | 0.464 | 10469 | 1.21 | 1.95 | 0.07 | 1.22 | 1.01 / 1.60 / 0.90 / 1.30 | 6.15 | 0.19 |

## Lines of observer 0's record

Observer 0 kicks its corner-0 face once and records its own seams for 2^17 steps (2^18 at Level 5). The lines of that
record in the ℓ = 1 band against the step angles of the eigenvalues, in units of the resolution 2π/steps:

| sphere | steps | resolution (rad per step) | step angles of the l=1 modes | lines of the record | difference in resolutions | R/c from the lines | R/c from the eigenvalues |
|---|---|---|---|---|---|---|---|
| L1 registered | 131072 | 4.794e-05 | 0.36600659, 0.39494447, 0.46331973 | 0.36600659, 0.39494447, 0.46331973 | 4.5e-06, -6.0e-06, -5.6e-06 | 3.465443 | 3.465443 |
| L2 registered | 131072 | 4.794e-05 | 0.21476473, 0.22819813, 0.23651158 | 0.21476473, 0.22819813, 0.23651158 | 1.1e-05, -6.1e-07, -2.6e-07 | 6.244003 | 6.244003 |
| L3 regular | 131072 | 4.794e-05 | 0.08676687, 0.08676687, 0.08676687 | 0.08676687 | -2.2e-05 | 16.299004 | 16.299003 |
| L3 registered | 131072 | 4.794e-05 | 0.10859160, 0.10994701, 0.11547928 | 0.10859160, 0.10994701, 0.11547928 | 2.7e-05, -1.2e-05, 6.3e-06 | 12.701837 | 12.701837 |
| L4 regular | 131072 | 4.794e-05 | 0.04343103, 0.04343103, 0.04343103 | 0.04343102 | -2.2e-04 | 32.562290 | 32.562282 |
| L4 registered | 131072 | 4.794e-05 | 0.05383833, 0.05464155, 0.05527528 | 0.05383833, 0.05464157, 0.05527529 | -5.1e-05, 4.8e-04, 9.2e-05 | 25.908435 | 25.908438 |
| L5 registered | 262144 | 2.397e-05 | 0.02715374, 0.02726571, 0.02737427 | 0.02715373, 0.02726572, 0.02737427 | -9.9e-05, 4.4e-05, 8.2e-05 | 51.870007 | 51.870008 |

## 10. Curvature by counting

N(t) pools the notes of all stations: every station of the component notes on its own seams the step at which the
pulse of the origin arrives, and N(t) counts the notes of at most t. No single station holds N(t). It is a census of
the stations' notes, and the pooling rests on the declared schedule. Its fits are diagnostics of the computation.

- **Arrival rules.** `half of own maximum` is the rule of section 7. A station needs its later record for it. `fixed
  threshold` is the first step at which the seam energy reaches one number: 0.25 of the median peak energy of the
  three-seam stations of that pulse. A station applies it step by step as its record grows.
- **Window.** Steps 0 to ⌊(π/2) R/c⌋ with R/c from the spectrum. a_spec = 4π (R/c)² / (stations reached).
- **Model.** N(t) = (π/a) τ² S(κτ²) with τ = t − t0 and S(u) = 2(1 − cos √u)/u, continued to negative u. κ > 0 is the
  sphere (N_tot/2)(1 − cos(τ/R)) with R = 1/√κ. κ = 0 is the flat world. The first fit has a and κ free and t0 = 0.
  The second fit frees t0, the lead of the arrival rule.
- **Origins.** Observer 0 and the first three-seam station at or after fractions 0.31, 0.57 and 0.83 of the member list.
  Each kicks the face at its corner 0. The kick of 6 ticks runs at observer 0 only. On the regular Level 3 screen the
  faces kicked by owners 397 and 730 are images under a symmetry of the screen: their curves are equal and the spread
  over origins rests on three distinct pulses.
- **Further columns.** `best flat curve` is π t² / a with a free and t0 = 0 on the window. `half-count radius` is the step
  at which half of the reached stations are reached, times 2/π, over R/c: a quarter turn on a round sphere gives 1.
  `count through one radian over flat` is a_spec over the a of the parabola B (t − t0)² fitted on steps 0 to ⌊R/c⌋: a
  cone of 300° gives 5/6 and the same fit of the round-sphere curve gives 0.886. `arrival slope` is the robust fit of
  section 7 for that origin.

Per origin, half of own maximum:

| sphere | origin | tau | stations reached | kappa R^2 | R_count / R | a / a_spec | rms / N(T) | with lead: kappa R^2 | R_count / R | a / a_spec | lead (steps) | rms / N(T) | best flat curve: rms / N(T) | half-count radius / R | count through one radian over flat | arrival slope / (R/c) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| L3 regular | observer 0 | 3 | 1280 | 2.214 | 0.672 | 0.680 | 0.0206 | 0.976 | 1.012 | 0.998 | -2.48 | 0.0077 | 0.0571 | 0.8984 | 0.8564 | 1.0082 |
| L3 regular | observer 0 | 6 | 1280 | 3.813 | 0.512 | 0.413 | 0.0532 | 1.134 | 0.939 | 0.941 | -5.95 | 0.0105 | 0.1156 | 0.7421 | 0.8211 | 0.9910 |
| L3 regular | owner 397 | 3 | 1280 | 2.677 | 0.611 | 0.598 | 0.0276 | 1.096 | 0.955 | 0.970 | -3.22 | 0.0080 | 0.0718 | 0.8642 | 0.8556 | 1.0066 |
| L3 regular | owner 730 | 3 | 1280 | 2.677 | 0.611 | 0.598 | 0.0276 | 1.096 | 0.955 | 0.970 | -3.22 | 0.0080 | 0.0718 | 0.8642 | 0.8556 | 1.0066 |
| L3 regular | owner 1062 | 3 | 1280 | 2.563 | 0.625 | 0.617 | 0.0264 | 1.072 | 0.966 | 0.975 | -3.02 | 0.0097 | 0.0691 | 0.8680 | 0.8599 | 1.0060 |
| L3 registered | observer 0 | 3 | 1202 | 1.985 | 0.710 | 0.751 | 0.0246 | 0.434 | 1.517 | 1.241 | -2.49 | 0.0090 | 0.0511 | 0.9296 | 0.7441 | 1.0143 |
| L3 registered | observer 0 | 6 | 1202 | 4.227 | 0.486 | 0.372 | 0.0632 | 1.108 | 0.950 | 0.949 | -5.30 | 0.0071 | 0.1300 | 0.7173 | 0.7999 | 1.0362 |
| L3 registered | owner 402 | 3 | 1202 | 3.696 | 0.520 | 0.447 | 0.0406 | 1.531 | 0.808 | 0.820 | -3.22 | 0.0071 | 0.1046 | 0.7833 | 0.9292 | 1.1322 |
| L3 registered | owner 730 | 3 | 1202 | 2.859 | 0.591 | 0.567 | 0.0379 | 0.662 | 1.229 | 1.142 | -3.66 | 0.0071 | 0.0782 | 0.8531 | 0.7436 | 1.0011 |
| L3 registered | owner 1064 | 3 | 1202 | 2.956 | 0.582 | 0.585 | 0.0272 | 1.393 | 0.847 | 0.912 | -2.25 | 0.0092 | 0.0776 | 0.8798 | 0.8749 | 1.2068 |
| L4 regular | observer 0 | 3 | 5120 | 1.382 | 0.851 | 0.877 | 0.0084 | 0.934 | 1.035 | 1.009 | -1.75 | 0.0057 | 0.0333 | 0.9655 | 0.8356 | 1.0059 |
| L4 regular | observer 0 | 6 | 5120 | 2.349 | 0.653 | 0.649 | 0.0206 | 1.105 | 0.951 | 0.955 | -5.08 | 0.0059 | 0.0627 | 0.8887 | 0.8444 | 0.9921 |
| L4 regular | owner 1587 | 3 | 5120 | 1.802 | 0.745 | 0.778 | 0.0117 | 1.040 | 0.981 | 0.987 | -3.01 | 0.0031 | 0.0447 | 0.9358 | 0.8655 | 1.0051 |
| L4 regular | owner 2918 | 3 | 5120 | 1.849 | 0.735 | 0.766 | 0.0127 | 1.028 | 0.987 | 0.990 | -3.27 | 0.0034 | 0.0460 | 0.9328 | 0.8738 | 1.0020 |
| L4 regular | owner 4250 | 3 | 5120 | 1.835 | 0.738 | 0.771 | 0.0121 | 1.048 | 0.977 | 0.985 | -3.12 | 0.0031 | 0.0455 | 0.9342 | 0.8721 | 1.0037 |
| L4 registered | observer 0 | 3 | 4850 | 1.584 | 0.795 | 0.875 | 0.0080 | 1.231 | 0.901 | 0.971 | -1.02 | 0.0064 | 0.0376 | 0.9979 | 0.8315 | 1.0082 |
| L4 registered | observer 0 | 6 | 4850 | 2.724 | 0.606 | 0.596 | 0.0241 | 1.272 | 0.887 | 0.919 | -4.55 | 0.0051 | 0.0729 | 0.8701 | 0.8562 | 0.9950 |
| L4 registered | owner 1588 | 3 | 4850 | 2.148 | 0.682 | 0.790 | 0.0133 | 1.289 | 0.881 | 1.019 | -2.56 | 0.0031 | 0.0529 | 0.9910 | 0.8177 | 1.0439 |
| L4 registered | owner 2919 | 3 | 4850 | 2.176 | 0.678 | 0.755 | 0.0181 | 1.047 | 0.977 | 1.068 | -3.54 | 0.0042 | 0.0553 | 0.9645 | 0.7946 | 0.9876 |
| L4 registered | owner 4251 | 3 | 4850 | 1.994 | 0.708 | 0.806 | 0.0114 | 1.251 | 0.894 | 1.005 | -2.21 | 0.0039 | 0.0487 | 0.9879 | 0.8235 | 1.0032 |
| L5 regular | observer 0 | 3 | 20480 | 0.938 | 1.032 | 1.006 | 0.0038 | 0.798 | 1.119 | 1.051 | -1.07 | 0.0034 | 0.0210 | 0.9996 | 0.8336 | 0.9970 |
| L5 regular | observer 0 | 6 | 20480 | 1.440 | 0.833 | 0.854 | 0.0087 | 0.888 | 1.061 | 1.016 | -4.31 | 0.0044 | 0.0342 | 0.9568 | 0.8297 | 0.9925 |
| L5 regular | owner 6349 | 3 | 20480 | 1.411 | 0.842 | 0.884 | 0.0054 | 1.035 | 0.983 | 0.993 | -2.85 | 0.0018 | 0.0327 | 0.9745 | 0.8688 | 1.0063 |
| L5 regular | owner 11674 | 3 | 20480 | 1.455 | 0.829 | 0.870 | 0.0059 | 1.035 | 0.983 | 0.990 | -3.19 | 0.0011 | 0.0337 | 0.9663 | 0.8830 | 1.0158 |
| L5 regular | owner 16998 | 3 | 20480 | 1.417 | 0.840 | 0.878 | 0.0057 | 1.007 | 0.996 | 0.996 | -3.12 | 0.0011 | 0.0328 | 0.9677 | 0.8753 | 1.0240 |
| L5 registered | observer 0 | 3 | 19418 | 1.120 | 0.945 | 1.040 | 0.0054 | 0.927 | 1.038 | 1.104 | -1.16 | 0.0048 | 0.0257 | 1.0530 | 0.7626 | 1.0233 |
| L5 registered | observer 0 | 6 | 19418 | 1.653 | 0.778 | 0.824 | 0.0105 | 0.959 | 1.021 | 1.023 | -4.31 | 0.0042 | 0.0397 | 0.9575 | 0.8206 | 0.9921 |
| L5 registered | owner 6344 | 3 | 19418 | 1.336 | 0.865 | 0.986 | 0.0077 | 0.799 | 1.119 | 1.169 | -3.34 | 0.0023 | 0.0310 | 1.0360 | 0.7524 | 0.9862 |
| L5 registered | owner 11671 | 3 | 19418 | 1.392 | 0.847 | 0.977 | 0.0099 | 0.745 | 1.158 | 1.201 | -4.08 | 0.0041 | 0.0328 | 1.0357 | 0.7815 | 0.9873 |
| L5 registered | owner 17000 | 3 | 19418 | 1.559 | 0.801 | 0.905 | 0.0082 | 0.986 | 1.007 | 1.080 | -3.50 | 0.0018 | 0.0364 | 1.0031 | 0.8184 | 0.9910 |
| L6 regular | observer 0 | 3 | 81920 | 0.685 | 1.209 | 1.091 | 0.0029 | 0.682 | 1.211 | 1.092 | -0.04 | 0.0029 | 0.0149 | 1.0196 | 0.8133 | 1.0486 |
| L6 regular | observer 0 | 6 | 81920 | 0.923 | 1.041 | 0.993 | 0.0044 | 0.759 | 1.148 | 1.046 | -2.50 | 0.0039 | 0.0206 | 0.9892 | 0.8287 | 0.9900 |
| L6 regular | owner 25395 | 3 | 81920 | 1.209 | 0.909 | 0.951 | 0.0032 | 0.980 | 1.010 | 1.020 | -3.43 | 0.0011 | 0.0271 | 0.9957 | 0.8567 | 1.0487 |
| L6 regular | owner 46694 | 3 | 81920 | 1.290 | 0.880 | 0.934 | 0.0031 | 1.063 | 0.970 | 1.000 | -3.36 | 0.0008 | 0.0291 | 0.9941 | 0.8697 | 1.0411 |
| L6 regular | owner 67994 | 3 | 81920 | 1.270 | 0.887 | 0.938 | 0.0032 | 1.039 | 0.981 | 1.006 | -3.44 | 0.0008 | 0.0286 | 0.9936 | 0.8668 | 1.0422 |
| L6 registered | observer 0 | 3 | 77674 | 0.822 | 1.103 | 1.146 | 0.0024 | 0.704 | 1.192 | 1.189 | -1.42 | 0.0019 | 0.0178 | 1.0661 | 0.7605 | 1.0004 |
| L6 registered | observer 0 | 6 | 77674 | 1.084 | 0.960 | 0.976 | 0.0041 | 0.870 | 1.072 | 1.043 | -2.57 | 0.0031 | 0.0242 | 0.9972 | 0.8291 | 0.9897 |
| L6 registered | owner 25390 | 3 | 77674 | 1.060 | 0.971 | 1.099 | 0.0063 | 0.615 | 1.275 | 1.268 | -5.56 | 0.0023 | 0.0241 | 1.0749 | 0.7130 | 1.0098 |
| L6 registered | owner 46693 | 3 | 77674 | 1.230 | 0.901 | 1.010 | 0.0039 | 0.939 | 1.032 | 1.106 | -3.49 | 0.0008 | 0.0276 | 1.0368 | 0.7980 | 1.0148 |
| L6 registered | owner 67996 | 3 | 77674 | 1.393 | 0.847 | 0.938 | 0.0057 | 0.986 | 1.007 | 1.064 | -4.90 | 0.0014 | 0.0317 | 1.0054 | 0.8370 | 0.9899 |

Mean ± standard deviation over the four origins (kick of 3 ticks), both arrival rules:

| sphere | window (steps) | arrival rule | kappa R^2 | R_count / R | a / a_spec | with lead: kappa R^2 | R_count / R | a / a_spec | lead (steps) | half-count radius / R | count through one radian over flat | sphere fit rms / N(T) | flat fit rms / N(T) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| L3 regular | 0 to 25 | half of own maximum | 2.533 ± 0.219 | 0.630 ± 0.029 | 0.623 ± 0.039 | 1.060 ± 0.057 | 0.972 ± 0.027 | 0.978 ± 0.013 | -2.983 ± 0.348 | 0.874 ± 0.017 | 0.857 ± 0.002 | 0.026 ± 0.003 | 0.067 ± 0.007 |
| L3 regular | 0 to 25 | fixed threshold | 3.249 ± 0.094 | 0.555 ± 0.008 | 0.521 ± 0.020 | 0.726 ± 0.057 | 1.176 ± 0.045 | 1.195 ± 0.022 | -5.892 ± 0.436 | 0.842 ± 0.010 | 0.690 ± 0.012 | 0.048 ± 0.002 | 0.098 ± 0.002 |
| L3 registered | 0 to 19 | half of own maximum | 2.874 ± 0.701 | 0.601 ± 0.079 | 0.588 ± 0.125 | 1.005 ± 0.539 | 1.100 ± 0.337 | 1.029 ± 0.196 | -2.907 ± 0.650 | 0.861 ± 0.061 | 0.823 ± 0.094 | 0.033 ± 0.008 | 0.078 ± 0.022 |
| L3 registered | 0 to 19 | fixed threshold | 4.163 ± 0.451 | 0.492 ± 0.028 | 0.420 ± 0.069 | 0.784 ± 0.404 | 1.253 ± 0.423 | 1.250 ± 0.263 | -6.274 ± 0.937 | 0.788 ± 0.064 | 0.639 ± 0.066 | 0.070 ± 0.011 | 0.132 ± 0.018 |
| L4 regular | 0 to 51 | half of own maximum | 1.717 ± 0.225 | 0.767 ± 0.056 | 0.798 ± 0.053 | 1.012 ± 0.053 | 0.995 ± 0.027 | 0.993 ± 0.011 | -2.787 ± 0.701 | 0.942 ± 0.016 | 0.862 ± 0.018 | 0.011 ± 0.002 | 0.042 ± 0.006 |
| L4 regular | 0 to 51 | fixed threshold | 2.193 ± 0.208 | 0.677 ± 0.035 | 0.712 ± 0.044 | 0.759 ± 0.086 | 1.152 ± 0.071 | 1.136 ± 0.028 | -6.203 ± 0.535 | 0.926 ± 0.015 | 0.764 ± 0.019 | 0.023 ± 0.002 | 0.058 ± 0.006 |
| L4 registered | 0 to 40 | half of own maximum | 1.976 ± 0.273 | 0.716 ± 0.054 | 0.807 ± 0.050 | 1.204 ± 0.108 | 0.913 ± 0.043 | 1.016 ± 0.040 | -2.334 ± 1.040 | 0.985 ± 0.014 | 0.817 ± 0.016 | 0.013 ± 0.004 | 0.049 ± 0.008 |
| L4 registered | 0 to 40 | fixed threshold | 2.958 ± 0.222 | 0.582 ± 0.022 | 0.605 ± 0.042 | 1.153 ± 0.139 | 0.935 ± 0.053 | 1.047 ± 0.059 | -5.915 ± 0.742 | 0.908 ± 0.024 | 0.767 ± 0.028 | 0.032 ± 0.005 | 0.082 ± 0.009 |
| L5 regular | 0 to 102 | half of own maximum | 1.305 ± 0.245 | 0.886 ± 0.098 | 0.909 ± 0.064 | 0.969 ± 0.115 | 1.020 ± 0.066 | 1.007 ± 0.029 | -2.557 ± 1.004 | 0.977 ± 0.015 | 0.865 ± 0.022 | 0.005 ± 0.001 | 0.030 ± 0.006 |
| L5 regular | 0 to 102 | fixed threshold | 1.622 ± 0.233 | 0.790 ± 0.064 | 0.840 ± 0.056 | 0.823 ± 0.108 | 1.108 ± 0.080 | 1.082 ± 0.030 | -6.403 ± 1.008 | 0.964 ± 0.014 | 0.807 ± 0.022 | 0.012 ± 0.002 | 0.039 ± 0.006 |
| L5 registered | 0 to 81 | half of own maximum | 1.352 ± 0.181 | 0.865 ± 0.060 | 0.977 ± 0.055 | 0.864 ± 0.111 | 1.081 ± 0.070 | 1.138 ± 0.056 | -3.019 ± 1.283 | 1.032 ± 0.021 | 0.779 ± 0.029 | 0.008 ± 0.002 | 0.031 ± 0.004 |
| L5 registered | 0 to 81 | fixed threshold | 2.228 ± 0.213 | 0.672 ± 0.033 | 0.736 ± 0.046 | 1.119 ± 0.084 | 0.947 ± 0.035 | 1.032 ± 0.026 | -6.997 ± 0.878 | 0.953 ± 0.017 | 0.808 ± 0.024 | 0.017 ± 0.003 | 0.057 ± 0.006 |
| L6 regular | 0 to 204 | half of own maximum | 1.113 ± 0.288 | 0.971 ± 0.159 | 0.978 ± 0.076 | 0.941 ± 0.176 | 1.043 ± 0.113 | 1.030 ± 0.042 | -2.567 ± 1.688 | 1.001 ± 0.013 | 0.852 ± 0.026 | 0.003 ± 0.000 | 0.025 ± 0.007 |
| L6 regular | 0 to 204 | fixed threshold | 1.282 ± 0.259 | 0.896 ± 0.108 | 0.924 ± 0.068 | 0.858 ± 0.133 | 1.088 ± 0.095 | 1.054 ± 0.035 | -6.518 ± 1.934 | 0.983 ± 0.015 | 0.834 ± 0.026 | 0.006 ± 0.001 | 0.029 ± 0.006 |
| L6 registered | 0 to 162 | half of own maximum | 1.126 ± 0.245 | 0.956 ± 0.111 | 1.048 ± 0.092 | 0.811 ± 0.179 | 1.126 ± 0.128 | 1.157 ± 0.091 | -3.845 ± 1.831 | 1.046 ± 0.031 | 0.777 ± 0.053 | 0.005 ± 0.002 | 0.025 ± 0.006 |
| L6 registered | 0 to 162 | fixed threshold | 1.939 ± 0.294 | 0.723 ± 0.061 | 0.796 ± 0.066 | 1.252 ± 0.182 | 0.900 ± 0.072 | 0.976 ± 0.052 | -8.225 ± 1.421 | 0.972 ± 0.018 | 0.854 ± 0.029 | 0.010 ± 0.002 | 0.047 ± 0.008 |

The curves without free parameter (R and a from the spectrum) at the end of the window and their rms distance from N(t):

| sphere | origin | window end T (steps) | N(T) | sphere curve at T | flat curve at T | rms sphere, window | rms flat, window | rms sphere, to the antipode | rms flat, to the antipode | stations reached | never reached |
|---|---|---|---|---|---|---|---|---|---|---|---|
| L3 regular | 0 | 25 | 720 | 616 | 753 | 73.6 | 45.9 | 71.2 | 729.8 | 1280 | 0 |
| L3 regular | 1 | 25 | 753 | 616 | 753 | 99.1 | 68.7 | 92.2 | 730.2 | 1280 | 0 |
| L3 regular | 2 | 25 | 753 | 616 | 753 | 99.1 | 68.7 | 92.2 | 730.2 | 1280 | 0 |
| L3 regular | 3 | 25 | 736 | 616 | 753 | 92.8 | 62.9 | 87.2 | 727.1 | 1280 | 0 |
| L3 registered | 0 | 19 | 620 | 556 | 672 | 47.6 | 31.7 | 40.1 | 654.0 | 1202 | 76 |
| L3 registered | 1 | 19 | 750 | 556 | 672 | 153.9 | 124.7 | 127.4 | 677.8 | 1202 | 76 |
| L3 registered | 2 | 19 | 702 | 556 | 672 | 104.2 | 76.2 | 93.9 | 673.4 | 1202 | 76 |
| L3 registered | 3 | 19 | 660 | 556 | 672 | 88.0 | 63.1 | 98.8 | 710.8 | 1202 | 76 |
| L4 regular | 0 | 51 | 2660 | 2548 | 3140 | 100.0 | 138.0 | 96.2 | 2768.5 | 5120 | 0 |
| L4 regular | 1 | 51 | 2781 | 2548 | 3140 | 182.0 | 128.1 | 172.3 | 2761.7 | 5120 | 0 |
| L4 regular | 2 | 51 | 2812 | 2548 | 3140 | 195.4 | 130.7 | 179.9 | 2773.9 | 5120 | 0 |
| L4 regular | 3 | 51 | 2799 | 2548 | 3140 | 189.4 | 129.7 | 176.6 | 2765.8 | 5120 | 0 |
| L4 registered | 0 | 40 | 2378 | 2360 | 2890 | 68.0 | 154.0 | 187.3 | 2769.8 | 4850 | 263 |
| L4 registered | 1 | 40 | 2395 | 2360 | 2890 | 108.3 | 164.7 | 180.9 | 2770.9 | 4850 | 263 |
| L4 registered | 2 | 40 | 2478 | 2360 | 2890 | 154.6 | 147.5 | 177.7 | 2750.2 | 4850 | 263 |
| L4 registered | 3 | 40 | 2405 | 2360 | 2890 | 104.3 | 154.6 | 146.6 | 2741.5 | 4850 | 263 |
| L5 regular | 0 | 102 | 10205 | 10197 | 12566 | 44.9 | 795.3 | 145.2 | 10922.9 | 20480 | 0 |
| L5 regular | 1 | 102 | 10585 | 10197 | 12566 | 333.9 | 588.8 | 322.9 | 10925.8 | 20480 | 0 |
| L5 regular | 2 | 102 | 10713 | 10197 | 12566 | 385.4 | 559.0 | 376.0 | 10939.6 | 20480 | 0 |
| L5 regular | 3 | 102 | 10686 | 10197 | 12566 | 367.4 | 563.9 | 350.9 | 10911.3 | 20480 | 0 |
| L5 registered | 0 | 81 | 8932 | 9620 | 11838 | 259.9 | 1017.8 | 675.8 | 10682.5 | 19418 | 1012 |
| L5 registered | 1 | 81 | 9140 | 9620 | 11838 | 191.3 | 945.8 | 587.7 | 10656.4 | 19418 | 1012 |
| L5 registered | 2 | 81 | 9149 | 9620 | 11838 | 200.4 | 946.7 | 601.6 | 10673.2 | 19418 | 1012 |
| L5 registered | 3 | 81 | 9579 | 9620 | 11838 | 168.8 | 749.7 | 433.0 | 10561.2 | 19418 | 1012 |
| L6 regular | 0 | 204 | 39605 | 40793 | 50271 | 836.0 | 3919.6 | 1754.9 | 44206.5 | 81920 | 0 |
| L6 regular | 1 | 204 | 41067 | 40793 | 50271 | 454.1 | 2949.8 | 1138.9 | 43946.7 | 81920 | 0 |
| L6 regular | 2 | 204 | 41150 | 40793 | 50271 | 592.7 | 2875.2 | 1091.9 | 43900.8 | 81920 | 0 |
| L6 regular | 3 | 204 | 41172 | 40793 | 50271 | 564.0 | 2887.0 | 1058.4 | 43880.6 | 81920 | 0 |
| L6 registered | 0 | 162 | 34884 | 38629 | 47588 | 1923.3 | 4892.1 | 2882.4 | 42712.1 | 77674 | 4029 |
| L6 registered | 1 | 162 | 34660 | 38629 | 47588 | 1822.0 | 4825.2 | 3259.6 | 42975.3 | 77674 | 4029 |
| L6 registered | 2 | 162 | 36562 | 38629 | 47588 | 834.4 | 3884.1 | 2032.6 | 42428.3 | 77674 | 4029 |
| L6 registered | 3 | 162 | 38297 | 38629 | 47588 | 425.7 | 3106.6 | 1104.9 | 41868.1 | 77674 | 4029 |

Flat-world deficit 1 − N(t) / (π (ct)² / a) at ct/R = 0.25 to 1.5 (kick of 3 ticks, half of own maximum):

L4 regular, steps 8, 16, 24, 33, 41, 49

| ct/R | 0.246 | 0.491 | 0.737 | 1.013 | 1.259 | 1.505 |
|---|---|---|---|---|---|---|
| leading (ct/R)^2 / 12 | 0.0050 | 0.0201 | 0.0453 | 0.0856 | 0.1321 | 0.1887 |
| round sphere | 0.0050 | 0.0200 | 0.0445 | 0.0827 | 0.1253 | 0.1750 |
| origin 0, spectral a | -0.6179 | -0.2134 | -0.0858 | -0.0079 | +0.0440 | +0.1254 |
| origin 0, spectral a, fitted lead | -0.0897 | +0.0138 | +0.0566 | +0.0910 | +0.1206 | +0.1846 |
| origin 0, fitted a | -0.4189 | -0.0642 | +0.0478 | +0.1161 | +0.1616 | +0.2330 |
| origin 1, spectral a | -0.9415 | -0.4108 | -0.2181 | -0.0938 | +0.0026 | +0.0916 |
| origin 1, spectral a, fitted lead | -0.0242 | +0.0011 | +0.0386 | +0.0816 | +0.1346 | +0.1938 |
| origin 1, fitted a | -0.5110 | -0.0980 | +0.0520 | +0.1487 | +0.2238 | +0.2930 |
| origin 2, spectral a | -0.9415 | -0.4464 | -0.2540 | -0.1083 | -0.0003 | +0.0823 |
| origin 2, spectral a, fitted lead | +0.0214 | +0.0027 | +0.0285 | +0.0825 | +0.1419 | +0.1935 |
| origin 2, fitted a | -0.4870 | -0.1078 | +0.0395 | +0.1512 | +0.2338 | +0.2971 |
| origin 3, spectral a | -0.9415 | -0.4270 | -0.2325 | -0.1022 | -0.0028 | +0.0888 |
| origin 3, spectral a, fitted lead | -0.0051 | +0.0006 | +0.0347 | +0.0799 | +0.1340 | +0.1946 |
| origin 3, fitted a | -0.4961 | -0.0996 | +0.0503 | +0.1507 | +0.2272 | +0.2979 |

L4 registered, steps 6, 13, 19, 26, 32, 39

| ct/R | 0.232 | 0.502 | 0.733 | 1.004 | 1.235 | 1.505 |
|---|---|---|---|---|---|---|
| leading (ct/R)^2 / 12 | 0.0045 | 0.0210 | 0.0448 | 0.0839 | 0.1271 | 0.1888 |
| round sphere | 0.0045 | 0.0208 | 0.0440 | 0.0812 | 0.1208 | 0.1751 |
| origin 0, spectral a | -0.6916 | -0.1662 | -0.0551 | +0.0156 | +0.0669 | +0.1621 |
| origin 0, spectral a, fitted lead | -0.2349 | -0.0023 | +0.0499 | +0.0887 | +0.1238 | +0.2044 |
| origin 0, fitted a | -0.4798 | -0.0202 | +0.0770 | +0.1389 | +0.1837 | +0.2670 |
| origin 1, spectral a | -0.7685 | -0.3463 | -0.1747 | -0.0302 | +0.0609 | +0.1618 |
| origin 1, spectral a, fitted lead | +0.1319 | +0.0607 | +0.0880 | +0.1464 | +0.1951 | +0.2620 |
| origin 1, fitted a | -0.3975 | -0.0639 | +0.0717 | +0.1859 | +0.2579 | +0.3376 |
| origin 2, spectral a | -1.3836 | -0.4938 | -0.2514 | -0.0728 | +0.0188 | +0.1239 |
| origin 2, spectral a, fitted lead | +0.0570 | +0.0772 | +0.1108 | +0.1689 | +0.2045 | +0.2636 |
| origin 2, fitted a | -0.8003 | -0.1282 | +0.0549 | +0.1897 | +0.2589 | +0.3383 |
| origin 3, spectral a | -1.0453 | -0.3136 | -0.1440 | -0.0360 | +0.0458 | +0.1563 |
| origin 3, spectral a, fitted lead | -0.0927 | +0.0403 | +0.0819 | +0.1199 | +0.1650 | +0.2443 |
| origin 3, fitted a | -0.6486 | -0.0588 | +0.0778 | +0.1649 | +0.2308 | +0.3199 |

L5 regular, steps 16, 33, 49, 65, 81, 98

| ct/R | 0.246 | 0.507 | 0.753 | 0.998 | 1.244 | 1.505 |
|---|---|---|---|---|---|---|
| leading (ct/R)^2 / 12 | 0.0050 | 0.0214 | 0.0472 | 0.0831 | 0.1290 | 0.1888 |
| round sphere | 0.0050 | 0.0212 | 0.0463 | 0.0803 | 0.1225 | 0.1751 |
| origin 0, spectral a | -0.2128 | -0.0074 | +0.0569 | +0.0829 | +0.1198 | +0.1728 |
| origin 0, spectral a, fitted lead | -0.0658 | +0.0548 | +0.0967 | +0.1123 | +0.1426 | +0.1906 |
| origin 0, fitted a | -0.2197 | -0.0131 | +0.0515 | +0.0777 | +0.1148 | +0.1681 |
| origin 1, spectral a | -0.4554 | -0.1716 | -0.0600 | -0.0010 | +0.0640 | +0.1385 |
| origin 1, spectral a, fitted lead | -0.0482 | +0.0075 | +0.0534 | +0.0814 | +0.1267 | +0.1866 |
| origin 1, fitted a | -0.2867 | -0.0358 | +0.0628 | +0.1150 | +0.1725 | +0.2384 |
| origin 2, spectral a | -0.4554 | -0.1951 | -0.0821 | -0.0133 | +0.0576 | +0.1294 |
| origin 2, spectral a, fitted lead | -0.0119 | +0.0062 | +0.0461 | +0.0792 | +0.1276 | +0.1834 |
| origin 2, fitted a | -0.2662 | -0.0398 | +0.0585 | +0.1184 | +0.1801 | +0.2425 |
| origin 3, spectral a | -0.4554 | -0.1845 | -0.0717 | -0.0068 | +0.0591 | +0.1309 |
| origin 3, spectral a, fitted lead | -0.0191 | +0.0113 | +0.0528 | +0.0833 | +0.1276 | +0.1838 |
| origin 3, fitted a | -0.2772 | -0.0395 | +0.0595 | +0.1164 | +0.1743 | +0.2374 |

L5 registered, steps 13, 26, 39, 52, 65, 78

| ct/R | 0.251 | 0.501 | 0.752 | 1.003 | 1.253 | 1.504 |
|---|---|---|---|---|---|---|
| leading (ct/R)^2 / 12 | 0.0052 | 0.0209 | 0.0471 | 0.0838 | 0.1309 | 0.1884 |
| round sphere | 0.0052 | 0.0208 | 0.0462 | 0.0810 | 0.1242 | 0.1748 |
| origin 0, spectral a | -0.1904 | +0.0219 | +0.1062 | +0.1322 | +0.1619 | +0.2270 |
| origin 0, spectral a, fitted lead | -0.0041 | +0.1033 | +0.1568 | +0.1695 | +0.1909 | +0.2494 |
| origin 0, fitted a | -0.2377 | -0.0169 | +0.0707 | +0.0978 | +0.1287 | +0.1963 |
| origin 1, spectral a | -0.3839 | -0.0798 | +0.0293 | +0.1119 | +0.1599 | +0.2150 |
| origin 1, spectral a, fitted lead | +0.1240 | +0.1521 | +0.1764 | +0.2159 | +0.2400 | +0.2782 |
| origin 1, fitted a | -0.3649 | -0.0649 | +0.0426 | +0.1241 | +0.1715 | +0.2258 |
| origin 2, spectral a | -0.3380 | -0.0839 | +0.0191 | +0.0953 | +0.1661 | +0.2092 |
| origin 2, spectral a, fitted lead | +0.2248 | +0.1902 | +0.1960 | +0.2221 | +0.2617 | +0.2858 |
| origin 2, fitted a | -0.3072 | -0.0589 | +0.0417 | +0.1161 | +0.1853 | +0.2274 |
| origin 3, spectral a | -0.4626 | -0.1560 | -0.0327 | +0.0387 | +0.1149 | +0.1771 |
| origin 3, spectral a, fitted lead | +0.0923 | +0.1022 | +0.1305 | +0.1562 | +0.2031 | +0.2463 |
| origin 3, fitted a | -0.3237 | -0.0462 | +0.0654 | +0.1300 | +0.1990 | +0.2553 |

Observer 0 stands at a corner of the regular screen. Rays on a flat-faced icosahedron of equal area give the count
(5/6) π t² / a round a corner up to one edge (1.2046 R):

| sphere | kappa R^2: rays / tau 3 / tau 6 | a / a_spec: rays / tau 3 / tau 6 | half-count radius / R: rays / tau 3 / tau 6 | count through one radian over flat: rays / tau 3 / tau 6 | same fit of the round-sphere curve |
|---|---|---|---|---|---|
| L3 regular | 0.353 / 2.214 / 3.813 | 1.160 / 0.680 / 0.413 | 1.0176 / 0.8984 / 0.7421 | 0.8333 / 0.8564 / 0.8211 | 0.8855 |
| L4 regular | 0.379 / 1.382 / 2.349 | 1.157 / 0.877 / 0.649 | 1.0176 / 0.9655 / 0.8887 | 0.8333 / 0.8356 / 0.8444 | 0.8881 |
| L5 regular | 0.370 / 0.938 / 1.440 | 1.158 / 1.006 / 0.854 | 1.0176 / 0.9996 / 0.9568 | 0.8333 / 0.8336 / 0.8297 | 0.8863 |
| L6 regular | 0.365 / 0.685 / 0.923 | 1.159 / 1.091 / 0.993 | 1.0176 / 1.0196 / 0.9892 | 0.8333 / 0.8133 / 0.8287 | 0.8871 |

- **Two-parameter fit.** Kick of 3 ticks: κR² is 1.4 to 2.2 at Level 4, 0.9 to 1.6 at Level 5 and 0.7 to 1.4 at Level 6.
  R_count/R = 0.767 ± 0.056 and 0.716 ± 0.054 (Level 4 regular and registered), 0.886 ± 0.098 and 0.865 ± 0.060 (Level
  5), 0.971 ± 0.159 and 0.956 ± 0.111 (Level 6). The lead of the arrival rule (0 to 6 steps) acts like extra curvature,
  less so as the window grows. From a corner of the regular screen the same fit of the ray count gives 0.35 to 0.38.
- **With the lead as third parameter.** κR² = 1.012 ± 0.053 (Level 4 regular), 1.204 ± 0.108 (Level 4 registered),
  0.969 ± 0.115 and 0.864 ± 0.111 (Level 5), 0.941 ± 0.176 and 0.811 ± 0.179 (Level 6). R_count/R = 0.995 ± 0.027,
  0.913 ± 0.043, 1.020 ± 0.066, 1.081 ± 0.070, 1.043 ± 0.113 and 1.126 ± 0.128 in the same order. a/a_spec =
  0.993 ± 0.011, 1.016 ± 0.040, 1.007 ± 0.029, 1.138 ± 0.056, 1.030 ± 0.042 and 1.157 ± 0.091.
- **Flat world.** The best flat curve leaves 0.042 and 0.049 of N(T) at Level 4 and 0.030 and 0.031 at Level 5, against
  0.011, 0.013, 0.005 and 0.008 for the sphere fit.
- **Half count.** Half of the stations are reached at 0.942 ± 0.016 (Level 4 regular), 0.985 ± 0.014 (Level 4
  registered), 0.977 ± 0.015 and 1.032 ± 0.021 (Level 5), 1.001 ± 0.013 and 1.046 ± 0.031 (Level 6) of the quarter turn
  (π/2) R/c.
- **Corner.** From observer 0 the count through one radian is 0.813 to 0.856 of the flat count on the regular screens
  (cone: 0.8333, round sphere: 0.886). From the other three origins of the regular screens it is 0.857 to 0.883 at
  Levels 4 to 6.
- **Deficit.** Origins 1 to 3 of the regular screens, spectral a. With the lead left in, the deficit is negative up to
  ct/R = 1.25 at Level 4, 1.0 at Level 5 and 0.75 at Level 6. With the fitted lead removed it stands within 0.020 of the
  leading value from ct/R = 0.5 on at Level 4, within 0.006 from 0.75 on at Level 5 (0.010 to 0.015 below it at 0.5) and
  within 0.027 from 0.25 on at Level 6. On registered Levels 5 and 6 the same deficit stands 0.04 to 0.24 above the
  leading value: the count is short.
- **Registered spheres.** 263 (Level 4), 1,012 (Level 5) and 4,029 (Level 6) members hold no live seam and are never
  reached. Late stations pull the counts down: N(T) is 8,932 against 9,620 for the sphere curve at Level 5, and the
  fit with lead gives a/a_spec = 1.138 ± 0.056 (Level 5) and 1.157 ± 0.091 (Level 6). The robust fit of section 7 trims
  6 % to 14 % of the three-seam stations as late for the same kick. With the kick of 6 ticks the fit with lead at
  observer 0 gives a/a_spec = 0.919, 1.023 and 1.043 at registered Levels 4 to 6.
- **Level 3.** The window holds 19 to 25 steps. The fits spread by 0.2 to 0.7 in κR² over the origins.

## 11. Angle excess of light triangles

Each of three named stations reads on its own seams the bearings of the pulses of the other two. The difference of the
two bearings is its interior angle. The three stations compare the sum with 180°.

- **Triangles.** Three target directions at the circumradius 0.5867 rad round a centre, 120° apart: the sides are 1 rad.
  A round sphere gives the excess Area/R² = 28.40°. Each target is served by the nearest station with three live
  seams, three single native corner faces and a seam spread of at least 0.001.
- **Kinds.** `corner inside`: the centre is one of the twelve corners of the screen, turned by −8°, −4°, 0°, 4°, 8°, 12°.
  `no corner inside`: the centre lies between three neighbouring corners, turned by −20°, −10°, 0°, 10°, 20°. Registered
  spheres: 12 and 20 centres, 172 triangles. Regular screens: one centre per kind, 11 triangles (all centres of a kind
  are copies).
- **Emission.** A station kicks its three corner faces with weights 1/area, so the source sits at its own direction.
- **Area.** Stations inside are counted on the light sky. The sides are arcs of great circles there. A station on a
  side counts one half. A corner station counts its interior angle over 360°. Area/R² = 4π · inside / members.
- **Error of one excess.** Six bearings enter. √6 times the rms bearing error of section 9 (stations with regular
  surroundings) gives the error of one excess.

Kick of 6 ticks, mean excess per kind. The standard error comes from the centres, or from the turns where the kind has
one centre:

| sphere | reader | corner inside: mean excess ± se (deg) | sd | no corner inside: mean ± se | sd | difference | weighted by placement | from the count, same weights | bearing rms in the triangles | error of one excess, from section 9 |
|---|---|---|---|---|---|---|---|---|---|---|
| L4 regular | `sky_sides_through_arrival` | 58.2 ± 6.9 | 16.9 | 9.0 ± 12.2 | 27.3 | 49.2 ± 14.0 | 32.3 ± 7.2 | 28.25 | 5.67 | 12.8 |
| L4 regular | `sky_sides_through_largest_energy` | 55.4 ± 4.5 | 10.9 | 8.4 ± 8.0 | 18.0 | 47.0 ± 9.2 | 30.6 ± 4.7 | 28.25 | 4.72 | 10.6 |
| L4 regular | `tripod_120_through_arrival` | 56.1 ± 6.8 | 16.6 | 11.0 ± 11.8 | 26.4 | 45.1 ± 13.6 | 32.3 ± 7.0 | 28.25 | 5.36 | 12.6 |
| L4 regular | `tripod_120_through_largest_energy` | 53.2 ± 4.3 | 10.6 | 10.4 ± 7.6 | 17.0 | 42.8 ± 8.8 | 30.7 ± 4.5 | 28.25 | 4.37 | 10.5 |
| L4 registered | `sky_sides_through_arrival` | 56.4 ± 10.1 | 36.3 | 5.3 ± 4.9 | 28.1 | 51.1 ± 11.2 | 29.5 ± 5.4 | 28.86 | 11.32 | 24.3 |
| L4 registered | `sky_sides_through_largest_energy` | 51.4 ± 7.3 | 26.2 | 10.5 ± 3.8 | 21.0 | 40.9 ± 8.2 | 29.9 ± 4.0 | 28.86 | 8.43 | 18.1 |
| L4 registered | `tripod_120_through_arrival` | 46.8 ± 10.1 | 44.2 | 6.5 ± 6.7 | 37.2 | 40.3 ± 12.2 | 25.5 ± 6.0 | 28.86 | 13.44 | 31.0 |
| L4 registered | `tripod_120_through_largest_energy` | 41.5 ± 8.7 | 39.6 | 11.1 ± 5.9 | 32.5 | 30.4 ± 10.5 | 25.5 ± 5.1 | 28.86 | 11.85 | 27.6 |
| L5 regular | `sky_sides_through_arrival` | 66.7 ± 2.9 | 7.1 | -4.4 ± 10.2 | 22.8 | 71.2 ± 10.6 | 29.3 ± 5.5 | 28.33 | 6.82 | 15.3 |
| L5 regular | `sky_sides_through_largest_energy` | 64.9 ± 1.8 | 4.4 | -3.5 ± 6.3 | 14.2 | 68.4 ± 6.6 | 28.9 ± 3.4 | 28.33 | 6.16 | 13.4 |
| L5 regular | `tripod_120_through_arrival` | 64.5 ± 2.9 | 7.1 | -2.4 ± 10.1 | 22.5 | 66.9 ± 10.5 | 29.3 ± 5.5 | 28.33 | 6.52 | 14.9 |
| L5 regular | `tripod_120_through_largest_energy` | 62.7 ± 1.8 | 4.4 | -1.5 ± 6.2 | 13.9 | 64.1 ± 6.5 | 28.9 ± 3.4 | 28.33 | 5.83 | 13.1 |
| L5 registered | `sky_sides_through_arrival` | 52.9 ± 5.1 | 21.2 | 2.2 ± 3.6 | 22.2 | 50.7 ± 6.2 | 26.2 ± 3.1 | 28.49 | 9.17 | 21.4 |
| L5 registered | `sky_sides_through_largest_energy` | 53.1 ± 3.6 | 14.8 | 2.4 ± 2.5 | 15.4 | 50.7 ± 4.4 | 26.4 ± 2.2 | 28.49 | 7.17 | 16.3 |
| L5 registered | `tripod_120_through_arrival` | 51.5 ± 7.6 | 33.9 | 3.6 ± 5.4 | 35.3 | 47.9 ± 9.4 | 26.3 ± 4.6 | 28.49 | 14.14 | 29.4 |
| L5 registered | `tripod_120_through_largest_energy` | 52.2 ± 6.6 | 30.3 | 3.3 ± 4.5 | 29.9 | 48.9 ± 8.0 | 26.5 ± 3.9 | 28.49 | 13.16 | 27.2 |
| L6 regular | `sky_sides_through_arrival` | 55.9 ± 4.0 | 9.9 | -10.2 ± 7.8 | 17.4 | 66.0 ± 8.7 | 21.1 ± 4.5 | 28.51 | 6.20 | 17.7 |
| L6 regular | `sky_sides_through_largest_energy` | 58.4 ± 2.5 | 6.0 | -6.5 ± 4.8 | 10.6 | 64.9 ± 5.4 | 24.2 ± 2.8 | 28.51 | 5.75 | 16.5 |
| L6 regular | `tripod_120_through_arrival` | 53.7 ± 4.0 | 9.8 | -8.2 ± 7.7 | 17.2 | 61.9 ± 8.7 | 21.1 ± 4.5 | 28.51 | 5.88 | 17.3 |
| L6 regular | `tripod_120_through_largest_energy` | 56.2 ± 2.5 | 6.0 | -4.5 ± 4.7 | 10.5 | 60.7 ± 5.3 | 24.2 ± 2.7 | 28.51 | 5.41 | 16.0 |
| L6 registered | `sky_sides_through_arrival` | 55.0 ± 2.8 | 16.5 | -1.1 ± 2.7 | 19.7 | 56.2 ± 3.9 | 25.4 ± 1.9 | 28.47 | 8.57 | 21.3 |
| L6 registered | `sky_sides_through_largest_energy` | 56.4 ± 2.4 | 12.0 | -0.6 ± 2.0 | 13.5 | 57.0 ± 3.1 | 26.4 ± 1.5 | 28.47 | 6.83 | 18.4 |
| L6 registered | `tripod_120_through_arrival` | 57.4 ± 4.6 | 24.3 | 2.2 ± 2.6 | 28.5 | 55.2 ± 5.3 | 28.3 ± 2.6 | 28.47 | 12.81 | 31.7 |
| L6 registered | `tripod_120_through_largest_energy` | 58.4 ± 4.6 | 22.7 | 2.5 ± 2.3 | 23.8 | 55.9 ± 5.1 | 29.0 ± 2.5 | 28.47 | 11.70 | 29.9 |
| L7 regular | `sky_sides_through_arrival` | 66.3 ± 2.0 | 4.9 | -16.8 ± 1.6 | 3.5 | 83.1 ± 2.5 | 22.5 ± 1.3 | 28.51 | 7.18 | - |
| L7 regular | `sky_sides_through_largest_energy` | 64.6 ± 1.2 | 2.9 | -10.5 ± 0.8 | 1.9 | 75.1 ± 1.4 | 25.0 ± 0.7 | 28.51 | 6.42 | - |
| L7 regular | `tripod_120_through_arrival` | 64.1 ± 2.0 | 4.9 | -14.9 ± 1.7 | 3.7 | 79.0 ± 2.6 | 22.5 ± 1.3 | 28.51 | 6.86 | - |
| L7 regular | `tripod_120_through_largest_energy` | 62.3 ± 1.2 | 2.8 | -8.6 ± 0.9 | 2.1 | 71.0 ± 1.5 | 25.0 ± 0.7 | 28.51 | 6.09 | - |

The first triangle of each kind (turn 0), reader through largest energy:

| sphere | kind | reader (tau 6, largest energy) | stations P1/P2/P3 | sides on the light sky (deg) | angles read (deg) | sum | excess | a * inside / R^2 (deg) | excess on the light sky |
|---|---|---|---|---|---|---|---|---|---|
| L4 regular | corner inside | `sky_sides` | 96/493/973 | 57.31, 57.77, 58.79 | 78.93, 75.01, 72.38 | 226.32 | +46.32 | 31.58 | 29.14 |
| L4 regular | corner inside | `tripod_120` | 96/493/973 | 57.31, 57.77, 58.79 | 77.79, 74.62, 72.01 | 224.41 | +44.41 | 31.58 | 29.14 |
| L4 regular | no corner inside | `sky_sides` | 1741/461/1261 | 57.77, 57.77, 57.77 | 67.55, 67.55, 67.55 | 202.66 | +22.66 | 27.22 | 28.94 |
| L4 regular | no corner inside | `tripod_120` | 1741/461/1261 | 57.77, 57.77, 57.77 | 68.03, 68.03, 68.03 | 204.08 | +24.08 | 27.22 | 28.94 |
| L4 registered | corner inside | `sky_sides` | 1120/251/719 | 55.54, 49.96, 58.63 | 77.82, 102.01, 105.68 | 285.51 | +105.51 | 29.23 | 25.26 |
| L4 registered | corner inside | `tripod_120` | 1120/251/719 | 55.54, 49.96, 58.63 | 84.33, 121.33, 94.22 | 299.88 | +119.88 | 29.23 | 25.26 |
| L4 registered | no corner inside | `sky_sides` | 1787/460/1268 | 56.35, 63.15, 66.72 | 49.07, 59.89, 66.32 | 175.28 | -4.72 | 32.89 | 33.75 |
| L4 registered | no corner inside | `tripod_120` | 1787/460/1268 | 56.35, 63.15, 66.72 | 46.66, 53.28, 45.84 | 145.79 | -34.21 | 32.89 | 33.75 |
| L5 regular | corner inside | `sky_sides` | 384/1975/3895 | 56.74, 57.77, 57.48 | 82.46, 84.26, 83.35 | 250.06 | +70.06 | 31.06 | 28.43 |
| L5 regular | corner inside | `tripod_120` | 384/1975/3895 | 56.74, 57.77, 57.48 | 81.26, 83.74, 82.84 | 247.83 | +67.83 | 31.06 | 28.43 |
| L5 regular | no corner inside | `sky_sides` | 6967/1847/5047 | 57.77, 57.77, 57.77 | 54.15, 54.15, 54.15 | 162.44 | -17.56 | 26.53 | 28.94 |
| L5 regular | no corner inside | `tripod_120` | 6967/1847/5047 | 57.77, 57.77, 57.77 | 54.71, 54.71, 54.71 | 164.14 | -15.86 | 26.53 | 28.94 |
| L5 registered | corner inside | `sky_sides` | 626/2999/4917 | 62.59, 56.68, 57.43 | 65.87, 71.12, 84.90 | 221.89 | +41.89 | 34.28 | 30.08 |
| L5 registered | corner inside | `tripod_120` | 626/2999/4917 | 62.59, 56.68, 57.43 | 65.91, 49.02, 82.97 | 197.89 | +17.89 | 34.28 | 30.08 |
| L5 registered | no corner inside | `sky_sides` | 6945/1847/5013 | 55.32, 55.35, 59.34 | 62.18, 62.92, 54.66 | 179.76 | -0.24 | 26.06 | 27.60 |
| L5 registered | no corner inside | `tripod_120` | 6945/1847/5013 | 55.32, 55.35, 59.34 | 53.07, 57.42, 51.96 | 162.45 | -17.55 | 26.06 | 27.60 |
| L6 regular | corner inside | `sky_sides` | 1537/7902/15580 | 56.75, 57.65, 57.12 | 82.06, 83.75, 83.28 | 249.09 | +69.09 | 30.94 | 28.26 |
| L6 regular | corner inside | `tripod_120` | 1537/7902/15580 | 56.75, 57.65, 57.12 | 80.85, 83.24, 82.78 | 246.87 | +66.87 | 30.94 | 28.26 |
| L6 regular | no corner inside | `sky_sides` | 27871/7391/20191 | 57.77, 57.77, 57.77 | 64.09, 64.09, 64.09 | 192.28 | +12.28 | 26.38 | 28.94 |
| L6 regular | no corner inside | `tripod_120` | 27871/7391/20191 | 57.77, 57.77, 57.77 | 64.64, 64.64, 64.64 | 193.93 | +13.93 | 26.38 | 28.94 |
| L6 registered | corner inside | `sky_sides` | 18730/7897/15534 | 59.90, 57.59, 59.16 | 73.31, 79.34, 70.83 | 223.48 | +43.48 | 32.37 | 30.22 |
| L6 registered | corner inside | `tripod_120` | 18730/7897/15534 | 59.90, 57.59, 59.16 | 68.11, 92.68, 75.43 | 236.22 | +56.22 | 32.37 | 30.22 |
| L6 registered | no corner inside | `sky_sides` | 27903/7389/20134 | 54.71, 59.40, 56.85 | 70.34, 54.95, 52.76 | 178.05 | -1.95 | 26.51 | 27.96 |
| L6 registered | no corner inside | `tripod_120` | 27903/7389/20134 | 54.71, 59.40, 56.85 | 66.06, 44.06, 67.34 | 177.47 | -2.53 | 26.51 | 27.96 |
| L7 regular | corner inside | `sky_sides` | 6148/31610/62321 | 57.16, 57.11, 57.35 | 80.95, 83.58, 83.34 | 247.87 | +67.87 | 31.02 | 28.29 |
| L7 regular | corner inside | `tripod_120` | 6148/31610/62321 | 57.16, 57.11, 57.35 | 79.75, 83.06, 82.82 | 245.63 | +65.63 | 31.02 | 28.29 |
| L7 regular | no corner inside | `sky_sides` | 111487/29567/80767 | 57.77, 57.77, 57.77 | 55.99, 55.99, 55.99 | 167.98 | -12.02 | 26.48 | 28.94 |
| L7 regular | no corner inside | `tripod_120` | 111487/29567/80767 | 57.77, 57.77, 57.77 | 56.54, 56.54, 56.54 | 169.62 | -10.38 | 26.48 | 28.94 |

Geometry of the triangles:

| sphere | kind | centres | triangles | emitting stations | stations inside: mean [least, greatest] | a * inside / R^2 (deg): mean [least, greatest] | excess on the light sky (deg) | mean side (deg) |
|---|---|---|---|---|---|---|---|---|
| L4 regular | no corner inside | 1 | 5 | 32 | 182.8 [166.6, 193.6] | 25.70 [23.42, 27.22] | 28.04 [26.21, 29.43] | 56.96 |
| L4 regular | corner inside | 1 | 6 | 32 | 221.1 [218.6, 224.6] | 31.09 [30.74, 31.58] | 28.24 [27.60, 29.14] | 57.18 |
| L4 registered | no corner inside | 20 | 100 | 261 | 179.2 [120.6, 342.6] | 25.23 [16.98, 48.25] | 27.85 [19.43, 43.86] | 57.02 |
| L4 registered | corner inside | 12 | 72 | 261 | 233.7 [178.6, 291.6] | 32.90 [25.15, 41.06] | 29.67 [21.01, 40.48] | 58.60 |
| L5 regular | no corner inside | 1 | 5 | 33 | 737.8 [727.6, 754.6] | 25.94 [25.58, 26.53] | 28.32 [27.84, 28.94] | 57.23 |
| L5 regular | corner inside | 1 | 6 | 33 | 881.6 [874.6, 890.6] | 30.99 [30.75, 31.31] | 28.31 [28.14, 28.47] | 57.22 |
| L5 registered | no corner inside | 20 | 100 | 378 | 732.9 [557.6, 880.6] | 25.83 [19.65, 31.03] | 28.11 [23.18, 32.91] | 57.11 |
| L5 registered | corner inside | 12 | 72 | 378 | 892.2 [761.6, 1043.6] | 31.44 [26.84, 36.78] | 28.43 [24.19, 32.19] | 57.36 |
| L6 regular | no corner inside | 1 | 5 | 33 | 2990.8 [2968.6, 3007.6] | 26.29 [26.09, 26.43] | 28.66 [28.49, 28.94] | 57.53 |
| L6 regular | corner inside | 1 | 6 | 33 | 3526.6 [3500.6, 3549.6] | 31.00 [30.77, 31.20] | 28.31 [28.04, 28.57] | 57.22 |
| L6 registered | no corner inside | 20 | 100 | 470 | 2960.9 [2644.6, 3299.6] | 26.09 [23.31, 29.08] | 28.35 [25.70, 31.56] | 57.27 |
| L6 registered | corner inside | 12 | 72 | 470 | 3531.1 [3213.6, 3938.6] | 31.12 [28.32, 34.71] | 28.43 [25.03, 31.34] | 57.34 |
| L7 regular | no corner inside | 1 | 5 | 33 | 11927.8 [11809.6, 12052.6] | 26.21 [25.95, 26.48] | 28.52 [28.12, 28.94] | 57.40 |
| L7 regular | corner inside | 1 | 6 | 33 | 14141.9 [14117.6, 14173.6] | 31.07 [31.02, 31.14] | 28.37 [28.29, 28.42] | 57.28 |

- **The excess of one triangle counts the corners inside it.** The flat-faced screen holds its curvature at twelve
  corners of 60° each (12 × 60° = 720°). With a corner inside the mean excess is 55.4° to 64.9° on regular screens and
  51.4° to 56.4° on registered spheres. Without one it is −10.5° to +8.4° and −0.6° to +10.5°. The count gives 31° with
  a corner inside and 26° without on regular screens. Per solid angle of the light sky a triangle round a corner holds
  10 % more stations than the mean and one between corners 8 % fewer.
- **Difference.** Corner inside minus none: 47.0 ± 9.2, 68.4 ± 6.6, 64.9 ± 5.4, 75.1 ± 1.4 (regular Levels 4 to 7) and
  40.9 ± 8.2, 50.7 ± 4.4, 57.0 ± 3.1 (registered Levels 4 to 6). The reader resolves it.
- **Mean over placements.** A triangle placed at random holds a corner with chance 12 · Area / (4π R²) = 0.4733. The
  mean weighted with that chance is 29.9 ± 4.0, 26.4 ± 2.2 and 26.4 ± 1.5 on registered Levels 4 to 6 against
  28.40°: +0.4, −0.9 and −1.3 standard errors.
- **One triangle against Area/R².** The error of one excess is 18.1°, 16.3° and 18.4° (registered Levels 4 to 6) and
  10.6°, 13.4° and 16.5° (regular). Area/R² = 28.4° is 1.5 to 2.7 of that error. The excess of one triangle carries 60°
  per corner inside it. Area/R² appears in the mean over placements only.
- **Regular screens.** The first triangle without a corner is symmetric: its three stations read equal angles of
  67.55°, 54.15°, 64.09° and 55.99° at Levels 4 to 7 against 60°. The offset has one sign at the three corners and
  alternates from level to level. It is the reader error of section 9, coherent in the three corners. An angle is off by
  +7.55°, −5.85°, +4.09° and −4.01°. Shared by its two bearings that is 2.0° to 3.8° per bearing, inside the floor of
  section 9 (median 3.0° to 3.5°). The three-fold term of 2° accounts for up to 4° per angle. The standard error from
  the turns of one centre leaves this offset out. The weighted mean is 30.6 ± 4.7, 28.9 ± 3.4, 24.2 ± 2.8 and
  25.0 ± 0.7: +0.5, +0.1, −1.5 and −4.8 of those standard errors from 28.40°.
- **Kick of 3 ticks.** The same readings stand in the document: differences of 54° to 73° (regular) and 33° to 58°
  (registered).

## Seed scatter

Mean ± standard deviation over the seeds of the registered enrollment (2026120113 and 11 to 14) and number of seeds:

| part | reading | L3: mean ± sd (seeds) | L4 | L5 | L6 |
|---|---|---|---|---|---|
| pulse | shaped_tau3_slope_over_radius | 1.1199 ± 0.1119 (5) | 0.9976 ± 0.0183 (5) | 0.9969 ± 0.0152 (5) | 1.0093 ± 0.0240 (5) |
| pulse | shaped_tau6_slope_over_radius | 1.0746 ± 0.1663 (5) | 0.9942 ± 0.0095 (5) | 0.9905 ± 0.0021 (5) | 0.9902 ± 0.0014 (5) |
| pulse | shaped_tau6_scatter_mad_steps | 1.8373 ± 1.1139 (5) | 1.3872 ± 0.3431 (5) | 1.8203 ± 0.2535 (5) | 3.5693 ± 0.2571 (5) |
| pulse | shaped_tau6_relative_spread_over_bearings | 0.0857 ± 0.0264 (5) | 0.0536 ± 0.0157 (5) | 0.0430 ± 0.0063 (5) | 0.0533 ± 0.0104 (5) |
| pulse | shaped_tau6_focus_mean_over_half_way_round | 1.0661 ± 0.0289 (5) | 1.0752 ± 0.0189 (5) | 1.0693 ± 0.0078 (5) | 1.0691 ± 0.0149 (5) |
| records | journal_front_over_light | 0.8193 ± 0.0309 (5) | 0.8275 ± 0.0147 (5) | 0.8391 ± 0.0067 (5) | 0.8390 ± 0.0032 (5) |
| records | sector_spread | 0.2211 ± 0.0468 (5) | 0.1371 ± 0.0367 (5) | 0.0494 ± 0.0213 (5) | 0.0403 ± 0.0128 (5) |
| records | light_first_fraction_shaped_tau3_0.5 | 0.8671 ± 0.0584 (5) | 0.9171 ± 0.0323 (5) | 0.9411 ± 0.0149 (5) | 0.9195 ± 0.0388 (5) |
| records | light_first_fraction_offset_removed_shaped_tau3_0.5 | 0.6581 ± 0.2350 (5) | 0.9011 ± 0.0405 (5) | 0.9460 ± 0.0120 (5) | 0.9302 ± 0.0304 (5) |
| bearing | shaped_tau6_range_held_out_median_absolute | 0.0933 ± 0.0148 (2) | 0.0613 ± 0.0252 (2) | 0.0212 ± 0.0026 (2) | 0.0163 (1) |
| bearing | shaped_tau6_bearing_sky_sides_through_largest_energy | 8.2528 ± 3.9842 (2) | 7.4404 ± 3.9993 (2) | 4.7129 ± 2.1362 (2) | 4.4633 (1) |
| bearing | shaped_tau6_bearing_tripod_120_through_largest_energy | 20.8705 ± 18.9988 (2) | 23.6653 ± 8.0796 (2) | 18.1868 ± 9.8968 (2) | 37.1043 (1) |
| bearing | shaped_tau6_stations_regular_sky_sides_through_largest_energy | 4.8304 ± 0.7801 (5) | 4.3790 ± 0.5044 (5) | 4.2504 ± 0.2644 (5) | 4.8340 (1) |
| bearing | shaped_tau6_stations_beside_a_joined_face_sky_sides_through_largest_energy | 5.5739 ± 0.8963 (5) | 5.0491 ± 0.2867 (5) | 5.0138 ± 0.1886 (5) | 5.2182 (1) |

## Island rule

`absorb` against `hole`. 20 of the 53 spheres hold a face that is joined only across outside gateways (a closed
ring of outside owners). The spectrum under `hole` covers all of them and four more:

| level | spheres computed under `hole` | of these with a closed ring | faces joined only across outside gateways | shift of the l = 1 round unit, hole minus absorb |
|---|---|---|---|---|
| L5 | 1 | 1 | 1 to 1 | 1.54e-04 to 1.54e-04 |
| L6 | 3 | 3 | 1 to 1 | 3.93e-05 to 4.00e-05 |
| L7 | 5 | 3 | 0 to 1 | 9.59e-06 to 9.75e-06 |
| L8 | 15 | 13 | 0 to 6 | 2.42e-06 to 1.46e-05 |

## The document

`results.json` holds one copy of each number: 994,413 bytes, sorted keys, no time stamp, ten significant digits. The
complete parts hold more: every reader of every kick, every curve. The lean rules (`lean_*` in `light.py`):

- **Spectrum.** 169 eigenvalues for the registered seed and the regular screen of Levels 3 to 5, 41 for the other
  principal spheres (41 where the chart holds that many), 16 for the other seeds. Step angles per mode for ℓ = 1 only.
- **Torus.** Every sample as a whole multiple of 1e-6, the first three per size at nine digits. All tables that derive
  from the spectrum and the torus are computed from the rounded numbers the document stores.
- **Pulse, journal, bearing.** The registered seed and the regular screen in full. The other seeds as picked numbers
  under `seed_scatter`.
- **Counting.** The whole-number count curve of every origin, kick and rule.
- **Triangles.** The excess of every triangle for the reader `sky_sides` through largest energy at 6 ticks, summaries
  for the other readers.

## The verifier

`verify.py` runs three groups of checks and exits non-zero on any mismatch.

- **Stored.** Every derived number is recomputed from the arrays the document stores: multiplets and dispersion from
  the eigenvalues, the medium factor and the radius table from the multiplets, the torus statistics from the samples,
  the seed scatter from the values per seed, the count fits from the count curves, the triangle statistics from the
  excess of every triangle.
- **Fresh.** Every reading of a sphere up to `--max-level` (default 4) is computed again from the native wiring. Torus
  samples are solved again by conjugate gradients and by a direct solve, and every cut count is drawn again.
- **Controls** that must be rejected:
  1. Unit areas on the pentagons move the ℓ = 1 value by −8.1e-4 (Level 4 regular) and −1.3e-3 (Level 4 registered).
  2. h = 0.6 is refused by the strict bound on 8 of 8 charts.
  3. A raw step with h = 0.7 grows beyond 1e12. (A raw step with h = 0.6 stays bounded: see Choices.)
  4. One gateway less in the wiring.
  5. A second kick one step late in the two-pulse test.
  6. One torus sample changed by 1e-4.
  7. One pinned multiplet changed by 1e-6.
  8. Section 10: the flat curve at the radius of the spectrum lies 9 to 27 fit residuals above the count at the end of
     the window. The count of a flat world with the same cell area gives κR² = −0.003 against 1.58 and 1.38.
  9. Section 11: receivers that read slots 0 and 1 in exchanged order move the mean excess by −235°.
  10. Section 11: a triangle with a corner inside taken for one without: 47.0 ± 9.2 to 75.1 ± 1.4 degrees apart.

## Choices

1. **Round unit.** The round unit divides a mean eigenvalue by [24π / (√3 N)] ℓ(ℓ+1). With it the regular ℓ = 1 value
   is 0.998. A division by ℓ(ℓ+1)/2 would give twice that.
2. **Stability.** The exact limit 2/√λ_max is 0.667 to 0.690, so h = 0.6 is stable in the exact sense. It lacks the
   strict bound (h² · 12 = 4.32) and is refused for that reason. A raw run with h = 0.6 keeps its energy within 1.64
   and 2.16 times the start (Level 3 registered and regular). h = 0.7 is the control that diverges.
3. **Asymptote of a.** The value (3√3/2) σ holds for a flat medium. The ℓ = 1 triplet of the icosahedral screen gives
   (3√3/2) σ / u, 0.098 % higher, and the cell area is compared with both. With the cut-count adjustment the fifteen
   Level 8 seeds stand +8.5 standard errors from the flat value and +1.1 from the value divided by u. Without it they
   stand +1.5 and −2.3.
4. **Island rule.** `absorb` is the default and `hole` is tabled beside it.
5. **Kicked face.** The face at corner 0 of observer 0 is a corner of the screen. Sections 7 to 9 start there.
   Section 10 adds three other origins.
6. **Focus.** Two numbers describe the focus: the step of the largest cap energy and the energy-weighted mean step
   through 1.6 half turns.
7. **Bearing readers.** `sky_sides` beside `tripod_120`, each through arrival and through largest energy. One
   handedness for the sphere. The seam spread rule with the declared floor 0.001. A reciprocal reading of all
   stations, limited to 20,000 receivers above Level 5. The part `floor` gives the bearing error against the pulse
   width.
8. **Seeds and levels.** Beside the registered seed: seeds 11 to 14 on Levels 1 to 6, seeds 11 to 17 at Level 7 and
   seeds 11 to 24 at Level 8. Pulses on Levels 3 to 7, range and bearing on Levels 3 to 6, counting on Levels 3 to 6,
   triangles on Levels 4 to 6 and on the regular screen of Level 7.
9. **Sky.** Compared with `refinedFace` of `docs/LSS/sphere-geometry.js` on Levels 1 to 5.
10. **First receipts.** Read with `firstReceipts` for observer 0's journal on registered Levels 1 to 5 and compared on
    Levels 3 to 5. Levels 6 and 7 and the regular screens use the gateway distance of the chart.
11. **Section 10.** Curvature of either sign in the fit. The lead as third parameter beside the fit with t0 = 0. Half
    count, parabola through one radian, corner reference and arrival fit per origin. Fixed threshold at 0.25 of the
    median peak energy.
12. **Section 11.** 12 + 20 centres with turns per level. Stations kick three corner faces. The comparison with
    Area/R² fails per triangle and holds for the mean over placements. Controls: mirror receivers and corner against
    none.

## Limits of the reading

1. **Schedule.** One step per tick at h = 1/3 is declared. The ratio of the journal front to light scales with 1/(3h):
   below h = 0.28 the journal leads on registered spheres.
2. **Pooled counts.** Section 10 joins the arrival notes of all stations under the schedule. No station runs a radar
   protocol with echoes, and no single station holds the pooled count.
3. **Arrival slope.** It depends on pulse width and threshold: 0.976 to 0.995 for 6 and 12 ticks, 0.997 to 1.049 for 3
   ticks. Every pulse of sections 7 to 9 starts at a corner of the screen, which adds 0.04 to 0.05 R/c to the arrival.
   The cause of that term (one radian of the light sky spans more screen round a corner) rests on two readings and has
   no derivation.
4. **Focus.** The energy-weighted mean step is late by 3 % to 10 %. The ray part (1.44 % between antipodal corners) and
   the dispersive part are not separated.
5. **s against 1/σ.** −1.1 standard errors after the cut-count adjustment, +2.3 without it. The abstained fraction of the
   fifteen Level 8 spheres sits 2.3 standard deviations above 31/256 (all 53 spheres: 2.1). The torus cuts bonds
   independently at 31/256.
6. **Small levels.** Levels 1 and 2 hold no clean multiplets. Levels 1 to 3 sit 2.7 to 3.5 standard errors below 1/σ.
7. **Seam spread floor.** 0.001 is a declared rule, set in a gap of the distribution.
8. **Observer 0 on registered spheres.** One receiver per sphere, seam spread 0.022 to 0.15, two readable seeds.
9. **Bearing floor on registered spheres.** It mixes the receiver's seam spread, the grain of joined faces and the shape
   of the screen. At equal c τ / R it falls with the level (4.8°, 3.1°, 2.7° at 0.23). The parts are not separated.
10. **Triangles on regular screens.** One centre per kind. The reader error is coherent in the three corners and the
    standard error from the turns leaves it out. At Level 7 the weighted mean sits 3.4° below Area/R², 4.8 of those
    standard errors.
11. **Two-parameter count fit.** Biased by the lead of the rule. From a corner it tends to κR² = 0.37.
12. **Late stations.** On registered spheres the count of the kick of 3 ticks is short: the half count comes 4 % to 6 %
    later than on the regular screen of the same level. The document holds no classification of the late stations by
    their number of live seams.
13. **Journal on the regular screen.** The fitted ratio (1.066 to 1.077) leaves the corner term of light out. With it
    the two lines stand at 1.095 in mid window, beside the ray median 1.098 and the ray mean 1.111. The fall of that
    ratio across the window (1.19 to 1.08) has no derivation. The light line holds 0.054 rad in its offset and the
    journal line 0.014 rad. The light line is a robust fit and the journal line a least-squares fit.
14. **First receipts.** Read for observer 0's journal. The reverse direction rests on the symmetry of the gateway
    distance.
15. **Platform.** Python 3.13.7, NumPy 2.3.5 and SciPy 1.16.3 on macOS write the document. The default verifier run
    passes on the same machine with Python 3.12.6, NumPy 2.2.6 and SciPy 1.16.2 as well. No run on Linux is recorded. A
    pinned tolerance that holds on macOS can fail on another platform in the last bits of a Lanczos run or a fit.

## Run times

One thread unless noted, on one macOS machine with other jobs running.

| step | seconds |
|---|---|
| export, Levels 1 to 3 seeds | 0.1 |
| export, Level 7 seeds 15 to 17 | 5.4 |
| export, Level 8 seeds 11 to 14 / 15 to 24 | 16.2 / 62.3 |
| spectrum, all 61 spheres (two threads on Levels 1 to 5) | 1,302 |
| spectrum under `hole`, 24 spheres | 618 |
| torus, 6,000 + 300 samples | 1,526 |
| torus regression on the cut fraction | 3.2 |
| sky, 10 spheres | 3.5 |
| pulse, 26 spheres | 47 |
| bearing, 20 spheres | 205 |
| floor, 6 spheres | 20 |
| lines, 7 spheres | 55 |
| count, 8 spheres | 17 |
| triangle, 7 spheres | 300 |
| assemble | 4.3 |
| `verify.py` (default, Levels 1 to 4 again, wiring through a pipe) | 39 to 99 by the load (169 checks) |
| the same under Python 3.12.6, NumPy 2.2.6, SciPy 1.16.2 | 86 (169 checks) |
| `verify.py --work $W --max-level 8` (two threads) | 3,140 (270 checks) |
