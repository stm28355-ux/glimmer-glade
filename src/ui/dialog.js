// 窓（ダイアログ）。開く・閉じるは、この2つの関数だけを通す（手順13）。
// ×・Esc・窓の外・ボタン、どれで閉じても onClose が1回だけ走る（続きが飛ばない）。
// 大きさは決まった3つ（s・m・l）で、中身はその中で流す（中身で窓が動かない。手順26）。
let current = null;

export function openDialog({ title, size = 'm', body, buttons = [], onClose } = {}) {
  closeDialog('replace');
  const opened = performance.now();
  const root = document.getElementById('dialog-root');
  const wrap = document.createElement('div');
  wrap.className = 'dlg-back';
  wrap.innerHTML = `<section class="dlg dlg-${size} frame" role="dialog" aria-label="${title}">
    <header class="dlg-head"><h2>${title}</h2><button class="dlg-x" data-act="close" aria-label="閉じる">×</button></header>
    <div class="dlg-body"></div>
    <footer class="dlg-foot"></footer></section>`;
  const bodyEl = wrap.querySelector('.dlg-body');
  if (typeof body === 'string') bodyEl.innerHTML = body;
  else if (body) body(bodyEl);
  const foot = wrap.querySelector('.dlg-foot');
  for (const b of buttons) {
    const el = document.createElement('button');
    el.className = `btn ${b.main ? 'btn-main' : ''}`;
    el.textContent = b.label;
    el.dataset.act = b.act || 'dlg-btn';
    // 出た直後の押しは受けない（前の画面の押しが残って進むのを防ぐ。0.2 秒＝人が見てから押す速さの下限）
    el.addEventListener('click', () => { if (performance.now() - opened < 200) return; b.onClick?.(); if (b.close !== false) closeDialog(b.act || 'button'); });
    foot.append(el);
  }
  wrap.addEventListener('pointerdown', (e) => { if (e.target === wrap) closeDialog('outside'); });
  wrap.querySelector('.dlg-x').addEventListener('click', () => closeDialog('x'));
  root.append(wrap);
  document.body.dataset.dialog = title; // 操作の記録（playlog.js）が、どの窓の中の操作かを知るため
  current = { wrap, onClose, bodyEl };
  return bodyEl;
}

export function closeDialog(reason = 'close') {
  if (!current) return;
  const { wrap, onClose } = current;
  current = null;
  wrap.remove();
  delete document.body.dataset.dialog;
  onClose?.(reason);
}

export const dialogOpen = () => !!current;
export const dialogBody = () => current?.bodyEl ?? null;

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && current) closeDialog('esc'); });
