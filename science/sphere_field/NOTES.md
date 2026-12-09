# The field on the complete sphere

The instrument `docs/LSS/sphere-field.js`, its study `science/sphere_field/study.mjs`, the tool `tools/sphere-field.mjs`, the
verifier `tools/verify-sphere-field.mjs` and the saved study `science/sphere_field/results.json`.

How to read the numbers. Every number here is a diagnostic of the computation on the chart of the enrolled component of
observer 0. The chart is built from the wiring and the settlement words of the whole sphere, and no single observer holds it.
A reading belongs to a named owner: E on its own seams and b on the faces at its three corners. A face step is one update of
the chart and no reading of a clock, and "n steps" means n updates. A count of steps is no time that observers share. The
form Q is no calibrated energy. Ring distance on the chart and the number of chart directions are no reading of the
dimension of space.

[Equal-energy light preparations on face 134](NULL_WAVE.md) compares the actual native share and the first response to a separate surface pulse.

## Method

**Chart.** `sphereChart({level, seed, full})` builds the chart of observer 0 on the complete sphere of N = 20·4^L owners.
`chartFromWiring({owners, peers, back, enrolled, observer})` builds the chart of any observer on a supplied wiring.

- Owners: the enrolled component of the observer. A gateway is enrolled unless the settlement of the seed abstains at it.
  `full` enrols every gateway.
- Seams: the enrolled gateways a < b inside the component. Seam i stores the reading from a toward b. An enrolled gateway
  outside the component carries no reading of this chart.
- Native faces: the orbits of the dart map (a, s) → (peer, (back + 1) mod 3) over all gateways. They are hexagons and twelve
  pentagons. The two darts of every gateway lie in two native faces.
- Faces: native faces joined across every gateway that is no seam of the chart. Area A_f = native corners / 6. The native
  weights are inputs: a hexagon has area 1, the weight of the registered step, and a pentagon 5/6 by declaration. A joined
  face adds the areas of its native faces.
- C[i][f] = +1 for the face that holds the dart a → b, the face on the left of the seam, and −1 for the face on the right. A
  seam with one face on both sides is a bridge and has a zero row: it holds a reading that the step leaves unchanged.
  (Cᵀ E)_f is the sum of the readings along the dart walk of f, the circulation of E around f. D[a][i] = +1 at the smaller
  owner of seam i and −1 at the larger. D C = 0.

**Field.** `SphereField` holds E on seams and b on faces as whole numerators over one common denominator, and the flux
Φ_f = A_f b_f. One step with h: b' = b − (h/A) Cᵀ E, then E' = E + h C b'. The inverse step undoes the drift, then the kick.
`step` refuses an h with h² · (Gershgorin bound) ≥ 4, a guard that is sufficient and not necessary (statement 5).
`read(a, b)` is the outward reading of owner a toward owner b, and the far end reads its negative.

**Study.** `science/sphere_field/study.mjs` holds every check. `tools/sphere-field.mjs` prints its report as JSON with sorted
keys. `results.json` is the report of the tool run with no option. The verifier recomputes that report and compares it byte for
byte with `results.json`, asserts the pins below as literals, repeats the central checks on the instrument alone and on the
exported lists with separate rational arithmetic, and runs the controls that must fail.

**Exactness.** Whole numbers and BigInt fractions alone. No floating point enters a reading. Theorem 11 uses ranks modulo the
prime 67,108,859 as upper bounds and exact whole solutions as lower bounds. A dimension is stated where the two meet. They meet
in every case.

## Commands and run times

    node tools/sphere-field.mjs --out science/sphere_field/results.json     # the registered study
    node tools/sphere-field.mjs --level 2 [--seed S | --full] [--steps N] [--export FILE]
    node tools/verify-sphere-field.mjs
    node tools/verify-rounding.mjs verify-sphere-field

Run times on this machine, Node 25.8.1, one process, load average 2 to 7. The registered study takes 23.5 s inside the process
and 24 to 31 s as a run of the tool: Level 1 0.3 s, Level 2 1.9 s, Level 3 1.5 s, Level 4 14 s, Levels 5 to 8 0.07, 0.25, 0.9 and
4.0 s, the rest 0.3 s. Level 4 holds the two runs of 200 steps with every check at every step: 9.0 s on the seeded chart and
1.3 s on the fully enrolled chart. The steps alone are short: twelve steps of a Level 4 field take 0.03 s, 200 steps take 2.0 s
on the seeded chart and 0.4 s on the fully enrolled chart, and one reading of Q at a denominator of 1,843 digits takes 0.04 s.
One chart of Level 2 takes 0.3 s. The verifier recomputes the whole study and passes 38 checks in 27 to 35 s. The rounding
check runs the verifier twice in 53 to 63 s. Peak memory is 1.0 GB, set by Level 8.

## The charts

V owners, E seams, F faces, bridges, corners of the largest face, owners of the sphere outside the component.

| Level | enrollment | V | E | F | bridges | largest face | outside |
|---|---|---|---|---|---|---|---|
| 1 | seeded | 80 | 105 | 27 | 4 | 29 | 0 |
| 1 | full | 80 | 120 | 42 | 0 | 6 | 0 |
| 2 | seeded | 317 | 409 | 94 | 26 | 59 | 3 |
| 2 | full | 320 | 480 | 162 | 0 | 6 | 0 |
| 3 | seeded | 1,278 | 1,671 | 395 | 76 | 71 | 2 |
| 3 | full | 1,280 | 1,920 | 642 | 0 | 6 | 0 |
| 4 | seeded | 5,113 | 6,789 | 1,678 | 263 | 78 | 7 |
| 4 | full | 5,120 | 7,680 | 2,562 | 0 | 6 | 0 |
| 5 | seeded | 20,430 | 27,022 | 6,594 | 1,014 | 96 | 50 |
| 5 | full | 20,480 | 30,720 | 10,242 | 0 | 6 | 0 |
| 6 | seeded | 81,703 | 108,014 | 26,313 | 4,032 | 120 | 217 |
| 6 | full | 81,920 | 122,880 | 40,962 | 0 | 6 | 0 |
| 7 | seeded | 326,865 | 431,990 | 105,127 | 16,082 | 126 | 815 |
| 7 | full | 327,680 | 491,520 | 163,842 | 0 | 6 | 0 |
| 8 | seeded | 1,307,271 | 1,726,907 | 419,638 | 65,037 | 180 | 3,449 |
| 8 | full | 1,310,720 | 1,966,080 | 655,362 | 0 | 6 | 0 |

Faces by area, seeded chart, as area:count. A fully enrolled chart has 12 faces of area 5/6 and N/2 − 10 of area 1.

    L1  5/6:7 1:11 11/6:3 2:3 17/6:1 4:1 29/6:1
    L2  5/6:6 1:62 11/6:2 2:8 3:5 23/6:2 4:2 29/6:1 5:3 6:1 7:1 59/6:1
    L3  5/6:5 1:276 11/6:2 2:61 17/6:1 3:19 23/6:1 4:10 5:9 6:4 7:2 47/6:1 8:1 9:1 65/6:1 71/6:1
    L4  5/6:8 1:1238 11/6:1 2:242 17/6:1 3:88 4:34 5:26 35/6:1 6:16 41/6:1 7:7 8:6 9:3 10:4 11:1 13:1
    L5  5/6:8 1:4732 11/6:1 2:1039 17/6:1 3:396 4:183 29/6:1 5:108 6:51 7:24 8:15 53/6:1 9:12 10:11 11:4 12:5 13:1 16:1
    L6  5/6:8 1:18927 11/6:4 2:4047 3:1640 4:757 5:399 6:228 7:118 8:68 9:47 10:21 11:18 12:14 13:8 14:5 16:1 17:1 18:1 20:1
    L7  5/6:7 1:75552 11/6:2 2:16434 17/6:1 3:6402 4:3060 29/6:1 5:1528 6:847 41/6:1 7:499 8:301 9:184 10:89 11:83 12:51
        13:34 14:19 15:8 16:5 17:7 18:3 19:7 21:2
    L8  5/6:9 1:301465 11/6:1 2:65613 3:25596 23/6:1 4:11961 29/6:1 5:6233 6:3473 7:2013 8:1231 9:725 10:447 11:328 12:201
        13:136 14:67 15:40 16:25 17:24 18:14 19:15 20:7 21:6 22:2 23:1 24:2 30:1

Checks on all sixteen charts, all passing: V − E + F = 2; 12 native pentagons and N/2 − 10 native hexagons; no gateway with
both darts in one native face; Σ A_f = N/2; rank C = F − 1, by a spanning tree of the faces on every level and by exact
elimination on Levels 1 to 4; D C = 0; the bridges equal the bridges found by low points of a depth-first search; the faces
equal the closed walks along the seams, and the corners of a face equal the corners its walk passes plus three per outside
owner inside it; the corner identity of statement 5. The verifier counts V, E, F and bridges of the seeded charts of Levels 1
to 6 a second time from the settlement words alone.

Owners outside the component on the seeded charts, as components [owners, enrolled gateways, count]: L2 [3,2,1]; L3 [1,0,2];
L4 [1,0,7]; L5 [1,0,34] [2,1,6] [4,3,1]; L6 [1,0,138] [2,1,28] [3,2,3] [4,3,2] [6,6,1]; L7 [1,0,576] [2,1,84] [3,2,11] [4,3,4]
[5,4,3] [7,6,1]; L8 [1,0,2375] [2,1,365] [3,2,81] [4,3,14] [5,4,5] [6,5,1] [7,6,2]. Level 6 holds the one component with as
many gateways as owners: a ring. Abstained gateways: 15, 69, 249, 891, 3,689, 14,820, 59,394, 238,567 on Levels 1 to 8.
Enrolled gateways outside the component: 0, 2, 0, 0, 9, 46, 136, 606.

**Other seeds.** Over the seeds 0 to 1,999 twelve charts of Levels 2 to 4 hold no seam with two faces: Level 2 seed 595;
Level 3 seeds 852, 1087, 1149, 1308, 1397, 1431, 1542, 1960; Level 4 seeds 592, 812, 1887. On ten of them owner 0 has no
enrolled gateway (V, E, F = 1, 0, 1). On Level 3 seeds 1149 and 1431 the chart holds two owners and one bridge (2, 1, 1). The
cone of such a chart runs the three kicks of b alone, and the records inside the cone find no kick. Seeds 211 (Level 2) and 131
(Level 3) are the least seeds whose sphere holds a ring of enrolled gateways outside the component of observer 0. Seeds 595
and 852 meet that criterion only because owner 0 stands alone: the ring is the large component of the other owners (319 of
320 owners on Level 2, 1,274 of 1,280 on Level 3). The next seeds with a ring beside a chart of two faces or more are 1939
(Level 2) and 1162 (Level 3). On Level 4 a ring beside such a chart appears on 20 of the seeds 0 to 1,999, first on seed 22
(V, E, F = 5,097, 6,695, 1,600).

**The chart of another observer.** On the sphere of Level 2 and seed 211 owner 24 lies outside the component of owner 0. Its
chart holds 6 owners, 6 seams with one bridge, and 2 faces of 5 and 955 corners (V − E + F = 2, area sum 160). Statements 1
to 11 are statements on the chart of observer 0. On a chart of two faces statement 11 keeps a wider family.

**Export.** The SHA-256 of the canonical export of each chart is in `results.json` (`levels.L.enrollment.digest.sha256`) and
pinned in the verifier. The export holds `owners`, `seams` as [a, b], `seam_faces` as [left, right], `seam_sign` (1, or 0 for
a bridge), `areas` as text ("5/6", and "1" for a whole area), `corners`, and the head `schema`, `level`, `seed`,
`enrollment`, `observer`, `sphere_owners` and `convention`.

## The statements

Seeded random rational fields come from a stream named by a text tag (FNV-1a, then mulberry32), entries (−12..12)/(1..7).

1. **Reversibility. Pass.** Levels 1 to 4, both enrollments: one step and twelve steps are undone exactly by inverse steps.
   The inverse with another h does not restore the field.
2. **Gauss. Pass.** Every sum (D E)_a is the same after each of 12 steps. Owners with a nonzero sum on the seeded charts: 80,
   313, 1,263, 5,069. On the fully enrolled charts: 80, 317, 1,271, 5,085.
3. **Conserved form. Pass.** Q = EᵀE + bᵀAb − h bᵀCᵀE is the same exact fraction after each of 12 steps, Levels 1 to 4, and
   after each of 200 steps on Level 4. The total flux Σ Φ_f is kept as well. Q of the seeded runs: L1 174734569/117600, L2
   2778409961/529200, L3 2288584031/88200, L4 2296557553/21168. Fully enrolled: L1 1170263117/529200, L2 1840285043/264600, L3
   5957961691/211680, L4 12931204577/117600. The 200 steps: seeded 113290700779/1058400, full 62094180319/529200.
   Digits of the common denominator after steps 0 to 12: L4 seeded 3, 12, 22, 31, 40, 49, 58, 68, 77, 86, 95, 105, 114; L4
   full 3, 5, 6, 7, 8, 9, 10, 11, 11, 12, 13, 14, 15. After 12 steps on the seeded charts of Levels 1 to 4: 67, 112, 147, 114.
   Every 25 steps up to 200 on Level 4: seeded 3, 232, 462, 692, 922, 1152, 1382, 1613, 1843; full 3, 28, 54, 78, 103, 128,
   153, 178, 203. The seeded chart gains about 9.2 digits per step and the fully enrolled chart about 1. By statement 5,
   Q ≥ ½ (E·E + bᵀAb) at h = 1/3.
4. **Antisymmetric form. Pass.** A state is (q, Φ) with E = C q. σ = Σ_f (q_f Φ'_f − q'_f Φ_f) of a seeded pair is the same
   after each of 12 steps when q is stepped as q + h A⁻¹ Φ'. σ: L1 19475/1008 and −17652487/176400, L2 9354761/176400 and
   792017/88200, L3 33414433/58800 and −3326189/11025, L4 −1540883/19600 and 20858707/22050 (seeded, full). On Levels 1 to 3
   the one-step map T on the readings satisfies T J Tᵀ = J for J = [[0, C], [−Cᵀ, 0]] entry by entry.
   Boundary: E = C q fixes q up to a constant. With q read from a fixed root face, σ changes in one step by
   h (b'_y(root) ΣΦ_x − b'_x(root) ΣΦ_y). That reading is kept for pairs with zero total flux (12 of 12 steps).
5. **Stability. Pass.**
   *The corner identity.* With T the owners × faces matrix of corner counts over all N owners of the sphere,
   18 A − 2 CᵀC = TᵀT, that is 9 xᵀAx − xᵀCᵀCx = ½ Σ_owners (x_f1 + x_f2 + x_f3)². Proof: for one owner with corners on the
   faces f1, f2, f3, 3 (x1² + x2² + x3²) − (x1 + x2 + x3)² = (x1 − x2)² + (x2 − x3)² + (x3 − x1)². The two corners of each pair
   lie on the two sides of one gateway of the owner. A seam with two faces adds (x_l − x_r)² once at each of its two owners, and
   a gateway that is no seam, or a bridge, has one face on both sides and adds 0. The first term summed over owners is
   3 Σ_f corners_f x_f² = 18 xᵀAx. ∎ The study checks the identity entry by entry in whole numbers on all sixteen charts: 0
   entries differ. TᵀT has 177, 646, 2,753, 11,724, 46,096, 184,001, 735,125 and 2,934,548 nonzero entries on the seeded charts
   of Levels 1 to 8 and F + 2E on every fully enrolled chart. The verifier checks it a second time as a quadratic form over
   every owner of the sphere on Levels 1 to 4. With no merge step 54, 236, 859 and 3,098 entries differ on Levels 1 to 4, and
   under the rule of abstained gateways alone 4 entries differ on Level 6: there a gateway that is no seam parts two faces.
   *Consequences.* CᵀC ≤ 9 A on every chart of every level, enrollment, seed and observer. The largest eigenvalue λ_max of
   A⁻¹CᵀC is at most 9, the step is stable for every h < 2/3, and Q ≥ (1 − h √λ_max / 2)(E·E + bᵀAb) ≥ ½ (E·E + bᵀAb) at
   h = 1/3. A larger weight on any face keeps the bound, so the bound selects no weight.
   *Diagnostics.* On Levels 1 and 2, both enrollments, every leading minor of 12 A − CᵀC and of 9 A − CᵀC is positive, and
   8 A − CᵀC is not positive definite (first 8, 7, 22, 10 minors positive): λ_max lies in [8, 9) on those four charts. A float
   reading of the exports gives 8.41 to 8.75 on the seeded charts of Levels 1 to 4 and 8.64, 8.92, 8.97 and 8.993 on the fully
   enrolled charts. The fully enrolled values approach 9, the value of the honeycomb, so no smaller constant holds for the
   family.
   *The guard.* Each seam side of a face is one of its corners, so no face has more seams than corners: max seams/corners = 1
   on all sixteen charts, reached by the elementary faces alone. So CᵀC ≤ 12 A, and the exact Gershgorin bound
   max_f 2·seams_f/A_f is 12 on every chart. The guard of `step` uses that bound. It admits 1/3 and 4/7 and refuses 3/5, a step
   that the bound 9 shows stable. The guard is sufficient and not necessary.
6. **Signal cone. Pass.** Levels 2 to 4, five kicks per chart: b on face 0, on the largest face and on the face farthest from
   face 0; E on the first seam with two faces and on the first seam between two elementary hexagons; n = 1 to 8.
   *The bound is the theorem.* After n steps b is zero outside ring n − 1 of the source faces, and E is zero on every seam with
   no face within ring n − 1: one step moves b through the seams around its face and E through the two faces of its seam. No
   reading lies outside the cone in the 30 runs, and some seam with E has its far face at ring n at every step.
   *The front.* From a kick of b on one face every face of the front responds: at the first arrival every path adds with one
   sign, and b fills the ball of ring n − 1 at every step in the 18 runs of the three face kicks. From a kick of E on a seam
   the two faces start with opposite signs, −h/A_l and +h/A_r, and the two fronts cancel on faces that see both with equal
   weight. The first seam with two faces has a pentagon on one side on all six charts, and b fills the ball. The first seam
   between two hexagons leaves faces of the ball at b = 0:

   | chart | seam | faces of the ball with b = 0 at n = 1 to 8 |
   |---|---|---|
   | L2 seeded | 9 | 0, 0, 0, 0, 0, 0, 0, 0 |
   | L2 full | 1 | 0, 2, 3, 5, 6, 8, 9, 10 |
   | L3 seeded | 12 | 0, 1, 7, 10, 10, 8, 6, 8 |
   | L3 full | 1 | 0, 2, 3, 5, 6, 8, 9, 11 |
   | L4 seeded | 8 | 0, 2, 2, 4, 6, 5, 14, 19 |
   | L4 full | 1 | 0, 2, 3, 5, 6, 8, 9, 11 |

   After two steps a face u at an end of the seam reads b_u = −(h³/A_u)(m_l/A_l − m_r/A_r), with m_l and m_r its seams with
   the two kicked faces. It holds b = 0 when m_l = m_r: both end faces on the fully enrolled charts and on the
   Level 4 seeded chart, one on the Level 3 seeded chart, and neither on the Level 2 seeded chart, where each end face shares
   one seam with one kicked face and two with the other.
   Faces with b on the fully enrolled Level 3 and 4 charts from a pentagon: 1, 6, 16, 31, 51, 76, 106, 141. On the seeded
   Level 4 chart from face 0: 1, 5, 17, 44, 82, 136, 201, 271. Seams of the front hold exact zeros for both kinds of kick
   (seams with E against seams with a face in the ball, full Level 3 from a pentagon: 20 of 25 at n = 2).
7. **Locality of readings. Pass.** The generator of the flux of face f is (q = e_f, Φ = 0) and the generator of seam s is
   (q = 0, Φ = −Cᵀe_s). σ of two generators is C_sf for a seam and a face and zero for every other pair, on all pairs of
   readings of Levels 1 to 4. The two counts `generator_checks_wrong` and `brackets_other_than_C` restate this definition of the
   bracket; the statement about the step is T J Tᵀ = J of statement 4. No nonzero bracket joins readings of faces two or more
   rings apart, and every ordered pair of faces one ring apart has one.
   *The support of one update.* After one step, and after one inverse step, every reading of a face is a combination of
   readings of that face and its first ring. Levels 1 to 3: every face, zero entries beyond the first ring. Level 4: four
   regions per chart; seeded kicks everywhere off the one-ring enlargement move no reading of the region, and kicks off the
   region alone move some.
8. **Current response.** A write of three thirds on one seam, then four steps. "Plus" is the face that holds the dart from the
   writing owner toward its peer and "minus" the face across the written seam.
   One face alone: the sphere field restricted to one hexagon returns b = −1, −4/3, −7/9, 8/27 and −76/81 on all six seams, on
   Levels 1, 3 and 4, equal to `ElectricField` with the write of the shipped kernel. One pentagon alone returns b = −6/5, −8/5,
   −14/15, 16/45, flux 8/27 and −152/135 on its five seams. With the declared pentagon weight every elementary face alone
   returns the flux 8/27.
   The registered replay of row 5 of `docs/LSS/openwave-replays.js` writes three thirds on one seam of the single hexagon
   `FACE` with one more link, then steps the face. `tools/verify-openwave-replays.mjs` pins its six readings as decimals,
   `1.000 · 1.333 · 0.778 · −0.296 · −1.173 · −1.267`. These are 1, 4/3, 7/9, −8/27, −95/81, −308/243: the write runs against
   the walk of the face, so the replay reads −8/27 at step 4 and +76/81 on each seam.
   Complete charts return other values, because the neighbours of the face respond. Fully enrolled chart at the face farthest
   from the pentagons (Level 3, 5 rings; Level 4, 10 rings): plus face b = −1, −11/9, −43/81, 115/243, minus face −115/243, seam
   changes along the walk −1108/729 (written seam), −554/729 (2 seams), −362/729 (2), −347/729 (1). On Level 1 that face lies
   one ring from a pentagon: plus face b = −1, −6/5, −191/405, 10016/18225, minus face (a pentagon) −3452/6075, written seam
   −88528/54675.
   First strict birth of the registered settlement (owners, slot, owner with the double): L1 owners 1 and 3, slot 1, at 1;
   L3 owners 0 and 256, slot 0, at 256; L4 owners 0 and 256, slot 2, at 256.
   Fully enrolled chart at that birth: L1 plus 563/1215, minus −563/1215, written seam −1114/729; L3 plus (hexagon)
   2042/3645, minus (pentagon) −46/81, written −17659/10935; L4 plus (pentagon) 46/81, minus (hexagon) −2042/3645, written
   −17659/10935.
   Seeded chart at that birth: L1 plus (12 corners) −3129113/869223960, minus (29 corners) 22613490947/207961832430, written
   −2112876623243/2495541989160; L3 plus (12 corners) 64187/182250, minus (pentagon) −7211/10935, written −1942733/1640250;
   L4 plus (pentagon) 539579/1366875, minus (30 corners) −285727/4100625, written −30359977/24603750.
   The seeded plus face alone: L1 and L3 (12 corners, 10 seams) b = −1/2, −13/18, −44/81, −91/1458 and −2665/4374 on the
   written seam; L4 (the pentagon) 16/45 and −152/135.
9. **Dual scalar form. Pass.** In (q, Φ): Φ' = Φ − h CᵀC q and q' = q + h A⁻¹ Φ', computed apart from the instrument in whole
   numbers, equal the instrument at each of 12 steps on Levels 1 to 4. The second difference of q is −h² A⁻¹CᵀC q at each of
   11 steps. Q read in (q, Φ) equals `form`. With x = A^{1/2} q and π = A^{-1/2} Φ this is π' = π − h M x, x' = x + h π'.
10. **Merged step. Pass with the merge rule of the instrument.** Under the constraint E = 0 on every gateway that is no seam
    the native step is the chart step: the faces are the groups of native faces joined across those gateways, and areas add.
    The proof uses the additivity of the areas alone, so it holds for every positive weight on the native faces: the theorem
    forces the merge rule and the sum of the areas, and no native weight. The native weights are inputs: hexagon 1 from the
    registered step, pentagon 5/6 declared.
    J maps a fine face to its chart face and R a seam to its gateway. Exact on Levels 1 to 4 (registered seed) and on seeds
    211 (Level 2) and 131 (Level 3): C_fine J = R C (0 seams with other faces), JᵀA_fine J = A (0 areas differ),
    JᵀK_fine J = K for K = CᵀC (0 entries differ). Over 6 steps of a seeded field the merged step equals: magnetic kick of
    the fully enrolled chart on the embedded field, projection b_F = Σ A_f b_f / A_F, electric drift. The equality holds as
    embedded fields: every gateway off the chart reads 0 after the drift, with no convention added, because each such gateway
    has one chart face on both sides (0 of 15, 71, 249, 891 gateways lie between two faces). The momentum of a chart face
    after the kick is the sum of the fluxes of its native faces. The kinetic term Σ A q̇²/2 and the potential term
    Σ (q_L − q_R)²/2 are equal on both charts for q constant on each chart face. Control: the plain step of the fully enrolled
    chart on the embedded field leaves 15, 71, 249 and 890 of those gateways nonzero and differs on 84, 313, 1,245 and 4,702
    seams after projection.
    An owner with no enrolled gateway has its three corners in one chart face. So has every owner outside the component.
    Their native faces belong to the chart face that surrounds them, and the claim needs no convention there.
    Under the rule of abstained gateways alone, on seeds 211 and 131, the projected step is equal (6 of 6) and the embedded
    fields differ (0 of 6): the 5 and 6 ring gateways take E = h (b_enclosed − b_surrounding) at each step (30 and 36 readings
    over six steps), 4 entries of K differ and the potential terms differ (7107313/1764 against 35646077/8820;
    3220315319/176400 against 3239366519/176400).
    *The areas.* The conserved form selects no area: a step with unit area on one pentagon keeps the form read with that
    altered area (4 of 4 steps) and breaks the form read with the chart's areas (0 of 4 steps) and the area sum
    (N/2 + 1/6). Q is kept for every positive diagonal A, the bound 9 holds for larger weights, and the bracket C holds no
    A. The declaration that every corner weighs 1/6 gives Σ A = N/2, the corner identity of statement 5, and the common flux
    8/27 of every elementary face alone.
11. **Which readings fail to commute.** h = 1/3, Levels 1 and 2, both enrollments.
    *Brackets of readings* (unknown c_sf = {E_s, Φ_f}, invariance T Λ Tᵀ = Λ). Narrow class, incidences alone (206, 240, 792,
    960 unknowns): the solution space has dimension 1 on all readings and on the reduced readings, spanned by C. The
    descent conditions alone (every Gauss sum and the total flux commute with every reading) give dimension 1 as well.
    Wide class (1,102, 930, 5,140, 3,810 unknowns): dimension 1 on the reduced readings. On all readings the dimension is 146
    and 913 on the seeded charts and 1 on the fully enrolled charts. The extra 145 and 912 solutions are antisymmetric
    pairings e of seams around one face with e C = 0. They pair seam readings alone, every circulation commutes with them,
    and they do not descend: a Gauss sum fails to commute.
    *Scope.* Uniqueness holds in the class of brackets on touching seam-face pairs, on charts with at least three faces. For
    Λ = [[0, X], [−Xᵀ, 0]] and h ≠ 0, T Λ Tᵀ = Λ holds exactly when CᵀX and X A⁻¹Cᵀ are symmetric, and on incident support
    with three or more faces that leaves X = c·C. Proof: write X_sf = γ_sf C_sf on a seam s with two faces. Symmetry of
    X A⁻¹Cᵀ at two seams that share the one face f gives γ_sf = γ_tf. With three or more faces every face borders two other
    faces or has all its seams on one face that does, so γ_sf = γ_f on every seam of f. An entry on a bridge of f vanishes
    against a seam of f with two faces. Symmetry of CᵀX at two neighbouring faces gives γ_f = γ_g, and the faces are
    connected. ∎ On a chart of two faces, such as the chart of observer 24 above, the class
    keeps a family of dimension m, the number of seams with two faces; on a chart of one face it keeps every form. A wider
    support admits more: X = C A⁻¹CᵀC, one ring wider, meets both symmetries.
    *Two-forms on states* (Ω(x, y) = Σ c_sf (E_s(x) Φ_f(y) − E_s(y) Φ_f(x)) on E ∈ range C, Σ Φ = 0, invariance TᵀΩT = Ω).
    Dimension 1 in both classes on all four charts, spanned by c = C A⁻¹, that is W(x, y) = E_x·C b_y − E_y·C b_x. The
    weights c = C do not solve the equations. The canonical σ needs the potential q and is no incidence-local two-form in
    (E, Φ): on one pair of the reduced space σ is 0 where W is 9/10, 1/5, 27/35, 1/5.
    Control: with every seam row of the step halved no local bracket is kept (dimension 0, 404 entries of T J Tᵀ differ).

## Records inside the cone

A kick E = 1 on one seam s with two faces, from the zero field, h = 1/3. Y is an owner of s and X another owner of the chart.
d(X, Y) is the least number of seams between them. ρ_s(X) is the least ring distance from the two faces of s to a face at a
corner of X. The readings of X are E on its seams and b on the faces at its three corners.

- **P1.** For an owner X that is no end of s, no reading of X is nonzero before step ρ_s(X) + 1. Proof: by statement 6 a nonzero b
  after n steps lies on a face within ring n − 1, and a nonzero E on a seam with such a face. The seams of X have their faces at
  corners of X, so every reading of X lies at ring ρ_s(X) or beyond.
- **P2.** ρ_s(X) ≤ ⌊d(X, Y)/2⌋ for each owner Y of s. Proof: two faces at corners of one owner are equal or share a seam, so
  the rings at one owner differ by at most 1. On a path Y = v0, v1, …, vd = X of seams, the corner of v_k between the two path
  seams lies on a face that holds a corner of v_{k−1} and of v_{k+1}, so the least ring rises by at most 1 over two hops. It
  is 0 at v0, on the two faces of s, and 0 at v1, since every other seam of Y has a face of s on one side. ∎
- **Inclusion.** X lies inside the cone of every two-faced seam of Y from step ⌊d/2⌋ + 1 ≤ d on. The owners within d seams
  of Y, which a record of Y reaches after d versions when it passes one seam per version, lie inside the cone of the field
  after d steps. The count is sharp at d = 1 and d = 2, where ⌊d/2⌋ + 1 = d and the bound of P2 is reached. Steps of the field
  and versions of records are two orders: the inclusion compares their counts and sets no common clock.

The study checks P2 over every kick on a seam with two faces, each owner Y of that seam and every other owner X on Levels 1 to
4, both enrollments: 154,917,868 pairs, none beyond the bound. It checks P1 in exact arithmetic over every such kick and every
owner that is no end of the seam on Levels 1 and 2, both enrollments: 290,523 pairs over 7,363 steps. After each step n from 1
to ρ_s(X) it reads every reading of X, 1,081,184 such readings of an owner, and every reading is zero.

| chart | kicks | P2 pairs | at the bound | at the bound with d = 2 | P1 pairs | steps | owner steps read |
|---|---|---|---|---|---|---|---|
| L1 seeded | 101 | 15,958 | 2,243 | 212 | 7,878 | 275 | 10,337 |
| L1 full | 120 | 18,960 | 9,720 | 480 | 9,360 | 480 | 19,380 |
| L2 seeded | 383 | 242,056 | 9,932 | 795 | 120,645 | 1,988 | 314,607 |
| L2 full | 480 | 306,240 | 141,900 | 1,920 | 152,640 | 4,620 | 736,860 |
| L3 seeded | 1,595 | 4,073,630 | 52,748 | 3,587 | | | |
| L3 full | 1,920 | 4,911,360 | 2,160,420 | 7,680 | | | |
| L4 seeded | 6,526 | 66,721,824 | 268,418 | 15,830 | | | |
| L4 full | 7,680 | 78,627,840 | 33,674,820 | 30,720 | | | |

The verifier repeats P1 and P2 on every tenth seam of the Level 2 seeded chart with distances, rings and owner readings of its
own. Rings counted from another face find readings before their step.

What the inclusion does not give:

- **No arrival by a fixed delay.** An owner inside the cone can read zero. A kick on a bridge moves no other reading at any
  step, because its row of C is zero (0 of 8 steps with a reading moved on the seeded charts of Levels 1 and 2), and an owner
  whose seams are all bridges never reads a changing E. A Coulomb kick E = Dᵀe_a, +1 outward on each seam of owner a, moves no
  reading at all, because CᵀDᵀ = (D C)ᵀ = 0 (0 of 8 steps at observer 0 on Levels 1 and 2, both enrollments). Two fronts of a
  seam kick cancel on faces of the ball (statement 6).
- **No inclusion the other way.** The cone runs ahead of the records. After one step the two faces of s hold b = −h/A_l and
  +h/A_r, so every owner around them reads a nonzero b: owners 3 gateways from Y around a hexagon, and more around a joined
  face.

## The registered step and the shipped steps

On fully enrolled patches of hexagons (radius 1 on Level 2, radius 3 on Levels 3 and 4, 7, 37 and 37 faces, 2, 5 and 10 rings
from the nearest pentagon) the step equals `ElectricField.step` on every seam and face after each of six steps and six inverse
steps, from one seeded field. From one kick at the centre the complete chart equals the patch through step radius + 1 and
differs at step radius + 2.

`ElectricField.step` (`docs/LSS/electric-field.js`) weighs every face cycle 1, a pentagon included. `PatchField.step` of the
registered replays (`docs/LSS/openwave-replays.js`) weighs a face of joined hexagons 1. Both are other maps than the
area-weighted step of this instrument. On an elementary hexagon the three agree. The kick divides the circulation by the
area, so on a pentagon or a joined face with a nonzero circulation their readings part after one step. Replay readings after
face steps on a joined face are no readings of this field.

## Choices

1. **Merge rule.** The instrument joins native faces across every gateway that is no seam: abstained gateways and enrolled
   gateways between owners outside the component. Under the rule of abstained gateways alone a ring of enrolled gateways
   among owners outside the component encloses native faces that no abstained gateway joins to the rest. On Level 6 of the
   registered seed that rule gives 26,314 groups for 26,313 faces: a ring of 6 owners around one hexagon. That hexagon is a
   face with no seam, so V − E + F = 3, the faces fall into two classes, rank C = F − 2, and the 6 gateways of the ring lie
   between two faces. Seeds 211 (Level 2, a ring of 5 around a pentagon) and 131 (Level 3, a ring of 6 around a hexagon) show
   the same. On Levels 1 to 5, 7 and 8 of the registered seed the two rules give the same chart.
   `sphereChart({merge: 'abstained'})` keeps that rule and `merge: false` keeps every native face, as controls.
2. **Names.** The enrollments are `seeded` and `full`.
3. **Options.** `--output` is accepted beside `--out`, as in the other tools. `--seed`, `--full` and `--export` need
   `--level`. `--steps` is refused above Level 4 with exit 1.
4. **Exports of the module.** `sphereChart`, `chartDigest`, `SphereField` and `stabilityBound`, with `chartFromWiring`,
   `faceCycle`, `restrictFaces`, `faceRings`, `refinement`, `stepColumns`, `chartExport`, `chartExportChunks`, `sha256`,
   `fieldLevels`, and on `SphereField` the two half steps, `embed`, `project`, `load`, `clone`, `equals`, `seam`, `face`,
   `flux`, `read`, `circulation`, `totalFlux`, `serialize`, `digest`. The study and the verifier use them. SHA-256 is written
   out in the module so that it stays pure.
5. **Study file.** `science/sphere_field/study.mjs` is shared by the tool and the verifier.
6. **Step guard.** `step` throws when h² times the Gershgorin bound reaches 4. The bound is 12 on all sixteen charts. The
   guard is sufficient and not necessary (statement 5).
7. **Kicks of the cone.** Three kicks of b on one face and two kicks of E, on the first seam with two faces and on the first
   seam between two elementary hexagons. A chart with no such seam has no case for it.
8. **The support of one update on Level 4** by four seeded regions per chart. The full table of the step map is computed on
   Levels 1 to 3.
9. **Records inside the cone.** P2 runs on Levels 1 to 4 and P1 on Levels 1 and 2. P1 on Level 3 takes 13 s per run.
10. **Theorem 8** ties to the registered replay through its printed decimals and to `ElectricField` exactly.
11. **Theorem 11** is answered in two readings, brackets of readings and two-forms on states, because the two give different
    spans.
12. **Areas in the export.** A whole area prints as "1" or "2" and a fractional area as "5/6".
13. **Unit-area control.** It reads the form with the chart's areas (statement 10, the areas).

## Limits of the reading

1. The chart is no record of any observer. Statements 1 to 11 and the records inside the cone are statements on the chart of the
   enrolled component of observer 0. Owners outside it have charts of their own and read nothing of this field.
2. The inclusion of the records in the cone compares a count of steps with a count of record versions. Neither count is a
   reading of a clock.
3. Readings of the registered replays after face steps on a joined face come from a step with unit weight there and are no
   readings of this field.
4. Theorem 8 of the verifier depends on the registered replay of row 5 and its camera file. A change of that replay fails this
   verifier.
5. The scans of the seeds 0 to 1,999 for rings and for charts with no seam between two faces are no part of the verifier. The
   verifier runs Level 2 seed 595 through the tool.
6. The recorded runs use Node 25.8.1. No run on Node 22 is recorded.
7. The instrument, the study and the tool call no function whose last bit the platform decides. The verifier runs the
   registered replay of row 5, which makes 75,125 such calls. Under `tools/rounding-jitter.mjs` with streams 1, 2 and 3 the
   verifier passes unchanged (`node tools/verify-rounding.mjs verify-sphere-field` runs streams 1 and 2).
8. Exact stepping covers Levels 1 to 4, theorem 11 Levels 1 and 2. Levels 5 to 8 give the counts of the chart and the corner
   identity alone.
