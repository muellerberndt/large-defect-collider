# Weigh and kick the pair produced by a strict repair

A replay of the Level 202 strict forming pair gave **3.51025 [3.46770, 3.55281] units of exchange energy**. A recorded measurement of one endpoint lowered the mean to **2.99591 [2.95336, 3.03846]**. The symmetric preparation on the same ports gave **2.48877 [2.44622, 2.53132]**. All three had the identical incoming port histogram. The frozen sharp archive establishes the source and the booked service. The weak-upper background, opened contacts, phase pulses and readers specify the new experiment. [Three preparations](../docs/LSS/campaign-compact.html?trial=l202-4293383343-birth-5-open-birth-singlet-4) · [Receipts](../docs/LSS/data/birth-campaign.json)

## From a forming record to a relative work reading

In both sharp input orientations the registered double–vacancy write supplies a weak singlet on the original pair. The retained collar factors from the weak singlet. Prepare that source again at its two actual material mouths. Give every other material port a weak-upper stock and open homogeneous joined-seam exchange with blank collars. The sharp material load at each occupied port is one. Relative to the all-upper comparison this puts a single weak-down reading coherently on the two facing mouths. The signed weak reading used to track this component and the code charge assigned to each weak stock are separate detector conventions. [Strict write columns and material chart](ENCOUNTER_SWAP.md)

Each of the two occupied material mouths has five internal seam neighbours. Relative to the all-upper reference, each of those ten seams has an antisymmetric outcome with probability one quarter. The strict forming seam has probability one, the marked-end mixture one half, and the symmetric control zero. A local exchange reader converts an antisymmetric outcome into one exchange unit. Summing the outcomes of disjoint seam sets on independent replicas gives **3½, 3 and 2½ units**. Holding the shared seam removes its contribution and leaves 2½ for all three. The displayed readings are terminal energy surveys after evolution of a time-independent graph. An independent sparse-matrix calculation reproduces the three initial energies and checks the later port distributions. [Finite identity](birth_exchange.lean) · [Matrix and propagation audit](birth_exchange_audit.py)

In 864 preparations on six sources, all 864 energy intervals included the corresponding finite prediction. There were 288 matched triples with identical initial sharp histograms. The strict pair itself has energy variance **5/4 exchange units squared** on the open homogeneous graph. Its mean energy is positive while its component spreads. Its two initial gateway coordinates are orthogonal to both home compact sectors. Those sectors are invariant under the unaltered internal exchange. Across 14,155,776 source and partner projector surveys on the open or externally held graph, the two readers registered zero compact returns. Opening, weighting or holding an internal contact changes the relevant generator. [Archive preparation at sixty exposures](../docs/LSS/campaign-compact.html?trial=l202-4293383343-birth-5-open-birth-singlet-60)

## An independent measurement of impulse response

Give the incident stock in the receiving cell a relative phase of +k on one replica and −k on another. A calibrated witness on separate preparations reads both sine and cosine to estimate the applied relative phase. The transfer reader measures the two orientations of the forming seam current immediately after each pulse. On independent replicas a subsequent whole-cell survey counts charge in the receiver after a specified dwell. All three readings retain the same source, preparation, sign, gateway convention and clock. [Opposed-impulse replay](../docs/LSS/campaign-birth-recoil.html?trial=l202-4293383343-birth-kick-singlet-open-0.4-0.25)

Let s take the values −1, 0 or +1 for the strict singlet, the marked-end mixture and the symmetric control. The preparation with pulse k has mean exchange energy 3 − s cos(k)/2. The oriented current into the receiving cell is s sin(k)/2. These finite identities follow from the equal-load exchange and the two native mouth coordinates. Only the shared seam has support at both ends immediately after the pulse. Other seams across the receiving-cell boundary have no initial occupied amplitude. Opposed impulses therefore give a current difference of s sin(k). The exact initial slope is s/2. [Finite differential identities](birth_exchange.lean) · [Material engine and acquisition](../docs/LSS/birth-recoil.js)

On Level 202 footprint 4293383343 the reference read −0.39606 and +0.39949 radians for nominal ±0.4 impulses. Facing currents were +0.19437 and −0.19602. Their ratio of differences was **−2.03782 [−2.17772, −1.90552]** in phase per unit of native transfer current. A quarter exposure later the receiving cell counted **71,349 versus 59,140** arrivals in 131,072 surveys per arm. The same-kick symmetric control gave **+2.06595 [1.93283, 2.20673]**. All 108 coherent open-gate settings resolved the signed current response, and all 108 later surveys resolved the same direction independently. All 216 marked or held controls were compatible with zero current change. The intervals are simultaneous 99% bounds for the specified registers within each experiment. [Calibrated kick receipts](../docs/LSS/data/birth-recoil.json) · [Recorded-end control](../docs/LSS/campaign-birth-recoil.html?trial=l202-4293383343-birth-kick-marked-open-0.4-0.25)

The sign of this response follows the curvature of the prepared exchange energy. It has an independent check in the direction of charge transfer. The impulse calibration here is a relative phase across one named native gateway. The current is in native homogeneous exchange exposures. A freely recoiling Standard Model mass in kilograms still needs a mechanical momentum reader and a vacuum-referenced dispersion for that same stable tagged excitation.

## Reproduce

Run from the collider checkout.

```sh
node tools/birth-campaign.mjs --verify
python3 science/birth_exchange_audit.py --verify
node tools/birth-recoil.mjs --verify
node tools/birth-recoil.mjs --trial l202-4293383343-birth-kick-singlet-open-0.4-0.25
```
