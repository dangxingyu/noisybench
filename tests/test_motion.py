"""The release checks run offline. Set NOISYBENCH_MEDIA for all optional media checks."""

import hashlib
import io
import json
import tempfile
import unittest
from collections import Counter
from pathlib import Path

import numpy as np
import motion as m
import motion_data as loader


class Coverage(unittest.TestCase):
    def test_union(self):
        self.assertEqual(len(m.TASKS), 360)
        self.assertEqual(len(m.CLIPS), 277)
        self.assertEqual(len(m.selection("captions")), 75)
        self.assertEqual(len({m.TASKS[k]["scene"] for k in m.selection("captions")}), 75)
        self.assertEqual(set(m.selection("points")) | set(m.selection("paired")), set(m.selection()))
        self.assertFalse(set(m.selection("points")) & set(m.selection("paired")))
        self.assertEqual(Counter(q["kind"] for q in m.TASKS.values()), dict(main=259, camera=26, qa=75))
        self.assertEqual(len(m.selection("small-paired")), 53)
        self.assertEqual(len(m.selection("camera")), 26)
        self.assertFalse(set(m.selection("captions")) & set(m.selection()))
        self.assertEqual({q["take"] for q in m.TASKS.values()}, set(m.CLIPS))
        self.assertNotRegex(json.dumps(m.TASKS, ensure_ascii=False), r"[一-鿿]")

    def test_chronology(self):
        packets = m.index_packets()
        for k, q in m.TASKS.items():
            clip = m.CLIPS[q["take"]]
            self.assertEqual(clip["fps"], 60)
            self.assertTrue(0 <= min(q["indices"]) and max(q["indices"]) < clip["frames"])
            self.assertEqual(q["indices"], sorted(set(q["indices"])))
            self.assertEqual(len(q["indices"]), 64)
            self.assertIn((k, "primary"), packets)
            if q["format"] == "choice":
                self.assertEqual(
                    list(q["options"]), q["response"].removeprefix("Return one of ").split(" / ")
                )
                self.assertIn(m.key()[k]["value"], q["options"])
            if q["track"] == "points":
                self.assertEqual(m.variant(q, "primary"), "sparse")
                with self.assertRaises(ValueError):
                    m.variant(q, "dynamic")
            else:
                self.assertEqual(m.variant(q, "primary"), "dynamic")
                self.assertEqual(packets[k, "primary"], packets[k, "dynamic"])
                self.assertEqual(set(clip["assets"]), {"rgb", "dynamic", "fixed"})
                if q["kind"] != "qa":
                    self.assertNotEqual(packets[k, "primary"], packets[k, "fixed"])
            if q["kind"] == "camera":
                self.assertIn((k, "rgb"), packets)
                self.assertEqual(len(q["paths"]), 4)
                self.assertEqual(q["indices"][0], q["path_frames"][0])
                self.assertEqual(q["indices"][-1], q["path_frames"][-1])
                self.assertNotEqual(packets[k, "primary"], packets[k, "rgb"])

    def test_all_answers_and_coverage(self):
        labels = m.selection()
        rows = {k: m.objective(k, m.key()[k]["value"]) for k in labels}
        self.assertEqual(m.aggregate(rows, labels), dict(inputs=285, groups=255, score=1.0, invalid=0))
        self.assertTrue(all(not m.objective(k, "")["valid"] for k in labels))
        mini = m.selection("skeleton")
        summary = m.aggregate({k: rows[k] for k in mini}, mini)
        self.assertEqual((summary["inputs"], summary["groups"]), (60, 30))
        with self.assertRaises(ValueError):
            m.aggregate(rows, labels + labels[:1])
        with self.assertRaises(ValueError):
            m.aggregate(rows, labels[1:])
        with self.assertRaises(ValueError):
            m.aggregate({}, labels)
        self.assertEqual(m.objective("B41", "E")["credit"], 1)
        self.assertEqual(m.objective("Q177", 537)["credit"], 1)
        self.assertEqual(m.objective("Q177", 538)["credit"], 0)
        self.assertIn("one twelfth", m.TASKS["Q108"]["question"])
        self.assertNotIn("arms", str(m.key()["DESC-B19"]))
        self.assertEqual(len(m.key()["Q045"]["value"]), 16)

    def test_group_balance(self):
        ks = [k for k in m.selection() if m.TASKS[k]["group"] == "Q136"]
        self.assertEqual(len(ks), 4)
        self.assertEqual({m.key()[k]["value"] for k in ks}, set("ABCD"))
        rows = {k: dict(credit=1.0, valid=True) for k in ks}
        rows["B28"] = dict(credit=0.0, valid=True)
        self.assertEqual(m.aggregate(rows, list(rows))["score"], 0.5)

    def test_caption_evidence(self):
        k = "DESC-B19"
        text = "The figure jumps."
        _, body = m.judge_prompt(k, text)
        self.assertEqual(set(json.loads(body)), {"facts", "candidate"})
        self.assertNotIn(k, body)
        self.assertEqual(m.caption_score(k, text, '{"evidence":["figure","jumps",null]}')["credit"], 2 / 3)
        with self.assertRaises(ValueError):
            m.caption_score(k, text, '{"evidence":["rider",null,null]}')
        with self.assertRaises(ValueError):
            m.objective(k, text)
        self.assertEqual(m.caption_score(k, "", "")["credit"], 0)

    def test_clip_transfer(self):
        p = m.packet("B28")
        self.assertEqual(len(p.frames), 64)
        self.assertEqual(p.digest(), m.index_packets()["B28", "primary"])
        self.assertNotIn("B28", p.text)
        for maximum in (255, 220):
            frame = np.zeros((64, 64), np.uint8)
            frame[10:30] = maximum
            bgr = np.repeat(frame[:, :, None], 3, 2)
            a = m.media.Packet("test", (m.media.png(bgr),), 60)
            b = m.delivery(a, {"tones": [0, maximum]}, "fixed", False)
            np.testing.assert_array_equal(m.media.pixels(b.frames[0]), bgr)
            self.assertIs(m.delivery(a, {}, "dynamic", True), a)

    def test_missing_or_repeated(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "answers.jsonl"
            p.write_text('{"id":"B28","answer":"A"}\n' * 2)
            with self.assertRaises(ValueError):
                m.indexed(p, ["B28"])

    def test_release_index(self):
        catalog = json.loads((m.SPEC / "fetch.json").read_text())
        expected = {a["file"] for clip in m.CLIPS.values() for a in clip["assets"].values()}
        actual = [f for item in catalog["bundles"] for f in item["members"]]
        actual.extend(catalog["originals"])
        actual.append("B28/sparse.mp4")
        self.assertEqual(set(actual), expected)
        self.assertEqual(len(actual), len(expected))
        data = b"example"
        info = dict(bytes=len(data), sha256=hashlib.sha256(data).hexdigest())
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "clip"
            with self.assertRaises(ValueError):
                loader.target(Path(d), "../file")
            with self.assertRaises(ValueError):
                loader.install(io.BytesIO(data[:-1]), p, info)
            self.assertFalse(p.exists())
            loader.install(io.BytesIO(data), p, info)
            self.assertEqual(p.read_bytes(), data)
            p.write_bytes(b"user-owned")
            with self.assertRaises(ValueError):
                loader.install(io.BytesIO(data), p, info)
            self.assertEqual(p.read_bytes(), b"user-owned")


if __name__ == "__main__":
    unittest.main()
