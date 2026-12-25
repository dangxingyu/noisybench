"""No network or provider receipts required."""

import json
from unittest import TestCase

from examples.onepass.tracking import Bank, evaluate_tracking, parse_rows, seed_baseline, tracking_rows


class TestTrackingRows(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.bank = Bank()

    def test_exact_rows_and_separators(self):
        self.assertEqual(parse_rows("[1,2]\n[3,4]", 2, 2), [[1, 2], [3, 4]])
        self.assertEqual(parse_rows("[1,2],\r\n[3,4]", 2, 2), [[1, 2], [3, 4]])
        for raw in (
            "[1,2]\n[3,4]\n[5,6]",
            "[1,2]",
            "[1,2]\n[3,4],",
            "[1,2]\n[3]",
            "[true,2]\n[3,4]",
            "[1e400,2]\n[3,4]",
            "[1,NaN]\n[3,4]",
            "[1,2]\nI choose [3,4]",
            "[1,2]\n\n[3,4]",
            "[1,2]\n[3,4] or [5,6]",
            "1,2\n3,4",
            "[1,2] [3,4]",
            " " * 49152 + "[1,2]\n[3,4]",
        ):
            with self.subTest(raw=raw[:40]):
                self.assertIsNone(parse_rows(raw, 2, 2))
        self.assertIsNone(parse_rows("[1],\n[2]\n[3]", 3, 1))

    def test_identical_scores_with_or_without_outer_array(self):
        for label in ("Q045", "Q046", *self.bank.labels("tracking")):
            q = self.bank.get(label)
            gold = self.bank.s.keys[self.bank.index[label]["id"]]["key"]
            state, strict = evaluate_tracking(q, gold, json.dumps(gold))
            self.assertEqual(state, "strict")
            text = "\n".join(json.dumps(line) for line in gold)
            state, rows = evaluate_tracking(q, gold, text)
            self.assertEqual(state, "rows")
            self.assertEqual(strict, rows)

    def test_no_geometry_repairs(self):
        for label, bad in (("Q054", "[-1,0,1,3]"), ("Q054", "[1,1,1,2]"), ("Q045", "[1.2,0,1]")):
            q = self.bank.get(label)
            gold = self.bank.s.keys[self.bank.index[label]["id"]]["key"]
            for n in (len(gold), len(gold) - 1):
                self.assertEqual(evaluate_tracking(q, gold, "\n".join([bad] * n)), ("invalid", {}))

    def test_balanced_rounds(self):
        def read(r, arm, label):
            return {"id": label, "rep": r, "arm": arm, "status": "excluded"}

        rows = list(tracking_rows(self.bank, read, rounds=2))
        self.assertEqual(len(rows), 1824)
        self.assertEqual({r[1] for r in rows}, {1, 2})
        self.assertTrue(all(r[4] == "excluded" and r[-2:] == (0.0, 0.0) for r in rows))
        with self.assertRaises(ValueError):
            list(tracking_rows(self.bank, read, rounds=0))

    def test_seed_baseline(self):
        result = seed_baseline(self.bank)
        self.assertEqual(result["questions"], 28)
        self.assertEqual(result["fully_hidden_times"], 52)
        self.assertAlmostEqual(result["scores"]["mIoU"], 0.27469023949)
        self.assertEqual(result["scores"]["occlusion_F1"], 0.0)
        self.assertEqual(result["scores"]["recovery_at_50"], 0.0)
