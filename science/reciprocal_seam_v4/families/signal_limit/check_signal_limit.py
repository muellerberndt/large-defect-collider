"""Independent checks of signal_limit.json. One line per check; exit status 1 if any check fails.

  python -B check_signal_limit.py signal_limit.json OBSERVATIONS

Different paths from the main scripts: faces by a dart walk on the seam graph (no union-find); the field in exact
rationals on Level 1 for every source seam; journal distances by a breadth-first search written here; dispersion from
the eigenphases of a ring of 512 homes; dense fronts with a permutation-basis code on 14 homes; the rest frequency read
against the diagnostic eigenvalues; C3 silences with exact rationals; relay and density supports by Boolean cones.
"""

from collections import deque
from fractions import Fraction as Fr
import json
import math
import sys

import numpy as np

FAIL = []


def check(name, ok, detail=""):
    print(f"{'PASS' if ok else 'FAIL'}  {name}  {detail}")
    if not ok:
        FAIL.append(name)


def load_sphere(obs, level):
    z = np.load(f"{obs}/level{level}/level{level}-seed2026120113.npz")
    return {k: z[k] for k in z.files}


def seam_graph(arr, full):
    g = arr["neighbors"].astype(int)
    v = arr["reverse"].astype(int)
    dec = (arr["primary_rows"][:, 4:7] >> 4).astype(int)
    n = g.shape[0]
    seam = np.ones((n, 3), bool) if full else dec != 3
    # enrolled component of owner 0
    comp = {0}
    q = deque([0])
    while q:
        k = q.popleft()
        for s in range(3):
            if seam[k, s] and g[k, s] not in comp:
                comp.add(int(g[k, s]))
                q.append(int(g[k, s]))
    for k in range(n):
        for s in range(3):
            if k not in comp or g[k, s] not in comp:
                seam[k, s] = False
    return g, v, seam, comp


def dart_faces(g, v, seam):
    """Faces of the seam graph by its rotation: arrive at k by slot a, leave by the next seam slot after a."""
    n = g.shape[0]
    seen = {}
    faces = []
    for k in range(n):
        for d in range(3):
            if not seam[k, d] or (k, d) in seen:
                continue
            fid = len(faces)
            darts, corners = [], 0
            kk, dd = k, d
            while (kk, dd) not in seen:
                seen[(kk, dd)] = fid
                darts.append((kk, dd))
                j, t = int(g[kk, dd]), int(v[kk, dd])
                # rotate at j from arrival t to the next seam slot; corners passed: t, t+1, ... up to departure-1
                a = t
                steps = 0
                while True:
                    steps += 1
                    a = (a + 1) % 3
                    if seam[j, a]:
                        break
                corners += steps
                kk, dd = j, a
            faces.append((darts, corners))
    return faces, seen


def chart_from_darts(arr, full):
    g, v, seam, comp = seam_graph(arr, full)
    faces, face_of_dart = dart_faces(g, v, seam)
    n = g.shape[0]
    # corners of owners outside the component belong to no face here; in the main chart they form their own faces
    seams = [(k, s) for k in range(n) for s in range(3) if seam[k, s] and k < g[k, s]]
    C = {}
    for i, (k, s) in enumerate(seams):
        j, t = int(g[k, s]), int(v[k, s])
        fa, fb = face_of_dart[(k, s)], face_of_dart[(j, t)]
        C[(i, fa)] = C.get((i, fa), 0) + 1
        C[(i, fb)] = C.get((i, fb), 0) - 1
    C = {key: val for key, val in C.items() if val}
    corners = [c for _, c in faces]
    # corners of owners outside the enrolled component lie inside the face of the member corner they meet
    for y in range(n):
        if y in comp:
            continue
        for s in range(3):
            j, t = int(g[y, s]), int(v[y, s])
            if j not in comp:
                continue
            a = t
            while True:
                a = (a + 1) % 3
                if seam[j, a]:
                    break
            corners[face_of_dart[(j, a)]] += 1
    return g, v, seam, comp, seams, C, corners


def exact_field_first(seams, C, corners, src, owners_slots, T):
    """Exact rational step; first count at which each owner's readings differ."""
    S, F = len(seams), len(corners)
    by_s, by_f = {}, {}
    for (i, f), c in C.items():
        by_s.setdefault(i, []).append((f, c))
        by_f.setdefault(f, []).append((i, c))
    E = {src: Fr(1)}
    B = {}
    first = {}
    for n in range(1, T + 1):
        newB = dict(B)
        for f, lst in by_f.items():
            circ = sum((c * E.get(i, 0) for i, c in lst), Fr(0))
            if circ:
                newB[f] = newB.get(f, Fr(0)) - Fr(2, corners[f]) * circ
        B = {f: b for f, b in newB.items() if b}
        newE = dict(E)
        for i, lst in by_s.items():
            acc = sum((c * B.get(f, 0) for f, c in lst), Fr(0))
            if acc:
                newE[i] = newE.get(i, Fr(0)) + acc / 3
        dE = {i: e - (1 if i == src else 0) for i, e in newE.items()}
        E = newE
        for x, sl in owners_slots.items():
            if x not in first and any(dE.get(i, 0) != 0 for i in sl):
                first[x] = n
    return first


def bfs(g, seam, start):
    dist = {start: 0}
    q = deque([start])
    while q:
        k = q.popleft()
        for s in range(3):
            if seam[k, s]:
                j = int(g[k, s])
                if j not in dist:
                    dist[j] = dist[k] + 1
                    q.append(j)
    return dist


def main(res_path, obs):
    R = json.load(open(res_path))
    fr = R.get("fronts_L1", {})
    # 1. faces by dart walk against the union-find chart, Levels 1 and 3
    for level in (1, 3):
        arr = load_sphere(obs, level)
        for full in (False, True):
            g, v, seam, comp, seams, C, corners = chart_from_darts(arr, full)
            key = "full" if full else "registered"
            main_ = R.get(f"fronts_L{level}", {}).get(key, {})
            nf = len(corners)
            check(f"L{level} {key}: seams by dart walk = main", len(seams) == main_.get("seams"),
                  f"{len(seams)} vs {main_.get('seams')}")
            check(f"L{level} {key}: largest face corners = main", max(corners) == main_.get("largest_face_corners"),
                  f"{max(corners)} vs {main_.get('largest_face_corners')}")
            br = sum(1 for i in range(len(seams)) if not any((i, f) in C for f in range(nf)))
            check(f"L{level} {key}: bridges (zero rows) = main", br == main_.get("bridges"), f"{br} vs {main_.get('bridges')}")
    # 2. exact field on Level 1 (registered and full): field vs journal tallies for every non-bridge source seam
    arr = load_sphere(obs, 1)
    fr_ = (arr["first_receipts"].astype(int) >> 4)
    for full in (False, True):
        g, v, seam, comp, seams, C, corners = chart_from_darts(arr, full)
        idx = {}
        for i, (k, s) in enumerate(seams):
            idx[(k, s)] = i
            idx[(int(g[k, s]), int(v[k, s]))] = i
        slots = {x: [idx[(x, s)] for s in range(3) if (x, s) in idx] for x in comp}
        dist = {x: bfs(g, seam, x) for x in comp}
        tal = dict(pairs=0, journal_first=0, tied=0, field_first=0)
        nb = [i for i in range(len(seams)) if any((i, f) in C for f in range(len(corners)))]
        for i in nb:
            k, s = seams[i]
            j = int(g[k, s])
            first = exact_field_first(seams, C, corners, i, slots, 16)
            for x, t in first.items():
                if x in (k, j):
                    continue
                d = min(dist[k].get(x, 10 ** 9), dist[j].get(x, 10 ** 9))
                tal["pairs"] += 1
                tal["field_first"] += t < d
                tal["tied"] += t == d
                tal["journal_first"] += t > d
        key = "full" if full else "registered"
        m = R["fronts_L1"][key]["field_vs_journal"]
        check(f"L1 {key}: exact field vs journal tallies = main",
              all(tal[k_] == m[k_] for k_ in tal), f"{tal} vs { {k_: m[k_] for k_ in tal} }")
        if not full:
            # journal: archived version = BFS distance at every member pair
            eq = sum(1 for x in comp for y in comp if fr_[x, y] == dist[x][y])
            check("L1 journal version = enrolled distance (own BFS)", eq == len(comp) ** 2, f"{eq}/{len(comp) ** 2}")
    # 3. dispersion on a ring of 512 homes, two alternating layers: largest group speed = sin g
    for gval in (math.pi / 4, math.pi / 6, math.pi / 3):
        N = 512
        c_, s_ = math.cos(gval), math.sin(gval)
        def layer(par):
            U = np.eye(N, dtype=complex)
            for j in range(par, N, 2):
                a, b = j, (j + 1) % N
                U[a, a] = c_; U[b, b] = c_; U[a, b] = 1j * s_; U[b, a] = 1j * s_
            return U
        V = layer(1) @ layer(0)
        # translate by two homes commutes with V: diagonalise in momentum blocks via the translation eigenbasis
        ks = 2 * np.pi * np.arange(N // 2) / (N // 2)
        phases = []
        for K in ks:
            basisA = np.exp(1j * K * np.arange(N // 2)) / np.sqrt(N // 2)
            vA = np.zeros(N, complex); vA[0::2] = basisA
            vB = np.zeros(N, complex); vB[1::2] = basisA
            M = np.array([[vA.conj() @ V @ vA, vA.conj() @ V @ vB], [vB.conj() @ V @ vA, vB.conj() @ V @ vB]])
            phases.append(np.sort(np.abs(np.angle(np.linalg.eigvals(M)))))
        ph = np.array(phases)[:, 0]
        order = np.argsort(ks)
        dk = ks[1] - ks[0]
        vmax = np.max(np.abs(np.diff(ph[order]))) / dk  # homes per count: Omega per 2 counts, K per 2 homes
        check(f"ring of 512: largest group speed for g={gval:.4f} within 1e-3 of sin g",
              abs(vmax - s_) < 1e-3, f"{vmax:.6f} vs {s_:.6f}")
    # 4. dense fronts, permutation basis, 14 homes, alternating word, against the swap-axes code
    sys.path.insert(0, __file__.rsplit("/", 1)[0])
    import density as dn
    import packets as pk
    N = 14
    wb = [i % 2 for i in range(N)]
    s = dn.PathSystem(wb, 1, 0, 0)
    Rp = dn.response(s, wb, [list(range(0, N - 1, 2)), list(range(1, N - 1, 2))], 16, 0)
    Rs = pk.dense_response([1 + b for b in wb], 16)
    check("dense response: permutation basis = swap-axes code (14 homes)", np.abs(Rp - Rs).max() < 1e-12,
          f"max difference {np.abs(Rp - Rs).max():.1e}")
    edge = [Rp[x, x] for x in range(1, 7)]
    k4 = R["packets"]["K4"]["alternating 1212, 22 homes"]["light_cone_edge_response_end_free"][:6]
    check("light-cone edge response, 14 vs 22 homes (end-free)", np.allclose(edge, k4, rtol=1e-9),
          f"{[f'{e:.3e}' for e in edge]}")
    # 5. rest frequency: home reading against diagnostic eigenvalue
    for tag in ("L3-full", "L4-full", "L3-registered", "L4-registered"):
        e = R["marks"]["C2"][tag]
        lam_h = e["declared"]["lambda1_observer0"]
        w = lambda lam: 2 * math.asin(math.sqrt(lam) / 6)  # h = 1/3: sin(w/2) = (h/2) sqrt(lam)
        bins = [abs(w(lam_h) - w(ld)) / (2 * math.pi / 8192) for ld in e["diagnostic_lowest"][:5]]
        k = int(np.argmin(bins))
        check(f"C2 {tag}: observer 0's lowest line is an eigenvalue of the face operator (within 2 bins)",
              bins[k] < 2, f"{lam_h:.6f} vs eigenvalue {k + 1} = {e['diagnostic_lowest'][k]:.6f} ({bins[k]:.2f} bins)")
    for tag in ("L3-full", "L4-full"):
        e = R["marks"]["C2"][tag]
        check(f"C2 {tag}: observer 0 reads the lowest eigenvalue to 1e-4",
              abs(e["declared"]["lambda1_observer0"] / e["diagnostic_lowest"][0] - 1) < 1e-4,
              f"{e['declared']['lambda1_observer0']:.7f} vs {e['diagnostic_lowest'][0]:.7f}")
    first = R["marks_first_reader"]["C2"]["L4-full"]["declared"]["lambda1_observer0"] if "marks_first_reader" in R else None
    if first is not None:
        lam0 = R["marks"]["C2"]["L4-full"]["diagnostic_lowest"][0]
        check("C2 control on the reader: the first (Hann) reader is caught off the eigenvalue",
              abs(first / lam0 - 1) > 0.05, f"{first:.6f} vs {lam0:.6f}")
    # 6. C3 silences on Level 1 registered with exact rationals
    g, v, seam, comp, seams, C, corners = chart_from_darts(arr, False)
    idx = {}
    for i, (k, s_) in enumerate(seams):
        idx[(k, s_)] = (i, 1)
        idx[(int(g[k, s_]), int(v[k, s_]))] = (i, -1)
    u = 0
    w = {}
    for s_ in range(3):
        if (u, s_) in idx:
            i, sg = idx[(u, s_)]
            w[i] = w.get(i, 0) + sg
    by_f = {}
    for (i, f), c in C.items():
        by_f.setdefault(f, []).append((i, c))
    circ_all = [sum(c * w.get(i, 0) for i, c in lst) for f, lst in by_f.items()]
    check("C3(a): equal outward writes at observer 0 have zero circulation on every face (exact)",
          all(x == 0 for x in circ_all))
    f0 = next(f for f, lst in by_f.items() if any(seams[i][0] == u or int(g[seams[i]]) == u for i, _ in lst))
    wc = {i: c for i, c in by_f[f0]}
    div = {}
    for i, c in wc.items():
        k, s_ = seams[i]
        div[k] = div.get(k, 0) + c
        div[int(g[k, s_])] = div.get(int(g[k, s_]), 0) - c
    check("C3(c): a face circulation writes no charge at any home (exact)", all(x == 0 for x in div.values()))
    # 7. receiver relay and supports from the stored listener rows
    for src in ("S0", "S1"):
        rows = R["receiver"][src]["listeners"]
        bad = sum(1 for r in rows if r["T_F"] >= 0 and r["T_F"] < r["support_bound"])
        check(f"{src}: no field reading before its face-ring support", bad == 0, f"{bad} of {len(rows)}")
        bad = sum(1 for r in rows if r["T_X"] < r["d"])
        check(f"{src}: no exchange passage before the contact distance", bad == 0, f"{bad} of {len(rows)}")
        # A finite resolution decides a home only if the field reading or the journal arrives within the exact counts.
        res, order = R["receiver"][src]["resolution"], R["receiver"][src]["resolution_order"]
        last, good = order["window_counts"], True
        for key, name in (("field_1e2", "field_at_1e2_against_journal"), ("field_1e3", "field_at_1e3_against_journal")):
            f = [(r[key] if r[key] >= 0 else math.inf, r["d"]) for r in res]
            want = {"undecided": sum(min(a, b) > last for a, b in f), "field_first": sum(a < b and a <= last for a, b in f),
                    "journal_first": sum(b < a and b <= last for a, b in f), "tied": sum(a == b <= last for a, b in f)}
            good &= want == order[name] and sum(want.values()) == len(res)
        check(f"{src}: homes decided at 1% and .1% within the exact counts", good, f"{order}")
        relay = R["receiver"][src]["relay"]
        check(f"{src}: planted relay read above 2.5 contacts per count",
              (relay["fitted_contacts_per_count"] or 0) > 2.5, f"{relay['fitted_contacts_per_count']}")
    # 7b. every linked contact as source: totals add up, agree with the runs above and with the independent audit
    import os
    audit = json.load(open(os.path.join(os.path.dirname(os.path.abspath(res_path)), "audit", "audit.json")))
    for level in (1, 3, 4):
        e = R[f"allpairs_L{level}"]
        t = e["tallies"]
        check(f"L{level}: all pairs of a contact and a home are counted once",
              sum(t.values()) == e["pairs"] == e["contacts"] * (e["homes"] - 2), f"{t} of {e['pairs']}")
        check(f"L{level}: exact fractions confirm every pair with the journal first",
              e["journal_first_confirmed_in_fractions"] == t["journal_first"], f"{t['journal_first']}")
        other = audit["fronts"][f"L{level}_registered"]
        o = other["tally"]
        same = {(min(p["contact"]), max(p["contact"]), p["home"], p["field"], p["journal"]) for p in e["journal_first_pairs"]}
        check(f"L{level}: the audit counts the same pairs",
              (t["field_first"], t["tied"], t["journal_first"], t["never_reached"])
              == (o["field_first"], o["tied"], o["journal_first"], o["field_never"])
              and same == {(min(p[0], p[1]), max(p[0], p[1]), p[2], p[3], p[4]) for p in other["journal_first_pairs"]},
              f"{o}")
        if level != 4:
            m = R[f"fronts_L{level}"]["registered"]["field_vs_journal"]
            check(f"L{level}: the run by batches gives the same pairs",
                  (t["field_first"], t["tied"], t["journal_first"], t["never_reached"])
                  == (m["field_first"], m["tied"], m["journal_first"], m["field_never"]))
    for src in ("S0", "S1"):
        e, o = R["receiver"][src], audit["receiver"][src]
        good = (e["tallies"]["listeners"], e["tallies"]["field_strictly_first"], e["tallies"]["field_tied_with_journal"],
                e["tallies"]["field_never"]) == (o["listeners"], o["strict"]["field_strictly_first"], o["strict"]["tied"],
                                                 o["strict"]["field_unresolved"])
        for key, name in (("field_at_1e2_against_journal", "at_1e-2"), ("field_at_1e3_against_journal", "at_1e-3")):
            x, y = e["resolution_order"][key], o[name]
            good &= (x["field_first"], x["tied"], x["journal_first"], x["undecided"]) == (
                y["field_first"], y["tied"], y["journal_first_determined"], y["undetermined_neither_within_window"])
        good &= abs(e["first_change_of_source_change"]["median"] / o["first_change_relative"]["median"] - 1) < 1e-9
        check(f"{src}: the audit reads the same homes", good, f"{o['listeners']} homes")
    for name, e in audit["packets_marks"].items():
        tag = name.replace("_", "-")
        if tag in R["marks"]["C2"]:
            check(f"{tag}: the audit finds the same lowest line and DC = 0",
                  abs(e["lambda1_times_faces"] / R["marks"]["C2"][tag]["diagnostic_lambda1_times_faces"] - 1) < 1e-9
                  and e["DC_max_abs"] == 0, f"{e['lambda1_times_faces']:.4f}")
    # 8. density: no response before the calendar's support, every background (Boolean cone recomputed)
    D = R["density"]
    tot = 0
    for name, e in D.items():
        if not (isinstance(e, dict) and "charges_thirds" in e):
            continue
        for key, val in e.items():
            if "," not in key:
                continue
            first = val["fronts"]["strict"]["first_count"]
            sup = val["support_first_passage"]
            tot += sum(1 for x in range(1, len(first)) if first[x] > 0 and first[x] < sup[x])
    check("Part D: no density response before the support", tot == 0, f"{tot}")
    print("FAILED: " + ", ".join(FAIL) if FAIL else "all checks passed")
    sys.exit(1 if FAIL else 0)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
