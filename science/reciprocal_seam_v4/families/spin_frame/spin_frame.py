"""Which declared frame of the twelve-port cell do directions reconstructed from the observers' journals follow?

Level 1: gateway ports of every home in the slow frame v_p and the fast frame w_p, against the storage surface.
Level 2b: directions reconstructed, as supplied analysis, from the homes' first-receipt journals on the complete
spheres, and the supplied Level 202 placements of observer 0, six further receivers and one home event.

Run from the Collider root. RER names the research checkout (default: reverse-engineering-reality beside the
Collider root). BUILDER, optional, names the sphere builder of the simulator source (fedgeom.py, not in this
repository); when given, its template is compared with the one below and its SHA-256 is recorded.
    RER=/path/to/reverse-engineering-reality BUILDER=/path/to/fedgeom.py OPENBLAS_NUM_THREADS=1 python3 -B \
        science/reciprocal_seam_v4/families/spin_frame/spin_frame.py --spheres "$SPHERES" --slice "$SLICE" \
        --out science/reciprocal_seam_v4/families/spin_frame/spin_frame.json
"""

import argparse
from collections import Counter, deque
from hashlib import sha256
from itertools import combinations, permutations
import json
from math import acos, atan2, degrees, pi, sqrt
import os
from pathlib import Path
import platform
import re
import subprocess
import sys

import numpy as np
import scipy
from scipy.optimize import minimize
from scipy.sparse.linalg import eigsh

RER = Path(os.environ.get("RER") or Path(__file__).resolve().parents[4].parent / "reverse-engineering-reality")
sys.path.insert(0, str(RER))

LEVELS = (1, 2, 3, 4)
SEED = 2026120113
INPUTS_COMMIT = "ea644b2ff66d9025a921f59eb0f5c68baa93862e"  # RER commit at which the Level 202 placements landed
AUDITED_COMMIT = "017614dde95c0c8a553e5830bf4aefc61bb18a93"  # RER commit recorded by the audited result
K1_SEEDS = tuple(range(101, 121))  # further global relabellings (audit of 14 December 2026)
K4_SEEDS = tuple(range(201, 221))  # further random-direction draws (audit of 14 December 2026)
DEGENERATE = 1e-8  # relative gap below which the second and third local eigenvalues of R2 count as equal
SPHERES_MANIFEST = "07bf4fdb6f554f2e7dda0db759ac60e3cc5587fcdf5789bb064e74fe58dd92d9"
SLICE_MANIFEST = "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07"
HALF_GAP = (degrees(acos(-1 / sqrt(5))) - degrees(acos(1 / sqrt(5)))) / 2  # half of the 53.13 degree separation
LOCAL_RADIUS = 3
JITTER_SEEDS = (1, 2, 3)
PHI = (1 + 5**0.5) / 2
# Builder template: PORT_VECTORS of the sphere builder of the simulator source (fedgeom.py, not in this
# repository), in port order. The builder gives each contact the template port nearest to the neighbour's
# direction in a local surface frame fixed by a global reference axis.
TEMPLATE = np.array(
    [(-1, PHI, 0), (1, PHI, 0), (-1, -PHI, 0), (1, -PHI, 0), (0, -1, PHI), (0, 1, PHI),
     (0, -1, -PHI), (0, 1, -PHI), (PHI, 0, -1), (PHI, 0, 1), (-PHI, 0, -1), (-PHI, 0, 1)], float)
L202_IDS = (1597151118, 1597151106, 1597151119, 1597151113, 1565594273, 1565594284, 1565594275)
L202_PARTICIPANTS = ["C = observer 0 (1597151118)", "N1 (1597151106)", "N2 (1597151119)", "N3 (1597151113)",
                     "B (1565594273)", "B1 (1565594284)", "B2 (1565594275)",
                     "X = home event of origin 1510014976"]
# The audit's free-epoch placement (N2CN3 = 93.28 degrees), rounded to 1e-7 tick; used as a start and a candidate.
AUDIT_PLACEMENT = dict(
    positions=[(0.0, 0.0, 0.0), (0.7533383, 0.6575819, 0.0068903), (0.3532232, -0.3956233, -0.8477592),
               (0.5336697, -0.6173759, 0.5779478), (3696.0567751, -60.6483002, -477.2295309),
               (3695.3184576, -60.0023381, -477.0356231), (3696.7950916, -61.2942639, -477.423437)],
    X=(4546.7562533, 3968.9604904, 41.8605263), epoch=3243.4890567)

# Provenance (status) and scope are separate fields.
DECLARED, ARCHIVED, SUPPLIED, FIT = "declared code", "archived history", "supplied analysis", "supplied fit"
ONE, SEVERAL, SHARED, NONE = "one observer", "several observers compared", "shared record", "no observer record"
PREMISES = dict(
    P1=dict(status="supplied premise",
            text="one journal version is one unit of range: every enrolled contact has the same length and the "
                 "first receipt takes the shortest enrolled route"),
    P2=dict(status="supplied analysis",
            text="R1 is classical scaling of the ranges into three Euclidean dimensions; the homes lie on a closed "
                 "surface and the third axis is the direction in which it is embedded"),
    P3=dict(status="supplied analysis",
            text="the direction from a home to a neighbour is the unit chord between them in R1"),
    P4=dict(status="supplied analysis",
            text="frame vectors are compared through mutual angles and handedness, after a free proper rotation "
                 "per home and one mirror choice per sphere, frame and reconstruction"),
    independence=dict(status="supplied premise",
                      text="Wilson intervals treat homes as independent; homes share journals and one "
                           "reconstruction, so the intervals are too narrow"))


def tag(level, scope, status, **extra):
    return dict(level=level, scope=scope, status=status, **extra)


def need(ok, what):
    if not ok:
        raise SystemExit(f"check failed: {what}")


def sha_file(path):
    h = sha256()
    with open(path, "rb") as f:
        while chunk := f.read(1 << 22):
            h.update(chunk)
    return h.hexdigest()


def rnd(x, k=6):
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
    if isinstance(x, (float, np.floating)):
        v = round(float(x), k)
        return 0.0 if v == 0 else v
    return x


def wilson(k, n, z=1.959963984540054):
    if n == 0:
        return [0.0, 0.0, 0.0]
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return [p, max(0.0, c - h), min(1.0, c + h)]


def angle(a, b):
    c = float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)))
    return degrees(acos(max(-1.0, min(1.0, c))))


# ----------------------------------------------------------------------------- declared cell


def cell_tables(seams):
    adj = [[] for _ in range(12)]
    for a, b in seams:
        adj[a].append(b)
        adj[b].append(a)
    dist = np.full((12, 12), -1, int)
    for s in range(12):
        dist[s, s] = 0
        q = deque([s])
        while q:
            u = q.popleft()
            for v in adj[u]:
                if dist[s, v] < 0:
                    dist[s, v] = dist[s, u] + 1
                    q.append(v)
    return dist


def frames(oriented_cell_frames):
    slow, fast = (np.asarray(m.evalf(), dtype=float).T for m in oriented_cell_frames())
    return slow / np.linalg.norm(slow, axis=1)[:, None], fast / np.linalg.norm(fast, axis=1)[:, None]


def covering_radius(vecs):
    """Largest angle from any direction to its nearest of the twelve: a vertex to the centre of a nearest triple."""
    g = vecs @ vecs.T
    close = max(g[a, b] for a in range(12) for b in range(12) if a != b)
    worst = 0.0
    for a, b, c in combinations(range(12), 3):
        if min(g[a, b], g[a, c], g[b, c]) > close - 1e-9:
            worst = max(worst, angle(vecs[a], vecs[a] + vecs[b] + vecs[c]))
    return worst


def kabsch(e, d):
    """Proper rotation R minimizing sum |R e_k - d_k|^2; largest residual angle."""
    h = e.T @ d
    u, _, vt = np.linalg.svd(h)
    s = np.sign(np.linalg.det(vt.T @ u.T)) or 1.0
    r = vt.T @ np.diag([1.0, 1.0, s]) @ u.T
    return r, max(angle(r @ e[k], d[k]) for k in range(len(e)))


# ----------------------------------------------------------------------------- sphere records


def load_sphere(path):
    z = np.load(path, allow_pickle=False)
    words = z["first_receipts"].astype(np.int64)
    out = dict(
        level=int(z["level"]),
        neighbors=z["neighbors"].astype(np.int64),
        reverse=z["reverse"].astype(np.int64),
        mouths=z["mouths"].astype(np.int64),
        enrolled=(z["primary_rows"][:, 4:7] >> 4) != 3,
        words=words,
        version=np.where(words == 65535, -1, words >> 4),
        slot=np.where(words == 65535, -1, words & 3),
        load=np.where(words == 65535, -1, (words >> 2) & 3),
    )
    return out


def decode_checks(s):
    n = len(s["neighbors"])
    nb, rv, ver, slot, en = s["neighbors"], s["reverse"], s["version"], s["slot"], s["enrolled"]
    need(all(nb[nb[i, k], rv[i, k]] == i for i in range(n) for k in range(3)), "reverse slots")
    need(all(en[i, k] == en[nb[i, k], rv[i, k]] for i in range(n) for k in range(3)), "enrolment symmetric")
    need(np.array_equal(ver, ver.T), "versions symmetric")
    need(all(ver[i, i] == 0 and slot[i, i] == 3 for i in range(n)), "home words")
    i, j = np.nonzero((ver > 0))
    k = nb[i, slot[i, j]]
    need(np.all(en[i, slot[i, j]]) and np.all(ver[k, j] == ver[i, j] - 1), "ingress slot one version closer")
    load = np.diag(s["load"])
    need(np.all(s["load"][i, j] == load[j]), "load bits")
    return dict(reached_pairs=int(len(i)), unreached_pairs=int((ver < 0).sum()), ingress_consistent=True,
                versions_symmetric=True, abstained_contacts=int((~en).sum() // 2))


def component(ver):
    n = len(ver)
    seen = np.zeros(n, bool)
    best = []
    for s in range(n):
        if seen[s]:
            continue
        members = np.flatnonzero(ver[s] >= 0)
        seen[members] = True
        if len(members) > len(best):
            best = members
    return np.asarray(best)


# ----------------------------------------------------------------------------- level 1


def face_corner(nb, i, a, b, limit=8):
    """Length of the shortest cycle through a-i-b in the storage graph: the face between the two edges."""
    if a == b:
        return None
    dist = {a: 0}
    q = deque([a])
    while q:
        u = q.popleft()
        if dist[u] >= limit:
            break
        for v in nb[u]:
            if v == i or v in dist:
                continue
            dist[v] = dist[u] + 1
            if v == b:
                return dist[v] + 2
            q.append(v)
    return None


def tilt(vecs):
    """Angle between each vector and the plane normal to the triple's sum (largest of the three)."""
    s = vecs.sum(axis=0)
    if np.linalg.norm(s) < 1e-12:
        return 0.0
    s = s / np.linalg.norm(s)
    return max(abs(90 - angle(v, s)) for v in vecs)


def level_one(s, dist, v, w, proper, choose):
    n = len(s["mouths"])
    m, nb = s["mouths"], s["neighbors"]
    patterns = Counter()
    chart_triples = Counter()
    chart_invariant = True
    rows = []
    corners = Counter()
    cls = {"v": Counter(), "w": Counter()}
    by_pattern = {"v": Counter(), "w": Counter()}
    for i in range(n):
        tri = [int(x) for x in m[i]]
        d = [int(dist[tri[a], tri[b]]) for a, b in ((0, 1), (0, 2), (1, 2))]
        pat = "".join(map(str, sorted(d)))
        patterns[pat] += 1
        for p in tri:
            g = choose(proper, tri, p)
            lab = [g[x] for x in tri]
            chart_triples[tuple(sorted(lab))] += 1
            chart_invariant &= [int(dist[lab[a], lab[b]]) for a, b in ((0, 1), (0, 2), (1, 2))] == d
        av = [angle(v[tri[a]], v[tri[b]]) for a, b in ((0, 1), (0, 2), (1, 2))]
        aw = [angle(w[tri[a]], w[tri[b]]) for a, b in ((0, 1), (0, 2), (1, 2))]
        ks = [face_corner(nb, i, int(nb[i, a]), int(nb[i, b])) for a, b in ((0, 1), (0, 2), (1, 2))]
        surf = [180.0 * (k - 2) / k if k else None for k in ks]
        for k in ks:
            corners[str(k)] += 1
        for name, ang in (("v", av), ("w", aw)):
            if all(x is not None for x in surf) and all(abs(a - b) < HALF_GAP for a, b in zip(ang, surf)):
                c = "spread"
            elif all(a < 90 for a in ang):
                c = "clustered"
            else:
                c = "mixed"
            cls[name][c] += 1
            by_pattern[name][(pat, c)] += 1
        rows.append(dict(home=i, mouths=tri, cell_distances=d, pattern=pat, v_angles=av, w_angles=aw,
                         v_tilt=tilt(v[tri]), w_tilt=tilt(w[tri]), face_sizes=ks, surface_angles=surf))
    return dict(
        homes=n,
        patterns=dict(sorted(patterns.items())),
        distinct_mouth_triples=len({tuple(sorted(r["mouths"])) for r in rows}),
        distinct_chart_triples=len(chart_triples),
        chart_labels_preserve_distances=bool(chart_invariant),
        face_sizes=dict(sorted(corners.items())),
        classification={k: dict(sorted(c.items())) for k, c in cls.items()},
        classification_by_pattern={k: {f"{p} {c}": int(x) for (p, c), x in sorted(c2.items())}
                                   for k, c2 in by_pattern.items()},
        v_tilt_by_pattern={p: sorted({round(r["v_tilt"], 4) for r in rows if r["pattern"] == p}) for p in patterns},
        w_tilt_by_pattern={p: sorted({round(r["w_tilt"], 4) for r in rows if r["pattern"] == p}) for p in patterns},
    ), rows


def builder_level_one(rer, sphere, v, w, dist):
    """Level 1 with the supplied builder centres: tangent angles and the declared nearest-port gluing."""
    fed = np.load(rer / "model/executable_model/carriers/FEDERATION_LEVEL1.npz", allow_pickle=False)
    centres = fed["cell_centers"].astype(float)
    a, b = fed["seam_a"], fed["seam_b"]
    ext = [(int(x), int(y)) for x, y in zip(a, b) if x // 12 != y // 12]
    n = len(centres)
    nb, m = sphere["neighbors"], sphere["mouths"]
    route = {}
    for x, y in ext:
        route[(x // 12, y // 12)] = (x % 12, y % 12)
        route[(y // 12, x // 12)] = (y % 12, x % 12)
    same = all(route.get((i, int(nb[i, k])), (None,))[0] == m[i, k] for i in range(n) for k in range(3))
    unit = centres / np.linalg.norm(centres, axis=1)[:, None]
    ref = np.tile([0.0, 0.0, 1.0], (n, 1))
    ref[np.abs(unit[:, 2]) > 0.9] = [1.0, 0.0, 0.0]
    tx = np.cross(ref, unit)
    tx /= np.linalg.norm(tx, axis=1)[:, None]
    ty = np.cross(unit, tx)
    tmpl = TEMPLATE / np.linalg.norm(TEMPLATE, axis=1)[:, None]
    reproduced = 0
    errors, tangent, chord = [], [], []
    for i in range(n):
        dirs = []
        for k in range(3):
            j = int(nb[i, k])
            c = centres[j] - centres[i]
            c /= np.linalg.norm(c)
            local = np.array([c @ tx[i], c @ ty[i], c @ unit[i]])
            port = int(np.argmax(tmpl @ local))
            reproduced += port == m[i, k]
            errors.append(angle(tmpl[m[i, k]], local))
            t = c - (c @ unit[i]) * unit[i]
            dirs.append((t / np.linalg.norm(t), c))
        for p, q in ((0, 1), (0, 2), (1, 2)):
            tangent.append(angle(dirs[p][0], dirs[q][0]))
            chord.append(angle(dirs[p][1], dirs[q][1]))
    # Template against the two frames: equal Gram matrix means an orthogonal map; its determinant is the handedness.
    gram_v = float(np.max(abs(tmpl @ tmpl.T - v @ v.T)))
    gram_w = float(np.max(abs(tmpl @ tmpl.T - w @ w.T)))
    mv, *_ = np.linalg.lstsq(v, tmpl, rcond=None)
    return dict(
        **tag("1", NONE, "declared code with supplied builder centres",
              note="builder centres of Level 1 are supplied geometry, no observer's record"),
        indexing_matches_sphere=bool(same),
        nearest_template_port_reproduces_mouths=f"{reproduced}/{3 * n}",
        snapping_error_deg=dict(max=max(errors), mean=float(np.mean(errors))),
        tangent_angle_deg=dict(min=min(tangent), mean=float(np.mean(tangent)), max=max(tangent)),
        chord_angle_deg=dict(min=min(chord), mean=float(np.mean(chord)), max=max(chord)),
        template_gram_minus_v_gram_max=gram_v,
        template_gram_minus_w_gram_max=gram_w,
        template_equals_v_up_to_orthogonal_map=gram_v < 1e-12,
        orthogonal_map_v_to_template_det=float(np.linalg.det(mv.T)),
    )


# ----------------------------------------------------------------------------- level 2b


def classical(dsq, dim, v0=None):
    """Classical scaling of squared ranges by Lanczos on the double-centred matrix."""
    n = len(dsq)
    b = -0.5 * dsq
    b -= b.mean(axis=0)[None, :]
    b -= b.mean(axis=1)[:, None]
    if n <= 64:
        lam, vec = np.linalg.eigh(b)
        lam, vec = lam[-dim:], vec[:, -dim:]
    else:
        start = np.random.default_rng(0).random(n) if v0 is None else v0
        lam, vec = eigsh(b, k=dim, which="LA", v0=start, tol=0)
    order = np.argsort(lam)[::-1]
    lam, vec = lam[order], vec[:, order]
    for k in range(dim):
        if vec[np.argmax(abs(vec[:, k])), k] < 0:
            vec[:, k] = -vec[:, k]
    return vec * np.sqrt(np.maximum(lam, 0))[None, :], lam


def directions3(x, nb, idx, homes):
    """Unit chords from each home to its three gateway neighbours (None where a neighbour is absent)."""
    out = np.full((len(homes), 3, 3), np.nan)
    for h, i in enumerate(homes):
        for k in range(3):
            j = idx.get(int(nb[i, k]))
            if j is not None:
                c = x[j] - x[idx[i]]
                out[h, k] = c / np.linalg.norm(c)
    return out


def local_directions(ver, nb, homes):
    """R2: classical scaling into two dimensions of the ball of radius LOCAL_RADIUS around each home.

    Where the second and third local eigenvalues coincide, the plane is not defined and R2 is left out at that home.
    """
    out = np.full((len(homes), 3, 3), np.nan)
    degenerate = []
    for h, i in enumerate(homes):
        ball = np.flatnonzero((ver[i] >= 0) & (ver[i] <= LOCAL_RADIUS))
        pos = {int(j): t for t, j in enumerate(ball)}
        dsq = ver[np.ix_(ball, ball)].astype(float) ** 2
        x, lam = classical(dsq, 3)
        if lam[1] - lam[2] <= DEGENERATE * lam[0]:
            degenerate.append(int(i))
            continue
        x3 = np.zeros((len(ball), 3))
        x3[:, :2] = x[:, :2]
        for k in range(3):
            j = pos.get(int(nb[i, k]))
            if j is not None:
                c = x3[j] - x3[pos[int(i)]]
                out[h, k] = c / np.linalg.norm(c)
    return out, degenerate


def pair_angles(dirs):
    out = np.full((len(dirs), 3), np.nan)
    for t, (a, b) in enumerate(((0, 1), (0, 2), (1, 2))):
        ok = ~np.isnan(dirs[:, a, 0]) & ~np.isnan(dirs[:, b, 0])
        c = np.einsum("ij,ij->i", dirs[ok, a], dirs[ok, b]).clip(-1, 1)
        out[ok, t] = np.degrees(np.arccos(c))
    return out


MIRROR = np.diag([1.0, 1.0, -1.0])


def fits(e, dirs, rho):
    """Largest residual of the proper-rotation fit per home, with the mirror choice of the sphere.

    The mirror with more homes within rho is chosen; a tie goes to the smaller sum of residuals, which does not
    depend on the arbitrary orientation of the reconstruction.
    """
    res = np.full((len(dirs), 2), np.nan)
    for h in range(len(dirs)):
        d = dirs[h]
        if np.isnan(d).any():
            continue
        for mi, mm in enumerate((np.eye(3), MIRROR)):
            res[h, mi] = kabsch(e[h], d @ mm.T)[1]
    counts = [int(np.nansum(res[:, mi] <= rho)) for mi in (0, 1)]
    sums = [float(np.nansum(res[:, mi])) for mi in (0, 1)]
    choice = 0 if (counts[0], -sums[0]) >= (counts[1], -sums[1]) else 1
    return res[:, choice], choice, counts


def handedness(e, d):
    if np.isnan(d).any():
        return None
    a = float(np.linalg.det(e))
    b = float(np.linalg.det(d))
    if abs(a) < 1e-9 or abs(b) < 1e-9 or np.isnan(b):
        return None
    return a * b > 0


def analyse(level_name, homes, frame_vecs, pairs_pred, recon, rho, patterns, abstained):
    """Pair and home decisions for one assignment of frame vectors (real or a control)."""
    r1 = recon["R1"]
    alts = [recon[k] for k in recon if k != "R1"]
    ang = {k: pair_angles(v) for k, v in recon.items()}
    u_pair = np.zeros((len(homes), 3))
    for k, a in ang.items():
        if k == "R1":
            continue
        diff = np.abs(a - ang["R1"])
        u_pair = np.fmax(u_pair, np.nan_to_num(diff, nan=0.0))
    out = {}
    home_rows = {}
    for fname in ("v", "w"):
        e = frame_vecs[fname]
        res = {}
        mirrors = {}
        for k, d in recon.items():
            res[k], mirrors[k], _ = fits(e, d, rho)
        u_home = np.zeros(len(homes))
        for k in res:
            if k == "R1":
                continue
            u_home = np.fmax(u_home, np.nan_to_num(np.abs(res[k] - res["R1"]), nan=0.0))
        home_rows[fname] = dict(alpha=res["R1"], u=u_home, mirror=mirrors)
    # Pair rule
    pv = Counter()
    pv_pat = Counter()
    pv_abst = Counter()
    for h in range(len(homes)):
        for t in range(3):
            th = ang["R1"][h, t]
            pred_v, pred_w = pairs_pred["v"][h, t], pairs_pred["w"][h, t]
            if np.isnan(th):
                dec = "undefined"
            elif abs(pred_v - pred_w) < 1e-9:
                dec = "no difference"
            else:
                side_v = (th - 90.0) * (pred_v - 90.0) > 0
                if abs(th - 90.0) <= u_pair[h, t]:
                    dec = "neither"
                else:
                    dec = "v" if side_v else "w"
            pv[dec] += 1
            pv_pat[(patterns[h], dec)] += 1
            if abstained[h, t]:
                pv_abst[dec] += 1
    decided = sum(pv[k] for k in ("v", "w", "neither"))
    out["pairs"] = dict(
        total=int(sum(pv.values())),
        counts=dict(sorted(pv.items())),
        fraction_v_of_decidable=wilson(pv["v"], decided),
        fraction_w_of_decidable=wilson(pv["w"], decided),
        fraction_neither_of_decidable=wilson(pv["neither"], decided),
        by_pattern={f"{p} {d}": int(x) for (p, d), x in sorted(pv_pat.items())},
        with_an_abstained_contact=dict(sorted(pv_abst.items())),
        u_deg=dict(median=float(np.median(u_pair)), p90=float(np.quantile(u_pair, 0.9)), max=float(u_pair.max())),
    )
    hv = Counter()
    hv_pat = Counter()
    hv_enr = Counter()
    all_enrolled = ~abstained.any(axis=1)
    for h in range(len(homes)):
        cons = {}
        for fname in ("v", "w"):
            a = home_rows[fname]["alpha"][h]
            cons[fname] = None if np.isnan(a) else bool(a <= rho + home_rows[fname]["u"][h])
        if cons["v"] is None or cons["w"] is None:
            dec = "undefined"
        elif cons["v"] and not cons["w"]:
            dec = "v"
        elif cons["w"] and not cons["v"]:
            dec = "w"
        elif cons["v"] and cons["w"]:
            dec = "both"
        else:
            dec = "neither"
        hv[dec] += 1
        hv_pat[(patterns[h], dec)] += 1
        if all_enrolled[h]:
            hv_enr[(patterns[h], dec)] += 1
    n = len(homes)
    fv, fw = wilson(hv["v"], n), wilson(hv["w"], n)
    verdict = "v" if fv[1] > 0.5 and fw[2] < 0.05 else ("w" if fw[1] > 0.5 and fv[2] < 0.05 else "no single frame")
    out["homes"] = dict(
        total=n,
        counts=dict(sorted(hv.items())),
        fraction_v=fv,
        fraction_w=fw,
        fraction_both=wilson(hv["both"], n),
        fraction_neither=wilson(hv["neither"], n),
        by_pattern={f"{p} {d}": int(x) for (p, d), x in sorted(hv_pat.items())},
        verdict=verdict,
        post_hoc_all_contacts_enrolled=dict(
            homes=int(all_enrolled.sum()),
            by_pattern={f"{p} {d}": int(x) for (p, d), x in sorted(hv_enr.items())},
            fraction_v=wilson(sum(x for (p, d), x in hv_enr.items() if d == "v"), int(all_enrolled.sum())),
            fraction_w=wilson(sum(x for (p, d), x in hv_enr.items() if d == "w"), int(all_enrolled.sum())),
            alpha_max_median_deg={f: {p: float(np.nanmedian(home_rows[f]["alpha"][
                [q == p and bool(e) for q, e in zip(patterns, all_enrolled, strict=True)]]))
                for p in sorted(set(patterns)) if any(q == p and e for q, e in zip(patterns, all_enrolled, strict=True))}
                for f in ("v", "w")}),
        mirror_choice={f: {k: int(m) for k, m in home_rows[f]["mirror"].items()} for f in ("v", "w")},
        alpha_max_deg={f: {p: dict(median=float(np.nanmedian(home_rows[f]["alpha"][[q == p for q in patterns]])),
                                   max=float(np.nanmax(home_rows[f]["alpha"][[q == p for q in patterns]])))
                           for p in sorted(set(patterns))} for f in ("v", "w")},
        u_home_deg={f: dict(median=float(np.median(home_rows[f]["u"])), max=float(home_rows[f]["u"].max()))
                    for f in ("v", "w")},
    )
    # Handedness on triples that have one
    hand = {}
    for fname in ("v", "w"):
        mirror = MIRROR if home_rows[fname]["mirror"]["R1"] else np.eye(3)
        agree = [handedness(frame_vecs[fname][h], r1[h] @ mirror.T) for h in range(n)]
        agree = [a for a in agree if a is not None]
        hand[fname] = dict(defined=len(agree), agree=int(sum(agree)), fraction=wilson(int(sum(agree)), len(agree)))
    out["handedness"] = hand
    out["_per_home"] = dict(
        pair_angle_R1=ang["R1"], u_pair=u_pair,
        alpha_v=home_rows["v"]["alpha"], alpha_w=home_rows["w"]["alpha"],
        u_v=home_rows["v"]["u"], u_w=home_rows["w"]["u"])
    return out


def strip(d):
    d.pop("_per_home", None)
    return d


def bearings(x, idx, homes, nb, ver, slot, enrolled, frame_vecs, dirs, mirror):
    """Post hoc: ingress-gateway bearings in R1.

    For each home and each origin at version 2 or more, the slot whose direction is nearest to the reconstructed
    direction of the origin, against the slot recorded in the home's journal. Three readers: the reconstructed
    chords to the three neighbours (frame-free) and the fitted gateway vectors of each frame. 'unique' counts only
    origins with exactly one enrolled neighbour one version closer, where the recorded slot is not a tie.
    """
    comp = np.array(sorted(idx, key=idx.get))
    tally = {k: Counter() for k in ("all", "unique")}
    coincident = 0
    for h, i in enumerate(homes):
        d = dirs[h]
        if np.isnan(d).any():
            continue
        g = {"chord": d}
        for f in ("v", "w"):
            mm = MIRROR if mirror[f] else np.eye(3)
            r, _ = kabsch(frame_vecs[f][h], d @ mm.T)
            g[f] = (frame_vecs[f][h] @ r.T) @ mm
        sel = comp[(ver[i, comp] >= 2)]
        o = x[[idx[int(j)] for j in sel]] - x[idx[i]]
        size = np.linalg.norm(o, axis=1)
        apart = size > 1e-6  # homes with identical journal ranges to all others coincide in R1
        coincident += int((~apart).sum())
        sel, o = sel[apart], o[apart] / size[apart][:, None]
        rec = slot[i, sel]
        pred = {k: np.argmax(o @ gv.T, axis=1) for k, gv in g.items()}
        closer = np.zeros(len(sel), int)
        for k in range(3):
            if enrolled[i, k]:
                closer += ver[nb[i, k], sel] == ver[i, sel] - 1
        for name, mask in (("all", np.ones(len(sel), bool)), ("unique", closer == 1)):
            t = tally[name]
            t["origins"] += int(mask.sum())
            for k in ("chord", "v", "w"):
                t[f"match_{k}"] += int((pred[k][mask] == rec[mask]).sum())
            t["v_equals_w"] += int((pred["v"][mask] == pred["w"][mask]).sum())
    out = {"coincident_origins_left_out": coincident}
    for name, t in tally.items():
        n = t["origins"]
        out[name] = dict(origins=n, **{k: dict(count=int(t[k]), fraction=wilson(int(t[k]), n))
                                       for k in ("match_chord", "match_v", "match_w", "v_equals_w")})
    return out


def level_two(s, dist, v, w, rho, seeds, aut):
    ver = s["version"]
    comp = component(ver)
    idx = {int(j): t for t, j in enumerate(comp)}
    nb, m = s["neighbors"], s["mouths"]
    homes = [int(i) for i in comp if all(int(nb[i, k]) in idx for k in range(3))]
    dsq = ver[np.ix_(comp, comp)].astype(float) ** 2
    x, lam = classical(dsq, 3)
    del dsq
    recon = {"R1": directions3(x, nb, idx, homes)}
    eig = dict(R1=[float(l) for l in lam])
    recon["R2"], r2_degenerate = local_directions(ver, nb, homes)
    rng_j = [np.random.default_rng(sd) for sd in JITTER_SEEDS]
    for sd, rng in zip(JITTER_SEEDS, rng_j, strict=True):
        dd = ver[np.ix_(comp, comp)].astype(float)
        jit = rng.random(dd.shape)
        jit = np.triu(jit, 1)
        jit = jit + jit.T
        dd = np.where(dd > 0, dd - jit, 0.0)
        xj, lj = classical(dd**2, 3)
        del dd, jit
        recon[f"J{sd}"] = directions3(xj, nb, idx, homes)
        eig[f"J{sd}"] = [float(l) for l in lj]
    tri = m[homes]

    def pattern_of(trip):
        return ["".join(map(str, sorted(int(dist[t[a], t[b]]) for a, b in ((0, 1), (0, 2), (1, 2))))) for t in trip]

    patterns = pattern_of(tri)
    abstained = np.array([[not (s["enrolled"][i, a] and s["enrolled"][i, b]) for a, b in ((0, 1), (0, 2), (1, 2))]
                          for i in homes])

    def predictions(trip):
        return {f: np.array([[angle(fr[t[a]], fr[t[b]]) for a, b in ((0, 1), (0, 2), (1, 2))] for t in trip])
                for f, fr in (("v", v), ("w", w))}

    def vectors(trip):
        return {"v": v[trip], "w": w[trip]}

    real = analyse("real", homes, vectors(tri), predictions(tri), recon, rho, patterns, abstained)
    per = real.pop("_per_home")
    per_home = dict(
        homes=homes,
        pair_angle_R1=[[round(float(x), 4) for x in r] for r in per["pair_angle_R1"]],
        u_pair=[[round(float(x), 4) for x in r] for r in per["u_pair"]],
        alpha_max_v=[round(float(x), 4) for x in per["alpha_v"]],
        alpha_max_w=[round(float(x), 4) for x in per["alpha_w"]],
        u_home_v=[round(float(x), 4) for x in per["u_v"]],
        u_home_w=[round(float(x), 4) for x in per["u_w"]])
    ang = pair_angles(recon["R1"])
    real["pair_angles_R1_deg"] = {p: dict(median=float(np.nanmedian(ang[[q == p for q in patterns]])),
                                          min=float(np.nanmin(ang[[q == p for q in patterns]])),
                                          max=float(np.nanmax(ang[[q == p for q in patterns]])))
                                  for p in sorted(set(patterns))}
    swapped = {"R1": recon["R2"], "R1_global": recon["R1"], **{k: recon[k] for k in recon if k.startswith("J")}}
    real["post_hoc_R2_as_main"] = analyse("R2main", homes, vectors(tri), predictions(tri), swapped, rho, patterns,
                                          abstained)
    real["post_hoc_R2_as_main"].pop("_per_home")
    a2 = pair_angles(recon["R2"])
    real["pair_angles_R2_deg"] = dict(median=float(np.nanmedian(a2)), min=float(np.nanmin(a2)),
                                      max=float(np.nanmax(a2)), undefined=int(np.isnan(a2).sum()))
    real["post_hoc_ingress_bearings"] = dict(
        note="recorded ingress slot against the slot nearest to the origin's direction in R1; readers: the "
             "reconstructed neighbour chords and the fitted gateway vectors of each frame",
        **bearings(x, idx, homes, nb, ver, s["slot"], s["enrolled"], vectors(tri), recon["R1"],
                   {f: real["homes"]["mirror_choice"][f]["R1"] for f in ("v", "w")}))
    # Controls
    controls = {}
    rng = np.random.default_rng(seeds["K1a"])
    while True:
        perm = rng.permutation(12)
        if tuple(perm.tolist()) not in aut:
            break
    t1 = perm[tri]
    real222 = np.array([p == "222" for p in patterns])
    controls["K1a_one_relabelling"] = dict(
        permutation=perm.tolist(),
        real_222_triples_kept_at_mutual_distance_2=float(np.mean([q == "222" for q in
                                                                   np.array(pattern_of(t1))[real222]])),
        **strip(analyse("K1a", homes, vectors(t1), predictions(t1), recon, rho, pattern_of(t1), abstained)))
    # K1 distribution: further global relabellings, none of them a cell automorphism (audit of 14 December 2026).
    k1_rows = []
    for sd in K1_SEEDS:
        rng = np.random.default_rng(sd)
        while True:
            pm = rng.permutation(12)
            if tuple(pm.tolist()) not in aut:
                break
        tk = pm[tri]
        pk = pattern_of(tk)
        hk = analyse("K1", homes, vectors(tk), predictions(tk), recon, rho, pk, abstained)["homes"]
        k1_rows.append(dict(seed=sd, permutation=pm.tolist(),
                            real_222_triples_kept_at_mutual_distance_2=float(np.mean(
                                [q == "222" for q in np.array(pk)[real222]])),
                            counts=hk["counts"], fraction_v=hk["fraction_v"][0], fraction_w=hk["fraction_w"][0],
                            verdict=hk["verdict"]))
    groups = {}
    for name, keep in (("all kept", lambda f: f == 1.0), ("some kept", lambda f: 0.0 < f < 1.0),
                       ("none kept", lambda f: f == 0.0)):
        sel = [r for r in k1_rows if keep(r["real_222_triples_kept_at_mutual_distance_2"])]
        groups[name] = dict(seeds=[r["seed"] for r in sel],
                            fraction_v=dict(min=min(r["fraction_v"] for r in sel),
                                            max=max(r["fraction_v"] for r in sel)) if sel else None)
    fvs = [r["fraction_v"] for r in k1_rows]
    controls["K1_distribution"] = dict(
        seeds=list(K1_SEEDS),
        note="one global relabelling per seed, drawn as for K1a; 'kept' is the fraction of the real (2,2,2) "
             "gateway triples that the relabelling maps to triples at mutual cell distance 2",
        fraction_v=dict(min=min(fvs), median=float(np.median(fvs)), max=max(fvs)),
        by_real_222_triples_kept=groups,
        draws=k1_rows)
    rng = np.random.default_rng(seeds["K1b"])
    t2 = np.array([rng.permutation(12)[t] for t in tri])
    controls["K1b_relabelling_per_home"] = strip(analyse(
        "K1b", homes, vectors(t2), predictions(t2), recon, rho, pattern_of(t2), abstained))
    rng = np.random.default_rng(seeds["K2"])
    sig = [rng.permutation(3) for _ in tri]
    t3 = np.array([t[sg] for t, sg in zip(tri, sig, strict=True)])
    a3 = np.array([[not (s["enrolled"][i, sg[a]] and s["enrolled"][i, sg[b]]) for a, b in ((0, 1), (0, 2), (1, 2))]
                   for i, sg in zip(homes, sig, strict=True)])
    controls["K2_slot_shuffle"] = dict(odd_permutations=int(sum(np.linalg.det(np.eye(3)[sg]) < 0 for sg in sig)),
                                       **strip(analyse("K2", homes, vectors(t3), predictions(t3), recon, rho,
                                                       patterns, a3)))
    rng = np.random.default_rng(seeds["K3"])
    rots = []
    for _ in tri:
        q = rng.normal(size=4)
        q /= np.linalg.norm(q)
        a, b, c, d = q
        rots.append(np.array([[a*a+b*b-c*c-d*d, 2*(b*c-a*d), 2*(b*d+a*c)],
                              [2*(b*c+a*d), a*a-b*b+c*c-d*d, 2*(c*d-a*b)],
                              [2*(b*d-a*c), 2*(c*d+a*b), a*a-b*b-c*c+d*d]]))
    vec3 = {f: np.array([r @ fr[t].T for r, t in zip(rots, tri, strict=True)]).transpose(0, 2, 1)
            for f, fr in (("v", v), ("w", w))}
    k3 = strip(analyse("K3", homes, vec3, predictions(tri), recon, rho, patterns, abstained))
    controls["K3_rotation_per_home"] = dict(
        unchanged_home_counts=k3["homes"]["counts"] == real["homes"]["counts"],
        unchanged_pair_counts=k3["pairs"]["counts"] == real["pairs"]["counts"], **k3)
    def random_directions(seed):
        rng = np.random.default_rng(seed)
        rv = rng.normal(size=(len(tri), 3, 3))
        rv /= np.linalg.norm(rv, axis=2)[:, :, None]
        res, _, _ = fits(rv, recon["R1"], rho)
        u = np.zeros(len(homes))
        for k, d in recon.items():
            if k != "R1":
                r2, _, _ = fits(rv, d, rho)
                u = np.fmax(u, np.nan_to_num(np.abs(r2 - res), nan=0.0))
        return int(np.sum(res <= rho + u)), float(np.nanmedian(res))

    cons, med = random_directions(seeds["K4"])
    controls["K4_random_directions"] = dict(consistent=cons, fraction=wilson(cons, len(homes)), alpha_max_median=med)
    k4 = [random_directions(sd)[0] / len(homes) for sd in K4_SEEDS]
    controls["K4_distribution"] = dict(
        seeds=list(K4_SEEDS),
        note="fraction of homes consistent with three random directions; the mirror of each reconstruction is "
             "chosen by the count within rho, ties broken by the smaller sum of residuals",
        fraction=dict(min=min(k4), median=float(np.median(k4)), max=max(k4)), draws=k4)
    return dict(
        **tag("2b", SHARED, SUPPLIED, premises=PREMISES,
              note="reconstruction from archived first-receipt journals (shared records); the reconstruction, fits "
                   "and controls are supplied analysis; P1 is a supplied premise"),
        component_homes=int(len(comp)), homes_outside_component=int(len(ver) - len(comp)),
        homes_with_all_three_neighbours_in_component=len(homes),
        R2_degenerate_homes=dict(
            count=len(r2_degenerate), homes=r2_degenerate,
            note="second and third local eigenvalues equal within 1e-8 of the first: the local plane is undefined, "
                 "and R2 is left out at these homes"),
        leading_eigenvalues=eig,
        real=real,
        per_home=per_home,
        controls=controls,
    )


# ----------------------------------------------------------------------------- level 202


def slice_rows(slice_dir):
    mat = Path(slice_dir) / "material"
    keys = np.memmap(mat / "keys.u64", "<u8", "r")
    nbr = np.memmap(mat / "neighbors.u32", "<u4", "r")
    log = []
    rows = {}
    for key in L202_IDS:
        i = int(np.searchsorted(keys, np.uint64(key)))
        need(int(keys[i]) == key, f"key {key}")
        with open(mat / "ports.u8", "rb") as f:
            f.seek(3 * i)
            ports = list(f.read(3))
        nb = [int(x) for x in nbr[3 * i: 3 * i + 3]]
        nkeys = [int(keys[j]) for j in nb]
        log.append(bytes(ports) + np.array(nkeys, "<u8").tobytes())
        rows[key] = dict(row=i, mouths=ports, neighbour_keys=nkeys)
    return rows, sha256(b"".join(log)).hexdigest()


def l202(rer, slice_dir, v, w, rho, dist):
    sl = rer / "model/candidate_laws/reciprocal_seam_v4/openwave/slice202"
    r26 = rer / "model/candidate_laws/reciprocal_seam_v4/openwave/row_26"
    panel_path = sl / "ranges.json"
    panel = json.loads(panel_path.read_bytes())
    need(tuple(panel["offsets"]) == L202_IDS, "panel receivers")
    D = np.array(panel["direct_records"], float)
    arr = np.array(panel["extra_home"]["arrivals"], float)
    from model.candidate_laws.reciprocal_seam_v4.openwave.slice202 import ranges_space as order
    space = np.array(order.SPACE, float) / 1000
    home = np.array(order.HOME, float) / 1000
    emission = float(order.EMISSION)
    dv_path = r26 / "dimension_volume.json"
    dv = json.loads(dv_path.read_bytes()) if dv_path.exists() else None
    placements = {"ranges_space witness, z = .505": space}
    if dv is not None:
        for case in dv["cases"]:
            z = case["positions_milli"][2][2]
            placements[f"dimension_volume, z = .{z}"] = np.array(case["positions_milli"], float) / 1000
    rows, rows_sha = slice_rows(slice_dir)
    c = rows[L202_IDS[0]]
    slot_of = {k: s for s, k in enumerate(c["neighbour_keys"])}
    need(set(slot_of) == set(L202_IDS[1:4]), "observer 0's neighbours are N1, N2, N3")
    port = {k: c["mouths"][slot_of[k]] for k in L202_IDS[1:4]}
    gate = [port[k] for k in L202_IDS[1:4]]
    pairs = ((1, 2), (1, 3), (2, 3))
    pv = [angle(v[port[L202_IDS[a]]], v[port[L202_IDS[b]]]) for a, b in pairs]
    pw = [angle(w[port[L202_IDS[a]]], w[port[L202_IDS[b]]]) for a, b in pairs]

    def check(p, x, t):
        for i, j in combinations(range(7), 2):
            dd = np.linalg.norm(p[i] - p[j])
            if not (D[i, j] - 1 < dd < D[i, j]):
                return False
        for i in range(7):
            dd = np.linalg.norm(p[i] - x)
            if not (arr[i] - t - 1 < dd < arr[i] - t and dd > t):
                return False
        return True

    out_pl = {}
    for name, p in placements.items():
        need(check(p, home, emission), f"placement {name} satisfies the panel")
        ang = [angle(p[a], p[b]) for a, b in pairs]
        dec = []
        for th, a_v, a_w in zip(ang, pv, pw, strict=True):
            dec.append("no difference" if abs(a_v - a_w) < 1e-9 else ("v" if (th - 90) * (a_v - 90) > 0 else "w"))
        e = {"v": v[gate], "w": w[gate]}
        d = np.array([p[k] / np.linalg.norm(p[k]) for k in (1, 2, 3)])
        fit = {}
        for f in ("v", "w"):
            best = []
            for mm in (np.eye(3), MIRROR):
                r, a = kabsch(e[f], d @ mm.T)
                xdir = mm @ (home / np.linalg.norm(home))
                near = int(np.argmax([(r @ e[f][k]) @ xdir for k in range(3)]))
                best.append((a, near))
            a, near = min(best)
            fit[f] = dict(alpha_max=a, consistent=a <= rho, nearest_fitted_gateway_to_X=near)
        xn = int(np.argmax([(p[k] / np.linalg.norm(p[k])) @ (home / np.linalg.norm(home)) for k in (1, 2, 3)]))
        out_pl[name] = dict(
            **tag("2b", SEVERAL, FIT, participants=L202_PARTICIPANTS,
                  note="journal ranges of seven receivers and one home event, compared; the placement is a supplied "
                       "fit to them"),
            neighbour_angles_deg=dict(zip(("N1N2", "N1N3", "N2N3"), ang, strict=True)),
            pair_decisions=dict(zip(("N1N2", "N1N3", "N2N3"), dec, strict=True)),
            home_fit=fit,
            nearest_neighbour_to_X=["N1", "N2", "N3"][xn],
            cone_half_angle_about_sum_deg=[angle(p[k], p[1] + p[2] + p[3]) for k in (1, 2, 3)],
        )
    # Feasible ranges of the three angles over the stationary flat class
    base = placements["ranges_space witness, z = .505"]
    delta = 1e-5  # strict margin, larger than the rounding of stored coordinates

    def unpack(z, free_t):
        p = base.copy()
        p[1:] = base[1:] + z[:18].reshape(6, 3)
        x = home + z[18:21]
        t = emission + (z[21] if free_t else 0.0)
        return p, x, t

    def cons(z, free_t):
        p, x, t = unpack(z, free_t)
        g = []
        for i, j in combinations(range(7), 2):
            dd = np.linalg.norm(p[i] - p[j])
            g += [dd - (D[i, j] - 1) - delta, D[i, j] - delta - dd]
        for i in range(7):
            dd = np.linalg.norm(p[i] - x)
            g += [dd - (arr[i] - t - 1) - delta, arr[i] - t - delta - dd, dd - t - delta]
        return np.array(g)

    audit_z = np.zeros(22)
    audit_z[:18] = (np.array(AUDIT_PLACEMENT["positions"])[1:] - base[1:]).ravel()
    audit_z[18:21] = np.array(AUDIT_PLACEMENT["X"]) - home
    audit_z[21] = AUDIT_PLACEMENT["epoch"] - emission
    need(check(*unpack(audit_z, True)), "the audit placement satisfies the panel")
    ranges = {}
    starts_used = {}
    for free_t in (False, True):
        nvar = 22 if free_t else 21
        starts = []
        for name, p in placements.items():
            z = np.zeros(nvar)
            z[:18] = (p[1:] - base[1:]).ravel()
            starts.append((name, z))
        rng = np.random.default_rng(16)  # the first search: neighbours and B only
        while len(starts) < 24:
            z = np.zeros(nvar)
            scale = (0.08, 0.25, 0.5)[len(starts) % 3]
            z[:9] = rng.normal(scale=scale, size=9)
            z[9:18] = rng.normal(scale=scale / 2, size=9)
            starts.append((f"seed 16 draw {len(starts) - 3}", z))
        rng = np.random.default_rng(17)  # added after the audit: X moves, and the epoch where it is free
        for k in range(24):
            z = np.zeros(nvar)
            scale = (0.05, 0.15, 0.3, 0.6)[k % 4]
            z[:9] = rng.normal(scale=scale, size=9)
            z[9:18] = rng.normal(scale=scale / 3, size=9)
            z[18:21] = rng.normal(scale=scale, size=3)
            epoch_step = rng.normal(scale=20 * scale)
            if free_t:
                z[21] = epoch_step
            starts.append((f"seed 17 draw {k}", z))
        if free_t:
            starts.append(("audit placement", audit_z.copy()))
        starts_used["epoch of X free" if free_t else "epoch of X fixed at 3000"] = len(starts)
        res_f = {}
        for (a, b), label in zip(pairs, ("N1N2", "N1N3", "N2N3"), strict=True):
            vals = []
            where = []
            for sign in (1.0, -1.0):
                best = None
                best_at = None
                for start, z0 in starts:
                    def obj(z, a=a, b=b, sign=sign):
                        p, _, _ = unpack(z, free_t)
                        cth = p[a] @ p[b] / (np.linalg.norm(p[a]) * np.linalg.norm(p[b]))
                        return sign * cth
                    r = minimize(obj, z0, method="SLSQP",
                                 constraints=[dict(type="ineq", fun=lambda z: cons(z, free_t))],
                                 options=dict(maxiter=400, ftol=1e-12))
                    for cand, how in ((z0, "start"), (r.x, "optimized")):  # a feasible start counts as attained
                        p, x, t = unpack(cand, free_t)
                        if check(p, x, t):
                            th = angle(p[a], p[b])
                            if best is None or (sign > 0 and th > best) or (sign < 0 and th < best):
                                best = th
                                best_at = dict(start=start, reached_by=how, positions=p.tolist(), X=x.tolist(),
                                               epoch=t)
                vals.append(best)
                where.append(best_at)
            lo, hi = vals[1], vals[0]
            q = pairs.index((a, b))
            res_f[label] = dict(
                attained_min_deg=lo, attained_max_deg=hi,
                placement_at_attained_min=where[1], placement_at_attained_max=where[0],
                v_prediction_inside_attained_range=bool(lo is not None and lo <= pv[q] <= hi),
                w_prediction_inside_attained_range=bool(lo is not None and lo <= pw[q] <= hi),
                attained_range_crosses_90_deg=bool(lo is not None and lo < 90 < hi))
        ranges["epoch of X free" if free_t else "epoch of X fixed at 3000"] = res_f
    undecided = any(r["v_prediction_inside_attained_range"] and r["w_prediction_inside_attained_range"]
                    for rr in ranges.values() for r in rr.values())
    volume_agree = len({json.dumps(pl["pair_decisions"], sort_keys=True) for k, pl in out_pl.items()
                        if "dimension_volume" in k}) == 1
    decides = {}
    for f, pred in (("v", pv), ("w", pw)):
        every_placement = all(all(d == f for d in pl["pair_decisions"].values()) for pl in out_pl.values())
        every_range = all(r["attained_min_deg"] is not None and (r["attained_min_deg"] - 90) * (pred[q] - 90) > 0
                          and (r["attained_max_deg"] - 90) * (pred[q] - 90) > 0
                          for rr in ranges.values() for q, r in enumerate(rr.values()))
        decides[f] = every_placement and every_range
    crossing = {mode: [lab for lab, r in rr.items() if r["attained_range_crosses_90_deg"]]
                for mode, rr in ranges.items()}
    split = sorted({" ".join(f"{k} {d}" for k, d in pl["pair_decisions"].items()) for pl in out_pl.values()})
    if decides["v"] != decides["w"]:
        verdict = "v" if decides["v"] else "w"
    elif undecided:
        verdict = "no decision: an attained range contains both predictions"
    else:
        verdict = (f"no frame decided: pair decisions {'; '.join(split)} in the placements; attained ranges "
                   "crossing 90 degrees: " + "; ".join(f"{mode}: {', '.join(c) or 'none'}"
                                                       for mode, c in crossing.items()))
    status = {}
    for path in (panel_path, sl / "ranges_space.py", dv_path):
        rel = path.relative_to(rer).as_posix()
        tracked = subprocess.run(["git", "-C", str(rer), "ls-files", "--error-unmatch", rel],
                                 capture_output=True).returncode == 0
        same = subprocess.run(["git", "-C", str(rer), "diff", "--quiet", INPUTS_COMMIT, "--", rel]).returncode == 0
        status[rel] = (f"committed; identical at {INPUTS_COMMIT[:9]}" if tracked and same
                       else f"not identical at {INPUTS_COMMIT[:9]}")
    return dict(
        **tag("2b", SEVERAL, FIT, participants=L202_PARTICIPANTS,
              note="supplied stationary flat placements fitted to the compared journal ranges of the Level 202 panel"),
        panel_sha256=sha_file(panel_path),
        dimension_volume_sha256=sha_file(dv_path) if dv is not None else None,
        input_status=status,
        class_scope=("The class searched here holds stationary flat placements of seven receiver histories and the "
                     "home event of origin 1510014976 in which all seven receiver epochs are zero and all seven tick "
                     "sizes equal one, as in the examples of slice202/ranges_space.md. It is a subclass of that "
                     "report's class, which allows arbitrary clock origins and different positive constant tick "
                     "sizes. On larger domains, further reports of the same journals reject these descriptions: "
                     "origin 1444937728 rejects the station placement of C, N1 and B shared by all three placements "
                     "(row_26/moving_volume.md), and origins 1444937728 and 1451623809 together exclude every "
                     "stationary flat description with constant local clock rates and exact reflection of every "
                     "causal relation and incomparability, in any number of spatial dimensions "
                     "(slice202/ranges_limit.md). The ranges below are readings of a fit to the selected panel."),
        attained_ranges_note=("Every minimum and maximum is the most extreme angle attained by a placement that passes "
                              "the panel check; the feasible range is at least as wide. 'inside' compares the declared "
                              "prediction with the attained range."),
        feasible_starts=starts_used,
        settling_comparison=("Prompt round trips timed on the initiator's own clock between C and each "
                             "neighbour and between each pair of neighbours, under prompt reflection and "
                             "straight propagation at the limiting speed, fix the six lengths and hence the "
                             "three angles at C; the six round trips N2 to N3 of row_26/dimension_volume.md "
                             "are one of them. The journals contain no such echo."),
        slice_rows=rows,
        slice_rows_read_sha256=rows_sha,
        observer_0=dict(key=L202_IDS[0], gateway_ports=dict(N1=port[L202_IDS[1]], N2=port[L202_IDS[2]],
                                                            N3=port[L202_IDS[3]]),
                        slots=dict(N1=slot_of[L202_IDS[1]], N2=slot_of[L202_IDS[2]], N3=slot_of[L202_IDS[3]]),
                        cell_distances=[int(dist[port[L202_IDS[a]], port[L202_IDS[b]]]) for a, b in pairs],
                        v_angles=pv, w_angles=pw),
        X=dict(origin=panel["extra_home"]["origin"], ingress_at_C=panel["extra_home"]["ingress"][0],
               ingress_neighbour_at_C=["N1", "N2", "N3"][[slot_of[k] for k in L202_IDS[1:4]].index(
                   panel["extra_home"]["ingress"][0])]),
        placements=out_pl,
        feasible_ranges_deg=ranges,
        volume_placements_agree_on_pair_decisions=volume_agree,
        verdict=verdict,
    )


BUILDER_DESCRIPTION = "the sphere builder of the simulator source (fedgeom.py, not in this repository)"


def builder_record(path):
    """Compare the embedded template with PORT_VECTORS of the builder, when the builder is supplied."""
    if not path:
        return dict(description=BUILDER_DESCRIPTION, supplied=False)
    text = Path(path).read_text()
    m = re.search(r"PORT_VECTORS = np\.array\(\[([^\]]*)\]", text)
    need(m is not None, "builder PORT_VECTORS")
    value = {"PHI": PHI, "-PHI": -PHI}
    rows = [[value[t] if t in value else float(int(t)) for t in (x.strip() for x in tup.split(","))]
            for tup in re.findall(r"\(([^()]*)\)", m.group(1))]
    same = bool(np.array_equal(np.array(rows, float), TEMPLATE))
    need(same, "embedded template equals the builder's PORT_VECTORS")
    return dict(description=BUILDER_DESCRIPTION, supplied=True, file="fedgeom.py", sha256=sha_file(path),
                port_vectors_equal_embedded_template=same)


def git_head():
    return subprocess.run(["git", "-C", str(RER), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()


def research_inputs(files, commit):
    """SHA-256 of every research-checkout file read or imported, by repository-relative name, and git identity."""
    root = RER.resolve()
    names = set(files)
    for mod in list(sys.modules.values()):
        f = getattr(mod, "__file__", None)
        if not f:
            continue
        try:
            names.add(Path(f).resolve().relative_to(root).as_posix())
        except ValueError:
            pass
    names = sorted(names)

    def git(*a):
        return subprocess.run(["git", "-C", str(root), *a], capture_output=True, text=True)

    tracked = git("ls-files", "--error-unmatch", "--", *names).returncode == 0
    identical = {c: bool(tracked and git("diff", "--quiet", c, "--", *names).returncode == 0)
                 for c in (INPUTS_COMMIT, AUDITED_COMMIT, commit)}
    return {n: sha_file(root / n) for n in names}, identical


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--spheres", required=True, help="folder of the four sphere archives and their manifest")
    ap.add_argument("--slice", required=True, help="folder of the Level 202 slice and its manifest")
    ap.add_argument("--builder", default=os.environ.get("BUILDER"), help=BUILDER_DESCRIPTION + "; optional")
    ap.add_argument("--out", required=True)
    ap.add_argument("--levels", default="1,2,3,4", help="sphere levels (all four for the recorded result)")
    args = ap.parse_args()
    levels_run = tuple(int(x) for x in args.levels.split(","))
    rer, spheres, slice_dir = RER, Path(args.spheres), Path(args.slice)
    rer_commit = git_head()  # read at the start; the inputs are compared with this commit at the end
    from model.executable_model import carrier
    from model.experiments.joined_seam.current_epoch import oriented_cell_frames
    from model.candidate_laws.reciprocal_seam.coupled.gauge.pointed_chart import choose_frame, proper_actions

    need(sha_file(spheres / "manifest.json") == SPHERES_MANIFEST, "spheres manifest")
    need(sha_file(slice_dir / "manifest.json") == SLICE_MANIFEST, "slice manifest")
    manifest = json.loads((spheres / "manifest.json").read_bytes())
    slice_manifest = json.loads((slice_dir / "manifest.json").read_bytes())
    builder_file = builder_record(args.builder)
    dist = cell_tables(carrier.CELL_SEAMS)
    v, w = frames(oriented_cell_frames)
    aut = set(map(tuple, carrier.automorphisms(carrier.CELL_SEAMS)))
    proper = proper_actions(carrier)
    rho = covering_radius(v)
    need(abs(rho - covering_radius(w)) < 1e-9, "same covering radius in both frames")
    angles_by_distance = {str(d): dict(v=sorted({round(angle(v[a], v[b]), 6) for a in range(12) for b in range(12)
                                                 if a != b and dist[a, b] == d}),
                                       w=sorted({round(angle(w[a], w[b]), 6) for a in range(12) for b in range(12)
                                                 if a != b and dist[a, b] == d}))
                          for d in (1, 2, 3)}
    seeds = dict(K1a=11, K1b=12, K2=13, K3=14, K4=15)
    levels = {}
    archives = {}
    l1_rows = None
    for L in levels_run:
        f = spheres / f"level{L}-seed{SEED}.npz"
        run = next(r for r in manifest["runs"] if r["level"] == L)
        digest = sha_file(f)
        need(digest == run["archive_sha256"], f"archive level {L}")
        archives[f"{spheres.name}/{f.name}"] = digest
        s = load_sphere(f)
        dec = decode_checks(s)
        one, rows = level_one(s, dist, v, w, proper, choose_frame)
        if L == 1:
            l1_rows = rows
            builder = builder_level_one(rer, s, v, w, dist)
        two = level_two(s, dist, v, w, rho, seeds, aut)
        levels[str(L)] = dict(
            archive=f.name, archive_sha256=digest, observers=len(s["mouths"]),
            journals=tag("2b input", ONE, ARCHIVED, **dec,
                         note="each home's first-receipt journal; a compared pair of journals is a shared record"),
            level_1=tag("1", ONE, ARCHIVED, **one,
                        note="each home's gateway ports are fixed by the declared gluing and stored in the archive; "
                             "frame angles are declared code; face sizes are read from the storage graph"),
            level_2b=two,
        )
        print(f"level {L}: homes {len(s['mouths'])}, verdict {two['real']['homes']['verdict']}", flush=True)
    level_202 = l202(rer, slice_dir, v, w, rho, dist)
    read = ["model/executable_model/carriers/FEDERATION_LEVEL1.npz",
            "model/candidate_laws/reciprocal_seam_v4/openwave/slice202/ranges.json",
            "model/candidate_laws/reciprocal_seam_v4/openwave/row_26/dimension_volume.json"]
    rer_files, identical = research_inputs(read, rer_commit)
    material = [f"{slice_dir.name}/material/{n}" for n in ("keys.u64", "neighbors.u32", "ports.u8")]
    result = dict(
        title="Which declared frame of the cell do directions reconstructed from the observers' journals follow?",
        law="reciprocal_seam_v4",
        campaign="20261213-v4-r13952-01",
        release="20261203-electric-seams-v1",
        seed=SEED,
        spheres_manifest_sha256=SPHERES_MANIFEST,
        slice_manifest_sha256=SLICE_MANIFEST,
        rer_commit=rer_commit,
        rer_inputs_identical_at=identical,
        inputs=dict(
            research_checkout=rer_files,
            observations={f"{spheres.name}/manifest.json": SPHERES_MANIFEST, **archives,
                          f"{slice_dir.name}/manifest.json": SLICE_MANIFEST,
                          **{n: slice_manifest["files"][n]["sha256"] for n in material}},
            observations_note=("names are relative to the observations folder of the campaign; the three slice "
                               "material files are not hashed again: their SHA-256 is read from the verified slice "
                               "manifest, and the bytes read are hashed in level_202.slice_rows_read_sha256"),
            builder=builder_file),
        environment=dict(python=platform.python_version(), numpy=np.__version__, scipy=scipy.__version__,
                         sympy=getattr(sys.modules.get("sympy"), "__version__", None)),
        levels_tested=dict(
            tested=["1", "2b"], not_tested=["2a"],
            definitions={"1": "substrate and declared code", "2a": "what observers measure with detectors",
                         "2b": "shared account: agreed events and causal order, then geometry"},
            open_link="The frame identification is a 2b -> 1 link. Spin at 2a also needs the observers' rotation of a "
                      "candidate to act as a closed word of the cell, read against an unchanged arm, with the "
                      "rotation fixed by measured directions: mutual angles from shared ranges or lengths below one "
                      "tick, since one gateway bearing resolves only the covering radius of twelve ports."),
        declared=dict(
            **tag("1", NONE, DECLARED),
            angles_by_cell_distance_deg=angles_by_distance,
            covering_radius_deg=rho,
            half_separation_deg=HALF_GAP,
            automorphisms=len(aut), proper_maps=len(proper)),
        builder_level_1=builder,
        level_1_homes=[dict(**r, **tag("1", ONE, ARCHIVED)) for r in l1_rows],
        spheres=levels,
        level_202=level_202,
        seeds=dict(jitter=list(JITTER_SEEDS), **seeds, K1_distribution=list(K1_SEEDS),
                   K4_distribution=list(K4_SEEDS), feasible_starts=[16, 17]),
    )
    Path(args.out).write_text(json.dumps(rnd(result), indent=1, allow_nan=False) + "\n")


if __name__ == "__main__":
    main()
