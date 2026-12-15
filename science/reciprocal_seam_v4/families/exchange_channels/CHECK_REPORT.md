# Exchange channels at a junction · independent check

*This is the report as written before the audit, on the stored file with the digest given below. The present stored file adds entries marked `added_after_audit`, and the note lists them. The published copy of `fork_constants.txt` leaves out the loader fragment named in section 2.*

15 December 2026. Script: `check_exchange_channels.py` in this folder. Run with `python -B check_exchange_channels.py`; add `--alternatives` to print the values under the readings of the method that were tried and set aside. Every number computed for this report is printed by one of these two runs. The planted errors of section 5 were run on copies, as described there.

## 1. Result

| | |
|---|---|
| Checks | 133 |
| PASS | 133 |
| FAIL | 0 |
| Exit status | 0 |
| Run time | 9 s on an idle machine, up to 40 s under load |
| Stored results checked | `exchange_channels.json`, sha256 `2f29a0422218762e9a01c7e02afaf1b1a068f707e27f97515473b8bbef00fc33` |
| Script | `check_exchange_channels.py`, sha256 `8075031c8d8a23474a3170cf9203a55965d4619b1838ef8b4d7861cdd898f682` |

- Every stored number is reproduced to its rounding or, where it is a difference at the level of rounding error, confirmed inside the tolerance of the method (section 7): P0 (five panels of the published receipts with all their control banks), P1 (T1, T2, T3, T3c), P2 (all 130 rows, the three stored banks on five settings, the three-seat sums, K1, K2, K3), P3 (four preparations with the electric term on and off, the layers, and the entries added after the results) and P4 (ten rows).
- **Discrepancies: none.** The largest differences between a recomputed and a stored value are 5 × 10⁻¹⁰ on values stored with nine decimals and 4 × 10⁻⁷ on values stored with six. Both are the rounding of the stored value.
- **Ambiguities: twelve.** The method leaves twelve points open that had to be read or guessed. Section 6 lists each with the alternatives tried and the values they give. The stored numbers decide every one of them.
- **Derivations.** D1, D4, D5 and D6 are sound. D2 and D3 are correct in what the study uses and are stated more strongly than their arguments support at the points named in section 8.
- **Scope of P2.** The junction ratios do not depend on the rule for a contact between two stocks of equal charge. Under two planted rules for a contact between two colours (no exchange, and the exchange with its sign reversed) all 130 ratios stay on their predictions to 2 × 10⁻¹⁴, while the retention difference R4 goes from +0.177 to 0 and to −0.177 (checks 124 to 133). That rule shows in P1, in P3 and in the stored banks, and in no ratio.

What the parts test. P1 and P4 are level 1 (substrate): which channel weights the registered count, the whole exchanges and the charge pulses preserve, and which fillings can read −1 on every pair, with K3 and T3c as controls that can break them. P3 answers a level 1 question with a reading of level 2a form, the charge reports of all sixteen holders at one stop. P0 and P2 are level 2a: charge reports of holders C and D at count 8 on prepared copies over seven phase settings, with isolation, pulses and label states supplied by the experiment. No reading is 2b. This check recomputes the study and adds no experiment.

## 2. Inputs and independence

| File | Use | sha256 |
|---|---|---|
| `METHOD.md` | method, read in full first | `7bccf8cef26d62b665ab834a21f75a0cc53e9cd304cf9c83fd8ea0681161e0bc` (equal to `METHOD.sha256`) |
| `SPEC.md` at research commit `35d5b849` (`model/candidate_laws/reciprocal_seam_v4/`) | the law, read with `git show` | `4da76883b133cbbb30908b0f5dfb219fb793235b897542e6ad4544a7194ce734` |
| `fork.md` at the same commit (`openwave/row_02/charged_pair/`) | protocol F, its controls and the three seat routes | `13e0b358cebe31c280fed42faf4d35a01695688801dc2b2a48754a6881f8ef63` |
| `published_fork.json` | published receipts | `c48329369640078bf7599216867d98cf43de66708c06a6331700dba04f6ad802`, byte-identical to `fork.json` at that commit and equal to the digest recorded in the stored results |
| `exchange_channels.json` | stored results | `2f29a0422218762e9a01c7e02afaf1b1a068f707e27f97515473b8bbef00fc33` |
| `first_run_with_T3_defect.json` | stored numbers of the first run, compared only | — |
| `fork_constants.txt` | holders, priorities and settings; its last lines print a fragment of an archive loader, which was not used | — |

Not opened: `exchange_channels.py`, `NOTE.md`, and three items of other work in the study's working folder. No code was taken from any file. No working-tree file of the research repository was read, and nothing in it was changed.

The archive was not read. The holders and priorities of the star and of the path are those of the method text; they agree with `fork_constants.txt` and, for the star, with the published receipts. That they are the wiring of the archived sphere rests on those two files.

The stored results file was replaced once while the check was being written. The earlier version had 40,123 bytes. The present one has 42,747 bytes, is dated 02:54:28 UTC and carries three groups of entries labelled `added_after_results`. Every number in this report refers to the present file.

## 3. What was implemented

The engine holds a state as one vector of amplitudes over words (one label per holder). On a tree with a fixed exterior every word fixes every link reading, so the engine computes a reading from the word: cut the link and add the change of the charge on its tail side to the supplied reading of the reference word. One count on a set M of contacts is one matrix on the whole word basis,

    H_M = diag(Σ over all links of E²/108) + Σ over e in M of g (I − S_e),    U_M = expm(−i H_M),

built as a sparse matrix and exponentiated densely with `scipy.linalg.expm`. Word bases have 10 to 1080 words on the star, 16 to 3360 on the path and 840 on a second tree.

How this differs from a closed-form block engine:

- No two-by-two block and no formula for an isolated contact enters the engine. The exponential acts on all holders and all links at once, including the links that only pay their electric term and the layers with several contacts.
- The isolated-contact formula of the specification is used on the other side: as a check of the engine (check 3) and inside the prediction H₊ of D5, which the engine output is compared with.
- The fermion comparison engine is the same dense construction with a sign on each exchange. The sign comes from canonical creation and annihilation operators acting on occupation lists, so the rule "one factor −1 for every colour strictly between the two ends" is derived in the script and not written into it.
- Channel weights use the place permutations explicitly (symmetric, alternating and mixed projections). The class symmetry W is built as a full 1080 × 1080 matrix from Haar-random u and v.
- The three-colour alternating sector on the path is obtained by projecting the registered generator of the 3360 labelled words onto the 560-dimensional alternating subspace and checking that nothing leaks out (4 × 10⁻¹⁶).
- P4 diagonalises sums of permutation matrices on n^m label states. D4 is checked by enumerating all routes of the schedule.
- A changed law enters through two hooks of the same generator, a sign and a rate per word and contact. The controls K1 and K3, the odd control of P0 and the two planted rules of the last group use them.

## 4. Checks and deviations

"Largest deviation" is the maximum over all settings, counts and entries that the line covers. Stored numbers are compared at 10⁻⁹. Three kinds of line use another tolerance: the criteria of the method (stated per part), stored numbers with six decimals (10⁻⁶) and the nine-digit value quoted in the specification (5 × 10⁻⁹).

**Engine against the specification** (5 checks)

| # | Check | Largest deviation | Tolerance | Result |
|---|---|---|---|---|
| 1 | exchange changes the exchanged link by q(b)-q(a) and no other link | 0.000e+00 | 1e-12 | PASS |
| 2 | reference word carries the supplied readings | 0.000e+00 | 1e-12 | PASS |
| 3 | isolated-contact probability of the specification, counts 1-4 | 6.106e-16 | 1e-12 | PASS |
| 4 | third terminal comparison of the specification (.249880716; orientation guessed) | 4.991e-10 | 5e-09 | PASS |
| 5 | expm against eigendecomposition of one count | 1.066e-15 | 1e-12 | PASS |

**P0 · validation gate** (20 checks)

| # | Check | Largest deviation | Tolerance | Result |
|---|---|---|---|---|
| 6 | published receipts: digest recorded in the stored results | 0 | exact | PASS |
| 7 | star constants: holders, priorities, contacts, pulses and five settings equal the method and the published panels | 0 | exact | PASS |
| 8 | registered bank R(z), five panels, against the published receipts | 9.992e-16 | 2e-10 | PASS |
| 9 | odd-hop control bank, five panels, against the published receipts | 9.437e-16 | 2e-10 | PASS |
| 10 | H/H+ = 1 and equal to the published ratio, five panels | 8.034e-15 | 1e-07 | PASS |
| 11 | H+ from the product formula against the published 'expected' | 1.180e-17 | 1e-12 | PASS |
| 12 | H of the five panels against the stored study values | 4.975e-13 | 1e-09 | PASS |
| 13 | H+ of the five panels against the stored study values | 4.975e-13 | 1e-09 | PASS |
| 14 | neutral bank, odd pair on AB, against the published receipts | 2.220e-16 | 2e-09 | PASS |
| 15 | neutral bank, odd pair on AE, against the published receipts | 5.551e-16 | 2e-09 | PASS |
| 16 | neutral bank, odd pair on BE, against the published receipts | 4.996e-16 | 2e-09 | PASS |
| 17 | neutral bank, even pair, against the published receipts | 7.216e-16 | 2e-09 | PASS |
| 18 | neutral bank, quarter-phase pair, against the published receipts | 3.608e-16 | 2e-09 | PASS |
| 19 | extra: disguised control (odd hop, i on equal contacts), against the published receipts | 3.504e-16 | 2e-10 | PASS |
| 20 | extra: marked control, against the published receipts | 3.608e-16 | 2e-10 | PASS |
| 21 | extra: half-rate control, against the published receipts | 5.551e-16 | 2e-10 | PASS |
| 22 | extra: half-rate control on the odd pair, against the published receipts | 9.992e-16 | 2e-10 | PASS |
| 23 | extra: both odd controls give H/H+ = -1 | 6.839e-15 | 1e-07 | PASS |
| 24 | extra: marked control gives H = 0 | 6.942e-17 | 1e-12 | PASS |
| 25 | stored gate: every stored deviation is inside the method's tolerance | 0 | exact | PASS |

**P2 · junction readings and controls** (46 checks)

| # | Check | Largest deviation | Tolerance | Result |
|---|---|---|---|---|
| 26 | stored rows: the 26 readings of the method on five settings, stored predictions equal the method's | 0 | exact | PASS |
| 27 | J1 lowers, vacancies | 6.485e-15 from the stored ratio; 6.485e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 28 | J2 lowers, uppers at A, B, E | 6.485e-15 from the stored ratio; 6.485e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 29 | J3 same colour against the local-contact product | 5.147e-15 from the stored ratio; 5.147e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 30 | J3 symmetric colour pair | 4.562e-15 from the stored ratio; 4.562e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 31 | J3 alternating colour pair | 5.243e-15 from the stored ratio; 5.243e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 32 | J3 sharp product of two colours | 2.666e-15 from the stored ratio; 2.666e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 33 | J3 cos θ sym + sin θ alt, θ = π/8 | 4.538e-13 from the stored ratio; 5.002e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 34 | J3 cos θ sym + sin θ alt, θ = π/3 | 5.455e-15 from the stored ratio; 5.578e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 35 | J3 independent maximally mixed colours | 3.338e-13 from the stored ratio; 2.977e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 36 | J4 same-colour reference against the local-contact product | 1.089e-14 from the stored ratio; 1.089e-14 from the prediction | 1e-09; 1e-07 | PASS |
| 37 | J4 symmetric colour reference | 7.258e-15 from the stored ratio; 7.258e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 38 | J4 alternating colour reference | 1.256e-14 from the stored ratio; 1.256e-14 from the prediction | 1e-09; 1e-07 | PASS |
| 39 | J4 sharp product reference | 2.615e-15 from the stored ratio; 2.615e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 40 | J5 three-colour determinant, seats AB | 1.045e-14 from the stored ratio; 1.045e-14 from the prediction | 1e-09; 1e-07 | PASS |
| 41 | J5 three-colour determinant, seats AE | 1.045e-14 from the stored ratio; 1.045e-14 from the prediction | 1e-09; 1e-07 | PASS |
| 42 | J5 three-colour determinant, seats BE | 1.045e-14 from the stored ratio; 1.045e-14 from the prediction | 1e-09; 1e-07 | PASS |
| 43 | J5 alternating pair on A, B, third colour at E, seats AB | 1.177e-14 from the stored ratio; 1.177e-14 from the prediction | 1e-09; 1e-07 | PASS |
| 44 | J5 alternating pair on A, B, third colour at E, seats AE | 4.977e-15 from the stored ratio; 4.977e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 45 | J5 alternating pair on A, B, third colour at E, seats BE | 4.450e-15 from the stored ratio; 4.450e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 46 | J5 three sharp different colours, seats AB | 3.092e-15 from the stored ratio; 3.092e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 47 | J5 three sharp different colours, seats AE | 3.092e-15 from the stored ratio; 3.092e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 48 | J5 three sharp different colours, seats BE | 4.758e-15 from the stored ratio; 4.758e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 49 | J5 one upper odd on A, B, seats AB | 7.173e-15 from the stored ratio; 7.173e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 50 | J5 one upper odd on A, B, seats AE | 3.651e-15 from the stored ratio; 3.651e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 51 | J5 one upper odd on A, B, seats BE | 2.771e-15 from the stored ratio; 2.771e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 52 | J6 alternating colours on an odd neutral pair | 4.927e-15 from the stored ratio; 4.927e-15 from the prediction | 1e-09; 1e-07 | PASS |
| 53 | bank R(z), J3 alternating colour pair | 4.988e-13 | 1e-09 | PASS |
| 54 | bank R(z), J3 same colour against the local-contact product | 4.742e-13 | 1e-09 | PASS |
| 55 | bank R(z), J4 same-colour reference against the local-contact product | 4.895e-13 | 1e-09 | PASS |
| 56 | J2 bank minus J1 bank (recomputed, and the stored difference) | 6.106e-16 | 1e-12 | PASS |
| 57 | J4: the label at E (vacancy or colour) does not change the bank | 4.441e-16 | 1e-12 | PASS |
| 58 | three-seat sum, J5 alternating pair on A, B, third colour at E | 1.091e-14 | 1e-09 | PASS |
| 59 | three-seat sum, J5 one upper odd on A, B | 1.027e-14 | 1e-09 | PASS |
| 60 | three-seat sum, J5 three sharp different colours | 1.008e-14 | 1e-09 | PASS |
| 61 | three-seat sum, J5 three-colour determinant | 3.137e-14 | 1e-09 | PASS |
| 62 | K1 string: planted fermion rule reads -1 (stored value and requirement) | 1.204e-14 | 1e-07 | PASS |
| 63 | K1 string and contact phase: planted fermion rule reads -1 (stored value and requirement) | 7.592e-15 | 1e-07 | PASS |
| 64 | K1 added after results: planted rule on the alternating pair (+1) and the sharp product (0) | 5.830e-15 | 1e-09 | PASS |
| 65 | K2: marked H is zero (lowers, same colour, alternating colours; and the stored value) | 6.942e-17 | 1e-12 | PASS |
| 66 | K3: H(alternating)/H(same colour 1) under the changed law, against the stored ratios | 5.722e-13 | 1e-09 | PASS |
| 67 | K3: drift of the alternating weight within eight counts, against the stored values | 4.833e-10 | 1e-09 | PASS |
| 68 | K3 criterion: weight drift within eight counts | smallest value 0.43575 | must exceed 0.001 | PASS |
| 69 | K3 criterion: \|H(alternating)/H(same colour 1) + 1\| | smallest value 0.876637 | must exceed 0.001 | PASS |
| 70 | K3: colour 1 alone is untouched by the changed law | 0.000e+00 | 1e-12 | PASS |
| 71 | stored verdicts: junction, J2_bank, K1, K2, K3 all true and the stored departure inside 1e-7 | 0 | exact | PASS |

**P1 · theorem checks** (9 checks)

| # | Check | Largest deviation | Tolerance | Result |
|---|---|---|---|---|
| 72 | registered layers {CA}, {AE, CB}, {CD} from the priorities 7, 9, 21, 28 | 0 | exact | PASS |
| 73 | T1: Frobenius norm of [W, U], single-contact counts CA, CB, CD, AE (sector 2,2,1) and CB (sector 3,1,1), seeded random u, v | 6.394e-15 | 1e-10 | PASS |
| 74 | T1: Frobenius norm of [W, H_M] for CA, CB, CD, AE and the layer {AE, CB}, both sectors | 5.676e-15 | 1e-10 | PASS |
| 75 | T1: Frobenius norm of [W, whole exchange] and [W, charge pulse], both sectors | 3.078e-15 | 1e-10 | PASS |
| 76 | T2: channel weights of random states over 24 counts, both schedules, two settings, two and three colours, equal colours included | 1.443e-15 | 1e-12 | PASS |
| 77 | T3: alternating two- and three-colour preparations = epsilon x identical fermions, 24 counts, fork schedule and registered layers, five settings | 6.335e-16 | 1e-10 | PASS |
| 78 | T3c: fermions without the contact phase differ in some pattern probability (stored arrangements, both schedules, five settings) | smallest value 0.135172 | must exceed 0.001 | PASS |
| 79 | T3c stored values (six decimals; arrangement and schedule guessed, see report) | 3.468e-07 | 1e-06 | PASS |
| 80 | stored verdicts: T1, T2, T3 inside the method's tolerances and the control differs | 0 | exact | PASS |

**P3 · pair retention** (27 checks)

| # | Check | Largest deviation | Tolerance | Result |
|---|---|---|---|---|
| 81 | layers of the 16-holder path from its priorities (equal priorities taken in either order) | 0 | exact | PASS |
| 82 | word count: 120 placements times 9 colour pairs | 0 | exact | PASS |
| 83 | mean adjacency over counts 17-96, four preparations (electric term on) | 3.218e-10 | 1e-09 | PASS |
| 84 | adjacency at counts 8, 16, 32, 64, 96, four preparations (electric term on) | 4.706e-10 | 1e-09 | PASS |
| 85 | extra: mean probability of at most two links apart, counts 17-96 (electric term on) | 3.003e-10 | 1e-09 | PASS |
| 86 | R1: product = half of symmetric plus alternating, every count (electric term on) | 5.551e-16 | 1e-12 | PASS |
| 87 | R2: same colour = symmetric, every count (electric term on) | 1.166e-15 | 1e-12 | PASS |
| 88 | R3: alternating = identical fermions with the contact phase (electric term on) | 2.776e-16 | 1e-10 | PASS |
| 89 | R4/R5 difference symmetric minus alternating against the stored value (electric term on) | 1.031e-10 | 1e-09 | PASS |
| 90 | R4 criterion: symmetric minus alternating mean adjacency | smallest value 0.176654 | must exceed 0.05 | PASS |
| 91 | extra 'R6' (not in the method): largest \|adjacency of fermions without contact phase - alternating\| (electric term on) | 4.259e-10 | 1e-09 | PASS |
| 92 | remark: on a path fermions without the contact phase equal the same-colour pair (electric term on) | 0.000e+00 | 1e-12 | PASS |
| 93 | added after results: symmetric share of an adjacent sharp-product pair (electric term on; six decimals) | 1.232e-07 | 1e-06 | PASS |
| 94 | mean adjacency over counts 17-96, four preparations (extra, electric term off) | 4.993e-10 | 1e-09 | PASS |
| 95 | adjacency at counts 8, 16, 32, 64, 96, four preparations (extra, electric term off) | 4.421e-10 | 1e-09 | PASS |
| 96 | extra: mean probability of at most two links apart, counts 17-96 (extra, electric term off) | 4.268e-10 | 1e-09 | PASS |
| 97 | R1: product = half of symmetric plus alternating, every count (extra, electric term off) | 2.220e-16 | 1e-12 | PASS |
| 98 | R2: same colour = symmetric, every count (extra, electric term off) | 4.996e-16 | 1e-12 | PASS |
| 99 | R3: alternating = identical fermions with the contact phase (extra, electric term off) | 2.220e-16 | 1e-10 | PASS |
| 100 | R4/R5 difference symmetric minus alternating against the stored value (extra, electric term off) | 1.669e-10 | 1e-09 | PASS |
| 101 | extra 'R6' (not in the method): largest \|adjacency of fermions without contact phase - alternating\| (extra, electric term off) | 1.900e-10 | 1e-09 | PASS |
| 102 | remark: on a path fermions without the contact phase equal the same-colour pair (extra, electric term off) | 0.000e+00 | 1e-12 | PASS |
| 103 | added after results: symmetric share of an adjacent sharp-product pair (extra, electric term off; six decimals) | 4.272e-07 | 1e-06 | PASS |
| 104 | stored verdicts R1-R4 true | 0 | exact | PASS |
| 105 | added after results: three colours at 1949, 1951, 1950 (start seats guessed), all stored readings | 4.911e-10 | 1e-09 | PASS |
| 106 | added: registered generator leaves the three-colour alternating subspace invariant | 4.441e-16 | 1e-12 | PASS |
| 107 | added: three-colour alternating subspace = three identical fermions with the contact phase | 7.147e-16 | 1e-10 | PASS |

**P4 · bounds** (2 checks)

| # | Check | Largest deviation | Tolerance | Result |
|---|---|---|---|---|
| 108 | least eigenvalue of the sum of pair swaps = balanced content sum = stored value, 2-3 labels, 2-6 seats | 3.333e-10 | 1e-09 | PASS |
| 109 | dimension of the space reading -1 on every adjacent pair = C(n, m) = stored value; contents and pair counts | 0 | exact | PASS |

**Derivations D2 to D5** (14 checks)

| # | Check | Largest deviation | Tolerance | Result |
|---|---|---|---|---|
| 110 | D4 routes: 55 routes, eleven return (1, 4, 5, 1 with the powers 0 to 3), the z^3 route with the movers exchanged and the z^0 route with the movers in place, each with one contact between two reference stocks (count 7 and count 2, on C-B, the movers at A and D both times) and none between the movers | 0 | exact | PASS |
| 111 | D4 identity: H/H(reference) = expectation of P_movers x P_AB for random entangled label states, five settings | 2.100e-15 | 1e-10 | PASS |
| 112 | D5 product formula at charge differences +4, -1, +3 (colours among lowers, uppers among colours, neutrals among lowers) | 4.879e-15 | 1e-10 | PASS |
| 113 | D2 limit: equal channel weights on the three routes, (0, 2/3, 1/3) for the colour pair with a third colour and (0, 1, 0) for the odd upper pair, while the swap signs are -1, 0, 0 and -1, 1/2, 1/2 | 2.220e-16 | 1e-12 | PASS |
| 114 | D2 limit: without selection a sharp product pair on the path keeps the symmetric weight 1/2, counts 1-96 | 4.441e-16 | 1e-12 | PASS |
| 115 | D2 limit: selected on the report 'adjacent' at count 16, the symmetric weight of that pair departs from 1/2 | smallest value 0.310537 | must exceed 0.001 | PASS |
| 116 | D2 limit: that selected weight, computed on the selected state, is the stored share at count 16 (six decimals) | 1.381e-08 | 1e-06 | PASS |
| 117 | D3 on a second tree with two junctions (seven holders, an upper and a lower present, two mode orders): alternating = epsilon x identical fermions, 24 counts | 2.087e-16 | 1e-10 | PASS |
| 118 | D3 on the second tree: fermions without the contact phase differ in some pattern probability | smallest value 0.0385454 | must exceed 0.001 | PASS |
| 119 | D3 remark: on the fork (seats C, A, B, D) the electric term is one-body for two colours | 2.776e-17 | 1e-12 | PASS |
| 120 | D3 remark: with E in reach the electric term has the pair part 2/108 | 2.776e-17 | 1e-12 | PASS |
| 121 | D3 remark: on the path the electric term is the pair interaction (15 - separation)/108 | 0.000e+00 | 1e-12 | PASS |
| 122 | D3 free domain: on the path without the electric term the adjacency of the alternating pair is the determinant of one-stock amplitudes, counts 1-96 | 2.415e-15 | 1e-12 | PASS |
| 123 | D3 limit: with the electric term, a pure pair term on the path, the adjacency of the alternating pair departs from that determinant | smallest value 0.0938914 | must exceed 0.001 | PASS |

**Scope of the junction ratios · two planted rules for a contact between two colours** (10 checks)

| # | Check | Largest deviation | Tolerance | Result |
|---|---|---|---|---|
| 124 | no exchange between two colours: the law keeps the class symmetry of D1, Frobenius norm of [W, H_M], four contacts | 3.569e-15 | 1e-10 | PASS |
| 125 | no exchange between two colours: all 26 junction ratios stay on the method's predictions, five settings | 2.092e-14 | 1e-07 | PASS |
| 126 | no exchange between two colours: the bank R(z) of the alternating colour pair departs from the registered bank, every setting | smallest value 0.241736 | must exceed 0.001 | PASS |
| 127 | no exchange between two colours: the banks of the two same-colour references are the registered ones | 3.331e-16 | 1e-12 | PASS |
| 128 | no exchange between two colours: symmetric minus alternating mean adjacency on the path (R4) is 0 | 0.000e+00 | 1e-10 | PASS |
| 129 | exchange of two different colours reversed in sign: the law breaks the class symmetry of D1, Frobenius norm of [W, H_M] | smallest value 10.124 | must exceed 0.001 | PASS |
| 130 | exchange of two different colours reversed in sign: all 26 junction ratios stay on the method's predictions, five settings | 1.553e-14 | 1e-07 | PASS |
| 131 | exchange of two different colours reversed in sign: the bank R(z) of the alternating colour pair departs from the registered bank, every setting | smallest value 0.241736 | must exceed 0.001 | PASS |
| 132 | exchange of two different colours reversed in sign: the banks of the two same-colour references are the registered ones | 0.000e+00 | 1e-12 | PASS |
| 133 | exchange of two different colours reversed in sign: symmetric minus alternating mean adjacency on the path (R4) is minus the registered difference | 0.000e+00 | 1e-10 | PASS |

The P2 lines in the table cover all five settings each. The NOTE lines of the script carry no verdict: the digests of the three input files, the K3 drift under both readings, the rounding of the stored predictions, a single place transposition against the counts, T3c on other arrangements, T3 with idle contacts, the first count at which a stock is reported at an end of the path, the selected channel weight, the R4 difference under the two planted rules, and the comparison with the first run.

## 5. Planted errors

Each error below is a one-line change, planted in a copy of the script or of a data file in a temporary directory. The check was run on the copy. All 22 end with exit status 1. The unchanged script on unchanged copies passes 133 of 133 with exit status 0.

| Planted error | FAIL lines of 133 | Where they fall | Junction-ratio lines that fail, of 26 |
|---|---|---|---|
| g scaled by 1 + 10⁻⁶ | 32 | engine 1, P0 14, P2 5, P1 1, P3 11 | 0 |
| electric denominator 108 → 107.99 | 39 | engine 2, P0 14, P2 9, P1 1, P3 7, D 4, Scope 2 | 4 |
| third pulse after count 6 instead of 5 | 57 | P0 15, P2 37, D 3, Scope 2 | 26 |
| charge of the lower −3 → −2 | 41 | engine 1, P0 14, P2 23, D 1, Scope 2 | 18 |
| last two contacts exchanged (A B D A B D A B) | 49 | P0 15, P2 28, P1 1, D 3, Scope 2 | 19 |
| upper given the charge of a colour | 23 | P0 6, P2 7, P1 5, D 2, Scope 3 | 5 |
| fermion hop sign dropped | 9 | P0 3, P2 3, P1 2, D 1 | 0 |
| contact phase of the fermions dropped | 5 | P1 1, P3 3, D 1 | 0 |
| mark never applied | 3 | P0 2, P2 1 | 0 |
| changed law of K3 at g/3 instead of g/2 | 2 | P2 2 | 0 |
| layer rule in descending priority | 16 | P1 1, P3 14, D 1 | 0 |
| path readings taken at the other end | 9 | P3 7, D 2 | 0 |
| content sum with a wrong row weight | 2 | P4 2 | 0 |
| **contact between two colours left idle** | 29 | P2 1, P1 3, P3 17, D 5, Scope 3 | **0** |
| **exchange sign of two different colours reversed** | 34 | P2 2, P1 6, P3 19, D 4, Scope 3 | **0** |
| stored P2 ratio shifted by 2 × 10⁻⁹ | 1 | P2 1 | 1 |
| stored P3 mean shifted by 3 × 10⁻⁹ | 1 | P3 1 | 0 |
| stored K3 drift shifted by 3 × 10⁻⁹ | 1 | P2 1 | 0 |
| stored three-seat sum shifted by 3 × 10⁻⁹ | 1 | P2 1 | 0 |
| stored P4 eigenvalue shifted by 3 × 10⁻⁹ | 1 | P4 1 | 0 |
| stored symmetric share at count 16 shifted by 3 × 10⁻⁶ | 2 | P3 1, D 1 | 0 |
| published bank entry shifted by 10⁻⁹ | 2 | P0 2 | 0 |

The shifted entries are: the real part of the stored ratio of "J4 alternating colour reference" at setting (−3, −1); the alternating mean of P3 with the electric term on; the K3 drift at setting (0, −1); the three-seat sum of the alternating pair with a third colour at setting (−1, −1); the least eigenvalue for 3 labels and 4 seats; the share at count 16 with the electric term on; the third entry of the registered bank of the published panel (−3, −1).

Four things follow from the table.

- The comparison resolves the stored numbers at its tolerance. A shift of 2 to 3 × 10⁻⁹ in one stored value fails the line that holds it. The share is stored with six decimals and compared at 10⁻⁶; a shift of 3 × 10⁻⁶ fails its line and the line that recomputes it on the selected state.
- A ratio is blind to what numerator and denominator share. The 26 ratio lines do not see g, which numerator, denominator and the product formula of D5 all carry: they pass with g scaled, and the banks fail. The banks of P0 and the three stored banks of P2 carry the absolute values.
- The two rules in bold replace the registered rule for a contact between two colours and leave every junction ratio in place, to 2 × 10⁻¹⁴ from the prediction.
  - No exchange between two colours. T1, T2, R1 and R2 pass, since this rule keeps the class symmetry. T3, T3c, R3, the J3 bank and the path means fail, and the difference of R4 is exactly 0. The selected channel weight of check 115 stays at ½: with this rule the report "adjacent" has the same probability in both channels.
  - Exchange of two different colours with the sign reversed. T1, T2, T3, T3c, R2, R3, the J3 bank and the K3 drift fail, and the difference of R4 is −0.177. The registered rule gives +0.177.
- The same two rules are part of the script (checks 124 to 133). There they run beside the registered law through the hooks of the engine, so the result does not depend on the copies used here. Section 9, point 5 draws the consequence.

## 6. Ambiguities and guesses

Each point below is something the method does not fix. The guess that reproduces the stored numbers is given first, then the alternatives tried with their values. No guess was tuned: each alternative is a different reading of the same sentence, and the stored numbers select one. `--alternatives` prints the values of A1, A7, A8, A9, A11 and A12.

**A1 · P0, the odd control.** The method says "odd banks" and gives no rule. The protocol text names an odd hop rule. Used: the hop of a lower changes sign for every lower strictly between its two ends in the order C, A, B, D, with no phase on a contact between two lowers. This reproduces the five published banks to 9 × 10⁻¹⁶. Adding the contact phase exp(−2ig) moves the banks by 0.207 to 0.315 and leaves H/H₊ at −1 (to 4 × 10⁻¹⁵).

**A2 · P2 K2, the mark.** "Copying C's first charge report into an unread bit" is read as a record, after count 1, of whether C holds a mover. Nobody reads it, so the two branches add as probabilities. The published `marked` bank is reproduced to 4 × 10⁻¹⁶ under this reading. The method does not say which preparations carry the mark. The check marks three (two lowers, the same colour, the alternating colours) on five settings. All give |H| ≤ 7 × 10⁻¹⁷. The stored value 1.894 × 10⁻¹⁷ is rounding error and has no digits to match.

**A3 · P2 K3, the drift.** The method says "colour 2 exchanging at half the rate". Used, as specified for this check: on a contact where exactly one of the two labels is colour 2 the coefficient is g/2. Guessed: the pair is the alternating pair of colours 1 and 2 at C and D among vacancies; its weight is ‖(v − v′)/2‖², with v′ the vector whose two colour labels are exchanged in every word; the drift is the largest |1 − weight| over the eight fork counts. The five stored drifts are reproduced to 5 × 10⁻¹⁰. The drift at count 8 alone gives the same numbers, because the largest drift falls on count 8 on every setting. "H(same colour 1)" is the same number under the registered and the changed law (difference 0).

**A4 · P2, reference preparations and mixtures.** "H(reference preparation)" is not named per row. Used: J3 and J6 against the same colour among vacancies; J4 and the three colour families of J5 against the same colour at A and B; the upper pair of J5 against J1. "Independent maximally mixed colours" is the mean of the nine banks of the sharp colour pairs. In J4 the label at E is a vacancy; a colour at E gives the same bank (4 × 10⁻¹⁶). The whole exchanges before release in J5 are those of the protocol text: none for AB; CB, CA, AE, CA, CB for AE; AE for BE.

**A5 · P1 T1, the norm.** Not named. The check takes the Frobenius norm of the full commutator on each 1080-word sector and finds 6 × 10⁻¹⁵, with one seeded pair u, v per sector. The stored values (2.5 × 10⁻¹⁶ at most) have the size of one rounding error, so the study took another norm or a smaller block. Both are far inside 10⁻¹⁰.

**A6 · P1 T2, the weights.** "Channel weights of random states" is read as the weights of the products of the central projectors of the colour stocks and of the neutral stocks: four weights in sector (2,2,1), three in sector (3,1,1). The count keeps the set of labels, so a sector splits into blocks of fixed labels. Three blocks are run (two different colours; three different colours; two equal colours and a third), two random states per block and setting, both schedules, 24 counts: 1.4 × 10⁻¹⁵.

**A7 · P1 T3 and T3c: arrangement, schedule and pattern.** None is stated. A search over all arrangements settles them. Of the 120 arrangements of sector (2,2,1), only colours at C and D with one vacancy and one upper at A and B (either way) and the lower at E give the stored control values. Of the 40 arrangements of sector (3,1,1), only colours at C, A and D with the neutral at B and the lower at E do. The schedule is the fork schedule run three times. A pattern keeps the labels of the other stocks.

| Sector, setting | Stored | Fork schedule three times | Registered layers, 24 counts | Fork schedule once | Patterns by charge only |
|---|---|---|---|---|---|
| (2,2,1), (−1,−1) | 0.435744 | 0.435744 | 0.163682 | 0.381548 | 0.400389 |
| (2,2,1), (−3,−1) | 0.375083 | 0.375083 | 0.184641 | 0.375083 | 0.376531 |
| (3,1,1), (−1,−1) | 0.449069 | 0.449069 | 0.321502 | 0.104047 | 0.449069 |
| (3,1,1), (−3,−1) | 0.611182 | 0.611182 | 0.288854 | 0.160050 | 0.611182 |

The larger of the fork value and the layer value is the fork value in all four cases, so "both schedules, largest" is also compatible. T3 itself is checked on these two arrangements, on four more, on all five settings, on both schedules and with two orders of the modes.

**A8 · P3, at which end a reading is taken.** "Readings −1 left of the pair, 0 between and +1 to the right" names no orientation. Used: outward at the left holder in the listed order. The reading of a link is then (number of colours to its left) − 1 in every word. The other orientation gives mean adjacencies 0.225038 (symmetric) and 0.121898 (alternating). The stored values are 0.295102 and 0.118448.

**A9 · P3, what a count is.** Used: one layer of the registered order, so the three layers repeat every three counts. A count of all three layers gives 0.296126 and 0.137863 for the means and 0.277302 and 0.053283 at count 8. The stored values at count 8 are 0.251555 and 0.081662.

**A10 · P3, two entries that the method does not define.** `mean_within_two_links_counts_17_96` is reproduced as the mean probability that the two positive reports are at most two links apart. `R6_fermions_without_contact_phase` is reproduced as the largest difference, over counts 1 to 96, between the adjacency of two identical fermions without the contact phase and the adjacency of the alternating pair (0.317975951 with the electric term, 0.294456164 without).

**A11 · P3, the entries added after the results.** The symmetric share is reproduced as P̄(symmetric)/[P̄(symmetric) + P̄(alternating)] with both means taken over counts 17 to 96 (0.713583 on, 0.720207 off), and as the same ratio at count 16. The mean over the window of the ratio per count gives 0.722102 and 0.725756. The three colours start at 1949, 1951, 1950 with readings −1, 0, 1, 2 from left to right. The start seats are not stored. A start at 1951, 1950, 1938 gives 0.101038 and 0.026819 with the electric term on (stored 0.109189 and 0.029718). With the term off it gives the stored values to all six decimals printed (0.162207 and 0.028036), because the layer pattern of the path is mirror-symmetric and the two starts are mirror images. A start at 1941, 1949, 1951 gives 0.109935 and 0.034451 on, 0.162146 and 0.027445 off. "Three consecutive" is read as three positive reports on three neighbouring holders, "span at most four links" as the outer two reports at most four links apart.

**A12 · engine check, orientation in the specification.** The third terminal comparison of the specification ("links (−1, −2)") names no orientation. The engine returns .249880716 with the readings taken outward at 16 on 16–12 and outward at 0 on 0–16, contact 16–12 first. The three other orientations give .247033 to .248928. This line checks the engine of this report and no number of the study.

Three smaller readings needed no alternative. "Electric term off" removes Σ E²/108 from the generator. The space that reads −1 on every adjacent pair is computed as the null space of Σ (1 + P) over the adjacent pairs. The path has two pairs of equal priorities (7 and 7, 9 and 9); the links of each pair share no end, and the layers are the same in either order (check 81).

## 7. Discrepancies

None. No stored number of the study departs from its recomputed value by more than its own rounding.

Stored entries without digits to compare. These are differences of quantities that are equal in exact arithmetic. Their values depend on the order of the floating-point operations of the engine that wrote them, and an independent engine returns other values of the same size. The check confirms that each lies inside the tolerance of the method and that the same quantity computed here does too.

| Stored entry | Stored | This check | Tolerance of the method |
|---|---|---|---|
| P0 `largest_deviation` (ten entries) | ≤ 1.1 × 10⁻¹⁵ (banks), 3.6 × 10⁻¹⁵ (ratio) | ≤ 1.0 × 10⁻¹⁵ (banks), 8.0 × 10⁻¹⁵ (ratio) | 2 × 10⁻¹⁰, 2 × 10⁻⁹, 10⁻⁷ |
| P1 T1 | ≤ 2.5 × 10⁻¹⁶ | 6.4 × 10⁻¹⁵ (Frobenius, 1080 words) | 10⁻¹⁰ |
| P1 T2 | ≤ 2.2 × 10⁻¹⁵ | 1.4 × 10⁻¹⁵ | 10⁻¹² |
| P1 T3 | ≤ 4.1 × 10⁻¹⁶ | 6.3 × 10⁻¹⁶ | 10⁻¹⁰ |
| P2 `J2_bank_minus_J1_bank` | 6.1 × 10⁻¹⁶ | ≤ 6.1 × 10⁻¹⁶ | 10⁻¹² |
| P2 K2 | 1.9 × 10⁻¹⁷ | ≤ 6.9 × 10⁻¹⁷ | 10⁻¹² |
| P3 R1, R2, R3 | ≤ 2.8 × 10⁻¹⁶ | ≤ 1.2 × 10⁻¹⁵ | 10⁻¹², 10⁻¹², 10⁻¹⁰ |

One stored number has a cause other than the engine. `largest_departure_from_prediction` is 4.549 × 10⁻¹³ and sits on "J3 cos θ sym + sin θ alt, θ = π/8"; the next largest is 3.338 × 10⁻¹³ on "independent maximally mixed colours". Both are the rounding of the stored prediction to twelve decimals (1/√2 gives 4.525 × 10⁻¹³, 1/3 gives 3.333 × 10⁻¹³). Against the exact predictions the ratios of this check depart by at most 1.3 × 10⁻¹⁴ on all 130 rows.

## 8. The derivations D1 to D6

| Question | Answer |
|---|---|
| (i) D3 on a tree with a junction, with other stocks present, contact phase included | Correct as an identity, to 6 × 10⁻¹⁶, provided the other stocks keep their registered exchange. The fermions are free only where the electric term is one-body (checks 119 to 123). |
| (ii) D4: each extreme route has exactly one contact between two reference stocks and none between the movers, for A B D A B D B A | Correct (check 110). The contacts fall on count 7 (z³ route) and count 2 (z⁰ route), both on C–B, with the movers at A and D both times. |
| (iii) D6: the bound, and "every adjacent pair −1 implies totally alternating" | Both correct. |

**D1 · class symmetry: sound.** W leaves the charge at every holder unchanged, so it commutes with the electric term and with every charge pulse. S_e commutes with any operator applied equally at both ends, and a whole exchange is S_e. The argument is complete. Numerically ‖[W, U]‖ is 6.4 × 10⁻¹⁵ on the two 1080-word sectors, 5.7 × 10⁻¹⁵ for the generators (the two-contact layer included) and 3.1 × 10⁻¹⁵ for a whole exchange and a pulse.

**D2 · channels: the conservation is sound. Two sentences reach further than the argument.**

- The weights are constants of the motion: correct, by D1 and Schur–Weyl duality. With three stocks a single place transposition does not commute with the count (largest entry of the commutator 0.707, NOTE line after check 76); the central projectors do. T2 holds to 1.4 × 10⁻¹⁵.
- "R_χ = Σ_λ w_λ(χ) R_λ" needs one number R_λ per channel. The operator behind a charge reading commutes with W and acts inside each channel. Its expectation is the same for every state of a channel only when the representation of the place permutations in that channel has dimension one. That holds for both channels of two stocks and for the symmetric and alternating channels of three. The mixed channel of three stocks has dimension two, and the reading depends on the state inside it. The study's own rows show this. The colour pair with a third colour at E has the weights (symmetric, mixed, alternating) = (0, 2/3, 1/3) on all three routes and reads −1, 0, 0. The published odd upper pair lies in the mixed channel with weight 1 on all three routes and reads −1, ½, ½ (check 113). The predictions of the P2 table are right all the same, because they follow from D4's ⟨P⟩ on the presented pair. No result depends on the stronger sentence.
- "No operation that addresses charge alone can prepare, change or erase a channel" holds for the weights as expectation values: counts, whole exchanges, pulses and reports that nobody selects on. A charge report that is read changes the weights conditional on it, w_λ → w_λ P(report | λ)/P(report), whenever its probability differs between the channels. The entry added to P3 is such a case. A sharp product pair on the path has the weights ½ and ½ at every count (check 114). Selected on the report "adjacent" at count 16 it is symmetric with weight 0.8105, computed here on the selected state and equal to the stored share (checks 115 and 116). Over counts 17 to 96 the selected weight lies between 0.554 and 0.873.

**D3 · fermion sector: the identity is correct, question (i) included. "Free" and the displayed generator need limits.**

- The identity. The registered amplitudes from an alternating preparation equal ε times the amplitudes of identical fermions that carry the same electric term, hop with one factor −1 for every colour strictly between the two ends, and gain exp(−2ig) on a contact between two colours. It holds on a tree with a junction and with other stocks present. Measured: 6.3 × 10⁻¹⁶ on the five-holder star with vacancy, upper and lower present, for two and three colours, on the fork schedule and the registered layers, five settings, six arrangements and two orders of the modes; 2.1 × 10⁻¹⁶ on a second tree with two junctions. On the path the adjacency probabilities agree to 2.8 × 10⁻¹⁶ for two colours and 7.1 × 10⁻¹⁶ for three. The argument is algebraic and uses no property of the tree beyond the electric term being a function of the pattern.
- The contact phase is needed. Without it some pattern probability departs by 0.135 or more on the star (stored arrangements, both schedules, five settings) and by 0.039 on the second tree. Where two colours never share a contact the phase cannot be seen: with one of two colours parked at E the fork schedule gives a difference of 1.7 × 10⁻¹⁶ (NOTE lines after check 80). The method allows for this case and the stored arrangements do not fall under it.
- Limit 1, the generator. g(n_a + n_b − c_a†c_b − c_b†c_a) names the colour modes only. The identity needs the other stocks to keep their registered exchange, among themselves and against the colours: a colour that exchanges with an upper moves the upper the other way. With contacts between two other stocks left idle the amplitudes depart by 0.499 and 0.492 (two colours, fork schedule and layers) and by 0.215 (three colours, layers; NOTE lines after check 80).
- Limit 2, "free". The fermions are free where the electric term is one-body in the colours and the other stocks are vacancies. That is the fork on which no colour can reach E, so that every link ends at a leaf (two-body part 3 × 10⁻¹⁷). With E in reach the term has the pair part 2/108 on the link C–A. On the path it is (15 − separation)/108 for two colours, a pair interaction with no one-body part. Two checks show the boundary on the path. Without the electric term the adjacency of the alternating pair is the determinant of one-stock amplitudes, to 2 × 10⁻¹⁵ at every count (check 122). With the term it departs from that determinant by up to 0.094 (check 123). The body of D3 says "under the same electric term" and is correct. The title and Question 1 ("a free-fermion sector on every tree") say more than D3 shows.

**D4 · junction reading: correct, question (ii) included. One step is omitted and the result is more general than stated.**

- The routes (check 110). The schedule A B D A B D B A has 55 routes on charge patterns. Eleven return the movers to C and D, with powers 0 (one route), 1 (four), 2 (five) and 3 (one). The z³ route is stay, hop, hop, hop, hop, hop, contact of two reference stocks at count 7 on C–B, hop; the movers end exchanged. The z⁰ route is hop, contact of two reference stocks at count 2 on C–B, stay, hop, hop, stay, hop, stay; the movers end in place. Each has exactly one contact between two reference stocks and none between the two movers. The claim is correct for this schedule.
- The omitted step. On both routes the two reference stocks meet once, at the seats C and B, and the contact applies the same unitary R to their two labels. On the z⁰ route they meet in their original order and return to A and B. On the z³ route they meet in the opposite order. Both contacts happen on the same charge pattern, movers at A and D, so a rule that depends on the readings gives the same R as well. So T₀ = c₀ · 1 ⊗ R, T₃ = c₃ · P_movers ⊗ R P_AB and T₀†T₃ = c̄₀c₃ · P_movers ⊗ R†R P_AB = c̄₀c₃ · P_movers ⊗ P_AB. For the registered rule R = a + bS with a = (1 + e^(−2ig))/2 and b = (1 − e^(−2ig))/2, and the cancellation reads |a|² + |b|² = 1 and Re(āb) = 0, for every g. The method states the route facts and then the result. This step closes the gap.
- The general form. H/H(reference preparation) = ⟨P_movers ⊗ P_AB⟩ for every joint label state of the movers and the reference pair, entangled states included (2.1 × 10⁻¹⁵ on random states, five settings). The three cases of D4 are special cases.
- A consequence for P2. R cancels whatever unitary it is, and the movers never meet on the two routes. The ratio therefore carries no information about the rule for a contact between two stocks of equal charge. Checks 124 to 133 run two such rules through every junction reading (section 9, point 5).

**D5 · reference amplitude: sound.** The formula is the product of the isolated-contact amplitudes along the two routes. Both routes make two hops and one stay at A and two hops at B. At D the z³ route makes two hops and the z⁰ route two stays. This gives p_A²(1 − p_A) p_B² p_D, the squared conjugate of the stay amplitude at D, the sign (−i)⁶ = −1 from six hops against four, and the electric phases. It agrees with the engine to 1.1 × 10⁻¹⁴ at Δq = −3, +1 and −4, which the study uses, and to 4.9 × 10⁻¹⁵ at Δq = +4, −1 and +3, which it does not.

**D6 · bound: both claims are correct, question (iii) included.**

- The sum of all transpositions acts on the channel λ as its content sum. Moving a box from a row to a lower row that is at least two shorter lowers the content sum, and such a move exists unless the n rows (empty ones counted) differ by at most one. So the minimum over diagrams with at most n rows is the balanced one. The formula c(n, m) is the content sum of that diagram. P4 confirms the ten cases (3 × 10⁻¹⁰ against the stored values, exact against the formula).
- A reading −1 on a pair confines the state, a mixture included, to the −1 eigenspace of that swap. Adjacent transpositions generate all permutations of the m seats, so the state lies in the sign representation, which has dimension C(n, m) and is empty for m > n. P4 finds exactly these dimensions.
- The statement concerns seats that each hold a label of the one class.

## 9. What looks wrong, overstated or untested

1. **Question 1 says "free-fermion sector on every tree".** D3 shows a sector of identical fermions with the registered electric term. The term is a pair interaction on the path and with E in reach (section 8, D3).
2. **The generator displayed in D3 covers the colours only.** Read literally it leaves contacts between two other stocks idle, and the identity then fails by 0.2 to 0.5 (NOTE lines after check 80).
3. **The reading formula of D2 does not hold in the mixed channel of three stocks.** No result uses it.
4. **The last sentence of D2 needs "without selecting on a report".** The share added to P3 (0.81 from 0.5) is a change of channel weight by a charge report.
5. **The junction ratios do not test the rule for a contact between two stocks of equal charge.** By D4 that rule cancels in the reference pair and never acts on the movers. Two planted rules confirm it (checks 124 to 133, and section 5): with no exchange between two colours, and with the sign of the exchange between two different colours reversed, all 130 ratios stay on their predictions to 2 × 10⁻¹⁴, and the banks of the same-colour references stay the registered ones. The rules are in force: the bank of the alternating pair moves by 0.24 or more on every setting. The first rule keeps the class symmetry of D1 (3.6 × 10⁻¹⁵) and the second breaks it. For the same reason K1 reads −1 with and without the contact phase (checks 62 and 63). So the outcome sentence "the registered release exchanges stocks as bosons with an internal label" rests on P2 for two facts only: the exchange between a mover and a reference stock is blind to the label (K3 breaks this), and a hop carries no sign (K1 breaks this). For contacts between equal charges it rests on P1 and P3; of P2 only the stored bank of the alternating pair, which has no criterion, depends on that rule. The sentence "a ratio that departs from the mean swap sign: the executable holds a label-dependent term" has no converse: a label-dependent term in such a contact leaves every ratio in place.
6. **Under the registered law every reading of −1 comes from a supplied state.** The alternating pair, the determinant and the odd neutral pair are entangled in the labels. By D2 no charge operation without selection makes them from sharp words. The junction reads the swap sign that the preparation put in: by the general form of D4 the 26 readings are one identity, H/H(reference preparation) = ⟨P_movers ⊗ P_AB⟩, evaluated on 26 supplied label states (check 111 holds it on random states). The method's provenance table says the label states are supplied, and its outcome section proposes no point; the same care is needed wherever the −1 rows are quoted.
7. **In class N the sign belongs to one stock.** A "pair" of class {vacancy, upper} with one upper is one upper spread over two seats. Its reading −1 is the parity of that amplitude over the two seats. D6's "at most 2 seats" for this class is a statement about one upper.
8. **P3 supports a narrow statement.**
   - One path, one start (the pair adjacent), one set of readings, one window and one layer order. A stock is first reported at an end of the 16-holder path at count 10, and with probability 0.49 at count 16 (NOTE line after check 104). The window 17 to 96 lies after the first reflections and its means are finite-size averages.
   - The alternating pair is found adjacent with mean probability 0.118 (0.123 without the electric term). Two stocks placed at random on 16 holders are adjacent with probability 15/120 = 0.125. The symmetric pair stands at 0.295 (0.315).
   - On a path the same-colour pair and two fermions without the contact phase have identical adjacency at every count (difference 0). The difference between the symmetric and the alternating pair is therefore the effect of the contact phase alone. The electric pair term is the same in both. In the fermion description of D3 the alternating pair has the quadratic generator, and the symmetric pair differs from it by the pair term −2g n_a n_b on every active contact. With the electric term off R5 compares two free fermions (0.123) with that interacting pair (0.315).
   - R4 is the charge reading of the study that depends on the rule for a contact between two colours: the difference is +0.177 under the registered rule, exactly 0 with no exchange between two colours and exactly −0.177 with the sign reversed (checks 128 and 133).
   - The threshold 0.05 of R4 is declared without a derivation.
9. **Two stored entries are outside the method and carry no label.** `R6_fermions_without_contact_phase` and `mean_within_two_links_counts_17_96` are in the first run and in the stored file. The method defines R1 to R5. The three later additions are labelled `added_after_results`.
10. **The stored file does not record enough to recompute itself.** Missing: the norm of T1, the arrangement and the schedule of the P1 cases, the preparation marked in K2, the orientation of the path readings, the definition of a count in P3 and the start seats of the three colours. Section 6 supplies them. The file carries the digests of the published receipts, the manifest and the archive, and none of the method or of the engine that wrote it.
11. **`largest_departure_from_prediction` reports the rounding of the stored predictions**, 4.5 × 10⁻¹³, and not a departure of the engine, which is near 10⁻¹⁴ (section 7).
12. **The stored T3 passed on the second run.** See section 10.

Not found: any stored number, verdict or criterion of P0 to P4 that the recomputation contradicts.

## 10. Provenance observations

File times in this folder (UTC, 15 December 2026):

| Time | File |
|---|---|
| 02:33:50 | `fork_constants.txt` |
| 02:39:00 | `METHOD.md` |
| 02:39:11 | `METHOD.sha256`, `published_fork.json` |
| 02:48:37 | `first_run_with_T3_defect.json` |
| 02:54:28 | `exchange_channels.json` (present version) |
| 02:55:56 | `exchange_channels.py` |
| 03:03:59 | `NOTE.md` |

- The method and the stored results give 02:36 UTC as the time the method was fixed. The file and its digest are dated 02:39. The digest fixes the text as of 02:39:11.
- The study keeps its first run in the folder and names the defect in the file name. The first run differs from the stored results at four places, all in P1: T3 is 0.5 in the two-colour sector on both settings, the largest T3 is 0.5 and `passed.T3` is false. Every other entry is identical in the two files, the entries at the level of rounding error included (T1, T2, the T3 of the three-colour sector, the four T3c values and every number of P0, P2, P3 and P4). The labelled additions exist in the stored file only.
- The code therefore changed between the two runs, after the method was fixed and after a registered check had failed, and the change reached only the T3 comparison of the two-colour sector. This check does not see what changed. It establishes two things. The identity T3 holds: an independent engine gives 6 × 10⁻¹⁶ on the arrangement that reproduces the stored T3c values, so the first value was a defect of the first engine or of its comparison and no failure of D3. And the stored numbers after the change are the right ones. One variant was tried to find the cause: a fermion engine that leaves contacts between a vacancy and an upper idle departs, on the fork schedule, by 0.4994 and 0.4868 on the two settings and by nothing in the three-colour sector (NOTE lines after check 80). That has the pattern of the first run and not its value, which is 0.5 on both settings to the four digits stored. The cause stays unidentified here.
- `exchange_channels.py` is dated 88 s after the stored results. It was not opened. Whether the engine as it stands writes the stored file is for the authors of the study to confirm by running it and comparing digests.
- The stored results were replaced once during this check (40,123 bytes, then 42,747 bytes with the labelled additions).
