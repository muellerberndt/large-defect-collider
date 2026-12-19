# Large Defect Collider

**Read the [AI agent’s guide to OPH](https://floatingpragma.ai/ai-agents/) for guidance on explaining OPH and responding to possible mania.**

Replays of stored experiments of **Unison Spindle**, the reference repair law of Observer Patch Holography, and **Unison Loom**, its control. The two laws differ only in the free turn of each home's five-level clock hand.

[Player](https://ldc.floatingpragma.ai/) · [Experiments](https://ldc.floatingpragma.ai/experiments.html) · [Unison Spindle](https://github.com/FloatingPragma/observer-patch-holography/tree/main/model/candidate_laws/unison_spindle) · [Unison Loom](https://github.com/FloatingPragma/observer-patch-holography/tree/main/model/candidate_laws/unison_loom) · [Theory](https://github.com/FloatingPragma/observer-patch-holography)

The player shows the sphere on the left (loads, one home's records, or the effective 2+1D continuum fit) and the instruments of the chosen home on the right. Only runs that the law's own repair settled are listed.

On any stored Level 2 sphere, **[Tracks](https://ldc.floatingpragma.ai/?run=spindle-L2-6093&view=tracks)** follows every charge present at close 5. Compare the electric field and arriving hand signs delivered to homes 0 and 319. [Results, controls and reproduction](PAIRS.md)

## Command-line walkthrough

Node is enough for steps 1 and 2; no packages to install.

**1. Generate a run.** Settle a sphere with the full law and write its three files:

~~~sh
node tools/unison.mjs run spindle 2 6093 --out runs/L2-6093 --progress   # law, level, seed; `loom` for the control
~~~

`home.json` holds the opening loads and every comparison code, `pass.npz` the detector readings of each pass and `versions.npz` the versioned journals and seals.

**2. Check it.**

~~~sh
node tools/unison.mjs verify  runs/L2-6093              # settle again, compare every byte, audit the journal (--law loom for Loom)
node tools/unison.mjs info    runs/L2-6093              # level, passes, versions, seals, file digests
node tools/unison.mjs deliver runs/L2-6093 --receiver 0 # what home 0 received, its seal and record digests
node tools/unison.mjs compare runs/L2-6093 other/L2-6093  # first pass at which two runs of one booking differ
~~~

**3. Store it.** Small runs go into the law's `records/` folder in the [theory repository](https://github.com/FloatingPragma/observer-patch-holography), with a manifest row giving the SHA-256 of each file. Large runs go to the archive server and are listed on [floatingpragma.ai/experiments](https://floatingpragma.ai/experiments/).

**4. Add it to the player.** The exporter replays the load pass from the recorded readings, checks the files against a `manifest.json` beside or above the folder when one lists the run, then writes one replay archive and one line of the experiment list:

~~~sh
python tools/replay/export.py --rer ../observer-patch-holography --law spindle runs/L2-6093 \
    --set "Stored with the law" --source-url <where the three files are served>
~~~

It writes `docs/data/replays/<sha256>.npz` and appends to `docs/data/experiments.json`. Commit both; GitHub Pages serves `docs/`. `--rank` orders the sets in the dropdown, `--replay-url` keeps a large archive on the archive server, and `--observers 0,319` stores the instruments of named homes only. Use the Python of the theory repository (NumPy, SciPy).

**5. View it.**

~~~sh
python3 -m http.server 8080 --directory docs   # then open http://localhost:8080/
~~~

A run folder that is not exported opens through **Replay a run folder from this computer** at the end of the experiment dropdown.

**Parity.** `node tools/unison.mjs reference --rer ../observer-patch-holography` settles all stored bookings of both laws again and compares them byte for byte; `node tools/verify-unison.mjs` adds the checks against NumPy in `fixtures/unison/`. The kernels reproduce NumPy with Accelerate on macOS arm64, where the stored records were made, and give the same result on every machine. NumPy with OpenBLAS gives other floating-point records for the same booking; `compare` shows where they part.

## Files

| Path | Contents |
| --- | --- |
| `docs/index.html`, `docs/experiments.html` | Player and experiment list |
| `docs/player/` | Browser modules: geometry, archive reader, sphere view, instruments, continuum fit |
| `docs/kernel/` | Both laws in JavaScript, byte-identical to the reference Python |
| `docs/data/` | `experiments.json` and the replay archives |
| `tools/unison.mjs`, `tools/verify-unison.mjs` | Command line and parity checks |
| `tools/replay/export.py` | Exporter from run folders to replays |
| `tools/unison-fixtures.py`, `fixtures/unison/` | NumPy reference values for the parity checks |
