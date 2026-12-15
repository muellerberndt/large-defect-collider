"""A and B: S_B(n), pre-cone dependence, arrival."""
import sys, time, json, numpy as np
from achart import Sphere
from afock import Field
from arun import Run
sph = Sphere(sys.argv[1]); N = int(sys.argv[2]); T = int(sys.argv[3])
B = tuple(int(x) for x in sys.argv[4].split(","))
mode = sys.argv[5] if len(sys.argv) > 5 else "global"
tag = sys.argv[6] if len(sys.argv) > 6 else "main"
w, U, c = sph.modes()
f = Field(w, c, N)
out = {}
for prepA in ("u", "l"):
    r = Run(sph, f, [(3, 0, 4), B], layer_mode=mode)
    psi = r.prepare([prepA, "l"])
    rows = []
    t0 = time.time()
    for n in range(T + 1):
        if n:
            psi = r.step(psi, n - 1)
        o = r.read(psi, n)
        rows.append(dict(n=n, levA=o["lev0"], levB=o["lev1"], posB=o["pos1"], rhoB=np.array(o["rho1"]).tolist() if False else None, q=o["quanta"], norm=o["norm"],
                         rhoB_re=np.real(o["rho1"]).tolist(), rhoB_im=np.imag(o["rho1"]).tolist()))
    out[prepA] = rows
    print(prepA, "time %.1f" % (time.time() - t0), "comps", r.comps, "lines", [L["line_ul"] / 2 for L in r.levels], "layers", r.cfg.layers, flush=True)
S = np.array([out["u"][n]["levB"]["u"] - out["l"][n]["levB"]["u"] for n in range(T + 1)])
DB = []
for n in range(T + 1):
    a, b = out["u"][n], out["l"][n]
    d = [abs(a["levB"][k] - b["levB"][k]) for k in a["levB"]]
    d += [abs(x - y) for x, y in zip(a["posB"], b["posB"])]
    d += [abs(complex(x1, y1) - complex(x2, y2)) for r1, i1, r2, i2 in zip(a["rhoB_re"], a["rhoB_im"], b["rhoB_re"], b["rhoB_im"]) for x1, y1, x2, y2 in zip(r1, i1, r2, i2)]
    DB.append(max(d))
DB = np.array(DB)
npk = int(np.argmax(S))
half = int(np.argmax(S >= S.max() / 2))
print("N", N, "max S_B", S.max(), "at", npk, "n_half", half)
print("Delta_B n=0..8:", ["%.2e" % x for x in DB[:9]])
print("S_B n=0..8:", ["%.2e" % x for x in S[:9]])
print("P_B(u|Au) at peak", out["u"][npk]["levB"], "P_B(u|Al)", out["l"][npk]["levB"])
print("posB at peak u:", np.round(out["u"][npk]["posB"], 4), "l:", np.round(out["l"][npk]["posB"], 4), "max pos diff over run", max(max(abs(x - y) for x, y in zip(out["u"][n]["posB"], out["l"][n]["posB"])) for n in range(T + 1)))
print("norm at end", out["u"][-1]["norm"])
json.dump(dict(S=S.tolist(), DB=DB.tolist(), u=out["u"], l=out["l"]), open(f"pair_{tag}_N{N}.json", "w"))
