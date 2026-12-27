# Fixture of the Hilbert-space demonstration

The view `docs/player/level-view-hilbert.js` computes every number it shows with
`docs/kernel/level-indexed/hilbert.js` from the records in
`docs/kernel/level-indexed/hilbert-data.json`. The test
`tools/level-view-hilbert-test.mjs` compares that kernel with the files here.
These records belong to the sketch form of the repair law, in which the
response of the optical comparator and of the sharp instrument are supplied.

## Files

| File | What it holds | SHA-256 |
|---|---|---|
| `reference.json` | Output of the sketch's own code for the readers the page ports | `aa2f37a54ba8124d8ebede27e6ea64b9ec278a4b39f6a6f8b4cf60028c8ca099` |
| `make_fixture.py` | The generator of `reference.json` and of the page data | `dec3d19689ac1e7781e1dafc11f2d3cf0278f9b8356587f7c01f53200dbfd060` |

The generator also writes `docs/kernel/level-indexed/hilbert-data.json`
(SHA-256 `7104cc2688e96ab2a3d3228f7162b56ecc4c9f85b77227168185c263c7ad97eb`):
the stored records of the sketch that the browser reads (the replies and
masks of every book, the click strings of the sharp instrument, editions and
hand stamps). It holds no result; the page computes every result from it.

## How they were made

Nothing ran inside the sketch's folder. Byte-identical copies of the sketch's
sources and of the inputs they read were placed in a scratch tree with the
layout of the research workspace (`WORKSPACE/SKETCH/` and the model package of
the research repository that the sketch imports), with `make_fixture.py` two
folders up. `SKETCH` stands for the folder of the sketch's reference program and `LAW` for that of the repair law; neither is public.

    cd py/WORKSPACE/SKETCH
    python3 -B ../../make_fixture.py reference.json hilbert-data.json

Interpreter: Python 3.13.7 with NumPy 2.3.5 and SymPy 1.14.0. The run takes
about 10 seconds. The generator

1. runs the sketch's own `quantum_reconstruction.generate()` and
   `journal_qubit.build()` and requires byte equality of their output with the
   stored `site/data/hilbert.js` and `site/data/journal_qubit.js`;
2. requires the digest of each raw journal that `build()` writes (one per
   Level 4, 5, 6, 7, 8 and 202) to equal the digest stored for it in
   `journal_qubit.js`;
3. writes the values of the sketch's pure functions and the grouped records.

On 27 December the generator ran twice on fresh copies; both outputs were
byte-identical.

## Source files and their digests

Sketch files (folder `SKETCH`):

| File | SHA-256 |
|---|---|
| `quantum_reconstruction.py` | `074e786996640892e27312720cc841f24eb4d441130a6541412bb4a4d2dcbe6f` |
| `journal_qubit.py` | `c5bb33f623613fa422490732fa7019274822ddacc0ed2c02d918cc5f3939cd9b` |
| `record_effects.py` | `b4943e3edd6275f270b11cd2f4700f51ddc723539ab6a9831119fd338ecb26f7` |
| `law.py` | `a2aa93a1314e2deaa1223d589eeb858866e64d69e43edbec49fe4953f5d1e340` |
| `modular_clocks.py` | `c264b41b0f11e18ba314b7b2284595e410d3e3466d7a32379adcd2831c50fc3f` |
| `late_observer.py` | `2c2d575a88d6335b616eb993ba9f405b4eb6d0970fa86117c0ce7a6c2caa77bb` |
| `site/data/hilbert.js` (stored output) | `7bacf65ce6063fe62fcc09bff24a6328825b36777bdbd2974a22d07363509d35` |
| `site/data/journal_qubit.js` (stored output) | `e3352c4eb84b4b25e0e64f3ee1c2a3c59a8cb0312aa0857b3bd5d7a2a6a819a4` |
| `site/data/modular_clocks.js` (stored output) | `18273861172d526a1c80e05acbd04deefbae60fed13d99b8155d6e05c17d7630` |
| `site/data/match_history.js` (stored output) | `65fff250ab806750e21e7e393908499adf0e41cd0fb23a4496cdc995f33c241a` |
| `fixed_screen_records/L4.json` | `297c10127e0e0f43534dd5c4e2e0d5b0788d23ddebb82f110a67bd2434089fdd` |
| `fixed_screen_records/L5.json` | `5d35ba4f5fdf404c357e5f003f78977c38905996dd5b2655032c94157a6f6339` |
| `fixed_screen_records/L6.json` | `441a8e1a5535055746548e1741d11b397b8813e411577213899d831f866e62ad` |
| `fixed_screen_records/L7.json` | `8077ad3772bf4bab1d52a0df54bb2aed7259844746bca6f52b6af59a0d102d74` |
| `fixed_screen_records/L8.json` | `2e7b003dcd74b9d2551ed0ad03e4ae4b9afd0aa5beeb3c8505885480ea676397` |
| `fixed_screen_records/L202.json` | `49649ad9d5e749093fb13ae5ed69fd3834881389a8d6bd6d0ead0b77a0c4deb9` |
| `JOURNAL_QUBIT.md` (notes) | `25f4cefc0903f835247d265ecff9ba9ff33dd467af2cef71c58927a03b12ecf4` |
| `MODULAR_CLOCKS.md` (notes) | `d1a51752cf9641cd6cbfe04e936023ff75ae70e5ee441b22ee8cbe9b96bdf97a` |
| `screen.py` (imported) | `00048640de24743f7a93cae92058e1f15ec27a67398dbe772c9f70d8823719af` |
| `field.py` (imported) | `f0a168d55b117a43bdb77602905f2d9078152dd373fa6682b0576772068b5c7b` |
| `geometry.py` (imported) | `63aa4b550eeafc15d8cc88ff6369cf0ac611d4e9435ed97a47a2d607112e6e61` |
| `fixed_screen.py` (imported) | `98169fb2f38c292f8d4cc0a9df9e02ddc0a68f90f44da09eeba8406fcf0ebf4b` |
| `ranging.py` (imported) | `7fcea7dd11009ab3390d9652bde905c712f83a06e3c102285802f680f1429c83` |
| `phase_ranging.py` (imported) | `523621c734821305df8c6176e86c4488d16674cae64696e86db42761de783b45` |
| `level_scaling.py` (imported) | `51927b681fb6dcbf6ac3a9d84bc7776b390c747a105997f9dbca02945a2bb841` |
| `mini_universe.py` (imported) | `6d999f292a0973488ddb5e409e71c98276d79e789f8175df5a24af792bd33668` |
| `late_levels.py` (imported) | `12c5259f40863f6d516e4f894d8e12bca26db2ca5ac0b35bb9002b9e8f8d7fb2` |
| `late_202_slice.py` (imported) | `1a8848e93b6c6cd2e084873ac7f302bf9595428880032a4a9f82ab42a742f76d` |
| `build_site_data.py` (imported) | `304e41543e633d2a45c758ce0bcf684eddc35da7fd6d6814e5b5f7cef3df2ce7` |

Model package of the research repository (folder `reverse-engineering-reality/model`), imported only:

| File | SHA-256 |
|---|---|
| The screen chart (`Screen`), byte-identical with `LAW/screen.py` | `9af0c759ec5b0f0c66b99e3c7e288a2dda54fef8f0276452b9dda4c6a7429bed` |
| `__init__.py` | `eff7e4cc748c51d89ef0dd1626dbe42a9bd453a2d6933eb26eb96cbc36113078` |
| `cosmology.py` | `3647de1533bc882fd2bf98ec625e755199300b83ee92a23218d6324776b1eb1e` |
| `candidate_laws/__init__.py` | `4d6cbe61ec4b45784f06532f8d06d5650e958fb8d74419f0f2ce42e246e0edd1` |
| `executable_model/__init__.py` | `1760be4d48742445a5b232928adab32f6edb9e99f8ed6ded45ada40d2f286d36` |
| `executable_model/carrier.py` | `327fc33189ff6242f7367f625a3f70d97167e79bd4f8a740266d7eb09e237bbd` |
| `executable_model/spherical_carrier.py` | `1b45698d7803ea6285eb7617a9c42ef01c029e3748483fbd0741a14802ec35dd` |
| `executable_model/symmetry.py` | `b3ae25ba62c4d60833a95ec7de5ad1cf0523fe0927634275cb41aca3bc5ce7ab` |

The two package files that hold the chart module of the archived model tree
(`archived_laws/__init__.py` and the package marker beside the chart) have the
digests `ab87f1fa2abbf04d209378037efdc95a2069456b12a04179340ab98c6726051d` and
`5a6afe95449fb92fd401158222d1a29d50244db0d6c17797bff464659e7094c3`.

Raw journals that `journal_qubit.build()` writes in the scratch tree (not kept
here; their digests equal the ones stored in `journal_qubit.js`):

| Level | SHA-256 |
|---|---|
| 4 | `b9efaa6d0023405eb3bb3a51f66422c8f2e44cbfdf755f74049ff0b4ee84891f` |
| 5 | `db1026edd9f08c406a964551a412dfea3626dd65873886e012e5a97024bd4373` |
| 6 | `9b2d1fda46515d6b50056617a6f5a5c2031fd177905c3633fed28d3ae027f336` |
| 7 | `4139e0ee8d77bd808d4644bee98f6679e48e56ed703ee2f703c3c3b4c051890b` |
| 8 | `8929fe4bad4b8ee9a0dac4acbe40eaa53c2d71b77921e4a17864815417c70df3` |
| 202 | `e6bb1dbdf1686b018e70247e9e4329aa68bbd9274f49821250c71b202a9bdc46` |

## What `reference.json` holds

| Key | Made by | Content |
|---|---|---|
| `sources`, `regenerated` | the generator | Digests above; both stored outputs regenerated byte for byte |
| `constants` | module constants | Settings H, V, M, Q, phase references, preparations with M⊥, test axes, 625 shots, levels, homes |
| `comparator` | `quantum_reconstruction.comparator_weight` | The supplied bright odds of all 96 settings, both comparators |
| `masks` | `quantum_reconstruction._draw_mask` | 713 masks of fresh exposures |
| `recover` | `quantum_reconstruction.recover`, `predict_bright` | Gram matrix, coordinates and predictions of both comparators |
| `damaged` | `recover` on changed tables | The four refusals with the sketch's messages |
| `reading` | `settle`, `read` | A delivered reply and five refusals |
| `sharp` | `record_effects.sharp_weight`, `journal_qubit.measurement` | The supplied sharp weights and the clicks of all 25 tickets |
| `forecastSharp`, `coordinates` | `journal_qubit.forecast_sharp`, `coordinates` | Sealed chances; amplitudes and sphere points |
| `screens` | the screen chart | Neighbour tables of Levels 0 to 3 |
| `level3` | stored `hilbert.js`, `collect` | The Level 3 lab: 1,280 homes, 250 books of 33 masks, Gram matrix, held-out and conjugate readings |
| `levels`, `summaries` | raw journals, stored `journal_qubit.js` | Every reply, click string, edition and hand stamp of Levels 4 to 8 and 202, and the sketch's own summary of each |
| `scope` | stored `journal_qubit.js` | The sketch's scope sentence |
| `clock`, `hand` | `law.MODULAR_STEP`, `modular_clocks.reference`, `capture`, `ticks_read` | Step of the modular flow, reference probes, hand stamps and two refusals |
| `turned` | the sketch's `Number` arithmetic on turned coordinates | The description turned with the hand: an addition of the demonstration, kept apart |

The description turned with the hand and the rank by elimination are
additions of the demonstration; the sketch states the rank by argument
(`G = C†C` with an identity pivot). The changed books of the page change one
reply by one exposure, as the sketch's damaged tables do.
