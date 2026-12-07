#!/usr/bin/env python3
"""Plot declared continuation predictions with complete-record receipt points."""
import json
from pathlib import Path
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

HERE = Path(__file__).resolve().parent
receipt = json.loads((HERE / "continuation_results.json").read_text())
panels = {panel["id"]: panel for panel in receipt["allPanels"]}


def correlation(panel):
    return sum((1 if branch["outcomes"][0] == branch["outcomes"][1] else -1)
               * branch["probability"] for branch in panel["allBranches"]
               if "refused" not in branch["outcomes"])


plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 10,
                     "axes.spines.top": False, "axes.spines.right": False,
                     "svg.hashsalt": "ldc-continuation-v1"})
fig, axes = plt.subplots(1, 3, figsize=(14, 4.2), sharey=True, layout="constrained")
colors = ["#246aab", "#ce6a24", "#558649"]
s = np.linspace(0, 2, 1201)
for ax, quadrature in zip(axes[:2], ["Z", "Y"]):
    fun = np.cos if quadrature == "Z" else np.sin
    for k, color in zip([0, 1], colors):
        ax.plot(s, fun(np.pi * (2 * k + 1) * s), color=color, lw=2,
                label=fr"$H_{k}={(2*k+1)}\pi E$")
    ax.scatter([0, 1, 2], fun(np.pi * np.array([0, 1, 2])), s=35, color="#242c33",
               zorder=5, label="Completed bookings")
    name = "half-booking-flux-blind-control" if quadrature == "Z" else "half-booking-quadrature"
    for k, color in zip([0, 1], colors):
        ax.scatter([.5], [correlation(panels[f"{name}-k{k}"])], s=65,
                   facecolor="white", edgecolor=color, linewidth=2, zorder=6)
    ax.axvline(.5, color="#9aa5af", lw=1, ls=":")
    ax.set_title("Flux read: half-booking blind" if quadrature == "Z" else "Quadrature read: opposite joint laws")
    ax.set_xlabel("Supplied continuation coordinate s")

ax = axes[2]
x = np.linspace(0, 1, 1201)
for k, color in zip([0, 6], [colors[0], colors[2]]):
    ax.plot(x, np.cos(np.pi * (2 * k + 1) * x), color=color, lw=1.6,
            label=fr"$H_{k}={(2*k+1)}\pi E$")
    ax.scatter([1/12], [correlation(panels[f"rational-held-k{k}"])], s=65,
               facecolor="white", edgecolor=color, linewidth=2, zorder=6)
menu = np.array([0, 1/3, 1/2, 1])
ax.scatter(menu, np.cos(np.pi * menu), s=35, color="#242c33", zorder=5, label="Rational menu")
ax.axvline(1/12, color="#9aa5af", lw=1, ls=":")
ax.set_title("A finite rational menu still aliases")
ax.set_xlabel("Supplied continuation coordinate s")
axes[0].set_ylabel("Launch / terminal signed correlation")
for ax in axes:
    ax.set_ylim(-1.12, 1.12)
    ax.set_yticks([-1, -.5, 0, .5, 1])
    ax.grid(alpha=.16)
    ax.legend(loc="upper right", fontsize=8, framealpha=.94)
fig.suptitle("Same native endpoints; distinguishable declared continuations", fontsize=14)
fig.supxlabel("Calculated coherent controls with all launch outcomes retained. No physical time or autonomous generator is inferred.", fontsize=9)
svg = HERE / "continuation_lifts.svg"
fig.savefig(svg, metadata={"Date": None})
svg.write_text("\n".join(line.rstrip() for line in svg.read_text().splitlines()) + "\n")
fig.savefig(HERE / "continuation_lifts.png", dpi=180)
print("Wrote continuation_lifts.svg and continuation_lifts.png from the retained comparison records.")
