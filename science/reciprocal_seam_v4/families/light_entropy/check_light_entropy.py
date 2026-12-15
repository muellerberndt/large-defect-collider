"""Second calculation of light_entropy.json, with no shared code apart from the chart reader.

Run: python check_light_entropy.py CHART_DIR ARCHIVE_DIR light_entropy.json

Vacuum: complex structure J of the real step matrix S (eigenvectors of S itself, no normal modes of the curl operator),
covariance s = J Omega / 2. One quantum: m = (D - i J D) / (2 sqrt(N)), N = D.s^-1.D / 4, from the displacement D of the write.
Entropy: characteristic function of the contact's pair, transformed to <x|rho|y> on a grid and diagonalised there.
Small chart of three faces: exact wave functions of all three pairs on a position grid, partial trace by quadrature.
"""
import json
from pathlib import Path
import sys

import numpy as np

H, KAPPA = 1 / 3, 18.0
bad = []


def check(ok, text):
    print("PASS " if ok else "FAIL ", text, flush=True)
    if not ok:
        bad.append(text)


def step(C, A, m2):
    """chi' and Phi' of one face step: B' = B - (h/A) C^T E, E' = E + h C B', readings in units of sqrt(kappa)."""
    n = len(A)
    K = C.T @ C + m2 * np.diag(A)
    kick = np.block([[np.eye(n), np.zeros((n, n))], [-H * K, np.eye(n)]])
    move = np.block([[np.eye(n), H * np.diag(1 / A)], [np.zeros((n, n)), np.eye(n)]])
    return move @ kick, K


def structure(S):
    """J with J^2 = -1 commuting with S; the sign makes the covariance positive."""
    w, v = np.linalg.eig(S)
    assert np.max(abs(abs(w) - 1)) < 1e-9
    J = np.real(v @ np.diag(1j * np.sign(w.imag)) @ np.linalg.inv(v))
    n = len(S) // 2
    O = np.block([[np.zeros((n, n)), np.eye(n)], [-np.eye(n), np.zeros((n, n))]])
    s = J @ O / 2
    if np.trace(s) < 0:
        J, s = -J, -s
    return J, (s + s.T) / 2, O, float(np.max(abs(s - s.T)))


def entropy_grid(chi, s, span=9.0, n=900):
    """Entropy of one pair from chi(a, b) = <exp(i (a x + b p))>: <x|rho|y> = (1/2 pi) int da chi(a, x - y) exp(-i a (x + y)/2)."""
    sx, sp = np.sqrt(s[0, 0]), np.sqrt(s[1, 1])
    X = span * sx
    x = np.linspace(-X, X, n)
    dx = x[1] - x[0]
    a = np.linspace(-12 / sx, 12 / sx, 1201)
    da = a[1] - a[0]
    u, b = np.arange(-(n - 1), n), None
    # chi on (a, b) with b = x - y on the grid of differences
    b = u * dx
    table = chi(a[:, None], b[None, :])                                  # (a, b)
    c = x[0] + np.arange(2 * n - 1) * dx / 2                             # (x + y)/2 on the grid of sums
    phase = np.exp(-1j * np.outer(c, a))                                 # (c, a)
    R = phase @ table * da / (2 * np.pi)                                 # (c, b)
    i, j = np.meshgrid(np.arange(n), np.arange(n), indexing="ij")
    rho = R[i + j, i - j + n - 1] * dx
    rho = (rho + rho.conj().T) / 2
    w = np.linalg.eigvalsh(rho)
    tr = w.sum()
    w = w[w > 1e-14]
    return float(-np.sum(w * np.log(w))), float(tr)


def gauss(s, a, b):
    return np.exp(-(s[0, 0] * a * a + 2 * s[0, 1] * a * b + s[1, 1] * b * b) / 2)


def contact(C, t):
    n = C.shape[1]
    T = np.zeros((2, 2 * n))
    T[0, :n], T[1, n:] = C[t], C[t] / 2
    return T


def main():
    chart, archive, stored = sys.argv[1], Path(sys.argv[2]), json.loads(Path(sys.argv[3]).read_text())
    sys.path.insert(0, chart)
    import photon_field as pf
    arc = pf.Archive(archive)
    worst = dict(quantum=0.0, sign=0.0, pulse=0.0, vacuum=0.0, share=0.0, modular=0.0)
    biggest = dict(quantum=0.0, sign=0.0)
    for k, name in enumerate(("S0_signal", "S1_signal")):
        src = pf.SOURCES[name]
        P = pf.Patch(arc, src["seam"], stored["rings"])
        C, A = P.C.toarray().astype(float), np.asarray(P.A, float)
        n = len(A)
        E0 = np.zeros(C.shape[0])
        E0[P.src] = 1
        for label, m2 in (("declared", 0.0), ("with a supplied rest frequency", stored["supplied_face_term"])):
            S, K = step(C, A, m2)
            J, s, O, asym = structure(S)
            check(np.max(abs(S @ s @ S.T - s)) < 1e-9 and np.max(abs(J @ J + np.eye(2 * n))) < 1e-7, f"{name}, {label}: the covariance is unchanged by the step and J^2 = -1")
            D = np.r_[np.linalg.solve(K, C.T @ E0), np.zeros(n)] / np.sqrt(KAPPA)
            N = float(D @ np.linalg.solve(s, D) / 4)
            res = stored["sources"][k]["fields"][label]
            check(abs(N / res["mean_quanta_of_write_1"] - 1) < 1e-7, f"{name}, {label}: mean quanta of a write of 1: {N:.9f}")
            path = [D]
            for _ in range(stored["counts"]):
                path.append(S @ path[-1])
            for row in res["listeners"]:
                t = P.reading(*(arc.row_of(q) for q in src["receiver"]))[0] if row["listener"].startswith("receiver") else int(row["listener"].split()[-1])
                T = contact(C, t)
                s2 = T @ s @ T.T
                S0, tr = entropy_grid(lambda a, b: gauss(s2, a, b) + 0j, s2)
                worst["vacuum"] = max(worst["vacuum"], abs(S0 - row["vacuum_entropy"]), abs(tr - 1))
                # one quantum at every fourth count, the pulse and the unknown sign at the stored count
                best = 0.0
                for c in range(0, stored["counts"] + 1, 1):
                    m = T @ (path[c] - 1j * (J @ path[c])) / (2 * np.sqrt(N))
                    q = float(np.linalg.norm(m))
                    if c % 4 == 0 or q > .9 * best:
                        Sq, _ = entropy_grid(lambda a, b: gauss(s2, a, b) * (1 - abs(a * m[0] + b * m[1]) ** 2) + 0j, s2, n=500)
                        row.setdefault("_q", []).append(Sq - entropy_grid(lambda a, b: gauss(s2, a, b) + 0j, s2, n=500)[0])
                    best = max(best, q)
                got = max(row["_q"])
                worst["quantum"] = max(worst["quantum"], abs(got - row["quantum_dS_max"]))
                d = 18 * (T @ path[row["unknown_sign_18_dS_count"]])
                Sm, _ = entropy_grid(lambda a, b: gauss(s2, a, b) * np.cos(a * d[0] + b * d[1]) + 0j, s2)
                worst["sign"] = max(worst["sign"], abs(Sm - S0 - row["unknown_sign_18_dS_max"]))
                Sp, _ = entropy_grid(lambda a, b: gauss(s2, a, b) * np.exp(1j * (a * d[0] + b * d[1])), s2, span=14.0)
                worst["pulse"] = max(worst["pulse"], abs(Sp - S0))
                nu = 2 * np.sqrt(np.linalg.det(s2))
                beta = np.log((nu + 1) / (nu - 1))
                dk = max(beta * nu / 4 * float((T @ p) @ np.linalg.solve(s2, T @ p)) for p in path)
                worst["modular"] = max(worst["modular"], abs(dk / row["pulse_dK_max"] - 1))
                biggest["quantum"], biggest["sign"] = max(biggest["quantum"], got), max(biggest["sign"], Sm - S0)
    for key, tol, text in (("vacuum", 1e-6, "vacuum entropy of every contact"), ("pulse", 1e-6, "pulse of known sign: no change of the entropy"),
                           ("sign", 1e-6, "pulse of unknown sign: change of the entropy"), ("quantum", 2e-4, "one quantum: largest change of the entropy"),
                           ("modular", 1e-6, "modular charge of the pulse (relative)")):
        check(worst[key] < tol, f"{text}: largest difference from the stored values {worst[key]:.1e}")
    print("largest changes found here: one quantum %.4f, unknown sign %.4f" % (biggest["quantum"], biggest["sign"]))

    # three faces in a row, exact wave functions on a grid of 3 positions
    C = np.array([[1, 0, 0], [-1, 1, 0], [0, -1, 1], [0, 0, -1], [1, 0, 0], [0, 1, 0], [0, 0, 1]], float)
    A = np.ones(3)
    S, K = step(C, A, 0.0)
    J, s, O, _ = structure(S)
    sxx, sxp = s[:3, :3], s[:3, 3:]
    G = np.linalg.inv(2 * sxx) - 1j * np.linalg.inv(sxx) @ sxp                     # psi = exp(-x.G.x / 2)
    L, n = 5.5 * np.sqrt(sxx.max()), 56
    # coordinates u = chi_0 - chi_1, v = (chi_0 + chi_1)/2, w = chi_2; Jacobian one
    g = np.linspace(-L, L, n)
    gu = np.linspace(-2 * L, 2 * L, 2 * n)
    U, V, W = np.meshgrid(gu, g, g, indexing="ij")
    X = np.stack([V + U / 2, V - U / 2, W], -1)
    psi = np.exp(-0.5 * np.einsum("...i,ij,...j->...", X, G, X))
    vol = (gu[1] - gu[0]) * (g[1] - g[0]) ** 2
    psi /= np.sqrt(np.sum(abs(psi) ** 2) * vol)
    D = np.r_[np.linalg.solve(K, C.T @ np.eye(7)[0]), np.zeros(3)] / np.sqrt(KAPPA)
    N = float(D @ np.linalg.solve(s, D) / 4)
    for c in (0, 3, 7):
        p = np.linalg.matrix_power(S, c) @ D
        m = (p - 1j * (J @ p)) / (2 * np.sqrt(N))                                   # <0|z|1>
        # |1> = f.x |0> with <0|x f.x|0> = m_x, so f = sxx^-1 m_x (the vacuum mean of x x is sxx)
        f = np.linalg.solve(sxx, m[:3])
        one = (X @ f) * psi
        check(abs(np.sum(abs(one) ** 2) * vol - 1) < 1e-3, f"three faces, count {c}: the one-quantum wave function has norm {np.sum(abs(one) ** 2) * vol:.5f}")
        out = []
        for q in (psi, one):
            M = q.reshape(2 * n, -1)
            rho = M @ M.conj().T * vol
            w = np.linalg.eigvalsh(rho)
            w = w[w > 1e-14]
            out.append(float(-np.sum(w * np.log(w))))
        T = contact(C, 1)
        T = -T                                                                       # u = chi_0 - chi_1
        s2, m2 = T @ s @ T.T, T @ m
        a0 = entropy_grid(lambda a, b: gauss(s2, a, b) + 0j, s2)[0]
        a1 = entropy_grid(lambda a, b: gauss(s2, a, b) * (1 - abs(a * m2[0] + b * m2[1]) ** 2) + 0j, s2)[0]
        check(abs(out[0] - a0) < 1e-5 and abs(out[1] - a1) < 1e-4, f"three faces, count {c}: exact wave functions {out[1] - out[0]:.6f}, characteristic function {a1 - a0:.6f}")
    print("all checks passed" if not bad else f"{len(bad)} checks failed")
    sys.exit(bool(bad))


if __name__ == "__main__":
    main()
