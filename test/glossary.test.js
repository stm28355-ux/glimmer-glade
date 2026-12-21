import test from 'node:test';
import assert from 'node:assert/strict';
import { GLOSSARY } from '../src/ui/glossary-data.js';
import { ACTS } from '../src/core/game.js';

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

test('行動は全部、用語集にある', () => {
  for (const a of Object.values(ACTS)) assert.ok(items.some((it) => it.name === a.name), a.name);
});
