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
        lambda route: route.continue_()
        if route.request.url.startswith(base)
        else route.abort(),
    )
    root = page.locator(".vp")

    def fits():
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (
            page.url,
            width,
            page.evaluate("document.documentElement.scrollWidth"),
        )

    def visit(name, suffix=""):
        page.goto(
            base + name + ".html?law=reciprocal_seam_v4" + suffix,
            wait_until="domcontentloaded",
        )
        root.locator(".vp-footer").wait_for(state="attached")
        page.wait_for_load_state("load")
        assert root.is_visible()
        assert len(page.locator("h1:visible").all()) == 1
        assert root.locator(".vp-nav a[aria-current=page]").count() == 1
        assert root.locator(".vp-nav a[href*='law=reciprocal_seam_v4']").count() == 6
        fits()
        print(width, name, root.locator("h1").inner_text(), flush=True)

    visit("standard-model")
    rows = root.locator(".vp-register tbody tr")
    assert rows.count() == 30
    root.locator(".vp-rubric summary").click()
    fits()
    data = root.locator(".vp-download").evaluate(
        "async a=>await (await fetch(a.href)).json()"
    )
    assert len(data["groups"]) == 13 and len(data["trials"]) == 39
    assert sum(len(g["particles"]) for g in data["groups"]) == 30
    assert len(data["omission"]) == len(data["designs"]) == 4
    assert sum(t["reference"] is not None for t in data["trials"]) == 11
    assert "3/5" in root.locator("#v4-electron").inner_text()
    assert "3/5" in root.locator("#v4-anti-down").inner_text()
    for particle in ("photon", "electron-neutrino"):
        assert "2/5" in root.locator("#v4-" + particle).inner_text()
    for name, n in [("Leptons", 12), ("Quarks", 12), ("Bosons", 6), ("All", 30)]:
        root.get_by_role("button", name=name, exact=True).click()
        assert rows.count() == n
    root.locator("input").fill("positron")
    assert rows.count() == 1
    root.locator("input").fill("nonsense")
    assert rows.count() == 0
    root.locator("input").fill("")
    root.locator("select").select_option("name")
    assert rows.count() == 30

    visit("particle-guide", "#charged-leptons")
    for g in data["groups"]:
        root.locator('.vp-chapters nav a[href="#' + g["id"] + '"]').click()
        expect(root.locator("article h2")).to_have_text(g["name"])
        fits()

    for family, count in [("leptons", 12), ("quarks", 12), ("bosons", 6)]:
        visit("particles-" + family)
        assert rows.count() == count
        for exp in root.locator(".experiment summary").all():
            exp.click()
            fits()
        if family == "leptons":
            assert "87.10%" in root.inner_text()
            assert "1358976341" in root.inner_text()
    for family, test, result in [
        ("leptons", "equal-charge", "71.61"),
        ("quarks", "fractional-probe", "1,182"),
        ("quarks", "reference-bank", "13.65"),
        ("bosons", "delayed-field", "e/81"),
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
    visit("reciprocal-seam-particle-catalogue", "&home=1358976341")
    assert root.locator(".experiment").count() == 39
    assert root.locator("#v4-home-1358976341").evaluate("x=>x.open")
    assert root.locator(".experiment a[href*='detector=occupied']").count() == 39
    assert (
        root.locator(
            ".experiment a[href*='catalogue.html?law=reciprocal_seam_v4&home=']"
        ).count()
        == 39
    )
    assert "12,501,370" in root.inner_text()
    root.locator("select").select_option("3")
    assert root.locator(".experiment").count() == 20
    root.locator("select").select_option("0")
    assert root.locator(".experiment").count() == 19
    root.locator("input").fill("1358976343")
    assert root.locator(".experiment").count() == 1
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
