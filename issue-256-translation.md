# Issue #256 逐句翻译

> 写于 2026-06-05  
> 目标：让英文基础不好的同学也能读懂 issue 原文

---

## 标题

> **qwen35: no kernel_plan — decode kernel picks are hardwired**

### 词解

| 词 | 英文 | 中文 | 解释 |
|---|------|------|------|
| **no** | no | 没有 | ❌ |
| **kernel_plan** | kernel plan | kernel 计划 | 项目里一个叫 `kernel_plan.rs` 的文件 |
| **decode** | decode | 解码 | 模型一个字一个字往外蹦的阶段 |
| **kernel picks** | kernel picks | kernel 选谁 | "用哪个 kernel" |
| **are hardwired** | are hardwired | 被硬编码 | 写死在代码里，拔不出来 |
| **hardwired** | hardwired | 硬连线 | 比喻焊死在墙上，没法改 |

### 整句翻译

> **qwen35：没有 kernel_plan——decode 阶段的 kernel 选择被写死在代码里了。**

**关键词**："hardwired" = **写死**。现在 Qwen3.5 选 kernel 是直接写在调用代码里，没有集中管理。

---

## Background 段

> "The Qwen3-4B crate centralizes runtime kernel selection in a kernel_plan module: one place that decides which kernel variant serves each op, plus a dump facility that prints the active plan — invaluable when debugging perf or accuracy differences across GPUs."

### 第一句

> **The Qwen3-4B crate centralizes runtime kernel selection in a kernel_plan module**

| 词 | 英文 | 中文 | 解释 |
|---|------|------|------|
| **The Qwen3-4B crate** | The Qwen3-4B crate | Qwen3-4B 这个 crate | Rust 的"包"，就是 `pegainfer-qwen3-4b/` 这个目录 |
| **centralizes** | centralizes | 集中 | 把散在各处的放到一个地方 |
| **runtime** | runtime | 运行时 | 程序跑起来的时候（不是写代码时） |
| **kernel selection** | kernel selection | kernel 选择 | "这次用哪个 kernel" |
| **in a kernel_plan module** | in a kernel_plan module | 在一个叫 kernel_plan 的模块里 | `kernel_plan.rs` 这个文件 |

**翻译**：Qwen3-4B 把"运行时选哪个 kernel"这件事，**集中**到了一个叫 `kernel_plan` 的模块里。

---

### 第二句

> **one place that decides which kernel variant serves each op**

| 词 | 英文 | 中文 | 解释 |
|---|------|------|------|
| **one place** | one place | 一个地方 | 一个文件 / 函数 |
| **that decides** | that decides | 决定 | decide = 决定 |
| **which** | which | 哪个 | |
| **kernel variant** | kernel variant | kernel 变体 | 同一个 kernel 的不同版本 |
| **serves** | serves | 服务 / 提供 | |
| **each op** | each op | 每个操作 | op = operation（操作）的缩写 |

**翻译**：这一个地方**会决定**：每个操作（op）用哪个 kernel 变体（variant）。

**例子**：
- op = "矩阵乘法"
- variant = `gemm`（普通）/ `gemm_into`（写入版）/ `gemv`（矩阵×向量）
- 决定 = 这次用 `gemm` 还是 `gemm_into`

---

### 第三句

> **plus a dump facility that prints the active plan**

| 词 | 英文 | 中文 | 解释 |
|---|------|------|------|
| **plus** | plus | 加上 | |
| **a dump facility** | a dump facility | 一个 dump 工具 | |
| **dump** | dump | 转储 / 倒出来 | 把数据倒出来看 |
| **facility** | facility | 工具 / 功能 | |
| **prints** | prints | 打印 | 输出到屏幕/日志 |
| **the active plan** | the active plan | 当前在用的计划 | 当前在跑的计划 |

**翻译**：再加一个 dump 工具，能打印出"当前在用的计划"是什么。

**举例**：程序跑起来后输入 `dump_kernel_plan()`，它打印：

```
Qwen3-4B Kernel Plan
Phase 1: prefill
  - embedding_batch (CUDA)
  - qkv_gemm (cuBLAS)
  - ...
Phase 2: decode
  - ...
```

---

### 第四句

> **invaluable when debugging perf or accuracy differences across GPUs**

| 词 | 英文 | 中文 |
|---|------|------|
| **invaluable** | invaluable | 极其宝贵的 |
| **when** | when | 当...时 |
| **debugging** | debugging | 调试 / 找 bug |
| **perf** | perf | 性能（performance 的缩写） |
| **or** | or | 或 |
| **accuracy** | accuracy | 精度 / 准确度 |
| **differences** | differences | 差异 |
| **across GPUs** | across GPUs | 跨 GPU（不同 GPU 之间） |

**翻译**：在调试不同 GPU 之间的性能/精度差异时，这个工具极其宝贵。

**含义**：你跑 Qwen3 在 A100 上和 RTX 4090 上效果可能不一样。有这个工具能快速看出"我用的是哪个 kernel 版本"。

---

## Current state 段

> **Qwen3.5-4B hardwires kernel choices at call sites**

| 词 | 英文 | 中文 | 解释 |
|---|------|------|------|
| **hardwires** | hardwires | 硬编码 | 写死 |
| **kernel choices** | kernel choices | kernel 选择 | |
| **at call sites** | at call sites | 在调用点 | 写 `ops::gemm_into(...)` 的那个位置 |

**翻译**：Qwen3.5 把 kernel 选择硬编码在了各个调用点。

**举例**：
- `prefill.rs` 里：`ops::gemm_into(...)` ← **写死在这**
- `batch_decode.rs` 里：`ops::gemm_into(...)` ← **也写死在这**
- 想看一共用了哪些 kernel？**得自己读这两个文件**

---

> **there is no way to see which variants a given run used without reading code**

| 词 | 英文 | 中文 |
|---|------|------|
| **there is no way** | there is no way | **没有办法** |
| **to see** | to see | 看到 |
| **which variants** | which variants | 哪些变体 |
| **a given run** | a given run | 某一次运行 |
| **run** | run | 跑程序（一次执行） |
| **without** | without | 不 / 没有 |
| **reading code** | reading code | 读代码 |

**翻译**：不读代码的话，没法看到"某次运行到底用了哪些 kernel 变体"。

---

## Desired outcome 段

> **A kernel_plan counterpart for the qwen35 crate**

| 词 | 英文 | 中文 |
|---|------|------|
| **counterpart** | counterpart | 对应物 |
| **for** | for | 给...的 |

**翻译**：给 qwen35 crate 也搞一个对应的 `kernel_plan`。

**含义**：Qwen3 那边有一个，Qwen3.5 这边也该有一个**一样的东西**。

---

> **centralized selection plus a plan dump**

**翻译**：集中选择 + 计划 dump 功能（前面讲过的）。

---

> **structured like the qwen3 module**

| 词 | 英文 | 中文 |
|---|------|------|
| **structured** | structured | 结构上 |
| **like** | like | 像...一样 |
| **the qwen3 module** | the qwen3 module | Qwen3 那个模块 |

**翻译**：结构上照着 Qwen3 的那个模块写。

**含义**：**直接照搬 Qwen3 的 4 字段 + 3 phase 结构**。不要自己发明新结构。

---

## Acceptance boundary 段

> **Pure refactor of existing choices — no kernel behavior change; e2e stays green.**

### 第一个分句

> **Pure refactor of existing choices**

| 词 | 英文 | 中文 |
|---|------|------|
| **Pure** | Pure | 纯粹的 |
| **refactor** | refactor | 重构（整理结构，不改行为） |
| **existing** | existing | 现有的 |
| **choices** | choices | 选择 |

**翻译**：纯粹重构现有的选择——不改任何 kernel 行为。

---

### 第二个分句

> **no kernel behavior change**

| 词 | 英文 | 中文 |
|---|------|------|
| **behavior** | behavior | 行为 |
| **change** | change | 改变 |

**翻译**：不改变 kernel 的行为。

---

### 第三个分句

> **e2e stays green**

| 词 | 英文 | 中文 |
|---|------|------|
| **e2e** | end-to-end | 端到端（从用户输入到模型输出完整跑一遍） |
| **stays** | stays | 保持 |
| **green** | green | 绿色 = 通过 |

**翻译**：端到端测试保持通过。

**为什么用"green"？** 测试框架里：✅ 绿色 = 通过，❌ 红色 = 失败。

---

## 最后一句

> **Largely mechanical; a good entry point into the crate.**

| 词 | 英文 | 中文 |
|---|------|------|
| **Largely** | Largely | 基本上 |
| **mechanical** | mechanical | 机械的（按部就班、不需要创造性） |
| **good entry point** | good entry point | 好入口点 |
| **into the crate** | into the crate | 进入这个 crate 的 |

**翻译**：基本上是机械的工作；是进入这个 crate 的好起点。

**含义**：维护者跟你说"别怕，这活不难，新人友好"。

---

## 标签

> **good first issue — Good for newcomers**

| 词 | 英文 | 中文 |
|---|------|------|
| **good first issue** | good first issue | 适合新人做的 issue（GitHub 标签） |
| **newcomers** | newcomers | 新人 |

**翻译**：GitHub 上的"适合新人"标签——表示这个 issue 简单，新人也能搞定。

---

# 维护者到底要什么（总结）

| 维护者要 | 维护者不要 |
|---------|-----------|
| ✅ 新建一个 `kernel_plan.rs` | ❌ 改任何 `prefill.rs` / `batch_decode.rs` |
| ✅ 照搬 Qwen3 的 4 字段 3 phase | ❌ 自己设计新结构 |
| ✅ 把散落的 kernel 调用列成清单 | ❌ 增加新 kernel |
| ✅ 提供 dump / 查询入口 | ❌ 改任何 kernel 行为 |
| ✅ e2e 测试保持绿 | ❌ 跑坏现有功能 |

---

# 易混淆词对比

| 词 A | 词 B | 区别 |
|------|------|------|
| **hardwired** | **centralized** | hardwired = 散落写死 / centralized = 集中管理 |
| **refactor** | **rewrite** | refactor = 整理不改行为 / rewrite = 重写可能改 |
| **op** | **kernel** | op = 逻辑上的"做什么" / kernel = 具体怎么算 |
| **variant** | **version** | variant = 同类的不同变体 / version = 软件版本号 |
| **crate** | **module** | crate = 一个 Rust 包（一个目录） / module = 一个 .rs 文件 |
| **runtime** | **compile time** | runtime = 跑起来时 / compile time = 编译时 |
