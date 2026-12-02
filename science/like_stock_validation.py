"""Independent two-birth exchange audit using the exponentiated seven-level seam.

Run with python3 -B science/like_stock_validation.py. Prints deterministic
ideal-instrument predictions and sensitivity controls; acquires no new clicks.
"""
from functools import lru_cache
import gzip
from hashlib import sha256
import json
from pathlib import Path
import sys

import numpy as np
from scipy.linalg import expm

from exchange_rings import chart


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "docs/LSS/data"
sys.path.insert(0, str(ROOT.parent / "reverse-engineering-reality"))
from model.experiments.joined_seam.replay import (
    DOUBLE, KAPPA, LOADS, VACANT, WEAK_DOWN, WEAK_UP, charged_write,
)
from model.executable_model.carrier import CELL_SEAMS


@lru_cache(maxsize=8)
def local_gate(time):
    """Exponentiate on all stock levels, then retain the invariant three-level sector."""
    n = len(LOADS)
    swap = np.eye(n*n).reshape(n, n, n*n).swapaxes(0, 1).reshape(n*n, n*n)
    contrast = np.subtract.outer(LOADS, LOADS).ravel()**2
    h = (np.eye(n*n) - swap)/2 + KAPPA*np.diag(contrast)
    unitary = expm(-1j*time*h)
    sector = [i*n+j for i in (VACANT, WEAK_UP, WEAK_DOWN)
              for j in (VACANT, WEAK_UP, WEAK_DOWN)]
    exterior = sorted(set(range(n*n)) - set(sector))
    assert np.linalg.norm(unitary[np.ix_(exterior, sector)]) < 1e-13
    if time == np.pi:
        assert np.linalg.norm(unitary-swap, 2) < 1e-13
    return unitary[np.ix_(sector, sector)]


def propagate(stock, edges, times=None):
    if times is None:
        times = [np.pi]*len(edges)
    for (a, b), t in zip(edges, times, strict=True):
        ordered = np.moveaxis(stock, (a, b), (0, 1))
        out = (local_gate(t) @ ordered.reshape(9, -1)).reshape(ordered.shape)
        stock = np.moveaxis(out, (0, 1), (a, b))
    return stock


def matched_geometry(board, row, frames):
    """Read the two strict edges and their later quiet encounter from reciprocal slots."""
    chain = [(row["remoteA"], row["gateA"][1][1])]
    chain.extend((row["faceA"], p) for p in row["routeA"])
    chain.extend((row["faceB"], p) for p in reversed(row["routeB"]))
    chain.append((row["remoteB"], row["gateB"][1][1]))
    assert len(set(chain)) == len(chain) == 8
    assert max(row["rankA"], row["rankB"]) < row["rankContact"]
    native = {frozenset(e) for e in CELL_SEAMS}
    for i, faces, gates, rank in (
        (0, (row["remoteA"], row["faceA"]), row["gateA"][::-1], row["rankA"]),
        (3, (row["faceA"], row["faceB"]), row["gateContact"], row["rankContact"]),
        (6, (row["faceB"], row["remoteB"]), row["gateB"], row["rankB"]),
    ):
        for site, face, (slot, port, event, flag) in zip(chain[i:i+2], faces, gates, strict=True):
            assert site == (face, port) and chart(frames, board, face)[slot] == port
            assert event == rank and flag in ((5,) if i == 3 else (18, 24))
    for i in (1, 2, 4, 5):
        assert chain[i][0] == chain[i+1][0] and frozenset((chain[i][1], chain[i+1][1])) in native
    station, center = chain[3]
    choices = [p for p in range(12) if p not in row["routeA"] and frozenset((p, center)) in native]
    return chain + [(station, min(choices))]


def birth(orientation):
    """The two strict collar labels yield the same normalized internal vector."""
    columns = charged_write(*orientation)
    streams = {}
    for (coin, sign, x, y), val in columns.items():
        stream = streams.setdefault((coin, sign), np.zeros((2, 2)))
        stream[x-WEAK_UP, y-WEAK_UP] = float(val)
    normalized = [a / np.linalg.norm(a) for a in streams.values()]
    np.testing.assert_allclose(normalized[0], normalized[1], atol=1e-14)
    return normalized[0]


def two_births(row):
    a = birth((DOUBLE, VACANT) if row["gateA"][1][3] == 18 else (VACANT, DOUBLE))
    b = birth((DOUBLE, VACANT) if row["gateB"][0][3] == 18 else (VACANT, DOUBLE))
    stock = np.zeros((3,)*9, complex)
    for i, j, k, l in np.ndindex(2, 2, 2, 2):
        stock[i+1, j+1, 0, 0, 0, 0, k+1, l+1, 0] = a[i, j]*b[k, l]
    return stock


def comparison(stock, i, j, arms):
    """Book stock/vacancy exchanges down the surveyed arms, compare, then unload."""
    loading = [(k, k+1) for k in range(i, 2)] + [(k, k-1) for k in range(j, 4, -1)]
    return [propagate(z, loading + route + loading[::-1]) for z, route in zip(stock, arms, strict=True)]


def overlap(arms):
    assert all(abs(np.linalg.norm(z.ravel())-1) < 2e-12 for z in arms)
    return np.vdot(arms[0].ravel(), arms[1].ravel())


def pointer_probability(z, phase, launch_weight=0.5, read_weight=0.5):
    """A split coherent arm with an independently chosen output balance and phase."""
    first = launch_weight*read_weight
    second = (1-launch_weight)*(1-read_weight)
    return first + second + 2*np.sqrt(first*second)*(np.exp(-1j*phase)*z).real


def read_board(board, row, meter, frames):
    ports = matched_geometry(board, row, frames)
    a, b, spare = 2, 4, 8
    routes = [[(3, leaf) for leaf in route] for route in
              ((a, spare, spare, a, b, b), (a, spare, b, a, spare, b))]
    original = two_births(row)
    partial = comparison([original]*2, 1, 6, routes)
    whole = comparison(partial, 0, 7, routes)
    assert ports == [tuple(s) for s in meter["unheralded_two_singlet_comparison"]["chain"]
                     + [meter["unheralded_two_singlet_comparison"]["spare"]]]
    assert [ports[i] for i in (3,2,4,8)] == [tuple(s) for s in meter["junction_center_A_B_spare"]]
    address = meter["original_source"]
    source_a = 0 if address == row["remoteA"] else 1
    source_b = 7 if address == row["remoteB"] else 6
    readouts = {}
    for tag, lower_a, lower_b in (("lower_lower", True, True),
                                  ("lower_upper", True, False), ("upper_lower", False, True)):
        selector = [slice(None)]*9
        selector[source_a] = 2 if lower_a else 1
        selector[source_b] = 2 if lower_b else 1
        selected = np.zeros_like(original)
        selected[tuple(selector)] = original[tuple(selector)]
        weight = np.linalg.norm(selected.ravel())**2
        assert abs(weight-0.25) < 1e-14
        staging = [(ports.index(tuple(left)), ports.index(tuple(right)))
                   for left, right in meter["common_staging_pulses_on_blank_transfer_collars"]]
        allowed = {frozenset((i, i+1)) for i in range(7)} | {frozenset((3, 8))}
        assert all(frozenset(edge) in allowed for edge in staging)
        prepared = propagate(selected/np.sqrt(weight), staging)
        for flip, ordering in (("AB", routes), ("BA", [list(reversed(route)) for route in routes])):
            arms = [propagate(prepared, route) for route in ordering]
            readouts[tag+"_"+flip] = overlap(arms)
        if tag == "lower_lower":
            # Extra dwell on one arm is a commanded phase/duration mismatch.
            # Changing its sign or recording its history requires its own calibration.
            bad = propagate(prepared, routes[1], [np.pi+np.pi/8]+[np.pi]*5)
            readouts["extra_dwell"] = overlap((propagate(prepared, routes[0]), bad))
    readouts.update(facing_halves=overlap(partial), complete_singlets=overlap(whole))
    # These are prepared internal controls on the same actual junction. No sign
    # is inserted in the propagator. The two branches carry no distinct markers.
    for sign in (1, -1):
        reference = np.zeros_like(original)
        label = [0]*9
        label[a], label[b] = 1, 2
        reference[tuple(label)] = 1/np.sqrt(2)
        label[a], label[b] = 2, 1
        reference[tuple(label)] = sign/np.sqrt(2)
        readouts["symmetric" if sign == 1 else "antisymmetric"] = overlap(
            [propagate(reference, route) for route in routes])
    ideal = {"lower_lower_AB": 1, "lower_lower_BA": 1,
             "lower_upper_AB": 0, "lower_upper_BA": 0,
             "upper_lower_AB": 0, "upper_lower_BA": 0,
             "facing_halves": 0.5, "complete_singlets": 1,
             "symmetric": 1, "antisymmetric": -1}
    error = max(abs(readouts[k]-v) for k, v in ideal.items())
    assert error < 2e-12 and readouts["extra_dwell"].real < -0.9
    # A balanced coherent external comparator recombines the two entire joint arms.
    output = {k: [float(pointer_probability(z, phi)) for phi in (0, np.pi/2)]
              for k, z in readouts.items()}
    asymmetric = {}
    for k in ("lower_lower_AB", "antisymmetric", "lower_upper_AB"):
        z = readouts[k]
        opposite = [pointer_probability(z, phi, 0.2, 0.57) for phi in (0, np.pi)]
        asymmetric[k] = float(opposite[0]-opposite[1])
    assert asymmetric["lower_lower_AB"] > 0.79 and asymmetric["antisymmetric"] < -0.79
    assert abs(asymmetric["lower_upper_AB"]) < 1e-12
    return {"board": board, "encounter": row["ordinal"], "P_at_zero_and_quadrature": output,
            "imbalanced_opposite_phase_contrast": asymmetric, "max_ideal_overlap_error": float(error)}


def main():
    frames = json.loads((DATA/"material-ports.json").read_bytes())
    catalogue = json.loads((DATA/"encounter-swap-sources.json").read_bytes())
    checks = json.loads((DATA/"like-stock-exchange.json").read_bytes())
    assert KAPPA == catalogue["contrastCoefficient"]
    for board, spec in catalogue["boards"].items():
        archive = (DATA/spec["file"]).read_bytes()
        assert sha256(archive).hexdigest() == spec["sha256"]
        roster = json.loads(gzip.decompress(archive))
        for meter in checks["boards"][board]["matched_lower_bookings"]:
            index = roster["columns"].index("ordinal")
            (values,) = [r for r in roster["rows"] if r[index] == meter["encounter"]]
            row = dict(zip(roster["columns"], values, strict=True))
            print(json.dumps(read_board(board, row, meter, frames)))


if __name__ == "__main__":
    main()
