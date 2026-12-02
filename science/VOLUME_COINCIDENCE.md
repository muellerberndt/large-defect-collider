# Reading a native defect through two spatial windows

Two observers at the endpoints of a registered strict repair measure their own weak signs. Each sign gates a local source in the already calibrated spherical chart. Two other native observers detect the optical response in parked spatial windows. After their comparisons arrive, Observer 0 can infer the signed native endpoint correlation from the window clicks alone. A separately routed comparison of the two actual endpoint signs checks that inference. [Replay](../docs/LSS/campaign-volume-coincidence.html?board=l202&mode=strong&shot=1) · [Native weak target](VOLUME_NATIVE_MARKER.md) · [Spherical aperture and spatial-window registration](VOLUME_PAIR.md)

## Pair, calibration and transport

At Level 202 the target is catalogue footprint 4791453344, whose reciprocal stock-changing appointment occurred at rank 43 between 1597151117 and 1597151114. At Level 13 the construction uses the independently measured rank-33 work-reference contact between 11 and 10. The authoritative retained weak columns have collar-labelled entries [0, 1/2, −1/2, 0]. The simulator sums the separately projected probabilities for those columns. It checks normalization and both local sign expectations in every preparation. Different preparations can preserve each endpoint’s fair sign distribution while changing the joint comparison. A six-pulse drive uses the originally registered selected material mouth, 1 on Level 202 and 8 on Level 13. [Native formation and port audit](volume_marker.py) · [Coincidence acquisition](../docs/LSS/campaign-volume-coincidence-core.js)

The experiment includes an idle contact, a one-turn drive, a three-turn drive, a six-turn drive and a durable local Z reading before the X gates. Three further preparations use Z gates. For the durable copy, the slit observer records an actual local Z bit. The subsequent X-gated record is sampled from the dephased native pair. When the same station subsequently selects Z, its gate agrees with its durable bit. Each fresh replica emits its two optical signals only according to each endpoint’s own measured sign. No joined endpoint result precedes the local gates.

The experiment reproduces the corresponding variant of the registered spherical chart. It parks the two added windows at the chart’s measured near and far centers. The distance from each actual steered emission point to each measured center controls the optical response. The finite reader is linear in illumination over this registered intensity range. Each window has a fixed dark rate, a small leakage floor and a Gaussian spatial acceptance in chart units. Calibration uses both shutters closed, each alone and both open. An additional three-position lamp assay tests each window’s spatial response, with the intermediate displaced lamp held out. Registers preserve the four raw joint pointer counts for each shutter condition. Those counts independently test the product prediction for the two receivers’ conditioned noise. [Headless results and input digests](../docs/LSS/data/volume-coincidence.json)

Level 202’s near and far readers occupy native stations 1597150394 and 1597150842. Both source-to-window itineraries and both window-to-center return paths are enrolled, mutually acknowledged and independently audited. The two Level 13 window readers are 268435518 and 67108923. Their enrolled reports reach native Observer 0 at round 20. On Level 202 the receivers integrate in round 12. Observer 0 can compare both windows and both local gate reports by round 23. Fresh commissions use fresh relay slots. The archival service ranks anchor the original material appointments. For each selected exposure the replay retains the original strict words, booked local turn or durable read, both local emission decisions, illuminated window arrivals and returned outcomes. [Exact gateway and receiving-slot registrations](../docs/LSS/data/volume-pair-routes.json)

## Finite inference from the central records

Let the two binary shutters be A and B with fair individual marginals, and put C=E[(2A−1)(2B−1)]. Conditional on the shutters, the local readers have independent binary noise and click probabilities d+aA+bB and e+fA+gB. Their unconditional means are d+(a+b)/2 and e+(f+g)/2. Both means stay fixed when only C changes. The measured covariance satisfies

```text
4 Cov(near, far) = af + bg + C(ag + bf).
```

The four calibrated gains supply a positive interval for ag+bf. The two window means and coincidence rate therefore give an independent interval for C. The nonzero af+bg term matters because a given emitter can brighten both parked windows. Accordingly the normalized optical coincidence can exceed one even for uncorrelated native signs. The raw local sign comparison tests the inferred C on the same exposures. The proof requires the same native pair, calibrated local gate interface, fair local signs, linear window response on the tested inputs, independent conditioned receiver noise and an identifiable gain denominator. The simulator supplies these operations explicitly, and the independent controls test their records and uncertainty. [Finite covariance, inversion and marginal identities in Lean](volume_coincidence.lean)

Level 202 variant zero gives the following readings. Each preparation uses 65,536 tagged coincidences. The listed second-order cross-coincidence, g⁽²⁾, is the joint click rate divided by the product of the two measured single click rates for the same exposure ordinal.

| Native preparation | Near clicks | Far clicks | Joint clicks | Normalized coincidence | Inferred native sign product and interval |
| --- | ---: | ---: | ---: | ---: | --- |
| Idle, X gates | 31,553 | 32,281 | 5,784 | 0.372 | −0.992 [−1.193, −0.809] |
| One turn, X gates | 31,559 | 32,375 | 7,317 | 0.469 | −0.859 [−1.054, −0.683] |
| Three turns, X gates | 31,548 | 32,282 | 16,878 | 1.086 | −0.002 [−0.157, +0.150] |
| Durable Z copy, X gates | 31,548 | 32,282 | 16,878 | 1.086 | −0.002 [−0.157, +0.150] |
| Six turns, X gates | 31,528 | 32,307 | 28,025 | 1.803 | +0.992 [+0.807, +1.190] |
| Idle, six-turn or durable-copy preparation, Z gates | 31,553 | 32,281 | 5,784 | 0.372 | −0.992 [−1.193, −0.809] |

The conservative intervals can extend outside the physical product range [−1,1]. Matching streams on the three-turn and copied X controls give identical readings on this interface, even though the original local intervention differs. On the six-turn preparation, exchanging the two radial assignments while leaving the windows parked changes the two single click rates to 0.1153 and 0.1205. This spatial control uses the same native signs and detector draws. It verifies sensitivity to the measured chart placement.

## Campaign scope

The 16 Level 202 and eight Level 13 configurations produced 36,175,872 fresh pointer or paired target exposures. The previously registered spherical campaigns are reused for chart calibration and counted there. All 192 finite source-product intervals covered their target predictions. In 192/192 preparations the inferred optical product agreed with a separately transmitted comparison of the native signs. All 48 held two-shutter references, 48 held spatial lamp references and 96 conditioned receiver-noise comparisons passed. The two parked windows distinguished the changed range assignments in all 48 comparisons. Each of the 24 variants separated the idle, copied and six-turn normalized coincidence intervals. The largest single-window rate difference across that trio was 0.00789. Counting intervals use a simultaneous per-configuration 99% Hoeffding allowance on the named binary readings. [Release registry](../docs/LSS/data/volume-coincidence.json)

This is a measured transmission of sign-correlation information from an actual registered native repair into a specified observed-volume apparatus. It requires a commissioned local measurement and an external shutter on each native endpoint. Identifying a spontaneous native optical emission, an unprepared field or an inertial mass would require its own coupled observer records.

## Reproduce

```sh
node tools/volume-coincidence.mjs --board l202 --variant 0 --mode strong --shot 1
node tools/volume-coincidence.mjs --board l13 --variant 0 --mode copied --shot 11
node tools/volume-coincidence.mjs --all --verify
(cd ../reverse-engineering-reality/Lean && lake env lean ../../large-defect-collider/science/volume_coincidence.lean)
```
