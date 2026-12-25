# NoisyBench v49 full results

[Interactive results](https://dangxingyu.github.io/noisybench/leaderboard/?lang=en#full) · [Protocol](../../docs/protocol.md) · [Question index](../../INDEX.csv) · [Scoring code](../../report.py)

These runs cover **255 questions**. The first table reports accuracy on the 172 exact-match questions. Each linked JSON also reports the other 83 questions by task and metric. Reconstruction has its own protocol.

## Answer match

| Model | Ordered % | Shuffled % | Still % | Text % | Gap in pp |
|---|---:|---:|---:|---:|---:|
| [gpt-6.3-astra](astra.json) | 56.98 | 44.67 | 25.82 | 27.71 | +12.31 |
| [gpt-6.2-sol](sol.json) | 47.04 | 38.03 | 26.02 | 23.16 | +9.01 |

Gap is ordered minus shuffled. We average four videos within each of ten scene questions, then weight all questions equally across three runs. Each condition has 202 exact-match inputs and 83 structured inputs per run. The still condition uses one sampled image per clip. See [how each input is built](../../observer.py).

See the [tracking format audit](tracking/) for strict arrays, one-row-per-line responses and a static-box baseline. The 172-question exact-match table is unaffected.

## Request audit

Each row links to the trial credits. The last four columns count excluded trials in the named condition, out of 855 assignments each.

| Model | Client | Verified | Ordered | Shuffled | Still | Text |
|---|---|---:|---:|---:|---:|---:|
| [gpt-6.3-astra](astra.csv) | Codex CLI 0.179.0 | 3,256/3,420 | 51 | 58 | 39 | 16 |
| [gpt-6.2-sol](sol.csv) | Codex CLI 0.179.0 | 3,259/3,420 | 61 | 53 | 20 | 27 |

Each process used a fresh context at high effort. The host supplied the prompt and up to 64 PNGs together. The client ran two unscored image-order controls per model before scoring. Accepted trials require evidence of one inference request and no tool calls. Codex ran with the [pinned CLI adapter](https://github.com/dangxingyu/noisybench/tree/6dc602464d326a05d4d6368589c1a8a02b285061/examples/onepass) on Linux.

All assignments have a recorded status. Some Codex traces contained multiple request events. These events alone cannot tell us how often the provider performed inference. We marked those trials `excluded` and gave them zero credit without repeating them. `complete_design` is false for any series with exclusions. Format errors and abstentions also score zero and have their own status. Model outputs and session identifiers are omitted.

## Sensitivity to exclusions

Keep a question in a given run only when both ordered and shuffled observations passed the request check for every take. Retain invalid answers as zero. Average over the remaining runs of each question, then over questions. The retained sets can differ across models. This is a diagnostic for the order gap, not a ranking on a shared subset.

| Model | Question–run pairs | Questions | Ordered % | Shuffled % | Gap in pp |
|---|---:|---:|---:|---:|---:|
| gpt-6.3-astra | 436/516 | 171/172 | 61.11 | 48.42 | +12.69 |
| gpt-6.2-sol | 438/516 | 171/172 | 50.24 | 39.89 | +10.36 |

## Recompute offline

From the repository root, Python 3.11 or later can check these scores without video files, credentials or third-party packages.

```bash
python scores/v49/verify.py
```

The checker verifies the trial grid against `INDEX.csv`, checks all published bounded metrics by format, and recomputes both grading rules and the paired comparison. Each CSV has 11,592 data rows because a trial can have multiple metrics and is graded twice. Use a single `rule` and `metric` before counting trials. This checks aggregation from the released credits. It cannot authenticate a provider or regrade private replies.

Code is covered by the [MIT license](../../LICENSE). [Data terms](../../DATA_TERMS.md) cover the benchmark material.
