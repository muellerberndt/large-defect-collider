"""C5: one-contact station alone (52, 55): one-quantum excess of u over l, and its static dressing part."""
import sys, numpy as np
from achart import Sphere
from afock import Field
from arun import Run
sph = Sphere(sys.argv[1]); N = int(sys.argv[2])
w, U, c = sph.modes(); f = Field(w, c, N)
res = {}
for p in ("u", "l"):
    r = Run(sph, f, [(52, 55)])
    psi = r.prepare([p]); rows = []
    for n in range(201):
        if n:
            psi = r.step(psi, n - 1)
        o = r.read(psi, n); rows.append((o["quanta"][1], o["lev0"]["l"], o["pos0"]))
    res[p] = rows
d1 = np.array([a[0] - b[0] for a, b in zip(res["u"], res["l"])])
print("levels split per count", r.levels[0]["line_ul"], "v_u", np.round(abs(r.levels[0]["vec"][:, r.levels[0]["u"]]) ** 2, 3), "v_l", np.round(abs(r.levels[0]["vec"][:, r.levels[0]["l"]]) ** 2, 3))
print("dP1 at 0: %.4f  max dP1 %.4f at %d  mean dP1 over 200 %.4f; max P_l given u %.4f" % (d1[0], d1.max(), d1.argmax(), d1.mean(), max(a[1] for a in res["u"])))
print("pos u at 0", np.round(res["u"][0][2], 3), "pos l at 0", np.round(res["l"][0][2], 3))
