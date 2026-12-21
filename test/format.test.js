import test from 'node:test';
import assert from 'node:assert/strict';
import { mult, gain, cost, signed, time, line, num, range } from '../src/ui/format.js';

test('数字の書き方', () => {
  assert.equal(mult(1), '×1.0');
  assert.equal(mult(1.25), '×1.3');
  assert.equal(gain(3), '＋3');
  assert.equal(cost(3), '−3');
  assert.equal(signed(-2), '−2');
  assert.equal(num(12345), '12,345');
  assert.equal(range(8, 8), '＋8');
  assert.equal(range(1, 2), '＋1〜＋2');
});

test('時間の書き方', () => {
  assert.equal(time(45), '45秒');
  assert.equal(time(245), '4分05秒');
  assert.equal(time(4980), '1時間23分');
});

test('名前は単独、補足は説明の後ろ', () => {
  assert.equal(line('騎士', 'いちばん近い道', 'ふらふらにならない'), '騎士：いちばん近い道。ふらふらにならない');
});
