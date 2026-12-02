"""Reacquire the timed chamber journals with a native Rust receiver and an independent scheduler."""
import argparse
import ctypes
import gzip
import hashlib
import json
import math
import os
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "docs/LSS/data"
MANIFEST = DATA / "thermal-chamber.json"
AUDIT = DATA / "thermal-chamber-native-audit.json"
PROPOSALS = 4
SWEEPS = 1344
READINGS = {0, 192, 208, 256, 272, 320, 328, 352, 384, 448, 576, 832, 1344}
RECEIVER = None


def signature(obj):
    return hashlib.sha256(json.dumps(obj, ensure_ascii=False, separators=(",", ":"),
                                     allow_nan=False).encode()).hexdigest()


def checked(ok, reason):
    if not ok:
        raise ValueError(reason)


def packed_number(x):
    if not math.isfinite(x):
        raise ValueError("Nonfinite native readout")
    if abs(x) < 5e-9:
        return 0
    rounded = math.floor(x * 1e8 + .5) / 1e8
    return int(rounded) if rounded.is_integer() else rounded


def key(word):
    result = 0
    for q in word:
        result = 3 * result + q + 1
    return result


def initialize(library):
    global RECEIVER
    RECEIVER = ctypes.CDLL(str(library))
    for name, args, result in [
        ("reset", [ctypes.c_uint32], ctypes.c_int32),
        ("add", [ctypes.c_uint32, ctypes.c_uint32], ctypes.c_int32),
        ("start", [ctypes.c_uint32, ctypes.c_uint32, ctypes.c_uint32], ctypes.c_int32),
        ("temperature", [ctypes.c_double], ctypes.c_int32),
        ("gate", [ctypes.c_uint32, ctypes.c_uint32], ctypes.c_int32),
        ("step", [], ctypes.c_int32),
        ("cell", [ctypes.c_uint32], ctypes.c_int32),
        ("meter", [ctypes.c_uint32], ctypes.c_double),
        ("crossings", [ctypes.c_uint32], ctypes.c_int32),
    ]:
        f = getattr(RECEIVER, "chamber_" + name)
        f.argtypes, f.restype = args, result


def prepare_graph(graph):
    offsets = [n["offset"] for n in graph["nodes"]]
    idx = {x: i for i, x in enumerate(offsets)}
    checked(RECEIVER.chamber_reset(len(idx)) == 0, "Invalid native graph")
    for i, (a, b) in enumerate(graph["edges"]):
        checked(RECEIVER.chamber_add(idx[a], idx[b]) == i, "Rust changed the native gate ordering")
    side = idx.get(graph["side"])
    side_edge = None if side is None else next(i for i, e in enumerate(graph["edges"]) if graph["side"] in e)
    return len(idx), side, side_edge, [idx[x] for x in graph["cycle"]]


def native_trial(graph, row, frames=False):
    n, side, edge, cycle = prepare_graph(graph)
    mode = row["mode"]
    charged = mode == "plasma"
    checked(RECEIVER.chamber_start({"gas": 0, "plasma": 1, "tracer": 2}[mode], row["seed"], 2) == 0,
            "Unable to prepare native carriers")
    meter = RECEIVER.chamber_meter
    cell = RECEIVER.chamber_cell
    crosses = RECEIVER.chamber_crossings
    arm = row["arm"]
    pulse = arm in {"hot-cold", "cold-hot", "dye-pulse", "unsigned-pulse"} if side is None else arm.endswith("pulse")
    rate = 1
    gate = None
    closure = None
    commands, journal, signs, occupied, retained = [], [], [], [], []
    last_order = None
    order_changes = 0
    previous_crossings = 0
    initial_energy = None
    worst = 0

    def command(t, action, value):
        nonlocal gate, rate
        before, count = meter(0), None if edge is None else crosses(edge)
        okay = (RECEIVER.chamber_gate(edge, int(value)) if action == "gate" else
                RECEIVER.chamber_temperature(value))
        checked(okay == 0 and before == meter(0), "Instantaneous preparation changed the surveyed energy")
        commands.append(dict(sweep=t, type=action, value=value, fieldBefore=packed_number(before),
                             fieldAfter=packed_number(meter(0)), edgeCrossings=count))
        if action == "gate":
            gate = value
        else:
            rate = value

    if side is not None:
        checked(cell(side) == 0, "Unregistered occupied side station at time zero")
        command(0, "gate", arm == "open")
    for sweep in range(SWEEPS + 1):
        if sweep:
            prior = sweep - 1
            if side is None and pulse and prior in (192, 256, 320):
                hot_first = arm != "cold-hot"
                value = {192: .35 if hot_first else 2.5, 256: 2.5 if hot_first else .35, 320: 1}[prior]
                command(prior, "temperature", value)
            if side is not None and pulse:
                if prior == 192:
                    command(prior, "gate", True)
                if 320 <= prior <= 448 and gate and cell(side) == 0:
                    closure = prior
                    command(prior, "gate", False)
            checked(RECEIVER.chamber_step() == sweep, "Native sweep clock desynchronized")
        word = [cell(i) for i in range(n)]
        energy, inward, outward = (meter(i) for i in (0, 1, 2))
        accepted, attempts, closed, idle, blocked, rejected = (int(meter(i)) for i in (3, 4, 5, 6, 7, 8))
        checked(attempts == PROPOSALS * sweep == accepted + closed + idle + blocked + rejected, "Missing native proposal")
        if initial_energy is None:
            initial_energy = energy
        worst = max(worst, abs(energy + inward - outward - initial_energy))
        checked(sum(q != 0 for q in word) == 4 and meter(9) == 0, "Native population or physical charge changed")
        c = 0 if edge is None else crosses(edge)
        if gate is False:
            checked(c == previous_crossings, "Sealed native edge carried a hop")
        previous_crossings = c
        order = None
        if mode != "gas" and cycle:
            circ = [word[i] for i in cycle if word[i] != 0]
            if len(circ) == 4:
                alt = all(circ[i] != circ[(i + 1) % 4] for i in range(4))
                order = "alternating" if alt else "grouped"
                if last_order is not None and order != last_order:
                    order_changes += 1
                last_order = order
        state_key = key(word)
        journal.append([state_key, packed_number(energy), packed_number(inward), packed_number(outward),
                        accepted, closed, idle, blocked, rejected, order_changes, c])
        signs.append([state_key, accepted, closed, idle, blocked, rejected])
        occupied.append([key(map(abs, word)), accepted])
        if frames:
            retained.append(dict(sweep=sweep, word=word, energy=energy, bathNet=inward - outward,
                                 thermostat=rate, gate=gate, crossings=c, order=order,
                                 accepted=accepted, attempts=attempts))
    checked(worst < 1e-8 and closure == row["actualClosure"] and order_changes == row["changes"],
            "Thermal closure or cyclic-order meter differs")
    checked(signature([commands, journal]) == row["digest"], "Complete native/browser history differs for " + row["id"])
    checked(signature(signs) == row["wordDigest"] and signature(occupied) == row["occupationDigest"],
            "Native signed or occupancy journal differs")
    return {"id": row["id"], "sweeps": SWEEPS, "digest": row["digest"], "maxBathResidual": worst,
            "nativeCommands": commands, **({"frames": retained} if frames else {})}


def group_run(chunk):
    graph, rows = chunk
    n = 0
    max_residual = 0
    for row in rows:
        result = native_trial(graph, row)
        n += 1
        max_residual = max(max_residual, result["maxBathResidual"])
    return n, max_residual


def source_json(path, sha=None, compressed=False):
    blob = path.read_bytes()
    if sha:
        checked(hashlib.sha256(blob).hexdigest() == sha, "Checksum differs for " + str(path))
    return json.loads(gzip.decompress(blob) if compressed else blob)


def durable(data, path):
    tmp = path.with_suffix(".tmp." + str(os.getpid()))
    with tmp.open("w", encoding="utf8") as stream:
        json.dump(data, stream, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
        stream.write("\n")
        stream.flush()
        os.fsync(stream.fileno())
    os.replace(tmp, path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--watch", action="store_true", help="Independently verify each new complete capture block")
    parser.add_argument("--verify", action="store_true", help="Compare a clean reacquisition with the shipped native audit")
    parser.add_argument("--trial", help="Repeat one registered preparation with the native CPU instrument")
    parser.add_argument("--frames", action="store_true", help="Write all native sweep readings for --trial")
    parser.add_argument("--workers", type=int, default=2)
    opts = parser.parse_args()
    if opts.frames and not opts.trial:
        parser.error("--frames requires a trial")
    if not 1 <= opts.workers <= 8:
        parser.error("--workers must be between 1 and 8")
    with tempfile.TemporaryDirectory(prefix="ldc-native-chamber-") as tmp:
        ext = {"darwin": "dylib", "win32": "dll"}.get(sys.platform, "so")
        library = Path(tmp) / ("thermal_chamber." + ext)
        subprocess.run(["rustc", "--edition=2021", "--crate-type", "cdylib", "-A", "dead_code", "-C",
                        "opt-level=2", str(ROOT/"src/thermal_chamber.rs"), "-o", str(library)], check=True)
        initialize(library)
        results = []
        with ProcessPoolExecutor(max_workers=opts.workers, initializer=initialize, initargs=(library,)) as pool:
            while True:
                release = source_json(MANIFEST)
                native_graphs = {g: source_json(DATA/v["file"], v["sha256"]) for g, v in release["graphs"].items()}
                for r in release["receipts"][len(results):]:
                    payload = source_json(DATA/r["file"], r["sha256"], True)
                    if opts.trial:
                        found = next((x for x in payload["trials"] if x["id"] == opts.trial), None)
                        if found:
                            print(json.dumps(native_trial(native_graphs[found["graph"]], found, opts.frames),
                                             separators=(",", ":"), allow_nan=False))
                            return
                        results.append({})
                        continue
                    pieces = []
                    for g, graph in native_graphs.items():
                        rows = [x for x in payload["trials"] if x["graph"] == g]
                        for i in range(0, len(rows), 28):
                            pieces.append((graph, rows[i:i+28]))
                    audited = list(pool.map(group_run, pieces))
                    trials = sum(n for n, _ in audited)
                    checked(trials == r["totals"]["trials"], "Native audit omitted a preparation")
                    results.append({"block": r["block"], "sha256": r["sha256"], "trials": trials,
                                    "matchedSweepSnapshots": trials*(SWEEPS+1),
                                    "maxBathResidual": max(bound for _, bound in audited)})
                    print("Native CPU verified UTC block", r["block"], "through", trials*(SWEEPS+1), "snapshots", flush=True)
                if opts.trial:
                    raise ValueError("Unregistered or pending trial")
                artifact = {"schema": "ldc.native-chamber-audit/v1", "blocks": results, "throughBlock": len(results),
                            "trials": sum(r["trials"] for r in results),
                            "matchedSweepSnapshots": sum(r["matchedSweepSnapshots"] for r in results)}
                if opts.verify:
                    expected = source_json(AUDIT)
                    checked(expected == artifact, "Native CPU audit differs from the published capture head")
                else:
                    durable(artifact, AUDIT)
                if not opts.watch or release["status"] == "complete":
                    break
                time.sleep(15)


if __name__ == "__main__":
    main()
