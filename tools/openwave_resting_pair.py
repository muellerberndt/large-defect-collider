"""Match a two-job purchase, free currents and a separate count at clearance."""

import argparse
from collections import Counter
from gzip import decompress
from hashlib import sha256
from itertools import product
import json
from pathlib import Path

from openwave_clock_prices import PASSIVE
from openwave_flight import frame
from openwave_reflection import reader

REV = "e481ec9077bafe2e76459d4d94f34002c7bbd941"
FOLDER = PASSIVE + "/price_current"
ROOT = (
    f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/"
    f"model/candidate_laws/level_indexed_repair/{FOLDER}"
)
OUT = (
    Path(__file__).resolve().parents[1] / "docs/player/data/openwave-resting-pair.json"
)
DIGESTS = {
    "receipts": "5e3904c429c1e8bcc472ef9484cee0928c2559af4def22265bcbbd0f126c4c8d",
    "second": "e558a59e0975db2796c6967faeb39553ed676330d3a6a8834ff92adb7c301fec",
}
FLAGS = [[0, 0], [1, 0], [0, 1], [1, 1]]
LABELS = ("Neither", "A alone", "B alone", "Both")


def read_run(here, law, name, case):
    raw = decompress((here / "resting_pair" / (name + ".json.gz")).read_bytes())
    assert sha256(raw).hexdigest() == DIGESTS[name]
    [(nodes, arms)] = [
        (n, a)
        for rev, flip, i, n, a in json.loads(raw)
        if not rev and not flip and i == case
    ]
    assert [a[0] for a in arms] == FLAGS
    sites, donors = (
        ((64784, 65248), (64791, 65201))
        if name == "second"
        else ((65163, 65165), (65252, 64786))
    )
    chart, _ = law["P"]["layout"](202, 0)
    panel = set(nodes)
    edge = {u for u in nodes if (set(chart[u][0]) | set(chart[u][1])) - panel}
    inside = panel - edge
    assert len(panel) == len(nodes) == 166 and len(edge) == 30 and set(sites) <= inside

    assert edge.isdisjoint(law["LOOPS"]["layout"](202, 0)[1].values())

    def books(page):
        return {u: bytes.fromhex(s) for u, s in zip(nodes, page, strict=True)}

    def tickets(q):
        sent, got = Counter(), Counter()
        for u, w in q.items():
            for op in w:
                d = op % 8
                assert d < 6
                if d < 3:
                    sent[u, chart[u][0][d], op // 8] += 1
                else:
                    got[chart[u][1][d - 3], u, op // 8] += 1
        assert {k: v for k, v in sent.items() if k[1] in panel} == {
            k: v for k, v in got.items() if k[0] in panel
        }
        return sent

    def net(q):
        # Only the thirty exterior books, excluding their mutual or outside links.
        total = 0
        for u in edge:
            out, payers = chart[u]
            for op in q[u]:
                d = op % 8
                if d < 3:
                    total -= out[d] in inside
                else:
                    total += payers[d - 3] in inside
        return total

    matched = {}
    costs, counts, late, sequence = [], [], [], []
    for flags, before, probes, page, after, *_ in arms:
        prior = tickets(books(before))
        assert prior == Counter(
            (u, v, 0)
            for u, f in zip(donors, flags, strict=True)
            if f
            for v in chart[u][0]
        )
        assert [prior[u, v, 0] for u, v in zip(donors, sites, strict=True)] == flags
        assert [tuple(p) for p, _ in probes] == list(product((1, 2), repeat=2))
        success = []
        for pair, words in probes:
            job = tickets({int(u): bytes.fromhex(w) for u, w in words.items()})
            jobs = Counter()
            for (u, v, _), n in job.items():
                assert u in sites and v in panel
                jobs[u] += n
            assert [jobs[w] for w in sites] == [
                g + f - 1 for g, f in zip(pair, flags, strict=True)
            ]
            if jobs == Counter(sites):
                assert matched.setdefault("jobs", job) == job
                success.append(pair)
        [paid] = success
        assert paid == [2 - f for f in flags]
        costs.append(sum(paid))
        free, restore = books(page), books(after)
        settled = tickets(free) + tickets(restore)
        assert matched.setdefault("settled", settled) == settled
        counts.append(net(free))
        late.append(net(restore))
        sequence.append(law["currents"](202, 0, free))
    assert costs == [4, 3, 3, 2] and counts == [88, 89, 89, 90] and late == [2, 1, 1, 0]
    if name == "second":
        assert matched["jobs"] == {(64784, 64881, 0): 1, (65248, 65201, 0): 1}
    return costs, counts, sequence


def export(candidate):
    here = candidate / FOLDER
    law = reader(here / "check.py")
    costs, counts, seq = read_run(here, law, "second", 54)
    *_, old = read_run(here, law, "receipts", 54)
    *_, control = read_run(here, law, "second", 3)
    forecast = (
        ((1, 1), (-1, -1)) * 8,
        ((-1, 0), (0, -1), (1, 0), (0, 1)) * 4,
        ((-1, 0), (1, 0)) * 8,
    )
    saved = [costs[0] - x for x in costs]

    def first_miss(observed, g):
        return next(
            (
                i
                for i, (z, y) in enumerate(zip(observed, forecast[g], strict=True))
                if z != y
            ),
            16,
        )

    assert [first_miss(q, g) for q, g in zip(seq, saved, strict=True)] == [
        12,
        14,
        16,
        16,
    ]
    assert old[2][:12] == forecast[2][:12] and control[1][:12] == forecast[0][:12]

    def values(data):
        return list(zip(LABELS, data, strict=True))

    def pair(z):
        return f"({z[0]}, {z[1]})".replace("-", "−")

    def word(q, j):
        return " ".join(str(z[j]).replace("-", "−") for z in q[:4])

    frames = [
        frame(
            "Buy two jobs",
            "To fill a site, have its neighbour pay through all three doors. Try neither site, either alone and both. Test each on fresh copies.",
            "A · 64784 and B · 65248",
            "Offer one or two grants each. At first service require one payment from A to 64881 and one from B to 65201.",
            "Each filled site saves one grant on these two payments. The bill excludes preparation.",
            *values(costs),
        ),
        frame(
            "Predict the turns",
            "On separate copies give all four preparations the same release budget. Let them run freely. For every grant saved, predict a quarter turn per mark.",
            "U · 65180",
            "Mark the ends of receipt groups from P and S in turn. P5 contains P’s fifth payment to U. S5 follows.",
            "Read the two currents from 24 books as an arrow. By convention (1, 1) and (−1, −1) both point the same way as (1, 0).",
            *values([("No turn", "¼ turn", "½ turn")[g] for g in saved]),
        ),
        frame(
            "Read both currents",
            "Take the first four marks on the two single preparations. For each loop, count payments in one direction minus those in reverse since the previous mark.",
            "U and the loop observers",
            "Read left to right at P5, S5, P6 and S6. The rows show the two components separately.",
            "Both singles start at (−1, 0) and turn a quarter turn each time. All four preparations follow their predicted patterns through S10.",
            *(
                (f"{label} · loop {loop}", word(seq[i], k))
                for i, label in ((1, "A"), (2, "B"))
                for k, loop in enumerate((1, 5))
            ),
        ),
        frame(
            "Compare neither and both",
            "Read the two currents together at the first two marks. Repeat for all six pairs of marks through S10.",
            "U and the loop observers",
            "The first entry counts loop 1 and the second counts loop 5.",
            "With neither site filled the currents reverse together, keeping the detector direction fixed. With both filled only the first current reverses, giving a half turn.",
            *(
                (f"{label} · {mark}", pair(seq[i][k]))
                for i, label in ((0, "Neither"), (3, "Both"))
                for k, mark in enumerate(("P5", "S5"))
            ),
        ),
        frame(
            "Keep watching",
            "Continue through S12 without changing the predictions. A single wrong component breaks the predicted pair.",
            "U and the loop observers",
            "Compare the first misses against the two predicted currents.",
            "With neither filled the first miss is P11. A alone misses the raw pair at P12, though its arrow still matches. B alone and both match through S12.",
            ("Expected · P11", pair(forecast[0][12])),
            ("Observed · P11", pair(seq[0][12])),
            ("Expected · P12", pair(forecast[1][14])),
            ("Observed · P12", pair(seq[1][14])),
        ),
        frame(
            "Check the outer books",
            "Take only the 30 workers with a link beyond the 166 enrolled workers. Count receipts from the 136 inside minus payments back to them.",
            "30 outer workers",
            "Close the count when the release clears, before replacing any missing units.",
            "Each grant saved adds one to the net count. Replacing the missing units afterwards brings all four totals to 90. The directed payment totals then agree too.",
            *values(counts),
        ),
        frame(
            "Keep the bills fixed",
            "Use the original sites Y and H on opening 54, then A and B on opening 3. Each setup gives the same four bills and the same four outer counts.",
            "U and the loop observers",
            "Read the first two marks after filling one site. A one-grant saving predicts a quarter turn.",
            "H alone gives a half turn. A alone on opening 3 leaves the detector direction fixed. The price alone cannot predict the motion across preparations.",
            *(
                (f"{label} · {mark}", pair(q[k]))
                for label, q in (("H on 54", old[2]), ("A on 3", control[1]))
                for k, mark in enumerate(("P5", "S5"))
            ),
        ),
    ]
    frames[0]["source"] = ROOT + "/resting_pair/SECOND_PLAN.md"
    frames[2]["source"] = ROOT.rsplit("/", 1)[0] + "/JOINT_CURRENT.md"
    frames[-1]["source"] = ROOT + "/resting_pair/PLAN.md"
    return [
        dict(
            id="resting-pair",
            title="Can the price of two jobs predict a turn at U?",
            rows=["OW-02", "OW-03"],
            source=ROOT + "/resting_pair/README.md",
            preparation="Opening 54 on the first bounded Level 202 patch, ordinary receipt order. The experimenters chose these two sites after screening early currents.",
            scope="The match through S10 was part of the selection. Grants measure work in a declared unit. This test identifies no particle, rest energy or universal clock rate.",
            frames=frames,
        )
    ]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Enable assertions.")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    raw = (
        json.dumps(export(args.candidate.resolve()), indent=2, ensure_ascii=False)
        + "\n"
    )
    if args.check:
        assert OUT.read_text() == raw
    else:
        OUT.write_text(raw)
