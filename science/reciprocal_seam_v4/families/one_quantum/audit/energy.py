"""Item 6: what A loses, what the field holds, what B gains (phase per count; excess of A-u over A-l runs)."""
import sys, json, numpy as np
from achart import Sphere
from afock import Field
from arun import Run
L1 = sys.argv[1]; N = int(sys.argv[2])
sph = Sphere(L1); w, U, c = sph.modes(); f = Field(w, c, N)
A = (3, 0, 4); B = (48, 52, 55)
marks = [0, 10, 20, 30, 40, 54, 70, 80, 93, 110, 130, 160, 200]
res = {}
for pa in ("u", "l"):
    r = Run(sph, f, [A, B])
    psi = r.prepare([pa, "l"])
    out = {}
    for n in range(max(marks) + 1):
        if n:
            psi = r.step(psi, n - 1)
        if n in marks:
            o = r.read(psi, n)
            pf = np.sum(abs(psi) ** 2, axis=0)
            nj = pf @ f.fock.occ
            out[n] = dict(levA=o["lev0"], levB=o["lev1"], nj=nj.tolist(), q=o["quanta"])
    res[pa] = out
eps = {}
for si, name in ((0, "A"), (1, "B")):
    Lv = r.levels[si]
    eps[name] = dict(l=0.0, u=Lv["line_ul"] / 2, t=(Lv["line_ul"] + Lv["line_tu"]) / 2)
print("quasi-energies per count", eps, "modes .3949 etc")
rows = []
for n in marks:
    a, b = res["u"][n], res["l"][n]
    EA = sum((a["levA"][k] - b["levA"][k]) * eps["A"][k] for k in "tul")
    EB = sum((a["levB"][k] - b["levB"][k]) * eps["B"][k] for k in "tul")
    EF = float(np.dot(np.array(a["nj"]) - np.array(b["nj"]), f.phi))
    NF = float(np.sum(np.array(a["nj"]) - np.array(b["nj"])))
    dA_u = a["levA"]["u"] - b["levA"]["u"]; dB_u = a["levB"]["u"] - b["levB"]["u"]
    rows.append(dict(n=n, EA=EA, EF=EF, EB=EB, total=EA + EF + EB, NF=NF, dAu=dA_u, dBu=dB_u))
    print("n %3d  A %.4f  field %.4f (%.3f quanta)  B %.4f  sum %.4f   [A u-excess %.3f, B u-excess %.3f]" % (n, EA, EF, NF, EB, EA + EF + EB, dA_u, dB_u))
json.dump(dict(eps=eps, rows=rows, phi=f.phi.tolist()), open(f"energy_N{N}.json", "w"))
