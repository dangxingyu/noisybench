"""Public v50 table and transport regressions. No account or network required."""

import csv
import json
import io
import os
from collections import Counter
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from examples import motion_cli, motion_router
from examples.onepass import cli
import motion as m
import motion_board as board


def read(path):
    with path.open(encoding="utf-8", newline="") as fp:
        return list(csv.DictReader(fp))


class Catalogue(unittest.TestCase):
    def test_mapping(self):
        rows = read(m.BASE / "INDEX.csv")
        scenes = read(m.SPEC / "scenes.csv")
        self.assertEqual(len(rows), 360)
        self.assertEqual({x["id"] for x in rows}, set(m.TASKS))
        checksums = m.index_packets()
        for r in rows:
            k = r["id"]
            q = m.TASKS[k]
            self.assertEqual(r["group"], q["group"])
            self.assertEqual(r["sha256"], checksums[k, "primary"])
            self.assertEqual(r["tier"], board.tier(q))
            self.assertEqual(r["question"], q["question"])
            self.assertTrue(r["link"].endswith("?q=" + k + "#tasks"))
        self.assertEqual(len({x["scene"] for x in scenes}), 75)
        self.assertEqual(Counter(x["tier"] for x in scenes), {"basic": 34, "cartoon": 10, "detailed": 31})
        self.assertEqual(Counter(k for x in scenes for k in x["objectives"].split()), Counter(m.selection()))
        self.assertEqual(Counter(x["description"] for x in scenes), Counter(m.selection("captions")))
        for r in scenes:
            self.assertEqual(m.TASKS[r["description"]]["scene"], r["scene"])
            self.assertEqual(int(r["groups"]), len({m.TASKS[i]["group"] for i in r["objectives"].split()}))
        self.assertEqual(set(m.selection("skeleton")), set((m.BASE / "skeleton.txt").read_text().split()))

    def test_task_map(self):
        rows = read(m.SPEC / "task-map.csv")
        groups = {r["group"]: r for r in rows}
        self.assertEqual(len(rows), len(groups))
        self.assertEqual(set(groups), {m.TASKS[k]["group"] for k in m.selection()})
        self.assertEqual(len({r["skill_id"] for r in rows}), 12)
        self.assertEqual(len({(r["skill_id"], r["subskill"]) for r in rows}), 42)
        self.assertEqual(
            Counter(k for r in rows for k in r["input_ids"].split()), Counter(m.selection())
        )
        for group, row in groups.items():
            ids = row["input_ids"].split()
            self.assertEqual(len(ids), int(row["inputs"]))
            self.assertIn(group, ids)
            self.assertTrue(all(row[k] for k in ("skill", "skill_zh", "subskill", "subskill_zh")))
            for k in ids:
                task = m.TASKS[k]
                self.assertEqual(task["group"], group)
                self.assertEqual(task["scene"], row["scene"])
                self.assertEqual(task["kind"] == "camera", row["skill_id"] == "camera")
                self.assertEqual(task["format"], row["format"])
            self.assertTrue(row["url"].endswith("?q=" + group + "#tasks"))
        self.assertEqual(groups["Q116"]["skill_id"], "direction")
        self.assertEqual(groups["Q178"]["skill_id"], "spatial")
        self.assertEqual(groups["Q188"]["skill_id"], "pose")

    def test_shared_box_clock(self):
        tasks = {k: q for k, q in m.TASKS.items() if q["format"] == "boxes"}
        self.assertEqual(len(tasks), 28)
        slots = [37, 48, 97, 112, 160, 175, 209, 231]
        indices = [round(t * 235 / 63) for t in range(64)]
        masks = []
        held = []
        for k, q in tasks.items():
            start, end = q["interval"]
            self.assertEqual(start, q["time_origin"])
            self.assertEqual(end, start + 235)
            self.assertTrue(0 <= start <= end < m.CLIPS[q["take"]]["frames"])
            self.assertEqual(q["indices"], [start + t for t in indices])
            ctx = q["context"]
            self.assertEqual(ctx["seed_frame"], 0)
            self.assertEqual(ctx["frames"], slots)
            self.assertIn(",".join(map(str, indices)), q["prompt"])
            self.assertIn(json.dumps(ctx, separators=(",", ":")), q["prompt"])
            self.assertTrue(all(t in indices for t in slots))
            truth = m.key()[k]["value"]
            self.assertEqual(len(truth), len(slots))
            masks.append(sum(1 << i for i, box in enumerate(truth) if not any(box)))
            self.assertEqual(m.objective(k, truth)["credit"], 1)
            held.append(m.objective(k, [ctx["seed_box_xyxy"]] * 8)["metrics"])
        self.assertEqual(Counter(x.bit_count() for x in masks), {1: 21, 2: 7})
        self.assertEqual([sum((x >> i) & 1 for x in masks) for i in range(8)], [5] * 7 + [0])

        def mean_f1(prediction):
            return sum(
                2 * (prediction & x).bit_count() / (x.bit_count() + prediction.bit_count())
                for x in masks
            ) / len(masks)

        self.assertAlmostEqual(max(map(mean_f1, range(256))), 0.29861111111)
        self.assertAlmostEqual(mean_f1(0b00011100), 0.24285714285714285)
        for metric, expected in (("mIoU", 0.303588), ("occlusion_F1", 0), ("reacquisition_mIoU", 0.130965)):
            self.assertAlmostEqual(sum(row[metric] for row in held) / len(held), expected, places=5)

    def test_panels(self):
        active = {}
        for arm, part in board.ARMS.items():
            for rep in range(1, 3 if arm == "primary" else 2):
                x = 1.0 if arm == "rgb" or rep == 2 else 0.0
                active["Reader", arm, rep] = {
                    k: dict(credit=x, answer="", valid=True, metrics=dict(subject=x, motion=x, change=x))
                    for k in m.selection(part)
                }
        sentence = "A figure jumps."
        evidence = ["figure", "jumps", None]
        for k in m.selection("captions"):
            active["Reader", "qa", 1][k] = dict(
                board.grade(dict(arm="qa", id=k, answer=sentence, evidence=evidence)), answer=sentence
            )
        panels = board.summary(active, ["Reader"])

        def row(k):
            return panels[k]["rows"][0]

        self.assertEqual(row("overall")["score"], 50)
        self.assertEqual(row("overall")["rounds"], 2)
        self.assertEqual(row("skeleton")["score"], 50)
        self.assertEqual(row("camera")["delta"], 100)
        self.assertEqual(row("background")["delta"], 0)
        self.assertAlmostEqual(row("qa")["score"], 200 / 3)
        for k in m.selection("captions"):
            self.assertEqual(row("qa")["evidence"][k], evidence)
            self.assertEqual(row("qa")["examples"][k], sentence)
        self.assertEqual(panels["background"]["groups"], 23)
        self.assertEqual(panels["skeleton"]["groups"], 30)

    def test_qa_conditions_partition_the_same_answers(self):
        answers = {}
        for k in m.selection("captions"):
            hit = m.variant(m.TASKS[k], "primary") == "sparse"
            facts = dict.fromkeys(("subject", "motion", "change"), int(hit))
            answers[k] = dict(credit=int(hit), valid=True, metrics=facts,
                              answer=k, quotes=[k if hit else None] * 3)
        panels = board.summary({("Reader", "qa", 1): answers}, ["Reader"])
        a, b, c = [panels[k]["rows"][0] for k in ("qa", "qa_dynamic", "qa_sparse")]
        self.assertEqual((len(b["items"]), len(c["items"])), (68, 7))
        self.assertEqual((b["score"], c["motion"]), (0, 100))
        self.assertEqual(a["examples"], b["examples"] | c["examples"])
        self.assertAlmostEqual(a["score"], (68*b["score"] + 7*c["score"]) / 75)

    def test_breakdown_rebuilds_the_overall_score(self):
        primary = m.selection()
        rows = {}
        for r in (1, 2):
            rows["Reader", "primary", r] = {
                k: dict(credit=(i + r) % 4 / 4, valid=True) for i, k in enumerate(primary)
            }
        rows["Reader", "primary", 2]["B28"] = dict(
            credit=0, valid=False, empty=True, truncated=True
        )
        overall = board.summary(rows, ["Reader"])["overall"]["rows"][0]
        out = io.StringIO()
        board.breakdown(rows, ["Reader"], out)
        groups = list(csv.DictReader(io.StringIO(out.getvalue())))
        for name, size in [("scene", 75), ("cue", 10), ("signal", 2), ("tier", 3), ("response", 21)]:
            subset = [x for x in groups if x["dimension"] == name]
            self.assertEqual(len(subset), size)
            for metric, expected in (
                ("groups", 255), ("inputs_per_round", 285), ("empty", 1),
                ("length_limit", 1), ("invalid", 1),
            ):
                self.assertEqual(sum(int(row[metric]) for row in subset), expected)
            score = sum(float(x["score"]) * int(x["groups"]) for x in subset) / 255
            self.assertAlmostEqual(overall["score"], score, places=5)

    def test_partial_results_rejected(self):
        sample = dict(
            model="Reader",
            id="B28",
            arm="primary",
            round=1,
            answer="C",
            valid=True,
            packet=m.index_packets()["B28", "primary"],
        )
        with tempfile.TemporaryDirectory() as root:
            p = Path(root) / "results.jsonl"
            p.write_text(json.dumps(sample) + "\n")
            with self.assertRaisesRegex(ValueError, "Incomplete"):
                board.load(p)
            p.write_text((json.dumps(sample) + "\n") * 2)
            with self.assertRaisesRegex(ValueError, "Repeated"):
                board.load(p)
            p.write_text(json.dumps(dict(sample, empty=True)))
            with self.assertRaisesRegex(ValueError, "empty flag"):
                board.load(p)
            p.write_text(json.dumps(dict(sample, packet="wrong")))
            with self.assertRaisesRegex(ValueError, "stimulus"):
                board.load(p)


class Transport(unittest.TestCase):
    def test_opt_in(self):
        with patch.dict(os.environ, {}, clear=True):
            with self.assertRaises(RuntimeError):
                motion_router.predict("x", "x", ())
            with self.assertRaises(ValueError):
                motion_cli.predict("x", "x", ())
        with patch.dict(
            os.environ,
            {"NOISYBENCH_CLIENT": "codex", "NOISYBENCH_LOGIN": "chatgpt", "NOISYBENCH_MODEL": "demo"},
            clear=True,
        ):
            with patch.object(motion_cli, "measure", return_value={"answer": "A"}) as call:
                self.assertEqual(motion_cli.predict("x", "y", ()), "A")
                self.assertTrue(call.call_args.kwargs["local_login"])
            os.environ["NOISYBENCH_CLIENT"] = "claude"
            with self.assertRaises(ValueError):
                motion_cli.predict("x", "y", ())

    def test_isolated_prompt_for_local_login(self):
        settings = SimpleNamespace(url="http://127.0.0.1", nonce="synthetic")
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            env = cli.clean(root)
            reference = root / "account"
            reference.mkdir()
            env["CODEX_HOME"] = str(reference)
            args, _ = cli.build_cx(root, settings, env, "example", "stay offline", "demo", ())
            self.assertIn("--ephemeral", args)
            self.assertIn("--ignore-user-config", args)
            self.assertIn("--ignore-rules", args)
            self.assertEqual((root / "home/.codex/instructions.md").read_text(), "stay offline")
            self.assertEqual(list(reference.iterdir()), [])
            self.assertEqual(env["CODEX_HOME"], str(reference))
            self.assertFalse({"CODEX_ACCESS_TOKEN", "CODEX_API_KEY", "OPENAI_API_KEY"} & set(env))

    def test_single_route(self):
        self.assertEqual(len(motion_router.ROUTES), 8)
        for model, route in motion_router.ROUTES.items():
            p = motion_router.request(model, "s", "p", [b"demo"] * 64)
            self.assertEqual(p["max_tokens"], 32768)
            self.assertEqual(p["provider"]["only"], [route["only"]])
            self.assertFalse(p["provider"]["allow_fallbacks"])
            self.assertEqual(len(p["messages"][1]["content"]), 65)
            self.assertNotIn("tools", p)
            self.assertEqual(p["tool_choice"], "none")
            self.assertEqual(p["transforms"], [])
            self.assertEqual(p["plugins"], [])
            self.assertEqual(p["reasoning"], dict(effort="high", exclude=True))
            msg = dict(role="assistant", content=None)
            resp = dict(
                model=model,
                provider=route["name"],
                choices=[dict(message=msg, finish_reason="length")],
                usage=dict(prompt_tokens=2048, cost=0.002),
            )
            self.assertEqual(m.answer_pair(motion_router.parse(resp, model)), ("", True))
            self.assertEqual(m.answer_pair("B"), ("B", False))
            for bad in (dict(answer="B", truncated=1), dict(answer="B", secret=0), None):
                with self.assertRaises(ValueError):
                    m.answer_pair(bad)
            for bad in (
                dict(provider="wrong"),
                dict(model="other"),
                dict(usage={}),
                dict(usage=dict(cost=0.001, prompt_tokens=1, server_tool_use={"tools": 1})),
            ):
                with self.assertRaises(ValueError):
                    motion_router.parse(dict(resp, **bad), model)
            msg["tool_calls"] = [{}]
            with self.assertRaises(ValueError):
                motion_router.parse(resp, model)


if __name__ == "__main__":
    unittest.main()
