# Ordered frames · NoisyBench v49

> Archived protocol. For the current inputs, results and examples, use the [v50 guide](../../../docs/motion.md).

[Interactive leaderboard](https://dangxingyu.github.io/noisybench/leaderboard/?lang=en#full) · [Excel workbook](https://github.com/dangxingyu/noisybench/raw/refs/heads/main/scores/v49/ordered/NoisyBench-v49-ordered.xlsx) · [Models](summary.csv) · [Questions](questions.csv)

The thirteen rows in the [model table](summary.csv) use each model's complete runs. Each request contains ordered images with tools disabled. The OpenRouter rows include the [empty-answer retries](#empty-answers) described below. Astra and Sol ran through Codex CLI and both Opus models through Claude Code. A collaborator submitted the Gemini API run. See [request checks and exclusions](../#request-audit) before comparing clients.

## OpenRouter

Eight models completed three ordered runs each. Each run covers 60 Skeleton inputs and 225 additional inputs. All requests used 64 chronological frames, high reasoning effort, a fixed provider per model, no fallback and no tools. The [reports](openrouter/) record the provider and input counts. The other three input conditions were not run.

### Empty answers

We kept all 6,061 nonempty responses, including incorrect, malformed and truncated answers. The other 779 responses reached the output limit without returning any final text. We repeated each of these once in a fresh context with the same request except for `max_tokens`, which increased from 8,192 to 32,768. The replacement always counts, including zeros. Each trial still contributes exactly one response to its original run. This policy applied to the eight OpenRouter rows only.

Of the 779 replacements, 678 contained text, 616 met the default format rules and 251 earned at least partial credit. The remaining 101 empty responses scored zero. The [trial log](empty-retries.csv) identifies each replacement by model, repetition and input. The [original results](https://github.com/dangxingyu/noisybench/tree/16b5751a7b7cc00619a03e325e7e1cf50fd5cbdd/scores/v49/ordered) use the first verified responses throughout. The score change also reflects fresh sampling.

| Model | Empty at first | Returned text | Still empty | Reached limit in scored set |
|---|---:|---:|---:|---:|
| DeepSeek V4.1 Flash 1214 | 280 | 244 | 36 | 36 |
| GLM-5.3 Flash | 41 | 36 | 5 | 6 |
| GLM-5.4 | 10 | 10 | 0 | 5 |
| Gemma 4 31B | 25 | 25 | 0 | 7 |
| Kimi K3 | 140 | 139 | 1 | 2 |
| Kimi K3.1 Pro | 163 | 148 | 15 | 19 |
| MiniMax M3.1 Flash | 114 | 70 | 44 | 50 |
| Qwen4 35B A3B | 6 | 6 | 0 | 4 |

Each row covers 855 scored trials. The final column includes truncated responses with text. In each report, `transport.new` and `transport.reused` describe the original inputs. The `empty_retry` section records how many responses were replaced, including the Skeleton subset. The standalone Skeleton results retain their original protocol.

### Transport failures

The [transport log](transport.csv) records failed requests by stage. We resubmitted identical requests when the provider returned no verifiable response. The initial stage had 13 rate limits on five inputs and five further failures. One follow-up for GLM-5.3 Flash received HTTP 520. All 11 inputs were recovered. The log's finish status and credit refer to the first verified response within that stage. A later empty-answer retry can change the final credit. Reports list transport recoveries after dispatch under `recovered`.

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

From the repository root, run `python -B scores/v49/ordered/build.py --out /tmp/noisybench-ordered` with Python 3.11 or newer. This reads the published score tables and [question index](../../../protocol/v49/INDEX.csv), verifies their denominators and recreates both CSVs. No paid requests, video downloads or model credentials are needed.
