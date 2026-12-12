"""Export the calibrated Level 1 charge prices from the pinned RER receipt."""

import argparse
from hashlib import sha256
from itertools import product
import json
from math import cos, hypot
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
RER = ROOT.parent / "reverse-engineering-reality"
PATH = "model/candidate_laws/reciprocal_seam/openwave/row_23/price_spectrum"
PIN = "9c5ee53f09551b5fa3a8e4ded6e51b1c8e49b1ec"
TARGET = ROOT / "docs/LSS/data/observer-readings/price-spectrum.json"
MANIFEST = "af8af2c44fbe1e488c101cc5c00c36b556d5525c22e1cf24106615b139a4c7f3"


def build(preview=False):
    def source(name):
        path = f"{PATH}/{name}"
        if preview:
            return (RER / path).read_bytes()
        assert re.fullmatch("[0-9a-f]{40}", PIN)
        return subprocess.check_output(["git", "show", f"{PIN}:{path}"], cwd=RER)

    files = {f: source(f) for f in ("records.json", "comparison.json")}
    digests = {k: sha256(v).hexdigest() for k, v in files.items()}
    d, c = map(json.loads, files.values())
    assert digests["records.json"] == c["records_sha256"]
    assert d["release"] == "20261203-electric-seams-v1" and (d["level"], d["seed"]) == (
        1,
        2026120113,
    )
    assert d["manifest_sha256"] == c["manifest_sha256"] == MANIFEST
    assert d["pairs"] == [[1, 3], [10, 11], [25, 66]] and d["receiver"] == [52, 56]
    assert d["bits"] == list(map(list, product((0, 1), repeat=3)))
    assert c["settings"] == len(set(d["ages"])) == len(d["ages"]) == 171
    assert c["exact_coverage"]["appointment_rank"] == 53
    assert c["exact_coverage"]["cyclic"] == [26] * 4
    assert c["hold"][-1] == 1103 and len(c["hold"]) == 14
    assert len(d["location"]) == 4
    assert all(
        x == resting == 9 - booked for *_, x, y, resting, booked in d["location"]
    )
    unit = d["unit"]
    assert unit == c["counts_per_scalar"] == 10**12
    probes = []
    for bank, q in zip(d["banks"], (1, -3), strict=True):
        assert q == bank["q"] and len(bank["colour_owners"]) == 9 - q
        for arm in bank["counts"]:
            assert len(arm) == 8
            assert all(abs(18 * w - 2 * q * e - q * q * unit) <= 12 for e, w, _ in arm)
        last = bank["counts"][d["ages"].index(1103)]
        probes.append(dict(q=q, last=last))
    assert len(c["lines"]) == 26
    for phi, r, a, b, err, blur, ideal in c["lines"]:
        assert r > 0 and hypot(a - 1, b) < err + 2e-11 and err < 2.9e-9
        assert abs(blur - cos(phi)) < 2.8e-9 and abs(ideal - cos(phi)) < 2e-11
    assert c["max_normalized_error_first_price_to_held"] < 1.3e-11
    return dict(
        schema="oph.observer-census.price-spectrum.v1",
        release=d["release"],
        level=1,
        seed=d["seed"],
        manifest_sha256=MANIFEST,
        archived=False,
        source_revision=PIN,
        source_path=PATH,
        source_sha256=digests,
        contacts=d["pairs"],
        receiver=d["receiver"],
        location=d["location"],
        location_columns=[
            "coin",
            "collar",
            "shift",
            "left",
            "right",
            "idle_left",
            "booked_left",
        ],
        preparation="Separate balanced copies. Read all three launch addresses, then no contact before the timed terminal swap. Equal probabilities across all eight locations. Both coins kept.",
        calibration="One c2 update per matched continuing local record under c3 and c6. Declared ground and price divisor 18. Calculated expectations, no sampling accuracy claimed.",
        limits="The same unknown timing filter and a common frequency-dependent gain can give identical prices. New poles, other charged records and other bands are outside the comparison.",
        hold=c["hold"],
        unit=unit,
        probes=probes,
        bits=d["bits"],
        last_columns=["electric", "local_price", "conserved_price"],
        **{
            k: c[k]
            for k in (
                "line_columns",
                "lines",
                "settings",
                "exact_coverage",
                "constant_max_gain_error",
                "blur_max_gain_error",
                "max_normalized_error_first_price_to_held",
            )
        },
    )


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Enable assertions")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--preview",
        action="store_true",
        help="Read working tree for integration, before pinning",
    )
    parser.add_argument("--verify", action="store_true")
    options = parser.parse_args()
    text = json.dumps(build(options.preview), indent=2) + "\n"
    if options.verify:
        if TARGET.read_text() != text:
            raise SystemExit("price-spectrum.json differs from the charge-price export")
    else:
        TARGET.write_text(text)
    print("Verified both signed probes and all 26 charge-price lines.")
