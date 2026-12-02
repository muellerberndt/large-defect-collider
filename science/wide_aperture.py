"""Join the released 104-ring screen cuts to Observer 0's authenticated first receipts.

Run from the collider checkout with --rer ../reverse-engineering-reality and
--cache /tmp/ldc-observer0-bands. Add --verify to check the published products.
"""
import argparse
import gzip
from hashlib import sha256
import json
from pathlib import Path
import struct

from volume_aperture import check, level13_reports, level202_reports


DATA = Path(__file__).resolve().parents[1] / "docs/LSS/data"
CONTEXT = DATA / "player-context"
THROUGH = 128
CONTEXT_PIN = "bffee74965406405b271d85405a950a0387c9df0a5f18ebac5b236bc790c3363"
APERTURE_PIN = "26fb800e624bde991b2fe811d335d525a721474262174025e6b43ccc4c6db482"


def pinned_json(path, digest):
    raw = path.read_bytes()
    check(sha256(raw).hexdigest() == digest, f"Source digest differs for {path.name}")
    return json.loads(raw)


def material_cells(entry):
    raw = gzip.decompress((CONTEXT / entry["file"]).read_bytes())
    check(sha256(raw).hexdigest() == entry["sha256"], "Native context digest differs")
    magic, count, gates, center = struct.unpack_from("<4s3I", raw)
    check((magic, count, gates, center) == (b"LDC1", entry["cells"], entry["gateways"], entry["center"]),
          "Native context header differs from its manifest")
    check(len(raw) == 16 + 26 * count + 9 * gates, "Incomplete context records")
    # The native cut stores offset, ring, packed mouths, and initial/settled loads.
    cells = {}
    for offset, ring, loads in struct.iter_unpack("<IH2xB17x", raw[16:16+26*count]):
        cells[offset] = (ring, loads & 3)
    check(len(cells) == count and cells[center][0] == 0, "Invalid native cell identities")
    check(max(ring for ring, _ in cells.values()) == entry["radius"] == 104, "Wrong native radius")
    return cells


def export(board, entry, journal, aperture, rer, cache):
    cells = material_cells(entry)
    center = entry["center"]
    check(journal["observer_offset"] == center and aperture["journal_sha256"] == journal["journal_sha256"],
          "Cut and journal identify different preparations")
    if board == "l13":
        reports, certified_through, inputs = level13_reports(cells, journal, cache)
    else:
        source = rer / "model/candidate_laws/reciprocal_seam/v3"
        reports, certified_through, inputs = level202_reports(cells, journal, source)
    check(certified_through >= THROUGH, "Incomplete central history in the requested interval")
    for station in aperture["stations"]:
        offset = station["offset"]
        reading = reports.get(offset)
        check(offset in cells and (list(reading) if reading else None) == station["report"],
              "Overlapping narrow and wide aperture receipts differ")
    origins = []
    for offset, (version, ingress, load) in sorted(reports.items()):
        ring, initial = cells[offset]
        check(ring <= version <= certified_through and load == initial and load in (0, 1, 2),
              "Origin time or load is inconsistent with the native cut")
        check((offset == center) == (version == 0) == (ingress == 3) and 0 <= ingress <= 3,
              "Invalid central ingress")
        if version <= THROUGH:
            origins.append([offset, version, ingress, load])
    check(center in reports and reports[center][0:2] == (0, 3), "Missing local first receipt")
    # An absent offset means no recorded first receipt in this interval. A quiet
    # cell with an authenticated zero-load receipt still has a row in origins.
    return {"format": 1, "board": board, "center": center, "through": THROUGH,
            "radius": entry["radius"], "cells": len(cells), "reported": len(origins),
            "origins": origins, "inputs": {**inputs, "context": entry["sha256"],
                                          "central_journal": journal["journal_sha256"],
                                          "narrow_aperture": APERTURE_PIN}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rer", required=True, type=Path)
    parser.add_argument("--cache", required=True, type=Path)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    apertures = pinned_json(DATA / "volume-apertures.json", APERTURE_PIN)
    journals = pinned_json(DATA / "observer-volume.json", apertures["observer_volume_sha256"])
    manifest = pinned_json(CONTEXT / "manifest.json", CONTEXT_PIN)
    for board in ("l13", "l202"):
        result = export(board, manifest["boards"][board], journals["boards"][board],
                        apertures["boards"][board], args.rer, args.cache)
        raw = (json.dumps(result, separators=(",", ":")) + "\n").encode()
        path = CONTEXT / f"{board}-origins.json.gz"
        if args.verify:
            check(gzip.decompress(path.read_bytes()) == raw, "Published wide aperture differs")
        else:
            with path.open("wb") as output:
                with gzip.GzipFile(filename="", fileobj=output, mode="wb", mtime=0) as stream:
                    stream.write(raw)
        print(f"{board}: {result['reported']}/{result['cells']}, through {THROUGH}, "
              f"SHA-256 {sha256(raw).hexdigest()}")


if __name__ == "__main__":
    main()
