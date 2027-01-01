"""Read the two exchanges and the one-job budget control from the native books."""

import argparse
import json
from pathlib import Path
from runpy import run_path

from openwave_collection import frame

OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-exchanges.json"
REL = (
    "experiments/particle_identification/joint/field_probe_x/reversible_command/"
    "continuation/lattice/same_clock/peer/two_returns/orbit/source/rails/cycle/"
    "arms/beat/timing/matched/local/pairs/"
)
SOURCE = (
    "https://github.com/FloatingPragma/observer-patch-holography/blob/"
    "fc649730135863c0c520174c927dd858a195b1ab/model/candidate_laws/level_indexed_repair/"
    + REL
    + "README.md"
)


def export(candidate):
    directory = candidate / REL
    test = run_path(str(directory / "check.py"))
    test["main"]()
    load = test["BASE"]["load"]
    cases = load(directory / "pairs.json.gz", test["PAIRS"])
    cuts = load(directory / "cut.json.gz", test["CUT"])
    # The public forward-priority patch. Pins distinguish it from the small sphere.
    (index,) = [
        i
        for i, (layout, _) in enumerate(cases)
        if layout["ids"][1] == 3 and layout["priority"][6] == [3, 19, 21]
    ]
    lab, rows = cases[index]
    assert [lab["ids"][i] for i in (0, 1, 6, 7, 10, 11)] == [0, 3, 8, 21, 38, 19]
    contact = test["contact"]
    jobs = test["jobs"]
    frames = []
    for code, title, payment, reading in (
        (
            "00",
            "No exchange",
            "Let all twelve stations start together.",
            "H receives the return in the later of two opportunities.",
        ),
        (
            "10",
            "Prepare only",
            "21 pays 38 and gets one unit back before release.",
            "P sees the same dates as before. All six partner comparisons agree through settlement.",
        ),
        (
            "01",
            "Probe only",
            "8 pays 19 and gets one unit back before release.",
            "The date from 21 changes. H still gives P the same date.",
        ),
        (
            "11",
            "Both",
            "Both pairs trade a unit and get it back before release.",
            "H receives the reply one purchase sooner. Only this direct H report changes for P.",
        ),
    ):
        row = rows[code]
        t, h = contact(lab, row, 1, 3)
        _, m = contact(lab, row, 7, 3)
        frames.append(
            frame(
                title,
                payment,
                "P · observer 0",
                f"Receipt {t} · third payment from H",
                reading,
                ("H date", h),
                ("21 date on repeat", m),
                ("H jobs before sending", f"{jobs(row['tests'][12], 1):,}"),
                ("H jobs next intake", f"{jobs(row['tests'][13], 1):,}"),
            )
        )
    a, b = rows["01"], rows["11"]
    frames.append(
        frame(
            "Same next doors",
            "After H pays P four times, every worker has the same next door and job count in both trials.",
            "P · reports from 21",
            "Fourth through ninth direct payments from H",
            "P still receives different dates. Ordinary payments agree for the rest of the run.",
            ("Probe only", contact(lab, a, 7, 9)[1]),
            ("Both exchanges", contact(lab, b, 7, 9)[1]),
            ("Tenth payment, both", contact(lab, b, 7, 10)[1]),
        )
    )
    for fuel, title, caption in (
        (
            534,
            "Full purchase",
            "H can pay all three neighbours. P counts six receipts from the date carried back by 21.",
        ),
        (
            533,
            "One job short",
            "H defers a payment at purchase 449. P hears a different H date on the same receipt. The report from 21 still arrives.",
        ),
    ):
        r = cuts[index][f"{fuel}/11"]
        t, h = contact(lab, r, 1, 450)
        _, m = contact(lab, r, 7, 450)
        sent = r["7"][1][m - 1]
        start, end = [jobs(w, 1) for w in r["tests"]]
        frames.append(
            frame(
                title,
                f"Repeat both exchanges with {fuel} extra units at H. Stopped copies can pay {start} jobs at the first check and {end} at the last.",
                "P · observer 0",
                f"Receipt {t} · payment 450 from H",
                caption,
                ("H date", h),
                ("21 date on repeat", m),
                ("P receipts", f"{sent} to {t}"),
                ("Jobs used, net", start - end),
            )
        )
    return [
        dict(
            id="two-exchanges",
            title="Can two exchanges move one reply?",
            rows=["OW-02", "OW-03"],
            preparation="On a bounded Level 202 patch, P (0) reads dates from H (3) and from 21 on matched releases. Each exchange restores both balances. Nobody adds funding after release.",
            scope="The laboratory chooses the initial exchanges. The clock comparison includes waiting. Spendable jobs still need an independent energy calibration. A change of payees explains the timing without quantum interference.",
            source=SOURCE,
            frames=frames,
        )
    ]


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Enable assertions.")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--output", type=Path, default=OUT)
    args = parser.parse_args()
    data = (
        json.dumps(export(args.candidate.resolve()), indent=2, ensure_ascii=False)
        + "\n"
    )
    if args.check:
        assert args.output.read_text() == data
    else:
        args.output.write_text(data)
    print("Checked exchange settings, retained dates and both budget controls.")
