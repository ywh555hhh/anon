# 为什么长这样（设计说明）

一句话：**这个仓库不是笔记仓库，是一个每天会自动开口考你的装置。**
所以衡量它的标准只有两条：明天早上我愿不愿意打开它；打开后它能不能在我开口前说话。

---

## 一、原仓库（2026-06-06，7 个文件）好在哪，死在哪

**好的部分（一个都不该丢）**

| 做法 | 为什么对 |
|---|---|
| 目标绑定 `pegainfer#256` 这个真实 issue | 目标是“能提 PR”，不是“学完 AI Infra” |
| 教训写成反例：cudarc ≠ 要租卡；KV cache 单位是 KB/对 | 可执行，下次能照着避坑 |
| 状态外置在 `CONTINUE.md` | 不靠记忆，换会话不丢 |
| 能力按领域分“🟡 轻度理解 / 🔴 零基础” | 有分级意识 |

**死的部分（结构性，不是懒）**

1. **状态复制了 4 份**：`README` 的评估表 + 日志表 + `CONTINUE` 的决策点 + 易错点。同一句教训在日志里出现 5 遍——不是手滑，是“没有唯一真源”的必然结果。
2. **启动靠人肉粘贴 prompt**：每天第一件事是“回忆并复制一段话”。这件事的成本高于收益的那天，仓库就死了（它确实在第二天死了）。
3. **验收是自评**：`✅ 核心抓住`。全仓库没有任何一处由“别人/机器”判定。
4. **没有“什么时候再考我”**：学完即结束，没有时间轴。第一天的 KV cache 结论（“几 GB”）一直没人复核——今天一算，短上下文是 128 MB 级。
5. **7 个文件里 0 个仪器**：全是内容，没有一个能跑的东西。

## 二、指令版（10 目录 / 4 脚本 / 3 agent / 每天 4 个文件）的评估

**判定正确的**：四个内核（外置状态、绑定工件、反例、分级带证据）、三个替换方向、三块机制（retrieval / spacing / interleaving）。这三块有硬实证：testing effect（Roediger & Karpicke 2006）、spacing（Cepeda 2006）、interleaving（Rohrer & Taylor 2007），`Make It Stick` 是通俗汇总。

**会死在哪**

| 设计 | 病 |
|---|---|
| 每天写 4 个文件（`quiz` / `.ans` / `attempts` / `log`） | 成本 20–40 分钟/天，且在同一个信息上编码 4 次。第 3 天必断 |
| 3 个 agent 人格，其中“出题 agent” | 它每天不产出新信息：题目应该在**建卡那一刻**就定死（Anki 的核心洞察：卡是资产，复习是抽样）。见 `STATE.yaml` 的 `probe` |
| 事先写 `.ans.md` | 答案一旦存在就会泄；而且写答案的工作量 > 判卷本身。正确答案应由**判卷者**在读完作答后给依据 |
| `attempts/*.jsonl` 与 `log` | 同一件事的两种编码。append-only 在 git 里本来免费 |
| `level` / `decay_days` / `next_review` | 三套时间语义重叠，交错时互相打架 |
| `lint.mjs` + `state.mjs` | 两个脚本守同一个不变量：STATE 是唯一真源 |

## 三、照谁做的（成熟方案对照）

| 这里的做法 | 抄自 |
|---|---|
| `probe`＝建卡时写好的一句话题，之后只抽样 | Anki / SuperMemo：卡是资产，日复习只是调度 |
| `next` 由等级查阶梯 `1/2/4/7/14/30` 天 | SM-2 / FSRS（Anki 现行调度器）的极简版；不做参数拟合，因为样本量永远不够 |
| 一天一个文件，文件名＝主键 | Obsidian daily note / org-mode journal：用文件系统当主键，比写去重脚本可靠 |
| 单命令 `study.mjs due` 输出三行 | `org-drill` / Anki 的“打开就有今天的事” |
| 逾期自动降级而不是“提醒你” | 间隔重复系统里 lapse 的硬处理；提醒会被忽略，降级不会 |
| 判卷必须给依据（引用文件/行/PR） | 代码评审 + 口试（viva）：判断要有出处 |
| `level≥3` 必须有 issue/pr/commit/test | Exercism / rustlings / PR 历史：能跑通的代码和合并的 PR 才是证据 |
| `AGENTS.md` 声明启动必读 | 仓库级 agent 指令的事实标准（`AGENTS.md` / `CLAUDE.md`） |
| 一个脚本 + Markdown + YAML | Unix 单工具、纯文本可 diff；`cityu-ai-final` 的 raw/derived/TRACKER 同构 |

## 四、保留 / 替换 / 砍掉

| 内核 | 在哪儿 |
|---|---|
| 状态外置 | `STATE.yaml`，唯一真源；其余全部派生 |
| 绑定真实工件 | `goal` + `evidence` 里的 `issue/pr/test`；`level≥3` 无工件直接 fail |
| 教训是反例 | `lessons.md` 四段式，`check` 验四段齐全 |
| 分级带证据 | `level 0–5` + 每级都要 `probe` 和 `evidence` |

| 替换 | 换成 |
|---|---|
| 粘贴 prompt 恢复上下文 | `AGENTS.md` 契约：会话开始自己读 STATE、跑 `due` |
| 手写 append 日志（重复 5 遍） | 一天一个文件 + 教训只进 `lessons.md` 一条 |
| 自评“懂了” | 闭卷作答 → 独立判卷 → 0/1/2 → 机械改 STATE |

| 砍掉 | 凭什么 |
|---|---|
| `gen-quiz.mjs`、出题 agent | 题目已在 `probe` 里，`newday` 直接填 |
| `.ans.md`、`attempts/*.jsonl` | 作答/判分回填到当天文件；答案在判卷后才存在 |
| `state.mjs`、`lint.mjs` | 合并为 `tools/study.mjs`（`due/newday/tracker/check/demote`） |
| `decay_days` | 阶梯表 + `next` 已经够，`demote` 落地 |

结果：**每天只碰 1 个文件、2 条命令；每天上限 5 题；全仓库 1 个零依赖脚本。**

## 五、这个仓库不做什么

- 不做课程复习（`cityu-ai-final` 的职责）。
- 不做词汇表：那 105 行 `english-vocab.md` 留在 `legacy/`，正确归宿是 Anki（FSRS 调度 + 手机端），不要用 Markdown 手搓。
- 不做数据库/服务/依赖注入。纯文本可 diff 是它能活下去的前提。

## 六、它会怎么死（以及兜底）

1. **probe 质量差 → 考不出东西**。兜底：`check` 强制每条有 `probe`；每季度把答不出/太容易的 probe 重写一遍（改 STATE 一次即可）。
2. **自评仍可自欺**。兜底：分数必须带依据；`level≥3` 必须外部工件；判卷必须是新会话（`AGENTS.md` 禁区）。
3. **事后改答案**。兜底：git 历史 + 判卷后只许 append；`check` 查不到，但 `git log -p days/` 查得到——这是自觉成本，不是技术保证，如实写明。
4. **到期 > 5 条挤压**。兜底：`demote` 批量降级，把队列压回可处理规模。
