# Method · is light the fastest messenger on v4, and which marks of light can one home read?

Written 15 December 2026 before the result runs. The premise ledger (`PREMISES.md`) was written first. A smoke test on
the Level 1 and Level 3 spheres preceded this text (reported at the end).

## Question

On the registered law `reciprocal_seam_v4` with the parent's declared field construction (chart c2, step c3,
h = 1/3, one face step per count, one tick per committed record c6):

1. **Strict fronts (level 1).** For each operation that carries a change away from a source event, what is the
   earliest count at which a home at enrolled contact distance d can read a difference? Is the face step first?
2. **Packet speeds (level 1).** How fast does a released packet move, per count, compared with the long-wave speed c
   of the field? Does any released signal keep up with the wave?
3. **What one receiver reads first (level 2a).** At the two archived photon sources, which of its own records changes
   first: its seam reading, its stock, or its journal entry about the source? What does a detector of finite
   resolution record?
4. **Marks of light one home reads alone (level 2a).** No charge delivered; no rest frequency; response to currents
   and not to charge density.

## Observers, levels and clock

- Level 1: what an operation does, read by no observer (supports, dispersion, cones).
- Level 2a: one named home reads its own three outward seam readings, its own stock, its own journal, against its own
  matched count, on a prepared copy, compared with an unkicked copy. The comparison of two copies is supplied.
- Level 2b: not tested. Arrival orders across listeners compare unmatched records of several observers and supply no
  elapsed time.
- Count: one matched continuing record under c3 and c6, waits included. Declared: one face step per count, one
  released layer per count, one journal version per count, one booking per count. No clock comparison measures these.

## Inputs

- Complete spheres, release `20261203-electric-seams-v1`, seed 2026120113, Levels 1, 3, 4: `neighbors`, `reverse`,
  `primary_rows` (decision `rows[:,4:7] >> 4`, 3 = abstention; contact priority = u16 at `rows[k, 8+2s]`),
  `first_receipts` (journal version = value >> 4). SHA-256 of each file and manifest recorded.
- Level 202 cut `level202-r13952` of v4 campaign `20261213-v4-r13952-01`, manifest SHA-256
  `da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`: the two photon sources S0
  (1358954742 → 1358954748) and S1 (3740017086 → 3740017087) of photon_field, their archived source changes, the
  wiring, decisions and priorities around them.

## Chart and step (declared)

Chart c2: native faces (orbits of the corner rotation) merged across every gateway that carries no seam; area =
corners/6; C (seams × faces) ±1. Step: B′ = B − (h/A)CᵀE, E′ = E + hCB′, h = 1/3. Registered enrollment unless
"full" (every gateway a seam; a supplied control). Seams outside observer 0's enrolled component count as non-seams.

## Part B.1 · Strict fronts (level 1)

Source event at count 0: a unit write on one seam s (ends u, v). Listener x ≠ u, v; d(x) = enrolled distance from x to
the nearer of u, v.

| Operation | Earliest count bound to prove | Exact check |
|---|---|---|
| Face step | after n counts nothing beyond face-adjacency radius n of s (`FaceStepCone` with hL); on a chart whose faces have at most 6 corners, first reading at count ≥ ⌈d/2⌉ | one-step support of the step (hL) on every chart; first nonzero count at every listener from every non-bridge seam, Levels 1, 3, 4, registered and full |
| Journal (protected records) | version ≥ d; SPEC: version r holds exactly the origins within r contacts | archived first receipts against d, all pairs |
| Released exchange | count ≥ d (one contact per visit); exact first passage along a path with the registered layering | first passage on one shortest path per pair (layers from registered priorities by the `_layers` rule) |
| Booked whole exchange | count ≥ d on a one-booking-per-count calendar (supplied) | — (supplied) |
| Face step and released exchange in one count (supplied composition) | prove a bound; is it wider than the field's? | boolean dependency propagation on spheres; one exact branch calculation showing whether the bound is attained |

First nonzero counts are computed modulo the primes p₁ = 2147483629 and p₂ = 2147483587 (h and 1/A invertible). A
nonzero residue proves a nonzero rational. Where the residue is zero at the support bound for both primes, the count
is rechecked with exact rationals (all such pairs on Level 1 and 3; a sample of at most 300 sources on Level 4, the
rest stated as a residue certificate).

**Tallies.** Over all (non-bridge source seam, listener) pairs with both channels arriving: field strictly first,
tied, later, against the journal and against the released exchange. Bridge sources and listeners whose seams are
all bridges are counted separately (the field never reaches them).

## Part B.2 · Packet speeds (level 1)

- **K1 dispersion.** For one neutral stock on an infinite path with two alternating layers, compare the exact Floquet
  eigenphases over one period (two counts) with cos Ω = cos²g − sin²g cos 2k on a grid of 4096 k, and the largest
  group speed with sin g. Control: g = π/6 and π/3 must follow the same formula with their own sin g.
- **K2 registered layering.** For a path whose registered priorities give L layers per sweep, the sweep is conjugate
  to one alternating period (SPEC/INVARIANT: D U = V D). Prediction: long-run group speed 2 sin g / L contacts per
  count. Check by spreading of a single stock on paths of 400 holders with random priorities (L read off), 0.02
  relative tolerance on the ballistic edge after 40 sweeps; and the distribution of L on archived shortest paths of
  the spheres.
- **K3 charged stocks.** A colour (q = +1) and a lower (q = −3) on a vacant path with the electric price
  Σ E²/108 and the detuned contact; largest group speed against the neutral one.
- **K4 dense backgrounds.** Labels 1 and 2 (equal charge; the contact acts as e^{−iπ/4}(I + iS)/√2) on N = 20
  homes, two alternating layers, open ends. Words: alternating 1212…, 40 random words (seed 2026121501), and the
  single-flip reference 11…1 with one 2. Source: flip the label of home 0 at count 0 on a copy. Reader: home x reads
  P(label 1 at x); response = |difference between the copies|. Strict front (first nonzero, |Δ| > 10⁻¹³) and
  threshold fronts at 10⁻² and 10⁻³; speed from a straight line through (x, first count) for x = 3 … 15.
- **Geometry.** Speeds in contacts per count are converted to Euclidean speed along a line of the regular sheet
  (zigzag: √3/2 contact length per contact; armchair: 3/4) and compared with c = 1/√2 contact lengths per count
  (fully enrolled; h√(3/2) faces per count) and with the archived 0.513 to 0.522 faces per count (photon_field). These
  conversions are a derived analysis chart, no reading.

## Part B.3 · What the receiver reads first (level 2a)

At S0 and S1: every owner with three enrolled contacts whose faces lie within ring 10 of the source faces (exact
patch of ring 16; exactness bound n ≤ 2R − r − 1 as in photon_field). For each:

- T_F: first count at which one of its three outward seam readings differs (exact rationals), and the size of that
  change relative to the source change (+3 thirds).
- T_X: first count at which its stock can differ under the released exchange along a shortest enrolled path from the
  nearer source end, with the registered layering of that path; size of the first change for a neutral stock,
  ∏ sin²g = 2^{−d}.
- T_J: d (SPEC theorem, verified on the spheres in B.1); size one record.
- Finite resolution: first count at which |change| ≥ 10⁻² and 10⁻³ of the source change, for the field (floating
  run on the ring-40 patch) and for the neutral stock (exact walk along the path); slope of count against developed
  distance (faces), compared with c and with the strict front.
- **Planted relay (control that must fail the others):** a supplied channel moving a full-size record three contacts
  per count, T_R = ⌈d/3⌉. The same reader must record it as faster than every other channel at every listener with
  d ≥ 3, and its fitted speed must exceed 2.5 contacts per count.

## Part C · Marks one home reads alone (level 2a)

- **C1 no charge delivered.** At every listener and count, the sum of the three outward reading changes is exactly
  zero while at least one reading changes. Exact on S0, S1 patches (16 rings, 21 counts) and modulo p on all homes
  of Levels 1, 3, 4. Planted wrong laws that must be caught: (i) unsigned curl |C| in both half steps; (ii) a seam
  "mass" E′ = E + hCB′ − h²m²E with m² = 0.36. Positive control: a released colour arriving at a listener changes its
  sum by exactly its charge (+1 third).
- **C2 no rest frequency.** One home (observer 0, and 20 further homes) kicks its own first seam and records its three
  outward readings for N = 8192 counts on Levels 1, 3, 4 (registered and full). Reader: matrix-pencil (ESPRIT) line
  estimate on the home's own series, lowest 24 lines kept above a relative amplitude of 10⁻⁸. Fit 4 sin²(ω/2)/h² = μ +
  s·l(l+1) on the multiplets l = 1, 2, 3 grouped by order (3 + 5 + 7 lines); μ is the rest term. Diagnostic (no
  observer): the same fit against the eigenvalues λ of A^{−1/2}CᵀCA^{−1/2}. Planted controls: (i) supplied face
  variable Ψ with B′ = B − (h/A)CᵀE − h m²Ψ, Ψ′ = Ψ + hB′ at m² = 0.01; (ii) the seam mass of C1(ii) at m² = 0.01. The
  reader must return μ within 10 % of m² for (i) and (ii). Gapless if |μ| < 10⁻⁶ (in units of λ), i.e. ω₀ below
  h·10⁻³ = 3.3·10⁻⁴ rad per count, on every sphere and home.
- **C3 currents, not charge density.** Source home u (the S0 and S1 source ends, and observer 0 on Levels 1, 3, 4).
  (a) +1 outward on all three seams of u; (b) +1 outward on one seam; (c) +1 along the boundary of one face at u
  (returns every charge). Seam field: the declared step. Scalar alternative: φ on homes, π′ = π − h_s Lφ + δρ at
  count 0, φ′ = φ + h_s π′, L the enrolled graph Laplacian, h_s = 1/2, δρ = D(write). Listener reads its seam
  readings (seam field) or φ at itself (scalar). Predictions: seam field silent for (a) at every listener and count,
  nonzero for (b) and (c); scalar nonzero for (a) and (b), silent for (c). Pass: each prediction holds exactly at
  every listener within the patch for 21 counts, with the positive controls (seam on (c), scalar on (a)) nonzero at
  ≥ 90 % of listeners by count 21.

## Named alternatives and what they predict

- *Light is the fastest messenger in every sense*: field strict front first at every pair; field energy front faster
  than every released packet and every record channel at every resolution.
- *Light owns only the substrate's strict front*: strict front first; at finite resolution a record channel (journal,
  booking) or a dense-background contrast arrives first.
- *Released matter outruns light*: some released front above c on the declared calendar.
- *Scalar charge wave*: signal for (a), silence for (c). *Gapped neutral field*: μ > 0.

## Criteria (fixed before computing)

| Id | Criterion | Pass condition |
|---|---|---|
| F1 | hL on every chart | every nonzero entry of the one-count step joins seams at face-adjacency distance ≤ 1 (exact) |
| F2 | Field cone | first field reading never before the support bound, at every pair (exact) |
| F3 | Regular-chart bound | on full charts first reading ≥ ⌈d/2⌉ at every pair; report the share at equality |
| F4 | Journal | archived first receipt = d at every member pair |
| F5 | Exchange | first passage ≥ d at every pair (exact) |
| F6 | Composite | boolean propagation never exceeds the proved bound; report whether it exceeds the field's own |
| K1 | Dispersion | max error ≤ 10⁻¹² on the grid; largest group speed = sin g to 10⁻⁶ for three g |
| K2 | Layering | edge speed within 2 % of 2 sin g/L |
| K3 | Charged | largest group speed ≤ neutral one (report values) |
| K4 | Dense | report strict and threshold fronts; flag any released front ≥ c |
| R1 | Receiver order | report T_F, T_X, T_J per listener; tally first channel |
| R2 | Resolution | report threshold-front speeds against c and the strict front |
| R3 | Relay control | caught as faster at every listener with d ≥ 3; speed > 2.5 contacts/count |
| C1 | No charge | exact zero sums; both planted laws caught; colour control reads +1 |
| C2 | No rest frequency | controls within 10 %; |μ| < 10⁻⁶ on every sphere and home |
| C3 | Representation | predictions exact; positive controls ≥ 90 % |

## Independent check

`check_signal_limit.py` recomputes with another path: the chart by a face walk along seam boundaries (no union-find),
the field in exact rationals on Level 1 for all sources, the journal distances by breadth-first search in Python, the
dispersion by direct eigenphases of a finite periodic ring of 512 homes, the dense fronts with an independent
permutation-basis code on N = 14, the rest-frequency fit from the eigenvalues (diagnostic) and the C3 silences with
exact rationals.

## Smoke test (before this text)

Level 1 and Level 3, registered and full, modulo p only: the archived journal versions equal the enrolled distance at
every member pair. On full charts the first field reading at distance d is never before ⌈d/2⌉ and equals it at 76 % to
81 % of pairs; the brief's ⌊d/2⌋ + 1 is one count late for even d. On registered charts merged faces (up to 29 corners on
Level 1, 71 on Level 3) carry a first reading up to seven contacts in one count; bridge sources and listeners whose
seams are all bridges never read the field; 37 of about 2.1 million Level 3 pairs read the field one count after the
journal. These readings are not reported as results; the full runs repeat them.
