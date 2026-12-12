import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';

import { createEndpointer, ENDPOINT } from '../src/lib/endpoint.ts';

beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 }));
afterEach(() => mock.timers.reset());

/** Steps through time so that timers set by timers run at the right moment. */
function pass(ms: number) {
  for (let left = ms; left > 0; left -= 100) mock.timers.tick(Math.min(100, left));
}

function setup() {
  const calls: string[] = [];
  const turns: string[] = [];
  const listener = createEndpointer(
    {
      start: () => void calls.push('start'),
      stop: () => void calls.push('stop'),
      abort: () => void calls.push('abort'),
    },
    {
      onText: (text) => void turns.push(text),
      onSilence: () => void turns.push('(sessizlik)'),
      onError: () => void turns.push('(hata)'),
    },
  );
  const started = () => listener.event({ type: 'start' });
  const hear = (text: string) => listener.event({ type: 'result', text, isFinal: false });
  const final = (text: string) => listener.event({ type: 'result', text, isFinal: true });
  const end = () => listener.event({ type: 'end' });
  const error = (code: string) => listener.event({ type: 'error', code });
  const begin = () => {
    listener.start();
    started();
  };
  return { listener, calls, turns, begin, started, hear, final, end, error };
}

test('kısa cümle: 1,2 sn sessizlikte kapanır, nihai sonuç hemen işlenir', () => {
  const { calls, turns, begin, hear, final, end } = setup();
  begin();
  pass(500);
  hear('bu ne');
  pass(ENDPOINT.silenceMs - 100);
  assert.deepEqual(calls, ['start']);
  pass(100);
  assert.deepEqual(calls, ['start', 'stop']);
  final('Bu ne?');
  assert.deepEqual(turns, ['Bu ne?']);
  end();
  assert.equal(turns.length, 1);
});

test('tekrarlanan aynı ara sonuç ve noktalama sessizliği uzatmaz', () => {
  const { calls, begin, hear } = setup();
  begin();
  hear('bu ne');
  pass(800);
  hear('bu ne');
  hear('Bu ne?');
  pass(400);
  assert.deepEqual(calls, ['start', 'stop']);
});

test('1,2 sn altındaki duraklamada dinlemeye devam eder', () => {
  const { calls, turns, begin, hear, end } = setup();
  begin();
  hear('karşıdaki');
  pass(1100);
  hear('karşıdaki tabelada');
  pass(1100);
  hear('karşıdaki tabelada ne yazıyor');
  assert.deepEqual(calls, ['start']);
  pass(1200);
  end();
  assert.deepEqual(turns, ['karşıdaki tabelada ne yazıyor']);
});

test('iOS duraklamayı nihai sayıp yeni metne başlarsa hiçbir kelime kaybolmaz', () => {
  const { turns, calls, begin, hear, final, end } = setup();
  begin();
  hear('durakta bekliyorum');
  final('Durakta bekliyorum.');
  assert.deepEqual(turns, []);
  pass(900);
  hear(' hangi otobüs');
  hear(' hangi otobüs gelecek');
  pass(1200);
  assert.deepEqual(calls, ['start', 'stop']);
  final(' Hangi otobüs gelecek?');
  end();
  assert.deepEqual(turns, ['Durakta bekliyorum. Hangi otobüs gelecek?']);
});

test('uzun konuşma 11 sn sınırında gönderilir', () => {
  const { turns, begin, hear } = setup();
  begin();
  const words: string[] = [];
  for (let at = 0; at < ENDPOINT.capMs - ENDPOINT.closeGraceMs; at += 500) {
    words.push('ve');
    hear(words.join(' '));
    pass(500);
  }
  assert.deepEqual(turns, []);
  pass(ENDPOINT.closeGraceMs);
  assert.deepEqual(turns, [words.join(' ')]);
});

test('hiç konuşulmazsa yaklaşık 8 sn sonra biter', () => {
  const { turns, calls, begin } = setup();
  begin();
  pass(ENDPOINT.noSpeechMs - 100);
  assert.deepEqual(calls, ['start']);
  pass(100);
  assert.deepEqual(calls, ['start', 'stop']);
  pass(ENDPOINT.closeGraceMs);
  assert.deepEqual(turns, ['(sessizlik)']);
});

test('süre dolarken gelen son kelimeler kesilmez', () => {
  const { turns, begin, final } = setup();
  begin();
  pass(ENDPOINT.noSpeechMs);
  final('evet');
  assert.deepEqual(turns, ['evet']);
});

test('tanıyıcı konuşma olmadan erken kapanırsa yeniden başlatılır', () => {
  const { turns, calls, begin, error, end, started, hear } = setup();
  begin();
  pass(3000);
  error('no-speech');
  end();
  assert.deepEqual(calls, ['start', 'start']);
  started();
  hear('merhaba');
  pass(1200);
  end();
  assert.deepEqual(turns, ['merhaba']);
});

test('art arda turlar birbirine karışmaz', () => {
  const { turns, begin, hear, end } = setup();
  begin();
  hear('birinci soru');
  pass(1200);
  end();
  begin();
  hear('ikinci soru');
  pass(1200);
  end();
  assert.deepEqual(turns, ['birinci soru', 'ikinci soru']);
});

test('önceki oturumdan geç gelen result, error ve end yok sayılır', () => {
  const { listener, turns, calls, begin, started, hear, final, end, error } = setup();
  begin();
  hear('eski soru');
  listener.cancel();
  listener.start();
  // The old session's events, before the new session's 'start'.
  final('eski soru');
  error('network');
  end();
  assert.deepEqual(turns, []);
  started();
  hear('yeni soru');
  pass(1200);
  end();
  assert.deepEqual(turns, ['yeni soru']);
  assert.deepEqual(calls, ['start', 'abort', 'start', 'stop']);
});

test('nihai sonuç, zamanlayıcı ve end bir araya gelse de soru bir kez gider', () => {
  const { turns, begin, hear, final, end } = setup();
  begin();
  hear('bu ne');
  pass(1200);
  final('Bu ne?');
  final('Bu ne?');
  end();
  pass(ENDPOINT.capMs);
  assert.deepEqual(turns, ['Bu ne?']);
});

test('end kaybolursa duyulan metin yine gönderilir', () => {
  const { turns, calls, begin, hear, end } = setup();
  begin();
  hear('bu ne');
  pass(1200 + ENDPOINT.closeGraceMs);
  assert.deepEqual(turns, ['bu ne']);
  assert.deepEqual(calls, ['start', 'stop', 'abort']);
  end();
  assert.equal(turns.length, 1);
});

test('iptal edilen dinleme hiçbir şey göndermez', () => {
  const { listener, turns, begin, hear, end } = setup();
  begin();
  hear('bu ne');
  listener.cancel();
  end();
  pass(ENDPOINT.capMs);
  assert.deepEqual(turns, []);
});

test('hata: açılamayan oturum bildirilir, duyulan metin atılmaz', () => {
  const { listener, turns, begin, hear, error } = setup();
  listener.start();
  error('not-allowed');
  begin();
  hear('bu ne');
  error('network');
  assert.deepEqual(turns, ['(hata)', 'bu ne']);
});
