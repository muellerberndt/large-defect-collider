# What do the neighbouring charges tell us?

14 December 2026 · [Protocol fixed before the scan](REGIONS_PLAN.md) · [Readings and controls](../../docs/LSS/data/reciprocal_seam_v4/regions.json) · [Quarks](https://ldc.floatingpragma.ai/v4/particles-quarks.html#v4-regional-charges) · [Positive leptons](https://ldc.floatingpragma.ai/v4/particles-leptons.html#v4-positive-region)

**The charges occur in the archive. A single carrier is still open.** On the
[Markers](MARKERS.md) cut (radius 13,952, campaign `20261213-v4-r13952-01`,
release `20261203-electric-seams-v1`, seed 2026120202, electric shot zero,
manifest SHA-256 `da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`),
H and A report a strict repair. Follow quiet contacts out from A to held
singles B and C. Where available take one more step to D. The two ends
of every link agree on the contact. Compare the **settled charges** in
the local records. These are distinct from changes on the link and from
the initial loads that reach observer 0.

| Dense rows | A–B–C paths | B,C both positive with A negative | Same with A neutral | A–B–C–D paths | B,C,D all positive |
|---|---:|---:|---:|---:|---:|
| 0–65,535 | 9,070 | 1,602 | 1,747 | 11,558 | 2,550 |
| 295,974,993–296,040,528 | 4,504 | 794 | 854 | 5,677 | 1,238 |
| Both, shifted control | 13,574 | 2,416 | 2,501 | 17,235 | 3,650 |

For example A, B and C at 1358954536, 1358954539 and 1358954537 report
−3, +1 and +1 in thirds of e. B+C gives +2, A+B gives −2, and A+B+C
gives −1. The control with neutral A removes the negative contribution.
At 1358954519, 1358954517 and 1358954525, B+C+D gives +3. The download
includes the exact rows, slots, ports, signs, fingerprints and a failed
pair and triple for each window. The 13,574 paths and 17,235 extensions
overlap. No individual particle count follows.

## How distinctive are the sums?

Hold the contacts fixed. Replace each retained charge with the preceding
retained charge in the window, wrapping at the start. Pairs give +2 on
36.81% of the original paths and 36.22% after this shift. The corresponding
positive triples give 21.98% and 21.18%. Independent sharp draws with
positive probability 3/5 give 36% and 21.6%. These controls reproduce
the signatures. We make no significance or independence claim. Under
the [scoring rule](../electric_catalogue/RANKING.md), an addressed
charge-compatible region earns one Source point. Removing Primary settlement
returns all four new groups from 1/5 (dense rank 3) to 0/5. Removing any
one other design keeps their point. The download recomputes every rank.

A single booked transfer carries only one contribution. It cannot identify a
joint receiver here. A +e region could also be three unrelated positives or a
positive composite. There is no weak current or spin measurement on it.
For the +e/3,+e/3 pair, the [isolated comparison](../../docs/LSS/v4-energy.js)
allows either zero or π/4 radians above its minimum depending on the colour
preparation. These readings do not select either alternative. The 164,592
release triples have a vacancy where this comparison needs a held single.
Their relative energies and return rates cannot assign these regions a mass.

## Reproduction

Use the observation directory named `level202-r13952` as SOURCE. The
[first reader](regions.py) begins at A. The [second](check_regions.py)
begins at C, derives held status from the loads and local decisions, and
reconstructs every settled charge from the initial charge and write.
The two agree on both complete path digests, every pattern and all witnesses.

~~~sh
s=science/reciprocal_seam_v4
file=$(mktemp)
python3 -B "$s/regions.py" "$SOURCE" "$file"
python3 -B "$s/check_regions.py" "$SOURCE" "$file"
cmp "$file" docs/LSS/data/reciprocal_seam_v4/regions.json
node docs/LSS/v4-particles-test.mjs
python3 -B docs/LSS/v4-particles-test.py
~~~
