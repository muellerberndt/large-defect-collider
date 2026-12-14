# Groups of linked repairs

14 December 2026 · [Browse the groups](https://ldc.floatingpragma.ai/v4/catalogue.html#collective) · [Open one in the player](https://ldc.floatingpragma.ai/v4/?replay=collective) · [Download the catalogue](../../docs/LSS/data/reciprocal_seam_v4/collective.json)

A particle can be a collective excitation of several defects. Its
constituents may rearrange while observers still recognize the same
excitation. The excitation catalogue lists single repairs, their
footprints and [linked pairs](../reciprocal_seam_v4/WEAK.md). This
folder finds every larger group of linked repairs in the settled
archive. **The cut holds 139,530 groups of three to eight strict
repairs, with 442,715 repairs in 154 topologies.** Connection makes a
group a candidate for experiments. It does not show that the group
binds, persists or moves.

## Which records count

Level 202 of Reciprocal Seam v4, radius 13,952, run `level202-r13952`,
campaign `20261213-v4-r13952-01`, release `20261203-electric-seams-v1`,
seed 2026120202, electric shot 0. Manifest SHA-256
`da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`.

- A **repair** is a strict contact whose two homes both report. It
  turned a double and a vacancy into two singles.
- A **bridge** is an enrolled quiet contact between homes of two
  different repairs, both reporting. Every quiet contact between two
  repairs of the cut is enrolled at both ends. On the native graph
  (girth five) two repairs share at most one bridge.
- A **group** is a connected set of repairs and the bridges that join
  them. It keeps its constituent repairs, contacts and footprints.
- A **topology** is the graph of the homes of a group with its strict
  contacts and bridges, up to relabelling. A **pattern** adds, per home,
  the load before settlement and the settled charge, and per bridge end
  whether that home had repaired before the bridge was served.
- A group is **open** when a member contact leaves the reporting core
  or a quiet contact of a member reaches a strict contact with one
  reporting end. Where a member contact leaves the reporting core, the
  neighbourhood charge and the counts of vacant, held and abstained
  neighbours are unread. Where the footprint of a member is incomplete,
  the number of footprints is unread.

The service rank of a contact orders the services of the settlement.
It is no time on any observer's clock.

## What the archive holds

| Repairs in the group | Groups | Repairs |
|---:|---:|---:|
| 1 (no bridge) | — | 10,233,619 |
| 2 (linked pair) | 912,518 | 1,825,036 |
| 3 | 119,168 | 357,504 |
| 4 | 17,213 | 68,852 |
| 5 | 2,638 | 13,190 |
| 6 | 420 | 2,520 |
| 7 | 79 | 553 |
| 8 | 12 | 96 |

Of the 12,501,370 repairs, 2,267,751 belong to a group of two or more.
4,691 groups close one ring of repairs and 7 close two. 190 groups of
two or more are open, 23 of them with three or more repairs: in 179 a
member contact leaves the reporting core, in 11 more only a quiet
contact reaches a strict contact with one reporting end. The groups of
three or more fall into 154 topologies of 60 repair shapes.

Three repairs joined by two bridges differ in where the bridges meet
the middle repair: through it, from one home to the other, or forked at
one home. As whole groups of three there are 73,378 chains through the
middle repair, 42,628 forks and 3,162 rings. Inside larger groups lie
32,266 more chains, 17,948 forks and 1,079 rings of three. A fork never
consists of three single-seam footprints: if the middle repair is one,
the face between the two bridges carries the strict contacts of both
outer repairs, and they share a footprint.

## The same groups in the v3 cuts

The three v3 cuts of the release, at radius 2,582, 3,000 and 7,904,
are separate archived runs of the same seed. v4 keeps the primary
repair of v3, so the same enumeration must find the same groups where
the cuts overlap. `compare_runs.py` checks this by native offset:

| v3 cut | Reporting homes | Groups of two or more | Closed | Closed, three or more | Groups of r13952 inside the cut |
|---|---:|---:|---:|---:|---:|
| `level202-r2582` | 10,003,960 | 35,963 | 35,930 | 4,807 | 35,930 |
| `level202-r3000` | 13,504,501 | 48,350 | 48,308 | 6,467 | 48,308 |
| `level202-r7904` | 93,721,681 | 336,558 | 336,470 | 44,512 | 336,470 |

In every cut, each reporting home has the same projected row, electric
bytes, ports, reverse slots, service ranks and neighbour offsets as in
r13952. Each closed group of the cut is the group of r13952 with the
same id, with the same repairs, bridges and flags, and each group of
r13952 whose homes and their neighbours all report in the cut is a
closed group there. The only groups of a v3 cut that differ are open
ones, cut by its edge. The comparison is
[`collective-runs.json`](../../docs/LSS/data/reciprocal_seam_v4/collective-runs.json), with the
manifest SHA-256 of every run.

## Ids

- **Group id** = 3 × (lowest native offset among the member homes) +
  (slot of that home's strict contact). Rows of the cut increase with
  the native offset, so this is also the first seam in row order. It
  follows the convention of the footprint ids, and the v3 cuts give
  the same ids.
- **Topology** and **pattern** numbers belong to one build. Cite them
  with the SHA-256 of `collective.json`.
- Members are listed in the canonical home order of their topology.
  A contact is cited by the native offset and slot of one end.

## Files

`docs/LSS/data/reciprocal_seam_v4/`

- `collective.json` holds the census, the baseline recounted from the
  projection, the shapes, topologies (graph, layout, representative,
  readings), the linked pairs inside larger groups, the footprint
  classes of the members and the evidence levels.
- `collective-patterns.json` holds the 15,979 labelled patterns:
  count, one letter per home (A double → −e, B double → 0,
  C vacancy → −e, D vacancy → 0) and one bit per bridge end.
- `collective/groups-NN.bin.gz` list every group of three or more by
  topology, pattern and id: a 24-byte record of readings, 255 for an
  unread count and −128 for an unread charge, then the archive rows of
  its homes. `collective/homes-NN.bin.gz` map every member home offset
  to its group.

The browser reads a group's homes, their outward neighbours and the far
homes of neighbouring strict contacts from the public archive. It
checks each repair and bridge from both ends, that no member has
another bridge, to a member or to a repair outside the group, the
labels, the boundary flags and every reading except those of the
footprints (their number, and whether every member is a single-seam
footprint), which need the faces around the members.

## Reproduce

Run from this folder. `RUN` is a mounted run directory of the release
or of the v4 campaign, with `manifest.json` and `material/`.

```sh
RUN=/path/to/level202-r13952 WORK=/path/to/projection OUT=/path/to/groups
python project.py $RUN $WORK                # projection and service ranks, hashed against the manifest
c++ -O3 -std=c++17 -o groups groups.cpp && mkdir -p $OUT && ./groups $WORK $OUT > $OUT/census.txt
python check_groups.py $WORK $OUT           # independent count with SciPy
python catalogue.py $WORK $OUT ../../docs/LSS/data/reciprocal_seam_v4
# project.py and groups on each v3 cut give V3_WORK and V3_OUT; the larger cut comes first
python compare_runs.py $WORK $OUT $V3_WORK $V3_OUT --json ../../docs/LSS/data/reciprocal_seam_v4/collective-runs.json
node ../../tools/verify-collective.mjs      # every file against the catalogue; --online reads the archive
```

`project.py` writes the projection of
`../reciprocal_seam_v4/weak_inputs.py` and the service ranks for any
run. On r13952 its projection equals that of `weak_inputs.py` byte for
byte. `groups.cpp` joins footprints with the face walk
of the footprint builder and repairs through bridges with a
union-find, and requires every bridge to be enrolled at both ends.
`check_groups.py` recounts repairs, bridges, groups, sizes, rings,
degrees, the partition, the bridge set and, group by group, the
boundary flags from the projection alone. From the enumerator's output
and the projection, `catalogue.py` recounts the published baseline of
the pair catalogue: 12,501,370 repairs, 1,220,408 bridges, all 112 pair
patterns of `weak.json`, the 453,432 bridges between single-seam
footprints in 56 patterns, their 4,641 openings with vacant neighbours
at both ends, and all 104 footprint classes. Both ends of every bridge
must agree on its rank and load bits, and the ranks must order each
bridge against its two repairs as the load bits do. Both ends of every
repair in a group must agree on its rank. It classifies the topologies
by exact graph isomorphism.
`verify-collective.mjs` checks the files of one build against each
other and against `weak.json` and `directory.json`. Its online tier
reads five groups from the archive and requires two forged groups to
be refused.

## What the observers can test

The group preparation download retains the archived connection. Its `follow_up` lists the measured first report on observer 0’s own clock for each member, separately from a calculation on fresh copies with the exterior fixed. On each copy visit the retained contacts once in their agreed order without an intermediate mark. Compare the resulting charges with a release of the constituent repairs separately. Test the two specified incoming field settings, 0 and −1.

* [Count the negative singles on each original repair](https://github.com/FloatingPragma/observer-patch-holography/blob/f631a791cd8f2e81352e6febd675ab7f4b7f97ae/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/member_correlation.md). On 134,242 of 134,809 closed trees the terminal counts cannot be independent. On the remaining 567 the first sweep gives independent counts. A classical exchange model gives the same first-sweep probabilities. Neither binding nor coherence follows.
* [Ask every original negative holder whether it holds a negative single again](https://github.com/FloatingPragma/observer-patch-holography/blob/f631a791cd8f2e81352e6febd675ab7f4b7f97ae/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/group_return.md). The probability of all yes answers changes with the bridges in 103,742 of those trees. A change is absent in 30,500 further cases where the first test detects a correlation. One probability gives a sharp lower bound on the mean excitation above the lowest mode in radians per sweep. [Neutral vacancy controls](https://github.com/FloatingPragma/observer-patch-holography/blob/f631a791cd8f2e81352e6febd675ab7f4b7f97ae/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/neutral_control.md) show why a price per particle remains unidentified.
* Isolate only the reported fragment on the 23 open trees. For 4,698 groups with loops, report the extremes over connected tree cuts retaining all strict contacts. The full group correlation is null on both of these classes, meaning untested. The registered release requires a tree.
* [Member dates](https://github.com/FloatingPragma/observer-patch-holography/blob/f631a791cd8f2e81352e6febd675ab7f4b7f97ae/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/collective_index.md) constrain a proposed static clock ratio separately at each hypothetical centre. Unheard dates remain null. Exact optical interpretation of every dependency and miss can [fail with two more home reports](https://github.com/FloatingPragma/observer-patch-holography/blob/f631a791cd8f2e81352e6febd675ab7f4b7f97ae/model/candidate_laws/reciprocal_seam_v4/openwave/row_27/shell_ray.md). The dates cannot weigh these groups. The [volume and clock test](https://github.com/FloatingPragma/observer-patch-holography/blob/f631a791cd8f2e81352e6febd675ab7f4b7f97ae/model/candidate_laws/reciprocal_seam_v4/openwave/row_26/lapse_volume.md) requires additional independent measurements.

Run the builder from the Collider root with the adjacent research repository at `f631a791cd8f2e81352e6febd675ab7f4b7f97ae`. The verifier checks every member position and date against the combined digest, recounts the charge and correlation tables, enumerates the tree cuts and checks each return panel. The versioned files are [the measurement table](../../docs/LSS/data/reciprocal_seam_v4/collective-measures.json) and its compact pages.

~~~sh
python3 -B science/collective/measurements.py ../reverse-engineering-reality
node tools/data-receipts.mjs --write
node tools/verify-collective-measures.mjs
~~~

## Charge of the immediate neighbourhood

Take n strict repairs, c independent cycles and every distinct immediate neighbour. The 2n homes each have three ports. At least n strict and n−1+c quiet internal links use two ports apiece. At most 2n+2−2c distinct exterior neighbours remain. The [charge table](https://github.com/FloatingPragma/observer-patch-holography/blob/f631a791cd8f2e81352e6febd675ab7f4b7f97ae/model/candidate_laws/reciprocal_seam/electric.py) and the [archive checks](../../docs/LSS/v4-archive.js) give −3 thirds per strict repair and at most +1 third per neighbouring home. Thus in thirds of e

    Q ≤ −3n + 2n + 2 − 2c = 2 − n − 2c.

For n≥3 this is strictly negative. A −e answer requires n+2c≤5. The 139,507 known totals include 2,565 such readings for three repairs without a cycle, 42 for three with one cycle and 24 for four without a cycle. The other 23 groups have unread neighbours. Of those 2,631 regions at −e, 2,578 have a correlated interior on the separate charge test. Those neighbours are held outside the release. The experiment cannot say they move with the group. The count excludes a neutral or positive sum on this particular aperture. It establishes no particle assignment, and leaves wider charge comparisons open.

Persistence, unconfined motion, the cost of separation and particle identity need their own comparisons. Holding or opening more neighbours and following the same excitation on the named clocks would address different questions.

Not yet built: links through an intermediate observer (extended
groups).
