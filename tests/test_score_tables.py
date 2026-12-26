"""Offline checks on the public credit tables. No credentials or media are needed."""

import json
import unittest
from pathlib import Path

from scores.v49.verify import check_evidence, skeleton, verify

BASE = Path(__file__).resolve().parents[1] / "scores" / "v49"


class ScoreTables(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.doc = json.loads((BASE / "neon.json").read_text(encoding="utf8"))
        cls.rows = BASE / "neon.csv"

    def test_control_provenance(self):
        check_evidence("neon", self.doc)
        with self.assertRaises(ValueError):
            check_evidence("astra", self.doc)
        with self.assertRaises(ValueError):
            check_evidence("neon", dict(self.doc, checked_controls=2))
        with self.assertRaises(ValueError):
            check_evidence("neon", dict(self.doc, mode="one-pass"))

    def test_transport_totals(self):
        with self.assertRaises(ValueError):
            check_evidence("neon", dict(self.doc, excluded_trials=0))
        for result in verify(self.rows).values():
            self.assertEqual(result["paired"]["groups"], 516)
            self.assertEqual(result["paired"]["kept"], 512)
            for actual, units in zip(result["scores"], [948, 828, 538, 545], strict=True):
                self.assertAlmostEqual(actual, units / (172 * 4 * 3))

    def test_skeleton_question_weights(self):
        for rule in ["matched", "strict"]:
            # Each of the ten four-take questions is averaged before computing the mean.
            scores = skeleton(self.rows, rule)
            for actual, units in zip(scores, [172, 108, 122, 97], strict=True):
                self.assertAlmostEqual(actual, units / (30 * 4 * 3))
        with self.assertRaises(ValueError):
            skeleton(self.rows, "strict", rounds=0)
        with self.assertRaises(ValueError):
            skeleton(self.rows, "unknown")
