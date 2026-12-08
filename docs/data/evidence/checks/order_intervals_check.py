#!/usr/bin/env python3
"""E19: exact order intervals of observer journals on complete spheres.

order_intervals_export.mjs exports 30 fixed credited-supplier intervals of
the registered preparation (Levels 3 and 4, seed 2026120113) from the pinned
Collider modules of commit 1b9758b. This check counts them exactly with its
own code; no function of the native orderStatistics implementation is called.
order_intervals_matched.mjs then compares the credited-supplier and
all-consultation orders on 240 matched endpoint pairs over eight seeds, and
checks the 20 shared registered intervals against these Python counts.

The Myrheim-Meyer value is the flat-sprinkling reference statistic only.
These deterministic journal intervals are no Poisson sprinkling, so the
value estimates no dimension.

Run from a clone of the Collider:
    python3 docs/data/evidence/checks/order_intervals_check.py --output replay.json
Add --matched-output FILE to keep the complete matched comparison.
Dependencies: Python 3.10+, SciPy, Node.js 22+.
"""
from __future__ import annotations
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import math
from tempfile import TemporaryDirectory
from scipy.optimize import brentq
from scipy.special import gammaln

HERE=Path(__file__).resolve().parent
EXPORT=HERE/'order_intervals_export.mjs'
MATCHED=HERE/'order_intervals_matched.mjs'


def helper():
    spec=importlib.util.spec_from_file_location('pinned_modules',HERE/'pinned_modules.py')
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def flat_fraction(d):
    return math.exp(gammaln(d+1)+gammaln(d/2)-gammaln(1.5*d))/2


def count(record):
    n=len(record['events'])
    parents=[[] for _ in range(n)];children=[[] for _ in range(n)]
    for a,b in record['links']:
        assert 0<=a<b<n
        parents[b].append(a);children[a].append(b)
    past=[0]*n;future=[0]*n
    for b in range(n):
        for a in parents[b]:past[b]|=past[a]|1<<a
        assert not(past[b]>>b)
    for a in range(n-1,-1,-1):
        for b in children[a]:future[a]|=future[b]|1<<b
    ordered=sum(row.bit_count() for row in past)
    abundance=[0]*max(1,n-1)
    longest=[1]*n
    for b in range(n):
        if parents[b]:longest[b]=1+max(longest[a] for a in parents[b])
        remaining=past[b]
        while remaining:
            bit=remaining&-remaining;a=bit.bit_length()-1;remaining^=bit
            assert future[a]>>b&1
            size=(past[b]&future[a]).bit_count()
            abundance[size]+=1
    assert sum(abundance)==ordered
    while abundance and abundance[-1]==0:abundance.pop()
    fraction=ordered/(n*(n-1)/2)
    dimension=brentq(lambda d:flat_fraction(d)-fraction,1,64,xtol=1e-12)
    return {key:record[key] for key in ('level','seed','owner','tip','scope')}|{
        'interior_events':n,'direct_dependencies':len(record['links']),
        'ordered_pairs':ordered,'unordered_pairs':n*(n-1)//2-ordered,
        'ordering_fraction':fraction,'myrheim_meyer_reference_dimension':dimension,
        'longest_chain':max(longest,default=0),'interval_abundance':abundance,
        'zero_to_four_interior_intervals':abundance[:5],
        'abundance_sum_equals_ordered_pairs':True}


def registered(data,raw):
    for d,expect in ((1,1),(2,.5),(3,8/35),(4,.1)):
        assert abs(flat_fraction(d)-expect)<1e-13
    rows=[count(r) for r in data['records']]
    groups=[]
    for level in data['protocol']['levels']:
        for tip in data['protocol']['tips']:
            selected=[r for r in rows if r['level']==level and r['tip']==tip]
            def limits(key):
                vals=[r[key] for r in selected]
                return {'min':min(vals),'max':max(vals),'mean':sum(vals)/len(vals)}
            groups.append({'level':level,'tip':tip,'intervals':len(selected),
                           'interior_events':limits('interior_events'),
                           'ordering_fraction':limits('ordering_fraction'),
                           'myrheim_meyer_reference_dimension':limits('myrheim_meyer_reference_dimension')})
    return {'schema':'ldc.evidence.order-intervals.v1','status':'PASS',
      'scope':'Exact finite interval counts; flat-sprinkling reference statistic only; no selected continuum dimension or faithful embedding',
      'source':data['source'],'protocol':data['protocol'],'whole_order_totals':data['totals'],
      'export_sha256':hashlib.sha256(raw).hexdigest(),
      'script_sha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
      'export_script_sha256':hashlib.sha256(EXPORT.read_bytes()).hexdigest(),
      'matched_script_sha256':hashlib.sha256(MATCHED.read_bytes()).hexdigest(),
      'uncertainty':'Counts exact. Ranges describe fixed observers; no sampling standard error, seed ensemble inference or confidence interval is claimed.',
      'flat_reference_fractions':{'2':.5,'3':8/35,'4':.1},
      'groups':groups,'rows':rows}


def matched_summary(matched):
    """Ranges of the matched comparison per level, reading rule and tip."""
    groups=[]
    for level in (3,4):
        for rule in matched['protocol']['rules']:
            for tip in matched['protocol']['tips']:
                xs=[x for row in matched['rows'] if row['level']==level
                    for x in row['intervals'] if x['rule']==rule and x['tip']==tip]
                def limits(key):
                    vals=[x[key] for x in xs]
                    return {'min':min(vals),'max':max(vals)}
                groups.append({'level':level,'rule':rule,'tip':tip,'intervals':len(xs),
                               'interior_events':limits('events'),'ordering_fraction':limits('orderingFraction'),
                               'myrheim_meyer_reference_dimension':limits('dimension')})
    pairs={(row['level'],row['seed'],x['owner'],x['tip']) for row in matched['rows'] for x in row['intervals']}
    for key in pairs:
        assert sorted(x['rule'] for row in matched['rows'] if (row['level'],row['seed'])==key[:2]
                      for x in row['intervals'] if (x['owner'],x['tip'])==key[2:])==sorted(matched['protocol']['rules'])
    return {'release':matched['release'],'commit':matched['commit'],'registered_manifest_sha256':matched['manifestHashes'],
            'protocol':matched['protocol'],'matched_endpoint_pairs':len(pairs),
            'seeds':[row['seed'] for row in matched['rows'] if row['level']==3],
            'whole_orders':[{'level':row['level'],'seed':row['seed'],'events':row['events'],
                             'direct_dependencies':row['directEdges'],'strict':row['strict'],
                             'quiet':row['quiet'],'abstained':row['abstained']} for row in matched['rows']],
            'groups':groups,
            'level1_registered_consultation_order_comparable_pairs':159908}


def main():
    p=argparse.ArgumentParser(description=__doc__,formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--output',type=Path,help='write the receipt to this file')
    p.add_argument('--matched-output',type=Path,help='write the complete matched comparison to this file')
    p.add_argument('--manifest-dir',type=Path,default=HERE,
                   help='directory of registered_manifest_level{1,3,4}.json (default: beside this check)')
    pins=helper()
    pins.add_arguments(p)
    a=p.parse_args()
    with TemporaryDirectory(prefix='ldc-order-intervals-') as temporary:
        native=Path(temporary)/'native'
        pins.materialize(pins.LAW_COMMIT,pins.LAW_MODULES,native,ldc_root=a.ldc_root,pinned_dir=a.pinned_dir)
        export=Path(temporary)/'order-intervals.json'
        pins.run_node(EXPORT,'--native-dir',native,'--output',export)
        raw=export.read_bytes();data=json.loads(raw)
        assert data['source']==pins.source_record(pins.LAW_COMMIT,pins.LAW_MODULES)
        result=registered(data,raw)
        reference=Path(temporary)/'registered.json'
        reference.write_text(json.dumps(result))
        compared=Path(temporary)/'matched.json'
        pins.run_node(MATCHED,'--native-dir',native,'--manifests',a.manifest_dir,
                      '--registered',reference,'--output',compared)
        matched_raw=compared.read_bytes()
    result['matched_endpoint_comparison']=matched_summary(json.loads(matched_raw))
    result['matched_endpoint_comparison']['matched_output_sha256']=hashlib.sha256(matched_raw).hexdigest()
    if a.output:
        a.output.parent.mkdir(parents=True,exist_ok=True)
        a.output.write_text(json.dumps(result,indent=2,sort_keys=True)+'\n')
    if a.matched_output:
        a.matched_output.parent.mkdir(parents=True,exist_ok=True)
        a.matched_output.write_bytes(matched_raw)
    print(json.dumps({'status':'PASS','groups':result['groups'],
                      'matched_endpoint_pairs':result['matched_endpoint_comparison']['matched_endpoint_pairs']},indent=2))

if __name__=='__main__':main()
