"""Check the paid flight replay in the player, opened from the experiment list at its section,
with every request kept on the local server of docs/."""

from playwright.sync_api import sync_playwright

from browser_site import fits, served

READY = "(b => b !== null && b.getAttribute('href') !== '#')(document.querySelector('#bookmark'))"


def check(page, base):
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
    page.goto(base + "experiments.html")
    page.click('a[href="./?view=scattering#tree-flight"]')
    page.wait_for_function(READY)
    assert page.url == base + "?view=scattering#tree-flight"
    assert page.locator("#tree-flight").evaluate("(s) => s.open")
    assert page.evaluate(
        "(r => r.top < innerHeight && r.bottom > 0)(document.getElementById('tree-flight').getBoundingClientRect())"
    ), "the section named in the address is in view"
    data = page.evaluate("treeFlightEvidence")
    for seed, arm in data["arms"].items():
        page.select_option("#tree-opening", seed)
        assert page.locator("#tree-back").is_disabled()
        path = [21]
        for leg in arm["legs"]:
            page.click("#tree-next")
            assert (
                f"own credit {leg['ownCredit']:,}, book entry {leg['entry']:,}"
                in page.inner_text("#tree-payment")
            )
            if leg["recipient"] == 40:
                assert "Collection" in page.inner_text("#tree-receipt")
            else:
                assert (
                    f"own credit {leg['receiptCredit']:,}, book entry {leg['receiptEntry']:,}"
                    in page.inner_text("#tree-receipt")
                )
            v = leg["recipient"]
            if v in path:
                path = path[: path.index(v) + 1]
                assert "removed" in page.inner_text("#tree-loop")
            else:
                path.append(v)
            label = " → ".join(str(x) if x != 40 else "40 (collection)" for x in path)
            assert label == page.inner_text("#tree-survivors")
        assert (
            page.locator("#tree-next").is_disabled()
            and page.locator("#tree-last").is_visible()
        )
        for issue in arm["lastIssues"]:
            assert f"own credit {issue['ownCredit']:,}" in page.inner_text(
                "#tree-issues"
            )
        assert (
            "unequal constant periods"
            if arm["clocks"]["admitsTwoRates"]
            else "No fixed pair of periods"
        ) in page.inner_text("#tree-clock-result")
        assert str(arm["clocks"]["scan21Credit"] - 1) in page.inner_text("#tree-ticks")
        page.click("#tree-back")
        assert not page.locator("#tree-last").is_visible()
        page.click("#tree-finish")
        assert page.locator("#tree-last").is_visible()
        page.click("#tree-reset")
        assert (
            page.inner_text("#tree-survivors") == "21"
            and page.locator("#tree-back").is_disabled()
        )
    page.click("#tree-literal > summary")
    assert "1,555,200" in page.inner_text("#tree-literal-exposure")
    assert all(
        n in page.inner_text("#tree-literal-counts")
        for n in [
            "457,764",
            "165,756",
            "348,960",
            "38147/129600",
            "13813/129600",
            "727/3240",
        ]
    )
    page.click("#tree-model > summary")
    assert "38" in page.inner_text(
        "#tree-forecast"
    ) and "38147/129600" in page.inner_text("#tree-forecast")
    assert "627 of 2,048" in page.inner_text(
        "#tree-samples"
    ) and "609 of 2,048" in page.inner_text("#tree-samples")
    assert "457,764 hits in 1,555,200" in page.inner_text("#tree-orbit")
    assert "635 and 625" in page.inner_text("#tree-control")
    assert fits(page)
    page.click("#tree-flight > summary")
    page.click('a[href="#tree-flight"]')
    assert page.locator("#tree-flight").evaluate("(s) => s.open")
    assert not errors and not outside, (errors, outside)


if __name__ == "__main__":
    with served() as base, sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in (1280, 375, 320):
            context = browser.new_context(
                viewport={"width": width, "height": 900}, reduced_motion="reduce"
            )
            check(context.new_page(), base)
            context.close()
        browser.close()
    print(
        "Verified both paid flights, loop erasure, controls and forecasts at 1280, 375 and 320 pixels, with no request outside the local server."
    )
