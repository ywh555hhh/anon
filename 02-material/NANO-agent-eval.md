# nano 版 agent eval：读 5 个文件，约 500 行

> 你要的不是「eval 很重要」的论证，是 nanoVLLM 那种**能读完、能跑、能改**的最小实现。
> 这个东西存在：**τ-bench 的核心 5 个文件**。下面是阅读地图，每读一个文件回答一个问题。

## 为什么是它

| | nanoVLLM | τ-bench 核心 |
|---|---|---|
| 体量 | 3k 行左右 | **约 500 行**（不含数据与工具实现） |
| 能回答 | vLLM 怎么调度 KV、怎么批处理 | **agent eval 怎么定义任务、怎么判分、怎么算稳定性** |
| 读完之后 | 敢看 vLLM 论文和源码 | 敢看 Anthropic 那篇文章和任何 eval 框架 |

仓库：https://github.com/sierra-research/tau-bench （1.5k★，MIT，`git clone` 后 `pip install -e .` 能跑）

## 阅读顺序（每个文件一个问题）

| # | 文件 | 行数 | 读完要能回答 |
|---|---|---|---|
| 1 | `tau_bench/types.py` | ~100 | 一个 task 由哪几个字段构成？reward 分几层？ |
| 2 | `tau_bench/envs/base.py` | 164 | 「环境」到底要提供哪几个方法？ |
| 3 | `tau_bench/envs/retail/env.py` | 41 | 一个具体环境是由哪几样东西拼起来的？ |
| 4 | `tau_bench/agents/tool_calling_agent.py` | 93 | agent 循环长什么样？判分在哪？ |
| 5 | `tau_bench/run.py` | 203 | 外环怎么跑多次 trial？pass^k 怎么算？ |

## 每个文件只看这几处

### 1. `types.py` — eval 的「数据形状」

```python
class Task(BaseModel):
    user_id: str
    actions: List[Action]     # 期望的动作序列
    instruction: str          # 用户的话
    outputs: List[str]        # 期望出现的信息
```

看完要意识到一件事：**成功标准写在 task 里，不是事后判**。`actions` 的存在意味着这个 benchmark 有两条判分路线——比结果（DB 终态）或比动作（调用序列）。后面 `RewardOutputInfo` / `RewardActionInfo` 就是这个分叉。

`SolveResult{reward, messages, info, total_cost}` —— 一次 trial 的全部产物。注意 `messages`：这就是文章里的 **transcript**。

### 2. `envs/base.py` — 环境的全部接口（164 行里只有 4 个关键方法）

```
reset(task_index)        -> 回到干净状态   ← 对应文章里的 "isolated environment"
step(action)             -> 执行一次工具，返回 observation
calculate_reward()       -> 比对终态，给 0/1
get_data_hash()          -> 把 DB 状态哈希成可比较的字符串
```

**只有这四个。** 你以后看任何 agent eval 框架，都可以问：它的 env 是不是也是这四个？（Inspect、SWE-bench、WebArena 都是这个形状的变形。）

### 3. `envs/retail/env.py` — 41 行，一个具体环境

```
data_load_func=load_data,   # 一份 JSON 当数据库
tools=ALL_TOOLS,            # 工具 = 一组函数
tasks=TASKS_TEST,           # 任务集
wiki=WIKI, rules=RULES,     # 领域知识 + 业务规则
user_strategy=UserStrategy.LLM   # 用户是另一个 LLM 扮的
self.terminate_tools = ["transfer_to_human_agents"]
```

最后一行值得记：**终止条件是环境定义的**（转到人工），不是模型说「我完成了」。

### 4. `agents/tool_calling_agent.py` — 93 行，agent 循环

```
while not done:
    resp = complete(messages, tools)      # 模型决定下一步
    if resp.tool_calls:                   # 要调工具
        for call in resp.tool_calls:
            obs = env.step(call)          # 环境执行
            messages.append(obs)          # 结果回填
    else:                                 # 要说话
        messages.append(assistant_text)
```

**这 93 行里没有一行在判分。** 这是整篇阅读最重要的结构洞察：判分完全在环境里（`calculate_reward`），agent 只负责「猜下一步」。你现在做的「判卷 agent 给 0/1/2」其实是把 `calculate_reward` 外包给了 LLM。

### 5. `run.py` — 外环 + pass^k（180–203 行，8 行数学）

```python
for k in range(1, num_trials + 1):
    sum_task_pass_hat_k = 0
    for c in c_per_task_id.values():          # c = 该任务通过的 trial 数
        sum_task_pass_hat_k += comb(c, k) / comb(num_trials, k)
    pass_hat_ks[k] = sum_task_pass_hat_k / len(c_per_task_id)
```

`comb(c,k)/comb(n,k)` 就是「n 次里随机抽 k 次，全都落在成功的那 c 次里」的概率。概念听着绕，代码 8 行。

外环本身也很朴素：`for trial in range(num_trials): for task in tasks: run_one()`。

## 先热身的单轮版（更小，更容易）

**openai/simple-evals**（4.7k★）：

| 文件 | 行数 | 是什么 |
|---|---|---|
| `types.py` | 66 | 只有两个抽象：`Sample`（题）和 `SamplerBase`（答题者） |
| `mmlu_eval.py` | 129 | 一个 eval 的全部解剖：加载数据 → 拼 prompt → 调模型 → 抽答案 → 判分 → 汇总 |
| `common.py` | 408 | 公共件：sampler、答案抽取、HTML 报告 |

先读这两个共 195 行，再读 τ-bench，会顺很多——因为它没有环境和多轮，只有「题 + 答 + 判」。

## 更小的玩具（参考，不是标准）

- `bdevpatel/tiny-agent-eval`：4 个文件，`agent.py` 60 行 + `compare.py` 87 行，20 个案例，"no framework"。适合看「一个能跑的 eval 最少要几个文件」，但它 0 star，别当参考实现。

## 读完你应该能自己回答

1. 一个 agent eval 的最小闭环是哪五个部件？（task / env / agent / grader / aggregator）
2. 为什么判分不该写在 agent 里？
3. 为什么 task 里要写 `actions` 和 `outputs` 两个期望？
4. pass@k 与 pass^k 的代码差在哪一行？（一个是 `1-(1-p)^k`，一个是 `p^k`，落到多次 trial 上变成组合数）
5. 如果给你一个 JSON 数据库 + 三个工具，你能不能在 200 行内拼出一个 eval？

## 缺的一块：judge

τ-bench 的判分**全是确定性比对**，没有 LLM judge。要学 judge（rubric、pairwise、与人对齐），回去看 Anthropic 那篇的 *Types of graders* 一节，和我们现在 `判分：N/2 + 依据` 的做法对比——那就是一个**没校准过**的 model-based grader。

## 下一步（可选）

在这个仓库里造一个 `tools/nanoeval/`：约 250 行、零依赖、用 JSON 文件当 DB、两个假工具、脚本化 agent（不调真模型也能跑通），code grader + pass^k。
先跑通机制，再把 agent 换成真模型。这样你手上就有一个能改的 nano 版，而不是只有别人的仓库。
