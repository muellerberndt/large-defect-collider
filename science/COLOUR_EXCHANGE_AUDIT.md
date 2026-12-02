# Three colours on a blank-collar material graph

Every port starts at the same sharp load. Exactly three different internal colour stocks occupy distinct ports. Every other port carries the weak-upper background. The declared material graph has fixed symmetric real edge weights. Its licensed exchange generator is

\[
H=\tfrac12\sum_{e=uv}w_e(I-\operatorname{Swap}_{uv}).
\]

A controlled exchange clock can compare the phase picked up by such a preparation with a reference arm. A local reporter can also compare the three colours and their positions. The new audit checks which energy readings the given generator permits on the normalized colour singlet. The graph, edge weights and reference background are the same in the three-colour and one-colour comparisons. [Register of native phase-clock comparisons](../docs/LSS/data/colour-exchange.json)

## The measured preparation and the finite implication

At three occupied addresses, prepare the six assignments of red, green and blue with amplitudes given by the permutation sign divided by √6. Under a common colour rotation the antisymmetric tensor transforms by its determinant, so an SU(3) rotation fixes this internal word. In the direct simulator each site still has its own four-valued stock label.

Let \(h=L_w/2\) denote the weighted one-port graph Laplacian. On the six-term singlet, the action of one seam has three cases.

| Occupied ends of the seam | Native journal generator on the signed word | One-port contributions |
| --- | --- | --- |
| 0 | The swapped word agrees with its input | Zero |
| 1 | The occupied colour can move to the other end with the sign of its new order among the three positions | One diagonal entry and one allowed orbital hop |
| 2 | Reversing the two colours negates the singlet word, so the seam contributes \(w_e\) times that word | Two diagonal contributions of \(w_e/2\). Duplicate-site orbital terms vanish |

The Lean proof carries those cases out for arbitrary vertex identities, then sums them over any finite set of weighted edges. It proves that a determinant of three one-port eigenmodes is a native eigenmode at their summed energy. For a finite self-adjoint one-port generator, choose an orthonormal eigenbasis. The proof identifies the ordered wedges in its complete exterior basis with the concrete signed colour words and exhausts the native spectrum on that basis. Every singlet energy is an orbital sum \(\epsilon_i+\epsilon_j+\epsilon_k\), with \(i<j<k\), including degeneracies. The lowest energy is exactly \(\epsilon_0+\epsilon_1+\epsilon_2\). The binding shift relative to those independently antisymmetrized orbitals on the same graph is zero. [Finite edge, graph, Slater and spectral exhaustion proofs](colour_exchange_audit.lean) · [Mathlib exterior-power basis](https://github.com/leanprover-community/mathlib4/blob/v4.29.1/Mathlib/LinearAlgebra/ExteriorPower/Basis.lean) · [Mathlib finite spectral theorem](https://github.com/leanprover-community/mathlib4/blob/v4.29.1/Mathlib/Analysis/InnerProductSpace/Spectrum.lean)

## Independent checks

The reference producer builds the unprojected native matrix by swapping two bytes of each complete coloured site word. Separately, it applies the one-port Laplacian to each of three exterior factors and sorts the resulting orbital labels, retaining their permutation sign. For every column it compares all native coefficients as integers. This includes the components outside the signed preparation. Every one of 1,120,944 six-term columns agreed across 632 edge operators. The route survey authenticates all 18 material circuits on the Level 13 and Level 202 fixtures. Five additional fixed graphs check unequal, disconnected, nonconsecutive and signed-weight cases. [Producer](colour_exchange_audit.py) · [Exact classifications and measured residual bounds](../docs/LSS/data/colour-exchange-audit.json)

| Uniform material loop | Lowest three distinct one-port mode energies | Singlet floor in exchange units |
| --- | --- | ---: |
| 18 ports | 0, 0.060307379, 0.060307379 | 0.120614758 |
| 24 ports | 0, 0.034074174, 0.034074174 | 0.068148347 |
| 30 ports | 0, 0.021852399, 0.021852399 | 0.043704799 |

For three occupied positions 0, 2 and 4, exchanging positions 0 and 4 contributes energy 7 at edge weight 7 in the singlet. The fully symmetric internal preparation reads zero on that same edge. For a nonconsecutive 0→3 hop, the twice-energy transition coefficient is +7 because the hop passes the occupied position 2 in canonical order. An unsigned transition would give −7. The symmetric and unsigned controls identify which preparation and sign conventions the implication requires.

A nine-site test illustrates a spatial measurement. Prepare all three colours on the first three homes, then ask whether three local detectors would still find them there after 16 exchange-time units. The joint probability is 0.005974 on the uniform path and 0.934200 when the exit coupling is reduced to one sixteenth. At all 17 tested times the entire joint position distribution agrees with three independently propagated antisymmetrized orbitals to less than 10⁻¹⁰. This weak-exit preparation demonstrates a long-lived spatial cluster with zero additional binding shift. These numbers are predicted joint detector probabilities. [Joint position distributions](../docs/LSS/data/colour-exchange-audit.json)

The finite result concerns the three-colour singlet under the specified exchange generator. A negative binding shift requires an interaction or a sector outside this premise. A free-particle inertial response, chemical work to assemble a preparation, a physical hadron assignment and an SI rest energy each require their own observer measurements.

From the collider checkout, reproduce the measurements with `python3 science/colour_exchange_audit.py --verify`. Check the Lean proof from the pinned OPH Mathlib environment with `lake env lean ../../large-defect-collider/science/colour_exchange_audit.lean`.
