// 盤（canvas）。描くのと、盤の上の押し・ドラッグを受けるのだけ。決まりは core を呼ぶ main.js が持つ。
// 絵は art.js の SVG を一度だけ画像にして使い回す（SPRITES）。
import { W, H, COLORS, SHADOWS, PIECES, CHAPTERS } from '../core/rules.js';
import { shellOf, hitSummary, seedBonus, lightPower } from '../core/beam.js';
import { pieceSvg, shadowSvg } from './art.js';
import { num } from './format.js';

const TOP = 0.72; // 上の端（次に来る影）の高さ（マス）
const BOT = 1.05; // 下の端（灯りと花壇）
const PAD = 0.12;

// ---- 絵の用意 ----
const SPR = new Map();
function sprite(key, svg) {
  let e = SPR.get(key);
  if (!e) {
    const img = new Image();
    e = { img, ok: false };
    img.onload = () => { e.ok = true; };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    SPR.set(key, e);
  }
  return e;
}
const pieceSpr = (kind, rot) => sprite(`p:${kind}:${rot}`, pieceSvg(kind, rot, 160));
const shadowSpr = (kind, shell, rot, blink) => sprite(`s:${kind}:${shell}:${rot}:${blink ? 1 : 0}`, shadowSvg(kind, SHADOWS[kind].look, { shell, rot, blink }, 160));
export function preloadSprites() {
  const all = [];
  for (const [k, d] of Object.entries(PIECES)) for (let r = 0; r < d.rots; r++) all.push(pieceSpr(k, r));
  for (const [k, d] of Object.entries(SHADOWS)) {
    const shells = d.shellCycle ?? [d.shell ?? 0];
    for (const sh of shells) for (const r of d.mirror ? [0, 1] : [0]) for (const b of [false, true]) all.push(shadowSpr(k, sh, r, b));
  }
  return Promise.all(all.map((e) => (e.ok ? null : new Promise((res) => { e.img.addEventListener('load', res, { once: true }); e.img.addEventListener('error', res, { once: true }); }))));
}

// ---- 盤 ----
export function createBoard(canvas, cb) {
  const ctx = canvas.getContext('2d');
  let c = 60; // 1マスの大きさ（CSS の px）
  let dpr = 1;
  let view = null; // main が渡す見せ物
  let anim = null;
  const parts = []; // 光の粒
  const floats = []; // 飛ぶ数字
  let hover = null;
  let drag = null;
  let t = 0;

  const ox = () => PAD * c;
  const oy = () => TOP * c;
  const cx = (x) => ox() + (x + 0.5) * c;
  const cy = (y) => oy() + (y + 0.5) * c;

  function fit(maxW, maxH) {
    const cw = (maxW - 4) / (W + PAD * 2);
    const ch = (maxH - 4) / (H + TOP + BOT);
    c = Math.max(30, Math.min(78, Math.floor(Math.min(cw, ch))));
    dpr = window.devicePixelRatio || 1;
    const w = Math.round((W + PAD * 2) * c);
    const h = Math.round((H + TOP + BOT) * c);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    return { w, h, c };
  }

  // 画面の点 → マス（下の端は y = H）
  function cellAt(px, py) {
    const r = canvas.getBoundingClientRect();
    const x = Math.floor((px - r.left - ox()) / c);
    const yy = (py - r.top - oy()) / c;
    if (x < 0 || x >= W || yy < -TOP || yy >= H + BOT) return null;
    const y = yy < 0 ? -1 : Math.min(H, Math.floor(yy));
    return { x, y };
  }

  // ---- 押す・ドラッグ ----
  canvas.addEventListener('pointermove', (e) => {
    const cell = cellAt(e.clientX, e.clientY);
    if (drag) {
      drag.px = e.clientX; drag.py = e.clientY;
      if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) drag.moved = true;
    }
    if (JSON.stringify(cell) !== JSON.stringify(hover)) { hover = cell; cb.hover(cell, !!drag?.moved, drag?.id); }
  });
  canvas.addEventListener('pointerleave', () => { if (!drag) { hover = null; cb.hover(null); } });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const cell = cellAt(e.clientX, e.clientY);
    if (!cell) return;
    const id = cb.pieceIdAt(cell);
    drag = { id, sx: e.clientX, sy: e.clientY, px: e.clientX, py: e.clientY, moved: false, from: cell };
    canvas.setPointerCapture(e.pointerId);
  });
  const endDrag = (e, cancel) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    try { canvas.releasePointerCapture(e.pointerId); } catch { /* 外れている */ }
    if (cancel) { cb.hover(hover); return; }
    const cell = cellAt(e.clientX, e.clientY);
    if (d.moved && d.id != null) cb.dropPiece(d.id, cell);
    else if (!d.moved && cell) cb.click(cell);
    cb.hover(cell);
  };
  canvas.addEventListener('pointerup', (e) => endDrag(e, false));
  canvas.addEventListener('pointercancel', (e) => endDrag(e, true));
  canvas.addEventListener('lostpointercapture', (e) => { if (drag) endDrag(e, true); });
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const cell = cellAt(e.clientX, e.clientY);
    if (cell) cb.rightClick(cell);
  });
  canvas.addEventListener('wheel', (e) => { if (cb.wheel(Math.sign(e.deltaY))) e.preventDefault(); }, { passive: false });

  // ---- 描く ----
  const chap = () => CHAPTERS[(view?.s.ch ?? 1) - 1];
  const GROUND = [
    ['#93d27c', '#86c772', '#ffd6f0'],
    ['#9fd98c', '#92cf80', '#ff9fc8'],
    ['#8fd8c9', '#82cdbd', '#c7f6ff'],
    ['#bdb3db', '#b1a7d1', '#ffe8a8'],
    ['#7d8cd2', '#7383c9', '#fff6b0'],
  ];

  function drawGround() {
    const [a, b, f] = GROUND[(view?.s.ch ?? 1) - 1];
    const w = canvas.width / dpr;
    // 上の端：夕空の帯
    const sky = chap().sky;
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, sky[0]); g.addColorStop(0.5, sky[1]); g.addColorStop(1, sky[2]);
    ctx.fillStyle = g;
    rr(2, 2, w - 4, TOP * c - 2, c * 0.18);
    ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#fff';
    for (let x = 0; x < W; x++) { ctx.beginPath(); ctx.arc(cx(x), TOP * c * 0.5, c * 0.12, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
    // 地面
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        ctx.fillStyle = (x + y) % 2 ? a : b;
        ctx.fillRect(ox() + x * c, oy() + y * c, c, c);
        // 小さな花（マスごとに決まった所）
        const hsh = (x * 73 + y * 151 + (view?.s.ch ?? 1) * 37) % 97;
        if (hsh < 22) {
          const fx = ox() + x * c + ((hsh * 13) % 80) / 100 * c + c * 0.1;
          const fy = oy() + y * c + ((hsh * 29) % 80) / 100 * c + c * 0.1;
          ctx.fillStyle = f;
          for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(fx + Math.cos(k * 1.57) * c * 0.035, fy + Math.sin(k * 1.57) * c * 0.035, c * 0.03, 0, 6.3); ctx.fill(); }
          ctx.fillStyle = '#fff3a0';
          ctx.beginPath(); ctx.arc(fx, fy, c * 0.022, 0, 6.3); ctx.fill();
        }
      }
    }
    // 草の筋（マスごとに決まった所）
    ctx.strokeStyle = 'rgba(40,90,40,.16)'; ctx.lineWidth = 1.5;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const h = (x * 37 + y * 53) % 7;
      for (let k = 0; k < 3; k++) {
        const gx = ox() + x * c + ((h * 11 + k * 29) % 80) / 100 * c + c * 0.1;
        const gy = oy() + y * c + ((h * 17 + k * 41) % 70) / 100 * c + c * 0.2;
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - c * 0.03, gy - c * 0.08); ctx.moveTo(gx, gy); ctx.lineTo(gx + c * 0.03, gy - c * 0.07); ctx.stroke();
      }
    }
    // 光の当たり方：上が明るく、ふちが少し暗い
    const vg = ctx.createRadialGradient(ox() + W * c / 2, oy() + H * c * 0.35, c, ox() + W * c / 2, oy() + H * c / 2, H * c * 0.75);
    vg.addColorStop(0, 'rgba(255,250,220,.16)'); vg.addColorStop(0.6, 'rgba(255,250,220,0)'); vg.addColorStop(1, 'rgba(40,20,80,.22)');
    ctx.fillStyle = vg; ctx.fillRect(ox(), oy(), W * c, H * c);
    decorate(view?.s.ch ?? 1);
    ctx.strokeStyle = 'rgba(40,30,80,.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox(), oy(), W * c, H * c);
    // 下の端：守る花壇
    const by = oy() + H * c;
    const gg = ctx.createLinearGradient(0, by, 0, by + BOT * c);
    gg.addColorStop(0, '#c98d5a'); gg.addColorStop(1, '#8a5a3a');
    ctx.fillStyle = gg;
    rr(2, by + 2, w - 4, BOT * c - 4, c * 0.18);
    ctx.fill();
    const flw = ['#ff7a9a', '#ffd34a', '#ffffff', '#c77dff', '#5ec8ff'];
    for (let i = 0; i < W * 3; i++) {
      const fx = ox() + (i + 0.5) * (c / 3);
      const fy = by + BOT * c * (0.55 + 0.18 * Math.sin(i * 2.3));
      ctx.strokeStyle = '#3f8a3a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(fx, by + BOT * c - 4); ctx.lineTo(fx, fy); ctx.stroke();
      ctx.fillStyle = flw[i % flw.length];
      ctx.beginPath(); ctx.arc(fx, fy, c * 0.065, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#fff3a0'; ctx.beginPath(); ctx.arc(fx, fy, c * 0.025, 0, 6.3); ctx.fill();
    }
  }

  // 章ごとの盤の飾り（動く物も）。影や光より下に描く
  function decorate(ch) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const h = (x * 131 + y * 71 + ch * 17) % 101;
        const px = ox() + x * c;
        const py = oy() + y * c;
        if (ch === 2 && h < 18) {
          // 花の迷路：低い生け垣の丸
          ctx.fillStyle = 'rgba(70,150,80,.45)';
          ctx.beginPath(); ctx.arc(px + c * 0.2, py + c * 0.8, c * 0.12, 0, 6.3); ctx.arc(px + c * 0.32, py + c * 0.84, c * 0.1, 0, 6.3); ctx.fill();
          ctx.fillStyle = '#ff7aa8'; ctx.beginPath(); ctx.arc(px + c * 0.24, py + c * 0.74, c * 0.035, 0, 6.3); ctx.fill();
        } else if (ch === 3 && h < 26) {
          // 虹の泉：水面のさざ波
          const k = (t * 0.6 + h * 0.13) % 1;
          ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - k)})`; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.ellipse(px + c * 0.5, py + c * 0.55, c * (0.1 + k * 0.3), c * (0.04 + k * 0.1), 0, 0, 6.3); ctx.stroke();
        } else if (ch === 4 && h < 24) {
          // 鏡の遺跡：石のひびと小さな水晶
          ctx.strokeStyle = 'rgba(80,60,130,.35)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(px + c * 0.15, py + c * 0.3); ctx.lineTo(px + c * 0.35, py + c * 0.45); ctx.lineTo(px + c * 0.3, py + c * 0.7); ctx.stroke();
          if (h < 8) { ctx.fillStyle = `rgba(230,244,255,${0.6 + 0.3 * Math.sin(t * 2 + h)})`; ctx.beginPath(); ctx.moveTo(px + c * 0.75, py + c * 0.6); ctx.lineTo(px + c * 0.82, py + c * 0.78); ctx.lineTo(px + c * 0.68, py + c * 0.78); ctx.fill(); }
        } else if (ch === 5 && h < 30) {
          // 星の丘：またたく星
          const a = 0.3 + 0.6 * Math.abs(Math.sin(t * 1.3 + h));
          ctx.fillStyle = `rgba(255,250,210,${a})`;
          const sx = px + ((h * 7) % 80) / 100 * c + c * 0.1;
          const sy = py + ((h * 13) % 80) / 100 * c + c * 0.1;
          ctx.beginPath(); ctx.moveTo(sx, sy - c * 0.05); ctx.lineTo(sx + c * 0.015, sy - c * 0.015); ctx.lineTo(sx + c * 0.05, sy); ctx.lineTo(sx + c * 0.015, sy + c * 0.015); ctx.lineTo(sx, sy + c * 0.05); ctx.lineTo(sx - c * 0.015, sy + c * 0.015); ctx.lineTo(sx - c * 0.05, sy); ctx.lineTo(sx - c * 0.015, sy - c * 0.015); ctx.fill();
        }
      }
    }
  }

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function img(e, x, y, size, alpha = 1) {
    if (!e.ok) return;
    ctx.globalAlpha = alpha;
    ctx.drawImage(e.img, x - size / 2, y - size / 2, size, size);
    ctx.globalAlpha = 1;
  }

  function pill(text, x, y, bg, fg = '#fff', size = 0.22) {
    ctx.font = `bold ${Math.round(c * size)}px system-ui, sans-serif`;
    const w = ctx.measureText(text).width + c * 0.16;
    const h = c * size * 1.35;
    ctx.fillStyle = bg;
    rr(x - w / 2, y - h / 2, w, h, h / 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,20,60,.7)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = fg;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 1);
  }

  function outlined(text, x, y, size, fill, stroke = '#241a46') {
    ctx.font = `900 ${Math.round(size)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(3, size * 0.18); ctx.strokeStyle = stroke; ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
  }

  const pos = (x, y) => (y >= H ? [cx(x), oy() + H * c + BOT * c * 0.42] : [cx(x), cy(y)]);
  // 光の端の点：盤の外へ出る線は、盤の縁で止める
  function segPts(g) {
    const x1 = cx(g.x1);
    const y1 = g.y1 >= H ? oy() + H * c + BOT * c * 0.2 : cy(g.y1);
    const tx = cx(g.x2);
    const ty = cy(g.y2);
    // 盤の外へ出る線は、盤の縁（マスの中ほどまで）で止める
    return g.out ? [x1, y1, x1 + (tx - x1) * 0.5, y1 + (ty - y1) * 0.5] : [x1, y1, tx, ty];
  }
  const beamW = (p) => Math.max(2, Math.min(c * 0.2, c * (0.04 + Math.log2(1 + p) * 0.022)));

  function drawBeams(segs, upto = Infinity, frac = 1, alpha = 1) {
    const list = segs.filter((g) => g.step <= upto);
    for (const pass of [0, 1, 2]) {
      for (const g of list) {
        let [x1, y1, x2, y2] = segPts(g);
        if (g.step === upto && frac < 1) { x2 = x1 + (x2 - x1) * frac; y2 = y1 + (y2 - y1) * frac; }
        const col = COLORS[g.c]?.css ?? '#fff';
        const w = beamW(g.p);
        ctx.lineCap = 'round';
        ctx.strokeStyle = pass === 2 ? '#ffffff' : col;
        ctx.globalAlpha = alpha * [0.2, 0.55, 0.9][pass];
        ctx.lineWidth = [w * 3.4, w * 1.6, w * 0.45][pass];
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
    }
    // 色の光には形の印（赤＝三角・緑＝四角・青＝丸）を、2マスに1つ
    for (const g of list) {
      if (g.c === 7 || g.out || g.step % 2 || (g.step === upto && frac < 1)) continue;
      const [x1, y1, x2, y2] = segPts(g);
      glyph(g.c, (x1 + x2) / 2, (y1 + y2) / 2, c * 0.07);
    }
    // 流れる光の粒
    ctx.globalAlpha = alpha;
    for (const g of list) {
      if (g.step === upto && frac < 1) continue;
      const [x1, y1, x2, y2] = segPts(g);
      const k = ((t * 1.6 + g.step * 0.21) % 1);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, beamW(g.p) * 0.5, 0, 6.3); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function glyph(col, x, y, r) {
    const parts = [];
    if (col & 1) parts.push('t');
    if (col & 2) parts.push('s');
    if (col & 4) parts.push('c');
    ctx.lineWidth = Math.max(1.5, r * 0.35); ctx.strokeStyle = '#241a46';
    parts.forEach((p, i) => {
      const px = x + (i - (parts.length - 1) / 2) * r * 2.3;
      ctx.fillStyle = p === 't' ? '#ff5a6e' : p === 's' ? '#5ee07a' : '#5aa8ff';
      ctx.beginPath();
      if (p === 't') { ctx.moveTo(px, y - r); ctx.lineTo(px + r, y + r * 0.8); ctx.lineTo(px - r, y + r * 0.8); ctx.closePath(); }
      else if (p === 's') ctx.rect(px - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6);
      else ctx.arc(px, y, r * 0.9, 0, 6.3);
      ctx.fill(); ctx.stroke();
    });
  }

  function drawPieces(s, hideId = null) {
    for (const p of s.pieces) {
      if (p.id === hideId) continue;
      const [x, y] = pos(p.x, p.y);
      const size = p.kind === 'lantern' ? c * 1.0 : c * 0.98;
      if (p.kind === 'lantern') {
        const gl = ctx.createRadialGradient(x, y - c * 0.1, 2, x, y - c * 0.1, c * 0.8);
        gl.addColorStop(0, `rgba(255,230,150,${0.55 + 0.15 * Math.sin(t * 3 + p.x)})`); gl.addColorStop(1, 'rgba(255,200,100,0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y - c * 0.1, c * 0.8, 0, 6.3); ctx.fill();
      }
      img(pieceSpr(p.kind, p.rot), x, y, size);
      if (p.kind === 'seed') pill(`＋${seedBonus(p)}`, x + c * 0.28, y - c * 0.32, '#4fae4a');
      if (p.kind === 'lantern') pill(num(lightPower(s)), x + c * 0.32, y - c * 0.3, '#ff9a3a');
      if (p.t === s.turnId && !s.prep && PIECES[p.kind].rots > 1) {
        ctx.strokeStyle = `rgba(255,255,255,${0.5 + 0.4 * Math.sin(t * 5)})`; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
        ctx.strokeRect(x - c * 0.46, y - c * 0.46, c * 0.92, c * 0.92); ctx.setLineDash([]);
      }
    }
  }

  function shadowXY(sh, moveAnim) {
    if (moveAnim) {
      const f = moveAnim.from.get(sh.id);
      if (f) {
        const k = Math.min(1, moveAnim.k);
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        return [cx(f.x) + (cx(sh.x) - cx(f.x)) * e, cy(f.y) + (cy(sh.y) - cy(f.y)) * e, 1];
      }
      return [cx(sh.x), cy(sh.y), Math.min(1, moveAnim.k * 1.6)];
    }
    return [cx(sh.x), cy(sh.y), 1];
  }

  function drawShadow(sh, x, y, scale = 1, alpha = 1) {
    const def = SHADOWS[sh.kind];
    const blink = ((t + sh.id * 0.73) % 4.2) < 0.14;
    const bob = Math.sin(t * 2.4 + sh.id) * c * 0.035;
    const size = c * (def.boss ? 1.32 : 1.02) * scale;
    if (def.boss && scale === 1) {
      const g = ctx.createRadialGradient(x, y, c * 0.2, x, y, c * 0.85);
      const col = COLORS[shellOf(sh)]?.css ?? '#ff9ad5';
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.6, col + '55'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.globalAlpha = alpha * (0.6 + 0.3 * Math.sin(t * 3));
      ctx.beginPath(); ctx.arc(x, y, c * 0.85, 0, 6.3); ctx.fill(); ctx.globalAlpha = 1;
    }
    img(shadowSpr(sh.kind, shellOf(sh), sh.rot ?? 0, blink), x, y + bob - (def.boss ? c * 0.08 : 0), size, alpha);
  }

  function drawShadows(s, sum, moveAnim, popped) {
    for (const sh of s.shadows) {
      if (popped?.has(sh.id)) continue;
      const [x, y, a] = shadowXY(sh, moveAnim);
      drawShadow(sh, x, y, 1, a);
      const under = !moveAnim && s.pieces.find((p) => p.x === sh.x && p.y === sh.y);
      if (under) {
        ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.strokeStyle = '#241a46'; ctx.lineWidth = 1.5;
        rr(x - c * 0.5, y + c * 0.08, c * 0.36, c * 0.36, c * 0.08); ctx.fill(); ctx.stroke();
        img(pieceSpr(under.kind, under.rot), x - c * 0.32, y + c * 0.26, c * 0.34);
      }
      // 主の次の殻の色
      const def0 = SHADOWS[sh.kind];
      if (def0.shellCycle && !moveAnim) {
        const nx = def0.shellCycle[((sh.cyc ?? 0) + 1) % def0.shellCycle.length];
        ctx.fillStyle = 'rgba(40,26,84,.85)';
        // 体力の札の右に（上は当たる数字と重なる）
        const bx = x + c * 0.3;
        const by = y + c * 0.24;
        rr(bx, by, c * 0.56, c * 0.34, c * 0.1); ctx.fill();
        ctx.font = `bold ${Math.max(12, Math.round(c * 0.21))}px system-ui, sans-serif`; ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText('次', bx + c * 0.04, by + c * 0.18);
        if (nx === 7) { ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(bx + c * 0.4, by + c * 0.17, c * 0.09, 0, 6.3); ctx.fill(); }
        else glyph(nx, bx + c * 0.4, by + c * 0.17, c * 0.075);
      }
      const def = SHADOWS[sh.kind];
      // 体力
      const hs = sum?.get(sh.id);
      const left = hs && !hs.blocked ? Math.max(0, sh.hp - hs.dmg) : sh.hp;
      const label = def.mirror ? `ひび ${sh.max - sh.hp}/${sh.max}` : num(sh.hp);
      pill(label, x, y + c * 0.4, def.boss ? '#b0306a' : '#3b2f78', '#fff', 0.2);
      if (!moveAnim && hs) {
        if (hs.blocked) {
          // 効かない：盾の印
          ctx.fillStyle = 'rgba(40,30,70,.85)';
          ctx.beginPath(); ctx.arc(x + c * 0.3, y - c * 0.3, c * 0.17, 0, 6.3); ctx.fill();
          ctx.strokeStyle = '#ff8a8a'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(x + c * 0.22, y - c * 0.38); ctx.lineTo(x + c * 0.38, y - c * 0.22); ctx.moveTo(x + c * 0.38, y - c * 0.38); ctx.lineTo(x + c * 0.22, y - c * 0.22); ctx.stroke();
        } else if (hs.killed) {
          const r = c * (0.42 + 0.04 * Math.sin(t * 8));
          ctx.strokeStyle = '#ffe680'; ctx.lineWidth = 3;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) { const a2 = k * Math.PI / 4 + t; ctx.moveTo(x + Math.cos(a2) * r * 0.75, y + Math.sin(a2) * r * 0.75); ctx.lineTo(x + Math.cos(a2) * r, y + Math.sin(a2) * r); }
          ctx.stroke();
          outlined(def.mirror ? 'パリン' : `−${num(hs.dmg)}`, x, y - c * 0.36, c * 0.3, '#ffe680');
        } else if (hs.dmg > 0) {
          outlined(def.mirror ? `ひび＋${hs.cracks}` : `−${num(hs.dmg)}`, x, y - c * 0.36, c * 0.27, '#ffffff');
          if (!def.mirror) {
            const f = left / sh.max;
            ctx.fillStyle = '#241a46'; ctx.fillRect(x - c * 0.3, y + c * 0.25, c * 0.6, c * 0.06);
            ctx.fillStyle = '#ff8aa8'; ctx.fillRect(x - c * 0.3, y + c * 0.25, c * 0.6 * f, c * 0.06);
          }
        }
      }
    }
  }

  function arrow(x1, y1, x2, y2, col, w = 3) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(a) * 6, y2 - Math.sin(a) * 6); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - Math.cos(a - 0.5) * c * 0.16, y2 - Math.sin(a - 0.5) * c * 0.16);
    ctx.lineTo(x2 - Math.cos(a + 0.5) * c * 0.16, y2 - Math.sin(a + 0.5) * c * 0.16);
    ctx.closePath(); ctx.fill();
  }

  function drawTelegraph(s, moves, sum) {
    for (const sh of s.shadows) {
      const hs = sum?.get(sh.id);
      if (hs?.killed) continue;
      const m = moves.get(sh.id);
      if (!m) continue;
      const x = cx(sh.x);
      const y = cy(sh.y);
      if (m.garden) {
        const pulse = 0.6 + 0.4 * Math.sin(t * 6);
        arrow(x, y + c * 0.48, x, oy() + H * c + c * 0.32, `rgba(255,70,90,${pulse})`, 4);
        ctx.fillStyle = `rgba(255,70,90,${0.25 * pulse})`;
        ctx.fillRect(ox() + sh.x * c, oy() + H * c, c, BOT * c);
        outlined(SHADOWS[sh.kind].boss ? '負け' : `−${SHADOWS[sh.kind].weight}♥`, x + c * 0.28, oy() + H * c + c * 0.62, c * 0.26, '#ff7a8a');
      } else if (m.x != null) {
        arrow(x + (cx(m.x) - x) * 0.32, y + (cy(m.y) - y) * 0.32 + c * 0.1, cx(m.x), cy(m.y) - c * 0.12, 'rgba(255,255,255,.75)');
        if (s.pieces.some((p) => p.kind === 'puddle' && p.x === m.x && p.y === m.y)) outlined('止まる', cx(m.x), cy(m.y) + c * 0.3, c * 0.2, '#7fd0ff');
      } else if (m.stay === 'rest') outlined('zz', x + c * 0.36, y - c * 0.34, c * 0.22, '#c9d4ff');
      else if (m.stay === 'stuck') outlined('〜', x + c * 0.36, y - c * 0.34, c * 0.24, '#7fd0ff');
    }
  }

  function drawSpawns(s, moves, sum) {
    // 照らして動いた後も上の段に影が残る列は、出てくるのが1手番遅れる（薄く出す）
    const top = new Set();
    for (const sh of s.shadows) {
      if (sum?.get(sh.id)?.killed) continue;
      const m = moves?.get(sh.id);
      const y = m?.x != null ? m.y : m?.garden ? -9 : sh.y;
      const x = m?.x != null ? m.x : sh.x;
      if (y === 0) top.add(x);
    }
    for (const o of s.queue[0] ?? []) {
      const x = cx(o.x);
      const y = TOP * c * 0.46;
      const wait = top.has(o.x);
      drawShadow({ kind: o.kind, id: o.x + 900, hp: 1, max: 1, rot: 0, cyc: 0 }, x, y, 0.55, wait ? 0.35 : 0.85);
      if (wait) outlined('待つ', x, y + c * 0.2, c * 0.17, '#e6dcff');
      else arrow(x, y + c * 0.18, x, TOP * c + c * 0.1, 'rgba(255,255,255,.8)', 2.5);
    }
  }

  function drawHover(v) {
    if (!v.hover || v.hover.y < 0) return;
    const { x, y } = v.hover;
    const yy = y >= H ? oy() + H * c : oy() + y * c;
    const hh = y >= H ? BOT * c : c;
    ctx.strokeStyle = v.ghost?.ok === false ? 'rgba(255,90,110,.9)' : 'rgba(255,255,255,.9)';
    ctx.lineWidth = 3;
    rr(ox() + x * c + 2, yy + 2, c - 4, hh - 4, c * 0.12);
    ctx.stroke();
    if (v.ghost?.ok) {
      const [gx, gy] = pos(x, y);
      img(pieceSpr(v.ghost.kind, v.ghost.rot), gx, gy, c * 0.98, 0.7 + 0.2 * Math.sin(t * 6));
    }
  }

  // ---- 演出 ----
  function burst(x, y, col, n = 12, sp = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.6 + Math.random()) * c * 2.2 * sp;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - c, life: 0.5 + Math.random() * 0.4, age: 0, col, r: c * (0.03 + Math.random() * 0.05) });
    }
  }
  function floatText(text, x, y, col, size = 0.34) { floats.push({ text, x, y, col, size, age: 0, life: 1.0 }); }

  function step(dt) {
    for (const p of parts) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += c * 6 * dt; p.vx *= 0.96; }
    for (let i = parts.length - 1; i >= 0; i--) if (parts[i].age > parts[i].life) parts.splice(i, 1);
    for (const f of floats) { f.age += dt; f.y -= c * 0.7 * dt; }
    for (let i = floats.length - 1; i >= 0; i--) if (floats[i].age > floats[i].life) floats.splice(i, 1);
  }

  let banner = null;
  function showBanner(text, sub, col = '#ffe680', ms = 1500) { banner = { text, sub, col, t0: performance.now(), ms }; }
  function drawBanner(now) {
    if (!banner) return;
    const k = (now - banner.t0) / banner.ms;
    if (k >= 1) { banner = null; return; }
    const a = k < 0.15 ? k / 0.15 : k > 0.8 ? (1 - k) / 0.2 : 1;
    const w = canvas.width / dpr;
    const y = oy() + H * c * 0.42;
    ctx.globalAlpha = a * 0.85;
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(60,36,120,0)'); g.addColorStop(0.2, 'rgba(60,36,120,.9)'); g.addColorStop(0.8, 'rgba(60,36,120,.9)'); g.addColorStop(1, 'rgba(60,36,120,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y - c * 0.62, w, c * 1.24);
    ctx.globalAlpha = a;
    outlined(banner.text, w / 2 + (1 - Math.min(1, k * 6)) * c, y - c * 0.12, c * 0.52, banner.col);
    if (banner.sub) outlined(banner.sub, w / 2, y + c * 0.34, c * 0.24, '#ffffff');
    ctx.globalAlpha = 1;
  }

  function drawFx() {
    for (const p of parts) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.3); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of floats) {
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, f.age - 0.5) / 0.5);
      const pop = 1 + Math.max(0, 0.25 - f.age) * 2;
      outlined(f.text, f.x, f.y, c * f.size * pop, f.col);
    }
    ctx.globalAlpha = 1;
  }

  // 照らす：光を1マスずつ伸ばし、当たった所で数字と粒
  function playFire(s, r, speed, done) {
    const stepMs = 55 / speed;
    anim = { type: 'fire', s, r, t0: performance.now(), stepMs, done, shown: new Set(), popped: new Set(), sum: hitSummary(r) };
  }
  // 動く：影が予告の所へ
  function playMove(from, s, speed, done) {
    anim = { type: 'move', from, s, t0: performance.now(), dur: 300 / speed, done };
  }

  function draw(now) {
    const dt = Math.min(0.05, (now - (draw.last ?? now)) / 1000);
    draw.last = now;
    t += dt;
    step(dt);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!view) return;
    drawGround();
    if (anim?.type === 'fire') {
      const a = anim;
      const el = now - a.t0;
      const cur = el / a.stepMs;
      const upto = Math.floor(cur) + 1;
      drawBeams(a.r.segs, upto, cur % 1);
      drawPieces(a.s);
      for (const h of a.r.hits) {
        if (h.step > upto - 1 || a.shown.has(h)) continue;
        a.shown.add(h);
        const x = cx(h.x);
        const y = cy(h.y);
        if (h.merge != null) { burst(x, y, h.rainbow ? '#ffffff' : COLORS[h.c].css, 18, 0.8); if (h.rainbow) floatText(`×2 ${num(h.p)}`, x, y - c * 0.3, '#ffffff'); cb.sound('merge'); continue; }
        if (h.blocked) { floatText('効かない', x, y - c * 0.2, '#ffb0b0', 0.24); cb.sound('block'); continue; }
        if (h.crack) { burst(x, y, '#e6f4ff', 8); floatText(h.killed ? 'パリン' : 'ひび', x, y - c * 0.3, '#e6f4ff', 0.28); }
        else floatText(`−${num(h.dmg)}`, x + (Math.random() - 0.5) * c * 0.2, y - c * 0.3, h.killed ? '#ffe680' : '#ffffff', h.dmg >= 100 ? 0.46 : 0.34);
        if (h.killed) { a.popped.add(h.sid); burst(x, y, COLORS[h.c]?.css ?? '#fff', 22, 1.1); burst(x, y, '#c9b8ff', 10, 0.7); cb.sound('kill', h.dmg); }
        else cb.sound('hit', h.dmg);
      }
      drawShadows({ ...a.s, shadows: a.s.shadows }, null, null, a.popped);
      for (const h of a.r.hits) {
        if (h.sid == null || h.step > upto - 1 || a.popped.has(h.sid)) continue;
        const k = (cur - h.step) / 4;
        if (k > 1) continue;
        ctx.globalAlpha = 0.55 * (1 - k);
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(cx(h.x), cy(h.y), c * 0.4, 0, 6.3); ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (cur > a.r.steps + 4) { const d = a.done; anim = null; d(); }
    } else if (anim?.type === 'move') {
      const a = anim;
      const k = (now - a.t0) / a.dur;
      drawPieces(a.s);
      drawShadows(a.s, null, { from: a.from, k });
      if (k >= 1) { const d = a.done; anim = null; d(); }
    } else {
      const v = view;
      drawBeams(v.pv.r.segs);
      drawPieces(v.ps, drag?.moved ? drag.id : null);
      drawTelegraph(v.ps, v.pv.moves, v.sum);
      drawShadows(v.ps, v.sum);
      drawSpawns(v.ps, v.pv.moves, v.sum);
      drawHover(v);
      if (drag?.moved && drag.id != null) {
        const p = v.s.pieces.find((q) => q.id === drag.id);
        const r = canvas.getBoundingClientRect();
        if (p) img(pieceSpr(p.kind, p.rot), drag.px - r.left, drag.py - r.top, c, 0.85);
      }
    }
    drawFx();
    drawBanner(now);
  }

  return {
    fit,
    set(v) { view = v; },
    draw,
    playFire,
    playMove,
    busy: () => !!anim,
    cellCenter: (x, y) => { const r = canvas.getBoundingClientRect(); const [px, py] = pos(x, y); return [r.left + px, r.top + py]; },
    gardenBurst(xs) { for (const x of xs) { burst(cx(x), oy() + H * c + c * 0.4, '#ff6f91', 16); floatText('−♥', cx(x), oy() + H * c + c * 0.2, '#ff7a8a', 0.4); } },
    showBanner,
    celebrate() { const w = canvas.width / dpr; for (let i = 0; i < 6; i++) burst(w * (0.15 + i * 0.14), oy() + H * c * 0.4, ['#ffe680', '#ff9ad5', '#8affc1', '#5aa8ff', '#fff', '#c77dff'][i], 18, 1.2); },
    spawnBurst(s) { for (const sh of s.shadows) if (sh.y === 0) burst(cx(sh.x), cy(0), '#b8a8ff', 6, 0.5); },
    cellAt,
  };
}
