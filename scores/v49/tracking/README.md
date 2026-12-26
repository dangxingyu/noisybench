# Tracking format audit

The v49 tracking prompts ask for one numeric row at each time. Some replies supplied the exact rows on separate lines. The strict scorer expects a single JSON array and rejects a sequence of arrays without an outer pair of brackets.

This **post hoc** comparison uses the same completed responses. The original [full results](../) remain unchanged. The diagnostic accepts only a complete sequence of one JSON array per line, with optional commas between all lines. Every row must have the requested number of finite numeric values. Geometry, visibility, frame counts and range checks are unchanged. Explanations, incomplete tracks and extra coordinates receive no credit. There is no clipping, padding or interpolation. Every excluded trial stays at zero.

## Box tracking

All 28 questions use an initial box and eight measurement times. Each condition has 28 trials per run. The first score column uses strict JSON. The next four use the additional row parser. All values are percentages.

| Model | Runs | Ordered strict | Ordered | Shuffled | Still | Text | Extra valid trials across conditions |
|---|---:|---:|---:|---:|---:|---:|---:|
| [gpt-6.3-astra](astra.csv) | 3 | 6.39 | 26.18 | 29.28 | 32.04 | 32.44 | 282 |
| [gemini-4-neon-xhigh](neon.csv) | 3 | 0.00 | 19.92 | 9.40 | 21.15 | 34.36 | 335 |
| [claude-opus-5-5](opus55.csv) | 2 | 16.99 | 28.45 | 28.51 | 28.34 | 26.56 | 90 |
| [claude-opus-5-6](opus56.csv) | 2 | 11.39 | 18.36 | 18.16 | 4.97 | 0.00 | 51 |
| [gpt-6.2-sol](sol.csv) | 3 | 6.50 | 25.06 | 15.65 | 27.97 | 26.97 | 231 |

A [baseline that copies the initial box](baseline.json) at every time scores **27.47% mIoU**, **0% occlusion F1** and **0% successful recovery**. In the reference data, 52 of the 224 queried times are fully occluded. Overlap on visible frames alone can reward a prediction that never moves. Read it alongside the occlusion and recovery metrics.

## Point tracking

Only two questions use this format. Each requires 286 rows, including times between sampled images. The metric below counts reference-visible points within six pixels on a 288 × 192 grid. There are two trials per condition per run. These results are exploratory.

| Model | Runs | Ordered strict | Ordered | Shuffled | Still | Text | Extra valid trials across conditions |
|---|---:|---:|---:|---:|---:|---:|---:|
| [gpt-6.3-astra](astra.csv) | 3 | 0.00 | 61.19 | 0.00 | 0.00 | 0.00 | 14 |
| [gemini-4-neon-xhigh](neon.csv) | 3 | 0.00 | 3.35 | 0.00 | 0.00 | 0.00 | 21 |
| [claude-opus-5-5](opus55.csv) | 2 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 | 0 |
| [claude-opus-5-6](opus56.csv) | 2 | 17.26 | 44.62 | 0.00 | 0.00 | 0.00 | 4 |
| [gpt-6.2-sol](sol.csv) | 3 | 0.00 | 6.18 | 2.07 | 0.00 | 0.00 | 18 |

## Reproduce

The CSV link on each model includes both formats, every bounded metric and the credits for each input. `strict` identifies a valid original response. `rows` marks an additional valid response after parsing lines. `invalid` and `excluded` remain zero.

```bash
python scores/v49/tracking/verify_rows.py
python -m examples.onepass.tracking
```

The first command checks each published row against the strict table and recomputes the comparison with the standard library. The second uses the benchmark dependencies to recompute the initial-box baseline. To evaluate a private full run, use `python -m examples.onepass.tracking runs/cli --out runs/tracking.csv`. For a shorter balanced comparison add `--rounds N` to select the first N complete runs. The [diagnostic](../../../examples/onepass/tracking.py) runs offline. The public credit tables contain no raw model responses.
