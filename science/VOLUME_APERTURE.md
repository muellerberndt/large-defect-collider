# What can the central observer locate?

The spherical volume lab replays the native observer’s original load reports and an independently commissioned spatial instrument. On the two-depth preparation, the independent third radial reader rejected a single depth in all 880 epochs. The fifth reader agreed with a complementary pair at shorter and longer range in all 880. The result establishes a conditional position measurement on a ten-unit guide. A catalogued excitation needs its own signed modal acquisitions and source-family checks before those depths apply to it. [Volume replay](https://ldc.floatingpragma.ai/LSS/campaign-volume.html?case=l202-depths-002&frame=2)

## Native aperture and origin records

The exporter starts at the identified central station, takes the complete eleven-gateway neighborhood and retains the circle at 98% of the shortest tangent-plane radius of its outer ring. Every retained neighbor is checked in both directions against its native gateway and reverse slot. On Level 13 the neighborhood crosses a root shard boundary. On Level 202 it lies wholly inside the certified slice core. Every station is joined to the central origin registry by its native address. The disk coordinates set the laboratory mounting frame.

| Recorded screen aperture | Stations represented in central journal | Interior reciprocal gateways | Source provenance |
|---|---:|---:|---|
| Level 202 | 126 / 126 | 173 | Full central NPZ, version 0 through 3,000 |
| Level 13 | 124 / 124 | 171 | Verified band 0 of the completed central journal, versions 0 through 255 |

The complete Level 13 material supplement authenticates the reciprocal endpoint words and material mouths on all six native cuts in this same circular aperture, using five pinned full-sphere shards. The raw archive supports three eight-hop routes from the registered work source at 10 to Observer 0. Each visits station 67108867 with outgoing material mouths 1, 2 and 3. Restricting stations to the six registered compact-mode mouth frames leaves two ten-hop detours in the mounted aperture. Both serve independently booked reports on authenticated gateways. [Six-cut survey and certified routes](VOLUME_BOUNDARY.md) · [Native material and relay alternatives](../docs/LSS/data/volume-boundary-l13-complete.json)

For footprint 4791452431 on Level 202, Observer 0 received the forming source’s initial load 2 at version 8 and the original partner’s initial load 0 at version 7. Both reports came through central slot 2. The partner itself recorded forming receipt 24 at rank 11, held its partner register, and received terminal inbox 19. The parked source reference trial uses this forming station as a mount for a fresh instrument. The central load journal retains an exact screen address for each origin. [Native reports](../docs/LSS/data/volume-apertures.json) · [Archive generator](volume_aperture.py)

Two observed archival comparisons give precise limits. A 19-event Level 202 interval admits two spatial placements of one named first-version landmark, at ranges 75 and 85 in auxiliary chart units. Both reproduce all 81 ordered and 90 incomparable event pairs. In a separate test on the same Level 202 slice, two remote emitter settings preserve all 13,113,716 certified central sharp origins and the complete local material row. The booked peer measured 65,788 and 92,266 positive outcomes in 131,072 trials per arm. Its conditional click probabilities differ by 0.203285. Any central-only prediction for that peer has worst-arm error at least 0.101642. [Compatible chart replay](https://ldc.floatingpragma.ai/LSS/campaign-volume.html?board=l202&view=charts) · [Matched full-journal replay](https://ldc.floatingpragma.ai/LSS/campaign-volume.html?board=l202&view=field) · [Native evidence and held landmarks](OBSERVER_VOLUME.md)

## Spatial instrument

The laboratory mounts angular readers on four distinct native stations. A Lambert equal-area projection takes the disk to a declared reference sky. Signed responses to three known lamp directions fit each reader’s axis. A fourth independently measured lamp tests the fit. A phase reference and signed calibration exposures recover bias and gain. For a depth `r` on a guide of length `L=10`, the radial response at mode `k` is the sum of source brightnesses times `sin(kπr/L)`. A signed angular response is proportional to the first radial amplitude times the projection onto the surveyed axis. The mounted experiment specifies these responses. Its effective chart measures angles and guide depths relative to that equipment.

Each preparation acquires binary reads at its nine meters. Triggers and reports follow actual reciprocal paths. One relay round is one hop or one integration stage. Centers can compare just the records that have arrived by the selected cut. Five independently prepared epochs form a timeline. A radial speed fit compares two inferred endpoints in guide units per acquisition epoch. Every screen site, gain read, counter, seed, relay path and stream index can be inspected headlessly. The main central inverse receives counts, array calibration and timestamps. It receives no preparation addresses, source coordinates or expected solution. [Shared forward model and decoder](../docs/LSS/campaign-volume-engine.js) · [Rust binary pointer](../src/aperture_pointer.rs)

Three angular responses fit a vector. Its norm and the held fourth reading check whether one bearing can explain it. The first two radial readings fit a single range. For gain-corrected readings `b₁, b₂, b₃`, a single positive source requires `b₁(b₃+b₁)=b₂²`. Two distinct interior depths give a strictly positive residual. In the equal-brightness complementary pair model, even modes cancel. Modes one and three fit the pair and require `b₁(b₅+b₃+b₁)=b₃²` at a separately acquired fifth reader. The finite identities and their domains are checked in Lean. [Proofs](volume_readers.lean) · [OPH radial readout theorem](https://github.com/FloatingPragma/observer-patch-holography/blob/main/Lean/Geometry/RadialModeReadout.lean)

Bounds cover gain, bias, signed reads and axis calibration using simultaneous Hoeffding bounds for 99 count observations per trajectory. Their 99% interpretation assumes independent Bernoulli exposures within that simulated instrument. The release uses deterministically seeded ideal binary draws. The bearing uncertainty is an enclosing cone derived from a three-dimensional error box. Its product with the depth shell gives the fraction of chart volume compatible with the fit. A position probability density needs an additional distribution or tomography measurement.

## Campaign

| Configurations | Level 202 | Level 13 | Total |
|---|---:|---:|---:|
| Five-epoch trajectory preparations | 864 | 320 | 1,184 |
| Matched-sky pairs | 512 | 128 | 640 |
| Signed bearing surveys with mirrored test rays | 192 | 64 | 256 |

The 2,080 configurations used 2,358,665,216 simulated binary pointer exposures. Trajectories cover stationary, radial, changing bearing, two-depth, two-bearing, commanded depth split, commanded reunion and empty preparations. The 880 dedicated two-depth epochs recovered both prepared intervals. The largest per-depth error was 0.174 guide units. All 880 empty epochs had unresolved signal. The two-bearing preparations rejected a single source by vector magnitude in 241/880 epochs. The other 639 gave a wide bearing. The split and reunion controls separately measured the instrument’s resolving transition under commanded changes in depth separation. The exposure scale has no attached SI energy reading. [Campaign release](../docs/LSS/data/volume-campaign.json) · [All trajectory records](../docs/LSS/data/volume-cases.jsonl.gz)

All 640 matched four-source skies had equal intensity, equal depth and zero dipole. A finite signed amplifier rounds responses to multiples of 2⁻²². A shared integration time removes the source path from return timing. The original nine readers have exactly equal probabilities and return identical records on common draws. A newly booked quadrupole distinguished all 640 pairs. At Level 202 in variant 0 it returned 4,980 versus 3,503 positives of 8,192 per arm. Calibrated signed intervals were [0.144, 0.328] and [−0.265, −0.086]. [Replay](https://ldc.floatingpragma.ai/LSS/campaign-volume.html?board=l202&view=shadows&variant=0&q=1) · [Matched-sky records](../docs/LSS/data/volume-shadow-cases.jsonl.gz)

All 256 surveys passed the held reference lamp and excluded zero from the determinant interval of the three fitted axes. The largest disagreement with the known mounting was 0.955°, within a maximum reported half-angle of 6.603°. At a common 4.8-unit depth, rays 98.917° apart had identical central records at five radial and two angular readers. Restoring the third signed reader distinguished both arms in all 256 surveys. Calibration supplies the handed reference needed to attach these hemispheres to this laboratory. [Replay](https://ldc.floatingpragma.ai/LSS/campaign-volume.html?board=l202&view=orientation&variant=0&third=1) · [Survey records](../docs/LSS/data/volume-orientation-cases.jsonl.gz)

The paired-source supplement measures distinct bearings at distinct depths and bounds their signed range changes. Its shared-shell controls use two independently surveyed transverse detector forms to recover an unordered pair plane. A further assay gates the two chart emitters with real native weak-endpoint readings and independently compares spatial-window coincidences with the returned source journals. [Two simultaneous sources](VOLUME_PAIR.md) · [Native pair coincidence survey](VOLUME_COINCIDENCE.md)

## Reproduce

The command line and the static page use the same JavaScript apparatus and Rust/WebAssembly pointer. The raw aperture export requires the OPH source checkout, Node, Python and NumPy. The full headless campaign replays the released data without a network connection.

```sh
python3 science/volume_aperture.py --rer ../reverse-engineering-reality --cache /tmp/ldc-observer0-bands --verify
node tools/volume-campaign.mjs --archive l202 --view charts --cut 4
node tools/volume-campaign.mjs --archive l202 --view field
node tools/volume-campaign.mjs --case l202-depths-002 --frame 2
node tools/volume-campaign.mjs --shadow l202 --variant 0
node tools/volume-campaign.mjs --orientation l202 --variant 0
node tools/volume-campaign.mjs --all --verify
rustc --edition=2021 --test src/aperture_pointer.rs -o /tmp/ldc-volume-pointer-test
/tmp/ldc-volume-pointer-test
(cd ../reverse-engineering-reality/Lean && lake env lean ../../large-defect-collider/science/volume_readers.lean)
```
