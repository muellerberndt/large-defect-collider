"""Extract the measured 2-to-28 reunion and independently check every native ticket."""

import argparse
import gzip
from hashlib import sha256
import json
from pathlib import Path
from law_dir import LAW_DIR

import numpy as np


ROOT = Path(__file__).resolve().parents[1]
LAW = LAW_DIR
STUDY = LAW / "experiments/current/one_unit_field/source_multiplicity"
TARGET = ROOT / "docs/player/level-reunion-data.js"


def extract():
    source = (STUDY / "exchange/rails.json").read_bytes()
    rails = json.loads(source)
    whole = rails["whole"]
    witness = whole["twoPaidInputsWitness"]
    assert witness["sources"] == [0, 2] and witness["distinctDoubleIntake"]
    raw = (STUDY / "dark_doors/books.json.gz").read_bytes()
    assert sha256(raw).hexdigest() == whole["nativeBooksSHA256"]
    suffix = json.loads(gzip.decompress(raw))["joint"]["0,2"]
    with np.load(LAW / "evidence/canonical/level-0.npz", allow_pickle=False) as parent:
        assert json.loads(str(parent["metadata"]))["history"] == whole["parent"]
        near, priority = parent["near"], parent["priority"]
        tape, starts = parent["tape"], parent["start"]
        old_lengths = parent["credit"] + parent["debit"]
        books = {
            u: bytes(tape[starts[u] : starts[u] + old_lengths[u]])
            + bytes.fromhex(suffix.get(str(u), ""))
            for u in map(int, np.flatnonzero(parent["active"]))
        }

    def endpoint(site, version, credit, op, ordinal, mask):
        assert old_lengths[site] < version <= len(books[site])
        prefix = books[site][:version]
        assert prefix[-1] == 8 * mask + op
        assert sum((w & 7) >= 3 for w in prefix) == credit
        assert sum((w & 7) == op for w in prefix) == ordinal

    before, paths, after = (
        witness["precedingIntakes"],
        witness["rails"],
        witness["nextDebits"],
    )
    for payer, ver, clock, side, ordinal, payee, v, c, mask in [
        *before,
        *paths[0],
        *paths[1],
        *after,
    ]:
        assert near[payer, side] == payee
        slot = priority[payee].tolist().index(payer)
        endpoint(payer, ver, clock, side, ordinal, mask)
        endpoint(payee, v, c, slot + 3, ordinal, mask)
    for path in paths:
        for p, q in zip(path, path[1:]):
            assert (p[5], p[6] + 1, p[7]) == tuple(q[:3])
    assert [(r[5], r[7]) for r in before] == [(2, 97), (2, 98)]
    assert [(r[-1][5], r[-1][7]) for r in paths] == [(28, 77), (28, 76)]
    assert [(r[0], r[1], r[2]) for r in after] == [(28, 156, 77), (28, 157, 77)]
    assert len({tuple(r[:5]) for r in [*before, *paths[0], *paths[1], *after]}) == 12
    return dict(
        law="level_indexed_repair/0.1",
        level=0,
        openingStock=4,
        placement=1,
        handSeed=1477,
        sources=witness["sources"],
        parentHistory=whole["parent"],
        nativeBooksSHA256=whole["nativeBooksSHA256"],
        studySHA256=sha256(source).hexdigest(),
        fields=rails["ticketFields"],
        intakes=before,
        paths=paths,
        departures=after,
    )


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Enable Python assertions.")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    encoded = (
        "globalThis.lirReunion = "
        + json.dumps(extract(), separators=(",", ":"))
        + ";\n"
    )
    if args.verify:
        assert TARGET.read_text() == encoded
    else:
        TARGET.write_text(encoded)
    print("Verified 12 native contacts across both occupied paths and both gate books.")
