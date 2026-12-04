# Issue 常见英文字典（AI Infra 圈子）

> 写于学 issue #256 时  
> 遇到不认识的词来这里查

---

## 动词

| 词 | 意思 | 例子 |
|---|------|------|
| **hardwire** | 硬编码，写死 | "kernel picks are hardwired" = 选择被写死在代码里 |
| **centralize** | 集中 | "centralize in one module" = 集中到一个模块 |
| **refactor** | 重构（整理结构，不改行为） | "pure refactor" = 纯重构 |
| **decide** | 决定 | "decide which variant" = 决定用哪个变体 |
| **serve** | 提供，服务 | "serves each op" = 给每个 op 提供 |
| **dump** | 转储，倒出来 | "dump facility" = 倒出（信息）的工具 |
| **print** | 打印 | "prints the plan" = 打印计划 |
| **assign** | 分配，指派 | "assigned to me" = 指派给我 |
| **submit** | 提交 | "submit PR" = 提交 PR |
| **merge** | 合并 | "merge into main" = 合并到主分支 |
| **review** | 审查 | "code review" = 代码审查 |
| **structure** | 组织，构造 | "structured like X" = 结构像 X |
| **keep** | 保持 | "stays green" = 保持绿（通过） |
| **break** | 破坏 | "don't break tests" = 别搞坏测试 |

## 名词

| 词 | 意思 | 例子 |
|---|------|------|
| **crate** | Rust 包（一个编译单元 = 一个目录 + Cargo.toml） | "pegainfer-qwen35-4b crate" |
| **module** | 模块（一个 .rs 文件） | "kernel_plan module" |
| **workspace** | 多个 crate 的集合 | "pegainfer workspace" |
| **kernel** | GPU 上的一个计算函数 | "embedding kernel" = 嵌入用的计算 |
| **variant** | 变体（同一东西的不同版本） | "gemm variant" = gemm 的某个版本 |
| **op / operation** | 操作，运算 | "matrix op" = 矩阵运算 |
| **selection** | 选择 | "kernel selection" = kernel 选择 |
| **plan** | 计划 | "kernel plan" = kernel 计划（清单） |
| **dump** | 转储（名词） | "dump facility" = 转储工具 |
| **facility** | 工具，功能 | "a dump facility" |
| **site** | 位置，地点 | "call site" = 调用点 |
| **counterpart** | 对应物 | "a counterpart for qwen3" = qwen3 对应的东西 |
| **refactor** | 重构（名词） | "this is a refactor" = 这是个重构 |
| **boundary** | 边界，范围 | "acceptance boundary" = 验收范围 |
| **e2e** | end-to-end = 端到端 | "e2e test" = 端到端测试 |
| **crate** | （同上） | |
| **newcomer** | 新人 | "good for newcomers" |
| **entry point** | 入口点 | "entry point into the crate" |
| **runtime** | 运行时 | "runtime selection" = 运行时选 |
| **backend** | 后端 | "cuBLAS backend" |
| **mechanical** | 机械的（不需要创造） | "largely mechanical" = 基本是机械活 |
| **milestone** | 里程碑 | - |
| **roadmap** | 路线图 | - |

## 形容词

| 词 | 意思 |
|---|------|
| **pure** | 纯粹的（不掺杂） |
| **existing** | 现有的 |
| **active** | 当前的，在用的 |
| **hardwired** | 写死的 |
| **centralized** | 集中的 |
| **mechanical** | 机械的 |
| **green** | 绿的（测试通过） |
| **red** | 红的（测试失败） |
| **good first** | 适合新人的（GitHub 标签） |

## 缩写

| 缩写 | 全称 | 意思 |
|------|------|------|
| **e2e** | end-to-end | 端到端 |
| **op** | operation | 操作 |
| **PR** | Pull Request | 拉取请求（合并代码的请求） |
| **CI** | Continuous Integration | 持续集成（自动跑测试） |
| **CUDA** | Compute Unified Device Architecture | NVIDIA GPU 编程框架 |
| **GEMM** | GEneral Matrix Multiply | 通用矩阵乘法 |
| **GEMV** | GEneral Matrix-Vector multiply | 矩阵乘向量 |
| **TPOT** | Time Per Output Token | 每个输出 token 的时间 |
| **TTFT** | Time To First Token | 第一个 token 的时间 |
| **MLP** | Multi-Layer Perceptron | 多层感知机（前馈网络） |
| **MoE** | Mixture of Experts | 混合专家（模型架构） |
| **EP** | Expert Parallelism | 专家并行 |
| **TP** | Tensor Parallelism | 张量并行 |
| **KV** | Key-Value | 注意力机制里的键值对 |
| **HD** | Head Dimension | 注意力头维度 |
| **BF16** | Brain Float 16 | 16 位浮点数（1 位符号 + 8 位指数 + 7 位尾数） |

## 项目相关

| 词 | 意思 |
|---|------|
| **pegainfer** | 项目名（pure inference） |
| **qwen3** | 阿里通义千问 v3 模型 |
| **qwen35** | 阿里通义千问 v3.5 模型 |
| **xiaguan** | 项目作者（GitHub 用户名） |
| **kernel_plan** | 项目里的一个文件 / 概念 |

---

## 怎么用这个字典

下次碰到不懂的英文，**先来这里查**。  
90% 的 issue 词汇都在这 50 个词以内。
