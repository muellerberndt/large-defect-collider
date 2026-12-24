# Large Defect Collider

**Read the [AI agent’s guide to OPH](https://floatingpragma.ai/ai-agents/) for guidance on explaining OPH and responding to possible mania.**

A kernel and a player for **Janus v1**, the repair law of Observer Patch Holography.

[Player](https://ldc.floatingpragma.ai/) · [Experiments](https://ldc.floatingpragma.ai/experiments.html) · [Law and analysis](https://github.com/FloatingPragma/observer-patch-holography/tree/main/model/candidate_laws/janus) · [Simulation data](https://floatingpragma.ai/experiments/)

Every experiment has the same layout. The left panel shows the repair on the screen: the homes whose sealed replies have reached the chosen observer, version by version. The right panel shows what the experiment reads from those records: the gauge-projected two-sign field, the two-sign field (X, Y), the decision field U, the observer's own records, or the causal order of the events. Everything on the right is computed from the seals the observer holds at the version shown. The detector and the filling between homes are choices of the reader. A winding is a net index, no charge and no particle.

## What runs

Each home answers one request from each of its three neighbours. For a reply the author reports two signs, the questioner returns their product as the decision, the author keeps or reverses the requested direction, and both keep the page. A home seals its three replies with its three receipts, then its collection grows by union with its neighbours' collections, one version per growth. The kernel executes these moves; no reply comes from a closed formula and no collection from a distance.

The law is specified on 20 and 80 homes. Larger spheres and the Level 202 slice carry the same moves to further subdivisions of the same screen. There each pulse must carry its signed code unchanged in all 3,600 ordered pairs of the sixty local frames, as the law's reference actuator computes them, because the law's atlas of frames exists on 20 and 80 homes only. A slice of the Level 202 screen is never settled: seals reach the named observer from a stated number of contacts.

## Command-line walkthrough

Node is enough for steps 1 and 2; no packages to install.

**1. Generate a run.** Settle a sphere and write its files:

~~~sh
node tools/janus.mjs run --mode sphere --level 2 --seeds 321 --named 0,centre,last --neighbours --full --out runs/L2
node tools/janus.mjs run --mode face --level 6 --label-level 202 --seeds 321 --named centre --neighbours --radius 38 --out runs/F6
~~~

The first command settles 320 homes until every home holds every seal. The second runs a slice of the Level 202 screen and delivers seals to observer 0 from 38 contacts. `pages-<seed>.bin` holds the three pages of every author, `journal-<home>.u32` what reached a named home at each of its versions, `collections.u64` and `last_version.u32` a digest and the last version of every home of a settled sphere.

**2. Read and check it.**

~~~sh
node tools/janus.mjs info    runs/L2                 # settings, counts of moves, named homes
node tools/janus.mjs journal runs/L2 --home 0        # what home 0 holds, version by version
node tools/janus.mjs tape    --level 2 --seeds 321 --homes 0,5   # one home's own input and pages
node tools/janus-fields.mjs read --run runs/L2 --level 2 --seed 321 --observer 0   # windings of the two fields
node tools/janus.mjs verify                          # the kernel against the Python reference and the C kernel
node tools/janus-fields.mjs check                    # the field reader against recorded readings
~~~

**3. The native kernel.** The released runs were made with the C kernel in `native/`. It takes the same flags and writes the same files byte for byte:

~~~sh
sh native/build.sh
mkdir -p runs/L4 && native/build/janus_kernel --mode sphere --level 4 --seeds 321,881,20261224 --named 0,centre,last --neighbours --full --out runs/L4
native/build/janus_check --mode sphere --level 4 --full --dir runs/L4     # every arrival again, from contact distances alone
node tools/janus.mjs verify --native native/build/janus_kernel
~~~

`native/janus_kernel.c` differs from the source that made release `20261224-janus-v1` in one place: the buffer for the per-seed statistics grows with the number of seeds. The source as run is in the release under `kernel/`.

**4. Add a run to the player.**

~~~sh
python3 tools/replay/export_janus.py docs/data/janus runs/L2 --source-url <where the run folder is served>
~~~

It writes one replay per seed and named observer and one line each in `docs/data/janus/index.json`. A replay holds what the observer's seals contain and nothing else; a home's private input is never read.

**5. View it.**

~~~sh
python3 -m http.server 8080 --directory docs   # then open http://localhost:8080/
~~~

**Open a run folder from this computer** in the player reads a folder of step 1 without exporting it.

## Checks

`node tools/janus.mjs verify` compares the JavaScript kernel with the law's Python reference (the tapes of single homes, also near home 4^202 of the Level 202 screen, and the reference digest of whole runs on 20, 80 and 320 homes) and with the C kernel, file for file. `native/audit/` holds the checks of the C kernel against the law's own Python: the records of the reference on 20 to 1,280 homes (`parity.py`), the contact table against the law's `Screen` class (`dump_screen.c`, `check_screen.py`) and every author's input and pages (`check_authors.py`). Their results for the released runs are in the release under `audit/`.

## Files

| Path | Contents |
| --- | --- |
| `docs/index.html`, `docs/experiments.html` | Player and experiment list |
| `docs/player/` | Browser modules: player, experiment list, archive reader, traces |
| `docs/kernel/` | The kernel and the field reader in JavaScript |
| `docs/data/janus/` | `index.json`, the stored replays and the base screen |
| `tools/janus.mjs`, `tools/janus-fields.mjs` | Command line of the kernel and of the field reader |
| `tools/replay/export_janus.py` | Exporter from run folders to replays |
| `tools/janus-tables.mjs`, `tools/janus-fixtures.mjs`, `fixtures/janus/` | Tables of the kernel and reference values for the checks |
| `native/` | C kernel, delivery check and the checks against the law's Python |
