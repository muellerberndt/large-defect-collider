"""Replay local comparisons, paid jobs and clock readings from observer books."""

import argparse
from gzip import decompress
from hashlib import sha256
import json
from pathlib import Path
from runpy import run_path
from openwave_flight import frame
from openwave_pitch import pitch

OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-local.json"
SOURCE = "https://github.com/FloatingPragma/observer-patch-holography/blob/13617aefa9cd621faf2ee08ec2bb9d5da86e491b/model/candidate_laws/level_indexed_repair/"
LOCAL = "experiments/particle_identification/joint/field_probe_x/reversible_command/continuation/lattice/same_clock/peer/choice/trine/quarter/four/stream/local/"
OBSERVER = "Observer 0"


def questions(folder):
    test = run_path(str(folder / "live.py"))
    words = test["readout"](
        json.loads(decompress((folder / "live.json.gz").read_bytes()))
    )
    base = test["BASE"]
    assert base == 87738
    a, c = [words[False, k, 1][-20:] for k in "AC"]
    same = words[False, "A", 0][-20:]

    def describe(v, reverse=False):
        peers = [3, 5, 7]
        if v < 3:
            return f"Pays {peers[v]}"
        return f"Gets from {peers[5 - v if reverse else v - 3]}"

    counts = [same.count(i) for i in range(6)]
    assert counts == [5, 4, 5, 2, 2, 2] and a[:14] == c[:14]
    return dict(
        id="local-phase",
        title="Can 0 tell two preparations apart for the same eight units?",
        rows=["OW-03"],
        source=SOURCE + LOCAL + "README.md",
        preparation="On bounded Level 202, 7 starts with 80,000 extra units. At their own 520th receipts, 19 gets two units and either 38 (A) or 23 (C) gets one. Count every issue and receipt at 0.",
        scope="OW-03 clock control. Two local schedules reveal different orders with the same channel counts. The earlier preparations can already be distinguished. Cyclic payments explain the result. A quantum phase and a self-starting physical frequency remain open.",
        frames=[
            frame(
                "Match the probes",
                "Add one unit at 0 at entry 87,706. Repeat at the specified local entries for fourteen units in all.",
                OBSERVER,
                "Entries 87,707 to 87,738",
                "The two probe records agree entry for entry. No clearance signal tells 0 when to act.",
                ("A entries", len(words[False, "A", 0]) - 20),
                ("C entries", len(words[False, "C", 0]) - 20),
                ("Grants", 14),
            ),
            frame(
                "Seven then one",
                "At entry 87,738 give 0 seven units. Give one more after 19 further entries.",
                OBSERVER,
                "Entries 87,739 to 87,758",
                "All twenty entries match on A and C. Each neighbour pays twice.",
                ("Issues", sum(counts[:3])),
                ("Receipts", sum(counts[3:])),
                (
                    "Differences",
                    sum(
                        u != v
                        for u, v in zip(same, words[False, "C", 0][-20:], strict=True)
                    ),
                ),
            ),
            frame(
                "Five then three",
                "Start again at the same cut. Give five units, then three after another eleven entries.",
                OBSERVER,
                "Question entries 1 to 14",
                "The first fourteen entries still match across A and C. Compare the next two.",
                ("A entry 14", describe(a[13])),
                ("C entry 14", describe(c[13])),
            ),
            frame(
                "Ask about order",
                "Read the same two local positions on each copy.",
                OBSERVER,
                "Entries 87,753 and 87,754",
                "On the second entry 0 makes a payment in A and receives one in C. Neither answer requires waiting for silence.",
                ("A at 15", describe(a[14])),
                ("C at 15", describe(c[14])),
                ("A at 16", describe(a[15])),
                ("C at 16", describe(c[15])),
            ),
            frame(
                "Reverse priority",
                "Repeat with the opposite order for simultaneous arrivals. Compare each channel total across both questions.",
                OBSERVER,
                "Question entry 16 and final counts",
                "The sender changes in C. The difference between paying and receiving survives. Every trial has the same six totals.",
                ("A at 16", describe(words[True, "A", 1][-5], True)),
                ("C at 16", describe(words[True, "C", 1][-5], True)),
                ("To 3, 5, 7", ", ".join(map(str, counts[:3]))),
                ("From each", counts[3]),
            ),
        ],
    )


def prices(folder):
    m = run_path(str(folder / "check.py"))
    r, f = m["read"]("challenge.json.gz"), m["read"]("forecast.json")
    info, cuts, dates, _ = m["replay"](r, m["detector"](), f)
    assert dates == cuts and info["through_entry"] == 1422

    def buys(k):
        price, low, high = r["trials"][k]["jobs"]["1026"]
        assert price == f["prices"][k][0][1][-1]
        return price, sum(
            x < 3 for x in bytes.fromhex((high if price == 623 else low)[0])
        )

    a, b, c = map(buys, "ABC")
    assert a == c == (623, 1026) and b == (624, 1025)
    return dict(
        id="phase-price",
        title="Can the first 512 receipts predict a later price?",
        rows=["OW-02", "OW-03"],
        source=SOURCE + LOCAL + "FORECAST.md",
        preparation="On bounded Level 202, 0 knows its contacts, the three possible offers and the funding at 7. It counts receipts from 7 and reads its own intervening entries. Only the price calculation also gets 7’s first door.",
        scope="OW-02 and OW-03 calibration. The early book predicts a later signal and the funding for a job. These counts do not establish rest energy or a physical second.",
        frames=[
            frame(
                "Withhold the opening",
                "Withhold the seed and the other books. Eliminate cyclic door choices that contradict a return.",
                OBSERVER,
                "Entry 1,422 · 512 receipts from 7",
                "Nine openings remain possible. All give the same starting offset.",
                ("Offset fixed at entry", info["identified_entry"]),
                ("Offset", info["offset"]),
                ("Openings", len(info["hands"][0]) * len(info["hands"][1])),
            ),
            frame(
                "Separate B",
                "A and C fund 19 twice and one other station once. B funds 3, 8 and 50 once each.",
                OBSERVER,
                "Entry 2,323",
                "The first difference against B appears exactly at the predicted entry.",
                ("Forecast", cuts["AB"]),
                ("A vs B", dates["AB"]),
                ("C vs B", dates["BC"]),
            ),
            frame(
                "Separate A and C",
                "A funds 38 and C funds 23. Each takes the unit at its own intake containing receipt 520.",
                OBSERVER,
                "Entry 13,611",
                "This later entry identifies which of the two received the unit.",
                ("Forecast", cuts["AC"]),
                ("Observed", dates["AC"]),
            ),
            frame(
                "Buy the same job",
                "After clearance, pay 623 units at 0 on each copy. Count every issue, including those funded by returns.",
                OBSERVER,
                "New issues after funding",
                "B falls one issue short of 1,026. The other two finish the job.",
                ("A", a[1]),
                ("B", b[1]),
                ("C", c[1]),
            ),
            frame(
                "Check the minimum",
                "On separate copies try the predicted minimum and one unit less for each of four jobs.",
                OBSERVER,
                "After each job closes",
                "Every minimum matches the early forecast. B needs one more unit for the largest job.",
                ("A minimum", a[0]),
                ("B minimum", b[0]),
                ("C minimum", c[0]),
                ("Prices checked", sum(len(v["jobs"]) for v in r["trials"].values())),
            ),
        ],
    )


def parity(folder):
    row = run_path(str(folder / "adaptive.py"))["check"](pooled=False)[202, False]
    neg, pos = row["thirds"][2]
    even, odd = [neg[i] + pos[i] for i in range(2)]
    x, y = row["ninth"]
    assert x[2] == 0 and y[2] == 1
    return dict(
        id="start-parity",
        title="Can one bit of the starting count change the odds?",
        rows=["OW-03"],
        source=SOURCE + LOCAL + "ODDS.md",
        preparation="Observer 0 counts receipts from 7 on bounded Level 202. The laboratory converts each selected mark to four detector signs and multiplies them. The previous products set the waits.",
        scope="OW-03 clock control. The supplied conversion uses a separate detector. Counts use overlapping starts. The answer depends on the clock information retained. This does not derive a quantum probability rule.",
        frames=[
            frame(
                "Keep the products",
                "Count all 524,288 starts from receipt 513. Keep only the product signs.",
                OBSERVER,
                "Eight selected readings per start",
                "Each next product is positive one quarter of the time through eight readings.",
                ("Starts", 524288),
                ("Positive rate", "1 in 4"),
            ),
            frame(
                "Keep one more bit",
                "Record whether the starting receipt is even or odd. Keep the waits unchanged.",
                OBSERVER,
                "After a positive then a negative",
                "The first two products leave equal numbers in the two classes.",
                ("Even starts", even),
                ("Odd starts", odd),
            ),
            frame(
                "Compare the third",
                "Count third positives separately, then pool the classes.",
                OBSERVER,
                "Third reading",
                "Half the even starts give a positive. No odd start does. Pooling hides this difference.",
                ("Even positives", pos[0]),
                ("Odd positives", pos[1]),
                ("Pooled rate", f"1 in {(even + odd) // sum(pos)}"),
            ),
            frame(
                "Compare two starts",
                "Keep the same parity and the same eight signs, seven negatives followed by a positive.",
                OBSERVER,
                "Ninth selected receipt",
                "The ninth signs disagree. The full starting count and the early offset predict both.",
                (f"Start {x[0]}", f"− at {x[1]:,}"),
                (f"Start {y[0]}", f"+ at {y[1]:,}"),
                ("Offset", row["offset"]),
            ),
            frame(
                "Change the waits",
                "Use four fixed offsets per class chosen from the starting bit and the round number.",
                OBSERVER,
                "Four readings per start",
                "Now all four product signs have the independent frequencies within each class.",
                ("Even offsets", "0, 1, 112, 57345"),
                ("Odd offsets", "0, 1, 113, 57344"),
            ),
        ],
    )


def export(candidate):
    folder = candidate / LOCAL
    names = sorted(
        p.name for p in folder.glob("*") if p.suffix in (".py", ".gz", ".json")
    )
    assert (
        sha256(
            b"".join(
                n.encode() + b"\0" + sha256((folder / n).read_bytes()).digest()
                for n in names
            )
        ).hexdigest()
        == "189bc01d2e40eb08babbf1f7d385d0bd18d2a72ed05e5fd112a0c6250be18e8b"
    )
    return [questions(folder), prices(folder), parity(folder), pitch(candidate, SOURCE)]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Enable assertions.")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    data = (
        json.dumps(export(args.candidate.resolve()), indent=2, ensure_ascii=False)
        + "\n"
    )
    if args.check:
        assert OUT.read_text() == data
    else:
        OUT.write_text(data)
