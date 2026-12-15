# Do the strict repairs of the cut carry a pattern on large scales?

15 December 2026 · cut `level202-r13952` · release `20261203-electric-seams-v1` · seed 2026120202 · manifest SHA-256 `da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`

**What this tests.** Level 1: our tally of the archived records of all 292,008,385 reporting homes. No observer holds these totals, and no reading of level 2a or 2b is taken.

**No pattern is resolved beyond the neighbourhood of a repair.** In blocks of 4 to 1,048,576 homes the number of homes formed by strict repairs scatters like a sum of independent local events. On blocks of 4 to 4,096 homes fresh complete spheres settled by the registered rules scatter in the same way. A part with equal contrast on every scale, as the primordial fluctuations of our universe nearly have, is not resolved: its contrast per scale stays below .0024. The method, the criteria and the two possible readings were fixed before any row was read for this question ([BLOCKS_METHOD.md](BLOCKS_METHOD.md)).

## Readings

A block holds the 4^k homes that descend from one home of Level 202 − k, and it counts when its parent of 4^(k+1) homes reports completely, because the comparison uses all four siblings. (The method says that a block counts when its own 4^k homes report; both conditions depend on the geometry alone.) The power is the variance between sibling blocks divided by the mean count. The last column is the relative scatter of the count of formed homes between blocks of that size, √(power / mean count).

| k | Homes in a block | Parents | Formed homes, mean | Power, formed homes | Power, prepared vacancies and doubles | Relative scatter of the formed homes |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 4 | 18,240,497 | 0.343 | 1.2625 ± .0004 | .7141 ± .0001 | 1.92 |
| 2 | 16 | 4,557,945 | 1.370 | 1.4931 ± .0006 | .7140 ± .0003 | 1.04 |
| 3 | 64 | 1,138,397 | 5.480 | 1.6048 ± .0013 | .7129 ± .0005 | .541 |
| 4 | 256 | 283,837 | 21.92 | 1.6608 ± .0026 | .7141 ± .0011 | .275 |
| 5 | 1,024 | 70,633 | 87.68 | 1.6833 ± .0052 | .7098 ± .0022 | .139 |
| 6 | 4,096 | 17,496 | 350.7 | 1.699 ± .011 | .7154 ± .0045 | .0696 |
| 7 | 16,384 | 4,266 | 1,403 | 1.760 ± .022 | .7164 ± .0089 | .0354 |
| 8 | 65,536 | 1,014 | 5,612 | 1.726 ± .043 | .749 ± .019 | .0175 |
| 9 | 262,144 | 240 | 22,446 | 1.81 ± .10 | .756 ± .038 | .0090 |
| 10 | 1,048,576 | 47 | 89,780 | 1.77 ± .20 | .690 ± .076 | .0044 |

| Criterion fixed beforehand | Result | Holds |
|---|---|---|
| B1 · prepared vacancies and doubles have power 5/7 = .7143 at every scale | χ² = 17.68, 10 d.o.f., p = .061 | yes |
| B2 · formed homes at k = 1 … 6 agree with 120 complete Level 8 spheres settled by the registered rules | χ² = 6.87, 6 d.o.f., p = .33 | yes |
| B3 · the power approaches a constant as P − c·2^(−k), the form a correlation of finite range gives, over k = 3 … 10 | P = 1.716 ± .004, c = .888 ± .035, χ² = 7.71, 6 d.o.f., p = .26 | yes |
| B4 · a part with equal contrast on every scale | variance per scale (1.9 ± 1.9) × 10⁻⁶ | not resolved; bound 5.8 × 10⁻⁶, a contrast of .0024 |

The standard error of a power is the scatter of the parents' sums of squares divided by the mean count. On 150 further simulated Level 8 spheres it is 1.6 times too large at k = 1, 1.2 times at k = 2 and right from k = 3 within the 6% that 150 spheres resolve ([bound_checks.json](bound_checks.json)), so B2 is conservative at the two smallest scales.

The reading fixed for this outcome: **the strict repairs of the cut are scattered like independent local events at every block size read, as the registered rules give on independent draws, and no scale-invariant part is resolved.**

The power of the formed homes rises from 1.26 to 1.72 because a repair forms two neighbouring homes and keeps their other neighbours from repairing with them. Independent pairs that all lie inside their blocks would give 2, and the exclusion between neighbours lowers the value. Both effects reach a few links.

## Controls

- The prepared loads are drawn independently by declaration. Their power is 5/7 within errors at every scale, so the reader adds no pattern of its own (B1).
- 120 reference spheres settle to the same counts in a second algorithm, which repairs the locally highest pairs in rounds on a wiring built by the address recursion.
- Spheres with an enrolment of 3/4 in place of 15/16 fail B2 with χ² = 2,945, so the comparison can fail.
- A planted pattern with a variance of 5 × 10⁻⁵ per scale is returned as 4.8 × 10⁻⁵ on average over 12 trials and resolved in all of them. Without a planted pattern none of 12 trials passes three standard errors.
- The totals of 25,004,519 formed homes and 83,429,100 prepared vacancies and doubles equal the [second count of the archive](../../recount/README.md) and the shipped information table. Every byte read was compared with the manifest.

## What follows for the early-universe hypothesis, and what does not

The background radiation shows primordial fluctuations with nearly the same strength on every scale: a tilt of n_s = 0.965 ± 0.004 and an amplitude ln(10¹⁰ A_s) = 3.044 ± 0.014 (Planck Collaboration, Planck 2018 results VI. Cosmological parameters, Astron. Astrophys. 641, A6 (2020), doi:10.1051/0004-6361/201833910). The count of formed homes per patch has the opposite character. Beyond a few links it is white: its scatter falls with the square root of the number of homes, from 1.9 on 4 homes to .0044 on a million.

- This excludes one reader, the number of homes formed by strict repairs per patch, as the carrier of a pattern with equal contrast on every scale above .0024, on patches of 64 to 1,048,576 homes of this cut, seed and shot. The bound is max(A, 0) + 2 standard errors. In 200 simulated repetitions at the block structure of the cut it fell below a planted part of 5.8 × 10⁻⁶ in 6% and below one of 2 × 10⁻⁵ in 8.5%. A bound with 97.7% coverage takes 2.9 standard errors and lies near .0027.
- The bound lies far above the square root of the primordial amplitude, √A_s = 4.6 × 10⁻⁵, about fifty times smaller. No relation between that curvature amplitude and a contrast of the repair count is established; a part of that size would not show on this archive. The white scatter itself falls to that level only in patches of about 10¹⁰ homes, some 33 times the reporting homes of the cut.
- Nothing here concerns a sky. No record links patches of the screen with directions that an observer reconstructs. With such a link, some other record than this count would have to carry a nearly scale-invariant pattern.
- The prepared loads, the one map that observer 0's own journal holds, are white by declaration, and B1 reads them so.

## Reproduce

~~~sh
F=science/reciprocal_seam_v4/families/early_slice
python3 $F/blocks.py archive   "$OBSERVATIONS/level202-r13952" archive.json      # about five minutes
python3 $F/blocks.py reference reference.json 120 8
python3 $F/blocks.py read      archive.json reference.json blocks_rerun.json
cmp blocks_rerun.json $F/blocks.json
python3 $F/check_blocks.py "$OBSERVATIONS/level202-r13952"                       # 18 checks; 16 without the archive
python3 $F/bound_checks.py bound_checks_rerun.json                               # the error estimate and the coverage of the bound, no archive
~~~

`$OBSERVATIONS` is the observation directory of the release. [blocks.json](blocks.json) holds the exact integer sums of every scale, so each power, error and fit can be recomputed without the archive.
