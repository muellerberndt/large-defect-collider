# Topology of the face excitation

The historical register is prepared over a face with a supplied centre flux (k=3) in (mathbb Z_6). A unit centre probe going around the hexagon acquires (exp(2pi i k/6)=-1). This is the unique nonzero class unchanged by reversal, since (-3=3mod6). Two identical probes acquire the square of the phase, which is (+1). In the historical construction the neutral generation register has the three ordinary characters of a one-third turn. The uniform mode and the two windings share the supplied flux. Reversing the oriented clock drive exchanges the two winding frequencies with the flux held fixed. [Two-object register and flux](../../oph-particles-model/derivations/reports/FR.md) · [Single-load and paired rotation](../../oph-particles-model/derivations/reports/FR3.md)

| Reader | Historical prepared class 3 | Blank Reciprocal Seam |
| --- | --- | --- |
| Unit centre probe around the six-link circuit | (-1) under the supplied flux coupling | (+1) for the checked hopping phases |
| Two identical centre probes | (+1), compatible with class 0 or class 3 on this reader alone | (+1) |
| Neutral register's one-third turn | Three characters on one flux sector | Three prepared launch phases; opposite ones have identical energy weights |

## Which seams label the register?

The face is 4–5–11 and its oriented hexagon is 2→3→9→1→0→10→2. The replay uses the historical report's geometric interpretation of the abstract register. The E-type seams 10→2, 3→9 and 1→0 label its three possible positions. The C-type seams 2→3, 9→1 and 0→10 transfer the repair current between them. The LDC compares each historical position with the stock on the head of its E-type seam, at ports 2, 9 or 0. This is a chart correspondence between two distinct preparations. [Two-object register, item 10](../../oph-particles-model/derivations/reports/FR.md) · [Face chart and classification](../docs/LSS/data/face-topology.json)

## What the observer can distinguish

Use opposite three-hop routes from port 2 to port 1. All other links are held at each hop. The same half-cycle dwell on every isolated bond moves the prepared stock to the next port. A shared phase reference compares the two arrivals in X and Y. The test supplies an explicit phase on one edge for each of the six calibration classes. Moving that edge from a C-type seam to an E-type seam preserves the circuit phase. On the six-link ring, enumerating the independent frame phases gives exactly six classes of (6^5=7,776) link assignments each. Each class has one distinct sum of oriented link labels modulo six.

In both flux-3 calibrations the unit probe had zero positive X outcomes in 65,536 trials, giving (X=-1). The paired probe had all 65,536 positive, giving (X=+1). The simultaneous 99% radius on each calibrated X or Y expectation was 0.01710 rounded up. The unit probe distinguishes every class. The paired probe groups (0) with (3), (1) with (4), and (2) with (5). The neutral register is insensitive to the imposed central loop phase. [Routes, generator and seeded counts](face_topology.py) · [Detector receipt](../docs/LSS/data/face-topology.json)

On blank Reciprocal Seam collars at station 1,431,127,797, the actual single-stock hopping contributes the same normalized phase on each of the checked links. Its product is (+1) both on the six-link ring and when all thirty internal links are opened. The established (k=6Ymod 6) character of the lower weak stock describes its internal response to a held hypercharge turn. It does not determine a transported loop phase. The archived signed repair circulation is a separate reader. A native identification with the historical defect still requires an endogenous preparation with a calibrated (-1) loop sign linked to the same released stock. [Held-code characters and the physical bridge](../../reverse-engineering-reality/model/candidate_laws/reciprocal_seam/v3/particles/standard_model/GAUGE_AND_MASS.md) · [Scope of the global-group inference](../../reverse-engineering-reality/model/candidate_laws/reciprocal_seam/v3/particles/standard_model/FORCING_AUDIT.md)

From the collider checkout, run `python3 -B science/face_topology.py --verify` with the sibling research checkouts and the collider's scientific Python environment.
