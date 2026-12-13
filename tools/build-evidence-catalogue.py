#!/usr/bin/env python3
"""Render the public evidence catalogue and bind every local download."""
from pathlib import Path
from hashlib import sha256
import html
import json

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / 'docs'
MANIFEST = DOCS / 'data/evidence/catalogue-v1.json'


def esc(value):
    return html.escape(str(value), quote=True)


def build():
    data = json.loads(MANIFEST.read_text())
    files = {}
    for entry in data['evidence']:
        for link in entry['links']:
            if link.get('revision') == 'this-release':
                path = ROOT / link['path']
                payload = path.read_bytes()
                link['sha256'] = sha256(payload).hexdigest()
                link['bytes'] = len(payload)
                files[link['path']] = {'sha256': link['sha256'], 'bytes': len(payload)}
    data['local_downloads'] = files
    MANIFEST.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n')
    contents = []
    for entry in data['evidence']:
        identifier = esc(entry['id'])
        parts = [f'<article class="entry" id="{identifier}">',
                 f'<div class="eyebrow"><a href="#{identifier}">{identifier}</a><span>{esc(entry["kind"])}</span></div>',
                 f'<h2>{esc(entry["title"])}</h2>', f'<p class="summary">{esc(entry["summary"])}</p>',
                 f'<p>{esc(entry["what"])}</p>', f'<p class="scope"><strong>Scope.</strong> {esc(entry["scope"])}</p>',
                 f'<p><strong>Use the evidence.</strong> {esc(entry["instructions"])}</p>']
        if entry.get('verification'):
            parts.append(f'<p class="verification">{esc(entry["verification"])}</p>')
        if entry.get('command'):
            parts.append('<pre><code>' + esc(entry['command']) + '</code></pre>')
        parts.append('<ul class="links">')
        for link in entry['links']:
            parts.append(f'<li><a href="{esc(link["url"])}">{esc(link["label"])}</a><span>{esc(link["kind"])}</span></li>')
        parts.append('</ul>')
        if entry['id'] == 'E12':
            parts.append('''<div class="bench" aria-labelledby="gauge-bench-title">
<h3 id="gauge-bench-title">Run the finite current check</h3>
<p>This calculates the matrices in your browser. It reads no stored result to decide the outcome. Ranks use a scaled pivot tolerance of 10⁻⁹ and matrix identities an absolute tolerance of 10⁻⁹. Integer kernel and anomaly sums are exact.</p>
<div class="controls"><button id="gauge-run" type="button">Run current algebra check</button><button id="gauge-control" type="button">Run same-frame control</button><button id="gauge-export" type="button" disabled>Export this calculation</button></div>
<p id="gauge-status" role="status">Ready to calculate.</p>
<table class="readings"><caption>Calculation in this browser</caption><tbody id="gauge-readings"></tbody></table>
<details><summary>Complete calculation record</summary><pre id="gauge-json">No calculation yet.</pre></details>
</div>''')
        if entry['id'] == 'E13':
            parts.append('''<div class="bench" aria-labelledby="causal-bench-title">
<h3 id="causal-bench-title">Check every pair in the agreed history</h3>
<p>The browser first verifies the input graph's SHA-256 against the catalogue. It then computes reachability and all shortest undirected graph paths, using exact integer counts and rational margins. These are graph distances; smooth geodesics are not calculated.</p>
<div class="controls"><button id="causal-run" type="button">Run all-pairs history check</button><button id="causal-export" type="button" disabled>Export this history calculation</button></div>
<p id="causal-status" role="status">Ready to check 978 events.</p>
<table class="readings"><caption>Calculation in this browser</caption><tbody id="causal-readings"></tbody></table>
<details><summary>Complete history calculation</summary><pre id="causal-json">No calculation yet.</pre></details>
</div>''')
        if entry['id'] == 'E15':
            parts.append('''<div class="bench" aria-labelledby="representation-bench-title">
<h3 id="representation-bench-title">Run the finite charge-sector reader</h3>
<p>This calculation uses exact integer arithmetic. The first three occupation bits are colour modes and the last two are weak modes. The declared coherent programme adds −2 per occupied colour mode and +3 per occupied weak mode to a four-bit pointer, modulo 16. It reads only the final pointer.</p>
<div class="controls"><button id="representation-run" type="button">Run pointer and sector check</button><button id="representation-export" type="button" disabled>Export this reader calculation</button></div>
<p><label for="representation-occupation">Inspect a five-bit occupation</label> <select id="representation-occupation"></select></p>
<p id="representation-choice" aria-live="polite"></p>
<p id="representation-status" role="status">Ready to check the declared finite apparatus.</p>
<table class="readings"><caption>Calculation in this browser</caption><tbody id="representation-readings"></tbody></table>
<details><summary>Complete sector and pointer calculation</summary><pre id="representation-json">No calculation yet.</pre></details>
</div>''')
        parts.append('<details class="source-detail"><summary>Full URLs and file identities</summary><ul>')
        for link in entry['links']:
            full = link['url'] if link['url'].startswith('https://') else 'https://ldc.floatingpragma.ai/' + ('evidence.html' if link['url'].startswith('#') else '') + link['url']
            parts.append(f'<li><a class="full-url" href="{esc(link["url"])}">{esc(full)}</a>')
            if link.get('git_blob_sha'):
                parts.append(f'<br><small>Git blob SHA-1: <code>{esc(link["git_blob_sha"])}</code></small>')
            if link.get('sha256'):
                parts.append(f'<br><small>SHA-256: <code>{esc(link["sha256"])}</code> · {link["bytes"]:,} bytes</small>')
            parts.append('</li>')
        parts.extend(['</ul></details>', '</article>'])
        contents.append('\n'.join(parts))
    toc = ''.join(f'<li><a href="#{esc(e["id"])}"><span>{esc(e["id"])}</span> {esc(e["title"])}</a></li>' for e in data['evidence'])
    ldc = data['source_baselines']['ldc']['commit']
    law = data['source_baselines']['source_law']['commit']
    page = '''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#080e0c">
<title>Evidence catalogue · Large Defect Collider</title><link rel="canonical" href="https://ldc.floatingpragma.ai/evidence.html">
<style>
:root{color-scheme:dark;--bg:#080e0c;--panel:#101b16;--text:#e5eee7;--muted:#a5b7ab;--line:#30483a;--accent:#b6e8a3}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:16px/1.65 system-ui,-apple-system,sans-serif}a{color:var(--accent);text-underline-offset:.2em}a:hover{color:#fff}a:focus-visible,button:focus-visible,summary:focus-visible{outline:2px solid #e6f999;outline-offset:4px}header{border-bottom:1px solid var(--line);padding:1rem max(1.2rem,calc((100% - 1100px)/2));display:flex;gap:2rem;justify-content:space-between;align-items:center;flex-wrap:wrap}header>a{font-weight:700;color:var(--text);text-decoration:none}nav{display:flex;flex-wrap:wrap;gap:1rem;font-size:.9rem}nav [aria-current=page]{color:#fff}main{max-width:1100px;margin:0 auto;padding:3rem 1.2rem 5rem}h1{font-size:clamp(2rem,4.5vw,3.3rem);line-height:1.1;letter-spacing:-.035em;margin:.4rem 0 1rem}h2{font-size:1.65rem;line-height:1.2;margin:.5rem 0 1rem}h3{font-size:1.15rem;margin:.2rem 0}.lede{font-size:1.12rem;max-width:850px;color:var(--muted)}.label,.eyebrow{font-size:.76rem;font-weight:650;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}.metadata{margin-top:1.5rem;padding:1rem 1.2rem;border:1px solid var(--line);border-radius:7px;font-size:.85rem;overflow-wrap:anywhere}.metadata p{margin:.2rem 0}.toc{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));padding:0;margin:1.5rem 0 2.5rem;gap:.5rem 1.4rem;list-style:none}.toc a{text-decoration:none;font-size:.95rem}.toc span{font-variant-numeric:tabular-nums;color:var(--muted);margin-right:.45rem}.entry{border-top:1px solid var(--line);padding:2rem 0;scroll-margin-top:1rem;overflow-wrap:anywhere}.eyebrow{display:flex;gap:1rem}.eyebrow a{text-decoration:none}.summary{font-size:1.08rem}.scope{border-left:3px solid #688d58;padding:.6rem 1rem;background:var(--panel)}.verification{font-size:.88rem;color:var(--muted);overflow-wrap:anywhere}pre{background:#030805;border:1px solid var(--line);padding:1rem;overflow:auto;border-radius:4px;line-height:1.5}code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:.86em;overflow-wrap:anywhere}.links{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));list-style:none;padding:0;gap:.4rem 1.5rem}.links li{display:flex;flex-direction:column}.links span{font-size:.75rem;color:var(--muted)}details{margin-top:1rem}summary{cursor:pointer;color:var(--muted)}.source-detail ul{padding-left:1.2rem;font-size:.85rem}.source-detail li{margin:.7rem 0}.full-url{overflow-wrap:anywhere}.bench{background:var(--panel);border:1px solid #496541;padding:1.4rem;border-radius:7px;margin:1.5rem 0}.controls{display:flex;gap:.7rem;flex-wrap:wrap}button{padding:.65rem 1rem;border:1px solid #7c9d6e;background:#1c3222;color:#eaf5e5;border-radius:4px;font:inherit;font-size:.9rem;cursor:pointer}select{max-width:100%;padding:.5rem;background:#1c3222;color:var(--text);border:1px solid #7c9d6e;border-radius:4px;font:inherit}button:hover{background:#2e4a30}button:disabled{opacity:.45;cursor:default}#gauge-status,#causal-status,#representation-status{font-weight:650}#gauge-status[data-result=pass],#causal-status[data-result=pass],#representation-status[data-result=pass]{color:#b6e8a3}#gauge-status[data-result=control]{color:#f1d68d}#gauge-status[data-result=fail],#causal-status[data-result=fail],#representation-status[data-result=fail]{color:#ffaaaa}.readings{border-collapse:collapse;width:100%;font-size:.9rem}.readings caption{text-align:left;color:var(--muted);padding:.5rem 0}.readings th,.readings td{text-align:left;border-bottom:1px solid var(--line);padding:.4rem 0}.readings th{font-weight:400}.readings td{text-align:right;font-variant-numeric:tabular-nums}footer{font-size:.85rem;color:var(--muted);border-top:1px solid var(--line);padding-top:1.5rem}@media(max-width:600px){main{padding-top:2rem}.links{grid-template-columns:1fr}.bench{padding:1rem}header{gap:.7rem}}
</style><script type="module" src="LSS/evidence-gauge.js"></script><script type="module" src="LSS/evidence-causal.js"></script><script type="module" src="LSS/evidence-representation.js"></script><script type="module" src="LSS/law-context.js"></script></head><body>
<header><a href="./">Pragma Research · Collider</a><nav aria-label="Main navigation"><a href="./">Player</a><a href="catalogue.html">Excitations</a><a href="standard-model.html">Particles</a><a href="instruments.html">Instruments</a><a href="journal.html">Journal</a><a href="evidence.html" aria-current="page">Evidence</a></nav></header>
<main><p class="label">Large Defect Collider · public evidence</p><h1>Finite experiments and<br>reproducible evidence</h1><p class="lede">Open a replay, keep the named preparation and observer, and export the record behind the reading. Each entry separates executable measurements, independent mathematical checks and reported candidate evidence.</p>
<div class="metadata"><p><strong>Catalogue version: VERSION.</strong> Evidence IDs E01–E22 are stable anchors.</p><p>Initial audited player baseline: <code>LDC_COMMIT</code>.</p><p>Source-law baseline: <code>LAW_COMMIT</code>.</p><p><a href="data/evidence/catalogue-v1.json">Download the catalogue and file hashes</a>. For an immutable citation, pin this manifest and its relative downloads to the same repository revision.</p></div>
<ul class="toc">TOC</ul>
CONTENTS
<footer><p>The cited code and receipts identify the operations, data and scope of each result. Shared source geometry or one simulation law does not turn related controls into independent acquisitions.</p><p><a href="./">Return to the player</a> · <a href="https://github.com/muellerberndt/large-defect-collider">Source repository</a> · Catalogue VERSION</p></footer></main></body></html>
'''.replace('VERSION', esc(data['version'])).replace('LDC_COMMIT', ldc).replace('LAW_COMMIT', law).replace('TOC', toc).replace('CONTENTS', '\n'.join(contents))
    (DOCS / 'evidence.html').write_text(page)
    print(f"Rendered {len(data['evidence'])} entries; bound {len(files)} local downloads.")


if __name__ == '__main__':
    build()
