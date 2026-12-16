"""Seek one receiver without scanning the multi-gigabyte Level 202 key file."""

import argparse
import hashlib
from pathlib import Path

import numpy as np

PAGE = 8192
SIZE = 296040529
SOURCE = "f0e2c9eb4a57bc1eeaf8e2d39535f0c630fc4bcbd63b617517f0b904e1801303"
DEST = (
    Path(__file__).resolve().parents[2] / "docs/LSS/data/reciprocal_seam_v5/pages.u32"
)


def build(source):
    h = hashlib.sha256()
    directory = []
    prior = -1
    total = 0
    with source.open("rb") as keys:
        while data := keys.read(PAGE * 8 * 128):
            h.update(data)
            row = np.frombuffer(data, "<u8")
            assert int(row[0]) > prior and np.all(row[1:] > row[:-1])
            prior = int(row[-1])
            total += len(row)
            directory.append(row[::PAGE].astype("<u4").tobytes())
    assert __debug__ and h.hexdigest() == SOURCE and total == SIZE and prior < 2**32
    return b"".join(directory)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("keys", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    data = build(args.keys)
    if args.check:
        assert DEST.read_bytes() == data
    else:
        DEST.write_bytes(data)
    print(len(data) // 4, "pages", hashlib.sha256(data).hexdigest())
