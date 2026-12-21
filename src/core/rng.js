// 種から決まる乱数（mulberry32）。state に種を持たせ、[0〜1 の値, 次の種] を返す（書き換えない）
export function rand(seed) {
  let t = (seed + 0x6d2b79f5) >>> 0;
  const next = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}
