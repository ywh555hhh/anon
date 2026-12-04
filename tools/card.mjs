#!/usr/bin/env node
/**
 * card.mjs — 每日账卡片。两套风格，都照大师的路子来，不用“通用浅色卡片”。
 *
 *   node tools/card.mjs --out card.html [--check check.txt] [--print-height]
 *
 * 瑞士国际主义（Müller-Brockmann《Grid Systems in Graphic Design》/ Emil Ruder）:
 *   特粗无衬线字标 → 副标 → 一条朱红分割线 → 严格左对齐的三列网格。
 *   零圆角、零阴影、零色块，只有一个强调色；层级靠字重、字距、发丝线。
 *   tabular-nums 对齐数字，状态永远在最右一列（像账本，不像卡片）。
 *
 * 渲染：Chrome/Edge 无头 --screenshot（零依赖）。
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

/* ---------------- 数据 ---------------- */
const s = JSON.parse(execFileSync(process.execPath, [ROOT + 'tools/study.mjs', 'status', '--json'], { encoding: 'utf8' }));

let fails = [];
if (CHECK && existsSync(CHECK)) {
  const seg = readFileSync(CHECK, 'utf8').split('✗ 失败')[1] || '';
  fails = seg.split(/\r?\n/).map((l) => l.replace(/^\s*-\s*/, '').trim()).filter(Boolean);
}

const WD = ['日', '一', '二', '三', '四', '五', '六'];
const wd = WD[new Date(s.day + 'T00:00:00Z').getUTCDay()];
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const probes = {};
const yaml = readFileSync(ROOT + 'STATE.yaml', 'utf8');
for (const id of s.due.map((d) => d.id)) {
  const seg = yaml.split(new RegExp('^  - id: ' + id + '$', 'm'))[1] || '';
  const m = /^    probe:\s*(.+)$/m.exec(seg);
  if (m) probes[id] = String(m[1]).split('。')[0].trim();
}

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
      items.push({ id: idm[1], score: Number(sc[1]), why: (why.replace(/<!--[\s\S]*?-->/g, '').trim() || '没写依据') });
    }
    if (items.length) { lastWrong = { date: f.slice(0, -3), items: items.slice(0, 2) }; break; }
  }
} catch { /* ignore */ }

const qs = [...s.due].sort((a, b) => b.overdue - a.overdue).slice(0, 5);
const dying = fails.length > 0 || s.recent7 === 0 || s.ungraded.filter((d) => d !== s.day).length >= 3;
const lacks = [];
if (s.noEvidence.length) lacks.push(`${s.noEvidence.length} 条技能没有证据 · ${s.noEvidence.slice(0, 3).join(' / ')}`);
if (s.stalest && s.stalest.days >= 30) lacks.push(`${s.stalest.id} 已经 ${s.stalest.days} 天没碰`);
const oldD = s.ungraded.filter((d) => d !== s.day);
if (oldD.length) lacks.push(`${oldD.length} 份旧账没判分`);
if (!lacks.length) lacks.push('没有欠账');

const pad = (n) => String(n).padStart(2, '0');
const ctx = { s, wd, qs, probes, week, lastWrong, fails, dying, lacks, esc, pad, REPO, BRANCH };

/* ---------------- 风格：瑞士国际主义 ---------------- */
const SWISS = {
  h: (c) => Math.max(1080, 880 + 158 * c.qs.length + 128 * c.lastWrong.items.length),
  css: `
  :root { --ink:#0d0d0d; --mid:#4a4a4a; --mute:#8c8c8c; --line:#d9d9d9; --red:#e03c00; }
  * { margin:0; padding:0; box-sizing:border-box; }
  html,body { width:1080px; background:#fff; }
  body { color:var(--ink); font-family:"Helvetica Neue",Helvetica,Arial,"Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif;
         padding:56px 64px 40px; display:flex; flex-direction:column; gap:0; -webkit-font-smoothing:antialiased; }
  .mast { display:flex; align-items:flex-start; justify-content:space-between; }
  .logo { font-size:76px; font-weight:800; letter-spacing:-.045em; line-height:.86; }
  .logo i { font-style:normal; color:var(--red); }
  .meta { text-align:right; font-size:12px; letter-spacing:.26em; text-transform:uppercase; color:var(--mute); line-height:2; }
  .meta b { display:block; font-size:44px; letter-spacing:-.02em; color:var(--ink); font-weight:700; }
  .rule { height:5px; background:var(--red); margin:22px 0 0; }
  .goal { display:flex; gap:28px; padding:18px 0 0; font-size:19px; letter-spacing:.01em; color:var(--mid); line-height:1.5; }
  .goal span:first-child { flex:none; font-size:12px; letter-spacing:.26em; text-transform:uppercase; color:var(--mute); padding-top:7px; }

  .stats { display:grid; grid-template-columns:repeat(4,1fr); border-top:1px solid var(--line); border-bottom:1px solid var(--line); margin-top:30px; }
  .stat { padding:22px 0 18px; }
  .stat + .stat { border-left:1px solid var(--line); padding-left:26px; }
  .stat b { display:block; font-size:54px; font-weight:700; letter-spacing:-.03em; line-height:1; font-variant-numeric:tabular-nums; }
  .stat b em { font-style:normal; font-size:20px; color:var(--mute); font-weight:400; letter-spacing:0; }
  .stat i { display:block; margin-top:9px; font-style:normal; font-size:12px; letter-spacing:.2em; text-transform:uppercase; color:var(--mute); }

  .sec { display:flex; align-items:flex-end; gap:18px; margin:38px 0 4px; }
  .sec h2 { flex:none; font-size:12px; font-weight:700; letter-spacing:.26em; text-transform:uppercase; color:var(--ink); }
  .sec u { flex:1; height:1px; background:var(--line); text-decoration:none; margin-bottom:5px; }
  .sec s { flex:none; text-decoration:none; font-size:12px; letter-spacing:.12em; color:var(--mute); margin-bottom:1px; }

  .week { display:grid; grid-template-columns:repeat(7,1fr); gap:0; border-top:1px solid var(--line); }
  .day { padding:16px 0 14px; border-bottom:1px solid var(--line); }
  .day + .day { border-left:1px solid var(--line); padding-left:14px; }
  .day b { display:block; font-size:26px; font-weight:700; letter-spacing:-.02em; color:var(--mute); font-variant-numeric:tabular-nums; }
  .day u { display:block; height:4px; width:26px; margin-top:10px; background:var(--line); text-decoration:none; }
  .day i { display:block; margin-top:7px; font-style:normal; font-size:11px; letter-spacing:.16em; color:var(--mute); text-transform:uppercase; }
  .day.open b { color:var(--ink); } .day.open u { background:var(--red); opacity:.45; }
  .day.graded b { color:var(--ink); } .day.graded u { background:var(--ink); }

  .q { display:grid; grid-template-columns:86px 1fr 128px; border-bottom:1px solid var(--line); padding:22px 0 24px; }
  .q .st { text-align:right; font-size:12px; letter-spacing:.16em; text-transform:uppercase; color:var(--mute); line-height:1.9; padding-top:6px; }
  .q .st b { display:block; font-size:15px; letter-spacing:.1em; color:var(--ink); font-weight:600; }
  .q .st b.warn { color:var(--red); }
  .q .n { font-size:38px; font-weight:300; letter-spacing:-.04em; color:var(--mute); line-height:.95; font-variant-numeric:tabular-nums; }
  .q .id { font-size:30px; font-weight:700; letter-spacing:-.02em; }
  .q .id em { font-style:normal; font-size:13px; font-weight:500; letter-spacing:.1em; color:var(--mute); margin-left:12px; text-transform:uppercase; }
  .q .id em.warn { color:var(--red); }
  .q p { font-size:22px; line-height:1.62; color:var(--mid); margin-top:9px; max-width:720px; }
  .q.wrong .n { color:var(--red); font-size:22px; font-weight:600; }

  .lacks { border-top:1px solid var(--line); }
  .lacks li { list-style:none; font-size:21px; line-height:1.6; color:var(--mid); padding:12px 0; border-bottom:1px solid var(--line); }
  .lacks li::before { content:"—"; color:var(--red); margin-right:14px; }

  .gate { margin-top:30px; display:flex; align-items:baseline; gap:14px; font-size:19px; color:var(--mid); }
  .gate u { width:11px; height:11px; flex:none; text-decoration:none; background:var(--ink); }
  .gate.bad u { background:var(--red); }
  .gate b { font-weight:700; color:var(--ink); letter-spacing:.02em; }

  .spacer { flex:1; min-height:22px; }
  .foot { display:flex; justify-content:space-between; align-items:flex-end; gap:20px; border-top:1px solid var(--line); padding-top:14px;
          font-size:12px; letter-spacing:.12em; color:var(--mute); text-transform:uppercase; }
  .foot code { font-family:ui-monospace,Menlo,monospace; font-size:12px; letter-spacing:0; text-transform:none; }
  .foot em { font-style:normal; color:var(--red); }
  `,
  body: (c) => `
  <div class="mast">
    <div class="logo">anon<i>.</i></div>
    <div class="meta">daily brief<b>${c.s.day.slice(5).replace('-', '.')}</b>周${c.wd} · 07:30</div>
  </div>
  <div class="rule"></div>
  <div class="goal"><span>目标</span><span>${c.esc(c.s.goal)}</span></div>

  <div class="stats">
    <div class="stat"><b>${c.s.skillCount}</b><i>技能 / ${c.s.areas.length} 领域</i></div>
    <div class="stat"><b>L${c.s.avg}</b><i>平均等级 0–5</i></div>
    <div class="stat"><b>${c.s.ext}</b><i>带外部工件</i></div>
    <div class="stat"><b>${c.s.recent7}<em>/7</em></b><i>最近 7 天来过</i></div>
  </div>

  <div class="sec"><h2>最近 7 天</h2><u></u><s>空 = 没来 · 朱红 = 未判分 · 黑 = 判完</s></div>
  <div class="label">最近 7 天</div>
  <div class="week">${c.week.map((w) => `<div class="day ${w.state}"><b>${w.d.slice(8)}</b><u></u><i>${w.wd}</i></div>`).join('')}</div>

  <div class="sec"><h2>今天闭卷答 ${c.qs.length} 题</h2><u></u><s>先测后学</s></div>
  ${c.qs.map((q, i) => `
  <div class="q">
    <div class="n">${c.pad(i + 1)}</div>
    <div>
      <div class="id">${c.esc(q.id)}</div>
      <p>${c.esc(c.probes[q.id] || '（回仓库看题）')}</p>
    </div>
    <div class="st"><b class="${q.overdue > 0 ? 'warn' : ''}">L${q.level}</b>${q.overdue > 0 ? `逾期 ${q.overdue}d` : '今天到期'}</div>
  </div>`).join('')}

  ${c.lastWrong.items.length ? `<div class="sec"><h2>上次错在哪</h2><u></u><s>${c.lastWrong.date.slice(5).replace('-', '.')}</s></div>
  ${c.lastWrong.items.map((w) => `
  <div class="q wrong">
    <div class="n">${c.pad(c.qs.length + 1)}</div>
    <div>
      <div class="id">${c.esc(w.id)}</div>
      <p>${c.esc(w.why)}</p>
    </div>
    <div class="st"><b class="warn">${w.score}/2</b>上次</div>
  </div>`).join('')}` : ''}

  <div class="sec"><h2>还差什么</h2><u></u></div>
  <ul class="lacks">${c.lacks.map((l) => `<li>${c.esc(l)}</li>`).join('')}</ul>

  <div class="gate ${c.fails.length ? 'bad' : ''}">
    <u></u><span><b>${c.fails.length ? `闸门 ${c.fails.length} 项失败` : '闸门通过'}</b> · ${c.esc(c.fails[0] || '证据齐全、没有旧账、TRACKER 与 STATE 一致')}</span>
  </div>

  <div class="spacer"></div>
  <div class="foot">
    <code>github.com/${c.REPO} · 00-daily/${c.s.day}.md</code>
    <div>${c.dying ? '<em>仓库正在死</em>' : '答完再判分'}</div>
  </div>`,
};

/* ---------------- 输出 ---------------- */
const T = SWISS;
const cardH = T.h(ctx);
const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
  html,body { min-height:${cardH}px; }
  ${T.css}
</style></head><body>${T.body(ctx)}</body></html>`;

if (process.argv.includes('--print-height')) { console.log(cardH); process.exit(0); }
writeFileSync(OUT, html);
console.log(`✓ ${OUT} · swiss · 1080×${cardH}`);
