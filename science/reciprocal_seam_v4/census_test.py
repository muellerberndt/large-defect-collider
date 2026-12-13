"""Exercise the scanner on small synthetic contacts without opening the archive."""

from pathlib import Path
import json
import struct
import subprocess
import tempfile
import unittest

import numpy as np
import compact


class Scanner(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory = tempfile.TemporaryDirectory()
        cls.root = Path(cls.directory.name)
        cls.program = cls.root / "scanner"
        subprocess.run(
            [
                "c++",
                "-std=c++17",
                "-O2",
                "-DCENSUS_FIXTURE",
                str(Path(__file__).with_name("census.cpp")),
                "-o",
                str(cls.program),
            ],
            check=True,
        )

    @classmethod
    def tearDownClass(cls):
        cls.directory.cleanup()

    def setUp(self):
        # Six disjoint four-owner graphs with three slots per endpoint.
        n = 24
        self.rows = r = np.full((n, 48), 255, "u1")
        self.charge = e = np.full((n, 8), -128, "i1")
        self.core = core = np.ones(n, "u1")
        self.graph = g = np.array(
            [
                [j for j in range(i // 4 * 4, i // 4 * 4 + 4) if j != i]
                for i in range(n)
            ],
            "<u4",
        )
        self.rev = np.array(
            [[list(g[j]).index(i) for j in g[i]] for i in range(n)], "u1"
        )
        self.edges = []
        r[:, :3] = 1
        r[:, 4:7] = 5
        r[:, 22] = 7
        r[:, 47] = 1
        e[:, :3] = 0
        e[:, 5:7] = 1

        def write(x, y, moving, complete):
            a, b = list(g[x]).index(y), list(g[y]).index(x)
            r[x, 0], r[y, 0] = 2, 0
            r[[x, y], 2] = 2
            r[x, 3], r[y, 3] = a, b
            r[x, 4 + a], r[y, 4 + b] = 18, 24
            r[x, 8 + 2 * a : 10 + 2 * a] = r[y, 8 + 2 * b : 10 + 2 * b] = [19, 0]
            e[x, 5], e[y, 5] = -3, 0
            e[x, 6], e[y, 6] = (0, -3) if moving else (-3, 0)
            e[x, a], e[y, b] = (3, -3) if moving else (0, 0)
            self.edges.append(
                (3 * x + a, 3 * x, 3 * y, x, y, a, b, 1, -1, 0, 0, int(complete), 1)
            )

        def book(x, y):
            a, b = list(g[x]).index(y), list(g[y]).index(x)
            r[x, 22:24] = [1, a]
            r[x, 29] = 13
            if r[x, 2] == 2:
                r[x, 34:37] = [2, 0, 1]
                r[y, 37 + b] = 17
            else:
                r[x, 31:33] = [1, 0]
                r[y, 37 + b] = 10
            e[x, 7], e[y, 7] = a, b
            f = int(e[x, a]) + int(e[y, 6]) - int(e[x, 6])
            e[x, 3], e[y, 3] = f, -f
            e[x, 4], e[y, 4] = e[x, a], e[y, b]

        # Both orderings of idle issuers, with a strict zero and a missing comparison.
        e[0, 5:7] = -3
        book(1, 0)
        book(2, 3)
        write(4, 5, False, True)
        r[6, 6] = r[7, 6] = 53
        e[6, 2] = e[7, 2] = -128
        # A nonzero primary exactly cancelled on the outward leg.
        write(8, 9, True, True)
        book(8, 9)
        # Third receiver on complete and incomplete formations.
        write(12, 13, True, True)
        book(12, 14)
        write(16, 17, False, False)
        book(16, 18)
        # A crossing strict write and one-ended booking.
        write(20, 21, False, False)
        core[21] = 0
        book(20, 21)
        r[23, :3] = 0
        e[23, 5:7] = 0
        book(22, 23)

    def scan(self, fail=None):
        base = self.root
        (base / "verified").write_text("synthetic\n")
        self.core.tofile(base / "core-mask.u8")
        self.graph.tofile(base / "neighbors.u32")
        self.rev.tofile(base / "reverse.u8")
        self.charge.tofile(base / "electric.i8")
        np.arange(100, 124, dtype="<u4").tofile(base / "keys.u32")
        compact.project(self.rows.tobytes()).tofile(base / "compact.u8")
        edges = base / "edges.bin"
        edges.write_bytes(b"".join(struct.pack("<QQQII8b", *v) for v in self.edges))
        report = base / "test.json"
        result = subprocess.run(
            [self.program, base, edges, report], capture_output=True, text=True
        )
        if fail:
            self.assertNotEqual(result.returncode, 0)
            self.assertIn(fail, result.stderr)
            return
        self.assertEqual(result.returncode, 0, result.stderr)
        return json.loads(report.read_text())

    def test_all_routes(self):
        d = self.scan()
        self.assertEqual(
            d["primary"],
            dict(strict=4, strict_boundary=1, moving=2, quiet=28, abstained=1),
        )
        self.assertEqual(
            d["one_reporting_end"],
            dict(
                strict_slots=1, primary_slots=3, booked_slots=1, moving_booked_slots=1
            ),
        )
        self.assertEqual(
            d["booked"],
            dict(
                total=6,
                moving=5,
                neither_formed=3,
                neither_moving=2,
                no_station=3,
                no_station_moving=2,
                held_singles=2,
                held_singles_equal=1,
                original_partner=1,
                formed_third=2,
                formed_third_complete=1,
                outward_nonzero=4,
                outward_false_negative=1,
                outward_false_positive=0,
                final_only=0,
            ),
        )
        self.assertEqual(d["coverage"]["additional_stations"], 3)
        self.assertEqual(d["coverage"]["indexed_core_stations"], 10)
        self.assertEqual(d["witnesses"]["outward_cancellation"]["issuer_delta"], -3)
        self.assertEqual(d["examples"]["idle_moving"]["a"]["row"], 1)
        self.assertEqual(d["controls"]["third_z_upper"], 2)
        self.assertEqual(d["terminal_status"][1], 7)
        self.assertEqual(d["acquired_trial_counts"][13], 7)
        for name, changes in {
            "held_to_held": [-4, 0],
            "held_to_nonsingle": [-1],
            "formed_to_third": [1, 4],
            "formed_to_partner": [-3],
        }.items():
            self.assertEqual(
                d["signed_change_from_minus4_to_plus4"][name],
                [changes.count(i) for i in range(-4, 5)],
            )

    def test_reject_corruptions(self):
        for field, i, j, change, error in [
            ("charge", 1, 3, 1, "signed transfer"),
            ("charge", 1, 4, 1, "return"),
            ("rows", 14, 37, 16, "Material issuer"),
            ("rows", 5, 8, 99, "rank"),
            ("rows", 4, 47, 0, "Certificate"),
            ("rev", 0, 0, 1, "slot"),
        ]:
            self.setUp()
            getattr(self, field)[i, j] = change
            self.scan(error)
        self.setUp()
        self.edges.pop()
        self.scan("inventory")
        self.setUp()
        self.rows[1, 38] = 8
        with self.assertRaisesRegex(ValueError, "overlapping"):
            self.scan()


if __name__ == "__main__":
    unittest.main()
