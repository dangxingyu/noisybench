"""Run fixed v49 CLI trials and store one observation receipt per cell.

Run from the repository root with python -m examples.onepass.batch.
"""

from __future__ import annotations

import argparse
import concurrent.futures as futures
import json
import math
import os
import random
import re
import time
from pathlib import Path

import cv2
import numpy as np

from bench import Bank
from observer import ARMS, INSTRUCTIONS, REPEATS, assignment, media, observe, timeline

from .cli import measure
from .metrics import check, digest


def control(reverse):
    """64-image transport check, excluded from the score."""
    seq = []
    for j in range(64):
        frame = np.full((208, 304, 3), 217, np.uint8)
        x = 148 + int(32 * math.cos(j / 11))
        y = 102 + int(30 * math.sin(j / 7))
        cv2.rectangle(frame, (x - 79, y - 45), (x + 79, y + 45), (23, 23, 23), -1)
        value = "84" if j < 4 else "32" if j < 30 else "59" if j < 35 else "23" if j < 60 else "16"
        cv2.putText(
            frame, value, (x - 53, y + 27), cv2.FONT_HERSHEY_DUPLEX, 2.6, (245, 245, 245), 5, cv2.LINE_AA
        )
        seq.append(media.png(frame))
    if reverse:
        seq.reverse()
    text = (
        "Read the two-digit number in the first image, the middle image, and the last image in that order. "
        "Return three two-digit numbers separated by hyphens. Return NONE if you cannot see pictures."
    )
    return media.Packet(text, tuple(seq), 4)


def cells(labels):
    yield 0, "control", "forward"
    yield 0, "control", "back"
    for rep in REPEATS:
        for arm in ARMS:
            trial_ids = list(labels)
            random.Random(f"NoisyBench-full-49|{rep}|{arm}").shuffle(trial_ids)
            for label in trial_ids:
                yield rep, arm, label


def estimate(u, units):
    if not units:
        return 0
    n = u["input_tokens"]
    b = u.get("cached_input_tokens", 0)
    return ((n - b) * units[0] + b * units[1] + u["output_tokens"] * units[2]) / 1e6


def save(path, data):
    tmp = path.with_suffix(".part")
    with tmp.open("x", encoding="utf8") as f:
        json.dump(data, f, separators=(",", ":"), allow_nan=False)
        f.flush()
        os.fsync(f.fileno())
    tmp.replace(path)


def receipt(out, cell):
    r, a, k = cell
    return out / str(r) / a / (k + ".json")


def run_cell(out, cell, model, client, bank):
    rep, arm, label = cell
    path = receipt(out, cell)
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    claimed = path.with_suffix(".pending")
    claimed.touch(exist_ok=False, mode=0o600)
    check(not path.exists(), "duplicate")
    started = time.time()
    record = dict(rep=rep, arm=arm, id=label, model=model, started=started, status="excluded")
    try:
        if rep:
            packet = observe(label, timeline(bank, label, pictures=arm != "text"), arm, rep)
        else:
            packet = control(label == "back")
        record.update(packet=packet.digest(), images=len(packet.frames))
        v = measure(client, model, INSTRUCTIONS, packet.text, packet.frames)
        record.update(v)
        if rep == 0:
            expected = {"forward": "84-59-16", "back": "16-59-84"}
            record["control_match"] = v["answer"] == expected[label]
        record["status"] = "ok"
    except Exception as exc:
        reason = str(exc)
        # Never retain arbitrary CLI exception text, environment or raw logs.
        record["reason"] = (
            reason
            if type(exc) is RuntimeError and re.fullmatch("[a-z_0-9]{1,48}", reason)
            else type(exc).__name__
        )
    record["seconds"] = round(time.time() - started, 3)
    save(path, record)
    claimed.unlink()
    return record


def run(config):
    out = config.out.resolve()
    out.mkdir(exist_ok=True, parents=True, mode=0o700)
    bank = Bank()
    labels = assignment(bank, config.subset)
    jobs = list(cells(labels))
    tag = out / "assignment.json"
    settings = dict(
        client=config.client,
        model=config.model,
        effort="high",
        subset=config.subset,
        labels=labels,
        bank=bank.s.integrity["items.jsonl"],
        instructions=digest(INSTRUCTIONS),
        units=config.token_rates,
        cap=config.unit_cap,
    )
    if tag.exists():
        check(json.loads(tag.read_bytes()) == settings, "different_assignment")
    else:
        check(not any(out.iterdir()), "use_new_output")
        with tag.open("x") as f:
            json.dump(settings, f)
    check(not any(out.rglob("*.pending")) and not any(out.rglob("*.part")), "unsettled_job")
    todo = []
    seen = set()
    spent = 0
    verified = 0
    failed = 0

    def read(record, cell):
        nonlocal verified, spent, failed
        rep, arm, label = cell
        check(
            (record["rep"], record["arm"], record["id"]) == cell and record["model"] == config.model,
            "wrong_receipt",
        )
        if record["status"] != "ok":
            failed += 1
            print("Excluded", rep, arm, label, record.get("reason", "unknown"), flush=True)
            return
        check(
            record["proof"]["requests"] == 1
            and record["tools_called"] == 0
            and record["answer_hash"] == digest(record["answer"]),
            "bad_receipt",
        )
        check(record["session_hash"] not in seen, "reused_session")
        seen.add(record["session_hash"])
        spent += estimate(record["usage"], config.token_rates)
        if not rep:
            check(record.get("control_match") is True, "transport_control")
        verified += 1

    for job in jobs:
        entry = receipt(out, job)
        if entry.exists():
            read(json.loads(entry.read_text()), job)
        else:
            todo.append(job)
    check(not failed, "unresolved_exclusions")
    check(config.max_calls <= len(jobs), "call_limit_exceeds_assignment")
    next_index = 0
    stop = False
    pending = {}

    def progress():
        save(
            out / "progress.json",
            dict(
                verified=verified,
                scheduled=len(jobs),
                exclusions=failed,
                estimated_units=round(spent, 3),
                updated=time.time(),
                active=len(pending),
            ),
        )

    progress()
    with futures.ThreadPoolExecutor(max_workers=config.jobs) as pool:
        while True:
            limit = 1 if verified < 3 else config.jobs
            if (out / "STOP").exists():
                stop = True
            while not stop and len(pending) < limit and next_index < min(len(todo), config.max_calls):
                if config.unit_cap and spent + config.reserve * (1 + len(pending)) >= config.unit_cap:
                    stop = True
                    break
                job = todo[next_index]
                next_index += 1
                pending[pool.submit(run_cell, out, job, config.model, config.client, bank)] = job
            if not pending:
                break
            ready, _ = futures.wait(pending, return_when=futures.FIRST_COMPLETED)
            for task in ready:
                job = pending.pop(task)
                read(task.result(), job)
                stop = stop or bool(failed)
            progress()
            if verified % 25 == 0 or verified <= 3:
                print("Verified", verified, "of", len(jobs), flush=True)
    print(
        json.dumps(
            dict(verified=verified, scheduled=len(jobs), excluded=failed, attempted=next_index, stopped=stop)
        ),
        flush=True,
    )
    return int(stop or failed > 0)


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--client", required=True, choices=("codex", "claude"))
    parser.add_argument("--model", required=True)
    parser.add_argument("--subset", choices=("demo", "skeleton", "full"), default="demo")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument(
        "--max-calls", type=int, required=True, help="Upper bound on new CLI invocations including controls"
    )
    parser.add_argument("--jobs", type=int, choices=range(1, 9), default=1)
    parser.add_argument(
        "--token-rates", type=float, nargs=3, help="Uncached input, cached input, output units per million"
    )
    parser.add_argument("--unit-cap", type=float, help="Stop by estimated units, not a provider-side limit")
    parser.add_argument("--reserve", type=float, default=80.0)
    args = parser.parse_args()
    check(args.max_calls > 0 and re.fullmatch("[a-zA-Z0-9][.a-zA-Z0-9_-]{1,88}", args.model), "options")
    if args.unit_cap is not None:
        check(
            args.token_rates
            and all(
                math.isfinite(rate) and rate > 0 for rate in [args.unit_cap, args.reserve, *args.token_rates]
            ),
            "unit_cap",
        )
    check(os.environ.get("NOISYBENCH_RUN_CLI") == "yes", "explicit_opt_in_required")
    key = {"codex": "CODEX_ACCESS_TOKEN", "claude": "CLAUDE_CODE_OAUTH_TOKEN"}[args.client]
    check(os.environ.get(key), "missing_credential")
    return run(args)


if __name__ == "__main__":
    raise SystemExit(main())
