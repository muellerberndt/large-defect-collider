# Fixture of the port demonstration

The view `docs/player/level-view-ports.js` computes every number it shows with
`docs/kernel/level-indexed/ports.js`. The test `tools/level-view-ports-test.mjs`
compares that kernel with the files here.

## Files

| File | What it holds | SHA-256 |
|---|---|---|
| `reference.json` | Output of the law's own code for the installed twelve-port response | `30d3cd28b306a87ae55e3b4b2609b4f4a0506ec43af3497c92e07c488d1a1903` |
| `make_fixture.py` | The generator of `reference.json` and of the page data | `8283ce9e65a9cd39443561f85f68643367667a33a19e986d0d792643a6d504bb` |

The generator also writes `docs/kernel/level-indexed/ports-data.json`
(SHA-256 `5a68ab3eec70b236e30826d686fbdefd02ac6920f0ef9638dd9233b59910ded8`): the
stored records of the law that the page shows beside its own results.

## How they were made

Nothing ran inside the law folder. Byte-identical copies of the source files
were placed in a scratch folder in the layout of the law folder `LAW` (the
folder of the repair law's reference program, which is not public), with
`make_fixture.py` beside `ports.py`:

    ports.py  screen.py  engine.py  opening.py  three_phase.py  reference.py  payments.py
    experiments/spectrometer/symmetry/read.py
    experiments/spectrometer/symmetry/receipt.json
    verification.json            (copy of evidence/verification.json)

    python3 -B make_fixture.py reference.json verification.json ports-data.json

Interpreter: Python 3.13.7 with NumPy 2.3.5 and SciPy 1.16.3. The engine is
imported by `read.py` and never run; no C code is compiled.

## Source files and their digests

| Source file of the law | SHA-256 |
|---|---|
| `ports.py` | `52a95feb6fe977943c6be29a00391f2d0466eb3bd76e5dcf1b7a5ae91e0332b7` |
| `screen.py` | `9af0c759ec5b0f0c66b99e3c7e288a2dda54fef8f0276452b9dda4c6a7429bed` |
| `evidence/verification.json` | `c1e80bbf527f3954b36a3b2cff3a25679aa5d3166a52f855a3900ad9ea889a8d` |
| `experiments/spectrometer/symmetry/read.py` | `a9473b1919782516909fef4b2417d6e01a090b410c8618db99007c46e2e871bc` |
| `experiments/spectrometer/symmetry/receipt.json` | `00b243737ce056de1e16b02dfb4a95c3e7dbf1f01866f38acf21274961eb035a` |
| `engine.py` (imported only) | `8556f7eb821ded3f5ae9315a2356df92c6b233ef64a6307659cbf13b41c35995` |
| `opening.py` (imported only) | `c48e65b8c43c83f45eac165fcc804ad80ce0328efb5ec7df00cc091e415ed198` |
| `three_phase.py` (imported only) | `8985cf3ea616211e3f5563f49adc68cdfc0633dccb1daf9494b9d3a5371dae3c` |
| `reference.py` (imported only) | `41eed5cd1a7036f1adc47a6e37cd1306b5929022ab60983185ea6246075d287d` |
| `payments.py` (imported only) | `e6512b80312c5e7e739ffdbdcd3d0b985e13539172cd2e6cbc2830ba44d8aa2d` |

## What `reference.json` holds

| Key | Made by | Content |
|---|---|---|
| `run` | `ports.run()` | The six results of the law's check |
| `stored` | `evidence/verification.json`, entry `structural.installed` | The stored record; the generator asserts `run == stored` |
| `constants` | module constants of `ports.py` and `screen.py` | Faces, port numbering, opposite ports, gateways, rings |
| `A`, `B` | `ports.A`, `ports.B` | The two integer parts of the twelve 13 by 13 responses |
| `skew` | the expression of `ports.run()` | Skew symmetry of both parts |
| `ranks` | `ports._rank_bound` | Full span, gateways, the control, prefixes, each response removed, each of the 132 replacements, each of the 66 pairs |
| `brackets` | the expressions of `ports._check_brackets` | Both integer coefficients of all 144 brackets and the combination each equals |
| `turns` | the expressions of `ports._check_turns` | The twelve one-fifth turns, the growth of the set, the sixty turns, the sixty oriented face positions |
| `numeric` | `ports.response`, `scipy.linalg.expm` | A response for fixed strengths, two unit responses, and the distance of each one-fifth pulse from its turn |
| `drawing` | `screen._icosahedron_points` | Angles between ports and face orientations, for the drawing only |
| `algebra` | `read.sectors`, `read.bracket_ranks`, `read.controls` | The split 1 + 3 + 8 with its integer projectors, the span reached by brackets; the generator asserts equality with the stored `receipt.json` |

The exponential in `numeric` and the mirror control of the test are additions
of the demonstration. The law's check verifies the algebraic identity behind
the pulse and states the exposure in its notes.
