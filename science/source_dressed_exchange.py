"""Replay the original 7796 source collar during a newly commissioned exchange.

From the collider, run ../reverse-engineering-reality/.venv/bin/python -B
science/source_dressed_exchange.py --verify. The receipt distinguishes archived
addresses, exact joined-seam predictions and seeded finite model trials.
"""

import argparse
from collections import Counter
from hashlib import sha256
import gzip
from itertools import product
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import numpy as np
import sympy as sp

from exchange_rings import chart
from archive_campaign import Release, Wiring, positions
from repair_history_trials import PACKED, dense_oracle, write_graph

ROOT = Path(__file__).resolve().parents[1]
RER = ROOT.parent / "reverse-engineering-reality"
DATA = ROOT / "docs/LSS/data"
RECEIPT = Path(__file__).with_name("source-dressed-exchange.json")
sys.path.insert(0, str(RER))
from model.experiments.joined_seam.replay import (
    DOUBLE, KAPPA, VACANT, WEAK_DOWN, WEAK_UP, charged_write,
)
from model.executable_model.carrier import CELL_SEAMS

CROSSED = "LCRLCR"
HELD = "LCCLRR"
IDENTITY = "LCRRCL"
REVERSED = CROSSED[::-1]
PHASE_LABELS = ("even", "odd")
TRIALS = 2**18
SEED = 779644


def address():
    catalog = json.loads((DATA / "encounter-swap-sources.json").read_bytes())
    spec = catalog["boards"]["l13"]
    raw = (DATA / spec["file"]).read_bytes()
    assert sha256(raw).hexdigest() == spec["sha256"]
    assert sha256((DATA / "encounters-l13.json.gz").read_bytes()).hexdigest() == spec["inputSHA256"]
    roster = json.loads(gzip.decompress(raw))
    assert len(roster["rows"]) == spec["sources"]
    (row,) = [dict(zip(roster["columns"], item, strict=True)) for item in roster["rows"] if item[0] == 4]
    assert (row["componentA"], row["componentB"], row["kind"]) == (7796, 7796, "same")
    baseline = json.loads((DATA / "like-stock-exchange.json").read_bytes())
    (booking,) = [s for s in baseline["boards"]["l13"]["matched_lower_bookings"] if s["component"] == 7796]
    assert [booking[k] for k in ("encounter", "original_source", "original_partner", "original_receiver")] == [4, 2598, 2604, 2599]
    frames = json.loads((DATA / "material-ports.json").read_bytes())
    for gates, ends, rank, flags in (
        ("gateA", ("faceA", "remoteA"), 40, [18, 24]),
        ("gateB", ("faceB", "remoteB"), 26, [24, 18]),
        ("gateContact", ("faceA", "faceB"), 44, [5, 5]),
    ):
        assert [gate[3] for gate in row[gates]] == flags
        for key, (slot, port, stamp, _) in zip(ends, row[gates], strict=True):
            assert chart(frames, "l13", row[key])[slot] == port and stamp == rank
    native = {frozenset(edge) for edge in CELL_SEAMS}
    assert native == {frozenset(e) for e in json.loads((DATA / "compact-cells.json").read_bytes())["internal"]}
    assert row["routeA"] == [10, 2, 3] and row["routeB"] == [2, 10, 0]
    assert all(frozenset(e) in native for e in [(2, 10), (10, 0), (2, 3), (2, 4)])
    assert all(site != [2598, 10] for site in booking["junction_center_A_B_spare"])
    return {
        "component": 7796, "encounter": 4, "roster_sha256": spec["sha256"],
        "upstream_encounter_sha256": spec["inputSHA256"], "roster_encounters": spec["sources"],
        "original_material_booking_source_partner_receiver": [2598, 2604, 2599],
        "source_mouth_and_retained_partner": [[2598, 10], [2604, 8]],
        "second_birth_transfer_on_fresh_blank_collars": [[3353, 2], [3353, 10], [3353, 0], [2598, 3]],
        "second_heralded_partner_held": [3358, 1],
        "baseline_fixture_center_left_right_spare": booking["junction_center_A_B_spare"],
        "new_fixture_center_left_right_spare_for_right_mount": [[2598, 2], [2598, 3], [2598, 10], [2598, 4]],
        "left_mount": "Interchange the two physical leaf assignments while keeping source, staging and spare fixed.",
        "archive_scope": "Two strict events and a reciprocal quiet contact. The exchange schedule and its pointer counts below are fresh model interventions.",
    }


def source_generator():
    """Build the actual self-inverse echo on the balanced-coin strict-sign block."""
    local = list(product((VACANT, WEAK_UP, WEAK_DOWN), repeat=2))
    written = list(product((-2, 2), local))
    w = sp.zeros(len(written), 2)
    # Contract each native coin amplitude with the balanced coin bra.
    for col, pair in enumerate(((VACANT, DOUBLE), (DOUBLE, VACANT))):
        for (_, d, u, v), amplitude in charged_write(*pair).items():
            w[written.index((d, (u, v))), col] += amplitude/sp.sqrt(2)
    reversal = sp.zeros(len(written))
    for i, (d, pair) in enumerate(written):
        reversal[written.index((-d, pair)), i] = 1
    eye = sp.eye(len(written))
    assert w.T*w == sp.eye(2)
    echo = sp.zeros(2).row_join(w.T).col_join(w.row_join(eye-w*w.T))
    assert echo**2 == sp.eye(echo.rows)
    mem = 4*KAPPA*eye + (eye - reversal)/2
    h = echo*sp.diag(sp.zeros(2), mem)*echo
    spin = sp.zeros(len(local), 1)
    spin[local.index((WEAK_UP, WEAK_DOWN))] = 1/sp.sqrt(2)
    spin[local.index((WEAK_DOWN, WEAK_UP))] = -1/sp.sqrt(2)
    ps = spin*spin.T
    assert h[:2, 2:] == sp.zeros(2, len(written))
    for parity, energy in ((1, 32), (-1, 33)):
        lift = sp.Matrix.vstack(sp.eye(9), parity*sp.eye(9))/sp.sqrt(2)
        assert h[2:, 2:]*lift == lift*(energy*(sp.eye(9)-ps))
    # On a final source singlet the echo sends the two signs to the two
    # original blank ordered double/vacuum words. Ordinary full endpoint
    # SWAP on those words reads even/odd using the balanced route pointer.
    assert h[:2, :2] == 32*sp.eye(2) + (sp.eye(2)-sp.Matrix([[0, 1], [1, 0]]))/2
    return {"native_write_columns": 2, "balanced_coin_written_block_dimension": len(written),
            "native_reversal_sector_energies": [32, 33], "written_generator":
            "(32 or 33) times (identity minus occupied-endpoint weak-singlet projector)",
            "source_read": "Unwrite the retained signed collar and read blank. On acceptance the source sign pair maps to ordered double/vacuum words. A controlled native full SWAP on those blank words and a balanced pointer read resolves reversal parity."}


def primary_repair():
    """Freeze the native event schedule and withhold only its two registered writes."""
    release = Release(DATA)
    wire = Wiring(release, "l13", release.manifest("native-wiring/manifest.json"))
    archive = json.loads(gzip.decompress(release.read("encounters-l13.json.gz")))
    row = dict(zip(archive["columns"], archive["rows"][4], strict=True))
    assert [row[k] for k in ("offset_a", "partner_a", "offset_b", "partner_b", "contact_rank")] == [2598, 2604, 3353, 3358, 44]
    offsets = [row["offset_a"], row["offset_b"]]
    nodes = wire.packed(*positions(wire.depth, np.array(offsets)))
    seed = [(int(nodes[i]), row["birth_slot_" + side]) for i, side in enumerate(("a", "b"))]
    summaries = {}
    with TemporaryDirectory() as td:
        path = Path(td)/"level13-primary-graph"
        write_graph(wire, path)
        graph = np.memmap(path, dtype=PACKED, mode="r")
        for i, side in enumerate(("a", "b")):
            slot = row["slot_" + side]
            assert (graph[nodes[i]]["neighbor"][slot], graph[nodes[i]]["rank"][slot],
                    graph[nodes[i]]["receipt"][slot]) == (nodes[1-i], 44, 5)
        for label, disabled in (("withhold_A", seed[:1]), ("withhold_B", seed[1:]), ("withhold_both", seed)):
            stats, escaped = dense_oracle(graph, disabled, radius=12, contact=tuple(nodes))
            assert not escaped
            summaries[label] = {
                "rank_44_incoming_A_B": [stats["contact_incoming_a"], stats["contact_incoming_b"]],
                "rank_44_strict": stats["contact_kind"] == 2, "changed_appointments": stats["changed_appointments"],
                "added_strict": stats["added_strict"], "removed_strict": stats["removed_strict"],
                "settled_site_work_gap_change": stats["added_strict"] - stats["removed_strict"],
                "settled_bond_work_half_gap_change": stats["bond_work_delta_half_gaps"],
            }
        del graph
    assert [s["rank_44_incoming_A_B"] for s in summaries.values()] == [[2, 1], [1, 0], [2, 0]]
    assert [s["rank_44_strict"] for s in summaries.values()] == [False, False, True]
    cross = {}
    for key in ("settled_site_work_gap_change", "settled_bond_work_half_gap_change"):
        cross[key] = summaries["withhold_both"][key] - summaries["withhold_A"][key] - summaries["withhold_B"][key]
    assert list(cross.values()) == [1, 1]
    return {"original_rank_44": {"reciprocal_bytes": [5, 5], "incoming_A_B": [1, 1], "strict": False},
            "closed_dense_radius": 12, "counterfactuals": summaries, "joint_work_cross_terms": cross,
            "interpreter": "Strict repair fires at absolute incoming load contrast two under the frozen primary schedule. These are load and work records.",
            "wiring_manifest_sha256": release.files["native-wiring/manifest.json"]}


def arm(word, leaf, factors):
    """Carry the original weak labels, retaining the complete coherent upper spin."""
    positions = {"L": 0, "R": 1, "C": None, "O": None}
    amplitudes = sp.Matrix([0, 0, 1])  # upper on left original, right original, or remote
    history = []
    for edge, factor in zip(word, factors, strict=True):
        assert (positions["O"] is None) != (positions[edge] is None)
        positions["O"], positions[edge] = positions[edge], positions["O"]
        index = positions[leaf]
        history.append(index)
        if index is not None:
            other = amplitudes.copy()
            other[index], other[2] = amplitudes[2], amplitudes[index]
            amplitudes = (amplitudes + (factor - 1)*(amplitudes - other)/2).applyfunc(sp.expand)
    assert positions["O"] is None and positions["C"] is None
    return sp.Matrix([amplitudes[positions["L"]], amplitudes[positions["R"]], amplitudes[2]]), history, [positions["L"], positions["R"]]


def exact_checks():
    x = sp.symbols("x0:6", nonzero=True)
    invert = {k: 1/k for k in x}
    alpha, beta = x[0]*x[1], x[0]*x[1]*x[2]*x[3]
    records = {}
    for leaf in ("L", "R"):
        cross, ca, sources_c = arm(CROSSED, leaf, x)
        ref, ra, sources_r = arm(HELD, leaf, x)
        z = (ref.subs(invert).T*cross)[0]
        assert sources_c == [1, 0] and sources_r == [0, 1]
        if leaf == "L":
            assert cross == ref
        else:
            assert sp.simplify(z - (1+alpha)*(1+1/beta)/4) == 0
            zstar = z.subs(invert)
            modulus_squared = (1+alpha+beta)*(1+1/alpha+1/beta)
            assert sp.simplify((z+zstar)/2 - (modulus_squared-1)/8) == 0
        records[leaf] = {"crossed_source_occupant_after_each_hop": ca, "held_source_occupant_after_each_hop": ra}
    spin = sp.Matrix([0, 1, -1])/sp.sqrt(2)  # final right-source pair singlet
    for stroke, first, refword, bright in [(2, CROSSED, HELD, 0), (2, IDENTITY, HELD, 0),
                                          (3, CROSSED, HELD, 0), (3, REVERSED, HELD, 1)]:
        assert Counter(first) == Counter(refword)
        phases = [1]*6
        phases[stroke] = -1
        a, _, order = arm(first, "R", phases)
        b, _, reforder = arm(refword, "R", phases)
        assert order == ([0, 1] if first == IDENTITY else [1, 0])
        assert reforder == [0, 1]
        da, db = spin.dot(a), spin.dot(b)
        assert da**2 == db**2 == sp.Rational(1, 2)
        assert (da+db)**2 / (2*(da**2+db**2)) == bright
    return {"source_histories": records, "general_source_schedule":
            "Six arbitrary nonnegative dwells matched between arms by stroke. Blank transfer and written-source exposures alternate. Other seams held.",
            "left_source_bright": "1", "right_overlap": "(1+a)(1+conjugate(h))/4; a=exp(i E (t1+t2)), h=exp(i E (t1+t2+t3+t4))",
            "right_real_overlap": "(|1+a+h|^2-1)/8", "right_inclusive_bright_lower_bound": "7/16",
            "odd_parity_terminal_source_singlet_control": {
                "crossed_vs_held_stroke_three": "dark", "identity_vs_identity_stroke_three": "dark",
                "crossed_vs_held_stroke_four": "dark", "reversed_crossed_vs_same_held_stroke_four": "bright",
                "each_arm_accepts": "1/2", "one_exposure": "pi/33", "other_source_exposures": 0}}


def finite_trial(first, refword, leaf, fraction, rng):
    """Joint records keep all input rejections, pointer bits and source outcomes."""
    assert Counter(first) == Counter(refword)
    singlet = np.zeros(3)
    singlet[0 if leaf == "L" else 1], singlet[2] = 1/np.sqrt(2), -1/np.sqrt(2)
    probs = [0.75]  # two independent original birth-partner upper heralds
    blocks = {}
    for parity, energy in zip(PHASE_LABELS, (32, 33), strict=True):
        factors = [np.exp(1j*np.pi*energy*t) for t in fraction]
        a, b = [np.asarray(arm(w, leaf, factors)[0], complex).ravel() for w in (first, refword)]
        assert np.isclose(np.linalg.norm(a), 1) and np.isclose(np.linalg.norm(b), 1)
        z = np.vdot(b, a)
        ca, cb = singlet@a, singlet@b
        accept = (abs(ca)**2 + abs(cb)**2)/2
        bright = (1+z.real)/2
        joint_bright = abs(ca+cb)**2/4
        joint_dark = abs(ca-cb)**2/4
        cells = np.array([joint_bright, joint_dark, bright-joint_bright, 1-bright-joint_dark])
        assert min(cells) > -1e-12 and abs(sum(cells)-1) < 1e-12
        probs.extend(np.maximum(cells, 0)/8)
        blocks[parity] = dict(inclusive_overlap=[z.real, z.imag], bright=bright, quarter_turn_bright=(1+z.imag)/2,
                              singlet_accepts_arms=[abs(ca)**2, abs(cb)**2],
                              singlet_and_bright=joint_bright, singlet_bright=joint_bright/accept if accept > 1e-12 else None)
    inclusive = np.mean([v["bright"] for v in blocks.values()])
    accepted = np.mean([np.mean(v["singlet_accepts_arms"]) for v in blocks.values()])
    selected = np.mean([v["singlet_and_bright"] for v in blocks.values()])/accepted
    # Complement-parity bins are a bookkeeping marginal when the blank-return
    # SWAP analyzer accepts only the singlet. Pool these two unobserved sectors.
    raw = np.asarray(probs)
    observable = list(raw[[0, 1, 2, 5, 6]]) + [raw[3]+raw[7], raw[4]+raw[8]]
    clicks = rng.multinomial(TRIALS, observable)
    assert sum(clicks) == TRIALS
    def format_number(value):
        if isinstance(value, dict):
            return {k: format_number(v) for k, v in value.items()}
        if isinstance(value, list):
            return list(map(format_number, value))
        if isinstance(value, (float, np.floating)):
            return round(float(value), 12) + 0.0
        return value
    return format_number({"compared_words": [first, refword], "source_leaf": leaf, "dwells_over_pi": fraction,
            "inclusive_bright_unfiltered_source_sign": inclusive, "source_singlet_acceptance": accepted,
            "singlet_bright_unfiltered_source_sign": selected, "parity_predictions": blocks, "simulated_counts": clicks.tolist()})


def run():
    checks = exact_checks()
    rng = np.random.default_rng(SEED)
    third = [0, 0, 1/33, 0, 0, 0]
    fourth = [0, 0, 0, 1/33, 0, 0]
    settings = {
        "collar_held": (CROSSED, HELD, "R", [0]*6),
        "collar_on_left": (CROSSED, HELD, "L", [1/96]*6),
        "uniform_right": (CROSSED, HELD, "R", [1/96]*6),
        "singlet_eraser": (CROSSED, HELD, "R", third),
        "singlet_eraser_unfiltered_sign": (CROSSED, HELD, "R", [0, 0, 2/65, 0, 0, 0]),
        "identity_word_control": (IDENTITY, HELD, "R", third),
        "odd_word_forward": (CROSSED, HELD, "R", fourth),
        "odd_word_reverse": (REVERSED, HELD, "R", fourth),
    }
    runs = {label: finite_trial(*parameters, rng) for label, parameters in settings.items()}
    assert runs["singlet_eraser"]["parity_predictions"]["odd"]["singlet_bright"] == 0
    assert runs["odd_word_reverse"]["parity_predictions"]["odd"]["singlet_bright"] == 1
    assert runs["identity_word_control"]["parity_predictions"] == runs["singlet_eraser"]["parity_predictions"]
    assert all(s["inclusive_bright_unfiltered_source_sign"] >= 7/16-1e-12 for s in runs.values())
    return {"booking": address(), "echo_audit": source_generator(), "exact": checks, "runs": runs,
            "primary_repair": primary_repair(),
            "observations": "Model-generated seeded fresh counts. The archive has no six-stroke exchange-phase acquisition here.",
            "generator": "NumPy default_rng PCG64", "seed": SEED, "initiated_birth_pairs_per_setting": TRIALS,
            "joint_count_order": ["birth_herald_reject", "singlet_even_bright", "singlet_even_dark",
                                  "singlet_odd_bright", "singlet_odd_dark", "singlet_reject_bright", "singlet_reject_dark"],
            "phase_reference": "Balanced coherent crossed/held pointer, same edge counts, equal π on each blank hop, arm-matched written-collar holds. A common source dynamical phase cancels in each reversal sector.",
            "domain": "Isolated native joined-seam gates on fresh copies of those two seven-level writes. Controlled alternative to the archived quiet load booking. Concurrent free flight, other dressing and natural formation of a composite exchange class require separate receipts."}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--verify", action="store_true")
    action.add_argument("--write", action="store_true")
    args = parser.parse_args()
    result = run()
    if args.verify:
        assert result == json.loads(RECEIPT.read_bytes())
        print("Verified 7796 native written-source exchange and controls.")
    elif args.write:
        RECEIPT.write_text(json.dumps(result, indent=2) + "\n")
    else:
        print(json.dumps(result, indent=2))
