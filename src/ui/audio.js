// 小さな音（WebAudio でその場で作る）。音量と切る設定つき（手順10）。
// ブラウザは押す前に音を始めさせないので、最初の押しで wake() を呼ぶ。
let ctx = null;
let master = null;
let settings = { volume: 0.5, mute: false };
let last = 0;
let lastHit = 0;

export function setAudio(o) {
  settings = { ...settings, ...o };
  if (master) master.gain.value = settings.mute ? 0 : settings.volume * 0.4;
}

export function wake() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.connect(ctx.destination);
    setAudio(settings);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

function tone(freq, start, dur, { type = 'triangle', vol = 0.5, slide = 0 } = {}) {
  if (!ctx || settings.mute) return;
  const t = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

// 鳴らす音の種類はゲームごとに足す（押した・決まった・大きな得点・章の区切り）
export function play(kind, n = 0) {
  if (!ctx || settings.mute || ctx.state !== 'running') return;
  const now = performance.now();
  if (kind !== 'hit' && kind !== 'kill' && now - last < 40) return;
  if ((kind === 'hit' || kind === 'kill') && now - lastHit < 35) return;
  if (kind === 'hit' || kind === 'kill') lastHit = now; else last = now;
  // 強い光ほど高い音
  const lift = Math.min(12, Math.log2(1 + n) * 1.6);
  const f = (base) => base * Math.pow(2, lift / 12);
  switch (kind) {
    case 'click': tone(660, 0, 0.04, { type: 'square', vol: 0.05 }); break;
    case 'select': tone(990, 0, 0.05, { vol: 0.12 }); break;
    case 'place': tone(520, 0, 0.06, { vol: 0.18 }); tone(780, 0.04, 0.08, { vol: 0.14 }); break;
    case 'rotate': tone(700, 0, 0.05, { type: 'sine', vol: 0.16, slide: 1.25 }); break;
    case 'back': tone(600, 0, 0.07, { vol: 0.14, slide: 0.7 }); break;
    case 'fire': [784, 988, 1175].forEach((x, i) => tone(x, i * 0.03, 0.35, { type: 'sine', vol: 0.12 })); break;
    case 'hit': tone(f(880), 0, 0.09, { type: 'triangle', vol: 0.16 }); break;
    case 'kill': tone(f(1046), 0, 0.12, { vol: 0.2 }); tone(f(1568), 0.05, 0.16, { type: 'sine', vol: 0.14 }); break;
    case 'block': tone(240, 0, 0.1, { type: 'square', vol: 0.06 }); break;
    case 'merge': [659, 880, 1319].forEach((x, i) => tone(x, i * 0.04, 0.25, { type: 'sine', vol: 0.15 })); break;
    case 'hurt': tone(300, 0, 0.25, { type: 'sawtooth', vol: 0.12, slide: 0.5 }); break;
    case 'ok': tone(880, 0, 0.08, { vol: 0.2 }); break;
    case 'big': [523, 659, 784].forEach((x, i) => tone(x, i * 0.06, 0.18, { vol: 0.22 })); break;
    case 'clear': [523, 659, 784, 1047, 1319].forEach((x, i) => tone(x, i * 0.08, 0.3, { vol: 0.2 })); break;
    case 'chapter': [523, 659, 784, 1047].forEach((x, i) => tone(x, i * 0.1, 0.3, { vol: 0.25 })); break;
    case 'lose': [392, 330, 262].forEach((x, i) => tone(x, i * 0.14, 0.35, { vol: 0.18 })); break;
    case 'no': tone(220, 0, 0.12, { type: 'square', vol: 0.06, slide: 0.8 }); break;
    default: break;
  }
}
