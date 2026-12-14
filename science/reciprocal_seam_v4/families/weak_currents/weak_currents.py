"""Weak currents on the v4 exchange: Fierz form, line shape, isospin of the strict pair,
charge reach and range. See NOTE.md for the predeclared criteria.

Run from the Collider root with the RER checkout on PYTHONPATH:

    PYTHONPATH="$RER" python3 -B science/reciprocal_seam_v4/families/weak_currents/weak_currents.py \
        "$RER" "$SOURCE" science/reciprocal_seam_v4/families/weak_currents/weak_currents.json

SOURCE is the mounted level202-r13952 directory. No random numbers are drawn. Two runs on the
same inputs write byte-identical JSON, apart from `rer_commit` when the RER checkout moves.
"""

import argparse
from collections import Counter
import copy
import gzip
from hashlib import sha256
import itertools
import json
from math import pi, sin, sqrt
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy.linalg import expm
from scipy.stats import chi2 as chi2_distribution, chi2_contingency
import sympy as sp

HERE = Path(__file__).resolve().parent
WEB = HERE.parents[3] / "docs/LSS/data/reciprocal_seam_v4"
MANIFEST = "da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07"
TABLE = "7537d4f64fd7e4e39cc2ed1dc9587b0639efaa67f6c8f4ee206e61fcf82be13a"
KERNEL = "18e3153e4cdb4ee1e436a6807e6e43aa17cc34e5f7e7bee6fe30abab2518ebc1"
N_OWNERS = 296040529
WIDTHS = {
    "keys.u64": 8,
    "rows.u8": 48,
    "electric.i8": 8,
    "neighbors.u32": 12,
    "ports.u8": 3,
    "reverse.u8": 3,
    "core-mask.u8": 1,
}
G = pi / 4
UP, LOW, VAC, DOUBLE = 4, 5, 0, 6
COUNTS = range(1, 13)
M_CONTROL = 2.0


def require(ok, message):
    if not ok:
        raise SystemExit("check failed: " + message)


def digest(path):
    h = sha256()
    with open(path, "rb") as f:
        while chunk := f.read(8 << 20):
            h.update(chunk)
    return h.hexdigest()


def r12(x):
    return round(float(x), 12) + 0.0  # + 0.0 turns -0.0 into 0.0


# ---------------------------------------------------------------- (a) Fierz form
def fierz(electric):
    sx = sp.Matrix([[0, 1], [1, 0]])
    sy = sp.Matrix([[0, -sp.I], [sp.I, 0]])
    sz = sp.Matrix([[1, 0], [0, -1]])
    splus = sp.Matrix([[0, 1], [0, 0]])  # |u><l| with u = index 0
    sminus = splus.T
    eye2 = sp.eye(2)
    kron = sp.kronecker_product
    swap = sp.zeros(4, 4)
    for i, j in itertools.product(range(2), repeat=2):
        swap[2 * j + i, 2 * i + j] = 1
    dot = kron(sx, sx) + kron(sy, sy) + kron(sz, sz)
    a1 = (
        sp.simplify(swap - (sp.eye(4) + dot) / 2) == sp.zeros(4, 4)
        and sp.simplify(
            swap
            - (
                sp.eye(4) / 2
                + kron(splus, sminus)
                + kron(sminus, splus)
                + kron(sz, sz) / 2
            )
        )
        == sp.zeros(4, 4)
    )
    require(a1, "A1 Fierz identity")
    # Coefficients in J = sigma/2: ladder J+- = J1 +- i J2 (J+ = sigma+) and Cartesian components.
    jp, jm, j3 = splus, sminus, sz / 2
    ladder = sp.eye(4) / 2 - (kron(jp, jm) + kron(jm, jp)) - 2 * kron(j3, j3)
    cartesian = sp.eye(4) / 2 - 2 * (kron(sx / 2, sx / 2) + kron(sy / 2, sy / 2) + kron(j3, j3))
    require(
        sp.simplify(sp.eye(4) - swap - ladder) == sp.zeros(4, 4)
        and sp.simplify(sp.eye(4) - swap - cartesian) == sp.zeros(4, 4),
        "A1 ladder and Cartesian coefficients of I - S",
    )

    # A2: registered swap on labels {4,5} with the link reading, against the dressed form.
    q = electric.CHARGE_THIRDS
    span = range(-12, 13)
    labels = (UP, LOW)
    basis = [(x, y, e) for x in labels for y in labels for e in span]
    index = {b: k for k, b in enumerate(basis)}
    reg = sp.zeros(len(basis), len(basis))
    for x, y, e in basis:
        t = electric.swap_term(x, y, e)  # identical labels return the same word
        if (t.left, t.right, t.flux) in index:
            reg[index[(t.left, t.right, t.flux)], index[(x, y, e)]] = 1
    shift = lambda k: sp.Matrix(
        len(span), len(span), lambda i, j: 1 if i == j + k else 0
    )
    pu = sp.Matrix([[1, 0], [0, 0]])  # projector on upper (label order u, l)
    pl = sp.Matrix([[0, 0], [0, 1]])
    up_low = sp.Matrix([[0, 1], [0, 0]])  # |u><l|
    low_up = up_low.T  # |l><u|
    # sigma+_a sigma-_b maps |l_a u_b> to |u_a l_b>; outward flux at a gains q(u) - q(l) = +3.
    dressed = (
        kron(kron(pu, pu), shift(0))
        + kron(kron(pl, pl), shift(0))
        + kron(kron(up_low, low_up), shift(q[UP] - q[LOW]))
        + kron(kron(low_up, up_low), shift(q[LOW] - q[UP]))
    )
    inside = [
        k
        for k, (x, y, e) in enumerate(basis)
        if x == y or e + q[y] - q[x] in span
    ]
    a2 = all(
        reg[i, k] == dressed[i, k] for k in inside for i in range(len(basis))
    )
    require(a2 and q[UP] - q[LOW] == 3, "A2 dressed swap")

    # A3: spectrum of g(I - S) on the weak pair (no electric price), dressed sector.
    g = sp.pi / 4
    gen = g * (sp.eye(4) - swap)
    evals = gen.eigenvals()
    singlet = sp.Matrix([0, 1, -1, 0]) / sp.sqrt(2)
    triplet = [
        sp.Matrix([1, 0, 0, 0]),
        sp.Matrix([0, 1, 1, 0]) / sp.sqrt(2),
        sp.Matrix([0, 0, 0, 1]),
    ]
    a3 = (
        sp.simplify(gen * singlet - 2 * g * singlet) == sp.zeros(4, 1)
        and all(sp.simplify(gen * t) == sp.zeros(4, 1) for t in triplet)
        and evals == {0: 3, 2 * g: 1}
    )
    d = sp.Rational(1, 24)
    pair_frequency = 2 * sp.sqrt(g**2 + d**2)
    require(
        a3 and abs(float(pair_frequency) - 1.573005259) < 5e-10, "A3 spectrum"
    )
    closed = sp.sqrt(36 * sp.pi**2 + 1) / 12
    require(sp.simplify(pair_frequency - closed) == 0, "A3 closed form")

    # A4: the swap on the full six-level label space as a U(6) current-current contact.
    n = 6
    gm = []
    for i in range(n):
        for j in range(i + 1, n):
            m = np.zeros((n, n), complex)
            m[i, j] = m[j, i] = 1
            gm.append(m)
            m = np.zeros((n, n), complex)
            m[i, j], m[j, i] = -1j, 1j
            gm.append(m)
    for k in range(1, n):
        m = np.zeros((n, n), complex)
        m[:k, :k] = np.eye(k)
        m[k, k] = -k
        gm.append(m * sqrt(2 / (k * (k + 1))))
    require(len(gm) == 35, "35 generators")
    swap6 = np.zeros((36, 36))
    for i, j in itertools.product(range(n), repeat=2):
        swap6[n * j + i, n * i + j] = 1
    fierz6 = np.eye(36) / n + 0.5 * sum(np.kron(m, m) for m in gm)
    a4 = float(np.max(abs(swap6 - fierz6)))
    require(a4 < 1e-12, "A4 six-level Fierz")
    return dict(
        A1_two_level_identity=bool(a1),
        A2_registered_swap_equals_dressed_form=bool(a2),
        A2_link_range_thirds=[span[0], span[-1]],
        A2_columns_checked=len(inside),
        charged_link_shift_thirds={"sigma+_a sigma-_b": 3, "sigma-_a sigma+_b": -3},
        A3_eigenvalues_of_g_I_minus_S={"triplet (3 states)": 0, "singlet": "2g = pi/2"},
        A3_pair_frequency_at_d_1_24="2*sqrt(g**2 + (1/24)**2) = sqrt(36*pi**2 + 1)/12",
        A3_pair_frequency_value=r12(pair_frequency),
        A3_pair_frequency_at_d_0=r12(2 * g),
        A3_pair_frequency_premise="|d| = 1/24 follows from d = q(2F + q)/216 with q = +-3 and F in {-3, 0, 3}. "
        "F is the change from the prepared seam value, with no absolute balanced initialization "
        "(material/electric-summary.json), so 1/24 assumes that the prepared seam reads zero absolutely. "
        "That reference is a supplied premise.",
        A4_six_level_max_error=a4,
        ladder_coefficients_in_units_of_g={"I": 0.5, "J+_a J-_b": -1.0, "J-_a J+_b": -1.0, "J3_a J3_b": -2.0},
        cartesian_coefficients_in_units_of_g={"I": 0.5, "J1_a J1_b": -2.0, "J2_a J2_b": -2.0, "J3_a J3_b": -2.0},
        current_current_form="g(I - S) = g/2 - 2g J_a.J_b with J = sigma/2. The Cartesian components J1J1, J2J2 "
        "and J3J3 carry 2g each (SU(2) invariance). In the ladder basis J+- = J1 +- i J2 the charged terms "
        "J+_a J-_b and J-_a J+_b carry g each and the neutral term J3_a J3_b carries 2g.",
    )


# ---------------------------------------------------------------- archive reads
def read_pairs(run):
    audit = json.loads((WEB / "observer-audit.json").read_bytes())
    history = json.loads((WEB / "long_13952.json").read_bytes())
    bosons = json.loads((WEB / "bosons.json").read_bytes())
    require(
        audit["manifest_sha256"] == history["manifest_sha256"] == MANIFEST
        and audit["history_sha256"] == digest(WEB / "long_13952.json")
        and len(audit["records"]) == 39,
        "receipts",
    )
    streams = {k: open(run / "material" / k, "rb") for k in WIDTHS}

    def block(name, row):
        streams[name].seek(row * WIDTHS[name])
        return streams[name].read(WIDTHS[name])

    pairs = []
    for rec, ex, bos in zip(
        audit["records"], history["examples"], bosons["pairs"], strict=True
    ):
        a, h, _ = rec["owners"]
        i, j, k = rec["rows"]
        require(
            sha256(
                b"".join(block(f, x) for f in audit["file_order"] for x in (i, j, k))
            ).hexdigest()
            == rec["source_sha256"],
            "native records",
        )
        _, s, u, _, t, v = ex["birth"]
        require(ex["owners"][:2] == [a, h] and bos["owners"] == [a, h], "owners")
        ea, eh = [
            np.frombuffer(block("electric.i8", x), "i1").astype(int).tolist()
            for x in (i, j)
        ]
        ra, rh = [np.frombuffer(block("rows.u8", x), "u1") for x in (i, j)]
        require(
            ea[s] == -eh[t] and sorted([ea[6], eh[6]]) == [-3, 0], "pair charge"
        )
        require(
            block("ports.u8", i)[s] == u and block("ports.u8", j)[t] == v, "ports"
        )
        labels = [LOW if c == -3 else UP for c in (ea[6], eh[6])]
        q = (-3 if labels[1] == LOW else 0) - (-3 if labels[0] == LOW else 0)
        require(
            bos["native"]["write_thirds"] == ea[s]
            and bos["native"]["exchange_change_thirds"] == q,
            "bosons.json agreement",
        )
        archived = {}
        for name, r in (("A", ra), ("H", rh)):
            archived[name] = dict(
                payload=int(r[2]),
                partner_slot=int(r[3]),
                terminal_status=int(r[22]),
                weak_axes=int(r[34]),
                weak_joint_raw=int(r[35]),
                weak_joint_corrected=int(r[36]),
                trial=int(r[29]),
                held_partner_axis=int(r[45]),
                held_partner_bits=int(r[46]),
            )
        pairs.append(
            dict(
                owners=[a, h],
                rows=[i, j],
                slots=[s, t],
                source_sha256=rec["source_sha256"],
                write_thirds=ea[s],
                labels=labels,
                exchange_change_thirds=q,
                archived_terminal_fields=archived,
            )
        )
    for f in streams.values():
        f.close()
    return pairs


# ---------------------------------------------------------------- (b) line shape
def line_reader(d, values):
    order = np.argsort(d)
    d, values = np.asarray(d)[order], np.asarray(values)[order]
    top = int(np.argmax(values))
    half = values[top] / 2

    def cross(step):
        k = top
        while 0 <= k + step < len(d) and values[k + step] >= half:
            k += step
        if not 0 <= k + step < len(d):
            return None
        x0, x1, y0, y1 = d[k], d[k + step], values[k], values[k + step]
        return x0 + (half - y0) * (x1 - x0) / (y1 - y0)

    left, right = cross(-1), cross(1)
    peaks = [
        r12(d[k])
        for k in range(1, len(d) - 1)
        if values[k] > values[k - 1] and values[k] >= values[k + 1] and values[k] >= half
    ]
    return dict(
        maximum=r12(values[top]),
        argmax=r12(d[top]),
        centre=None if left is None or right is None else r12((left + right) / 2),
        half_width=None if left is None or right is None else r12((right - left) / 2),
        peaks_above_half_maximum=peaks,
    )


def contact_closed(d, n):
    w = sqrt(G * G + d * d)
    return (G * sin(n * w) / w) ** 2


def line_shape(pairs, dynamics, electric):
    Sector = dynamics.Sector
    offsets = range(-130, 131)
    per_pair, classes = [], {}
    worst = 0.0
    for p in pairs:
        a, h = p["owners"]
        la, lh = p["labels"]
        f, q = p["write_thirds"], p["exchange_change_thirds"]
        ds, table = [], []
        for delta in offsets:
            field = f + delta
            sec = Sector([(a, h)], {a: la, h: lh}, [field])
            ia = sec.owners.index(a)
            d = ((field + q) ** 2 - field**2) / 216
            row = []
            for n in COUNTS:
                amp = sec.evolve(n)
                flip = float(
                    sum(abs(x) ** 2 for wd, x in zip(sec.words, amp) if wd[ia] != la)
                )
                worst = max(worst, abs(flip - contact_closed(d, n)))
                row.append(flip)
            ds.append(d)
            table.append(row)
        table = np.array(table)
        line12 = table.mean(axis=1)
        reader = line_reader(ds, line12)
        key = f"F={f},q={q}"
        centre_offset = -f - q / 2  # link value E = -q/2 has equal price on both words
        per_pair.append(
            dict(
                owners=[a, h],
                cls=key,
                d_if_prepared_seam_reads_0=r12(q * (2 * f + q) / 216),
                pair_frequency_if_prepared_seam_reads_0=r12(
                    2 * sqrt(G * G + (q * (2 * f + q) / 216) ** 2)
                ),
                centre_d=reader["centre"],
                half_width=reader["half_width"],
                centre_in_link_offset_thirds=centre_offset,
            )
        )
        if key not in classes:
            classes[key] = dict(
                pairs=0,
                d_grid=[r12(x) for x in ds],
                line_mean_counts_1_12=[r12(x) for x in line12],
                flip_n_1_12_at_selected_d={},
                reader=reader,
            )
            for target in (1 / 72, 1 / 24, G, 2 * G):
                k = int(np.argmin(abs(np.array(ds) - target)))
                classes[key]["flip_n_1_12_at_selected_d"][r12(ds[k])] = [
                    r12(x) for x in table[k]
                ]
        else:
            require(
                classes[key]["line_mean_counts_1_12"] == [r12(x) for x in line12],
                "pairs of one class read the same line",
            )
        classes[key]["pairs"] += 1
    require(worst < 1e-12, "B1 Sector against closed form")

    # Same line in d for every pair: compare classes on their common d values.
    union = {}
    for c in classes.values():
        for x, y in zip(c["d_grid"], c["line_mean_counts_1_12"]):
            union.setdefault(x, set()).add(y)
    require(all(len(v) == 1 for v in union.values()), "one line in d for all pairs")

    # Fine continuous grid with the closed form (supplied continuous offset).
    fine = np.arange(-252, 253) / 72
    contact12 = np.array([np.mean([contact_closed(x, n) for n in COUNTS]) for x in fine])
    contact_long = 0.5 * G * G / (G * G + fine**2)
    contact = line_reader(fine, contact12)
    contact_inf = line_reader(fine, contact_long)
    dsym, gsym = sp.symbols("d g", positive=True)
    hwhm = sp.solve(sp.Eq(gsym**2 / (2 * (gsym**2 + dsym**2)), sp.Rational(1, 4)), dsym)
    require(hwhm == [gsym], "B2 long-count half-width is g")
    require(
        len(contact["peaks_above_half_maximum"]) == 1
        and abs(contact["centre"]) < 0.01
        and abs(contact["half_width"] / G - 1) < 0.15,
        "B2 contact line",
    )
    for key, c in classes.items():
        rd = c["reader"]
        require(
            len(rd["peaks_above_half_maximum"]) == 1
            and abs(rd["centre"]) < 0.01
            and abs(rd["half_width"] / G - 1) < 0.15,
            "B2 contact line on the native grid " + key,
        )

    # B3: supplied mediator ladder i -> m -> f, same g, ends priced -d and +d, m at M.
    def ladder(d, m):
        h = np.array([[-d, -G, 0], [-G, m, -G], [0, -G, d]], complex)
        u = expm(-1j * h)
        v = np.array([1, 0, 0], complex)
        a_flip, h_recv = [], []
        for _ in COUNTS:
            v = u @ v
            a_flip.append(abs(v[1]) ** 2 + abs(v[2]) ** 2)
            h_recv.append(abs(v[2]) ** 2)
        return np.mean(a_flip), np.mean(h_recv), max(a_flip)

    med = np.array([ladder(x, M_CONTROL) for x in fine])
    mediator_a = line_reader(fine, med[:, 0])
    mediator_h = line_reader(fine, med[:, 1])
    shifted = [x for x in mediator_a["peaks_above_half_maximum"] if abs(abs(x) - M_CONTROL) < 0.25]
    require(shifted, "B3 mediator control shows a shifted line")
    central = [x for x in mediator_h["peaks_above_half_maximum"] if abs(x) < 0.25]

    # B4: blank and reversal.
    blank = 0.0
    for la in (UP, LOW):
        for delta in (-40, -3, 0, 3, 40):
            sec = Sector([(0, 1)], {0: la, 1: la}, [delta])
            for n in COUNTS:
                amp = sec.evolve(n)
                blank = max(
                    blank,
                    float(sum(abs(x) ** 2 for wd, x in zip(sec.words, amp) if wd[0] != la)),
                )
    require(blank == 0.0 and all(len(s.words) == 1 for s in [Sector([(0, 1)], {0: 4, 1: 4}, [0])]), "B4 blank")
    # Reversal: the first pair with its two observed labels exchanged, same offsets.
    p0 = pairs[0]
    a, h = p0["owners"]
    la, lh = p0["labels"][::-1]
    f = p0["write_thirds"]
    q = -p0["exchange_change_thirds"]
    rd, rl = [], []
    for delta in offsets:
        sec = Sector([(a, h)], {a: la, h: lh}, [f + delta])
        ia = sec.owners.index(a)
        row = []
        for n in COUNTS:
            amp = sec.evolve(n)
            row.append(float(sum(abs(x) ** 2 for wd, x in zip(sec.words, amp) if wd[ia] != la)))
        rd.append(((f + delta + q) ** 2 - (f + delta) ** 2) / 216)
        rl.append(np.mean(row))
    rev = line_reader(rd, rl)
    original = classes[per_pair[0]["cls"]]["reader"]
    require(
        abs(rev["centre"]) < 0.01 and abs(rev["half_width"] - original["half_width"]) < 1e-9,
        "B4 reversal gives the same line in d",
    )
    reversal = dict(
        labels=[la, lh],
        reader=rev,
        centre_in_link_offset_thirds=-f - q / 2,
        original_centre_in_link_offset_thirds=-f + q / 2,
    )
    # Largest per-count transfer at d = 0 (off the native grid), on the native grid and at |d| = 1/24.
    at_zero = max(contact_closed(0.0, n) for n in COUNTS)
    best = max((contact_closed(x, n), abs(x), n) for x in union for n in COUNTS)
    at_1_24 = max(contact_closed(1 / 24, n) for n in COUNTS)
    require(0.0 not in union and at_zero > 1 - 1e-12 and best[0] < at_zero, "B5 d = 0 is off the native grid")
    return dict(
        finite_implication="An isolated A-H pair has a two-word orbit, so its line is the isolated-contact formula "
        "(g sin(nw)/w)^2 of v4 SPEC line 34 for every pair, offset and count, with the declared g = pi/4 and price "
        "E^2/108. A finite-energy resonance needs a third word, which the two-home preparation excludes by "
        "construction. The mediator control shows that the reader would resolve a third level; this preparation "
        "has none. The line and its exclusion are declared, not outcomes of the process.",
        seam_reference_premise="F counts thirds of e from the prepared seam value, with no absolute balanced "
        "initialization (material/electric-summary.json). Placing the archived pairs at |d| = 1/24 assumes that "
        "the prepared seam reads zero absolutely. That premise is supplied.",
        grid_link_offsets_thirds=[offsets[0], offsets[-1]],
        native_d_step=r12(1 / 36),
        B1_max_abs_error_sector_vs_closed_form=worst,
        classes=classes,
        per_pair=per_pair,
        contact_fine_grid=dict(
            d_min=r12(fine[0]), d_max=r12(fine[-1]), d_step=r12(1 / 72),
            line_mean_counts_1_12=contact,
            line_long_counts=contact_inf,
            long_count_form="L(d) = g^2 / (2 (g^2 + d^2)), half-width g (SymPy)",
        ),
        unitarity=dict(
            largest_transfer_counts_1_12_at_d_0=r12(at_zero),
            d_0_needs="a half-integer link offset, off the native grid",
            largest_transfer_counts_1_12_on_native_grid=r12(best[0]),
            native_grid_abs_d_of_largest_transfer=r12(best[1]),
            native_grid_count_of_largest_transfer=best[2],
            largest_transfer_counts_1_12_at_abs_d_1_24=r12(at_1_24),
            count_mean_height_at_line_centre=r12(contact["maximum"]),
            declared_property="two contacts give S at g = pi/4 (v4 SPEC line 30), so at d = 0 the transfer reaches 1 at count 2",
            two_word_orbit="one dressed singlet (generator eigenvalue 2g) and one dressed triplet state (eigenvalue 0); "
            "the transfer is their interference. Calling 1 the unitarity limit of a single resonant channel is an analogy.",
        ),
        mediator_control=dict(
            role="reader check on a supplied model; it is not the law",
            model="supplied ladder H = [[-d,-g,0],[-g,M,-g],[0,-g,d]], g = pi/4, M = 2.0",
            reader_A_changed=mediator_a,
            reader_H_received=mediator_h,
            shifted_peaks_within_0_25_of_M=shifted,
            central_peak_H_received=central,
        ),
        B4_blank_max_flip=blank,
        B4_reversal=reversal,
        pair_frequency=dict(
            value=r12(2 * sqrt(G * G + (1 / 24) ** 2)),
            closed_form="2 sqrt(g^2 + d^2) = sqrt(36 pi^2 + 1)/12 at g = pi/4 and |d| = 1/24",
            d_premise="|d| = 1/24 follows from the declared price E^2/108 with Delta = 3 and the supplied premise that "
            "the prepared seam reads zero absolutely",
            at_line_centre="2g = pi/2",
            reading="splitting of the two eigenvalues of the 2x2 generator on the two-word orbit: the dressed "
            "singlet-triplet splitting 2g, widened by the detuning",
        ),
    )


# ---------------------------------------------------------------- (c) isospin
PAULI = {
    "X": np.array([[0, 1], [1, 0]], complex),
    "Y": np.array([[0, -1j], [1j, 0]], complex),
    "Z": np.array([[1, 0], [0, -1]], complex),
}
LBL = {UP: 0, LOW: 1}


def matter_correlations(rho):
    return {
        k: r12(np.real(np.trace(rho @ np.kron(P, P)))) for k, P in PAULI.items()
    }


def law_isospin(electric):
    q = electric.CHARGE_THIRDS

    def strict_state(left, right, f0, sign=1):
        terms = electric.repair_terms(left, right, f0)
        state = {}
        for t in terms:
            amp = complex(t.amplitude)
            if t.left == LOW:
                amp *= sign  # sign=-1 builds the supplied dressed triplet control
            state[(t.left, t.right, t.flux, t.collar)] = amp
        require(abs(sum(abs(a) ** 2 for a in state.values()) - 1) < 1e-15, "norm")
        return state

    def readers(state):
        keys = list(state)
        # matter only: trace link and collar
        rho = np.zeros((4, 4), complex)
        for k1, k2 in itertools.product(keys, repeat=2):
            if k1[2:] == k2[2:]:
                i = 2 * LBL[k1[0]] + LBL[k1[1]]
                j = 2 * LBL[k2[0]] + LBL[k2[1]]
                rho[i, j] += state[k1] * np.conj(state[k2])
        matter = matter_correlations(rho)
        # connected: charge-conserving part of P x P, dressed by the outward link shift at a
        connected = {}
        for name, P in PAULI.items():
            pp = np.kron(P, P)
            total = 0
            for (x, y, e, c), amp in state.items():
                for x2, y2 in itertools.product((UP, LOW), repeat=2):
                    if q[x2] + q[y2] != q[x] + q[y]:
                        continue
                    m = pp[2 * LBL[x2] + LBL[y2], 2 * LBL[x] + LBL[y]]
                    target = (x2, y2, e + q[x2] - q[x], c)
                    total += np.conj(state.get(target, 0)) * m * amp
            connected[name] = r12(np.real(total))
        # registered exchange sign on the formation link
        sign = 0
        for (x, y, e, c), amp in state.items():
            t = electric.swap_term(x, y, e)
            sign += np.conj(state.get((t.left, t.right, t.flux, c), 0)) * amp
        # after the sharp charge read: project the link on each outcome
        outcomes = sorted({k[2] for k in keys})
        after = []
        for e in outcomes:
            part = {k: v for k, v in state.items() if k[2] == e}
            w = sum(abs(v) ** 2 for v in part.values())
            part = {k: v / sqrt(w) for k, v in part.items()}
            rho_e = np.zeros((4, 4), complex)
            for k1, k2 in itertools.product(part, repeat=2):
                if k1[2:] == k2[2:]:
                    rho_e[2 * LBL[k1[0]] + LBL[k1[1]], 2 * LBL[k2[0]] + LBL[k2[1]]] += part[k1] * np.conj(part[k2])
            after.append((w, matter_correlations(rho_e)))
        after_mean = {
            k: r12(sum(w * c[k] for w, c in after)) for k in PAULI
        }
        sigma_dot = sum(connected.values())
        return dict(
            connected=connected,
            connected_sigma_dot_sigma=r12(sigma_dot),
            connected_isospin_one_weight=r12((sigma_dot + 3) / 4),
            matter_only=matter,
            matter_only_isospin_one_weight=r12((sum(matter.values()) + 3) / 4),
            exchange_sign_on_formation_link=r12(np.real(sign)),
            after_sharp_read_link_outcomes_thirds=outcomes,
            after_sharp_read_outcome_probabilities=[r12(w) for w, _ in after],
            after_sharp_read_mean=after_mean,
        )

    results = {}
    for name, (left, right) in {"double_at_a": (DOUBLE, VAC), "double_at_b": (VAC, DOUBLE)}.items():
        for f0 in (-3, 0, 5):
            results[f"{name},F0={f0}"] = readers(strict_state(left, right, f0))
    law = copy.deepcopy(results["double_at_a,F0=0"])  # a separate block, not an alias of the orientation entry
    require(
        all(r["connected"] == {"X": -1.0, "Y": -1.0, "Z": -1.0} for r in results.values())
        and all(r["matter_only"] == {"X": 0.0, "Y": 0.0, "Z": -1.0} for r in results.values())
        and all(r["after_sharp_read_mean"] == {"X": 0.0, "Y": 0.0, "Z": -1.0} for r in results.values())
        and all(r["exchange_sign_on_formation_link"] == -1.0 for r in results.values()),
        "C2 law state",
    )
    control = readers(strict_state(DOUBLE, VAC, 0, sign=-1))
    require(
        control["connected"] == {"X": 1.0, "Y": 1.0, "Z": -1.0}
        and control["matter_only"] == {"X": 0.0, "Y": 0.0, "Z": -1.0}
        and control["exchange_sign_on_formation_link"] == 1.0,
        "C2 dressed triplet control",
    )
    # untreated copy: double and vacancy before the write; the exchange sign reads 0
    untreated = 0
    t = electric.swap_term(DOUBLE, VAC, 0)
    untreated = 1.0 if (t.left, t.right, t.flux) == (DOUBLE, VAC, 0) else 0.0
    # C1: reader on ideal inputs, no link
    ideal = {}
    s = np.array([0, 1, -1, 0]) / sqrt(2)
    t0 = np.array([0, 1, 1, 0]) / sqrt(2)
    ideal["singlet"] = matter_correlations(np.outer(s, s))
    ideal["triplet_m0"] = matter_correlations(np.outer(t0, t0))
    mix = np.diag([0, 0.5, 0.5, 0]).astype(complex)
    ideal["mixture"] = matter_correlations(mix)
    require(
        ideal["singlet"] == {"X": -1.0, "Y": -1.0, "Z": -1.0}
        and ideal["triplet_m0"] == {"X": 1.0, "Y": 1.0, "Z": -1.0}
        and ideal["mixture"] == {"X": 0.0, "Y": 0.0, "Z": -1.0},
        "C1 reader controls",
    )
    return dict(
        C1_ideal_inputs=ideal,
        C2_law_strict_pair=law,
        C2_all_orientations_and_fields=results,
        C2_supplied_dressed_triplet_control=control,
        untreated_copy_exchange_sign=untreated,
        amplitudes="charged_write: +1/2 (upper, lower), -1/2 (lower, upper) per collar coin",
    )


# ---------------------------------------------------------------- (c) archive census
def load_table(rer):
    raw = gzip.decompress((rer / "model/candidate_laws/reciprocal_seam/coupled/tables.bin.gz").read_bytes())
    require(sha256(raw).hexdigest() == TABLE and raw[:8] == b"RSCPv2\0\0", "pinned table")
    off = 8 + 20736 + 3600 + 60 + 120 + 1440
    nprob = 120 * 157 * 24 * 2
    ncorr = 120 * 157 * 3 * 3 * 2
    require(len(raw) == off + 8 * (nprob + ncorr), "table length")
    corr = np.frombuffer(raw, "<f8", count=ncorr, offset=off + 8 * nprob).reshape(120, 157, 3, 3, 2)
    return corr


def census(run, corr, limit=None):
    """Stream the archive once. `limit` (testing only) stops early and skips the digest check.

    Returns the analyzer census of the strict pairs (part c) and the port census of the core gateways (part f).
    """
    total_rows = N_OWNERS if limit is None else min(limit, N_OWNERS)
    names = ["rows.u8", "core-mask.u8", "neighbors.u32", "electric.i8", "ports.u8"]
    files = {n: open(run / "material" / n, "rb") for n in names}
    hashes = {n: sha256() for n in names}
    K = 120 * 157 * 3 * 3 * 2
    n_cell = np.zeros(K, np.int64)
    eq_raw = np.zeros(K, np.int64)
    eq_cor = np.zeros(K, np.int64)
    status = np.zeros(256, np.int64)
    partner_status = np.zeros(256, np.int64)
    ports_both = np.zeros(4 * 12, np.int64)
    ports_once = np.zeros(4 * 12, np.int64)
    core_bits = np.zeros((N_OWNERS + 7) // 8, np.uint8)  # core mask of the rows streamed so far, packed
    symmetry = Counter()
    tallies = []
    totals = Counter()
    chunk = 1 << 21
    for start in range(0, total_rows, chunk):
        n = min(chunk, total_rows - start)
        buf = {}
        for name in names:
            raw = files[name].read(n * WIDTHS[name])
            require(len(raw) == n * WIDTHS[name], "short read")
            hashes[name].update(raw)
            buf[name] = raw
        rows = np.frombuffer(buf["rows.u8"], "u1").reshape(n, 48)
        core = np.frombuffer(buf["core-mask.u8"], "u1") == 1
        nbr = np.frombuffer(buf["neighbors.u32"], "<u4").reshape(n, 3)
        el = np.frombuffer(buf["electric.i8"], "i1").reshape(n, 8)
        pt = np.frombuffer(buf["ports.u8"], "u1").reshape(n, 3)
        core_bits[start // 8 : start // 8 + (n + 7) // 8] = np.packbits(core)
        formed = core & (rows[:, 2] == 2)
        status += np.bincount(rows[formed, 22], minlength=256)
        act = formed & (rows[:, 22] == 1) & (rows[:, 47] == 1)
        idx = np.flatnonzero(act)
        r = rows[idx]
        own = (r[:, 34] & 3).astype(np.int64)
        held = (r[:, 34] >> 2).astype(np.int64)
        trial = r[:, 29].astype(np.int64)
        chart = r[:, 24].astype(np.int64)
        same = (r[:, 23] == r[:, 3]).astype(np.int64)
        require(np.all(own < 3) and np.all(held < 3) and np.all(chart < 120) and np.all(trial < 157), "fields")
        rq = (r[:, 35] & 1) == ((r[:, 35] >> 1) & 1)
        cq = (r[:, 36] & 1) == ((r[:, 36] >> 1) & 1)
        cell = (((chart * 157 + trial) * 3 + own) * 3 + held) * 2 + same
        nc = np.bincount(cell, minlength=K)
        n_cell += nc
        eq_raw += np.rint(np.bincount(cell, weights=rq.astype(np.float64), minlength=K)).astype(np.int64)
        eq_cor += np.rint(np.bincount(cell, weights=cq.astype(np.float64), minlength=K)).astype(np.int64)
        # reciprocal records at the passive partner, when it lies in this chunk
        p = nbr[idx, r[:, 3]].astype(np.int64)
        inside = (p >= start) & (p < start + n)
        pl = p[inside] - start
        pr = rows[pl]
        ri = r[inside]
        back = nbr[pl, pr[:, 3]].astype(np.int64) == idx[inside] + start
        bits = ((ri[:, 35] >> 1) & 1) | (((ri[:, 36] >> 1) & 1) << 1)
        mirror = (pr[:, 45] == (ri[:, 34] >> 2)) & (pr[:, 46] == bits) & (pr[:, 2] == 2) & back
        partner_status += np.bincount(pr[:, 22], minlength=256)
        ea = el[idx[inside], 6].astype(int)
        ep = el[pl, 6].astype(int)
        sharp = ((ea == 0) & (ep == -3)) | ((ea == -3) & (ep == 0))
        # (f) ports by decision on every internal gateway of a core owner
        ci = np.flatnonzero(core)
        gr = rows[ci, 4:7]
        pc = pt[ci]
        for s in range(3):
            valid = gr[:, s] != 255
            i_loc = ci[valid]
            dec = (gr[valid, s] >> 4).astype(np.int64)
            prt = pc[valid, s].astype(np.int64)
            ports_both += np.bincount(dec * 12 + prt, minlength=48)
            # once per gateway: at the lower-address end, or at this end when the other end is outside the core
            i_glob = i_loc + start
            j = nbr[i_loc, s].astype(np.int64)
            require(np.all(j < N_OWNERS) and np.all(j != i_glob), "gateway neighbours")
            keep = j > i_glob
            earlier = j[~keep]
            keep[~keep] = ((core_bits[earlier >> 3] >> (7 - (earlier & 7))) & 1) == 0
            ports_once += np.bincount(dec[keep] * 12 + prt[keep], minlength=48)
            # both ends of a core-core gateway inside this chunk: one decision?
            here = (j >= start) & (j < start + n)
            jj = j[here] - start
            mine = i_glob[here]
            other_core = core[jj]
            jj, mine, dec_here = jj[other_core], mine[other_core], dec[here][other_core]
            points_back = nbr[jj] == mine.astype(np.uint32)[:, None]
            one_slot = points_back.sum(axis=1) == 1
            other = rows[jj, 4 + points_back.argmax(axis=1)]
            agree = one_slot & (other != 255) & ((other >> 4) == dec_here)
            symmetry["core_core_gateway_ends_in_chunk"] += int(len(jj))
            symmetry["same_decision_at_the_other_end"] += int(agree.sum())
            del here, jj, mine, other_core, dec_here, points_back, one_slot, other, agree
        t = dict(
            start=start,
            rows=n,
            formed_core=int(formed.sum()),
            active=int(len(idx)),
            idle_corrected_equal=int(cq[trial == 0].sum()),
            idle=int((trial == 0).sum()),
            partners_in_chunk=int(inside.sum()),
            mirror_ok=int(mirror.sum()),
            sharp_ok=int(sharp.sum()),
        )
        tallies.append(t)
        for k, v in t.items():
            if k not in ("start", "rows"):
                totals[k] += v
    for f in files.values():
        f.close()
    meta = json.loads((run / "manifest.json").read_bytes())["files"]
    file_sha = {n: hashes[n].hexdigest() for n in names}
    if limit is None:
        for n in names:
            require(file_sha[n] == meta[f"level202-r13952/material/{n}"]["sha256"], "manifest digest " + n)
    require(totals["mirror_ok"] == totals["partners_in_chunk"], "C4 reciprocal records")
    require(totals["sharp_ok"] == totals["partners_in_chunk"], "C5 sharp read anticorrelated")

    n5 = n_cell.reshape(120, 157, 3, 3, 2)
    raw5 = eq_raw.reshape(120, 157, 3, 3, 2)
    cor5 = eq_cor.reshape(120, 157, 3, 3, 2)

    def corr_ci(n, eq):
        if n == 0:
            return None
        p = eq / n
        z = 1.959963984540054
        den = 1 + z * z / n
        mid = (p + z * z / (2 * n)) / den
        half = z * sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / den
        return dict(n=int(n), C=r12(2 * p - 1), C_95=[r12(2 * (mid - half) - 1), r12(2 * (mid + half) - 1)])

    axes = "XYZ"
    idle_corrected = {
        axes[a] + axes[b]: corr_ci(n5[:, 0, a, b, :].sum(), cor5[:, 0, a, b, :].sum())
        for a in range(3)
        for b in range(3)
    }
    idle_raw = {
        axes[a] + axes[b]: corr_ci(n5[:, 0, a, b, :].sum(), raw5[:, 0, a, b, :].sum())
        for a in range(3)
        for b in range(3)
    }
    # The idle Z row of both arms split by route, against the table values on the core charts 30 and 31.
    idle_z_by_route = {}
    for k, (arm, eq5) in enumerate((("raw", raw5), ("corrected", cor5))):
        idle_z_by_route[arm] = {
            f"held {axes[b]}, {route}": dict(
                **(corr_ci(n5[:, 0, 2, b, s].sum(), eq5[:, 0, 2, b, s].sum()) or {}),
                table_charts_30_31=[r12(corr[c, 0, 2, b, k]) for c in (30, 31)],
            )
            for b in range(3)
            for s, route in ((1, "route = formation partner"), (0, "other route"))
        }
    xy_any = {
        arm: corr_ci(n5[:, :, :2].sum(), (raw5 if arm == "raw" else cor5)[:, :, :2].sum())
        for arm in ("raw", "corrected")
    }
    # predicted correlation per cell from the producer rule and the pinned table
    pred = np.zeros((120, 157, 3, 3, 2, 2))
    for arm in range(2):
        for a in range(3):
            for b in range(3):
                for s in range(2):
                    use = a == 2 and (s == 1 or b == 2)
                    if use:
                        pred[:, :, a, b, s, arm] = corr[:, :, a, b, arm]
    chi = {}
    for arm, eq in (("raw", raw5), ("corrected", cor5)):
        p_eq = (1 + pred[..., 0 if arm == "raw" else 1]) / 2
        mask = n5 > 0
        det = mask & ((p_eq < 1e-12) | (p_eq > 1 - 1e-12))
        violations = int(np.sum(eq[det] != np.rint(n5[det] * p_eq[det])))
        rnd = mask & ~det
        x = (eq[rnd] - n5[rnd] * p_eq[rnd]) ** 2 / (n5[rnd] * p_eq[rnd] * (1 - p_eq[rnd]))
        chi[arm] = dict(
            cells=int(rnd.sum()),
            chi_square=r12(x.sum()),
            deterministic_cells=int(det.sum()),
            deterministic_violations=violations,
        )

    # Slope fits C = kappa T in the cells where the table value T is nonzero (method of the audit of
    # 14 December 2026). The producer turns the stock of the active (lower-address) end and keeps its partner as
    # an untouched reference (coupled_run.cpp:279-280), so a state with correlation matrix M reads C = R M with
    # T = -R. Own Z, held X or Y: singlet T, link-traced mixture 0, triplet m = 0 -T. Own X or Y, held Z: all three T.
    def kappa_fit(owns, helds, s, arm):
        eq5 = raw5 if arm == 0 else cor5
        num = den = 0.0
        cells = reads = 0
        chis = {1: 0.0, 0: 0.0, -1: 0.0}
        for o in owns:
            for b in helds:
                T = corr[:, :, o, b, arm]
                N = n5[:, :, o, b, s]
                E = eq5[:, :, o, b, s]
                m = (N > 0) & (np.abs(T) > 1e-9)
                Nm, Em, Tm = N[m].astype(np.float64), E[m].astype(np.float64), T[m]
                C = 2 * Em / Nm - 1
                num += float(np.sum(Nm * C * Tm))
                den += float(np.sum(Nm * Tm**2))
                cells += int(m.sum())
                reads += int(N[m].sum())
                for k in chis:
                    pk = np.clip((1 + k * Tm) / 2, 1e-9, 1 - 1e-9)
                    chis[k] += float(np.sum((Em - Nm * pk) ** 2 / (Nm * pk * (1 - pk))))
        return dict(
            cells=cells,
            reads=reads,
            kappa=r12(num / den) if den else None,
            kappa_standard_error=r12(1 / sqrt(den)) if den else None,
            chi_square={
                f"kappa = {k}": dict(chi_square=r12(v), dof=cells,
                                     p_value=float(chi2_distribution.sf(v, cells)) if cells else None)
                for k, v in chis.items()
            },
        )

    Z, X, Y = 2, 0, 1
    zrow = {"singlet": 1, "link-traced mixture": 0, "triplet m = 0": -1}
    xyrow = {"singlet": 1, "link-traced mixture": 1, "triplet m = 0": 1}
    groups = {
        "own Z, held X or Y, route = formation partner": ([Z], [X, Y], 1, zrow, 1),
        "own Z, held X or Y, other route": ([Z], [X, Y], 0, zrow, 0),
        "own X or Y, held Z, route = formation partner": ([X, Y], [Z], 1, xyrow, 0),
        "own X or Y, held Z, other route": ([X, Y], [Z], 0, xyrow, 0),
    }
    kappa_fits = {}
    for name, (owns, helds, s, states, producer) in groups.items():
        kappa_fits[name] = dict(
            kappa_predicted_by_state=states,
            kappa_written_by_producer_rule=producer,
            raw=kappa_fit(owns, helds, s, 0),
            corrected=kappa_fit(owns, helds, s, 1),
        )
    def k4(x, sign=""):
        return "n/a" if x is None else format(x, sign + ".4f")

    zp = kappa_fits["own Z, held X or Y, route = formation partner"]
    zo = kappa_fits["own Z, held X or Y, other route"]
    xz = [kappa_fits[f"own X or Y, held Z, {r}"][arm]["kappa"] for r in ("route = formation partner", "other route")
          for arm in ("raw", "corrected")]
    xz = [x for x in xz if x is not None] or [None]
    archive_reading = dict(
        rotation_side="The pinned table is the singlet's value -R, and on the singlet a rotation of either analyzer "
        "gives the same value. For any other state the side matters. The producer turns the stock of the lower-address "
        "end and keeps its partner as an untouched reference until readout (coupled_run.cpp:279-280); the active half "
        "(terminal status 1) is that end. A state with correlation matrix M then reads C = R M.",
        statement=(
            "In own-Z, held-X/Y cells this gives the table value T for the singlet, 0 for the link-traced mixture and "
            "-T for the triplet m = 0. On the formation route the archive follows T: kappa = "
            f"{k4(zp['raw']['kappa'])} +- {k4(zp['raw']['kappa_standard_error'])} (raw arm, {zp['raw']['cells']} cells, "
            f"{zp['raw']['reads']:,} reads) and {k4(zp['corrected']['kappa'])} +- "
            f"{k4(zp['corrected']['kappa_standard_error'])} (corrected arm, {zp['corrected']['cells']} cells, "
            f"{zp['corrected']['reads']:,} reads). On another route it reads 0 (kappa {k4(zo['raw']['kappa'], '+')} raw, "
            f"{k4(zo['corrected']['kappa'], '+')} corrected). In own-X/Y, held-Z cells all three states give T and the "
            f"archive reads 0 (kappa from {k4(min(xz), '+')} to {k4(max(xz), '+')}): the producer's apparatus rule. Only the "
            "corrected idle reader ties the three states, because there the table's Z row is (0, 0, -1). Every archived "
            "weak value is set by the producer's declared table and rule, and no cell reads an isospin-one state."
        ),
    )
    zz_raw_by_chart = {}
    for c in np.flatnonzero(n5[:, 0, 2, 2, :].sum(axis=1)):
        n = n5[c, 0, 2, 2, :].sum()
        eq = raw5[c, 0, 2, 2, :].sum()
        zz_raw_by_chart[int(c)] = dict(**corr_ci(n, eq), table_corr=r12(corr[c, 0, 2, 2, 0]))

    def port_table(counts):
        hist = counts.reshape(4, 12)
        used = np.flatnonzero(hist[0] + hist[1] > 0)  # core gateways use six of the twelve native ports
        chi2, pval, dof, _ = chi2_contingency(np.array([hist[1, used], hist[0, used]]))
        return dict(
            strict=hist[1].tolist(),
            quiet=hist[0].tolist(),
            abstained=hist[3].tolist(),
            ports_used=used.tolist(),
            strict_share_by_port=[r12(s / (s + q)) if s + q else None for s, q in zip(hist[1], hist[0])],
            strict_share_all_used_ports=r12(hist[1, used].sum() / (hist[0, used].sum() + hist[1, used].sum())),
            chi_square_strict_vs_quiet=r12(chi2),
            dof=int(dof),
            p_value=float(pval),
        )

    analyzers = dict(
        input_sha256=file_sha,
        streamed_rows=total_rows,
        chunk_rows=chunk,
        formed_core_halves_by_terminal_status={str(k): int(v) for k, v in enumerate(status) if v},
        totals=dict(totals),
        partner_terminal_status={str(k): int(v) for k, v in enumerate(partner_status) if v},
        idle_trial_corrected_arm=idle_corrected,
        idle_trial_raw_arm=idle_raw,
        idle_Z_row_by_route=idle_z_by_route,
        all_trials_active_X_or_Y=xy_any,
        idle_raw_ZZ_by_chart=zz_raw_by_chart,
        producer_rule_fit=chi,
        kappa_fits=kappa_fits,
        archive_reading=archive_reading,
        pinned_table_trial0_corr={
            str(c): {arm: [[r12(corr[c, 0, a, b, k]) for b in range(3)] for a in range(3)]
                     for k, arm in enumerate(("raw", "corrected"))}
            for c in (30, 31)
        },
        producer_rule="corr = table[chart, trial, own, held, arm] if own == Z and (route == partner or held == Z) else 0",
        chunk_tallies=tallies,
    )
    ports = dict(
        input_sha256={n: file_sha[n] for n in ("rows.u8", "core-mask.u8", "neighbors.u32", "ports.u8")},
        streamed_rows=total_rows,
        once_per_gateway=dict(
            rule="each gateway counted once: at its lower-address end, or at its core end when the other end is "
            "outside the core; the port is the counting end's native port",
            **port_table(ports_once),
        ),
        both_ends=dict(
            rule="every gateway end of a core owner; a core-core gateway enters twice, so the counts are not "
            "independent and the chi-square is approximate",
            **port_table(ports_both),
        ),
        decision_at_both_ends=dict(symmetry),
    )
    return analyzers, ports


# ---------------------------------------------------------------- (d) charge reach
def charge_reach(electric):
    q = electric.CHARGE_THIRDS
    names = {0: "vacancy", 1: "colour 1", 2: "colour 2", 3: "colour 3", 4: "weak upper", 5: "weak lower"}
    table = []
    for a, b in itertools.permutations(range(6), 2):
        t = electric.swap_term(a, b, 0)
        table.append(dict(a=names[a], b=names[b], link_change_thirds=t.flux, charge_moved_a_to_b_thirds=q[a] - q[b]))
    weak = sorted({row["link_change_thirds"] for row in table if row["a"] in ("vacancy", "weak upper", "weak lower") and row["b"] in ("vacancy", "weak upper", "weak lower")})
    allv = sorted({row["link_change_thirds"] for row in table})
    require(weak == [-3, 0, 3] and allv == [-4, -3, -1, 0, 1, 3, 4], "D1 reach")
    carriers = sorted({(row["a"], row["b"]) for row in table if row["link_change_thirds"] and row["a"] in ("vacancy", "weak upper", "weak lower") and row["b"] in ("vacancy", "weak upper", "weak lower")})
    require(all("weak lower" in c for c in carriers), "only the lower carries weak charge")
    # D2: one contact described from either end. Read from A, the word is |a, b> with outward link reading E at A;
    # read from B, it is |b, a> with outward reading -E at B. Both descriptions must give one record.
    cases, distinct = 0, set()
    for a, b in itertools.permutations((VAC, UP, LOW), 2):
        for e in range(-9, 10):
            from_a = electric.swap_term(a, b, e)
            from_b = electric.swap_term(b, a, -e)
            records = {(from_a.left, from_a.right, from_a.flux), (from_b.right, from_b.left, -from_b.flux)}
            require(len(records) == 1, f"D2 one record for the contact ({a}, {b}) at E = {e}")
            distinct.add(len(records))
            cases += 1
    lower_to_b = electric.swap_term(LOW, UP, 0)  # A holds the lower: -e moves from A to B
    upper_from_b = electric.swap_term(UP, LOW, 0)  # the same contact read from B: +e moves from B to A
    return dict(
        all_link_changes_thirds=allv,
        weak_label_link_changes_thirds=weak,
        weak_charge_carrying_pairs=[list(c) for c in carriers],
        table=table,
        D2_orientation_cases=cases,
        D2_cases_range="ordered pairs of distinct weak labels {vacancy, upper, lower}, outward link reading E = -9 ... 9",
        D2_records_per_contact=sorted(distinct),
        D2_example={
            "-e from A to B, read from A": [lower_to_b.left, lower_to_b.right, lower_to_b.flux],
            "+e from B to A, read from B": [upper_from_b.left, upper_from_b.right, upper_from_b.flux],
        },
    )


# ---------------------------------------------------------------- (e) range
def range_test(dynamics):
    Sector = dynamics.Sector
    out = {}
    # The vacancy path at r = 3 was added after the audit, to test whether the R3 criterion can be met.
    media = {1: [UP], 2: [UP, VAC, 1], 3: [UP, VAC]}
    for r in (1, 2, 3):
        for medium in media[r]:
            owners = list(range(r + 1))
            labels = {0: UP, r: LOW}
            for k in range(1, r):
                labels[k] = medium
            path = [(k, k + 1) for k in range(r)]
            for order_name, edges in (("toward A first", path[::-1]), ("from A first", path)):
                sec = Sector(edges, labels, [0] * len(edges))
                target = tuple(LOW if o == 0 else UP if o == r else labels[o] for o in sec.owners)
                start = sec.initial
                ti = sec.words.index(target) if target in sec.words else None
                probs = []
                for n in range(1, 13):
                    amp = sec.evolve(n)
                    probs.append(0.0 if ti is None else float(abs(amp[ti]) ** 2))
                first = next((n for n, p in zip(range(1, 13), probs) if p > 1e-15), None)
                simultaneous = sec.simultaneous(1).get(target, 0.0) if ti is not None else 0.0
                inter = [
                    dict(word=list(w), links=list(f), price=r12(sum(x * x for x in f) / 108))
                    for w, f in zip(sec.words, sec.fluxes)
                    if w not in (start, target)
                ]
                # words of one level share one electric price; the price is an integer sum of squares over 108
                levels = Counter(sum(x * x for x in f) for w, f in zip(sec.words, sec.fluxes) if w not in (start, target))
                out[f"r={r},medium={medium},{order_name}"] = dict(
                    count_1_exchange_probability=probs[0],
                    exchange_probability_counts_1_12=[r12(x) for x in probs],
                    first_count_nonzero=first,
                    simultaneous_counterfactual_count_1=r12(simultaneous),
                    words=len(sec.words),
                    intermediate_words=inter,
                    largest_degenerate_level=max(levels.values(), default=0),
                )
    v1 = out["r=1,medium=4,toward A first"]["count_1_exchange_probability"]
    require(v1 > 0, "r=1 contact")
    for key, val in out.items():
        if not key.startswith("r=1"):
            require(val["count_1_exchange_probability"] == 0.0, "R1 contact per count " + key)
    require(out["r=2,medium=4,toward A first"]["simultaneous_counterfactual_count_1"] > 0, "R2 positive control")
    require(
        out["r=2,medium=4,toward A first"]["first_count_nonzero"] == 2
        and out["r=3,medium=4,toward A first"]["first_count_nonzero"] == 3,
        "R3 one home per count",
    )
    up = {r: out[f"r={r},medium=4,toward A first"] for r in (1, 2, 3)}
    registered = {
        f"P({r})/P(1)": r12(up[r]["count_1_exchange_probability"] / up[1]["count_1_exchange_probability"]) for r in (2, 3)
    }
    simultaneous = {
        f"P({r})/P(1)": r12(up[r]["simultaneous_counterfactual_count_1"] / up[1]["simultaneous_counterfactual_count_1"])
        for r in (2, 3)
    }
    ratio = dict(
        quantity="P(r): probability that the two probes have exchanged after count one at a separation of r homes, "
        "upper medium. A ratio of probabilities, not the effective coupling V(r) of the level-2a text.",
        registered_update=registered,
        simultaneous_control=simultaneous,
    )
    first_arrival = {
        f"r={r}": dict(
            count=r,
            probability=out[f"r={r},medium=4,toward A first"]["exchange_probability_counts_1_12"][r - 1],
            largest_in_counts_1_12=max(out[f"r={r},medium=4,toward A first"]["exchange_probability_counts_1_12"]),
        )
        for r in (1, 2, 3)
    }
    return dict(
        finite_implication="R1 and R3 follow from the declared layer rule (dynamics._layers; v4 SPEC lines 42 and 64): "
        "within a layer the active contacts have disjoint endpoints, so separated probes cannot exchange in one count "
        "and a label moves at most one home per count. R1 could not have failed. R2, the simultaneous generator, is "
        "a supplied reader check: it shows range where the generator has it.",
        R3_adjoint_criterion="dropped after the audit: the swap permutes a fixed inventory of labels, so every "
        "intermediate word is a placement of the probe's own labels, and a level of equal price is a set of "
        "placements, not three isospin components. The criterion can be met without an adjoint: on the vacancy "
        "path with r = 3 the registered update has two threefold levels, the lower at one home and the neutral "
        "upper at any of three (largest_degenerate_level). The criterion cannot tell an adjoint from placements.",
        paths=out,
        ratios=ratio,
        first_arrival_upper_medium=first_arrival,
        tree_cycle_rank=0,
    )


LEVEL_SOURCES = (
    "The three questions of the Collider manual (docs/LSS/manual.js, served as /v4/help.html) and RER "
    "docs/INTERPRETATION_AND_TERMS.md#what-an-experiment-tests."
)
LEVELS = {
    "substrate": "1 Substrate: what survives repair? Defects of the native screen (labels, repairs, links, cells, "
    "face values) and the operations that could change them, read directly or through supplied probes.",
    "effective_field": "2a Effective quantum fields: what can a detector distinguish? Readings of named observers "
    "on their own clocks, and the effective field description that accounts for them.",
    "consensus_geometry": "2b Emergent consensus universe: what do we call objective reality? The history the "
    "observers agree on and the spacetime geometry they can reconstruct together.",
}
SCOPES = {
    "one observer": "a named home reading its own records on its own matched counts",
    "several observers": "a comparison of named observers' records: both endpoint homes of a pair, a line compared across copies, or a cut sum",
    "shared record": "an event the observers' records agree happened, such as a strict repair whose two endpoint homes share one joint outcome",
}
PROVENANCE = {
    "archived history": "read from the release",
    "prepared follow-up": "a prediction for a fresh copy of the law whose value the declared pieces leave open",
    "declared code": "fixed by the registered law or by the producer's pinned table and rule, including finite implications of those pieces",
    "supplied apparatus": "a calculation on supplied inputs that tests a reader; neither the law nor an observer's record",
}
DESCRIPTION = "description, not measured"
DICTIONARY = (
    "Dictionary premise (supplied, neither derived nor measured here): the weak labels upper 4 and lower 5 are the two "
    "components of a weak-doublet field in the observers' effective description, and the swap terms sigma+_a sigma-_b, "
    "sigma-_a sigma+_b and sigma_z sigma_z are that field's charged and neutral currents."
)
OBSERVERS = (
    "Observers: homes A and H of each audited strict pair, and every core home that owns a gateway. Each strict "
    "repair is a shared record of A and H (archived history); its labels and write flux come from the electric copy "
    "and its weak terminal fields from the matched coupled copy. The sharp charge read is a shared record: the "
    "producer writes one joint outcome for both strict ends. The analyzer correlations and the port census compare "
    "several observers (archived history); the archived analyzer values follow the producer's declared table and "
    "rule. Each flip probability is one observer, home A on its own matched counts; the line and range tests compare "
    "such copies, and their values are finite implications of declared pieces. The Fierz form, the singlet phase and "
    "the charge table are declared code. The detuning offsets, the seam reference, the mediator ladder, the ideal and "
    "triplet inputs, the connected analyzer, the simultaneous generator and the path media are supplied; none of them "
    "is an observer's record."
)


def mark(block, level, scope, provenance=None, supplied=None):
    block["level"] = level
    block["scope"] = scope
    if provenance is not None:
        block["provenance"] = provenance
    if supplied:
        block["supplied_not_an_observer_record"] = supplied
    return block


def description(fields):
    """A level-2a statement that rewrites substrate readings under the supplied dictionary; no measurement."""
    block = dict(status=DESCRIPTION, dictionary_premise=DICTIONARY, **fields)
    return mark(block, "effective_field", "several observers", "declared code", ["dictionary premise"])


def annotate(result):
    """Name the level, the observer scope and the provenance of every reading (see LEVEL_SOURCES)."""
    S1, S2, SR = "one observer", "several observers", "shared record"
    ARCH, DECL, SUPP = "archived history", "declared code", "supplied apparatus"
    result["levels"] = LEVELS
    result["level_sources"] = LEVEL_SOURCES
    result["scopes"] = SCOPES
    result["provenance_classes"] = PROVENANCE
    result["what_this_tests"] = (
        "Level 1 (substrate): the v4 swap on two weak singles, its line in a supplied detuning, the analyzer "
        "correlations of the strict pair, the charge a swap moves and its range in homes per count. Level 2a "
        "(effective quantum fields): only as a description that rewrites those substrate readings into currents under "
        "the dictionary premise; no observer measures a field, a propagator or an energy here, and no weak mixing angle "
        "or rho parameter is predicted. Level 2b (emergent consensus universe): not tested."
    )
    result["dictionary_premise"] = DICTIONARY
    result["observers_and_scope"] = OBSERVERS
    f = mark(result["fierz"], "substrate", S2, DECL)
    f["scope_note"] = ("The swap acts on two endpoint homes and their shared link; its charged and neutral parts are read "
                       "only by comparing both homes and the link. No observer reads the identity itself.")
    f["effective_reading"] = description(dict(
        statement="Under the dictionary premise the substrate swap reads as the SU(2)-invariant contact "
        "g/2 - 2g J_a.J_b. Its Cartesian components J1J1, J2J2 and J3J3 carry 2g each; in the ladder basis the "
        "charged terms J+_a J-_b and J-_a J+_b carry g each and the neutral term J3_a J3_b carries 2g. The electric "
        "price is the separate link term E^2/108 and enters only as the detuning. This describes the substrate "
        "exchange under a supplied identification. It is not an observer measurement, and it predicts no weak mixing "
        "angle and no rho parameter.",
        propagator_comparison="A W or Z propagator replaces the constant strength by g_W^2/(M^2 - q^2): a strength "
        "that depends on the energy and momentum transfer, with a pole at finite energy. A contact has neither; the "
        "propagator form reduces to a contact only for q^2 << M^2.",
    ))
    line = ["integer link offsets that set the detuning", "an exterior that keeps Gauss's law at both ends",
            "the start from the two labels of a sharp charge read on the matched electric copy (the strict-write "
            "state itself is entangled)",
            "the prepared seam read as zero (seam reference)"]
    ls = mark(result["line_shape"], "substrate", S2, DECL, line)
    ls["scope_note"] = ("Each flip probability is one observer: home A reading its own label on its own matched counts "
                        "on one fresh copy. The line compares copies at different offsets. Its values are a finite "
                        "implication of declared pieces (see finite_implication).")
    for c in ls["classes"].values():
        mark(c, "substrate", S2, DECL, line)
    for q in ls["per_pair"]:
        mark(q, "substrate", S2, DECL, line)
    mark(ls["contact_fine_grid"], "substrate", S2, DECL, line + ["half-integer offsets off the native grid"])
    mark(ls["unitarity"], "substrate", S1, DECL, line + ["a half-integer link offset off the native grid (d = 0)"])
    mark(ls["mediator_control"], "substrate", S2, SUPP, ["mediator ladder; it is not the law"])
    mark(ls["pair_frequency"], "substrate", S1, DECL, ["the prepared seam read as zero (seam reference)"])
    ls["pair_frequency"]["scope_note"] = ("Home A's flip probability on its own matched counts oscillates at this "
                                          "frequency on a fresh copy; the value is fixed by the declared generator.")
    mark(ls["B4_reversal"], "substrate", S2, DECL, line)
    ls["effective_reading"] = description(dict(
        statement="Under the dictionary premise, and with an energy calibration that this experiment does not supply, "
        "an observer who scanned this detuning would read the line of an isolated contact: centred at d = 0, "
        "half-width 1.048 g on the mean over counts 1-12 and g on the long-count line, and no line at finite energy. "
        "Here d is in units of the update generator per count; reading it as an energy needs the observers' own "
        "clocks and an energy calibration.",
    ))
    for q in result["pairs"]:
        mark(q, "substrate", SR, ARCH)
        q["scope_note"] = ("A strict repair whose endpoint homes A and H share one joint outcome. The labels and the "
                           "write flux come from the electric copy; the weak terminal fields come from the matched "
                           "coupled copy. These are two matched copies of the same preparation.")
    iso = result["isospin"]
    iso["level"] = "substrate"
    iso["scope"] = S2
    c1 = mark(iso["C1_ideal_inputs"], "substrate", S2, SUPP, ["ideal singlet, triplet and mixture inputs"])
    c1["role"] = "reader check on supplied ideal states"
    connected = ["connected analyzer acting on both homes and their link"]
    mark(iso["C2_law_strict_pair"], "substrate", S2, DECL, connected)
    for r in iso["C2_all_orientations_and_fields"].values():
        mark(r, "substrate", S2, DECL, connected)
    for r in [iso["C2_law_strict_pair"], *iso["C2_all_orientations_and_fields"].values()]:
        r["provenance_note"] = "The state is fixed by declared code: the -1/2 phase of charged_write."
    tc = mark(iso["C2_supplied_dressed_triplet_control"], "substrate", S2, SUPP,
              connected + ["dressed triplet state; it is not the law"])
    tc["role"] = "reader check that could fail: a wrong link shift would read (0, 0, -1) on both states"
    if "archive_census" in iso:
        cen = mark(iso["archive_census"], "substrate", S2, ARCH)
        table = "declared code: the producer's pinned singlet table and rule (coupled_run.cpp:263-264)"
        cen["readings"] = {
            "idle_trial_corrected_arm": dict(
                level="substrate", scope=S2, provenance=ARCH,
                note="the only reader here on which singlet, triplet m = 0 and mixture tie: the table's corrected "
                "idle Z row is (0, 0, -1)"),
            "idle_trial_raw_arm": dict(level="substrate", scope=S2, provenance=ARCH, value_set_by=table),
            "idle_Z_row_by_route": dict(level="substrate", scope=S2, provenance=ARCH, value_set_by=table),
            "all_trials_active_X_or_Y": dict(level="substrate", scope=S2, provenance=ARCH, value_set_by=table),
            "idle_raw_ZZ_by_chart": dict(level="substrate", scope=S2, provenance=ARCH, value_set_by=table),
            "kappa_fits": dict(level="substrate", scope=S2, provenance=ARCH, value_set_by=table),
            "producer_rule_fit": dict(level="substrate", scope=S2, provenance=ARCH,
                                      note="archived joint signs compared with the pinned table and rule"),
            "totals.mirror_ok (C4)": dict(
                level="substrate", scope=SR, provenance=ARCH,
                note="a producer consistency check: acquire() writes the passive partner's held fields from the "
                "active row (coupled_run.cpp:286-289), so it holds by construction and could not fail"),
            "totals.sharp_ok (C5)": dict(
                level="substrate", scope=SR, provenance=ARCH,
                note="the electric producer writes one joint outcome for both strict ends (electric-summary.json, "
                "stock_read)"),
            "formed_core_halves_by_terminal_status": dict(level="substrate", scope=S2, provenance=ARCH),
            "pinned_table_trial0_corr": dict(level="substrate", scope=S2, provenance=DECL),
        }
        cen["archive_reading"] = mark(cen["archive_reading"], "substrate", S2, ARCH)
        cen["archive_reading"]["value_set_by"] = table
    iso["effective_reading"] = description(dict(
        statement="Calling the connected singlet 'weak isospin zero' uses the dictionary premise: it treats the two "
        "weak singles as doublet excitations of an effective field. The identification is supplied, not measured here.",
    ))
    if "ports" in result:
        pt = mark(result["ports"], "substrate", S2, ARCH)
        pt["scope_note"] = "A cut sum: each core gateway owner records its own native port and decision."
    cr = mark(result["charge_reach"], "substrate", S2, DECL)
    cr["effective_reading"] = description(dict(
        statement="Under the dictionary premise a charged weak swap read as W- one way is the W+ reading the other "
        "way. D2 shows that one contact leaves one record for both descriptions, so the two readings stay tied. Under "
        "the declared charge table two weak singles carry Y = -1, and no two-single state has the (T, T3, Q) of W+, "
        "W3 or W-.",
    ))
    paths = ["path media", "balancing exterior", "priority order along the supplied path"]
    rg = mark(result["range"], "substrate", S2, DECL, paths)
    rg["scope_note"] = ("An exchange at separation r compares the records of both probe homes and of the homes between "
                        "them. Separations are homes on a tree, not ranges that observers measured.")
    mark(rg["ratios"]["registered_update"], "substrate", S2, DECL, paths)
    mark(rg["ratios"]["simultaneous_control"], "substrate", S2, SUPP,
         paths + ["simultaneous generator of overlapping contacts; it is not the law"])
    rg["effective_reading"] = description(dict(
        statement="On the substrate the swap has zero range per count; range over counts comes from labels moving "
        "home by home. Under the dictionary premise, in a medium of uppers the moving lower carries T3 = -1 and "
        "charge -e relative to the medium, the quantum numbers of W- relative to that background. Observers could "
        "describe it as an effective mediator. This experiment does not exclude that description.",
        observer_comparison_needed="Matched probe pairs read by observers on their own clocks at several "
        "separations fixed by the observers' own ranging; the effective coupling V(r) from those records; a "
        "contact predicts V(2)/V(1) = 0, a mediator with a gap M a fall-off like exp(-M r), transport a front at "
        "the light-cone count with no static V(r). Proposed, not run.",
    ))
    rg["geometry_reading"] = dict(
        level="consensus_geometry",
        scope=SR,
        status="not tested",
        statement="Not tested. Separations here are counts of homes on a tree, not distances in the observers' "
        "consensus geometry.",
    )
    return result


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("rer", type=Path)
    ap.add_argument("run", type=Path)
    ap.add_argument("output", type=Path)
    ap.add_argument("--skip-census", action="store_true")
    ap.add_argument("--census-limit", type=int, default=None,
                    help="testing only: stream the first rows and skip the digest check")
    args = ap.parse_args()
    rer = args.rer.resolve()
    sys.path.insert(0, str(rer))
    from model.candidate_laws.reciprocal_seam import electric
    from model.candidate_laws.reciprocal_seam_v4 import dynamics

    require(digest(args.run / "manifest.json") == MANIFEST, "manifest")
    meta = json.loads((args.run / "manifest.json").read_bytes())
    require(meta["native_kernel_sha256"] == KERNEL, "producer")
    producer = "model/candidate_laws/reciprocal_seam/coupled/coupled_run.cpp"
    table = "model/candidate_laws/reciprocal_seam/coupled/tables.bin.gz"
    require(digest(rer / producer) == KERNEL, "producer source equals the archived kernel")
    summary_name = "level202-r13952/material/electric-summary.json"
    summary_bytes = (args.run / "material/electric-summary.json").read_bytes()
    require(sha256(summary_bytes).hexdigest() == meta["files"][summary_name]["sha256"], "electric summary digest")
    summary = json.loads(summary_bytes)
    receipts = ["observer-audit.json", "long_13952.json", "bosons.json"]
    pairs = read_pairs(args.run)
    result = dict(
        experiment="weak_currents",
        law="reciprocal_seam_v4",
        run=args.run.name,
        campaign="20261213-v4-r13952-01",
        release="20261203-electric-seams-v1",
        seed=2026120202,
        shot=0,
        manifest_sha256=MANIFEST,
        native_kernel_sha256=meta["native_kernel_sha256"],
        rer_commit=subprocess.check_output(["git", "-C", str(rer), "rev-parse", "HEAD"], text=True).strip(),
        rer_sha256=None,  # filled after every part has run, so that lazily imported modules are included
        receipts_sha256={f: digest(WEB / f) for f in receipts},
        electric_summary=dict(
            sha256=sha256(summary_bytes).hexdigest(),
            reference=summary["reference"],
            stock_read=summary["stock_read"],
        ),
        provenance_summary="(a), (b), (d), (e) are exact or calculated on fresh copies with supplied apparatus; their "
        "values are finite implications of declared pieces. (c) combines the registered strict write with a census of "
        "archived joint weak reads, which are samples of the producer's calculated probabilities. (f) is a census of "
        "archived gateway records.",
        fierz=fierz(electric),
        pairs=pairs,
        line_shape=line_shape(pairs, dynamics, electric),
        isospin=law_isospin(electric),
        charge_reach=charge_reach(electric),
        range=range_test(dynamics),
    )
    if not args.skip_census:
        corr = load_table(rer)
        analyzers, ports = census(args.run, corr, args.census_limit)
        result["isospin"]["archive_census"] = analyzers
        result["ports"] = ports
        if args.census_limit is not None:
            analyzers["partial_test_only"] = ports["partial_test_only"] = True
    # Every RER file read or imported, by path.
    imported = {
        str(Path(m.__file__).resolve().relative_to(rer))
        for m in list(sys.modules.values())
        if getattr(m, "__file__", None) and Path(m.__file__).resolve().is_relative_to(rer)
    }
    result["rer_sha256"] = {f: digest(rer / f) for f in sorted(imported | {producer, table})}
    annotate(result)
    args.output.write_text(json.dumps(result, indent=1) + "\n")


if __name__ == "__main__":
    main()
