"""Turn the v4 counts into the information tables of the excitation catalogue.

Usage: python report.py [COUNTS] [OUTPUT]

Reads counts.json from collect.py and the published census of the same run, checks
that both count the same pairs, bookings and arrivals, and writes the tables in the
schema oph.observer-census.information.v1 of the v3 catalogue. The entropy, mutual
information and posterior shift of each comparison follow the v3 report
(observer_census/information/report.py in RER) line for line, with 48 decimal digits.
Shots 1 and 2 of the v3 report repeat the v3 idle exchange in simulation; the v4 run
has shot 0 only, so the v4 tables carry route_0 and charge_pair_0 alone.
"""

from decimal import Decimal, localcontext
from itertools import product
import hashlib
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
DATA = HERE.parents[2] / "docs" / "LSS" / "data" / "reciprocal_seam_v4"
MANIFEST = "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07"
RUN = "level202-r13952"
RELEASE = "20261203-electric-seams-v1"
LOAD = ["vacancy", "single", "double"]
COST = [-3, 0, 1]
FLUX = [-3, 0, 3]
CHANGE = [-4, -3, -1, 0, 1, 3, 4]
EPS = Decimal("1e-36")
OFF = 4  # counts.json stores a charge or change q at index q + 4


def require(ok, what):
    if not ok:
        raise ValueError(what)


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def h(counts):
    c = [int(x) for x in np.ravel(counts)]
    require(min(c) >= 0 and sum(c) > 0, "Empty population or negative count")
    n = Decimal(sum(c))
    return sum(Decimal(x) * (n.ln() - Decimal(x).ln()) for x in c if x) / (n * Decimal(2).ln())


def number(value):
    return float(round(value, 12)) or 0.0


def row(key, observer, reading, labels, counts):
    c = [int(x) for x in counts]
    require(len(set(labels)) == len(labels) == len(c), "Alphabet")
    bits = h(c)
    ceiling = h([1] * len(c))
    require(-EPS <= bits <= ceiling + EPS, "Entropy bound")
    return dict(id=key, observer=observer, reading=reading, n=sum(c), counts=c,
                labels=list(map(str, labels)), bits=number(bits), max_bits=number(ceiling),
                support=sum(bool(x) for x in c))


def comparison(key, x, y, xlab, ylab, table):
    tab = np.asarray(table, dtype=np.int64)
    require(tab.shape == (len(xlab), len(ylab)), "Joint alphabet")
    hx = h(tab.sum(axis=1))
    hy = h(tab.sum(axis=0))
    joint = h(tab)
    gain = hx + hy - joint
    require(-EPS <= gain <= min(hx, hy) + EPS, "Mutual information bound")
    mass = int(tab.sum())
    for matrix, conditional in [(tab, joint - hx), (tab.T, joint - hy)]:
        avg = sum(int(q.sum()) * h(q) for q in matrix if q.any()) / mass
        require(abs(conditional - avg) < EPS, "Conditional chain rule")
    marginal = tab.sum(axis=1)
    evidence = []
    average = Decimal(0)
    for col in tab.T:
        size = int(col.sum())
        if not size:
            evidence.append(None)
            continue
        shift = sum(
            Decimal(int(count)) * (Decimal(int(count) * mass) / Decimal(int(prior) * size)).ln()
            for count, prior in zip(col, marginal, strict=True)
            if count
        ) / (Decimal(size) * Decimal(2).ln())
        require(shift >= -EPS, "Negative posterior divergence")
        average += size * shift
        evidence.append(dict(n=size, remaining_bits=number(h(col)), shift_bits=number(shift)))
    require(abs(average / mass - gain) < EPS, "Posterior identity")
    return dict(id=key, given_y=evidence, n=mass, x=x, y=y, x_labels=list(map(str, xlab)),
                y_labels=list(map(str, ylab)), counts=tab.tolist(), x_bits=number(hx),
                y_bits=number(hy), joint_bits=number(joint), x_given_y_bits=number(joint - hy),
                y_given_x_bits=number(joint - hx), mutual_bits=number(gain))


def report(counts_path, census_path):
    native = json.loads(counts_path.read_bytes())
    main = json.loads(census_path.read_bytes())
    for v in (native, main):
        require((v["run"], v["release"], v["manifest_sha256"]) == (RUN, RELEASE, MANIFEST), "Acquisition")
    require(native["shot"] == main["shot"] == 0 and native["charge_offset"] == OFF, "Shot and layout")
    through = native["last_exact_version"]
    prim = main["primary"]
    n = main["reporting"]
    require(native["reporting"] == n, "Reporting owners")
    load = np.array(native["load_to_settled"])
    total = load.sum(axis=1)
    after = load.sum(axis=0)
    inlet = np.array(native["inlet_load"])
    received = inlet.sum(axis=0)
    require(total.sum() == n and after[1] - total[1] == 2 * prim["strict"] + main["one_reporting_end"]["strict_slots"],
            "Settlement")
    require(received.sum() == native["origin_count"] and inlet[3].tolist() == [0, 0, 1], "Arrival coverage")
    missing = total - received
    readings, comparisons = [], []
    add = lambda *a: readings.append(row(*a))  # noqa: E731
    compare = lambda *a: comparisons.append(comparison(*a))  # noqa: E731
    add("observer0", "Observer 0", "Prepared load at first arrival", LOAD, received)
    add("reporting", "Reporting owners", "Prepared load", LOAD, total)
    add("settled", "Reporting owners", "Settled load", LOAD, after)
    compare("receipt", "Prepared load", f"Arrival through version {through:,}", LOAD, ["arrived", "missing"],
            np.column_stack([received, missing]))
    compare("inlet", "Recorded load", "Inlet at observer 0", LOAD, ["0", "1", "2", "home"], inlet.T)
    compare("load_repair", "Prepared load", "Settled load", LOAD, LOAD, load)
    charges = []
    for prefix, expected in (("initial", total), ("settled", after)):
        full = np.array(native[prefix + "_load_charge"])
        t = full[:, [q + OFF for q in COST]]
        require(t.sum() == full.sum(), "Charge alphabet")
        require(np.array_equal(t.sum(axis=1), expected) and t[0, 1] == expected[0] and t[2, 0] == expected[2],
                "Charge support")
        add(prefix + "_charge", "Reporting owners", prefix.capitalize() + " charge in e/3", COST, t.sum(axis=0))
        compare(prefix + "_charge", prefix.capitalize() + " load", "Charge in e/3", LOAD, COST, t)
        charges.append(t)
    data = np.array(native["enrolled_load_pair_outward_peer"])
    a = data.sum(axis=(0, 1))
    require(np.array_equal(a, np.fliplr(np.diag(a.sum(axis=1)))), "Peer copy")
    strict = data[0, 2] + data[2, 0]
    require(data[0, 2, 2].sum() == 0 and data[2, 0, 0].sum() == 0, "Supply orientation")
    s = np.stack([(a - strict).sum(axis=1), strict.sum(axis=1)])
    guard = [prim[k] for k in ("quiet", "strict", "abstained")]
    require(s.sum(axis=1).tolist() == guard[:2] and native["abstentions"] == guard[2]
            and native["boundary_slots"] == main["one_reporting_end"]["primary_slots"]
            and 2 * sum(guard) + native["boundary_slots"] == 3 * n, "Guard coverage")
    require(int(s[1, 0] + s[1, 2]) == prim["moving"], "Strict transfers")
    add("guard", "Reporting pairs", "Primary decision", ["quiet", "strict", "abstained"], guard)
    add("primary", "Lower offset", "Primary electric change in e/3", FLUX, a.sum(axis=1))
    add("peer", "Higher offset", "Reciprocal electric change in e/3", FLUX, a.sum(axis=0))
    compare("peer_copy", "Lower offset change", "Higher offset change", FLUX, FLUX, a)
    compare("guard_primary", "Enrolled decision", "Lower offset change", ["quiet", "strict"], FLUX, s)
    pairs9 = [f"{x},{y}" for x, y in product(range(3), repeat=2)]
    compare("pair_primary", "Ordered input loads", "Lower offset change", pairs9, FLUX, data.sum(axis=3).reshape(9, 3))
    energy = ["0", "1/12"]
    coarse = np.array([[0, 1], [1, 0], [0, 1]], dtype=np.int64)
    add("primary_U", "Reporting pairs", "Zero-reference electric contrast", energy, a.sum(axis=1) @ coarse)
    compare("primary_U", "Lower offset change", "Zero-reference contrast", FLUX, energy, a.sum(axis=1)[:, None] * coarse)
    compare("guard_U", "Enrolled decision", "Zero-reference contrast", ["quiet", "strict"], energy, s @ coarse)
    compare("pair_U", "Ordered input loads", "Zero-reference contrast", pairs9, energy, data.sum(axis=3).reshape(9, 3) @ coarse)
    booked = main["booked"]
    b = np.array(native["booked_transfer_outward_return_delta"])
    idx = [i + OFF for i in CHANGE]
    direct = b.sum(axis=(1, 2))
    require(direct.sum() == booked["total"] and direct.sum() - direct[OFF] == booked["moving"]
            and b[:, :, OFF].sum() == direct.sum()
            and np.delete(b[:, OFF, :], OFF, axis=0).sum() == booked["outward_false_negative"], "Outward and return")
    routes = native["routes"]
    route = np.array(native["route_transfer"])
    published = main["signed_change_from_minus4_to_plus4"]
    require(sorted(routes) == sorted(published) and all(route[i].tolist() == published[r] for i, r in enumerate(routes)),
            "Booked routes against the published census")
    require(np.array_equal(direct, route.sum(axis=0)), "Booked archive")
    require(direct[[i for i in range(9) if i not in idx]].sum() == 0, "Transfer alphabet")
    out = b.sum(axis=2)[np.ix_(idx, idx)]
    require(out.sum() == direct.sum(), "Outward alphabet")
    compare("outward", "Idle transfer", "Outward reading", CHANGE, CHANGE, out)
    compare("returned", "Idle transfer", "Returned minus primary", CHANGE, [0], direct[idx, None])
    order = sorted(routes)
    route_table = np.array([route[routes.index(r)][idx] for r in order])
    add("booked", "Issuer", "Idle transfer in e/3, shot 0", CHANGE, route_table.sum(axis=0))
    compare("route_0", "Booking class", "Idle transfer", order, CHANGE, route_table)
    full = np.array(native["issuer_receiver_transfer"])
    pair_labels = list(product(COST, repeat=2))
    require(sum(int(full[x + OFF, y + OFF].sum()) for x, y in pair_labels) == full.sum(), "Settled charge alphabet")
    pair = np.array([full[x + OFF, y + OFF][idx] for x, y in pair_labels])
    keep = pair.sum(axis=1) > 0
    labels = [f"{x},{y}" for (x, y), k in zip(pair_labels, keep) if k]
    compare("charge_pair_0", "Issuer and receiver charges", "Idle transfer", labels, CHANGE, pair[keep])
    product_table = np.outer(a.sum(axis=1), a.sum(axis=0))
    control = comparison("independent", "First", "Unpaired second", FLUX, FLUX, product_table)
    require(control["mutual_bits"] == 0 and control["y_given_x_bits"] > 0, "Re-pairing")
    control = {k: v for k, v in control.items() if k.endswith("_bits")}
    lookup = {x["id"]: x for x in comparisons}
    require(lookup["guard_U"]["mutual_bits"] == lookup["guard_primary"]["mutual_bits"]
            and lookup["primary_U"]["x_given_y_bits"] > 0
            and lookup["pair_primary"]["mutual_bits"] > lookup["pair_U"]["mutual_bits"],
            "Lost sign or lost guard information")
    require(lookup["peer_copy"]["y_given_x_bits"] == 0 and lookup["returned"]["mutual_bits"] == 0
            and lookup["charge_pair_0"]["y_given_x_bits"] == 0, "Controls")
    substrate = dict(
        letters=7, load_multiplicities=[1, 5, 1], charge_thirds=[0, 1, 1, 1, 0, -3, -3],
        max_letter_bits=number(h([1] * 7)), uniform_letter_load_bits=number(h([1, 5, 1])),
        load_only_unresolved_upper_bits=number(Decimal(int(total[1])) * h([1] * 5) / n),
        load_charge_unresolved_upper_bits=number(Decimal(int(charges[0][1, 2])) * h([1] * 3) / n),
    )
    return dict(
        schema="oph.observer-census.information.v1",
        law="reciprocal_seam_v4",
        campaign=native["campaign"],
        run=RUN,
        release=RELEASE,
        manifest_sha256=MANIFEST,
        inputs_sha256={"counts.json": digest(counts_path), "census.json": digest(census_path)},
        observer0=dict(home=1597151118, through=through, closure_certified=False,
                       reporting_without_arrival=int(missing.sum())),
        rows=readings,
        comparisons=comparisons,
        substrate=substrate,
        controls=dict(unpaired_peer=control),
    )


if __name__ == "__main__":
    counts = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "counts.json"
    output = Path(sys.argv[2]) if len(sys.argv) > 2 else DATA / "information.json"
    with localcontext() as ctx:
        ctx.prec = 48
        result = report(counts, DATA / "census.json")
    output.write_text(json.dumps(result, separators=(",", ":")) + "\n")
    for r in result["rows"]:
        print(r["id"], r["n"], r["bits"])
    for c in result["comparisons"]:
        print(c["id"], c["n"], c["mutual_bits"])
