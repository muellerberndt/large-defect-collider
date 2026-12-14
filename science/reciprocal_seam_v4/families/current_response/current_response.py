"""Port currents, outcome counts, full turns and exchange on the single that an archived booking delivers to B.

Run from the Collider root:
    PYTHONPATH="$RER" python3 -B science/reciprocal_seam_v4/families/current_response/current_response.py \
        --rer "$RER" --run "$SOURCE" --out science/reciprocal_seam_v4/families/current_response/current_response.json
"""

import argparse
from cmath import exp as cexp
from collections import Counter, defaultdict, deque
from hashlib import sha256
from itertools import product
import json
from math import cos, hypot, pi, sin, sqrt
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy.linalg import expm

HERE = Path(__file__).resolve().parent
V4DIR = HERE.parents[1]
ROOT = HERE.parents[3]
WEB = ROOT / "docs/LSS/data/reciprocal_seam_v4"
MANIFEST = "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07"
SEED = 2026120202
OWNERS = 296040529
SIZE = 65536
G = pi / 4
EPS = 1e-9
THETA = pi / 6
COUNTS = range(9)
PAULI = np.array([[[0, 1], [1, 0]], [[0, -1j], [1j, 0]], [[1, 0], [0, -1]]], complex)
LEVI = np.zeros((3, 3, 3))
for _a, _b, _c in ((0, 1, 2), (1, 2, 0), (2, 0, 1)):
    LEVI[_a, _b, _c], LEVI[_a, _c, _b] = 1, -1
SPIN1 = -1j * LEVI  # (S_k)_ij = -i eps_kij, Cartesian basis = colours 1, 2, 3
CODE_Q = np.array([1, 1, 1, 0, -3])  # thirds of e for labels 1..5
PINCH = CODE_Q[:, None] == CODE_Q[None, :]
# Every reading names the level it tests. All readings of this experiment are substrate readings.
LEVEL = "substrate"
LEVELS = dict(
    tested=["substrate"],
    not_tested=["effective_field", "consensus_geometry"],
    definitions=dict(
        substrate=(
            "(1) protected defects in the substrate: labels, repairs, links, cells and face values of the simulated "
            "screen, read directly or through supplied probes"
        ),
        effective_field="(2a) the effective 3+1D quantum field measurements that observers make from their records",
        consensus_geometry="(2b) the causal-set geometry and the 4D spacetime that emerge from observer consensus",
    ),
    open_link=(
        "An effective spin (effective_field) would also need a turned frame of the cell to be the frame that observers "
        "use for rotations in their effective 3+1D description, so that the observers' spatial rotation of the "
        "candidate acts as a closed word of the cell. That is a question about bearings in the consensus geometry "
        "(consensus_geometry). It stays an open link and is not tested here. The -1 of the closed word whose matrix is "
        "the centre element z is the centre sign of the declared weak block. A full turn of the port frame reads +1. "
        "Neither is a measured spatial spin, and neither decides fermion against boson."
    ),
    scope_definitions={
        "one observer": "a named home reading its own records on its own matched counts",
        "several observers": "a comparison by named observers, such as coincidences, a phase between two arms read "
        "at two homes, or a cut sum",
        "shared record": "events that the observers' records agree happened, such as a booked exchange whose two "
        "endpoint homes record one joint outcome. Here it means A and B only, not observer 0 and not the consensus "
        "geometry",
        "declared code": "fixed by the declared code of the law; no observer's record",
        "supplied": "a supplied ideal object or analysis; no observer's record and no state of the law",
    },
    status_definitions={
        "archived history": "recorded in the archive of the run; part of what happened",
        "prepared follow-up": "a prediction for a fresh copy; not part of what happened",
        "declared code": "fixed by the declared code of the law",
        "supplied": "a supplied ideal object or analysis",
    },
    observers=(
        "B, the receiving home of each archived booking, makes every reading at B on its own matched counts. A, the "
        "issuing home, records the booking's chart and mouths; with B's recorded charge change this is the shared "
        "record of the booking. In the exchange test X is supplied: it holds the label identical to A's on B's other "
        "side, and only B reads. The ancilla and its unchanged arm, the current meters, the analysers and the charge "
        "reference are supplied apparatus, not an observer's record. Shared record means A and B only. It is no "
        "statement of observer 0 and no consensus geometry. This experiment does not read observer 0's journal; "
        "MARKERS.md reports all 117 homes of the 39 triples in observer 0's journal prefix, and nothing is reported "
        "there for the 1,239 +e/3 deliveries. For a neutral booking the record of B that is checked here (vacant row, "
        "electric change 0) is the same as no delivery. The shared record establishes the booking, not the arrival of "
        "label 4. That arrival rests on A's branch and on the separate occupancy probe (probe.json: the strict collar "
        "at B-X on fresh copies)."
    ),
    manual="A detector reading belongs to the observer who made it.",
    particle_interpretation=(
        "A protected defect acquires a particle interpretation only through a demonstrated link to observer readings "
        "at 2a (RER docs/INTERPRETATION_AND_TERMS.md, What an experiment tests). This experiment demonstrates no such link."
    ),
)
ONE_OBSERVER, SEVERAL, SHARED = "one observer", "several observers", "shared record"
ARCHIVED, FOLLOW_UP, DECLARED = "archived history", "prepared follow-up", "declared code"
SUPPLIED = "supplied"
CONTROL = (
    "Supplied ideal object, not a state of the law. It passes through B's fit and classify readers. Its turn readings "
    "are <psi|U|psi>, the ancilla formula without the charge pinch."
)
ANCILLA = (
    "Read against a supplied ancilla and its unchanged arm. The ancilla, the current meters, the analysers and the "
    "charge reference are supplied apparatus, not an observer's record."
)
RIVALS = "No ancilla or reference arm. The fermionic rule and the distinguishing tag are supplied rival rules, predictions only, not records."


def scoped(scope, status, **extra):
    """Level, scope and status of one reading."""
    return dict(level=LEVEL, scope=scope, status=status, **extra)


def need(ok, what):
    if not ok:
        raise SystemExit(f"check failed: {what}")


def sha_file(path):
    h = sha256()
    with open(path, "rb") as f:
        while chunk := f.read(1 << 22):
            h.update(chunk)
    return h.hexdigest()


def key(m):
    z = np.asarray(m)
    return (np.round(np.concatenate([z.real.ravel(), z.imag.ravel()]), 7) + 0.0).tobytes()


def rnd(x, k=12):
    if isinstance(x, dict):
        return {str(a): rnd(b, k) for a, b in x.items()}
    if isinstance(x, (bool, np.bool_)):
        return bool(x)
    if isinstance(x, (int, np.integer)):
        return int(x)
    if isinstance(x, (list, tuple)):
        return [rnd(v, k) for v in x]
    if isinstance(x, np.ndarray):
        return rnd(x.tolist(), k)
    if isinstance(x, complex):
        return [round(x.real, k) + 0.0, round(x.imag, k) + 0.0]
    if isinstance(x, (float, np.floating)):
        return round(float(x), k) + 0.0
    return x


def dot_sigma(n):
    return np.einsum("i,ijk->jk", n, PAULI)


def dot_spin(n):
    return np.einsum("i,ijk->jk", n, SPIN1)


def adjoint(u):
    return np.array([[0.5 * np.trace(PAULI[i] @ u @ PAULI[j] @ u.conj().T).real for j in range(3)] for i in range(3)])


def rotation(n, a):
    k = np.array([[0, -n[2], n[1]], [n[2], 0, -n[0]], [-n[1], n[0], 0]])
    return cos(a) * np.eye(3) + sin(a) * k + (1 - cos(a)) * np.outer(n, n)


# ----------------------------------------------------------------------------- archive


class Archive:
    """Bounded reads from the mounted run. Every byte read is logged and hashed."""

    def __init__(self, run):
        self.run = Path(run)
        self.material = self.run / "material"
        self.manifest_sha256 = sha_file(self.run / "manifest.json")
        need(self.manifest_sha256 == MANIFEST, "manifest")
        meta = json.loads((self.run / "manifest.json").read_bytes())
        self.recorded = {Path(k).name: v["sha256"] for k, v in meta["files"].items()}
        self.keys = np.memmap(self.material / "keys.u64", "<u8", "r")
        need(len(self.keys) == OWNERS, "owner count")
        self.log = defaultdict(list)

    def row(self, offset):
        i = int(np.searchsorted(self.keys, np.uint64(offset)))
        need(i < OWNERS and int(self.keys[i]) == offset, f"offset {offset}")
        self.log["keys.u64"].append(self.keys[i : i + 1].tobytes())
        return i

    def read(self, name, width, i):
        with open(self.material / name, "rb") as f:
            f.seek(width * i)
            b = f.read(width)
        need(len(b) == width, name)
        self.log[name].append(b)
        return np.frombuffer(b, "u1")

    def receipt(self):
        return {
            n: dict(
                manifest_sha256=self.recorded.get(n),
                reads=len(v),
                bytes=sum(map(len, v)),
                sha256_of_bytes_read_in_order=sha256(b"".join(v)).hexdigest(),
            )
            for n, v in sorted(self.log.items())
        }


class Frames:
    """Pointed frames and charts of the registered incidence rule."""

    def __init__(self, proper, choose):
        self.proper = proper
        self.choose = choose
        self.cache = {}
        idx = {m: k for k, m in enumerate(proper)}
        self.mul = [[idx[tuple(a[p] for p in b)] for b in proper] for a in proper]
        self.inv = [idx[tuple(a.index(p) for p in range(12))] for a in proper]

    def frame(self, mouths, pointer):
        k = (tuple(sorted(int(m) for m in mouths)), int(pointer))
        if k not in self.cache:
            self.cache[k] = self.proper.index(self.choose(self.proper, k[0], k[1]))
        return self.cache[k]

    def chart(self, ka, fa, kb, fb):
        return 2 * self.mul[self.inv[fb]][fa] if ka < kb else 2 * self.mul[self.inv[fa]][fb] + 1

    def transports(self, chart, ma, mb):
        m = self.proper[chart // 2]
        if chart % 2:
            m = tuple(m.index(p) for p in range(12))
        return m[ma] == mb


def triple_cases(arch, frames, probe, history):
    out = []
    for ex, pc in zip(history["examples"], probe["cases"], strict=True):
        a, h, b = ex["owners"]
        need(pc["owners"] == [a, h, b], "triple owners")
        branch = pc["branch"]
        q = ex["booked"][1]
        need(branch == ("negative" if q == -3 else "neutral") and ex["booked"][0] == -q, "branch")
        ga, sa, pa, gb, tb, pb = ex["gate"]
        need((ga, gb) == (a, b), "gate")
        ra, rb = arch.row(a), arch.row(b)
        rowa, rowb = arch.read("rows.u8", 48, ra), arch.read("rows.u8", 48, rb)
        mouth_a, mouth_b = arch.read("ports.u8", 3, ra), arch.read("ports.u8", 3, rb)
        ea = arch.read("electric.i8", 8, ra).view("i1")
        eb = arch.read("electric.i8", 8, rb).view("i1")
        need(rowa[22] == 1 and rowa[23] == sa and rowa[25] == pa and rowa[26] == pb, "issuer row")
        need(mouth_a[sa] == pa and mouth_b[tb] == pb, "mouths")
        need(rowb[0] == rowb[1] == 0, "vacant B")
        need(int(eb[3]) - int(eb[tb]) == q and int(ea[3]) - int(ea[sa]) == -q, "booked charge")
        fa, fb = frames.frame(mouth_a, pa), frames.frame(mouth_b, pb)
        chart = frames.chart(a, fa, b, fb)
        need(frames.transports(int(rowa[24]), pa, pb), "archived chart transports the mouth")
        out.append(
            dict(
                **scoped(SHARED, ARCHIVED, observers=["A", "B"]),
                branch=branch,
                A=a,
                H=h,
                B=b,
                label=5 if q == -3 else 4,
                rows=[ra, rb],
                B_mouths=mouth_b.tolist(),
                B_slot=tb,
                arrival_port=pb,
                A_frame=fa,
                B_frame=fb,
                chart_recomputed=chart,
                chart_archived=int(rowa[24]),
                chart_ok=chart == int(rowa[24]),
                B_charge_change=int(eb[3]) - int(eb[tb]),
                probe=pc["auxiliary"] is not None,
            )
        )
    return out


def positive_cases(run, frames, book):
    sys.path.insert(0, str(V4DIR))
    from markers import Window, shot_charge

    windows, rows, firsts = [], [], []
    for saved, start in zip(book["windows"], [0, OWNERS - SIZE], strict=True):
        w = Window(Path(run), start)
        got = {f: sha256(m.tobytes()).hexdigest() for f, m in w.buffers.items()}
        need(got == saved["input_sha256"], "window bytes")
        need(json.loads(json.dumps(w.bookings())) == saved["bookings"], "window bookings")
        r = w.r
        pairs = []
        for x in np.flatnonzero((r[:, 2] == 1) & (r[:, 22] == 1) & (w.core == 1)):
            i = int(x)
            s = int(r[i, 23])
            j = int(w.g[i, s])
            if not (0 <= j < SIZE and w.core[j] and r[j, 0] == r[j, 1] == 0):
                continue
            j, t = w.edge(i, s)
            q = shot_charge(int(w.keys[i]))
            pairs.append([start + i, s, start + j, t, q])
            if q != 1:
                continue
            ka, kb = int(w.keys[i]), int(w.keys[j])
            pa, pb = int(w.p[i, s]), int(w.p[j, t])
            need(r[i, 25] == pa and r[i, 26] == pb, "mouths")
            need(int(w.e[j, 3]) - int(w.e[j, t]) == 1, "+e/3 at B")
            fa, fb = frames.frame(w.p[i], pa), frames.frame(w.p[j], pb)
            chart = frames.chart(ka, fa, kb, fb)
            rows.append([ka, kb, start + j, t, pb, fa, fb, chart, int(r[i, 24])])
        need(
            sha256(np.array(pairs, "<i4").tobytes()).hexdigest() == saved["bookings"]["rows_slots_charge_sha256"],
            "booking list",
        )
        first = saved["bookings"]["first"]["1"]
        firsts.append(next(x for x in rows if x[0] == first["offsets"][0] and x[1] == first["offsets"][1]))
        windows.append(dict(first_row=start, rows=SIZE, input_sha256=got, positive=sum(1 for x in rows if start <= x[2] < start + SIZE)))
    return windows, rows, firsts


# ----------------------------------------------------------------------------- algebra


def frames_of_cell(oriented_cell_frames):
    slow, fast = (np.asarray(m.evalf(), dtype=float).T for m in oriented_cell_frames())
    return slow / np.linalg.norm(slow, axis=1)[:, None], fast / np.linalg.norm(fast, axis=1)[:, None]


def close_group(gens, identity):
    elems, words, parent = [identity], [()], [None]
    index = {key(identity): 0}
    queue = deque([0])
    while queue:
        g = queue.popleft()
        for p, v in enumerate(gens):
            h = v @ elems[g]
            k = key(h)
            if k not in index:
                index[k] = len(elems)
                elems.append(h)
                words.append(words[g] + (p,))
                parent.append((g, p))
                queue.append(index[k])
    return elems, words, parent, index


def word_matrix(gens, word, dim):
    u = np.eye(dim, dtype=complex)
    for p in word:
        u = gens[p] @ u
    return u


def port_permutation(g, hs):
    out = []
    for h in hs:
        c = g @ h @ g.conj().T
        hits = [r for r, x in enumerate(hs) if np.max(abs(c - x)) < 1e-8]
        if len(hits) != 1:
            return None
        out.append(hits[0])
    return tuple(out)


def group_data(elems):
    n = len(elems)
    index = {key(g): k for k, g in enumerate(elems)}
    mult = np.array([[index[key(a @ b)] for b in elems] for a in elems])
    inv = [index[key(g.conj().T)] for g in elems]
    ident = index[key(np.eye(len(elems[0])))]
    order = []
    for k in range(n):
        x, m = k, 1
        while x != ident:
            x, m = mult[x, k], m + 1
        order.append(m)
    cls, classes = [-1] * n, []
    for k in range(n):
        if cls[k] >= 0:
            continue
        members = sorted({int(mult[mult[h, k], inv[h]]) for h in range(n)})
        for m in members:
            cls[m] = len(classes)
        classes.append(members)
    centre = [k for k in range(n) if all(mult[k, h] == mult[h, k] for h in range(n))]
    sub = {ident}
    frontier = {int(mult[mult[a, b], mult[inv[a], inv[b]]]) for a in range(n) for b in range(n)}
    while frontier - sub:
        sub |= frontier
        frontier = {int(mult[a, b]) for a in sub for b in sub}
    return dict(mult=mult, inv=inv, ident=ident, order=order, cls=cls, classes=classes, centre=centre, commutator=len(sub))


def chi_j(j, w):
    s = sin(w / 2)
    if abs(s) < 1e-12:
        return (2 * j + 1) * (1 if cos(w / 2) > 0 else (-1) ** round(2 * j))
    return sin((2 * j + 1) * w / 2) / s


def galois(w):
    swap = {0.8: 1.6, 1.6: 0.8, 0.4: 1.2, 1.2: 0.4}
    for a, b in swap.items():
        if abs(w / pi - a) < 1e-6:
            return b * pi
    return w


IRREPS = ["1", "2", "2'", "3", "3'", "4", "4'", "5", "6"]


def irrep_chars(w):
    g = galois(w)
    return {
        "1": 1.0,
        "2": chi_j(0.5, w),
        "2'": chi_j(0.5, g),
        "3": chi_j(1, w),
        "3'": chi_j(1, g),
        "4": chi_j(1.5, w),
        "4'": chi_j(0.5, w) * chi_j(0.5, g),
        "5": chi_j(2, w),
        "6": chi_j(2.5, w),
    }


def omega(u2):
    return 2 * np.arccos(np.clip(np.trace(u2).real / 2, -1, 1))


def subduction(spatial, blocks):
    """spatial: SU(2) image of each element. blocks: name -> character per element."""
    ws = [omega(u) for u in spatial]
    table = [irrep_chars(w) for w in ws]
    n = len(ws)
    ortho = max(
        abs(sum(t[x] * t[y] for t in table) / n - (x == y)) for x in IRREPS for y in IRREPS
    )
    lowest = {}
    for x in IRREPS:
        for twoj in range(0, 31):
            m = sum(t[x] * chi_j(twoj / 2, w) for t, w in zip(table, ws)) / n
            if m > 0.5:
                lowest[x] = twoj / 2
                break
    dec = {}
    for name, chars in blocks.items():
        mult = {x: sum(t[x] * np.conj(c) for t, c in zip(table, chars)).real / n for x in IRREPS}
        need(all(abs(v - round(v)) < 1e-9 for v in mult.values()), f"integer multiplicities {name}")
        dec[name] = {x: int(round(v)) for x, v in mult.items() if round(v)}
    return dict(orthonormality_error=ortho, lowest_j=lowest, blocks=dec), ws


# ----------------------------------------------------------------------------- readers


def harmonics(n):
    x, y, z = n.T
    c0, c1 = 0.5 / sqrt(pi), sqrt(3 / (4 * pi))
    c2, c20, c22 = 0.5 * sqrt(15 / pi), 0.25 * sqrt(5 / pi), 0.25 * sqrt(15 / pi)
    cols = [np.full(len(n), c0), c1 * y, c1 * z, c1 * x, c2 * x * y, c2 * y * z, c20 * (3 * z * z - 1), c2 * x * z, c22 * (x * x - y * y)]
    return np.array(cols).T, np.array([0, 1, 1, 1, 2, 2, 2, 2, 2])


def fit(f, n):
    f = np.asarray(f, float)
    y, ls = harmonics(n)
    coef = np.linalg.lstsq(y, f, rcond=None)[0]
    part = {l: y[:, ls == l] @ coef[ls == l] for l in (0, 1, 2)}
    rest = f - sum(part.values())
    dip = np.linalg.lstsq(n, part[1], rcond=None)[0]

    def rms(a):
        return float(np.sqrt(np.mean(a * a)))

    return dict(
        mean=float(f.mean()),
        rms_l1=rms(part[1]),
        rms_l2=rms(part[2]),
        rms_rest=rms(rest),
        dipole=dip.tolist(),
        dipole_length=float(np.linalg.norm(dip)),
    )


def classify(fr):
    if max(abs(fr["mean"]), fr["rms_l1"], fr["rms_l2"], fr["rms_rest"]) < EPS:
        return "no response"
    if fr["rms_rest"] > EPS:
        return "outside l<=2 on this frame"
    return {
        (False, False): "scalar",
        (True, False): "doublet",
        (False, True): "vector m=0",
        (True, True): "vector m=+-1",
    }[(fr["rms_l1"] > EPS, fr["rms_l2"] > EPS)]


def ancilla(rho, u5, marked=None):
    """Re and Im of the overlap with an untreated copy of the whole local preparation.

    rho is 6x6: index 0 is a vacant B (refusal branch, or a withheld exchange).
    The booked reference absorbs only the net charge change, so the final operator is
    pinched to equal charges. With `marked`, the charge is also recorded after each step.
    """
    if marked is None:
        u = u5 * PINCH
    else:
        u = np.eye(5, dtype=complex)
        for step in marked:
            u = (step * PINCH) @ u
    big = np.eye(6, dtype=complex)
    big[1:, 1:] = u
    return complex(np.trace(rho @ big))


def current_reader(rho, pulse):
    """Ancilla-controlled booked pulses at +-THETA give <P_p> and <Q_p> at each port."""
    p_read, q_read = [], []
    for port in range(12):
        cp, cm = ancilla(rho, pulse(port, THETA)), ancilla(rho, pulse(port, -THETA))
        h = (cp.imag - cm.imag) / (2 * sin(THETA))
        s = (2 - cp.real - cm.real) / (2 * (1 - cos(THETA)))
        p_read.append((s + h) / 2)
        q_read.append((s - h) / 2)
    return np.array(p_read), np.array(q_read)


def state(label, p_arr):
    rho = np.zeros((6, 6), complex)
    rho[0, 0] = 1 - p_arr
    if label == "mixture":
        rho[1:4, 1:4] = p_arr * np.eye(3) / 3
    elif label is not None:
        rho[label, label] = p_arr
    return rho


# ----------------------------------------------------------------------------- exchange


def price(word, q, u, v):
    return ((u - q * (word[0] == 0)) ** 2 + (v + q * (word[2] == 0)) ** 2) / 108


def swap(word, edge):
    row = list(word)
    row[edge], row[edge + 1] = row[edge + 1], row[edge]
    return tuple(row)


def path_sum(q, u, v, first, rule):
    """Vacancy at B on the A-B-X chain with identical singles at A and X."""
    psi = {(1, 0, 1): 1 + 0j}
    out = []
    for n in COUNTS:
        out.append(sum(abs(a) ** 2 for w, a in psi.items() if w[1] == 0))
        nxt = defaultdict(complex)
        for w, a in psi.items():
            x = swap(w, (first + n) % 2)
            p = price(w, q, u, v)
            if x == w:
                # Identical labels: S|a,a> = +|a,a> (registered) or -|a,a> (fermionic rival).
                nxt[w] += a * cexp(-1j * (p + (2 * G if rule == "fermionic" else 0)))
                continue
            d = (price(x, q, u, v) - p) / 2
            h = hypot(G, d)
            z = cexp(-1j * (p + G + d))
            nxt[w] += a * z * (cos(h) + 1j * d * sin(h) / h)
            nxt[x] += a * z * (1j * G * sin(h) / h)
        psi = nxt
    return np.array(out)


def tagged(q, u, v, first):
    from itertools import permutations

    states = list(permutations((1, 0, 2)))
    steps = []
    for edge in (0, 1):
        h = np.diag([price(w, q, u, v) + G for w in states]).astype(complex)
        for k, w in enumerate(states):
            h[k, states.index(swap(w, edge))] -= G
        steps.append(expm(-1j * h))
    vec = np.eye(6, dtype=complex)[0]
    out = []
    for n in COUNTS:
        out.append(sum(abs(z) ** 2 for w, z in zip(states, vec) if w[1] == 0))
        vec = steps[(first + n) % 2] @ vec
    return np.array(out)


def fock_profiles(q, u, v, first, contact, fermions):
    """Two particles on the A-B-X chain in Fock space, with hopping g, g(n_i + n_j) and a contact term on each edge.

    fermions=True builds Jordan-Wigner fermions; otherwise hard-core bosons.
    """
    lower = np.array([[0, 1], [0, 0]], complex)  # |1> -> |0> in the basis (|0>, |1>)
    string = np.diag([1, -1]).astype(complex)
    eye = np.eye(2, dtype=complex)

    def site(j):
        mats = [string if (k < j and fermions) else eye for k in range(3)]
        mats[j] = lower
        return np.kron(np.kron(mats[0], mats[1]), mats[2])

    c = [site(j) for j in range(3)]
    n = [x.conj().T @ x for x in c]
    configs = list(product((0, 1), repeat=3))  # index 4 n_A + 2 n_B + n_X
    price_diag = np.diag([((u - q * (s[0] == 0)) ** 2 + (v + q * (s[2] == 0)) ** 2) / 108 for s in configs]).astype(complex)
    steps = []
    for i, j in ((0, 1), (1, 2)):
        h = price_diag + G * (n[i] + n[j]) - G * (c[i].conj().T @ c[j] + c[j].conj().T @ c[i]) + contact * (n[i] @ n[j])
        steps.append(expm(-1j * h))
    start = configs.index((1, 0, 1))
    psi = np.zeros(8, complex)
    psi[start] = 1
    out = []
    for count in COUNTS:
        out.append(abs(psi[start]) ** 2)
        psi = steps[(first + count) % 2] @ psi
    return np.array(out)


def exchange(Sector, encounter):
    cases = [c for c in encounter["cases"] if c[0] in (-3, 0)]
    coverage = Counter((c[0], c[-1]) for c in cases)
    saved = {(p["q"], p["first"], p["center"], tuple(p["fields"])): p for p in encounter["profiles"]}
    rows = []
    worst = dict(sector=0.0, identity=0.0, receipt=0.0)
    same = dict(
        fermionic_rival_vs_jordan_wigner_fermions=0.0,
        fermionic_rival_vs_hard_core_bosons_without_contact=0.0,
        registered_vs_hard_core_bosons_with_contact_minus_2g=0.0,
        registered_vs_jordan_wigner_fermions_with_contact_minus_2g=0.0,
    )
    for q, label in ((-3, 5), (0, 4)):
        for first, center, du, dv in product(range(2), (0, 18, -18), range(-1, 2), range(-1, 2)):
            if q == 0 and center:
                continue
            order = ["AB", "BX"][first]
            if not coverage[q, order]:
                continue
            u, v = center + du, -center + dv
            case = next(c for c in cases if c[0] == q and c[-1] == order)
            a, b, x = case[1], case[3], case[6]
            sector = Sector([(a, b), (b, x)][:: 1 - 2 * first], {a: label, b: 0, x: label}, [u, v][:: 1 - 2 * first])
            pos = sector.owners.index(b)
            reg = np.array([sum(p for wd, p in sector.distribution(n).items() if wd[pos] == 0) for n in COUNTS])
            ident = path_sum(q, u, v, first, "registered")
            ferm = path_sum(q, u, v, first, "fermionic")
            tag = tagged(q, u, v, first)
            worst["sector"] = max(worst["sector"], float(np.max(abs(reg - ident))))
            worst["identity"] = max(worst["identity"], float(np.max(abs(tag - (ident + ferm) / 2))))
            s = saved[(q, order, center, (u, v))]
            worst["receipt"] = max(
                worst["receipt"],
                float(np.max(abs(np.array(s["identical"]) - reg))),
                float(np.max(abs(np.array(s["distinguishable"]) - tag))),
            )
            for name, model, ref in (
                ("fermionic_rival_vs_jordan_wigner_fermions", fock_profiles(q, u, v, first, 0.0, True), ferm),
                ("fermionic_rival_vs_hard_core_bosons_without_contact", fock_profiles(q, u, v, first, 0.0, False), ferm),
                ("registered_vs_hard_core_bosons_with_contact_minus_2g", fock_profiles(q, u, v, first, -2 * G, False), reg),
                ("registered_vs_jordan_wigner_fermions_with_contact_minus_2g", fock_profiles(q, u, v, first, -2 * G, True), reg),
            ):
                same[name] = max(same[name], float(np.max(abs(model - ref))))
            rows.append(dict(q=q, label=label, first=order, center=center, fields=[u, v], registered=reg, fermionic=ferm, tagged=tag))
    need(worst["sector"] < 2e-12 and worst["identity"] < 2e-12 and worst["receipt"] < 2e-12, "exchange cross-checks")
    need(max(same.values()) < 1e-12, "Fock-space equivalences of the two rules")
    summary = {}
    for q in (-3, 0):
        group = [r for r in rows if r["q"] == q]
        gap = np.array([abs(r["registered"] - r["fermionic"]) for r in group])
        floor = gap.min(axis=0)
        zero = next(r for r in group if r["fields"] == [0, 0])
        summary[str(q)] = dict(
            **scoped(ONE_OBSERVER, FOLLOW_UP, observer="B", apparatus=RIVALS),
            settings=len(group),
            triples=sum(coverage[q, o] for o in ("AB", "BX")),
            max_gap=float(gap.max()),
            settings_separated_beyond_02=int(np.sum(gap.max(axis=1) > 0.02)),
            floor_by_count=rnd(floor),
            first_count_floor_above_02=next((n for n, f in enumerate(floor) if f > 0.02), None),
            zero_field=dict(
                registered=rnd(zero["registered"]),
                fermionic=rnd(zero["fermionic"]),
                tagged=rnd(zero["tagged"]),
            ),
        )
    return dict(
        **scoped(ONE_OBSERVER, FOLLOW_UP, observer="B", apparatus=RIVALS),
        reading=(
            "contact energy of two identical labels on one link, read as the vacancy at B. The rival equals "
            "spinless-fermion hopping on A-B-X (Jordan-Wigner) and equally hard-core bosons with no contact term. The "
            "registered rule equals hard-core bosons with a contact term -2g, and equally Jordan-Wigner fermions with "
            "that contact term. The reader separates a contact energy 2g, not bosons from fermions."
        ),
        note=(
            "The design does not involve the delivered candidate: X is supplied, and each field setting is one "
            "computation, identical for every triple that supplies the case."
        ),
        equivalences=dict(
            note=(
                "Vacancy-at-B profiles of each rule against a Fock-space model on A-B-X with hopping g, on-site term "
                "g(n_i + n_j) and a contact term on each link, at every field setting. Holds means a maximum difference "
                "below the tolerance."
            ),
            tolerance=1e-12,
            holds={name: bool(diff < 1e-12) for name, diff in same.items()},
        ),
        coverage={f"{q}/{o}": coverage[q, o] for q in (-3, 0) for o in ("AB", "BX")},
        cross_checks=worst,
        summary=summary,
        profiles=[
            dict(
                **scoped(ONE_OBSERVER, FOLLOW_UP, observer="B"),
                q=r["q"],
                first=r["first"],
                center=r["center"],
                fields=r["fields"],
                registered=rnd(r["registered"]),
                fermionic=rnd(r["fermionic"]),
                tagged=rnd(r["tagged"]),
            )
            for r in rows
        ],
    )


# ----------------------------------------------------------------------------- main


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--rer", type=Path, required=True)
    ap.add_argument("--run", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args()
    rer = args.rer.resolve()
    sys.path.insert(0, str(rer))
    from model.candidate_laws.reciprocal_seam_v4 import charts
    from model.candidate_laws.reciprocal_seam_v4.dynamics import Sector
    from model.candidate_laws.reciprocal_seam.coupled.gauge.pointed_chart import choose_frame
    from model.executable_model import carrier
    from model.executable_model.carrier import CELL_SEAMS
    from model.experiments.joined_seam.current_epoch import oriented_cell_frames

    law = rer / "model/candidate_laws"
    rer_files = [
        law / "reciprocal_seam_v4/SPEC.md",
        law / "reciprocal_seam_v4/CELL.md",
        law / "reciprocal_seam_v4/CHARTS.md",
        law / "reciprocal_seam_v4/charts.py",
        law / "reciprocal_seam_v4/cell.py",
        law / "reciprocal_seam_v4/dynamics.py",
        law / "reciprocal_seam/electric.py",
        law / "reciprocal_seam/particles/standard_model/gauge_mass_constraints.py",
        law / "reciprocal_seam/coupled/gauge/pointed_chart.py",
        law / "reciprocal_seam/coupled/gauge/atomic-rechart.json",
        rer / "model/experiments/joined_seam/current_epoch.py",
        rer / "model/executable_model/carrier.py",
    ]
    receipts = ["probe.json", "long_13952.json", "markers.json", "encounter.json"]
    inputs = {str(p.relative_to(rer)): sha_file(p) for p in rer_files}
    inputs.update({f"docs/LSS/data/reciprocal_seam_v4/{n}": sha_file(WEB / n) for n in receipts})
    commit = subprocess.run(["git", "-C", str(rer), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
    probe, history, book, encounter = (json.loads((WEB / n).read_bytes()) for n in receipts)
    for d in (probe, history, book, encounter):
        need(d["manifest_sha256"] == MANIFEST, "receipt cut")

    # --- declared cell, generators and turns
    slow, fast = frames_of_cell(oriented_cell_frames)
    H = np.asarray(charts.booked_generators())
    opp = charts._opposites()
    V = [charts.vertex(p) for p in range(12)]
    P = H.copy()
    P[:, 3:, 3:] = 0
    Qw = -H.copy()
    Qw[:, :3, :3] = 0
    for p in range(12):
        need(np.allclose(P[p, :3, :3], (np.eye(3) - np.outer(slow[p], slow[p]) - dot_spin(slow[p])) / 2, atol=1e-12), "helicity projector")
        need(np.allclose(Qw[p, 3:, 3:], (np.eye(2) + dot_sigma(fast[p])) / 2, atol=1e-12), "weak projector")
        need(np.allclose(V[p][:3, :3], rotation(slow[p], 2 * pi / 5), atol=1e-12), "colour turn")
        need(np.allclose(V[p][3:, 3:], expm(-1j * (2 * pi / 5) * dot_sigma(fast[p])), atol=1e-12), "weak turn")
        need(np.allclose(slow[opp[p]], -slow[p]) and np.allclose(fast[opp[p]], -fast[p]), "opposite ports")
    adjacency = dict(
        slow=sorted({round(float(slow[a] @ slow[b]), 9) for a, b in CELL_SEAMS}),
        fast=sorted({round(float(fast[a] @ fast[b]), 9) for a, b in CELL_SEAMS}),
        one_over_root5=1 / sqrt(5),
    )

    # --- (d) the booked chart group
    elems, words, parent, index = close_group(V, np.eye(5, dtype=complex))
    gd = group_data(elems)
    perms = [port_permutation(g, list(H)) for g in elems]
    need(all(x is not None for x in perms), "every element permutes the ports")
    lifts = list(charts.lifts())
    need({key(u) for _, _, u in lifts} == set(index), "same 120 lifts as the deposited words")
    need(all(perms[index[key(u)]] == m for m, _, u in lifts), "same port maps")
    ident_perm = tuple(range(12))
    zmat = np.diag([1, 1, 1, -1, -1]).astype(complex)
    kz = index[key(zmat)]
    fixed = [k for k in range(len(elems)) if perms[k] == ident_perm]
    sizes = sorted(len(c) for c in gd["classes"])
    orders = Counter(gd["order"])
    involutions = [k for k in range(len(elems)) if gd["order"][k] == 2]
    two_i = (
        len(elems) == 120
        and involutions == [kz]
        and sorted(gd["centre"]) == sorted([gd["ident"], kz])
        and sizes == [1, 1, 12, 12, 12, 12, 20, 20, 30]
        and gd["commutator"] == 120
    )
    need(two_i, "binary icosahedral group")
    qmat = np.diag(CODE_Q).astype(complex)
    commuting_q = [k for k in range(len(elems)) if np.allclose(elems[k] @ qmat, qmat @ elems[k])]
    halfturn = [k for k in range(len(elems)) if np.allclose(elems[k][:3, :3], np.diag([-1, -1, 1]), atol=1e-9)]
    kpi = min(halfturn, key=lambda k: (len(words[k]), words[k]))
    deposited = [(w, u) for m, w, u in lifts if m == ident_perm]

    # slow-frame short lifts and premise (i) spinor
    short = []
    for p in range(12):
        s = expm(-1j * (pi / 5) * dot_sigma(slow[p]))
        need(np.allclose(adjoint(s), V[p][:3, :3], atol=1e-12), "short lift covers the colour turn")
        short.append(s)
    rho_i = [None] * len(elems)
    rho_i[gd["ident"]] = np.eye(2, dtype=complex)
    for k in range(1, len(elems)):
        g, p = parent[k]
        rho_i[k] = -short[p] @ rho_i[g]
    hom = max(
        np.max(abs(rho_i[index[key(V[p] @ elems[k])]] - (-short[p]) @ rho_i[k])) for k in range(len(elems)) for p in range(12)
    )
    cover = max(np.max(abs(adjoint(rho_i[k]) - elems[k][:3, :3].real)) for k in range(len(elems)))
    need(hom < 1e-9 and cover < 1e-9 and np.allclose(rho_i[kz], -np.eye(2)), "premise (i) spinor")
    rho_ii = [g[3:, 3:] for g in elems]

    def sign_of(m):
        need(np.allclose(m, np.eye(len(m))) or np.allclose(m, -np.eye(len(m))), "closed loop")
        return 1 if np.allclose(m, np.eye(len(m))) else -1

    def loops(word):
        u = word_matrix(V, word, 5)
        need(port_permutation(u, list(H)) == ident_perm, "closed word")
        slow_class = sign_of(word_matrix(short, word, 2))
        fast_class = sign_of(u[3:, 3:])
        return dict(
            length=len(word),
            matrix="I" if np.allclose(u, np.eye(5)) else ("z" if np.allclose(u, zmat) else "other"),
            slow_frame_loop_class=slow_class,
            fast_frame_loop_class=fast_class,
            weak_sign_equals_slow_class_times_parity=fast_class == slow_class * (-1) ** len(word),
        )

    rng = np.random.default_rng(SEED)
    random_loops = []
    for _ in range(300):
        w = tuple(int(x) for x in rng.integers(0, 12, int(rng.integers(1, 13))))
        u = word_matrix(V, w, 5)
        closing = words[gd["inv"][index[key(u)]]]
        random_loops.append(loops(w + closing))
    parity_rule = all(r["weak_sign_equals_slow_class_times_parity"] for r in random_loops)

    blocks = dict(
        colour=[np.trace(g[:3, :3]) for g in elems],
        weak=[np.trace(g[3:, 3:]) for g in elems],
        vacancy=[1.0 for _ in elems],
    )
    sub_i, w_i = subduction(rho_i, blocks)
    sub_ii, w_ii = subduction(rho_ii, blocks)
    class_rows = []
    for c in gd["classes"]:
        k = c[0]
        class_rows.append(
            dict(
                size=len(c),
                order=gd["order"][k],
                omega_over_pi_premise_i=rnd(w_i[k] / pi, 9),
                omega_over_pi_premise_ii=rnd(w_ii[k] / pi, 9),
                chi_colour=rnd(blocks["colour"][k].real, 9),
                chi_weak=rnd(blocks["weak"][k].real, 9),
                chi_vacancy=1,
                example_word=list(words[k]),
            )
        )
    class_rows.sort(key=lambda r: (r["order"], r["omega_over_pi_premise_ii"]))
    k3 = next(k for k in range(len(elems)) if gd["order"][k] == 3)
    k4 = next(k for k in range(len(elems)) if gd["order"][k] == 4)
    frame_free = dict(
        chi_order3=dict(colour=rnd(blocks["colour"][k3].real, 9), weak=rnd(blocks["weak"][k3].real, 9)),
        chi_order4=dict(colour=rnd(blocks["colour"][k4].real, 9), weak=rnd(blocks["weak"][k4].real, 9)),
        vertex_turn_eigenphases_over_pi=dict(
            colour=rnd(sorted(np.angle(np.linalg.eigvals(V[0][:3, :3])) / pi), 9),
            weak=rnd(sorted(np.angle(np.linalg.eigvals(V[0][3:, 3:])) / pi), 9),
            spin_half_lift_of_72deg=[-0.2, 0.2],
            triplet=[-0.4, 0.0, 0.4],
        ),
        chi_minus_one=dict(colour=rnd(blocks["colour"][kz].real, 9), weak=rnd(blocks["weak"][kz].real, 9)),
    )

    # --- archive: cases and B's own frame
    arch = Archive(args.run)
    proper = [m for m, _ in charts._entries()]
    frames = Frames(proper, choose_frame)
    triples = triple_cases(arch, frames, probe, history)
    windows, pos_rows, pos_first = positive_cases(args.run, frames, book)
    need(len(pos_rows) == sum(w["bookings"]["by_charge"]["1"] for w in book["windows"]), "positive coverage")
    need(all(t["chart_ok"] for t in triples), "triple charts")
    need(all(r[7] == r[8] for r in pos_rows), "positive charts")

    # --- preparation: v4 release on the isolated A-B contact, two matched counts
    def release(label, n=2):
        s = Sector(edges=((0, 1),), labels={0: label, 1: 0}, flux=(0,))
        v = s.evolve(n)
        return v[s.words.index((0, label))], v[s.words.index((label, 0))], s.fluxes[s.words.index((0, label))][0]

    prep = {}
    for label in (1, 2, 3, 4, 5):
        arr2, stay2, link = release(label, 2)
        arr1, _, _ = release(label, 1)
        prep[label] = dict(arrival_n2=abs(arr2) ** 2, stay_n2=abs(stay2) ** 2, arrival_n1=abs(arr1) ** 2, link_after=link)
    p_arr = {k: v["arrival_n2"] for k, v in prep.items()}

    # --- candidates
    pulse = charts.pulse
    candidate_states = dict(
        charged_lepton=[("lower 5", 5, p_arr[5])],
        neutrino=[("upper 4", 4, p_arr[4])],
        anti_down=[("colour 1", 1, p_arr[1]), ("colour 2", 2, p_arr[2]), ("colour 3", 3, p_arr[3]), ("colour mixture", "mixture", p_arr[1])],
        blank=[("vacancy", None, 0.0)],
    )
    rep_port = dict(
        charged_lepton=next(t["arrival_port"] for t in triples if t["label"] == 5),
        neutrino=next(t["arrival_port"] for t in triples if t["label"] == 4),
        anti_down=pos_first[0][4],
        blank=next(t["arrival_port"] for t in triples if t["label"] == 5),
    )
    zword = words[kz]
    piword = words[kpi]
    results = {}
    for group, preps in candidate_states.items():
        port = rep_port[group]
        five = (port,) * 5
        full_words = {
            "five turns about the arrival port": five,
            "shortest word for diag(1,1,1,-1,-1)": zword,
            "two half turns about the charge axis": piword + piword,
        }
        rows = []
        for name, label, pa in preps:
            for prep_name, prob in (("release, two counts", pa), ("booked full exchange", 1.0 if label is not None else 0.0)):
                rho = state(label, prob)
                pr, qr = current_reader(rho, pulse)
                direct_p = np.array([np.trace(rho[1:, 1:] @ P[p]).real for p in range(12)])
                direct_q = np.array([np.trace(rho[1:, 1:] @ Qw[p]).real for p in range(12)])
                need(np.max(abs(pr - direct_p)) < 1e-12 and np.max(abs(qr - direct_q)) < 1e-12, "pulse reader")
                cond = prob if prob > 0 else 1.0
                fits = dict(
                    weak_on_fast=fit(qr / cond, fast),
                    weak_on_slow=fit(qr / cond, slow),
                    colour_on_slow=fit(pr / cond, slow),
                    colour_on_fast=fit(pr / cond, fast),
                )
                own = "weak_on_fast" if label in (4, 5) else "colour_on_slow"
                if label is None:
                    own = "weak_on_fast"
                # (b) outcome probabilities along the arrival axis
                o = opp[port]
                outcomes = dict(
                    weak_up=np.trace(rho[1:, 1:] @ Qw[port]).real,
                    weak_down=np.trace(rho[1:, 1:] @ Qw[o]).real,
                    colour_minus=np.trace(rho[1:, 1:] @ P[port]).real,
                    colour_plus=np.trace(rho[1:, 1:] @ P[o]).real,
                    colour_zero=np.trace(rho[1:4, 1:4] @ (np.eye(3) - P[port, :3, :3] - P[o, :3, :3])).real,
                    no_click=rho[0, 0].real,
                )
                # (c) turns
                kpat = [ancilla(rho, np.linalg.matrix_power(V[port], k)) for k in range(11)]
                cont = [ancilla(rho, pulse(o, -t) @ pulse(port, t)) for t in (j * pi / 5 for j in range(21))]
                turns = {}
                for wname, w in full_words.items():
                    u = word_matrix(V, w, 5)
                    u2 = u @ u
                    turns[wname] = dict(
                        once=ancilla(rho, u),
                        twice=ancilla(rho, u2),
                        once_marked=ancilla(rho, None, [V[p] for p in w]),
                        twice_marked=ancilla(rho, None, [V[p] for p in w + w]),
                    )

                def conditional(c):
                    return (c.real - (1 - prob)) / prob if prob > 0 else None

                def conditional_c(c):
                    return (c - (1 - prob)) / prob if prob > 0 else None

                rows.append(
                    dict(
                        **scoped(ONE_OBSERVER, FOLLOW_UP, observer="B", apparatus=ANCILLA),
                        state=name,
                        preparation=prep_name,
                        arrival_probability=prob,
                        currents_P=rnd(pr),
                        currents_Q=rnd(qr),
                        fits={k: {kk: rnd(vv) for kk, vv in v.items()} for k, v in fits.items()},
                        classification_own_frame=classify(fits[own]),
                        own_frame=own,
                        classification_weak_on_slow=classify(fits["weak_on_slow"]),
                        half_angle_ratio=(fits[own]["dipole_length"] / fits[own]["mean"]) if fits[own]["mean"] > EPS else None,
                        outcomes_on_arrival_axis={k: rnd(v) for k, v in outcomes.items()},
                        k_turns_ancilla=[rnd(c) for c in kpat],
                        k_turns_conditional=[rnd(conditional(c)) for c in kpat],
                        continuous_pair_theta_over_pi=[j / 5 for j in range(21)],
                        continuous_pair_ancilla=[rnd(c) for c in cont],
                        full_turns={
                            k: dict(
                                once=rnd(v["once"]),
                                twice=rnd(v["twice"]),
                                once_conditional=rnd(conditional(v["once"])),
                                twice_conditional=rnd(conditional(v["twice"])),
                                once_marked=rnd(v["once_marked"]),
                                twice_marked=rnd(v["twice_marked"]),
                                once_marked_conditional=rnd(conditional_c(v["once_marked"])),
                                twice_marked_conditional=rnd(conditional_c(v["twice_marked"])),
                            )
                            for k, v in turns.items()
                        },
                    )
                )
        # outcome counts on every axis of the block the candidate occupies
        counts = dict(
            weak=[len(set(np.round(np.linalg.eigvalsh(dot_sigma(fast[p])), 9))) for p in range(12)],
            colour=[len(set(np.round(np.linalg.eigvalsh(dot_spin(slow[p])), 9))) for p in range(12)],
            weak_projectors=[int(np.allclose(Qw[p, 3:, 3:] + Qw[opp[p], 3:, 3:], np.eye(2))) * 2 for p in range(12)],
            colour_projectors=[
                3 * int(
                    np.allclose(P[p, :3, :3] + P[opp[p], :3, :3] + (np.eye(3) - P[p, :3, :3] - P[opp[p], :3, :3]), np.eye(3))
                    and all(np.linalg.matrix_rank(m, tol=1e-9) == 1 for m in (P[p, :3, :3], P[opp[p], :3, :3], np.eye(3) - P[p, :3, :3] - P[opp[p], :3, :3]))
                )
                for p in range(12)
            ],
            vacancy=1,
        )
        results[group] = dict(
            **scoped(ONE_OBSERVER, FOLLOW_UP, observer="B"),
            dipole_labelling=(
                "Dipoles are given in the native port labelling of the law's cell frames, the code basis. In B's "
                "pointed frame the dipole is rotated by B's frame map."
            ),
            arrival_port=port, readings=rows, outcome_counts=counts, full_turn_words={k: list(v) for k, v in full_words.items()})

    # --- frame invariance: B's own pointed frame, every case, and all 120 relabellings
    autos = [tuple(a) for a in carrier.automorphisms(CELL_SEAMS)]
    need(len(autos) == 120, "cell automorphisms")

    def invariants(f, n):
        fr = fit(f, n)
        return np.array([fr["mean"], fr["rms_l1"], fr["rms_l2"], fr["rms_rest"]])

    base = {}
    for label, which in ((5, "Q"), (4, "Q"), (1, "P"), (2, "P"), (3, "P")):
        rho = state(label, 1.0)
        f = np.array([np.trace(rho[1:, 1:] @ (Qw[p] if which == "Q" else P[p])).real for p in range(12)])
        base[label] = (f, fast if which == "Q" else slow)
    relabel = 0.0
    for label, (f, n) in base.items():
        ref = invariants(f, n)
        for g in autos:
            moved = np.empty(12)
            moved[list(g)] = f  # native port k sits at chart label g[k]
            relabel = max(relabel, float(np.max(abs(invariants(moved, n) - ref))))
    per_case = 0.0
    for t in triples:
        g = proper[t["B_frame"]]
        f, n = base[t["label"]]
        moved = np.empty(12)
        moved[list(g)] = f
        per_case = max(per_case, float(np.max(abs(invariants(moved, n) - invariants(f, n)))))
        need(g[t["arrival_port"]] == 0, "pointer at chart label 0")
    for r in pos_rows:
        g = proper[r[6]]
        need(g[r[4]] == 0, "pointer at chart label 0")
        for c in (1, 2, 3):
            f, n = base[c]
            moved = np.empty(12)
            moved[list(g)] = f
            per_case = max(per_case, float(np.max(abs(invariants(moved, n) - invariants(f, n)))))
    need(relabel < 1e-12 and per_case < 1e-12, "frame invariance")
    chart_lifts = {}
    for slot in sorted({t["chart_archived"] for t in triples} | {r[8] for r in pos_rows}):
        m = proper[slot // 2]
        w = min(dict(charts._entries())[m], key=lambda x: (len(x), x))
        u = word_matrix(V, w, 5)
        if slot % 2:
            u = u.conj().T
        chart_lifts[str(slot)] = dict(
            **scoped(DECLARED, DECLARED, note="the lift of an archived chart, which relates the frames of A and B; the lift is declared code"),
            commutes_with_charge=bool(np.allclose(u @ qmat, qmat @ u)), weak_block=rnd(u[3:, 3:], 9))

    # --- positive controls through the same fit and classify readers
    controls = {}
    # ideal spin-1/2 of the port (slow) frame
    sh_elems, sh_words, _, sh_index = close_group(short, np.eye(2, dtype=complex))
    sh_q = [(np.eye(2) + dot_sigma(slow[p])) / 2 for p in range(12)]
    sh_perm_fixed = [k for k, g in enumerate(sh_elems) if port_permutation(g, sh_q) == ident_perm]
    m_axis = rng.normal(size=3)
    m_axis /= np.linalg.norm(m_axis)
    up = np.linalg.eigh(dot_sigma(m_axis))[1][:, 1]
    sh_pattern = np.array([(up.conj() @ sh_q[p] @ up).real for p in range(12)])
    k_minus = sh_index[key(-np.eye(2))]
    sh_sub, _ = subduction(sh_elems, dict(block=[np.trace(u) for u in sh_elems]))
    port0 = rep_port["charged_lepton"]
    controls["ideal spin-1/2, port frame"] = dict(
        **scoped(SUPPLIED, SUPPLIED, apparatus=CONTROL),
        group_order=len(sh_elems),
        identity_permutation_elements=len(sh_perm_fixed),
        pattern_fit=rnd(fit(sh_pattern, slow)),
        classification=classify(fit(sh_pattern, slow)),
        outcome_count=len(set(np.round(np.linalg.eigvalsh(dot_sigma(slow[0])), 9))),
        k_turns=[rnd((up.conj() @ np.linalg.matrix_power(short[port0], k) @ up).real) for k in range(11)],
        minus_one_word_length=len(sh_words[k_minus]),
        five_turns=rnd((up.conj() @ np.linalg.matrix_power(short[port0], 5) @ up).real),
        ten_turns=rnd((up.conj() @ np.linalg.matrix_power(short[port0], 10) @ up).real),
        subduction=sh_sub,
    )
    # ideal vector of the port frame
    vec_turns = [V[p][:3, :3] for p in range(12)]
    vc_elems, _, _, _ = close_group(vec_turns, np.eye(3, dtype=complex))
    vc_p = [P[p, :3, :3] for p in range(12)]
    vc_fixed = [g for g in vc_elems if port_permutation(g, vc_p) == ident_perm]
    m0 = m_axis.astype(complex)
    vals, vecs = np.linalg.eigh(dot_spin(m_axis))
    mplus = vecs[:, np.argmax(vals)]
    vec_sub, _ = subduction(sh_elems, dict(block=[np.trace(adjoint(u)) for u in sh_elems]))
    for nm, psi in (("ideal vector m=0, port frame", m0), ("ideal vector m=+1, port frame", mplus)):
        pat = np.array([(psi.conj() @ vc_p[p] @ psi).real for p in range(12)])
        controls[nm] = dict(
            **scoped(SUPPLIED, SUPPLIED, apparatus=CONTROL),
            group_order=len(vc_elems),
            identity_permutation_elements=len(vc_fixed),
            pattern_fit=rnd(fit(pat, slow)),
            classification=classify(fit(pat, slow)),
            outcome_count=len(set(np.round(np.linalg.eigvalsh(dot_spin(slow[0])), 9))),
            k_turns=[rnd((psi.conj() @ np.linalg.matrix_power(vec_turns[port0], k) @ psi).real) for k in range(11)],
            five_turns=rnd((psi.conj() @ np.linalg.matrix_power(vec_turns[port0], 5) @ psi).real),
            subduction=vec_sub,
        )
    # A colourless +e/3 stock has one level. The turns act on one level through a one-dimensional representation;
    # 2I is perfect, so that representation is trivial. It is computed as the determinant of the colour block, and
    # its port generator is the 1x1 zero matrix. The port response of one level with the mean colour response is
    # tr(P_p)/3, the same as the colour mixture.
    det_rep = [np.linalg.det(g[:3, :3]) for g in elems]
    stock_k = [np.linalg.det(np.linalg.matrix_power(V[port0][:3, :3], k)) for k in range(11)]
    stock_pattern = np.array([np.trace(P[p, :3, :3]).real / 3 for p in range(12)])
    stock_generator = np.zeros((1, 1))
    stock_sub, _ = subduction(rho_i, dict(block=det_rep))
    controls["colourless +e/3 stock"] = dict(
        **scoped(SUPPLIED, SUPPLIED, apparatus=CONTROL),
        group_order=len({key(np.array([[d]])) for d in det_rep}),
        pattern_fit=rnd(fit(stock_pattern, slow)),
        classification=classify(fit(stock_pattern, slow)),
        outcome_count=len(set(np.round(np.linalg.eigvalsh(stock_generator), 9))),
        k_turns=[rnd(x.real) for x in stock_k],
        five_turns=rnd(stock_k[5].real),
        subduction=dict(
            blocks=stock_sub["blocks"],
            lowest_j={x: stock_sub["lowest_j"][x] for x in stock_sub["blocks"]["block"]},
        ),
    )

    # --- exchange of identical singles
    exch = exchange(Sector, encounter)

    # --- criteria
    lep = results["charged_lepton"]["readings"][0]
    neu = results["neutrino"]["readings"][0]
    blank = results["blank"]["readings"][0]
    ad = results["anti_down"]["readings"]
    zname = "shortest word for diag(1,1,1,-1,-1)"
    fname = "five turns about the arrival port"
    hname = "two half turns about the charge axis"

    def turn_ok(r, name, sign):
        t = r["full_turns"][name]
        return abs(t["once_conditional"] - sign) < 1e-9 and abs(t["twice_conditional"] - 1) < 1e-9

    def blank_flat(r):
        cur = max(map(abs, r["currents_P"] + r["currents_Q"])) < 1e-12
        words_one = all(abs(c[0] - 1) < 1e-12 and abs(c[1]) < 1e-12 for c in r["k_turns_ancilla"])
        turns_one = all(
            abs(v[x][0] - 1) < 1e-12 for v in r["full_turns"].values() for x in ("once", "twice", "once_marked", "twice_marked")
        )
        return cur and words_one and turns_one

    sh = controls["ideal spin-1/2, port frame"]
    controls_pass = (
        sh["classification"] == "doublet"
        and sh["outcome_count"] == 2
        and abs(sh["five_turns"] + 1) < 1e-9
        and abs(sh["ten_turns"] - 1) < 1e-9
        and sh["subduction"]["blocks"]["block"] == {"2": 1}
        and controls["ideal vector m=0, port frame"]["classification"] == "vector m=0"
        and controls["ideal vector m=+1, port frame"]["classification"] == "vector m=+-1"
        and controls["ideal vector m=0, port frame"]["outcome_count"] == 3
        and abs(controls["ideal vector m=0, port frame"]["five_turns"] - 1) < 1e-9
        and controls["ideal vector m=0, port frame"]["subduction"]["blocks"]["block"] == {"3": 1}
        and controls["colourless +e/3 stock"]["classification"] == "scalar"
    )
    criteria = {}
    for group, r in (("charged_lepton", lep), ("neutrino", neu)):
        sign_flip = turn_ok(r, zname, -1)
        marked = r["full_turns"][zname]["once_marked_conditional"]
        criteria[group] = dict(
            **scoped(ONE_OBSERVER, FOLLOW_UP, observer="B", apparatus=ANCILLA),
            reading=(
                "the closed word whose matrix is the centre element z reads -1 on the weak pair and +1 on colours; a "
                "full turn of the port frame reads +1"
                if sign_flip and abs(r["full_turns"][fname]["once_conditional"] - 1) < 1e-9
                else "the closed word whose matrix is the centre element z does not read -1 on the weak pair"
            ),
            charge_reference=dict(
                note=(
                    "The -1 needs a supplied coherent charge reference. With the charge recorded after each vertex "
                    "turn the contrast mostly disappears. Values are [Re, Im], conditional on arrival and with refusals."
                ),
                z_word_marked_conditional=marked,
                z_word_marked_with_refusals=r["full_turns"][zname]["once_marked"],
                five_turns_marked_conditional=r["full_turns"][fname]["once_marked_conditional"],
                five_turns_marked_with_refusals=r["full_turns"][fname]["once_marked"],
                two_half_turns_marked_conditional=r["full_turns"][hname]["once_marked_conditional"],
                two_half_turns_marked_with_refusals=r["full_turns"][hname]["once_marked"],
            ),
            could_fail=dict(
                C1="no: <Q_p> = (1 + w_p.<sigma>)/2 is affine in the frame vector read from the same projectors, so "
                "any polarized two-level state reads 'doublet' on that frame. On the port frame the same data read "
                "as in C1_weak_on_port_frame.",
                C2="no: an eigenvalue count of the operator w.sigma, independent of the state; the blank carries the same count",
                C3="no: the word is chosen because its matrix is z = diag(1,1,1,-1,-1), which reads -1 on either weak label",
                C4="no: the vacancy is untouched by construction",
                C5="no: the positive controls test the classifier, not the rule that chooses the frame",
                doubled_word="no: every closed word is I or z, and z^2 = I",
            ),
            open_link=(
                "level 1 to 2a: which closed word of the cell, if any, the observers' spatial rotation of the candidate "
                "acts as. A full turn of the port frame reads +1."
            ),
            C1_weak_pattern_doublet=r["classification_own_frame"] == "doublet" and r["fits"]["weak_on_fast"]["dipole_length"] > 0.1,
            C1_weak_on_port_frame=r["classification_weak_on_slow"],
            C2_two_outcomes=set(results[group]["outcome_counts"]["weak"]) == {2},
            C3_full_turn_minus_one_doubled_plus_one=turn_ok(r, zname, -1),
            C4_blank_flat=blank_flat(blank),
            C5_controls=controls_pass,
            supplementary_five_turns_reads=r["full_turns"][fname]["once_conditional"],
            supplementary_two_half_turns_reads=r["full_turns"][hname]["once_conditional"],
        )
    sharp = [x for x in ad if x["state"].startswith("colour ") and x["state"] != "colour mixture" and x["preparation"] == "release, two counts"]
    mixture = next(x for x in ad if x["state"] == "colour mixture" and x["preparation"] == "release, two counts")
    criteria["anti_down"] = dict(
        **scoped(ONE_OBSERVER, FOLLOW_UP, observer="B", apparatus=ANCILLA),
        note=(
            "The colour is not archived. The colour mixture reads scalar on the currents, 1/3 at every port, the same "
            "as the colourless control. Of the three C6 parts only the turn character (1 + 2cos a)/3 separates the "
            "mixture from a colourless stock."
        ),
        mixture_matches_colourless_control=(
            mixture["classification_own_frame"] == controls["colourless +e/3 stock"]["classification"]
        ),
        could_fail=dict(
            C6_three_outcomes="no: an eigenvalue count of the operator v.S",
            C6_irrep_three="no: a property of the declared colour block",
            C6_k_pattern="no on this law: the character of the declared colour block; the only part that separates "
            "the mixture from a colourless stock",
        ),
        C6_three_outcomes_vs_one=set(results["anti_down"]["outcome_counts"]["colour"]) == {3},
        C6_k_pattern_not_constant=max(abs(c - 1) for c in mixture["k_turns_conditional"]) > 0.1,
        C6_irrep_three_vs_one=sub_i["blocks"]["colour"] == {"3": 1},
        sharp_colour_pattern=[x["classification_own_frame"] for x in sharp],
        mixture_pattern=mixture["classification_own_frame"],
        full_turn_conditional=[x["full_turns"][zname]["once_conditional"] for x in sharp + [mixture]],
        five_turns_conditional=[x["full_turns"][fname]["once_conditional"] for x in sharp + [mixture]],
    )
    s3 = exch["summary"]["-3"]
    s0 = exch["summary"]["0"]
    criteria["exchange"] = dict(
        **scoped(ONE_OBSERVER, FOLLOW_UP, observer="B", apparatus=RIVALS),
        note="C7 separates a contact energy 2g on an identical pair, not bosons from fermions.",
        could_fail="yes: the registered profile could have matched the rival within .02",
        C7_charged_separates=s3["settings_separated_beyond_02"] == s3["settings"],
        C7_neutral_separates=s0["settings_separated_beyond_02"] > 0,
        charged_max_gap=s3["max_gap"],
        neutral_max_gap=s0["max_gap"],
    )

    out = dict(
        schema="ldc-v4-current-response-1",
        law="reciprocal_seam_v4",
        run="level202-r13952",
        campaign="20261213-v4-r13952-01",
        release="20261203-electric-seams-v1",
        seed=SEED,
        shot=0,
        manifest_sha256=MANIFEST,
        rer_commit=commit,
        inputs=inputs,
        archive_reads=arch.receipt(),
        windows=windows,
        description=(
            "Substrate readings, calculated on fresh copies of archived deliveries. The five-level code, its port "
            "generators and vertex turns are declared. The ancilla, current meters, analysers, charge reference, "
            "fermionic rival and tag are supplied. Counts are matched continuing records from release."
        ),
        levels=LEVELS,
        cell=dict(**scoped(DECLARED, DECLARED), adjacent_port_cosines=adjacency),
        group=dict(
            **scoped(DECLARED, DECLARED),
            order=len(elems),
            class_sizes=sizes,
            element_orders={str(k): v for k, v in sorted(orders.items())},
            involutions=len(involutions),
            centre=len(gd["centre"]),
            commutator_subgroup_order=gd["commutator"],
            binary_icosahedral=two_i,
            same_set_as_deposited_lifts=True,
            identity_permutation_elements=["I" if k == gd["ident"] else ("z" if k == kz else "other") for k in fixed],
            vertex_turn_order=[gd["order"][index[key(V[p])]] for p in range(12)],
            fifth_power_is_identity=[bool(np.allclose(np.linalg.matrix_power(V[p], 5), np.eye(5))) for p in range(12)],
            z_word=list(zword),
            z_word_loops=loops(zword),
            half_turn_word=list(piword),
            half_turn_squared_is_z=bool(np.allclose(word_matrix(V, piword + piword, 5), zmat)),
            half_turn_weak_block=rnd(elems[kpi][3:, 3:], 9),
            two_half_turns_loops=loops(piword + piword),
            five_turns_loops=loops((0,) * 5),
            deposited_identity_words=[dict(word=list(w), matrix="I" if np.allclose(u, np.eye(5)) else "z") for w, u in deposited],
            elements_commuting_with_charge=len(commuting_q),
            random_closed_words=len(random_loops),
            parity_rule_holds_on_random_closed_words=parity_rule,
            premise_i_homomorphism_error=float(hom),
        ),
        characters=dict(**scoped(DECLARED, DECLARED), classes=class_rows, frame_free=frame_free),
        subduction=dict(
            **scoped(DECLARED, DECLARED),
            open_link=(
                "The lowest continuum j holds only under premise (i) or (ii). Each premise identifies a turned frame of "
                "the cell with the rotations of the observers' effective 3+1D description. That identification is a "
                "consensus_geometry question about bearings and is open."
            ),
            premise_i_slow_frame_is_space=sub_i,
            premise_ii_fast_frame_is_space=sub_ii,
        ),
        preparation=dict(
            **scoped(ONE_OBSERVER, FOLLOW_UP, observer="B"),
            rule="v4 release on the isolated A-B contact, initial reading 0, registered sector exponential",
            by_label={str(k): {kk: rnd(vv) for kk, vv in v.items()} for k, v in prep.items()},
        ),
        candidates=results,
        cases=dict(
            **scoped(
                SHARED,
                ARCHIVED,
                observers=["A", "B"],
                note="Each booking is one joint outcome recorded in the rows of A and B: A's chart and mouths, B's "
                "charge change. Frames and charts are recomputed from the archived mouths by the declared pointed-chart rule.",
            ),
            triples=triples,
            positive_thirds=dict(
                **scoped(SHARED, ARCHIVED, observers=["A", "B"]),
                count=len(pos_rows),
                columns=["A", "B", "B_row", "B_slot", "arrival_port", "A_frame", "B_frame", "chart_recomputed", "chart_archived"],
                first_by_window=pos_first,
                distinct_B_frames=len({r[6] for r in pos_rows}),
                distinct_arrival_ports=len({r[4] for r in pos_rows}),
                rows=pos_rows,
            ),
            charts_used=chart_lifts,
            frame_invariance=dict(
                **scoped(
                    SUPPLIED,
                    SUPPLIED,
                    note="An analysis check. It compares rotation-invariant fit quantities only. Dipole directions are "
                    "in native labelling and rotate in B's pointed frame.",
                ),
                max_change_over_120_relabellings=relabel,
                max_change_over_archived_B_frames=per_case,
            ),
        ),
        controls=controls,
        exchange=exch,
        criteria=criteria,
        discriminating_checks=["marked-charge control", "C7", "archive check"],
        rubric_after_audit=dict(
            question="Spin or field representation",
            charged_lepton=dict(point=False, table="stays at 3/5"),
            neutrino=dict(point=False, table="stays at 2/5"),
            anti_down=dict(point=False, table="stays at 3/5"),
            reasons=[
                "Every reading is level 1 and follows from the declared code, evaluated on a label that the archived "
                "charge already fixes.",
                "A particle interpretation needs a demonstrated link to observer readings at 2a (Collider manual, three "
                "questions; RER docs/INTERPRETATION_AND_TERMS.md, What an experiment tests). This experiment has none.",
                "The named alternatives, a scalar -e stock and a colourless +e/3 stock, are no states of this law. The "
                "reading separates codes, not preparations.",
            ],
        ),
    )
    args.out.write_text(json.dumps(rnd(out), indent=1) + "\n")
    print(json.dumps(rnd(dict(criteria=criteria, subduction_i=sub_i["blocks"], subduction_ii=sub_ii["blocks"])), indent=1))


if __name__ == "__main__":
    main()
