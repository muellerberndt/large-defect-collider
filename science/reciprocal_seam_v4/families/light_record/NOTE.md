# Does a home's own record show the arrival of light on a small sphere?

15 December 2026 · law `reciprocal_seam_v4` with the declared face step, quantization (κ = 18) and vacuum · complete spheres of Levels 1 and 3, release `20261203-electric-seams-v1`, seed 2026120113, manifests `af8af2c4…` and `3d219cfc…`

**What this tests.** 2a · observer measurements: each home of a group records whether it holds the lower, on fresh copies. The groups stand as the archive left them. No level is prepared and no instrument reads one. Questions 1 (substrate) and 2b (consensus) are not tested.

**Result.** The record changes, and the change is no evidence for light. At all 13 pairs of groups on Level 1 a home holds the lower more or less often, by .091 to .354 within 200 counts, when the other group is released than when it is held. The same record also changes by .005 to .142 when the lower of the other group only rests at another of its three homes and nothing is sent. That is between 3% and 88% of the change after a release. On a sphere of 27 faces this record does not tell the two effects apart. On the Level 202 slice [they separate](../quantum_flight/NOTE.md).

**Score.** Unchanged.

## Readings

| Reading, calculated on copies of Level 1 | |
|---|---:|
| Natural groups, pairs that share no home and no contact | 6, 13 |
| Largest change of a home's record, other group released against held | .091 to .354, at counts 122 to 199 |
| The same within 60 counts | .038 to .093 |
| First count with a change of .01 | 8 to 36 |
| Largest change before the first possible count | 3 × 10⁻⁹ |
| Copies per arm for three standard errors, at the count of the largest change | 32 to 531 |
| Change when the other lower only rests elsewhere | .005 to .142, within 60 counts .002 to .055 |
| Level 3, three pairs, 60 counts, at most four quanta | .006 to .019 |

## Construction

A natural group is three homes in a row on two contacts between two faces each. Its settled labels are one lower single (−3) and two equal neutral homes. Level 1 has six. At count zero the lower sits at the home where it settled, and the field is in its declared vacuum around the static field of all archived charges. A uniform background balances the total on the closed sphere. The exchange of the group and the declared face step run in one count, as in [one quantum between two groups](../one_quantum/NOTE.md). That joint step is supplied. All other homes hold their archived labels, which is a supplied restriction.

The calculation allows at most five quanta on Level 1. The largest changes move by up to 91% from two to three quanta, 25% from three to four and 5.6% from four to five.

## Criteria fixed before the runs

[METHOD.md](METHOD.md) was fixed before the first run.

| Criterion | Reading | Verdict |
|---|---|---|
| R1, change of at least .05 on half of the Level 1 pairs | 13 of 13 | holds |
| R2, change of at least .01 on a Level 3 pair | .19 at two quanta, but half of the probability is lost there; .019 at four quanta within 60 counts | not decided over 200 counts |
| R3, nothing before the first possible count | 3 × 10⁻⁹, falling at least 22 times from two to three quanta | holds |
| R4, change of at most 20% between two and three quanta | up to 91% | **fails** |
| R5, the same with another reference field | 13 of 13 | holds |
| R6, two receivers together less often than half of chance, by their own records | 3.3 times as often as chance | **fails** |
| R6b, a coherent wave read the same way gives at least .9 | 1.04 | holds |
| R7, no change without the magnetic half of the face step | exact | holds |

R6 is the reading that would tell one quantum from a classical wave. A home's own record does not do that here. The criteria asked for no control with a resting charge, and that omission is why R1 alone shows nothing about light. The control was added after the runs.

## Independent audit

A second program, written from the definitions, repeats three pairs. At two to four quanta the two programs differ by at most .0013 over the whole run, and at five quanta their largest changes agree to .0001. The audit found the effect of a resting charge on these pairs, and `static_control.py` then measured it on all 13. [audit/audit.json](audit/audit.json) holds the tallies. The audit also corrected two arguments written beforehand ([ARGUMENTS.md](audit/ARGUMENTS.md)):

- **The joint step is unique only inside an assumed class.** Each contact must act on its two homes and its own electric reading alone, and the count must be one product of contact factors and face factors. A phase from a neighbouring face, or a price per home, also meets both registered limits. They change the readings by up to .069 and .35.
- **A ratio of field strengths does not count polarizations.** For a three-dimensional wave with two polarizations, the power along the wavevector over the power across it is 1 − (ck/ω)² in a plane cut. A conserved current in two space dimensions gives the same ratio with no third direction.

## What stays open

A registered rule for the exchange next to closed faces, two directions of polarization, and one speed that observers agree on by their own clocks.

## How to reproduce

    sh run_level1.sh OBSERVATIONS PARTS 4
    python -B evaluate.py PARTS RESULT.json
    python -B static_control.py OBSERVATIONS CONTROL.json

OBSERVATIONS is the folder of that name in the release. The engine is `../one_quantum`. `reduced.py` makes the Level 3 runs at three and four quanta. The import path of the engine was set for this folder after the runs. [light_record.json](light_record.json) holds the results, with the control under `resting_charge`.
