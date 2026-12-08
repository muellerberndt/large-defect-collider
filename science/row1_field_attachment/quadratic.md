# A charge phase from the field step and a circulation kick

## Result and scope

A native charge exchange, the declared quantum field step, and a
Gauss-preserving circulation assembled from native exchanges generate a phase proportional to
the **actual current written by that exchange**. A double commutator removes
the initial field, the exchange's quadratic self term, and every arbitrary
phase depending only on the Gauss sector. The resulting operation returns the
field and material registers and remains valid with arbitrary Gaussian field
states and retained references.

This is a constructive field-dynamics route to the current/phase attachment.
It does not require a second material charge table, an independent electric
phase dial, or a new circulation-kick primitive. The circulation has the
explicit native preparation and swap word below. It does require the
quantum field step on the same coherent field. That is an explicit model
input. A classical field-update formula,
a complete observable algebra, and a quantum representation do not by
themselves assert that every unitary intervention below is executable.

The public native term source is `src/electric.rs`; its term reader and
reciprocal field writes are in `docs/LSS/electric-field.js`. The proof uses
the returned material permutation and current, rather than inserting
`CHARGE_THIRDS` into the field-phase operation. The quantum step is
a specified extension of that classical field law; it is not a claim that the
released Rust kernel autonomously executes this quantum apparatus.

## 1. Field and source domains

Let \(D\) be the oriented owner/seam incidence and \(C\) the seam/face
incidence of one fixed enrolled chart, with

\[
DC=0.
\]

The commuting electric readings form a vector \(E\). Write

\[
E=E_G+Cq,\qquad C^T E_G=0,
\]

where \(E_G\) labels the Gauss sector. On the radiative field, assume the
regular canonical representation

\[
[q_f,\Phi_g]=i\kappa\delta_{fg}
\]

after removal of any redundant constant face mode. The same proof works in a
compatible spectral representation without choosing a field state. In
particular, it does not use sharp point eigenstates of the continuous field.

Let \(A\) be one completed native material exchange at seam \(s\), including
its electric lift. Its coefficient and shift are the actual source terms.
On the incoming material configuration \(m\), let \(\Delta(m)\) be its
outward electric current, in native field units. Then

\[
A^\dagger E A=E+\delta,\qquad
\delta=\Delta(m)e_s.
\tag{1}
\]

The shifted material word and field return under the inverse exchange. The
operator \(\Delta\) is diagonal on the incoming material words and commutes
with the field. For the native vacancy exchange, its source values can be
read directly from the completed term API. Equation (1), rather than an
independently chosen numerical charge assignment, defines the coupling used
below.

Let the quantum field step be

\[
U=U_B U_E,\qquad
U_B=\exp\!\left[-{ih\over2\kappa}\Phi^T A_f^{-1}\Phi\right],
\]

\[
U_E=\exp\!\left[-{ih\over\kappa}
\left({1\over2}E^TE+c(E_G)\right)\right].
\tag{2}
\]

Here \(A_f\) is the positive face-weight matrix, and \(c\) is any real
function of the Gauss sector on the admitted domain. It is included
deliberately: the field's classical symplectic step does not determine such
sector phases. Assume the native exchange acts by electric translation and
the supplied material permutation, so it commutes with \(U_B\).

Equation (2) is a convenient representative of the quantum implementer,
not an extra electric locality premise. Replacing its electric quadratic
form by \(\frac12\|P_{\rm rad}E\|^2\) changes it by the central function
\(-\frac12\|E_G\|^2\), already allowed in \(c\). In an irreducible regular
representation of each Gauss sector, every implementer of the same fixed
symplectic step differs only by such a sector phase. The proof below cancels
it. Spectator registers are untouched; an undisclosed extra operation on a
controller or matter register is not licensed by uniqueness of the field
implementer.

Choose an actual closed circulation \(v=C\eta\), and construct the coherent
field translation \(T\) described next, satisfying

\[
T^\dagger E T=E+\lambda v,\qquad
T^\dagger\Phi T=\Phi.
\tag{3}
\]

It preserves all Gauss readings because \(Dv=0\), leaves the material alone,
and commutes with \(U_B\). In the regular field representation one exact
choice is

\[
T=\exp[-i\lambda\eta^T\Phi/\kappa].
\]

The native construction specifies the complete coherent kick, including its
material and controller return; observing only its classical mean shift
would be insufficient. Multiplication of \(T\) by
an arbitrary phase depending on \(E_G\) does not change the result below.

### The native circulation word

Let the target seam have endpoints \(a,b\) on a native face. Each endpoint
has a distinct empty pocket outside that face. The target stocks at \(a,b\)
are arbitrary; every other face stock is vacant except one known test stock
at a third face vertex. The two-face chart used in the source certificate
provides these two pockets.

1. Exchange \(a\) with its empty pocket, then \(b\) with its empty pocket.
2. Move the known test stock once around the face by native full exchanges,
   finishing where it started.
3. Undo the two pocket exchanges in reverse order.

During the middle word the face contains only the test stock and vacancies.
Each swap therefore writes the same source current with the orientation of
the face boundary. The stock returns, every ring vacancy returns, both
unknown target stocks return, and the pocket field shifts cancel. The net
field change is \(\lambda v\), independent of the two target stocks and
of the incoming field. Reversing the word gives its inverse. For the lower
weak test stock the primitive written magnitude is three native field units.

This is a proof on every basis input of the two target stocks. Each native
exchange has its source's unit coefficient, so the identity extends linearly
to their coherent superpositions and arbitrary references. No observation of
the unknown stocks and no postselection occurs. On a hexagon the complete
circulation uses ten native exchanges: two parks, six moves, and two returns.

## 2. Exact double-commutator theorem

Define the complete returned-exchange comparison

\[
K=A^\dagger U A U^\dagger
\]

and then the circulation comparison

\[
L=T^\dagger K T K^\dagger.
\]

**Theorem.** Under (1)–(3),

\[
\boxed{L=\exp[-ih\lambda v_s\Delta/\kappa].}
\tag{4}
\]

The right-hand side acts on the material current label alone. All field
registers return exactly. The equality holds as an operator identity, hence
with arbitrary wavepackets, thermal mixtures, Gaussian vacua, coherent
superpositions of incoming material words, and arbitrary untouched references.

*Proof.* First use the electric factor alone. Since the electric readings and
the incoming current commute, conjugation by the source exchange gives

\[
K_E=A^\dagger U_E A U_E^\dagger
=\exp[-ih B/\kappa],
\]

\[
B=E^T\delta+{1\over2}\delta^T\delta
  +c(E_G+\delta_G)-c(E_G),
\tag{5}
\]

where \(\delta_G\) is the Gauss part of the source's field shift. Conjugation
by \(T\) changes only the first term, by \(\lambda v^T\delta\). Both
operators in this comparison are functions of mutually commuting electric
and material operators, so

\[
T^\dagger K_E T K_E^\dagger
=\exp[-ih\lambda v^T\delta/\kappa].
\]

The terms quadratic in current, the initial field, and the entire function
\(c\) cancel. Because both source exchange and electric circulation kick
commute with \(U_B\),

\[
K=U_BK_EU_B^\dagger,
\]

and the same comparison using the full step is the conjugate of the last
display by \(U_B\). Its exponent acts on material alone, so that conjugation
does nothing. Finally \(v^T\delta=v_s\Delta\). ∎

For a native face incident on \(s\), take \(\eta\) to select that face. Its
oriented boundary has \(v_s=+1\) or \(-1\). A bridge seam has \(v_s=0\) for
every face circulation and therefore gives an exact null. The theorem does
not hide this domain restriction by assigning a face to a bridge.

An unknown sector phase in the circulation implementer cancels too: it
commutes with \(K_E\), since (5) is diagonal in the Gauss and material labels.
This is why (4) does not require an independently chosen relative phase
between disconnected Gauss sectors for the circulation control.

### Direct symplectic derivation when the full native pump is fixed

The native unit-coefficient pump fixes \(T\) itself. In that case an even
shorter word follows directly from the Heisenberg field update

\[
U^\dagger\Phi U=\Phi-hC^TE.
\]

Put \(R=U^\dagger T U\). Functional calculus gives

\[
R=\exp[-i\lambda\eta^T(\Phi-hC^TE)/\kappa].
\]

The native exchange leaves \(\Phi\) fixed and shifts \(E\) by \(\delta\).
Since the resulting extra exponent is material-only and commutes with the
field, the complete returned word is

\[
\boxed{A^\dagger R A R^\dagger
=\exp[+ih\lambda v_s\Delta/\kappa].}
\tag{4a}
\]

Its expanded operator word is
\(A^\dagger U^\dagger T U A U^\dagger T^\dagger U\), with the rightmost
operation performed first. It contains two target exchanges, two native
circulation words and four field steps or inverses. The sign is the inverse
of (4), solely because the returned word is oriented differently.

Equation (4a) needs the full source pump, not only its classical mean shift
up to an unknown Gauss-sector phase. If that phase has not been fixed, use
the longer (4), whose exact expanded word is
\(T^\dagger A^\dagger U A U^\dagger T U A^\dagger U^\dagger A\).
Both versions are independent of the field implementer's central phase.

## 3. Direct Weyl version and the physical meaning of the phase

If a field-only circulation phase is admitted directly, set

\[
P_v(\alpha)=\exp(i\alpha v^TE),\qquad v=C\eta.
\]

Its argument is purely radiative: \(v^TE_G=0\). The source covariance gives

\[
A^\dagger P_v(\alpha)A P_v(\alpha)^\dagger
=\exp(i\alpha v_s\Delta).
\tag{6}
\]

This returns the same material and field and ties an actual interference
phase to the native current. It is not a phase computed from an assumed
material charge label. In the regular representation it is a magnetic Weyl
kick: it leaves \(E\) fixed and shifts \(\Phi\) by
\(\alpha\kappa C^Tv\). Equation (4) supplies this source-current phase from
the field step and an electric kick when direct intervention (6) is not part
of the admitted controls.

For a vacancy reference, the transferred excess charge is \(-\Delta(a,0)\).
When the same preparation has balanced Gauss residual, reciprocal seam
cancellation makes its closed-cut reading equal that excess charge. These
two equalities attach (4) or (6) to the same measured quantity. An unrecorded
background, an unbalanced opening field, or a new reference zero must not be
inserted into this last inference.

For the source's seven stock values, raw vacancy currents are
\((0,-1,-1,-1,0,3,3)\) in the fixed ordering. With the weak primitive current
of three as one electron unit, the phase at an electron full turn equals the
native colour centre on those same source stocks, up to the chosen loop
orientation. If that centre action is independently identified by the source
colour operations, the equality extends to tensor products, duals and
subrepresentations. It is the concrete premise needed for a colour-singlet
integrality theorem; compactness alone would not imply that equality.

The complete proof of the current list and its correspondence to the
independent source colour action belongs in the executable phase/current
receipt. The current values are not used to construct the field generator
in (2), (3), or (6).

## 4. A fixed kick can suffice for the compact group closure

Continuous kick amplitudes are not necessary if the objective is the compact
closure of the admitted material operations. For the declared values
\(h=1/3\), \(\kappa=18\), and one kick \(\lambda=3\) on an incident face,
(4) gives

\[
L=\exp(\mp i\Delta/18).
\]

The native vacancy currents are integers and have gcd one. Since
\(1/(36\pi)\) is irrational, the powers of this material operation are dense
in the one-parameter compact image

\[
\{\exp(i\alpha\Delta):\alpha\in\mathbb R/2\pi\mathbb Z\}.
\]

This is an exact statement about the closure of finite admitted protocols.
It does not claim that a finite repetition realizes every requested angle
exactly. On a finite material support with \(|\Delta|\le d_{\max}\), a phase
approximation with circle-distance \(\epsilon\) has operator error at most
\(d_{\max}\epsilon\). The order-three colour-centre element can therefore
be approached by finite words with explicit errors, while the compact-group
identity is proved in the closure.

The nonresonance condition is an actual hypothesis. For different action and
kick units the ratio can be rational, leaving only a finite cyclic subgroup.
The special numerical example above uses declared source units; it does not
derive the action unit from material conservation.

## 5. What a single quadratic phase can identify

For comparison, suppose a strict double/vacancy birth uses the normalized
charge-offset family and a fixed independently referenced incoming seam
reading \(f\), in native thirds. Its two branch shifts are

\[
m_1=3-3t,\qquad m_0=-3t.
\]

Under an isolated quadratic electric factor their energy difference is

\[
\Delta H_E={1\over2}[(f+3-3t)^2-(f-3t)^2]
=3f+{9\over2}-9t.
\tag{7}
\]

Its phase is \(h\Delta H_E/\kappa\) per electric step. A fixed independent
\(f\), independent action/exposure calibration, and a specified sector phase
therefore identify \(t\). If the field origin is allowed to change with the
charge interpretation, \(f\mapsto f+3a\), \(t\mapsto t+a\) leaves (7)
unchanged. A shared code reference with fixed population ratios does not
measure this missing field origin.

More generally, a complete field step may add radiative evolution and
visibility changes; (7) must not be substituted for its entire interference
record. The double commutator (4) is stronger precisely because it is a full
operator identity and cancels the initial field and arbitrary \(c(E_G)\).

For a conditional native exchange, the \(\Delta^2/2\) term in (5) is
material-dependent. It cannot be discarded as a common scalar. Its removal
in (4) is an algebraic consequence of the second circulation comparison,
not a choice of energy zero.

## 6. Regular fields, finite registers and implementation error

A normalizable regular Gaussian field state has continuous electric
spectrum. Its spectral projector at one exact field value is zero. A
finite-register circuit built from equality predicates on a list of field
values is therefore a different admitted representation; it cannot silently
serve as the exact implementation of (6) on the Gaussian field.

Equations (4) and (6) are regular-field operator identities and have no such
point-spectrum requirement. A commissioned approximation can also use
bounded spectral bins of the *phase* rather than point predicates. If
\(\alpha v^TE\bmod2\pi\) is divided into \(M\) half-open equal bins and
their midpoint phases are used, the spectral theorem gives

\[
\|P_{v,M}-P_v\|\le2\sin{\pi\over2M}.
\]

Two such phase factors in (6) give loop error at most
\(4\sin(\pi/2M)\), with no field-amplitude cutoff or omitted tail. This
also bounds the total variation of any complete subsequent outcome law,
including an arbitrary retained reference, capped at one. The bin comparator
and its coherent uncomputation must themselves be admitted complete
operations; observable completeness is not a substitute for that control
contract.

More generally, if the primitive unitaries in a returned loop are implemented
with operator errors \(\epsilon_j\) on one invariant admitted support, the
loop error is at most \(\sum_j\epsilon_j\). This bounds complete-outcome
total variation after arbitrary ideal continuation. Preparation and readout
errors must be added separately. A claim for unbounded generators needs a
common-domain estimate or a supported operator bound; finite-matrix error
estimates cannot be extrapolated to an unrestricted Gaussian field.

## 7. Independent executable checks

The native pump receipt is retained in `native_source.json.gz`, with its
hashes and counts in `native_source.summary.json`. Its reproduction command
is:

```sh
node science/row1_field_attachment/native_source.mjs --verify
```

It checks the actual retained two-hexagon observer chart, comprising ten
owners, eleven seams and two faces. All 49 incoming target-stock pairs, both
pump orientations and five rational field backgrounds give the stated
circulation and material return: 490 pump cases, with 9,800 native exchanges
including their inverses. The source amplitudes are exactly one. Every
owner's cut, every magnetic reading and all prepared stock registers return.
These complete basis-action checks justify the linear coherent extension;
the traces are calculation receipts, not intermediate measurements in the
proposed apparatus.

The separate numerical oracle checks the regular-field operator convention,
the two loop orientations, and cancellation of unequal central sector
energies. Run:

```sh
python science/row1_field_attachment/quadratic_oracle.py --verify
```

`quadratic_oracle.py` uses NumPy and SciPy and compares its result with
`quadratic_oracle.json`. It uses a one-mode regular-field control with face
norm squared three, \(h=1/3\), \(\kappa=18\), a current of one, a circulation
of three, and central sector energies \(0.7,-0.4\). This is a separate
analytic control, not a replacement geometry for the two-face source.
Its admitted input support contains both material branches and Fock levels
zero, one and two, including normalizable Gaussian vacuum and a complex
matter/field-entangled preparation. All output components are retained;
there is no projection onto the initial support or return postselection.

| Oscillator cutoff | Eight-operation complete-output error | Ten-operation complete-output error |
| ---: | ---: | ---: |
| 32 | \(6.4874\times10^{-5}\) | \(2.8143\times10^{-5}\) |
| 48 | \(2.1666\times10^{-7}\) | \(3.0873\times10^{-8}\) |
| 80 | \(1.7929\times10^{-12}\) | \(1.6589\times10^{-14}\) |

The errors are operator norms from that prepared input support into the
complete truncated output space, so they also control arbitrary untouched
references on that support. At cutoff 80, the returned vacuum phases are
\(+0.055555555555555414\) for (4a) and
\(-0.05555555555555569\) for (4), agreeing with their opposite signs
\(\pm1/18\). The ten-operation error on the complex entangled preparation
is \(3.4410\times10^{-15}\).

Finite oscillator matrices cannot satisfy the unbounded canonical
commutator exactly. These numbers are retained convergence evidence for the
conventions and implementation; equations (4) and (4a), rather than a
finite-cutoff matrix result, supply the exact regular-field proof. The
registered two-face symplectic composition is independently checked in
`weyl_exact.py` and its receipt.

## Scientific consequence

The original field-step data leave central sector phases undetermined.
Simply naming Stone–von Neumann uniqueness does not close that issue. The
returned circulation comparisons (4) and (4a) remove that ambiguity
constructively and predict a phase from the same source current, using the
declared quantum field step and a circulation compiled from native exchanges.
The electric locality premise and a separately programmed electric phase are
both unnecessary for this particular comparison.

This proves the needed phase/current bridge on the stated quantum apparatus.
It does not assert that the released primary service already executes that
apparatus, that a colour-blind phase list independently selects the source
colour centre, or that the electric current table follows from bare material
conservation. Those claims have different premises and must retain their own
source and domain descriptions.
