"""Reference output of the law's own ports.py for the Collider port demonstration.

Run in a scratch folder that holds byte-identical copies of these files of the
law folder, in the same relative layout: ports.py, screen.py, engine.py,
opening.py, three_phase.py, reference.py, payments.py,
experiments/spectrometer/symmetry/read.py and its receipt.json, and a copy of
evidence/verification.json:

    ~/.pyenv/versions/3.13.7/bin/python -B make_fixture.py OUT.json verification.json DATA.json

OUT.json is the test fixture. DATA.json is the small file the page loads: the
stored records of the law, for display beside what the page computes.

Every value comes from ports.py (run, _rank_bound, _check_brackets,
_check_turns, response, the module constants), from the symmetry reader
read.py (sectors, bracket_ranks, controls), or from NumPy expressions copied
from those functions where the function itself returns no value. The engine
is imported by read.py and never run.
"""

from hashlib import sha256
from itertools import permutations
import json
from math import pi, sin
from pathlib import Path
import sys

import numpy as np
import scipy
from scipy.linalg import expm

import ports
import screen

HERE = Path(__file__).resolve().parent
SYMMETRY = HERE / "experiments" / "spectrometer" / "symmetry"
sys.path.insert(0, str(SYMMETRY))
import read as symmetry  # noqa: E402
OUT = Path(sys.argv[1])
STORED = Path(sys.argv[2])
DATA = Path(sys.argv[3])


def digest(path):
    return sha256(Path(path).read_bytes()).hexdigest()


def brackets():
    """The two integer coefficients of every ordered bracket, as _check_brackets forms them."""
    A, B = ports.A, ports.B
    p, q = A.reshape(12, -1), B.reshape(12, -1)
    c0s, c1s, us, vs = [], [], [], []
    for x, y in zip(A, B):
        u, v = x[:12, :12].T, y[:12, :12].T
        z = y @ B - B @ y
        c0 = x @ A - A @ x + z
        c1 = x @ B - B @ x + y @ A - A @ y + z
        assert np.array_equal(c0.reshape(12, -1), u @ p + v @ q)
        assert np.array_equal(c1.reshape(12, -1), u @ q + v @ p + v @ q)
        c0s.append(c0.reshape(12, -1).tolist())
        c1s.append(c1.reshape(12, -1).tolist())
        us.append(u.tolist())
        vs.append(v.tolist())
    return dict(c0=c0s, c1=c1s, u=us, v=vs)


def turns():
    """The pulses, the sixty turns and the oriented face positions of _check_turns."""
    pulses = []
    for i, ring in enumerate(ports.RINGS):
        g = list(ports.PORTS)
        for j, k in zip(ring, ring[1:] + ring[:1]):
            g[j], g[ports.OPPOSITE[j]] = k, ports.OPPOSITE[k]
        pulses.append(tuple(g))
    found = {ports.PORTS}
    sizes = [1]
    for _ in range(3):
        found |= {tuple(g[i] for i in t) for g in pulses for t in found}
        sizes.append(len(found))
    faces = {
        (i, j, k)
        for i, r in enumerate(ports.RINGS)
        for j, k in zip(r, r[1:] + r[:1])
    }
    images = {tuple(g[i] for i in ports.GATEWAYS) for g in found}
    assert images == faces and len(found) == 60
    return dict(
        pulses=[list(g) for g in pulses],
        growth=sizes,
        turns=sorted(list(g) for g in found),
        faces=sorted(list(f) for f in faces),
    )


def ranks():
    """_rank_bound of the law on the full set, the gateways, the control and further subsets."""
    A, B = ports.A, ports.B
    rows = {}
    rows["full"] = ports._rank_bound(A, B)
    gate = list(ports.GATEWAYS)
    rows["gateways"] = ports._rank_bound(A[gate], B[gate])
    rival = list(ports.PORTS)
    rival[11] = 10
    rows["control"] = ports._rank_bound(A[rival], B[rival])
    rows["prefix"] = [ports._rank_bound(A[:n], B[:n]) for n in range(1, 13)]
    rows["without"] = [
        ports._rank_bound(A[[k for k in range(12) if k != j]], B[[k for k in range(12) if k != j]])
        for j in range(12)
    ]
    replaced = []
    for j, k in permutations(range(12), 2):
        take = list(ports.PORTS)
        take[j] = k
        replaced.append([j, k, ports._rank_bound(A[take], B[take])])
    rows["replaced"] = replaced
    rows["pairs"] = [
        [i, j, ports._rank_bound(A[[i, j]], B[[i, j]])]
        for i in range(12)
        for j in range(i + 1, 12)
    ]
    return rows


def numeric():
    """Floating point: the installed response and the exponential of each pulse command."""
    phi = (1 + np.sqrt(5)) / 2
    exposure = (2 * pi / 5) / sin(2 * pi / 5)
    rng = [0.3, -1.2, 0.7, 2.0, -0.4, 1.1, 0.0, -2.5, 0.9, 1.6, -0.8, 0.25]
    pulse_rows = []
    for i, ring in enumerate(ports.RINGS):
        g = list(ports.PORTS)
        for j, k in zip(ring, ring[1:] + ring[:1]):
            g[j], g[ports.OPPOSITE[j]] = k, ports.OPPOSITE[k]
        shift = np.eye(13)[:, [*g, 12]]
        command = np.zeros(12)
        command[ports.OPPOSITE[i]], command[i] = 1.0, -1.0
        turned = expm(exposure * ports.response(command))
        pulse_rows.append(
            dict(
                port=i,
                toShift=float(np.abs(turned - shift).max()),
                toInverse=float(np.abs(turned - shift.T).max()),
            )
        )
    return dict(
        phi=float(phi),
        exposure=exposure,
        strengths=rng,
        response=ports.response(rng).tolist(),
        unit=[ports.response(np.eye(12)[i]).tolist() for i in (0, 7)],
        pulses=pulse_rows,
    )


def drawing():
    """Corner directions of screen.py, used by the law for analysis only."""
    points = screen._icosahedron_points()
    lean = ports.LEAN
    by_port = points[list(lean)]
    return dict(
        gramByPort=(by_port @ by_port.T).tolist(),
        faceDeterminants=[
            float(np.linalg.det(points[list(face)])) for face in screen.FACES
        ],
    )


def algebra():
    """The split of the twelve command directions and the span reached by brackets (read.py)."""
    receipt = json.loads((SYMMETRY / "receipt.json").read_text())
    sectors = symmetry.sectors()
    calibration = json.loads(json.dumps(symmetry.controls()))
    assert sectors == receipt["decomposition"], "sectors() differs from the stored receipt"
    assert calibration == receipt["calibration"], "controls() differs from the stored receipt"
    assert receipt["installed"] == ports.run()
    assert receipt["source"]["ports.py"] == digest(HERE / "ports.py")
    # The three integer projectors, formed as sectors() forms them.
    eye = np.eye(12, dtype=np.int64)
    graph = np.zeros_like(eye)
    for i, ring in enumerate(ports.RINGS):
        graph[i, list(ring)] = 1
    odd = eye - eye[list(ports.OPPOSITE)]
    q1 = 5 * np.ones_like(eye), np.zeros_like(eye)
    q3 = 3 * odd @ (5 * eye - graph), 6 * odd @ graph
    q8 = 60 * eye - q1[0] - q3[0], -q3[1]
    angular = ports.A[:, :12, :12], ports.B[:, :12, :12]
    square = symmetry.multiply(angular, angular)
    trace = [np.trace(t, axis1=-2, axis2=-1).tolist() for t in symmetry.multiply(q3, square)]
    pairs = []
    for i in range(12):
        for j in range(i + 1, 12):
            commute = not ports.A[i, :12, j].any() and not ports.B[i, :12, j].any()
            pairs.append([i, j, symmetry.bracket_ranks([i, j]), bool(commute)])
    return dict(
        sectors=sectors,
        calibration=calibration,
        receipt=dict(
            sha256=digest(SYMMETRY / "receipt.json"),
            reader=digest(SYMMETRY / "read.py"),
            decomposition=receipt["decomposition"],
            calibration=receipt["calibration"],
        ),
        graph=graph.tolist(),
        projectors={
            "1": [t.tolist() for t in q1],
            "3": [t.tolist() for t in q3],
            "8": [t.tolist() for t in q8],
        },
        traces={k: [int(t.trace()) for t in q] for k, q in (("1", q1), ("3", q3), ("8", q8))},
        angularRank=int(ports._rank_bound(*angular)),
        tripletTraces=trace,
        gatewayBracketRanks=symmetry.bracket_ranks(ports.GATEWAYS),
        pairs=pairs,
        commutator01=dict(
            column=ports.A[0, :12, 1].tolist(),
            columnPhi=ports.B[0, :12, 1].tolist(),
        ),
    )


def main():
    result = ports.run()
    ports._check_brackets()
    assert ports._check_turns() == 60
    stored = json.loads(STORED.read_text())["structural"]["installed"]
    assert stored == result, "The scratch run differs from the stored record"
    data = dict(
        made="ports.py, screen.py and the symmetry reader read.py of the repair law (the rule alone), run as byte-identical scratch copies",
        sources={
            "ports.py": digest(HERE / "ports.py"),
            "screen.py": digest(HERE / "screen.py"),
            "verification.json": digest(STORED),
            "experiments/spectrometer/symmetry/read.py": digest(SYMMETRY / "read.py"),
            "experiments/spectrometer/symmetry/receipt.json": digest(SYMMETRY / "receipt.json"),
            "engine.py": digest(HERE / "engine.py"),
            "opening.py": digest(HERE / "opening.py"),
            "three_phase.py": digest(HERE / "three_phase.py"),
            "reference.py": digest(HERE / "reference.py"),
            "payments.py": digest(HERE / "payments.py"),
        },
        python=sys.version.split()[0],
        numpy=np.__version__,
        scipy=scipy.__version__,
        run=result,
        stored=stored,
        constants=dict(
            faces=[list(f) for f in screen.FACES],
            lean=list(ports.LEAN),
            opposite=list(ports.OPPOSITE),
            gateways=list(ports.GATEWAYS),
            rings=[list(r) for r in ports.RINGS],
        ),
        A=ports.A.tolist(),
        B=ports.B.tolist(),
        skew=[
            bool(np.array_equal(t, -t.swapaxes(1, 2))) for t in (ports.A, ports.B)
        ],
        ranks=ranks(),
        brackets=brackets(),
        turns=turns(),
        numeric=numeric(),
        drawing=drawing(),
        algebra=algebra(),
    )
    OUT.write_text(json.dumps(data, separators=(",", ":")) + "\n")
    print(OUT, OUT.stat().st_size, "bytes")
    receipt = data["algebra"]["receipt"]
    page = dict(
        about="Stored records of the repair law (the rule alone) for the installed response of its twelve-port cell. "
        "The page shows them beside the checks it computes.",
        installed=dict(
            record="verification.json",
            key="structural.installed",
            sha256=data["sources"]["verification.json"],
            value=stored,
        ),
        symmetry=dict(
            record="receipt.json of the symmetry reader",
            sha256=receipt["sha256"],
            decomposition=receipt["decomposition"],
            gatewayBracketRanks=receipt["calibration"]["gatewayBracketRanks"],
            fullPairs=receipt["calibration"]["fullPairs"],
            commutingOppositePairs=receipt["calibration"]["commutingOppositePairs"],
        ),
        sources={
            "ports.py": data["sources"]["ports.py"],
            "screen.py": data["sources"]["screen.py"],
            "read.py": data["sources"]["experiments/spectrometer/symmetry/read.py"],
        },
    )
    DATA.write_text(json.dumps(page, indent=1) + "\n")
    print(DATA, DATA.stat().st_size, "bytes")
    print(json.dumps(result))


if __name__ == "__main__":
    main()
