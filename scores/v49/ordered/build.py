"""Reproduce the ordered full-set tables using only the public credit files."""

import argparse
import csv
import json
import sys
from collections import Counter, defaultdict
from math import isclose
from pathlib import Path
from statistics import fmean

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
if __package__:
    from ..tracking.verify_rows import audit
    from ..verify import TIERS, check, read_csv, verify
else:
    sys.path.insert(0, str(ROOT))
    from tracking.verify_rows import audit
    from verify import TIERS, check, read_csv, verify

MODELS = {
    "astra": ("GPT-6.3 Astra", "Codex CLI", "high"),
    "opus56": ("Claude Opus 5.6", "Claude Code", "high"),
    "sol": ("GPT-6.2 Sol", "Codex CLI", "high"),
    "opus55": ("Claude Opus 5.5", "Claude Code", "high"),
    "neon": ("Gemini 4 Neon", "API", "xhigh"),
}
STRUCTURED = {
    "boxes": ("mIoU", 28),
    "camera": ("pose_5deg_0p10", 26),
    "frame": ("within_125ms", 13),
    "path3d": ("PCK_2pct", 6),
    "pose": ("pose_5deg_0p10", 4),
    "point_track": ("visible_point_6px", 2),
    "se2": ("within_quarter_cell_5deg", 2),
    "translation2": ("within_quarter_cell", 2),
}
AXES = [("exact", "exact", 172)] + [(tier, "exact", size) for tier, size in TIERS.items()]
AXES.extend([("boxes", key, 28) for key in ("mIoU", "occlusion_F1", "reacquisition_mIoU")])
AXES.extend([(fmt, key, n) for fmt, (key, n) in list(STRUCTURED.items())[1:]])
COLS = ["exact_172", "basic_82", "cartoon_40", "detailed_50"] + [
    f"{fmt}_{metric}" for fmt, metric, n in AXES[4:]
]


def equal(a, b):
    check(isclose(a, b, abs_tol=1e-12), "Mismatched ordered credits")


def fetch(slug, index):
    path = ROOT / (slug + ".csv")
    verified = verify(path)
    reference = json.loads(path.with_suffix(".json").read_text(encoding="utf8"))
    n = reference["runs"] // 4
    alternative = ROOT / "tracking" / path.name
    audited = audit(alternative)
    tracks = {}
    for row in read_csv(alternative):
        if row["arm"] == "ordered":
            k = (int(row["repetition"]), row["label"], row["metric"])
            check(k not in tracks, "Repeated tracking credit")
            tracks[k] = (float(row["strict_credit"]), float(row["row_credit"]))
    base = {}
    for row in read_csv(path):
        if row["arm"] == "ordered":
            k = (int(row["repetition"]), row["label"], row["metric"])
            base.setdefault(k, {})[row["rule"]] = float(row["credit"])
    groups = defaultdict(list)
    for k, credits in base.items():
        rep, trial, metric = k
        info = index[trial]
        v, strict = credits["matched"], credits["strict"]
        if metric != "exact":
            equal(v, strict)

        if info["format"] in ("boxes", "point_track"):
            original, v = tracks.pop(k)
            equal(original, strict)
        check(0 <= v <= 1, "Bad tracking credit")
        groups[info["question"], metric].append((rep, v, strict))
    check(not tracks and len(groups) == 453, "Incomplete metric table")
    scores = {}
    take_counts = Counter(entry["question"] for entry in index.values())
    for key, cells in groups.items():
        by_rep = Counter(row[0] for row in cells)
        check(set(by_rep) == set(range(1, n + 1)), "Incomplete run")
        check(set(by_rep.values()) == {take_counts[key[0]]}, "Incorrect take count")
        scores[key] = {
            "runs": [fmean(x[1] for x in cells if x[0] == i) for i in range(1, n + 1)],
            "strict_runs": [fmean(x[2] for x in cells if x[0] == i) for i in range(1, n + 1)],
        }
    for rule, slot in [("matched", "runs"), ("strict", "strict_runs")]:
        values = [fmean(v[slot]) for (qid, m), v in scores.items() if m == "exact"]
        equal(fmean(values), verified[rule]["scores"][0])
        for fmt, metric, _ in AXES[4:]:
            value = fmean(fmean(v[slot]) for (qid, m), v in scores.items()
                          if m == metric and index[qid]["format"] == fmt)
            expected = reference[rule]["ordered"]["credit_by_format"][fmt][metric]
            if rule == "matched" and fmt in audited:
                expected = audited[fmt]["ordered"]["grades"][metric][1]
            equal(value, expected)
    return n, scores


def collect():
    index = {r["trial"]: r for r in read_csv(ROOT.parents[1] / "INDEX.csv") if r["format"] != "mesh"}
    counts = Counter(r["question"] for r in index.values())
    check(Counter(counts.values()) == {1: 245, 4: 10}, "Question inventory mismatch")
    data = {slug: fetch(slug, index) for slug in MODELS}
    common = min(n for n, _ in data.values())
    primary = {}
    for q in counts:
        fmt = index[q]["format"]
        primary[q] = STRUCTURED.get(fmt, ("exact", 0))[0]
    order = {g: i for i, g in enumerate([*TIERS, *STRUCTURED])}

    def group(q):
        return index[q]["tier"] if primary[q] == "exact" else index[q]["format"]

    questions = sorted(counts, key=lambda q: (order[group(q)], q))
    metrics = list(next(iter(data.values()))[1])
    check(all(set(s) == set(metrics) for n, s in data.values()), "Inconsistent metric names")
    comparisons = []
    for q, m in sorted(metrics, key=lambda k: (k[1] != primary[k[0]], order[group(k[0])], k[1], k[0])):
        fields = ("tier", "format", "scene", "skeleton", "prompt_zh", "prompt_en")
        record = {key: index[q][key] for key in fields}
        record.update(question=q, metric=m, takes=counts[q], primary=m == primary[q],
                      values={slug: s[q, m] for slug, (_, s) in data.items()})
        comparisons.append(record)
    check([x["question"] for x in comparisons if x["primary"]] == questions, "Bad primary order")
    check(len({(x["question"], x["metric"]) for x in comparisons}) == 453, "Bad detail grid")
    groups = []
    for category, metric, target in AXES:
        block = [k for k, c in enumerate(comparisons)
                 if c["metric"] == metric and (category == "exact" or group(c["question"]) == category)]
        check(len(block) == target, f"Unexpected size for {category} {metric}")
        check(block == list(range(block[0], block[-1] + 1)), "Unexpected row order")
        groups.append(block)
    summary = {}
    for slug, (n, _) in data.items():
        def calc(rule, limit, model=slug):
            return [fmean(fmean(comparisons[i]["values"][model][rule][:limit]) for i in g) for g in groups]

        summary[slug] = dict(rounds=n, model=MODELS[slug][0], client=MODELS[slug][1], effort=MODELS[slug][2],
                             all=calc("runs", n), common=calc("runs", common),
                             strict=calc("strict_runs", n), strict_common=calc("strict_runs", common))
        for slot, limit in (("all", n), ("common", common)):
            reference = verify(ROOT / (slug + ".csv"), rounds=limit)["matched"]
            for i, group_name in enumerate(TIERS, 1):
                equal(summary[slug][slot][i], reference["tiers"][group_name]["scores"][0])
    return dict(models=summary, groups=groups, common=common, comparisons=comparisons)


def export(out):
    result = collect()
    models = result["models"]
    ranking = sorted(models, key=lambda k: -models[k]["all"][0])
    out.mkdir(parents=True, exist_ok=True)
    with (out / "summary.csv").open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["model", "client", "effort", "rounds", *COLS])
        for k in ranking:
            row = models[k]
            w.writerow([row[p] for p in ("model", "client", "effort", "rounds")] + row["all"])
    with (out / "questions.csv").open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        fields = ["question", "tier", "scene", "format", "metric", "takes", "skeleton"]
        w.writerow([*fields, *[models[k]["model"] for k in ranking], "prompt_en", "prompt_zh", "url"])
        for row in result["comparisons"]:
            if not row["primary"]:
                continue
            prompt = [row["prompt_en"], row["prompt_zh"]]
            check(all(not p.lstrip().startswith(("=", "+", "-", "@")) for p in prompt), "Check CSV quoting")
            w.writerow([*[row[p] for p in fields], *[fmean(row["values"][k]["runs"]) for k in ranking],
                        *prompt, "https://dangxingyu.github.io/noisybench/inventory/#" + row["question"]])
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=HERE)
    args = parser.parse_args()
    export(args.out)
    print("Verified 255 questions, 285 inputs per run and 453 question-metric pairs per model.")
