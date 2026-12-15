"""Classical-wave control (own construction).

Coherent field of mean number one in chi, prepared on the vacuum; then the local preparations of B and C (level l)
act on it, so each word's field is T_delta D(chi)|0> = phase * D(chi + gamma_delta)|0>. A is a static lower at its
middle home (its contacts removed). Readings: P_B(u), P_C(u) every count, P(B and C) at n* and at argmax P_B P_C.
chi: 'wave' = one-quantum amplitude of A's u run at n_e projected on A's lower level (normalized); 'mode' = the single
normal mode carrying most of it.
"""
import sys, json, time, numpy as np
from achart import Sphere
from afock import Field
from arun import Run
from runs2_helpers import pick_C

L1 = sys.argv[1]; N = int(sys.argv[2]); T = int(sys.argv[3]); variant = sys.argv[4]
ne, nstar = 54, 93
sph = Sphere(L1); w, U, c = sph.modes()
A = (3, 0, 4); B = (48, 52, 55)
(rA, rB, dl, Ch), _, _ = pick_C(sph, A, B)
fe = Field(w, c, 3)
rt = Run(sph, fe, [A, B, Ch])
ra = Run(sph, fe, [A], comps=rt.comps[:3])
psi = ra.prepare(["u"])
for n in range(ne):
    psi = ra.step(psi, n)
one = np.where(fe.fock.ntot == 1)[0]
L = ra.levels[0]; vl = L["vec"][:, L["l"]]
Vn = np.eye(3, dtype=complex)
for k in range(ne):
    Vn = L["steps"][k % 2] @ Vn
vl = Vn @ vl; vl /= np.linalg.norm(vl)
amp = np.zeros(len(w), complex)
for i in one:
    j = int(np.argmax(fe.fock.occ[i])); amp[j] = sum(np.conj(vl[p]) * psi[p, i] for p in range(3))
chi = amp / np.linalg.norm(amp)
if variant == "mode":
    chi = np.zeros(len(w), complex); chi[int(np.argmax(abs(amp)))] = 1.0
print("A emitted one-quantum weight on its lower level", np.linalg.norm(amp) ** 2, "largest mode share", float(np.max(abs(amp / np.linalg.norm(amp)) ** 2)), flush=True)

f = Field(w, c, N)
r = Run(sph, f, [A, B, Ch], comps=rt.comps)
r.cfg.layers = [[(si, e) for si, e in Lr if si != 0] for Lr in r.cfg.layers]
e3 = np.zeros(3, complex); e3[1] = 1.0
r.prepare([e3, "l", "l"])            # sets r.vprep
vs = r.vprep
psi = np.zeros((r.nw, f.fock.dim), complex)
for k, wd in enumerate(r.cfg.words):
    a = np.prod([vs[si][p] for si, p in enumerate(wd)])
    if abs(a) < 1e-15:
        continue
    delta = sum(r.delta_of(si, p) for si, p in enumerate(wd))
    gam = f.gamma(delta)
    ph = np.exp((np.sum(gam * np.conj(chi)) - np.sum(np.conj(gam) * chi)) / 2)
    beta = chi + gam
    Gd = f.fock.lower(np.conj(beta)).getH().tocsr()
    v = np.zeros(f.fock.dim, complex); v[0] = 1
    v = f.exp_low(Gd, v[None, :], 1.0)[0] * np.exp(-np.sum(abs(beta) ** 2) / 2)
    psi[k] = a * ph * v
print("norm of truncated preparation", np.sum(abs(psi) ** 2), "mean quanta", float(np.sum(np.sum(abs(psi) ** 2, 0) * f.fock.ntot)) / np.sum(abs(psi) ** 2), flush=True)
psi /= np.linalg.norm(psi)
rows = []; states = {}
t0 = time.time()
for n in range(T + 1):
    if n:
        psi = r.step(psi, n - 1)
    pB = r.joint_levels(psi, n, [1], ["u"]); pC = r.joint_levels(psi, n, [2], ["u"])
    rows.append(dict(n=n, PB=pB, PC=pC))
    rows[-1]["PBC"] = r.joint_levels(psi, n, [1, 2], ["u", "u"])
    states[n] = None
nb = int(np.argmax([x["PB"] * x["PC"] for x in rows]))
print("argmax P_B P_C at", nb, rows[nb], "g %.3f" % (rows[nb]["PBC"] / (rows[nb]["PB"] * rows[nb]["PC"])), "time %.0f" % (time.time() - t0), flush=True)
# rerun to nb for the joint reading
psi2 = None
json.dump(dict(rows=rows, nb=nb, variant=variant, N=N), open(f"classical_{variant}_N{N}.json", "w"))
x = rows[nstar]
print("at n*", nstar, "PB %.4f PC %.4f PBC %.5f g %.3f" % (x["PB"], x["PC"], x["PBC"], x["PBC"] / (x["PB"] * x["PC"])), flush=True)
