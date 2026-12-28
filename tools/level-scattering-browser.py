"""Read all 20 private scattering pages in the player: both scientists' reports on both openings,
the controls, the pooled catalogue, all 40 boundary triples with both probes, the bookmarks and
the download, at three widths. Every request stays on the local server of docs/."""

from argparse import ArgumentParser
from base64 import b64decode
import json

from playwright.sync_api import sync_playwright

from browser_site import ROOT, fits, served

READY = "(b => b !== null && b.getAttribute('href') !== '#')(document.querySelector('#bookmark'))"


def actual(page):
    words = b64decode(page["words"])
    readings = []
    for begin, end in page["markerWindows"]:
        a, b = begin - page["versionAtStart"], end - page["versionAtStart"]
        i = next(i for i in range(a, b) if words[i] & 7 == page["directIntakeCode"])
        j = next(j for j in range(a, b) if words[j] & 7 == page["directIssueCode"])
        inc = sum((w & 7) >= 3 for w in words[: i + 1])
        carried = page["carriedPeerCredit"][inc - 1]
        readings.append(
            (
                page["versionAtStart"] + i + 1,
                page["creditAtStart"] + inc,
                carried - int(j < i),
            )
        )
    return readings


def watch(page, base):
    """Collect page errors, console errors and any request that leaves the local server."""
    errors, outside = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))

    def guard(route):
        if route.request.url.startswith(base):
            route.continue_()
        else:
            outside.append(route.request.url)
            route.abort()

    page.route("**/*", guard)
    return errors, outside


def check_boundary_probe(page, evidence):
    page.get_by_role(
        "link", name="Compare three-source preparations with one later probe"
    ).click()
    assert page.locator("#boundary-memory").evaluate("e => e.open")
    for seed, bank in evidence["memory"]["openings"].items():
        page.select_option("#probe-seed", seed)
        assert "20 source triples" in page.inner_text("#probe-verdict")
        assert ", ".join(map(str, bank["outlets"])) in page.inner_text("#probe-outlets")
        assert (
            page.locator("#probe-repeat").is_disabled()
            and not page.locator("#probe-records").is_visible()
        )
        choices = sorted(bank["trials"], key=int)
        assert len(choices) == page.locator("#probe-left option").count() == 20
        for stage, button in (("first", "probe-read"), ("repeated", "probe-repeat")):
            page.locator("#" + button).click()
            for i, mask in enumerate(choices):
                other = choices[(i + 9) % len(choices)]
                page.select_option("#probe-left", mask)
                page.select_option("#probe-right", other)
                expected = []
                cells = page.locator("#probe-tickets tr").all_text_contents()
                for key in (mask, other):
                    expected.append(
                        ", ".join(
                            str(u) for u in range(32, 38) if int(key) & (1 << (u - 32))
                        )
                    )
                assert "A (" + expected[0] + ") and B (" + expected[
                    1
                ] + ")" in page.inner_text("#probe-verdict")
                for j, u in enumerate(range(32, 38)):
                    text = str(u)
                    for key in (mask, other):
                        station, side, credit, target = bank["trials"][key][stage][j]
                        assert station == u
                        text += f"Side {side} → {target if target != bank['sink'] else 'collection'}Credit {credit:,}"
                    assert text == cells[j]
            assert fits(page), page.evaluate(
                """() => [...document.querySelectorAll('body *')]
                .filter(e => e.getBoundingClientRect().right > innerWidth + 1)
                .map(e => [innerWidth, e.tagName, e.id, e.className, e.getBoundingClientRect().right]).slice(-15)"""
            )
        page.select_option("#probe-right", choices[-1])
        page.select_option("#probe-left", choices[-1])
        assert "All six sides repeat" in page.inner_text("#probe-verdict")
        page.locator("#probe-reset").click()
        assert not page.locator("#probe-records").is_visible()


def check(p, base):
    errors, outside = watch(p, base)
    p.goto(base + "experiments.html")
    p.click('a[href="./?view=scattering"]')
    p.wait_for_function(READY)
    assert p.url == base + "?view=scattering"
    evidence = json.loads(
        (ROOT / "docs/player/level-scattering-data.js")
        .read_text()
        .removeprefix("const scatterEvidence = ")
        .removesuffix(";\n")
    )
    for tag, trial in evidence["cases"].items():
        seed, arm = tag.split("/")
        for u in ("0", "11"):
            p.select_option("#seed", seed)
            p.select_option("#trial", arm)
            p.select_option("#reader", u)
            # A real user may return to the current selection, which keeps the old position.
            if p.locator("#back").is_enabled():
                p.goto(base + f"?view=scattering&seed={seed}&trial={arm}&reader={u}")
                p.wait_for_function(READY)
            assert p.inner_text("#summary") == "0 of 6 outlet reports complete."
            p.locator("#next").click()
            marks = actual(trial["pages"][u])
            assert p.inner_text("#credit") == f"{marks[1][1]:,}"
            assert f"Local book entry {marks[1][0]:,}" in p.inner_text("#entry")
            assert f"advance {marks[1][2] - marks[0][2]}" in p.inner_text("#bit")
            p.locator("#back").click()
            assert p.locator("#back").is_disabled()
            p.locator("#finish").click()
            assert (
                p.locator("#finish").is_disabled()
                and p.inner_text("#credit") == f"{marks[-1][1]:,}"
            )
            reported = p.locator("#reports tr").all_text_contents()
            bench = trial["bench"]
            if arm == "orbit":
                assert reported == [
                    f"{32 + i}{r[0]:,}NoNo" for i, r in enumerate(bench)
                ]
            else:
                expected = list(bench)
                if arm == "changed":
                    expected[0] ^= 1
                assert reported == [f"{32 + i}{r}" for i, r in enumerate(expected)]
            p.locator("#confirm").click()
            ack = actual(trial["confirmations"][u])
            j = 8 if u == "0" else 4
            assert (
                f"own credit {ack[j][1]:,}, book entry {ack[j][0]:,}"
                in p.inner_text("#ack-reading")
            )
            code = (
                9
                if arm == "orbit"
                else (
                    6
                    if expected == [1] * 6
                    else (
                        7
                        if max(expected) > 1
                        else expected.index(0)
                        if expected.count(0) == 1
                        else 8
                    )
                )
            )
            assert f"sent code {code} ·" in p.inner_text("#ack-reading")
            bookmark = p.locator("#bookmark").get_attribute("href")
            assert bookmark.startswith(base + "?view=scattering&")
            p.goto(bookmark)
            p.wait_for_function(READY)
            assert (
                p.locator("#finish").is_disabled()
                and p.inner_text("#credit") == f"{marks[-1][1]:,}"
            )
    p.locator("#bench summary").click()
    assert "3,572" in p.inner_text("#bench-reading")
    p.get_by_text("Compare the isolated and two-unit experiments", exact=True).click()
    for u in range(32, 38):
        p.select_option("#single", str(u))
        assert f"Isolated grants at {u}" in p.inner_text("#single-reading")
    for peer in (33, 34, 35):
        p.select_option("#pair", str(peer))
        row = evidence["pair"][f"1559/32-{peer}"]
        assert f"{row['pairs']:,} joint trials" in p.inner_text("#pair-reading")
        assert row["independentIdenticalBosons"] in p.inner_text("#comparison")
    check_boundary_probe(p, evidence)
    with p.expect_download() as event:
        p.locator("#save").click()
    assert json.loads(event.value.path().read_text()) == evidence
    assert fits(p) and not errors and not outside, (errors, outside)


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--probe-only", action="store_true")
    args = parser.parse_args()
    with served() as base, sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in (1280, 375, 320):
            p = browser.new_page(viewport={"width": width, "height": 850}, reduced_motion="reduce")
            if args.probe_only:
                errors, outside = watch(p, base)
                p.goto(base + "?view=scattering")
                p.wait_for_function(READY)
                check_boundary_probe(p, p.evaluate("scatterEvidence"))
                assert not errors and not outside, (errors, outside)
            else:
                check(p, base)
            p.close()
        browser.close()
    print(
        "Verified the detector at all three widths."
        if args.probe_only
        else "Verified all 20 recipient pages, first and last paid stamps, controls, pooled catalogue, all 40 boundary triples and both scans, bookmarks and download at 1280/375/320 pixels."
    )
