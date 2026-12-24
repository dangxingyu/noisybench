#!/usr/bin/env python3
"""Replay fixed observations, call a trusted adapter, or score an assigned set."""

from __future__ import annotations

import argparse
import concurrent.futures
import importlib
import json
import os
import sys
from pathlib import Path

from observer import ARMS, EXACT, INSTRUCTIONS, REPEATS, assignment, observe, timeline
from bench import Bank
from harness.suite import WORDS, loads, require
from harness.extract import extract
from skeleton_replay import materialize

SETS = ("demo", "skeleton", "full", "exact", "structured")


def parse(raw, fmt):
    """Keep wrong formats in the denominator. Do not guess a letter from prose."""
    if type(raw) is not str:
        return raw
    raw = raw.strip()
    if fmt in EXACT and fmt != "count":
        if raw.startswith('"'):
            try:
                value = loads(raw)
                if type(value) is str:
                    return value
            except ValueError:
                pass
        return raw
    try:
        value = loads(raw)
        if value is not None:
            return value
    except (ValueError, TypeError, RecursionError):
        pass
    return raw


def grades(question, raw, *, truncated=False):
    """Keep the strict result. Apply the published alternative to completed scalar replies."""
    fmt = question["format"]
    strict = parse(raw, fmt)
    if type(raw) is not str or truncated or fmt not in ("choice", "side", "text4"):
        return strict, strict
    choices = list(question["options"]) if fmt == "choice" else WORDS.get(fmt, [])
    matched = extract(raw, fmt, choices)
    return strict, strict if matched is None else matched


def verify(bank, labels, jobs):
    def task(k):
        data = timeline(bank, k)
        return sum(len(observe(k, data, a, r).frames) for a in ARMS for r in REPEATS)

    with concurrent.futures.ThreadPoolExecutor(jobs) as pool:
        images = sum(pool.map(task, labels))
    return dict(trials=len(labels), verified_packets=len(labels) * len(ARMS) * len(REPEATS), images=images)


def export(bank, k, arm, rep, directory):
    require(k in bank.tasks, "Select one non-mesh trial label")
    obs = timeline(bank, k, pictures=arm != "text")
    return materialize(observe(k, obs, arm, rep), directory)


def run(bank, labels, args):
    """One host call per trial. In-process adapters are trusted host code."""
    out = args.out
    require(not out.exists() and not out.is_symlink(), "Use a new output directory")
    if args.adapter and args.max_calls != len(labels):
        raise ValueError(f"To run this adapter, specify --max-calls {len(labels)}")
    out.mkdir(mode=0o700, parents=True)
    if args.adapter:
        module, sep, name = args.adapter.partition(":")
        require(sep and name.isidentifier(), "Use a trusted module:function")
        fn = getattr(importlib.import_module(module), name)
    else:
        fn = None
    meta = dict(
        subset=args.subset,
        arm=args.arm,
        repetition=args.rep,
        labels=labels,
        adapter=args.adapter,
        series=args.series,
        bank=bank.s.integrity["items.jsonl"],
        mode="adapter" if fn else "offline",
    )
    (out / "run.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    done = 0
    with (
        (out / "predictions.jsonl").open("x", encoding="utf-8") as pred,
        (out / "matched.jsonl").open("x", encoding="utf-8") as match,
        (out / "packets.jsonl").open("x", encoding="utf-8") as log,
    ):
        for label in labels:
            packet = observe(label, timeline(bank, label, args.arm != "text"), args.arm, args.rep)
            receipt = dict(id=label, images=len(packet.frames), packet_sha256=packet.digest())
            log.write(json.dumps(receipt) + "\n")
            log.flush()
            answer = fn(INSTRUCTIONS, packet.text, packet.frames) if fn else None
            strict, matched = grades(bank.get(label), answer)
            for f, value in ((pred, strict), (match, matched)):
                f.write(
                    json.dumps({"id": label, "answer": value}, ensure_ascii=False, allow_nan=False) + "\n"
                )
                f.flush()
            done += 1
            print(f"[{done}/{len(labels)}]  {label}  {len(packet.frames)} images", file=sys.stderr)
    return {"trials": done, "adapter_calls": done if fn else 0, "output": str(out)}


def score(bank, labels, source):
    answers = bank.predictions(source, ids=labels)
    report = bank.score(answers, ids=labels)
    exact = [k for k in labels if bank.get(k)["format"] in EXACT]
    if exact:
        data = {
            bank.index[k]["id"]: answers[bank.index[k]["id"]]
            for k in exact
            if bank.index[k]["id"] in answers
        }
        block = bank.score(data, ids=exact)
        report["exact_subset"] = {
            k: block[k] for k in ("questions", "n", "status", "exact_question_macro", "exact_trial_micro")
        }
    return report


def main():
    os.umask(0o077)
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(required=True, dest="op")

    def subset(a):
        a.add_argument("--subset", choices=SETS, default="demo")

    def condition(a):
        a.add_argument("--arm", choices=ARMS, default="ordered")
        a.add_argument("--rep", type=int, choices=REPEATS, default=1)

    v = sub.add_parser("verify", help="Re-create and verify every fixed packet in a set")
    subset(v)
    v.add_argument("--jobs", type=int, choices=range(1, 9), default=2)
    e = sub.add_parser("export", help="One blind prompt and its images")
    e.add_argument("label")
    e.add_argument("directory", type=Path)
    condition(e)
    r = sub.add_parser("run", help="Offline dry run unless --adapter is set")
    subset(r)
    condition(r)
    r.add_argument("--out", type=Path, required=True)
    r.add_argument(
        "--series", help="Public model and transport label for grouping runs. Never pass a secret."
    )
    r.add_argument("--adapter", help="Trusted Python module:function")
    r.add_argument("--max-calls", type=int, help="Must equal the assignment size for a live adapter")
    s = sub.add_parser("score", help="Read a JSONL with one id and answer per row")
    subset(s)
    s.add_argument("predictions", type=Path)
    args = p.parse_args()
    bank = Bank()
    if args.op == "export":
        return export(bank, args.label, args.arm, args.rep, args.directory)
    labels = assignment(bank, args.subset)
    if args.op == "verify":
        return verify(bank, labels, args.jobs)
    if args.op == "run":
        return run(bank, labels, args)
    return score(bank, labels, args.predictions)


if __name__ == "__main__":
    try:
        print(json.dumps(main(), ensure_ascii=False, allow_nan=False, indent=2))
    except (OSError, ValueError, ImportError, KeyError, RuntimeError) as exc:
        sys.exit(str(exc))
