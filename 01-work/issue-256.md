# pegainfer #256 — 给 Qwen3.5 写 kernel_plan.rs

> 这是“手上正在做的工件”。做完就把结论写进 `STATE.yaml` 的 evidence（`pr <url>`），
> 并把这一页归档到 `02-material/`。
> 材料在 `02-material/legacy/2026-06-06/issue-256-analysis.md`（只读）。

## 验收（做完的标准，先写死）

- [ ] `pegainfer-qwen35-4b/src/kernel_plan.rs` 存在，结构与 Qwen3 版一致（`KernelPlan` / `KernelPhase` / `KernelOp`）
- [ ] 纯 Rust 文件能独立编译：`rustc --edition 2024 --crate-type lib src/kernel_plan.rs --emit=metadata -o /tmp/kp.rmeta`
- [ ] `cargo fmt --check` 通过
- [ ] PR 描述里给出 dump 输出的样例（证明它真的能打印 plan）
- [ ] PR 链接回填 `STATE.yaml`

## 不需要的（省时间，别绕路）

- 不租 GPU、不装 CUDA：这文件不参与运行时决策，编译通过就算过。
- 不动 `prefill.rs` / `batch_decode.rs` 的行为——纯文档性重构。

## 步骤

1. 读 `02-material/legacy/2026-06-06/issue-256-analysis.md` 的 kernel 清单（按 phase 分组）。
2. 抄 Qwen3 的 `pegainfer-qwen3-4b/src/kernel_plan.rs` 骨架，逐个 phase 替换 ops。
3. 32 层结构核对：24 层 linear attention（`gated_delta_rule_*` / `conv1d_*`）+ 8 层 full attention（`paged_attention_*`）。
4. 跑上面三条验收命令。
5. 提 PR。

## 卡住时记在这里（第二天出题的依据）

<!-- 格式：卡在哪一步 | 我当时的错误动作 | 正确的动作 -->
- （还没有）
