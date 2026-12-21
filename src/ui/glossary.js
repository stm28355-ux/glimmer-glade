// 遊び方と用語集の窓（手順10）：左で分類と項目を選び、右に図と短い説明。
// 押しても一覧を作り直さず、勝手にスクロールしない（印を付け替えるだけ）。
import { GLOSSARY } from './glossary-data.js';
import { openDialog } from './dialog.js';

export function openGlossary(first = 'cycle', onClose) {
  const body = (el) => {
    el.classList.add('gl');
    el.innerHTML = `<nav class="gl-list">${GLOSSARY.map((g) => `<h3>${g.cat}</h3>${g.items.map((it) => `<button class="gl-item" data-act="gl:${it.id}" data-id="${it.id}">${it.name}</button>`).join('')}`).join('')}</nav>
      <article class="gl-view"><div class="gl-fig"></div><h3 class="gl-name"></h3><div class="gl-text"></div></article>`;
    const all = GLOSSARY.flatMap((g) => g.items);
    const show = (id) => {
      const it = all.find((x) => x.id === id) ?? all[0];
      el.querySelector('.gl-fig').innerHTML = it.fig();
      el.querySelector('.gl-name').textContent = it.name;
      el.querySelector('.gl-text').innerHTML = it.text.map((t) => `<p>${t}</p>`).join('');
      for (const b of el.querySelectorAll('.gl-item')) b.classList.toggle('on', b.dataset.id === it.id);
    };
    el.querySelector('.gl-list').addEventListener('click', (e) => { const b = e.target.closest('.gl-item'); if (b) show(b.dataset.id); });
    show(first);
  };
  return openDialog({ title: '遊び方と用語集', size: 'l', body, onClose });
}
