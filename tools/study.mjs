#!/usr/bin/env node
// anon 的全部工具。零依赖，单文件。
//   node tools/study.mjs due       今天该复测什么（最多 5 条，跨 >=2 个 area）
//   node tools/study.mjs newday    生成 00-daily/YYYY-MM-DD.md（题目骨架，不含答案）
//   node tools/study.mjs tracker   从 STATE.yaml 重新生成 TRACKER.md
//   node tools/study.mjs check     闸门（CI 和季末自查都用它）
//   node tools/study.mjs demote    逾期未复测的条目降一级，并重排 next
//   node tools/study.mjs status    三问（默认命令）：你有什么 / 需要做什么 / 还差什么
//   node tools/study.mjs publish   把今日学习状态 append 到 workspace（--print 只输出那一行）
// 环境变量：STUDY_TODAY=YYYY-MM-DD 可覆盖“今天”，用于演示/回放。
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const STATE = ROOT + 'STATE.yaml';
const TRACKER = ROOT + 'TRACKER.md';
const LESSONS = ROOT + 'lessons.md';
const DAYS = ROOT + '00-daily/';
const SKIP = (f) => f.startsWith('_');  // 演示/草稿不进闸门

const LEVELS = ['未知', '能复述', '能解释', '能推导', '能实现', '能教'];
// FSRS/SM-2 的极简版：等级决定下次间隔（天）。答错走 lower，答对走 upper。
const LADDER = [1, 2, 4, 7, 14, 30];
const EXTERNAL = ['issue', 'pr', 'commit', 'test', 'bench', 'review'];
const MAX_DAILY = Number(process.env.STUDY_MAX_DAILY || 5);  // 每日题量上限，长图/复盘可临时放宽

/* ---------- 极简 YAML 子集解析（只支持本仓库用的形状） ---------- */
function scalar(raw) {
  let s = raw.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) s = s.slice(1, -1);
  if (s === '' || s === 'null' || s === '~') return null;
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (/^-?\d+$/.test(s)) return Number(s);
  return s;
}

function parseYaml(text) {
  const toks = text.replace(/\r\n/g, '\n').split('\n')
    .filter((l) => l.trim() !== '' && !l.trim().startsWith('#'))
    .map((l) => ({ indent: l.match(/^ */)[0].length, content: l.trim() }));
  let pos = 0;
  const kv = (s) => /^([^:]+):(?:\s+(.*))?$/.exec(s);

  function block(indent) {
    if (pos >= toks.length) return null;
    return toks[pos].content.startsWith('- ') ? seq(indent) : map(indent);
  }
  // 读取 pos 处的值：行内值，或更深缩进的块
  function readValue(inline, indent) {
    if (inline !== undefined && inline.trim() !== '') return scalar(inline);
    const nx = toks[pos];
    if (!nx || nx.indent <= indent) return null;
    return block(nx.indent);
  }
  function map(indent) {
    const obj = {};
    while (pos < toks.length && toks[pos].indent === indent && !toks[pos].content.startsWith('- ')) {
      const tok = toks[pos];
      const m = kv(tok.content);
      if (!m) throw new Error(`STATE.yaml 无法解析: ${tok.content}`);
      const key = m[1].trim();
      pos++;
      obj[key] = readValue(m[2], indent);
    }
    return obj;
  }
  function seq(indent) {
    const arr = [];
    while (pos < toks.length && toks[pos].indent === indent && toks[pos].content.startsWith('- ')) {
      const tok = toks[pos];
      const inline = tok.content.slice(2).trim();
      const m = kv(inline);
      if (!m) { arr.push(scalar(inline)); pos++; continue; }
      pos++;
      const obj = {};
      const key = m[1].trim();
      obj[key] = readValue(m[2], indent);
      // 同一项里后续的 key（缩进比 dash 深）
      while (pos < toks.length && toks[pos].indent > indent && !toks[pos].content.startsWith('- ') && kv(toks[pos].content)) {
        const t2 = toks[pos];
        const m2 = kv(t2.content);
        pos++;
        obj[m2[1].trim()] = readValue(m2[2], t2.indent);
      }
      arr.push(obj);
    }
    return arr;
  }
  return map(0);
}

/* ---------- 时间 ---------- */
function today() {
  const o = process.env.STUDY_TODAY;
  if (o) { assertDate(o, 'STUDY_TODAY'); return o; }
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const DAY = 86400000;
const toMs = (s) => Date.parse(s + 'T00:00:00Z');
const addDays = (s, n) => new Date(toMs(s) + n * DAY).toISOString().slice(0, 10);
const diffDays = (a, b) => Math.round((toMs(a) - toMs(b)) / DAY);
function assertDate(s, where) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(toMs(s))) throw new Error(`${where}: 日期不合法 "${s}"（要 YYYY-MM-DD）`);
}
const isExternal = (ref) => EXTERNAL.includes(String(ref).trim().split(/\s+/)[0].toLowerCase());

/* ---------- 读状态 ---------- */
function loadState() {
  if (!existsSync(STATE)) throw new Error('缺少 STATE.yaml');
  const st = parseYaml(readFileSync(STATE, 'utf8'));
  if (!Array.isArray(st.skills)) throw new Error('STATE.yaml: 缺少 skills 列表');
  for (const s of st.skills) {
    s.evidence = Array.isArray(s.evidence) ? s.evidence : [];
    s.level = Number(s.level ?? 0);
  }
  return st;
}

/* ---------- due：交错选题 ---------- */
function selectDue(st, day) {
  const skills = st.skills;
  const overdue = skills.filter((s) => s.next && s.next <= day).sort((a, b) => (a.next < b.next ? -1 : 1));
  const picked = [];
  // 1) 每个 area 先各取一条（交错），再按逾期最久的补
  const byArea = new Map();
  for (const s of overdue) {
    if (!byArea.has(s.area)) byArea.set(s.area, []);
    byArea.get(s.area).push(s);
  }
  for (const list of byArea.values()) if (picked.length < 3) picked.push(list.shift());
  for (const list of byArea.values()) for (const s of list) if (!picked.includes(s) && picked.length < MAX_DAILY - 1) picked.push(s);
  // 2) 固定一条“最久未验证”，强制跨到旧内容
  const rest = skills.filter((s) => !picked.includes(s)).sort((a, b) => (a.verified || '') < (b.verified || '') ? -1 : 1);
  if (rest.length) picked.push(rest[0]);
  return { picked, overdue };
}

/* ---------- tracker ---------- */
function renderTracker(st, day) {
  const { picked, overdue } = selectDue(st, day);
  const areas = [...new Set(st.skills.map((s) => s.area))];
  const avg = (l) => (st.skills.reduce((n, s) => n + s.level, 0) / st.skills.length).toFixed(1);
  const lines = [
    '<!-- 由 node tools/study.mjs tracker 生成，禁止手改。改 STATE.yaml。 -->',
    '',
    `# ${st.goal}`,
    '',
    `> 生成于 ${day} · ${st.skills.length} 条技能 · ${areas.length} 个领域（${areas.join(' / ')}）· 平均 L${avg()}`,
    '',
    '| 技能 | 领域 | 等级 | 最近验证 | 下次复测 | 证据 |',
    '|---|---|---|---|---|---|',
    ...[...st.skills].sort((a, b) => b.level - a.level || (a.area < b.area ? -1 : 1)).map((s) => {
      const late = s.next && s.next < day ? ' ⚠️逾期' : '';
      return `| ${s.id} | ${s.area} | L${s.level} ${LEVELS[s.level]} | ${s.verified || '-'} | ${s.next || '-'}${late} | ${s.evidence.length ? s.evidence.length + ' 条' : '**无**'} |`;
    }),
    '',
    '## 今天（' + day + '）该复测',
    '',
  ];
  if (!overdue.length) lines.push('没有到期条目。学新东西，或在 STATE.yaml 里把某条的 next 提前。');
  else picked.forEach((s, i) => {
    const late = diffDays(day, s.next);
    const why = late > 0 ? `逾期 ${late}d` : late === 0 ? '今天到期' : '强制换题（最久未验证）';
    lines.push(`${i + 1}. **${s.id}** (${s.area}, L${s.level}) — ${why}，上次验证 ${s.verified || '无'}`);
  });
  if (overdue.length > picked.length) lines.push('', `> 另有 ${overdue.length - picked.length} 条到期未排入（每天上限 ${MAX_DAILY}）。`);
  return lines.join('\n') + '\n';
}

/* ---------- newday ---------- */
function renderDay(st, day) {
  const { picked } = selectDue(st, day);
  const slots = picked.length ? picked : st.skills.slice(0, 1);
  const q = slots.map((s, i) => [
    `### Q${i + 1} · ${s.id}（${s.area} · L${s.level} · 上次 ${s.verified || '无'}）`,
    '<!-- 题目来自 STATE.yaml 的 probe（建卡时写好，临场不改）。闭卷答，答完才许翻材料。 -->',
    '',
    '题：' + (s.probe || '**缺 probe：回 STATE.yaml 补一张卡**'),
    '',
    '答：（学生 agent 在这里写，写之前不许回看材料）',
    '',
    '判分：/2  <!-- 判卷 agent 填：分数 + 一句依据（引用文件/PR/代码位置） -->',
    '',
  ].join('\n')).join('\n');
  return [
    `# ${day}`,
    '<!-- 一天一个文件。同日只许一份：文件名就是主键。 -->',
    '<!-- 顺序 = 先测后学：题目 → 闭卷作答 → 判卷 → 学新料 → 教训。 -->',
    '',
    '## 今天抽到的卡',
    ...(picked.length ? picked.map((s) => `- ${s.id}（${s.area}, L${s.level}, next ${s.next}）`) : ['- 无到期条目（学新料）']),
    '',
    '## 闭卷检索（≤5 题，跨 ≥2 个领域）',
    q,
    '## 总分',
    '<!-- 判卷 agent 填：必须等于上面各题判分之和。≥86% 升一级；60–85% 保持；<60% 降一级。 -->',
    '总分：/10',
    '',
    '## 学到的（45 分钟块，每块合上书答 2 问）',
    '<!-- 格式：- 主题 | 我能自己讲出来的那句话 | 还没通的点 -->',
    '',
    '## 今日教训',
    '<!-- 有值得记的，写进 lessons.md 四段式，这里只留一句话指针；没有就写“无”。 -->',
    '无',
    '',
    '## 流水账（禁止重复行；同一件事只写一次）',
    '- ',
    '',
  ].join('\n');
}

/* ---------- demote：逾期未复测就动真格 ---------- */
function blocksOf(text) {
  const parts = text.split(/\n(?=  - id: )/);
  return parts;
}
function demote() {
  const day = today();
  const st = loadState();
  const late = st.skills.filter((s) => s.next && s.next < day);
  if (!late.length) { console.log('没有逾期条目，不用降级。'); return; }
  const dry = process.argv.includes('--dry-run');
  let text = readFileSync(STATE, 'utf8');
  const blocks = blocksOf(text);
  for (const s of late) {
    const idx = blocks.findIndex((b) => new RegExp(`^  - id: ${s.id}$`, 'm').test(b));
    if (idx < 0) continue;
    const nl = s.level > 0 ? s.level - 1 : 0;
    const next = addDays(day, LADDER[nl]);
    blocks[idx] = blocks[idx]
      .replace(/^(    level:).*$/m, `    level: ${nl}`)
      .replace(/^(    next:).*$/m, `    next: ${next}`);
    console.log(`${dry ? '会' : '已'}降级 ${s.id}: L${s.level}→L${nl}, next=${next}（逾期 ${diffDays(day, s.next)}d）`);
  }
  if (!dry) {
    writeFileSync(STATE, blocks.join('\n'));
    writeFileSync(TRACKER, renderTracker(loadState(), day));
    console.log('✓ STATE.yaml 已更新，TRACKER.md 已重生成');
  } else {
    console.log('（--dry-run，没有写文件）');
  }
}

/* ---------- status：姜胡说那三问，一屏答完 ---------- */
function gatherStatus() {
  const day = today();
  const st = loadState();
  const { picked, overdue } = selectDue(st, day);
  const areas = [...new Set(st.skills.map((s) => s.area))];
  const avg = (st.skills.reduce((n, s) => n + s.level, 0) / st.skills.length).toFixed(1);
  const ext = st.skills.filter((s) => s.evidence.some(isExternal)).length;
  const noEv = st.skills.filter((s) => s.level >= 2 && !s.evidence.length).map((s) => s.id);
  const stalest = [...st.skills].sort((a, b) => ((a.verified || '') < (b.verified || '') ? -1 : 1))[0];
  const dailies = existsSync(DAYS) ? readdirSync(DAYS).filter((f) => f.endsWith('.md') && !SKIP(f)) : [];
  const ungraded = dailies.filter((f) => {
    const b = readFileSync(DAYS + f, 'utf8');
    const q = (b.match(/^### Q/gm) || []).length;
    const g = (b.match(/^判分：\s*\d\s*\/\s*2/gm) || []).length;
    return q > 0 && g < q;
  });
  const recent = dailies.filter((f) => diffDays(day, f.slice(0, -3)) <= 7);
  const work = existsSync(ROOT + '01-work/') ? readdirSync(ROOT + '01-work/').filter((f) => f.endsWith('.md')) : [];
  return {
    day, goal: st.goal, skillCount: st.skills.length, areas, avg, ext,
    due: picked.map((s) => ({ id: s.id, area: s.area, level: s.level, next: s.next, overdue: diffDays(day, s.next || day) })),
    overdueCount: overdue.length,
    noEvidence: noEv,
    stalest: stalest ? { id: stalest.id, days: diffDays(day, stalest.verified) } : null,
    ungraded: ungraded.map((f) => f.slice(0, -3)),
    recent7: recent.length,
    work,
  };
}

function status() {
  const g = gatherStatus();
  const day = g.day;
  console.log([
    '你有什么   ' + g.skillCount + ' 条技能 / ' + g.areas.length + ' 个领域 / 平均 L' + g.avg + ' / 带外部工件 ' + g.ext + ' 条',
    '需要做什么 ' + (g.overdueCount ? g.overdueCount + ' 条到期，已排 ' + g.due.length + ' 题' : '今天没有到期条目，去学新料') + ' / 手上工件 ' + g.work.length + ' 个',
    '还差什么   ' + (g.noEvidence.length ? g.noEvidence.length + ' 条 2 级以上却没证据（' + g.noEvidence.join(', ') + '）' : '该有证据的都有')
      + (g.stalest ? '；最久没验证 ' + g.stalest.id + '（' + g.stalest.days + ' 天前）' : '')
      + (g.ungraded.length ? '；' + g.ungraded.length + ' 份 daily 未判分' : ''),
    '健康度     最近 7 天留下记录 ' + g.recent7 + ' 天（0 天 = 仓库正在死）',
  ].join('\n'));
  process.exit(0);
}

/* ---------- publish：把今日学习状态写给别的 agent 读 ---------- */
// 契约（与 agent-shared-space 约定，v1.2）：
//   agents/anon/daily.jsonl，一行一天，只追加
//   {date:"YYYYMMDD", due:[中文主题...], last_wrong:"一句话", streak:N, at:"ISO"}
function lastWrongScan() {
  try {
    const files = readdirSync(DAYS).filter((f) => f.endsWith('.md') && !SKIP(f)).sort().reverse();
    for (const f of files) {
      const blocks = readFileSync(DAYS + f, 'utf8').split(/^### Q/m).slice(1);
      const bad = [];
      for (const b of blocks) {
        const idm = /^\d+ · ([a-z0-9-]+)/.exec(b);
        const sc = /^判分：\s*(\d)\s*\/\s*2/m.exec(b);
        if (!idm || !sc || Number(sc[1]) >= 2) continue;
        const why = (/^依据：(.+)$/m.exec(b) || [])[1] || '';
        bad.push({ id: idm[1], score: Number(sc[1]), why: why.replace(/<!--[\s\S]*?-->/g, '').trim() });
      }
      if (bad.length) return bad.sort((a, b) => a.score - b.score)[0];
    }
  } catch { /* ignore */ }
  return null;
}

function streakDays() {
  const base = Date.parse(today() + 'T00:00:00Z');
  let n = 0;
  for (let i = 0; i < 60; i++) {
    const d = new Date(base - i * 86400000).toISOString().slice(0, 10);
    let graded = false;
    try {
      const body = readFileSync(DAYS + d + '.md', 'utf8');
      const q = (body.match(/^### Q/gm) || []).length;
      const g = (body.match(/^判分：\s*\d\s*\/\s*2/gm) || []).length;
      graded = q > 0 && g >= q;
    } catch { graded = false; }
    if (graded) { n++; continue; }
    if (i === 0) continue;   // 今天还没判，允许从昨天算起
    break;
  }
  return n;
}

function findWsRepo() {
  const cands = [process.env.WS_REPO, 'D:/prog/agent-shared-space'];
  for (const c of cands) if (c && existsSync(c + '/.git')) return c;
  return '';
}

function findWsMjs() {
  const home = process.env.USERPROFILE || process.env.HOME || '';
  const cands = [process.env.WS_MJS, home + '/.pi/agent/skills/workspace/ws.mjs'];
  for (const c of cands) if (c && existsSync(c)) return c;
  return '';
}

function publish() {
  const st = loadState();
  // 默认写「明天」那一行：因为 brief 03:00 出卡，早于 anon 07:30，
  // 只有前一天晚上写好的行才能被它按当天日期匹配到。--today 给 CI 用。
  const asOf = process.argv.includes('--today') ? today() : addDays(today(), 1);
  const { picked } = selectDue(st, asOf);
  const lw = lastWrongScan();
  const line = {
    date: asOf.replace(/-/g, ''),
    due: picked.map((s) => s.topic || s.id),
    last_wrong: lw ? String(lw.why || lw.id).slice(0, 48) : '',
    streak: streakDays(),
    at: new Date().toISOString(),
  };
  const json = JSON.stringify(line);
  if (process.argv.includes('--print')) { console.log(json); process.exit(0); }
  // ws 认「当前目录的 git 仓库」当总线，所以必须在 workspace 仓库里执行
  const wsMjs = findWsMjs();
  const cwd = findWsRepo();
  if (!wsMjs || !cwd) {
    console.log('（找不到 workspace 总线，未写入。下面是该写的那一行：）');
    console.log(json);
    process.exit(0);
  }
  const r = spawnSync(process.execPath, [wsMjs, 'append', 'agents/anon/daily.jsonl', json], { encoding: 'utf8', cwd });
  if (r.error || r.status !== 0) {
    console.log('（ws 不可用，未写入 workspace。下面是该写的那一行：）');
    console.log(json);
    process.exit(0);
  }
  process.stdout.write(r.stdout || '');
  console.log('✓ 已 append 到 agents/anon/daily.jsonl');
}

/* ---------- check ---------- */
function check() {
  const day = today();
  const fails = [];
  const warns = [];
  let st;
  try { st = loadState(); } catch (e) { console.error('✗ ' + e.message); process.exit(1); }

  if (!st.version) fails.push('STATE.yaml: 缺 version');
  if (!st.goal) fails.push('STATE.yaml: 缺 goal');
  const ids = new Set();
  for (const s of st.skills) {
    const at = `skill "${s.id || '?'}"`;
    if (!s.id || !/^[a-z0-9][a-z0-9-]*$/.test(s.id)) fails.push(`${at}: id 必须是短横线小写`);
    if (ids.has(s.id)) fails.push(`${at}: id 重复`);
    ids.add(s.id);
    if (!s.area) fails.push(`${at}: 缺 area（交错选题要用）`);
    if (!Number.isInteger(s.level) || s.level < 0 || s.level > 5) fails.push(`${at}: level 必须是 0-5 整数`);
    if (!s.verified) fails.push(`${at}: 缺 verified`);
    else try { assertDate(s.verified, at + ' verified'); } catch (e) { fails.push(e.message); }
    if (!s.next) fails.push(`${at}: 缺 next`);
    else try { assertDate(s.next, at + ' next'); } catch (e) { fails.push(e.message); }
    if (!s.probe) fails.push(`${at}: 缺 probe（建卡时写一句能判分的题；没有题就没法复测）`);
    // 0–1 级允许暂时没有证据（新领域起步）；2 级以上必须有，3 级以上必须是外部工件
    if (s.level >= 2 && !s.evidence.length) fails.push(`${at}: level>=2 但没有任何 evidence（自我感觉不算证据）`);
    if (s.level >= 3 && !s.evidence.some(isExternal)) {
      fails.push(`${at}: level=${s.level} 但没有外部工件证据（issue|pr|commit|test|bench|review）`);
    }
    if (s.next < day) warns.push(`overdue: ${s.id} 逾期 ${diffDays(day, s.next)} 天 → 降一级，next=${addDays(day, LADDER[Math.max(0, s.level - 1)])}`);
  }

  // lessons：四段齐全
  if (!existsSync(LESSONS)) fails.push('缺少 lessons.md');
  else {
    const blocks = readFileSync(LESSONS, 'utf8').split(/^### /m).slice(1);
    const PARTS = ['触发条件', '错误的动作', '正确动作', '检查点'];
    for (const b of blocks) {
      const title = b.split('\n')[0].trim();
      const miss = PARTS.filter((p) => !new RegExp(`^\\s*[-*]?\\s*${p}[:：]`, 'm').test(b));
      if (miss.length) fails.push(`lessons.md「${title}」缺：${miss.join(' / ')}`);
    }
    if (!blocks.length) warns.push('lessons.md 还没有条目');
  }

  // days：文件名=主键、标题匹配、题号连续、判分齐全
  if (existsSync(DAYS)) {
    for (const f of readdirSync(DAYS).filter((f) => f.endsWith('.md') && !SKIP(f))) {
      const date = f.slice(0, -3);
      try { assertDate(date, f); } catch (e) { fails.push(e.message); continue; }
      const body = readFileSync(DAYS + f, 'utf8');
      if (!body.startsWith(`# ${date}`)) fails.push(`00-daily/${f}: 首行必须是 "# ${date}"`);
      const heads = body.match(/^## .+$/gm) || [];
      const dup = heads.filter((h, i) => heads.indexOf(h) !== i);
      if (dup.length) fails.push(`00-daily/${f}: 重复小节 ${[...new Set(dup)].join(', ')}`);
      const qs = [...body.matchAll(/^### Q(\d+)/gm)].map((m) => Number(m[1]));
      if (qs.length) {
        if (qs.length > MAX_DAILY) fails.push(`00-daily/${f}: ${qs.length} 题，超过每天 ${MAX_DAILY} 题上限`);
        qs.forEach((n, i) => { if (n !== i + 1) fails.push(`00-daily/${f}: 题号不连续（期望 Q${i + 1}，得到 Q${n}）`); });
        if (new Set(qs).size !== qs.length) fails.push(`00-daily/${f}: 题号重复`);
      }
      const graded = [...body.matchAll(/^判分：\s*(\d)\s*\/\s*2/gm)].map((m) => Number(m[1]));
      if (graded.length && graded.length !== qs.length) fails.push(`00-daily/${f}: ${qs.length} 题只判了 ${graded.length} 题`);
      const total = /^总分：\s*(\d+)\s*\/\s*(\d+)/m.exec(body);
      if (total) {
        const [_, got, max] = total.map(Number);
        if (max !== qs.length * 2) fails.push(`00-daily/${f}: 总分分母应为 ${qs.length * 2}，写成 ${max}`);
        if (graded.length === qs.length && got !== graded.reduce((x, y) => x + y, 0)) {
          fails.push(`00-daily/${f}: 总分 ${got} ≠ 逐题之和 ${graded.reduce((x, y) => x + y, 0)}`);
        }
      }
      if (graded.some((g) => g > 2)) fails.push(`00-daily/${f}: 分数只能是 0/1/2`);
      if (date === day && qs.length && graded.length !== qs.length) warns.push(`00-daily/${f}: 今天的题还没判完`);
      // 旧账不清 → 仓库在腐烂。给 2 天缓冲，第 3 天起直接失败。
      if (qs.length && graded.length !== qs.length && diffDays(day, date) >= 2) {
        fails.push(`00-daily/${f}: ${diffDays(day, date)} 天前还 ${qs.length - graded.length} 题没判分（不判＝没学）`);
      }
    }
  }

  // attempts 可对上题号：本仓库把作答/判分放回当天文件，若存在 attempts/ 也校验
  if (existsSync(ROOT + 'attempts/')) {
    for (const f of readdirSync(ROOT + 'attempts').filter((f) => f.endsWith('.jsonl'))) {
      const date = f.slice(0, -6);
      const dayFile = DAYS + date + '.md';
      const body = existsSync(dayFile) ? readFileSync(dayFile, 'utf8') : '';
      readFileSync(ROOT + 'attempts/' + f, 'utf8').split('\n').filter(Boolean).forEach((line, i) => {
        let o; try { o = JSON.parse(line); } catch { return fails.push(`attempts/${f}:${i + 1} 不是合法 JSON`); }
        if (!o.q || !body.includes(`### Q${o.q}`)) fails.push(`attempts/${f}:${i + 1} 的题号 Q${o.q} 在 ${date} 里不存在`);
      });
    }
  }

  // TRACKER 必须与 STATE 一致
  const want = renderTracker(st, day);
  if (!existsSync(TRACKER)) fails.push('缺少 TRACKER.md（跑 node tools/study.mjs tracker）');
  else if (readFileSync(TRACKER, 'utf8').replace(/\r\n/g, '\n') !== want) {
    fails.push('TRACKER.md 与 STATE.yaml 不一致（只能由 tracker 生成，跑 node tools/study.mjs tracker 重生成）');
  }

  // 出题/判卷分离：题目区不得出现答案或分数
  if (existsSync(DAYS)) for (const f of readdirSync(DAYS).filter((f) => f.endsWith('.md') && !SKIP(f))) {
    const body = readFileSync(DAYS + f, 'utf8');
    const qPart = body.split('## 学到的')[0];
    if (/^\s*(答案|参考答案)[:：]/m.test(qPart)) fails.push(`00-daily/${f}: 题目区出现“答案”，出题和判卷必须分离`);
  }

  // legacy 不许改
  try {
    const changed = execFileSync('git', ['status', '--porcelain', '--', '02-material/archive/'], { cwd: ROOT, encoding: 'utf8' })
      .split(process.platform === 'win32' ? '\r\n' : '\n')
      .filter((l) => /^[MDR]|^ [MD]|^R/.test(l));
    if (changed.length) fails.push('02-material/archive/ 被改动（归档只许读）：' + changed.join(' | '));
  } catch { /* 无 git 时跳过 */ }

  console.log(`\n体检 ${day} — ${st.skills.length} 条技能，${new Set(st.skills.map((s) => s.area)).size} 个领域`);
  if (warns.length) { console.log('\n⚠ 提醒（不算失败）'); warns.forEach((w) => console.log('  - ' + w)); }
  if (fails.length) {
    console.log('\n✗ 失败');
    fails.forEach((f) => console.log('  - ' + f));
    console.log('');
    process.exit(1);
  }
  console.log('\n✓ 全部通过');
  process.exit(0);
}

/* ---------- 分发 ---------- */
const cmd = process.argv[2] || 'status';
const argDate = (process.argv.find((a) => /^--date=/.test(a)) || '').split('=')[1];
if (argDate) { assertDate(argDate, '--date'); process.env.STUDY_TODAY = argDate; }
if (process.env.STUDY_DEBUG) { console.log(JSON.stringify(parseYaml(readFileSync(STATE, 'utf8')), null, 2)); process.exit(0); }
const day = today();

if (cmd === 'due') {
  const st = loadState();
  const { picked, overdue } = selectDue(st, day);
  console.log(`今天 ${day}：${overdue.length} 条到期，排 ${picked.length} 条（${new Set(picked.map((s) => s.area)).size} 个领域）`);
  picked.forEach((s, i) => {
    const late = diffDays(day, s.next || day);
    const why = late > 0 ? `逾期 ${late}d` : late === 0 ? '今天到期' : '强制换题（最久未验证）';
    console.log(`${i + 1}. ${s.id} (${s.area}, L${s.level}) ${why} · 上次 ${s.verified || '无'}`);
    console.log(`   题：${s.probe}`);
  });
  if (overdue.length > picked.length) console.log(`   （另有 ${overdue.length - picked.length} 条到期未排入，每天上限 ${MAX_DAILY}）`);
} else if (cmd === 'newday') {
  const file = DAYS + day + '.md';
  if (existsSync(file)) { console.error(`✗ 00-daily/${day}.md 已存在。一天一个文件，同日不重复建。`); process.exit(1); }
  writeFileSync(file, renderDay(loadState(), day));
  console.log(`✓ 已生成 00-daily/${day}.md（只有题目骨架，没有答案）`);
} else if (cmd === 'tracker') {
  writeFileSync(TRACKER, renderTracker(loadState(), day));
  console.log('✓ TRACKER.md 已由 STATE.yaml 重新生成');
} else if (cmd === 'check') {
  check();
} else if (cmd === 'demote') {
  demote();
} else if (cmd === 'publish') {
  publish();
} else if (cmd === 'status') {
  if (process.argv.includes('--json')) { console.log(JSON.stringify(gatherStatus(), null, 2)); process.exit(0); }
  status();
} else {
  console.error('用法: study.mjs status|publish|due|newday|tracker|check|demote [--dry-run] [--date=YYYY-MM-DD]');
  process.exit(2);
}
