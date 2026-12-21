import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/core/game.js';
import { trace, hitSummary, lightPower } from '../src/core/beam.js';
import { H, LIGHT, SHADOWS } from '../src/core/rules.js';

// 決まった盤を作る（影と道具を直に置く）
function board({ pieces = [], shadows = [], lanterns = [3], ch = 1, oil = 0, wick = 0 } = {}) {
  const s = G.newGame(1);
  s.ch = ch;
  s.oil = oil;
  s.wick = wick;
  s.pieces = [
    ...lanterns.map((x, i) => ({ id: i + 1, kind: 'lantern', x, y: H, rot: 0, t: 0 })),
    ...pieces.map((p, i) => ({ id: 50 + i, rot: 0, t: 0, grow: 0, ...p })),
  ];
  s.shadows = shadows.map((t, i) => {
    const hp = t.hp ?? SHADOWS[t.kind ?? 'fuwa'].hp;
    return { id: 200 + i, kind: 'fuwa', rot: 0, stuck: 0, tick: 0, wob: 1, cyc: 0, ...t, hp, max: hp };
  });
  s.queue = [];
  return s;
}
const dmgOf = (s, i = 0) => hitSummary(trace(s)).get(s.shadows[i].id) ?? { dmg: 0 };

test('灯りの光はまっすぐ上へ進み、影に当たる', () => {
  const s = board({ shadows: [{ x: 3, y: 2, hp: 30 }] });
  assert.equal(dmgOf(s).dmg, LIGHT.power);
});

test('鏡（／）は上へ進む光を右へ曲げる', () => {
  const s = board({ pieces: [{ kind: 'mirror', x: 3, y: 5, rot: 0 }], shadows: [{ x: 6, y: 5, hp: 30 }] });
  assert.equal(dmgOf(s).dmg, LIGHT.power);
  const t = board({ pieces: [{ kind: 'mirror', x: 3, y: 5, rot: 1 }], shadows: [{ x: 0, y: 5, hp: 30 }] });
  assert.equal(dmgOf(t).dmg, LIGHT.power);
});

test('倒した影の分だけ弱まって、光は先へ進む（貫く）', () => {
  const s = board({ shadows: [{ x: 3, y: 6, hp: 4 }, { x: 3, y: 2, hp: 30 }] });
  const by = hitSummary(trace(s));
  assert.equal(by.get(s.shadows[0].id).killed, true);
  assert.equal(by.get(s.shadows[1].id).dmg, LIGHT.power - 4);
});

test('倒せなかった影の先には届かない', () => {
  const s = board({ shadows: [{ x: 3, y: 6, hp: 30 }, { x: 3, y: 2, hp: 30 }] });
  assert.equal(hitSummary(trace(s)).get(s.shadows[1].id), undefined);
});

test('レンズは×2、金の鏡は×1.5 で、裏から当たると止まる', () => {
  const s = board({ pieces: [{ kind: 'lens', x: 3, y: 6 }], shadows: [{ x: 3, y: 1, hp: 99 }] });
  assert.equal(dmgOf(s).dmg, LIGHT.power * 2);
  const g = board({ pieces: [{ kind: 'gold', x: 3, y: 5, rot: 0 }], shadows: [{ x: 6, y: 5, hp: 99 }] });
  assert.equal(dmgOf(g).dmg, Math.round(LIGHT.power * 1.5));
  const back = board({ pieces: [{ kind: 'gold', x: 3, y: 5, rot: 2 }], shadows: [{ x: 6, y: 5, hp: 99 }, { x: 3, y: 1, hp: 99 }] });
  const by = hitSummary(trace(back));
  assert.equal(by.size, 0);
});

test('ハーフミラーは2本（それぞれ×0.6）、プリズムは3分の1ずつ3色', () => {
  const s = board({ oil: 2, pieces: [{ kind: 'half', x: 3, y: 5, rot: 0 }], shadows: [{ x: 6, y: 5, hp: 99 }, { x: 3, y: 1, hp: 99 }] });
  const by = hitSummary(trace(s));
  const p = lightPower(s);
  assert.equal(by.get(s.shadows[0].id).dmg, Math.floor(p * LIGHT.half));
  assert.equal(by.get(s.shadows[1].id).dmg, Math.floor(p * LIGHT.half));
  const q = board({ oil: 2, pieces: [{ kind: 'prism', x: 3, y: 5 }], shadows: [{ x: 0, y: 5, kind: 'midorigara', hp: 99 }, { x: 6, y: 5, kind: 'aogara', hp: 99 }, { x: 3, y: 1, kind: 'akagara', hp: 99 }] });
  const bq = hitSummary(trace(q));
  for (const t of q.shadows) assert.equal(bq.get(t.id).dmg, Math.floor(p / 3), t.kind);
});

test('色の殻は、違う色の光（白も）を止める', () => {
  const s = board({ shadows: [{ x: 3, y: 4, kind: 'akagara', hp: 12 }, { x: 3, y: 1, hp: 99 }] });
  const by = hitSummary(trace(s));
  assert.equal(by.get(s.shadows[0].id).blocked, 'color');
  assert.equal(by.get(s.shadows[1].id), undefined);
});

test('殻もちは当たるたびに強さが減り、ふくらみは1本から受ける量に上限がある', () => {
  const s = board({ oil: 5, shadows: [{ x: 3, y: 4, kind: 'karamochi', hp: 99 }] });
  assert.equal(dmgOf(s).dmg, lightPower(s) - SHADOWS.karamochi.armor);
  const f = board({ oil: 10, shadows: [{ x: 3, y: 4, kind: 'fukurami', hp: 99 }] });
  assert.equal(dmgOf(f).dmg, SHADOWS.fukurami.cap);
});

test('鏡影は光を曲げ、ひびが入る', () => {
  const s = board({ shadows: [{ x: 3, y: 5, kind: 'kagami', hp: 2, rot: 0 }, { x: 6, y: 5, hp: 99 }] });
  const by = hitSummary(trace(s));
  assert.equal(by.get(s.shadows[0].id).cracks, 1);
  assert.equal(by.get(s.shadows[1].id).dmg, LIGHT.power);
});

test('合わせ石：赤緑青がそろうと白に戻り×2', () => {
  // 灯り3 → プリズム(3,6)：赤は上、緑は左、青は右。緑と青を鏡で上へ曲げ、鏡で合わせ石へ寄せる
  const s = board({
    oil: 5,
    pieces: [
      { kind: 'prism', x: 3, y: 6 },
      { kind: 'mirror', x: 2, y: 6, rot: 0 }, // 左へ進む緑 → 下へ…にならないよう／：左→下。＼にする
      { kind: 'mirror', x: 4, y: 6, rot: 1 },
      { kind: 'mirror', x: 2, y: 4, rot: 0 },
      { kind: 'mirror', x: 4, y: 4, rot: 1 },
      { kind: 'merge', x: 3, y: 4, rot: 0 },
    ],
    shadows: [{ x: 3, y: 0, hp: 999 }],
  });
  s.pieces.find((p) => p.x === 2 && p.y === 6).rot = 1; // ＼：左へ進む光を上へ
  s.pieces.find((p) => p.x === 4 && p.y === 6).rot = 0; // ／：右へ進む光を上へ
  s.pieces.find((p) => p.x === 2 && p.y === 4).rot = 0; // ／：上へ進む光を右へ
  s.pieces.find((p) => p.x === 4 && p.y === 4).rot = 1; // ＼：上へ進む光を左へ
  const r = trace(s);
  const m = r.hits.find((h) => h.merge != null);
  const third = Math.floor(lightPower(s) / 3);
  assert.ok(m, '合わせ石に届く');
  assert.equal(m.c, 7);
  assert.equal(m.rainbow, true);
  assert.equal(m.p, third * 3 * LIGHT.rainbow);
  assert.equal(hitSummary(r).get(s.shadows[0].id).dmg, third * 3 * LIGHT.rainbow);
});

test('届く長さが尽きると光は消える', () => {
  const s = board({ pieces: [{ kind: 'mirror', x: 3, y: 7, rot: 0 }, { kind: 'mirror', x: 6, y: 7, rot: 0 }], shadows: [{ x: 6, y: 0, hp: 99 }] });
  // 灯り→(3,7)で右→(6,7)で上→(6,0) まで 1+3+7=11 マス。長さ 12 なら届き、芯なしで夜（−3）だと届かない
  assert.equal(dmgOf(s).dmg, LIGHT.power);
  const n = { ...s, ch: 5 };
  assert.equal(dmgOf(n).dmg, 0);
});

test('同じ光は同じマスを同じ向きに2度通らない（輪にならない）', () => {
  const s = board({
    pieces: [
      { kind: 'half', x: 3, y: 6, rot: 0 }, { kind: 'mirror', x: 5, y: 6, rot: 0 },
      { kind: 'mirror', x: 5, y: 3, rot: 1 }, { kind: 'mirror', x: 3, y: 3, rot: 0 },
    ],
  });
  const r = trace(s);
  assert.ok(r.segs.length < 400);
});

test('置く・回す・戻すは state を書き換えず、手を使う。準備の手番は数えない', () => {
  let s = G.newGame(3);
  assert.equal(s.prep, true);
  const copy = JSON.stringify(s);
  const t = G.place(s, 'mirror', 3, 5, 0);
  assert.equal(JSON.stringify(s), copy);
  assert.equal(t.acts, 0);
  s = G.fire(t);
  assert.equal(s.prep, false);
  const id = s.pieces.find((p) => p.kind === 'mirror').id;
  const u = G.rotate(s, id);
  assert.equal(u.acts, 1);
  const v = G.rotate(u, id);
  assert.equal(v.acts, 2);
  assert.equal(G.rotate(v, id), v, '手がないと回せない');
  assert.equal(G.undoTurn(v).acts, 0);
});

test('この手番に置いた道具は、回しても動かしても手を使わない', () => {
  let s = G.fire(G.newGame(3));
  s = G.place(s, 'mirror', 3, 5, 0);
  assert.equal(s.acts, 1);
  const id = s.pieces.find((p) => p.kind === 'mirror').id;
  s = G.rotate(s, id);
  s = G.move(s, id, 3, 4);
  assert.equal(s.acts, 1);
  s = G.takeBack(s, id);
  assert.equal(s.acts, 0);
  assert.equal(s.hand.mirror, 2);
});

test('影は予告の通りに動き、庭に着くと庭の命が減る', () => {
  const s = board({ shadows: [{ x: 0, y: 7, hp: 99 }, { x: 1, y: 3, kind: 'hayate', hp: 99 }] });
  s.prep = false;
  const moves = G.planMoves(s.shadows);
  assert.equal(moves.get(s.shadows[0].id).garden, true);
  assert.deepEqual(moves.get(s.shadows[1].id), { x: 1, y: 5 });
  const n = G.fire(s);
  assert.equal(n.hearts, s.hearts - 1);
  assert.equal(n.shadows.find((t) => t.kind === 'hayate').y, 5);
});

test('水たまりに入った影は、次の手番に動けない', () => {
  const s = board({ pieces: [{ kind: 'puddle', x: 0, y: 3 }], shadows: [{ x: 0, y: 2, hp: 99 }] });
  const a = G.fire(s);
  assert.equal(a.shadows[0].y, 3);
  const b = G.fire(a);
  assert.equal(b.shadows[0].y, 3);
  const c = G.fire(b);
  assert.equal(c.shadows[0].y, 4);
});

test('負けたら、波の始めからやり直せる', () => {
  let s = G.newGame(5);
  s = { ...s, hearts: 1 };
  s.waveStart = { ...s.waveStart, hearts: 1 };
  let guard = 0;
  while (s.phase === 'play' && guard++ < 50) s = G.fire(s);
  assert.equal(s.phase, 'lost');
  const r = G.retryWave(s);
  assert.equal(r.phase, 'play');
  assert.equal(r.hearts, 1);
  assert.equal(r.retries, 1);
});

test('波を全部倒すと選ぶ画面になり、選ぶと次の波へ', () => {
  const s = board({ shadows: [{ x: 3, y: 3, hp: 5 }] });
  const n = G.fire(s);
  assert.equal(n.phase, 'draft');
  assert.equal(n.offers.length, 3);
  const m = G.choose(n, 0);
  assert.equal(m.phase, 'play');
  assert.equal(m.wave, 2);
});

test('同じ種なら同じ波と同じ選ぶ（乱数は種から）', () => {
  assert.deepEqual(G.genWave(9, 2, 3), G.genWave(9, 2, 3));
  assert.notDeepEqual(G.genWave(9, 2, 3), G.genWave(10, 2, 3));
});

test('戻す・やり直すで、閉じた章の案内がもう一度出ない', () => {
  let s = G.ackIntro(G.newGame(4));
  s = G.place(s, 'mirror', 3, 5, 0);
  assert.equal(G.undoTurn(s).intro, 0);
  s = { ...s, hearts: 1 };
  s.waveStart = { ...s.waveStart, hearts: 1 };
  let guard = 0;
  while (s.phase === 'play' && guard++ < 60) s = G.fire(s);
  assert.equal(s.phase, 'lost');
  assert.equal(G.retryWave(s).intro, 0);
});

test('一度止められた影も、別の光で削れたら見本は「効かない」にならない', () => {
  const s = board({ ch: 2, oil: 1, lanterns: [2, 4], pieces: [{ kind: 'half', x: 2, y: 7, rot: 0 }, { kind: 'mirror', x: 4, y: 5, rot: 1 }], shadows: [{ x: 2, y: 5, kind: 'karamochi', hp: 22 }] });
  const r = trace(s);
  const sum = hitSummary(r).get(s.shadows[0].id);
  const after = r.after[0].hp;
  assert.ok(after < 22, '本当に削れている');
  assert.equal(sum.blocked, null);
  assert.equal(sum.dmg, 22 - after);
});

test('最後の影が庭に着いたら、その場で波が終わる', () => {
  const s = board({ shadows: [{ x: 0, y: 7, hp: 99 }] });
  s.prep = false;
  const n = G.fire(s);
  assert.equal(n.hearts, s.hearts - 1);
  assert.equal(n.phase, 'draft');
});

test('水たまりは2手番に1マスの影にも効く', () => {
  const path = (withPuddle) => {
    let s = board({ pieces: withPuddle ? [{ kind: 'puddle', x: 0, y: 1 }] : [], shadows: [{ x: 0, y: 0, kind: 'oofuwa', hp: 999 }], lanterns: [5] });
    const ys = [];
    for (let i = 0; i < 8; i++) { s = G.fire(s); ys.push(s.shadows[0]?.y); }
    return ys.join(' ');
  };
  assert.notEqual(path(true), path(false));
});

test('主が庭に着いたら、その波は負け', () => {
  const s = board({ shadows: [{ x: 0, y: 7, kind: 'ookage', hp: 999 }] });
  s.prep = false;
  const n = G.fire(s);
  assert.equal(n.phase, 'lost');
  assert.equal(n.lostBy, 'boss');
});
