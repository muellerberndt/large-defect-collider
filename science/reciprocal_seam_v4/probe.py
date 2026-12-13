"""Matched stop after A–B, read by a fresh auxiliary double at B–X."""

from argparse import ArgumentParser
from collections import Counter
from fractions import Fraction
from functools import cache
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
from audit_sources import WEB, WIDTHS, MANIFEST, N, check, digest

PIN = "161baf823dbdb809627b254cf5c2020964460dc2"
ROOT = Path(__file__).resolve().parents[2]


@cache
def terms(op, left, right, flux=0):
    from model.candidate_laws.reciprocal_seam.electric import (
        repair_terms,
        swap_term,
        CHARGE_THIRDS,
    )

    rows = [
        json.loads(row)
        for row in subprocess.check_output(
            [ROOT / "target/release/lss", op, str(left), str(right), str(flux)],
            text=True,
        ).splitlines()
    ]
    check(sum(row["amplitude_halves"] ** 2 for row in rows) == 4, "probability")
    predicted = (
        repair_terms(left, right, flux)
        if op == "repair"
        else (swap_term(left, right, flux),)
        if op == "exchange"
        else ()
    )
    for row in rows:
        x, y = row["output"]
        z = flux + CHARGE_THIRDS[x] - CHARGE_THIRDS[left]
        check(
            row["candidate"] == PIN
            and row["input"] == [left, right]
            and row["operation"] == op
            and row["outward_flux_thirds"] == [z, -z],
            "instrument",
        )
    got = sorted(
        (
            r["output"],
            r["outward_flux_thirds"][0],
            r["coin"],
            r["collar"],
            r["amplitude_halves"],
        )
        for r in rows
    )
    expected = sorted(
        ([t.left, t.right], t.flux, *(t.collar or (None, None)), int(t.amplitude * 2))
        for t in predicted
    )
    if op == "withhold":
        expected = [([left, right], flux, None, None, 2)]
    check(expected == got, "independent branch expansion")
    return rows


def calibration():
    odds = []
    for label in range(7):
        p = sum(
            (
                Fraction(t["amplitude_halves"] ** 2, 4)
                for t in terms("repair", label, 6)
                if t["collar"] is not None
            ),
            Fraction(),
        )
        check(p == int(label == 0), "strict probe")
        odds.append(int(p))
    return odds


def controls(label, odds):
    block = {}
    for name, ops in {
        "booked": ["exchange"],
        "ordinary": ["repair"],
        "withheld": ["withhold"],
        "returned": ["exchange", "exchange"],
    }.items():
        a, b, f = label, 0, 0
        for op in ops:
            (row,) = terms(op, a, b, f)
            a, b = row["output"]
            f = row["outward_flux_thirds"][0]
        check(
            (a, b) == ((0, label) if name == "booked" else (label, 0)), "seat control"
        )
        block[name] = dict(AB=[f, -f], strict_BX=odds[b])
    check(
        block["booked"]["strict_BX"] == 0
        and all(
            block[k] == dict(AB=[0, 0], strict_BX=1)
            for k in ("withheld", "ordinary", "returned")
        ),
        "control",
    )
    return block


def read(run):
    check(digest(run / "manifest.json") == MANIFEST, "manifest")
    proof = json.loads((WEB / "observer-audit.json").read_bytes())
    cases = json.loads((WEB / "long_13952.json").read_bytes())["examples"]
    check(
        proof["manifest_sha256"] == MANIFEST
        and proof["history_sha256"] == digest(WEB / "long_13952.json"),
        "calibration",
    )
    native = {
        k: np.memmap(run / "material" / k, "u1", "r", shape=(N, w))
        for k, w in WIDTHS.items()
    }
    keys = native["keys.u64"].view("<u8").ravel()
    r = native["rows.u8"]
    g = native["neighbors.u32"].view("<u4")
    v = native["reverse.u8"]
    p = native["ports.u8"]
    e = native["electric.i8"].view("i1")
    core = native["core-mask.u8"].ravel()
    odds = calibration()
    panels = {
        key: controls(label, odds) for key, label in [("neutral", 4), ("negative", 5)]
    }
    coverage = Counter()
    out = []
    for ex, rec in zip(cases, proof["records"], strict=True):
        a, h, b = rec["rows"]
        check(
            rec["owners"] == ex["owners"] and keys[[a, h, b]].tolist() == ex["owners"],
            "addresses",
        )
        check(
            sha256(
                b"".join(z[[a, h, b]].tobytes() for z in native.values())
            ).hexdigest()
            == rec["source_sha256"],
            "source",
        )
        branch = "neutral" if e[a, 6] == 0 else "negative"
        check(
            panels[branch]["booked"]["AB"] == ex["booked"] == e[[a, b], 3].tolist(),
            "archived booking",
        )
        auxiliary = None
        for s in range(3):
            x, t = int(g[b, s]), int(v[b, s])
            if x in (a, h, b) or x >= N or not core[x] or r[b, 4 + s] >> 4 != 0:
                continue
            rank = int.from_bytes(r[b, 8 + 2 * s : 10 + 2 * s], "little")
            check(
                t < 3
                and g[x, t] == b
                and v[x, t] == s
                and r[x, 47] == 1
                and r[x, 4 + t] >> 4 == 0
                and ((r[b, 7] >> s) & (r[x, 7] >> t) & 1) == 1
                and e[b, s] == e[x, t] == 0
                and (r[b, 4 + s] & 3) == (r[x, 4 + t] >> 2)
                and (r[x, 4 + t] & 3) == (r[b, 4 + s] >> 2)
                and 0 < rank == int.from_bytes(r[x, 8 + 2 * t : 10 + 2 * t], "little"),
                "auxiliary",
            )
            auxiliary = dict(
                rows=[b, x],
                offsets=[int(keys[b]), int(keys[x])],
                slots=[s, t],
                ports=[int(p[b, s]), int(p[x, t])],
                rank=rank,
                source_sha256=sha256(
                    b"".join(z[[b, x]].tobytes() for z in native.values())
                ).hexdigest(),
            )
            break
        coverage[branch if auxiliary else "missing_" + branch] += 1
        out.append(dict(owners=ex["owners"], branch=branch, auxiliary=auxiliary))
    return dict(
        run=run.name,
        seed=2026120202,
        shot=0,
        manifest_sha256=MANIFEST,
        audit_sha256=digest(WEB / "observer-audit.json"),
        native_columns=PIN,
        kernel_sha256=digest(ROOT / "src/electric.rs"),
        scope="Separate terminal tests on fresh copies. B meets an added double at X after each A–B arm. AB is in thirds of e. The strict collar at B–X detects vacancy. Null auxiliary means no test.",
        strict_probability_by_label=odds,
        panels=panels,
        coverage=dict(coverage),
        cases=out,
    )


if __name__ == "__main__":
    ap = ArgumentParser(description=__doc__)
    ap.add_argument("research", type=Path)
    ap.add_argument("run", type=Path)
    ap.add_argument("output", type=Path)
    args = ap.parse_args()
    sys.path.insert(0, str(args.research.resolve()))
    result = read(args.run)
    print(result["coverage"], result["panels"])
    args.output.write_text(json.dumps(result, indent=2) + "\n")
