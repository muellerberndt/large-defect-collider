#!/usr/bin/env python3
"""Verify export byte custody, reconstruct the local union, then check its margins."""
import hashlib
import importlib.util
import json
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[1]
HERE = ROOT / 'docs/data/evidence/checks'


def main():
    manifest = json.loads((HERE / 'observer_histories_l1_manifest.json').read_text())
    archive = HERE / 'observer_histories_l1.zip'
    payload = archive.read_bytes()
    assert len(payload) == manifest['archive']['bytes']
    assert hashlib.sha256(payload).hexdigest() == manifest['archive']['sha256']
    events, edges = set(), set()
    with zipfile.ZipFile(archive) as z:
        assert len(z.namelist()) == len(set(z.namelist())) == 81
        assert set(z.namelist()) == set(manifest['files'])
        for name, expected in manifest['files'].items():
            raw = z.read(name)
            assert len(raw) == expected['bytes'], name
            assert hashlib.sha256(raw).hexdigest() == expected['sha256'], name
        local = sorted(n for n in z.namelist() if n.startswith('observer_histories/observer-'))
        assert len(local) == 80
        owners = set()
        for name in local:
            d = json.loads(z.read(name))
            assert d['rule'] == 'consultations' and d['scope'] == 'past'
            assert d['journal_sealed'] is True
            assert d['source']['level'] == 1 and d['source']['seed'] == '2026120113'
            owners.add(d['center_offset'])
            es = [tuple(e) for e in d['events_owner_offset_and_version']]
            events.update(es)
            edges.update((es[a], es[b]) for a, b in d['covers_earlier_later_indices'])
        assert owners == set(range(80))
        # Only now consult the independent comparison ledger.
        canonical = json.loads(z.read('canonical-l1-consultations.json'))
        ce = [tuple(e) for e in canonical['events_owner_offset_and_version']]
        assert events == set(ce)
        assert edges == {(ce[a], ce[b]) for a, b in canonical['covers_earlier_later_indices']}
    graph_path = HERE / 'observer_graph_l1.json'
    raw = graph_path.read_bytes()
    assert len(raw) == manifest['browser_graph']['bytes']
    assert hashlib.sha256(raw).hexdigest() == manifest['browser_graph']['sha256']
    graph = json.loads(raw)
    ev = sorted(events)
    index = {e: i for i, e in enumerate(ev)}
    assert graph['events_owner_offset_and_version'] == [list(e) for e in ev]
    assert graph['covers_earlier_later_indices'] == sorted([index[a], index[b]] for a, b in edges)
    assert graph['source_archive_sha256'] == manifest['archive']['sha256']
    assert graph['source_export_commit'] == manifest['source']['commit']
    spec = importlib.util.spec_from_file_location('causal_embedding_check', HERE / 'causal_embedding_check.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    result = module.calculate(archive)
    assert result == json.loads((HERE / 'causal_embedding_checks.json').read_text())
    print('Verified all 81 original export byte hashes, the 80-observer union, canonical equality, compact graph and all 477,753 pair margins.')


if __name__ == '__main__':
    main()
