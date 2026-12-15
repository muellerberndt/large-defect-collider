"""Second route for the light-entropy readings (written before opening light_entropy.py).

Field on the declared chart of the S0 window, faces within R rings of the source contact, exterior frozen. Canonical pairs
(Pi_f, Phi_f) with E_curl = C Pi, Phi = A B, [Pi, Phi] = i kappa, kappa = 18. Step: Phi' = Phi - h K Pi, Pi' = Pi + h A^-1 Phi'
(K = C^T C). Vacuum: every normal mode of the step in its ground state. Contact reading pair (E_s, X_s = (Phi_f1 - Phi_f2)/2).
Entropies of the contact computed in a Fock basis of its Williamson mode (not from symplectic eigenvalue formulas for mixtures).

usage: python -B entropy_audit.py MATERIAL KEY_A KEY_B RECV_A RECV_B R COUNTS OUT.json [m2]
"""
import sys, json
import numpy as np
import scipy.linalg as la
from scipy.special import gammaln
import receiver_audit as ra

kappa = 18.0
h = 1.0 / 3.0


def fock_displace(alpha, nmax):
    a = np.diag(np.sqrt(np.arange(1, nmax)), 1)
    return la.expm(alpha * a.T - np.conj(alpha) * a)


def vn(rho):
    w = np.linalg.eigvalsh((rho + rho.conj().T) / 2)
    w = w[w > 1e-15]
    return float(-(w * np.log(w)).sum())


def main():
    m, ka, kb, rka, rkb, R, T, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), int(sys.argv[6]), int(sys.argv[7]), sys.argv[8]
    m2 = float(sys.argv[9]) if len(sys.argv) > 9 else 0.0
    arc = ra.Arc(m)
    a, b = arc.row_of(ka), arc.row_of(kb)
    G = ra.build(arc, ra.gather(arc, [a, b], 90))
    la_, lb_ = G['loc'][a], G['loc'][b]
    src = [k for k, sm in enumerate(G['seams']) if {sm[0], sm[1]} == {la_, lb_}][0]
    ring, bad = ra.rings(G, src, R)
    assert not bad
    pf, ps, smap, C, corners = ra.patch_ops(G, ring, R)
    C = C.toarray().astype(float)
    S_, F = C.shape
    A = corners / 6.0
    K = C.T @ C
    # generalized eigenproblem K v = lam A v, V^T A V = I
    lam, V = la.eigh(K, np.diag(A))
    res = dict(faces=int(F), contacts=int(S_), lam_min=float(lam.min()))
    # step per mode on (pi, phi): phi' = phi - h lam pi (- h m2 psi for supplied face term: not implemented), pi' = pi + h phi'
    om = np.arccos(1 - h * h * lam / 2)
    res['lowest_frequency'] = float(om.min()); res['highest_frequency'] = float(om.max())
    # invariant form per mode: m = [[1-h^2 lam, h], [-h lam, 1]] on (pi, phi); Q with m^T Q m = Q, det Q = 1
    # Q = [[lam, -h lam/2], [-h lam/2, 1]] (modified energy of the leapfrog), normalised
    covs = []
    for l in lam:
        Q = np.array([[l, -h * l / 2], [-h * l / 2, 1.0]])
        mm = np.array([[1 - h * h * l, h], [-h * l, 1.0]])
        assert np.allclose(mm.T @ Q @ mm, Q, atol=1e-12)
        Q = Q / np.sqrt(np.linalg.det(Q))
        covs.append((kappa / 2) * np.linalg.inv(Q))
    covs = np.array(covs)            # (F,2,2) for (pi_j, phi_j)
    # global covariance blocks: Pi = V pi, Phi = A V phi
    Vp = V; Vf = (A[:, None] * V)
    S_pp = (Vp * covs[:, 0, 0]) @ Vp.T
    S_ff = (Vf * covs[:, 1, 1]) @ Vf.T
    S_pf = (Vp * covs[:, 0, 1]) @ Vf.T
    # receiver contact
    ra_, rb_ = arc.row_of(rka), arc.row_of(rkb)
    lr, lrb = G['loc'][ra_], G['loc'][rb_]
    rs = [k for k, sm in enumerate(G['seams']) if {sm[0], sm[1]} == {lr, lrb}][0]
    q = smap[rs]
    _, _, _, _, f1, f2 = G['seams'][rs]
    fm = -np.ones(len(ring), dtype=int); fm[pf] = np.arange(len(pf))
    c_s = C[q]                                 # E_s = c_s . Pi (curl part)
    x_s = np.zeros(F); x_s[fm[f1]] += 0.5; x_s[fm[f2]] -= 0.5
    assert abs(c_s @ x_s - 1) < 1e-12
    sig = np.array([[c_s @ S_pp @ c_s, c_s @ S_pf @ x_s], [x_s @ S_pf.T @ c_s, x_s @ S_ff @ x_s]])
    nu = np.sqrt(np.linalg.det(sig)) / kappa
    Svac = (nu + .5) * np.log(nu + .5) - (nu - .5) * np.log(nu - .5)
    res['receiver_nu'] = float(nu); res['vacuum_entropy_formula'] = float(Svac)
    # Williamson normal coordinates of the contact: sig = nu*kappa * S S^T
    w, U = np.linalg.eigh(sig)
    # S = sig^{1/2} / sqrt(nu kappa) is symplectic up to rotation for a single mode
    Ssq = U @ np.diag(np.sqrt(w)) @ U.T / np.sqrt(nu * kappa)
    Sinv = np.linalg.inv(Ssq)
    nbar = nu - 0.5
    nmax = 120
    n = np.arange(nmax)
    rho_th = np.diag((nbar ** n) / (nbar + 1) ** (n + 1))
    res['vacuum_entropy_fock'] = vn(rho_th)
    beta = np.log((2 * nu + 1) / (2 * nu - 1))
    Ginv = np.linalg.inv(sig)
    # classical write: unit on source contact; curl part Pi shift = K^-1 C^T e; static part at contact s
    e = np.zeros(S_); e[smap[src]] = 1.0
    dPi = np.linalg.solve(K, C.T @ e)
    static = e - C @ dPi
    Pi = dPi.copy(); Phi = np.zeros(F)
    rows = []
    for t in range(0, T + 1):
        if t > 0:
            Phi = Phi - h * (K @ Pi)
            Pi = Pi + h * (Phi / A)
        d_curl = np.array([c_s @ Pi, x_s @ Phi])
        d_all = d_curl + np.array([static[q], 0.0])
        rec = dict(count=t)
        for name, d in (('pulse', d_all), ('curl', d_curl)):
            for amp in (1.0, 18.0):
                dd = amp * d
                dK = 0.5 * beta * nu * dd @ Ginv @ dd
                r = Sinv @ dd / np.sqrt(kappa)      # (x,p) with [x,p]=i
                alpha = (r[0] + 1j * r[1]) / np.sqrt(2)
                D = fock_displace(alpha, nmax)
                rp = D @ rho_th @ D.conj().T
                Dm = fock_displace(-alpha, nmax)
                rm = Dm @ rho_th @ Dm.conj().T
                rec[f'{name}_{int(amp)}_dK'] = float(dK)
                rec[f'{name}_{int(amp)}_dS_known'] = vn(rp) - vn(rho_th)
                rec[f'{name}_{int(amp)}_dS_unknown_sign'] = vn((rp + rm) / 2) - vn(rho_th)
                rec[f'{name}_{int(amp)}_trace_loss'] = float(1 - np.trace(rp).real)
        rows.append(rec)
    # resting charge: static part only
    d = np.array([static[q], 0.0])
    res['resting_charge_dK'] = float(0.5 * beta * nu * d @ Ginv @ d)
    res['static_at_receiver'] = float(static[q])
    res['rows'] = rows
    best = max(rows, key=lambda r: r['pulse_1_dK'])
    res['pulse_1_dK_max'] = best['pulse_1_dK']; res['pulse_1_dK_max_count'] = best['count']
    res['pulse_1_dS_known_maxabs'] = max(abs(r['pulse_1_dS_known']) for r in rows)
    bu = max(rows, key=lambda r: r['pulse_18_dS_unknown_sign'])
    res['unknown_sign_18_dS_max'] = bu['pulse_18_dS_unknown_sign']; res['unknown_sign_18_count'] = bu['count']
    res['unknown_sign_1_dS_max'] = max(r['pulse_1_dS_unknown_sign'] for r in rows)
    bc = max(rows, key=lambda r: r['curl_1_dK'])
    res['curl_1_dK_max'] = bc['curl_1_dK']; res['curl_1_dK_max_count'] = bc['count']
    res['curl_1_dS_known_maxabs'] = max(abs(r['curl_1_dS_known']) for r in rows)
    bu = max(rows, key=lambda r: r['curl_18_dS_unknown_sign'])
    res['curl_unknown_sign_18_dS_max'] = bu['curl_18_dS_unknown_sign']; res['curl_unknown_sign_18_count'] = bu['count']
    res['curl_18_dK_at_max'] = bu['curl_18_dK']
    json.dump(res, open(out, 'w'), indent=1)
    print(json.dumps({k: v for k, v in res.items() if k != 'rows'}, indent=1))


if __name__ == '__main__':
    main()
