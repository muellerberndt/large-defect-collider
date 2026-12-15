#!/usr/bin/env python3
"""One quantum of the declared field between small stations of released stocks (law v4, supplied composition).

Usage (paths are arguments; nothing is written outside OUT):

    one_quantum.py ARCHIVE OUT census --level L
    one_quantum.py ARCHIVE OUT cone   --level L
    one_quantum.py ARCHIVE OUT run    --level L --N N --variant V --prep P --horizon H
    one_quantum.py ARCHIVE OUT classical --level 1 --N 4 --horizon H
    one_quantum.py ARCHIVE OUT collect

ARCHIVE is the `observations` folder of release 20261203-electric-seams-v1 (it holds level1/, level3/).
Every job writes OUT/parts/<job>.json; `collect` writes OUT/one_quantum.json with the criteria of METHOD.md.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import sys
import time
from fractions import Fraction
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import qlight as q  # noqa: E402

RER_COMMIT = "1f77fe8bd8b7b1277031a8bfda6b4b3328de1083"
RELEASE = "20261203-electric-seams-v1"
TARGET_RINGS = {1: {"main": 3, "near": 1}, 3: {"main": 3, "far": 10}}


# ------------------------------------------------------------------------------------------------ set-up
def file_sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


_ENV = {}


def environment(archive, level):
    if level in _ENV:
        return _ENV[level]
    w = q.load_sphere(Path(archive) / f"level{level}")
    ch = q.build_chart(w)
    env = dict(level=level, w=w, ch=ch, f=q.Field(ch), co=q.Coulomb(ch), D=q.hop_distances(ch),
               FD=q.face_distances(ch), fock={})
    env["paths"] = q.three_home_paths(ch)
    _ENV[level] = env
    return env


def fock(env, N):
    if N not in env["fock"]:
        env["fock"][N] = q.Fock(env["f"].K, N)
    return env["fock"][N]


def schur_levels(T):
    from scipy.linalg import schur
    Tm, Z = schur(T, output="complex")
    return np.angle(np.diag(Tm)), Z


def line_alone(env, st):
    ch, co, f = env["ch"], env["co"], env["f"]
    comp = q.compensators(ch, env["D"], [st])
    ELp = [co.field(q.static_charges([st], (p,) if st.m == 3 else (p,), comp)) for p in range(st.m)]
    T = q.bare_period(st, ELp)
    ls, _ = q.lines_of(T, st.period, f.phi.min(), f.phi.max())
    return min(x[0] for x in ls) if ls else float("nan")


def select(env):
    """Selection rules of METHOD.md (deterministic)."""
    ch, D, FD = env["ch"], env["D"], env["FD"]
    paths = env["paths"]
    through0 = [s for s in paths if s.homes[1] == 0]
    A = min(through0, key=lambda s: (sorted(s.priorities), s.homes))
    A = q.Station(ch, A.homes, "A")
    lineA = line_alone(env, A)

    def near(stations, hops=1):
        out = set()
        for st in stations:
            for h in st.homes:
                out |= set(int(ch.owners[i]) for i in np.flatnonzero(D[ch.oidx[h]] <= hops))
        return out

    nearA = near([A])
    cand = [s for s in paths if not (set(s.homes) & nearA)]
    ring = {s.homes: q.station_ring(ch, A, s, FD) for s in cand}
    out = dict(A=A, lineA_alone=lineA)
    cache = {}

    def lin(s):
        if s.homes not in cache:
            cache[s.homes] = line_alone(env, s)
        return cache[s.homes]

    for name, r in TARGET_RINGS[env["level"]].items():
        pool = [s for s in cand if ring[s.homes] == r]
        B = min(pool, key=lambda s: (abs(lin(s) - lineA), s.homes[1], s.homes))
        out[name] = q.Station(ch, B.homes, "B")
        out[name + "_ring"] = r
    B = out["main"]
    nearAB = near([A, B])
    poolC = [s for s in cand if not (set(s.homes) & nearAB)]
    rB = out["main_ring"]
    have = sorted({ring[s.homes] for s in poolC if ring[s.homes] <= rB}, reverse=True)
    rC = have[0]
    poolC = [s for s in poolC if ring[s.homes] == rC]
    dBC = {s.homes: q.station_ring(ch, B, s, FD) for s in poolC}
    far = max(dBC.values())
    poolC = [s for s in poolC if dBC[s.homes] == far]
    C = min(poolC, key=lambda s: (abs(lin(s) - lineA), s.homes[1], s.homes))
    out["C"] = q.Station(ch, C.homes, "C")
    out["C_ring"] = rC
    out["C_ring_from_B"] = far
    # detuned receiver: the two-home station on B's contact of earliest priority
    a, b = B.contacts[0]
    out["det"] = q.Station(ch, (a, b), "Bdet")
    return out


def stations_for(sel, variant):
    A, B = sel["A"], sel["main"]
    if variant in ("emit",):
        return [A]
    if variant in ("main", "swap", "planted"):
        return [A, B]
    if variant in ("near", "far"):
        return [A, q.Station(sel["A_ch"], sel[variant].homes, "B")]
    if variant == "det":
        return [A, sel["det"]]
    if variant == "trio":
        return [A, B, sel["C"]]
    if variant == "pair":
        return [q.Station(sel["A_ch"], sel["det"].homes, "P")]
    raise ValueError(variant)


def station_levels(eng, si):
    """Levels of station si from its period with the transverse field frozen at zero and the other lowers at
    their middle homes. For three homes: (top, upper, lower) = cascade t -> u -> l of the two in-band lines.
    For two homes: (upper, lower) with the emission frequency 2w per count."""
    st = eng.stations[si]
    mid = [s.m // 2 for s in eng.stations]
    EL = []
    for p in range(st.m):
        wd = list(mid)
        wd[si] = p
        EL.append(eng.EL[eng.widx[tuple(wd)]])
    blind = isinstance(eng, q.Decoupled)
    T = q.bare_period(st, EL, eng.g, field_blind=blind)
    ph, V = schur_levels(T)
    # level vectors at each phase of the period (micromotion): Vs[k] = U_{k-1} ... U_0 V
    Vs = [V]
    for U in q.bare_layers(st, EL, eng.g, field_blind=blind)[:-1]:
        Vs.append(U @ Vs[-1])
    f = eng.f
    if st.m == 3:
        ls, _ = q.lines_of(np.diag(np.exp(1j * ph)), st.period, f.phi.min(), f.phi.max())
        if len(ls) != 2:
            raise ValueError("Expected two in-band lines")
        (phi_lo, u, l), (phi_hi, t, u2) = ls[0], ls[1]
        if u2 != u:
            raise ValueError("Lines do not form a cascade")
        return dict(V=V, Vs=Vs, ph=ph, idx=dict(t=t, u=u, l=l), line=phi_lo, line_hi=phi_hi, period=st.period)
    om01 = np.mod(ph[1] - ph[0], 2 * math.pi)
    om10 = np.mod(ph[0] - ph[1], 2 * math.pi)
    u, l, om = (0, 1, om01) if om01 < om10 else (1, 0, om10)
    return dict(V=V, Vs=Vs, ph=ph, idx=dict(u=u, l=l), line=om / st.period, line_hi=None, period=st.period)


# ------------------------------------------------------------------------------------------------ cone (exact)
def cone_first(ch, srcA, dstB, kmax=60):
    """Exact rational propagation of the free count (electric half, then magnetic half) in the variables
    (E on seams, A on seams): A' = A - h E, E' = E + h C diag(1/A_f) C^T A'. Returns the least k such that a
    unit E or A on a seam of srcA has a nonzero coefficient on E or A of a seam of dstB after k counts."""
    h = Fraction(1, 3)
    inv_area = [Fraction(6, int(c)) for c in ch.corners]
    seam_faces = [[(int(fc), int(ch.C[s, fc])) for fc in np.flatnonzero(ch.C[s] != 0)] for s in range(ch.S)]
    face_seams = [[(int(s), int(ch.C[s, fc])) for s in np.flatnonzero(ch.C[:, fc] != 0)] for fc in range(ch.F)]
    targets = set(dstB)
    best = None
    for kind in ("E", "A"):
        for a in srcA:
            E = {a: Fraction(1)} if kind == "E" else {}
            Av = {a: Fraction(1)} if kind == "A" else {}
            for k in range(1, kmax + 1):
                # electric half: A' = A - h E
                A2 = dict(Av)
                for s, v in E.items():
                    A2[s] = A2.get(s, 0) - h * v
                A2 = {s: v for s, v in A2.items() if v != 0}
                # magnetic half: E' = E + h C (1/A) C^T A'
                phi = {}
                for s, v in A2.items():
                    for fc, c in seam_faces[s]:
                        phi[fc] = phi.get(fc, 0) + c * v
                E2 = dict(E)
                for fc, v in phi.items():
                    if v == 0:
                        continue
                    for s, c in face_seams[fc]:
                        E2[s] = E2.get(s, 0) + h * c * inv_area[fc] * v
                E = {s: v for s, v in E2.items() if v != 0}
                Av = A2
                hitE = [(s, E[s]) for s in targets if s in E]
                hitA = [(s, Av[s]) for s in targets if s in Av]
                if hitE or hitA:
                    rec = dict(k=k, source_kind=kind, source_seam=int(a),
                               hits=[dict(var="E", seam=int(s), value=str(v)) for s, v in hitE]
                               + [dict(var="A", seam=int(s), value=str(v)) for s, v in hitA])
                    if best is None or k < best["k"]:
                        best = rec
                    break
    return best


def classical_response(ch, srcA, dstB, counts):
    """Float propagation of the same map: max |E_b| over B's seams after k counts for a unit E write on A's
    first-priority seam (descriptive arrival profile of the classical field)."""
    h = 1.0 / 3.0
    K = ch.C @ np.diag(1.0 / ch.area) @ ch.C.T
    E = np.zeros(ch.S)
    A = np.zeros(ch.S)
    E[srcA[0]] = 1.0
    out = []
    for _ in range(counts):
        A = A - h * E
        E = E + h * (K @ A)
        out.append(float(np.abs(E[list(dstB)]).max()))
    return out


# ------------------------------------------------------------------------------------------------ dynamics
def build(env, stations, N, law="v4", extra_charges=None):
    comp = q.compensators(env["ch"], env["D"], stations)
    if extra_charges:
        for o, c in extra_charges.items():
            comp[o] = comp.get(o, 0) + c
    cls = q.Engine if law == "v4" else q.Decoupled
    eng = cls(env["ch"], env["f"], fock(env, N), stations, comp, coulomb=env["co"])
    levels = [station_levels(eng, si) for si in range(len(stations))]
    return eng, comp, levels


def readout(eng, psi, levels, n, bare=False):
    """Readings after count n. Level populations use the level vectors at the phase n mod period of each
    station's own schedule (the image of the period's eigenvectors under the layers already applied)."""
    rec = dict(norm=float(np.vdot(psi, psi).real), quanta=[float(x) for x in eng.quanta(psi)], st=[])
    for si, lv in enumerate(levels):
        rho = q.local_rho(eng, psi, si)
        V = lv["Vs"][n % lv["period"]]
        pops = np.real(np.einsum("pi,pq,qi->i", np.conj(V), rho, V))
        d = dict(levels={k: float(pops[i]) for k, i in lv["idx"].items()},
                 positions=[float(x) for x in np.real(np.diag(rho))])
        if bare:
            rb = eng.station_rho(psi, si)
            pb = np.real(np.einsum("pi,pq,qi->i", np.conj(V), rb, V))
            d["bare_levels"] = {k: float(pb[i]) for k, i in lv["idx"].items()}
        rec["st"].append(d)
    return rec


def one_quantum_weights(eng, psi):
    return [float(x) for x in (np.abs(psi[:, 1:1 + eng.fock.K]) ** 2).sum(axis=0)]


def prep_vectors(levels, preps):
    return [lv["V"][:, lv["idx"][p]] for lv, p in zip(levels, preps)]


def job_run(args, env, sel):
    sel["A_ch"] = env["ch"]
    stations = stations_for(sel, args.variant)
    law = "decoupled" if args.variant == "planted" else "v4"
    t0 = time.time()
    eng, comp, levels = build(env, stations, args.N, law)
    preps = {"u": ["u"] + ["l"] * (len(stations) - 1),
             "l": ["l"] * len(stations),
             "t": ["t"] + ["l"] * (len(stations) - 1)}[args.prep]
    if args.variant == "swap":   # receiver role exchanged: B prepared as the source, A as the receiver
        preps = {"u": ["l", "u"], "l": ["l", "l"]}[args.prep]
    psi = q.dressed_state(eng, prep_vectors(levels, preps))
    every = args.every
    recs, spec = [], {}
    recs.append(dict(n=0, **readout(eng, psi, levels, 0, bare=args.variant in ("main", "near"))))
    spec[0] = one_quantum_weights(eng, psi)
    joint = {}
    for n in range(1, args.horizon + 1):
        psi = eng.count(psi, n)
        if n % every == 0 or n <= args.dense:
            recs.append(dict(n=n, **readout(eng, psi, levels, n, bare=args.variant in ("main", "near") and n <= 40)))
        if n % (1 if env["level"] == 1 else 5) == 0:
            spec[n] = one_quantum_weights(eng, psi)
        if args.variant == "trio" and (n % args.joint_every == 0 or n in args.joint_at):
            vB = levels[1]["Vs"][n % levels[1]["period"]][:, levels[1]["idx"]["u"]]
            vC = levels[2]["Vs"][n % levels[2]["period"]][:, levels[2]["idx"]["u"]]
            joint[n] = q.local_joint(eng, psi, [1, 2], [vB, vC])
            eng._dops.clear()
    ch = env["ch"]
    out = dict(job="run", level=env["level"], N=args.N, variant=args.variant, prep=args.prep, preps=preps,
               horizon=args.horizon, law=law, fock_dim=eng.fock.dim, modes=eng.f.K, words=len(eng.words),
               stations=[dict(name=st.name, homes=list(st.homes), contacts=[list(c) for c in st.contacts],
                              priorities=st.priorities, seams=[int(s) for s in st.seams],
                              bridges=st.bridges, period=st.period,
                              line=lv["line"], line_hi=lv["line_hi"], phases=[float(x) for x in lv["ph"]],
                              idx=lv["idx"],
                              sharp_write_quanta=[float(np.vdot(eng.f.beta(s, 3), eng.f.beta(s, 3)).real)
                                                  for s in st.seams])
                         for st, lv in zip(stations, levels)],
               compensators={str(k): v for k, v in comp.items()},
               phi=[float(x) for x in eng.f.phi], records=recs,
               spectrum={str(k): v for k, v in spec.items()}, joint={str(k): v for k, v in joint.items()},
               seconds=time.time() - t0)
    if len(stations) > 1:
        out["ring"] = [[q.station_ring(ch, a, b, env["FD"]) for b in stations] for a in stations]
    return out


def job_classical(args, env, sel):
    """Classical-wave control: B and C receive a coherent field of mean number one in the mode A emits; A is
    replaced by a static lower at its middle home."""
    sel["A_ch"] = env["ch"]
    A, B, C = sel["A"], sel["main"], sel["C"]
    t0 = time.time()
    # 1. the emitted mode: A alone, prepared upper, at the count of its largest lower population
    engA, _, levA = build(env, [A], args.N)
    psi = q.dressed_state(engA, prep_vectors(levA, ["u"]))
    best, n_e = -1.0, 0
    for n in range(1, args.horizon + 1):
        psi = engA.count(psi, n)
        pl = readout(engA, psi, levA, n)["st"][0]["levels"]["l"]
        if pl > best:
            best, n_e, keep = pl, n, psi.copy()
    one = keep[:, 1:1 + engA.fock.K]
    rho1 = one.T @ np.conj(one)
    wv, U = np.linalg.eigh(rho1)
    mode = U[:, -1]
    mode_weight = float(wv[-1] / wv.sum())
    alpha = mode * 1.0
    # 2. B and C with the coherent field, A static at its middle home (its compensators kept)
    compA = q.compensators(env["ch"], env["D"], [A, B, C])
    eng = q.Engine(env["ch"], env["f"], fock(env, args.N), [B, C],
                   {**{o: c for o, c in compA.items()}, A.homes[1]: q.CHARGE[5]}, coulomb=env["co"])
    levels = [station_levels(eng, si) for si in range(2)]
    vB = levels[0]["Vs"][n_e % levels[0]["period"]][:, levels[0]["idx"]["l"]]
    vC = levels[1]["Vs"][n_e % levels[1]["period"]][:, levels[1]["idx"]["l"]]
    psi = np.zeros((len(eng.words), eng.fock.dim), dtype=complex)
    vac = np.zeros(eng.fock.dim, dtype=complex)
    vac[0] = 1
    for i, w in enumerate(eng.words):
        amp = vB[w[0]] * vC[w[1]]
        gam = eng.gamma[0][w[0]] + eng.gamma[1][w[1]]
        phase = np.exp(1j * np.imag(np.vdot(alpha, gam)))   # D(gam) D(alpha) = e^{i Im(gam . alpha^*)} D(gam+alpha)
        psi[i] = amp * phase * q.displacement_op(eng.fock, gam + alpha).apply(vac)
    norm0 = float(np.vdot(psi, psi).real)
    recs = []
    for k in range(1, args.horizon + 1):
        n = n_e + k
        psi = eng.count(psi, n)
        if k % 2 == 0:
            uB = levels[0]["Vs"][n % levels[0]["period"]][:, levels[0]["idx"]["u"]]
            uC = levels[1]["Vs"][n % levels[1]["period"]][:, levels[1]["idx"]["u"]]
            r = readout(eng, psi, levels, n)
            r["joint_uu"] = q.local_joint(eng, psi, [0, 1], [uB, uC])
            r["n"] = n
            recs.append(r)
    return dict(job="classical", level=env["level"], N=args.N, n_emit=n_e, emitted_lower=best,
                 mode_weight=mode_weight, mean_number=1.0, initial_norm=norm0,
                 stations=[dict(name=s.name, homes=list(s.homes), line=lv["line"]) for s, lv in zip([B, C], levels)],
                 records=recs, seconds=time.time() - t0)


def job_census(args, env, sel):
    ch, f, co = env["ch"], env["f"], env["co"]
    w = env["w"]
    # exact band identity 18 A - 2 C^T C = N^T N with N the owner-by-face corner multiplicity
    Cint = np.rint(ch.C).astype(np.int64)
    corner = corner_incidence(env)
    lhs = 3 * np.diag(ch.corners) - 2 * (Cint.T @ Cint)
    band_identity = bool(np.array_equal(lhs, corner.T @ corner))
    nb = ~ch.bridge
    sharp = [float(np.vdot(f.beta(s, 3), f.beta(s, 3)).real) for s in np.flatnonzero(nb)]
    rows3 = []
    for st in env["paths"]:
        comp = q.compensators(ch, env["D"], [st])
        ELp = [co.field(q.static_charges([st], (p,), comp)) for p in range(3)]
        T = q.bare_period(st, ELp)
        ls, ph = q.lines_of(T, st.period, f.phi.min(), f.phi.max())
        dvals = []
        for p in range(3):
            for s in st.seams:
                dvals.append(float(q.d_of(ELp[p][s], 3)))
                dvals.append(float(q.d_of(ELp[p][s], -3)))
        rows3.append(dict(homes=list(st.homes), lines=[x[0] for x in ls], dmax=max(abs(x) for x in dvals),
                          Emax=float(max(abs(ELp[p][s]) for p in range(3) for s in st.seams))))
    rows2 = []
    for s in np.flatnonzero(nb):
        a, b = map(int, ch.seams[s])
        st = q.Station(ch, (a, b), "P")
        comp = q.compensators(ch, env["D"], [st])
        ELp = [co.field(q.static_charges([st], (p,), comp)) for p in range(2)]
        T = q.bare_period(st, ELp)
        ph = np.angle(np.linalg.eigvals(T))
        om = np.mod(ph[1] - ph[0], 2 * math.pi)
        om = min(om, 2 * math.pi - om)
        rows2.append(dict(seam=int(s), split=float(om), Emax=float(max(abs(ELp[p][s]) for p in range(2)))))
    out = dict(job="census", level=env["level"], release=w["release"], manifest_sha256=w["manifest_sha256"],
               archive_sha256=w["archive_sha256"], chart=ch.checks, modes=f.K,
               w_max=float(f.w.max()), phi_min=float(f.phi.min()), phi_max=float(f.phi.max()),
               band_edge=math.pi / 3, band_identity_exact=band_identity,
               bridges=int(ch.bridge.sum()), sharp_write_quanta=dict(min=min(sharp), median=float(np.median(sharp)),
                                                                     max=max(sharp)),
               sigma_T=dict(median=float(np.median([math.sqrt(float(f.c(s) @ f.c(s))) for s in np.flatnonzero(nb)]))),
               three_home=dict(count=len(rows3),
                               in_band_lines_per_station=np.bincount([len(r["lines"]) for r in rows3]).tolist(),
                               lower_line=dict(min=min(min(r["lines"]) for r in rows3),
                                               max=max(min(r["lines"]) for r in rows3)),
                               upper_line=dict(min=min(max(r["lines"]) for r in rows3),
                                               max=max(max(r["lines"]) for r in rows3)),
                               dmax=max(r["dmax"] for r in rows3), Emax=max(r["Emax"] for r in rows3)),
               two_home=dict(count=len(rows2), split_min=min(r["split"] for r in rows2),
                             split_max=max(r["split"] for r in rows2), Emax=max(r["Emax"] for r in rows2)),
               selection=dict(A=list(sel["A"].homes), A_priorities=sel["A"].priorities,
                              lineA_alone=sel["lineA_alone"],
                              **{k: list(sel[k].homes) for k in TARGET_RINGS[env["level"]]},
                              **{k + "_ring": sel[k + "_ring"] for k in TARGET_RINGS[env["level"]]},
                              C=list(sel["C"].homes), C_ring=sel["C_ring"], C_ring_from_B=sel["C_ring_from_B"],
                              det=list(sel["det"].homes)),
               max_face_ring=int(env["FD"].max()))
    if env["level"] == 1:
        s1, _ = q.seam_of(ch, 0, 16)
        s2, _ = q.seam_of(ch, 16, 12)
        out["registered_v4_path"] = dict(homes=[12, 16, 0], bridges=[bool(ch.bridge[s1]), bool(ch.bridge[s2])],
                                         coupling=[float(np.linalg.norm(f.c(s1))), float(np.linalg.norm(f.c(s2)))])
    return out


def corner_incidence(env):
    """Owner-by-face corner multiplicity of the merged faces (integers, all owners of the sphere)."""
    ch, w = env["ch"], env["w"]
    P, B = w["peers"], w["back"]
    n = w["owners"]
    # recompute native faces and their merged face index, as in build_chart
    native = -np.ones((n, 3), dtype=np.int64)
    k = 0
    for a in range(n):
        for t in range(3):
            if native[a, t] >= 0:
                continue
            x, y = a, t
            while native[x, y] < 0:
                native[x, y] = k
                x, y = P[x, y], (B[x, y] + 1) % 3
            k += 1
    # merge native faces across every enrolled gateway that is no seam (as build_chart does)
    En = w["enrolled"]
    parent = list(range(k))

    def find(u):
        while parent[u] != u:
            parent[u] = parent[parent[u]]
            u = parent[u]
        return u

    for a in range(n):
        for t in range(3):
            if not En[a, t]:
                u, v = find(native[a, t]), find(native[P[a, t], B[a, t]])
                if u != v:
                    parent[max(u, v)] = min(u, v)
    group = [find(u) for u in range(k)]
    # face ids in the order build_chart assigned them
    face_id = {}
    for a in ch.owners:
        for t in range(3):
            b = P[a, t]
            if not En[a, t] or not a < b:
                continue
            for g_ in (group[native[a, t]], group[native[b, B[a, t]]]):
                face_id.setdefault(g_, len(face_id))
    Nm = np.zeros((n, ch.F), dtype=np.int64)          # every owner of the sphere, also those with no seam
    for a in range(n):
        for t in range(3):
            g_ = group[native[a, t]]
            if g_ in face_id:
                Nm[a, face_id[g_]] += 1
    if not np.array_equal(Nm.sum(axis=0), ch.corners):
        raise ValueError("Corner incidence disagrees with the corner count")
    return Nm


def job_cone(args, env, sel):
    sel["A_ch"] = env["ch"]
    ch = env["ch"]
    out = dict(job="cone", level=env["level"], pairs={})
    names = ["main", "det", "trio_C"] + [k for k in TARGET_RINGS[env["level"]] if k != "main"]
    for name in names:
        if name == "trio_C":
            src, dst = sel["A"], sel["C"]
        elif name == "det":
            src, dst = sel["A"], sel["det"]
        else:
            src, dst = sel["A"], sel[name]
        res = cone_first(ch, [int(s) for s in src.seams], [int(s) for s in dst.seams])
        r = q.station_ring(ch, src, dst, env["FD"])
        prof = classical_response(ch, [int(s) for s in src.seams], [int(s) for s in dst.seams], 200)
        out["pairs"][name] = dict(src=list(src.homes), dst=list(dst.homes), ring=r, first=res,
                                  n_first=res["k"] + 1, predicted=r + 2,
                                  classical_profile=prof[:60],
                                  classical_peak=int(np.argmax(prof[: 4 * (r + 2)]) + 1))
    return out


# ------------------------------------------------------------------------------------------------ collect
def load_parts(out_dir):
    parts = {}
    for p in sorted((Path(out_dir) / "parts").glob("*.json")):
        parts[p.stem] = json.loads(p.read_text())
    return parts


def series(run, si, key, sub):
    return np.array([r["st"][si][key][sub] for r in run["records"]]), np.array([r["n"] for r in run["records"]])


def collect(args):
    import collect_one_quantum as cq
    cq.main(args.out, RER_COMMIT, HERE)


# ------------------------------------------------------------------------------------------------ main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("archive")
    ap.add_argument("out")
    ap.add_argument("job", choices=["census", "cone", "run", "classical", "collect"])
    ap.add_argument("--level", type=int, default=1)
    ap.add_argument("--N", type=int, default=2)
    ap.add_argument("--variant", default="main")
    ap.add_argument("--prep", default="u")
    ap.add_argument("--horizon", type=int, default=200)
    ap.add_argument("--every", type=int, default=1)
    ap.add_argument("--dense", type=int, default=40)
    ap.add_argument("--joint-every", type=int, default=10)
    ap.add_argument("--joint-at", type=lambda s: [int(x) for x in s.split(",") if x], default=[])
    ap.add_argument("--tag", default="")
    args = ap.parse_args()
    out_dir = Path(args.out)
    (out_dir / "parts").mkdir(parents=True, exist_ok=True)
    if args.job == "collect":
        return collect(args)
    env = environment(args.archive, args.level)
    sel = select(env)
    res = dict(census=job_census, cone=job_cone, run=job_run, classical=job_classical)[args.job](args, env, sel)
    res["script_sha256"] = file_sha(__file__)
    res["module_sha256"] = file_sha(HERE / "qlight.py")
    res["manifest_sha256"] = env["w"]["manifest_sha256"]
    res["archive_sha256"] = env["w"]["archive_sha256"]
    res["rer_commit"] = RER_COMMIT
    name = args.job + f"_L{args.level}"
    if args.job in ("run", "classical"):
        name += f"_N{args.N}"
    if args.job == "run":
        name += f"_{args.variant}_{args.prep}"
    if args.tag:
        name += "_" + args.tag
    (out_dir / "parts" / (name + ".json")).write_text(json.dumps(res, default=_jsonable))
    print(name, "done in %.1fs" % res.get("seconds", 0.0))


def _jsonable(x):
    if isinstance(x, (np.integer,)):
        return int(x)
    if isinstance(x, (np.floating,)):
        return float(x)
    if isinstance(x, np.ndarray):
        return x.tolist()
    if isinstance(x, (np.bool_,)):
        return bool(x)
    raise TypeError(type(x))


if __name__ == "__main__":
    main()
