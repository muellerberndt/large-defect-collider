"""Exercise the five-observer replay in the player and check its local books."""

from base64 import b64decode
import json

from playwright.sync_api import sync_playwright

from browser_site import ROOT, fits, served

DATA = json.loads(
    (ROOT / "docs/player/level-volume-data.js")
    .read_text()
    .removeprefix("const volumeEvidence = ")
    .removesuffix(";\n")
)

READY = "(b => b !== null && b.getAttribute('href') !== '#')(document.querySelector('#bookmark'))"


def check(page, base):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on(
        "console",
        lambda message: message.type == "error" and errors.append(message.text),
    )
    page.goto(base + "experiments.html")
    page.click('a[href="./?view=volume"]')
    page.wait_for_function(READY)
    assert page.url == base + "?view=volume"
    assert all(
        not page.locator(k).is_visible()
        for k in ("#boundary-result", "#inside-result", "#playback", "#coarse")
    )
    page.locator(".forecasts summary").click()
    assert page.locator("#coarse").inner_text() == "about 15,497"
    assert (
        page.locator("#calibrated-a").inner_text() == "7,983"
        and page.locator("#calibrated-b").inner_text() == "10,008"
    )
    page.locator("#boundary-toggle").click()
    assert page.locator("#boundary-table tr").all_text_contents() == [
        "0 · Ada14,16014,160",
        "11 · Bea11,40611,406",
        "1410,02910,029",
        "355,9975,997",
    ]
    page.locator("#inside-toggle").click()
    assert (
        page.inner_text("#inside-a") == "7,983"
        and page.inner_text("#inside-b") == "10,008"
    )
    assert "2,025" in page.inner_text("#inside-contrast")
    for s, r in DATA["stations"].items():
        page.select_option("#reader", s)
        a, b = [b64decode(DATA["arms"][tag]["words"][s]) for tag in ("A", "B")]
        idx = next(i for i, (x, y) in enumerate(zip(a, b)) if x != y)
        page.locator("#mismatch").click()
        assert (
            page.locator("#playback").is_visible()
            and int(page.input_value("#word")) == idx + 1
        )
        for label, book in [("a", a), ("b", b)]:
            word = book[idx]
            credit = r["openCredit"] + sum((w & 7) >= 3 for w in book[: idx + 1])
            assert f"Byte {word}" in page.inner_text(f"#word-{label}")
            assert (
                f"Own credit {credit:,} · book entry {r['openVersion'] + idx + 1:,}"
                in page.inner_text(f"#word-{label}")
            )
        assert "first different compact word" in page.inner_text("#order")
        page.locator("#next").click()
        page.locator("#prev").click()
        assert int(page.input_value("#word")) == idx + 1
    # The shorter A journal ends before B. No invented word or credit on the missing side.
    page.select_option("#reader", "28")
    page.locator("#word").focus()
    page.keyboard.press("End")
    assert page.inner_text("#word-a h3") == "Book closed"
    assert page.locator("#next").is_disabled()
    assert (
        f"Own credit {DATA['stations']['28']['openCredit'] + 10008:,}"
        in page.inner_text("#word-b")
    )
    url = page.locator("#bookmark").get_attribute("href")
    page.goto(url)
    page.wait_for_function(READY)
    assert (
        page.locator("#reader").input_value() == "28"
        and page.locator("#inside-result").is_visible()
    )
    assert page.locator("#word-a h3").inner_text() == "Book closed"
    with page.expect_download() as d:
        page.locator("#download").click()
    assert json.loads(d.value.path().read_text()) == DATA
    page.locator("summary").last.click()
    assert DATA["archive"] in page.inner_text("#digest")
    assert all(
        page.locator(k).evaluate("(e)=>e.scrollWidth<=e.clientWidth")
        for k in (".panel", ".journal", "#playback")
        if page.locator(k).count() == 1
    )
    assert fits(page)
    page.click('a[href="./?view=clocks"]')
    page.wait_for_selector("#clock-digest", state="attached")
    assert page.url == base + "?view=clocks"
    assert not errors, errors


if __name__ == "__main__":
    with served() as base, sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in (1280, 375, 320):
            page = browser.new_page(
                viewport={"width": width, "height": 900}, reduced_motion="reduce"
            )
            check(page, base)
            page.close()
        browser.close()
    print(
        "Verified both reveals, all five paired books, native local clocks, mismatch jumps, accessible range endpoints, bookmarks and downloads at 1280/375/320 pixels."
    )
