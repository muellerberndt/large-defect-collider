"""A local server of docs/ for the browser checks. The player's views need HTTP: they load
modules and workers, which a file:// page cannot."""

from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"


class Docs(SimpleHTTPRequestHandler):
    def __init__(self, *args, **opts):
        super().__init__(*args, directory=DOCS, **opts)

    def log_message(self, *args):
        pass


@contextmanager
def served():
    """Serve docs/ on a free loopback port and yield the base address."""
    with ThreadingHTTPServer(("127.0.0.1", 0), Docs) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            yield f"http://127.0.0.1:{server.server_address[1]}/"
        finally:
            server.shutdown()


def fits(page):
    """True when nothing on the page is wider than the window."""
    return page.evaluate("document.documentElement.scrollWidth <= innerWidth")
