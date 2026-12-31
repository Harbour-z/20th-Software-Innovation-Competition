# SimuCanvas 项目调研与复现材料

先下载 [GPT 立项报告](../../reports/SimuCanvas-产品与技术调研-gpt.html)，直接在桌面浏览器打开。报告为单文件，故事板、项目筛选、访谈表下载和附录中的实验可离线使用。查看外部出处需要联网。另有 [Gemini 独立报告](../../reports/SimuCanvas-产品与技术调研-gemini.html) 和 [独立调研提示词](gemini-prompt.md)。

## 产品决策

我们要先验证，大学生能否从自己的材料出发，主动改变一个条件，对比两次结果，并在一道新题中解释差异。报告第 1、2、4、6 节分别介绍用户、产品构想、系统架构、验证方案和范围。访谈计划尚未执行。

- 对比学生自学、教师备课、课堂互动，优先验证学生自学。若学生只愿意打开现成实验，可转测教师创作与分发。
- 用改变一个量、替换一次操作、放宽一条限制三类任务做选题测试。先用人工准备的草稿观察真实行为，再决定何时接入生成模型。
- 系统围绕一份可审核的实验组织。材料提供依据，AI 提出可修订的条件，执行模块提供可复算结果，画布保留基准与改动记录。
- [开源项目清单](github-sources.tsv) 给出 17 个仓库的说明、许可链接及文件 blob 标识。分支内容可能更新，转用前应核实所选版本与关联资源的许可。

## 可选附录的复现

只需阅读产品方案时可跳过以下内容。附录用一种离散过程检查并行回放、干预与核对输入的实现风险。样例没有决定首发课程，不能据此推断用户需求、学习效果或通用模型的准确率。报告中内嵌的 engine.js 和 digits.js 与本目录同名文件对应。

### 无模型复查

从本目录运行。记录环境为 Node.js 24.22.3 和 Python 3.12。

```sh
node verify.cjs --fixture
node forks.cjs
python stats.py
```

- verify.cjs 检查 131,064 条序列与配置组合、873,816 次状态变化、29,952 次干预及 680 个前缀。另用 reference.json 对照 OSTEP 的 48 组样例、384 个访问步骤。
- forks.cjs 在固定的枚举范围内统计。每种策略检查 12,480 条分叉，FIFO 有 336 条、LRU 有 312 条出现命中轨迹不同但最终缺页总数相同的情况。这些是枚举计数，不能解释为学生的错误频率。
- stats.py 从 ocr-results.json 汇总离线测试。intent-results.json 单列合成问题的标签、字面与向量两种结果。向量基线强制二选一，用于观察它面对歧义时的局限。

如要重新生成 reference.json，先核对本地 [OSTEP 上游脚本](https://github.com/remzi-arpacidusseau/ostep-homework/blob/master/vm-beyondphys-policy/paging-policy.py) 的版本和内容。reference.py 会调用该脚本。仓库只存数值结果，未打包上游实现。

```sh
git hash-object /path/to/paging-policy.py
# 本次使用 4f8eca5f0df51470e8a6fde4f4f86a598b80cedb
python reference.py /path/to/paging-policy.py > /tmp/simucanvas-reference.json
diff reference.json /tmp/simucanvas-reference.json
```

### 重新运行离线识别对照

测试环境使用 Linux、CPU、Chromium 156.0.8078.79、Playwright 1.62.0、numpy 2.3.5、Pillow 13.0.0、PyYAML 6.0.3、onnxruntime 1.32.0、tokenizers 0.21.4。ocr_test.py 使用 /usr/share/fonts/truetype 下的 DejaVu 和 Liberation 字体，具体文件名见脚本。硬件、字体和运行时会影响结果和延迟。

按各模型仓库的许可获取以下固定版本，在同一目录按左列保存。报告本身不依赖这些文件。

| 文件名 | 下载来源 |
| --- | --- |
| ocr.onnx | [PP-OCRv5 mobile rec](https://huggingface.co/PaddlePaddle/PP-OCRv5_mobile_rec_onnx/resolve/ed152b8b495f84de93cda5709d768548a9127622/inference.onnx) |
| ocr.yml | [PP-OCRv5 参数与字典](https://huggingface.co/PaddlePaddle/PP-OCRv5_mobile_rec_onnx/resolve/ed152b8b495f84de93cda5709d768548a9127622/inference.yml) |
| bge.onnx | [BGE-small-zh-v1.5 量化模型](https://huggingface.co/Xenova/bge-small-zh-v1.5/resolve/75c43b069aac4d136ba6bc1122f995fedcfd2781/onnx/model_quantized.onnx) |
| bge.json | [BGE 分词器](https://huggingface.co/Xenova/bge-small-zh-v1.5/resolve/75c43b069aac4d136ba6bc1122f995fedcfd2781/tokenizer.json) |

```sh
python ocr_test.py --weights /path/to/models --browser /usr/bin/chromium > /tmp/simucanvas-ocr.json
python stats.py /tmp/simucanvas-ocr.json
python intent.py --weights /path/to/models > /tmp/simucanvas-intent.json
```

合成图片仅覆盖已裁好的一行数字。整张课件、手写、公式和通用图片理解需要单独评测。当前网页交互样例只用浏览器本地模板与手填输入，没有调用在线大模型。
