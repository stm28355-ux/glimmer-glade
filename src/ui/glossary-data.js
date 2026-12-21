// 遊び方と用語集の中身（手順10）。図が先、文は3行まで。数は表から作る。
// 画面に依らない文字列だけなので、node のテストで中身を確かめられる（test/glossary.test.js）。
import { ACTS, CHAPTERS, opensAt } from '../core/game.js';
import { line, range, cost } from './format.js';

// 形の小さな絵（種類の違いは色と形の2つで。手順25）
export function shapeSvg(shape, color, size = 40) {
  const h = size / 2;
  const body = {
    circle: `<circle cx="${h}" cy="${h}" r="${h * 0.8}"/>`,
    triangle: `<polygon points="${h},${size * 0.1} ${size * 0.92},${size * 0.88} ${size * 0.08},${size * 0.88}"/>`,
    diamond: `<polygon points="${h},${size * 0.06} ${size * 0.94},${h} ${h},${size * 0.94} ${size * 0.06},${h}"/>`,
    square: `<rect x="${size * 0.12}" y="${size * 0.12}" width="${size * 0.76}" height="${size * 0.76}" rx="${size * 0.1}"/>`,
  }[shape] ?? '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="${color}" stroke="#1b1530" stroke-width="2">${body}</svg>`;
}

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
    const k = 1.12;
    return `<path d="M${x},${y} Q${c + (mx - c) * k},${c + (my - c) * k} ${x2},${y2}" fill="none" stroke="#f0c860" stroke-width="3" marker-end="url(#ar)" opacity=".8"/>`;
  }).join('');
  const nodes = pts.map(([x, y], i) => `<g><circle cx="${x}" cy="${y}" r="${size * 0.13}" fill="#2c2350" stroke="#f0c860" stroke-width="2"/>
    <text x="${x}" y="${y + 5}" text-anchor="middle" font-size="${size * 0.06}" fill="#fff">${steps[i]}</text></g>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <defs><marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0L10,5L0,10z" fill="#f0c860"/></marker></defs>
    ${arrows}${nodes}</svg>`;
}

// 分類 → 項目。項目は { id, name, fig: () => HTML, text: [最大3行] }
export const GLOSSARY = [
  {
    cat: '遊び方',
    items: [
      { id: 'cycle', name: 'ひとまわり', fig: () => cycleSvg(['行動', '点', '章']), text: ['行動して点を集める。', '目標の点で次の章へ。', '章ごとに、できることが1つ増える。'] },
    ],
  },
  {
    cat: '行動',
    items: Object.entries(ACTS).map(([id, a]) => ({
      id,
      name: a.name,
      fig: () => shapeSvg(a.shape, a.color, 120),
      text: [
        line(a.name, `${range(a.gain[0], a.gain[1])} 点`, a.cost ? `${cost(a.cost)} 点を払う` : ''),
        `${CHAPTERS[opensAt(id) - 1].name}で開く。`,
      ],
    })),
  },
];
