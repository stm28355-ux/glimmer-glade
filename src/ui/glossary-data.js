// 遊び方と用語集の中身（手順10）。図が先、文は3行まで。数は表から作る。
// 並びは「区分 → 開く章の順」。見出しに並べ方を書く（「これ何順？」と言われないように）。
// 画面に依らない文字列だけなので、node のテストで中身を確かめられる（test/glossary.test.js）。
import { PIECES, UPGRADES, SHADOWS, CHAPTERS, LIGHT, COLORS } from '../core/rules.js';
import { pieceSvg, shadowSvg, upgradeSvg, svgWrap } from './art.js';
import { line } from './format.js';

// 遊びのサイクルの図：輪の上に手順を並べ、矢印でつなぐ
export function cycleSvg(steps, size = 260) {
  const c = size / 2;
  const r = size * 0.36;
  const pts = steps.map((_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / steps.length;
    return [c + r * Math.cos(a), c + r * Math.sin(a)];
  });
  const arrows = pts.map(([x, y], i) => {
    const [x2, y2] = pts[(i + 1) % pts.length];
    const mx = (x + x2) / 2, my = (y + y2) / 2;
    const k = 1.18;
    return `<path d="M${x},${y} Q${c + (mx - c) * k},${c + (my - c) * k} ${x2},${y2}" fill="none" stroke="#f0c860" stroke-width="3" marker-end="url(#ar)" opacity=".85"/>`;
  }).join('');
  const nodes = pts.map(([x, y], i) => `<g><circle cx="${x}" cy="${y}" r="${size * 0.15}" fill="#2c2350" stroke="#f0c860" stroke-width="2"/>
    <text x="${x}" y="${y + 5}" text-anchor="middle" font-size="${size * 0.058}" fill="#fff">${steps[i]}</text></g>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <defs><marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0L10,5L0,10z" fill="#f0c860"/></marker></defs>
    ${arrows}${nodes}</svg>`;
}

// 入れ子の絵（art.js の SVG を、図の中の決まった所へ）
const nest = (svg, x, y, size) => svg.replace('<svg ', `<svg x="${x}" y="${y}" `).replace(/width="\d+" height="\d+"/, `width="${size}" height="${size}"`);

// 小さな盤の図。座標はマス。灯りは y＝h（下の端）。beams は折れ線の点の列と色
export function miniBoard({ w = 5, h = 4, lanterns = [], pieces = [], shadows = [], beams = [], labels = [] }) {
  const C = 46;
  const W2 = w * C;
  const H2 = (h + 1) * C;
  const tiles = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) tiles.push(`<rect x="${x * C}" y="${y * C}" width="${C}" height="${C}" fill="${(x + y) % 2 ? '#93d27c' : '#86c772'}"/>`);
  const bed = `<rect x="0" y="${h * C}" width="${W2}" height="${C}" rx="8" fill="#a8744a"/>`;
  const P = (x, y) => [x * C + C / 2, y >= h ? h * C + C * 0.45 : y * C + C / 2];
  const bm = beams.map((b) => {
    const pts = b.pts.map(([x, y]) => P(x, y).join(',')).join(' ');
    const col = COLORS[b.c ?? 7].css;
    const wd = b.w ?? 5;
    return `<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="${wd * 2.6}" stroke-opacity=".3" stroke-linecap="round" stroke-linejoin="round"/>
      <polyline points="${pts}" fill="none" stroke="${col}" stroke-width="${wd}" stroke-linecap="round" stroke-linejoin="round"/>
      <polyline points="${pts}" fill="none" stroke="#fff" stroke-width="${wd * 0.35}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }).join('');
  const lt = lanterns.map((x) => nest(pieceSvg('lantern', 0, 100), x * C + 2, h * C - 4, C - 4)).join('');
  const pc = pieces.map((p) => nest(pieceSvg(p.k, p.rot ?? 0, 100), p.x * C + 2, p.y * C + 2, C - 4)).join('');
  const sh = shadows.map((t) => nest(shadowSvg(t.k, SHADOWS[t.k].look, { shell: t.shell ?? SHADOWS[t.k].shell ?? 0, rot: t.rot ?? 0 }, 100), t.x * C, t.y * C, C)).join('');
  const lb = labels.map((l) => `<text x="${l.x * C + C / 2}" y="${l.y * C + C / 2}" text-anchor="middle" font-size="${l.size ?? 16}" font-weight="900" fill="${l.col ?? '#fff'}" stroke="#241a46" stroke-width="4" paint-order="stroke">${l.t}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W2 * 1.15}" height="${H2 * 1.15}" viewBox="0 0 ${W2} ${H2}">${tiles.join('')}${bed}${lt}${bm}${pc}${sh}${lb}</svg>`;
}

const big = (svg) => svg.replace(/width="\d+" height="\d+"/, 'width="170" height="170"');
const P = LIGHT.power;

const PIECE_FIG = {
  mirror: () => miniBoard({ lanterns: [1], pieces: [{ k: 'mirror', x: 1, y: 2 }], shadows: [{ k: 'fuwa', x: 4, y: 2 }], beams: [{ pts: [[1, 4], [1, 2], [4, 2]] }], labels: [{ x: 4, y: 1.4, t: `−${P}` }] }),
  seed: () => miniBoard({ lanterns: [2], pieces: [{ k: 'seed', x: 2, y: 2 }], shadows: [{ k: 'fuwa', x: 2, y: 0 }], beams: [{ pts: [[2, 4], [2, 0]] }], labels: [{ x: 3, y: 2, t: `＋${LIGHT.seedBase}`, col: '#9be15d' }, { x: 2.9, y: 0, t: `−${P + LIGHT.seedBase}` }] }),
  half: () => miniBoard({ lanterns: [1], pieces: [{ k: 'half', x: 1, y: 2 }], shadows: [{ k: 'fuwa', x: 4, y: 2 }, { k: 'fuwa', x: 1, y: 0 }], beams: [{ pts: [[1, 4], [1, 0]], w: 3.5 }, { pts: [[1, 2], [4, 2]], w: 3.5 }], labels: [{ x: 4, y: 1.4, t: `−${Math.floor(P * LIGHT.half)}` }, { x: 2, y: 0, t: `−${Math.floor(P * LIGHT.half)}` }] }),
  lens: () => miniBoard({ lanterns: [2], pieces: [{ k: 'lens', x: 2, y: 2 }], shadows: [{ k: 'oofuwa', x: 2, y: 0 }], beams: [{ pts: [[2, 4], [2, 2]], w: 4 }, { pts: [[2, 2], [2, 0]], w: 7 }], labels: [{ x: 3, y: 2, t: `×${LIGHT.lens}`, col: '#ffe08a' }, { x: 3.1, y: 0, t: `−${P * 2}` }] }),
  puddle: () => miniBoard({ pieces: [{ k: 'puddle', x: 2, y: 2 }], shadows: [{ k: 'fuwa', x: 2, y: 2 }], labels: [{ x: 2, y: 1, t: '止まる', col: '#7fd0ff' }, { x: 2, y: 3.1, t: '↓', size: 26 }] }),
  lantern: () => miniBoard({ lanterns: [1, 3], shadows: [{ k: 'fuwa', x: 1, y: 1 }, { k: 'fuwa', x: 3, y: 0 }], beams: [{ pts: [[1, 4], [1, 1]] }, { pts: [[3, 4], [3, 0]] }] }),
  prism: () => miniBoard({ lanterns: [2], pieces: [{ k: 'prism', x: 2, y: 2 }], shadows: [{ k: 'akagara', x: 2, y: 0 }, { k: 'midorigara', x: 0, y: 2 }, { k: 'aogara', x: 4, y: 2 }], beams: [{ pts: [[2, 4], [2, 2]] }, { pts: [[2, 2], [2, 0]], c: 1, w: 3.5 }, { pts: [[2, 2], [0, 2]], c: 2, w: 3.5 }, { pts: [[2, 2], [4, 2]], c: 4, w: 3.5 }] }),
  gold: () => miniBoard({ lanterns: [1], pieces: [{ k: 'gold', x: 1, y: 2, rot: 0 }], shadows: [{ k: 'fuwa', x: 4, y: 2 }], beams: [{ pts: [[1, 4], [1, 2]], w: 4 }, { pts: [[1, 2], [4, 2]], w: 6 }], labels: [{ x: 2.2, y: 1.4, t: `×${LIGHT.gold}`, col: '#ffcf4a' }, { x: 4, y: 1.4, t: `−${Math.round(P * LIGHT.gold)}` }] }),
  merge: () => miniBoard({ w: 5, h: 4, lanterns: [1], pieces: [{ k: 'prism', x: 1, y: 3 }, { k: 'mirror', x: 1, y: 2, rot: 0 }, { k: 'mirror', x: 2, y: 3, rot: 0 }, { k: 'merge', x: 2, y: 2, rot: 1 }], shadows: [{ k: 'murasaki', x: 4, y: 2 }], beams: [{ pts: [[1, 4], [1, 3]] }, { pts: [[1, 3], [1, 2], [2, 2]], c: 1, w: 3 }, { pts: [[1, 3], [2, 3], [2, 2]], c: 4, w: 3 }, { pts: [[1, 3], [-0.4, 3]], c: 2, w: 3 }, { pts: [[2, 2], [4, 2]], c: 5, w: 5 }], labels: [{ x: 3, y: 1.3, t: '赤＋青＝紫', size: 14 }] }),
  mergeRainbow: () => miniBoard({ w: 5, h: 4, lanterns: [2], pieces: [{ k: 'prism', x: 2, y: 3 }, { k: 'mirror', x: 1, y: 3, rot: 1 }, { k: 'mirror', x: 3, y: 3, rot: 0 }, { k: 'mirror', x: 1, y: 1, rot: 0 }, { k: 'mirror', x: 3, y: 1, rot: 1 }, { k: 'merge', x: 2, y: 1, rot: 0 }], beams: [{ pts: [[2, 4], [2, 3]] }, { pts: [[2, 3], [2, 1]], c: 1, w: 3 }, { pts: [[2, 3], [1, 3], [1, 1], [2, 1]], c: 2, w: 3 }, { pts: [[2, 3], [3, 3], [3, 1], [2, 1]], c: 4, w: 3 }, { pts: [[2, 1], [2, -0.4]], w: 8 }], labels: [{ x: 3.3, y: 0.2, t: `×${LIGHT.rainbow}`, col: '#fff' }] }),
};

const MOVE = { down1: '1マスずつ下へ', down2: '2マスずつ下へ', slow: '2手番に1マス下へ', wobble: '斜めに揺れながら下へ' };
function shadowLines(k) {
  const d = SHADOWS[k];
  const out = [];
  out.push(d.boss ? `${MOVE[d.move]}。庭に着くと、その波は負け` : `${MOVE[d.move]}。庭に着くと庭の命 −${d.weight}`);
  if (d.mirror) out.push(`光を曲げる（向きは手番ごとに変わる）。曲げるたびにひび。ひび ${d.hp} で割れる`);
  else if (d.shell) out.push(`${COLORS[d.shell].name}の殻：${COLORS[d.shell].name}の光でしか削れない（白も止まる）`);
  else if (d.shellCycle) out.push(`殻の色が手番ごとに変わる：${d.shellCycle.map((c) => (c === 7 ? 'なし' : COLORS[c].name)).join('→')}`);
  if (d.armor) out.push(`当たるたびに光の強さ −${d.armor}。分けた弱い光は効かない`);
  if (d.cap) out.push(`1本の光から受けるのは最大 ${d.cap}。何本も当てる`);
  if (out.length < 3 && !d.mirror) out.push('体力は章が進むと増える');
  return out.slice(0, 3);
}

// 分類 → 項目。項目は { id, name, fig: () => SVG, text: [最大3行] }
export const GLOSSARY = [
  {
    cat: '遊び方',
    items: [
      { id: 'cycle', name: 'ひとまわり', fig: () => cycleSvg(['予告を見る', '置く・回す', '照らす', '選ぶ']), text: ['影の動きの予告を見て、道具を置く・回す。', '「照らす」で光が出て、当たった影の体力が減る。', '波を守りきったら、道具を1つ選んで次の波へ。'] },
      { id: 'light', name: '光と影', fig: () => miniBoard({ lanterns: [2], pieces: [{ k: 'mirror', x: 2, y: 3, rot: 1 }], shadows: [{ k: 'kotsubu', x: 1, y: 3 }, { k: 'fuwa', x: 0, y: 3 }], beams: [{ pts: [[2, 4], [2, 3], [0, 3]] }], labels: [{ x: 1, y: 2.3, t: '−4' }, { x: 0, y: 2.3, t: `−${P - 4}` }] }), text: ['灯りの光は上へ進み、鏡で曲がる。', '影を倒すと、使った分だけ弱まって先へ進む（貫く）。', '倒せないと、そこで止まる。'] },
      { id: 'tele', name: '予告', fig: () => miniBoard({ h: 3, shadows: [{ k: 'fuwa', x: 1, y: 0 }, { k: 'hayate', x: 3, y: 1 }], labels: [{ x: 1, y: 1, t: '↓', size: 28 }, { x: 3, y: 2, t: '↓↓', size: 24 }] }), text: ['矢印は、照らした後に影が動く先。', '盤の上の端の小さな影は、次に出てくる影。', '赤い矢印は庭に着く影。先に倒す。'] },
      { id: 'hands', name: '手と準備', fig: () => svgWrap('<circle cx="30" cy="50" r="14" fill="#8affc1" stroke="#241a46" stroke-width="3"/><circle cx="62" cy="50" r="14" fill="#8affc1" stroke="#241a46" stroke-width="3"/><circle cx="94" cy="50" r="14" fill="#3b2f78" stroke="#241a46" stroke-width="3"/>', 170, '0 0 124 100'), text: [`1手番に、置く・回す・動かす・戻すを合わせて2手まで。3章で3手、5章で4手になる。`, 'この手番に置いた道具は、回しても動かしても手を使わない。', '波の最初の手番（準備）は手を数えない。'] },
      { id: 'colors', name: '色の殻と色づくり', fig: () => PIECE_FIG.merge(), text: ['色の殻は、同じ色の光でしか削れない。白い光も止まる。', 'プリズムで赤・緑・青に分ける（赤＝三角・緑＝四角・青＝丸の印）。', '紫＝赤＋青、黄＝赤＋緑。プリズム・鏡2枚・合わせ石を2×2に組む。'] },
      { id: 'rainbow', name: '虹を戻す（×2）', fig: () => PIECE_FIG.mergeRainbow(), text: ['分けた赤・緑・青を、合わせ石にそろえて入れると白に戻る。', `戻った白い光は強さ×${LIGHT.rainbow}。`, '3分の1ずつに分けた分を取り戻して、さらに強くなる。'] },
      { id: 'undo', name: '戻す・やり直す', fig: () => svgWrap('<path d="M70 30 A28 28 0 1 1 34 40" fill="none" stroke="#f0c860" stroke-width="9" stroke-linecap="round"/><path d="M20 26 L38 46 L44 22Z" fill="#f0c860"/>', 150), text: ['「この手番を戻す」で、照らす前ならいつでも元に戻る。', '右クリックで、盤の道具を手持ちへ戻せる。', '庭の命がなくなったら、その波の始めからやり直せる。'] },
    ],
  },
  {
    cat: '道具（開く章の順）',
    items: Object.entries(PIECES).sort((a, b) => a[1].open - b[1].open).map(([id, d]) => ({
      id,
      name: d.name,
      fig: PIECE_FIG[id] ?? (() => big(pieceSvg(id, 0))),
      text: [line(d.name, d.desc, d.note), `${d.open}章で開く。${d.rots > 1 ? '押すと向きが変わる。' : ''}`],
    })),
  },
  {
    cat: '強くする物',
    items: Object.entries(UPGRADES).map(([id, d]) => ({
      id: `up-${id}`,
      name: d.name,
      fig: () => big(upgradeSvg(id)),
      text: [line(d.name, d.desc), `${d.open}章から、波の終わりに選べる。${d.max ? `最大 ${d.max} 回。` : ''}`],
    })),
  },
  {
    cat: '影（出る章の順）',
    items: Object.entries(SHADOWS).filter(([, d]) => !d.boss).sort((a, b) => a[1].open - b[1].open).map(([id, d]) => ({
      id: `sh-${id}`,
      name: d.name,
      fig: () => big(shadowSvg(id, d.look, { shell: d.shell ?? 0 })),
      text: [`${d.open}章から。` + shadowLines(id)[0], ...shadowLines(id).slice(1, 3)],
    })),
  },
  {
    cat: '主（章の4つ目の波）',
    items: Object.entries(SHADOWS).filter(([, d]) => d.boss).sort((a, b) => a[1].boss - b[1].boss).map(([id, d]) => ({
      id: `sh-${id}`,
      name: d.name,
      fig: () => big(shadowSvg(id, d.look, { shell: d.shellCycle?.[0] ?? 0 })),
      text: [`${d.boss}章の主。` + shadowLines(id)[0], ...shadowLines(id).slice(1, 3)],
    })),
  },
  {
    cat: '章',
    items: CHAPTERS.map((c) => ({
      id: `ch-${c.id}`,
      name: `${c.id}章 ${c.name}`,
      fig: () => svgWrap(`<defs><linearGradient id="chg${c.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.sky[0]}"/><stop offset=".6" stop-color="${c.sky[1]}"/><stop offset="1" stop-color="${c.sky[2]}"/></linearGradient></defs><rect width="200" height="120" rx="12" fill="url(#chg${c.id})"/><path d="M0 92 Q50 70 100 88 T200 84 V120 H0Z" fill="#6aa86a" opacity=".85"/><text x="100" y="58" text-anchor="middle" font-size="22" font-weight="900" fill="#fff" stroke="#241a46" stroke-width="4" paint-order="stroke">${c.name}</text>`, 220, '0 0 200 120'),
      text: [c.fresh + '。', c.night ? `夜：届く長さ −${c.night}。` : '4つ目の波に主が出る。'],
    })),
  },
];
