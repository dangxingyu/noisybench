"""Verify one batch of CLI receipts and calculate the two v49 grades offline."""

from __future__ import annotations

import argparse
from collections import Counter
import json
import re
import tempfile
from pathlib import Path

# The root entry points register the bundled benchmark before importing harness.
import report
from observer import ARMS, INSTRUCTIONS, REPEATS, assignment
from study import Bank, grades
from harness.suite import loads, require

from .batch import control, receipt
from .metrics import digest

CLIENTS = {"codex": "codex-cli 0.179.0", "claude": "2.1.356"}


def lines(file, items):
    with file.open("x", encoding="utf8") as f:
        for entry in items:
            f.write(json.dumps(entry, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n")


def validate(record, cell, config, sessions, requests):
    rep, _, label = cell
    require(
        record["status"] == "ok" and (record["rep"], record["arm"], record["id"]) == cell,
        "wrong or excluded receipt",
    )
    require(
        record["effort"] == "high"
        and record["model"] == config["model"]
        and record["client"] == CLIENTS[config["client"]],
        "different CLI or model",
    )
    proof = record["proof"]
    require(
        record["tools_called"] == 0 and proof["requests"] == proof["prompts"] == 1,
        "extra actions or requests",
    )
    if config["client"] == "codex":
        require(
            proof["transport"] in ("sse", "websocket") and proof["terminal"] == "response.completed",
            "unfinished response",
        )
    else:
        require(
            proof["transport"] == "claude-code" and proof["terminal"] in ("end_turn", "stop_sequence"),
            "unfinished response",
        )
        tag = proof["request_hash"]
        require(re.fullmatch("[a-f0-9]{64}", tag) and tag not in requests, "duplicate Claude request")
        requests.add(tag)
    require(digest(record["answer"]) == record["answer_hash"], "answer digest mismatch")
    sid = record["session_hash"]
    require(re.fullmatch("[a-f0-9]{64}", sid) and sid not in sessions, "missing or repeated session")
    sessions.add(sid)
    if not rep:
        require(
            record.get("control_match") is True
            and record["answer"] == {"forward": "84-59-16", "back": "16-59-84"}[label],
            "calibration failed",
        )
        require(
            record["images"] == 64 and record["packet"] == control(label == "back").digest(),
            "different control",
        )


def summarize(folder, *, partial=False, credits=None, account_exclusions=False, rounds=None):
    """Require every arm of the first N rounds when a balanced prefix is requested."""
    if rounds is not None:
        require(type(rounds) is int and rounds in REPEATS, "invalid number of rounds")
        require(not partial, "choose either balanced rounds or all finished blocks")
    config = loads((folder / "assignment.json").read_text())
    bank = Bank()
    require(
        config["bank"] == bank.s.integrity["items.jsonl"] and config["instructions"] == digest(INSTRUCTIONS),
        "different benchmark or instructions",
    )
    labels = assignment(bank, config["subset"])
    require(labels == config["labels"] and config["effort"] == "high", "assignment mismatch")
    sessions = set()
    requests = set()
    excluded = {}

    def load(cell):
        path = receipt(folder, cell)
        require(
            path.is_file()
            and not path.is_symlink()
            and not path.with_suffix(".pending").exists()
            and not path.with_suffix(".part").exists(),
            "missing or pending observation",
        )
        v = loads(path.read_text())
        if account_exclusions and cell[0] and v["status"] == "excluded":
            # Only a settled, answer-free receipt from this assignment qualifies.
            # report.combine will also validate its packet and frame count.
            require(
                set(v)
                == {"rep", "arm", "id", "model", "status", "reason", "started", "seconds", "images", "packet"}
                and (v["rep"], v["arm"], v["id"]) == cell
                and v["model"] == config["model"]
                and re.fullmatch("[a-zA-Z_0-9]{1,48}", v["reason"]),
                "invalid exclusion",
            )
            excluded[cell] = v["reason"]
            return v
        validate(v, cell, config, sessions, requests)
        return v

    for label in ("forward", "back"):
        load((0, "control", label))
    with tempfile.TemporaryDirectory() as scratch:
        blocks = []
        for rep in REPEATS[:rounds]:
            for arm in ARMS:
                if partial and not all(receipt(folder, (rep, arm, k)).is_file() for k in labels):
                    continue
                out = Path(scratch) / f"{arm}-{rep}"
                out.mkdir()
                info = dict(
                    subset=config["subset"],
                    bank=config["bank"],
                    mode="one-pass",
                    series=config["model"] + "-high",
                    labels=labels,
                    arm=arm,
                    repetition=rep,
                    adapter=CLIENTS[config["client"]],
                )
                lines(out / "run.json", [info])
                records = [load((rep, arm, k)) for k in labels]
                lines(
                    out / "packets.jsonl",
                    (dict(id=v["id"], packet_sha256=v["packet"], images=v["images"]) for v in records),
                )
                scored = [
                    (None, None) if v["status"] == "excluded" else grades(bank.get(v["id"]), v["answer"])
                    for v in records
                ]
                for j, name in enumerate(("predictions", "matched")):
                    lines(
                        out / (name + ".jsonl"),
                        (dict(id=k, answer=answers[j]) for k, answers in zip(labels, scored)),
                    )
                blocks.append(out)
        require(bool(blocks), "no complete condition yet")
        if rounds is not None:
            require(len(blocks) == rounds * len(ARMS), "incomplete balanced rounds")
        summary = report.combine(
            blocks,
            require_complete=not partial and rounds in (None, len(REPEATS)),
            credits=credits,
            excluded=excluded,
        )
    if rounds is not None:
        summary["all_assigned"] = rounds == len(REPEATS)
    if excluded:
        summary["exclusions"] = dict(Counter(excluded.values()))
        summary["excluded_trials"] = len(excluded)
    summary["checked_controls"] = 2
    summary["scored_trials"] = len(sessions) - 2
    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    scope = parser.add_mutually_exclusive_group()
    scope.add_argument("--partial", action="store_true", help="Score only finished arm × repetition groups")
    scope.add_argument(
        "--rounds", type=int, choices=REPEATS, help="Require all four arms in the first N runs"
    )
    parser.add_argument(
        "--account-exclusions",
        action="store_true",
        help="Show settled exclusions separately with zero credit. Does not certify a complete one-pass run.",
    )
    parser.add_argument("--credits", type=Path, help="Write per-trial bounded credits to a new CSV")
    args = parser.parse_args()
    print(
        json.dumps(
            summarize(
                args.folder,
                partial=args.partial,
                rounds=args.rounds,
                credits=args.credits,
                account_exclusions=args.account_exclusions,
            ),
            indent=2,
            allow_nan=False,
        )
    )
