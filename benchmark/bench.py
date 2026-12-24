#!/usr/bin/env python3
"""Host-side v49 question selection, blind export, and scoring. No service access."""

from __future__ import annotations
import argparse, copy, hashlib, json, statistics, sys
from collections import defaultdict
from pathlib import Path
from tempfile import TemporaryDirectory
from concurrent.futures import ThreadPoolExecutor

sys.dont_write_bytecode = True
import cv2
import numpy as np
from harness.suite import (
    Suite,
    ROOT,
    by_id,
    lines,
    loads,
    require,
    digest,
    raw_video,
    score_world,
    summarize,
    macro_report,
)

BASE = ROOT / "data/bank"
MESH_FIELDS = (
    "depth_f05_heldout",
    "moving_depth_f05_heldout",
    "moving_flow_recall_heldout",
    "still_recall_heldout",
)
SCOPES = (
    "questions",
    "points",
    "controlled",
    "basic",
    "intermediate",
    "detailed",
    "tracking",
    "reconstruction",
    "all",
)
MANIFESTS = (
    "items.jsonl",
    "host/key.jsonl",
    "host/labels.json",
    "host/reconstruction.json",
    "host/selection.json",
)
PUBLIC_CONTEXT = {
    "camera": {"frame_i", "frame_j", "focal_length_pixels", "principal_point_xy", "sample_offset_xy"},
    "path3d": {"times", "split_at_frame", "xyz0", "xy0", "principal", "sample_offset", "rig_A", "rig_B"},
    "boxes": {"seed_frame", "seed_box_xyxy", "frames"},
    "frame": {"window"},
}
COMMON_CONTEXT = {"measurement_frames", "split_at_frame"}


def only_public(value):
    if type(value) == dict:
        for key, v in value.items():
            require(
                key.lower()
                not in {
                    "key",
                    "id",
                    "label",
                    "evidence",
                    "answer",
                    "answers",
                    "reference",
                    "reference_en",
                    "solution",
                    "source",
                    "group",
                    "rgb",
                    "scene",
                    "texture",
                    "sha256",
                    "clip",
                    "target",
                    "gt",
                },
                "non-input field",
            )
            only_public(v)
    elif type(value) == list:
        for v in value:
            only_public(v)


def validate_context(q):
    c = q.get("context", {})
    f = q["format"]
    n = q["input"]["frames"]
    required = PUBLIC_CONTEXT.get(f, set())
    if f == "choice" and "windows" in c:
        required = {"windows"}
        wins = c["windows"]
        end = 0
        require(type(wins) == list and len(wins) >= 2, "expected distinct observed intervals")
        for lo, hi in wins:
            require(type(lo) == type(hi) == int and end <= lo < hi <= n, "invalid observed interval")
            end = hi
    if f == "pose" and c:
        required = {
            "measurement_frames",
            "projection_left",
            "projection_right",
            "marker_local_xyz",
            "marker_radius_px",
        }
        require(required == set(c), "invalid stereo calibration schema")
        for name, shape in [
            ("projection_left", (3, 4)),
            ("projection_right", (3, 4)),
            ("marker_local_xyz", (4, 3)),
        ]:
            a = np.asarray(c[name])
            require(
                a.shape == shape and a.dtype.kind in "fiu" and np.isfinite(a).all(),
                "invalid stereo calibration",
            )
        require(
            type(c["marker_radius_px"]) in (int, float) and c["marker_radius_px"] > 0, "bad marker radius"
        )
    extra = set()
    if f == "frame" and "shot_cuts" in c:
        extra.add("shot_cuts")
        cuts = c["shot_cuts"]
        require(
            type(cuts) == list
            and all(type(i) == int for i in cuts)
            and all(b - a >= 2 for a, b in zip([0, *cuts], [*cuts, n])),
            "invalid shot boundaries",
        )
    if f in ("choice", "frame") and "native_frames" in c:
        extra.add("native_frames")
        require(c["native_frames"] is True, "native_frames must be true")
    require(
        type(c) == dict and required <= c.keys() <= required | COMMON_CONTEXT | extra,
        "unexpected or missing context field",
    )
    only_public(c)

    def inside(t):
        return type(t) is int and 0 <= t < n

    if "measurement_frames" in c:
        mm = c["measurement_frames"]
        require(
            type(mm) == list and len(mm) >= 1 and all(map(inside, mm)) and mm == sorted(set(mm)),
            "bad measurements",
        )
    if "split_at_frame" in c:
        require(inside(c["split_at_frame"]) and c["split_at_frame"] > 0, "bad view split")
    if f == "point96":
        require(n == 96, "legacy point count")
    if f == "point_track":
        require(n >= 2, "point trajectory too short")
    if f == "frame":
        a, b = c["window"]
        require(inside(a) and type(b) == int and a < b <= n, "bad temporal window")
    if f == "boxes":
        t = c["frames"]
        require(
            len(t) == 8 and t == sorted(set(t)) and all(map(inside, t)) and inside(c["seed_frame"]),
            "bad box frames",
        )
        x, y, X, Y = c["seed_box_xyxy"]
        require(0 <= x < X <= q["input"]["width"] and 0 <= y < Y <= q["input"]["height"], "bad seed box")
    if f == "camera":
        require(
            inside(c["frame_i"]) and inside(c["frame_j"]) and c["frame_i"] != c["frame_j"],
            "bad camera pair",
        )
    if f == "path3d":
        t = c["times"]
        cut = c["split_at_frame"]
        require(
            type(cut) is int
            and cut >= 8
            and n == 2 * cut
            and type(t) is list
            and len(t) == 8
            and t[0] == 0
            and all(type(i) is int and 0 <= i < cut for i in t)
            and all(b - a >= 3 for a, b in zip(t, t[1:])),
            "bad path times",
        )
        require(all(np.shape(c[k]) == (8, 8) for k in ("rig_A", "rig_B")), "bad public calibration")
    if "options" in q:
        require(
            q["options"].keys() == q["options_zh"].keys()
            and all(
                type(v) == str and v.strip() for d in [q["options"], q["options_zh"]] for v in d.values()
            ),
            "bad options",
        )


class Selected(Suite):
    """Reuse the upstream exporter, form, evaluation and aggregation on the selected set."""

    def __init__(self):
        self.base = BASE
        self.integrity = loads((BASE / "integrity.json").read_text())
        require(set(self.integrity) == set(MANIFESTS), "unexpected manifest inventory")
        for rel in MANIFESTS:
            require(digest(BASE / rel) == self.integrity[rel], f"manifest changed: {rel}")
        self.items = by_id(lines(BASE / "items.jsonl"))
        self.keys = by_id(lines(BASE / "host/key.jsonl"))
        self.reconstruction = by_id(loads((BASE / "host/reconstruction.json").read_text()))
        self.labels = by_id(loads((BASE / "host/labels.json").read_text()))
        self.selection = loads((BASE / "host/selection.json").read_text())
        allow = set(self.selection["keep"])
        require(len(allow) == len(self.selection["keep"]) == len(self.labels) > 0, "invalid allowlist")
        require(
            self.items.keys() == self.keys.keys() and not self.reconstruction.keys() & self.items.keys(),
            "key inventory",
        )
        require(self.labels.keys() == self.items.keys() | self.reconstruction.keys(), "invalid inventory")
        require({r["label"] for r in self.labels.values()} == allow, "selection mismatch")
        for q in self.items.values():
            validate_context(q)

    def clip(self, q):
        m = q["input"]
        require(
            m["clip"] == m["sha256"] + ".mp4"
            and len(m["sha256"]) == 64
            and all(c in "0123456789abcdef" for c in m["sha256"]),
            "invalid video name",
        )
        p = BASE / "clips" / m["clip"]
        require(p.is_file(), "Missing video. Use python fetch.py full, skeleton, or reconstruction.")
        require(digest(p) == m["sha256"], "input checksum mismatch")
        return p


class Bank:
    def __init__(self):
        self.s = Selected()
        self.index = {r["label"]: r for r in self.s.labels.values()}
        self.opaque = {r["id"]: r["label"] for r in self.index.values()}
        self.tasks = self.labels("questions")
        self.mesh = self.labels("reconstruction")

    def label(self, k):
        require(type(k) == str, "expected an item label or ID")
        lab = self.opaque.get(k, k)
        require(lab in self.index, "unknown or unselected item")
        return lab

    def labels(self, scope="questions", ids=None):
        require(scope in SCOPES, "unknown selection")

        def belongs(lab):
            meta = self.index[lab]
            level = meta["level"]
            if scope == "all":
                return True
            if scope == "questions":
                return level != "reconstruction"
            if scope == "points":
                return level == "basic" and lab.startswith("B")
            if scope == "controlled":
                return level == "basic" and not lab.startswith("B")
            if scope == "tracking":
                return self.s.items.get(meta["id"], {}).get("format") == "boxes"
            return level == scope

        chosen = list(self.index) if ids is None else [self.label(i) for i in ids]
        if ids is not None:
            require(
                chosen and len(set(chosen)) == len(chosen) and all(map(belongs, chosen)),
                "duplicate or out-of-scope selection",
            )
        return [k for k in chosen if belongs(k)]

    def get(self, key):
        u = self.index[self.label(key)]["id"]
        return self.s.items[u] if u in self.s.items else self.s.reconstruction[u]

    def pack(self, key, folder, *, lang="en", mode="video", sample=None, policy="query"):
        lab = self.label(key)
        u = self.index[lab]["id"]
        d = Path(folder)
        require(mode in ("video", "frames", "text"), "unknown input mode")
        require(mode == "frames" or (sample is None and policy == "query"), "sampling is for frame export")
        meta = self.s.export(u, d, mode=mode, lang=lang, sample=sample, policy=policy)
        q = loads((d / "question.json").read_text())
        expected = (
            {"question.json"}
            if mode == "text"
            else {"question.json", "frames" if mode == "frames" else "input.mp4"}
        )
        if lab in self.mesh:
            expected.add("calibration.npz")
        require({p.name for p in d.iterdir()} == expected, "unexpected packet content")
        only_public(q)
        if mode == "video":
            require(digest(d / "input.mp4") == self.get(lab)["input"]["sha256"], "packet mismatch")
        elif mode == "frames":
            require(len(list((d / "frames").glob("*.png"))) == meta["count"], "incomplete packet")
        return dict(id=u, **meta)

    def predictions(self, path, scope="questions", ids=None):
        p = Path(path)
        require(
            p.is_file() and not p.is_symlink() and p.stat().st_size <= 8 * 1024**2,
            "invalid submission file",
        )
        selected = set(self.labels(scope, ids))
        out = {}
        for r in lines(p):
            require(type(r) == dict and set(r) == {"id", "answer"}, "use id and answer only")
            lab = self.label(r["id"])
            uid = self.index[lab]["id"]
            require(
                lab in selected and lab not in self.mesh and uid not in out,
                "unexpected or duplicate prediction",
            )
            out[uid] = r["answer"]
        return out

    def score(self, answers, scope="questions", ids=None):
        chosen = self.labels(scope, ids)
        require(
            chosen and not set(chosen) & set(self.mesh),
            "empty question selection or mesh in question scoring",
        )
        allowed = {self.index[lab]["id"] for lab in chosen}
        require(set(answers) <= allowed, "out-of-scope prediction")
        subset = copy.copy(self.s)
        subset.items = {self.index[k]["id"]: self.get(k) for k in chosen}
        raw = subset.score(answers)
        rows = raw["results"]
        for r in rows:
            lab = self.opaque[r["id"]]
            r.update(label=lab, cue=self.index[lab]["cue"], task_id=self.index[lab]["type"])

        def byfmt(batch):
            return {
                f: summarize([r for r in batch if r["format"] == f])
                for f in sorted({r["format"] for r in batch})
            }

        out = dict(
            scope=scope,
            n=len(rows),
            status=raw["counts"],
            bank_sha256=raw["bank_sha256"],
            by_format=raw["groups"],
            by_level=raw["by_level"],
            by_motion_cue={
                k: byfmt([r for r in rows if r["cue"] == k]) for k in sorted({r["cue"] for r in rows})
            },
            by_task_id={
                k: byfmt([r for r in rows if r["task_id"] == k])
                for k in sorted({r["task_id"] for r in rows})
            },
            detailed_scene_macro=macro_report([r for r in rows if r["level"] == "detailed"]),
        )
        mid = [r for r in rows if r["level"] == "intermediate"]
        if mid:
            grouped = defaultdict(list)
            for r in mid:
                grouped[self.index[r["label"]]["group"]].append(r)

            def correct(r):
                return r.get("metrics", {}).get("exact", 0)

            by = {}
            for group, batch in sorted(grouped.items()):
                require(1 <= len(batch) <= 4, "invalid intermediate group")
                n = sum(map(correct, batch))
                comparable = len(batch) == 4 and all(
                    self.s.prompt(batch[0]["id"], lang) == self.s.prompt(row["id"], lang)
                    for lang in ("en", "zh")
                    for row in batch[1:]
                )
                by[group] = dict(
                    n=len(batch),
                    valid=sum(r["status"] == "ok" for r in batch),
                    correct=n,
                    matching_quartet=comparable,
                    all_four=int(n == 4) if comparable else None,
                )
            complete = [r["all_four"] for r in by.values() if r["all_four"] is not None]
            out["intermediate"] = dict(
                n=len(mid),
                groups=len(grouped),
                complete_groups=len(complete),
                accuracy=sum(map(correct, mid)) / len(mid),
                valid_rate=sum(r["status"] == "ok" for r in mid) / len(mid),
                all_four=statistics.mean(complete) if complete else None,
                by_group=by,
            )
        # A scene question has up to four assigned videos. One vote per question.
        # Preserve the per-video tables so both denominators remain auditable.
        families = defaultdict(list)
        for row in rows:
            group = self.index[row["label"]].get("group", "")
            family = group[5:] if group.startswith("take-") else row["label"]
            families[family].append(row)
        reduced = []
        quartets = {}
        for lab, batch in families.items():
            scene_group = self.index[batch[0]["label"]].get("group", "").startswith("take-")
            if not scene_group:
                require(len(batch) == 1, "non-unique question")
                reduced.append(batch[0])
                continue
            require(
                all(x["format"] == "choice" for x in batch) and len(batch) <= 4, "invalid scene quartet"
            )
            for lang in ["zh", "en"]:
                ref = self.s.prompt(batch[0]["id"], lang)
                require(
                    all(self.s.prompt(x["id"], lang) == ref for x in batch),
                    "scene quartet has different prompts",
                )
            if len(batch) == 4:
                require(
                    set(self.s.keys[x["id"]]["key"] for x in batch) == set("ABCD"),
                    "unbalanced scene quartet",
                )
            n = sum(x.get("metrics", {}).get("exact", 0) for x in batch)
            valid = sum(x["status"] == "ok" for x in batch)
            states = {x["status"] for x in batch}
            score = n / len(batch)
            quartets[lab] = dict(
                n=len(batch),
                valid=valid,
                correct=n,
                assigned_accuracy=score,
                all_four=int(n == 4) if len(batch) == 4 else None,
            )
            collapsed = dict(
                batch[0],
                status=next(iter(states)) if len(states) == 1 else "partial",
                metrics={"exact": score},
            )
            if valid == 0:
                collapsed.pop("metrics")
            reduced.append(collapsed)
        if quartets:
            full = [q for q in quartets.values() if q["all_four"] is not None]
            out["scene_quartets"] = dict(
                groups=len(quartets),
                complete_groups=len(full),
                assigned=sum(t["n"] for t in quartets.values()),
                accuracy=statistics.mean(t["assigned_accuracy"] for t in quartets.values()),
                all_four=statistics.mean(t["all_four"] for t in full) if full else None,
                by_group=quartets,
            )
        out["questions"] = len(reduced)

        def grouping(field):
            return {
                k: byfmt([r for r in reduced if r[field] == k]) for k in sorted({r[field] for r in reduced})
            }

        out["by_trial"] = {
            k: out[k]
            for k in ("by_format", "by_level", "by_motion_cue", "by_task_id", "detailed_scene_macro")
        }
        out["by_format"] = byfmt(reduced)
        out["by_level"] = grouping("level")
        out["by_motion_cue"] = grouping("cue")
        out["by_task_id"] = grouping("task_id")
        out["detailed_scene_macro"] = macro_report([x for x in reduced if x["level"] == "detailed"])
        if all(
            r["format"]
            in (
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
            for r in reduced
        ):
            out["exact_question_macro"] = statistics.mean(
                r.get("metrics", {}).get("exact", 0) for r in reduced
            )
            out["exact_trial_micro"] = statistics.mean(r.get("metrics", {}).get("exact", 0) for r in rows)
        out["results"] = rows
        return out

    def score_world(self, scene, path):
        k = self.label(scene)
        require(k in self.mesh, "unselected mesh")
        return {
            f: v
            for f, v in score_world(self.s, self.index[k]["id"], Path(path)).items()
            if f in MESH_FIELDS
        }

    def worlds(self, folder, ids=None):
        chosen = self.labels("reconstruction", ids)
        p = Path(folder)
        require(chosen and p.is_dir() and not p.is_symlink(), "empty mesh selection or invalid folder")
        files = {}
        for f in p.glob("*.npz"):
            lab = self.label(f.stem)
            require(lab in chosen and lab not in files, "unexpected or duplicate mesh")
            files[lab] = f
        rows = {k: self.score_world(k, files[k]) for k in chosen if k in files}
        counts = {f: sum(r[f] is not None for r in rows.values()) for f in MESH_FIELDS}
        out = dict(
            assigned=len(chosen),
            submitted=len(rows),
            missing=sorted(set(chosen) - rows.keys()),
            valid_scenes=counts,
            by_scene=rows,
        )
        if len(rows) == len(chosen):
            out["macro"] = {
                f: statistics.fmean(r[f] for r in rows.values() if r[f] is not None) if counts[f] else None
                for f in MESH_FIELDS
            }
        return out

    def audit(self, decode=False, jobs=2, scope="demo"):
        groups = {
            "demo": ["B28"],
            "skeleton": (ROOT.parent / "skeleton.txt").read_text().split(),
            "questions": self.tasks,
            "reconstruction": self.mesh,
            "all": list(self.index),
        }
        chosen = groups[scope]
        require(
            len(chosen) == len(set(chosen)) > 0 and set(chosen) <= set(self.index), "unexpected assignment"
        )
        labs = [k for k in chosen if k in self.tasks]
        meshes = [k for k in chosen if k in self.mesh]

        def source(lab):
            q = self.get(lab)
            return self.s.clip(q), q["input"]

        unique = {self.get(k)["input"]["sha256"]: k for k in chosen}
        expected_pixel = {}
        for label, m in self.index.items():
            receipt = self.s.selection["items"][label]
            sha = self.get(label)["input"]["sha256"]
            require(sha == receipt["input_sha256"], "source digest mismatch")
            value = receipt["pixels_sha256"]
            require(expected_pixel.setdefault(sha, value) == value, "shared-video pixel mismatch")
            if m["id"] in self.s.keys:
                require(self.s.keys[m["id"]]["pixels_sha256"] == value, "key pixel mismatch")
        for lab in meshes:
            q = self.get(lab)
            u = q["id"]
            cf = BASE / "reconstruction" / (u + ".npz")
            require(digest(cf) == q["calibration_sha256"], "mesh calibration mismatch")
            target = BASE / "host" / "geometry" / (u + ".npz")
            require(digest(target) == q["target_sha256"], "mesh reference mismatch")
            frames = q["frames"]
            require(
                len(frames) == 8
                and frames == sorted(set(frames))
                and frames[0] == 0
                and frames[-1] == q["input"]["frames"] - 1,
                "unexpected mesh sample times",
            )
            with np.load(cf, allow_pickle=False) as z:
                require(
                    set(z.files) == {"frames", "focal", "near", "camera"}
                    and list(z["frames"]) == q["frames"],
                    "unexpected public calibration",
                )
                require(z["camera"].shape == (q["input"]["frames"], 4, 4), "unexpected input-view count")

        def check(k):
            p, m = source(unique[k])
            if not decode:
                return 0
            n = 0
            pixel = hashlib.sha256()
            for frame in raw_video(p, m):
                n += 1
                if k in unique:
                    pixel.update(cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY))
                # New M and Q camera replacements must be noise observations.
                if k in unique and unique[k].startswith(("M", "Q", "3D-")):
                    require(
                        np.array_equal(frame[:, :, 0], frame[:, :, 1])
                        and np.array_equal(frame[:, :, 1], frame[:, :, 2]),
                        "unexpected colour in noise observation " + unique[k],
                    )
            if k in unique:
                require(pixel.hexdigest() == expected_pixel[k], "decoded pixel mismatch " + unique[k])
            return n

        require(jobs >= 1, "invalid worker count")
        with ThreadPoolExecutor(jobs) as pool:
            frames = sum(pool.map(check, unique))
        if labs:
            keys = {self.index[k]["id"]: self.s.keys[self.index[k]["id"]]["key"] for k in labs}
            oracle = self.score(keys, ids=labs)
            require(oracle["status"] == {"ok": len(labs)}, "invalid reference answer")
            for group in oracle["by_format"].values():
                require(
                    all(abs(v - 1) < 1e-6 for v in group["credit_all_items"].values()),
                    "reference score below 1",
                )
            require(self.score({}, ids=labs)["status"] == {"missing": len(labs)}, "bad missing denominator")
        tested = set()
        for lab in chosen:
            item = self.get(lab)
            k = (self.index[lab]["level"], item.get("format", "mesh"))
            for lang in ["en", "zh"]:
                if lab not in self.mesh:
                    only_public(self.s.prompt(item["id"], lang))
            if k in tested:
                continue
            tested.add(k)
            with TemporaryDirectory() as td:
                self.pack(lab, Path(td) / "packet")
        return dict(
            passed=True,
            scope=scope,
            items=len(chosen),
            core=len(labs),
            reconstruction=len(meshes),
            reconstruction_targets_verified=len(meshes),
            input_clips=len(unique),
            exported_types=len(tested),
            pixel_hashes_verified=len(unique) if decode else None,
            decoded_frames=frames if decode else None,
        )


def cli():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(required=True, dest="op")

    def select(a, scopes, default):
        a.add_argument("--scope", choices=scopes, default=default)
        g = a.add_mutually_exclusive_group()
        g.add_argument(
            "--ids", nargs="+", help="Explicit scoring/list subset, by canonical label or opaque ID"
        )
        g.add_argument("--ids-file", type=Path, help="One label or opaque ID per line")

    a = sub.add_parser("list", help="Host-only selected inventory")
    select(a, SCOPES, "questions")
    a = sub.add_parser("export", help="One blind question in a fresh directory")
    a.add_argument("label")
    a.add_argument("directory", type=Path)
    a.add_argument("--lang", choices=["en", "zh"], default="en")
    a.add_argument("--mode", choices=["video", "frames", "text"], default="video")
    a.add_argument(
        "--frames",
        type=lambda v: v if v == "auto" else int(v),
        help="Count or auto with --policy timed. Omit for full rate.",
    )
    a.add_argument("--policy", choices=["uniform", "query", "paired", "timed"], default="query")
    a = sub.add_parser("score", help="Score JSONL over an assigned set, counting missing answers")
    a.add_argument("submission", type=Path)
    select(a, SCOPES[:-2], "questions")
    a = sub.add_parser("world", help="Score one reconstruction from a numeric NPZ file")
    a.add_argument("label")
    a.add_argument("submission", type=Path)
    a = sub.add_parser("worlds", help="Score one NPZ per assigned scene and list missing meshes")
    a.add_argument("directory", type=Path)
    select(a, ["reconstruction"], "reconstruction")
    a = sub.add_parser("check", help="Manifest, packet, denominator and reference checks")
    a.add_argument(
        "--scope", choices=("demo", "skeleton", "questions", "reconstruction", "all"), default="demo"
    )
    a.add_argument("--decode", action="store_true")
    a.add_argument("--jobs", type=int, default=2)
    opts = p.parse_args()
    bank = Bank()
    if getattr(opts, "ids_file", None) is not None:
        opts.ids = [
            v.strip() for v in opts.ids_file.read_text(encoding="utf-8-sig").splitlines() if v.strip()
        ]
    if opts.op == "list":
        return [
            dict(
                label=k,
                id=bank.index[k]["id"],
                level=bank.index[k]["level"],
                type=bank.index[k]["type"],
                cue=bank.index[k]["cue"],
                format=bank.get(k).get("format", "mesh"),
                **{f: bank.get(k)["input"][f] for f in ("frames", "fps", "width", "height")},
            )
            for k in bank.labels(opts.scope, opts.ids)
        ]
    if opts.op == "export":
        return bank.pack(
            opts.label,
            opts.directory,
            lang=opts.lang,
            mode=opts.mode,
            sample=opts.frames,
            policy=opts.policy,
        )
    if opts.op == "score":
        return bank.score(bank.predictions(opts.submission, opts.scope, opts.ids), opts.scope, opts.ids)
    if opts.op == "world":
        return bank.score_world(opts.label, opts.submission)
    if opts.op == "worlds":
        return bank.worlds(opts.directory, opts.ids)
    if opts.op == "check":
        return bank.audit(opts.decode, opts.jobs, opts.scope)
    raise ValueError("unknown command")


if __name__ == "__main__":
    try:
        print(json.dumps(cli(), ensure_ascii=False, allow_nan=False, indent=2))
    except (ValueError, KeyError, OSError) as ex:
        sys.exit(str(ex))
