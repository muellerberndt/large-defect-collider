# The homes as they stand: method of the second test

15 December 2026 · law `reciprocal_seam_v4` · cut `level202-r13952` · release `20261203-electric-seams-v1` · shot 0

## Question

The first test ([METHOD.md](METHOD.md)) prepares the source in a level and reads the level of the receiver with a supplied instrument. Here both pieces are gone. Source and receiver stand as the archive left them, each with its lower at the home where it settled. Does the own record of a home of the receiver, "I hold the lower", change when the source is released? Does the change come with the field or from the resting charge?

**What this tests.** 2a · observer measurements: a home's own record on fresh copies, source released against source held. 1 · substrate: the split into a part that comes with the field and a static part, which no observer reads. 2b is not tested.

## Pieces and their standing

| Piece | Standing |
|---|---|
| Contacts, agreed priorities, settled labels, the home of each lower, faces | read from the archive |
| Field step on the faces, vacuum, quantization κ = 18 and step 1/3 | declared |
| Exchange with its electric price | registered on trees, used here next to closed faces |
| Exchange and field step in one count | supplied |
| Both groups released at the same count, all other homes held at their archived labels | supplied restriction |
| A home's record "I hold the lower" | native |

The calculation is a prediction for prepared copies. No run of the law has made it.

## Arms and links

P(h; n) is the chance that home h of the receiver holds the lower after count n. The arms are *released* (R: source and receiver released together) and *held* (H: the source stays at its home). Each arm is calculated with three links between the groups:

* **full**: the groups share the field, and each lower enters the static field of the other group,
* **static**: each group has its own copy of the field, and the static field stays shared,
* **none**: neither is shared, so the receiver cannot depend on the source.

From these follow

* light part L = (R − H)full − (R − H)static,
* static part C = (R − H)static − (R − H)none,
* zero (R − H)none, which is exactly zero in an uncut calculation and shows the error of the cutoff.

An observer compares the arms R and H of the full link. The split into L and C belongs to the calculation.

The runs last 240 counts and allow two quanta in the field. The released arms with the full and the static link are repeated with three quanta. The two held arms agree to 10⁻⁸, so L is the difference of these two released arms. Every chance is divided by the probability that the calculation keeps.

## Regions and groups

* **Trial region**: the first region of METHOD.md with its source and, in the shells at 8, 16, 24 and 32 face spacings, the receiver with the largest first-order reception.
* **Second region**: the held-out region of METHOD.md, with a new source. Groups give up a quantum at very different speeds: the widths of the 32 groups nearest to the two centres run from .006 to .034 per count. The first source of this region was one of the slow ones (.009 in this reading). The new source is the qualifying group nearest to the centre whose width is at least .02 (`aim_settled.py`). The receivers are chosen as before, one per shell at 8, 16, 24 and 32.

Known of the second region when this file was fixed: the results of the first test there, the widths of its 16 groups nearest to the centre, and the levels that its settled homes occupy. No run with a settled start had been made there.

## What the trial region gave

Four receivers at 8.2, 15.1, 24.6 and 32.6 spacings. The largest L over the three homes of the receiver is .068, .017, .009 and .011 with two quanta and .052, .015, .0085 and .010 with three. The largest change from two to three quanta at any count is .023, .0039, .0015 and .0012. The static part stays below .0021, .0009, .0002 and .0001. With three quanta L passes a tenth of its largest value at counts 44, 51, 75 and 85. Before long waves could arrive it stays below 3 × 10⁻⁴, and the static part has that size there too. After 240 counts the calculation keeps .60 to .77 of the probability with three quanta.

The difference (R − H)none reaches .04 to .06 with two quanta. Releasing the source uses up part of the two quanta that the calculation allows, with no link at all. L compares two released arms and does not contain this error. The comparison of two and three quanta shows what is left of it.

## Criteria for the second region

L is read with three quanta in the released arms.

1. **The record answers.** The largest L is at least .003 at three or more of the four receivers.
2. **It comes with the field.** At every receiver counted in 1 the largest L is at least five times the largest static part.
3. **Not before light.** At every receiver |L| is at most 10⁻³ up to count d/.522, with .522 spacings per count the fastest published speed of long waves on the archived slice.
4. **Later when farther.** The counts at which L passes a tenth of its largest value have a rank correlation of at least .8 with distance. With four receivers this allows one exchange of neighbours.
5. **Cutoff.** At every receiver counted in 1 the largest change of L from two to three quanta, at any count, is at most half of the largest L.

The limits were set with the numbers of the trial region in view. They do not change after the first run on the second region. `evaluate_settled.py` holds them.

A criterion that fails is reported as failed.

## What the result can and cannot show

A pass shows that in the supplied joint step, on the archived wiring and with the archived homes, a home's own record answers to a group it shares no contact with, through the field. It leaves open whether the registered law contains that joint step, whether the signal comes one quantum at a time, whether it has a second direction of polarization, and whether observers agree on its speed by their own clocks.
