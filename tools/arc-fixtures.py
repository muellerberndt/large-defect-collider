"""Tables and parity fixtures for the Unison Arc kernel of the Large Defect Collider.

Run with a Python that has the requirements of the theory repository installed
(numpy 2.3.5 on macOS arm64):

    python3 tools/arc-fixtures.py tables [--ziggurat PATH] [--rer PATH]
    python3 tools/arc-fixtures.py fixtures [--rer PATH]

`tables` writes docs/arc/kernel/data/: quantities the kernel cannot recompute bit for bit
in JavaScript (LAPACK output, the complex exponential, the constants of the platform
libm that NumPy's ziggurat calls) and the tables the law reads (the ziggurat constants of
NumPy's source and the pilot template of the series meter).

`fixtures` writes fixtures/arc/: NumPy reference values that tools/verify-arc.mjs
compares with the kernel (generator states and draws, libm outputs, chart digests,
JSON formatting, zlib streams and the delivered receipts of the seven stored records).
"""

import argparse
import base64
import ctypes
import hashlib
import json
import math
import platform
import re
import struct
import os
import sys
import zlib
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
LDC = HERE.parent
DATA = LDC / "docs" / "arc" / "kernel" / "data"
FIXTURES = LDC / "fixtures" / "arc"
LEVELS = range(6)


def find_rer(arg):
    for p in [arg, os.environ.get("OPH_RER"), LDC.parent / "reverse-engineering-reality", LDC.parent / "observer-patch-holography"]:
        if p and (Path(p) / "model" / "candidate_laws" / "unison").is_dir():
            return Path(p).resolve()
    sys.exit("theory repository not found; pass --rer or set OPH_RER")


def import_law(rer):
    sys.path.insert(0, str(rer))
    from model.candidate_laws.chime import sphere
    from model.candidate_laws.unison import candidate, observer, versions
    from model.candidate_laws.unison.round_screen import geometry, law, radar, series

    return dict(
        sphere=sphere,
        candidate=candidate,
        observer=observer,
        versions=versions,
        geometry=geometry,
        law=law,
        radar=radar,
        series=series,
    )


def hexd(x):
    return struct.pack(">d", float(x)).hex()


def b64(array):
    return base64.b64encode(np.ascontiguousarray(array).tobytes()).decode()


def sha(data):
    return hashlib.sha256(data).hexdigest()


def write_module(path, header, body):
    text = "".join("// " + line + "\n" if line else "//\n" for line in header) + body
    path.write_text(text)
    print("wrote", path.relative_to(LDC), len(text), "bytes")


# --- libm constants -------------------------------------------------------------------


def libm_constants():
    """Read the constant pools of log1p and exp from the loaded libsystem_m.

    The kernel transcribes the two instruction sequences (see kernel/libm.js); the
    polynomial coefficients and tables are read here from process memory. The code
    digests identify the exact functions the transcription follows.
    """
    libm = ctypes.CDLL("/usr/lib/libSystem.B.dylib")

    def address(name):
        return ctypes.cast(getattr(libm, name), ctypes.c_void_p).value

    def u64(a):
        return struct.unpack("<Q", ctypes.string_at(a, 8))[0]

    def word(a):
        return struct.unpack("<I", ctypes.string_at(a, 4))[0]

    L = address("log1p")
    E = address("exp")
    # log1p: the table address comes from the adrp/add pair at +116/+120.
    adrp, add = word(L + 116), word(L + 120)
    if adrp & 0x9F000000 != 0x90000000 or add & 0xFF800000 != 0x91000000:
        raise SystemExit("unexpected log1p code; the transcription does not apply")
    imm = ((adrp >> 5) & 0x7FFFF) << 2 | ((adrp >> 29) & 3)
    if imm & (1 << 20):
        imm -= 1 << 21
    base = ((L + 116) & ~0xFFF) + (imm << 12) + (((add >> 10) & 0xFFF) << (12 * ((add >> 22) & 1)))
    log1p = dict(
        code_sha256=sha(ctypes.string_at(L, 464)),
        poly=["%016x" % u64(base + 8 * i) for i in range(6)],
        table=[["%016x" % u64(base + 48 + 32 * j + 8 * i) for i in range(3)] for j in range(129)],
        literals={str(k): "%016x" % u64(L + k) for k in (408, 416, 424, 432, 440, 448)},
    )
    exp = dict(
        code_sha256=sha(ctypes.string_at(E, 384)),
        literals={str(k): "%016x" % u64(E + k) for k in (280, 288, 296, 304, 320, 328, 336, 344, 352, 360, 368)},
        table=[["%016x" % u64(E + 384 + 16 * j + 8 * i) for i in range(2)] for j in range(128)],
    )
    expected = dict(
        log1p="f3e2b280683b99cb9694ce11bcc8ab96d5af0eb1848c7dfb242a14f4084aa3f6",
        exp="5d1681dd10a1e8d5171b2af54645f6aebf21a223b7d50f572367f277a1542d3f",
    )
    for name, block in (("log1p", log1p), ("exp", exp)):
        if block["code_sha256"] != expected[name]:
            raise SystemExit(f"libm {name} differs from the transcribed code; update kernel/libm.js")
    return log1p, exp


def write_libm():
    log1p, exp = libm_constants()
    body = (
        "export const SOURCE = " + json.dumps(f"/usr/lib/system/libsystem_m.dylib, Darwin {platform.release()} arm64") + ";\n"
        "export const LOG1P = " + json.dumps(log1p) + ";\n"
        "export const EXP = " + json.dumps(exp) + ";\n"
    )
    write_module(
        DATA / "libm-darwin-arm64.js",
        [
            "Constant pools of log1p and exp in the macOS arm64 libm (libsystem_m.dylib).",
            "Exported by tools/arc-fixtures.py tables from process memory of the reference Python.",
            "",
            "NumPy's ziggurat (random_standard_normal) calls this log1p in its tail and this exp",
            "in its wedge test. The tail value enters the draw, and this log1p is not correctly",
            "rounded (about 0.4% of its results differ from the nearest binary64), so neither a",
            "correctly rounded log1p nor Math.log1p reproduces NumPy. kernel/libm.js transcribes",
            "the two instruction sequences; these are their coefficients and tables, as hex",
            "binary64 patterns. code_sha256 identifies the function bytes the transcription follows.",
        ],
        body,
    )


# --- ziggurat tables from NumPy's source ---------------------------------------------------


def write_ziggurat(header_path):
    text = Path(header_path).read_text()

    def block(name):
        m = re.search(r"static const \w+ " + name + r"\[\] = \{(.*?)\};", text, re.S)
        return [t.strip() for t in m.group(1).replace("\n", " ").split(",") if t.strip()]

    ki = [int(v.rstrip("ULul"), 16) for v in block("ki_double")]
    wi = block("wi_double")
    fi = block("fi_double")
    r = re.search(r"ziggurat_nor_r = ([0-9.eE+-]+);", text).group(1)
    inv = re.search(r"ziggurat_nor_inv_r =\s*([0-9.eE+-]+);", text).group(1)
    if not (len(ki) == len(wi) == len(fi) == 256) or max(ki) >= 2**53:
        raise SystemExit("unexpected ziggurat tables")
    for v in wi + fi + [r, inv]:
        if not re.fullmatch(r"[0-9]+\.[0-9]+(e[+-][0-9]+)?", v):
            raise SystemExit("unexpected literal " + v)
    body = (
        "export const KI = [" + ",".join(str(v) for v in ki) + "];\n"
        "export const WI = [" + ",".join(wi) + "];\n"
        "export const FI = [" + ",".join(fi) + "];\n"
        "export const NOR_R = " + r + ";\n"
        "export const NOR_INV_R = " + inv + ";\n"
    )
    write_module(
        DATA / "ziggurat.js",
        [
            "Ziggurat tables of NumPy's standard normal sampler, copied verbatim from",
            "numpy/random/src/distributions/ziggurat_constants.h at tag v2.3.5",
            f"(SHA-256 of the header {sha(Path(header_path).read_bytes())}).",
            "KI are the uint64 rejection bounds (all below 2**53, exact as numbers); WI and FI",
            "are the decimal double literals, which JavaScript parses to the same binary64.",
        ],
        body,
    )


# --- NumPy quantities ------------------------------------------------------------------------


def write_numpy(law):
    versions = law["versions"]
    e = np.exp(-1j * versions.THETA)
    pilot = json.loads((Path(law["radar"].__file__).with_suffix(".json")).read_text())[0]["mirrors"][0]
    rx = np.asarray(law["series"].template("rx"), dtype="<f8")
    tx = np.asarray(law["series"].template("tx"), dtype="<f8")
    if rx.tolist() != pilot["rx"][pilot["receive"]:]:
        raise SystemExit("series template changed")
    body = (
        "export const THETA = " + json.dumps(hexd(versions.THETA)) + ";\n"
        "export const EXP_MINUS_I_THETA = " + json.dumps([hexd(e.real), hexd(e.imag)]) + ";\n"
        "export const SERIES_RX = " + json.dumps(b64(rx.astype("<f8"))) + ";\n"
        "export const SERIES_TX = " + json.dumps(b64(tx.astype("<f8"))) + ";\n"
        "export const SERIES_SHA256 = " + json.dumps(dict(rx=sha(rx.tobytes()), tx=sha(tx.tobytes()))) + ";\n"
    )
    write_module(
        DATA / "numpy.js",
        [
            "Quantities exported from NumPy 2.3.5 by tools/arc-fixtures.py tables.",
            "",
            "THETA = np.pi / 6 and EXP_MINUS_I_THETA = np.exp(-1j * THETA) of versions.py, as",
            "hex binary64 patterns (real, imag). The complex exponential calls the platform cos",
            "and sin; the kernel loads the result instead of recomputing it.",
            "SERIES_RX and SERIES_TX are series.template('rx') and series.template('tx'): the",
            "pilot reply of radar.json from which the Listen feedback of the series meter",
            "subtracts its prediction (little-endian float64, base64). Only RX enters the meter.",
        ],
        body,
    )


def write_xyz(law):
    for level in LEVELS:
        faces = law["sphere"].sphere(level).tolist()
        chart = law["geometry"].chart(faces)
        xyz = np.ascontiguousarray(chart.xyz, dtype="<f8")
        body = (
            "export const LEVEL = " + str(level) + ";\n"
            "export const CORNERS = " + str(len(xyz)) + ";\n"
            "export const XYZ_SHA256 = " + json.dumps(sha(xyz.tobytes())) + ";\n"
            "export const XYZ = " + json.dumps(b64(xyz)) + ";\n"
        )
        write_module(
            DATA / f"chart-xyz-{level}.js",
            [
                f"Unit corner directions of the round chart at Level {level}: geometry.chart(faces).xyz",
                "from round_screen/geometry.py, exported by tools/arc-fixtures.py tables.",
                "They come from a Cholesky factor, a linear solve and row norms (LAPACK and BLAS),",
                "so the kernel loads them instead of recomputing them. They orient the drawing",
                "only; no reading of the law depends on them. Little-endian float64, corners x 3.",
            ],
            body,
        )


def tables(args):
    rer = find_rer(args.rer)
    law = import_law(rer)
    DATA.mkdir(parents=True, exist_ok=True)
    write_libm()
    write_numpy(law)
    write_xyz(law)
    if args.ziggurat:
        write_ziggurat(args.ziggurat)
    elif not (DATA / "ziggurat.js").exists():
        sys.exit("pass --ziggurat PATH/ziggurat_constants.h (numpy v2.3.5)")


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sub = parser.add_subparsers(dest="command", required=True)
    t = sub.add_parser("tables")
    t.add_argument("--rer")
    t.add_argument("--ziggurat")
    f = sub.add_parser("fixtures")
    f.add_argument("--rer")
    f.add_argument("--skip-receipts", action="store_true")
    args = parser.parse_args()
    if np.__version__ != "2.3.5":
        sys.exit("NumPy 2.3.5 is the reference; found " + np.__version__)
    if args.command == "tables":
        tables(args)
    else:
        fixtures(args)


# --- parity fixtures -------------------------------------------------------------------------

RNG_SEEDS = (
    [0, 1, 2**32 + 5, 2**63 + 17, [7, 8, 9, 10, 11, 12]]
    + [s for s in range(1800, 1840)]
    + [[s, k] for s in (1801, 1802, 1803, 1804, 2804, 3804, 4804) for k in (4121, 637)]
)


def u128(x):
    return "%032x" % int(x)


def rng_case(seed):
    """Seeding, the first 10,000 raw draws and a long sequence in the law's order."""
    ss = np.random.SeedSequence(seed)
    bg = np.random.PCG64(ss)
    st = bg.state["state"]
    case = dict(
        seed=[str(v) for v in seed] if isinstance(seed, list) else str(seed),
        pool=[int(v) for v in ss.pool],
        state=u128(st["state"]),
        inc=u128(st["inc"]),
        raw_sha256=sha(bg.random_raw(10000).astype("<u8").tobytes()),
    )
    g = np.random.default_rng(seed)
    h = hashlib.sha256()
    n = 1280
    h.update(g.integers(7, size=n).astype("<i8").tobytes())
    h.update(g.permutation(n).astype("<i8").tobytes())
    for _ in range(40):
        h.update((np.sqrt(1.5) * g.normal(size=(2, 642))).astype("<f8").tobytes())
        h.update(g.normal(size=3840).astype("<f8").tobytes())
        h.update(g.random(17).astype("<f8").tobytes())
        h.update(g.normal(size=642).astype("<f8").tobytes())
        h.update(g.integers(2, size=5).astype("<i8").tobytes())
    end = g.bit_generator.state
    case.update(
        mixed_sha256=h.hexdigest(),
        end_state=u128(end["state"]["state"]),
        end_inc=u128(end["state"]["inc"]),
        has_uint32=int(end["has_uint32"]),
        uinteger=int(end["uinteger"]),
    )
    return case


def libm_case():
    """log1p(-u) and exp(-x*x/2) on the arguments of the ziggurat, plus wide ranges.

    The arguments are draws of default_rng(99), which the kernel reproduces; the values
    come from the platform log1p and exp through ctypes, as NumPy's ziggurat calls them.
    """
    libm = ctypes.CDLL("/usr/lib/libSystem.B.dylib")
    for name in ("log1p", "exp"):
        getattr(libm, name).restype = ctypes.c_double
        getattr(libm, name).argtypes = [ctypes.c_double]
    g = np.random.default_rng(99)
    u = g.random(60000)
    z = g.normal(size=60000)
    w = g.random(60000)
    log1p_args = np.concatenate([-u, (w - 0.5) * 1e-3, w * 40.0 - 0.99])
    exp_args = np.concatenate([-0.5 * z * z, (w - 0.5) * 1400.0])
    out = {}
    for name, args in (("log1p", log1p_args), ("exp", exp_args)):
        f = getattr(libm, name)
        values = np.array([f(float(x)) for x in args], dtype="<f8")
        out[name] = dict(count=len(args), sha256=sha(values.tobytes()))
    return out


def chart_case(law, level):
    faces = law["sphere"].sphere(level).tolist()
    c = law["geometry"].chart(faces)
    from model.candidate_laws.chime import memory

    edges, weights, slots, directions = memory.chart(dict(faces=faces))
    return dict(
        level=level,
        edges_sha256=sha(np.asarray(edges, dtype="<i4").tobytes()),
        slots_sha256=sha(np.asarray(slots, dtype="<i4").tobytes()),
        directions_sha256=sha(np.asarray(directions, dtype="<i4").tobytes()),
        weights_sha256=sha(np.asarray(weights, dtype="<f8").tobytes()),
        area_sha256=sha(np.asarray(c.area, dtype="<f8").tobytes()),
        weight_sha256=sha(np.asarray(c.weight, dtype="<f8").tobytes()),
        radius=hexd(c.radius),
        radius_squared_is_product=bool(c.radius**2 == c.radius * c.radius),
        opposite_sha256=sha(np.asarray(c.opposite, dtype="<i4").tobytes()),
        xyz_sha256=sha(np.asarray(c.xyz, dtype="<f8").tobytes()),
    )


def powers_case(law):
    """Repeated in-place multiplication by exp(-i THETA), as Versions.pulse does it."""
    e = np.exp(-1j * law["versions"].THETA)
    a = np.ones(5, complex)
    rows = []
    for k in range(20000):
        a[np.array([True, False, True, True, True])] *= e
        rows.append(a[0])
    if not np.all(a[[2, 3, 4]] == a[0]):
        raise SystemExit("masked complex multiply depends on the position")
    v = np.array(rows, dtype=complex)
    return dict(count=len(v), sha256=sha(np.column_stack((v.real, v.imag)).astype("<f8").tobytes()))


def canonical_case():
    g = np.random.default_rng(5)
    bits = g.integers(0, 2**63, size=800, dtype=np.int64).astype("<u8") * np.uint64(2) + g.integers(
        0, 2, size=800, dtype=np.uint64
    )
    vals = [float(v) for v in bits.view("<f8") if np.isfinite(v)]
    vals += [float(v) for v in g.normal(size=400) * 10.0 ** g.integers(-30, 30, size=400)]
    vals += [0.0, -0.0, 1.0, 1e16, 1e17, 1e-4, 1e-5, 5e-324, 1.7976931348623157e308, 2.0**53, 0.1, 1 / 3]
    obj = dict(b=1, a=[1, 2.5, None, True, False], Z=dict(y=-0.0, x=1e-7), e="é \x00\"\\", aa=[], k={})
    return dict(
        bits=[struct.pack("<d", v).hex() for v in vals],
        text=json.dumps(vals, separators=(",", ":")),
        object=json.dumps(obj, sort_keys=True, separators=(",", ":")),
    )


def zlib_case():
    """Streams of the kind the records hold, deflated by the reference Python's zlib."""
    g = np.random.default_rng(11)
    cases = []
    for size in (0, 1, 2, 3, 100, 3 * 6 * 20, 70000, 3 * 220 * 1280):
        codes = g.integers(0, 81, size=size).astype(np.uint8)
        codes[size // 2 :] = codes[size // 2 :] // 27 * 27 + 13  # a quieter second half
        cases.append(dict(kind="codes", size=size, sha256=sha(zlib.compress(codes.tobytes()))))
    for size in (5, 1000, 100000):
        data = g.integers(0, 3, size=size).astype(np.uint8)
        cases.append(dict(kind="loads", size=size, sha256=sha(zlib.compress(data.tobytes()))))
    return dict(seed=11, cases=cases)


PLAIN = ["0", "1", "2", "3", "repeat", "prospective"]


def receipts_case(law, rer):
    """observer.delivered for home 0 and the last home of every stored record.

    The seven Unison Arc records of round_screen/records carry the corner bundle of the
    Arc meter; the six records of unison/records are the plain candidate without a meter.
    """
    from model.candidate_laws.unison.round_screen import receive

    unison = rer / "model" / "candidate_laws" / "unison"
    out = {}
    for name in ["1801", "1802", "1803", "1804", "2804", "3804", "series"] + ["unison/" + p for p in PLAIN]:
        folder = unison / "records" / name[7:] if name.startswith("unison/") else unison / "round_screen" / "records" / name
        if name.startswith("unison/"):
            log = json.loads((folder / "home.json").read_text())
            with np.load(folder / "pass.npz") as f:
                tape = dict(f)
            with np.load(folder / "versions.npz") as f:
                book = dict(f)
            first = law["observer"].delivered(log, tape, book, 0)[3]
            last = law["observer"].delivered(log, tape, book, len(log["faces"]) - 1)[3]
        else:
            log, _, first = receive.load(None, 0, folder=folder)
            last = receive.load(None, len(log["faces"]) - 1, folder=folder)[2]
        out[name] = dict(
            first=first,
            last=last,
            files={f: sha((folder / f).read_bytes()) for f in ("home.json", "pass.npz", "versions.npz")},
        )
        print("receipts", name, first["seal"], last["seal"], flush=True)
    return out


EXTRA_RUNS = [
    # level, seed, launches (version, corner or None, momentum)
    (0, 7, []),
    (0, 1801, [(1, None, 2**18)]),
    (0, 99, [(2, 5, -3.5), (2, 5, 1000.0), (4, 11, 2**10)]),
    (1, 7, []),
    (1, 1802, [(3, None, 2**16), (5, 41, -(2**16))]),
    (2, 7, []),
    (2, 1803, [(1, None, 2**18)]),
    (2, 31, [(10, 100, 12345.678)]),
]


def run_case(law, level, seed, launches, meter=None):
    from model.candidate_laws.unison import candidate

    meter = meter or law["law"].Arc(launches)
    log, tape, book = candidate.simulate(level, seed, meter=meter)
    law["versions"].audit(log, tape, book)
    return dict(
        level=level,
        seed=seed,
        launches=[[w, s, float(v)] for w, s, v in launches],
        home_sha256=sha((json.dumps(log, sort_keys=True, separators=(",", ":")) + "\n").encode()),
        arrays={k: sha(np.ascontiguousarray(v).tobytes()) for k, v in {**tape, **book}.items()},
        passes=log["passes"],
    )


def fixtures(args):
    rer = find_rer(args.rer)
    law = import_law(rer)
    FIXTURES.mkdir(parents=True, exist_ok=True)

    def dump(name, value):
        path = FIXTURES / name
        path.write_text(json.dumps(value, sort_keys=True, separators=(",", ":")) + "\n")
        print("wrote", path.relative_to(LDC), path.stat().st_size, "bytes", flush=True)

    meta = dict(numpy=np.__version__, python=platform.python_version(), machine=platform.machine(), system=platform.system())
    dump("rng.json", dict(meta=meta, cases=[rng_case(s) for s in RNG_SEEDS]))
    dump("libm.json", dict(meta=meta, **libm_case()))
    dump("chart.json", dict(meta=meta, levels=[chart_case(law, L) for L in LEVELS]))
    dump("powers.json", dict(meta=meta, **powers_case(law)))
    dump("canonical.json", dict(meta=meta, **canonical_case()))
    dump("zlib.json", dict(meta=meta, zlib=zlib.ZLIB_RUNTIME_VERSION, **zlib_case()))
    dump("runs.json", dict(meta=meta, runs=[run_case(law, *r) for r in EXTRA_RUNS]))
    if not args.skip_receipts:
        dump("receipts.json", dict(meta=meta, **receipts_case(law, rer)))


if __name__ == "__main__":
    main()
