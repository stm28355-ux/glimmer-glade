// ドラッグの後片付け（手順27）。合図が切れた時（pointercancel・捕まえが外れた・窓を離れた）も end が1回走る。
// 「次の押しを無視する」印は時間で消す（残ると、次の本物の押しが消える）。
export function onDrag(el, { start, move, end }) {
  let id = null;
  const finish = (e, cancel) => {
    if (id === null) return;
    try { el.releasePointerCapture(id); } catch { /* もう外れている */ }
    id = null;
    window.removeEventListener('blur', onBlur);
    end?.(e, cancel);
  };
  const onBlur = (e) => finish(e, true);
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || id !== null) return;
    if (start?.(e) === false) return;
    id = e.pointerId;
    el.setPointerCapture(id);
    window.addEventListener('blur', onBlur);
  });
  el.addEventListener('pointermove', (e) => { if (e.pointerId === id) move?.(e); });
  el.addEventListener('pointerup', (e) => { if (e.pointerId === id) finish(e, false); });
  el.addEventListener('pointercancel', (e) => { if (e.pointerId === id) finish(e, true); });
  el.addEventListener('lostpointercapture', (e) => { if (e.pointerId === id) finish(e, true); });
}

let ignoreUntil = 0;
export const ignoreNextClick = (ms = 300) => { ignoreUntil = performance.now() + ms; };
export const ignored = () => performance.now() < ignoreUntil;

// 絵のドラッグ（ブラウザ自体の）を止める
document.addEventListener('dragstart', (e) => { if (e.target instanceof HTMLImageElement) e.preventDefault(); });
