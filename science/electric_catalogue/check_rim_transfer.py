"""Recover rim-transfer counts by two direct slot turns and compare the receiver records to site-charge arithmetic."""

import argparse
from collections import Counter
import json
from pathlib import Path

import numpy as np

from quark_rims import NativeRims, PIN, RUN, check
from quark_rim_census import ISOLATED
from verify import sha, shard


def direct_counts(m, db):
    ids, a, s, b, t, readable_left, readable_right = np.asarray(db.execute(ISOLATED).fetchall()).T
    inventory = {label: Counter() for label in ("lower", "upper")}
    for sign, readable in ((-1, readable_left), (1, readable_right)):
        for first, slot, turn, opposite_root, opposite_slot in ((a, s, sign, b, t), (b, t, -sign, a, s)):
            near_slot = (slot + turn) % 3
            near = m.graph[first, near_slot]
            far_slot = (m.back[first, near_slot].astype(int) + turn) % 3
            far = m.graph[near, far_slot]

            def retained(items):
                return np.all(m.rows[items, :3] == [1, 1, 1], axis=1) & np.all(
                    m.electric[items, 5:7] == 1, axis=1
                )

            eligible = retained(near) & retained(far)
            holdings = np.column_stack([first[eligible], near[eligible], far[eligible]])
            charge = m.electric[holdings, 6].astype(int)
            slots = m.electric[holdings, 7].astype(int)
            booked = slots != -128
            tapped = np.where(booked, slots, 0)
            other = np.where(booked, m.graph[holdings, tapped], holdings)
            other_slots = m.back[holdings, tapped]
            check(
                np.all(~booked | (m.graph[other, other_slots] == holdings))
                and np.all(~booked | (m.electric[other, 7] == other_slots)),
                "Missing other reservation",
            )
            predicted = m.electric[other, 6].astype(int) - charge
            actual = m.electric[holdings, 3].astype(int) - m.electric[holdings, tapped].astype(int)
            check(
                np.all(~booked | (actual == predicted))
                and np.all(~booked | (m.electric[other, 3] == -m.electric[holdings, 3]))
                and np.all(~booked | (m.electric[holdings, tapped] == m.electric[holdings, 4])),
                "Booking disagreement",
            )
            external = ~np.any(other[:, :, None] == holdings[:, None, :], axis=2)
            one_or_two = np.count_nonzero((booked & external & (predicted != 0))[:, 1:], axis=1)
            halo = np.any(booked & (m.core[other] == 0), axis=1)
            opposite_near_slot = (opposite_slot - turn) % 3
            opposite_near = m.graph[opposite_root, opposite_near_slot]
            opposite_far_slot = (m.back[opposite_root, opposite_near_slot].astype(int) - turn) % 3
            opposite_far = m.graph[opposite_near, opposite_far_slot]
            opposite_rim = np.column_stack((opposite_root, opposite_near, opposite_far))[eligible]
            off_face = ~np.any(other[:, 1:, None] == opposite_rim[:, None, :], axis=(1, 2))
            double_control = (
                (one_or_two == 2)
                & off_face
                & ~booked[:, 0]
                & readable[eligible].astype(bool)
                & (other[:, 1] != other[:, 2])
                & np.all(m.rows[other[:, 1:], 1] <= 1, axis=1)
            )
            for label, own_q in (("lower", -3), ("upper", 0)):
                mask = charge[:, 0] == own_q
                good = mask & ~halo
                c = inventory[label]
                c["eligible_rims"] += int(mask.sum())
                c["double_booking_control_rims"] += int(np.count_nonzero(good & double_control))
                c["halo_rims"] += int((mask & halo).sum())
                for count, key in enumerate(("zero", "one", "two")):
                    c[key + "_visible_exterior_transfers"] += int(
                        np.count_nonzero(good & (one_or_two == count))
                    )
                c["one_visible_and_other_two_unbooked"] += int(
                    np.count_nonzero(good & (one_or_two == 1) & (booked.sum(axis=1) == 1))
                )
    return inventory


def verify(archive, receipt_path):
    receipt = json.loads(receipt_path.read_bytes())
    root = archive / "audits" / (RUN + "-defect-catalogue") / "catalogue"
    catfile = root / "catalogue.json"
    nativefile = archive / RUN / "manifest.json"
    check(
        sha(catfile) == PIN == receipt["catalogue_sha256"]
        and sha(nativefile) == receipt["native_manifest_sha256"],
        "Wrong source",
    )
    cat = json.loads(catfile.read_bytes())
    n = json.loads(nativefile.read_bytes())["owners"]
    m = NativeRims(archive / RUN / "material", n, int(cat["meta"]["boards"][0]["address_base"]))
    for stored in receipt["archive"]["strata"]:
        part = cat["parts"][stored["zero_based_shard"]]
        with shard(root, part, None) as db:
            recomputed = direct_counts(m, db)
        for label, c in recomputed.items():
            check(all(v == stored[label].get(k, 0) for k, v in c.items()), "Different rim counts")
    for label, chamber in receipt["commissioned"]["chambers"].items():
        witness = receipt["archive"]["witnesses"]["double_" + label]
        r1, r2 = witness["booked_routes"][1:]
        dq = [1 - r["peer_settled_charge_thirds"] for r in (r1, r2)]
        before = chamber["opening_region_charge_sum_thirds"]
        for arm, expected in zip(chamber["arms"], ([0, 0], [dq[0], 0], [0, dq[1]], dq), strict=True):
            for step in arm["sweeps"]:
                check(
                    step["near_far_receiver_deltas_thirds"] == expected
                    and step["region_charge_sum_thirds"] == before - sum(expected),
                    "Charge budgets disagree",
                )
            check(arm["restored"], "Inverse comparison missing")
    print("Direct native paths reproduced every archived transfer-count category and both receiver panels.")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("observations", type=Path)
    cli.add_argument("receipt", type=Path)
    args = cli.parse_args()
    verify(args.observations, args.receipt)
