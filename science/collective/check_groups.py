"""Count the groups again without the enumerator, and compare the two partitions.

Usage: python check_groups.py WORK OUT

WORK is the verified projection of project.py and OUT the output folder of groups.cpp.
This reader works on homes, not seams. It scans the slots in blocks with NumPy, keeps
the strict contacts whose two ends report and the quiet contacts between ends of two
such contacts, and labels the connected components of that graph of homes with SciPy.
A group of k repairs is a component with 2k homes. It then requires the same groups,
sizes, bridge counts, cycle counts, degrees and, group by group, the same flags as
groups.cpp: 1 a member contact leaves the reporting core, 2 a quiet contact reaches a
strict contact with one reporting end, 4 an abstention reaches a home with a strict
contact. Every bridge must be enrolled at both ends.
"""

from collections import Counter
import json
from pathlib import Path
import sys

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

from collective import SEAM, BRIDGE, GROUP  # noqa: E402

BLOCK = 1 << 22
NONE = 0xFFFFFFFF


def require(ok, what):
    if not ok:
        raise ValueError(what)


def main(work, out):
    run = json.loads((work / "run.json").read_text())
    require((work / "verified").read_text().strip() == run["manifest_sha256"], "unverified projection")
    N = run["owners"]
    m = np.memmap(work / "rows.u8", "u1", "r", shape=(N, 24))
    g = np.memmap(work / "neighbors.u32", "<u4", "r", shape=(N, 3))
    v = np.memmap(work / "reverse.u8", "u1", "r", shape=(N, 3))
    core = np.fromfile(work / "core-mask.u8", "u1").astype(bool)
    require(len(core) == N, "projection of another size")
    # Strict contacts with both ends reporting, read from the higher end this time.
    strict = []
    straddles = np.zeros(N, bool)      # a reporting home whose strict contact has one reporting end
    has_strict = np.zeros(N, bool)     # a reporting home with a strict contact
    for lo in range(0, N, BLOCK):
        hi = min(N, lo + BLOCK)
        codes = m[lo:hi, 4:7] >> 4
        peers = g[lo:hi]
        here = np.arange(lo, hi, dtype=np.int64)
        for s in range(3):
            j = peers[:, s].astype(np.int64)
            st = (codes[:, s] == 1) & core[lo:hi]
            has_strict[here[st]] = True
            gone = st & ((j == NONE) | ~core[np.where(j == NONE, 0, j)])
            straddles[here[gone]] = True
            ok = st & (j != NONE)
            ok[ok] &= core[j[ok]] & (j[ok] < here[ok])
            strict.append(np.column_stack([j[ok], here[ok]]))
    strict = np.concatenate(strict)
    homes = strict.ravel()
    require(len(np.unique(homes)) == len(homes), "a home in two repairs")
    end = np.zeros(N, bool)
    end[homes] = True
    # Quiet contacts between ends of two different repairs, read from the lower end.
    quiet = []
    cut = np.zeros(N, bool)            # flag 1 at a member home
    to_straddle = np.zeros(N, bool)    # flag 2
    abstains = np.zeros(N, bool)       # flag 4
    unenrolled = 0
    for lo in range(0, N, BLOCK):
        hi = min(N, lo + BLOCK)
        mine = np.flatnonzero(end[lo:hi]) + lo
        if not len(mine):
            continue
        codes = m[mine, 4:7] >> 4
        own = m[mine, 3]
        for s in range(3):
            j = g[mine, s].astype(np.int64)
            other = own != s
            leaves = other & ((j == NONE) | ~core[np.where(j == NONE, 0, j)])
            cut[mine[leaves]] = True
            safe = np.where(leaves | (j == NONE), mine, j)
            abstains[mine[other & ~leaves & (codes[:, s] == 3) & has_strict[safe]]] = True
            to_straddle[mine[other & ~leaves & (codes[:, s] == 0) & straddles[safe]]] = True
            ok = other & ~leaves & (codes[:, s] == 0)
            ok[ok] &= end[j[ok]]
            back = v[mine[ok], s].astype(np.int64)
            unenrolled += int(np.sum(((m[mine[ok], 7] >> s) & 1) == 0) + np.sum(((m[j[ok], 7] >> back) & 1) == 0))
            ok &= mine < j
            quiet.append(np.column_stack([mine[ok], j[ok]]))
    quiet = np.concatenate(quiet)
    require(unenrolled == 0, "a bridge end that is not enrolled")
    rank = np.zeros(N, np.int64)
    ends = np.flatnonzero(end)
    rank[ends] = np.arange(len(ends))
    pairs = np.concatenate([strict, quiet])
    n = len(ends)
    graph = coo_matrix((np.ones(len(pairs), np.int8), (rank[pairs[:, 0]], rank[pairs[:, 1]])), shape=(n, n))
    count, label = connected_components(graph, directed=False)
    homes_in = np.bincount(label, minlength=count)
    require(np.all(homes_in % 2 == 0), "odd component")
    size = homes_in // 2
    bridges_in = np.bincount(label[rank[quiet[:, 0]]], minlength=count)
    degree = np.bincount(rank[quiet].ravel(), minlength=n)
    repair_degree = degree[rank[strict[:, 0]]] + degree[rank[strict[:, 1]]]
    flags = np.zeros(count, np.int64)
    for bit, at in ((1, cut), (2, to_straddle), (4, abstains)):
        hit = np.zeros(count, bool)
        hit[label[rank[np.flatnonzero(at)]]] = True
        flags |= bit * hit
    open_group = (flags & 3) != 0
    many = size >= 2
    counted = dict(
        repairs=len(strict),
        bridges=len(quiet),
        groups=int(many.sum()),
        grouped=int(size[many].sum()),
        open=int((open_group & many).sum()),
        sizes=Counter(size[many].tolist()),
        cycles=Counter((bridges_in - size + 1)[many].tolist()),
        degrees=Counter(repair_degree.tolist()),
    )
    # The enumerator's partition.
    seams = np.fromfile(out / "seams.bin", SEAM)
    found = np.fromfile(out / "bridges.bin", BRIDGE)
    groups = np.fromfile(out / "groups.bin", GROUP)
    both = (seams["flags"] & 3) == 3
    listed = dict(
        repairs=int(both.sum()),
        bridges=len(found),
        groups=len(groups),
        grouped=int(groups["repairs"].sum()),
        open=int(((groups["flags"] & 3) != 0).sum()),
        sizes=Counter(groups["repairs"].tolist()),
        cycles=Counter((groups["bridges"].astype(np.int64) - groups["repairs"] + 1).tolist()),
        degrees=Counter(np.bincount(np.r_[found["seam_i"], found["seam_j"]], minlength=len(seams))[both].tolist()),
    )
    for key in listed:
        require(listed[key] == counted[key], "differs: " + key)
    # Same members: each enumerated group must be exactly one component, and back.
    member = seams[both & (seams["group"] != NONE)]
    a = label[rank[member["a"]]]
    require(np.all(a == label[rank[member["b"]]]), "repair split")
    link = np.unique(np.column_stack([member["group"], a]), axis=0)
    require(len(link) == len(groups) == len(np.unique(link[:, 0])) == len(np.unique(link[:, 1])), "partitions differ")
    require(np.array_equal(groups["flags"][link[:, 0]] & 7, flags[link[:, 1]]), "group flags differ")
    pair = lambda i, j: np.sort(np.asarray(i, np.int64) * N + np.asarray(j, np.int64))  # noqa: E731
    require(np.array_equal(pair(found["i"], found["j"]), pair(quiet[:, 0], quiet[:, 1])), "bridge sets differ")
    counted["flag_2_only"] = int(((flags == 2) | (flags == 6))[many].sum())
    print("agree", {k: (v if not isinstance(v, Counter) else dict(sorted(v.items()))) for k, v in counted.items()})


if __name__ == "__main__":
    main(*map(Path, sys.argv[1:]))
