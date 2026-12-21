// 見せる物の総点検（手順22）。遊ぶ人に見せる物が、その時点で使える物だけか・余分がないかを調べる。
// 問題の一覧を返す。test/audit.test.js が「空であること」を見張る。
import { PIECES, UPGRADES, SHADOWS, CHAPTERS } from './rules.js';
import { genWave } from './game.js';

export function auditShown() {
  const out = [];
  const used = new Set();
  CHAPTERS.forEach((c, i) => {
    if (!c.fresh) out.push(`${c.name}：新しく増える判断が書いていない（手順17）`);
    if (i > 0 && c.hp <= CHAPTERS[i - 1].hp) out.push(`${c.name}：影の体力が前の章より小さい`);
    for (const k of Object.keys(c.roster)) {
      if (!SHADOWS[k]) out.push(`${c.name}：表にない影 ${k}`);
      else if (SHADOWS[k].open > c.id) out.push(`${c.name}：まだ開かない影 ${SHADOWS[k].name}`);
      used.add(k);
    }
    used.add(c.boss);
    for (const k of Object.keys(c.gift)) {
      if (!PIECES[k]) out.push(`${c.name}：表にない道具 ${k}`);
      else if (PIECES[k].open > c.id) out.push(`${c.name}：まだ開かない道具をもらう ${PIECES[k].name}`);
    }
    // 章の新しい道具は、章の始めにもらえるか、前から選べる
    for (const [k, d] of Object.entries(PIECES)) if (d.open === c.id && c.id > 1 && !c.gift[k] && !['puddle', 'lantern', 'seed'].includes(k)) out.push(`${c.name}：新しい道具 ${d.name} を章の始めにもらえない`);
    // 波に、その章で開いていない影が出ない
    for (let w = 1; w <= 4; w++) {
      for (const list of genWave(1, c.id, w)) for (const o of list) {
        const d = SHADOWS[o.kind];
        if ((d.open ?? d.boss) > c.id) out.push(`${c.name} 波${w}：まだ開かない影 ${d.name}`);
      }
    }
  });
  for (const [k, d] of Object.entries(SHADOWS)) if (!used.has(k) && !d.boss) out.push(`${d.name}：どの章にも出ない（使われない物）`);
  for (const [k, d] of Object.entries(PIECES)) if (!(d.open >= 1 && d.open <= CHAPTERS.length)) out.push(`${d.name}：どの章でも開かない`);
  for (const [k, d] of Object.entries(UPGRADES)) if (!(d.open >= 1 && d.open <= CHAPTERS.length)) out.push(`${d.name}：どの章でも開かない`);
  return out;
}
