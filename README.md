# anon — 每天被考一次的能力账本

目标：**能在一个真实 agent 项目上独立设计并跑评测，产出可复现、别人能复核的结论**。不是“学完 agent eval”。

```
anon/
├─ AGENTS.md      规则：agent 的启动契约（每天先答三问，再出题）
├─ STATE.yaml     唯一状态：每条技能 = probe（一句话话题）+ 证据 + 下次复测
├─ TRACKER.md     一页仪表盘，由 STATE 生成，禁止手改
├─ lessons.md     反例库（四段式，缺一段 check 就拦）
├─ 00-daily/      今天做什么：一天一个文件（题 → 闭卷答 → 判分 → 学新料）
├─ 01-work/       手上在做什么：真实工件（issue / PR / 验证命令）
├─ 02-material/   查什么：调研笔记 + archive/（AI Infra 时期材料，只读）
└─ tools/study.mjs  全部机器：status / due / newday / tracker / check / demote
```

只有三个内容目录，各对一个动词：**今天做什么、手上在做什么、查什么**。
建目录的标准只有一个：一个月内会用得上吗？

```bash
node tools/study.mjs            # 三问：你有什么 / 需要做什么 / 还差什么
node tools/study.mjs due        # 今天该复测哪几条（带题目）
node tools/study.mjs newday     # 生成 00-daily/<今天>.md
node tools/study.mjs check      # 闸门：证据、逾期、四段式、TRACKER 一致性
node tools/study.mjs demote     # 逾期未复测 → 降一级
```

零依赖，只要 node。

**每天 07:30 自动**：GitHub Actions 开账 → 体检 → 把“今天测哪几条”压成一条 QQ 消息（VPS 上登录的 QQ）。
配好三个 secret 就能用，见 `02-material/AUTOMATION.md`。

- 为什么长这样：`02-material/DESIGN.md`
- 先行研究（Math Academy / ITS / Voyager）：`02-material/PRIOR-ART.md`、`FRAMEWORKS.md`
- 知乎实践与“吃灰”的死因：`02-material/ZHIHU-NOTES.md`
- AI Infra 时期的全部材料（只读）：`02-material/archive/ai-infra/`
