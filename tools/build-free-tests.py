"""Equal visits, local barriers, stationary product costs and free crossing prices."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess

PIN = "ccb1731f7e8c10466f356eaa1dc150a646ca921e"
ROOT = Path(__file__).resolve().parents[1]
RER = ROOT.parent / "reverse-engineering-reality"
BASE = "model/candidate_laws/reciprocal_seam/openwave/"
OUT = ROOT / "docs/LSS/data/observer-readings/free-tests.json"
TESTS = {
    "wholeOpening": "row_04/whole_opening/result.json",
    "collectiveCharge": "row_13/collective_charge/result.json",
    "upperCost": "row_14/upper_cost/result.json",
    "sourceScale": "row_23/source_scale/result.json",
    "terminalLine": "row_04/terminal_line/result.json",
    "freeGroups": "row_13/free_groups/result.json",
    "recoilAccount": "row_14/recoil_account/result.json",
    "phaseResponse": "row_23/phase_response/result.json",
    "localCurrent": "row_04/local_current/result.json",
    "passiveGroups": "row_13/passive_groups/result.json",
    "groupInertia": "row_14/group_inertia/result.json",
    "pairedDelivery": "row_14/group_inertia/paired/result.json",
    "intrinsicWork": "row_23/intrinsic_work/result.json",
    "materialSignal": "row_04/material_signal/result.json",
    "protectedRoute": "row_13/protected_route/result.json",
    "bareReference": "row_14/bare_reference/result.json",
    "chargeClock": "row_23/charge_clock/result.json",
    "bothParities": "row_04/both_parities/result.json",
    "neutralIdentity": "row_13/neutral_identity/result.json",
    "stockPrice": "row_14/stock_price/result.json",
    "phaseScale": "row_23/phase_scale/result.json",
    "clockedImpulses": "row_04/clocked_impulses/result.json",
    "mobilePartner": "row_13/mobile_partner/result.json",
    "partnerReference": "row_14/partner_reference/result.json",
    "closedPrice": "row_23/closed_price/result.json",
    "receiverFirst": "row_04/receiver_first/result.json",
    "carriedGroups": "row_13/carried_groups/result.json",
    "boundaryRecoil": "row_14/boundary_recoil/result.json",
    "localThreshold": "row_23/local_threshold/result.json",
    "twoReturns": "row_04/two_returns/result.json",
    "relocationWork": "row_13/relocation_work/result.json",
    "relativeMotion": "row_14/relative_motion/result.json",
    "delayedWork": "row_23/delayed_work/result.json",
    "publicSignal": "row_04/public_signal/result.json",
    "materialLoss": "row_13/material_loss/result.json",
    "independentOffset": "row_14/independent_offset/result.json",
    "privateTransfer": "row_23/private_transfer/result.json",
    "privateSignal": "row_04/private_signal/result.json",
    "isolatedGroups": "row_13/isolated_groups/result.json",
    "splitClocks": "row_13/isolated_groups/clocks.json",
    "isolatedResponse": "row_14/isolated_response/result.json",
    "dressedScale": "row_23/dressed_scale/result.json",
    "collisions": "row_13/colour_selection/collisions/result.json",
    "ordinarySignal": "row_04/ordinary_signal/result.json",
    "colourSelection": "row_13/colour_selection/result.json",
    "ordinaryMass": "row_14/ordinary_mass/result.json",
    "ordinaryScale": "row_23/ordinary_scale/result.json",
    "localInput": "row_04/local_input/result.json",
    "fieldTags": "row_13/field_tags/result.json",
    "sharpReference": "row_14/sharp_reference/result.json",
    "dynamicScale": "row_23/dynamic_scale/result.json",
    "localCopies": "row_04/local_copies/result.json",
    "sharpFloor": "row_13/sharp_floor/result.json",
    "sharpSource": "row_13/sharp_floor/source/result.json",
    "sharpPositive": "row_13/sharp_floor/positive/result.json",
    "opposite": "row_14/opposite_work/result.json",
    "chargeProbe": "row_23/charge_probe/result.json",
    "selection": "row_04/selection_free/result.json",
    "shared": "row_13/shared_phase/result.json",
    "paired": "row_14/paired_mass/result.json",
    "responseFree": "row_23/free_response/result.json",
    "passive": "row_04/passive_origin/result.json",
    "interaction": "row_13/free_interaction/result.json",
    "basis": "row_13/free_interaction/basis.json",
    "flavours": "row_13/free_interaction/flavours.json",
    "clockOrigin": "row_14/common_origin/result.json",
    "chargeOrigin": "row_23/charge_origin/result.json",
    "blind": "row_04/blind_origin/result.json",
    "drive": "row_13/bounded_drive/result.json",
    "standard": "row_14/release_standard/result.json",
    "charged": "row_23/charged_standard/result.json",
    "resolve": "row_04/source_resolve/result.json",
    "motion": "row_13/common_motion/result.json",
    "mixed": "row_13/common_motion/mixed.json",
    "joint": "row_14/common_response/result.json",
    "scale": "row_23/scale_response/result.json",
    "local": "row_04/local_flight/result.json",
    "intact": "row_13/intact_release/result.json",
    "recoil": "row_14/recoil_reference/result.json",
    "edge": "row_23/charged_edge/result.json",
    "reference": "row_04/paired_receiver/result.json",
    "spectrum": "row_13/radiation_exchange/spectrum.json",
    "match": "row_13/radiation_exchange/match.json",
    "supply": "row_13/radiation_exchange/supply.json",
    "mass": "row_14/equal_return/result.json",
    "response": "row_23/three_openings/result.json",
    "binary": "row_04/equal_visit/binary.json",
    "change": "row_13/first_change/result.json",
    "delay": "row_23/port_delay/result.json",
    "lines": "row_04/equal_visit/lines.json",
    "work": "row_23/free_crossing/work.json",
    "visit": "row_04/equal_visit/result.json",
    "barrier": "row_13/free_barrier/receipt.json",
    "rest": "row_14/common_rest/result.json",
    "crossing": "row_23/free_crossing/result.json",
}


def safe_integer(text):
    value = int(text)
    return value if abs(value) < 2**53 else text


def check_visits(result, raw):
    visit = result["visit"]
    assert sha256(raw).hexdigest() == visit["source_sha256"]
    trials = json.loads(raw)
    assert trials["release"] == visit["release"]
    assert trials["register_sha256"] == result["rest"]["index_sha256"]
    assert [x["manifest_sha256"] for x in trials["charts"]] == visit["manifests"]

    def check(rows, summary):
        live = [x for x in rows if x[3]]
        assert len(rows) == summary["contacts"] and len(live) == summary["launching"]
        assert (
            abs(
                sum(x[3] for x in rows) / len(rows) / trials["unit"]
                - summary["mean_success"]
            )
            < 6e-12
        )
        assert (
            abs(min(x[7] for x in live) / trials["unit"] - summary["detector_lower"])
            < 6e-12
        )
        assert (
            abs(max(x[10] for x in live) / trials["unit"] - summary["marked_max"])
            < 6e-12
        )
        assert [f["wait"] for f in summary["frozen"]] == trials["waits"]

    all_rows = []
    for chart, summary in zip(trials["charts"], visit["levels"], strict=True):
        check(chart["rows"], summary)
        assert summary["contacts"] - summary["launching"] == chart["bridges"]
        all_rows.extend(chart["rows"])
    check(all_rows, visit["all"])
    check([x for x in all_rows if x[2]], visit["native"])


def check_crossing(crossing):
    previous = json.loads((OUT.parent / "confined-and-mediated.json").read_bytes())
    assert crossing["manifest_sha256"] == previous["birth"]["manifest_sha256"]
    for key, source in (("phases", "birth"), ("series", "traces"), ("shots", "single")):
        assert crossing["hashes"][key] == previous["inputs"][source]["sha256"]
    assert (
        crossing["hashes"]["pairs"]
        == sha256((OUT.parent / "pairs.json").read_bytes()).hexdigest()
    )
    expected = sorted(
        (r["faces"], r["owners"], c["owners"], s)
        for r in previous["birth"]["records"]
        for c in r["controls"]
        for s in ([0, 1] if len(r["controls"]) == 2 else [None])
    )
    actual = sorted(
        (x["faces"], x["to"], x["writer"], x["other"]) for x in crossing["comparisons"]
    )
    assert actual == expected


def build(local=False):
    def read(path):
        if local:
            return (RER / BASE / path).read_bytes()
        return subprocess.check_output(
            ["git", "show", PIN + ":" + BASE + path], cwd=RER
        )

    result = dict(schema="oph.free-tests.v1", archived=False, revision=PIN, inputs={})
    for key, path in TESTS.items():
        raw = read(path)
        result["inputs"][key] = dict(
            sha256=sha256(raw).hexdigest(),
            file=Path(path).name,
            url=f"https://github.com/FloatingPragma/observer-patch-holography/tree/{PIN}/{BASE}{path.rsplit('/', 1)[0]}",
        )
        result[key] = json.loads(raw, parse_int=safe_integer)
    assert (
        result["barrier"]["manifest_sha256"]
        == result["rest"]["manifest_sha256"]
        == result["visit"]["manifests"][0]
    )
    assert (
        result["visit"]["release"]
        == result["barrier"]["release"]
        == result["crossing"]["release"]
    )
    check_visits(result, read("row_04/equal_visit/trials.json"))
    assert result["work"]["parent_sha256"] == result["inputs"]["crossing"]["sha256"]
    assert result["work"]["manifest_sha256"] == result["crossing"]["manifest_sha256"]
    assert result["lines"]["manifest_sha256"] == result["visit"]["manifests"][0]
    binary = result["binary"]
    assert binary["source_sha256"] == result["visit"]["source_sha256"]
    assert binary["manifests"] == result["visit"]["manifests"]
    assert binary["all"]["contacts"] == result["visit"]["all"]["launching"]
    assert (
        result["change"]["manifest_sha256"]
        == binary["manifests"][0]
        == result["delay"]["manifest_sha256"]
    )
    assert result["change"]["index_sha256"] == result["rest"]["index_sha256"]
    assert (
        result["delay"]["archive_sha256"]
        == json.loads(read("row_04/equal_visit/trials.json"))["charts"][0][
            "archive_sha256"
        ]
    )
    assert [r["owners"] for r in result["delay"]["records"]] == [
        r["owners"] for r in result["lines"]["contacts"]
    ]
    assert result["match"]["parent_sha256"] == result["inputs"]["change"]["sha256"]
    assert result["supply"]["spectrum_sha256"] == result["inputs"]["spectrum"]["sha256"]
    assert result["mass"]["source13_sha256"] == result["supply"]["launch_sha256"]
    assert result["mass"]["source14_index"] == result["rest"]["index_sha256"]
    assert result["reference"]["trials_sha256"] == result["visit"]["source_sha256"]
    assert [v["manifest"] for v in result["reference"]["levels"]] == binary["manifests"]
    for name in ("spectrum", "match", "supply", "response"):
        assert (
            result[name]["manifest_sha256"]
            == result["mass"]["level1_manifest_sha256"]
            == binary["manifests"][0]
        )
    for name in ("spectrum", "supply", "response"):
        assert result[name]["archive_sha256"] == result["delay"]["archive_sha256"]
    assert (
        result["response"]["release_records_sha256"]
        == sha256(read("row_23/released_onset/records.json")).hexdigest()
    )
    for name in ("local", "intact", "recoil", "edge"):
        assert result[name]["manifest_sha256"] == binary["manifests"][0]
        assert result[name]["release"] == result["visit"]["release"]
    for name in ("local", "edge"):
        assert result[name]["archive_sha256"] == result["delay"]["archive_sha256"]
    assert result["local"]["trials_sha256"] == result["visit"]["source_sha256"]
    assert (
        result["intact"]["permission"]["input_sha256"]
        == result["inputs"]["match"]["sha256"]
    )
    assert (
        result["intact"]["input_sha256"]["radiation_exchange"]
        == result["inputs"]["spectrum"]["sha256"]
    )
    assert result["recoil"]["index_sha256"] == result["rest"]["index_sha256"]
    assert (
        result["edge"]["prior_sha256"]
        == sha256(read("row_23/price_spectrum/records.json")).hexdigest()
    )
    for name in ("resolve", "motion", "mixed", "joint", "scale"):
        assert result[name]["manifest_sha256"] == binary["manifests"][0]
        assert result[name]["release"] == result["visit"]["release"]
    for name in ("resolve", "motion", "scale"):
        assert result[name]["archive_sha256"] == result["local"]["archive_sha256"]
    assert result["mixed"]["source_sha256"] == result["inputs"]["motion"]["sha256"]
    assert result["resolve"]["previous_sha256"] == result["inputs"]["local"]["sha256"]
    assert (
        result["motion"]["programme_sha256"]
        == sha256(read("row_13/common_motion/drives.json")).hexdigest()
    )
    assert (
        result["motion"]["parent_sha256"]
        == sha256(read("row_13/unconditional_breakup/receipt.json")).hexdigest()
    )
    assert (
        result["motion"]["contrast_sha256"]
        == result["intact"]["input_sha256"]["contrast_floor"]
    )
    assert result["joint"]["index_sha256"] == result["rest"]["index_sha256"]
    for name in ("blind", "drive", "standard", "charged"):
        assert result[name]["manifest_sha256"] == binary["manifests"][0]
        assert result[name]["release"] == result["visit"]["release"]
        assert result[name]["archive_sha256"] == result["local"]["archive_sha256"]
    assert result["blind"]["parent_sha256"] == result["inputs"]["resolve"]["sha256"]
    assert (
        result["blind"]["design_sha256"]
        == sha256(read("row_04/blind_origin/DESIGN.md")).hexdigest()
    )
    assert result["drive"]["previous_sha256"] == result["inputs"]["motion"]["sha256"]
    assert (
        result["drive"]["pulses_sha256"]
        == sha256(read("row_13/bounded_drive/pulses.json")).hexdigest()
    )
    assert result["standard"]["contrast_sha256"] == result["motion"]["contrast_sha256"]
    assert result["standard"]["launch_sha256"] == result["motion"]["parent_sha256"]
    for name in (
        "passive",
        "interaction",
        "basis",
        "flavours",
        "clockOrigin",
        "chargeOrigin",
    ):
        assert result[name]["manifest_sha256"] == binary["manifests"][0]
        assert result[name]["release"] == result["visit"]["release"]
        assert result[name]["archive_sha256"] == result["local"]["archive_sha256"]
    assert result["passive"]["filter_sha256"] == result["inputs"]["resolve"]["sha256"]
    assert (
        result["passive"]["design_sha256"]
        == sha256(read("row_04/passive_origin/DESIGN.md")).hexdigest()
    )
    assert result["interaction"]["drive_sha256"] == result["inputs"]["drive"]["sha256"]
    assert result["flavours"]["prior_sha256"] == result["inputs"]["basis"]["sha256"]
    for name in ("basis", "clockOrigin"):
        for path, h in result[name]["sha256"].items():
            assert sha256(read("row_13/" + path)).hexdigest() == h
    for name in ("selection", "shared", "paired", "responseFree"):
        assert result[name]["manifest_sha256"] == binary["manifests"][0]
        assert result[name]["release"] == result["visit"]["release"]
        assert result[name]["archive_sha256"] == result["local"]["archive_sha256"]
    assert (
        result["selection"]["source_sha256"]
        == sha256(read("row_04/capture/PROOF.md")).hexdigest()
    )
    assert (
        result["selection"]["design_sha256"]
        == sha256(read("row_04/selection_free/DESIGN.md")).hexdigest()
    )
    assert result["shared"]["phase_sha256"] == result["inputs"]["interaction"]["sha256"]
    assert result["paired"]["input_sha256"] == result["motion"]["parent_sha256"]
    for name in (
        "localCopies",
        "sharpFloor",
        "sharpSource",
        "sharpPositive",
        "opposite",
        "chargeProbe",
    ):
        assert result[name]["manifest_sha256"] == binary["manifests"][0]
        assert result[name]["release"] == result["visit"]["release"]
        assert result[name]["archive_sha256"] == result["local"]["archive_sha256"]
    assert (
        result["localCopies"]["previous_sha256"]
        == result["inputs"]["selection"]["sha256"]
    )
    assert (
        result["localCopies"]["design_sha256"]
        == sha256(read("row_04/local_copies/DESIGN.md")).hexdigest()
    )
    assert (
        result["chargeProbe"]["source_sha256"]
        == result["inputs"]["responseFree"]["sha256"]
    )
    assert result["opposite"]["input_sha256"] == result["paired"]["input_sha256"]
    for name in ("localInput", "fieldTags", "sharpReference", "dynamicScale"):
        assert result[name]["manifest_sha256"] == binary["manifests"][0]
        assert result[name]["release"] == result["visit"]["release"]
        assert result[name]["archive_sha256"] == result["local"]["archive_sha256"]
    assert (
        result["localInput"]["probe_sha256"]
        == result["inputs"]["chargeProbe"]["sha256"]
    )
    assert (
        result["localInput"]["design_sha256"]
        == sha256(read("row_04/local_input/DESIGN.md")).hexdigest()
    )
    for key, source in [("N", "sharpSource"), ("P", "sharpPositive")]:
        assert (
            result["sharpReference"]["source_sha256"][key]
            == result["inputs"][source]["sha256"]
        )
    for name in ("ordinarySignal", "colourSelection", "ordinaryMass", "ordinaryScale"):
        assert result[name]["manifest_sha256"] == binary["manifests"][0]
        assert result[name]["release"] == result["visit"]["release"]
        assert result[name]["archive_sha256"] == result["local"]["archive_sha256"]
    tags = result["inputs"]["fieldTags"]["sha256"]
    assert result["ordinarySignal"]["prior_sha256"] == tags
    assert (
        result["ordinarySignal"]["design_sha256"]
        == sha256(read("row_04/ordinary_signal/DESIGN.md")).hexdigest()
    )
    assert result["colourSelection"]["previous_sha256"] == tags
    assert result["ordinaryScale"]["source_sha256"] == {
        "tags": tags,
        "active": result["inputs"]["dynamicScale"]["sha256"],
    }
    for key in ("manifest_sha256", "release", "archive_sha256"):
        assert result["collisions"][key] == result["colourSelection"][key]
    assert (
        result["collisions"]["source_sha256"]
        == result["inputs"]["colourSelection"]["sha256"]
    )
    for name in (
        "privateSignal",
        "isolatedGroups",
        "splitClocks",
        "isolatedResponse",
        "dressedScale",
    ):
        for key in ("manifest_sha256", "release", "archive_sha256"):
            assert result[name][key] == result["ordinarySignal"][key]
    assert (
        result["privateSignal"]["prior_sha256"]
        == result["inputs"]["ordinarySignal"]["sha256"]
    )
    assert (
        result["privateSignal"]["design_sha256"]
        == sha256(read("row_04/private_signal/DESIGN.md")).hexdigest()
    )
    assert (
        result["isolatedResponse"]["prior_sha256"]
        == result["inputs"]["ordinaryMass"]["sha256"]
    )
    assert (
        result["dressedScale"]["spectrum_sha256"]
        == result["inputs"]["spectrum"]["sha256"]
    )
    for name, earlier in [
        ("publicSignal", "privateSignal"),
        ("materialLoss", "isolatedGroups"),
        ("independentOffset", "isolatedGroups"),
        ("privateTransfer", "dressedScale"),
    ]:
        for key in ("manifest_sha256", "release", "archive_sha256"):
            assert result[name][key] == result[earlier][key]
        assert result[name]["prior_sha256"] == result["inputs"][earlier]["sha256"]
    assert result["publicSignal"]["design_sha256"] == sha256(read("row_04/public_signal/DESIGN.md")).hexdigest()
    for name, earlier in [
        ("twoReturns", "privateTransfer"),
        ("relocationWork", "materialLoss"),
        ("relativeMotion", "isolatedGroups"),
        ("delayedWork", "privateTransfer"),
    ]:
        for key in ("manifest_sha256", "release", "archive_sha256"):
            assert result[name][key] == result[earlier][key]
        if name != "delayedWork":
            assert result[name]["prior_sha256"] == result["inputs"][earlier]["sha256"]
    assert result["twoReturns"]["design_sha256"] == sha256(read("row_04/two_returns/DESIGN.md")).hexdigest()
    assert result["relocationWork"]["offset_sha256"] == result["inputs"]["independentOffset"]["sha256"]
    assert result["relativeMotion"]["spectrum_sha256"] == result["inputs"]["spectrum"]["sha256"]
    for key, name in [("private", "privateTransfer"), ("pair", "dressedScale"), ("active", "dynamicScale")]:
        assert result["delayedWork"]["source_sha256"][key] == result["inputs"][name]["sha256"]
    for name, earlier in [
        ("receiverFirst", "twoReturns"),
        ("carriedGroups", "relocationWork"),
        ("boundaryRecoil", "relativeMotion"),
        ("localThreshold", "delayedWork"),
    ]:
        for key in ("manifest_sha256", "release", "archive_sha256"):
            assert result[name][key] == result[earlier][key]
        assert result[name]["prior_sha256"] == result["inputs"][earlier]["sha256"]
    assert result["receiverFirst"]["design_sha256"] == sha256(read("row_04/receiver_first/DESIGN.md")).hexdigest()
    assert result["localThreshold"]["echo_sha256"] == result["inputs"]["twoReturns"]["sha256"]
    for name, earlier in [
        ("clockedImpulses", "receiverFirst"),
        ("mobilePartner", "carriedGroups"),
        ("partnerReference", "boundaryRecoil"),
        ("closedPrice", "localThreshold"),
    ]:
        for key in ("manifest_sha256", "release", "archive_sha256"):
            assert result[name][key] == result[earlier][key]
        assert result[name]["prior_sha256"] == result["inputs"][earlier]["sha256"]
    assert result["clockedImpulses"]["design_sha256"] == sha256(read("row_04/clocked_impulses/DESIGN.md")).hexdigest()
    assert result["clockedImpulses"]["clock_sha256"] == result["inputs"]["localThreshold"]["sha256"]
    for name, earlier in [
        ("bothParities", "clockedImpulses"),
        ("neutralIdentity", "mobilePartner"),
        ("stockPrice", "partnerReference"),
        ("phaseScale", "closedPrice"),
    ]:
        for key in ("manifest_sha256", "release", "archive_sha256"):
            assert result[name][key] == result[earlier][key]
        assert result[name]["prior_sha256"] == result["inputs"][earlier]["sha256"]
    assert result["bothParities"]["design_sha256"] == sha256(read("row_04/both_parities/DESIGN.md")).hexdigest()
    assert result["bothParities"]["price_sha256"] == result["inputs"]["closedPrice"]["sha256"]
    for name, earlier in [
        ("materialSignal", "bothParities"),
        ("protectedRoute", "neutralIdentity"),
        ("bareReference", "stockPrice"),
        ("chargeClock", "phaseScale"),
    ]:
        for key in ("manifest_sha256", "release", "archive_sha256"):
            assert result[name][key] == result[earlier][key]
        if name == "materialSignal":
            body = read("row_04/both_parities/addresses.json")
            assert result[name]["prior_sha256"] == sha256(body).hexdigest()
            assert json.loads(body)["prior_sha256"] == result["inputs"][earlier]["sha256"]
        else:
            assert result[name]["prior_sha256"] == result["inputs"][earlier]["sha256"]
    assert result["materialSignal"]["design_sha256"] == sha256(read("row_04/material_signal/DESIGN.md")).hexdigest()
    assert result["materialSignal"]["calibration_sha256"] == result["inputs"]["twoReturns"]["sha256"]
    for name, earlier in [
        ("localCurrent", "materialSignal"),
        ("passiveGroups", "protectedRoute"),
        ("groupInertia", "bareReference"),
        ("pairedDelivery", "groupInertia"),
        ("intrinsicWork", "chargeClock"),
    ]:
        for key in ("manifest_sha256", "release", "archive_sha256"):
            assert result[name][key] == result[earlier][key]
        assert result[name]["prior_sha256"] == result["inputs"][earlier]["sha256"]
    assert result["pairedDelivery"]["groups_sha256"] == result["inputs"]["passiveGroups"]["sha256"]
    current = result["localCurrent"]
    for key, path in [
        ("design", "local_current/DESIGN.md"),
        ("native", "material_signal/native.json"),
        ("front", "local_current/front.json"),
    ]:
        assert current[key + "_sha256"] == sha256(read("row_04/" + path)).hexdigest()
    source = read("row_04/confined_birth/records.json")
    assert current["compact"]["prior_sha256"] == sha256(source).hexdigest()
    assert current["compact"]["manifest_sha256"] == json.loads(source)["manifest_sha256"]
    for name, earlier in [
        ("freeGroups", "passiveGroups"),
        ("recoilAccount", "groupInertia"),
        ("phaseResponse", "intrinsicWork"),
    ]:
        for key in ("manifest_sha256", "release", "archive_sha256"):
            assert result[name][key] == result[earlier][key]
        assert result[name]["prior_sha256"] == result["inputs"][earlier]["sha256"]
    assert result["recoilAccount"]["paired_sha256"] == result["inputs"]["pairedDelivery"]["sha256"]
    terminal = result["terminalLine"]
    assert terminal["release"] == current["release"]
    assert terminal["manifest_sha256"] == current["compact"]["manifest_sha256"]
    assert terminal["archive_sha256"] == current["compact"]["prior_sha256"]
    assert terminal["prior_sha256"] == result["inputs"]["localCurrent"]["sha256"]
    assert terminal["design_sha256"] == sha256(read("row_04/terminal_line/DESIGN.md")).hexdigest()
    for name, earlier in [
        ("wholeOpening", "terminalLine"),
        ("collectiveCharge", "freeGroups"),
        ("upperCost", "recoilAccount"),
        ("sourceScale", "phaseResponse"),
    ]:
        for key in ("manifest_sha256", "release", "archive_sha256"):
            assert result[name][key] == result[earlier][key]
        assert result[name]["prior_sha256"] == result["inputs"][earlier]["sha256"]
    assert result["wholeOpening"]["design_sha256"] == sha256(read("row_04/whole_opening/DESIGN.md")).hexdigest()
    check_crossing(result["crossing"])
    return result


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Enable assertions")
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--verify", action="store_true")
    p.add_argument(
        "--local",
        action="store_true",
        help="Preview unpinned local inputs before refreshing PIN",
    )
    args = p.parse_args()
    raw = json.dumps(build(args.local), indent=2, ensure_ascii=False) + "\n"
    if args.verify:
        if raw != OUT.read_text():
            raise SystemExit("Follow-up data differ from their source inputs")
    else:
        OUT.write_text(raw)
