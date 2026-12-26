"""Check that published ordered tables match the public per-trial grades."""

import tempfile
import unittest
from collections import Counter
from pathlib import Path
from statistics import fmean

from scores.v49.ordered.build import HERE, export
from scores.v49.overall import TASKS, composite
from scores.v49.verify import read_csv


class OrderedTables(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)
            cls.result = export(out)
            cls.models = list(read_csv(out / "summary.csv"))
            cls.questions = list(read_csv(out / "questions.csv"))
        cls.exact = [q for q in cls.questions if q["metric"] == "exact"]

    def test_inventory(self):
        self.assertEqual((len(self.questions), len(self.exact)), (255, 172))
        self.assertEqual(len({r["question"] for r in self.questions}), 255)
        self.assertEqual(Counter(r["takes"] for r in self.questions), {"1": 245, "4": 10})
        self.assertEqual(sum(r["skeleton"] == "1" for r in self.questions), 30)

    def test_model_summary(self):
        self.assertEqual(len(self.models), 5)
        self.assertEqual(self.result["common"], 2)
        for row in self.models:
            v = fmean(float(q[row["model"]]) for q in self.exact)
            self.assertAlmostEqual(v, float(row["exact_172"]))
            for fmt, metric in (("boxes", "mIoU"), ("point_track", "visible_point_6px"),
                                ("camera", "pose_5deg_0p10"), ("pose", "pose_5deg_0p10")):
                vals = [float(q[row["model"]]) for q in self.questions if q["format"] == fmt]
                self.assertAlmostEqual(fmean(vals), float(row[fmt + "_" + metric]))

    def test_overall_weights(self):
        tasks = {f: dict.fromkeys(keys, 0) for f, (_, keys) in TASKS.items()}
        self.assertAlmostEqual(composite(1, tasks)["overall_255"], 172 / 255)
        tasks["boxes"]["mIoU"] = 1
        self.assertAlmostEqual(composite(0, tasks)["overall_255"], 28 / (255 * 3))
        for metrics in tasks.values():
            metrics.update(dict.fromkeys(metrics, 1))
        self.assertAlmostEqual(composite(1, tasks)["overall_255"], 1)
        tasks["boxes"].pop("occlusion_F1")
        with self.assertRaises(KeyError):
            composite(0, tasks)

    def test_recompute_from_questions(self):
        self.assertEqual(self.models, sorted(self.models, key=lambda m: -float(m["overall_255"])))
        for row in self.models:
            model = row["model"]
            credit = model + "_overall_credit"
            for q in self.questions:
                if q["format"] != "boxes":
                    self.assertAlmostEqual(float(q[model]), float(q[credit]))
            self.assertAlmostEqual(fmean(float(q[credit]) for q in self.questions), float(row["overall_255"]))
            structured = [q for q in self.questions if q["metric"] != "exact"]
            self.assertAlmostEqual(fmean(float(q[credit]) for q in structured), float(row["structured_83"]))
            tracks = [float(q[credit]) for q in structured if q["format"] == "boxes"]
            self.assertAlmostEqual(fmean(tracks), fmean(float(v) for k, v in row.items() if k.startswith("boxes_")))

    def test_published_tables(self):
        for name, result in (("summary", self.models), ("questions", self.questions)):
            published = list(read_csv(HERE / (name + ".csv")))
            self.assertEqual(len(published), len(result))
            for a, b in zip(published, result, strict=True):
                self.assertEqual(a.keys(), b.keys())
                for key, value in a.items():
                    try:
                        self.assertAlmostEqual(float(value), float(b[key]), places=12)
                    except ValueError:
                        self.assertEqual(value, b[key])
