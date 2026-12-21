"""NoisyBench 2D point scoring example. Run with Python 3.8 or newer.

Both arguments contain 96 rows [x, y, visible] with normalized coordinates.
Only reference visibility gates position. Visibility F1 uses every frame.
The example uses synthetic values, independent of either benchmark clip.
"""

from math import isfinite, sqrt


def score(prediction, reference):
    """Return per-track measures. Raise ValueError on invalid input."""
    for rows in (prediction, reference):
        if len(rows) != 96:
            raise ValueError("Expected 96 frames")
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
        raise ValueError("Expected at least one reference-visible centre")
    return {
        "visible_ADE_px": sum(errors) / n,
        "visible_point_6px": sum(e <= 6 for e in errors) / n,
        "visibility_F1": 2 * true_positives / (n + predicted_visible),
    }


if __name__ == "__main__":
    visible = [0.25, 0.5, 1]
    hidden = [0, 0, 0]
    reference = [visible] * 48 + [hidden] * 48
    prediction = [visible] * 46 + [[0.25, 0.5 + 6 / 192, 1], hidden]
    prediction += [visible] * 2 + [hidden] * 46
    result = score(prediction, reference)
    assert result == {
        "visible_ADE_px": 2.625,
        "visible_point_6px": 47 / 48,
        "visibility_F1": 94 / 97,
    }

    # A third false alarm changes F1 alone.
    prediction[-1] = [1, 1, 1]
    assert score(prediction, reference) == {**result, "visibility_F1": 94 / 98}

    # Reporting every frame hidden still incurs the full position error.
    assert score([hidden] * 96, reference) == {
        "visible_ADE_px": 120,
        "visible_point_6px": 0,
        "visibility_F1": 0,
    }
    print(result)
