// 数字と補足の書き方は、ここの関数だけで作る（手順10）。画面で直に書かない。
// 倍率は小数1けた（×1.0）、払う物は −、増える物は ＋。名前は単独、補足は説明の後ろ。

export const num = (n) => Math.round(n).toLocaleString('ja-JP');
export const mult = (x) => `×${x.toFixed(1)}`;
export const gain = (n) => `＋${num(n)}`;
export const cost = (n) => `−${num(n)}`;
export const signed = (n) => (n < 0 ? cost(-n) : gain(n));
export const pct = (x) => `${Math.round(x * 100)}%`;
// 幅：同じなら1つだけ（＋8〜＋8 にしない）
export const range = (lo, hi, f = gain) => (lo === hi ? f(lo) : `${f(lo)}〜${f(hi)}`);

// 時間：45秒 / 4分05秒 / 1時間23分
export function time(sec) {
  const s = Math.max(0, Math.floor(sec));
  if (s < 60) return `${s}秒`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h) return `${h}時間${m}分`;
  return `${m}分${String(s % 60).padStart(2, '0')}秒`;
}

// 名前と説明：「名前：説明」。補足は説明の後ろに「。補足」で（名前の隣にかっこで付けない）
export const line = (name, desc, note = '') => `${name}：${desc}${note ? `。${note}` : ''}`;
