"""Aggregation fixtures contain host metadata and synthetic answers only."""

import json
import tempfile
import unittest
from pathlib import Path

from observer import ARMS, REPEATS, SKELETON
from report import Bank, combine
from study import grades


def write(path, data):
    path.write_text(json.dumps(data) + "\n", encoding="utf-8")


class Reports(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.bank = Bank()
        cls.correct = cls.bank.s.keys[cls.bank.index["B28"]["id"]]["key"]

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.base = Path(tmp.name)

    def block(self, arm="ordered", rep=1, series="example-model"):
        out = self.base / (arm + str(rep))
        out.mkdir()
        write(
            out / "run.json",
            dict(
                labels=["B28"],
                subset="demo",
                adapter="examples.constant:predict",
                series=series,
                mode="adapter",
                repetition=rep,
                arm=arm,
                bank=self.bank.s.integrity["items.jsonl"],
            ),
        )
        sha = SKELETON["tasks"]["B28"]["cells"][str(rep)][arm]["hash"]
        write(
            out / "packets.jsonl",
            dict(id="B28", images={"still": 1, "text": 0}.get(arm, 64), packet_sha256=sha),
        )
        answer = self.correct if arm == "ordered" else next(x for x in "ABCD" if x != self.correct)
        strict, matched = grades(self.bank.get("B28"), f"**{answer}**")
        write(out / "predictions.jsonl", dict(id="B28", answer=strict))
        write(out / "matched.jsonl", dict(id="B28", answer=matched))
        return out

    def test_paired_repetitions(self):
        blocks = [self.block(arm, r) for arm in ARMS for r in REPEATS]
        out = combine(blocks, require_complete=True)
        self.assertTrue(out["complete_design"])
        self.assertEqual(out["matched"]["ordered_minus_shuffle_pp"], 100)
        self.assertEqual(out["strict"]["ordered_minus_shuffle_pp"], 0)
        self.assertEqual(out["matched"]["ordered"]["valid"], 3)
        self.assertEqual(out["strict"]["ordered"]["status"]["invalid"], 3)
        self.assertEqual(out["matched"]["ordered"]["exact_assigned"], 3)

    def test_no_delta_for_unpaired_repetitions(self):
        blocks = [self.block(), self.block("shuffle", 2)]
        out = combine(blocks)
        self.assertNotIn("ordered_minus_shuffle_pp", out["matched"])
        self.assertFalse(out["complete_design"])
        with self.assertRaisesRegex(ValueError, "twelve"):
            combine(blocks, require_complete=True)

    def test_series_and_repeats(self):
        a = self.block()
        for groups in (
            [a, a],
            [a, self.block("text", series="different")],
            [a, self.block("still", series=None)],
        ):
            with self.assertRaises(ValueError):
                combine(groups)

    def test_receipt_and_prediction_integrity(self):
        a = self.block()
        (a / "predictions.jsonl").write_text("")
        with self.assertRaisesRegex(ValueError, "Incomplete"):
            combine([a])
        b = self.block("shuffle")
        write(b / "packets.jsonl", dict(id="B28", images=64, packet_sha256="a" * 64))
        with self.assertRaisesRegex(ValueError, "Observation mismatch"):
            combine([b])

    def test_preserve_truncated_or_conflicting_answers(self):
        q = self.bank.get("B28")
        self.assertEqual(grades(q, "**A**", truncated=True), ("**A**", "**A**"))
        self.assertEqual(grades(q, "A or B"), ("A or B", "A or B"))
        self.assertEqual(grades({"format": "count"}, "12"), (12, 12))
        self.assertEqual(grades({"format": "points"}, "[0,1]"), ([0, 1], [0, 1]))
        self.assertEqual(grades(q, None), (None, None))
