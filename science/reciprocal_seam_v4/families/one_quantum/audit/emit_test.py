import sys, time, json, numpy as np
from achart import Sphere
from afock import Field
from arun import Run
sph = Sphere(sys.argv[1]); N = int(sys.argv[2]); T = int(sys.argv[3])
w, U, c = sph.modes()
f = Field(w, c, N)
res = {}
for prep in ("u", "l"):
    r = Run(sph, f, [(3, 0, 4)])
    psi = r.prepare([prep])
    rows = []
    t0 = time.time()
    for n in range(T + 1):
        if n:
            psi = r.step(psi, n - 1)
        o = r.read(psi, n)
        rows.append(dict(n=n, lev=o["lev0"], q=o["quanta"], norm=o["norm"], pos=o["pos0"]))
    res[prep] = rows
    print(prep, "time", time.time() - t0, "levels", r.levels[0]["line_ul"], "comps", r.comps)
dl = [res["u"][n]["lev"]["l"] - res["l"][n]["lev"]["l"] for n in range(T + 1)]
ne = int(np.argmax(dl))
q_u, q_l = res["u"][ne]["q"], res["l"][ne]["q"]
print("n_e", ne, "dP_l", dl[ne], "dP1", q_u[1] - q_l[1], "P1|u", q_u[1], "P>=2|u", sum(q_u[2:]), "dP>=2", sum(q_u[2:]) - sum(q_l[2:]), "norm", res["u"][ne]["norm"])
print("P_l|u at ne", res["u"][ne]["lev"], "P_l|l", res["l"][ne]["lev"])
for n in [0, 1, 2, 10, 20, 30, 40, 50, 54, 60, 80, 100, 150, 200]:
    if n <= T:
        print(n, round(dl[n], 4), np.round(res["u"][n]["q"], 4), round(res["u"][n]["norm"], 6))
json.dump(dict(dl=dl, u=res["u"], l=res["l"]), open(f"emit_N{N}.json", "w"), default=lambda x: x.tolist() if hasattr(x, "tolist") else str(x))
