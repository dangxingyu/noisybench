"""One-trial telemetry sink. Accept only authenticated, machine-local OTLP HTTP/JSON.
No filesystem, prompt text, model replies or credential material is used here.
"""

from __future__ import annotations

import gzip
import hmac
import io
import json
import secrets
import threading
from contextlib import contextmanager
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


def check(value, why):
    if not value:
        raise RuntimeError(why)


def digest(s):
    return sha256(s.encode()).hexdigest()


def keep(item):
    d = {}
    for a in item.get("attributes", []):
        key = a["key"]
        if key not in {
            "event.name",
            "event.kind",
            "http.response.status_code",
            "attempt",
            "auth.retry_after_unauthorized",
            "endpoint",
            "success",
            "model",
            "reasoning_effort",
            "query_source",
            "request_status",
            "effort",
            "response.has_tool_call",
            "llm_request.context",
            "request_id",
            "stop_reason",
            "auth.env_openai_api_key_present",
        }:
            continue
        value = next(iter(a["value"].values()), None)
        if key == "request_id" and isinstance(value, str):
            value = digest(value)
        d[key] = value
    return d


class Sink(ThreadingHTTPServer):
    allow_reuse_address = False
    daemon_threads = True

    def get_request(self):
        conn, addr = super().get_request()
        conn.settimeout(12)
        return conn, addr

    def handle_error(self, *_):
        self.fault = True


class Handle(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def reply(self, n):
        self.send_response(n)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", "2")
        self.end_headers()
        self.wfile.write(b"{}")

    def do_POST(self):
        s = self.server
        if (
            self.client_address[0] != "127.0.0.1"
            or self.path not in ("/v1/logs", "/v1/traces")
            or not hmac.compare_digest(self.headers.get("x-nb-proof", ""), s.nonce)
        ):
            return self.reply(403)
        try:
            size = int(self.headers.get("Content-Length", "-1"))
            maximum = 4 * 1024 * 1024
            check(not self.headers.get("Transfer-Encoding") and 0 < size <= maximum, "invalid telemetry")
            raw = self.rfile.read(size)
            if self.headers.get("Content-Encoding") == "gzip":
                with gzip.GzipFile(fileobj=io.BytesIO(raw)) as f:
                    raw = f.read(maximum + 1)
            check(len(raw) <= maximum, "large telemetry")
            doc = json.loads(raw)
            for res in doc.get("resourceLogs", []):
                for scope in res["scopeLogs"]:
                    for log in scope["logRecords"]:
                        s.logs.append(keep(log))
            for res in doc.get("resourceSpans", []):
                for scope in res["scopeSpans"]:
                    for span in scope["spans"]:
                        row = keep(span)
                        row["name"] = span["name"]
                        row["attempts"] = [
                            keep(ev).get("attempt")
                            for ev in span.get("events", [])
                            if ev.get("name") == "gen_ai.request.attempt"
                        ]
                        s.spans.append(row)
        except Exception:
            s.fault = True
            return self.reply(400)
        self.reply(200)


@contextmanager
def listen():
    with Sink(("127.0.0.1", 0), Handle) as s:
        s.logs = []
        s.spans = []
        s.fault = False
        s.nonce = secrets.token_hex(24)
        s.url = "http://127.0.0.1:" + str(s.server_port)
        th = threading.Thread(target=s.serve_forever, args=(0.025,), daemon=True)
        th.start()
        try:
            yield s
        finally:
            s.shutdown()
            th.join(4)


def check_codex(s, model):
    def logs(name):
        return [e for e in s.logs if e.get("event.name") == "codex." + name]

    starts = logs("conversation_starts")
    check(not s.fault and len(starts) == len(logs("user_prompt")) == 1, "telemetry_start")
    c = starts[0]
    check(c.get("model") == model and c.get("reasoning_effort") == "high", "requested_model_or_effort")
    check(
        not any(e.get("auth.env_openai_api_key_present") in ("true", True) for e in s.logs),
        "unexpected_authorization",
    )
    check(not logs("tool_decision") and not logs("tool_result"), "tool")
    api = logs("api_request")
    ws = logs("websocket_request")
    http = [e for e in api if e.get("endpoint", "").rstrip("/").endswith("/responses")]
    check(len(http) + len(ws) == 1, "request_count")
    check(not any(e.get("endpoint", "").endswith("/completions") for e in api), "other_inference")
    if http:
        r = http[0]
        check(
            str(r.get("http.response.status_code")) == "200"
            and str(r.get("attempt")) == "0"
            and r.get("auth.retry_after_unauthorized") in (False, "false"),
            "request_retry",
        )
    else:
        check(ws[0].get("success") in (True, "true"), "ws_failure")
    kinds = [e.get("event.kind", "") for e in logs("sse_event")]
    check(
        kinds.count("response.completed") == 1
        and "response.failed" not in kinds
        and "response.incomplete" not in kinds,
        "terminal",
    )
    return dict(
        requests=1, prompts=1, transport="sse" if http else "websocket", terminal="response.completed"
    )


def check_claude(s, model):
    def logs(name):
        return [e for e in s.logs if e.get("event.name") == name]

    llm = [e for e in s.spans if e["name"] == "claude_code.llm_request"]
    api = logs("api_request")
    check(not s.fault and len(llm) == len(api) == len(logs("user_prompt")) == 1, "request_count")
    v = llm[0]
    check(
        v.get("llm_request.context") == "interaction" and api[0].get("query_source") == "sdk",
        "request_source",
    )
    check(
        v.get("success") is True and v.get("model") == model and v.get("effort") == "high",
        "requested_model_or_effort",
    )
    check(str(v.get("attempt")) == "1" and list(map(str, v.get("attempts", []))) == ["1"], "request_retry")
    check(
        v.get("stop_reason") in ("end_turn", "stop_sequence")
        and not v.get("response.has_tool_call")
        and not api[0].get("request_status"),
        "terminal",
    )
    check(v.get("request_id") and v["request_id"] == api[0].get("request_id"), "request_identity")
    check(
        not any(logs(n) for n in ("api_error", "tool_result", "tool_decision", "api_refusal"))
        and not any(p["name"] in ("claude_code.tool", "claude_code.tool_execution") for p in s.spans),
        "tool_or_error",
    )
    return dict(
        requests=1,
        prompts=1,
        transport="claude-code",
        terminal=v["stop_reason"],
        request_hash=v["request_id"],
    )
