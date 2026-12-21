// 後ろの絵：章ごとの明るい空・遠くの丘と生け垣・ただよう光の粒（にぎやかの下地。どの画面にも出る）
import { CHAPTERS } from '../core/rules.js';
import { loop } from './test.js';

let ch = 1;
export const setBgChapter = (n) => { ch = n; };

export function startBg(canvas) {
  const ctx = canvas.getContext('2d');
  const motes = Array.from({ length: 46 }, (_, i) => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.6, s: 0.2 + Math.random() * 0.6, p: i }));
  let t = 0;
  function size() {
    const d = window.devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * d);
    canvas.height = Math.round(innerHeight * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }
  size();
  addEventListener('resize', size);
  loop((dt) => {
    t += dt / 1000;
    const w = innerWidth;
    const h = innerHeight;
    const sky = CHAPTERS[ch - 1].sky;
    const night = ch === 5;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, night ? '#2c2f7a' : sky[2]);
    g.addColorStop(0.55, sky[1]);
    g.addColorStop(1, sky[0]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // 夕日・月
    const sx = w * 0.82;
    const sy = h * (night ? 0.16 : 0.62);
    const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, h * 0.32);
    sg.addColorStop(0, night ? 'rgba(255,250,220,.95)' : 'rgba(255,245,200,.95)');
    sg.addColorStop(0.18, night ? 'rgba(255,250,220,.5)' : 'rgba(255,220,150,.55)');
    sg.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);
    // 星（夜と虹の泉の上のほう）
    if (night || ch >= 3) {
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 40; i++) {
        ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(t * 0.8 + i));
        ctx.beginPath(); ctx.arc(((i * 137) % 997) / 997 * w, ((i * 71) % 400) / 1000 * h, 1.2, 0, 6.3); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    // 遠くの丘（3重）
    const hills = night ? ['#4a4fa0', '#3e4590', '#343b80'] : ['rgba(170,140,210,.75)', 'rgba(130,170,140,.85)', 'rgba(100,150,110,.95)'];
    hills.forEach((col, k) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      const base = h * (0.72 + k * 0.09);
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 20) ctx.lineTo(x, base - Math.sin(x / (180 + k * 60) + k * 2) * h * 0.05 - Math.sin(x / 61 + k) * h * 0.012);
      ctx.lineTo(w, h);
      ctx.fill();
    });
    // 生け垣の丸い木
    ctx.fillStyle = night ? '#2c3570' : '#5f9a5a';
    for (let i = 0; i < 9; i++) {
      const x = ((i * 211) % 1000) / 1000 * w;
      const r = h * (0.04 + ((i * 7) % 5) * 0.008);
      ctx.beginPath(); ctx.arc(x, h * 0.9 - r * 0.4, r, 0, 6.3); ctx.fill();
    }
    // ただよう光の粒（ほたる）
    for (const m of motes) {
      const x = ((m.x + Math.sin(t * 0.2 + m.p) * 0.02) % 1) * w;
      const y = ((m.y - t * 0.01 * m.s + 10) % 1) * h;
      const a = 0.35 + 0.4 * Math.sin(t * 1.7 + m.p);
      const mg = ctx.createRadialGradient(x, y, 0, x, y, m.r * 4);
      mg.addColorStop(0, `rgba(255,250,200,${a})`);
      mg.addColorStop(1, 'rgba(255,250,200,0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(x, y, m.r * 4, 0, 6.3); ctx.fill();
    }
  });
}
