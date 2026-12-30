"""Re-score the hosted video comparison independently of the fixed-frame leaderboard."""

import argparse
import csv
import hashlib
import itertools
import json
import sys
from collections import Counter
from pathlib import Path

import motion as m
import motion_board as board

DEFAULT = Path(__file__).resolve().parent / "scores" / "v50"
BASELINE = "GPT 6.3 Astra"
MODEL = "gpt-6.3-astra"


def require(value, why):
    if not value:
        raise ValueError(why)


def check_read(row):
    label = row["task"]
    q = m.TASKS[label]
    clip = m.CLIPS[q["take"]]
    rate, length = clip["fps"], clip["frames"]
    duration = length / rate
    prompt = q["prompt"].removesuffix(" No tools.")
    require(row["model_reported"] == MODEL, f"{label} model")
    require(
        row["prompt_sha256"] == hashlib.sha256(prompt.encode()).hexdigest(),
        f"{label} text",
    )
    require(row["source_frames"] == length and rate == 60, f"{label} source")
    require(
        row["attempts"] == row["read_count"] == 1 and row["other_call_count"] == 0,
        f"{label} calls",
    )
    require(
        row["video_compression"] == 0
        and row["image_compression_reported"] == "disabled",
        f"{label} compression",
    )
    begin, end = row["requested_interval"]
    require(begin == 0 and abs(end - duration) < 1e-6, f"{label} interval")
    times = row["timestamps_seconds"]
    require(0 < row["requested_fps"] <= rate, f"{label} requested rate")
    require(len(times) == row["frames_returned"] >= 2, f"{label} count")
    require(0 <= times[0] < duration / 2 <= times[-1] < duration, f"{label} span")
    require(all(a < b for a, b in itertools.pairwise(times)), f"{label} order")
    indices = [min(length - 1, round(t * rate)) for t in times]
    require(len(set(indices)) == len(indices), f"{label} duplicate frame")
    require(len(q["indices"]) == 64, f"{label} reference")
    return indices


def comparison(base=DEFAULT):
    packets = m.selection("skeleton")
    records, _ = board.load(base / "answers.jsonl")
    fixed = records[BASELINE, "primary", 1]
    reads = [
        json.loads(line)
        for line in (base / "native" / "reads.jsonl").read_text().splitlines()
    ]
    by_id = {row["task"]: row for row in reads}
    require(len(reads) == len(packets) and set(by_id) == set(packets), "coverage")
    native, detail = {}, []
    for label in packets:
        row, q = by_id[label], m.TASKS[label]
        indices = check_read(row)
        result = m.objective(label, row["answer"])
        native[label] = result
        ref = fixed[label]
        detail.append(
            {
                "id": label,
                "group": q["group"],
                "tier": board.tier(q),
                "frames_answer": ref["answer"],
                "frames_score": ref["credit"],
                "video_answer": row["answer"],
                "video_score": result["credit"],
                "video_valid": result["valid"],
                "samples": len(indices),
                "start_s": row["timestamps_seconds"][0],
                "last_s": row["timestamps_seconds"][-1],
                "requested_fps": row["requested_fps"],
                "identical_estimated_indices": indices == q["indices"],
            }
        )

    def result(split, ids):
        a, b = board.total(fixed, ids), board.total(native, ids)
        change = Counter((fixed[k]["credit"], native[k]["credit"]) for k in ids)
        return {
            "split": split,
            "groups": len({m.TASKS[k]["group"] for k in ids}),
            "inputs": len(ids),
            "frames_pct": round(a, 6),
            "video_pct": round(b, 6),
            "delta_pp": round(b - a, 6),
            "frames_correct": sum(fixed[k]["credit"] for k in ids),
            "video_correct": sum(native[k]["credit"] for k in ids),
            "both": change[1, 1],
            "frames_only": change[1, 0],
            "video_only": change[0, 1],
            "neither": change[0, 0],
        }

    rows = [result("skeleton", packets)]
    for name in board.TIERS:
        rows.append(
            result(name, [k for k in packets if board.tier(m.TASKS[k]) == name])
        )
    for variant in ("sparse", "dynamic"):
        subset = [k for k in packets if m.variant(m.TASKS[k], "primary") == variant]
        if subset:
            rows.append(result(variant, subset))
    return rows, detail


def write(rows, stream):
    out = csv.DictWriter(stream, fieldnames=list(rows[0]), lineterminator="\n")
    out.writeheader()
    out.writerows(rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--items", action="store_true", help="Show the 60 paired answers"
    )
    args = parser.parse_args()
    summary, items = comparison()
    write(items if args.items else summary, sys.stdout)
