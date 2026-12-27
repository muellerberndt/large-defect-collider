"""Check every native meeting window of the occupation view at three widths."""

import json

from playwright.sync_api import sync_playwright

from browser_site import ROOT, served

PACK = (ROOT / "docs/player/level-occupation-data.js").read_text()
REF = json.loads(PACK.removeprefix("const meetingRecords = ").removesuffix(";\n"))


def check(page, base):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base + "experiments.html")
    page.locator('a[href="./?view=occupation"]').click()
    page.locator("#sequence button").first.wait_for()
    assert "view=occupation" in page.url
    for panel in REF["panels"]:
        page.select_option("#background", str(panel["A"]))
        for arm in ["both", "donor", "payee"]:
            row = panel["trials"][arm]
            page.select_option("#arm", arm)
            for i, e in enumerate(row["contacts"]):
                page.locator("#sequence button").nth(i).click()
                assert page.inner_text("#balance") == str(e["stock"] - 1) + (
                    " unit available" if e["stock"] == 2 else " units available"
                )
                assert (
                    page.inner_text("#own")
                    == f"1230 records credit {e['credit']} at version {e['localVersion']}."
                )
                suffix = (
                    f"{e['sender']} issues at credit {e['issueCredit']}, version {e['issueVersion']}."
                    if e["recipient"] == 1230
                    else f"{e['recipient']} receives at credit {e['receiptCredit']}, version {e['receiptVersion']}."
                )
                assert page.inner_text("#peer") == suffix
                assert page.locator("#models").is_visible() == (arm == "both")
            assert page.locator("#next").is_disabled()
            page.locator("#prev").click()
            assert page.locator("#step").inner_text() == "Contact 3 of 4"
            page.locator("#next").click()
            assert "675 · 676 · 675" in page.inner_text("#totals")
            if arm == "both":
                old = page.inner_text("#own")
                for setting in ["firstArrival", "switched"]:
                    page.select_option("#assignment", setting)
                    li = page.locator("#routes li").all_text_contents()
                    for line, (source, r) in zip(
                        li, panel[setting].items(), strict=True
                    ):
                        a, b, c = r["exit"]
                        assert (
                            line
                            == f"Source {source} → exit at {a}, side {b}, payment #{c}"
                        )
                    assert page.inner_text("#own") == old
    page.locator("#geometry summary").click()
    for d in [1, 2, 3]:
        page.select_option("#dimension", str(d))
        assert page.inner_text("#chart").startswith(
            f"{d}+1D · 4,054 events · 16,430,862"
        )
        witness = next(
            c
            for c in REF["chart"]["trials"]
            if c["spatialDimension"] == d and c["positionScale"] == 100
        )
        positions = page.locator("#positions li").all_text_contents()
        for text, point in zip(positions, witness["outerPositions"], strict=True):
            assert text.endswith(
                "(" + ", ".join(f"{v / 10000:g}" for v in point[1 : 1 + d]) + ")"
            )
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert page.locator(".map,.readout").evaluate_all(
        "xs=>xs.every(x=>x.scrollWidth<=x.clientWidth)"
    )
    mark = page.locator("#bookmark").get_attribute("href")
    page.goto(mark)
    page.locator("#sequence button").first.wait_for()
    assert (
        page.input_value("#background") == "1"
        and page.input_value("#arm") == "payee"
        and page.inner_text("#step") == "Contact 4 of 4"
    )
    with page.expect_download() as received:
        page.click("#download")
    assert json.loads(received.value.path().read_bytes()) == REF
    page.locator('a[href="./?view=donor"]').click()
    page.locator("#events tr").first.wait_for()
    page.locator('a[href="./?view=occupation"]').click()
    page.locator("#sequence button").first.wait_for()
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
        "Verified six native trials, alternative exits, geometry, download and view links at three widths."
    )
