"""Which example homes of the release view lie outside the earlier cut at radius 7,904?

    python3 beyond_7904.py <level202-r7904 directory> <observer-audit.json> beyond_7904.json

Both cuts are centred on observer 0 and share the seed, and a home keeps its native address. The 117 homes of the 39
example triples are looked up in the sorted addresses of the earlier cut by binary search, and the mask says whether a
home found there reports. An arrival entry cannot decide this: it bounds the link distance from above only.
"""
import hashlib, json, sys
from pathlib import Path
import numpy as np

run, data, out = map(Path, sys.argv[1:4])
keys, mask = np.memmap(run / 'material/keys.u64', '<u8', 'r'), np.memmap(run / 'material/core-mask.u8', 'u1', 'r')
assert len(keys) == len(mask)
triples = []
for example in json.loads(data.read_text())['records']:
    row = []
    for home in example['owners']:
        i = int(np.searchsorted(keys, np.uint64(home)))
        row.append('outside' if i == len(keys) or int(keys[i]) != home else 'reporting' if mask[i] == 1 else 'buffer')
    triples.append({'owners': example['owners'], 'in the cut at radius 7,904': row})
answer = {'run': 'level202-r7904', 'manifest_sha256': hashlib.sha256((run / 'manifest.json').read_bytes()).hexdigest(), 'owners_in_run': len(keys),
          'script_sha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest(), 'examples': triples,
          'triples entirely outside': sum(set(t['in the cut at radius 7,904']) == {'outside'} for t in triples),
          'triples entirely reporting there': sum(set(t['in the cut at radius 7,904']) == {'reporting'} for t in triples)}
out.write_text(json.dumps(answer, indent=1) + '\n', encoding='utf-8')
print(answer['triples entirely outside'], answer['triples entirely reporting there'], len(triples))
