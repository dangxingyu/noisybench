"""V50 numerical presentation checks. No video, model, or credentials required."""
import csv
import io
import json
import unittest

import motion as m
import motion_board as board
from motion_syntax import TYPES, canonical


class NumericPresentation(unittest.TestCase):
    def test_exact_reference_inputs_are_unchanged(self):
        questions = [k for k in m.selection() if m.TASKS[k]["format"] in TYPES]
        self.assertGreater(len(questions), 40)
        for k in questions:
            answer = m.key()[k]["value"]
            for raw in [answer, json.dumps(answer)]:
                with self.subTest(k=k):
                    strict = m.objective(k, raw, strict=True)
                    self.assertTrue(strict["valid"])
                    self.assertEqual(m.objective(k, raw), strict)

    def test_rows_match_the_requested_order_and_shape(self):
        for k in ("Q127", "Q069"):
            value = m.key()[k]["value"]
            for raw in ["\n".join(json.dumps(x) for x in value),
                        "\n".join(", ".join(str(i) for i in x) for x in value)]:
                self.assertFalse(m.objective(k, raw, strict=True)["valid"])
                self.assertEqual(m.objective(k, raw), m.objective(k, value))
                self.assertFalse(m.objective(k, raw, truncated=True)["valid"])
                self.assertFalse(m.objective(k, raw + "\nAnother possibility")["valid"])
                self.assertFalse(m.objective(k, raw + "\n" + raw)["valid"])
                self.assertFalse(m.objective(k, raw.split("\n", 1)[-1])["valid"])

    def test_pose_fence_and_matrices(self):
        value = m.key()["Q020"]["value"]
        canonical_reply = json.dumps(value)
        name_form = "R = {}\ntranslation = {}".format(value["R"], tuple(value["translation"]))
        for raw in ["\x60\x60\x60json\n" + canonical_reply + "\n\x60\x60\x60", name_form]:
            self.assertEqual(m.objective("Q020", raw), m.objective("Q020", value))
            self.assertFalse(m.objective("Q020", raw, strict=True)["valid"])
            self.assertFalse(m.objective("Q020", raw, truncated=True)["valid"])
            self.assertFalse(m.objective("Q020", raw + "\n" + name_form)["valid"])
        for bad in ["R = [[1,0,0],[0,1,0],[0,0,0]], translation = (1,2,3)",
                    "R = [[1,0,0],[0,1,0],[0,0,1]], translation = [1,2,3)",
                    "R = [[1,0,0],[0,1,0],[0,0,1]], translation = (1,2,1e999)"]:
            self.assertFalse(m.objective("Q020", bad)["valid"])

    def test_no_guessing_or_interpreting_code(self):
        self.assertEqual(canonical("Frame 17", "frame"), "17")
        for text in ["around 17", "12 or 17", "~17", "17.4", "count 8", "Frame 17\njust guessing"]:
            self.assertIsNone(canonical(text, "frame"))
        for text in ["[0,1]+[2]", "[x,0,0]", "[true,2,3]", "input()", "(1, 2]", "[1, 2] [3, 4]"]:
            self.assertIsNone(canonical(text, "se2"))
        self.assertIsNone(canonical("A", "choice"))
        self.assertIsNone(canonical("5", "frame", True))

    def test_one_group_shift_report(self):
        ids = m.selection("all")
        records = {}
        for k in ids:
            raw = m.key()[k]["value"]
            if k == "Q127":
                raw = "\n".join(json.dumps(row) for row in raw)
            records[k] = dict(m.objective(k, raw), answer=raw)
        stream = io.StringIO()
        board.syntax_audit({("Test reader", "primary", 1): records}, stream)
        row, = csv.DictReader(io.StringIO(stream.getvalue()))
        self.assertEqual((row["extra_valid"], row["extra_nonzero"]), ("1", "1"))
        self.assertAlmostEqual(float(row["change_pp"]), 100 / 255, places=5)
