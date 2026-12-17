#!/usr/bin/env python3
"""Offline browser checks of every page of the reciprocal seam law."""

import json
import os
import sys
from argparse import ArgumentParser
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print("Playwright is required for browser checks.", file=sys.stderr)
    sys.exit(77)

DOCS = Path(__file__).resolve().parents[1] / "docs"
LAW = "reciprocal_seam_v5"


class Handler(SimpleHTTPRequestHandler):
    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):
            pass  # A replay redirect can cancel a prefetched script.

    def log_message(self, *args):
        pass


@contextmanager
def local_site():
    with ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(Handler, directory=str(DOCS))
    ) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/"
        finally:
            server.shutdown()
            thread.join()


def check(browser, site, local, online):
    page = browser.new_page(viewport={"width": 1400, "height": 900})
    page.set_default_timeout(8000)
    failures = []
    page.on("pageerror", lambda e: failures.append(str(e)))
    page.on(
        "response",
        lambda r: (
            failures.append(f"{r.status} · {r.url}")
            if r.status >= 400 and r.url.startswith(site)
            else None
        ),
    )
    allowed = (
        (site, "https://dovybzrnzxfo1.cloudfront.net/local-replays/joined-law/")
        if online
        else (site,)
    )
    page.route(
        "**/*",
        lambda r: r.continue_() if r.request.url.startswith(allowed) else r.abort(),
    )

    def ready():
        page.wait_for_selector("#law-main:not([aria-busy])")
        assert not page.locator(".law-failed,.law-loading,#v5-alert:visible").count(), (
            page.url
        )
        assert not failures, failures

    def goto(path):
        page.goto(site + path, wait_until="load")
        ready()

    pages = [
        "index.html",
        "instruments.html",
        "slices.html",
        "spheres.html",
        "help.html",
        "propagation.html",
    ]
    if not local:
        pages = sorted(f.name for f in (DOCS / "v5").glob("*.html"))
    for width, height in [(1400, 900), (390, 844), (320, 740)]:
        page.set_viewport_size({"width": width, "height": height})
        for name in pages:
            # Holographic world is the default view of the player; ?mode=screen opens the native screen.
            goto("v5/" + name + ("?mode=screen" if name == "index.html" else ""))
            assert page.evaluate("document.documentElement.dataset.law") == LAW
            assert page.locator(".law-switch").count() == 0
            # The player holds the story itself. Every other page links it from the bar.
            assert page.locator(".law-bar a").count() == (name != "index.html")
            assert page.locator("main h1").count() == 1
            assert page.evaluate("document.documentElement.scrollWidth") <= width + 1, (
                name,
                width,
            )
            assert page.locator(".mast-tools .manual-link").count() == 1
            assert len(page.locator("main").inner_text()) >= 250
            if name == "index.html":
                assert page.locator("#v5-count").inner_text() == "1 / 105"
                assert page.locator("#v5-map").evaluate(
                    "c=>c.width>200 && c.height>200"
                )
                if width == 1400:
                    box = page.locator(".v5-transport").bounding_box()
                    assert box["y"] + box["height"] <= height
                page.locator("#v5-next").click()
                assert "contact=2" in page.url
                page.locator("#v5-view").select_option("charge")
                page.locator("#v5-filter").select_option("residual")
                assert page.locator("#v5-count").inner_text() == "1 / 3"
                assert page.locator(".v5-warning").count() == 1
                page.locator("[data-why]").click()
                assert page.locator(".v5-order").count() == 2
                link = page.url
                page.reload(wait_until="load")
                ready()
                assert page.url == link and page.locator(".v5-order").count() == 2
                with page.expect_download() as event:
                    page.locator("#v5-export").click()
                result = json.loads(event.value.path().read_text())
                assert result["trial"]["law"] == LAW
                assert result["trial"]["summary"]["residualStrict"] == 3
            if name == "propagation.html":
                assert "100.000%" in page.locator("#v5-results").inner_text()
                page.locator("#v5-prep").select_option("triple")
                assert "28.367%" in page.locator("#v5-results").inner_text()
            if name == "slices.html":
                assert page.locator(".v5-match").count() == 1
                page.locator("#v5-ta").fill("0")
                page.locator("#v5-tb").fill("0")
                page.locator("#v5-run button").click()
                assert "No shared events" in page.locator("#v5-results").inner_text()
            if name == "instruments.html":
                page.locator("#v5-left").select_option("4")
                page.locator("#v5-run button").click()
                assert (
                    "same electric reading" in page.locator("#v5-results").inner_text()
                )
            if name == "catalogue.html":
                if online and width == 1400:
                    lookup = page.locator("#v5-receiver-panel")
                    lookup.locator("summary").click()
                    lookup.locator("button").click()
                    lookup.locator(".v5-match").wait_for(state="visible", timeout=45000)
                    assert "1597151118" in lookup.inner_text()
                    assert lookup.locator("tbody tr").count() == 3
                    lookup.locator("summary").click()
                    page.locator("#formations summary").click()
                    page.locator("#v5-form-lookup button").click()
                    page.wait_for_selector("#v5-form-result td", timeout=30000)
                    page.locator("#v5-remote button").click()
                    page.wait_for_selector("#v5-back", timeout=30000)
                    assert page.locator(".v5-browser .v5-match").count() == 1
                    page.locator("#v5-back").click()
                page.locator("#v5-search").fill("1597151118")
                assert len(page.locator(".v5-list button").all()) == 3
                page.locator(".v5-list button").nth(1).click()
                assert (
                    page.locator(".v5-browser .v5-match").count() == 1
                    and "id=" in page.url
                )
                assert page.locator("#v5-ordinal").get_attribute("min") == "1"
            if name == "native-inspection.html":
                page.locator("#v5-key").fill("0")
                page.locator("#v5-run button").click()
                assert "reporting cut" in page.locator("#v5-alert").inner_text()

    page.set_viewport_size({"width": 1135, "height": 820})
    for width in (1400,390,320):
        page.set_viewport_size({"width":width, "height":900})
        goto("v5/?mode=world")
        page.locator('#w5-tabs [data-page="replays"]').click()
        assert page.locator("#w5-replay option").count() == 15
        assert "50.83%" in page.locator("#w5-inspect").inner_text()
        assert "50.88%" in page.locator("#w5-inspect").inner_text()
        assert page.evaluate("document.documentElement.scrollWidth") <= width + 1
        page.locator("#w5-replay").select_option("three-directions")
        assert page.locator("#w5-t").get_attribute("max") == "3"
        assert "Independent directions" in page.locator("#w5-inspect").inner_text()
        assert not page.locator("#w5-arm").is_visible()
        page.locator("#w5-chart").select_option("3")
        page.locator("#w5-launch").select_option("negative")
        page.locator("#w5-prev").click()
        assert page.locator("#w5-val").input_value() == "2"
        page.locator("#w5-replay").select_option("timed-bend")
        assert page.locator("#w5-t").get_attribute("max") == "2"
        assert "205/262144" in page.locator("#w5-inspect").inner_text()
        assert "59.51%" in page.locator("#w5-reading").inner_text()
        assert "20.10%" in page.locator("#w5-reading").inner_text()
        page.locator("#w5-launch").select_option("same")
        assert "21.66%" in page.locator("#w5-reading").inner_text()
        assert page.evaluate("document.documentElement.scrollWidth") <= width + 1
        page.locator("#w5-launch").select_option("bit")
        page.reload()
        page.wait_for_selector("#w5-replay option[value=paired-charge]", state="attached")
        assert page.locator("#w5-launch").input_value() == "bit"
        assert "37.50%" in page.locator("#w5-reading").inner_text()
        page.locator("#w5-replay").select_option("paired-charge")
        assert "study=paired-charge" in page.url
        assert page.locator("#w5-arm option").count() == 352
        assert page.locator("#w5-arm").input_value() == "0"
        assert page.locator("#w5-val").input_value() == "257"
        assert page.locator("#w5-t").get_attribute("max") == "257"
        assert "76.67%" in page.locator("#w5-reading").inner_text()
        assert "76.66874%" in page.locator("#w5-inspect").inner_text()
        page.locator("#w5-launch").select_option("once")
        assert "49.97%" in page.locator("#w5-reading").inner_text()
        page.locator("#w5-inspect [data-seek='103']").click()
        assert page.locator("#w5-val").input_value() == "103"
        page.locator("#w5-arm").select_option("351")
        page.locator("#w5-who").select_option("5")
        page.locator("#w5-chart").select_option("1")
        page.locator("#w5-reading [data-pick='1']").click()
        assert page.evaluate("document.documentElement.scrollWidth") <= width + 1
        page.reload()
        page.wait_for_selector("#w5-replay option[value=paired-charge]", state="attached")
        assert page.locator("#w5-launch").input_value() == "once"
        assert page.locator("#w5-arm").input_value() == "351"
        assert page.locator("#w5-val").input_value() == "103"
        with page.expect_download() as result:
            page.locator("#w5-save").click()
        saved = json.loads(result.value.path().read_text())
        assert saved["id"] == "paired-charge" and saved["focus"] == 1
        assert saved["pair"] == 352 and saved["detector"] == saved["homes"][0]
        assert saved["observer"] == saved["receivers"][5]
        assert len(saved["checks"]) == 3 and saved["checks"][-1]["arm"] == "copy once"
        page.locator("#w5-replay").select_option("five-positions")
        page.locator("#w5-from").select_option("second")
        page.locator("#w5-arm").select_option("1")
        page.locator("#w5-launch").select_option("copied")
        page.locator("#w5-who").select_option("6")
        page.locator("#w5-chart").select_option("2")
        page.locator("#w5-next").click()
        assert "study=five-positions" in page.url
        page.reload()
        ready()
        assert page.locator("#w5-val").input_value() == "6"
        assert page.locator("#w5-from").input_value() == "second"
        assert "alone" in page.locator("#w5-inspect").inner_text()
        with page.expect_download() as result:
            page.locator("#w5-save").click()
        bank = json.loads(result.value.path().read_text())
        assert bank["id"] == "five-positions" and bank["launch"] == "copied"
        assert bank["recordsPerList"] == 3 and bank["arm"] == 1
        assert bank["held"][0]["record"] == 15
        goto("v5/?mode=world")
        for view in ["track", "pair", "sky", "order", "spectrum", "search", "catalogue"]:
            page.locator(f'#w5-tabs [data-page="{view}"]').click()
            assert page.evaluate("document.documentElement.scrollWidth") <= width + 1, (width,view)
            if view in ("sky", "order", "search", "track", "pair"):
                page.locator("#w5-who").select_option("4")
            if view == "track":
                page.locator("#w5-next").click()
                assert page.locator("#w5-val").input_value() == "9"
                page.locator("#w5-chart").select_option("3")
            if view == "search":
                assert "3,180" in page.locator("#w5-inspect").inner_text()
        page.locator("#w5-q").fill("202")
        with page.expect_download() as event:
            page.locator("#w5-save").click()
        result = json.loads(event.value.path().read_text())
        assert result["type"] == "established" and result["query"] == "202"
        page.reload()
        ready()
        assert page.locator("#w5-q").input_value() == "202"
    goto("v5/?mode=world&view=fields&charge=1&C=4")
    page.wait_for_selector("#w5-next-field")
    assert "1 of 1 matching" in page.locator("#w5-fstatus").inner_text()
    page.locator("#w5-who").select_option("4")
    page.wait_for_selector("#w5-next-field")
    assert "3,728" in page.locator("#w5-inspect").inner_text()
    page.locator("#w5-clear-fields").click()
    page.locator("#w5-next-field").click()
    assert "2 of 538,687" in page.locator("#w5-fstatus").inner_text()
    page.locator("#w5-sign").select_option("0")
    page.wait_for_selector("#w5-next-field")
    assert "1 of 179,437" in page.locator("#w5-fstatus").inner_text()
    assert page.evaluate("document.documentElement.scrollWidth") <= 321
    goto("v5/catalogue.html?id=4791452355")
    assert "10 at this position" in page.inner_text("#vf-readings")
    page.select_option("#vf-chart", "1")
    assert "10 at this position" not in page.inner_text("#vf-readings")
    page.select_option("#vf-who", "4")
    page.locator("#vf-readings a").first.click()
    page.wait_for_selector('#w5-head:has-text("1597150785")')
    goto("v5/catalogue.html?fields=single#field-pairs")
    assert "0.040562" in page.inner_text("#vf-detail")
    assert page.inner_text("#vf-count") == "5 records"
    assert page.evaluate("document.documentElement.scrollWidth") <= 321
    page.select_option("#vf-kind", "persistent")
    assert page.inner_text("#vf-count") == "13 records"
    page.select_option("#vf-q", "-3")
    assert page.inner_text("#vf-count") == "6 records"
    page.select_option("#vf-kind", "resolved")
    assert page.inner_text("#vf-count") == "156 records"
    page.fill("#vf-key", "1512722961")
    assert page.inner_text("#vf-count") == "1 record"
    page.locator("#vf-detail a").first.click()
    page.wait_for_selector('#w5-head:has-text("1512722961")')
    goto("v5/standard-model.html?charge=-3&family=leptons")
    assert page.locator("[data-target]:visible").count() == 3
    goto("v5/standard-model.html?filter=1")
    rows = page.locator("[data-target]:visible")
    assert rows.count() == 17
    page.locator("#sm-family").select_option("quarks")
    assert rows.count() == 3
    page.locator("#sm-query").fill("strange")
    assert rows.count() == 1
    page.reload()
    ready()
    assert rows.count() == 1
    page.locator("#anti-strange a").click()
    ready()
    page.wait_for_selector("#anti-strange[open]")
    page.locator("#anti-strange a[href='#charge-test']").click()
    page.wait_for_selector("#charge-test[open]")
    goto("v5/particles-bosons.html#paired-lines")
    page.wait_for_selector("#sm-pair-lines")
    assert page.evaluate("document.documentElement.scrollWidth") <= 321
    assert "352 of 352" in page.locator("#sm-pair-count").inner_text()
    page.locator("#sm-contrast").select_option("3")
    assert "60 of 352" in page.locator("#sm-pair-count").inner_text()
    page.locator("#sm-pair-home").fill("000000000000000")
    assert not page.locator("#sm-pair-field").is_visible()
    page.locator("#sm-pair-reset").click()
    page.locator("#sm-pair-home").fill("1510228858")
    assert "1 of 352" in page.locator("#sm-pair-count").inner_text()
    assert "1510228861" in page.locator("#sm-name-0").inner_text()
    page.locator("#sm-pair-field").click()
    ready()
    page.wait_for_selector("#w5-next-field")
    assert "1 of 1 matching" in page.locator("#w5-fstatus").inner_text()
    goto("v5/particles-leptons.html#return-reader")
    page.wait_for_selector("#return-reader[open]")
    assert "Six predicted" in page.locator("#sm-reading").inner_text()
    assert page.evaluate("document.documentElement.scrollWidth") <= 321
    page.locator("#sm-example").select_option("1")
    assert "different labels" in page.locator("#sm-reading").inner_text()
    page.locator("#sm-hit24").fill("0")
    assert "No calibrated" in page.locator("#sm-reading").inner_text()
    assert not page.locator("#sm-origin").is_visible()
    page.locator("#sm-example").select_option("0")
    page.locator("#sm-origin").click()
    ready()
    page.wait_for_selector("#w5-next-field")
    assert "1 of 1 matching" in page.locator("#w5-fstatus").inner_text()
    goto("?law=v5&pass=local&key=1597151118")
    assert (
        "v5/?pass=local" in page.url
        and page.locator("#v5-count").inner_text() == "1 / 3"
    )
    if not local:
        goto("v5/?pass=central")
        assert "1597151118" in page.locator("#v5-reading").inner_text()
        page.locator("#v5-reading a").first.click()
        ready()
        assert (
            "catalogue.html?id=" in page.url and page.locator(".v5-match").count() == 1
        )
    # A manual of the archive keeps the anchor it was published with.
    for path in ["help.html#fields", "v4/help.html#fields"]:
        page.goto(site + path, wait_until="load")
        assert "Archived page" in page.locator(".law-bar").inner_text()
        assert page.locator(".law-bar a").get_attribute("href").endswith("v5/?mode=world")
    goto("v4/?pass=sphere&level=2&shot=0")
    assert "v5/?pass=sphere" in page.url
    assert page.locator("#v5-count").inner_text() == "1 / 411"
    assert not failures, failures
    page.close()
    print(
        f"v5 browser · {len(pages)} pages at three widths, controls, exports and published links passed"
    )


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument(
        "--local",
        action="store_true",
        help="Test browser simulations without the archive.",
    )
    modes.add_argument(
        "--online",
        action="store_true",
        help="Also read one archived comparison and formation via CloudFront.",
    )
    args = parser.parse_args()
    with local_site() as base, sync_playwright() as playwright:
        b = playwright.chromium.launch(executable_path=os.environ.get("LDC_CHROMIUM"))
        check(b, base, args.local, args.online)
        b.close()
