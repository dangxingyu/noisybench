"""Aggregation fixtures contain host metadata and synthetic answers only."""

import csv
import json
import tempfile
import unittest
from pathlib import Path

from observer import ARMS, REPEATS, SKELETON, assignment
from report import Bank, aggr, combine, credit_rows
from study import grades, score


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
        self.assertNotIn("overall_255", out["matched"]["ordered"])
        self.assertEqual(out["matched"]["ordered"]["valid"], 3)
        self.assertEqual(out["strict"]["ordered"]["status"]["invalid"], 3)
        self.assertEqual(out["matched"]["ordered"]["exact_assigned"], 3)

    def test_csv_grades_and_integrity(self):
        block = self.block(series="private-description")
        dest = self.base / "credits.csv"
        with self.assertRaisesRegex(ValueError, "twelve"):
            combine([block], require_complete=True, credits=dest)
        self.assertFalse(dest.exists())
        result = combine([block], credits=dest)
        with dest.open() as f:
            rows = list(csv.DictReader(f))
        self.assertEqual(len(rows), 2)
        self.assertEqual({r["rule"] for r in rows}, {"strict", "matched"})
        self.assertEqual({r["status"] for r in rows}, {"ok", "invalid"})
        for row in rows:
            self.assertEqual((row["label"], row["metric"]), ("B28", "exact"))
            self.assertEqual(float(row["credit"]), result[row["rule"]]["ordered"]["exact_question_macro"])
        self.assertNotIn("private-description", dest.read_text())
        self.assertNotIn("**", dest.read_text())
        with self.assertRaises(FileExistsError):
            combine([block], credits=dest)

    def test_credit_denominators(self):
        labels = assignment(self.bank, "full")
        preds = self.base / "abstain.jsonl"
        preds.write_text("".join(json.dumps({"id": k, "answer": None}) + "\n" for k in labels))
        empty = score(self.bank, labels, preds)
        summary = aggr({2: empty})
        self.assertEqual(summary["overall_255"], 0)
        self.assertEqual(summary["structured_83"], 0)
        rows = list(credit_rows({"strict": {"still": {2: empty}}}, self.bank))
        self.assertEqual(len({x[2] for x in rows}), 285)
        self.assertEqual(len({x[3] for x in rows}), 255)
        self.assertEqual(len({x[3] for x in rows if x[7] == "exact"}), 172)
        self.assertEqual(len({x[2] for x in rows if x[7] == "exact"}), 202)
        self.assertEqual(sum(x[7] == "mIoU" for x in rows), 28)
        self.assertTrue(all(x[6] == "abstained" and x[8] == 0 for x in rows))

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
