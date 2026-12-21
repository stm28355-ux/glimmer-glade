// 画面のコードが読めるか（名前のぶつかり・書き間違い）。画面のコードは DOM が要るので、ほかのテストは読み込まない。
// Phantom Parry 1.1.0 で、同じ名前の関数を足してゲームが起動しなくなったのを、ほかのテストは通した。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../src/ui/', import.meta.url));
for (const f of readdirSync(dir).filter((x) => x.endsWith('.js'))) {
  test(`画面のコードが読める：${f}`, () => {
    const r = spawnSync(process.execPath, ['--check', dir + f], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
  });
}
