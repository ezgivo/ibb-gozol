import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nextPhase } from '../src/lib/phase.ts';

test('konuşurken ve düşünürken dinlemez', () => {
  assert.equal(nextPhase('speaking', 'listen'), 'speaking');
  assert.equal(nextPhase('thinking', 'listen'), 'thinking');
  assert.equal(nextPhase('idle', 'listen'), 'listening');
});

test('bir tur: düşün, konuş, dinle', () => {
  let phase = nextPhase('idle', 'request');
  assert.equal(phase, 'thinking');
  phase = nextPhase(phase, 'speak');
  assert.equal(phase, 'speaking');
  phase = nextPhase(nextPhase(phase, 'spoken'), 'listen');
  assert.equal(phase, 'listening');
  assert.equal(nextPhase(phase, 'heard'), 'idle');
});

test('KONUŞ konuşmayı keser ama isteği kesmez', () => {
  assert.equal(nextPhase(nextPhase('speaking', 'interrupt'), 'listen'), 'listening');
  assert.equal(nextPhase('thinking', 'interrupt'), 'thinking');
  assert.equal(nextPhase('thinking', 'reset'), 'idle');
});
