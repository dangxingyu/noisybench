# Dynamic 3D reconstruction

The nine detailed scenes and the Woodland Chase demonstration are independent of QA. Each input supplies the camera for the observed video. Reconstruct one triangle scene with a shared mesh and eight sampled poses per part. The evaluator renders the submission along two other camera paths. Their reference fields are public for replication and must be withheld from the model.

## Nine detailed scenes

```bash
python fetch.py reconstruction
python bench.py check --scope reconstruction
python bench.py list --scope reconstruction
python bench.py export 3D-H04 runs/h04
python examples/mesh_smoke.py runs/smoke.npz
python bench.py world 3D-H04 runs/smoke.npz
```

Exported inputs contain `input.mp4`, `question.json` and `calibration.npz`. The triangle smoke test validates the file format and local evaluator. A low score is expected. For a real evaluation replace `runs/smoke.npz` with the submitted mesh. Python compiles the bundled numeric rasterizer locally using a C++17 compiler such as `c++`. Set `CXX` to the compiler executable if needed. No submitted program is imported.

### Batch scoring

For each submission, rename the model’s `answer.npz` to the scene label and place it in the same directory. Use separate directories for each model and tool policy. With the installed pack the following commands run entirely offline.

```bash
mkdir -p runs/submissions
cp runs/smoke.npz runs/submissions/3D-H04.npz
python bench.py worlds runs/submissions --ids 3D-H04
python bench.py worlds runs/submissions
```

The first report assigns just one scene. The second assigns all nine. With only the sample file present it lists eight missing submissions. Add the remaining files and repeat the last command for per-scene scores, valid counts and four scene-level means. The scorer omits the means on an incomplete assignment. An undefined metric is excluded only from its own mean.

| Label | Input frames | Label | Input frames | Label | Input frames |
|---|---:|---|---:|---|---:|
| 3D-H04 | 264 | 3D-N03 | 360 | 3D-R08 | 396 |
| 3D-H08 | 252 | 3D-N06 | 306 | 3D-U02 | 315 |
| 3D-I05 | 318 | 3D-R04 | 288 | 3D-U06 | 432 |

### Sample timing

Read the eight **zero-based** indices from `question.json` under `samples` or from `calibration.npz` under `frames`. For example, 3D-H04 uses `[0, 33, 72, 108, 147, 183, 221, 263]`. Store poses in that order. At each sample the evaluator follows a surface point to the next pose. At the final sample it follows the point back to the preceding pose.

## Woodland Chase (M18)

```bash
python fetch.py chase
python chase.py export runs/chase
python chase.py score answer.npz
```

The additional `prompt.txt` is the original reconstruction prompt. This is a separate 360-frame input with a 320 × 180 scoring raster. The nine detailed tasks use a 288 × 192 scoring raster. M18 also appears in the QA set as an independent question.

To reproduce the published example, download the [Astra submission](https://raw.githubusercontent.com/dangxingyu/noisybench/443dfb2d7a52fe4db20f84b8bb37b63597209e98/leaderboard/films/chase-Astra/answer.npz). Its four scores should be approximately 0.04037435, 0, 0 and 0.04082907 in the order below. [Sol](https://raw.githubusercontent.com/dangxingyu/noisybench/443dfb2d7a52fe4db20f84b8bb37b63597209e98/leaderboard/films/chase-Sol/answer.npz) and [Qwen](https://raw.githubusercontent.com/dangxingyu/noisybench/443dfb2d7a52fe4db20f84b8bb37b63597209e98/leaderboard/films/chase-QMax/answer.npz) are also available.

## Scoring

Submit a numeric NPZ containing only `vertices` (V × 3 floats), `faces` (F × 3 integer vertex indices), `part` (V integer part indices) and `poses` (8 × P × 3 × 4 floats). Part 0 stays fixed. The timestamp grid and coordinate system come from the exported packet. Each face must use one part. The [validator](../benchmark/harness/geometry_native/mesh_eval.py) checks dimensions, finite values and transforms.

| Metric | Meaning |
|---|---|
| `depth_f05_heldout` | Surface F1 with depth error at most 5% of reference depth |
| `moving_depth_f05_heldout` | Same test restricted to surfaces classified as moving |
| `moving_flow_recall_heldout` | Fraction of reference moving samples with matching depth, motion class and 3D displacement |
| `still_recall_heldout` | Fraction of static reference samples matched in depth and classified as still |

Each path pools eight times. The final value averages the two path scores. Movement means a 3D displacement magnitude of at least 0.003. The displacement tolerance is 0.001 plus 15% of reference magnitude. These fields measure 3D surface displacement. They are distinct from 2D optical-flow estimates.

For the restricted condition the participant may write code and run candidate renders. Optical flow, including precomputed fields, flow libraries and custom solvers, is disallowed. The open-tools condition can use flow. Keep their results separate. The local scorer evaluates the mesh only. It cannot attest how a mesh was produced.

## Host separation

`fetch.py` installs all targets only in `benchmark/data/bank/host/`. Only send files from a fresh export directory to a model. Do not mount this repository, scorer, target files, trajectories of other cameras or prior submissions into the participant environment.
