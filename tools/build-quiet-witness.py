#!/usr/bin/env python3
"""Export discriminating readings for the catalogue using the audited RER inverse."""

from collections import Counter
from fractions import Fraction as F
from pathlib import Path
from hashlib import sha256
import json
import sys

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/LSS/data/observer-readings/quiet-witness.json"
PIN = "e5dd6f58b0765ab5b9a730ba9cb998104422a5c5"
STUDY = "model/candidate_laws/reciprocal_seam/openwave/row_09/quiet_witness"
SOURCE = ROOT.parent / "reverse-engineering-reality" / STUDY
sys.path.insert(0, str(SOURCE))
from infer import acquire, infer, RUN, RELEASE, PIN as MANIFEST  # noqa: E402


def bank():
    patches, observations, _ = acquire()
    names = ["decisions", "later", "complement"]
    paths = {k: SOURCE / (k + ".json") for k in names}
    receipts = {k: json.loads(p.read_bytes()) for k, p in paths.items()}
    inputs = receipts["decisions"]
    assert inputs["manifest_sha256"] == MANIFEST
    later = {tuple(row["target"]): row for row in receipts["later"]}
    complements = {row["pair"]: row for row in receipts["complement"]}
    panels = []
    for p, m in zip(patches, observations, strict=True):
        if not any(t[8] and left < 2 for left, t in zip(p["left"], p["taps"])):
            continue
        pair = "-".join(map(str, p["ids"][:2]))
        public = {k: v for k, v in p.items() if k != "e"}
        obs = {int(i): F(v) for i, v in m.items()}
        narrow, full = (infer(public, obs, wide) for wide in (False, True))
        for choice in full["targets"]:
            i = choice["i"]
            address = p["taps"][i][:6]
            inner = next(t for t in narrow["targets"] if t["i"] == i)
            level = "inner" if len(inner["possible"]) == 1 else "outer"
            if len(choice["possible"]) > 1:
                level = (
                    "later" if len(later[tuple(address)]["later"]) == 1 else "paired"
                )
            panel = narrow if level == "inner" else full
            before = p["before"][i]
            actual = before + p["e"][i]
            j = panel["sources"].index(i)
            remaining = {
                v
                for v, bucket in panel["menus"].items()
                if any(w[j] != actual for w, _ in bucket)
            }
            reads = []
            # Retain a sufficient subset of the first-step bank. Choose after the
            # inversion, maximizing the number of contrary vectors excluded, then gap.
            y = panel["observed"]
            remaining.discard(y)
            while remaining:

                def score(k):
                    diffs = [abs(q[k] - y[k]) for q in remaining if q[k] != y[k]]
                    return len(diffs), min(diffs, default=0), -k

                count, gap, idx = max(map(score, range(len(y))))
                assert count > 0
                edge = panel["meters"][-idx]
                assert not any(p["taps"][edge][6:])
                reads.append(
                    [
                        1,
                        p["taps"][edge][:6],
                        str(obs[edge]),
                        str(F(gap, 3 * panel["ticks"])),
                    ]
                )
                remaining = {q for q in remaining if q[-idx] == y[-idx]}
            if level == "later":
                _, station, value, error = later[tuple(address)]["later_meter"]
                assert not any(next(t for t in p["taps"] if t[:6] == station)[6:])
                reads.append([2, station, value, error])
            if level == "paired":
                # Keys can have a third compatible joint answer at the first wait.
                # Expose the full pair receipt and require both waits for the local bit.
                assert pair in complements
                reads = []
            target = address[0 if actual == 0 else 3]
            if level in ["inner", "outer"]:
                assert choice["possible"] == [actual]
            elif level == "later":
                assert later[tuple(address)]["later"] == [actual]
            else:
                assert len(later[tuple(address)]["later"]) == 2
            panels.append(
                dict(
                    key=f"{pair}/{i}",
                    pair=pair,
                    index=i,
                    contact=address,
                    incoming=before,
                    archived_change=p["e"][i],
                    stage=level,
                    readings=reads,
                    inferred_neutral=None if level == "paired" else target,
                    checked_neutral=target,
                    always_first=choice["always"],
                )
            )
    assert len(panels) == 489
    priority = ["inner", "outer", "later", "paired"]
    best = {}
    for entry in panels:
        key = tuple(sorted(entry["contact"][::3]))
        best[key] = min(
            best.get(key, entry), entry, key=lambda x: priority.index(x["stage"])
        )
    counts = Counter(r["stage"] for r in best.values())
    assert counts == dict(inner=455, outer=4, later=4, paired=18)
    return dict(
        schema="oph.observer-census.quiet-witness.v1",
        release=RELEASE,
        run=RUN,
        manifest_sha256=MANIFEST,
        source="https://github.com/FloatingPragma/observer-patch-holography/tree/"
        + PIN
        + "/"
        + STUDY,
        sha256={p.name: sha256(p.read_bytes()).hexdigest() for p in paths.values()},
        assumptions=[
            "Same enrolled comparisons, strict locations and initial charges. Unknown strict outcomes.",
            "Matched incident fields and zero initial magnetic difference. Area weighting and aligned comparison counts supplied.",
            "Calculated free field readings after archived shot 0. No later current or change to the chart.",
        ],
        guide=dict(
            contact="[owner, slot, port, peer, reverse slot, reverse port]. Orient from the first observer. Values in e/3.",
            archived_change="Opening at first owner, withheld for inference. Add to incoming to check the neutral partner. Each stock has load one.",
            readings="[local comparison, contact, electric increment, strict upper limit on absolute error]. Sufficient subset selected after exact inversion, not a blind validation. Empty for pairs requiring both full banks and one binary addition.",
            always_first="First wait on wider panel distinguishes this contact for every allowed opening.",
            inferred_neutral="Null when both endpoints remain possible from field changes alone. checked_neutral uses the archive.",
            panels="One per mention. Group contacts by unordered owner pair, using the earliest sufficient stage. Repeated mentions are not independent trials.",
            additions="On each listed face pair, use both full waits, then add the ending charge at the first owner of addresses[0] to predict that of addresses[1].",
        ),
        scope=dict(
            contacts=len(best),
            stage_counts=counts,
            all_openings_first_wait=447,
            identical_field_histories=2 ** len(complements),
            minimum_binary_additions=len(complements),
            free_material_motion=None,
            rest_mass=None,
            particle_identity=None,
        ),
        panels=panels,
        additions=complements,
    )


if __name__ == "__main__":
    data = json.dumps(bank(), ensure_ascii=False, separators=(",", ":")) + "\n"
    if "--verify" in sys.argv:
        assert OUT.read_text() == data
    else:
        OUT.write_text(data)
    print("Verified 489 mentions across 481 strict contacts.")
