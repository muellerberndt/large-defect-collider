# Does light change the entropy of a contact?

15 December 2026 · law `reciprocal_seam_v4`, declared face step (c2, c3), quantization with κ = 18 (c4) and vacuum (c5) · charts around the two archived sources of the [delayed signal](../photon_field/NOTE.md) on the Level 202 cut `level202-r13952`, manifest SHA-256 `da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`

**What this tests.** Level 1, read by no observer: the state of one contact in the declared quantized field, on prepared copies. A contact has two variables there, its electric reading and half the difference of the circulations on its two sides. No home of the run holds a circulation, and no archived record holds an entropy, so nothing here is a reading at level 2a or a comparison at 2b. The alignment of the counts, the vacuum, the quantization and the preparations are declared or supplied.

**Question.** Is light the signal that carries no entropy? Two accounts were written down before the run.

- **A.** A light signal leaves the entropy of a contact unchanged, and the same signal in a field with a rest frequency does not.
- **B.** The change says what is left unsaid about the signal. It depends on the preparation (a pulse of known sign, a pulse of unknown sign, one quantum) and not on whether the field has a rest frequency.

**Result.** B. A pulse of known sign changes the entropy of no contact. A pulse of unknown sign changes it by up to .38 nats and a single quantum by up to .31. A field with a supplied rest frequency gives the same pattern. A resting charge changes nothing either, so a zero change is no mark of light.

## Readings

Largest change over 40 counts and 18 contacts: for each source the published receiver and one contact on each of the rings 1 to 8, the one with the strongest response. Entropies in nats. A write is one third of e on the source contact. It has a part with circulation, which travels and is called the pulse here, and a part without, which stays as the field of a resting charge.

| Signal | Declared field | Field with a supplied rest frequency |
|---|---:|---:|
| Pulse of known sign, one write | below 10⁻¹⁵ | below 10⁻¹⁵ |
| Pulse of known sign, 18 writes | below 10⁻¹⁵ | below 10⁻¹⁵ |
| Pulse of unknown sign, 18 writes | .376 | .356 |
| One quantum with the profile of the write | .306 | .340 |
| Resting charge (the part of the write without circulation) | below 10⁻¹⁵ | below 10⁻¹⁵ |
| Reader control: .1 thermal quanta per mode | .206 to .309 | .205 to .312 |

At the published receivers the pulse of unknown sign gives .174 and .258 and the single quantum .134 and .203. The change for an unknown sign measures the missing sign and grows with the pulse: at the first receiver one write gives 7.5 × 10⁻⁴, and no pulse gives more than ln 2. The whole write of unknown sign, both parts together, gives .274 there for 18 writes.

**Modular charge.** This is the change of the mean of minus the logarithm of the contact's vacuum state. The pulse of one write raises it by at most .0021, the resting charge by at most .00013, and one quantum by at most .42. A pulse of known sign therefore moves the modular charge and not the entropy.

**Why the known pulse gives zero.** A write displaces the field, and a displacement is a unitary operation on the contact's own pair of readings. It moves the mean values and keeps every eigenvalue of the state. The zero holds for every linear field step, with or without a rest frequency, for light and for a resting charge, and for any set of contacts.

**Whole patch.** On growing discs of faces around the receiver one quantum changes the second Rényi entropy by up to .693, the logarithm of two, and on the whole patch by zero to 10⁻¹³. That last zero holds by construction: the exterior is held fixed, so the patch is the whole system, and every preparation of it is pure.

**Protection.** After the write the sum of the three outward changes stays zero at every home to 10⁻¹⁵. A single write leaves a mean of .0045 quanta. With a second write of the same size on the source contact of window 0 the mean is .0182 when it follows at once, .0038 four counts later and .0129 seven counts later, so the number of quanta is not protected.

## Criteria

[METHOD.md](METHOD.md) fixed the criteria before the first run, with one revision stated there. E1 (known pulse) and E2 (unknown sign and one quantum) hold on both fields at all 18 contacts and exclude account A on this domain. E3 (whole patch), E4 (resting charge) and E5 (protection) hold. The wrong vacuum (κ doubled in the state) breaks the purity: the patch entropy is 602 and 665 nats against zero. The lowest frequencies are .075 and .071 for the declared field and .214 and .213 with the supplied rest term, above its bound of .2003.

A second calculation with no shared code but the chart reader, [check_light_entropy.py](check_light_entropy.py), builds the vacuum from the step matrix itself and the contact's state from its characteristic function on a grid. Its output is in [check_output.txt](check_output.txt).

## Independent audit

A third calculation builds the field on its own code and reads the first receiver from density matrices in a number basis. It agrees to 10⁻¹⁴ on the vacuum entropy (.0585708), the known pulse, the pulse of unknown sign (.17400) and the modular charges of the pulse and of the resting charge. It does not repeat the single quantum, the field with a rest frequency or the second source; those rest on the two calculations above. Its program is [entropy_audit.py](../signal_limit/audit/entropy_audit.py). The audit corrected two points: these entropies belong to level 1, and the pulse is the part of the write with circulation.

## What stays open

- The vacuum and the quantization are declared. No record of the run measures them.
- The preparation of one quantum is supplied. A released group that gives one up is calculated in [One quantum between two groups](../one_quantum/NOTE.md).
- Nothing here relates an entropy to a range, a clock or an area.

## How to reproduce

    python -B light_entropy.py ../photon_field CUT light_entropy.json
    python -B check_light_entropy.py ../photon_field CUT light_entropy.json

CUT is the folder `level202-r13952` of campaign `20261213-v4-r13952-01`. [light_entropy.json](light_entropy.json) holds every reading with the digest of the script.
