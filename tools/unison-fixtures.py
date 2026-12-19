"""Tables and parity fixtures for the Unison Spindle and Loom kernels of the Collider.

Run with the Python of the theory repository (NumPy 2.3.5 with Accelerate, macOS arm64):

    python3 tools/unison-fixtures.py tables [--rer PATH] [--ziggurat PATH]
    python3 tools/unison-fixtures.py fixtures [--rer PATH]

`tables` writes docs/kernel/data/: the constant pools of the platform libm functions the
kernel transcribes (log1p and exp for NumPy's normal sampler, sin and cos for the complex
exponentials of the law), THETA and exp(-1j THETA) of versions.py, and, with --ziggurat,
the ziggurat constants of NumPy's source.

`fixtures` writes fixtures/unison/: NumPy reference values that tools/verify-unison.mjs
compares with the kernel. Every input is drawn from default_rng and assembled without
arithmetic, so the kernel rebuilds the same inputs; the fixture holds the digest of NumPy's
output bytes. The cases cover the generator, the libm functions, NumPy's complex
elementwise operations, the Accelerate matrix products and eigensolver in every shape the
law uses, the ports and the Spindle STEP, JSON, zlib, npz files and fresh runs of both laws.
"""

import argparse
import ctypes
import hashlib
import io
import json
import os
import platform
import re
import struct
import sys
import zlib
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
LDC = HERE.parent
DATA = LDC / "docs" / "kernel" / "data"
FIXTURES = LDC / "fixtures" / "unison"


def find_rer(arg):
    for p in [arg, os.environ.get("OPH_RER"), LDC.parent / "reverse-engineering-reality"]:
        if p and (Path(p) / "model" / "candidate_laws" / "unison_spindle" / "law.py").is_file():
            return Path(p).resolve()
    sys.exit("theory repository not found; pass --rer or set OPH_RER")


def import_law(rer):
    sys.path.insert(0, str(rer))
    from model.candidate_laws.chime import ports
    from model.candidate_laws.unison import versions
    from model.candidate_laws.unison_loom import connection, law as loom
    from model.candidate_laws.unison_spindle import law as spindle
    from model.candidate_laws.unison_weave import law as weave

    return dict(ports=ports, versions=versions, connection=connection, loom=loom, spindle=spindle, weave=weave)


def hexd(x):
    return struct.pack(">d", float(x)).hex()


def sha(data):
    return hashlib.sha256(data).hexdigest()


def digest(*arrays):
    """SHA-256 of the little-endian bytes of the arrays, one after the other."""
    h = hashlib.sha256()
    for a in arrays:
        a = np.ascontiguousarray(a)
        if a.dtype == complex:
            a = a.view("<f8")
        h.update(a.tobytes())
    return h.hexdigest()


def write_module(path, header, body):
    text = "".join("// " + line + "\n" if line else "//\n" for line in header) + body
    path.write_text(text)
    print("wrote", path.relative_to(LDC), len(text), "bytes")


# --- libm constants -------------------------------------------------------------------


def libm_constants():
    """Read the constant pools of log1p, exp, sin and cos from the loaded libsystem_m.

    The kernel transcribes the instruction sequences (see kernel/libm.js); the polynomial
    coefficients, tables and literals are read here from process memory. The code digests
    identify the exact functions the transcription follows.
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
    # sin and cos share their literals (just below sin), the two polynomial kernels and the
    # reduction code; the kernels sit at sin + 0x668 .. sin + 0x818.
    S = address("sin")
    C = address("cos")
    trig = dict(
        code_sha256=dict(
            sin=sha(ctypes.string_at(S, 364)),
            cos=sha(ctypes.string_at(C, 324)),
            kernels=sha(ctypes.string_at(S + 0x668, 0x818 - 0x668)),
        ),
        literals={str(k): "%016x" % u64(S + k) for k in (-48, -40, -32, -24, -16, -8)},
        sin_poly=["%016x" % u64(S + 0x638 + 8 * i) for i in range(6)],
        cos_poly=["%016x" % u64(S + 0x748 + 8 * i) for i in range(7)],
    )
    expected = dict(
        log1p="f3e2b280683b99cb9694ce11bcc8ab96d5af0eb1848c7dfb242a14f4084aa3f6",
        exp="5d1681dd10a1e8d5171b2af54645f6aebf21a223b7d50f572367f277a1542d3f",
        sin="6e9398e3aa339ed187d5dd123d3c77d5e92b619d40535559ac40ca89ef8a22ba",
        cos="aafc2bb5dfc04ac7933bbed2f0a7cf9470152054f1b1ac39bd2e134f7a3e2257",
        kernels="f43edd3f0e67d6351acfe7f2cc1ba3cb47fee965bb2d1e265fff7c55641eb0dc",
    )
    got = dict(log1p=log1p["code_sha256"], exp=exp["code_sha256"], **trig["code_sha256"])
    for name, value in got.items():
        if value != expected[name]:
            raise SystemExit(f"libm {name} differs from the transcribed code; update kernel/libm.js")
    return log1p, exp, trig


def write_libm():
    log1p, exp, trig = libm_constants()
    body = (
        "export const SOURCE = " + json.dumps(f"/usr/lib/system/libsystem_m.dylib, Darwin {platform.release()} arm64") + ";\n"
        "export const LOG1P = " + json.dumps(log1p) + ";\n"
        "export const EXP = " + json.dumps(exp) + ";\n"
        "export const TRIG = " + json.dumps(trig) + ";\n"
    )
    write_module(
        DATA / "libm-darwin-arm64.js",
        [
            "Constant pools of log1p, exp, sin and cos in the macOS arm64 libm (libsystem_m.dylib).",
            "Exported by tools/unison-fixtures.py tables from process memory of the reference Python.",
            "",
            "NumPy's ziggurat (random_standard_normal) calls this log1p in its tail and this exp",
            "in its wedge test. The tail value enters the draw, and this log1p is not correctly",
            "rounded (about 0.4% of its results differ from the nearest binary64), so neither a",
            "correctly rounded log1p nor Math.log1p reproduces NumPy. NumPy's complex exponentials",
            "(the drift of the seams, the turns of the hand and the Spindle step) call this sin and",
            "cos, which Math.sin and Math.cos do not reproduce either. kernel/libm.js transcribes",
            "the instruction sequences; these are their coefficients, tables and literals, as hex",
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


def write_numpy(law):
    versions = law["versions"]
    e = np.exp(-1j * versions.THETA)
    body = (
        "export const THETA = " + json.dumps(hexd(versions.THETA)) + ";\n"
        "export const EXP_MINUS_I_THETA = " + json.dumps([hexd(e.real), hexd(e.imag)]) + ";\n"
    )
    write_module(
        DATA / "numpy.js",
        [
            "Quantities exported from NumPy 2.3.5 by tools/unison-fixtures.py tables.",
            "",
            "THETA = np.pi / 6 and EXP_MINUS_I_THETA = np.exp(-1j * THETA) of versions.py, as",
            "hex binary64 patterns (real, imag). tools/verify-unison.mjs checks that the",
            "transcribed libm cos and sin give the same exponential.",
        ],
        body,
    )


def tables(args):
    rer = find_rer(args.rer)
    law = import_law(rer)
    DATA.mkdir(parents=True, exist_ok=True)
    write_libm()
    write_numpy(law)
    if args.ziggurat:
        write_ziggurat(args.ziggurat)
    elif not (DATA / "ziggurat.js").exists():
        sys.exit("pass --ziggurat PATH/ziggurat_constants.h (numpy v2.3.5)")


# --- parity fixtures -------------------------------------------------------------------------

BOOKING_SEEDS = [6092, 7092, 8092, 9092, 6093, 7093, 8093, 9093] + [k * 1000 + 6093 for k in range(100, 114)]
RNG_SEEDS = [0, 1, 2**32 + 5, 2**63 + 17, [7, 8, 9, 10, 11, 12]] + BOOKING_SEEDS[:8] + [
    [s, k] for s in BOOKING_SEEDS[:8] for k in (637, 638)
]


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
        h.update(g.normal(size=(2, 1920)).astype("<f8").tobytes())
        h.update(g.normal(size=(642, 4)).astype("<f8").tobytes())
        h.update(g.random(17).astype("<f8").tobytes())
        h.update(g.normal(size=1920).astype("<f8").tobytes())
        h.update(g.random(0).astype("<f8").tobytes())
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
    """The platform log1p, exp, sin and cos through ctypes, as NumPy calls them.

    The arguments are draws of default_rng(99) scaled by powers of two (exact), which the
    kernel reproduces: the ziggurat's arguments for log1p and exp, and for sin and cos the
    ranges of the law (the drift angles, the turns of the hand and their halves, the
    Spindle step) and wide ranges up to 2**18.
    """
    libm = ctypes.CDLL("/usr/lib/libSystem.B.dylib")
    for name in ("log1p", "exp", "sin", "cos"):
        getattr(libm, name).restype = ctypes.c_double
        getattr(libm, name).argtypes = [ctypes.c_double]
    g = np.random.default_rng(99)
    u = g.random(60000)
    z = g.normal(size=60000)
    w = g.random(60000)
    args = dict(
        log1p=np.concatenate([-u, (w - 0.5) * 1e-3, w * 40.0 - 0.99]),
        exp=np.concatenate([-0.5 * z * z, (w - 0.5) * 1400.0]),
    )
    trig = np.concatenate([z * 0.25, z * 2.0, z * 8.0, z * 64.0, (w - 0.5) * 2.0**19, z * 2.0**-30])
    args["sin"] = trig
    args["cos"] = trig
    out = {}
    for name, a in args.items():
        f = getattr(libm, name)
        values = np.array([f(float(x)) for x in a], dtype="<f8")
        out[name] = dict(count=len(a), sha256=sha(values.tobytes()))
    return out


def complex_draws(g, n):
    """n complex numbers from 2 n normal draws, (re, im) in draw order."""
    return g.normal(size=2 * n).view(complex)


SPECIAL = [0.0, -0.0, 1.0, -1.0, 0.5, 2.0**-1074, -(2.0**-1022), 1e-300, -1e300, 3.0, 1 / 3]


def special_complex():
    vals = [complex(a, b) for a in SPECIAL for b in SPECIAL]
    return np.array(vals, dtype=complex)


def numeric_case(law):
    """NumPy's complex elementwise operations in the forms the law uses."""
    g = np.random.default_rng(21)
    a = complex_draws(g, 4000)
    b = complex_draws(g, 4000)
    s = special_complex()
    pairs_a = np.repeat(s, len(s))
    pairs_b = np.tile(s, len(s))
    out = {}
    out["multiply"] = digest(a * b, pairs_a * pairs_b)
    # A real first operand cast to complex (f * Y, H * g, (6/m) * t) and a Python complex
    # scalar first (1j * z, -1j * e).
    r = g.normal(size=4000)
    out["real_times_complex"] = digest(r * b, (1 / 3) * b, (6 / 5) * b, (6 / 6) * b, np.real(s) * s)
    out["scalar_times_complex"] = digest(1j * r, -1j * b, 1j * np.real(s), -1j * s)
    # In-place multiply by exp(-1j THETA), array element first.
    e = np.exp(-1j * law["versions"].THETA)
    c = b.copy()
    c *= e
    out["inplace_exp"] = digest(c)
    out["divide"] = digest(b / 2, b / 5, b / np.sqrt(2.0), s / 2, s / 5)
    stack = complex_draws(g, 25 * 400).reshape(400, 5, 5)
    diag = stack.diagonal(axis1=-2, axis2=-1)
    out["sums"] = digest(
        diag[..., :3].sum(-1),
        diag[..., 3:].sum(-1),
        stack.trace(axis1=1, axis2=2),
        stack[:, :3, :3].trace(axis1=1, axis2=2),
        stack[:, 0, :].sum(axis=1),
    )
    out["absolute"] = digest(abs(b), abs(s), abs(b) ** 2)
    zr = g.normal(size=4000) * 2.0
    out["expm1_i"] = digest(np.expm1(1j * zr), np.expm1(1j * (zr * 2.0**-20)))
    d = g.normal(size=4000) * 4.0
    out["exp_i"] = digest(np.exp(1j * (1 / 3) * d), np.exp(-1j * law["versions"].THETA * d))
    # np.eye(5) plus a complex array, and the turns of the hand for random readings.
    out["eye_plus"] = digest(np.eye(5) + stack)
    return out


def blas_case():
    """np.matmul on stacks in every shape the law uses (Accelerate cblas_zgemm and zgemv)."""
    g = np.random.default_rng(23)
    A = complex_draws(g, 25 * 64).reshape(64, 5, 5)
    B = complex_draws(g, 25 * 64).reshape(64, 5, 5)
    x = complex_draws(g, 5 * 64).reshape(64, 5, 1)

    def adj(m):
        return m.conj().swapaxes(-2, -1)

    A3 = complex_draws(g, 9 * 64).reshape(64, 3, 3)
    B3 = complex_draws(g, 9 * 64).reshape(64, 3, 3)
    A2 = complex_draws(g, 4 * 64).reshape(64, 2, 2)
    B2 = complex_draws(g, 4 * 64).reshape(64, 2, 2)
    S = complex_draws(g, 25).reshape(5, 5)
    out = dict(
        gemm5=digest(A @ B),
        gemm5_adj=digest(A @ adj(B)),
        gemm3_adj=digest(A3 @ adj(B3)),
        gemm2_adj=digest(A2 @ adj(B2)),
        gemv5=digest(A @ x),
        gemv5_adj=digest(adj(A) @ x),
    )
    rows = {}
    for m in (1, 2, 3, 4, 5, 7, 80, 255, 256, 257, 320, 1280):
        W = complex_draws(g, 5 * m).reshape(m, 5)
        rows[str(m)] = digest(W @ S.T)
    out["rows"] = rows
    return out


def hermitian_draws(g, n, count):
    """count Hermitian matrices: the lower triangle from normal draws, the upper its mirror."""
    out = np.zeros((count, n, n), complex)
    for k in range(count):
        x = g.normal(size=n * n)
        q = 0
        for i in range(n):
            for j in range(i + 1):
                if i == j:
                    out[k, i, i] = x[q]
                    q += 1
                else:
                    out[k, i, j] = complex(x[q], x[q + 1])
                    out[k, j, i] = complex(x[q], -x[q + 1])
                    q += 2
    return out


def eigh_cases(n):
    """Degenerate matrices the law meets (the zero field of the first pass and diagonals)."""
    zero = np.zeros((n, n), complex)
    ones = np.eye(n, dtype=complex)
    diag = np.diag(np.arange(1.0, n + 1)).astype(complex)
    tiny = np.eye(n, dtype=complex) * 1e-17
    return np.stack([zero, ones, diag, -diag, tiny])


def eigh_case():
    g = np.random.default_rng(29)
    out = {}
    for n in (2, 3):
        M = np.concatenate([eigh_cases(n), hermitian_draws(g, n, 2000)])
        w, v = np.linalg.eigh(M)
        out[str(n)] = dict(count=len(M), w=digest(w), v=digest(v))
    return out


def ports_case(law):
    ports, spindle, weave, connection = law["ports"], law["spindle"], law["weave"], law["connection"]
    return dict(
        opposite=[int(v) for v in ports.OPPOSITE],
        P=digest(ports.P),
        Q=digest(ports.Q),
        H=digest(ports.H),
        Y=digest(connection.Y),
        G=digest(spindle.G),
        frequencies=digest(spindle.FREQUENCIES),
        basis=digest(spindle.BASIS),
        step=digest(spindle.STEP),
        plus=digest(weave.PLUS),
        test=digest(weave.TEST),
        colours={str(L): digest(weave.colours(L).astype("<i8")) for L in range(6)},
    )


def canonical_case():
    g = np.random.default_rng(5)
    bits = g.integers(0, 2**63, size=800, dtype=np.int64).astype("<u8") * np.uint64(2) + g.integers(
        0, 2, size=800, dtype=np.uint64
    )
    vals = [float(v) for v in bits.view("<f8") if np.isfinite(v)]
    vals += [float(v) for v in g.normal(size=400) * 10.0 ** g.integers(-30, 30, size=400)]
    vals += [0.0, -0.0, 1.0, 1e16, 1e17, 1e-4, 1e-5, 5e-324, 1.7976931348623157e308, 2.0**53, 0.1, 1 / 3]
    obj = dict(b=1, a=[1, 2.5, None, True, False], Z=dict(y=-0.0, x=1e-7), e="é \x00\"\\", aa=[], k={})
    return dict(
        bits=[struct.pack("<d", v).hex() for v in vals],
        text=json.dumps(vals, separators=(",", ":")),
        object=json.dumps(obj, sort_keys=True, separators=(",", ":")),
    )


def zlib_case():
    """Streams of the kind the records hold, deflated by the reference Python's zlib."""
    g = np.random.default_rng(11)
    cases = []
    for size in (0, 1, 2, 3, 100, 3 * 6 * 80, 70000, 3 * 213 * 1280):
        codes = g.integers(0, 81, size=size).astype(np.uint8)
        codes[size // 2 :] = codes[size // 2 :] // 27 * 27 + 13  # a quieter second half
        cases.append(dict(kind="codes", size=size, sha256=sha(zlib.compress(codes.tobytes()))))
    for size in (5, 1000, 100000):
        data = g.integers(0, 3, size=size).astype(np.uint8)
        cases.append(dict(kind="loads", size=size, sha256=sha(zlib.compress(data.tobytes()))))
    return dict(seed=11, cases=cases)


def npz_case():
    """np.savez_compressed archives with the dtypes and shapes of the records."""
    g = np.random.default_rng(13)
    cases = []
    for T, n in ((0, 20), (1, 20), (6, 80), (165, 320), (3, 1280)):
        E, V = 3 * n // 2, n // 2 + 2
        arrays = dict(
            lo=g.normal(size=(T, E)),
            hi=g.normal(size=(T, E)),
            rate=g.normal(size=(T, V, 4)),
            close=g.normal(size=(T, E)),
        )
        hand = (g.integers(0, 3, size=(T + 9, n)) - 1).astype(np.int8)
        book = dict(
            hand=hand,
            seal=g.integers(0, 2**31 - 1, size=n).astype("<i4"),
            active_root=g.integers(0, 256, size=(n, 32)).astype(np.uint8),
            local_root=g.integers(0, 256, size=(n, 32)).astype(np.uint8),
            passes=np.array(T, dtype="<i4"),
        )
        digests = {}
        for name, group in (("pass", arrays), ("versions", book)):
            buf = io.BytesIO()
            np.savez_compressed(buf, **group)
            digests[name] = sha(buf.getvalue())
        cases.append(dict(T=T, n=n, **digests))
    return dict(seed=13, cases=cases)


# Fresh runs that no stored booking covers: Level 0 with and without a pass, two more
# Level 1 seeds and one Level 3 Spindle run.
EXTRA_RUNS = [
    ("spindle", 0, 6090),
    ("loom", 0, 6090),
    ("spindle", 0, 6091),
    ("loom", 0, 6091),
    ("spindle", 1, 31),
    ("loom", 1, 31),
    ("spindle", 3, 6094),
]


def run_case(law, name, level, seed):
    run = law["spindle"].settle if name == "spindle" else law["loom"].simulate
    log, tape, book = run(level, seed)
    law["versions"].audit(log, tape, book)
    files = {}
    buf = io.BytesIO()
    np.savez_compressed(buf, **tape)
    files["pass.npz"] = sha(buf.getvalue())
    buf = io.BytesIO()
    np.savez_compressed(buf, **book)
    files["versions.npz"] = sha(buf.getvalue())
    files["home.json"] = sha((json.dumps(log, sort_keys=True, separators=(",", ":")) + "\n").encode())
    print("run", name, level, seed, log["passes"], flush=True)
    return dict(law=name, level=level, seed=seed, passes=log["passes"], files=files)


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
    dump("numeric.json", dict(meta=meta, **numeric_case(law)))
    dump("blas.json", dict(meta=meta, **blas_case()))
    dump("eigh.json", dict(meta=meta, **eigh_case()))
    dump("ports.json", dict(meta=meta, **ports_case(law)))
    dump("canonical.json", dict(meta=meta, **canonical_case()))
    dump("zlib.json", dict(meta=meta, zlib=zlib.ZLIB_RUNTIME_VERSION, **zlib_case()))
    dump("npz.json", dict(meta=meta, **npz_case()))
    dump("runs.json", dict(meta=meta, runs=[run_case(law, *r) for r in EXTRA_RUNS]))


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sub = parser.add_subparsers(dest="command", required=True)
    t = sub.add_parser("tables")
    t.add_argument("--rer")
    t.add_argument("--ziggurat")
    f = sub.add_parser("fixtures")
    f.add_argument("--rer")
    args = parser.parse_args()
    if np.__version__ != "2.3.5":
        sys.exit("NumPy 2.3.5 is the reference; found " + np.__version__)
    if platform.system() != "Darwin" or platform.machine() != "arm64":
        sys.exit("the reference values come from NumPy with Accelerate on macOS arm64")
    if args.command == "tables":
        tables(args)
    else:
        fixtures(args)


if __name__ == "__main__":
    main()
