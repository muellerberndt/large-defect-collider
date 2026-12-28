"""Export the actual outlet issues and their independent neighbour accounting."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import runpy

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/player/data/openwave-collection.json"
REVISION = "1e1aeb2340d8086e3e62f33cabb8d0579bbfa88e"
BASE = (
    "https://github.com/FloatingPragma/observer-patch-holography/blob/"
    + REVISION
    + "/model/candidate_laws/level_indexed_repair/openwave/"
)
INPUTS = {
    "phase-0-books.npz": "7169b3ccbe33045adc6244a913426bbafd1551f17aaf762b34d81e68e73da95c",
    "phase-1-books.npz": "46634b3f0a0a12e1d6be1d40492e4de2aee971eac08ccd520e1bca2563b90725",
    "unknown-grant.json": "39e08d6030dffa8b3c09cd844360bc2cfc1e8306827844ba09638da2e2f17ea6",
    "verify.py": "4771b232e2f40a2c9b3edaeca7ac0bae516b26cf9d680bed47603a7793f8f22c",
}
ROWS = ["OW-08", "OW-09", "OW-18", "OW-24", "OW-25"]


def frame(label, substrate, observer, clock, reading, *pairs):
    assert len(pairs) <= 4
    return dict(
        label=label,
        substrate=substrate,
        observer=observer,
        clock=clock,
        reading=reading,
        values=[dict(label=k, value=str(v)) for k, v in pairs],
    )


def enrolled(program, directory):
    no_grant = hidden_grant = unique = 0
    for name in ("phase-0-books.npz", "phase-1-books.npz"):
        checked = program["check"](directory / name)
        for mask in checked["masks"]:
            no_grant += sum(mask["noHiddenGrant"].values())
            hidden_grant += sum(mask["hiddenGrant"].values())
            unique += mask["binaryCap"]["coverageSelectsGrantAndExit"]
    assert (no_grant, hidden_grant, unique) == (720, 624, 244)
    return no_grant, hidden_grant, unique


def covered(program, directory):
    """Replay the public phase-0 comparison, keeping the covered book out of the inference."""
    path = directory / "phase-0-books.npz"
    hidden, sink = 35, 40
    windows = (4, 69)
    with np.load(path, allow_pickle=False) as z:
        neighbours, visible_pages = program["acquire_visible"](z, hidden)
        assert neighbours == (22, 28) and hidden not in visible_pages
        reports = program["decode"](hidden, neighbours, visible_pages, sink)
        menu = program["scoring_menu"](path)
        # Score access opens only after the prediction from visible pages.
        hidden_page = program["copy_page"](z, hidden)
        exits = [hidden_page.tickets(k, hidden_page.near.index(sink)) for k in windows]
    lo, hi = [reports[k] for k in windows]
    assert all([u for u, _ in r["visible"]] == [32, 33] for r in (lo, hi))
    assert all(not (menu[k] & (1 << (hidden - 32))) for k in windows)
    assert [lo["net"], hi["net"]] == [0, 1] and [len(x) for x in exits] == [0, 1]
    assert all(not sent and not got for sent, got in lo["neighbours"].values())
    (n22,), (r22,) = hi["neighbours"][22]
    (n28,), r28 = hi["neighbours"][28]
    assert not r28
    t = exits[1][0]
    # Each compact ticket contains its ordinal, paid mask, local entry and local credit.
    assert n22[:2] == hidden_page.tickets(69, 3 + hidden_page.priority.index(22))[0][:2]
    assert r22[:2] == hidden_page.tickets(69, hidden_page.near.index(22))[0][:2]
    assert n28[:2] == hidden_page.tickets(69, 3 + hidden_page.priority.index(28))[0][:2]

    def at(record):
        return f"credit {record[3]}, entry {record[2]}"

    def headers(call):
        return " · ".join(f"{u} at credit {v[3]}" for u, v in call["visible"])

    frames = [
        frame(
            "Two visible exits",
            "Whole Level 0, phase 0, window 4. Stations 32 and 33 each issue one payment to the collector. Station 35's outlet is covered.",
            "Outlet stations 32 and 33",
            headers(lo),
            "Both stations count their own collector debits. Their neighbours also compare traffic with 35.",
            *[
                (f"Station {u}", f"exit ordinal {v[0]}, entry {v[2]}")
                for u, v in lo["visible"]
            ],
        ),
        frame(
            "No payment into the covered station",
            "In window 4, neither neighbour sends a unit to 35 or receives one back. Station 35 begins and ends with one resident.",
            "Neighbours 22 and 28",
            "Phase 0 · window 4 · after settlement",
            "With zero direct grants at 35, its two neighbours infer zero hidden exits. Opening its book confirms the two-exit total.",
            ("Neighbour net", lo["net"]),
            ("Visible exits", len(lo["visible"])),
            ("Total inferred", lo["total"]),
        ),
        frame(
            "The same two visible issuers",
            "In a second preparation, stations 32 and 33 again pay the collector. The same outlet at 35 remains covered.",
            "Outlet stations 32 and 33",
            headers(hi),
            "Window 69 has the same visible issuer counts as window 4. The other working contacts carry additional information.",
            *[
                (f"Station {u}", f"exit ordinal {v[0]}, entry {v[2]}")
                for u, v in hi["visible"]
            ],
        ),
        frame(
            "Read both neighbours",
            "22 receives a payment from 35 and then pays one back. Station 28 pays 35 once. Each observer reads its own signed entries.",
            "Neighbours 22 and 28",
            f"22 at credit {r22[3]} · 28 at credit {n28[3]}",
            "Together they sent two units and received one. With no grant at 35 and equal initial and final holdings, the difference requires one hidden exit.",
            ("22 received", f"ordinal {r22[0]}, entry {r22[2]}"),
            ("22 paid", f"ordinal {n22[0]}, entry {n22[2]}"),
            ("28 paid", f"ordinal {n28[0]}, entry {n28[2]}"),
            ("Neighbour net", hi["net"]),
        ),
        frame(
            "Uncover 35",
            "Station 35's sealed book records the collector debit inferred from the visible neighbours.",
            "Station 35",
            at(t),
            "The visible count stays at two. Reading all outlets confirms three terminal payments.",
            ("Hidden exit ordinal", t[0]),
            ("Visible exits", len(hi["visible"])),
            ("Total inferred", hi["total"]),
            ("Total counted", len(hi["visible"]) + len(exits[1])),
        ),
    ]
    return frames


def ambiguity(witness):
    """A separate pair of simultaneous preparations; enrol no terminal data when 35 is covered."""
    left, right = witness["terminalOriginals"]
    assert (
        witness["hidden"] == 35
        and witness["visibleGrants"] == [33, 34]
        and witness["simultaneousGrants"]
    )
    assert (
        len(left) == 2
        and len(right) == 3
        and right[:-1] == left
        and right[-1] == witness["addedTerminalOriginal"]
    )
    assert (
        len(witness["identicalWorkingBooks"]) == 37 and witness["workingContacts"] == 36
    )
    extra = right[-1]
    assert [x["issuer"] for x in left] == [33, 34]
    return [
        frame(
            "A concealed grant",
            "Separate simultaneous-grant control. One arm funds 33 and 34. The other also funds the covered station 35. Both arms clear.",
            "All 37 working observers except 35",
            "Each observer's complete book through collection",
            "Across the two arms every visible working book is identical. The covered observer can receive a local grant and immediately pay it out without changing a neighbour's account.",
            ("Working transfers", witness["workingContacts"]),
            ("Identical working books", len(witness["identicalWorkingBooks"])),
            ("32–37 outlets left visible", "32, 33, 34, 36, 37"),
        ),
        frame(
            "Open the concealed book",
            "Both arms contain the exits from 33 and 34. Only the three-grant arm also contains the terminal issue by 35.",
            "Stations 33, 34 and 35",
            f"35 at credit {extra['credit']}, entry {extra['entry']}",
            "The 37 observers outside station 35 cannot choose between two and three actual exits from their books. Species, decay channels and daughter identities require additional measurements.",
            *[
                (f"Station {e['issuer']}", f"credit {e['credit']}, entry {e['entry']}")
                for e in right
            ],
            ("Terminal counts", f"{len(left)} / {len(right)}"),
        ),
    ]


def export(candidate):
    directory = candidate / "openwave/collection"
    for name, expected in INPUTS.items():
        assert sha256((directory / name).read_bytes()).hexdigest() == expected, name
    program = runpy.run_path(str(directory / "verify.py"))
    succeeded, changed, unique = enrolled(program, directory)
    frames = covered(program, directory)
    frames.extend(
        ambiguity(json.loads((directory / "unknown-grant.json").read_bytes()))
    )
    frames.append(
        frame(
            "What coverage buys",
            "The two whole Level 0 banks contribute 224 enrolled windows. In each window the six outlets are covered one at a time.",
            "Six outlet stations and their working neighbours",
            "224 windows · 1,344 covered-outlet comparisons",
            "When at most one hidden grant and one hidden exit are allowed, a nonzero neighbour balance fixes both. At zero balance the two histories above survive.",
            ("Recovered with zero hidden grant", succeeded),
            ("Concealed-grant controls", changed),
            ("Unique binary grant/exit pair", unique),
        )
    )
    return [
        dict(
            id="covered-outlet",
            title="Can a covered outlet hide a third exit?",
            rows=ROWS,
            preparation="On two settled Level 0 banks six stations count their collector debits. One outlet is covered at a time. The replay compares phase-0 windows 4 and 69, then two separate simultaneous-grant arms.",
            scope="Measures terminal counts and a detector blind spot shared by annihilation, neutral-lepton, meson, muon-decay and neutron-decay tests. Parent and product identities, radiation, charge, energy and polarization remain unmeasured here.",
            source=BASE + "MEASUREMENTS.md#when-one-outlet-is-covered",
            frames=frames,
        )
    ]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "candidate", type=Path, help="Public level_indexed_repair candidate directory"
    )
    parser.add_argument(
        "--check", action="store_true", help="Compare with the deposited player data"
    )
    parser.add_argument("--output", type=Path, default=OUT, help="Replay JSON path")
    args = parser.parse_args()
    text = json.dumps(export(args.candidate), ensure_ascii=False, indent=2) + "\n"
    if args.check:
        assert args.output.read_text() == text
    else:
        args.output.parent.mkdir(exist_ok=True, parents=True)
        args.output.write_text(text)
    print(f"Verified 8 frames and 1,344 covered-outlet comparisons in {args.output.name}.")
