"""Recompute the v49 tables and the matched-pair sensitivity check with Python 3.11+."""

import argparse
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
    reps = {int(r) for _, r in groups}
    check(reps and reps == set(REPS[: len(reps)]), "Expected consecutive runs from run 1")
    check(len(groups) == 172 * len(reps), "Expected 172 questions per run")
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
        "groups": len(groups),
        "kept": n,
        "questions": len(kept),
        "ordered": ordered,
        "shuffle": shuffle,
        "gap_pp": 100 * (ordered - shuffle),
    }


def first_rounds(rows, rounds):
    """Accept only complete four-condition prefixes of verified trial tables."""
    check(type(rounds) is int and rounds in REPS, "Invalid number of rounds")
    prefix = [x for x in rows if int(x["repetition"]) in REPS[:rounds] and x["metric"] == "exact"]
    cells = defaultdict(list)
    for x in prefix:
        cells[x["arm"], int(x["repetition"]), x["question"]].append(float(x["credit"]))
    counts = Counter((a, r, len(v)) for (a, r, _), v in cells.items())
    expected = {(a, r, k): n for a in ARMS for r in REPS[:rounds] for k, n in [(1, 162), (4, 10)]}
    check(counts == expected, "Requested prefix is incomplete")
    scores = [fmean(fmean(v) for (arm, _, _), v in cells.items() if arm == a) for a in ARMS]
    return {"scores": scores, "paired": paired(prefix)}


TIERS = {"basic": 82, "intermediate": 40, "detailed": 50}


def question_breakdown(rows, index, rounds):
    """Weight questions equally, averaging the four variants before comparing orders."""
    groups = defaultdict(lambda: defaultdict(list))
    for row in rows:
        if row["metric"] != "exact" or int(row["repetition"]) > rounds:
            continue
        key = (index[row["label"]]["tier"], row["question"])
        groups[key][row["arm"]].append(float(row["credit"]))
    check(Counter(t for t, _ in groups) == TIERS, "Wrong number of questions per tier")

    def describe(group):
        scores = [fmean(fmean(g[a]) for g in group) for a in ARMS]
        differences = [fmean(g["ordered"]) - fmean(g["shuffle"]) for g in group]
        return {
            "scores": scores,
            "questions": len(group),
            "higher": sum(x > 0 for x in differences),
            "lower": sum(x < 0 for x in differences),
            "equal": sum(x == 0 for x in differences),
            "gap_pp": 100 * fmean(differences),
        }

    result = describe(list(groups.values()))
    result["tiers"] = {name: describe([g for (t, _), g in groups.items() if name == t]) for name in TIERS}
    return result


def check_comparison(result, ref):
    same(result["gap_pp"], ref["gap_pp"])
    for key in ("questions", "higher", "lower", "equal"):
        check(result[key] == ref[key], "Mismatched paired question counts")


def check_evidence(slug, doc):
    """Keep the external submission distinct from both controlled CLI evaluations."""
    if slug != "neon":
        check(doc["checked_controls"] == 2, "Missing control checks")
        check(doc["mode"] in ("one-pass", "one-pass-with-exclusions"), "Unexpected CLI mode")
        return
    check(doc["series"] == "gemini-4-neon-xhigh", "Wrong external submission")
    check(doc["mode"] == "external-one-pass-with-exclusions", "Missing external designation")
    audit = doc["submission"]
    check(doc["checked_controls"] == 0 and audit["unscored_controls"] == "not_supplied", "Invalid controls")
    check(audit["source"] == "collaborator" and audit["effort"] == "xhigh", "Wrong submission metadata")
    check(audit["matched_packets"] == 3420 and audit["matched_images"] == 110394, "Missing packets")
    check(audit["transport_retries"] == doc["excluded_trials"] == 8, "Wrong retry count")
    check(doc["runs"] == 12 and doc["scored_trials"] == 3412, "Invalid external trial count")
    check(audit["continuation_markers"] == 1501 and audit["continuation_and_retry"] == 5, "Usage counts")


def skeleton(path, rule, rounds=None):
    """Select the public 30-question subset from full runs using the same question weights."""
    check(rule in RULES, "Unknown scoring rule")
    index = {r["trial"]: r for r in read_csv(HERE.parents[1] / "protocol/v49/INDEX.csv") if r["skeleton"] == "1"}
    check(len(index) == 60, "Wrong Skeleton input count")
    available = json.loads(path.with_suffix(".json").read_text(encoding="utf8"))["runs"] // 4
    n = available if rounds is None else rounds
    check(type(n) is int and n in REPS[:available], "Missing requested rounds")
    cells = defaultdict(dict)
    for row in read_csv(path):
        label = row["label"]
        rep = int(row["repetition"])
        if row["rule"] != rule or label not in index or rep > n:
            continue
        arm = row["arm"]
        check(arm in ARMS and rep in REPS[:n] and row["metric"] == "exact", "Bad Skeleton trial")
        key = (arm, rep, index[label]["question"])
        check(label not in cells[key], "Duplicate Skeleton trial")
        cells[key][label] = float(row["credit"])
    counts = Counter((arm, rep, len(v)) for (arm, rep, _), v in cells.items())
    expected = {(arm, rep, k): c for arm in ARMS for rep in REPS[:n] for k, c in [(1, 20), (4, 10)]}
    check(counts == expected, "Incomplete Skeleton selection")
    return [fmean(fmean(v.values()) for (arm, _, _), v in cells.items() if arm == a) for a in ARMS]


def verify(path, rounds=None):
    doc = json.loads(path.with_suffix(".json").read_text(encoding="utf8"))
    index = {x["trial"]: x for x in read_csv(HERE.parents[1] / "protocol/v49/INDEX.csv") if x["format"] != "mesh"}
    check(len(index) == 285, "Assignment index mismatch")
    all_rows = list(read_csv(path))
    check(type(doc["runs"]) is int and doc["runs"] in (4, 8, 12), "Expected complete rounds")
    n = doc["runs"] // len(ARMS)
    check(doc["all_assigned"] is (n == len(REPS)), "Incorrect assignment flag")
    check_evidence(path.stem, doc)
    check(len(all_rows) == 3864 * n, "Expected two scoring rules and four conditions per run")
    output = {}
    flags = set()
    for rule in RULES:
        rows = [r for r in all_rows if r["rule"] == rule]
        by_cell = defaultdict(dict)
        for r in rows:
            label = r["label"]
            cell = (r["arm"], int(r["repetition"]), label)
            check(cell[0] in ARMS and cell[1] in REPS[:n], "Unknown condition or run")
            question = index[label]
            check(all(r[k] == question[k] for k in ("question", "format")), "Metadata mismatch")
            credit = float(r["credit"])
            check(0 <= credit <= 1 and (r["status"] == "ok" or credit == 0), "Bad credit")
            check(r["metric"] not in by_cell[cell], "Duplicate row")
            by_cell[cell][r["metric"]] = r
        check(len(by_cell) == 1140 * n, "Incomplete grid")
        excluded = set()
        scores = []
        for arm in ARMS:
            ref = doc[rule][arm]
            check(ref["repeats"] == list(REPS[:n]), "Run labels disagree")
            check(ref["assigned"] == 285 * n and ref["exact_assigned"] == 202 * n, "Bad denominator")
            counts = Counter()
            exact_valid = 0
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
                        exact_valid += state == "ok"
            check(counts == Counter(ref["status"]) and sum(counts.values()) == 285 * n, "Status mismatch")
            check(
                counts["ok"] == ref["valid"] and exact_valid == ref["exact_valid"], "Invalid response count"
            )
            check(ref["questions"] == 255 and ref["exact_questions"] == 172, "Invalid question count")
            for (fmt, metric), groups in terms.items():
                same(fmean(map(fmean, groups.values())), ref["credit_by_format"][fmt][metric])
            check(Counter(map(len, exact.values())) == {1: 162 * n, 4: 10 * n}, "Unexpected take counts")
            scores.append(fmean(map(fmean, exact.values())))
            same(scores[-1], ref["exact_question_macro"])
            same(fmean(x for group in exact.values() for x in group), ref["exact_trial_micro"])
            same(fmean(all(v) for v in exact.values() if len(v) == 4), ref["scene_all_four"])
        check(len(excluded) == doc["excluded_trials"] == 1140 * n - doc["scored_trials"], "Exclusions")
        check(doc["complete_design"] is (n == len(REPS) and not excluded), "Audit flag mismatch")
        if rule == "strict":
            check(excluded == flags, "Mismatched exclusions by scoring rule")
        flags = excluded
        same(100 * (scores[0] - scores[1]), doc[rule]["ordered_minus_shuffle_pp"])
        output[rule] = first_rounds(rows, n if rounds is None else rounds)
        breakdown = question_breakdown(rows, index, n if rounds is None else rounds)
        output[rule]["tiers"] = breakdown["tiers"]
        if rounds is None or rounds == n:
            reference = doc[rule]["paired_questions"]
            check_comparison(breakdown, reference)
            for tier in TIERS:
                check_comparison(breakdown["tiers"][tier], reference["tiers"][tier])
            for observed, expected in zip(output[rule]["scores"], scores, strict=True):
                same(observed, expected)
    return output


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rounds", type=int, choices=REPS, help="Compare the first N runs of all models")
    parser.add_argument("--breakdown", action="store_true", help="List scores for each visual tier")
    parser.add_argument("--skeleton", action="store_true", help="Also report the 30 groups within full runs")
    args = parser.parse_args()
    files = sorted(HERE.glob("*.csv"))
    check(files, "Missing scores")
    for file in files:
        for rule, result in verify(file, args.rounds).items():
            values = " ".join(f"{x * 100:5.2f}" for x in result["scores"])
            pair = result["paired"]
            print(
                f"{file.stem:8} {rule:7} {values}   paired gap {pair['gap_pp']:+.2f} pp"
                f"   {pair['kept']}/{pair['groups']} groups   {pair['questions']}/172 questions"
            )
            if args.skeleton:
                scores = skeleton(file, rule, args.rounds)
                m = " ".join(f"{v * 100:5.2f}" for v in scores)
                print(f"    Skeleton      n=30   {m}   gap {100 * (scores[0] - scores[1]):+.2f} pp")
            if args.breakdown:
                for tier, row in result["tiers"].items():
                    m = " ".join(f"{v * 100:5.2f}" for v in row["scores"])
                    print(f"    {tier:13} n={row['questions']:2}   {m}   gap {row['gap_pp']:+.2f} pp")
