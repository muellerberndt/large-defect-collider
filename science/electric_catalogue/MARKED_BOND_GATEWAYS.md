# What fixes the marked-bond line?

In the commissioned single-excitation exchange instrument, the held receivers see the same line at `(sqrt(5) - 1)/2` for every set of positive gateway weights on a fixed collar. The full phase and amplitude traces at the same receivers can change. This distinguishes the line selected by the local exchange spectrum from the rest of the transport response. [Receiver records](../../docs/LSS/data/marked-bond-gateway-weights.json)

## Matched comparison

Use the 13 source and birth-partner pairs in the [previous receiver panel](../../docs/LSS/data/marked-bond-receiver-controls.json) on the radius-3,000 camera of electric release `20261203-electric-seams-v1`. The native manifest SHA-256 is `4c394867bb29e6f11a783817708eb7e04e65405d9b2185c72eda04bb01a3bb47`. Keep the same compact source, marked local bond, phase reference and four held receiver readings at each site. On each three- and five-hop collar, compare the original exposed gateways, all strengths quartered, and an uneven set of positive strengths. The observable is the signed coefficient of the target line in the local complex quadratures. Compare the full quadratures at 0.25, 1, 2 and 8 in exchange exposure units. Those samples serve as a positive control for the gateway intervention.

Across all 26 collar comparisons, the maximum error between the independently diagonalized line and the weight-free prediction was below `1.8e-14` in amplitude norm. The quarter-strength arm changed the birth-partner trace by 0.378–0.389 at the most sensitive sampled exposure per comparison. The uneven arm also changed the trace on every collar. Direct evolution at the pilot agrees with the diagonalized quadratures. [Calculation and exact local check](marked_bond_gateway_weights.py)

Run the check from the LDC checkout with Node.js and Python with NumPy, SciPy and SymPy.

```sh
OPENBLAS_NUM_THREADS=1 python3 -B science/electric_catalogue/marked_bond_gateway_weights.py
```

## Finite implication for the receiver line

On a fixed collar, let `D` be the direct sum of the local 12-port exchange operators. Let `B` have one column per open gateway, with a positive and a negative entry at its two mouths. The exposure operator is `H = D + B W Bᵀ/2`, where the diagonal entries of `W` are positive. The held compact reference has local exchange eigenvalue 3 and vanishes at all mouths, so its reference phase is independent of `W`.

For the receiver line, put `E = (5 + sqrt(5))/2` and let `P` project onto the `E` eigenspace of `D`. On one cell the characteristic polynomial is `x (x-3)^5 (x²-5x+5)^3`. Evaluating the local projection on either mouth triple gives a three-by-three Gram matrix with exact determinant `1/160 + sqrt(5)/800`. The two triples account for all 10,210 camera rows. This implies that independent mouth amplitudes can be specified within the local eigenspace. Each used mouth belongs to one gateway, so `Bᵀ` maps the product eigenspace onto all gateway differences. Equivalently, `P B` has independent columns.

If `H v = E v`, projecting the equation with `P` gives `P B W Bᵀ v = 0`. Independence of the columns and the positive weights give `Bᵀ v = 0`, and then `D v = E v`. Conversely, any local `E` vector satisfying the gateway equalities remains an `E` vector of `H`. Thus the line projector is exactly `P - P B (Bᵀ P B)⁻¹ Bᵀ P`. Apply it to the marked launch and read its coefficient at the named port to get the signed prediction at `E - 3`.

Every contribution at this frequency has matching amplitudes at the two ends of each exposed gateway, so each gateway exchange term vanishes on that component. The projection still depends on which gateways are exposed. Closing the birth seam removes one equality, which accounts for the difference between changing a positive weight and removing a link. This conclusion concerns the line in this finite exchange instrument. A Higgs assignment still needs an independently identified neutral radial response and a calibrated change in other excitation gaps on the same vacuum.
