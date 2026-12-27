# Fixture of the sharing demonstration

The view `docs/player/level-view-sharing.js` settles a complete sphere in the
page with `docs/kernel/level-indexed/sharing.js` and computes every number it
shows with that file. After each run the page compares three digests of its own
run with `docs/kernel/level-indexed/sharing-data.json`. The test
`tools/level-view-sharing-test.mjs` compares the kernel with the files here.

The rule is the sketch form of the repair law: at each service a home publishes
the union of its previous page and the pages its three side neighbours
published one edition earlier. The sketch's twenty-home executable shares along
a path through the twenty homes. Its runs on Level 3 and larger
(`settle_level3.py`, `full_publication.py`) share across the three sides of
every home. The kernel and this fixture use the three sides on every sphere.

## Files

| File | What it holds | SHA-256 |
|---|---|---|
| `reference.json` | Output of the law's own code: screens, sharing runs and books of pages | `5ca7b893f06b415a758d5ff46da9cb80e0c8ae0a495cc38a12f4c5b53e5dd08a` |
| `records.json` | Extracts of the law's stored records, checked against the law's code by the generator | `c0fd052686c5a93a5621ddcbc3b740452c64a7bc3f546010e44447e9e6413b37` |
| `arrivals-4.npz` | Copy of the stored arrival array of Level 4 | `52ad305ccc3c7357f6d1ab6a46e27a20e2749a795654d1c0b951c342996e9266` |
| `arrivals-5.npz` | Copy of the stored arrival array of Level 5 | `a8beae8768d9b2b86fd1da2189646b66024e753b38a1767c9e4b8eb80acf863e` |
| `arrivals-6.npz` | Copy of the stored arrival array of Level 6 | `a51b011e86151ccee48dadf5bfa481c8f6182b5ded4cd52ed7ba99b1521f2204` |
| `make_fixture.py` | The generator of `reference.json`, `records.json` and the page data | `0c4e185e4d722c6774b75dc8810d0dc25c08af67beef504c64c4c27e85f81ee3` |

The generator also writes `docs/kernel/level-indexed/sharing-data.json`
(`18d6f35e0649843d0050b3b4080faafd7d42ed4600fabe96f17bc744d60c774f`): for
Levels 0 to 4 the number of homes, editions and side copies and the digests of
the side table, the arrival table and the originals on every page.

## How they were made

Nothing ran inside the law folders or on the archive volume. Byte-identical
copies of the source files were placed in a scratch folder `TREE`:

| Copy | Source | SHA-256 |
|---|---|---|
| `law-search/level_indexed_repair/screen.py` | the law's screen | `9af0c759ec5b0f0c66b99e3c7e288a2dda54fef8f0276452b9dda4c6a7429bed` |
| `law-search/sm_einstein_reference/screen.py` | the sketch's publication of pages | `00048640de24743f7a93cae92058e1f15ec27a67398dbe772c9f70d8823719af` |
| `law-search/sm_einstein_reference/settle_level3.py` | the sketch's sharing on the three sides | `2509239cb6247ab4d4689e90ae952f9c47fe0fe639805c881b6227669898c1e8` |
| `records/settlement.js` | `law-search/sm_einstein_reference/site/data/settlement.js` | `d0ee3afa90c62120cbc5bd32229e767f8419164653c912d9132dee8303150a00` |
| `records/full_publication.js` | `law-search/sm_einstein_reference/site/data/full_publication.js` | `b15c8190a15f3766fdd91b8beaf659420cea51ea85d60e5203ad7fcb4da164a1` |
| `records/consensus_view.js` | `law-search/sm_einstein_reference/site/data/consensus_view.js` | `d2765a1fcc6f153ebd47306016f2825e3a2b9dcf069e0147e9b72e076f5e99af` |
| `records/level3.js` | `law-search/sm_einstein_reference/site/data/level3.js` | `a7e239f99278ef93f0671bb4c3aa26e7fe8085d2e76b64a23597f318fc135c74` |
| `records/arrivals-{4,5,6}.npz` | `runs/oph-all-home-20261226/arrivals-{4,5,6}.npz` of the stored release `full-publication-and-deep-receivers-20261226-293f8ae458fd` | as in the table above |

The `MANIFEST.json` of that release lists the same digests for the four site
data files and the three arrival arrays.

    python3 -B make_fixture.py TREE OUT

writes `OUT/reference.json`, `OUT/records.json` and `OUT/sharing-data.json`,
which were copied here and to `docs/kernel/level-indexed/`. Interpreter:
Python 3.13.7 with NumPy 2.3.5. One run takes about 25 s and 0.8 GB.

The sketch's `screen.py` imports `Screen` from a module path of an earlier
layout of the workspace. The file at that path has the same bytes as
`law-search/level_indexed_repair/screen.py`, so the generator loads that file
and registers it under the name the import asks for. For the books of pages it
sets the sketch's module values `HOMES` and `NEIGHBOURS` to every home and its
three sides in side order. The source files stay unchanged.

## What the generator checks with the law's code

- `settle_level3.settle` gives the same pages and the same number of side
  copies in the listed and in the reversed service order on Levels 0 to 4.
- Every home first holds every original at edition 1 + its contact distance
  to the author, on Levels 0 to 4 (`graph_distances`).
- The sketch's `screen.settle` gives the same books in both service orders on
  Levels 0 to 2, and the past of every page equals the closure of the pages it
  names, as `audit_embedding` computes it.
- `_publish` reproduces a stored page and refuses an altered copy of one
  event with `Conflicting copies of event (h, 1)`.
- The law's code reproduces `settlement.js` (editions and side copies, the
  three sides of every home, the originals on every page, the complete
  edition of every home and the arrival of the reserved author's original),
  the neighbours of `level3.js` and `arrivals-4.npz` entry for entry.

## What `reference.json` holds

- `screens` (Levels 0 to 6): counts, digests of the corner, side and back
  tables, home 0, the four observer homes; corner points for Levels 0 to 2.
- `sharing` (Levels 0 to 4, every home an author): editions, side copies,
  digests of the arrival table and of the originals on every page, the
  complete edition of every home, nearest and farthest last home, and for
  Ada, Bea, Cal and Dee the originals on each page and the homes by contact
  count.
- `books` (Levels 0, 1 and 2 with 8, 14 and 10 editions): pages and related
  pairs in the book of every home at every edition, the digest of what every
  page rests on, the pages of each observer's last book, the pages two
  observers both hold with the related pairs among them, and the control of
  `_publish`.
- `made`: interpreter, digests of the three source files and the log.

## What the test reproduces

The ported screen, sharing rule and readers return the same tables, digests
and counts as `reference.json` on every level it covers, the same arrivals as
the three stored arrays (8 authors on 5,120, 20,480 and 81,920 homes), the
stored Level 3 settlement and screen, the publication summaries of Levels 4 to
6 and the stored consensus view of Levels 4 to 6 (the pages under page 3 of
home 0, what each rests on, and which of them home 0 and its three neighbours
hold at each edition). It also checks the reversed and shuffled service
orders, single services drawn at random, and the control of the comparison.
