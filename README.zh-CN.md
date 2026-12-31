# NoisyBench · 从噪声中感知运动

[总榜](https://dangxingyu.github.io/noisybench/?lang=zh#results) · [任务地图](https://dangxingyu.github.io/noisybench/?lang=zh#map) · [看题](https://dangxingyu.github.io/noisybench/?lang=zh#tasks) · [场景索引](protocol/v50/scenes.csv) · [复测协议](docs/motion.md) · [English](README.md)

四个人面朝右方，原地走了几步，停下，又继续走。其中有些动作是倒放的。**哪一个人两次走路都符合正常步态？**

<p align="center"><a href="https://dangxingyu.github.io/noisybench/?lang=zh&q=B28#tasks"><img src="docs/b28.gif" width="440" alt="四组表示步态的光点，点击播放 60 fps 原片。"></a></p>

运动在题里有两种作用。一种是让藏在噪声里的形状或文字显现出来。另一种是动作本身带有含义，像上面的 B28，需要看双脚交替的先后关系。动图只供预览，仓库里有 60 fps 的 300 帧原片。

## 离线试跑

在 macOS 或 Linux 上用 Python 3.11。B28 随代码提供，示例适配器固定回答 A，方便检查读题和判分，整个过程不调用模型。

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

导出目录里有英文题面 `prompt.txt` 和 64 张按时间排序的 PNG。接入模型时，实现 `predict(instructions, prompt, pngs)`，一次请求发完全部输入、禁用工具，直接返回回答文本。每轮使用独立输出文件。

## 总榜计分

| v50 | 场景 | 计分组 | 题目输入 |
|---|---:|---:|---:|
| 基础 · 光点、图形和字符 | 34 | 92 | 92 |
| 卡通 · 简化的三维场景 | 10 | 40 | 40 |
| 完整场景 | 31 | 123 | 153 |
| **合计** | **75** | **255** | **285** |

其中 10 组各有 4 段变体，先在组内取平均，再让 255 组等权。[小卷](https://dangxingyu.github.io/noisybench/?lang=zh&set=skeleton#tasks) 抽取其中的 30 组、60 份输入。26 道相机轨迹题已经包含在总榜里。每个场景另有一道英文描述题，这 75 道单独评分。

- [题组分类表](protocol/v50/task-map.csv) 列出 12 类运动能力、42 个细项和每组对应的题号，中英文对照。用 `group` 列关联[题目表](INDEX.csv)，可查看原始分类、帧号、输入校验值和播放器链接。
- [复核榜单](scores/v50/) 直接从逐题结果计算分数，无需访问模型。
- [复测协议](docs/motion.md) 说明如何配置模型、比较固定和动态背景、对照彩色与噪声输入、独立评判一句话描述。
- [动态三维重建](docs/reconstruction.md) 单独提供相机标定、提交格式和本地判分。历史版本见 [v49 记录](scores/v49/) 和[场景任务 v1](docs/scene-tasks.md)。

[Astra 输入方式对照](scores/v50/native/README.md)覆盖全卷 285 份输入，其中 60 份构成小卷。两张榜都单列原生视频和 64 帧图片的得分，可[逐题比较回答](https://dangxingyu.github.io/noisybench/?lang=zh&compare=video#results)。

## 按需下载

```bash
python motion.py fetch --split skeleton --dry-run
python motion.py fetch --split skeleton
python motion.py verify --split skeleton --packets
```

从空缓存下载主条件，小卷约 988 MB，全卷约 4.29 GB。下载器校验 SHA-256。用环境变量 `NOISYBENCH_MEDIA` 指向媒体目录可以跨仓库复用文件。[发布包](https://github.com/dangxingyu/noisybench/releases/tag/v50.0.0) 包含正式评测输入。

[MIT 许可](LICENSE) 适用于评测代码。题目、标注和视频按[素材条款](DATA_TERMS.md)保留原有权利，允许复测。贡献者与第三方资产见[致谢](https://github.com/dangxingyu/noisybench/blob/master/CREDITS.md)。
