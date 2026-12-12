"""Build the four release comparisons from a pinned research commit.

Use --verify to check the shipped JSON without changing it. Use --preview to
read a working checkout while drafting. Preview output has no pinned revision.
"""

import argparse
from cmath import exp as phase
from fractions import Fraction as Q
from hashlib import sha256
from itertools import product
import json
from math import exp, prod
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / "docs/LSS/data/observer-readings/release-comparisons.json"
OW = "model/candidate_laws/reciprocal_seam/openwave/"
REPO = "https://github.com/FloatingPragma/observer-patch-holography"
PIN = "7d0bf6f1b1562019254ddaa181177b793e602a1a"
RELEASE = "20261203-electric-seams-v1"
LEVEL = {
    1: "af8af2c44fbe1e488c101cc5c00c36b556d5525c22e1cf24106615b139a4c7f3",
    4: "c2a013ac6c3938ee4dbab0f85574ebc0a70fc56f27e40c41aec6dae0c574fae6",
    202: "c13ed79a95c83f92dfc2f181ffbe23c0950550cdb9551cc4770e94538aed1cac",
}
ARMS = ("release", "isolated", "fresh_or_marked", "twice_kick")


def fields(data, *names):
    return {k: data[k] for k in names}


def score_counts(record, trials):
    """Recompute all four conditional scores from counts before omitting the counts."""
    tags = (1, -1, 1j, -1j)
    z = [0j] * 4
    for tag, pair in zip(tags, record["counts"], strict=True):
        for coefficient, bank in zip((1, -1j), pair, strict=True):
            assert len(bank) == 4 and sum(map(sum, bank)) == trials
            for i, triple in enumerate(bank):
                assert len(triple) == 3 and min(triple) >= 0 and sum(triple) >= 2**30
                z[i] += (
                    tag.conjugate()
                    * coefficient
                    * (2 * triple[0] / sum(triple) - 1)
                    / 4
                )
    for k, stored in enumerate(record["scores"], 1):
        best = 0
        for labels in product(range(k), repeat=4):
            bucket = [0j] * k
            for i, label in enumerate(labels):
                bucket[label] += z[i]
            best = max(best, 0.5 + sum(map(abs, bucket)) / 8)
        assert abs(best - stored) < 5.1e-10


def memory(src):
    d = src["readings.json"]
    plain = src["ordinary.json"]
    cal = plain["calibration"]
    first = d["results"][0]["banks"][1]
    bank = first["observed"]["release"]["counts"][0][0]
    assert d["tags"][0] == d["settings"][0] == cal["setting"] == "1"
    assert d["results"][0]["owners"] == cal["owners"] == [1, 3]
    assert first["wait"] == cal["wait"] == 1
    assert sum(map(sum, bank)) == cal["trials"] == d["trials_per_setting"]
    assert sum(q[0] for q in bank) == cal["blanks"]
    x = 2 * Q(cal["blanks"], cal["trials"]) - 1
    assert x == Q(cal["contrast"]) and x - Q(2, 10000) >= Q(99142, 100000)
    assert Q(cal["theta_upper"]) == Q(9, 100)
    assert Q(cal["every_wait_lower"]) == 1 - Q(9, 100) * Q(614, 1000)
    assert plain["manifest_sha256"] == d["manifest_sha256"] and len(plain["arms"]) == 3
    assert Q(plain["joint_error"]) == Q(3, 10000)
    assert d["level"] == 1 and d["trials_per_setting"] == 2**33
    results = []
    for case in d["results"]:
        counts = case["certificate"]
        item = fields(case, "owners", "seam", "first_below_094_through_1024")
        item.update(
            {
                k: float(Q(counts[k]))
                for k in ("first_visibility_lower", "all_wait_floor")
            }
        )
        assert 0.94 < item["all_wait_floor"] < item["first_visibility_lower"] <= 1
        v = Q(counts["first_visibility_lower"])
        assert 1 - Q(case["moments"][2]) * (1 - v) / v == Q(counts["all_wait_floor"])
        banks = []
        for bank in case["banks"]:
            scores = {arm: bank["observed"][arm]["scores"] for arm in ARMS}
            for arm, row in scores.items():
                assert len(row) == 4 and all(0.5 <= v <= 1.00001 for v in row), arm
                assert row == sorted(row)
                score_counts(bank["observed"][arm], d["trials_per_setting"])
            assert max(scores["fresh_or_marked"]) < 0.5001
            assert scores["release"][3] > 0.94
            banks.append(dict(wait=bank["wait"], **scores))
        assert len(banks) == 10 and min(v["release"][2] for v in banks) < 0.939
        assert min(v["twice_kick"][3] for v in banks) < 0.94
        ordinary = plain["arms"][len(results)]
        assert case["owners"] == ordinary["owners"]
        for obs, bound, record in zip(
            banks, ordinary["banks"], case["banks"], strict=True
        ):
            a, b = record["observed"]["release"]["counts"][0]
            c = [
                complex(x - y - z, w + v - u) / cal["trials"]
                for (x, y, z), (u, v, w) in zip(a, b, strict=True)
            ]
            score = (1 + sum(map(abs, c))) / 2
            best3 = max(
                0.5
                + sum(abs(sum(y for y, k in zip(c, p) if k == j)) for j in range(3)) / 2
                for p in product(range(3), repeat=4)
            )
            axis = (
                0.5
                + max(
                    abs(sum(y * k for y, k in zip(c, p)))
                    for p in product((-1, 1), repeat=4)
                )
                / 2
            )
            assert obs["wait"] == bound["wait"]
            assert (
                0.972 < bound["four_lower"]
                and abs(score - 0.0003 - bound["four_lower"]) < 1.01e-8
            )
            assert abs(min(1.0, best3 + 0.0003) - bound["three_upper"]) < 1.01e-8
            assert abs(min(1.0, axis + 0.0003) - bound["one_axis_ceiling"]) < 1.01e-8
            obs["ordinary"] = fields(
                bound, "four_lower", "three_upper", "one_axis_ceiling"
            )
        results.append(dict(**item, banks=banks))
    assert [r["owners"] for r in results] == [[1, 3], [10, 11], [25, 66]]
    return dict(
        **fields(
            d,
            "seed",
            "tags",
            "settings",
            "spectator_bits",
            "trials_per_setting",
            "seed_pcg64",
            "class_error",
            "simultaneous_failure_upper",
        ),
        preparation="Simulated counts on three simultaneous strict births. Free waits, four phase tags and two terminal echo settings.",
        scope="Conditional equatorial overlaps for one to four message symbols in that order. The all-wait bound uses four symbols, an aligned phase frame and the calibrated chart.",
        controls="One isolated birth, a fresh or marked pair, and doubled electric kicks.",
        results=results,
        ordinary_calibration=cal,
    )


def response(src):
    r = src["receipt.json"]
    t = src["traces.json"]
    alt = src["dissolved/receipt.json"]
    assert alt["level1_manifest_sha256"] == LEVEL[1] and alt["probe"] == 0
    assert alt["geometry"]["all_A_readings"] == [[0, 16], [12, 16], [17, 19]]
    assert Q(alt["geometry"]["active"]["first"]) == -Q(2, 87)
    assert abs(Q(alt["geometry"]["expanded"]["persistent"])) > Q(1, 200)
    a = alt["supplied_real"]
    R = Q(a["residual_work"])
    assert Q(a["factor"]) == -Q(4, 3)
    assert Q(a["N"]) == Q(7, 18) + Q(16, 9) * R
    assert Q(a["P"]) == Q(5, 9) - Q(8, 9) * R
    assert Q(a["angle"]) == (Q(a["N"]) - Q(a["P"])) / 6 > 0
    n, p = alt["preparations"]
    for case, total in ((n, 7), (p, 10)):
        net = {a: 0 for a, _ in case["labels"]}
        for a, b, v in case["fields"]:
            net[a] = net.get(a, 0) + v
            net[b] = net.get(b, 0) - v
        assert len(case["fields"]) == 7
        assert net == {
            a: {1: 1, 2: 1, 3: 1, 4: 0, 5: -3}[stock] for a, stock in case["labels"]
        }
        assert sum(v * v for _, _, v in case["fields"]) == total
        assert Q(case["cost"]) == Q(total, 18) < Q(case["launch"])
    assert n["fields"][1:] == p["fields"][1:]
    assert (n["fields"][0], p["fields"][0]) == ([0, 4, 1], [0, 4, -2])
    assert -6 * Q(alt["transfer"]["angle"]) == Q(p["cost"]) - Q(n["cost"]) == Q(1, 6)
    assert r["window"] == t["window"] == [24, 10] and r["sensitivity"] == "1/200"
    limits = {}
    for key in ("neutral", "positive"):
        v = r["limits"][key]
        assert Q(v["floor"]) - Q(v["launch"]) == Q(v["margin"]) > 0
        assert r["frontier"][v["cheapest"]][key]["work"] == v["floor"]
        costs = {
            k: float(Q(v[k]))
            for k in (
                "launch",
                "floor",
                "margin",
                "first_cheap_strength",
                "minimum_connected_fraction",
            )
        }
        limits[key] = dict(
            **costs,
            protected=len(v["protected_sharp_indices"]),
            groups=r["controls"][key]["launch"]["groups"],
        )
    assert [v["protected"] for v in limits.values()] == [59, 48]
    assert (r["placements"], len(r["silent"])) == (786225, 5)
    traces = []
    for row in t["readings"]:
        value = row["weighted"] / t["grid"]
        assert abs(value - float(Q(row["signed"]))) < float(Q(r["leak"]))
        traces.append(
            dict(
                **fields(row, "case", "send", "listen", "signed"),
                opening=[n / t["grid"] for n in row["opening"]],
                weighted=value,
            )
        )
    assert {"null", "reverse", "other_end", "bridge_send"} <= {
        v["case"] for v in traces
    }
    return dict(
        **fields(
            r,
            "window",
            "sensitivity",
            "additional_error",
            "leak",
            "placements",
            "apertures",
        ),
        preparation="Three intact triples with one balancing probe. Each selected release has probability 1/108. A later choice stays within the sending group.",
        scope="Normalized electric response over up to 230 extra records. Field work before the terminal probes. A silent cut loses all detectable links across one split. Dissolved triples are outside the bound.",
        controls="A common signal, reversed choice, reciprocal endpoint and a bridge sender. Coarser resolution can remove the work gaps.",
        silent=len(r["silent"]),
        assignments=81,
        limits=limits,
        traces=traces,
        dissolved=dict(
            **fields(alt, "groups", "probe", "geometry", "transfer", "supplied_real"),
            endpoints=[
                fields(case, "labels", "fields", "cost", "affordable_sharp_count")
                for case in (n, p)
            ],
            scope="Static endpoints. Group A remains silent across its cut for internal exchanges. A path using outside holders can reconnect it. Reachability from the launch is unknown.",
        ),
    )


def clock(src):
    d = src["clock.json"]
    assert d["run"] == "level202-r7904"
    layouts = []
    for name, layout in zip(("I", "II"), d["layouts"], strict=True):
        probes = [offset for _, offset in layout["probes"]]
        banks = [layout["banks"][str(row)] for row, _ in layout["probes"]]
        delta = [b["mean_P_minus_N"] for b in banks]
        for b in banks:
            events = b["phase_probabilities"]
            assert len(b["words"]) == 81 and b["resolved"] == 3888
            assert sum(Q(weight) for _, weight in events) == 1
            assert -6 * sum(Q(angle) * Q(weight) for angle, weight in events) == Q(
                b["mean_P_minus_N"]
            )
            assert Q(b["P"]) - Q(b["N"]) == Q(b["mean_P_minus_N"])
        tracks = {}
        for j, tag in enumerate(("far", "near"), start=1):
            v = layout[tag]
            assert (Q(v["track_work"]) - Q(delta[0]) - Q(delta[j])) / 2 == Q(
                v["balanced_excess"]
            )
            tracks[tag] = dict(
                **fields(v, "track_work", "balanced_excess", "visibility_ppm", "phase"),
                links=len(v["path"]) - 1,
            )
        shift = layout["from_cuts"][str(layout["probes"][1][0])]["predicted_shift"]
        assert Q(delta[1]) - Q(delta[0]) == Q(shift)
        layouts.append(
            dict(
                name=name,
                probes=probes,
                delta=delta,
                shift=shift,
                minimum_visibility_ppm=min(b["minimum_visibility_ppm"] for b in banks),
                **tracks,
            )
        )
    mixed = Q(layouts[1]["shift"]) - Q(layouts[0]["shift"])
    assert mixed == Q(d["shared_exit_fit"]["mixed"])
    assert mixed / 4 == Q(d["shared_exit_fit"]["max_error_floor"]) == Q(1, 24)
    return dict(
        **fields(d, "run", "shared_exit_fit", "camera_record_sha256"),
        preparation="Two overlapping nine-site layouts, one external probe. Each selected class has probability 1/3456. Compare a transfer immediately before or after a free field update.",
        scope="Positive minus neutral field work at the original, opposite and near probes. The two reference tracks give opposite signs for the inferred neutral excess. Rest mass is unresolved.",
        controls="Moving the outside probe, changing the track and fitting one common exit price per location.",
        layouts=layouts,
    )


def derivative_weights(durations):
    """Interpolate z^n times the n-harmonic price change at z = exp(i d/18).

    The change vanishes at d=0. Differentiate its Lagrange polynomial at
    z=1. This check uses neither the research fit nor the echo matrices.
    """
    z = [phase(1j * d / 18) for d in durations]
    order = len(z) // 2
    coeffs = []
    for point in z:
        term = point**order * (1j / 18) / (point - 1)
        term *= prod((1 - other) / (point - other) for other in z if other != point)
        assert abs(term.imag) < 1e-12
        coeffs.append(term.real)
    return coeffs


def check_derivatives(case, trial, raw):
    local = derivative_weights([1, 2])
    joint = derivative_weights([3, 6, 9, 12])
    assert sum(map(abs, local)) < 2.5 and sum(map(abs, joint)) < 2.82
    assert raw["unit"] == 10**13 and trial["mark_and_idle"] == [0] * 8
    visits = trial["visits"]
    assert [(r["writer"], r["duration"]) for r in visits] == [
        (0, 1),
        (0, 2),
        (1, 1),
        (1, 2),
    ]
    for t, rate in enumerate(raw["rise"]):
        weight = sum(exp(-rate * k) for k in range(1, raw["horizon"] + 1))
        assert weight < 33 and 2 * 2.82 * weight * 9 * 2 / raw["unit"] < 4e-10
        scale = 9 * weight / raw["unit"]
        for i, j in product(range(2), repeat=2):
            price = sum(
                w * (visits[2 * i + k]["means"][t][j] - trial["baseline"][j])
                for k, w in enumerate(local)
            )
            assert (
                abs((-1) ** (i + j) * scale * price - case["matrix"][t][i][j]) < 1e-10
            )
        combined = sum(
            w * (row[t] - trial["joint_base"])
            for w, row in zip(joint, trial["joint"], strict=True)
        )
        assert abs(scale * combined / 2 - case["joined"][t]) < 1e-10


def cuts(src):
    c = src["comparison.json"]
    raw = src["records.json"]
    assert c["rise"] == raw["rise"] and len(c["rise"]) == 11
    assert len(c["trials"]) == 2 and raw["horizon"] == 1024
    trials = []
    for case, trial in zip(c["trials"], raw["trials"], strict=True):
        check_derivatives(case, trial, raw)
        assert trial["order"] == case["order"] and not any(trial["mark_and_idle"])
        assert case["held_max"] < 1e-6 and case["joined_max"] < 1e-6
        assert len(case["price"]) == len(case["spatial_half"]) == len(c["rise"])
        assert case["determinant"] < -1e-5
        (a, b), (u, v) = [case["price"][c["rise"].index(s)] for s in (0.1, 0.75)]
        assert a < 0 < b and abs(a * v - b * u - case["determinant"]) < 1e-12
        for (broad, fine), prediction, joint in zip(
            case["price"], case["forecast"], case["joined"], strict=True
        ):
            assert abs(broad - joint) <= case["joined_max"] + 2e-12
            assert (
                max(abs(broad - prediction[0]), abs(fine - prediction[1]))
                <= case["held_max"] + 2e-12
            )
        trials.append(
            fields(
                case,
                "order",
                "radius",
                "elastic_half",
                "bright",
                "static",
                "slow_half",
                "determinant",
                "price",
                "spatial_half",
                "held_max",
                "joined_max",
            )
        )
    return dict(
        preparation="Strict birth at 403–400 loaded onto 481–483–482. Two booked echoes every 12 records. A second colour pays the crossing price.",
        scope="Signed corrections to unit gain in broad and fine gradients, with inverse rise per cycle. Spatial half points interpolate the induced term on two links. No vacuum or absolute length calibration.",
        controls="A charge mark and idle echoes give zero induced response. Reverse the echo order and compare a joint two-cut visit.",
        owners=[481, 483, 482],
        birth=[403, 400],
        records_per_cycle=12,
        horizon=raw["horizon"],
        rise=c["rise"],
        trials=trials,
    )


def build(research, revision):
    rows = {}
    for key, name, level, files, convert in [
        ("04", "released_memory", 1, ("readings.json", "ordinary.json"), memory),
        (
            "13",
            "local_response",
            1,
            ("receipt.json", "traces.json", "dissolved/receipt.json"),
            response,
        ),
        ("14", "transfer_clock", 202, ("clock.json",), clock),
        ("23", "two_cut", 4, ("records.json", "comparison.json"), cuts),
    ]:
        folder = f"{OW}row_{key}/{name}"
        src, inputs = {}, {}
        for file in files:
            path = f"{folder}/{file}"
            if revision:
                raw = subprocess.check_output(
                    ["git", "show", f"{revision}:{path}"], cwd=research
                )
            else:
                raw = (research / path).read_bytes()
            inputs[file] = sha256(raw).hexdigest()
            src[file] = json.loads(raw)
        if key == "04":
            assert src["ordinary.json"]["source_sha256"] == inputs["readings.json"]
        first = src[files[0]]
        assert first.get("release", RELEASE) == RELEASE
        pin = (
            first.get("manifest_sha256")
            or first.get("level1_manifest_sha256")
            or first.get("manifest")
        )
        assert pin == LEVEL[level]
        rows[key] = dict(
            source=f"{REPO}/tree/{revision or 'main'}/{folder}",
            inputs=inputs,
            level=level,
            manifest_sha256=pin,
            **convert(src),
        )
    return dict(
        schema="oph.observer-census.release-comparisons.v1",
        release=RELEASE,
        revision=revision,
        rows=rows,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--research",
        type=Path,
        default=ROOT.parent / "reverse-engineering-reality",
        help="Research repository checkout",
    )
    parser.add_argument(
        "--preview",
        action="store_true",
        help="Use working files for an unpinned preview",
    )
    parser.add_argument(
        "--verify",
        action="store_true",
        help="Compare with the shipped JSON without writing",
    )
    args = parser.parse_args()
    if not __debug__:
        parser.error("Enable assertions for receipt validation")
    output = build(args.research, None if args.preview else PIN)
    raw = (
        json.dumps(output, ensure_ascii=False, allow_nan=False, indent=2) + "\n"
    ).encode()
    if args.verify:
        if TARGET.read_bytes() != raw:
            parser.exit(1, f"{TARGET.name} differs from the source measurements\n")
    else:
        TARGET.write_bytes(raw)
    print(
        ("Verified" if args.verify else "Built"),
        TARGET.name,
        output["revision"] or "working preview",
        sha256(raw).hexdigest(),
    )


if __name__ == "__main__":
    main()
