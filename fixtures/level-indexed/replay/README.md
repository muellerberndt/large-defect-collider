# Fixture of the replay view

The view `docs/player/level-view-replay.js` replays a published history of the
rule alone in a worker (`docs/player/level-view-replay-worker.js`). Every number
it shows comes from `docs/kernel/level-indexed/replay.js`, which reads the
native archive, converts its opening for `docs/kernel/level-indexed/kernel.js`,
settles it and compares the result with the stored arrays. The test
`tools/level-view-replay-test.mjs` checks that code against the files here and
against the ten published archives.

## Files

| File | What it holds | SHA-256 |
|---|---|---|
| `manifest.json` | Byte copy of the manifest that the law's authors wrote for the ten native archives, which release `20261227-lir-v1` publishes with the same bytes and SHA-256 as the runs `LIR-01-WHOLE-L0` to `LIR-01-WHOLE-L5`, `LIR-01-WHOLE-L4-REVERSE-PRIORITY`, `LIR-01-WHOLE-L0-PLACEMENT-12`, `LIR-01-PATCH-202` and `LIR-01-PATCH-202-MUTE-FIFTH`: for each archive its file name, bytes, SHA-256, history fingerprint, settings, homes, payments, absorbed units, journal bytes and the credits of Ada and Bea | `d87655fa536484fd69fcf528ffc9524c7f08d5472c1f995b616b392559659526` |
| `journals.json.gz` | Journals and reports written by the law's own `engine.py` over the stored arrays of six archives | `66f8ed5bafcfdaede86273389a920551f7ce0ac8635b2308f9a6349bd8f99925` |
| `make_fixture.py` | The generator of `journals.json.gz` | `411f51b34c01e04fc8b6e7dbbe960a6953a77fccc80e809dd4c8906303aa46ac` |
| `receipt.json` | Receipt of the replay test of 27 December 2026: the result line and table of `tools/level-view-replay-test.mjs`, the ten archives it reproduced, and the browser check (nine runs replayed in Chromium, the run on the sphere of size 5 a download) | `1e36410cb7ce6c29813a79c72a734018221fda7e8567398308f1425fb6af71e4` |

With this README the folder holds 430 kB. The archives themselves (24.7 MB) are no part of the fixture: the
test reads them from a folder named on its command line, and checks each copy
against the bytes and SHA-256 of the manifest before it replays it.

The page data `docs/kernel/level-indexed/replay-data.json` (SHA-256
`3898147d9068c56562231950669e99d8db71dff976c97bfb441356febb609c04`) is written
from `manifest.json` alone:

    node tools/level-view-replay-test.mjs --write-data

It adds the run identifiers, the paths `runs/<RUN-ID>/<file>` of the release and
one rule: a run whose journal holds more than 64,000,000 bytes is listed as
download only. The test rewrites the data in memory and fails when the file
differs.

## How they were made

**`manifest.json`.** Copied byte for byte from the manifest that the law's
authors wrote for the ten native archives. The release holds the same archives,
and its own `manifest.json` names each with its run identifier. The test pins
the SHA-256 of the copy.

**`journals.json.gz`.** Nothing ran inside the law's folder. Byte-identical
copies of five source files of the law went into a scratch folder `LAWDIR`. The
ten archives, each checked against the bytes and SHA-256 of the manifest, went
into `ARCHIVEDIR` in the layout `runs/<RUN-ID>/<file>.npz`. Then:

    python3 -B make_fixture.py LAWDIR ARCHIVEDIR journals.json.gz

Interpreter: Python 3.13.7 with NumPy 2.3.5. No settlement runs and no C code is
compiled. For each archive the script builds the engine's `Opening` and a
`Settlement` from the stored arrays, asserts that `Settlement.fingerprint()`
equals the history the archive states, then writes `Settlement.report()` and
`Settlement.journal(h)` for these registers:

| Run | Archive | Journals kept |
|---|---|---|
| LIR-01-WHOLE-L0 | `level-0.npz` | all 38 working registers |
| LIR-01-WHOLE-L0-PLACEMENT-12 | `level-0-placement-12.npz` | Ada, Bea and the five sources |
| LIR-01-WHOLE-L1 | `level-1.npz` | Ada and Bea |
| LIR-01-PATCH-202 | `level-202.npz` | Ada and Bea |
| LIR-01-PATCH-202-MUTE-FIFTH | `level-202-mute-fifth.npz` | Ada |
| LIR-01-WHOLE-L4-REVERSE-PRIORITY | `level-4-reverse-priority.npz` | Ada |

The gzip header carries no time stamp, so the same inputs give the same bytes. A
second run of the command gave the SHA-256 above.

## Source files of the law and their digests

| Source file | SHA-256 | Role |
|---|---|---|
| `engine.py` | `8556f7eb821ded3f5ae9315a2356df92c6b233ef64a6307659cbf13b41c35995` | `Settlement.journal`, `report`, `fingerprint`; listed under `kernelSHA256` in the manifest |
| `opening.py` | `c48e65b8c43c83f45eac165fcc804ad80ce0328efb5ec7df00cc091e415ed198` | `Opening`; listed under `kernelSHA256` |
| `screen.py` | `9af0c759ec5b0f0c66b99e3c7e288a2dda54fef8f0276452b9dda4c6a7429bed` | imported by `opening.py`; listed under `kernelSHA256` |
| `ports.py` | `52a95feb6fe977943c6be29a00391f2d0466eb3bd76e5dcf1b7a5ae91e0332b7` | imported |
| `three_phase.py` | `8985cf3ea616211e3f5563f49adc68cdfc0633dccb1daf9494b9d3a5371dae3c` | imported |

`journals.json.gz` records the digests of all five under `sources`; the test
checks the first three against `kernelSHA256` of the manifest.

## The archives the test replays

Release `20261227-lir-v1`, format `level-indexed-repair-native-1`, law record
`level_indexed_repair/0.1`. Bytes, SHA-256 and history fingerprint are those of
`manifest.json`.

| Run | File | Bytes | SHA-256 | History fingerprint |
|---|---|---:|---|---|
| LIR-01-WHOLE-L0 | `level-0.npz` | 7,588 | `beebaca33b7e83e173c1ac3d2d65238400e3eb673bc47400d37a9c33320a433a` | `7c7bcb2c3af39047e2954f89a9333526c9fd3d0a3e9f409d702d1488e7275fa6` |
| LIR-01-WHOLE-L1 | `level-1.npz` | 26,273 | `af987a42fff62e3802e4d49f21fa6f4d2185b9fc235b2a8e14a14e894428e7b8` | `0bbd0a12e356702b140516fdab211fbdaa819a04e49470f061b447adc34cecdf` |
| LIR-01-WHOLE-L2 | `level-2.npz` | 260,764 | `9da00f57365d9a40bfeda2d65591831aef61691a9c5c61a1667a4f13e0a4d538` | `77eb707e073ee3ba04910515f73ff23d8bfc1a23ac19638023fed297644937ae` |
| LIR-01-WHOLE-L3 | `level-3.npz` | 829,319 | `e91777b5832c6a38e8510656ab763d2ad96d4531aa496ad323dedc69dec8581f` | `00085b58497917ba09aa7abf36f9e313f3908f5172b707af43556c2ba3f4acf1` |
| LIR-01-WHOLE-L4 | `level-4.npz` | 3,481,043 | `aff0ee290bd4186e22e765f1d256fa3226646dd068eb2f0f17b7198998dd9668` | `593329dc78781c4b948873abee5b3978971f849a7e719c2d76ef13654a839eab` |
| LIR-01-WHOLE-L5 | `level-5.npz` | 13,868,964 | `0dba87f410d54d299bb170ff973c389c962a1cb47f010a504be4d4591cc31ea1` | `c7d5c1912d7d52903c398f18e2ef00aa79164b3d9fee58013787224a86950398` |
| LIR-01-PATCH-202 | `level-202.npz` | 1,378,665 | `b81783560cee0154f47838b68f9b4a8678d6746aad420c6651a6dcdfcf896309` | `56171ebac86e7a99bd7ad1d63d3214215b310cddb545c73f982a0af6a6a02d3a` |
| LIR-01-PATCH-202-MUTE-FIFTH | `level-202-mute-fifth.npz` | 1,346,143 | `4c828d767d5ce22ed21720d2fa8a9dcf771086e29e155720a760431fb1d421c1` | `20f49d997d0fb609e2e3d8e41b62bca01b5a4d998574234615f443ee9678689a` |
| LIR-01-WHOLE-L4-REVERSE-PRIORITY | `level-4-reverse-priority.npz` | 3,480,923 | `d2279cf1b64c9b15146e92daa84cef80d9832325a79d657c46eff20df31ad5a5` | `867b5e2f30df045533b4760bf1dfa7013fd49426a4d35eebd798c59536cb9aee` |
| LIR-01-WHOLE-L0-PLACEMENT-12 | `level-0-placement-12.npz` | 7,655 | `8a27eac074bdc7de48a6b588a55e9e69640d016fb90dc077f393c1d2602bd894` | `a83ada8bff04e208cff622948dad709b4b398d8a52d51d49f0d095f0399387f4` |

## What the test checks

    node tools/level-view-replay-test.mjs DIR        # DIR holds runs/<RUN-ID>/<file>.npz

- Each of the ten archives, replayed in its own process: all 21 arrays of the
  fingerprint equal byte for byte; the recomputed fingerprint equals the stored
  and the listed one; file bytes and SHA-256 equal the manifest; homes,
  payments, absorbed units, journal bytes and the credits of Ada and Bea equal
  the manifest; every paired payment writes two journal entries and every
  absorbed unit one; the kernel settings equal the stored settings.
- The journal reader of `replay.js` equals `Settlement.journal` of `engine.py`
  entry by entry on every register in `journals.json.gz` (28,112 entries), and
  its witnesses and reader summaries equal `Settlement.report()`.
- The incremental SHA-256 equals `node:crypto` for odd sizes and chunkings.
- Controls that must fail: a changed credit, a changed journal byte inside a
  streamed member, a changed stated fingerprint, a flipped mute or priority
  setting, eleven archives the kernel cannot settle, a truncated and a cut
  archive, and a file whose digest differs from the listed one.
