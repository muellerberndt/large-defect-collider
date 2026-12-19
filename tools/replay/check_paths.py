"""Offline browser check for the two-page player. Requires Playwright Chromium."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2] / "docs"


class Local(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, *args):
        pass


def browser_check(browser, base, width):
    errors = []
    page = browser.new_page(viewport=dict(width=width, height=900))
    page.set_default_timeout(7000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.route(
        "**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort()
    )
    page.goto(base + "experiments.html")
    page.locator("#runs tbody tr").first.wait_for()
    entries = json.loads((ROOT / "data/experiments.json").read_text())["experiments"]
    pairs = json.loads((ROOT / "data/charge-paths.json").read_text())["runs"]
    assert page.locator("#runs tbody tr").count() == len(entries)
    assert page.get_by_role("link", name="Tracks", exact=True).count() == 2 * len(pairs)
    # Pasted links can end in two slashes. The first history update must
    # keep the same origin and leave an ordinary, shareable player link.
    page.goto(base + "/")
    page.wait_for_function("()=>location.pathname==='/' && new URL(location.href).searchParams.has('run')")
    assert page.url.startswith(base + "?run=") and page.locator("#alert").is_hidden()
    page.click("#next")
    assert "t=1" in page.url
    page.goto(base)
    page.locator("#run-info a").first.wait_for()

    def checked():
        assert not errors, errors
        assert page.locator("#alert").is_hidden(), page.locator("#alert").text_content()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (
            page.url
        )

    def click(query):
        page.locator(query).evaluate("el=>el.click()")

    tested = 0
    for entry in entries:
        name = entry["id"]
        page.select_option("#run", name)
        page.wait_for_function(
            "id=>new URLSearchParams(location.search).get('run')===id", arg=name
        )
        click("[data-view=loads]")
        page.locator("#slider").evaluate(
            """el=>{el.value=0;el.dispatchEvent(new Event('input'));}"""
        )
        click("#play")
        page.wait_for_function('Number(document.querySelector("#slider").value)>0')
        if page.locator("#play").text_content() == "Pause":
            click("#play")
        for v in ("records", "continuum", "loads"):
            click("[data-view=" + v + "]")
            checked()
        if entry["level"] != 2:
            assert page.locator("[data-view=tracks]").is_hidden()
            continue
        click("[data-view=tracks]")
        checked()
        tracks = pairs["L2-" + str(entry["seed"])]["tracks"]
        assert page.locator("#path-choice option").count() == len(tracks)
        if entry["law"] == "spindle":
            # Every track, its terminal contact and both channels.
            page.evaluate(
                """tracks=>{
                const choice=document.querySelector('#path-choice');
                const meter=document.querySelector('#path-meter');
                const slider=document.querySelector('#slider');
                function set(el,v,kind='change'){el.value=v;el.dispatchEvent(new Event(kind));}
                for(const track of tracks){
                    set(choice,track.start);
                    if(+slider.min!==5 || +slider.value!==5 || +slider.max!==track.until) throw Error('range');
                    set(meter,1);
                    set(slider,track.until,'input');
                    const label=document.querySelector('#stage-label').textContent;
                    if(!label.includes({meeting:'meeting',cancel:'Cancellation',stop:'stop'}[track.reason])) throw Error(label);
                    if(track.reason==='stop' && !document.querySelector('#legend').textContent.includes('No opening')) throw Error('false late opening');
                    set(meter,0);
                    if(!document.querySelector('#legend').textContent.includes('close '+track.until)) throw Error('missing close');
                    if(document.documentElement.scrollWidth>innerWidth) throw Error('overflow');
                }
            }""",
                arg=tracks,
            )
            tested += len(tracks)
        click("#path-readings summary")
        checked()
        click("[data-view=loads]")
    # Verify that the two records stay matched across a change of law.
    page.goto(base + "?run=spindle-L2-6093&view=tracks&track=300&t=23&meter=1")
    page.locator("#path-choice").wait_for()
    click('[data-run="loom-L2-6093"]')
    page.wait_for_function('location.search.includes("loom-L2-6093")')
    assert page.input_value("#path-choice") == "300"
    assert page.input_value("#path-meter") == "1"
    assert page.input_value("#slider") == "23"
    assert "Log advantage" in page.locator("#path-readings").text_content()
    click("#next")
    assert page.input_value("#slider") == "24"
    click("#prev")
    assert page.input_value("#slider") == "23"
    click("#play")
    page.wait_for_function('Number(document.querySelector("#slider").value)>23')
    page.select_option("#run", "loom-L1-6092")
    page.wait_for_function('location.search.includes("loom-L1-6092")')
    assert page.locator("#play").text_content() == "Play"
    assert page.locator("#path-readings").is_hidden()
    checked()
    print(
        f"{width}px · {len(entries)} replays · {tested} paths · no browser errors",
        flush=True,
    )
    page.close()


if __name__ == "__main__":
    with (
        ThreadingHTTPServer(("127.0.0.1", 0), Local) as server,
        sync_playwright() as playwright,
    ):
        Thread(target=server.serve_forever, daemon=True).start()
        browser = playwright.chromium.launch()
        try:
            for width in (1280, 320):
                browser_check(
                    browser, "http://127.0.0.1:%s/" % server.server_port, width
                )
        finally:
            browser.close()
            server.shutdown()
