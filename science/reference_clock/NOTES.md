# A two-query invariant of the reference clock

Law: the reciprocal seam law, electric pin `161baf823dbdb809627b254cf5c2020964460dc2`.
Engine module `2942b3a5d670dceea255782c1ec41f2b06817da0b794d75f14c83c35918f5916`. Registered seed `2026120113`.

Folder `science/reference_clock/`. `clock_invariant.mjs` runs the experiment through the public runtime of the
[unified instrument](../unified_instrument/REPORT.md) and writes `results.json` (schema
`ldc.reference-clock.two-query-invariant.v1`). `reconstruct.py` rebuilds every number without the runtime and
writes `reconstruction.json`.

## 1. What the reading owner records

Observer 1 is one end of strict birth 0 of the complete Level 2 sphere: a settled seam between two native
observers that holds a pair code of two words. The observer reads the pair with two queries. Each query is one
read on a cohort, a specified preparation of the pair that has run through one declared circuit. The **flux
query** asks whether the electric link of the seam kept its prepared value. Its hit has the weight p_P. The
**phase query** asks whether the pair is the singlet that the birth wrote. Its hit has the weight p_E. From the
two weights the observer forms the **witness** `W = p_E + λ_r p_P`, in which λ_r is the detuning of its reference
clock, the declared circuit at the link value zero. Sections 1.1 to 1.6 define each part.

At the declared field coupling g = 1 and the booked exposure π/2, observer 1 records these changes of W for three
prepared link values F of its seam:

| link value F in thirds | g δ(F) | d | change of W | allowance | verdict |
|---|---:|---:|---:|---:|---|
| −3 | 1/2 | 1 | +0.4737387430 | 0.0000062521 | violated |
| 0, the reference clock | −1/2 | 0 | −0.0000001393 | 0.0000062521 | conserved |
| +3 | −3/2 | −1 | −0.3003684656 | 0.0000289881 | violated |

On the reference clock W stays inside its allowance, at 0.022 of it. At the link values −3 and +3 it leaves the
allowance by factors of 75,773 and 10,362. The reference clock keeps W at every booked exposure, so no change of
its rate gives these two readings. Observer 66, the other end of the birth, records the same weights at the
negated link values, bit for bit.

The weights are calculated outcome weights of specified preparations. The circuit, its dials, the booked exposure,
the coupling g and the link value F are declared controls of the instrument (section 8).

### 1.1 The owners

A complete sphere is a closed screen of native observers that the collider settles from the registered seed. Each
observer has three gateway slots. A seam joins one slot of each of two observers and carries an electric link. A
strict birth is a settled seam at which one end held the double and the other end the vacancy.

Strict birth 0 of the complete Level 2 sphere joins the observers with the native addresses 1 and 66. It uses
gateway slot 2 of observer 1 and gateway slot 0 of observer 66 and has service rank 12. The sphere has 20 strict
births. Observer 1 held the double and observer 66 the vacancy. The end that held the double reads the orientation
`double_to_vacancy`, and the end that held the vacancy reads `vacancy_to_double`. Observer 1 and observer 66 are
the two reading owners of one pair. The mount follows the
[calibration study](../unified_instrument/openwave_followon/calibration_report.md) of the unified instrument.

### 1.2 The code

The strict write of the kernel leaves one weak stock at each end of the seam. The pair code has two words. In word
w0 the link of the seam keeps its value F. In word w1 the two weak stocks are exchanged and one charge unit has
crossed the seam: the link reads F′ = F + 3 for observer 1 and F′ = F − 3 for observer 66. Link values count
thirds of the charge unit. F is the incoming link value, a prepared setting of the bay.

The constructor of the instrument compiles the bay of one orientation and one link value against the shipped
kernel and runs its exact certificate. It admits all five requested link values −6, −3, 0, +3 and +6 at both
orientations.

### 1.3 The two queries

A read has three outcomes: the hit of its projector, the complement and the refusal. The record keeps all three
for every cohort, outcomes of zero weight included. Every read of this study is admitted, so every refusal has
the weight 0.

| query | projector on (w0, w1) | a hit says | weight of the hit |
|---|---|---|---|
| flux | P = diag(1, 0) | the link holds its prepared value F | p_P = Tr[ρ P] |
| phase | E = ½ [[1, −1], [−1, 1]] | the pair is the singlet (w0 − w1)/√2, the state that the strict write leaves | p_E = Tr[ρ E] |

The compiled readers equal P and E entry for entry at every admitted link value. A third cohort reads the phase
query after one flux pulse of −π/2. This second quadrature, with p_P and p_E, fixes the state of the two-word
code. The witness does not use it.

A cohort is one preparation, one circuit and one read. Matched cohorts share the preparation and the circuit and
differ in the read. Every cohort starts from word w0 (`fluxPreparation(0)`). The two initial cohorts of a panel
read the untouched preparation: p_P = 1 and p_E = 1/2. The three terminal cohorts read it after the circuit. The
runtime calculates the weights in double precision. No shot is drawn and no archived state is continued.

### 1.4 The reference clock

The instrument has two dials. The phase dial applies exp(−iθE) and the flux dial applies exp(−iθP). The declared
circuit of `controlledResponse` has n steps. One step turns the phase dial by dt/2, the flux dial by g δ(F) dt and
the phase dial by dt/2, with dt = t/n and

    δ(F) = (F² − F′²)/18

g is the declared field coupling. The n steps compile exp(−i t H_F) with the generator

    H_F = E + g δ(F) P

t is the booked exposure, the total angle of the phase dial. Every panel takes n = 512 steps, which are 1,536
pulses. The runtime names the generator E + g diag(F², F′²)/18. That operator differs from H_F by a multiple of
the identity, which enters no reading. g δ(F) is the detuning of the pair: the difference of the declared link
energies g F²/18 and g F′²/18 of its two words.

The **reference clock** is this circuit at F = 0. Its generator is H_r = E + λ_r P with λ_r = g δ(0) = −g/2 for
both owners.

### 1.5 The witness

    W = p_E + λ_r p_P = Tr[ρ H_r]

H_r commutes with exp(−i s H_r) for every s. The reference clock keeps W at every booked exposure. A change of
its rate replaces s by another value and leaves W unchanged. A link value F ≠ 0 changes the generator:

    H_F = H_r + d P        d = g (δ(F) − δ(0))

d = −g F/3 for observer 1 and d = +g F/3 for observer 66. H_F keeps Tr[ρ H_F]. From word w0 the exact evolution
gives

    ΔW = d (1 − p_P(t)) = d sin²(ω t/2)/ω²        ω = √(1 + (g δ(F))²)

ω is the gap of H_F. A change of W beyond its allowance is therefore no change of the rate of the reference clock.

### 1.6 The allowance

The compiler bound of the runtime is

    b = (M t)³ exp(M t/n)/(3 n²)        M = (1 + |g δ(F)|)/2

It bounds the distance in operator norm between the circuit and exp(−i t H_F). The reconstruction evaluates that
distance at 50 digits for every panel and finds at most 0.109 b (section 4.3). A unitary within b of another moves
a probability by at most 2b. The runtime declares the numerical tolerance 2e−10. The allowance of one probability
is a = 2b + 2e−10. W adds two probabilities with the weights 1 and |λ_r|, and W before the circuit is exact, so
the allowance of ΔW is (1 + |λ_r|) a. The verdict is `conserved` for |ΔW| ≤ (1 + |λ_r|) a and `violated` otherwise.

## 2. Witness changes

Each owner runs ten panels of 512 steps:

- the reference panel: F = 0, g = 1, exposure π/2;
- three supplied-rate controls: F = 0, g = 1, exposures π/4, π and 3π/2;
- four source panels: F = −6, −3, +3 and +6, g = 1, exposure π/2;
- two uncoupled nulls: F = −3 and +3, g = 0, exposure π/2.

The column `exact evolution` is d sin²(ω t/2)/ω² at 50 digits, from the reconstruction.

| owner | panel | F | g | exposure | λ_r | g δ(F) | d | change of W | exact evolution | allowance | verdict |
|---:|---|---:|---:|---|---:|---:|---:|---:|---:|---:|---|
| 1 | reference | 0 | 1 | π/2 | −1/2 | −1/2 | 0 | −0.0000001393 | 0 | 0.0000062521 | conserved |
| 1 | supplied rate | 0 | 1 | π/4 | −1/2 | −1/2 | 0 | −0.0000000106 | 0 | 0.0000007809 | conserved |
| 1 | supplied rate | 0 | 1 | π | −1/2 | −1/2 | 0 | −0.0000009093 | 0 | 0.0000501297 | conserved |
| 1 | supplied rate | 0 | 1 | 3π/2 | −1/2 | −1/2 | 0 | −0.0000004998 | 0 | 0.0001695766 | conserved |
| 1 | source | −6 | 1 | π/2 | −1/2 | 3/2 | 2 | +0.6007359593 | +0.6007368538 | 0.0000289881 | violated |
| 1 | source | −3 | 1 | π/2 | −1/2 | 1/2 | 1 | +0.4737387430 | +0.4737387693 | 0.0000062521 | violated |
| 1 | source | +3 | 1 | π/2 | −1/2 | −3/2 | −1 | −0.3003684656 | −0.3003684269 | 0.0000289881 | violated |
| 1 | source | +6 | 1 | π/2 | −1/2 | −5/2 | −2 | −0.2019777422 | −0.2019780746 | 0.0000796649 | violated |
| 1 | uncoupled null | −3 | 0 | π/2 | 0 | 0 | 0 | −3.1e−14 | 0 | 0.0000012342 | conserved |
| 1 | uncoupled null | +3 | 0 | π/2 | 0 | 0 | 0 | −3.1e−14 | 0 | 0.0000012342 | conserved |
| 66 | reference | 0 | 1 | π/2 | −1/2 | −1/2 | 0 | −0.0000001393 | 0 | 0.0000062521 | conserved |
| 66 | supplied rate | 0 | 1 | π/4 | −1/2 | −1/2 | 0 | −0.0000000106 | 0 | 0.0000007809 | conserved |
| 66 | supplied rate | 0 | 1 | π | −1/2 | −1/2 | 0 | −0.0000009093 | 0 | 0.0000501297 | conserved |
| 66 | supplied rate | 0 | 1 | 3π/2 | −1/2 | −1/2 | 0 | −0.0000004998 | 0 | 0.0001695766 | conserved |
| 66 | source | −6 | 1 | π/2 | −1/2 | −5/2 | −2 | −0.2019777422 | −0.2019780746 | 0.0000796649 | violated |
| 66 | source | −3 | 1 | π/2 | −1/2 | −3/2 | −1 | −0.3003684656 | −0.3003684269 | 0.0000289881 | violated |
| 66 | source | +3 | 1 | π/2 | −1/2 | 1/2 | 1 | +0.4737387430 | +0.4737387693 | 0.0000062521 | violated |
| 66 | source | +6 | 1 | π/2 | −1/2 | 3/2 | 2 | +0.6007359593 | +0.6007368538 | 0.0000289881 | violated |
| 66 | uncoupled null | −3 | 0 | π/2 | 0 | 0 | 0 | −3.1e−14 | 0 | 0.0000012342 | conserved |
| 66 | uncoupled null | +3 | 0 | π/2 | 0 | 0 | 0 | −3.1e−14 | 0 | 0.0000012342 | conserved |

The twelve panels with the reference generator or without coupling are conserved. Their largest change is
0.0000009093 and their largest ratio of change to allowance is 0.022. The eight source panels are violated. Their
smallest change is 0.2019777422, which is 2,535 allowances. Every recorded change lies within its allowance of
the exact evolution. The largest difference is 0.0000009093.

The next table holds the terminal hit weights of observer 1, with the compiler bound b and the probability
allowance a of each panel.

| panel | F | g | exposure | p_P | p_E | second quadrature | compiler bound | probability allowance |
|---|---:|---:|---|---:|---:|---:|---:|---:|
| reference | 0 | 1 | π/2 | 0.5262613964 | 0.2631305588 | 0.0604511325 | 0.0000020839 | 0.0000041680 |
| supplied rate | 0 | 1 | π/4 | 0.8554452059 | 0.4277225923 | 0.1558565968 | 0.0000002602 | 0.0000005206 |
| supplied rate | 0 | 1 | π | 0.2271875981 | 0.1135928898 | 0.6620584419 | 0.0000167098 | 0.0000334198 |
| supplied rate | 0 | 1 | 3π/2 | 0.8111917534 | 0.4055953769 | 0.8797992361 | 0.0000565254 | 0.0001130511 |
| source | −6 | 1 | π/2 | 0.6996325063 | 0.9505522125 | 0.4154448920 | 0.0000096626 | 0.0000193254 |
| source | −3 | 1 | π/2 | 0.5262613964 | 0.7368694412 | 0.0604511325 | 0.0000020839 | 0.0000041680 |
| source | +3 | 1 | π/2 | 0.6996325063 | 0.0494477875 | 0.4154448920 | 0.0000096626 | 0.0000193254 |
| source | +6 | 1 | π/2 | 0.8990117972 | 0.2475281564 | 0.6644614053 | 0.0000265549 | 0.0000531100 |
| uncoupled null | −3 | 0 | π/2 | 0.5000000000 | 0.5000000000 | 5.6e−17 | 0.0000006170 | 0.0000012342 |
| uncoupled null | +3 | 0 | π/2 | 0.5000000000 | 0.5000000000 | 5.6e−17 | 0.0000006170 | 0.0000012342 |

## 3. Controls and what each could have shown

### 3.1 Supplied-rate controls

A supplied-rate control keeps the generator of the reference clock and books 1/2, 2 or 3 times the exposure of
the reference panel. A witness that follows the rate of the clock would leave its allowance in these panels. A
witness formed with another value than λ_r would follow p_P and leave its allowance as well. Exposures at which
the readings repeat would leave the three probabilities at their reference values, and the control would test
nothing.

| exposure | rate factor | change of W | allowance | verdict |
|---|---:|---:|---:|---|
| π/4 | 1/2 | −0.0000000106 | 0.0000007809 | conserved |
| π | 2 | −0.0000009093 | 0.0000501297 | conserved |
| 3π/2 | 3 | −0.0000004998 | 0.0001695766 | conserved |

The next table compares each control of observer 1 with its reference panel. The allowance of a comparison is the
sum of the probability allowances of the two panels.

| exposure | rate factor | reader | reference at π/2 | control | change | allowance | detected |
|---|---:|---|---:|---:|---:|---:|---|
| π/4 | 1/2 | flux query p_P | 0.5262613964 | 0.8554452059 | +0.3291838095 | 0.0000046886 | yes |
| π/4 | 1/2 | phase query p_E | 0.2631305588 | 0.4277225923 | +0.1645920335 | 0.0000046886 | yes |
| π/4 | 1/2 | second quadrature | 0.0604511325 | 0.1558565968 | +0.0954054643 | 0.0000046886 | yes |
| π | 2 | flux query p_P | 0.5262613964 | 0.2271875981 | −0.2990737982 | 0.0000375878 | yes |
| π | 2 | phase query p_E | 0.2631305588 | 0.1135928898 | −0.1495376690 | 0.0000375878 | yes |
| π | 2 | second quadrature | 0.0604511325 | 0.6620584419 | +0.6016073094 | 0.0000375878 | yes |
| 3π/2 | 3 | flux query p_P | 0.5262613964 | 0.8111917534 | +0.2849303571 | 0.0001172191 | yes |
| 3π/2 | 3 | phase query p_E | 0.2631305588 | 0.4055953769 | +0.1424648181 | 0.0001172191 | yes |
| 3π/2 | 3 | second quadrature | 0.0604511325 | 0.8797992361 | +0.8193481036 | 0.0001172191 | yes |

W is conserved while every probability moves. All 18 comparisons of the two owners exceed their allowance. The
smallest change is 0.0954054643, and the smallest ratio of a change to its allowance is 1,215.

### 3.2 Uncoupled nulls

With g = 0 the flux dial turns by zero. The generator is E for every link value, λ_r = 0 and W = p_E. The bay is
compiled at F = −3 and at F = +3 as in the source panels. A change of W in these panels would show that the link
value reaches the readings by another path than the declared coupling: through the compiled readers, the
preparation or the phase dial. Both owners record ΔW = −3.1e−14 against an allowance of 0.0000012342. The
violations of section 2 come from the declared coupling term g δ(F) P.

### 3.3 Equal-gap control

Two settings with the opposite detunings g δ = +λ and g δ = −λ have the same gap ω. At one booked exposure their
exact flux returns 1 − sin²(ω t/2)/ω² agree, their second quadratures 1/2 − sin(ω t)/(2ω) agree, and their phase
queries mirror each other: p_E(+λ) + p_E(−λ) = 1. A beat frequency fitted to the flux return is the same for
both. A flux return that separated such a pair would make the phase query redundant for it. Equal phase queries
would leave the witness with no more than the flux return holds.

| owner | ω² | first panel | second panel | reading | first | second | difference | allowance | separates |
|---:|---|---|---|---|---:|---:|---:|---:|---|
| 1 | 5/4 | reference F = 0, g δ = −1/2 | source F = −3, g δ = 1/2 | flux query p_P | 0.5262613964 | 0.5262613964 | −1.1e−14 | 0.0000083361 | no |
| 1 | 5/4 | reference F = 0, g δ = −1/2 | source F = −3, g δ = 1/2 | phase query p_E | 0.2631305588 | 0.7368694412 | +0.4737388823 | 0.0000083361 | yes |
| 1 | 5/4 | reference F = 0, g δ = −1/2 | source F = −3, g δ = 1/2 | second quadrature | 0.0604511325 | 0.0604511325 | −1.4e−14 | 0.0000083361 | no |
| 1 | 5/4 | reference F = 0, g δ = −1/2 | source F = −3, g δ = 1/2 | change of W | −0.0000001393 | +0.4737387430 | +0.4737388823 | 0.0000125041 | yes |
| 1 | 13/4 | source F = −6, g δ = 3/2 | source F = +3, g δ = −3/2 | flux query p_P | 0.6996325063 | 0.6996325063 | +2.7e−14 | 0.0000386508 | no |
| 1 | 13/4 | source F = −6, g δ = 3/2 | source F = +3, g δ = −3/2 | phase query p_E | 0.9505522125 | 0.0494477875 | −0.9011044249 | 0.0000386508 | yes |
| 1 | 13/4 | source F = −6, g δ = 3/2 | source F = +3, g δ = −3/2 | second quadrature | 0.4154448920 | 0.4154448920 | +2.6e−14 | 0.0000386508 | no |
| 1 | 13/4 | source F = −6, g δ = 3/2 | source F = +3, g δ = −3/2 | change of W | +0.6007359593 | −0.3003684656 | −0.9011044249 | 0.0000579762 | yes |
| 66 | 5/4 | reference F = 0, g δ = −1/2 | source F = +3, g δ = 1/2 | flux query p_P | 0.5262613964 | 0.5262613964 | −1.1e−14 | 0.0000083361 | no |
| 66 | 5/4 | reference F = 0, g δ = −1/2 | source F = +3, g δ = 1/2 | phase query p_E | 0.2631305588 | 0.7368694412 | +0.4737388823 | 0.0000083361 | yes |
| 66 | 5/4 | reference F = 0, g δ = −1/2 | source F = +3, g δ = 1/2 | second quadrature | 0.0604511325 | 0.0604511325 | −1.4e−14 | 0.0000083361 | no |
| 66 | 5/4 | reference F = 0, g δ = −1/2 | source F = +3, g δ = 1/2 | change of W | −0.0000001393 | +0.4737387430 | +0.4737388823 | 0.0000125041 | yes |
| 66 | 13/4 | source F = −3, g δ = −3/2 | source F = +6, g δ = 3/2 | flux query p_P | 0.6996325063 | 0.6996325063 | −2.7e−14 | 0.0000386508 | no |
| 66 | 13/4 | source F = −3, g δ = −3/2 | source F = +6, g δ = 3/2 | phase query p_E | 0.0494477875 | 0.9505522125 | +0.9011044249 | 0.0000386508 | yes |
| 66 | 13/4 | source F = −3, g δ = −3/2 | source F = +6, g δ = 3/2 | second quadrature | 0.4154448920 | 0.4154448920 | −2.6e−14 | 0.0000386508 | no |
| 66 | 13/4 | source F = −3, g δ = −3/2 | source F = +6, g δ = 3/2 | change of W | −0.3003684656 | +0.6007359593 | +0.9011044249 | 0.0000579762 | yes |

For observer 1 the reference clock (g δ = −1/2) and the source panel F = −3 (g δ = +1/2) are such a pair. Their
flux returns differ by 1.1e−14 and their second quadratures by 1.4e−14. Their phase queries differ by
0.4737388823, and the witness separates them by the same amount. Each owner has a second pair among its source
panels. The pairs of observer 66 mirror those of observer 1.

### 3.4 The other end of the birth

Observer 66 reads the same pair from the other end. The [bay census](../bay_census/NOTES.md) names the bay of the
opposite orientation at the negated link value as the same bay seen from the peer. Each panel of observer 1 is
compared with the panel of observer 66 at the negated link value: 15 weights for each of the ten pairs of panels.
The largest difference is 0. A difference would show that a reading depends on the end that reads.

### 3.5 The response of the runtime

`controlledResponse` of the runtime runs the declared circuit on the same instrument and reads the flux return.
For every panel the producer requires:

- the controller ledger of the runtime holds the 1,536 pulses of the panel, setting by setting and angle by angle;
- the coupled return of the runtime equals the terminal p_P of the panel, bit for bit;
- the error bound of the runtime equals b;
- the net work of the controller ledger equals the residual ΔW − d (1 − p_P(t)) within the numerical tolerance;
- the same 1,536 commands, sent as one sequence through `phaseSequence`, give the nine terminal weights within the
  numerical tolerance.

The runtime reads the net work from the density and from no cohort. It is the drift of Tr[ρ H_F] under the
compiled circuit. The net work and the residual differ by at most 4.9e−14. Tr[ρ H_F] adds the two probabilities
with the weights 1 and |g δ(F)|, so the allowance of the residual is (1 + |g δ(F)|) a. The largest residual is
0.0000013367, at F = +6 for observer 1, against an allowance of 0.0001858848. The panel sends its pulses one by
one through the JavaScript arithmetic of the runtime. The sequence runs in the WASM kernel and differs by at most
1.1e−14. A different tape, return, bound or drift would show that the panel ran another circuit than the declared
one.

## 4. Replay, mutations and reconstruction

### 4.1 Replay

`node science/reference_clock/clock_invariant.mjs --verify` runs the experiment again and compares it with
`results.json`: structure, counts, digests, labels and declared numbers exactly, computed readouts within 1e−12.
On the machine of this run the replay is byte-identical to the stored file.

~~~
ok  20 panels replayed through the public runtime; results.json agrees (exact custody, 1e-12 on computed readouts)
ok  12 conserved and 8 violated witness changes, each as declared; 6 of 6 expectations met
ok  18 of 18 supplied-rate probability changes detected; 4 equal-gap pairs; 10 panel pairs agree between the two ends
ok  60 terminal cohorts, 180 terminal branches, 40 initial cohorts, 30720 controller pulses
ok  8 of 8 specified mutations of the stored record rejected; 1 last-place control accepted
    results.json 156847 bytes, sha256 307a577472c0e18de5e23de912d9d2f442d096e68a112c22494699a1e8ed54a2, byte-identical to this replay
~~~

### 4.2 Mutations of the stored record

The replay comparison is tested on altered copies of the stored record. It must refuse each alteration at the
named place. The reconstruction applies its own form of each alteration and must reject it under the named check.

| alteration | the replay refuses at | the reconstruction rejects under |
|---|---|---|
| the refusal branch of one terminal cohort dropped | `terminal.cohorts[0].branches` | structure |
| one terminal probability moved by 1e−6 | `terminal.cohorts[1].branches[0].probability` | probability against the declared circuit |
| the flux cohort of one panel labelled phase | `terminal.cohorts[0].reader` | structure |
| λ_r of one panel changed to −1/4 | `lambdaR` | law |
| the booked exposure of one supplied-rate control changed to π/2 | `exposure.value` | design |
| one source panel relabelled as conserved | `witness.verdict` | verdict |
| the reading owner of one panel changed | `readingOwner` | mount |
| the witness allowance of one source panel enlarged to 1 | `witness.allowance` | allowance |

Eight alterations are specified. The replay refuses eight, and the reconstruction rejects eight. A change of
1e−14 in one probability lies inside the replay tolerance and is accepted, as specified.

The reconstruction moves the probability of the second row together with its complement and its read records, so
the altered cohort agrees with itself. The compiler allowance of that panel, 0.0000041680, would accept the moved
value. The comparison with the declared circuit at 2e−10 rejects it. In the reconstruction the last alteration
also relabels the panel as conserved.

### 4.3 Independent reconstruction

`reconstruct.py` shares no code with the runtime. It restates the law of the strict pair, the two projectors and
the generator. With mpmath at 50 digits it evaluates the exact evolution exp(−i t H_F) in closed form and the
declared circuit as the product of its 1,536 pulses. It makes 3,127 comparisons, and all of them pass.

- Every stored cohort weight lies within one compiler bound of its exact value. The largest absolute discrepancy
  is 9.33e−7, which is 0.097 of the bound of its panel.
- Every stored cohort weight agrees with the declared circuit at 50 digits within 7.1e−14. The declared numerical
  tolerance is 2e−10.
- The distance in operator norm between the declared circuit and the exact evolution is at most 0.109 of the
  compiler bound. Its largest value, 2.13e−6 at the exposure 3π/2, is the largest discrepancy of any check.
- The identity ΔW = d (1 − p_P(t)) holds in the exact evolution to 1.4e−51 and on the stored cohorts within
  1.34e−6.
- The exact change of every source panel exceeds twice its allowance, so no error inside the allowance reverses
  a verdict.
- The three terminal readings of each panel give a Bloch vector of unit length within 3.5e−13: the three cohorts
  read one pure state.
- The four equal-gap pairs of the record are the pairs with opposite detunings that the reconstruction derives
  from the law.
- The twelve input digests are recomputed from the files.

| check | comparisons | largest discrepancy |
|---|---:|---:|
| design | 65 |  |
| inputs | 27 |  |
| mount | 32 |  |
| law | 180 |  |
| controller | 20 |  |
| allowance | 80 |  |
| compiler bound in operator norm | 20 | 2.13e−6 |
| identity in the exact evolution | 20 | 1.34e−51 |
| structure | 1,040 |  |
| outcome weights sum to one | 100 | 8.82e−14 |
| probability against the exact evolution | 300 | 9.33e−7 |
| probability within one compiler bound | 300 | 9.33e−7 |
| probability against the declared circuit | 300 | 7.02e−14 |
| declared circuit against the exact evolution | 180 | 9.33e−7 |
| unit Bloch vector of the terminal readings | 20 | 3.49e−13 |
| witness arithmetic | 60 | 0 |
| verdict | 40 |  |
| witness against the closed form | 20 | 9.09e−7 |
| conservation | 12 | 9.09e−7 |
| identity on the cohorts | 40 | 1.34e−6 |
| quoted numbers | 4 |  |
| runtime response | 60 | 1.44e−16 |
| net work of the controller ledger | 40 | 4.87e−14 |
| kernel sequence path | 20 | 1.10e−14 |
| violation | 8 |  |
| rate controls | 55 |  |
| equal gap | 35 |  |
| equal gap, equal readings | 12 | 7.90e−14 |
| other end | 21 | 0 |
| counts | 16 |  |

The next table gives the compiler error of the panels of observer 1. The ratio is the operator-norm error over the
compiler bound.

| panel | F | g | exposure | compiler bound | operator-norm error | ratio | largest probability error | largest difference from the circuit |
|---|---:|---:|---|---:|---:|---:|---:|---:|
| reference | 0 | 1 | π/2 | 2.0839e−6 | 1.9373e−7 | 0.0930 | 1.6563e−7 | 5.5e−14 |
| supplied rate | 0 | 1 | π/4 | 2.6019e−7 | 2.6447e−8 | 0.1016 | 1.5040e−8 | 1.5e−14 |
| supplied rate | 0 | 1 | π | 1.6710e−5 | 1.0768e−6 | 0.0644 | 6.2542e−7 | 2.5e−14 |
| supplied rate | 0 | 1 | 3π/2 | 5.6525e−5 | 2.1253e−6 | 0.0376 | 9.3162e−7 | 7.0e−14 |
| source | −6 | 1 | π/2 | 9.6626e−6 | 1.0561e−6 | 0.1093 | 9.3315e−7 | 1.5e−14 |
| source | −3 | 1 | π/2 | 2.0839e−6 | 1.9373e−7 | 0.0930 | 1.6563e−7 | 5.5e−14 |
| source | +3 | 1 | π/2 | 9.6626e−6 | 1.0561e−6 | 0.1093 | 9.3315e−7 | 1.9e−14 |
| source | +6 | 1 | π/2 | 2.6555e−5 | 1.7180e−6 | 0.0647 | 8.7394e−7 | 8.4e−15 |
| uncoupled null | −3 | 0 | π/2 | 6.1699e−7 | 1.0771e−48 | 1.7e−42 | 3.0531e−14 | 3.1e−14 |
| uncoupled null | +3 | 0 | π/2 | 6.1699e−7 | 1.0771e−48 | 1.7e−42 | 3.0531e−14 | 3.1e−14 |

At g = 0 the circuit is the exact evolution, so the operator-norm error of the nulls is the precision of the
arithmetic.

## 5. Counts

| quantity | count |
|---|---:|
| panels | 20 |
| initial cohorts | 40 |
| initial branches | 120 |
| terminal cohorts | 60 |
| terminal branches | 180 |
| controller pulses | 30,720 |
| analyzer pulses | 20 |
| conserved witness changes | 12 |
| violated witness changes | 8 |
| supplied-rate comparisons, detected | 18, 18 |
| equal-gap pairs | 4 |
| panel pairs compared between the two ends | 10 |

A panel has two initial cohorts, three terminal cohorts and 1,536 controller pulses. A cohort has three branches.
The analyzer pulses belong to the cohorts of the second quadrature. The checks of section 3.5 send their own
pulses, which the count leaves out.

## 6. Files and commands

| File | Content |
|---|---|
| `clock_invariant.mjs` | The experiment. It imports `docs/LSS/work-bay-runtime.js`, `docs/LSS/work-bay.js` and `docs/LSS/native-preparation.js`. Without option it runs and writes `results.json`. With `--verify` it replays, compares and runs the mutation checks. |
| `results.json` | The protocol, the law pin, the input digests, the mount, the admission of the link values, every panel with all cohort branches and their read records, the rate controls, the equal-gap pairs, the comparison of the two ends, the expectations, the counts and the scope. 156,847 bytes. No time stamp. |
| `reconstruct.py` | The reconstruction. It needs mpmath. Without option it checks `results.json` and requires that the stored `reconstruction.json` belongs to the present `results.json` and checker. With `--record` it writes `reconstruction.json`. It exits with a status other than zero on any failure. |
| `reconstruction.json` | The comparisons by check with their largest discrepancies, the exact values of every panel, the counts and the negative controls. 16,652 bytes. |

~~~sh
node science/reference_clock/clock_invariant.mjs --verify
python3 science/reference_clock/reconstruct.py
node science/reference_clock/clock_invariant.mjs
python3 science/reference_clock/reconstruct.py --record
~~~

Run the commands from the checkout root. The first two check the stored files and write nothing. The last two
write `results.json` and `reconstruction.json`. `results.json` binds the digest of `clock_invariant.mjs`, and
`reconstruction.json` binds the digests of `results.json` and of `reconstruct.py`. A changed script therefore
needs both files written again, in this order. On one machine with Node 25.8.1, Python 3.13 and mpmath 1.3.0 the
replay takes 2.4 s and the reconstruction 0.8 s. `node tools/test.mjs` runs both commands.

SHA-256 of `results.json`: `307a577472c0e18de5e23de912d9d2f442d096e68a112c22494699a1e8ed54a2`.
SHA-256 of `reconstruct.py`: `47dc744421d07c2d64ac3befb0ac897a05dfd4dd0813efd5ccf22ef84dad2d0d`.
SHA-256 of `reconstruction.json`: `1175e5d8eda33372c01f22716a10becbb340bf456b7bc4d9671ba8fd880575f8`.

## 7. Input digests

`results.json` binds the complete static import closure of the runtime, the engine with its receipt, and the
producer. The producer refuses to run when the closure differs from this list, when the engine receipt names
other bytes than the engine, or when the receipt names another electric pin. The reconstruction recomputes the
twelve digests.

| file | bytes | SHA-256 |
|---|---:|---|
| `docs/LSS/causal-set.js` | 33,790 | `0634517d1292858762860dd4e4392dddc95a2f5d69a20031c44846055a949532` |
| `docs/LSS/electric-field.js` | 4,827 | `6ce1b645705dfc526f1aaf113cae019658b14aa7c821b0f57c1e810334f434c6` |
| `docs/LSS/native-preparation.js` | 6,588 | `f9237f597def927d38e59119106f3dc833ffd17a07743161613564a35e65fed6` |
| `docs/LSS/native-settlement.js` | 6,575 | `7bd692b9b90cf0adfe6db1a13e312921e8e8742a1aa9a33de92792a05780b56c` |
| `docs/LSS/sphere-frame.js` | 1,889 | `4a71efb45a73dc566d33c6e50009900f95ee7dc16f7dbeee9fe1f661f537efb0` |
| `docs/LSS/sphere-geometry.js` | 4,532 | `6f9fee813ea1e3665991391be7ca8934a71d87e36f6ccf8a54224ab68dc45bdf` |
| `docs/LSS/whole-sphere.js` | 5,322 | `6dc15e5caa1d1525ed6de7e2e799b5001f9644f5be9f472c3cc607380afe34c3` |
| `docs/LSS/work-bay-runtime.js` | 29,941 | `c9155b8d08f04e12f94aed70554b66ece2add516bc779e19444f8a28ba5c248a` |
| `docs/LSS/work-bay.js` | 28,766 | `abfa5923c5220871ef23eeda3f6d88d944118a27357dccba313391328d6d8f9f` |
| `docs/LSS/engine/lss.wasm` | 53,854 | `2942b3a5d670dceea255782c1ec41f2b06817da0b794d75f14c83c35918f5916` |
| `docs/LSS/engine/module.json` | 541 | `290d84c11a72190aad6bb80e50afdcc182e6bad82bf3468ad827a7b936c65345` |
| `science/reference_clock/clock_invariant.mjs` | 35,494 | `2535f6073014b67ae9c9db21d0990a07e1d052c1a1c937dd1f7d8ce7c98d99ec` |

## 8. Scope

1. The Strang circuit, its phase dial, the common booked exposure and the field coupling g are declared controls
   of the instrument. The reference clock is that circuit at F = 0. The runtime labels the circuit as a specified
   coherent circuit that selects no autonomous reciprocal dynamics, no physical energy units and no stress tensor.
2. The incoming link value F is a prepared setting of the bay. The study shows no source on the sphere that
   produces it.
3. The weights are calculated outcome weights of specified preparations. The allowances bound the compiler
   approximation and the numerical tolerance. They are no sampling errors. A finite cohort adds its own sampling
   error.
4. The numerical tolerance 2e−10 is declared by the runtime. It is no proved rounding bound. The stored weights
   differ from the declared circuit at 50 digits by at most 7.1e−14.
5. The booked exposure is a declared setting of the controller. It is not calibrated as proper time, and the
   study decodes it from no clock reading of an observer.
6. The witness takes λ_r from the declared reference setting g δ(0). The study does not fit λ_r to readings.
7. The result separates a source-dependent change of the generator, a detuning, from a rate change of this
   reference clock. It identifies no gravitational time dilation.
8. A zero witness change is necessary for a pure rate change. It is not sufficient. At one booked exposure the
   exact change d sin²(ω t/2)/ω² vanishes for every d when t is a multiple of 2π/ω.
9. The generator H_r keeps W exactly. The compiled circuit keeps it within the allowance of its booked exposure,
   and that allowance grows with the third power of the exposure at a fixed number of steps. The supplied-rate
   controls test the rate factors 1/2, 2 and 3.
10. The instrument takes the kernel, the orientation and the link value, and nothing else from the sphere. The
    birth supplies the orientation and the names of the two reading owners. The panels of the two owners are
    separate specified preparations, and no panel is a joint reading of both ends.
11. The study reads one code of two words on one seam. It compares no elapsed time between two observers.
