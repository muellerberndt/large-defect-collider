# Electric Level 202 defect catalogue

Each registered electric catalogue uses the full reporting core of its named Level 202 slice. Each endpoint records its initial load, settled load, formation rank, partner slot and primary electric reading. The compiler accepts a strict formation when the reciprocal endpoints record the same repair, settle to two singles and name each other through reciprocal slots. The two sharp electric readings must have opposite signs and the measured charge change at each end must equal its own primary flux. A strict repair may transfer zero electric charge.

A footprint joins the two incident native faces across each such formation. Walking a face takes the outgoing native slot, crosses to the peer and selects the slot one position after the reverse slot in that peer’s chart. The accepted face must close in five or six steps. The footprint enters the complete catalogue when every incident face is inside the reporting core. The additional-station table accounts for every in-core formed half on a component that crosses this boundary. The boundary component count includes every strict formation touching the reporting core, including one-end crossings.

The face collar measures the direction of the initial double load. Electric circulation sums signed primary electric readings around the face in units of e/3. An unread seam gives a missing circulation. The booked outward and returned electric readings belong to an idle exchange and its inverse. The material axis and sign belong to the separately booked material instrument. Each third-receiver copy must match the source and its untouched original partner. Comparing the distinct assays requires their stated preparation, even when they share a station and slot.

The footprint number consists of the core radius times ten billion plus the smallest directed native strict gateway in the component, encoded as three times its native address offset plus its slot. The dense native row index locates the actual data bytes. The absolute decimal station address is the run’s address base plus its offset. The player and address index use these distinct identifiers. Screening by weak Z branch finds a class of measured records. The acquisition supplies no intrinsic rest mass, constituent inertia, colour Casimir or particle identification.

[Identify a measured signal](READINGS.md) · [Browse the detector records](https://ldc.floatingpragma.ai/catalogue.html#pairs) · [Compare candidate assignments](https://ldc.floatingpragma.ai/catalogue.html#species)

## Reproduce the catalogue

Use the geometry, boundary, material and electric files from the named run’s material directory together with its published run manifest. The builder verifies all source hashes before extracting any measurements. Use a fresh output directory and an existing scratch directory. Python requires NumPy and a C++17 compiler.

```sh
python3 build.py MATERIAL RUN_MANIFEST_JSON OUTPUT/catalogue --scratch SCRATCH_DIR
python3 verify.py MATERIAL RUN_MANIFEST_JSON OUTPUT/catalogue OUTPUT/catalogue-audit.json --scratch SCRATCH_DIR
```

The static manifest identifies every compressed SQLite data file and its compressed and expanded SHA-256 digests. The detail shards contain the face, seam, formation-disposition and third-delivery records. The separate search and station tables can be queried locally or through the browser. The independent verifier walks each declared face in reverse, checks every published primary and booked reading against its native rows, checks every held-partner and receiver copy, and accounts for all in-core formed halves. The signed release audit records native bookmarks for negative, zero and positive primary flux, plus a third-receiver example.

## Formation energy by shape

In the [catalogue](https://ldc.floatingpragma.ai/catalogue.html), select a shape and an electric energy to narrow the list. **Compare at** resets the other filters and holds the number of seams at two or three. The **Seams** selector also supports the rarer sizes. **Receiver** separates absence of a delivery from a delivery on another axis, a lower or upper Z reading and both signs. **Common weak Z branch** accepts only footprints with one or more Z readings that agree. **Signed class** selects one pattern of initial load marks in this run. The class number can change across cuts. A change of cut clears that number, the text search and the page offset.

The bars show the energy distribution within each shape for the selected size, class and receiver filters. Each colour button counts footprints in the selected shape across that energy bin. **Delivery** and **Z read** count footprints with any such record divided by footprints in the row. Mean U uses the same denominator. U per seam divides the energy sum by total seams. Select a column heading to sort, then a footprint ID to see both endpoint readings and its signed class distribution. Search by ID, tag or name narrows the list alone. **Clear filters** restores the complete cut. **Export groups** saves a CSV of the selected combinations with frequencies, example IDs and the source hashes, before text search.

The primary field record gives the change d from the prepared value. The zero-reference energy U sums d²/18 from one end of each seam in thirds of e. If the incoming field is F in those units, the corresponding change in electric energy is (2Fd + d²)/18 per seam. The archive leaves F unspecified. The CSV identifies the convention in `energy_reference`. Both owners must record opposite changes in {−3, 0, 3}. Thus U in field units equals half the number of transferring seams. A mass equivalent U/c² in field units divided by c² has the same numerical value. Binding, surrounding fields, supports and the material contribution are unaccounted for. The CSV leaves whole rest mass blank. Site work counts seams by construction. Bond work is a separate assignment and the information column records the rarity of the signed class in this cut. None supplies a rest-frame energy calibration.

The offline verifier checks the shipped ID index, class and receiver counts, energy histograms, query ordering and corruption controls. The CSV command streams every complete footprint on one cut, identified by run and component ID. It prints the acquisition hash to standard error. Pipe the output through gzip for the full catalogue.

```sh
node tools/verify-formation-profiles.mjs
node tools/formation-csv.mjs --run level202-r7904 | gzip > level202-r7904.csv.gz
```

To rebuild from the signed electric release, use Python 3.11+ with `sqlite3.deserialize` and `cryptography`. The default input is the mounted observations directory. Use `--archive DIR` for another mirror and `--run level202-r3000` for a single cut. Omit `--verify` to build, then check the JSON digests in `docs/LSS/formation-profiles.js` and refresh `node tools/data-receipts.mjs --write` after reviewing the results.

```sh
python3 science/electric_catalogue/profiles.py --verify
```

Each JSON profile identifies the acquisition manifest and catalogue by SHA-256. The accompanying gzip file expands to pairs of unsigned LEB128 integers in ascending footprint order. The first integer advances the component ID from the previous ID, starting at radius × 10¹⁰. The second indexes the JSON group array from zero. The browser verifies the profile and expanded index digests, counts and first IDs. Opening an individual record reads the signed detail shard and recomputes U from the two ends. The additional stations across the cut boundary have no complete footprint energy.

## Compare nested cuts

Use [Slice audit](https://ldc.floatingpragma.ai/catalogue.html?run=level202-r7904#cut-audit) to compare the three cuts. Select the linked examples to follow a repair across class renumbering. Changing cut clears a run-local class filter. Size and energy selections with zero matches stay visible. The radius-7,904 census contains every smaller complete footprint. Class numbers, frequencies and dense row positions belong to the selected cut. Compare the minimum directed gateway and the signed pattern. [Counts, examples and acquisition hashes](../../docs/LSS/data/discovery/nested-catalogues.json) · [Native overlap, journal and boundary accounting](https://github.com/FloatingPragma/observer-patch-holography/blob/e50ff29557871a0eb9361130fd2221e24942e9fe/model/candidate_laws/reciprocal_seam/particles/defect_weighing/catalogue/README.md#which-records-persist-across-the-cuts)

From the repository root with Node, Python 3.11+, NumPy, cryptography and SQLite deserialization support, run the first two checks offline. For the others mount the release or give each Python command `--archive DIR` pointing to the observations directory.

```sh
node tools/verify-catalogue-overlap.mjs
python3 science/electric_catalogue/test_audit_nested.py
python3 science/electric_catalogue/profiles.py --verify
python3 science/electric_catalogue/audit_nested.py --verify
python3 science/electric_catalogue/audit_boundary.py
```

Run the native `verify.py` command above for each cut and compare its output with that cut’s signed `catalogue-audit.json`. This binds the endpoint records, reverse face walks, delivery copies and formed-owner coverage to the native files. The profile rebuild binds the compact browser groups to the authenticated detail rows. The offline reader independently decodes every gateway and compares the compact results with the detail receipt.

The detail audit reads all 561 authenticated shards. It recomputes connectivity and signed tree signatures, checks every search field, station route and receiver filter, and compares all three pairs of cuts. A receiver survey may gain missing face readings only if each known reading, including a measured zero, persists. A partial survey still records a delivery. The boundary check reads the strict guards and walks both faces of every excluded seam. Every excluded component must reach a face outside the reporting core. A control rejects an excluded component whose faces are all internal.

The independent replay returned the released native audit bytes for every cut. Boundary seams include crossings even when only one owner reports. Some seams have two complete faces and connect to another seam where a face runs out of the core.

| Radius | Excluded seams | Of these, both faces in core | Truncated components | SHA-256 of reproduced native audit |
| ---: | ---: | ---: | ---: | --- |
| 2,582 | 980 | 41 | 900 | 467d7a3a0c61e6825596d228966227f8d1e34ff2d2fd26a27ee1325a1ad98735 |
| 3,000 | 1,138 | 59 | 1,037 | a614dc39772e6ed9c4334555ad0daabd46ded360b675fb79727fa17da3b711af |
| 7,904 | 2,805 | 116 | 2,590 | 59b35f95441f932273d1421ed281df41310e7367b02510b4da70def8025adf98 |

The audit covers persistent strict formations in the named acquisitions. It does not establish that this detector covers every physical excitation. The separate 3,000-step field experiment has a different readout.

### Earlier two-cut comparison

The radius-2,582 and radius-3,000 acquisitions use the same seed and native address base. The larger cut reproduces all 391,354 complete smaller footprints, 818,715 face records, 427,361 strict seams and 54,765 third-receiver records. Its wider boundary supplies 136,976 additional complete footprints. The comparison authenticates the two catalogue manifests and matches the native IDs and readings of each retained component. [Overlap receipt and both input hashes](../../docs/LSS/data/discovery/nested-small-cuts.json)

```sh
python3 compare_cuts.py R2582/catalogue R3000/catalogue --scratch SCRATCH_DIR --output comparison.json
```

## Face and encounter records

The original face and encounter views have a dedicated electric bench manifest. Its SHA-256 references bind the bench to the same native acquisition and complete defect catalogue. The face file contains real 5/6-step loops in both directions, with native addresses, slots, guards, formation ranks, oriented collar increments and reciprocal primary electric readings. The compressed SQLite encounter table contains every in-core enrolled quiet single–single meeting that followed both participants’ independently booked strict births. Both parties retain their distinct original partners. The enclosing component of a censored stock has ID zero in this table. The user can compare an ordinary observed quiet service and the two earlier formations without assigning an unbooked spin probability or energy spectrum to the meeting.

```sh
python3 benches.py MATERIAL RUN_MANIFEST_JSON OUTPUT/catalogue OUTPUT/benches --scratch SCRATCH_DIR
```
