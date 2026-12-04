#!/usr/bin/env node
/**
 * render.mjs — 把卡片的 HTML 渲染成 PNG + PDF，高度按真实内容量出来（不靠估算）。
 *
 *   node tools/render.mjs [--out card] [--limit N] [--chrome PATH] [--check FILE]
 *
 * 两步渲染：
 *   1) 不带 min-height 渲染一次，让页面脚本把内容真实高度写进 <body data-h>，
 *      用 --dump-dom 读回来；
 *   2) 用这个高度重新渲染一张图（--window-size=WxH），再导一份 PDF。
 * 这样 5 条和 20 条都不会留空白，也不会切掉页脚。
 */
import { execFileSync } from 'node:child_process';
import { existsSync, unlinkSync } from 'node:fs';

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', 'card');
const LIMIT = arg('--limit', '');
const CHECK = arg('--check', '');
const HERE = new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const NODE = process.execPath;
const cardJs = HERE + 'card.mjs';

function findChrome() {
  const explicit = process.env.CHROME_BIN || arg('--chrome', '');
  if (explicit) return explicit;
  const candidates = [
    'google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ];
  for (const c of candidates) {
    if (c.includes('/') || c.includes('\\')) { if (existsSync(c)) return c; continue; }
    try { execFileSync(c, ['--version'], { stdio: 'ignore' }); return c; } catch { /* next */ }
  }
  throw new Error('找不到 Chrome/Edge：设 CHROME_BIN 或 --chrome');
}

const chrome = findChrome();
const common = ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--disable-dev-shm-usage'];
const cardArgs = ['--out', '', '--print-size'];
const opts = CHECK ? ['--check', CHECK] : [];
const limit = LIMIT ? ['--limit', LIMIT] : [];

// 1) 量高度
const measureHtml = OUT + '.measure.html';
execFileSync(NODE, [cardJs, '--out', measureHtml, '--measure', ...opts, ...limit], { encoding: 'utf8' });
const dom = execFileSync(chrome, [...common, '--dump-dom', '--window-size=600,2000', 'file://' + measureHtml], { encoding: 'utf8', maxBuffer: 32 << 20 });
const m = /data-h="(\d+)"/.exec(dom);
if (!m) throw new Error('量高度失败：DOM 里没有 data-h');
try { unlinkSync(measureHtml); } catch { /* ignore */ }
const h = Number(m[1]);
console.log(`内容高度 ${h}px`);

// 2) 定高渲染
const html = OUT + '.html';
execFileSync(NODE, [cardJs, '--out', html, '--height', String(h), ...opts, ...limit], { encoding: 'utf8' });
execFileSync(chrome, [...common, `--screenshot=${OUT}.png`, `--window-size=600,${h}`, 'file://' + html], { stdio: 'ignore' });
execFileSync(chrome, [...common, '--no-pdf-header-footer', `--print-to-pdf=${OUT}.pdf`, 'file://' + html], { stdio: 'ignore' });
console.log(`✓ ${OUT}.png / ${OUT}.pdf · 600×${h}`);
