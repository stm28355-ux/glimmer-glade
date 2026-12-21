// 通しのボット。心臓部と同じ関数で、最後の章まで遊ぶ。
// 型：human（人に近い：1手ずつよい手、少しぶれる）・clever（工夫：2手を組で探す、動かすも使う）
//     power（強める一辺倒：レンズ・金の鏡・油だけ）・split（分ける一辺倒：ハーフミラー・プリズム・灯りだけ）
// 章ごとの「人がすること」（使った道具・選んだ物）を数え、単調さの物差しに渡せる形で返す。
import * as G from './game.js';
import { shellOf, trace, MIRROR } from './beam.js';
import { DX, DY } from './rules.js';
import { rand } from './rng.js';
import { PIECES, UPGRADES, SHADOWS, CHAPTERS, W, H } from './rules.js';

export const BOTS = {
  human: { name: '人に近い', noise: 1, pairs: false, moves: true, prepActs: 6, ban: [] },
  clever: { name: '工夫', noise: 0, pairs: true, moves: true, prepActs: 10, ban: [] },
  power: { name: '強める一辺倒', noise: 0.5, pairs: false, moves: true, prepActs: 6, ban: ['half', 'prism', 'lantern', 'puddle'] },
  split: { name: '分ける一辺倒', noise: 0.5, pairs: false, moves: true, prepActs: 6, ban: ['lens', 'gold', 'merge', 'seed'] },
};

const PRI = {
  human: ['u:hand', 'p:lantern', 'p:lens', 'p:gold', 'p:prism', 'p:merge', 'p:half', 'u:oil', 'p:seed', 'u:wick', 'p:mirror', 'p:puddle', 'u:life'],
  clever: ['p:lantern', 'p:gold', 'p:lens', 'p:merge', 'p:prism', 'u:oil', 'p:half', 'p:mirror', 'p:seed', 'u:wick', 'p:puddle', 'u:life'],
  power: ['p:lens', 'p:gold', 'u:oil', 'p:merge', 'p:seed', 'u:hand', 'p:mirror', 'u:wick', 'u:life'],
  split: ['p:half', 'p:prism', 'p:lantern', 'u:hand', 'p:mirror', 'u:wick', 'p:puddle', 'u:oil', 'u:life'],
};

function rng(seed) {
  let st = seed >>> 0;
  return () => { const [r, n] = rand(st); st = n; return r; };
}

// 盤の良さ：倒す・削る・庭に近い影を減らす
export function evaluate(s) {
  const { r, moves } = G.preview(s);
  const before = new Map(s.shadows.map((t) => [t.id, t]));
  let score = 0;
  for (const t of r.after) {
    const b = before.get(t.id);
    const def = SHADOWS[t.kind];
    const urg = 1 + (t.y / H) * 1.5;
    if (t.hp <= 0) { score += (8 + def.weight * 12) * urg; continue; }
    score += ((b.hp - t.hp) / t.max) * (4 + def.weight * 6) * urg;
    const m = moves.get(t.id);
    if (m?.garden) score -= def.weight * 80;
    else {
      const y = m?.y ?? t.y;
      score -= def.weight * Math.pow(y / H, 3) * 20 * (t.hp / t.max);
    }
  }
  score += r.lit.size * 0.5;
  // 殻の色の光が盤にあれば少し良い（合わせる形を1手ずつ組めるように）
  const shells = new Set(r.after.filter((t) => t.hp > 0).map((t) => shellOf(t)).filter((c) => c && c !== 7));
  if (shells.size) {
    const have = new Set(r.segs.map((g) => g.c));
    for (const c of shells) if (have.has(c)) score += 3;
  }
  for (const h of r.hits) if (h.merge != null) score += 1;
  return score;
}

function candidates(s, opt) {
  const out = [];
  // 盤の全部のマス（道具のないマス）。光の今の道だけでは、鏡の先のマスが探せない
  const path = new Set();
  for (let c = 0; c < W * H; c++) path.add(c);
  const { moves } = G.preview(s);
  const next = new Set();
  for (const m of moves.values()) if (m.x != null) next.add(m.y * W + m.x);
  for (const kind of Object.keys(s.hand)) {
    if (opt.ban.includes(kind)) continue;
    const def = PIECES[kind];
    if (def.where === 'edge') {
      for (let x = 0; x < W; x++) if (G.canPlace(s, kind, x, H)) out.push({ t: 'place', kind, x, y: H, rot: 0 });
      continue;
    }
    const cells = kind === 'puddle' ? next : path;
    for (const c of cells) {
      const x = c % W;
      const y = Math.floor(c / W);
      if (!G.canPlace(s, kind, x, y)) continue;
      for (let rot = 0; rot < def.rots; rot++) out.push({ t: 'place', kind, x, y, rot });
    }
  }
  for (const p of s.pieces) if (PIECES[p.kind].rots > 1 && G.canRotate(s, p.id)) out.push({ t: 'rot', id: p.id, kind: p.kind });
  out.push(...factories(s));
  if (opt.moves) {
    for (const p of s.pieces) {
      if (p.kind === 'lantern') {
        for (let x = 0; x < W; x++) if (G.canMove(s, p.id, x, H)) out.push({ t: 'move', id: p.id, kind: p.kind, x, y: H });
        continue;
      }
      for (const c of path) {
        const x = c % W;
        const y = Math.floor(c / W);
        if (G.canMove(s, p.id, x, y)) out.push({ t: 'move', id: p.id, kind: p.kind, x, y });
      }
    }
  }
  return out;
}

// 2×2 の色づくり：白い光が向き d でプリズムに入ると、赤はまっすぐ・緑は左・青は右。
// 紫（赤＋青）：赤の先の鏡で右へ、青の先の鏡で d へ、出会うマスに合わせ石。黄（赤＋緑）は左右を逆に。
function factories(s) {
  const need = new Set(s.shadows.map((t) => shellOf(t)).filter((c) => c === 3 || c === 5));
  if (!need.size || !(s.hand.prism > 0) || !(s.hand.mirror >= 2) || !(s.hand.merge > 0)) return [];
  if (!s.prep && s.hands - s.acts < 4) return [];
  const r = trace(s);
  const seen = new Set();
  const out = [];
  const rotFor = (din, dout) => (MIRROR[0][din] === dout ? 0 : MIRROR[1][din] === dout ? 1 : -1);
  for (const g of r.segs) {
    if (g.out || g.c !== 7) continue;
    const d = g.x2 > g.x1 ? 1 : g.x2 < g.x1 ? 3 : g.y2 > g.y1 ? 2 : 0;
    const k = `${g.x2},${g.y2},${d}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const P = [g.x2, g.y2];
    for (const [col, side] of [[5, (d + 1) % 4], [3, (d + 3) % 4]]) {
      if (!need.has(col)) continue;
      const A = [P[0] + DX[d], P[1] + DY[d]];
      const S = [P[0] + DX[side], P[1] + DY[side]];
      const M = [A[0] + DX[side], A[1] + DY[side]];
      const r1 = rotFor(d, side);
      const r2 = rotFor(side, d);
      for (let o = 0; o < 4; o++) out.push({ t: 'macro', kind: 'merge', steps: [['prism', P, 0], ['mirror', A, r1], ['mirror', S, r2], ['merge', M, o]] });
    }
  }
  return out;
}

function apply(s, a) {
  if (a.t === 'macro') {
    let n = s;
    for (const [k, [x, y], rot] of a.steps) {
      const m = G.place(n, k, x, y, rot);
      if (m === n) return s;
      n = m;
    }
    return n;
  }
  if (a.t === 'place') return G.place(s, a.kind, a.x, a.y, a.rot);
  if (a.t === 'rot') return G.rotate(s, a.id);
  return G.move(s, a.id, a.x, a.y);
}

function bestStep(s, opt, r01, base) {
  let best = null;
  let bestScore = base + 0.5;
  let bestA = null;
  const scored = [];
  for (const a of candidates(s, opt)) {
    const n = apply(s, a);
    if (n === s) continue;
    let sc = evaluate(n);
    if (opt.noise) sc += (r01() - 0.5) * opt.noise * 10;
    scored.push([sc, a, n]);
    if (sc > bestScore) { bestScore = sc; best = n; bestA = a; }
  }
  return { best, bestA, bestScore, scored };
}

// 1手番を遊ぶ。使った道具の名前を log に足す
export function playTurn(s, opt, r01, log) {
  let cur = s;
  const max = s.prep ? opt.prepActs : s.hands;
  if (opt.pairs && !s.prep && max >= 2) {
    // 1手目の上位から、2手目までを組で探す
    const base = evaluate(cur);
    const { scored } = bestStep(cur, opt, r01, -Infinity);
    scored.sort((a, b) => b[0] - a[0]);
    let best = { sc: base, seq: [] };
    for (const [, a1, n1] of scored.slice(0, 4)) {
      let n = n1;
      const seq = [a1];
      for (let i = 1; i < max; i++) {
        const st = bestStep(n, opt, r01, evaluate(n));
        if (!st.best) break;
        n = st.best;
        seq.push(st.bestA);
      }
      const sc = evaluate(n);
      if (sc > best.sc + 0.5) best = { sc, seq, n };
    }
    if (best.n) { for (const a of best.seq) { if (a.t === 'macro') for (const [k] of a.steps) log({ kind: k }); else log(a); } return best.n; }
    return cur;
  }
  for (let i = 0; i < max + 4; i++) {
    if (cur.prep ? i >= max : cur.acts >= cur.hands) break;
    const { best, bestA } = bestStep(cur, opt, r01, evaluate(cur));
    if (!best) break;
    cur = best;
    if (bestA.t === 'macro') for (const [k] of bestA.steps) log({ kind: k }); else log(bestA);
  }
  return cur;
}

export function draftPick(s, kind) {
  const pri = PRI[kind];
  if (kind !== 'power' && kind !== 'split' && s.hearts <= 2) {
    const i = s.offers.indexOf('u:life');
    if (i >= 0) return { i, rank: -1 };
  }
  let bestI = 0;
  let bestR = Infinity;
  s.offers.forEach((o, i) => {
    const r = pri.indexOf(o);
    const rank = r < 0 ? 99 : r;
    if (rank < bestR) { bestR = rank; bestI = i; }
  });
  return { i: bestI, rank: bestR };
}

const nameOf = (o) => { const [t, k] = o.split(':'); return t === 'p' ? PIECES[k].name : UPGRADES[k].name; };

export function playThrough(seed = 1, kind = 'human', { maxRetries = 3, maxTurns = 3000, fromCh = 1, onlyCh = false } = {}) {
  const opt = BOTS[kind];
  const r01 = rng(seed * 31 + kind.length * 7);
  let s = fromCh > 1 ? G.jumpTo(seed, fromCh, 1) : G.newGame(seed);
  const segs = CHAPTERS.map((c) => ({ name: `${c.id}章 ${c.name}`, turns: 0, actions: {}, picks: {}, kills: {}, waves: [] }));
  let retries = 0;
  let turns = 0;
  let waveTurns = 0;
  let waveHurt = 0;
  while (s.phase !== 'won' && turns < maxTurns) {
    if (onlyCh && s.ch > fromCh) break;
    if (s.intro) s = G.ackIntro(s);
    const seg = segs[s.ch - 1];
    if (s.phase === 'draft') {
      let pick = draftPick(s, kind);
      if (pick.rank >= 6 && s.rerolls > 0) { s = G.reroll(s); pick = draftPick(s, kind); }
      const o = s.offers[pick.i];
      seg.picks[nameOf(o)] = (seg.picks[nameOf(o)] ?? 0) + 1;
      s = G.choose(s, pick.i);
      continue;
    }
    if (s.phase === 'lost') {
      seg.waves.push({ wave: s.wave, turns: waveTurns, lost: true });
      waveTurns = 0; waveHurt = 0;
      if (retries >= maxRetries) break;
      retries++;
      s = G.retryWave(s);
      continue;
    }
    const log = (a) => { const n = PIECES[a.kind]?.name ?? a.kind; seg.actions[n] = (seg.actions[n] ?? 0) + 1; };
    s = playTurn(s, opt, r01, log);
    // 倒し方（光が通った道具の組）を数える：単調さの物差しに使う
    for (const h of trace(s).hits) if (h.killed) { const k = `倒す:${h.via ? h.via.split('+').map((v) => PIECES[v]?.name ?? '鏡影').join('+') : 'まっすぐ'}`; seg.kills[k] = (seg.kills[k] ?? 0) + 1; }
    const w = s.wave;
    const hb = s.hearts;
    s = G.fire(s);
    turns++;
    seg.turns++;
    waveTurns++;
    waveHurt += Math.max(0, hb - s.hearts);
    if (s.phase === 'draft' || s.phase === 'won') { seg.waves.push({ wave: w, turns: waveTurns, hurt: waveHurt }); waveTurns = 0; waveHurt = 0; }
  }
  return { done: s.phase === 'won' || (onlyCh && s.ch > fromCh), reached: { ch: s.ch, wave: s.wave }, hearts: s.hearts, retries, turns, segs, stats: s.stats, final: s };
}
