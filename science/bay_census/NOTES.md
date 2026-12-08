# Bay census: the strict column echo, the phase gate and the strict births of Levels 1 to 4

Law: the reciprocal seam law, electric pin `161baf823dbdb809627b254cf5c2020964460dc2`.
Engine module `2942b3a5d670dceea255782c1ec41f2b06817da0b794d75f14c83c35918f5916`. Registered seed `2026120113`.

## 1. Files, commands, run times

| File | Content |
|---|---|
| `docs/LSS/bay-census.js` | Pure module: `strictColumnEcho`, `strictOnlyBay`, `certifyBay`, `phaseGate`, `certifyStrict`, `bayCensus` and the helpers they need. |
| `tools/bay-census.mjs` | Headless tool: `--level`, `--seed`, `--out`, `--help`. |
| `tools/verify-bay-census.mjs` | Verifier, fifteen `ok` lines. |
| `science/bay_census/results.json` | Written by `node tools/bay-census.mjs --out science/bay_census/results.json`. Ten certificates and the census of Levels 1 to 4. No time stamp. Keys sorted at every depth. 579,288 bytes. |
| `science/bay_census/mutants.json` | 179 weakened rules, 165 of the module and 14 of the tool, each with its source text and replacement in the form that `tools/verify-mutants.mjs` takes. The verifier fails on each. The list records which rules the verifier was shown to test. It is no measure of coverage. |

~~~sh
node tools/bay-census.mjs --out science/bay_census/results.json
node tools/bay-census.mjs --level 1
node tools/verify-bay-census.mjs
node tools/verify-rounding.mjs verify-bay-census
~~~

Run times on one machine, Node 25.8.1, at a load of 3 to 12: the tool takes 0.5 to 1.1 s for Levels 1 to 4 and
0.3 s for Level 1 alone, the verifier 4 to 13 s. `node tools/verify-work-bay.mjs` passes with nine `ok` lines
(0.3 to 0.6 s). `node tools/verify-rounding.mjs verify-bay-census` passes on both streams (98,704 function results
moved by one unit in the last place, 8 to 16 s).
SHA-256 of `results.json`: `b7d86911727ed966e286da62ead6d7465941b894989c09fc7e9a1d75c4c7418a`.
`results.json` lies outside `docs/LSS/data`, so the data receipts do not list it.

## 2. Method

**The echo.** `b` is the blank strict input of a bay, one basis word. `β = W b` is its written image, the birth
vector. Both are unit vectors at a right angle. `J_b = I − (b − β)(b − β)ᵀ` exchanges them and fixes every vector
at a right angle to both. `G` is the coarse contrast query of the shipped phase reader: it marks the words whose
two stocks differ in load by 2, in a sector the blank strict input and the blank input of the opposite strict
pair. `Q_b = J_b · G · J_b = β βᵀ + G − b bᵀ`, a projector of rank 2 in a sector.

**Why `J_b` acts on the code as the shipped echo `J` does.** Two premises, each an exact check of a certificate:

1. `β = V s` with `s sᵀ = E`. `s = (−√2/2, √2/2)` when the reading owner held the double and `(√2/2, −√2/2)`
   when it held the vacancy.
2. `Wᵀ V = e_b sᵀ`: the code is at a right angle to the written image of each of the seven other blank inputs.

Together they give `J V = b sᵀ + V (I − E) = J_b V` and, for the shipped phase query `Q = J G J`, `Q V = V E = Q_b V`. As operators the two echoes differ:
`J_b − J` has 79 entries on the 28 words of a sector (7 on the other blank inputs, 32 between those inputs and
their written images, 40 among written words).

**The strict-only bay.** Five words: the blank strict input and the four written strict words. `W` is the 4 × 1
strict column of the shipped kernel, read through `nativeStrictWrite`: entries 1/2, −1/2, 1/2, −1/2. Its canonical
echo `[[0, Wᵀ], [W, I − W Wᵀ]]` equals `J_b` entry for entry. On those words `G` is the blank flag, and
`Q_b = β βᵀ`. `J_b` of the full sector is this echo on those five words and the identity on the other 23. The
kernel is asked for the strict repair of the pair and for the booked exchange of the two code words, which
`certify` requires, and for nothing else. No column of a non-strict input enters.

**The evidence for the two readers.** It is the logged-read identity of both readers and the two intertwining
identities. The logged-read identity is one equation per compiled read: on a code input with the pointer and the
journal bit at ready, the compiled operation writes the bit of its projector into the journal and returns the
pointer to ready. The intertwining identities are `F V = V P` for the link reader and `Q_b V = V E` for the phase
reader. Together they give the Born probability and the selective update for every code input by linearity, with
any spectator. `certify` also counts 16 selective units, 64 spectator units and 4 eigeninputs, bookkeeping
corollaries of the two intertwining identities, and 2 grant-or-refusal checks, which hold for any projector.

**Certificates.** One per orientation and declared link value f in {−6, −3, 0, 3, 6} thirds of the charge unit.
A certificate holds three lists of named checks: the full sector, the strict-only bay and the strict-only bay
inside the sector. A check has a kind, a pass flag and exact values as fraction strings. A failed identity lists
its residual entries, and a refusal fails under the name of the check that it stops. A certificate also names the
certificate of the same bay seen from the peer (`otherEnd`), counts its checks by kind (`counts`) and carries the
three conditions that remain with the reader (`remaining`). A link value that is no multiple of 3 thirds is
refused, so every certificate has one length. The digest is SHA-256 of the canonical JSON of the certificate
without its digest field: keys sorted at every depth, no spaces, UTF-8. Python reproduces all ten with
`json.dumps(body, sort_keys=True, separators=(',', ':'), ensure_ascii=False)`.

**Kinds.** A check of kind `separating` fails for an altered apparatus that the verifier names. A check of kind
`construction` holds for every column and every 0/1 flag by the way its operator is built, or follows from
another check of the list. It tests the arithmetic and separates no column and no 0/1 flag. A certificate holds
67 separating checks under 38 names: 30 in the full sector, 30 in the strict-only bay and 7 of the strict-only
bay inside the sector. It lists 37 construction checks beside them (18 and 19). Section 7, item 7 gives the reason
for each construction name.

**The phase gate.** A complex matrix is a pair of `Mat`, exact in Q(√2, i). `R(θ) = C_F (I ⊗ diag(1, e^{−iθ})) C_F`
on bay ⊗ pointer, with `C_F = flag(F)`: two link flags around the phase e^{−iθ} on the set pointer. The pointer
phase is commissioned apparatus. `applyGate` runs the gate on ρ ⊗ |ready⟩⟨ready| and refuses a pointer that is set
at the end. The published gate copies the pointer into an outside record before the uncompute. That record is
summed over, because its holder is not the reader.

**The census.** It runs no reader on a sphere. `strictBirths` and `mountedBirth` name the mounts, and each mount
takes the certificate of its orientation at the link reference. The journal of a reading owner is read with
`firstReceipts` and `certifiedReach` of `causal-set.js` on the wiring of `enrolledSphere`. D is the owner's last
productive version. s_k counts the home records that the owner first holds at its version k. The census refuses a
wiring that differs from the gateways that the settlement serves.

**The verifier.** It builds `J_b` entry by entry and multiplies once in floating point without `Mat.mul`
(tolerance 1e-12). It computes the gate readings a second time with a two-level calculation. It types the
electric weight once and derives the eighth turns from it. It writes out all ten certificates in full (104 names
in order, the kind of each, every value, the certificate of the other end, the three conditions, the digest) and
compares. It carries each sector onto the sector of its other end word by word. It replays the census from the
settlement words with a plain search over enrolled gateways, on the registered seed and on seed 7, and compares
the journals with `consensusSphere`. It reads the kernel's raw term table on the weak stocks. It compares Level 2
with the archived camera and the saved file with the tool's output byte for byte. It runs seven named alterations
through the module's own lists and asserts that each separating check fails in at least one and that no
construction check fails in any. It compiles altered phase readers in Q(√2, i) apart from the module. Section 4.7
lists the controls.

## 3. What the result states

For the strict repair of a double facing a vacancy, in either orientation by the reading owner, two commissioned
binary readers read the pair's two-level code: a link reader and a phase reader, compiled from the shipped strict
column and its adjoint on five words, the coarse contrast query of the shipped phase reader, which on those five
words is the blank flag, a link flag and a pointer that is copied and reset. On a fresh private copy of the birth
they give the exact Born probabilities and the selective update for every code input and pass the reserved
three-read tree. The evidence is the logged-read identity of both readers and the two intertwining identities.
Each named control of section 4.7 fails. Section 4.7 also lists three alterations that pass every reading, so the
supported statement is about the named controls.

The census runs no reader on a sphere. It assigns to each end of a birth the certificate of its orientation at the
link reference. The two certificates are one bay seen from its two ends. The complete spheres of Levels 1, 2, 3 and
4 hold 3, 20, 61 and 218 strict births in the replay from the registered seed. Two premises make the assignment
valid:

1. Every strict service of the settlement joins loads 2 and 0. The census checks every strict service word and
   counts 3, 20, 61 and 218 strict services. By the rule of the settlement a served gateway is strict exactly when
   it joins loads 2 and 0, so the premise holds for every seed.
2. The law lifts such a service to the strict repair of the stock double facing the stock vacancy, the one stock
   of load 2 and the one stock of load 0. The shipped kernel reproduces that repair: `nativeStrictWrite` compares
   its four terms with the strict column of the joined write and refuses a difference.

The ten certificates are five bays seen from their two ends. The certificate of the double at the reading owner at
link value f and the certificate of the vacancy at −f hold the same words with the two owners exchanged, the link
value negated and the collar coin exchanged. The write changes sign on the two blank strict inputs and on no other
input. The two mounts of a birth are the two ends of one bay at the link reference.

The reading owner of a mount is the named observer. A reading is one journal bit of that owner's reader. A mount
refers to its certificate by id and digest.

Three conditions remain with the reader. The report and each certificate carry them as `remaining`:

1. Admit the echo of the strict column, the exchange of the blank strict input and its written image on five
   words, as a private booked operation.
2. Prepare and keep the coherent private work collar without overwriting a published collar.
3. Commission the native coarse-contrast query with its blank staging collar, the flux flag and pointer reset.

The echo is no native operation of the law: the adjoint of the strict repair is no operation of the shipped
kernel. The census takes the non-strict columns out of the echo, so item 1 is worded for `J_b` on five words.
Items 2 and 3 are those of `REMAINING` in `work-bay.js`. Its fourth item calibrates the clock and the response of the
unified instrument, which the census does not run.

The apparatus by source, as the report lists it under `apparatus`:

| Source | Item |
|---|---|
| Kernel terms | The strict repair of the ordered pair: the strict column `W` on four written words |
| Kernel terms | The booked exchange of the two code words |
| Commissioned | The echo `J_b` on five words, from the strict column and its adjoint |
| Commissioned | The coarse contrast query G, whether the load contrast of a word has magnitude 2, and the link flag, each a nondemolition test that sets one pointer. On the five words of the strict-only bay G is the blank flag |
| Commissioned | The pointer, copied into one journal bit of the reading owner and reset from that recorded bit |
| Commissioned | The coherent private collar of the birth, (coin 0 + coin 1)/√2 |
| Commissioned | The pointer phase of the gate: `R(θ)` is two link flags around the phase e^{−iθ} on the set pointer |
| Declared | The link value before the birth: the reference of the law, from which the law counts changes |
| Declared | The electric weight w(ℓ) = (1/2)(ℓ/3)² of a link value ℓ in thirds |

Boundary: each certificate is an exact statement about commissioned apparatus on a fresh private copy of the
birth, and no reading is an archived detector acquisition. Every probability is an exact trace. No shot is drawn.

## 4. Readings

The ten sectors (two orientations, five link values) give the same readings unless a row names the sector.

### 4.1 Claims 1 to 6

| Claim | Exact reading | Result |
|---|---|---|
| 1 | `J_b = J_bᵀ`, `J_b J_b = I`, `J_b b = β`, `J_b β = b` | pass |
| 2 | `Q_b = Q_bᵀ`, `Q_b Q_b = Q_b`, `Q_b V = V E`. Trace 2 in the sector, 1 in the strict-only bay | pass |
| 3 | `J_b V = J V` and `J_b b = J b` | pass |
| 4 | `F V = V P`, and `certify` with `J_b` and `Q_b`: the logged-read identity of both compiled readers. The strict-only bay runs the copy `certifyBay` (section 6, point 12) | pass |
| 4 | Bookkeeping: 16 selective units, 64 spectator units and 4 eigeninputs, which follow from the two intertwining identities, and 2 grant-or-refusal checks, which hold for any projector | pass |
| 4 | Single reads of the birth: flux 1/2 and 1/2, phase 1 and 0 | pass |
| 4 | Reserved tree: leaves 000: 1/2; 001, 010, 011: 0; 100, 101, 110, 111: 1/8. Unconditioned final code diag(3/4, 1/4). Third read, flux hit 3/4. Each leaf state equals the leaf under the shipped echo | pass |
| 4 | Collar coin copied before the phase read: phase hit 1 → 1/2 | pass |
| 5 | Strict-only bay: its echo equals `J_b` on five words. Claims 1, 2 and 4 hold on it with the same numbers | pass |
| 6 | Both orientations and f = −6, −3, 0, 3, 6 | pass, ten of ten |

### 4.2 Phase gate

Code word 0 carries the unchanged link (F = 1) and takes the factor e^{−iθ}. Code word 1 carries the moved link
and takes the factor 1. The gate is two link flags around the phase e^{−iθ} on the set pointer, and that pointer
phase is commissioned apparatus. k counts gates of the reader's own apparatus. It is no time.

| Reading | Exact value | Result |
|---|---|---|
| Pointer after `R(θ)` on each bay basis input | ready on 28 of 28 words, and on 5 of 5 | pass |
| `R(θ) V = V diag(e^{−iθ}, 1)` | θ = π/4: √2/2 − (√2/2)·i. θ = π/2: −i | pass |
| `R(π/4)² = R(π/2)`, `R(π/4)⁸ = I`, order 8 on the code | | pass |
| Phase hit after k gates `R(π/4)`, k = 0..8 | 1, (2 + √2)/4, 1/2, (2 − √2)/4, 0, (2 − √2)/4, 1/2, (2 + √2)/4, 1, which is (1 + cos(kπ/4))/2 | pass |
| Flux hit after k gates | 1/2 at every k. `R(θ)` commutes with F | pass |
| One more `R(π/2)` after k gates | 1/2, (2 − √2)/4, 0, (2 − √2)/4, 1/2, (2 + √2)/4, 1, (2 + √2)/4, 1/2, which is (1 − sin(kπ/4))/2 | section 5.1 |
| The adjoint quarter gate `R(π/2)³` after k gates | (1 + sin(kπ/4))/2 | pass |
| Pointer copied before the uncompute | 1 at k = 0 and 1/2 at every k ≥ 1 | section 5.2 |

### 4.3 Electric factor

The electric weight of a link value ℓ in thirds is the supplied convention w(ℓ) = (1/2)(ℓ/3)² = ℓ²/18. No check
derives it. `D(g) = diag(exp(−i g w(ℓ)))` over the link value ℓ of each basis word. A sector holds two link
values, f and f′. `H = diag(w(ℓ))` gives `H V = V diag(w(f), w(f′))`, so `D(g)` multiplies code word 0 by
exp(−i g w(f)) and code word 1 by exp(−i g w(f′)).

The relative phase per application is g(w(f′) − w(f)):

| The reading owner held | f′ | Relative phase per application | Per g for f = −6, −3, 0, 3, 6 |
|---|---|---|---|
| the double (`double_to_vacancy`) | f + 3 | g(1/2 + f/3) | −3/2, −1/2, 1/2, 3/2, 5/2 |
| the vacancy (`vacancy_to_double`) | f − 3 | g(1/2 − f/3) | 5/2, 3/2, 1/2, −1/2, −3/2 |

g/2 is the value at the link reference f = 0, in both orientations. At g = π/2 a word of link value ℓ turns by
2·w(ℓ) eighth turns, a whole number for a link value in whole charge units. The module and the verifier each type
the weight once and derive the eighth turns from it. The moved word turns by t = 2(w(f′) − w(f)) eighth turns per
application against the unchanged one: −3, −1, 1, 3, 5 and 5, 3, 1, −1, −3. After k applications the phase hit is
(1 + cos(k t π/4))/2, and with one more `R(π/2)` it is (1 + sin(k t π/4))/2.

### 4.4 Certificates

Ten certificates, all passing, each with 67 separating checks (30 + 30 + 7) and 37 construction checks (18 + 19).
They are five bays seen from their two ends. The census uses the two at link 0.

| id | SHA-256 of the canonical JSON | Other end |
|---|---|---|
| `strict-column/double_to_vacancy/link=-6` | `edaeba0ac408e21766bf0664a1b8de99a2dbe7eeb51e4cd2ab563e0d765bc7a8` | `vacancy_to_double/link=6` |
| `strict-column/double_to_vacancy/link=-3` | `2cefe9478ee85e3e40a707703417952516f53f0abc511a9a3dc77622a8513c53` | `vacancy_to_double/link=3` |
| `strict-column/double_to_vacancy/link=0` | `8a5aa17e008946b44305c58f9a0350e2f32b0dcca9b9499c3acbb04117d0e742` | `vacancy_to_double/link=0` |
| `strict-column/double_to_vacancy/link=3` | `f2d4ad1820b83df187ca0765eb31d7a601724c102c88b51f23b82f8e3563b148` | `vacancy_to_double/link=-3` |
| `strict-column/double_to_vacancy/link=6` | `09f7c0d0ec2f2584700b93b20874dd57e03a9a9c82d448ce2ffe26109d3ff82c` | `vacancy_to_double/link=-6` |
| `strict-column/vacancy_to_double/link=-6` | `7fd1a449c48b75761a12d3c0e9e627e513e8e2bcea8410b4fa8f2bd2967cfac6` | `double_to_vacancy/link=6` |
| `strict-column/vacancy_to_double/link=-3` | `33ba1b548bb296bc600250f696a1df260157d7f247526a9c5c91b77424cb788d` | `double_to_vacancy/link=3` |
| `strict-column/vacancy_to_double/link=0` | `d9f1a1efc304325e9ff761a58e5991cf015214c9cac11f6f0589352f8e348e59` | `double_to_vacancy/link=0` |
| `strict-column/vacancy_to_double/link=3` | `2e33eefa35a81e4589a2b3960da03e5e56fdfbcfea0a4c564072cdd3fe379a1d` | `double_to_vacancy/link=-3` |
| `strict-column/vacancy_to_double/link=6` | `d0f2cc1efcacdcc1c56b2b0190740302622c01043380b2333f6acc2795a06228` | `double_to_vacancy/link=-6` |

Code words of a certificate, as the reading owner names them: word 0 is lower weak at the reading owner and upper
weak at the peer when the reading owner held the double, with the link unchanged at f. Word 1 exchanges the two
stocks, with the link at f + 3. When the reading owner held the vacancy, word 0 is upper weak at the reading owner
and lower weak at the peer at f, and word 1 the exchange at f − 3.

A fraction string carries the minus sign U+2212. A JSON number, such as a link value in thirds, carries the ASCII
hyphen-minus. Both occur in one certificate, and `conventions.values` of the result says so.

### 4.5 Link reference

The link value 0 of a mount is the declared reference of the law, from which the law counts changes. No owner
reads it. The result names it `linkReferenceThirds` in each mount and gives `source: declared reference`.

Declared. The law starts each seam at its prepared value and reports every link value as a change from it
(`primary_comparisons` in `model/candidate_laws/reciprocal_seam/electric.py` at the pin: "Starting each seam at the
preparation reference makes every reported value a change"). It fixes no absolute value for the prepared link, and
it compiles each strict write of the primary settlement at the reference. Each mount selects its certificate at
the reference 0.

Forced. No other operation of the primary settlement writes the link of a birth gateway:

- `settle` serves each gateway once, from the owner with the higher ballot, and writes one reciprocal service
  word and one rank at both ends. The census checks that record at every gateway.
- A comparison writes the link of its own gateway and no other (`repair_terms` and `flux_after` of the law).
- A quiet repair and a withheld comparison move no charge. In the shipped kernel a quiet repair returns both
  stocks on 47 of the 49 ordered pairs of stocks, and a withheld comparison on all 49. On the two strict pairs
  the outward link at the owner of the double changes by 0 or by 3 thirds.
- No field step runs in the settlement.

The link of a birth gateway is therefore at its prepared value when the birth is served. A strict birth leaves
load 1 at both owners, so no owner takes part in two strict births and each birth joins prepared stocks. The law
refuses a settlement where an owner takes part in two, and so does the census.

Dependence. No reading of claims 1 to 5 or of the phase gate depends on the prepared value f: the ten
certificates give the same numbers. The electric factor does. Its relative phase per application is
g(1/2 + f/3) when the reading owner held the double and g(1/2 − f/3) when it held the vacancy, and g/2 is the
value at the reference.

The archived Level 2 camera (`docs/LSS/data/player-electric/birth-level2.json`, SHA-256
`6e8168ffcfda15e036368a0765b8906f05d1feae728cd26b96fcffc0b3f5524d`, as `receipts.json` lists it) records changes
of link values. At each of the 20 strict gateways the two owners record opposite changes. The change at the
reading owner is the step of its orientation on 12 births, 3 thirds where it held the double and −3 where it held
the vacancy, and 0 on 8 births. All 391 quiet gateways record 0. The archive confirms the orientation, the
reciprocity of the two ends and the size of the change. It is silent on the value before the birth.

Boundary: 0 is the reference of the law, and the settlement records hold no electric reading.

### 4.6 Census of Levels 1 to 4

A census over all births is a census of the replay. No single observer holds it. A service rank places a service
after the earlier services at its two owners and their neighbours. It is no time. A journal counts the reading
owner's own records: its home record and D productive versions after the home record of that owner, D + 1
records. A version is no elapsed time, and D is no time that two owners share.

| Level | Owners | Gateways | Strict | Quiet | Abstained | Highest service rank | Births | Mounts | Births whose smaller address held the double | D, least to greatest | Origins held by a reading owner |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 80 | 120 | 3 | 102 | 15 | 38 | 3 | 6 | 3 | 11 to 11 | 79 of 79 |
| 2 | 320 | 480 | 20 | 391 | 69 | 51 | 20 | 40 | 15 | 22 to 28 | 316 of 319 |
| 3 | 1,280 | 1,920 | 61 | 1,610 | 249 | 50 | 61 | 122 | 30 | 43 to 49 | 1,277 of 1,279 |
| 4 | 5,120 | 7,680 | 218 | 6,571 | 891 | 55 | 218 | 436 | 107 | 86 to 97 | 5,112 of 5,119 |

End 0 of a birth is the owner with the smaller address. The address order is a label of the replay, a diagnostic
of the computation. "Held the double" is the load 2 in the service word. Two readers of the settlement words give
the counts of births whose smaller address held the double, the loads of `strictBirths` and the verifier's own
replay, and the verifier asserts both.

Each level has as many mounts with the double at the reading owner as with the vacancy: one of each per birth.
Both certificates at link 0 serve every level. Link reference: 0. The origins that a reading owner lacks belong to
owners outside its enrolled component: 3, 2 and 7 owners on Levels 2, 3 and 4. Service ranks of the births: 8 to
36 on Level 1, 1 to 46 on Level 2, 1 to 44 on Level 3 and 1 to 52 on Level 4.

The counts belong to the registered seed. Every strict service joins loads 2 and 0 under every seed, by the rule
of the settlement, so the statement about the readers holds for every seed. Seed 7 at Level 1 has 5 births with D
from 11 to 13, and each of its mounts takes one of the same two certificates. The verifier replays it.

Mounts per value of D. Level 2: 22: 6, 23: 15, 24: 6, 25: 6, 26: 3, 27: 3, 28: 1. Level 3: 43: 5, 44: 9, 45: 32,
46: 43, 47: 21, 48: 8, 49: 4. Level 4: 86: 12, 87: 59, 88: 92, 89: 88, 90: 63, 91: 35, 92: 32, 93: 23, 94: 18,
95: 9, 96: 3, 97: 2.

The six mounts of Level 1:

| Birth | End | Reading owner | Peer | Slot | Peer slot | Service rank | The reading owner held | Shell sizes s_1 … s_11 |
|---|---|---|---|---|---|---|---|---|
| 0 | 0 | 1 | 3 | 1 | 0 | 36 | double | 3 4 5 9 10 11 11 10 10 4 2 |
| 0 | 1 | 3 | 1 | 0 | 1 | 36 | vacancy | 2 4 6 6 10 11 12 10 11 6 1 |
| 1 | 0 | 10 | 11 | 1 | 1 | 32 | double | 3 6 7 10 12 10 11 7 6 5 2 |
| 1 | 1 | 11 | 10 | 1 | 1 | 32 | vacancy | 3 5 8 9 11 13 10 7 8 4 1 |
| 2 | 0 | 25 | 66 | 0 | 2 | 8 | double | 3 5 6 9 10 11 11 11 7 5 1 |
| 2 | 1 | 66 | 25 | 2 | 0 | 8 | vacancy | 3 6 7 9 12 12 11 8 6 4 1 |

Services after a birth. A certificate holds for a fresh private copy of the birth. After its birth an owner of
the pair can be served again at its other gateways. Each such service is quiet and finds load 1 at the owner, the
load that the birth leaves. At one owner a higher rank is a later service of that owner.

| Level | Births with a later quiet service at one of the two owners | At both owners | Later quiet services |
|---|---|---|---|
| 1 | 2 of 3 | 0 | 2 |
| 2 | 17 of 20 | 9 | 39 |
| 3 | 52 of 61 | 26 | 118 |
| 4 | 196 of 218 | 84 | 396 |

The strict repair writes the two weak stocks. On a weak stock against any stock, placed at either side, the repair
and the withheld comparison of the shipped kernel are one identity term: both stocks returned, amplitude 1, no
coin, no charge moved. That holds in all 56 placements (2 operations, 2 weak stocks, 7 stocks, 2 sides), which
are 48 distinct kernel entries. A later service therefore leaves the code in place on the kernel's terms. The
verifier pins the three counts of each level from its own replay.

### 4.7 Controls

Named controls that fail. "Fails n" counts the failed checks of the module's list on the strict-only bay and on
the sector.

| Named control | Reading |
|---|---|
| Echo on another column of the sector (the opposite strict pair, or a quiet input) | It is a reflection, `Q V = 0`, `certify` refuses, the phase hit of the birth is 0 |
| Strict column with its signs stripped, under the birth of the law | `Q_b V = V (I − E)`. Fails 15 and 14. The phase hit of the birth is 0 |
| Strict column that is no unit vector | β·β = 3/4, `J_b J_b ≠ I`, `Q_b Q_b ≠ Q_b`. Fails 22 and 21 |
| Link predicate `F` replaced by the blank flag | Fails 14 and 14. `certify` refuses. The tree is refused under `J_b` and under the bay's own echo. Phase hit 1 and flux hit 0 at every k. The certificate fails under the id of the genuine one with another digest. A census over a book that holds it reports `allPass: false` |
| The identity as the bay's own echo | Claim 3 fails, claim 5 on the strict-only bay, and the tree under that echo is refused. Fails 4 and 3. The checks with `J_b` and `Q_b` stand |
| Coarse contrast query on one written word in place of the strict inputs | `Q_b = β βᵀ + G − b bᵀ` fails, and `certify` refuses. Fails 13 and 13 |
| Code columns exchanged | `F V = V P` and both electric identities fail: code word 0 then carries the moved link. Fails 8 and 8 |
| Strict column exchanged with the column of the opposite strict input, in the sector | `Wᵀ V = e_b sᵀ` fails: that column has weight on the code. Fails 17 |
| Strict-only bay that differs from the sector in its echo, its phase test, its code, its birth, its link predicate, its booked exchange or its code labels | Each fails its own embedding checks and no other: two for the echo, one for each other part |
| Collar coin copied before the phase read | Phase hit 1/2 in place of 1 |
| Pointer copied before the uncompute | Phase hit 1/2 at every k ≥ 1 |
| Gate without its uncompute | Refused: the pointer did not return to ready |
| Link value that is no multiple of 3 thirds | No certificate. The list of such a bay fails on the refused electric factor |
| Altered kernel: strict repair with stripped signs or one coin, booked exchange with a wrong charge, half a unit or a target outside the code, quiet repair or withheld comparison that moves charge or changes a stock, a repair of several terms on a pair that is no strict pair | Refused |
| Altered kernel on a weak stock: a withheld comparison that returns another stock at either side, half the amplitude, a coin or a moved charge, and a repair with four terms | Refused |
| Altered settlement record: two words or two ranks of one gateway disagree, a strict service of other loads than 2 and 0 (four cases), an owner in two strict births, a wrong gateway count | Refused |
| Altered region: a gateway without a peer, a gateway that the settlement did not serve, a far end that names another owner, two gateways with crossed back slots | Refused |
| Service after a birth of another status, of a lower rank or of the rank of the birth | It is left out of the count of later quiet services |
| Fifteen altered copies of the saved result: a shell count, an orientation, a link reference, a certificate reference, a service rank, a count of later services, a dropped birth, a flipped check, the certificate with the blank flag, a changed hit with a fresh digest, a changed kind with a fresh digest, the shipped first condition in a certificate, a dropped condition of the report, the link reference marked as a reading, another seed | Rejected |

Kinds. Seven of the alterations above run through the module's own lists on the strict-only bay and on the
sector: the stripped column, the column that is no unit vector, the blank flag as link flag, the identity as own
echo, the coarse contrast query on one written word, the exchanged code columns and the exchanged strict columns. Each of
the 30 separating checks of a bay fails in at least one of them. No construction check fails in any.

Alterations that pass every reading. They are no named control.

| Alteration | Reading |
|---|---|
| A bay built consistently on the strict column with stripped signs, (+, +, +, +)/2: the echo, the phase test and the birth all come from that column | Every reading passes: the single reads, the eight leaves, the coin control, the gate table, both quadratures, the published control and both electric reads. 4 of 49 checks fail, each an identity against E: `J_b fixes the code vector`, `Q_b V = V E`, `s sᵀ = E` and `certify`. On five words `Q_b = β βᵀ` for every unit column, so the phase hit 1 on the birth of a column holds for any column. A global sign of the column gives the same state and fails nothing |
| A link flag that differs on the blank word alone | All 49 checks of the strict-only bay pass. The embedding check `the link predicate agrees on those words` separates it |
| Every equatorial phase reader, (word 0 + e^{iα} word 1)/√2, in the reserved tree | The eight leaves and the eight leaf states of the law, run here for α = π (the law), 0, π/2, 3π/2 and π/4. The single phase read of the birth separates them: 1, 0, 1/2, 1/2 and (2 − √2)/4. Section 5.3 gives the general form |

## 5. The phase reader: conventions and exact readings

**5.1 Sign of the quadrature.** With `R(θ)` as defined in section 2, one more `R(π/2)` after k gates `R(π/4)`
gives (1 − sin(kπ/4))/2. The reading (1 + sin(kπ/4))/2 belongs to the adjoint quarter gate `R(π/2)³`. It is also
the reading when the electric factor `D(π/2)` at f = 0 supplies the k turns and `R(π/2)` follows. Convention:
`R(θ)` multiplies the unchanged-link word by e^{−iθ}, and `D(g)` at f = 0 multiplies the moved-link word by
e^{−ig/2}. The two turn the code in opposite senses.

**5.2 Publication before the uncompute.** With the pointer copied into an outside record before the uncompute,
the phase hit is 1/2 at every k ≥ 1, k = 8 included. The first published gate leaves `F ρ F + (I − F) ρ (I − F)`,
and each later published gate returns that state. Both are exact checks. The intact gate reads 1 at k = 8, so the
control separates the two there.

**5.3 The reserved tree fixes one number of the phase reader.** Let the phase reader project on the code vector
φ, and let p = |⟨1|φ⟩|², its weight on code word 1. The tree reads the phase once, after a link complement, where
the code is at word 1. Its leaves are 000: 1/2; 001, 010, 011: 0; 100: p(1 − p)/2; 101: p²/2; 110: (1 − p)p/2;
111: (1 − p)²/2, and each leaf state is word 0 or word 1 of the code. The tree therefore fixes p = 1/2 and nothing
else about the reader. Every equatorial reader gives the leaves and the leaf states of the law, the reader I − E
among them. A reader on (3/5, 4/5) gives 72/625, 128/625, 72/625 and 81/1250 on the last four leaves. The single
phase read of the birth has the hit |⟨φ|s⟩|², which is (1 − cos α)/2 for an equatorial reader and 1/50 on
(3/5, 4/5). That read and the instrument identity `Q_b V = V E` fix the reader. The tree tests a repeated link
read and the even statistics of a phase read after a link complement.

## 6. Choices

1. **Exports.** Beside its five entry points the module exports the helpers that the tool and the verifier call
   and that the controls feed with altered inputs: `CMat`, `UNIT8`, `cos8`, `sin8`, `applyGate`,
   `recordReadComplex`, `readHit`, `phaseHit`, `electricWeight`, `strictEmbedding`, `canonical`, `sha256Hex`,
   `certificateId`, `assembleCertificate`, `strictCertificate`, `strictCertificates`, `linkLaw`, `weakStockLaw`,
   `linksBeforeService`, `laterQuietServices`, `bayCensusReport`, `SCHEMA`, `LINK_VALUES`, `CENSUS_LEVELS`,
   `LINK_REFERENCE`, `STRICT_REMAINING`, `APPARATUS`.
2. **One book of certificates.** `bayCensus` takes an optional `certificates` map, so one book serves all levels
   of a report. The control with a failing certificate passes its own book.
3. **One list per bay.** `certifyStrict` also lists the gate, the electric factor, the two controls and the two
   checks of the published gate, so one list certifies a whole bay and one digest covers it.
4. **The booked exchange from the kernel.** The strict-only bay also reads the booked exchange of the two code
   words from the kernel, because `certify` requires `S = X`. The verifier logs the kernel calls: the strict
   repair of the pair and the exchange of (upper weak, lower weak) and of (lower weak, upper weak).
5. **Levels.** `--level` takes one level or a range A-B of Levels 1 to 6. The default is 1-4. Levels 5 and 6 serve
   as extra spheres (3 to 5 s and 2 MB, 40 to 84 s and 14 MB, by the load of the machine), and the journal readers
   of `causal-set.js` take that time. Levels 7 and 8 are refused for their size. `--output` is accepted beside
   `--out`, the name of the option in `consensus.mjs` and `rulers.mjs`.
6. **Digest inside the module.** SHA-256 is computed inside the module, synchronously, so the census is one pure
   call in Node and in the browser. `digest.js` is asynchronous. The verifier compares the digest with
   `node:crypto`.
7. **Journals per reading owner.** The journal comes from `firstReceipts` and `certifiedReach`, per reading owner.
   `consensusSphere` covers Levels 1 to 4 and the component of observer 0 alone. The verifier compares the
   journals with `consensusSphere` and with a plain search on all four levels.
8. **A full result.** `results.json` prints each certificate with every check, its kind and its values, 0.6 MB.
   Beside the certificates and the census it holds `assignment`, `apparatus`, `remaining`, `afterBirth` and the
   `declared`, `forced` and `dependence` texts of `linkBeforeBirth`. The schema id is `ldc.bay-census.v1`.
9. **Two tree names are separating.** `claim 4: reserved tree leaves` and `claim 4: every leaf state equals the
   leaf under the bay's own echo` carry the kind `separating`. A refusal of `reservedTree` fails under the name of
   the check that it stops, so both names fail for the blank flag as link flag, and the second also for the
   identity as own echo.
10. **Temporary files.** The verifier writes two files into a folder under the system temporary folder and
    removes the folder at exit, as `verify-causal-tools.mjs` does.
11. **Logic repeated from shipped files.** `bay-census.js` repeats the one-column form of `sectorWrite` and
    `workBay`, the pointer copy `COPY_ONLY`, the word layout of `native-settlement.js` in `transposed`, SHA-256
    beside `digest.js`, and `certify` as `certifyBay` (point 12). The embedding checks compare the two bays in every
    certificate.
12. **One query on five words.** `certify` of `work-bay.js` requires the blank control `J blank J` and the phase
    test `J G J` to read the singlet and to differ off the code, so that the blank flag stays an independent control
    of the shipped reader. On the five words of the strict-only bay G is the blank flag and the two are one test, so
    `certify` refuses that bay for this requirement alone. The strict-only bay runs `certifyBay`, a copy of
    `certify` in which a bay of one blank input needs only that its blank control reads the singlet. The sector runs
    `certify` itself. The verifier requires the refusal of `certify` on each strict-only bay, and the same result or
    the same refusal from both functions on every sector, as built and with `J_b` and `Q_b`, and under each named
    alteration of section 4.7.

## 7. Limits of the reading

1. **An absolute prepared link value.** A law that fixes an absolute prepared link value selects another
   certificate per mount. All five link values pass with the same readings except the electric factor of section
   4.3, which depends on f.
2. **Certificate digests depend on wording.** A reworded check name or condition changes the digest and no
   reading. The verifier pins every name, every kind and the three conditions.
3. **Refusals that no control reaches.** In `strictOnlyBay`: the Gauss sector of the lift, four written words, one
   unchanged and one moved link value, a missing code word. `nativeStrictWrite` refuses each altered strict repair
   first. In the census: a journal that does not close, and a wiring that differs from the settlement. Both
   compare two shipped readers, and the verifier's plain search confirms the same journals on Levels 1 to 4. In
   the tool: the exit status 1 of a run-time refusal. The refusal of Level 7 has a control and no entry in
   `mutants.json`, because a weakened copy runs for minutes.
4. **Runtime.** Node 25.8.1 ran every check. A scan of the three source files finds no feature above Node 22.
5. **Above Level 4 some reading owners sit in small enrolled components.** On Level 6 the least D is 2. The census
   reads each owner's own journal, so the range of D then mixes components, and a range of D above Level 4 names
   the component. The verifier covers Levels 1 to 4.
6. **D and the records of an owner.** The result gives the last productive version D and the record count D + 1
   of each reading owner. The home record is the zero of that owner's own clock, and D productive versions follow
   it.
7. **The construction checks separate no column and no 0/1 flag.** They are 18 names of a sector and one more on
   the strict-only bay. The tag rests on the reason below and on the seven alterations of section 4.7, under which
   none of them fails. It is no proof that no apparatus fails them. Outside that class a construction check can
   fail: a code with weight on a blank input fails `the code lies in the written words`, and a link flag with an
   entry other than 0 or 1 is no projector, so a gate built from it fails the checks of unitarity, of the pointer
   return and of the order.

   | Construction check | Why it holds for every column and every 0/1 flag |
   |---|---|
   | `claim 1: J_b is symmetric` | `I − d dᵀ` is symmetric for every vector d |
   | `J_b b = β` | b is a blank word and β lies in the written words, so `dᵀ b = 1` for every column, unit or no unit |
   | `J_b fixes every basis word outside b and the written strict words` | `J_b − I = −d dᵀ` lives on the support of d |
   | `claim 2: Q_b is symmetric` | `J_b · G · J_b` with symmetric factors |
   | `the code lies in the written words` | V is built on written words |
   | `claim 4: unconditioned final code diag(3/4, 1/4)` | `reservedTree` refuses a tree whose leaves differ from the code law or whose sum differs from this reference, so the check follows from the leaves |
   | `claim 4: third read, flux hit` | It is a sum of leaf probabilities, so it follows from the leaves |
   | `R(θ) is unitary`, both angles | A product of flags and a diagonal phase, each unitary for every 0/1 flag |
   | `R(θ) returns the pointer to ready on every bay basis input`, both angles | Each basis word is an eigenvector of a diagonal 0/1 flag, and the second flag undoes the first |
   | `R(θ) commutes with the link predicate`, both angles | The gate is built from F and from pointer operators |
   | `R(pi/4)² = R(pi/2)` | The two inner flags cancel for every flag |
   | `R(pi/4)⁸ = I` | The pointer phase has order 8 |
   | `eight gates R(pi/4) return the birth state` | It follows from `R(pi/4)⁸ = I` for every state |
   | `control: the published gate leaves F ρ F + (I − F) ρ (I − F)` | The outside record removes the terms between F and I − F of every state |
   | `control: a second published gate leaves that state unchanged` | A state without terms between F and I − F takes a phase per block |
   | `premise: Wᵀ V = e_b sᵀ` on the strict-only bay | With one blank input it is the definition of s. In the sector it is separating |

8. **"Every equatorial reader" rests on the form in p.** The form of section 5.3 follows from the two-level code
   law in three lines. The verifier runs five equatorial readers and four real readers off the equator, each
   compiled on the five words, and finds the form at each.
9. **The later services leave the code in place on the kernel's terms.** The kernel returns both stocks with no
   coin. Keeping the collar private through those services is the second remaining condition.
