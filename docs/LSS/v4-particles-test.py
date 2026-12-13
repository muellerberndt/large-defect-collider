"""Serve the docs on loopback and test all six particle views using local Chromium."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):
            # Chromium cancels image requests when navigating between views.
            pass

    def log_message(self, *_args):
        pass


def run(browser, base, width):
    page = browser.new_page(viewport={"width": width, "height": 950})
    page.set_default_timeout(7000)
    errors = []
    page.on("pageerror", lambda ex: errors.append(str(ex)))
    page.route(
        "**/*",
        lambda route: (
            route.continue_() if route.request.url.startswith(base) else route.abort()
        ),
    )
    root = page.locator('#law-main[data-law="reciprocal_seam_v4"]')

    def fits():
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (
            page.url,
            width,
            page.evaluate("document.documentElement.scrollWidth"),
        )

    def visit(name, suffix=""):
        page.goto(
            base + "v4/" + name + ".html" + suffix,
            wait_until="domcontentloaded",
        )
        root.wait_for(state="attached")
        page.wait_for_load_state("load")
        assert root.is_visible()
        assert len(page.locator("h1:visible").all()) == 1
        assert page.locator(".mast nav a[aria-current]").count() == 1
        assert (
            page.locator(
                '.mast [data-law="reciprocal_seam_v4"][aria-current="true"]'
            ).count()
            == 1
        )
        fits()
        print(width, name, root.locator("h1").inner_text(), flush=True)

    visit("standard-model")
    rows = root.locator("#guess-table .map-entry:visible")
    assert rows.count() == 30
    root.locator("#score-guide summary").click()
    fits()
    root.locator("[data-v4-register][href]").wait_for()
    data = root.locator("[data-v4-register]").evaluate(
        "async a=>await (await fetch(a.href)).json()"
    )
    assert len(data["groups"]) == 13 and len(data["trials"]) == 39
    assert sum(len(g["particles"]) for g in data["groups"]) == 30
    assert len(data["omission"]) == len(data["designs"]) == 4
    assert sum(t["reference"] is not None for t in data["trials"]) == 11
    assert "3/5" in root.locator("#electron").inner_text()
    assert "3/5" in root.locator("#anti-down").inner_text()
    for particle in ("photon", "electron-neutrino"):
        assert "2/5" in root.locator("#" + particle).inner_text()
    for group in data["groups"]:
        result = next(x for x in data["standings"] if x["id"] == group["id"])
        for entry in group["particles"]:
            expect(root.locator("#" + entry["id"] + " .vibe b")).to_have_text(
                f"{result['score']}/5"
            )
    assert data["regions"]["windows"][1]["observed"]["lower"] == 794
    assert root.locator('.map-entry[data-vibe="1"]').count() == 12
    for name, n in [("Leptons", 12), ("Quarks", 12), ("Bosons", 6), ("All", 30)]:
        root.locator("#map-filters button", has_text=name).click()
        assert rows.count() == n
    root.locator("#map-search").fill("positron")
    assert rows.count() == 1
    root.locator("#map-search").fill("nonsense")
    assert rows.count() == 0
    root.locator("#map-search").fill("")
    root.locator("#map-sort").select_option("name")
    assert rows.count() == 30

    visit("particle-guide", "#charged-leptons")
    for g in data["groups"]:
        if not root.locator("#chapters").evaluate("x => x.open"):
            root.locator("#chapters summary").click()
        root.locator('#chapters nav a[href="#' + g["id"] + '"]').click()
        expect(root.locator(".group-guide:visible h2")).to_have_text(g["name"])
        if g["family"] == "Bosons":
            target = root.locator(".group-guide:visible .sources a").first
            assert target.get_attribute("href").endswith("#v4-" + g["experiment"])
        fits()

    for family, count in [("leptons", 12), ("quarks", 12), ("bosons", 6)]:
        visit("particles-" + family)
        assert root.locator(".candidate-table tbody tr").count() == sum(
            g["family"].lower() == family for g in data["groups"]
        )
        assert (
            sum(
                int(x.get_attribute("data-targets"))
                for x in root.locator(".candidate-table tbody tr").all()
            )
            == count
        )
        for exp in root.locator(".experiment summary").all():
            exp.click()
            fits()
        if family == "leptons":
            root.locator("[data-example] .v4-route").first.wait_for(state="attached")
            assert "87.10%" in root.inner_text()
            assert "1358976341" in root.inner_text()
    for family, test, result in [
        ("leptons", "positive-region", "3,788"),
        ("quarks", "regional-charges", "4,997"),
        ("quarks", "quiet-energy", "π/4"),
        ("leptons", "equal-charge", "71.61"),
        ("quarks", "fractional-probe", "1,182"),
        ("quarks", "reference-bank", "13.65"),
        ("bosons", "delayed-field", "e/81"),
        ("bosons", "photon-modes", "11e/243"),
        ("bosons", "colour-transfer", "eight"),
        ("bosons", "marked-bond", "0.618034"),
        ("bosons", "weak-pair", "99.72%"),
        ("bosons", "weak-survey", "6,318"),
        ("bosons", "neutral-regions", "249,913"),
        ("bosons", "quiet-bridges", "25.36%"),
    ]:
        visit("particles-" + family, "#v4-" + test)
        assert result in root.locator("#v4-" + test + "[open]").inner_text()
    visit("particles-leptons", "#v4-probe")
    assert root.locator("#v4-probe a[href*='offset=']").count() == 2
    visit("particles-bosons", "#v4-remote-field")
    assert root.locator("#v4-remote-field").evaluate("x => x.open")
    assert "offset=1358954566&slot=2" in root.locator(
        "#v4-remote-field a[href*='offset=']"
    ).first.get_attribute("href")
    assert "818" in root.locator("#v4-remote-field").inner_text()
    visit("particles-quarks", "#v4-single-transfer")
    assert "1,239" in root.locator("#v4-single-transfer").inner_text()
    visit("reciprocal-seam-particle-catalogue", "?home=1358976341")
    root.locator("#source-list .experiment").first.wait_for(state="attached")
    assert root.locator(".experiment").count() == 39
    assert root.locator("#home-1358976341").evaluate("x=>x.open")
    assert root.locator(".experiment a[href*='detector=occupied']").count() == 39
    assert (
        root.locator(
            ".experiment .experiment-links a[href*='catalogue.html?offset=']"
        ).count()
        == 39
    )
    assert "12,498,174" in root.locator("#coverage").inner_text()
    assert data["census"]["strict_pairs"] == 12501370
    assert root.locator("a[download][href$='regions.json']").count() == 1
    root.locator("#source-filter").select_option("3")
    assert root.locator(".experiment").count() == 20
    root.locator("#source-filter").select_option("0")
    assert root.locator(".experiment").count() == 19
    root.locator("#source-search").fill("1358976343")
    assert root.locator(".experiment").count() == 1
    page.goto(base + "v4/catalogue.html#species")
    listing = page.locator('#reading-body[data-ready="species"]')
    listing.wait_for()
    for row in data["standings"]:
        group = next(g for g in data["groups"] if g["id"] == row["id"])
        cells = (
            listing.locator('[role="row"]')
            .filter(has=page.get_by_text(group["name"], exact=True))
            .locator('[role="cell"]')
        )
        expect(cells.nth(2)).to_have_text(str(row["score"]) + " / 5")
    listing.locator('a[href*="#v4-regional-charges"]').click()
    page.locator("#v4-regional-charges[open]").wait_for()
    fits()
    page.goto(base + "v4/catalogue.html#bridges/14")
    panel = page.locator('#reading-body[data-ready="bridges"]')
    panel.wait_for()
    expect(panel).to_contain_text("3.28%")
    assert panel.locator("#bridge-choice option").count() == 56
    assert panel.locator('a[href*="offset="]').count() == 8
    panel.locator("summary").last.click()
    answer = panel.locator("#linked-answer")
    expect(answer).to_have_text("Consistent with pattern 14.")
    for j in range(4):
        panel.locator(f"#linked-{j}").fill("0")
    expect(answer).to_contain_text("No pattern fits")
    panel.locator("#linked-0").fill("")
    expect(answer).to_contain_text("Enter four percentages")
    fits()
    panel.locator("#bridge-choice").select_option("25")
    panel.locator("#bridge-stop").select_option("11")
    assert page.url.endswith("#bridges/25/11")
    expect(panel).to_contain_text("25.36%")
    expect(panel).to_contain_text("11.78%")
    expect(panel).to_contain_text("59.53%")
    for s in panel.locator("summary").all():
        s.click()
        fits()
    page.goto(base + "v4/catalogue.html#bridges/57")
    page.locator("#missing-reading").wait_for()
    page.goto(base + "v4/catalogue.html#bridges/14/0")
    page.locator("#missing-reading").wait_for()
    page.goto(base + "v4/catalogue.html#neutral")
    regions = page.locator('#reading-body[data-ready="neutral"]')
    expect(regions).to_contain_text("4,985")
    assert regions.locator('a[href*="offset="]').count() == 9
    regions.locator("#neutral-size").select_option("1")
    expect(regions).to_contain_text("249,610")
    regions.locator("#neutral-target").select_option("-3")
    expect(regions).to_contain_text("9,199")
    assert page.url.endswith("#neutral/1/-3")
    regions.locator("summary").click()
    fits()
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    docs = Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(Quiet, directory=str(docs))
    ) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as client:
            browser = client.chromium.launch()
            for width in (1280, 390):
                run(browser, f"http://127.0.0.1:{server.server_port}/", width)
            browser.close()
        server.shutdown()
