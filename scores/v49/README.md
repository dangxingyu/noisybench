# NoisyBench v49 full results

[Interactive results](https://dangxingyu.github.io/noisybench/leaderboard/?lang=en#full) · [Protocol](../../docs/protocol.md) · [Question index](../../INDEX.csv) · [Scoring code](../../report.py)

These runs cover **255 questions**. The first table reports accuracy on the 172 exact-match questions. Each linked JSON also reports the other 83 questions by task and metric. Reconstruction has its own protocol.

## Answer match

| Model | Runs | Ordered % | Shuffled % | Still % | Text % | Gap in pp |
|---|---:|---:|---:|---:|---:|---:|
| [gpt-6.3-astra](astra.json) | 3 | 56.98 | 44.67 | 25.82 | 27.71 | +12.31 |
| [gpt-6.2-sol](sol.json) | 3 | 47.04 | 38.03 | 26.02 | 23.16 | +9.01 |
| [claude-opus-5-5](opus55.json) | 1 | 44.48 | 35.90 | 27.91 | 24.71 | +8.58 |
| [claude-opus-5-6](opus56.json) | 1 | 54.94 | 44.48 | 25.58 | 24.42 | +10.47 |

Gap is ordered minus shuffled. We average four videos within each of ten scene questions, then weight all questions equally across the reported runs. Each condition has 202 exact-match inputs and 83 structured inputs per run. The still condition uses one sampled image per clip. See [how each input is built](../../observer.py).

## Matched runs

Claude Code runs share a usage limit. The table above counts only rounds that cover all 285 inputs in all four conditions. The comparison below uses the first round for every model, including the same frame indices and shuffles. Run `python scores/v49/verify.py --rounds 1` to check it.

| Model | Ordered % | Shuffled % | Still % | Text % | Gap in pp |
|---|---:|---:|---:|---:|---:|
| gpt-6.3-astra | 56.40 | 41.86 | 24.56 | 27.33 | +14.53 |
| gpt-6.2-sol | 49.56 | 39.68 | 26.60 | 23.69 | +9.88 |
| claude-opus-5-5 | 44.48 | 35.90 | 27.91 | 24.71 | +8.58 |
| claude-opus-5-6 | 54.94 | 44.48 | 25.58 | 24.42 | +10.47 |

See the [tracking format audit](tracking/) for strict arrays, one-row-per-line responses and a static-box baseline. The 172-question exact-match table is unaffected.

## Request audit

Each row links to the trial credits. The last four columns count excluded trials in the named condition, with 285 inputs per condition per run.

| Model | Client | Verified | Ordered | Shuffled | Still | Text |
|---|---|---:|---:|---:|---:|---:|
| [gpt-6.3-astra](astra.csv) | Codex CLI 0.179.0 | 3,256/3,420 | 51 | 58 | 39 | 16 |
| [gpt-6.2-sol](sol.csv) | Codex CLI 0.179.0 | 3,259/3,420 | 61 | 53 | 20 | 27 |
| [claude-opus-5-5](opus55.csv) | Claude Code 2.1.356 | 1,139/1,140 | 0 | 0 | 0 | 1 |
| [claude-opus-5-6](opus56.csv) | Claude Code 2.1.356 | 1,134/1,140 | 4 | 2 | 0 | 0 |

Each process used a fresh context at high effort. The host supplied the prompt and up to 64 PNGs together. The client ran two unscored image-order controls per model before scoring. Accepted trials require evidence of one inference request and no tool calls. Codex ran with the [pinned CLI adapter](https://github.com/dangxingyu/noisybench/tree/6dc602464d326a05d4d6368589c1a8a02b285061/examples/onepass) on Linux. Claude Code ran in an isolated macOS workspace with the same packets. The local cost guard tracks usage separately from the single-request checks.

Every reported cell has a recorded status. Some traces contained multiple request events. These events alone cannot tell us how often the provider performed inference. Trials that failed the request checks are marked `excluded` and receive zero credit without a retry. `all_assigned` records whether the table covers all three planned runs. `complete_design` also requires zero exclusions. Format errors and abstentions also score zero and have their own status. Model outputs and session identifiers are omitted.

## Order gap by visual tier

Each gap below is ordered accuracy minus shuffled accuracy in percentage points. The last column measures how often the model gets all four takes of a scene question correct in the same ordered run. There are ten such questions per run. These descriptive comparisons use the answer-match rule and include excluded trials at zero. Run `python scores/v49/verify.py --breakdown` for all four input conditions by tier.

| Model | Basic · 82 | Cartoon · 40 | Detailed · 50 | All four correct % |
|---|---:|---:|---:|---:|
| gpt-6.3-astra | +17.89 | +10.00 | +5.00 | 40.00 |
| gpt-6.2-sol | +17.89 | +1.67 | +0.33 | 0.00 |
| claude-opus-5-5 | +20.73 | -2.50 | -2.50 | 0.00 |
| claude-opus-5-6 | +19.51 | -2.50 | +6.00 | 0.00 |

## Sensitivity to exclusions

Keep a question in a given run only when both ordered and shuffled observations passed the request check for every take. Retain invalid answers as zero. Average over the remaining runs of each question, then over questions. The retained sets can differ across models. This is a diagnostic for the order gap, not a ranking on a shared subset.

| Model | Question–run pairs | Questions | Ordered % | Shuffled % | Gap in pp |
|---|---:|---:|---:|---:|---:|
| gpt-6.3-astra | 436/516 | 171/172 | 61.11 | 48.42 | +12.69 |
| gpt-6.2-sol | 438/516 | 171/172 | 50.24 | 39.89 | +10.36 |
| claude-opus-5-5 | 172/172 | 172/172 | 44.48 | 35.90 | +8.58 |
| claude-opus-5-6 | 170/172 | 170/172 | 55.00 | 44.41 | +10.59 |

## Recompute offline

From the repository root, Python 3.11 or later can check these scores without video files, credentials or third-party packages.

```bash
python scores/v49/verify.py
```

The checker verifies the trial grid against `INDEX.csv`, checks all published bounded metrics by format, and recomputes both grading rules and the paired comparison. Each CSV has 3,864 data rows per run because a trial can have multiple metrics and is graded twice. Use a single `rule` and `metric` before counting trials. This checks aggregation from the released credits. It cannot authenticate a provider or regrade private replies.

Code is covered by the [MIT license](../../LICENSE). [Data terms](../../DATA_TERMS.md) cover the benchmark material.
