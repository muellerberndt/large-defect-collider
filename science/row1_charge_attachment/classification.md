# Row 1: what selects the charge unit?

## Result

The current electric implementation can be identified by four independent
current settings. A fit that reads the shipped kernel's current outputs, rather
than importing its declared charge table, recovers the weak-normalized charges

\[
q=(0,1/3,1/3,1/3,0,-1,-1)
\]

in the order vacancy, three colours, upper weak, lower weak, double. It predicts
all **149 held native terms** exactly. These are exact computed source replays,
not newly acquired physical measurements.

The bare material coefficients alone allow a larger family. With vacancy zero,
colour symmetry and a unit lower-to-upper weak charge gap, the complete family is

\[
q(c,t)=(0,c,c,c,t,t-1,2t-1).
\tag{1}
\]

There are **two remaining parameters**, not only a load offset. The frequently
used family \(q_0+tN\) is obtained after the additional relative calibration
\(c-t=1/3\). Neither material conservation nor compactness alone selects
\(t=0\). The implemented electric source declares its charge table, so
recovering that table from its current writes establishes consistency and
identifiability of that implementation. It does not turn the table into a
consequence of material topology.

This distinction is relevant to row 1's requirement for an *integer topological
charge*. The no-half-charge result on the implemented reading domain is exact;
the identification of its unit with a source-selected topological winding
requires an additional same-source correspondence.

## Reproduction and source custody

```sh
python science/row1_charge_attachment/charge_audit.py --verify
python science/row1_charge_attachment/charge_audit.py --write
```

Run from the LDC root. Verification is also the default; writing artifacts
requires `--write`. `--ldc-root` and `--out` override the source and output
directories. Python requires SymPy. The exporter uses Node and the checked-in WASM module. It
requests the native term API and the public joined-write coefficients, without
importing `CHARGE_THIRDS` into the regression. The receipt records the commit,
SHA-256 of executed source files, exported columns, exact matrix ranks and the
control results. The initial execution used LDC commit
`99e95f015a4f9751683e4ab60bfeb6d01fac87b4`.

Public sources:

- `src/electric.rs`: the native material coefficients and declared electric
  lift; `CHARGE_THIRDS` and `outward_change` state the chosen correspondence.
- `docs/LSS/electric-field.js`: raw WASM term reader and reciprocal field writes.
- `docs/LSS/work-bay.js`: joined write, fixed-Gauss-sector lift, canonical echo,
  unchanged-link flag and phase reader.
- `docs/LSS/work-bay-runtime.js`: specified phase and controlled field-response
  operations; the response uses a declared quadratic field energy.

The present proof and audit use these public sources. No manuscript text or
private experiment is needed.

## 1. Complete classification of additive conserved assignments

Let \(q_s\) assign a real charge to stock \(s\). On a two-port input \((a,b)\)
its additive charge is \(q_a+q_b\). Branch conservation means that every nonzero
material coefficient \((a,b)\to(a',b')\) satisfies

\[
q_{a'}+q_{b'}-q_a-q_b=0.
\tag{2}
\]

**Theorem 1.** Across all 153 terms of the native repair/exchange/withhold menu
and all 102 terms of the joined write, the charge-conservation matrix has rank
one. Its only nonzero row, up to scalar multiplication, is

\[
(-1,0,0,0,1,1,-1).
\]

Thus its only constraint is

\[
q_{\rm upper}+q_{\rm lower}=q_{\rm vacancy}+q_{\rm double}.
\tag{3}
\]

*Proof.* Native exchanges permute their two inputs and so preserve every
additive assignment. Withholds and quiet repairs are identities. The only
nontrivial native repair maps a double and vacancy to an upper/lower pair, in
either order and with the two retained collar labels. Every such coefficient
has exactly row (3). For the joined write, equal-load columns retain their
stocks, single/vacancy and double/single columns either retain or exchange
their stocks, and the strict columns have the same upper/lower outputs. No
additional row results. The exact enumeration verifies every coefficient,
including signed amplitudes and all collar branches. ∎

Signed amplitudes and recorded outcomes do not add a further *additive
conservation* condition. A diagonal additive charge intertwines the write
exactly if every nonzero coefficient connects equal total charges. This does
not classify all non-diagonal conserved operators, all accessible currents or
the full source commutant. Additional current or representation constraints
must be stated before using them to narrow (3).

Imposing the separately stated conditions

\[
q_{\rm vacancy}=0,\qquad
q_{c_1}=q_{c_2}=q_{c_3},\qquad
q_{\rm lower}-q_{\rm upper}=-1
\tag{4}
\]

raises the constraint rank to five and gives exactly (1). The rank, not merely
a proposed parameterization, establishes completeness.

Write \(N=(0,1,1,1,1,1,2)\) for load and
\(N_C=(0,1,1,1,0,0,0)\) for colour count. Then

\[
q(c,t)=q_0+tN+(c-t-1/3)N_C.
\tag{5}
\]

Both \(N\) and \(N_C\), and hence weak load \(N-N_C\), are separately conserved
by all the audited columns. Equation (5) explains the two degrees of freedom
without assuming a charge table.

### Two exact alternatives

Before the weak-gap condition in (4), the hypercharge assignment

\[
(0,1/3,1/3,1/3,-1/2,-1/2,-1)
\]

satisfies every material conservation equation. Its strict double/vacancy
repair is literally a charge \(-1\) splitting into two \(-1/2\) stocks. It has
the same material coefficients but a different charge reading and electric
lift. The measured unit weak gap excludes it; bare material repair does not.

Even after the unit weak gap, the choice \(t=1/2,c=5/6\) in (1) satisfies all
the normalized constraints. Its strict double/vacancy repair transfers
\(+1/2\) or \(-1/2\) at an endpoint. This example is a half-*current*
countermodel after weak-gap normalization, not the same literal
\(-1\to-1/2-1/2\) split.

The further choice \(t=0,c=7\) verifies that \(q_0+tN\) does not exhaust the
normalized family. This is an algebraic control, not a proposed particle model.

## 2. What an unequal-load current comparison determines

For an outward-oriented link, an electric lift of assignment \(q\) writes

\[
F'=F+q_{a'}-q_a.
\tag{6}
\]

If the opposite endpoint loses that same charge, (2) implies preservation of
both endpoint Gauss residuals. Therefore Gauss preservation by itself does not
select \(q\): every assignment in (1), with its own dressing (6), preserves it.

To identify the dressing, use a fixed parked reference and a meter which does
not reset its reference using the charge table being tested. An observer records
the link before and after an addressed exchange; its peer records the opposite
orientation. Let \(b\) be an additive offset in that *difference* record,
\(g\ne0\) the signed gain, \(h=gt\), and \(k=gc\). Four settings give

| Setting | Exact recorded current |
|---|---:|
| Withhold upper/vacancy | \(b\) |
| Upper weak exits to vacancy | \(b-h\) |
| Lower weak exits to vacancy | \(b+g-h\) |
| Colour 1 exits to vacancy | \(b-k\) |

The design matrix for \((b,g,h,k)\) is

\[
A=\begin{pmatrix}
1&0&0&0\\
1&0&-1&0\\
1&1&-1&0\\
1&0&0&-1
\end{pmatrix},\qquad\det A=-1.
\tag{7}
\]

**Theorem 2.** On this declared independent-reference meter domain, these four
settings uniquely determine \(b,g,t,c\), provided the inferred weak gap is
nonzero. With records \(y_0,y_u,y_d,y_c\),

\[
g=y_d-y_u,\quad
t={y_0-y_u\over y_d-y_u},\quad
c={y_0-y_c\over y_d-y_u}.
\tag{8}
\]

*Proof.* Invert (7) and divide \(h,k\) by its nonzero gain component. ∎

No absolute numerical gain must be fitted to force \(t=0\). The same settings
separate gain and load offset. If \(c-t=1/3\) has already been established by
an independent comparison, the first three settings suffice; that three-row
design also has full rank. A colour setting should then be held out rather
than counted twice as both assumption and new prediction.

For the shipped source the four raw currents in its native thirds are
\((0,0,3,-1)\). Equation (8) gives \(g=3,t=0,c=1/3\). The remaining 143 native
columns, comprising 149 terms, are held comparisons. Reverse directions,
unused colours, strict births and all quiet/refusal branches agree exactly.
The exact audit also recovers the correct values for 36 controls spanning four
signed gains, three offsets and three distinct charge assignments.

A constant offset in an individual field read cancels between the before and
after reads. The \(b\) in (7) covers a possible residual offset of the
*difference* record. State-dependent gain, unequal reference drift or an
unrecorded reset is outside this four-parameter instrument model and must be
tested separately. A parked-reference and reversal control is therefore part
of an acquired version of this experiment.

### Finite accuracy

If each of the first three records has error at most \(\epsilon\), define
\(\widehat g=y_d-y_u\) and
\(\widehat t=(y_0-y_u)/\widehat g\). When
\(|\widehat g|>2\epsilon\),

\[
|t-\widehat t|\le
{2\epsilon(1+|\widehat t|)\over |\widehat g|-2\epsilon}.
\tag{9}
\]

This is a deterministic error bound, not a statistical confidence interval.
An interval around zero does not prove exact zero. A separately established
discrete lattice can turn a sufficiently narrow interval into a unique lattice
choice; that lattice is an additional theorem premise.

## 3. Which coherent measurements are blind to an offset?

On the upper/lower single-load subspace,

\[
Q_t=\operatorname{diag}(t,t-1)=Q_0+tI.
\]

Consequently its local phase channel changes by a scalar under an added load
offset. Every unconditioned or selective probability obtained from the same
fixed subspace and the same effect operators is unchanged by that scalar.
Repeated use, untouched entangled references and adaptive classical control
preserve this conclusion: each conditional operation receives the same scalar
on its admitted fixed-load support, and conjugation cancels it.

This limited statement must not be extended to the whole compiled bay.
Starting with double/vacancy and incoming field \(F\), (1) and (6) give

\[
F_{\rm upper}=F+1-t,\qquad F_{\rm lower}=F-t.
\tag{10}
\]

The actual unchanged-field predicate \([F'=F]\) has probability \(1/2\) at
\(t=0\), probability zero at \(t=1/2\), and probability \(1/2\) with reversed
word identity at \(t=1\). It is not invariant. It becomes a different
comparison if its reference is moved by \(-t\) along with the input model.

Likewise, at one fixed externally retained field reference, the difference of
the two quadratic field energies is

\[
\tfrac12[(F+1-t)^2-(F-t)^2]=F-t+\tfrac12.
\tag{11}
\]

Such a field-sensitive phase can determine \(t\) if its coupling and reference
are independent. A phase programmed using the assumed values of (10) only
replays that assumption. In the current runtime the quadratic response is an
explicitly specified control, so it is not an independent derivation of the
charge table.

## 4. Exact no-half statements and their scope

For \(q_0\), every individual stock charge lies in \(\frac13\mathbb Z\).
The charge of any finite region therefore lies in the same lattice. The exact
spectral projector at \(-1/2\) is zero. For any density operator, including
arbitrary coherent and reference-correlated preparations, the probability
that two disjoint regional *sharp charge* readers both report \(-1/2\) is zero.
This statement concerns complete outcomes, not the expectation values of a
superposition or a deliberately halved current control.

There is a stronger primary-service statement. Every completed native repair
changes each endpoint charge by an integer: the strict changes are \(-1,0,1\)
and all other primary repairs are quiet. Summing over any region preserves its
charge modulo \(\mathbb Z\); induction preserves that residue throughout an
arbitrarily long primary history. A region that begins in the integer residue
sector remains there. All 55 native primary terms satisfy this exact condition.

Booked exchanges of coloured stocks may move a third across a boundary. They
are outside the stronger primary whole-unit statement, while the underlying
thirds lattice still excludes a half. Colour-singlet isolation, primary-service
windows and the complete apparatus menu must not be conflated.

If the preparation has balanced Gauss residual, closed-cut sums equal enclosed
charge by cancellation of internal reciprocal links. Source-free face steps
have zero divergence and preserve these sums. This transports the spectral
charge statement to named boundary readers, once that balance and readout
correspondence have been established on the same preparation.

These are finite algebra and Gauss statements. Calling an arbitrarily assigned
integer-valued observable a winding number does not derive a topological unit.

## 5. An existing echo converts the load offset into a detectable comparison

The fixed-load limitation has a constructive remedy requiring only the native
strict birth column. Keep the current \(q_0\)-dressed code embedding \(V\) and
singlet code projector \(E\). Let \(b\) be the blank strict input word and let
\(\beta\) be its native four-word written column, including the signed
amplitudes, collar labels and electric shifts. Both have norm one and their
blank/written supports are orthogonal. Define

\[
J_b=I-(b-\beta)(b-\beta)^\dagger.
\]

Because \(\|b-\beta\|^2=2\), this reflection is self-adjoint and satisfies
\(J_b^2=I\), \(J_b b=\beta\) and \(J_b\beta=b\). It differs from the identity
on exactly **five basis words**: the blank input and its four native output
words. It is the identity on their orthogonal complement. No other 48 material
input columns are needed to define or execute this echo.
The reflection remains a specified private coherent operation derived from
that column; the primary repair's forward column alone does not assert that
the kernel already executes the inverse or the full reflection.

Let \(N_a\) count the load at one named endpoint. Its original strict input
load is \(n_a\in\{0,2\}\). For comparison, the full joined-write echo \(J\)
satisfies \(J_bV=JV\), but the following experiment uses the smaller \(J_b\).

**Theorem 3.** On this existing source bay,

\[
J_b N_a J_b V=V[I+(n_a-1)E],
\tag{12}
\]

and, for every complex \(z\),

\[
J_b z^{N_a}J_b V=V[z^{n_a}E+z(I-E)].
\tag{13}
\]

*Proof.* The source echo maps the written singlet back to its original blank
strict input, whose local load is \(n_a\). The orthogonal written triplet
remains in the written complement, where that endpoint's load is one. Thus
the load projectors for zero, one and two intertwine with respectively the
indicated code projectors. Equation (13) follows coefficient by coefficient,
and (12) follows by weighting those same projectors by load. No code leakage
is discarded. The independent Python audit constructs \(\beta\) directly from
the exported native strict repair terms and \(J_b\) from that column alone. It
checks the involution, exactly five active words, identity on their complement,
and all three polynomial coefficients in 12 orientation/flux/endpoint cases.
It additionally reconstructs \(W,J,V\) from the joined columns to check
\(J_bV=JV\); that comparison does not add those columns to the operative
apparatus requirements. ∎

All local baseline charges on this strict bay are integers. Consequently a
candidate local electric pulse

\[
U_t=\exp[-2\pi i(Q_{0,a}+tN_a)]
\]

reduces on this bay to \(z^{N_a}\), with \(z=e^{-2\pi i t}\). Its echo is

\[
J_b U_t J_b V
=e^{-2\pi i t} V\exp[-2\pi i t(n_a-1)E].
\tag{14}
\]

Prepare either flux eigeninput, apply this echoed candidate pulse and read
flux again. The complete two-outcome probability of the same label is

\[
p_{\rm same}=\cos^2(\pi t).
\tag{15}
\]

It is one at \(t=0\) and zero at \(t=1/2\). At the half offset the exact full
map satisfies \(J_b(-1)^{N_a}J_bV=-VX\), where \(X\) is the existing booked
exchange on the code. Preparing the flux eigeninput by reading the source
singlet retains both preparation outcomes; (15) holds on either conditional
branch, so no successful branch needs to be postselected.

This is a genuine difference from applying a phase on the fixed one-load
code. The echo makes the comparison coherently visit unequal local loads.
It removes the lack of a finite discriminator; it does not remove the need to
identify the applied pulse. The pulse in (14) must actually be generated by
the same measured electric charge, with its reference and period retained.
A numerical phase dial set to the right-hand side verifies the detector and
its conditional theorem, not that physical premise.

Equation (14) concerns an inserted candidate phase on the existing
\(q_0\)-dressed bay. It is not a claim that replacing the entire electric lift
by \(W_t\), including its Gauss sector and fixed-reference flux flag, leaves
that bay unchanged. It is also periodic in \(t\): every integer offset aliases
with zero. The independent current regression in section 2 distinguishes
those integer alternatives. The strict bay has no coloured coordinates, so
this echo does not identify the independent parameter \(c\).

## 6. What compact topology would and would not supply

Suppose an independently established phase action on the same colourless sector
is a genuine representation of the compact group \(U(1)\), with parameter
\(\theta\sim\theta+2\pi\), and its generator is the boundary-measured charge.
On a sharp charge sector, single-valuedness requires

\[
e^{2\pi i q}=1,\qquad q\in\mathbb Z.
\]

The character's winding is that integer. Complete outcome readers therefore
cannot return a half charge on that domain. The existence of a measured
primitive unit, plus the equality of the compact generator with the cut
reading, supplies the normalization. The equality is a substantive
same-source hypothesis, not a definition to insert after seeing the result.

Even this compactness condition does not determine every stock's assignment.
In the calibrated one-offset family \(q_0+tN\), every integer \(t\) preserves
integer weak charges and the same primitive thirds lattice for the full stock
space. The charge vectors for \(t=0\) and \(t=1\) are different, both have
primitive gcd one in thirds, and both obey the colourless \(2\pi\) periodicity.
An independent current comparison such as (8) is still needed to select which
member the source implements.

One can instead add tracelessness on the five single-load levels. In the
one-offset family its trace is \(5t\), so that additional condition selects
\(t=0\). But material conservation does not enforce tracelessness: the load
generator itself is conserved. In the full two-parameter family tracelessness
is only \(3c+2t-1=0\) and leaves one parameter. It cannot be silently presented
as the missing native selector.

## Acceptance consequence

This audit establishes a complete classification of what the material write
actually constrains, a minimal full-rank current protocol, exact held-source
verification, and an existing-echo detector that separates a half offset from
zero with probability one under its stated electric-pulse premise. It also
distinguishes offset-blind fixed-load phase records from reference-sensitive
charge records. It sharpens the remaining task:

1. Retain or acquire the independent unequal-load current/reference comparison
   on the same excitation, with complete reciprocity and refusal records.
2. Establish an actual compact character or topological invariant of that same
   admitted source, and prove that the boundary current reads its generator.

The current source replay completes the algebraic identification of the
implemented electric lift. The new echo theorem supplies a concrete complete
comparison for the previously missing load-offset response. Neither supplies
its independent native electric pulse or the compact/topological attachment
by itself, so the original integer-topological-charge criterion is not yet
promoted.
