# agent eval：从 0 开始的一条阅读路径

> 只在 `00-daily` 里写「我的答案」，这里只放**读什么、按什么顺序读**。
> 判断标准：第一次接触这个概念的人，读完能不能自己讲出「评测是什么、为什么必须有、第一步做什么」。
> **开读之前先看 `PRIMER-agent-eval.md`**（四个区分 + 名词表 + 可以跳过的部分）。
> **想先看代码而不是文章：`NANO-agent-eval.md`** —— τ-bench 核心 5 个文件共约 500 行，读完比读三篇文章都实在。

## 一、今天就读这一篇（30 分钟）

**Anthropic, "Demystifying evals for AI agents"（约 6,100 词）**
https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents

这是目前**唯一一篇专门为 agent 写、且从零讲到能动手**的一手文章。它的章节顺序本身就是一条教学路径：

| 章节 | 你会拿到什么 |
|---|---|
| The structure of an evaluation | 一个 eval 的最小结构：任务集 + 判分器 + 指标 |
| Why build evaluations? | 不建 eval 会怎样（和 Hamel 的论证互为正反面） |
| How to evaluate AI agents | agent 与单轮模型的差别：轨迹、工具、环境状态 |
| **Types of graders** | 判分器三分类：**代码判 / 模型判 / 人判**——你的 rubric 该放哪一类，这里定 |
| Capability vs. regression evals | 「能不能做到」和「有没有退步」是两套集，别混 |
| Evaluating coding / conversational / research / computer-use agents | 四个领域的真实评测差异 |
| Non-determinism | agent 的不确定性怎么处理（采样、重跑、置信） |
| **Going from zero to one** | 收任务 → 搭 harness + grader → 长期维护，三步路线图 |

读完你应该能不看原文回答三问：
1. 一个 eval 由哪几件东西组成？缺哪件就等于没测？
2. 代码判、模型判、人判各适合什么，混用会出什么问题？
3. capability eval 与 regression eval 为什么必须分开建？

## 一·五、紧接着读这一篇（25 分钟）：为什么必须评测

**Hamel Husain, "Your AI Product Needs Evals"（2024-03-29，约 4,100 词）**
https://hamel.dev/blog/posts/evals/

Anthropic 那篇告诉你「评测长什么样」，这篇告诉你「**为什么你今天就得建**」，而且给了一个更好记的阶梯：

1. **有真实案例**（房产 AI 助手 Lucy），不是抽象原则——先有产品、卡住了、才需要 eval。
2. **三层阶梯**：Level 1 单元测试 → Level 2 人看 trace + LLM 判 → Level 3 A/B。任何新场景都能套进去。
3. 开头那句判断值得抄下来：
   > "unsuccessful products almost always share a common root cause: a failure to create robust evaluation systems."
4. 结尾点出真正的回报：有 eval 才有资格谈微调和 debug。

读的时候抓这 5 点：

| 章节 | 该带走的一句话 |
|---|---|
| Motivation / Iterating Quickly == Success | vibe check 不能累积，eval 能累积 |
| Level 1: Unit Tests | 测试要**窄**：一条测试只断言一件事 |
| Logging Traces → Looking At Traces | 先**看**数据再自动化；不看 trace 就写 judge 等于瞎判 |
| Automated Evaluation w/ LLMs | LLM judge 必须与人工标注**对齐**过，才有资格当指标 |
| Level 3: A/B + Superpowers | 离线 eval 决定「能不能上」，在线 A/B 决定「该不该留」 |

## 二、同一个晚上读第二篇（它是「每天做什么」）

**Hamel Husain, "A Field Guide to Rapidly Improving AI Products"**
https://hamel.dev/blog/posts/field-guide/

第一篇给心智模型，这一篇给**流程**，而且它的第一条就是大多数人跳过的那步：

- **The Most Common Mistake: Skipping Error Analysis** —— 先打开数据看失败样本，不是先建指标
- Error Analysis 的两步：**open coding**（自由标注失败原因）→ **axial coding**（归成 5–8 类）
- 一个够用的 **data viewer** 比一套花哨框架重要
- **Criteria drift / 维护对 eval 的信任**：评测标准会漂，漂了没人信

这两篇合起来，才是「agent eval 工程师每天在干什么」。

## 三、agent 专属的一块拼图（前两篇没讲）

**Sierra, "τ-bench: Benchmarking AI agents for the real-world"（2024-06）**
https://sierra.ai/blog/benchmarking-ai-agents ／ 论文：https://arxiv.org/abs/2406.12045

它带来一个概念，也是你 `STATE.yaml` 里的第一张卡：

> 引入新指标 **pass^k**，衡量 agent 的**可靠性**——同一个任务重复 k 次，能不能都成功。

一句话区分：**pass@k 问「能力上限有多高」，pass^k 问「能不能稳定做到」**。真实业务里第二个才是命门，因为用户不会给你 k 次机会。

顺带看它的评测方法：不看模型说了什么，而是**比对对话结束后的数据库状态与标注的目标状态**——这是「结果状态可验证」的典范。

## 四、当手册用，不要一次读完

**Hamel, "AI Evals: Everything You Need to Know"（FAQ，约 19,000 词）**
https://hamel.dev/blog/posts/evals-faq/

按问题组织的参考书：什么是 trace、最小可用 eval 设置、预算比例、error analysis 的完整做法、judge 的偏置与对齐。**遇到具体问题时查**，别从第一页读。

## 五、中文预热（二手，但有工程团队背书）

- 美团技术团队《Agent 评测漫谈 —— 由浅入深讲解Agent评测》
  https://zhuanlan.zhihu.com/p/2068995699606295771
- cecilia《万字长文谈 agent 评测：如何从零搭建评测体系》
  https://zhuanlan.zhihu.com/p/2013285813824300130

注意：这两篇是**二手综述**（信息密度高，但推理链是别人的）。正确用法是**先读它们获得中文语感，再回原文核对**——不要只读中文就以为懂了。

## 六、今天 90 分钟怎么排

| 时间 | 做什么 |
|---|---|
| 0–30 min | Anthropic 那篇，只记三句话：eval 由什么组成、三类判分器、zero-to-one 三步 |
| 30–40 min | 合上文章，用**自己的话**写进 `00-daily/2026-12-04.md` 的「学到的」，不许抄原文 |
| 40–65 min | Hamel 那篇（为什么必须 + 三层阶梯） |
| 65–80 min | τ-bench blog 的 pass^k 与「比对数据库终态」那两段 |
| 80–90 min | 回到今天的 5 道题，闭卷作答 —— 第 1 题（pass@k vs pass^k）这时应该能答 |

## 七、现在先别读

- 《Survey on Evaluation of LLM-based Agents》(arXiv 2503.16416)：全但密，读完只记得一堆类别名。
- 各种 benchmark leaderboard：不知道「为什么这么测」之前，榜单一文不值。
- DeepEval / RAGAS / LangSmith 的文档：那是 Level 2 之后的事，现在学会把工具当答案。
