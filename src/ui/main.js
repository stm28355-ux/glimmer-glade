// 画面の入口。心臓部（core）の関数を呼び、描く。押した時の処理と描く処理を分ける。
// 中身を作るときは、render と doAct を書き換え、場面（scene）を足していく。
import * as G from '../core/game.js';
import { VERSION } from '../version.js';
import { TEST, SCENE, SCENES, scene, now, loop } from './test.js';
import { load, save, wipe, loadSettings, saveSettings, loadRecords, saveRecords, addCount, setMax, exportText, importText } from './store.js';
import { wake, play, setAudio } from './audio.js';
import { openDialog, closeDialog } from './dialog.js';
import { openGlossary } from './glossary.js';
import { shapeSvg } from './glossary-data.js';
import { num, gain, cost, time, range } from './format.js';
import { startPlaylog, exportPlaylog } from './playlog.js';

let s = load() ?? G.newGame(Date.now() % 100000);
let rec = loadRecords();
const settings = loadSettings();
setAudio(settings);
let lapStart = now();

// ---- 確かめの場面（?test=名前）。tools/shots.mjs が全部を4つの大きさで撮る ----
scene('start', '始め', () => { s = G.newGame(1); });
scene('ch2', '2章の途中', () => { s = { ...G.newGame(1), ch: 2, pts: 18 }; });
scene('ch3', '3章（全部の行動が開いた）', () => { s = { ...G.newGame(1), ch: 3, pts: 52 }; });
scene('done', 'クリア', () => { s = { ...G.newGame(1), ch: 3, pts: 80, done: true }; });
scene('long', '一番長くなる記録（はみ出しの確かめ）', () => {
  s = { ...G.newGame(1), ch: 3, pts: 99999, turns: 9999, last: { a: 'brew', gain: 9999 } };
  rec = { counts: { gather: 9999, dig: 9999, brew: 9999 }, max: { gain: 9999 }, playSec: 5000, laps: [4999, 4999, 4999] };
});
scene('help', '遊び方と用語集', () => () => openGlossary('brew'));
scene('settings', '設定', () => () => openSettings());
scene('chapter', '章の区切りの窓', () => { s = { ...G.newGame(1), ch: 2, pts: 10 }; return () => chapterDialog(); });

// ---- 描く ----
const $game = document.getElementById('game');
function render() {
  document.body.dataset.screen = s.done ? 'clear' : `ch${s.ch}`;
  const c = G.chapter(s);
  const t = G.nextTask(s);
  document.getElementById('now').innerHTML = `<b>今やること</b><span>${t.text}</span>${t.left > 0 ? `<span>あと <em>${num(t.left)}</em> 点</span>` : ''}`;
  $game.innerHTML = `
    <section class="panel frame stage">
      <div class="ch-name">${c.name}</div>
      <div class="pts"><span class="pts-num">${num(s.pts)}</span><span class="pts-goal">／${num(c.goal)}</span></div>
      <div class="meter"><i style="width:${Math.min(100, (s.pts / c.goal) * 100)}%"></i></div>
      <div class="last">${s.last ? `${G.ACTS[s.last.a].name} ${gain(s.last.gain)}` : ''}</div>
    </section>
    <section class="panel frame acts">
      ${Object.entries(G.ACTS).map(([id, a]) => {
        const open = c.acts.includes(id);
        const ok = G.canAct(s, id);
        const why = s.done ? 'クリア済み' : !open ? `${G.CHAPTERS[G.opensAt(id) - 1].name}で開く` : !ok ? `${cost(a.cost)} 点が要る` : '';
        return `<button class="act-btn ${open ? '' : 'locked'}" data-act="act:${id}" ${ok ? '' : 'disabled'} title="${why}">
          <span class="act-ico">${shapeSvg(a.shape, a.color, 44)}</span>
          <span class="act-name">${a.name}</span>
          <span class="act-sub">${why || `${range(a.gain[0], a.gain[1])}${a.cost ? ` ${cost(a.cost)}` : ''}`}</span>
        </button>`;
      }).join('')}
    </section>
    <section class="panel frame records">
      <h2>記録</h2>
      <dl>
        <dt>行動の回数</dt><dd>${num(Object.values(rec.counts).reduce((x, y) => x + y, 0))}</dd>
        <dt>一番の得点</dt><dd>${gain(rec.max.gain ?? 0)}</dd>
        <dt>遊んだ時間</dt><dd id="playtime">${time(rec.playSec)}</dd>
      </dl>
    </section>`;
}

// ---- 押した時 ----
function persist() { save(s); saveRecords(rec); }

function chapterDialog() {
  const title = s.done ? 'クリア！' : `${G.chapter(s).name}へ`;
  const body = s.done ? `<p>${num(s.turns)} 回の行動でクリア。</p>` : `<p>新しく：${G.chapter(s).fresh}</p>`;
  openDialog({ title, size: 's', body, buttons: [{ label: s.done ? '閉じる' : '次へ', main: true, act: 'next' }] });
}

function doAct(id) {
  const before = s;
  s = G.act(s, id);
  if (s === before) { play('no'); return; }
  addCount(rec, id);
  setMax(rec, 'gain', s.last.gain);
  play(s.last.gain >= 5 ? 'big' : 'ok');
  if (s.ch !== before.ch || s.done) {
    rec.laps.push(Math.round((now() - lapStart) / 1000));
    lapStart = now();
    play('chapter');
    chapterDialog();
  }
  persist();
  render();
}

function openSettings() {
  openDialog({
    title: '設定',
    size: 'm',
    body: (el) => {
      el.innerHTML = `
        <label class="row"><span>音量</span><input type="range" min="0" max="1" step="0.05" value="${settings.volume}" data-act="volume"></label>
        <label class="row"><span>音を切る</span><input type="checkbox" ${settings.mute ? 'checked' : ''} data-act="mute"></label>
        <div class="row"><span>保存</span><button class="btn" data-act="export">書き出す</button><button class="btn" data-act="import">読み込む</button></div>
        <textarea class="io" rows="3" placeholder="書き出した文字列"></textarea>
        <div class="row"><span>操作の記録</span><button class="btn" data-act="playlog">書き出す</button></div>
        <div class="row"><span>初めから</span><button class="btn btn-warn" data-act="reset">消して始める</button></div>
        <p class="ver">版 ${VERSION}</p>`;
      const io = el.querySelector('.io');
      el.querySelector('[data-act=volume]').addEventListener('input', (e) => { settings.volume = Number(e.target.value); setAudio(settings); saveSettings(settings); });
      el.querySelector('[data-act=mute]').addEventListener('change', (e) => { settings.mute = e.target.checked; setAudio(settings); saveSettings(settings); });
      el.querySelector('[data-act=export]').addEventListener('click', () => { io.value = exportText(s); io.select(); });
      el.querySelector('[data-act=import]').addEventListener('click', () => {
        try { s = importText(io.value); persist(); render(); closeDialog('import'); } catch (err) { io.value = ''; io.placeholder = err.message; }
      });
      el.querySelector('[data-act=playlog]').addEventListener('click', exportPlaylog);
      const reset = el.querySelector('[data-act=reset]');
      let armed = 0;
      reset.addEventListener('click', () => {
        if (performance.now() - armed > 3000) { armed = performance.now(); reset.textContent = 'もう一度押すと消える'; return; }
        wipe(); s = G.newGame(Date.now() % 100000); persist(); render(); closeDialog('reset');
      });
    },
  });
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  wake();
  const a = el.dataset.act;
  if (a.startsWith('act:')) doAct(a.slice(4));
  else if (a === 'help') { play('click'); openGlossary(); }
  else if (a === 'settings') { play('click'); openSettings(); }
});

// ---- 始める ----
let after = null;
if (TEST && SCENES[SCENE]) after = SCENES[SCENE].setup() ?? null;
render();
after?.();
if (!TEST) startPlaylog();
window.__scenes = Object.entries(SCENES).map(([name, v]) => ({ name, note: v.note }));
window.__ready = true;

let saveIn = 5000;
loop((dt) => {
  if (document.hidden) return;
  rec.playSec += dt / 1000;
  saveIn -= dt;
  if (saveIn <= 0) { saveIn = 5000; if (!TEST) saveRecords(rec); }
  const pt = document.getElementById('playtime');
  if (pt) pt.textContent = time(rec.playSec);
});
