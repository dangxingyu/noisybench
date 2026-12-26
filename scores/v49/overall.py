"""NoisyBench v49 full-set aggregation of bounded, question-level credits."""
from math import isfinite
from statistics import fmean

QA = 172
# The three box metrics are observations on the same 28 questions.
TASKS = {
    "boxes": (28, ("mIoU", "occlusion_F1", "reacquisition_mIoU")),
    "camera": (26, ("pose_5deg_0p10",)),
    "frame": (13, ("within_125ms",)),
    "path3d": (6, ("PCK_2pct",)),
    "pose": (4, ("pose_5deg_0p10",)),
    "point_track": (2, ("visible_point_6px",)),
    "se2": (2, ("within_quarter_cell_5deg",)),
    "translation2": (2, ("within_quarter_cell",)),
}
STRUCTURED_N = sum(n for n, _ in TASKS.values())


def composite(qa, by_format):
    """Use full-set question means, without rounding or renormalizing missing data."""
    def bounded(x):
        if not isfinite(x) or not 0 <= x <= 1:
            raise ValueError("Expected bounded task credit")
        return x

    structured = fmean(
        [fmean(bounded(by_format[fmt][m]) for m in keys) for fmt, (_, keys) in TASKS.items()],
        weights=[n for n, _ in TASKS.values()],
    )
    return {
        "overall_255": (QA * bounded(qa) + STRUCTURED_N * structured) / (QA + STRUCTURED_N),
        "structured_83": structured,
    }
