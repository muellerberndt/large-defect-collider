"""Independent C-first enumeration using the raw neighbour and charge-change records."""

from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
from struct import iter_unpack, pack, unpack_from
import sys

from audit_sources import MANIFEST, N, WEB, WIDTHS, check, digest


def verify(run, window, marker):
    start, size = window["first_row"], window["rows"]
    check((start, size) == (marker["first_row"], 65536), "window")
    raw = {}
    for name, width in WIDTHS.items():
        with (run / "material" / name).open("rb") as src:
            src.seek(start * width)
            buf = src.read(size * width)
        check(
            sha256(buf).hexdigest()
            == window["input_sha256"][name]
            == marker["input_sha256"][name],
            name,
        )
        raw[name] = buf

    def record(name, i):
        w = WIDTHS[name]
        return raw[name][i * w : (i + 1) * w]

    m = [record("rows.u8", i) for i in range(size)]
    core = set(i for i, flag in enumerate(raw["core-mask.u8"]) if flag == 1)
    electric = list(iter_unpack("8b", raw["electric.i8"]))

    def addr(i):
        return unpack_from("<Q", raw["keys.u64"], 8 * i)[0]

    def peer(i, s):
        return unpack_from("<I", raw["neighbors.u32"], 12 * i + 4 * s)[0] - start

    def slot(i, j):
        return next(s for s in range(3) if peer(i, s) == j)

    def quiet(i):
        return [peer(i, s) for s in range(3) if m[i][4 + s] < 16 and peer(i, s) in core]

    # Identify witnesses from loads and local decisions, without the stored class.
    singles = sorted(
        i for i in core if m[i][:2] == b"\1\1" and all(x >> 4 != 1 for x in m[i][4:7])
    )
    held = set(singles)
    q = {i: electric[i][5] for i in singles}
    shifted = {i: q[singles[k - 1]] for k, i in enumerate(singles)}
    for a in core:
        for s in range(3):
            if m[a][4 + s] >> 4 == 1:
                shifted[a] = q[a] = electric[a][5] + electric[a][s]
    paths = []
    for c in singles:
        for b in quiet(c):
            if b not in held:
                continue
            for a in quiet(b):
                if a in held or a not in q:
                    continue
                for s in range(3):
                    if m[a][4 + s] >> 4 != 1:
                        continue
                    h = peer(a, s)
                    if h not in core:
                        continue
                    path = (h, a, b, c)
                    check(len(set(path)) == 4, "distinct homes")
                    paths.append(path)
                    paths.extend(
                        path + (d,) for d in quiet(c) if d in held and d not in path
                    )

    def order(path):
        return (path[1], *(slot(i, j) for i, j in zip(path[1:], path[2:])))

    paths.sort(key=order)
    traces = sha256()
    first = {}
    for path in paths:
        charges = [q[i] for i in path]
        check(all(q[i] == electric[i][6] for i in path), "initial plus write")
        check(charges[0] + charges[1] == -3, "pair conservation")
        traces.update(
            pack(
                "<" + "i" * (2 * len(path)),
                len(path),
                *(i + start for i in path),
                *charges[1:]
            )
        )
        if len(path) == 5:
            name = "positive" if sum(charges[2:]) == 3 else "triple_blank"
        elif sum(charges[2:]) != 2:
            name = "pair_blank"
        else:
            name = "upper" if charges[1] == 0 else "lower"
        first.setdefault(name, path)
    check(traces.hexdigest() == window["paths_sha256"], "all paths")
    for key, labels in (("observed", q), ("rotated", shifted)):
        p = window[key]
        counts = Counter(tuple(labels[i] for i in path[1:]) for path in paths)
        check(
            counts == {tuple(x["charges"]): x["count"] for x in p["patterns"]},
            "pattern counts",
        )
        small = [x for x in paths if len(x) == 4]
        check(
            (len(small), len(paths) - len(small)) == (p["paths"], p["extensions"]),
            "coverage",
        )
        check(
            sum(
                labels[a] + labels[b] + labels[c] == -1 and labels[b] + labels[c] == 2
                for h, a, b, c in small
            )
            == p["lower"],
            "lower",
        )
        check(
            sum(labels[a] + labels[b] + labels[c] == 2 for h, a, b, c in small)
            == p["upper"],
            "upper",
        )
        check(
            sum(sum(labels[j] for j in path[2:]) == 3 for path in paths)
            == p["positive"],
            "unit",
        )
    for name, path in first.items():
        w = window["first"][name]
        check(w["charges_HABC_D"] == [q[i] for i in path], "witness charges")
        for (i, j), link in zip(zip(path, path[1:]), w["contacts"], strict=True):
            s, t = slot(i, j), slot(j, i)
            check(
                link["rows"] == [start + i, start + j]
                and link["slots"] == [s, t]
                and link["offsets"] == [addr(i), addr(j)],
                "contact",
            )
            for x, u, v in ((i, s, t), (j, t, s)):
                check(
                    record("reverse.u8", x)[u] == v
                    and m[x][4 + u] >> 4 == link["decision"]
                    and unpack_from("<H", m[x], 8 + 2 * u)[0] == link["rank"],
                    "local record",
                )
            check(
                link["ports"] == [record("ports.u8", i)[s], record("ports.u8", j)[t]]
                and link["primary"] == [electric[i][s], electric[j][t]],
                "meters",
            )
            check(
                sha256(
                    b"".join(record(f, x) for f in WIDTHS for x in (i, j))
                ).hexdigest()
                == link["source_sha256"],
                "contact digest",
            )
    print(
        "Checked window",
        start,
        "from C back to both ends of the repair,",
        len(paths),
        "paths",
    )


if __name__ == "__main__":
    run = Path(sys.argv[1])
    data = json.loads(Path(sys.argv[2]).read_bytes())
    check(
        digest(run / "manifest.json") == MANIFEST == data["manifest_sha256"], "manifest"
    )
    check(data["markers_sha256"] == digest(WEB / "markers.json"), "marker receipt")
    markers = json.loads((WEB / "markers.json").read_bytes())
    check([w["first_row"] for w in data["windows"]] == [0, N - 65536], "domain")
    for window, marker in zip(data["windows"], markers["windows"], strict=True):
        verify(run, window, marker)
