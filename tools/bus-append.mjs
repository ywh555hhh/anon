#!/usr/bin/env node
/**
 * bus-append.mjs — 往共享总线追加一行，但「同日同内容」不重复写。
 *
 * 跑在 VPS 的共享仓根目录（cwd = /opt/xhs/repo）：
 *   node bus-append.mjs '<json line>'
 *
 * 去重口径：比较 date / due / last_wrong / streak（不含 at）。
 * 这样 CI 一天重跑几次也不会把文件撑长；内容真变了才追加。
 */
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const FILE = 'agents/anon/daily.jsonl';
const raw = process.argv[2];
if (!raw) {
  console.error('bus-append: 缺参数（JSON 行）');
  process.exit(2);
}

let line;
try { line = JSON.parse(raw); } catch (e) {
  console.error('bus-append: 参数不是合法 JSON：' + e.message);
  process.exit(2);
}

const payload = (o) => JSON.stringify({
  date: String(o.date ?? ''),
  due: Array.isArray(o.due) ? o.due : [],
  last_wrong: String(o.last_wrong ?? ''),
  streak: Number(o.streak ?? 0),
});

if (existsSync(FILE)) {
  const rows = readFileSync(FILE, 'utf8').split('\n').filter(Boolean).flatMap((l) => {
    try { return [JSON.parse(l)]; } catch { return []; }
  });
  const same = rows.filter((r) => String(r.date) === String(line.date));
  if (same.length && payload(same[same.length - 1]) === payload(line)) {
    console.log(`bus: 同日同内容已存在，跳过（date=${line.date}）`);
    process.exit(0);
  }
}

const r = spawnSync('ws', ['append', FILE, JSON.stringify(line)], { stdio: 'inherit' });
process.exit(r.status ?? 1);
