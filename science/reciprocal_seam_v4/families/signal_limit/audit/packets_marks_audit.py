"""Independent audit: (a) one neutral stock under two alternating layers of the released contact, group speed;
(b) lowest eigenvalue of the face operator on fully enrolled spheres against the continuum sphere value;
(c) DC = 0 and C^T D^T = 0 on the registered and full charts of Levels 1, 3, 4.

usage: python -B packets_marks_audit.py OBSERVATIONS OUT.json
"""
import sys, json
import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as spla
import fronts_audit as fa

out = {}
# (a) walk: contact on one stock = exp(-i g (I - S)) on span{|a>,|b>}
for g in (np.pi / 4, np.pi / 6, np.pi / 3):
    N = 512
    def layer(off):
        U = np.zeros((N, N), complex)
        for j in range(off, N + off, 2):
            a, b = j % N, (j + 1) % N
            blk = np.exp(-1j * g) * np.array([[np.cos(g), 1j * np.sin(g)], [1j * np.sin(g), np.cos(g)]])
            U[np.ix_([a, b], [a, b])] = blk
        return U
    U = layer(1) @ layer(0)
    # unit cell of two homes: Bloch momentum q per two contacts; numerical eigenphases
    ev = np.linalg.eigvals(U)
    Om = np.angle(ev * np.exp(2j * g))       # remove global phase e^{-2ig}
    # formula: cos Om = cos^2 g - sin^2 g cos 2k, k per contact in [0, pi)
    ks = np.pi * np.arange(N // 2) / (N // 2)
    pred = np.arccos(np.clip(np.cos(g) ** 2 - np.sin(g) ** 2 * np.cos(2 * ks), -1, 1))
    pred_all = np.sort(np.concatenate([pred, -pred]))
    err = np.max(np.abs(np.sort(Om) - pred_all))
    kk = np.linspace(1e-6, np.pi - 1e-6, 200001)
    Omk = np.arccos(np.clip(np.cos(g) ** 2 - np.sin(g) ** 2 * np.cos(2 * kk), -1, 1))
    vg = np.abs(np.gradient(Omk, kk)) / 2.0     # per count (period = 2 counts), contacts per count
    out[f'walk_g={g:.4f}'] = dict(max_eigenphase_error=float(err), max_group_speed=float(vg.max()), sin_g=float(np.sin(g)))
# conversions
c_l = 1 / 3 * np.sqrt(1.5) * np.sqrt(3)       # c = h sqrt(3/2) Delta, Delta = sqrt(3) l
out['c_in_contact_lengths'] = c_l
out['stock_over_c_zigzag'] = np.sin(np.pi / 4) * np.sqrt(3) / 2 / c_l
out['stock_over_c_armchair'] = np.sin(np.pi / 4) * 0.75 / c_l
for arch in (0.513, 0.522):
    out[f'stock_over_archived_c_{arch}_zigzag'] = np.sin(np.pi / 4) * np.sqrt(3) / 2 / (arch * np.sqrt(3))
out['exchange_strict_front_over_c_zigzag'] = 1 * np.sqrt(3) / 2 / c_l

# (b), (c)
obs = sys.argv[1]
for L in (1, 3, 4):
    path = f'{obs}/level{L}/level{L}-seed2026120113.npz'
    nb, rv, dec, fr = fa.load(path)
    for full in (False, True):
        G = fa.build(nb, rv, dec, full)
        C = G['C'].astype(float)
        S, F = C.shape
        n = G['n']
        # D: owners x seams, outward from tail (low owner)
        r, c, v = [], [], []
        for k, (i, j, s, a) in enumerate(G['seams']):
            r += [i, j]; c += [k, k]; v += [1, -1]
        D = sp.csr_matrix((v, (r, c)), shape=(n, S))
        DC = (D @ G['C']).tocoo()
        A = G['mcorners'] / 6.0
        M = sp.diags(A ** -0.5) @ (C.T @ C) @ sp.diags(A ** -0.5)
        if F <= 3000:
            w = np.sort(np.linalg.eigvalsh(M.toarray()))
        nz = w[w > 1e-9]
        lam1 = nz[0]
        tot_area = A.sum()
        cont = 8 * np.sqrt(3) * np.pi * F / (2 * tot_area) * 1.0  # lambda1*F if area per face in hexagon units = tot_area/F
        out[f'L{L}_{"full" if full else "registered"}'] = dict(
            faces=int(F), seams=int(S), DC_max_abs=float(np.abs(DC.data).max()) if DC.nnz else 0.0,
            zero_eigenvalues=int((w <= 1e-9).sum()), lambda1=float(lam1), lambda1_times_faces=float(lam1 * F),
            lowest_eight=[float(x) for x in nz[:8]], total_area_hexagon_units=float(tot_area),
            continuum_lambda1_times_faces=float(8 * np.sqrt(3) * np.pi * F / tot_area))
out['continuum_constant_8sqrt3pi'] = 8 * np.sqrt(3) * np.pi
json.dump(out, open(sys.argv[2], 'w'), indent=1)
print(json.dumps(out, indent=1))
