"""Recompute the v49 tables and the matched-pair sensitivity check with Python 3.11+."""

import csv
import json
from collections import Counter, defaultdict
from math import isclose
from pathlib import Path
from statistics import fmean

HERE = Path(__file__).resolve().parent
ARMS = ("ordered", "shuffle", "still", "text")
RULES = ("matched", "strict")
REPS = (1, 2, 3)


def check(ok, message):
    if not ok:
        raise ValueError(message)


def same(a, b):
    check(isclose(a, b, abs_tol=1e-12), "Inconsistent aggregate")


def read_csv(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        yield from csv.DictReader(stream)


def paired(rows):
    """Drop an entire question × run if one take fails the request audit on either side."""
    groups = defaultdict(dict)
    for row in rows:
        if row["metric"] != "exact" or row["arm"] not in ("ordered", "shuffle"):
            continue
        key = (row["question"], row["repetition"])
        groups[key][row["arm"], row["label"]] = row
    check(len(groups) == 516, "Expected 172 questions in each of three runs")
    kept = defaultdict(list)
    n = 0
    for (question, _), group in groups.items():
        labels = {label for _, label in group}
        check(len(labels) in (1, 4) and len(group) == 2 * len(labels), "Missing paired observations")
        if any(row["status"] == "excluded" for row in group.values()):
            continue
        scores = [
            fmean(float(group[arm, label]["credit"]) for label in labels) for arm in ("ordered", "shuffle")
        ]
        kept[question].append(scores)
        n += 1
    check(kept, "No paired observations")
    ordered, shuffle = (fmean(fmean(pair[i] for pair in reps) for reps in kept.values()) for i in (0, 1))
    return {
        "kept": n,
        "questions": len(kept),
        "ordered": ordered,
        "shuffle": shuffle,
        "gap_pp": 100 * (ordered - shuffle),
    }


def verify(path):
    doc = json.loads(path.with_suffix(".json").read_text(encoding="utf8"))
    index = {x["trial"]: x for x in read_csv(HERE.parents[1] / "INDEX.csv") if x["format"] != "mesh"}
    check(len(index) == 285, "Assignment index mismatch")
    all_rows = list(read_csv(path))
    check(len(all_rows) == 11592, "Expected two scoring rules and twelve blocks")
    output = {}
    flags = set()
    for rule in RULES:
        rows = [r for r in all_rows if r["rule"] == rule]
        by_cell = defaultdict(dict)
        for r in rows:
            label = r["label"]
            cell = (r["arm"], int(r["repetition"]), label)
            check(cell[0] in ARMS and cell[1] in REPS, "Unknown condition or run")
            question = index[label]
            check(all(r[k] == question[k] for k in ("question", "format")), "Metadata mismatch")
            credit = float(r["credit"])
            check(0 <= credit <= 1 and (r["status"] == "ok" or credit == 0), "Bad credit")
            check(r["metric"] not in by_cell[cell], "Duplicate row")
            by_cell[cell][r["metric"]] = r
        check(len(by_cell) == 3420 and doc["all_assigned"], "Incomplete grid")
        excluded = set()
        scores = []
        for arm in ARMS:
            ref = doc[rule][arm]
            counts = Counter()
            terms = defaultdict(lambda: defaultdict(list))
            exact = defaultdict(list)
            for cell, data in by_cell.items():
                if cell[0] != arm:
                    continue
                status = {r["status"] for r in data.values()}
                check(len(status) == 1, "Inconsistent response status")
                state = status.pop()
                counts[state] += 1
                if state == "excluded":
                    excluded.add(cell)
                fmt = index[cell[2]]["format"]
                check(set(data) == set(ref["credit_by_format"][fmt]), "Missing metric")
                for metric, row in data.items():
                    key = (row["question"], cell[1])
                    credit = float(row["credit"])
                    terms[fmt, metric][key].append(credit)
                    if metric == "exact":
                        check(credit in (0, 1), "Non-binary exact credit")
                        exact[key].append(credit)
            check(counts == Counter(ref["status"]) and sum(counts.values()) == 855, "Status mismatch")
            for (fmt, metric), groups in terms.items():
                same(fmean(map(fmean, groups.values())), ref["credit_by_format"][fmt][metric])
            check(Counter(map(len, exact.values())) == {1: 486, 4: 30}, "Unexpected take counts")
            scores.append(fmean(map(fmean, exact.values())))
            same(scores[-1], ref["exact_question_macro"])
            same(fmean(x for group in exact.values() for x in group), ref["exact_trial_micro"])
            same(fmean(all(v) for v in exact.values() if len(v) == 4), ref["scene_all_four"])
        check(len(excluded) == doc["excluded_trials"] == 3420 - doc["scored_trials"], "Exclusions")
        check(doc["complete_design"] == (not excluded), "Audit flag mismatch")
        if rule == "strict":
            check(excluded == flags, "Mismatched exclusions by scoring rule")
        flags = excluded
        same(100 * (scores[0] - scores[1]), doc[rule]["ordered_minus_shuffle_pp"])
        output[rule] = {"scores": scores, "paired": paired(rows)}
    return output


if __name__ == "__main__":
    files = sorted(HERE.glob("*.csv"))
    check(files, "Missing scores")
    for file in files:
        for rule, result in verify(file).items():
            values = " ".join(f"{x * 100:5.2f}" for x in result["scores"])
            pair = result["paired"]
            print(
                f"{file.stem:8} {rule:7} {values}   paired gap {pair['gap_pp']:+.2f} pp"
                f"   {pair['kept']}/516 groups   {pair['questions']}/172 questions"
            )
