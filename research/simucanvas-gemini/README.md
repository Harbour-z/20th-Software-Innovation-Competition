# SimuCanvas 独立调研配套材料与工程探针（Gemini）

本目录保存 `reports/SimuCanvas-产品与技术调研-gemini.html` 背后的全部一手核查来源与可复现技术路线验证代码。

> **定位说明**：SimuCanvas 的产品本质是**设备无关的浏览器端「静态课件 → 可验证交互推演」工作台**，而不是某一个学科的硬编码计算器。本目录中的 OS 页面置换内核（`dsl_engine.mjs`）是用于验证**“路线一（直出代码）vs 路线二（固定模板）vs 路线三（受约束 IR/DSL + 可插拔确定性内核）”**三条通用架构路线的**首发域探针（Plugin #1 Probe）**。

## 一键复现三条技术路线对比实验

环境要求：Node.js 18+（零第三方 npm 依赖）。

```bash
node research/simucanvas-gemini/run_all.mjs
```

运行后将重新生成：
- `experiment_results.json`：完整结构化指标、标准答案 Oracle 核验、Route 1/2/3 逐例结果与 1,000 次本地微基准延迟分布。
- `FAILURE_CASES.md`：保留的全部失败案例（含语法截断、死循环超时、静默语义 Bug、固定模板变体缺失、DSL 幻觉参数与超界拒答）。

## 目录文件清单

| 文件 | 用途 |
| :--- | :--- |
| `sources_verified.json` | 宏观认知科学/教育学论文（Deslauriers 2019 *PNAS*、Bastani 2025 *PNAS*、Fan 2025 *BJET*）、中国大学生调研（中青校媒 2025 `N=1,461`）、Distill.pub 复盘、赛题原文 PDF、15 个竞品/开源仓许可核查记录（核查日期 `2026-12-31`） |
| `benchmark_inputs.json` | 首发域探针基准集（4 个域内教材/社区用例 + 2 个超界拒答用例） |
| `dsl_engine.mjs` | 纯 ES 模块实现的受约束 IR/DSL 校验器、确定性推演内核与 7 项数学不变量检验器 |
| `route_fixtures.mjs` | 三条技术路线回归与压力夹具（明确标注为构造夹具，非在线大模型 API 采样） |
| `run_all.mjs` | 基准运行脚本与失败档案生成器 |
| `experiment_results.json` | 最新本地实跑输出 |
| `FAILURE_CASES.md` | 完整失败案例档案 |

## 诚实披露

- 当前环境未配置外部大模型 API 密钥，因此**未执行在线 VLM/LLM 端到端截图解析实验**；本地实验仅测确定性内核与隔离沙箱，云端延迟/费用在报告内标为理论估算。
- 严格遵守竞赛匿名规范，不含任何高校名称、个人姓名或可识别队伍信息。
