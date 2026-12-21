// 通しのボットを回し、章ごとの手番・止まった所・使った道具を出す。--mono <ファイル> で単調さの記録も書く。
// node tools/bot.mjs [--seeds 10] [--kind human|clever|power|split] [--mono <scratchpad>/mono.json]
// 単調さは：node ~/.claude/skills/game-build/道具/単調さ.mjs <scratchpad>/mono.json
import { writeFileSync } from 'node:fs';
import { playThrough, BOTS } from '../src/core/bot.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const seeds = Number(arg('--seeds', 10));
const from = Number(arg('--from', 1));
const kind = arg('--kind', 'human');
const mono = arg('--mono', null);
const ch = Number(arg('--ch', 1));
const onlyCh = process.argv.includes('--only');
const retries = Number(arg('--retries', 3));
const t0 = Date.now();
const runs = Array.from({ length: seeds }, (_, i) => playThrough(from + i, kind, { fromCh: ch, onlyCh, maxRetries: retries }));
const done = runs.filter((r) => r.done).length;
console.log(`${BOTS[kind].name} ${seeds} 回：最後まで ${done} 回（${Math.round((done / seeds) * 100)}%）、やり直し 平均 ${(runs.reduce((a, r) => a + r.retries, 0) / seeds).toFixed(1)}、${((Date.now() - t0) / 1000).toFixed(1)} 秒`);
const stops = {};
for (const r of runs) if (!r.done) { const k = `${r.reached.ch}章${r.reached.wave}`; stops[k] = (stops[k] ?? 0) + 1; }
if (Object.keys(stops).length) console.log('  止まった所：', Object.entries(stops).map(([k, v]) => `${k} ${v}`).join('・'));
const segs = runs[0].segs.map((g, i) => {
  const all = runs.map((r) => r.segs[i]);
  const actions = {};
  const picks = {};
  const kills = {};
  for (const x of all) {
    for (const [k, v] of Object.entries(x.kills)) kills[k] = (kills[k] ?? 0) + v;
    for (const [k, v] of Object.entries(x.actions)) actions[k] = (actions[k] ?? 0) + v;
    for (const [k, v] of Object.entries(x.picks)) picks[k] = (picks[k] ?? 0) + v;
  }
  const waves = [1, 2, 3, 4].map((w) => {
    const ws = all.flatMap((x) => x.waves.filter((y) => y.wave === w && !y.lost));
    const lost = all.flatMap((x) => x.waves.filter((y) => y.wave === w && y.lost)).length;
    if (!ws.length) return lost ? `波${w} 負け${lost}` : '';
    return `波${w} ${(ws.reduce((a, y) => a + y.turns, 0) / ws.length).toFixed(1)}手番 −${(ws.reduce((a, y) => a + y.hurt, 0) / ws.length).toFixed(1)}♥${lost ? ` 負け${lost}` : ''}`;
  }).filter(Boolean).join('／');
  return { name: g.name, actions, picks, kills, waves };
});
for (const g of segs) {
  console.log(`  ${g.name}：${g.waves}`);
  console.log(`    使った：${Object.entries(g.actions).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('・')}`);
  console.log(`    倒し方：${Object.entries(g.kills).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${v}`).join('・')}`);
  console.log(`    選んだ：${Object.entries(g.picks).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join('・')}`);
}
const st = runs.map((r) => r.stats);
console.log(`  一番強い光：中ほど ${st.map((x) => x.bestBeam).sort((a, b) => a - b)[Math.floor(seeds / 2)]}・最大 ${Math.max(...st.map((x) => x.bestBeam))}`);
if (mono) {
  const out = segs.map(({ name, kills, picks }) => {
    const a = { ...kills };
    for (const [k, v] of Object.entries(picks)) a[`選ぶ:${k}`] = v;
    return { name, actions: a };
  });
  writeFileSync(mono, JSON.stringify({ game: 'Glimmer Glade', unit: '章', segments: out }, null, 1));
  console.log(`単調さの記録：${mono}`);
}
