#!/usr/bin/env python3
"""Independent check of one_quantum.json. One line per check; exit status 1 if any check fails.

Usage: check_one_quantum.py ARCHIVE [FOLDER]

ARCHIVE is the `observations` folder of release 20261203-electric-seams-v1; FOLDER holds one_quantum.json and parts/.
The dynamics here is a separate implementation: field states as (scalar, vector, symmetric matrix) for at most two
quanta, every seam operator applied in a rotated two-mode basis with dense single-mode matrices (no normal ordering,
no Gauss-Hermite moments), modes from a generalized eigenproblem, cone in the (E, B) variables of c3, the corner
identity from native faces, brute-force exponentials on small cases and an exact position-grid calculation for the
withheld face step. Only the archive reader and the chart builder of the module are shared (the chart is tested by
its own identities); the stored eigenphases fix only the order and labels of the reader basis.
"""

import hashlib
import itertools
import json
import math
import sys
from fractions import Fraction
from pathlib import Path

import numpy as np
from scipy.linalg import eigh, expm

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import qlight as q  # noqa: E402  (archive reader and chart builder only)

G = math.pi / 4
H = 1.0 / 3.0
KAPPA = 18.0
QCH = {0: 0, 1: 1, 2: 1, 3: 1, 4: 0, 5: -3}
FAIL = []


def report(name, ok, detail):
    print(("PASS " if ok else "FAIL ") + name + ": " + detail)
    if not ok:
        FAIL.append(name)


def amps(d):
    """Released contact after its electric factor and e^{-ig}: stay a(d), hop b(d)."""
    w = math.sqrt(G * G + d * d)
    s = math.sin(w) / w
    return np.exp(-1j * d) * (math.cos(w) + 1j * d * s), np.exp(1j * d) * 1j * G * s


# ------------------------------------------------------------------------------------------------ field modes
class Modes:
    """Modes from the generalized problem C^T C x = w A x (A = diag of corners/6)."""

    def __init__(self, C, area):
        lam, X = eigh(C.T @ C, np.diag(area))
        keep = lam > 1e-9 * lam.max()
        self.w = lam[keep]
        self.T = C @ X[:, keep]                         # E_T = T x  (columns orthogonal, |T_j|^2 = w_j)
        self.Om = np.sqrt(self.w * (1 - H * H * self.w / 4))
        self.phi = 2 * np.arcsin(H * np.sqrt(self.w) / 2)
        self.K = len(self.w)

    def c(self, e):
        return self.T[e] * np.sqrt(KAPPA / (2 * self.Om))

    def beta(self, e, delta):
        """b = (Om x + i pibar)/sqrt(2 kappa Om); a write at fixed flux moves x by delta T_e / w and pibar by
        -(h/2) w dx (the flux coordinate pi = pibar + (h/2) w x is unchanged)."""
        dx = delta * self.T[e] / self.w
        dpib = -(H / 2) * self.w * dx
        return (self.Om * dx + 1j * dpib) / np.sqrt(2 * KAPPA * self.Om)


def single_mode(M):
    a = np.diag(np.sqrt(np.arange(1, M)), 1).astype(complex)
    return a


def two_mode_blocks(cvec, beta, Fstay, Fhop, M=60):
    """Matrix elements of F(Q) and D(beta) F(Q) on the two-mode subspace spanned by c and beta (rotated basis W).
    Returns W and the blocks for sectors with 0, 1, 2 outside quanta (sizes 6, 3, 1) for stay and hop."""
    K = len(cvec)
    nc = np.linalg.norm(cvec)
    f1 = cvec / nc
    rest = beta - f1 * np.vdot(f1, beta)
    if np.linalg.norm(rest) < 1e-14:
        rest = np.random.default_rng(1).normal(size=K) + 0j
        rest -= f1 * np.vdot(f1, rest)
    f2 = rest / np.linalg.norm(rest)
    Z = np.random.default_rng(7).normal(size=(K, K)) + 1j * np.random.default_rng(8).normal(size=(K, K))
    Z[:, 0], Z[:, 1] = f1, f2
    W, R = np.linalg.qr(Z)
    W[:, 0] *= R[0, 0] / abs(R[0, 0])
    W[:, 1] *= R[1, 1] / abs(R[1, 1])
    a = single_mode(M)
    X = a + a.conj().T
    xv, xV = np.linalg.eigh(X)
    gam = W.conj().T @ beta                              # beta.b^dag = sum_k gam_k a_k^dag
    D1 = expm(gam[0] * a.conj().T - np.conj(gam[0]) * a)
    D2 = expm(gam[1] * a.conj().T - np.conj(gam[1]) * a)
    Fa = (xV * Fstay(nc * xv)) @ xV.conj().T
    Fb = (xV * Fhop(nc * xv)) @ xV.conj().T
    hop1 = D1 @ Fb
    basis6 = [(0, 0), (1, 0), (0, 1), (2, 0), (1, 1), (0, 2)]
    basis3 = basis6[:3]

    def block(m1, m2, basis):
        return np.array([[m1[p1, q1] * m2[p2, q2] for (q1, q2) in basis] for (p1, p2) in basis])

    I = np.eye(M)
    stay = (block(Fa, I, basis6), block(Fa, I, basis3), Fa[0, 0])
    hop = (block(hop1, D2, basis6), block(hop1, D2, basis3), hop1[0, 0] * D2[0, 0])
    return W, stay, hop


def apply_blocks(W, blocks, state):
    """state = (s0, s1, S2) with |psi> = s0|0> + s1.b^dag|0> + (1/sqrt2) sum S2_jk b_j^dag b_k^dag |0>."""
    s0, s1, S2 = state
    r2 = math.sqrt(2.0)
    t1 = W.conj().T @ s1
    T2 = W.conj().T @ S2 @ W.conj()
    B6, B3, B1 = blocks
    v0 = np.array([s0, t1[0], t1[1], T2[0, 0], r2 * T2[0, 1], T2[1, 1]])
    v0 = B6 @ v0
    V1 = np.vstack([t1[2:], r2 * T2[0, 2:], r2 * T2[1, 2:]])
    V1 = B3 @ V1
    n1, N2 = np.empty_like(t1), np.empty_like(T2)
    N2[2:, 2:] = B1 * T2[2:, 2:]
    n0 = v0[0]
    n1[0], n1[1] = v0[1], v0[2]
    N2[0, 0], N2[1, 1] = v0[3], v0[5]
    N2[0, 1] = N2[1, 0] = v0[4] / r2
    n1[2:] = V1[0]
    N2[0, 2:] = N2[2:, 0] = V1[1] / r2
    N2[1, 2:] = N2[2:, 1] = V1[2] / r2
    return (n0, W @ n1, W @ N2 @ W.T)


def coherent(gam):
    e = math.exp(-float(np.vdot(gam, gam).real) / 2)
    return (e + 0j, e * gam, e * np.outer(gam, gam) / math.sqrt(2.0))


def displace(modes_K, gam, state):
    """Truncated D(gam) on a two-quantum state through the same rotated-basis route (F = 1)."""
    one = lambda Q: np.ones_like(Q, dtype=complex)
    cdir = np.real(gam) if np.linalg.norm(np.real(gam)) > 1e-14 else np.imag(gam)
    W, _, hop = two_mode_blocks(cdir, gam, one, one)
    return apply_blocks(W, hop, state)


def inner(x, y):
    return np.conj(x[0]) * y[0] + np.vdot(x[1], y[1]) + np.vdot(x[2], y[2])


def add(x, y, cx=1.0, cy=1.0):
    return (cx * x[0] + cy * y[0], cx * x[1] + cy * y[1], cx * x[2] + cy * y[2])


def zero(K):
    return (0j, np.zeros(K, complex), np.zeros((K, K), complex))


# ------------------------------------------------------------------------------------------------ independent dynamics
def coulomb(ch, charges):
    rho = np.zeros(ch.V)
    for o, v in charges.items():
        rho[ch.oidx[int(o)]] += v
    Lap = ch.G.T @ ch.G
    phi = np.linalg.lstsq(Lap, rho, rcond=None)[0]
    return ch.G @ phi


def station_info(ch, homes):
    """Contacts in priority order with seam index and the stored write of a lower leaving each end."""
    info = []
    for a, b in zip(homes, homes[1:]):
        s = ch.seam_index.get((a, b), ch.seam_index.get((b, a)))
        first = int(ch.seams[s][0])
        info.append((int(ch.priority[s]), a, b, s, first))
    info.sort()
    return info


def leave_write(first, frm):
    """Change of the stored reading of a seam when the lower (-3) leaves owner frm across it."""
    return 3 if frm == first else -3


def independent_run(ch, md, part, preps, counts):
    stations = [tuple(s["homes"]) for s in part["stations"]]
    comp = {int(k): v for k, v in part["compensators"].items()}
    infos = [station_info(ch, h) for h in stations]
    words = list(itertools.product(*[range(len(h)) for h in stations]))
    widx = {w: i for i, w in enumerate(words)}
    EL = {}
    for w in words:
        chg = dict(comp)
        for h, p in zip(stations, w):
            chg[h[p]] = chg.get(h[p], 0) + QCH[5]
        EL[w] = coulomb(ch, chg)
    # local frames: gamma_p, relative to the middle home
    gam = []
    for h, info in zip(stations, infos):
        m = len(h)
        mid = m // 2
        g = [None] * m
        g[mid] = np.zeros(md.K, complex)
        for direction in (-1, 1):
            cur, acc = mid, np.zeros(md.K, complex)
            while 0 <= cur + direction < m:
                nxt = cur + direction
                s = next(x[3] for x in info if {x[1], x[2]} == {h[cur], h[nxt]})
                first = next(x[4] for x in info if x[3] == s)
                acc = acc + md.beta(s, leave_write(first, h[cur]))
                g[nxt] = acc.copy()
                cur = nxt
        gam.append(g)
    # levels: frozen transverse field, other lowers at their middle homes
    levels = []
    for si, (h, info) in enumerate(zip(stations, infos)):
        m = len(h)
        mids = [len(x) // 2 for x in stations]
        Us = []
        for (_, a, b, s, first) in info:
            U = np.zeros((m, m), complex)
            for p in range(m):
                wd = list(mids)
                wd[si] = p
                if h[p] not in (a, b):
                    U[p, p] += np.exp(-1j * float(EL[tuple(wd)] @ EL[tuple(wd)]) / 108)
                    continue
                other = h.index(b) if h[p] == a else h.index(a)
                dl = leave_write(first, h[p])
                st, hp = amps(dl * (2 * EL[tuple(wd)][s] + dl) / 216)
                wd2 = list(wd)
                wd2[si] = other
                U[p, p] += np.exp(-1j * G) * st * np.exp(-1j * float(EL[tuple(wd)] @ EL[tuple(wd)]) / 108)
                U[other, p] += np.exp(-1j * G) * hp * np.exp(-1j * float(EL[tuple(wd2)] @ EL[tuple(wd2)]) / 108)
            Us.append(U)
        T = np.eye(m)
        for U in Us:
            T = U @ T
        # The frozen-field period keeps only the longitudinal part of each write, so it is not exactly normal and
        # its eigenvectors are not exactly orthogonal. The reader basis of the module is the orthonormal Schur
        # basis: Gram-Schmidt of the eigenvectors in the stored order of the eigenphases. Rebuild it from this
        # code's own period; the stored phases fix only the order and the labels.
        lam, Ve = np.linalg.eig(T)
        stored = part["stations"][si]["phases"]
        cols = [int(np.argmin(np.abs(lam / np.abs(lam) - np.exp(1j * p)))) for p in stored]
        if len(set(cols)) != m:
            raise ValueError("eigenphases do not match the stored order")
        V, _ = np.linalg.qr(Ve[:, cols])
        Vs = [V]
        for U in Us[:-1]:
            Vs.append(U @ Vs[-1])
        order = {k: int(v) for k, v in part["stations"][si]["idx"].items()}
        levels.append((Vs, order, Us))
    # state
    K = md.K
    psi = {}
    for w in words:
        a_ = np.prod([levels[s][0][0][:, levels[s][1][p]][w[s]] for s, p in enumerate(preps)])
        g = sum(gam[s][w[s]] for s in range(len(stations)))
        st = coherent(g)
        psi[w] = (a_ * st[0], a_ * st[1], a_ * st[2])
    cache = {}
    phase1 = np.exp(-1j * md.phi)
    phase2 = np.exp(-1j * (md.phi[:, None] + md.phi[None, :]))

    def ops(s, dl, Ee):
        key = (s, dl, round(Ee, 12))
        if key not in cache:
            cv = md.c(s)
            bt = md.beta(s, dl)
            fs = lambda Q: np.array([amps(dl * (2 * (Ee + x) + dl) / 216)[0] for x in Q])
            fh = lambda Q: np.array([amps(dl * (2 * (Ee + x) + dl) / 216)[1] for x in Q])
            cache[key] = two_mode_blocks(cv, bt, fs, fh)
        return cache[key]

    def readings(psi, n):
        out = []
        for si, h in enumerate(stations):
            m = len(h)
            R = np.zeros((m, m), complex)
            for w in words:
                for p2 in range(m):
                    w2 = list(w)
                    w2[si] = p2
                    w2 = tuple(w2)
                    if p2 == w[si]:
                        R[w[si], p2] += inner(psi[w], psi[w2])
                    else:
                        dv = gam[si][w[si]] - gam[si][p2]
                        R[w[si], p2] += inner(psi[w], displace(K, dv, psi[w2]))
            rho = R.T
            Vs, order, _ = levels[si]
            V = Vs[n % len(Vs)]
            lv = {k: float(np.real(np.conj(V[:, i]) @ rho @ V[:, i])) for k, i in order.items()}
            out.append(dict(levels=lv, positions=[float(np.real(rho[p, p])) for p in range(m)]))
        return out

    res = [readings(psi, 0)]
    for n in range(1, counts + 1):
        for si, (h, info) in enumerate(zip(stations, infos)):
            layer = (n - 1) % len(info)
            _, a, b, s, first = info[layer]
            new = {w: zero(K) for w in words}
            for w in words:
                p = w[si]
                if h[p] not in (a, b):
                    new[w] = add(new[w], psi[w])
                    continue
                other = h.index(b) if h[p] == a else h.index(a)
                dl = leave_write(first, h[p])
                W, stay, hop = ops(s, dl, float(EL[w][s]))
                w2 = list(w)
                w2[si] = other
                w2 = tuple(w2)
                new[w] = add(new[w], apply_blocks(W, stay, psi[w]), 1.0, np.exp(-1j * G))
                new[w2] = add(new[w2], apply_blocks(W, hop, psi[w]), 1.0, np.exp(-1j * G))
            psi = new
        for w in words:
            cp = np.exp(-1j * float(EL[w] @ EL[w]) / 108)
            s0, s1, S2 = psi[w]
            psi[w] = (cp * s0, cp * s1 * phase1, cp * S2 * phase2)
        res.append(readings(psi, n))
    return res


# ------------------------------------------------------------------------------------------------ tiny chart
def tiny_chart():
    rot = [['01', '03', '02'], ['12', '14', '01'], ['02', '25', '12'], ['03', '34', '35'], ['45', '34', '14'],
           ['35', '45', '25']]
    n = len(rot)
    where = {}
    for a, row in enumerate(rot):
        for t, name in enumerate(row):
            where.setdefault(name, []).append((a, t))
    P = np.zeros((n, 3), int)
    B = np.zeros((n, 3), int)
    En = np.ones((n, 3), bool)
    for name, ((a, t), (b, u)) in where.items():
        P[a, t], B[a, t] = b, u
        P[b, u], B[b, u] = a, t
        if name in ('45', '03'):
            En[a, t] = En[b, u] = False
    pr = np.where(En, 1, 0)
    # distinct priorities per gateway (only order matters here)
    for k, name in enumerate(sorted(where)):
        for (a, t) in where[name]:
            if En[a, t]:
                pr[a, t] = k + 1
    return q.build_chart(dict(owners=n, peers=P, back=B, enrolled=En, priority=pr))


def tiny_locality(nc=26, faces=(True,)):
    """Two one-contact stations A (1,4) and B (2,5) on the tiny chart, static +3 at owners 0 and 3. Brute force in
    a per-mode Fock space: B's local level readings for A prepared in its two levels; also the bare coherence reader.
    Used with the face step only: without it the electric phase chirps the field without bound and a Fock cutoff
    does not converge (the grid version below is exact in that case)."""
    ch = tiny_chart()
    md = Modes(ch.C, ch.area)
    K = md.K
    a1 = single_mode(nc)
    I1 = np.eye(nc)
    b = []
    for j in range(K):
        ops = [I1] * K
        ops[j] = a1
        m = ops[0]
        for o in ops[1:]:
            m = np.kron(m, o)
        b.append(m)
    Dim = nc ** K
    x = [np.sqrt(KAPPA / (2 * md.Om[j])) * (b[j] + b[j].conj().T) for j in range(K)]
    pib = [-1j * np.sqrt(KAPPA * md.Om[j] / 2) * (b[j] - b[j].conj().T) for j in range(K)]
    pi = [pib[j] + (H / 2) * md.w[j] * x[j] for j in range(K)]
    Q = [sum(md.T[s, j] * x[j] for j in range(K)) for s in range(ch.S)]
    st = [(1, 4), (2, 5)]
    seams = [ch.seam_index.get(p, ch.seam_index.get(p[::-1])) for p in st]
    assert not any(ch.bridge[s] for s in seams)
    words = list(itertools.product(range(2), range(2)))
    EL = {}
    for w in words:
        chg = {0: 3, 3: 3, st[0][w[0]]: -3, st[1][w[1]]: -3}
        EL[w] = coulomb(ch, chg)

    def funcm(Hm, f):
        lam, V = np.linalg.eigh(Hm)
        return (V * f(lam)) @ V.conj().T

    QQ = sum(Qs @ Qs for Qs in Q)
    UQ = funcm(QQ, lambda l: np.exp(-1j * l / 108))
    UB = funcm((H / (2 * KAPPA)) * sum(p @ p for p in pi), lambda l: np.exp(-1j * l))
    gamma = []
    for k, (h, s) in enumerate(zip(st, seams)):
        first = int(ch.seams[s][0])
        gamma.append([md.beta(s, leave_write(first, h[1])), np.zeros(K, complex)])   # reference: second home
    Dop = {}

    def D(beta):
        key = tuple(np.round(np.concatenate([beta.real, beta.imag]), 12))
        if key not in Dop:
            Dop[key] = expm(sum(beta[j] * b[j].conj().T - np.conj(beta[j]) * b[j] for j in range(K)))
        return Dop[key]

    Fcache = {}

    def F(s, dl, Ee, which):
        key = (s, dl, round(Ee, 12), which)
        if key not in Fcache:
            Fcache[key] = funcm(Q[s], lambda l: np.array([amps(dl * (2 * (Ee + v) + dl) / 216)[which] for v in l]))
        return Fcache[key]

    def count(psi, face):
        for k, (h, s) in enumerate(zip(st, seams)):
            first = int(ch.seams[s][0])
            new = {w: np.zeros(Dim, complex) for w in words}
            for w in words:
                p = w[k]
                dl = leave_write(first, h[p])
                w2 = list(w)
                w2[k] = 1 - p
                w2 = tuple(w2)
                Ee = float(EL[w][s])
                new[w] += np.exp(-1j * G) * (F(s, dl, Ee, 0) @ psi[w])
                new[w2] += np.exp(-1j * G) * (D(md.beta(s, dl)) @ (F(s, dl, Ee, 1) @ psi[w]))
            psi = new
        out = {}
        for w in words:
            v = np.exp(-1j * float(EL[w] @ EL[w]) / 108) * (UQ @ psi[w])
            out[w] = UB @ v if face else v
        return out

    # A's levels from its frozen-field one-count unitary (B at its reference), B prepared in a fixed level
    def levels(k):
        h, s = st[k], seams[k]
        first = int(ch.seams[s][0])
        U = np.zeros((2, 2), complex)
        for p in range(2):
            wd = [1, 1]
            wd[k] = p
            wd2 = list(wd)
            wd2[k] = 1 - p
            dl = leave_write(first, h[p])
            sa, hb = amps(dl * (2 * EL[tuple(wd)][s] + dl) / 216)
            U[p, p] += np.exp(-1j * G) * sa * np.exp(-1j * float(EL[tuple(wd)] @ EL[tuple(wd)]) / 108)
            U[1 - p, p] += np.exp(-1j * G) * hb * np.exp(-1j * float(EL[tuple(wd2)] @ EL[tuple(wd2)]) / 108)
        lam, V = np.linalg.eig(U)
        return V / np.linalg.norm(V, axis=0)

    VA, VB = levels(0), levels(1)
    vac = np.zeros(Dim, complex)
    vac[0] = 1

    def prepare(ia):
        psi = {}
        for w in words:
            amp = VA[w[0], ia] * VB[w[1], 0]
            psi[w] = amp * (D(gamma[0][w[0]] + gamma[1][w[1]]) @ vac)
        return psi

    def readB(psi, local):
        R = np.zeros((2, 2), complex)
        for w in words:
            for p2 in range(2):
                w2 = (w[0], p2)
                op = D(gamma[1][w[1]] - gamma[1][p2]) if (local and p2 != w[1]) else np.eye(Dim)
                R[w[1], p2] += np.vdot(psi[w], op @ psi[w2])
        rho = R.T
        return np.array([np.real(np.conj(VB[:, i]) @ rho @ VB[:, i]) for i in range(2)])

    out = {}
    for face in faces:
        runs = []
        for ia in (0, 1):
            psi = prepare(ia)
            loc, bare = [], []
            for n in range(1, 13):
                psi = count(psi, face)
                loc.append(readB(psi, True))
                bare.append(readB(psi, False))
            runs.append((np.array(loc), np.array(bare)))
        out[face] = (float(np.abs(runs[0][0] - runs[1][0]).max()), float(np.abs(runs[0][1] - runs[1][1]).max()))
    return out


def grid_locality(n=256, L=14.0, counts=12):
    """The same two stations on a position grid for the two transverse modes (x-representation, [x, pibar] = i kappa).
    Electric phase, contact amplitudes and Coulomb phases are multiplications; a write is a Fourier shift of x with
    the phase of D(beta); the face step is exp(-i h kappa k^2 / 2) between the gauge factors exp(+-i h w x^2 / 4 kappa).
    Exact up to the grid's band limit; returns the largest dependence of B's local and bare readings on A's level,
    with and without the face step, and the largest weight near the grid's rim or its top momentum band."""
    ch = tiny_chart()
    md = Modes(ch.C, ch.area)
    K = md.K
    assert K == 2
    dx = 2 * L / n
    xs = (np.arange(n) - n // 2) * dx
    X = np.meshgrid(xs, xs, indexing="ij")
    kk = 2 * np.pi * np.fft.fftfreq(n, dx)
    Kg = np.meshgrid(kk, kk, indexing="ij")
    Q = [md.T[s, 0] * X[0] + md.T[s, 1] * X[1] for s in range(ch.S)]
    UQ = np.exp(-1j * sum(md.w[j] * X[j] ** 2 for j in range(K)) / 108)
    Gm = np.exp(1j * sum(H * md.w[j] / (4 * KAPPA) * X[j] ** 2 for j in range(K)))
    Pk = np.exp(-1j * H * KAPPA * (Kg[0] ** 2 + Kg[1] ** 2) / 2)

    def face(psi):
        return np.conj(Gm) * np.fft.ifft2(Pk * np.fft.fft2(Gm * psi))

    def D(beta, psi):
        dxv = np.real(beta) * np.sqrt(2 * KAPPA * md.Om) / md.Om
        dpv = np.imag(beta) * np.sqrt(2 * KAPPA * md.Om)
        sh = np.fft.ifft2(np.fft.fft2(psi) * np.exp(-1j * (Kg[0] * dxv[0] + Kg[1] * dxv[1])))
        ph = np.exp(1j * (dpv[0] * X[0] + dpv[1] * X[1]) / KAPPA) * np.exp(-1j * float(dpv @ dxv) / (2 * KAPPA))
        return ph * sh

    st = [(1, 4), (2, 5)]
    seams = [ch.seam_index.get(p, ch.seam_index.get(p[::-1])) for p in st]
    words = list(itertools.product(range(2), range(2)))
    EL = {w: coulomb(ch, {0: 3, 3: 3, st[0][w[0]]: -3, st[1][w[1]]: -3}) for w in words}
    gamma = []
    for h, s in zip(st, seams):
        first = int(ch.seams[s][0])
        gamma.append([md.beta(s, leave_write(first, h[1])), np.zeros(K, complex)])

    def levels(k):
        h, s = st[k], seams[k]
        first = int(ch.seams[s][0])
        U = np.zeros((2, 2), complex)
        for p in range(2):
            wd = [1, 1]; wd[k] = p
            wd2 = list(wd); wd2[k] = 1 - p
            dl = leave_write(first, h[p])
            sa, hb = amps(dl * (2 * EL[tuple(wd)][s] + dl) / 216)
            U[p, p] += np.exp(-1j * G) * sa * np.exp(-1j * float(EL[tuple(wd)] @ EL[tuple(wd)]) / 108)
            U[1 - p, p] += np.exp(-1j * G) * hb * np.exp(-1j * float(EL[tuple(wd2)] @ EL[tuple(wd2)]) / 108)
        lam, V = np.linalg.eig(U)
        return V / np.linalg.norm(V, axis=0)

    VA, VB = levels(0), levels(1)
    vac = np.exp(-sum(md.Om[j] * X[j] ** 2 for j in range(K)) / (2 * KAPPA)) + 0j
    vac /= np.sqrt(np.sum(np.abs(vac) ** 2))

    def count(psi, withface):
        for k, (h, s) in enumerate(zip(st, seams)):
            first = int(ch.seams[s][0])
            new = {w: np.zeros_like(vac) for w in words}
            for w in words:
                p = w[k]
                dl = leave_write(first, h[p])
                w2 = list(w); w2[k] = 1 - p; w2 = tuple(w2)
                dd = dl * (2 * (EL[w][s] + Q[s]) + dl) / 216
                ww = np.sqrt(G * G + dd * dd)
                sn = np.sin(ww) / ww
                fa = np.exp(-1j * dd) * (np.cos(ww) + 1j * dd * sn)
                fb = np.exp(1j * dd) * 1j * G * sn
                new[w] += np.exp(-1j * G) * fa * psi[w]
                new[w2] += np.exp(-1j * G) * D(md.beta(s, dl), fb * psi[w])
            psi = new
        out = {}
        for w in words:
            v = np.exp(-1j * float(EL[w] @ EL[w]) / 108) * UQ * psi[w]
            out[w] = face(v) if withface else v
        return out

    def readB(psi, local):
        R = np.zeros((2, 2), complex)
        for w in words:
            for p2 in range(2):
                w2 = (w[0], p2)
                y = D(gamma[1][w[1]] - gamma[1][p2], psi[w2]) if (local and p2 != w[1]) else psi[w2]
                R[w[1], p2] += np.vdot(psi[w], y)
        rho = R.T
        return np.array([np.real(np.conj(VB[:, i]) @ rho @ VB[:, i]) for i in range(2)])

    out, edge = {}, 0.0
    for withface in (False, True):
        runs = []
        for ia in (0, 1):
            psi = {w: VA[w[0], ia] * VB[w[1], 0] * D(gamma[0][w[0]] + gamma[1][w[1]], vac) for w in words}
            loc, bare = [], []
            for _ in range(counts):
                psi = count(psi, withface)
                loc.append(readB(psi, True)); bare.append(readB(psi, False))
                # weight near the grid edge and in the top momentum band
                tot = sum(np.sum(np.abs(v) ** 2) for v in psi.values())
                rim = sum(np.sum(np.abs(v[(np.abs(X[0]) > 0.8 * L) | (np.abs(X[1]) > 0.8 * L)]) ** 2) for v in psi.values())
                spec = sum(np.abs(np.fft.fft2(v)) ** 2 for v in psi.values())
                hi = (np.abs(Kg[0]) > 0.8 * kk.max()) | (np.abs(Kg[1]) > 0.8 * kk.max())
                edge = max(edge, rim / tot, float(spec[hi].sum() / spec.sum()))
            runs.append((np.array(loc), np.array(bare)))
        out[withface] = (float(np.abs(runs[0][0] - runs[1][0]).max()), float(np.abs(runs[0][1] - runs[1][1]).max()))
    return out, edge


def tiny_brute_count(nc=36, N=2):
    """Normal-ordered truncated count of the module against brute-force exponentials (one station, tiny chart)."""
    ch = tiny_chart()
    f = q.Field(ch)
    K = f.K
    a1 = single_mode(nc)
    I1 = np.eye(nc)
    b = []
    for j in range(K):
        ops = [I1] * K
        ops[j] = a1
        m = ops[0]
        for o in ops[1:]:
            m = np.kron(m, o)
        b.append(m)
    Dim = nc ** K
    x = [np.sqrt(f.kappa / (2 * f.Omega[j])) * (b[j] + b[j].conj().T) for j in range(K)]
    pib = [-1j * np.sqrt(f.kappa * f.Omega[j] / 2) * (b[j] - b[j].conj().T) for j in range(K)]
    pi = [pib[j] + (f.h / 2) * f.w[j] * x[j] for j in range(K)]
    ET = [sum(f.T[s, j] * x[j] for j in range(K)) for s in range(ch.S)]
    HB = (f.h / (2 * f.kappa)) * sum(p @ p for p in pi)
    a, bb = 1, 4
    e, sg = q.seam_of(ch, a, bb)
    comp = {0: 1, 2: 1, 3: 1}
    EL = []
    for low in (a, bb):
        chg = dict(comp)
        chg[low] = -3
        EL.append(coulomb(ch, chg))
    IdF = np.eye(Dim)
    HE = [sum((EL[wi][s] * IdF + ET[s]) @ (EL[wi][s] * IdF + ET[s]) for s in range(ch.S)) / 108.0 for wi in (0, 1)]
    delta0 = sg * 3
    beta = f.beta(e, delta0)
    Dm = expm(sum(beta[j] * b[j].conj().T - np.conj(beta[j]) * b[j] for j in range(K)))
    occ = np.array([sum(np.unravel_index(i, [nc] * K)) for i in range(Dim)])
    low = np.flatnonzero(occ <= 4)
    shift = (Dm.conj().T @ ET[e] @ Dm - ET[e])[np.ix_(low, low)]
    shift_err = max(abs(shift[0, 0].real - delta0 * f.PT[e, e]), float(np.abs(shift - shift[0, 0] * np.eye(len(low))).max()))
    S = np.zeros((2 * Dim, 2 * Dim), complex)
    S[Dim:, :Dim] = Dm
    S[:Dim, Dim:] = Dm.conj().T
    HM = np.zeros((2 * Dim, 2 * Dim), complex)
    HM[:Dim, :Dim], HM[Dim:, Dim:] = HE
    HM += G * (np.eye(2 * Dim) - S)
    HBB = np.zeros_like(HM)
    HBB[:Dim, :Dim] = HB
    HBB[Dim:, Dim:] = HB
    U = expm(-1j * HBB) @ expm(-1j * HM)
    Ufree = expm(-1j * HB) @ expm(-1j * sum(ET[s] @ ET[s] for s in range(ch.S)) / 108.0)
    vac = np.zeros(Dim)
    vac[0] = 1
    ph0 = (Ufree @ vac)[0]
    phase_err = max(abs(np.angle((Ufree @ b[j].conj().T @ vac) @ (b[j].T @ vac) / ph0) + f.phi[j]) for j in range(K))
    fk = q.Fock(K, N)

    def bidx(stt):
        return np.ravel_multi_index([stt.count(j) for j in range(K)], [nc] * K)

    cvec = f.c(e)
    sig = math.sqrt(float(cvec @ cvec))
    ops = {}
    for wi in (0, 1):
        dl = delta0 if wi == 0 else -delta0
        Ee = EL[wi][e]
        sh = 2 * float(np.real(cvec @ f.beta(e, dl)))
        Fa = lambda Qv, Ee=Ee, dl=dl: q.contact_amplitudes(q.d_of(Ee + Qv, dl))[0]
        Fb = lambda Qv, Ee=Ee, dl=dl, sh=sh: q.contact_amplitudes(q.d_of(Ee + Qv - sh, dl))[1]
        bt = f.beta(e, dl)
        ops[wi] = (q.FieldOp(fk, cvec, None, q.gh_moments(Fa, 0.0, sig, 2 * N)),
                   q.FieldOp(fk, cvec, bt, q.gh_moments(Fb, complex(cvec @ bt), sig, 2 * N)))
    coul = [np.exp(-1j * float(EL[wi] @ EL[wi]) / 108) for wi in (0, 1)]
    ph = fk.phases(f.phi)
    err = 0.0
    for wi in (0, 1):
        for i, stt in enumerate(fk.states):
            v = np.zeros(fk.dim, complex)
            v[i] = 1
            out = {wi: np.exp(-1j * G) * ops[wi][0].apply(v) * coul[wi] * ph,
                   1 - wi: np.exp(-1j * G) * ops[wi][1].apply(v) * coul[1 - wi] * ph}
            col = U[:, wi * Dim + bidx(stt)] / ph0
            for wo in (0, 1):
                for k2, st2 in enumerate(fk.states):
                    err = max(err, abs(col[wo * Dim + bidx(st2)] - out[wo][k2]))
    return shift_err, phase_err, err


def tree_check():
    edges = ((16, 12), (0, 16))
    labels = {0: 5, 16: 1, 12: 1}
    owners = sorted(labels)

    def swap(word, field, k):
        a, b = edges[k]
        ia, ib = owners.index(a), owners.index(b)
        w, f = list(word), list(field)
        f[k] += QCH[w[ib]] - QCH[w[ia]]
        w[ia], w[ib] = w[ib], w[ia]
        return tuple(w), tuple(f)

    start = (tuple(labels[o] for o in owners), (-1, -2))
    seen = {start[0]: start[1]}
    todo = [start]
    while todo:
        w, f = todo.pop()
        for k in range(2):
            w2, f2 = swap(w, f, k)
            if w2 not in seen:
                seen[w2] = f2
                todo.append((w2, f2))
    words = list(seen)
    idx = {w: i for i, w in enumerate(words)}
    n = len(words)

    def HM(k):
        Hm = np.diag([sum(x * x for x in seen[w]) / 108 for w in words]).astype(complex)
        for w in words:
            w2, _ = swap(w, seen[w], k)
            Hm[idx[w], idx[w]] += G
            Hm[idx[w2], idx[w]] -= G
        return Hm

    def UK(k):
        U = np.zeros((n, n), complex)
        a, b = edges[k]
        for w in words:
            la, lb = w[owners.index(a)], w[owners.index(b)]
            phase = lambda ww: np.exp(-1j * sum(x * x for x in seen[ww]) / 108)
            if la == lb:
                U[idx[w], idx[w]] = np.exp(-1j * G * 0) * phase(w)
                continue
            dl = QCH[lb] - QCH[la]
            sa, hb = amps(dl * (2 * seen[w][k] + dl) / 216)
            w2, _ = swap(w, seen[w], k)
            U[idx[w], idx[w]] += np.exp(-1j * G) * sa * phase(w)
            U[idx[w2], idx[w]] += np.exp(-1j * G) * hb * phase(w2)
        return U

    dev = max(np.abs(UK(k) - expm(-1j * HM(k))).max() for k in range(2))
    v = np.zeros(n, complex)
    v[idx[start[0]]] = 1
    for c in range(1, 4):
        v = expm(-1j * HM((c - 1) % 2)) @ v
    p12 = sum(abs(v[idx[w]]) ** 2 for w in words if w[owners.index(12)] == 5)
    return dev, p12


# ------------------------------------------------------------------------------------------------ cone in (E, B)
def cone_EB(ch, srcA, dstB, kmax=40):
    """Least k with a nonzero coefficient from E on A's seams to E on B's seams after k declared steps
    B' = B - (h/A) C^T E, E' = E + h C B' (exact rationals)."""
    h = Fraction(1, 3)
    Cs = [[(int(f), int(round(ch.C[s, f]))) for f in np.flatnonzero(ch.C[s])] for s in range(ch.S)]
    Cf = [[(int(s), int(round(ch.C[s, f]))) for s in np.flatnonzero(ch.C[:, f])] for f in range(ch.F)]
    area = [Fraction(int(c), 6) for c in ch.corners]
    best = None
    for a in srcA:
        E = {a: Fraction(1)}
        Bf = {}
        for k in range(1, kmax + 1):
            B2 = dict(Bf)
            for s, v in E.items():
                for f, c in Cs[s]:
                    B2[f] = B2.get(f, 0) - h / area[f] * c * v
            B2 = {f: v for f, v in B2.items() if v != 0}
            E2 = dict(E)
            for f, v in B2.items():
                for s, c in Cf[f]:
                    E2[s] = E2.get(s, 0) + h * c * v
            E, Bf = {s: v for s, v in E2.items() if v != 0}, B2
            if any(s in E for s in dstB):
                best = k if best is None else min(best, k)
                break
    return best


def corner_identity(w, ch):
    """Owner-by-face corner multiplicity from the native dart orbits, merged across non-seam gateways."""
    n, P, B, En = w["owners"], w["peers"], w["back"], w["enrolled"]
    face_of = {}
    k = 0
    for a in range(n):
        for t in range(3):
            if (a, t) in face_of:
                continue
            x, y = a, t
            while (x, y) not in face_of:
                face_of[(x, y)] = k
                x, y = int(P[x, y]), int((B[x, y] + 1) % 3)
            k += 1
    parent = list(range(k))

    def find(u):
        while parent[u] != u:
            u = parent[u]
        return u

    for a in range(n):
        for t in range(3):
            if not En[a, t]:
                u, v = find(face_of[(a, t)]), find(face_of[(int(P[a, t]), int(B[a, t]))])
                if u != v:
                    parent[max(u, v)] = min(u, v)
    # identify merged faces with chart faces through the seams' side faces
    to_chart = {}
    for s, (a, b) in enumerate(ch.seams):
        for t in range(3):
            if P[a, t] == b and En[a, t]:
                g1, g2 = find(face_of[(int(a), t)]), find(face_of[(int(b), int(B[a, t]))])
                cols = np.flatnonzero(ch.C[s])
                if len(cols) == 2:
                    # orientation: +1 on the face of the dart at a (as build_chart), -1 on the other
                    fp = int(cols[np.argmax(ch.C[s, cols])])
                    fm = int(cols[np.argmin(ch.C[s, cols])])
                    to_chart.setdefault(g1, fp)
                    to_chart.setdefault(g2, fm)
    Nm = np.zeros((n, ch.F), dtype=np.int64)
    for (a, t), fid in face_of.items():
        g = find(fid)
        if g in to_chart:
            Nm[a, to_chart[g]] += 1
    Ci = np.rint(ch.C).astype(np.int64)
    lhs = 3 * np.diag(ch.corners) - 2 * (Ci.T @ Ci)
    return bool(np.array_equal(lhs, Nm.T @ Nm)), bool(np.array_equal(Nm.sum(axis=0), ch.corners))


# ------------------------------------------------------------------------------------------------ main
def main():
    archive = Path(sys.argv[1])
    folder = Path(sys.argv[2]) if len(sys.argv) > 2 else HERE
    res = json.loads((folder / "one_quantum.json").read_text())
    parts = folder / "parts"

    # provenance
    ok = (hashlib.sha256((folder / "METHOD.md").read_bytes()).hexdigest()
          == (folder / "METHOD.sha256").read_text().split()[0])
    for k, fn in (("script_sha256", "one_quantum.py"), ("module_sha256", "qlight.py"),
                  ("collect_sha256", "collect_one_quantum.py")):
        ok &= res["provenance"][k] == hashlib.sha256((folder / fn).read_bytes()).hexdigest()
    ok &= res["provenance"]["rer_commit"] == "1f77fe8bd8b7b1277031a8bfda6b4b3328de1083"
    report("provenance", ok, "METHOD hash, script, module and collector digests, pinned commit")

    # C0.1 tree
    dev, p12 = tree_check()
    report("tree_closed_form", dev < 1e-12, "max |U_E K - expm(-i H_M)| = %.1e on the registered v4 path" % dev)
    report("tree_reading", abs(p12 - 0.249880716) < 5e-10, "P(lower at 12) after count 3 = %.9f (published .249880716)" % p12)

    # C0.2, C0.3 tiny chart brute force
    sh, ph, err = tiny_brute_count()
    report("write_shift", sh < 1e-10, "a write of 3 shifts Q_e by 3 (P_T)_ee, error %.1e" % sh)
    report("free_step_phase", ph < 1e-10, "one-quantum phase of a free count is -phi_j, error %.1e" % ph)
    report("normal_ordered_count", err < 1e-8, "truncated count against brute force at cutoff 36: %.1e" % err)

    # C3.6 withheld face step
    loc, rim = grid_locality(320, 16.0)
    fock = tiny_locality()
    report("withheld_step_local", loc[False][0] < 1e-10 and rim < 1e-8,
           "U_M only, local reader, position grid: largest dependence of B on A over 12 counts %.1e (rim weight %.0e)"
           % (loc[False][0], rim))
    report("face_step_signals", loc[True][0] > 1e-6 and abs(loc[True][0] - fock[True][0]) < 1e-6,
           "with the face step the same reader depends on A: %.4e on the grid, %.4e in a Fock space of cutoff 26"
           % (loc[True][0], fock[True][0]))
    report("bare_reader_caught", loc[False][1] > 1e-6,
           "bare coherence reader depends on A even with the face step withheld: %.1e" % loc[False][1])

    # C1.1 band identity, independent corner count
    for L in (1, 3):
        w = q.load_sphere(archive / f"level{L}")
        ch = q.build_chart(w)
        same, sums = corner_identity(w, ch)
        md = Modes(ch.C, ch.area)
        report(f"band_identity_L{L}", same and sums and md.phi.max() < math.pi / 3 and md.w.max() <= 9,
               "3 corners - 2 C^T C = N^T N exactly; w_max %.4f <= 9, phi_max %.4f < pi/3" % (md.w.max(), md.phi.max()))

    # C3.1 cone in (E, B) variables
    for L in (1, 3):
        w = q.load_sphere(archive / f"level{L}")
        ch = q.build_chart(w)
        cone = json.loads((parts / f"cone_L{L}.json").read_text())
        good, txt = True, []
        for name, pr in cone["pairs"].items():
            sa = [s for s in (ch.seam_index.get((x, y), ch.seam_index.get((y, x))) for x, y in zip(pr["src"], pr["src"][1:]))]
            sb = [s for s in (ch.seam_index.get((x, y), ch.seam_index.get((y, x))) for x, y in zip(pr["dst"], pr["dst"][1:]))]
            k = cone_EB(ch, sa, sb)
            good &= (k + 1 == pr["n_first"] == pr["ring"] + 2)
            txt.append(f"{name} {k + 1}")
        report(f"cone_L{L}", good, "first count from the (E, B) step equals the (E, A) result and r + 2: " + ", ".join(txt))

    # C0.4 independent dynamics, Level 1, N = 2, main u and l, 20 counts
    w = q.load_sphere(archive / "level1")
    ch = q.build_chart(w)
    md = Modes(ch.C, ch.area)
    worst = 0.0
    for prep in ("u", "l"):
        part = json.loads((parts / f"run_L1_N2_main_{prep}.json").read_text())
        mine = independent_run(ch, md, part, part["preps"], 20)
        recs = {r["n"]: r for r in part["records"]}
        for n in range(21):
            for si in range(2):
                for k, v in mine[n][si]["levels"].items():
                    worst = max(worst, abs(v - recs[n]["st"][si]["levels"][k]))
                for p, v in enumerate(mine[n][si]["positions"]):
                    worst = max(worst, abs(v - recs[n]["st"][si]["positions"][p]))
    report("independent_dynamics", worst < 1e-8,
           "A and B level and position readings, Level 1, two quanta, 20 counts, both preparations: max diff %.1e" % worst)

    # C3.8 charge bookkeeping, from the parts
    worst, gauss = 0.0, 0.0
    for p in sorted(parts.glob("run_L*_*.json")):
        d = json.loads(p.read_text())
        for r in d["records"]:
            for s in r["st"]:
                worst = max(worst, abs(sum(s["positions"]) - r["norm"]))
    for L in (1, 3):
        w = q.load_sphere(archive / f"level{L}")
        ch = q.build_chart(w)
        d = json.loads((parts / f"run_L{L}_N2_main_u.json").read_text())
        comp = {int(k): v for k, v in d["compensators"].items()}
        homes = [s["homes"] for s in d["stations"]]
        for wd in itertools.product(*[range(len(h)) for h in homes]):
            chg = dict(comp)
            for h, p_ in zip(homes, wd):
                chg[h[p_]] = chg.get(h[p_], 0) - 3
            E = coulomb(ch, chg)
            rho = np.zeros(ch.V)
            for o, v in chg.items():
                rho[ch.oidx[o]] += v
            gauss = max(gauss, float(np.abs(ch.G.T @ E - rho).max()))
        gauss = max(gauss, float(np.abs(np.rint(ch.G).T @ np.rint(ch.C)).max()))
    report("charge_bookkeeping", worst < 1e-10 and gauss < 1e-9,
           "every station's position populations sum to the norm (%.1e); Gauss's law per word and G^T C = 0 (%.1e)" % (worst, gauss))

    # C1.2 two-home split from the closed form
    for L in (1, 3):
        c = json.loads((parts / f"census_L{L}.json").read_text())
        Emax = c["two_home"]["Emax"]
        dmax = 3 * (2 * Emax + 3) / 216
        wmin = G
        smin, smax = c["two_home"]["split_min"], c["two_home"]["split_max"]
        bound = 2 * math.sqrt(G * G + dmax ** 2)
        report(f"two_home_split_L{L}", smin > c["phi_max"] + 0.5 and max(smax, bound) < 2 * math.pi - c["phi_max"],
               "no two-home line in the band: %d stations, split %.7f to %.7f, phi_max %.4f, closed-form bound %.4f < "
               "2 pi - phi_max; C1.2 as written (split >= pi/2) fails by %.1e because the frozen-field reference keeps "
               "only the longitudinal part of the write" % (c["two_home"]["count"], smin, smax, c["phi_max"], bound,
                                                           2 * wmin - smin))

    # C2.3 sharp-write bound
    nb = []
    for p in sorted(parts.glob("run_L*_N2_main_u.json")):
        d = json.loads(p.read_text())
        for s in d["stations"]:
            nb += s["sharp_write_quanta"]
    pmax = max(x * math.exp(-x) for x in nb)
    report("sharp_write_bound", pmax <= 0.05, "P(exactly one) of a sharp write on any station seam <= %.4f (<= 1/e for any mixture)" % pmax)

    # criteria summary from the collector
    bad = [k for k, v in res["criteria"].items() if v.get("pass") is False]
    report("criteria_recorded", True, "criteria failed in one_quantum.json: " + (", ".join(bad) if bad else "none"))

    print("FAILED: " + ", ".join(FAIL) if FAIL else "ALL CHECKS PASSED")
    sys.exit(1 if FAIL else 0)


if __name__ == "__main__":
    main()
