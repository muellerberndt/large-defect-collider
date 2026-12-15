"""Argument A on the smallest chart with a closed face: a triangle of three owners on the sphere
(three seams, two faces: inside f1 and outside f2).  Grid in the one circulation coordinate a,
E = E_L(word) + a (1,1,1), Phi_1 = -Phi_2 = P = -i kappa d/da (central flux zero).
Matter: one lower (-3) and two vacancies, uniform background +1.  h=1/3, kappa=18, g=pi/4.
"""
import json, sys
import numpy as np
from scipy.linalg import expm

h, kap, g = 1 / 3, 18.0, np.pi / 4
beta = h / (2 * kap)
A1, A2 = 1.0, 5 / 6
ends = [(0, 1), (1, 2), (2, 0)]
D = np.zeros((3, 3))
for k, (a, b) in enumerate(ends):
    D[a, k] += 1; D[b, k] -= 1
C = np.array([[1, -1], [1, -1], [1, -1.0]])
assert np.abs(D @ C).max() == 0
Dp = np.linalg.pinv(D)


def EL(word):           # word = home of the lower
    r = np.ones(3); r[word] = -3 + 1
    return Dp @ r


M, Lg = 256, 32.0          # da = 1/4: the write Delta/3 = 1 is four grid points
a = np.linspace(-Lg, Lg, M, endpoint=False); da = a[1] - a[0]
k = 2 * np.pi * np.fft.fftfreq(M, d=da)
F = np.fft.fft(np.eye(M), axis=0); Fi = np.fft.ifft(np.eye(M), axis=0)
P = (Fi @ np.diag(kap * k) @ F)                  # P = -i kappa d/da
I3 = np.eye(3); IM = np.eye(M)
dim = 3 * M
Esq = np.concatenate([((EL(w)[None, :] + a[:, None]) ** 2).sum(1) for w in range(3)])
Ee = [np.concatenate([EL(w)[e] + a for w in range(3)]) for e in range(3)]
El = np.diag(np.exp(-1j * beta * Esq))
Phi1 = np.kron(I3, P); Phi2 = -Phi1
Mag = np.kron(I3, Fi @ np.diag(np.exp(-1j * beta * (kap * k) ** 2 * (1 / A1 + 1 / A2))) @ F)


def shift(d):
    return Fi @ np.diag(np.exp(-1j * k * d)) @ F     # psi(a) -> psi(a - d): moves weight to a + d


def S_op(e):
    """Registered exchange on seam e: swap the lower across e, write Delta on E_e at fixed flux.
    In the coordinates: word w -> w', a -> a + Delta/3 (transverse part of Delta e_e)."""
    x, y = ends[e]
    S = np.zeros((dim, dim), complex)
    for w in range(3):
        if w not in (x, y):
            S[w * M:(w + 1) * M, w * M:(w + 1) * M] = IM       # equal labels: identity
            continue
        w2 = y if w == x else x
        Dl = 3 if w == x else -3
        # check the split: E_L(w2) + (a + Dl/3) = E_L(w) + a + Dl e_e
        assert np.allclose(EL(w2) + Dl / 3, EL(w) + Dl * np.eye(3)[e])
        S[w2 * M:(w2 + 1) * M, w * M:(w + 1) * M] = shift(Dl / 3)
    return S


S = [S_op(e) for e in range(3)]


def Cfac(e, chi, extra=None):
    Hm = beta * np.diag(Ee[e] ** 2) + g * chi * (np.eye(dim) - S[e])
    U = expm(-1j * Hm)
    return U if extra is None else extra @ U


def nc(X, Y, loc=False):
    if not loc:
        return np.abs(X @ Y - Y @ X).max()
    # on states localized away from the periodic wrap: vacuum-like Gaussians on every word
    G0 = np.exp(-a ** 2 / (2 * 3.0 ** 2)); G0 /= np.linalg.norm(G0)
    vs = [np.concatenate([G0 if w == ww else 0 * G0 for w in range(3)]) for ww in range(3)]
    return max(np.linalg.norm(X @ (Y @ v) - Y @ (X @ v)) for v in vs)


res = {}
B = np.linalg.inv(El) @ Mag @ El
res["comm_Mag_Phi1"] = float(nc(Mag, Phi1))
res["comm_Elinv_Mag_El_Phi1"] = float(nc(B, Phi1))
res["comm_Elinv_Mag_El_Phi1_rel"] = float(nc(B, Phi1) / np.abs(Phi1).max())
res["El_Mag_vs_Mag_El"] = float(np.abs(El @ Mag - Mag @ El).max())
# product of the idle contact factors equals El
res["prod_idle_C_minus_El"] = float(np.abs(Cfac(0, 0) @ Cfac(1, 0) @ Cfac(2, 0) - El).max())
# exchange is an involution, Hermitian, and commutes with E on the other seams
res["S2_minus_I"] = float(max(np.abs(Sx @ Sx - np.eye(dim)).max() for Sx in S))
res["S_commutes_E_other_on_localized_states"] = float(max(nc(S[e], np.diag(Ee[s]), True) for e in range(3) for s in range(3) if s != e))
res["S_vs_E_own_on_localized_states"] = float(max(nc(S[e], np.diag(Ee[e]), True) for e in range(3)))
res["S_commutes_Phi"] = float(max(nc(Sx, Phi1) for Sx in S))
# moving the lower around the face: S2 S1 S0 restricted, equals exp(-i Delta Phi_1/kappa) on the circulation
loop = S[2] @ S[1] @ S[0]
res["loop_vs_flux_phase"] = float(np.abs(loop[0:M, 0:M] - Fi @ np.diag(np.exp(-1j * k * 3)) @ F).max())

# readings: lower at home 1 after n counts, layers e0 then e1 (e2 idle), start lower at 0, field vacuum
def vac():
    """Ground state of the step's conserved form on the circulation: 3a^2 + s P^2 - 3 h s (aP+Pa)/2, s = 1/A1+1/A2."""
    sA = 1 / A1 + 1 / A2
    Hq = 3 * np.diag(a ** 2) + sA * (P @ P) - 1.5 * h * sA * (np.diag(a) @ P + P @ np.diag(a))
    ev, V = np.linalg.eigh((Hq + Hq.conj().T) / 2)
    # invariance check under the matter-held step on one word
    U1 = (Mag @ El)[0:M, 0:M]
    v = V[:, 0]
    res["vacuum_invariance"] = float(1 - abs(np.vdot(v, U1 @ v)))
    return v


def run(step_list, T=12):
    v = np.zeros(dim, complex); v[0:M] = vac()
    out = []
    for n in range(T):
        v = step_list[n % len(step_list)] @ v
        out.append([float(np.sum(abs(v[w * M:(w + 1) * M]) ** 2)) for w in range(3)])
    return np.array(out)


joint = [Mag @ Cfac(2, 0) @ Cfac(1, 0) @ Cfac(0, 1), Mag @ Cfac(2, 0) @ Cfac(1, 1) @ Cfac(0, 0)]
faces_first = [Cfac(2, 0) @ Cfac(1, 0) @ Cfac(0, 1) @ Mag, Cfac(2, 0) @ Cfac(1, 1) @ Cfac(0, 0) @ Mag]
eps = 0.05
fluxphase = expm(1j * eps * Phi1)       # a contact factor with a neighbouring-face flux phase when active
alt_b = [Mag @ Cfac(2, 0) @ Cfac(1, 0) @ Cfac(0, 1, fluxphase), Mag @ Cfac(2, 0) @ Cfac(1, 1, fluxphase) @ Cfac(0, 0)]
phi_home = np.diag(np.concatenate([np.full(M, ph) for ph in (0.0, 0.3, 0.0)]))   # a term per home
homef = expm(-1j * phi_home)
alt_home = [homef @ j for j in joint]
Pj, Pf, Pb, Ph = run(joint), run(faces_first), run(alt_b), run(alt_home)
res["norm_end"] = float(Pj[-1].sum())
res["P_lower_home1_joint"] = Pj[:, 1].round(6).tolist()
res["max_diff_faces_first"] = float(np.abs(Pf - Pj).max())
res["max_diff_flux_phase_in_C_e"] = float(np.abs(Pb - Pj).max())
res["max_diff_home_term"] = float(np.abs(Ph - Pj).max())
# the flux-phase alternative still reduces to both registered operations:
#  no active contact -> Mag El exactly; on a tree there is no non-central flux (phase only).
res["alt_b_idle_equals_op1"] = float(np.abs(Mag @ Cfac(2, 0) @ Cfac(1, 0) @ Cfac(0, 0) - Mag @ El).max())
res["alt_b_commutator_E_other_localized"] = float(nc(Cfac(0, 1, fluxphase), np.diag(Ee[1]), True))
res["C_e_commutator_E_other_localized"] = float(nc(Cfac(0, 1), np.diag(Ee[1]), True))
json.dump(res, open(sys.argv[1], "w"), indent=1)
for kk, vv in res.items():
    print(kk, vv)
