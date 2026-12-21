// 本物の大きさの画面写真と、はみ出しの測り（手順33）。?test=場面 を全部、4つの大きさで撮る。
// node tools/shots.mjs <出力フォルダ（scratchpad に）> [--browser chrome|edge] [--only 場面,場面]
// 幅 375 は、ブラウザの画面の大きさの差し替え（スマホ扱い）で撮る。写真は PNG、測りは画面に出す。
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { launch, attach, sleep } from './cdp.mjs';
import { serve } from './serve.mjs';

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const out = args[0] && !args[0].startsWith('--') ? args[0] : join(tmpdir(), `shots-${Date.now()}`);
const browser = arg('--browser', 'chrome');
const only = arg('--only', null)?.split(',');
// 1366×657 は、1366×768 のノートPCでブラウザの枠を引いた中身（Rucksack Relay で、768 では収まり 657 で切れた）
const SIZES = [[1920, 1080, false], [1366, 657, false], [1024, 768, false], [375, 812, true]];
const PORT = 5390;
const base = `http://localhost:${PORT}`;
mkdirSync(out, { recursive: true });

// はみ出し・切れた文字・小さすぎる文字
const CHECK = `(() => {
  const out = [];
  const W = innerWidth;
  const H = innerHeight;
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\\s+/).join('.') : '';
    const name = el.tagName.toLowerCase() + cls + (el.dataset.act ? '[' + el.dataset.act + ']' : '');
    const fixed = el.closest('.dlg');
    // 流す欄の中で、流した先にある物（欄の外に隠れている物）は数えない
    let clip = el.parentElement;
    while (clip && clip !== document.body && !/(auto|scroll|hidden)/.test(getComputedStyle(clip).overflowY + getComputedStyle(clip).overflowX)) clip = clip.parentElement;
    if (clip && clip !== document.body) { const cr = clip.getBoundingClientRect(); if (r.top >= cr.bottom - 1 || r.bottom <= cr.top + 1 || r.left >= cr.right - 1 || r.right <= cr.left + 1) continue; }
    if (r.right > W + 1 || r.left < -1) out.push(name + ' 画面の横から出る');
    if (fixed && (r.bottom > H + 1 || r.top < -1)) out.push(name + ' 窓が画面の縦から出る');
    if (['hidden', 'clip'].includes(cs.overflowX) && el.scrollWidth > el.clientWidth + 1 && el.textContent.trim()) out.push(name + ' 文字が切れる');
    const fs = parseFloat(cs.fontSize);
    if (fs < 11 && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) out.push(name + ' 文字が小さい ' + fs + 'px');
  }
  return [...new Set(out)].slice(0, 15);
})()`;

async function open(p, url) {
  await p.send('Page.navigate', { url });
  for (let i = 0; i < 100; i++) {
    await sleep(100);
    try { if (await p.evaluate('window.__ready === true && document.readyState === "complete"')) return; } catch { /* 読み込み中 */ }
  }
  throw new Error(`開けない：${url}`);
}

const server = await serve(PORT);
const prof = join(tmpdir(), `shots-prof-${Date.now()}`);
const conn = await launch({ browser, headless: true, port: 9390, userDataDir: prof });
try {
  const { targetId } = await conn.send('Target.createTarget', { url: 'about:blank' });
  const p = await attach(conn, targetId);
  await p.send('Page.enable');
  await open(p, `${base}/?test`);
  const scenes = (await p.evaluate('window.__scenes')).filter((s) => !only || only.includes(s.name));
  let bad = 0;
  for (const [w, h, mobile] of SIZES) {
    await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
    for (const sc of scenes) {
      await p.evaluate('localStorage.clear()');
      await open(p, `${base}/?test=${sc.name}`);
      await sleep(300);
      const { data } = await p.send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(out, `${w}x${h}-${sc.name}.png`), Buffer.from(data, 'base64'));
      const issues = await p.evaluate(CHECK);
      bad += issues.length;
      console.log(`${issues.length ? '×' : '○'} ${w}x${h} ${sc.name}（${sc.note}）${issues.length ? '\n    ' + issues.join('\n    ') : ''}`);
    }
  }
  console.log(`\n写真：${out}（${SIZES.length * scenes.length} 枚）。見つかったこと ${bad} 件`);
} finally {
  await conn.close();
  server.close();
  try { rmSync(prof, { recursive: true, force: true }); } catch { /* 使用中 */ }
}
