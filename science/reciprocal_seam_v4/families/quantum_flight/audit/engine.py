"""Independent audit engine for the one-quantum flight study.

Route: exact modes of a disc of faces (dense eigh, Dirichlet outside the disc), interaction picture with
time-dependent coupling vectors, pattern basis = SVD of all coupling vectors met in T counts, at most two quanta,
exact projected matrix elements of every contact operator computed in a large single-mode Fock basis.

usage: engine.py REGION.npz EVAL.json OUT.json --receiver R --T 200 --radius 55 [--alone] [--hold H]
"""
import argparse, json, math, sys
import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as spl
from scipy.linalg import expm

H, KAPPA, G, DEN = 1 / 3, 18.0, math.pi / 4, 108.0
Q_LOWER = -3


def amps(d):
    d = np.asarray(d, dtype=complex)
    r = np.sqrt(G * G + d * d)
    a = np.exp(-1j * d) * (np.cos(r) + 1j * d * np.sin(r) / r)
    b = np.exp(1j * d) * 1j * G * np.sin(r) / r
    return a, b


MB = 70
_bb = np.diag(np.sqrt(np.arange(1, MB)), 1)            # lowering
_x, _V = np.linalg.eigh((_bb + _bb.T) / np.sqrt(2))


def op_F(fun, cnorm, E0, delta):
    """matrix of fun(d(E0 + Q)) with Q = cnorm*(b+b^dag), big basis"""
    q = E0 + cnorm * np.sqrt(2) * _x
    vals = fun(delta * (2 * q + delta) / 216.0)
    return (_V * vals[None, :]) @ _V.T


def op_D(alpha):
    return expm(alpha * _bb.T - np.conj(alpha) * _bb)


STATES = [(0, 0), (1, 0), (0, 1), (2, 0), (1, 1), (0, 2)]


def apply2(E, O1, O2, psi0, psi1, phi):
    """P (O1 x O2) P on <=2 quanta; E = K x 2 orthonormal modes; O1, O2 3x3 low blocks."""
    O6 = np.array([[O1[m1, n1] * O2[m2, n2] for (n1, n2) in STATES] for (m1, m2) in STATES])
    Ec = E.conj()
    c = E.conj().T @ psi1
    r1 = psi1 - E @ c
    phiEc = phi @ Ec
    X = E.conj().T @ phiEc
    Y = phiEc - E @ X
    Z = phi - E @ X @ E.T - Y @ E.T - E @ Y.T
    s2 = math.sqrt(2)
    v0 = np.array([psi0, c[0], c[1], X[0, 0], s2 * X[0, 1], X[1, 1]])
    v0 = O6 @ v0
    W = np.stack([r1, s2 * Y[:, 0], s2 * Y[:, 1]], axis=1) @ O6[:3, :3].T
    Z = O6[0, 0] * Z
    p0 = v0[0]
    p1 = E @ v0[1:3] + W[:, 0]
    X2 = np.array([[v0[3], v0[4] / s2], [v0[4] / s2, v0[5]]])
    Y2 = W[:, 1:3] / s2
    ph = E @ X2 @ E.T + Y2 @ E.T + E @ Y2.T + Z
    return p0, p1, ph


def basis2(c, beta):
    e1 = c / np.linalg.norm(c)
    if beta is None:
        r = np.random.default_rng(0).normal(size=len(c)) + 0j
    else:
        r = beta.copy()
    r = r - e1 * (e1.conj() @ r)
    if np.linalg.norm(r) < 1e-14:
        r = np.random.default_rng(1).normal(size=len(c)) + 0j
        r = r - e1 * (e1.conj() @ r)
    e2 = r / np.linalg.norm(r)
    return np.stack([e1, e2], axis=1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("region"); ap.add_argument("evaljson"); ap.add_argument("out")
    ap.add_argument("--receiver", type=int, default=0)
    ap.add_argument("--T", type=int, default=200)
    ap.add_argument("--radius", type=float, default=55.0)
    ap.add_argument("--alone", action="store_true")
    ap.add_argument("--prep", default="u")
    ap.add_argument("--hold", type=int, default=-1)
    ap.add_argument("--tol", type=float, default=1e-4)
    ap.add_argument("--cache", default=None, help="npz cache of the disc modes")
    ap.add_argument("--groups", default=None, help="json with source/receivers when no eval file")
    args = ap.parse_args()
    z = np.load(args.region, allow_pickle=False)
    ev = json.load(open(args.evaljson))
    keys = z["keys"]; idx = {int(k): i for i, k in enumerate(keys)}
    a, b = z["a"], z["b"]; S = len(a); V = len(keys)
    src = ev["source"]
    groups = [dict(homes=src["homes"], lower_at=src["lower_at"])]
    if not args.alone:
        rc = ev["receivers"][args.receiver]
        groups.append(dict(homes=rc["homes"], lower_at=rc["lower_at"]))
    # seams of the region
    seam = {}
    for s in range(S):
        seam[(int(a[s]), int(b[s]))] = s
    prio = z["priority"]
    Gm = sp.csr_matrix((np.r_[np.ones(S), -np.ones(S)], (np.r_[np.arange(S), np.arange(S)], np.r_[a, b])), shape=(S, V))
    C = sp.csr_matrix((z["Cv"], (z["Cr"], z["Cc"])), shape=(S, len(z["corners"])))
    ctg = abs(C.T @ Gm).max()
    # Coulomb: L phi = rho - mean, grounded at node 0
    L = (Gm.T @ Gm).tocsc()
    from scipy.sparse import csgraph
    ncomp, comp = csgraph.connected_components(L, directed=False)
    first = np.array([np.flatnonzero(comp == c)[0] for c in range(ncomp)])
    keep = np.setdiff1d(np.arange(V), first)          # ground one home in every component
    lu = spl.splu(L[keep][:, keep].tocsc())
    csize = np.bincount(comp)

    def pot(rho):
        r = rho - (np.bincount(comp, rho) / csize)[comp]   # neutralise every component
        out = np.zeros(V); out[keep] = lu.solve(r[keep]); return out

    rho_bg = z["charge"].astype(float)
    phi_bg = pot(rho_bg)
    # group geometry
    G_info = []
    for g in groups:
        hs = [idx[h] for h in g["homes"]]
        ref = hs.index(idx[g["lower_at"]])
        cons = []
        for i in range(2):
            u, v = hs[i], hs[i + 1]
            if (u, v) in seam: s = seam[(u, v)]
            else: s = seam[(v, u)]
            cons.append((int(prio[s]), i, i + 1, s))
        cons.sort()
        # dipole potentials: lower moved from ref to p
        dip = []
        for p in range(3):
            if p == ref: dip.append(np.zeros(V)); continue
            r = np.zeros(V); r[hs[ref]] += 3.0; r[hs[p]] -= 3.0
            dip.append(pot(r))
        G_info.append(dict(hs=hs, ref=ref, cons=cons, dip=dip))
    ng = len(G_info)
    words = [w for w in np.ndindex(*([3] * ng))]
    widx = {w: i for i, w in enumerate(words)}

    def drho(gi, p):
        r = np.zeros(V)
        g = G_info[gi]
        if p != g["ref"]:
            r[g["hs"][g["ref"]]] += 3.0; r[g["hs"][p]] -= 3.0
        return r

    def EL_seam(word, s, cross=True):
        ph = phi_bg.copy()
        for gi, p in enumerate(word):
            ph = ph + G_info[gi]["dip"][p]
        return ph[a[s]] - ph[b[s]]

    def energy(word):
        # |E_L|^2 up to a constant: 2 phi_bg.drho + drho^T L^+ drho
        tot = 0.0
        ph = sum(G_info[gi]["dip"][p] for gi, p in enumerate(word))
        dr = sum(drho(gi, p) for gi, p in enumerate(word))
        if np.isscalar(ph): return 0.0
        return 2 * phi_bg @ dr + ph @ dr

    # field on the disc
    hs0 = G_info[0]["hs"]
    centre = z["xy"][hs0[1]]
    fxy = z["face_xy"]
    disc = np.flatnonzero(np.hypot(*(fxy - centre).T) <= args.radius)
    Cd = C[:, disc].tocsr()
    rows = np.flatnonzero(np.asarray(abs(Cd).sum(axis=1)).ravel() > 0)
    Cd = Cd[rows]
    rowpos = -np.ones(S, dtype=int); rowpos[rows] = np.arange(len(rows))
    A = z["corners"][disc] / 6.0
    Ah = 1 / np.sqrt(A)
    import os
    if args.cache and os.path.exists(args.cache):
        cz = np.load(args.cache); w, U = cz["w"], cz["U"]
        assert len(w) == len(disc)
    else:
        M = (Cd.T @ Cd).toarray()
        M = Ah[:, None] * M * Ah[None, :]
        w, U = np.linalg.eigh(M)
        del M
        if args.cache: np.savez(args.cache, w=w, U=U)
    Om = np.sqrt(w * (1 - H * H * w / 4))
    phi = 2 * np.arcsin(H * np.sqrt(w) / 2)
    band = (phi.min(), phi.max())
    used = sorted({c[3] for g in G_info for c in g["cons"]})
    f = {s: (Cd[rowpos[s]].toarray().ravel() * Ah) @ U for s in used}
    del U
    cvec = {s: f[s] * np.sqrt(KAPPA / (2 * Om)) for s in used}
    bvec = {s: f[s] / w * (Om - 1j * H * w / 2) / np.sqrt(2 * KAPPA * Om) for s in used}  # per unit write
    # pattern basis from every vector met
    T = args.T
    cols = []
    for n in range(0, T + 1):
        ph_n = np.exp(1j * phi * n)
        for s in used:
            cols.append(cvec[s] * ph_n); cols.append(bvec[s] * ph_n)
    Mv = np.stack(cols, axis=1)
    Uu, sv, _ = np.linalg.svd(Mv, full_matrices=False)
    k = int((sv > args.tol * sv[0]).sum())
    P = Uu[:, :k]
    del Mv, Uu
    cP = {s: [P.conj().T @ (cvec[s] * np.exp(1j * phi * n)) for n in range(T + 1)] for s in used}
    bP = {s: [P.conj().T @ (bvec[s] * np.exp(1j * phi * n)) for n in range(T + 1)] for s in used}
    resid = max(np.linalg.norm(P @ cP[s][T] - cvec[s] * np.exp(1j * phi * T)) / np.linalg.norm(cvec[s]) for s in used)

    # frozen-field levels per group (other groups at reference)
    def onecount(gi, layer, word_other):
        g = G_info[gi]; _, i, j, s = g["cons"][layer]
        Um = np.zeros((3, 3), complex)
        for p in range(3):
            col = {p: 1.0 + 0j}
            if p in (i, j):
                q = j if p == i else i
                wd = list(word_other); wd[gi] = p
                dl = 3.0 if g["hs"][p] == a[s] else -3.0
                aa, bb = amps(dl * (2 * EL_seam(tuple(wd), s) + dl) / 216.0)
                col = {p: np.exp(-1j * G) * aa, q: np.exp(-1j * G) * bb}
            for pp, amp in col.items():
                wd = list(word_other); wd[gi] = pp
                Um[pp, p] += amp * np.exp(-1j * energy(tuple(wd)) / DEN)
        return Um

    levels = []
    for gi, g in enumerate(G_info):
        wo = [G_info[o]["ref"] for o in range(ng)]
        U1, U2 = onecount(gi, 0, wo), onecount(gi, 1, wo)
        Tp = U2 @ U1
        lam, Vv = np.linalg.eig(Tp)
        th = -np.angle(lam)
        best = None
        import itertools
        for perm in itertools.permutations(range(3)):
            t, u, l = perm
            om_tu = np.mod(th[t] - th[u], 2 * np.pi) / 2
            om_ul = np.mod(th[u] - th[l], 2 * np.pi) / 2
            if band[0] < om_tu <= band[1] and band[0] < om_ul <= band[1]:
                best = (perm, om_tu, om_ul)
        if best is None:
            raise SystemExit("no cascade")
        (t, u, l), om_tu, om_ul = best
        Vv = Vv / np.linalg.norm(Vv, axis=0)
        levels.append(dict(V=Vv[:, [t, u, l]], U1=U1, line=om_ul, line_top=om_tu))

    # dressing vectors gamma_p (write from ref to p) in full mode coords
    def gamma(gi, p):
        g = G_info[gi]; ref = g["ref"]
        out = np.zeros(len(w), complex)
        path = range(ref, p, 1 if p > ref else -1)
        for x in path:
            y = x + (1 if p > ref else -1)
            s = [c[3] for c in g["cons"] if {c[1], c[2]} == {x, y}][0]
            dl = 3.0 if g["hs"][x] == a[s] else -3.0
            out += dl * bvec[s]
        return out

    gam = [[gamma(gi, p) for p in range(3)] for gi in range(ng)]
    gamP = [[[P.conj().T @ (gam[gi][p] * np.exp(1j * phi * n)) for n in range(T + 1)] for p in range(3)] for gi in range(ng)]

    def displace(alphaP, psi0, psi1, ph):
        nrm = np.linalg.norm(alphaP)
        if nrm < 1e-15: return psi0, psi1, ph
        E = basis2(alphaP, None)
        O1 = op_D(nrm)[:3, :3]
        return apply2(E, O1, np.eye(3), psi0, psi1, ph)

    K = P.shape[1]
    nw = len(words)
    st0 = np.zeros(nw, complex); st1 = np.zeros((nw, K), complex); st2 = np.zeros((nw, K, K), complex)
    # preparation: source (group 0) in u or l, receiver in l; product of level amplitudes, dressed
    prep_lv = {0: 1 if args.prep == "u" else 2}
    for gi in range(1, ng): prep_lv[gi] = 2
    for wi, wd in enumerate(words):
        amp = 1.0 + 0j
        for gi, p in enumerate(wd):
            amp *= levels[gi]["V"][p, prep_lv[gi]]
        p0, p1, p2 = amp, np.zeros(K, complex), np.zeros((K, K), complex)
        for gi, p in enumerate(wd):
            p0, p1, p2 = displace(gamP[gi][p][0], p0, p1, p2)
        st0[wi], st1[wi], st2[wi] = p0, p1, p2
    if args.hold >= 0:
        raise SystemExit("hold not implemented in this route")

    def read(n):
        tot = (np.abs(st0) ** 2).sum() + (np.abs(st1) ** 2).sum() + (np.abs(st2) ** 2).sum()
        out = dict(n=n, kept=float(tot),
                   quanta=[float((np.abs(st0) ** 2).sum()), float((np.abs(st1) ** 2).sum()), float((np.abs(st2) ** 2).sum())])
        lv = []
        for gi in range(ng):
            Vv = levels[gi]["V"] if n % 2 == 0 else levels[gi]["U1"] @ levels[gi]["V"]
            Gram = np.zeros((3, 3), complex)
            # undressed components chi_{p, rest}
            chi = {}
            for wi, wd in enumerate(words):
                p = wd[gi]
                q0, q1, q2 = displace(-gamP[gi][p][n], st0[wi], st1[wi], st2[wi])
                rest = tuple(x for j, x in enumerate(wd) if j != gi)
                chi[(p, rest)] = (q0, q1, q2)
            rests = sorted({r for (_, r) in chi})
            for r in rests:
                for p in range(3):
                    for pp in range(3):
                        A0, A1, A2 = chi[(p, r)]; B0, B1, B2 = chi[(pp, r)]
                        Gram[p, pp] += np.conj(A0) * B0 + np.vdot(A1, B1) + np.vdot(A2, B2)
            # direct form
            pops = []
            for kk in range(3):
                v = Vv[:, kk]
                val = 0.0
                for r in rests:
                    x0 = sum(np.conj(v[p]) * chi[(p, r)][0] for p in range(3))
                    x1 = sum(np.conj(v[p]) * chi[(p, r)][1] for p in range(3))
                    x2 = sum(np.conj(v[p]) * chi[(p, r)][2] for p in range(3))
                    val += abs(x0) ** 2 + np.vdot(x1, x1).real + np.vdot(x2, x2).real
                pops.append(float(val / tot))
            lv.append(dict(t=pops[0], u=pops[1], l=pops[2]))
        out["levels"] = lv
        return out

    recs = [read(0)]
    for n in range(T):
        for gi in range(ng):
            g = G_info[gi]; _, i, j, s = g["cons"][n % 2]
            new0, new1, new2 = st0.copy(), st1.copy(), st2.copy()
            for wi, wd in enumerate(words):
                p = wd[gi]
                if p not in (i, j): continue
                new0[wi] = 0; new1[wi] = 0; new2[wi] = 0
            for wi, wd in enumerate(words):
                p = wd[gi]
                if p not in (i, j): continue
                q = j if p == i else i
                wq = list(wd); wq[gi] = q; wq = tuple(wq); qi = widx[wq]
                dl = 3.0 if g["hs"][p] == a[s] else -3.0
                E0 = EL_seam(wd, s)
                cn = cP[s][n]; cnorm = np.linalg.norm(cn)
                # stay
                Fa = op_F(lambda d: amps(d)[0], cnorm, E0, dl)
                E2 = basis2(cn, bP[s][n])
                r0, r1, r2 = apply2(E2, np.exp(-1j * G) * Fa[:3, :3], np.eye(3), st0[wi], st1[wi], st2[wi])
                new0[wi] += r0; new1[wi] += r1; new2[wi] += r2
                # move p -> q: D(beta) b(d)
                Fb = op_F(lambda d: amps(d)[1], cnorm, E0, dl)
                bet = dl * bP[s][n]
                b1 = E2[:, 0].conj() @ bet
                b2 = E2[:, 1].conj() @ bet
                O1 = (op_D(b1) @ Fb)[:3, :3] * np.exp(-1j * G)
                O2 = op_D(b2)[:3, :3]
                r0, r1, r2 = apply2(E2, O1, O2, st0[wi], st1[wi], st2[wi])
                new0[qi] += r0; new1[qi] += r1; new2[qi] += r2
            st0, st1, st2 = new0, new1, new2
        for wi, wd in enumerate(words):
            ph = np.exp(-1j * energy(wd) / DEN)
            st0[wi] *= ph; st1[wi] *= ph; st2[wi] *= ph
        if (n + 1) % 2 == 0:
            recs.append(read(n + 1))
            if (n + 1) % 20 == 0:
                print(n + 1, recs[-1]["kept"], [round(x["u"], 6) for x in recs[-1]["levels"]], flush=True)
    res = dict(receiver=args.receiver, prep=args.prep, alone=args.alone, T=T, radius=args.radius,
               disc_faces=int(len(disc)), patterns=int(K), pattern_resid=float(resid), CtG=float(ctg),
               band=[float(band[0]), float(band[1])],
               lines=[float(l["line"]) for l in levels], top_lines=[float(l["line_top"]) for l in levels],
               EL=[[float(EL_seam(tuple(G_info[o]["ref"] for o in range(ng)), c[3])) for c in g["cons"]] for g in G_info],
               records=recs)
    json.dump(res, open(args.out, "w"))


if __name__ == "__main__":
    sys.argv = [x for x in sys.argv]
    p = argparse.ArgumentParser
    main()
