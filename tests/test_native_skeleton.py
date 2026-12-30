"""Read-evidence regressions for the isolated Skeleton comparison."""

import io
import json
import unittest
from collections import Counter

import motion
import native_skeleton as video


class NativeVideo(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory = video.DEFAULT / "native"
        cls.rows = [
            json.loads(x)
            for x in (cls.directory / "reads.jsonl").read_text().splitlines()
        ]

    def test_replay(self):
        summary, items = video.comparison()
        for result, stem in [(summary, "summary"), (items, "items")]:
            buf = io.StringIO()
            video.write(result, buf)
            self.assertEqual(
                (self.directory / (stem + ".csv")).read_text(), buf.getvalue()
            )
        self.assertEqual({x["id"] for x in items}, set(motion.selection("skeleton")))
        self.assertEqual(len(items), 60)
        self.assertEqual(len({x["group"] for x in items}), 30)
        self.assertTrue(all(x["video_valid"] for x in items))
        self.assertEqual(Counter(x["samples"] for x in items), {64: 37, 65: 23})
        self.assertEqual(summary[0]["video_correct"], 23)
        self.assertEqual(summary[0]["frames_correct"], 17)
        self.assertEqual(summary[0]["delta_pp"], 7.5)

    def test_missing_or_extra_read(self):
        for patch in [
            {"read_count": 0},
            {"attempts": 2},
            {"read_count": 2},
            {"other_call_count": 1},
        ]:
            with self.subTest(patch=patch), self.assertRaises(ValueError):
                video.check_read({**self.rows[0], **patch})

    def test_compressed_or_unverified(self):
        for patch in [
            {"image_compression_reported": "auto"},
            {"video_compression": 0.01},
            {"video_compression": None},
            {"model_reported": "unverified"},
            {"prompt_sha256": ""},
        ]:
            with self.subTest(patch=patch), self.assertRaises(ValueError):
                video.check_read({**self.rows[0], **patch})

    def test_bad_coverage(self):
        t = self.rows[0]["timestamps_seconds"]
        for invalid in [t[:-1], t[::-1], [t[0], *t[:-1]], [x / 2 for x in t]]:
            with self.assertRaises(ValueError):
                video.check_read({**self.rows[0], "timestamps_seconds": invalid})

    def test_counterfactuals(self):
        _, items = video.comparison()
        repeated = []
        for group in sorted({x["group"] for x in items}):
            members = [x for x in items if x["group"] == group]
            if len(members) == 4:
                self.assertEqual(
                    len(
                        {
                            str(sorted(motion.TASKS[x["id"]]["options"].items()))
                            for x in members
                        }
                    ),
                    1,
                )
                self.assertEqual(
                    {motion.key()[x["id"]]["value"] for x in members}, set("ABCD")
                )
                if len({x["video_answer"] for x in members}) == 1:
                    repeated.append(group)
        self.assertEqual(repeated, ["Q136", "Q161", "Q168", "Q176", "Q193"])
