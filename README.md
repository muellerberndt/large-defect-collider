# Large Defect Collider

**Unison Spindle is the reference candidate for the repair law of Observer Patch Holography, and Unison Loom is its control; the two differ only in the free turn of each home's five-level clock hand.** Both belong to the Unison family, our leading candidate family. Other laws are under investigation; the final law, the one that unifies the theory and discharges all premises, has not been found. The Collider replays stored experiments that the law's own repair settled and shows what the homes on them record.

[Open the Collider](https://ldc.floatingpragma.ai/) · [Experiments](https://ldc.floatingpragma.ai/experiments.html) · [Manual](https://ldc.floatingpragma.ai/help.html) · [Unison Spindle](https://github.com/FloatingPragma/observer-patch-holography/tree/main/model/candidate_laws/unison_spindle) · [Unison Loom](https://github.com/FloatingPragma/observer-patch-holography/tree/main/model/candidate_laws/unison_loom) · [The theory](https://github.com/FloatingPragma/observer-patch-holography)

## What the site shows

| View | What it shows | Where it comes from |
| --- | --- | --- |
| [Player](https://ldc.floatingpragma.ai/), left, **Loads** | The load of every home after each write, until the repair stops, then the delivery writes and the seals | The comparison codes every home committed, in `home.json`. A census of the replay, which no single observer holds |
| Left, **Home's records** | What the chosen home holds at its own write: the records of every home within as many contacts | The same codes, delivered one contact per write; the seals in `versions.npz` |
| Left, **Continuum 2+1D** | A least-squares fit of real spherical harmonics of degree at most 6 (3 on Level 1, 1 on Level 0) to one channel of the loop reports of each write | The loop reports in `pass.npz`, which every receiver holds after delivery. An effective 2+1D description, not the state of the law. A 3+1D holographic decoding is not shown: it is not fully achieved under Spindle |
| Right, instruments | For the chosen home: its load, the two comparator readings and the closing electric reading on each of its seams, the four loop-report channels at each of its corners, its hand signs; a census of vacancies, doubles, strict repairs and the stop word | `pass.npz`, `versions.npz` and `home.json` |
| [Experiments](https://ldc.floatingpragma.ai/experiments.html) | Every stored experiment with its replay, its source files and the commands that repeat it | `docs/data/experiments.json` |

## The rule for this site

Only runs that the law's own repair settled, and every reading taken from the records the homes committed. The census views are labelled as censuses. The exporter replays the load pass from the recorded comparator readings and checks the source files against the SHA-256 listed in the law's manifest before it writes a replay.

## Data

The stored runs of both laws: four Level 1 and four Level 2 bookings in `model/candidate_laws/unison_spindle/records/` and `unison_loom/records/` of the theory repository, and the eight Level 2 bookings of the clock trial in their `clock_replica/records/`. A Spindle run and a Loom run with the same seed have the same loads, readings and stop word; only the hand signs differ, and the two replays share one archive.

Each replay is two NumPy archives in `docs/data/replays/`, named by the SHA-256 of their contents: the loads (as differences between writes), the comparator, closing and loop readings (int16, to 0.001), the stop words, the seals and the continuum coefficients in the first; the hand signs in the second. `docs/data/experiments.json` has one line per experiment, with the SHA-256 of its three source files. To add a run, export its folder; the exporter writes the archives and the line:

~~~sh
../observer-patch-holography/.venv/bin/python tools/replay/export.py \
    --rer ../observer-patch-holography --law spindle path/to/L2-6093
~~~

`--set` names the group of runs, `--rank` orders the groups in the list, `--source-url` gives where the three files are served, and `--replay-url` puts the archives on the archive server for runs too large for this repository. Above about 6 MB of instruments the exporter stores the instruments of named observers only (`--observers`).

## Run locally

~~~sh
git clone https://github.com/muellerberndt/large-defect-collider.git
cd large-defect-collider
python3 -m http.server 8080 --directory docs
~~~

Open `http://localhost:8080/`. The pages need no build step. A run folder with `home.json`, `pass.npz` and `versions.npz` opens from your own computer through **Replay a run folder from this computer** at the end of the experiment list; the player then fits the continuum itself.

### Command line

The Unison Spindle and Unison Loom kernels in `docs/kernel/` also run under Node, with no packages to install. Spindle is the reference law and Loom its control; the two differ only in the free turn of the hand. Each kernel executes every operation of every pass of its law, and its records equal those of the reference Python byte for byte.

~~~sh
node tools/unison.mjs run spindle 3 6094 --out runs/l3 --progress   # settle the Level 3 sphere of seed 6094 and write home.json, pass.npz, versions.npz
node tools/unison.mjs verify runs/l3                                 # settle it again, compare every byte, audit the journal, deliver to homes 0 and n - 1
node tools/unison.mjs deliver runs/l3 --receiver 0                   # the receipt of home 0: its last arrival, its seal and the digests of its records
node tools/unison.mjs info runs/l3                                   # level, passes, consent words, versions, seals and file digests
node tools/unison.mjs compare runs/l3 other/l3                       # the first pass at which two runs of one booking differ
node tools/unison.mjs reference --rer ../reverse-engineering-reality # re-run the 32 stored bookings of both laws
node tools/verify-unison.mjs --rer ../reverse-engineering-reality    # parity checks against NumPy, then the 32 bookings with a parity table
~~~

`run` takes the law (`spindle` or `loom`), the level and the seed. `verify` runs the law named by `--law`, else the one the folder path names (`unison_loom` or `unison_spindle`), else Spindle; a Loom record verified as Spindle fails on its reads, since `home.json` and `pass.npz` are the same for both laws and `versions.npz` tells them apart. `reference` settles the eight bookings of `records/` and the eight of `clock_replica/records/` of each law in the theory repository again, compares the three files byte for byte and checks each manifest row (writes, strict repairs, reads, file digests and the receipts of homes 0 and n - 1). `verify-unison.mjs` adds the parity checks against NumPy 2.3.5 with Accelerate in `fixtures/unison/`, which `tools/unison-fixtures.py fixtures` writes with the Python of the theory repository on macOS arm64. Both find the theory repository through `--rer PATH`, the variable `OPH_RER` or a clone beside this one. A usage error exits with 2, a failed check with 1.

The kernels reproduce NumPy on macOS arm64 with Accelerate, where the stored records were made: they use only IEEE additions, multiplications, divisions and square roots, an exact fused multiply-add, Accelerate's order of operations in every matrix product and eigensolver step, and transcriptions of the platform libm. Their results are the same on every machine. NumPy on another platform (OpenBLAS, glibc libm) gives other floating-point records for the same booking; `compare` locates the first pass at which they part.

## Layout

| Path | Contents |
| --- | --- |
| `docs/index.html`, `docs/experiments.html`, `docs/help.html` | The player, the list of experiments and the manual |
| `docs/player/` | The browser modules: the screen geometry, the archive reader, the replay reader, the sphere view, the instrument traces, the continuum and the player |
| `docs/data/experiments.json`, `docs/data/replays/` | The list of experiments and their replays |
| `tools/replay/export.py` | The exporter from run folders to replays |
| `docs/kernel/` | Both laws in JavaScript: the sphere, the random draws, the seam links and their field, the five-level hands of Spindle and Loom, the versions and the delivery to receivers. Their records equal those of the reference Python byte for byte |
| `tools/unison.mjs`, `tools/verify-unison.mjs` | The command line (run, verify, deliver, compare) and the parity checks |
| `tools/unison-fixtures.py`, `fixtures/unison/` | The NumPy reference values that the parity checks compare with, and the script that writes them |
