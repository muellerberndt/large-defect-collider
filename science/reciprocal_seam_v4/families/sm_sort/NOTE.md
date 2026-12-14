# Which Standard Model groups can each catalogued v4 excitation still join?

14 December 2026 · law `reciprocal_seam_v4` · cut `level202-r13952` ·
campaign `20261213-v4-r13952-01` · release `20261203-electric-seams-v1` ·
seed 2026120202 · electric shot 0 · manifest SHA-256
`da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07`

**What this tests.** A level-1 inference. The inputs are single-home
records (each home's settled charge and settled load) and shared records
of two homes (strict repair outcomes, bridges and booked exchanges), all
archived history. Every catalogued excitation class is sorted by its
archived charge, read through the declared five-level code, then by the
declared colour, z-sign, hypercharge and exchange structure and by the
finished family experiments on prepared copies. Every count in this note
is our tally, which no observer made. No conclusion is drawn at 2a or 2b:
no class is identified with a Standard Model particle in the observers'
effective description, and no agreed history is read. The census proposes
no score change.

**When the Method was written.** The folder was untracked when the Method
was written, so the time 11:34 in its first line cannot be verified.
Since the first run that recorded it, after the audit (m7 below),
`method_sha256` in the JSON fixes the Method text. This paragraph stands
outside the Method, so that hash still matches.

## Method

First written at 11:34, before any stage was computed, and revised after
the audit of the census on 14 December. Every revision is listed under
"Changes after the audit"; the earlier "Changes after seeing results"
stand as written. The JSON records the SHA-256 of this section, from its
heading up to the heading "Results" (`method_sha256`).

Before writing it I read the law (`SPEC.md`, `CELL.md`, `CHARTS.md`,
`GAUGE.md`, `dynamics.py` of `reciprocal_seam_v4`, and the electric table
of the parent), the structure and published counts of the catalogue files,
and the notes of the five family experiments. A correction of stage C (the
sign of the declared centre element z is the weak-doublet sign and is
compared with the SU(2)_L centre, not with fermion against boson) and the
results of `current_response`, `weak_currents` and `photon_field` arrived
before any stage was computed. All five family folders have since been
audited. This method cites them after their audits. The audit of
`current_response` corrected two of its readings, also before any stage
was computed: the −1 on a weak single is read on the closed word whose
matrix is the centre element z and restates the declared lift difference
(a full turn of the port frame reads +1 on a weak single), and its exchange
reader separates a contact term, not bosons from fermions. Stages C and D
below use the corrected statements, and no value of `current_response`
enters as a measured reading.

Two clarifications were added while coding, before any stage was computed.
(1) A regional class is keyed by its subset and its label content; the
ordered charge patterns are sub-counts. (2) In the connected account a
strict pair is the isospin singlet only when both of its homes lie inside
the aperture. A repair home whose partner lies outside keeps its archived
sharp label, the joint outcome the two homes share.

### Question

For each excitation class that the catalogue lists with a label content,
which of thirteen Standard Model groups remain compatible with the
cheapest readings that can discriminate, applied to every content as one
conjunctive filter? Which reading would separate what remains, at which
level, and which observers could take it?

### Sources

| Source | Use in the census | Status |
|---|---|---|
| Run manifest | Hash check | Archived history |
| `material/summary.json` | Hashed only | Archived history |
| `material/electric-summary.json` | Loaded: charge table `(0,1,1,1,0,−3,−3)` for vacancy, colours 1–3, upper 4, lower 5, double | Archived history; the table is declared code |
| Two 65,536-row windows of the seven material files (rows 0 and 295,974,993) | Read: regional paths, distinct member sets, load against charge, issuers by status and load | Archived history, bounded reads, hashes checked against `markers.json` and `regions.json` |
| `information.json` (`settled_charge`, `initial_charge`, `load_repair`, `route_0`, `charge_pair_0`) | Loaded: core-wide stock counts by settled load and charge; booked pairs by route and by issuer and receiver charge | Catalogue tally of archived history |
| `census.json` | Loaded: repairs, moving repairs, booked totals | Catalogue tally |
| `collective.json` and `collective/groups-NN.bin.gz` | Loaded: linked pairs, groups of 3–8, open flags, neighbourhood charges and counts, topology histograms | Catalogue tally; record files hashed against the index |
| `regions.json`, `markers.json` | Loaded: path patterns, window hashes | Catalogue tally |
| `weak-sums.json` | Loaded: neighbourhoods of one and two repairs | Catalogue tally |
| `eligible.json` | Loaded: sharp triples H–A–B | Catalogue tally |
| `directory.json` | Loaded: the number of seam-footprint classes, which are not keyed | Catalogue index |
| `bosons.json` | Hashed only. No test from it is applied to any class | Prepared follow-ups in the catalogue |
| `colour_symmetry` | Loaded: colour weights for two and three singles | Finished, after its audit |
| `current_response` | Loaded: characters and subduction premises for the 2I content | Finished, after its audit |
| `photon_field` | Loaded: the gapless criterion under both declared readers, the precondition of E | Finished, after its audit |
| `weak_currents` | Hashed only. Its values are cited in prose (the connected account, the W quantum numbers) | Finished, after its audit |
| `group_release` | Hashed only. No stage uses it; its audit (M4 there) changed its bound-weight statements | Finished, after its audit |
| RER law files | Declared code | Read only; SHA-256 recorded |

### Excitation classes

1. **Stocks**, one home each, by settled load and settled charge. A
   colour single (load 1, +1), an upper (load 1, 0), a lower (load 1, −3),
   a double (load 2, −3) and a vacancy (load 0, 0). A neutral upper and a
   vacancy both read zero charge. The home's own settled-load record
   separates them: load 1 against load 0. A lower and a double both read
   −3, and the load separates them as well (1 against 2). The double is
   declared as the weak determinant: "The weak determinant sets the phase
   of the double" (parent SPEC, step 4). In the one dictionary of the
   specification the vacancy is the vacuum, so it is no excitation. It is
   listed as the reference. Core-wide counts come from the joint table of
   settled load and charge in `information.json`. Held and repair-born
   singles are given as sub-counts from the `initial_charge` table. The
   windows test the joint table directly.
2. **Strict repairs.** One class: a lower and an upper on the two homes of
   one strict contact, both reporting (12,501,370; 10,233,619 of them have
   no bridge). The two orientations (the double's home keeps −3, or the
   vacancy's home takes it) have the same label content and are sub-counts.
3. **Linked pairs.** One class: two repairs and one bridge (912,518).
4. **Groups of 3 to 8 linked repairs.** One class per size n. Open groups
   are flagged. The members' charges are read even in an open group.
5. **Regional groups** of the two windows. For every H–A–B–C(–D) path of
   `regions.py` take the subsets B,C; A,B; A,B,C; B,C,D; and A,B,C,D. One
   class per subset and label content. A is a repair home whose partner H
   lies outside every subset, because the catalogue's path patterns start
   at A (`regions.json`). The same label contents, a strict pair with one
   more single, are sorted core-wide in family 9 on booked triples. B, C
   and D are held singles. A class count is a number of
   subset readings: a path of three members gives three subsets, a path of
   four members two, and paths overlap. Each class also carries its number
   of distinct member sets.
6. **Neighbourhood apertures** that the catalogue lists: (a) one repair
   with its complete neighbourhood of three held singles and a vacancy
   (`weak-sums.json`, strict 1); (b) two linked repairs with six held
   singles (strict 2); (c) a group of 3–8 repairs with all its distinct
   native neighbours (`collective.json`). For (a) and (b) the charge fixes
   the label content whenever the charge lies in −3…+3: three or six
   charges from {+1, 0, −3} that reach such a sum can be split in one way
   only. The check proves this by enumeration. For (c) with a charge in
   −3…+3, no neighbour can read −3 (the bound of the collective note
   leaves no room). The colour neighbours then number Q + 3n. Every other
   neighbour reads zero. The record's vacant count separates vacancies
   from uppers among those. Classes with a charge outside −3…+3 keep their
   charge as the key and need no content.
7. **Field lead.** The face-field signal of a moving repair, the photon
   lead of `bosons.json`. One class. Its sources are the moving repairs.
   The field carries no label of the five-level code.
8. **Booked pairs**, the issuer and the receiver of each booked exchange
   with both homes in the core (`information.json`, tables `route_0` and
   `charge_pair_0`). The route comes from the issuer's formed flag and the
   receiver's settled load (`docs/LSS/v4-archive.js`): `formed_to_partner`
   (a formed half booked to its own partner), `formed_to_third` (a formed
   half booked to any other home), `held_to_held` (an issuer that is not a
   formed half, booked to a single) and `held_to_nonsingle` (the same
   issuers, booked to a vacancy or a double). In both windows every issuer
   is a held single or a formed half. The transfer is the receiver's
   settled charge minus the issuer's. One class per route and transfer
   cell when the labels that the route admits and the transfer fix the
   content. A `formed_to_partner` cell is the strict pair (one upper, one
   lower, s = 1). The `held_to_held` 0 cell is split by the `charge_pair_0`
   cell (1,1): 13,381,195 colour-to-colour pairs, which no other route can
   produce, and a remainder of two uppers or two lowers. A cell whose
   content the tables do not fix is one class with its possible contents.
   The content of a pair counts its two homes only; a formed receiver's
   own partner is not in it.
9. **Sharp triples H–A–B** (`eligible.json`): A a formed half that booked
   to a third home B, H the partner of A, all three homes in the core. B's
   settled load splits the triples into vacancy, single and double. B is a
   colour single exactly in the `formed_to_third` cells +1 and +4, whose
   bookings include at most 59 with H outside the core. Those triples are
   given as a lower bound with a range of 59; B an upper or a lower is not
   separated by the tables. Content: the strict pair H–A (one upper, one
   lower, s = 1) plus B.

**What is not keyed.** The 104 seam-footprint classes of `directory.json`
carry no label content of their own, so the sort cannot key them. An
aperture enters when the catalogue lists archived records of named homes
whose label content the records fix, or a stated set of possible contents.
Prepared follow-ups enter only as stage readings.

These are apertures on the same records. One home can sit in several
classes: a lower is a stock, half of a repair, a member of a group, the A
of a regional path and the issuer of a booked pair. Class counts are not
counts of independent particles, and the families are not added into one
total.

**Equivalence.** A class is keyed by its aperture and its label content:
colour singles k, uppers u, lowers l, doubles d, vacancies v and strict
pairs s inside the aperture. The charge follows from the content. Every
stage below is a function of the content alone. It is computed once per
distinct content and shared by every class with that content. The contents
of families 1–7 are numbered first, in key order. Contents first met in
families 8 and 9 follow. A class whose content the tables do not fix
carries its possible contents and no survivors.

### Candidate groups and their Standard Model multiplets

The five-level code is identified with the Georgi–Glashow 5̄
(`colour_symmetry`; `GAUGE.md`): the colours with (3̄,1)_{1/3}, the weak
pair with (1,2)_{−1/2}, and the port-service mean
diag(1/3,1/3,1/3,−1/2,−1/2) with the hypercharge. Under this
identification the colour single carries the quantum numbers of the 3̄ of
d^c. Whether a cluster is 3 or 3̄ is a naming convention fixed by this
choice. Antiparticles enter through conjugate multiplets. Every target
enters through the components that Q = T3 + Y fixes in its unbroken (T, Y)
multiplets. The Higgs doublet therefore enters with four components: H⁺
and H⁰ in H (1, ½, +½), H⁰* and H⁻ in its conjugate H̃ (1, ½, −½).

| Group | Q (thirds) | Multiplets (colour, T, Y) | Centre sign (−1)^{2T} | Statistics |
|---|---:|---|---|---|
| Charged leptons | −3 | e_L in (1, ½, −½); e_R (1, 0, −1) | −1; +1 | fermion |
| Charged antileptons | +3 | ē in (1, ½, +½); e^c (1, 0, +1) | −1; +1 | fermion |
| Neutrinos, antineutrinos | 0 | ν in (1, ½, −½); ν̄ in (1, ½, +½) | −1 | fermion |
| Up | +2 | u_L in (3, ½, 1/6); u_R (3, 0, 2/3) | −1; +1 | fermion |
| Anti-up | −2 | ū in (3̄, ½, −1/6); u^c (3̄, 0, −2/3) | −1; +1 | fermion |
| Down | −1 | d_L in (3, ½, 1/6); d_R (3, 0, −1/3) | −1; +1 | fermion |
| Anti-down | +1 | d̄ in (3̄, ½, −1/6); d^c (3̄, 0, 1/3) | −1; +1 | fermion |
| Photon | 0 | W³ in (1, 1, 0) and B (1, 0, 0), mixed | +1 | boson |
| Gluon | 0 | (8, 0, 0) | +1 | boson |
| W⁺ | +3 | (1, 1, 0), T3 = +1 | +1 | boson |
| W⁻ | −3 | (1, 1, 0), T3 = −1 | +1 | boson |
| Z | 0 | W³ in (1, 1, 0) and B (1, 0, 0), mixed | +1 | boson |
| Higgs | 0, +3, −3 | H⁰ in H (1, ½, +½) and H⁰* in H̃ (1, ½, −½); H⁺ in H; H⁻ in H̃ | −1 | boson |

The minimal Standard Model has no right-handed neutrino. A class matched
by nothing is "no SM group". Generations are not separated by any reading
here.

### Decision rule

Every stage runs on every content. The stages form a conjunctive filter: a
target survives when one of its multiplets passes A, B, C1 and C2 and the
target is not removed at E. The survivors therefore do not depend on the
order of the stages. Only the stage to which a removal is attributed does,
and removals are attributed in the order A, B, C1, C2, E. D flags and
removes nothing. Each stage records the surviving targets with their
weights. The JSON gives, per stage and target, the contents it removed and
the summed counts of the classes with those contents, by family. Those sums
count class readings on overlapping apertures.

**A · Charge.** Q is the sum of the members' archived settled charges in
thirds. Q = +3: charged antileptons, W⁺, Higgs (H⁺). +2: up. +1:
anti-down. 0: neutrinos, photon, gluon, Z, Higgs (H⁰, H⁰*). −1: down. −2:
anti-up. −3: charged leptons, W⁻, Higgs (H⁻). Any other value: no SM group.

**B · Colour channel.** The weight of the target's colour irrep R in
3̄^{⊗k} under the declared preparation, in which each colour single is
maximally entangled with its own reference and independent of every other
home: w_B = m_R(k)·dim R / 3^k. The weights need only two premises: each
colour single has the reduced state I/3, and the members are independent.
Both hold whether or not the charge read resolves the colour (the
`colour_symmetry` audit, m1 there), so the weights stand under either
reading. For k ≤ 3 the values are those of `colour_symmetry` (Λ² 1/3, Λ³
1/27, mixed 16/27, symmetric 2/3 and 10/27), and the code checks that it
reproduces them. Larger k uses the same formula, with multiplicities from
standard Young tableaux. A target with w_B = 0 leaves.

**C · Weak sign and hypercharge**, both from the declared port generator.

- **C1.** The sign of the centre element z = diag(1,1,1,−1,−1) of the
  declared code: −1 on weak members, +1 on colour members, +1 on a vacancy
  and on a double. A class reads (−1)^{n_w}, with n_w the number of weak
  labels, a double counting two. On the declared 5̄ = (3̄,1)_{1/3} ⊕
  (1,2)_{−1/2}, z is the SU(2)_L centre. This is declared code, not a
  measured rotation: the `current_response` reading of −1 was taken on the
  closed word whose matrix is z and restates the declared lift difference.
  A target leaves when none of its multiplets with this charge and colour
  has the class's centre sign. C1 is implied by C2: with
  T3 = n_w/2 − l − d, the C2 condition that T − T3 is an integer is
  equivalent to (−1)^{2T} = (−1)^{n_w}. C1 never removes a target that C2
  would keep. It is kept to attribute removals. This stage does not read
  fermion against boson. No port frame is identified with a spatial
  rotation of the observers (`CHARTS.md`).
- **C2.** Hypercharge Y = k/3 − n_w/2, the port-service mean of the label
  content. A target leaves when none of its remaining multiplets has this
  Y, with |T3| ≤ T and T − T3 an integer. The stage records T3 = Q − Y, the
  matched multiplet and the weight of its isospin T in the class's weak
  state, in two accounts that answer different readers. In the connected
  account each strict pair inside the aperture is the weak singlet. This is
  the law's declared reading of a strict pair together with its link: "A
  connected measurement on the pair and its link reads the weak singlet"
  (parent SPEC, step 2). Where the archive can tell the singlet, the
  triplet m = 0 and the mixture apart (own-Z, held-X/Y cells on the
  formation-partner route), it reads the singlet, and that reading is
  declared: it follows the producer's singlet table, κ = 1.0008 ± 0.0024
  over 434,888 raw reads and 1.0042 ± 0.0042 over 399,013 corrected reads
  (χ² at κ = 1: p = 0.95 and 0.23; `weak_currents`, after its audit, M2
  there). The other route reads the producer's zeros, and only the
  corrected idle reader ties the three states. None of these values is an
  outcome of the process. In the sharp account every weak label is
  the one its charge reads, the weight that a matter-only reader assigns:
  w_T = d(m,T)/C(m, m_up), with m free labels, m_up of them uppers and
  d(m,T) the multiplicity of T among m doublets. A double is the singlet in
  both accounts. The stage also records the Standard Model Z6 phase
  t/3 + n_w/2 + Y of the class, with colour triality t = 2k mod 3, and of
  each matched multiplet. Both are integers by identity: the class phase
  equals ((2k mod 3) + k)/3 for every k, and per multiplet the integrality
  restates the Standard Model Z6 quotient. The kernel z⁶ = 1 of `CELL.md`
  acts on every content as that quotient does. Neither is a reading, and
  neither removes a target.
- **2I content.** The character content of the class under the binary
  icosahedral group of the cell, computed from the declared code under both
  open frame premises of `current_response`: (i) the slow frame is space,
  colour 3, weak 2′; (ii) the fast frame is space, colour 3′, weak 2. A
  vacancy and a double are the trivial irrep. The lowest continuum j of
  each irrep follows the subduction table of `current_response`. This is
  level 1 declared code, not a spatial spin and not a measured rotation.
  It removes no target.

**D · Exchange of identical copies.** The law declares that "identical
labels have no distinguishable exchange" (v4 `SPEC.md`): two copies of a
class exchange symmetrically, with sign +1. D flags every surviving fermion
target and removes none. The reason is one of level. C1 and C2 compare
internal quantum numbers of the declared code with those of Standard Model
multiplets, level 1 against level 1. Spin and statistics belong to the
observers' effective field description (2a), and a substrate exchange
sign does not fix them. The `current_response` exchange reader compares the
registered rule (hard-core bosons with a contact term −2g) with a rival
that equals spinless-fermion hopping and hard-core bosons without the
contact term, so it separates a contact energy, not statistics. The results
report what a removing D would leave.

**E · Field tests** for boson targets that survive C2. On the field lead,
`photon_field`: its run precondition here is the gapless criterion under
both declared readers. A gapped Standard Model boson that survives C2 on
the field lead leaves at E. No field test was run on a matter aperture, and
neither `bosons.json` nor `weak_currents` removes a target.

**Weights.** For each surviving target w = w_B × w_T, given as
sharp | connected where the accounts differ. Two targets share a channel
when they keep multiplets with the same colour, T and Y.

**Next separating reading.** For a surviving fermion target, both halves
of spin and statistics, each a 2a comparison by named observers. The
exchange half compares two identical copies of the class. The rotation half
compares a copy before and after a full turn of the observers' own frame.
Where a fermion and a boson target share a channel, these separate them;
otherwise they separate the fermion from a boson with the same quantum
numbers. Where a colour weight lies below one, the colour channel of
`colour_symmetry` against an untreated copy (level 1; several observers)
reads the weight of the matched colour irrep. It separates the gluon from
the photon and Z where all three remain, and no target elsewhere. No
isospin channel reading is listed: on a strict pair it returns the declared
singlet and on sharp labels the declared product, so it reads a weight and
separates no target. Where photon, Z or gluon remain on a matter aperture:
field listeners around the aperture (2a; one observer per listener) and
the dispersion of the face field there (level 1; no observer, since no
home reads face values). On the field lead: the polarization count in 3+1D
and single-quantum counting at listeners (2a; several observers, the
listeners compared).

### Levels, scopes and provenance

| Reading | Record or level | Scope | Provenance |
|---|---|---|---|
| Settled charge of a home | Single-home record; an input to a level-1 inference | One home | Archived history |
| Settled load of a home | Single-home record; an input to a level-1 inference | One home | Archived history |
| Strict repair outcome | Shared record of two homes; the producer writes one joint outcome at both ends | Two homes | Archived history |
| Bridge | Shared record of two homes | Two homes | Archived history |
| Booked exchange | Shared record of issuer and receiver | Two homes | Archived history |
| Prepared load in observer 0's journal | Shared record of each origin and observer 0 | Observer 0 and each origin | Archived history; holds prepared loads, no settled charge and no repair outcome |
| Label class of a stock from charge and load | 1, through the declared charge table | None, an inference | Declared code applied to archived records |
| Charge of a class (sum) | 1, a tally of single-home records | Several homes could compare; none did | Our tally |
| Colour channel weight | 1 | None holds it; the readers of `colour_symmetry` compare members against an untreated copy (several observers, supplied comparison) | Declared code and preparation; prepared follow-up |
| Sign of the centre element z | 1 | None | Identity of the declared embedding; the `current_response` reading restates it |
| Hypercharge, isospin weight, Z6 phase | 1 | None | Declared code; the Z6 integrality is an identity |
| 2I content | 1, declared code, not spatial spin | None | Declared code; subduction premises from `current_response` |
| Exchange sign of identical labels | 1 | None | Declared code (v4 `SPEC.md`); not read here |
| Spin and statistics | 2a | Several observers comparing identical copies | Not read here |
| Weak current readings | 1 | Several observers (A, H and their link) | `weak_currents`; declared readings |
| Face-field listener readings | 2a, each also testing 1; no 3+1D comparison is established | One observer per listener | `photon_field`, prepared copies |
| Face-field dispersion | 1 | No observer: it reads face values that no home reads | `photon_field`, prepared copies |
| Class counts | Our tally | None made it | Our tally of archived records |

No count uses a scheduler step, rank or journal version as elapsed time.
The family experiments count matched counts.

### Tallies and observers

Every count in the census is our tally over many homes' records. For each
class the JSON names who could make the tally and records that no
observer made it. A home holds its own charge and load. Two homes hold a
strict repair, a bridge or a booked exchange. Observer 0's journal holds
the prepared load of 284,099,809 origins and could tally prepared loads,
but it holds no settled charge.

### Efficiency

Classes are formed first. Stages run once per distinct label content with
exact fractions. No sampling and no slice search are used. Booked pairs and
sharp triples come from catalogue tables; no booking is streamed. The JSON
reports classes, distinct contents and counts for every family, with the
unit of each count.

### Independent check

`check_sm_sort.py` imports nothing from the experiment or from RER. It
recomputes (1) the core-wide joint of settled load and charge by streaming
`rows.u8`, `electric.i8` and `core-mask.u8` in bounded chunks (`--full`);
(2) the regional classes, subset readings and distinct member sets, with
its own path walker on the raw window bytes; (3) the group classes by
decoding the records with `struct`, and the records topology by topology
against the histograms of `collective.json` (count, open, charge, charge of
open groups, vacant neighbours, writes, any booked member, footprints); (4)
the neighbourhood contents by brute-force enumeration; (5) colour
multiplicities by repeated Pieri tensoring, isospin weights by
Clebsch–Gordan recursion and explicit total-spin projectors, the z sign and
hypercharge from explicit 5 × 5 generators, and the 2I content from the 120
explicit unit quaternions; (6) the booked-pair classes by solving the route
table and the charge-pair table together by elimination, with the labels
enumerated from load and charge, and every booking of the two windows,
decoded from the raw bytes, against the classes of its cell; (7) the
sharp-triple counts and ranges from `eligible.json` and the elimination;
(8) the method hash and the input hashes of the files it reads. It applies
all stage conditions at once, recomputes the stage of each removal in the
stated order, and compares every count, weight, flag and survivor list
with `sm_sort.json`.

Its Standard Model table is written independently but repeats the
census's definitional choices: which components enter (the charged Higgs
components included), that D removes nothing, and that E removes a gapped
boson on the field lead. It cannot detect a disputed choice of that kind.
Such choices are reviewed by audit.

### Predictions from the declared code, written before computing

- Colour single: anti-down as d^c, weight 1, flagged at D.
- Upper: the neutrino and the Higgs (conjugate doublet) share one channel,
  weight 1; the photon and Z leave at C1, the gluon at B.
- Lower: charged lepton as e_L, weight 1, flagged at D; W⁻ leaves at C1.
- Double: charged lepton as e_R, weight 1; W⁻ leaves at C2.
- Repair: charged lepton as e_R, isospin-zero weight 1 connected and 1/2
  sharp; W⁻ leaves at C2.
- Linked pairs and every group of 3–8: no SM group at A.
- B,C at +1,+1: up as u_R, weight 1/3. A,B at −3,+1: anti-up in the
  doublet, weight 1. A,B,C at −3,+1,+1: down as d_L, weight 1/3. A,B,C at
  0,+1,+1: up as u_L, weight 1/3. B,C,D at +1,+1,+1: charged antilepton as
  e^c, weight 1/27; W⁺ leaves at C2.
- One repair with three colour neighbours (Q = 0): photon and Z (colour
  singlet 1/27), gluon (octet 16/27 times the isospin-zero weight).
- Field lead: photon and Z after C; the gapless face field separates it
  from a gapped field on this reader.

These predictions stand as first written. With the charged Higgs
components admitted after the audit, the lower also keeps H⁻ and three
colours with an upper keep H⁺.

## Results

118 classes in nine families reduce to 76 distinct label contents. Every
stage ran once per content. 34 contents keep at least one target, 20 have
no Standard Model group at stage A, and 22 more lose every target at B, C1
or C2. Six classes, five cells of booked pairs and one class of sharp
triples, are unresolved between possible contents and carry no survivors.
Two runs gave byte-identical JSON. The independent check passes.

| Family | Classes | Contents | Count and unit |
|---|---:|---:|---|
| 1 Stocks | 5 | 4 | 262,800,759 homes, plus 29,207,626 vacancies as the reference |
| 2 Strict repairs | 1 | 1 | 12,501,370 repairs |
| 3 Linked pairs | 1 | 1 | 912,518 linked pairs |
| 4 Groups of 3–8 | 6 | 6 | 139,530 groups |
| 5 Regional groups, two windows | 44 | 30 | 75,192 subset readings of 30,809 distinct paths (13,574 of three members, 17,235 of four); 68,733 distinct member sets |
| 6 Neighbourhoods (a), (b), (c) | 5, 5, 26 | 4, 4, 14 | 1,158,323, 105,760 and 139,530 regions |
| 7 Field lead | 1 | 1 | one class; 6,248,172 source repairs |
| 8 Booked pairs | 20 | 13 | 52,699,118 pairs with issuer and receiver in the core; 6,204,852 of them in five unresolved cells |
| 9 Sharp triples | 4 | 5 | 1,605,211 triples with all three homes in the core; 511,320–511,379 of them unresolved between two contents |

The families are apertures on the same records and are not added.

### Sorting key

w is w_B × w_T, given as sharp | connected where the accounts differ.
Regional counts are subset readings. "D flag": a Standard Model fermion
needs antisymmetric exchange of identical copies; the declared exchange is
symmetric. "Halves" stands for the exchange half and the rotation half of
spin and statistics, each a 2a comparison of identical copies by named
observers (several observers).

| SM group | Compatible classes (count; multiplet; w) | Stage readings | Remaining ties | Next separating reading (level; scope) |
|---|---|---|---|---|
| Charged leptons | Lower stock (54,219,534; e_L; 1). Double stock (29,216,955; e_R; 1). Strict repair (12,501,370; e_R; ½ \| 1). Regional upper + lower, A,B and B,C (2,725 and 1,086; e_R; ½). Group neighbourhoods with 6 or 9 colour neighbours and no neighbour upper (581 and 11 regions; e_R; 5/2916 \| 5/729 and 14/32805 \| 14/6561). Booked: formed half to its partner (1,962,373; e_R; ½ \| 1), upper and lower held to held (2,976,490; e_R; ½), lower to a vacancy (1,195,364; e_L; 1). Sharp triples with B a vacancy (164,592; e_R; ½ \| 1). Unresolved: formed half to a third at −3 (210,222; e_R or no group) and at +3 (209,806; e_R, or e_L tied with H⁻) | A −3. B singlet. C1 −1 on contents with an odd number of weak labels (e_L), +1 on the others (e_R). C2 Y = −½ or −1. W⁻ leaves at C1 on the odd contents and at C2 on the others. H⁻ leaves at C1 on the even contents and at C2 on the odd ones other than the two tied contents | e_L with H⁻ on the lower stock and on the booked lower and vacancy. D flag. Generations not read | Halves (2a): they separate e_L from H⁻ on the two tied contents, and e_R from a boson with its quantum numbers elsewhere. On the group neighbourhoods the colour channel reads the singlet weight and separates no target (1; several observers) |
| Charged antileptons | B,C,D three colour singles (3,788; e^c; 1/27). A,B,C,D three colours + upper (2,005; ē; 1/27) | A +3. B singlet 1/27. W⁺ leaves at C2 on three colours (Y = 1 against 0) and at C1 on three colours + upper. H⁺ leaves at C1 on three colours | ē with H⁺ on three colours + upper. D flag | Halves (2a): they separate ē from H⁺, and e^c from a boson with its quantum numbers. The colour channel reads 1/27 and separates no target (1; several observers) |
| Neutrinos | Upper stock (54,221,840; ν; 1). A,B,C,D three colours + lower (1,783; ν̄; 1/27). Unresolved: booked 0 cells of a formed half to a third (420,776) and of a held single to a non-single (2,390,006), where an upper with a vacancy would keep ν and H⁰* | A 0. The gluon leaves at B on the upper stock and at C1 on three colours + lower. Photon and Z leave at C1 (−1 against +1) | ν with H⁰* and ν̄ with H⁰: the same (1, ½, ∓½). D flag | Halves (2a): they separate ν and ν̄ from the Higgs. On three colours + lower the colour channel reads 1/27 and separates no target (1; several observers) |
| Up | B,C two colours (4,997; u_R; 1/3). A,B,C and B,C,D two colours + upper (2,601 and 3,763; u_L; 1/3). Booked colour to colour, held to held (13,381,195; u_R; 1/3) | A +2. B: 3 = Λ²3̄ at 1/3. C1 +1 (u_R) or −1 (u_L). C2 Y = 2/3 or 1/6 | D flag | Halves (2a). The colour channel reads 1/3 and separates no target (1; several observers) |
| Anti-up | A,B and B,C colour + lower (3,955 and 3,204; ū; 1). A,B,C and B,C,D colour + upper + lower (3,273 and 2,498; u^c; ½). Group neighbourhoods with 7 or 10 colour neighbours and no neighbour upper (529 and 4 regions; u^c; 7/972 \| 7/243 and 14/6561 \| 70/6561). Booked colour and lower: held to held at −4 and +4, formed half to a third at +4 (4,460,763, 4,462,051 and 382,189; ū; 1). Booked colour single to a double (3,588,683; u^c; 1). Sharp triples with B a colour single (764,407–764,466; u^c; ½ \| 1) | A −2. B 3̄ (1; 7/243 and 70/6561 on the group neighbourhoods). C1 −1 (ū) or +1 (u^c). C2 Y = −1/6 or −2/3 | D flag | Halves (2a). On the group neighbourhoods the colour channel reads the 3̄ weight and separates no target (1; several observers) |
| Down | A,B,C and B,C,D two colours + lower (2,396 and 3,702; d_L; 1/3). A,B,C,D two colours + upper + lower (3,808; d_R; 1/6). Group neighbourhood, 3 repairs, Q = −1 (233 regions; d_R; 7/1458 \| 14/729) | A −1. B: 3 at 1/3 (two colours) and 14/729 (eight colours). C1, C2 as for up | D flag | Halves (2a). The colour channel reads the 3 weight and separates no target (1; several observers) |
| Anti-down | Colour single stock (125,142,430; d^c; 1). A,B and B,C colour + upper (4,251 and 3,263; d̄; 1). Booked colour and upper: held to held at −1 and +1, formed half to a third at +1 (4,462,273, 4,458,613 and 382,277; d̄; 1). Booked colour single to a vacancy (3,585,008; d^c; 1) | A +1. B 3̄. C1 +1 (d^c) or −1 (d̄). C2 Y = 1/3 or −1/6 | D flag | Halves (2a) |
| Photon | Field lead (one class; 6,248,172 source repairs). Neighbourhoods of one repair with three colour neighbours (249,610 regions; W³ 1/54 \| 0, B 1/54 \| 1/27) and of two repairs with six (5,018; W³ 5/1458 \| 0, B 5/2187 \| 5/729) | Field lead: the gluon leaves at B and the neutrinos and Higgs at C1 by declaration (the face field carries no label); the Z leaves at E, the face field being gapless under both declared readers (`photon_field`). Neighbourhoods: no field test was run. Elsewhere the photon leaves at C1 on four contents with an odd number of weak labels (the upper stock among them) and at C2 on two | Field lead: none of the thirteen; a classical wave and a one-polarization field are not separated. Neighbourhoods: Z and gluon | Field lead: polarization count in 3+1D and single-quantum counting at listeners (2a; several observers, the listeners compared). Neighbourhoods: the colour channel separates the gluon from photon and Z (1; several observers); field listeners around the aperture (2a; one observer per listener) and the dispersion there (1; no observer) |
| Gluon | The two neighbourhood classes above (249,610; octet 8/27 \| 16/27. 5,018; 128/2187 \| 128/729) | B: octet 16/27 (three colours), 128/729 (six) | Photon, Z | As for the photon on the neighbourhoods |
| W⁺ | None | Leaves at C2 on B,C,D three colours (Y = 1) and at C1 on three colours + upper | — | An archived aperture of five named homes with three colour singles and two uppers (Q = +3, Y = 0, T = 1; colour singlet 1/27); no catalogued aperture holds one (1; several observers, the five homes) |
| W⁻ | None | Leaves at C1 on the ten Q = −3 contents with an odd number of weak labels (the lower stock and the booked lower and vacancy among them) and at C2 on the eleven others (the double, the repair and the sharp triple with B a vacancy among them; Y ≠ 0) | — | The same with three colour singles and two lowers (1; several observers, the five homes) |
| Z | The two neighbourhood classes, tied with the photon and gluon | Field lead: leaves at E. Elsewhere it leaves at C1 on four contents with an odd number of weak labels (the upper stock among them) and at C2 on two | Photon, gluon | Field listeners around the aperture (2a; one observer per listener) and the dispersion there (1; no observer) separate a gapped from a gapless field |
| Higgs | Upper stock (54,221,840; H⁰*; 1). Lower stock (54,219,534; H⁻; 1). A,B,C,D three colours + lower (1,783; H⁰; 1/27) and three colours + upper (2,005; H⁺; 1/27). Booked lower to a vacancy (1,195,364; H⁻; 1). Unresolved: the booked 0 cells named for the neutrinos and the formed half to a third at +3 | A 0, +3 or −3. Leaves at C1 on 17 contents with an even number of weak labels (the field lead, the double and the repair among them) and at C2 on 9 others | With ν, e_L, ν̄ and ē, on every content that keeps it | Halves (2a): they separate the Higgs from the fermion it ties with |

Regional groups per target, as subset readings and distinct member sets:
charged leptons 3,811 and 2,881; charged antileptons 5,793 and 5,536;
neutrinos 1,783 and 1,783; up 11,361 and 10,708; anti-up 12,930 and
11,301; down 9,906 and 9,637; anti-down 7,514 and 5,913; Higgs 3,788 and
3,788.

### Readings of the declared code

All of these are level 1, declared code or declared preparation.

- **Identities.** On the declared 5̄, z is the SU(2)_L centre, so the
  agreement of the z sign with the centre sign (−1)^{2T} of every matched
  multiplet holds by construction, and C1 is implied by C2. The Z6 phase
  is an integer on every content and every matched multiplet by identity.
  None of these is a reading on contents. At C1 the sign removes the
  photon and the Z on four contents with an odd number of weak labels (the
  upper stock among them; −1 against +1), the gluon on three colours with a
  lower, the W⁻ on the ten odd contents of charge −3, the W⁺ on three
  colours with an upper, and the neutrinos and the Higgs on the contents
  with an even number of weak labels that reach C1. Up-type pairs read +1,
  as the weak singlet (3,1)_{2/3} requires.
- **Exchange.** Every fermion target that survives carries the D flag.
  If D removed every fermion target, 9 of the 34 contents with survivors
  would keep a target, all bosons: the field lead (photon); the upper
  stock, the lower stock, three colours with a lower, three colours with an
  upper, the booked lower and vacancy, and an upper with a vacancy, which
  occurs only inside unresolved booked cells (Higgs); the neighbourhoods
  of one repair with three colour neighbours and of two repairs with six
  (photon, gluon and Z). Every fermion row would be empty. On the 65
  contents before the audit the figure is 5 of 28. D flags instead, for
  the level reason given in the method.
- **Colour channels.** Under the declared preparation a cluster sits in
  the target's colour irrep only with weight below one when it has two or
  more colour singles: 1/3 for the up-type 3, 1/27 for a singlet of three,
  16/27 for the octet of three. The archive records no colour.
- **2I content.** Under premise (i) the colour single carries 3 (lowest
  j = 1) and each weak label 2′ (lowest j = 7/2); under premise (ii) the
  colour single carries 3′ (lowest j = 3) and each weak label 2 (j = ½). A
  double, a strict pair in the connected account and a vacancy carry the
  trivial irrep. No premise gives the colour single a j = ½ component. If a
  later premise identified the cell's group with the observers' rotations,
  this content would bear on the spin of the anti-down candidate; at
  present it is declared code and no spatial spin.
- **W±.** No catalogued aperture matches W⁺ or W⁻. The smallest label
  content with their quantum numbers has five members (three colour
  singles and two weak labels of one kind). The booked pairs and the sharp
  triples have at most three members. `weak_currents` finds no two-single
  state with the (T, T3, Q) of W⁺, W³ or W⁻.
- **Face field** (`photon_field`, after its audit). On the 2+1 chart the
  face field is gapless under both declared readers (mean intercepts
  +0.002 and +0.011 rad per count). Its long-wave speed is 0.513–0.522
  faces per count by eigenvalues and effective medium. Its isotropy is
  reader-dependent and not established (spreads of 11.8 % and 4.0 %
  against a 5 % criterion). It carries one transverse channel per
  wavevector at level 1 (b = 1.22, near the edge of its window). The
  polarization count of the effective 3+1D field is untested. The listener
  readings are 2a with one observer per listener, and the dispersion is
  level 1 with no observer.
- **Booked cells.** In the two windows every option of each unresolved
  cell occurs (check, 17,939 bookings), so the cells are mixtures and not
  a gap in the tables.

### Tallies and observers

Every count above is our tally; `tally_made_by_an_observer` is false for
every class in the JSON. Each home holds its own settled charge and load,
two homes share each repair, each bridge and each booked exchange, and
observer 0's journal holds prepared loads only. A particle interpretation
of any class needs a demonstrated link to observer readings at level 2a
(RER `docs/INTERPRETATION_AND_TERMS.md#what-an-experiment-tests`; Collider
manual `docs/LSS/manual.js`). No class has that link here.

## Caveats

- The colour weights rest on the declared preparation: each colour single
  with the reduced state I/3 and the members independent. For four or more
  colour singles the weights extend the method of `colour_symmetry`
  (standard Young tableaux), checked by Pieri tensoring.
- The isospin weights come in two accounts for two readers. The connected
  account is the law's declared reading of pair and link, which the archive
  returns where its cells can tell the accounts apart; the sharp account is
  the weight of a matter-only reader. Neither is an outcome of the process.
- The neighbourhood contents (6a–6c) follow from the charge by a unique
  split, proved by enumeration on every record used. Neighbour uppers
  include repair-born uppers whose partners lie outside the aperture; they
  keep their archived sharp label.
- Regional counts are subset readings, and paths overlap. Distinct member
  sets are given per class and per target.
- Five booked cells and the sharp triples with B an upper or a lower are
  unresolved between possible contents. They carry possible survivors and
  no survivors.
- The field lead is one class. Its sources are the 6,248,172 repairs with
  a nonzero charge change on the strict contact; no count of leads is
  made.
- Generations are not separated by any reading here.
- After the audit corrections `current_response` contributes no measured
  reading, only the subduction premises.

## Changes after seeing results

- The class names of the neighbourhood apertures now carry the neighbour
  content, because two names coincided. Naming only.
- The independent check found that the per-target counts listed the field
  lead with a count of zero. The field lead now appears with its sources
  and no count.
- The stage summary gained the number of contents with no Standard Model
  group at A and with no survivor after C2.

No stage, key or weight changed after the results were seen.

## Changes after the audit

The audit of the census (14 December) confirmed every count, weight and
survivor list and found seven major and nine minor points. The method,
the code, the check and this note changed as follows. The JSON keys
`classes[].{family,name,count,content_id,survivors}`,
`contents[].{C2.matched,next,shared_channels,survivors}`,
`per_target[].field_sources` and `targets[].statistics` are unchanged.
Keys were added, and these changed: `C2.z6_class_integer` is dropped (M3);
D's `tested_by_a_reader` is replaced (M2); in `levels` the input rows carry
`record` and `use` in place of a level (m2), "exchange of identical
copies" became "exchange sign of identical labels" (M2), and "face field"
is split into listener readings and dispersion (M5).

- **M1, charged Higgs components.** The Higgs now enters by the same rule
  as every other target, through the components that Q = T3 + Y fixes: H⁺
  in H and H⁻ in H̃. New ties: e_L with H⁻ on the lower stock (c005) and on
  the booked lower and vacancy, and ē with H⁺ on three colours with an
  upper (c044). These rows take the same exchange and rotation readings as
  the neutrino and the Higgs. `targets` gained `component_charges_thirds`
  and each multiplet its `Q_thirds`.
- **M2, D and its level.** D still flags and removes nothing, now for a
  stated level reason: C1 and C2 compare internal quantum numbers, level 1
  against level 1, while spin and statistics belong to the observers'
  effective field description (2a), which a substrate exchange sign does
  not fix (v4 `SPEC.md` declares the exchange +1). The sensitivity is
  reported: with a removing D, 9 of 34 contents keep a target (5 of 28 on
  the contents before the audit). Both halves of spin and statistics are
  named as 2a comparisons of identical copies by named observers. The
  label "1, then 2a" for the neutrino and Higgs reading is dropped. D's
  JSON keys are now `declared_exchange_sign`, `declared`, `flagged`,
  `flag`, `level_reason` and `removes`.
- **M3, identities.** The agreement of the z sign with the centre sign and
  the integrality of the Z6 phase are stated as identities of the declared
  embedding, not as readings. C1 is stated as implied by C2 and kept only
  to attribute removals (`implied_by_C2` in the JSON). The `need` on the
  class Z6 phase, which could not fail, is dropped, and so is the key
  `C2.z6_class_integer`. The class phase and the per-multiplet
  `z6_phase_integer` are still recorded. The JSON gained `identities`.
- **M4, the two accounts.** The connected account is stated as the law's
  declared reading of pair and link, which the archive returns on the
  formation-partner cells (`weak_currents`, after its audit, M2 there:
  κ = 1.0008 ± 0.0024 over 434,888 raw reads, 1.0042 ± 0.0042 over 399,013
  corrected reads). The sharp account is the weight of a matter-only
  reader. "Pending audit" is dropped. The wording follows section (c) of
  the final `weak_currents` note.
- **M5, the face field.** The face-field line is restated from the final
  `photon_field` note and JSON: gapless under both declared readers,
  isotropy reader-dependent and not established, calibrated speed
  0.513–0.522 faces per count. The listener readings are labelled 2a with
  one observer per listener, the dispersion level 1 with no observer. The
  run precondition keeps only the gapless criterion under both declared
  readers. The removal of the Z at E stands.
- **M6, the decision rule.** The rule is stated as coded: every stage on
  every content, a conjunctive filter, survivors independent of the order,
  only the attribution of a removal depending on it. The sentence on
  per-stage excitation counts is replaced by the JSON's
  `removed_by_stage_classes`, which sums class counts per stage, target and
  family. The JSON gained `decision_rule`.
- **M7, the left-out apertures.** Two families are added. Family 8, booked
  pairs by route and transfer cell (`route_0`, `charge_pair_0`), gives the
  new content of a colour single booked to a double (3,588,683 pairs; u^c,
  w = 1) and three more new contents with survivors: a colour single with
  a vacancy (d^c), a lower with a vacancy (e_L and H⁻), and an upper with a
  vacancy (ν and H⁰*), the last only inside unresolved cells. Family 9,
  sharp triples H–A–B (`eligible.json`), gives the content k = 1, u = 1,
  l = 1, s = 1 (764,407–764,466 triples; u^c, ½ sharp and 1 connected) and
  a strict pair with a vacancy (B a vacancy; e_R). Five new contents keep
  no target. Six classes are unresolved between possible contents
  (`contents_possible`, `possible_survivors`). The 104 footprint classes are named
  with the reason they cannot be keyed, and the remaining exclusion rule is
  stated, together with the reason the regional subsets leave out H. The
  headline is now 34 of 76 contents (28 of 65 before).
- **m1.** Regional counts are labelled as subset readings, with distinct
  member sets per class, per family and per target
  (`distinct_member_sets_by_family`).
- **m2.** The header and the levels table now say that the inputs are
  single-home records and shared records of two homes, and that the sort is
  a level-1 inference with no conclusion at 2a or 2b. A strict repair
  outcome and a bridge are no longer labelled 2b.
- **m3.** Identity wording is replaced by "is identified with" and
  "carries the quantum numbers of".
- **m4.** The neutrino row now says that the gluon leaves at B on the
  upper stock and at C1 on three colours with a lower. The down row gives
  the colour weight 14/729 of the eight-colour neighbourhood. The W rows
  carry a level and a scope.
- **m5.** The sources table says which files are loaded and which are only
  hashed: `group_release`, `bosons.json` and `weak_currents.json` are
  hashed, not loaded.
- **m6.** The check now compares the group records with the topology
  histograms, recounts the booked pairs and sharp triples, decodes every
  booking of the two windows, recomputes the stage attributions, the
  unresolved classes, the sensitivity and the method hash. This note says
  that the check repeats the census's definitional choices and cannot
  detect choices of the M1 or M2 kind.
- **m7.** The JSON records the SHA-256 of this note's Method section
  (`method_sha256`).
- **m8.** The isospin channel is no longer listed as a separating reading:
  it reads a weight and separates no target. The colour channel is listed
  with the weight it reads and the targets it separates, which are none
  unless the gluon remains beside the photon and Z. The field test on a
  matter aperture is split into listeners (2a; one observer per listener)
  and dispersion (1; no observer).
- **m9.** The census ran on the final family JSONs; their hashes are in
  `inputs_sha256`.

## Changes after the site re-audit (14 December 2026)

A re-audit of the site pages that cite this note found one text point.
Only this note changed. No number, JSON key, script or check changed.

- **Timing of the Method.** A paragraph before the Method now says that
  the folder was untracked when the Method was written, so its time
  cannot be verified, and that `method_sha256` fixes the Method text from
  the first run that recorded it. The paragraph stands outside the Method,
  whose bytes are unchanged, so `method_sha256` still matches.
- **Research checkout.** `sm_sort.py` reads the research checkout from
  the environment variable `RER`, or from a `reverse-engineering-reality`
  checkout beside the Collider root, instead of a fixed local path. The
  rerun JSON differs from the previous one only in the recorded SHA-256 of
  `sm_sort.py`; every reading is unchanged.

## Files and commands

| File | SHA-256 |
|---|---|
| `sm_sort.py` | `a32c9f2ea2d766a97cb581d7db4979946d49942ebec047b044bcbe4d0885ad43` |
| `check_sm_sort.py` | `3845b5459bb65f3e3730326edf3583a8f84488af45c1854261be701a66e2413b` |
| `sm_sort.json` | `5755427b4975e7d6ce0499e0da4cb49e0d4d483dd2fc9ba8fd10dc9b850f2526` |

The JSON records the SHA-256 of the Method section of this note
(`method_sha256` `b259dcec672c933393634c62ecc325fd0c9cecdeebe72af79f62c8750841f24a`)
and of the five family JSONs it cites, as read on 14 December after their
audits:

| Family JSON | SHA-256 |
|---|---|
| `colour_symmetry.json` | `a7a6973f318dc28d273ffc794749f191770e08febc3d43db19d61b941b15b996` |
| `current_response.json` | `ed2f9816f0359fca88d30521486e9c17c71bc12557f12c0336a4f570d6bfc935` |
| `group_release.json` | `dc9ad7611da024c13f2e3439109bc69c95f479cb8c4ae6d26e0daeab122633c0` |
| `photon_field.json` | `c972e10b9446a4e763864d7ec3bb20887c6999afaa35b068dce545f4cd69a4d3` |
| `weak_currents.json` | `9d4f32804f546be80a052aa95ab51970505b643bc09f6432ed55b39ce1f1a851` |

The JSON records the SHA-256 of every input: the run manifest and
summaries, the catalogue files (the 18 group record files through the
hashes of the index), the five family JSONs, the RER law files, the
catalogue reader and the method text. The two windows are checked buffer
by buffer against `markers.json` and `regions.json`.

```
export RER=/path/to/reverse-engineering-reality   # a checkout of the research repository, read only
SOURCE="/Volumes/My Passport/OPH Universes/Reciprocal Seam v4/20261213-v4-r13952-01/observations/level202-r13952"
OPENBLAS_NUM_THREADS=1 ~/.pyenv/versions/3.13.7/bin/python -B sm_sort.py "$SOURCE" sm_sort.json
OPENBLAS_NUM_THREADS=1 ~/.pyenv/versions/3.13.7/bin/python -B check_sm_sort.py          # about 1 s
OPENBLAS_NUM_THREADS=1 ~/.pyenv/versions/3.13.7/bin/python -B check_sm_sort.py --full   # streams about 17 GB
```

The census takes about 7 s and reads 5.4 MB per window from the drive.
The check without `--full` reads the stock table from `information.json`.
With `--full` it streams `rows.u8`, `electric.i8` and `core-mask.u8` in
chunks of two million rows and recounts the settled and initial tables
(322 s, peak memory 424 MB).

On 14 December, after the final family JSONs were in place, two runs of the
census gave the same bytes, and both checks passed with no failure. The
core-wide streamed settled table is vacancy 29,207,626; colour
single 125,142,430; upper 54,221,840; lower 54,219,534; double 29,216,955.
No other cell of settled load and charge occurs.
