"""Response-independent raw-frame scheduling for a *single* clean prompt.

Accepts the public item, never the private record. Sampling diagnostics only
describe the schedule. A full container does not attest what a service encodes.
"""

from .media import indices


def landmarks(item):
    ctx = item.get("context", {})
    if item["format"] == "path3d":
        n = ctx.get("split_at_frame")
        t = ctx.get("times")
        if not (
            type(n) is int
            and n >= 8
            and item["input"]["frames"] == 2 * n
            and type(t) is list
            and len(t) == 8
            and all(type(i) is int and 0 <= i < n for i in t)
            and t[0] == 0
            and all(b - a >= 3 for a, b in zip(t, t[1:]))
        ):
            raise ValueError("invalid dual-camera trajectory")
        return t + [n + i for i in t]
    if item["format"] == "camera":
        return [ctx["frame_i"], ctx["frame_j"]]
    if item["format"] == "boxes":
        return [ctx["seed_frame"], *ctx["frames"]]
    if "windows" in ctx:
        return sorted({i for lo, hi in ctx["windows"] for i in (lo, hi - 1)})
    if "measurement_frames" in ctx:
        instants = ctx["measurement_frames"]
        if not (
            type(instants) is list
            and len(instants) >= 1
            and all(type(i) is int and 0 <= i < item["input"]["frames"] for i in instants)
            and instants == sorted(set(instants))
        ):
            raise ValueError("invalid measurement times")
        return list(instants)
    return []


def _pairs(n, k, asked):
    """Spend slots on neighbours of named frames, then fill the largest gaps.

    With no anchors, distribute consecutive two-frame windows over the clip.
    All positions are known from the prompt. Pixel values play no role.
    """
    if k == 0:
        return []
    if k == n:
        return list(range(n))
    if k < len(asked):
        raise ValueError("too few frames to cover all queried positions")
    if not asked:
        if k == 1:
            return [n // 2]
        starts = indices(n - 1, k // 2)
        selected = {i + d for i in starts for d in (0, 1)}
    else:
        anchors = sorted(set(asked))
        selected = set(anchors)
        neighbours = {j for t in anchors for j in (t - 1, t + 1) if 0 <= j < n}
        if len(neighbours | selected) <= k:
            # Cover the inward side of each boundary, including consecutive named windows.
            selected.update(neighbours)
        extra = min(k - len(selected), len(anchors))
        for j in indices(len(anchors), extra) if extra else []:
            t = anchors[j]
            # The two end frames use an inward-looking neighbour, keeping
            # all tracking pairs in the interval specified in the question.
            other = t + 1 if j < len(anchors) - 1 else t - 1
            if 0 <= other < n:
                selected.add(other)
    while len(selected) < k:
        edges = [-1, *sorted(selected), n]
        a, b = max(zip(edges, edges[1:]), key=lambda p: p[1] - p[0])
        length = min(k - len(selected), b - a - 1, 2)
        start = (a + b - length + 1) // 2
        selected.update(range(start, start + length))
    return sorted(selected)


def paired(item, k):
    n = item["input"]["frames"]
    split = item.get("context", {}).get("split_at_frame")
    if split is None:
        return _pairs(n, k, landmarks(item))
    if k < 2:
        raise ValueError("both shots need a frame")
    if item["format"] == "path3d":
        asked = landmarks(item)[:8]
        if k < 16:
            raise ValueError("3D trajectories require at least 16 frames")
        # Pick one shared schedule. With an odd budget append a single
        # extra A sample without breaking a previously synchronized pair.
        shared = _pairs(split, k // 2, asked)
        left = shared
        if k % 2:
            more = _pairs(split, k // 2 + 1, asked)
            left = sorted(shared + [min(set(more) - set(shared))])
        return left + [split + t for t in shared]
    if not 0 < split < n:
        raise ValueError("invalid paired segment request")
    asked = landmarks(item)
    a = [t for t in asked if t < split]
    b = [t - split for t in asked if t >= split]
    lo = max(1, len(a), k - (n - split))
    hi = min(split, k - max(1, len(b)))
    if lo > hi:
        raise ValueError("too few frames for two shots and all named observations")
    left = min(hi, max(lo, round(k * split / n)))
    return _pairs(split, left, a) + [split + t for t in _pairs(n - split, k - left, b)]


"""Response-independent shot-aware timing helpers. Source-frame numbers start at zero."""


def event_radius(item):
    return max(1, item["input"]["fps"] // 8)


def minimum_count(n, radius=3):
    """Minimum for one uninterrupted shot, no named anchors."""
    if type(n) != int or n < 2 or type(radius) != int or radius < 1:
        raise ValueError("need at least two source frames and a positive integer radius")
    pairs, tail = divmod(n, 2 * radius)
    return 2 * pairs + min(tail, 2) if pairs else 2


def timed(n, k):
    """Allocate separated adjacent pairs, with a central triple for odd budgets."""
    if type(n) != int or type(k) != int or not 2 <= k <= n:
        raise ValueError("timed events need at least two distinct frames")
    runs = k // 2
    chosen = []
    cursor = 0
    for j in range(runs):
        width = 2 + int(k % 2 and j == runs // 2)
        gap = (j + 1) * (n - k) // runs - j * (n - k) // runs
        start = cursor + (gap + (j % 2)) // 2
        chosen.extend(range(start, start + width))
        cursor += width + gap
    return chosen


def shots(n, cuts):
    bounds = [0, *cuts, n]
    if any(type(t) != int for t in bounds) or any(b - a < 2 for a, b in zip(bounds, bounds[1:])):
        raise ValueError("shot boundaries must be sorted and every shot must contain at least two frames")
    return list(zip(bounds, bounds[1:]))


def full_schedule(item):
    n = item["input"]["frames"]
    c = item.get("context", {})
    anchors = set(c.get("measurement_frames", []))
    out = set()
    for a, b in shots(n, c.get("shot_cuts", [])):
        out.update(a + j for j in timed(b - a, minimum_count(b - a, event_radius(item))))
        for t in anchors:
            if a <= t < b:
                out.update([t, t + 1 if t + 1 < b else t - 1])
    if not anchors.issubset(out):
        raise ValueError("measurement outside shot")
    return sorted(out)


def timed_budget(item):
    """Use only public timing data, never pixels, answers, timestamps inferred from them, or scores."""
    n = item["input"]["frames"]
    if item.get("context", {}).get("native_frames") or item["format"] in ("point96", "point_track"):
        return n
    if item["format"] == "frame":
        return len(full_schedule(item))
    if item["format"] == "path3d":
        return min(n, 32)
    # In a four-second clip 32 adjacent pairs provide a 64-frame budget.
    # Longer sequences keep a similar average density; an explicit k is never increased.
    return min(n, max(64, 2 * ((n + 7) // 8)))


def timed_item(item, k):
    n = item["input"]["frames"]
    c = item.get("context", {})
    anchors = set(c.get("measurement_frames", []))
    if not anchors and not c.get("shot_cuts"):
        return timed(n, k)
    if type(k) != int or not max(2, len(anchors)) <= k <= n:
        raise ValueError("invalid event budget")
    base = set(full_schedule(item))
    if k < len(base):
        out = set(timed(n, k))
        for t in sorted(anchors - out):
            out.remove(min(out - anchors, key=lambda j: (abs(j - t), j)))
            out.add(t)
        return sorted(out)
    extra = k - len(base)
    if extra:
        other = sorted(set(range(n)) - base)
        base.update(other[(2 * j + 1) * len(other) // (2 * extra)] for j in range(extra))
    return sorted(base)


def pair_coverage(n, index, radius=3, cuts=()):
    """Both delivered samples and the time being tested must belong to the same shot."""
    selected = set(index)
    worst = 0
    missing = False
    covered = 0
    for a, b in shots(n, cuts):
        starts = [j for j in range(a, b - 1) if j in selected and j + 1 in selected]
        if not starts:
            missing = True
            continue
        j = 0
        for t in range(a, b):

            def distance(i):
                return max(t - i, i + 1 - t)

            while j + 1 < len(starts) and distance(starts[j + 1]) < distance(starts[j]):
                j += 1
            r = distance(starts[j])
            worst = max(worst, r)
            covered += int(r <= radius)
    return {
        "max_pair_distance": None if missing else worst,
        "times_with_pair": covered,
        "all_times_paired": covered == n,
    }


def nearest_in_shot(item, indices):
    n = item["input"]["frames"]
    ctx = item["context"]
    lo, hi = ctx["window"]
    worst = 0
    for start, end in shots(n, ctx.get("shot_cuts", [])):
        a, b = max(start, lo), min(end, hi)
        if b <= a:
            continue
        ix = [v for v in indices if start <= v < end]
        if not ix:
            return None
        worst = max(worst, max(min(abs(t - j) for j in ix) for t in range(a, b)))
    return worst


def schedule(item, k, mode="query"):
    if mode not in ("uniform", "query", "paired", "timed"):
        raise ValueError("invalid sampling mode")
    n = item["input"]["frames"]
    path = item["format"] == "path3d"
    if path:
        landmarks(item)  # Validate even for full-rate and uniform controls.
    if k == "auto":
        if mode != "timed":
            raise ValueError("auto is available only for timed frame export")
        k = timed_budget(item)
    standard = indices(n, k)
    if path and mode != "uniform" and k < 16:
        raise ValueError("3D trajectories require at least 16 frames to cover both views")
    if mode == "uniform" or k == n:
        return standard
    if mode == "timed" and item["format"] == "frame":
        if "split_at_frame" in item.get("context", {}):
            raise ValueError("timed events require one continuous take")
        return timed_item(item, k)
    if mode in ("paired", "timed"):
        return paired(item, k)
    anchors = landmarks(item)
    if not anchors or set(anchors) <= set(standard):
        return standard
    if len(anchors) > k:
        raise ValueError("too few frames to cover all queried positions")
    # Preserve the requested instants, then repeatedly fill the largest gap.
    selected = set(anchors)
    for t in (0, n - 1):
        if len(selected) < k:
            selected.add(t)
    while len(selected) < k:
        now = sorted(selected)
        a, b = max(zip(now, now[1:]), key=lambda z: z[1] - z[0])
        selected.add((a + b) // 2)
    return sorted(selected)


def coverage(item, index):
    n = item["input"]["frames"]
    if (
        not index
        or any(type(i) is not int for i in index)
        or index != sorted(set(index))
        or min(index) < 0
        or max(index) >= n
    ):
        raise ValueError("bad frame indices")
    asked = landmarks(item)
    answer = {
        "original_frames": n,
        "delivered_frames": len(index),
        "all_frames": len(index) == n,
        "queried_frames": len(asked),
        "queried_missing": sorted(set(asked) - set(index)),
    }
    slots = set(index)
    split = item.get("context", {}).get("split_at_frame")
    cuts = set(item.get("context", {}).get("shot_cuts", []))
    adj = {i for i in index if i != split and i not in cuts and i - 1 in slots}
    linked = adj | {i - 1 for i in adj}
    answer.update(consecutive_pairs=len(adj), queried_with_neighbour=len(linked.intersection(asked)))
    if item["format"] == "path3d":
        # A synchronized neighbour must be on the same side in both views.
        paired_times = {t for t in slots if t < split and t + split in slots}
        both = set(asked[:8]) & paired_times
        answer.update(
            path_times_both_views=len(both),
            path_times_paired_both_views=sum(t - 1 in paired_times or t + 1 in paired_times for t in both),
        )
    if item["format"] == "frame":
        a, b = item["context"]["window"]
        worst = nearest_in_shot(item, index)
        answer.update(
            worst_nearest_gap=worst,
            entire_window_within_tolerance=worst is not None and worst * 8 <= item["input"]["fps"],
            tolerance_seconds=0.125,
        )
        if (a, b) == (0, n) and split is None:
            answer.update(pair_coverage(n, index, event_radius(item), sorted(cuts)))
    if item["format"] in ("point96", "point_track"):
        answer.update(unobserved_trajectory_samples=n - len(index))
    if item.get("context", {}).get("native_frames"):
        answer.update(native_recommended=True, missing_native=n - len(index))
    return answer
