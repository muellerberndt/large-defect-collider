# Do the strict repairs of the cut carry a spectrum? Method

Fixed on 15 December 2026, before any row of the archive was read for this question. Known beforehand: a simulation of the registered rules on 40 complete Level 8 spheres, made as an aid of the audit of `NOTE.md`, in which the variance-to-mean ratio of the number of formed homes rises from 1.33 in blocks of 4 homes to about 1.7 in blocks of 256 homes and stays there up to 65,536 homes. No statistic of the archive below had been computed.

## Question

The declared preparation draws every home independently, and the registered settlement lets one home repair with one neighbour. Is the number of strict repairs in a patch of the archived cut scattered like a sum of independent local events at every patch size, or does a correlation between distant patches add to it? Level 1: our tally of the homes' archived records. No observer holds these totals.

The question belongs to row 4 of the target table in `NOTE.md`. The primordial fluctuations of our universe are close to scale-invariant: every scale contributes nearly the same contrast. A map of independent local events is white: its contrast falls with the square root of the number of homes.

## Blocks and readings

The address of a home is its path through the triangular subdivisions, so the homes that share an address up to the last k digits are the 4^k descendants of one home of Level 202 − k. The address base of the cut is a multiple of 4^16. A block counts when all its 4^k homes report, which depends on the geometry alone.

- `N`, the number of homes in a block that a strict repair formed (row byte 2 equal to 2).
- `M`, the number of homes in a block that were prepared as a vacancy or a double (row byte 0 not equal to 1). The preparation draws them independently with probability 2/7.

Four complete sibling blocks of 4^k homes form one parent. The power at scale k is the mean over all complete parents of the variance between the four siblings (three degrees of freedom), divided by the mean count of a block:

    P_k = [ sum over parents of sum_i (N_i − mean_i)² / (3 · parents) ] / (mean of N_i).

For independent draws the powers of different scales are uncorrelated. The standard error of P_k comes from the scatter of the sums of squares over the parents. K is the largest k with at least ten complete parents.

## Criteria

- **B1, control.** For `M` the prediction is P_k = 1 − 2/7 = 5/7 at every scale. It holds if the chi-square over k = 1 … K has a p-value above 0.001. If it fails, the reader or the draw is at fault and no other reading is used.
- **B2, rules.** For `N` at k = 1 … 6 the archive is compared with 120 fresh complete Level 8 spheres settled by the registered rules. It agrees if the chi-square over the six differences has a p-value above 0.001.
- **B3, finite range.** A correlation of finite range changes the power in proportion to the edge of a block: P_k = P − c·2^(−k). The fit over k = 3 … K holds if its p-value is above 0.001.
- **B4, a scale-invariant part.** A contrast that is equal on every scale adds A·m_k, with m_k the mean count of a block. The fit of B3 with this third term gives A and its standard error. It is resolved only above three standard errors. Otherwise the bound is max(A, 0) + 2 standard errors on the variance of the contrast per scale.

## Readings fixed beforehand

- If B1 to B3 hold and A is not resolved: the strict repairs of the cut are scattered like independent local events at every block size read, as the registered rules give on independent draws, and no scale-invariant part is resolved.
- If B1 holds and B2 or B3 fails, or A is resolved: a correlation that the rules do not give on small spheres. It is traced before any conclusion.

Either way the reading says nothing about a sky until a record links patches of the screen with directions an observer reconstructs. The archive also cannot see a scale-invariant part smaller than its own bound. Both limits are stated with the result.
