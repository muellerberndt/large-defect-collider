# Charge offset, source echo, and the topological attachment

**Scope:** finite source algebra and complete observer-record laws on the declared work-bay code. The local electric phase in the positive test is a proposed physical operation. Its native implementation and compact normalization are not assumed to have been measured.

## 1. The charge family is not fixed by material conservation

The exact classification in [classification.md](classification.md) uses every nonzero native and joined-write coefficient. With vacancy zero, equal colour charges, and a unit weak charge gap, the assignments are

\[
q(c,t)=(0,c,c,c,t,t-1,2t-1).
\]

The order is vacancy, three colour singles, upper weak, lower weak, double. The registered table has \(c=1/3,t=0\). Independently fixing the colour-to-upper contrast \(c-t=1/3\) leaves

\[
q_t=q_0+tN,\qquad N=(0,1,1,1,1,1,2).
\]

This does not say that the registered electric law has free parameters. Its table is fixed. It says that material conservation alone does not derive that table. The four-current regression in the accompanying audit identifies the implemented electric lift, with 149 other terms reserved for checking it. The table is still the source of those writes.

## 2. Fixed-load phase records are offset-blind

**Proposition.** Let an invariant code have local load \(N=nI\), and let a proposed electric phase be \(U_t(\phi)=\exp[-i\phi(Q+tN)]\). For any finite untouched quantum reference and any density operator on the code and reference,

\[
(U_t\otimes I_R)\rho(U_t^*\otimes I_R)
=(U_0\otimes I_R)\rho(U_0^*\otimes I_R).
\]

*Proof.* On the code \(U_t=e^{-i\phi tn}U_0\), and the scalar cancels against its conjugate. This equality applies to subnormalized conditional operators as well as normalized preparations. For a complete adaptive experiment, use induction on the classical history. At a common history the same next operation is selected. Its complete outcome maps, including refusal, produce the same next subnormalized operators and recorded probabilities. Therefore every complete journal has the same law, even if the chosen phases and measurements depend on earlier records. No outcome is discarded. ∎

The strict pair has one load at each endpoint, so this proposition applies to electric phase gates restricted to that pair. It also applies with all correlations to an external reference retained. An untouched reference cannot make a common scalar phase observable. A coherently controlled implementation of a phase, or a visit to different local loads, is outside this restricted claim.

**The full electric lift is different.** A write under the alternative assignment has

\[
\Delta q_t=\Delta q_0+t\Delta N.
\]

Thirty native terms change their absolute current when \(t\ne0\): eight strict terms and 22 booked exchanges. The unchanged-incoming-flux predicate need not be the same either. This proposition does not claim equivalence of these complete electric laws, their raw labels, or a controlled field-energy response at a fixed reference. It concerns the specified fixed-load phase channels.

## 3. The existing source echo supplies a way to compare different local loads

Let \(V\) encode the two strict output words into the work bay. For its strict blank input \(b\) and written image \(\beta\), use

\[
J=I-(b-\beta)(b-\beta)^*.
\]

This symmetric involution exchanges \(b\) and \(\beta\) and fixes their orthogonal complement. It acts on only five words: one strict blank and the four nonzero native output words. The exact checks establish that its action on \(V\) equals the full joined-write echo. The operative detector therefore needs no other joined-write column or an extension to another matter code. The code matrices are

\[
P=\begin{pmatrix}1&0\\0&0\end{pmatrix},\quad
E=\frac12\begin{pmatrix}1&-1\\-1&1\end{pmatrix},\quad
S=I-2E=\begin{pmatrix}0&1\\1&0\end{pmatrix}.
\]

The native compiler gives \(FV=VP\), \(QV=VE\), and booked exchange \(S\). Here \(Q\) in the compiler's variable name denotes its **phase query**, not electric charge. In the equations below electric charge is written \(Q_a^{\rm el}\).

For endpoint \(a\), define \(N_a\) from the actual local stock loads in every blank and written basis word. Let \(n_{\rm in}\) be that endpoint's load in the strict source: zero or two.

**Echo theorem.** On the compiled strict code,

\[
JN_aJV=V\big[I+(n_{\rm in}-1)E\big],
\tag{1}
\]

with no component outside the code. In particular,

\[
J(-1)^{N_a}JV=-VS.
\tag{2}
\]

*Proof.* The singlet is the image of the strict blank input under the source write. The echo sends it back to that blank input, whose local load is \(n_{\rm in}\). The orthogonal triplet is orthogonal to the write image: the echo leaves it in the written sector, with one load at the endpoint. Thus the two orthogonal components of the code have echoed load eigenvalues \(n_{\rm in}\) and 1. Their projectors are \(E\) and \(I-E\). Equation (1) follows. The parity eigenvalues are +1 on the even blank input and −1 on the one-load triplet, giving \(2E-I=-S\). ∎

The scripts additionally check these full matrix identities exactly over \(\mathbb Q(\sqrt2)\), for both source orientations, each endpoint and incoming flux −3, 0, +3. The full joined-write echo supplies a second implementation, with exact equality on the code. Equality before projecting back checks zero leakage; a compressed expectation alone would not suffice. The integer-flux choices only label three sectors. In the source construction, changing the incoming flux translates all corresponding field labels and leaves these material/load identities unchanged.

### A conditional electric-phase detector on that same apparatus

The registered total-charge sector used by the bay has only integer local electric charges in units of \(e\). Suppose the observer can apply the **independently established** local operation

\[
D_t=\exp[-2\pi i(Q_a^{\rm el}/e+tN_a)]
\]

between the two echoes. At a full turn the registered charge part is identity. The echo theorem and functional calculus give

\[
JD_tJV=e^{-2\pi it}V\left[I-E+e^{-2\pi it(n_{\rm in}-1)}E\right].
\tag{3}
\]

There is no source-code leakage. The overall scalar is irrelevant to the recorded read, while the relative phase between \(E\) and \(I-E\) is accessible. It is compiled in the existing numerical runtime by `phase(state, 'phase', 2π*t*(n_in-1))`, whose convention is \(e^{-i\theta E}\).

For a flux eigenpreparation, the probability that the same observer records the original bit again is

\[
p_{\rm same}=\cos^2(\pi t),\qquad
p_{\rm changed}=\sin^2(\pi t).
\tag{4}
\]

For \(t=0\), the bit stays; for \(t=1/2\), it changes. The two complete two-outcome laws have total-variation distance one. Both launch bits obey this statement; the experiment must retain which bit was launched. Pooling opposite launches removes the distinction.

Publishing the phase query before the pulse removes coherence between \(E\) and \(I-E\). Each phase branch then has weight one half and each subsequent flux result has conditional probability one half. All four nonzero two-read histories have probability one quarter, independently of \(t\). Refusals remain explicit. The independent [full-bay check](echo_exact.mjs) executes the complete pointer/read/reset map for this control, instead of importing the compressed numerical evolution.

An added analyzer phase \(\alpha\) changes (4) to

\[
p_{\rm same}=\frac{1+\cos[2\pi t(n_{\rm in}-1)+\alpha]}{2}.
\]

The analyzer is an explicitly programmed control. It can resolve phase signs within the independently justified domain; it does not establish the physical unit.

**What the construction resolves.** The existing source echo already provides a coherent comparison of different local loads. A separate flavour or many-body register is unnecessary for this particular offset discriminator. What remains is implementation of \(D_t\) as the actual source electric phase with a phase reference whose meaning is established independently of the charge table. Programming (3) for a chosen \(t\) checks the detector and predicts what that coupling would record. It is not a measurement of \(t\).

**Aliases.** This full-turn comparison is periodic in \(t\) with period one. It distinguishes a half offset from zero, but cannot distinguish zero from an integer offset. More generally, for local integer loads and a finite menu \(\phi_j=2\pi a_j/b_j\), all offsets \(t+kL\) have the same phase gates when \(L\) is a common multiple of the denominators. A finite menu alone supplies no global uniqueness theorem for an unbounded offset. A source constraint, independently justified bounded domain, or another absolute-current comparison must do that work.

## 4. Why the pair's matrix-algebra topology does not supply electric charge

The compiled \(P\) and \(E\) generate \(M_2\): their off-diagonal products give its two matrix units. The native exchange obeys

\[
SPS^*=I-P.
\]

Consequently the two one-dimensional event projections are unitarily equivalent and have the same rank and \(K_0(M_2)\) class. Yet the endpoint's electric labels are 0 and −1. A local electric charge cannot be a function only of that unrestricted \(K_0\) class.

There is no contradiction for total pair charge: both words have total −1. That sector was already selected using the electric table. Nor does this rule out a relative invariant that retains a boundary and restricts the permitted operations; exchange moves charge across the local boundary. It rejects only the proposed attachment through the unrestricted pair matrix algebra.

The scalar-weight obstruction is also immediate. For every positive \(c\), the observable \(-ceP\) has the same nonzero spectral projector. Projector topology alone therefore does not distinguish a whole charge from a half charge. A charge observable need not itself be a projection; declaring \(P/2\) nonprojective does not exclude its eigenvalue as a sharp outcome.

## 5. A sufficient topological completion theorem

Let every admitted isolated daughter sector carry a continuous physical compact phase action with a fixed full period. Suppose its character on charge \(q\) is independently identified from the same source and cut records as

\[
\chi_q(e^{i\phi})=e^{i(q/e)\phi}.
\]

The requirement that this is a single-valued character of the physical circle gives

\[
e^{2\pi iq/e}=1\quad\Longrightarrow\quad q/e\in\mathbb Z.
\]

With conservation and the proven correspondence to each daughter cut, a whole isolated unit cannot produce two isolated half units. The integer is the character's winding. This is a finite-sector implication; the hypotheses must cover the daughter sectors actually admitted by the claim. Colour-charged objects require the appropriate global gauge quotient and its colour-singlet descent, rather than silently imposing a lepton period on quarks.

The circle theorem is established mathematics; the outstanding problem is its **same-source operational antecedent**. A channel that returns after one turn can hide a common scalar phase, so channel periodicity on a fixed-charge or fixed-load sector alone is insufficient. The echo test is useful precisely because it supplies a relative reference while keeping total load fixed. It does not by itself identify the physical circle, establish all daughter representations, or select the absolute electric assignment.

References: [Hatcher, Algebraic Topology, §1.1](https://pi.math.cornell.edu/~hatcher/AT/ATch1.pdf), for the circle winding group; [Tong, Line Operators in the Standard Model](https://arxiv.org/abs/1705.01853), for the distinction between gauge algebra and global gauge-group/charge-lattice data. The exact finite matrix arguments above are self-contained.
