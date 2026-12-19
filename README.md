# Large Defect Collider

**Unison Arc is the reference candidate for the repair law of Observer Patch Holography.** The Collider plays complete spheres that the law's own repair settled and shows what the native observers on them record. Unison Arc is the reference member of the Unison family of repair laws, our leading candidate family. In these laws observers reconstruct a quantum field in two space dimensions and one time from their own records, and a reconstruction of de Sitter space with gravity has been shown only conditionally. Other laws are under investigation. The final law, the one that unifies the theory and discharges all premises, has not been found.

[Open the Collider](https://ldc.floatingpragma.ai/) · [Experiments](https://ldc.floatingpragma.ai/experiments.html) · [Manual](https://ldc.floatingpragma.ai/help.html) · [The law](https://github.com/FloatingPragma/observer-patch-holography/tree/main/model/candidate_laws/unison/round_screen) · [The theory](https://github.com/FloatingPragma/observer-patch-holography)

## What the site shows

| View | What it shows | Where the readings come from |
| --- | --- | --- |
| [Native screen](https://ldc.floatingpragma.ai/) | The load of every home after each pass, until no vacancy and double remain together | The comparison codes that every home committed, in `home.json`. A census over all homes, which no single observer holds |
| [Observer records](https://ldc.floatingpragma.ai/?mode=observer) | What one named home has received by each of its own versions: the ball of homes within as many contacts | The same codes, delivered one contact per version |
| Rate readings | The rate readings on the three corners of each home, on a logarithmic scale | The meter columns of `pass.npz` |
| Field description | Five zonal profiles of the rate and closing-pin readings, one fitted frequency each, with the error on the writes held back | `result.json`, computed from the sealed inboxes of home 0 and the last home |
| [Experiments](https://ldc.floatingpragma.ai/experiments.html) | The twenty settled spheres with their files and checksums | The release manifest |

## The rule for this site

Only runs in which the law's own repair settled the sphere, and in which every field reading is computed from the records that named homes received on that settled sphere. The simulator state serves the census views and the audit, and it is never presented as a reading. Before playing a run the page checks the SHA-256 of the release manifest, of the run's home records and receiver result, and of the comparison stream.

## Data

Release `20261218-spectra-v1`: Levels 0 to 4, 20 to 5,120 homes, four seeds per level, each with one recorded impulse of 2¹⁸ at the first corner of home 0. Top manifest SHA-256 `a16924a79d171568b4d6d84876bbc6272068f22a7ab90d16cfe354e6851d75c8`, served from `https://dovybzrnzxfo1.cloudfront.net/local-replays/unison-arc/20261218-spectra-v1/`. [Data page](https://floatingpragma.ai/experiments/lss202-data.html)

## Run locally

~~~sh
git clone https://github.com/muellerberndt/large-defect-collider.git
cd large-defect-collider
python3 -m http.server 8080 --directory docs
~~~

Open `http://localhost:8080/`. The pages need no build step and read the runs from the public archive. A replay folder with `home.json` and `pass.npz` opens from your own computer through **Replay from this computer** in the run list.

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
| `docs/index.html`, `docs/experiments.html`, `docs/help.html` | The player, the list of runs and the manual |
| `docs/arc/` | The browser modules: the screen geometry, the record readers, the sphere view, the player and the field plots |
| `docs/arc/kernel/` | The law in JavaScript: the sphere, the random draws, the seam memories, the versions and the delivery to receivers. Its records equal those of the reference Python byte for byte |
| `tools/arc.mjs`, `tools/verify-arc.mjs` | The command line and the parity checks |
| `tools/arc-fixtures.py`, `fixtures/arc/` | The NumPy reference values that the parity checks compare with, and the script that writes them |
