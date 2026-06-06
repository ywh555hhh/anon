# 续接指南（明天打开 pi 后照着做）

> 写于 2026-06-05 第一天学习结束时  
> 目的：明早 5 分钟内恢复全部学习上下文

---

## 1. 打开 pi 后第一句话

直接复制粘贴：

```
打开 D:/ai-infra-learning/README.md，按学习日志接着教我 issue #256。
我之前学了：模型/矩阵概念、KV cache 是什么、推理流程、prefill/decode/unified 区别、gemm 概念、QKV 投影。
还没理解：QKV 具体怎么算（注意力机制细节）。
目标：完成 pegainfer issue #256（给 Qwen3.5 写 kernel_plan.rs）。
```

**这样 AI 5 秒恢复全部上下文。**

---

## 2. 几个关键决策点（避免明天重蹈覆辙）

### 关于 issue #256

- **要做什么**：给 Qwen3.5 写 `kernel_plan.rs`，照 Qwen3 模板
- **不需要 GPU 验证**：用 `rustc --edition 2024 --crate-type lib kernel_plan.rs` 独立编译
- **预估工时**：4-6 小时
- **当前状态**：未开始

### 工具准备（明早先装好）

- [ ] Rust 工具链：`https://rustup.rs/`
- [ ] Git（应该已有）
- [ ] VSCode + rust-analyzer（推荐）

**不需要 CUDA、不需要 GPU。**

### 学习路径（按优先级）

1. **理解 Qwen3.5 kernel 清单**（直接看 `issue-256-analysis.md`）
2. **照模板写 kernel_plan.rs**（参考 Qwen3 的 `pegainfer-qwen3-4b/src/kernel_plan.rs`）
3. **rustc 独立编译验证**
4. **cargo fmt --check**
5. **提 PR**

---

## 3. 几个易错点（明天别再踩）

1. ❌ "K 和 V 是几 GB 的矩阵" — 错的，每对 KV 是 KB 级
2. ❌ "需要 GPU 验证编译" — 错的，纯 Rust 文件不需要
3. ❌ "QKV 投影"理解成"被投影成什么" — 应该是"用 q_proj 这个工具去投影"

---

## 4. 当前对话里学到的核心内容

### 推理流程（已掌握）

```
用户输入 → tokenization (文字→数字)
        → embedding (数字→向量)
        → 36 层 Transformer
            每层：归一化 → QKV投影 → 注意力 → O投影 → 残差 → MLP → 残差
        → LM head → 概率分布 → sampling → 第一个字
        → decode 循环：每轮 1 个 token + KV cache
        → 结束符 → 停止
```

### Kernel 分类

| 类型 | 例子 | 后端 |
|------|------|------|
| 矩阵乘 | `gemm`, `gemm_into` | cuBLAS |
| 注意力 | `paged_attention_*`, `qk_norm_*` | FlashInfer |
| 归一化 | `rms_norm_*` | CUDA |
| 采样 | `gpu_sample_into` | FlashInfer |
| 嵌入 | `embedding_batch` | CUDA |
| 线性注意力 | `gated_delta_rule_*`, `conv1d_*` | 手写 CUDA |

### Qwen3.5 vs Qwen3

| | Qwen3 | Qwen3.5 |
|---|---|---|
| 架构 | 36 层 full attn | 32 层：24 线性 + 8 full |
| 独有 kernel | 无 | linear attention 4 个 |

---

## 5. 下次见到 AI 的开场模板

如果想从**继续今天的对话**开始：

```
继续昨天 issue #256 的工作。我昨天理解了 prefill/decode/unified 的区别，
知道要照 Qwen3 模板给 Qwen3.5 写 kernel_plan。
但 QKV 注意力机制还没理解透（特别是 Q×K 算相似度的细节）。
今天想开始动手写代码。
```

如果想从**复习**开始：

```
我昨天学了 AI Infra 基础（推理流程、KV cache、kernel 概念）。
今天想复习 Qwen3 的 kernel_plan.rs 模板，然后开始照着写 Qwen3.5 的版本。
```

---

**关键文件清单（明早要看的）**：

1. `D:/ai-infra-learning/README.md` — 你的档案
2. `D:/ai-infra-learning/01-what-is-inference.md` — 第一课
3. `D:/ai-infra-learning/issue-256-analysis.md` — Issue 详细分析
4. `D:/ai-infra-learning/CONTINUE.md` — 本文件

**最关键的就是 README.md——它是入口。**
