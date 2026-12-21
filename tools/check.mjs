// 押して通す確かめ（手順13）。本物のブラウザ（画面なし）で、始める道・閉じる道を押して通し、エラーがないかを見る。
// 見本：行動を押して章の窓を出す → Esc で閉じる → 続きが走る → 用語集で選ぶ → 窓の外で閉じる → 保存。
// 中身に合わせて書き換える（×・Esc・窓の外・「もう一度」・最初の案内の文の通りに押す、を全部）。
// node tools/check.mjs
import { launch, attach, sleep } from './cdp.mjs';
import { serve } from './serve.mjs';
import { tmpdir } from 'node:os'; import { join } from 'node:path';
const server = await serve(5392);
const conn = await launch({ headless: true, port: 9392, userDataDir: join(tmpdir(), 'pc-' + Date.now()) });
const errors = [];
try {
  const { targetId } = await conn.send('Target.createTarget', { url: 'about:blank' });
  const p = await attach(conn, targetId);
  await p.send('Runtime.enable');
  conn.on((m) => { if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value).join(' ')); });
  await p.send('Page.navigate', { url: 'http://localhost:5392/?test=start' });
  for (let i = 0; i < 50 && !(await p.evaluate('window.__ready === true').catch(() => false)); i++) await sleep(100);
  const click = (sel) => p.evaluate(`(() => { const el = document.querySelector('${sel}'); if (!el) return 'なし'; el.click(); return el.disabled ? '押せない' : 'ok'; })()`, { gesture: true });
  let n = 0;
  while (n < 30 && !(await p.evaluate('!!document.querySelector(".dlg")'))) { await click('[data-act="act:gather"]'); n++; }
  const title = await p.evaluate('document.querySelector(".dlg h2")?.textContent');
  await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await sleep(100);
  const closed = await p.evaluate('!document.querySelector(".dlg")');
  const now = await p.evaluate('document.getElementById("now").textContent');
  const digOpen = await p.evaluate('!document.querySelector("[data-act=\\"act:dig\\"]").disabled');
  await click('[data-act="help"]');
  const glOpen = await p.evaluate('!!document.querySelector(".gl")');
  await p.evaluate('document.querySelector(".gl-item[data-id=dig]").click()');
  const glName = await p.evaluate('document.querySelector(".gl-name").textContent');
  await p.evaluate('document.querySelector(".dlg-back").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))');
  const glClosed = await p.evaluate('!document.querySelector(".dlg")');
  const saved = await p.evaluate('JSON.parse(localStorage.getItem("glimmer-glade-test") || "null")?.ch');
  console.log({ 押した回数: n, 窓: title, Escで閉じた: closed, 今やること: now, 掘るが開いた: digOpen, 用語集: glOpen, 選んだ項目: glName, 外で閉じた: glClosed, 保存の章: saved, エラー: errors });
} finally { await conn.close(); server.close(); }
