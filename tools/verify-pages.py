#!/usr/bin/env python3
"""Open every page and every entry of the player in a headless browser.

Serves docs/ on a free local port and checks, with Playwright's Chromium:
  - every page loads without a script error, a failed request or an error response,
  - every entry of the player opens under its title, shows observers on the screen substrate,
    plays to its last stage and reports no error,
  - earlier links resolve, and a row without a replay shows its notice.
Requests to other hosts are allowed. With --offline their failures are ignored.
Needs Python 3 with the playwright package and its Chromium (python3 -m pip install playwright,
then python3 -m playwright install chromium). Exits with status 77 when Playwright is missing.
"""
import argparse, functools, http.server, json, pathlib, subprocess, sys, threading

parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
parser.add_argument("--offline", action="store_true", help="ignore failed requests to other hosts")
parser.add_argument("--only", help="check only pages or entries whose name contains this text")
args = parser.parse_args()
try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print("Playwright is not installed. Skipping the browser checks.", file=sys.stderr)
    sys.exit(77)

root = pathlib.Path(__file__).resolve().parents[1]
docs = root / "docs"

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(docs)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_address[1]}/"
register = json.loads(subprocess.check_output(["node", "--input-type=module", "-e",
    "import {experiments,setups,pages} from './docs/LSS/player-experiments.js';"
    "console.log(JSON.stringify({experiments:experiments.map(e=>[e.id,e.title]),setups:setups.map(e=>[e.id,e.title,!!e.causal]),pages}))"],
    cwd=root, text=True))
failures, checked = [], 0

def watch(page, problems):
    local = lambda url: url.startswith(base)
    page.on("pageerror", lambda e: problems.append("script error: " + str(e)[:200]))
    page.on("console", lambda m: problems.append("console error: " + m.text[:200]) if m.type == "error" and not (args.offline and "Failed to load resource" in m.text) else None)
    page.on("requestfailed", lambda r: problems.append("failed request: " + r.url[:160]) if local(r.url) or not args.offline else None)
    page.on("response", lambda r: problems.append(f"HTTP {r.status}: {r.url[:160]}") if r.status >= 400 and (local(r.url) or not args.offline) else None)

def wanted(name):
    return not args.only or args.only in name

with sync_playwright() as p:
    browser = p.chromium.launch()
    def fresh():
        page = browser.new_page(viewport={"width": 1400, "height": 900})
        page.emulate_media(reduced_motion="reduce")
        problems = []
        watch(page, problems)
        return page, problems

    for path in sorted(docs.glob("*.html")):
        if not wanted(path.name): continue
        page, problems = fresh()
        page.goto(base + path.name, wait_until="load", timeout=60000)
        page.wait_for_timeout(2500)
        if not page.title(): problems.append("no title")
        checked += 1
        failures += [f"{path.name}: {x}" for x in problems]
        page.close()

    entries = [("experiment", i, t, False) for i, t in register["experiments"]] + [("setup", i, t, c) for i, t, c in register["setups"]]
    for kind, ident, title, causal in entries:
        if not wanted(ident): continue
        page, problems = fresh()
        page.goto(f"{base}?{kind}={ident}", wait_until="load", timeout=60000)
        try:
            page.wait_for_function("document.getElementById('timeline') && !document.getElementById('timeline').disabled", timeout=90000)
        except Exception:
            problems.append("the replay did not become ready: " + (page.evaluate("document.getElementById('status').textContent") or "no status")[:160])
        else:
            if page.evaluate("document.getElementById('now').textContent") != title: problems.append("wrong title")
            meta = page.evaluate("document.getElementById('screen-meta').textContent")
            if not any(ch.isdigit() and ch != "0" for ch in meta.split(" observers")[0]): problems.append("no observers on the screen substrate: " + meta)
            first = page.evaluate("document.getElementById('stage').textContent")
            page.evaluate("(()=>{const s=document.getElementById('timeline');s.value=s.max;s.dispatchEvent(new Event('input'));})()")
            page.wait_for_timeout(700)
            reading = page.evaluate("document.getElementById('screen-reading').textContent + document.getElementById('volume-reading').textContent + (document.getElementById('causal-reading')?.textContent||'')")
            if causal and not page.evaluate("document.getElementById('causal-reading').textContent"): problems.append("no causal reading at the last stage")
            if not (first or reading): problems.append("no stage label and no reading")
            status = page.evaluate("document.getElementById('status').textContent")
            if status.strip(): problems.append("status: " + status[:160])
            if not page.evaluate(f"!!document.querySelector('#experiment-index a[data-id=\"{ident}\"][aria-current]')"): problems.append("the index does not mark this entry")
        checked += 1
        failures += [f"{kind} {ident}: {x}" for x in problems]
        page.close()

    if wanted("links"):
        for ident, target in register["pages"].items():
            page, problems = fresh()
            page.goto(f"{base}?setup={ident}", wait_until="load", timeout=60000)
            page.wait_for_timeout(2500)
            expected = target.split("#")[0].lstrip("./")
            if expected not in page.url: problems.append(f"expected {target}, reached {page.url}")
            checked += 1
            failures += [f"earlier link {ident}: {x}" for x in problems]
            page.close()
        page, problems = fresh()
        page.goto(base + "?experiment=row-14", wait_until="load", timeout=60000)
        page.wait_for_timeout(1500)
        if "Row 14 has no replay" not in page.evaluate("document.getElementById('now').textContent"): problems.append("no notice for a row without a replay")
        checked += 1
        failures += [f"row notice: {x}" for x in problems]
        page.close()
    browser.close()
server.shutdown()
for line in failures: print("FAIL " + line)
print(f"Checked {checked} pages, replays and links in a headless browser: {len(failures)} problems.")
sys.exit(1 if failures else 0)
