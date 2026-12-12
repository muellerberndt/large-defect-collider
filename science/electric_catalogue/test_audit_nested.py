"""Controls for the nested catalogue comparison. No mounted data required."""

from collections import Counter
import sqlite3
import unittest

from audit_boundary import components
from audit_nested import classify, compare, compare_indexes


class AuditControls(unittest.TestCase):
    def test_boundary(self):
        # A wholly interior seam may belong to a clipped component by a common face.
        self.assertEqual(components({1: (3, 4), 2: (4, 5)}, {1}), 1)
        with self.assertRaisesRegex(ValueError, "complete component was excluded"):
            components({1: (3, 4), 2: (5, 6)}, {1})

    def test_graph(self):
        faces = [(1, 1, None), (2, 0, 0), (3, -1, None)]
        edges = [(1, 2, 1), (2, 3, 1)]
        shape, code = classify(edges, faces)
        self.assertEqual(shape, "extended_balanced_path")
        # Reversing the overall polarity or renaming faces preserves the signature.
        self.assertEqual(
            classify(
                [(24, 12, -1), (10, 24, -1)],
                [(10, -1, None), (12, 1, None), (24, 0, 0)],
            ),
            (shape, code),
        )
        self.assertNotEqual(
            classify([(1, 2, 1), (2, 3, -1)], [(1, 1, None), (2, -2, 0), (3, 1, None)])[
                1
            ],
            code,
        )
        with self.assertRaisesRegex(ValueError, "incidence"):
            classify(edges, [(1, 1, None), (2, -2, 0), (3, 1, None)])
        # |V|=|E|+1 alone also admits two disconnected pieces, one with a loop.
        with self.assertRaisesRegex(ValueError, "Disconnected"):
            classify(
                [(1, 2, 1), (2, 3, 1), (3, 1, 1), (4, 5, 1)],
                [(i, v, None) for i, v in enumerate([0, 0, 0, 1, -1], 1)],
            )

    def test_receiver(self):
        old = (
            9,
            "coverage_partial",
            "coverage_partial",
            None,
            None,
            82,
            0,
            None,
            None,
            84,
            -1,
        )
        full = (9, "shared_only", "different_nonzero", 1, -1, 82, 0, 83, 0, 84, -1)

        def sample(record, cls, receipt=(41, 42, 9)):
            return (
                127,
                (1,),
                [(82, 0, None)],
                [(41, 42)],
                [(41, 42, 9)],
                [receipt],
                [record],
                cls,
                1.5,
            )

        stats = Counter()
        compare(sample(old, 12), sample(full, 8), stats)
        self.assertEqual(stats["class_numbers_changed"], 1)
        self.assertEqual(stats["receiver_surveys_completed"], 1)
        # A known zero must survive, even when other readings become available.
        for wrong in [full[:6] + (1,) + full[7:], (8,) + full[1:]]:
            with self.assertRaisesRegex(ValueError, "contour"):
                compare(sample(old, 12), sample(wrong, 8), Counter())
        with self.assertRaisesRegex(ValueError, "contour"):
            compare(sample(full, 8), sample(old, 12), Counter())
        with self.assertRaisesRegex(ValueError, "delivery"):
            compare(sample(old, 12), sample(full, 8, (41, 42, 10)), Counter())

    def test_browser_indexes(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.executescript("""
        ATTACH ':memory:' AS part;
        ATTACH ':memory:' AS lookup;
        CREATE TABLE main.footprints(component_id PRIMARY KEY, shape, score);
        INSERT INTO main.footprints VALUES(1, 'dipole', NULL);
        CREATE TABLE part.footprints AS SELECT * FROM main.footprints;
        CREATE TABLE main.transport(component_id,outcome,star_comparison);
        INSERT INTO main.transport VALUES(1,'source_quiet','lost');
        CREATE TABLE part.transport AS SELECT * FROM main.transport;
        CREATE TABLE part.seams(component_id,first_offset,second_offset);
        INSERT INTO part.seams VALUES(1, 4, 5);
        CREATE TABLE part.seam_dispositions(component_id,receiver_offset);
        INSERT INTO part.seam_dispositions VALUES(1, 7);
        CREATE TABLE lookup.stations(station,component_id);
        INSERT INTO lookup.stations VALUES(4,1),(5,1),(7,1);
        """)
        args = (db, ["component_id", "shape", "score"], 1, 1)
        self.assertEqual(compare_indexes(*args), (3, 1))
        for sql in (
            "UPDATE main.footprints SET score=0",
            "UPDATE main.footprints SET shape='other'",
            "UPDATE lookup.stations SET station=5 WHERE station=7",
            "UPDATE main.transport SET star_comparison='appeared'",
        ):
            db.execute(sql)
            with self.assertRaises(ValueError):
                compare_indexes(*args)
            db.rollback()


if __name__ == "__main__":
    unittest.main()
