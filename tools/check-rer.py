"""Audit the shipped CLI against RER's completed comparison on every stock input."""
import argparse
import atexit
import importlib.abc
import json
import os
import re
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

# The pinned law imports these packages. Say so in one line when one is missing.
for package in ("numpy","sympy"):
    try:
        __import__(package)
    except ImportError:
        print(f"The pinned research law needs {package}. Install it with: python3 -m pip install numpy sympy",file=sys.stderr)
        sys.exit(77)

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("rer", type=Path, help="path to the Reciprocal Seam research checkout")
args=parser.parse_args()
root=Path(__file__).resolve().parents[1]
# The engine names one research revision. The law is read from that revision and from nothing else: every
# module the comparison imports, among them the strict write, and every data file those modules open is
# written from the objects of the pinned revision into an empty folder, and Python imports it from there.
# The working tree of the research checkout plays no part.
pin=re.search(r'pub const PIN: &str = "([0-9a-f]{40})"',(root/"src/electric.rs").read_text()).group(1)
receipt=json.loads((root/"docs/LSS/engine/module.json").read_text())
if receipt["electric_pin"]!=pin:
    raise SystemExit("The module receipt and src/electric.rs name different research revisions.")
git=lambda *command:subprocess.run(["git","-C",str(args.rer),*command],capture_output=True)
if git("cat-file","-e",f"{pin}:{receipt['electric_source']}").returncode:
    raise SystemExit(f"The research checkout does not hold the pinned revision {pin}.")
tree=Path(tempfile.mkdtemp(prefix="ldc-pinned-law-")).resolve()
atexit.register(shutil.rmtree,tree,ignore_errors=True)
read,writing=[],set()


def materialize(name):
    """Write one file or folder of the pinned revision into the empty tree. False when the revision lacks it."""
    target=tree/name
    if target.exists():
        return True
    kind=git("cat-file","-t",f"{pin}:{name}")
    if kind.returncode:
        return False
    if kind.stdout.strip()==b"tree":
        target.mkdir(parents=True,exist_ok=True)
        return True
    target.parent.mkdir(parents=True,exist_ok=True)
    writing.add(target)
    target.write_bytes(git("show",f"{pin}:{name}").stdout)
    read.append(name)
    return True


class Pinned(importlib.abc.MetaPathFinder):
    """Place a module of the research package in the tree, then let the ordinary import find it there."""

    def find_spec(self,name,path=None,target=None):
        if name.split(".")[0]=="model":
            base=name.replace(".","/")
            if not materialize(base+".py") and materialize(base):
                materialize(base+"/__init__.py")
        return None


def place(event,arguments):
    """A module that opens a data file beside itself gets that file from the pinned revision."""
    if event=="open" and isinstance(arguments[0],(str,bytes,os.PathLike)):
        path=Path(os.fsdecode(arguments[0]))
        if path.is_absolute() and tree in path.parents and path not in writing and not path.exists():
            materialize(path.relative_to(tree).as_posix())


sys.dont_write_bytecode=True
sys.addaudithook(place)
sys.meta_path.insert(0,Pinned())
sys.path.insert(0,str(tree))
from model.candidate_laws.reciprocal_seam.electric import CHARGE_THIRDS, flux_after, repair_terms, swap_term

if tuple(int(x) for x in re.search(r"CHARGE_THIRDS: \[i32; 7\] = \[([^\]]*)\]",(root/"src/electric.rs").read_text()).group(1).split(","))!=CHARGE_THIRDS:
    raise SystemExit("The engine and the pinned law calibrate the seven stocks differently.")

binary=root/"target/release/lss"
comparisons=0
# A withheld comparison changes neither stock. The law's flux rule then leaves the reading as it was.
withheld=lambda left,right,flux:(type(swap_term(left,right,flux))(left,right,flux_after(left,right,left,right,flux),1,None,flux),)
for op in ("repair","exchange","withhold"):
    for left in range(7):
        for right in range(7):
            for incoming in (-7,0,11):
                rer_terms=(repair_terms if op=="repair" else withheld if op=="withhold"
                    else lambda *pair:(swap_term(*pair),))(left,right,incoming)
                observed=[json.loads(row) for row in subprocess.check_output(
                    [binary,op,str(left),str(right),str(incoming)],text=True).splitlines()]
                expected=[(t.left,t.right,int(2*t.amplitude),t.collar,int(t.flux),-int(t.flux)) for t in rer_terms]
                got=[(*r["output"],r["amplitude_halves"],None if r["coin"] is None else (r["coin"],r["collar"]),
                    *r["outward_flux_thirds"]) for r in observed]
                if expected!=got:raise ValueError((op,left,right,incoming,expected,got))
                # Every row names the revision it was compared with, its operation, its inputs and its change.
                for r,t in zip(observed,rer_terms):
                    if (r["candidate"],r["operation"],r["input"],r["initial_flux_thirds"],r["outward_change_thirds"])!=(
                            pin,op,[left,right],incoming,int(t.flux)-incoming):
                        raise ValueError((op,left,right,incoming,r))
                comparisons+=1
# The work bay's joined write against the research charged_write on all 49 ordered stock pairs: the same
# coin, contrast, output stocks and exact amplitude for every term.
from model.experiments.joined_seam.replay import charged_write
import sympy
bay=json.loads(subprocess.check_output(["node","--input-type=module","-e",
    "import {jointWrite} from './docs/LSS/work-bay.js';"
    "const out=[];for(let a=0;a<7;a++)for(let b=0;b<7;b++)out.push([a,b,jointWrite(a,b).map(t=>"
    "[t.coin,t.contrast,t.left,t.right,String(t.amplitude.a),String(t.amplitude.b),String(t.amplitude.d)])]);"
    "console.log(JSON.stringify(out));"],cwd=root,text=True))
joined=0
for left,right,terms in bay:
    expected=charged_write(left,right)
    got={(c,d,x,y):(sympy.Integer(int(a))+sympy.Integer(int(b))*sympy.sqrt(2))/int(q) for c,d,x,y,a,b,q in terms}
    if set(got)!=set(expected) or any(sympy.simplify(got[k]-expected[k])!=0 for k in expected):
        raise ValueError(("joined write",left,right,expected,got))
    joined+=1
# Every module of the research package came from the tree of the pinned revision. A folder without an
# __init__.py has no file of its own and is judged by its search path.
for module in list(sys.modules.values()):
    if module.__name__.split(".")[0]!="model":
        continue
    places=[module.__file__] if getattr(module,"__file__",None) else list(getattr(module,"__path__",[]))
    if not places or any(tree not in Path(place).resolve().parents for place in places):
        raise SystemExit(f"{module.__name__} was not imported from the pinned revision.")
print(f"Matched all terms of {comparisons} native comparisons to Reciprocal Seam at revision {pin}.")
print(f"Matched the work bay's joined write on all {joined} ordered stock pairs to the research charged_write.")
print(f"The law was read from {len(read)} files of that revision: "+", ".join(sorted(read))+".")
