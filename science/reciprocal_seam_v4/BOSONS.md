# Which boson signals can the v4 receivers distinguish?

14 December 2026 · [Plan](BOSONS_PLAN.md) · [Calculation](bosons.py) · [Readings and controls](../../docs/LSS/data/reciprocal_seam_v4/bosons.json) · [Boson experiments](https://ldc.floatingpragma.ai/v4/particles-bosons.html)

Use Level 202, radius 13,952, release `20261203-electric-seams-v1`, campaign
`20261213-v4-r13952-01`, seed 2026120202 and sharp electric shot zero.
The manifest SHA-256 is
`da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`.
The archive supplies the local readings, contacts and port identities.
Each follow-up below is a calculation on fresh copies. None uses the arrival
of the initial load at observer 0 to time a release.

## Photon

Keep the ten faces from the first delayed signal, cancellation and strict
zero control in each [window](DISCRIMINATION.md#a-delayed-field-reading).
The first signal compares the change at 1358954742–1358954748 with the
two opposite readings at 1358954730–1358954733. Match initial magnetic
readings, freeze the exterior and keep the single measured source change.
Apply the inherited electric step at 1/3. Unlike the original two-step test,
the longer trace assumes that same isolated ten-face boundary throughout.

The magnitude at each signal receiver starts at zero, then e/81, then
11e/243. Reversing the input reverses each sign. Inverting all twelve
steps restores the opening. In each cancellation example a nonzero source
stays invisible at that pair for **every** step on this fixed patch.

To check this, let C have one signed row per face and one column per
edge. Put K = C Cᵀ. Let a be the initial circulation vector and b the
receiver column in the selected orientation. For circulation x and magnetic
reading m the updates are m′ = m − x/3 and x′ = x + K m′/3. The receiver
increment is bᵀm′/3. Starting at m = 0, every increment is a linear
combination of the moments bᵀKʲa. Ten consecutive zero moments starting
at j = 0 suffice by Cayley–Hamilton. Both cancellation examples pass.

In the two signal examples the first three moments are 0, 3, 36 in
thirds of e. The 3×3 Hankel determinant is 27. The recurrence
mⱼ₊₃ = 19mⱼ₊₂ − 115mⱼ₊₁ + 216mⱼ for these moments holds at ten
consecutive starts and hence throughout. The symmetric matrix K therefore
has exactly three distinct eigenvalues visible to that source and detector.
Independent exact evolution of all the links agrees with the face calculation
at all twelve stops. A single scalar circulation on each face suffices.
Neither the number of frequencies nor the two signs measures polarization.
No single-quantum detection is implied.

Later studies take the signal off this patch: [first arrival and the marks one home reads](families/signal_limit/NOTE.md),
[a single quantum between two groups](families/one_quantum/NOTE.md), [light across the slice](families/quantum_flight/NOTE.md),
[a home's own record on a small sphere](families/light_record/NOTE.md) and [the entropy of a contact](families/light_entropy/NOTE.md).

## Gluon

Use B and C at 1358954539–1358954537 and 3740016473–3740016478 from
[Regions](REGIONS.md). They hold +e/3 each. Supply a calibrated three-colour
basis with C in the first colour. Prepare B in turn in each basis vector
and each equal pair with relative phase 0 or π/2. C tests the same nine
projectors on separate copies at matched counts 0, 1 and 2. The colour
references and projectors are extra apparatus. No colour is inferred from
the archive charge alone.

Subtract the first source row of each nine-by-nine matrix of yes probabilities.
At singular-value threshold 10⁻¹⁰ the ranks are **0, 8, 8** at both addresses.
Each end stays occupied and the link stays at zero. In this equal-charge
sector an ordinary matter swap S predicts the complete response from
cos(θ) I + i sin(θ) S up to a common phase, θ = nπ/4. The v4 kernel
agrees to 10⁻¹² in amplitude, including the case of identical inputs. At
count two C receives B’s entire input. This gives a working colour detector
and an explicit matter explanation of all eight directions. A distinct
propagating colour field remains open.

## W and Z

On the 39 [audited repairs](MARKERS.md), isolate A–H, preserve its primary
write F from A’s side and start with the two observed labels. Only those
two participants continue, with no measurement between release and the
selected count. If q is the change at A on exchange in thirds of e, set
d = ((F+q)²−F²)/216, g = π/4 and w = √(g²+d²). The probability of a flip
at n matched counts is (g sin(nw)/w)². Compare the
[registered two-home rule](https://github.com/FloatingPragma/observer-patch-holography/blob/30dc37e946e7fc4c667be5756a10ff5475e9522f/model/candidate_laws/reciprocal_seam_v4/SPEC.md)
directly with this two-alternative calculation.

For (F,q) = (−3,+3), (0,+3), (+3,−3), (0,−3) the counts are 17, 3, 7,
12 respectively. Always |d| = 1/24. All eight stops agree to 10⁻¹², with
flip probability 0.997188556 at count two. At every stop the signed charge
change at A and the opposite change at H are exactly the changes of the
two occupants. A diagonal upper/lower test is determined by the same
outcome. On fresh copies with two identical neutral labels the flip
probability is zero. The pair frequency 1.573005259 radians per matched
count does not identify a charged or neutral spin-one resonance. A neutral
current with a separate detector remains untested.

## Higgs

The [v3 lead](https://ldc.floatingpragma.ai/particles-bosons.html#marked-bond)
was a reproducible line in a commissioned exchange instrument. Rebuild
that instrument on **two cells** at each of the same 39 v4 contacts,
including A = 1442341204 at port 0 and H = 1442341236 at port 3.
The 117 original records are authenticated against the current cut before
selecting the ports. This comparison uses fresh ports and no earlier trace.

Use the local half-Laplacian of the thirty icosahedron bonds. Prepare its
compact eigenmode at 3 with zero amplitude on the three mouths, using
the first port with nonzero projection. Exchange the two ends of one
of the five bonds touching A’s opening. At H’s facing port read the
absolute coefficient at (5+√5)/2 relative to the starting line at 3.
Three bonds per address give a nonzero coefficient (0.05222–0.10445).
The other two, leaving the preparation alone and a uniform coherent pulse
on all bonds give zero within 10⁻¹⁰. The latter pulse preserves the original
mode up to phase. Cutting the gateway leaves H dark.

The **0.618034** difference survives quartering the coupling. The largest
change in the partner’s complex trace over the marked drives and exposures
1, 2 and 8 is 0.48154 at each address. The apparatus can resolve the change.
The [local projector](../electric_catalogue/MARKED_BOND_GATEWAYS.md) with
equal gateway amplitudes predicts the line independently of direct
diagonalization. Direct matrix evolution checks each time trace as well.
The line is explained by the local exchange spectrum. Its exposure is
uncalibrated against the free pair clock. The comparison supplies no
physical scalar spin and no shift of another gap.

## Scoring and reproduction

Under the [five questions](../electric_catalogue/RANKING.md) the photon
retains Source and Controlled response. Further field steps repeat the
same design. The matter and bond tests have no independent mediator or
scalar source. The other five scores stay at zero. These comparisons
exclude none of the species. The register download gives all design
omissions and preserves every tie.

Use Node, NumPy, SciPy, SymPy and NetworkX with RER at the revision
linked above. SOURCE names the mounted `level202-r13952` directory.
The JSON contains the full input hashes and native offsets. The numerical
results use twelve decimal places. Compare floating values within 10⁻¹⁰
across linear algebra libraries.

~~~sh
python3 -B science/reciprocal_seam_v4/bosons.py "$RER" "$SOURCE" /tmp/v4-bosons.json
cmp /tmp/v4-bosons.json docs/LSS/data/reciprocal_seam_v4/bosons.json
node docs/LSS/v4-particles-test.mjs
python3 -B docs/LSS/v4-particles-test.py
~~~
