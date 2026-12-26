# NoisyBench · 从噪声中还原运动和场景

[English](README.md) · [任务地图](https://dangxingyu.github.io/noisybench/?lang=zh#taxonomy) · [看题](https://dangxingyu.github.io/noisybench/skeleton/?lang=zh) · [全卷成绩](https://dangxingyu.github.io/noisybench/leaderboard/?lang=zh#full) · [逐题得分与复核](scores/v49/) · [排行榜](https://dangxingyu.github.io/noisybench/leaderboard/?lang=zh) · [发布包](https://github.com/dangxingyu/noisybench/releases/tag/v49.0.0)

四个人都面朝右方。他们走了一会儿，停下来，又继续走。有些动作被倒放了。**哪一个人两次都正着走？**

<p align="center"><img src="docs/b28.gif" width="480" alt="四组光点组成两行两列的行走者"></p>

这是 B28。上图仅用于预览，仓库里自带原始的 60 fps 视频。NoisyBench 研究两种情况。运动能让人读出藏在噪声中的数字，也能像这道题一样，由动作本身表达答案。

## 先跑一道

在 macOS 或 Linux 上用 Python 3.11。下列命令不需要 API 密钥、显卡或额外视频包。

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

`runs/walkers` 只包含英文题面 `prompt.txt` 和按展示顺序编号的 64 张 PNG。正序输入指纹应以 `6b86dd437835` 开头。最后一行会检查 B28 四种条件各三轮的 12 份输入。重复导出请换新目录。

## 小卷复测

```bash
python fetch.py skeleton
python study.py run --subset skeleton --arm ordered --rep 1 \
  --series constant-A --adapter examples.constant:predict --max-calls 60 --out runs/sanity
python study.py score --subset skeleton runs/sanity/predictions.jsonl > runs/sanity/report.json
python report.py runs/sanity
```

上面的例子离线跑“永远选 A”基线。接入自己的模型时，按[适配器说明](docs/adapters.md)将 `examples.constant:predict` 替换成自己的函数。每份输入一次请求，单独开新会话，只给指令、题面和图片。模型不能访问仓库、真值、其他题的答案或工具。重复轮次之间也不共享上下文。

已经有结果时可直接评分。每行形如 `{"id":"Q061","answer":"A"}`，示例选项只说明格式。小卷按 30 道题算 `exact_question_macro`，同题的四段场景先取平均。按 60 段算的 `exact_trial_micro` 另列。缺答、无效答案留在分母里。

汇总文件同时列出网站上的「严格格式」和「按答案」两种分数。同一模型、版本、调用方式和推理设置用一个 `--series` 标识。把四种条件各三轮的 12 个输出目录放在 `runs/model-a/` 下，执行 `python report.py --complete runs/model-a/*` 即可核对题目和输入指纹，并计算正序与乱序的分差。[分批运行说明](docs/adapters.md#comparing-conditions)

## 核对全卷结果

先运行 `python fetch.py full`。全卷每种条件有 285 份输入，四种条件各跑三轮，共 3,420 次问答。用 [Codex 或 Claude Code](docs/adapters.md#optional-cli-clients) 时，还会先做两次不计分的图片校准。调用模型可能消耗额度。离线评分不需要密钥。

有 12 个标准输出目录时，运行下面的命令。若用 CLI 批量程序，改用 `python -m examples.onepass.score runs/cli --credits runs/cli.csv`。

```bash
python report.py --complete --credits runs/model-a.csv runs/model-a/*
```

逐题表不含模型回答原文。选定判分口径后，筛选 `metric=exact`，先按条件、轮次和 `question` 对同题的不同视频取平均，再对 172 道题取平均。可按 `label` 对照正序和乱序的得分。主榜的[总分](scores/v49/ordered/)按全卷 255 题等权平均。172 道问答和 83 道结构化题都计入正序总分，框追踪的三项指标先在题内平均。乱序、静帧、纯文本和三维重建单列。[逐题表说明](docs/adapters.md#compare-individual-trials)

## 在本机计算 3D 重建分数

安装支持 C++17 的编译器后，下面的命令会下载 9 道题的噪声输入、相机标定和评分端用的两个视角的深度与三维位移。可以先用一个三角形检查整个流程。

```bash
python fetch.py reconstruction
python bench.py check --scope reconstruction
python bench.py export 3D-H04 runs/h04
python examples/mesh_smoke.py runs/smoke.npz
python bench.py world 3D-H04 runs/smoke.npz
```

正式复测时，只给模型导出目录里的文件。把模型提交的 `answer.npz` 以题号命名，例如 `submissions/3D-H04.npz`。用 `python bench.py worlds submissions` 汇总 9 道题。有漏交时会列出题号，全部交齐后才计算各指标的平均分。卡通追逐题先用 `python fetch.py chase` 下载，再单独用 `python chase.py score answer.npz`，见[重建示例与提交格式](docs/reconstruction.md)。

## 题量和下载

| 范围 | 题目 | 输入数 | 命令 |
|---|---:|---:|---|
| Skeleton 小卷 | 30 | 60 | `python fetch.py skeleton`，约 161 MB |
| 主卷里的精确匹配题 | 172 | 202 | `python fetch.py full` |
| 主卷里的数值和结构化题 | 83 | 83 | `python fetch.py full` |
| **主卷合计** | **255** | **285** | `python fetch.py full`，共约 1.51 GB |
| 独立 3D 重建 | 9 个场景 | 9 | `python fetch.py reconstruction`，约 84 MB |
| 追逐重建演示 | 1 个场景 | 1 | `python fetch.py chase`，约 17 MB |

小卷已经包含在主卷里。主卷由 92 道基础题、40 道卡通题和 123 道完整场景题组成。其中 10 道场景题各有 4 段受控变化，所以要回答 285 次。部分题共用影片，共 265 个不同的 QA 视频。两组重建单独报告。

```bash
python fetch.py all
python fetch.py all --check
python bench.py check --scope all --decode --jobs 4
python study.py verify --subset full --jobs 4
python -m unittest discover -s tests
```

下载器会核验文件和压缩包的 SHA-256，已有的小卷无需重复下载。若手动下载了全部 ZIP，可用 `python fetch.py all --from-dir /path/to/zips`。站上的预览可能经过重编码，复测使用发布包的原始视频。

[双语题目索引](INDEX.csv) · [评测协议](docs/protocol.md) · [三维重建与评分](docs/reconstruction.md) · [使用范围](DATA_TERMS.md)

评测代码采用 MIT 许可。题目、视频、标定、评分真值及其他素材保留原有权利，允许复测。评分端可以读取公开的参考答案和隐藏视角真值。模型端只能看到导出的输入包。
