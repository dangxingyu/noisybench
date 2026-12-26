#!/usr/bin/env python3
"""Combine verified run directories for one model, one split and one transport."""

from __future__ import annotations

import argparse
import csv
import json
import statistics
import sys
from collections import defaultdict
from pathlib import Path

from study import Bank, score
from scores.v49.overall import TASKS, composite
from observer import ARMS, REPEATS, SKELETON, additional, assignment
from harness.suite import CREDIT, lines, loads, require


def verify_dir(bank, folder):
    """Check the recorded host-side observation against the release, without a network request."""
    info = loads((folder / "run.json").read_text(encoding="utf-8"))
    labels = assignment(bank, info["subset"])
    arm, rep = info["arm"], info["repetition"]
    require(arm in ARMS and type(rep) is int and rep in REPEATS, "Bad condition or repetition")
    require(info["bank"] == bank.s.integrity["items.jsonl"], "Different question bank")
    require(
        len(labels) == len(info["labels"]) and set(labels) == set(info["labels"]), "Unexpected assignment"
    )
    trace = list(lines(folder / "packets.jsonl"))
    require([z["id"] for z in trace] == info["labels"], "Missing, reordered or duplicate receipts")
    for entry in trace:
        key = entry["id"]
        if key in SKELETON["tasks"]:
            cell = SKELETON["tasks"][key]["cells"][str(rep)][arm]
            sha = cell["hash"]
        else:
            sha = additional()[key]["hashes"][str(rep)][arm]
        count = {
            "ordered": 64,
            "shuffle": 64,
            "text": 0,
            "still": 2 if bank.get(key).get("context", {}).get("split_at_frame") else 1,
        }[arm]
        require(entry["images"] == count and entry["packet_sha256"] == sha, f"Observation mismatch for {key}")
    return info, labels


def aggr(blocks):
    mean = statistics.fmean
    out = {
        "repeats": sorted(blocks),
        "questions": next(iter(blocks.values()))["questions"],
        "assigned": sum(v["n"] for v in blocks.values()),
        "valid": sum(v["status"].get("ok", 0) for v in blocks.values()),
    }
    states = ("ok", "invalid", "abstained", "missing")
    if any(v["status"].get("excluded") for v in blocks.values()):
        states += ("excluded",)
    out["status"] = {k: sum(v["status"].get(k, 0) for v in blocks.values()) for k in states}
    if "exact_subset" in next(iter(blocks.values())):
        out["exact_questions"] = next(iter(blocks.values()))["exact_subset"]["questions"]
        out["exact_assigned"] = sum(v["exact_subset"]["n"] for v in blocks.values())
        out["exact_valid"] = sum(v["exact_subset"]["status"].get("ok", 0) for v in blocks.values())
        for field in ("exact_question_macro", "exact_trial_micro"):
            out[field] = mean(v["exact_subset"][field] for v in blocks.values())
    if all(v.get("scene_quartets", {}).get("all_four") is not None for v in blocks.values()):
        out["scene_all_four"] = mean(v["scene_quartets"]["all_four"] for v in blocks.values())
    by_format = {}
    for fmt, group in next(iter(blocks.values()))["by_format"].items():
        by_format[fmt] = {
            k: mean(r["by_format"][fmt]["credit_all_items"][k] for r in blocks.values())
            for k in group["credit_all_items"]
        }
    out["credit_by_format"] = by_format
    if out["questions"] == 255 and out.get("exact_questions") == 172:
        for block in blocks.values():
            require(block["n"] == 285, "Incomplete full assignment")
            for fmt, (size, _) in TASKS.items():
                require(block["by_format"][fmt]["items"] == size, "Wrong full-set task count")
        out.update(composite(out["exact_question_macro"], by_format))
    return out


def credit_rows(groups, bank):
    """Keep bounded credits, never model replies, session identifiers or user-supplied tags."""
    for rule, arms in groups.items():
        for arm, reps in arms.items():
            for rep, block in reps.items():
                for row in block["results"]:
                    label = row["label"]
                    group = bank.index[label].get("group", "")
                    question = group[5:] if group.startswith("take-") else label
                    kind = row["format"]
                    for metric in CREDIT[kind]:
                        value = row.get("metrics", {}).get(metric)
                        yield (
                            arm,
                            rep,
                            label,
                            question,
                            kind,
                            rule,
                            row["status"],
                            metric,
                            0 if value is None else value,
                        )


def combine(folders, require_complete=False, *, credits=None, excluded=frozenset()):
    bank = Bank()
    groups = {"strict": defaultdict(dict), "matched": defaultdict(dict)}
    signature = None
    for folder in folders:
        meta, labels = verify_dir(bank, folder)
        arm, rep = meta["arm"], meta["repetition"]
        key = {k: meta.get(k) for k in ("bank", "subset", "adapter", "mode", "series")}
        require(signature in (None, key), "Cannot combine different series, modes or assignments")
        if len(folders) > 1:
            require(
                isinstance(key["series"], str) and key["series"].strip(),
                "Supply the same --series tag for all runs",
            )
        signature = key
        for grading, name in (("strict", "predictions.jsonl"), ("matched", "matched.jsonl")):
            require(rep not in groups[grading][arm], "Duplicate condition and repetition")
            result = score(bank, labels, folder / name)
            require(
                result["status"].get("missing", 0) == 0,
                "Incomplete submissions. Use study.py score for a partial run.",
            )
            if excluded:
                for row in result["results"]:
                    if (rep, arm, row["label"]) in excluded:
                        require(row["status"] == "abstained", "cannot exclude a submitted answer")
                        row["status"] = "excluded"
                        status = result["status"]
                        status["abstained"] -= 1
                        status["excluded"] = status.get("excluded", 0) + 1
            groups[grading][arm][rep] = result
    require(signature is not None, "No runs supplied")
    complete = all(set(groups["strict"].get(arm, {})) == set(REPEATS) for arm in ARMS)
    require(
        complete or not require_complete, "Need each of the twelve conditions and repetitions exactly once"
    )
    result = {**signature, "complete_design": complete, "runs": len(folders)}
    if excluded:
        actual = sum(b["status"].get("excluded", 0) for g in groups["strict"].values() for b in g.values())
        require(actual == len(excluded), "unknown exclusion")
        result.update(complete_design=False, mode="one-pass-with-exclusions", all_assigned=complete)
    for grading, arms in groups.items():
        result[grading] = {a: aggr(arms[a]) for a in ARMS if a in arms}
        if (
            "ordered" in arms
            and "shuffle" in arms
            and arms["ordered"].keys() == arms["shuffle"].keys()
            and "exact_question_macro" in result[grading]["ordered"]
        ):
            out = result[grading]
            if "overall_255" in out["ordered"]:
                out["overall_ordered_minus_shuffle_pp"] = 100 * (
                    out["ordered"]["overall_255"] - out["shuffle"]["overall_255"]
                )
            out["ordered_minus_shuffle_pp"] = 100 * (
                out["ordered"]["exact_question_macro"] - out["shuffle"]["exact_question_macro"]
            )
    if credits is not None:
        with credits.open("x", encoding="utf-8", newline="") as handle:
            writer = csv.writer(handle, lineterminator="\n")
            writer.writerow(
                ["arm", "repetition", "label", "question", "format", "rule", "status", "metric", "credit"]
            )
            writer.writerows(credit_rows(groups, bank))
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "folders", type=Path, nargs="+", help="Separate study.py run directories for one series"
    )
    parser.add_argument("--complete", action="store_true", help="Require 4 conditions × 3 repetitions")
    parser.add_argument("--credits", type=Path, help="Write per-trial bounded credits to a new CSV")
    args = parser.parse_args()
    try:
        print(
            json.dumps(
                combine(args.folders, args.complete, credits=args.credits),
                indent=2,
                ensure_ascii=False,
                allow_nan=False,
            )
        )
    except (KeyError, OSError, ValueError) as err:
        sys.exit(str(err))
