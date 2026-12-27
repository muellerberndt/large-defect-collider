"""Exercise the donor and interval choices of the donor view at three widths."""

import json
from playwright.sync_api import sync_playwright

from browser_site import ROOT, served

DATA = (ROOT / "docs/player/level-donor-data.js").read_text()
REFERENCE = json.loads(DATA.removeprefix("const donorEvidence = ").removesuffix(";\n"))


def check(page, base):
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(base + "experiments.html")
    page.locator('a[href="./?view=donor"]').click()
    page.locator("#events tr").first.wait_for()
    assert "view=donor" in page.url
    for row in REFERENCE["trials"]:
        stock = row["stock"]
        page.locator("#stocks button").nth(stock - 1).click()
        for i, issues in enumerate(row["spending"]):
            a, b = row["contacts"][i : i + 2]
            page.select_option("#interval", str(a[2]))
            assert (
                page.locator("#span").inner_text()
                == f"{b[4] - a[4]} / {b[7] - a[7]} credits"
            )
            assert page.locator("#pays").inner_text() == f"{len(issues)} payments"
            events = page.locator("#events tr").all_text_contents()
            for text, e in zip(events, [a, b], strict=True):
                assert text == f"#{e[2]}{e[4]} · v{e[3]}{e[7]} · v{e[6]}"
            records = page.locator("#issues tr").all_text_contents()
            for text, e in zip(records, issues, strict=True):
                assert text == f"{e[5]} · #{e[2]}{e[4]} · v{e[3]}{e[7]} · v{e[6]}"
        if stock in (3, 4):
            assert page.inner_text("#verdict").startswith(
                f"{1577 if stock == 3 else 1704} issues first"
            )
        assert len(page.locator("#at1577 li").all_text_contents()) == 3
        assert len(page.locator("#at1704 li").all_text_contents()) == 3
    target = page.locator("#bookmark").get_attribute("href")
    page.goto(target)
    page.locator("#events tr").first.wait_for()
    assert page.locator("#stocks button[aria-pressed=true] b").inner_text() == "7"
    assert page.input_value("#interval") == "410"
    page.locator("summary").click()
    assert REFERENCE["trials"][-1]["sha256"] in page.inner_text("#checks")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (
        page.evaluate(
            """Array.from(document.querySelectorAll('*')).filter(e=> e.getBoundingClientRect().right>innerWidth+1).map(e=>[e.tagName,e.id,e.className,Math.round(e.getBoundingClientRect().width),innerWidth]).slice(0,12)"""
        )
    )
    assert page.locator(".map,.readout,#checks").evaluate_all(
        "a=>a.every(n=>n.scrollWidth<=n.clientWidth)"
    )
    with page.expect_download() as event:
        page.click("#download")
    assert json.loads(event.value.path().read_bytes()) == REFERENCE
    page.locator('a[href="./?view=reserve"]').click()
    page.locator("#ledger div").first.wait_for()
    assert page.locator('a[href="./?view=donor"]').count() == 1
    assert not errors, errors


if __name__ == "__main__":
    with served() as base, sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in (1280, 375, 320):
            page = browser.new_page(
                viewport={"width": width, "height": 850}, reduced_motion="reduce"
            )
            check(page, base)
            page.close()
        browser.close()
        print(
            "Verified 28 donor intervals at desktop and mobile widths, view links, reciprocal order and download."
        )
