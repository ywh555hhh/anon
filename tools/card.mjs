#!/usr/bin/env node
/**
 * card.mjs — 把 status 渲染成一张 1080×1440 的浅色卡片（自包含 HTML，零依赖）。
 * 之后由 Chrome/Edge 无头渲染成 PNG（发 QQ）和 PDF（归档）。
 *
 *   node tools/card.mjs --out card.html [--check check.txt]
 *
 * 配色参考知乎上被反复讲的两条：单色相分层（明度/饱和代替多色相）+ 60/30/10 面积比。
 * 所以这里只有一个蓝色强调色，其余全是中性灰阶；语义色只出现在小徽章上。
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';

const HERE = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const ROOT = HERE.replace(/tools\/$/, '');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'card.html');
const CHECK = arg('--check', '');
const REPO = arg('--repo', process.env.GITHUB_REPOSITORY || 'ywh555hhh/anon');
const BRANCH = arg('--branch', process.env.GITHUB_REF_NAME || 'master');

const s = JSON.parse(execFileSync(process.execPath, [ROOT + 'tools/study.mjs', 'status', '--json'], { encoding: 'utf8' }));

let fails = [];
if (CHECK && existsSync(CHECK)) {
  const seg = readFileSync(CHECK, 'utf8').split('✗ 失败')[1] || '';
  fails = seg.split(/\r?\n/).map((l) => l.replace(/^\s*-\s*/, '').trim()).filter(Boolean);
}

const WD = ['日', '一', '二', '三', '四', '五', '六'];
const wd = WD[new Date(s.day + 'T00:00:00Z').getUTCDay()];
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const short = (t, n) => {
  let x = String(t).split('。')[0].trim();
  if (x.length > n) {
    const c = x.slice(0, n);
    const p = Math.max(c.lastIndexOf('，'), c.lastIndexOf('；'), c.lastIndexOf('、'));
    x = (p > n / 2 ? c.slice(0, p) : c) + '…';
  }
  return x;
};

const probes = {};
const yaml = readFileSync(ROOT + 'STATE.yaml', 'utf8');
for (const id of s.due.map((d) => d.id)) {
  const seg = yaml.split(new RegExp('^  - id: ' + id + '$', 'm'))[1] || '';
  const m = /^    probe:\s*(.+)$/m.exec(seg);
  if (m) probes[id] = short(m[1], 70);
}

// 最近 7 天的心跳
const week = [];
try {
  const dir = ROOT + '00-daily/';
  const seen = new Set(readdirSync(dir).filter((f) => f.endsWith('.md') && !f.startsWith('_')).map((f) => f.slice(0, -3)));
  const base = Date.parse(s.day + 'T00:00:00Z');
  for (let i = 6; i >= 0; i--) {
    const d = new Date(base - i * 86400000).toISOString().slice(0, 10);
    let state = 'none';
    if (seen.has(d)) {
      const body = readFileSync(dir + d + '.md', 'utf8');
      const q = (body.match(/^### Q/gm) || []).length;
      const g = (body.match(/^判分：\s*\d\s*\/\s*2/gm) || []).length;
      state = q > 0 && g >= q ? 'graded' : 'open';
    }
    week.push({ d, state, wd: WD[new Date(d + 'T00:00:00Z').getUTCDay()] });
  }
} catch { /* ignore */ }

// 上次错在哪
let lastWrong = { date: '', items: [] };
try {
  const dir = ROOT + '00-daily/';
  const files = readdirSync(dir).filter((f) => f.endsWith('.md') && !f.startsWith('_') && f.slice(0, -3) < s.day).sort().reverse();
  for (const f of files) {
    const blocks = readFileSync(dir + f, 'utf8').split(/^### Q/m).slice(1);
    const items = [];
    for (const b of blocks) {
      const idm = /^\d+ · ([a-z0-9-]+)/.exec(b);
      const sc = /^判分：\s*(\d)\s*\/\s*2/m.exec(b);
      if (!idm || !sc || Number(sc[1]) >= 2) continue;
      const why = (/^依据：(.+)$/m.exec(b) || [])[1] || '';
      items.push({ id: idm[1], score: Number(sc[1]), why: short(why.replace(/<!--[\s\S]*?-->/g, '').trim() || '没写依据', 56) });
    }
    if (items.length) { lastWrong = { date: f.slice(0, -3), items: items.slice(0, 2) }; break; }
  }
} catch { /* ignore */ }

const qs = [...s.due].sort((a, b) => b.overdue - a.overdue).slice(0, 5);
const dying = fails.length > 0 || s.recent7 === 0 || s.ungraded.filter((d) => d !== s.day).length >= 3;

const lacks = [];
if (s.noEvidence.length) lacks.push(`${s.noEvidence.length} 条技能没有证据 · ${s.noEvidence.slice(0, 3).join(' / ')}`);
if (s.stalest && s.stalest.days >= 30) lacks.push(`${s.stalest.id} 已经 ${s.stalest.days} 天没碰`);
const old = s.ungraded.filter((d) => d !== s.day);
if (old.length) lacks.push(`${old.length} 份旧账没判分（不判＝没学）`);
if (!lacks.length) lacks.push('没有欠账');

const cardH = Math.max(1120, Math.min(2100, 1024 + 176 * qs.length + 152 * lastWrong.items.length));
const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><style>
  :root {
    --ink: #16181d; --ink-2: #4b5058; --ink-3: #8b9199; --ink-4: #b9bec6;
    --line: #e9ebee; --page: #f6f7f9; --card: #ffffff;
    --blue: #2f6df6; --blue-6: #eef3ff; --blue-3: #d7e3ff;
    --amber: #b4761f; --amber-6: #fdf6ea;
    --green: #197a45; --green-6: #eef8f1;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1080px; }
  body {
    background: var(--page); color: var(--ink);
    font-family: -apple-system, "Segoe UI", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", sans-serif;
    -webkit-font-smoothing: antialiased; padding: 64px 64px 52px;
    display: flex; flex-direction: column; gap: 34px; min-height: ${cardH}px;
  }
  .top { display: flex; align-items: flex-start; justify-content: space-between; }
  .mark { font-size: 22px; letter-spacing: .16em; color: var(--ink-3); font-weight: 600; text-transform: uppercase; }
  .mark b { color: var(--ink); font-weight: 700; letter-spacing: 0; }
  .date { text-align: right; }
  .date b { display: block; font-size: 46px; font-weight: 680; letter-spacing: -.5px; line-height: 1.05; }
  .date i { font-style: normal; font-size: 19px; color: var(--ink-3); }
  .goal { font-size: 24px; line-height: 1.5; color: var(--ink-2); margin-top: -18px; }
  .goal em { font-style: normal; color: var(--blue); }

  .stats { display: flex; gap: 0; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
  .stat { flex: 1; padding: 22px 0 20px; }
  .stat + .stat { border-left: 1px solid var(--line); padding-left: 28px; }
  .stat b { display: block; font-size: 40px; font-weight: 660; line-height: 1.1; letter-spacing: -.5px; }
  .stat b em { font-style: normal; font-size: 22px; color: var(--ink-4); font-weight: 500; }
  .stat i { font-style: normal; font-size: 18px; color: var(--ink-3); }

  .sec { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: -14px; }
  .sec h2 { font-size: 19px; font-weight: 600; letter-spacing: .12em; color: var(--ink-3); }
  .sec span { font-size: 18px; color: var(--ink-4); }

  .week { display: flex; gap: 10px; }
  .day { flex: 1; height: 74px; border-radius: 14px; background: var(--card); border: 1px solid var(--line);
         display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; }
  .day b { font-size: 22px; font-weight: 600; color: var(--ink-4); }
  .day i { font-style: normal; font-size: 15px; color: var(--ink-4); }
  .day.open { background: var(--amber-6); border-color: #f2e3c6; }
  .day.open b { color: var(--amber); }
  .day.graded { background: var(--green-6); border-color: #d5ecdd; }
  .day.graded b { color: var(--green); }

  .list { display: flex; flex-direction: column; gap: 14px; }
  .q { background: var(--card); border: 1px solid var(--line); border-radius: 18px; padding: 24px 28px;
       display: flex; gap: 22px; align-items: flex-start;
       box-shadow: 0 1px 2px rgba(16,24,40,.04), 0 6px 16px rgba(16,24,40,.045); }
  .q .n { flex: none; width: 44px; height: 44px; border-radius: 12px; background: var(--blue-6);
          color: var(--blue); font-size: 21px; font-weight: 650;
          display: flex; align-items: center; justify-content: center; }
  .q .body { flex: 1; padding-top: 1px; }
  .q .id { font-size: 27px; font-weight: 620; letter-spacing: -.2px; }
  .q p { font-size: 24px; line-height: 1.62; color: var(--ink-2); margin-top: 6px; }
  .q.wrong { box-shadow: none; background: #fffdf9; border-color: #f0e4cf; }
  .q.wrong .n { background: var(--amber-6); color: var(--amber); font-size: 17px; }
  .tag { display: inline-block; font-size: 15px; font-weight: 600; padding: 3px 9px; border-radius: 6px;
         margin-left: 10px; vertical-align: 3px; letter-spacing: .02em; }
  .t-blue { background: var(--blue-6); color: var(--blue); }
  .t-amber { background: var(--amber-6); color: var(--amber); }
  .t-line { background: var(--page); color: var(--ink-3); }

  .lacks { background: var(--card); border: 1px solid var(--line); border-radius: 18px; padding: 8px 28px; }
  .lacks li { list-style: none; font-size: 23px; line-height: 1.55; color: var(--ink-2); padding: 10px 0 10px 24px;
              position: relative; border-bottom: 1px solid var(--line); }
  .lacks li:last-child { border-bottom: 0; }
  .lacks li::before { content: ""; position: absolute; left: 2px; top: 24px; width: 7px; height: 7px;
                      border-radius: 50%; background: var(--blue-3); }

  .gate { display: flex; align-items: center; gap: 12px; font-size: 21px; line-height: 1.5;
          padding: 18px 24px; border-radius: 14px; }
  .gate.good { background: var(--green-6); color: var(--green); }
  .gate.bad { background: #fdf3f2; color: #a8372c; }
  .gate .dot { width: 9px; height: 9px; border-radius: 50%; background: currentColor; flex: none; }

  .spacer { flex: 1; }
  .foot { display: flex; justify-content: space-between; align-items: center; gap: 24px;
          border-top: 1px solid var(--line); padding-top: 20px; font-size: 18px; color: var(--ink-4); }
  .foot code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 17px; color: var(--ink-3); }
  .foot em { font-style: normal; color: var(--amber); }
</style></head><body>

  <div class="top">
    <div class="mark"><b>anon</b> · 每日账</div>
    <div class="date"><b>${s.day.slice(5).replace('-', '.')}</b><i>周${wd}</i></div>
  </div>
  <div class="goal">${esc(s.goal)}</div>

  <div class="stats">
    <div class="stat"><b>${s.skillCount}</b><i>技能 / ${s.areas.length} 领域</i></div>
    <div class="stat"><b>L${s.avg}</b><i>平均等级 0–5</i></div>
    <div class="stat"><b>${s.ext}</b><i>带外部工件</i></div>
    <div class="stat"><b>${s.recent7}<em>/7</em></b><i>最近 7 天来过</i></div>
  </div>

  <div class="sec"><h2>最近 7 天</h2><span>空 = 没来 · 黄 = 没判分 · 绿 = 判完</span></div>
  <div class="week">${week.map((w) => `<div class="day ${w.state}"><b>${w.d.slice(8)}</b><i>${w.wd}</i></div>`).join('')}</div>

  <div class="sec"><h2>今天闭卷答 ${qs.length} 题</h2><span>先测后学</span></div>
  <div class="list">
  ${qs.map((q, i) => `
    <div class="q">
      <div class="n">${i + 1}</div>
      <div class="body">
        <div class="id">${esc(q.id)}<span class="tag t-blue">L${q.level}</span>${q.overdue > 0 ? `<span class="tag t-amber">逾期 ${q.overdue} 天</span>` : ''}</div>
        <p>${esc(probes[q.id] || '（回仓库看题）')}</p>
      </div>
    </div>`).join('')}
  </div>

  ${lastWrong.items.length ? `<div class="sec"><h2>上次错在哪</h2><span>${lastWrong.date.slice(5).replace('-', '.')}</span></div>
  <div class="list">
  ${lastWrong.items.map((w) => `
    <div class="q wrong">
      <div class="n">${w.score}/2</div>
      <div class="body">
        <div class="id">${esc(w.id)}</div>
        <p>${esc(w.why)}</p>
      </div>
    </div>`).join('')}
  </div>` : ''}

  <div class="sec"><h2>还差什么</h2></div>
  <div class="lacks"><ul>${lacks.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>

  <div class="gate ${fails.length ? 'bad' : 'good'}">
    <span class="dot"></span>
    <span>${fails.length ? `闸门 ${fails.length} 项失败 · ${esc(fails[0])}` : '闸门通过 · 证据齐全、没有旧账、TRACKER 与 STATE 一致'}</span>
  </div>

  <div class="spacer"></div>
  <div class="foot">
    <code>github.com/${REPO} · 00-daily/${s.day}.md</code>
    <div>${dying ? '<em>仓库正在死</em>' : '答完再判分'} · ${new Date(Date.now() + 8 * 3600e3).toISOString().slice(5, 16).replace('T', ' ')} CST</div>
  </div>
</body></html>`;

if (process.argv.includes('--print-height')) { console.log(cardH); process.exit(0); }
writeFileSync(OUT, html);
console.log(`✓ ${OUT}（${(html.length / 1024).toFixed(1)} KB，1080×${cardH}）`);
console.log(`HEIGHT=${cardH}`);
