#!/usr/bin/env python3
"""Recreate a single v49 English observer packet without making a model call.

The host retains this program, the plan, the identifiers and stdout. Pass only
prompt.txt and any concurrently exported images, in file order. Never give the
participant access to the benchmark, working directory, receipts or file tools.
"""

import sys

sys.dont_write_bytecode = True
from pathlib import Path
from hashlib import sha256
import argparse
import json
import os
import shutil

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "benchmark"))
from bench import Bank
from harness import media
from harness.suite import raw_video


def require(ok, why):
    if not ok:
        raise ValueError(why)


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def request_text(bank, label, split):
    q = bank.s.prompt(bank.index[label]["id"], "en")
    source = bank.get(label)["input"]
    base = f"The source sequence has {source['frames']} frames at {source['fps']} fps."
    if split:
        base += f" The second clip starts at source frame {split} (zero-based). If images are supplied, the first half belongs to clip 1 and the second half to clip 2."
    base += "\n" + q["question"]
    for key, option in q.get("options", {}).items():
        base += f"\n{key}. {option}"
    return (
        base
        + "\n"
        + q["answer_format"]
        + "\nGive your best estimate even if uncertain. Return only the requested answer. No tools."
    )


def observed(bank, label, task, *, pictures=True):
    question = bank.get(label)
    meta = question["input"]
    path = bank.s.clip(question)
    require(meta["sha256"] == task["source_hash"], "Wrong clip edition")
    require(sha256(path.read_bytes()).hexdigest() == meta["sha256"], "Changed media")
    indices = media.indices(meta["frames"], 64)
    require(indices == task["original_indices"], "Frame schedule changed")
    split = question.get("context", {}).get("split_at_frame")
    require(split == task["split"], "Unexpected cut")
    text = request_text(bank, label, split)
    require(sha256(text.encode()).hexdigest() == task["prompt_sha256"], "Prompt changed")
    if not pictures:
        return text, ()
    wanted = set(indices)
    frames = tuple(media.png(im) for j, im in enumerate(raw_video(path, meta)) if j in wanted)
    require(len(frames) == 64, "Incomplete sampling")
    require(
        [sha256(f).hexdigest() for f in frames] == task["source_png_sha256"],
        "PNG bytes changed. Check media and the locked OpenCV version.",
    )
    return text, frames


def replay(task, observed_input, arm, rep):
    text, frames = observed_input
    cell = task["cells"][str(rep)][arm]
    order = cell["positions"]
    split = task["clip_cuts"]
    if arm in ("ordered", "shuffle"):
        require(sorted(order) == list(range(64)), "Incomplete presentation")
        if arm == "ordered":
            require(order == list(range(64)), "Incorrect order")
        for a, b in zip(split, split[1:]):
            require(sorted(order[a:b]) == list(range(a, b)), "Crossed cut")
    elif arm == "still":
        require(
            len(order) == len(split) - 1 and all(a <= i < b for i, a, b in zip(order, split, split[1:])),
            "Expected one image for each clip",
        )
    else:
        require(arm == "text" and not order, "Text cannot include images")
    packet = media.Packet(text, tuple(frames[k] for k in order), 60 if order else 0)
    require(packet.digest() == cell["hash"], "Packet fingerprint mismatch")
    return packet


def verify(bank, plan, jobs):
    from concurrent.futures import ThreadPoolExecutor

    def one(label):
        task = plan[label]
        data = observed(bank, label, task)
        frames = 0
        for arm in ("ordered", "shuffle", "still", "text"):
            for rep in range(1, 4):
                frames += len(replay(task, data, arm, rep).frames)
        return frames

    with ThreadPoolExecutor(jobs) as pool:
        total = sum(pool.map(one, sorted(plan)))
    require(len(plan) == 60 and total == 23232, "Unexpected study count")
    return dict(
        items=len(plan),
        arms=4,
        repeats=3,
        packets=len(plan) * 12,
        images=total,
        unique_sample_positions=len(plan) * 64,
        verified=True,
    )


def materialize(packet, output):
    output.parent.mkdir(parents=True, exist_ok=True)
    output.mkdir(mode=0o700)
    try:
        (output / "prompt.txt").write_bytes(packet.text.encode())
        for j, png in enumerate(packet.frames):
            (output / f"{j:03d}.png").write_bytes(png)
    except BaseException:
        shutil.rmtree(output, ignore_errors=True)
        raise
    return dict(images=len(packet.frames), packet_sha256=packet.digest())


def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="mode", required=True)
    a = sub.add_parser("export", help="Write a single blind item to a fresh, neutral directory")
    a.add_argument("label")
    a.add_argument("arm", choices=["ordered", "shuffle", "still", "text"])
    a.add_argument("rep", type=int, choices=[1, 2, 3])
    a.add_argument("directory", type=Path)
    a = sub.add_parser("verify", help="Reconstruct and check every packet locally")
    a.add_argument("--jobs", type=int, choices=[1, 2, 3, 4, 6, 8], default=2)
    opts = p.parse_args()
    os.umask(0o077)
    bank = Bank()
    plan = read(ROOT / "protocol" / "skeleton-v49.json")["tasks"]
    require(set(plan) == set((ROOT / "skeleton.txt").read_text().split()), "Assignment mismatch")
    if opts.mode == "verify":
        return verify(bank, plan, opts.jobs)
    require(opts.label in plan, "Expected a skeleton label")
    task = plan[opts.label]
    data = observed(bank, opts.label, task, pictures=opts.arm != "text")
    return materialize(replay(task, data, opts.arm, opts.rep), opts.directory)


if __name__ == "__main__":
    try:
        print(json.dumps(main(), indent=2))
    except (OSError, ValueError, KeyError) as err:
        sys.exit(str(err))
