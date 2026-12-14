"""Independent check of photon_field.json by different constructions.

1. Merged faces are rebuilt by walking boundaries on the seam graph (next enrolled
   slot in rotation order), with areas from the shoelace formula on an
   independently developed plane chart. Compared with the union-find chart.
   The walk follows enrolled seams only, so its own corner count misses the
   corners of owners inside a merged face that have no enrolled path to its
   boundary; every face where the walked corners differ from six times the
   shoelace area is checked to enclose exactly gap / 3 such owners. The step
   below uses the shoelace areas.
2. Readings are recomputed in face space only (m' = m - (h/A) x, x' = x + h K m',
   seam change h (C m')), in exact rationals, for the published receivers and
   for the first nonzero listener readings.
3. An ideal honeycomb torus built from coordinates checks the mode count
   (seams = rank D + rank C + 2 harmonic) and the closed-form Bloch spectrum.
4. The lowest Dirichlet eigenvalue of the R = 32 archived patch is recomputed on
   the walk chart and compared with the main script.
5. Speeds. An effective-medium speed from the abstained fraction (bond
   effective-medium theory) and the long-wave speed from the disc formula
   (j01 / rho) are compared with each other, with the SPEC speed on the fully
   enrolled control, and with the quench readings. Tolerances, chosen after the
   first full run and stated here: enrolled disc speeds within 1% of the SPEC
   speed; archived disc speeds within 2% of the effective-medium speed; the
   FFT-peak quench speed (declared model) within 5% of it; the enrolled quench
   speed within 2% of the SPEC speed. The bias of the linear-prediction speed
   against the effective-medium speed is reported, not required.
6. The declared dispersion fit (omega^2 = omega0^2 + c^2 k^2) is recomputed by
   closed-form regression from the stored quench frequencies and compared with
   the stored speeds, spreads and intercepts.
7. The Weyl count of the archived patch is recomputed on the walk chart: the
   lowest eigenvalues by shift-invert on the walk operator, counts by sorted
   search and the fit by the normal equations. The declared map k = omega / c
   uses the stored primary speed.
8. Post hoc diagnostics for the isotropy reading: the abstained fraction per
   developed bond direction, and the small-k speed per direction read from the
   stored quench frequencies (k <= 0.3, line through the origin).
The face-space recursion of item 2 also tests the cone independently: after n
counts the magnetic values are nonzero only on faces of ring n - 1 or less.
Run: python check_photon_field.py photon_field.json [--output PATH] [--source DIR]
Progress goes to stderr. The report goes to PATH, or to stdout without --output.
"""

import argparse
from collections import deque
from fractions import Fraction as Fr
import json
from pathlib import Path
import sys

import numpy as np
import scipy.sparse as sp

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from chart import Archive, MANIFEST, SOURCE, require  # noqa: E402

HF = Fr(1, 3)


def develop_rows(arc, rows, start):
    """Plane positions by a second, independent development (rotation by slot)."""
    a = 1 / np.sqrt(3)
    pos, ang = {start: np.zeros(2)}, {start: 0.0}
    q = deque([start])
    while q:
        i = q.popleft()
        for s in range(3):
            j = int(arc.g[i, s])
            if j not in rows:
                continue
            t = int(arc.v[i, s])
            th = np.radians(ang[i] + 120 * s)
            p = pos[i] + a * np.array([np.cos(th), np.sin(th)])
            if j not in pos:
                pos[j] = p
                ang[j] = ang[i] + 120 * (s - t) + 180
                q.append(j)
            else:
                require(np.allclose(pos[j], p, atol=1e-8), "development")
    return pos


class WalkChart:
    def __init__(self, arc, rows):
        self.rows = rows
        dec = {i: (np.asarray(arc.rows[i, 4:7]) >> 4) for i in rows}
        self.dec = dec
        is_seam = lambda i, s: dec[i][s] != 3
        used = set()
        faces = []
        for i in sorted(rows):
            for s in range(3):
                j = int(arc.g[i, s])
                if not is_seam(i, s) or (i, s) in used:
                    continue
                walk, corners, ok = [], 0, True
                ci, cs = i, s
                while True:
                    used.add((ci, cs))
                    cj = int(arc.g[ci, cs])
                    if cj not in rows:
                        ok = False
                        break
                    walk.append((ci, cj))
                    t = int(arc.v[ci, cs])
                    # next enrolled slot after t in rotation order at cj
                    for step in (1, 2, 3):
                        u = (t + step) % 3
                        if is_seam(cj, u):
                            break
                    corners += step
                    ci, cs = cj, u
                    if (ci, cs) == (i, s):
                        break
                    if len(walk) > 400:
                        ok = False
                        break
                faces.append(dict(walk=walk, corners=corners, complete=ok))
        self.faces = faces
        # directed seam -> face
        self.face_of = {}
        for f, F in enumerate(faces):
            for d in F["walk"]:
                self.face_of[d] = f

    def areas_shoelace(self, pos):
        out = []
        for F in self.faces:
            if not F["complete"]:
                out.append(None)
                continue
            p = np.array([pos[a] for a, _ in F["walk"]])
            x, y = p[:, 0], p[:, 1]
            area = 0.5 * abs(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))
            out.append(area / (np.sqrt(3) / 2))
        return out


def inside(poly, pts):
    """Even-odd ray test of points against a closed polygon."""
    x, y = pts[:, 0], pts[:, 1]
    res = np.zeros(len(pts), bool)
    n = len(poly)
    for k in range(n):
        (x1, y1), (x2, y2) = poly[k], poly[(k + 1) % n]
        cross = ((y1 > y) != (y2 > y)) & (x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-300) + x1)
        res ^= cross
    return res


def explain_area_mismatch(W, pf, areas, pos):
    """A face walk follows enrolled seams only. It never reaches owners inside the
    face that have no enrolled path to its boundary (an owner with three
    abstentions, or two owners joined by one seam and otherwise abstained), so it
    misses their corners. Check that three corners per enclosed owner account for
    every face whose walked corner count differs from six times its shoelace area."""
    ids = np.array(sorted(i for i in W.rows if i in pos))
    pts = np.array([pos[i] for i in ids])
    out = []
    for f in pf:
        F = W.faces[f]
        gap = 6 * areas[f] - F["corners"]
        if abs(gap) < 1e-6:
            continue
        poly = np.array([pos[u] for u, _ in F["walk"]])
        lo, hi = poly.min(axis=0) - 1e-6, poly.max(axis=0) + 1e-6
        box = np.all((pts >= lo) & (pts <= hi), axis=1)
        on_walk = set(u for u, _ in F["walk"])
        cand = [k for k in np.flatnonzero(box) if int(ids[k]) not in on_walk]
        k = int(inside(poly, pts[cand]).sum()) if cand else 0
        out.append((round(float(gap), 6), 3 * k))
    return out


def patch_from_walk(W, src, R, areas):
    a, b = src
    f0 = [W.face_of[(a, b)], W.face_of[(b, a)]]
    adj = {}
    for (u, v), f in W.face_of.items():
        g = W.face_of.get((v, u))
        if g is not None and g != f:
            adj.setdefault(f, set()).add(g)
    ring = {f: 0 for f in f0}
    fr = list(f0)
    for r in range(1, R + 2):
        nxt = []
        for f in fr:
            for g in adj.get(f, ()):
                if g not in ring:
                    ring[g] = r
                    nxt.append(g)
        fr = nxt
    bad = [r for f, r in ring.items() if not W.faces[f]["complete"]]
    Reff = min([R] + [r - 1 for r in bad])
    pf = sorted(f for f, r in ring.items() if r <= Reff)
    return pf, ring, Reff


def face_space_exact(W, pf, areas, E0, T, readers, ring=None):
    """m' = m - (h/A)x, x' = x + h K m'; reading change h(C m') on each reader seam.

    With `ring` given, also checks the cone: after n counts m is nonzero only on
    faces of ring <= n - 1 and x only on faces of ring <= n.
    """
    idx = {f: k for k, f in enumerate(pf)}
    rk = [ring[f] for f in pf] if ring is not None else None
    cone = True
    # seam incidence restricted to patch faces: seam (u<v) -> {face: coef}
    inc = {}
    for f in pf:
        for (u, v) in W.faces[f]["walk"]:
            key, c = ((u, v), 1) if u < v else ((v, u), -1)
            inc.setdefault(key, {})
            inc[key][idx[f]] = inc[key].get(idx[f], 0) + c
    for key in list(inc):
        inc[key] = {k: c for k, c in inc[key].items() if c}
    # K = C^T C on patch faces
    K = [dict() for _ in pf]
    for key, d in inc.items():
        for f1, c1 in d.items():
            for f2, c2 in d.items():
                K[f1][f2] = K[f1].get(f2, 0) + c1 * c2
    wA = [Fr(6, int(round(6 * areas[f]))) * HF for f in pf]
    x = [Fr(0)] * len(pf)
    for (u, v), val in E0.items():
        key, c = ((u, v), 1) if u < v else ((v, u), -1)
        for f, cf in inc.get(key, {}).items():
            x[f] += cf * c * Fr(val)
    m = [Fr(0)] * len(pf)
    out = {r: [Fr(0)] for r in readers}
    for n in range(1, T + 1):
        m = [m[k] - wA[k] * x[k] for k in range(len(pf))]
        x = [x[k] + HF * sum(c * m[j] for j, c in K[k].items()) for k in range(len(pf))]
        if rk is not None:
            cone = cone and all(rk[k] <= n - 1 for k in range(len(pf)) if m[k])
            cone = cone and all(rk[k] <= n for k in range(len(pf)) if x[k])
        for (u, v) in readers:
            key, c = ((u, v), 1) if u < v else ((v, u), -1)
            inc_r = inc.get(key, {})
            out[(u, v)].append(out[(u, v)][-1] + c * HF * sum(cf * m[f] for f, cf in inc_r.items()))
    out["cone"] = cone
    return out


def walk_operator(W, pf, areas):
    """A^-1/2 C^T C A^-1/2 on the walk chart (frozen exterior) and the face areas."""
    idx = {f: k for k, f in enumerate(pf)}
    rows, cols, vals, seam_id = [], [], [], {}
    for f in pf:
        for (u, v) in W.faces[f]["walk"]:
            key, c = ((u, v), 1) if u < v else ((v, u), -1)
            sid = seam_id.setdefault(key, len(seam_id))
            rows.append(sid)
            cols.append(idx[f])
            vals.append(c)
    C = sp.csr_matrix((vals, (rows, cols)), shape=(len(seam_id), len(pf)))
    C.sum_duplicates()
    a = np.array([areas[f] for f in pf])
    M = sp.diags(1 / np.sqrt(a)) @ (C.T @ C) @ sp.diags(1 / np.sqrt(a))
    return M.tocsc(), a


def lowest_eigs_walk(W, pf, areas, k):
    """The k lowest eigenvalues of the walk operator (sorted) and the patch area."""
    import scipy.sparse.linalg as sla

    M, a = walk_operator(W, pf, areas)
    v0 = np.random.default_rng(7).standard_normal(len(pf))
    lam = sla.eigsh(M, k=k, sigma=-1e-6, which="LM", return_eigenvectors=False, v0=v0)
    return np.sort(lam), float(np.sqrt(3) / 2 * a.sum())


def lowest_eig_walk(W, pf, areas):
    """Lowest eigenvalue on the walk chart and the radius of the disc of equal area."""
    lam, area = lowest_eigs_walk(W, pf, areas, 1)
    return float(lam[0]), float(np.sqrt(area / np.pi))


def weyl_b_walk(lam, area, c, kmax=0.4):
    """b = 4 pi alpha / area from N(k) = alpha k^2 + beta k, with k = 2 arcsin(sqrt(lam) / 6) / c."""
    kk = np.sort(2 * np.arcsin(np.sqrt(np.clip(lam, 0, None)) / 6) / c)
    require(kk[-1] > kmax, "Weyl window exceeds computed eigenvalues")
    ks = np.linspace(0.15, kmax, 26)
    N = np.searchsorted(kk, ks, side="right").astype(float)
    X = np.stack([ks**2, ks], axis=1)
    alpha, beta = np.linalg.solve(X.T @ X, X.T @ N)
    return float(4 * np.pi * alpha / area)


def declared_fit(kap, om, lo, hi):
    """Closed-form regression of omega^2 on k^2: speed and signed intercept."""
    m = (kap >= lo - 1e-9) & (kap <= hi + 1e-9)
    x, y = kap[m] ** 2, np.asarray(om)[m] ** 2
    c2 = np.sum((x - x.mean()) * (y - y.mean())) / np.sum((x - x.mean()) ** 2)
    a = y.mean() - c2 * x.mean()
    return float(np.sqrt(c2)), float(np.sign(a) * np.sqrt(abs(a)))


def torus(L=24):
    """Ideal honeycomb torus from coordinates: counts and Bloch spectrum."""
    # faces at (i, j); seams between face (i,j) and its +a1, +a2, +a2-a1 neighbours
    F = L * L
    fid = lambda i, j: (i % L) * L + (j % L)
    rows, cols, vals = [], [], []
    s = 0
    for i in range(L):
        for j in range(L):
            for di, dj in ((1, 0), (0, 1), (-1, 1)):
                rows += [s, s]
                cols += [fid(i, j), fid(i + di, j + dj)]
                vals += [1, -1]
                s += 1
    C = sp.csr_matrix((vals, (rows, cols)), shape=(s, F)).toarray().astype(float)
    # owners: up(i,j) = {(i,j),(i+1,j),(i,j+1)}, down(i,j) = {(i+1,j),(i,j+1),(i+1,j+1)}
    tri = lambda i, j, up: 2 * fid(i, j) + (0 if up else 1)
    D = np.zeros((2 * F, 3 * F))
    s = 0
    for i in range(L):
        for j in range(L):
            ends = {
                (1, 0): (tri(i, j, True), tri(i, j - 1, False)),
                (0, 1): (tri(i, j, True), tri(i - 1, j, False)),
                (-1, 1): (tri(i - 1, j, True), tri(i - 1, j, False)),
            }
            for d in ((1, 0), (0, 1), (-1, 1)):
                u, v = ends[d]
                D[u, s] += 1
                D[v, s] -= 1
                s += 1
    require(np.all(np.abs(D).sum(axis=1) == 3), "trivalent owners")
    rankD = np.linalg.matrix_rank(D)
    rankC = np.linalg.matrix_rank(C)
    lam = np.sort(np.linalg.eigvalsh(C.T @ C))
    ks = [(2 * np.pi * p / L, 2 * np.pi * q / L) for p in range(L) for q in range(L)]
    closed = np.sort([6 - 2 * (np.cos(k1) + np.cos(k2) + np.cos(k2 - k1)) for k1, k2 in ks])
    return dict(
        faces=F,
        seams=3 * F,
        rank_C=int(rankC),
        rank_D=int(rankD),
        harmonic=int(3 * F - rankD - rankC),
        spectrum_max_abs_diff=float(np.max(np.abs(lam - closed))),
        static_modes=int(3 * F - rankC),
    )


def log(*a):
    """Progress goes to stderr; the report goes to --output or stdout."""
    print(*a, file=sys.stderr, flush=True)


def main(result_path, source, output=None):
    res = json.loads(Path(result_path).read_text())
    require(res["manifest_sha256"] == MANIFEST, "manifest")
    arc = Archive(source)
    report = {}
    srcs = {
        "S0_signal": ((1358954742, 1358954748), (1358954730, 1358954733)),
        "S1_signal": ((3740017086, 3740017087), (3740017061, 3740017069)),
        "W0_cancel": ((1358956473, 1358956478), (1358956429, 1358956431)),
        "W0_markers": ((1358954566, 1358954572), (1358954565, 1358954573)),
        "W1_markers": ((3740016294, 3740016300), (3740016293, 3740016301)),
    }
    # 1 + 2: walk chart, shoelace areas, face-space exact readings
    for name, (seam, rec) in srcs.items():
        a, b = arc.row_of(seam[0]), arc.row_of(seam[1])
        rows = set(arc.owners([a, b], 4 * 16 + 40))
        W = WalkChart(arc, rows)
        pos = develop_rows(arc, rows, a)
        areas = W.areas_shoelace(pos)
        corner_areas = [F["corners"] / 6 for F in W.faces]
        pf, ring, Reff = patch_from_walk(W, (a, b), 16, areas)
        mism = sum(1 for f in pf if abs(areas[f] - corner_areas[f]) > 1e-9)
        expl = explain_area_mismatch(W, pf, areas, pos)
        require(len(expl) == mism and all(abs(g - k) < 1e-6 for g, k in expl), f"{name} area mismatch {expl}")
        main = res["P1_published_receipts"]["chart"][name]
        require(Reff == main["patch"]["rings"], f"{name} rings {Reff}")
        require(len(pf) == main["patch"]["faces"], f"{name} faces {len(pf)} vs {main['patch']['faces']}")
        require(abs(sum(areas[f] for f in pf) - main["patch"]["hexagons"]) < 1e-6, f"{name} area")
        ra, rb = arc.row_of(rec[0]), arc.row_of(rec[1])
        e = int(arc.e[a, [s for s in range(3) if int(arc.g[a, s]) == b][0]])
        out = face_space_exact(W, pf, areas, {(a, b): e}, 4, [(ra, rb)], ring=ring)
        require(out["cone"], f"{name} cone")
        vals = [str(x) for x in out[(ra, rb)][1:]]
        require(vals == main["receiver_counts_1_to_4"], f"{name} {vals} vs {main['receiver_counts_1_to_4']}")
        rep = dict(
            rings=Reff,
            faces=len(pf),
            area_shoelace_vs_corners_mismatch=mism,
            mismatch_explained_by_enclosed_owners=True,
            receiver=vals,
        )
        if name in ("S0_signal", "S1_signal"):
            c = res["C_listeners"][name]
            readers = []
            for L in c["listeners"]:
                r = arc.row_of(L["offset"])
                for s in range(3):
                    readers.append((r, int(arc.g[r, s])))
            T = c["counts_exact"]
            outL = face_space_exact(W, pf, areas, {(a, b): e}, T, readers, ring=ring)
            require(outL["cone"], f"{name} cone over {T} counts")
            rep["cone_face_space_counts"] = T
            agree = 0
            for L in c["listeners"]:
                r = arc.row_of(L["offset"])
                for s, p in zip(range(3), L["seams"]):
                    ser = outL[(r, int(arc.g[r, s]))]
                    n1 = next((n for n, x in enumerate(ser) if n and x != 0), None)
                    v1 = str(ser[n1]) if n1 else "0"
                    require(n1 == p["first_count"] and v1 == p["value"], f"{name} listener {L['offset']} slot {s}")
                    agree += 1
            rep["listener_seams_agreeing"] = agree
        report[name] = rep
        log(name, rep)
    # 3 torus
    report["torus"] = torus()
    t = report["torus"]
    require(t["rank_C"] == t["faces"] - 1 and t["rank_D"] == 2 * t["faces"] - 1 and t["harmonic"] == 2 and t["spectrum_max_abs_diff"] < 1e-9, "torus")
    log("torus", t)
    # 4 lowest Dirichlet eigenvalue of the R = 32 archived patch on the walk chart
    a, b = arc.row_of(1358954742), arc.row_of(1358954748)
    rows32 = set(arc.owners([a, b], 4 * 32 + 40))
    W32 = WalkChart(arc, rows32)
    pos32 = develop_rows(arc, rows32, a)
    areas32 = W32.areas_shoelace(pos32)
    pf32, _, R32 = patch_from_walk(W32, (a, b), 32, areas32)
    lam32, rho32 = lowest_eig_walk(W32, pf32, areas32)
    main32 = [r for r in res["B3_finite_size_intercept"]["archived"] if r["rings"] == R32]
    require(len(main32) == 1, "R = 32 row")
    require(abs(lam32 / main32[0]["lambda_min"] - 1) < 1e-8 and abs(rho32 / main32[0]["rho"] - 1) < 1e-12, "lowest eigenvalue")
    report["lowest_eigenvalue_R32_walk_chart"] = dict(rings=R32, faces=len(pf32), lambda_min=lam32, rho=rho32, main_lambda_min=main32[0]["lambda_min"])
    log("lowest eigenvalue", report["lowest_eigenvalue_R32_walk_chart"])
    # 5 speeds. Effective medium: abstained gateways join two faces (infinite
    # coupling); bond effective-medium theory on the triangular face lattice
    # (z = 6) gives conductance 1/(1 - 3p), so c = h sqrt(3/2) / sqrt(1 - 3p).
    c_spec = (1 / 3) * np.sqrt(1.5)
    a, b = arc.row_of(1358954742), arc.row_of(1358954748)
    rows = arc.owners([a, b], 200)
    dec = np.array([np.asarray(arc.rows[i, 4:7]) >> 4 for i in sorted(rows)])
    p_ab = float(np.mean(dec == 3))
    c_emt = c_spec / np.sqrt(1 - 3 * p_ab)
    report["effective_medium"] = dict(abstained_fraction=p_ab, owners=len(rows), c_emt=float(c_emt))
    log("effective medium", report["effective_medium"])
    # disc formula j01 / rho on the lowest Dirichlet eigenvalue, R >= 32
    j01 = 2.404825557695773
    sp_est = {}
    for label in ("archived", "fully_enrolled_control"):
        rows_ = res["B3_finite_size_intercept"][label]
        big = [r for r in rows_ if r["rings"] >= 32]
        sp_est[label] = [r["omega_min"] * r["rho"] / j01 for r in big]
    report["speed_from_lowest_eigenvalue"] = sp_est
    for v in sp_est["fully_enrolled_control"]:
        require(abs(v / c_spec - 1) < 0.01, "enrolled disc speed vs SPEC")
    for v in sp_est["archived"]:
        require(abs(v / c_emt - 1) < 0.02, "archived disc speed vs effective medium")
    B = res["B_dispersion"]
    fk = "fft_peak_declared_0p1_0p5"
    quench = dict(
        archived_linear_prediction_declared=B["archived"]["c_mean"],
        archived_linear_prediction_post_hoc_quartic=B["archived"]["post_hoc_quartic_0p1_0p6"]["c_mean"],
        archived_fft_peak_declared=B["archived"][fk]["c_mean"],
        enrolled_linear_prediction_declared=B["fully_enrolled_control"]["c_mean"],
        enrolled_fft_peak_declared=B["fully_enrolled_control"][fk]["c_mean"],
    )
    report["speed_from_quench"] = quench
    require(abs(quench["archived_fft_peak_declared"] / c_emt - 1) < 0.05, "FFT-peak speed vs effective medium")
    require(abs(quench["enrolled_linear_prediction_declared"] / c_spec - 1) < 0.02, "enrolled quench speed vs SPEC")
    report["speed_relative_to_effective_medium_reported_not_required"] = {
        k: float(v / c_emt - 1) for k, v in quench.items() if k.startswith("archived")
    } | {"disc_R" + str(r["rings"]): float(r["omega_min"] * r["rho"] / j01 / c_emt - 1)
         for r in res["B3_finite_size_intercept"]["archived"] if r["rings"] >= 32}
    log("speed", sp_est, quench, report["speed_relative_to_effective_medium_reported_not_required"])
    # 6 declared fit recomputed from the stored frequencies (closed form)
    kap = np.round(np.arange(0.05, 1.51, 0.05), 4)
    refit = {}
    for label in ("archived", "fully_enrolled_control", "gapped_control"):
        for key, okey, lo, hi in (("fit", "omega", 0.1, 0.6), ("fft_peak_fit", "fft_peak_omega", 0.1, 0.5)):
            per = [declared_fit(kap, v[okey], lo, hi) for v in B[label]["reader_2d"].values()]
            cs = [x[0] for x in per]
            g0 = float(np.mean([x[1] for x in per]))
            spread = float((max(cs) - min(cs)) / np.mean(cs))
            stored = B[label] if key == "fit" else B[label][fk]
            require(abs(np.mean(cs) / stored["c_mean"] - 1) < 1e-4, f"refit speed {label} {key}")
            require(abs(spread - stored["c_spread_relative"]) < 1e-3, f"refit spread {label} {key}")
            require(abs(g0 - stored["omega0_mean"]) < 1e-3, f"refit intercept {label} {key}")
            refit[f"{label}_{key}"] = dict(c_mean=float(np.mean(cs)), spread=spread, omega0_mean=g0)
    report["declared_fit_recomputed"] = refit
    log("declared fit", refit)
    # 7 Weyl count of the archived patch on the walk chart
    wa = res["A3_weyl"]["archived"]
    rowsW = set(arc.owners([a, b], 4 * wa["rings"] + 40))
    WW = WalkChart(arc, rowsW)
    posW = develop_rows(arc, rowsW, a)
    areasW = WW.areas_shoelace(posW)
    pfW, _, RWk = patch_from_walk(WW, (a, b), wa["rings"], areasW)
    require(RWk == wa["rings"] and len(pfW) == wa["faces"], "Weyl patch")
    lamW, areaW = lowest_eigs_walk(WW, pfW, areasW, wa["eigenvalues_used"])
    require(abs(areaW / wa["area"] - 1) < 1e-9, "Weyl patch area")
    bW = weyl_b_walk(lamW, areaW, B["archived"]["c_mean"])
    require(abs(bW - wa["b"]) < 1e-6, f"Weyl b {bW} vs {wa['b']}")
    report["weyl_walk_chart"] = dict(
        rings=RWk, faces=len(pfW), eigenvalues=len(lamW), b_declared_speed=bW, main_b=wa["b"],
        b_at_effective_medium_speed_reported_not_required=weyl_b_walk(lamW, areaW, c_emt),
        b_at_disc_speeds_reported_not_required=[weyl_b_walk(lamW, areaW, v) for v in sp_est["archived"]],
    )
    log("weyl", report["weyl_walk_chart"])
    # 8 post hoc isotropy diagnostics (no criterion)
    pos = develop_rows(arc, set(rows), a)
    cls = np.zeros(3)
    ab = np.zeros(3)
    for i in rows:
        di = np.asarray(arc.rows[i, 4:7]) >> 4
        for s in range(3):
            j = int(arc.g[i, s])
            if j not in pos or j < i:
                continue
            d = pos[j] - pos[i]
            k = int(np.round((np.degrees(np.arctan2(d[1], d[0])) % 180) / 60)) % 3
            cls[k] += 1
            ab[k] += di[s] == 3
    report["post_hoc_abstained_fraction_by_bond_direction"] = dict(
        bond_angle_classes_deg=[0, 60, 120], bonds=[int(x) for x in cls], abstained_fraction=[float(x) for x in ab / cls]
    )
    small = {}
    for label in ("archived", "fully_enrolled_control"):
        per = {}
        for ang, v in res["B_dispersion"][label]["reader_2d"].items():
            om = np.array(v["omega"])
            m = kap <= 0.3 + 1e-9
            per[ang] = float(np.dot(kap[m], om[m]) / np.dot(kap[m], kap[m]))
        cs = list(per.values())
        small[label] = dict(speed_by_direction=per, mean=float(np.mean(cs)), spread_relative=float((max(cs) - min(cs)) / np.mean(cs)))
    report["post_hoc_small_k_speed_by_direction"] = small
    log("post hoc", report["post_hoc_abstained_fraction_by_bond_direction"], small)
    text = json.dumps(report, indent=1) + "\n"
    if output is None:
        sys.stdout.write(text)
    else:
        Path(output).write_text(text)
    log("all checks passed")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("result", type=Path)
    ap.add_argument("--output", type=Path, default=None, help="write the report here (default: stdout)")
    ap.add_argument("--source", type=Path, default=SOURCE)
    args = ap.parse_args()
    main(args.result, args.source, args.output)
