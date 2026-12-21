// 絵（SVG の文字列）。盤の canvas では一度だけ絵にして使い回し、用語集・手持ち・選ぶ画面ではそのまま埋める。
// 画面に依らない文字列だけなので、node のテストでも呼べる。道具は物なので顔なし、影は可愛い生き物なので顔あり。
import { COLORS } from '../core/rules.js';

let uid = 0;

// 色の印（色が見分けにくい人のため、色と形の2つで）：赤＝三角・緑＝四角・青＝丸。混ざった色は2つ並べる
export function colorGlyph(c, x, y, r, stroke = '#241a46') {
  const parts = [];
  if (c & 1) parts.push((px) => `<polygon points="${px},${y - r} ${px + r * 0.95},${y + r * 0.75} ${px - r * 0.95},${y + r * 0.75}" fill="#ff5a6e" stroke="${stroke}" stroke-width="${r * 0.28}" stroke-linejoin="round"/>`);
  if (c & 2) parts.push((px) => `<rect x="${px - r * 0.8}" y="${y - r * 0.8}" width="${r * 1.6}" height="${r * 1.6}" rx="${r * 0.2}" fill="#5ee07a" stroke="${stroke}" stroke-width="${r * 0.28}"/>`);
  if (c & 4) parts.push((px) => `<circle cx="${px}" cy="${y}" r="${r * 0.85}" fill="#5aa8ff" stroke="${stroke}" stroke-width="${r * 0.28}"/>`);
  if (c === 7 || !parts.length) return '';
  const gap = r * 2.1;
  return parts.map((f, i) => f(x + (i - (parts.length - 1) / 2) * gap)).join('');
}
const OUT = '#241a46';

export function svgWrap(inner, size = 100, vb = '0 0 100 100') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${vb}">${inner}</svg>`;
}

const ground = (w = 26) => `<ellipse cx="50" cy="88" rx="${w}" ry="6" fill="#1a0f3a" opacity=".28"/>`;

// ---- 道具 ----
function slab(id, angle, { fill, back = null, front = 0, half = false }) {
  // 横向きの板を描いてから回す。front：1＝下の面が金、−1＝上の面が金
  const g = `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="${fill}"/><stop offset="1" stop-color="#7aa8d8"/></linearGradient>`;
  let body;
  if (back) {
    const gy = front > 0 ? 50 : 40;
    const by = front > 0 ? 41 : 51;
    body = `<rect x="8" y="${by}" width="84" height="9" rx="3" fill="#4a3320" stroke="${OUT}" stroke-width="2.5"/>
      <rect x="8" y="${gy}" width="84" height="10" rx="4" fill="url(#${id}g)" stroke="${OUT}" stroke-width="3"/>
      <rect x="16" y="${gy + 2.5}" width="56" height="3" rx="1.5" fill="#fff8d0" opacity=".9"/>
      <circle cx="78" cy="${gy + 5}" r="2.4" fill="#fff"/>`;
  } else {
    body = `<rect x="8" y="42" width="84" height="16" rx="5" fill="url(#${id})" stroke="${OUT}" stroke-width="3" ${half ? 'stroke-dasharray="7 4" fill-opacity=".55"' : ''}/>
      <rect x="15" y="45.5" width="58" height="3.5" rx="1.75" fill="#fff" opacity="${half ? 0.55 : 0.95}"/>
      ${half ? '<line x1="14" y1="53" x2="86" y2="53" stroke="#fff" stroke-width="2" stroke-dasharray="4 5" opacity=".8"/>' : '<circle cx="80" cy="49" r="2.5" fill="#fff"/>'}`;
  }
  const gold = `<linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#ffc63a"/><stop offset="1" stop-color="#c98a10"/></linearGradient>`;
  return `<defs>${g}${gold}</defs><g transform="rotate(${angle} 50 50)">${body}</g>`;
}

export function pieceSvg(kind, rot = 0, size = 100) {
  const id = `p${uid++}`;
  let inner = '';
  switch (kind) {
    case 'mirror':
      inner = ground() + slab(id, rot === 0 ? -45 : 45, { fill: '#cfe8ff' });
      break;
    case 'half':
      inner = ground() + slab(id, rot === 0 ? -45 : 45, { fill: '#b8f0ff', half: true });
      break;
    case 'gold':
      inner = ground() + slab(id, rot % 2 === 0 ? -45 : 45, { fill: '#ffcf4a', back: true, front: rot < 2 ? 1 : -1 });
      break;
    case 'lens':
      inner = `${ground(22)}<defs><radialGradient id="${id}" cx=".38" cy=".35" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#fff2c0" stop-opacity=".85"/><stop offset="1" stop-color="#ffd46a" stop-opacity=".7"/></radialGradient></defs>
        <circle cx="50" cy="50" r="30" fill="url(#${id})" stroke="#c98a10" stroke-width="6"/>
        <circle cx="50" cy="50" r="30" fill="none" stroke="${OUT}" stroke-width="2.5"/>
        <circle cx="50" cy="50" r="23" fill="none" stroke="#fff" stroke-width="1.5" opacity=".6"/>
        <path d="M33 42 A18 18 0 0 1 46 31" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`;
      break;
    case 'prism':
      inner = `${ground(28)}<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e6ccff"/><stop offset="1" stop-color="#9f7ae8"/></linearGradient></defs>
        <polygon points="50,12 88,80 12,80" fill="url(#${id})" stroke="${OUT}" stroke-width="3.5" stroke-linejoin="round"/>
        <line x1="50" y1="52" x2="28" y2="76" stroke="#5ee07a" stroke-width="3.5" stroke-linecap="round" opacity=".85"/>
        <line x1="50" y1="52" x2="50" y2="78" stroke="#ff5a6e" stroke-width="3.5" stroke-linecap="round" opacity=".85"/>
        <line x1="50" y1="52" x2="72" y2="76" stroke="#5aa8ff" stroke-width="3.5" stroke-linecap="round" opacity=".85"/>
        <polygon points="50,20 58,36 42,36" fill="#fff" opacity=".85"/>`;
      break;
    case 'merge':
      inner = `${ground(24)}<defs><radialGradient id="${id}" cx=".4" cy=".35" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#ffb4e0"/><stop offset="1" stop-color="#d0509a"/></radialGradient></defs>
        <g transform="rotate(${rot * 90} 50 50)">
          <polygon points="50,6 62,24 38,24" fill="#ffe0f2" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/>
          <polygon points="50,20 72,30 80,52 70,74 50,82 30,74 20,52 28,30" fill="url(#${id})" stroke="${OUT}" stroke-width="3.5" stroke-linejoin="round"/>
          <polygon points="50,20 72,30 50,48 28,30" fill="#fff" opacity=".35"/>
          <line x1="50" y1="48" x2="50" y2="82" stroke="#fff" stroke-width="2" opacity=".45"/>
        </g>
        <circle cx="50" cy="51" r="7" fill="#fff" opacity=".9"/>`;
      break;
    case 'seed':
      inner = `${ground(22)}<defs><radialGradient id="${id}"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#fff6a0"/><stop offset="1" stop-color="#ffe060" stop-opacity="0"/></radialGradient></defs>
        <ellipse cx="50" cy="80" rx="22" ry="8" fill="#8a5a3a" stroke="${OUT}" stroke-width="3"/>
        <path d="M50 79 C50 66 50 56 50 44" stroke="#4fae4a" stroke-width="5" fill="none" stroke-linecap="round"/>
        <path d="M50 64 C38 64 28 56 26 46 C38 46 48 52 50 64Z" fill="#7fd860" stroke="${OUT}" stroke-width="2.5"/>
        <path d="M50 58 C62 58 72 50 74 40 C62 40 52 46 50 58Z" fill="#9be15d" stroke="${OUT}" stroke-width="2.5"/>
        <circle cx="50" cy="36" r="20" fill="url(#${id})"/>
        <circle cx="50" cy="36" r="8" fill="#fffbe0" stroke="#e0b020" stroke-width="2.5"/>`;
      break;
    case 'puddle':
      inner = `<defs><radialGradient id="${id}" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#bfe8ff"/><stop offset="1" stop-color="#3f8fd8"/></radialGradient></defs>
        <path d="M14 60 C14 44 34 40 50 42 C70 40 88 46 86 60 C88 74 66 80 50 78 C30 80 12 74 14 60Z" fill="url(#${id})" stroke="${OUT}" stroke-width="3"/>
        <ellipse cx="50" cy="60" rx="20" ry="7" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/>
        <ellipse cx="50" cy="60" rx="9" ry="3" fill="none" stroke="#fff" stroke-width="2" opacity=".8"/>
        <ellipse cx="34" cy="52" rx="6" ry="2" fill="#fff" opacity=".8"/>`;
      break;
    case 'lantern':
      inner = `<defs><radialGradient id="${id}"><stop offset="0" stop-color="#fff8d8"/><stop offset=".5" stop-color="#ffd070"/><stop offset="1" stop-color="#ff9a3a"/></radialGradient>
        <radialGradient id="${id}h"><stop offset="0" stop-color="#ffe9a0" stop-opacity=".8"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient></defs>
        <circle cx="50" cy="44" r="40" fill="url(#${id}h)"/>
        <rect x="36" y="80" width="28" height="10" rx="2" fill="#a89cc8" stroke="${OUT}" stroke-width="3"/>
        <rect x="44" y="64" width="12" height="18" fill="#bfb4dc" stroke="${OUT}" stroke-width="3"/>
        <rect x="30" y="34" width="40" height="30" rx="4" fill="url(#${id})" stroke="${OUT}" stroke-width="3.5"/>
        <line x1="50" y1="34" x2="50" y2="64" stroke="#c46a20" stroke-width="2" opacity=".5"/>
        <path d="M22 36 L50 18 L78 36 Z" fill="#7a6ab8" stroke="${OUT}" stroke-width="3.5" stroke-linejoin="round"/>
        <circle cx="50" cy="15" r="4" fill="#ffd070" stroke="${OUT}" stroke-width="2.5"/>`;
      break;
    default:
      inner = `<circle cx="50" cy="50" r="30" fill="#888"/>`;
  }
  return svgWrap(inner, size);
}

// ---- 強くする物 ----
export function upgradeSvg(kind, size = 100) {
  const id = `u${uid++}`;
  let inner = '';
  switch (kind) {
    case 'oil':
      inner = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="1" stop-color="#e08a20"/></linearGradient></defs>
        ${ground(22)}<path d="M50 14 C62 34 74 48 74 62 C74 76 63 86 50 86 C37 86 26 76 26 62 C26 48 38 34 50 14Z" fill="url(#${id})" stroke="${OUT}" stroke-width="3.5"/>
        <path d="M38 60 C38 52 42 46 46 42" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".85"/>
        <text x="50" y="72" text-anchor="middle" font-size="22" font-weight="bold" fill="${OUT}">＋</text>`;
      break;
    case 'wick':
      inner = `${ground(22)}<rect x="34" y="40" width="32" height="46" rx="6" fill="#fff4dc" stroke="${OUT}" stroke-width="3.5"/>
        <path d="M50 40 L50 30" stroke="${OUT}" stroke-width="3"/>
        <path d="M50 8 C58 18 60 24 50 32 C40 24 42 18 50 8Z" fill="#ffb347" stroke="${OUT}" stroke-width="2.5"/>
        <path d="M30 60 H70 M30 70 H70" stroke="#e8c890" stroke-width="2"/>
        <path d="M78 30 L88 30 M83 25 L83 35" stroke="#ffe08a" stroke-width="4" stroke-linecap="round"/>`;
      break;
    case 'life':
      inner = `${ground(22)}${heartPath('#ff6f91')}<text x="50" y="60" text-anchor="middle" font-size="22" font-weight="bold" fill="#fff">＋2</text>`;
      break;
    case 'hand':
      inner = `${ground(24)}${[26, 50, 74].map((x, i) => `<polygon points="${x},${38 + i % 2 * 6} ${x + 12},${54 + i % 2 * 6} ${x},${70 + i % 2 * 6} ${x - 12},${54 + i % 2 * 6}" fill="${i === 2 ? '#8affc1' : '#bfffe0'}" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/>`).join('')}
        <path d="M74 14 L86 14 M80 8 L80 20" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M74 14 L86 14 M80 8 L80 20" stroke="${OUT}" stroke-width="1.5" stroke-linecap="round" opacity=".5"/>`;
      break;
    default:
      inner = '';
  }
  return svgWrap(inner, size);
}

const heartPath = (fill) => `<path d="M50 84 C20 64 12 48 12 36 C12 24 22 16 32 16 C40 16 46 20 50 28 C54 20 60 16 68 16 C78 16 88 24 88 36 C88 48 80 64 50 84Z" fill="${fill}" stroke="${OUT}" stroke-width="4"/><path d="M26 34 C26 28 30 24 36 24" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>`;
export const heartSvg = (full = true, size = 22) => svgWrap(heartPath(full ? '#ff6f91' : '#4a3d6e'), size);

// ---- 影（可愛い丸い生き物。顔あり）----
const BODY = { top: '#8b78dc', mid: '#5e4db0', bot: '#3a2d7c' };
function eyes(cx, cy, gap, r, blink, sleepy = false) {
  if (blink) return `<path d="M${cx - gap - r} ${cy} q${r} ${r * 0.6} ${r * 2} 0 M${cx + gap - r} ${cy} q${r} ${r * 0.6} ${r * 2} 0" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  const e = (x) => `<ellipse cx="${x}" cy="${cy}" rx="${r}" ry="${sleepy ? r * 0.7 : r * 1.15}" fill="#fff"/>
    <ellipse cx="${x + 0.5}" cy="${cy + (sleepy ? 1 : 1.5)}" rx="${r * 0.58}" ry="${sleepy ? r * 0.45 : r * 0.7}" fill="#1e1540"/>
    <circle cx="${x - r * 0.3}" cy="${cy - r * 0.35}" r="${r * 0.28}" fill="#fff"/>`;
  return e(cx - gap) + e(cx + gap);
}
const cheeks = (cx, cy, gap) => `<ellipse cx="${cx - gap}" cy="${cy}" rx="5" ry="3" fill="#ff9ac8" opacity=".55"/><ellipse cx="${cx + gap}" cy="${cy}" rx="5" ry="3" fill="#ff9ac8" opacity=".55"/>`;
const mouth = (cx, cy) => `<path d="M${cx - 4} ${cy} q4 4 8 0" stroke="#1e1540" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;

export function shadowSvg(kind, look, { shell = 0, rot = 0, blink = false } = {}, size = 100) {
  const id = `s${uid++}`;
  const grad = `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${BODY.top}"/><stop offset=".55" stop-color="${BODY.mid}"/><stop offset="1" stop-color="${BODY.bot}"/></linearGradient>`;
  const stroke = `stroke="${OUT}" stroke-width="3.5" stroke-linejoin="round"`;
  let body = '';
  let face = '';
  let extra = '';
  let under = ground(24);
  const round = (cx, cy, rx, ry) => `<path d="M${cx - rx} ${cy} C${cx - rx} ${cy - ry * 1.15} ${cx + rx} ${cy - ry * 1.15} ${cx + rx} ${cy} C${cx + rx} ${cy + ry * 0.9} ${cx + rx * 0.6} ${cy + ry} ${cx} ${cy + ry} C${cx - rx * 0.6} ${cy + ry} ${cx - rx} ${cy + ry * 0.9} ${cx - rx} ${cy}Z" fill="url(#${id})" ${stroke}/>`;
  switch (look) {
    case 'round':
      body = round(50, 56, 28, 26) + `<path d="M40 30 q4 -10 10 -4 q4 -8 10 2" stroke="${BODY.top}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
      face = eyes(50, 54, 10, 6, blink) + cheeks(50, 64, 17) + mouth(50, 66);
      break;
    case 'drop':
      body = `<path d="M50 88 C30 88 22 72 26 58 C30 44 42 30 50 14 C58 30 70 44 74 58 C78 72 70 88 50 88Z" fill="url(#${id})" ${stroke}/>
        <path d="M14 30 L26 40 M10 46 L22 52 M86 30 L74 40" stroke="#c9bfff" stroke-width="3" stroke-linecap="round" opacity=".8"/>`;
      face = eyes(50, 64, 9, 5.5, blink) + cheeks(50, 74, 15);
      break;
    case 'big':
      under = ground(32);
      body = round(50, 54, 38, 34);
      face = eyes(50, 52, 13, 7, blink, true) + cheeks(50, 66, 22) + mouth(50, 68);
      break;
    case 'small':
      under = ground(16);
      body = round(50, 64, 18, 17);
      face = eyes(50, 63, 7, 4, blink) + cheeks(50, 70, 11);
      break;
    case 'helm':
      body = round(50, 58, 28, 25) + `<path d="M22 50 C22 26 78 26 78 50 L78 54 L22 54Z" fill="#b8c2d8" ${stroke}/><path d="M28 44 C30 34 42 30 50 30" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/><rect x="46" y="22" width="8" height="10" rx="3" fill="#ff7a8a" stroke="${OUT}" stroke-width="2.5"/>`;
      face = eyes(50, 63, 10, 5.5, blink) + cheeks(50, 72, 17);
      break;
    case 'jelly':
      body = `<path d="M22 56 C22 24 78 24 78 56 L78 70 q-7 10 -14 0 q-7 10 -14 0 q-7 10 -14 0 q-7 10 -14 0Z" fill="url(#${id})" ${stroke}/>`;
      face = eyes(50, 50, 10, 6, blink) + cheeks(50, 60, 17) + mouth(50, 62);
      break;
    case 'shell':
      body = round(50, 58, 24, 22);
      face = eyes(50, 57, 9, 5, blink) + cheeks(50, 66, 15);
      break;
    case 'mirror': {
      body = round(50, 58, 27, 25);
      face = eyes(50, 50, 10, 5.5, blink) + cheeks(50, 60, 17);
      const a = rot === 0 ? -45 : 45;
      extra = `<g transform="rotate(${a} 50 56)"><rect x="12" y="51" width="76" height="11" rx="4" fill="#e6f4ff" stroke="${OUT}" stroke-width="3"/><rect x="18" y="53.5" width="50" height="3" rx="1.5" fill="#fff"/></g>`;
      break;
    }
    case 'puff':
      under = ground(32);
      body = `<path d="M20 60 C10 56 12 40 24 40 C24 26 42 22 48 30 C54 20 74 24 74 38 C88 38 92 56 80 62 C86 74 72 84 62 78 C56 88 40 88 36 80 C24 84 12 72 20 60Z" fill="url(#${id})" ${stroke}/>`;
      face = eyes(50, 54, 11, 6, blink) + `<ellipse cx="32" cy="64" rx="7" ry="4.5" fill="#ff9ac8" opacity=".7"/><ellipse cx="68" cy="64" rx="7" ry="4.5" fill="#ff9ac8" opacity=".7"/>` + `<ellipse cx="50" cy="68" rx="4" ry="3" fill="#1e1540"/>`;
      break;
    default: {
      // 主：大きな体と冠
      under = ground(34);
      const crown = (c) => `<path d="M30 24 L36 6 L44 18 L50 2 L56 18 L64 6 L70 24Z" fill="${c}" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/><circle cx="50" cy="14" r="3" fill="#ff5a8a"/>`;
      body = round(50, 56, 38, 34);
      face = eyes(50, 52, 13, 7, blink) + cheeks(50, 66, 22) + mouth(50, 69);
      if (look === 'boss1') extra = crown('#ffd34a');
      if (look === 'boss2') extra = `<path d="M14 50 C14 14 86 14 86 50 L86 56 L14 56Z" fill="#9aa6c2" ${stroke}/><path d="M24 22 L18 6 L34 16 M76 22 L82 6 L66 16" fill="#9aa6c2" ${stroke}/><path d="M24 42 C26 30 38 24 50 24" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      if (look === 'boss3') {
        face = eyes(50, 66, 11, 6, blink) + cheeks(50, 77, 18);
        body = `<ellipse cx="50" cy="70" rx="34" ry="18" fill="url(#${id})" ${stroke}/>`;
        extra = `${colorGlyph(shell, 50, 10, 8)}<path d="M18 62 C18 22 82 22 82 62Z" fill="${shell ? COLORS[shell].css : '#ddd'}" ${stroke}/><path d="M34 58 L40 38 L60 38 L66 58 M40 38 L50 28 L60 38" stroke="${OUT}" stroke-width="2.5" fill="none" opacity=".6"/><path d="M28 50 C30 40 36 34 44 32" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"/>`;
      }
      if (look === 'boss4') {
        const a = rot === 0 ? -45 : 45;
        extra = `${crown('#e6f4ff')}<g transform="rotate(${a} 50 58)"><rect x="6" y="52" width="88" height="12" rx="4" fill="#e6f4ff" stroke="${OUT}" stroke-width="3"/><rect x="12" y="54.5" width="60" height="3.5" rx="1.5" fill="#fff"/></g>`;
      }
      if (look === 'boss5') extra = `${colorGlyph(shell, 84, 70, 7)}<path d="M26 26 L32 4 L42 20 L50 0 L58 20 L68 4 L74 26Z" fill="#ffe680" stroke="${OUT}" stroke-width="3" stroke-linejoin="round"/><circle cx="50" cy="10" r="4" fill="#fff"/><circle cx="24" cy="40" r="2.5" fill="#fff"/><circle cx="78" cy="34" r="2" fill="#fff"/>`;
    }
  }
  let shellG = '';
  if (shell && look !== 'boss3') {
    const c = COLORS[shell].css;
    shellG = `<circle cx="50" cy="54" r="40" fill="${c}" fill-opacity=".28" stroke="${c}" stroke-width="5"/><circle cx="50" cy="54" r="40" fill="none" stroke="${OUT}" stroke-width="2"/><path d="M24 38 C28 28 36 22 46 20" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/>${colorGlyph(shell, 50, 14, 14)}`;
  }
  return svgWrap(`<defs>${grad}</defs>${under}${body}${face}${extra}${shellG}`, size);
}
