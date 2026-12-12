import assert from 'node:assert/strict';
import { test } from 'node:test';

import { TimeoutError, withTimeout } from '../src/lib/timeout.ts';

const after = <T>(ms: number, value: T) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

test('a fast result passes through', async () => {
  assert.equal(await withTimeout(after(1, 'foto'), 100, 'geç'), 'foto');
});

test('the original error passes through', async () => {
  await assert.rejects(withTimeout(Promise.reject(new Error('kamera')), 100, 'geç'), /kamera/);
});

test('a promise that never settles is rejected', async () => {
  await assert.rejects(withTimeout(new Promise(() => {}), 10, 'geç'), TimeoutError);
});

test('a late result is handed over for cleanup', async () => {
  const late: string[] = [];
  await assert.rejects(withTimeout(after(30, 'foto'), 5, 'geç', (uri) => late.push(uri)), TimeoutError);
  await after(50, null);
  assert.deepEqual(late, ['foto']);
});
