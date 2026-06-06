# Issue #256 完整分析报告

> 用 ast-grep + codebase-analysis 工具生成  
> 目标 issue：[xiaguan/pegainfer#256](https://github.com/xiaguan/pegainfer/issues/256)

---

## 1. 这个 issue 到底在做什么

### 背景：Qwen3 已有，Qwen3.5 缺失

`pegainfer-qwen3-4b/src/kernel_plan.rs` 存在一个**纯文档性的静态结构**，长这样：

```rust
pub struct KernelPlan { pub model: &'static str, pub phases: &'static [KernelPhase] }
pub struct KernelPhase { pub name: &'static str, pub ops: &'static [KernelOp] }
pub struct KernelOp {
    pub id: &'static str,       // 例 "qkv_gemm"
    pub rust: &'static str,     // 例 "prefill::process_layer_batch -> ops::gemm_into"
    pub backend: &'static str,  // 例 "cuBLAS"
    pub notes: &'static str,    // 例 "fused q/k/v projection"
}
pub static KERNEL_PLAN: KernelPlan = KernelPlan { ... };
```

它不参与运行时决策，**只负责"哪个阶段用了哪些 kernel"的集中文档化**。debug perf/accuracy 时 dump 一下就知道当前走的是哪条路径。

**Qwen3.5 (`pegainfer-qwen35-4b`) 没有这个文件。** 它的 kernel 调用散落在 `prefill.rs`、`batch_decode.rs` 等文件里，没人能一眼看清"这个模型到底用了哪些 kernel"。

**Issue #256 要求：照 Qwen3 的模板，给 Qwen3.5 写一份。**

---

## 2. Qwen3.5 实际调用的 kernel 清单（用 AST 扫描得出）

通过 ripgrep 扫描 Qwen3.5 的 14 个源文件，**排除测试代码**，得到以下 kernel 清单：

### Prefill 阶段（`prefill.rs`）

| 函数 | kernel | 用途 |
|------|--------|------|
| `prefill_forward` | `ops::embedding_batch` | token ID → 向量 |
| `prefill_forward` | `ops::rms_norm_offset_into` | 最后向量归一化 |
| `prefill_forward` | `ops::linear` | LM head 投影 |
| `prefill_forward` | `ops::extract_vec` | 提取最后一行 |
| `prefill_layer` | `ops::gemm` | Q/K/V/O 投影 + MLP 的 3 个 GEMM |
| `prefill_layer` | `ops::add_batch` | 残差连接 |
| `prefill_layer` | `ops::silu_mul_batch` | MLP 激活 |
| `prefill_layer` | `batched_rms_norm_offset` → `rms_norm_batch_offset_into` | 1+weight 归一化 |
| `prefill_full_attention` | `ops::gemm` | Q/K/V 投影 |
| `prefill_full_attention` | `ffi::prefill_attention_hd256_prep_cuda` | QK norm + partial RoPE + 写 HND 缓冲 |
| `prefill_full_attention` | `ffi::paged_kv_scatter_cuda` | HND → paged scatter |
| `prefill_full_attention` | `ffi::batch_prefill_paged_cuda_hd256` | paged prefill attention |
| `prefill_full_attention` | `ffi::attention_gate_batch_hd256_cuda` | Q gate 修正 |
| `prefill_full_attention` | `ops::gemm` | O 投影 |
| `prefill_linear_attention` | `ops::gemm` × 4 | QKV/Z/B/A 投影 |
| `prefill_linear_attention` | `ops::conv1d_prefill_batch_into` | 1D 卷积 |
| `prefill_linear_attention` | `ops::gated_delta_rule_prefill_chunkwise_into` | Gated DeltaNet 分块预填 |
| `prefill_linear_attention` | `ops::rms_norm_gated_batch_into` | 输出 norm + gate |
| `prefill_linear_attention` | `ops::gemm` | 输出投影 |

### Decode 阶段（`batch_decode.rs` + `batch_decode_graph.rs`）

| 函数 | kernel | 用途 |
|------|--------|------|
| `batch_decode_kernels_graph` | `ops::embedding_batch` | 1-token 嵌入 |
| `batch_decode_kernels_graph` | `ops::rms_norm_batch_offset_into` | 1+weight 归一化 |
| `batch_decode_full_attention` | `ops::gemm_into` × 3 | Q/K/V 投影 |
| `batch_decode_full_attention` | `ops::qk_norm_partial_rope_batched_decode_hd256_into` | QK norm + RoPE |
| `batch_decode_full_attention` | `ops::paged_attention_batch_decode_hd256_into` | paged decode attention |
| `batch_decode_full_attention` | `ffi::attention_gate_batch_hd256_cuda` | Q gate |
| `batch_decode_full_attention` | `ops::gemm_into` | O 投影 |
| `batch_decode_linear_attention_slots` | `ops::gemm_into` × 4 | QKV/Z/B/A 投影 |
| `batch_decode_linear_attention_slots` | `ops::extract_vec_into` × 3 | 单 token 切片 |
| `batch_decode_linear_attention_slots` | `ops::conv1d_decode_into` | 1D 卷积（单步） |
| `batch_decode_linear_attention_slots` | `ops::gated_delta_rule_decode_vec_into` | GDR 单步 |
| `batch_decode_linear_attention_slots` | `ops::write_vec_into` | 写回槽位 |
| `batch_decode_linear_attention_slots` | `ops::rms_norm_gated_batch_into` | 输出 norm + gate |
| `batch_decode_linear_attention_slots` | `ops::gemm_into` | 输出投影 |
| `batch_decode_kernels_graph` | `ops::add_batch_into` | 残差连接 |
| `batch_decode_kernels_graph` | `ops::gemm_into` × 3 | MLP 三投影 |
| `batch_decode_kernels_graph` | `ops::silu_mul_batch_into` | MLP 激活 |
| `select_tokens_batch_varied` | `ops::extract_vec` | 切片取 logits |
| `select_tokens_batch_varied` | `ops::gpu_sample_into` | FlashInfer 采样 |

### Unified 阶段（`unified_forward.rs`）

| 函数 | kernel | 用途 |
|------|--------|------|
| `unified_step` | (内部调 `batch_prefill` + `batch_decode_graph`) | 组合 |
| `unified_step` | `ops::extract_vec` | 从批量 logits 切片 |
| `greedy_sample` | `ops::gpu_sample_into` | greedy 采样 |
| `greedy_sample` | `ops::flashinfer_topk_row_states_bytes` | sampler workspace 分配 |

---

## 3. Qwen3.5 比 Qwen3 复杂在哪里

| 维度 | Qwen3 | Qwen3.5 |
|------|-------|---------|
| 架构 | 纯 full attention | **混合：24 层 linear + 8 层 full** |
| 唯一 kernel 数 | ~7 个 | **~25 个** |
| 独有 kernel | 无 | `conv1d_*`、`gated_delta_rule_*`、`rms_norm_gated_batch_into`、`attention_gate_*` |
| prefill 路径 | 1 条 | **2 条（full + linear）** |
| decode 路径 | 1 条 | **2 条（full + linear）+ slot 管理** |

**所以 Qwen3.5 的 kernel_plan 要比 Qwen3 复杂得多**，但本质结构一样：3 个 phase，每个 phase 列出 ops。

---

## 4. 工作计划

### 阶段 1：照模板建文件（30 分钟）
新建 `pegainfer-qwen35-4b/src/kernel_plan.rs`，照 Qwen3 的结构定义 `KernelPlan` / `KernelPhase` / `KernelOp` 三个 struct。改 `model` 字段为 `"qwen35-4b"`。

### 阶段 2：填 prefill phase（2 小时）
按上面 prefill 表格，把每个 kernel 填入。**注意归类**：
- 基础组件（embedding、norm、gemm、add）每个都列
- full attention 子流程可以合并成 `paged_prefill_attention` 一条
- linear attention 子流程可以合并成 `linear_prefill_attention`（含 conv1d + GDR + gated norm）

### 阶段 3：填 decode phase（2 小时）
按上面 decode 表格，归类合并：
- `embedding_decode`（单 token）
- `paged_decode_attention`（full 层）
- `linear_decode_attention`（含 conv1d + GDR + gated norm）
- `sampling`
- 各种 `gemm_into` 归到 `mlp_decode`

### 阶段 4：填 unified phase（30 分钟）
unified 实际上是 prefill + decode 组合，可以简单写一条 `mixed_prefill_decode` 指明它组合了上面两者。

### 阶段 5：在 lib.rs 暴露（5 分钟）
```rust
pub mod kernel_plan;
pub use kernel_plan::kernel_plan;
```

### 阶段 6：验证（1 小时）
- `cargo check -p pegainfer-qwen35-4b`（无 GPU，仅 Rust 类型检查）
- 租 1 小时卡跑 e2e 确认行为不变

---

## 5. 难度评估

| 维度 | 评分 | 理由 |
|------|------|------|
| Rust 复杂度 | ⭐☆☆☆☆ 1/5 | 只是 struct 声明和 `&'static` 数据 |
| 算法复杂度 | ⭐☆☆☆☆ 1/5 | 无算法，纯文档 |
| 系统理解 | ⭐⭐☆☆☆ 2/5 | 需要知道 prefill/decode 是什么，区分 full/linear |
| 阅读代码量 | ⭐⭐⭐☆☆ 3/5 | 要读 5-6 个 .rs 文件，约 2000 行 |
| 容易踩坑 | ⭐⭐☆☆☆ 2/5 | 主要坑是"归类粒度"——列表太细显得冗余，太粗丢信息 |
| 总评 | ⭐⭐☆☆☆ 2/5 | 作者原话："Largely mechanical; a good entry point" |

### 预估工时
- **熟练 Rust + 懂 Transformer**：2-3 小时
- **会 Rust + 不熟 Transformer**（你的情况）：4-6 小时
- **完全新手**：8-10 小时

### 不需要的东西
- ❌ GPU
- ❌ CUDA toolkit
- ❌ 深度学习框架
- ❌ 数学基础

### 需要的东西
- ✅ Rust 基础（struct、字符串、数组）
- ✅ 读懂 Rust 函数调用语法
- ✅ 理解 prefill / decode / unified 三个概念
- ✅ 一颗耐心的心去读 2000 行别人代码

---

## 6. 风险点

1. **归类粒度不统一**：如果 prefill 列了 7 个 `gemm`，decode 也列 7 个，文件会臃肿。建议按"语义角色"归类（如 `qkv_gemm` 合并 3 个 `gemm`）。
2. **遗漏罕见路径**：Qwen3.5 有 fallback 路径（CUDA graph 关闭时走非 graph 路径），可能漏列。建议只列**主路径**。
3. **跨阶段复用 kernel 命名不一致**：`ops::gemm` 和 `ops::gemm_into` 是两个 kernel，要分开记录。

---

## 7. 关键文件清单（你接下来要看的）

| 文件 | 用途 |
|------|------|
| `pegainfer-qwen3-4b/src/kernel_plan.rs` | 模板，照抄 |
| `pegainfer-qwen3-4b/src/lib.rs` | 知道怎么暴露 module |
| `pegainfer-qwen35-4b/src/prefill.rs` | prefill kernel 来源 |
| `pegainfer-qwen35-4b/src/batch_decode.rs` | decode kernel 来源 |
| `pegainfer-qwen35-4b/src/batch_decode_graph.rs` | decode graph 路径 |
| `pegainfer-qwen35-4b/src/unified_forward.rs` | unified 阶段 |
| `pegainfer-qwen35-4b/src/ops.rs` | 知道哪些 op 是 re-export |
