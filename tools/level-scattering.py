"""Build a portable replay from the completed boundary and marker books.

It reads the scattering records in the folder of the law (tools/law_dir.py) and writes
docs/player/level-scattering-data.js; --verify compares that file with the records."""

import argparse
from base64 import b64encode
from hashlib import sha256
import json
from pathlib import Path
import struct
from zipfile import ZipFile

from law_dir import LAW_DIR

ROOT = Path(__file__).resolve().parents[1]
STUDY = LAW_DIR / "experiments/current/one_unit_field/scattering"
OUT = ROOT / "docs/player/level-scattering-data.js"


def local_words(packet, name):
    raw = packet.read(name)
    sizes = struct.unpack_from("<38I", raw)
    pos = 4 * len(sizes)
    books = []
    for size in sizes:
        books.append(raw[pos : pos + size])
        pos += size
    assert pos == len(raw)
    return books


def boundary_memory():
    folder = STUDY / "memory"
    readings = json.loads((folder / "readings.json").read_text())
    sectors = json.loads((folder / "sectors.json").read_text())
    digest = sha256((folder / "books.zip").read_bytes()).hexdigest()
    assert digest == readings["booksSha256"]
    result = {}
    with ZipFile(folder / "books.zip") as packet:
        for seed in ("1553", "1559"):
            fixture = json.loads(packet.read(f"{seed}/fixture.json"))
            near, sink = fixture["near"], fixture["sink"]
            witness = sectors[seed]["sectors"]["3"]["witness"]
            assert witness["appointment"] == fixture["anchorGrants"]
            opened = local_words(packet, f"{seed}/before.bin")
            next_side = [
                (next(w & 7 for w in reversed(book) if w & 7 < 3) + 1) % 3
                for book in opened
            ]
            clocks = [sum((w & 7) >= 3 for w in book) for book in opened]
            options = {}
            for slot in range(64):
                stem = f"{seed}/{slot}"
                exposures = {}
                for suffix in ("science", "scan", "again", "restore"):
                    books = local_words(packet, f"{stem}-{suffix}.bin")
                    if suffix == "science":
                        sources = []
                        outlets = []
                        for u in range(32, 38):
                            net = sum(1 if w & 7 < 3 else -1 for w in books[u])
                            assert net in (0, 1)
                            if net:
                                sources.append(u)
                            if any(w & 7 == near[u].index(sink) for w in books[u]):
                                outlets.append(u)
                    elif suffix in ("scan", "again"):
                        tickets = []
                        for u in range(32, 38):
                            word = books[u]
                            pos = next(i for i, w in enumerate(word) if w & 7 < 3)
                            side = word[pos] & 7
                            tickets.append([u, side, clocks[u] + pos, near[u][side]])
                        exposures[suffix] = tickets
                    for u, book in enumerate(books):
                        clocks[u] += sum((w & 7) >= 3 for w in book)
                if len(sources) != 3:
                    continue
                mask = sum(1 << (u - 32) for u in sources)
                claim = readings["openings"][seed]["receipts"][str(mask)]
                assert outlets == witness["outlets"] and sources in witness["sources"]
                assert claim["firstBoundaryIssues"] == exposures["scan"]
                assert claim["outletMask"] == sum(1 << (u - 32) for u in outlets)
                assert [r[1] for r in exposures["scan"]] == [
                    r[1] for r in exposures["again"]
                ]
                options[mask] = dict(
                    first=exposures["scan"], repeated=exposures["again"]
                )
            assert len(options) == len(witness["sources"]) == 20
            assert (
                len({tuple(r[1] for r in v["first"]) for v in options.values()}) == 20
            )
            result[seed] = dict(
                appointment=witness["appointment"],
                outlets=witness["outlets"],
                near=near,
                sink=sink,
                openingSides=next_side,
                trials=options,
            )
    return dict(booksSha256=digest, openings=result)


def acquire():
    current = STUDY / "readback"
    mailbox = json.loads((current / "readings.json").read_text())
    single = json.loads((STUDY / "pulses.json").read_text())
    pairs = json.loads((STUDY / "pairs.json").read_text())
    assert (
        sha256((current / "books.zip").read_bytes()).hexdigest() == mailbox["archive"]
    )
    for name, filename in (
        ("single", "books.zip"),
        ("pair", "pair-books.zip"),
        ("hole", "hole-books.zip"),
    ):
        assert (
            sha256((STUDY / filename).read_bytes()).hexdigest()
            == mailbox["parents"][name]
        )
    parents = dict(mailbox["parents"], readback=mailbox["archive"])
    cases = {}
    with ZipFile(current / "books.zip") as packet, ZipFile(STUDY / "books.zip") as cold:
        for tag, case in mailbox["cases"].items():
            seed, arm = tag.split("/")
            meta = json.loads(cold.read(f"{seed}/apparatus.json"))
            pages = {}
            confirmations = {}
            for u in (0, 11):
                page = json.loads(packet.read(f"{tag}/only-{u}.json"))
                page["words"] = b64encode(bytes.fromhex(page["words"])).decode()
                pages[u] = page
                ack = json.loads(packet.read(f"{tag}/confirmation-{u}.json"))
                ack["words"] = b64encode(bytes.fromhex(ack["words"])).decode()
                confirmations[u] = ack
            science = case["science"]
            if arm == "orbit":
                # Independently recut both archived science phases at each local outlet.
                samples = {}
                for phase in ("isolated", "five"):
                    raw = packet.read(f"{tag}/{phase}.bin")
                    lengths = struct.unpack_from("<38I", raw)
                    assert len(raw) == 152 + sum(lengths)
                    intervals = list(
                        struct.iter_unpack(
                            "<6H", packet.read(f"{tag}/{phase}-gate-sizes.u16")
                        )
                    )
                    observations = []
                    for col, u in enumerate(range(32, 38)):
                        side = meta["near"][u].index(meta["sink"])
                        pos = 152 + sum(lengths[:u])
                        result = []
                        for size in intervals:
                            n = size[col]
                            result.append(
                                sum((w & 7) == side for w in raw[pos : pos + n])
                            )
                            pos += n
                        assert pos == 152 + sum(lengths[: u + 1])
                        observations.append(result)
                    samples[phase] = observations
                counts = [
                    [
                        k.count(0),
                        int(max(k) > 1),
                        int(any(x + y != 1 for x, y in zip(k, r[::-1], strict=True))),
                    ]
                    for k, r in zip(samples["five"], samples["isolated"], strict=True)
                ]
                assert (
                    counts
                    == case["readers"]["0"]["reports"]
                    == case["readers"]["11"]["reports"]
                )
            else:
                raw = packet.read(f"{tag}/science.bin")
                lens = struct.unpack_from("<38I", raw)
                counts = [
                    sum(
                        w & 7 == meta["near"][u].index(meta["sink"])
                        for w in raw[152 + sum(lens[:u]) : 152 + sum(lens[: u + 1])]
                    )
                    for u in range(32, 38)
                ]
                assert counts == science["localCounts"]
            cases[tag] = dict(pages=pages, confirmations=confirmations, bench=counts)
    return dict(
        archive=parents,
        memory=boundary_memory(),
        calibration=mailbox["calibration"],
        cases=cases,
        single={
            s: {
                u: {key: row[key] for key in ("shots", "outlets", "work", "workRange")}
                for u, row in by_source.items()
            }
            for s, by_source in single["cases"].items()
        },
        pair={
            tag: {
                key: row[key]
                for key in (
                    "pairs",
                    "withinTrialDoubleOccupation",
                    "bothAbsorbedSame",
                    "independentDifferentModes",
                    "independentIdenticalBosons",
                    "firstMeeting",
                )
            }
            for tag, row in pairs["cases"].items()
        },
    )


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--verify", action="store_true")
    args = ap.parse_args()
    if not __debug__:
        raise RuntimeError("Assertions required")
    js = (
        "const scatterEvidence = "
        + json.dumps(acquire(), separators=(",", ":"))
        + ";\n"
    )
    if args.verify:
        assert OUT.read_text() == js
    else:
        OUT.write_text(js)
    print(
        "Checked 20 private pages, 155,520 per-outlet orbit counts, source archives and local collecting sides."
    )
