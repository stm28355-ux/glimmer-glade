// 画面の入口。心臓部（core）の関数を呼び、描く。押した時の処理と描く処理を分ける。
import * as G from '../core/game.js';
import { trace, hitSummary, lightPower, lightLength, shellOf } from '../core/beam.js';
import { PIECES, UPGRADES, SHADOWS, CHAPTERS, COLORS, W, H, START, WAVES_PER_CHAPTER } from '../core/rules.js';
import { playTurn, BOTS } from '../core/bot.js';
import { VERSION } from '../version.js';
import { TEST, SCENE, SCENES, scene, now, loop } from './test.js';
import { load, save, wipe, loadSettings, saveSettings, loadRecords, saveRecords, addCount, setMax, exportText, importText } from './store.js';
import { wake, play, setAudio } from './audio.js';
import { openDialog, closeDialog, dialogOpen } from './dialog.js';
import { openGlossary } from './glossary.js';
import { pieceSvg, shadowSvg, upgradeSvg, heartSvg, svgWrap } from './art.js';
import { GLOSSARY } from './glossary-data.js';
import { num, time, line } from './format.js';
import { startPlaylog, exportPlaylog, note } from './playlog.js';
import { createBoard, preloadSprites } from './board.js';
import { startBg, setBgChapter } from './bg.js';

let s = load();
const hadSave = !!s;
let rec = loadRecords();
const settings = { speed: 1, ...loadSettings() };
setAudio(settings);
let lapStart = now();
let screen = 'title';
let sel = null; // 手持ちで選んだ道具
let ghostRot = 0;
let hover = null; // 盤で指しているマス
let look = null; // 見ている物（右の欄に説明）
let busy = false;

const $ = (id) => document.getElementById(id);
const ORDER = Object.keys(PIECES).sort((a, b) => PIECES[a].open - PIECES[b].open);

// ---- 盤 ----
const board = createBoard($('board'), {
  hover(cell, dragging, dragId) {
    hover = cell;
    if (cell && !dragging) {
      const p = cell.y >= 0 ? G.pieceAt(s, cell.x, cell.y) : null;
      const t = cell.y >= 0 && cell.y < H ? G.shadowAt(s, cell.x, cell.y) : null;
      const sp = cell.y < 0 ? (s.queue[0] ?? []).find((o) => o.x === cell.x) : null;
      look = t ? { t: 'shadow', sh: t } : p ? { t: 'piece', kind: p.kind, pc: p } : sp ? { t: 'spawn', kind: sp.kind } : look?.t === 'hand' ? look : null;
    }
    if (dragging && dragId != null) {
      const p = s.pieces.find((q) => q.id === dragId);
      look = p ? { t: 'piece', kind: p.kind, pc: p } : look;
    }
    refresh();
  },
  pieceIdAt(cell) {
    if (busy || s.phase !== 'play' || cell.y < 0) return null;
    return G.pieceAt(s, cell.x, cell.y)?.id ?? null;
  },
  click(cell) {
    if (busy || s.phase !== 'play' || cell.y < 0) return;
    wake();
    const p = G.pieceAt(s, cell.x, cell.y);
    if (sel && !p) { placeSel(cell); return; }
    if (p) {
      if (PIECES[p.kind].rots > 1) {
        const n = G.rotate(s, p.id);
        if (n === s) { play('no'); flashNow(noHandText()); return; }
        commit(n, 'rotate');
      } else play('no');
    }
  },
  dropPiece(id, cell) {
    if (busy || s.phase !== 'play') return;
    if (!cell || cell.y < 0) return;
    const n = G.move(s, id, cell.x, cell.y);
    if (n === s) { play('no'); return; }
    commit(n, 'place');
  },
  rightClick(cell) {
    if (busy || s.phase !== 'play' || cell.y < 0) return;
    const p = G.pieceAt(s, cell.x, cell.y);
    if (p) {
      const n = G.takeBack(s, p.id);
      if (n === s) { play('no'); flashNow(p.kind === 'lantern' ? '最後の灯りは戻せない' : noHandText()); return; }
      commit(n, 'back');
    } else if (sel) { ghostRot = (ghostRot + 1) % PIECES[sel].rots; play('rotate'); refresh(); }
  },
  wheel(dir) {
    if (!sel || PIECES[sel].rots < 2) return false;
    ghostRot = (ghostRot + (dir > 0 ? 1 : PIECES[sel].rots - 1)) % PIECES[sel].rots;
    refresh();
    return true;
  },
  sound: (k, n) => play(k, n),
});

const noHandText = () => `この手番の手がもうない。「照らす」か「この手番を戻す」`;
let flashUntil = 0;
let flashMsg = '';
function flashNow(msg) { flashMsg = msg; flashUntil = performance.now() + 2200; renderNow(); }

function placeSel(cell) {
  const n = G.place(s, sel, cell.x, cell.y, ghostRot);
  if (n === s) { play('no'); if (!(s.acts < s.hands) && !s.prep) flashNow(noHandText()); return; }
  if (!n.hand[sel]) sel = null;
  commit(n, 'place');
}

function commit(n, sound) {
  s = n;
  play(sound);
  persist();
  refresh();
}

// ---- 見本（今の盤に、選んだ道具を指したマスへ置いた形）----
let pvKey = '';
let pvCache = null;
function previewView() {
  let ps = s;
  let ghost = null;
  if (s.phase === 'play' && sel && hover && hover.y >= 0) {
    const ok = G.canPlace(s, sel, hover.x, PIECES[sel].where === 'edge' ? H : hover.y) && (PIECES[sel].where === 'edge' ? hover.y === H : hover.y < H);
    ghost = { kind: sel, rot: ghostRot, ok };
    if (ok) ps = G.place(s, sel, hover.x, hover.y, ghostRot);
  }
  const key = JSON.stringify([s.turnId, s.acts, s.pieces, s.shadows, s.ch, s.oil, s.wick, ghost && ps !== s ? [sel, hover, ghostRot] : 0]);
  if (key !== pvKey) {
    pvKey = key;
    const pv = G.preview(ps);
    pvCache = { ps, pv, sum: hitSummary(pv.r) };
  }
  return { s, ...pvCache, hover, ghost };
}

// ---- 描く ----
function render() {
  document.body.dataset.screen = screen === 'title' ? 'title' : s.phase === 'play' ? `ch${s.ch}` : s.phase;
  $('title').hidden = screen !== 'title';
  $('play').hidden = screen !== 'play';
  setBgChapter(screen === 'play' ? s.ch : 1);
  if (screen === 'title') { renderTitle(); renderNow(); return; }
  renderNow();
  renderLeft();
  renderRight();
  board.set(previewView());
}
const refresh = render;

function renderNow() {
  if (screen !== 'play') { $('now').innerHTML = '<b>今やること</b><span>「はじめから」で遊ぶ</span>'; return; }
  const t = G.nextTask(s);
  let text = t.text;
  if (performance.now() < flashUntil) text = flashMsg;
  else if (s.phase === 'play' && sel) text = `${PIECES[sel].name}を置くマスを選ぶ。右クリック・ホイール・R で向き`;
  else if (s.phase === 'play' && pvCache && !pvCache.pv.r.hits.some((h) => h.sid != null) && G.handCount(s) > 0) text = '光が影に当たっていない。左の手持ちを選び、光の道に置く';
  $('now').innerHTML = `<b>今やること</b><span>${text}</span>${t.left ? `<span class="left-n">残りの影 <em>${num(t.left)}</em></span>` : ''}`;
}

const icon = (svg, size) => svg.replace(/width="\d+" height="\d+"/, `width="${size}" height="${size}"`);

function renderLeft() {
  $('hand').innerHTML = ORDER.map((k, i) => {
    const d = PIECES[k];
    const n = s.hand[k] ?? 0;
    const open = d.open <= s.ch;
    const why = !open ? `${d.open}章で開く` : !n ? '持っていない。波の終わりに選ぶと増える' : s.phase !== 'play' ? '今は置けない' : `${d.name}を選ぶ（キー ${i + 1}）`;
    return `<button class="tile ${sel === k ? 'on' : ''} ${open ? '' : 'locked'} ${n ? '' : 'none'}" data-act="pick:${k}" data-kind="${k}" title="${why}" ${n && s.phase === 'play' ? '' : 'aria-disabled="true"'}>
      <span class="tile-ico">${icon(pieceSvg(k, k === sel ? ghostRot : 0, 100), 44)}</span>
      <span class="tile-name">${open ? d.name : `${d.open}章`}</span>
      <span class="tile-n">${open ? `×${n}` : ''}</span>
      <span class="tile-key">${i + 1}</span>
    </button>`;
  }).join('');
  const hands = s.prep ? '<span class="prep">準備：数えない</span>' : Array.from({ length: s.hands }, (_, i) => `<i class="${i < s.acts ? 'used' : ''}"></i>`).join('');
  $('light').innerHTML = `
    <div class="stat"><span class="stat-ico">${icon(upgradeSvg('oil'), 26)}</span><span>灯りの強さ</span><em>${num(lightPower(s))}</em></div>
    <div class="stat"><span class="stat-ico">${icon(upgradeSvg('wick'), 26)}</span><span>届く長さ</span><em>${num(lightLength(s))}</em></div>
    <div class="stat hands"><span class="stat-ico">${icon(upgradeSvg('hand'), 26)}</span><span>手</span><span class="dots">${hands}</span></div>`;
  $('undo').disabled = busy || s.phase !== 'play' || !G.turnChanged(s);
  $('undo').title = $('undo').disabled ? 'この手番は、まだ何もしていない' : '照らす前の形に戻す（キー Z）';
}

function foeList() {
  const m = new Map();
  const add = (k) => m.set(k, (m.get(k) ?? 0) + 1);
  for (const t of s.shadows) add(t.kind);
  for (const l of s.queue) for (const o of l) add(o.kind);
  return [...m.entries()].sort((a, b) => (SHADOWS[b[0]].boss ?? 0) - (SHADOWS[a[0]].boss ?? 0) || b[1] - a[1]);
}

function renderRight() {
  const c = CHAPTERS[s.ch - 1];
  const dots = Array.from({ length: WAVES_PER_CHAPTER }, (_, i) => `<i class="${i + 1 < s.wave ? 'done' : i + 1 === s.wave ? 'cur' : ''} ${i + 1 === WAVES_PER_CHAPTER ? 'boss' : ''}"></i>`).join('');
  $('where').innerHTML = `<div class="ch">${s.ch}章 ${c.name}</div><div class="waves"><span>波</span>${dots}</div>`;
  $('hearts').innerHTML = `<span>庭の命</span><span class="hs">${Array.from({ length: START.maxHearts }, (_, i) => (i < s.hearts ? heartSvg(true, 20) : i < Math.max(s.hearts, START.hearts) ? heartSvg(false, 20) : '')).join('')}</span>`;
  $('foes').innerHTML = foeList().map(([k, n]) => `<span class="foe" data-kind="${k}">${icon(shadowSvg(k, SHADOWS[k].look, { shell: SHADOWS[k].shell ?? SHADOWS[k].shellCycle?.[0] ?? 0 }), 30)}<b>×${n}</b></span>`).join('') || '<span class="none">なし</span>';
  $('info').innerHTML = infoHtml();
  const f = $('fire');
  const label = { play: '照らす', draft: '道具を選ぶ', lost: 'やり直す', won: 'もう一度' }[s.phase];
  f.querySelector('.fire-label').textContent = label;
  f.querySelector('.fire-ico').innerHTML = icon(pieceSvg('lantern'), 40);
  f.disabled = busy;
  f.title = busy ? '光が出ている間は待つ' : '';
  f.classList.toggle('alt', s.phase !== 'play');
}

function infoHtml() {
  const L = look;
  if (!L) return `<div class="info-tip"><b>${s.ch}章で新しく</b><p>${CHAPTERS[s.ch - 1].fresh}</p><p class="info-keys">指すと説明・押すと回す・右クリックで戻す<br>数字キーで選ぶ・R で向き・Space で照らす・Z で戻す</p></div>`;
  if (L.t === 'shadow' && !s.shadows.some((q) => q.id === L.sh.id)) return '<p class="info-empty">その影はもういない</p>';
  if (L.t === 'shadow') L.sh = s.shadows.find((q) => q.id === L.sh.id);
  if (L.t === 'shadow' || L.t === 'spawn') {
    const k = L.t === 'shadow' ? L.sh.kind : L.kind;
    const d = SHADOWS[k];
    const sh = L.t === 'shadow' ? L.sh : null;
    const shell = sh ? shellOf(sh) : (d.shell ?? 0);
    const lines = [];
    lines.push(`${d.boss ? `${d.boss}章の主。` : ''}${{ down1: '1マスずつ下へ', down2: '2マスずつ下へ', slow: '2手番に1マス下へ', wobble: '斜めに揺れながら下へ' }[d.move]}`);
    if (d.mirror) lines.push(`光を曲げ、ひびが入る。向きは手番ごとに変わる`);
    if (shell && shell !== 7) lines.push(`${COLORS[shell].name}の殻：${COLORS[shell].name}の光だけが通る`);
    if (d.shellCycle) { const nx = d.shellCycle[((sh?.cyc ?? 0) + 1) % d.shellCycle.length]; lines.push(`殻の色は手番ごとに変わる。次は${nx === 7 ? '殻なし' : `${COLORS[nx].name}`}`); }
    if (d.armor) lines.push(`当たるたびに強さ −${d.armor}`);
    if (d.cap) lines.push(`1本の光から最大 ${d.cap}`);
    lines.push(d.boss ? '庭に着くと、その波は負け' : `庭に着くと 庭の命 −${d.weight}`);
    return `<div class="info-head">${icon(shadowSvg(k, d.look, { shell, rot: sh?.rot ?? 0 }), 44)}<div><b>${d.name}</b><span>${sh ? (d.mirror ? `ひび ${sh.max - sh.hp}/${sh.max}` : `体力 ${num(sh.hp)}／${num(sh.max)}`) : '次に出てくる'}</span></div></div><ul>${lines.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  }
  const k = L.kind;
  const d = PIECES[k];
  if (!d) return '';
  const owned = s.hand[k] ?? 0;
  const open = d.open <= s.ch;
  const extra = L.pc?.kind === 'seed' ? `今は ＋${Math.min(14, 2 + (L.pc.grow ?? 0))}` : L.pc?.kind === 'lantern' ? `強さ ${num(lightPower(s))}・長さ ${num(lightLength(s))}` : open ? `手持ち ×${owned}` : `${d.open}章で開く`;
  return `<div class="info-head">${icon(pieceSvg(k, L.pc?.rot ?? 0), 44)}<div><b>${d.name}</b><span>${extra}</span></div></div><ul><li>${d.desc}</li><li>${d.note}</li><li>${d.rots > 1 ? '押すと向きが変わる。右クリックで手持ちへ' : '右クリックで手持ちへ'}</li></ul>`;
}

function renderTitle() {
  const has = hadSave && !!s && s.phase !== 'won';
  $('continueBtn').hidden = !has;
  $('titleRec').textContent = rec.counts.clears ? `守りきった回数 ${num(rec.counts.clears)}・一番強い光 ${num(rec.max.bestBeam ?? 0)}` : `${rec.max.chapter ? `一番進んだ章 ${rec.max.chapter}章` : ''}`;
  if (!$('titleArt').innerHTML) $('titleArt').innerHTML = titleArt();
}

function titleArt() {
  const n = (svg, x, y, sz) => svg.replace('<svg ', `<svg x="${x}" y="${y}" `).replace(/width="\d+" height="\d+"/, `width="${sz}" height="${sz}"`);
  const beam = (pts, col, w) => `<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="${w * 3}" stroke-opacity=".25" stroke-linecap="round" stroke-linejoin="round"/><polyline class="tb" points="${pts}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/><polyline points="${pts}" fill="none" stroke="#fff" stroke-width="${w * 0.35}" stroke-linecap="round"/>`;
  return `<svg viewBox="0 0 600 300" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
    ${beam('300,290 300,170', '#fff6d8', 9)}
    ${beam('300,170 300,40', '#ff5a6e', 6)}${beam('300,170 120,170 120,60', '#5ee07a', 6)}${beam('300,170 480,170 480,70', '#5aa8ff', 6)}
    ${n(pieceSvg('lantern'), 262, 222, 76)}${n(pieceSvg('prism'), 262, 132, 76)}
    ${n(pieceSvg('mirror', 1), 86, 136, 68)}${n(pieceSvg('mirror', 0), 446, 136, 68)}
    ${n(shadowSvg('akagara', 'shell', { shell: 1 }), 266, 0, 68)}${n(shadowSvg('midorigara', 'shell', { shell: 2 }), 86, 22, 68)}${n(shadowSvg('aogara', 'shell', { shell: 4 }), 446, 32, 68)}
    ${n(shadowSvg('fuwa', 'round'), 30, 210, 60)}${n(shadowSvg('hayate', 'drop'), 520, 200, 56)}
  </svg>`;
}

// ---- 窓 ----
function chapterIntro() {
  const c = CHAPTERS[s.ch - 1];
  const gifts = Object.entries(c.gift);
  const fresh = Object.entries(SHADOWS).filter(([, d]) => d.open === c.id);
  play('chapter');
  openDialog({
    title: `${c.id}章 ${c.name}`,
    size: c.id === 3 || c.id === 5 ? 'l' : 'm',
    body: `<div class="intro" style="--s0:${c.sky[0]};--s1:${c.sky[1]};--s2:${c.sky[2]}">
      <div class="intro-sky"><b>${c.name}</b></div>
      <p class="intro-fresh">${c.fresh}</p>
      <div class="intro-row">${gifts.length ? `<div><h4>もらう道具</h4>${gifts.map(([k, n]) => `<span class="chip">${icon(pieceSvg(k), 40)}${PIECES[k].name} ×${n}</span>`).join('')}</div>` : `<div><h4>はじめの道具</h4>${Object.entries(s.hand).map(([k, n]) => `<span class="chip">${icon(pieceSvg(k), 40)}${PIECES[k].name} ×${n}</span>`).join('')}</div>`}
      <div><h4>新しい影</h4>${fresh.map(([k, d]) => `<span class="chip">${icon(shadowSvg(k, d.look, { shell: d.shell ?? 0 }), 40)}${d.name}</span>`).join('')}</div></div>
      ${c.id === 5 ? `<div class="intro-fig">${GLOSSARY[0].items.find((it) => it.id === 'colors').fig()}<p>紫＝赤＋青、黄＝赤＋緑。プリズム・鏡2枚・合わせ石を2×2に組む</p></div>` : ''}${c.id === 3 ? `<div class="intro-fig">${GLOSSARY[1].items.find((it) => it.id === 'prism').fig()}<p>色の殻は同じ色の光だけが通る。赤＝三角・緑＝四角・青＝丸</p></div>` : ''}
      ${c.hands ? `<p class="intro-note">1手番の手が ${s.hands} になる</p>` : ''}${c.night ? `<p class="intro-note">夜：届く長さ −${c.night}</p>` : ''}
    </div>`,
    buttons: [{ label: '始める', main: true, act: 'intro-ok' }],
    onClose: () => { s = G.ackIntro(s); persist(); render(); afterState(); },
  });
}

function offerInfo(o) {
  const [t, k] = o.split(':');
  if (t === 'p') return { svg: pieceSvg(k), name: k === 'mirror' ? `${PIECES[k].name} ×2` : PIECES[k].name, desc: PIECES[k].desc, note: PIECES[k].note, have: s.hand[k] ?? 0 };
  const extra = k === 'oil' ? `今 ${lightPower(s)} → ${lightPower(s) + 4}` : k === 'wick' ? `今 ${lightLength(s)} → ${lightLength(s) + 3}` : k === 'life' ? `今 ${s.hearts} → ${Math.min(START.maxHearts, s.hearts + 2)}` : `今 ${s.hands} → ${s.hands + 1}`;
  return { svg: upgradeSvg(k), name: UPGRADES[k].name, desc: UPGRADES[k].desc, note: extra };
}

function draftDialog() {
  const nextCh = s.wave >= WAVES_PER_CHAPTER ? s.ch + 1 : s.ch;
  const nextWave = s.wave >= WAVES_PER_CHAPTER ? 1 : s.wave + 1;
  const q = G.genWave(s.seed, nextCh, nextWave);
  const m = new Map();
  for (const l of q) for (const o of l) m.set(o.kind, (m.get(o.kind) ?? 0) + 1);
  const body = (el) => {
    el.innerHTML = `<p class="draft-head">${s.wave >= WAVES_PER_CHAPTER ? `${s.ch}章を越えた！` : `波 ${s.wave} を越えた！`} 道具を1つ選ぶ</p>
      <div class="cards">${s.offers.map((o, i) => { const f = offerInfo(o); return `<button class="card" data-act="choose:${i}"><span class="card-ico">${icon(f.svg, 84)}</span><b>${f.name}</b><span class="card-desc">${f.desc}</span><span class="card-note">${f.note}</span>${f.have != null ? `<span class="card-have">手持ち ×${f.have}</span>` : ''}</button>`; }).join('')}</div>
      <div class="next-wave"><h4>次の波 ${nextCh}章 ${nextWave === WAVES_PER_CHAPTER ? '主の波' : `波 ${nextWave}`}</h4>${[...m.entries()].map(([k, n]) => `<span class="chip sm">${icon(shadowSvg(k, SHADOWS[k].look, { shell: SHADOWS[k].shell ?? SHADOWS[k].shellCycle?.[0] ?? 0 }), 30)}×${n}</span>`).join('')}</div>`;
    const t0 = performance.now();
    el.querySelectorAll('[data-act^="choose:"]').forEach((b) => b.addEventListener('click', () => {
      if (performance.now() - t0 < 200) return;
      const i = Number(b.dataset.act.split(':')[1]);
      const chose = s.offers[i];
      const before = s.ch;
      s = G.choose(s, i);
      play('ok');
      addCount(rec, `pick:${chose}`);
      if (s.ch !== before) { rec.laps.push(Math.round((now() - lapStart) / 1000)); lapStart = now(); setMax(rec, 'chapter', s.ch); }
      persist();
      closeDialog('choose');
      sel = null;
      render();
      afterState();
    }));
  };
  openDialog({
    title: '道具を選ぶ',
    size: 'd',
    body,
    buttons: [{ label: `引き直す（${s.rerolls}）`, act: 'reroll', close: false, onClick: () => { if (s.rerolls > 0) { s = G.reroll(s); play('click'); persist(); draftDialog(); } else play('no'); } }],
  });
}

function lostDialog() {
  play('lose');
  openDialog({
    title: s.lostBy === 'boss' ? '主が庭に着いた' : '庭の命がなくなった',
    size: 's',
    body: `<p>${s.ch}章 波 ${s.wave}。${s.lostBy === 'boss' ? '主は、倒さないと越えられない。' : '影が庭に着いた。'}</p><p>この波の始めから、やり直せる（選んだ道具はそのまま）。</p>`,
    buttons: [{ label: 'はじめから', act: 'restart', onClick: () => confirmRestart() }, { label: 'やり直す', main: true, act: 'retry', onClick: () => { s = G.retryWave(s); addCount(rec, 'retries'); persist(); render(); } }],
  });
}

function confirmRestart() {
  setTimeout(() => openDialog({
    title: 'はじめから遊ぶ？',
    size: 's',
    body: '<p>今の続きは消える。記録は残る。</p>',
    buttons: [{ label: 'やめる', act: 'no' }, { label: 'はじめから', main: true, act: 'yes', onClick: () => startNew() }],
  }), 0);
}

function wonDialog() {
  play('clear');
  openDialog({
    title: 'きらめきの庭を守りきった！',
    size: 'm',
    body: `<div class="won"><div class="won-art">${titleArt()}</div>
      <dl class="recs"><dt>照らした回数</dt><dd>${num(s.stats.fires)}</dd><dt>倒した影</dt><dd>${num(s.stats.kills)}</dd><dt>一番強い光</dt><dd>${num(s.stats.bestBeam)}</dd><dt>1手番で倒した数</dt><dd>${num(s.stats.bestTurnKills)}</dd></dl></div>`,
    buttons: [{ label: '閉じる', act: 'close' }, { label: 'もう一度', main: true, act: 'again', onClick: () => startNew() }],
  });
}

let bannerFor = '';
function afterState() {
  if (screen !== 'play' || dialogOpen()) return;
  const bk = `${s.seed}-${s.ch}-${s.wave}`;
  if (s.phase === 'play' && !s.intro && s.prep && bannerFor !== bk) {
    bannerFor = bk;
    const boss = s.shadows.find((t) => SHADOWS[t.kind].boss);
    if (boss) { board.showBanner(`主：${SHADOWS[boss.kind].name}`, `${s.ch}章 主の波`, '#ff9ad5', 1800); play('chapter'); }
    else board.showBanner(`波 ${s.wave}`, `${s.ch}章 ${CHAPTERS[s.ch - 1].name}`, '#ffe680', 1200);
  }
  if (s.intro) chapterIntro();
  else if (s.phase === 'draft') draftDialog();
  else if (s.phase === 'lost') lostDialog();
  else if (s.phase === 'won') wonDialog();
}

function recordsDialog() {
  const r = rec;
  const laps = r.laps.length ? r.laps.slice(-5).map((x) => time(x)).join('・') : 'まだない';
  openDialog({
    title: '記録',
    size: 'm',
    body: `<dl class="recs">
      <dt>守りきった回数</dt><dd>${num(r.counts.clears ?? 0)}</dd>
      <dt>遊んだ回数</dt><dd>${num(r.counts.runs ?? 0)}</dd>
      <dt>一番進んだ章</dt><dd>${r.max.chapter ? `${r.max.chapter}章` : '—'}</dd>
      <dt>照らした回数</dt><dd>${num(r.counts.fires ?? 0)}</dd>
      <dt>倒した影</dt><dd>${num(r.counts.kills ?? 0)}</dd>
      <dt>一番強い光</dt><dd>${num(r.max.bestBeam ?? 0)}</dd>
      <dt>1手番で倒した数</dt><dd>${num(r.max.bestTurnKills ?? 0)}</dd>
      <dt>遊んだ時間</dt><dd id="playtime">${time(r.playSec)}</dd>
      <dt>章ごとの時間</dt><dd>${laps}</dd>
      ${r.lastRun ? `<dt>守りきった回</dt><dd>照らす ${num(r.lastRun.fires)}・倒す ${num(r.lastRun.kills)}・一番強い光 ${num(r.lastRun.bestBeam)}</dd>` : ''}</dl>`,
  });
}

function openSettings() {
  openDialog({
    title: '設定',
    size: 'm',
    body: (el) => {
      el.innerHTML = `
        <label class="row"><span>音量</span><input type="range" min="0" max="1" step="0.05" value="${settings.volume}" data-act="volume"></label>
        <label class="row"><span>音を切る</span><input type="checkbox" ${settings.mute ? 'checked' : ''} data-act="mute"></label>
        <div class="row"><span>演出の速さ</span><button class="btn ${settings.speed === 1 ? 'btn-main' : ''}" data-act="speed1">×1</button><button class="btn ${settings.speed === 2 ? 'btn-main' : ''}" data-act="speed2">×2</button></div>
        <div class="row"><span>保存</span><button class="btn" data-act="export">書き出す</button><button class="btn" data-act="import">読み込む</button></div>
        <textarea class="io" rows="3" placeholder="書き出した文字列"></textarea>
        <div class="row"><span>操作の記録</span><button class="btn" data-act="playlog">書き出す</button></div>
        <div class="row"><span>初めから</span><button class="btn btn-warn" data-act="reset">消して始める</button></div>
        <p class="ver">版 ${VERSION}</p>`;
      const io = el.querySelector('.io');
      el.querySelector('[data-act=volume]').addEventListener('input', (e) => { settings.volume = Number(e.target.value); setAudio(settings); saveSettings(settings); });
      el.querySelector('[data-act=mute]').addEventListener('change', (e) => { settings.mute = e.target.checked; setAudio(settings); saveSettings(settings); });
      for (const v of [1, 2]) el.querySelector(`[data-act=speed${v}]`).addEventListener('click', () => { settings.speed = v; saveSettings(settings); el.querySelectorAll('[data-act^=speed]').forEach((b) => b.classList.toggle('btn-main', b.dataset.act === `speed${v}`)); });
      el.querySelector('[data-act=export]').addEventListener('click', () => { io.value = exportText(s); io.select(); });
      el.querySelector('[data-act=import]').addEventListener('click', () => {
        try { s = importText(io.value); persist(); screen = 'play'; layout(); render(); closeDialog('import'); afterState(); } catch (err) { io.value = ''; io.placeholder = err.message; }
      });
      el.querySelector('[data-act=playlog]').addEventListener('click', exportPlaylog);
      const reset = el.querySelector('[data-act=reset]');
      let armed = 0;
      reset.addEventListener('click', () => {
        if (performance.now() - armed > 3000) { armed = performance.now(); reset.textContent = 'もう一度押すと消える'; return; }
        wipe(); closeDialog('reset'); startNew();
      });
    },
  });
}

// ---- 照らす ----
function fire() {
  if (busy || dialogOpen()) return;
  if (s.phase === 'draft') { draftDialog(); return; }
  if (s.phase === 'lost') { lostDialog(); return; }
  if (s.phase === 'won') { startNew(); return; }
  if (s.phase !== 'play') return;
  if (sel && hover && hover.y >= 0 && previewView().ghost?.ok) { sel = null; flashNow('選んだ道具は、まだ置いていない。もう一度押すと照らす'); render(); return; }
  wake();
  const r = trace(s);
  busy = true;
  sel = null;
  play('fire');
  note('照らす', `${s.ch}-${s.wave}-${s.turn}`);
  render();
  board.playFire(s, r, settings.speed, () => {
    const before = s;
    const garden = [];
    const mv = G.planMoves(r.after);
    for (const t of r.after) if (t.hp > 0 && mv.get(t.id)?.garden) garden.push(t.x);
    s = G.fire(s);
    addCount(rec, 'fires');
    addCount(rec, 'kills', r.killed);
    setMax(rec, 'bestBeam', Math.max(0, ...r.rootDmg));
    setMax(rec, 'bestTurnKills', r.killed);
    setMax(rec, 'chapter', s.ch);
    if (r.killed >= 4 || Math.max(0, ...r.rootDmg) >= 100) play('big');
    if (s.phase === 'won') { rec.lastRun = { ...s.stats }; addCount(rec, 'clears'); rec.laps.push(Math.round((now() - lapStart) / 1000)); lapStart = now(); }
    persist();
    const finish = () => { busy = false; render(); afterState(); };
    if (s.phase === 'play' || s.phase === 'lost') {
      if (garden.length) { board.gardenBurst(garden); play('hurt'); }
      const from = new Map(r.after.filter((t) => t.hp > 0).map((t) => [t.id, { x: t.x, y: t.y }]));
      board.playMove(from, s, settings.speed, () => { board.spawnBurst(s); finish(); });
      board.set({ ...previewView(), s: before });
    } else if (s.phase === 'draft') {
      const lostH = before.hearts - s.hearts;
      if (garden.length) { board.gardenBurst(garden); play('hurt'); }
      else play('clear');
      if (!lostH) board.celebrate();
      const head = before.wave === WAVES_PER_CHAPTER ? `${before.ch}章を越えた` : `波 ${before.wave} を越えた`;
      board.showBanner(lostH ? head : before.wave === WAVES_PER_CHAPTER ? `${before.ch}章を守りきった！` : `波 ${before.wave} を守った！`, lostH ? `庭の命 −${lostH}` : '', lostH ? '#ffb0c0' : '#ffe680', 1200);
      setTimeout(finish, (lostH ? 1200 : 900) / settings.speed);
    } else finish();
  });
}

function undo() {
  if (busy || s.phase !== 'play') return;
  const n = G.undoTurn(s);
  if (n === s || !G.turnChanged(s)) return;
  s = n;
  sel = null;
  play('back');
  persist();
  render();
}

function startNew() {
  closeDialog('new');
  s = G.newGame((Date.now() % 1000000) + 1);
  addCount(rec, 'runs');
  setMax(rec, 'chapter', 1);
  lapStart = now();
  screen = 'play';
  sel = null;
  persist();
  layout();
  render();
  afterState();
}

function persist() { if (s) save(s); saveRecords(rec); }

// ---- 押した時 ----
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true' && !el.dataset.act.startsWith('pick:')) return;
  wake();
  const a = el.dataset.act;
  if (a === 'help') { play('click'); openGlossary(); }
  else if (a === 'settings') { play('click'); openSettings(); }
  else if (a === 'records') { play('click'); recordsDialog(); }
  else if (a === 'new') { if (s && s.phase !== 'won' && screen === 'title' && s.stats?.fires) confirmRestart(); else startNew(); }
  else if (a === 'continue') { screen = 'play'; layout(); render(); afterState(); }
  else if (a === 'fire') fire();
  else if (a === 'undo') undo();
  else if (a.startsWith('pick:')) pick(a.slice(5));
});

function pick(k) {
  if (busy || s.phase !== 'play') return;
  if (!(s.hand[k] > 0)) { play('no'); look = { t: 'hand', kind: k }; render(); return; }
  if (sel === k) { sel = null; play('click'); render(); return; }
  sel = k;
  ghostRot = 0;
  look = { t: 'hand', kind: k };
  play('select');
  render();
}

// 手持ちの上を指すと説明。手持ちから盤へドラッグして置ける
$('hand').addEventListener('pointerover', (e) => {
  const b = e.target.closest('.tile');
  if (b) { look = { t: 'hand', kind: b.dataset.kind }; $('info').innerHTML = infoHtml(); }
});
$('foes').addEventListener('pointerover', (e) => {
  const b = e.target.closest('.foe');
  if (b) { look = { t: 'spawn', kind: b.dataset.kind }; $('info').innerHTML = infoHtml(); }
});
let handDrag = null;
$('hand').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.tile');
  if (!b || e.button !== 0 || busy || s.phase !== 'play' || !(s.hand[b.dataset.kind] > 0)) return;
  handDrag = { kind: b.dataset.kind, sx: e.clientX, sy: e.clientY, moved: false };
});
window.addEventListener('pointermove', (e) => {
  if (!handDrag) return;
  if (!handDrag.moved && Math.hypot(e.clientX - handDrag.sx, e.clientY - handDrag.sy) > 8) {
    handDrag.moved = true;
    if (sel !== handDrag.kind) { sel = handDrag.kind; ghostRot = 0; }
  }
  if (handDrag.moved) {
    const cell = board.cellAt(e.clientX, e.clientY);
    if (JSON.stringify(cell) !== JSON.stringify(hover)) { hover = cell; render(); }
  }
});
const endHandDrag = (e, cancel) => {
  if (!handDrag) return;
  const d = handDrag;
  handDrag = null;
  if (!d.moved || cancel) return;
  const cell = board.cellAt(e.clientX, e.clientY);
  if (cell && cell.y >= 0) placeSel(cell);
  // ドラッグの後の click で選び直さないように
  suppressClick = performance.now();
};
let suppressClick = 0;
window.addEventListener('pointerup', (e) => endHandDrag(e, false));
window.addEventListener('pointercancel', (e) => endHandDrag(e, true));
window.addEventListener('blur', () => { handDrag = null; });
document.addEventListener('click', (e) => { if (performance.now() - suppressClick < 250 && e.target.closest('.tile')) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);

document.addEventListener('keydown', (e) => {
  if (e.repeat && (e.key === ' ' || e.key === 'Enter')) return;
  if (dialogOpen() || screen !== 'play') return;
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); fire(); }
  else if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') { e.preventDefault(); undo(); }
  else if (e.key === 'r' || e.key === 'R') {
    if (sel && PIECES[sel].rots > 1) { ghostRot = (ghostRot + 1) % PIECES[sel].rots; play('rotate'); render(); }
    else if (hover && hover.y >= 0) { const p = G.pieceAt(s, hover.x, hover.y); if (p) { const n = G.rotate(s, p.id); if (n !== s) commit(n, 'rotate'); else play('no'); } }
  } else if (e.key === 'Escape') { sel = null; render(); }
  else if (/^[1-9]$/.test(e.key)) { const k = ORDER[Number(e.key) - 1]; if (k) pick(k); }
});

// ---- 大きさ ----
function layout() {
  if (screen !== 'play') return;
  $('title').hidden = true;
  $('play').hidden = false;
  const narrow = innerWidth < 760;
  const mid = innerWidth <= 1100;
  const top = $('play').getBoundingClientRect().top;
  const maxH = narrow ? innerHeight * 0.66 : innerHeight - top - 40;
  // 左右の欄（CSS の幅と同じ）・すき間・枠を引いた残り
  const side = mid ? 176 + 200 + 16 : 208 + 236 + 24;
  const maxW = narrow ? innerWidth - 40 : innerWidth - side - 24 - 20;
  board.fit(maxW, maxH);
}
addEventListener('resize', () => { layout(); render(); });

// ---- 確かめの場面（?test=名前）。tools/shots.mjs が全部を4つの大きさで撮る ----
const botPrep = (st) => playTurn(st, BOTS.clever, () => 0.5, () => {});
const playIn = (st) => { s = st; screen = 'play'; };
scene('title', '題名の画面', () => { s = G.newGame(1); screen = 'title'; });
scene('start', '1章の準備（始めの案内を閉じた後）', () => { playIn(G.ackIntro(G.newGame(1))); });
scene('intro', '1章の始めの案内', () => { playIn(G.newGame(1)); return () => afterState(); });
scene('intro5', '5章の始めの案内（色づくりの図）', () => { const st = G.jumpTo(1, 5, 1); st.intro = 5; playIn(st); return () => afterState(); });
scene('ch1', '1章 波2（道具を置いた後）', () => { playIn(G.fire(botPrep(G.jumpTo(2, 1, 2)))); });
scene('select', '2章：手持ちを選んで盤を指す（見本の光）', () => {
  playIn(G.fire(botPrep(G.jumpTo(4, 2, 2))));
  sel = Object.keys(s.hand)[0] ?? null;
  return () => { hover = { x: 2, y: 4 }; render(); };
});
scene('ch3', '3章（プリズムと色の殻）', () => { playIn(G.fire(botPrep(G.jumpTo(3, 3, 1)))); });
scene('ch4', '4章（金の鏡と鏡影）', () => { playIn(G.fire(botPrep(G.jumpTo(5, 4, 2)))); });
scene('ch5', '5章（合わせ石・夜）', () => { playIn(G.fire(botPrep(G.jumpTo(6, 5, 1)))); });
scene('boss', '5章の主', () => { playIn(botPrep(G.jumpTo(7, 5, 4))); });
scene('draft', '道具を選ぶ窓', () => {
  const st = G.jumpTo(1, 2, 2);
  st.shadows = []; st.queue = [];
  playIn(G.fire(st));
  return () => afterState();
});
scene('garden', '最後の影が庭に入る手前（照らすと命が減って波が終わる）', () => {
  const st = G.ackIntro(G.jumpTo(1, 1, 2));
  st.queue = []; st.prep = false; st.turn = 3; st.turnId = 9;
  st.shadows = [{ id: 999, kind: 'fuwa', x: 0, y: 7, hp: 10, max: 10, rot: 0, stuck: 0, tick: 0, wob: 1, cyc: 0 }];
  st.turnStart = JSON.parse(JSON.stringify({ ...st, waveStart: undefined, turnStart: undefined }));
  playIn(st);
});
scene('lost', '負けた窓', () => {
  const st = G.jumpTo(1, 1, 1);
  st.hearts = 0; st.phase = 'lost';
  playIn(st);
  return () => afterState();
});
scene('won', '守りきった窓', () => {
  const st = G.jumpTo(1, 5, 4);
  st.phase = 'won'; st.stats = { fires: 312, kills: 598, bestBeam: 1840, bestTurnKills: 9, waves: 20 };
  playIn(st);
  return () => afterState();
});
scene('long', '一番長くなる数（はみ出しの確かめ）', () => {
  const st = G.jumpTo(8, 5, 2);
  st.oil = 400; st.wick = 30; st.hearts = START.maxHearts;
  st.hand = Object.fromEntries(Object.keys(PIECES).map((k) => [k, 99]));
  playIn(G.fire(botPrep(st)));
  rec = { counts: { clears: 9999, runs: 9999, fires: 999999, kills: 9999999 }, max: { bestBeam: 9999999, bestTurnKills: 99, chapter: 5 }, playSec: 99999, laps: [9999, 9999, 9999, 9999, 9999] };
  look = { t: 'shadow', sh: s.shadows[0] ?? { kind: 'yorunushi', hp: 999999, max: 999999, rot: 0 } };
});
scene('help', '遊び方と用語集', () => { playIn(G.ackIntro(G.newGame(1))); return () => openGlossary('merge'); });
scene('settings', '設定', () => { playIn(G.ackIntro(G.newGame(1))); return () => openSettings(); });
scene('records', '記録', () => { playIn(G.ackIntro(G.newGame(1))); return () => recordsDialog(); });

// ---- 始める ----
startBg($('bg'));
let after = null;
if (TEST && SCENES[SCENE]) after = SCENES[SCENE].setup() ?? null;
if (!s) s = G.newGame(1);
await preloadSprites();
layout();
render();
after?.();
if (!TEST) startPlaylog();
window.__scenes = Object.entries(SCENES).map(([name, v]) => ({ name, note: v.note }));
window.__state = () => s;
// AI が読める（U12）：今の画面を文字で返す
window.describeUI = () => {
  if (screen === 'title') return `題名の画面。押せる：はじめから${!$('continueBtn').hidden ? '・続きから' : ''}`;
  const t = G.nextTask(s);
  const sh = s.shadows.map((q) => `${SHADOWS[q.kind].name}(${q.x},${q.y}) 体力${q.hp}`).join('、');
  const pc = s.pieces.map((p) => `${PIECES[p.kind].name}(${p.x},${p.y})向き${p.rot}`).join('、');
  return `${s.ch}章 波${s.wave} 手番${s.turn}・${s.phase}・今やること：${t.text}・手 ${s.prep ? '準備' : `${s.acts}/${s.hands}`}・庭の命 ${s.hearts}\n影：${sh || 'なし'}\n盤の道具：${pc}\n手持ち：${Object.entries(s.hand).map(([k, n]) => `${PIECES[k].name}×${n}`).join('、') || 'なし'}${dialogOpen() ? `\n窓：${document.body.dataset.dialog}` : ''}`;
};
window.__busy = () => busy || board.busy();
window.__cellCenter = (x, y) => board.cellCenter(x, y);
window.__ready = true;

let saveIn = 5000;
loop((dt) => {
  board.draw(performance.now());
  if (performance.now() < flashUntil + 100 && performance.now() > flashUntil) renderNow();
  if (document.hidden) return;
  rec.playSec += dt / 1000;
  saveIn -= dt;
  if (saveIn <= 0) { saveIn = 5000; if (!TEST) saveRecords(rec); }
  const pt = document.getElementById('playtime');
  if (pt) pt.textContent = time(rec.playSec);
});
