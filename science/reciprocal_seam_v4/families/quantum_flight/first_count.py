#!/usr/bin/env python3
"""First count at which a receiver of SETTLED.md can depend on the source, and the change of its record until long waves arrive.

    first_count.py REGION.npz OUT RESULT.json

One field step links contacts that share a face, and the exchange acts on the contacts of a group only. So nothing can reach
the receiver before count r + 2, with r the least number of face rings between the contacts of the two groups. The change of
the record is (R - H)_full - (R - H)_none with two quanta, the sum of the light and the static part. Long waves travel .522
spacings per count from middle to middle. Every number is the largest size over the three homes of the receiver.
"""
import json, sys
from pathlib import Path
import numpy as np
import scipy.sparse as sp

z = np.load(sys.argv[1]); d = Path(sys.argv[2]); aim = json.loads((d / "aim.json").read_text())
keys = {int(k): i for i, k in enumerate(z["keys"])}
C = sp.csr_matrix((np.abs(z["Cv"]), (z["Cr"], z["Cc"])), shape=(len(z["a"]), len(z["corners"])))
touch = (C.T @ C).tocsr()                                             # faces that share a contact
a, b = z["a"], z["b"]


def faces(group):
    h = [keys[x] for x in group["homes"]]
    seams = [int(s) for p, q in zip(h, h[1:]) for s in np.flatnonzero(((a == p) & (b == q)) | ((a == q) & (b == p)))]
    v = np.zeros(C.shape[1], bool); v[C[seams].indices] = True
    return v


def record(arm, link, r, quanta=2):
    x = json.loads((d / f"settled_{arm}_{link}_N{quanta}_T240_r{r}.json").read_text())
    k = np.array([sum(y["quanta"]) for y in x["records"]])
    return np.array([y["st"][1]["p"] for y in x["records"]]) / k[:, None]


rows = []
for r, g in enumerate(aim["receivers"]):
    if not (d / f"settled_held_none_N2_T240_r{r}.json").exists():
        continue
    goal, front, ring = faces(g), faces(aim["source"]), 0
    while not (front & goal).any():
        front = (touch @ front.astype(np.int64)) > 0; ring += 1
    first, waves = ring + 2, int(g["distance"] / .522)
    held = {link: record("held", link, r) for link in ("full", "static", "none")}
    D = {link: record("released", link, r) - held[link] for link in held}
    T, S, L = D["full"] - D["none"], D["static"] - D["none"], D["full"] - D["static"]
    L3 = record("released", "full", r, 3) - held["full"] - record("released", "static", r, 3) + held["static"]
    most = lambda Z, n: float(np.abs(Z[:n]).max())
    rows.append(dict(
        receiver=r, distance=g["distance"], face_rings=ring, first_possible_count=first,
        before_it=dict(record=most(T, first), light_part=most(L, first), static_part=most(S, first)),
        long_waves_arrive_after_count=waves,
        until_then=dict(record=most(T, waves + 1), light_part_two_quanta=most(L, waves + 1), light_part_three_quanta=most(L3, waves + 1),
                        static_part=most(S, waves + 1), count_of_the_largest_light_part=int(np.abs(L3[:waves + 1]).max(1).argmax()))))
    print(json.dumps(rows[-1]))
Path(sys.argv[3]).write_text(json.dumps(rows, indent=1) + "\n")
