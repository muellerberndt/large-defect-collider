"""Two-face openings, local exits, closed excursions and mediated prices."""

import argparse
from hashlib import sha256
import json
from math import isclose
from pathlib import Path
import subprocess

PIN = "9645afddfd1fcf3e4d616583ebd0e9ebd7784cc9"
ROOT = Path(__file__).resolve().parents[1]
RER = ROOT.parent / "reverse-engineering-reality"
BASE = "model/candidate_laws/reciprocal_seam/openwave/"
OUT = ROOT / "docs/LSS/data/observer-readings/confined-and-mediated.json"
TESTS = {
    "single": "row_04/confined_birth/single/result.json",
    "traces": "row_04/confined_birth/single/traces.json",
    "birth": "row_04/confined_birth/records.json",
    "exit": "row_13/local_exit/receipt.json",
    "rest": "row_14/rest_response/result.json",
    "mediated": "row_23/mediated_price/comparison.json",
    "prices": "row_23/mediated_price/records.json",
}


def safe_integer(text):
    value = int(text)
    return value if abs(value) < 2**53 else text


def check_birth(birth):
    raw = (OUT.parent / "pairs.json").read_bytes()
    spectrum = json.loads((OUT.parent / "spectrum.json").read_bytes())
    assert sha256(raw).hexdigest() == birth["pairs_sha256"]
    for k in ("engine_sha256", "manifest_sha256", "pairs_sha256", "release"):
        assert spectrum[k] == birth[k]
    register = {tuple(r[:2]): r for r in json.loads(raw)}
    rows = birth["records"]
    assert len(register) == birth["register"] == 1189
    assert len({tuple(r["faces"]) for r in rows}) == birth["shared"] == len(rows) == 26
    assert sum(bool(r["archived"]) for r in rows) == birth["written"] == 14
    assert sum(len(r["controls"]) for r in rows) == birth["rim_controls"] == 14
    for r in rows:
        rec = register[tuple(r["faces"])]
        edges = rec[8]
        assert len(edges) == r["seams"]
        # Match the ordered endpoints and the actual sharp outcome, including zero.
        contacts = {(e[0], e[3]): e for e in edges if e[8]}
        seam = contacts.pop(tuple(r["owners"]))
        assert seam[6] == r["archived"] and seam[7] == r["u"][0] - r["u"][1]
        assert r["archived"] in (0, r["write"]) and abs(r["write"]) == 3
        assert set(contacts) == {tuple(c["owners"]) for c in r["controls"]}


def check_prices(result):
    price = result["prices"]
    assert (
        price["manifest_sha256"]
        == "c2a013ac6c3938ee4dbab0f85574ebc0a70fc56f27e40c41aec6dae0c574fae6"
    )
    assert price["settings"] == ["XX", "YZ", "ZY"]
    assert len(price["runs"]) == 2
    for bank, run in zip(result["mediated"], price["runs"], strict=True):
        assert bank["mediator"] == run["stage"]["seats"][2]
        for summary, counts in zip(bank["banks"], run["banks"], strict=True):
            assert all(summary[k] == counts[k] for k in ("arm", "kappa"))
            assert len(counts["records"]) == price["total"] + 1
            for n, sample in summary["samples"].items():
                _, tables = counts["records"][int(n)]
                score = sum((a - b - c + d) / (a + b + c + d) for a, b, c, d in tables)
                assert isclose(score, sample[0], abs_tol=1e-9, rel_tol=0)


def build(local=False):
    result = dict(
        schema="oph.confined-and-mediated.v1", archived=False, revision=PIN, inputs={}
    )
    for key, path in TESTS.items():
        raw = (
            (RER / BASE / path).read_bytes()
            if local
            else subprocess.check_output(
                ["git", "show", PIN + ":" + BASE + path], cwd=RER
            )
        )
        result["inputs"][key] = dict(
            sha256=sha256(raw).hexdigest(),
            file=Path(path).name,
            url=f"https://github.com/FloatingPragma/observer-patch-holography/tree/{PIN}/{BASE}{path.rsplit('/', 1)[0]}",
        )
        result[key] = json.loads(raw, parse_int=safe_integer)
    assert (
        result["exit"]["manifest_sha256"]
        == result["rest"]["manifest_sha256"]
        == "af8af2c44fbe1e488c101cc5c00c36b556d5525c22e1cf24106615b139a4c7f3"
    )
    assert result["single"]["traces_sha256"] == result["inputs"]["traces"]["sha256"]
    assert result["single"]["inputs_sha256"] == result["inputs"]["birth"]["sha256"]
    assert result["single"]["manifest_sha256"] == result["birth"]["manifest_sha256"]
    check_birth(result["birth"])
    check_prices(result)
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
