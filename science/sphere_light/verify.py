#!/usr/bin/env python3
"""Verifier of science/sphere_light/results.json.

  python3 science/sphere_light/verify.py [--max-level 4] [--work DIR] [--results PATH]

The document keeps one copy of each number (see the lean_* functions of light.py). A check computes the
complete reading and compares every number the document holds. Numbers that only the complete reading
holds are not compared.

Three groups of checks.

  stored    Every derived number of the document is recomputed from the arrays the document stores:
            multiplets and dispersion from the stored eigenvalues, the medium factor and the radius
            table from the multiplets, the torus statistics from the stored samples, the seed scatter
            from the values per seed, the fits of the counting reading from the stored count curves,
            the triangle statistics from the stored excess of every triangle.
  fresh     Every reading of a sphere up to --max-level (default 4) is computed again from the native
            wiring and compared with the pinned one: chart counts, spectra, sky, pulses, the comparison
            with the journal, range and bearing, the bearing floor, lines, counting, triangles. The wiring comes from
            export_wiring.mjs through a pipe, or from DIR/wiring when --work names a folder that holds
            it. Torus samples are solved again, by conjugate gradients and by a direct solve, and the
            cut counts of all samples are drawn again for the regression on the cut fraction.
  controls  Mutants that the checks must reject: unit areas on the pentagons, the step h = 0.6, a step
            beyond the exact limit, one gateway less in the wiring, a second kick one step late, one
            changed torus sample, one changed pinned multiplet, the count of a flat world, a receiver
            that reads its slots in mirror order, a triangle with a corner of the screen inside taken
            for one without.

Levels above --max-level are checked from their stored arrays only. --max-level 8 computes every sphere
again (run times in NOTES.md). Exit status 0 means every check passed and every control was rejected.
"""
import argparse
import copy
import json
import math
import os
import shutil
import subprocess
import sys
import time

import numpy as np

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import chart as chartlib  # noqa: E402
import light  # noqa: E402

REL, ABS = 1e-7, 1e-9             # floats of spectra and of everything derived from stored arrays
LOOSE = {"largest_eigenvalue": 1e-6, "exact_step_limit": 1e-6}      # Lanczos values, relative
FIELD_REL, FIELD_ABS = 1e-6, 1e-7                                   # readings of stepped fields and of line fits
FIT_REL = 1e-5                                                      # parameters of the count fits (the three-parameter fit is ill-conditioned)
LOOSE_ABS = {"offset_steps": 1e-5, "with_offset_offset_steps": 1e-5}    # fitted offsets in steps, absolute
SKIP = {"seconds"}
PRIMARY = (light.PRIMARY_KICK, light.PRIMARY_READER)                # triangle reader of the controls
PREFIX = {"eigenvalues_low"}                                        # lists of which the document keeps the first entries


class Report:
    def __init__(self, quiet=False):
        self.passed, self.failed, self.quiet = 0, [], quiet

    def check(self, name, problems):
        problems = list(problems) if not isinstance(problems, bool) else ([] if problems else ["false"])
        if problems:
            self.failed.append((name, problems))
            print("FAIL  %s: %s%s" % (name, problems[0], " (+%d more)" % (len(problems) - 1) if len(problems) > 1 else ""), flush=True)
        else:
            self.passed += 1
            if not self.quiet:
                print("ok    %s" % name, flush=True)

    def rejected(self, name, problems, detail=""):
        """A control passes when the mutant is rejected."""
        problems = list(problems) if not isinstance(problems, bool) else (["rejected"] if problems else [])
        if problems:
            self.passed += 1
            if not self.quiet:
                print("ok    control rejected: %s%s" % (name, " (" + detail + ")" if detail else ""), flush=True)
        else:
            self.failed.append((name, ["the mutant passed"]))
            print("FAIL  control accepted: %s%s" % (name, " (" + detail + ")" if detail else ""), flush=True)


def plain(value):
    """The reading as the document stores it: rounded, with JSON types."""
    return json.loads(json.dumps(light.rounded(value), sort_keys=True))


def differences(pinned, fresh, rel=REL, abs_tol=ABS, path=""):
    """Mismatches of a pinned reading against a fresh one. Every pinned number must be found again. Integers, texts
    and flags must agree exactly, floats within the tolerances. Keys that only the fresh reading holds are not compared."""
    out = []
    if isinstance(pinned, dict) and isinstance(fresh, dict):
        for key in sorted(set(pinned) - SKIP):
            if key not in fresh:
                out.append("%s/%s is missing in the fresh reading" % (path, key))
                continue
            scale, floor = LOOSE.get(key), LOOSE_ABS.get(key)
            out += differences(pinned[key], fresh[key], scale if scale else rel, floor if floor else abs_tol, path + "/" + key)
    elif isinstance(pinned, list) and isinstance(fresh, list):
        if len(pinned) < len(fresh) and path.rsplit("/", 1)[-1] in PREFIX:
            fresh = fresh[:len(pinned)]
        if len(pinned) != len(fresh):
            out.append("%s has %d against %d entries" % (path, len(pinned), len(fresh)))
        else:
            for i, (a, b) in enumerate(zip(pinned, fresh)):
                out += differences(a, b, rel, abs_tol, "%s[%d]" % (path, i))
    elif isinstance(pinned, bool) or isinstance(fresh, bool) or pinned is None or fresh is None or isinstance(pinned, str) or isinstance(fresh, str):
        if pinned != fresh or type(pinned) is not type(fresh):
            out.append("%s pinned %r, found %r" % (path, pinned, fresh))
    elif isinstance(pinned, int) and isinstance(fresh, int):
        if pinned != fresh:
            out.append("%s pinned %d, found %d" % (path, pinned, fresh))
    else:
        a, b = float(pinned), float(fresh)
        if not abs(a - b) <= abs_tol + rel * max(abs(a), abs(b)):
            out.append("%s pinned %.12g, found %.12g" % (path, a, b))
    return out


class Wirings:
    """Native wiring of spheres: from DIR/wiring when present there with the needed parts, else from export_wiring.mjs.

    The registered sphere of Levels 1 to 5 comes with observer 0's first receipts and with the layout of the screen,
    like the exports behind the pinned readings. Every other sphere comes as wiring alone."""

    def __init__(self, work):
        self.work, self.cache = work, {}
        self.node = shutil.which("node")

    def get(self, level, seed=light.REGISTERED):
        key = (level, seed)
        if key in self.cache:
            return self.cache[key]
        extras = seed == light.REGISTERED and level <= 5
        wiring = None
        if self.work:
            path = light.wiring_path(self.work, level, seed)
            if os.path.exists(path):
                wiring = chartlib.load_wiring(path)
                if extras and not ("receipts" in wiring and "corners" in wiring):
                    wiring = None
        if wiring is None:
            if not self.node:
                raise SystemExit("verify: node is missing. It exports the native wiring (export_wiring.mjs).")
            command = [self.node, os.path.join(HERE, "export_wiring.mjs")] + (["--receipts", "--geometry"] if extras else []) + ["%d:%s" % (level, seed)]
            done = subprocess.run(command, capture_output=True, text=True)
            if done.returncode != 0:
                raise SystemExit("verify: export_wiring.mjs failed: " + done.stderr.strip())
            wiring = chartlib.load_wiring(done.stdout)
        if level <= 5:
            self.cache[key] = wiring
        return wiring


def parse_key(key):
    """'L4_full' or 'L4_registered_s11' -> (level, full, seed)."""
    level = int(key.split("_")[0][1:])
    if key.endswith("_full"):
        return level, True, light.REGISTERED
    return level, False, key.split("_s")[1]


# ---------------------------------------------------------------------------------------------
# Stored arrays
# ---------------------------------------------------------------------------------------------

def stored_spectrum(key, row):
    problems = []
    lam = np.array(row["eigenvalues_low"])
    owners, summary = row["chart"]["owners"], row["chart"]
    fresh = {str(ell): light.multiplet_row(lam, ell, owners) for ell in (1, 2, 3) if (ell + 1) ** 2 <= lam.size}
    problems += differences(row["multiplets"], plain(fresh), path=key + "/multiplets")
    if "dispersion" in row:
        problems += differences(row["dispersion"], plain(light.dispersion_rows(lam, owners, key.endswith("_full"))), path=key + "/dispersion")
    if not abs(row["zero_mode"]) < 1e-9:
        problems.append("%s the constant mode has eigenvalue %g" % (key, row["zero_mode"]))
    if summary["euler"] != 2 or summary["native_pentagons"] != 12 or summary["area_sixths_total"] != 3 * owners:
        problems.append("%s chart counts break the sphere rules" % key)
    if summary["native_faces"] != owners // 2 + 2 or summary["component"] - summary["seams"] + summary["faces"] != 2:
        problems.append("%s chart counts break V - S + F = 2" % key)
    if not row["strict_bound"] <= 12.0 + 1e-12:
        problems.append("%s strict bound %g exceeds 12" % (key, row["strict_bound"]))
    if not light.H ** 2 * row["strict_bound"] < light.STRICT_LIMIT:
        problems.append("%s the declared step lacks the strict bound" % key)
    if not 0.36 * row["strict_bound"] >= light.STRICT_LIMIT:
        problems.append("%s the strict bound admits h = 0.6" % key)
    if "largest_eigenvalue" in row:
        top = row["largest_eigenvalue"]
        if not top <= row["strict_bound"] + 1e-9:
            problems.append("%s largest eigenvalue %g exceeds the strict bound" % (key, top))
        if abs(row["exact_step_limit"] - 2.0 / math.sqrt(top)) > 1e-9:
            problems.append("%s exact step limit differs from 2 / sqrt(largest eigenvalue)" % key)
        if not 0.6 < row["exact_step_limit"] < 0.7:
            problems.append("%s exact step limit %g lies outside (0.6, 0.7)" % (key, row["exact_step_limit"]))
    return problems


def stored_torus(torus):
    problems = []
    for size, row in torus["sizes"].items():
        sx, sy = light.torus_samples(row)
        fresh = plain(light.torus_statistics(sx, sy))
        pinned = {k: row[k] for k in fresh}
        problems += differences(pinned, fresh, 1e-8, 1e-10, "torus/" + size)
        if sx.size != row["samples"] or sy.size != row["samples"]:
            problems.append("torus/%s stores a different number of samples" % size)
        for name, values in (("sigma_x", sx), ("sigma_y", sy)):
            if any(abs(a - b) > 0.51 * light.TORUS_UNIT for a, b in zip(row["first_samples"][name], values)):
                problems.append("torus/%s the first samples differ from the stored millionths (%s)" % (size, name))
    problems += differences(torus["combined"], plain(light.torus_combine(torus["sizes"])), 1e-8, 1e-10, "torus/combined")
    return problems


def pinned_picks(block, seed):
    return {name: row["per_seed"][seed] for name, row in block["readings"].items() if seed in row["per_seed"]}


def stored_seed_scatter(doc):
    problems = []
    for name, picks in (("pulse", light.pulse_picks), ("records", light.records_picks), ("bearing", light.bearing_picks)):
        for level, block in doc["seed_scatter"][name].items():
            path = "seed_scatter/%s/%s" % (name, level)
            for reading, row in block["readings"].items():
                problems += differences(row, plain(light.seed_statistics(row["per_seed"])), FIELD_REL, FIELD_ABS, path + "/" + reading)
            full = doc[name].get("%s_registered_s%s" % (level, light.REGISTERED))
            if full and "refused" not in full:
                problems += differences(pinned_picks(block, light.REGISTERED), plain(picks(full)), FIELD_REL, FIELD_ABS, path + "/registered seed")
    return problems


def stored_counting(doc):
    problems = []
    kick = "shaped_tau%g" % light.COUNT_TAUS[0]
    for key, row in doc["counting"].items():
        R, window, stations = row["radius_ticks_from_spectrum"], row["fit_window_last_step"], row["stations"]["members"]
        if window != int(math.floor(0.5 * math.pi * R)) or row["count_through_step"] != int(math.ceil(math.pi * R)):
            problems.append("counting/%s the fit window differs from a quarter turn at the spectral radius" % key)
        for number, origin in enumerate(row["origins"]):
            for name, block in origin["kicks"].items():
                for rule in ("half_of_own_maximum", "fixed_threshold"):
                    pinned = block[rule]
                    fresh = light.count_block(pinned["count"], pinned["stations_reached"], stations, R, window)
                    problems += differences(pinned, plain(fresh), FIT_REL, FIELD_ABS, "counting/%s/origin %d/%s/%s" % (key, number, name, rule))
                    if any(b < a for a, b in zip(pinned["count"][:-1], pinned["count"][1:])) or pinned["count"][-1] > pinned["stations_reached"]:
                        problems.append("counting/%s origin %d %s %s: the count falls or exceeds the stations reached" % (key, number, name, rule))
        problems += differences(row["over_origins"], plain(light.counting_summary(row["origins"], kick)), FIT_REL, FIELD_ABS, "counting/%s/over_origins" % key)
        if key.endswith("_full"):
            problems += differences(row["corner_origin_on_a_flat_faced_icosahedron"], plain(light.icosahedron_corner_count(R, window, stations)),
                                    FIT_REL, FIELD_ABS, "counting/%s/corner origin" % key)
    return problems


def stored_triangles(doc):
    problems = []
    for key, row in doc["triangles"].items():
        members, geometry = row["stations"]["members"], row["geometry"]
        for kind, g in geometry.items():
            shape = (g["centres"], len(g["turns_degrees"]))
            if shape[0] * shape[1] != g["triangles"] or len(g["stations_inside"]) != g["triangles"]:
                problems.append("triangles/%s/%s the lists differ from centres times turns" % (key, kind))
            first = list(g["turns_degrees"]).index(0.0)
            if abs(sum(g["first"]["angles_on_the_light_sky_degrees"]) - 180.0 - g["excess_on_the_light_sky_degrees"][first]) > 1e-6:
                problems.append("triangles/%s/%s the first triangle's angles on the light sky differ from its excess there" % (key, kind))
        for kick, block in row["kicks"].items():
            for name, entry in block["readers"].items():
                path = "triangles/%s/%s/%s" % (key, kick, name)
                for kind, g in geometry.items():
                    shape = (g["centres"], len(g["turns_degrees"]))
                    pinned = entry[kind]
                    expected = np.array([720.0 * n / members for n in g["stations_inside"]])
                    if abs(float(expected.mean()) - pinned["mean_excess_from_count_degrees"]) > 1e-6:
                        problems.append(path + "/" + kind + " the mean excess from the count differs from 720 degrees * stations inside / members")
                    if "excess_degrees" in pinned:
                        fresh = plain(light.kind_summary(np.array(pinned["excess_degrees"]), expected, shape))
                        problems += differences({k: pinned[k] for k in fresh}, fresh, FIELD_REL, FIELD_ABS, path + "/" + kind)
                    if "first" in pinned:
                        one = pinned["first"]
                        index = list(g["turns_degrees"]).index(0.0)
                        if (abs(sum(one["angles_degrees"]) - one["sum_degrees"]) > 1e-6 or abs(one["sum_degrees"] - 180.0 - one["excess_degrees"]) > 1e-6
                                or abs(one["excess_degrees"] - pinned["excess_degrees"][index]) > 1e-6
                                or abs(one["excess_from_count_degrees"] - expected[index]) > 1e-6
                                or abs(one["excess_degrees"] - one["excess_from_count_degrees"] - one["excess_minus_count_degrees"]) > 1e-6):
                            problems.append(path + "/" + kind + " the first triangle's numbers disagree with each other")
                a, b, d = entry["pentagon_inside"], entry["no_pentagon_inside"], entry["pentagon_inside_minus_none"]
                if (abs(a["mean_excess_degrees"] - b["mean_excess_degrees"] - d["mean_degrees"]) > 1e-6
                        or abs(math.hypot(a["standard_error_degrees"], b["standard_error_degrees"]) - d["standard_error_degrees"]) > 1e-6):
                    problems.append(path + " the difference of the two kinds disagrees with their means")
                floor = entry.get("propagated_from_reading_9")
                if floor and abs(floor["excess_error_degrees"] - math.sqrt(6.0) * floor["bearing_rms_degrees"]) > 1e-6:
                    problems.append(path + " the propagated error differs from sqrt(6) times the bearing error")
                if floor:
                    pinned_floor = light.bearing_floors(doc["bearing"].get(key)).get(kick, {}).get(name)
                    if not pinned_floor or abs(pinned_floor["rms_degrees"] - floor["bearing_rms_degrees"]) > 1e-6:
                        problems.append(path + " the bearing error differs from the one of reading 9")
    return problems


def stored_checks(doc, report):
    for key, row in sorted(doc["spectrum"].items()):
        report.check("stored spectrum %s" % key, stored_spectrum(key, row))
    report.check("stored medium factor table", differences(doc["medium"], plain(light.medium_table(doc["spectrum"])), path="medium"))
    report.check("stored torus statistics", stored_torus(doc["torus"]))
    report.check("stored radius table", differences(doc["radius"], plain(light.radius_table(doc["spectrum"], doc["torus"])), 1e-7, 1e-8, "radius"))
    report.check("stored medium factor against the torus",
                 differences(doc["medium_against_torus"], plain(light.medium_against_torus(doc["medium"], doc["torus"])), 1e-6, 1e-7, "medium_against_torus"))
    shift = {key: {ell: value - doc["spectrum"][key]["multiplets"][ell]["round_unit_mean"] for ell, value in row["round_unit_mean"].items()}
             for key, row in doc["spectrum_island_rule_hole"].items() if key in doc["spectrum"]}
    report.check("stored shift of the island rule", differences(doc["island_rule_shift"], plain(shift), 1e-6, 1e-10, "island_rule_shift"))
    flags = []
    for key, row in doc["pulse"].items():
        if "two_pulse" in row:
            two = row["two_pulse"]
            if not (two["delayed_record_equals_moved_record_bitwise"] and two["stations_with_delayed_arrival_exactly_gap_later"] == two["stations"]
                    and two["stations_with_second_arrival_exactly_gap_later"] == two["stations"]):
                flags.append("%s two-pulse test" % key)
            if not row["superposition"]["superposed_minus_direct_run"] < 1e-12:
                flags.append("%s superposition" % key)
    for key, row in doc["records"].items():
        if row.get("first_receipts_equal_gateway_distance") is False:
            flags.append("%s first receipts differ from the gateway distance" % key)
    report.check("stored two-pulse, superposition and first-receipt flags", flags)
    report.check("stored seed scatter of pulse, journal and bearing readings", stored_seed_scatter(doc))
    report.check("stored counting reading: fits from the stored count curves", stored_counting(doc))
    report.check("stored triangle reading: statistics from the stored excess of every triangle", stored_triangles(doc))
    report.check("stored triangle means against area / R^2",
                 differences(doc["triangle_means"], plain(light.triangle_means(doc["triangles"])), FIELD_REL, FIELD_ABS, "triangle_means"))


# ---------------------------------------------------------------------------------------------
# Fresh readings
# ---------------------------------------------------------------------------------------------

def fresh_checks(doc, report, wirings, limit):
    skipped = []
    for key, row in sorted(doc["spectrum"].items()):
        level, full, seed = parse_key(key)
        if level > limit:
            skipped.append("spectrum " + key)
            continue
        fresh = light.spectrum_reading(wirings.get(level, seed), full, largest="largest_eigenvalue" in row)
        report.check("fresh chart and spectrum %s" % key, differences(row, plain(fresh), path=key))
    for key, row in sorted((doc.get("spectrum_island_rule_hole") or {}).items()):
        level, full, seed = parse_key(key)
        if level > limit:
            skipped.append("island rule " + key)
            continue
        fresh = light.hole_summary(light.spectrum_reading(wirings.get(level, seed), full, islands="hole", largest=False))
        report.check("fresh island rule 'hole' %s" % key, differences(row, plain(fresh), path=key))
    for key, row in sorted(doc["sky"].items()):
        level, full, seed = parse_key(key)
        if level > limit:
            skipped.append("sky " + key)
            continue
        report.check("fresh sky %s" % key, differences(row, plain(light.sky_reading(wirings.get(level, seed), full)), FIELD_REL, FIELD_ABS, key))
    for key, row in sorted(doc["pulse"].items()):
        level, full, seed = parse_key(key)
        if level > limit:
            skipped.append("pulse " + key)
            continue
        pulse, records = light.pulse_reading(wirings.get(level, seed), full)
        report.check("fresh pulse %s" % key, differences(row, plain(pulse), FIELD_REL, FIELD_ABS, key))
        report.check("fresh light against journal %s" % key, differences(doc["records"][key], plain(records), FIELD_REL, FIELD_ABS, key))
        if key in doc["bearing"]:
            fresh = light.bearing_reading(wirings.get(level, seed), full, light.pulse_fits(pulse))
            report.check("fresh range and bearing %s" % key, differences(doc["bearing"][key], plain(fresh), FIELD_REL, FIELD_ABS, key))
    scatter = doc["seed_scatter"]
    for level_key in sorted(scatter["pulse"]):
        level = int(level_key[1:])
        seeds = sorted(set().union(*[set(row["per_seed"]) for row in scatter["pulse"][level_key]["readings"].values()]) - {light.REGISTERED})
        if level > limit:
            skipped += ["seed scatter %s seed %s" % (level_key, seed) for seed in seeds]
            continue
        for seed in seeds:
            pulse, records = light.pulse_reading(wirings.get(level, seed), False)
            problems = differences(pinned_picks(scatter["pulse"][level_key], seed), plain(light.pulse_picks(pulse)), FIELD_REL, FIELD_ABS, "pulse")
            problems += differences(pinned_picks(scatter["records"][level_key], seed), plain(light.records_picks(records)), FIELD_REL, FIELD_ABS, "records")
            block = scatter["bearing"].get(level_key)
            if block and (seed in block["refused"] or pinned_picks(block, seed)):
                fresh = light.bearing_reading(wirings.get(level, seed), False, light.pulse_fits(pulse))
                problems += differences(block["refused"].get(seed), fresh["receiver"].get("refused"), path="bearing/refused")
                problems += differences(pinned_picks(block, seed), plain(light.bearing_picks(fresh)), FIELD_REL, FIELD_ABS, "bearing")
            report.check("fresh pulse, journal and bearing picks %s seed %s" % (level_key, seed), problems)
    for key, row in sorted((doc.get("bearing_floor") or {}).items()):
        level, full, seed = parse_key(key)
        if level > limit:
            skipped.append("bearing floor " + key)
            continue
        report.check("fresh bearing floor %s" % key, differences(row, plain(light.floor_reading(wirings.get(level, seed), full)), FIELD_REL, FIELD_ABS, key))
    for key, row in sorted(doc["lines"].items()):
        level, full, seed = parse_key(key)
        if level > limit:
            skipped.append("lines " + key)
            continue
        fresh = light.lines_reading(wirings.get(level, seed), full, steps=row["steps"])
        report.check("fresh lines %s" % key, differences(row, plain(fresh), FIELD_REL, 2e-5, key))
    for key, row in sorted(doc["counting"].items()):
        level, full, seed = parse_key(key)
        if level > limit:
            skipped.append("counting " + key)
            continue
        report.check("fresh counting %s" % key, differences(row, plain(light.counting_reading(wirings.get(level, seed), full)), FIT_REL, FIELD_ABS, key))
    for key, row in sorted(doc["triangles"].items()):
        level, full, seed = parse_key(key)
        if level > limit:
            skipped.append("triangles " + key)
            continue
        fresh = light.triangle_reading(wirings.get(level, seed), full, light.bearing_floors(doc["bearing"].get(key)))
        report.check("fresh triangles %s" % key, differences(row, plain(fresh), FIELD_REL, FIELD_ABS, key))
    return skipped


def fresh_torus(doc, report, limit):
    torus = doc["torus"]
    uncut = light.torus_sample(16, np.full(3 * 16 * 16 // 2, 2 ** 63, dtype=np.uint64))
    report.check("torus calibration: the uncut honeycomb reads sigma_x = 3 sigma_y = 1",
                 abs(uncut["sigma_x"] - 1.0) < 1e-12 and abs(uncut["sigma_y"] - 1.0) < 1e-12)
    for size, row in sorted(torus["sizes"].items(), key=lambda item: int(item[0])):
        L = int(size)
        count = 3 if L <= 200 else (1 if limit < 6 else 3)
        problems = []
        for k, raw in enumerate(light.torus_words(L, torus["seed"], count)):
            fresh = light.torus_sample(L, raw)
            for name in ("sigma_x", "sigma_y"):
                if abs(fresh[name] - row["first_samples"][name][k]) > 2e-9:
                    problems.append("L=%d sample %d %s pinned %.9f, found %.9f" % (L, k, name, row["first_samples"][name][k], fresh[name]))
                if abs(fresh[name] - light.TORUS_UNIT * row[name + "_millionths"][k]) > 0.51 * light.TORUS_UNIT:
                    problems.append("L=%d sample %d %s differs from the stored millionths" % (L, k, name))
            if L <= 200:
                direct = light.torus_sample(L, raw, direct=True)
                if abs(direct["sigma_x"] - fresh["sigma_x"]) > 1e-9 or abs(direct["sigma_y"] - fresh["sigma_y"]) > 1e-9:
                    problems.append("L=%d sample %d: conjugate gradients and the direct solve differ" % (L, k))
        report.check("fresh torus samples L=%d (%d of %d)" % (L, count, row["samples"]), problems)
    report.check("fresh torus regression on the cut fraction (cut counts drawn again)",
                 differences(torus["control"], plain(light.torus_control(torus)), 1e-6, 1e-8, "torus/control"))


# ---------------------------------------------------------------------------------------------
# Controls that must be rejected
# ---------------------------------------------------------------------------------------------

def raw_growth(chart, h, steps=4000):
    """Largest field energy over `steps` raw steps (no admission test), relative to the start."""
    area = chart.area()
    C, Ct = chart.C.tocsr(), chart.C.T.tocsr()
    rng = np.random.default_rng(1)
    E, b = rng.standard_normal(chart.S), np.zeros(chart.F)
    start = top = float(E @ E)
    for _ in range(steps):
        b -= (h / area) * (Ct @ E)
        E += h * (C @ b)
        top = max(top, float(E @ E + b @ (area * b)))
        if top > 1e30 * start:
            break
    return top / start


def controls(doc, report, wirings):
    w4, w3 = wirings.get(4), wirings.get(3)
    registered4, registered3 = "L4_registered_s" + light.REGISTERED, "L3_registered_s" + light.REGISTERED
    for key, full in (("L4_full", True), (registered4, False)):
        pinned = doc["spectrum"][key]
        mutant = plain(light.spectrum_reading(w4, full, area_rule="unit", largest=False))
        shift = mutant["multiplets"]["1"]["round_unit_mean"] - pinned["multiplets"]["1"]["round_unit_mean"]
        problems = differences({"multiplets": pinned["multiplets"]}, {"multiplets": mutant["multiplets"]}, path=key)
        report.rejected("unit areas on the pentagons, %s" % key, bool(problems) and abs(shift) > 100 * (ABS + REL), "l = 1 value moves by %+.3e" % shift)
    refused = []
    for level in (1, 2, 3, 4):
        for full in (False, True):
            chart = chartlib.build(wirings.get(level), full=full)
            light.Stepper(chart, light.H)
            try:
                light.Stepper(chart, 0.6)
            except ValueError:
                refused.append((level, full))
    report.rejected("the step h = 0.6 on the charts of Levels 1 to 4", len(refused) == 8, "refused by the strict bound on %d of 8 charts" % len(refused))
    for full in (False, True):
        chart = chartlib.build(w3, full=full)
        name = "full" if full else "registered"
        inside, beyond = raw_growth(chart, 0.6), raw_growth(chart, 0.7)
        report.check("the raw step h = 0.6 stays bounded on Level 3 %s (largest energy %.2f of the start)" % (name, inside), inside < 10.0)
        report.rejected("the raw step h = 0.7 on Level 3 %s" % name, beyond > 1e12, "energy grows by a factor above 1e12")
    mutant = dict(w3)
    mutant["enrolled"] = w3["enrolled"].copy()
    slot = int(np.flatnonzero(w3["enrolled"][0])[0])
    mutant["enrolled"][0, slot] = False
    mutant["enrolled"][w3["peers"][0, slot], w3["back"][0, slot]] = False
    fresh = plain(light.spectrum_reading(mutant, False, largest=False))
    report.rejected("one gateway of observer 0 taken out of the Level 3 wiring", differences(doc["spectrum"][registered3]["chart"], fresh["chart"]))
    chart = chartlib.build(w3)
    stepper = light.Stepper(chart)
    face, steps, gap = int(chart.face[0]), 120, light.PULSE_GAP
    single = light.drive(stepper, face, [1.0], steps)
    exact, late = np.zeros(gap + 1), np.zeros(gap + 2)
    exact[gap] = late[gap + 1] = 1.0
    report.check("a kick %d steps later gives the record moved by %d steps, bitwise" % (gap, gap),
                 np.array_equal(light.drive(stepper, face, exact, steps)[gap:], single[:-gap]))
    report.rejected("a second kick one step late against the moved record",
                    not np.array_equal(light.drive(stepper, face, late, steps)[gap:], single[:-gap]))
    mutant = copy.deepcopy(doc["torus"])
    first = sorted(mutant["sizes"], key=int)[0]
    mutant["sizes"][first]["sigma_x_millionths"][0] += 100
    report.rejected("one stored torus sample changed by 1e-4", stored_torus(mutant))
    mutant = copy.deepcopy(doc["spectrum"][registered4])
    mutant["multiplets"]["1"]["round_unit_mean"] += 1e-6
    report.rejected("the pinned l = 1 value of %s changed by 1e-6" % registered4, stored_spectrum(registered4, mutant))

    # Reading 10. The count of a flat world with the same cell area, and the flat curve at the measured radius.
    kick = "shaped_tau%g" % light.COUNT_TAUS[0]
    for key in (registered4, "L4_full"):
        row = doc["counting"][key]
        R, window = row["radius_ticks_from_spectrum"], row["fit_window_last_step"]
        for number, origin in enumerate(row["origins"]):
            pinned = origin["kicks"][kick]["half_of_own_maximum"]
            curves = pinned["curves_without_free_parameter"]
            residual = pinned["fit_sphere"]["rms_over_last_count"] * curves["count_at_window_end"]
            excess = (curves["flat_at_window_end"] - curves["count_at_window_end"]) / residual
            ratio = pinned["fit_flat"]["rms_over_last_count"] / pinned["fit_sphere"]["rms_over_last_count"]
            report.rejected("the flat curve at the measured radius, %s origin %d" % (key, number), excess > 5.0 and ratio > 2.0,
                            "at the end of the window it lies %.0f fit residuals above the count; best flat curve: %.1f times the residual of the sphere fit" % (excess, ratio))
        pinned = row["origins"][0]["kicks"][kick]["half_of_own_maximum"]
        t = np.arange(len(pinned["count"]), dtype=np.float64)
        flat_world = np.floor(math.pi * t * t / pinned["cell_area_per_station_reached"]).astype(np.int64)
        mutant = light.fit_count(flat_world, window)["curvature"] * R * R
        report.rejected("the count of a flat world with the same cell area, %s" % key,
                        abs(mutant) < 0.05 and abs(pinned["fit_sphere"]["curvature_times_spectral_radius_squared"] - mutant) > 0.5,
                        "its fitted curvature times R^2 is %+.4f against the pinned %.3f" % (mutant, pinned["fit_sphere"]["curvature_times_spectral_radius_squared"]))

    # Reading 11. A receiver that reads its slots in mirror order, and the two kinds of triangle on the regular screen.
    pinned = doc["triangles"][registered4]["kicks"][PRIMARY[0]]["readers"][PRIMARY[1]]
    mirror = light.triangle_reading(w4, False, {}, mirror=True)["kicks"][PRIMARY[0]]["readers"][PRIMARY[1]]
    moved = mirror["all_triangles"]["mean_excess_degrees"] - pinned["all_triangles"]["mean_excess_degrees"]
    spread = pinned["all_triangles"]["standard_deviation_of_excess_minus_count_degrees"] / math.sqrt(pinned["all_triangles"]["triangles"])
    report.rejected("receivers that read slots 0 and 1 in exchanged order, %s" % registered4, abs(moved) > 5.0 * spread,
                    "the mean excess moves by %+.0f degrees, %.0f standard errors" % (moved, abs(moved) / spread))
    for key in sorted(doc["triangles"]):
        if not key.endswith("_full"):
            continue
        entry = doc["triangles"][key]["kicks"][PRIMARY[0]]["readers"][PRIMARY[1]]
        d = entry["pentagon_inside_minus_none"]
        resolved = abs(d["mean_degrees"]) > 3.0 * d["standard_error_degrees"]
        detail = "%s: excess with a corner inside minus excess without: %.1f +- %.1f degrees" % (key, d["mean_degrees"], d["standard_error_degrees"])
        if resolved:
            report.rejected("a triangle with a corner of the screen inside taken for one without", True, detail)
        else:
            print("note  the reader does not separate the two kinds of triangle at three standard errors (%s)" % detail, flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--results", default=os.path.join(HERE, "results.json"))
    parser.add_argument("--work", default=os.environ.get("SPHERE_LIGHT_WORK"), help="folder with wiring/ exports to reuse (optional)")
    parser.add_argument("--max-level", type=int, default=4, help="highest level whose readings are computed again (default 4)")
    parser.add_argument("--quiet", action="store_true", help="print failures and the summary only")
    args = parser.parse_args()
    began = time.time()
    with open(args.results) as handle:
        doc = json.load(handle)
    report = Report(args.quiet)
    report.check("schema and declared step", doc["schema"] == "ldc.sphere-light.v1" and doc["schedule"]["h"] == "1/3")
    stored_checks(doc, report)
    wirings = Wirings(args.work)
    skipped = fresh_checks(doc, report, wirings, args.max_level)
    fresh_torus(doc, report, args.max_level)
    controls(doc, report, wirings)
    if skipped:
        print("levels above %d: %d readings checked from stored arrays only (use --max-level 8 to compute them again)" % (args.max_level, len(skipped)))
    print("verify: %d checks passed, %d failed, %.0f s" % (report.passed, len(report.failed), time.time() - began))
    sys.exit(1 if report.failed else 0)


if __name__ == "__main__":
    main()
