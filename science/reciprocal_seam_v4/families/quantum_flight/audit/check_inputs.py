"""Task A: check a random sample of homes of a region file against the archive (bounded memmap reads).

usage: check_inputs.py REGION.npz ARCHIVE_DIR OUT.json [--n 40] [--seed 7]
"""
import argparse, json
from pathlib import Path
import numpy as np
import scipy.sparse as sp

N = 296040529
ap = argparse.ArgumentParser()
ap.add_argument("region"); ap.add_argument("archive"); ap.add_argument("out")
ap.add_argument("--n", type=int, default=40); ap.add_argument("--seed", type=int, default=7)
a = ap.parse_args()
z = np.load(a.region, allow_pickle=False)
m = Path(a.archive) / "material"
g = np.memmap(m / "neighbors.u32", "<u4", "r", shape=(N, 3))
v = np.memmap(m / "reverse.u8", "u1", "r", shape=(N, 3))
rows = np.memmap(m / "rows.u8", "u1", "r", shape=(N, 48))
el = np.memmap(m / "electric.i8", "i1", "r", shape=(N, 8))
keys = np.memmap(m / "keys.u64", "<u8", "r", shape=(N,))
K = z["keys"]; A, B, PR = z["a"], z["b"], z["priority"]
S = len(A); V = len(K)
Gm = sp.csr_matrix((np.r_[np.ones(S), -np.ones(S)], (np.r_[np.arange(S), np.arange(S)], np.r_[A, B])), shape=(S, V))
C = sp.csr_matrix((z["Cv"], (z["Cr"], z["Cc"])), shape=(S, len(z["corners"])))
ctg = float(abs(C.T @ Gm).max())
nz_per_face = np.asarray(abs(C).sum(axis=0)).ravel()
rng = np.random.default_rng(a.seed)
sample = np.sort(rng.choice(V, size=a.n, replace=False))
part = {}
for s in range(S):
    part.setdefault(int(A[s]), {})[int(B[s])] = int(PR[s])
    part.setdefault(int(B[s]), {})[int(A[s])] = int(PR[s])
out, bad = [], 0
kidx = {int(k): i for i, k in enumerate(K)}
for i in sample:
    key = int(K[i])
    r = int(np.searchsorted(keys, np.uint64(key)))
    ok_key = r < N and int(keys[r]) == key
    load, chg = int(rows[r, 1]), int(el[r, 6])
    arch = {}
    for s in range(3):
        j = int(g[r, s]); t = int(v[r, s])
        if j >= N: continue
        enr = (int(rows[r, 7]) >> s) & (int(rows[j, 7]) >> t) & 1
        if not enr: continue
        p1 = int(rows[r, 8 + 2 * s]) | int(rows[r, 9 + 2 * s]) << 8
        p2 = int(rows[j, 8 + 2 * t]) | int(rows[j, 9 + 2 * t]) << 8
        arch[int(keys[j])] = (p1, p2)
    mine = {int(K[j]): p for j, p in part.get(int(i), {}).items()}
    # contacts of the region may omit partners outside the region
    inreg = {k: pp for k, pp in arch.items() if k in kidx}
    same = (set(inreg) == set(mine)) and all(inreg[k][0] == inreg[k][1] == mine[k] for k in mine)
    ok = ok_key and load == int(z["load"][i]) and chg == int(z["charge"][i]) and same
    bad += not ok
    out.append(dict(key=key, load=[load, int(z["load"][i])], charge=[chg, int(z["charge"][i])],
                    partners_archive=sorted(arch), partners_region=sorted(mine), ok=bool(ok)))
res = dict(sample=[int(K[i]) for i in sample], seed=a.seed, n=a.n, mismatches=bad, CtG_max=ctg,
           faces=int(C.shape[1]), face_min_seams=int(nz_per_face.min()), homes=out)
json.dump(res, open(a.out, "w"), indent=1)
print("mismatches", bad, "of", a.n, "CtG", ctg, "faces", C.shape[1])
