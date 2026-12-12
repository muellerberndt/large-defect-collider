"""Build compact remote comparisons from one pinned research revision.

--preview reads the working tree with a null revision. --verify checks the
selected inputs against the published file and never writes. This validates
the compressed records and scalar implications. The source studies replay
the apparatus, propagation and receiver inversion.
"""

import argparse
from cmath import phase
from collections import Counter
from fractions import Fraction as Q
from hashlib import sha256
from itertools import combinations, pairwise, permutations, product
import json
from math import cos, exp, hypot, sin
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / "docs/LSS/data/observer-readings/remote-readings.json"
OW = "model/candidate_laws/reciprocal_seam/openwave/"
REPO = "https://github.com/FloatingPragma/observer-patch-holography"
PIN = "117f6194d65af841bb678438ca15a5a48f64b7b4"
RELEASE = "20261203-electric-seams-v1"
LEVEL = {
    1: "af8af2c44fbe1e488c101cc5c00c36b556d5525c22e1cf24106615b139a4c7f3",
    4: "c2a013ac6c3938ee4dbab0f85574ebc0a70fc56f27e40c41aec6dae0c574fae6",
    202: "c13ed79a95c83f92dfc2f181ffbe23c0950550cdb9551cc4770e94538aed1cac",
}


def fields(data, *keys):
    return {k: data[k] for k in keys}


def scaled(values, unit):
    return [x / unit for x in values]


def receiver(d, v):
    """Check the line census, rounded contraction and independent error budgets."""
    times = d["waits"]
    assert len(set(times)) == len(times) == v["settings"] == 1353
    assert min(times) == v["first"] > 0 and max(times) == v["last"] <= 262144
    assert (
        v["contacts"] == d["inputs"]["listener"] == [52, 56]
        and d["inputs"]["distance"] == 7
    )
    w = d["phase"]
    f = [0] + [a - b for a in w for b in w if a != b]
    f.extend(s * (a + b) for i, a in enumerate(w) for b in w[: i + 1] for s in (-1, 1))
    assert len(w) == 26 and len(f) == len(times)
    assert min(y - x for x, y in pairwise(sorted(f))) > 1e-5 * d["phase_unit"]
    # Positive 2 by 2 defect of the prediction as an exact integer matrix.
    a, b = d["prediction"]
    assert len(a) == len(b) == len(w)
    x, y = [d["unit"] ** 2 - sum(r * r + i * i for r, i in z) for z in (a, b)]
    r = sum(i * k + j * t for (i, j), (k, t) in zip(a, b))
    s = sum(j * k - i * t for (i, j), (k, t) in zip(a, b))
    assert min(x, y) > 0 and x * y >= r * r + s * s
    assert v["filter_caps"] == [67, 21]
    assert (v["phase_error"], v["moment_error"], v["residual"]) == (1e-12, 1e-6, 1e-8)

    def budget(cap):
        eps = 26 * (v["residual"] + 2 * 262144 * v["phase_error"] * cap)
        return v["moment_error"] * cap + eps / 2, 2 * eps

    a, b = budget(67)
    g, h = budget(21)
    assert h < 1
    assert (
        set(v["measurements"])
        == set(d["measurements"])
        == {"compensated", "marked", "raw"}
    )
    for name, item in d["measurements"].items():
        assert len(item["moments"]) == len(times) and item["reference"][0] == d["unit"]
        assert all(
            len(row) == 4 and row[0] >= 0 and sum(x * x for x in row[1:]) < row[0] ** 2
            for row in item["moments"]
        )
        m = v["measurements"][name]
        # Scores rounded to 8 decimals, outer bounds to 7.
        upper = (m["trace"] + g) / (1 - h)
        err = a + b * upper
        assert -6e-9 < m["trace_upper"] - upper < 1.06e-7
        assert -1e-10 < m["error"] - err < 1.01e-7
        assert -6e-9 < m["witness"] - err - m["lower"] < 1.06e-7
    return dict(
        owners=v["contacts"],
        distance=d["inputs"]["distance"],
        stationary=d["inputs"]["stationary"] / d["unit"],
        field_unit=d["field_unit"] / d["unit"],
        **fields(
            v,
            "first",
            "last",
            "settings",
            "phase_error",
            "moment_error",
            "residual",
            "filter_caps",
        ),
    )


def aperture(d, b, p):
    """Rebuild the two-mode Gram and all four Schur minors in rational arithmetic."""
    matrix = b["matrix"]
    levels = b["weights_floor"]
    unit = b["unit"]
    assert unit == 10**12 and len(levels) == 26 and min(levels) > 0
    assert sum(levels) <= unit <= sum(levels) + 26
    err = Q(b["allowed_intensity_error"])
    assert err == Q(1, 10**7)
    gamma = Q(matrix["gamma"])
    shift = gamma / (1 + 2 * gamma)

    # Rational complex entries represented as (real, imaginary).
    def mul(z, w):
        x, y = z
        u, v = w
        return x * u - y * v, x * v + y * u

    def conj(z):
        return z[0], -z[1]

    slack = [
        [[Q(i == j) - shift * (i in (0, 3) and j in (0, 3)), 0] for j in range(4)]
        for i in range(4)
    ]
    x = y = r = s = 0
    for weight, col in zip(levels, zip(*d["prediction"], strict=True), strict=True):
        z = [(Q(a, d["unit"]), Q(b, d["unit"])) for a, b in col]
        R = [[mul(v, conj(w)) for w in z] for v in z]
        x += weight * R[0][0][0] / unit
        y += weight * R[1][1][0] / unit
        r += weight * R[0][1][0] / unit
        s += weight * R[0][1][1] / unit
        denom = 1 + R[0][0][0] + R[1][1][0]
        # Subtract (I - R/(1+tr R)) tensor conjugate(R).
        for i, j, k, lane in product(range(2), repeat=4):
            a1, a2 = R[i][j]
            term = mul(((i == j) - a1 / denom, -a2 / denom), conj(R[k][lane]))
            for f, value in enumerate(term):
                slack[2 * i + k][2 * j + lane][f] -= value
    # Independent Leibniz determinant expansion includes every rounded phase.
    assert matrix["minor_scale"] == 10**15 and len(matrix["minors_floor"]) == 4
    for n, minor in enumerate(matrix["minors_floor"], 1):
        re = im = 0
        for order in permutations(range(n)):
            t = ((-1) ** sum(i > j for i, j in combinations(order, 2)), 0)
            for i, j in enumerate(order):
                t = mul(t, slack[i][j])
            re += t[0]
            im += t[1]
        assert im == 0 and re * matrix["minor_scale"] // 1 == minor > 0

    def determinant(t):
        return (x - t) * (y - t) - r * r - s * s

    for key, value in zip(("b_bounds", "a_bounds"), p["gram_eigenvalues"], strict=True):
        lo, hi = map(Q, matrix[key])
        assert determinant(lo + err) * determinant(hi - err) < 0 and lo < value < hi
    lo, hi = p["gram_eigenvalues"]
    assert abs(x + y - lo - hi) < 4e-12 and abs(x * y - r * r - s * s - lo * hi) < 1e-12


def coverage(src, banks):
    d = src["electric.json"]
    b, p = src["coverage/bounds.json"], src["coverage/prediction.json"]
    for k in ("level", "release", "manifest_sha256"):
        assert b[k] == p[k] == d[k]
    assert b["owners"] == p["listener"] == d["inputs"]["listener"]
    assert p["one_moved"] == d["source_filter"]
    assert b["condition"] and b["witness_lower"] == banks["compensated"]["lower"]
    assert b["trace_upper"] == banks["compensated"]["trace_upper"]
    aperture(d, b, p)
    m = b["matrix"]
    gamma, beta = Q(m["gamma"]), Q(m["beta"])
    alpha = 1 - gamma
    a, f = [list(map(Q, m[k])) for k in ("a_bounds", "b_bounds")]
    tau = Q(572, 1000)
    eta = Q(b["multi_cap"])
    cap = Q(b["single_cap"])
    assert float(a[1]) == p["cap"] and a[1] / (a[1] + f[0]) < tau
    assert eta == alpha * (1 + tau) - 1 and cap == Q(2866, 100000)
    # All coefficients are separately affine over both calibration boxes.
    corners = []
    for g, h in product(a, f):
        assert (cap + alpha * tau * g) * (cap + alpha * tau * h) > alpha**2 * g * h
        corners.append(
            (
                beta**2 + beta * gamma * (g + h) + (2 * gamma - 1) * g * h,
                beta * (1 + gamma) + 2 * gamma * g + (2 * gamma - 1) * h,
                beta * (1 + gamma) + 2 * gamma * h + (2 * gamma - 1) * g,
            )
        )
    minima = list(map(min, zip(*corners)))
    assert min(minima) > 0 and minima == list(map(Q, m["coefficients_min"]))
    W, L = Q(13654, 10**6), Q(19096, 10**6)
    assert W < b["witness_lower"] and 0 < b["trace_upper"] <= L
    assert 0 < eta < W / L < 2 * alpha - 1
    net = W - eta * L
    limits = dict(
        nonempty_floor=W / beta,
        one_in_pair_floor=net / cap,
        filter_success_floor=net / ((2 * alpha - 1 - eta) * a[1]),
        bell_overlap_floor=(1 + W / L) / (2 * alpha),
    )
    for key, value in limits.items():
        assert Q(str(b[key])) == Q(value * 10000 // 1, 10000)
    assert set(p["results"]) == {"compensated", "uncompensated", "marked"}
    for key, t in p["results"].items():
        row = banks["raw" if key == "uncompensated" else key]
        pred = t["given_release"]
        prob = t["release_per_triple"]
        bell = t["bell_given_filter_success"]
        assert (
            abs(row["blank"] - t["blank_given_one_moved"]) < 6e-12
            and abs(row["total"] - prob) < 3e-12
        )
        assert 0 < pred["filter_success"] <= pred["one"] <= pred["nonempty"] <= 1
        assert abs(pred["filter_success"] * p["cap"] - t["s1"]) < 1e-12
        assert abs(2 * t["s1"] * bell - t["t1"]) < 2e-12
        assert abs(pred["filter_success"] * bell - pred["filter_and_bell"]) < 2e-12
        for k, v in pred.items():
            assert abs(prob * v - t["per_prepared_triple"][k]) < 2e-12
        assert (bell < 0.5) == (key == "marked")
        if key == "compensated":
            assert (
                pred["nonempty"] >= b["nonempty_floor"]
                and pred["one"] >= b["one_in_pair_floor"]
            )
            assert (
                pred["filter_success"] >= b["filter_success_floor"]
                and bell >= b["bell_overlap_floor"]
            )
    return dict(bounds=b, prediction=p)


def discharge(src):
    d, v = src["electric.json"], src["verdict.json"]
    p, u = d["inputs"], d["unit"]
    assert (
        d["release"] == RELEASE and d["level"] == 1 and d["manifest_sha256"] == LEVEL[1]
    )
    assert u == 10**11 and p["seed"] == 2026120113 and d["source_filter"] == "3/8"
    selection = float(Q(d["source_filter"]))
    contacts = []
    for pair, e, angle, z in zip(
        p["pairs"], p["shifts"], p["angle"], p["ordinary"], strict=True
    ):
        assert pair["loads"] == [2, 0] and pair["displacement"] == 3
        assert abs(108 * angle - 9 * u - 6 * e) <= 57
        assert abs(phase(complex(*z)) - angle / u) < 2e-11
        contacts.append(
            dict(
                **fields(pair, "owners", "seam", "rank", "slots"),
                incoming=e / u,
                angle=angle / u,
                contrast=scaled(z, u),
            )
        )
    assert [c["owners"] for c in contacts] == [[1, 3], [10, 11], [25, 66]]
    amplitude = hypot(*contacts[0]["contrast"])
    assert amplitude - 0.0004 > 0.9946
    assert (
        0.9946 * (1 + 0.05468 * 0.1) > 1 and (1 + (1 - 0.614 * 0.1) ** 2) / 2 > 0.94048
    )
    c = p["scale_control"]
    scale = float(Q(c["scale"]))
    counterfeit = dict(
        extra=c["extra"],
        shift=c["shift"] / u,
        scale=scale,
        theta=scale / 12,
        contrast=c["contrast"] / u,
    )
    prediction = amplitude**scale * cos(scale * (1 / 12 + c["shift"] / u / 18))
    assert abs(prediction - counterfeit["contrast"]) < 3e-11
    assert counterfeit["contrast"] > 0.99142 and counterfeit["theta"] > 0.09
    banks = {}
    for name in ("compensated", "raw", "marked", "uniform"):
        t = d["preparations"]["uncompensated" if name == "raw" else name]
        for k in ("one", "blank"):
            lo, hi = t["range_" + k][0], t["range_" + k][-1]
            assert 0 <= lo <= t[k] <= hi <= u
        assert 0 <= t["vacuum"] <= u - t["one"]
        witness = v["measurements"].get(name, {})
        banks[name] = dict(
            one=t["one"] / u,
            blank=t["blank"] / u,
            total=float(Q(t["blank"], u) * Q(d["source_filter"])),
            vacuum=t["vacuum"] / u,
            range_one=scaled(t["range_one"], u),
            range_blank=scaled(t["range_blank"], u),
            **{
                k: witness.get(k)
                for k in ("witness", "trace", "error", "lower", "trace_upper")
            },
        )
    assert banks["compensated"]["lower"] > 0.013654 and banks["raw"]["lower"] > 0
    assert banks["marked"]["witness"] < 0 and banks["uniform"]["witness"] is None
    assert banks["compensated"]["range_one"][0] > 0.99 and banks["raw"]["one"] < 0.81
    packets = [
        dict(wait=t, matched=m / u, fixed=b / u, reverse=r / u)
        for t, m, b, r in d["packets"]
    ]
    assert [r["wait"] for r in packets] == [0, 1, 7, 13, 150, 151, 1024, 262144]
    assert all(0.99 < x["matched"] <= banks["compensated"]["one"] for x in packets)
    assert packets[4]["fixed"] < 0.021 and packets[4]["reverse"] < 0.037
    return dict(
        preparation="Coherently keep exactly one moved lower among three signed strict writes. Entangle the dressed choice with a retained reference. After one local record, require all three inverse blanks before release.",
        scope="One is the calculated one-quantum weight after both selections. Blank is conditional on the first selection. Total counts both. A positive lower bound excludes separable replacement of the joint field under the stated calibration. It identifies neither moving charge nor entanglement on one seam alone.",
        controls="Compensate the incoming gradient, omit compensation, mark the location, or prepare the common direction. With no wait the compensated blank vanishes. Omitting the inverses leaves orthogonal stock labels. Packet overlaps are predictions on the compensated source.",
        apparatus="Supplied coherent filter, inverse, trusted reference and phases. Compare normalized electric squares on independent copies of one ensemble with common clock and mode calibration. Error budgets are assumptions on moments and frequencies.",
        sphere_sha256=p["archive_sha256"],
        extra=p["extra"],
        selection=selection,
        contacts=contacts,
        counterfeit=counterfeit,
        two_setting=dict(
            amplitude=round(amplitude, 10),
            error=0.0004,
            contrast_floor=0.9946,
            theta_upper=0.1,
            retention_floor=0.94048,
        ),
        receiver=receiver(d, v),
        packets=packets,
        banks=banks,
        coverage=coverage(src, banks),
    )


def delivered(d, r):
    u = d["scale"]
    paths = d["travel"][str(r["upper_from"])]
    assert [p[-1] for p in paths] == [12, 16, 19]
    assert sorted(p[0] for p in paths) == [10, 11, 36]
    # Replay every member, including the neutral upper and all zero currents.
    positions = d["neutral"]["sites"].copy()
    moves = [(*edge, -4) for edge in d["opening"]]
    for path, q in zip(paths, (0, 1, 1), strict=True):
        for x, y in pairwise(path):
            moves.append((x, y, q if x > y else -q))
    for i, ((x, y, q), entry) in enumerate(zip(moves, r["pulses"], strict=True)):
        assert [*sorted((x, y)), q] == entry and (y in positions) == (i < 2)
        j = positions.index(x)
        if i < 2:
            positions[positions.index(y)] = x
        positions[j] = y
    assert positions == r["end"] and positions[-1] == 7
    assert positions[d["neutral"]["sites"].index(r["upper_from"])] == 12
    prices = r["prices"]
    for v in prices.values():
        assert len(v) == len(moves) and all(lo <= hi for lo, hi in v)
    waited = prices[str(d["wait"])]
    peak = max(hi for lo, hi in waited)
    early = max(hi for lo, hi in prices["241"])
    immediate = prices["0"][-1][0]
    final = r["launch"][0] + waited[-1][0]
    assert peak < 0 and immediate > 0.13 * u and final > r["gradient"][1]
    assert (early <= 0) == (r["j"] == 52)
    return dict(
        record=r["j"],
        upper_from=r["upper_from"],
        travel=paths,
        bookings=len(moves),
        launch=r["launch"][0] / u,
        gradient=r["gradient"][1] / u,
        peak_upper=peak / u,
        instant_lower=immediate / u,
        early_upper=early / u,
        delivery_lower=final / u,
    )


def silence(src):
    d = src["receipt.json"]
    assert d["manifest"] == LEVEL[1] and d["release"] == RELEASE
    assert (
        d["opening"] == [[37, 78], [6, 20]]
        and d["wait"] == 5202
        and d["scale"] == 10**11
    )
    population = {}
    routes = []
    for name in ("neutral", "positive"):
        item = d[name]
        assert sorted(item["no_upper"] + [r["j"] for r in item["rows"]]) == list(
            range(81)
        )
        count = Counter()
        for r in item["rows"]:
            count[r["result"]] += 1
            if r["result"] == "delivered":
                assert name == "neutral"
                routes.append(delivered(d, r))
            elif r["result"] == "gradient":
                assert Q(r["gradient_gap_lower"], d["scale"]) > Q(d["allowance"])
            else:
                assert name == "positive" and r["j"] == 63 and r["result"] == "integer"
                b = r["barrier"]
                available = Q(
                    b["norm_before_upper"] + b["norm_after_upper"], d["scale"]
                )
                assert (
                    b["raw_integer_minimum"] - Q(b["gradient_squared"]) > available**2
                )
                barrier = dict(
                    record=r["j"],
                    minimum=b["raw_integer_minimum"],
                    gradient_squared=b["gradient_squared"],
                    norm_sum_upper=float(available),
                )
        assert count["delivered"] == item["delivered"]
        population[name] = dict(
            total=81,
            no_upper=len(item["no_upper"]),
            **{k: count[k] for k in ("gradient", "integer", "delivered")},
        )
    assert [r["record"] for r in routes] == [34, 43, 52]
    assert population["positive"]["integer"] == 1
    a = d["detectors"]
    assert a["listen"][1] == [[0, 16], [12, 16], [17, 19]]
    assert (
        a["contrasts"]
        == sum(
            len(a["send"][i]) * len(a["listen"][j])
            for i, j in ((0, 1), (2, 1), (1, 0), (1, 2))
        )
        == 34
    )
    assert Q(a["active"]["first"]) == Q(-2, 15) and Q(
        a["active"]["persistent"]
    ) < 0 < Q(a["expanded"]["persistent"])
    conditional = Q(len(routes), population["neutral"]["total"])
    return dict(
        preparation="Disclose all nine sharp charges. Keep all 81 words of each class. Exchange two occupied pairs, wait on continuing records, then deliver the middle three by full exchanges within one field interval.",
        scope="All 34 specified directed electric comparisons across the split stay silent. Only these destinations, opening moves and final delivery block are tested. The delivered group has a separated singleton.",
        controls="The same routes without the wait exceed the field allowance. At 241 updates only record 52 passes. The other groups can signal each other. An outside listening path restores a response.",
        apparatus="Exploratory wait and booked movements after disclosure. Launch and gradient bracket the initial and final gradient prices from below and above respectively. Peak changes exclude the empty prefix, communication, programming and detector costs.",
        sphere_sha256=d["sphere"],
        launch_sha256=d["launch"],
        sites=d["neutral"]["sites"],
        allowance=d["allowance"],
        wait=d["wait"],
        opening=d["opening"],
        early_wait=241,
        conditional=str(conditional),
        selection="1/108",
        overall=str(conditional / 108),
        population=population,
        routes=routes,
        detectors=a,
        barrier=barrier,
    )


def interaction(row):
    """Recover both pair contrasts directly from the rounded dipole prices.

    A group g carries the minority slot with probability p[g]. The mean
    product gives (1-p[g]-p[h])/54 per pair. For two distinct sites of
    one group the shared slot makes the actual coefficient six times that.
    """
    p = [Q(1, 6), Q(4, 6), Q(1, 6)]
    prices = {(x, y): (lo, hi) for x, y, lo, hi in row["resistance_bounds"]}
    assert len(prices) == 66 and all(0 < lo <= hi for lo, hi in prices.values())
    for field in ("gradient_pair_N_minus_P", "means_control"):
        totals = [Q(), Q()]
        for (i, x), (j, y) in combinations(enumerate(row["sites"]), 2):
            g, h = i // 3, j // 3
            coefficient = (1 - p[g] - p[h]) / 54
            if field == "gradient_pair_N_minus_P" and g == h:
                coefficient *= 6
            for k, v in enumerate(sorted(coefficient * t for t in prices[x, y])):
                totals[k] += v
        # Outward rounding of resistances costs < 1 unit since the sum
        # of absolute coefficients is below one. The final interval also
        # has an outward grid cost below one, in the same direction.
        assert all(abs(a - b) < 1 for a, b in zip(totals, row[field], strict=True))


def return_choices(row, base, layout, midpoint):
    """Five-ring price floors and a separate clock on the first four returns."""
    assert row["sites"] == base["sites"] and row["returns"] == base["returns"]
    assert row["neutral"] == base["cuts"][5]["three"][0]
    neutral = midpoint(row["neutral"])
    positive = list(map(midpoint, row["positive"]))
    assert len(positive) == 8 and min(positive) > neutral

    def clock(phases):
        assert len(phases) == 81
        return Q(sum(t * (1, 4, 1)[i % 3] for i, t in enumerate(phases)), 162 * 18)

    readings = row["clocks"]
    assert [r["probe"] for r in readings] == row["returns"][:4]
    for i, r in enumerate(readings):
        assert r["words"] == 3888
        assert clock(r["phase_108"]) == Q(r["N_minus_P"]) == Q(r["N"]) - Q(r["P"])
        if i < 3:
            assert Q(r["N_minus_P"]) == -Q(layout["probes"][i]["clock_P_minus_N"])
    result = []
    for width, case in zip((3, 4, 8), row["cases"], strict=True):
        assert case["count"] == width
        best = min(positive[:width])
        assert case["fixed_index"] == positive.index(best)
        a, b, gain = (midpoint(case[k]) for k in ("fixed", "conditional", "gain"))
        assert abs(a - neutral + best) < 1.51e-8 and abs(b - a - gain) < 1.51e-8
        assert a < 0 and gain > 0 and (b < 0) == (width == 3)
        if width != 4:
            key = "gap_three" if width == 3 else "gap_eight"
            assert case["conditional"] == base["cuts"][5][key]
        if width <= 4:
            phases = [r["phase_108"] for r in readings[:width]]
            assert max(map(clock, phases)) == Q(case["best_fixed_clock"])
            assert clock([max(v) for v in zip(*phases, strict=True)]) == Q(
                case["best_conditional_clock"]
            )
        result.append(
            dict(
                count=width,
                fixed=a,
                conditional=b,
                gain=gain,
                fixed_index=case["fixed_index"],
                best_fixed_clock=case.get("best_fixed_clock"),
                best_conditional_clock=case.get("best_conditional_clock"),
            )
        )
    return dict(
        fixed=result,
        positive_fixed=positive,
        fourth_clock=readings[3]["N_minus_P"],
        fourth_visibility_ppm=readings[3]["min_visibility_ppm"],
    )


def floors(data, cam, fixed):
    """Summarize the per-word minimum before averaging over assignments."""
    scale = data["scale"]
    assert scale == cam["scale"] == 10**8
    assert all(
        data[k] == cam[k] == fixed[k]
        for k in ("manifest_sha256", "release", "run", "scale")
    )
    assert fixed["fourth_owner"] == 1553016906

    def midpoint(band):
        lo, hi = band
        assert 0 <= hi - lo <= 1
        return (lo + hi) / (2 * scale)

    rows = []
    for name, row, layout, choices in zip(
        ("I", "II"), data["layouts"], cam["layouts"], fixed["layouts"], strict=True
    ):
        assert row["sites"] == layout["sites"] and len(set(row["returns"])) == 8
        assert row["returns"][:3] == [p["probe"] for p in layout["probes"]]
        n, p, gap = map(Q, row["nine"])
        assert n - p == gap and 0 < gap < Q(1, 4)
        quarter, charged = row["quarter"], row["charged"]
        assert min(lo for lo, hi in quarter["minimum_remainders"]) > 0
        assert abs(midpoint(quarter["gap"]) - (gap - Q(1, 4))) < 5.1e-9
        # The exceptional triple has weights 1, 4, 1 for each of 27 placements.
        increments = [midpoint(x) for x in charged["increments"]]
        assert len(increments) == 81
        average = sum(v * (1, 4, 1)[i % 3] for i, v in enumerate(increments)) / 162
        assert abs(average - Q(charged["average"])) < 5.1e-9
        assert abs(min(increments) - Q(charged["minimum_increment"])) < 5.1e-9
        assert abs(midpoint(charged["gap"]) - (gap - Q(charged["average"]))) < 5.1e-9
        cuts = row["cuts"]
        assert [c["distance"] for c in cuts] == list(range(6))
        for c in cuts:
            assert c["three"][0] == c["eight"][0]
            for width in ("three", "eight"):
                a, b = map(midpoint, c[width])
                assert abs(a - b - midpoint(c["gap_" + width])) < 1.51e-8
        assert all(c["gap_eight"][0] > 0 for c in cuts)
        turn = next(c["distance"] for c in cuts if c["gap_three"][1] < 0)
        assert turn == (4 if name == "I" else 5)
        rows.append(
            dict(
                name=name,
                nine=list(map(float, (n, p, gap))),
                quarter_gap=midpoint(quarter["gap"]),
                minimum_increment=float(Q(charged["minimum_increment"])),
                average=float(Q(charged["average"])),
                charged_gap=midpoint(charged["gap"]),
                turn=turn,
                owners=[c["owners"] for c in cuts],
                neutral=[midpoint(c["three"][0]) for c in cuts],
                positive_three=[midpoint(c["three"][1]) for c in cuts],
                positive_eight=[midpoint(c["eight"][1]) for c in cuts],
                gap_three=[midpoint(c["gap_three"]) for c in cuts],
                gap_eight=[midpoint(c["gap_eight"]) for c in cuts],
                fourth_owner=fixed["fourth_owner"],
                **return_choices(choices, row, layout, midpoint),
            )
        )
    return dict(
        scope="Neutral minus positive field-work floors. At each depth from zero to five, minimize over the three or eight returns for each charge record before averaging. At five links compare the best fixed address with a choice conditioned on each charge record. The separate opening clocks use only the first four addresses. The quarter shifts the charged allocation. The charged-only control adds one ring just to the positive price. Array and gap midpoints have error at most 5 × 10⁻⁹. These assignments do not measure rest mass.",
        layouts=rows,
    )


def reference(src):
    d = src["record.json"]
    cam, small, u = d["level202"], d["level1"], d["interval_scale"]
    assert cam["manifest_sha256"] == LEVEL[202] and cam["release"] == RELEASE
    assert small["manifest_sha256"] == LEVEL[1] and u == cam["scale"] == 10**8
    assert cam["run"] == "level202-r7904" and cam["minimum"] == "17/108"

    def band(v):
        assert len(v) == 2 and v[0] <= v[1]
        return scaled(v, u)

    layouts = []
    for name, row, cross in zip(
        ("I", "II"), cam["layouts"], cam["cross_layout"], strict=True
    ):
        interaction(row)
        pair = band(row["gradient_pair_N_minus_P"])
        means = band(row["means_control"])
        assert pair[0] > max(means[1], float(Q(cam["minimum"])))
        assert len(row["resistance_bounds"]) == 66 and len(row["probes"]) == 3
        probes = []
        for p, g in zip(row["probes"], cross, strict=True):
            assert Q(p["clock_P_minus_N"]) == Q(p["tree_return"]) - Q(
                row["tree_pair_N_minus_P"]
            )
            whole = band(p["gradient_N_minus_P"])
            assert whole[1] < -0.026 and band(g)[1] < -0.02
            probes.append(
                dict(
                    **fields(p, "probe", "clock_P_minus_N", "tree_return"),
                    gradient_return=band(p["gradient_return"]),
                    gradient_N_minus_P=whole,
                    cross_layout=band(g),
                )
            )
        layouts.append(
            dict(
                name=name,
                **fields(row, "sites", "tree_pair_N_minus_P"),
                gradient_pair_N_minus_P=pair,
                means_control=means,
                probes=probes,
            )
        )
    assert [p["probe"] for p in layouts[0]["probes"]] == [
        p["probe"] for p in layouts[1]["probes"]
    ]
    # For each admissible completion subtract the least of all six
    # companion prices. Compare it with both nine-site pair contrasts.
    gap = -max(
        max(p["cross_layout"][1], p["gradient_N_minus_P"][1])
        for layout in layouts
        for p in layout["probes"]
    )
    assert gap > 0.0209
    runs = []
    for t in small["layouts"]:
        results = []
        for item in t["neutral_positive"]:
            lo, hi = item["whole"]
            assert lo <= Q(item["gradient"]) * u <= hi
            results.append(
                {
                    k: band(item[k])
                    for k in ("interaction", "whole", "companion", "radiation")
                }
            )
        assert t["contrast"][0] > 0
        runs.append(
            dict(
                sites=t["sites"], contrast=band(t["contrast"]), neutral_positive=results
            )
        )
    assert len(runs) == 2 and small["window"] == [24, 10]
    obs = small["readings"]
    assert len(obs) == 46
    for record in obs:
        assert abs(
            Q(record["weighted"], small["weighted_scale"]) - Q(record["target"])
        ) < Q(record["bias"])
    loop = obs[-1]
    assert loop["path"][0] == loop["path"][-1] and Q(loop["target"]) == 0
    complete = dict(
        level=1,
        **fields(small, "manifest_sha256", "launch_sha256", "engine_sha256", "window"),
        layouts=runs,
        paths=len(obs) - 1,
        max_bias=max(float(Q(r["bias"])) for r in obs),
        loop=dict(
            **fields(loop, "path", "initial"),
            weighted=loop["weighted"] / small["weighted_scale"],
        ),
    )
    return dict(
        **(
            {
                "floors": floors(
                    src["floor/floors.json"], cam, src["floor/fixed/fixed.json"]
                )
            }
            if "floor/floors.json" in src
            else {}
        ),
        preparation="Two Level 202 nine-site layouts with three matched companion addresses. Compare neutral minus positive gradient work using joint charge counts.",
        scope="The interaction contrast is positive after removing the companion term. Including the companion reverses the ordering on both camera layouts. Assigning the least companion price per unit charge to the nine also reverses their assigned contrast while preserving all whole readings. An isolated rest mass remains unresolved.",
        controls="The one-record clock reports positive minus neutral. Replacing joint charges by products of means changes the prediction. Level 1 uses different complete preparations, including a closed-loop pulse.",
        apparatus="Prepared contacts, field work, resistance bounds and a supplied companion reference. Level 202 intervals cover completions of the surveyed graph. The Level 1 finite clock checks are separate.",
        **fields(
            cam,
            "run",
            "component",
            "edges",
            "unknown_slots",
            "minimum",
            "camera_sha256",
            "clock_sha256",
        ),
        common_offset_gap_lower=gap,
        layouts=layouts,
        complete=complete,
    )


def free(src):
    d, c = src["records.json"], src["comparison.json"]
    assert d["manifest_sha256"] == LEVEL[4] and d["wait"] == 260 and d["guard"] == 2
    assert (
        d["rates"] == c["rates_per_record"] and c["price_unit"] == d["unit"] == 10**12
    )
    assert d["ages"] == [[], *[[k] for k in range(256)], [0, 1], [0, 128]]
    assert [r["after"] for r in c["comparisons"]] == [None, 0, 32, 64, 128]

    def contrast(p):
        assert p[0] == 0
        return complex(12 * p[1] / d["unit"] - 1, 1 - 12 * p[2] / d["unit"])

    z = [contrast(p) for _, p in d["calibration"]]
    omega = -phase(z[1] / z[0])
    assert (
        abs(omega - c["free_radians_per_record"]) < 1e-10
        and abs(omega - 1 / 36) < 2e-11
    )
    for record, out in zip(d["cases"], c["comparisons"], strict=True):
        r = out["after"]
        assert record["after"] == r and record["exchanges"] == (
            [] if r is None else [130 - r, 258 - r]
        )
        prices = record["prices"]
        values = []
        for i in record["records"]:
            original, mark = prices[i]
            assert abs(contrast(mark)) < 1e-10
            values.append(contrast(original))
        assert len(values) == 259 and prices[record["records"][0]][0] == out["unprobed"]
        delta = [v * values[0].conjugate() for v in values[1:]]
        observed = [v.imag / sin(2 * omega) for v in delta[:-2]]
        for k, x in enumerate(observed):
            t = 257 - k
            assert (
                abs(x - int(record["first_left"][t]) + int(record["first_centre"][t]))
                < 1e-8
            )
        assert abs(phase(delta[-1]) - out["phase_separated"]) < 1e-9
        assert abs(phase(delta[-2]) - out["phase_adjacent"]) < 1e-9

        def response(s):
            weights = [exp(-s * k) for k in range(256)]
            return sum(w * x for w, x in zip(weights, observed)) / sum(weights)

        for s, h in zip(d["rates"], out["normalized_response"], strict=True):
            assert abs(response(float(Q(s))) - h) < 1e-9
        if r is None:
            assert len(set(values[1:-2])) == 1 and out["half_per_record"] is None
        else:
            assert abs(abs(response(out["half_per_record"])) - 0.5) < 1e-8
            assert out["unprobed"] == c["comparisons"][1]["unprobed"]
    return dict(
        preparation="Load the full signed 403–400 column at 481–483. Move one colour for one record in each of 256 slots on separate copies. A second colour reads the crossing work.",
        scope="An idle pair registers the dose but cannot distinguish equal-dose timing at fixed duration without a schedule log. The half rate describes a terminal contrast. An intrinsic coupling onset remains unresolved.",
        controls="Marking the initial location removes contrast. Move two swaps 128 records apart at fixed one-time profiles and unprobed return. Compare adjacent and separated double visits.",
        apparatus="Supplied balanced charge, bridge phase, local record correspondence, visits and terminal analyzer. The after field counts available slots following the second swap. A null value denotes idle.",
        **fields(d, "owners", "writer", "reader", "visitor_seat", "wait", "guard"),
        sphere_sha256=d["sphere"],
        birth=[403, 400],
        slots=256,
        **fields(
            c,
            "free_radians_per_record",
            "rates_per_record",
            "price_unit",
            "comparisons",
        ),
    )


def build(research, revision):
    rows = {}
    for key, name, level, files, convert in [
        (
            "04",
            "charge_release",
            1,
            (
                "electric.json",
                "verdict.json",
                "coverage/bounds.json",
                "coverage/prediction.json",
            ),
            discharge,
        ),
        ("13", "silent_exit", 1, ("receipt.json",), silence),
        ("14", "common_reference", 202, ("record.json",), reference),
        ("23", "free_scale", 4, ("records.json", "comparison.json"), free),
    ]:
        folder = f"{OW}row_{key}/{name}"
        src, inputs = {}, {}
        if key == "14" and (
            revision or (research / folder / "floor/floors.json").is_file()
        ):
            files += ("floor/floors.json", "floor/fixed/fixed.json")
        for filename in files:
            path = f"{folder}/{filename}"
            raw = (
                subprocess.check_output(
                    ["git", "show", f"{revision}:{path}"], cwd=research
                )
                if revision
                else (research / path).read_bytes()
            )
            inputs[filename] = sha256(raw).hexdigest()
            src[filename] = json.loads(raw)
        if key == "04":
            assert src["verdict.json"]["source_sha256"] == inputs["electric.json"]
            assert (
                src["coverage/bounds.json"]["electric_sha256"]
                == inputs["electric.json"]
            )
            assert (
                src["coverage/prediction.json"]["source_sha256"]
                == inputs["electric.json"]
            )
        if "floor/floors.json" in src:
            assert src["floor/floors.json"]["parent_sha256"] == inputs["record.json"]
            assert (
                src["floor/fixed/fixed.json"]["floor_sha256"]
                == inputs["floor/floors.json"]
            )
        if key == "23":
            assert src["comparison.json"]["records_sha256"] == inputs["records.json"]
        rows[key] = dict(
            source=f"{REPO}/tree/{revision or 'main'}/{folder}",
            inputs=inputs,
            level=level,
            manifest_sha256=LEVEL[level],
            **convert(src),
        )
    assert rows["04"]["sphere_sha256"] == rows["13"]["sphere_sha256"]
    assert rows["13"]["launch_sha256"] == rows["14"]["complete"]["launch_sha256"]
    return dict(
        schema="oph.observer-census.remote-readings.v1",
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
