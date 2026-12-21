import test from 'node:test';
import assert from 'node:assert/strict';
import { auditShown } from '../src/core/audit.js';

test('見せる物の総点検に引っかかる物がない（手順21）', () => {
  assert.deepEqual(auditShown(), []);
});
