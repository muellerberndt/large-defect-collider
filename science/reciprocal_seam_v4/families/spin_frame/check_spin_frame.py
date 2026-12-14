"""Independent check of spin_frame.json by another route.

Frames from an eigendecomposition of the cell Laplacian, cell distances from adjacency powers, journal versions from
scipy breadth-first search on the enrolled graph, faces from Dijkstra on a punctured ball, classical scaling by dense
LAPACK, an independent reconstruction by stress majorization (SMACOF) from the graph's Laplacian embedding, and
rotations by Horn's quaternion method. Exits non-zero on any disagreement.

Run from the Collider root. RER names the research checkout (default: reverse-engineering-reality beside the
Collider root). BUILDER, optional, names the sphere builder of the simulator source (fedgeom.py, not in this
repository).
    RER=/path/to/reverse-engineering-reality BUILDER=/path/to/fedgeom.py OPENBLAS_NUM_THREADS=1 python3 -B \
        science/reciprocal_seam_v4/families/spin_frame/check_spin_frame.py --spheres "$SPHERES" --slice "$SLICE" \
        --result science/reciprocal_seam_v4/families/spin_frame/spin_frame.json
"""

import argparse
import ast
from hashlib import sha256
from itertools import combinations
import json
import os
from pathlib import Path
import re
import sys

import numpy as np
from scipy import linalg as sla
from scipy import sparse
from scipy.sparse import csgraph
from scipy.sparse.linalg import eigsh

RER = Path(os.environ.get("RER") or Path(__file__).resolve().parents[4].parent / "reverse-engineering-reality")
sys.path.insert(0, str(RER))
FAILS = []
ASSERTIONS = [0]


def ok(cond, what):
    ASSERTIONS[0] += 1
    if not cond:
        FAILS.append(what)
        print("FAIL", what)


def deg(c):
    return np.degrees(np.arccos(np.clip(c, -1, 1)))


def sha(path):
    return sha256(Path(path).read_bytes()).hexdigest()


def cell_seams(rer):
    text = (rer / "model/executable_model/carrier.py").read_text()
    block = re.search(r"CELL_SEAMS = \(([\s\S]*?)\n\)", text).group(1)
    return [(int(a), int(b)) for a, b in re.findall(r"\((\d+), (\d+)\)", block)]


def eigen_frames(seams):
    a = np.zeros((12, 12))
    for x, y in seams:
        a[x, y] = a[y, x] = 1
    lam, vec = np.linalg.eigh(5 * np.eye(12) - a)
    out = {}
    for name, target in (("v", 5 - 5**0.5), ("w", 5 + 5**0.5)):
        cols = np.flatnonzero(abs(lam - target) < 1e-9)
        ok(len(cols) == 3, f"eigenspace {name} has dimension 3")
        f = vec[:, cols]
        out[name] = f / np.linalg.norm(f, axis=1)[:, None]
    hops = np.full((12, 12), 99)
    power = np.eye(12)
    for k in range(4):
        hops[(power > 0) & (hops == 99)] = k
        power = power @ (a + np.eye(12))
    return out, hops, a


def horn(e, d):
    """Optimal proper rotation by Horn's quaternion method."""
    s = e.T @ d
    sxx, sxy, sxz, syx, syy, syz, szx, szy, szz = s.ravel()
    n = np.array([
        [sxx + syy + szz, syz - szy, szx - sxz, sxy - syx],
        [syz - szy, sxx - syy - szz, sxy + syx, szx + sxz],
        [szx - sxz, sxy + syx, -sxx + syy - szz, syz + szy],
        [sxy - syx, szx + sxz, syz + szy, -sxx - syy + szz]])
    lam, vec = np.linalg.eigh(n)
    q0, q1, q2, q3 = vec[:, -1]
    return np.array([
        [q0*q0+q1*q1-q2*q2-q3*q3, 2*(q1*q2-q0*q3), 2*(q1*q3+q0*q2)],
        [2*(q1*q2+q0*q3), q0*q0-q1*q1+q2*q2-q3*q3, 2*(q2*q3-q0*q1)],
        [2*(q1*q3-q0*q2), 2*(q2*q3+q0*q1), q0*q0-q1*q1-q2*q2+q3*q3]])


def alpha_max(e, d):
    r = horn(e, d)
    return max(deg((r @ e[k]) @ d[k] / np.linalg.norm(d[k])) for k in range(3))


def classical_dense(dsq):
    n = len(dsq)
    r = dsq.mean(axis=1)
    b = -0.5 * (dsq - r[:, None] - r[None, :] + r.mean())
    lam, vec = sla.eigh(b, subset_by_index=[n - 3, n - 1], driver="evr")
    return vec * np.sqrt(np.maximum(lam, 0))[None, :]


def smacof(dist, x0, iterations=300):
    n = len(dist)
    x = x0.copy()
    for _ in range(iterations):
        sq = (x * x).sum(axis=1)
        d = sq[:, None] + sq[None, :] - 2.0 * (x @ x.T)
        np.maximum(d, 1e-12, out=d)
        np.sqrt(d, out=d)
        np.fill_diagonal(d, 1.0)
        b = -dist / d
        np.fill_diagonal(b, 0.0)
        np.fill_diagonal(b, -b.sum(axis=1))
        x = b @ x / n
    return x


def spectral(adj, n):
    lap = csgraph.laplacian(adj.astype(float))
    if n <= 400:
        lam, vec = np.linalg.eigh(lap.toarray())
        return vec[:, 1:4]
    lam, vec = eigsh(lap, k=4, sigma=-0.01, which="LM", v0=np.random.default_rng(3).random(n))
    order = np.argsort(lam)
    return vec[:, order[1:4]]


def wilson_bounds(k, n, z=1.959963984540054):
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * np.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return c - h, c + h


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--spheres", required=True)
    ap.add_argument("--slice", required=True)
    ap.add_argument("--builder", default=os.environ.get("BUILDER", ""),
                    help="the sphere builder of the simulator source (fedgeom.py, not in this repository); optional")
    ap.add_argument("--result", required=True)
    args = ap.parse_args()
    rer, spheres = RER, Path(args.spheres)
    res = json.loads(Path(args.result).read_bytes())

    # --- recorded inputs, by repository-relative name
    for name, digest in res["inputs"]["research_checkout"].items():
        ok(sha(rer / name) == digest, f"research input {name}")
    ok(all(res["rer_inputs_identical_at"].values()), "research inputs identical at the recorded commits")
    obs = res["inputs"]["observations"]
    smani = json.loads((Path(args.slice) / "manifest.json").read_bytes())
    for name, digest in obs.items():
        top, _, rest = name.partition("/")
        if top == spheres.name:
            ok(sha(spheres / rest) == digest, f"observation input {name}")
        elif rest == "manifest.json":
            ok(sha(Path(args.slice) / rest) == digest, f"observation input {name}")
        else:
            ok(smani["files"][name]["sha256"] == digest, f"slice material {name} as in the manifest")
    seams = cell_seams(rer)
    fr, hops, adj12 = eigen_frames(seams)
    gram = {k: f @ f.T for k, f in fr.items()}

    # --- declared angles and covering radius
    for d in (1, 2, 3):
        for k in ("v", "w"):
            vals = [float(deg(gram[k][a, b])) for a in range(12) for b in range(12) if a != b and hops[a, b] == d]
            want = res["declared"]["angles_by_cell_distance_deg"][str(d)][k]
            ok(len(want) == 1 and np.allclose(vals, want[0], atol=1e-5), f"angles d={d} {k}")
    i = np.arange(200000) + 0.5
    pts = np.stack([np.cos(np.pi * (1 + 5**0.5) * i) * np.sqrt(1 - (1 - 2 * i / 200000) ** 2),
                    np.sin(np.pi * (1 + 5**0.5) * i) * np.sqrt(1 - (1 - 2 * i / 200000) ** 2),
                    1 - 2 * i / 200000], axis=1)
    for k in ("v", "w"):
        sampled = float(deg((pts @ fr[k].T).max(axis=1).min()))
        ok(sampled <= res["declared"]["covering_radius_deg"] + 1e-6 and
           res["declared"]["covering_radius_deg"] - sampled < 0.2, f"covering radius {k} {sampled}")

    # --- builder template (optional) and handedness through the oriented faces
    if args.builder and Path(args.builder).exists():
        ok(sha(args.builder) == res["inputs"]["builder"]["sha256"], "builder SHA-256")
        text = Path(args.builder).read_text()
        rows = re.search(r"PORT_VECTORS = np\.array\(\[([\s\S]*?)\], float\)", text).group(1)
        phi = (1 + 5**0.5) / 2
        tm = np.array([list(ast.literal_eval("(" + t.replace("PHI", repr(phi)) + ")"))
                       for t in re.findall(r"\(([^()]*)\)", rows)], float)
        tm /= np.linalg.norm(tm, axis=1)[:, None]
        ok(np.max(abs(tm @ tm.T - gram["v"])) < 1e-12, "template Gram equals the slow-frame Gram")
        ok(np.max(abs(tm @ tm.T - gram["w"])) > 0.5, "template Gram differs from the fast-frame Gram")
        from model.experiments.joined_seam.current_epoch import oriented_cell_frames
        from model.candidate_laws.reciprocal_seam.coupled.gauge.pointed_chart import cell_orientation
        from model.executable_model import carrier
        slow = np.asarray(oriented_cell_frames()[0].evalf(), dtype=float).T
        faces = set(cell_orientation(carrier.cell().faces()).values())
        st = {np.sign(np.linalg.det(tm[list(f)])) for f in faces}
        sv = {np.sign(np.linalg.det(slow[list(f)])) for f in faces}
        ok(len(st) == 1 and len(sv) == 1, "each frame orients every oriented face the same way")
        ok((st == sv) == (res["builder_level_1"]["orthogonal_map_v_to_template_det"] > 0), "template handedness")
        # Nearest-port gluing at Level 1 from the supplied centres
        fed = np.load(rer / "model/executable_model/carriers/FEDERATION_LEVEL1.npz")
        c = fed["cell_centers"].astype(float)
        z1 = np.load(spheres / "level1-seed2026120113.npz")
        nb, mo = z1["neighbors"].astype(int), z1["mouths"].astype(int)
        hit = 0
        for h in range(len(c)):
            nrm = c[h] / np.linalg.norm(c[h])
            ref = np.array([1.0, 0, 0]) if abs(nrm[2]) > 0.9 else np.array([0, 0, 1.0])
            tx = np.cross(ref, nrm)
            tx /= np.linalg.norm(tx)
            ty = np.cross(nrm, tx)
            for k in range(3):
                dvec = c[nb[h, k]] - c[h]
                loc = np.array([dvec @ tx, dvec @ ty, dvec @ nrm])
                hit += int(np.argmax(tm @ loc)) == mo[h, k]
        ok(f"{hit}/{3 * len(c)}" == res["builder_level_1"]["nearest_template_port_reproduces_mouths"],
           "nearest-port gluing")

    # --- spheres
    man = json.loads((spheres / "manifest.json").read_bytes())
    summary = {}
    for L, rec in res["spheres"].items():
        f = spheres / rec["archive"]
        run = next(r for r in man["runs"] if r["level"] == int(L))
        ok(sha(f) == run["archive_sha256"] == rec["archive_sha256"], f"archive {L}")
        z = np.load(f)
        nb, mo = z["neighbors"].astype(int), z["mouths"].astype(int)
        words = z["first_receipts"].astype(np.int64)
        enrolled = (z["primary_rows"][:, 4:7] >> 4) != 3
        n = len(nb)
        # cell-distance patterns
        pats = {}
        for t in mo:
            key = "".join(map(str, sorted(int(hops[t[a], t[b]]) for a, b in combinations(range(3), 2))))
            pats[key] = pats.get(key, 0) + 1
        ok(dict(sorted(pats.items())) == rec["level_1"]["patterns"], f"patterns {L}")
        # journal versions by breadth-first search on the enrolled graph
        r_, c_ = [], []
        for h in range(n):
            for k in range(3):
                if enrolled[h, k]:
                    r_.append(h)
                    c_.append(nb[h, k])
        g = sparse.csr_matrix((np.ones(len(r_)), (r_, c_)), shape=(n, n))
        bfs = csgraph.shortest_path(g, method="D", unweighted=True)
        stored = np.where(words == 65535, np.inf, words >> 4)
        ok(np.array_equal(bfs, stored), f"versions equal enrolled distances {L}")
        slot = words & 3
        reached = np.isfinite(bfs) & (bfs > 0)
        hh, jj = np.nonzero(reached)
        nxt = nb[hh, slot[hh, jj]]
        ok(np.all(bfs[nxt, jj] == bfs[hh, jj] - 1), f"ingress slot one closer {L}")
        least = np.ones(len(hh), bool)
        for k in range(3):
            closer = enrolled[hh, k] & (bfs[nb[hh, k], jj] == bfs[hh, jj] - 1) & (k < slot[hh, jj])
            least &= ~closer
        # faces by Dijkstra on the ball of radius 4 with the home removed
        full = sparse.csr_matrix((np.ones(3 * n), (np.repeat(np.arange(n), 3), nb.ravel())), shape=(n, n))
        sizes = {}
        for h in range(n):
            ball = np.flatnonzero(csgraph.dijkstra(full, unweighted=True, indices=h,
                                                   limit=4.5) <= 4) if n <= 400 else None
            if ball is None:
                frontier = {h}
                seen = {h}
                for _ in range(4):
                    frontier = {int(y) for x in frontier for y in nb[x]} - seen
                    seen |= frontier
                ball = np.array(sorted(seen))
            ball = ball[ball != h]
            sub = full[ball][:, ball]
            pos = {int(b): t for t, b in enumerate(ball)}
            dd = csgraph.shortest_path(sub, method="D", unweighted=True,
                                       indices=[pos[int(x)] for x in nb[h]])
            for a, b in combinations(range(3), 2):
                k = int(dd[a, pos[int(nb[h, b])]]) + 2 if np.isfinite(dd[a, pos[int(nb[h, b])]]) else None
                sizes[str(k)] = sizes.get(str(k), 0) + 1
        ok(dict(sorted(sizes.items())) == rec["level_1"]["face_sizes"], f"face sizes {L}")
        # per-home Level 1 angles (Level 1 sphere only stores them)
        if L == "1":
            for row in res["level_1_homes"]:
                t = row["mouths"]
                for name in ("v", "w"):
                    got = [float(deg(gram[name][t[a], t[b]])) for a, b in ((0, 1), (0, 2), (1, 2))]
                    ok(np.allclose(got, row[f"{name}_angles"], atol=1e-6), f"home {row['home']} {name} angles")
        # classical scaling by dense LAPACK reproduces the stored R1 pair angles and fits
        ph = rec["level_2b"]["per_home"]
        homes = ph["homes"]
        ver = np.where(words == 65535, -1, words >> 4)
        comp = np.flatnonzero(ver[homes[0]] >= 0)
        idx = {int(j): t for t, j in enumerate(comp)}
        dmat = ver[np.ix_(comp, comp)].astype(float)
        x = classical_dense(dmat**2)

        def dirs_of(xx):
            out = np.zeros((len(homes), 3, 3))
            for t, h in enumerate(homes):
                for k in range(3):
                    cvec = xx[idx[int(nb[h, k])]] - xx[idx[h]]
                    out[t, k] = cvec / np.linalg.norm(cvec)
            return out

        dr = dirs_of(x)
        ang = np.stack([deg(np.einsum("ij,ij->i", dr[:, a], dr[:, b])) for a, b in ((0, 1), (0, 2), (1, 2))], 1)
        ok(np.max(abs(ang - np.array(ph["pair_angle_R1"]))) < 2e-3, f"R1 pair angles {L}")
        mirror = res["spheres"][L]["level_2b"]["real"]["homes"]["mirror_choice"]
        mvar = {}
        chosen = {}
        for name in ("v", "w"):
            m = np.diag([1, 1, -1.0]) if mirror[name]["R1"] else np.eye(3)
            got = []
            for t, h in enumerate(homes):
                got.append(alpha_max(fr[name][mo[h]], dr[t] @ m.T))
            got = np.array(got)
            # The eigenbasis of the check may be a mirror image of the oriented frame: allow one global reflection.
            alt = np.array([alpha_max(fr[name][mo[h]], dr[t] @ (np.diag([1, 1, -1.0]) @ m).T)
                            for t, h in enumerate(homes)])
            e_got = np.max(abs(got - ph[f"alpha_max_{name}"]))
            e_alt = np.max(abs(alt - ph[f"alpha_max_{name}"]))
            mvar[name] = m if e_got <= e_alt else np.diag([1, 1, -1.0]) @ m
            chosen[name] = got if e_got <= e_alt else alt
            ok(min(e_got, e_alt) < 2e-3, f"R1 rigid fit {name} {L} ({min(e_got, e_alt)})")
        # Post hoc: median residual of the homes with all three contacts enrolled, by pattern
        tri_p = ["".join(map(str, sorted(int(hops[mo[h][a], mo[h][b]]) for a, b in ((0, 1), (0, 2), (1, 2)))))
                 for h in homes]
        all_enr = np.array([bool(enrolled[h].all()) for h in homes])
        stored_med = rec["level_2b"]["real"]["homes"]["post_hoc_all_contacts_enrolled"]["alpha_max_median_deg"]
        for name in ("v", "w"):
            for pat, val in stored_med[name].items():
                sel = all_enr & np.array([q == pat for q in tri_p])
                ok(abs(float(np.median(chosen[name][sel])) - val) < 2e-3, f"enrolled median {name} {pat} {L}")
        # R2 degeneracy: second and third eigenvalues of the local scaling, by a full dense spectrum
        degenerate = []
        for h in homes:
            ball = np.flatnonzero(np.isfinite(bfs[h]) & (bfs[h] <= 3))
            dsq = bfs[np.ix_(ball, ball)] ** 2
            cen = np.eye(len(ball)) - 1.0 / len(ball)
            lam = np.sort(np.linalg.eigvalsh(-0.5 * cen @ dsq @ cen))[::-1]
            if lam[1] - lam[2] <= 1e-8 * lam[0]:
                degenerate.append(int(h))
        r2d = rec["level_2b"]["R2_degenerate_homes"]
        ok(degenerate == r2d["homes"] and len(degenerate) == r2d["count"], f"R2 degenerate homes {L} ({len(degenerate)})")
        # K1: the relabellings are not automorphisms, and the kept fractions follow from the cell distances
        seam_set = {tuple(sorted(e)) for e in seams}
        real222 = np.array([q == "222" for q in tri_p])
        k1 = rec["level_2b"]["controls"]["K1_distribution"]
        for draw in k1["draws"]:
            rng = np.random.default_rng(draw["seed"])
            while True:
                pm = rng.permutation(12)
                if not all(tuple(sorted((int(pm[a]), int(pm[b])))) in seam_set for a, b in seams):
                    break
            ok(pm.tolist() == draw["permutation"], f"K1 permutation seed {draw['seed']} {L}")
            kept = np.mean([all(hops[pm[mo[h][a]], pm[mo[h][b]]] == 2 for a, b in ((0, 1), (0, 2), (1, 2)))
                            for h, r in zip(homes, real222, strict=True) if r])
            ok(abs(kept - draw["real_222_triples_kept_at_mutual_distance_2"]) < 1e-6, f"K1 kept seed {draw['seed']} {L}")
        # Ingress bearings from the dense positions and quaternion fits
        bear = res["spheres"][L]["level_2b"]["real"]["post_hoc_ingress_bearings"]
        keys_b = ("match_chord", "match_v", "match_w", "v_equals_w")
        tally = {k: dict(origins=0, **{q: 0 for q in keys_b}) for k in ("all", "unique")}
        coincident = 0
        for t, h in enumerate(homes):
            gv = {"chord": dr[t]}
            for name in ("v", "w"):
                e = fr[name][mo[h]]
                r = horn(e, dr[t] @ mvar[name].T)
                gv[name] = (e @ r.T) @ mvar[name]
            sel = comp[ver[h, comp] >= 2]
            o = x[[idx[int(j)] for j in sel]] - x[idx[h]]
            size = np.linalg.norm(o, axis=1)
            apart = size > 1e-6
            coincident += int((~apart).sum())
            sel, o = sel[apart], o[apart] / size[apart][:, None]
            recd = slot[h, sel]
            pred = {k: np.argmax(o @ q.T, axis=1) for k, q in gv.items()}
            closer = sum((enrolled[h, k] & (ver[nb[h, k], sel] == ver[h, sel] - 1)).astype(int) for k in range(3))
            for name, mask in (("all", np.ones(len(sel), bool)), ("unique", closer == 1)):
                tally[name]["origins"] += int(mask.sum())
                for k in ("chord", "v", "w"):
                    tally[name][f"match_{k}"] += int((pred[k][mask] == recd[mask]).sum())
                tally[name]["v_equals_w"] += int((pred["v"][mask] == pred["w"][mask]).sum())
        ok(coincident == bear["coincident_origins_left_out"], f"coincident origins {L} ({coincident})")
        for name in ("all", "unique"):
            ok(tally[name]["origins"] == bear[name]["origins"], f"bearing origins {L} {name}")
            for q in keys_b:
                diff = abs(tally[name][q] - bear[name][q]["count"])
                ok(diff <= max(2, 1e-4 * tally[name]["origins"]), f"bearing {q} {L} {name} ({diff})")
        # SMACOF from the Laplacian embedding: an independent reconstruction of the same journals
        sub_enr = g[comp][:, comp]
        x0 = spectral(sub_enr, len(comp))
        edge = np.mean([np.linalg.norm(x0[idx[h]] - x0[idx[int(nb[h, k])]]) for h in homes for k in range(3)
                        if enrolled[h, k]])
        xs = smacof(dmat, x0 / edge, iterations=300 if n <= 1280 else 150)
        ds = dirs_of(xs)
        angs = np.stack([deg(np.einsum("ij,ij->i", ds[:, a], ds[:, b])) for a, b in ((0, 1), (0, 2), (1, 2))], 1)
        rho = res["declared"]["covering_radius_deg"]
        u_pair = np.maximum(np.array(ph["u_pair"]), abs(angs - np.array(ph["pair_angle_R1"])))
        tri = mo[homes]
        pv = np.array([[gram["v"][t[a], t[b]] for a, b in ((0, 1), (0, 2), (1, 2))] for t in tri])
        votes = {"v": 0, "w": 0, "neither": 0, "no difference": 0}
        v_side_222 = []
        for t in range(len(homes)):
            pat = sorted(int(hops[tri[t][a], tri[t][b]]) for a, b in ((0, 1), (0, 2), (1, 2)))
            for q in range(3):
                if abs(pv[t, q]) < 1e-9 or abs(abs(pv[t, q]) - 1) < 1e-9:
                    votes["no difference"] += 1
                    continue
                side_v = (angs[t, q] - 90) * (deg(pv[t, q]) - 90) > 0
                if pat == [2, 2, 2]:
                    v_side_222.append(side_v)
                if abs(angs[t, q] - 90) <= u_pair[t, q]:
                    votes["neither"] += 1
                else:
                    votes["v" if side_v else "w"] += 1
        hv = {"v": 0, "w": 0, "both": 0, "neither": 0}
        al = {}
        for name in ("v", "w"):
            best = None
            for m in (np.eye(3), np.diag([1, 1, -1.0])):
                a_ = np.array([alpha_max(fr[name][mo[h]], ds[t] @ m.T) for t, h in enumerate(homes)])
                if best is None or (a_ <= rho).sum() > (best <= rho).sum():
                    best = a_
            al[name] = best
        for t in range(len(homes)):
            cv = al["v"][t] <= rho + max(ph["u_home_v"][t], abs(al["v"][t] - ph["alpha_max_v"][t]))
            cw = al["w"][t] <= rho + max(ph["u_home_w"][t], abs(al["w"][t] - ph["alpha_max_w"][t]))
            hv["v" if cv and not cw else "w" if cw and not cv else "both" if cv else "neither"] += 1
        nh = len(homes)
        lo_v, _ = wilson_bounds(hv["v"], nh)
        _, hi_w = wilson_bounds(hv["w"], nh)
        lo_w, _ = wilson_bounds(hv["w"], nh)
        _, hi_v = wilson_bounds(hv["v"], nh)
        verdict = "v" if lo_v > 0.5 and hi_w < 0.05 else ("w" if lo_w > 0.5 and hi_v < 0.05 else "no single frame")
        main_verdict = rec["level_2b"]["real"]["homes"]["verdict"]
        ok(verdict == main_verdict, f"SMACOF verdict {L}: {verdict} against {main_verdict}")
        summary[L] = dict(smacof_home_counts=hv, smacof_pair_votes=votes, verdict=verdict,
                          v_side_fraction_222_pairs=round(float(np.mean(v_side_222)), 4),
                          tie_rule_least_slot_fraction=round(float(least.mean()), 4))
        print(f"level {L}: SMACOF homes {hv}, pairs {votes}, verdict {verdict}; "
              f"(2,2,2) pairs on the v side {np.mean(v_side_222):.3f}; least-slot ties {least.mean():.4f}")

    # --- Level 202
    l2 = res["level_202"]
    mat = Path(args.slice) / "material"
    keys = np.memmap(mat / "keys.u64", "<u8", "r")
    for key, row in l2["slice_rows"].items():
        lo, hi = 0, len(keys)
        while lo < hi:
            mid = (lo + hi) // 2
            if int(keys[mid]) < int(key):
                lo = mid + 1
            else:
                hi = mid
        ok(lo == row["row"] and int(keys[lo]) == int(key), f"slice row {key}")
        ports = np.fromfile(mat / "ports.u8", dtype="u1", count=3, offset=3 * lo).tolist()
        nbr = np.fromfile(mat / "neighbors.u32", dtype="<u4", count=3, offset=12 * lo)
        ok(ports == row["mouths"] and [int(keys[j]) for j in nbr] == row["neighbour_keys"], f"slice ports {key}")
    o = l2["observer_0"]
    g3 = [o["gateway_ports"][k] for k in ("N1", "N2", "N3")]
    for name in ("v", "w"):
        got = [float(deg(gram[name][g3[a], g3[b]])) for a, b in ((0, 1), (0, 2), (1, 2))]
        ok(np.allclose(got, o[f"{name}_angles"], atol=1e-6), f"observer 0 {name} angles")
    panel = json.loads((rer / "model/candidate_laws/reciprocal_seam_v4/openwave/slice202/ranges.json").read_bytes())
    dm = np.array(panel["direct_records"], float)
    arr = np.array(panel["extra_home"]["arrivals"], float)

    def feasible(p, xx, t):
        p = np.asarray(p)
        xx = np.asarray(xx)
        good = all(dm[i, j] - 1 < np.linalg.norm(p[i] - p[j]) < dm[i, j] for i, j in combinations(range(7), 2))
        return good and all(arr[i] - t - 1 < np.linalg.norm(p[i] - xx) < arr[i] - t and
                            np.linalg.norm(p[i] - xx) > t for i in range(7))

    text = (rer / "model/candidate_laws/reciprocal_seam_v4/openwave/slice202/ranges_space.py").read_text()
    space = np.array([[float(a) for a in r] for r in re.findall(r"\((-?\d+), (-?\d+), (-?\d+)\)",
                                                                 re.search(r"SPACE = \[([\s\S]*?)\]", text).group(1))]) / 1000
    home = np.array([float(a) for a in re.search(r"HOME = \((-?\d+), (-?\d+), (-?\d+)\)", text).groups()]) / 1000
    emission = float(re.search(r"EMISSION = (\d+)", text).group(1))
    ok(feasible(space, home, emission), "committed witness satisfies the panel")
    given = {"ranges_space witness, z = .505": space}
    dv = json.loads((rer / "model/candidate_laws/reciprocal_seam_v4/openwave/row_26/dimension_volume.json").read_bytes())
    for case in dv["cases"]:
        pos = np.array(case["positions_milli"], float) / 1000
        given[f"dimension_volume, z = .{case['positions_milli'][2][2]}"] = pos
        ok(feasible(pos, home, emission), f"volume placement z = {pos[2][2]} satisfies the panel")
    ok(set(given) == set(l2["placements"]), "same three placements")
    for name, pos in given.items():
        got = l2["placements"][name]["neighbour_angles_deg"]
        for (a, b), lab in zip(((1, 2), (1, 3), (2, 3)), ("N1N2", "N1N3", "N2N3"), strict=True):
            ok(abs(float(deg(pos[a] @ pos[b] / np.linalg.norm(pos[a]) / np.linalg.norm(pos[b]))) - got[lab])
               < 1e-5, f"{name} angle {lab}")
    pred = {name: dict(zip(("N1N2", "N1N3", "N2N3"), o[f"{name}_angles"], strict=True)) for name in ("v", "w")}
    for mode, rr in l2["feasible_ranges_deg"].items():
        for lab, r in rr.items():
            a, b = {"N1N2": (1, 2), "N1N3": (1, 3), "N2N3": (2, 3)}[lab]
            for end in ("min", "max"):
                at = r[f"placement_at_attained_{end}"]
                p = np.array(at["positions"])
                ok(feasible(p, at["X"], at["epoch"]), f"{mode} {lab} {end} placement feasible")
                ok(mode != "epoch of X fixed at 3000" or at["epoch"] == emission, f"{mode} {lab} {end} epoch")
                th = float(deg(p[a] @ p[b] / np.linalg.norm(p[a]) / np.linalg.norm(p[b])))
                ok(abs(th - r[f"attained_{end}_deg"]) < 1e-4, f"{mode} {lab} {end} angle")
            lo, hi = r["attained_min_deg"], r["attained_max_deg"]
            ok(r["attained_range_crosses_90_deg"] == (lo < 90 < hi), f"{mode} {lab} crossing flag")
            for name in ("v", "w"):
                ok(r[f"{name}_prediction_inside_attained_range"] == (lo <= pred[name][lab] <= hi),
                   f"{mode} {lab} {name} inside flag")
    free = l2["feasible_ranges_deg"]["epoch of X free"]
    ok(all(r["attained_range_crosses_90_deg"] for r in free.values()), "epoch free: all three ranges cross 90 degrees")
    ok(free["N2N3"]["attained_max_deg"] >= 93.2796, "epoch free: N2N3 reaches the audit placement")
    print(json.dumps(summary))
    print(f"{ASSERTIONS[0]} assertions, {len(FAILS)} failures")
    raise SystemExit(1 if FAILS else 0)


if __name__ == "__main__":
    main()
