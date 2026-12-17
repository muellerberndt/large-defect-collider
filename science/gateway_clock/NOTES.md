# Predicting a beam and a released marker from local clock readings

At each face a station compares the relative phase of two colours on copies stopped after one encounter. A second observer launches a signed plane pulse across the same standing radiation. A third measures the centre of a red packet after one undriven translation interval. Can the first observer predict both readings?

[The construction and records in RER](https://github.com/FloatingPragma/observer-patch-holography/tree/archive-2026-12-17/model/candidate_laws/reciprocal_seam/openwave/row_27/phase_source/stationary/radiation/optical_mass/gateway) specify the source, the port sequence, the draw and the independent replays. The records are calculated ensemble probabilities on a prepared triangular chart. They use no archived sphere data.

Run from the Collider checkout with NumPy and SciPy installed and RER alongside it.

~~~sh
p=../reverse-engineering-reality/model/candidate_laws/reciprocal_seam/openwave/row_27/phase_source/stationary/radiation/optical_mass/gateway
python3 -B -m science.gateway_clock.forecast "$p/clocks.json"
python3 -B -W error -m pytest -q science/gateway_clock science/standing_beam
~~~

[forecast.py](forecast.py) sees only the two local hand probabilities per address, the blank, the idle angle and the charge contrast. The clock loss fixes a signed impulse on each triangular bond and the susceptibility used by the [beam calculation](../standing_beam/NOTES.md). It predicts nine packet displacements and sixteen pairs of endpoint delays and turns. [gateway.py](gateway.py) independently averages both exits of the encounter. Its propagation check uses all output addresses and includes the loss of coherence.

The output is a slope per unit probability at one face and count. For a uniform draw divide by the number of eligible slots. The largest slab has 5,805,791. Preserve that normalization when comparing the nine releases. The charge contrast of four, the schedule and which of the three links addresses the hand are apparatus choices. Changing the last choice can reverse the calibrated time delay while leaving the beam unchanged. The simulation establishes a joint response in this apparatus. It leaves gravitational clock calibration open.
