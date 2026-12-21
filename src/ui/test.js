// 確かめのための仕組み（手順9）。?test でだけ動く。
// - ?test=場面名 で、その場面から始める（SCENES に足していく。tools/shots.mjs が全部を撮る）
// - 時計の早送りと時間飛ばし（待たずに確かめる）
// - 毎フレームの呼び出しは、rAF が 50ms 来なければ setTimeout で進める（ペインが隠れても止まらない）
const params = new URLSearchParams(location.search);
export const TEST = params.has('test');
export const SCENE = params.get('test') || '';

// 場面：名前 → { note, state(game) } を main.js で登録する
export const SCENES = {};
export function scene(name, note, setup) { SCENES[name] = { note, setup }; }

// 時計
let anchorReal = Date.now();
let anchorGame = anchorReal;
let speed = 1;
export const now = () => Math.floor(anchorGame + (Date.now() - anchorReal) * speed);
export function setSpeed(x) { if (TEST) { anchorGame = now(); anchorReal = Date.now(); speed = x; } }
export function skip(ms) { if (TEST) anchorGame += ms; }

// 毎フレーム（dt はミリ秒）
export function loop(fn) {
  let lastT = performance.now();
  let raf = 0;
  let timer = 0;
  const tick = () => {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    const t = performance.now();
    const dt = Math.min(1000, t - lastT);
    lastT = t;
    fn(dt);
    raf = requestAnimationFrame(tick);
    timer = setTimeout(tick, 50);
  };
  raf = requestAnimationFrame(tick);
  timer = setTimeout(tick, 50);
}
