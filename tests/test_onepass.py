"""No tokens, external network or installed CLI required."""

import json
import os
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest import TestCase, mock

from examples.onepass import batch, cli, metrics, score


class OnePassTests(TestCase):
    def test_cli_entrypoints_in_fresh_interpreters(self):
        # In-process discovery can mask an import that only works after importing bench.
        for module in ("examples.onepass.score", "examples.onepass.batch"):
            with self.subTest(module=module):
                proc = subprocess.run(
                    [sys.executable, "-B", "-m", module, "--help"],
                    cwd=Path(__file__).resolve().parents[1],
                    env={"PATH": os.defpath, "OPENBLAS_NUM_THREADS": "1", "PYTHONNOUSERSITE": "1"},
                    capture_output=True,
                    timeout=30,
                )
                self.assertEqual(proc.returncode, 0, proc.stderr.decode("utf8", "replace"))
                self.assertIn(b"usage:", proc.stdout)

    def test_claude_window_and_usage_are_separate(self):
        init = {"type": "system", "subtype": "init", "session_id": "test", "tools": [], "mcp_servers": []}
        message = {"id": "one", "model": "sample", "content": [{"type": "text", "text": "A"}]}
        reply = {"type": "assistant", "message": message}
        result = {"type": "result", "subtype": "success", "num_turns": 1, "result": "A", "usage": {}}

        def event(**info):
            return {"type": "rate_limit_event", "rate_limit_info": info}

        eligible = event(
            status="allowed", rateLimitType="overage", overageStatus="allowed", isUsingOverage=False
        )
        self.assertEqual(cli.parse_cc([init, reply, eligible, result], "sample")[0], "A")
        for rates in (
            [],
            [event(status="allowed", rateLimitType="five_hour")],
            [eligible, event(status="allowed", isUsingOverage=True)],
            [event(status="allowed_warning", isUsingOverage=False), eligible],
            [event(status="rejected", isUsingOverage=False)],
        ):
            with self.subTest(rates=rates), self.assertRaisesRegex(RuntimeError, "overage_or_unconfirmed"):
                cli.parse_cc([init, reply, *rates, result], "sample")

    def test_retry_rejected(self):
        s = SimpleNamespace(
            fault=False,
            logs=[
                {"event.name": "codex.conversation_starts", "model": "example", "reasoning_effort": "high"},
                {"event.name": "codex.user_prompt"},
                {
                    "event.name": "codex.api_request",
                    "attempt": 0,
                    "endpoint": "/responses",
                    "http.response.status_code": 200,
                    "auth.retry_after_unauthorized": False,
                },
                {"event.name": "codex.sse_event", "event.kind": "response.completed"},
            ],
        )
        self.assertEqual(metrics.check_codex(s, "example")["requests"], 1)
        s.logs.insert(2, dict(s.logs[2]))
        with self.assertRaises(RuntimeError):
            metrics.check_codex(s, "example")

    def test_tool_rejected(self):
        events = [
            {"type": "thread.started", "thread_id": "x"},
            {"type": "turn.started"},
            {"type": "item.completed", "item": {"type": "command_execution"}},
        ]
        with self.assertRaisesRegex(RuntimeError, "tool"):
            cli.parse_cx(events, None)

    def test_child_environment(self):
        with TemporaryDirectory() as t:
            env = cli.clean(Path(t))
            self.assertFalse(
                {
                    "ANTHROPIC_API_KEY",
                    "CODEX_KEY",
                    "OPENAI_API_KEY",
                    "CODEX_ACCESS_TOKEN",
                    "CLAUDE_CODE_OAUTH_TOKEN",
                    "ANTHROPIC_BASE_URL",
                    "OPENAI_BASE_URL",
                }
                & set(env)
            )

    def test_schedule(self):
        jobs = list(batch.cells([f"item_{i}" for i in range(285)]))
        self.assertEqual(len(jobs), 3422)
        self.assertEqual(len(set(jobs)), len(jobs))

    def test_resume_demo(self):
        with TemporaryDirectory() as tmp:
            c = SimpleNamespace(
                client="codex",
                model="model",
                subset="demo",
                max_calls=2,
                out=Path(tmp),
                jobs=2,
                unit_cap=None,
                token_rates=None,
                reserve=0,
            )
            called = []

            def stub(*args):
                called.append(len(args[-1]))
                a = {1: "84-59-16", 2: "16-59-84"}.get(len(called), "A")
                return dict(
                    answer=a,
                    answer_hash=metrics.digest(a),
                    proof=dict(requests=1, prompts=1, transport="sse", terminal="response.completed"),
                    client="codex-cli 0.179.0",
                    effort="high",
                    tools_called=0,
                    session_hash=metrics.digest(str(len(called))),
                    usage={},
                )

            with mock.patch.object(batch, "measure", side_effect=stub), mock.patch("builtins.print"):
                self.assertEqual(batch.run(c), 0)
                self.assertEqual(called, [64, 64])
                c.max_calls = 14
                self.assertEqual(batch.run(c), 0)
                self.assertEqual(len(called), 14)
                self.assertEqual(batch.run(c), 0)
                self.assertEqual(len(called), 14)

            sheet = c.out / "credits.csv"
            result = score.summarize(c.out, credits=sheet)
            self.assertEqual(len(sheet.read_text().splitlines()), 1 + 12 * 2)
            self.assertNotIn("control", sheet.read_text())
            self.assertTrue(result["complete_design"])
            self.assertEqual(result["scored_trials"], 12)
            prefix = score.summarize(c.out, rounds=2)
            self.assertFalse(prefix["complete_design"])
            self.assertFalse(prefix["all_assigned"])
            self.assertEqual(prefix["runs"], 8)
            self.assertEqual(prefix["scored_trials"], 8)
            for arm in ("ordered", "shuffle", "text", "still"):
                self.assertEqual(prefix["matched"][arm]["repeats"], [1, 2])
            for invalid in (0, True, -1, 4, 1.5):
                with self.assertRaises(ValueError):
                    score.summarize(c.out, rounds=invalid)
            with self.assertRaises(ValueError):
                score.summarize(c.out, partial=True, rounds=1)
            a = c.out / "1/ordered/B28.json"
            b = c.out / "2/ordered/B28.json"
            old = json.loads(b.read_text())
            for field, value in (
                ("session_hash", json.loads(a.read_text())["session_hash"]),
                ("packet", "0" * 64),
                ("tools_called", 1),
            ):
                b.write_text(json.dumps({**old, field: value}))
                with self.assertRaises(ValueError):
                    score.summarize(c.out)
            rejected = {
                k: old[k] for k in ("rep", "arm", "id", "model", "started", "seconds", "images", "packet")
            }
            rejected.update(status="excluded", reason="request_count")
            b.write_text(json.dumps(rejected))
            with self.assertRaises(ValueError):
                score.summarize(c.out)
            table = c.out / "excluded.csv"
            audit = score.summarize(c.out, account_exclusions=True, credits=table)
            self.assertFalse(audit["complete_design"])
            self.assertTrue(audit["all_assigned"])
            self.assertEqual(audit["scored_trials"], 11)
            self.assertEqual(audit["exclusions"], {"request_count": 1})
            self.assertEqual(audit["matched"]["ordered"]["status"]["excluded"], 1)
            self.assertEqual(audit["matched"]["ordered"]["assigned"], 3)
            self.assertEqual(table.read_text().count("excluded,exact,0"), 2)
            for change in ({"packet": "1" * 64}, {"answer": "A"}, {"model": "different"}):
                b.write_text(json.dumps({**rejected, **change}))
                with self.assertRaises(ValueError):
                    score.summarize(c.out, account_exclusions=True)
            b.unlink()
            with self.assertRaises(ValueError):
                score.summarize(c.out, account_exclusions=True)
            with self.assertRaises(ValueError):
                score.summarize(c.out)
            with self.assertRaises(ValueError):
                score.summarize(c.out, rounds=2)
            self.assertEqual(score.summarize(c.out, rounds=1)["scored_trials"], 4)
            partial = score.summarize(c.out, partial=True)
            self.assertFalse(partial["complete_design"])
            self.assertEqual(partial["runs"], 11)
