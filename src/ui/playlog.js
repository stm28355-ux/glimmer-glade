// 操作の記録（人の動きを知るため）。押した物・キー・画面と窓の移り・集中した間（戦いなど）を、時刻つきで残す。
// 設定の「操作の記録を書き出す」で JSON にして渡してもらう。中身（盤や名前）は入れない。
// 読むのは game-build の 道具/操作の記録を読む.mjs（迷った所・やめた所・押せない物を押した など）。
// 画面の名前は body の data-screen、開いている窓は data-dialog（dialog.js が入れる）から取る。
// 戦い・ミニゲームなど、キーを続けて押す間は focusStart / focusEnd で囲む（その間のキーは1つずつ残さない）。
import { VERSION } from '../version.js';

const ID = 'glimmer-glade';
const MAX = 20000;
const KEY = `${ID}-playlog`;
let log = [];
let t0 = Date.now();
let focus = null;
try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o?.log) { log = o.log; t0 = o.t0; } } catch { /* なし */ }

const screen = () => (document.body.dataset.dialog ? `窓:${document.body.dataset.dialog}` : document.body.dataset.screen || '');
export function note(kind, what = '') {
  log.push([Date.now() - t0, kind, screen(), what]);
  if (log.length > MAX) log.splice(0, log.length - MAX);
}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ t0, log })); } catch { /* いっぱい */ } };

// 集中した間（戦い・ミニゲーム）。what は「始め:名前[:詳しく]」「終わり:名前:結果[:詳しく]」
export function focusStart(name, detail = '') {
  if (focus) focusEnd(focus, '途中');
  focus = name;
  note('集中', `始め:${name}${detail ? `:${detail}` : ''}`);
}
export function focusEnd(name, result = '', detail = '') {
  if (focus !== name) return;
  focus = null;
  note('集中', `終わり:${name}:${result}${detail ? `:${detail}` : ''}`);
}

// 押した物の名前：data-act → 押せる物の id → data-* の最初 → 文字の頭
function nameOf(el) {
  if (el.dataset.act) return el.dataset.act;
  if (el.id) return `#${el.id}`;
  const d = Object.entries(el.dataset)[0];
  if (d) return `${d[0]}:${d[1]}`;
  return `${el.tagName.toLowerCase()}:${(el.textContent || el.value || '').trim().slice(0, 10)}`;
}

const SEL = '[data-act], button, a, input, select, textarea, label, summary, [role=button]';
export function startPlaylog() {
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest(SEL);
    if (!el) { note('押す', `空き:${e.target.tagName.toLowerCase()}`); return; }
    const off = el.disabled || el.getAttribute('aria-disabled') === 'true';
    note('押す', `${nameOf(el)}${off ? ':押せない' : ''}`);
  }, true);
  // キーは、その時に選んでいたボタンも残す（キーで遊ぶ人が、何を決めたかが分かるように。例「j→board」）
  document.addEventListener('keydown', (e) => {
    if (e.repeat || focus) return;
    const a = document.activeElement;
    const el = a && a !== document.body ? a.closest(SEL) : null;
    note('キー', el ? `${e.key}→${nameOf(el)}` : e.key);
  }, true);
  document.addEventListener('visibilitychange', () => { note(document.hidden ? '裏へ' : '表へ'); if (document.hidden) keep(); });
  // 画面と窓の移り（同じ値の書き直しは数えない）
  let lastScreen = document.body.dataset.screen;
  let lastDialog = document.body.dataset.dialog;
  new MutationObserver(() => {
    const sc = document.body.dataset.screen;
    const dl = document.body.dataset.dialog;
    if (sc !== lastScreen) { lastScreen = sc; note('画面', sc || ''); }
    if (dl !== lastDialog) { note('窓', dl ? `開く:${dl}` : `閉じる:${lastDialog}`); lastDialog = dl; }
  }).observe(document.body, { attributes: true, attributeFilter: ['data-screen', 'data-dialog'] });
  note('始める', document.body.dataset.screen || '');
  setInterval(keep, 5000);
}

export function exportPlaylog() {
  keep();
  const data = { game: ID, version: VERSION, start: new Date(t0).toISOString(), cols: ['ミリ秒', '種類', '画面', '何'], log };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  a.download = `${ID}-操作の記録.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
