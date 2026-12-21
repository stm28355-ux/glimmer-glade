// 押して通す確かめ（手順13）。本物のブラウザ（画面なし）で、始める道・閉じる道・やり直す道を押して通し、エラーがないかを見る。
// 押すのは本物のマウスとキー（CDP の Input）。人と同じく、窓が出てから 0.3 秒待って押す。
// node tools/check.mjs
import { launch, attach, sleep } from './cdp.mjs';
import { serve } from './serve.mjs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const server = await serve(5392);
const conn = await launch({ headless: true, port: 9392, userDataDir: join(tmpdir(), 'pc-' + Date.now()) });
const errors = [];
const out = {};
let fail = 0;
const ok = (name, v) => { out[name] = v; if (v !== true) fail++; };
try {
  const { targetId } = await conn.send('Target.createTarget', { url: 'about:blank' });
  const p = await attach(conn, targetId);
  await p.send('Runtime.enable');
  await p.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 657, deviceScaleFactor: 1, mobile: false });
  conn.on((m) => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value).join(' '));
  });
  const open = async (scene) => {
    await p.send('Page.navigate', { url: `http://localhost:5392/?test=${scene}` });
    for (let i = 0; i < 80 && !(await p.evaluate('window.__ready === true').catch(() => false)); i++) await sleep(100);
    await sleep(400);
  };
  const ev = (x) => p.evaluate(x);
  const mouse = async (x, y, button = 'left') => {
    await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await p.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button, clickCount: 1 });
    await p.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button, clickCount: 1 });
    await sleep(120);
  };
  const clickSel = async (sel) => {
    const r = await ev(`(() => { const el = document.querySelector('${sel}'); if (!el) return null; const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
    if (!r) return false;
    await mouse(r[0], r[1]);
    return true;
  };
  const key = async (k, code, vk) => {
    await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk });
    await p.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
    await sleep(150);
  };
  const cell = (x, y) => ev(`window.__cellCenter(${x}, ${y})`);
  const st = (x) => ev(`(() => { const s = window.__state(); return ${x}; })()`);
  const waitIdle = async () => { for (let i = 0; i < 60 && (await ev('window.__busy()')); i++) await sleep(100); };

  // 1. 始めの案内：Esc で閉じても続きが走る（案内の印が消える）
  await open('intro');
  ok('案内が出る', await ev('!!document.querySelector(".dlg")'));
  await key('Escape', 'Escape', 27);
  ok('Escで閉じて案内が済む', (await ev('!document.querySelector(".dlg")')) && (await st('s.intro')) === 0);

  // 2. 最初の案内の文の通りに：手持ちの鏡を選ぶ → 光の道に置く → 照らす
  const lantern = await st('s.pieces.find((q) => q.kind === "lantern").x');
  const target = await st('(s.shadows[0] ?? {}).y ?? 0');
  await clickSel('[data-act="pick:mirror"]');
  ok('鏡を選べる', (await ev('!!document.querySelector(".tile.on")')) === true);
  const [cx, cy] = await cell(lantern, target);
  await mouse(cx, cy);
  ok('鏡が盤に置ける', (await st('s.pieces.some((q) => q.kind === "mirror")')) === true);
  await key('r', 'KeyR', 82);
  await mouse(cx, cy); // 置いたばかりの道具は、回しても手を使わない
  ok('置いたばかりの鏡は回しても準備のまま', (await st('s.prep')) === true);
  await key(' ', 'Space', 32);
  await sleep(200);
  await waitIdle();
  ok('照らすと次の手番へ', (await st('s.turn')) === 1);
  // 3. 手番の中で回して戻す
  await mouse(cx, cy);
  ok('回すと手を1つ使う', (await st('s.acts')) === 1);
  await clickSel('#undo');
  ok('この手番を戻す', (await st('s.acts')) === 0);
  // 4. 右クリックで手持ちへ（手を使う）
  await mouse(cx, cy, 'right');
  ok('右クリックで手持ちへ', (await st('s.hand.mirror')) === 2);

  // 5. 用語集：選ぶ → 窓の外で閉じる
  await clickSel('[data-act="help"]');
  ok('用語集が開く', await ev('!!document.querySelector(".gl")'));
  await clickSel('.gl-item[data-id="prism"]');
  ok('項目を選べる', (await ev('document.querySelector(".gl-name").textContent')) === 'プリズム');
  await mouse(5, 640);
  ok('窓の外で閉じる', await ev('!document.querySelector(".dlg")'));

  // 6. 選ぶ：札を押すと次の波へ。× で閉じても「道具を選ぶ」から開き直せる
  await open('draft');
  ok('選ぶ窓が出る', await ev('!!document.querySelector(".card")'));
  await clickSel('.dlg-x');
  ok('×で閉じても選ぶ前のまま', (await st('s.phase')) === 'draft');
  await clickSel('#fire');
  await sleep(300);
  const w0 = await st('s.wave');
  await clickSel('.card');
  ok('札を押すと次の波', (await st('s.phase')) === 'play' && (await st('s.wave')) === w0 + 1);

  // 7. 負けた窓：やり直す
  await open('lost');
  await clickSel('[data-act="retry"]');
  ok('やり直すと波の始め', (await st('s.phase')) === 'play');

  // 8. 設定・記録は × で閉じる
  await open('start');
  await clickSel('[data-act="settings"]');
  await clickSel('.dlg-x');
  await clickSel('[data-act="records"]');
  await clickSel('.dlg-x');
  ok('設定と記録が閉じる', await ev('!document.querySelector(".dlg")'));

  // 9. 守りきった窓 → もう一度
  await open('won');
  await clickSel('[data-act="again"]');
  ok('もう一度で1章から', (await st('s.ch')) === 1 && (await st('s.phase')) === 'play');

  console.log(out);
  console.log(errors.length ? `エラー：\n${errors.join('\n')}` : 'エラーなし');
  console.log(fail || errors.length ? `× 通らない所 ${fail}・エラー ${errors.length}` : '○ 全部通った');
} finally { await conn.close(); server.close(); }
