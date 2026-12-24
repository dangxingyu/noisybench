"""The fixed 64-image protocol for the complete v49 bank. All metadata stays on the host."""

from __future__ import annotations

import hashlib
import json
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "benchmark"))
from harness import media
from harness.sampling import schedule
from harness.suite import raw_video, require

SKELETON = json.loads((ROOT / "protocol/skeleton-v49.json").read_text(encoding="utf-8"))
INSTRUCTIONS = SKELETON["instructions"]
ARMS = ("ordered", "shuffle", "still", "text")
REPEATS = (1, 2, 3)
SEED = "NB-Skeleton-order-20261221-v1"
EXACT = frozenset(
    (
        "choice",
        "code",
        "text3",
        "text4",
        "side",
        "axis",
        "spin",
        "half",
        "slip",
        "count",
        "heading",
        "phase",
        "front",
        "digits",
    )
)


def digest(b):
    return hashlib.sha256(b).hexdigest()


def assignment(bank, subset):
    if subset == "demo":
        return ["B28"]
    if subset == "skeleton":
        return (ROOT / "skeleton.txt").read_text(encoding="utf-8").split()
    if subset == "full":
        return list(bank.tasks)
    if subset in ("exact", "structured"):
        return [lab for lab in bank.tasks if (bank.get(lab)["format"] in EXACT) == (subset == "exact")]
    raise ValueError("Unknown assignment")


def grid(question):
    """Preserve both sides of two-view trials and each public measurement time."""
    ctx = question.get("context", {})
    split = ctx.get("split_at_frame")
    if split and (ctx.get("times") or ctx.get("measurement_frames")):
        require(question["input"]["frames"] == 2 * split)
        times = ctx.get("times", ctx.get("measurement_frames", []))
        anchors = sorted({i % split for i in times})
        half = {
            "format": "choice",
            "input": {"frames": split},
            "context": {"measurement_frames": anchors} if anchors else {},
        }
        ix = schedule(half, 32)
        ix += [split + i for i in ix]
    else:
        ix = schedule(question, 64)
    require(len(ix) == len(set(ix)) == 64 and ix == sorted(ix))
    return ix


def prompt(bank, label, ix):
    q = bank.get(label)
    meta = q["input"]
    public = bank.s.prompt(bank.index[label]["id"], "en")
    ctx = dict(public.get("context", {}))
    split = ctx.pop("split_at_frame", None)
    base = f"The source sequence has {meta['frames']} frames at {meta['fps']} fps."
    if split:
        base += (
            f" The second clip starts at source frame {split} (zero-based)."
            " If images are supplied, the first half belongs to clip 1 and the second half to clip 2."
        )
    base += "\n" + public["question"]
    for key, option in public.get("options", {}).items():
        base += f"\n{key}. {option}"
    if ctx:
        base += "\nPublic parameters (JSON)\n" + json.dumps(ctx, separators=(",", ":"), ensure_ascii=False)
    if q["format"] not in EXACT:
        base += f"\nSource image size {meta['width']} × {meta['height']} pixels."
        base += "\nReference sampling grid in source frames, zero-based (shown even for reduced or reordered inputs)\n"
        base += ",".join(map(str, ix))
    return (
        base
        + "\n"
        + public["answer_format"]
        + "\nGive your best estimate even if uncertain. Return only the requested answer. No tools."
    )


def order(label, arm, rep, cuts):
    require(arm in ARMS and rep in REPEATS)
    if arm == "text":
        return []

    def rng(*keys):
        return random.Random("|".join(map(str, (SEED, *keys))))

    out = []
    for h, (lo, hi) in enumerate(zip(cuts, cuts[1:])):
        pool = list(range(lo, hi))
        if arm == "shuffle":
            rng("shuffle", label, rep, h).shuffle(pool)
        elif arm == "still":
            thirds = [0, 1, 2]
            rng("which-third", label, h).shuffle(thirds)
            j = thirds[rep - 1]
            candidates = pool[len(pool) * j // 3 : len(pool) * (j + 1) // 3]
            pool = [rng("frame", label, h, rep).choice(candidates)]
        out.extend(pool)
    return out


def timeline(bank, label, pictures=True):
    q = bank.get(label)
    ix = grid(q)
    text = prompt(bank, label, ix)
    cuts = [0, 32, 64] if q.get("context", {}).get("split_at_frame") else [0, 64]
    if not pictures:
        return text, (), ix, cuts
    wanted = set(ix)
    frames = tuple(media.png(x) for j, x in enumerate(raw_video(bank.s.clip(q), q["input"])) if j in wanted)
    require(len(frames) == 64, "Incomplete grid")
    return text, frames, ix, cuts


def observe(label, data, arm, rep):
    text, frames, ix, cuts = data
    pos = order(label, arm, rep, cuts)
    require(not pos or len(frames) == 64, "Missing visual input")
    p = media.Packet(text, tuple(frames[i] for i in pos), 60 if pos else 0)
    if label in SKELETON["tasks"]:
        frozen = SKELETON["tasks"][label]
        cell = frozen["cells"][str(rep)][arm]
        require(
            frozen["original_indices"] == ix
            and frozen["clip_cuts"] == cuts
            and frozen["prompt_sha256"] == digest(text.encode())
            and pos == cell["positions"]
            and cell["hash"] == p.digest(),
            "Skeleton packet mismatch",
        )
    else:
        frozen = additional()[label]
        require(
            frozen["prompt"] == digest(text.encode())
            and frozen["indices"] == ix
            and frozen["hashes"][str(rep)][arm] == p.digest(),
            "Full packet mismatch",
        )
    return p


def additional():
    if not hasattr(additional, "frozen"):
        additional.frozen = json.loads((ROOT / "protocol/additional-v49.json").read_text(encoding="utf-8"))
    return additional.frozen
