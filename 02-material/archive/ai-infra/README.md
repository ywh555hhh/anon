# AI Infra（2026-06 → 2026-12-04，已归档）

> 2026-12-04：目标换成了 **agent eval**，这里的材料整体归档，不再进入每日复习。
> 归档规则和仓库其他部分一样：**只读**，`check` 会查 git status。

## 里面有什么

| 文件 | 是什么 |
|---|---|
| `legacy-2026-06-06/` | 第一天的原始笔记（推理流程、kernel、issue #256 翻译与分析、词汇表、CONTINUE.md） |
| `issue-256.md` | 当时的工件清单（给 Qwen3.5 写 kernel_plan.rs 的验收与命令） |
| `day-2026-12-04.md` | 最后一天的题（AI Infra 版），没判分就收尾了 |
| `lessons.md` | AI Infra 期的两条反例（cudarc≠要租卡、KV cache 单位） |

## 想捞回来怎么办

```bash
git log --follow -- 02-material/archive/ai-infra/legacy-2026-06-06/CONTINUE.md
```

把某条技能重新加回 `STATE.yaml`（带 `probe` 和 `evidence`），它就会重新进入每日循环；
只读归档不用动。
