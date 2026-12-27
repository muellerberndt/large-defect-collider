"""Package the archived same-boundary experiment as observer books for the volume view."""

import argparse
import base64
from fractions import Fraction
from hashlib import sha256
import json
from pathlib import Path
from law_dir import LAW_DIR
import struct
import sys
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
LAW = LAW_DIR
STUDY = (
    LAW
    / "experiments/current/unlabelled_survey/paired_currents/measured_atlas/volume_field"
)
OUTPUT = ROOT / "docs/player/level-volume-data.js"
sys.path.insert(0, str(LAW))
from engine import Settlement, prepare  # noqa: E402


def build():
    lab = json.loads((STUDY / "material.json").read_text())
    earlier = json.loads((STUDY / "results.json").read_text())
    archive = STUDY / "material-books.zip"
    assert sha256(archive.read_bytes()).hexdigest() == lab["packetSha256"]
    a = prepare(0, seed=lab["seed"])
    parent = Settlement(a).advance()
    assert parent.settled and parent.fingerprint() == lab["parent"]
    readers = [*earlier["terminals"], earlier["interiorMeter"]]
    assert readers == lab["calibratingColumns"] == [0, 11, 14, 35, 28]
    ids = [u for u in range(a.sink) if a.active[u]]
    stations = {
        u: dict(
            openCredit=int(parent.credit[u]),
            openVersion=int(parent.credit[u] + parent.debit[u]),
            out=a.near[u].tolist(),
            incoming=a.priority[u].tolist(),
        )
        for u in readers
    }
    arms = {}
    with ZipFile(archive) as z:
        for key, funding in lab["settings"].items():
            data = z.read(key + ".bin")
            lengths = struct.unpack_from(f"<{len(ids)}I", data)
            offset = 4 * len(lengths)
            source = {}
            for u, length in zip(ids, lengths, strict=True):
                words = data[offset : offset + length]
                offset += length
                if u not in readers:
                    continue
                assert all((b & 7) <= 5 for b in words)
                intake = sum((b & 7) >= 3 for b in words)
                assert (
                    intake
                    == lab["native"][key][str(u)]
                    == int(lab["predictions"][key]["measuredLoad"][str(u)])
                )
                assert length - intake == intake + funding.get(str(u), 0)
                source[u] = base64.b64encode(words).decode()
            assert offset == len(data)
            arms[key] = dict(
                funding=funding,
                predictions=lab["predictions"][key],
                counts=lab["native"][key],
            )
            if key in ("A", "B"):
                arms[key]["words"] = source
    assert arms["A"]["funding"] == {"6": 6480, "8": 6480} and arms["B"]["funding"] == {
        "12": 6480,
        "16": 6480,
    }
    assert all(
        arms["A"]["counts"][str(u)] == arms["B"]["counts"][str(u)] for u in readers[:-1]
    )
    coarse = arms["A"]["predictions"]["singlePosition"]["28"]
    assert coarse == arms["B"]["predictions"]["singlePosition"]["28"] and Fraction(
        coarse
    ) == Fraction(14252614461, 919702)
    return dict(
        seed=lab["seed"],
        parent=lab["parent"],
        archive=lab["packetSha256"],
        stations=stations,
        boundary=earlier["terminals"],
        interior=earlier["interiorMeter"],
        arms=arms,
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    if not __debug__:
        raise RuntimeError("Assertions required")
    result = build()
    raw = "const volumeEvidence = " + json.dumps(result, separators=(",", ":")) + ";\n"
    if args.verify:
        assert OUTPUT.read_text() == raw
    else:
        OUTPUT.write_text(raw)
    print(
        "Verified four source preparations and all compact words of the five replayed observers."
    )
