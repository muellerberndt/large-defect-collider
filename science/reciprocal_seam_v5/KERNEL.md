# Reciprocal Seam v5 on an ordered primary pass

The simulator records what two mutually enrolled owners report before a visit, how their material loads change, and what signed charge transfer their electric meters could agree on. This is one pass through the sealed offers. Another pass, a free exchange after the pass and a field propagation are different experiments. A nonzero number of remaining strict opportunities is an allowed result.

[Primary simulator](primary.cpp) · [Small-sphere receipts](small.json) · [Browser kernel](../../docs/LSS/v5-kernel.js) · [Command line](../../tools/v5.mjs) · [Independent comparisons](../../tools/verify-v5-kernel.mjs)

## What was tested

**1 · Substrate.** The same native geometry, initial load draw, enrollment masks, ballots and appointment apparatus can be reused to compare rules. The v5 simulator computes every primary outcome from scratch. Each gateway occurs once in descending order of its larger ballot and then its smaller ballot. A mutual visit writes the incoming loads and one dependency rank to both ends. The rank is one plus the largest earlier rank on the two endpoints and their neighbours. A rank specifies a dependence constraint. It measures no observer's elapsed time.

Equal loads stay put. A double facing a vacancy produces two singles. For odd total load $t$, the oriented left end receives $\lfloor t/2\rfloor+c$ for a fair bit $c$, and the right end gets the remainder. The native rule implements the resulting placement by identity or whole exchange. The private work seam retains $(c,x-y)$ with $x,y$ the two input loads. The core guard reads loads alone. A private mark adds no publicly shared single label.

**2a · Observer readings.** A sharp measurement on matched copies gives a seven-label material history and signed link readings. Labels 0 to 6 denote a vacancy, three colours, two weak singles and the double. Their loads are $(0,1,1,1,1,1,2)$ and their charges in thirds are $(0,1,1,1,0,-3,-3)$. The left end records $\Delta Q_{\rm left}$ and the right end its negative. The terminal change in each owner's charge equals the sum of its signed primary transfers. Total load and total charge stay fixed. The sum of squared loads falls by exactly twice the strict count. All four identities are checked during production. The electric term on initially zero seams rises by the sum of squared transfers divided by 18 in the declared convention. No work reservoir is inferred. No price veto or extra transport is applied.

**2b · Shared records.** Initial reports and the enrolled graph determine the protected home journal. A v5 primary file is compatible with that journal reader because the first enrolled input at every owner equals its original load. The present executable writes material receipts, not the central journal. The receiver's own first home report is its time zero. The sharp and prepared detector instruments do not measure an independent range or metric.

## Addressed draws

SHA-256 hashes the ASCII domain including its terminating zero byte, followed by four unsigned 64-bit little-endian integers. Keys on a complete sphere are native owner ordinals. At Level 202 they are the chart offsets, independent of the position in a cut. The first two integers are the seed and shot. The sphere seed is 2026120113 and the Level 202 seed is 2026120202. The default shot is zero.

| Domain | Last two integers | Readout |
|---|---|---|
| `reciprocal-seam-electric-stock` | owner key, trial starting at zero | For a single, reject first byte 255 and increment trial. Otherwise use label one plus its remainder modulo five. |
| `reciprocal-seam-electric` | minimum and maximum keys | A strict visit gives the smaller key label 4 for odd first byte and 5 otherwise. Its partner gets the other label. Both orientations have the same private coin from the low bit of the second byte. |
| `reciprocal-seam-v5-odd` | minimum and maximum keys | The low bit of the first byte gives $c$ at the smaller key. At the larger key the bit is complemented. |

Every odd offer has a distinct draw address. The address omits the input charges, work, local row number and dependency rank. Reversing the presentation of a pair reverses its flux and the orientation of the odd coin. Reordering disjoint services leaves their outcomes unchanged. The sharp strict weights are the squares of the two signed weak amplitudes $+1/2,-1/2$ for each of the two possible collars. The browser's `repair` returns the amplitudes themselves. No sampled sharp history preserves an unmeasured superposition by itself.

## Records and scope

All byte offsets below are zero-based. The three native **gateway slots** $s=0,1,2$ point to material **ports** numbered 0 through 11. The geometry supplies these separately in the neighbours, reverse and ports arrays. Reference classes classify a sharp trajectory's eligibility for the inherited stationary assay. A transfer counts even if the stock later returns. No default recovery for moved references is added.

| File and width per owner | Offsets | Meaning |
|---|---|---|
| `rows.u8` · 48 | 0, 1, 2, 3 | Initial load, terminal load, terminal origin kind (0 nonsingle, 1 original, 2 formed), stationary strict birth slot when present |
| | $4+s$ | Own incoming load in bits 0–1, peer incoming load in 2–3, status in 4–5. Status 0 equal, 1 strict, 2 odd, 3 abstained. Abstentions retain diagnostic scheduler inputs only. |
| | 7, $8+2s$, 14 | Offer mask, little-endian 16-bit rank, little-endian 64-bit ballot. Ranks 0 and 65535 denote abstention and exterior respectively. |
| | 22, 23, 24–46, 47 | Booking decision, sibling slot, inherited assay bytes if acquired, dependency certificate |
| `visits.u8` · 12 | 0, 1, $2+s$, $5+s$, $8+s$, 11 | Initial and terminal sharp labels, local input and output labels at that visit, local private bit when present, terminal reference class |
| `electric.i8` · 8 | 0–2, 3–4, 5–6, 7 | Signed primary slots, booked idle outward and returned fields, initial and terminal charges, booked slot |

Unsigned missing fields use 255. Missing signed readings use −128. Reference classes are 0 for a nonsingle, 1 for an untouched original single, 2 for a stationary strict single with its matching stationary mate, 3 for a moved original, 4 for a moved strict single and 5 for a stationary strict single whose mate moved. Primary measurements and inputs reflect only enrolled visits. A detector booking is acquired on fresh cohorts only after checking the new reference, enrollment, exclusive sibling priority, receiver custody and frame.

Booking status 1 means acquired. The inherited refusals are 2 no single, 3 passive partner, 4 declined, 5 ambiguous frame, 6 uncertified boundary, 7 lost reservation and 8 protected formed receiver. For lost stationary references, statuses 9, 10 and 11 correspond to classes 3, 4 and 5. Every acquired source is in class 1 or 2. The independent coarse collar phase control at row byte 44 uses a separate matched preparation without the incoming orientation record. Its sign contrast cannot be attributed to a v5 primary retaining both input loads.

## Reproduction

From the Collider root, use a JSON input with a list of sharp labels, the ordered list of mutually enrolled pairs and optional links, native keys, seed and shot. For example, `{"labels":[1,6,0],"pairs":[[0,1],[1,2]],"links":[-1,0]}`. The link entry sets each oriented opening field. A visit's flux gives the signed change. The electric array gives the final fields. Archive production starts each link at zero. Large unsigned integers should be decimal strings. The command accepts the full law name or v5. The sphere command replays levels 1 through 4 using the same kernel as the player. The cone command selects causally necessary contacts of named Level 202 targets, defaulting to observer 0. Only the targets have certified terminal labels there. Neighbours' later contacts may fall outside the cone. The native archive is the source for complete bookings.

```sh
node tools/v5.mjs repair 1 6 --json
node tools/v5.mjs sphere 1 --shot 0 --json
node tools/v5.mjs cone 1597151118 --json
node tools/v5.mjs simulate input.json --json
node tools/verify-v5-kernel.mjs
node tools/verify-v5-kernel.mjs --native ../reverse-engineering-reality
```

The ordinary test compares all 49 input columns to the electric ABI and the four complete visit files to the native hashes. The native option also compiles the production kernel with the pinned RER preparation header, regenerates all 462,400 owner bytes, and checks the same 31 central owners across two Level 202 windows with distinct halos. These small windows exercise the explicit key and reporting-mask path. The tests use no network or mounted drive. The geometry and manifest digests in the receipt pin the original sphere inputs to release 20261203-electric-seams-v1. The observations and campaigns under v5 need their own manifests.

| Level | Owners | Enrolled | Strict | Odd | Whole exchanges | Residual strict | Acquired |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | 80 | 105 | 2 | 37 | 18 | 3 | 6 |
| 2 | 320 | 411 | 10 | 161 | 86 | 9 | 34 |
| 3 | 1,280 | 1,671 | 44 | 614 | 320 | 26 | 150 |
| 4 | 5,120 | 6,789 | 183 | 2,505 | 1,291 | 100 | 612 |

For a large native job, compile against the pinned RER sources listed in the receipt. Use a fresh output directory. Supply a geometry folder containing neighbors.u32, reverse.u8 and ports.u8. The geometry producer and manifest must certify the graph, owner count, core and seed. On macOS omit the crypto linker option. For a complete sphere replace the two file-valued key and core arguments with implicit and all, and select its seed.

```sh
base=../reverse-engineering-reality/model/candidate_laws/reciprocal_seam
c++ -O3 -std=c++17 -I"$base" science/reciprocal_seam_v5/primary.cpp -o "$out/primary" -lcrypto
gzip -dc "$base/coupled/tables.bin.gz" > "$out/tables.bin"
"$out/primary" --geometry "$geo" --owners "$owners" --seed 2026120202 --shot 0 \
    --keys "$geo/keys.u64" --core "$geo/core-mask.u8" --tables "$out/tables.bin" \
    --rows "$out/rows.u8" --summary "$out/summary.json" --visits "$out/visits.u8" \
    --electric "$out/electric.i8" --electric-summary "$out/electric-summary.json"
```
