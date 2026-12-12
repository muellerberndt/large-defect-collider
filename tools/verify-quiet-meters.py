"""Verify the quiet receiver readings and strict error limits on the radius 7904 patches.

Run from the LDC checkout with python3 tools/verify-quiet-meters.py.
Use --research /path/to/observer-patch-holography for a separate checkout.
Only the pinned patches.json.gz is needed from that repository. This checks the
calculated waits after shot zero, with fixed incoming charges, matched incident
fields and two possible outcomes at each strict contact. No additional archived
acquisitions, free motion or species identification follow from this check.
"""

import argparse
from collections import Counter, defaultdict
from fractions import Fraction as F
import gzip
from hashlib import sha256
from itertools import product
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "docs/LSS/data/observer-readings"
PATCH = "model/candidate_laws/reciprocal_seam/particles/observer_census/free_field/rest_term/patches.json.gz"
PATCH_SHA = "079f45a17cfd0c87268a3910966795e9ed900675f3d52d75651a37bf6ddcd03b"
MANIFEST = "c13ed79a95c83f92dfc2f181ffbe23c0950550cdb9551cc4770e94538aed1cac"


def check(got, expected, where):
    if got != expected:
        raise ValueError(f"{where} expected {expected!r}, got {got!r}")


def field(edges, corners, values):
    """Apply P = -(2/3) B^T diag(1/K) B, with signed face incidence B."""
    turns = [0] * len(corners)
    for (left, right), value in zip(edges, values):
        turns[left] += value
        if right >= 0:
            turns[right] -= value
    slopes = [F(2 * t, 3 * k) for t, k in zip(turns, corners)]
    # A boundary edge contributes to the known face. No meter reads through that boundary.
    return [(slopes[v] if v >= 0 else 0) - slopes[u] for u, v in edges]


class Panel:
    def __init__(self, patch):
        self.p = patch
        self.edges = list(zip(patch["left"], patch["right"]))
        self.inner = {0, 1} | {v for u, v in self.edges if u < 2}
        self.by_tap = {tuple(t[:6]): i for i, t in enumerate(patch["taps"])}
        self.src = {i for i, t in enumerate(patch["taps"]) if t[8]}
        self.before = patch["before"]
        self.opening = patch["e"]
        self.quiet = {i for i, t in enumerate(patch["taps"]) if not any(t[6:]) and self.edges[i][1] >= 0}
        self.second = {i for i in self.quiet if set(self.edges[i]) <= self.inner}
        self.final = {i: self.before[i] + self.opening[i] for i in self.src}
        if any(v not in (-3, 0) for v in self.final.values()):
            raise ValueError(f"Non-binary strict outcome on {patch['ids'][:2]}")
        if any(v and i not in self.src for i, v in enumerate(self.opening)):
            raise ValueError(f"Opening outside the strict sources on {patch['ids'][:2]}")

    def meter(self, i, wait):
        """Propagate a unit test at the receiver backwards. P and 2P+P² are symmetric."""
        if wait not in (1, 2) or i not in (self.quiet if wait == 1 else self.second):
            raise ValueError(f"Meter {i} is outside the quiet bank at wait {wait}")
        unit = [0] * len(self.edges)
        unit[i] = 1
        weights = field(self.edges, self.p["corners"], unit)
        if wait == 2:
            # All intermediate edges touching this meter are internal for the second wait.
            extra = field(self.edges, self.p["corners"], weights)
            weights = [2 * a + b for a, b in zip(weights, extra)]
        return {j: weights[j] for j in self.src if weights[j]}

    def observed(self, row):
        return sum((w * self.opening[i] for i, w in row.items()), F(0))

    def differences(self, rows, targets):
        """Exhaust binary outcomes. Sources absent in every meter have zero coefficient."""
        used = sorted(set(targets).union(*rows))
        for charges in product((-3, 0), repeat=len(used)):
            trial = dict(zip(used, charges))

            def gaps(candidate):
                for row in rows:
                    yield abs(sum(w * (candidate[i] - self.final[i]) for i, w in row.items()))

            yield tuple(trial[i] for i in targets), gaps(trial)

    def verify_selection(self, panel):
        key = panel["key"]
        i = panel["index"]
        rows, limits = [], []
        for wait, tap, value, error in panel["readings"]:
            meter = self.by_tap[tuple(tap)]
            if panel["stage"] == "inner" and meter not in self.second:
                raise ValueError(f"{key} uses a receiver outside the inner bank")
            row = self.meter(meter, wait)
            check(self.observed(row), F(value), f"{key} wait {wait} at {tap}")
            rows.append(row)
            limits.append(F(error))
        # Each printed limit is half the smallest gap to an opposite answer
        # eliminated here after agreement on every preceding meter.
        gaps = [[] for _ in rows]
        for (answer,), differences in self.differences(rows, [i]):
            if answer == self.final[i]:
                continue
            for k, gap in enumerate(differences):
                if gap:
                    gaps[k].append(gap)
                    break
            else:
                raise ValueError(f"{key} opposite answer survives the printed readings")
        for k, values in enumerate(gaps):
            if not values:
                raise ValueError(f"{key} reading {k + 1} excludes no new opposite answer")
            check(limits[k], min(values) / 2, f"{key} reading {k + 1} error limit")

    def verify_pair(self, case, targets):
        # The two changes exchange equal face contributions. Reconstruct the full
        # two-wait bank to test whether any third joint answer also survives.
        pair = case["pair"]
        ids = [self.by_tap[tuple(t)] for t in case["addresses"]]
        check(sorted(ids), sorted(targets), pair)
        a, b = ids
        check(self.edges[a], self.edges[b], f"{pair} equal oriented incidence")
        rows = [self.meter(i, n) for n, bank in [(1, self.quiet), (2, self.second)] for i in bank]
        answers = {word for word, gaps in self.differences(rows, ids) if not any(gaps)}
        check(answers, {(-3, 0), (0, -3)}, f"{pair} compatible endings")
        check(case["possible"], list(map(list, sorted(answers))), pair)
        check((case["added"], case["predicted"]), (self.final[a], self.final[b]), pair)


def verify(research, online=False):
    dossiers = json.loads((DATA / "dossiers.json").read_bytes())
    witness = json.loads((DATA / "quiet-witness.json").read_bytes())
    for doc in (dossiers, witness):
        check(
            (doc["release"], doc["run"], doc["manifest_sha256"]),
            ("20261203-electric-seams-v1", "level202-r7904", MANIFEST),
            "release",
        )
    if online:
        # A standalone Collider checkout has no sibling research archive.
        # Pin the exact public input and check the compressed bytes before expansion.
        url = ("https://raw.githubusercontent.com/FloatingPragma/observer-patch-holography/"
               "dd00ab0215bfdb36328a3b83a75ea735ba58caf9/" + PATCH)
        compressed = subprocess.check_output([
            "curl", "-fsSL", "--max-time", "60", "--retry", "2", url,
        ])
        check(sha256(compressed).hexdigest(),
              "d54b1a7bab02b9399ef7565c875c5d4a51ed5c053f630a875e7ff4cf926a23ad",
              "published gzip SHA-256")
    else:
        compressed = (research / PATCH).read_bytes()
    raw = gzip.decompress(compressed)
    check(sha256(raw).hexdigest(), PATCH_SHA, "uncompressed patches SHA-256")
    check(dossiers["inputs"][PATCH], PATCH_SHA, "dossier patches SHA-256")
    patches = json.loads(raw)
    expected = {
        f"{p['ids'][0]}-{p['ids'][1]}/{i}"
        for p in patches
        for i, t in enumerate(p["taps"])
        if t[8] and p["left"][i] < 2
    }
    counts, distinct, pending = Counter(), {}, defaultdict(list)
    seen = set()
    for entry in witness["panels"]:
        key, pair, i = entry["key"], entry["pair"], entry["index"]
        check(key, f"{pair}/{i}", "panel ID")
        check(key in expected, True, f"strict panel membership of {key}")
        check(key in seen, False, f"duplicate {key}")
        seen.add(key)
        patch = patches[dossiers["pairs"][pair]["row"]]
        check("-".join(map(str, patch["ids"][:2])), pair, key)
        p = Panel(patch)
        check(patch["taps"][i][:6], entry["contact"], key)
        check((p.before[i], p.opening[i]), (entry["incoming"], entry["archived_change"]), key)
        x, y = entry["contact"][::3]
        address = tuple(sorted((x, y)))
        stage = entry["stage"]
        check(distinct.setdefault(address, stage), stage, key)
        neutral = x if p.final[i] == 0 else y
        check(entry["checked_neutral"], neutral, key)
        check(entry["inferred_neutral"], None if stage == "paired" else neutral, key)
        if stage == "paired":
            check(entry["readings"], [], key)
            pending[pair].append(i)
        else:
            p.verify_selection(entry)
            counts.update(n for n, _, _, _ in entry["readings"])
    check(len(seen), len(expected), "strict panel coverage")
    check(set(witness["additions"]), set(pending), "pairs with extra answers")
    for pair, targets in pending.items():
        p = Panel(patches[dossiers["pairs"][pair]["row"]])
        p.verify_pair(witness["additions"][pair], targets)
    stages = Counter(distinct.values())
    check(stages, {"inner": 455, "outer": 4, "later": 4, "paired": 18}, "distinct stages")
    check(stages, witness["scope"]["stage_counts"], "published counts")
    check((len(seen), len(pending), counts), (489, 9, {1: 485, 2: 4}), "mentions, pairs, meters")
    print(f"level202-r7904 manifest SHA-256 {MANIFEST}")
    print("Verified 485 first-wait and 4 second-wait readings and their exact half-gaps.")
    print("471 resolved mentions cover 463 distinct contacts. Nine pairs retain two answers each.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    paths = parser.add_mutually_exclusive_group()
    paths.add_argument("--online", action="store_true", help="Fetch the pinned research patches with curl")
    paths.add_argument(
        "--research",
        type=Path,
        default=ROOT.parent / "reverse-engineering-reality",
        help="Root of the research checkout (default %(default)s)",
    )
    args = parser.parse_args()
    try:
        verify(args.research, args.online)
    except (OSError, subprocess.CalledProcessError, KeyError, ValueError, TypeError, IndexError) as exc:
        parser.exit(1, f"Quiet meter check failed ({type(exc).__name__}) {exc}\n")


if __name__ == "__main__":
    main()
