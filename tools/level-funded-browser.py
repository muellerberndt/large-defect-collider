"""Play all twelve native contacts of the funded view on desktop and narrow screens."""

import json

from playwright.sync_api import sync_playwright

from browser_site import DOCS, served

FIXTURE = (DOCS / "player/level-funded.json").read_bytes()
ROWS = json.loads(FIXTURE)["rows"]


def exercise(page, url):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url + "experiments.html")
    page.locator('a[href="./?view=funded"]').click()
    page.locator("#funded .bench").wait_for()
    assert "view=funded" in page.url
    # The view opens at its first contact: the matched receipt of the joint release.
    grant = ROWS[3]["receiver"]["grant"]
    assert page.input_value("#seek") == "1" and page.is_disabled("#previous")
    assert page.inner_text("#contact strong:last-child") == f"{grant[5]} receives · credit {grant[7]} · v{grant[6]}"
    trials = page.locator("#trials button")
    assert trials.count() == 4
    for i, row in enumerate(ROWS):
        trials.nth(i).click()
        assert trials.nth(i).get_attribute("aria-pressed") == "true"
        assert row["history"] in page.text_content("#checks")
        rec = row["receiver"]
        assert ("omits that sender" in page.inner_text("#intervening")) == (i == 2)
        assert page.is_disabled("#previous" if i == 0 else "#forward")
        page.focus("#seek")
        page.keyboard.press("Home")
        assert page.is_disabled("#previous")
        for j, contact in enumerate([rec["grant"], *rec["outgoing"]]):
            if j:
                page.click("#forward")
            src, side, ordinal, version, credit, dst, arrive, received, _ = contact
            assert page.text_content("#registers .payer") == str(src)
            assert page.text_content("#registers .recipient") == str(dst)
            assert page.inner_text("#contact").splitlines() == [
                f"{src} pays · credit {credit} · v{version}",
                f"Side {side} · payment {ordinal}",
                f"{dst} receives · credit {received} · v{arrive}",
            ]
        assert page.is_disabled("#forward")
    trials.nth(2).click()
    page.click("#previous")
    contact = page.inner_text("#contact")
    page.goto(page.get_attribute("#bookmark", "href"))
    page.locator("#funded .bench").wait_for()
    assert page.inner_text("#contact") == contact
    assert page.input_value("#seek") == "3"
    page.click("#funded summary")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.locator("#funded .map,#funded .readout,#checks").evaluate_all(
        "panels => panels.every(p => p.scrollWidth <= p.clientWidth)"
    )
    with page.expect_download() as event:
        page.click("#funded a[download]")
    assert event.value.path().read_bytes() == FIXTURE
    assert not errors, errors


with served() as base, sync_playwright() as driver:
    browser = driver.chromium.launch()
    for width in [1280, 375, 320]:
        page = browser.new_page(viewport={"width": width, "height": 840}, reduced_motion="reduce", is_mobile=width < 500,
                                has_touch=width < 500)
        exercise(page, base)
        print(f"Passed {width}px · all twelve contacts, link, download and fit")
        page.close()
    browser.close()
