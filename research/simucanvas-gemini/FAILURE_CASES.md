# SimuCanvas 三路线实验：完整失败案例档案

> 运行时间（UTC）：2026-12-31T15:24:12.971Z | 环境：Node.js v22.23.5 (linux-x64)
> **诚实声明**：本实验未接入外部大模型 API。以下失败夹具系依据公开文献（如 LLM 代码幻觉研究 `arXiv:2509.22202v4`）与教材常见差异构造的可复现回归测试，旨在验证三条工程路线对不同故障模式的捕获与恢复能力，不代表任何特定商业模型的在线错误率统计。

## 1. 路线一（直接生成网页 JS 代码）失败案例

| 夹具 ID | 模式 | 语法 | 运行 | Oracle 一致 | 检出层级 | 实测现象 / 诊断 |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| `R1-FAIL-SYNTAX` | 失败模式 A：截断/语法错误（SyntaxError） | ❌ | ❌ | ❌ | 语法解析层 (SyntaxError) | SyntaxError: Unexpected end of input |
| `R1-FAIL-INFINITE-LOOP` | 失败模式 B：指针回绕死循环（Timeout） | ✅ | ❌ | ❌ | 沙箱超时熔断 (100ms) | TIMEOUT_100MS: Script execution timed out after 100ms |
| `R1-FAIL-SILENT-LRU-BUG` | 失败模式 C：静默语义错误（LRU 命中未更新时间戳） | ✅ | ✅ | ❌ | 仅数学 Oracle/不变量校验层可检出（普通运行检查完全放过！） | 语法与运行均无报错，但命中未更新时间戳，实际结果退化为 FIFO（15 次缺页而非 LRU 的 12 次） |
| `R1-FAIL-IGNORE-DIRTY-BIT` | 失败模式 D：静默漏掉修改位 M（错算写回次数与换出页） | ✅ | ✅ | ❌ | 仅数学 Oracle/不变量校验层可检出（普通运行检查完全放过！） | 语法与运行均无报错，但忽略修改位 M，脏页写回次数与换出策略偏离标准结果 |
| `R1-FAIL-SANDBOX-PROBE` | 失败模式 E：越权访问宿主环境 / 外网 API 探测 | ✅ | ❌ | ❌ | 沙箱隔离拦截 (ReferenceError) | ReferenceError: fetch is not defined |

### 关键警示：`R1-FAIL-SILENT-LRU-BUG` 与 `R1-FAIL-IGNORE-DIRTY-BIT`
- 在没有独立参考实现（Oracle）或不变量验证器时，这两类故障**既不会抛 SyntaxError，也不会触发运行时崩溃或超时**，浏览器会流畅渲染出看似“专业”的交互动画。
- `R1-FAIL-SILENT-LRU-BUG` 在 TC-02（k=3）上输出了 `15` 次缺页（实际上是 FIFO 的结果），而标准 LRU 应为 `12` 次。
- `R1-FAIL-IGNORE-DIRTY-BIT` 在 TC-03（改进型 CLOCK）上输出了 `0` 次脏页写回，而标准四轮扫描应为 `2` 次。
- **结论**：如果学生用通用 AI 直接生成单页 HTML 动画，缺乏领域不变量校验时极易出现“静默误导性教学错误”。

## 2. 路线二（固定参数化模板）失败/能力缺口案例

| 用例 ID | 状态 | 说明 |
| :--- | :--- | :--- |
| `R2-TC-03` | `MISSING_VARIANT_COVERAGE` | 模板枚举不含 "ENHANCED_CLOCK" 及课件变体（R,M 位/指针推进规则），若强行降级为 FIFO 将产生错误教学结果 |
| `R2-OOS-01` | `UNSUPPORTED_DOMAIN` | 固定模板仅覆盖 OS 页面置换（FIFO/LRU/OPT），无法渲染 TRANSPORT_PROTOCOL_FSM |
| `R2-OOS-02` | `UNSUPPORTED_DOMAIN` | 固定模板仅覆盖 OS 页面置换（FIFO/LRU/OPT），无法渲染 TREE_ROTATION |

## 3. 路线三（受约束 IR/DSL + 确定性内核）被拦截的异常/超界夹具

说明：路线三的目标**不是**让所有畸形输入强行出图，而是**零静默错误**——所有幻觉参数、歧义口径、OCR 脏字符与超界题目必须在进入仿真内核前被显式拒绝，并给出字段级修复建议。

| 夹具 ID | 异常类型 | 拦截结果 | 错误码 | 字段路径与修复提示 |
| :--- | :--- | :---: | :--- | :--- |
| `R3-FAIL-NEG-CAP` | 幻觉参数：物理页框数 capacity = -2 | ✅ 拦截 | `INVALID_CAPACITY` | `$.capacity`：物理页框数 capacity 必须是 1~12 之间的整数，收到 -2 → 典型教学示例通常为 3 或 4 个页框。 |
| `R3-FAIL-UNKNOWN-POLICY` | 幻觉策略名：policy = "QUANTUM_LRU" | ✅ 拦截 | `UNSUPPORTED_POLICY` | `$.policy`：不支持的置换策略 "QUANTUM_LRU" → 允许的枚举值：FIFO \| LRU \| OPT \| CLOCK \| ENHANCED_CLOCK |
| `R3-FAIL-MISSING-VARIANT` | 教材口径歧义：ENHANCED_CLOCK 未指定 clock_variant | ✅ 拦截 | `AMBIGUOUS_VARIANT_REQUIRED` | `$.clock_variant`：改进型 CLOCK 存在多种教材扫描口径，必须显式指定 clock_variant 并经用户确认 → 请选择：FOUR_PASS_CLEAR_R_ON_PASS2 \| TWO_PASS_UNIFIED_SWEEP |
| `R3-FAIL-BAD-DIRTY-BIT` | OCR 解析错误：读写标记 w = 2 及页号 "O" | ✅ 拦截 | `INVALID_PAGE_ID` | `$.refs[0].page`：refs[0].page 必须为非负整数，收到 "O" → 检查截图 OCR 是否把数字误识别为字母（如 O 与 0）。 |
| `R3-FAIL-EMPTY-REFS` | 框选遗漏：访问序列为空数组 | ✅ 拦截 | `EMPTY_REFS` | `$.refs`：页面访问序列 refs 必须为非空数组 → 示例：[{"page":1,"w":0},{"page":2,"w":1}] |
| `R3-FAIL-OOS-TCP` | 超界拒答：TCP Reno 状态机（非 V1 支持域） | ✅ 拦截 | `OUT_OF_SCOPE_DOMAIN` | `$.domain`：当前 V1 内核仅支持 "OS_PAGE_REPLACEMENT"，收到 "TRANSPORT_PROTOCOL_FSM" → 超界题目应进入诚实拒答/降级提示，而不是强行套用错误模板。 |
| `R3-FAIL-OOS-AVL` | 超界拒答：AVL 树删除旋转（非 V1 支持域） | ✅ 拦截 | `OUT_OF_SCOPE_DOMAIN` | `$.domain`：当前 V1 内核仅支持 "OS_PAGE_REPLACEMENT"，收到 "TREE_ROTATION" → 超界题目应进入诚实拒答/降级提示，而不是强行套用错误模板。 |

## 4. 教材变体分歧实证（TC-03：改进型 CLOCK）

- `FOUR_PASS_CLEAR_R_ON_PASS2`（四轮严格扫描）：缺页 **9** 次，脏页写回 **2** 次
- `TWO_PASS_UNIFIED_SWEEP`（简化两轮清 R）：缺页 **10** 次，脏页写回 **3** 次
- 两变体是否存在结果/换出轨迹分歧：**是（必须由用户显式确认口径！）**
