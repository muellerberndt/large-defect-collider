# How much of an observer's history does the Level 202 cut hold? Method

Fixed on 15 December 2026 before the script of this folder was run. The census table of the v4 catalogue had been
read before, and three of its ratios had been worked out by hand (the abstained fraction, the moving share of the
strict comparisons and the shares of the transfers between two held singles). No other statistic below had been
computed.

## The hypothesis under investigation

Stated on 15 December 2026 as a hypothesis to investigate, not as a result.

- **H1 · extent.** The archived Level 202 records are the first records of the holders in the cut, a minute part of
  the history that the registered renewal writes on the full sphere.
- **H2 · target.** The excitations that observers reconstruct from these records are therefore to be compared with
  what can be measured about the earliest state of our universe, and the low-energy particle table is the wrong
  target for these records.

Two premises are kept apart from the records. A statement in seconds uses the declared clock convention c6 of the
specification (one committed record of an observer is one tick of its clock, one Planck time). A statement about an
epoch of our universe needs a correspondence between a holder's record count and the cosmic time of comoving
clocks. No record of the archive supplies that correspondence, and the specification names no common time origin.

## Sources

- Catalogue tables of the simulator repository: `docs/LSS/data/reciprocal_seam_v4/census.json`, `runs.json`,
  `beat.json` (run `level202-r13952`, release `20261203-electric-seams-v1`, manifest SHA-256
  `da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`).
- The census producer `science/reciprocal_seam_v4/census.cpp` for what each count means.
- The specification of the parent law (preparation: sharp home loads zero, one and two with probabilities 1/7, 5/7
  and 1/7; a single load carries a five-level code; each endpoint enrols each gateway with probability 15/16;
  electric readings (0, 1, 1, 1, 0, −3, −3) in thirds on the vacancy, three colours, upper, lower and the double) and
  the note on the window of observer 0 of the v4 research folder.

## Questions, readings and criteria

**E1 · Extent (arithmetic on published receipts; 2b for the bracket window).** Records of each stored receiver
(`runs.json`), the window in which all seven stored receivers can bracket each other's events (2,781 intervals, from
the research note), reporting owners against the owners of a Level 202 sphere (20·4^202), and 13,952 records against
the seal count. The complete spheres of Levels 8, 10 and 13 seal at 6·2^8, 6·2^10 and 6·2^13; the value 6·2^202 for
Level 202 extends that relation to a sphere that has not been run and is marked as an extrapolation. Seconds are
given only under c6.

**E2 · What kind of record (documentary).** From the producer: which fields each census class reads, and whether
any class reads a record later than the booked terminal comparison of the one primary settlement.

**E3 · Is the census the declared preparation? (level 1, archived counts).** If every home state of the preparation
is drawn independently, with the five levels of a single equally likely, the specification predicts:

- E3a: abstained comparisons / all internal comparisons = 1 − (15/16)² = 31/256.
- E3b: strict comparisons that write a nonzero electric transfer / strict comparisons = 1/2.
- E3c: signed transfers of a booked exchange between two held singles, in thirds from −4 to +4, in the proportions
  (3, 1, 0, 3, 11, 3, 0, 1, 3)/25.
- E3d: signed transfers between a held single and a home that holds no single, in the proportions
  (3, 1, 0, 3, 2, 0, 0, 1, 0)/10 (vacancy and double equally likely as the receiver).
- E3e: a formed stock returned to its partner: transfers −3 and +3 equally frequent.
- E3f: a formed stock sent to a third home: +1 as frequent as +4, and −3 as frequent as +3 (the preparation and the
  strict write are unchanged when vacancy is exchanged with double and upper with lower).
- E3g: third receipts with a lower marker as frequent as with an upper marker.
- E3h: the 157 trial settings equally frequent.

Tests: a two-sided normal test for a binomial share, Pearson's chi-square for a distribution. Criterion: if every
p-value is above 0.001 the reading is "the archived ratios are those of the declared preparation within sampling
error". A p-value below 0.001 is reported as a deviation and traced before any conclusion. This is a check of a
declared piece on archived records. It carries no evidence for a particle reading.

**E4 · Resolution of an asymmetry (level 1).** For each pair of conjugate counts (n₊, n₋) of E3c to E3g: the
asymmetry A = (n₊ − n₋)/(n₊ + n₋) and its standard error (n₊ + n₋)^(−1/2). Reading: the smallest asymmetry the
archive could resolve at three standard errors, and the number of paired records a comparison with a target
asymmetry A* would need, 9/A*². Criterion: an asymmetry is called resolved only above three standard errors.

**E5 · Resolution of a frequency (2a).** A holder with T records resolves frequency differences down to 2π/T radians
per record. Computed for T = 13,952 and T = 2,781 and compared with the twelve published stationary lines
(`beat.json`, radians per two counts) and with the smallest published difference of two lines. Reading: which
published lines a history of that length could separate. No criterion (arithmetic).

**E6 · Targets (comparison table).** A list, fixed here, of facts measured about the earliest state of our universe,
each with its source, and for each the reading of the registered law that would be compared and its status: declared
(the specification fixes it), read on archived records, read on prepared copies, not read, or no reader yet.

1. Neutrality of ordinary matter (sum of proton and electron charge).
2. The matter–antimatter asymmetry (baryon-to-photon ratio).
3. Thermal equilibrium of the early state (blackbody spectrum of the background radiation).
4. The spectrum of primordial fluctuations (amplitude and tilt).
5. Spatial flatness.
6. The number of light species.
7. The ratio of the weak and electric couplings at low energy, with the value at equal couplings on a five-level
   multiplet as the value of the declared code (an extrapolation, no measurement of the earliest state).

Reading of E6: for how many targets a comparison is possible on the archive, and for how many of those the reading of
the law is fixed by a declared piece.

## What would count against the hypothesis

- H1 fails if a census class reads records later than the one settlement (E2), or if a stored receiver holds many
  more records than the cut radius (E1).
- H2 has no test on this archive unless E6 finds a target whose reading is not declared and lies within the
  resolutions of E4 and E5. If there is none, the reading is "no comparison with the earliest state can be carried by
  this archive beyond its declared pieces", and the note lists the smallest measurements that could carry one.

## Wording

Counts and records are not called time. Frequencies stay in radians per record or per count. A null excludes one
reader on one preparation.
