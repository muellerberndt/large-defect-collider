#!/usr/bin/env python3
"""Sort every catalogued Reciprocal Seam v4 excitation class into the Standard Model
groups it remains compatible with.

A level-1 inference. The inputs are single-home records and shared records of two homes.
Stages run on every distinct label content, in exact arithmetic. Archive reads are two
bounded 65,536-row windows; everything else comes from the catalogue tallies, the
declared code and the finished family experiments.

    OPENBLAS_NUM_THREADS=1 ~/.pyenv/versions/3.13.7/bin/python -B sm_sort.py [run] [output]
"""

import argparse
import gzip
import hashlib
import json
import os
import sys
from collections import Counter, defaultdict
from fractions import Fraction as Fr
from math import comb, factorial, prod
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
V4 = HERE.parents[1]
ROOT = HERE.parents[3]
WEB = ROOT / "docs/LSS/data/reciprocal_seam_v4"
FAM = V4 / "families"
RER = Path(os.environ.get("RER") or ROOT.parent / "reverse-engineering-reality")
SOURCE = Path("/Volumes/My Passport/OPH Universes/Reciprocal Seam v4/"
              "20261213-v4-r13952-01/observations/level202-r13952")
MANIFEST = "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07"
CHARGE = [0, 1, 1, 1, 0, -3, -3]

sys.path.insert(0, str(V4))
from markers import SIZE, Window  # noqa: E402  (read-only use of the catalogue reader)
from regions import paths  # noqa: E402
from audit_sources import N  # noqa: E402


def need(ok, message):
    if not ok:
        raise SystemExit("sm_sort: " + message)


def sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while chunk := f.read(1 << 22):
            h.update(chunk)
    return h.hexdigest()


def fs(x):
    return str(Fr(x))


# ---------------------------------------------------------------- Standard Model targets
# Each target enters through the component that Q = T3 + Y fixes in its unbroken (T, Y)
# multiplet: (short name, colour irrep, T, Y, Q of the component in thirds of e).
H, Q3 = Fr(1, 2), Fr(1, 3)
TARGETS = {
    "charged leptons": ("fermion", [("e_L in (1,1/2,-1/2)", "1", H, -H, -3), ("e_R (1,0,-1)", "1", 0, -1, -3)]),
    "charged antileptons": ("fermion", [("ebar in (1,1/2,+1/2)", "1", H, H, 3), ("e^c (1,0,+1)", "1", 0, 1, 3)]),
    "neutrinos": ("fermion", [("nu in (1,1/2,-1/2)", "1", H, -H, 0), ("nubar in (1,1/2,+1/2)", "1", H, H, 0)]),
    "up": ("fermion", [("u_L in (3,1/2,1/6)", "3", H, Fr(1, 6), 2), ("u_R (3,0,2/3)", "3", 0, 2 * Q3, 2)]),
    "anti-up": ("fermion", [("ubar in (3bar,1/2,-1/6)", "3bar", H, Fr(-1, 6), -2),
                            ("u^c (3bar,0,-2/3)", "3bar", 0, -2 * Q3, -2)]),
    "down": ("fermion", [("d_L in (3,1/2,1/6)", "3", H, Fr(1, 6), -1), ("d_R (3,0,-1/3)", "3", 0, -Q3, -1)]),
    "anti-down": ("fermion", [("dbar in (3bar,1/2,-1/6)", "3bar", H, Fr(-1, 6), 1),
                              ("d^c (3bar,0,1/3)", "3bar", 0, Q3, 1)]),
    "photon": ("boson", [("W3 in (1,1,0)", "1", 1, 0, 0), ("B (1,0,0)", "1", 0, 0, 0)]),
    "gluon": ("boson", [("(8,0,0)", "8", 0, 0, 0)]),
    "W+": ("boson", [("W+ in (1,1,0)", "1", 1, 0, 3)]),
    "W-": ("boson", [("W- in (1,1,0)", "1", 1, 0, -3)]),
    "Z": ("boson", [("W3 in (1,1,0)", "1", 1, 0, 0), ("B (1,0,0)", "1", 0, 0, 0)]),
    "Higgs": ("boson", [("H in (1,1/2,+1/2)", "1", H, H, 0), ("Hconj in (1,1/2,-1/2)", "1", H, -H, 0),
                        ("H+ in (1,1/2,+1/2)", "1", H, H, 3), ("H- in (1,1/2,-1/2)", "1", H, -H, -3)]),
}
ORDER = list(TARGETS)
IRREP = {"1": (0, 0), "3": (1, 0), "3bar": (0, 1), "8": (1, 1)}
TRIALITY = {"1": 0, "3": 1, "3bar": 2, "8": 0}
for _g, (_st, _ms) in TARGETS.items():
    for _m in _ms:  # every component obeys Q = T3 + Y with |T3| <= T
        _t3 = Fr(_m[4], 3) - Fr(_m[3])
        need(abs(_t3) <= Fr(_m[2]) and (Fr(_m[2]) - _t3).denominator == 1, "component of " + _m[0])


# ---------------------------------------------------------------- colour: 3bar^{(x)k}
def syt(lam):
    cols = [sum(1 for r in lam if r > j) for j in range(lam[0])] if lam and lam[0] else []
    hooks = prod(lam[i] - j + cols[j] - i - 1 for i in range(len(lam)) for j in range(lam[i]))
    return factorial(sum(lam)) // hooks


def colour_weights(k):
    """Weight m_R dim R / 3^k of each SU(3) irrep (a,b) in 3bar^{(x)k}, from standard Young tableaux."""
    mult = Counter()
    for l1 in range(k + 1):
        for l2 in range(l1 + 1):
            l3 = k - l1 - l2
            if 0 <= l3 <= l2:
                lam = tuple(x for x in (l1, l2, l3) if x)
                mult[(l2 - l3, l1 - l2)] += syt(lam) if lam else 1  # conjugate of the 3^{(x)k} irrep
    dim = lambda a, b: (a + 1) * (b + 1) * (a + b + 2) // 2  # noqa: E731
    need(sum(m * dim(*ab) for ab, m in mult.items()) == 3 ** k, "colour dimension")
    return {ab: Fr(m * dim(*ab), 3 ** k) for ab, m in mult.items()}


# ---------------------------------------------------------------- isospin weights
def d_spin(m, T):
    top = Fr(m, 2) - T
    if top < 0 or top.denominator != 1:
        return 0
    t = int(top)
    return comb(m, t) - (comb(m, t - 1) if t >= 1 else 0)


def w_iso(m, up, T):
    """Weight of total isospin T in a product of m sharp doublet labels, up of them upper."""
    M = Fr(up) - Fr(m, 2)
    if T < abs(M) or (T - M).denominator != 1:
        return Fr(0)
    return Fr(d_spin(m, T), comb(m, up))


# ---------------------------------------------------------------- binary icosahedral group 2I
class Q5:
    """a + b*sqrt(5) with rational a, b."""
    __slots__ = ("a", "b")

    def __init__(self, a, b=0):
        self.a, self.b = Fr(a), Fr(b)

    def __add__(s, o):
        return Q5(s.a + o.a, s.b + o.b)

    def __sub__(s, o):
        return Q5(s.a - o.a, s.b - o.b)

    def __mul__(s, o):
        return Q5(s.a * o.a + 5 * s.b * o.b, s.a * o.b + s.b * o.a)

    def sigma(s):
        return Q5(s.a, -s.b)

    def __eq__(s, o):
        return s.a == o.a and s.b == o.b


PHI = Q5(Fr(1, 2), Fr(1, 2))
ONE, ZERO = Q5(1), Q5(0)
# Conjugacy classes by quaternion half-angle: 0, pi, pi/2, pi/3, 2pi/3, pi/5, 3pi/5, 2pi/5, 4pi/5.
SIZES = [1, 1, 30, 20, 20, 12, 12, 12, 12]
CHI2 = [Q5(2), Q5(-2), ZERO, Q5(1), Q5(-1), PHI, ONE - PHI, PHI - ONE, ZERO - PHI]


def spin_chars(n2):
    """Characters of spin j = n2/2 restricted to 2I, by 2 (x) V_j = V_{j+1/2} + V_{j-1/2}."""
    chi = [[ONE] * 9, CHI2]
    for _ in range(2, n2 + 1):
        chi.append([CHI2[c] * chi[-1][c] - chi[-2][c] for c in range(9)])
    return chi[n2]


IRREPS_2I = {
    "1": spin_chars(0), "2": spin_chars(1), "3": spin_chars(2), "4": spin_chars(3),
    "5": spin_chars(4), "6": spin_chars(5),
}
IRREPS_2I["2'"] = [x.sigma() for x in IRREPS_2I["2"]]
IRREPS_2I["3'"] = [x.sigma() for x in IRREPS_2I["3"]]
IRREPS_2I["4'"] = [x * y for x, y in zip(IRREPS_2I["2"], IRREPS_2I["2'"])]
NAMES_2I = ["1", "2", "2'", "3", "3'", "4", "4'", "5", "6"]


def inner(x, y):
    t = ZERO
    for c in range(9):
        t = t + Q5(SIZES[c]) * x[c] * y[c]
    return Q5(t.a / 120, t.b / 120)


for _p in NAMES_2I:
    for _q in NAMES_2I:
        need(inner(IRREPS_2I[_p], IRREPS_2I[_q]) == Q5(int(_p == _q)), "2I orthonormality")


def content_2i(colour, weak, k, w):
    chi = [ONE] * 9
    for _ in range(k):
        chi = [a * b for a, b in zip(chi, IRREPS_2I[colour])]
    for _ in range(w):
        chi = [a * b for a, b in zip(chi, IRREPS_2I[weak])]
    out = {}
    for name in NAMES_2I:
        m = inner(chi, IRREPS_2I[name])
        need(m.b == 0 and m.a.denominator == 1 and m.a >= 0, "2I multiplicity")
        if m.a:
            out[name] = int(m.a)
    return out




# ---------------------------------------------------------------- stages for one label content
STATUS = "after its audit"
LEVEL_REASON_D = ("C1 and C2 compare internal quantum numbers of the declared code with Standard Model multiplets, "
                  "level 1 against level 1. Spin and statistics belong to the observers' effective field description "
                  "(2a), and a substrate exchange sign does not fix them. D therefore flags and removes no target.")
FIELD_E = ("photon_field (%s): on the 2+1 chart the face field is gapless under both declared readers (B2: mean "
           "intercepts +0.002 and +0.011 rad per count). Its long-wave speed is 0.513-0.522 faces per count by "
           "eigenvalues and effective medium. Its isotropy is reader-dependent and not established. It carries one "
           "transverse channel per wavevector at level 1 (A3, b = 1.22 near the edge of its window). The "
           "polarization count of the effective 3+1D field is untested." % STATUS)


def stages(c):
    """c: k colour singles, u uppers, l lowers, d doubles, v vacancies, s strict pairs inside."""
    k, u, l, d, v, s = (c[x] for x in "kuldvs")
    field = c.get("field", False)
    q3 = k - 3 * l - 3 * d
    n_w = u + l + 2 * d
    Y = Fr(k, 3) - Fr(n_w, 2)
    T3 = Fr(u - l, 2)
    sign = (-1) ** n_w
    out = dict(charge_thirds=q3, weak_labels=n_w, colour_singles=k, hypercharge=fs(Y), T3=fs(T3), z_sign=sign)
    alive = {}
    for g in ORDER:
        ms = [list(m[:4]) for m in TARGETS[g][1] if m[4] == q3]
        if ms:
            alive[g] = ms
    out["A"] = dict(survivors=sorted(alive, key=ORDER.index), left={}, no_sm_group=not alive)
    cw = colour_weights(k)
    rem = {}
    for g, ms in list(alive.items()):
        keep = [m + [cw[IRREP[m[1]]]] for m in ms if cw.get(IRREP[m[1]])]
        if keep:
            alive[g] = keep
        else:
            rem[g] = "colour irrep absent from 3bar^%d" % k
            alive.pop(g)
    out["B"] = dict(colour_weights={"(%d,%d)" % ab: fs(w) for ab, w in sorted(cw.items())},
                    survivors=sorted(alive, key=ORDER.index), left=rem,
                    basis="declared code and declared preparation" if not field else
                    "declared: the face field carries no colour label")
    rem = {}
    for g, ms in list(alive.items()):
        keep = [m for m in ms if (-1) ** int(2 * m[2]) == sign]
        if keep:
            alive[g] = keep
        else:
            rem[g] = "SU(2)_L centre sign %+d of its multiplets differs from the z sign %+d" % (-sign, sign)
            alive.pop(g)
    out["C1"] = dict(class_sign=sign, survivors=sorted(alive, key=ORDER.index), left=rem,
                     basis="declared code: sign of the centre element z = diag(1,1,1,-1,-1), -1 on weak members, "
                           "+1 on colour members; not a measured rotation" if not field else
                     "declared: z acts on labels and the face field carries none",
                     implied_by_C2=True)
    rem = {}
    for g, ms in list(alive.items()):
        keep = [m for m in ms if Fr(m[3]) == Y and abs(T3) <= Fr(m[2]) and (Fr(m[2]) - T3).denominator == 1]
        if keep:
            alive[g] = keep
        else:
            rem[g] = "no multiplet with Y = %s and T3 = %s" % (fs(Y), fs(T3))
            alive.pop(g)
    matched = {}
    z6_class = Fr(2 * k % 3, 3) + Fr(n_w, 2) + Y
    for g, ms in alive.items():
        rows = []
        for name, R, T, Ym, wb in ms:
            T = Fr(T)
            z6 = Fr(TRIALITY[R], 3) + T + Fr(Ym)
            wt_sharp = None if field else w_iso(u + l, u, T)
            wt_conn = None if field else w_iso(u + l - 2 * s, u - s, T)
            rows.append(dict(multiplet=name, colour=R, T=fs(T), Y=fs(Ym), T3=fs(T3), w_B=fs(wb),
                             w_T_sharp=None if wt_sharp is None else fs(wt_sharp),
                             w_T_connected=None if wt_conn is None else fs(wt_conn),
                             w_sharp=None if wt_sharp is None else fs(wb * wt_sharp),
                             w_connected=None if wt_conn is None else fs(wb * wt_conn),
                             z6_phase_integer=z6.denominator == 1))
        matched[g] = rows
    out["C2"] = dict(hypercharge=fs(Y), T3=fs(T3), survivors=sorted(alive, key=ORDER.index), left=rem,
                     matched=matched, z6_class_phase=fs(z6_class),
                     basis="declared port-service mean diag(1/3,1/3,1/3,-1/2,-1/2), identified with the hypercharge"
                     if not field else "declared: no label content; isospin not read")
    if field:
        out["2I"] = "not computed: the face field carries no label of the five-level code"
    else:
        free_conn = u + l - 2 * s
        out["2I"] = dict(
            level="1, declared code: character content under the cell's binary icosahedral group; "
                  "not spatial spin and not a measured rotation",
            premise_i_slow_frame_colour_3_weak_2p=dict(sharp=content_2i("3", "2'", k, u + l),
                                                       connected=content_2i("3", "2'", k, free_conn)),
            premise_ii_fast_frame_colour_3p_weak_2=dict(sharp=content_2i("3'", "2", k, u + l),
                                                        connected=content_2i("3'", "2", k, free_conn)),
            removes="none")
    fermions = [g for g in ORDER if g in alive and TARGETS[g][0] == "fermion"]
    out["D"] = dict(declared_exchange_sign=None if field else 1,
                    declared=None if field else "identical labels exchange symmetrically (v4 SPEC.md: identical "
                                                "labels have no distinguishable exchange)",
                    flagged=[] if field else fermions,
                    flag="Standard Model fermion: identical copies exchange antisymmetrically, while the declared "
                         "exchange of identical labels is symmetric" if fermions and not field else None,
                    level_reason=None if field else LEVEL_REASON_D,
                    removes="none")
    e = {}
    if field:
        for g in ("Z", "Higgs"):
            if g in alive:
                e[g] = ("leaves on this reader: photon_field (%s) reads the face field gapless under both declared "
                        "readers (B2), and the Standard Model %s is a gapped field" % (STATUS, g))
                alive.pop(g)
                matched.pop(g, None)
    bosons = [g for g in ORDER if g in alive and TARGETS[g][0] == "boson"]
    out["E"] = dict(run=FIELD_E if field else ("no field test was run on this aperture" if bosons
                                               else "no boson target remains"),
                    left=e, survivors=sorted(alive, key=ORDER.index))
    out["survivors"] = sorted(alive, key=ORDER.index)
    # Two targets share a channel when they keep multiplets with the same (colour, T, Y).
    pairs = []
    names = out["survivors"]
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            ka = {(r["colour"], r["T"], r["Y"]) for r in matched[a]}
            kb = {(r["colour"], r["T"], r["Y"]) for r in matched[b]}
            if ka & kb:
                pairs.append([a, b])
    out["shared_channels"] = pairs
    nxt = []
    if fermions and not field:
        mixed = [p for p in pairs if TARGETS[p[0]][0] != TARGETS[p[1]][0]]
        what = "; ".join("%s from %s" % tuple(p) for p in mixed) if mixed else \
            "%s from a boson with the same quantum numbers" % " and ".join(fermions)
        nxt.append(dict(reading="exchange half: two identical copies of the class compared by named observers",
                        separates=what, level="2a", scope="several observers"))
        nxt.append(dict(reading="rotation half: a copy compared by named observers before and after a full turn "
                                "of their own frame", separates=what, level="2a", scope="several observers"))
    if not field:
        colour_low = [g for g in out["survivors"] if any(Fr(r["w_B"]) < 1 for r in matched[g])]
        if colour_low:
            octet = "gluon" in out["survivors"] and any(g in out["survivors"] for g in ("photon", "Z"))
            nxt.append(dict(reading="colour channel of the members against an untreated copy (colour_symmetry)",
                            separates="gluon from photon and Z" if octet else "no target",
                            reads="the weight of the matched colour irrep", level="1",
                            scope="several observers"))
    if field and alive:
        nxt.append(dict(reading="polarization count in 3+1D and single-quantum counting at listeners",
                        separates="photon from a classical wave and from a one-polarization field", level="2a",
                        scope="several observers (listeners compared)"))
    if not field and any(g in alive for g in ("photon", "Z", "gluon")):
        nxt.append(dict(reading="field listeners around this aperture",
                        separates="photon, Z and gluon among themselves and from the matter content",
                        level="2a", scope="one observer per listener"))
        nxt.append(dict(reading="dispersion of the face field around this aperture",
                        separates="a gapless from a gapped field", level="1", scope="no observer"))
    out["next"] = nxt
    return out


# ---------------------------------------------------------------- inputs
LOADED = {
    "source/manifest.json": "hash check",
    "source/material/summary.json": "hashed only",
    "source/material/electric-summary.json": "loaded: charge table",
    "catalogue/information.json": "loaded: stock tables, booked-pair route and charge-pair tables",
    "catalogue/census.json": "loaded: repairs, moving repairs, coverage",
    "catalogue/collective.json": "loaded: group census, index, topology histograms",
    "catalogue/weak-sums.json": "loaded: neighbourhoods of one and two repairs",
    "catalogue/regions.json": "loaded: window hashes and path patterns",
    "catalogue/markers.json": "loaded: window hashes",
    "catalogue/eligible.json": "loaded: sharp triples H-A-B",
    "catalogue/directory.json": "loaded: number of seam-footprint classes, which the sort cannot key",
    "catalogue/bosons.json": "hashed only: no test from it is applied to any class",
    "families/colour_symmetry/colour_symmetry.json": "loaded: colour weights for two and three singles",
    "families/current_response/current_response.json": "loaded: characters and subduction premises",
    "families/photon_field/photon_field.json": "loaded: gapless criterion on both declared readers",
    "families/weak_currents/weak_currents.json": "hashed only: values cited in prose",
    "families/group_release/group_release.json": "hashed only: not used by any stage",
}


def load_inputs(run):
    need(sha(run / "manifest.json") == MANIFEST, "manifest hash")
    files = {
        "source/manifest.json": run / "manifest.json",
        "source/material/summary.json": run / "material/summary.json",
        "source/material/electric-summary.json": run / "material/electric-summary.json",
    }
    for name in ("information", "census", "collective", "weak-sums", "regions", "markers", "bosons", "eligible",
                 "directory"):
        files["catalogue/%s.json" % name] = WEB / ("%s.json" % name)
    for fam in ("colour_symmetry", "group_release", "current_response", "weak_currents", "photon_field"):
        files["families/%s/%s.json" % (fam, fam)] = FAM / fam / ("%s.json" % fam)
    for rel in ("reciprocal_seam_v4/SPEC.md", "reciprocal_seam_v4/CELL.md", "reciprocal_seam_v4/CHARTS.md",
                "reciprocal_seam_v4/GAUGE.md", "reciprocal_seam_v4/dynamics.py", "reciprocal_seam/SPEC.md",
                "reciprocal_seam/electric.py"):
        files["rer/model/candidate_laws/" + rel] = RER / "model/candidate_laws" / rel
    for rel in ("markers.py", "regions.py", "audit_sources.py", "compact.py"):
        files["collider/science/reciprocal_seam_v4/" + rel] = V4 / rel
    files["sm_sort/sm_sort.py"] = Path(__file__).resolve()
    digests = {k: sha(p) for k, p in sorted(files.items())}
    load = lambda k: json.loads(files[k].read_bytes())  # noqa: E731
    return digests, load


def describe(c):
    words = [("k", "colour single", "colour singles"), ("u", "upper", "uppers"), ("l", "lower", "lowers"),
             ("d", "double", "doubles"), ("v", "vacancy", "vacancies")]
    return ", ".join("%d %s" % (c.get(x, 0), one if c.get(x, 0) == 1 else many)
                     for x, one, many in words if c.get(x, 0))


def method_text():
    note = (HERE / "NOTE.md").read_text()
    i, j = note.index("\n## Method\n"), note.index("\n## Results\n")
    return note[i + 1:j]


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("run", type=Path, nargs="?", default=SOURCE)
    ap.add_argument("output", type=Path, nargs="?", default=HERE / "sm_sort.json")
    a = ap.parse_args()
    run = a.run
    digests, load = load_inputs(run)
    es = load("source/material/electric-summary.json")
    need(es["charge_thirds"] == CHARGE, "charge table")
    info = {c["id"]: c for c in load("catalogue/information.json")["comparisons"]}
    census = load("catalogue/census.json")
    coll = load("catalogue/collective.json")
    sums = load("catalogue/weak-sums.json")
    regions = load("catalogue/regions.json")
    marks = load("catalogue/markers.json")
    eligible = load("catalogue/eligible.json")
    directory = load("catalogue/directory.json")
    for doc in (census, coll, sums, regions, marks, eligible, directory):
        need(doc["manifest_sha256"] == MANIFEST, "catalogue manifest")
    footprint_classes = len(directory["classes"])
    need(all(not ({"k", "u", "l", "d", "v", "content", "labels"} & set(x)) for x in directory["classes"]),
         "footprint classes carry no label content")
    cs = load("families/colour_symmetry/colour_symmetry.json")
    cr = load("families/current_response/current_response.json")
    pf = load("families/photon_field/photon_field.json")

    # Family values that the stages cite.
    w2, w3 = colour_weights(2), colour_weights(3)
    aw = cs["archived_weights"]
    need(abs(float(w2[(1, 0)]) - aw["pair"]["antisymmetric"]) < 1e-12
         and abs(float(w2[(0, 2)]) - aw["pair"]["symmetric"]) < 1e-12
         and abs(float(w3[(0, 0)]) - aw["triple"]["sign"]) < 1e-12
         and abs(float(w3[(1, 1)]) - aw["triple"]["mixed"]) < 1e-12
         and abs(float(w3[(0, 3)]) - aw["triple"]["symmetric"]) < 1e-12, "colour_symmetry weights")
    ff = cr["characters"]["frame_free"]
    fl = lambda x: float(x.a) + float(x.b) * 5 ** 0.5  # noqa: E731
    need(abs(fl(IRREPS_2I["3"][4]) - ff["chi_order3"]["colour"]) < 1e-9
         and abs(fl(IRREPS_2I["2"][4]) - ff["chi_order3"]["weak"]) < 1e-9
         and abs(fl(IRREPS_2I["3"][2]) - ff["chi_order4"]["colour"]) < 1e-9
         and abs(fl(IRREPS_2I["2"][2]) - ff["chi_order4"]["weak"]) < 1e-9
         and abs(fl(IRREPS_2I["3"][1]) - ff["chi_minus_one"]["colour"]) < 1e-9
         and abs(fl(IRREPS_2I["2"][1]) - ff["chi_minus_one"]["weak"]) < 1e-9, "current_response characters")
    sub = cr["subduction"]
    need(sub["premise_i_slow_frame_is_space"]["blocks"] == {"colour": {"3": 1}, "weak": {"2'": 1}, "vacancy": {"1": 1}}
         and sub["premise_ii_fast_frame_is_space"]["blocks"]
         == {"colour": {"3'": 1}, "weak": {"2": 1}, "vacancy": {"1": 1}},
         "current_response blocks")
    lowest_j = {k: fs(Fr(v).limit_denominator(2)) for k, v in sub["premise_i_slow_frame_is_space"]["lowest_j"].items()}
    crit = pf["criteria"]
    need(crit["B2_gapless"] is True and crit["B2_gapless_fft_peak_declared"] is True,
         "photon_field: gapless under both declared readers")

    classes = []

    def add(family, name, content, count, **extra):
        c = None
        if content is not None:
            c = dict(k=0, u=0, l=0, d=0, v=0, s=0)
            c.update(content)
        classes.append(dict(family=family, name=name, content=c, count=count, **extra))

    # 1 Stocks.
    sc = info["settled_charge"]
    need(sc["x_labels"] == ["vacancy", "single", "double"] and sc["y_labels"] == ["-3", "0", "1"], "stock labels")
    (v0, vac, v1), (lower, upper, colour), (dbl, d0, d1) = sc["counts"]
    need(v0 == v1 == d0 == d1 == 0, "stock table has a forbidden cell")
    ic = info["initial_charge"]["counts"]
    held_lower, held_upper, held_colour = ic[1]
    lr = info["load_repair"]["counts"]
    born = lr[0][1] + lr[2][1]
    need(born == census["coverage"]["core_strict_halves"] == (lower - held_lower) + (upper - held_upper)
         and colour == held_colour, "held and repair-born singles")
    reporting = sc["n"]
    need(reporting == census["reporting"] == vac + lower + upper + colour + dbl, "reporting core")
    home = "each home holds its own settled charge and load; a tally needs every home's record compared"
    add("1 stocks", "colour single", dict(k=1), colour, sub_counts=dict(held=held_colour, repair_born=0),
        who_could_tally=home)
    add("1 stocks", "upper", dict(u=1), upper, sub_counts=dict(held=held_upper, repair_born=upper - held_upper),
        who_could_tally=home)
    add("1 stocks", "lower", dict(l=1), lower, sub_counts=dict(held=held_lower, repair_born=lower - held_lower),
        who_could_tally=home)
    add("1 stocks", "double", dict(d=1), dbl, sub_counts=dict(held=dbl, repair_born=0), who_could_tally=home)
    add("1 stocks", "vacancy (reference)", dict(v=1), vac, reference=True, who_could_tally=home)

    # 2 Strict repairs, 3 linked pairs.
    cc = coll["census"]
    repairs = census["primary"]["strict"]
    need(repairs == cc["repairs"] == sum(cc["degrees"]), "repairs")
    pair_home = "the two homes of each repair share its record; a tally needs every repair's record compared"
    add("2 strict repairs", "strict repair", dict(u=1, l=1, s=1), repairs,
        sub_counts=dict(no_bridge=cc["degrees"][0], with_bridge=repairs - cc["degrees"][0],
                        nonzero_charge_change_on_the_strict_contact=census["primary"]["moving"],
                        zero_charge_change=repairs - census["primary"]["moving"]),
        who_could_tally=pair_home)
    sizes = {int(n): c for n, c in cc["sizes"].items()}
    need(sum(sizes.values()) == cc["groups"] and sum(n * c for n, c in sizes.items()) == cc["grouped_repairs"]
         == repairs - cc["degrees"][0], "group census")
    add("3 linked pairs", "two linked repairs", dict(u=2, l=2, s=2), sizes[2],
        who_could_tally="the homes of each pair share the repair and bridge records; nobody holds the count")

    # 4 Groups of 3..8: decode the record files.
    rec = np.dtype([("row", "<u4"), ("offset", "<u4"), ("slot", "u1"), ("repairs", "u1"), ("bridges", "u1"),
                    ("flags", "u1"), ("topology", "<u2"), ("pattern", "<u2"), ("charge", "i1"), ("observers", "u1"),
                    ("vacant", "u1"), ("held", "u1"), ("abstained", "u1"), ("writes", "u1"), ("booked", "u1"),
                    ("footprints", "u1")])
    parts = []
    for entry in coll["index"]["groups"]:
        p = WEB / entry["path"]
        raw = p.read_bytes()
        need(hashlib.sha256(raw).hexdigest() == entry["sha256"], "group file hash " + entry["path"])
        blob = gzip.decompress(raw)
        need(blob[:4] == b"LDCG", "group magic")
        _, count, homes = np.frombuffer(blob[4:16], "<u4").tolist()
        need(count == entry["count"] and homes == entry["homes"], "group header")
        parts.append(np.frombuffer(blob[16:16 + 24 * count], rec))
    g = np.concatenate(parts)
    digests["catalogue/collective/groups-*.bin.gz (18 files, hashes from the index)"] = hashlib.sha256(
        "".join(e["sha256"] for e in coll["index"]["groups"]).encode()).hexdigest()
    n_rep = g["repairs"].astype(int)
    cyc = g["bridges"].astype(int) - n_rep + 1
    open_ = (g["flags"] & 3) != 0
    need(len(g) == sum(c for n, c in sizes.items() if n >= 3) == cc["larger"], "larger groups")
    need(int(open_.sum()) == sum(t["open"] for t in coll["topologies"] if t["repairs"] >= 3), "open groups")
    for n in range(3, 9):
        m = n_rep == n
        need(int(m.sum()) == sizes[n], "size %d" % n)
        add("4 groups", "group of %d linked repairs" % n, dict(u=n, l=n, s=n), sizes[n],
            sub_counts=dict(open=int(open_[m].sum()), cycles={str(c): int(x) for c, x in
                                                               sorted(Counter(cyc[m].tolist()).items())}),
            who_could_tally="the member homes share the repair and bridge records; nobody holds the count")
    topo = Counter()
    for t in coll["topologies"]:
        for q, x in t["charge"].items():
            topo[(t["repairs"], int(q))] += x
    mine = Counter(zip(n_rep.tolist(), g["charge"].astype(int).tolist()))
    need(topo == mine, "neighbourhood charges against the topology histograms")

    # 5 Regional groups from the two windows.
    regional = defaultdict(lambda: dict(paths=Counter(), sets=set()))
    window_tables = []
    lab = {1: "k", 0: "u", -3: "l"}
    path_count = Counter()
    for i, start in enumerate((0, N - SIZE)):
        w = Window(run, start)
        hashes = {k: hashlib.sha256(b.tobytes()).hexdigest() for k, b in w.buffers.items()}
        need(hashes == marks["windows"][i]["input_sha256"] == regions["windows"][i]["input_sha256"]
             and marks["windows"][i]["first_row"] == regions["windows"][i]["first_row"] == start, "window inputs")
        core = w.core == 1
        joint = Counter(zip(w.r[core, 1].tolist(), w.e[core, 6].tolist()))
        need(set(joint) <= {(0, 0), (1, 1), (1, 0), (1, -3), (2, -3)}, "window load and charge")
        issuers = core & (w.r[:, 22] == 1)
        kinds = Counter(zip(w.r[issuers, 2].tolist(), w.r[issuers, 1].tolist()))
        need(set(kinds) <= {(1, 1), (2, 1)}, "issuers are held singles or formed halves")
        window_tables.append(dict(first_row=start, core_homes=int(core.sum()),
                                  settled_load_and_charge={"%d,%d" % key: x for key, x in sorted(joint.items())},
                                  issuers_by_status_and_load={"%d,%d" % key: x for key, x in sorted(kinds.items())}))
        q = w.e[:, 6].astype(int)
        hist = Counter()
        for _, homes in paths(w):
            hrow, a_, b_, c_, *more = homes
            need(w.r[a_, 1] == 1, "A is a single")
            pat = tuple(q[homes[1:]].tolist())
            hist[pat] += 1
            path_count[len(pat)] += 1
            subsets = [("B,C", [b_, c_]), ("A,B", [a_, b_]), ("A,B,C", [a_, b_, c_])] if not more else \
                [("B,C,D", [b_, c_, more[0]]), ("A,B,C,D", [a_, b_, c_, more[0]])]
            for name, members in subsets:
                labels = Counter(lab[int(q[j])] for j in members)
                key = (name, tuple(labels[x] for x in "kul"))
                regional[key]["paths"][",".join(str(int(q[j])) for j in members)] += 1
                regional[key]["sets"].add(tuple(sorted(start + int(j) for j in members)))
        want = {tuple(p["charges"]): p["count"] for p in regions["windows"][i]["observed"]["patterns"]}
        need(dict(hist) == want, "regional patterns against regions.json")
    for (name, (k, u, l)), x in sorted(regional.items()):
        add("5 regional groups", "%s: %s" % (name, describe(dict(k=k, u=u, l=l))),
            dict(k=k, u=u, l=l), sum(x["paths"].values(), 0),
            unit="subset readings of paths", distinct_member_sets=len(x["sets"]),
            sub_counts=dict(ordered_patterns=dict(sorted(x["paths"].items()))),
            who_could_tally="the members hold their own charges and adjacent members share quiet contacts; "
                            "nobody holds the count")

    # 6 Neighbourhood apertures.
    def splits(total, q_rest):
        return [(k, u, l) for k in range(total + 1) for l in range(total + 1 - k)
                for u in [total - k - l] if k - 3 * l == q_rest]

    for idx, (strict, singles, vacancies) in enumerate(((1, 3, 1), (2, 6, 0))):
        reg = sums["regions"][idx]
        need(reg["strict"] == strict, "weak-sums order")
        fam = "6a neighbourhoods of one repair" if strict == 1 else "6b neighbourhoods of two linked repairs"
        outside = Counter()
        for qs, x in sorted(reg["observed"].items(), key=lambda t: int(t[0])):
            qv = int(qs)
            if -3 <= qv <= 3:
                sol = splits(singles, qv + 3 * strict)
                need(len(sol) == 1, "unique split")
                k, u, l = sol[0]
                add(fam, "%d repair(s), Q=%d: %s held, %d vacant neighbours"
                    % (strict, qv, describe(dict(k=k, u=u, l=l)) or "no", vacancies),
                    dict(k=k, u=u + strict, l=l + strict, v=vacancies, s=strict), x,
                    who_could_tally="the repair homes and their neighbours each hold one record; "
                                    "nobody holds the count")
            else:
                outside[qv] += x
        add(fam, "%d repair(s), charge outside -3..+3" % strict, None, sum(outside.values()),
            sub_counts={str(k): x for k, x in sorted(outside.items())}, charge_only=True,
            who_could_tally="nobody holds the count")
    q_all = g["charge"].astype(int)
    for n in range(3, 9):
        m = n_rep == n
        unread = m & (q_all == -128)
        inside = m & (q_all >= -3) & (q_all <= 3)
        outside = m & ~unread & ~inside
        cont = Counter()
        for r in g[inside]:
            nn, qv, obs, vac_ = int(r["repairs"]), int(r["charge"]), int(r["observers"]), int(r["vacant"])
            need(vac_ != 255, "vacant count read")
            k = qv + 3 * nn
            u_out = obs - k - vac_
            cyc_r = int(r["bridges"]) - nn + 1
            need(k >= 0 and u_out >= 0 and obs <= 2 * nn + 2 - 2 * cyc_r, "neighbourhood content bound")
            cont[(k, u_out, vac_)] += 1
        for (k, u_out, vac_), x in sorted(cont.items()):
            add("6c group neighbourhoods", "%d repairs + neighbours, Q=%d: %d colour, %d upper, %d vacant neighbours"
                % (n, k - 3 * n, k, u_out, vac_),
                dict(k=k, u=n + u_out, l=n, v=vac_, s=n), x,
                who_could_tally="the members and their neighbours each hold one record; nobody holds the count")
        add("6c group neighbourhoods", "%d repairs + neighbours, charge outside -3..+3" % n, None, int(outside.sum()),
            charge_only=True, who_could_tally="nobody holds the count")
        add("6c group neighbourhoods", "%d repairs + neighbours, unread" % n, None, int(unread.sum()),
            unread=True, who_could_tally="no observer: a member contact leaves the reporting core")

    # 7 Field lead.
    add("7 field lead", "face-field lead of a moving repair", dict(field=True), None,
        sources=census["primary"]["moving"],
        who_could_tally="listeners each read their own seam fluxes; nobody holds a count of field leads")

    # 8 Booked pairs by route and settled-charge cell (information.json route_0 and charge_pair_0).
    rt, cp = info["route_0"], info["charge_pair_0"]
    routes = ["formed_to_partner", "formed_to_third", "held_to_held", "held_to_nonsingle"]
    need(rt["x_labels"] == routes and rt["y_labels"] == cp["y_labels"] == ["-4", "-3", "-1", "0", "1", "3", "4"],
         "booked-pair labels")
    need(sum(map(sum, rt["counts"])) == sum(map(sum, cp["counts"])) == census["booked"]["total"], "booked total")
    charge = {"colour": 1, "upper": 0, "lower": -3, "vacancy": 0, "double": -3}
    issuer = {"formed_to_partner": ["upper", "lower"], "formed_to_third": ["upper", "lower"],
              "held_to_held": ["colour", "upper", "lower"], "held_to_nonsingle": ["colour", "upper", "lower"]}
    receiver = {"formed_to_partner": ["partner"], "formed_to_third": ["colour", "upper", "lower", "vacancy", "double"],
                "held_to_held": ["colour", "upper", "lower"], "held_to_nonsingle": ["vacancy", "double"]}
    key_of = {"colour": "k", "upper": "u", "lower": "l", "vacancy": "v", "double": "d"}
    pair_cells = {(lab_.split(",")[0], lab_.split(",")[1]): dict(zip(cp["y_labels"], row))
                  for lab_, row in zip(cp["x_labels"], cp["counts"])}
    booked_unresolved = 0
    for route, row in zip(routes, rt["counts"]):
        for ts, x in zip(rt["y_labels"], row):
            if not x:
                continue
            t = int(ts)
            options = []
            for i_ in issuer[route]:
                for r_ in receiver[route]:
                    if r_ == "partner":
                        r_ = "lower" if i_ == "upper" else "upper"
                        cont = dict(u=1, l=1, s=1)
                    else:
                        cont = Counter({key_of[i_]: 1})
                        cont[key_of[r_]] += 1
                        cont = dict(cont)
                    if charge[r_] - charge[i_] == t and cont not in [o[0] for o in options]:
                        options.append((cont, "%s to %s" % (i_, r_)))
            need(options, "booked cell without a label pair")
            base = dict(route=route, transfer_thirds=t,
                        who_could_tally="issuer and receiver share each booking record; nobody holds the count")
            if len(options) == 1:
                add("8 booked pairs", "%s, transfer %+d: %s" % (route, t, describe(options[0][0])), options[0][0], x,
                    pairs=options[0][1], **base)
                continue
            if route == "held_to_held" and t == 0:
                both = pair_cells[("1", "1")]["0"]
                need(all(not ("colour" in issuer[r_] and "colour" in receiver[r_]) for r_ in routes
                         if r_ != "held_to_held") and both <= x,
                     "colour-to-colour pairs occur only between held singles")
                add("8 booked pairs", "%s, transfer +0: %s" % (route, describe(dict(k=2))), dict(k=2), both,
                    pairs="colour to colour", split_by="charge_pair_0 cell (1,1)", **base)
                x -= both
                options = [o for o in options if o[0] != dict(k=2)]
            booked_unresolved += x
            add("8 booked pairs", "%s, transfer %+d: unresolved between %s" % (
                route, t, " or ".join(describe(o[0]) for o in options)), None, x,
                possible=[o[0] for o in options], pairs=" or ".join(o[1] for o in options), unresolved=True, **base)

    # 9 Sharp triples H-A-B (eligible.json): A a formed issuer, H its partner, B the receiver of A's booking.
    ec = eligible["counts"]
    need(ec["formed_core_issuers"] == ec["core_original_partner"] + ec["third_with_H_outside"] + ec["all_three_core"]
         + ec["outside_receiver"], "eligible partition")
    need(ec["settled_B_0"] + ec["settled_B_1"] + ec["settled_B_2"] == ec["all_three_core"], "receiver loads")
    third = dict(zip(rt["y_labels"], rt["counts"][1]))
    need(sum(third.values()) == ec["all_three_core"] + ec["third_with_H_outside"] == census["booked"]["formed_third"],
         "formed_to_third total")
    colour_b = third["1"] + third["4"]
    h_out = ec["third_with_H_outside"]
    trip = "H and A share the repair record and A and B the booking record; nobody holds the count"
    add("9 sharp triples", "H-A-B, B a colour single", dict(k=1, u=1, l=1, s=1), colour_b - h_out,
        count_range=[colour_b - h_out, colour_b], sub_counts=dict(A_upper=third["1"], A_lower=third["4"]),
        count_note="bookings with A and B in the core number %d; at most %d of them have H outside the core"
                   % (colour_b, h_out), who_could_tally=trip)
    add("9 sharp triples", "H-A-B, B a vacancy", dict(u=1, l=1, v=1, s=1), ec["settled_B_0"], who_could_tally=trip)
    add("9 sharp triples", "H-A-B, B a double", dict(u=1, l=1, d=1, s=1), ec["settled_B_2"], who_could_tally=trip)
    ul = ec["settled_B_1"] - colour_b
    add("9 sharp triples", "H-A-B, B an upper or a lower: unresolved", None, ul, count_range=[ul, ul + h_out],
        possible=[dict(u=2, l=1, s=1), dict(u=1, l=2, s=1)], unresolved=True, who_could_tally=trip)

    # Stages, once per distinct content. Identifiers: the contents of families 1-7 first, in key order.
    def full(cont):
        c = dict(k=0, u=0, l=0, d=0, v=0, s=0)
        c.update(cont)
        return json.dumps(c, sort_keys=True)

    first, later = set(), set()
    for c in classes:
        if c.get("reference") or c.get("charge_only") or c.get("unread"):
            continue
        keys = [json.dumps(c["content"], sort_keys=True)] if c["content"] else [full(p) for p in c["possible"]]
        (first if c["family"][0] in "1234567" else later).update(keys)
    ordered = sorted(first) + sorted(later - first)
    contents = {"c%03d" % i: dict(content=json.loads(key), **stages(json.loads(key))) for i, key in enumerate(ordered)}
    back = {key: "c%03d" % i for i, key in enumerate(ordered)}
    for c in classes:
        if c.get("unresolved"):
            ids = [back[full(p)] for p in c.pop("possible")]
            c["contents_possible"] = ids
            c["content_id"] = None
            c["survivors"] = []
            c["possible_survivors"] = sorted({x for i in ids for x in contents[i]["survivors"]}, key=ORDER.index)
            c["sort"] = ("unresolved: the catalogue tables do not fix the content of this cell; "
                         + "; ".join("%s keeps %s" % (i, ", ".join(contents[i]["survivors"]) or "no SM group")
                                     for i in ids))
        elif c.get("reference"):
            c["survivors"] = []
            c["sort"] = "reference: the vacancy is the vacuum of the one dictionary and no excitation"
        elif c.get("unread"):
            c["survivors"] = []
            c["sort"] = "unread: no stage applies"
        elif c.get("charge_only"):
            c["survivors"] = []
            c["sort"] = "no SM group at A: charge outside -3..+3"
        else:
            c["content_id"] = back[json.dumps(c["content"], sort_keys=True)]
            st = contents[c["content_id"]]
            c["survivors"] = st["survivors"]
            c["charge_thirds"] = st["charge_thirds"]
        c["tally_made_by_an_observer"] = False
        c["content"] = {k: v for k, v in c["content"].items() if v} if c["content"] else None

    # Summary per family and per target.
    units = {"1 stocks": "homes", "2 strict repairs": "repairs", "3 linked pairs": "linked pairs",
             "4 groups": "groups",
             "5 regional groups": "subset readings of paths (a path of three members gives three subsets, of four "
                                  "members two)",
             "6a neighbourhoods of one repair": "regions", "6b neighbourhoods of two linked repairs": "regions",
             "6c group neighbourhoods": "regions", "7 field lead": "one field lead; its source repairs are counted",
             "8 booked pairs": "booked pairs, issuer and receiver in the core",
             "9 sharp triples": "sharp triples H-A-B with all three homes in the core"}
    fam = defaultdict(lambda: dict(classes=0, contents=set(), excitations=0))
    for c in classes:
        f = fam[c["family"]]
        f["classes"] += 1
        f["contents"].update([c["content_id"]] if c.get("content_id") else c.get("contents_possible", []))
        if c["count"] is not None and not c.get("reference"):
            f["excitations"] += c["count"]
    families = {k: dict(classes=v["classes"], distinct_contents=len(v["contents"]),
                        excitations=v["excitations"] if k != "7 field lead" else None, unit=units[k])
                for k, v in sorted(fam.items())}
    families["5 regional groups"].update(
        distinct_member_sets=sum(c["distinct_member_sets"] for c in classes if c["family"] == "5 regional groups"),
        distinct_paths=sum(path_count.values()), paths_by_length={str(k): x for k, x in sorted(path_count.items())})
    families["8 booked pairs"]["unresolved"] = booked_unresolved
    families["9 sharp triples"].update(
        exact_total=ec["all_three_core"],
        note="The classes with B a colour single and with B an upper or a lower carry lower bounds with a range "
             "of %d. Their true counts add to a fixed number, so the family total is exact: %d."
             % (h_out, ec["all_three_core"]))
    per_target = {}
    for g_ in ORDER:
        rows = [c for c in classes if g_ in c["survivors"]]
        per_target[g_] = dict(
            classes=[c["name"] + " [" + c["family"] + "]" for c in rows],
            count_by_family={f: sum(c["count"] for c in rows if c["family"] == f)
                             for f in sorted({c["family"] for c in rows if c["count"] is not None})},
            distinct_member_sets_by_family={
                f: sum(c["distinct_member_sets"] for c in rows if c["family"] == f)
                for f in sorted({c["family"] for c in rows if "distinct_member_sets" in c})},
            unresolved_classes=[c["name"] + " [" + c["family"] + "]" for c in classes
                                if g_ in c.get("possible_survivors", [])],
            field_sources=sum(c.get("sources", 0) for c in rows if c["count"] is None) or None)
    stage_use, stage_classes = {}, {}
    for st in ("A", "B", "C1", "C2", "E"):
        left = Counter()
        for cnt in contents.values():
            for g_ in cnt[st]["left"]:
                left[g_] += 1
        stage_use[st] = {g_: left[g_] for g_ in ORDER if left[g_]}
        by = defaultdict(Counter)
        for c in classes:
            if c.get("content_id") and c["count"] is not None:
                for g_ in contents[c["content_id"]][st]["left"]:
                    by[g_][c["family"]] += c["count"]
        stage_classes[st] = {g_: dict(sorted(by[g_].items())) for g_ in ORDER if g_ in by}
    stage_use["A"] = dict(contents_with_no_sm_group=sum(1 for cnt in contents.values() if cnt["A"]["no_sm_group"]))
    stage_use["no_survivor_after_C2"] = sum(1 for cnt in contents.values()
                                            if not cnt["A"]["no_sm_group"] and not cnt["C2"]["survivors"])
    keep = {i: cnt["survivors"] for i, cnt in contents.items() if cnt["survivors"]}
    bos = {i: [g_ for g_ in s if TARGETS[g_][0] == "boson"] for i, s in keep.items()}
    bos = {i: s for i, s in bos.items() if s}
    left_rows = sorted({g_ for s in bos.values() for g_ in s}, key=ORDER.index)
    sensitivity = dict(
        D_removes_fermion_targets=dict(
            contents_keeping_a_target=len(bos), contents_keeping_a_target_under_the_sort=len(keep),
            survivors=bos,
            classes={i: sorted([c["name"] + " [" + c["family"] + "]" for c in classes if c.get("content_id") == i]
                               + [c["name"] + " [" + c["family"] + "] (unresolved cell)" for c in classes
                                  if i in c.get("contents_possible", [])])
                     for i in bos}),
        note=("If D removed every fermion target, %d of the %d contents with survivors would keep a target, all of "
              "them bosons (%s), and every fermion row would be empty. D flags instead, for the level reason given "
              "in D." % (len(bos), len(keep), ", ".join(left_rows))))
    mt = method_text()

    out = dict(
        experiment="sm_sort",
        law="reciprocal_seam_v4",
        run=run.name,
        campaign="20261213-v4-r13952-01",
        release="20261203-electric-seams-v1",
        seed=2026120202,
        shot=0,
        manifest_sha256=MANIFEST,
        method_sha256=hashlib.sha256(mt.encode()).hexdigest(),
        method_source="NOTE.md, from the heading 'Method' up to the heading 'Results'",
        inputs_sha256=digests,
        inputs_use=LOADED,
        what_this_tests=("A level-1 inference. The inputs are single-home records (each home's settled charge and "
                         "load) and shared records of two homes (strict repair outcomes, bridges and booked "
                         "exchanges), all archived history. Each catalogued excitation class is sorted by its archived "
                         "charge read through the declared five-level code, then by the declared colour, z sign, "
                         "hypercharge and exchange structure and by finished family experiments. Every count is our "
                         "tally; no observer made it. No conclusion is drawn at 2a or 2b: no class is identified with "
                         "a Standard Model particle in the observers' effective description, and no agreed history "
                         "is read. No score change."),
        decision_rule=("Every stage runs on every content. The stages form a conjunctive filter: a target survives "
                       "when it passes A, B, C1, C2 and E. The survivors do not depend on the order of the stages; "
                       "only the stage to which a removal is attributed does. D flags and removes nothing."),
        identities=dict(
            z_sign="z = diag(1,1,1,-1,-1) is the SU(2)_L centre on the declared 5bar = (3bar,1)_{1/3} + "
                   "(1,2)_{-1/2}. Every content reads (-1)^(n_w), and every matched multiplet has (-1)^(2T) = "
                   "(-1)^(n_w). An identity of the declared embedding, not a reading on contents.",
            C1_implied_by_C2="With T3 = n_w/2 - l - d, the C2 condition T - T3 integer is equivalent to "
                             "(-1)^(2T) = (-1)^(n_w). C1 never removes a target that C2 would keep; it is kept to "
                             "attribute removals.",
            z6="The class phase t/3 + n_w/2 + Y with t = 2k mod 3 and Y = k/3 - n_w/2 equals ((2k mod 3) + k)/3, "
               "an integer for every k. Per multiplet the integrality restates the Standard Model Z6 quotient. "
               "The kernel z^6 = 1 of CELL.md acts on every content as that quotient does."),
        accounts=dict(
            connected="The law's declared reading of a strict pair together with its link, the weak singlet: 'A "
                      "connected measurement on the pair and its link reads the weak singlet' (parent SPEC.md, step "
                      "2). Where the archive can tell the singlet, the triplet m = 0 and the mixture apart (own-Z, "
                      "held-X/Y cells on the formation-partner route), it reads the singlet, and that reading is "
                      "declared: it follows the producer's singlet table, kappa = 1.0008 +- 0.0024 over 434,888 raw "
                      "reads and 1.0042 +- 0.0042 over 399,013 corrected reads (weak_currents, after its audit, M2 "
                      "there). The other route reads the producer's zeros, and only the corrected idle reader ties "
                      "the three states. None of these values is an outcome of the process.",
            sharp="The weight that a matter-only reader assigns: every weak label as its charge reads it."),
        levels={
            "settled charge of a home": dict(record="single-home record", use="input to a level-1 inference",
                                             provenance="archived history"),
            "settled load of a home": dict(record="single-home record", use="input to a level-1 inference",
                                           provenance="archived history"),
            "strict repair outcome": dict(record="shared record of two homes; the producer writes the shared "
                                                 "outcome at both ends", use="input to a level-1 inference",
                                          provenance="archived history"),
            "bridge": dict(record="shared record of two homes", use="input to a level-1 inference",
                           provenance="archived history"),
            "booked exchange": dict(record="shared record of issuer and receiver", use="input to a level-1 inference",
                                    provenance="archived history"),
            "label class of a stock": dict(level="1, through the declared charge table", scope="none, an inference",
                                           provenance="declared code applied to archived records"),
            "class charge": dict(level="1, a tally of single-home records", scope="several homes could compare; "
                                                                                  "none did",
                                 provenance="our tally"),
            "colour channel weight": dict(level="1", scope="none holds it; the readers of colour_symmetry compare "
                                                           "members against an untreated copy (several observers, "
                                                           "supplied comparison)",
                                          provenance="declared code and declared preparation; prepared follow-up"),
            "sign of the centre element z": dict(level="1", scope="none",
                                                 provenance="identity of the declared embedding; the current_response "
                                                            "reading restates it"),
            "hypercharge, isospin weight, Z6 phase": dict(level="1", scope="none",
                                                          provenance="declared code; the Z6 integrality is an "
                                                                     "identity"),
            "2I content": dict(level="1, declared code, not spatial spin", scope="none",
                               provenance="declared code; subduction premises from current_response, " + STATUS),
            "exchange sign of identical labels": dict(level="1", scope="none",
                                                      provenance="declared code (v4 SPEC.md), not read here"),
            "spin and statistics": dict(level="2a", scope="several observers comparing identical copies",
                                        provenance="not read here"),
            "weak currents": dict(level="1", scope="several observers (A, H and their link)",
                                  provenance="weak_currents, " + STATUS + "; declared readings"),
            "face-field listener readings": dict(level="2a, each also testing 1; no 3+1D comparison is established",
                                                 scope="one observer per listener",
                                                 provenance="photon_field, " + STATUS + ", prepared copies"),
            "face-field dispersion": dict(level="1", scope="no observer: it reads face values that no home reads",
                                          provenance="photon_field, " + STATUS + ", prepared copies"),
            "class counts": dict(level="our tally", scope="none made it", provenance="our tally of archived records"),
        },
        observer0=dict(holds="prepared loads of 284,099,809 origins at first arrival",
                       could_tally="prepared loads only; no settled charge and no repair outcome"),
        targets={g_: dict(charge_thirds=next((m[4] for m in TARGETS[g_][1] if m[4] == 0), TARGETS[g_][1][0][4]),
                          component_charges_thirds=sorted({m[4] for m in TARGETS[g_][1]}),
                          statistics=TARGETS[g_][0],
                          multiplets=[dict(name=m[0], colour=m[1], T=fs(m[2]), Y=fs(m[3]), Q_thirds=m[4])
                                      for m in TARGETS[g_][1]])
                 for g_ in ORDER},
        lowest_j_by_2I_irrep=dict(values=lowest_j, source="current_response, " + STATUS),
        not_keyed=dict(
            footprint_classes="The %d seam-footprint classes of directory.json carry no label content of their "
                              "own, so the sort cannot key them." % footprint_classes,
            footprint_class_count=footprint_classes,
            regional_H="The regional subsets leave out the partner H of A, because the catalogue's path patterns "
                       "start at A (regions.json). The same label contents, a strict pair with one more single, are "
                       "sorted core-wide in family 9 on booked triples.",
            rule="An aperture enters when the catalogue lists archived records of named homes whose label content "
                 "the records fix, or a stated set of possible contents. Prepared follow-ups enter only as stage "
                 "readings."),
        windows=window_tables,
        classes=classes,
        contents=contents,
        families=families,
        per_target=per_target,
        removed_by_stage_contents=stage_use,
        removed_by_stage_classes=stage_classes,
        sensitivity=sensitivity,
        counts=dict(classes=len(classes), distinct_contents=len(contents),
                    contents_with_survivors=len(keep), reporting_homes=reporting, repairs=repairs,
                    groups_3_to_8=int(len(g))),
    )
    text = json.dumps(out, sort_keys=True, indent=1, ensure_ascii=False, default=str) + "\n"
    a.output.write_text(text)
    print("classes %d, distinct contents %d, contents with survivors %d -> %s"
          % (len(classes), len(contents), len(keep), a.output))


if __name__ == "__main__":
    main()
