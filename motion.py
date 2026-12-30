"""NoisyBench v50. Ordered single-request trials with matched video conditions."""

from __future__ import annotations
import argparse, hashlib, importlib, json, math, os, sys
from collections import defaultdict
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from statistics import fmean
import cv2
import numpy as np
from observer import INSTRUCTIONS
from harness import media
from harness.suite import evaluate, loads, require
from study import grades as original_grades
from motion_syntax import TYPES as NUMERIC, canonical
from scene_tasks import RATER, parse_grade, prepare_judge

BASE = Path(__file__).resolve().parent
SPEC = BASE / "protocol" / "v50"
MEDIA = Path(os.environ.get("NOISYBENCH_MEDIA", BASE / "media")).expanduser()
TASKS = json.loads((SPEC / "tasks.json").read_text(encoding="utf-8"))
CLIPS = json.loads((SPEC / "media.json").read_text(encoding="utf-8"))
CONDITIONS = ("primary", "fixed", "dynamic", "rgb")
PARTS = ("demo", "all", "skeleton", "points", "paired", "camera", "captions", "control", "small-paired")
METRICS = {
    "boxes": ("mIoU", "occlusion_F1", "reacquisition_mIoU"),
    "frame": ("within_125ms",),
    "path3d": ("PCK_2pct",),
    "point_track": ("visible_point_6px",),
    "pose": ("pose_5deg_0p10",),
    "se2": ("within_quarter_cell_5deg",),
    "translation2": ("within_quarter_cell",),
}


def selection(part="all"):
    """All includes the camera items. Captions are a separate judged task."""
    require(part in PARTS, "Unknown split")
    result = []
    for label, q in TASKS.items():
        paired = q["track"] != "points"
        if q["kind"] == "qa":
            if part == "captions":
                result.append(label)
        elif {
            "demo": label == "B28",
            "all": True,
            "skeleton": q["skeleton"],
            "points": not paired,
            "paired": paired,
            "camera": q["kind"] == "camera",
            "control": q["kind"] == "main",
            "small-paired": q["skeleton"] and paired,
            "captions": False,
        }[part]:
            result.append(label)
    return result


def variant(q, condition):
    """Point lights are the sparse control and have no pseudo-dynamic duplicate."""
    require(condition in CONDITIONS, "Unknown background")
    if condition == "primary":
        condition = "sparse" if q["track"] == "points" else "dynamic"
    require(condition in CLIPS[q["take"]]["assets"], "Clip has no such view")
    return condition


def _hash(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


@lru_cache(maxsize=1024)
def _check(path, size, mtime, expected):
    require(_hash(path) == expected, "Media digest mismatch")
    return True


def verify_asset(clip, arm, root=MEDIA):
    item = clip["assets"][arm]
    path = (root / item["file"]).resolve()
    require(path.is_relative_to(root.resolve()), "Media outside root")
    if not path.exists() and item["file"] == "B28/sparse.mp4":
        path = BASE / "benchmark/data/bank/clips" / (item["sha256"] + ".mp4")
    stat = path.stat()
    require(stat.st_size == item["bytes"], "Wrong media length")
    _check(path, stat.st_size, stat.st_mtime_ns, item["sha256"])
    return path


def frames(clip, arm, indices, root=MEDIA):
    """A reference video and its carriers share time indices."""
    filename = verify_asset(clip, arm, root)
    n, h, w = [clip[f] for f in ("frames", "height", "width")]
    require(indices and indices == sorted(set(indices)) and 0 <= indices[0] <= indices[-1] < n)
    if arm in ("sparse", "rgb"):
        cap = cv2.VideoCapture(str(filename), cv2.CAP_FFMPEG, [cv2.CAP_PROP_N_THREADS, 1])
        try:
            require(cap.isOpened() and abs(cap.get(5) - 60) < 0.001 and int(cap.get(7)) == n)
            cursor = 0
            for j in range(indices[-1] + 1):
                require(cap.grab(), "Truncated video")
                if j != indices[cursor]:
                    continue
                ok, frame = cap.retrieve()
                require(ok, "Decode failed")
                if frame.shape[:2] != (h, w):
                    frame = cv2.resize(frame, (w, h), interpolation=cv2.INTER_AREA)
                yield frame
                cursor += 1
            require(cursor == len(indices))
        finally:
            cap.release()
        return
    if clip["codec"] == "gray":
        pixels = np.memmap(filename, "u1", mode="r", shape=(n, h, w))
        for i in indices:
            yield pixels[i]
    else:
        require(clip["codec"] == "bits")
        scale = clip["scale"]
        require(w % (8 * scale) == 0 and h % scale == 0)
        raster = np.memmap(filename, "u1", mode="r", shape=(n, h // scale, w // (8 * scale)))
        tones = np.array(clip["tones"], dtype=np.uint8)
        for i in indices:
            frame = tones[np.unpackbits(raster[i], axis=-1)]
            if scale > 1:
                frame = frame.repeat(scale, 0).repeat(scale, 1)
            yield frame


def diagram(shot, q, t):
    """Candidate paths on the ground plane, synchronized to the input exposure."""
    if shot.ndim == 2:
        shot = cv2.cvtColor(shot, cv2.COLOR_GRAY2BGR)
    h, w = shot.shape[:2]
    out = np.full((h, w + 8 + h, 3), 248, dtype=np.uint8)
    out[:, :w] = shot
    out[:, w : w + 8] = 32
    times = q["path_frames"]
    require(times[0] <= t <= times[-1])
    r = h // 4
    for j, way in enumerate(q["paths"]):
        c = np.array([w + 8 + r + 2 * r * (j % 2), r + 2 * r * (j // 2)])
        d = np.array([r * 0.81, -r * 0.81])
        p = np.asarray(way)
        xy = np.rint(c + d * p).astype(np.int32)
        current = np.rint(c + d * np.array([np.interp(t, times, x) for x in p.T])).astype(np.int32)
        done = np.vstack([xy[np.asarray(times) <= t], current])
        cv2.rectangle(out, c - r + 1, c + r - 2, (215, 210, 210))
        for axis in (np.array([0, int(0.83 * r)]), np.array([int(0.83 * r), 0])):
            cv2.line(out, c - axis, c + axis, (226, 226, 226))
        cv2.putText(
            out,
            "ABCD"[j],
            c + [-r + 10, -r + 26],
            cv2.FONT_HERSHEY_SIMPLEX,
            0.68,
            (45, 35, 35),
            2,
            cv2.LINE_AA,
        )
        cv2.polylines(out, [xy], False, (195, 186, 171), 2, cv2.LINE_AA)
        cv2.polylines(out, [done], False, (201, 86, 22), 2, cv2.LINE_AA)
        cv2.circle(out, c, 6, (48, 35, 35), 1, cv2.LINE_AA)
        cv2.circle(out, current, 4, (201, 86, 22), -1, cv2.LINE_AA)
    return out


@dataclass(frozen=True, slots=True)
class Observation:
    """Host-validated packet. The transfer digest covers the exact PNG bytes."""

    text: str
    frames: tuple[bytes, ...]
    fps: int

    def digest(self):
        return media.Packet.digest(self)


def delivery(observation, clip, arm, camera):
    """Encode monochrome surfaces losslessly. Compare every decoded BGR sample."""
    if camera or arm in ("rgb", "sparse"):
        return observation
    binary = clip.get("tones") == [0, 255]
    opts = [cv2.IMWRITE_PNG_COMPRESSION, 3, cv2.IMWRITE_PNG_BILEVEL, int(binary)]
    encoded = []
    for image in observation.frames:
        bgr = media.pixels(image)
        ok, buffer = cv2.imencode(".png", bgr[:, :, 0], opts)
        payload = buffer.tobytes()
        require(ok and np.array_equal(media.pixels(payload), bgr), "Lossless transfer check failed")
        encoded.append(payload)
    return Observation(observation.text, tuple(encoded), observation.fps)


def packet(label, condition="primary", root=MEDIA):
    q = TASKS[label]
    clip = CLIPS[q["take"]]
    ix = q["indices"]
    require(len(ix) == 64)
    pngs = []
    for t, frame in zip(ix, frames(clip, variant(q, condition), ix, root), strict=True):
        if q["kind"] == "camera":
            frame = diagram(frame, q, t)
        if frame.ndim == 2:
            frame = cv2.cvtColor(frame, cv2.COLOR_GRAY2BGR)
        pngs.append(media.png(frame))
    return delivery(
        media.Packet(q["prompt"], tuple(pngs), 60), clip, variant(q, condition), q["kind"] == "camera"
    )


@lru_cache(maxsize=1)
def key():
    return json.loads((SPEC / "answers.json").read_text(encoding="utf-8"))


def grades(question, candidate, *, truncated=False):
    """Keep strict parsing as the first result, then try an equivalent presentation."""
    raw, answer = original_grades(question, candidate, truncated=truncated)
    fmt = question["format"]
    if fmt in NUMERIC and type(answer) is str and type(candidate) is str:
        alternate = canonical(candidate, fmt, truncated=truncated)
        if alternate is not None:
            _, answer = original_grades(question, alternate, truncated=truncated)
    return raw, answer


def objective(label, candidate, *, strict=False, truncated=False):
    """One bounded vote. Retain invalid text and score it zero."""
    q = TASKS[label]
    require(q["kind"] != "qa", "Use the separate caption judge")
    clip = CLIPS[q["take"]]
    m = {k: clip[k] for k in ("width", "height", "fps", "frames")}
    if q["format"] == "point_track":
        m["frames"] = len(q["context"]["measurement_frames"])
    expected = key()[label]["value"]
    try:
        raw, extracted = grades(q, candidate, truncated=truncated)
        detail = evaluate(dict(q, input=m), raw if strict else extracted, expected)
    except (ValueError, KeyError, TypeError, OverflowError, IndexError, RecursionError):
        return dict(credit=0.0, valid=False, metrics={})
    metrics = METRICS.get(q["format"], ("exact",))
    value = fmean(detail[k] for k in metrics)
    require(math.isfinite(value) and 0 <= value <= 1)
    return dict(credit=value, valid=True, metrics=detail)


def judge_prompt(label, candidate):
    require(TASKS[label]["kind"] == "qa")
    return RATER, prepare_judge(dict(kind="qa", facts=key()[label]["facts"]), candidate)


def caption_score(label, candidate, grading):
    require(TASKS[label]["kind"] == "qa")
    require(isinstance(candidate, str), "Expected text")
    if not candidate.strip():
        return dict(credit=0.0, valid=False, metrics=dict(subject=0, motion=0, change=0), quotes=[None] * 3)
    flags, quotes = parse_grade(grading, candidate)
    return dict(
        credit=fmean(flags),
        valid=True,
        metrics=dict(zip(("subject", "motion", "change"), flags)),
        quotes=quotes,
    )


def aggregate(rows, labels):
    """Compute the mean within each variant group before averaging groups."""
    require(
        set(rows) == set(labels) and len(labels) == len(set(labels)), "Missing, duplicate or extra item"
    )
    by_group = defaultdict(list)
    for label in labels:
        z = rows[label]["credit"]
        require(isinstance(z, (int, float)) and 0 <= z <= 1)
        by_group[TASKS[label]["group"]].append(z)
    means = {g: fmean(z) for g, z in by_group.items()}
    return dict(
        score=fmean(means.values()),
        groups=len(means),
        inputs=len(labels),
        invalid=sum(not value["valid"] for value in rows.values()),
    )


def select_assets(labels, condition):
    result = {}
    for k in labels:
        q = TASKS[k]
        clip = CLIPS[q["take"]]
        arm = variant(q, condition)
        info = clip["assets"][arm]
        if info["file"] == "B28/sparse.mp4":
            verify_asset(clip, arm)
            continue
        result[info["file"]] = info
    return result


def manifest():
    return hashlib.sha256(
        "".join(_hash(SPEC / name) for name in ("tasks.json", "answers.json", "media.json")).encode()
    ).hexdigest()


def adapter(path):
    mod, name = path.split(":", 1)
    return getattr(importlib.import_module(mod), name)


def indexed(file, labels):
    result = {}
    with file.open(encoding="utf8") as f:
        for line in f:
            if not line.strip():
                continue
            row = loads(line)
            k = row["id"]
            require(k in labels and k not in result, "Unexpected or repeated ID")
            result[k] = row
    require(set(labels) == set(result), "Every item in the split is required")
    return result


def emit(stream, row):
    stream.write(json.dumps(row, ensure_ascii=False, allow_nan=False) + "\n")
    stream.flush()


def answer_pair(value):
    """An adapter may additionally flag output truncated by the provider."""
    if type(value) is str:
        return value, False
    require(isinstance(value, dict) and set(value) == {"answer", "truncated"}, "Unexpected adapter result")
    require(type(value["answer"]) is str and type(value["truncated"]) is bool, "Malformed completion")
    return value["answer"], value["truncated"]


def trial(args, labels):
    from skeleton_replay import materialize

    if args.cmd == "export":
        return materialize(packet(labels[0], args.condition), args.out)
    require(args.max_calls == len(labels), "Set --max-calls to the split size")
    fn = adapter(args.adapter)
    fingerprint = manifest()
    expected = index_packets()
    with args.out.open("x", encoding="utf8") as out:
        for pos, k in enumerate(labels, 1):
            obs = packet(k, args.condition)
            h = obs.digest()
            require(expected.get((k, args.condition), h) == h, "Packet differs from canonical trial")
            result, short = answer_pair(fn(INSTRUCTIONS, obs.text, obs.frames))
            emit(
                out,
                dict(id=k, condition=args.condition, manifest=fingerprint, packet_sha256=h, answer=result, truncated=short),
            )
            print(f"{pos}/{len(labels)}  {k}", file=sys.stderr)
    return dict(calls=len(labels), output=str(args.out))


def index_packets():
    table = {tuple(k.split("@")): v for k, v in json.loads((SPEC / "packets.json").read_text()).items()}
    for label, q in TASKS.items():
        if q["track"] != "points":
            table[label, "dynamic"] = table[label, "primary"]
    return table


def answers(file, labels, condition):
    rows = indexed(file, labels)
    fingerprint = manifest()
    expected = index_packets()
    for k, r in rows.items():
        require(r.get("manifest", fingerprint) == fingerprint, "Wrong release")
        require(r.get("condition", condition) == condition, "Mixed observation conditions")
        require("answer" in r and isinstance(r.get("truncated", False), bool), "Malformed prediction")
        h = expected.get((k, condition))
        if h:
            require(r.get("packet_sha256", h) == h, "Wrong packet")
    return rows


def judge(args, labels):
    require(args.max_calls == len(labels), "Set --max-calls to the split size")
    rows = answers(args.predictions, labels, args.condition)
    fn = adapter(args.adapter)
    calls = 0
    with args.out.open("x", encoding="utf8") as out:
        for k, row in rows.items():
            text = row["answer"]
            require(type(text) is str)
            result = ""
            if text.strip():
                instructions, prompt = judge_prompt(k, text)
                result, short = answer_pair(fn(instructions, prompt, ()))
                require(not short, "Truncated judgment")
                calls += 1
            score = caption_score(k, text, result)
            emit(out, dict(id=k, judgment=result, **score))
    return dict(graded=len(labels), calls=calls)


def report(args, labels):
    rows = answers(args.predictions, labels, args.condition)
    if args.split == "captions":
        require(args.judgments is not None, "Specify --judgments for open descriptions")
        marks = indexed(args.judgments, labels)
        scores = {k: caption_score(k, row["answer"], marks[k]["judgment"]) for k, row in rows.items()}
    else:
        require(not args.judgments, "Unexpected judgments for objective items")
        scores = {
            k: objective(k, row["answer"], strict=args.strict, truncated=row.get("truncated", False))
            for k, row in rows.items()
        }
    return dict(
        aggregate(scores, labels), version="v50", condition=args.condition, split=args.split, items=scores
    )


def main():
    p = argparse.ArgumentParser(description=__doc__)
    modes = p.add_subparsers(dest="cmd", required=True)
    for cmd in ("list", "fetch", "verify", "export", "run", "judge", "score"):
        sub = modes.add_parser(cmd)
        if cmd == "export":
            sub.add_argument("label", metavar="ID")
        elif cmd != "judge":
            sub.add_argument("--split", choices=PARTS, default="all")
        else:
            sub.set_defaults(split="captions")
        sub.add_argument("--condition", choices=CONDITIONS, default="primary")
        if cmd == "fetch":
            sub.add_argument("--dry-run", action="store_true")
            sub.add_argument("--keep", action="store_true", help="Retain verified archives")
            sub.add_argument("--id")
        if cmd == "verify":
            sub.add_argument("--packets", action="store_true")
        if cmd in ("judge", "score"):
            sub.add_argument("predictions", type=Path)
        if cmd in ("export", "run", "judge"):
            sub.add_argument("out", type=Path)
        if cmd in ("judge", "run"):
            sub.add_argument("--adapter", required=True, metavar="MODULE:FUNCTION")
            sub.add_argument("--max-calls", required=True, type=int)
        if cmd == "score":
            sub.add_argument("--strict", action="store_true")
            sub.add_argument("--judgments", type=Path)
    args = p.parse_args()
    if args.cmd == "export":
        labels = [args.label]
    elif args.cmd == "fetch" and args.id:
        labels = [args.id]
    else:
        labels = selection(args.split)
    for k in labels:
        require(k in TASKS, "Unknown task")
        variant(TASKS[k], args.condition)
    if args.cmd == "list":
        result = dict(ids=labels, inputs=len(labels), groups=len({TASKS[k]["group"] for k in labels}))
    elif args.cmd == "fetch":
        from motion_data import fetch

        index = json.loads((SPEC / "fetch.json").read_text())
        result = fetch(
            index, select_assets(labels, args.condition), MEDIA, dry_run=args.dry_run, keep=args.keep
        )
    elif args.cmd == "verify":
        expected = index_packets()
        checked = 0
        for k in labels:
            q = TASKS[k]
            verify_asset(CLIPS[q["take"]], variant(q, args.condition))
            if args.packets:
                fingerprint = packet(k, args.condition).digest()
                require((k, args.condition) in expected, "No reference packet for this condition")
                require(fingerprint == expected[k, args.condition], f"Packet mismatch on {k}")
                checked += 1
        result = dict(inputs=len(labels), verified_packets=checked)
    elif args.cmd == "judge":
        result = judge(args, labels)
    elif args.cmd == "score":
        result = report(args, labels)
    else:
        result = trial(args, labels)
    print(json.dumps(result, indent=2, allow_nan=False))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, KeyError) as exc:
        sys.exit(f"NoisyBench: {exc}")
