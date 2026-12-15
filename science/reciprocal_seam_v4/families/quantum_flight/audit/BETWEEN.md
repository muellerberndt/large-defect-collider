# The exchange between whole-number readings

Independent check of two estimates, 15 December 2026. Both concern one contact, its electric reading E and the quanta of the declared field. They are calculations about rules, and no record tests them yet.

## What is fixed, and what is not

On a tree the electric reading of a contact is a whole number of thirds of e, and the registered settings fix the exchange there. Next to closed faces the declared field spreads the reading: its variance in the vacuum is 5.28 on the Level 1 contact of [the first-contact test](https://github.com/FloatingPragma/observer-patch-holography/blob/49dc0212489fdb3c75a5d395019880a6c0f0b8cb/model/candidate_laws/reciprocal_seam_v4/openwave/joint_field/FIRST.md) and 7.89 on a fully linked sheet, a spread of 2.3 to 2.8. The exchange is needed at readings between whole numbers. [The published sampling proof](https://github.com/FloatingPragma/observer-patch-holography/blob/49dc0212489fdb3c75a5d395019880a6c0f0b8cb/model/candidate_laws/reciprocal_seam_v4/openwave/joint_field/bridge_sampling.md) shows that agreement at every whole number fixes it everywhere if one contact couples to the field by a bounded linear term, and gives a control rule that breaks that premise.

## What any other rule does

Write another rule as the registered exchange times a relative operation R(E). Let R be bounded and equal to one at every whole number. If R differs from one on any set of readings of positive size, it contains pushes exp(iλE) with |λ| ≥ π: otherwise R − 1 would be an entire function of type below π that vanishes at every whole number, and such a function is zero. One push of this kind shifts the flux of the two neighbouring faces by at least πκ. On the vacuum it leaves a coherent burst with a mean of λ² Var(E) quanta, at least 52 on the Level 1 contact and 77 on the sheet.

So the registered formula is the only continuation of its whole-number values that contains no such push. The whole-number values do not bound how often another rule pushes: exp(iε sin(πE) σ), with σ a matrix on the two words, agrees at all of them and pushes with an amplitude of the order ε. The control rule pushes with |λ| = 2π, 208 to 311 quanta at a time. It takes .13 of the probability of a lower that starts at one end, and .27 of the odd combination of the two words, at each exchange.

With finitely many settings the statement is approximate. Agreement on all whole numbers up to X leaves a difference that falls fast with X for rules of a lower bandwidth (`finite_set.py`). The six settings of one Level 1 contact do not suffice on their own.

**The comparison that decides it:** does one exchange next to a closed face ever put dozens of quanta into the field?

## If every reading were a whole number

Then the settings on trees would fix the exchange completely. The magnetic part of the face step would need a price that repeats every flux period 2πκ, which is a further assumption. The flux of a face could slip by one period. On a flat, fully linked sheet the action of one slip is π²κ⟨w^(−1/2)⟩ = 89.8, with w the eigenvalues of the face operator, and about 84 with the variance of the discrete count. The waves would then have a rest frequency of about 10⁻¹⁸ to 4 × 10⁻¹⁷ per count, which shows only beyond 10¹⁶ to 5 × 10¹⁷ face spacings. A Level 202 sphere measures 3 × 10⁶¹. This is the known behaviour of such a field in two space dimensions ([Polyakov 1977](https://doi.org/10.1016/0550-3213(77)90086-4), [Göpfert and Mack 1982](https://doi.org/10.1007/BF01961240)). Charged matter without a gap can prevent it ([Hermele and others 2004](https://doi.org/10.1103/PhysRevB.70.214437)). The declared field, whose readings are real numbers, has no such slip and no rest frequency.

## Not checked

The curvature of the sphere and its pentagons, the full prefactor of the slip (good to about a factor of ten), heating by the discrete count, and a link from this surface field to light in three space dimensions.
