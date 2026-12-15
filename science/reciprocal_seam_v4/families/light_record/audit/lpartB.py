"""Argument B: in-sheet power ratio of a 3D free wave, and the 2+1D conserved-current analogue (c = 1)."""
import json, sys
import numpy as np

rng = np.random.default_rng(7)
res = {"sheet": [], "current": []}
for _ in range(5):
    w = 1.0
    k = rng.uniform(0, 1)                    # in-sheet wavenumber, w > k
    kz = np.sqrt(w ** 2 - k ** 2)
    K = np.array([k, 0, kz]); Kh = K / w
    te = np.array([0, 1.0, 0])               # across k in the sheet
    tm = np.cross(te, Kh)                    # unit, transverse to K
    along_tm, across_te = tm[0] ** 2, te[1] ** 2
    res["sheet"].append(dict(ck_over_w=k, along_over_across=along_tm / across_te, predicted=1 - k ** 2))
# 2+1D: <j_mu j_nu> = (p^2 g - p p) Pi, g = diag(1,-1,-1), p = (w, k, 0)
for _ in range(5):
    w, k = 1.0, rng.uniform(0, 1)
    p = np.array([w, k, 0.0]); g = np.diag([1.0, -1, -1]); p_lo = g @ p
    p2 = p @ g @ p
    Pi = p2 * g - np.outer(p_lo, p_lo)       # lower-index correlator up to Pi(p^2)
    rho, jL, jT = abs(Pi[0, 0]), abs(Pi[1, 1]), abs(Pi[2, 2])
    # fields driven in 2+1D: E_L = rho/k (Gauss), E_T = w j_T / p^2
    EL2 = rho / k ** 2; ET2 = w ** 2 * jT / p2 ** 2
    res["current"].append(dict(ck_over_w=k, rho_over_jT=rho / jT, predicted_rho_over_jT=k ** 2 / (w ** 2 - k ** 2),
                               jT_over_jL=jT / jL, EL_over_ET=EL2 / ET2, one_minus=1 - k ** 2))
json.dump(res, open(sys.argv[1], "w"), indent=1)
for r in res["sheet"]:
    print("sheet  ck/w %.3f  along/across %.6f  1-(ck/w)^2 %.6f" % (r["ck_over_w"], r["along_over_across"], r["predicted"]))
for r in res["current"]:
    print("2+1D   ck/w %.3f  rho/jT %.6f (k^2/(w^2-k^2) %.6f)  jT/jL %.6f  E_L^2/E_T^2 %.6f  1-(ck/w)^2 %.6f" % (
        r["ck_over_w"], r["rho_over_jT"], r["predicted_rho_over_jT"], r["jT_over_jL"], r["EL_over_ET"], r["one_minus"]))
