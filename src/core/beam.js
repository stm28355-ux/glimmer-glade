// 光の計算（純粋な関数）。state を書き換えず、光の道・当たった数・照らした後の影を返す。
// 画面の見本の光・照らす演出・ボット・テストが、全部この関数を使う。
import { W, H, DX, DY, LIGHT, SHADOWS, CHAPTERS } from './rules.js';

// 鏡：0＝／、1＝＼。向き d（0上・1右・2下・3左）が曲がった先
export const MIRROR = [
  [1, 0, 3, 2],
  [3, 2, 1, 0],
];
// 金の鏡の向き（0〜3）ごとに、曲げる向き（金の面に当たる向き）。ほかは裏で止まる
export const GOLD_FRONT = [
  [0, 3],
  [0, 1],
  [2, 1],
  [2, 3],
];
export const goldFront = (rot, d) => GOLD_FRONT[rot].includes(d);

export const lightPower = (s) => LIGHT.power + s.oil * LIGHT.oil;
export const lightLength = (s) => LIGHT.length + s.wick * LIGHT.wick - (CHAPTERS[s.ch - 1]?.night ?? 0);
export const seedBonus = (pc) => Math.min(LIGHT.seedMax, LIGHT.seedBase + (pc.grow ?? 0) * LIGHT.seedGrow);
export function shellOf(t) {
  const def = SHADOWS[t.kind];
  if (def.shellCycle) return def.shellCycle[(t.cyc ?? 0) % def.shellCycle.length];
  return def.shell ?? 0;
}
// 殻の色 7（白）は「殻なし」と同じに扱う（夜の主の殻が外れた手番）
const shellBlocks = (shell, c) => shell && shell !== 7 && shell !== c;

const key = (x, y) => y * W + x;

export function trace(s) {
  const pieceAt = new Map();
  for (const p of s.pieces) if (p.y < H) pieceAt.set(key(p.x, p.y), p);
  const shadows = s.shadows.map((t) => ({ ...t }));
  const shAt = new Map();
  for (const t of shadows) if (t.hp > 0) shAt.set(key(t.x, t.y), t);

  const segs = [];
  const ends = [];
  const hits = [];
  const lit = new Set();
  const rootDmg = [];
  const merges = new Map(); // 合わせ石の id → { inputs, done }
  let nid = 0;
  let made = 0;
  const power = lightPower(s);
  const length = lightLength(s);
  const mk = (o) => { made++; return { id: nid++, ...o }; };

  let active = s.pieces
    .filter((p) => p.kind === 'lantern')
    .sort((a, b) => a.x - b.x)
    .map((p, i) => { rootDmg.push(0); return mk({ x: p.x, y: H, d: 0, p: power, c: 7, len: length, vis: new Set(), root: i, via: [] }); });

  let step = 0;
  for (;;) {
    while (active.length) {
      step++;
      const next = [];
      const end = (b, why) => ends.push({ x: b.x, y: b.y, step, why, c: b.c });
      for (const b of active) {
        const nx = b.x + DX[b.d];
        const ny = b.y + DY[b.d];
        if (nx < 0 || nx >= W || ny < 0 || ny >= H) {
          segs.push({ x1: b.x, y1: b.y, x2: nx, y2: ny, step, c: b.c, p: b.p, out: true });
          end({ ...b, x: nx, y: ny }, 'edge');
          continue;
        }
        if (b.len <= 0) { end(b, 'len'); continue; }
        const k = key(nx, ny) * 4 + b.d;
        if (b.vis.has(k)) { end(b, 'loop'); continue; }
        b.vis.add(k);
        b.len--;
        segs.push({ x1: b.x, y1: b.y, x2: nx, y2: ny, step, c: b.c, p: b.p });
        b.x = nx;
        b.y = ny;

        // 影
        const t = shAt.get(key(nx, ny));
        if (t) {
          const def = SHADOWS[t.kind];
          if (def.mirror) {
            t.hp -= 1;
            const killed = t.hp <= 0;
            if (killed) shAt.delete(key(nx, ny));
            hits.push({ sid: t.id, x: nx, y: ny, step, dmg: 1, killed, crack: true, c: b.c, via: b.via.join('+') });
            b.d = MIRROR[t.rot ?? 0][b.d];
            if (!b.via.includes('kagami')) b.via = [...b.via, 'kagami'];
            next.push(b);
            continue;
          }
          const shell = shellOf(t);
          if (shellBlocks(shell, b.c)) { hits.push({ sid: t.id, x: nx, y: ny, step, dmg: 0, blocked: 'color', c: b.c }); end(b, 'block'); continue; }
          const armor = def.armor ?? 0;
          const eff = b.p - armor;
          if (eff <= 0) { hits.push({ sid: t.id, x: nx, y: ny, step, dmg: 0, blocked: 'armor', c: b.c }); end(b, 'block'); continue; }
          const before = t.hp;
          const dmg = Math.min(eff, def.cap ?? Infinity, before);
          t.hp -= dmg;
          rootDmg[b.root] += dmg;
          const killed = t.hp <= 0;
          hits.push({ sid: t.id, x: nx, y: ny, step, dmg, killed, capped: def.cap != null && eff > def.cap && !killed, c: b.c, via: b.via.join('+') });
          if (!killed) { end(b, 'hit'); continue; }
          shAt.delete(key(nx, ny));
          b.p = b.p - armor - before;
          if (b.p < 1) { end(b, 'spent'); continue; }
        }

        // 道具
        const pc = pieceAt.get(key(nx, ny));
        if (pc && pc.kind !== 'puddle' && !b.via.includes(pc.kind)) b.via = [...b.via, pc.kind].sort();
        if (pc) {
          switch (pc.kind) {
            case 'mirror':
              b.d = MIRROR[pc.rot][b.d];
              break;
            case 'gold':
              if (!goldFront(pc.rot, b.d)) { end(b, 'back'); continue; }
              b.d = MIRROR[pc.rot % 2][b.d];
              b.p = Math.round(b.p * LIGHT.gold);
              break;
            case 'half': {
              const half = Math.floor(b.p * LIGHT.half);
              if (half < 1) { end(b, 'spent'); continue; }
              b.p = half;
              if (made < LIGHT.maxBeams) next.push(mk({ ...b, d: MIRROR[pc.rot][b.d], vis: new Set(b.vis) }));
              break;
            }
            case 'lens':
              b.p *= LIGHT.lens;
              break;
            case 'prism':
              if (b.c === 7) {
                const third = Math.floor(b.p / 3);
                if (third < 1) { end(b, 'spent'); continue; }
                b.p = third;
                b.c = 1;
                if (made < LIGHT.maxBeams) next.push(mk({ ...b, c: 2, d: (b.d + 3) % 4, vis: new Set(b.vis) }));
                if (made < LIGHT.maxBeams) next.push(mk({ ...b, c: 4, d: (b.d + 1) % 4, vis: new Set(b.vis) }));
              }
              break;
            case 'merge': {
              const m = merges.get(pc.id) ?? { pc, inputs: [], done: false };
              merges.set(pc.id, m);
              if (!m.done) m.inputs.push({ p: b.p, c: b.c, len: b.len, root: b.root, via: b.via });
              end(b, m.done ? 'absorbed' : 'merge');
              continue;
            }
            case 'seed':
              b.p += seedBonus(pc);
              lit.add(pc.id);
              break;
            default:
              break;
          }
        }
        next.push(b);
      }
      active = next;
    }
    // ほかの光が全部止まったら、合わせ石が1本にまとめて出す（1手番に1回）
    const ready = [...merges.values()].filter((m) => !m.done && m.inputs.length).sort((a, b) => a.pc.id - b.pc.id);
    if (!ready.length) break;
    for (const m of ready) {
      m.done = true;
      const c = m.inputs.reduce((a, i) => a | i.c, 0);
      let p = m.inputs.reduce((a, i) => a + i.p, 0);
      const rainbow = c === 7 && m.inputs.every((i) => i.c !== 7);
      if (rainbow) p *= LIGHT.rainbow;
      const len = Math.max(...m.inputs.map((i) => i.len));
      hits.push({ merge: m.pc.id, x: m.pc.x, y: m.pc.y, step, p, c, rainbow });
      active.push(mk({ x: m.pc.x, y: m.pc.y, d: m.pc.rot, p, c, len, vis: new Set(), root: m.inputs[0].root, via: [...new Set(m.inputs.flatMap((i) => i.via))].sort() }));
    }
  }

  const killed = hits.filter((h) => h.killed).length;
  return { segs, ends, hits, lit, rootDmg, killed, steps: step, after: shadows };
}

// 1つの影について、この照らしで何が起きるか（画面の見本の数字）
export function hitSummary(r) {
  const by = new Map();
  for (const h of r.hits) {
    if (h.sid == null) continue;
    const o = by.get(h.sid) ?? { dmg: 0, killed: false, blocked: null, cracks: 0, n: 0, capped: false };
    o.dmg += h.dmg;
    o.n++;
    if (h.crack) o.cracks++;
    if (h.killed) o.killed = true;
    if (h.capped) o.capped = true;
    if (h.dmg > 0 || h.crack) o.blocked = null;
    else if (h.blocked && !o.dmg && !o.cracks) o.blocked = h.blocked;
    by.set(h.sid, o);
  }
  return by;
}
