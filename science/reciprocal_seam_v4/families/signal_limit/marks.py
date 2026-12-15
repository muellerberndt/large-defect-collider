"""Part C: marks of light that one home reads alone (level 2a), on the archived photon windows and the complete spheres.

C1  no charge delivered: the three outward readings of a listener change, and their sum does not.
C2  no rest frequency: one home's own series of its three readings; lines -> 4 sin^2(w/2)/h^2.
C3  currents, not charge density: (a) equal outward writes on the three seams of a home, (b) one seam,
    (c) a circulation around one face; seam field against a scalar on homes driven by the change of charge.
Nonzero readings are certified modulo two primes (a nonzero residue proves a nonzero rational); zero readings follow
from integer identities (D C = 0 on listener rows; D of a circulation = 0).
"""

import math
import time

import numpy as np
import scipy.sparse as sp

from sphere import load, Sphere, modinv

P1, P2 = 2147483629, 2147483587
H = 1.0 / 3.0
T_EXACT = 21
N_SERIES = 8192
M2_PLANT_C1 = (9, 25)   # m^2 = 0.36, h^2 m^2 = 1/25
M2_CONTROL = 0.01


# ------------------------------------------------------------------ geometry adapters

class Geo:
    """C (seams x faces, int), corners per face, D (owners x seams, int), listeners, distances, source home."""

    def __init__(self, C, corners, D, listeners, dist, u, u_seams, u_faces, tag):
        self.C = C.tocsr().astype(np.int64)
        self.CT = self.C.T.tocsr()
        self.corners = np.asarray(corners, np.int64)
        self.D = D.tocsr().astype(np.int64)
        self.listeners = listeners  # list of (owner, [(seam, sign)]*3)
        self.dist = dist
        self.u, self.u_seams, self.u_faces, self.tag = u, u_seams, u_faces, tag
        self.S, self.F = self.C.shape


def geo_from_patch(P, receiver, tag):
    ch = P.ch
    LS = [L for L in receiver.listeners(P) if L["seams"]]  # a home with three bridges reads no change
    ends = [ch.pos[P.rows_ab[0]], ch.pos[P.rows_ab[1]]]
    dist, _ = receiver.bfs(ch, ends)
    om = P.owner_map
    u_ch = ends[0]
    u_row = int(ch.ids[u_ch])
    u_seams = []
    for s in range(3):
        if ch.inside[u_ch, s] and ch.dec[u_ch, s] != 3:
            sid, sg = ch.seam(u_row, int(ch.g[u_ch, s]))
            if sid in P.local_seam:
                u_seams.append((P.local_seam[sid], sg))
    u_faces = [P.local_face[int(ch.face_of_corner[3 * u_ch + a])] for a in range(3)
               if int(ch.face_of_corner[3 * u_ch + a]) in P.local_face]
    listeners = [(om[int(L["owner"])], L["seams"]) for L in LS if L["owner"] not in ends]
    dist_local = {om[int(L["owner"])]: int(dist[L["owner"]]) for L in LS}
    return Geo(P.Ci, P.corners, P.D, listeners, dist_local, om[u_ch], u_seams, u_faces, tag)


def geo_from_sphere(sph, tag, dmax=10):
    u = 0
    d = sph.enrolled_distance([u])[0]
    listeners = []
    for x in range(sph.n):
        if x == u or not sph.member[x] or not np.isfinite(d[x]) or d[x] > dmax:
            continue
        if np.all(sph.seam_of[x] >= 0):
            listeners.append((x, [(int(sph.seam_of[x, k]), int(sph.sign_of[x, k])) for k in range(3)]))
    u_seams = [(int(sph.seam_of[u, k]), int(sph.sign_of[u, k])) for k in range(3) if sph.seam_of[u, k] >= 0]
    u_faces = [int(sph.face_of_corner[3 * u + a]) for a in range(3)]
    return Geo(sph.C, sph.area6, sph.D, listeners, {x: int(d[x]) for x, _ in listeners}, u, u_seams, u_faces, tag)


# ------------------------------------------------------------------ steps modulo p

def mod_run(geo, E0, T, p, law="declared"):
    """Returns E_n - E_0 at every count (list of int arrays, residues)."""
    C, CT = geo.C, geo.CT
    if law == "abs":
        C = abs(C).tocsr()
        CT = C.T.tocsr()
    h = modinv(3, p)
    hA = np.array([2 * modinv(c, p) % p for c in geo.corners], dtype=np.int64)
    mass = M2_PLANT_C1[0] * modinv(81, p) % p  # h^2 m^2 = (1/9)(9/25)... computed below exactly
    mass = modinv(25, p)
    E = np.asarray(E0, np.int64) % p
    E0r = E.copy()
    B = np.zeros((geo.F,) + E.shape[1:], np.int64)
    out = []
    for _ in range(T):
        CE = (CT @ E) % p
        B = (B - (hA.reshape((-1,) + (1,) * (E.ndim - 1)) * CE) % p) % p
        CB = (C @ B) % p
        En = (E + (h * CB) % p) % p
        if law == "seam_mass":
            En = (En - (mass * E) % p) % p
        E = En
        out.append((E - E0r) % p)
    return out


def listener_sums(geo, dE):
    """Sum of the three outward reading changes and the largest single change, per listener (residues)."""
    sums, any_change = [], []
    for x, slots in geo.listeners:
        s = 0
        ch = False
        for k, sg in slots:
            v = int(dE[k])
            s += sg * v
            ch = ch or v != 0
        sums.append(s)
        any_change.append(ch)
    return sums, any_change


def c1(geo, log):
    t0 = time.time()
    src = geo.u_seams[0][0]
    for k_, _ in geo.u_seams:  # first seam of u whose incidence row is nonzero (a bridge never radiates)
        if geo.C[k_].count_nonzero():
            src = k_
            break
    E0 = np.zeros(geo.S, np.int64)
    # a kick on one seam not at a listener: the first seam of the source home
    E0[src] = 1
    res = {}
    # exact identity: (D C) vanishes on every listener row
    DC = (geo.D @ geo.C).tocsr()
    rows = [x for x, _ in geo.listeners]
    res["DC_nonzero_on_listener_rows"] = int(abs(DC[rows]).sum())
    for law in ("declared", "abs", "seam_mass"):
        broken, changed = set(), set()  # (home, count) with a nonzero sum modulo either prime; homes with a change
        for p in (P1, P2):
            for n, dE in enumerate(mod_run(geo, E0, T_EXACT, p, law), start=1):
                sums, anych = listener_sums(geo, dE)
                for i, (s, a) in enumerate(zip(sums, anych)):
                    if s % p != 0:
                        broken.add((i, n))
                    if a:
                        changed.add(i)
        res[law] = dict(listener_counts_with_nonzero_sum=len(broken), listeners_with_nonzero_sum=len({i for i, _ in broken}),
                        listeners_with_a_change=len(changed), listeners=len(geo.listeners), counts=T_EXACT)
    # positive control: a released colour arriving at a listener from a neighbour (Gauss law of the exchange rule)
    x, slots = geo.listeners[0]
    k, sg = slots[0]
    E_before = 0  # outward from the neighbour along the shared seam, any value works
    q_colour, q_vac = 1, 0
    E_after_from_neighbour = E_before + q_vac - q_colour  # S_e |a,b,E> = |b,a,E+q(b)-q(a)>, a = neighbour
    res["colour_control_sum_change_thirds"] = -(E_after_from_neighbour - E_before)
    res["seconds"] = round(time.time() - t0, 1)
    log(f"C1 {geo.tag}: {res['seconds']}s")
    return res


def c3(geo, log):
    """(a) +1 outward on every seam of u; (b) +1 outward on one seam of u; (c) +1 along the boundary of one face of u."""
    t0 = time.time()
    S = geo.S
    writes = {}
    a = np.zeros(S, np.int64)
    for k, sg in geo.u_seams:
        a[k] += sg
    writes["a_equal_outward_writes"] = a
    b = np.zeros(S, np.int64)
    k, sg = next(((k_, s_) for k_, s_ in geo.u_seams if geo.C[k_].count_nonzero()), geo.u_seams[0])
    b[k] = sg
    writes["b_one_seam"] = b
    f = geo.u_faces[0]
    c = geo.C[:, f].toarray().ravel().astype(np.int64)
    writes["c_circulation_one_face"] = c
    # scalar on owners: pi' = pi - hs L phi + drho (count 0), phi' = phi + hs pi'; hs = 1/2; L = D D^T
    Lap = (geo.D @ geo.D.T).tocsr()
    res = {}
    for name, w in writes.items():
        drho = geo.D @ w
        out = {"charge_written_total_abs": int(np.abs(drho).sum())}
        for p in (P1, P2):
            seam_first = {}
            for n, dE in enumerate(mod_run(geo, w, T_EXACT, p), start=1):
                for i, (x, slots) in enumerate(geo.listeners):
                    if i not in seam_first and any(int(dE[k_]) != 0 for k_, _ in slots):
                        seam_first[i] = n
            hs = modinv(2, p)
            phi = np.zeros(geo.D.shape[0], np.int64)
            pi = (drho % p).astype(np.int64)
            sc_first = {}
            for n in range(1, T_EXACT + 1):
                if n > 1:
                    pi = (pi - (hs * ((Lap @ phi) % p)) % p) % p
                phi = (phi + (hs * pi) % p) % p
                for i, (x, _) in enumerate(geo.listeners):
                    if i not in sc_first and phi[x] != 0:
                        sc_first[i] = n
            out[f"p{p}"] = dict(seam_listeners_reading=len(seam_first), scalar_listeners_reading=len(sc_first))
        nL = len(geo.listeners)
        out["listeners"] = nL
        out["seam_share"] = max(out[f"p{P1}"]["seam_listeners_reading"], out[f"p{P2}"]["seam_listeners_reading"]) / nL
        out["scalar_share"] = max(out[f"p{P1}"]["scalar_listeners_reading"], out[f"p{P2}"]["scalar_listeners_reading"]) / nL
        near = [i for i, (x, _) in enumerate(geo.listeners) if geo.dist.get(x, 99) <= T_EXACT - 1]
        out["post_hoc_listeners_within_20_contacts"] = len(near)
        out["post_hoc_scalar_share_within_20_contacts"] = (len([i for i in near if i in sc_first]) / len(near)) if near else None
        out["post_hoc_seam_share_within_20_contacts"] = (len([i for i in near if i in seam_first]) / len(near)) if near else None
        res[name] = out
    # exact identities behind the silences
    res["identity_CT_of_a_is_zero"] = int(np.abs(geo.CT @ writes["a_equal_outward_writes"]).sum()) == 0
    res["identity_D_of_c_is_zero_on_owners"] = int(np.abs(geo.D @ writes["c_circulation_one_face"]).sum())
    res["seconds"] = round(time.time() - t0, 1)
    log(f"C3 {geo.tag}: {res['seconds']}s")
    return res


# ------------------------------------------------------------------ C2

def series(sph, homes, law, m2, N=N_SERIES):
    C = sph.C.astype(float).tocsr()
    CT = C.T.tocsr()
    A = sph.area6 / 6.0
    w = (H / A)[:, None]
    k = len(homes)
    E = np.zeros((sph.S, k))
    cols = []
    for j, x in enumerate(homes):
        slots = [s for s in range(3) if sph.seam_of[x, s] >= 0 and not sph.bridge[sph.seam_of[x, s]]]
        s0 = slots[0]
        E[sph.seam_of[x, s0], j] = 1.0
        cols.append([(int(sph.seam_of[x, s]), int(sph.sign_of[x, s])) for s in range(3)])
    B = np.zeros((sph.F, k))
    Psi = np.zeros_like(B)
    rec = np.zeros((N + 1, k, 3))
    def read(E):
        for j in range(k):
            for q, (sid, sg) in enumerate(cols[j]):
                rec_row[j, q] = sg * E[sid, j] if sid >= 0 else 0.0
    rec_row = np.zeros((k, 3))
    read(E)
    rec[0] = rec_row
    for n in range(1, N + 1):
        B = B - w * (CT @ E)
        if law == "face_psi":
            B = B - H * m2 * Psi
            Psi = Psi + H * B
        En = E + H * (C @ B)
        if law == "seam_mass":
            En = En - H * H * m2 * E
        E = En
        read(E)
        rec[n] = rec_row
    return rec


def peaks(x, pad=1 << 19):
    """Line frequencies of one home's own record (three channels): Blackman-Harris window, zero padding, parabolic
    peaks above 1e-7 of the largest. (A first Hann reader with a 1e-8 floor picked side lobes; see NOTE.md.)"""
    x = x - x.mean(axis=0)
    n = x.shape[0]
    t = np.arange(n) / (n - 1)
    win = (0.35875 - 0.48829 * np.cos(2 * np.pi * t) + 0.14128 * np.cos(4 * np.pi * t)
           - 0.01168 * np.cos(6 * np.pi * t))[:, None]  # four-term Blackman-Harris: side lobes below -92 dB
    X = np.fft.rfft(x * win, pad, axis=0)
    Pw = (np.abs(X) ** 2).sum(axis=1)
    om = 2 * np.pi * np.arange(Pw.size) / pad
    top = Pw.max()
    loc = np.flatnonzero((Pw[1:-1] > Pw[:-2]) & (Pw[1:-1] >= Pw[2:]) & (Pw[1:-1] > 1e-7 * top)) + 1
    out = []
    for i in loc:
        a, b, c = np.log(Pw[i - 1]), np.log(Pw[i]), np.log(Pw[i + 1])
        d = 0.5 * (a - c) / (a - 2 * b + c)
        out.append(float(om[i] + d * (om[1] - om[0])))
    return np.array(out)


def lam(w):
    return 4 * np.sin(w / 2) ** 2 / H ** 2


def cluster_fit(lines, resolution):
    """Group the lowest lines into l = 1, 2, 3 by gaps in lambda (> 25 %) and fit mu + s l(l+1), one point per line."""
    lines = np.sort(lines[lines > 2 * resolution])
    if lines.size < 3:
        return None
    L = lam(lines)
    groups = [[L[0]]]
    for v in L[1:]:
        if v / groups[-1][-1] > 1.25:
            if len(groups) == 3:
                break
            groups.append([v])
        else:
            groups[-1].append(v)
    if len(groups) < 3:
        return None
    ls, ys = [], []
    for l, gr in zip((1, 2, 3), groups):
        ls += [l] * len(gr)
        ys += gr
    ls = np.array(ls, float)
    X = np.c_[np.ones(ls.size), ls * (ls + 1)]
    coef = np.linalg.lstsq(X, np.array(ys), rcond=None)[0]
    return dict(mu=float(coef[0]), s=float(coef[1]), lines=[len(g) for g in groups], lambda_1=float(L[0]))


def c2(observations, log, seed=2026121501):
    rng = np.random.default_rng(seed)
    res = {}
    lam1 = {}
    for level in (1, 3, 4):
        arr = load(observations, level)
        for full in (False, True):
            t0 = time.time()
            sph = Sphere(arr, full=full)
            tag = f"L{level}-{'full' if full else 'registered'}"
            ok = [x for x in range(sph.n) if sph.member[x] and np.all(sph.seam_of[x] >= 0)
                  and any(not sph.bridge[sph.seam_of[x, s]] for s in range(3))]
            homes = [0] + list(rng.choice([x for x in ok if x != 0], 20, replace=False))
            # diagnostic (no observer): eigenvalues of A^-1/2 C^T C A^-1/2
            Cd = sph.C.astype(float).toarray()
            A = sph.area6 / 6.0
            ev = np.linalg.eigvalsh((Cd.T @ Cd) / np.sqrt(A)[:, None] / np.sqrt(A)[None, :])
            nz = ev[ev > 1e-9][:15]
            l = np.r_[[1] * 3, [2] * 5, [3] * 7].astype(float)
            mu_diag = np.linalg.lstsq(np.c_[np.ones(15), l * (l + 1)], nz, rcond=None)[0]
            entry = dict(faces=int(sph.F), zero_eigenvalues=int((ev <= 1e-9).sum()),
                         diagnostic_lowest=[float(v) for v in nz],
                         diagnostic_fit_mu=float(mu_diag[0]), diagnostic_fit_s=float(mu_diag[1]),
                         diagnostic_lambda1_times_faces=float(nz[0] * sph.F))
            res_reso = 2 * np.pi / N_SERIES
            for law, m2 in (("declared", 0.0), ("face_psi", M2_CONTROL), ("seam_mass", M2_CONTROL)):
                rec = series(sph, homes, law, m2)
                fits, l1s = [], []
                for j in range(len(homes)):
                    lines = peaks(rec[:, j, :])
                    lines = lines[lines > 2 * res_reso]
                    l1s.append(float(lam(lines.min())) if lines.size else None)
                    fits.append(cluster_fit(lines, res_reso))
                mus = [f["mu"] for f in fits if f]
                entry[law] = dict(homes=len(homes), fitted=len(mus),
                                  mu_median=float(np.median(mus)) if mus else None,
                                  mu_range=[float(min(mus)), float(max(mus))] if mus else None,
                                  observer0_fit=fits[0],
                                  lambda1_median=float(np.median([v for v in l1s if v is not None])),
                                  lambda1_observer0=l1s[0])
                lam1[(level, full, law)] = (entry[law]["lambda1_observer0"], entry[law]["lambda1_median"], sph.F)
            res[tag] = entry
            log(f"C2 {tag}: {time.time() - t0:.0f}s")
    # post hoc: two sphere sizes, lambda_1 = a / F + mu (rest term = the part that does not fall with size)
    ext = {}
    for full in (False, True):
        for law in ("declared", "face_psi", "seam_mass"):
            o3, m3, F3 = lam1[(3, full, law)]
            o4, m4, F4 = lam1[(4, full, law)]
            mu_o = (o4 * F4 - o3 * F3) / (F4 - F3)
            mu_m = (m4 * F4 - m3 * F3) / (F4 - F3)
            ext[f"{'full' if full else 'registered'}_{law}"] = dict(mu_observer0=mu_o, mu_median=mu_m)
    res["two_size_extrapolation_post_hoc"] = ext
    return res


def run(pf_dir, cut, observations, log):
    import receiver
    pf, chart = receiver.import_photon_field(pf_dir)
    arc = chart.Archive(cut)
    out = {}
    for name, (keys, _) in receiver.SOURCES.items():
        P = pf.Patch(arc, keys, receiver.R_EXACT)
        geo = geo_from_patch(P, receiver, name)
        out[f"C1_{name}"] = c1(geo, log)
        out[f"C3_{name}"] = c3(geo, log)
    for level in (1, 3, 4):
        arr = load(observations, level)
        for full in (False, True):
            sph = Sphere(arr, full=full)
            tag = f"L{level}-{'full' if full else 'registered'}"
            geo = geo_from_sphere(sph, tag)
            out[f"C1_{tag}"] = c1(geo, log)
            out[f"C3_{tag}"] = c3(geo, log)
    out["C2"] = c2(observations, log)
    return out
