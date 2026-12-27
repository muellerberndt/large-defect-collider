"""Reference output of the sketch's own code for the Collider Hilbert-space demonstration.

Run in the scratch tree, which holds byte-identical copies of the sketch's
sources and of the inputs they read:

    cd py/law-search/sm_einstein_reference
    ~/.pyenv/versions/3.13.7/bin/python -B ../../make_fixture.py FIXTURE.json DATA.json

It regenerates the two stored outputs (hilbert.js, journal_qubit.js) with the
sketch's own generate() and build(), requires byte equality with the stored
files, and then writes

    FIXTURE.json  values of the sketch's pure functions and the records, for the Node test
    DATA.json     the records the browser reads (stored records only, no result)
"""

from decimal import Decimal as D
from fractions import Fraction as F
from hashlib import sha256
from itertools import product
import json
from math import cos, sin
from pathlib import Path
import sys

sys.path.insert(0, ".")

import numpy as np
import sympy as sp

import journal_qubit as jq
import law
import modular_clocks
import quantum_reconstruction as q
import record_effects

# The screen chart, as the sketch's phase reader imports it.
Screen = q.Screen

HERE = Path(".").resolve()
FIXTURE, DATA = Path(sys.argv[1]), Path(sys.argv[2])
SOURCES = (
    "quantum_reconstruction.py",
    "journal_qubit.py",
    "record_effects.py",
    "law.py",
    "modular_clocks.py",
    "late_observer.py",
    "site/data/hilbert.js",
    "site/data/journal_qubit.js",
    "site/data/modular_clocks.js",
    "site/data/match_history.js",
    "JOURNAL_QUBIT.md",
    "MODULAR_CLOCKS.md",
    *(f"fixed_screen_records/L{level}.json" for level in jq.LEVELS),
)


def digest(path):
    return sha256(Path(path).read_bytes()).hexdigest()


def js(path):
    return json.loads(Path(path).read_text().split("=", 1)[1].strip()[:-1])


def number(z):
    return [str(z.re), str(z.im)]


def attempt(call):
    try:
        return dict(ok=call())
    except (ValueError, AssertionError) as error:
        return dict(error=str(error))


RAYS = {**q.PREPARATIONS, "Mperp": jq.M_PERP}
PAIRS = list(product(q.STATES, q.STATES, ("zero", "quarter")))


def comparator():
    return [
        [left, right, phase, conjugate, str(q.comparator_weight(left, right, phase, conjugate))]
        for left, right, phase, conjugate in product(
            q.STATES, q.STATES, q.PHASES, (False, True)
        )
    ]


def masks():
    rows = []
    for count, brights, offsets in (
        (50, (0, 5, 9, 25, 34, 40, 41, 45, 50), range(50)),
        (125, (44, 108), range(125)),
        (34, (0, 7, 34), (0, 5, 33)),
        (17, (3,), (0, 16)),
        (1, (0, 1), (0,)),
    ):
        for bright, offset in product(brights, offsets):
            rows.append([count, bright, offset, format(q._draw_mask(count, bright, offset), "x")])
    return rows


def counts_of(conjugate):
    """The table of count fractions recover() reads, from the supplied comparator."""
    return tuple(
        tuple(
            tuple(q.comparator_weight(a, b, p, conjugate) for p in ("zero", "quarter"))
            for b in q.STATES
        )
        for a in q.STATES
    )


def recovered(counts):
    gram, cols = q.recover(counts)
    return dict(
        gram=[[number(z) for z in row] for row in gram],
        columns=[[number(z) for z in col] for col in cols],
        predictions={
            phase: [[str(q.predict_bright(g, phase)) for g in row] for row in gram]
            for phase in q.PHASES
        },
    )


def damaged():
    """recover() on tables that carry no two-dimensional Hilbert description."""
    base = [[list(cell) for cell in row] for row in counts_of(False)]
    cases = []

    def case(name, edits):
        table = [[list(cell) for cell in row] for row in base]
        for i, j, k, value in edits:
            table[i][j][k] = F(value)
        frozen = tuple(tuple(tuple(cell) for cell in row) for row in table)
        result = attempt(lambda: recovered(frozen))
        cases.append(
            dict(
                name=name,
                edits=[[i, j, k, str(F(value))] for i, j, k, value in edits],
                result=result,
            )
        )

    case("unchanged", [])
    # The law's own negative control: one quarter-phase reading lowered by one exposure in fifty.
    case("one quarter-phase count lowered by one exposure", [(2, 3, 1, F(41, 50) - F(1, 50))])
    case("a preparation compared with itself reads 49 of 50", [(2, 2, 0, F(49, 50))])
    case("H and V overlap", [(0, 1, 0, F(26, 50)), (1, 0, 0, F(26, 50))])
    case(
        "both in-phase M, Q counts raised by one exposure",
        [(2, 3, 0, F(35, 50)), (3, 2, 0, F(35, 50))],
    )
    return cases


def reading_errors(across):
    """settle() and read() refusals, with the sketch's own messages."""
    ok = q.Request(0, 3, "M", "Q", "quarter")
    assert 5 not in across[0] and 3 in across[0]
    books = q.settle(ok, across)
    reply = q.read(books, 0)
    rows = [
        dict(case="delivered", result=dict(ok=[reply.author, reply.version, reply.total, format(reply.bright_mask, "x")])),
        dict(case="no shared side", result=attempt(lambda: q.settle(q.Request(0, 5, "M", "Q", "zero"), across))),
        dict(case="version zero", result=attempt(lambda: q.settle(ok, across, first_version=0))),
        dict(
            case="weight outside the ticket bank",
            result=attempt(lambda: q.settle(ok, across, apparatus=lambda r: (50, F(1, 3)))),
        ),
        dict(case="wrong reader", result=attempt(lambda: q.read(books, 3))),
        dict(case="wrong version", result=attempt(lambda: q.read(books, 0, first_version=2))),
    ]
    later = q.settle(ok, across, first_version=7)
    reply = q.read(later, 0, first_version=7)
    rows.append(dict(case="later version", result=dict(ok=[reply.author, reply.version, reply.total, format(reply.bright_mask, "x")])))
    return rows


def sharp():
    weights = [
        [a, b, attempt(lambda: str(record_effects.sharp_weight(RAYS[a], RAYS[b])))]
        for a, b in product(RAYS, RAYS)
    ]
    measured = [
        [state, basis, attempt(lambda: [jq.measurement(RAYS[state], basis, t)[0] for t in range(25)])]
        for state, basis in product(RAYS, jq.AXES)
    ]
    return dict(weights=weights, measurement=measured)


def level_records(level, raw):
    """The originals of one level, grouped as observer 0 holds them at edition 8."""
    prefix = f"L{level}/journal-qubit"
    rec = {r["tag"]: r for r in raw["originals"]}
    issued, seen = raw["issuedEdition"], raw["homeFirstSeen"]

    def editions(tags):
        found = {(issued[t], seen["0"][t], seen["3"][t]) for t in tags}
        assert len(found) == 1, (level, tags[:2], found)
        (value,) = found
        return list(value)

    zero = {0: raw["rawLateGate"]["tag"], 3: prefix + "/peer/first-setting-received"}

    def clock(tags):
        """The one hand reading stamped on every record of a group, with its author."""
        found = {json.dumps(rec[t]["clock"], sort_keys=True) for t in tags}
        homes = {rec[t]["home"] for t in tags}
        assert len(found) == 1 and len(homes) == 1, (level, tags[:2], found)
        stamp, (home,) = json.loads(found.pop()), homes
        assert stamp["home"] == str(home) and stamp["zeroTag"] == zero[home]
        assert str(modular_clocks.ticks_read(stamp, True)) == stamp["ticks"]
        return dict(
            home=str(home),
            **{k: stamp[k] for k in ("ticks", "windings", "sector", "xPlusCode", "yPlusCode")},
        )

    rails = {}
    for arm in ("coherent", "conjugate"):
        tags = [f"{prefix}/{arm}/{a}-{b}/{p}" for a, b, p in PAIRS]
        held = f"{prefix}/{arm}/M-Q/reserved"
        sealed = f"{prefix}/{arm}/sealed-forecast"
        assert all(rec[t]["total"] == 50 and rec[t]["home"] == 3 for t in tags)
        assert [(rec[t]["left"], rec[t]["right"], rec[t]["phase"]) for t in tags] == PAIRS
        assert rec[held]["total"] == 125 and rec[sealed]["home"] == 0
        assert rec[sealed]["parentTags"] == tags and rec[held]["parentTag"] == sealed
        rails[arm] = dict(
            masks=[rec[t]["brightMask"] for t in tags],
            total=50,
            reserved=rec[held]["brightMask"],
            reservedTotal=rec[held]["total"],
            sealedForecast=rec[sealed]["forecast"],
            editions=dict(
                settings=editions([f"{prefix}/{arm}/training-settings"]),
                replies=editions(tags),
                forecast=editions([sealed]),
                reserved=editions([held]),
            ),
            clocks=dict(
                settings=clock([f"{prefix}/{arm}/training-settings"]),
                replies=clock(tags),
                forecast=clock([sealed]),
                reserved=clock([held]),
            ),
        )
    shots = range(jq.N)
    stage = lambda arm, name: [f"{prefix}/{arm}/{i}/{name}" for i in shots]
    letters = {"H": "H", "V": "V", "M": "M", "Mperp": "P"}
    line = lambda tags, key: "".join(letters[rec[t][key]] for t in tags)
    first, repeat, back, seen_tags = (stage("sharp", s) for s in ("first", "repeat", "return", "seen"))
    control_first, control = stage("controls", "first"), stage("controls", "control")
    assert all(rec[t]["home"] == 0 for t in first + repeat + back + control_first + control)
    assert all(rec[t]["home"] == 3 for t in seen_tags)
    assert all(rec[a]["parentTag"] == b for a, b in zip(seen_tags, first))
    sealed = rec[f"{prefix}/sharp/sealed-probabilities"]
    return dict(
        prefix=prefix,
        reader="0",
        detector="3",
        sides={str(h): [str(p) for p in jq.cone(level)[0][h]] for h in jq.HOMES},
        rails=rails,
        sharp=dict(
            total=jq.N,
            prepared=rec[f"{prefix}/sharp/M-bank-prepared"]["prepared"],
            sealedProbabilities=sealed["probabilities"],
            first=line(first, "outcome"),
            repeat=line(repeat, "outcome"),
            back=line(back, "outcome"),
            copy=line(seen_tags, "recordedOutcome"),
            controlFirst=line(control_first, "outcome"),
            reset=line(control, "resetRepeat"),
            bypass=line(control, "bypassReturn"),
            editions=dict(
                sealed=editions([sealed["tag"]]),
                prepared=editions([f"{prefix}/sharp/M-bank-prepared"]),
                first=editions(first),
                repeat=editions(repeat),
                back=editions(back),
                copy=editions(seen_tags),
                controlFirst=editions(control_first),
                control=editions(control),
            ),
            clocks=dict(
                sealed=clock([sealed["tag"]]),
                prepared=clock([f"{prefix}/sharp/M-bank-prepared"]),
                first=clock(first),
                repeat=clock(repeat),
                back=clock(back),
                copy=clock(seen_tags),
                controlFirst=clock(control_first),
                control=clock(control),
            ),
        ),
        peerStart=dict(editions=editions([zero[3]]), clock=clock([zero[3]])),
        controlsOpening=dict(
            editions=editions([f"{prefix}/controls/opening"]),
            clock=clock([f"{prefix}/controls/opening"]),
        ),
        pageCounts=raw["homePageCounts"],
        originals=len(raw["originals"]),
    )


def clock():
    step = law.MODULAR_STEP
    reference = modular_clocks.reference()
    stored = js(HERE / "site/data/modular_clocks.js")["reference"]
    assert reference == stored, "modular_clocks.reference() differs from the stored record"
    return dict(
        stepExpression=str(step),
        step=float(step),
        phasePerTick=float(step * sp.log(3)),
        versionTicks="modular_ticks = version - 1 (law.py)",
        reference={
            k: reference[k]
            for k in ("weights", "tomography", "logOdds", "turnRadians", "modularPerTick", "sitesPerPeriod", "probeRecords")
        },
    )


QUARTERS = [D(k) / 4 for k in range(0, 24 * 4 + 1)]
FINER = [D(x) for x in ("13.375", "0.015625", "11.984375", "5.5", "6.5", "23.5", "17.484375")]


def hand():
    """capture() and ticks_read() of modular_clocks.py on quarter ticks 0 to 24 and a few finer readings."""
    rows = []
    for ticks in QUARTERS + FINER:
        stamp = modular_clocks.capture(ticks)
        rows.append(
            [
                str(ticks),
                stamp["windings"],
                stamp["sector"],
                stamp["xPlusCode"],
                stamp["yPlusCode"],
                str(modular_clocks.ticks_read(stamp, True)),
                str(modular_clocks.ticks_read(stamp, False)),
            ]
        )
    dephased = dict(modular_clocks.capture(D(0)), xPlusCode=modular_clocks.QREF // 2, yPlusCode=modular_clocks.QREF // 2)
    slipped = dict(modular_clocks.capture(D(4)), sector=6)
    return dict(
        turn=modular_clocks.TURN,
        fine=modular_clocks.FINE,
        codeScale=modular_clocks.QREF,
        rows=rows,
        refusals=[
            dict(case="dephased probes", stamp=dephased, result=attempt(lambda: str(modular_clocks.ticks_read(dephased, True)))),
            dict(case="sector and probes disagree", stamp=slipped, result=attempt(lambda: str(modular_clocks.ticks_read(slipped, True)))),
        ],
    )


def turned():
    """The recovered columns with the second coordinate turned by the hand's phase.

    The turn is no part of the sketch. Its values here come from the sketch's
    own Number arithmetic, coordinates() and predict_bright() applied to the
    turned columns: floats on quarter ticks, exact fractions on quarter turns.
    """
    gram, cols = q.recover(counts_of(False))
    rays = dict(zip(q.STATES, cols, strict=True))
    rays["Mperp"] = (q.Number(-cols[2][1].re), q.Number(cols[2][0].re))
    exact = {
        phase: [[q.predict_bright(g, phase) for g in row] for row in gram] for phase in q.PHASES
    }
    rows = []
    for ticks in QUARTERS[: 4 * 18 + 1]:
        phase = float(ticks % 12) * modular_clocks.TURN
        u = q.Number(cos(phase), sin(phase))
        moved = {name: (col[0], col[1] * u) for name, col in rays.items()}
        worst = max(
            abs(float(q.predict_bright(q.inner(moved[a], moved[b]), p)) - float(exact[p][i][j]))
            for p in q.PHASES
            for i, a in enumerate(q.STATES)
            for j, b in enumerate(q.STATES)
        )
        rows.append(
            dict(
                ticks=str(ticks),
                phaseRadians=phase,
                bloch={name: jq.coordinates(col)["bloch"] for name, col in moved.items()},
                worstPredictionChange=worst,
            )
        )
    quarter_turns = {}
    for ticks, (c, s) in ((0, (1, 0)), (3, (0, 1)), (6, (-1, 0)), (9, (0, -1))):
        u = q.Number(F(c), F(s))
        moved = {name: (col[0], col[1] * u) for name, col in rays.items()}
        for p in q.PHASES:
            for i, a in enumerate(q.STATES):
                for j, b in enumerate(q.STATES):
                    assert q.predict_bright(q.inner(moved[a], moved[b]), p) == exact[p][i][j]
        quarter_turns[str(ticks)] = {
            name: dict(columns=[number(z) for z in col], bloch=jq.coordinates(col)["bloch"])
            for name, col in moved.items()
        }
    return dict(rows=rows, quarterTurns=quarter_turns)


def main():
    # 1. Both stored outputs, regenerated by the sketch's own code.
    stored_hilbert = (HERE / "site/data/hilbert.js").read_text()
    made = q.generate()
    text = "window.OPH_HILBERT=" + json.dumps(made, ensure_ascii=False, separators=(",", ":")) + ";\n"
    assert text == stored_hilbert, "generate() differs from the stored hilbert.js"
    archive = HERE.parents[2] / "out" / "qubit"
    stored_journal = (HERE / "site/data/journal_qubit.js").read_text()
    built = jq.build(HERE / "fixed_screen_records", archive)
    text = "window.OPH_JOURNAL_QUBIT=" + json.dumps(built, separators=(",", ":"), allow_nan=False) + ";\n"
    assert text == stored_journal, "build() differs from the stored journal_qubit.js"

    # 2. The Level 3 lab.
    chart = Screen(3)
    across = tuple(tuple(int(i) for i in row) for row in chart.across)
    level3 = {k: made[k] for k in made if k not in ("maskReading", "preparationScope")}
    conj = q.collect(0, made["peers"][0], across, conjugate=True)
    conjugate_masks = list(conj[5])

    # 3. The qubit journals.
    levels, summaries = {}, {}
    for level in jq.LEVELS:
        path = archive / f"L{level}.json"
        raw = json.loads(path.read_bytes())
        summary = built["byLevel"][str(level)]
        assert digest(path) == summary["publication"]["rawSha256"]
        levels[str(level)] = dict(level_records(level, raw), rawSha256=digest(path))
        summaries[str(level)] = dict(
            reconstruction=summary["reconstruction"],
            sequence={
                k: v
                for k, v in summary["sequence"].items()
                if k not in ("examples", "tickExamples", "tickSchedule")
            },
            controls=summary["controls"],
            publication={
                k: summary["publication"][k]
                for k in (
                    "firstResultEdition",
                    "peerFirstReceiptEdition",
                    "ackHome0Edition",
                    "heldOverlapEdition",
                    "terminalEdition",
                    "homePageCounts",
                    "originCount",
                    "coneHomes",
                    "matchingSingleCopies",
                    "rawSha256",
                )
            },
        )

    sources = {name: digest(HERE / name) for name in SOURCES}
    coherent = recovered(counts_of(False))
    fixture = dict(
        made="quantum_reconstruction.py, journal_qubit.py, record_effects.py, law.py and modular_clocks.py of the sketch, run as byte-identical scratch copies",
        python=sys.version.split()[0],
        numpy=np.__version__,
        sympy=sp.__version__,
        sources=sources,
        regenerated={"site/data/hilbert.js": True, "site/data/journal_qubit.js": True},
        constants=dict(
            states=list(q.STATES),
            phases={k: [str(c), str(s)] for k, (c, s) in q.PHASES.items()},
            preparations={k: [number(z) for z in v] for k, v in RAYS.items()},
            axes={k: [name for name, _ in v] for k, v in jq.AXES.items()},
            shots=jq.N,
            levels=list(jq.LEVELS),
            homes=list(jq.HOMES),
        ),
        comparator=comparator(),
        masks=masks(),
        recover=dict(coherent=coherent, conjugate=recovered(counts_of(True))),
        damaged=damaged(),
        reading=reading_errors(across),
        sharp=sharp(),
        forecastSharp=dict(
            coherent=jq.forecast_sharp(q.recover(counts_of(False))[0]),
            conjugate=jq.forecast_sharp(q.recover(counts_of(True))[0]),
        ),
        coordinates={name: jq.coordinates(ray) for name, ray in RAYS.items()},
        screens={str(n): Screen(n).across.tolist() for n in (0, 1, 2, 3)},
        level3=dict(level3, conjugateMasks=conjugate_masks),
        levels=levels,
        summaries=summaries,
        scope=built["scope"],
        clock=clock(),
        hand=hand(),
        turned=turned(),
    )
    FIXTURE.write_text(json.dumps(fixture, separators=(",", ":")) + "\n")

    data = dict(
        about="Records of the sketch form of the repair law, as its own code wrote them, with the forecasts the observer sealed in its own journal. The page recomputes every forecast from the counts.",
        sources={
            name: sources[name]
            for name in ("site/data/hilbert.js", "site/data/journal_qubit.js")
        },
        level3=dict(
            level=3,
            homes=made["homes"],
            peers=made["peers"],
            bookClass=made["bookClass"],
            brightMasks=made["brightMasks"],
            conjugateHome=0,
            conjugateMasks=conjugate_masks,
        ),
        levels=levels,
    )
    DATA.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    for path in (FIXTURE, DATA):
        print(path, path.stat().st_size, "bytes", digest(path)[:16])


if __name__ == "__main__":
    main()
