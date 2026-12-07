#!/usr/bin/env python3
"""Render only the retained five-round Level 4 measurement; never rerun it."""
from pathlib import Path
import hashlib
import json
import statistics
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
data = json.loads((HERE / "benchmark.json").read_text())
batch = data["batch"]
for name, field in [("standalone", "standaloneMedianMs"), ("session", "sessionMedianMs")]:
    assert len(batch["roundMilliseconds"][name]) == batch["rounds"] == 5
    assert abs(statistics.median(batch["roundMilliseconds"][name]) - batch[field]) < 1e-8

plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 10,
                     "svg.fonttype": "none", "svg.hashsalt": "ldc-level4-instrument-v1"})
ink, soft, teal, blue = "#19364b", "#647585", "#137e83", "#506d8a"
fig, axes = plt.subplots(1, 2, figsize=(9.4, 4.8), gridspec_kw={"width_ratios": [1, 1.2]})
fig.patch.set_facecolor("white")
fig.subplots_adjust(left=.16, right=.97, bottom=.25, top=.70, wspace=.58)
fig.text(.04, .92, "Level 4: shared apparatus, fresh cohorts", fontsize=19, weight="bold", color=ink)
fig.text(.04, .85, "218 named births · identical complete outputs · setup and JSON export included", color=soft)
fig.text(.04, .78, f"Session batch: {batch['speedup']:.2f}× faster on this host", color=teal, fontsize=12, weight="bold")

ax = axes[0]
values = [batch["standaloneMedianMs"] / 1000, batch["sessionMedianMs"] / 1000]
ax.barh([0, 1], values, color=[blue, teal], height=.55)
ax.set_yticks([0, 1], ["Standalone", "Shared session"])
ax.invert_yaxis(); ax.set_xlim(0, max(values) * 1.22)
ax.set_xlabel("Median batch time (seconds)", color=ink)
for y, value in enumerate(values):
    ax.text(value + .12, y, f"{value:.2f} s", va="center", color=ink)

ax = axes[1]
names = ["sourceBirthLookup", "exactCertification", "response512", "jsonExport"]
labels = ["Source census", "Exact certificate", "512-step response", "JSON export"]
values = [data["componentProfile"][name]["medianMs"] for name in names]
ax.barh(range(len(names)), values, color=[blue, blue, teal, soft], height=.6)
ax.set_yticks(range(len(names)), labels); ax.invert_yaxis()
ax.set_xlim(0, max(values) * 1.25)
ax.set_xlabel("Separate component median (ms)", color=ink)
for y, value in enumerate(values):
    ax.text(value + .17, y, f"{value:.2f}", va="center", color=ink)
for ax in axes:
    ax.set_axisbelow(True); ax.xaxis.grid(True, color="#dce3e9", linewidth=.8)
    ax.tick_params(axis="both", length=0, pad=7, colors=ink)
    for side in ["top", "right", "left"]: ax.spines[side].set_visible(False)
    ax.spines["bottom"].set_color("#b0bdc7")
fig.text(.04, .14, "Five alternating-order rounds. Two certified apparatuses serve 218 fresh default cohorts.", color=soft, fontsize=9)
fig.text(.04, .095, "Component times are separate measurements; they are not additive bars or browser frame times.", color=soft, fontsize=9)
fig.text(.04, .05, f"{data['host']['node']} · {data['host']['platform']} {data['host']['arch']} · {data['host']['cpu']}", color=soft, fontsize=8.5)
for extension in ["svg", "png"]:
    fig.savefig(HERE / f"performance.{extension}", dpi=170, metadata={"Date": None} if extension == "svg" else None)
plt.close(fig)

paths = [p for p in HERE.iterdir() if p.is_file() and p.name != "MANIFEST.json"]
paths += [ROOT / p for p in ["docs/LSS/work-bay-session.js", "tools/work-bay-batch.mjs",
                             "tools/verify-work-bay-session.mjs", "examples/level4-work-bay-batch.json"]]
manifest = {"schema": "ldc.level4-instrument.manifest.v1", "pathBase": "repository-root",
            "baselineCommit": json.loads((HERE / "protocol.json").read_text())["baselineCommit"],
            "files": {str(p.relative_to(ROOT)): {"bytes": p.stat().st_size, "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}
                      for p in sorted(paths)}}
(HERE / "MANIFEST.json").write_text(json.dumps(manifest, indent=2) + "\n")
print("Rendered the retained Level 4 timings and updated MANIFEST.json.")
