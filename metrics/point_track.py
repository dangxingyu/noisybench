"""NoisyBench v48 2D point tracking. Run the self-check with Python 3.8+.

Pass the original input.frames as the third argument. Both tracks must have
one normalized [x, y, visible] row per source frame, including hidden centres.
"""
from math import isfinite, sqrt


def score(prediction, reference, frames=None):
    """Return per-track measures in the same units as the official scorer."""
    if frames is None:
        frames = len(reference)
    if type(frames) is not int or frames < 2:
        raise ValueError("Expected at least two source frames")
    for rows in (prediction, reference):
        if len(rows) != frames:
            raise ValueError("Expected one row per source frame")
        for row in rows:
            if (len(row) != 3
                    or any(type(x) not in (int, float) or not isfinite(x) for x in row)
                    or not (0 <= row[0] <= 1 and 0 <= row[1] <= 1)
                    or row[2] not in (0, 1)):
                raise ValueError("Expected [x, y, visible] with x,y in [0,1] and visible in {0,1}")
    errors = []
    true_positives = predicted_visible = 0
    for (x, y, seen), (u, v, visible) in zip(prediction, reference):
        predicted_visible += seen
        if visible:
            true_positives += seen
            dx, dy = (x - u) * 288, (y - v) * 192
            errors.append(sqrt(dx * dx + dy * dy))
    n = len(errors)
    if not n:
        raise ValueError("No visible centres in the reference")
    return {
        "visible_ADE_px": sum(errors) / n,
        "visible_point_6px": sum(e <= 6 for e in errors) / n,
        "visibility_F1": 2 * true_positives / (n + predicted_visible),
    }


if __name__ == "__main__":
    # Synthetic 12-frame example. Five exact positions, one at the threshold
    # and one missed visible centre. Two false positives on hidden frames.
    seen, hidden = [0.25, 0.5, 1], [0, 0, 0]
    reference = [seen]*7 + [hidden]*5
    prediction = [seen]*5 + [[0.25, 0.5+6/192, 1], hidden] + [seen]*2 + [hidden]*3
    result = score(prediction, reference, 12)
    assert result == {"visible_ADE_px": 18., "visible_point_6px": 6/7, "visibility_F1": 12/15}
    assert score([hidden]*12, reference) == {
        "visible_ADE_px": 120., "visible_point_6px": 0, "visibility_F1": 0}
    assert score(prediction + [hidden]*35, reference + [hidden]*35, 47) == result
    try:
        score(prediction[:-1], reference)
    except ValueError:
        pass
    else:
        raise AssertionError("Incomplete track was accepted")
    print(result)
