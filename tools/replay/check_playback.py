"""Run the actual player from opening to Replay, with single and double slashes."""

from check_paths import Local, Thread, ThreadingHTTPServer, sync_playwright
from contextlib import ExitStack
import sys


def check(browser, root, width, restrict=False):
    page = browser.new_page(viewport={"width": width, "height": 900})
    page.set_default_timeout(18000)
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    if restrict:
        page.add_init_script(
            """history.replaceState=()=>{throw new DOMException('History restricted','SecurityError')};"""
        )
    page.goto(root + "//?run=spindle-L2-6093")
    page.locator("#run-info a").first.wait_for()
    button = page.locator("#play")
    slider = page.locator("#slider")
    assert not errors and page.locator("#alert").is_hidden(), errors
    if not restrict:
        assert page.url == root + "/?run=spindle-L2-6093"
    for view in ("loads", "records", "continuum", "tracks"):
        page.locator(f"[data-view={view}]").click()
        end = int(slider.get_attribute("max"))
        first = int(slider.get_attribute("min"))
        slider.fill(str(first))
        page.select_option("#speed", "8")
        assert button.inner_text() == "Play"
        button.click()
        page.wait_for_function(
            "start=>+document.getElementById('slider').value>start", arg=first
        )
        page.wait_for_function(
            "()=>document.getElementById('play').textContent==='Replay'"
        )
        assert int(slider.input_value()) == end
        if not restrict:
            assert "t=" + str(end) in page.url
        page.select_option("#speed", "1")
        button.click()
        page.wait_for_function(
            "start=>+document.getElementById('slider').value>start", arg=first
        )
        if button.inner_text() == "Pause":
            button.click()
            pos = int(slider.input_value())
            assert first < pos < end and button.inner_text() == "Play"
            page.evaluate(
                "()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))"
            )
            assert int(slider.input_value()) == pos
        assert page.locator("#alert").is_hidden() and not errors, errors
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        print(width, view, first, end, "passed", flush=True)
    page.close()


if __name__ == "__main__":
    with ExitStack() as context:
        if len(sys.argv) > 1:
            base = sys.argv[1].rstrip("/")
        else:
            server = context.enter_context(ThreadingHTTPServer(("127.0.0.1", 0), Local))
            Thread(target=server.serve_forever, daemon=True).start()
            context.callback(server.shutdown)
            base = f"http://127.0.0.1:{server.server_port}"
        browser = context.enter_context(sync_playwright()).chromium.launch()
        context.callback(browser.close)
        check(browser, base, 1280)
        check(browser, base, 320)
        check(browser, base, 390, restrict=True)
