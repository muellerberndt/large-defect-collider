# Does a released regional group arrive at a receiver as one charge?

**What this tests.** Most readings here are level 1, the substrate. They cover the released motion of archived singles on fresh copies: occupancy of a receiver branch, cones, link prices and two-member spectra. One reading is also level 2a, an effective field reading: the closed-cut charge as the homes on the cut would read and compare it. A correlation among several homes' readings is still 2a. Here it is predicted, not recorded. Nothing here is level 2b. Cone slopes stay in homes per matched count.

**Observers and scope.**
- **Selection.** It reads archived history: each home's own row (one observer each) and the bridge records on which both end homes agree.
- **Releases.** Every release is a prepared follow-up on a fresh copy, predicted and not recorded.
- **Motion readings.** Occupancy of R, the cones and the dynamic link prices would need the records of every home on the tree or path (several observers).
- **Closed cut.** The closed-cut charge is a comparison among the R homes and the attaching member (several observers, level 2a).
- **First contact.** The first-contact control is the record of the one home that a lone member enters (one observer).
- **Declared code.** Spectra and static link prices follow from declared code on a supplied ring or path.
- **Shared record.** No release reading is a shared record.
- **Gauss.** Gauss is a substrate invariant. It ties the cut value to the charge in R, but on its own it does not identify an observed particle.

14 December 2026 · Law `reciprocal_seam_v4` · Cut `level202-r13952` · Campaign `20261213-v4-r13952-01` · Release `20261203-electric-seams-v1` · Seed 2026120202 · Shot 0 · Manifest SHA-256 `da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`

**Result in one line.**
- **Deficit.** In counts 2 to 8 the group's whole charge reaches the cut less often than the independent-member product gives.
- **Its cause.** The same release with the electric price omitted shows the same deficit. It comes from exclusion under one contact per count, which the product ignores.
- **What the reader can detect.** The reader returns a pass for a supplied rigid carrier, but not for a supplied attraction that slows the group.
- **What is excluded.** On this reader, a whole carrier that moves at about a single member's pace is excluded.
- **Points.** No Receiver or Controlled point is proposed.

## Part 1 · Method, fixed before any release was computed

### Question

Take an archived regional group of singles from [Regions](../../REGIONS.md) and release it on a fresh copy under the registered v4 exchange. The homes of a closed cut around initially vacant homes read the charge that crosses it. Do they record the group's whole charge arriving together more often than independent members would give?

### Leads and archived selection

Enumerate the paths of [regions.py](../../regions.py) in its own order: window 0 (rows 0–65,535) first, then window 1 (rows 295,974,993–296,040,528). The reader checks the window input hashes against `markers.json` and the path digests against `regions.json`. So the enumeration is the published one.

| Lead | Group | Charges in thirds | Group charge |
|---|---|---|---:|
| Up type | B, C on an A–B–C path, A either −3 or 0 | +1, +1 | +2 |
| Down type | A, B, C | −3, +1, +1 | −1 |
| Anti-up | A, B on an A–B–C path | −3, +1 | −2 |
| Positive lepton | B, C, D on an A–B–C–D path | +1, +1, +1 | +3 |

A member set is checked once, at its first path.

**Release eligibility.** I fixed this rule after counting the vacant homes around the candidates and before computing any release.

1. The cluster is every core home with initial and settled load zero that a member reaches through enrolled quiet bridges, passing only through such vacant homes.
2. The tree is the members' bridges among themselves, plus every enrolled quiet bridge from a member or cluster home to a cluster home. It must be connected and contain no cycle. Every tree home must have three reporting core neighbours inside the window. A member whose enrolled vacant neighbour lies outside the window therefore has an incomplete neighbourhood. The first version of the code called two such cases "no enrolled vacant neighbour" (see Changes after the audit, m5).
3. Some vacant branch, a connected part of the cluster after the members are removed, must hold at least as many homes as the group has members. R is the largest such branch, and ties go to the branch with the smallest dense row. A smaller R could never read the whole charge.
4. Everything else is a spectator held fixed: other singles, doubles, the strict partner H, and abstained or unenrolled gateways.

The primary preparation of a lead is its first eligible group. The shifted placements are the next two eligible groups in window 0 and the first eligible group in window 1. The first witnesses printed in `regions.json` are reported with the reason they fail.

### Preparation on fresh copies

| Premise | Status |
|---|---|
| Homes, bridges, enrolment, loads and settled charges | Recorded in the archive |
| Contact priority from the shared rank, lower first. Layers follow the registered rule, one layer per matched count | Recorded rank. The layer rule and its repetition after release are declared by the law (SPEC, c3, c6) |
| Colour label of each +1 member | Derived from the shot-0 sampler draw that fixed the stored charge (label 1 + byte mod 5). The record stores only the charge |
| Lower or upper label of a weak member | Fixed by its stored charge |
| Absolute field: the archived primary values taken as absolute, so every quiet bridge starts at 0. The exterior is then fixed by Gauss | Supplied. The archive records changes, not an absolute field |
| Isolation, fresh copies, alignment of matched counts, no readout in flight | Supplied |

Colour alternatives are reported beside the shot labels, because the charge record cannot tell them apart. They are every assignment of the three colours to the +1 members, grouped by which members share a colour, plus the uniform mixture over all assignments. The mixture is what the charge record alone supports, because each single is half of a maximally entangled five-level pair with a held reference.

### Readers

**(a) Joint arrival.** R is the receiver branch. The closed cut around R reads two things: the outward flux on the bridge joining R to the group, and the fixed exterior fluxes of the R homes. By Gauss this equals the charge in R. Only members carry charge in the tree, so the cut reads the group charge exactly when every member is in R. Call this probability P_J(n) at matched count n = 0 to 12.

- **Independent-member product** P_I(n). Release each member alone on the same tree, with the other members replaced by vacancies at their homes. Keep the ranks and the zero internal field, and recompute the exterior by Gauss for that launch. Multiply the probabilities that each member is in R.
- **Separated control** P_S(n). The archived tree has no room to put the members far apart, so P_S is computed on the supplied path below.
- **Excess** Δ(n) = P_J(n) − P_I(n).

**(b) Pair-correlation cone** (Fukuhara et al. 2013). On the tree, use the depth coordinate x across R's bridge:
- inside R, x = 1, 2, … by tree distance from R's attaching home;
- on the group side, x = 0, −1, … by tree distance from the attaching member.

Record two full distributions, for the joint release and for the independent product:
- the centre displacement ΔX̄(n), with X̄ the mean member depth;
- the span r(n), the largest tree distance between two members.

Summarize the span by its RMS change ρ(n) = √E[(r(n) − r(0))²].

**Supplied path.** Geometry, enrolment, priority and field are all supplied. Place the same labels in chain order on a straight path of 2·14 + k + 1 homes: 31 for the pairs and 32 for the triples. The member attached to R in the archive sits nearest R, and R is every home beyond that end. Vacancies fill the rest. Every link is enrolled. Brickwork priority puts even links first, then odd links. Every internal link starts at 0. Fourteen homes of margin exceed the twelve-count cone, so the ends are never reached. On this path:

- P_J, P_I and Δ are read as in (a).
- **Separated control.** Launch the members far apart at even offsets. Their cones and field strings cannot overlap within twelve counts, so the joint release factorizes exactly into single-member releases. P_S therefore equals P_I by construction. The path is invariant under even shifts and the strings never overlap. The check confirms this for the pair leads by a joint far-apart release at counts 0 to 8.
- **Spans.** Read ρ_J and ρ_S. For far-apart members the span change is the difference of the outer members' displacements.
- **Cone fits** (literature note 1). Fit the RMS of ΔX̄ and of the relative change separately against counts 4 to 12, for the joint release and for independent members. A free pair spreads its relative coordinate faster than its centre. A bound pair keeps weight at the closest spacing while its centre spreads with a slower cone.

### Additional readings from the literature notes

- **Spectral check** (note 2, Winkler et al. 2006). On a supplied ring with brickwork priority and the exchange term only (electric price omitted), compute the one-period eigenphases of two members for each total quasimomentum K. Compare them with the edges of the two-member continuum, built from single-member bands. Do this for identical and for distinct labels. This checks the exchange part alone. The electric string breaks translation symmetry and is read separately. Corrected after the audit (M4); see Part 2.
- **Electric string** (note 3, Kormos et al. 2017; Martinez et al. 2016). On the supplied path, give the static price Σ E²/108 for a common translation of the group by d and for a symmetric separation by s, with d, s = 0 to 6. On the dynamic releases, give the mean price of the joint release and the sum of single-member prices, together with the parked blank.
- **General control** (note 4). The release acts on the whole preparation, links included. The untreated copy is the parked release.

Which notes changed the design:
- **Note 1** split the cone reader into separate fits for the centre and the relative coordinate. The pair-correlation reader itself was already in the design.
- **Notes 2 and 3** added the spectral check and the link-price reading.
- **Note 4** changed nothing. The parked copy and a control that could fail were already in the design.

None of the notes changed a criterion.

### Controls

- **Blank.** Parked exchange, with no active contact. P_J = P_I = 0 at every count, and the launch word keeps probability 1.
- **Positive control of the engine.** Supply a uniform field F = +18 or −18 in thirds on every tree link, oriented toward R, with the exterior refixed by Gauss.
  - On each member's first isolated contact with a vacancy, the move probability must equal (g sin w/w)², with d = ((F + δE)² − F²)/216 and w² = g² + d². Here δE is the change of the link value when the member moves.
  - The two signs must differ for a charged member.
  - P_J and P_I are also reported at both signs.
- **Shifted placements.** The three further eligible archived groups per lead. On the path, the group shifted by one home.
- **Independent calculation** in a separate script, by different constructions. Its coverage is listed in Part 2.

### Criteria and scoring rule

Window: matched counts 2 to 8 inclusive, averaged over the seven counts. Numerical tolerance 1e-9.

- **C1, joint arrival.** The mean of Δ over the window is at least 0.05 on the primary archived preparation. It must hold with the shot labels and with the uniform colour mixture.
- **C2, localized on the tree.** The mean of ρ_J over the window is at most 0.9 times the mean of ρ_I.
- **C3, localized against the separated control.** On the supplied path, the mean of ρ_J over the window is at most 0.9 times the mean of ρ_S.
- **C4, controls work.** Three conditions:
  - the blank is exactly zero;
  - the engine's positive control matches the closed form within 1e-12, and the two signs differ for every charged member;
  - the independent calculations agree within 1e-10.

**Proposals.**
- **Receiver** for a lead needs C1, C2, C3 and C4.
- **Controlled response** needs two things:
  - the release-minus-parked joint arrival exceeds the release-minus-parked independent product by at least 0.05 in the window mean;
  - C4 holds.

  The parked values are zero, so this number equals the C1 statistic.
- Both come from one design, the release with this reader. Under the collapse rule it earns at most one point per candidate.
- If C1 fails, record the exclusion of a whole-carrier reading on this reader, with independent contributions tied.
- Shifted placements and colour classes are reported. They do not rescue a failed primary.

## Part 2 · Results

No criterion changed after the results. Labels were added later:
- the level labels at the coordinator's request;
- the scope and status labels after the audit.

Readings marked "added after the audit" answer the audit's findings. None of them enters a criterion. All values are calculated Born probabilities on fresh copies; the archive holds no release. Rows are dense archive rows, and offsets are native.

### Selection (level 1, several observers, archived history)

The witnesses printed in `regions.json` all fail the release rule, because none has an enrolled vacant neighbour:

- B–C at rows 23 and 21 (offsets 1358954519 and 1358954517);
- A–B–C at rows 40, 43 and 41;
- A–B at rows 40 and 43;
- B–C–D at rows 23, 21 and 29.

The first anti-up candidate in enumeration order, rows 24 and 48, fails in the same way. The first eligible group is candidate 37 for up, 84 for down, 20 for anti-up and 80 for positive.

| Lead | Window | Checked | No vacant neighbour | R too small | Incomplete | Cycle | Eligible |
|---|---|---:|---:|---:|---:|---:|---:|
| Up | 0 / 1 | 3,087 / 1,524 | 2,233 / 1,110 | 654 / 309 | 15 / 10 | 0 / 1 | 185 / 94 |
| Down | 0 / 1 | 1,602 / 794 | 1,069 / 526 | 498 / 244 | 14 / 5 | 1 / 3 | 20 / 16 |
| Anti-up | 0 / 1 | 1,852 / 891 | 1,491 / 694 | 278 / 149 | 7 / 3 | 0 / 1 | 76 / 44 |
| Positive | 0 / 1 | 2,368 / 1,163 | 1,571 / 778 | 743 / 346 | 11 / 16 | 1 / 1 | 42 / 22 |

Two up candidates in window 1 (3146 and 3623) have an enrolled quiet bridge to a vacant home outside the window. They count as incomplete neighbourhoods (audit m5). Eligibility is unchanged.

| Lead | Members, row (offset, shot label) | R, the receiver branch | Tree and order |
|---|---|---|---|
| Up | 546 (1358955042, colour 2), 558 (1358955054, colour 1) | 737, 748 (1358955233, 1358955244) | Path 748–737–546–558, ranks 40, 17, 15. One contact per count |
| Anti-up | 547 (1358955043, lower), 546 (1358955042, colour 2) | 737, 748 | Path 748–737–546–547, ranks 40, 17, 16. One contact per count |
| Down | 3712 (1358958208, lower), 2368 (1358956864, colour 2), 2371 (1358956867, colour 2) | 2369, 2882, 2883 (1358956865, 1358957378, 1358957379) | Chain 3712–2368–2371, then 2371–2369–2882–2883 and a side vacancy 2370. Three layers per period |
| Positive | 1979 (1358956475, colour 1), 1976 (1358956472, colour 3), 1956 (1358956452, colour 1) | 1959, 1958, 1964, 1953, 1967 (1358956455, …54, …60, …49, …63) | Chain 1979–1976–1956, then 1956–1959–1958–1964 and 1953, 1967. Three layers per period |

The up and anti-up primaries come from the same archived path H–547–546–558 and share R. The down primary's two colour members share colour 2 by the shot draw.

### Joint arrival (level 1, and level 2a at the cut; several observers; prepared follow-up)

At the cut the readers are the R homes:
- The attaching home of R (737 for up and anti-up, 2369 for down, 1959 for positive) reads the bridge.
- Every R home reads its own exterior links.
- The attaching member (546, 2371, 1956) holds the reciprocal bridge value.

Gauss makes the cut value equal the charge in R on every word, and the check reads it from fluxes. This is the stated link between the two levels. The combined reading of several homes is still 2a. No such record exists yet: these are predictions for what those homes would read.

| Lead | Mean P_J, counts 2–8 | Mean P_I | Mean Δ, shot labels | Mean Δ, colour mixture | C1 |
|---|---:|---:|---:|---:|---|
| Up, +2 | .091793 | .183412 | **−.091619** | −.093660 | fail |
| Down, −1 | .000279 | .011704 | **−.011425** | −.011425 | fail |
| Anti-up, −2 | .084034 | .162378 | **−.078344** | −.078344 | fail |
| Positive, +3 | .000279 | .020952 | **−.020673** | −.020673 | fail |

For the up pair, counts 2 to 8 give:
- P_J: 0, 0, 0, .0625, .0625, .0625, .4551;
- P_I: .0625, .0625, .0625, .1817, .1817, .1817, .5513.

With one contact per count, the second member can follow only after the first has vacated. The independent product lets each member pass through the other's home.

**Colour classes.**
- **Up.** Identical colours give −.0977 and distinct colours −.0916.
- **Down and positive.** Every class gives the same window mean. Inside the window only count 8 is nonzero, and that first arrival is the same for every class. The classes differ at counts 11 and 12, by up to .0059 for down and .0122 for positive.

**The electric price is not the cause: the price-off background (added after the audit, M1).** Release the same groups with the electric price omitted. This keeps the exchange, the exclusion of two members from one home, and the schedule. With the price omitted, members interact only where two of them meet on one link. The bound part of the exchange, reported under the spectral check, belongs to this background. The price-off release is supplied and serves only as a background.

| Lead | Δ, law | Δ, price omitted | Electric part, Δ − Δ_off | P_J − P_J,off, shot labels | P_J − P_J,off, colour mixture |
|---|---:|---:|---:|---:|---:|
| Up | −.0916 | −.0960 | +.0044 | +.00028 | +.00047 |
| Down | −.0114 | −.0142 | +.0027 | −.0000003 | −.0000003 |
| Anti-up | −.0783 | −.0960 | +.0176 | −.0075 | −.0075 |
| Positive | −.0207 | −.0211 | +.0004 | −.0000001 | −.0000001 |

- **Exclusion alone gives the full deficit.** The product P_I lets each member pass through the other's home; the joint release cannot.
- **Electric coupling.** The law's electric coupling moves Δ up on every lead, by at most .018.
- **C1 against this background.** P_J,off is an exclusion-aware background. Against it the C1 statistic is at most +.0005 on every lead, so C1 would fail against it too.

**Every count and every placement (added after the audit, M2).** Δ(n) at counts 0 to 12. Placement 1 is the primary.

| Lead | Placement (candidate) | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Up | 1 (37) | 0 | 0 | −.062 | −.062 | −.062 | −.119 | −.119 | −.119 | −.096 | −.096 | −.096 | −.107 | −.107 |
| Up | 2 (64) | 0 | 0 | 0 | 0 | −.077 | −.077 | −.077 | −.038 | −.038 | −.038 | +.077 | +.077 | +.077 |
| Up | 3 (100) | 0 | 0 | −.062 | −.062 | −.121 | −.121 | −.100 | −.100 | −.099 | −.099 | +.127 | +.127 | +.133 |
| Up | 4 (3097) | 0 | 0 | 0 | 0 | 0 | −.031 | −.031 | −.031 | −.052 | −.052 | −.052 | −.037 | −.037 |
| Down | 1 (84) | 0 | 0 | 0 | 0 | 0 | −.010 | −.010 | −.010 | −.049 | −.049 | −.049 | −.052 | −.052 |
| Down | 2 (146) | 0 | 0 | 0 | 0 | 0 | −.012 | −.012 | −.012 | −.068 | −.068 | −.068 | −.123 | −.123 |
| Down | 3 (147) | 0 | 0 | 0 | 0 | 0 | −.012 | −.012 | −.012 | −.068 | −.068 | −.068 | −.131 | −.131 |
| Down | 4 (1612) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | −.014 | −.014 | −.014 | −.014 | −.033 | −.033 |
| Anti-up | 1 (20) | 0 | 0 | −.062 | −.062 | −.062 | −.093 | −.093 | −.093 | −.082 | −.082 | −.082 | −.207 | −.207 |
| Anti-up | 2 (49) | 0 | 0 | 0 | −.031 | −.031 | −.031 | −.031 | −.029 | −.029 | −.029 | −.029 | −.025 | −.025 |
| Anti-up | 3 (65) | 0 | 0 | −.062 | −.062 | −.062 | −.096 | −.096 | −.096 | −.065 | −.065 | −.065 | −.093 | −.093 |
| Anti-up | 4 (1860) | 0 | 0 | 0 | −.062 | −.062 | −.062 | −.093 | −.093 | −.093 | −.065 | −.065 | −.065 | −.044 |
| Positive | 1 (80) | 0 | 0 | 0 | 0 | 0 | −.016 | −.016 | −.016 | −.096 | −.096 | −.096 | −.182 | −.182 |
| Positive | 2 (153) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | −.012 | −.012 | −.012 | −.012 | −.085 | −.085 |
| Positive | 3 (154) | 0 | 0 | 0 | 0 | 0 | 0 | 0 | −.012 | −.012 | −.012 | −.012 | −.085 | −.085 |
| Positive | 4 (2459) | 0 | 0 | 0 | 0 | 0 | 0 | −.002 | −.002 | −.002 | −.002 | −.009 | −.009 | −.009 |

- **Window means.** The window mean of Δ is negative at all sixteen placements:

  | Lead | Placement 2 | Placement 3 | Placement 4 (window 1) |
  |---|---:|---:|---:|
  | Up | −.0439 | −.0952 | −.0209 |
  | Down | −.0147 | −.0147 | −.0040 |
  | Anti-up | −.0261 | −.0771 | −.0666 |
  | Positive | −.0033 | −.0033 | −.0010 |

- **Late counts can turn positive.** Up placement 2 reaches +.077 at counts 10 to 12. Up placement 3 reaches +.127 to +.133.
- **The price-off release gives the late excess too.** With the price omitted these late values are +.090 and +.150. On placement 2, P_I falls from .393 to .218 after count 9, because member 2 released alone leaves R: its probability in R drops from .676 to .368. In the joint release P_J falls only from .356 to .296.
- **Extended sample (added after the audit).** Beyond each primary, take the next eleven eligible groups in window 0 and the first six in window 1. That is 17 groups per lead, including placements 2 to 4, and 68 in all.
  - The window mean of Δ is at most 0 on all 68. It is exactly 0 on positive candidate 615, where P_J and P_I are both zero inside the window.
  - Late Δ of at least +.05 appears on seven up groups (candidates 64, 100, 129, 165, 167, 3101 and 3203, up to +.195) and five anti-up groups (85, 172, 206, 1917 and 1947, up to +.237).
  - With the price omitted, these late values lie between +.080 and +.207.
  - The law's late maxima are .003 to .017 below the price-off values for the up groups, and .03 to .08 above them for the anti-up groups. So the electric coupling adds part of the anti-up late excess.
  - No down or positive group reaches +.05 late.
- **Supplied path.** The anti-up Δ turns positive at count 10 (+.0094) and reaches +.0235 at count 12. One home over, it reaches +.0131 for anti-up and +.0013 for down.
- **Scope of the earlier claim.** The scoring window was fixed beforehand, so C1 is unaffected. The earlier claim that Δ is negative at the twelve further placements holds for the window mean only.

**Supplied path, window means.** The mean Δ is −.0694 for up, −.0424 for down, −.0636 for anti-up and −.0439 for positive. With the group shifted by one home it is −.0342, −.0116, −.0283 and −.0117. The separated control equals the independent product at every count, by construction.

### Controls (level 1)

- **Blank.** The parked release gives P_J = P_I = 0 at every count, and the launch keeps probability 1.
- **Positive control of the engine** (one observer: the home a lone member enters).
  - Every first-contact rate equals (g sin w/w)² within 1e-12, and the dense check reproduces it.
  - At zero field a colour moves with probability .499996272 and the lower with .499698076.
  - At +18 and −18 a colour gives .494916500 or .495449279, and the lower .450983671 or .464500793, depending on its direction along the link.
  - The signs differ for every member.

  This control can fail only through an engine bug.

**Positive control of the group reader (added after the audit, M3).** Two supplied bound groups replace the archived group on the same tree. Both are supplied constructions, not the law. Each is compared with the same independent-member product.
- **Rigid carrier.** The whole group moves one home along the line through its attaching bridge into R. The move happens at the contact on the link in front of the group, with the law's amplitude g, and the carrier pays the law's electric price. Its span never changes.
- **Attraction.** Add −U per adjacent pair of members to the law's generator, at U = π/4, π/2, π and 2π per count. The members keep the law's exchange.

| Lead | Carrier: mean P_J | Carrier: mean Δ | Attraction: mean Δ at U = π/4, π/2, π, 2π | Attraction: ρ_J/ρ_I at the same U |
|---|---:|---:|---|---|
| Up | .457 | **+.273** | −.149, −.142, −.175, −.183 | .79, .95, .61, .04 |
| Down | .212 | **+.201** | −.011, −.012, −.012, −.012 | .86, .99, .64, .05 |
| Anti-up | .434 | **+.271** | −.134, −.115, −.151, −.162 | .77, 1.00, .66, .05 |
| Positive | .142 | **+.121** | −.021, −.021, −.021, −.021 | .87, .97, .63, .04 |

- **Rigid carrier.** It reaches the C1 threshold on every lead.
- **Attraction.** It returns a deficit at every strength, even where it localizes the group: the span ratio is at most .9 at three of four strengths. The bound group's whole charge reaches R less often inside the window. At U = 2π it reaches R with probability below 2e-6 inside the window on every lead.
- **What the reader can detect.** It detects a group that moves as one at about a single member's pace. It does not detect binding that slows the group, and it does not separate binding from exclusion.
- **Consequence.** The exclusion below is limited to this reader.

**Group reading under supplied fields.** The mean Δ stays negative at both reversed fields:

| Lead | F = 0 | F = +18 | F = −18 |
|---|---:|---:|---:|
| Up | −.0916 | −.0913 | −.0663 |
| Down | −.0114 | −.0033 | −.0074 |
| Anti-up | −.0783 | −.0350 | −.0555 |
| Positive | −.0207 | −.0140 | −.0089 |

Field sweep (added after the audit, m3):
- **Uniform fields.** Over F = −54 to +54, oriented toward R, the window-mean Δ ranges:
  - from −.113 to −.021 for up;
  - from −.020 to −.0002 for down;
  - from −.182 to +.0020 for anti-up, with the maximum at F = −54. Three anti-up fields give a positive window mean: F = −54, −53 and +8;
  - from −.021 to −.0017 for positive.
- **Random fields.** Over 40 random integer link fields in [−27, 27], drawn from the generator seeded with 2026120202, Δ stays between −.175 and −.002 on every lead.
- **Conclusion.** The sign is not the same for every supplied field, but no field comes near +.05.

**Schedule reading (added after the audit, m4).** The registered rule layers only the tree contacts, and the releases above follow it. Under the alternative reading, every other enrolled contact of a tree home keeps its priority slot as a wait.
- Δ ≤ 0 at every count on all sixteen placements.
- The window means shrink on the primaries: up −.0446, down 0, anti-up −.0545 and positive −.0023.
- The magnitudes depend on which reading of the rule is taken; the sign does not.

**Independent calculation.** The check script recomputes the following by different constructions, within 1e-10 unless stated. It does not import the experiment module.
- **Archive.** Every prepared group (16 placements and 68 extended), read from the raw rows, including the exterior contacts. Also the listed witnesses and the two candidates that m5 moved.
- **Trees.** It enumerates words, takes fluxes from Gauss and exponentiates each layer's dense generator by its eigendecomposition. It reads the cut from fluxes. This covers:
  - P_J, P_I and the spans of C2;
  - every colour assignment against its class, and the mixture;
  - the fields ±18 and the first contacts;
  - the parked blank;
  - the price-off background and the electric part;
  - every placement at every count, with spans;
  - the extended sample at every count, with and without the price;
  - the alternative schedules;
  - the uniform fields ±1, ±18, ±27 and ±54 plus the maximum when it lies elsewhere, and all 40 random fields.

  The registered `dynamics.Sector` replays P_J and P_I.
- **Path.** Sparse exponentials on the full path, counts 0 to 12, for both launch parities. This covers P_J, P_I, spans, centres, kept spacing, prices, the separated control from single releases, the cone slopes (within 1e-9) and the static link prices (within 1e-12). A joint far-apart release covers the pairs at counts 0 to 8.
- **Reader control.** The carrier by closed-form two-by-two blocks. The attraction by eigendecompositions.
- **Ring.** Closed-form bands against numerical Bloch matrices (within 1e-9). The 40-home spectrum from words, dense exponentials of each layer and translation projectors: counts exactly, weights within 1e-8, for both label kinds and all four margins. The dynamic ring test by sparse exponentials in the word basis.
- **Not recomputed.** The enumeration order and reason counts of the selection (the audit reproduced them with its own enumeration), the colour classes on the path, and the 60- and 80-home spectra.

### Cones and localization (level 1)

| Lead | Tree ρ_J / ρ_I | C2 | Path ρ_J / ρ_S | C3 | Path shifted by one home |
|---|---:|---|---:|---|---:|
| Up | .993 / .998 = .995 | fail | 3.482 / 4.395 = .792 | pass | 4.297 / 4.395 = .978 |
| Down | 1.494 / 1.386 = 1.078 | fail | 3.756 / 3.283 = 1.144 | fail | 3.801 / 3.283 = 1.158 |
| Anti-up | .944 / 1.002 = .942 | fail | 3.361 / 4.352 = .772 | pass | 4.201 / 4.352 = .965 |
| Positive | 1.438 / 1.378 = 1.044 | fail | 3.904 / 3.300 = 1.183 | fail | 3.904 / 3.300 = 1.183 |

- **Parity.** The C3 pass for the two pairs depends on the launch parity. One home over, both ratios exceed .9.
- **The positive shift adds nothing (audit m2).** The positive lead's labels (1, 3, 1) and charges are palindromic. Its shifted launch, members at homes 15 to 17, is the mirror image of the members at 14 to 16 under x → 31 − x, which keeps the brickwork parity. R is not mirrored, so P_J differs. The ρ values agree to 12 digits, so the shift adds nothing to C3 for this lead.

RMS slopes on the path over counts 4 to 12, in homes per matched count. These are level 1. Relating them to an effective velocity is a 2b question and stays open.

| Lead | Centre, joint | Centre, independent | Relative, joint | Relative, separated | Single member |
|---|---:|---:|---:|---:|---:|
| Up | .253 | .323 | .863 | .861 | .538 |
| Down | .189 | .268 | .787 | .621 | .518 |
| Anti-up | .270 | .310 | .760 | .807 | .508 |
| Positive | .180 | .280 | .871 | .645 | .538 |

- **Centre.** The centre of every released group spreads more slowly than the centre of independent members.
- **Pairs.** Their relative coordinate spreads at about the free rate. Their smaller window ρ comes from the early counts. At count 12 the pairs keep their launch spacing with probability .129 for up and .165 for anti-up, against .037 and .036 for the separated control.
- **Triples.** They spread apart faster than separated members.

### Spectral check and dynamic ring (level 1; exchange term only; supplied rings; corrected after the audit, M4)

**What the first version got wrong.** It counted only levels outside the continuum, at a margin it did not state (.01 rad), and concluded that the exchange binds a small part. That undercounted the bound part. The corrected check:
- uses exact continuum arcs;
- uses four margins and rings of 40, 60 and 80 homes;
- adds levels that lie inside the margin but are localized in the relative coordinate, meaning weight within distance 3 above .5.

Levels outside the continuum, identical labels:

| Ring | .005 rad | .01 rad | .02 rad | .05 rad |
|---|---:|---:|---:|---:|
| 40 homes | 14 | 10 | 10 | 6 |
| 60 homes | 20 | 16 | 12 | 8 |
| 80 homes | 24 | 22 | 16 | 10 |

Weight of an adjacent launch at rest at .01 rad. The values are equal for an even and an odd link.

| Ring | Labels | Outside the continuum | Localized inside the margin | Bound in total |
|---|---|---:|---:|---:|
| 40 homes | identical | .072 (10 levels) | .312 (19 levels) | **.384** |
| 40 homes | distinct | .036 | .156 | **.192** |
| 60 homes | identical | .072 | .316 | .388 |
| 80 homes | identical | .072 | .317 | .390 |
| 80 homes | distinct | .036 | .159 | .195 |

- **Robustness.** Across the four margins and three rings, the bound total stays between .376 and .397 for identical labels. For distinct labels it is exactly half.
- **Sectors.** All of it lies in the label-symmetric sector. In the basis that the eigensolver returns, the antisymmetric sector has no bound level.
- **Degeneracy.** In that basis no degenerate pair is split by the localization threshold. Both statements depend on the basis (site re-audit, 14 December 2026; stated here without recomputation):
  - On the 40-home ring the exchange-only pair problem has a degenerate eigenspace at eigenphase π and total quasimomentum K = 0. It is 19-fold for identical labels and in the label-symmetric sector, and 20-fold in the antisymmetric sector.
  - The localization of a single eigenvector in that eigenspace, its weight within distance 3, depends on the basis chosen inside it.
  - For identical labels and in the label-symmetric sector the eigenspace carries no launch weight, so .384 and .192 do not depend on the basis.
  - In the antisymmetric sector a basis exists with three vectors above .5, which carry launch weight .0116. "No bound level" in that sector and "no degenerate pair is split by the localization threshold" therefore hold for the eigensolver's basis, and the distinct total could rise by at most .0116.
  - The fix for a later run is to define localization on the projector of each degenerate eigenspace.
- **Dynamic test.** Launch an adjacent pair at rest on a 120-home ring and average over counts 20 to 60, on either link parity.
  - Identical labels keep P(d ≤ 3) = .370 and P(d ≤ 1) = .236.
  - Distinct labels keep .206 and .125.
  - For comparison, two members spread evenly over the ring would have 6/119 ≈ .05 within distance 3.
- **Agreement with the path.** The distinct-label P(d ≤ 1) = .125 is close to the kept spacing of the up pair on the path, .129, whose labels are distinct too. The anti-up pair keeps .165.

So an adjacent launch at rest stays bound with about .38 of its weight for identical labels and .19 for distinct labels. A large bound part coexists with the deficit on the joint-arrival reader. This follows Winkler et al.: a level outside the band is stable whatever the sign of the interaction.

### Link price (level 1, supplied path; corrected after the audit, m1)

| Lead | Translate by d = 0 to 6, in units of 1/108 | Step after the span | Net charge squared | Separate: step | Outer members' q₁² + q₂² | Mean price at count 12, joint / independent |
|---|---|---:|---:|---:|---:|---:|
| Up | 0, 2, 6, 10, 14, 18, 22 | 4 | 4 | 2 | 2 | .1068 / .1109 |
| Down | 0, 11, 18, 19, 20, 21, 22 | 1 | 1 | 10 | 10 | .3707 / .5517 |
| Anti-up | 0, 10, 14, 18, 22, 26, 30 | 4 | 4 | 10 | 10 | .4064 / .4963 |
| Positive | 0, 3, 10, 19, 28, 37, 46 | 9 | 9 | 2 | 2 | .1677 / .1664 |

- **Separation** rises exactly linearly, by the outer members' squared charges per step.
- **Translation** has an onset over the group span, then rises by the net charge squared per link.
- **The first version's slopes are fits, not per-link prices.** It gave least-squares slopes over d = 0 to 6 (.0351, .0291, .0430 and .0741 for translation). For down the fit is 3.1 times the step.
- **The string is a construction.** Each charge's string runs back to its own launch home because the fixed exterior is supplied that way. It is not an outcome of the reading.
- **Blank.** The parked blank keeps the price at 0.
- **Opposite charges.** For opposite charges a common translation is cheaper than separation. For down and anti-up, the released group's mean price exceeds the independent sum at counts 1 to 4 and falls below it from count 5 on.

### Criteria

| Lead | C1 | C2 | C3 | C4 | Receiver | Controlled |
|---|---|---|---|---|---|---|
| Up | fail | fail | pass | pass | no | no |
| Down | fail | fail | fail | pass | no | no |
| Anti-up | fail | fail | pass | pass | no | no |
| Positive | fail | fail | fail | pass | no | no |

## Part 3 · What this establishes and what it does not

**Established, at level 1 and through the Gauss link at the cut.**
- **Preparation.** Take the first eligible archived group of each lead and release it on fresh copies, using the archived values as the absolute field and the archived ranks for the schedule.
- **Deficit.** In counts 2 to 8, the group's whole charge reaches the closed cut around its vacant branch less often than the independent-member product gives.
- **Cause.** The deficit comes from exclusion under one contact per count. The same release with the electric price omitted gives it in full. Against that exclusion-aware background, the law's electric coupling changes the joint arrival by −.0075 to +.0005 in the window mean, with the shot labels or the colour mixture.
- **Window-mean sign.** It holds:
  - at the twelve further placements and the 56 further groups of the extended sample;
  - at both reversed fields and every supplied uniform or random field, except anti-up at the uniform fields F = −54, −53 and +8 (at most +.0020);
  - in every colour class;
  - on the supplied path at both parities.

  Late counts can turn positive. The price-off release gives late values of +.080 to +.207 on the same groups. The electric coupling adds .03 to .08 on the anti-up groups.
- **Positive control.** The reader returns a pass for a supplied rigid carrier.
- **What is excluded.** On this reader and for these preparations, a whole carrier that moves as one at about a single member's pace is excluded.
- **What stays tied.** On this reader, these alternatives give the same readings:
  - independent members that exclude each other at a home;
  - the bound part of the exchange with a free remainder;
  - every colour assignment.

**Not established.**
- **No observer record (2a).** The cut readings are predictions for the R homes on fresh copies. The archive contains no release.
- **No velocity (2b).** Cone slopes are in homes per matched count on a supplied path.
- **No test of slow bound groups.** The reader returns a deficit for a supplied attraction that localizes the group. The law's own exchange keeps about .38 of an adjacent launch at rest bound for identical labels, and .19 for distinct labels. This reader does not separate such binding from exclusion. A bound part is present but not identified as a carrier.
- **No momentum-phased launch.** A launch with a supplied momentum phase was not tested. [transfer/pair_floor.md](https://github.com/FloatingPragma/observer-patch-holography/blob/archive-2026-12-17/model/candidate_laws/reciprocal_seam_v4/openwave/transfer/pair_floor.md) finds a gap at matched nonzero momentum for two neutral uppers.
- **Supplied pieces.** The absolute field, the isolation, the fixed exterior, the path and the ring are supplied. Another supplied exterior would change the link prices. The magnitudes of Δ depend on the reading of the layering rule (m4).
- **Groups with rings are untested.** Groups whose tree has a cycle were not released.

**Relation to the earlier group tests.**
- **charge-cut** ([charged_bound](https://github.com/FloatingPragma/observer-patch-holography/blob/archive-2026-12-17/model/candidate_laws/reciprocal_seam_v4/openwave/charged_bound/README.md)): requiring net charge removed the gain in retention there too.
- **quiet-bridges**: pattern 14 put both outer lowers together in 3.28% of cases, against 24.98% for independent answers. That is a deficit of the same sign, on strict pairs.
- **whole-return** ([group_return.md](https://github.com/FloatingPragma/observer-patch-holography/blob/archive-2026-12-17/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/group_return.md)) bounds excitation from returns of the original placement. It asks a different question.
- **constituents** and **triple** test compactness of prepared groups.

None of them released the archived Regions groups into their own vacant branches against the independent-member product. This experiment does.

**Proposal for the rubric.**
- **Leads.** Up, down, anti-up and positive leptons.
- **Receiver: no point.** C1 fails on every lead. It would fail against the exclusion-aware background too.
- **Controlled response: no point.** The release-versus-parked difference is a deficit, and the price-off release reproduces it. It is no group signal.
- **Collapse rule.** The release with this reader is one design. The reversed fields, the placements, the colour classes and the path variants collapse into it. It could have earned at most one point per candidate.
- **What to record.** The exclusion, on this reader, of a whole carrier that moves at about a single member's pace, with independent contributions tied.
- **Table.** These four groups stay at 1/5, Source.

## Changes after the audit

An independent audit on 14 December 2026 regenerated the previous result byte-identically (SHA-256 `a1417d45fdf099f1618d399ad2fdb8f47e9156a8a1ab83dc8534bcb17b7fc1e0`) and confirmed it with corrections. No criterion and no point changed.

Every value of the previous result is unchanged in this one, with these exceptions:
- the script hash;
- the two reason counts of m5;
- the cut-reading note, which gained the two sentences on 2a and on Gauss;
- the old spectral block, replaced by `spectral.rings`, which repeats its numbers on the 40-home ring at .01 rad;
- the top-level `scope` text, renamed `calculation` because `scope` now names the observer scope.

A leaf-by-leaf comparison with the earlier file found no other difference.

- **M1, exclusion.** Added the price-off release as an exclusion-aware background (`primary.price_off`, and `price_off_delta` on every placement and extended group). Rewrote the one-line result and Part 3: the deficit comes from exclusion, and the price-off release reproduces it.
- **M2, window.** Added Δ at every count for every placement, the late maxima, and the extended sample of 68 groups (`extended_sample`, `extended_preparations`). Scoped "negative at the twelve further placements" to the window mean, and reported the late reversals with their price-off values.
- **M3, positive control of the group reader.** Added a supplied rigid carrier and a supplied attraction (`reader_control`). The reader passes the carrier and returns a deficit for every attraction. The exclusion is stated as limited to this reader.
- **M4, bound weight.** Replaced the spectral check with:
  - exact continuum arcs;
  - four stated margins;
  - rings of 40, 60 and 80 homes;
  - localized levels inside the margin;
  - a dynamic ring test (`spectral.rings`, `spectral.dynamic`).

  The phrases "binds a small part" and "little weight" are replaced by the measured weights.
- **m1.** Link prices now give the exact series and the per-link steps. The least-squares slopes are labelled as fits. The string to the launch home is stated as a construction of the supplied exterior.
- **m2.** Noted that the positive lead's one-home shift is a mirror image and adds nothing to C3.
- **m3.** Added the uniform and random field sweep (`field_sweep`). Anti-up reaches +.0020 at F = −54 and is also positive at F = −53 and +8.
- **m4.** Added the alternative schedule reading (`schedule_reading`) and recorded the exterior contacts in each preparation.
- **m5.** A member whose enrolled vacant neighbour lies outside the window now has an incomplete neighbourhood. Up window 1 reads 1,110 and 10. Eligibility is unchanged.
- **m6.** The path has 2·14 + k + 1 homes.
- **m7.** Extended the check as listed under Independent calculation, and scoped the coverage statement to it. The check no longer imports the experiment module.
- **m8.** Stated that P_S equals P_I by construction on the path. Replaced the unverifiable remark about stripped labels with the leaf-by-leaf comparison above.
- **Labels.** Every reading in the JSON carries three fields (238 blocks):
  - `level`;
  - `scope`: one observer, several observers or shared record;
  - `status`: archived history, prepared follow-up or declared code.

  Preparations carry status archived history. The observers-and-scope line was added at the top.
- **Found on re-verification.** The earlier note said that, for opposite charges, the released group's mean price stays below the independent sum. For down and anti-up it is above at counts 1 to 4 and below from count 5. The sentence is corrected. No number changed.
- **Determinism.** Two runs of the final script, and a third trial run, gave byte-identical JSON.

## Changes after the site re-audit (14 December 2026)

A re-audit of the site pages that cite this note found two text points. Only this note changed. No number, JSON key, script or check changed, and nothing was recomputed.

- **Question (Part 1).** "A different observer reads a closed cut … Does that observer record" is replaced by "The homes of a closed cut around initially vacant homes read the charge that crosses it. Do they record". The cut is read by several homes, as the observers-and-scope line at the top states.
- **Spectral check, sectors and degeneracy.** The statements that the antisymmetric sector has no bound level and that no degenerate pair is split by the threshold are scoped to the eigensolver's basis. The degenerate eigenspace at eigenphase π and K = 0 on the 40-home ring is described, with the basis-independence of .384 and .192, the bound of .0116 on the distinct total, and the projector definition of localization as the fix for a later run.
- **Research checkout.** `check_group_release.py` reads the research checkout from the environment variable `RER`, or from a `reverse-engineering-reality` checkout beside the Collider root, instead of a fixed local path. Its SHA-256 above changed for that reason; the check passes and no number changed.

## Reproduction

From the Collider root, with Python 3.13.7, NumPy 2.3.5, SciPy 1.16.3 and NetworkX. Set SOURCE to the mounted `level202-r13952` directory. The check imports `dynamics.Sector` read-only from a checkout of the research repository: set `RER` to it, or place a `reverse-engineering-reality` checkout beside the Collider root. The experiment takes about one minute and the check about one and a half.

~~~sh
f=science/reciprocal_seam_v4/families/group_release
OPENBLAS_NUM_THREADS=1 python3 -B "$f/group_release.py" "$SOURCE" "$f/group_release.json"
OPENBLAS_NUM_THREADS=1 python3 -B "$f/check_group_release.py" "$SOURCE" "$f/group_release.json"
~~~

Inputs:
- manifest `da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`;
- `markers.json` `b042e4f1814e08890ed108fbdbe31ec308889702bf0d0991ee7306896e092018`;
- `regions.json` `cca79c84ffdc102000f5d7f44d696bebbed381952f487bc75372cedafdce1b16`;
- the SHA-256 of every window buffer, stored in the result. These match `markers.json`, and the path digests match `regions.json`.

Files in this folder, with SHA-256 as run:
- `group_release.py` `7a0e6687ae4944e06df7dd5ed3ef041f84c4669a45332488b7c99059a25bac9c`. The result also records it as `script_sha256`.
- `check_group_release.py` `38b35363e13e43016d5d58fdc0822def0410f997a91a1f695caa660ad25c4537`. It prints `ALL CHECKS PASSED`.
- `group_release.json` `dc9ad7611da024c13f2e3439109bc69c95f479cb8c4ae6d26e0daeab122633c0`. Every reading carries `level`, `scope` and `status`. The closed-cut reading sits under `primary.cut_reading`, with level `effective_field`, scope several observers and its named readers.
