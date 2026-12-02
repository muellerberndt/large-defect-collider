"""Independent local energy and propagation check for the weak singlet written on a real strict seam."""
from pathlib import Path
import argparse
import json
from hashlib import sha256
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import expm_multiply

DATA = Path(__file__).resolve().parents[1] / "docs" / "LSS" / "data"


def graph(case, internal, radius):
    cells = [cell for cell in case["cells"] if cell["ring"] <= radius]
    edges = [(12*i+a,12*i+b) for i in range(len(cells)) for a,b in internal]
    edges.extend((12*a+p,12*b+q) for a,p,b,q in case["gateways"] if a < len(cells) and b < len(cells))
    return len(cells)*12, edges


def comparisons(geometry, acquisitions):
    checked = 0
    replay_comparisons = 0
    example = next(c for c in geometry["cases"] if c["id"] == 4293383343)
    for case in geometry["cases"]:
        left = case["source"]["gateway"]
        right = 12*case["partner_cell"] + case["partner"]["gateway"]
        for radius in [1,3,5]:
            size, edges = graph(case, geometry["internal"], radius)
            assert (left,right) in edges
            for pattern in ["open","external-cut","half-seam","cut-seam"]:
                active = {tuple(sorted(edge)):1.0 for edge in edges}
                if pattern == "external-cut":
                    active[(left,right)] = 0.0
                if pattern in ["half-seam","cut-seam"]:
                    local = tuple(sorted([left,case["source"]["adjacent_sensitive_port"]]))
                    active[local] = 0.5 if pattern == "half-seam" else 0.0
                # Build from the full material seam incidence, independently of the Rust small-time integrator.
                row, col, val = [], [], []
                for j, ((u,v),weight) in enumerate(active.items()):
                    row.extend([j,j]);col.extend([u,v]);val.extend([np.sqrt(weight/2),-np.sqrt(weight/2)])
                incidence = coo_matrix((val,(row,col)),shape=(len(active),size)).tocsr()
                h = (incidence.T @ incidence).tocsr()
                for sign in [-1,1]:
                    x = np.zeros(size)
                    x[[left,right]] = [np.sqrt(.5),sign*np.sqrt(.5)]
                    hx = h@x
                    energy = x@hx
                    native = 2.5 + active[(left,right)]*(1-sign)/2
                    if pattern == "half-seam": native -= .125
                    if pattern == "cut-seam": native -= .25
                    assert abs(energy-native)<1e-12
                    # Ten distinct internal neighbours record amplitude at first order. The variance is 5/4.
                    if pattern in ["open","external-cut"]:
                        assert abs((hx@hx-energy**2)-1.25)<1e-12
                        for cell, key in [(0,"source"),(case["partner_cell"],"partner")]:
                            for v in case[key]["modes"]:
                                v_global=np.zeros(size);v_global[12*cell:12*(cell+1)]=v
                                assert np.max(abs(h@v_global-3*v_global))<1e-12
                                assert abs(v_global@x)<1e-12
                    if case is example and radius==5:
                        kind = "singlet" if sign==-1 else "symmetric"
                        for t in [4,60]:
                            row=next(r for r in acquisitions["examples"] if r["id"].endswith(f"-{pattern}-birth-{kind}-{t}"))
                            final=expm_multiply((-1j*t)*h,x)
                            homes=(abs(final)**2).reshape((-1,12)).sum(axis=1)
                            counts=np.asarray(row["reading"]["all_cell_hits"])/row["reading"]["shots"]
                            assert np.max(abs(homes-counts))<.025
                            replay_comparisons+=1
                    checked+=1
    return {"schema":1,"independent_energy_columns":checked,"scipy_position_comparisons":replay_comparisons,
            "uncut_energy_variance":1.25,"birth_singlet_exchange_energy":3.5,
            "position_marked_exchange_energy":3,"symmetric_exchange_energy":2.5,
            "equal_load_internal_contribution":2.5,"forming_gateway_singlet_contribution":1,
            "inputs_sha256":{f:sha256((DATA/f).read_bytes()).hexdigest() for f in ["compact-cells.json","birth-campaign.json"]}}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify",action="store_true")
    args=parser.parse_args()
    result=comparisons(json.loads((DATA/"compact-cells.json").read_bytes()),json.loads((DATA/"birth-campaign.json").read_bytes()))
    payload=(json.dumps(result,indent=2)+"\n").encode()
    path=DATA/"birth-exchange-audit.json"
    if args.verify:
        assert payload==path.read_bytes()
    else:
        path.write_bytes(payload)
    print(result)


if __name__=="__main__":
    main()
