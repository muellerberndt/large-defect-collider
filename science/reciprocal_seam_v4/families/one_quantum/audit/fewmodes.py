"""How much of the Level 1 emission and transfer does one standing mode carry? Keep only k modes nearest the line."""
import sys, json, numpy as np
from achart import Sphere
from afock import Field
from arun import Run
sph = Sphere(sys.argv[1]); N = int(sys.argv[2])
w, U, c = sph.modes()
phi = 2 * np.arcsin(np.sqrt(w) / 6)
A = (3, 0, 4); B = (48, 52, 55)
sets = {"one (.395)": [int(np.argmin(abs(phi - .3949)))],
        "two (.395,.366)": [int(np.argmin(abs(phi - .3949))), int(np.argmin(abs(phi - .3660)))],
        "three lowest+.463": [int(np.argmin(abs(phi - x))) for x in (.3949, .3660, .4633)],
        "all 26": list(range(len(w)))}
out = {}
for name, js in sets.items():
    f = Field(w[js], c[:, js], N)
    res = {}
    for pa in ("u", "l"):
        r = Run(sph, f, [A, B])
        psi = r.prepare([pa, "l"])
        rows = []
        for n in range(201):
            if n:
                psi = r.step(psi, n - 1)
            if n in (54, 93) or n % 10 == 0:
                o = r.read(psi, n)
                rows.append((n, o["lev0"]["l"], o["lev1"]["u"], o["quanta"]))
        res[pa] = rows
    S = [(a[0], a[2] - b[2]) for a, b in zip(res["u"], res["l"])]
    PlA = [(a[0], a[1]) for a in res["u"]]
    nmax, smax = max(S, key=lambda x: x[1])
    pl54 = dict(PlA)[54]
    out[name] = dict(PlA54=pl54, maxS=smax, at=nmax)
    print("%-18s P_A(l|u) at 54 %.3f   largest S_B %.3f at %d" % (name, pl54, smax, nmax), flush=True)
json.dump(out, open(f"fewmodes_N{N}.json", "w"))
