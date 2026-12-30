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
    from .ordered_check import check_ordered
    from ..overall import TASKS, composite
    from ..tracking.verify_rows import audit
    from ..verify import TIERS, check, read_csv, verify
else:
    sys.path.insert(0, str(ROOT))
    from ordered_check import check_ordered
    from overall import TASKS, composite
    from tracking.verify_rows import audit
    from verify import TIERS, check, read_csv, verify

MODELS = {
    "astra": ("GPT-6.3 Astra", "Codex CLI", "high"),
    "opus56": ("Claude Opus 5.6", "Claude Code", "high"),
    "sol": ("GPT-6.2 Sol", "Codex CLI", "high"),
    "opus55": ("Claude Opus 5.5", "Claude Code", "high"),
    "neon": ("Gemini 4 Neon", "API", "xhigh"),
}
OPEN = {
    "ds1214": ('DeepSeek V4.1 Flash 1214', 'deepseek/deepseek-v4.1-flash-1214', 'fireworks'),
    "g4": ('Gemma 4 31B', 'google/gemma-4-31b-it', 'coreweave/fp4'),
    "glm54": ('GLM-5.4', 'z-ai/glm-5.4', 'z-ai/fp8'),
    "glmf": ('GLM-5.3 Flash', 'z-ai/glm-5.3-flash', 'z-ai/fp8'),
    "k3": ('Kimi K3', 'moonshotai/kimi-k3', 'moonshotai'),
    "k31": ('Kimi K3.1 Pro', 'moonshotai/kimi-k3.1-pro', 'moonshotai/mxfp4'),
    "mini": ('MiniMax M3.1 Flash', 'minimax/minimax-m3.1-flash', 'fireworks'),
    "q4": ('Qwen4 35B A3B', 'qwen/qwen4-35b-a3b', 'coreweave/bf16'),
}
MODELS.update({k: (v[0], "OpenRouter", "high") for k, v in OPEN.items()})
STRUCTURED = {fmt: (keys[0], n) for fmt, (n, keys) in TASKS.items()}
AXES = [("exact", "exact", 172)] + [(tier, "exact", size) for tier, size in TIERS.items()]
AXES.extend((fmt, key, n) for fmt, (n, keys) in TASKS.items() for key in keys)
COLS = ["overall_255", "exact_172", "structured_83", "basic_82", "cartoon_40", "detailed_50"] + [
    f"{fmt}_{metric}" for fmt, metric, n in AXES[4:]
]


def equal(a, b):
    check(isclose(a, b, abs_tol=1e-12), "Mismatched ordered credits")


def fetch(slug, index):
    if slug in OPEN:
        folder = HERE / "openrouter" / slug
        path, alternative = folder / "credits.csv", folder / "tracking.csv"
        verified, audited, reference = check_ordered(folder, index, *OPEN[slug])
        n = 3
    else:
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
    index = {r["trial"]: r for r in read_csv(ROOT.parents[1] / "protocol/v49/INDEX.csv") if r["format"] != "mesh"}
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
        if record["primary"]:
            keys = TASKS[record["format"]][1] if m != "exact" else ("exact",)
            record["credit"] = {
                slug: fmean(fmean(s[q, key]["runs"]) for key in keys)
                for slug, (_, s) in data.items()
            }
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
            means = [fmean(fmean(comparisons[i]["values"][model][rule][:limit]) for i in g) for g in groups]
            by_format = defaultdict(dict)
            for (fmt, metric, _), value in zip(AXES[4:], means[4:], strict=True):
                by_format[fmt][metric] = value
            scores = composite(means[0], by_format)
            return [scores["overall_255"], means[0], scores["structured_83"], *means[1:]]

        summary[slug] = dict(rounds=n, model=MODELS[slug][0], client=MODELS[slug][1], effort=MODELS[slug][2],
                             all=calc("runs", n), common=calc("runs", common),
                             strict=calc("strict_runs", n), strict_common=calc("strict_runs", common))
        equal(summary[slug]["all"][0], fmean(q["credit"][slug] for q in comparisons if q["primary"]))
        for slot, limit in (("all", n), ("common", common)):
            if slug in OPEN:
                tier_values = defaultdict(lambda: defaultdict(list))
                for r in read_csv(HERE / "openrouter" / slug / "credits.csv"):
                    if r["metric"] == "exact" and r["rule"] == "matched" and int(r["repetition"]) <= limit:
                        tier_values[index[r["label"]]["tier"]][r["question"]].append(float(r["credit"]))
                for i, tier in enumerate(TIERS, 1):
                    equal(summary[slug][slot][i + 2], fmean(map(fmean, tier_values[tier].values())))
                continue
            reference = verify(ROOT / (slug + ".csv"), rounds=limit)["matched"]
            for i, group_name in enumerate(TIERS, 1):
                equal(summary[slug][slot][i + 2], reference["tiers"][group_name]["scores"][0])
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
        w.writerow([*fields, *[models[k]["model"] for k in ranking], "prompt_en", "prompt_zh", "url",
                    *[models[k]["model"] + "_overall_credit" for k in ranking]])
        for row in result["comparisons"]:
            if not row["primary"]:
                continue
            prompt = [row["prompt_en"], row["prompt_zh"]]
            check(all(not p.lstrip().startswith(("=", "+", "-", "@")) for p in prompt), "Check CSV quoting")
            w.writerow([*[row[p] for p in fields], *[fmean(row["values"][k]["runs"]) for k in ranking],
                        *prompt, "https://dangxingyu.github.io/noisybench/inventory/#" + row["question"],
                        *[row["credit"][k] for k in ranking]])
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=HERE)
    args = parser.parse_args()
    export(args.out)
    print("Verified 255 questions, 285 inputs per run and 453 question-metric pairs per model.")
