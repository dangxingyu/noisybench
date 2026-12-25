"""Verify each diagnostic row against its fixed-denominator strict score. Python 3.11+."""

import csv
import json
from collections import Counter, defaultdict
from pathlib import Path
from statistics import fmean

HERE = Path(__file__).resolve().parent
CONDITIONS = ("ordered", "shuffle", "still", "text")


def table(file):
    with file.open(encoding="utf8", newline="") as f:
        yield from csv.DictReader(f)


def check(value, message):
    if not value:
        raise ValueError(message)


def audit(file):
    doc = json.loads((HERE.parent / file.with_suffix(".json").name).read_text(encoding="utf8"))
    check(type(doc["runs"]) is int and doc["runs"] in (4, 8, 12), "Expected complete rounds")
    rounds = doc["runs"] // 4
    baseline = {}
    for row in table(HERE.parent / file.name):
        if row["rule"] == "strict" and row["format"] in ("boxes", "point_track"):
            key = (row["arm"], row["repetition"], row["label"], row["metric"])
            check(row["arm"] in CONDITIONS and row["repetition"] in ("1", "2", "3")[:rounds], "Bad run")
            check(key not in baseline, "Duplicate key")
            baseline[key] = row
    check(len(baseline) == 912 * rounds, "Missing strict credits")
    values = defaultdict(list)
    status = {}
    for row in table(file):
        key = row["arm"], row["repetition"], row["label"], row["metric"]
        source = baseline.pop(key)
        check(row["format"] == source["format"], "Mismatched format")
        kind = row["status"]
        expected = {"strict": "ok", "rows": "invalid", "invalid": "invalid", "excluded": "excluded"}
        check(expected[kind] == source["status"], "Inconsistent status")
        strict = float(row["strict_credit"])
        score = float(row["row_credit"])
        check(0 <= strict <= score <= 1 and strict == float(source["credit"]), "Mismatched credit")
        check(kind == "rows" or score == strict, "Changed an existing score")
        task = key[:3] + (row["format"],)
        check(status.setdefault(task, kind) == kind, "Inconsistent row status")
        values[row["format"], row["arm"], row["metric"]].append((strict, score))
    check(not baseline and len(status) == 120 * rounds, "Missing tracking observations")
    result = {}
    for fmt in ("boxes", "point_track"):
        result[fmt] = {}
        for arm in CONDITIONS:
            counts = Counter(v for (a, _, _, f), v in status.items() if a == arm and f == fmt)
            n = (28 if fmt == "boxes" else 2) * rounds
            check(sum(counts.values()) == n, "Wrong denominator")
            grades = {}
            for (f, a, metric), data in values.items():
                if (f, a) == (fmt, arm):
                    check(len(data) == n, "Nonuniform denominator")
                    grades[metric] = [fmean(col) for col in zip(*data)]
            check(len(grades) == (8 if fmt == "boxes" else 2), "Missing metric")
            result[fmt][arm] = {"counts": counts, "grades": grades}
    return result


if __name__ == "__main__":
    for path in sorted(HERE.glob("*.csv")):
        for group, block in audit(path).items():
            metric_name = "mIoU" if group == "boxes" else "visible_point_6px"
            for condition, info in block.items():
                before, after = info["grades"][metric_name]
                print(
                    f"{path.stem:7} {metric_name:18} {condition:8} "
                    f"strict {100 * before:6.2f}%   with rows {100 * after:6.2f}%   "
                    f"additional valid answers {info['counts']['rows']:2}"
                )
