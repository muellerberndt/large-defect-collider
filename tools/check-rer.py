"""Audit the shipped CLI against RER's completed comparison on every stock input."""
import argparse
import json
from pathlib import Path
import subprocess
import sys

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("rer", type=Path, help="path to the Reciprocal Seam research checkout")
args=parser.parse_args()
sys.path.insert(0,str(args.rer.resolve()))
from model.candidate_laws.reciprocal_seam.electric import repair_terms, swap_term

binary=Path(__file__).resolve().parents[1]/"target/release/lss"
comparisons=0
for op in ("repair","exchange"):
    for left in range(7):
        for right in range(7):
            for incoming in (-7,0,11):
                rer_terms=(repair_terms(left,right,incoming) if op=="repair"
                    else (swap_term(left,right,incoming),))
                observed=[json.loads(row) for row in subprocess.check_output(
                    [binary,op,str(left),str(right),str(incoming)],text=True).splitlines()]
                expected=[(t.left,t.right,int(2*t.amplitude),t.collar,int(t.flux),-int(t.flux)) for t in rer_terms]
                got=[(*r["output"],r["amplitude_halves"],None if r["coin"] is None else (r["coin"],r["collar"]),
                    *r["outward_flux_thirds"]) for r in observed]
                if expected!=got:raise ValueError((op,left,right,incoming,expected,got))
                comparisons+=1
print(f"Matched all terms of {comparisons} native comparisons to Reciprocal Seam.")
