# One quantum across the archived slice: method

15 December 2026 · law `reciprocal_seam_v4` · cut `level202-r13952` · release `20261203-electric-seams-v1` · shot 0

## Question

One group of homes gives up one quantum of the declared field. Do other groups of the archived Level 202 slice take it up, later the farther away they are? Does their reading vanish when the field between the two groups is cut?

**What this tests.** Level 1, the substrate: how far one quantum of the declared field has come after a number of counts, a reading of the calculation that no observer makes. Level 2a, observer measurements: the records of a second group of homes on prepared copies. Level 2b is not tested: both groups use the declared count, and no clock comparison is made.

## Pieces and their standing

| Piece | Standing |
|---|---|
| Contacts, agreed priorities, settled labels and faces of the two regions | read from the archive |
| Exchange of two homes with its electric price | registered law, defined on trees |
| Field step on the faces, vacuum, quantization κ = 18 and step 1/3 | declared |
| Exchange and field step run together in one count | supplied |
| Copies with one group prepared in its upper or lower level, and the instrument that reads a level | supplied |
| A home's own record, "I hold the lower" | native |
| All other homes of the region hold their archived labels | supplied restriction |

The calculation is a prediction for prepared copies. No run of the law has made it.

## Regions

Distances are in face spacings: the plane distance between the middle homes of two groups, where neighbouring hexagons of the development are one spacing apart. Each region is a disc of 79 or 81 rings of faces, about 150 spacings in radius. A wave that returns from the rim reaches a group within 41 spacings of the source after count 400 at the earliest, and the runs end at count 360.

* **Trial region**, around observer 0 (contact 1597151118–1597151106, 50,646 faces). It set the choices below.
* **Held-out region**, around the contact 1358954742–1358954748 of the first published delayed signal (51,550 faces). Its faces, contacts and labels were exported and counted before this method was fixed. No level, wave or run was calculated on it.

## Groups

A natural group is a path of three homes over two contacts with different agreed priorities, each contact between two different faces, whose archived settled labels are one lower single and two equal neutral homes (two vacancies or two uppers). The lower moves among the three homes. The group has three levels. It qualifies when its two steps down lie in the band of the field.

* **Source**: the qualifying group whose middle home is nearest to the centre of the region.
* **Receivers**: `aim.py` runs the source alone and follows its one-quantum wave. For every natural group it sums, to first order, the amplitude to step from the lower to the upper level. The line shift and width of the source stand in for those of the group. In each shell at 8, 16, 24, 32 and 40 spacings (±1) the three groups with the largest first-order reception are the receivers. They share no home with each other, and none of their homes is a home of the source or its neighbour.

This choice points the receivers at the source, as an antenna is pointed. It does not use the full runs.

## Calculation

`flight.py` runs the three homes of each group together with the quantized field. The field of a region with about 50,000 faces enters through the block Krylov space of the contacts of the groups (230 steps). Over 360 counts the operators of these contacts span about 265 field patterns above 10⁻⁴ of the largest. The state holds at most two quanta in these patterns.

Four runs per receiver: the source prepared in its upper level (*u*) or its lower level (*l*), each with the field as it is and with the field cut. In the cut runs each group has its own copy of the field, and neither group enters the static field of the other.

For the chance P of the receiver's upper level, divided by the probability that the truncated calculation keeps,

* S(n) = P(u) − P(l) after count n,
* S_cut(n) is the same for the cut runs. Its exact value is zero, so it shows the error of the truncation,
* X(n) = S(n) − S_cut(n) is the signal,
* the start is the count at which X reaches one tenth of its largest value within 360 counts.

The same differences are formed for the three records "I hold the lower" of the receiver's homes.

## Criteria for the held-out region

1. **Emission.** After 360 counts the source prepared in its upper level has left it (chance at most .05) and the field holds exactly one quantum with chance at least .90. With the source prepared in its lower level that chance is at most .05.
2. **Reception.** X reaches at least .003 and at least five times the largest |S_cut| at 12 or more of the 15 receivers.
3. **Not before light.** At every receiver |X| stays below 10⁻⁴ up to count d/.522, where .522 spacings per count is the fastest published speed of long waves on the archived slice.
4. **Later when farther.** The start has a rank correlation of at least .6 with distance over the 15 receivers. In the first-order map, over all natural groups within 48 spacings, a straight line through the starts rises by 2.5 to 4.5 counts per spacing.
5. **Map.** The curve X(n) and the first-order curve of the same receiver have a correlation of at least .8 at 12 or more receivers.
6. **Static control.** With the source's lower held at each of its three homes in turn, and no quantum released, the chance of the receiver's upper level varies by at most one twentieth of the largest X of that receiver.
7. **Cutoff.** At the receiver with the largest first-order reception in the first and in the second shell, three quanta in place of two change X by at most 15% of its largest value within 200 counts.
8. **One or the other.** With both receivers of criterion 7 present for 300 counts, the chance that both read the upper level is at most half the product of their single chances, at the count where that product is largest (read every 20 counts). With the field cut the two differ by at most 1% of that product. A classical wave of fixed strength gives the product.

A criterion that fails is reported as failed. Own records are reported with the number of copies per arm that five standard errors need. They carry no criterion, because the truncation error of their difference is larger than that of the level.

## What the trial region gave

Two receivers per shell, ten in all. The source gives its quantum to the field with a half-time of 37 counts, and after 360 counts the field holds exactly one quantum with chance .990. X rises to between .0045 and .097, and |S_cut| stays below .0009. Before light can arrive |X| is below 4 × 10⁻⁶. The starts have a rank correlation of .88 with distance, and over 1,190 groups the first-order starts rise by 3.2 counts per spacing. Nine of ten curves correlate with the first-order curve above .8. The static control moves the level by at most .15% of the signal. Three quanta change X by 4.4% and 4.7%. Two receivers read their upper level together .15 times as often as chance.

On a fully linked hexagonal sheet (`uniform.py`, a construction, no archive) the mean distance of the quantum from a group of the same shape grows by .32 spacings per count between counts 200 and 240, against .11 in the trial region. The merged faces of the archived wiring scatter it.

The limits above were set with these numbers in view and left wide enough for the third receiver of each shell. They do not change after the first run on the held-out region.

## What the result can and cannot show

A pass shows that the supplied joint step, on the archived wiring, carries one quantum from one group to others at a distance. It leaves open whether the registered law contains that joint step, whether the signal has a second direction of polarization, and whether observers agree on its speed by their own clocks.
