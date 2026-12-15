"""Is light the fastest messenger on the registered law, and which marks of light can one home read?

Driver. Every part writes one partial JSON file; `merge` assembles signal_limit.json with digests.

  python -B signal_limit.py fronts   OBSERVATIONS LEVEL OUT.json            (Part B.1, complete spheres)
  python -B signal_limit.py allpairs OBSERVATIONS LEVEL OUT.json            (the same, every linked contact as source)
  python -B signal_limit.py packets  OUT.json                               (Part B.2)
  python -B signal_limit.py receiver PHOTON_FIELD_DIR CUT OUT.json          (Part B.1 on the windows, Part B.3)
  python -B signal_limit.py marks    PHOTON_FIELD_DIR CUT OBSERVATIONS OUT.json   (Part C)
  python -B signal_limit.py density  OUT.json                               (Part D)
  python -B signal_limit.py merge    OBSERVATIONS CUT OUT.json PARTIAL.json ...

OBSERVATIONS: the `observations` folder of release 20261203-electric-seams-v1 (complete spheres).
CUT: the Level 202 cut level202-r13952 of campaign 20261213-v4-r13952-01.
PHOTON_FIELD_DIR: the photon_field family folder of the Collider (its chart and patch code are read, not changed).
"""

import hashlib
import json
import os
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

PINNED = "1f77fe8bd8b7b1277031a8bfda6b4b3328de1083"
CUT_MANIFEST = "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07"
SEED = 2026121501


def log(s):
    print(s, file=sys.stderr, flush=True)


def sha(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def dump(obj, out):
    with open(out, "w") as f:
        json.dump(obj, f, indent=1, default=lambda o: o.item() if hasattr(o, "item") else str(o))
    log(f"wrote {out}")


def cmd_fronts(observations, level, out):
    from sphere import load
    import fronts
    rng = np.random.default_rng(SEED)
    arr = load(observations, int(level))
    res = {"input": {k: arr[k] for k in ("file", "sha256", "manifest_sha256") if k in arr}}
    for full in (False, True):
        r = fronts.run_level(arr, int(level), full, rng, 12 if int(level) >= 4 else 10 ** 6, log)
        res["full" if full else "registered"] = r
    dump(res, out)


def cmd_allpairs(observations, level, out):
    from sphere import load
    import fronts
    arr = load(observations, int(level))
    res = {"input": {k: arr[k] for k in ("file", "sha256", "manifest_sha256")}}
    res.update(fronts.run_all_pairs(arr, int(level), log))
    dump(res, out)


def cmd_packets(out):
    import packets
    rng = np.random.default_rng(SEED)
    t0 = time.time()
    res = {"K1": packets.k1()}
    log(f"K1 {time.time() - t0:.0f}s")
    res["K2_spectra"] = packets.k2(rng)
    res["K2_spreading"] = [packets.k2_spreading(rng, n=400, sweeps=(20, 40)),
                           packets.k2_spreading(rng, n=400, sweeps=(20, 40)),
                           packets.k2_spreading(rng, n=1201, sweeps=(60, 120))]
    log(f"K2 {time.time() - t0:.0f}s")
    res["K3"] = packets.k3()
    log(f"K3 {time.time() - t0:.0f}s")
    res["K4"] = packets.k4(rng, log=log)
    import math
    sg = res["K1"][0]["largest_group_speed_closed_form"]
    sp = [("neutral stock group speed, alternating calendar", sg),
          ("released exchange strict front (support), alternating calendar", 1.0)]
    for Lr in (3, 4, 5, 6, 7):
        sp.append((f"neutral stock group speed, registered calendar with {Lr} layers per sweep", 2 * sg / Lr))
    sp.append(("field strict front on a regular chart (two contacts per count)", 2.0))
    res["geometry"] = packets.geometry_table(sp)
    res["seconds"] = round(time.time() - t0, 1)
    dump(res, out)


def cmd_receiver(pf_dir, cut, out):
    import receiver
    dump(receiver.run(pf_dir, cut, log), out)


def cmd_marks(pf_dir, cut, observations, out):
    import marks
    dump(marks.run(pf_dir, cut, observations, log), out)


def cmd_density(out):
    import density
    dump(density.run(log), out)


def cmd_merge(observations, cut, out, *parts):
    res = {"question": "Is light the fastest messenger on the registered law reciprocal_seam_v4, and which marks of "
                       "light can one home read?",
           "pinned_commit": PINNED,
           "cut_manifest_sha256_expected": CUT_MANIFEST,
           "cut_manifest_sha256": sha(os.path.join(cut, "manifest.json")),
           "method_sha256": sha(os.path.join(HERE, "METHOD.md")),
           "scripts": {f: sha(os.path.join(HERE, f)) for f in sorted(os.listdir(HERE))
                       if f.endswith(".py")},
           "sphere_manifests": {}}
    for level in (1, 3, 4):
        p = os.path.join(observations, f"level{level}", "manifest.json")
        if os.path.exists(p):
            res["sphere_manifests"][f"level{level}"] = sha(p)
    if os.path.exists(os.path.join(HERE, "METHOD_D.md")):
        res["method_d_sha256"] = sha(os.path.join(HERE, "METHOD_D.md"))
    for p in parts:
        with open(p) as f:
            res[os.path.splitext(os.path.basename(p))[0]] = json.load(f)
    res["criteria"] = verdicts(res)
    dump(res, out)


def verdicts(r):
    """Each criterion of METHOD.md and METHOD_D.md evaluated on the merged results, as fixed in advance."""
    v = {}
    fr = [r[k][e] for k in ("fronts_L1", "fronts_L3", "fronts_L4") if k in r for e in ("registered", "full")]
    v["F1"] = all(x["F1_entries_beyond_radius_one"] == 0 for x in fr)
    v["F2"] = all(x["F2_cone_violations"] == 0 for x in fr) and all(
        r["receiver"][s]["tallies"]["support_violations"] == 0 for s in ("S0", "S1"))
    v["F3"] = all(x["F3_regular_bound"]["before_ceil_half_d"] == 0 for x in fr if "F3_regular_bound" in x)
    v["F4"] = all(x["F4_journal_equals_distance"]["equal"] == x["F4_journal_equals_distance"]["pairs"]
                  for x in fr if "F4_journal_equals_distance" in x)
    v["F5"] = all(x["F5_exchange"]["first_passage_before_distance"] == 0 for x in fr if "F5_exchange" in x)
    v["F6"] = all(x["F6_composite"][o]["exceed_bound"] == 0 for x in fr if "F6_composite" in x
                  for o in ("exchange_first", "field_first"))
    v["F6_wider_than_field_cone_by_one_ring_in_exchange_first_order"] = any(
        x["F6_composite"]["exchange_first"]["exceed_field_cone_by_one"] > 0 for x in fr if "F6_composite" in x)
    v["field_strict_front_never_after_journal"] = all(x["field_vs_journal"]["journal_first"] == 0 for x in fr)
    pk = r["packets"]
    v["K1"] = all(x["max_eigenphase_error"] <= 1e-12 and abs(x["numerical_minus_sin_g"]) < 1e-6 for x in pk["K1"])
    v["K2"] = all(abs(x["relative_deviation"]) <= 0.02 for x in pk["K2_spreading"]) and all(
        x["spectrum_difference"] < 1e-12 for x in pk["K2_spectra"])
    v["K3"] = all(n == 0 for n in pk["K3"]["domination"].values())
    v["K4_random_words_never_before_support"] = all(
        pk["K4"]["random words"][k]["never_before_support"] for k in ("strict", "0.01", "0.001"))
    rc = r["receiver"]
    v["R3"] = all(rc[s]["relay"]["caught_faster_than_all"] == rc[s]["relay"]["listeners_d_ge_3"]
                  and rc[s]["relay"]["fitted_contacts_per_count"] > 2.5 for s in ("S0", "S1"))
    mk = r["marks"]
    c1 = [mk[k] for k in mk if k.startswith("C1_")]
    v["C1_declared_zero_sums"] = all(x["declared"]["listener_counts_with_nonzero_sum"] == 0 for x in c1)
    v["C1_unsigned_curl_caught"] = all(x["abs"]["listener_counts_with_nonzero_sum"] > 0 for x in c1)
    v["C1_seam_mass_caught"] = all(x["seam_mass"]["listener_counts_with_nonzero_sum"] > 0 for x in c1)
    v["C1_colour_control"] = all(x["colour_control_sum_change_thirds"] == 1 for x in c1)
    c2 = mk["C2"]
    tags = [t for t in c2 if t.startswith("L")]
    v["C2_gapless_mu_below_1e-6"] = all(abs(c2[t]["declared"]["mu_median"]) < 1e-6 for t in tags)
    v["C2_face_control_within_10pc"] = {t: abs(c2[t]["face_psi"]["mu_median"] / 0.01 - 1) < 0.1 for t in tags}
    v["C2_seam_control_within_10pc"] = {t: abs(c2[t]["seam_mass"]["mu_median"] / 0.01 - 1) < 0.1 for t in tags}
    c3 = {k: mk[k] for k in mk if k.startswith("C3_")}
    v["C3_predicted_silences_exact"] = all(
        x["a_equal_outward_writes"]["seam_share"] == 0 and x["c_circulation_one_face"]["scalar_share"] == 0
        for x in c3.values())
    v["C3_positive_controls_90pc"] = {k: x["c_circulation_one_face"]["seam_share"] >= 0.9
                                      and x["a_equal_outward_writes"]["scalar_share"] >= 0.9 for k, x in c3.items()}
    d = r["density"]
    bg = {k: x for k, x in d.items() if isinstance(x, dict) and "charges_thirds" in x}
    v["D1"] = all(val["before_support"] == 0 for x in bg.values() for key, val in x.items() if "," in key)
    v["D2"] = any(d["D2_price_changes_fronts"].values())
    v["D3"] = abs(d["D3_planted_perfect_swap"]["0.01"]["speed_contacts_per_count"] - 1) < 1e-9
    f = d["field"]
    ratios = {"strict": 1.0 / f["strict_contacts_per_count_regular_chart"],
              "dilute_long_wave_zigzag": d["dilute_group_speed_alternating"] / f["c_zigzag_contacts_per_count"],
              "dilute_long_wave_armchair": d["dilute_group_speed_alternating"] / f["c_armchair_contacts_per_count"],
              "dilute_long_wave_registered_zigzag": d["dilute_group_speed_registered"] / f["c_zigzag_contacts_per_count"]}
    v["D4_ratios"] = ratios
    v["D4_shared_speed_within_5pc"] = any(abs(x - 1) <= 0.05 for x in ratios.values())
    return v


if __name__ == "__main__":
    cmd = sys.argv[1]
    {"fronts": cmd_fronts, "allpairs": cmd_allpairs, "packets": cmd_packets, "receiver": cmd_receiver, "marks": cmd_marks,
     "density": cmd_density, "merge": cmd_merge}[cmd](*sys.argv[2:])
