import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  canDescribe,
  canListen,
  deniedKeys,
  deniedMessage,
  listenDenied,
  type Statuses,
} from '../src/lib/permission-status.ts';
import { speechTimeoutMs } from '../src/lib/speech-timing.ts';

const all: Statuses = { camera: 'granted', microphone: 'granted', speech: 'granted', location: 'granted' };

test('tüm izinler açıkken açıklama yok', () => {
  assert.equal(deniedMessage(all), null);
  assert.equal(canDescribe(all), true);
  assert.equal(canListen(all), true);
});

test('reddedilen izinler sırayla açıklanır', () => {
  const statuses: Statuses = { ...all, camera: 'denied', location: 'denied' };
  assert.deepEqual(deniedKeys(statuses), ['camera', 'location']);
  assert.match(deniedMessage(statuses) ?? '', /^Kamera izni kapalı.*Konum izni kapalı/);
  assert.equal(canDescribe(statuses), false);
});

test('sesli soru için mikrofon ve konuşma tanıma gerekir', () => {
  assert.equal(canListen({ ...all, microphone: 'denied' }), false);
  assert.equal(canListen({ ...all, speech: 'undetermined' }), false);
});

test('sesli izin reddinde Ayarlar düğmesi gerekir', () => {
  assert.equal(listenDenied({ ...all, microphone: 'denied' }), true);
  assert.equal(listenDenied({ ...all, speech: 'denied' }), true);
  assert.equal(listenDenied({ ...all, speech: 'undetermined' }), false);
  assert.equal(listenDenied({ ...all, camera: 'denied', location: 'denied' }), false);
});

test('konuşma zaman aşımı metinle uzar', () => {
  assert.ok(speechTimeoutMs('a'.repeat(100)) > speechTimeoutMs('kısa'));
});
