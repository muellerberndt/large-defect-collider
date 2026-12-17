#!/usr/bin/env python3
"""Open every page and every entry of the player in a headless browser.

Serves docs/ on a free local port and checks, with Playwright's Chromium:
  - every page loads without a script error, a failed request or an error response,
  - every page fits a phone 390 pixels wide without sideways scrolling,
  - each particle guide opens by hash, links to its experiment and leads back to the matching particles,
  - with every other host blocked, no page shows a bare browser error or raises a script error,
  - every entry of the player opens under its title and shows observers on the screen substrate,
  - every stage of every entry, reached with the keyboard, has a label and lights at least one observer
    on the substrate or states that it reads another cut, and the last stage reports no error,
  - the long stage labels of the experiments fit a phone, and the transport bar fits a laptop screen,
  - a cut that has not been released shows a notice while the page works with the default cut,
  - every archived page opens with the line that leads to the current Collider and stays out of the index,
  - every page in docs/v4/ fills its frame on a laptop and a phone,
  - an address published for an archived replay opens the player that holds it,
  - the bare root address and the masthead brand open Holographic world without loading another player,
    and the head of Holographic world opens the story in five parts,
  - earlier links resolve, and a row without a replay shows its notice.
Requests to other hosts are allowed. With --offline their failures are ignored.
Needs Python 3 with the playwright package and its Chromium (python3 -m pip install playwright,
then python3 -m playwright install chromium). Exits with status 77 when Playwright is missing.
"""
import argparse, functools, http.server, json, os, pathlib, subprocess, sys, threading
from fractions import Fraction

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

class Server(http.server.ThreadingHTTPServer):
    # A page requests dozens of modules at once. The default queue of five connections resets some of them.
    request_queue_size = 128
    daemon_threads = True

server = Server(("127.0.0.1", 0), functools.partial(Quiet, directory=str(docs)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_address[1]}/"
register = {"experiments": [], "setups": [], "pages": {}}
if args.only != "evidence.html":
    register = json.loads(subprocess.check_output(["node", "--input-type=module", "-e",
        "import {experiments,setups,pages} from './docs/LSS/player-experiments.js';"
        "console.log(JSON.stringify({experiments:experiments.map(e=>[e.id,e.title]),setups:setups.map(e=>[e.id,e.title,!!e.causal]),pages}))"],
        cwd=root, text=True))
failures, checked = [], 0

def watch(page, problems, offline=args.offline):
    local = lambda url: url.startswith(base)
    page.on("pageerror", lambda e: problems.append("script error: " + str(e)[:200]))
    page.on("console", lambda m: problems.append("console error: " + m.text[:200]) if m.type == "error" and not (offline and "Failed to load resource" in m.text) else None)
    page.on("requestfailed", lambda r: problems.append(f"failed request ({r.failure}): {r.url[:160]}") if local(r.url) or not offline else None)
    page.on("response", lambda r: problems.append(f"HTTP {r.status}: {r.url[:160]}") if r.status >= 400 and (local(r.url) or not offline) else None)

READY = "document.getElementById('timeline') && !document.getElementById('timeline').disabled"
text = lambda page, ident: page.evaluate(f"document.getElementById('{ident}')?.textContent ?? ''")

# A script error that a page catches and prints raises no console error: read the page for it.
# Every masthead also carries its ? toggle.
SHOWN_ERROR = r"""() => (document.body.innerText.match(/[^\n]*(?:could not be loaded|Cannot (?:set|read) properties|is not a function|is not defined)[^\n]*/) || [''])[0]"""
def shown_errors(page):
    found = []
    shown = page.evaluate(SHOWN_ERROR)
    if shown: found.append("page shows an error: " + shown[:160])
    if page.evaluate("!!document.querySelector('header.mast') && !document.querySelector('.mast .help-toggle')"):
        found.append("masthead without its ? toggle")
    return found

def wanted(name):
    return not args.only or args.only in name

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("LDC_CHROMIUM"))
    def fresh(width=1400, height=900, blocked=False):
        page = browser.new_page(viewport={"width": width, "height": height})
        page.emulate_media(reduced_motion="reduce")
        problems = []
        watch(page, problems, args.offline or blocked)
        if blocked: page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
        return page, problems

    ARCHIVED = """() => ({line: document.querySelector('.law-bar')?.innerText.trim() ?? '', link: document.querySelector('.law-bar a')?.href ?? '',
      robots: document.querySelector('meta[name=robots]')?.content ?? '', seen: (document.querySelector('.law-bar')?.getBoundingClientRect().top ?? 999) < 200})"""
    def archive_line(page):
        state = page.evaluate(ARCHIVED)
        whole = state["line"] == "Archived page of an earlier experiment. The current Collider is here."
        return [] if whole and state["seen"] and state["robots"] == "noindex" and state["link"] == base + "v5/?mode=world" else [f"archive line: {state}"]

    # docs/index.html is the entry page, which the landing checks cover.
    for path in sorted(docs.glob("*.html")):
        if not wanted(path.name) or path.name == "index.html": continue
        page, problems = fresh()
        camera_reads, index_reads = [], []
        if path.name == "catalogue.html":
            page.on("request", lambda request: index_reads.append(request.url) if any(
                part in request.url for part in ("/profiles/", "sql-wasm", "catalogue-worker", "discovery.json")) else None)
        if path.name == "journal.html":
            page.on("request", lambda request: camera_reads.append(request.url.split("/")[-1])
                    if "/player-electric/" in request.url else None)
        page.goto(base + path.name, wait_until="load", timeout=60000)
        page.wait_for_timeout(2500)
        if page.evaluate("!!document.querySelector('header.mast')"): problems += archive_line(page)
        if not page.title(): problems.append("no title")
        if not page.evaluate("!!document.querySelector('h1')"): problems.append("no heading")
        problems += shown_errors(page)
        if path.name == 'standard-model.html':
            page.wait_for_selector('#guess-table.enhanced')
            rows = page.locator('#guess-table tbody:visible')
            assert rows.count() == 30 and rows.first.get_attribute('id') == 'photon'
            assert page.locator('#photon .map-reading').evaluate('(el)=>el.getBoundingClientRect().width') > 200
            for k,n in [('Leptons',12),('Quarks',12),('Bosons',6),('All',30)]:
                page.locator('#map-filters button').filter(has_text=k).click()
                assert rows.count()==n
            page.fill('#map-search','W-')
            assert rows.count()==1 and rows.first.get_attribute('id')=='w-minus'
            page.fill('#map-search','79044080098360')
            assert rows.count()==6
            page.fill('#map-search','unlisted-test-value')
            page.locator('#map-empty button').click()
            page.select_option('#map-sort','name')
            assert rows.first.get_attribute('id')=='antimuon'
            page.select_option('#map-sort','best')
            assert page.locator('#guess-table .case, #guess-table tr.info').count() == 0
            page.locator('#electron .open-entry').click()
            page.wait_for_url(base + 'particle-guide.html#charged-leptons')
            page.locator('article#charged-leptons .targets a[href$="#muon"]').click()
            page.wait_for_url(base + 'standard-model.html#muon')
            page.wait_for_selector('#muon.shown')
            assert page.locator('#guess-table .shown').count() == 1
            # Legacy group bookmarks and the selected cut survive the round trip on a phone.
            page.set_viewport_size({'width':390,'height':800})
            page.goto(base + '/' + path.name + '?run=level202-r3000#neutrinos')
            page.wait_for_selector('#electron-neutrino.shown')
            assert page.url == base + path.name + '?run=level202-r3000#neutrinos'
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            page.locator('#electron-neutrino .open-entry').click()
            page.wait_for_url(base + 'particle-guide.html?run=level202-r3000#neutrinos')
            panel = page.locator('article#neutrinos')
            panel.wait_for(state='visible')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert panel.locator('.sources a').first.evaluate('a => a.href') == (
                base + 'particles-leptons.html?run=level202-r3000#neutrinos')
            panel.locator('.targets a[href$="#tau-antineutrino"]').click()
            page.wait_for_url(base + 'standard-model.html?run=level202-r3000#tau-antineutrino')
            page.wait_for_selector('#tau-antineutrino.shown')
        if path.name == 'particle-guide.html':
            data = json.loads((docs / 'data/particle-guesses.json').read_text())
            guides = page.locator('article.group-guide')
            visible = page.locator('article.group-guide:visible')
            assert guides.count() == len(data['groups']) == 13
            assert visible.count() == 1 and visible.first.get_attribute('id') == 'photon'
            for group, entry in data['groups'].items():
                page.goto(base + path.name + '#' + group)
                guide = page.locator('article.group-guide#' + group)
                guide.wait_for(state='visible')
                assert visible.count() == 1, group
                assert guide.locator('ol.steps > li:visible').count() == 3, group
                assert guide.locator('.sources a').first.evaluate('a => a.href') == base + entry['experiment'], group
                targets = guide.locator('.targets a:visible').evaluate_all('links => links.map(a => a.href)')
                expected = [base + 'standard-model.html#' + row['id']
                            for row in data['particles'] if row['group'] == group]
                assert sorted(targets) == sorted(expected), group
        if path.name == "catalogue.html":
            page.wait_for_selector('#reading-body[data-ready="primary"]')
            # The readings view reads no footprint profiles, no SQLite and no archive index.
            assert not index_reads, index_reads
            assert '2,006,862' in page.locator('#reading-body').inner_text()
            page.select_option('#comparison', 'pair_primary')
            page.select_option('#outcome', '3')
            assert '1,001,113' in page.locator('#reading-body').inner_text()
            def choose_reading(k):
                page.locator('#instruments a[href="#'+k+'"]').click()
                page.wait_for_selector('#reading-body[data-ready="'+k+'"]')
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            choose_reading('load')
            page.select_option('#outcome', '1')
            assert '40,172,245' in page.locator('#reading-body').inner_text()
            choose_reading('booked')
            page.select_option('#comparison', 'route_0')
            choose_reading('pulse')
            assert '1,414' in page.locator('#reading-body .stats').inner_text()
            page.select_option('#pulse-blade', '22')
            assert 'Unresolved' in page.locator('#reading-body .stats').inner_text()
            choose_reading('arrival')
            page.select_option('#outcome', 'home')
            assert page.locator('#reading-body .stats b').first.inner_text() == "1"
            choose_reading('memory')
            assert '0.92704' in page.locator('#reading-body .stats').inner_text()
            assert page.locator('#memory-pair option').count() == 3
            assert page.locator('#memory-wait option').count() == 10
            page.select_option('#memory-pair', '10-11')
            page.select_option('#memory-wait', '1144')
            assert '0.90745' in page.locator('#reading-body .stats').inner_text()
            assert '25–66' in page.locator('#memory-report').inner_text()
            assert page.url.endswith('#memory/10-11/1144')
            page.get_by_text('What if nobody adds a tag?', exact=True).click()
            assert '8,553,968,580' in page.locator('#reading-body').inner_text()
            assert '0.90776' in page.locator('#reading-body').inner_text()
            assert page.locator('#reading-body a[download][href$="release-comparisons.json"]').count() == 1
            page.get_by_text('Can a distant pair hear the phase?', exact=True).click()
            for value in ['0.07337%', '0.0136545', '0.94048', '1,353', '19.24%', '0.9452', '161.05', '0.48824']:
                assert value in page.locator('#reading-body').inner_text()
            assert page.locator('#reading-body a[download][href$="remote-readings.json"]').count() == 1
            page.get_by_text('How many quanta travelled?', exact=True).click()
            for value in ['97.2343%', '70.0678%', '2.0652%', '3.7007%', '0.5430%', '81.0673%', '0.01234568']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="electric-count.json"]').count() == 1
            page.get_by_text('Can the listeners guess one hidden sign?', exact=True).click()
            for value in ['73.759%', '57.410%', '50.216%']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('What stays linked to the opening pair?', exact=True).click()
            for value in ['0.002440', '0.005842', '11 of 21', '0.00060']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="released-tests.json"]').count() >= 1
            page.get_by_text('Can two pairs catch a quantum signal?', exact=True).click()
            for value in ['0.000160641', '0.000323332', '14, 42, 43, 44']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="terminal-comparisons.json"]').count() >= 1
            page.get_by_text('Do both changes leave the sender?', exact=True).click()
            for value in ['1446750969', '70 of 256', '1/32']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="charge-and-separation.json"]').count() >= 1
            stable = page.locator('#ends-report .scroll').inner_text()
            assert 'contrast -2' in page.locator('#ends-report').inner_text()
            page.locator('#ends-sender').select_option('rival')
            assert 'contrast +2' in page.locator('#ends-report').inner_text()
            assert page.locator('#ends-report .scroll').inner_text() == stable
            for width, expected in [('1', '0 of 2'), ('4', '6 of 16'), ('8','70 of 256')]:
                page.locator('#ends-width').select_option(width)
                assert expected in page.locator('#ends-ramp').inner_text()
            page.get_by_text('Can a birth stay on just two faces?', exact=True).click()
            for value in ['1365652459', '0.0004783280', '1/57']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="confined-and-mediated.json"]').count() >= 1
            assert page.locator('#confined-case option').count() == 26
            assert '-3 thirds' in page.locator('#single-local').inner_text()
            page.locator('#confined-case').select_option('15')
            for value in ('1562455092','0.0000002393'):
                assert value in page.locator('#confined-report').inner_text(), value
            for start in range(15):
                page.locator('#single-start').select_option(str(start))
                observed = page.locator('#single-local').inner_text()
                assert '0 thirds' in observed and 'signal changes' in observed
            page.locator('#confined-case').select_option('1')
            assert 'signal stays flat' in page.locator('#single-local').inner_text()
            page.get_by_text('Can two launches check each other without a reference wave?', exact=True).click()
            for value in ['94.461%', '88.521%', '94.839%', '2.713 per million']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can one distant contact count the travelling packet?', exact=True).click()
            for value in ['95.10%', '41.73%', '0–3, 0–4, 1–3']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can one contact recognize the whole opening?', exact=True).click()
            for value in ['98.80%', '369 of 369', '156 pairs pass']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can one final reading test for one quantum?', exact=True).click()
            for value in ['91.03%', '98.74%', '68.50%', '59.34%']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can one contact count a trapped quantum?', exact=True).click()
            for value in ['94.366% to 98.692%', '0.218% to 0.291%', '1.806%', 'Simulated Level 202 and Level 1']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can a second material pair recover the signal?', exact=True).click()
            for value in ['97.13%', '4,571', '4,962', 'Can the third pair stay silent?', '106,397', '79.61%']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can one ordinary opening test every radiation line?', exact=True).click()
            for value in ['98,304 simulated trials', '3,415 failed returns', '89.87%', 'Can the silent location hide a change?']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can eighteen delays test an entire flight?', exact=True).click()
            for value in ['2 dark-port events in 525,769,130', '262,145 records', '99.12%']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can the receiver finish before either opening resets?', exact=True).click()
            for value in ['0.931306 and -0.068694', '756 settings', '94.96%']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can two ordinary openings produce a joint signal on their own?', exact=True).click()
            for value in ['20,857', '1.9524', '95.40%']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can the launch be public?', exact=True).click()
            for value in ['0.96285', '0.007060', '0.0187%']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can a relay replace a pulse when the appointment is public?', exact=True).click()
            for value in ['0.00000008', '0.007371', '1.4776%']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can one pair follow a signal without choosing the launch?', exact=True).click()
            for value in ['1.4493%', '1.5059%', '0.01308555']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can one local kick test how a charge signal travels?', exact=True).click()
            for value in ['0.12403', '2.56028', '0.09049']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can one distant pair check the two-copy result?', exact=True).click()
            for value in ['2.0538%', '98.42%', '0.00040890']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can two copies test persistence without selecting launches?', exact=True).click()
            for value in ['2.0538%', '0.00042183', '0.00005571']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can an ordinary opening launch a clean packet?', exact=True).click()
            for value in ['1.78%', '96.56%', '30.23%']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can observers locate the launch without knowing the balancing charges?', exact=True).click()
            for value in ['14,737', '456,456', '225']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Which end sent the packet?', exact=True).click()
            for value in ['96.45%', '0.015%', '18, 25, 40']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can equal visits launch a single quantum?', exact=True).click()
            for value in ['8,605 of 8,974', '0.15117%', '95.804%', '95.191%', '88.589%']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="free-tests.json"]').count() >= 1
            for group, contacts, rate in [('native', '290 of 302', '0.14910%'), ('4','6,526 of 6,789','0.15350%')]:
                page.locator('#equal-level').select_option(group)
                report = page.locator('#equal-report').inner_text()
                assert contacts in report and rate in report
            choose_reading('groups')
            page.get_by_text('Can the work meter also power the split?', exact=True).click()
            for value in ['6.975078', '5.021078']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Does the group with the larger recoil stay ahead?', exact=True).click()
            for value in ['1.036993', '1.017699']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can a finite supply power the separation?', exact=True).click()
            for value in ['7.007930781', '0.04178%', '1.68e+80']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="released-tests.json"]').count() >= 1
            page.get_by_text('What survives when the drive stops?', exact=True).click()
            for value in ['2,784', '0.019048', '-0.147618']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="released-tests.json"]').count() >= 1
            page.get_by_text('Can observers follow the same three groups?', exact=True).click()
            for value in ['82.9571%', '0.0689%', '82.2356%']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="terminal-comparisons.json"]').count() >= 1
            page.get_by_text('Which receiver gets energy from the conversion?', exact=True).click()
            for value in ['382,480', '0.353848', '-0.191554']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="terminal-comparisons.json"]').count() >= 1
            page.get_by_text('Can all nine keep their readings after separation?', exact=True).click()
            for value in ['0.0000002628', '0.0000007285', '14 of 81']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="charge-and-separation.json"]').count() >= 1
            page.get_by_text('Does a more distant receiver fix the ordering?', exact=True).click()
            for value in ['0.160471', '-0.002537', '-0.230695']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="charge-and-separation.json"]').count() >= 1
            page.get_by_text('How many seams must change for a breakup?', exact=True).click()
            for value in ['3 of 81']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="confined-and-mediated.json"]').count() >= 1
            page.get_by_text('What remains after moving the nine out and back?', exact=True).click()
            for value in ['0.266693', '24 paths']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="confined-and-mediated.json"]').count() >= 1
            page.get_by_text('Can radiation pay the price of a charge move?', exact=True).click()
            for value in ['2.047e-7', '0.008250', '0.991750', '5.049', '37 distinct positive energy gaps']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can the nine keep their joint signal elsewhere?', exact=True).click()
            for value in ['20.0629%', '13.7392%', '9, 11, 36, 38, 57', '48 with 405']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can two contacts at a time verify the joint colour signal?', exact=True).click()
            for value in ['220 ways', '2/3', '144 give', '48 give', '78 pilot', '702 adjustable']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can two local readers locate six unseen charges?', exact=True).click()
            for value in ['218,618,940 possible six-holder sets', '90.8% intact', 'more than 63% at any count', '32 predicted products', 'without a work assumption']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('What changes when the three groups are left alone?', exact=True).click()
            for value in ['1.955 at count 131', '1.70 at least once every 263 counts', '58.535 millionths']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can two nines stay together without a referee?', exact=True).click()
            for value in ['176.811 millionths', '0.429346 millionths', '1.323427 millionths', 'Simulated Level 1']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can partners trade places without losing a group?', exact=True).click()
            for value in ['4,834 competing matchings', 'more than 0.000229', 'Recording the first decision drops that to 50%']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can the owners detect a neutral replacement?', exact=True).click()
            for value in ['1 of 209 routing patterns', '0.018740 before carriage and 0.018787 afterwards', '100, 010, 001']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('What changes when the companion can move?', exact=True).click()
            for value in ['none of 29,181 detached placements', '23 detached placements', 'A swap from 34 to 35']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can a whole constituent move below the price of detaching it?', exact=True).click()
            for value in ['411 detached placements', '5 booked rounds', 'identical field readings can hide a split']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Does losing the neutral member cost more than moving it?', exact=True).click()
            for value in ['same 14 booked contacts', '6 neutral cases', '38 work units']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can a neutral member leave without changing the field?', exact=True).click()
            for value in ['1/2 of selected attempts', '6 matched comparisons', 'Compare 50 with 69']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can three intact groups separate at the same energy?', exact=True).click()
            for value in ['0.002039', '4,451,452,281', '-5.287e-10', '762,939,453,125']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can three local comparisons select the joint colour signal?', exact=True).click()
            for value in ['2/135', '2/32805', '10935', '192']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can ordinary repairs form both charge patterns on the same nine holders?', exact=True).click()
            for value in ['0.228304', '51.78%', '0.082187', '0.018508']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('How much work does it take to separate three identified groups?', exact=True).click()
            for value in ['0.008224', '0.369585', '0.037771', '460']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can three groups develop a joint signal while left alone?', exact=True).click()
            for value in ['55,474', '3.710', '2.995', '486']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can three phase comparisons locate all nine holders?', exact=True).click()
            for value in ['109', '-0.231574', '-0.284907', '-0.133890']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can a finite supply pay for every exchange?', exact=True).click()
            for value in ['8,873–8,874', '8,954–8,956', '41.3757%', '92.2976%', '45,069']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can all nine move together below the separation price?', exact=True).click()
            for value in ['41.3754%', '92.2968%', '42.2842%', '93.2805%', '0.9955%', '1.5179%', '680,651', '572,174']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can separation cost nothing at the end but require work on the way?', exact=True).click()
            for value in ['0.354748', '0.0122797', '1,374,504', '2,611,380']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="free-tests.json"]').count() >= 1
            page.get_by_text('Can the outside partner have one fixed price?', exact=True).click()
            for value in ['+0.091788', '-0.018930', '-0.591498', '+0.208502']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can the standard change which group looks heavier?', exact=True).click()
            for value in ['-0.026028', '0.017653', '0.657582']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can one upper be weighed against a vacancy?', exact=True).click()
            for value in ['0.717945', '1/180', '0.000529']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can the nine be priced without choosing where the companion waits?', exact=True).click()
            for value in ['0.310237', '0.173368', '-0.091531', '0.006084']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can moving all nine together measure their inertia?', exact=True).click()
            for value in ['0.713532', '1.153852', '0.446412', '-0.307894']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('How much work could the receiver be hiding?', exact=True).click()
            for value in ['60.3956%', '0.155', '0.260807', '0.21742410', '0.21056']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can a receiver set the price of the stock itself?', exact=True).click()
            for value in ['0.177254', '904,320', '0.007499']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('What can moving the companion tell us about the nine?', exact=True).click()
            for value in ['0.352088', '0.751093', '0.008880']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can work crossing the boundary weigh the nine?', exact=True).click()
            for value in ['0.022555', '-0.014068', '-0.060661']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can a direction carried by the field weigh the nine?', exact=True).click()
            for value in ['-0.004471 to 0.004471', '0.006555 to -0.006555', '5.071455 or 10.142911']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can a second opening supply the missing mass reference?', exact=True).click()
            for value in ['-0.163832 to -0.171364', '0.015262 to 0.054318', '3,020 of 3,025']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can one pair isolate the part of the price that changes with the nine?', exact=True).click()
            for value in ['0.002497', '0.038099', '-0.009994']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can two ordinary openings give the neutral nine a higher stationary price?', exact=True).click()
            for value in ['0.018216', '0.033857', '-0.004242']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Which energy orders survive a distant return?', exact=True).click()
            for value in ['0.008224758', '0.371930', '0.466657']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can the nine be weighed after subtracting their opposite partner?', exact=True).click()
            for value in ['-0.171012', '+0.066892', '-0.234450']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can opposite charges remove the price of a companion?', exact=True).click()
            for value in ['+0.048292', '-0.199058', '0.134275']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can nine clocks put both preparations on one scale?', exact=True).click()
            for value in ['+0.008588', '-0.011412', '-0.004745']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Does a pulse that reaches the nine make them recoil?', exact=True).click()
            for value in ['52', '+0.020437', '+0.086785']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('What does a round trip reveal about the three groups?', exact=True).click()
            for value in ['0.779448', '0.895287', '20,128']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('What does the whole separated product cost?', exact=True).click()
            for value in ['0.633321', '+0.021901']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="free-tests.json"]').count() >= 1
            page.get_by_text('What if the controller keeps a work record?', exact=True).click()
            assert '7.000006150' in page.locator('#split-result').inner_text()
            page.select_option('#split-record', 'sigma_at_most_02158_upper')
            assert '6.999995663' in page.locator('#split-result').inner_text()
            page.select_option('#split-record', 'route_record_upper')
            assert '0.000000000' in page.locator('#split-result').inner_text()
            page.get_by_text('Which part of a moving group costs more to run?', exact=True).click()
            assert '-0.311344' in page.locator('#ring-result').inner_text()
            page.select_option('#ring-duty', '1')
            assert '0.083506' in page.locator('#ring-result').inner_text()
            assert page.locator('#reading-body a[download][href$="group-controls.json"]').count() == 2
            assert '786,225' in page.locator('#reading-body').text_content()
            assert '46 / 81' in page.locator('#reading-body').text_content()
            assert '37/36' in page.locator('#reading-body').text_content()
            assert '7.130' in page.locator('#reading-body .stats').inner_text()
            assert '-1/60' in page.locator('#reading-body .stats').inner_text()
            page.get_by_text('Can we subtract the outside charge?', exact=True).click()
            for value in ['0.58103512', '0.03478', '-0.02752', '1553016906', '-5/9', '-22/81']:
                assert value in page.locator('#reading-body').inner_text()
            page.get_by_text('Can the same launch reach a silent split?', exact=True).click()
            for value in ['5,202', '1/2916', '-0.02483', '34 local comparisons']:
                assert value in page.locator('#reading-body').inner_text()
            page.select_option('#group-layout','II')
            page.select_option('#group-probe','P')
            for value in ['0.61201159', '0.04746', '-0.04335', '-35/54', '-37/162']:
                assert value in page.locator('#reading-body').text_content()
            assert '7.269' in page.locator('#reading-body .stats').inner_text()
            assert '-1/12' in page.locator('#reading-body .stats').inner_text()
            page.select_option('#group-rule','sharp')
            assert '6.667' in page.locator('#reading-body .stats').inner_text()
            page.reload()
            page.wait_for_selector('#reading-body[data-ready="groups"]')
            assert page.locator('#group-rule').input_value() == 'sharp'
            page.select_option('#group-rule','uninformed')
            assert '8.000' in page.locator('#reading-body .stats').inner_text()
            page.get_by_text('Does selecting one split change the answer?', exact=True).click()
            for reading in ('7.01159','0.316405','4.5126%', '108,801'):
                assert reading in page.locator('#reading-body').inner_text()
            with page.expect_download() as event:
                page.get_by_text('Download the Level 1 comparison').click()
            split = json.loads(event.value.path().read_text())
            assert split['level'] == 1 and not split['archived'] and split['free_binding'] is None
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            choose_reading('witness')
            assert page.locator('#witness-case option').count() == 489
            assert '463' in page.locator('#reading-body .stats').inner_text()
            assert page.locator('#witness-answer').is_hidden()
            page.click('#reveal-witness')
            assert '1360103518' in page.locator('#witness-answer').inner_text()
            page.select_option('#witness-stage', 'later')
            assert page.locator('#witness-case option').count() == 4
            assert '-2/225' in page.locator('#reading-body').inner_text()
            page.select_option('#witness-case', '7431580-7431622/4')
            page.get_by_text('What if the transfer could be any amount?', exact=True).click()
            assert 'one case' in page.locator('#transfer-condition').inner_text()
            assert '−1/15' in page.locator('#reading-body').inner_text()
            assert '+1/15' in page.locator('#reading-body').inner_text()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.select_option('#witness-stage', 'paired')
            assert page.locator('#witness-case option').count() == 18
            page.select_option('#witness-case', '1183374-1187182/5')
            page.reload()
            page.wait_for_selector('#reading-body[data-ready="witness"]')
            assert page.locator('#witness-case').input_value() == '1183374-1187182/5'
            assert 'Either end' in page.locator('#reading-body').inner_text()
            with page.expect_download() as event:
                page.click('#save-witness')
            case = json.loads(event.value.path().read_text())
            assert case['pooled_two_wait_condition']=='extra_local'
            assert case['panel']['inferred_neutral'] is None
            assert case['addition']['added'] == -3 and case['addition']['predicted'] == 0
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            choose_reading('species')
            assert page.locator('#signature option').count() == 13
            page.select_option('#signature', 'charged-leptons')
            assert page.locator('#charged-case option').count() == 6
            for key, matches in [('park', 1), ('upper', 1), ('one', 1), ('two', 3), ('reversed', 3), ('double', 3)]:
                page.select_option('#charged-case', key)
                answer = page.locator('#charged-answers').inner_text()
                assert str(matches) + ' of 6 preparations' in answer
                if matches == 3:
                    assert '−2/3' in answer and 'split, no swap' in answer and 'quiet, +3' in answer
            page.reload()
            page.wait_for_selector('#reading-body[data-ready="species"]')
            assert page.locator('#charged-case').input_value() == 'double'
            with page.expect_download() as event:
                page.click('#save-lead')
            lead = json.loads(event.value.path().read_text())
            assert lead['studies']['separateBookings'].endswith('catalogue_balance/CROSSCHECK.md')
            assert lead['research']['preparations']['source']['archived']
            assert not lead['research']['preparations']['other']['ranked']
            delivery = lead['calculatedDelivery']
            assert delivery.pop('selected') == 'double'
            assert delivery == json.loads((docs / 'LSS/data/observer-readings/charged-route.json').read_text())
            checks = lead['separateBookings']
            assert checks == json.loads((docs / 'LSS/data/observer-readings/charged-crosscheck.json').read_text())
            desktop = page.viewport_size
            page.set_viewport_size({'width': 390, 'height': 800})
            page.get_by_text('Can one pair tell if the charge came back?', exact=True).click()
            panel = page.locator('#reading-body').inner_text()
            for value in ('7/18', '13/18', '−137/162', '−37/162'):
                assert value in panel
            with page.expect_download() as event:
                page.get_by_text('Download the three readings and controls').click()
            assert json.loads(event.value.path().read_text()) == json.loads(
                (docs / 'LSS/data/observer-readings/charge-return.json').read_text())
            page.get_by_text('Can a longer wait hide a split?', exact=True).click()
            assert '−40/9' in page.locator('#reading-body').inner_text()
            with page.expect_download() as event:
                page.get_by_text('Download the wait comparison').click()
            assert json.loads(event.value.path().read_text()) == json.loads(
                (docs / 'LSS/data/observer-readings/charge-wait.json').read_text())
            page.get_by_text('Which reading separates halves from wholes on Level 202?', exact=True).click()
            voltage = page.get_by_text('Download the Level 202 split test')
            assert voltage.is_visible() and voltage.get_attribute('download') is not None
            assert '5/144' in voltage.locator('xpath=ancestor::details[1]').inner_text()
            assert page.request.get(voltage.evaluate('a => a.href')).json() == json.loads(
                (docs / 'LSS/data/observer-readings/charge-voltage.json').read_text())
            page.get_by_text('Can two neighbours untangle three distant signals?', exact=True).click()
            distant = page.get_by_text('Download the distant readings')
            assert distant.is_visible() and distant.get_attribute('download') is not None
            assert '729/256' in distant.locator('xpath=ancestor::details[1]').inner_text()
            assert page.request.get(distant.evaluate('a => a.href')).json() == json.loads(
                (docs / 'LSS/data/observer-readings/charge-moments.json').read_text())
            page.get_by_text('Can counting the other seats rule out halves?', exact=True).click()
            hosts = page.get_by_text('Download the three preparations')
            assert hosts.is_visible() and hosts.get_attribute('download') is not None
            assert '376,200' in hosts.locator('xpath=ancestor::details[1]').inner_text()
            assert page.request.get(hosts.evaluate('a => a.href')).json() == json.loads(
                (docs / 'LSS/data/observer-readings/charge-hosts.json').read_text())
            page.get_by_text('Can a single comparison rule out a split?', exact=True).click()
            flag = page.get_by_text('Download every reader setting')
            assert flag.is_visible() and flag.get_attribute('download') is not None
            flag_panel = flag.locator('xpath=ancestor::details[1]')
            assert '¼ and ¾' in flag_panel.inner_text()
            assert page.request.get(flag.evaluate('a => a.href')).json() == json.loads(
                (docs / 'LSS/data/observer-readings/charge-flag.json').read_text())
            page.get_by_text('Can the signs tell us how much charge moved?', exact=True).click()
            sign_panel = page.locator('#reading-body').inner_text()
            assert all(x in sign_panel for x in ('56/98', '59/124', '119/119'))
            signs = page.get_by_text('Download the pair counts and controls')
            assert signs.is_visible() and signs.get_attribute('download') is not None
            assert page.request.get(signs.evaluate('a => a.href')).json() == json.loads(
                (docs / 'LSS/data/observer-readings/charge-signs.json').read_text())
            page.get_by_text('Can two neighbours separate the cost of moving from the light emitted?', exact=True).click()
            undo = page.get_by_text('Download the reversal probabilities')
            assert undo.is_visible() and undo.get_attribute('download') is not None
            rates = page.request.get(undo.evaluate('a => a.href')).json()
            assert rates == json.loads((docs / 'LSS/data/observer-readings/charged-reversal.json').read_text())
            case = rates['cases']['H']
            rows = undo.locator('xpath=ancestor::details[1]').get_by_role('row').all_inner_texts()[1:]
            expected = case['rates'][:2] + [case['third_predicted'], case['rates'][2]]
            for row, pair in zip(rows, expected, strict=True):
                assert row.split()[-2:] == [f'{v:.2%}' for v in pair]
            page.get_by_text('Where does a pattern carry charge?', exact=True).click()
            walls = page.get_by_text('Download all 16 patterns ↓', exact=True)
            assert walls.is_visible() and walls.get_attribute('download') is not None
            patterns = page.request.get(walls.evaluate('a => a.href')).json()
            assert patterns == json.loads((docs / 'LSS/data/observer-readings/charged-walls.json').read_text())
            assert '27/704' in walls.locator('xpath=ancestor::details[1]').inner_text()
            page.get_by_text('Can the charge arrive without a new wave?', exact=True).click()
            quiet = page.get_by_text('Download the quiet transfer readings ↓', exact=True)
            assert quiet.is_visible() and quiet.get_attribute('download') is not None
            transfers = page.request.get(quiet.evaluate('a => a.href')).json()
            assert transfers == json.loads((docs / 'LSS/data/observer-readings/quiet-charge.json').read_text())
            rows = quiet.locator('xpath=ancestor::details[1]').get_by_role('row')
            assert rows.count() == 5
            for i, name in enumerate(('00', '10', '01', '11'), 1):
                cells = rows.nth(i).get_by_role('cell').all_inner_texts()
                assert cells[1].replace('−', '-') == transfers['tests'][name]['work']
                assert cells[2] == ('0', '½ radian', '½ radian', '1 radian')[i-1]
            page.get_by_text('Can the charge move while the wave stays behind?', exact=True).click()
            trapped = page.get_by_text('Download the trapped wave readings ↓', exact=True)
            assert trapped.is_visible() and trapped.get_attribute('download') is not None
            waves = page.request.get(trapped.evaluate('a => a.href')).json()
            assert waves == json.loads((docs / 'LSS/data/observer-readings/charge-trapped.json').read_text())
            rows = trapped.locator('xpath=ancestor::details[1]').get_by_role('row')
            assert rows.count() == 5
            for i, name in enumerate(('idle', 'transfer', 'late', 'quiet'), 1):
                cells = rows.nth(i).get_by_role('cell').all_inner_texts()
                assert cells[1] == ('1596276371' if name == 'idle' else '1596276374')
                assert cells[2] == waves['trials'][name]['line_work']
            page.get_by_text('Can a wave tell us what the charge weighs?', exact=True).click()
            current = page.get_by_text('Download the current readings ↓', exact=True)
            assert current.is_visible() and current.get_attribute('download') is not None
            data = page.request.get(current.evaluate('a => a.href')).json()
            assert data == json.loads((docs / 'LSS/data/observer-readings/charge-inertia.json').read_text())
            assert '0.940865' in current.locator('xpath=ancestor::details[1]').inner_text()
            page.get_by_text('What can neighbours measure without moving the charges?', exact=True).click()
            probes = page.get_by_text('Download the spectator readings ↓', exact=True)
            assert probes.is_visible() and probes.get_attribute('download') is not None
            data = page.request.get(probes.evaluate('a => a.href')).json()
            assert data == json.loads((docs / 'LSS/data/observer-readings/stationary-probes.json').read_text())
            assert '−41/378' in probes.locator('xpath=ancestor::details[1]').inner_text()
            page.get_by_text('How much of the added field energy stays?', exact=True).click()
            lead = page.get_by_text('Download the lead readings ↓', exact=True)
            assert lead.is_visible() and lead.get_attribute('download') is not None
            trace = page.request.get(lead.evaluate('a => a.href')).json()
            assert trace == json.loads((docs / 'LSS/data/observer-readings/reverse-delivery.json').read_text())
            assert '1/14' in lead.locator('xpath=ancestor::details[1]').inner_text()
            page.get_by_text('What does an empty receiver gain?', exact=True).click()
            arrival = page.get_by_text('Download the arrival readings ↓', exact=True)
            assert arrival.is_visible() and arrival.get_attribute('download') is not None
            trace = page.request.get(arrival.evaluate('a => a.href')).json()
            assert trace == json.loads((docs / 'LSS/data/observer-readings/empty-arrival.json').read_text())
            assert '±1/6' in arrival.locator('xpath=ancestor::details[1]').inner_text()
            page.get_by_text('Can the charge return without leaving a pulse?', exact=True).click()
            circuit = page.get_by_text('Download the charge circuit readings ↓', exact=True)
            assert circuit.is_visible() and circuit.get_attribute('download') is not None
            trace = page.request.get(circuit.evaluate('a => a.href')).json()
            assert trace == json.loads((docs / 'LSS/data/observer-readings/charge-circuit.json').read_text())
            assert '7/36' in circuit.locator('xpath=ancestor::details[1]').inner_text()
            page.get_by_text('What if two charges share a neighbour?', exact=True).click()
            screened = page.get_by_text('Download the screened pair readings ↓', exact=True)
            assert screened.is_visible() and screened.get_attribute('download') is not None
            trace = page.request.get(screened.evaluate('a => a.href')).json()
            assert trace == json.loads((docs / 'LSS/data/observer-readings/screened-pair.json').read_text())
            assert '5/24' in screened.locator('xpath=ancestor::details[1]').inner_text()
            page.get_by_text('What doubles when the charge moves twice?', exact=True).click()
            copies = page.get_by_text('Download the two-ring readings ↓', exact=True)
            assert copies.is_visible() and copies.get_attribute('download') is not None
            data = page.request.get(copies.evaluate('a => a.href')).json()
            assert data == json.loads((docs / 'LSS/data/observer-readings/charged-copies.json').read_text())
            assert '7/52' in copies.locator('xpath=ancestor::details[1]').inner_text()
            page.get_by_text('Does a zero average mean every transfer pays for itself?', exact=True).click()
            spread = page.get_by_text('Download the work comparison ↓', exact=True)
            assert spread.is_visible() and spread.get_attribute('download') is not None
            bills = page.request.get(spread.evaluate('a => a.href')).json()
            assert bills == json.loads((docs / 'LSS/data/observer-readings/charged-spread.json').read_text())
            assert '0.412918' in spread.locator('xpath=ancestor::details[1]').inner_text()
            page.get_by_text('Can the standing field alone pay for the light?', exact=True).click()
            support = page.get_by_text('Download the five field comparisons')
            assert support.is_visible() and support.get_attribute('download') is not None
            support_data = page.request.get(support.evaluate('a => a.href')).json()
            assert support_data == json.loads((docs / 'LSS/data/observer-readings/charged-support.json').read_text())
            panel = support.locator('xpath=ancestor::details[1]')
            assert all(s in panel.inner_text() for s in ('24 of 36,036', '1/63', '1553752664', '1553752999'))
            rows = panel.get_by_role('row').all_inner_texts()[1:]
            for row, item in zip(rows, support_data['pairs']['panels'], strict=True):
                assert row.split()[-2:] == [item['stationary_excess'], str(item['partner'])]
            page.get_by_text('Can a change in light energy weigh the charge?', exact=True).click()
            light_link = page.get_by_text('Download the light tests')
            assert light_link.is_visible() and light_link.get_attribute('download') is not None
            light = page.request.get(light_link.evaluate('a => a.href')).json()
            assert light == json.loads((docs / 'LSS/data/observer-readings/charged-light.json').read_text())
            panel = page.locator('details').filter(has_text='Download the light tests').last
            rates = panel.get_by_role('row').all_inner_texts()[1:]
            for row, route in zip(rates, ('AC', 'BC', 'AB'), strict=True):
                counts = light['records'][route]['light']
                assert row.split()[-2:] == [f'{counts[k] * 1e6:.2f}' if counts[k] else '0'
                                            for k in ('down', 'up')]
            page.get_by_text('Can the partner help weigh the charge?', exact=True).click()
            phase = page.get_by_text('Download the phase and charge checks')
            assert phase.is_visible() and phase.get_attribute('download') is not None
            record = page.request.get(phase.evaluate('a => a.href')).json()
            assert record == json.loads((docs / 'LSS/data/observer-readings/charged-phase.json').read_text())
            panel = page.locator('details').filter(has_text='Download the phase and charge checks').last
            observed = panel.get_by_role('row').all_inner_texts()[1:]
            assert [row.split()[-1] for row in observed] == ['½','¾','¼','½','½']
            page.get_by_text('Can splitting early or late cancel the electric cost?', exact=True).click()
            comparison = page.locator('details').filter(has_text='Download both orders').last
            with page.expect_download() as event:
                page.get_by_text('Download both orders').click()
            orders = json.loads(event.value.path().read_text())
            assert orders == json.loads((docs / 'LSS/data/observer-readings/charged-supplier.json').read_text())
            assert orders['lead'] == delivery['lead']
            rows = comparison.get_by_role('row').all_inner_texts()[1:]
            assert len(rows) == 4
            for case, two in zip(orders['cases'][2:], (rows[:2], rows[2:]), strict=True):
                for word, cells in zip(('early','late'), two, strict=True):
                    taps = ', '.join(case[word]['taps']).replace('1/3', '⅓').replace('-', '−')
                    assert taps in cells
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.get_by_text('Where did the four readings come from?', exact=True).click()
            assert '1553752998' in page.locator('#reading-body').inner_text()
            page.get_by_text('All 11 checks').click()
            assert 'Only six of the eleven' in page.locator('#reading-body').inner_text()
            assert page.locator('#reading-body a[href^="#witness/all/"]:visible').count() == len(checks['cases']) == 11
            with page.expect_download() as event:
                page.get_by_text('Download all 11 cases').click()
            assert json.loads(event.value.path().read_text()) == checks
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.set_viewport_size(desktop)
            for target in ('gluon', 'higgs'):
                page.select_option('#signature', target)
                assert 'Radius 3,000' in page.locator('#reading-body .handoff').inner_text()
                with page.expect_download() as event:
                    page.click('#save-lead')
                example = json.loads(event.value.path().read_text())
                other = example['research']['preparations']['other']
                assert example['run'] == 'level202-r7904' and other['run'] == 'level202-r3000'
                assert other['manifest_sha256'] != example['manifest_sha256'] and not other['ranked']
            page.select_option('#signature', 'photon')
            with page.expect_download() as event:
                page.click('#save-lead')
            lead = json.loads(event.value.path().read_text())
            assert lead['criteria']['id'] == 'photon' and lead['evidence']['score'] == 2
            assert '15.74900%' in page.locator('#reading-body').inner_text()
            page.select_option('#group-size', '2')
            page.select_option('#group-sum', '2')
            assert '22,700,189' in page.locator('#reading-body').inner_text()
            choose_reading('rest')
            page.select_option('#rest-filter', '2')
            assert page.locator('#rest-pair option').count() == 230
            page.select_option('#rest-pair', '38077-38078')
            assert '5,843' in page.locator('#reading-body').inner_text()
            choose_reading('flight')
            page.select_option('#launch', 'distributed')
            assert '10,036' in page.locator('#reading-body').inner_text()
            assert '92.2924%' in page.locator('#reading-body').inner_text()
            choose_reading('pairs')
            assert '59/27' in page.locator('#pair-view').inner_text()
            page.select_option('#selected-shot', '2')
            assert '0 → 0 → 0' in page.locator('#pair-view').inner_text()
            with page.expect_download() as event:
                page.click('#save-pair')
            bundle = json.loads(event.value.path().read_text())
            assert bundle['selectedShot'] == 2 and bundle['record']['archive']['opening'] == -3
            assert bundle['footprintLinks']['items'][0]['id'] == 79044080310539
            for k,n in [('shared',12),('cancelled',7),('singular',3),('none',688),('address',76)]:
                page.select_option('#pair-filter', k)
                assert page.locator('#face-pair option').count() == n
            page.fill('#find-pair','79044080310539')
            page.click('#locate')
            assert page.locator('#face-pair').input_value() == '38077-38078'
            page.get_by_text('Linked footprints', exact=False).first.click()
            assert '0.1268' in page.locator('#pair-view').inner_text()
            page.select_option('#pair-filter', 'unequal')
            assert page.locator('#face-pair option').count()==17
            page.fill('#find-pair','1360103509')
            page.click('#locate')
            assert '59/27' in page.locator('#pair-view').inner_text()
            choose_reading('modes')
            assert '0.85754' in page.locator('#reading-body').text_content()
            page.click('[data-line="13"]')
            assert 'Absent' in page.locator('#reading-body .stats').inner_text()
            page.get_by_text('Can a visitor calibrate the travelling signal?', exact=True).click()
            for value in ['0.018518519', '0.012345679', '919']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can a probe read the width of a charge?', exact=True).click()
            for value in ['61.76%', '5.53%', '1.236740', '0.618370']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="released-tests.json"]').count() >= 1
            page.get_by_text('Does the price change with wavelength?', exact=True).click()
            for value in ['0.131915', '0.069444', '-0.008787', '1,677']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="terminal-comparisons.json"]').count() >= 1
            page.get_by_text('Does the radius set the change in price?', exact=True).click()
            for value in ['0.585271', '1.060660', '0.94302951', '0.94356840', '2.101668']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="charge-and-separation.json"]').count() >= 1
            page.get_by_text('Can a third charge link disjoint crossings?', exact=True).click()
            for value in ['2.932817', '0.999921']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="confined-and-mediated.json"]').count() >= 1
            page.get_by_text('Why does the lowest work reading jump?', exact=True).click()
            for value in ['45, 64, 65, 67', '5.58668', '3.70900']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('When does a moving colour first change the other charge’s phase?', exact=True).click()
            for value in ['−1/135 radian', '99.89%', '0.483111']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can a charged opening hide a phase on two incoming quanta?', exact=True).click()
            for value in ['325 distinct pairs of frequencies', '407,463', '99.9971%']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Does the charge clock change a visitor’s bill?', exact=True).click()
            for value in ['0.883588 per record towards 20', '0.335253 towards 79', '0.999102 and 0.993040']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can two charge prices predict the half point?', exact=True).click()
            for value in ['1.097763 to 0.355188', '0.520697 and 0.480047', 'Sampling only even waits gives the same bracket.']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can a charge hide an interaction in phase alone?', exact=True).click()
            for value in ['0.079761', '0.106491', '27 signed readings per charge pattern']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Which charge can move without a work payment?', exact=True).click()
            for value in ['0.324124', '56,554 balanced moves', '+0.007256 to −0.007256']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Does crossing the charge price change the interaction?', exact=True).click()
            for value in ['25 of 325 comparisons', '2.035 to 4.301 per million', '2.150 per million']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can a rare burst fool the work test?', exact=True).click()
            for value in ['unit strength on all 26 lines', '11 lines still distinguish it']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can a relay pass every frequency test and lose the signal?', exact=True).click()
            for value in ['One extra test with no incoming quantum', 'above 94.87%']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can a charge move with no change in total field work?', exact=True).click()
            for value in ['48.2649%', '0.00090377', '0.01339441']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Do different frequency bands need different charge strengths?', exact=True).click()
            for value in ['-0.003344', '0.001477', '0.806808']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Does the cheapest active charge change another pair’s price?', exact=True).click()
            for value in ['0.202918707', '0.397531', '0.589542']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can two charge records detect a change in the travelling modes?', exact=True).click()
            for value in ['0.169753', '3.279580', '-0.00762677']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can a charged opening absorb a passing quantum?', exact=True).click()
            for value in ['1.7728%', '0.0682%', '0.1039%']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can observers measure the price of one charged source?', exact=True).click()
            for value in ['1/6', '0.000001828', '0.999992690']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('When does the cheapest local charge become visible outside?', exact=True).click()
            for value in ['0.202918707442', '-0.012672880', '+0.011769000']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('What changes when one pair reads a record later?', exact=True).click()
            for value in ['-0.017861', '+0.017861', '1.117', '1.483']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can three openings stay linked when two local signals fade?', exact=True).click()
            for value in ['0.000990', '0.94459', '0.58030', '0.46782', '6.85 parts per million']:
                assert value in page.locator('#reading-body').inner_text(), value
            page.get_by_text('Can a nearby opening change the price of a crossing?', exact=True).click()
            for value in ['42.50360%', '128 phase readings', '53.13730%', '1.317e-16', '1.12054', '1.16953']:
                assert value in page.locator('#reading-body').inner_text(), value
            assert page.locator('#reading-body a[download][href$="free-tests.json"]').count() >= 1
            page.get_by_text('Does the free beat set the response scale?', exact=True).click()
            for value in ['0.0085829', '0.0431979', '256 start positions']:
                assert value in page.locator('#reading-body').inner_text()
            choose_reading('motion')
            assert '8 transfers' in page.locator('#reading-body').inner_text()
            choose_reading('pattern')
            page.select_option('#energy-bin','0.5')
            page.select_option('#arrival-bin','both')
            assert page.locator('#reading-body .stats b').first.inner_text()=='154'
            # Leaving a footprint view while its identity panel reads the archive aborts those reads,
            # so each step waits for that panel as well as the list.
            identified = "!document.querySelector('[data-identity-status]').textContent.startsWith('Checking')"
            page.get_by_text("Browse these footprints",exact=False).click()
            page.wait_for_function("document.querySelector('#count').innerText.startsWith('154 ') && " + identified)
            page.goto(base + path.name + "?run=level202-r7904&seams=6&energy=3#cut-audit")
            page.wait_for_function("document.querySelector('#count').innerText.startsWith('2 ') && " + identified)
            assert page.locator("#cut-audit table").is_visible()
            page.locator("[data-discovery-cut]").select_option("level202-r2582")
            page.wait_for_url("**/*run=level202-r2582*")
            page.wait_for_function("document.querySelector('#count').innerText.startsWith('0 ') && " + identified)
            assert page.locator("#seams").input_value() == "6"
            assert page.locator('[data-focus="u3"]').get_attribute("aria-pressed") == "true"
            assert page.locator("#export-map").is_disabled()
            counted = "/[0-9] complete footprints?$/.test(document.getElementById('count')?.innerText ?? '') && " + identified
            # An address of the footprint index keeps the index through a change of cut.
            page.goto(base + path.name + "?run=level202-r3000")
            page.wait_for_function(counted)
            assert page.url.endswith("#formations"), page.url
            page.locator("[data-discovery-cut]").select_option("level202-r7904")
            page.wait_for_url("**/*run=level202-r7904*")
            page.wait_for_function(counted)
            assert page.locator("#formations").is_visible() and page.locator("#reading-index").is_hidden()
            # A reading keeps its outcome, including one written with a slash, through a reload.
            page.goto(base + path.name + "#primary")
            page.wait_for_selector('#reading-body[data-ready="primary"]')
            page.select_option('#comparison', 'guard_U')
            page.select_option('#outcome', '1/2')
            assert '2,002,588' in page.locator('#reading-body .stats').inner_text()
            page.reload()
            page.wait_for_selector('#reading-body[data-ready="primary"]')
            assert page.locator('#outcome').input_value() == '1/2'
            assert '2,002,588' in page.locator('#reading-body .stats').inner_text()
            # A link names a face pair with an ASCII hyphen, and a selected pair survives a reload.
            page.goto(base + path.name + "#pairs/live/57870-57986/0")
            page.wait_for_selector('#reading-body[data-ready="pairs"]')
            page.reload()
            page.wait_for_selector('#reading-body[data-ready="pairs"]')
            assert page.locator('#face-pair').input_value() == '57870-57986'
            third = page.locator('#face-pair option').nth(2).get_attribute('value')
            page.select_option('#face-pair', third)
            page.reload()
            page.wait_for_selector('#reading-body[data-ready="pairs"]')
            assert page.locator('#face-pair').input_value() == third
            # An explicit record must never turn into another valid reading on a stale link.
            for key, field, expected in [
                ('witness/later/7431580-7431622/4', 'witness-case', '7431580-7431622/4'),
                ('witness/all/7431580-7431622/7', 'witness-case', '7431580-7431622/7'),
                ('pairs/live/38077-38078/0', 'selected-shot', '0'),
            ]:
                page.goto(base + path.name + '#' + key)
                page.wait_for_function("([field, v])=>document.getElementById(field)?.value === v", arg=[field, expected])
            for key in [
                'witness/inner/7431580-7431622/4', 'witness/all/7431580-7431622/999',
                'witness/all/7431580-7431622', 'witness/all/99999999-88888888/1',
                'pairs/live/38077-38078/999', 'pairs/live/38077-38078/0/1', 'pairs/all/99-99',
                'rest/all/99-99', 'flight/38077-38078/unknown', 'species/unknown',
                'memory/10-11/11', 'memory/10-12/1144', 'memory/1-3/0/extra',
                'species/charged-leptons/3/-1/unknown', 'groups/II/N/unknown', 'modes/999', 'motion/missing',
                'primary/guard_U/999', 'load/missing', 'pulse/8/999', 'pattern/unknown',
            ]:
                page.goto(base + path.name + '#' + key)
                page.wait_for_selector('#missing-reading')
                assert not page.locator('#reading-body select, #reading-body button').count(), key
                page.locator('#missing-reading a').click()
                page.wait_for_selector('#reading-body[data-ready="' + key.split('/')[0] + '"]:not(:has(#missing-reading))')
            # The supports list eigenvalues and lines by name, not as counts.
            page.goto(base + path.name + "#modes")
            page.wait_for_selector('#reading-body[data-ready="modes"]')
            lines = page.locator('#reading-body').text_content()
            assert 'λ = 6 + λ = 7 + 25 lines' in lines and '6 + 7 + 25 lines' not in lines
            # A syntactically valid, altered measurement must fail before display. Retry the real bytes.
            original = (docs / 'LSS/data/observer-readings/shapes.json').read_text()
            failed = []
            def fail_once(route):
                if failed: return route.continue_()
                failed.append(route.request.url)
                route.fulfill(status=200, body=original + ' ', content_type="application/json")
            page.reload()
            page.wait_for_selector('#reading-body[data-ready="modes"]')
            page.route("**/observer-readings/shapes.json", fail_once)
            before = len(problems)
            page.goto(base + path.name + "#pattern")
            page.wait_for_selector('#reading-body [role=alert]')
            assert 'receipt' in page.locator('#reading-body [role=alert]').inner_text()
            assert any('differs from its receipt' in p for p in problems[before:]), problems[before:]
            # The page logs the failed read. That console error is the expected one.
            assert all(p.startswith("console error:") for p in problems[before:]), problems[before:]
            del problems[before:]
            page.goto(base + path.name + "#primary")
            page.wait_for_selector('#reading-body[data-ready="primary"]')
            page.goto(base + path.name + "#pattern")
            page.wait_for_selector('#reading-body[data-ready="pattern"]')
            page.unroute("**/observer-readings/shapes.json")
            # The ID of a footprint in another cut names that cut and links to the record there.
            page.goto(base + path.name + "?run=level202-r7904&id=25824290773008")
            page.wait_for_function("!!document.querySelector('#detail-status a') && " + counted, timeout=120000)
            assert page.locator('#detail-status').inner_text().startswith('Footprint 25824290773008 belongs to the cut of radius 2,582.')
            page.locator('#detail-status a').click()
            page.wait_for_url("**/*run=level202-r2582*")
            weighed = "!/^Checking/.test(document.querySelector('#detail .observer-weighing p:last-of-type')?.textContent ?? 'Checking')"
            page.wait_for_function("document.getElementById('detail').open && document.getElementById('detail-status').textContent === '' && "
                                   + weighed + " && " + counted, timeout=120000)
            assert page.locator('#detail-title').inner_text() == 'Footprint 25824290773008'
            page.locator('#detail .close').click()
            # A held archive read does not hold up the footprint list, which reads same-origin profiles.
            # This step comes last: the page closes before the reads that it releases complete.
            page.goto(base + path.name + "?run=level202-r7904#formations")
            page.wait_for_function(counted)
            held, archive = [], "https://dovybzrnzxfo1.cloudfront.net/**"
            page.route(archive, lambda route: held.append(route))
            page.locator('#rows .row-link').first.click()
            page.wait_for_function("document.getElementById('detail').open")
            page.wait_for_function("document.getElementById('detail-status').textContent.startsWith('Reading')")
            page.locator('#detail .close').click()
            listed = page.locator('#count').inner_text()
            page.locator('#formation-map [data-focus]:not([data-focus^="u"])').first.click()
            page.wait_for_function(counted + " && document.getElementById('count').innerText !== " + json.dumps(listed), timeout=5000)
            assert held, "opening a record read nothing from the archive"
            for route in held: route.continue_()
            page.unroute(archive)
        if path.name == "observer-records.html" and not args.offline:
            progress = "document.getElementById('progress')"
            page.wait_for_function(progress + ".textContent.startsWith('Verified')", timeout=60000)
            # An address that names no record is refused as an address, with no advice to retry.
            page.fill('#offset', 'abc')
            page.click('#find button')
            page.wait_for_function(progress + ".className === 'error'")
            assert text(page, 'progress') == 'Use digits for a native offset or full address.'
            # A refused archive read names its file and status. The next try reads the archive again.
            refused = "**/level202-r7904/manifest.json"
            page.route(refused, lambda route: route.fulfill(status=403, body="denied"))
            before = len(problems)
            page.fill('#offset', '1597151118')
            page.click('#find button')
            page.wait_for_function(progress + ".textContent.startsWith('Could not')")
            assert text(page, 'progress') == 'Could not read manifest.json (403). Select Read record to try again.'
            # The browser logs the refused response. Those are the expected problems.
            assert all(x.startswith(("console error:", "HTTP 403:")) for x in problems[before:]), problems[before:]
            del problems[before:]
            page.unroute(refused)
            page.click('#find button')
            page.wait_for_function(progress + ".textContent.startsWith('Verified')", timeout=60000)
        if path.name == "reciprocal-seam-particle-catalogue.html" and not args.offline:
            # Leaving the page while its worker downloads a search index aborts that request,
            # so every step waits for the search to report its count.
            searched = "/matching footprints/.test(document.getElementById('result-count')?.textContent ?? '')"
            page.wait_for_function(searched, timeout=120000)
            page.goto(base + path.name + "?run=level202-r2582&class_id=2")
            page.wait_for_function("document.querySelector('#filters select[name=class_id]')?.value === '2'")
            page.wait_for_function(searched, timeout=120000)
            assert text(page, "result-count") == "16,483 matching footprints", text(page, "result-count")
            assert page.locator("#result-rows tr:first-child td:nth-child(2) small").inner_text() == "Signed class 2"
            page.locator("[data-discovery-cut]").select_option("level202-r7904")
            page.wait_for_url("**/*run=level202-r7904*")
            page.wait_for_function(searched, timeout=120000)
            # The new cut has listed its classes, and none of them is selected.
            page.wait_for_function("document.querySelector('#filters select[name=class_id]').options.length > 1")
            assert "class_id" not in page.url
            assert page.locator("#filters select[name=class_id]").input_value() == ""
        if path.name == "particles-leptons.html":
            panel = page.locator("#relay-reader")
            panel.wait_for(state="visible")
            lines = panel.locator("[data-lines]")
            returns = panel.locator("[data-returns]")
            assert "00 = 91/9" in lines.inner_text() and "11 = 73/9" in lines.inner_text()
            assert "50.0%" in panel.locator("[data-gap]").inner_text()
            assert "5.918764–5.919364%" in panel.locator("[data-laboratory]").inner_text()
            assert returns.inner_text() == "00 and 11 give 25.0%. 01 and 11 give 62.5%."
            panel.locator("[data-action]").select_option("2")
            assert returns.inner_text() == "00 and 11 give 100.0%. 01 and 11 give 25.0%."
            panel.locator("[data-copy]").check()
            assert returns.inner_text().count("62.5%") == 2
            panel.locator("[data-copy]").uncheck()
            panel.locator("[data-setting]").select_option("all")
            assert not panel.locator("[data-rule]").is_visible()
            assert returns.inner_text().count("100.0%") == 2
            panel.locator("[data-setting]").select_option("two")
            assert panel.locator("[data-rule]").is_visible()
            assert "00 = 37/9" in lines.inner_text() and "11 = 55/9" in lines.inner_text()
        if path.name == "journal.html":
            def export_journal():
                button = page.locator("#journal-download")
                with page.expect_download() as download:
                    button.click()
                return json.loads(pathlib.Path(download.value.path()).read_text())["experiments"]

            records = export_journal()
            assert {e["id"] for e in records} == {i for i, _ in register["experiments"]}
            assert all(e["frames"] for e in records)
            for e in records:
                source = e["source"]
                if source.get("kind") == "Detector counts":
                    assert all(len(f["sha256"]) == 64 for f in source["files"])
                else:
                    assert len(source["camera_sha256"]) == 64
            for cut in {e["source"]["cut"] for e in records if "cut" in e["source"]}:
                assert camera_reads.count(cut + ".json") == 1, cut
            page.route("**/openwave-wave/ordinary-spectrum.json",
                       lambda route: route.fulfill(status=200, body="{}", content_type="application/json"))
            page.reload()
            partial = export_journal()
            assert [e["id"] for e in partial if e.get("error")] == ["row-30"]
            assert all(bool(e["frames"]) != bool(e.get("error")) for e in partial)
            assert "1 replay unavailable" in page.locator("#count").inner_text()
        if path.name == "particles-leptons.html":
            echo = page.locator("#lepton-echo-reader")
            echo.wait_for(state="visible")
            for reference, phase, ratio in (("neutral", "−1/6", "25.843 : 579.069"),
                                            ("colour", "−2/9", "206.770 : 3477.473")):
                echo.locator("select").select_option(reference)
                answer = echo.locator("output").inner_text()
                assert phase in answer and f"1 : {ratio}." in answer, answer
            registered = page.locator("#registration-reader")
            registered.wait_for(state="visible")
            # Joint probabilities are exact predictions. Reconstruct from the shuffled
            # pilot rows, separately for all three controls and 36 pairs of orders.
            results = registered.evaluate("""panel => {
                const [action, left, right] = panel.querySelectorAll('select');
                const rows = [];
                for (const a of action.options) for (const x of left.options)
                    for (const y of right.options) {
                        action.value = a.value;
                        left.value = x.value;
                        right.value = y.value;
                        action.dispatchEvent(new Event('change'));
                        rows.push([a.value, x.value, y.value,
                            [...panel.querySelectorAll('[data-tags] td')].map(e => e.textContent),
                            panel.querySelector('output').textContent]);
                    }
                return rows;
            }""")
            assert len(results) == 108
            for action, x, y, cells, message in results:
                target = {"delivery": [0, 1, 2], "transposition": [0, 2, 1]}
                if action == "location_copy":
                    assert cells == ["33.33%"] * 9
                else:
                    assert cells == ["100.00%" if j == k else "0.00%"
                                     for k in target[action] for j in range(3)]
                if action == "delivery" and x == y:
                    assert "90.42%" in message
            panel = page.locator("#charged-work-reader")
            panel.wait_for(state="visible")
            # Independent full-swap work differences in twelfths for the same
            # three exchange flags. The two outer swaps are null controls.
            shifts = {"01": (0, 0, 0), "12": (9, -9, -7), "23": (23, 9, -9), "34": (0, 0, 0)}
            for pair, numerators in shifts.items():
                panel.locator("[data-pair]").select_option(pair)
                for weight in (0, 1, 50, 100):
                    panel.locator("[data-weight]").select_option(str(weight))
                    actual = panel.locator("tbody tr").evaluate_all(
                        "rows => rows.map(row => Array.from(row.cells, c => c.textContent))")
                    expected = []
                    for start, numerator in zip((7, 11, 15), numerators):
                        before = Fraction(start, 4)
                        delta = Fraction(weight * numerator, 1200)
                        signed = ("+" if delta > 0 else "") + str(delta).replace("-", "−")
                        # Both end flags are preserved by an outer pulse. A full
                        # inner swap gives the original two signs in 1/4 of trials.
                        changed = Fraction(3 * weight if pair in ("12", "23") else 0, 400)
                        expected.append([str(before), signed, str(before + delta), str(changed)])
                    assert actual == expected, (pair, weight, actual)
                    odds = panel.locator("output").inner_text()
                    middle = 1 - Fraction(3 * weight if pair == "12" else 0, 400)
                    top = Fraction(3, 4) - Fraction({"12": 2, "23": 3}.get(pair, 0) * weight, 400)
                    assert f"from 1 to {middle}." in odds and f"from 3/4 to {top}." in odds, odds
        if path.name == "evidence.html":
            def export_evidence(button):
                with page.expect_download() as download:
                    page.locator(button).click()
                return json.loads(pathlib.Path(download.value.path()).read_text())

            page.locator("#gauge-run").click()
            gauge = export_evidence("#gauge-export")
            assert gauge["status"] == "PASS"
            assert gauge["current"]["linear_rank"] == 12
            assert gauge["current"]["commutator_rank"] == 11
            assert gauge["inner_action"]["covariance_identities"] == 720
            assert max(gauge["residuals"].values()) < gauge["tolerance"]
            page.locator("#gauge-control").click()
            control = export_evidence("#gauge-export")
            assert control["status"] == "CONTROL REJECTED AS EXPECTED"
            assert control["current"]["linear_rank"] == 9
            page.locator("#causal-run").click()
            page.locator("#causal-export:not([disabled])").wait_for(timeout=30000)
            causal = export_evidence("#causal-export")
            assert causal["status"] == "PASS"
            assert causal["level_1"]["unordered_pairs_checked"] == 477753
            assert causal["level_1"]["ordered_pairs"] == 159908
            assert causal["level_1"]["incomparable_pairs_of_witness_order"] == 317845
            assert causal["level_1"]["ultrastatic_ancestor_margin_lower_bound"] == "1/26"
            assert causal["level_1"]["incomparable_margin_strict_lower_bound"] == "67/52"
            assert len(causal["graph_sha256"]) == 64
            page.locator("#representation-run").click()
            reader = export_evidence("#representation-export")
            assert reader["status"] == "PASS"
            assert reader["joint_basis_states_checked"] == 512
            assert reader["matrix_unit_maps_checked"] == 16384
            assert reader["zero_charge_multiplicity"] == 2
            assert reader["zero_charge_multiplicity_resolved"] is False
            assert reader["selected_occupation"]["Y"] == "1/6"
            page.locator("#representation-occupation").select_option("31")
            neutral = export_evidence("#representation-export")
            assert neutral["selected_occupation"]["six_Y"] == 0
            assert neutral["selected_occupation"]["charge_sector_dimension"] == 2
            assert "unresolved" in page.locator("#representation-choice").inner_text()
        checked += 1
        failures += [f"{path.name}: {x}" for x in problems]
        page.close()
        # A phone 390 pixels wide: nothing scrolls sideways.
        page, problems = fresh(390, 844)
        page.goto(base + path.name, wait_until="load", timeout=60000)
        page.wait_for_timeout(1500)
        width = page.evaluate("document.documentElement.scrollWidth")
        if width > 391: problems.append(f"scrolls sideways at 390 pixels ({width})")
        failures += [f"{path.name} on a phone: {x}" for x in problems]
        page.close()
        # Every other host blocked: the page names the archive it needs and shows no bare browser error.
        page, problems = fresh(blocked=True)
        page.goto(base + path.name, wait_until="load", timeout=60000)
        page.wait_for_timeout(2500)
        body = page.evaluate("document.body.innerText")
        if "Failed to fetch" in body or "NetworkError" in body: problems.append("shows a bare browser error")
        failures += [f"{path.name} with other hosts blocked: {x}" for x in [p for p in problems if p.startswith("script error") or p.startswith("shows")]]
        page.close()

    entries = [("experiment", i, t, False) for i, t in register["experiments"]] + [("setup", i, t, c) for i, t, c in register["setups"]]
    for kind, ident, title, causal in entries:
        if not wanted(ident): continue
        page, problems = fresh()
        page.goto(f"{base}?{kind}={ident}", wait_until="load", timeout=60000)
        try:
            page.wait_for_function(READY, timeout=90000)
        except Exception:
            problems.append("the replay did not become ready: " + (text(page, "status") or "no status")[:160])
        else:
            if text(page, "now") != title: problems.append("wrong title")
            meta = text(page, "screen-meta")
            count_replay = page.locator(".views").get_attribute("data-record-only") is not None
            if not count_replay and not any(ch.isdigit() and ch != "0" for ch in meta.split(" observers")[0]): problems.append("no observers on the screen substrate: " + meta)
            # The transport bar with the title and the stage label lies inside a laptop screen.
            bottom = page.evaluate("document.querySelector('.transport').getBoundingClientRect().bottom")
            if bottom > 900: problems.append(f"the transport bar ends below the screen ({round(bottom)})")
            # Walk every stage with the keyboard: one key press, one stage.
            page.focus("#timeline"); page.keyboard.press("Home")
            if page.evaluate("!document.getElementById('previous-stage').disabled"): problems.append("Home does not reach the first stage")
            stages, labels, visited = 0, [], []
            while stages < 5000:
                stages += 1
                label, lit = text(page, "stage"), page.evaluate("document.getElementById('screen-meta').dataset.lit")
                labels.append(label); visited.append(page.evaluate("Number(document.getElementById('timeline').dataset.stage)"))
                if not label: problems.append(f"stage {stages} has no label")
                if not count_replay and lit == "0" and not text(page, "screen-reading").startswith("Read in another cut"): problems.append(f"stage {stages} lights nothing on the substrate: {label[:60]}")
                if page.evaluate("document.getElementById('next-stage').disabled"): break
                page.keyboard.press("ArrowRight")
            if stages < 2: problems.append("the replay has a single stage")
            # One key press moves one stage, so the walk visits every stage once, in order.
            total = page.evaluate("Number(document.getElementById('timeline').dataset.stages)")
            if visited != list(range(total)): problems.append(f"the arrow key does not move one stage at a time ({len(visited)} presses for {total} stages)")
            page.wait_for_timeout(500)
            reading = text(page, "screen-reading") + text(page, "volume-reading") + text(page, "causal-reading")
            if causal and not text(page, "causal-reading"): problems.append("no causal reading at the last stage")
            if not reading: problems.append("no reading at the last stage")
            status = text(page, "status")
            if status.strip(): problems.append("status: " + status[:160])
            if count_replay:
                page.get_by_text("Inspect detector records", exact=True).click()
                controls = page.locator(".weighing-controls")
                if ident == "candidate-mass-balance":
                    controls.get_by_label("Collision cut").select_option("level202-r2582")
                    assert "absent" in controls.inner_text()
                    controls.get_by_label("Collision cut").select_option("level202-r3000")
                    controls.get_by_label("Source preparation").select_option("held_positive")
                    assert "0.25102" in controls.inner_text()
                if ident == "quark-weighing":
                    controls.get_by_label("Assembly").select_option("down_singlet")
                    controls.get_by_label("Detector").select_option("-1")
                    controls.get_by_label("Ramsey exposure").select_option("0.015625")
                    assert "Positive X / Y counts" in controls.inner_text()
                with page.expect_download() as dl:
                    page.locator("#study-export").click()
                assert dl.value.suggested_filename == "ldc-" + ident + ".json"
                data = json.loads(pathlib.Path(dl.value.path()).read_text())
                assert data["experiment"] == ident and data["sourceRecords"]
            if ident == "work-bay":
                try:
                    with page.expect_download() as download:
                        page.locator("#study-export").click()
                    receipt = json.loads(pathlib.Path(download.value.path()).read_text())
                    assert len(receipt["player"]["source"]["camera_sha256"]) == 64
                    assert len(receipt["player"]["endpointRecords"]) == 2
                    leaves = receipt["unified"]["allBranches"]
                    assert len(leaves) == 27 and all(len(row["journal"]) == 3 for row in leaves)
                    assert abs(sum(row["probability"] for row in leaves) - 1) < 1e-9
                    assert len(receipt["shots"]["journal"]) == receipt["shots"]["shots"]
                    response = receipt["unified"]["response"]
                    assert len(response["controllerBudget"]["ledger"]) == 3 * response["steps"]
                    assert receipt["refusalControl"]["admission"]["granted"] is False
                except Exception as error:
                    problems.append("unified instrument export: " + str(error)[:200])
            page.focus("#timeline")
            page.keyboard.press("PageDown")
            if stages > 2 and page.evaluate("document.getElementById('next-stage').disabled"): problems.append("Page Down does not leave the last stage")
            if not page.evaluate(f"!!document.querySelector('#experiment-index a[data-id=\"{ident}\"][aria-current]')"): problems.append("the index does not mark this entry")
        checked += 1
        failures += [f"{kind} {ident}: {x}" for x in problems]
        page.close()
        # The experiments carry the longest stage labels. On a phone none of them widens the page.
        if kind == "experiment":
            page, problems = fresh(390, 844)
            page.goto(f"{base}?{kind}={ident}", wait_until="load", timeout=60000)
            try: page.wait_for_function(READY, timeout=90000)
            except Exception: problems.append("the replay did not become ready on a phone")
            else:
                page.focus("#timeline"); page.keyboard.press("Home"); widest = 0
                for _ in range(200):
                    widest = max(widest, page.evaluate("document.documentElement.scrollWidth"))
                    if page.evaluate("document.getElementById('next-stage').disabled"): break
                    page.keyboard.press("ArrowRight")
                if widest > 391: problems.append(f"a stage label widens the page to {widest} pixels")
            failures += [f"{kind} {ident} on a phone: {x}" for x in problems]
            page.close()

    if wanted("cut"):
        # A cut that has not been released: the page says so and works with the default cut.
        for address in ["?setup=central-journal&run=level202-r5000", "catalogue.html?run=level202-r5000", "standard-model.html?run=level202-r5000"]:
            page, problems = fresh(blocked=args.offline)
            page.goto(base + address, wait_until="load", timeout=60000)
            page.wait_for_timeout(2500)
            if "has not been released" not in text(page, "cut-notice"): problems.append("no notice of the unreleased cut")
            if address.startswith("?"):
                try: page.wait_for_function(READY, timeout=60000)
                except Exception: problems.append("the player did not load: " + text(page, "status")[:120])
            checked += 1
            failures += [f"unreleased cut {address}: {x}" for x in problems if not x.startswith("failed request") and not x.startswith("HTTP")]
            page.close()

    # The archived pages in docs/v4/: each fills its static frame on a laptop and on a phone.
    V4_STATE = """() => {
      const main = document.getElementById('law-main');
      return {law: document.documentElement.dataset.law, frame: main.classList.contains('law-frame'),
        failed: [...main.querySelectorAll('.law-failed, .law-loading')].map(x => x.textContent.slice(0, 80)),
        text: main.innerText.length, wide: document.documentElement.scrollWidth,
        now: document.getElementById('v4-now')?.textContent ?? null}
    }"""
    for path in sorted((docs / "v4").glob("*.html")):
        name = "v4/" + path.name
        if not wanted(name): continue
        for width, height in ((1400, 900), (390, 844)):
            page, problems = fresh(width, height)
            page.goto(base + name, wait_until="load", timeout=60000)
            try: page.wait_for_function("!document.getElementById('law-main').hasAttribute('aria-busy')", timeout=90000)
            except Exception: problems.append("the view did not finish loading")
            state = page.evaluate(V4_STATE)
            if state["law"] != "reciprocal_seam_v4": problems.append(f"the page shows the law {state['law']}")
            problems += archive_line(page)
            if not state["frame"]: problems.append("the page has no static frame")
            if state["failed"]: problems.append("the view failed: " + "; ".join(state["failed"]))
            if state["text"] < 300: problems.append(f"the view holds {state['text']} characters")
            problems += shown_errors(page)
            if path.name == "index.html" and state["now"] in (None, "Loading replay…", "Replay unavailable"): problems.append(f"the replay did not load: {state['now']}")
            if width == 390 and state["wide"] > 391: problems.append(f"the page is {state['wide']} pixels wide on a phone")
            checked += 1
            failures += [f"{name} at {width}: {x}" for x in problems]
            page.close()
    if wanted("v4/links"):
        # A published link with ?law= or with the parameters of a replay reaches the page that holds it.
        for address, expected in [("catalogue.html?law=v4", "v4/catalogue.html"), ("v4/catalogue.html?law=v3", "catalogue.html"),
                                  ("catalogue.html?law=v5", "v5/catalogue.html"), ("?law=v3", "archived-player.html"), ("v5/catalogue.html?law=v4", "v5/catalogue.html")]:
            page, problems = fresh()
            page.goto(base + address, wait_until="load", timeout=60000)
            page.wait_for_load_state("networkidle", timeout=90000)
            if page.url.split("#")[0].split("?")[0] != base + expected or "law=" in page.url: problems.append(f"reached {page.url}")
            checked += 1
            failures += [f"published link {address}: {x}" for x in problems if "net::ERR_ABORTED" not in x]
            page.close()
        for address, expected, now in [("?home=1358981654&step=20", "v4/?home=1358981654&step=20", "replay 25 of 39"), ("?replay=sphere-journal-3", "v4/?replay=sphere-journal-3", "complete Level 3 sphere"),
                                       ("v4/?setup=central-journal", "archived-player.html?setup=central-journal", None), ("?experiment=row-4", "archived-player.html?experiment=row-4", None)]:
            page, problems = fresh()
            page.goto(base + address, wait_until="load", timeout=60000)
            if not page.url.startswith(base + expected): problems.append(f"reached {page.url}")
            if now:
                try: page.wait_for_function(f"(document.getElementById('v4-number')?.textContent ?? '').includes('{now}')", timeout=90000)
                except Exception: problems.append("the v4 replay did not open")
            else:
                try: page.wait_for_function(READY, timeout=90000)
                except Exception: problems.append("the v3 replay did not open")
            checked += 1
            # The gate leaves the first page before its modules load; the browser aborts their requests.
            failures += [f"replay link {address}: {x}" for x in problems if "net::ERR_ABORTED" not in x]
            page.close()

    # Settled replays of v4: each sphere settles in the browser and equals the archived run, and the observer pane
    # shows its receipt shells, its stage readings or its causal set. A release on a complete sphere opens too.
    if wanted("v4/settled"):
        for address, view in [("v4/?replay=sphere-journal-3", "volume"), ("v4/?replay=sphere-settle-3", "state"), ("v4/?replay=sphere-consensus-2", "causal"),
                              ("v4/?replay=sphere-journal-8", "volume"), ("v4/?replay=slice-journal", "volume"), ("v4/?replay=slice-far", "volume"),
                              ("v4/?replay=slice-repairs", "volume"), ("v4/?replay=slice-growth", "causal"), ("v4/?home=122&level=8&view=volume", "volume"),
                              ("v4/?replay=slice-growth&view=causal", "causal"), ("v4/?replay=sphere-journal-3&view=state", "state"), ("v4/?home=1358981654&view=causal", "causal")]:
            page, problems = fresh()
            page.goto(base + address, wait_until="load", timeout=60000)
            try: page.wait_for_function("(document.getElementById('v4-volume-meta')?.textContent ?? '').length > 0", timeout=90000)
            except Exception: problems.append("the replay did not finish loading")
            state = page.evaluate("""() => ({view: document.getElementById('v4-observer').dataset.view, status: document.getElementById('v4-status').textContent,
              layer: {volume: !document.getElementById('v4-volume-layer').hidden, state: !document.getElementById('v4-state').hidden, causal: !document.getElementById('v4-causal-layer').hidden}})""")
            if state["status"]: problems.append("status: " + state["status"][:120])
            if state["view"] != view or not state["layer"][view]: problems.append(f"the observer pane shows {state['view']}, not {view}")
            problems += shown_errors(page)
            checked += 1
            failures += [f"settled replay {address}: {x}" for x in problems]
            page.close()
        # Going back while another release plays restores the first one's settings, an unknown replay says so after
        # the default replay loads, and a release opened after a settled replay shows its own screen label.
        page, problems = fresh()
        page.goto(base + "v4/?home=1442341204&field=-1&step=100&detector=upper", wait_until="load", timeout=60000)
        page.wait_for_function("(document.getElementById('v4-number')?.textContent ?? '').includes('replay')", timeout=90000)
        page.click('#experiment-index a[data-id="1454645032"]')
        page.click('#v4-play'); page.wait_for_timeout(700); page.go_back(); page.wait_for_timeout(700)
        state = page.evaluate("() => ({search: location.search, step: document.getElementById('v4-step').value, field: document.querySelector('#v4-fields [aria-pressed=true]')?.dataset.field})")
        if "field=-1" not in state["search"] or "step=100" not in state["search"] or "detector=upper" not in state["search"] or state["step"] != "100" or state["field"] != "-1":
            problems.append(f"back restored {state}")
        page.goto(base + "v4/?replay=no-such-replay", wait_until="load", timeout=60000)
        try: page.wait_for_function("(document.getElementById('v4-volume-meta')?.textContent ?? '').length > 0", timeout=90000)
        except Exception: problems.append("the default replay did not load")
        if "unavailable" not in page.evaluate("document.getElementById('v4-status').textContent"): problems.append("an unknown replay shows no notice")
        page.goto(base + "v4/?replay=sphere-settle-3", wait_until="load", timeout=60000)
        page.wait_for_function("(document.getElementById('v4-volume-meta')?.textContent ?? '').length > 0", timeout=90000)
        page.click('#experiment-index a[data-id="8-122"]'); page.wait_for_timeout(600)
        label = page.evaluate("document.getElementById('v4-screen-meta').textContent")
        if not label.startswith("A, H and B"): problems.append(f"the release shows the screen label {label!r}")
        # Three cells support no spatial reconstruction: the volume of a release stays empty and says so.
        page.click('#v4-right-volume'); page.wait_for_timeout(300)
        volume = page.evaluate("() => ({meta: document.getElementById('v4-volume-meta').textContent, empty: !document.getElementById('v4-volume-empty').hidden})")
        if not volume["empty"] or not volume["meta"].startswith("No spatial reconstruction"): problems.append(f"the release volume shows {volume}")
        page.click('#experiment-index a[data-id="sphere-journal-3"]')
        page.wait_for_function("(document.getElementById('v4-volume-meta')?.textContent ?? '') === 'Receipt shells'", timeout=90000)
        if not page.evaluate("document.getElementById('v4-volume-empty').hidden"): problems.append("a settled journal keeps the empty notice of a release")
        problems += shown_errors(page)
        checked += 1
        failures += [f"v4 player navigation: {x}" for x in problems]
        page.close()

    # Groups of linked repairs on the v4 cut: the catalogue section and its filters, a ring of three read from the
    # archive, a member offset that finds its group, and the replay of the group in the player with an empty volume.
    if wanted("v4/collective"):
        page, problems = fresh()
        page.goto(base + "v4/catalogue.html#collective", wait_until="load", timeout=60000)
        try: page.wait_for_selector('#reading-body[data-ready="collective"]', timeout=60000)
        except Exception: problems.append("the overview did not load")
        else:
            if "139,530" not in page.locator("#reading-body .stats").inner_text(): problems.append("the overview lacks the 139,530 groups")
            page.select_option("#collective-repairs", "4")
            if not page.locator("#collective-found").inner_text().startswith("17,213 groups"): problems.append("the size filter does not find 17,213 groups")
        page.goto(base + "v4/catalogue.html#collective/4/1/1", wait_until="load", timeout=60000)
        try:
            page.wait_for_selector("#collective-read", timeout=60000)
            if not args.offline:
                page.click("#collective-read")
                page.wait_for_function("(document.getElementById('collective-archive')?.innerText ?? '').startsWith('The archive agrees')", timeout=90000)
                with page.expect_download() as event: page.click("#collective-download")
                record = json.loads(event.value.path().read_text())
                contacts = [x for home in record["homes"] for x in home["contacts"]]
                if record["schema"] != "ldc.collective-preparation.v1" or record["group"] != 4108910905 or len(contacts) != 18 \
                        or any(x["peer_offset"] is None for x in contacts) or record["evidence"] != "connected":
                    problems.append("the preparation record of the ring of three is incomplete")
        except Exception: problems.append("the ring of three did not read from the archive")
        if not args.offline:
            # A group at the edge of the reporting core: its unread readings stay unread on the page, in the archive
            # check and as null in the record.
            page.goto(base + "v4/catalogue.html#collective/group/11029665819", wait_until="load", timeout=60000)
            try:
                page.wait_for_selector("#collective-read", timeout=60000)
                if page.locator("#collective-example-body [role=table]").first.inner_text().count("unread") != 5:
                    problems.append("the group at the edge does not show its five unread readings")
                page.click("#collective-read")
                page.wait_for_function("(document.getElementById('collective-archive')?.innerText ?? '').startsWith('The archive agrees')", timeout=90000)
                with page.expect_download() as event: page.click("#collective-download")
                record = json.loads(event.value.path().read_text())
                unread = ["neighbourhood_charge_thirds", "vacant", "held", "abstained", "footprints"]
                if record["group"] != 11029665819 or record["unread"] != unread or any(record["readings"][k] is not None for k in unread):
                    problems.append("the preparation record of the group at the edge gives unread readings as numbers")
            except Exception: problems.append("the group at the edge did not read from the archive")
        page.goto(base + "v4/catalogue.html#collective/home/1369636970", wait_until="load", timeout=60000)
        try: page.wait_for_function("location.hash === '#collective/4/1/1'", timeout=60000)
        except Exception: problems.append("a member offset did not find its group")
        if not args.offline:
            # The pair lookup names the group of a member and links to it.
            page.goto(base + "v4/catalogue.html?offset=1369636970&slot=0#lookup", wait_until="load", timeout=60000)
            try:
                page.wait_for_selector('#v4-receipt [data-group="4108910905"] a', timeout=90000)
                page.click('#v4-receipt [data-group="4108910905"] a')
                page.wait_for_function("location.hash === '#collective/4/1/1'", timeout=60000)
            except Exception: problems.append("the pair lookup does not link a member to its group")
        problems += shown_errors(page)
        checked += 1
        failures += [f"v4 collective catalogue: {x}" for x in problems]
        page.close()
    # The player reads the homes of a group from the public archive.
    if wanted("v4/collective") and not args.offline:
        page, problems = fresh()
        page.goto(base + "v4/?replay=collective&group=4108910905", wait_until="load", timeout=60000)
        try: page.wait_for_function("(document.getElementById('v4-volume-meta')?.textContent ?? '').length > 0", timeout=90000)
        except Exception: problems.append("the group did not open")
        state = page.evaluate("""() => ({view: document.getElementById('v4-observer').dataset.view, status: document.getElementById('v4-status').textContent,
          meta: document.getElementById('v4-screen-meta').textContent, search: location.search})""")
        if state["status"]: problems.append("status: " + state["status"][:120])
        if state["view"] != "state" or "observers in view" not in state["meta"] or "group=4108910905" not in state["search"]: problems.append(f"the group replay shows {state}")
        page.click('#v4-right-volume'); page.wait_for_timeout(300)
        volume = page.evaluate("() => ({meta: document.getElementById('v4-volume-meta').textContent, empty: !document.getElementById('v4-volume-empty').hidden})")
        if not volume["empty"] or volume["meta"] != "No volume reading": problems.append(f"the group volume shows {volume}")
        problems += shown_errors(page)
        page.goto(base + "v4/?replay=collective&group=12", wait_until="load", timeout=60000)
        try: page.wait_for_function("(document.getElementById('v4-status')?.textContent ?? '').includes('No group')", timeout=90000)
        except Exception: problems.append("an unknown group shows no notice")
        # The player reports the refused group in its status and on the console.
        problems[:] = [x for x in problems if "No group of three or more repairs has the id 12" not in x]
        checked += 1
        failures += [f"v4 collective replay: {x}" for x in problems]
        page.close()

    if wanted("landing"):
        # The bare root address and the brand of every page open Holographic world.
        for start in ("", "index.html", "archived-player.html", "catalogue.html", "v4/catalogue.html", "v5/help.html"):
            page, problems = fresh()
            loaded = []
            page.on("request", lambda request: loaded.append(request.url))
            page.goto(base + start, wait_until="load", timeout=60000)
            if start in ("", "index.html"):
                if page.url != base + "v5/?mode=world" and not page.url.startswith(base + "v5/?mode=world&"): problems.append(f"the root address reached {page.url}")
            else:
                page.wait_for_load_state("networkidle", timeout=90000)
                page.click("header.mast .brand")
                try: page.wait_for_url(base + "v5/?mode=world**", timeout=30000)
                except Exception: problems.append(f"the brand reached {page.url}")
            try: page.wait_for_selector("#w5-tabs button", timeout=60000)
            except Exception: problems.append("Holographic world did not open")
            if start in ("", "index.html"):
                other = [url for url in loaded if "/LSS/player.js" in url or "archived-player" in url or "/v4" in url or "player-electric" in url]
                if other: problems.append(f"the landing loads another player: {other[:3]}")
            state = page.evaluate("""() => ({mode: document.querySelector('.world-switch a')?.textContent, law: document.documentElement.dataset.law,
              on: document.querySelector('.world-switch a[aria-current]')?.textContent, switches: document.querySelectorAll('.law-switch').length,
              headings: document.querySelectorAll('h1').length, lede: document.querySelector('.story-lede')?.innerText.length ?? 0})""")
            if state["law"] != "reciprocal_seam_v5" or state["switches"] or state["headings"] != 1 or state["lede"] < 100: problems.append(f"the landing shows {state}")
            if state["mode"] != "Holographic world" or state["on"] != "Holographic world": problems.append(f"the mode switch shows {state}")
            problems += shown_errors(page)
            checked += 1
            failures += [f"landing from /{start}: {x}" for x in problems if "net::ERR_ABORTED" not in x]
            page.close()
        # The player and the first view fit one laptop screen under the head, and the panel opens by click and by link.
        for width, height in ((1440, 900), (820, 1180), (390, 844)):
            page, problems = fresh(width, height)
            page.goto(base + "v5/", wait_until="load", timeout=60000)
            page.wait_for_selector("#w5-tabs button", timeout=60000)
            top = page.evaluate("document.getElementById('w5-tabs').getBoundingClientRect().top")
            if top > (330 if width == 1440 else 520): problems.append(f"the views start at {top} pixels")
            if page.evaluate("document.getElementById('about').open"): problems.append("the panel starts open")
            page.click("#about>summary")
            shown = page.evaluate("[document.getElementById('about').open, document.querySelectorAll('#about li').length, document.documentElement.scrollWidth]")
            if shown[:2] != [True, 5] or shown[2] > width + 1: problems.append(f"the panel shows {shown}")
            links = page.eval_on_selector_all("#about a", "list => list.map(a => a.href)")
            if any(not x.startswith((base + "v5/", "https://github.com/FloatingPragma/observer-patch-holography")) for x in links): problems.append(f"the panel links {links}")
            page.goto(base + "v5/instruments.html", wait_until="load", timeout=60000)
            page.click(".law-bar a")
            page.wait_for_selector("#w5-tabs button", timeout=60000)
            if not page.evaluate("document.getElementById('about').open"): problems.append("the link of the bar leaves the panel closed")
            problems += shown_errors(page)
            checked += 1
            failures += [f"story at {width}: {x}" for x in problems if "net::ERR_ABORTED" not in x]
            page.close()
        # The player of the current law opens Holographic world by default and the native screen on request.
        for start, native in (("v5/", False), ("v5/?mode=screen", True), ("v5/?pass=central", True), ("v5/?pass=sphere&level=1&shot=0&show=residual", True)):
            page, problems = fresh()
            page.goto(base + start, wait_until="load", timeout=60000)
            try: page.wait_for_function("!document.getElementById('law-main').hasAttribute('aria-busy')", timeout=90000)
            except Exception: problems.append("the view did not finish loading")
            shown = page.evaluate("[!!document.getElementById('w5-tabs'), !!document.getElementById('v5-map')]")
            if shown != [not native, native]: problems.append(f"world and native screen shown: {shown}")
            problems += shown_errors(page)
            checked += 1
            failures += [f"player mode {start}: {x}" for x in problems]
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
        page.goto(base + "?experiment=row-99", wait_until="load", timeout=60000)
        page.wait_for_timeout(1500)
        if "Unknown experiment" not in page.evaluate("document.getElementById('now').textContent"): problems.append("no notice for an unknown experiment")
        checked += 1
        failures += [f"unknown experiment: {x}" for x in problems]
        page.close()
    browser.close()
server.shutdown()
for line in failures: print("FAIL " + line)
print(f"Checked {checked} pages, replays and links in a headless browser: {len(failures)} problems.")
sys.exit(1 if failures else 0)

