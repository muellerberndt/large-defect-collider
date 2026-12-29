"""Authenticate the original 21-record OpenWave manifest inside a later release."""
from hashlib import sha256

ORIGINAL_RECORDS = 21
ORIGINAL_SHA256 = "bd6863c842dc91f1f90387a64adaafcb8a4fd0c69a4e066ca4a2469ce6676bbb"


def original_manifest(directory):
    lines = (directory / "MANIFEST.sha256").read_bytes().splitlines(keepends=True)
    # Later releases place extra receipts before and after the original block.
    for start in range(len(lines) - ORIGINAL_RECORDS + 1):
        original = b"".join(lines[start:start + ORIGINAL_RECORDS])
        if sha256(original).hexdigest() == ORIGINAL_SHA256:
            return original
    raise ValueError("Missing the complete original record manifest from RER 1e1aeb2340")
