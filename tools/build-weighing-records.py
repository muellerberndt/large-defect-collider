"""Extract independent detector counts from the three published simulation receipts."""
import argparse
from hashlib import sha256
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODEL = ROOT.parent / 'reverse-engineering-reality/model'
DEST = ROOT / 'docs/LSS/data/weighing'
MASS = MODEL / 'experiments/mamenas_visser_family_measurements/electron_prediction/cyclic_service/results.json'
QUARK = MODEL / 'candidate_laws/reciprocal_seam/particles/standard_model'


def source(path):
    raw = path.read_bytes()
    return json.loads(raw), dict(path='model/'+path.relative_to(MODEL).as_posix(), sha256=sha256(raw).hexdigest())


def extract():
    mv, origin = source(MASS)
    lepton = dict(source=origin, clock_words=mv['clock_words'], seed=mv['seed'],
                  phase_shots=mv['phase_shots'], pair_shots=mv['pair_shots'], ruler_shots=2**29,
                  chart_circumference=mv['chart_circumference'], charts={})
    for name, chart in mv['runs'].items():
        meshes = {}
        for mesh, run in chart['meshes'].items():
            lamps = []
            for lab in run['labs']:
                sectors = []
                for channel in lab['spectra']:
                    sectors.append([dict(ruler=m['ruler']['positive_X_Y'],
                                         beat=[x['positive_negative_refused_X_Y'] for x in m['beat']['records']],
                                         interval=m['interval']) for m in channel['moving']])
                lamps.append(dict(daughter={k:v['counts'] for k,v in lab['daughter']['banks'].items()},
                                  daughter_cut=lab['daughter']['edge_cut'],
                                  light_pulse=lab['light_pulse'], spectra=sectors))
            meshes[mesh] = lamps
        lepton['charts'][name] = meshes

    static, origin_static = source(QUARK/'quark-spectroscopy.json')
    guided, origin_guided = source(QUARK/'quark-dispersion.json')
    assert static['apparatus']['compact_geometry_sha256'] == guided['apparatus']['compact_geometry_sha256']
    assert static['apparatus']['formation']['partner_offset'] == guided['apparatus']['partner']
    assert static['apparatus']['cycle_from_inlet'] == guided['apparatus']['cycle_from_inlet']
    quark = dict(sources=[origin_static,origin_guided],apparatus=static['apparatus'],
                 static_shots=static['shots_per_meter'], phase_shots=guided['shots_per_quadrature_after_mode_preparation'],
                 exposures=guided['exposures'], phase_radius=guided['simultaneous_99_phase_radius'],
                 zero_phase=guided['zero_phase_control']['xy'],
                 static={arm:p['boundary_and_odd_clicks'] for arm,p in static['panels'].items()},
                 guided={arm:{k:v['xy'] for k,v in p['ramsey_by_mode'].items()} for arm,p in guided['profiles'].items()})
    return {'lepton-recoil':lepton, 'quark-weighing':quark}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--verify', action='store_true')
    args = parser.parse_args()
    for name, doc in extract().items():
        output = json.dumps(doc,separators=(',',':'))+'\n'
        path = DEST/(name+'.json')
        if args.verify:
            if path.read_text() != output: raise SystemExit('Source counts differ for '+name)
        else:
            path.write_text(output)
