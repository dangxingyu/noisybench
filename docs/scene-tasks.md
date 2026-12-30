# NoisyBench · 一句话场景问答与相机轨迹 v1

> Archived protocol. For the current inputs, results and examples, use the [v50 guide](../docs/motion.md).

**离线试做**　解压后双击 `index.html` 打开场景问答，或打开 `camera/index.html` 看相机题。浏览器内可暂停、拖动进度、切换彩色对照。点「保存回答」后，在离开页面之前导出本组 JSONL。复测时仅将下方命令生成的盲测输入交给答题模型。浏览器仅供人看题、对照和导出，内含参考答案。

**一句话场景问答**　75 个题组各取一个片段，包含 29 个完整场景、10 个卡通题组、28 个基础题组和 8 个梗图题组。多道题可能来自同一个环境。所有题使用同一个问题。

> In one English sentence, describe what happens in this video. Include the subject, its action, and one observable change or sequence of events.

独立的语言模型依据该片段的三个事实分别判断。只认出主体最多得 1/3。统一使用英文，允许近义表达。比如追逐片段要分清谁追谁，还要说明被树干挡住后谁先露面。判分输入仅含三个事实和回答，隐去答题者、片名和视频。每个肯定判断都须引用回答中连续出现的原话。脚本检查引用是否存在，语义是否成立由判分模型判断。若格式错误或引文不存在，记录 review 并停止报告总分。保留逐项分数和依据，建议在正式使用前抽样做人工一致性复核。

**相机轨迹**　26 段带参照物的原场景视频各配四条同步俯视轨迹。以开头的相机为准，上为前方，右为右方，空心圆为起点。只判断机位的平面移动，忽略高度和转动。候选共享时间轴、比例、路径长度和速度，方向不同。答 A、B、C 或 D，按准确率单独计分。

这两项独立报告。原 v49 历史题和榜单保留原协议。缺答按 0 分计入所选题目的分母，单题调试时请直接使用题号。

## 本地导出与核对

使用 Python 3.11。在复测仓库中需要先下载题库视频，离线包已含所需媒体。下列命令不访问模型服务。每个导出目录包含一份题面和按时间均匀取样的 64 张 PNG。全部题面和参考答案均使用英文。

```sh
python -m pip install -r requirements.txt
python scene_tasks.py export DESC-U02 example-qa
python scene_tasks.py export CAM-060 example-camera
python -m unittest discover -s tests -p test_scene_tasks.py
```

相机题的每帧都含原视频和四个同步轨迹图。网页导出的相机回答可直接在本地判分。

```sh
python scene_tasks.py score camera graded.jsonl --predictions camera-answers.jsonl
```

## 接入两个独立模型

`--adapter module:function` 接口接受指令、题面和 PNG 字节列表，返回文本。一次答题请求必须给齐帧，禁用工具。判分模型单独请求，不接收图像。示例适配器需要在进程环境中配置 `OPENROUTER_API_KEY`、`NOISYBENCH_BILLABLE=yes` 及各自的 `ANSWER_MODEL` 和 `JUDGE_MODEL`。以下操作会产生 API 费用。调用次数上限按阶段设置，与金额上限分开。

```sh
export NOISYBENCH_MODEL="$ANSWER_MODEL"
python scene_tasks.py run qa captions.jsonl --adapter examples.openrouter:predict --model "$ANSWER_MODEL" --max-calls 75
export NOISYBENCH_MODEL="$JUDGE_MODEL"
python scene_tasks.py score qa grades.jsonl --predictions captions.jsonl --model "$ANSWER_MODEL" --judge-model "$JUDGE_MODEL" --adapter examples.openrouter:predict --max-calls 75
```

单题复测可将两条命令中的 `qa` 换成同一个题号并将上限设为 1。输出路径必须是新路径。比较不同模型时保持输入帧、语言、判分模型及评分细则一致。视频和题目使用范围见 `DATA_TERMS.md`，评测代码见 `LICENSE`。
