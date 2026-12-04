#!/usr/bin/env node
/**
 * report.mjs — 把“今天该干嘛”压缩成一条能发到 QQ 的消息。零依赖。
 *
 *   node tools/report.mjs                      # 打印消息
 *   node tools/report.mjs --check ci.txt       # 附上 study.mjs check 的输出文件
 *   node tools/report.mjs --meta meta.txt      # 同时写 KEY=/LEVEL= 供 GITHUB_ENV
 *   node tools/report.mjs --repo ywh555hhh/anon
 *
 * 设计原则（对应 AGENTS.md）：
 *   - 一条消息 ≤ 12 行；题只给题干，不给答案（答案晚上自己写）。
 *   - 只发“今天必须动一下”的东西，不发统计报表。
 *   - 仓库正在死（7 天没记录 / 3 份没判分 / 闸门失败）→ 升级成 P0。
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const HERE = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const ROOT = HERE.replace(/tools\/$/, '');

const arg = (name, dflt) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : dflt;
};
const REPO = arg('--repo', process.env.GITHUB_REPOSITORY || 'ywh555hhh/anon');
const CHECK_FILE = arg('--check', '');
// 仓库默认分支可能是 master：别写死 main，否则链接永远 404
const BRANCH = arg('--branch', process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF_NAME || 'master');
const META = arg('--meta', '');

const status = JSON.parse(execFileSync(process.execPath, [ROOT + 'tools/study.mjs', 'status', '--json'], { encoding: 'utf8' }));

// 闸门结果（失败项原文，取「✗ 失败」之后的行）
let checkFails = [];
if (CHECK_FILE && existsSync(CHECK_FILE)) {
  const out = readFileSync(CHECK_FILE, 'utf8');
  const seg = out.split('✗ 失败')[1] || '';
  checkFails = seg.split(/\r?\n/).map((l) => l.replace(/^\s*-\s*/, '').trim()).filter(Boolean).slice(0, 3);
}

const WD = ['日', '一', '二', '三', '四', '五', '六'];
const wd = WD[new Date(status.day + 'T00:00:00Z').getUTCDay()];
const md = status.day.slice(5).replace('-', '/');
// 同一大跑两次（早/晚）时，用时段区分幂等键，不然晚上那条会被去重吃掉
const SLOT = new Date().getHours() >= 18 ? 'evening' : 'morning';

// 今天该动的题：到期的排前面，最多 3 条（QQ 上一眼能看完）
const qs = [...status.due].sort((a, b) => b.overdue - a.overdue).slice(0, 3);

// 读题干（probe）——只取第一句，剪到 52 字
const probes = {};
for (const s of qs) {
  try {
    const yaml = readFileSync(ROOT + 'STATE.yaml', 'utf8');
    const seg = yaml.split(new RegExp('^  - id: ' + s.id + '$', 'm'))[1] || '';
    const m = /^    probe:\s*(.+)$/m.exec(seg);
    if (m) {
      let t = m[1].split('。')[0].trim();
      if (t.length > 56) {
        const c = t.slice(0, 56);
        const p = Math.max(c.lastIndexOf('，'), c.lastIndexOf('；'), c.lastIndexOf('、'));
        t = (p > 24 ? c.slice(0, p) : c) + '…';
      }
      probes[s.id] = t;
    }
  } catch { /* ignore */ }
}

const lines = [`📚 anon ${md} 周${wd}`];
lines.push(`你有什么 ${status.skillCount} 条 / ${status.areas.length} 领域 / 平均 L${status.avg} / 工件 ${status.work.length}`);
if (qs.length) {
  lines.push(`今天测 ${qs.length} 条：`);
  qs.forEach((s, i) => {
    const late = s.overdue > 0 ? ` 逾期${s.overdue}d` : '';
    lines.push(`${i + 1}. ${s.id} L${s.level}${late}：${probes[s.id] || '（回仓库看题）'}`);
  });
} else {
  lines.push('今天没有到期条目。去新学一块，或把某条 next 提前。');
}

const lacks = [];
if (status.noEvidence.length) lacks.push(`${status.noEvidence.length} 条没证据`);
if (status.stalest && status.stalest.days >= 30) lacks.push(`${status.stalest.id} ${status.stalest.days} 天没碰`);
if (status.ungraded.length) {
  const old = status.ungraded.filter((d) => d !== status.day);
  lacks.push(old.length ? `${old.length} 份旧 daily 还没判分（不判＝没学）` : '今天的题还没判');
}
if (lacks.length) lines.push(`还差 ${lacks.join('；')}`);
if (checkFails.length) lines.push(`⚠️ 闸门 ${checkFails.length} 项：${checkFails.join(' ⏐ ')}`);
lines.push(`→ https://github.com/${REPO}/blob/${BRANCH}/00-daily/${status.day}.md`);

const msg = lines.join('\n');
process.stdout.write(msg + '\n');

// 升级规则：仓库正在死 → P0
const dying = checkFails.length > 0 || status.recent7 === 0 || status.ungraded.filter((d) => d !== status.day).length >= 3;
if (META) {
  writeFileSync(META, [
    `NOTIFY_TITLE=anon ${md} 周${wd}`,
    `NOTIFY_LEVEL=${dying ? 'P0' : 'P1'}`,
    `NOTIFY_KEY=anon-${status.day}-${SLOT}`,
  ].join('\n') + '\n');
}
