"""Offline task loader, anonymous per-item export and scoring. No model imports."""

from __future__ import annotations
import unicodedata, json, math, re, shutil, statistics
from collections import Counter, defaultdict
from contextlib import contextmanager
from functools import lru_cache
from threading import RLock
from copy import deepcopy
from hashlib import sha256
from pathlib import Path
import cv2
import numpy as np
from .sampling import schedule, coverage

ROOT = Path(__file__).resolve().parents[1]
BANK = ROOT / "data/bank"
ID = re.compile(r"[0-9a-f]{20}")
WORDS = {
    "choice": list("ABCD"),
    "side": ["left", "right"],
    "axis": ["x", "y", "z"],
    "spin": ["clockwise", "counterclockwise"],
    "half": ["first", "second"],
    "slip": ["turn", "slide"],
}
FORMAT = {
    "code": [
        "Return the code as a JSON string without spaces. Preserve hyphens and leading zeros.",
        "以 JSON 字符串提交代码，去掉空格，保留连字符和前导零。",
    ],
    "text3": [
        "Return a case-sensitive JSON string of three letters or digits. Quote even an all-digit string.",
        "提交由三个英文字母或数字组成的 JSON 字符串，区分大小写。纯数字也加双引号。",
    ],
    "text4": [
        "Return four uppercase letters or digits as a JSON string. Keep zeros.",
        "提交由四个大写字母或数字组成的 JSON 字符串，保留零。",
    ],
    "count": ["A nonnegative integer.", "提交一个非负整数。"],
    "frame": [
        "An integer frame number in the given window [start, stop). Number the first video frame 0.",
        "提交窗口 [起点, 终点) 内的一个整数帧号，视频首帧为 0。",
    ],
    "translation2": ["Return [dx,dy] in grid units.", "提交 [dx,dy]，单位为格。"],
    "se2": [
        "Return [tx,ty,angle] in grid units and counterclockwise degrees.",
        "提交 [tx,ty,角度]，单位为格和度，逆时针为正。",
    ],
    "path3d": [
        "Seven [x,y,z] rows in chronological order. Exclude the starting point. Use the same coordinate system as the seed.",
        "按时间提交七行 [x,y,z]，不含起点，坐标系与起点相同。",
    ],
    "point96": [
        "Submit 96 rows in time order. Use [x,y,1] for a visible centre with x,y in [0,1]. For an occluded centre you may use [0,0,0]. Marking a frame hidden does not remove it from position scoring if the reference centre is visible.",
        "按时间顺序提交 96 行。圆心可见时填 [x,y,1]，x 和 y 均在 [0,1] 内。被挡时可填 [0,0,0]。真值圆心可见时，即使误报被挡，该帧仍计位置误差。",
    ],
    "point_track": [
        "Submit one row per source frame in time order. Use [x,y,1] for a visible centre with x,y in [0,1]. For an occluded centre you may use [0,0,0]. Marking a frame hidden does not remove it from position scoring if the reference centre is visible.",
        "每个原始视频帧提交一行，按时间排序。圆心可见时填 [x,y,1]，x 和 y 均在 [0,1] 内。被挡时可填 [0,0,0]。真值圆心可见时，即使误报被挡，该帧仍计位置误差。",
    ],
    "boxes": [
        "Eight rows of [left,top,right,bottom]. Integer pixels from the top left. Right and bottom are exclusive. If fully hidden give [0,0,0,0].",
        "依次提交 8 行 [左,上,右,下] 整数像素坐标，以左上角为原点，右和下不含在内。完全不可见时填 [0,0,0,0]。",
    ],
    "pose": [
        "An object with R (3 by 3) and translation (length 3). Use column vectors, p_new = R p + translation.",
        "提交含 R（3×3 矩阵）和 translation（三维向量）的对象。按列向量计算，p_new = R p + translation。",
    ],
    "camera": [
        "Return R (3 by 3) and translation (unit vector) as fields of one object. p_i = R p_j + translation. x points right, y down, z forward.",
        "提交含 R（3×3 矩阵）和 translation（单位向量）的对象。p_i = R p_j + translation，x 向右，y 向下，z 向前。",
    ],
}
NORMALIZED_EXACT = {
    "heading": ["Return one lowercase option left / right", "只返回一个小写英文选项 left / right"],
    "phase": [
        "Return one lowercase option together / opposite",
        "只返回一个小写英文选项 together / opposite",
    ],
    "digits": ["Return exactly two digits with no space.", "只写两个阿拉伯数字，不加空格。"],
    "front": ["Return one digit.", "只写一个阿拉伯数字。"],
}
FORMAT.update(NORMALIZED_EXACT)


def normalize_exact(k, v):
    if k in ("digits", "front") and type(v) is int:
        v = str(v)
    if type(v) != str or len(v) > 128:
        return None
    v = unicodedata.normalize("NFKC", v).strip()
    if k == "digits":
        return v if re.fullmatch("[0-9]{2}", v) else None
    if k == "front":
        return v if re.fullmatch("[0-9]", v) else None
    allowed = {"phase": ["together", "opposite"], "heading": ["left", "right"]}
    return v.lower() if v.lower() in allowed[k] else None


def form(fmt, lang="en"):
    if fmt in WORDS:
        return ("只选一项 " if lang == "zh" else "Return one of ") + " / ".join(WORDS[fmt])
    return FORMAT[fmt][int(lang == "zh")]


def require(ok, reason="invalid response"):
    if not ok:
        raise ValueError(reason)


def digest(p):
    require(p.is_file() and not p.is_symlink(), "missing or linked file")
    h = sha256()
    with p.open("rb") as f:
        while data := f.read(2**20):
            h.update(data)
    return h.hexdigest()


def no_duplicates(pairs):
    result = {}
    for k, v in pairs:
        require(k not in result, "duplicate object key")
        result[k] = v
    return result


def nonfinite(_):
    raise ValueError("NaN and infinities are invalid")


def finite_float(s):
    x = float(s)
    if not math.isfinite(x):
        nonfinite(s)
    return x


def loads(s):
    return json.loads(
        s, object_pairs_hook=no_duplicates, parse_constant=nonfinite, parse_float=finite_float
    )


def lines(p):
    for line in p.read_text().splitlines():
        if line.strip():
            yield loads(line)


def validate_file(key):
    require(type(key) == str and bool(ID.fullmatch(key)), "invalid opaque id")


def by_id(rows):
    d = {}
    for row in rows:
        require(type(row) == dict, "invalid row")
        uid = row.get("id")
        validate_file(uid)
        require(uid not in d, "duplicate id")
        d[uid] = row
    return d


@lru_cache(maxsize=1)
def _limited_range_clips():
    # Only the 40 v49 cartoon observations use this neutral-chroma video path.
    labels = loads((BANK / "host/labels.json").read_text())
    selected = {r["id"] for r in labels if r["level"] == "intermediate"}
    return frozenset(q["input"]["sha256"] for q in lines(BANK / "items.jsonl") if q["id"] in selected)


# Frozen v49 Y' to display-grey mapping. This fixed-point expression reproduces the
# reference decoder for all observed luma codes. No frame-dependent normalization.
_GRAY = np.clip((4769 * np.arange(256, dtype=np.int32) - 81520) // 4096, 0, 255).astype(np.uint8)
_lock = RLock()
_active = 0
_previous_level = None


@contextmanager
def _capture(p, luma):
    # OpenCV 4.11 logs a warning per frame for the Y plane of planar YUV420P.
    # Mute those warnings only while an affected decoder is active. Restore the
    # host's logging level even on a short or interrupted concurrent decode.
    global _active, _previous_level
    if not luma:
        cap = cv2.VideoCapture(str(p))
        try:
            yield cap
        finally:
            cap.release()
        return
    with _lock:
        if not _active:
            _previous_level = cv2.getLogLevel()
            cv2.setLogLevel(min(_previous_level, 2))
        _active += 1
    try:
        cap = cv2.VideoCapture(str(p), cv2.CAP_FFMPEG, [cv2.CAP_PROP_CONVERT_RGB, 0])
        try:
            yield cap
        finally:
            cap.release()
    finally:
        with _lock:
            _active -= 1
            if not _active:
                cv2.setLogLevel(_previous_level)


def raw_video(p, q):
    """Decode into reference BGR at source rate, independent of SIMD YUV rounding."""
    size = q["height"], q["width"]
    luma = size == (360, 640) and q.get("sha256") in _limited_range_clips()
    with _capture(p, luma) as cap:
        require(
            cap.isOpened() and abs(float(cap.get(cv2.CAP_PROP_FPS)) - q["fps"]) < 0.01, "wrong video rate"
        )
        for _ in range(q["frames"]):
            ok, frame = cap.read()
            require(ok and frame is not None and frame.dtype == np.uint8, "short or invalid video")
            if luma:
                require(frame.shape == size, "expected 8-bit Y plane, use pinned OpenCV with FFmpeg")
                frame = cv2.cvtColor(cv2.LUT(frame, _GRAY), cv2.COLOR_GRAY2BGR)
            require(frame.shape == (*size, 3), "wrong raster")
            yield frame
        require(not cap.read()[0], "extra input frames")


def safeout(d):
    require(not d.exists() and not d.is_symlink(), "use a fresh destination")
    d.mkdir(parents=True, mode=0o700)


class Suite:
    def __init__(self):
        raise TypeError("Use bench.Bank() for the selected v49 bank")

    def prompt(self, id, lang="en"):
        require(lang in ("en", "zh"), "unsupported language")
        q = self.items[id]
        suffix = "_zh" if lang == "zh" else ""
        p = {"question": q["question" + suffix], "answer_format": form(q["format"], lang)}
        if "options" in q:
            p["options"] = dict(q["options" + suffix])
            if q["format"] == "choice":
                p["answer_format"] = ("只选一项 " if lang == "zh" else "Return one of ") + " / ".join(
                    p["options"]
                )
        # Cut and sampling metadata is for the host only. In particular, cut
        # duration can identify a slow-motion segment without observing any frames.
        context = {
            k: deepcopy(v)
            for k, v in q.get("context", {}).items()
            if k not in ("native_frames", "shot_cuts")
        }
        if context:
            p["context"] = context
        return p

    def export(
        self,
        id,
        folder,
        mode="video",
        lang="en",
        sample=None,
        policy="query",
        condition="source",
        seed=0,
        time_key=None,
    ):
        from .controls import validate, prepare

        validate(condition, seed)
        validate_file(id)
        d = Path(folder)
        recon = id in self.reconstruction
        require(lang in ("en", "zh"), "unsupported language")
        require(id in self.items or recon, "unknown item")
        require(mode in ("video", "frames", "text"), "unsupported export mode")
        require(not recon or mode in ("video", "frames"), "reconstruction requires visual input")
        require(
            condition == "source" or (not recon and mode != "text"),
            "temporal controls apply to visual core tasks only",
        )
        audit = None
        require(
            mode == "frames" or (sample is None and policy == "query"), "sampling applies only to frames"
        )
        q = self.reconstruction[id] if recon else self.items[id]
        media = q["input"]
        p = self.clip(q)
        if recon:
            cf = self.base / "reconstruction" / (id + ".npz")
            require(digest(cf) == q["calibration_sha256"])
            details = reconstruction_prompt(lang, q)
        else:
            details = self.prompt(id, lang)
        if mode == "frames":
            # A reconstruction packet carries the input camera at all t. Only
            # the requested sample times, already public, anchor query mode.
            selection = (
                dict(format="mesh", input=media, context={"measurement_frames": details["samples"]})
                if recon
                else q
            )
            index = schedule(selection, sample if sample is not None else media["frames"], policy)
        safeout(d)
        try:
            if mode != "text":
                details["input"] = {key: media[key] for key in ("fps", "frames", "width", "height")}
                details["input"]["first_frame"] = 0
                details["input"]["mode"] = mode
            if recon:
                shutil.copyfile(cf, d / "calibration.npz")
            if condition != "source":
                slots = index if mode == "frames" else list(range(media["frames"]))
                if mode == "frames":
                    details["input"]["indices"] = index
                audit = prepare(p, q, d, slots, mode, condition, seed, time_key=time_key)
            elif mode == "video":
                shutil.copyfile(p, d / "input.mp4")
            elif mode == "frames":
                details["input"]["indices"] = index
                (d / "frames").mkdir()
                for j, arr in enumerate(raw_video(p, media)):
                    if j in index:
                        require(cv2.imwrite(str(d / "frames" / f"{j:04d}.png"), arr), "PNG export failed")
            (d / "question.json").write_text(
                json.dumps(details, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
            )
        except BaseException:
            shutil.rmtree(d, ignore_errors=True)
            raise
        record = {
            "mode": mode,
            "count": len(index) if mode == "frames" else int(mode == "video"),
            "reconstruction": recon,
        }
        if mode == "frames":
            record.update(policy=policy, coverage=coverage(selection, index))
        if audit is not None:
            record["intervention"] = audit
            if "coverage" in record:
                record["scheduled_slots"] = record.pop("coverage")
        return record

    def score(self, submitted):
        require(
            type(submitted) == dict and not (set(submitted) - self.items.keys()), "unexpected prediction id"
        )
        rows = []
        for uid, q in self.items.items():
            ref = self.keys[uid]
            row = {
                "id": uid,
                "level": ref["level"],
                "phase": ref["phase"],
                "skill": ref["skill"],
                "format": q["format"],
                "texture": ref["texture"],
                "scene": ref["scene"],
            }
            if uid not in submitted:
                row["status"] = "missing"
            elif submitted[uid] is None:
                row["status"] = "abstained"
            else:
                try:
                    stats = evaluate(q, submitted[uid], ref["key"])
                    require(all(v is None or math.isfinite(v) for v in stats.values()))
                    row.update(status="ok", metrics=stats)
                except (
                    ValueError,
                    TypeError,
                    OverflowError,
                    KeyError,
                    ArithmeticError,
                    IndexError,
                    np.linalg.LinAlgError,
                ):
                    row["status"] = "invalid"
            rows.append(row)

        # Keep physically incompatible units separate. Every reported bounded
        # rate includes all allocated items, even for entirely missing groups.
        def group_by(block, key):
            return {k: [row for row in block if row[key] == k] for k in sorted({v[key] for v in block})}

        def by_format(block):
            return {fmt: summarize(batch) for fmt, batch in group_by(block, "format").items()}

        return {
            "items": len(rows),
            "bank_sha256": self.integrity["items.jsonl"],
            "counts": dict(Counter(r["status"] for r in rows)),
            "groups": by_format(rows),
            "by_level": {str(k): by_format(b) for k, b in group_by(rows, "level").items()},
            "by_skill": {k: by_format(b) for k, b in group_by(rows, "skill").items()},
            "by_texture": {k: by_format(b) for k, b in group_by(rows, "texture").items()},
            "scene_macro": macro_report([row for row in rows if row["phase"] == 2]),
            "results": rows,
        }

    def parse_submission(self, f):
        p = Path(f)
        require(
            not p.is_symlink() and p.is_file() and p.stat().st_size <= 8 * 1024**2,
            "invalid submission file",
        )
        rows = by_id(lines(p))
        require(all(set(r) == {"id", "answer"} for r in rows.values()), "submit id and answer only")
        return {i: r["answer"] for i, r in rows.items()}

    def score_file(self, f, *, inspect=None):
        answers = self.parse_submission(f)
        result = self.score(answers)
        require(inspect is None, "use the JSON results")
        return result


CREDIT = {
    **{k: ("exact",) for k in [*WORDS, "text3", "text4", "code", "count"]},
    "frame": ("within_125ms",),
    "pose": ("pose_5deg_0p10",),
    "camera": ("pose_5deg_0p10",),
    "translation2": ("within_quarter_cell",),
    "se2": ("within_quarter_cell_5deg",),
    "path3d": ("PCK_2pct",),
    "point96": ("visible_point_6px", "visibility_F1"),
    "point_track": ("visible_point_6px", "visibility_F1"),
    "boxes": (
        "mIoU",
        "visibility_F1",
        "occlusion_F1",
        "visibility_macro_F1",
        "balanced_visibility_accuracy",
        "occlusion_recall",
        "reacquisition_mIoU",
        "recovery_at_50",
    ),
}

CREDIT.update({k: ("exact",) for k in NORMALIZED_EXACT})


def summarize(rows):
    """One response type. Continuous error means cover valid responses only."""
    kind = rows[0]["format"]
    require(all(x["format"] == kind for x in rows), "mixed response types")
    stats = defaultdict(list)
    for row in rows:
        for k, v in row.get("metrics", {}).items():
            if v is not None:
                stats[k].append(v)
    return {
        "format": kind,
        "items": len(rows),
        "counts": dict(Counter(r["status"] for r in rows)),
        "mean_valid_only": {k: statistics.fmean(v) for k, v in stats.items()},
        "credit_all_items": {k: float(sum(stats[k]) / len(rows)) for k in CREDIT[kind]},
    }


def macro_report(rows):
    """Average within each environment first, then across eligible environments."""
    per_scene = defaultdict(lambda: defaultdict(list))
    for row in rows:
        for k in CREDIT[row["format"]]:
            per_scene[(row["format"], k)][row["scene"]].append(row.get("metrics", {}).get(k) or 0.0)
    result = defaultdict(dict)
    for (kind, key), groups in sorted(per_scene.items()):
        result[kind][key] = {
            "scenes": len(groups),
            "credit_all_items": statistics.fmean(statistics.fmean(v) for v in groups.values()),
        }
    return dict(result)


def numbers(value, shape):
    def check(x, dim):
        if not dim:
            require(type(x) in (int, float) and abs(x) < 1e8 and math.isfinite(x))
            return
        require(type(x) == list and len(x) == dim[0])
        for child in x:
            check(child, dim[1:])

    check(value, shape)
    return np.asarray(value, dtype=float)


def editdistance(a, b):
    row = list(range(len(a) + 1))
    for i, x in enumerate(b, 1):
        new = [i]
        for j, y in enumerate(a, 1):
            new.append(min(new[-1] + 1, row[j] + 1, row[j - 1] + int(x != y)))
        row = new
    return row[-1]


def visibility_f1(known, pred):
    den = int(known.sum() + pred.sum())
    return 2 * int(np.count_nonzero(known & pred)) / den if den else 1.0


def rotation(r):
    r = numbers(r, (3, 3))
    require(
        np.max(np.abs(r @ r.T - np.eye(3))) < 0.005 and np.linalg.det(r) > 0.995, "expected proper rotation"
    )
    u, _, v = np.linalg.svd(r)
    return u @ v


def angular_error(a, b):
    delta = a.T @ b
    return float(
        np.degrees(np.arctan2(np.linalg.norm(delta - delta.T) / math.sqrt(8), (np.trace(delta) - 1) / 2))
    )


def _inclusive(value, limit):
    # Decimal boundaries reached through normalized coordinates, trigonometry
    # and matrix products can differ by a few rounding units.
    return value <= limit + 1e-12 * max(1.0, abs(limit))


def evaluate(q, x, y):
    fmt = q["format"]
    if fmt in NORMALIZED_EXACT:
        value = normalize_exact(fmt, x)
        require(value is not None)
        return {"exact": int(value == y)}
    if fmt in WORDS:
        require(type(x) == str and x in (q["options"] if fmt == "choice" else WORDS[fmt]))
        return {"exact": int(x == y)}
    if fmt in ("text3", "text4", "code"):
        rule = {"text3": "[A-Za-z0-9]{3}", "text4": "[A-Z0-9]{4}", "code": "[A-Za-z0-9-]{1,32}"}[fmt]
        if fmt == "code" and "Return only the digits as a string." in q.get("question", ""):
            rule = "[0-9]{1,32}"
        require(type(x) == str and re.fullmatch(rule, x))
        return {"exact": int(x == y), "CER": editdistance(x, y) / len(y)}
    if fmt == "count":
        require(type(x) == int and 0 <= x <= 1000000)
        return {"exact": int(x == y), "absolute_error": abs(x - y)}
    if fmt == "frame":
        lo, hi = q["context"]["window"]
        require(type(x) == int and lo <= x < hi)
        return {
            "within_125ms": int(abs(x - y) * 8 <= q["input"]["fps"]),
            "within_3_frames": int(abs(x - y) <= 3),
            "absolute_error_frames": abs(x - y),
            "absolute_error_seconds": abs(x - y) / q["input"]["fps"],
        }
    if fmt == "path3d":
        X = numbers(x, (7, 3))
        Y = numbers(y, (7, 3))
        scale = float(q["context"]["xyz0"][2])
        require(0 < scale < 1.0e5)
        error = np.linalg.norm(X - Y, axis=1)
        return {
            "PCK_2pct": float((_inclusive(error, 0.02 * scale)).mean()),
            "ADE": float(error.mean()),
            "FDE": float(error[-1]),
            "ADE_over_initial_depth": float(error.mean() / scale),
            "FDE_over_initial_depth": float(error[-1] / scale),
        }
    if fmt in ("translation2", "se2"):
        X = numbers(x, (len(y),))
        m = {"translation_error_cells": float(np.linalg.norm(X[:2] - np.asarray(y)[:2]))}
        if fmt == "se2":
            m["rotation_error_deg"] = float(abs((X[-1] - y[-1] + 180) % 360 - 180))
            m["within_quarter_cell_5deg"] = int(
                _inclusive(m["translation_error_cells"], 0.25) and _inclusive(m["rotation_error_deg"], 5.0)
            )
        else:
            m["within_quarter_cell"] = int(_inclusive(m["translation_error_cells"], 0.25))
        return m
    if fmt in ("pose", "camera"):
        require(type(x) == dict and set(x) == {"R", "translation"})
        r = rotation(x["R"])
        t = numbers(x["translation"], (3,))
        if fmt == "camera":
            require(abs(np.linalg.norm(t) - 1) < 0.005, "use a unit baseline")
        angle = angular_error(r, rotation(y["R"]))
        err = float(np.linalg.norm(t - y["translation"]))
        m = {
            "rotation_error_deg": angle,
            "translation_error_units": err,
            "pose_5deg_0p10": int(_inclusive(angle, 5.0) and _inclusive(err, 0.10)),
        }
        if fmt == "camera":
            u = np.asarray(y["translation"], float)
            m["baseline_error_deg"] = float(np.rad2deg(np.arctan2(np.linalg.norm(np.cross(t, u)), t @ u)))
        return m
    if fmt in ("point96", "point_track"):
        n = q["input"]["frames"]
        a = numbers(x, (n, 3))
        b = numbers(y, (n, 3))
        require(np.all(np.isin(a[:, 2], [0, 1])) and a[:, :2].min() >= 0 and a[:, :2].max() <= 1)
        visible = b[:, 2] > 0
        require(visible.any(), "expected at least one reference-visible centre")
        # The reference mask is fixed. A predicted zero cannot remove an error.
        e = np.linalg.norm((a[visible, :2] - b[visible, :2]) * [288, 192], axis=1)
        return {
            "visible_ADE_px": float(e.mean()),
            "visible_point_6px": float(_inclusive(e, 6.0).mean()),
            "visibility_F1": visibility_f1(visible, a[:, 2] > 0),
        }
    if fmt == "boxes":
        m = q["input"]
        w = m["width"]
        h = m["height"]
        n = len(q["context"]["frames"])
        a = numbers(x, (n, 4))
        b = numbers(y, (n, 4))
        require(np.all(a == np.floor(a)) and a.min() >= 0 and (a <= [w, h, w, h]).all())
        require(np.all(((a[:, 2:] > a[:, :2]).all(1)) | ((a == 0).all(1))))
        area = lambda r: (r[:, 2:] - r[:, :2]).prod(axis=1)
        ap = area(a)
        ar = area(b)
        overlap = np.maximum(0, np.minimum(a[:, 2:], b[:, 2:]) - np.maximum(a[:, :2], b[:, :2])).prod(
            axis=1
        )
        good = ar > 0
        pred = ap > 0
        iou = np.divide(overlap, ar + ap - overlap, out=np.zeros_like(overlap), where=good)
        errors = np.linalg.norm(((a[:, :2] + a[:, 2:]) - (b[:, :2] + b[:, 2:])) / 2, axis=1)
        errors[~pred] = math.hypot(w, h)
        # Events are defined on the eight queried positions. A final hidden
        # run counts towards visibility, but has no scored recovery.
        reentry = np.flatnonzero(good[1:] & ~good[:-1]) + 1
        recovered = []
        for j in reentry:
            start = j - 1
            while start > 0 and not good[start - 1]:
                start -= 1
            recovered.append(bool(not pred[start:j].any() and iou[j] >= 0.5))
        vf = visibility_f1(good, pred)
        of = visibility_f1(~good, ~pred)
        vr = float(pred[good].mean()) if good.any() else None
        hr = float((~pred[~good]).mean()) if (~good).any() else None
        return {
            "mIoU": float(iou[good].mean()) if good.any() else None,
            "centre_ADE_px": float(errors[good].mean()) if good.any() else None,
            "visibility_F1": vf,
            "occlusion_F1": of,
            "visibility_macro_F1": (vf + of) / 2 if vr is not None and hr is not None else None,
            "visible_recall": vr,
            "occlusion_recall": hr,
            "balanced_visibility_accuracy": (vr + hr) / 2 if vr is not None and hr is not None else None,
            "reacquisition_mIoU": float(iou[reentry].mean()) if len(reentry) else None,
            "recovery_at_50": float(np.mean(recovered)) if recovered else None,
        }
    raise ValueError("unrecognized format")


def reconstruction_prompt(lang, r):
    native = r["renderer"] == "native"
    units = (
        "one unit is median positive input depth at frame 0" if native else "original scene units (metres)"
    )
    en = (
        "Recover one animated triangle scene from the calibrated input video. At eight instants, depth and motion will be tested in "
        + ("two unseen views." if native else "the input view and one unseen view.")
    )
    zh = (
        "从带标定的输入视频重建一套动态三角网格。将选取八个时刻，"
        + ("在两个新机位" if native else "在输入机位及一个新机位")
        + "评估深度与运动。"
    )
    w, h = (r["input"][k] for k in ("width", "height"))

    def msg(c, e):
        return c if lang == "zh" else e

    unit_zh = "1 单位为第 0 帧输入正深度的中位数" if native else "原始场景单位为米"
    return {
        "question": r.get("question_zh", zh) if lang == "zh" else r.get("question", en),
        "samples": r["frames"],
        "coordinates": msg(
            "使用第 0 帧相机 A 的坐标系。x 向右，y 向下，z 向前。" + unit_zh + "。",
            "Use camera A at frame 0. The axes point right (x), down (y) and forward (z). "
            + units.capitalize()
            + ".",
        ),
        "camera": msg(
            "calibration.npz 只含输入机位。camera [T,4,4] 将世界坐标变为相机坐标，focal [T] 单位为像素，near 是近裁剪面标量，frames 是从 0 开始编号的八个采样帧。使用列向量。",
            "calibration.npz contains the input view only. camera [T,4,4] maps world to camera coordinates, focal [T] is in pixels, near is the scalar near plane and frames lists the eight zero-based sample frame numbers. Use column vectors.",
        ),
        "principal_point": [w / 2, h / 2],
        "answer_format": {
            "file": "answer.npz",
            "vertices": msg(
                "[V,3] 浮点数，各部件局部坐标下的顶点合并成一张表。",
                "[V,3] float. Store all vertices in one table, each in its own part coordinates.",
            ),
            "faces": msg(
                "[F,3] 整数，使用从 0 开始的全局顶点索引。每个三角形的三个顶点须属于同一部件。",
                "[F,3] integer. Use zero-based indices into the global vertex table. All three vertices of each face must belong to one part.",
            ),
            "part": msg(
                "[V] 整数，逐顶点指定部件，编号为 0 至 P−1。",
                "[V] integer. Assign each vertex one part index from 0 to P−1.",
            ),
            "poses": msg(
                "[8,P,3,4] 浮点数，按 samples 顺序将各部件从局部坐标仿射变换至世界坐标。部件 0 静止，恒为 [I|0]。线性部分行列式为正，奇异值在 [1e-7,1000] 内。",
                "[8,P,3,4] float. Supply part-to-world affine transforms in samples order. Part 0 stays at [I|0]. Each linear block must have positive determinant and singular values in [1e-7,1000].",
            ),
        },
        "sample_offset_pixels": 1.25 / 3 if r["renderer"] == "haven" else 0.75,
        "size_rule": msg(
            "仅提交这四个数值数组。1 ≤ P ≤ 4096，3 ≤ V ≤ 4000000，1 ≤ F ≤ 7000000。顶点和变换元素须有限且绝对值 ≤ 10000。压缩前后均不超过 224 MiB。",
            "Include only these four numeric arrays. 1 ≤ P ≤ 4096, 3 ≤ V ≤ 4000000, 1 ≤ F ≤ 7000000. Vertices and poses must be finite with absolute values ≤ 10000. Maximum 224 MiB compressed and uncompressed.",
        ),
    }


def world_breakdown(me, target, pred, renderer):
    """All eight instants together within a view. Never pool an input view into withheld scores."""
    ref = {k: target[k] for k in ("depth", "motion")}
    require(ref["depth"].shape[0] == 16 and ref["motion"].shape[0] == 16, "expected 2 paths x 8 instants")
    out = me.metrics(ref, pred, False)
    labels = ("novel1", "novel2") if renderer == "native" else ("input", "novel")
    for j, label in enumerate(labels):
        sl = slice(j * 8, (j + 1) * 8)
        truth = {k: v[sl] for k, v in ref.items()}
        test = {k: pred[k][sl] for k in ref}
        for name, value in me.metrics(truth, test, False).items():
            out[name + "_" + label] = value
    for key in ("depth_f05", "moving_depth_f05", "moving_flow_recall", "still_recall"):
        # Existing bare keys remain the historic pooled diagnostic. For comparisons
        # each world contributes one scene mean, irrespective of the number of paths.
        values = [
            out[key + "_" + label]
            for label in labels
            if label != "input" and out[key + "_" + label] is not None
        ]
        out[key + "_heldout"] = statistics.fmean(values) if values else None
    return out


def load_world_target(suite, uid):
    """Private camera paths and target fields used only on the scoring host."""
    validate_file(uid)
    r = suite.reconstruction[uid]
    require(r["renderer"] == "native", "unsupported renderer")
    from .geometry_native import mesh_eval as me

    rig = suite.base / "reconstruction" / (uid + ".npz")
    ref = suite.base / "host/geometry" / (uid + ".npz")
    require(
        ref.is_file(),
        "Mesh scoring needs the separate evaluator-side reference pack. See docs/reconstruction.md.",
    )
    require(
        digest(rig) == r["calibration_sha256"] and digest(ref) == r["target_sha256"],
        "unexpected reconstruction data",
    )
    with np.load(ref, allow_pickle=False) as gt:
        paths = {k: gt[k] for k in ("camera", "focal", "near")}
        truth = {k: gt[k] for k in ("depth", "motion")}
    return me, paths, truth


def score_world(suite, uid, file, *, inspect=None):
    me, paths, truth = load_world_target(suite, uid)
    mesh = me.Mesh(me.read(Path(file)))
    pred = me.evaluate(mesh, paths, False)
    result = world_breakdown(me, truth, pred, suite.reconstruction[uid]["renderer"])
    require(inspect is None, "use the JSON results")
    return result
