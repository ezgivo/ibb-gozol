import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseProfile, PROFILE_OPTIONS, toggleProfile } from '../src/lib/profile.ts';

test('"Söylemek istemiyorum" diğer seçimleri temizler', () => {
  assert.deepEqual(toggleProfile(['colour', 'tunnel'], 'skip'), ['skip']);
  assert.deepEqual(toggleProfile(['skip'], 'colour'), ['colour']);
});

test('çoklu seçim açılıp kapanır', () => {
  assert.deepEqual(toggleProfile(['colour'], 'tunnel'), ['colour', 'tunnel']);
  assert.deepEqual(toggleProfile(['colour', 'tunnel'], 'colour'), ['tunnel']);
  assert.deepEqual(toggleProfile(['skip'], 'skip'), []);
});

test('kayıtlı değerde bilinmeyen kimlik atılır', () => {
  assert.equal(PROFILE_OPTIONS.length, 11);
  assert.deepEqual(parseProfile('colour,yok,total'), ['total', 'colour']);
  assert.deepEqual(parseProfile(null), []);
});
