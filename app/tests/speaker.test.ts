import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createSpeaker, type SpeakerDeps } from '../src/lib/speaker.ts';

function fake(overrides: Partial<SpeakerDeps> = {}) {
  const spoken: string[] = [];
  const deps: SpeakerDeps = {
    fetchAudio: async () => new ArrayBuffer(1),
    playAudio: async (_audio, text) => void spoken.push(`natural:${text}`),
    speakSystem: async (text) => void spoken.push(`ios:${text}`),
    ...overrides,
  };
  return { spoken, deps };
}

/** A request that only ends when it is aborted. */
const hanging = (_text: string, signal: AbortSignal) =>
  new Promise<ArrayBuffer>((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));

test('/tts yanıt verirse doğal ses çalınır', async () => {
  const { spoken, deps } = fake();
  await createSpeaker(deps).speak('merhaba');
  assert.deepEqual(spoken, ['natural:merhaba']);
});

test('/tts hata verirse iOS sesi okur', async () => {
  const { spoken, deps } = fake({ fetchAudio: async () => Promise.reject(new Error('503')) });
  await createSpeaker(deps).speak('merhaba');
  assert.deepEqual(spoken, ['ios:merhaba']);
});

test('/tts geç kalırsa istek iptal edilir ve iOS sesi okur', async () => {
  let signal: AbortSignal | undefined;
  const { spoken, deps } = fake({
    fetchAudio: (text, s) => {
      signal = s;
      return hanging(text, s);
    },
  });
  await createSpeaker(deps, 10).speak('merhaba');
  assert.deepEqual(spoken, ['ios:merhaba']);
  assert.equal(signal?.aborted, true);
});

test('ses çalınamazsa iOS sesi okur', async () => {
  const { spoken, deps } = fake({ playAudio: async () => Promise.reject(new Error('çalınamadı')) });
  await createSpeaker(deps).speak('merhaba');
  assert.deepEqual(spoken, ['ios:merhaba']);
});

test('beklerken durdurulan konuşma hiç okunmaz', async () => {
  const { spoken, deps } = fake({ fetchAudio: hanging });
  const speaker = createSpeaker(deps);
  const speech = speaker.speak('merhaba');
  speaker.stop();
  await speech;
  assert.deepEqual(spoken, []);
});

test('yeni konuşma eskisini keser', async () => {
  const { spoken, deps } = fake({
    fetchAudio: (text, signal) => (text === 'eski' ? hanging(text, signal) : Promise.resolve(new ArrayBuffer(1))),
  });
  const speaker = createSpeaker(deps);
  const old = speaker.speak('eski');
  await speaker.speak('yeni');
  await old;
  assert.deepEqual(spoken, ['natural:yeni']);
});

test('sistem sesi istenirse /tts çağrılmaz', async () => {
  const { spoken, deps } = fake({ fetchAudio: () => assert.fail('çağrılmamalı') });
  await createSpeaker(deps).speak('merhaba', { systemVoice: true });
  assert.deepEqual(spoken, ['ios:merhaba']);
});

for (const [voice, systemVoice] of [['doğal ses', false], ['iOS sesi', true]] as const) {
  test(`AI konuşurken KONUŞ (stop) ${voice} çalmasını keser`, async () => {
    let playing: AbortSignal | undefined;
    const untilStopped = (signal: AbortSignal) =>
      new Promise<void>((resolve) => {
        playing = signal;
        signal.addEventListener('abort', () => resolve());
      });
    const { spoken, deps } = fake({
      playAudio: (_audio, _text, signal) => untilStopped(signal),
      speakSystem: (text, signal) => (systemVoice ? untilStopped(signal) : assert.fail(`iOS okumamalı: ${text}`)),
    });
    const speaker = createSpeaker(deps);
    const speech = speaker.speak('uzun yanıt', { systemVoice });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(playing?.aborted, false);
    speaker.stop();
    assert.equal(playing?.aborted, true);
    await speech;
    assert.deepEqual(spoken, []);
  });
}

test('başlamadan durdurulan konuşma sonradan başlamaz', async () => {
  const { spoken, deps } = fake();
  const speaker = createSpeaker(deps);
  const since = speaker.ticket();
  speaker.stop();
  await speaker.speak('eski', { since });
  assert.deepEqual(spoken, []);
  await speaker.speak('yeni', { since: speaker.ticket() });
  assert.deepEqual(spoken, ['natural:yeni']);
});
