# 可魔改的成熟框架（按你的三层需求拆）

需求拆成三层，**没有单一框架同时覆盖三层**，但每层都有成熟件，而且都留了明确的缝：

| 层 | 要解决的问题 | 成熟件 |
|---|---|---|
| 知识库 | 材料/结论沉淀成可检索、可链接的结构 | Basic Memory、Khoj、RAGFlow、LightRAG、Markdown 本身 |
| agent 指导 | 内环：卡住时给 Socratic 提示、判卷、出下一题 | OATutor（ITS 环）、BloomTutor、OpenTutor、Letta、agent skills |
| 长期识别 | 从行为日志反推"到底掌握了多少" | **pyBKT**、pyKT、OATutor 内置 BKT、Anki FSRS（卡片粒度） |

---

## 一、长期识别（你最缺、也最有成熟解的一层）

### pyBKT（296★, MIT, 2026-11 仍在维护）
Berkeley CAHLR，就是 OATutor 背后那套。输入是三条：`user_id, skill_id, correct`；输出是**每条技能在每个时刻的掌握概率**（P(Lₙ)）。
- 模型只有四个参数：`p_init` 先验掌握、`p_transit` 学会率、`p_guess` 蒙对、`p_slip` 手滑。
- 支持 EM 拟合、个体化参数（item-level guess/slip）、learn rate per skill。
- Windows 上装不上 C++ 扩展就自动退回纯 Python —— 你这种日志量（每天 5 条）完全无所谓。
- **关键点**：它不需要"我自报 L2"，也不需要答案键，只要"这条技能这次对了还是错了"。这就是"长期识别"的正解。

### 单人冷启动的做法（甚至不用拟合）
样本量小，直接给固定先验做**在线贝叶斯更新**就够：
```
P(L₀)=0.1                 # 没测过
答对: P(L|ok) ∝ P(L)·(1-slip) + (1-P(L))·guess
答错: P(L|no) ∝ P(L)·slip   + (1-P(L))·(1-guess)
每次作答后 P(L) ← P(L|obs) + (1-P(L|obs))·transit
```
大约 20 行。等积累 200+ 条日志再拉 pyBKT 拟合 `guess/slip/transit`，把参数写回。

### 不该用的
- **pyKT**（466★, MIT）：20+ 深度知识追踪模型的 benchmark，数据量小时必然过拟合，单人场景纯属自伤。
- **Anki/FSRS**：给的是"卡片级稳定度"，不是"技能级掌握度"，粒度对不上（但纯记忆项就该交给它，见路线 A）。

---

## 二、agent 指导（内环）

### OATutor（290★, MIT, React+Firebase）
学术 ITS 的标准形态：**外环选题 + 内环逐步骤提示（hint sequence）**，掌握度用 BKT 估。
- 值得抄：题→提示的层级结构、BKT 与内容的挂接方式、日志字段。
- 不值得整体用：内容模型是"每道题手写 hint 树"，一个人维护不动；React+Firebase 也不适合当 CLI 仓库。

### BloomTutor（346★, MIT, Next.js 15 + FastAPI, Python 3.11）
"雇一个私人 AI 导师"：可以就任意段落追问，用反馈塑造下一课，Socratic 风格。代码不重，是现成的**交互参考实现**。

### OpenTutor（197★, 本地 Docker + Next.js 16）
block 化 workspace：丢 PDF 进去，自动出章节/笔记/quiz/知识图谱/进度。三样都沾一点，适合**先跑两周看别人怎么组织交互**，但它的数据模型是它的，你要魔改就得迁就。

### Letta（25.6k★, Apache-2.0）
有状态 agent + memory blocks，天生适合把"学习者模型"当成一块长期维护的记忆。代价：它是通用 agent 平台，不是学习系统，学习逻辑要全自己写。

### 提示词级（零成本，可立刻用）
- `arm-pz/study-system`：一个 agent skill，卖点是 "gates you can test yourself against" / "gap audit" / "mastery verdict that is allowed to say you are not ready yet"。
- `nuwaves/socratic-tutor`：skill map + spaced review 的严格 Socratic 版本。
这些不是框架，是**契约文本**，可以直接抄进 `AGENTS.md`。

---

## 三、知识库

### Basic Memory（4.8k★, AGPL-3.0, Markdown + MCP + 本地索引）
本地 Markdown 笔记 ↔ MCP 双向同步：笔记本身仍是真源，索引层生成 observation/relation 图，agent 通过 MCP 搜索/写入。
- **最贴你的仓库**：Markdown 继续当 source of truth，图谱是派生物；不用引数据库服务。
- 注意 AGPL：个人用没问题，但别把它的代码 vendor 进你的 public 仓库。

### 重的（不推荐个人自托管）
- Khoj（38.4k, AGPL）、RAGFlow（95k, Apache, Go+ES）、LightRAG（41k, MIT）：都要跑服务/容器，运维成本 > 收益。你的语料是几十篇 md，`rg` + 一个 40 行 BM25 就够。

### 已停更
- Reor（8.5k, AGPL, 2025-05 最后提交）：本地 AI 笔记 + 自动关联，设计很好，别押注。

### 另一条路：Anki 当"记忆后端"
- **anki-mcp-server**（590★，另有 Anki 内 addon 版，安装码 `124672614`）：agent 通过 MCP 直接读写 Anki 牌组。
- 白拿：FSRS 调度、手机端、离线、二十年打磨的复习交互。你只负责"出卡 + 判卷 + 技能图"。
- 代价：卡片粒度，管不了任务/工件/前置依赖。

---

## 四、三条魔改路线（按你的实际情况排序）

### 路线 B（推荐）：Markdown 真源 + BKT 估计 + agent 内环
```
知识库：现有 days/ + lessons.md（Markdown），rg 够了；要图谱再挂 Basic Memory
长期识别：attempts.jsonl → 60 行 BKT/在线贝叶斯 → mastery: 0.73 覆盖手填 level
agent 指导：stuck_at 字段 + Socratic 提示（不给答案）；沿用现在的独立判卷
```
- 抄什么：OATutor 的日志字段与环结构、Math Academy 的前置依赖 + 分数式隐式复习、Reflexion 的"失败→下次输入"。
- 成本：2–3 天。三样都在自己手里，零运维，与你现有的 397 行脚本同构。
- 风险：自己写估计器容易写错；先用固定先验，别急着拟合。

### 路线 A（最省事）：Anki 当调度后端 + 你的仓库当"能力账本"
- `anki-mcp-server` + 你的 `STATE.yaml`/`probe`：复习交给 FSRS，agent 只出卡、判卷、记工件。
- 成本：半天。白拿手机端与调度质量。缺点：没有前置依赖、没有任务粒度。

### 路线 C（先看别人）：直接部署 OpenTutor / BloomTutor 用两周
- 成本：一个下午。目的是**校准你认为"好用"的交互长什么样**，再决定自己写什么。
- 不建议直接在其上长期魔改：数据模型不是你的，改到深处会想重写。

**组合建议**：B 当主干 + A 处理纯记忆项（词汇、API 名）+ C 当交互参考。不要同时开三条。

---

## 五、一句话结论

- 你要的"长期识别"有成熟解，而且很轻：**BKT + 你自己的作答日志**，别自报等级。
- 你要的"agent 指导"成熟形态是**内环**（逐步骤提示），不是"每天问 5 个问题"。
- 你要的"知识库"最成熟的做法是**Markdown 当源、图谱当派生**（Basic Memory 就是这么干的），而不是上 RAG 平台。
- 想少写代码：Anki（调度）+ anki-mcp-server（桥）+ 你的 STATE（技能与证据），这条线今天就能跑。

## 来源

- pyBKT: https://github.com/CAHLR/pyBKT （EDM 2021 论文）
- pyKT: https://github.com/pykt-team/pykt-toolkit
- OATutor: https://github.com/CAHLR/OATutor （CHI'23）
- BloomTutor: https://github.com/Li-Evan/BloomTutor
- OpenTutor: https://github.com/zijinz456/OpenTutor
- Letta: https://github.com/letta-ai/letta
- Basic Memory: https://github.com/basicmachines-co/basic-memory
- anki-mcp-server: https://github.com/ankimcp/anki-mcp-server
- arm-pz/study-system, nuwaves/socratic-tutor（agent skill 契约）
