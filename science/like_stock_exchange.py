"""Test two like sharp stocks on booked material seams and join the actual forming ends."""

import argparse
from collections import Counter
import gzip
from hashlib import sha256
from itertools import permutations
import json
from pathlib import Path

from exchange_rings import chart


DATA = Path(__file__).resolve().parents[1] / "docs/LSS/data"


def arm(center, leaves, left, right):
    """Track the two origin labels for calibration, including each stock/vacancy hop."""
    positions = [left, right]
    for leaf in leaves:
        assert (center in positions) != (leaf in positions)
        occupied = center if center in positions else leaf
        positions[positions.index(occupied)] = leaf if occupied == center else center
    return tuple(positions)


def compare(center, left, right, spare):
    crossed = (left, spare, right, left, spare, right)
    returned = (left, spare, spare, left, right, right)
    assert Counter(crossed) == Counter(returned)
    out = arm(center, crossed, left, right)
    ref = arm(center, returned, left, right)
    assert out == ref[::-1] and ref == (left, right)
    # An ordinary tensor-word permutation has unit matrix element on the
    # equal-stock output. In the antisymmetric reference the matrix element
    # is the determinant of the two occupied one-particle overlaps.
    overlap = int(set(out) == set(ref))
    determinant = int(out == ref) - int(out == ref[::-1])
    distinguishable = int(out == ref)
    return tuple((1 + value) / 2 for value in (overlap, determinant, distinguishable))


def pointer_controls():
    """Read the separately acquired one-seam calibration and two-birth comparator banks."""
    campaign = json.loads((DATA / "encounter-swap.json").read_bytes())
    assert campaign["sourceSHA256"] == sha256((DATA / "encounter-swap-sources.json").read_bytes()).hexdigest()
    totals = {}
    for mode in ("equal_ref", "singlet_ref", "coherent", "durable"):
        counts = [bank for group in campaign["groups"] if group["mode"] == mode for bank in group["counts"]]
        totals[mode] = [sum(sum(bank[bit]) for bank in counts) for bit in (0, 1)]
    assert totals["equal_ref"][0] > 0 and totals["equal_ref"][1] == 0
    assert totals["singlet_ref"][1] > 0 and totals["singlet_ref"][0] == 0
    return totals


def stage(row, tagged_side, preliminary, center, left, right, spare):
    """Follow both origin labels to the launch leaves with fresh vacant transfer ports."""
    stocks = {}
    pulses = []
    for side in ("A", "B"):
        face = row["face" + side]
        path = [(face, port) for port in row["route" + side]]
        if preliminary and side == tagged_side:
            remote, facing = map(tuple, preliminary)
            assert facing == path[0]
            stocks[facing] = "heralded upper"
            path.insert(0, remote)
        stocks[path[0]] = side
        for a, b in zip(path, path[1:]):
            stocks[a], stocks[b] = stocks.get(b), stocks[a]
            assert stocks[b] == side
            pulses.append([list(a), list(b)])
    assert stocks[center] == "A" and stocks[right] == "B" and stocks.get(left) is None
    stocks[left], stocks[center] = stocks[center], None
    pulses.append([list(center), list(left)])
    assert [stocks.get(port) for port in (center, left, right, spare)] == [None, "A", "B", None]
    return pulses


def intact_pairs(row, neighbors):
    """Compare the two facing halves, then the two complete original singlets on one arm."""
    face_a, face_b = row["faceA"], row["faceB"]
    chain = [(row["remoteA"], row["gateA"][1][1])]
    chain += [(face_a, port) for port in row["routeA"]]
    chain += [(face_b, port) for port in reversed(row["routeB"])]
    chain.append((row["remoteB"], row["gateB"][1][1]))
    assert len(set(chain)) == len(chain) == 8
    spare_port = min(neighbors[chain[3][1]].difference(row["routeA"]))
    spare = (face_a, spare_port)
    center, left, right = chain[3], chain[2], chain[4]

    def block(word, i, j, crossed):
        # Common loading and exact unloading can temporarily displace another
        # original stock. All intermediate positions are restored.
        steps = [(chain[k], chain[k + 1]) for k in range(i, 2)]
        steps += [(chain[k], chain[k - 1]) for k in range(j, 4, -1)]
        leaves = (left, spare, right, left, spare, right) if crossed else (left, spare, spare, left, right, right)
        for a, b in steps:
            word[a], word[b] = word[b], word[a]
        assert word[center] is None and word[spare] is None
        for leaf in leaves:
            assert (word[center] is None) != (word[leaf] is None)
            word[center], word[leaf] = word[leaf], word[center]
        for a, b in reversed(steps):
            word[a], word[b] = word[b], word[a]

    sites = [chain[k] for k in (0, 1, 6, 7)]
    # Twice the normalized amplitude, ordered as (remote A, facing A, facing B, remote B).
    # Reversing a complete source's convention multiplies the four-stock vector by a common sign.
    initial = {(a, 1-a, b, 1-b): (-1)**(a+b) for a in (0, 1) for b in (0, 1)}
    results = {}
    for kind, pairs in (("facing_halves", [(1, 6)]), ("complete_singlets", [(1, 6), (0, 7)])):
        outputs = []
        for crossed in (False, True):
            amplitudes = {}
            for incoming, coefficient in initial.items():
                word = dict.fromkeys([*chain, spare])
                word.update(zip(sites, incoming, strict=True))
                for i, j in pairs:
                    block(word, i, j, crossed)
                assert all(word[site] is None for site in word.keys() - set(sites))
                outgoing = tuple(word[site] for site in sites)
                amplitudes[outgoing] = coefficient
            outputs.append(amplitudes)
        held, crossed = outputs
        assert held == initial and len(crossed) == 4
        overlap = sum(coef * crossed.get(word, 0) for word, coef in held.items()) / 4
        results[kind] = (1 + overlap) / 2
    assert results == {"facing_halves": 0.75, "complete_singlets": 1}
    return {"chain": [list(site) for site in chain], "spare": list(spare),
            "conditional_bright_probabilities": results}


def source_join(board, spec, tagged, neighbors, frames):
    raw = (DATA / spec["file"]).read_bytes()
    assert sha256(raw).hexdigest() == spec["sha256"]
    roster = json.loads(gzip.decompress(raw))
    assert len(roster["rows"]) == spec["sources"]
    matched = []
    for values in roster["rows"]:
        row = dict(zip(roster["columns"], values, strict=True))
        owners = [row[key] for key in ("remoteA", "faceA", "faceB", "remoteB")]
        assert len(set(owners)) == 4 and max(row["rankA"], row["rankB"]) < row["rankContact"]
        for i, side in enumerate(("A", "B")):
            route = row["route" + side]
            facing, remote = row["face" + side], row["remote" + side]
            assert len(route) == 3 and all(b in neighbors[a] for a, b in zip(route, route[1:]))
            assert route[0] == row["gate" + side][0][1] and route[-1] == row["gateContact"][i][1]
            meter = tagged.get(frozenset((facing, remote)))
            if meter is None:
                continue
            assert row["component" + side] == meter["component"]
            for j, end in enumerate(("faceA", "faceB")):
                slot, mouth, rank, quiet = row["gateContact"][j]
                assert chart(frames, board, row[end])[slot] == mouth
                assert rank == row["rankContact"] and quiet == 5
            center = (row["faceA"], row["routeA"][-1])
            right = (row["faceB"], row["routeB"][-1])
            left, spare = [(center[0], port) for port in sorted(neighbors[center[1]])[:2]]
            assert compare(center, left, right, spare) == (1, 0, 0.5)
            # Herald the partner of the named source upper. When the named
            # emitter is remote, first move its lower stock to the facing
            # owner's birth mouth by a full swap across the original gateway.
            prefix = []
            if meter["source"] == remote:
                facing_gate, remote_gate = row["gate" + side]
                for station, gate in ((remote, remote_gate), (facing, facing_gate)):
                    slot, mouth, rank, _ = gate
                    assert chart(frames, board, station)[slot] == mouth and rank == row["rank" + side]
                    prefix.append([station, mouth])
                assert prefix[-1][1] == route[0]
            staging_pulses = stage(row, side, prefix, center, left, right, spare)
            matched.append({
                "component": meter["component"], "original_source": meter["source"],
                "original_partner": meter["partner"], "original_receiver": meter["receiver"],
                "original_source_role_in_encounter": "facing" if meter["source"] == facing else "remote",
                "original_emitter_preliminary_swap_if_remote": prefix,
                "encounter": row["ordinal"], "four_owners_remote_facing_facing_remote": owners,
                "formation_and_contact_ranks": [row["rankA"], row["rankB"], row["rankContact"]],
                "facing_delivery_routes": [row["routeA"], row["routeB"]],
                "common_staging_pulses_on_blank_transfer_collars": staging_pulses,
                "junction_center_A_B_spare": [list(port) for port in (center, left, right, spare)],
                "unheralded_two_singlet_comparison": intact_pairs(row, neighbors),
            })
    return {"registered_encounters": len(roster["rows"]), "matched_lower_bookings": matched}


def run():
    geometry = (DATA / "compact-cells.json").read_bytes()
    release = json.loads((DATA / "birth-vacancy-recoil.json").read_bytes())
    assert sha256(geometry).hexdigest() == release["release_geometry_sha256"]
    neighbors = {port: set() for port in range(12)}
    for a, b in json.loads(geometry)["internal"]:
        neighbors[a].add(b)
        neighbors[b].add(a)
    assert all(len(ports) == 5 for ports in neighbors.values())
    n = 0
    for center, adjacent in neighbors.items():
        for left, right, spare in permutations(sorted(adjacent), 3):
            assert compare(center, left, right, spare) == (1, 0, 0.5)
            n += 1
    encounters = json.loads((DATA / "encounter-swap-sources.json").read_bytes())
    inventory = json.loads((DATA / "electron-inventory.json").read_bytes())
    frames = json.loads((DATA / "material-ports.json").read_bytes())
    # A pi dwell has eigenphase +1 on symmetric stocks and -1 on antisymmetric
    # stocks. The simultaneous contrast phase exp(-i*pi*kappa*delta_n^2)
    # equals +1 for integer sharp loads when the registered kappa is an even integer.
    kappa = encounters["contrastCoefficient"]
    assert kappa == release["kappa"] == 8
    boards = {}
    for board, spec in encounters["boards"].items():
        panels = inventory["boards"][board]["source_specific_branch_conditioned_meters"]
        lower = [p for p in panels if p["archive"]["active_Z_branch"] == "lower"]
        by_pair = {frozenset((p["source"], p["partner"])): p for p in lower}
        assert len(by_pair) == len(lower)
        boards[board] = source_join(board, spec, by_pair, neighbors, frames)
        boards[board]["screened_lower_bookings"] = len(lower)
    return {
        "preparation": "Fresh replicas of two independent strict singlets. Select two like lower stocks by aligned upper Z heralds at their respective partners.",
        "admission_probability_two_independent_writes": 0.25,
        "readout": "Balanced coherent route pointer, blank collars, alternate seams held, six isolated pi dwells per arm.",
        "result_type": "Exact conditional detector probabilities on the commissioned path comparison.",
        "equal_sharp_stocks_bright_probability": 1,
        "exterior_square_reference_bright_probability": 0,
        "distinguishable_stock_reference_bright_probability": 0.5,
        "one_seam_calibration_counts_bright_dark": pointer_controls(),
        "vacant_fixture_station": release["custody"]["outside_station"],
        "ordered_internal_junctions_verified": n,
        "boards": boards,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    result = run()
    output = DATA / "like-stock-exchange.json"
    if args.verify:
        assert result == json.loads(output.read_bytes())
        print("Verified the exchange comparison on both boards.")
    else:
        print(json.dumps(result, indent=2))
