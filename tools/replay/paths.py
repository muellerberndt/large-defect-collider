"""Replay the fifth-close cohort in PAIRS.md using only delivered reports."""

import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import sys

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
LAWS = ("spindle", "loom")
PIN = {
    "known": (
        "ef85f323a14f79bf09aba688bdedbb84afb9e25c174f05976971be1a47210767",
        "e3258697510fb6aa50601e39b25d72e198b694b72623e49ffa0cb7fb54b80902",
    ),
    "fresh": (
        "e4b24a40652213c479a4c57fe6aeb85832f3a66bed9da608deb9effa0224681c",
        "bac10280c2c4290091d6b02abd11de17a8baa23c5f7947859ebbd31c15674378",
    ),
}
START = 5
CUTOFF = np.log(20.0)


def check(ok, note):
    if not ok:
        raise ValueError(note)


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def read(folder, row, entry):
    """Two separate relay reconstructions, matched to the original release."""
    from model.candidate_laws.unison import observer

    for name in ("home.json", "pass.npz", "versions.npz"):
        check(
            digest(folder / name)
            == row["files"][name]
            == entry["source"]["files"][name],
            f"wrong source for {folder}/{name}",
        )
    log = json.loads((folder / "home.json").read_bytes())
    with np.load(folder / "pass.npz") as p, np.load(folder / "versions.npz") as v:
        tape, book = dict(p), dict(v)
    copies = [
        observer.delivered(log, tape, book, who, corner_bundle=True) for who in (0, 319)
    ]
    (a, p, ha, ra), (b, q, hb, rb) = copies
    check(
        a == b
        and a["level"] == 2
        and log["seed"] == entry["seed"]
        and a["passes"] == row["writes"] == entry["writes"]
        and entry["settled"]
        and not {0, 2} <= set(a["final_loads"])
        and [ra, rb] == row["receipts"]
        and ra["active_sha256"] == rb["active_sha256"],
        "unmatched receipts",
    )
    np.testing.assert_array_equal(ha, hb)
    for k in p:
        np.testing.assert_array_equal(p[k], q[k])
    # Verify the player's lossless load and sign timelines, including seal signs.
    x, y = [ROOT / "docs" / part for part in entry["parts"]]
    for path in (x, y):
        check(digest(path).startswith(path.stem), f"replay checksum {path}")
    from model.candidate_laws.chime import sphere

    loads = sphere._codes(a).reshape(320, -1, 3)[:, :, 2].T // 3 % 3
    with np.load(x) as shared, np.load(y) as private:
        np.testing.assert_array_equal(
            np.bitwise_xor.accumulate(shared["loads_xor"], axis=0),
            np.vstack([a["initial_loads"], loads]),
        )
        np.testing.assert_array_equal(private["hand"], book["hand"])
        np.testing.assert_array_equal(shared["seal"], book["seal"])
    return a, p, q, ha


def walk(start, words, peers):
    """Advance only along the appointments of the current home."""
    h = start
    own = int(words[h, START, 0] // 27)
    moves = []
    T = words.shape[1]
    for t in range(START, T):
        slot = 0
        while slot < 3:
            c = int(words[h, t, slot])
            check(c // 27 == own, "unreported change of identity")
            j = peers[h][slot]
            other = c // 9 % 3
            if other != 1:
                return dict(
                    start=start,
                    sign=own - 1,
                    path=moves,
                    end=h,
                    peer=j,
                    until=t + 1,
                    reason="meeting" if own == other else "cancel",
                )
            if c // 3 % 3 == own:
                slot += 1
            else:
                check(c // 3 % 3 == 1 and c % 3 == own, "wrong transfer")
                moves.append([t + 1, j])
                slot = peers[j].index(h) + 1
                h = j
    return dict(start=start, sign=own - 1, path=moves, end=h, until=T, reason="stop")


def cohort(info, tape):
    from model.candidate_laws.chime import sphere
    from model.candidate_laws.unison import charge_modes, charge_paths

    charge_modes.tally(info, tape)
    words = sphere._codes(info).reshape(320, -1, 3).astype(int)
    load = words[:, :, 2].T // 3 % 3
    start = load[START - 1]
    contacts = charge_modes.contacts(info)
    a, b, i, j = contacts
    left = words[a, START:, i].T
    flux = left // 3 % 3 - left // 27
    # Independent global ordering of moves, including reconnections after meetings.
    segments = charge_paths.tracks(contacts, start, flux)[0]
    tracks = []
    for h in np.flatnonzero(start != 1).tolist():
        item = walk(h, words, info["partners"])
        ref = segments.get((item["sign"], h), [])
        check(
            item["path"] == [[int(t) + START + 1, y] for t, _, _, _, y in ref],
            "contact enumerations disagree",
        )
        tracks.append(item)
    return tracks, a, b, flux, load[START - 1 :]


def probes(info, a, b):
    f = np.array(info["faces"])
    graph = np.zeros((f.max() + 1,) * 2)
    graph[f, np.roll(f, 1, axis=1)] = 1
    np.testing.assert_array_equal(graph, graph.T)
    d = graph.sum(axis=1)
    m = np.sqrt(6 / d)
    lam, v = np.linalg.eigh(m[:, None] * (np.diag(d) - graph) * m)
    check(
        lam[1] > 1e-4
        and np.ptp(lam[1:4]) < 1e-9
        and np.ptp(lam[4:9]) < 1e-9
        and lam[4] - lam[3] > 1e-4
        and lam[9] - lam[8] > 1e-4,
        "incomplete bands",
    )
    h = (m[:, None] * v[:, 1:9])[f].mean(axis=1)
    r = np.linalg.qr(h[a] - h[b], mode="r")
    h = np.linalg.solve(r.T, h.T).T
    w = h[a] - h[b]
    np.testing.assert_allclose(w.T @ w, np.eye(8), atol=1e-12)
    return h, w


def fit(x, z, y, sign):
    if len(x) < 2:
        return None
    x, z = x - x.mean(axis=0), z - z.mean(axis=0)
    if np.sum(z * z) > 1e-16:
        x -= z * (np.sum(z * x) / np.sum(z * z))
    power = np.sum(x * x)
    if power < 1e-16:
        return None
    se = float(np.sqrt(3 / power))
    gain = np.einsum("tn,tnr->r", x, y - y.mean(axis=0)) / power
    advantage = np.minimum(sign * gain - 0.5, 2 * sign * gain) / se**2
    return dict(q=gain.tolist(), se=se, passed=bool(np.min(advantage) >= CUTOFF))


def fields(h, close, opening, tracks, a, b, flux, loads):
    w = h[a] - h[b]
    total = (loads - loads[0]) @ h
    np.testing.assert_allclose(total[1:], (flux @ w).cumsum(axis=0), atol=1e-10)
    rows = [close @ w, opening[1:] @ w]
    y = np.stack((rows[0][START - 1 : -1], rows[1][START - 1 :]), axis=2)
    for tr in tracks:
        n = tr["until"] - START
        homes = np.full(n, tr["start"])
        for t, j in tr["path"]:
            homes[t - START :] = j
        np.testing.assert_array_equal(loads[np.arange(n), homes], 1 + tr["sign"])
        x = h[homes] - h[tr["start"]]
        z = total[:n] - tr["sign"] * x
        tr["field"] = [
            fit(x[i:j], z[i:j], y[i:j], tr["sign"])
            for i, j in ((0, n), (0, n // 2), (n // 2, n))
        ]

    # Rounded chart coefficients are for display only. H is centered in the viewer.
    return [np.round(row, 6).tolist() for row in rows]


def clocks(info, tape, hands, tracks, control):
    """Use the published clock reader, without any signs in the forecasts."""
    from model.candidate_laws.unison_spindle import (
        clock,
        clock_trial as trial,
        two_turns as turns,
    )

    mask = hands[0][: clock.STOP] != 0
    data = clock.design(info, (tape["lo"] - tape["hi"])[: clock.STOP], mask.astype(int))
    origins, tags = trial.routes(info, trial.reader.layout(info), data, mask)
    selected = (origins != data["receiver"]) & (tags[:, 1] != 0)
    d = data[selected]
    origin = origins[selected]
    wait, charge, steps = tags[selected].T
    index = {
        (int(t), int(h)): i for i, (t, h) in enumerate(zip(d["write"], d["receiver"]))
    }
    check(len(index) == len(d), "duplicate contact sign")
    signs, delta = [], []
    for law, answers in zip(LAWS, hands):
        p = turns.nominal(d, law == "spindle")
        low, high = turns.turns(d, wait, law == "spindle")
        rival = abs(low + high) ** 2
        observed = answers[d["write"] - 1, d["receiver"]]
        gain = turns.log_ratio(p, rival, observed > 0)
        target = control[law]
        check(
            len(d) == target["counts"]["arrivals"]
            and abs(gain.sum() - 1.0e-6 - target["arrival"]["receiver_total"]["score"])
            < 1.0e-4,
            "clock control did not reproduce",
        )
        signs.append(observed)
        delta.append(gain)
    used = set()
    for tr in tracks:
        tr["clock"] = []
        src = tr["start"]
        moves = Counter(t for t, _ in tr["path"])
        for t, end in dict(tr["path"]).items():  # Last home on that write.
            if t > clock.STOP or (t == tr["until"] and tr["reason"] != "stop"):
                break
            if end != src:
                idx = index[t, end]
                check(
                    idx not in used
                    and origin[idx] == src
                    and charge[idx] == tr["sign"]
                    and steps[idx] == moves[t],
                    "wrong arrival",
                )
                used.add(idx)
                tr["clock"].append(
                    [
                        t,
                        int(d["age"][idx]),
                        int(wait[idx]),
                        *[int(x[idx]) for x in signs],
                        *[float(x[idx]) for x in delta],
                    ]
                )
            src = end


def summary(tracks):
    rows = [r for t in tracks for r in t["clock"]]
    return dict(
        cohort=len(tracks),
        moving=sum(bool(t["path"]) for t in tracks),
        endings=dict(Counter(t["reason"] for t in tracks)),
        measured=sum(t["field"][0] is not None for t in tracks),
        resolved=sum(bool(t["field"][0] and t["field"][0]["passed"]) for t in tracks),
        splitMeasured=sum(all(t["field"]) for t in tracks),
        repeated=sum(all(r and r["passed"] for r in t["field"]) for t in tracks),
        arrivals=len(rows),
        clockPaths=sum(bool(t["clock"]) for t in tracks),
        differentWait=sum(r[1] != r[2] for r in rows),
        logGain=[sum(r[k] for r in rows) for k in (5, 6)],
    )


def build(rer):
    sys.path.insert(0, str(rer.resolve()))
    base = rer / "model/candidate_laws"
    registry = {
        e["id"]: e
        for e in json.loads((ROOT / "docs/data/experiments.json").read_bytes())[
            "experiments"
        ]
    }
    runs = {}
    basis = None
    for group, pins in PIN.items():
        controls = json.loads(
            (base / f"unison_spindle/clock_trial_{group}.json").read_bytes()
        )
        roots, manifests = {}, {}
        for law, pin in zip(LAWS, pins):
            root = base / f"unison_{law}"
            if group == "fresh":
                root = root / "clock_replica"
            path = root / "manifest.json"
            check(digest(path) == pin == controls[law]["manifest"], "wrong manifest")
            roots[law] = root
            manifests[law] = json.loads(path.read_bytes())
        for key in controls["spindle"]["runs"]:
            inputs = {law: manifests[law][key] for law in LAWS}
            spindle, loom = [
                read(
                    roots[law] / "records" / key, inputs[law], registry[f"{law}-{key}"]
                )
                for law in LAWS
            ]
            check(spindle[0] == loom[0], "different loads")
            for k in spindle[1]:
                np.testing.assert_array_equal(spindle[1][k], loom[1][k])
            np.testing.assert_array_equal(spindle[3] != 0, loom[3] != 0)
            info, p, q = spindle[:3]
            items = cohort(info, p)
            tracks = items[0]
            if basis is None:
                template = info["faces"]
                basis = probes(info, items[1], items[2])[0]
            check(template == info["faces"], "changed surface numbering")
            chart = fields(basis, p["close"], (q["lo"] + q["hi"]) / 2, *items)
            clocks(
                info,
                p,
                [spindle[3], loom[3]],
                tracks,
                {law: controls[law]["runs"][key] for law in LAWS},
            )
            runs[key] = dict(
                set=group,
                inputs=inputs,
                summary=summary(tracks),
                tracks=tracks,
                chart=chart,
            )
            print(key, runs[key]["summary"], flush=True)
    check(len(runs) == 12, "missing run")
    all_tracks = [t for r in runs.values() for t in r["tracks"]]
    return dict(
        basis=np.round(basis - basis.mean(axis=0), 7).tolist(),
        prefix=START,
        arms=LAWS,
        manifestSHA256=PIN,
        summary=summary(all_tracks),
        runs=runs,
    )


def controls():
    """A field meter insensitive to direction or responsive to pure drift must fail."""
    x = np.arange(40.0).reshape(-1, 1)
    z = np.sin(x)
    for sign in (-1, 1):
        y = np.stack([sign * x + z + 1, sign * x - 2 * z - 9], axis=2)
        row = fit(x, z, y, sign)
        np.testing.assert_allclose(row["q"], [sign, sign], atol=1e-12)
        check(
            row["passed"]
            and not fit(x, z, y, -sign)["passed"]
            and not fit(x, z, y * 0, sign)["passed"]
            and fit(x, x, y, sign) is None
            and fit(x * 0, z, y, sign) is None,
            "field control failed",
        )


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--rer", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args()
    controls()
    result = build(args.rer)
    print(result["summary"])
    args.out.write_text(
        json.dumps(result, separators=(",", ":"), allow_nan=False) + "\n"
    )
