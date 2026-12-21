// 心臓部：決まりは純粋な関数。state を書き換えず、新しい state を返す。乱数は種から（rng.js）。
// 画面・ボット・テストが、同じ関数を使う。数は rules.js の表に1回だけ書く。
import { rand } from './rng.js';
import { W, H, START, PIECES, UPGRADES, SHADOWS, CHAPTERS, WAVES_PER_CHAPTER, WAVE_SHAPE } from './rules.js';
import { trace, seedBonus } from './beam.js';
import { LIGHT } from './rules.js';

export const SAVE_VERSION = 1;
export { W, H, PIECES, UPGRADES, SHADOWS, CHAPTERS, WAVES_PER_CHAPTER };

const clone = (o) => JSON.parse(JSON.stringify(o));
// 戻すための写し（写しの中に写しは入れない）
function snap(s) {
  const { waveStart, turnStart, ...rest } = s;
  return clone(rest);
}

// ---- 種から決まる小さな乱数 ----
function rng(seed) {
  let st = seed >>> 0;
  return () => { const [r, n] = rand(st); st = n; return r; };
}
const pickW = (r, table) => {
  const ent = Object.entries(table).filter(([, w]) => w > 0);
  let x = r() * ent.reduce((a, [, w]) => a + w, 0);
  for (const [k, w] of ent) { x -= w; if (x < 0) return k; }
  return ent[ent.length - 1][0];
};

export const chapter = (s) => CHAPTERS[s.ch - 1];
export const isBossWave = (s) => s.wave === WAVES_PER_CHAPTER;
export const lanterns = (s) => s.pieces.filter((p) => p.kind === 'lantern');
export const pieceAt = (s, x, y) => s.pieces.find((p) => p.x === x && p.y === y);
export const shadowAt = (s, x, y) => s.shadows.find((t) => t.x === x && t.y === y && t.hp > 0);
export const handCount = (s) => Object.values(s.hand).reduce((a, n) => a + n, 0);

// ---- 波を作る（種と章と波だけで決まる。遊び方では変わらない）----
export function genWave(seed, ch, wave) {
  const r = rng(seed * 7919 + ch * 131 + wave * 17);
  const c = CHAPTERS[ch - 1];
  const shape = (c.shape ?? WAVE_SHAPE)[wave - 1];
  const fresh = Object.keys(SHADOWS).filter((k) => SHADOWS[k].open === ch);
  const queue = [];
  for (let t = 0; t < shape.spawnTurns; t++) {
    const n = shape.per[0] + Math.floor(r() * (shape.per[1] - shape.per[0] + 1));
    const cols = [...Array(W).keys()];
    const list = [];
    for (let i = 0; i < n; i++) {
      const x = cols.splice(Math.floor(r() * cols.length), 1)[0];
      // 章の1つ目の波は、新しい影を早めに見せる
      let kind = wave === 1 && t < fresh.length && i === 0 ? fresh[t] : pickW(r, c.roster);
      list.push({ x, kind });
    }
    queue.push(list);
  }
  if (wave === WAVES_PER_CHAPTER) {
    queue[0] = queue[0].filter((o) => o.x !== 3);
    queue[0].unshift({ x: 3, kind: c.boss });
  }
  return queue;
}

function makeShadow(s, o) {
  const def = SHADOWS[o.kind];
  // 主の体力は表の値そのまま（章の倍率を掛けない）
  const hp = def.mirror || def.boss ? def.hp : Math.round(def.hp * chapter(s).hp);
  return { id: s.uid++, kind: o.kind, x: o.x, y: 0, hp, max: hp, rot: 0, stuck: 0, tick: 0, wob: o.x < W / 2 ? 1 : -1, cyc: 0 };
}

function spawnNext(s) {
  if (!s.queue.length) return;
  const list = s.queue.shift();
  const carry = [];
  for (const o of list) {
    if (shadowAt(s, o.x, 0)) carry.push(o);
    else s.shadows.push(makeShadow(s, o));
  }
  if (carry.length) {
    if (s.queue.length) s.queue[0] = [...carry, ...s.queue[0]];
    else s.queue.push(carry);
  }
}

function startWave(s) {
  s.queue = genWave(s.seed, s.ch, s.wave);
  s.shadows = [];
  spawnNext(s);
  s.turn = 0;
  s.prep = true;
  s.acts = 0;
  s.phase = 'play';
  s.offers = null;
  s.waveStart = snap(s);
  s.turnStart = snap(s);
}

export function newGame(seed = 1) {
  const s = {
    v: SAVE_VERSION,
    seed,
    ch: 1,
    wave: 1,
    turn: 0,
    turnId: 1,
    phase: 'play',
    prep: true,
    hearts: START.hearts,
    hands: START.hands,
    acts: 0,
    oil: 0,
    wick: 0,
    handUps: 0,
    pieces: START.lanterns.map((x, i) => ({ id: i + 1, kind: 'lantern', x, y: H, rot: 0, t: 0 })),
    hand: { ...START.hand },
    shadows: [],
    queue: [],
    uid: 100,
    offers: null,
    rerolls: 0,
    draftN: 0,
    intro: 1,
    retries: 0,
    stats: { fires: 0, kills: 0, bestBeam: 0, bestTurnKills: 0, waves: 0 },
  };
  startWave(s);
  return s;
}

// ---- 手 ----
export const actsLeft = (s) => (s.prep ? Infinity : s.hands - s.acts);
const fresh = (s, pc) => pc.t === s.turnId;
const canSpend = (s, free) => s.phase === 'play' && (free || s.prep || s.acts < s.hands);
function spend(s, free) { if (!free && !s.prep) s.acts++; }

export function canPlace(s, kind, x, y) {
  if (s.phase !== 'play' || !(s.hand[kind] > 0) || !canSpend(s, false)) return false;
  const def = PIECES[kind];
  if (def.where === 'edge') return y === H && x >= 0 && x < W && !pieceAt(s, x, H);
  return x >= 0 && x < W && y >= 0 && y < H && !pieceAt(s, x, y);
}

export function place(s, kind, x, y, rot = 0) {
  if (!canPlace(s, kind, x, y)) return s;
  const n = clone(s);
  n.hand[kind]--;
  if (!n.hand[kind]) delete n.hand[kind];
  n.pieces.push({ id: n.uid++, kind, x, y, rot: rot % PIECES[kind].rots, t: n.turnId, grow: 0 });
  spend(n, false);
  return n;
}

export function canRotate(s, id) {
  const pc = s.pieces.find((p) => p.id === id);
  return !!pc && PIECES[pc.kind].rots > 1 && canSpend(s, fresh(s, pc));
}
export function rotate(s, id, by = 1) {
  if (!canRotate(s, id)) return s;
  const n = clone(s);
  const pc = n.pieces.find((p) => p.id === id);
  const rots = PIECES[pc.kind].rots;
  pc.rot = (pc.rot + by + rots * 4) % rots;
  spend(n, fresh(s, pc));
  return n;
}

export function canMove(s, id, x, y) {
  const pc = s.pieces.find((p) => p.id === id);
  if (!pc || !canSpend(s, fresh(s, pc))) return false;
  if (pc.x === x && pc.y === y) return false;
  if (PIECES[pc.kind].where === 'edge') return y === H && x >= 0 && x < W && !pieceAt(s, x, H);
  return x >= 0 && x < W && y >= 0 && y < H && !pieceAt(s, x, y);
}
export function move(s, id, x, y) {
  if (!canMove(s, id, x, y)) return s;
  const n = clone(s);
  const pc = n.pieces.find((p) => p.id === id);
  spend(n, fresh(s, pc));
  pc.x = x;
  pc.y = y;
  return n;
}

// 盤の道具を手持ちへ戻す（灯りは最後の1つは戻せない）。この手番に置いた物なら、使った手も戻る
export function canTakeBack(s, id) {
  const pc = s.pieces.find((p) => p.id === id);
  if (!pc || s.phase !== 'play') return false;
  if (pc.kind === 'lantern' && lanterns(s).length <= 1) return false;
  return fresh(s, pc) || canSpend(s, false);
}
export function takeBack(s, id) {
  if (!canTakeBack(s, id)) return s;
  const n = clone(s);
  const pc = n.pieces.find((p) => p.id === id);
  n.pieces = n.pieces.filter((p) => p.id !== id);
  n.hand[pc.kind] = (n.hand[pc.kind] ?? 0) + 1;
  if (fresh(s, pc)) { if (!n.prep && n.acts > 0) n.acts--; }
  else spend(n, false);
  return n;
}

export function undoTurn(s) {
  if (!s.turnStart || s.phase !== 'play') return s;
  // 章の案内の印は今のままにする（写しは案内を閉じる前に取ったので）
  return { ...clone(s.turnStart), intro: s.intro, waveStart: s.waveStart, turnStart: s.turnStart };
}
export const turnChanged = (s) => !!s.turnStart && JSON.stringify({ ...snap(s), intro: 0 }) !== JSON.stringify({ ...s.turnStart, intro: 0 });

// ---- 影の動き（予告と同じ計算）----
// 戻り値：影の id → { x, y } | { garden: true } | { stay: 'stuck'|'rest'|'blocked' }
export function planMoves(shadows) {
  const alive = shadows.filter((t) => t.hp > 0);
  const occ = new Set(alive.map((t) => t.y * W + t.x));
  const out = new Map();
  const order = [...alive].sort((a, b) => b.y - a.y || a.id - b.id);
  for (const t of order) {
    const def = SHADOWS[t.kind];
    if (t.stuck > 0) { out.set(t.id, { stay: 'stuck' }); continue; }
    if (def.move === 'slow' && t.tick % 2 === 1) { out.set(t.id, { stay: 'rest' }); continue; }
    let cands;
    if (def.move === 'down2') cands = [[t.x, t.y + 2], [t.x, t.y + 1]];
    else if (def.move === 'wobble') {
      let dx = t.wob;
      if (t.x + dx < 0 || t.x + dx >= W) dx = -dx;
      cands = [[t.x + dx, t.y + 1], [t.x, t.y + 1]];
    } else cands = [[t.x, t.y + 1]];
    let done = false;
    for (const [x, y] of cands) {
      if (y >= H) { out.set(t.id, { garden: true }); occ.delete(t.y * W + t.x); done = true; break; }
      if (!occ.has(y * W + x)) { out.set(t.id, { x, y }); occ.delete(t.y * W + t.x); occ.add(y * W + x); done = true; break; }
    }
    if (!done) out.set(t.id, { stay: 'blocked' });
  }
  return out;
}

// 照らした後の影の様子（予告に使う）
export function preview(s) {
  const r = trace(s);
  const moves = planMoves(r.after);
  return { r, moves };
}

// ---- 照らす ----
export function fire(s) {
  if (s.phase !== 'play') return s;
  const r = trace(s);
  const n = clone(s);
  delete n.waveStart; delete n.turnStart;
  n.shadows = r.after.filter((t) => t.hp > 0);
  for (const p of n.pieces) if (r.lit.has(p.id) && p.kind === 'seed' && seedBonus(p) < LIGHT.seedMax) p.grow = (p.grow ?? 0) + 1;
  n.stats.fires++;
  n.stats.kills += r.killed;
  n.stats.bestBeam = Math.max(n.stats.bestBeam, ...r.rootDmg, 0);
  n.stats.bestTurnKills = Math.max(n.stats.bestTurnKills, r.killed);
  n.last = { killed: r.killed, beam: Math.max(0, ...r.rootDmg), garden: 0 };

  const isCleared = () => !n.shadows.length && !n.queue.some((l) => l.length);
  const clear = () => {
    n.stats.waves++;
    n.waveStart = s.waveStart;
    if (n.ch === CHAPTERS.length && n.wave === WAVES_PER_CHAPTER) { n.phase = 'won'; return n; }
    n.phase = 'draft';
    n.rerolls = 1;
    n.offers = genOffers(n);
    return n;
  };
  if (isCleared()) return clear();

  // 影が動く
  const moves = planMoves(n.shadows);
  let hurt = 0;
  let bossIn = false;
  const keep = [];
  for (const t of n.shadows) {
    const m = moves.get(t.id);
    const def = SHADOWS[t.kind];
    if (m?.garden) { hurt += def.weight; if (def.boss) bossIn = true; continue; }
    if (m && m.x != null) {
      if (def.move === 'wobble' && m.x !== t.x) t.wob = m.x - t.x;
      if (def.move === 'wobble') t.wob = -t.wob;
      t.x = m.x; t.y = m.y;
      const pc = pieceAt(n, t.x, t.y);
      if (pc?.kind === 'puddle') t.stuck = 1;
    } else if (m?.stay === 'stuck') t.stuck = 0;
    // 水たまりで止まった手番は「休む手番」に数えない（2手番に1マスの影にも効くように）
    if (m?.stay !== 'stuck') t.tick++;
    t.cyc = (t.cyc ?? 0) + 1;
    if (def.mirror) t.rot = 1 - (t.rot ?? 0);
    keep.push(t);
  }
  n.shadows = keep;
  n.hearts -= hurt;
  n.last.garden = hurt;
  spawnNext(n);
  // 主が庭に着いたら、その波は負け（主は倒さないと越えられない）
  if (bossIn) { n.phase = 'lost'; n.lostBy = 'boss'; n.waveStart = s.waveStart; return n; }
  // 最後の影が庭に着いて、盤に影も待ちもないなら、その場で波を終える（命は減る）
  if (n.hearts > 0 && isCleared()) return clear();
  n.turn++;
  n.turnId++;
  n.acts = 0;
  n.prep = false;
  if (n.hearts <= 0) { n.hearts = 0; n.phase = 'lost'; n.waveStart = s.waveStart; return n; }
  n.waveStart = s.waveStart;
  n.turnStart = snap(n);
  return n;
}

export function retryWave(s) {
  if (s.phase !== 'lost' || !s.waveStart) return s;
  const n = { ...clone(s.waveStart), waveStart: s.waveStart };
  n.intro = 0;
  delete n.lostBy;
  n.retries = (s.retries ?? 0) + 1;
  n.stats = clone(s.stats); // 記録は消さない（増えると嬉しい数だけ）
  n.turnStart = snap(n);
  return n;
}

// ---- 選ぶ ----
const PIECE_W = { mirror: 1, seed: 2, half: 3, lens: 3, puddle: 2, lantern: 2, prism: 3, gold: 3, merge: 3 };
const UP_W = { oil: 3, wick: 2, life: 1 };

export function offerPool(s) {
  const pool = {};
  for (const [k, d] of Object.entries(PIECES)) {
    if (d.open > s.ch) continue;
    if (k === 'lantern' && lanterns(s).length + (s.hand.lantern ?? 0) >= 3) continue;
    pool[`p:${k}`] = PIECE_W[k] * (d.open === s.ch && s.ch > 1 ? 2 : 1);
  }
  for (const [k, d] of Object.entries(UPGRADES)) {
    if (d.open > s.ch) continue;
    if (k === 'life' && s.hearts >= START.maxHearts) continue;
    pool[`u:${k}`] = UP_W[k];
  }
  return pool;
}

export function genOffers(s) {
  const r = rng(s.seed * 104729 + s.ch * 1009 + s.wave * 101 + s.draftN * 13 + (1 - s.rerolls) * 7);
  const pool = offerPool(s);
  const out = [];
  while (out.length < 3 && Object.keys(pool).length) {
    const k = pickW(r, pool);
    delete pool[k];
    out.push(k);
  }
  return out;
}

export function reroll(s) {
  if (s.phase !== 'draft' || s.rerolls <= 0) return s;
  const n = clone(s);
  n.rerolls--;
  n.offers = genOffers(n);
  return n;
}

export function choose(s, i) {
  if (s.phase !== 'draft' || !s.offers?.[i]) return s;
  const n = clone(s);
  delete n.waveStart; delete n.turnStart;
  const [t, k] = n.offers[i].split(':');
  if (t === 'p') n.hand[k] = (n.hand[k] ?? 0) + (k === 'mirror' ? 2 : 1);
  else if (k === 'oil') n.oil++;
  else if (k === 'wick') n.wick++;
  else if (k === 'life') n.hearts = Math.min(START.maxHearts, n.hearts + 2);
  n.draftN++;
  n.last = { chose: n.offers[i] };
  // 次の波へ
  n.wave++;
  if (n.wave > WAVES_PER_CHAPTER) {
    n.ch++;
    n.wave = 1;
    for (const [pk, c] of Object.entries(CHAPTERS[n.ch - 1].gift)) n.hand[pk] = (n.hand[pk] ?? 0) + c;
    if (CHAPTERS[n.ch - 1].hands) n.hands += CHAPTERS[n.ch - 1].hands;
    n.hearts = Math.min(START.maxHearts, n.hearts + 1);
    n.intro = n.ch;
  }
  startWave(n);
  return n;
}

// 確かめ・ボットの測り用：章と波から始める（その章までに持っていそうな道具つき）
export const KIT = [
  { hand: { mirror: 2, seed: 1 }, oil: 0, wick: 0, hands: 2, lanterns: [3] },
  { hand: { mirror: 2, half: 1, lens: 1, seed: 1 }, oil: 1, wick: 0, hands: 2, lanterns: [3] },
  { hand: { mirror: 3, half: 1, lens: 2, seed: 1, prism: 1, puddle: 1 }, oil: 2, wick: 1, hands: 3, lanterns: [2, 4] },
  { hand: { mirror: 3, half: 2, lens: 2, seed: 1, prism: 2, gold: 2, puddle: 1 }, oil: 3, wick: 1, hands: 3, lanterns: [1, 3, 5] },
  { hand: { mirror: 5, half: 2, lens: 3, seed: 1, prism: 2, gold: 3, merge: 1, puddle: 1 }, oil: 3, wick: 2, hands: 4, lanterns: [1, 3, 5] },
];
export function jumpTo(seed, ch, wave = 1) {
  const s = newGame(seed);
  const k = KIT[ch - 1];
  s.ch = ch; s.wave = wave; s.intro = 0;
  s.hand = { ...k.hand }; s.oil = k.oil; s.wick = k.wick; s.hands = k.hands; s.handUps = k.hands - START.hands;
  s.pieces = k.lanterns.map((x, i) => ({ id: i + 1, kind: 'lantern', x, y: H, rot: 0, t: 0 }));
  s.hearts = Math.min(START.maxHearts, START.hearts + ch - 1);
  startWave(s);
  return s;
}

export const ackIntro = (s) => (s.intro ? { ...s, intro: 0 } : s);

// 「今やること」：次にすることと残りの数を1行で
export function nextTask(s) {
  if (s.phase === 'won') return { text: 'きらめきの庭を守りきった！', left: 0 };
  if (s.phase === 'lost') return { text: '庭の命がなくなった。この波をやり直す', left: 0 };
  if (s.phase === 'draft') return { text: '道具を1つ選ぶ', left: 0 };
  const left = s.shadows.length + s.queue.reduce((a, l) => a + l.length, 0);
  if (s.prep) return { text: '準備：道具を置いて回し、照らす（手は数えない）', left, unit: '体' };
  return { text: `影に光を当てる。手はあと ${s.hands - s.acts}`, left, unit: '体' };
}

// 開く章（まだ持っていない物も、どこで開くかを見せる）
export const opensAt = (kind) => PIECES[kind]?.open ?? UPGRADES[kind]?.open ?? SHADOWS[kind]?.open ?? SHADOWS[kind]?.boss ?? null;
