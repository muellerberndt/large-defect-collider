"""Smoke-test the player's settling screen, its controls and saved recipes with Playwright."""

import json
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

from browser_site import fits, served

with served() as url, sync_playwright() as driver, TemporaryDirectory() as tmp:
    browser = driver.chromium.launch()
    # Reduced motion leaves auto-run off, so the checks below step by hand.
    page = browser.new_page(viewport={"width": 1320, "height": 900}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))

    def ready():
        page.locator("#stage:not([hidden]),#error:not([hidden])").first.wait_for(
            timeout=110000
        )
        assert not page.is_visible("#error"), page.inner_text("#error")
        assert "verified" in page.inner_text("#status")
        assert not errors, errors
        assert fits(page)

    page.goto(url)
    ready()
    assert "1,326" in page.inner_text("#status")
    # A run opens at its start and waits for Play while auto-run is off.
    assert page.input_value("#slider") == "0" and page.is_disabled("#start")
    page.wait_for_timeout(600)
    assert page.input_value("#slider") == "0" and page.inner_text("#play") == "Play"
    page.click("#play")
    page.wait_for_function('Number(document.getElementById("slider").value)>2')
    page.click("#play")
    page.click("#next")
    page.click("#prev")
    page.click("#zoom-in")
    page.click("#recentre")
    page.click("#Bea")
    page.click("#end")
    with page.expect_download() as download:
        page.click("#save")
    file = Path(tmp) / "run.json"
    download.value.save_as(file)
    page.click("#start")
    page.set_input_files("#file", file)
    # The stage stays shown while the saved run settles; wait for its frame.
    page.wait_for_function(
        'document.getElementById("slider").value === "1326"', timeout=110000
    )
    ready()
    assert page.get_attribute("#Bea", "aria-pressed") == "true"
    bad = json.loads(file.read_text())
    bad["summary"]["payments"] += 1
    file.write_text(json.dumps(bad))
    page.set_input_files("#file", file)
    page.locator("#error").wait_for()
    assert "disagree" in page.inner_text("#error")
    # Switching auto-run on runs the stopped preparation again.
    page.locator("label.autorun input").check()
    ready()
    page.locator("label.autorun input").uncheck()
    page.goto(url + "experiments.html")
    links = page.locator('.questions li[data-view="settle"] a.arm')
    links.first.wait_for()
    hrefs = links.evaluate_all("list=>list.map(a=>a.href)")
    assert len(hrefs) == 19, len(hrefs)
    for href in hrefs:
        page.goto(href)
        ready()
        assert page.input_value("#slider") == "0", href
        if "experiment=neighbours" in href and "ordinary" in href:
            page.get_by_text("First exchange", exact=True).click()
            page.get_by_text("Match Bea v5", exact=True).click()
            assert page.input_value("#slider") == "5"
        if "experiment=boundary" in href:
            page.get_by_text("Tick 906", exact=True).click()
            assert "906" in page.inner_text("#meters")
            assert ("900" if "wide" in href else "899") in page.inner_text("#reading")
        if "experiment=deadline" in href:
            page.get_by_text("Tick 80", exact=True).click()
            assert "80" in page.inner_text("#meters")
            assert ("confirmation at credit 79" in page.inner_text("#reading")) == (
                "ordinary" in href
            )
        if "seed=64018" in href:
            page.get_by_text("Credit 3", exact=True).click()
            ticks = page.locator("#meters b").all_text_contents()
            assert ticks[:2] == ["3", "1" if "single" in href else "0"]
        if "seed=64032" in href:
            page.click("#end")
            assert ("rules out" in page.inner_text("#reading")) == ("double" in href)
        assert not errors, errors
    # Auto-run, remembered in this browser, plays a run from its start when it opens.
    page.goto(url + "experiments.html")
    page.locator("label.autorun input").check()
    page.goto(url + "?experiment=neighbours&arm=ordinary")
    ready()
    assert page.is_checked("#chooser label.autorun input")
    page.wait_for_function('Number(document.getElementById("slider").value)>0')
    assert page.inner_text("#play") == "Pause"
    page.locator("label.autorun input").uncheck()
    assert page.inner_text("#play") == "Play"
    assert page.evaluate("localStorage.getItem('ldc-autorun')") == "off"
    # Without a stored choice or a request for reduced motion, auto-run is on.
    fresh = browser.new_page(viewport={"width": 1320, "height": 900})
    fresh.goto(url)
    fresh.wait_for_function('Number(document.getElementById("slider").value)>0', timeout=110000)
    assert fresh.is_checked("label.autorun input") and fresh.inner_text("#play") == "Pause"
    fresh.close()
    for w in [390, 320]:
        page.set_viewport_size({"width": w, "height": 800})
        page.goto(url)
        ready()
        page.select_option("#arm", "blank")
        ready()
        assert page.is_disabled("#play") and "no arrivals" in page.inner_text(
            "#reading"
        )
        page.select_option("#experiment", "neighbours")
        ready()
    print(
        "Passed",
        len(hrefs),
        "experiment links opening at their start, play, auto-run, seek, matching, clock checks, save, import, tamper rejection and mobile checks.",
    )
    browser.close()
