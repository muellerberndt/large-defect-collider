# Fixture of the order demonstration

The view `docs/player/level-view-order.js` settles one stored opening of
`docs/kernel/level-indexed/inputs.json` in the page with the checked kernel
`docs/kernel/level-indexed/kernel.js` and computes every number it shows with
`docs/kernel/level-indexed/order.js`. The test `tools/level-view-order-test.mjs`
runs the same functions on the same openings and compares them with the files
here. It needs no page data of its own.

## Files

| File | What it holds | SHA-256 |
|---|---|---|
| `reference.json` | Output of the law's own code on the three stored openings | `fe2769ba92641650c77e23bc4cace9b8b803df57511d5519f1d003a9901e718c` |
| `make_fixture.py` | The generator of `reference.json` and of the copies below | `54642f26199e49474483b8902c77cf323bfb91887943efe2f0dd50cd91d70c2d` |
| `readings.json` | Copy of the law's stored acknowledgement record (`experiments/order/ack_readout`) | `0da7458014210018df495e7a54a63fdd01adcae4832dcebaf0e3b14bd9534fa7` |
| `ordinary.json.gz` | Copy of the stored capture behind it, sphere of size 4 | `fdd1f246b25aa13adc57e51a0b4e83a70dc8ce375f03f52b69b62e965529bb42` |
| `reversed.json.gz` | Copy of the stored capture with the receiving priority reversed | `3e286ea9a0572db0441906b4c5d8b291aa6e20d8bd07b345a410828e045aa29f` |
| `writer.json.gz` | Copy of the stored single-writer control | `1ceb45543f21d1c7547c90b090a696bdfac77a8f9b43e8a1a7915a6e64d2a0fa` |
| `measurements.json` | Copy of the law's stored interval record (`experiments/diamonds`) | `570889113a191fb1bc8899a44cbfdd2d0dcd962a889ed1a6ee4aa298bf23d380` |
| `verification.json` | Copy of the law's verification record (`evidence/verification.json`) | `c1e80bbf527f3954b36a3b2cff3a25679aa5d3166a52f855a3900ad9ea889a8d` |
| `L202-R50-Ada.jsonl.gz` | Copy of Ada's stored journal in the bounded run of radius 50 | `4a92257cca980f7107d4e6df0ae8db588cf59fc1ff90d4d5a0da4b398c24d564` |
| `L202-R50-Bea.jsonl.gz` | Copy of Bea's stored journal in the same run | `000034eb7aa73dcfa6e8a254d8fcd76e305aa4c7ecf0df5a9ab45b172c247b55` |

The two journals are byte copies of `R50/Ada.jsonl.gz` and `R50/Bea.jsonl.gz`
of the stored run `L202-R50-R150-20261227T020028Z`; the digests above are the
ones its `SHA256SUMS` lists. Their uncompressed text has SHA-256
`3d67b3932306654bd716ad6b35bebda8623a646d98c6e9026d837c01b81509f0` (Ada,
3,830 lines) and `6b00680c272f140fd258f7d04819611449f047ce6176ca6d8f32c8380a57c114`
(Bea, 3,790 lines).

## How they were made

Nothing ran inside the law folder or on the archive volume. Byte-identical
copies of the source files were placed in a scratch folder `LAW_COPY` in the
layout of the law folder `LAW` (the folder of the repair law's reference
program, which is not public):

    engine.py  opening.py  screen.py  ports.py  three_phase.py  service.c  rotor.c  verify.py
    data/L202-321-equal-stock-original.npz
    evidence/verification.json
    experiments/diamonds/intervals.py  experiments/diamonds/measurements.json
    experiments/order/ack_readout/read.py  capture.py  readings.json
    experiments/order/ack_readout/ordinary.json.gz  reversed.json.gz  writer.json.gz

    python3 -B make_fixture.py LAW_COPY STORED_RUN/R50

`STORED_RUN/R50` is the folder of the bounded run that holds `Ada.jsonl.gz` and
`Bea.jsonl.gz`; the generator only reads it. Without that argument it keeps
the two journal copies of this folder. The engine compiles `service.c` and
`rotor.c` with the system C compiler into a temporary library. Interpreter:
Python 3.13.7 with NumPy 2.3.5. One run takes about six minutes on one core.

## What `reference.json` holds

Every value comes from the law's code or from an explicit search over the
law's own journal entries. Nothing is taken from the browser code.

- `dial`, `bright`, `sectors`, `orientations`: `engine.dial` and
  `three_phase.bright`; `sectors` is the law's structural check of `verify.py`
  (credit 1 read with orientation 1, 2 and 0 gives sectors 1, 2 and 0).
- For each stored opening (`neighbours`: sphere of size 0, placement 12, 20
  homes; `deadline`: sphere of size 4, placement 1, 5,120 homes; `receipt`: the
  bounded region of radius 50 of the sphere of size 202, 3,226 homes), from
  `engine.Settlement` with the supplied and with the reversed receiving
  priority: payments, absorbed payments, receipts, the credit counts of Ada
  and Bea, the history digest (`fingerprint`), the acknowledgement table, the
  report tables of Ada and Bea, and the digest of each listed journal
  (`Settlement.journal`, one sorted-key line per entry; every book on the
  sphere of size 0, the drawn books elsewhere).
- `priority`: which totals agree between the two priorities, and how many
  books and entries change.
- `pooled`, `pasts`, `relations`: the drawn part of the default books (Ada,
  Bea and their neighbours) and its order, from the law's journal entries by an
  explicit closure; the causal past of sample entries over all books from
  `intervals.Books.past`.
- `oneBook`: the entries of Ada's book, the far ends they name, and the pairs
  ordered by her book alone, with her neighbours' books, and with all books.
- `clocks`, `clockPairs`: for each payment between two books that pay each
  other, the sender's version and credit at issue and the receiver's version
  and credit at receipt.
- `intervals`: `intervals.Books.measure` from credit 3 of Ada and of Bea.
- `tamper`: three edits of Ada's book, a search for a loop, and on the sphere
  of size 0 the law's own contact check (`verify.agreements`) on each edit.
- `ack`, `ackReversed`, `marks`: the law's `capture.capture` and `read.View`
  on the sphere of size 0 (sources 1 and 4) and on the bounded region (sources
  0 and 4), with the pair and the cut set by the generator, and the entries of
  Ada's and Bea's books that carry the report, the offer, the return and the
  acknowledgement.

## What the test reproduces from stored records of the law

- `readings.json`, byte for byte, from the three stored captures, and the two
  captures of the sphere of size 4 from the page's own settlement.
- The runs `50`, `reversed50`, `priorityDifferences` and
  `singleReleaseStockOne` of `measurements.json`, and without `--quick` the run
  `150` and `extensionDifferences` on the wide region of `extended.json`
  (3,212 homes and 528,965 receipts against 5,198 homes and 630,536 receipts
  between credits 3 and 195 of Ada).
- From `verification.json`: the structural sectors, the 3,070 agreed contacts
  on the sphere of size 0 (stored for placement 1 of the source labels, with
  the same 3,184 payments as placement 12), and the first report and
  acknowledgement on the sphere of size 4 (both priorities) and on the bounded
  region.
- Every entry of the two stored journals, field by field.

`node tools/level-view-order-test.mjs --stored STORED_RUN/R50` also compares
the two journal copies with the stored run.
