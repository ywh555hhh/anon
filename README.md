# anon — 每天被考一次的能力账本

目标：**能独立完成 pegainfer 的 issue 并提 PR**。不是“学完 AI Infra”。

- 仪表盘（人看）：[`TRACKER.md`](TRACKER.md) — 由 STATE 生成，禁止手改
- 唯一状态：`STATE.yaml`（每条技能带 `probe` 一句话话题 + 证据 + 下次复测日）
- 每日循环：`days/YYYY-MM-DD.md` 一天一个文件（题目 → 闭卷作答 → 判分 → 学新料）
- 反例库：`lessons.md`（四段式，缺一段 `check` 就拦）
- 设计理由与取舍：`docs/DESIGN.md`
- 第一天的原始笔记（只读证据）：`legacy/2026-06-06/`

```bash
node tools/study.mjs due        # 今天该复测哪 5 条（含题目）
node tools/study.mjs newday     # 生成今天的一天一文件
node tools/study.mjs check      # 闸门：证据、逾期、四段式、TRACKER 一致性
node tools/study.mjs tracker    # 重生成 TRACKER
node tools/study.mjs demote     # 逾期未复测 → 降一级
```

零依赖，只要 node。给 agent 的启动契约在 `AGENTS.md`。
