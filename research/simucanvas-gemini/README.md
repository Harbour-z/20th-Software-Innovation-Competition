# SimuCanvas 三路线可复现技术实验（Gemini 独立调研）

本目录保存 `reports/SimuCanvas-产品与技术调研-gemini.html` 报告背后的全部可复现代码、规范输入、失败案例与核查来源清单。

## 一键复现

环境要求：Node.js 18+（无任何第三方 npm 依赖）。

```bash
node research/simucanvas-gemini/run_all.mjs
```

运行后将重新生成：
- `experiment_results.json`：完整结构化指标、标准答案 Oracle 核验、Route 1/2/3 逐例结果与 1,000 次本地微基准延迟分布。
- `FAILURE_CASES.md`：保留的全部失败案例（含语法截断、死循环超时、静默 LRU 语义 Bug、漏掉脏页 M 位、固定模板变体缺失、DSL 幻觉参数/超界拒答）。

## 目录文件说明

| 文件 | 用途 |
| :--- | :--- |
| `benchmark_inputs.json` | 4 个 OS 页面置换标准/社区案例（含 Silberschatz Belady 异常、CS StackExchange #104636、改进型 CLOCK `(R,M)`）+ 2 个超界拒答测试（TCP Reno / AVL） |
| `dsl_engine.mjs` | 纯 ES 模块实现的受约束 SimuCanvas IR/DSL 校验器、确定性执行内核（FIFO/LRU/OPT/CLOCK/ENHANCED_CLOCK 双口径）与 7 项数学不变量检验器 |
| `route_fixtures.mjs` | Route 1（Node `vm` 沙箱执行 JS）、Route 2（固定枚举模板）、Route 3（畸形/幻觉/超界 IR）回归测试夹具 |
| `run_all.mjs` | 基准运行脚本与报告生成脚本 |
| `experiment_results.json` | 最新实跑输出（零伪造 API 数据） |
| `FAILURE_CASES.md` | 完整失败案例档案 |
| `sources_verified.json` | 所有赛题原文 PDF、学术论文、社区一手帖与开源仓许可核查记录（核查日期：`2026-12-31`） |

## 诚实披露

- 当前运行环境未配置外部大模型 API 密钥，因此**未执行在线 VLM/LLM 端到端截图解析实验**。
- `experiment_results.json` 报告的是**本地确定性内核与隔离沙箱的真实执行结果**；报告正文中的云端 API 延迟与 Token 成本均单独标注为「公开定价估算 / 待接入 API 实测」。
- 本目录严格遵守竞赛匿名规范，不含任何高校名称、个人姓名或可识别队伍信息。
