"""Lossless numeric presentation variants for the v50 scorer.

This step receives the entire attempted answer and the response type only.
Never select a subset of rows, infer values, or recover a truncated response.
The downstream scorer still validates the schema and the geometry.
"""
import json
import re

TYPES = frozenset({"pose", "path3d", "boxes", "point_track", "frame", "count", "se2", "translation2"})
FENCE = re.compile(r"\s*\x60{3}(?:json|txt|text)?[ \t]*\r?\n(.*?)\r?\n?[ \t]*\x60{3}\s*", re.S | re.I)
DECIMAL = r"-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?"
NUMBER = re.compile(DECIMAL, re.ASCII)
INTEGER = re.compile(r"(?:(?:frame|count)\s*[:=#]?\s*)?(0|[1-9]\d*)", re.I | re.ASCII)
POSE = re.compile(r'["\x27]?R["\x27]?\s*[:=]\s*(.{1,1500}?)\s*[,;]?\s*["\x27]?translation["\x27]?\s*[:=]\s*(.{1,300})', re.S)

def literal(s):
    # Only inert numeric sequences. Require matched brackets, no prose, non-finite names or expressions.
    groups = {"(": ")", "[": "]"}
    waiting = []
    chars = []
    for c in s:
        if c in groups:
            if len(waiting) >= 3:
                return None
            waiting.append(groups[c])
            c = "["
        elif c in "])":
            if not waiting or waiting.pop() != c:
                return None
            c = "]"
        elif c not in "0123456789eE+-,. \r\n\t":
            return None
        chars.append(c)
    if waiting:
        return None
    try:
        return json.loads("".join(chars))
    except (TypeError, ValueError, RecursionError):
        return None

def canonical(raw, kind, truncated=False):
    """Return a JSON candidate for a whole response, or None if ambiguous."""
    if truncated or kind not in TYPES or not isinstance(raw, str) or not 0 < len(raw) <= 16000:
        return None
    s = raw.strip()
    fence = FENCE.fullmatch(s)
    if fence:
        s = fence[1].strip()
    if kind in ("frame", "count"):
        n = INTEGER.fullmatch(s)
        if n and not s.lower().startswith("count" if kind == "frame" else "frame"):
            return n[1]
        return None
    if kind == "pose":
        if fence and s.startswith("{") and s.endswith("}"):
            # The benchmark JSON loader still validates the exact keys, duplicates and numbers.
            return s
        match = POSE.fullmatch(s)
        if not match:
            return None
        r, t = (literal(x.strip()) for x in match.groups())
        if isinstance(r, list) and isinstance(t, list):
            return json.dumps({"R": r, "translation": t})
        return None
    a = literal(s)
    if isinstance(a, list):
        return json.dumps(a)
    if kind not in ("path3d", "point_track", "boxes"):
        return None
    # Accept only explicit line boundaries. No inferred line breaks, transposition, filling or clipping.
    width = 4 if kind == "boxes" else 3
    lines = [line.strip() for line in s.splitlines() if line.strip()]
    if not 2 <= len(lines) <= 256:
        return None
    out = []
    for line in lines:
        line = line.removesuffix(",").strip()
        v = literal(line)
        if not isinstance(v, list):
            fields = [x.strip() for x in line.split(",")]
            if len(fields) != width or not all(NUMBER.fullmatch(x) for x in fields):
                return None
            v = [json.loads(x) for x in fields]
        if len(v) != width or not all(type(x) in (float, int) for x in v):
            return None
        out.append(v)
    return json.dumps(out)
