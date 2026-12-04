# 自动化：每天 07:30 一条 QQ

目标不是“报告”，是**在我开口之前先说一句话**：
今天该测哪几条、上次错在哪、仓库是不是正在死。

链路（复用已经验证过的那条，不新造）：

```
GitHub Actions（cron 23:30 UTC = 07:30 CST）
  └→ node tools/study.mjs tracker + newday   # 开今天的账
  └→ node tools/study.mjs check              # 体检
  └→ node tools/report.mjs                   # 压成 ≤12 行的消息 + P0/P1
  └→ git commit & push                       # 空跑也留一个 commit（“有没有来”的记录）
  └→ ssh VPS → /opt/notify/notify.sh         # VPS 上登录的 QQ（snowluma OneBot）→ 手机
```

> **状态：已配置并跑通（2026-12-04）。** 三个 secret 已写入仓库，
> 专用密钥在本机 `~/.ssh/anon_ci`（公钥已加到 VPS 的 `authorized_keys`）。
> 首次手动触发的 run 返回 `notify rc=0 / parts=1`，手机已收到一条。
> 从次日 07:30 起自动。下面是换机器/换 VPS 时重配的步骤。

## 要配的三样（一次）

1. **建一把只给 CI 用的钥匙**（在本机）：
   ```bash
   ssh-keygen -t ed25519 -C anon-github-actions -f ~/.ssh/anon_ci -N ""
   ssh-copy-id -i ~/.ssh/anon_ci.pub root@<VPS>
   ```
2. **仓库 → Settings → Secrets and variables → Actions** 加三个：

   | 名字 | 内容 |
   |---|---|
   | `NOTIFY_SSH_KEY` | `~/.ssh/anon_ci` 的**全部内容**（含 `-----BEGIN…` 那一行） |
   | `NOTIFY_HOST` | VPS 的 IP/域名 |
   | `NOTIFY_USER` | `root`（或运行 OneBot 的那个用户） |

   三个都配了才会发消息；没配 `NOTIFY_HOST` 时 workflow 会跳过推送步骤，其余照跑。
3. **第一次手动跑一遍**：Actions → `daily` → Run workflow，或
   ```bash
   gh workflow run daily.yml
   gh run watch
   ```

## 卡片（不是文字）

图片由 `tools/card.mjs` 生成自包含 HTML，再由无头 Chrome 截成 PNG（同时留一份 PDF），
`scp` 到 VPS 后用 `notify.sh --image` 发出去。图挂了会自动退回文字版。

配色刻意做窄，理由来自知乎上被反复讲的两条：

- **单色相分层**：只有一个蓝色强调色（`#2f6df6`），其余全是中性灰阶，层次靠明度/间距而不是靠多色相。
- **60/30/10**：60% 近白底（`#f6f7f9` + 白卡）、30% 中性文字、10% 蓝色点缀；语义色只出现在小徽章上。
- 留白 64px、卡片间距 14px、阴影两级（`0 1px 2px` + `0 6px 16px / 4–5%`），对比度全部按 WCAG 校验。
- 高度按题目数动态算（`--print-height`），不留大片空白；Linux 字体度量比 Windows 高，已留 80px 余量。

卡片里固定五块：**最近 7 天心跳**（空=没来 / 黄=没判分 / 绿=判完）、**今天闭卷答 N 题**、
**上次错在哪**（最近一次判分 <2 的题 + 依据）、**还差什么**、**闸门状态**。

## 文字版长什么样（图片失败时的兜底）

```
📚 anon 12/04 周五
你有什么 10 条 / 5 领域 / 平均 L1.3 / 工件 1
今天测 2 条：
1. kernel-plan L2：KernelPlan 这种“纯静态文档 + dump”的结构…
2. attention-math L1：手写 attention 的三个矩阵乘法（形状要对）…
还差 attention-math 181 天没碰；今天的题还没判
→ https://github.com/ywh555hhh/anon/blob/main/00-daily/2026-12-04.md
```

刻意压成这个形状的原因：
- **题只给题干，不给答案**（答案要晚上自己写，否则就是“看着答案学”）。
- **最多 3 条**，超过就不是提醒而是报表。
- 最后一行永远是**一个能点开的文件**，而不是“详情见后台”。

## 什么时候会变成 P0

`report.mjs` 只在“仓库正在死”时升级（P0 会绕过静默时段）：

- `check` 有任何失败项，或
- 最近 7 天一天记录都没有，或
- 有 ≥3 份旧 daily 没判分。

平时都是 P1。同一 `(日期, 时段)` 只发一次（`--key` 幂等），所以手动重跑不会刷屏。

## 睡前来一条（可选）

`daily.yml` 里再加一行 cron 即可（22:00 CST），`report.mjs` 会按当前小时自动把 key 换成 `-evening`，不会被去重吃掉：

```yaml
on:
  schedule:
    - cron: '30 23 * * *'   # 07:30
    - cron: '00 14 * * *'   # 22:00
```

## 会怎么坏，怎么查

| 现象 | 原因 | 处理 |
|---|---|---|
| 完全没消息 | 三个 secret 缺一个 / 被 GitHub 跳过 | Actions 日志里找 `QQ 通知` 是否 skipped |
| `notify rc=3` | VPS 上 `/opt/notify/notify.sh` 缺配置 | SSH 上去看 `/opt/notify` |
| `notify rc=4` | OneBot 容器挂了 | 重启容器；下次 cron 会自动重发 |
| `rc=2` | 幂等命中（同一时段已发过） | 正常，不要重试 |
| 消息里 `⚠️ 闸门 N 项` | 旧账没判分 / STATE 有问题 | 按 `node tools/study.mjs check` 修 |
| 每天多一个 commit | 设计如此：这是“有没有来”的心跳 | 不想留就删掉 workflow 的「写回」步骤 |
| Actions 提示 Node.js 20 deprecated | `actions/*@v4` 的告警，可忽略 | 想清干净就把三个 action 升到 v5 |

## 换钥匙 / 轮换

```bash
# 本机重新生成，替换 VPS 上带 anon-github-actions 注释那一行
ssh-keygen -t ed25519 -C anon-github-actions -f ~/.ssh/anon_ci -N ""
ssh -i ~/.ssh/<你的VPS私钥> root@<VPS> "sed -i '/anon-github-actions/d' ~/.ssh/authorized_keys"
ssh -i ~/.ssh/<你的VPS私钥> root@<VPS> "echo '$(cat ~/.ssh/anon_ci.pub)' >> ~/.ssh/authorized_keys"
gh secret set NOTIFY_SSH_KEY --repo ywh555hhh/anon < ~/.ssh/anon_ci
```

## 成本与边界

- public 仓库的 Actions 免费，每天一次约 20 秒。
- 仓库里只有代码，**没有任何密钥**；三样东西全在 GitHub Secrets 和 VPS 上。
- 不引数据库、不引服务：这条链路本身就是 `node` + `ssh` + 已有的 OneBot。
- 只做提醒，不做“自动学习”：判卷必须由独立的一次 agent 调用完成（见 `AGENTS.md`）。
