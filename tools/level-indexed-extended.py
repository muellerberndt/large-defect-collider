"""Generate or verify the optional wider screen, checking the archived opening and settlement."""

import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
from law_dir import LAW_DIR
import sys

sys.dont_write_bytecode = True
here = Path(__file__).resolve().parent
p = argparse.ArgumentParser(description=__doc__)
p.add_argument("--verify", action="store_true")
p.add_argument(
    "--law-dir", type=Path, default=LAW_DIR
)
args = p.parse_args()
root = args.law_dir.resolve()
support = root / "experiments/extended_patch"
sys.path[:0] = [str(root), str(support)]
from mesh import build, np
from engine import Settlement, VERSION

spec = importlib.util.spec_from_file_location(
    "generator", here / "level-indexed-inputs.py"
)
source = importlib.util.module_from_spec(spec)
spec.loader.exec_module(source)
a, _, _ = build(150)
op = dict(
    level=202,
    placement=1,
    seed=1477,
    stock=4,
    near=a.near.ravel().tolist(),
    hand=a.hand.tolist(),
    sources=a.sources,
    bea=a.bea,
    inactive=np.flatnonzero(~a.active[: a.sink]).tolist(),
    names=[str(n) for n in a.names],
    reference=dict(ordinary=source.reference(a, Settlement)),
)
obj = dict(
    law=VERSION,
    opening=op,
    meshSHA256=hashlib.sha256((support / "mesh.py").read_bytes()).hexdigest(),
)
path = source.OUTPUT.with_name("extended.json")
raw = (json.dumps(obj, separators=(",", ":")) + "\n").encode()
if args.verify:
    if path.read_bytes() != raw:
        raise SystemExit("Extended inputs differ")
else:
    path.write_bytes(raw)
print(path, len(raw), hashlib.sha256(raw).hexdigest())
