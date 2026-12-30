"""Offline release checks for the complete Astra video run."""

import io
import unittest
from collections import Counter, defaultdict
from statistics import fmean

import motion as m
import motion_board as board
import native_records as video
import native_skeleton as paired
from examples import motion_video as adapter


class AllTemplates(unittest.TestCase):
    def test_exactly_one_server_view(self):
        for k in m.selection("all"):
            with self.subTest(task=k):
                q = m.TASKS[k]
                body = adapter.payload(k, "file-demo")
                self.assertEqual(body["model"], "gpt-6.3-astra")
                self.assertEqual(body["image"], {"context_compression": "disabled"})
                self.assertEqual(body["reasoning"], {"effort": "high"})
                self.assertEqual(body["max_output_tokens"], 4096)
                self.assertEqual(body["max_tool_calls"], 1)
                self.assertFalse(body["parallel_tool_calls"])
                self.assertFalse(body["store"])
                self.assertEqual(
                    body["tools"], [{"type": "video_read", "execution": "server"}]
                )
                self.assertEqual(len(body["input"]), 1)
                clip, text = body["input"][0]["content"]
                self.assertEqual(
                    clip,
                    {
                        "type": "input_video_reference",
                        "file_id": "file-demo",
                        "execution": "server",
                    },
                )
                self.assertEqual(text["type"], "input_text")
                prompt = text["text"]
                self.assertNotIn(" No tools.", prompt)
                for option in (q["options"] or {}).values():
                    self.assertIn(option, prompt)
                if q["skeleton"]:
                    self.assertEqual(prompt, q["prompt"].removesuffix(" No tools."))
                else:
                    self.assertNotIn("sampling grid", prompt.lower())
                    self.assertNotIn("32 images", prompt)
                if q["kind"] != "camera":
                    self.assertIn(q["question"], prompt)

    def test_matching_windows_and_diagrams(self):
        diagrams, boxes = Counter(), 0
        for k in m.selection("all"):
            info = adapter.clip_info(k)
            q = m.TASKS[k]
            c = m.CLIPS[q["take"]]
            self.assertEqual(info["fps"], 60)
            self.assertEqual(info["first"], q["indices"][0])
            self.assertEqual(info["last"], q["indices"][-1])
            self.assertEqual(info["frames"], info["last"] - info["first"] + 1)
            if q["kind"] == "camera":
                self.assertEqual(info["width"], c["width"] + c["height"] + 8)
                self.assertIn("four synchronized", adapter.question(k))
                diagrams[info["width"], info["height"]] += 1
            else:
                self.assertEqual(info["width"], c["width"])
            if q["format"] == "boxes":
                self.assertEqual(info["frames"], 236)
                self.assertEqual(info["first"], q["time_origin"])
                boxes += 1
        self.assertEqual(diagrams, {(968, 384): 17, (1008, 360): 9})
        self.assertEqual(boxes, 28)


class PublishedNativeRun(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = video.records()
        cls.summary, cls.detail = paired.comparison(full=True)

    def test_complete_single_pass(self):
        self.assertEqual(list(self.rows), m.selection("all"))
        self.assertEqual(len(self.rows), 285)
        pilot = video.records(full=False)
        self.assertEqual({k: self.rows[k] for k in pilot}, pilot)
        self.assertEqual(len(self.rows.keys() - pilot.keys()), 225)
        self.assertEqual(
            Counter(m.variant(m.TASKS[k], "primary") for k in self.rows),
            {"sparse": 44, "dynamic": 241},
        )
        self.assertFalse(set(self.rows) & set(m.selection("captions")))
        self.assertEqual(len({m.TASKS[k]["group"] for k in self.rows}), 255)

    def test_reproduce_both_exports(self):
        for rows, name in [(self.summary, "full.csv"), (self.detail, "full-items.csv")]:
            buffer = io.StringIO()
            paired.write(rows, buffer)
            self.assertEqual(buffer.getvalue(), (video.DEFAULT / name).read_text())
        self.assertEqual([d["id"] for d in self.detail], list(self.rows))
        totals = self.summary[0]
        self.assertEqual(totals["improved"] + totals["declined"] + totals["tied"], 255)
        self.assertEqual(
            next(r["video_pct"] for r in self.summary if r["split"] == "skeleton"),
            46.666667,
        )

    def test_group_scores_and_blank_answers(self):
        groups = defaultdict(list)
        for d in self.detail:
            r = self.rows[d["id"]]
            self.assertEqual(r["answer"], d["video_answer"])
            if not r["answer"].strip():
                self.assertFalse(d["video_valid"])
                self.assertEqual(d["video_score"], 0)
            groups[d["group"]].append(d["video_score"])
        self.assertEqual(Counter(map(len, groups.values())), {1: 245, 4: 10})
        self.assertAlmostEqual(
            100 * fmean(fmean(a) for a in groups.values()),
            self.summary[0]["video_pct"],
            places=6,
        )

    def test_route_appears_only_on_matched_splits(self):
        active, names = board.load_published()
        self.assertEqual(len(names), 13)
        outputs = board.summary(active, names)
        rows = {
            name: row
            for name, tab in outputs.items()
            for row in tab["rows"]
            if row["model"] == video.ROUTE
        }
        self.assertEqual(set(rows), {"overall", "skeleton"})
        self.assertEqual(rows["overall"]["rounds"], 1)
        self.assertAlmostEqual(
            rows["overall"]["score"], self.summary[0]["video_pct"], places=6
        )
        self.assertEqual(rows["overall"]["invalid"], self.summary[0]["video_invalid"])

    def test_corrupt_evidence(self):
        row = self.rows["B28"]
        for patch in [
            {"video_compression": False},
            {"read_count": True},
            {"requested_fps": 1},
            {"requested_interval": [1, 5]},
            {
                "timestamps_seconds": row["timestamps_seconds"][::2],
                "frames_returned": 32,
            },
            {"source_frames": 301},
            {"input_sha256": "0" * 64},
        ]:
            with self.subTest(fields=tuple(patch)), self.assertRaises(ValueError):
                video.check_read({**row, **patch})
        k = m.selection("camera")[0]
        damaged = {**self.rows, k: {**self.rows[k], "input_sha256": "1" * 64}}
        with self.assertRaises(ValueError):
            video.check_alignment(video.DEFAULT, damaged)
