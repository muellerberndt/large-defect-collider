"""Test the two-clock replay in the player."""

from base64 import b64decode
import json

from playwright.sync_api import sync_playwright

from browser_site import ROOT, fits, served

READY = "(b => b !== null && b.getAttribute('href') !== '#')(document.querySelector('#clock-bookmark'))"


def endpoint(reader):
    credit = reader["openCredit"]
    marks = []
    for offset, word in enumerate(b64decode(reader["words"]), start=1):
        credit += (word & 7) >= 3
        if word & 7 == reader["ticketCode"]:
            marks.append((credit, reader["openBook"] + offset, word))
    return marks


def check(page, base):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on(
        "console",
        lambda message: message.type == "error" and errors.append(message.text),
    )
    page.goto(base + "experiments.html")
    page.click('a[href="./?view=clocks"]')
    page.wait_for_function(READY)
    data = json.loads(
        (ROOT / "docs/player/level-clocks-data.js")
        .read_text()
        .removeprefix("const levelClockEvidence = ")
        .removesuffix(";\n")
    )
    assert page.url == base + "?view=clocks"
    page.locator("summary").click()
    assert page.locator("#clock-digest").inner_text() == data["archive"]
    selected = []
    for trial in data["cases"]:
        page.select_option("#clock-source", str(trial["source"]))
        page.select_option("#clock-seed", str(trial["seed"]))
        for u in (31, 28):
            key = str(u)
            c = trial["readers"][key]["clock"]
            assert (
                f"{c['centralMismatches']:,} mismatches in {c['centralComparisons']:,}"
                in page.inner_text("#control-" + key)
            )
            assert (
                f"{c['rivalMismatches']:,} of {c['rivalComparisons']:,}"
                in page.inner_text("#control-" + key)
            )
            cut = page.inner_text("#cut-" + key)
            if trial["seed"] == 1541 and u == 28:
                assert f"1 receipt of the {c['prediction']:,}" in cut
            else:
                assert "No local entry was causally reachable" in cut
        assert f"final payment to {trial['sourceLast']['payee']} " in page.inner_text(
            "#clock-departure"
        )
        marks = {u: endpoint(trial["readers"][str(u)]) for u in (31, 28)}
        for i in [1, trial["tickets"], *trial["enrolled"]]:
            if i in trial["enrolled"]:
                page.get_by_role("button", name=f"Inspect ticket {i:,}").click()
            else:
                page.locator("#ticket-input").fill(str(i))
                page.locator("#ticket-input").press("Tab")
            assert page.input_value("#ticket-input") == str(i)
            assert page.locator("#ticket-prev").is_disabled() == (i == 1)
            assert page.locator("#ticket-next").is_disabled() == (i == trial["tickets"])
            for u in (31, 28):
                credit, entry, word = marks[u][i - 1]
                assert page.inner_text(f"#tick-{u}") == f"Credit {credit:,}"
                assert f"Book entry {entry:,} · byte {word} ·" in page.inner_text(
                    f"#entry-{u}"
                )
            if i == trial["enrolled"][0]:
                selected.append(tuple(marks[u][i - 1][0] for u in (31, 28)))
        page.locator("#ticket-prev").click()
        page.locator("#ticket-next").click()
        assert page.input_value("#ticket-input") == str(trial["enrolled"][-1])
    assert selected == [(25276, 23478), (21047, 22444), (25277, 23476), (21047, 22445)]
    url = page.locator("#clock-bookmark").get_attribute("href")
    page.goto(url)
    page.wait_for_function(READY)
    assert (
        page.input_value("#clock-source") == "2"
        and page.input_value("#clock-seed") == "1542"
    )
    assert page.input_value("#ticket-input") == "9787"
    with page.expect_download() as event:
        page.locator("#clock-save").click()
    assert json.loads(event.value.path().read_text()) == data
    assert fits(page)
    page.get_by_role("link", name="The fifth observer’s book").click()
    page.wait_for_function("(b => b !== null && b.getAttribute('href') !== '#')(document.querySelector('#bookmark'))")
    assert page.url == base + "?view=volume"
    page.get_by_role("link", name="Two clocks on one payment").click()
    page.wait_for_function(READY)
    assert page.url == base + "?view=clocks" and not errors, errors


if __name__ == "__main__":
    with served() as base, sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in (1280, 375, 320):
            page = browser.new_page(viewport={"width": width, "height": 900}, reduced_motion="reduce")
            check(page, base)
            page.close()
        browser.close()
    print(
        "Verified 4 single-grant arms, enrolled and endpoint tickets, both causal cuts, controls, bookmarks and downloads at widths 1280, 375 and 320."
    )
