# Ordered frames · NoisyBench v49

[Interactive leaderboard](https://dangxingyu.github.io/noisybench/leaderboard/?lang=en#full) · [Excel workbook](https://github.com/dangxingyu/noisybench/raw/refs/heads/main/scores/v49/ordered/NoisyBench-v49-ordered.xlsx) · [Models](summary.csv) · [Questions](questions.csv)

The five rows in the [model table](summary.csv) use each model's complete runs. Each trial contains ordered images in one client request with tools disabled. Astra and Sol ran through Codex CLI and both Opus models through Claude Code. A collaborator submitted the Gemini API run. See [request checks and exclusions](../#request-audit) before comparing clients.

## Reading the columns

The two CSV files store scores between 0 and 1. The website and workbook display percentages. The default ranking uses exact accuracy on 172 QA questions. The other 83 questions have their own metrics. A missed request or invalid answer scores zero.

| Questions | Columns | How to read them |
| --- | --- | --- |
| 172 | QA and its three tiers | 82 basic, 40 cartoon, 50 detailed. The total weights each question equally. |
| 28 | Box mIoU, occlusion F1, reappearance mIoU | Three measurements on the same 28 tracking tasks. |
| 26 + 4 | Camera and object pose | 5° and 0.10 scene units. |
| 13 | Event time | Within 125 ms. |
| 6 | 3D trajectory | PCK at 2% of the initial depth. |
| 2 | Point tracking | Within 6 pixels on a 288 × 192 grid. |
| 2 + 2 | Planar rigid motion and translation | A quarter cell, with a 5° limit for rigid motion. |

The [question table](questions.csv) contains 255 distinct IDs and one main metric per question. We average takes within each run, then average the completed runs for each question. Ten questions have four takes each. All other questions have one. The workbook adds 198 secondary tracking measurements, giving 453 question–metric pairs per model.

The first workbook table matches the default view. The second restricts every model to the same two runs. The last two tables repeat both comparisons using strict response formatting. By default QA accepts an unambiguous answer and tracking accepts [complete coordinate rows](../tracking/). The strict versions use the original format checks, including one JSON array for tracking. The two tracking formats use the same numeric thresholds.

## Reproduce the CSVs

From the repository root, run `python -B scores/v49/ordered/build.py --out /tmp/noisybench-ordered` with Python 3.11 or newer. This reads the published score tables and [question index](../../../INDEX.csv), verifies their denominators and recreates both CSVs. No paid requests, video downloads or model credentials are needed.
