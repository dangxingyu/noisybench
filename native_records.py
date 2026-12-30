"""Validate hosted video receipts without contacting a provider or opening a video."""

import csv
import hashlib
import itertools
import math
import re
from pathlib import Path

import motion as m
from examples import motion_video

MODEL = "gpt-6.3-astra"
ROUTE = "GPT 6.3 Astra (native video)"
DEFAULT = Path(__file__).resolve().parent / "scores" / "v50" / "native"


def require(ok, message):
    if not ok:
        raise ValueError(message)


def number(x):
    return type(x) in (int, float) and math.isfinite(x)


def check_read(row):
    """Return estimated source positions. They are not the server's decoded pixels."""
    label = row["task"]
    info = motion_video.clip_info(label)
    rate, length = info["fps"], info["frames"]
    duration = length / rate
    template = motion_video.payload(label, "FILE_ID")
    prompt = template["input"][0]["content"][1]["text"]
    require(row["model_reported"] == template["model"] == MODEL, f"{label} model")
    require(
        row["prompt_sha256"] == hashlib.sha256(prompt.encode()).hexdigest(),
        f"{label} text",
    )
    require(row["instructions"] == template["instructions"], f"{label} instructions")
    require(re.fullmatch("[a-f0-9]{64}", row["input_sha256"]), f"{label} hash")
    require(
        type(row["source_frames"]) is int
        and row["source_frames"] == length
        and rate == 60,
        f"{label} window",
    )
    q = m.TASKS[label]
    if m.variant(q, "primary") == "sparse":
        require(
            row["input_sha256"] == m.CLIPS[q["take"]]["assets"]["sparse"]["sha256"],
            f"{label} source",
        )
    for key, expected in [("read_count", 1), ("attempts", 1), ("other_call_count", 0)]:
        require(type(row[key]) is int and row[key] == expected, f"{label} {key}")
    require(
        number(row["video_compression"])
        and row["video_compression"] == 0
        and row["image_compression_reported"] == "disabled",
        f"{label} compression",
    )
    begin, end = row["requested_interval"]
    require(
        number(begin) and number(end) and begin == 0 and abs(end - duration) < 1e-5,
        f"{label} interval",
    )
    fps = row["requested_fps"]
    require(
        number(fps) and 0 < fps <= rate and abs(fps * duration - 64) <= 1e-5,
        f"{label} sample rate",
    )
    times = row["timestamps_seconds"]
    require(
        isinstance(times, list)
        and type(row["frames_returned"]) is int
        and len(times) == row["frames_returned"]
        and len(times) in (64, 65),
        f"{label} frame count",
    )
    require(all(number(t) and 0 <= t < duration for t in times), f"{label} timestamps")
    require(
        all(abs(t * fps - i) < 1e-5 for i, t in enumerate(times)),
        f"{label} sample grid",
    )
    require(all(a < b for a, b in itertools.pairwise(times)), f"{label} order")
    indices = [info["first"] + min(length - 1, round(t * rate)) for t in times]
    require(len(set(indices)) == len(indices), f"{label} duplicate frame")
    require(isinstance(row["answer"], str), f"{label} answer type")
    return indices


def check_alignment(directory, rows):
    """Cross-check the published export audit against both input manifests."""
    packets = m.index_packets()
    seen = set()
    with (directory / "alignment.csv").open(encoding="utf-8", newline="") as f:
        for audit in csv.DictReader(f):
            k = audit["id"]
            require(k in rows and k not in seen, f"Unexpected alignment {k}")
            seen.add(k)
            info = motion_video.clip_info(k)
            require(
                audit["mp4_sha256"] == rows[k]["input_sha256"]
                and audit["packet_sha256"] == packets[k, "primary"]
                and audit["matching_frames"] == "64"
                and audit["first"] == str(info["first"])
                and audit["last"] == str(info["last"]),
                f"{k} media alignment",
            )
    require(seen == set(rows), "Missing alignment record")


def records(directory=DEFAULT, *, full=True):
    """Use every overlapping response exactly once, in the published task order."""
    skeleton = set(m.selection("skeleton"))
    groups = [("reads.jsonl", skeleton)]
    if full:
        groups.append(("additional.jsonl", set(m.selection("all")) - skeleton))
    rows = {}
    for filename, expected in groups:
        part = {}
        with (directory / filename).open(encoding="utf-8") as stream:
            for line in stream:
                row = m.loads(line)
                k = row["task"]
                require(
                    k in expected and k not in part, f"Unexpected or repeated read {k}"
                )
                check_read(row)
                part[k] = row
        require(set(part) == expected, f"Incomplete {filename}")
        rows.update(part)
    if full:
        check_alignment(directory, rows)
    return {k: rows[k] for k in m.selection("all" if full else "skeleton")}


def evaluate(rows):
    """Use the primary benchmark scorer, including fractional credit for trajectories."""
    result = {}
    for k, row in rows.items():
        answer = row["answer"]
        truncated = row.get("truncated", False)
        require(type(truncated) is bool, f"{k} invalid truncation flag")
        result[k] = dict(
            m.objective(k, answer, truncated=truncated),
            answer=answer,
            empty=not answer.strip(),
            truncated=truncated,
        )
    return result
