# NoisyBench

**Motion Perception from Noise**

[Benchmark](https://dangxingyu.github.io/noisybench/?lang=en) · [Question browser](https://dangxingyu.github.io/noisybench/inventory/?lang=en) · [Full results](https://dangxingyu.github.io/noisybench/leaderboard/?lang=en#full) · [Trial scores and checks](scores/v49/) · [Leaderboard](https://dangxingyu.github.io/noisybench/leaderboard/?lang=en) · [Downloads](https://github.com/dangxingyu/noisybench/releases/tag/v49.0.0) · [中文复测指南](README.zh-CN.md)

Four walkers face right. Each walks, pauses, then walks again. **Which one walks forward both times?**

<p align="center"><img src="docs/b28.gif" width="480" alt="Four point-light walkers arranged in a two-by-two grid, some with reversed steps."></p>

B28 is included in this repository. The animation above is a 25 fps preview. The evaluation uses the original 300 frames at 60 fps.

Motion can reveal a hidden object or word. It can also carry the answer itself, as it does in B28. NoisyBench tests both skills with point lights, simple shapes, animated scenes and detailed 3D environments.

## Reproduce one trial

Use Python 3.11 on macOS or Linux. No API key, GPU or video download is needed for this check.

```bash
git clone --depth 1 https://github.com/dangxingyu/noisybench.git
cd noisybench
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python bench.py check --decode
python study.py export B28 runs/walkers
python study.py verify
```

The export contains `prompt.txt` and 64 ordered PNGs. The last command verifies 12 packets for B28. The ordered packet SHA-256 begins with `6b86dd437835`. Change the output directory for a fresh export.

## Run a model

A trusted adapter implements `predict(instructions, prompt, pngs)`. Send only those arguments in a fresh request for each input. The [adapter guide](docs/adapters.md) covers local models, a working OpenRouter client, one-pass controls and failure accounting.

```bash
python fetch.py skeleton
python study.py run --subset skeleton --arm ordered --rep 1 \
  --series constant-A --adapter examples.constant:predict --max-calls 60 --out runs/sanity
python study.py score --subset skeleton runs/sanity/predictions.jsonl > runs/sanity/report.json
python report.py runs/sanity
```

This example runs a **constant A** baseline offline. Replace `examples.constant:predict` with your adapter. Omitting `--adapter` writes abstentions and packet fingerprints without calling any model. Already have predictions? Scoring needs only this checkout and a [JSONL file](docs/protocol.md).

The [Overall score](scores/v49/ordered/) averages the 172 QA and 83 structured questions. Each question counts once. Only ordered input determines rank. Reconstruction is a separate track.

The comparison report shows **strict format** and **answer match** side by side. Use the same `--series` label for a model and inference configuration. To check all four conditions and three repetitions, run `python report.py --complete --credits runs/model-a.csv runs/model-a/*` on the twelve [run directories](docs/adapters.md#comparing-conditions).

For [Codex and Claude Code](docs/adapters.md#optional-cli-clients), the batch runner starts with two unscored image controls. Use `python -m examples.onepass.score runs/cli --credits runs/cli.csv` to check a completed batch offline. The [per-trial CSV](docs/adapters.md#compare-individual-trials) lets you pair ordered and shuffled inputs by label and repetition without sharing model replies.

## Choose an evaluation

| Assignment | Questions | Inputs | Media command |
|---|---:|---:|---|
| B28 | 1 | 1 | Included |
| Skeleton | 30 | 60 | `python fetch.py skeleton` · 161 MB |
| Full, exact answers | 172 | 202 | `python fetch.py full` |
| Full, numeric and structured | 83 | 83 | `python fetch.py full` |
| **Full set** | **255** | **285** | `python fetch.py full` · 1.51 GB total |
| Detailed 3D reconstruction | 9 scenes | 9 | `python fetch.py reconstruction` · 84 MB |
| Woodland Chase 3D demo | 1 scene | 1 | `python fetch.py chase` · 17 MB |

Skeleton is a subset of Full QA. Ten scene questions each have four controlled takes. A question with four takes has the same weight as a question with one. The 285 inputs use 265 unique QA videos. The two 3D rows have their own scores.

| QA tier | Questions | Inputs |
|---|---:|---:|
| Basic · point lights and geometry | 92 | 92 |
| Intermediate · cartoons | 40 | 40 |
| Detailed · scene tasks | 123 | 153 |

- [Index](INDEX.csv) lists labels, question families, motion cues, prompts, rasters and source hashes. [Protocol](docs/protocol.md) explains timing, answers and denominators.
- [Reconstruction](docs/reconstruction.md) covers camera calibration, mesh submissions, scoring references and local checks.
- [Data terms](DATA_TERMS.md) and [credits](https://github.com/dangxingyu/noisybench/blob/master/CREDITS.md) cover questions and media. The [MIT license](LICENSE) covers the evaluation software.

## Download and verify

`fetch.py` uses public [GitHub Release assets](https://github.com/dangxingyu/noisybench/releases/tag/v49.0.0) and checks both archives and individual files. `full` adds only the missing data if Skeleton is installed. `all` installs QA and both reconstruction sets.

```bash
python fetch.py all
python fetch.py all --check
python bench.py check --scope all --decode --jobs 4
python study.py verify --subset full --jobs 4
python -m unittest discover -s tests
```

For an offline host, manually download the ZIPs and run `python fetch.py all --from-dir /path/to/zips`. The [manifest](protocol/downloads.json) and release `SHA256SUMS` pin version 49. The public QA key and camera targets are for the evaluator. Keep the repository, scorer, filenames, previous predictions and clean references outside the model environment.

Version `v49.0.0` packages the v49 inputs and a fixed observation schedule for the full bank. [`main`](https://github.com/dangxingyu/noisybench/tree/main) holds this kit. [`master`](https://github.com/dangxingyu/noisybench/tree/master) serves the website. The browser may use smaller presentation encodings. Always use the released inputs for comparison.
