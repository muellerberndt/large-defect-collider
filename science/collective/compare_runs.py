"""Compare the groups of linked repairs of smaller cuts with those of a larger cut of the same settlement.

Usage: python compare_runs.py LARGE_WORK LARGE_OUT SMALL_WORK SMALL_OUT [SMALL_WORK SMALL_OUT ...] [--json FILE]

Each WORK is a projection written by project.py, each OUT the output of groups.cpp on it. All runs
must name the same seed and release. Three comparisons per smaller cut, each by native offset:

1. Records. Every reporting home of the smaller cut has the same projected row, electric bytes,
   ports, reverse slots, service ranks and neighbour offsets in the larger cut.
2. Closed groups. Every group of the smaller cut that no flag marks open (no member contact leaves
   its reporting core, no quiet contact reaches a seam with one reporting end) is a group of the
   larger cut with the same id, the same member repairs, the same bridges and the same flags.
3. Interior groups. Every group of the larger cut whose member homes and all their neighbours are
   reporting homes of the smaller cut is a closed group of the smaller cut, the same in every part.

A group id is 3 x (lowest member offset) + (that home's strict slot). Pairs count as groups here.
"""

import argparse
import json
from pathlib import Path

import numpy as np

from collective import BRIDGE, GROUP, SEAM

OPEN = 1 | 2
NONE = 0xFFFFFFFF


def require(ok, what):
    if not ok:
        raise ValueError(what)


class Cut:
    def __init__(self, work, out):
        self.run = json.loads((work / "run.json").read_text())
        require((work / "verified").read_text().strip() == self.run["manifest_sha256"], "unverified projection")
        n = self.run["owners"]
        self.n = n
        mm = lambda name, dtype, shape: np.memmap(work / name, dtype, "r", shape=shape)  # noqa: E731
        self.keys = mm("keys.u32", "<u4", (n,))
        self.core = mm("core-mask.u8", "u1", (n,))
        self.rows = mm("rows.u8", "u1", (n, 24))
        self.electric = mm("electric.i8", "i1", (n, 8))
        self.ports = mm("ports.u8", "u1", (n, 3))
        self.reverse = mm("reverse.u8", "u1", (n, 3))
        self.ranks = mm("ranks.u16", "<u2", (n, 3))
        self.neighbors = mm("neighbors.u32", "<u4", (n, 3))
        self.seams = np.fromfile(out / "seams.bin", SEAM)
        self.bridges = np.fromfile(out / "bridges.bin", BRIDGE)
        self.groups = np.fromfile(out / "groups.bin", GROUP)

    def offsets(self, rows):
        return self.keys[rows].astype(np.int64)

    def described(self):
        """Per group: id, member seam ids, bridges as (seam id, seam id, slot, slot), flags."""
        if not hasattr(self, "_described"):
            self._described = self._describe()
        return self._described

    def _describe(self):
        seam_id = 3 * self.offsets(self.seams["a"]) + self.seams["s"]
        member = self.seams["group"] != NONE
        g_of = self.seams["group"][member]
        order = np.argsort(g_of, kind="stable")
        members = np.split(seam_id[member][order], np.cumsum(np.bincount(g_of, minlength=len(self.groups)))[:-1])
        b = self.bridges
        ends = np.column_stack((seam_id[b["seam_i"]], seam_id[b["seam_j"]], b["si"], b["sj"]))
        order = np.argsort(b["group"], kind="stable")
        links = np.split(ends[order], np.cumsum(np.bincount(b["group"], minlength=len(self.groups)))[:-1])
        ids = seam_id[self.groups["first_seam"]]
        return {int(ids[g]): (tuple(sorted(members[g].tolist())), tuple(sorted(map(tuple, links[g].tolist()))),
                              int(self.groups["flags"][g])) for g in range(len(self.groups))}


def compare(small, large):
    require(small.run["seed"] == large.run["seed"] and small.run["release"] == large.run["release"], "different settlements")
    require(np.all(np.diff(small.keys.astype(np.int64)) > 0) and np.all(np.diff(large.keys.astype(np.int64)) > 0),
            "offsets do not increase with rows")
    at = np.searchsorted(large.keys, small.keys)
    require(np.all(at < large.n) and np.array_equal(large.keys[np.minimum(at, large.n - 1)], small.keys),
            "a home of the smaller cut is missing from the larger cut")
    report = {"run": small.run["run"], "manifest_sha256": small.run["manifest_sha256"], "owners": small.n,
              "repairs": int(((small.seams["flags"] & 3) == 3).sum()), "bridges": int(len(small.bridges))}

    # 1. Records of the reporting homes.
    home = np.flatnonzero(small.core == 1)
    there = at[home]
    same = {
        "rows": np.all(small.rows[home] == large.rows[there], axis=1),
        "electric": np.all(small.electric[home] == large.electric[there], axis=1),
        "ports": np.all(small.ports[home] == large.ports[there], axis=1),
        "reverse": np.all(small.reverse[home] == large.reverse[there], axis=1),
        "ranks": np.all(small.ranks[home] == large.ranks[there], axis=1),
        "neighbours": np.all(small.keys[small.neighbors[home]] == large.keys[large.neighbors[there]], axis=1),
        "reporting": large.core[there] == 1,
    }
    report["records"] = {"reporting_homes": int(len(home)), **{k: int(len(home) - v.sum()) for k, v in same.items()}}
    differ = np.flatnonzero(~np.logical_and.reduce(list(same.values())))
    report["records"]["first_differing_offsets"] = small.keys[home[differ[:5]]].tolist()

    # 2. Closed groups of the smaller cut.
    a, b = small.described(), large.described()
    closed = {k: v for k, v in a.items() if not v[2] & OPEN}
    missing = [k for k in closed if k not in b]
    changed = [k for k in closed if k in b and b[k] != closed[k]]
    report["closed"] = {"groups": len(a), "closed": len(closed), "missing_in_large": len(missing), "different": len(changed),
                        "examples": (missing + changed)[:5]}

    # 3. Groups of the larger cut inside the reporting core of the smaller cut: both homes of every
    # member repair and all their neighbours are reporting homes of the smaller cut.
    inside = np.zeros(large.n + 1, bool)  # the last entry stands for a contact that leaves the slice
    inside[there] = True
    s = large.seams
    member = np.flatnonzero(s["group"] != NONE)
    ok = np.ones(len(member), bool)
    for side in ("a", "b"):
        rows = s[side][member].astype(np.int64)
        ok &= inside[rows]
        for col in range(3):
            peer = large.neighbors[rows, col].astype(np.int64)
            ok &= inside[np.where(peer == NONE, large.n, peer)]
    outside = np.bincount(s["group"][member], weights=~ok, minlength=len(large.groups))
    ids = 3 * large.offsets(s["a"][large.groups["first_seam"]]) + s["s"][large.groups["first_seam"]]
    interior = ids[outside == 0].tolist()
    absent = [k for k in interior if k not in a]
    unlike = [k for k in interior if k in a and (a[k] != b[k] or a[k][2] & OPEN)]
    report["interior"] = {"groups": len(interior), "missing_in_small": len(absent), "different": len(unlike),
                          "examples": (absent + unlike)[:5]}
    sizes = lambda d, keys: np.bincount([len(d[k][0]) for k in keys], minlength=9)[2:].tolist()  # noqa: E731
    report["closed"]["sizes_from_2"] = sizes(a, closed)
    report["interior"]["sizes_from_2"] = sizes(b, interior)
    return report


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("large_work", type=Path)
    p.add_argument("large_out", type=Path)
    p.add_argument("small", type=Path, nargs="+", help="pairs of WORK and OUT")
    p.add_argument("--json", type=Path)
    o = p.parse_args()
    require(len(o.small) % 2 == 0, "give a WORK and an OUT for every smaller cut")
    large = Cut(o.large_work, o.large_out)
    result = dict(schema="ldc.collective-runs.v1", seed=large.run["seed"], release=large.run["release"],
                  large=dict(run=large.run["run"], manifest_sha256=large.run["manifest_sha256"], owners=large.n,
                             repairs=int(((large.seams["flags"] & 3) == 3).sum()), bridges=int(len(large.bridges)),
                             groups=int(len(large.groups))),
                  rule="A group of a smaller cut is closed when no member contact leaves its reporting core and no quiet "
                       "contact of a member reaches a strict contact with one reporting end. A group of the larger cut lies "
                       "inside a smaller cut when its homes and all their neighbours report there. Groups are compared by "
                       "id, repairs, bridges and flags; records by native offset.",
                  cuts=[compare(Cut(o.small[k], o.small[k + 1]), large) for k in range(0, len(o.small), 2)])
    text = json.dumps(result, indent=1)
    print(text)
    if o.json:
        o.json.write_text(text + "\n")
