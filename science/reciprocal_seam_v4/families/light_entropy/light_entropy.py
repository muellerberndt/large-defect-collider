"""Entropy of one contact under light, on the declared face step of reciprocal_seam_v4.

Run: python light_entropy.py CHART_DIR ARCHIVE_DIR OUTPUT.json
CHART_DIR holds chart.py and photon_field.py of families/photon_field. Method and criteria: METHOD.md.
Level 1: calculations on the field of prepared copies. No home holds a circulation, so no value here is a reading of a home.
Vacuum, quantization, alignment, the pair of variables and the one-quantum preparation are declared or supplied.
"""
from hashlib import sha256
import json
from pathlib import Path
import sys

import numpy as np
import scipy.linalg as sl

H, KAPPA, M2 = 1 / 3, 18.0, 0.36
RINGS, COUNTS = 10, 40


class Field:
    """Normal modes of the step on one patch, in units where [x, p] = i (readings divided by sqrt(kappa))."""

    def __init__(self, C, A, m2=0.0):
        self.C, self.A = np.asarray(C, float), np.asarray(A, float)
        K = self.C.T @ self.C
        r = np.sqrt(self.A)
        lam, V = np.linalg.eigh(K / np.outer(r, r))
        self.lam = lam + m2
        self.stiff = K + m2 * np.diag(self.A)
        assert self.lam.min() > 0 and H * H * self.lam.max() < 4
        self.Om = np.arccos(1 - H * H * self.lam / 2)
        om = np.sqrt(self.lam - (H * self.lam) ** 2 / 4)
        uX = np.sqrt(self.lam / (2 * om)) + 0j
        uP = uX * (-H / 2 + 1j * om / self.lam)
        self.uX, self.uP = uX, uP
        self.chi = (V / r[:, None]) * (1j * uP.conj())        # coefficient of a_k in chi_f
        self.phi = (V * r[:, None]) * (-1j * uX.conj())       # coefficient of a_k in Phi_f
        self.X_of_chi = (V * r[:, None]).T                    # X_k = sum_f V_fk sqrt(A_f) chi_f

    def write(self, E0):
        """Amplitudes <a_k> right after electric readings change by E0 (thirds of e), and the static part."""
        chi0 = np.linalg.solve(self.stiff, self.C.T @ E0)
        return self.uX * (self.X_of_chi @ chi0) / np.sqrt(KAPPA), E0 - self.C @ chi0

    def contact(self, t):
        """The contact's electric reading and half the circulation difference across it: one canonical pair."""
        c = self.C[t]
        assert np.sum(c * c) == 2
        return np.array([c @ self.chi, 0.5 * c @ self.phi])

    def disc(self, faces):
        """Differences of the two readings within a set of faces: len(faces) - 1 canonical pairs."""
        n = len(faces)
        U = np.linalg.svd(np.eye(n) - np.full((n, n), 1 / n))[0][:, :n - 1]
        return np.vstack([U.T @ self.chi[faces], U.T @ self.phi[faces]])


def omega(n):
    return np.block([[np.zeros((n, n)), np.eye(n)], [-np.eye(n), np.zeros((n, n))]])


def williamson(s):
    """s = S diag(nu/2, nu/2) S^T with S symplectic (x..., p... order)."""
    n = len(s) // 2
    root = np.real(sl.sqrtm(s))
    ir = np.linalg.inv(root)
    T, Q = sl.schur(ir @ omega(n) @ ir, output="real")
    order_x, order_p, nu = [], [], []
    for j in range(n):
        v = T[2 * j, 2 * j + 1]
        a, b = (2 * j, 2 * j + 1) if v > 0 else (2 * j + 1, 2 * j)
        order_x.append(a), order_p.append(b), nu.append(2 / abs(v))
    nu = np.array(nu)
    S = root @ Q[:, order_x + order_p] * np.sqrt(2 / np.r_[nu, nu])[None, :]
    assert np.allclose(S @ omega(n) @ S.T, omega(n), atol=1e-7), "symplectic"
    return S, nu


def s_of(nu):
    n = np.maximum((np.asarray(nu) - 1) / 2, 0)
    return float(np.sum((n + 1) * np.log1p(n) - np.where(n > 0, n * np.log(np.where(n > 0, n, 1)), 0)))


def vn(rho):
    w = np.linalg.eigvalsh((rho + rho.conj().T) / 2)
    w = w[w > 1e-300]
    return float(-np.sum(w * np.log(w)))


class Contact:
    """Exact states of the one canonical pair that the two holders of a contact read."""

    def __init__(self, c, cut=160):
        self.c = c
        W = c @ c.conj().T
        self.W, s = W, W.real
        self.S, nu = williamson(s)
        self.nu = float(nu[0])
        self.n = (self.nu - 1) / 2
        q = self.n / (1 + self.n)
        self.beta = -np.log(q)
        k = np.arange(cut)
        self.rho = np.diag(q ** k * (1 - q))
        self.b = np.diag(np.sqrt(k[1:]), 1)
        self.Si = np.linalg.inv(self.S)
        self.s0 = vn(self.rho)

    def displaced(self, d):
        x, p = self.Si @ d
        al = (x + 1j * p) / np.sqrt(2)
        G = al * self.b.T - np.conj(al) * self.b
        D = sl.expm(G)
        return D @ self.rho @ D.conj().T

    def coherent(self, d):
        """dS by density matrix, and dK."""
        h = self.Si @ d
        return vn(self.displaced(d)) - self.s0, float(self.beta * 0.5 * h @ h)

    def mixed_sign(self, d):
        h = self.Si @ d
        return vn((self.displaced(d) + self.displaced(-d)) / 2) - self.s0, float(self.beta * 0.5 * h @ h)

    def quantum(self, m):
        y = self.S.T @ np.linalg.solve(self.W, m)
        Z = (y[0] - 1j * y[1]) / np.sqrt(2) * self.b + (y[0] + 1j * y[1]) / np.sqrt(2) * self.b.T
        r = float(np.real(m.conj() @ np.linalg.solve(self.W, m)))
        rho = Z @ self.rho @ Z.conj().T + (1 - r) * self.rho
        assert abs(np.trace(rho) - 1) < 1e-8, "trace"
        h = self.Si @ m
        return vn(rho) - self.s0, float(self.beta * np.sum(np.abs(h) ** 2)), r


class Renyi:
    """Change of the second Renyi entropy of a set of readings for one quantum, and the share r it sees."""

    def __init__(self, c):
        W = c @ c.conj().T
        self.S, self.nu = williamson(W.real)
        self.pinv = np.linalg.pinv(W, rcond=1e-9, hermitian=True)
        self.q = np.clip((self.nu - 1) / (self.nu + 1), 0, None)

    def __call__(self, m):
        q, n = self.q, len(self.q)
        u = self.pinv @ m
        y = self.S.T @ u
        A, B = (y[:n] - 1j * y[n:]) / np.sqrt(2), (y[:n] + 1j * y[n:]) / np.sqrt(2)
        r = float(np.real(m.conj() @ u))
        g = 1 / (1 - q * q)
        X = np.sum((np.abs(A) ** 2 * q * q + np.abs(B) ** 2) * g)
        Y = np.sum(2 * A * B * q * g)
        T = np.sum((np.abs(A) ** 2 + np.abs(B) ** 2) * q * g)
        ratio = (1 - r) ** 2 + 2 * (1 - r) * T + X * X + abs(Y) ** 2 + T * T
        return float(-np.log(ratio)), r


def study(name, patch, listeners, rows):
    C, A = patch.C.toarray(), patch.A
    E0 = np.zeros(C.shape[0])
    E0[patch.src] = patch.src_sign
    full = np.where((C != 0).sum(1) == 2)[0]
    out = dict(source=name, faces=int(C.shape[1]), contacts=int(C.shape[0]), fields={})
    for label, m2 in (("declared", 0.0), ("with a supplied rest frequency", M2)):
        f = Field(C, A, m2)
        al, static = f.write(E0)
        norm = float(np.sum(np.abs(al) ** 2))
        beta = al / np.sqrt(norm)
        phases = np.exp(-1j * np.outer(np.arange(COUNTS + 1), f.Om))
        res = dict(lowest_frequency=float(f.Om.min()), highest_frequency=float(f.Om.max()), mean_quanta_of_write_1=norm)
        table = []
        for who, t in listeners:
            st = Contact(f.contact(t))
            m = phases * beta @ st.c.T                       # m[n, i] = <0|z_i|1 quantum at count n>
            d = 2 * np.sqrt(norm) * m.real
            coh = np.array([st.coherent(x) for x in d])
            big = st.coherent(18 * d[np.argmax(coh[:, 1])])
            mix = np.array([st.mixed_sign(18 * x) for x in d])
            one = np.array([st.quantum(x) for x in m])
            rest = np.array([static[t] / np.sqrt(KAPPA), 0.0])
            rs = st.coherent(rest)
            table.append(dict(
                listener=who, vacuum_entropy=s_of([st.nu]), truncation=abs(st.s0 - s_of([st.nu])),
                pulse_dS_max=float(np.abs(coh[:, 0]).max()), pulse_dK_max=float(coh[:, 1].max()), pulse_dK_count=int(coh[:, 1].argmax()),
                pulse_18_dS=big[0], pulse_18_dK=big[1],
                unknown_sign_18_dS_max=float(mix[:, 0].max()), unknown_sign_18_dS_count=int(mix[:, 0].argmax()),
                quantum_dS_max=float(one[:, 0].max()), quantum_dS_min=float(one[:, 0].min()), quantum_dK_max=float(one[:, 1].max()),
                quantum_share_max=float(one[:, 2].max()),
                resting_charge_dS=rs[0], resting_charge_dK=rs[1],
                thermal_dS=s_of([st.nu * 1.2]) - s_of([st.nu])))
        res["listeners"] = table
        # discs around the listener: second Renyi change of one quantum
        t0 = listeners[0][1]
        f0 = np.nonzero(C[t0])[0]
        adj = (np.abs(C).T @ np.abs(C)) > 0
        ring = np.full(C.shape[1], -1)
        ring[f0] = 0
        while (ring < 0).any():
            k = ring.max()
            new = adj[ring == k].any(0) & (ring < 0)
            ring[new] = k + 1
        discs = []
        for k in range(0, ring.max() + 1):
            faces = np.nonzero(ring <= k)[0]
            whole = len(faces) == C.shape[1]
            if whole:
                c = np.vstack([f.chi, f.phi])
            else:
                c = f.disc(faces)
            R2 = Renyi(c)
            vals = [R2(phases[n] * beta @ c.T) for n in range(0, COUNTS + 1, 4)]
            j = int(np.argmax([v[0] for v in vals]))
            binary = [-np.log(v[1] ** 2 + (1 - v[1]) ** 2) for v in vals]
            discs.append(dict(rings=int(k), faces=int(len(faces)), dS2_max=vals[j][0], count=4 * j, share_there=vals[j][1],
                              binary_rule_there=float(binary[j]), whole=bool(whole),
                              largest_departure_from_binary=float(max(abs(a[0] - b) for a, b in zip(vals, binary)))))
        res["discs_one_quantum"] = discs
        # wrong vacuum: covariance doubled
        c = np.vstack([f.chi, f.phi])
        W = c @ c.conj().T
        nu = williamson(W.real)[1]
        res["wrong_vacuum_entropy"], res["right_vacuum_entropy"] = s_of(2 * nu), s_of(nu)
        # a second write on the same contact n counts later, same or opposite sign
        w = np.abs(al) ** 2
        res["second_write_quanta"] = dict(
            same=[float(np.sum(w * np.abs(p + 1) ** 2)) for p in phases], opposite=[float(np.sum(w * np.abs(p - 1) ** 2)) for p in phases])
        out["fields"][label] = res
    # protection: charge comparison of every home
    run = patch.run_float(E0, COUNTS)
    out["largest_change_of_any_home_sum"] = run["div_change"]
    rows.append(out)


def main():
    chart_dir, archive, output = map(Path, sys.argv[1:4])
    sys.path.insert(0, str(chart_dir))
    import photon_field as pf
    arc = pf.Archive(archive)
    rows = []
    for name in ("S0_signal", "S1_signal"):
        src = pf.SOURCES[name]
        P = pf.Patch(arc, src["seam"], RINGS)
        C = P.C.toarray()
        full = (C != 0).sum(1) == 2
        a, b = (arc.row_of(k) for k in src["receiver"])
        listeners = [("receiver %d-%d" % src["receiver"], P.reading(a, b)[0])]
        f = Field(C, P.A)
        E0 = np.zeros(C.shape[0])
        E0[P.src] = 1
        al, _ = f.write(E0)
        ph = np.exp(-1j * np.outer(np.arange(COUNTS + 1), f.Om))
        for ring in range(1, 9):
            best = None
            for t in np.nonzero(full & (P.seam_ring == ring))[0]:
                c = f.contact(t)
                d = 2 * (ph * al @ c.T).real
                g = np.linalg.inv((c @ c.conj().T).real)
                v = float(np.einsum("ni,ij,nj->n", d, g, d).max())
                if best is None or v > best[0]:
                    best = (v, t)
            listeners.append(("ring %d, contact index %d" % (ring, best[1]), best[1]))
        study(name, P, listeners, rows)
    here = Path(__file__).resolve()
    result = dict(law="reciprocal_seam_v4", level="1", manifest=pf.MANIFEST, rings=RINGS, counts=COUNTS, h="1/3", kappa=18, supplied_face_term=M2,
                  script_sha256=sha256(here.read_bytes()).hexdigest(), sources=rows)
    output.write_text(json.dumps(result, indent=1) + "\n")


if __name__ == "__main__":
    main()
