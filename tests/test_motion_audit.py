"""Exercise the public pair audit without downloading the full film collection."""

import csv
import unittest
from unittest.mock import patch

import numpy as np

import motion
import motion_audit


class PairAudit(unittest.TestCase):
    def test_cut_reset_wrong_phase_and_stalled_refresh(self):
        def frame(bits):
            return np.array([bits], dtype=np.uint8) * 255

        clip = {"key": "toy", "width": 2, "height": 1, "frames": 6, "cuts": [3]}
        fixed = [frame([0, 0])] * 3 + [frame([1, 1])] * 3
        dynamic = [frame([0, 0]), frame([1, 0]), frame([1, 0]), frame([1, 1]), frame([0, 1]), frame([0, 0])]

        def stream(meta, arm, indices, root):
            self.assertEqual(indices, list(range(6)))
            return iter(fixed if arm == "fixed" else dynamic)

        with patch.object(motion, "frames", stream):
            report = motion_audit.paired(clip)
            self.assertEqual(report["shots"], 2)
            self.assertEqual(report["same_start"], 2)
            self.assertEqual(report["within_shot_pairs"], 4)
            self.assertEqual(report["distinct_later_frames"], 4)
            self.assertEqual(report["changed_gap_frames"], 3)
            self.assertEqual(report["change_when_fixed_static_pct"], 37.5)
            self.assertEqual(report["fixed_mad"], 0)
            dynamic[3] = frame([0, 1])
            self.assertEqual(motion_audit.paired(clip)["same_start"], 1)

    def test_all_released_pairs_are_covered(self):
        with (motion.SPEC / "paired.csv").open(encoding="utf-8", newline="") as stream:
            rows = list(csv.DictReader(stream))
        self.assertEqual(len(rows), 233)
        takes = {k for k, c in motion.CLIPS.items() if "fixed" in c["assets"]}
        self.assertEqual(takes, {d["take"] for d in rows})
        for d in rows:
            clip = motion.CLIPS[d["take"]]
            n = clip["frames"]
            starts = len(set(clip["cuts"]) | {0})
            self.assertEqual(int(d["frames"]), n)
            self.assertEqual(int(d["shots"]), starts)
            self.assertEqual(int(d["same_start"]), starts)
            for key in ["within_shot_pairs", "distinct_later_frames", "changed_gap_frames"]:
                self.assertEqual(int(d[key]), n - starts, d["take"])
            self.assertGreater(float(d["gap_mad"]), 0)

    def test_updated_tracking_targets(self):
        rower = motion.TASKS["Q164"]
        self.assertIn("shoes and hands", rower["question"])
        self.assertIn(rower["question"], rower["prompt"])
        self.assertEqual(motion.key()["Q164"]["value"][1], [0] * 4)
        self.assertGreater(motion.key()["Q164"]["value"][2][3], 335)
        self.assertEqual(motion.key()["Q134"]["value"][2:4], [[0] * 4] * 2)
