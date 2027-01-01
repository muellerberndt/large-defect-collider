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


def fourth_receipt(candidate):
    """Recover P's five responses and H's independent refusal trials."""
    directory = candidate / REL / "coincidence"
    test = run_path(str(directory / "check.py"))
    test["main"]()

    def read(name, key):
        return test["load"](directory / (name + ".json.gz"), test[key])

    books = read("books", "BOOKS")
    (i,) = [
        n
        for n, lab in enumerate(books)
        if (lab["level"], lab["reverse"], lab["fuel"]) == (202, False, 32)
    ]
    lab = books[i]
    assert [lab["ids"][j] for j in (0, 1, 6, 8)] == [0, 3, 8, 10]
    rows = lab["rows"] | read("probes", "PROBES")[i] | read("separate", "SPLIT")[i]
    keys = test["XY"]

    def cells(values):
        return zip(
            ("D then D", "D then C", "C then D", "C then C"), values, strict=True
        )

    def dates(setting):
        counts = [test["PAIR"]["contact"](lab, rows[xy + setting], 1, 2) for xy in keys]
        assert all(t == 4 for t, _ in counts)
        return [h for _, h in counts]

    frames = []
    for code, title, action, reading in (
        (
            "00",
            "No question",
            "Make two exchanges on the chosen sides. Release the twenty stations.",
            "Every side pair gives P the same date. Both exchanges restore all balances.",
        ),
        (
            "Y",
            "Second side",
            "Repeat each pair. Give the junction on C an early payment and let it pay out once.",
            "P reads 5 when the second exchange uses C. Switching the first side leaves this date unchanged.",
        ),
        (
            "E",
            "Same side",
            "Use five payments again. Let both heads trade with their neighbours before release.",
            "Now P reads 5 when the sides match. Changing the first side reverses P’s answer.",
        ),
        (
            "J",
            "Both on C",
            "Let C pay its junction early. D sends one payment and waits for the return.",
            "P can tell C then C from D then D. Their dates agreed in the previous test.",
        ),
    ):
        frames.append(
            frame(
                title,
                action,
                "P · observer 0",
                "Receipt 4 · second payment from H",
                reading,
                *cells(dates(code)),
            )
        )
    prediction = [4 + e - j for e, j in zip(dates("E"), dates("J"), strict=True)]
    frames.append(
        frame(
            "Forecast",
            "Cover the next four records. Use the two previous readings for each pair.",
            "P · forecast",
            "Receipt 4 · expected H date",
            "Start at 4. Add the same-side date and subtract the both-on-C date. This leaves only matches on D.",
            *cells(prediction),
        )
    )
    measured = dates("K")
    assert prediction == measured
    frames.append(
        frame(
            "Both on D",
            "Switch C and D in the previous payment instructions.",
            "P · observer 0",
            "Receipt 4 · second payment from H",
            "All four dates match. Four ordinary alternatives explain every question.",
            *cells(measured),
        )
    )
    paid = [test["PAIR"]["jobs"](rows[xy + "K"]["work"][1], 1) for xy in keys]
    assert paid == [lab["fuel"] + h - 3 for h in prediction]
    frames.append(
        frame(
            "One more job",
            "On separate copies let H pay alone to refusal just before its second payment to P.",
            "H · observer 3",
            "Jobs H can pay at that mark",
            "H starts with 32 jobs and spends three. Only a forecast of 5 predicts that H can pay job 34.",
            *cells(paid),
        )
    )
    return dict(
        id="fourth-receipt",
        title="Can one clock reading answer different questions?",
        rows=["OW-03"],
        preparation="On a bounded Level 202 patch two exchanges each use side C or D. Observer 0 reads the receipt count of H (3). Each question costs five payments on a fresh copy.",
        scope="The laboratory chooses the sides and the question. Ordered payments explain the changing date. A quantum phase and a self-starting frequency remain open.",
        source="https://github.com/FloatingPragma/observer-patch-holography/blob/d206b6bfb439663a902522576f4f08729b6a07f6/model/candidate_laws/level_indexed_repair/"
        + REL
        + "coincidence/README.md",
        frames=frames,
    )


def two_answers(candidate):
    """Match P's two dates to H's own record on a single release."""
    directory = candidate / REL / "coincidence" / "joint"
    joint = run_path(str(directory / "check.py"))
    test = joint["Q"]
    load = joint["load"]
    labs = load(directory.parent / "books.json.gz", test["BOOKS"])
    prior = load(directory.parent / "probes.json.gz", test["PROBES"])
    trials = load(directory / "books.json.gz", joint["BOOKS"])
    ((lab, baseline, rows),) = [
        (lab, old, new)
        for lab, old, new in zip(labs, prior, trials, strict=True)
        if (lab["level"], lab["reverse"], lab["fuel"]) == (202, False, 32)
    ]
    joint["check"](lab, baseline, rows)
    assert [lab["ids"][i] for i in (0, 1, 6, 8, 11, 10)] == [0, 3, 8, 10, 6, 19]
    keys = joint["XY"]
    labels = ("D then D", "D then C", "C then D", "C then C")

    def dates(flags):
        result = []
        for xy in keys:
            row = rows[xy + flags]
            a, b = [test["PAIR"]["contact"](lab, row, 1, j) for j in (2, 5)]
            assert (a[0], b[0]) == (4, 9)
            result.append((a[1], b[1]))
        return result

    def pairs(data):
        return zip(labels, (f"{a} and {b}" for a, b in data), strict=True)

    original, delayed = dates("000"), dates("111")
    assert len(set(original)) == 2 and len(set(delayed)) == 4
    assert all(dates(flags) == original for flags in ("011", "101", "110"))
    arrivals = []
    p_door = lab["near"][1].index(0)
    for xy, (early, late) in zip(keys, delayed, strict=True):
        row = rows[xy + "111"]
        sent, incoming = 0, []
        for w in bytes.fromhex(row["words"][1]):
            if w == p_door:
                sent += 1
            elif w >= 3 and sent == 4:
                incoming.append(lab["priority"][1][w - 3])
        arrivals.append(", ".join(map(str, incoming)))
        assert test["PAIR"]["contact"](lab, row, 1, 4)[1] + len(incoming) == late
        x = late - 10
        assert f"{x}{x if early == 5 else 1 - x}" == xy

    frames = [
        frame(
            "Two dates",
            "Both heads exchange a unit with a neighbour. Let all stations pay as usual.",
            "P · observer 0",
            "Receipts 4 and 9 · H dates",
            "A first date of 5 means the sides match. The later date is always 11.",
            *pairs(original),
        ),
        frame(
            "Three waits",
            "On side C let station 6 miss its second turn and 19 miss its third and fourth.",
            "H · observer 3",
            "Payers between payments 4 and 5 to P",
            "H always hears from 0 and 10. Station 8 also pays when the first exchange uses C.",
            *zip(labels, arrivals, strict=True),
        ),
        frame(
            "One release",
            "H starts at 8 on its fourth payment to P. Each arrival advances its date by one.",
            "P · observer 0",
            "Receipts 4 and 9 · H dates",
            "The later date identifies the first side. A 4 followed by 11 means C first, then D.",
            *pairs(delayed),
        ),
        frame(
            "Remove a wait",
            "Repeat with each of the three waits removed in turn.",
            "P · observer 0",
            "Receipts 4 and 9 · H dates",
            "Any one removal restores P’s entire earlier record. Two pairs of choices become indistinguishable again.",
            *pairs(dates("011")),
        ),
    ]
    return dict(
        id="two-answers",
        title="Can two dates reveal both exchanges in one run?",
        rows=["OW-03"],
        preparation="On a bounded Level 202 patch, two exchanges each use side C (8) or D (10). P (0) reads H’s receipt count on two payments from H (3).",
        scope="The laboratory sets the waits. The dates identify ordinary payment order. OW-03 still needs a self-starting, stable frequency tied to independently measured rest energy.",
        source="https://github.com/FloatingPragma/observer-patch-holography/blob/2867731c04b6eb474309b010d8de6da4a0c203e2/model/candidate_laws/level_indexed_repair/"
        + REL
        + "coincidence/joint/README.md",
        frames=frames,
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
        ),
        fourth_receipt(candidate),
        two_answers(candidate),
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
