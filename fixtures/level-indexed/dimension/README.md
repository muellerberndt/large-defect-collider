# Fixtures of the view `dimension`

The view (`docs/player/level-view-dimension.js`) settles three stored openings of the rule alone in the browser and reads
the unlabelled survey of run LIR-01-UNLABELLED-SURVEY from the books: five stations chosen by contact spacing from Ada,
the first payment of each, and for each pair of first payments the receipts that Ada and Bea both hold whose paid past
holds exactly that pair. It adds two supplied flat charts and the two-lane surface of the screen. The reader is
`docs/kernel/level-indexed/dimension.js`; its test is `node tools/level-view-dimension-test.mjs` (about 15 s,
`--quick` leaves out the region of size 202).

| File | What it holds | How it was made |
|---|---|---|
| `reference.json` | For the spheres of size 1 and 2 and the region of size 202: history fingerprint, payments, counts of homes, registers and journal entries, the five stations with their contact spacing, the common paid past of Ada's and Bea's last entries, the survey for the selections `spread`, `installed` and `oneBook` with the order of their events, the smallest flat chart and its check, the chart with three directions and its check, and the size of each receipt's paid past. For the sphere of size 1 also the two-lane surface, the payments along it and the twenty routes with the stations and homes shared by pairs with no common station. | `make_fixture.py` below, with the law's `survey.py`, `panels.py`, `audit.py` and `cover/check.py` |
| `make_fixture.py` | The script. It runs the law's code on copies of the law folder, asserts that every reading equals the stored record, and writes both files. | |
| `../../../docs/kernel/level-indexed/dimension-data.json` | What the browser loads: the stored openings of the two spheres (the region's opening is the `receipt` opening of `inputs.json`, checked equal to the archive), the stored history fingerprints and payments, and excerpts of the stored record (survey, order, smallest chart; for the sphere of size 1 also routes, surface and payments along it) that the view compares with its own reading. | the same command |

Sizes: `reference.json` 77,508 bytes (SHA-256 `b958f4ada4845438f2e61a2c88d5683efd4b2c9a3cb84b707438cd85d1f8efdc`),
`dimension-data.json` 30,525 bytes (SHA-256 `a4d2618331e51ea0928a35b39555a14f3e3a5cb2bb1733f317699f026d21d6bf`).

## The stored record

Release 20261227-lir-v1, run LIR-01-UNLABELLED-SURVEY:

| File | SHA-256 |
|---|---|
| `survey.json` | `5eedbb23fbb58200b9b2a11f59227d4fcb9bbbcb93dfba7f0440db2b833aa8d2` |
| `panels.json` | `ad53d82b9555b50b1e0c9e15c9455b09ec50c5dfca7ed72146478638ff4170b1` |
| `cover/check.json` | `6d9abfcc2fc8aed93c14f299c4d97ffef9d4b833ce0e59ca362f99e7868aeed7` |

The settled histories are the archives of runs LIR-01-WHOLE-L1 (`level-1.npz`, SHA-256
`af987a42fff62e3802e4d49f21fa6f4d2185b9fc235b2a8e14a14e894428e7b8`, history
`0bbd0a12e356702b140516fdab211fbdaa819a04e49470f061b447adc34cecdf`), LIR-01-WHOLE-L2 (`level-2.npz`,
`9da00f57365d9a40bfeda2d65591831aef61691a9c5c61a1667a4f13e0a4d538`, history
`77eb707e073ee3ba04910515f73ff23d8bfc1a23ac19638023fed297644937ae`) and LIR-01-PATCH-202 (`level-202.npz`,
`b81783560cee0154f47838b68f9b4a8678d6746aad420c6651a6dcdfcf896309`, history
`56171ebac86e7a99bd7ad1d63d3214215b310cddb545c73f982a0af6a6a02d3a`). The browser settles them again from their openings
and compares the history fingerprint.

## The law's files that were copied

All paths are relative to the folder of the law (`level_indexed_repair/`). The copies were byte-identical to the law's
files; nothing ran inside the law's folder.

| File | SHA-256 |
|---|---|
| `engine.py` | `8556f7eb821ded3f5ae9315a2356df92c6b233ef64a6307659cbf13b41c35995` |
| `opening.py` | `c48e65b8c43c83f45eac165fcc804ad80ce0328efb5ec7df00cc091e415ed198` |
| `screen.py` | `9af0c759ec5b0f0c66b99e3c7e288a2dda54fef8f0276452b9dda4c6a7429bed` |
| `ports.py` | `52a95feb6fe977943c6be29a00391f2d0466eb3bd76e5dcf1b7a5ae91e0332b7` |
| `three_phase.py` | `8985cf3ea616211e3f5563f49adc68cdfc0633dccb1daf9494b9d3a5371dae3c` |
| `rotor.c` | `b35930f58c5713ea880e2a0dbfd7ceec28d7c02daf172d32820dbe50765e46ba` |
| `service.c` | `4b136a4e788e76ac72e79664a755012de8744975756a2f3d9a2d50ab08e6f7b6` |
| `RULE.md` | `c95bc03e52aefd566e2ceba004718002e06f2b3f6294b4670e15aaee7876cceb` |
| `data/L202-321-equal-stock-original.npz` | `e5d72bb2418905261940c7cfcdf4a6c0548b8853fa45bbcbca634c82bbff833a` |
| `evidence/canonical/manifest.json` | `d87655fa536484fd69fcf528ffc9524c7f08d5472c1f995b616b392559659526` |
| `evidence/canonical/level-1.npz` | `af987a42fff62e3802e4d49f21fa6f4d2185b9fc235b2a8e14a14e894428e7b8` |
| `evidence/canonical/level-2.npz` | `9da00f57365d9a40bfeda2d65591831aef61691a9c5c61a1667a4f13e0a4d538` |
| `evidence/canonical/level-202.npz` | `b81783560cee0154f47838b68f9b4a8678d6746aad420c6651a6dcdfcf896309` |
| `evidence/canonical/level-202-mute-fifth.npz` | `4c828d767d5ce22ed21720d2fa8a9dcf771086e29e155720a760431fb1d421c1` |
| `experiments/current/unlabelled_survey/survey.py` | `376d83f74630cdda87049038306640ed4a1416e49545355eae192aa6b99006e0` |
| `experiments/current/unlabelled_survey/contacts.cpp` | `e7204fcdf90f420c2f00c25f5f9cb572327a9d88503cbcc1484809ccf141f350` |
| `experiments/current/unlabelled_survey/panels.py` | `ac934727bb418442c15d042bdcea94cb33c75c4c3f0e583ce37f4790a5a1106b` |
| `experiments/current/unlabelled_survey/audit.py` | `8748f5f37a409a78e7475723532d91c35244552e5d65140e99b43e70f98f9f87` |
| `experiments/current/unlabelled_survey/survey.json` | `5eedbb23fbb58200b9b2a11f59227d4fcb9bbbcb93dfba7f0440db2b833aa8d2` |
| `experiments/current/unlabelled_survey/panels.json` | `ad53d82b9555b50b1e0c9e15c9455b09ec50c5dfca7ed72146478638ff4170b1` |
| `experiments/current/unlabelled_survey/passage.json` | `8b0e37b59586083e03362fa56243928e5deb21c4975d4b9c0faccb2abb2a661f` |
| `experiments/current/unlabelled_survey/radar/common.json` | `f843dd09232b17d386ba1a31c0c6f85c93b4684b1c52f4aeae1e7cb4ccc5f969` |
| `experiments/current/unlabelled_survey/cover/check.py` | `234c4c1968224a6ac314572b933a663af42b0566b85b6736dcea149edd0d2352` |
| `experiments/current/unlabelled_survey/cover/check.json` | `6d9abfcc2fc8aed93c14f299c4d97ffef9d4b833ce0e59ca362f99e7868aeed7` |
| `experiments/current/persistence_control/readings.json` | `67436a68507db55f818bb6be6f636a3fd86e79b19f2d73aa40b4ab74801c2628` |
| `experiments/commands/vacancy/chart/pages/plane.py` | `b0dc5b548576767df9ead061dafcce322a85852a4a4ced17da6b9233c9b47acd` |

## Commands

With `LAW` a copy of the files above at their relative paths, `RECORD` the stored run folder
`runs/LIR-01-UNLABELLED-SURVEY` of the release and `CLONE` this repository (Python 3.13 with NumPy 2.3, a C and C++
compiler for the law's readers):

```sh
cd LAW
python3 -B experiments/current/unlabelled_survey/survey.py --verify      # stored survey: 10, 9 and 7 pairs
python3 -B experiments/current/unlabelled_survey/panels.py --verify      # smallest flat charts: 3, 2 and 2 directions
python3 -B experiments/current/unlabelled_survey/audit.py                # prefix closure of every paid past
python3 -B experiments/current/unlabelled_survey/cover/check.py --verify # two-lane surface 160/240/72, twenty routes
python3 -B CLONE/fixtures/level-indexed/dimension/make_fixture.py --law LAW --record RECORD \
  --inputs CLONE/docs/kernel/level-indexed/inputs.json \
  --fixture CLONE/fixtures/level-indexed/dimension/reference.json \
  --data CLONE/docs/kernel/level-indexed/dimension-data.json
node CLONE/tools/level-view-dimension-test.mjs
```

`make_fixture.py` stops on the first difference between a reading of the law's code and the stored record: the survey of
each archive (`survey.run`), the smallest charts (`panels.fit`), the history fingerprint and the stripped books
(`audit.Books`), the two-lane surface (`check.surface`), the payments along it (`check.route`) and the twenty routes
(`check.ten_paths`). The contact spacing of the stations, the common paid past, the size of each receipt's paid past
and the shared homes are computed in the script from `audit.Books` and the routes.

## What the test checks

`tools/level-view-dimension-test.mjs` settles each opening with the kernel of this repository and checks, against
`reference.json` and against the stored excerpts in `dimension-data.json`: the history fingerprint and the payments;
the counts; the stations and their spacing; the common paid past; the survey for three selections and the order of its
events; the paid past of every receipt; the smallest flat chart; every timelike and spacelike relation of the chart with
three directions that the view turns, checked once more apart from the reader; for the sphere of size 1 the routes, the
two-lane surface and the payments along it. It also checks the plane: the ten pairs cross in every labelling of the five
places of the drawing, every set of nine draws without a crossing, and the shown drawing has one crossing, 0·1 with
3·4. Finally the view's worker reads the same survey and the view's comparison with the stored record finds no
difference.
