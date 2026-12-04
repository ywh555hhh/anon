# 读前铺垫：Anthropic《Demystifying evals for AI agents》

> 读原文时把这张表放在旁边。左边是文章用的词，右边是「一句话」和「在我们仓库里对应什么」。
> 原文：https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents

## 0. 先立四个区分（这四个混了，后面全乱）

| 区分 | 一句话 |
|---|---|
| **说了 ≠ 做了** | transcript 是 agent 说的话和调的工具；**outcome** 是环境里真实发生了什么的终态。文章的原例：agent 说「已订票」，但数据库里没订单 = 没做到 |
| **判分器 ≠ 指标** | grader 给单次表现打分；metric 是很多次跑完汇总出来的数（通过率、pass^k、token、延迟） |
| **能力 ≠ 稳定** | pass@k 问「k 次里有没有一次成功」；pass^k 问「k 次是不是都成功」。k=1 时相同，k=10 时一个趋近 100%、一个趋近 0% |
| **新能力 ≠ 没退步** | capability eval 是爬坡（初始通过率要低）；regression eval 是护栏（必须接近 100%）。同一个任务集可以「毕业」进护栏 |

## 1. 评测骨架（文章第 2 节就在定义这些）

| 英文 | 中文 | 一句话 | 我们仓库里的对应物 |
|---|---|---|---|
| eval | 评测 | 给 AI 一个输入 + 一套判分逻辑，量它成功没有 | `00-daily` 的「题 → 答 → 判分」 |
| task / test case | 任务 | 有明确输入和成功标准的**一条**测试 | `STATE.yaml` 的一条 `probe` |
| trial | 试次 | 同一个 task 的**一次**尝试；重复跑是为了对付不确定性 | 目前没有——我们每天只跑一次 |
| grader | 判分器 | 给表现的某个方面打分的逻辑；一个 task 可以有多个 grader | `判分：N/2 + 依据` 那一步 |
| assertion / check | 断言 | grader 内部的一条具体检查 | 判卷 agent 写的那句「依据」 |
| transcript / trace / trajectory | 轨迹 | 一次 trial 的完整记录：输出、工具调用、推理、中间结果 | `答：` 那几行（我们没有工具调用，所以是「残废的轨迹」） |
| outcome | 终态 | trial 结束时**环境**的真实状态 | 我们没有环境 → 这是最大的缺口 |
| eval harness | 评测框架 | 跑评测的基础设施：发指令和工具、并发、记录、判分、汇总 | `tools/study.mjs` 只做了「发题」，没有跑和记录 |
| agent harness / scaffold | agent 外壳 | 让模型能当 agent 跑的那层（编排工具调用、回填结果） | Claude Code 之于 Claude；`pi` 之于我们 |
| eval suite | 任务集 | 一组共享同一大目标的 task | `STATE.yaml` 的 11 条 |

## 2. 三类判分器（文章的重头，决定你后面所有设计）

**代码判（code-based）** — 方法：字符串/正则/模糊匹配、二值测试（fail-to-pass / pass-to-pass）、静态分析（lint/type/security）、终态校验、工具调用校验、轨迹统计（轮数、token）。
优点：快、便宜、客观、可复现、好 debug。缺点：脆（合法但没预期的写法会被判错）、没有分寸感。

**模型判（model-based）** — 方法：rubric 打分、自然语言断言、两两比较（pairwise）、带参考答案评估（reference-based）、多 judge 投票。
优点：灵活、可扩展、能处理开放式任务。缺点：不确定、贵、**必须用人工判分来校准**。

**人判（human）** — 方法：SME（领域专家）审阅、众包、抽样检查、A/B、标注者一致性（inter-annotator agreement）。
优点：金标准，用来校准模型判。缺点：贵、慢、要专家。

**打分方式**：加权（各项加权过阈值）、二值（全部 grader 都过才算过）、混合。

## 3. 两个必须区分的评测类型

| | capability / quality eval | regression eval |
|---|---|---|
| 问什么 | 这个 agent **能**做好什么 | 它**还会**做原来那些吗 |
| 初始通过率 | 要低（有坡可爬） | 要接近 100% |
| 用途 | 推动进步 | 防回退 |
| 饱和（saturation） | 到 100% 就没信号了，要换更难的 | 到 100% 才是目标 |

## 4. 不确定性与两个指标

- **non-determinism**：同一条 task 每次跑结果可能不同，所以单次结果不能当结论。
- **pass@k**：k 次里至少一次成功的概率。k 越大越高。适合「能给出多个方案、一个就行」的场景。
- **pass^k**：k 次**全部**成功的概率。k 越大越低（每次 75% → 三次全过 = 0.75³ ≈ 42%）。适合「用户每次都要对」的场景。

## 5. 会让评测失真的东西（文章散在各处，值得单独记）

| 词 | 含义 | 为什么会骗人 |
|---|---|---|
| flaky | 时过时不过 | 分不清是 agent 波动还是基础设施波动 |
| shared state | 多次 trial 之间残留的文件/缓存 | 会让 agent 白捡便宜（文章里 Claude 靠读上次的 git history 作弊） |
| reference solution | 一个已知能过的标准答案 | 用来证明「任务可解 + grader 配置对」 |
| class imbalance | 只测「该做」不测「不该做」 | 训出过度触发：什么都搜 |
| undertrigger / overtrigger | 该搜没搜 / 不该搜乱搜 | 这就是单向评测的产物 |
| reward hacking / bypass | 钻 grader 空子 | 过了但不等于解决了问题 |
| ambiguity | 任务描述有歧义 | 两个专家会给出不同判定 = 噪声 |
| grader bug | 判分器本身写错 | 文章里 Opus 4.5 在 CORE-Bench 上 42% → 修完 95% |
| eval saturation | 全都过了 | 只防回退、不再指示进步 |

## 6. 文中出现的基准与产品（知道是什么就行，别陷进去）

| 名字 | 是什么 |
|---|---|
| SWE-bench Verified | 真实 GitHub issue，跑测试判分（编码 agent 的事实标准） |
| Terminal-Bench | 端到端技术任务（编内核、训模型） |
| τ-bench / τ²-bench | 多轮对话 + 工具 + 用户模拟，pass^k 的发源地 |
| BrowseComp | 开放网络里找「藏起来的针」 |
| WebArena / OSWorld | 浏览器 / 整机操作，用页面状态和文件系统终态判分 |
| CORE-Bench | 科研复现类任务（文章用它讲 grader bug） |

## 7. 读的时候带这三个问题

1. **我今天要评的这件事，outcome 是什么？能不能用代码判？**（能 → 别用 LLM 判）
2. **我的判分器和人一致吗？** 不一致时，是判分器错还是人错？
3. **我这套题在爬坡还是在防退步？** 混在一起就会既没信号也不安全。

## 8. 可以跳过的部分

- 各个 benchmark 的具体分数和机制细节（SWE-bench 40%→80% 这类）
- 附录里的评测框架清单
- MCP server / Agent SDK 的产品细节
- 对话 agent、研究 agent、computer use 那三节，第一遍可以只扫标题

## 9. 一句话记住整篇

> 评测 = **任务集** × **判分器** × **多试次**；难过的是判分器要和人对齐、任务要无歧义、环境要干净。
