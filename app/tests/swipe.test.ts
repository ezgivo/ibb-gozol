import assert from 'node:assert/strict';
import { test } from 'node:test';

import { swipeHandlers } from '../src/lib/swipe.ts';

function swipe(screenReaderOn: boolean, dx: number, dy = 0) {
  let opened = 0;
  const handlers = swipeHandlers(screenReaderOn, () => opened++);
  const claimed = handlers.onMoveShouldSetPanResponder(null, { dx, dy });
  handlers.onPanResponderRelease(null, { dx, dy });
  return { claimed, opened };
}

test('sağa kaydırma açar', () => {
  assert.deepEqual(swipe(false, 120, 10), { claimed: true, opened: 1 });
});

test('ekran okuyucu açıkken kaydırma devre dışıdır', () => {
  assert.deepEqual(swipe(true, 120), { claimed: false, opened: 0 });
});

test('sola, dikey ve kısa hareket açmaz', () => {
  assert.equal(swipe(false, -120).opened, 0);
  assert.equal(swipe(false, 80, 120).opened, 0);
  assert.equal(swipe(false, 30).opened, 0);
});
