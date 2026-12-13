"""Collect native weak comparisons and rerun the free rule on connected four-home copies."""

import gzip
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys

import numpy as np

from audit_sources import WEB, MANIFEST, N, check, digest
from weak_release import release, openings

TABLE = "7537d4f64fd7e4e39cc2ed1dc9587b0639efaa67f6c8f4ee206e61fcf82be13a"


def load(run, work):
    check(
        digest(run / "manifest.json") == MANIFEST
        and (work / "verified").read_text().strip() == MANIFEST,
        "release",
    )
    files = json.loads((run / "manifest.json").read_bytes())["files"]
    path = run / "material/summary.json"
    check(
        digest(path) == files["level202-r13952/material/summary.json"]["sha256"],
        "native summary",
    )
    charts = json.loads(path.read_bytes())["core_signed_chart_counts"]
    check([k for k, x in enumerate(charts) if x] == [30, 31], "chart coverage")

    def read(name, dtype, *shape):
        return np.memmap(work / name, dtype, "r", shape=(N, *shape))

    m = read("rows.u8", "u1", 24)
    g = read("neighbors.u32", "<u4", 3)
    v = read("reverse.u8", "u1", 3)
    ports = read("ports.u8", "u1", 3)
    keys = read("keys.u32", "<u4")
    el = read("electric.i8", "i1", 8)

    def edge(i, s):
        j, t = int(g[i, s]), int(v[i, s])
        check(
            g[j, t] == i and v[j, t] == s and max(ports[i, s], ports[j, t]) < 12,
            "reverse",
        )
        return dict(
            offsets=keys[[i, j]].tolist(),
            slots=[int(s), t],
            ports=[int(ports[i, s]), int(ports[j, t])],
        )

    def sample(i, s):
        j = int(g[i, s])
        h = int(g[i, m[i, 3]])
        return dict(
            birth=edge(i, m[i, 3]),
            booking=edge(i, s),
            trial=int(m[i, 10]),
            corrected=int(m[i, 17]),
            receiver_copy=int(m[j, 18 + v[i, s]]),
            held_copy=int(m[h, 22]),
        )

    def bridge(i, s):
        j = int(g[i, s])
        return dict(
            left=edge(i, m[i, 3]),
            middle=edge(i, s),
            right=edge(j, m[j, 3]),
            settled_thirds=el[[i, j], 6].tolist(),
        )

    def extended(i, s, l, r):
        path = bridge(i, s)
        j = int(g[i, s])
        path.update(left_end=edge(g[i, m[i, 3]], l), right_end=edge(g[j, m[j, 3]], r))
        return path

    return sample, bridge, extended


def main(rer, run, work, binary, output):
    sys.path.insert(0, str(rer.resolve()))
    sample, bridge, extended = load(run, work)
    census = json.loads((WEB / "census.json").read_bytes())
    old = json.loads((WEB / "observer-audit.json").read_bytes())
    ids = [str(r["owners"][0]) for r in old["records"]]
    lines = subprocess.check_output([binary, work, *ids], text=True)
    p, b = census["primary"], census["booked"]
    boundary = census["one_reporting_end"]
    axes = np.zeros((2, 3, 2, 9, 4), dtype=int)
    trials = np.zeros((2, 157, 4), dtype=int)
    samples = []
    patterns = []
    extended_rows = {}
    total = {}
    for line in lines.splitlines():
        name, *items = line.split()
        x = list(map(int, items))
        if name == "core":
            check(
                x
                == [
                    census["reporting"],
                    boundary["primary_slots"],
                    boundary["booked_slots"],
                    p["quiet"],
                    p["strict"],
                    p["abstained"],
                    p["moving"],
                    b["neither_formed"],
                    b["formed_third"]
                    - census["controls"]["third_receipts_all_three_core"],
                ],
                "census",
            )
            total.update(
                reporting=x[0],
                one_end=x[1],
                one_end_bookings=x[2],
                quiet=x[3],
                strict=x[4],
                abstained=x[5],
                nonzero_primary=x[6],
                held_bookings=x[7],
                missing_partner=x[8],
            )
        elif name == "book":
            check(
                x
                == np.sum(
                    list(census["signed_change_from_minus4_to_plus4"].values()), axis=0
                ),
                "bookings",
            )
            total.update(booked=sum(x), issuer_delta_minus4_to_plus4=x)
        elif name == "axes":
            axes[tuple(x[:4])] = x[4:]
        elif name == "trial":
            trials[tuple(x[:2])] = x[2:]
        elif name == "sample":
            arm, out, vacant, count, i, s = x
            samples.append(
                dict(
                    arm=arm,
                    result=out,
                    vacant=bool(vacant),
                    outside_count=count,
                    **sample(i, s)
                )
            )
        elif name == "open":
            check(x[0] == 1, "isolated pair")
            extended_rows[tuple(x[1:7])] = dict(
                count=x[7], first=extended(*x[8:]), **openings(x[1:7])
            )
        elif name == "bridge":
            separate, *rest = x
            pattern, count, i, s = rest[:6], *rest[6:]
            row = dict(
                isolated_footprints=bool(separate),
                pattern=pattern,
                count=count,
                first=bridge(i, s),
            )
            if separate:
                row.update(release(pattern))
                if tuple(pattern) in extended_rows:
                    row["outlets"] = extended_rows[tuple(pattern)]
            patterns.append(row)
        else:
            raise ValueError(name)
    check(
        axes[0].sum() == census["controls"]["third_receipts_all_three_core"]
        and axes[1].sum() == b["original_partner"]
        and trials.sum() == axes[0, :, :, 8].sum(),
        "routes",
    )
    z = axes[0, :, :, 6:9, :]
    check(
        z[:, :, :, [0, 2]].sum() == census["controls"]["third_z_lower"]
        and z[:, :, :, [1, 3]].sum() == census["controls"]["third_z_upper"],
        "charge labels",
    )
    # Distinct seam Z/Z retains only populations. Compare with the native pulse prescription.
    table = gzip.decompress(
        (
            rer / "model/candidate_laws/reciprocal_seam/coupled/tables.bin.gz"
        ).read_bytes()
    )
    check(sha256(table).hexdigest() == TABLE, "calibration")
    corr = np.frombuffer(
        table, "<f8", offset=len(table) - 120 * 157 * 3 * 3 * 2 * 8
    ).reshape(120, 157, 3, 3, 2)
    equal = np.clip((1 + corr[30:32, :, 2, 2, 1]) / 2, 0, 1)
    panel = []
    for a, c in [(0, 1), (1, 25), (25, 157)]:
        w = trials[:, a:c, :].sum(axis=-1)
        o = trials[:, a:c, :].sum(axis=(0, 1))
        p = equal[:, a:c]
        panel.append(
            dict(
                first=a,
                last=c - 1,
                labels=o.tolist(),
                predicted_equal=round(float((p * w).sum()), 6),
                model_sd=round(float((p * (1 - p) * w).sum() ** 0.5), 6),
            )
        )
    result = dict(
        run=run.name,
        manifest_sha256=MANIFEST,
        release=census["release"],
        seed=2026120202,
        shot=0,
        inputs={f: digest(WEB / f) for f in ["census.json", "observer-audit.json"]},
        table_sha256=TABLE,
        coverage=total,
        axes_order="route (third, original), drive (idle, one, two), source row parity, XX XY XZ YX YY YZ ZX ZY ZZ, LL UL LU UU (active first)",
        axes=axes.tolist(),
        trials_order="distinct ZZ by chart (30,31), trial 0..156, LL UL LU UU",
        trials=trials.tolist(),
        charged=panel,
        examples=samples,
        pattern_order="writes into A,C then settled A,C in e, then strict before bridge at A,C (1=yes)",
        columns="fresh copies counts 1..12: lower at H, lower at D, both, joint minus product, parked joint minus product, marked joint minus product",
        outlet_columns="counts 1..12: original four, shifted contiguous, split, both ends occupied, original with outlets parked, split with centre parked, both ends with centre parked, shifted when marked, split when marked",
        patterns=patterns,
    )
    output.write_text(json.dumps(result, separators=(",", ":")) + "\n")
    print(total, panel, len(patterns), sum(x["count"] for x in patterns))


if __name__ == "__main__":
    main(*map(Path, sys.argv[1:]))
