# NoisyBench v50 · results

[Live results](https://dangxingyu.github.io/noisybench/#results) · [Table](results.csv) · [Breakdown](breakdown.csv) · [Frame answers](answers.jsonl) · [Protocol](../../docs/motion.md) · [Astra video](native/README.md)

## Recompute the table

Run these commands from the repository root after installing the dependencies. They use the scored responses and local answer keys. No video download, model call or account is required.

```sh
python motion_board.py > /tmp/noisybench-results.csv
python motion_board.py --breakdown > /tmp/noisybench-breakdown.csv
python motion_board.py --syntax-audit > /tmp/noisybench-syntax.csv
diff -u scores/v50/results.csv /tmp/noisybench-results.csv
diff -u scores/v50/breakdown.csv /tmp/noisybench-breakdown.csv
diff -u scores/v50/syntax.csv /tmp/noisybench-syntax.csv
```

The default scorer also validates the [native video records](native/README.md) and adds one Astra row to Overall and Skeleton. Run `python motion_board.py --frames-only` to reproduce the original fixed-frame table.

The [per-input index](../../INDEX.csv) joins to `answers.jsonl` by `id`. Each line identifies a model, input condition, repetition, question and input fingerprint. Each condition contains a complete set of unique questions. The calculator rejects wrong fingerprints, skipped or repeated questions and unmatched controls. The [test suite](../../tests/test_release_motion.py) checks the design with local fixtures.

## Revision during collection

The 28 tracking tasks use a [shared query grid](../../docs/motion.md#where-the-tracking-clock-starts). We withdrew all 54 responses collected on an earlier grid after finding a timing shortcut. The next revision corrected the background clock in 32 cartoon takes, included shoes and hands in the rower mask, and reassigned four tracking windows. These changes affected 48 of the 627 distinct input and condition pairs, including eight descriptions. We withdrew all 149 responses already collected on those pairs. The two withdrawals are disjoint.

At the second revision we kept 1,166 responses whose ordered image packets, prompts, references, groups and model settings matched the final version. A missing or changed receipt cannot be reused. These are counts at revision time. The released data include only final-version results from complete passes.

A rate limit repeatedly interrupted DeepSeek V4.1 Flash 1214 on Fireworks. We set aside the entire unfinished run, including all 89 completed inputs. Of those, 44 had carried over from the preceding stimulus revision. We restarted the model on Together via OpenRouter after four out-of-benchmark order controls passed. Only Together responses count for this model. All other routes stayed fixed.

### Numeric answers

While reviewing early responses we found that the prompts asked for rows of coordinates without requiring an outer JSON array. The initial reader rejected correctly shaped rows separated by newlines. We added [a syntax check](../../motion_syntax.py) for the full reply, applied to every model and every repetition. It can read a single JSON fence, a labeled frame or count, numeric tuples, a named rotation and translation pair, or explicit numeric rows. It never fills in rows, reorders coordinates, rounds a prediction or chooses between competing answers. The geometry checks and error thresholds stay the same.

The [syntax audit](syntax.csv) reports changes in validity and credit by model, condition and pass. It keeps the original scalar extraction rules in both columns. For recovered records the final numeric response retains its original syntax so the change is reproducible. No model was run again on account of a formatting error.

## Read the numbers

| Study | Unit | Compared inputs | Summary |
|---|---|---|---|
| Overall | 255 groups | 241 changing backgrounds and 44 point-light controls | Normalized scores, averaged within group and then across groups |
| Skeleton | 30 groups | 60 of the same requests | Subset of Overall |
| Background | 23 groups | 53 paired inputs | Dynamic minus fixed, in percentage points |
| Camera | 26 groups | Four paths per scene, with synchronized viewpoints | RGB minus noise, in percentage points |
| Open QA | 75 scenes | One response per scene | Mean of subject, action and change credits |

The rows `qa_dynamic` (68 scenes) and `qa_sparse` (7 scenes) partition the same 75 Open QA responses. The weighted average of the two scores, with the scene counts as weights, gives `qa`. Point lights and dynamic noise use different scenes. Their difference does not isolate the effect of changing a background. The Background panel provides that paired comparison.

Each primary pass is one independent, ordered evaluation. If a model has multiple complete passes, each gets equal weight. The background and camera comparisons both reuse the first primary pass to match a single control. The scores for the two diagnostic comparisons and Open QA do not add weight to Overall. Camera questions already occur in the primary evaluation.

`breakdown.csv` partitions Overall separately by cue, response format, scene, signal and visual tier. For one model, the group counts in each partition sum to 255. Weight the subset scores by those group counts to recover Overall, up to rounding. Each score uses a 0–100 scale. `invalid`, `empty` and `length_limit` count individual responses across all included repetitions. These flags can overlap. A response at the output limit may still be valid if the strict parser accepts the complete payload.

## Inputs and scoring

In each fixed-frame trial, the model receives the question plus 64 ordered PNGs in one fresh request with tools disabled. No optical flow, difference images, clean answer views or previous turns accompany a primary input. RGB appears only in the camera control. Shuffled input is outside this release.

- [Astra native video](native/README.md) uses the Responses API with one hosted video read, compression off. It covers the same source intervals and questions. The server samples by time, so its timestamps can differ from the PNG grid.
- The 64-frame runs of Astra and Sol use Codex CLI. Both Opus models use Claude Code. The CLI checks one request, one prompt and zero tools. Model effort is high. [CLI example](../../examples/motion_cli.py)
- Open-weight models use direct image requests with high reasoning effort, a 32,768-token output ceiling and one [pinned route](../../protocol/v50/routes.json) per model. No fallback provider is allowed. [Request example](../../examples/motion_router.py)
- A failed transport or a run without the required request evidence is excluded and retried. Once an answer arrives through the protocol, it is final. Empty or malformed answers earn zero. For fixed-frame objective trials the saved value is the extracted answer, with invalid payloads reduced to an empty string. The `empty` flag distinguishes a delivered blank from a parse failure. The export excludes internal reasoning, client logs and account identifiers.
- For descriptions, a separate model sees three reference facts and the candidate text. GPT 6.2 Sol judges the other models. GPT 6.3 Astra judges Sol. `evidence` contains an exact extract from the candidate for each awarded fact and `null` otherwise. The local calculator verifies the quotations and replays the recorded decisions. It does not repeat the semantic judgment.

All displayed models completed the indicated panel. Cross-model differences also reflect the serving route, image processing and decoding. The fixed versus dynamic background and RGB versus noise comparisons hold the question and sample times fixed. The native versus PNG comparison changes the serving path and sampling policy.
