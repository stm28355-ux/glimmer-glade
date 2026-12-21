import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOSSARY } from '../src/ui/glossary-data.js';
import { PIECES, SHADOWS, UPGRADES, CHAPTERS } from '../src/core/rules.js';

const items = GLOSSARY.flatMap((g) => g.items);

test('用語集の項目は、図があり、説明は3行まで', () => {
  for (const it of items) {
    assert.match(it.fig(), /<svg/, it.name);
    assert.ok(it.text.length >= 1 && it.text.length <= 3, it.name);
  }
});

test('先頭は遊びのサイクルの図', () => {
  assert.equal(items[0].id, 'cycle');
});

test('道具・強くする物・影・主・章は全部、用語集にある', () => {
  for (const d of [...Object.values(PIECES), ...Object.values(UPGRADES), ...Object.values(SHADOWS)]) assert.ok(items.some((it) => it.name === d.name), d.name);
  for (const c of CHAPTERS) assert.ok(items.some((it) => it.name.includes(c.name)), c.name);
});

test('項目の id は重ならない', () => {
  assert.equal(new Set(items.map((it) => it.id)).size, items.length);
});
