# v4 player

The v4 player has the layout of the v3 player: the screen substrate on the left and the observer view on the right, with its *Volume*, *Stage readings* or *Detector* and *Causal set* views. Two kinds of replay share it.

## Settled replays

[Open the player](https://ldc.floatingpragma.ai/v4/) · [Sphere records](data/reciprocal_seam_v4/player/spheres.json) · [Level 202 camera](data/reciprocal_seam_v4/player/journal.json) · [Observer 0's journal](data/reciprocal_seam_v4/player/central.json) · [Offline verifier](../../tools/verify-v4-player-data.mjs)

v4 keeps the primary repair, the bookings and the versioned home journal of v3. It adds a release: on copies of a chosen preparation, the existing full exchange of two neighbours contributes to each later comparison, U = exp(−iH) with H = Σ E²/108 + (π/4) Σ (I − S) ([specification](https://github.com/FloatingPragma/observer-patch-holography/blob/main/model/candidate_laws/reciprocal_seam_v4/SPEC.md)). The settlement records of the v4 campaign `20261213-v4-r13952-01` are therefore the records that v3 holds for the same seed. A settled replay shows them under the v4 run and says so.

- **Complete spheres** (seed 2026120113). The browser settles the sphere again from its seed in a worker ([`v4-spheres.js`](v4-spheres.js), [`v4-sphere-worker.js`](v4-sphere-worker.js)) and refuses to play unless the primary rows and observer 0's journal equal the SHA-256 digests of the archived run. *Observer 0 hears the complete Level 3 sphere* and *… Level 4 sphere* follow the journal version by version to its seal: one receipt shell per version, holding the reports that first arrive at it. *Settle the complete Level 3 sphere* serves every gateway rank by rank. *One history for every observer of the Level 2 sphere* places the agreed history of all 317 observers in a chart with three directions of space. *Observer 0 on the complete Level 8 sphere* settles 1,310,720 observers in the browser and follows the journal in bins of 32 versions until it seals at version 1,536; the screen holds the 769 observers within 24 gateways of observer 0.
- **Level 202 slice** (run `level202-r13952`). *The first records* follow observer 0's journal on the cut of 82 gateways, which holds every origin through version 82. *Observer 0's journal through version 13,952* follows the certified journal in bins of 32 versions up to 284,099,809 origins. At version 13,953 the journal would first depend on an owner of the halo, so the run certifies no seal. *Track a reciprocal seam repair* and *Grow observer 0's causal set* replay the primary services and the causal set of the cut.

A version counts observer 0's own records and is no elapsed time. A shell's radius is the version of first receipt, scaled to the last version shown. The journal supplies neither a physical range nor a bearing. Link a settled replay with `?replay=ID`, for example `?replay=sphere-journal-3`, and a view with `view=volume`, `state` or `causal`.

`node tools/verify-v4-player-data.mjs` settles the spheres of Levels 1 to 4 and 8 from the seed and compares both digests, decodes the Level 202 camera with the native port chart and requires every primary column to equal the v3 camera of the same seed, checks the journal bins against the camera, and replays both fields of every release on a complete sphere. [`science/reciprocal_seam_v4/player.py`](../../science/reciprocal_seam_v4/player.py) writes the four files from the archived run and checks each against its manifest.

## Release replays

[Open the player](https://ldc.floatingpragma.ai/?law=reciprocal_seam_v4&home=1358981654&field=0&step=3) · [Source data](data/reciprocal_seam_v4/long_13952.json) · [Browser calculation](v4-player-kernel.js) · [Offline verifier](v4-player-test.mjs)

Select a preparation by A’s home offset. The 39 triples on the slice come from Level 202, shot 0 of the common settlement, release `20261203-electric-seams-v1`, seed 2026120202. The closing panel gives the pinned manifest digest, gateway and port numbers, and links from each home to the batch in observer 0’s journal. The native chart checks the ports at both ends of each of the two links. A, H and B occupy three separate cells. Drag to rotate, pinch or scroll to zoom, or use the zoom buttons. The middle button resets the view.

### Which records are predictions?

The source supplies the home loads, strict opening, quiet comparison and a separate booked transfer. The player simulates fresh sharp releases with isolated neighbours, fixed exterior and the supplied initial field A–B set to 0 or −1. A–H starts from zero before the recorded write. The contacts alternate by local priority. Playback visits counts from 0 through 13,952. Each is a separate terminal test from release, including local waits. The count is distinct from the arrival version in observer 0’s journal.

- **Screen.** Port lights show the latest contact. Cell percentages predict which neighbour reports the negative charge on unmarked copies. The screen chart depicts native wiring. No spatial range or bearing is inferred.
- **Volume.** Stays empty. Three cells give observer 0 no records from which to reconstruct a spatial effective description; that takes the records of many observers, as in the settled journals of the large spheres and the Level 202 slice. The versions at which observer 0 first holds the initial reports of A, H and B stand in the stage readings.
- **Observer view.** Choose a negative report at B, either single at B, only the neutral upper at B or the odd sign of the A–B exchange. The solid line retains indistinguishable alternatives. The dashed control marks the complete three-position word after every visit and ignores the mark. The difference is unmarked minus marked in percentage points. The horizontal axis gives local counts. Click a point to stop there.
- **Transport.** Play or pause, step by one, drag the slider or enter a local count. The numbered shortcuts jump to selected stops. Speed means displayed counts per second of playback. Play at the final count restarts from zero.
- **Share.** Copy link retains the preparation, field, detector and count. Export reading saves the eight terminal probabilities, preparation, panel, source hashes and link. Set `law=reciprocal_seam_v4`, `home`, `field`, `step` and optional `detector=negative`, `occupied`, `upper` or `odd` in the URL. Any of the three unique offsets resolves to its triple, and the share link uses A.

### Releases on complete spheres

The 48 triples of the complete Level 8, 10 and 13 spheres (16 each) run in the same kernel up to local count 49,152. In each, A and H report a strict opening and A and B a quiet comparison, with B vacant at primary settlement; a separate booked comparison of A and B recorded +3 and −3 thirds in 25 of them and no change in 23 ([RER record](https://github.com/FloatingPragma/observer-patch-holography/blob/main/model/candidate_laws/reciprocal_seam_v4/openwave/slice202/complete.md)). Their ports and arrivals come from the run, and the Level 8 arrivals equal the settlement of the browser. Link one with `?home=A&level=8`, `10` or `13`. The *Volume* view of a release shows the versions at which observer 0's journal first holds the initial reports of A, H and B. The local counts of the release start on fresh copies and are no versions of that journal.

### Headless calculation

Run `node docs/LSS/v4-player-test.mjs` from the repository root. In an ES module pass the source file bytes to `await decodeHistory(bytes)`. Look up `selectPanel(data, example, field).panel` and call `simulate(data, panel)(count)` to obtain one row in `columns` order. Treat the returned array view as read-only. There are 12 distinct histories among 78 assignments. The test compares every stored stop, window means, two- and eight-count coincidences and their marked controls. A mismatched source digest or stop prevents playback.

For each of six placements the electric readings are fixed by the initial links and the lower's position. They enter the generator as the sum of squares divided by 108. Each matching couples pairs of words through π/4 times identity minus the full exchange, with the electric write included. The kernel exponentiates each two-word block, retaining its phase. The control propagates ordinary probabilities with the squared gate entries. These predictions neither simulate a full new settlement nor classify a particle.

For an instrument check choose A 1358981654 at field zero. The A–B odd detector reads 46.88% at count two. The chance of a negative report at B is 62.12% at count three.

### Replay a source outside the 39 examples

In [the catalogue](../v4/catalogue.html#releases), choose one of the six source classes, select an entry number, read the pair and choose a field. All 164,592 eligible sources can open this way. The player checks the native ports of A, H and B and verifies both comparisons before selecting a template. A shared link includes the local issuer row and A offset. The [arrival directory](data/reciprocal_seam_v4/arrivals.json) records which initial reports reached observer 0 for every eligible triple. Each received load links to its batch. Missing entries are unknown beyond this prefix.

### Can B tell the preparations apart?

Use [Upper at B at count twenty](https://ldc.floatingpragma.ai/?law=reciprocal_seam_v4&home=1442341204&field=0&step=20&detector=upper). Subtract the probability of negative charge from the probability of occupancy. For the twelve isolated preparations with continuing counts aligned since release the smallest difference exceeds 2.379 percentage points. An error up to 1.1 percentage points on each estimated upper probability still separates them. One yes or no trial cannot measure a probability. Different triples with the same local preparation give identical predictions. Measuring the positions at every visit leaves four pairs of predictions indistinguishable.

At receiver B, the vacancy probability minus the upper probability is one plus the negative probability minus twice the occupied probability. The player and export include this contrast and the [relative stationary frequency](data/reciprocal_seam_v4/beat.json). It is inferred on the supplied isolated release. A constant added to every placement of the upper cannot be detected by this comparison. See the [catalogue audit](../../science/reciprocal_seam_v4/ARCHIVE.md) for controls and replay commands. On the command line, `node tools/v4.mjs replay N` (or any of the three offsets) prints the same detector readings, and `node tools/v4.mjs replays` lists the 39 releases.
