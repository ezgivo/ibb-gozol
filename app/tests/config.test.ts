import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const { expo } = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));

test('app.json temel ayarları', () => {
  assert.equal(expo.name, 'İBB GözOl');
  assert.equal(expo.ios.bundleIdentifier, 'com.ezgialcicek.gozol');
  assert.equal(expo.userInterfaceStyle, 'dark');
});
