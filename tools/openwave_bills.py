"""Three service bills predict a later period on the untouched release."""

import argparse
import json
from pathlib import Path
from openwave_flight import frame
from openwave_reflection import FOLDER, reader

REV = "3ad4a9bb3fc8fb4a53dbbac4d1ba6bcfcd8effe4"
SOURCE = f"https://github.com/FloatingPragma/observer-patch-holography/blob/{REV}/model/candidate_laws/level_indexed_repair/{FOLDER}/complement/"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-bills.json"


def export(candidate):
    g = reader(candidate / FOLDER / "complement/bills.py")
    rule = g["rules"]()
    target = [(38, 23, 23), (21, 21, 38, 3)]
    rows = {
        tuple(plan): (start, bills, row)
        for pr, plan, start, bills, row in g["panel"](59)
        if not pr and tuple(plan) in target
    }
    frames = []
    for name, key in zip("AB", target, strict=True):
        start, bills, row = rows[key]
        seq = tuple(g["quote"](bill, False) for bill in bills)
        p = rule[seq[:3]]
        text = ["%d / %s" % (x, "yes" if y else "no") for x, y in seq]
        frames.append(
            frame(
                f"Three purchases in {name}",
                "On copies at three consecutive intakes, ask 23 to issue three times. Pay one unit after each refusal.",
                "23 and 10",
                f"Start at intake {start}. Read the price and whether 10 was served before any refusal.",
                f"From these three readings the service rule predicts a period of {p} turns at 40.",
                ("First", text[0]),
                ("Second", text[1]),
                ("Third", text[2]),
            )
        )
        word = g["G"]["C"]["payer"](bytes.fromhex(row[3][7]), 1)[start + 7 : start + 15]
        assert len(word) == 8 and p == (2 if word[:2] == word[2:4] else 4)
        frames.append(
            frame(
                f"Check the period in {name}",
                "Return to the original history. No purchase has affected it.",
                "40",
                "Count three issues per turn. Write one if a return arrives before the next turn.",
                "Eight turns of later returns confirm the prediction.",
                ("First turn", start + 8),
                ("Returns", "".join(map(str, word))),
                ("Period", p),
            )
        )
    costs = [g["per_door"](rows[k][1]) for k in target]
    assert costs[0] == costs[1]
    frames.append(
        frame(
            "Forget the order",
            "Include the fourth purchase. Sort the prices of reaching each of the three doors.",
            "23",
            "Count the extra units spent up to each first delivery.",
            "The same four price vectors accompany both frequencies. An unordered total loses the distinction.",
            *[
                (f"Vector {i + 1}", ", ".join(map(str, x)))
                for i, x in enumerate(costs[0])
            ],
        )
    )
    return [
        dict(
            id="three-bills",
            title="Can three purchases predict a later frequency?",
            rows=["OW-02", "OW-03"],
            source=SOURCE + "BILLS.md",
            preparation="Use two Level 202 openings with the same echo times at 19. The earlier clock comparison locates the measurement window. Buy a full turn on separate copies.",
            scope="Each bill includes the service flag from 10. The test measures how payments are ordered. No independent energy scale follows.",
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
    data = (
        json.dumps(export(args.candidate.resolve()), indent=2, ensure_ascii=False)
        + "\n"
    )
    if args.check:
        assert data == OUT.read_text()
    else:
        OUT.write_text(data)
