# Which charge can both receivers still follow?

Retrospective comparison on all twelve paired Level 2 preparations already in the Collider. Each booking belongs to the original or clock-replica set and appears under both laws. The source recordings were made with the Accelerate reference profile. A match to this profile gives no byte guarantee for OpenBLAS archives.

## 1 · Preparation and identity

Match the manifest and all three source files, rerun both kernels through settlement, audit both receipts and independently unpack the complete deliveries to homes 0 and 319. Check each original contact at both ends. Compare all active fields and firing masks within each pair. Count the common electric record once. Spindle and Loom have different free turns and separate random streams for their hand signs.

Take **every** vacancy (−1) and double (+1) at close 5, in address order. Include those which never move. No choice uses later survival, estimated charge or hand answers. This cohort is conditional on reaching close 5. At an odd transfer follow the proposed charge from its old home to the new one. Respect the ordered contacts inside each origin write without assigning substep durations. End identity at the first like-charge meeting, even if neither moves. The two incoming identities can no longer be distinguished under the tag convention. An opposite-charge contact cancels the pair. The active stop censors further observation. An unchanged sign at the stop cannot establish free stability.

## 2a · Charge and clock

**Surface field.** Use the faceted two-band instrument of [Universes](https://github.com/muellerberndt/universes/blob/main/TRACKS.md), with observation beginning at close 5 for every member. On the corner graph, use the eight lowest nonconstant modes of the Laplacian with weights degree/6, averaged over each triangle. Choose a basis H whose seam differences W are orthonormal. The two measurement channels are the electric closing at n (home 0) and the next opening mean at n+1 (home 319), each projected on W. Both are available in either sealed delivery. The nominal independent Gaussian noise calibration gives covariance 3I in each channel, conditional on the selections made using the opening differences and load words.

Use every close from 5 up to, excluding, the terminal write. Split at the floor of the midpoint of those two boundaries. X is the displacement from the start in H. Z is total measured load displacement in H less the candidate sign times X. For each window regress the channel on X allowing a constant vector and one unknown gain on Z. After projecting those nuisance terms out of X, call the residual x. The estimate q is the inner product of x with the channel divided by ‖x‖². Its model standard error is √3/‖x‖. Report no estimate when the power vanishes. In each channel signed charge s must beat zero and −s by log likelihood ln 20 each. The two advantages are (s q − ½)/SE² and 2 s q/SE². Count a repeat only when both channels pass in the full interval and separately in both halves. The overlapping tests give descriptive thresholds. Paths sharing seams have correlated errors. This gives no survey-wide discovery probability.

**Travelling hand.** On the same paths, retain every net arrival at a different home that still carries its sign at the close. Exclude writes in which identification ends at a contact. Through write 52 or earlier active stop, use the [fixed arrival test](https://github.com/FloatingPragma/observer-patch-holography/blob/main/model/candidate_laws/unison_spindle/CLOCK_TRIAL.md). Forecast each plus probability before reading answers. Compare the incoming reset count to the receiving home's wait for the total turn, divided equally over the actual free operations. Keep the measured pulses, transfer order and analyser. Spindle uses π/6 and (3+√5)π/12 per turn, Loom uses 0 and π/6. Sum log likelihood ratios of the observed signs per law. Positive values favour the incoming count. Preserve ties and missing signs. A reset concerns one local readout. This test cannot establish that a clock continues through every meeting or that these counts measure proper time.

## 2b · Agreement

Each receiver reconstructs its own deliveries. Match origin address, one-based active write and contact order. The receipts include distinct seals on the receivers' own clocks. Playback is retrospective on these matched labels. Agreement on a proposed path supplies neither a physical range nor a common elapsed time. No mass, particle species or decay lifetime follows.

## Checks

Cross-check every contact path against a second enumeration, the projected transfers against the load changes, the two deliveries against each other and both arms against the prior whole-booking clock controls. Use known stationary, reversed and signed displacements to check the electric detector. Keep inconclusive and censored cases visible.

## What the twelve pairs showed

| Preparation | Starts | Lost identity | Cancelled | At stop | Clock arrivals | Spindle log gain | Loom log gain |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Four original pairs | 139 | 62 | 77 | 0 | 687 | 157.99 | 144.13 |
| Eight clock trial pairs | 266 | 184 | 81 | 1 | 1,177 | 227.78 | 288.75 |
| Total | 405 | 246 | 158 | 1 | 1,864 | 385.77 | 432.87 |

Of 405 starts, 341 moved. The electric test had an estimate on 294. One passed over the full interval. None passed in the full interval and both halves among 184 with three estimates. A failure at this resolution leaves the sign undecided. The clock scores include 1,456 arrivals with different waits. The other 408 have no leverage in this comparison. Both arms favour the incoming count in aggregate. This compares two prescribed clocks on previously studied recordings. It leaves other clock models open.

* [L2-6093, vacancy from 300](https://ldc.floatingpragma.ai/?run=spindle-L2-6093&view=tracks&track=300&t=23) moved 48 times. The estimates are −2.61 and −2.56, each ±0.82, on closes 5 through 35. Neither half independently resolved the sign on both channels. Identity became ambiguous at write 36.
* [L2-108093, double from 152](https://ldc.floatingpragma.ai/?run=loom-L2-108093&view=tracks&track=152&t=34) reached 200 after 43 moves. The archive ends at write 34. The estimates are +0.60 and +1.08, each ±0.90. Reaching the stop and passing the electric test select different paths here.

## Replay

In the player, choose a Level 2 booking and **Tracks**. Choose the address at close 5. Use Play, the arrows, the slider or the sign chart to move between writes. The outline ends at the last observed contact. The map shows the fitted longitudinal potential H times the projected reading, with the spatial mean removed. The drawing uses the player's round chart. The estimator uses the faceted surface. Select the closing channel of 0 or the next opening channel of 319. A stop has no next opening. The table and log scores cover the indicated intervals even when the cursor is earlier. Switching to the twin law keeps the same path and write.

[Download the compact comparison](docs/data/charge-paths.json). Each path entry gives the source write and destination for one move, with ties in contact order. Each clock row gives the write, incoming reset count, receiving wait, Spindle sign, Loom sign and the two log gains in that order. Zero-based home addresses and one-based active writes match the source. Only the chart basis and colour coefficients are rounded before export. The same basis rotation applied to both leaves the displayed potential unchanged up to rounding.

Use the Python environment of the [reference reader](https://github.com/FloatingPragma/observer-patch-holography/tree/948b6431786ea44440c48cedd56be35832d502db/model/candidate_laws/unison_spindle). Both the pinned source manifests and the player's compact lossless load and hand timelines are checked. The independent browser test requires Python Playwright and Chromium and uses a loopback server.

~~~sh
node tools/verify-unison.mjs --rer ../observer-patch-holography
python -B tools/replay/paths.py --rer ../observer-patch-holography --out docs/data/charge-paths.json
python3 -B tools/replay/check_paths.py
~~~
