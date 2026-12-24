"""Blind temporal interventions on a single public request.

Same decoded samples, dimensions, clock, and prompt. No mask, answer, OCR,
interpolation or model service. Delivery slots stay in increasing order.
The host keeps the mapping from those slots to source images.
"""

from hashlib import sha256
from collections import defaultdict
import subprocess
from pathlib import Path
import cv2
import numpy as np
from .media import ffmpeg

KINDS = ("source", "matched", "hold", "shuffle", "reverse")


def validate(condition, seed):
    if condition not in KINDS:
        raise ValueError("unknown temporal condition")
    if type(seed) != int or not 0 <= seed < 2**63:
        raise ValueError("seed must be a nonnegative 63-bit integer")
    if seed and condition not in ("hold", "shuffle"):
        raise ValueError("seed applies only to hold and shuffle")


def remap(slots, hashes, split, condition, seed):
    """Sort a bag by a random key per distinct (frame, occurrence).

    This gives the *same* hold/shuffle on a take and its reversal at
    full frame rate, even with identical consecutive frames. With a sparse
    protocol only the delivered frame bag is eligible for permutation.
    """
    validate(condition, seed)
    if not slots or list(slots) != sorted(set(slots)):
        raise ValueError("invalid time slots")
    groups = (
        [list(slots)]
        if split is None
        else [[j for j in slots if (j >= split) == right] for right in (False, True)]
    )
    out = []
    for i, take in enumerate(groups):
        if not take:
            raise ValueError("at least one frame is needed from each take")
        if condition in ("source", "matched"):
            out.extend(take)
            continue
        if condition == "reverse":
            out.extend(reversed(take))
            continue
        context = b"NoisyBench-matched-v1\0" + seed.to_bytes(8, "big") + bytes([i])
        occurrences = defaultdict(int)

        def ticket(j):
            key = hashes[j]
            cnt = occurrences[key]
            occurrences[key] += 1
            return sha256(context + bytes.fromhex(key) + cnt.to_bytes(4, "big")).digest()

        bag = sorted(take, key=ticket)
        out.extend(bag if condition == "shuffle" else [bag[0]] * len(take))
    return out


def fingerprints(path, meta):
    from .suite import raw_video

    return [sha256(a).hexdigest() for a in raw_video(path, meta)]


def transcode(source, media, target, order):
    """Repack decoded I420 without RGB conversion, chroma resampling or inter-frame encoding."""
    w, h, n, fps = [media[k] for k in ("width", "height", "frames", "fps")]
    run = [ffmpeg(), "-nostdin", "-hide_banner", "-v", "error", "-threads", "1"]

    def extract(p):
        return subprocess.run(
            [
                *run,
                "-i",
                str(p),
                "-map",
                "0:v:0",
                "-an",
                "-c:v",
                "rawvideo",
                "-threads",
                "1",
                "-f",
                "rawvideo",
                "pipe:1",
            ],
            capture_output=True,
            check=True,
            timeout=120,
        ).stdout

    # Full-range lossless generated stimuli and limited-range handoff clips
    # share the same planar YUV layout. Preserve their decoder colour range.
    info = subprocess.run(
        [ffmpeg(), "-nostdin", "-hide_banner", "-i", str(source)], capture_output=True, timeout=15
    ).stderr
    stream = next((line for line in info.splitlines() if b"Video: h264" in line), b"")
    if b"yuvj420p" in stream:
        cr = "pc"
    elif b"yuv420p" in stream:
        cr = "pc" if b"yuv420p(pc" in stream else "tv"
    else:
        raise ValueError("unexpected stimulus pixel format")
    raw = np.frombuffer(extract(source), np.uint8).reshape(n, w * h * 3 // 2)
    dest = np.ascontiguousarray(raw[order])
    cmd = [
        *run,
        "-f",
        "rawvideo",
        "-pix_fmt",
        "yuv420p",
        "-color_range",
        cr,
        "-s",
        f"{w}x{h}",
        "-r",
        str(fps),
        "-i",
        "pipe:0",
        "-an",
        "-map_metadata",
        "-1",
        "-c:v",
        "libx264",
        "-threads",
        "1",
        "-crf",
        "0",
        "-preset",
        "ultrafast",
        "-g",
        "1",
        "-pix_fmt",
        "yuv420p",
        "-color_range",
        cr,
        "-movflags",
        "+faststart",
        str(target),
    ]
    subprocess.run(cmd, input=memoryview(dest), capture_output=True, check=True, timeout=140)
    if sha256(extract(target)).digest() != sha256(dest).digest():
        raise ValueError("lossless control failed plane check")


def prepare(source, q, dest, slots, mode, condition, seed=0, *, time_key=None):
    from .suite import raw_video, digest

    meta = q["input"]
    split = q.get("context", {}).get("split_at_frame")
    hashes = fingerprints(source, meta)
    # Controlled motion groups use the same schedule across all four videos.
    # Never choose a diagnostic time by looking at the label or a moving object.
    keys = (
        hashes
        if time_key is None
        else [
            sha256(b"motion-schedule-v1" + time_key.encode("ascii") + j.to_bytes(4, "big")).hexdigest()
            for j in range(len(hashes))
        ]
    )
    order = remap(slots, keys, split, condition, seed)
    receipt = {"condition": condition, "source_indices": order, "presentation_slots": slots}
    expected = [hashes[j] for j in order]
    if mode == "video":
        p = Path(dest) / "input.mp4"
        transcode(source, meta, p, order)
        if fingerprints(p, meta) != expected:
            raise ValueError("movie changed decoded pixels")
        receipt["video_sha256"] = digest(p)
    elif mode == "frames":
        sub = Path(dest) / "frames"
        sub.mkdir()
        lookup = defaultdict(list)
        for slot, src in zip(slots, order):
            lookup[src].append(slot)
        for t, a in enumerate(raw_video(source, meta)):
            for pos in lookup[t]:
                p = sub / f"{pos:04d}.png"
                if not cv2.imwrite(str(p), a) or sha256(cv2.imread(str(p))).hexdigest() != hashes[t]:
                    raise ValueError("PNG control changed decoded pixels")
    else:
        raise ValueError("use a visual transport")
    receipt["ordered_pixel_digest"] = sha256("".join(expected).encode()).hexdigest()
    return receipt
