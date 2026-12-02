# What survives a thermal pulse or a briefly open native gate?

Reversing the order of two bath settings changes observers’ regional field-energy readings during the pulse. After both groups return to the original setting the contrast becomes small. Briefly opening a measured side gateway has a different consequence. Once that gateway recloses, the recovered cyclic sign word can differ permanently from its initial word on the closed six-station loop. The model associates permanence with a finite no-passing theorem on a closed loop and an identified sign-order measurement. [Watch a changed order freeze](../docs/LSS/campaign-chamber.html?trial=l202-bypass-wall-pulse-b1-r1&sweep=333) · [Cyclic-order theorem](cyclic_passing.lean)

## The real observing schedule

Nine separately launched cohorts ran on 2026-12-02 UTC. The scheduled interval was 225 wall seconds across a thirty-minute collection. Each checked cohort was written completely, synchronized to disk and linked to the previous compressed block’s SHA-256 receipt. Cohort 3 began **50.513 seconds after its originally booked start** after the acquisition writer recovered. It retained its prescribed seeds and model schedule. All later cohorts kept their originally booked UTC starts. Every actual wall beginning and completion is reported below. Simulation sweeps and wall time have separate clocks. [Acquisition manifest](../docs/LSS/data/thermal-chamber.json) · [Collector](../tools/thermal-chamber.mjs)

| Cohort | Booked UTC | Began UTC | Completed UTC | Start delay |
| ---: | --- | --- | --- | ---: |
| 1 | 12:51:34.684 | 12:51:34.708 | 12:51:35.667 | 0.024 s |
| 2 | 12:55:19.684 | 12:55:19.687 | 12:55:20.622 | 0.003 s |
| 3 | 12:59:04.684 | 12:59:55.197 | 12:59:56.112 | 50.513 s |
| 4 | 13:02:49.684 | 13:02:49.686 | 13:02:50.642 | 0.002 s |
| 5 | 13:06:34.684 | 13:06:34.687 | 13:06:35.671 | 0.003 s |
| 6 | 13:10:19.684 | 13:10:19.687 | 13:10:20.643 | 0.003 s |
| 7 | 13:14:04.684 | 13:14:04.686 | 13:14:05.632 | 0.002 s |
| 8 | 13:17:49.684 | 13:17:49.687 | 13:17:52.421 | 0.003 s |
| 9 | 13:21:34.684 | 13:21:34.687 | 13:21:36.184 | 0.003 s |

Each cohort contributes forty-eight independently seeded replicas on two actual Level 202 patches, with seven matched instrument settings per graph. The chamber acquired **6,048 distinct model preparations**, **32,514,048 trial proposals**, and **7,416,684 accepted hops**. Every trajectory contributed its initial register and 1,344 model sweeps of four directed-hop proposals. Separately compiled native Rust, driven by an independent Python scheduler, matched the Wasm observation outputs at **8,134,560 sweep snapshots** including every command, signed word, cumulative proposal outcomes and boundary crossing records. The receiver checks floating meter histories after declared eight-decimal journal quantization. Independently recomputed field residuals were at most 2.665e-15, bath energy balance residuals at most 1.279e-13 and the reflecting Poisson-solver residual at most 2.220e-15. [Native audit](../docs/LSS/data/thermal-chamber-native-audit.json) · [Independent CPU scheduler](chamber_native.py)

## How long bath history can be seen

The held-out branched patch is the ten-station, nine-gateway graph from Level 202 footprint 4707558648, centered at native station 1569186260. Each prepared plasma contains two positive and two negative code stocks. The grounded reflecting solution of the surveyed graph Laplacian gives the internal field energy $E=q^T L^+q/2$. Matched preparations start at inverse temperature 1. At sweep 192 they switch to 0.35 or 2.5. At 256 they exchange settings and at 320 they return to 1. The seven arms include an unchanged charged hold, matched passive signed dye and unsigned-gas controls. Each switch preserved the instantaneous energy. Accepted later hops carry independently recorded bath input or output. [Native branched patch](../docs/LSS/data/plasma-equilibrium/l202-disk.json) · [Replay the energy reversal](../docs/LSS/campaign-chamber.html?trial=l202-disk-wall-hot-cold-b1-r1&sweep=321)

The table gives the per-seed field-energy difference between hot-then-cold and cold-then-hot preparations. A complete enumeration propagates all finite configurations on the same actual graph, from the observed initial preparation frequencies, using the sampler’s uniform directed proposals and 32-bit midpoint Metropolis grid. Uncertainties come from the paired differences over independent seeds. Each seed contributes one observation at a given checkpoint. Intervals are pointwise approximate 95% normal intervals.

| Model sweep | Paired seeds | Measured orientation difference | One SE | Approx. 95% interval | Finite prediction |
| ---: | ---: | ---: | ---: | --- | ---: |
| 192 | 432 | +0.00000 | 0.00000 | +0.00000 to +0.00000 | +0.00000000 |
| 208 | 432 | +0.63657 | 0.04149 | +0.55526 to +0.71789 | +0.68434345 |
| 256 | 432 | +0.90162 | 0.04577 | +0.81191 to +0.99133 | +0.83066785 |
| 272 | 432 | -0.51852 | 0.04529 | -0.60728 to -0.42976 | -0.51847822 |
| 320 | 432 | -0.87269 | 0.04973 | -0.97016 to -0.77521 | -0.79606195 |
| 352 | 432 | -0.03472 | 0.03825 | -0.10970 to +0.04026 | -0.03721773 |
| 448 | 432 | -0.00579 | 0.02309 | -0.05104 to +0.03946 | -0.00253033 |
| 832 | 432 | -0.01389 | 0.01246 | -0.03831 to +0.01054 | -0.00001460 |
| 1344 | 432 | +0.00463 | 0.00401 | -0.00323 to +0.01248 | -0.00000002 |

Every passive-dye trajectory reproduced its entire held-bath signed-word history under the temperature pulse. Every unsigned trajectory reproduced its held-bath history. Matched passive sign labels left unsigned transport occupations unchanged. An individual pair of stochastic trajectories can retain a difference long after both thermometers return to their initial setting. These checkpoint intervals quantify which ensemble-scale contrasts this measurement can resolve. [Finite response and measurements](../docs/LSS/data/thermal-chamber-analysis.json)

## A side gate can freeze a different record

The seven-station patch comes from Level 202 footprint 4293383343, centered at 1431127786. It contains a six-gateway loop and one native side station. Each preparation starts with the side vacant. A guarded open arm opens at sweep 192 and requests closure from sweep 320 through 448, at the first measured vacant side. Closure forbids subsequent hops through that gateway. The field solver continues to use the original measured graph. When one of the four stocks is on the side, the observers lack a complete cycle word. Its outcome remains in the original denominator. Independent signed readers classify a full word as grouped or alternating up to cyclic rotation. [Native side gate](../docs/LSS/data/plasma-equilibrium/l202-bypass.json)

At sweep 1,344 the identified comparison is a complete visible word whose order differs from the same preparation’s initial order. The closed finite theorem preserves order under single-site exclusion hops on the cycle. Opening the side once admits a local passing sequence. The scheduled return reestablishes the theorem’s closed-gate premise on the newly observed word. The open control includes preparations whose four signs cannot all be read on the loop at the final checkpoint. The finite prediction conditions on the recorded initial words and uses the same occupancy-dependent closing rule. Intervals are pointwise 95% Wilson intervals.

| Instrument | Complete word at final checkpoint | Changed complete word | All-preparation fraction (95% interval) | Finite prediction |
| --- | ---: | ---: | ---: | ---: |
| Held closed, plasma | 432 / 432 | 0 | 0.0000 (0.0000–0.0088) | 0.00000 |
| Held open, plasma | 228 / 432 | 122 | 0.2824 (0.2420–0.3266) | 0.25719 |
| Opened and reclosed, plasma | 432 / 432 | 210 | 0.4861 (0.4393–0.5332) | 0.48621 |
| Held closed, passive signed dye | 432 / 432 | 0 | 0.0000 (0.0000–0.0088) | 0.00000 |
| Opened and reclosed, passive signed dye | 432 / 432 | 173 | 0.4005 (0.3553–0.4474) | 0.43346 |

Among 432 charged gate-pulse preparations, 337 changed visible sign order at least once. All 432 charged returns successfully reclosed between sweeps 320 and 385. Passive signed dye also reclosed 432 times, between sweeps 320 and 390. There were 0 observed request-window timeouts across all controls. No post-closure crossing or order change appeared. In the featured replay the route passed through the side gate 20 times and reclosed at sweep 332, retaining the changed order through sweep 1,344. [Changed-order replay](../docs/LSS/campaign-chamber.html?trial=l202-bypass-wall-pulse-b1-r1&sweep=333)

The two protocols read different forms of memory. A finite bath pulse leaves a decaying ensemble energy contrast. Returning a hopping guard to a closed cycle protects the newly recorded order on the theorem’s domain. These energies use graph-field units. The two experiments contribute no absolute rest-energy or SI mass reading for an identified freely propagating particle.

## Reproduce

From the collider checkout, verify the acquired book and the independently compiled native observer. The status command reports the recorded cohort totals. The chamber verifier checks the raw block checksums and reruns their model preparations. The plotting and native-review commands recompute the full released comparisons. The individual replay prints its actual schedule and sampled outputs. Adding the `--frames` flag emits the full 1,345-frame sequence.

```sh
node tools/thermal-chamber.mjs --status
node tools/thermal-chamber.mjs --verify
node tools/thermal-chamber-analysis.mjs --verify
python3 science/chamber_native.py --verify
node tools/thermal-chamber.mjs --trial l202-bypass-wall-pulse-b1-r1 --frames
```
