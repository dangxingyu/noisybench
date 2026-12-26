# Ordered frames · NoisyBench v49

[Interactive leaderboard](https://dangxingyu.github.io/noisybench/leaderboard/?lang=en#full) · [Excel workbook](https://github.com/dangxingyu/noisybench/raw/refs/heads/main/scores/v49/ordered/NoisyBench-v49-ordered.xlsx) · [Models](summary.csv) · [Questions](questions.csv)

The thirteen rows in the [model table](summary.csv) use each model's complete runs. Each trial contains ordered images in one client request with tools disabled. Astra and Sol ran through Codex CLI and both Opus models through Claude Code. A collaborator submitted the Gemini API run. See [request checks and exclusions](../#request-audit) before comparing clients.

## OpenRouter

Eight models completed three ordered runs each. Each run combines 60 verified Skeleton inputs with 225 additional inputs. All trials used 64 chronological frames, high reasoning effort, the same provider per model, no fallback and no tools. We checked two input-order controls on archived receipts. The [reports](openrouter/) list the routes and counts. The flag `complete_design` is false because the other three conditions were not run.

We preserved each failure and retried the same request body in a fresh context on the original route. We scored the first verifiable response, including wrong, invalid, truncated or empty answers. There were 13 unbilled rate limits on five trials and five further trials without a usable response or accounting record. The [retry log](transport.csv) lists one row per affected trial. All 10 were recovered. For Kimi K3 run 1 Q070, the original HTTP 200 lacked accounting details and no usable answer was recorded. Treating all five post-dispatch failures as zero instead would lower both Kimi scores by 0.13 percentage points and leave the rankings unchanged.

### Response audit

Counts below refer to the 855 scored trials per model across three ordered runs. A response can both reach the 8,192-token limit and have no final text. The two columns overlap. An empty answer scores zero. The last column counts resubmissions after transport errors or incomplete receipts, excluding rate limits. See [all failed attempts](transport.csv).

| Model | Reached limit | Empty answer | Resubmitted |
|---|---:|---:|---:|
| DeepSeek V4.1 Flash 1214 | 280 | 280 | 0 |
| GLM-5.3 Flash | 42 | 41 | 0 |
| GLM-5.4 | 15 | 10 | 0 |
| Gemma 4 31B | 32 | 25 | 0 |
| Kimi K3 | 141 | 140 | 2 |
| Kimi K3.1 Pro | 167 | 163 | 2 |
| MiniMax M3.1 Flash | 119 | 114 | 1 |
| Qwen4 35B A3B | 10 | 6 | 0 |

## Overall

The main leaderboard ranks models by mean credit across **255 ordered questions**. Each question has one vote. A 1-point improvement on any individual question changes the score by 100 / 255 percentage points.

```text
Overall = (172 × QA + 83 × Structured) / 255
Box credit = (visible mIoU + occlusion F1 + reappearance mIoU) / 3
```

Each structured question uses the bounded metric in the table below. Box tracking averages its three bounded metrics first. The QA tiers, additional diagnostic metrics and the Skeleton subset contribute no extra weight. Reconstruction runs under a separate protocol. We compute the same score independently for shuffled, still and text-only input to measure ablations. Only the ordered condition enters the ranking.

We introduced the composite after the original five models ran and before the additional eight full runs. It measures average task credit, so it can include partial credit. It is sensitive to the mix of tasks and makes no correction for guessing.

## Reading the columns

The two CSV files store scores between 0 and 1. The website and workbook display percentages. QA measures exact accuracy on 172 questions. Structured measures mean task credit on the other 83. A trial with no verified response after recovery or an invalid answer scores zero.

| Questions | Columns | How to read them |
| --- | --- | --- |
| 172 | QA and its three tiers | 82 basic, 40 cartoon, 50 detailed. The total weights each question equally. |
| 28 | Box mIoU, occlusion F1, reappearance mIoU | Three measurements on the same 28 tracking tasks. |
| 26 + 4 | Camera and object pose | 5° and 0.10 scene units. |
| 13 | Event time | Within 125 ms. |
| 6 | 3D trajectory | PCK at 2% of the initial depth. |
| 2 | Point tracking | Within 6 pixels on a 288 × 192 grid. |
| 2 + 2 | Planar rigid motion and translation | A quarter cell, with a 5° limit for rigid motion. |

The [question table](questions.csv) contains 255 distinct IDs and one main metric per question. Each model column preserves that metric. Average the corresponding `_overall_credit` column over all 255 rows to reproduce Overall. Only the 28 box tasks use a different value in this column. We average takes within each run, then average the completed runs for each question. Ten questions have four takes each. All other questions have one. The workbook adds 198 secondary tracking measurements, giving 453 question–metric pairs per model.

The first workbook table matches the default view. The second restricts every model to the same two runs. The last two tables repeat both comparisons using strict response formatting. By default QA accepts an unambiguous answer and tracking accepts [complete coordinate rows](../tracking/). The strict versions use the original format checks, including one JSON array for tracking. The two tracking formats use the same numeric thresholds.

## Reproduce the CSVs

From the repository root, run `python -B scores/v49/ordered/build.py --out /tmp/noisybench-ordered` with Python 3.11 or newer. This reads the published score tables and [question index](../../../INDEX.csv), verifies their denominators and recreates both CSVs. No paid requests, video downloads or model credentials are needed.
