# NoisyBench

**Motion Perception from Noise**

[Leaderboard](https://dangxingyu.github.io/noisybench/#results) · [Task map](https://dangxingyu.github.io/noisybench/#map) · [Questions](https://dangxingyu.github.io/noisybench/#tasks) · [Scene index](protocol/v50/scenes.csv) · [Reproduce](docs/motion.md) · [中文](README.zh-CN.md)

Four walkers face right, pause, and resume. Some of the steps run backwards. **Which walker steps normally both times?**

<p align="center"><a href="https://dangxingyu.github.io/noisybench/?q=B28#tasks"><img src="docs/b28.gif" width="440" alt="Four moving point-light walkers. Click to open the 60 fps clip."></a></p>

In one family of tasks, movement reveals a shape or a word hidden in noise. In another, movement itself tells you what happened. B28 above belongs to the second family. The preview runs at 25 fps. The included source has 300 frames at 60 fps.

## Reproduce a trial in a minute

Python 3.11 on Linux or macOS is sufficient. B28 ships with the code. The example returns the constant answer A to exercise the scorer offline.

```bash
git clone --depth 1 https://github.com/dangxingyu/noisybench.git
cd noisybench
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python motion.py verify --split demo --packets
python motion.py export B28 runs/walkers
python motion.py run runs/demo.jsonl --split demo --adapter examples.constant:predict --max-calls 1
python motion.py score runs/demo.jsonl --split demo
```

Open `runs/walkers/prompt.txt` beside the 64 numbered PNGs. For your own model, implement `predict(instructions, prompt, pngs)` and return a string. Send the complete ordered packet in one request with tools disabled. Use fresh output paths for each run.

## What counts toward the score?

| v50 | Scenes | Scored groups | Inputs |
|---|---:|---:|---:|
| Basic · point lights, shapes and glyphs | 34 | 92 | 92 |
| Cartoon · simplified 3D | 10 | 40 | 40 |
| Detailed · full scenes | 31 | 123 | 153 |
| **Overall** | **75** | **255** | **285** |

Ten groups have four takes. Each group has one vote. The [Skeleton subset](https://dangxingyu.github.io/noisybench/?set=skeleton#tasks) draws 30 groups and 60 inputs from this same bank. The 26 camera-path items already count toward Overall. The 75 open descriptions have their own score.

- [Task map by group](protocol/v50/task-map.csv) lists 12 skills and 42 subskills in English and Chinese. Join it to the input table on `group`.
- [Every input](INDEX.csv) lists its group, scene, original cue, time range, primary packet hash and link to the player.
- [Model results](scores/v50/) include per-input predictions and a local score calculator.
- [Run the benchmark](docs/motion.md) covers packet verification, the matched background and camera comparisons, free response grading and model adapters.
- [3D reconstruction](docs/reconstruction.md) has a separate submission format, camera calibration and local metrics. Previous releases include the [v49 results](scores/v49/) and [scene tasks v1](docs/scene-tasks.md).

[Astra input comparison](scores/v50/native/README.md) · The full leaderboard and Skeleton show separate rows for native video and 64 ordered frames. [Compare paired answers](https://dangxingyu.github.io/noisybench/?compare=video#results) across all 285 inputs.

## Download only the split you need

```bash
python motion.py fetch --split skeleton --dry-run
python motion.py fetch --split skeleton
python motion.py verify --split skeleton --packets
```

The first Skeleton download is about 988 MB. The full primary split needs about 4.29 GB from an empty cache. The runner verifies release files by SHA-256. Set `NOISYBENCH_MEDIA` to reuse a cache across checkouts. The [v50 data release](https://github.com/dangxingyu/noisybench/releases/tag/v50.0.0) contains the canonical evaluation inputs.

## Rights and credits

The [MIT license](LICENSE) covers the evaluation software. [Data terms](DATA_TERMS.md) cover questions, annotations, clips and reference material for evaluation and replication. See [credits](https://github.com/dangxingyu/noisybench/blob/master/CREDITS.md) for contributors and external assets.
