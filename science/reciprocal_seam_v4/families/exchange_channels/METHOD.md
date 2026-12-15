# Exchange channels at a junction · method

Fixed on 15 December 2026 at 02:36 UTC, before the engine was written and before any
number of this study was computed. The only values read beforehand are the constants of
the published fork experiment (holders, priorities, the five electric settings and the
reading on the outer link) and its protocol text.

## Questions

1. **Level 1.** Does the registered release keep, for every set of labels with equal
   charge, the weight of each exchange channel, and is the alternating channel of such
   a set a free-fermion sector on every tree?
2. **Level 2a.** Which exchange sign do holders C and D record at the published
   three-way junction, from charge reports alone, for two colour singles, and for two
   lowers when the neighbouring seats hold uppers or colours?
3. **Level 1.** Which filling of m reference seats can read −1 on every pair of seats?

No reading here is 2b. Nothing here reads spin, a rotation or a direction.

## Definitions

- Labels 0 vacancy, 1–3 colours, 4 upper, 5 lower, with charges (0, 1, 1, 1, 0, −3)
  thirds. Equal-charge classes: K = {1, 2, 3}, N = {0, 4}, L = {5}.
- P_xy exchanges the labels held at x and y. A pair state χ has mean swap sign ⟨χ|P|χ⟩:
  +1 symmetric, −1 alternating, 0 for a sharp product of two different labels.
- Registered count on a set M of disjoint contacts: U_M = exp(−i[Σ_all E²/108 +
  g Σ_{e∈M}(I − S_e)]), g = π/4. Layer rule: contacts in priority order, each in the
  earliest layer after all earlier contacts that share an end; the order repeats.
- Protocol F (published fork protocol): centre C = 1951 with leaves A = 1950, B = 1948,
  D = 1949 (priorities 7, 21, 28) and the outer seat E = 1938 on A (priority 9), Level 4
  companion sphere. C counts A B D A B D B A; every count pays all electric terms and
  enables one exchange. After counts 1, 4 and 5 a phase z multiplies every word with a
  mover at C, A and C. R(z) is the probability that C and D both report a mover at
  count 8, with every launch in the denominator. z runs over the seven seventh roots of
  unity and H = mean of R(z) z⁻³.
- Movers: the two stocks that the pulses and the final report address by their charge.
  Reference: the contents of A and B (and E).
- Five electric settings: outward readings at C on (CA, CB, CD) = (−1, −3, 1), (−1, −2, 0),
  (−1, −4, 2), (−1, −5, 3), (−2, −2, 1); reading on A–E outward at A = −1, 0, −2, −3, −1.
  The same initial readings are used for every preparation.

## Derived before computing

**D1 · class symmetry.** Let u ∈ U(3) act on the colour labels and v ∈ U(2) on
{vacancy, upper}, the same at every holder. The electric term depends on a word only
through the charge at each holder, and S_e commutes with any operator applied equally
at both ends. So W = ⊗(u ⊕ v ⊕ 1) commutes with every registered count, with every
whole exchange and with every pulse that addresses a charge.

**D2 · channels.** For n stocks of one class the isotypic projectors of that action
are the central Young projectors of the place permutations of their labels. Their
weights are constants of the motion. A reading that is a function of the charges alone
is blind to the labels, so R_χ = Σ_λ w_λ(χ) R_λ with fixed weights. No operation that
addresses charge alone can prepare, change or erase a channel.

**D3 · free-fermion sector.** In the alternating channel of n ≤ 3 colours write the
state as the ε tensor in a fixed holder order times ψ(pattern). A contact between a
colour and another stock moves the colour and multiplies ψ by −1 for every colour that
lies strictly between the two ends in that order. A contact between two colours has
S = −1, hence the phase exp(−2ig). These are the rules of identical spinless fermions
with generator g(n_a + n_b − c_a†c_b − c_b†c_a) per contact under the same electric
term. The identity holds on any tree, with other stocks present.

**D4 · junction reading.** In protocol F two routes carry the powers z³ and z⁰. Along
the first the movers end exchanged, along the second they do not. Each route has one
contact between two reference stocks and none between the two movers. For a symmetric
reference and a mover pair χ, and for identical movers and a reference pair χ on A, B:
H(χ)/H(reference preparation) = ⟨χ|P|χ⟩. With both pairs prepared the signs multiply.

**D5 · reference amplitude.** With Δq = q(mover) − q(reference stock), t the outward
reading at C when the leaf holds a reference stock (for D add Δq to its starting
reading), δ = ((t − Δq)² − t²)/108, w = √(g² + δ²/4), p = (g sin w/w)²:
H₊ = −p_A²(1 − p_A) p_B² p_D (cos w_D + iδ_D sin w_D/(2w_D))² exp(−i(δ_A + δ_B − 2δ_D)).
For lowers among vacancies (Δq = −3) this is the published formula.

**D6 · bound.** For m seats holding labels of a class with n labels, Σ_{x<y}⟨P_xy⟩ is
at least the content sum c(n, m) = Σ_i [λ_i(λ_i − 1)/2 − (i − 1)λ_i] of the balanced
Young diagram λ of m boxes in n rows. If every adjacent pair of a path of m seats reads
−1, the state is totally alternating and m ≤ n. So a reference that reads −1 on every
pair has at most 3 seats with colours and at most 2 with {vacancy, upper}.

## Parts, predictions and criteria

Exact amplitudes, no sampling. Tolerances are numerical.

**P0 · validation gate.** An engine written from the specification reproduces the
published receipts of the five panels: registered and odd banks to 2 × 10⁻¹⁰, the five
neutral banks (odd pair on AB, AE, BE, even, quarter) to 2 × 10⁻⁹, and H/H₊ = 1 to
10⁻⁷. If P0 fails nothing else is reported.

**P1 · theorem checks on the five-holder tree** (two electric settings, fork schedule
and registered layer order {CA}, {AE, CB}, {CD}; sectors with class counts (2, 2, 1)
and (3, 1, 1)):
- T1: ‖[W, U]‖ < 10⁻¹⁰ for every single-contact count and seeded random u, v.
- T2: the channel weights of random states stay constant to 10⁻¹² over 24 counts.
- T3: the registered amplitudes from the alternating two-colour and three-colour
  preparations equal ε × the fermion engine’s amplitudes to 10⁻¹⁰ at every count to 24.
- T3c (control): the fermion engine without the contact phase differs from the
  alternating sector by more than 10⁻³ in some pattern probability. If it does not,
  the note says the two cannot be told apart there.

**P2 · junction readings**, five settings each, criterion |ratio − prediction| < 10⁻⁷:

| Id | Movers at C, D | Reference | Predicted H/H(reference preparation) |
|---|---|---|---|
| J1 | two lowers | vacancies at A, B | +1 against D5 (published) |
| J2 | two lowers | uppers at A, B, E | +1, bank equal to J1’s to 10⁻¹² |
| J3 | two colours | vacancies | same colour: reference, and +1 against D5 with Δq = +1; symmetric +1; alternating −1; sharp product of two colours 0; cos θ sym + sin θ alt gives cos 2θ at θ = π/8, π/3; independent maximally mixed colours 1/3 |
| J4 | two lowers | colours at A, B | same colour: reference, and +1 against D5 with Δq = −4; symmetric +1; alternating −1; sharp product 0 |
| J5 | two lowers | A, B, E on the three published routes AB, AE, BE | three-colour determinant −1, −1, −1 (sum −3); alternating pair on A, B with a third colour at E: −1, 0, 0; one upper odd on A, B (published): −1, ½, ½ (sum 0); three sharp different colours 0, 0, 0 |
| J6 | alternating colours | odd {upper, vacancy} pair on A, B | +1 |

Controls that can fail:
- K1 planted fermion rule for the movers (hop sign in the order C, A, B, D), same
  colour: must read −1. Otherwise this reader cannot show a minus sign.
- K2 copying C’s first charge report into an unread bit: H = 0 to 10⁻¹².
- K3 changed law, colour 2 exchanging at half the rate: the weight of a prepared
  alternating pair drifts by more than 10⁻³ within eight counts and
  |H(alternating)/H(same colour 1) + 1| > 10⁻³. If not, the note says this reader
  cannot separate that law.

Four descriptions give different triples (same colour, alternating, sharp product):
labelled bosons (+1, −1, 0, the registered prediction), one species of fermion
(−1 for equal labels), fermions with a hidden colour (−1, +1, 0) and distinguishable
stocks (0, 0, 0).

**P3 · pair retention** on the archived 16-holder Level 4 path (2004, 2036, 2024, 1940,
1943, 1941, 1949, 1951, 1950, 1938, 4129, 4131, 4130, 4142, 4137, 4139; priorities 9, 24,
23, 27, 25, 33, 28, 7, 9, 11, 10, 19, 7, 8, 2) under the registered layer rule. Two colours
start at 1951 and 1950 among vacancies, with readings −1 left of the pair, 0 between and
+1 to the right. At one stop all holders report charge. P_adj(t) is the probability that
the two positive reports are neighbours, t = 1 … 96.
- R1: P(sharp product) = ½[P(symmetric) + P(alternating)] to 10⁻¹² for every count.
- R2: P(same colour) = P(symmetric) to 10⁻¹².
- R3: alternating equals the fermion engine to 10⁻¹⁰.
- R4: the mean of P_adj over counts 17 … 96 is larger for the symmetric pair than for
  the alternating pair by more than 0.05. Reported whichever way it falls.
- R5: the same comparison with the electric term off, reported.

**P4 · bounds.** Exact diagonalisation for n ∈ {2, 3}, m ∈ {2, …, 6}: the least eigenvalue
of Σ_{x<y} P_xy equals c(n, m) to 10⁻⁹, and the common −1 eigenspace of the adjacent
swaps has dimension C(n, m).

## Provenance

| Piece | Source |
|---|---|
| Wiring and priorities of the star and the path | archived Level 4 companion sphere |
| Count, electric term, exchange, rate, layer rule | registered specification |
| Charges and labels | declared code |
| Release, isolation, fixed exterior, the eight contacts, pulses, whole exchanges, every initial label state | supplied by the experiment |
| Every reading | calculated on prepared copies; no archived record holds one |

## What an outcome would mean

- Every junction ratio equal to the mean swap sign, K1 at −1 and K2 at 0: on this
  reader and domain the registered release exchanges stocks as bosons with an internal
  label. A colour single exchanging as one species of fermion, and as a fermion with a
  hidden colour, are then excluded on this reader. The plus sign for equal labels
  follows from the declared exchange, so no point is proposed.
- A ratio that departs from the mean swap sign: the executable holds a
  label-dependent term the specification does not state. Report it and stop.
- R4 failing: the symmetric channel does not hold the pair together more than the
  alternating one on this path and window.

Not tested: spin, rotations, any 3+1D reading, archived pairs (the archive records no
colour), the strict write, booked processes, composite or dressed movers.
