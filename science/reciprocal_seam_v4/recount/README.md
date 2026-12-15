# A second count of the Level 202 archive

15 December 2026 · law `reciprocal_seam_v4` · release `20261203-electric-seams-v1` · run `level202-r13952`, seed 2026120202, shot 0 · manifest SHA-256 `da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`

**What this checks.** Level 1, our tally of the homes' own records in the archived history. The base tables of the [excitation catalogue](https://ldc.floatingpragma.ai/v4/catalogue.html) were built by [`census.cpp`](../census.cpp), the [information](../information) builders and the research repository's own census. [`full_recount.py`](full_recount.py) was written apart from them, from the format of the archive, and shares no code with them. It reads all 296,040,529 owners, joins each contact of a reporting home to its far end through the stored reverse slot and every arrival at observer 0 through the journal, and compares the SHA-256 of every file it reads with the manifest.

**Result.** The two counts agree in all 437 compared cells, and no rule of the table below fails on any row that it reads. Three of these cells, the guard row of the information table, repeat the census of the outcomes, so 434 of the compared numbers are independent. [`tools/verify-v4-recount.mjs`](../../../tools/verify-v4-recount.mjs) compares the stored result, [`full_recount.json`](full_recount.json) with SHA-256 `3dfc0f4122ee70c5c4f563e6d0597b1ec380869f82537fa663b82251ac25cf76`, with the shipped tables and runs in the test suite.

| Section of the catalogue | Compared |
|---|---|
| Home loads, letters and charges | loads before and after the repairs, charge per load before and after, 292,008,385 reporting homes |
| Primary comparison | outcomes of the 437,981,184 contacts between reporting homes, change per outcome, per pair of loads and at both ends |
| Booked exchange | 52,702,896 issuers by trial, four routes, transfer, outward value, charges of issuer and receiver |
| Third receivers | 1,605,270 bookings, 1,605,211 with all three homes reporting, the 164,592 with a vacant receiver in their six preparations, the axis-Z counts |
| First arrival | 284,099,809 reports per load, and the pairs of opposite loads below |
| Edge of the cut | 62,787 contacts with one reporting end, strict and booked ones among them |

Two sentences of the catalogue rest on this count:

- **An outward value of zero hides a change in 980,605 bookings**, and every one of them goes back to the partner of a strict repair, a route with 1,962,373 bookings. On the three other routes the outward value is never zero when a charge moved, and on no route is it nonzero when none did.
- **Opposite loads do not fix the outcome of a later meeting.** Of 15,708,196 enrolled pairs prepared as a double beside a vacancy, 3,206,826 compared quiet because at least one load had changed before the neighbours met. For 15,317,396 pairs both loads reached observer 0, and 3,128,194 of these compared quiet. When the meeting was the first service at both homes it was strict in all 2,254,025 cases, 2,193,949 of them with both loads heard.

## Rules checked on every reporting home, every contact with both ends reporting and every booking with a reporting receiver

Each line gives the number of rows on which the rule was read and the number of rows that break it.

| Rule of the declared update or of the format | Read on | Rows that break it |
|---|---|---:|
| A contact is strict exactly when one home holds a double and the other a vacancy at the meeting, and an enrolled pair prepared that way meets quiet or strict | 384,942,354 enrolled contacts; 15,708,196 such pairs | 0 |
| A home takes part in at most one strict repair, is marked as formed exactly then, names that contact and settles as a single of charge −e or zero | 292,008,385 homes; 25,004,519 formed homes | 0 |
| A home without a strict repair keeps its load and its charge | 267,003,866 homes | 0 |
| A contact shows the prepared load up to the strict repair of the home and a single after it | 769,940,052 enrolled contact ends | 0 |
| Both ends of a contact record the same outcome, the same two loads and opposite changes | 437,981,184 contacts; 384,942,354 enrolled ones for the changes | 0 |
| An abstained contact holds no reading and carries no rank, and both ends agree on the enrolment | 292,008,385 homes; 437,981,184 contacts | 0 |
| Each contact of a reporting home has its far end in the archive, and the wiring names every contact from both ends | 876,025,155 contact ends of reporting homes; the naming by a sum over 888,058,368 directed contacts | 0 |
| The enrolled contacts of a home carry different service ranks, and so do the strict and another booked contact of one issuer | 292,008,385 homes; 1,605,349 issuers | 0 |
| The transfer of a booking equals the receiver's settled charge minus the issuer's, the receiver holds the same booking with the opposite sign, and the stored return equals the primary reading | 52,699,118 bookings | 0 |
| An issuer names its contact, no booking uses an abstained contact, and a third booking leaves a home of a strict repair | 52,702,896 issuers; 105,404,798 ends of bookings; 1,605,270 third bookings | 0 |
| A load in the journal of observer 0 equals the home's prepared load, and only reporting homes occur there | 284,099,809 entries | 0 |
| Every stored value lies in its declared range: mask, certificate, charges, readings, outcomes, booking status, transfers of at most four thirds, outward values | 296,040,529 rows for the mask; 292,008,385 homes; 105,404,798 ends of bookings; 52,699,118 outward values | 0 |

Two sums over every directed contact with both ends in the archive test the joins as a whole. The wiring gives the same sum whether each of its 888,058,368 directed contacts is named from here or from its far end, and the service ranks do so on the 875,962,368 directed contacts between reporting homes. A contact with one reporting end (62,787) and an issuer whose receiver does not report (3,778) are counted and not checked.

**Can every rule fail?** [`planted_errors.py`](planted_errors.py) plants one wrong value per rule in a copy of the first 262,144 rows. Of the 36 values, one for each of the 34 rules and for each of the two sums, 34 are reported by the rule they were planted for. The other 2, a prepared or a settled charge outside −3, 0 and +1, stop the script at its tally of charges before it writes a result. The unchanged copy breaks no rule. The output is stored in [`planted_errors.log`](planted_errors.log).

**Which examples are new at this radius?** [`beyond_7904.py`](beyond_7904.py) looks up the 117 homes of the 39 released triples among the addresses of the earlier cut at radius 7,904, which has the same centre and seed. Twenty triples lie entirely outside it and nineteen entirely among its reporting homes ([`beyond_7904.json`](beyond_7904.json)).

## What it does not cover

The footprints, the bridges between repairs and the groups of linked repairs, which have [their own second counter](../../collective). The probabilities after release, which are calculations on copies. Whether the preparation samples its declared letters and enrolments fairly: the count reads the stored records as they are, and the shares it finds restate that preparation.

## Reproduce

    python3 full_recount.py <level202-r13952 directory> full_recount.json     # about 25 minutes from a hard disk, 4 GB of memory
    python3 planted_errors.py <level202-r13952 directory>                     # a few minutes
    python3 beyond_7904.py <level202-r7904 directory> ../../../docs/LSS/data/reciprocal_seam_v4/observer-audit.json beyond_7904.json
    node ../../../tools/verify-v4-recount.mjs
