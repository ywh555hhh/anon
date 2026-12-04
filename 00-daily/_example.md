# 2026-12-03（演示样例，非真实作答）

> 这一份是**格式示范**：题目来自 `STATE.yaml` 的 probe，答、判分、总分都由 agent 按 AGENTS.md 写。
> 真实的日子请用 `node tools/study.mjs newday` 生成，别抄这个文件。
> 覆盖 3 个领域（model / runtime / inference），第 5 题故意从最久没验证的旧卡里抽。

## 今天抽到的卡
- kv-cache（inference, L2, next 2026-12-03）
- kernel-plan（runtime, L2, next 2026-12-03）
- attention-math（model, L1, next 2026-12-03）
- prefill-decode（inference, L2, next 2026-12-03）
- 强制换题：paged-attention（inference, L0, 上次 2026-11-20）

## 闭卷检索（5 题，跨 3 个领域）

### Q1 · kv-cache（inference · L2）
题：4B 模型（32 层、hidden 2560、8 个 KV head×128）跑 4096 token，KV cache 大概多少 GB？给算式，别背结论。

答：先算一层一个 token：K+V 两份，每份 8 head×128 维×2 字节 = 2048 B，合 4 KB。
但 Qwen3.5 是 32 层里只有 8 层是 full attention，24 层是 linear attention，后者不存随长度增长的 KV，只有固定大小的 recurrent state。
所以 4 KB × 8 层 = 32 KB/token，4096 token ≈ 128 MB。1M token 才到 32 GB。
结论修正：昨天的“几 GB”只在长上下文成立，短上下文是百 MB 级。

判分：2/2 <!-- 判卷 agent 填：分数 + 一句依据 -->
依据：算式正确，并主动区分了 8 层 full / 24 层 linear（见 `legacy/2026-06-06/issue-256-analysis.md` 的层数表）；没有停在结论上。

### Q2 · prefill-decode（inference · L2）
题：prefill 和 decode 各是 compute-bound 还是 memory-bound？用算术强度解释，别只说结论。

答：prefill 一次吃 S 个 token，矩阵乘的 FLOPs 按 S 涨、权重只读一次，算术强度高 → compute-bound。
decode 每轮只算 1 个 token，但要把全部权重 + 整个 KV cache 读一遍，FLOPs 很小 → memory-bound。
缺点：我说不出临界点在哪（大概几百 token？），也不知道 batch 变大之后 decode 会不会转成 compute-bound。

判分：1/2
依据：两个结论都对、方向对；但“batch 增大后 decode 会向 compute-bound 移动”这个关键反转没答出来，也没给量级。

### Q3 · attention-math（model · L1）
题：手写 attention 的三个矩阵乘法（形状要对），并解释 Q·K^T 里除 sqrt(d) 是干什么的。

答：Q[B,H,S,D] · K^T[B,H,D,S] → logits[B,H,S,S]，softmax 之后 · V[B,H,S,D] → out[B,H,S,D]。
除 sqrt(d)：让 logits 的方差保持在 1 左右。d 是 128 时点积方差约 d，不除的话 softmax 会被推到接近 one-hot，梯度变得极小、训练不稳。

判分：2/2
依据：形状全对，缩放原因说到了方差/饱和，属于“能解释”以上。

### Q4 · kernel-plan（runtime · L2）
题：KernelPlan 这种“纯静态文档 + dump”的结构，为什么不参与运行时决策仍然值得存在？说一个真实调试场景。

答：它把“这个模型走哪些 kernel”从散落在 prefill.rs / batch_decode.rs 的调用链里抽成一张可 diff 的表。
真实场景：改了 dispatch 之后吞吐掉了 10%，dump 出 plan 和上个 commit 的 plan 一比，发现某个 phase 从 fused gemm_into 退回了三次单独 gemm——不用读代码就能定位。

判分：2/2
依据：说清了“可 diff”这个本质，并给了 perf 回归的具体场景，和 issue #256 的动机一致。

### Q5 · paged-attention（inference · L0）
题：为什么 KV cache 要分页而不是预分配 max_len？说出至少一个真实代价（碎片/共享/复制）。

答：因为请求长度差别很大，按 max_len 预分配会浪费显存。分页可以按需增长。
（代价我那会儿没想出来。）

判分：1/2
依据：方向对但只到“省显存”；真实代价是页表引入的间接寻址 + 非连续 KV 让 attention kernel 变慢，且 prefix 共享要靠引用计数，这些一个都没说。L0→L1 的差距就在这里。

## 总分
总分：8/10

## 学到的（45 分钟块，每块合上书答 2 问）

- 线性注意力省的不是 FLOPs，是 KV cache 的**长度维度**；24 层不存 KV 这件事直接改写了我对“长上下文显存”的量级直觉。
  闭卷复述：Qwen3.5 的 KV 只来自 8 层；算显存先数 full attention 层数。
  还没通：gated delta rule 的 recurrent state 到底多大？为什么能固定住？
- kernel_plan 的价值在“可 diff”，不在“文档”。以后每改一次 dispatch 就 dump 一次存进本仓库当证据。
  还没通：dump 是编译期还是运行期？

## 今日教训
见 `lessons.md`「把 KV cache 说成“几 GB 的矩阵”」——今天补上了层数这一层。

## 流水账（禁止重复行；同一件事只写一次）
- 09:10 复测 5 题，8/10（80%）→ 60–85% 区间：等级不变，next = 今天 + 2 天。
- 09:40 读 Qwen3.5 层结构，确认 24 linear + 8 full（来源：`legacy/2026-06-06/issue-256-analysis.md`）。
- 10:30 把 issue #256 的 kernel 清单按 phase 重排成一张表，准备照 Qwen3 模板写 kernel_plan.rs。
