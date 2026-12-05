# Electric Level 202 defect catalogue

Each registered electric catalogue uses the full reporting core of its named Level 202 slice. Each endpoint records its initial load, settled load, formation rank, partner slot and primary electric reading. The compiler accepts a strict formation when the reciprocal endpoints record the same repair, settle to two singles and name each other through reciprocal slots. The two sharp electric readings must have opposite signs and the measured charge change at each end must equal its own primary flux. A strict repair may transfer zero electric charge.

A footprint joins the two incident native faces across each such formation. Walking a face takes the outgoing native slot, crosses to the peer and selects the slot one position after the reverse slot in that peer’s chart. The accepted face must close in five or six steps. The footprint enters the complete catalogue when every incident face is inside the reporting core. The additional-station table accounts for every in-core formed half on a component that crosses this boundary. The boundary component count includes every strict formation touching the reporting core, including one-end crossings.

The face collar measures the direction of the initial double load. Electric circulation sums signed primary electric readings around the face in units of e/3. An unread seam gives a missing circulation. The booked outward and returned electric readings belong to an idle exchange and its inverse. The material axis and sign belong to the separately booked material instrument. Each third-receiver copy must match the source and its untouched original partner. Comparing the distinct assays requires their stated preparation, even when they share a station and slot.

The footprint number consists of the core radius times ten billion plus the smallest directed native strict gateway in the component, encoded as three times its native address offset plus its slot. The dense native row index locates the actual data bytes. The absolute decimal station address is the run’s address base plus its offset. The player and address index use these distinct identifiers. Screening by weak Z branch finds a class of measured records. The acquisition supplies no intrinsic rest mass, constituent inertia, colour Casimir or particle identification.

## Reproduce the catalogue

Use the geometry, boundary, material and electric files from the named run’s material directory together with its published run manifest. The builder verifies all source hashes before extracting any measurements. Use a fresh output directory and an existing scratch directory. Python requires NumPy and a C++17 compiler.

```sh
python3 build.py MATERIAL RUN_MANIFEST_JSON OUTPUT/catalogue --scratch SCRATCH_DIR
python3 verify.py MATERIAL RUN_MANIFEST_JSON OUTPUT/catalogue OUTPUT/catalogue-audit.json --scratch SCRATCH_DIR
```

The static manifest identifies every compressed SQLite data file and its compressed and expanded SHA-256 digests. The detail shards contain the face, seam, formation-disposition and third-delivery records. The separate search and station tables can be queried locally or through the browser. The independent verifier walks each declared face in reverse, checks every published primary and booked reading against its native rows, checks every held-partner and receiver copy, and accounts for all in-core formed halves. The signed release audit records native bookmarks for negative, zero and positive primary flux, plus a third-receiver example.

## Compare nested cuts

The radius-2,582 and radius-3,000 acquisitions use the same seed and native address base. The larger cut reproduces all 391,354 complete smaller footprints, 818,715 face records, 427,361 strict seams and 54,765 third-receiver records. Its wider boundary supplies 136,976 additional complete footprints. The comparison authenticates the two catalogue manifests and matches the native IDs and readings of each retained component. [Overlap receipt and both input hashes](../../docs/LSS/data/discovery/nested-small-cuts.json)

```sh
python3 compare_cuts.py R2582/catalogue R3000/catalogue --scratch SCRATCH_DIR --output comparison.json
```

## Face and encounter records

The original face and encounter views have a dedicated electric bench manifest. Its SHA-256 references bind the bench to the same native acquisition and complete defect catalogue. The face file contains real 5/6-step loops in both directions, with native addresses, slots, guards, formation ranks, oriented collar increments and reciprocal primary electric readings. The compressed SQLite encounter table contains every in-core enrolled quiet single–single meeting that followed both participants’ independently booked strict births. Both parties retain their distinct original partners. The enclosing component of a censored stock has ID zero in this table. The user can compare an ordinary observed quiet service and the two earlier formations without assigning an unbooked spin probability or energy spectrum to the meeting.

```sh
python3 benches.py MATERIAL RUN_MANIFEST_JSON OUTPUT/catalogue OUTPUT/benches --scratch SCRATCH_DIR
```
