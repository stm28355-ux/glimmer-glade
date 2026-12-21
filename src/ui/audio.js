// 小さな音（WebAudio でその場で作る）。音量と切る設定つき（手順10）。
// ブラウザは押す前に音を始めさせないので、最初の押しで wake() を呼ぶ。
let ctx = null;
let master = null;
let settings = { volume: 0.5, mute: false };
let last = 0;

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
export function play(kind) {
  if (!ctx || settings.mute || ctx.state !== 'running') return;
  const n = performance.now();
  if (n - last < 40) return;
  last = n;
  switch (kind) {
    case 'click': tone(660, 0, 0.04, { type: 'square', vol: 0.05 }); break;
    case 'ok': tone(880, 0, 0.08, { vol: 0.2 }); break;
    case 'big': [523, 659, 784].forEach((f, i) => tone(f, i * 0.06, 0.18, { vol: 0.22 })); break;
    case 'chapter': [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.3, { vol: 0.25 })); break;
    case 'no': tone(220, 0, 0.12, { type: 'square', vol: 0.06, slide: 0.8 }); break;
    default: break;
  }
}
