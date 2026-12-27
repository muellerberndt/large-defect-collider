"""Compare the reunion and folded chart commands with their views at desktop and mobile widths."""

from hashlib import sha256
import json
import subprocess

from playwright.sync_api import sync_playwright

from browser_site import DOCS, ROOT, served


def inspect(page, base, record):
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(base + "experiments.html")
    page.locator('a[href="./?view=reunion"]').click()
    page.locator("#contacts button").first.wait_for()
    assert page.inner_text("#arrival1") == "Arrived second at 28 · credit 77"
    assert page.inner_text("#arrival2") == "Arrived first at 28 · credit 76"
    paths = record["paths"]
    first, second = paths
    for book, tickets in {
        "split": [*record["intakes"], first[0], second[0]],
        "side1": first,
        "side2": second,
        "reunion": [second[-1], first[-1], *record["departures"]],
    }.items():
        if book.startswith("side"):
            page.click(f'[data-path="{book[-1]}"]')
        else:
            page.select_option("#view", book)
        assert page.is_disabled("#prev")
        for i, ticket in enumerate(tickets):
            u, ver, c, k, n, v, vver, vc, mark = ticket
            assert page.inner_text("#contact") == f"{u} → {v}"
            assert (
                page.inner_text("#issue") == f"{u} pays on credit {c}, version {ver}."
            )
            assert (
                page.inner_text("#receipt")
                == f"{v} receives on credit {vc}, version {vver}."
            )
            assert (
                page.inner_text("#match")
                == f"Payment {n} on side {k} of {u}. Both books record mark mask {mark}."
            )
            if i + 1 < len(tickets):
                page.click("#next")
        assert page.is_disabled("#next")
        page.click("#prev")
        assert page.inner_text("#position") == "Contact 3 of 4"
    page.click("#bookmark")
    page.reload()
    page.locator("#contacts button").first.wait_for()
    assert (
        page.input_value("#view") == "reunion"
        and page.inner_text("#contact") == "28 → 35"
    )
    page.locator("#contacts button").first.click()
    assert page.inner_text("#contact") == "15 → 28"
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    with page.expect_download() as got:
        page.click("#download")
    assert json.loads(got.value.path().read_text()) == record and not errors


def inspect_folded(page, base, record):
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(base + "experiments.html")
    page.locator('a[href="./?view=folded"]').click()
    page.locator("#contacts button").first.wait_for()
    image = page.locator("figure img")
    image.evaluate("(img) => img.decode()")
    assert image.evaluate("(img) => img.naturalWidth > 1000")
    assert "0.618" in page.inner_text("#range") and "0.588" in page.inner_text("#range")
    assert "6,623,952" in page.inner_text(
        "#standard"
    ) and "6,627,118" in page.inner_text("#shifted")
    names = {0: "Ada (0)", 5: "Bea (5)", 7: "7"}
    for i, (src, dst) in enumerate(
        contact for w in record["windows"] for contact in w["contacts"]
    ):
        assert (
            page.inner_text("#issue")
            == f"{names[src['site']]} pays on credit {src['credit']}, version {src['version']}."
        )
        assert (
            page.inner_text("#receipt")
            == f"{names[dst['site']]} receives on credit {dst['credit']}, version {dst['version']}."
        )
        assert (
            f"Payment {src['ordinal']} on sender side {src['opcode']}"
            in page.inner_text("#key")
        )
        assert ("versions 2 to 6" if i < 2 else "versions 7 to 11") in page.inner_text(
            "#window"
        )
        assert (
            "7 closer to Ada than Bea (5)" if i < 2 else "Bea (5) closer to Ada than 7"
        ) in page.inner_text("#order")
        if i < 3:
            page.click("#next")
    assert page.is_disabled("#next")
    page.click("#prev")
    page.click("#bookmark")
    page.reload()
    page.locator("#contacts button").first.wait_for()
    assert page.inner_text("#position") == "Payment 3 of 4"
    page.locator("#contacts button").first.click()
    assert page.is_disabled("#prev") and page.evaluate(
        "document.documentElement.scrollWidth <= innerWidth"
    )
    assert not errors


def main():
    record = json.loads(subprocess.check_output(["node", ROOT / "tools/ldc.mjs", "reunion"]))
    assert record["sources"] == [0, 2] and [r[-1][7] for r in record["paths"]] == [77, 76]
    folded = json.loads(subprocess.check_output(["node", ROOT / "tools/ldc.mjs", "folded"]))
    assert sha256((DOCS / "player/level-folded.png").read_bytes()).hexdigest() == folded["imageSHA256"]
    with served() as base, sync_playwright() as driver:
        browser = driver.chromium.launch()
        for width in (1280, 375, 320):
            page = browser.new_page(
                viewport={"width": width, "height": 850}, reduced_motion="reduce"
            )
            inspect(page, base, record)
            inspect_folded(page, base, folded)
            page.close()
        browser.close()
    print(
        "Verified both occupied paths, the folded chart, Ada’s four payments, bookmarks and download at 1280, 375 and 320 pixels."
    )


if __name__ == "__main__":
    main()
