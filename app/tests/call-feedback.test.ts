import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ANNOUNCEMENT, createCallFeedback, RECONNECTING } from '../src/lib/call-feedback.ts';
import { createSpeaker } from '../src/lib/speaker.ts';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function fake({ reader = false, hold = false, fail = false } = {}) {
  const log: string[] = [];
  let ttsRequests = 0;
  // The real speaker, wired as the call screen wires it: the iOS voice only.
  const speaker = createSpeaker({
    fetchAudio: async () => (ttsRequests++, new ArrayBuffer(1)),
    playAudio: async () => {},
    speakSystem: async (text) => void log.push(`say:${text}`),
  });
  const send = createCallFeedback({
    screenReaderOn: async () => reader,
    playAnnouncement: (signal) => {
      log.push('file');
      if (fail) return Promise.reject(new Error('çalınamadı'));
      if (!hold) return Promise.resolve();
      return new Promise((resolve) =>
        signal.addEventListener('abort', () => {
          log.push('file:stopped');
          resolve();
        }),
      );
    },
    say: (text) => speaker.speak(text, { systemVoice: true }),
    stopSpeaking: () => void log.push('stop'),
    haptic: (kind) => void log.push(`haptic:${kind}`),
  });
  return { log, send, ttsRequests: () => ttsRequests };
}

test('bekleme başlayınca paketlenmiş dosya çalar, /tts isteği yapılmaz; uyarı ayrı mesajdır', async () => {
  const { log, send, ttsRequests } = fake();
  send('waiting', 'Konumun paylaşılamadı.');
  await tick();
  assert.deepEqual(log, ['stop', 'file', 'say:Konumun paylaşılamadı.']);
  assert.equal(ttsRequests(), 0);
});

test('VoiceOver açıkken dosya yerine sistem duyurusu kullanılır', async () => {
  const { log, send, ttsRequests } = fake({ reader: true });
  send('waiting');
  await tick();
  assert.deepEqual(log, ['stop', `say:${ANNOUNCEMENT}`]);
  assert.equal(ttsRequests(), 0);
});

test('dosya çalınamazsa anons iOS sesiyle söylenir', async () => {
  const { log, send } = fake({ fail: true });
  send('waiting');
  await tick();
  assert.deepEqual(log, ['stop', 'file', `say:${ANNOUNCEMENT}`]);
});

test('katılma ve bitiş birer farklı titreşim verir, tekrarlar vermez', async () => {
  const { log, send } = fake();
  for (const event of ['joined', 'joined', 'ended', 'ended', 'joined'] as const) send(event);
  assert.deepEqual(log, ['haptic:join', 'haptic:end']);
});

test('bekleme, yeniden bağlanma ve tekrarlanan durumlar titreşim vermez', async () => {
  const { log, send } = fake();
  for (const event of ['waiting', 'waiting', 'reconnecting', 'reconnecting', 'reconnected', 'waiting', 'ended'] as const) {
    send(event);
  }
  await tick();
  assert.equal(log.filter((line) => line.startsWith('haptic')).length, 0);
  assert.equal(log.filter((line) => line === 'file').length, 0);
});

for (const event of ['joined', 'ended'] as const) {
  test(`anons çalarken '${event}' anonsu keser, uyarı söylenmez`, async () => {
    const { log, send } = fake({ hold: true });
    send('waiting', 'Mikrofon izni kapalı.');
    await tick();
    send(event);
    await tick();
    assert.ok(log.includes('file:stopped'));
    assert.ok(!log.includes('say:Mikrofon izni kapalı.'));
  });
}

test('yeniden bağlanma bildirimi bir kez söylenir ve bağlantı dönünce kesilir', async () => {
  const { log, send } = fake();
  send('joined');
  send('reconnecting');
  send('reconnecting');
  await tick();
  send('reconnected');
  send('reconnected');
  assert.deepEqual(log, ['haptic:join', `say:${RECONNECTING}`, 'stop']);
});

test('görevli ses hazır olmadan bağlanırsa anons hiç çalmaz', async () => {
  const { log, send } = fake();
  send('joined');
  send('waiting');
  await tick();
  assert.deepEqual(log, ['haptic:join']);
});
