"""Compare the released, uncompressed fixed and dynamic sequences without answer keys."""

import argparse
import csv
import itertools
import json
import sys

import cv2
import numpy as np

import motion
import motion_data


def paired(clip, root=motion.MEDIA):
    """Use decoded intensities in display coordinates. Skip jumps between shots."""
    length = clip["frames"]
    cuts = set(clip.get("cuts", ())) | {0}
    times = list(range(length))
    streams = [motion.frames(clip, arm, times, root) for arm in ("fixed", "dynamic")]
    size = clip["width"] * clip["height"]
    changed = starts = dynamic_only = fixed_still = active = 0
    fixed_delta = dynamic_delta = change_delta = changes = 0
    last = None
    for i, (a, b) in enumerate(zip(*streams, strict=True)):
        check = cv2.absdiff(a, b)
        delta = cv2.countNonZero(check)
        if i in cuts:
            starts += int(delta == 0)
        else:
            active += int(delta != 0)
            changed += delta
            x, y, z = last
            df, dd = cv2.absdiff(x, a), cv2.absdiff(y, b)
            fixed_delta += int(cv2.sumElems(df)[0])
            dynamic_delta += int(cv2.sumElems(dd)[0])
            # A time-invariant difference mask would have no contribution here.
            drift = int(cv2.sumElems(cv2.absdiff(z, check))[0])
            change_delta += drift
            changes += int(drift > 0)
            fixed_still += size - cv2.countNonZero(df)
            dynamic_only += cv2.countNonZero(cv2.bitwise_and(cv2.compare(df, 0, cv2.CMP_EQ), dd))
        last = a, b, check
    transitions = length - len(cuts)
    count = size * transitions
    motion.require(count > 0 and fixed_still > 0, "No repeated pixel observations")
    return {
        "take": clip["key"], "frames": length, "shots": len(cuts), "same_start": starts,
        "within_shot_pairs": transitions, "distinct_later_frames": active,
        "changed_gap_frames": changes,
        "different_pct": round(100 * changed / count, 6),
        "fixed_mad": round(fixed_delta / count, 6), "dynamic_mad": round(dynamic_delta / count, 6),
        "gap_mad": round(change_delta / count, 6),
        "change_when_fixed_static_pct": round(100 * dynamic_only / fixed_still, 6),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--take", choices=list(motion.CLIPS))
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--fetch", action="store_true", help="Fetch missing noise files before auditing.")
    mode.add_argument("--dry-run", action="store_true", help="List required downloads only.")
    args = parser.parse_args()
    selected = [args.take] if args.take else sorted(motion.CLIPS)
    clips = [motion.CLIPS[t] for t in selected if "fixed" in motion.CLIPS[t]["assets"]]
    if not clips:
        parser.error("This take has no paired background")
    needed = {}
    for clip in clips:
        for arm in ("fixed", "dynamic"):
            info = clip["assets"][arm]
            needed[info["file"]] = info
    if args.fetch or args.dry_run:
        index = json.loads((motion.SPEC / "fetch.json").read_text(encoding="utf-8"))
        plan = motion_data.fetch(index, needed, motion.MEDIA, dry_run=args.dry_run)
        if args.dry_run:
            print(json.dumps(plan, indent=2))
            return
    if any(not (motion.MEDIA / key).is_file() for key in needed):
        parser.error("Missing paired input. Check --dry-run first or use --fetch.")
    cv2.setNumThreads(1)
    rows = map(paired, clips)
    first = next(rows)
    writer = csv.DictWriter(sys.stdout, fieldnames=first.keys(), lineterminator="\n")
    writer.writeheader()
    writer.writerows(itertools.chain([first], rows))


if __name__ == "__main__":
    main()
