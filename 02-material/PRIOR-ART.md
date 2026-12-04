# 别人是怎么做的（先行研究）

写这份东西的原因：本仓库的 v1 被评“太儿戏”。批评成立，但病灶不在文件多少。
下面是真读过原文/README 的系统，以及它们各自把“学习”当成了什么问题。

---

## 一、四个真正成熟的范式

### 1. 掌握式学习 + 知识图谱（Math Academy, *The Math Academy Way*）

**它的哲学**：学习不是“花时间”，是**在知识图上维护一个前沿**。

- 起点是 Bloom 的 two-sigma 问题：一对一辅导比班级授课高两个标准差。它的回答不是“找个好老师”，是**用机器把一对一辅导的每个决策显式化**。
- 核心是**知识图（knowledge graph）+ 前置依赖**。不是“领域”这种粗分类，是 topic 级的 DAG。派生出来的东西全是工程：
  - **知识前沿 = ZPD**：只在前置全掌握的边界上出题。
  - **定向补课（targeted remediation）**：某一题错，先查它的 key prerequisites，往前滚，而不是把这道题再刷三遍。
  - **分数式隐式复习（Fractional Implicit Repetition）**：做对一个后继题，给前置题**部分**复习学分。这是它能让复习量不随知识量线性爆炸的唯一原因。
  - **分层（layering）与非干扰（non-interference）**：相似到会互相干扰的两个 topic **不许同一天学**。它的 interleaving 是“跨块交错但避开混淆对”，不是简单的“跨领域”。
- **问责（accountability）**：单独一章就叫 “Grades Can't Be Trusted”。它的立场是“系统必须对学习结果负责，而分数天然通胀、天然可游戏”，所以：闭环激励机制、XP 与进度解耦、“Closing Loopholes”。
- 另有整章讲 **desirable difficulty vs illusion of comprehension**（顺畅感＝没学会）、**automaticity**（不自动化就占满工作记忆，自动化是进入下一层的门槛）、**micro-scaffolding / expertise reversal**（脚手架要逐级撤）。

**对我们的判决**：v1 只有“领域”这个粗分类、没有前置依赖，所以它**做不出**“下一步学什么”“为什么这题错”“复习量为啥会爆”三个决策；它只会查表算日期。

### 2. 记忆科学：Anki/FSRS、SuperMemo

- Anki 的哲学：**卡是资产，复习是抽样**；调度器（SM-2 → FSRS）拟合遗忘曲线，参数按个人日志校准。
- SuperMemo（Wozniak）的哲学更狠：**知识必须先被“表述”好才值得记**（20 rules of knowledge formulation：最小信息原则、cloze、避免集合、避免与已有知识冲突……）。
- **对我们的判决**：v1 的 `probe` 是一句随手写的题，没有任何 formuation 约束——这就是“儿戏”最具体的落点。而且我们自造的 1/2/4/7/14/30 阶梯没有用任何日志校准，等于把 FSRS 退化成 1987 年的 SM-2。

### 3. 智能辅导系统（ITS）：外环 / 内环（VanLehn; OATutor; Ruffle&Riley）

- ITS 的标准结构是**两个环**：
  - **外环（outer loop）**：选下一道题/下一个任务。
  - **内环（inner loop）**：在你**做题的每一步**给提示、判断这一步对不对（model tracing / hint sequence）。
- **OATutor**（Berkeley, 开源）：用 **Bayesian Knowledge Tracing** 从作答日志反推“每个 skill 的掌握概率”，而不是让你自己报等级。
- **Ruffle&Riley**（NeurIPS'23 GAIED）：把一段教材自动变成“教授 + 学生”两个 agent 的**学习即教学**脚本，明确按 “ITS-typical inner and outer loop” 组织对话。

**对我们的判决**：v1 **只有外环**，而且是查表的外环。内环完全没有——而内环才是“agent 的意义”：在你卡住的那一步提供 Socratic 提示（不给答案），并把你卡在哪记成信号。

### 4. agent 自己的学习：Voyager、Reflexion

- **Voyager**（Minecraft，LLM lifelong learning）三件套：**自动课程**（curriculum 最大化探索）、**可执行技能库**（skill library，代码可复用）、**迭代提示 + 自验证**（环境反馈/报错驱动改进）。关键点：技能是**可执行代码**，不是笔记——所以能组合、能验证、能泛化到新世界。
- **Reflexion**（NeurIPS'23）：失败后写一段“言语反馈”存进记忆，下次尝试前读它。就是把教训变成**下一次的输入**。
- **arm-pz/study-system**（一个 agent skill，和我们同域）：它的卖点词很值得抄——“roadmap with **gates you can test yourself against**”、“**gap audit**”、“mastery verdict **that is allowed to say you are not ready yet**”、“feedback source you can reach alone”。

**对我们的判决**：v1 的教训是 Markdown 散文，不是可执行/可验证的东西；`level` 是我自己报的，不是从日志反推的。

---

## 二、它们共同的哲学（抽出来就四句）

1. **学习是在知识结构上做任务选择，不是在日历上排卡片。**
   前置依赖 + ZPD + 干扰回避 + 复习负载压缩，四个约束一起决定“今天做什么”。
2. **掌握是门槛，不是进度条。**
   不到标准不许进下一层（mastery gate）；不自动化就会在下一层崩（automaticity）。
3. **顺畅感是敌人。**
   合上书答不出来才算练到；看得懂＝没学会（illusion of comprehension / desirable difficulty）。
4. **评分权不能交给被评的人。**
   分数天生通胀（“Grades Can't Be Trusted”）。所以要么外部工件（测试/PR/基准），要么从行为日志反推（BKT），要么有独立判卷且必须给依据。

## 三、v1 差在哪（对着这四句逐条）

| 哲学 | v1 现状 | 差距 |
|---|---|---|
| 知识结构上选任务 | 10 条技能 + `area` 粗分类，按 `next` 日期排 | 无前置依赖 → 无法定向补课、无法判断“该学新的了吗”，复习量无压缩机制 |
| 掌握是门槛 | 学 45 分钟就算过；`level` 自报 | 没有 gate，没有“连续两次达标才升级”，没有 automaticity（全是“解释题”，没有限时回忆题） |
| 顺畅感是敌人 | 有闭卷 + 独立判卷（这条是对的） | 但 `probe` 无表述规范；没有“合上书复述/限时”的难度设计 |
| 评分权不给被评者 | 判卷 agent + 必须给依据（对） | 判的还是**我自己出的题**；没有可执行验证（`cargo test` / PR 合并）作为硬证据 |
| 内环 | 无 | 做题过程中没有任何介入，卡在哪完全没记录 |

一句话：**v1 是“Anki + 严格的日记”。它会在“该复习什么”上很自觉，在“我到底会不会”上仍然靠自觉。**

## 四、要补什么（按性价比排序，仍不引依赖）

1. **前置依赖 + 知识前沿**（`needs: [id...]`）
   `due` 只从“前置已达标”的技能里抽；某题判 0 分 → 自动把它 `needs` 里的条目插进当天题目（定向补课）。~40 行。
2. **分数式隐式复习**（做对后继 → 前置得 0.5 次复习）
   直接压住复习量膨胀，是 Math Academy 最值得抄的一招。~20 行。
3. **两种题**：`explain`（能不能解释）与 `recall`（10 秒内能不能说出，automaticity 门槛）。
   现在全是 explain，所以永远测不出“反应速度”这一层。~10 行。
4. **可执行证据**：`evidence: test <cmd>` 时由脚本真跑，不看 prose。
   这是唯一能真正堵住“判卷也是 LLM 在猜”的口子。
5. **干扰回避**：`confusable_with: [...]` 不与同日出现。
6. **内环（agent 的差异化价值）**：做真实任务（issue/PR）时，agent 只给 Socratic 提示不给答案，并把“卡在哪一步”写成当天文件的一个字段（`stuck_at:`）——这是 Reflexion 的信号，也是第二天出题的依据。

## 五、来源

- Justin Skycak, *The Math Academy Way* (working draft, 2026-08)：Ch.1 two-sigma、Ch.4 knowledge graph、Ch.5 “Grades Can't Be Trusted”、Ch.13 mastery learning / knowledge frontier as ZPD、Ch.18 spaced repetition、Ch.19 interleaving / non-interference、Ch.20 testing effect、Ch.21 targeted remediation、Ch.29 HSRS / Fractional Implicit Repetition。https://www.justinmath.com/files/the-math-academy-way.pdf
- Pardos et al., **OATutor** (CHI'23)：BKT 掌握度估计，开源 ITS。https://github.com/CAHLR/OATutor
- Schmucker et al., **Ruffle&Riley** (NeurIPS'23 GAIED)：双 agent 学习即教学，内外环。arXiv:2310.01420
- Wang et al., **Voyager** (2023)：自动课程 + 可执行技能库 + 自验证。https://github.com/MineDojo/Voyager
- Shinn et al., **Reflexion** (NeurIPS'23)：言语强化学习，失败→记忆→下次输入。
- Wozniak, *20 rules of knowledge formulation*；Anki FSRS 调度器。
- Google, **LearnLM** (arXiv:2412.16429)：现状是“系统默认直接给信息，而不是像人一样参与学习”，改为“教学法指令遵循”。
- arm-pz/study-system：agent skill 版的学习系统（gates、gap audit、允许说“你还没准备好”）。
