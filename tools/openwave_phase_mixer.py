"""Replay D's two closed intakes on matching and differing outer launches."""

import argparse
from collections import Counter
from gzip import decompress
from hashlib import sha256
from itertools import groupby
import json
from pathlib import Path

from openwave_flight import frame
from openwave_reflection import reader
from openwave_signal_balance import PATH as BALANCE, ROOT
from openwave_six_receipts import payment

REV = "cbab517d948c3c1a828b2086e69709d5e1182cdd"
COMPARE_REV = "d36c8808a4bfda19855ab4931937570717da4bf1"
LOCAL_REV = "09773d99ed490e2c2303d0fc7454d3ac568674b9"
PLAN_REV = "5376d4df8db935473e32c3e3204e5ed497c94cd4"
DIGEST = "f37d6cf6fbd74036181fee5b96de1a822babae8a2129ced55875b543b06be91c"
PATH = BALANCE / "mixer"
OUT = Path(__file__).resolve().parents[1] / "docs/player/data/openwave-phase-mixer.json"
EXAMPLES = ("fbf", "obo", "fbo", "obf")
D, PAYER = 65252, 65255


def closed(page, chart, d):
    blocks = [
        (inc, list(g))
        for inc, g in groupby(enumerate(page), lambda row: row[1] % 8 >= 3)
    ]
    return [
        [(i, chart[d][1][op % 8 - 3]) for i, op in items]
        for incoming, items in blocks[:-1]
        if incoming
    ]


def tickets(chart, before, pages):
    """One contact chain in fbf, including a payment closing each group."""
    books = {v: before[v] + pages[v] for v in chart}
    route = []
    for index, src, dest in (
        (25, PAYER, D),
        (26, D, 65163),
        (28, 65163, D),
        (29, D, 65277),
    ):
        at = len(before[D]) + index
        slot = chart[D][0].index(dest) if src == D else 3 + chart[D][1].index(src)
        assert books[D][at - 1] % 8 == slot
        ordinal = sum(a % 8 == slot for a in books[D][:at])
        item = payment(chart, books, src, dest, ordinal)
        assert item["sendEntry" if src == D else "receiveEntry"] == at
        if route:
            assert (
                route[-1]["to"] == item["from"]
                and route[-1]["receiveEntry"] < item["sendEntry"]
            )
        route.append(item)
    return route


def panels(candidate):
    lab = reader(candidate / PATH / "acquire.py")
    balance = reader(candidate / BALANCE / "read.py")
    raw = decompress(lab["FILE"].read_bytes())
    assert sha256(raw).hexdigest() == DIGEST
    rows = iter(json.loads(raw))
    q = lab["Q"]
    layouts = {n: q["LAB"]["layout"](n) for n in (202, 5)}
    archive = q["load"]()
    assert lab["FOUR"] == ((0, 0), (1, 0), (0, 1), (1, 1))
    totals = Counter()
    single = Counter()
    controls = {}
    unopened = {}
    payers = {}
    for n, s, t, _, marks in lab["openings"]():
        _, readers, rings, chart, _ = layouts[n]
        d, w, left, right = lab["roles"](rings)
        free, _ = q["validate_release"](chart, rings, t, archive[f"{n}/{s}"][t])
        for k, (lengths, _) in enumerate(marks, 1):
            saved = next(rows)
            assert saved[:4] == [n, s, t, k] and len(saved[4]) == 4
            before = balance["T"]["CHECK"](chart, free, lengths, readers[1], k)
            readings = []
            for mode, history in enumerate(saved[4]):
                assert len(history) == 40
                page = b"".join(bytes.fromhex(step.get(str(d), "")) for step in history)
                groups = closed(page, chart, d)
                assert len(groups) >= 6
                bits = "".join(
                    str(sum(v == w for i, v in block)) for block in groups[4:6]
                )
                readings.append(bits)
                if (n, s, k) == (202, 0, 1) and t in EXAMPLES:
                    assert (d, w, left, right) == (D, PAYER, 65278, 64768)
                    steps = [balance["frame"](chart, step) for step in history]
                    pages = {v: b"".join(step[v] for step in steps) for v in chart}
                    if mode == 0:
                        assert all(
                            free[v].startswith(before[v] + pages[v]) for v in chart
                        )
                        unopened[t] = free
                    if mode == 3:
                        payers[t] = [
                            tuple(v for _, v in group) for group in groups[4:6]
                        ]
                        if t == "fbf":
                            route = tickets(chart, before, pages)
            if (n, s, k) == (202, 0, 1) and t in EXAMPLES:
                controls[t] = readings
            prediction = "01" if t[0] == t[2] else "10"
            totals[t[1], readings[-1] == prediction] += 1
            assert readings[-1] in ("10", "01") or (
                readings[-1] == "11" and t[1] == "-"
            )
            single[readings[-1].count("1")] += 1
    assert next(rows, None) is None
    assert totals == {
        ("f", True): 80,
        ("o", True): 80,
        ("b", False): 80,
        ("-", False): 80,
    }
    assert single == {1: 300, 2: 20}
    assert len(unopened["fbf"]) == 52
    for v in unopened["fbf"]:
        assert Counter(unopened[t][v] for t in EXAMPLES[:2]) == Counter(
            unopened[t][v] for t in EXAMPLES[2:]
        )
    assert payers == {
        t: [(65277, PAYER), (65163,)][:: 1 if i < 2 else -1]
        for i, t in enumerate(EXAMPLES)
    }
    words = [tuple(controls[t][i] for t in EXAMPLES) for i in range(4)]
    assert words == [
        ("01", "11", "01", "11"),
        ("11",) * 4,
        ("01", "10", "10", "10"),
        ("10", "10", "01", "01"),
    ]
    return route, words, payers, totals


def prices(candidate):
    ten = reader(candidate / BALANCE / "ten/read.py")
    ten["check"]()
    short = json.loads(decompress(ten["A"]["FILE"].read_bytes()))
    bills = {}
    for buy, opening in zip(short, ten["A"]["A"]["openings"](), strict=True):
        n, s, t, orders = buy
        if (n, s) == (202, 0) and t in EXAMPLES:
            long = sum(
                sum(g for _, g, _ in arm[0][0])
                for _, jobs in opening[-1][:2]
                for arm in jobs
            )
            bills[t] = long, sum(bids.count(8) for bids, _ in orders)
    assert bills == dict.fromkeys(EXAMPLES, (67, 8))
    return bills


def comparison(candidate, source):
    """Replay the two local interventions at T from the full signed pages."""
    folder = candidate / PATH / "comparison"
    lab = reader(folder / "read.py")
    lab["check"]()
    reader(folder / "clear.py")["check"]()
    reader(folder / "late.py")["check"]()
    _, _, rings, chart, _ = lab["Q"]["LAB"]["layout"](202)
    roles = lab["A"]["sites"](rings, chart)
    t = roles[3]
    assert t == 65166
    outcomes = {}
    pages = {}
    for name in ("full", "late"):
        data = json.loads(decompress((folder / (name + ".json.gz")).read_bytes()))
        for n, s, key, _, cases in data:
            if s:
                continue
            for k, delayed, _, books, shell in cases:
                page = bytes.fromhex(books[str(t)])
                bit, end = lab["answer"](chart, roles, k, page)
                pages[k, delayed, key] = page
                outcomes[k, delayed, key] = "yes" if bit else "no"

    def pair(k, delayed):
        return [(key, outcomes[k, delayed, key]) for key in EXAMPLES]

    steps = []
    for key, text in (("fbf", "matching launches"), ("fbo", "opposite launches")):
        row = pages[3, 0, key]
        group = []
        for op in row[33:39]:
            name = chart[t][int(op >= 3)][op % 3]
            group.append(("from " if op >= 3 else "to ") + str(name))
        steps.append(
            frame(
                "Ask T about " + text,
                "Use the quiet Level 202 sphere. On fresh copies X, B and C each get one credit on their own local records. T receives no extra credit.",
                "T · 65166 · third appointment",
                "Count six receipts from 65161 after launch. Did 65163 pay in the same group as the sixth? Close the group on T’s next issue.",
                "Read entries 34–39 in order. The same six transfers give different answers when their order changes.",
                ("34–35", " / ".join(group[:2])),
                ("36–37", " / ".join(group[2:4])),
                ("38–39", " / ".join(group[4:])),
                ("T replies", outcomes[3, 0, key]),
            )
        )
    assert (
        pages[3, 0, "fbf"] == pages[3, 0, "obo"]
        and pages[3, 0, "fbo"] == pages[3, 0, "obf"]
    )
    steps.extend(
        [
            frame(
                "Reverse both launches",
                "Keep all three payments in place. Repeat with both outer signs reversed.",
                "T · 65166 · third appointment",
                "Through all 1,133 entries T can tell whether the launches agree but cannot say which sign either one had. At appointment five an extra distinction appears at entry 736.",
                "This ambiguity belongs to T’s own signed entries. Two readers comparing notes can learn more.",
                *pair(3, 0),
            ),
            frame(
                "Move one credit by one intake",
                "X receives the credit one incoming group later. Everyone still spends the same total.",
                "T · 65166 · third appointment",
                "Ask about the sixth receipt again. Each original reader keeps the same signed record through entry 48 between the two settings.",
                "All four replies now agree. No final count by payer or recipient changed anywhere on the 52-station panel.",
                *pair(3, 1),
            ),
            frame(
                "When does T lose the comparison?",
                "Restore the early credit. Repeat at the ninth appointment, with the same four launches.",
                "T · 65166 · twelfth receipt from 65161",
                "Through appointment eight T reads the mismatch. From nine through eighteen the same question always gives yes.",
                "The two original readers can still recover their own signs through appointment thirteen. A paid detector response can fail while its inputs remain readable.",
                *pair(9, 0),
            ),
        ]
    )
    for step in steps:
        step["source"] = source.replace(REV, COMPARE_REV) + "/comparison/README.md"
    return steps


def export(candidate):
    route, words, payers, totals = panels(candidate)
    bills = prices(candidate)
    # Verify both clocks against the complete signed records before replay.
    reader(candidate / PATH / "read.py")["check"]()
    reader(candidate / PATH / "ordinal.py")["check"]()
    reader(candidate / PATH / "between/read.py")["check"]()
    reader(candidate / PATH / "free_wave/read.py")["check"]()
    source = f"{ROOT}/{REV}/model/candidate_laws/level_indexed_repair/{PATH}"

    def names(values):
        return ", ".join(map(str, values))

    frames = [
        frame(
            "Keep both outer choices balanced",
            "On the bounded Level 202 patch, launch the middle ring twice (b). Choose first (f) or opposite (o) on each outer ring.",
            "Two equal mixtures · first scan",
            "Take each listed setting once. Both mixtures use f and o equally often on each side.",
            "Without a probe, every one of the 52 stations sees the same pair of possible books under either mixture. Comparing several stations can reveal more.",
            ("Outer choices match", "fbf, obo"),
            ("Outer choices differ", "fbo, obf"),
            ("Single books that separate them", "0 of 52"),
        ),
        frame(
            "Compare the bills",
            "On separate copies buy the short and long orders at the first two primary intakes of 65180.",
            "Grants spent · P1 and P2 together",
            "Sum the two long orders on each arm across both appointments. Also total the ten-payment orders.",
            "All four preparations cost the same on each test. These bills measure the cost of completing particular jobs.",
            *[
                (t + " · long / short", f"{bills[t][0]} / {bills[t][1]}")
                for t in EXAMPLES
            ],
        ),
        frame(
            "Make a prediction",
            "At the first primary intake of 65180, give one grant each to 65278 and 64768. Let ordinary payments continue.",
            "D · station 65252",
            "D closes each group of receipts with its next payment out. Write 1 if 65255 pays in that group and 0 otherwise. Read groups five and six after the grants.",
            "The forecast comes from a pilot with one middle launch. Keep it fixed for the double launch.",
            ("Match · forecast", "01"),
            ("Differ · forecast", "10"),
        ),
        frame(
            "Read the fifth group",
            "Start with fbf. Open Matched payments to follow a payment from 65255, D’s reply to 65163 and the return.",
            "D · fbf versus fbo",
            "Change only the right launch. The same payment from 65255 now arrives in group six.",
            "Each trial gives one payment from 65255 across the two groups. Its position separates the readings.",
            ("fbf · payers at 5", names(payers["fbf"][0])),
            ("fbf · payers at 6", names(payers["fbf"][1])),
            ("fbo · payers at 5", names(payers["fbo"][0])),
            ("fbo · payers at 6", names(payers["fbo"][1])),
        ),
        frame(
            "Reverse both outside choices",
            "Check obo and obf as well. Keep the centre, both grants and D’s question fixed.",
            "D · answers in groups 5 and 6",
            "D distinguishes the two mixtures on all four trials. The answers run the other way round from the forecast.",
            "With the middle launch doubled, matching gives 10 and differing gives 01. Calling the original forecast correct would hide this reversal.",
            *[
                (t + " · " + ("match" if t[0] == t[2] else "differ"), word)
                for t, word in zip(EXAMPLES, words[3], strict=True)
            ],
        ),
        frame(
            "Remove the grants",
            "Repeat on fresh copies. Remove both grants or keep just the left or the right one.",
            "D · two matches / two differences",
            "Read fbf and obo before the slash, fbo and obf after it. On the right-only trials 10 occurs on both sides.",
            "Only the two-grant probe separates these four trials without a tie. Ordinary changes in payment routes remain possible.",
            *[
                (label, f"{a} {b} / {c} {d}")
                for label, (a, b, c, d) in zip(
                    ("Neither", "Left only", "Right only", "Both"), words, strict=True
                )
            ],
        ),
        frame(
            "Score the original forecast",
            "Include both scans, six stops on bounded Level 202 and four on complete Level 5. Change the middle preparation as well.",
            "D · correct answers with both grants",
            "The original prediction holds on 160 of 320 trials including the pilot. With the middle blank, 20 trials even give two payments from the chosen payer.",
            "The middle setting matters. D can read a relation after probing, while the unprobed phase between clock marks remains open.",
            *[
                (label, f"{totals[key, True]} of 80")
                for key, label in (
                    ("f", "First"),
                    ("o", "Opposite"),
                    ("b", "Double"),
                    ("-", "Blank"),
                )
            ],
        ),
        frame(
            "Wait before the right grant",
            "Repeat with the left grant at the original stop. Wait until the central reader gets one or two more primary payments before giving the right grant.",
            "D · predict ten groups",
            "The new forecast names all ten groups of payers. In groups nine and ten predict 10 for matching signs with the middle blank or doubled, and 01 with one middle launch.",
            "Opposite signs should reverse the order. The same payer should appear exactly once. Each group closes on D’s next outgoing payment.",
            ("Left grants", 1),
            ("Right grants", 1),
            ("Read at groups", "9 and 10"),
            ("Middle settings", 4),
        ),
        frame(
            "Read the delayed replies",
            "Test every eligible start on both mountings. Both scans repeat each preparation. Keep the original 160 misses in the earlier comparison.",
            "All ten groups correct",
            "Across groups nine and ten, D hears each neighbour once and pays each once. The order still reveals whether the two signs agree.",
            "D’s launch ticket also reveals the left choice. Together these records recover both signs. A classical relay can do this.",
            ("202 · one later", "160 of 160"),
            ("202 · two later", "128 of 128"),
            ("5 · one later", "96 of 96"),
            ("5 · two later", "64 of 64"),
        ),
        frame(
            "Compare D’s two clocks",
            "Hold the left and middle choices fixed. Reverse the right choice. Match the first nine payments from D’s named neighbour.",
            "384 matched pairs",
            "Count all book entries, then count groups of receipts. Just one payment moves on the entry count. The group count stays one apart from that payment onward.",
            "Splitting one group changes the count of groups even after the entry numbers agree. A lasting change of frequency is still unproved.",
            ("Payments matched per pair", 9),
            ("Shifted entry numbers", 1),
            ("Entry shift on 202", 2),
            ("Entry shift on 5", 1),
        ),
    ]
    frames[-3]["source"] = (
        source.replace(REV, "c3e0fb8b04c8f29f691d998d1d0ab78c4b171723")
        + "/DELAY_PLAN.md"
    )
    frames[-1]["source"] = source + "/ordinal.py"
    frames[2]["source"] = source.replace(REV, PLAN_REV) + "/PLAN.md"
    more = [
        (
            "between",
            frame(
                "Move one grant between receipts",
                "Keep the left grant fixed. Give the right one on the intervening receipt instead of either primary. Use the double middle launch at the first appointment.",
                "65252 · count triples before the split",
                "Swap only the right launch. The earlier primaries give three or two triples. The later primaries give three or four. In between, both give three.",
                "Only seven stations change their signed pages in these paired intervening trials. All seven are on the right circuit. The forecast of a match to the later primary missed half the trials.",
                ("First launch · before / between / after", "3 / 3 / 3"),
                ("Opposite · before / between / after", "2 / 3 / 4"),
                ("Later forecast correct", "224 of 448"),
                ("Neighbour’s deadline correct", "448 of 448"),
            ),
        ),
        (
            "between",
            frame(
                "Let each station set its own appointment",
                "The left station acts when 65275 pays it. On the right use a receipt from 62081 for a primary trial or an issue to 65153 for the intervening one.",
                "65252 · begin after 65255 pays",
                "In the native rerun the right station can act one service earlier on the intervening trials. It has no opportunity to spend in between.",
                "The local instructions reproduce all signed operations on this panel. Nobody has to watch a shared timer.",
                ("Original starts", 320),
                ("Delayed starts", 448),
                ("Intervening starts", 448),
                ("Complete matches", "1,216 of 1,216"),
            ),
        ),
        (
            "free_wave",
            frame(
                "Follow an unprobed return",
                "Remove both grants. On the middle ring use two companion readings at 65180 to predict when 65166 will hear from 65165.",
                "65166 · between clock receipts or alongside one",
                "On the patch and the small sphere every positive answer has eight matched payments, four out and four back. The reverse route breaks after one or three.",
                "This is a directed pattern of payments inside one circuit. Its wavelength between circuits is still unknown.",
                ("Correct comparisons", "2,048 of 2,048"),
                ("Forward returns", "1,024"),
                ("Reverse returns", 0),
            ),
        ),
    ]
    for directory, step in more:
        step["source"] = source.replace(REV, LOCAL_REV) + f"/{directory}/README.md"
        frames.append(step)
    frames.extend(comparison(candidate, source))
    return [
        dict(
            id="phase-mixer",
            rows=["OW-03", "OW-30"],
            title="Can D tell whether the two outer launches match?",
            source=source + "/README.md",
            preparation="Give two grants after the same primary receipt. D watches one payer on four preparations with identical work totals.",
            scope="OW-03 and OW-30 ask about a timed signal and its phase. This tests an active comparison on D’s own record. A quantum explanation and a conversion from work to energy remain open.",
            frames=frames,
            payments=route,
            paymentsLabel="Bounded Level 202, first scan, fbf at P1 with both grants. Follow four selected contacts at D across groups five and six. Book entries count from the original release.",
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
