"""Recompute the v50 results from complete, anonymous, final-answer records."""
from __future__ import annotations

import argparse
import csv
import json
import sys
from collections import defaultdict
from pathlib import Path
from statistics import fmean

import motion as m

DATA = Path(__file__).resolve().parent / "scores" / "v50"
PANELS = {
    "overall": ("all", ("primary",)),
    "skeleton": ("skeleton", ("primary",)),
    "background": ("small-paired", ("fixed", "primary")),
    "camera": ("camera", ("primary", "rgb")),
    "qa": ("captions", ("qa",)),
    "qa_dynamic": ("captions", ("qa",)),
    "qa_sparse": ("captions", ("qa",)),
}
TIERS = ("basic", "cartoon", "detailed")
ARMS = {"primary": "all", "rgb": "camera", "fixed": "small-paired", "qa": "captions"}


def tier(q):
    if q["track"] == "scene" or (q["track"] == "meme" and q["scene"] in ("MX01", "MX10")):
        return "detailed"
    return "cartoon" if q["track"] == "cartoon" else "basic"


def grade(d):
    label, answer = d["id"], d["answer"]
    if d["arm"] == "qa":
        # Re-run the recorded evidence checks. A judge never sees a model name or a frame.
        return m.caption_score(label, answer, json.dumps({"evidence": d["evidence"]}))
    return m.objective(label, answer, truncated=d.get("truncated", False))


def load(path):
    active = defaultdict(dict)
    keys = m.index_packets()
    pools = {k: set(m.selection(part)) for k, part in ARMS.items()}
    labels = set()
    with path.open(encoding="utf8") as stream:
        for line in stream:
            d = m.loads(line)
            arm, lab, r, k = d["arm"], d["model"], d["round"], d["id"]
            m.require(type(r) is int and r > 0 and k in pools[arm], "Invalid trial")
            key = (lab, arm, r)
            m.require(k not in active[key], "Repeated trial")
            m.require(d["packet"] == keys[k, "primary" if arm == "qa" else arm], "Wrong stimulus")
            if arm == "qa":
                m.require(d["judge"] != lab, "Self scoring")
            score = grade(d)
            m.require(score["valid"] == d["valid"], "Answer validity mismatch")
            blank = d.get("empty", False)
            truncated = d.get("truncated", False)
            m.require(type(blank) is bool and type(truncated) is bool and type(d["valid"]) is bool,
                      "Invalid status flags")
            m.require(not blank or (not score["valid"] and not d["answer"]), "Invalid empty flag")
            active[key][k] = dict(score, answer=d["answer"], empty=blank, truncated=truncated)
            labels.add(lab)
    for (lab, arm, r), values in active.items():
        # Diagnostic arms are paired with the first primary pass only.
        m.require(set(values) == pools[arm], "Incomplete condition")
        if arm != "primary":
            m.require(r == 1, "Unexpected matched repetition")
        if arm in ("rgb", "fixed") or r > 1:
            m.require((lab, "primary", max(1, r - 1)) in active, "Missing paired condition")
    return active, sorted(labels)


def load_published(base=DATA):
    """Attach the independently verified native run to the two primary panels."""
    from native_records import ROUTE, evaluate, records

    active, models = load(base / "answers.jsonl")
    m.require(ROUTE not in models, "Native run duplicated in frame results")
    active[ROUTE, "primary", 1] = evaluate(records(base / "native"))
    return active, sorted([*models, ROUTE])


def mean_rows(passes, labels):
    return {
        k: {
            "credit": fmean(p[k]["credit"] for p in passes),
            "valid": all(p[k]["valid"] for p in passes),
        }
        for k in labels
    }


def total(rows, labels):
    return 100 * m.aggregate({k: rows[k] for k in labels}, labels)["score"]


def summary(active, labs):
    panels = {}
    for panel, (part, arms) in PANELS.items():
        labels = m.selection(part)
        if panel.startswith("qa_"):
            signal = panel.removeprefix("qa_")
            labels = [k for k in labels if m.variant(m.TASKS[k], "primary") == signal]
        group_count = len({m.TASKS[k]["group"] for k in labels})
        entries = []
        for lab in labs:
            if any((lab, arm, 1) not in active for arm in arms):
                continue
            # Include every complete repetition for the main evaluation.
            # Diagnostics always use the same first-pass requests on both sides.
            sets = []
            r = 1
            for arm in arms:
                p = []
                while (lab, arm, r) in active:
                    if not set(labels).issubset(active[lab, arm, r]):
                        break
                    p.append(active[lab, arm, r])
                    if len(arms) > 1:
                        break
                    r += 1
                sets.append(p)
            if any(not p for p in sets):
                continue
            rows = [mean_rows(p, labels) for p in sets]
            scores = [total(s, labels) for s in rows]
            invalid = sum(not v[k]["valid"] for p in sets for v in p for k in labels)
            entry = dict(model=lab, rounds=len(sets[0]), invalid=invalid)
            if len(arms) > 1:
                entry.update(first=scores[0], second=scores[1], delta=scores[1] - scores[0])
            else:
                entry.update(score=scores[0])
                if part == "captions":
                    facts = ("subject", "motion", "change")
                    for fact in facts:
                        entry[fact] = 100 * fmean(sets[0][0][k]["metrics"][fact] for k in labels)
                else:
                    for name in TIERS:
                        ids = [k for k in labels if tier(m.TASKS[k]) == name]
                        entry[name] = total(rows[0], ids)
            entry["items"] = {k: [round(100 * s[k]["credit"], 5) for s in rows] for k in labels}
            if part == "captions":
                entry["examples"] = {k: sets[0][0][k]["answer"] for k in labels}
                entry["evidence"] = {k: sets[0][0][k]["quotes"] for k in labels}
            entries.append(entry)
        order = "first" if len(arms) > 1 else "score"
        entries.sort(key=lambda e: (-e[order], e["model"]))
        panels[panel] = dict(rows=entries, groups=group_count, inputs=len(labels))
    return panels


def export(report, stream):
    out = csv.writer(stream, lineterminator="\n")
    out.writerow(["study", "model", "rounds", "groups", "inputs_per_arm", "invalid",
                  "overall", "basic", "cartoon", "detailed", "fixed", "dynamic", "noise", "rgb",
                  "second_minus_first_pp", "subject", "motion", "change"])
    for panel, data in report.items():
        for rec in data["rows"]:
            def val(k):
                return f"{rec[k]:.6f}" if k in rec else ""

            pair = [val("first"), val("second")]
            out.writerow([panel, rec["model"], rec["rounds"], data["groups"], data["inputs"],
                          rec["invalid"], val("score"), *map(val, TIERS),
                          *(pair if panel == "background" else ["", ""]),
                          *(pair if panel == "camera" else ["", ""]), val("delta"),
                          val("subject"), val("motion"), val("change")])


def breakdown(active, labs, stream):
    """Slice the primary results without changing the unit of aggregation."""
    out = csv.writer(stream, lineterminator="\n")
    out.writerow(["model", "dimension", "subset", "rounds", "groups", "inputs_per_round",
                  "score", "invalid", "empty", "length_limit"])
    primary = m.selection("all")
    buckets = defaultdict(list)
    grouped = defaultdict(set)
    for k in primary:
        q = m.TASKS[k]
        for dimension, name in (
            ("tier", tier(q)), ("cue", q["category"]), ("response", q["format"]),
            ("scene", q["scene"]), ("signal", m.variant(q, "primary")),
        ):
            buckets[dimension, name].append(k)
            grouped[dimension, q["group"]].add(name)
    m.require(all(len(v) == 1 for v in grouped.values()), "Split a scoring group")
    for lab in sorted(labs):
        passes = [active[tag] for tag in sorted(active) if tag[:2] == (lab, "primary")]
        if not passes:
            continue
        averages = mean_rows(passes, primary)
        for (dim, name), ids in sorted(buckets.items()):
            values = [p[k] for p in passes for k in ids]
            invalid = sum(not row["valid"] for row in values)
            blank = sum(row.get("empty", False) for row in values)
            truncated = sum(row.get("truncated", False) for row in values)
            groups = len({m.TASKS[k]["group"] for k in ids})
            out.writerow([lab, dim, name, len(passes), groups, len(ids),
                          f"{total(averages, ids):.6f}", invalid, blank, truncated])


def syntax_audit(active, stream):
    """Sensitivity to equivalent numeric serializations, keeping scalar extraction fixed."""
    out = csv.writer(stream, lineterminator="\n")
    out.writerow(["model", "condition", "round", "judged", "extra_valid", "extra_nonzero",
                  "before", "after", "change_pp"])
    for (model, arm, rep), scores in sorted(active.items()):
        if arm == "qa":
            continue
        ids = m.selection(ARMS[arm])
        original = dict(scores)
        recovered = positive = 0
        for k in ids:
            if m.TASKS[k]["format"] not in m.NUMERIC or not scores[k]["valid"]:
                continue
            old = m.objective(k, scores[k]["answer"], strict=True,
                              truncated=scores[k].get("truncated", False))
            if old["valid"]:
                m.require(old["credit"] == scores[k]["credit"], "Valid answer changed")
            else:
                recovered += 1
                positive += int(scores[k]["credit"] > 0)
                original[k] = old
        before, after = total(original, ids), total(scores, ids)
        out.writerow([model, arm, rep, len(ids), recovered, positive,
                      f"{before:.6f}", f"{after:.6f}", f"{after - before:.6f}"])



if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("answers", type=Path, nargs="?", default=DATA / "answers.jsonl")
    output = parser.add_mutually_exclusive_group()
    output.add_argument("--syntax-audit", action="store_true", help="Score effect of numeric presentation")
    output.add_argument("--breakdown", action="store_true", help="Primary scores by cue, scene and format")
    parser.add_argument("--frames-only", action="store_true", help="Exclude the published native video row")
    args = parser.parse_args()
    if args.answers.resolve() == (DATA / "answers.jsonl").resolve() and not args.frames_only:
        active, models = load_published()
    else:
        active, models = load(args.answers)
    if args.syntax_audit:
        syntax_audit(active, sys.stdout)
    elif args.breakdown:
        breakdown(active, models, sys.stdout)
    else:
        export(summary(active, models), sys.stdout)
