"""Derive the complete translation-pi resonant part of the native loop current, in exact integers."""
from collections import defaultdict
from fractions import Fraction
import hashlib
import json
from pathlib import Path
import sys

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/"docs/LSS/data"

def derivation(n):
    # At n/2 odd, the antipodal occupation orbit has odd stabilizer and no translation-pi member.
    assert n%4==2
    states=[tuple(sorted((i,(i+d)%n))) for d in range(1,n//2) for i in range(n)]
    assert len(set(states))==len(states) and len(states)+n//2==n*(n-1)//2
    vectors=[{tuple(sorted((i,(i+d)%n))):(-1)**i for i in range(n)} for d in range(1,n//2)]
    def action(v,which):
        out=defaultdict(int)
        for state,c in v.items():
            for a in range(n):
                b=(a+1)%n
                if (a in state)==(b in state):continue
                moved=tuple(sorted((set(state)-{a,b})|{b if a in state else a}))
                if which=="twiceH":
                    out[state]+=c
                    out[moved]-=c
                else: # Twice J divided by i, a -> b has positive coefficient.
                    out[moved]+=(1 if a in state else -1)*c
        return {k:t for k,t in out.items() if t}
    energies=[]
    for j,v in enumerate(vectors):
        ev=1 if j==0 else 2
        assert action(v,"twiceH")=={x:c*2*ev for x,c in v.items()}
        energies.append(ev)
    cols=[]
    for source in vectors:
        current=action(source,"twiceJ_i")
        cols.append([Fraction(sum(z*current.get(k,0) for k,z in target.items()),2*n) for target in vectors])
        # The oriented current retains translation phase. Reconstruct its full raw action.
        recovered=defaultdict(Fraction)
        for amp,vec in zip(cols[-1],vectors):
            for k,c in vec.items():recovered[k]+=2*amp*c
        assert {k:v for k,v in recovered.items() if v}==current
    assert [col[0] for col in cols]==[0,-1]+[0]*(len(cols)-2)
    assert all(cols[j][i]==-cols[i][j] for j in range(len(cols)) for i in range(len(cols)))
    return {"n":n,"sector_dimension":len(vectors),"distances":list(range(1,n//2)),"energies":energies,
            "oriented_current_over_i":[[int(cols[j][i]) for j in range(len(cols))] for i in range(len(cols))],
            "lowering_matrix_row":list(map(int,[col[0] for col in cols])),
            "blank_exchange_lowering_amplitude":0,"oriented_current_lowering_over_i":-1}

if __name__=="__main__":
    survey=(DATA/"exchange-rings.json").read_bytes()
    assert all(len(s["sites"])==18 for s in json.loads(survey)["rings"])
    meta={"schema":1,"domain":"Homogeneous closed 18-port equal-load exchange and resolved translation phase pi.",
          "native_survey_sha256":hashlib.sha256(survey).hexdigest(),"filter":derivation(18)}
    raw=(json.dumps(meta,separators=(",",":"))+"\n").encode();dest=DATA/"capture-kernel.json"
    if "--verify" in sys.argv: assert dest.read_bytes()==raw
    else:dest.write_bytes(raw)
    print("Every native column of the translation-pi sector closes. One oriented current matrix element spans the unit energy gap.")
