"""Join every reciprocal quiet encounter to its two strict stock collars and native material routes."""
import argparse
from collections import Counter, deque
from bisect import bisect_right
import gzip
import hashlib
import json
from pathlib import Path
import sys

import numpy as np
import sympy as sp
from archive_campaign import Release, Wiring, positions

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "docs/LSS/data"


def packed(obj):
    return (json.dumps(obj, separators=(",", ":"), allow_nan=False) + "\n").encode()


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def check(cond, message):
    if not cond:
        raise ValueError(message)


def emit(name, payload, verify):
    path = DATA/name
    if verify:
        check(path.read_bytes() == payload, "Reconstruction differs for " + name)
    else:
        path.write_bytes(payload)


def routes(seams):
    incident = {i: sorted(b if a == i else a for a, b in seams if i in (a, b)) for i in range(12)}
    check(all(len(v) == 5 for v in incident.values()), "Carrier has the wrong internal incidence")
    result = []
    for origin in range(12):
        path = {origin: [origin]}
        todo = deque([origin])
        while todo:
            a = todo.popleft()
            for b in incident[a]:
                if b not in path:
                    path[b] = path[a] + [b]
                    todo.append(b)
        check(len(path) == 12, "A native material mouth is unreachable")
        result.append([path[i] for i in range(12)])
    return result


def chart(certificate, board):
    spec = certificate["boards"][board]
    begin, high, last = [], [], 0
    pairs = spec["coverage_gap_length_pairs"]
    for j in range(0, len(pairs), 2):
        start = last + pairs[j]
        begin.append(start)
        last = start + pairs[j+1]
        high.append(last)

    def read(offset):
        j = bisect_right(high, offset)
        check(j < len(high) and begin[j] <= offset < high[j], "Uncharted native material offset")
        state = spec["root_frame"]
        for shift in range(2*(spec["chart_depth"]-1), -1, -2):
            state = certificate["child_frames"][state][(offset >> shift) & 3]
        return certificate["material_ports_by_slot"][state]
    return read


def audit_board(board, release, meta, chart_for, route_table, verify):
    audit = release.manifest("encounter-audit.json")["boards"][board]
    src = release.read(audit["file"])
    check(digest(src) == audit["sha256"], "Source encounter table differs")
    data = json.loads(gzip.decompress(src))
    encounters = [dict(zip(data["columns"], row)) for row in data["rows"]]
    wire = Wiring(release, board, meta)
    owners = sorted({v[k] for v in encounters for k in ("offset_a","partner_a","offset_b","partner_b")})
    xs, ys = positions(wire.depth, owners)
    rowdata = wire.at(xs, ys)
    lookup = {offset: (int(x), int(y), rec, chart_for(offset))
              for offset, x, y, rec in zip(owners, xs, ys, rowdata)}

    def gate(a, b, slot=None):
        x, y, read, ports = lookup[a]
        bx, by, _, _ = lookup[b]
        for s in range(3):
            if slot is not None and s != slot:
                continue
            d = (int(read[2]) >> (2*s)) & 3
            sign = 1 if x % 3 == 1 else -1
            if d == 3 or x + sign*(-2 if d == 1 else 1) != bx or y + sign*(-2 if d == 2 else 1) != by:
                continue
            check(int(read[0]) & (1 << s), "Selected native slot lacks enrolment")
            return [s, ports[s], int(read[3+s]), int(read[6+s])]
        raise ValueError("Native gateway does not connect its two named owners")

    def reciprocal(a, b, slot, other_slot, rank, strict):
        g, h = gate(a,b,slot), gate(b,a,other_slot)
        check(g[2] == h[2] == rank and g[3] >> 4 == h[3] >> 4 == int(strict), "Reciprocal service rank or kind differs")
        left, right = g[3] & 3, (g[3] >> 2) & 3
        check((h[3] & 3, (h[3] >> 2) & 3) == (right,left), "Reciprocal load word differs")
        check(({left,right} == {0,2}) if strict else left == right == 1, "Unexpected strict or facing stock")
        return [g,h]

    cols = ["ordinal","remoteA","faceA","faceB","remoteB","componentA","componentB","rankA","rankB","rankContact",
            "kind","allCore","gateA","gateContact","gateB","routeA","routeB"]
    packet, kinds, orientations, lengths, eligibility = [], Counter(), Counter(), Counter(), Counter()
    examples = {}
    for i,r in enumerate(encounters):
        a,b,ra,rb = r["offset_a"],r["offset_b"],r["partner_a"],r["partner_b"]
        check(len({a,b,ra,rb}) == 4 and max(r["rank_a"],r["rank_b"]) < r["contact_rank"], "Four disjoint ordered source owners required")
        ga = reciprocal(a,ra,r["birth_slot_a"],None,r["rank_a"],True)
        gb = reciprocal(b,rb,r["birth_slot_b"],None,r["rank_b"],True)
        gc = reciprocal(a,b,r["slot_a"],r["slot_b"],r["contact_rank"],False)
        route_a = route_table[ga[0][1]][gc[0][1]]
        route_b = route_table[gb[0][1]][gc[1][1]]
        check(len(route_a) >= 2 and len(route_b) >= 2, "Meeting and birth used the same port")
        check(all(bool(int(lookup[o][2][0]) & 64) for o in [a,b]), "Facing station left the reporting core")
        all_core = all(int(lookup[o][2][0]) & 64 for o in [a,b,ra,rb])
        check(all_core == (r["partner_a_in_core"] and r["partner_b_in_core"]), "Original partner coverage differs")
        kind = r["kind"]
        tag = (ga[0][3]&3,gb[0][3]&3)
        eligibility["four_disjoint"] += 1
        eligibility["four_in_reporting_core"] += int(all_core)
        eligibility["both_footprints_complete"] += int(kind!="incomplete")
        eligibility["different_complete_footprints_four_core"] += int(kind=="different" and all_core)
        kinds[kind] += 1
        orientations[str(tag[0])+","+str(tag[1])] += 1
        lengths[str(len(route_a)-1)+","+str(len(route_b)-1)] += 1
        vals=[i,ra,a,b,rb,r["component_a"],r["component_b"],r["rank_a"],r["rank_b"],r["contact_rank"],
              kind,all_core,ga,gc,gb,route_a,route_b]
        packet.append(vals)
        if all_core and kind=="different":
            examples.setdefault(str(tag[0])+","+str(tag[1]), i)
    release_name="encounter-swap-"+board+".json.gz"
    bytes_=gzip.compress(packed(dict(columns=cols,rows=packet)),compresslevel=9,mtime=0)
    emit(release_name,bytes_,verify)
    return dict(file=release_name,sha256=digest(bytes_),inputSHA256=audit["sha256"],sources=len(packet),
                eligibility=dict(eligibility),relationships=dict(kinds),facingBirthLoads=dict(orientations),
                localRouteHops=dict(lengths),orientationExamples=examples)


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--rer",type=Path,default=ROOT.parent/"reverse-engineering-reality")
    ap.add_argument("--verify",action="store_true")
    opt=ap.parse_args();sys.path.insert(0,str(opt.rer))
    from model.executable_model.carrier import CELL_SEAMS
    from model.candidate_laws.reciprocal_seam.openwave.row_02.common_port import strict_components, DOUBLE, VACANT
    from model.candidate_laws.reciprocal_seam.openwave.row_02.herald import quiet_return
    from model.candidate_laws.reciprocal_seam.openwave.row_01.regional_moments import calibrated_turns
    from model.experiments.joined_seam.replay import KAPPA
    source=Release(DATA);chartfile=source.read("material-ports.json")
    check(digest(chartfile)=="8b5d5f4de59faa63cf13df56eb504d4cfe29d5d4247fe4679a9bc9e7a65aaaca","Published material port dictionary differs")
    cert=json.loads(chartfile);route_table=routes(CELL_SEAMS);singlet=sp.Matrix([0,1,-1,0])/sp.sqrt(2);collars={}
    for ore,load in [((DOUBLE,VACANT),"2,0"),((VACANT,DOUBLE),"0,2")]:
        components=strict_components(*ore)
        weights=[]
        for (coin,contrast),vect in components.items():
            check(vect == singlet/sp.sqrt(2),"Native strict column fails collar/weak factorization")
            weights.append(dict(coin=int(coin),signedContrast=int(contrast),weakCoefficient="1/sqrt(2)"))
        collars[load]=weights
    check(quiet_return()==47 and KAPPA%2==0,"Quiet service or pi-swap calibration differs")
    turns,_,_=calibrated_turns()
    prior=json.loads(source.read("probe-port-words.json"));p=np.asarray(prior["turns"])
    np.testing.assert_allclose(p[...,0]+1j*p[...,1],turns,atol=8e-13,rtol=0)
    pauli=np.array([[[0,1],[1,0]],[[0,-1j],[1j,0]],[[1,0],[0,-1]]],dtype=complex)
    axes={}
    for rotated in [False,True]:
        reference="held" if rotated else "primary"
        cases={}
        for label,measurement,cmd in [("A0","Z",[]),("A1","X",[]),("B0","Z",[1,1]),("B1","Z",[0,0]),("Z","Z",[]),("X","X",[])]:
            word=([7] if rotated else [])+cmd
            u=np.eye(2,dtype=complex)
            for j in word:u=turns[j]@u
            obs=u.conj().T@pauli[{"X":0,"Z":2}[measurement]]@u
            axis=np.einsum("nij,ji->n",pauli,obs).real/2
            np.testing.assert_allclose(sum(a*p for a,p in zip(axis,pauli)),obs,atol=1e-13)
            cases[label]=dict(measurement=measurement,turns=word,ports=[j//2 for j in word],bloch=axis.tolist())
        axes[reference]=cases
    sources=source.manifest("native-wiring/manifest.json")
    boards={b:audit_board(b,source,sources,chart(cert,b),route_table,opt.verify) for b in ["l13","l202"]}
    files=["model/experiments/joined_seam/replay.py","model/candidate_laws/reciprocal_seam/openwave/row_02/common_port.py",
           "model/candidate_laws/reciprocal_seam/openwave/row_02/herald.py","model/candidate_laws/reciprocal_seam/openwave/row_01/regional_moments.py"]
    emit("encounter-swap-sources.json",packed(dict(schema="ldc.swap-sources/v1",boards=boards,collars=collars,
        quietIdentityColumns=47,contrastCoefficient=int(KAPPA),axes=axes,materialRoutes=route_table,
        witnessedSourceSHA256={p:digest((opt.rer/p).read_bytes()) for p in files},
        nativeArchiveSHA256=digest("".join(k+"\0"+v+"\n" for k,v in sorted(source.files.items())).encode()))),opt.verify)
    print({b:v["eligibility"] for b,v in boards.items()})


if __name__=="__main__":
    main()
