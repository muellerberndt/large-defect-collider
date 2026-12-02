"""Join a two-path probe to a measured strict write and its registered weak-port operator."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
import sympy as sp
from volume_boundary import ROOT, DATA, require
from volume_interferometer import build


def port_chart(board,route):
    script="""import {readFile} from 'node:fs/promises';
import {loadMaterialPortChart} from './docs/LSS/material-ports.js';
const lookup=await loadMaterialPortChart(process.argv[1],{load:async url=>new Response(await readFile(new URL(url)))});
console.log(JSON.stringify(process.argv.slice(2).map(v=>lookup(Number(v)))));"""
    return json.loads(subprocess.check_output(["node","--input-type=module","-e",script,board,
                      str(route["slits"][0]),str(route["source"])],cwd=ROOT))


def run(rer):
    sys.path.insert(0,str(rer.resolve()))
    from model.candidate_laws.reciprocal_seam.openwave.row_02.common_port import strict_components, VACANT, DOUBLE
    directory=rer/"model/candidate_laws/reciprocal_seam"
    common=(directory/"openwave/row_02/common-port.json").read_bytes()
    reference=(directory/"v3/thermal_probes/work/results.json").read_bytes()
    registered=json.loads(common);work=json.loads(reference)
    require(registered["single_port_angles"]["positive"]=="pi/6","Changed calibrated port turn")
    aperture=(DATA/"volume-apertures.json").read_bytes()
    cuts=(DATA/"volume-boundary-native.json").read_bytes()
    out={}
    for name,edge in [("l13",(10,11)),("l202",(1597151114,1597151117))]:
        route=build(name,json.loads(aperture)["boards"][name],target_edge=edge)
        birth=route["gateway_receipts"][0][0]
        require(sorted(birth["material_words"])==[18,24],"The enrolled path has no strict native write")
        stocks=[birth["material_words"][1]&3,birth["material_words"][0]&3]  # slit first, source second
        columns=strict_components(*(VACANT if stock==0 else DOUBLE for stock in stocks))
        singlet=sp.Matrix([0,1,-1,0])/sp.sqrt(2)
        rho=sum((v*v.H for v in columns.values()),sp.zeros(4))
        require(rho==singlet*singlet.H,"Registered native strict write lost its antisymmetric weak output")
        pulse=(sp.sqrt(3)-sp.I)/2
        spectral=[]
        for turns in [-6,-3,-1,0,1,3,6]:
            z=sp.simplify(sp.expand_complex(pulse**turns));u=sp.diag(z,1)
            for drive in ["slit","common"]:
                action=sp.kronecker_product(u,sp.eye(2) if drive=="slit" else u)
                overlap=sp.simplify(sp.trace(rho*action))
                predicted=(1+z)/2 if drive=="slit" else z
                require(sp.simplify(overlap-predicted)==0,"Finite contracted column differs")
                actual=sp.simplify(action*rho*action.H)
                for first in [True,False]:
                    partial=sp.Matrix(2,2,lambda i,j:sum(actual[2*i+k,2*j+k] if first else actual[2*k+i,2*k+j] for k in range(2)))
                    require(sp.simplify(partial-sp.eye(2)/2)==sp.zeros(2),"One endpoint alone identifies a prepared lane")
                spectral.append({"turns":turns,"drive":drive,"real":float(sp.re(overlap)), "imag":float(sp.im(overlap)),
                                 "exact_real":str(sp.re(overlap)),"exact_imag":str(sp.im(overlap))})
        chart=port_chart(name,route)
        rank=birth["native_rank"]
        if name=="l202":
            target=json.loads(cuts)["isolated_transfer"]
            require(target["rank"]==rank and [target["receiver_outside"],target["sender_inside"]]==list(edge),
                    "The optical arm uses a different weighed boundary target")
            identity={"component":target["component_id"],"coverage":"complete native footprint",
                      "boundary_native_cut_hops":2,"site_weight_half_units":2,"bond_weight_half_units":1}
        else:
            calibration=work["level13"]["early_trials"]["reference"]
            require(set(calibration["vacancy_double"])==set(edge) and rank==calibration["local_dependency_rank"],
                    "The Level 13 slit is not on the registered work reference")
            identity={"component":None,"coverage":"mutually read archive-halo reference seam",
                      "site_weight_half_units":2,"bond_weight_half_units":2}
        out[name]={"route":route,"birth":birth,"stocks_slit_then_source":stocks,"original_target":identity,
                   "slit_material_port":chart[0][birth["slots"][1]],"source_material_port":chart[1][birth["slots"][0]],
                   "collar_components":[{"label":list(key),"entries":list(map(str,v))} for key,v in columns.items()],
                   "phase_reference":spectral}
    return {"format":1,"boards":out,"inputs":{"aperture":sha256(aperture).hexdigest(),"cut":sha256(cuts).hexdigest(),
           "common_port":sha256(common).hexdigest(),"work_reference":sha256(reference).hexdigest(),
           "material_ports":sha256((DATA/"material-ports.json").read_bytes()).hexdigest(),
           "charged_write":sha256((rer/"model/experiments/joined_seam/replay.py").read_bytes()).hexdigest()}}


if __name__=="__main__":
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument("--rer",type=Path,default=ROOT.parent/"reverse-engineering-reality")
    ap.add_argument("--verify",action="store_true");args=ap.parse_args();result=run(args.rer)
    raw=(json.dumps(result,separators=(",",":"),allow_nan=False)+"\n").encode();path=DATA/"volume-marker-native.json"
    if args.verify: require(path.read_bytes()==raw,"Native target read leaves a different marker")
    else:path.write_bytes(raw)
    print(json.dumps({k:{"lanes":v["route"]["lanes"],"registry":v["original_target"],"port":v["slit_material_port"]}
                      for k,v in result["boards"].items()},indent=2))
