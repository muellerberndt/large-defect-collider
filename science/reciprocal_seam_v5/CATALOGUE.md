# Reading a Reciprocal Seam v5 catalogue

Two enrolled owners can compare their incoming loads, their outgoing labels on sharp detector copies and the opposite signs of their charge changes. A visit is strict when a double meets a vacancy. A strict visit can give zero electric transfer. An abstention gives no shared transfer reading. The archive distinguishes all three cases.

[Primary records and draws](KERNEL.md) · [Catalogue writer](catalogue.cpp) · [Independent reader](verify_catalogue.py) · [Local cut test](test_verify_catalogue.py)

## Scope of a comparison

**1 · Substrate.** One ordered pass serves the mutually enrolled offers once. Each odd total load gives one recorded choice between keeping and exchanging the two labels. A final load gap of two on an enrolled contact contributes to `residual_strict`, including when a later service created it. No settlement test beyond this pass is implied.

**2a · Observer readings.** In label order 0 through 6 the load table is $(0,1,1,1,1,1,2)$ and the charge table in thirds is $(0,1,1,1,0,-3,-3)$. For an enrolled contact oriented from A to B, the signed reading is $j=Q(A_{\rm out})-Q(A_{\rm in})$. B reads $-j$. On initially zero links the declared electric term for the internal contacts is $\sum j^2/18$. This price does not measure rest energy. Detector bookings use separate copies after the pass.

**2b · Shared records.** Two contacts agree on a face when their native gateway cycles identify the same oriented face. A formation groups strict contacts connected by that relation. A complete formation can have an unread electric field, and a strict visit can lose its stationary reference after another visit. No propagation, particle lifetime, metric or elapsed time follows from the grouping. Appointment depth orders dependencies. Observer 0 on the Level 202 chart has key 1597151118. Its first home record fixes its own clock origin.

## Reproduce the check

Run from the Collider root with Python 3.11 or later. The reader uses the standard library and takes an unpacked worker results directory or one or more individual run directories. It prints the run and reference manifest digests and the coverage for each requested run. A mismatch fails the command.

```sh
d=science/reciprocal_seam_v5
python3 -B "$d/verify_catalogue.py" "$results"
python3 -B "$d/verify_catalogue.py" "$results/level202-r13952"
```

The reader checks law, seed, shot zero, one pass, the source digests, the geometry reference and the byte length and SHA-256 of each file used. When `campaign.json` is present it also checks the run manifest against that index. A separate trusted copy of the manifest or its digest is needed to establish provenance.

| Scope | Inputs besides `manifest.json` | Independent check |
|---|---|---|
| All runs | `material/summary.json`, `material/electric-summary.json` and `catalogue/counts.json` | Contact census, load and charge balances, strict potential drop, reference constraints, tariff bounds and advertised binary lengths |
| Complete levels 1–4 | The three geometry arrays, `rows.u8`, `visits.u8`, `electric.i8` and all catalogue binaries | Regenerate addressed draws, ballots, offers, ranks, sharp histories and reference classes. Traverse faces backwards and join their strict contacts by flood fill. Compare every catalogue field and count. Check booked eligibility and reciprocal fields using the recorded issue decisions. |
| Levels 8 and 10 | No additional files | Aggregate check only |
| Level 202 | `catalogue/central.json` | Also predict all 21 internal contacts of the first three rings from the native address recurrence, including ranks, ports, loads, signed charge and final strict flags. |

The bounded Level 202 prediction starts with *all* contacts incident to those rings. A prior appointment that changes a selected contact's rank must share an endpoint or neighbour in its support. Add every such enrolled predecessor, then close under the same rule. The finite set has 376 contacts including the original targets. Induction in ballot order fixes the inputs, placements and ranks at the targets. The terminal load at each target owner follows because every one of its incident contacts was included. No far-side terminal reference is inferred. The compact checks leave unexamined binary contents outside their stated coverage.

For a reported set of $N$ owners with $M$ internal and $B$ crossing contacts, $2M+B=3N$. An enrolled crossing changes the core load by at most one and charge by at most four thirds. The full inventory conserves both exactly. Every strict encounter lowers the sum of squared loads by two. The reader checks those identities and the maximum charge price of 16 squared thirds per odd exchange. The booked command and detector output distribution are outside this catalogue check.

Built-in negative controls corrupt a count or price and, on the small spheres, one transfer per occupied category, one initial charge, a face sign and a formation node count. The Level 202 compact check changes a central appointment rank. The checks act in memory after file authentication.

For a separate test of slice encoding use a local directory containing the compiled `primary`, `catalogue` and `tables.bin`. [Build the primary](KERNEL.md) and use the same directory for the catalogue executable.

```sh
c++ -std=c++17 -O3 "$d/catalogue.cpp" -o "$worker/catalogue"
python3 -B "$d/test_verify_catalogue.py" "$worker"
```

The test makes a temporary Level 202 simulation with a 16-ring core and 96 halo rings. It checks all 576 internal contacts, 20 strict incidences including two crossing the cut, and 13 complete plus five rim formations. It also checks the central prediction against the binary contacts and rejects damaged local indices, completeness flags and formation offsets. This bounded simulation has its own scope separate from the radius 13952 archive.

## Contact files

All offsets below are zero-based, little-endian. The six `.bin` groups are `strict_electric`, `strict_silent`, `tie_exchange`, `tie_stay`, `quiet` and `abstain`. A zero-count contact group is absent in the worker archive. A contact appears once if both owners are in the core. Within a group records sort by A's smaller native key and then its slot. Labels pack as $A+16B$. The Python layout is `<IIIH5Bb4B`, 24 bytes.

| Bytes | Type | Reading |
|---|---|---|
| 0–3, 4–7 | two u32 | Native keys A, B |
| 8–11 | u32 | $3i+s$ where $i$ is A's **local material row** and $s$ is A's slot |
| 12–13 | u16 | Appointment depth, zero on abstention |
| 14, 15, 16 | u8 each | B's slot, A's port, B's port. Slots range from 0 to 2 and ports from 0 to 11. |
| 17, 18 | u8 each | Packed input and output labels at this visit, both 255 on abstention |
| 19 | i8 | A's charge transfer in thirds, −128 for an abstention |
| 20 | u8 | Enrolled and terminal load gap two |
| 21, 22 | u8 each | Terminal reference classes for A, B from `visits.u8` byte 11 |
| 23 | u8 | Packed terminal labels, also on abstentions |

On the small complete spheres the native key equals the row number. On a cut use `keys.u64` to translate rows. The central JSON id is $3\,\mathrm{key}(A)+s$ and can exceed 32 bits. Only the slot survives replacing one identifier by the other modulo three.

## Footprints and formations

A directed gateway $(i,s)$ leads to $(j,(t+1)\bmod 3)$ where $t$ points back from $j$ to $i$. Its closed cycle contains five or six darts. A face id is the minimum $3\,\mathrm{key}(i)+s$ around that cycle. The left and right faces start at the lower-key owner's dart and its reverse. The face sign sums oriented incoming load minus one over strict visits on that face. The face field sums oriented electric transfers on *all* its visits, with −128 if any transfer is unread.

The `footprints.bin` file includes a strict visit whenever **at least one** endpoint is in the core. Contacts sharing a face belong to the same connected component. Its identifier is the minimum $3\,\mathrm{key}(A)+s$ over members. Records sort by component, A's row and A's slot. The Python layout is `<QQQII8b`, 40 bytes.

| Bytes | Type | Reading |
|---|---|---|
| 0–7, 8–15, 16–23 | three u64 | Component, left face and right face ids |
| 24–27, 28–31 | two u32 | Local material rows $i,j$ |
| 32, 33 | i8 each | Native slots $s,t$ |
| 34, 35 | i8 each | Left and right signs |
| 36, 37 | i8 each | Left and right fields |
| 38 | i8 | Component complete if every face of every member lies wholly in the core |
| 39 | i8 | This pair retains both stationary references at its own strict visit |

The `formations.bin` index uses `<QIIIIQ`, 32 bytes per component.

| Bytes | Type | Reading |
|---|---|---|
| 0–7 | u64 | Component id |
| 8–11, 12–15 | two u32 | First footprint **record number** and member count |
| 16–19 | u32 | Number of distinct faces |
| 20–23 | u32 | Bit 0 complete, bit 1 all fields read, bit 2 all member references retained. Higher bits zero. |
| 24–31 | u64 | Sum of squared strict transfers over this component, including crossing members |

The size histogram, unread field, all-retained and cycle counts apply to complete components only. A connected component has a cycle exactly when its member count is at least its face count. The summary's `both_retained` and `price_times_18` concern internal contacts. The latter includes odd exchanges as well as strict transfers. The `all_` counts include the represented halo.

## Reading by native key or by formation

Use [the v5 catalogue](https://ldc.floatingpragma.ai/v5/catalogue.html) or run these commands in the Collider checkout. The census and examples read a local audit sample. The three address commands make bounded requests to the published archive.

```sh
node tools/v5.mjs census --json
node tools/v5.mjs examples --json
node tools/v5.mjs receiver 1597151118
node tools/v5.mjs contact strict_electric 1
node tools/v5.mjs formation 1
```

[The receiver reader](../../docs/LSS/v5-owner.js) locates a native key with the first key of each block of 8,192 sorted rows. The index covers all owners including the halo. The reader checks the actual 64-bit key and reporting mask before decoding a row. It reads only that page and the receiver's 69 bytes of mask, material, visit and electric records. A fresh computation of the causal predecessors of the receiver’s material visits checks the incoming and outgoing loads, charges and signed transfers. A separate check sums the signed transfers and compares them with the charge difference across the three visits. The detector decision comes from the terminal copy. A granted appointment on a neighbouring request can include the receiver even if the receiver's own request failed.

`keys.py` rebuilds the seek index from a digest-checked `material/keys.u64`. Run `python3 science/reciprocal_seam_v5/directory.py path/to/level202-r13952/manifest.json --check` to verify the site directory against public data. Add `--local path/to/level202-r13952` to read a downloaded copy. The sample combines all internal contacts between the first three rings around observer 0 with up to 16 evenly spaced ordinals in each group. As a control for the terminal filter, the reader also adds the first strict terminal gap among the first 4,096 members of each tie or equal-load group if found and not already shown. Use the complete group counts for frequencies. Samples illustrate how to read the records.

### Replay all four small spheres in JavaScript

From the Collider root with Node.js 22 or later, run `node tools/verify-v5-spheres.mjs "$observations"` with `observations` set to the `20261216-v5-r13952-02/observations` directory containing `inputs.json` and `level1/` through `level4/`. Alternatively, `node tools/verify-v5-spheres.mjs --online` reads the same files from CloudFront (about 27 MB). The verifier checks pinned SHA-256 digests, reruns the primary pass through JavaScript and the CLI, then replays the catalogue reader locally on each authenticated 24-byte record. It checks priority, both endpoint charges, signed transfers and final labels. Expect 10,200 contacts, comprising 8,976 visits and 1,224 abstentions. After one pass 138 enrolled contacts have a strict load gap. This check makes no settlement claim.
