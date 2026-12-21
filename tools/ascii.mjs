// 盤を文字で出す（確かめ用）。node tools/ascii.mjs [種] [手番数]
import * as G from '../src/core/game.js';
import { trace } from '../src/core/beam.js';
import { playTurn, BOTS } from '../src/core/bot.js';
import { W, H, SHADOWS } from '../src/core/rules.js';
const seed = Number(process.argv[2] ?? 1);
const n = Number(process.argv[3] ?? 6);
const fromCh = Number(process.argv[4] ?? 1);
const fromWave = Number(process.argv[5] ?? 1);
const SYM = { mirror: ['/', '\\'], gold: ['G', 'g', 'G', 'g'], half: ['h', 'H'], lens: ['L'], prism: ['P'], merge: ['M', 'M', 'M', 'M'], seed: ['s'], puddle: ['~'], lantern: ['^'] };
export function show(s) {
  const r = trace(s);
  const lit = new Set(r.segs.filter((g) => !g.out).map((g) => g.y2 * W + g.x2));
  const rows = [];
  rows.push('   ' + (s.queue[0] ?? []).reduce((a, o) => { a[o.x] = SHADOWS[o.kind].name[0]; return a; }, Array(W).fill('.')).join(' '));
  for (let y = 0; y <= H; y++) {
    let line = `${y} `.padStart(3);
    for (let x = 0; x < W; x++) {
      const t = s.shadows.find((q) => q.x === x && q.y === y);
      const p = s.pieces.find((q) => q.x === x && q.y === y);
      let c = t ? SHADOWS[t.kind].name[0] : p ? SYM[p.kind][p.rot] : lit.has(y * W + x) ? '|' : '.';
      line += c + ' ';
    }
    if (y < H) line += '   ' + s.shadows.filter((q) => q.y === y).map((q) => `${SHADOWS[q.kind].name}${q.hp}`).join(' ');
    rows.push(line);
  }
  console.log(rows.join('\n'));
  console.log(`♥${s.hearts} 手${s.acts}/${s.hands} prep=${s.prep} hand=${JSON.stringify(s.hand)} kills=${r.killed} dmg=${r.rootDmg}`);
}
let s = G.newGame(seed);
const r01 = () => 0.5;
import { draftPick } from '../src/core/bot.js';
let guard = 0;
while ((s.ch < fromCh || (s.ch === fromCh && s.wave < fromWave)) && guard++ < 2000) {
  if (s.intro) s = G.ackIntro(s);
  if (s.phase === 'draft') { s = G.choose(s, draftPick(s, 'human').i); continue; }
  if (s.phase === 'lost') { s = G.retryWave(s); continue; }
  s = playTurn(s, BOTS.human, r01, () => {}); s = G.fire(s);
}
if (s.intro) s = G.ackIntro(s);
console.log('pieces', s.pieces.map(p=>p.kind).join(','), 'hand', JSON.stringify(s.hand), 'oil', s.oil, 'wick', s.wick, 'hands', s.hands);
for (let i = 0; i < n && s.phase === 'play'; i++) {
  s = playTurn(s, BOTS.human, r01, () => {});
  console.log(`--- 手番 ${s.turn} 波${s.wave}`);
  show(s);
  s = G.fire(s);
}
console.log('phase', s.phase, 'hearts', s.hearts);
