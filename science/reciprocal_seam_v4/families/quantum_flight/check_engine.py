"""The engine of flight.py on the complete Level 1 and 3 spheres, against the engine of the one_quantum family.

    check_engine.py OBSERVATIONS        the folder of that name in release 20261203-electric-seams-v1
"""
import sys
from pathlib import Path
import numpy as np
import scipy.sparse as sp
sys.path.insert(0, str(Path(__file__).resolve().parent))
import flight as fl              # noqa: E402   puts ../one_quantum on the path
import qlight as q               # noqa: E402
import one_quantum as oq         # noqa: E402
obs = sys.argv[1]
for level, N, T, m in ((1, 3, 100, 60), (3, 2, 120, 110)):
    env = oq.environment(obs, level); ch = env["ch"]
    sel = oq.select(env); sel["A_ch"] = ch
    st = oq.stations_for(sel, "main")
    full, comp, lev = oq.build(env, st, N)
    class C: pass
    c = C(); c.C, c.area, c.xy, c.face_xy = sp.csr_matrix(ch.C), ch.area, None, None
    for k in ("priority", "seam_index", "bridge", "G", "V", "oidx", "owners"): setattr(c, k, getattr(ch, k))
    run = fl.Run(c, env["co"], st, N, T, m, comp)
    out = {}
    for prep in ("u", "l"):
        a = q.dressed_state(full, oq.prep_vectors(lev, [prep, "l"])); b = run.prepare([prep, "l"])
        worst = 0.0
        for n in range(1, T + 1):
            a = full.count(a, n); b = run.count(b, n)
            if n % 10 == 0:
                x = oq.readout(full, a, lev, n); y = run.read(b, n)
                worst = max(worst, max(abs(x["st"][i]["levels"][k] - y["st"][i][k]) for i in (0, 1) for k in ("t", "u", "l")), max(abs(p - r) for p, r in zip(x["quanta"], y["quanta"])))
                out[prep, n] = y
        print("level", level, "prep", prep, run.info, "largest difference", worst, flush=True)
    print({n: (round(out["u", n]["st"][0]["l"] - out["l", n]["st"][0]["l"], 4), round(out["u", n]["st"][1]["u"] - out["l", n]["st"][1]["u"], 4), round(out["u", n]["quanta"][1], 3)) for n in range(10, T + 1, 10)})
