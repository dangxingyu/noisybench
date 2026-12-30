# Evaluation protocol · v49

> Archived protocol. For the current inputs, results and examples, use the [v50 guide](../docs/motion.md).

## Assignment

[INDEX.csv](../protocol/v49/INDEX.csv) lists one row per trial. The QA bank has 285 rows. Nine further rows describe the independent detailed reconstruction track. The [M18 reconstruction](reconstruction.md) uses the chase scene from the cartoon tier and is a separate demonstration.

Use `study.py` for comparisons on fixed English inputs. The full schedule extends the existing Skeleton schedule. All 720 Skeleton presentations retain their original input fingerprints.

| `--subset` | Assigned trials | Scoring unit |
|---|---:|---|
| `demo` | 1 | B28 |
| `skeleton` | 60 | 30 questions, including 10 four-take questions |
| `exact` | 202 | 172 questions with exact targets |
| `structured` | 83 | Numeric, pose, tracking and trajectory metrics by output type |
| `full` | 285 | Overall across 255 questions with both sets of metrics |

The 30 Skeleton questions comprise 10 basic, 10 intermediate and 10 detailed questions. Its 60 answers include 57 option letters, two side labels and one four-character string. A universal four-choice chance level does not apply.

## Matching the v49 frames across platforms

The 40 intermediate clips (M01–M40) are neutral-chroma YUV420P. Default H.264 to BGR conversion rounded the same Y samples differently on two tested CPUs. We now read the original 8-bit Y plane via the pinned OpenCV FFmpeg backend and map each value to `clip(floor((4769 × Y − 81520) / 4096), 0, 255)` in all three output channels. This reproduces the original v49 observations. The videos, timestamps, expected pixel hashes and PNG hashes are unchanged. Other clips retain the standard decode path.

Use the current `main` code with the v49 release data. If you downloaded the clips already, update the code in place. Run `python study.py verify --subset full --jobs 4` to check all 3,420 packets. A mismatch stops verification.

## Fixed observation protocol

Each trial gets one fresh conversation, one prompt and one ordered array of zero or more images. In a one-pass comparison, send a single inference request and accept only its final answer. Repetitions are independent runs. Use the same model, decoding settings, parser and route across conditions. Keep tools disabled. Fixed images, native video and interactive video access are separate observations.

| `--arm` | Images | Presentation |
|---|---:|---|
| `ordered` | 64 | Ascending sample times |
| `shuffle` | 64 | Same images, permuted within each explicitly paired clip |
| `still` | 1 or 2 | One per explicitly paired clip, otherwise one total |
| `text` | 0 | Identical question and public parameters |

The source clock is 60 Hz. A 64-image packet samples a variable duration. It is not a 64-frame 60 Hz movie. [Observer code](../observer.py) selects uniform samples or preserves explicitly requested times. Synchronized trajectories use the same 32 positions in each half. Still images sample different thirds over the three repetitions. Corresponding inputs across models are identical. The sorted reference grid is fixed across conditions on structured tasks. No per-image timestamps, permutation keys, raw filenames or hidden cut metadata go to the model.

```bash
python study.py export Q061 runs/one --arm shuffle --rep 2
python study.py export Q054 runs/two --arm ordered --rep 1
python study.py verify --subset full --jobs 4
```

A complete validation covers **3,420 packets and 110,394 presented images**, counting repeats. It does not send model requests. The locked decoder fails on a changed byte stream. Use the pinned environment to compare fingerprints.

For original MP4 files, full-rate frames or bilingual inspection, use the independent raw export path. This changes the input protocol. A raw export includes public input metadata. Keep packaging and scoring metadata on the host.

```bash
python bench.py list --scope tracking
python bench.py export Q061 runs/video --mode video
python bench.py export Q054 runs/frames --mode frames --frames 64 --policy query
python bench.py export Q045 runs/zh --lang zh --mode text
```

## Submitting predictions

Use a separate UTF-8 JSONL file for each model, condition and repetition. Each line contains exactly `id` and `answer`. The host adds the trial label or opaque ID. A string stays quoted, including numeric text with leading zeros. Numeric coordinates, lists and objects use JSON values. Use `null` to abstain. The following example is illustrative.

```json
{"id":"Q061","answer":"A"}
{"id":"Q061-2","answer":"B"}
{"id":"Q061-3","answer":"C"}
{"id":"Q061-4","answer":"D"}
```

```bash
python study.py score --subset skeleton predictions.jsonl
python study.py score --subset full predictions.jsonl
python bench.py score quartet.jsonl --ids Q061 Q061-2 Q061-3 Q061-4
```

Use the command matching the assignment. The scorer rejects duplicate and unassigned IDs. Missing, invalid and abstained answers stay in the assigned denominator for bounded metrics. `mean_valid_only` covers only defined numeric errors. Report coverage alongside it. An incomplete transport run should be identified as incomplete.

## Reading a result

- `exact_question_macro` averages the four takes of a scene question before averaging questions. `exact_trial_micro` gives each input one vote. `scene_quartets.all_four` checks all four takes of a complete quartet. For mixed banks see `exact_subset`. Average independent repetition scores after scoring each repetition.
- `by_format`, `by_level`, `by_motion_cue` and `by_task_id` expose question-level breakdowns. `by_trial` retains input-level statistics. For the v49 full set, `report.py` also returns `overall_255` and `structured_83` for each condition. Only bounded credits enter these scores. Raw errors and the separate mesh track stay out of the average.
- **Event time** uses a 125 ms tolerance, at most seven whole frames at 60 Hz. **Planar motion** uses a quarter cell and, for SE(2), 5°. **Pose** uses 5° and 0.10 translation units. Camera transforms map j to i using a unit baseline.
- **Point tracking** requires all 286 rows on Q045 and Q046, even with 64 sampled inputs. Visibility covers every frame. On reference-visible centres the six-pixel threshold is measured on a 288 × 192 evaluation grid as specified in the question.
- **Box tracking** queries eight frames in each of 28 trials. Return a zero box during total occlusion. Right and bottom coordinates are exclusive. Report mIoU on visible instances, visibility and occlusion F1, and recovery on reappearance.
- **3D trajectory** requires seven points after the seed. `PCK_2pct` uses 2% of initial depth. Also report average and final displacement error.

[Scoring implementation](../benchmark/harness/suite.py) · [Aggregation](../benchmark/bench.py) · [Visual guide](https://dangxingyu.github.io/noisybench/metrics/?lang=en)

## Overall

For each full-set condition, compute the mean of the 172 question-level exact credits and the 83 question-level structured credits, with equal weight for each question. Each of the 28 box questions uses the mean of visible mIoU, occlusion F1 and reacquisition mIoU. [All eight task definitions](../scores/v49/ordered/) and [weights](../scores/v49/overall.py) are public.

`overall_ordered_minus_shuffle_pp` gives the paired gap for this score. The existing `ordered_minus_shuffle_pp` remains the QA-only gap. The main ranking uses ordered inputs. The online score for archived predictions defaults to [accepting complete coordinate rows](../scores/v49/tracking/). Standard `report.py` uses the submitted structured arrays. Compare it with **Strict JSON** on the site, keeping the QA rule matched.

## Answer match

`study.py run` parses each completed reply two ways before scoring. **Strict** uses the specified output format. **Answer match** additionally accepts unambiguous answers for choice, left/right and four-character text, using the [same extractor](../benchmark/harness/extract.py) as the public Skeleton comparison. For example, `**B**` can receive credit for B in answer match. Conflicting options such as `A or B` receive no credit. Both modes use the same scorer, answer key, trial weights and denominator. Structured outputs use the strict submission in both modes.

Adapters should return the complete final text to let both parsers see the same input. Fail the run on a transport interruption or truncated response. When replaying historical logs with a known truncation, `study.grades(question, text, truncated=True)` disables extraction. A JSONL that contains only strict predictions cannot reconstruct the original reply if it was discarded.

```bash
python study.py score --subset skeleton runs/sanity/matched.jsonl
python report.py runs/sanity
```

All accuracy and bounded credit values in `report.py` are fractions. Only fields with the `_pp` suffix are expressed in percentage points. The `valid` and `assigned` counts sum across repetitions. The number of questions refers to one assignment.
