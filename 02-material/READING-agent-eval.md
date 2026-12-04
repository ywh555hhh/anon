# agent eval：从 0 开始的一条阅读路径

> 只在 `00-daily` 里写「我的答案」，这里只放**读什么、按什么顺序读**。
> 判断标准：第一次接触这个概念的人，读完能不能自己讲出「评测是什么、为什么必须有、第一步做什么」。

## 一、今天就读这一篇（25 分钟）

**Hamel Husain, "Your AI Product Needs Evals"（2024-03-29，约 4,100 词）**
https://hamel.dev/blog/posts/evals/

为什么是它（而不是任何一篇「Agent 评测完全指南」）：

1. **它是一个人从「凭感觉」走到「有系统」的完整叙事**，不是概念罗列。开头就下判断：
   > "unsuccessful products almost always share a common root cause: a failure to create robust evaluation systems."
2. **有真实案例**（房产 AI 助手 Lucy），不是抽象原则。你能看到「先有产品、卡住了、才需要 eval」这个真实顺序。
3. **三层阶梯极好记**：Level 1 单元测试 → Level 2 人看 trace + LLM 判 → Level 3 A/B。任何新场景都能套进去。
4. 作者是 CodeSearchNet（GitHub Copilot 的前身）的负责人，现在专职教工程师做 evals。这一篇是这行的**公共入口**，几乎所有后来的文章都在引用它。

读的时候只抓这 6 个点（对应它的章节）：

| 章节 | 该带走的一句话 |
|---|---|
| Motivation / Iterating Quickly == Success | vibe check 不能累积，eval 能累积 |
| Lucy 案例 | eval 不是项目启动时做的，是卡住之后救命的 |
| Level 1: Unit Tests | 测试要**窄**：一条测试只断言一件事，先跑起来再谈全 |
| Level 2: Logging Traces → Looking At Traces | 先**看**数据再自动化；不看 trace 就写 judge 等于瞎判 |
| Level 2: Automated Evaluation w/ LLMs | LLM judge 必须与人工标注**对齐**过，才有资格当指标 |
| Level 3: A/B + 结尾 Superpowers | 离线 eval 决定「能不能上」，在线 A/B 决定「该不该留」 |

读完你应该能不看原文回答三问：
1. 为什么「我自己试了 20 次，感觉还行」不算评测？
2. Level 1 / 2 / 3 各回答什么问题，各自漏掉什么？
3. 为什么 LLM judge 需要先和人对齐？对齐的最小做法是什么？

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
| 0–25 min | 主读第一篇，只记三句话：评测是什么、为什么必须、第一步做什么 |
| 25–40 min | 合上文章，用**自己的话**写进 `00-daily/2026-12-04.md` 的「学到的」，不许抄原文 |
| 40–60 min | τ-bench blog（只要 pass^k 那一段 + 它的评测方法） |
| 60–90 min | 回到今天的 5 道题，闭卷作答 —— 你会发现第 1 题（pass@k vs pass^k）已经能答了 |

## 七、现在先别读

- 《Survey on Evaluation of LLM-based Agents》(arXiv 2503.16416)：全但密，读完只记得一堆类别名。
- 各种 benchmark leaderboard：不知道「为什么这么测」之前，榜单一文不值。
- DeepEval / RAGAS / LangSmith 的文档：那是 Level 2 之后的事，现在学会把工具当答案。
