"""Read-evidence regressions for the isolated Skeleton comparison."""

import io
import json
import unittest
from collections import Counter
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory

import motion
import native_skeleton as video
from examples import motion_video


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

    def test_offline_template(self):
        for item in self.rows:
            q = item["task"]
            packet = motion_video.payload(q, "file-test")
            self.assertEqual(packet["instructions"], item["instructions"])
            self.assertEqual(packet["model"], item["model_reported"])
            self.assertFalse(packet["store"])
            self.assertFalse(packet["parallel_tool_calls"])
            self.assertEqual(packet["max_tool_calls"], 1)
            self.assertEqual(packet["image"], {"context_compression": "disabled"})
            self.assertEqual(
                packet["tools"], [{"type": "video_read", "execution": "server"}]
            )
            self.assertEqual(len(packet["input"]), 1)
            clip, question = packet["input"][0]["content"]
            self.assertEqual(
                clip,
                {
                    "type": "input_video_reference",
                    "file_id": "file-test",
                    "execution": "server",
                },
            )
            self.assertEqual(
                question,
                {
                    "type": "input_text",
                    "text": motion.TASKS[q]["prompt"].removesuffix(" No tools."),
                },
            )
        with self.assertRaises(ValueError):
            motion_video.payload("NO-SUCH-ID", "file-test")

    def test_pilot_export(self):
        with TemporaryDirectory() as directory:
            dest = Path(directory) / "test"
            motion_video.prepare("B28", dest)
            self.assertEqual(
                {p.name for p in dest.iterdir()}, {"clip.mp4", "request.json"}
            )
            pilot = next(z for z in self.rows if z["task"] == "B28")
            self.assertEqual(
                sha256((dest / "clip.mp4").read_bytes()).hexdigest(),
                pilot["input_sha256"],
            )
            self.assertEqual(
                json.loads((dest / "request.json").read_text()),
                motion_video.payload("B28", "FILE_ID"),
            )
            with self.assertRaises(FileExistsError):
                motion_video.prepare("B28", dest)
