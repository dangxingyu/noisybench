"""Fixed-frame CLI adapters for trusted hosts. One disposable session per question.
The model receives only the prompt, standard instructions and numbered images.
"""

from __future__ import annotations

import base64
import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

from .metrics import check, check_claude, check_codex, digest, listen

OFF = (
    "shell_tool",
    "view_image",
    "plugins",
    "apps",
    "memories",
    "hooks",
    "browser_use",
    "computer_use",
    "image_generation",
    "multi_agent",
    "unified_exec",
    "sleep_tool",
    "goals",
    "shell_snapshot",
    "code_mode_host",
    "tool_suggest",
    "skill_mcp_dependency_install",
)
ALLOWED_NET = [
    "HTTP_PROXY",
    "http_proxy",
    "HTTPS_PROXY",
    "https_proxy",
    "NO_PROXY",
    "no_proxy",
    "SSL_CERT_FILE",
    "SSL_CERT_DIR",
    "NODE_EXTRA_CA_CERTS",
    "REQUESTS_CA_BUNDLE",
    "CURL_CA_BUNDLE",
    "CODEX_CA_CERTIFICATE",
    "ALL_PROXY",
    "all_proxy",
]
STARTUP = "Code Mode is unavailable because code-mode host is disabled. Code mode will fail closed; enable `features.code_mode_host` and install `codex-code-mode-host`."


def clean(root):
    for sub in ("home/.codex", "item", "tmp", "cache"):
        (root / sub).mkdir(mode=0o700, parents=True)
    # A fresh CLI home prevents a silent change of accounts. Retain system proxy and CA settings.
    env = {k: os.environ[k] for k in ALLOWED_NET if os.environ.get(k)}
    env.update(
        PATH=os.environ["PATH"],
        HOME=str(root / "home"),
        TMPDIR=str(root / "tmp"),
        XDG_CACHE_HOME=str(root / "cache"),
        SHELL="/bin/sh",
        LANG="en_US.UTF-8",
        TERM="dumb",
        CI="1",
        NO_COLOR="1",
        TZ="UTC",
        RUST_LOG="error",
    )
    return env


def build_cx(root, s, env, model, instructions, prompt, pngs):
    env.setdefault("CODEX_HOME", str(root / "home/.codex"))
    f = root / "home/.codex/instructions.md"
    f.write_text(instructions, encoding="utf8")
    opts = [
        "exec",
        "--ephemeral",
        "--ignore-user-config",
        "--ignore-rules",
        "--skip-git-repo-check",
        "--sandbox",
        "read-only",
        "--json",
        "--model",
        model,
    ]
    for name in OFF:
        opts += ["--disable", name]
    cfg = {
        "web_search": "disabled",
        "tools.update_plan.enabled": False,
        "project_doc_max_bytes": 0,
        "approval_policy": "never",
        "include_apps_instructions": False,
        "include_collaboration_mode_instructions": False,
        "include_permissions_instructions": False,
        "model_instructions_file": str(f),
        "model_reasoning_effort": "high",
        "developer_instructions": instructions,
        "analytics.enabled": False,
        "otel.log_user_prompt": False,
        "otel.log_agent_responses": False,
        "otel.log_sse_deltas": False,
        "otel.metrics_exporter": "none",
        "otel.trace_exporter": "none",
        "otel.exporter.otlp-http.endpoint": s.url + "/v1/logs",
        "otel.exporter.otlp-http.protocol": "json",
        "otel.exporter.otlp-http.headers.x-nb-proof": s.nonce,
    }
    for k, v in cfg.items():
        opts += ["-c", k + "=" + json.dumps(v)]
    for i, x in enumerate(pngs):
        label = f"{i:03}.png"
        (root / "item" / label).write_bytes(x)
        opts += ["--image", label]
    return opts + ["--output-last-message", str(root / "final"), "-"], prompt.encode()


def build_cc(root, s, env, model, instructions, prompt, pngs):
    env.update(
        CLAUDE_CONFIG_DIR=str(root / "home/.claude"),
        CLAUDE_CODE_MAX_RETRIES="0",
        MAX_STRUCTURED_OUTPUT_RETRIES="0",
        CLAUDE_CODE_ENABLE_TELEMETRY="1",
        CLAUDE_CODE_ENHANCED_TELEMETRY_BETA="1",
        OTEL_LOG_USER_PROMPTS="0",
        OTEL_LOG_TOOL_CONTENT="0",
        OTEL_LOG_TOOL_DETAILS="0",
        OTEL_LOGS_EXPORTER="otlp",
        OTEL_TRACES_EXPORTER="otlp",
        OTEL_METRICS_EXPORTER="none",
        OTEL_EXPORTER_OTLP_ENDPOINT=s.url,
        OTEL_EXPORTER_OTLP_HEADERS="x-nb-proof=" + s.nonce,
        OTEL_EXPORTER_OTLP_PROTOCOL="http/json",
        OTEL_BSP_SCHEDULE_DELAY="60",
        OTEL_LOGS_EXPORT_INTERVAL="70",
        OTEL_BLRP_SCHEDULE_DELAY="65",
        OTEL_BSP_EXPORT_TIMEOUT="1000",
        OTEL_BLRP_EXPORT_TIMEOUT="1000",
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC="1",
        CLAUDE_CODE_SKIP_PROMPT_HISTORY="1",
        DISABLE_AUTOUPDATER="1",
        API_TIMEOUT_MS="180000",
        CLAUDE_CODE_MAX_OUTPUT_TOKENS="8192",
    )
    args = [
        "-p",
        "--model",
        model,
        "--input-format",
        "stream-json",
        "--output-format",
        "stream-json",
        "--verbose",
        "--restricted",
        "--tools",
        "",
        "--disable-slash-commands",
        "--no-chrome",
        "--strict-mcp-config",
        "--mcp-config",
        '{"mcpServers":{}}',
        "--no-session-persistence",
        "--setting-sources",
        "",
        "--permission-mode",
        "dontAsk",
        "--system-prompt",
        instructions,
        "--system-prompt-snapshot",
        "off",
        "--effort",
        "high",
        "--max-turns",
        "1",
        "--max-budget-usd",
        "0.64",
    ]
    parts = [dict(type="text", text=prompt)]
    parts.extend(
        dict(
            type="image",
            source=dict(type="base64", media_type="image/png", data=base64.b64encode(b).decode()),
        )
        for b in pngs
    )
    row = {"type": "user", "message": {"role": "user", "content": parts}}
    return args, (json.dumps(row, separators=(",", ":")) + "\n").encode()


def parse_cx(events, last):
    thread = None
    phase = 0
    replies = []
    usage = {}
    for event in events:
        kind = event.get("type")
        if kind == "thread.started" and phase == 0:
            thread = event["thread_id"]
            phase = 1
        elif kind == "turn.started" and phase == 1:
            phase = 2
        elif kind in ("item.started", "item.completed"):
            item = event["item"]
            if (
                phase < 2
                and kind == "item.completed"
                and item.get("type") == "error"
                and item.get("message") == STARTUP
            ):
                continue
            check(phase == 2 and item["type"] in ("agent_message", "reasoning"), "tool_or_unexpected_item")
            if item["type"] == "agent_message" and kind == "item.completed":
                replies.append(item["text"].strip())
        elif kind == "turn.completed" and phase == 2:
            usage = event["usage"]
            phase = 3
        else:
            raise RuntimeError("unexpected_event")
    check(
        thread
        and phase == 3
        and len(replies) == 1
        and last.is_file()
        and last.read_text().strip() == replies[0],
        "answer",
    )
    return replies[0], usage, digest(thread)


def parse_cc(events, model, *, allow_warning=False):
    init = []
    messages = []
    final = []
    rates = []
    for e in events:
        check(e.get("parent_tool_use_id") is None, "nested_tool")
        t = e["type"]
        if t == "system":
            if e.get("subtype") == "init":
                check(e.get("tools") == e.get("mcp_servers") == [], "tools_present")
                init.append(e.get("session_id"))
            else:
                check(e.get("subtype") in ("thinking_tokens", "ui_invalidate"), "unexpected_system_event")
        elif t == "assistant":
            check(not e.get("error"), "error_reply")
            m = e["message"]
            check(m["model"] == model or m["model"].startswith(model + "-20"), "reported_model")
            check(m.get("stop_reason") in (None, "end_turn", "stop_sequence"), "unfinished")
            messages.append(m)
        elif t == "result":
            final.append(e)
        elif t == "rate_limit_event":
            rates.append(e["rate_limit_info"])
        else:
            raise RuntimeError("unexpected_event")
    check(
        len(init) == 1 and init[0] and all(e.get("session_id", init[0]) == init[0] for e in events), "session"
    )
    ids = {m.get("id") for m in messages}
    check(len(ids) == 1 and all(ids) and len(final) == 1, "answer")
    result = final[0]
    check(
        result.get("num_turns") == 1
        and not result.get("queued_turn_count")
        and not result.get("api_error_status")
        and not result.get("permission_denials")
        and not result.get("is_error")
        and result.get("subtype") == "success"
        and result.get("stop_reason") in (None, "end_turn", "stop_sequence"),
        "turn_status",
    )
    blocks = [b for m in messages for b in m["content"]]
    check(all(b["type"] in ("text", "thinking", "redacted_thinking") for b in blocks), "tool")
    text = "".join(b["text"] for b in blocks if b["type"] == "text").strip()
    check(text == result["result"].strip(), "answer")
    # A limit window can be named "overage" even when this event reports no extra usage.
    # Every event must explicitly confirm the current status. Never infer it from eligibility.
    check(
        rates
        and all(
            v.get("status") in (("allowed", "allowed_warning") if allow_warning else ("allowed",))
            and v.get("isUsingOverage") is False
            for v in rates
        ),
        "overage_or_unconfirmed",
    )
    return text, result["usage"], digest(init[0])


def collect(root, s, proc, model, iscx, *, allow_warning=False):
    if proc.returncode:
        text = (proc.stdout[-3000:] + proc.stderr[-3000:]).decode("utf-8", "ignore").lower()
        for tag in (
            "401",
            "403",
            "429",
            "502",
            "503",
            "504",
            "unknown feature",
            "not supported",
            "timed out",
            "request too large",
            "invalid_request",
            "authentication",
            "invalid token",
            "usage limit",
            "reconnecting",
            "model not found",
            "unsupported model",
            "not available",
            "network",
            "proxy",
            "tls",
            "unauthorized",
            "too many",
            "credit",
        ):
            if tag in text:
                raise RuntimeError("cli_" + tag.replace(" ", "_"))
        raise RuntimeError("cli_failed")
    try:
        events = [json.loads(line) for line in proc.stdout.splitlines() if line.strip()]
    except (TypeError, ValueError, UnicodeError):
        raise RuntimeError("event_decode") from None
    if iscx:
        proof = check_codex(s, model)
        answer, usage, session = parse_cx(events, root / "final")
        check(not (root / "home" / ".codex" / "auth.json").exists(), "changed_login")
    else:
        proof = check_claude(s, model)
        answer, usage, session = parse_cc(events, model, allow_warning=allow_warning)
        if allow_warning:
            rates = [e["rate_limit_info"] for e in events if e["type"] == "rate_limit_event"]
            check(max(float(v.get("utilization") or 0) for v in rates) < 0.99, "allowance_low")
    check(
        answer
        and len(answer.encode()) <= 49152
        and not re.search(r"(?i)sk-(?:ant-|proj-|or-)|Bearer |at-[a-z0-9_-]{24,}|/Users/|file://", answer),
        "invalid_text",
    )
    usage = {
        k: usage[k]
        for k in (
            "input_tokens",
            "cached_input_tokens",
            "cache_read_input_tokens",
            "cache_creation_input_tokens",
            "output_tokens",
            "reasoning_output_tokens",
        )
        if k in usage and type(usage[k]) is int
    }
    check(
        usage.get("input_tokens", 0) > 0
        and usage.get("output_tokens", 0) > 0
        and all(t >= 0 for t in usage.values())
        and usage.get("cached_input_tokens", 0) <= usage["input_tokens"],
        "usage",
    )
    return dict(
        proof=proof,
        session_hash=session,
        tools_called=0,
        usage=usage,
        answer=answer,
        answer_hash=digest(answer),
    )


def measure(client, model, instructions, prompt, pngs, *, local_login=False, allow_warning=False):
    check(os.environ.get("NOISYBENCH_RUN_CLI") == "yes", "explicit_opt_in_required")
    check(
        client in ("codex", "claude") and re.fullmatch("[A-Za-z0-9][.A-Za-z0-9_-]{1,88}", model), "model_name"
    )
    check(
        len(pngs) in (0, 1, 2, 64)
        and all(b.startswith(b"\x89PNG\r\n\x1a\n") for b in pngs)
        and sum(map(len, pngs)) < 48 * 1024**2,
        "image_packet",
    )
    iscx = client == "codex"
    key = "CODEX_ACCESS_TOKEN" if iscx else "CLAUDE_CODE_OAUTH_TOKEN"
    check(not local_login or iscx, "local_login_client")
    check(local_login or bool(os.environ.get(key)), "missing_credential")
    exe = shutil.which(client)
    check(bool(exe), "missing_cli")
    with tempfile.TemporaryDirectory(prefix="trial-") as tmp:
        root = Path(tmp)
        env = clean(root)
        version = subprocess.run(
            [exe, "--version"],
            env=env,
            stdin=subprocess.DEVNULL,
            capture_output=True,
            cwd=root / "item",
            timeout=20,
        )
        expected = b"codex-cli 0.179.0" if iscx else b"2.1.356"
        check(not version.returncode and version.stdout.strip().split(b" (")[0] == expected, "client_version")
        if local_login:
            # Explicit local ChatGPT mode. Leave subscription data in its existing home.
            # Keep instructions, task files and CLI outputs inside the temporary root.
            env["CODEX_HOME"] = str(Path.home() / ".codex")
            status = subprocess.run(
                [exe, "login", "status"],
                cwd=root / "item",
                env=env,
                capture_output=True,
                stdin=subprocess.DEVNULL,
                timeout=20,
            )
            check(
                not status.returncode
                and b"logged in using chatgpt" in (status.stdout + status.stderr).lower(),
                "chatgpt_login_required",
            )
        with listen() as s:
            fn = build_cx if iscx else build_cc
            opts, body = fn(root, s, env, model, instructions, prompt, pngs)
            if local_login:
                check(
                    not any(k in env for k in ("OPENAI_API_KEY", "CODEX_API_KEY", key)), "credential_mixing"
                )
            else:
                env[key] = os.environ[key]
            try:
                proc = subprocess.run(
                    [exe, *opts], env=env, input=body, capture_output=True, cwd=root / "item", timeout=900
                )
            except subprocess.TimeoutExpired:
                raise RuntimeError("client_timeout") from None
            finally:
                env.pop(key, None)
        record = collect(root, s, proc, model, iscx, allow_warning=allow_warning)
        record.update(client=expected.decode("ascii"), model=model, effort="high", images=len(pngs))
    check(not root.exists(), "temporary_cleanup")
    return record


def predict(instructions, prompt, pngs):
    return measure(
        os.environ.get("NOISYBENCH_CLIENT", ""),
        os.environ.get("NOISYBENCH_MODEL", ""),
        instructions,
        prompt,
        pngs,
    )["answer"]
