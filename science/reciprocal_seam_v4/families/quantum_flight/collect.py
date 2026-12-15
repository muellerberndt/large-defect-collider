#!/usr/bin/env python3
"""Collect the result files of METHOD.md and SETTLED.md, with the extras of NOTE.md, into quantum_flight.json.

    collect.py RUNS

RUNS holds first.json and second.json (evaluate.py), settled_first.json and settled_second.json (evaluate_settled.py on the
runs of settled_rest.py and more_quanta.py), kick_first.json and kick_second.json (the same on the runs of settled.py, whose
field starts with a kick), more_quanta.json (the largest L with two, three and four quanta, and without division by the kept
probability), widths_first.json and widths_second.json (widths of the 16 groups nearest to the centre), variants_0.json and
variants_2.json (variants.py), uniform.json (the run of flight.py on the sheet of uniform.py), and first_count_first.json and
first_count_second.json (first_count.py).
"""
import json, sys
from pathlib import Path

here, runs = Path(__file__).resolve().parent, Path(sys.argv[1])


def read(name):
    p = runs / (name + ".json")
    return json.loads(p.read_text()) if p.exists() else None


def slim(x, digits=7):
    if isinstance(x, float):
        return float(f"{x:.{digits}g}")
    if isinstance(x, dict):
        return {k: slim(v, digits) for k, v in x.items()}
    return [slim(v, digits) for v in x] if isinstance(x, list) else x


def short(x):
    """Result of evaluate_settled.py without its curves."""
    return x and dict(x, receivers=[{k: v for k, v in g.items() if not k.startswith("curve")} for g in x["receivers"]])


names = ("first", "second", "settled_first", "settled_second", "kick_first", "kick_second", "more_quanta", "widths_first", "widths_second", "variants_0", "variants_2", "uniform", "first_count_first", "first_count_second")
out = dict(
    law="reciprocal_seam_v4", cut="level202-r13952", release="20261203-electric-seams-v1", shot=0,
    prepared=dict(first_region=read("first"), second_region=read("second")),
    settled=dict(first_region=read("settled_first"), second_region=read("settled_second")),
    after_the_runs=dict(
        settled_first_program=dict(first_region=short(read("kick_first")), second_region=short(read("kick_second"))),
        settled_more_quanta=read("more_quanta"),
        settled_first_possible_count=dict(first_region=read("first_count_first"), second_region=read("first_count_second")),
        widths=dict(first_region=read("widths_first"), second_region=read("widths_second")),
        variants_of_the_joint_step=dict(receiver_0=read("variants_0"), receiver_2=read("variants_2")),
        uniform_sheet=read("uniform")),
)
(here / "quantum_flight.json").write_text(json.dumps(slim(out), indent=1) + "\n")
print((here / "quantum_flight.json").stat().st_size, "bytes;", "missing:", [k for k in names if read(k) is None])
