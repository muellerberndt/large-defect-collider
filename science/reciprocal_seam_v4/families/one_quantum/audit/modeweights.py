"""Which modes carry the emitted quantum; spectral analysis of A's period."""
import sys, json, numpy as np
from achart import Sphere
from afock import Field
from arun import Run
sph = Sphere(sys.argv[1]); N = int(sys.argv[2])
w, U, c = sph.modes()
f = Field(w, c, N)
phi = f.phi
r = Run(sph, f, [(3, 0, 4)])
L = r.levels[0]
line = L["line_ul"] / 2
print("A line per count", line, "top->upper per count", L["line_tu"] / 2)
order = np.argsort(abs(phi - line))
print("nearest modes (phi, detuning):", [(round(phi[j], 4), round(phi[j] - line, 4)) for j in order[:6]])
one = np.where(f.fock.ntot == 1)[0]
mode_of = {i: int(np.argmax(f.fock.occ[i])) for i in one}
res = {}
for prep in ("u", "l"):
    psi = r.prepare([prep])
    for n in range(55):
        if n:
            psi = r.step(psi, n - 1)
    pj = np.zeros(len(w))
    for i in one:
        pj[mode_of[i]] += np.sum(abs(psi[:, i]) ** 2)
    res[prep] = pj
ex = res["u"] - res["l"]
print("excess one-quantum weight per mode at n=54 (sorted by weight):")
for j in np.argsort(-ex)[:8]:
    print("  phi %.4f det %+.4f weight %.4f" % (phi[j], phi[j] - line, ex[j]))
pos = np.clip(ex, 0, None)
print("total excess", ex.sum(), "positive", pos.sum(), "centroid", (pos * phi).sum() / pos.sum(), "within .05 of line", pos[abs(phi - line) <= .05].sum() / pos.sum())
top2 = np.sort(pos)[::-1]
print("share of largest mode", top2[0] / pos.sum(), "largest two", top2[:2].sum() / pos.sum(), "largest three", top2[:3].sum() / pos.sum())
# coupling of each mode to the u->l transition: first-order amplitude per period
# participation: inverse participation ratio of positive excess weights
p = pos / pos.sum(); print("effective number of modes (1/sum p^2)", 1 / np.sum(p ** 2))
json.dump(dict(phi=phi.tolist(), excess=ex.tolist(), line=line), open(f"modeweights_N{N}.json", "w"))
