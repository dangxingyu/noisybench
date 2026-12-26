# NoisyBench v49 full results

[Interactive results](https://dangxingyu.github.io/noisybench/leaderboard/?lang=en#full) · [Protocol](../../docs/protocol.md) · [Question index](../../INDEX.csv) · [Scoring code](../../report.py)

[Ordered results for all 255 questions](ordered/) · [Model comparison](ordered/summary.csv) · [Question-by-question scores](ordered/questions.csv)

## Overall · ordered frames

Each of the **255 questions** contributes once. [Overall](ordered/) combines 172 QA and 83 structured questions, with three equally weighted components per box tracking question. The scores below use all complete runs and accept complete tracking rows. Reconstruction has its own protocol.

| Model | Runs | Overall % | QA % | Structured % |
|---|---:|---:|---:|---:|
| GPT-6.3 Astra | 3 | **41.31** | 56.98 | 8.85 |
| Claude Opus 5.6 | 2 | 39.96 | 55.09 | 8.62 |
| GPT-6.2 Sol | 3 | 34.19 | 47.04 | 7.56 |
| Claude Opus 5.5 | 2 | 33.92 | 46.08 | 8.73 |
| Gemini 4 Neon | 3 | 33.26 | 45.93 | 6.99 |
| Kimi K3.1 Pro | 3 | 30.28 | 42.78 | 4.39 |
| Kimi K3 | 3 | 26.40 | 36.58 | 5.30 |
| DeepSeek V4.1 Flash 1214 | 3 | 24.95 | 34.45 | 5.27 |
| GLM-5.4 | 3 | 24.87 | 34.01 | 5.94 |
| GLM-5.3 Flash | 3 | 23.79 | 31.88 | 7.02 |
| MiniMax M3.1 Flash | 3 | 23.70 | 33.67 | 3.04 |
| Gemma 4 31B | 3 | 21.98 | 29.60 | 6.19 |
| Qwen4 35B A3B | 3 | 21.45 | 28.54 | 6.76 |

Eight models evaluated through OpenRouter completed three ordered runs of 285 inputs each. For the 779 responses that reached the output limit without returning text, the leaderboard uses [one fresh response per affected trial](ordered/#empty-answers) with a higher limit. All nonempty responses retain their original scores. The standalone Skeleton results are unchanged. The four-condition comparisons below cover the other five models.

The following comparisons isolate accuracy on the 172 exact-match questions.

## Answer match

| Model | Runs | Ordered % | Shuffled % | Still % | Text % | Gap in pp |
|---|---:|---:|---:|---:|---:|---:|
| [gpt-6.3-astra](astra.json) | 3 | 56.98 | 44.67 | 25.82 | 27.71 | +12.31 |
| [gpt-6.2-sol](sol.json) | 3 | 47.04 | 38.03 | 26.02 | 23.16 | +9.01 |
| [claude-opus-5-5](opus55.json) | 2 | 46.08 | 34.30 | 27.76 | 25.29 | +11.77 |
| [claude-opus-5-6](opus56.json) | 2 | 55.09 | 42.88 | 27.11 | 24.35 | +12.21 |
| [gemini-4-neon-xhigh](neon.json) | 3 | 45.93 | 40.12 | 26.07 | 26.41 | +5.81 |

Gap is ordered minus shuffled. We average four videos within each of ten scene questions, then weight all questions equally across the reported runs. Each condition has 202 exact-match inputs and 83 structured inputs per run. The still condition uses one sampled image per clip. See [how each input is built](../../observer.py).

## Matched runs

Claude Code runs share a usage limit. The table above counts only rounds that cover all 285 inputs in all four conditions. The comparison below uses the first two rounds for every model, including the same frame indices and shuffles. Run `python scores/v49/verify.py --rounds 2` to check it.

| Model | Ordered % | Shuffled % | Still % | Text % | Gap in pp |
|---|---:|---:|---:|---:|---:|
| gpt-6.3-astra | 57.19 | 44.55 | 24.93 | 28.05 | +12.65 |
| gpt-6.2-sol | 46.51 | 36.99 | 25.29 | 22.38 | +9.52 |
| claude-opus-5-5 | 46.08 | 34.30 | 27.76 | 25.29 | +11.77 |
| claude-opus-5-6 | 55.09 | 42.88 | 27.11 | 24.35 | +12.21 |
| gemini-4-neon-xhigh | 46.37 | 40.55 | 26.38 | 26.45 | +5.81 |

See the [tracking format audit](tracking/) for strict arrays, one-row-per-line responses and a static-box baseline. The 172-question exact-match table is unaffected.

## Request audit

Each row links to trial credits. The retained count includes responses with invalid formats. The last four columns count excluded trials in the named condition, with 285 inputs per condition per run.

| Model | Client | Retained | Ordered | Shuffled | Still | Text |
|---|---|---:|---:|---:|---:|---:|
| [gpt-6.3-astra](astra.csv) | Codex CLI 0.179.0 | 3,256/3,420 | 51 | 58 | 39 | 16 |
| [gpt-6.2-sol](sol.csv) | Codex CLI 0.179.0 | 3,259/3,420 | 61 | 53 | 20 | 27 |
| [claude-opus-5-5](opus55.csv) | Claude Code 2.1.356 | 2,278/2,280 | 0 | 0 | 0 | 2 |
| [claude-opus-5-6](opus56.csv) | Claude Code 2.1.356 | 2,261/2,280 | 9 | 5 | 2 | 3 |
| [gemini-4-neon-xhigh](neon.csv) | API · xhigh | 3,412/3,420 | 3 | 2 | 2 | 1 |

For Codex and Claude Code, each process used a fresh context at high effort. Both clients ran two unscored image-order controls per model. The client sent the prompt and up to 64 PNGs together. Retained CLI trials require evidence of one inference request and no tool calls. Codex ran with the [pinned CLI adapter](https://github.com/dangxingyu/noisybench/tree/6dc602464d326a05d4d6368589c1a8a02b285061/examples/onepass) on Linux. Claude Code ran in an isolated macOS workspace with the same packets. The local cost guard tracks usage separately from the single-request checks.

Every reported cell has a recorded status. Some CLI traces contained multiple request events. These events alone cannot tell us how often the provider performed inference. Trials that failed the request checks are marked `excluded` and receive zero credit, with no replacement answer. `all_assigned` records whether the table covers all three planned runs. `complete_design` also requires zero exclusions. Format errors and abstentions also score zero and have their own status. Model outputs and session identifiers are omitted.

### Gemini 4 Neon

This external submission used an API at **xhigh** with tools disabled. It covers 3,420 inputs across three rounds. We checked the 3,420 packet fingerprints, frame counts totaling 110,394 images and all prompts against v49, then regraded the final answers. The resulting 11,592 per-metric entries matched the submitted report before the request check. The archive did not include the two separate image-order controls used by the CLI adapters. We can check the submission records but cannot independently observe how the provider processed each request.

Eight interrupted streams were retried. Those eight trials receive zero credit in all tables, including the tracking diagnostic. This adjustment left every official bounded metric unchanged. Usage records for 1,501 trials contain an initial prompt count and more than 65,536 completion tokens, consistent with provider-side continuation. Five of those also had a transport retry. We count requests at the client boundary. The input protocol uses fixed images. The inference budgets differ across models.

The [One-shot Skeleton row](https://dangxingyu.github.io/noisybench/leaderboard/?lang=en&board=one-shot&model=Neon#qa) uses the 720 existing records for the 30 groups marked in INDEX.csv. It includes one of the eight exclusions. No separate original-harness run was submitted. Run `python scores/v49/verify.py --skeleton` to extract these groups from each full evaluation. Earlier Skeleton results for other clients are separate runs.

## Order gap by visual tier

Each gap below is ordered accuracy minus shuffled accuracy in percentage points. The last column measures how often the model gets all four takes of a scene question correct in the same ordered run. There are ten such questions per run. These descriptive comparisons use the answer-match rule and include excluded trials at zero. Run `python scores/v49/verify.py --breakdown` for all four input conditions by tier.

| Model | Basic · 82 | Cartoon · 40 | Detailed · 50 | All four correct % |
|---|---:|---:|---:|---:|
| gpt-6.3-astra | +17.89 | +10.00 | +5.00 | 40.00 |
| gpt-6.2-sol | +17.89 | +1.67 | +0.33 | 0.00 |
| claude-opus-5-5 | +22.56 | +2.50 | +1.50 | 0.00 |
| claude-opus-5-6 | +20.12 | +2.50 | +7.00 | 0.00 |
| gemini-4-neon-xhigh | +13.82 | -0.83 | -2.00 | 3.33 |

## Sensitivity to exclusions

Keep a question in a given run only when both ordered and shuffled observations passed the request check for every take. Retain invalid answers as zero. Average over the remaining runs of each question, then over questions. The retained sets can differ across models. This is a diagnostic for the order gap, not a ranking on a shared subset.

| Model | Question–run pairs | Questions | Ordered % | Shuffled % | Gap in pp |
|---|---:|---:|---:|---:|---:|
| gpt-6.3-astra | 436/516 | 171/172 | 61.11 | 48.42 | +12.69 |
| gpt-6.2-sol | 438/516 | 171/172 | 50.24 | 39.89 | +10.36 |
| claude-opus-5-5 | 344/344 | 172/172 | 46.08 | 34.30 | +11.77 |
| claude-opus-5-6 | 341/344 | 172/172 | 55.38 | 42.88 | +12.50 |
| gemini-4-neon-xhigh | 512/516 | 172/172 | 46.03 | 40.21 | +5.81 |

## Recompute offline

From the repository root, Python 3.11 or later can check these scores without video files, credentials or third-party packages.

```bash
python scores/v49/verify.py
```

The checker verifies the trial grid against `INDEX.csv`, checks all published bounded metrics by format, and recomputes both grading rules and the paired comparison. Each CSV has 3,864 data rows per run because a trial can have multiple metrics and is graded twice. Use a single `rule` and `metric` before counting trials. This checks aggregation from the released credits. It cannot authenticate a provider or regrade private replies.

Code is covered by the [MIT license](../../LICENSE). [Data terms](../../DATA_TERMS.md) cover the benchmark material.
