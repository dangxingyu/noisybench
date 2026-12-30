"""Compare the two Astra input paths on the full v50 split or its Skeleton subset."""

import argparse
import csv
import json
import sys
from collections import Counter
from pathlib import Path

import motion as m
import motion_board as board
import native_records as video

DEFAULT = Path(__file__).resolve().parent / "scores" / "v50"
BASELINE = "GPT 6.3 Astra"
MODEL = video.MODEL
check_read = video.check_read


def comparison(base=DEFAULT, *, full=False):
    packets = m.selection("all" if full else "skeleton")
    records, _ = board.load(base / "answers.jsonl")
    fixed = records[BASELINE, "primary", 1]
    by_id = video.records(base / "native", full=full)
    native, detail = video.evaluate(by_id), []
    for label in packets:
        row, q = by_id[label], m.TASKS[label]
        indices = check_read(row)
        result = native[label]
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

        if full:
            data = detail[-1]
            if isinstance(data["frames_answer"], (dict, list)):
                data["frames_answer"] = json.dumps(
                    data["frames_answer"], separators=(",", ":")
                )
            queries = (
                [x + q["time_origin"] for x in q["context"]["frames"]]
                if q["format"] == "boxes"
                else []
            )
            distances = [min(abs(pos - slot) for slot in indices) for pos in queries]
            data.update(
                response_type=q["format"],
                input_type=m.variant(q, "primary"),
                frames_valid=ref["valid"],
                video_truncated=result["truncated"],
                source_first=q["indices"][0],
                source_last=q["indices"][-1],
                read_count=row["read_count"],
                video_compression=row["video_compression"],
                context_compression=row["image_compression_reported"],
                tracking_queries=len(queries) if queries else "",
                fixed_exact_queries=len(set(queries).intersection(q["indices"]))
                if queries
                else "",
                estimated_native_exact_queries=distances.count(0) if queries else "",
                estimated_native_max_gap_frames=max(distances) if queries else "",
            )

    def result(split, ids):
        a, b = board.total(fixed, ids), board.total(native, ids)
        if full:
            grouped = {}
            for k in ids:
                grouped.setdefault(m.TASKS[k]["group"], []).append(k)
            delta = [
                board.total(native, g) - board.total(fixed, g) for g in grouped.values()
            ]
            return {
                "split": split,
                "groups": len(grouped),
                "inputs": len(ids),
                "frames_pct": round(a, 6),
                "video_pct": round(b, 6),
                "delta_pp": round(b - a, 6),
                "improved": sum(d > 1e-9 for d in delta),
                "tied": sum(abs(d) <= 1e-9 for d in delta),
                "declined": sum(d < -1e-9 for d in delta),
                "frames_invalid": sum(not fixed[k]["valid"] for k in ids),
                "video_invalid": sum(not native[k]["valid"] for k in ids),
            }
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

    rows = [result("overall" if full else "skeleton", packets)]
    for name in board.TIERS:
        rows.append(
            result(name, [k for k in packets if board.tier(m.TASKS[k]) == name])
        )
    for variant in ("sparse", "dynamic"):
        subset = [k for k in packets if m.variant(m.TASKS[k], "primary") == variant]
        if subset:
            rows.append(result(variant, subset))
    if full:
        rows.append(result("camera", m.selection("camera")))
        rows.append(
            result("tracking", [k for k in packets if m.TASKS[k]["format"] == "boxes"])
        )
        rows.append(result("skeleton", m.selection("skeleton")))
        rows.append(
            result(
                "outside_skeleton", [k for k in packets if not m.TASKS[k]["skeleton"]]
            )
        )
    return rows, detail


def write(rows, stream):
    out = csv.DictWriter(stream, fieldnames=list(rows[0]), lineterminator="\n")
    out.writeheader()
    out.writerows(rows)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--items",
        action="store_true",
        help="Show all paired answers on the chosen split",
    )
    parser.add_argument(
        "--full", action="store_true", help="Use the complete v50 primary split"
    )
    args = parser.parse_args()
    summary, items = comparison(full=args.full)
    write(items if args.items else summary, sys.stdout)
