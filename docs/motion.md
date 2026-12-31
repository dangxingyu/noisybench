# Motion perception protocol · v50

[Questions](../INDEX.csv) · [Scenes](../protocol/v50/scenes.csv) · [View a clip](https://dangxingyu.github.io/noisybench/?q=Q069#tasks) · [Rebuild the scores](../scores/v50/) · [Data terms](../DATA_TERMS.md)

## What motion contributes

In a reading task, motion can reveal a word that would be legible in a clean still. In a gait task, seeing a human figure is insufficient. The order of support and swing determines the answer. The [task map](https://dangxingyu.github.io/noisybench/#map) covers both uses of motion across 12 skills and 42 subskills.

The [group lookup](../protocol/v50/task-map.csv) assigns one primary skill per scored group. A camera-path choice and a measurement of object rotation use different skills, even when both come from the same scene. For a compound question like Q188, the primary skill covers the flip and the title also names the landing. Area in the figure indicates how many groups test a skill. For example, 20 of the 32 shape groups share the same polyhedron identification prompt.

Join the lookup to [INDEX.csv](../INDEX.csv) on `group`. Each of the 285 objective inputs maps to exactly one of 255 groups. The 75 scene descriptions and 9 reconstruction tasks are separate. For reproducibility, the original `cue` and `category` fields remain in the v50 release files and score records. Use `skill` and `subskill` in the lookup for the current map.

A **scene** is the setting. A **take** is a specific recording. An **input** is a prompt paired with sampled images. A **group** is the unit of scoring. The container hoist in U05, for example, supports a duration estimate, a stereo trajectory, a comparison between shots, box tracking under occlusion, camera identification and a separate free description. The same setting can require different views or movements.

| `--split` | Groups | Inputs | What it measures |
|---|---:|---:|---|
| `all` | 255 | 285 | Primary score, including camera paths |
| `skeleton` | 30 | 60 | Subset of the main evaluation |
| `paired` | 211 | 241 | All main items with both background conditions |
| `small-paired` | 23 | 53 | Matched part of Skeleton |
| `points` | 44 | 44 | Point-light control |
| `camera` | 26 | 26 | Choose the matching camera trajectory |
| `captions` | 75 | 75 | Describe the scene in one English sentence |
| `demo` | 1 | 1 | Bundled B28 trial |

These rows overlap. Only `all` contributes to Overall. The primary and caption tasks together use 277 takes. Of these, 233 have paired backgrounds. The other 44 are point-light controls used once.

## Export inputs

Follow the [installation steps](../README.md#reproduce-a-trial-in-a-minute) and run commands from the repository root.

```bash
mkdir -p runs
python motion.py list --split camera
python motion.py fetch --id Q069 --condition primary
python motion.py verify --split demo --packets
python motion.py export Q069 runs/hoist
```

For the fixed-frame evaluation, the input consists of the common [instruction](../observer.py), `prompt.txt` and `000.png` through `063.png` in ascending order. The common instruction is the `INSTRUCTIONS` constant. An adapter receives it separately. Keep all labels, source paths, credits, keys, host files, other responses and reference videos outside the model context. Give each item a fresh context with the same sampling policy. The fixed-frame adapters disable tool use and grant no second look at the clip.

The source frame rate is 60 fps. The model gets 64 sampled frames, which may be nonuniform. See `indices` in [tasks.json](../protocol/v50/tasks.json) for zero-based source frame numbers. The player can show intermediate frames, which are excluded from the 64-image condition. Every camera question augments each frame with the four candidate paths at that time. A ring marks the starting position. The camera decision is a multiple choice, independent of the four quantitative rigid pose tasks.

| Condition | Contents | Valid inputs |
|---|---|---|
| `primary` | Dynamic background if available, otherwise the point lights | All |
| `dynamic` | Changing background | Paired takes |
| `fixed` | Fixed background noise pattern | Paired takes |
| `rgb` | Reference color frames on the same timeline | Takes with a color asset |

The dynamic condition refreshes a fraction of eligible background samples on each source frame while retaining the motion of the foreground. Replacing a binary sample can draw the same value again. A fixed texture may still move in the image when the camera moves. The paired comparison uses identical prompt text, source poses, frame indices, answer keys and output rules. A moving noise texture alone does not establish that every individual frame is uninformative.

### Verify background renewal

The paired inputs share 80,593 source frames across 233 takes and 267 shots. Each shot starts from the same draw. A seeded phase partitions eligible background samples into eight subsets. On each new 60 Hz exposure the next subset gets a fresh draw. For a stationary, binary carrier this changes roughly 1/16 of the eligible bits per step, since half of the new draws reproduce the previous value. Interpolation, moving surfaces and disocclusion change this proportion in display coordinates. The cartoon shaders use the display frame for this schedule, independent of the pose keyframes.

The [pair audit](../protocol/v50/paired.csv) compares the uncompressed streams before selecting 64 observations. The first frame matched at all 267 shot starts. The absolute difference image between conditions changed across each of the 80,326 within-shot frame pairs. This checks the refresh clock. It does not establish that all differences are on the background or that every question requires temporal reasoning.

Run `python motion_audit.py --take M08 --dry-run` to check the download size, then `python motion_audit.py --take M08 --fetch` to fetch and compare the two conditions. Use `python motion_audit.py --fetch > paired.csv` for all 233 paired takes, including the recordings used only for descriptions. With the files installed, omit `--fetch` for an offline check. The `*_mad` columns are mean absolute differences on the 0–255 intensity scale. `gap_mad` measures change in the absolute difference image. `change_when_fixed_static_pct` measures how often the dynamic intensity changes where the fixed intensity repeats. A pixel repeating its gray value does not identify a static background surface.

## Check the exact stimulus

```bash
python motion.py fetch --split all --dry-run
python motion.py fetch --split all
python motion.py verify --split all --packets
python motion.py fetch --split small-paired --condition fixed
python motion.py verify --split small-paired --condition fixed --packets
python motion.py fetch --split camera --condition rgb
python motion.py verify --split camera --condition rgb --packets
python motion.py fetch --split captions
python motion.py verify --split captions --packets
```

Each download checks the [release index](../protocol/v50/fetch.json). The loader installs only the requested files and refuses to overwrite an unexpected local file. Use `--keep` to retain downloaded archives if you plan to fetch other subsets. An empty cache needs 4.29 GB for the main inputs or 988 MB for Skeleton. The matched fixed subset is about 852 MB and the camera RGB set about 504 MB. Downloads for `captions` reuse many of the same takes.

The [media manifest](../protocol/v50/media.json) describes raster size, time base, cuts, file size and SHA-256. Paired noise uses raw grayscale or packed binary samples. The player may stream a separate video encode. The runner reads the original arrays, reconstructs the specified raster and verifies lossless PNG transfer where it uses monochrome encoding. Point-light and RGB clips are decoded with the pinned OpenCV build. An exact packet check also compares the prompt and every numbered image with [packets.json](../protocol/v50/packets.json).

The 627 stored packet digests cover 360 primary inputs, 241 fixed objective inputs and 26 RGB camera inputs. A non-primary experiment outside that grid can have verified source media without a registered transfer digest. Use the pinned Python and dependency versions if a decoder or PNG encoder differs. A screenshot of the browser player is not a canonical packet.


## Run one condition

A trusted adapter receives `instructions`, `prompt` and a tuple of PNG bytes. Return the final text or `{"answer": text, "truncated": bool}`. Omitting the truncation flag means a completed answer. Never forward a source path, an answer key or the contents of the working directory to a model. This offline baseline checks all files and produces one JSONL record per input.

```bash
mkdir -p runs
python motion.py run runs/constant.jsonl --split skeleton --adapter examples.constant:predict --max-calls 60
python motion.py score runs/constant.jsonl --split skeleton > runs/constant-score.json
```

The adapter argument is `module:function`. Output files are created exclusively. Keep each condition and repetition separate. The host requires `--max-calls` to equal the number of assigned inputs. The bound counts adapter calls. For a paid service configure an account spending limit as well.

### CLI models

[The CLI adapter](../examples/motion_cli.py) starts a new temporary working directory and disables external tools for each trial. For Codex it uses a read-only sandbox, ignores project instructions and user configuration, and runs an ephemeral session. With explicit ChatGPT mode, Codex uses the existing login in its normal account directory. No login material should be placed inside the repository.

The [event checks](../examples/onepass/metrics.py) are specific to Codex CLI 0.179.0 and Claude Code 2.1.356. They require evidence of one model request, one prompt and a completed answer. Missing events or a second request fail the protocol. Check your client version and access to the specified model before opting in. These commands consume the selected account's allowance.

```bash
NOISYBENCH_RUN_CLI=yes NOISYBENCH_CLIENT=codex NOISYBENCH_LOGIN=chatgpt \
  NOISYBENCH_MODEL=gpt-6.3-astra python motion.py run runs/codex-b28.jsonl \
  --split demo --adapter examples.motion_cli:predict --max-calls 1
```

For Codex with a separate token, select `NOISYBENCH_LOGIN=token` and set `CODEX_ACCESS_TOKEN` through your credential manager. For Claude Code use `NOISYBENCH_CLIENT=claude`, `NOISYBENCH_LOGIN=token`, the selected model ID and `CLAUDE_CODE_OAUTH_TOKEN`. The v50 adapter accepts a warning window only while the client explicitly reports no overage and stops near the reported limit. Client telemetry is a check on request behavior. It cannot certify billing or a physical machine boundary.

### Direct image requests

[The OpenRouter adapter](../examples/motion_router.py) uses [the recorded routes](../protocol/v50/routes.json). Set `OPENROUTER_API_KEY` outside the checkout. After setting your account limit, choose a model for which the listed route is available. The example below is billable.

```bash
NOISYBENCH_BILLABLE=yes NOISYBENCH_MODEL=qwen/qwen4-35b-a3b \
  python motion.py run runs/router-b28.jsonl --split demo \
  --adapter examples.motion_router:predict --max-calls 1
```

The adapter sends a single nonstreaming request, with ordered PNGs, high reasoning effort, a 32,768-token output ceiling, no tools or plugins, and provider fallback disabled. It checks the returned model, provider and termination status. It does not request or publish private reasoning. Provider availability and pricing can change. The archived routes are experimental settings, not a guarantee that a specific account can rerun them.

## Score the tasks

Every score is in [0, 1] before multiplying by 100 for display. Average the input scores within a group first, then average groups equally. For a model with multiple complete repetitions, average the repetitions of each input before grouping. Ten detailed groups have four takes each. A model answering those 40 inputs correctly and missing all others scores 10 / 255 overall.

| Output | Main score |
|---|---|
| Choice, code, direction, count, text or other discrete value | Match the validated reference |
| Event frame | Absolute error at most 125 ms |
| Translation | Euclidean error at most 0.25 cells |
| Planar transform | Translation bound and angular error at most 5° |
| Object pose | Rotation error at most 5° and translation error at most 0.10 scene units |
| 2D point track | Fraction of reference-visible centers within 6 pixels on the 288 × 192 grid |
| 3D stereo track | Fraction of seven positions within 2% of initial depth, using Euclidean distance |
| Box track | Equal mean of visible-frame mIoU, fully occluded F1, and mIoU at the first sampled reappearance after each fully hidden run |

Return `[0,0,0,0]` for a fully hidden target. Predicting invisibility cannot remove a visible reference frame from localization scoring. Measurements use the eight requested tracking times for each box task. An all-visible answer gets zero occlusion F1 on these cases. Precise formulas live in [the metric functions](../benchmark/harness/suite.py) and the [v50 metric selection](../motion.py).

#### Where the tracking clock starts

Each of the 28 tracking clips covers 236 consecutive frames at 60 fps. The seed is at local frame 0. The eight queries are at 37, 48, 97, 112, 160, 175, 209 and 231. The fixed 64-frame input includes every query. Native video covers the same window at regular time intervals. Its sampled timestamps can fall between the exact query frames. In the manifest, `interval` is inclusive and `indices` address the full recording. Subtract `time_origin` to obtain the times printed in the prompt and player. For [Q069](https://dangxingyu.github.io/noisybench/?q=Q069#tasks), local frame 37 is source frame 124.

Variable query spacing in an earlier design let a tracker guess when the target disappeared. v50 fixes the query grid across scenes and shifts the clip window without changing playback speed. Among the eight measurements there is one fully hidden sample in 21 clips and two in seven clips. Each of the first seven slots contains five fully hidden targets across the 28 clips. The eighth is always visible so a reappearance can be measured. This balances the slot frequencies apart from the last slot. It does not guarantee that object size, position or scene type conveys no information.

A tracker that always copies the initial box has a mean visible IoU of 0.304, hidden F1 of 0 and mean reappearance IoU of 0.131. Even the best of all 256 constant visibility patterns selected using the labels scores only 0.299 mean hidden F1. This is a diagnostic for guessing from the slot alone. It provides no upper bound on a tracker that observes the video or the seed box.

The default scorer can extract a single unambiguous completed choice, side or four-character answer using the [published parser](../benchmark/harness/extract.py). Numeric replies also support equivalent representations in [motion_syntax.py](../motion_syntax.py), including a single fenced JSON answer, an explicit rotation and translation pair, or a complete list of numeric rows with line breaks. The `--strict` flag bypasses both steps. Truncated answers never benefit from the extraction step. Empty or invalid delivered answers receive zero. Transport and protocol failures remain missing until a compliant response has been obtained. Do not repeat a wrong answer. The public calculator refuses a partial result set.

### Paired comparisons

For each condition use the same model version, route and settings. Compare the same 53 inputs of `small-paired` with `--condition fixed` and `--condition primary`. The seven sparse inputs in the rest of Skeleton have no background to replace. Compare `--split camera --condition primary` with `--split camera --condition rgb` on exactly 26 inputs. The displayed differences are second minus first in percentage points. Matched comparisons reuse the first primary pass. A change between two input conditions is descriptive and does not, by itself, identify a model's internal mechanism.

### Open response

Each scene has one English prompt. The independent judge sees only the candidate sentence and three reference facts, with untrusted text presented as data. It has no model identity or image input. It returns three continuous quotations or null values for subject, action and observable change. The host checks every supporting span against the candidate. A quotation verifies provenance of the text. The semantic judgment can still be wrong.

```bash
python motion.py run runs/descriptions.jsonl --split captions \
  --adapter my_model:predict --max-calls 75
python motion.py judge runs/descriptions.jsonl runs/marks.jsonl \
  --adapter other_model:predict --max-calls 75
python motion.py score runs/descriptions.jsonl --split captions --judgments runs/marks.jsonl
```

Use separate, trusted implementations for `my_model` and `other_model`. The second adapter receives an empty image tuple. Empty candidate text gets zero without calling the judge. A nonempty reply receives one third of a point per supported fact. This score is independent of Overall. The [saved evidence](../scores/v50/) lets readers check which words supported a decision and recompute the published numbers without another judge invocation.

## Other protocols

[Native video on the full set and Skeleton](../scores/v50/native/README.md) pairs 285 single-read requests with the corresponding fixed-frame trials. The main table includes both input paths. The native protocol uses one hosted `video_read` with compression disabled. See the [offline exporter](../examples/motion_video.py) and [paired scorer](../native_skeleton.py).

[Dynamic 3D reconstruction](reconstruction.md) scores geometry and motion at calibrated views. The [v49 protocol](protocol.md) records earlier inputs and temporal ablations. Do not pool their outcomes with this release.
