#!/usr/bin/env python3
"""The separate Woodland Chase (M18) reconstruction shown on the website."""

from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path

import numpy as np

from fetch import BANK, PLAN, valid

sys.path.insert(0, str(Path(__file__).resolve().parent / "benchmark"))
from harness.geometry_native import mesh_eval as mesh
from harness.suite import require, safeout, world_breakdown

PUBLIC = ("input.mp4", "calibration.npz", "question.json", "prompt.txt")
TARGET = ("gt.npz", "views.npz")


def verified(name):
    p = BANK / name
    spec = PLAN["parts"]["chase"]["files"][name]
    require(valid(p, **spec), "Run python fetch.py chase to install the correct chase data")
    return p


def export(directory):
    sources = [verified(f"chase/{k}") for k in PUBLIC]
    safeout(directory)
    for src in sources:
        shutil.copyfile(src, directory / src.name)
    return {"files": list(PUBLIC)}


def score(path):
    with np.load(verified("host/chase/views.npz"), allow_pickle=False) as f:
        views = {k: f[k] for k in ("camera", "focal", "near")}
    with np.load(verified("host/chase/gt.npz"), allow_pickle=False) as f:
        fields = {k: f[k] for k in ("depth", "motion")}
    candidate = mesh.Mesh(mesh.read(Path(path)), raster=(180, 320))
    pred = mesh.evaluate(candidate, views, False)
    report = world_breakdown(mesh, fields, pred, "native")
    return {k: float(v) if v is not None else None for k, v in report.items() if k.endswith("_heldout")}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="mode", required=True)
    sub.add_parser("export").add_argument("directory", type=Path)
    sub.add_parser("score").add_argument("submission", type=Path)
    args = p.parse_args()
    if args.mode == "export":
        return export(args.directory)
    return score(args.submission)


if __name__ == "__main__":
    try:
        print(json.dumps(main(), allow_nan=False, indent=2))
    except (ValueError, OSError, KeyError) as err:
        sys.exit(str(err))
