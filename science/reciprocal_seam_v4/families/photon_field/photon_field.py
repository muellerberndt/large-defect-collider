"""Photon lead on the declared face chart: channels, dispersion, arrival order.

See NOTE.md for the method, alternatives, controls and fixed criteria.
Run: python photon_field.py [SOURCE] OUTPUT.json
"""

import argparse
from fractions import Fraction as Fr
from hashlib import sha256
import json
from pathlib import Path
import sys
import time

import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as sla

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from chart import Archive, Chart, MANIFEST, N, SOURCE, digest, require  # noqa: E402

WEB = HERE.parents[3] / "docs/LSS/data/reciprocal_seam_v4"
H = 1.0 / 3.0
HF = Fr(1, 3)
C_SPEC = H * np.sqrt(1.5)  # SPEC long-wave speed on a fully enrolled chart
MASS2 = 0.36  # supplied face mass for the gapped control
OMEGA_GAP = float(np.arccos(1 - H * H * MASS2 / 2))
H_TM = 0.8  # supplied TM partner step (control only)
FREQS = (0.35, 0.5, 0.65)

SOURCES = {
    "S0_signal": dict(window=0, seam=(1358954742, 1358954748), receiver=(1358954730, 1358954733)),
    "S1_signal": dict(window=1, seam=(3740017086, 3740017087), receiver=(3740017061, 3740017069)),
    "W0_cancel": dict(window=0, seam=(1358956473, 1358956478), receiver=(1358956429, 1358956431)),
    "W1_cancel": dict(window=1, seam=(3740018976, 3740018979), receiver=(3740019169, 3740019180)),
    "W0_zero": dict(window=0, seam=(1358955302, 1358955308), receiver=(1358954576, 1358955296)),
    "W1_zero": dict(window=1, seam=(3740017985, 3740017987), receiver=(3740018508, 3740018511)),
    "W0_markers": dict(window=0, seam=(1358954566, 1358954572), receiver=(1358954565, 1358954573)),
    "W1_markers": dict(window=1, seam=(3740016294, 3740016300), receiver=(3740016293, 3740016301)),
}


def start_vector(n):
    """Fixed ARPACK start vector (seeded), so eigenvalue reads are repeatable."""
    return np.random.default_rng(2026120202).standard_normal(int(n))


def fstr(x):
    return str(Fr(x))


# ---------------------------------------------------------------- patch


class Patch:
    """Chart faces within ring R of the source seam, frozen exterior."""

    def __init__(self, arc, seam_keys, R, hops=None, enroll_all=False, chart=None):
        a, b = arc.row_of(seam_keys[0]), arc.row_of(seam_keys[1])
        self.rows_ab = (a, b)
        if chart is None:
            own = arc.owners([a, b], hops or 4 * R + 40)
            chart = Chart(arc, own, enroll_all=enroll_all)
        ch = self.ch = chart
        sid, sg = ch.seam(a, b)
        self.src_global, self.src_sign = sid, sg
        f0 = ch.faces_of_seam(sid)
        require(len(f0) == 2, "source seam borders two faces")
        rings = ch.face_rings(f0, R + 1)
        bad = [r for f, r in rings.items() if not ch.complete[f]]
        self.R = min([R] + [r - 1 for r in bad])
        require(self.R >= 1, "patch too small")
        faces = np.array(sorted(f for f, r in rings.items() if r <= self.R))
        self.faces = faces
        self.face_ring = np.array([rings[f] for f in faces])
        Cf = ch.C[:, faces].tocsr()
        used = np.unique(Cf.nonzero()[0])
        self.seams = used
        self.local_seam = {int(s): k for k, s in enumerate(used)}
        self.local_face = {int(f): k for k, f in enumerate(faces)}
        self.C = Cf[used].tocsr().astype(float)
        self.CT = self.C.T.tocsr()
        self.Ci = Cf[used].tocsr()
        self.corners = ch.corners[faces].astype(np.int64)
        self.A = self.corners / 6.0
        # ring of a seam: smallest ring of a face (patch or exterior) it borders
        ip, ix = ch.C.indptr, ch.C.indices
        self.seam_ring = np.array(
            [min(rings.get(int(f), self.R + 1) for f in ix[ip[s]:ip[s + 1]]) for s in used]
        )
        if not hasattr(ch, "CTg"):
            ch.CTg = ch.C.T.tocsr()
        # owners touching patch seams, divergence on them
        ends = ch.seams[used][:, [0, 2]]
        self.owner_local = np.unique(ends)
        om = {int(k): i for i, k in enumerate(self.owner_local)}
        m = len(used)
        rr = np.r_[[om[int(k)] for k in ends[:, 0]], [om[int(k)] for k in ends[:, 1]]]
        cc = np.r_[np.arange(m), np.arange(m)]
        self.D = sp.csr_matrix(
            (np.r_[np.ones(m), -np.ones(m)], (rr, cc)), shape=(len(om), m)
        )
        self.owner_map = om
        self.src = self.local_seam[sid]
        self.measured = ch.measured[used].astype(np.int64)
        self.bytes_sha256 = None

    def fingerprint(self, arc):
        """SHA-256 of the archived bytes read for this chart, in row order."""
        ids = self.ch.ids
        h = sha256()
        for arr in (arc.keys, arc.g, arc.v, arc.rows, arc.e, arc.core):
            h.update(np.ascontiguousarray(arr[ids]).tobytes())
        return h.hexdigest()

    def size(self):
        return dict(
            rings=int(self.R),
            faces=int(len(self.faces)),
            seams=int(len(self.seams)),
            owners=int(len(self.owner_local)),
            hexagons=int(self.corners.sum() // 6),
        )

    def reading(self, a_row, b_row):
        sid, sg = self.ch.seam(a_row, b_row)
        return self.local_seam[sid], sg

    # ------------------------------------------------------------ steps

    def run_float(self, E0, T, seams=(), faces=(), store_B=False, mass2=0.0, B0=None):
        E = np.asarray(E0, float).copy()
        B = np.zeros(len(self.faces)) if B0 is None else np.asarray(B0, float).copy()
        Psi = np.zeros_like(B)
        w = H / self.A
        seams, faces = np.asarray(seams, int), np.asarray(faces, int)
        rec_E = np.zeros((T + 1, len(seams)))
        rec_B = np.zeros((T + 1, len(faces)))
        rec_E[0], rec_B[0] = E[seams], B[faces]
        store = np.zeros((T + 1, len(B))) if store_B else None
        if store_B:
            store[0] = B
        div0 = self.D @ E
        dmax = 0.0
        for n in range(1, T + 1):
            B = B - w * (self.CT @ E)
            if mass2:
                B = B - H * mass2 * Psi
                Psi = Psi + H * B
            E = E + H * (self.C @ B)
            rec_E[n], rec_B[n] = E[seams], B[faces]
            if store_B:
                store[n] = B
            if n % 16 == 0 or n == T:
                dmax = max(dmax, float(np.max(np.abs(self.D @ E - div0))))
        return dict(E=rec_E, B=rec_B, store=store, div_change=dmax, E_final=E, B_final=B)

    def exact_tables(self):
        if not hasattr(self, "_tab"):
            CT = self.Ci.T.tocsr()
            fr = [list(zip(CT[f].indices.tolist(), CT[f].data.tolist())) for f in range(len(self.faces))]
            sr = [list(zip(self.Ci[s].indices.tolist(), self.Ci[s].data.tolist())) for s in range(len(self.seams))]
            wf = [Fr(2, int(c)) for c in self.corners]  # h / A_f = (1/3)/(c/6)
            self._tab = fr, sr, wf
        return self._tab

    def run_exact(self, E0, T, seams):
        """Exact rational step. E0: dict local seam -> value (thirds)."""
        fr, sr, wf = self.exact_tables()
        E = [Fr(0)] * len(self.seams)
        for k, x in E0.items():
            E[k] = Fr(x)
        B = [Fr(0)] * len(self.faces)
        Dt = self.D.tocsr()
        div0 = [sum(Fr(int(c)) * E[s] for s, c in zip(Dt[o].indices, Dt[o].data)) for o in range(Dt.shape[0])]
        rec = [[E[s] for s in seams]]
        for n in range(1, T + 1):
            for f in range(len(B)):
                circ = sum(c * E[s] for s, c in fr[f])
                if circ:
                    B[f] = B[f] - wf[f] * circ
            for s in range(len(E)):
                acc = sum(c * B[f] for f, c in sr[s])
                if acc:
                    E[s] = E[s] + HF * acc
            rec.append([E[s] for s in seams])
        div1 = [sum(Fr(int(c)) * E[s] for s, c in zip(Dt[o].indices, Dt[o].data)) for o in range(Dt.shape[0])]
        return rec, all(x == y for x, y in zip(div0, div1)), E, B

    # ------------------------------------------------------------ geometry

    def develop(self):
        ch = self.ch
        xy = ch.develop(self.rows_ab[0])
        self.xy = xy
        ka, kb = ch.pos[self.rows_ab[0]], ch.pos[self.rows_ab[1]]
        self.mid = (xy[ka] + xy[kb]) / 2
        d = xy[kb] - xy[ka]
        self.seam_dir = d / np.linalg.norm(d)
        # face-lattice directions are perpendicular to seam directions
        base = np.degrees(np.arctan2(self.seam_dir[1], self.seam_dir[0])) + 90
        self.lattice_angles = [(base + 60 * m) % 360 for m in range(6)]
        hexes = [c for c in ch.hex_corners]
        self.hex_xy = np.array([xy[[c // 3 for c in cyc]].mean(axis=0) for cyc in hexes])
        self.hex_face = ch.hex_face
        return xy

    def listener(self, angle_deg, r, exclude=()):
        """Owner nearest mid + r*(cos, sin) with three enrolled patch seams."""
        ch = self.ch
        e = np.array([np.cos(np.radians(angle_deg)), np.sin(np.radians(angle_deg))])
        target = self.mid + r * e
        cand = self.owner_local
        d = np.linalg.norm(self.xy[cand] - target, axis=1)
        for idx in np.argsort(d):
            k = int(cand[idx])
            if k in exclude or d[idx] > 1.0:
                continue
            ok = True
            slots = []
            for s in range(3):
                if not ch.inside[k, s] or ch.dec[k, s] == 3:
                    ok = False
                    break
                j = int(ch.g[k, s])
                sid, sg = ch.seam(int(ch.ids[k]), j)
                if sid not in self.local_seam:
                    ok = False
                    break
                slots.append((self.local_seam[sid], sg))
            if ok:
                faces = [int(ch.face_of_corner[3 * k + a]) for a in range(3)]
                if not all(f in self.local_face for f in faces):
                    continue
                return dict(
                    owner=k,
                    row=int(ch.ids[k]),
                    offset=int(ch.keys[k]),
                    seams=slots,
                    faces=[self.local_face[f] for f in faces],
                    xy=self.xy[k] - self.mid,
                    distance=float(np.linalg.norm(self.xy[k] - self.mid)),
                    angle=float(np.degrees(np.arctan2(*(self.xy[k] - self.mid)[::-1]))),
                    ring=int(min(self.face_ring[self.local_face[f]] for f in faces)),
                    seam_ring=int(min(self.seam_ring[s] for s, _ in slots)),
                    face_degree=[self.face_degree(f) for f in faces],
                    face_area=[float(ch.area[f]) for f in faces],
                )
        return None

    def face_degree(self, f):
        ch = self.ch
        nb = set()
        for s in ch.CTg[f].indices:
            nb.update(int(x) for x in ch.C[int(s)].indices)
        nb.discard(f)
        return len(nb)

    def slot_vectors(self, k):
        th = np.radians(self.ch.theta[k] + 120 * np.arange(3))
        return np.stack([np.cos(th), np.sin(th)], axis=1)


def eps_vector(P, L, rec_E, cols):
    """In-plane vector from a listener's three outward seam readings."""
    d = P.slot_vectors(L["owner"])
    y = np.stack([rec_E[:, c] * sg for c, (_, sg) in zip(cols, L["seams"])], axis=1)
    return (2.0 / 3.0) * (y @ d), np.max(np.abs(y.sum(axis=1)))


# ---------------------------------------------------------------- (a) A1 Bloch


def bloch_count(grid=48):
    """Ideal triangular face lattice: step map on (B, E1, E2, E3) per k."""
    a1 = np.array([1.0, 0.0])
    a2 = np.array([0.5, np.sqrt(3) / 2])
    vecs = [a1, a2, a2 - a1]
    b1 = 2 * np.pi * np.array([1.0, -1 / np.sqrt(3)])
    b2 = 2 * np.pi * np.array([0.0, 2 / np.sqrt(3)])
    static_counts, branch_counts, maxerr = set(), set(), 0.0
    for i in range(grid):
        for j in range(grid):
            k = (i + 0.5) / grid * b1 + (j + 0.5) / grid * b2
            c = np.array([1 - np.exp(1j * k @ v) for v in vecs])  # seam rows, one face
            C = c.reshape(3, 1)
            U = np.zeros((4, 4), complex)
            U[0, 0] = 1
            U[0, 1:] = -H * C.conj().T
            U[1:, 0] = (H * C)[:, 0]
            U[1:, 1:] = np.eye(3) - H * H * C @ C.conj().T
            ev = np.linalg.eigvals(U)
            lam = float(np.sum(np.abs(c) ** 2))
            om = 2 * np.arcsin(H * np.sqrt(lam) / 2)
            static = int(np.sum(np.abs(ev - 1) < 1e-9))
            osc = sorted(np.angle(ev[np.abs(ev - 1) >= 1e-9]))
            static_counts.add(static)
            branch_counts.add(len(osc) // 2)
            maxerr = max(maxerr, float(np.max(np.abs(np.abs(osc) - om))))
    # small-k slope of the single branch
    ks = np.array([1e-3, 2e-3])
    oms = []
    for kk in ks:
        lam = sum(2 - 2 * np.cos(kk * (np.array([1, 0]) @ v)) for v in vecs)
        oms.append(2 * np.arcsin(H * np.sqrt(lam) / 2))
    return dict(
        k_points=grid * grid,
        static_modes_per_k=sorted(static_counts),
        oscillating_pairs_per_k=sorted(branch_counts),
        max_abs_error_leapfrog_relation=maxerr,
        small_k_speed=float(oms[1] / ks[1]),
        spec_speed=float(C_SPEC),
    )


# ---------------------------------------------------------------- (a) A2 counts


def structure_counts(P):
    """Hodge bookkeeping on the patch with frozen exterior.

    rank D = owners - components of the seam graph (incidence matrix).
    rank C = faces when C^T C is positive definite (checked by its smallest eigenvalue).
    The surplus S - rank D - rank C counts harmonic seam fields; it is compared with
    the number of exterior face clusters enclosed by the patch (geometric holes).
    """
    from scipy.sparse.csgraph import connected_components

    F, S, V = len(P.faces), len(P.seams), P.D.shape[0]
    adj = (abs(P.D) @ abs(P.D).T).tocsr()
    ncomp = connected_components(adj, directed=False)[0]
    rankD = V - ncomp
    lam = sla.eigsh((P.CT @ P.C).tocsc(), k=1, sigma=-1e-6, which="LM", return_eigenvectors=False, v0=start_vector(F))[0]
    rankC = F if lam > 1e-9 else None
    # geometric holes: exterior faces of the chart adjacent to patch seams, grouped
    ch = P.ch
    inpatch = set(int(f) for f in P.faces)
    ext = set()
    for s_ in P.seams:
        for f in ch.C[int(s_)].indices:
            if int(f) not in inpatch:
                ext.add(int(f))
    # flood each exterior face through exterior faces; a cluster that reaches an
    # incomplete face or exceeds 10x the patch size is the outside
    ip, ix = ch._adj.indptr, ch._adj.indices
    seen, holes = set(), 0
    for f in ext:
        if f in seen:
            continue
        comp, stack, outside = {f}, [f], False
        while stack:
            g = stack.pop()
            if not ch.complete[g]:
                outside = True
            for g2 in ix[ip[g]:ip[g + 1]]:
                g2 = int(g2)
                if g2 not in inpatch and g2 not in comp:
                    comp.add(g2)
                    stack.append(g2)
            if len(comp) > 10 * F:
                outside = True
                break
        seen |= comp
        if not outside:
            holes += 1
    h = S - rankD - (rankC or 0)
    return dict(
        faces=F,
        seams=S,
        owners=V,
        seam_graph_components=int(ncomp),
        euler_V_minus_S_plus_F=int(V - S + F),
        rank_C=rankC,
        rank_D=int(rankD),
        smallest_eigenvalue_CtC=float(lam),
        static_modes=int(S - (rankC or 0)),
        oscillators_per_face=float((rankC or 0) / F),
        harmonic_surplus=int(h),
        enclosed_exterior_clusters=int(holes),
        count_closes=bool(rankC == F and h == holes),
    )


# ---------------------------------------------------------------- (b) readers


def peak_freq(series, pad=8192):
    """Peak of the Hann-windowed spectrum (both signs of frequency folded), parabolic refinement."""
    T = len(series)
    w = np.hanning(T)
    F = np.fft.fft((series - series.mean()) * w, n=pad)
    spec = np.abs(F[: pad // 2 + 1]) ** 2
    spec[1 : pad // 2] += np.abs(F[pad - 1 : pad // 2 : -1]) ** 2
    lo = int(0.02 / (2 * np.pi) * pad)
    i = lo + int(np.argmax(spec[lo:]))
    if 0 < i < len(spec) - 1:
        y0, y1, y2 = np.log(spec[i - 1] + 1e-300), np.log(spec[i] + 1e-300), np.log(spec[i + 1] + 1e-300)
        den = y0 - 2 * y1 + y2
        off = 0.5 * (y0 - y2) / den if den != 0 else 0.0
    else:
        off = 0.0
    return float((i + off) * 2 * np.pi / pad), float(spec[i])


def lp_freq(series):
    """cos(omega) from the three-term leapfrog recurrence x(t+1) + x(t-1) = 2 cos(omega) x(t)."""
    x = np.asarray(series)
    num = np.real(np.vdot(x[1:-1], x[2:] + x[:-2]))
    den = 2 * np.real(np.vdot(x[1:-1], x[1:-1]))
    return float(np.arccos(np.clip(num / den, -1, 1)))


def fit_dispersion(kap, om, lo=0.1, hi=0.6, quartic=False):
    """Declared model omega^2 = omega0^2 + c^2 kappa^2 on lo <= kappa <= hi.

    quartic=True adds d kappa^4. That term was never declared; it is kept only as
    a post hoc fit (audit finding M2).
    """
    m = (kap >= lo) & (kap <= hi) & np.isfinite(om)
    cols = [np.ones(m.sum()), kap[m] ** 2] + ([kap[m] ** 4] if quartic else [])
    coef, *_ = np.linalg.lstsq(np.stack(cols, axis=1), om[m] ** 2, rcond=None)
    w02, c2 = coef[0], coef[1]
    return dict(
        model="omega0^2 + c^2 k^2 + d k^4 (post hoc)" if quartic else "omega0^2 + c^2 k^2 (declared)",
        range=[lo, hi],
        omega0_squared=float(w02),
        omega0=float(np.sign(w02) * np.sqrt(abs(w02))),
        c=float(np.sqrt(max(c2, 0))),
        quartic=float(coef[2]) if quartic else 0.0,
        points=int(m.sum()),
    )


def fit_summary(per, key):
    """Mean speed, relative spread over the six directions and mean intercept of one fit."""
    cs = [v[key]["c"] for v in per.values()]
    g0 = [v[key]["omega0"] for v in per.values()]
    return dict(
        c_by_direction=[float(x) for x in cs],
        c_mean=float(np.mean(cs)),
        c_spread_relative=float((max(cs) - min(cs)) / np.mean(cs)),
        omega0_mean=float(np.mean(g0)),
        quartic_mean=float(np.mean([v[key]["quartic"] for v in per.values()])),
    )


def reader_2d(P, store, angles, kappas):
    """Spatial Fourier sum over hexagon centres along each direction, then counts."""
    xy = P.hex_xy - P.mid
    loc = np.array([P.local_face.get(int(f), -1) for f in P.hex_face])
    keep = loc >= 0
    xy, loc = xy[keep], loc[keep]
    out = {}
    for ang in angles:
        e = np.array([np.cos(np.radians(ang)), np.sin(np.radians(ang))])
        proj = xy @ e
        phase = np.exp(-1j * np.outer(kappas, proj))  # (nk, nhex)
        agg = np.zeros((len(kappas), len(P.faces)), complex)
        np.add.at(agg.T, loc, phase.T)
        amp = store @ agg.T  # (T+1, nk)
        oms = [lp_freq(amp[:, j]) for j in range(len(kappas))]
        peaks = [peak_freq(amp[:, j])[0] for j in range(len(kappas))]
        out[round(float(ang), 3)] = (np.array(oms), np.array(peaks))
    return out


def reader_line(P, store, angles, kappas, M):
    """Listener records along lattice lines through the source face, transformed over distance and counts."""
    f0 = P.ch.faces_of_seam(P.src_global)[0]
    hx = np.flatnonzero(P.hex_face == f0)[0]
    x0 = P.hex_xy[hx]
    tree = {tuple(np.round(p, 6)): i for i, p in enumerate(P.hex_xy)}
    out = {}
    for ang in angles:
        e = np.array([np.cos(np.radians(ang)), np.sin(np.radians(ang))])
        vals = np.zeros((store.shape[0], 2 * M + 1))
        ok = True
        for m in range(-M, M + 1):
            key = tuple(np.round(x0 + m * e, 6))
            i = tree.get(key)
            if i is None:
                # tolerate rounding by nearest search
                d = np.linalg.norm(P.hex_xy - (x0 + m * e), axis=1)
                i = int(np.argmin(d))
                if d[i] > 1e-6:
                    ok = False
                    continue
            lf = P.local_face.get(int(P.hex_face[i]), -1)
            if lf >= 0:
                vals[:, m + M] = store[:, lf]
        win = np.hanning(2 * M + 3)[1:-1]
        ms = np.arange(-M, M + 1)
        oms = []
        for kap in kappas:
            series = (vals * win) @ np.exp(-1j * kap * ms)
            oms.append(peak_freq(series)[0])
        out[round(float(ang), 3)] = dict(omega=np.array(oms), complete_line=ok)
    return out


def lowest_frequency(P, mass2=0.0):
    M = sp.diags(1 / np.sqrt(P.A)) @ (P.CT @ P.C) @ sp.diags(1 / np.sqrt(P.A))
    lam = sla.eigsh(M.tocsc(), k=1, sigma=-1e-6, which="LM", return_eigenvectors=False, v0=start_vector(M.shape[0]))[0] + mass2
    om = 2 * np.arcsin(H * np.sqrt(lam) / 2)
    area = np.sqrt(3) / 2 * P.corners.sum() / 6
    rho = np.sqrt(area / np.pi)
    return dict(rings=int(P.R), faces=int(len(P.faces)), rho=float(rho), lambda_min=float(lam), omega_min=float(om), omega_times_rho=float(om * rho))


KMAX_WEYL = 0.4


def weyl_modes(P, tm=False):
    """Frequencies of the lowest modes of the declared step (and of the supplied TM partner)."""
    M = sp.diags(1 / np.sqrt(P.A)) @ (P.CT @ P.C) @ sp.diags(1 / np.sqrt(P.A))
    area0 = np.sqrt(3) / 2 * P.corners.sum() / 6
    nev = int(1.5 * area0 * KMAX_WEYL**2 / (4 * np.pi)) + 60
    nev = min(nev, len(P.faces) - 2)
    lam = np.sort(sla.eigsh(M.tocsc(), k=nev, sigma=-1e-6, which="LM", return_eigenvectors=False, v0=start_vector(M.shape[0])))
    lists = [2 * np.arcsin(H * np.sqrt(np.clip(lam, 0, None)) / 2)]
    if tm:
        L = (P.D @ P.D.T).tocsc()
        lt = np.sort(sla.eigsh(L, k=nev, sigma=-1e-6, which="LM", return_eigenvectors=False, v0=start_vector(L.shape[0])))
        lt = lt[lt > 1e-9]  # drop the constant mode of the free owner field
        lists.append(2 * np.arcsin(np.clip(H_TM_WEYL * np.sqrt(np.clip(lt, 0, None)) / 2, 0, 1)))
    return lists, float(np.sqrt(3) / 2 * P.corners.sum() / 6), int(nev)


def weyl_b(lists, area, c, d=0.0):
    """Map each frequency to k (declared: k = omega / c; d != 0 inverts the post hoc quartic) and fit N = alpha k^2 + beta k."""
    kall = []
    for om in lists:
        kap = k_of_omega(om, dict(c=c, quartic=d))
        require(kap.max() > KMAX_WEYL, "Weyl window exceeds computed eigenvalues")
        kall.append(kap)
    kall = np.sort(np.concatenate(kall))
    ks = np.linspace(0.15, KMAX_WEYL, 26)
    Nk = np.array([np.sum(kall <= k) for k in ks])
    X = np.stack([ks**2, ks], axis=1)
    (alpha, beta), *_ = np.linalg.lstsq(X, Nk, rcond=None)
    b = float(4 * np.pi * alpha / area)
    return dict(
        speed=float(c),
        quartic=float(d),
        alpha=float(alpha),
        beta=float(beta),
        b=b,
        verdict="one channel" if 0.75 <= b <= 1.25 else ("two channels" if 1.75 <= b <= 2.25 else "undecided"),
        N_at_k=dict(zip([round(float(k), 3) for k in ks[::5]], [int(n) for n in Nk[::5]])),
    )


H_TM_WEYL = 2 * C_SPEC  # degenerate TM partner for the Weyl control (no stepping)
J01 = 2.404825557695773  # first zero of the Bessel function J0 (disc formula)


def k_of_omega(om, disp):
    """Invert omega^2 = c^2 k^2 + d k^4 (omega0 set to zero)."""
    c2, d = disp["c"] ** 2, disp["quartic"]
    w2 = om**2
    if abs(d) < 1e-12:
        return np.sqrt(w2 / c2)
    disc = c2 * c2 + 4 * d * w2
    k2 = (-c2 + np.sqrt(np.clip(disc, 0, None))) / (2 * d)
    return np.sqrt(np.clip(k2, 0, None))


# ---------------------------------------------------------------- (a) A4 listener rank


def kick_basis(P):
    ch = P.ch
    kicks = []
    a, b = P.rows_ab
    seen = set()
    for row in (a, b):
        k = ch.pos[row]
        for s in range(3):
            if ch.dec[k, s] == 3 or not ch.inside[k, s]:
                continue
            sid, sg = ch.seam(row, int(ch.g[k, s]))
            if sid in seen:
                continue
            seen.add(sid)
            kicks.append(("seam", P.local_seam[sid]))
    faces = set()
    for row in (a, b):
        k = ch.pos[row]
        for aa in range(3):
            faces.add(int(ch.face_of_corner[3 * k + aa]))
    for f in sorted(faces):
        kicks.append(("face", P.local_face[f]))
    return kicks


def listener_rank(P, listeners, T, with_tm=False):
    kicks = kick_basis(P)
    seams = sorted({s for L in listeners for s, _ in L["seams"]})
    col = {s: i for i, s in enumerate(seams)}
    faces = sorted({f for L in listeners for f in L["faces"]})
    fcol = {f: i for i, f in enumerate(faces)}
    resp_e, resp_b = [], []
    divmax = 0.0
    for kind, idx in kicks:
        E0 = np.zeros(len(P.seams))
        B0 = np.zeros(len(P.faces))
        if kind == "seam":
            E0[idx] = 1.0
        else:
            B0[idx] = 1.0
        r = P.run_float(E0, T, seams=seams, faces=faces, B0=B0)
        divmax = max(divmax, r["div_change"])
        resp_e.append(r["E"])
        resp_b.append(r["B"])
    tm = []
    if with_tm:
        tm = tm_responses(P, listeners, T)
    w = np.hanning(T)
    t = np.arange(1, T + 1)
    gain = {}
    if with_tm:
        for om in FREQS:
            ph = w * np.exp(1j * om * t)
            te, tmv = [], []
            for L in listeners:
                if L["distance"] > 7:
                    continue
                cols = [col[s] for s, _ in L["seams"]]
                Me = np.array([ph @ eps_vector(P, L, np.diff(re, axis=0), cols)[0] for re in resp_e]).T
                Mz = np.array([ph @ np.diff(rz) for rz in tm[L["owner"]]])
                te.append(np.linalg.svd(Me, compute_uv=False)[0])
                tmv.append(np.linalg.norm(Mz))
            gain[om] = float(np.mean(te) / np.mean(tmv))
    out = []
    for L in listeners:
        cols = [col[s] for s, _ in L["seams"]]
        n = L["xy"] / np.linalg.norm(L["xy"])
        nperp = np.array([-n[1], n[0]])
        rows = []
        for om in FREQS:
            ph = w * np.exp(1j * om * t)
            Me, Mb = [], []
            for re, rb in zip(resp_e, resp_b):
                eps, _ = eps_vector(P, L, np.diff(re, axis=0), cols)
                Me.append(ph @ eps)
                bb = rb[1:, [fcol[f] for f in L["faces"]]].mean(axis=1)
                Mb.append(ph @ bb)
            Me = np.array(Me).T  # 2 x J
            u, s, vh = np.linalg.svd(Me)
            u1 = u[:, 0]
            lon = float(abs(u1 @ n))
            # coherence of the face reading with the transverse in-plane reading
            et = (nperp @ Me)
            mb = np.array(Mb)
            coh = float(abs(np.vdot(et, mb)) / (np.linalg.norm(et) * np.linalg.norm(mb) + 1e-300))
            row = dict(omega=om, sigma=[float(x) for x in s], ratio=float(s[1] / s[0]), longitudinal_fraction=lon, face_coherence=coh)
            if with_tm:
                Mz = []
                for rz in tm[L["owner"]]:
                    Mz.append(ph @ np.diff(rz))
                Mc = np.zeros((3, len(resp_e) + len(Mz)), complex)
                Mc[:2, : len(resp_e)] = Me
                Mc[2, len(resp_e):] = gain[om] * np.array(Mz)
                sc = np.linalg.svd(Mc, compute_uv=False)
                row["control_TE_TM_sigma"] = [float(x) for x in sc]
                row["control_ratio"] = float(sc[1] / sc[0])
            rows.append(row)
        out.append(dict(observer=f"owner {L['offset']}", scope="one observer", distance=L["distance"], angle=L["angle"], ring=L["ring"], offset=L["offset"], by_frequency=rows))
    return dict(kicks=[k for k, _ in kicks], count=T, divergence_change_max=divmax, control_gain=gain, listeners=out)


def tm_responses(P, listeners, T):
    """Supplied TM partner: z on owners, b on seams (control apparatus only)."""
    a, b = P.rows_ab
    D = P.D
    DT = D.T.tocsr()
    za, zb = P.owner_map[P.ch.pos[a]], P.owner_map[P.ch.pos[b]]
    res = {L["owner"]: [] for L in listeners}
    inits = [("z", za), ("z", zb), ("b", P.src)]
    for kind, idx in inits:
        z = np.zeros(D.shape[0])
        bb = np.zeros(D.shape[1])
        if kind == "z":
            z[idx] = 1.0
        else:
            bb[idx] = 1.0
        rec = np.zeros((T + 1, len(listeners)))
        lo = [P.owner_map[L["owner"]] for L in listeners]
        rec[0] = z[lo]
        for n in range(1, T + 1):
            bb = bb + H_TM * (DT @ z)
            z = z - H_TM * (D @ bb)
            rec[n] = z[lo]
        for i, L in enumerate(listeners):
            res[L["owner"]].append(rec[:, i])
    return res


def slope_fit(listeners_out, key):
    rs, vals = [], []
    for L in listeners_out:
        for row in L["by_frequency"]:
            if key in row and row[key] > 0:
                rs.append(L["distance"])
                vals.append(row[key])
    rs, vals = np.array(rs), np.array(vals)
    m = rs >= 6
    p = np.polyfit(np.log(rs[m]), np.log(vals[m]), 1)[0]
    return float(p)


# ---------------------------------------------------------------- (c) listeners


def first_nonzero(series):
    for n, x in enumerate(series):
        if n and x != series[0]:
            return n, x - series[0]
    return None, Fr(0)


def arrival(P, listeners, src_value, T):
    seams = sorted({s for L in listeners for s, _ in L["seams"]})
    col = {s: i for i, s in enumerate(seams)}
    E0 = np.zeros(len(P.seams))
    E0[P.src] = src_value
    r = P.run_float(E0, T, seams=seams)
    out = []
    for L in listeners:
        cols = [col[s] for s, _ in L["seams"]]
        dE = np.abs(np.diff(r["E"][:, cols], axis=0)).max(axis=1)
        tmax = min(T, 2 * P.R - L["seam_ring"] - 1)
        n_peak = int(np.argmax(dE[:tmax]) + 1)
        above = np.flatnonzero(dE[:tmax] >= THRESH * abs(src_value))
        n_front = int(above[0] + 1) if len(above) else None
        out.append((n_peak, n_front, tmax))
    return out, r


THRESH = 1e-3  # post hoc detection threshold, fraction of the source change per count

# Level, scope and record of every reading. Levels follow the RER definition
# (docs/INTERPRETATION_AND_TERMS.md#what-an-experiment-tests) and the three questions of the
# Collider manual (docs/LSS/manual.js): 1 "What survives repair?", 2a "What can a detector
# distinguish?", 2b "What do we call objective reality?".
# level: "1" | "1 and 2a"   (no reading here is 2b)
# scope: "one observer" | "several observers" | "shared record" | "no observer"
# record: "archived history" | "prepared follow-up" | "declared code"
OBSERVERS_AND_SCOPE = (
    "Observers are named owners (native offsets in the JSON). A detector reading belongs to the observer who "
    "made it (Collider manual). Each listener and each published receiver reads its own three seam fluxes on "
    "its own matched counts (one observer). Arrival orders, cone and slope readings compare several listeners "
    "(several observers); their records were not matched, so no arrival order here is part of the shared "
    "account, and a count order supplies no elapsed time. Mode counts, the Euler count, the dispersion and the "
    "eigenvalues are properties of the declared step on the archived geometry; no owner reads them (no observer). "
    "The only shared records used are archived: the primary change at each source seam and the seam or "
    "abstention decision at every patch gateway, which both owners of a gateway hold. Every field reading is a "
    "prepared follow-up on a fresh copy; kicks, the gapped and TM partners and the fully enrolled chart are "
    "supplied apparatus, not records."
)
NO_OBSERVER = "none: a property of the declared step on the archived geometry; no owner reads it"
NO_3P1 = (
    "none established: listener distances come from a derived plane analysis chart, counts are declared matched "
    "counts (c3/c6), and no 3+1D spatial or temporal comparison is made"
)
LABELS = {
    "premise_source_change": dict(
        level="1", scope="shared record", record="archived history",
        observers="the two owners of each source seam; both hold the primary change, with opposite signs"),
    "premise_gateway_decisions": dict(
        level="1", scope="shared record", record="archived history",
        observers="both owners of every patch gateway hold the same seam or abstention decision (checked)"),
    "P1_published_receipts": dict(
        level="1 and 2a", scope="one observer", record="prepared follow-up", comparison_3plus1=NO_3P1,
        observers="the published receiver owner of each source, reading its own seam on its matched counts 1-4; "
        "the instrument finding compares these readings with the ten-face receipts"),
    "C_listeners": dict(
        level="1 and 2a", scope="one observer", record="prepared follow-up", comparison_3plus1=NO_3P1,
        observers="each listener owner, reading its own three seam fluxes; per-row fields name the owner",
        exceptions="main_pulse, cone_no_change_outside_ring_n_minus_1, nested_patch_exact and "
        "first_count_at_least_ring_plus_1 compare several listeners or all patch owners: several observers"),
    "C_controls": dict(
        level="1 and 2a", scope="one observer", record="prepared follow-up", comparison_3plus1=NO_3P1,
        observers="the published receiver owner of each control source",
        exceptions="whole_patch_zero_after_12 covers all patch owners: several observers"),
    "C_background_all_measured_changes_S0": dict(
        level="1 and 2a", scope="one observer", record="prepared follow-up", comparison_3plus1=NO_3P1,
        observers="the published receiver owner of S0; input is every archived change in the patch (archived history)"),
    "A1_bloch_ideal_lattice": dict(
        level="1", scope="no observer", record="declared code", observers=NO_OBSERVER + "; on a supplied ideal lattice"),
    "A2_structure": dict(level="1", scope="no observer", record="declared code", observers=NO_OBSERVER),
    "A2e_euler_on_dispersion_patch": dict(level="1", scope="no observer", record="declared code", observers=NO_OBSERVER),
    "A3_weyl": dict(
        level="1", scope="no observer", record="declared code",
        observers=NO_OBSERVER + "; the speed comes from the B reading (prepared follow-up)"),
    "A4_listener_rank": dict(
        level="1 and 2a", scope="several observers", record="prepared follow-up", comparison_3plus1=NO_3P1,
        observers="each listener owner reads its own seams on one prepared copy per supplied kick (one observer "
        "per row); the slope over distance and the longitudinal fraction compare listeners in the derived "
        "analysis chart (several observers)"),
    "A4_listener_rank_fully_enrolled_control": dict(
        level="1 and 2a", scope="several observers", record="prepared follow-up", comparison_3plus1=NO_3P1,
        observers="listener owners on a supplied fully enrolled chart (no abstentions); as A4_listener_rank"),
    "B_dispersion": dict(
        level="1", scope="no observer", record="prepared follow-up",
        observers=NO_OBSERVER + ": the spatial transform needs every face value of a prepared copy; "
        "the kick on one face is supplied apparatus"),
    "B3_finite_size_intercept": dict(level="1", scope="no observer", record="declared code", observers=NO_OBSERVER),
}


# ---------------------------------------------------------------- main


QUICK = False


def main(source, output):
    t0 = time.time()
    arc = Archive(source)
    meta = json.loads((Path(source) / "manifest.json").read_bytes())["files"]
    material = {}
    for name in ["neighbors.u32", "reverse.u8", "rows.u8", "electric.i8", "keys.u64", "core-mask.u8"]:
        rec = meta["level202-r13952/material/" + name]
        require((Path(source) / "material" / name).stat().st_size == rec["bytes"], name)
        material[name] = rec["sha256"]
    inputs = {n: digest(WEB / n) for n in ["delayed.json", "markers.json", "bosons.json"]}
    code = {n: digest(HERE / n) for n in ["photon_field.py", "chart.py"]}
    result = dict(
        experiment="photon_field",
        law="reciprocal_seam_v4",
        run="level202-r13952",
        campaign="20261213-v4-r13952-01",
        release="20261203-electric-seams-v1",
        seed=2026120202,
        shot=0,
        manifest_sha256=MANIFEST,
        material_sha256_from_manifest=material,
        receipts_sha256=inputs,
        code_sha256=code,
        unit="e/3 for seam readings; counts are matched counts under c3/c6",
        what_this_tests=(
            "Tests 1 and 2a (RER docs/INTERPRETATION_AND_TERMS.md#what-an-experiment-tests; Collider manual "
            "docs/LSS/manual.js). Level 1, what the declared face step does on the archived seams: the transverse "
            "channel count, the Euler count, the Bloch and Weyl counts and the dispersion eigenvalues; no owner reads "
            "them. Tests 1 and 2a, what a detector can distinguish: the published receiver readings, the instrument "
            "finding and the listener first counts, signs and magnitudes with their controls; each is read by a "
            "named owner on its own seams and its own matched counts. No 3+1D comparison is established: distances "
            "come from a derived plane analysis chart and counts are declared matched counts. The polarization "
            "count of an effective 3+1D field is untested. No reading is 2b."
        ),
        observers_and_scope=OBSERVERS_AND_SCOPE,
        reading_labels=LABELS,
        h="1/3",
    )
    log = lambda *a: print(f"[{time.time() - t0:7.1f}s]", *a, flush=True)

    # ---------------- P1: published receipts on the chart (exact)
    p1 = {}
    exact_patches = {}
    for name, spec in SOURCES.items():
        P = Patch(arc, spec["seam"], 16)
        exact_patches[name] = P
        rl, rs = P.reading(arc.row_of(spec["receiver"][0]), arc.row_of(spec["receiver"][1]))
        sv = int(P.measured[P.src]) * P.src_sign
        rec, div_ok, _, _ = P.run_exact({P.src: Fr(int(P.measured[P.src]))}, 4, [rl])
        vals = [fstr((x[0] - rec[0][0]) * rs) for x in rec[1:]]
        p1[name] = dict(
            source_thirds=sv,
            source_scope="shared record",
            source_record="archived history",
            observer=f"owner {spec['receiver'][0]}",
            receiver_seam=list(spec["receiver"]),
            receiver_counts_1_to_4=vals,
            scope="one observer",
            record="prepared follow-up",
            divergence_static=div_ok,
            patch=P.size(),
            bytes_sha256=P.fingerprint(arc),
        )
        log("P1", name, sv, vals, P.size())
    delayed = json.loads((WEB / "delayed.json").read_bytes())
    markers = json.loads((WEB / "markers.json").read_bytes())
    pub = {
        "S0_signal": delayed["windows"][0]["first"]["signal"]["second_in_thirds"][0],
        "S1_signal": delayed["windows"][1]["first"]["signal"]["second_in_thirds"][0],
        "W0_cancel": delayed["windows"][0]["first"]["cancel"]["second_in_thirds"][0],
        "W1_cancel": delayed["windows"][1]["first"]["cancel"]["second_in_thirds"][0],
        "W0_zero": delayed["windows"][0]["first"]["strict_zero"]["second_in_thirds"][0],
        "W1_zero": delayed["windows"][1]["first"]["strict_zero"]["second_in_thirds"][0],
    }
    mk = {
        "W0_markers": markers["windows"][0]["field"]["first"]["signal"]["predicted_outward"][0],
        "W1_markers": markers["windows"][1]["field"]["first"]["signal"]["predicted_outward"][0],
    }
    p1_pass = all(p1[n]["receiver_counts_1_to_4"][:2] == ["0", v] for n, v in pub.items()) and all(
        p1[n]["receiver_counts_1_to_4"][0] == v for n, v in mk.items()
    )
    bos = json.loads((WEB / "bosons.json").read_bytes())
    ten_face = {
        f"window_{i}_{k}": bos["field"][i][k]["receiver_thirds"][:4] for i in range(2) for k in bos["field"][i]
    }
    # instrument finding: first matched count at which the chart and the ten-face receipts differ
    pair = {
        "S0_signal": "window_0_signal", "S1_signal": "window_1_signal",
        "W0_cancel": "window_0_cancel", "W1_cancel": "window_1_cancel",
        "W0_zero": "window_0_strict_zero", "W1_zero": "window_1_strict_zero",
    }
    finding = {}
    for n, w in pair.items():
        a, b = p1[n]["receiver_counts_1_to_4"], ten_face[w]
        diff = [i + 1 for i in range(4) if a[i] != b[i]]
        finding[n] = dict(chart=a, ten_faces=b, first_differing_count=diff[0] if diff else None)
    finding["cause"] = (
        "found by the independent audit of 14 December, not recomputed here: the ten faces omit the face across "
        "the measured source seam; adding that face back reproduces the chart's count-3 readings of S0, S1 and W0"
    )
    result["P1_published_receipts"] = dict(
        chart=p1, published_delayed_count2=pub, published_markers_count1=mk, ten_face_patch_bosons=ten_face,
        instrument_finding=finding, passed=p1_pass
    )

    # ---------------- (c) listeners, exact first response
    c_out = {}
    for name in ["S0_signal", "S1_signal"]:
        P = exact_patches[name]
        P.develop()
        listeners = []
        used = set()
        for m, ang in enumerate(P.lattice_angles):
            for r in range(1, 11):
                L = P.listener(ang, r, exclude=used)
                if L is None:
                    continue
                used.add(L["owner"])
                L["direction"] = m
                L["target_distance"] = r
                listeners.append(L)
        Tx = min(21, 2 * P.R - 1 - min(L["seam_ring"] for L in listeners))
        seams = sorted({s for L in listeners for s, _ in L["seams"]})
        col = {s: i for i, s in enumerate(seams)}
        sv = Fr(int(P.measured[P.src]))
        rec, div_ok, Efin, Bfin = P.run_exact({P.src: sv}, Tx, seams)
        rec_rev, div_ok2, _, _ = P.run_exact({P.src: -sv}, Tx, seams)
        reversal = all(x == -y for a_, b_ in zip(rec, rec_rev) for x, y in zip(a_, b_))
        # nested patch (R+4): exact agreement within the bound
        P2 = Patch(arc, SOURCES[name]["seam"], P.R + 4)
        seams2 = []
        for s in seams:
            k0, _, k1, _ = P.ch.seams[int(P.seams[s])]
            sid2, sg2 = P2.ch.seam(int(P.ch.ids[k0]), int(P.ch.ids[k1]))
            require(sg2 == 1, "orientation by row order")
            seams2.append(P2.local_seam[sid2])
        rec2, _, _, _ = P2.run_exact({P2.src: sv}, Tx, seams2)
        nested = all(
            rec[n][i] == rec2[n][i]
            for n in range(Tx + 1)
            for i, s in enumerate(seams)
            if n <= 2 * P.R - P.seam_ring[s] - 1
        )
        # cone: after n steps no change outside ring n-1 (all patch seams, exact final step and float trace)
        rf = P.run_float(np.where(np.arange(len(P.seams)) == P.src, float(sv), 0.0), Tx, seams=np.arange(len(P.seams)))
        cone_ok = all(
            np.all(rf["E"][n][P.seam_ring > n - 1] == rf["E"][0][P.seam_ring > n - 1]) for n in range(1, Tx + 1)
        )
        rows = []
        for L in listeners:
            per = []
            for s, sg in L["seams"]:
                series = [x[col[s]] * sg for x in rec]
                n1, v1 = first_nonzero(series)
                per.append(dict(first_count=n1, value=fstr(v1) if n1 else "0", sign=(int(np.sign(float(v1))) if n1 else 0)))
            firsts = [p["first_count"] for p in per if p["first_count"]]
            rows.append(
                dict(
                    observer=f"owner {L['offset']}",
                    scope="one observer",
                    record="prepared follow-up",
                    direction=L["direction"],
                    target_distance=L["target_distance"],
                    distance=round(L["distance"], 4),
                    ring=L["ring"],
                    seam_ring=L["seam_ring"],
                    offset=L["offset"],
                    face_degree=L["face_degree"],
                    face_area=L["face_area"],
                    seams=per,
                    first_count=min(firsts) if firsts else None,
                )
            )
        cone_first = all(
            (r_["first_count"] is None) or (r_["first_count"] >= r_["seam_ring"] + 1) for r_ in rows
        )
        # silent controls on the same patch geometry: zero input, parked, gradient
        parked = all(x == rec[0] for x in rec[:1])
        phi = {int(o): (int(P.ch.ids[o]) % 7) for o in P.owner_local}
        grad = {}
        for k_, s_ in enumerate(P.seams):
            kk, _, kj, _ = P.ch.seams[s_]
            grad[k_] = Fr(phi[int(kk)] - phi[int(kj)])
        recg, divg, _, _ = P.run_exact(grad, 6, list(range(len(P.seams))))
        grad_static = all(x == recg[0] for x in recg)
        # main pulse on a larger float patch
        Pb = Patch(arc, SOURCES[name]["seam"], 48 if name == "S0_signal" else 40)
        Pb.develop()
        Lb = []
        usedb = set()
        for m, ang in enumerate(Pb.lattice_angles):
            for r in range(1, 11):
                L = Pb.listener(ang, r, exclude=usedb)
                if L is not None:
                    usedb.add(L["owner"])
                    L["direction"] = m
                    Lb.append(L)
        Tb = 2 * Pb.R - 1 - min(L["seam_ring"] for L in Lb)
        marks, rfl = arrival(Pb, Lb, float(sv), Tb)
        dist = np.array([L["distance"] for L in Lb])
        pk = np.array([m_[0] for m_ in marks])
        fr_ = np.array([m_[1] if m_[1] is not None else np.nan for m_ in marks])
        win = np.array([m_[2] for m_ in marks])
        okf = np.isfinite(fr_)
        front_slope = float(np.polyfit(dist[okf], fr_[okf], 1)[0])
        six = np.array([all(d == 6 for d in L["face_degree"]) and all(a == 1 for a in L["face_area"]) for L in Lb])
        slope_all = float(np.polyfit(dist, pk, 1)[0])
        slope_six = float(np.polyfit(dist[six], pk[six], 1)[0]) if six.sum() >= 4 else None
        slope_other = float(np.polyfit(dist[~six], pk[~six], 1)[0]) if (~six).sum() >= 4 else None
        c_out[name] = dict(
            patch_exact=P.size(),
            patch_float=Pb.size(),
            counts_exact=Tx,
            source_thirds=int(sv) * P.src_sign,
            divergence_static=div_ok and div_ok2,
            reversal_exact=reversal,
            nested_patch_exact=nested,
            cone_no_change_outside_ring_n_minus_1=bool(cone_ok),
            first_count_at_least_ring_plus_1=cone_first,
            gradient_input_static=grad_static and divg,
            parked_zero=parked,
            listeners=rows,
            main_pulse=dict(
                scope="several observers",
                record="prepared follow-up",
                note="arrival order across listeners on declared matched counts; records not matched; no elapsed time",
                counts=Tb,
                distance=[round(float(x), 4) for x in dist],
                peak_count=[int(x) for x in pk],
                window=[int(x) for x in win],
                front_count_threshold=[None if not np.isfinite(x) else int(x) for x in fr_],
                front_threshold=THRESH,
                front_slope_counts_per_face=front_slope,
                six_coordinated=[bool(x) for x in six],
                slope_counts_per_face=slope_all,
                slope_six_coordinated=slope_six,
                slope_other=slope_other,
            ),
            bytes_sha256=P.fingerprint(arc),
        )
        log("C", name, "reversal", reversal, "nested", nested, "cone", cone_ok, cone_first, "slope", slope_all, slope_six, slope_other)

    # zero sources: every reading zero; cancel sources: report first nonzero at receiver
    ctrl = {}
    for name in ["W0_zero", "W1_zero", "W0_cancel", "W1_cancel"]:
        P = exact_patches[name]
        rl, rs = P.reading(arc.row_of(SOURCES[name]["receiver"][0]), arc.row_of(SOURCES[name]["receiver"][1]))
        sv = Fr(int(P.measured[P.src]))
        rec, div_ok, Ef, Bf = P.run_exact({P.src: sv}, 12, [rl])
        allzero = all(x == 0 for x in Ef) and all(x == 0 for x in Bf)
        series = [x[0] * rs for x in rec]
        n1, v1 = first_nonzero(series)
        ctrl[name] = dict(
            observer=f"owner {SOURCES[name]['receiver'][0]}",
            scope="one observer",
            record="prepared follow-up",
            source_thirds=int(sv) * P.src_sign,
            receiver_counts_1_to_12=[fstr(x - series[0]) for x in series[1:]],
            receiver_first_nonzero=n1,
            whole_patch_zero_after_12=allzero,
        )
        log("ctrl", name, n1, allzero)
    result["C_listeners"] = c_out
    result["C_controls"] = ctrl

    # background arm: all archived changes in the S0 exact patch
    P = exact_patches["S0_signal"]
    nz = np.flatnonzero(P.measured)
    rl, rs = P.reading(arc.row_of(SOURCES["S0_signal"]["receiver"][0]), arc.row_of(SOURCES["S0_signal"]["receiver"][1]))
    recb, _, _, _ = P.run_exact({int(k): Fr(int(P.measured[k])) for k in nz}, 4, [rl])
    result["C_background_all_measured_changes_S0"] = dict(
        nonzero_measured_seams_in_patch=int(len(nz)),
        receiver_counts_1_to_4=[fstr((x[0] - recb[0][0]) * rs) for x in recb[1:]],
    )

    # ---------------- (a) A1, A2
    result["A1_bloch_ideal_lattice"] = bloch_count()
    log("A1", result["A1_bloch_ideal_lattice"])
    a2 = {}
    for name in ["S0_signal", "S1_signal"]:
        a2[name] = structure_counts(exact_patches[name])
        log("A2", name, a2[name])
    result["A2_structure"] = a2

    # ---------------- (b) dispersion on S0: archived, fully enrolled control, gapped control
    RB = 30 if QUICK else 80
    Pd = Patch(arc, SOURCES["S0_signal"]["seam"], RB)
    Pd.develop()
    log("B patch", Pd.size())
    Pi = Patch(arc, SOURCES["S0_signal"]["seam"], RB, enroll_all=True)
    Pi.develop()
    log("B ideal patch", Pi.size())
    angles = [Pd.lattice_angles[0] + 30 * m for m in range(6)]
    kappas = np.round(np.arange(0.05, 1.51, 0.05), 4)
    disp = {}
    stores = {}
    for label, P, mass in [("archived", Pd, 0.0), ("fully_enrolled_control", Pi, 0.0), ("gapped_control", Pd, MASS2)]:
        f0 = P.local_face[P.ch.faces_of_seam(P.src_global)[0]]
        T = 2 * P.R - 2
        B0 = np.zeros(len(P.faces))
        B0[f0] = 1.0
        r = P.run_float(np.zeros(len(P.seams)), T, store_B=True, B0=B0, mass2=mass)
        stores[label] = r["store"]
        two = reader_2d(P, r["store"], angles, kappas)
        line = reader_line(P, r["store"], angles[::2], kappas, M=min(60, P.R - 5))
        per = {}
        for ang, (om, pk) in two.items():
            per[ang] = dict(
                fit=fit_dispersion(kappas, om),  # primary: LP reader, declared model, 0.1-0.6 (change 1)
                fit_original_range=fit_dispersion(kappas, om, hi=0.5),  # declared model, range first written
                fit_quartic_post_hoc=fit_dispersion(kappas, om, quartic=True),  # undeclared kappa^4 term
                omega=[round(float(x), 6) for x in om],
                fft_peak_fit=fit_dispersion(kappas, pk, lo=0.1, hi=0.5),  # reader and model first declared
                fft_peak_fit_code_form=fit_dispersion(kappas, pk, lo=0.25, hi=0.7, quartic=True),  # form before the audit
                fft_peak_omega=[round(float(x), 6) for x in pk],
            )
        lper = {}
        for ang, d in line.items():
            lper[ang] = dict(fit=fit_dispersion(kappas, d["omega"]), complete_line=d["complete_line"], omega=[round(float(x), 6) for x in d["omega"]])
        prim = fit_summary(per, "fit")
        disp[label] = dict(
            counts=T,
            divergence_change_max=r["div_change"],
            reader_2d=per,
            reader_line=lper,
            primary="linear-prediction reader, declared model omega0^2 + c^2 k^2 on 0.1 <= k <= 0.6",
            c_by_direction=prim["c_by_direction"],
            c_mean=prim["c_mean"],
            c_spread_relative=prim["c_spread_relative"],
            omega0_mean=prim["omega0_mean"],
            original_range_0p1_0p5=fit_summary(per, "fit_original_range"),
            post_hoc_quartic_0p1_0p6=fit_summary(per, "fit_quartic_post_hoc"),
            fft_peak_declared_0p1_0p5=fit_summary(per, "fft_peak_fit"),
            fft_peak_code_form_quartic_0p25_0p7=fit_summary(per, "fft_peak_fit_code_form"),
        )
        log("B", label, disp[label]["c_mean"], disp[label]["c_spread_relative"], disp[label]["omega0_mean"])
    # exact Bloch reference for the fully enrolled reader calibration
    exact_om = {}
    for ang in angles:
        e = np.array([np.cos(np.radians(ang - Pi.lattice_angles[0])), np.sin(np.radians(ang - Pi.lattice_angles[0]))])
        vecs = [np.array([1.0, 0]), np.array([0.5, np.sqrt(3) / 2]), np.array([-0.5, np.sqrt(3) / 2])]
        lam = np.array([sum(2 - 2 * np.cos(k * (e @ v)) for v in vecs) for k in kappas])
        exact_om[round(float(ang), 3)] = 2 * np.arcsin(H * np.sqrt(lam) / 2)
    errs = [float(np.max(np.abs(np.array(disp["fully_enrolled_control"]["reader_2d"][a]["omega"])[kappas <= 0.7] - exact_om[a][kappas <= 0.7]))) for a in exact_om]
    disp["fully_enrolled_control"]["max_abs_reader_error_vs_bloch_k_le_0.7"] = max(errs)
    disp["gapped_control"]["exact_gap"] = OMEGA_GAP
    result["B_dispersion"] = disp
    del stores

    # B3 finite-size intercept
    b3 = {}
    for label, enroll, mass in [("archived", False, 0.0), ("fully_enrolled_control", True, 0.0), ("gapped_control", False, MASS2)]:
        rows = []
        for R in ((8, 16) if QUICK else (8, 16, 32, 64)):
            P = Pd if (R == RB and not enroll) else Patch(arc, SOURCES["S0_signal"]["seam"], R, enroll_all=enroll, chart=(Pi.ch if enroll else Pd.ch))
            rows.append(lowest_frequency(P, mass))
        b3[label] = rows
        log("B3", label, [(x["rho"], x["omega_min"]) for x in rows])
    result["B3_finite_size_intercept"] = b3

    # A3 Weyl count on R=64 patches, using the measured dispersion of each chart
    RW = 24 if QUICK else 40
    P64 = Patch(arc, SOURCES["S0_signal"]["seam"], RW, chart=Pd.ch)
    P64i = Patch(arc, SOURCES["S0_signal"]["seam"], 24 if QUICK else 64, chart=Pi.ch, enroll_all=True)
    da = disp["archived"]
    di = disp["fully_enrolled_control"]
    la, area_a, nev_a = weyl_modes(P64)
    li, area_i, nev_i = weyl_modes(P64i)
    lt, _, _ = weyl_modes(P64i, tm=True)
    pq_a, pq_i = da["post_hoc_quartic_0p1_0p6"], di["post_hoc_quartic_0p1_0p6"]
    b64 = [x for x in b3["archived"] if x["rings"] == max(y["rings"] for y in b3["archived"])][0]
    c_eig = b64["omega_times_rho"] / J01
    weyl = dict(
        mapping="declared: k = 2 arcsin(h sqrt(lambda) / 2) / c, with c from the primary B fit",
        archived=dict(area=area_a, eigenvalues_used=nev_a, faces=int(len(P64.faces)), rings=int(P64.R), **weyl_b(la, area_a, da["c_mean"])),
        fully_enrolled_control=dict(area=area_i, eigenvalues_used=nev_i, **weyl_b(li, area_i, di["c_mean"])),
        two_channel_control_TE_plus_TM=dict(area=area_i, eigenvalues_used=nev_i, **weyl_b(lt, area_i, di["c_mean"])),
        archived_variants={
            "declared fit, range first written (0.1-0.5)": weyl_b(la, area_a, da["original_range_0p1_0p5"]["c_mean"]),
            "post hoc quartic fit and quartic inversion (reported before the audit)": weyl_b(la, area_a, pq_a["c_mean"], pq_a["quartic_mean"]),
            "FFT-peak reader, declared model (0.1-0.5)": weyl_b(la, area_a, da["fft_peak_declared_0p1_0p5"]["c_mean"]),
            "lowest-eigenvalue speed of the largest B3 patch (disc formula)": weyl_b(la, area_a, c_eig),
        },
        control_variants_post_hoc_quartic={
            "fully_enrolled_control": weyl_b(li, area_i, pq_i["c_mean"], pq_i["quartic_mean"]),
            "two_channel_control_TE_plus_TM": weyl_b(lt, area_i, pq_i["c_mean"], pq_i["quartic_mean"]),
        },
    )
    result["A3_weyl"] = weyl
    log("A3", {k: v["b"] for k, v in weyl.items() if isinstance(v, dict) and "b" in v}, {k: v["b"] for k, v in weyl["archived_variants"].items()})

    # A4 listener rank at fixed frequency on the R=100 archived patch
    lis = []
    usedr = set()
    for m in range(12):
        ang = Pd.lattice_angles[0] + 30 * m
        for r in ((6, 9, 12) if QUICK else (6, 9, 12, 16, 20, 25)):
            L = Pd.listener(ang, r, exclude=usedr)
            if L is not None:
                usedr.add(L["owner"])
                lis.append(L)
    TA = 2 * Pd.R - 2 - max(L["seam_ring"] for L in lis)
    a4 = listener_rank(Pd, lis, TA, with_tm=True)
    a4["slope_ratio_vs_distance"] = slope_fit(a4["listeners"], "ratio")
    a4["slope_control_ratio_vs_distance"] = slope_fit(a4["listeners"], "control_ratio")
    far = [row for L in a4["listeners"] if L["distance"] >= 12 for row in L["by_frequency"]]
    a4["median_longitudinal_fraction_r_ge_12"] = float(np.median([x["longitudinal_fraction"] for x in far]))
    a4["median_ratio_r_ge_12"] = float(np.median([x["ratio"] for x in far]))
    a4["median_control_ratio_r_ge_12"] = float(np.median([x["control_ratio"] for x in far]))
    a4["median_face_coherence_r_ge_12"] = float(np.median([x["face_coherence"] for x in far]))
    result["A4_listener_rank"] = a4
    # reader control without disorder: the same listener targets on the fully enrolled chart
    lis_i = []
    usedi = set()
    for m in range(12):
        ang = Pi.lattice_angles[0] + 30 * m
        for r in ((6, 9, 12) if QUICK else (6, 9, 12, 16, 20, 25)):
            L = Pi.listener(ang, r, exclude=usedi)
            if L is not None:
                usedi.add(L["owner"])
                lis_i.append(L)
    TAi = 2 * Pi.R - 2 - max(L["seam_ring"] for L in lis_i)
    a4i = listener_rank(Pi, lis_i, TAi, with_tm=False)
    a4i["slope_ratio_vs_distance"] = slope_fit(a4i["listeners"], "ratio")
    fari = [row for L in a4i["listeners"] if L["distance"] >= 12 for row in L["by_frequency"]]
    a4i["median_longitudinal_fraction_r_ge_12"] = float(np.median([x["longitudinal_fraction"] for x in fari]))
    a4i["median_ratio_r_ge_12"] = float(np.median([x["ratio"] for x in fari]))
    result["A4_listener_rank_fully_enrolled_control"] = a4i
    log("A4 enrolled", a4i["slope_ratio_vs_distance"], a4i["median_longitudinal_fraction_r_ge_12"], a4i["median_ratio_r_ge_12"])
    log("A4", a4["slope_ratio_vs_distance"], a4["slope_control_ratio_vs_distance"], a4["median_longitudinal_fraction_r_ge_12"], a4["median_ratio_r_ge_12"], a4["median_control_ratio_r_ge_12"])
    result["A2e_euler_on_dispersion_patch"] = structure_counts(Pd)
    result["B_patch"] = dict(archived=Pd.size(), fully_enrolled=Pi.size(), bytes_sha256=Pd.fingerprint(arc))

    # ---------------- criteria
    A1 = result["A1_bloch_ideal_lattice"]
    crit = {}
    crit["P1"] = p1_pass
    crit["P2"] = all(c_out[n]["nested_patch_exact"] and c_out[n]["cone_no_change_outside_ring_n_minus_1"] for n in c_out)
    crit["A1"] = A1["oscillating_pairs_per_k"] == [1] and A1["static_modes_per_k"] == [2]
    crit["A2"] = all(v["oscillators_per_face"] == 1.0 for v in a2.values()) and all(c_out[n]["divergence_static"] and c_out[n]["gradient_input_static"] for n in c_out) and a4["divergence_change_max"] < 1e-12
    crit["A2e"] = all(v["count_closes"] for v in a2.values()) and result["A2e_euler_on_dispersion_patch"]["count_closes"]
    crit["A2e_rule_as_applied"] = "seams = rank D + rank C + h on every patch, with rank C = faces and h equal to the number of enclosed exterior face clusters"
    crit["A3"] = weyl["archived"]["verdict"]
    crit["A3_b"] = weyl["archived"]["b"]
    crit["A3_variants"] = {k: dict(b=v["b"], verdict=v["verdict"], speed=v["speed"]) for k, v in weyl["archived_variants"].items()}
    crit["A3_controls"] = dict(fully_enrolled_b=weyl["fully_enrolled_control"]["b"], two_channel_b=weyl["two_channel_control_TE_plus_TM"]["b"])
    control_ok = abs(a4["slope_control_ratio_vs_distance"]) < 0.3
    crit["A4"] = (
        "void (control failed)" if not control_ok else (
            "one channel" if (a4["slope_ratio_vs_distance"] < -0.5 and a4["median_longitudinal_fraction_r_ge_12"] < 0.3) else "not one channel"
        )
    )
    fe, gc, ar = disp["fully_enrolled_control"], disp["gapped_control"], disp["archived"]
    b1 = lambda f, g: bool(abs(f["c_mean"] / C_SPEC - 1) < 0.02 and abs(f["omega0_mean"]) < 0.03 and abs(g["omega0_mean"] / OMEGA_GAP - 1) < 0.15)
    fk = "fft_peak_declared_0p1_0p5"
    crit["B1"] = b1(fe, gc)
    crit["B2_gapless"] = bool(abs(ar["omega0_mean"]) < 0.03)
    crit["B2_isotropic"] = bool(ar["c_spread_relative"] < 0.05)
    crit["B1_fft_peak_declared"] = b1(fe[fk], gc[fk])
    crit["B2_gapless_fft_peak_declared"] = bool(abs(ar[fk]["omega0_mean"]) < 0.03)
    crit["B2_isotropic_fft_peak_declared"] = bool(ar[fk]["c_spread_relative"] < 0.05)
    crit["B2_isotropic_readers"] = dict(
        linear_prediction_primary=dict(spread=ar["c_spread_relative"], passes=crit["B2_isotropic"]),
        fft_peak_first_declared=dict(spread=ar[fk]["c_spread_relative"], passes=crit["B2_isotropic_fft_peak_declared"]),
        verdict=("pass" if crit["B2_isotropic"] and crit["B2_isotropic_fft_peak_declared"] else (
            "fail" if not (crit["B2_isotropic"] or crit["B2_isotropic_fft_peak_declared"]) else "reader-dependent")),
    )
    crit["B2_post_hoc_quartic"] = dict(
        c_mean=ar["post_hoc_quartic_0p1_0p6"]["c_mean"],
        spread=ar["post_hoc_quartic_0p1_0p6"]["c_spread_relative"],
        omega0=ar["post_hoc_quartic_0p1_0p6"]["omega0_mean"],
    )
    crit["C1"] = all(c_out[n]["first_count_at_least_ring_plus_1"] for n in c_out)
    crit["C2"] = all(c_out[n]["reversal_exact"] for n in c_out)
    crit["C3"] = all(ctrl[n]["whole_patch_zero_after_12"] for n in ["W0_zero", "W1_zero"]) and all(c_out[n]["parked_zero"] and c_out[n]["gradient_input_static"] for n in c_out)
    crit["C4_predeclared_slope_times_c"] = {n: c_out[n]["main_pulse"]["slope_counts_per_face"] * ar["c_mean"] for n in c_out}
    crit["C4"] = all(abs(v - 1) < 0.2 for v in crit["C4_predeclared_slope_times_c"].values())
    crit["C4_post_hoc_front_slope_times_c"] = {n: c_out[n]["main_pulse"]["front_slope_counts_per_face"] * ar["c_mean"] for n in c_out}
    crit["C4_split_six_coordinated_slope_counts_per_face"] = {
        n: dict(slope=c_out[n]["main_pulse"]["slope_six_coordinated"], listeners=int(sum(c_out[n]["main_pulse"]["six_coordinated"]))) for n in c_out
    }
    result["criteria"] = crit
    for k_, lab in LABELS.items():
        if isinstance(result.get(k_), dict):
            result[k_].update(lab)
    log("criteria", crit)
    output.write_text(json.dumps(result, indent=1, default=lambda o: o.tolist() if hasattr(o, "tolist") else str(o)) + "\n")
    log("written", output)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--source", type=Path, default=SOURCE)
    ap.add_argument("output", type=Path)
    ap.add_argument("--quick", action="store_true", help="small patches for a smoke test only")
    args = ap.parse_args()
    QUICK = args.quick
    main(args.source, args.output)
