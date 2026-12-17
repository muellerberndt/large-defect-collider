# Which frame of the cell do directions reconstructed from the observers' journals follow?

14 December 2026 · law `reciprocal_seam_v4` · campaign `20261213-v4-r13952-01` · release `20261203-electric-seams-v1` · complete spheres, seed 2026120113, spheres manifest SHA-256 `07bf4fdb6f554f2e7dda0db759ac60e3cc5587fcdf5789bb064e74fe58dd92d9` · Level 202 slice `level202-r13952`, seed 2026120202, manifest SHA-256 `da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07` · method written at RER `f03fc0d4cdd1e470d6e2fcc9d3f94f5393c4dd86` · readings computed at RER `3447496164b460828bc8bcaf340e8d4bfe68fcf0`, the commit the JSON records; every input from RER is identical there, at `ea644b2ff66d9025a921f59eb0f5c68baa93862e` and at `017614dde95c0c8a553e5830bf4aefc61bb18a93`, the commit recorded by the audited result

**What this tests.** Two questions, labelled as in RER [`docs/INTERPRETATION_AND_TERMS.md#what-an-experiment-tests`](https://github.com/FloatingPragma/observer-patch-holography/blob/main/docs/INTERPRETATION_AND_TERMS.md#what-an-experiment-tests) and the Collider manual (`docs/LSS/manual.js`, served as `/v4/help.html`):

- **1 · Substrate and declared code.** Which ports of the twelve-port cell a home's three contacts use, and how those gateway ports lie in the two declared frames v_p (slow) and w_p (fast), compared with the angles that the storage surface around the home implies.
- **2b · Shared account.** Whether directions reconstructed, as supplied analysis, from the observers' journals (matched-count delays between homes' reports) put a home's port-neighbours at the v-frame angles, the w-frame angles or neither.

It does not test 2a. No detector, rotation of a candidate or effective field reading enters. The frame identification is a 2b → 1 link. Spin as observers would measure it needs, in addition, a rotation test of a separate structural study (see the end of this note).

**Answer.** By the rules fixed before computing, no sphere's reconstructed directions follow a single frame, and at observer 0 of Level 202 neither frame is decided. Post hoc, the mutual angles follow v at the homes that can discriminate and whose contacts are enrolled: none of them decides w at any level. v is the frame against which the builder's gluing chose every port, so the shared records agree with a declared alignment; they do not show that the records select it. One gateway bearing resolves 37.38°, too coarse to separate the frames, and the ingress bearings carry no frame information beyond the neighbours' sectors.

## Method

This section was written before any reading below was computed. That precedence is asserted, not recorded: the method shares a file with the results and was neither committed nor hashed before the first run. Future runs commit or hash the method before computing. Changes made later are listed under [Changes after seeing results](#changes-after-seeing-results) and [Changes after the audit](#changes-after-the-audit-14-december-2026).

### Question

On a complete small sphere, where every observer's records are available, do directions reconstructed, as supplied analysis, from the observers' journals follow v_p or w_p, or neither? If they follow w_p, a weak single carries j = ½ and colour has lowest j = 3. If they follow v_p, colour carries j = 1 and weak has lowest j = 7/2 (subduction table of [`../current_response/NOTE.md`](../current_response/NOTE.md), section (d)).

### What was inspected before this method was written

Stated so that the criteria can be judged against it. Before writing, we read the archive layout and decoded the journal words: a first-receipt word is `version << 4 | load << 2 | slot`, with slot 3 for the home itself; the slot agrees with a neighbour one version closer on every reached pair at Levels 1–3. We counted the graph distances inside the cell between each home's three gateway ports: at every level a home's triple is either three ports at mutual cell distance 2 or one pair at each of the distances 1, 2 and 3 (56 and 24 homes at Level 1). We read the declared gluing of the sphere builder of the simulator source (`fedgeom.py` and its port assignment, not in this repository): each contact takes the template port whose direction is nearest to the neighbour's direction in a local frame fixed by a global reference axis, and the template is the coordinate icosahedron in port order. We read the Level 202 panel and the published placements of observer 0's three neighbours and saw their coordinates. No reconstruction, angle statistic, decision or control was computed before this method was written.

### Observers, records, scope and provenance

Scope says whose records a reading uses: one observer, several observers compared, a shared record, or no observer record. Provenance says where it comes from: archived history, declared code, supplied analysis, supplied fit or supplied premise. The JSON carries the two in separate fields.

| Item | Level | Scope | Provenance |
|---|---|---|---|
| Neighbours, reverse slots and gateway ports (`mouths`) of every home | 1 | one observer (each home's own contacts) | archived history; the ports are fixed by declared code (the gluing) |
| First-receipt journals: version and ingress slot of every origin at every home | 2b input | one observer (each home's own record); a pair of journals compared is a shared record | archived history |
| Cell incidence `CELL_SEAMS`, frames v_p and w_p (`oriented_cell_frames`), pointed charts (`choose_frame`), builder template `PORT_VECTORS` | 1 | no observer record | declared code |
| Builder cell centres of Level 1 (`FEDERATION_LEVEL1.npz`) | 1 | no observer record | declared code with supplied builder geometry |
| Reconstructions, frames fitted per home, controls | 2b | shared record | supplied analysis |
| P1 (one version is one unit of range) and the independence of homes in the Wilson intervals | 2b | shared record | supplied premise |
| Level 202 panel: receivers C (observer 0, 1597151118), N₁ (1597151106), N₂ (1597151119), N₃ (1597151113), B (1565594273), B₁ (1565594284), B₂ (1565594275) and the home event X of origin 1510014976 | 2b | several observers compared (the eight participants) | archived history |
| Level 202 placements of the same eight participants | 2b | several observers compared (the eight participants) | supplied fit; the two volume placements are committed at `ea644b2ff`, SHA-256 `ea1ba82cbb37444683c33f31ee4f9749fbf5a2a3a0f2b3712c36635d124c087c` |

The observers are the homes of each complete sphere: 80, 320, 1,280 and 5,120. Each home's journal records, for every origin it hears, the version at which the report first arrived and the slot through which it came. A version counts that home's own updates. It is a matched-count delay, not elapsed time: no calibrated clock is attached to it here (a scheduler step, rank or journal version is no elapsed time unless linked to a named observer's calibrated clock).

### Declared code used

- v_p, w_p: columns of `oriented_cell_frames()` (RER `model/experiments/joined_seam/current_epoch.py`), normalized. v is the eigenspace of the cell Laplacian 5 − √5, w the Galois conjugate 5 + √5. The colour block of H_p uses v_p and the weak block w_p (`gauge_mass_constraints.port_service`).
- For two ports at cell distance d the frame angle is 63.43° (d = 1), 116.57° (d = 2) or 180° (d = 3) in v and 116.57°, 63.43°, 180° in w. These angles are invariant under every relabelling of the cell, so the home's pointed chart cannot change them. The chart is still computed and the invariance checked.

### Level 1 · native geometry (readers L1a–L1d)

- **L1a · Gateway angles.** For every home at Levels 1–4: the three gateway ports, their labels in the home's pointed chart (pointer = each gateway in turn), the cell distances, and the three pair angles in v and in w. Also the tilt of each triple: the angle between each vector and the plane normal to the triple's sum (0 for a coplanar triple).
- **L1b · Surface angles from the face structure.** Find the faces of the trivalent storage graph (all three contacts, enrolled or abstained) as the shortest cycle through each pair of a home's edges. A corner of a regular k-gon has angle 180°(k − 2)/k: 120° for a hexagon and 108° for a pentagon. This is the planar-surface reading of the storage graph, with the regular-polygon premise stated.
- **L1c · Surface angles from the builder's embedding (Level 1).** With the supplied cell centres, the angle between the tangent directions from a home to two neighbours, and between the chords.
- **L1d · The declared gluing.** With the supplied centres, the routing frame (`tangent_x`, `tangent_y`, normal from the global reference axis) and the template `PORT_VECTORS`, take the nearest template port for each contact and compare with the archived mouths. Compare the Gram matrix of the template with those of v and w, and give the determinant of the orthogonal map from v to the template. The covering radius ρ of the twelve directions (largest angle from any direction to its nearest port) is the resolution of a single gateway bearing.

Level-1 classification per home and frame: **spread** if all three frame angles lie within 26.57° of the surface angles of L1b; **clustered** if all three frame angles are below 90°; otherwise **mixed**.

### Level 2b · shared reconstruction from the journals

**Shared ranges.** For homes i and j, D_ij is the version at which i first records j's report. The comparison is shared when D_ij = D_ji, which is checked. Homes outside the largest mutually reached component are left out and counted.

**Premises.** P1 is a supplied premise; P2–P4 are supplied analysis. The JSON lists them in the `level_2b` tags.
- P1 · One version is one unit of range (supplied premise): every enrolled contact has the same length, and the first receipt is the shortest enrolled route.
- P2 · R1, the main reconstruction: classical multidimensional scaling of D into three Euclidean dimensions. This places the homes on a closed surface. The third axis is the direction in which that surface is embedded, not a bulk direction that the journals resolve.
- P3 · The direction from home i to neighbour k is the unit chord from i to k in R1. The angle compared with a frame is the angle between two such chords.
- P4 · The frame vectors are compared with these directions as they stand: their mutual angles and the handedness of the triple, after a free proper rotation per home and one mirror choice per sphere, frame and reconstruction. The per-home rotation is free because a home's journal does not fix the orientation of its cell in the reconstruction.

**Alternatives that fit the same journals, computed beside R1.**
- R2 · intrinsic tangent directions: classical scaling into two dimensions of the ranges inside the ball of radius 3 versions around each home. The three neighbour directions then lie in one plane and their angles sum to 360° when the home lies inside their triangle. *Added after the audit:* where the second and third local eigenvalues coincide, the plane is undefined and R2 is left out at that home.
- J · three jittered copies of R1 with every range drawn uniformly in its count bin (D − 1, D], seeds 1, 2, 3.

The angular uncertainty u of a pair is the largest difference between its R1 angle and its angle in R2 and in the three jittered copies. The uncertainty of a home's fit is the largest difference of its fit residual across the same alternatives. Where R2 is undefined or left out, u comes from the jittered copies alone.

**Readings.**
- Pair angles: for each pair of a home's gateways, the R1 angle between the chords to the two neighbours, with u.
- Rigid fit: for each frame, the proper rotation (Kabsch) that best maps the three frame vectors of the home's gateway ports onto the three reconstructed directions, its largest residual angle α_max and the handedness of the two triples.
- Contacts across an abstained seam are not enrolled and have version larger than one. Pairs involving such a contact are reported separately as well as in the totals.

### Level 2b · the Level 202 placements (input from the parallel study)

Observer 0 (C, 1597151118) and its three neighbours N₁ = 1597151106, N₂ = 1597151119 and N₃ = 1597151113 belong to the seven-history panel of `slice202/ranges.json` (committed). C's gateway ports and slots are read from the slice material (`ports.u8`, `neighbors.u32`). Three supplied placements are compared: the committed witness of `slice202/ranges_space.py` (N₂, N₃ = (.530, −.680, ±.505)) and the two volume placements of `row_26/dimension_volume` (N₂, N₃ = (.530, −.645, ±z), z = .510 and .550), committed at `ea644b2ff`, SHA-256 `ea1ba82cbb37444683c33f31ee4f9749fbf5a2a3a0f2b3712c36635d124c087c`. For each: the three angles between C's neighbour directions, the pair decisions and the rigid fit against v and w. Then the **feasible range** of each of the three angles over every placement in the same class (stationary flat, equal unit rates, simultaneous receiver homes, speed one, every panel threshold D satisfied as D − 1 < distance < D, and the seven first receipts of the extra home event X with its epoch fixed at 3,000 as published and, separately, free), by constrained minimization and maximization from twelve deterministic starts. The bearing through which X's report reached C (ingress slot in the panel) is compared with the placed direction of X.

This comparison is a shared prediction only if both volume placements and the feasible range agree on the decision.

### The 3+1 reading

The note states whether the records used here support a 3+1 bulk reconstruction in which the same test can be made, and if not, which clocks, ranges or bearings from which observers it would need. A causal order supplies no elapsed time.

### Decision rules, fixed before computing

- **Pair rule.** For a pair at cell distance 1 or 2 the two frames predict θ_v and θ_w = 180° − θ_v, 53.13° apart, with midpoint 90°. The pair decides v if its reconstructed angle lies on v's side of 90° by more than u, w if on w's side by more than u, and neither otherwise. A pair at cell distance 3 is predicted at 180° by both frames and decides nothing. Its residual |θ − 180°| is reported.
- **Home rule (primary).** A home is consistent with frame F if α_max(F) ≤ ρ + u, where ρ is the covering radius of L1d: no rigid fit of a twelve-direction reading can be held to a finer tolerance. The home decides F if it is consistent with F only, **both** if consistent with both, and **neither** if consistent with neither. The mirror choice is made per sphere, frame and reconstruction to maximize the consistent homes, and reported. *Added after the audit:* a tie goes to the smaller sum of residuals.
- **Sphere verdict.** The directions follow F on a sphere if the Wilson 95% lower bound of the fraction of homes deciding F exceeds .5 and the upper bound of the fraction deciding the other frame lies below .05. Otherwise the verdict is "no single frame", with the split. The Wilson intervals treat homes as independent, a supplied premise: homes share journals and one reconstruction, so the intervals are too narrow. Wider intervals would only raise the upper bound of the w fraction on which the verdicts below rest.
- **Level 1 verdict.** A frame is spread as the surface requires on a sphere if at least half of the homes are spread in it, and clustered if at least half are clustered.
- **Level 202 verdict.** The placements decide F only if every pair angle of C decides F in both volume placements and the feasible range of every pair angle lies on F's side of 90°. If a feasible range contains both predictions, the records in that class do not decide, and the range is reported as the resolution.

### Controls

- **K1 · relabelled port map, could fail.** One seeded permutation of the twelve ports that is not a cell automorphism, applied to every home's mouths (seed 11), and an independent seeded permutation per home (seed 12). Pair and home decisions are recomputed on R1. If the relabelled maps reproduced the real decisions, the reading would carry no information about the gateway ports. *Added after the audit:* twenty further global relabellings (seeds 101–120), reported as a distribution and split by the fraction of the real (2,2,2) triples that each keeps at mutual cell distance 2.
- **K2 · slot shuffle, could fail.** Permute each home's three mouths among its slots by a seeded permutation (seed 13). Mutual angles of a triple at cell distances (2, 2, 2) are unchanged, but an odd permutation reverses the handedness of the triple. With one mirror choice per sphere the consistent fraction must fall if handedness carries information.
- **K3 · random rotation per home, cannot fail.** A seeded rotation applied to each home's frame vectors before the rigid fit (seed 14). The readers use only mutual angles and handedness, so every home reading must stay the same. This checks the reader.
- **K4 · random directions, null baseline.** Three seeded random unit vectors per home in place of the frame vectors (seed 15). *Added after the audit:* twenty further draws (seeds 201–220). When the two mirror choices give the same count of consistent homes, the smaller sum of residuals decides, which does not depend on the arbitrary orientation of the reconstruction.

### Independent check

`check_spin_frame.py` takes another route: it builds both frames from a numerical eigendecomposition of the cell Laplacian (any orthonormal basis of each eigenspace; angles do not depend on the basis), cell distances by breadth-first search, journal versions by breadth-first search on the enrolled storage graph, the reconstruction by stress majorization (SMACOF) started from the graph's Laplacian embedding instead of classical scaling, and rotations by quaternion fitting instead of singular values. It must reproduce the frame angles, mouth patterns, journal decoding and Level 202 angles exactly, and the per-sphere verdicts of the main route. It fails on any disagreement.

## Results

Every reading below carries its level, scope and provenance (the `status` field) in `spin_frame.json`.

### Level 1 · gateway ports and the storage surface

*Level 1. The gateway ports are declared code (the gluing), read from the archived mouths; the frame angles are declared code.*

| Sphere | Homes | Triples at cell distances (2,2,2) / (1,2,3) | Corners in pentagons / hexagons | v: spread / mixed | w: clustered / mixed |
|---|---:|---:|---:|---:|---:|
| 1 | 80 | 56 / 24 | 60 / 180 | 56 / 24 | 56 / 24 |
| 2 | 320 | 216 / 104 | 60 / 900 | 216 / 104 | 216 / 104 |
| 3 | 1,280 | 852 / 428 | 60 / 3,780 | 852 / 428 | 852 / 428 |
| 4 | 5,120 | 3,252 / 1,868 | 60 / 15,300 | 3,252 / 1,868 | 3,252 / 1,868 |

- Every home's three gateway ports lie at mutual cell distance 2, or one pair lies at each of the distances 1, 2 and 3. The storage graph has twelve pentagonal faces and otherwise hexagons at every level.
- In v a (2,2,2) triple has three angles of 116.57°, 3.43° below the hexagonal corner of 120°, and lies within 10.81° of the plane perpendicular to its sum. In w the same three ports are 63.43° apart and 52.62° from that plane, a narrow cone. A (1,2,3) triple contains an antipodal pair (180° in both frames) and is mixed in both.
- The pointed charts map the 6 (Level 1) or 8 (Levels 2–4) distinct gateway triples onto 4 chart triples and preserve every cell distance, so the chart changes no angle.
- **Level 1 verdict.** v is spread as the surface requires on every sphere (70%, 68%, 67% and 64% of homes, all of them (2,2,2) homes). w is clustered at the same homes.

**The declared gluing** (Level 1 sphere; declared code with the supplied builder centres). The builder's nearest-template rule reproduces all 240 archived mouths of Level 1. The template's Gram matrix equals that of v exactly and differs from that of w by up to 0.894. The orthogonal map from v to the template has determinant +1. A contact's direction lies on average 22.13° from its template port, at most 33.15°, inside the covering radius ρ = 37.38°. In the supplied embedding the tangent angles between a home's neighbours span 110.56–124.72° (mean 120.00°), the chord angles 108.00–121.45° (mean 116.99°). Each port is chosen by direction against the v frame in a proper orientation. The agreement of v with the storage surface at Level 1 is therefore written into the gluing.

### Level 2b · directions reconstructed from the journals

*Level 2b. Input: each home's own archived journal, compared in pairs as shared records. The reconstruction, the fits and the controls are supplied analysis.*

**Journals.** Versions are symmetric. At every reached pair the recorded ingress slot leads to a neighbour one version closer, and the load bits agree. There are 15, 69, 249 and 891 abstained contacts at Levels 1–4. The largest mutually reached component holds 80, 317, 1,278 and 5,113 homes. Of these, 80, 312, 1,272 and 5,092 have all three neighbours in it and enter the readings. R1 places the homes on a closed surface: its three leading eigenvalues are comparable at every level (Level 4: 2.70, 2.68 and 2.66 × 10⁶). The local spectrum of R2 is degenerate at 0, 4, 10 and 29 homes, where R2 is left out.

**Primary home rule, fixed before computing.**

| Sphere | Homes | v | w | both | neither | v fraction (95%) | w fraction (95%) | Verdict |
|---|---:|---:|---:|---:|---:|---|---|---|
| 1 | 80 | 45 | 5 | 21 | 9 | .563 (.453–.666) | .063 (.027–.138) | no single frame |
| 2 | 312 | 177 | 25 | 57 | 53 | .567 (.512–.621) | .080 (.055–.116) | no single frame |
| 3 | 1,272 | 778 | 90 | 195 | 209 | .612 (.585–.638) | .071 (.058–.086) | no single frame |
| 4 | 5,092 | 3,046 | 335 | 843 | 868 | .598 (.585–.612) | .066 (.059–.073) | no single frame |

The lower bound of the v fraction exceeds .5 at Levels 2–4. The upper bound of the w fraction exceeds .05 at every level. By the rule fixed beforehand, no sphere follows a single frame.

**Pair rule, fixed before computing.** At Level 4, 8,131 pairs decide v, 2,549 decide w and 2,740 neither. The 1,856 pairs at cell distance 3 have the same prediction in both frames. Levels 1–3 give v 125, 473 and 2,054, w 41, 180 and 657, neither 50, 179 and 680. The median uncertainty u of a pair is 12.0°, 10.2°, 9.6° and 10.2°; its 90th percentile is 28.3°, 36.1°, 35.6° and 35.2°.

**Where the w decisions come from (post hoc).**

| Sphere | (2,2,2) homes: v / w / both / neither | same, all three contacts enrolled | (1,2,3) homes: v / w / both / neither |
|---|---|---|---|
| 1 | 42 / 2 / 8 / 4 | 31 / 0 / 5 / 0 | 3 / 3 / 13 / 5 |
| 2 | 163 / 12 / 11 / 22 | 127 / 0 / 5 / 0 | 14 / 13 / 46 / 31 |
| 3 | 721 / 25 / 39 / 62 | 543 / 0 / 18 / 1 | 57 / 65 / 156 / 147 |
| 4 | 2,770 / 82 / 137 / 247 | 2,194 / 0 / 69 / 2 | 276 / 253 / 706 / 621 |

- At (2,2,2) homes whose three contacts are enrolled, no home decides w at any level, and 86%, 96%, 97% and 97% decide v. At Level 4 the median fit residual of these homes is 21.62° for v and 66.40° for w; over all (2,2,2) homes it is 23.62° and 63.61°.
- At (1,2,3) homes the frames predict the two non-antipodal pairs in reverse, and the decisions split evenly (Level 4 pairs: v 1,443, w 1,473). In a reconstruction where the three neighbours lie at nearly equal angles, such a home carries no frame information.
- At a home with an abstained contact the abstained neighbour is first heard by a longer route, so premise P1 fails for that contact and its chord is displaced. 1,477 of the 2,549 w pair decisions at Level 4 involve an abstained contact.
- With R2 as the main reconstruction, the (2,2,2) pairs at Level 4 decide v 6,009 times, w 25 times and neither 1,605 times, with 2,069 undefined (every pair with an abstained contact is undefined in R2, and so is every pair at the 29 homes where R2 is left out). The home verdict is again "no single frame" at every level.

**Handedness.** After the sphere's mirror choice, the reconstructed triple has the frame triple's handedness at .98, .74, .69 and .62 of the homes where both are defined. v and w give the same count at every level: for each gateway triple the w triple has the opposite handedness to the v triple, and the mirror choice per sphere absorbs this. Handedness does not separate the frames.

**Controls.**

| Reading | Level 1: v / w homes | Level 4: v / w homes |
|---|---|---|
| Real | 45 / 5 | 3,046 / 335 |
| K1a · one relabelling (could fail) | 17 / 22 | 1,119 / 1,442 |
| K1 · twenty further relabellings, v fraction min / median / max | .088 / .263 / .675 | .077 / .307 / .705 |
| K1b · relabelling per home (could fail) | 27 / 20 | 1,880 / 1,405 |
| K2 · slot shuffle (could fail) | 52 / 5 | 2,932 / 302 |
| K3 · rotation per home (cannot fail) | 45 / 5 | 3,046 / 335 |
| K4 · random directions (baseline) | 41 of 80 consistent | 1,670 of 5,092 consistent |
| K4 · twenty further draws, consistent fraction min / median / max | .325 / .431 / .563 | .325 / .338 / .428 |

- **K1.** The single relabelling K1a changes the decisions: the v fraction falls from .60 to .22 at Level 4. Over twenty further relabellings (seeds 101–120, none of them a cell automorphism) the v fraction runs .088–.675 at Level 1, .080–.615 at Level 2, .114–.673 at Level 3 and .077–.705 at Level 4, with medians .263, .295, .299 and .307. The relabelling of seed 114 keeps every real (2,2,2) triple at mutual cell distance 2 and reproduces the real reading: .675, .558, .673 and .705 against the real .563, .567, .612 and .598. Seed 107 keeps about half of them and gives .563, .615, .542 and .528. The eighteen relabellings that keep none give at most .450, .526, .503 and .522. At Level 4 the two mirror choices of seed 114 differ by at most seven consistent homes in every three-dimensional reconstruction and tie in one, so the reading of this relabelling there turns on that tie (w, third jittered copy): the stated rule gives .705, which the re-audit reproduces; the other mirror gives .617, the audit's first value. Both lie above every relabelling that keeps no (2,2,2) triple. The reading depends on the cell-distance pattern of the gateway triples, which the declared gluing fixes, not on the port identities. This supports "declared, not selected" (see [the 2b → 1 link](#what-this-establishes-and-what-remains)).
- **K2.** The home counts stay close to the real ones. The home rule cannot register handedness for v at a (2,2,2) home: the triple lies within 10.81° of a plane, so its mirror image is within about 21.6° of a rotation of itself, below ρ. The handedness reader does register the shuffle. Agreement falls from .98, .74, .69 and .62 to .56, .52, .51 and .52.
- **K3.** Every count is reproduced at every level. The readers use only angles and handedness.
- **K4.** Three random directions (seed 15) are consistent with a home's reconstructed triple at 51%, 35%, 41% and 33% of homes. Over twenty further draws (seeds 201–220) the consistent fraction runs 33–56% (median 43%) at Level 1, 32–46% (37%) at Level 2, 31–44% (35%) at Level 3 and 33–43% (34%) at Level 4. A tie between the two mirror choices of a reconstruction now goes to the smaller sum of residuals, which does not depend on the arbitrary orientation of the reconstruction. v is consistent (v or both) at 83%, 75%, 76% and 76% of homes, above every draw; w at 33%, 26%, 22% and 23%, at or below the lowest draw.

**Ingress bearings (post hoc).** Each journal records the slot through which every report first arrived. For each home and each origin at version 2 or more, the slot nearest to the origin's direction in R1 is compared with the recorded slot. Three readers name the nearest slot: the reconstructed chords to the three neighbours, and the fitted gateway vectors of v and of w. "Unique" counts only origins with exactly one enrolled neighbour one version closer, where the recorded slot is no tie.

| Sphere | Origins (unique) | chord reader | v gateways | w gateways | v and w name the same slot |
|---|---:|---|---|---|---|
| 1 | 6,110 (5,073) | 77.8% (84.4%) | 75.8% (81.9%) | 76.7% (83.4%) | 89.9% (92.2%) |
| 2 | 97,784 (77,124) | 77.5% (85.6%) | 75.0% (82.4%) | 75.9% (83.4%) | 88.9% (91.6%) |
| 3 | 1,621,008 (1,191,990) | 76.9% (87.7%) | 74.7% (84.8%) | 75.2% (85.4%) | 88.5% (91.8%) |
| 4 | 26,016,758 (18,134,119) | 76.8% (89.6%) | 74.5% (86.4%) | 74.8% (86.6%) | 88.5% (92.0%) |

Some homes keep a single enrolled contact, and two of them can share it: 120 and 152 (through 100) and 727 and 732 (through 726) at Level 3, and 727 and 732, 1586 and 1593 (through 1598) and 2083 and 2272 (through 2080) at Level 4. Each such pair has identical journal ranges to every other home and coincides in R1. Their mutual bearings, 4 directions at Level 3 and 6 at Level 4, are left out.

The frame-free chord reader matches best. The two frames name the same slot for 89–92% of origins. Where they differ, the record sides with w slightly more often at every level, by 0.92, 0.95, 0.45 and 0.28 points of all origins, a lead below one point at every level. The bearings follow the sector geometry of the three neighbours. They do not reproduce the v preference of the mutual angles, and they carry no frame information beyond the chords.

### Level 202 · observer 0 in the stationary flat placements

*Level 2b. Several observers: C (observer 0), its neighbours N₁, N₂, N₃, the three far receivers 1565594273, 1565594284 and 1565594275, and the home event X of the panel. The panel is a shared record (archived history); the placements are supplied fits, committed in RER at `ea644b2ff`.*

Observer 0 is home 1597151118. Its gateway ports are 10 (slot 0, N₁ = 1597151106), 3 (slot 1, N₂ = 1597151119) and 1 (slot 2, N₃ = 1597151113), at mutual cell distance 2. v predicts 116.57° between any two of its neighbours, w 63.43°.

| Placement | N₁CN₂ | N₁CN₃ | N₂CN₃ | Pair decisions | Rigid fit α_max, v / w |
|---|---:|---:|---:|---|---|
| `ranges_space` witness, z = .505 | 107.19° | 107.19° | 60.72° | v, v, w | 31.13° / 31.13° |
| `dimension_volume`, z = .510 (408.70 cubic light ticks) | 105.76° | 105.76° | 62.84° | v, v, w | 30.42° / 30.08° |
| `dimension_volume`, z = .550 (440.75 cubic light ticks) | 105.41° | 105.41° | 66.76° | v, v, w | 28.68° / 29.80° |

Both frames fit every placement within ρ, so the home rule reads "both". The two volume placements agree on every pair decision, and the decisions are split.

Attained ranges over the class searched, the equal-rate, simultaneous-home subclass of the method (see the scope of the class below). Every minimum and maximum is attained by a placement that passes the panel check. The search used 48 starts with X emitted at 3,000 and 49 with the epoch of X free: the three placements, 21 seeded draws that move the neighbours and the far receivers, 24 seeded draws that also move X and, where it is free, the epoch of X, and, with the epoch free, the audit's placement. The feasible ranges are at least as wide as the attained ones.

| Angle | attained range, X emitted at 3,000 | attained range, epoch of X free |
|---|---|---|
| N₁CN₂ | 67.63–121.31° | 66.69–131.18° |
| N₁CN₃ | 67.63–121.31° | 66.69–131.18° |
| N₂CN₃ | 60.00–89.11° | 60.00–96.40° |

v's 116.57° lies inside the attained ranges of N₁CN₂ and N₁CN₃ and above the attained maximum of N₂CN₃ in both columns. w's 63.43° lies inside the attained range of N₂CN₃ and below the attained minimum of the other two. **Level 202 verdict: no frame decided.** The placements split their pair decisions. With X emitted at 3,000 the attained ranges of N₁CN₂ and N₁CN₃ cross 90°. With the epoch of X free all three cross 90°: the audit's placement, with X emitted at 3,243.49, gives N₂CN₃ = 93.28° with N₁CN₂ = 89.99° and N₁CN₃ = 90.00°, and the search started from it reaches N₂CN₃ = 96.40° with X emitted at 3,414.06 and N₁CN₂ = 66.69° with X emitted at 3,243.43. No placement found has the equiangular triple of either frame. Every limit in the table is attained, not proven. A re-audit that scans the epoch of X attains more as the epoch nears its bound of 3,697, where X stays incomparable with B₁'s home and reaches B₁ by count 7,394: N₂CN₃ = 101.98° and N₁CN₂ = N₁CN₃ = 65.12°.

**Bearing of the extra home event.** The report of X (origin 1510014976) reached C through slot 0, from N₁. In every placement N₁ is the neighbour nearest the direction of X, and the fitted gateway nearest X is slot 0 in both frames. X lies in the plane z = 0, which contains C and N₁ and bisects N₂ and N₃. This bearing is frame-blind. The three far receivers lie near the x axis, and the three neighbours share the x component .530 in every placement, so the bearings of their reports tie at first order. The panel stores no per-report ingress for its other origins, and their homes are not placed in this class.

**Scope of the class.** The class searched here is the equal-rate, simultaneous-home subclass of the method: all seven receiver epochs are zero and all seven tick sizes equal one, as in the examples of [`slice202/ranges_space.md`](https://github.com/FloatingPragma/observer-patch-holography/blob/archive-2026-12-17/model/candidate_laws/reciprocal_seam_v4/openwave/slice202/ranges_space.md). That report's class is wider: it allows arbitrary clock origins and different positive constant tick sizes. On larger domains, further reports of the same journals reject these descriptions. Origin 1444937728 rejects the station placement of C, N₁ and B shared by all three placements ([`row_26/moving_volume.md`](https://github.com/FloatingPragma/observer-patch-holography/blob/archive-2026-12-17/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/moving_volume.md)). Origins 1444937728 and 1451623809 together exclude every stationary flat description with constant local clock rates and exact reflection of every causal relation and incomparability, in any number of spatial dimensions ([`slice202/ranges_limit.md`](https://github.com/FloatingPragma/observer-patch-holography/blob/archive-2026-12-17/model/candidate_laws/reciprocal_seam_v4/openwave/slice202/ranges_limit.md)). The angles above are readings of a fit to the selected panel. They supply no shared geometric prediction for the frame.

### Resolution

- **One gateway bearing** names one of twelve ports. Its covering radius ρ = 37.38° exceeds the half-separation of 26.57° between the two frames' predictions for a pair, so one bearing cannot split v from w. At a (2,2,2) home both fitted triples have three equal angles, so their projections lie 120° apart about the fitted axis. The sector a direction falls in is then nearly the same for both frames (see the bearing readings above).
- **Mutual angles from shared ranges** on the small spheres have a median pair uncertainty of 9.6–12.0°, below 26.57°, and a 90th percentile of 28.3–36.1°, above it.
- **Level 202.** The attained ranges are 53.7° wide for N₁CN₂ and N₁CN₃ and 29.1° for N₂CN₃ with the epoch of X fixed, and 64.5° and 36.4° with it free (66.1° and 42.0° with the re-audit's placements). The feasible ranges are at least that wide. None is narrower than 26.57°.

### Independent check

`check_spin_frame.py` passes with 552 assertions and no failure. It takes the frames from an eigendecomposition of the cell Laplacian, cell distances from adjacency powers, journal versions from breadth-first search on the enrolled graph, faces from shortest paths in a punctured ball, rotations by Horn's quaternion method, and R1 by dense LAPACK in place of Lanczos. It reproduces the declared angles, the covering radius by sampling, the builder template and its nearest-port gluing, the patterns, versions, ingress slots and face sizes, the per-home angles and fits of R1, the ingress bearings with their coincident origins, the Level 202 rows, the three placements and every stored extreme placement. Since the audit it also checks the SHA-256 of every recorded input and of the builder, the twenty K1 permutations and the fraction of (2,2,2) triples each keeps, the homes where R2 is left out (from a full dense local spectrum), the median residuals of the enrolled homes, the epoch and the flags of every attained Level 202 range, and that all three ranges cross 90° with the epoch of X free. Every first receipt follows the least-slot rule when two neighbours are equally close.

Its stress-majorization reconstruction (SMACOF from the graph's Laplacian embedding) is a further reconstruction of the same journals. It gives the same verdict, "no single frame", at every level, with v / w homes 40 / 3, 182 / 25, 788 / 93 and 3,098 / 328, and puts 78%, 75%, 79% and 80% of the (2,2,2) pairs on v's side of 90°.

## The 3+1 reading

**Small spheres.** The journals give one matched-count range for each pair of homes and no clock reading. R1 embeds the homes as a closed surface in three dimensions. The third axis is the direction in which that surface is embedded, and no home lies inside it. The records of the small spheres therefore support the 2+1 storage reading with its embedding, and the frame test at Levels 1–4 is made in that reading. A version count serves as a range here only under premise P1. Causal order supplies no elapsed time.

**Level 202.** The panel of seven receiver histories and one home event requires three spatial dimensions for an exact stationary flat description with equal unit rates, and leaves the volume open ([`row_26/dimension_volume.md`](https://github.com/FloatingPragma/observer-patch-holography/blob/archive-2026-12-17/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/dimension_volume.md), [`slice202/ranges_space.md`](https://github.com/FloatingPragma/observer-patch-holography/blob/archive-2026-12-17/model/candidate_laws/reciprocal_seam_v4/openwave/slice202/ranges_space.md), RER `ea644b2ff`). The test at observer 0 is made in that three-dimensional fit, and further reports of the same journals reject the fit's class. A 3+1 reconstruction of the full journals in which the frame test can be made is not yet established. It would need:

1. **A chart that holds every report of the panel.** Moving receivers, a curved reconstruction, or a revised map from journal dependence to causal propagation, with its domain stated.
2. **Lengths below one tick around C.** Prompt round trips timed on the initiator's own clock between C and each neighbour and between each pair of neighbours. Under prompt reflection and straight propagation at the limiting speed, the six lengths fix the three angles at C. With |C − Nᵢ| near one tick, v's 116.57° puts two neighbours about 1.7 ticks apart and w's 63.43° about 1.05. The six round trips between N₂ and N₃ proposed in `row_26/dimension_volume.md` (total error .19 tick) would resolve the angle N₂CN₃ to a few degrees once the two lengths from C are known. The journals contain no such echo, and forwarding at the next local commit gives the same count in every placement.
3. **A calibrated clock.** The round-trip counts are elapsed time on the initiator's own clock, its repair record, only under a stated calibration.

## What this establishes and what remains

**Established, with scope.**

1. *Level 1, declared code.* At Levels 1–4 every gateway triple is (2,2,2) or (1,2,3) in cell distance. v is spread and w clustered at every (2,2,2) home. At Level 1 the gluing picks each port by direction against a template equal to v up to a proper rotation, and it reproduces every archived mouth.
2. *Level 2b, shared records with a supplied reconstruction.* By the rule fixed before computing, no sphere follows a single frame. Post hoc, the mutual angles reconstructed from the journals follow v at the (2,2,2) homes whose contacts are enrolled: 86–97% of them decide v, and none decides w at any level. The (1,2,3) homes carry no frame information in this reconstruction, and homes with an abstained contact break premise P1 for that contact. The ingress bearings do not reproduce the v preference: they follow the sector geometry of the neighbours, and where the two frames name different slots the record sides slightly more often with w. The controls behave as stated, with one qualification for K1: a relabelling lowers the v fraction when it breaks every (2,2,2) triple in the cell-distance pattern of the gateway triples, and a relabelling that keeps the pattern reproduces it. The reading follows the pattern that the declared gluing fixes. K3 reproduces the reading, K2 shows that the home rule does not resolve handedness while the handedness reader does, and K4 sets the baseline.
3. *Level 2b, several observers with supplied fits.* At observer 0 of Level 202 no frame is decided. The three placements agree on split pair decisions. The attained ranges of two angles cross 90° with X emitted at 3,000, and of all three with the epoch of X free. On larger domains, further reports of the same journals reject the class of the fit.

**The 2b → 1 link.** On the small spheres the shared reconstruction returns the frame that the gluing declared. The reconstructed directions come from the journals alone. A frame enters only through the port that the gluing assigned to each contact, and the gluing chose those ports by direction against v. The mutual angles agree with the declared v gluing: no discriminating home with enrolled contacts decides w. They do not show that the records select v. The K1 distribution supports this: a relabelling that keeps every (2,2,2) triple at mutual cell distance 2 reproduces the v reading, and the eighteen relabellings that keep none give a lower v fraction at every level. The reading follows the cell-distance pattern of the gateway triples, which the declared gluing fixes, not the port identities. Two comparisons would separate a declared alignment from a selected one: a record of the law that differs between the v-glued spheres and a comparison glued with the w template on the same storage graph, or an independent requirement that forces the template. With the w template the nearest-direction rule would assign mutually adjacent ports, 116.57° apart in w and 63.43° in v. If the law's records are indifferent to the template, the same readers would then return w at every home whose contacts stay enrolled.

**For spin at 2a.** If the identification of v with the observers' directions is carried to 2a, the subduction table of [`../current_response/NOTE.md`](../current_response/NOTE.md) gives colour j = 1 and a lowest weak j = 7/2. This note does not make that step. It needs the rotation test of a separate structural study: the observers' rotation of a candidate must act as a closed word of the cell, read against an unchanged arm, with the rotation fixed by measured directions. One gateway bearing resolves 37.38°, coarser than the 26.57° needed. The rotation must therefore be fixed by mutual angles from ranges, as here, or by lengths below one tick.

**Open, with the alternatives still compatible with the records.**

- Homes with an abstained contact: a range that does not run through the abstained seam, or a bearing instrument at that home. Both frames remain compatible there.
- (1,2,3) homes: a reader that resolves which non-antipodal neighbour lies nearer each member of the antipodal pair. In the symmetric surface reconstruction both frames remain compatible.
- Level 202: a chart for every report and lengths below one tick around C. In the selected panel the pair rule can go either way for N₁CN₂ and N₁CN₃, and with the epoch of X free also for N₂CN₃.
- Whether the records select the template: the comparison gluing or a forcing requirement.

No score change is proposed.

## Changes after seeing results

1. **Post hoc readings**, added after the first full run, change no verdict fixed beforehand. They are breakdowns by triple pattern and by enrolment of all three contacts, R2 as the main reconstruction, and ingress bearings at the small spheres (added after the Level 202 input asked for bearings from arrival gateways). Each carries the prefix `post_hoc` in the JSON, except the breakdown by triple pattern, stored as `by_pattern`.
2. **Feasible ranges at Level 202.** The search used 24 starts (the three placements and 21 seeded ones) in place of the twelve announced, to widen it. Every constraint carries a margin of 10⁻⁵ tick so that the stored, rounded extreme placements stay strictly feasible. The extreme placements are stored for the check.
3. **Level 202 verdict text.** The verdict now names the pair decisions and the ranges that cross 90°. The rule is unchanged.
4. **Status of the volume placements.** They were uncommitted when the method was written. They landed in RER at `ea644b2ff` with the bytes that were read (SHA-256 `ea1ba82cbb37444683c33f31ee4f9749fbf5a2a3a0f2b3712c36635d124c087c`). The JSON records the git status of each Level 202 input.
5. **Class scope.** Recorded after reading `row_26/moving_volume.md` and `slice202/ranges_limit.md` at the same commit.
6. **Two fixes found in trial runs.** The Lanczos start vector of R1 was first a vector of ones, which lies in the null space of the double-centred matrix; it is now a seeded random vector. The covering radius was first computed from cell-adjacent triples, which is wrong for w. It is now the largest angle from any direction to its nearest port, the same in both frames.
7. **K2.** The method expected the consistent fraction to fall if handedness carries information. The home rule turned out not to resolve the handedness of a v triple at a (2,2,2) home, so the handedness reader is used to read K2. The rule itself is unchanged.
8. **Coincident homes.** The first check run met two homes of Level 4 that coincide in R1 (1586 and 1593). Both routes now leave out an origin within 10⁻⁶ of the home and count it: 4 directions at Level 3 and 6 at Level 4.

## Changes after the audit (14 December 2026)

An independent audit confirmed both verdicts fixed beforehand, "no single frame" at Levels 1–4 and "no frame decided" at observer 0 of Level 202, with corrections and no blocker. Each finding and the change made:

- **M1 · RER commit.** The note named `ea644b2ff` as the commit of the readings, while the audited JSON recorded `017614dde95c0c8a553e5830bf4aefc61bb18a93`. The rerun records `3447496164b460828bc8bcaf340e8d4bfe68fcf0`, and the header and the last section now name the commit that the JSON records. The JSON lists every input read or imported from RER with its SHA-256 under its repository-relative name, and `rer_inputs_identical_at` records that all of them are identical at `ea644b2ff`, at `017614dde` and at the recorded commit.
- **M2 · K1 as a distribution.** Twenty further global relabellings (seeds 101–120) are reported in `K1_distribution`, each with the fraction of the real (2,2,2) triples that it keeps at mutual cell distance 2. The relabelling that keeps all of them (seed 114) reproduces the real reading; the eighteen that keep none give at most .450, .526, .503 and .522. At Level 4 seed 114 gives .705 under the stated tie rule, which the re-audit reproduces; the audit's first value, .617, broke the one tie by the first mirror. The K1 conclusion now reads: the reading depends on the cell-distance pattern of the gateway triples, which the declared gluing fixes. The established items and the 2b → 1 link say that this supports "declared, not selected".
- **M3 · Level 202 ranges.** 24 further seeded starts per case (seed 17) move X and, where it is free, the epoch of X, and the audit's placement (N₂CN₃ = 93.28°) is a start and a candidate of the free case. A start that passes the panel check now counts as attained. With the epoch of X free, N₂CN₃ reaches 96.40° (was 89.75°) and N₁CN₂ and N₁CN₃ reach 66.69° (was 67.63°), so all three attained ranges cross 90°. The extremes with X emitted at 3,000 are unchanged. The JSON fields are now `attained_min_deg`, `attained_max_deg`, `placement_at_attained_min` and `placement_at_attained_max` (with the start and whether the start or the optimized point attained it), `v_prediction_inside_attained_range`, `w_prediction_inside_attained_range` and `attained_range_crosses_90_deg`, and the verdict string names the crossing ranges of each case. The verdict is unchanged.
- **m1 · Method precedence.** The method section states that its precedence is asserted, not recorded.
- **m2 · Status of the volume placements.** The table of records and the Level 202 method give the commit `ea644b2ff` and the SHA-256 of `dimension_volume.json`.
- **m3 · P1.** Labelled a supplied premise in the note and in the `level_2b.premises` field, beside P2–P4 (supplied analysis) and the independence of homes (supplied premise).
- **m4 · Who reconstructs.** The title, the 2b question and the method question say "directions reconstructed, as supplied analysis, from the observers' journals".
- **m5 · Scope and provenance.** Separate columns in the note and separate fields in the JSON (`scope`, `status`), with scope one observer, several observers compared, shared record or no observer record. The Level 202 tags list all eight participants.
- **m6 · Median residuals.** 23.62° and 63.61° belong to all (2,2,2) homes at Level 4; the enrolled ones give 21.62° and 66.40°, now stored as `alpha_max_median_deg`.
- **m7 · K4.** A tie between the two mirror choices goes to the smaller sum of residuals, and twenty further draws (seeds 201–220) are reported in `K4_distribution`. The seed-15 counts are unchanged (41, 110, 520 and 1,670 homes). The tie rule changes two controls at Level 2 whose mirror counts tied for one jittered copy: K1b (v / w homes 76 / 97 → 92 / 74) and K2 (176 / 26 → 188 / 25). No mirror choice of the real readings changes.
- **m8 · R2 at degenerate local spectra.** R2 is left out at the 0, 4, 10 and 29 homes where the second and third local eigenvalues coincide (`R2_degenerate_homes`). Home counts and verdicts are unchanged. Moved: the pair decisions at Level 2 (w 179 → 180, neither 180 → 179), Level 3 (w 656 → 657, neither 681 → 680) and Level 4 (v 8,129 → 8,131, neither 2,742 → 2,740); the median of u at Level 2 (10.30° → 10.24°) and its 90th percentile at Levels 2–4 (36.41° → 36.06°, 35.75° → 35.63°, 35.19° → 35.17°); one home each in K1a at Levels 3 and 4 and in K1b at Level 4 (v 1,881 → 1,880); the post hoc R2-as-main counts (Level 4 (2,2,2) pairs v 6,019 → 6,009, neither 1,606 → 1,605, undefined 2,058 → 2,069); and, in the check, the SMACOF count of v homes at Level 4 (3,097 → 3,098).
- **m9 · Independence of homes.** The sphere verdict states that the Wilson intervals treat homes as independent, a supplied premise that makes them too narrow; the verdicts rest on the upper bound of the w fraction, which wider intervals would only raise.
- **m10 · Scope of the class.** The class searched is named as the equal-rate, simultaneous-home subclass of the class of `slice202/ranges_space.md`, and the scope of `slice202/ranges_limit.md` keeps its qualifiers, constant local clock rates and exact reflection of every causal relation and incomparability.
- **m11 · Bearing lead.** The lead of the w gateways over the v gateways is 0.92, 0.95, 0.45 and 0.28 points, below one point at every level.
- **m12 · Library versions.** Recorded in `environment`: Python 3.13.7, NumPy 2.3.5, SciPy 1.16.3 and SymPy 1.14.0.
- **Re-audit.** A second independent reading confirmed both verdicts and every correction above. It reproduced the moved pair decisions, uncertainties and controls to within one home, 79 of the 80 K1 draws, the fixed-epoch extremes and seed 114 under the stated tie rule, and attained wider Level 202 ranges with the epoch of X free, which the Level 202 results and the resolution now state. No verdict changes.
- **Publication.** The folder holds no absolute local path, private workspace name or agent name. Both scripts read the research checkout from RER, or from `reverse-engineering-reality` beside the Collider root; the spheres and the slice are arguments; the builder is an argument or BUILDER, with no default path, and is recorded as the sphere builder of the simulator source with its SHA-256.

## Files and commands

- `spin_frame.py`: the experiment. It writes `spin_frame.json`.
- `check_spin_frame.py`: the independent check. It prints its summary and exits non-zero on any disagreement.
- `spin_frame.json`: every reading with its level, scope and provenance, the premises, the input hashes under repository-relative names, the library versions and the RER commit.

Work in the Collider root. RER names the research checkout; without it, both scripts use `reverse-engineering-reality` beside the Collider root. SPHERES and SLICE name the `observations/spheres` and `observations/level202-r13952` folders of campaign `20261213-v4-r13952-01`. BUILDER, optional, names the sphere builder of the simulator source (`fedgeom.py`, not in this repository; SHA-256 `c980cd4092fe7a49951828b1f61a447c82216bbea58a8486e87fc1570e8d73b7`). When it is given, the experiment checks that its `PORT_VECTORS` equal the template in `spin_frame.py` and records its SHA-256, and the check repeats the template and gluing readings from it.

```sh
RER=/path/to/reverse-engineering-reality BUILDER=/path/to/fedgeom.py OPENBLAS_NUM_THREADS=1 python3 -B \
  science/reciprocal_seam_v4/families/spin_frame/spin_frame.py --spheres "$SPHERES" --slice "$SLICE" \
  --out science/reciprocal_seam_v4/families/spin_frame/spin_frame.json
RER=/path/to/reverse-engineering-reality BUILDER=/path/to/fedgeom.py OPENBLAS_NUM_THREADS=1 python3 -B \
  science/reciprocal_seam_v4/families/spin_frame/check_spin_frame.py --spheres "$SPHERES" --slice "$SLICE" \
  --result science/reciprocal_seam_v4/families/spin_frame/spin_frame.json
```

On a shared machine under heavy load the experiment took 22 minutes, most of it the feasible-range search at Level 202 and the relabellings at Level 4, and the check took 4 minutes. The JSON records the RER commit `3447496164b460828bc8bcaf340e8d4bfe68fcf0` at which it was computed. Every research-checkout input, read or imported, is listed with its SHA-256 under its repository-relative name, and `rer_inputs_identical_at` records that all of them are identical at `ea644b2ff66d9025a921f59eb0f5c68baa93862e`, at `017614dde95c0c8a553e5830bf4aefc61bb18a93` (the commit recorded by the audited result) and at the recorded commit. The JSON also records both manifest hashes, the SHA-256 of each sphere archive, the slice material hashes from the verified manifest, the SHA-256 of the slice rows read, and the library versions: Python 3.13.7, NumPy 2.3.5, SciPy 1.16.3 and SymPy 1.14.0. Two runs give byte-identical JSON.
