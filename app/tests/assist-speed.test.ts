import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';

import type { Konum } from '../src/lib/api.ts';
import { needsPosition, planTurn } from '../src/lib/intent.ts';
import { createLocationCache, LOCATION_CACHE } from '../src/lib/location-cache.ts';
import { createSpeaker } from '../src/lib/speaker.ts';
import { createWaitNotice, turnSummary, WAIT_NOTICE_MS } from '../src/lib/timing.ts';

const plan = (text: string, hasSession = true) =>
  planTurn(text, { oneri: null, question: '', hasSession, isLine: (hat) => hat === '500T' });

test('bilinen komutlar foto çekmez, modeli çağırmaz', () => {
  const commands = {
    'Neredeyim?': 'where',
    'Şikayetlerim': 'status',
    'İETT Canlı': 'iett',
    "İETT canlı'yı aç": 'iett',
    'Engelsiz Rotalar': 'routes',
    'Betimlemeli Şehir Turları': 'tours',
    'Sesli gezi rotaları': 'tours',
    "İBB'yi ara": 'call',
    'Keşfet': 'explore',
  };
  for (const [text, intent] of Object.entries(commands)) {
    for (const hasSession of [true, false]) {
      const result = plan(text, hasSession);
      assert.notEqual(result.kind, 'turn', text);
      assert.equal(result.kind !== 'turn' && result.intent, intent, text);
    }
  }
});

test('görüntü soruları yeni fotoğrafla modele gider; konum yalnızca gerekince beklenir', () => {
  for (const text of ['Karşımda ne var?', 'Bu ilacın adı ne?', 'Kapı açık mı']) {
    assert.deepEqual(plan(text), { kind: 'turn', bus: null, position: false }, text);
  }
  for (const text of ['500T ne zaman gelir?', 'En yakın durak hangisi', 'Bu binada neredeyim', 'Moda’ya nasıl giderim']) {
    const result = plan(text);
    assert.equal(result.kind === 'turn' && result.position, true, text);
  }
  assert.equal(needsPosition('bu engelsiz rota nereden başlıyor'), true);
  // Açıklanmış bir görüntü yokken şikayet isteği önce betimlenir.
  assert.equal(plan('şikayet oluştur', false).kind, 'turn');
});

const at = (dogruluk_m: number): Konum => ({ lat: 41, lng: 29, dogruluk_m, adres: 'x' });
const flush = () => new Promise((resolve) => setImmediate(resolve));

beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 }));
afterEach(() => mock.timers.reset());

test('konum 2 dk yeniden kullanılır; genel soru GPS beklemez', async () => {
  let reads = 0;
  const cache = createLocationCache(async () => (reads++, at(10)));
  // Henüz okuma yok: genel soru beklemeden konumsuz gider, okuma arkada başlar.
  assert.equal(await cache.locate(false), null);
  await flush();
  assert.equal(reads, 1);
  mock.timers.tick(LOCATION_CACHE.maxAgeMs);
  assert.deepEqual(await cache.locate(false), at(10));
  assert.deepEqual(await cache.locate(true), at(10));
  assert.equal(reads, 1);
});

test('eski ya da zayıf konum yalnızca konum sorusunda yenilenir', async () => {
  const fixes = [at(500), at(20), at(30)];
  let reads = 0;
  const cache = createLocationCache(async () => fixes[reads++]);
  await cache.refresh();
  assert.deepEqual(await cache.locate(false), at(500));
  assert.equal(reads, 1);
  assert.deepEqual(await cache.locate(true), at(20));
  mock.timers.tick(LOCATION_CACHE.maxAgeMs + 1);
  assert.deepEqual(await cache.locate(true), at(30));
  assert.equal(reads, 3);
});

test('yeni okuma gecikirse süre sınırında eldeki kullanılır, okumalar birleşir', async () => {
  let reads = 0;
  const cache = createLocationCache(() => {
    reads++;
    return reads === 1 ? Promise.resolve(at(500)) : new Promise<Konum>(() => {});
  });
  await cache.refresh();
  cache.refresh();
  const waiting = cache.locate(true);
  assert.equal(reads, 2);
  mock.timers.tick(LOCATION_CACHE.waitMs);
  assert.deepEqual(await waiting, at(500));
});

test('bekleme bildirimi konuşma bitiminden 2 sn sonra bir kez söylenir', () => {
  let said = 0;
  const notice = createWaitNotice(() => said++);
  notice.start(Date.now() - 1200);
  mock.timers.tick(WAIT_NOTICE_MS - 1201);
  assert.equal(said, 0);
  mock.timers.tick(1);
  mock.timers.tick(10_000);
  assert.equal(said, 1);
  assert.equal(notice.end(), true);
  assert.equal(notice.end(), false);
});

test('yanıt erken gelirse bildirim hiç söylenmez', () => {
  let said = 0;
  const notice = createWaitNotice(() => said++);
  notice.start(Date.now());
  mock.timers.tick(WAIT_NOTICE_MS - 1);
  assert.equal(notice.end(), false);
  mock.timers.tick(10_000);
  assert.equal(said, 0);
});

test('yanıt gelince bildirim kesilir, iki ses üst üste binmez', async () => {
  const playing: { text: string; signal: AbortSignal }[] = [];
  const speaker = createSpeaker({
    fetchAudio: async () => new ArrayBuffer(1),
    playAudio: (_audio, text, signal) =>
      new Promise((resolve) => {
        playing.push({ text, signal });
        signal.addEventListener('abort', () => resolve());
      }),
    speakSystem: async () => assert.fail('iOS okumamalı'),
  });
  const notice = createWaitNotice(() => void speaker.speak('Bakıyorum.'));
  notice.start(Date.now());
  mock.timers.tick(WAIT_NOTICE_MS);
  await flush();
  assert.equal(notice.end(), true);
  speaker.speak('yanıt');
  assert.equal(playing[0].signal.aborted, true);
  await flush();
  assert.deepEqual(
    playing.map((p) => p.text),
    ['Bakıyorum.', 'yanıt'],
  );
  speaker.stop();
});

test('devam sorusunun sesi önceden istenir, ikinci kez istenmez', async () => {
  const asked: string[] = [];
  const speaker = createSpeaker({
    fetchAudio: async (text, _signal, use) => (asked.push(`${use}:${text}`), new ArrayBuffer(1)),
    playAudio: async () => {},
    speakSystem: async () => assert.fail('iOS okumamalı'),
  });
  speaker.prefetch('soru?', 'sohbet');
  await speaker.speak('yanıt', { use: 'sohbet' });
  await speaker.speak('soru?', { use: 'sohbet' });
  assert.deepEqual(asked, ['sohbet:soru?', 'sohbet:yanıt']);
});

test('süre özeti beş aşamayı tek satırda verir', () => {
  const line = turnSummary({ speechEnd: 100, textReady: 1300, uploaded: 2000, answer: 4000, audio: 4400 });
  assert.equal(line, '[süre] konuşma-sonu=0 metin=+1200 yükleme=+700 model=+2000 ses=+400 toplam=4300 ms');
  // Telefonda yanıtlanan komutta yükleme yok.
  assert.match(turnSummary({ speechEnd: 0, textReady: 1200, answer: 1500, audio: 1600 }), /yükleme=- model=\+300/);
});
