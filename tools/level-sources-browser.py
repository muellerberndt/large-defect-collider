"""Exercise the observer evidence of the sources view at three viewport widths."""

from playwright.sync_api import expect, sync_playwright

from browser_site import served


def check(page, base):
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(base + "experiments.html")
    page.locator('a[href="./?view=sources"]').click()
    page.locator("#inspect option").first.wait_for(state="attached")
    assert page.locator("#verdict").inner_text() == "2 possible stations"
    assert not page.locator("#reveal").evaluate("e=>e.open")
    assert not page.locator("#answer").inner_text()
    page.select_option("#inspect", "27")
    assert "659 to 695" in page.locator("#interval").inner_text()
    page.select_option("#cal", "hands")
    assert page.locator("#marks").inner_text() == "Station 12 · 509 to 510 units"
    page.select_option("#measure", "AdaStamp")
    assert page.locator("#marks").inner_text() == "Station 12 · 509 units"
    assert "#1,000" in page.locator("#stamp").inner_text()
    assert "2,995" in page.locator("#stamp").inner_text()
    page.click("#reveal summary")
    expect(page.locator("#answer")).to_contain_text("509 units at station 12")
    page.select_option("#run", "5")
    assert "2,996" in page.locator("#stamp").inner_text()
    assert not page.locator("#reveal").evaluate("e=>e.open")
    page.select_option("#run", "1")
    page.select_option("#measure", "pooled")
    assert "275 more sites" in page.inner_text("#scope-text")
    assert "381 to 384" in page.inner_text("#marks")
    page.select_option("#run", "2")
    assert "656 more sites" in page.inner_text("#scope-text")
    page.select_option("#run", "3")
    assert page.inner_text("#verdict") == "No single source fits"
    page.select_option("#run", "4")
    assert page.locator("#word").is_disabled()
    for idx, partner in [("7", 3), ("8", 5)]:
        page.select_option("#run", idx)
        page.select_option("#journal", "0")
        page.locator("#word").fill("13")
        page.locator("#word").press("Tab")
        assert (
            f"received from {partner} at version 3,840, credit 1,919"
            in page.inner_text("#entry")
        )
        assert "6 net from 3, −5 net from 7" in page.inner_text("#counts")
    url = page.locator("#bookmark").get_attribute("href")
    page.goto(url)
    page.locator("#inspect option").first.wait_for(state="attached")
    assert page.input_value("#word") == "13"
    assert "received from 5" in page.inner_text("#entry")
    page.select_option("#zoom", "all")
    page.click("#open-mail")
    page.locator("#stage-buttons button").nth(1).click()
    assert "3,639" in page.inner_text("#mail-head")
    page.locator("#stage-buttons button").nth(2).click()
    assert "1,157 direct receipts" in page.inner_text("#mail-extra")
    page.locator("#stage-buttons button").nth(3).click()
    assert "Bea reported −50" in page.inner_text("#mail-head")
    page.select_option("#exchange", "1")
    page.locator("#stage-buttons button").nth(3).click()
    assert "Bea reported −49" in page.inner_text("#mail-head")
    page.click("#compare summary")
    expect(page.locator("#comparison")).to_contain_text("−92, −30, −49")
    expect(page.locator("#comparison")).to_contain_text("−92, −30, −50")
    page.select_option("#recipient", "5")
    assert "Ada reported −92" in page.inner_text("#mail-head")
    page.goto(page.locator("#bookmark").get_attribute("href"))
    page.locator("#mail-head").wait_for()
    assert page.locator("#mail").is_visible() and "−92" in page.inner_text("#mail-head")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.click("#open-dose")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not errors, errors


if __name__ == "__main__":
    with served() as base, sync_playwright() as api:
        browser = api.chromium.launch()
        for width in (1280, 375, 320):
            page = browser.new_page(
                viewport={"width": width, "height": 850}, reduced_motion="reduce"
            )
            check(page, base)
            page.close()
        browser.close()
    print(
        "Source attribution, both delivered counts, rival notebooks and bookmarks pass at three widths."
    )
