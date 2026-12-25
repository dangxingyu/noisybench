"""Post hoc audit of tracking answers. Preserve strict scores and all original coordinates.

Run with python -m examples.onepass.tracking PATH_TO_PRIVATE_FULL_RUN --out audit.csv.
The public seed baseline is available without any receipts.
"""

import argparse
import csv
import json
import math
from collections import defaultdict
from pathlib import Path
from statistics import fmean

# Import the benchmark entry point first to register its bundled harness.
from study import Bank, parse

# isort: split
from harness.suite import CREDIT, evaluate, loads, require

from observer import ARMS, REPEATS

from .batch import receipt
from .score import summarize

N_ROUNDS = len(REPEATS)
FORMATS = ("boxes", "point_track")
HEADER = ["arm", "repetition", "label", "format", "status", "metric", "strict_credit", "row_credit"]


def parse_rows(raw, n, width):
    """Only accept n complete numeric JSON rows, with optional consistent separators."""
    if type(raw) is not str or len(raw) > 49152:
        return None
    lines = raw.strip().splitlines()
    if n < 1 or len(lines) != n:
        return None
    if all(s.endswith(",") for s in lines[:-1]) and not lines[-1].endswith(","):
        lines = [s[:-1] for s in lines[:-1]] + [lines[-1]]
    try:
        rows = [loads(s) for s in lines]
    except (ValueError, RecursionError):
        return None
    for row in rows:
        if type(row) is not list or len(row) != width:
            return None
        if not all(type(v) in (int, float) and abs(v) < 1e8 and math.isfinite(v) for v in row):
            return None
    return rows


def evaluate_tracking(question, reference, raw):
    """Return status and bounded credits. Use the very same shape, geometry and visibility checks."""
    fmt = question["format"]
    require(fmt in FORMATS)
    n, width = (len(question["context"]["frames"]), 4) if fmt == "boxes" else (question["input"]["frames"], 3)
    for status, prediction in (("strict", parse(raw, fmt)), ("rows", parse_rows(raw, n, width))):
        if prediction is None:
            continue
        try:
            result = evaluate(question, prediction, reference)
        except (ValueError, TypeError, ArithmeticError, IndexError, KeyError):
            continue
        return status, {k: float(result[k] or 0) for k in CREDIT[fmt]}
    return "invalid", {}


def seed_baseline(bank):
    """Repeat the public initial box at the eight requested times, including occlusions."""
    scores = defaultdict(list)
    hidden = 0
    for label in bank.labels("tracking"):
        q = bank.get(label)
        target = bank.s.keys[bank.index[label]["id"]]["key"]
        boxes = [q["context"]["seed_box_xyxy"]] * len(q["context"]["frames"])
        result = evaluate(q, boxes, target)
        for k in CREDIT["boxes"]:
            scores[k].append(float(result[k] or 0))
        hidden += sum(not any(row) for row in target)
    return {
        "questions": len(scores["mIoU"]),
        "fully_hidden_times": hidden,
        "scores": {k: fmean(v) for k, v in scores.items()},
    }


def tracking_rows(bank, read, rounds=N_ROUNDS):
    require(type(rounds) is int and rounds in REPEATS, "invalid number of rounds")
    for arm in ARMS:
        for rep in REPEATS[:rounds]:
            for label in bank.tasks:
                q = bank.get(label)
                fmt = q["format"]
                if fmt not in FORMATS:
                    continue
                source = read(rep, arm, label)
                require((source["id"], source["arm"], source["rep"]) == (label, arm, rep))
                if source["status"] == "excluded":
                    status, values = "excluded", {}
                else:
                    require(source["status"] == "ok")
                    reference = bank.s.keys[bank.index[label]["id"]]["key"]
                    status, values = evaluate_tracking(q, reference, source["answer"])
                for metric in CREDIT[fmt]:
                    value = values.get(metric, 0.0)
                    yield arm, rep, label, fmt, status, metric, value if status == "strict" else 0.0, value


def write_credits(dest, rows):
    with dest.open("x", encoding="utf8", newline="") as stream:
        writer = csv.writer(stream, lineterminator="\n")
        writer.writerow(HEADER)
        writer.writerows(rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", nargs="?", type=Path)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--rounds", type=int, choices=REPEATS, help="Verify the first N complete runs")
    args = parser.parse_args()
    if args.rounds is not None and args.folder is None:
        parser.error("--rounds requires a private run folder and --out")
    if bool(args.out) != bool(args.folder):
        parser.error("provide both a full run folder and --out, or neither for the baseline")
    bank = Bank()
    if args.folder is None:
        print(json.dumps(seed_baseline(bank), indent=2))
        return
    rounds = args.rounds or len(REPEATS)
    result = summarize(args.folder, account_exclusions=True, rounds=rounds)
    require(result["subset"] == "full" and result["runs"] == 4 * rounds, "expected all four arms")

    def read(rep, arm, label):
        return loads(receipt(args.folder, (rep, arm, label)).read_text(encoding="utf8"))

    rows = list(tracking_rows(bank, read, rounds))
    require(len(rows) == 912 * rounds, "incomplete audit")
    write_credits(args.out, rows)


if __name__ == "__main__":
    main()
