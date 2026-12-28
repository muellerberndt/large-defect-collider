"""Check the reserve view at three widths, with its links from the list and the funded view."""

import json

from playwright.sync_api import sync_playwright

from browser_site import ROOT, served

DATA = (ROOT / "docs/player/level-reserve-data.js").read_text()
RECORDS = json.loads(DATA.removeprefix("const reserveRecords = ").removesuffix(";\n"))


def exercise(page, url):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url)
    page.wait_for_selector("#contacts button")
    # The view opens at its first contact, the receipt at 1577.
    assert page.input_value("#seek") == "1" and page.is_disabled("#previous")
    for _ in range(3):
        page.click("#forward")
    assert page.input_value("#seek") == "4"
    assert page.inner_text("#headline") == "1 unit after this contact"
    page.click("#previous")
    assert page.input_value("#seek") == "3"
    page.click("#forward")
    page.focus("#seek")
    page.keyboard.press("Home")
    assert page.is_disabled("#previous")
    for row in RECORDS["rows"]:
        page.select_option("#opening", str(row["extraAt"] or 0))
        page.click(f'#arms [value="{row["release"]}"]')
        assert row["history"] in page.text_content("#checks")
        group = row["group"]
        next_issue = group["nextIssue"]
        cards = [row["receipt"], *group["paid"], next_issue["payment"]]
        receipt = 4 + int(bool(row["extraAt"]))
        before, after = group["before"], group["after"]
        more = next_issue["newCredits"]
        assert page.locator("#ledger strong").all_text_contents() == list(
            map(str, [receipt, before, after, after + more])
        )
        assert f"{more} new credits" in page.inner_text("#refill")
        for i, (src, side, n, v, c, dst, w, d, _) in enumerate(cards):
            button = page.locator("#contacts button").nth(i)
            button.click()
            assert button.get_attribute("aria-pressed") == "true"
            assert f"Side {side} · {n}" in button.text_content()
            assert page.inner_text("#payer") == f"{src} pays · credit {c} · v{v}"
            assert page.inner_text("#receiver") == f"{dst} receives · credit {d} · v{w}"
            expected = [receipt, before - 1, before - 2, after, after + more - 1][i]
            assert int(page.inner_text("#headline").split()[0]) == expected
        assert page.is_disabled("#forward")
    link = page.get_attribute("#bookmark", "href")
    page.goto(link)
    page.wait_for_selector("#contacts button")
    assert page.input_value("#opening") == "1577" and page.input_value("#seek") == "5"
    assert page.get_attribute("#arms [aria-pressed=true]", "value") == "Both"
    page.click("summary")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.locator(".map,.readout,#checks,#contacts button").evaluate_all(
        "els=>els.every(el => el.scrollWidth<=el.clientWidth)"
    )
    with page.expect_download() as event:
        page.click("#download")
    assert json.loads(event.value.path().read_bytes()) == RECORDS
    assert not errors, errors


if __name__ == "__main__":
    with served() as base, sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in [1280, 375, 320]:
            page = browser.new_page(
                viewport={"width": width, "height": 850},
                reduced_motion="reduce",
                is_mobile=width < 500,
                has_touch=width < 500,
            )
            if width == 1280:
                page.goto(base + "?view=funded")
                page.wait_for_selector("#funded .bench")
                assert page.locator("#funded").is_visible()
                page.goto(base + "experiments.html")
                page.click('a[href="./?view=reserve"]')
                page.wait_for_selector("#contacts button")
                assert page.url == base + "?view=reserve"
                page.click('a[href="./?view=funded"]')
                page.wait_for_selector("#funded .bench")
            exercise(page, base + "?view=reserve")
            print(width, "passed all 40 contacts, balances, links and download")
            page.close()
        browser.close()
