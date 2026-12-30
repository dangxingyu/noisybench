"""Credential-free regression checks. No downloads or model requests."""

import csv
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import fetch
import study
from bench import Bank
from examples import openrouter
from observer import ARMS, REPEATS, ROOT, SKELETON, additional, assignment, observe, order, timeline


class Kit(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.bank = Bank()
        cls.sk = assignment(cls.bank, "skeleton")

    def test_inventory(self):
        self.assertEqual(set(self.sk), set(SKELETON["tasks"]))
        self.assertEqual(len(self.sk), 60)
        self.assertEqual(len(self.bank.tasks), 285)
        self.assertEqual(len(self.bank.mesh), 9)
        self.assertEqual(len(assignment(self.bank, "exact")), 202)
        self.assertEqual(len(assignment(self.bank, "structured")), 83)
        self.assertEqual(set(additional()), set(self.bank.tasks) - set(self.sk))
        with (ROOT / "protocol/v49/INDEX.csv").open(encoding="utf-8-sig", newline="") as f:
            index = list(csv.DictReader(f))
        self.assertEqual(len(index), 294)
        self.assertEqual({row["trial"] for row in index}, set(self.bank.index))
        self.assertEqual(len({x["question"] for x in index if x["tier"] != "reconstruction"}), 255)
        for row in index:
            self.assertEqual(row["sha256"], self.bank.get(row["trial"])["input"]["sha256"])

    def test_released_media_coverage(self):
        a = fetch.PLAN["parts"]
        small = set(a["skeleton"]["files"])
        large = set(a["additional"]["files"])
        self.assertEqual(len(small), 60)
        self.assertFalse(small & large)
        self.assertEqual(small | large, {"clips/" + q["input"]["clip"] for q in self.bank.s.items.values()})
        for k, rec in self.bank.s.reconstruction.items():
            self.assertEqual(
                a["references"]["files"]["host/geometry/" + k + ".npz"]["sha256"], rec["target_sha256"]
            )
        self.assertEqual(len(a["chase"]["files"]), 6)

    def test_bank_denominators(self):
        result = self.bank.score({})
        self.assertEqual(result["status"], {"missing": 285})
        self.assertEqual(result["questions"], 255)
        self.assertEqual(result["scene_quartets"]["complete_groups"], 10)
        for x in result["by_format"].values():
            self.assertFalse(any(x["credit_all_items"].values()))
        oracle = self.bank.score({u: v["key"] for u, v in self.bank.s.keys.items()})
        self.assertEqual(oracle["status"], {"ok": 285})
        for group in oracle["by_format"].values():
            for score in group["credit_all_items"].values():
                self.assertAlmostEqual(score, 1.0)

    def test_constant_A(self):
        d = self.bank.score({self.bank.index[k]["id"]: "A" for k in self.sk}, ids=self.sk)
        self.assertEqual(d["status"], {"ok": 57, "invalid": 3})
        self.assertAlmostEqual(d["exact_question_macro"], 6.5 / 30)
        self.assertAlmostEqual(d["exact_trial_micro"], 14 / 60)
        self.assertEqual(d["scene_quartets"]["all_four"], 0.0)

    def test_all_questions_have_same_prompt_across_arms(self):
        for k in self.bank.tasks:
            data = timeline(self.bank, k, pictures=False)
            p = observe(k, data, "text", 1)
            self.assertEqual(p.frames, ())
            self.assertNotIn(self.bank.index[k]["id"], p.text)
            self.assertNotIn(self.bank.get(k)["input"]["sha256"], p.text)
            self.assertNotIn("shot_cuts", p.text)
            self.assertNotIn("native_frames", p.text)
            cuts = data[3]
            for r in REPEATS:
                for a, b in zip(cuts, cuts[1:]):
                    perm = order(k, "shuffle", r, cuts)[a:b]
                    self.assertEqual(sorted(perm), list(range(a, b)))
                    self.assertNotEqual(perm, list(range(a, b)))
                self.assertEqual(len(order(k, "still", r, cuts)), len(cuts) - 1)

    def test_included_demo(self):
        packet = timeline(self.bank, "B28")
        self.assertTrue(observe("B28", packet, "ordered", 1).digest().startswith("6b86dd437835"))
        for arm in ARMS:
            for rep in REPEATS:
                p = observe("B28", packet, arm, rep)
                self.assertEqual(p.digest(), SKELETON["tasks"]["B28"]["cells"][str(rep)][arm]["hash"])
        with tempfile.TemporaryDirectory() as temp:
            out = Path(temp) / "blind"
            study.export(self.bank, "B28", "still", 1, out)
            self.assertEqual({p.name for p in out.iterdir()}, {"prompt.txt", "000.png"})
            with self.assertRaises(OSError):
                study.export(self.bank, "B28", "text", 1, out)

    def test_duplicate_unassigned_and_nonfinite(self):
        with tempfile.TemporaryDirectory() as temp:
            p = Path(temp) / "input.jsonl"
            for text in (
                '{"id":"B28","answer":"A"}\n' * 2,
                '{"id":"B07","answer":"C"}',
                '{"id":"B28","answer":NaN}',
                '{"id":"B28","answer":"A","answer":"C"}',
            ):
                p.write_text(text, encoding="utf-8")
                with self.assertRaises(ValueError):
                    self.bank.predictions(p, ids=["B28"])

    def test_parser(self):
        self.assertEqual(study.parse("A\nB", "choice"), "A\nB")
        self.assertEqual(study.parse('"0070"', "text4"), "0070")
        self.assertEqual(study.parse("[1,2]", "translation2"), [1, 2])
        self.assertEqual(study.parse("127", "frame"), 127)
        self.assertIsNone(study.parse(None, "choice"))

    def test_adapter_rejects_implicit_billing(self):
        with (
            mock.patch.dict("os.environ", {}, clear=True),
            mock.patch("urllib.request.build_opener") as opener,
        ):
            with self.assertRaises(RuntimeError):
                openrouter.predict("instruction", "question", ())
            opener.assert_not_called()
        body = openrouter.body("test/example", "instruction", "question", (b"example",))
        self.assertNotIn("tools", body)
        self.assertEqual(body["tool_choice"], "none")
        self.assertFalse(body["provider"]["allow_fallbacks"])
        self.assertEqual(len(body["messages"][1]["content"]), 2)

    def test_corrupt_download(self):
        with tempfile.TemporaryDirectory() as temp:
            p = Path(temp) / "bad.zip"
            p.write_bytes(b"corrupt")
            with self.assertRaises(ValueError):
                fetch.install(fetch.PLAN["parts"]["skeleton"], p, Path(temp))

    def test_public_files_have_no_undeclared_inputs(self):
        for record in fetch.PLAN["parts"].values():
            self.assertEqual(len(record["sha256"]), 64)
            for k, file in record["files"].items():
                self.assertFalse(Path(k).is_absolute())
                self.assertNotIn("..", Path(k).parts)
                self.assertGreater(file["size"], 0)


if __name__ == "__main__":
    unittest.main()
